"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, useCallback, Suspense } from "react";
import { readTakenAt, formatTakenAt } from "@/lib/photo-date";
import { MAX_TITLE_LENGTH, TITLE_PLACEHOLDERS } from "@/types";
import { getDeviceId } from "@/lib/device-id";
import { getOwnerKey } from "@/lib/owner-key";
import { resizeImageForUpload, readErrorMessage, networkErrorMessage, MAX_UPLOAD_BYTES } from "@/lib/resize-image";
import type { Slot } from "@/types";

type BatchStep = "select" | "assign" | "converting" | "done";

interface PhotoEntry {
  id: string;
  file: File;
  preview: string;
  month: number | null; // null = 월 미정
  /** 사진에 저장된 촬영 날짜 (없으면 null: 스크린샷 등) */
  takenAt: Date | null;
  /** 촬영 날짜로 추천한 달이 이미 차 있었는지 */
  takenMonthFull: boolean;
  title: string;
  status: "pending" | "converting" | "done" | "failed";
  resultUrl?: string;
  error?: string;
}

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

function BatchContent() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();

  const [step, setStep] = useState<BatchStep>("select");
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [filledMonths, setFilledMonths] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [doneCount, setDoneCount] = useState(0);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [preparing, setPreparing] = useState(false);
  const [albumYear, setAlbumYear] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  // 플레이스홀더 돌아가기
  useEffect(() => {
    const timer = setInterval(() => setPlaceholderIdx((i) => (i + 1) % TITLE_PLACEHOLDERS.length), 3000);
    return () => clearInterval(timer);
  }, []);

  // 앨범 정보 로드 → 이미 채워진 월 파악
  const fetchAlbum = useCallback(async () => {
    const ownerKey = getOwnerKey(code);
    const url = ownerKey ? `/api/albums/${code}?key=${ownerKey}` : `/api/albums/${code}`;
    const res = await fetch(url);
    if (!res.ok) { setLoading(false); return; }
    const data = await res.json();
    if (!data.isOwner) { router.replace(`/a/${code}`); return; }
    const filled = new Set<number>(
      (data.slots as Slot[]).filter((s) => s.status === "filled").map((s) => s.month)
    );
    setFilledMonths(filled);
    setAlbumYear(data.album?.year ?? null);
    setLoading(false);
  }, [code, router]);

  useEffect(() => { fetchAlbum(); }, [fetchAlbum]);

  const emptyMonths = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !filledMonths.has(m));

  /** 사진 한 장 준비: 원본에서 촬영 날짜를 먼저 읽고(줄이면 지워짐), 업로드용으로 줄인다 */
  async function preparePhoto(file: File, idx: number): Promise<PhotoEntry | null> {
    if (file.size > 30 * 1024 * 1024) return null;
    if (!file.type.startsWith("image/")) return null;
    const takenAt = await readTakenAt(file);
    const resized = await resizeImageForUpload(file);
    if (resized.size > MAX_UPLOAD_BYTES) return null;
    return {
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file: resized,
      preview: URL.createObjectURL(resized),
      month: null,
      takenAt,
      takenMonthFull: false,
      title: "",
      status: "pending",
    };
  }

  /** 촬영 달이 비어 있고 다른 사진이 안 쓰고 있으면 그 달로 추천 배정 */
  function recommendMonth(entry: PhotoEntry, used: Set<number>): PhotoEntry {
    if (!entry.takenAt) return entry;
    const m = entry.takenAt.getMonth() + 1;
    if (emptyMonths.includes(m) && !used.has(m)) {
      used.add(m);
      return { ...entry, month: m, takenMonthFull: false };
    }
    return { ...entry, takenMonthFull: true };
  }

  /** 촬영 날짜 순(날짜 없는 사진은 뒤로) */
  function byTakenAt(a: PhotoEntry, b: PhotoEntry) {
    if (a.takenAt && b.takenAt) return a.takenAt.getTime() - b.takenAt.getTime();
    if (a.takenAt) return -1;
    if (b.takenAt) return 1;
    return 0;
  }

  // 사진 선택 (처음 고르기 / 더 추가하기)
  async function handleFilesSelect(e: React.ChangeEvent<HTMLInputElement>, append = false) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setPreparing(true);
    setNotice("");

    const base = append ? photos : [];
    const room = Math.max(0, emptyMonths.length - base.length);
    const picked = files.slice(0, room);

    const prepared: PhotoEntry[] = [];
    for (let i = 0; i < picked.length; i++) {
      const entry = await preparePhoto(picked[i], base.length + i);
      if (entry) prepared.push(entry);
    }

    const used = new Set(base.map((p) => p.month).filter((m): m is number => m !== null));
    const recommended = prepared.sort(byTakenAt).map((p) => recommendMonth(p, used));

    const skipped = picked.length - prepared.length;
    const overflow = files.length - picked.length;
    const notes: string[] = [];
    if (overflow > 0) notes.push(`빈 칸이 ${emptyMonths.length}개라 ${overflow}장은 빼고 담았어요.`);
    if (skipped > 0) notes.push(`${skipped}장은 열 수 없는 파일이라 뺐어요.`);
    setNotice(notes.join(" "));

    setPhotos([...base, ...recommended]);
    setPreparing(false);
    setStep("assign");
  }

  // 사진 한 장 바꾸기 (월·제목은 유지하고, 월이 비어 있으면 새 사진 날짜로 추천)
  async function handleReplacePhoto(id: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const current = photos.find((p) => p.id === id);
    if (!current) return;
    setPreparing(true);
    const entry = await preparePhoto(file, photos.length);
    setPreparing(false);
    if (!entry) {
      setNotice("이 사진은 열 수 없어서 바꾸지 못했어요.");
      return;
    }
    URL.revokeObjectURL(current.preview);
    setPhotos((prev) => {
      const used = new Set(
        prev.filter((p) => p.id !== id).map((p) => p.month).filter((m): m is number => m !== null)
      );
      const next = current.month
        ? { ...entry, month: current.month, title: current.title }
        : { ...recommendMonth(entry, used), title: current.title };
      return prev.map((p) => (p.id === id ? { ...next, id } : p));
    });
  }

  // 월 변경
  function handleMonthChange(id: string, month: number | null) {
    setPhotos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, month } : p))
    );
  }

  // 제목 변경
  function handleTitleChange(id: string, title: string) {
    setPhotos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, title: title.slice(0, MAX_TITLE_LENGTH) } : p))
    );
  }

  // 사진 제거
  function handleRemovePhoto(id: string) {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }

  // 유효성 검사: 월이 겹치는지, 월 미정인지
  function getAssignedMonths(): Map<number, string[]> {
    const map = new Map<number, string[]>();
    for (const p of photos) {
      if (p.month === null) continue;
      const list = map.get(p.month) ?? [];
      list.push(p.id);
      map.set(p.month, list);
    }
    return map;
  }

  function hasConflict(): boolean {
    const assigned = getAssignedMonths();
    for (const [, ids] of assigned) {
      if (ids.length > 1) return true;
    }
    return false;
  }

  // 사용 가능한 월 목록 (특정 사진의 드롭다운용)
  function availableMonths(currentPhotoId: string): number[] {
    const usedByOthers = new Set<number>();
    for (const p of photos) {
      if (p.id !== currentPhotoId && p.month !== null) {
        usedByOthers.add(p.month);
      }
    }
    return emptyMonths.filter((m) => !usedByOthers.has(m));
  }

  // 확정 → 순차 변환
  // 변환은 한 장씩 차례로 (동시에 보내면 서버 시간 초과·사용량 제한에 걸리기 쉬움)
  async function runConvert(targets: PhotoEntry[], startCompleted: number) {
    if (targets.length === 0) return;

    setStep("converting");
    setError("");
    const deviceId = getDeviceId();
    const ownerKey = getOwnerKey(code);
    let completed = startCompleted;

    for (let i = 0; i < targets.length; i++) {
      const photo = targets[i];
      setPhotos((prev) =>
        prev.map((p) => (p.id === photo.id ? { ...p, status: "converting", error: undefined } : p))
      );

      try {
        // 1. 변환
        const formData = new FormData();
        formData.append("photo", photo.file);
        formData.append("albumCode", code);
        formData.append("month", String(photo.month));
        formData.append("deviceId", deviceId);
        const genRes = await fetch("/api/generate", { method: "POST", body: formData });
        if (!genRes.ok) {
          throw new Error(await readErrorMessage(genRes, "그림으로 바꾸지 못했어요"));
        }
        const genData = await genRes.json();

        // 2. 저장
        const saveUrl = ownerKey
          ? `/api/albums/${code}/slots/${photo.month}?key=${ownerKey}`
          : `/api/albums/${code}/slots/${photo.month}`;
        const saveRes = await fetch(saveUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: photo.title.trim() || null,
            imagePath: genData.imageUrl,
            deviceId,
          }),
        });

        if (!saveRes.ok) {
          throw new Error(await readErrorMessage(saveRes, "칸에 저장하지 못했어요"));
        }

        setPhotos((prev) =>
          prev.map((p) => (p.id === photo.id ? { ...p, status: "done", resultUrl: genData.imageUrl } : p))
        );
        completed++;
        setDoneCount(completed);
      } catch (err) {
        const msg = networkErrorMessage(err) ?? (err instanceof Error ? err.message : "문제가 생겼어요");
        setPhotos((prev) =>
          prev.map((p) => (p.id === photo.id ? { ...p, status: "failed", error: msg } : p))
        );
        // 하루 한도에 걸리면 남은 사진은 보내지 않고 멈춤
        if (msg.includes("예산") || msg.includes("한도") || msg.includes("다시 열려요") || msg.includes("budget")) {
          setError(`${msg.replace(/[.]$/, "")}. 완성된 칸까지는 저장했어요.`);
          break;
        }
      }
    }

    setStep("done");
  }

  async function handleStartConvert() {
    const validPhotos = photos.filter((p) => p.month !== null);
    setDoneCount(0);
    await runConvert(validPhotos, 0);
  }

  // 실패한 칸만 다시 그리기
  async function handleRetryFailed() {
    const failed = photos.filter((p) => p.month !== null && p.status === "failed");
    await runConvert(failed, doneCount);
  }

  const readyCount = photos.filter((p) => p.month !== null).length;
  const failedPhotos = photos.filter((p) => p.month !== null && p.status === "failed");
  const unassigned = photos.filter((p) => p.month === null).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <img src="/assets/stickers/star-1.png" alt="" className="w-24 h-24 mx-auto float-anim" />
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>불러오는 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh plaid-bg">
      {/* 장식 */}
      <img src="/assets/stickers/star-1.png" alt="" className="fixed top-3 right-2 w-28 opacity-85 pointer-events-none z-0" style={{ transform: "rotate(10deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="fixed bottom-20 left-2 w-36 opacity-80 pointer-events-none z-0" style={{ transform: "rotate(-12deg)" }} />
      <img src="/assets/stickers/tape-2.png" alt="" className="fixed top-1/4 left-1 w-24 opacity-70 pointer-events-none z-0" style={{ transform: "rotate(5deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="fixed bottom-1/3 right-3 w-20 opacity-75 pointer-events-none z-0" style={{ transform: "rotate(-8deg)" }} />

      <div className="content-container px-4 py-6">
        {/* 사진 선택 */}
        {step === "select" && (
          <div className="paper-surface stitched-border px-5 py-6" style={{ borderRadius: "4px" }}>
            <h2 className="text-handwritten text-xl font-bold mb-2" style={{ color: "var(--ink)" }}>
              사진 여러 장으로 한 번에 채우기
            </h2>
            <p className="text-handwritten text-sm mb-6" style={{ color: "var(--pencil-gray)" }}>
              최대 {emptyMonths.length}장까지 골라주세요.
              {emptyMonths.length < 12 && ` 나머지는 친구에게 부탁해보세요.`}
            </p>

            <label className="flex flex-col items-center justify-center py-16 rounded cursor-pointer"
              style={{ border: "2.5px dashed var(--pencil-gray)", background: "var(--cream)" }}>
              <img src="/assets/stickers/gift.png" alt="" className="w-20 mb-3 opacity-80" />
              <span className="text-handwritten text-base" style={{ color: "var(--pencil-gray)" }}>
                {preparing ? "사진 준비하는 중..." : "눌러서 사진 선택"}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={preparing}
                onChange={handleFilesSelect}
                className="hidden"
              />
            </label>

            <button
              onClick={() => router.back()}
              className="btn-crayon btn-outline-ink w-full mt-4 text-base"
            >
              돌아가기
            </button>
          </div>
        )}

        {/* 월 배정 + 제목 */}
        {step === "assign" && (
          <div className="paper-surface stitched-border px-5 py-6" style={{ borderRadius: "4px" }}>
            <h2 className="text-handwritten text-xl font-bold mb-1" style={{ color: "var(--ink)" }}>
              사진 {photos.length}장을 골랐어요
            </h2>
            <p className="text-handwritten text-sm mb-3" style={{ color: "var(--pencil-gray)" }}>
              찍은 날짜 순으로 모았고, 찍은 달로 칸을 추천했어요. 바꿔도 돼요.
            </p>
            {notice && (
              <p className="text-handwritten text-xs mb-3" style={{ color: "var(--flannel-red)" }}>{notice}</p>
            )}

            <div className="flex flex-col gap-4">
              {photos.map((photo) => (
                <div key={photo.id} className="flex gap-3 p-3 rounded" style={{ background: "var(--cream)", border: "1.5px solid var(--ink)" }}>
                  {/* 썸네일 */}
                  <div className="w-24 h-24 rounded overflow-hidden flex-shrink-0" style={{ border: "1px solid var(--ink)" }}>
                    <img src={photo.preview} alt="" className="w-full h-full object-cover" />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-2">
                    {/* 촬영 날짜와 추천 이유 */}
                    <div className="leading-tight">
                      <p className="text-handwritten text-sm font-bold" style={{ color: "var(--ink)" }}>
                        {photo.takenAt ? formatTakenAt(photo.takenAt, albumYear ?? undefined) : "찍은 날짜가 없는 사진"}
                      </p>
                      <p className="text-handwritten text-xs" style={{ color: photo.month ? "var(--pencil-gray)" : "var(--flannel-red)" }}>
                        {photo.takenAt && photo.month === photo.takenAt.getMonth() + 1
                          ? "찍은 달 칸에 넣었어요"
                          : photo.month
                            ? `${MONTH_LABELS[photo.month - 1]} 칸에 넣을게요`
                            : photo.takenMonthFull && photo.takenAt
                              ? `${MONTH_LABELS[photo.takenAt.getMonth()]} 칸은 이미 있어요. 넣을 달을 골라 주세요`
                              : "넣을 달을 골라 주세요"}
                      </p>
                    </div>

                    {/* 월 선택 */}
                    <select
                      value={photo.month ?? ""}
                      onChange={(e) => handleMonthChange(photo.id, e.target.value ? Number(e.target.value) : null)}
                      className="text-handwritten text-sm px-2 py-1.5 rounded"
                      style={{ border: "1.5px solid var(--ink)", background: "var(--paper)", color: "var(--ink)" }}
                    >
                      <option value="">월 선택</option>
                      {availableMonths(photo.id).map((m) => (
                        <option key={m} value={m}>
                          {MONTH_LABELS[m - 1]}
                        </option>
                      ))}
                      {/* 현재 선택된 월도 표시 */}
                      {photo.month && !availableMonths(photo.id).includes(photo.month) && (
                        <option value={photo.month}>{MONTH_LABELS[photo.month - 1]}</option>
                      )}
                    </select>

                    {/* 제목 */}
                    <input
                      type="text"
                      value={photo.title}
                      onChange={(e) => handleTitleChange(photo.id, e.target.value)}
                      placeholder={TITLE_PLACEHOLDERS[placeholderIdx]}
                      className="text-handwritten text-sm px-2 py-1.5 rounded w-full"
                      style={{ border: "1.5px solid var(--pencil-gray)", background: "#fff", color: "var(--ink)" }}
                    />

                    {/* 바꾸기 · 빼기 */}
                    <div className="flex gap-4">
                      <label className="text-handwritten text-xs cursor-pointer" style={{ color: "var(--ink)", textDecoration: "underline" }}>
                        다른 사진으로 바꾸기
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={preparing}
                          onChange={(e) => handleReplacePhoto(photo.id, e)}
                        />
                      </label>
                      <button
                        onClick={() => handleRemovePhoto(photo.id)}
                        className="text-handwritten text-xs"
                        style={{ color: "var(--flannel-red)" }}
                      >
                        빼기
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* 사진 추가: 지금 고른 사진과 입력은 그대로 두고 더 넣기 */}
            {photos.length < emptyMonths.length ? (
              <label
                className="btn-crayon btn-outline-ink w-full mt-4 text-base flex items-center justify-center cursor-pointer"
                style={preparing ? { opacity: 0.6 } : undefined}
              >
                {preparing ? "사진 준비하는 중..." : `+ 사진 추가 (${emptyMonths.length - photos.length}장 더 넣을 수 있어요)`}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={preparing}
                  onChange={(e) => handleFilesSelect(e, true)}
                />
              </label>
            ) : (
              <p className="text-handwritten text-xs mt-4 text-center" style={{ color: "var(--pencil-gray)" }}>
                빈 칸 {emptyMonths.length}개를 다 골랐어요. 다른 사진을 넣으려면 하나를 빼거나 바꿔 주세요.
              </p>
            )}

            {unassigned > 0 && (
              <p className="text-handwritten text-xs mt-3" style={{ color: "var(--flannel-red)" }}>
                월을 선택하지 않은 사진 {unassigned}장은 건너뛰어요
              </p>
            )}

            {hasConflict() && (
              <p className="text-handwritten text-xs mt-2" style={{ color: "var(--flannel-red)" }}>
                같은 달에 여러 사진이 있어요. 정리해주세요.
              </p>
            )}

            <button
              onClick={handleStartConvert}
              disabled={readyCount === 0 || hasConflict()}
              className="btn-crayon btn-red w-full mt-5 text-base"
            >
              {readyCount}장 변환 시작
            </button>

            {/* 처음부터 다시 고르기: 입력이 다 지워지니 한 번 더 묻기 */}
            {confirmReset ? (
              <div className="mt-4 p-3 rounded text-center" style={{ border: "1.5px solid var(--flannel-red)", background: "var(--cream)" }}>
                <p className="text-handwritten text-sm mb-3" style={{ color: "var(--ink)" }}>
                  고른 사진 {photos.length}장과 적은 제목이 모두 지워져요.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="btn-crayon btn-outline-ink flex-1 text-sm"
                  >
                    그대로 두기
                  </button>
                  <button
                    onClick={() => {
                      photos.forEach((p) => URL.revokeObjectURL(p.preview));
                      setPhotos([]);
                      setNotice("");
                      setConfirmReset(false);
                      setStep("select");
                    }}
                    className="btn-crayon btn-red flex-1 text-sm"
                  >
                    지우고 다시 고르기
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="block mx-auto mt-4 text-handwritten text-xs"
                style={{ color: "var(--pencil-gray)", textDecoration: "underline" }}
              >
                처음부터 다시 고르기
              </button>
            )}
          </div>
        )}

        {/* 변환 중 */}
        {step === "converting" && (
          <div className="paper-surface stitched-border px-5 py-6" style={{ borderRadius: "4px" }}>
            <h2 className="text-handwritten text-xl font-bold mb-4 text-center" style={{ color: "var(--ink)" }}>
              손그림으로 바꾸는 중...
            </h2>

            <div className="flex flex-col gap-3">
              {photos.filter((p) => p.month !== null).map((photo, i) => (
                <div key={photo.id} className="flex items-center gap-3 p-3 rounded" style={{
                  background: photo.status === "done" ? "rgba(30,91,50,0.08)" : photo.status === "failed" ? "rgba(180,42,34,0.08)" : "var(--cream)",
                  border: `1.5px solid ${photo.status === "done" ? "var(--pine-green)" : photo.status === "failed" ? "var(--flannel-red)" : "var(--ink)"}`,
                }}>
                  <div className="w-14 h-14 rounded overflow-hidden flex-shrink-0" style={{ border: "1px solid var(--ink)" }}>
                    <img src={photo.resultUrl ?? photo.preview} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-handwritten text-sm font-bold truncate" style={{ color: "var(--ink)" }}>
                      {MONTH_LABELS[photo.month! - 1]}
                      {photo.title ? ` · ${photo.title}` : ""}
                    </p>
                    <p className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>
                      {photo.status === "converting" ? "변환 중..." :
                       photo.status === "done" ? "완료!" :
                       photo.status === "failed" ? (photo.error ?? "실패") :
                       "대기 중"}
                    </p>
                  </div>
                  {photo.status === "converting" && (
                    <img src="/assets/stickers/star-2.png" alt="" className="w-8 float-anim flex-shrink-0" />
                  )}
                </div>
              ))}
            </div>

            <p className="text-handwritten text-sm text-center mt-4" style={{ color: "var(--pencil-gray)" }}>
              {doneCount}칸 완성 · 남은 사진 {photos.filter((p) => p.month !== null && (p.status === "pending" || p.status === "converting")).length}장
            </p>
            <p className="text-handwritten text-xs text-center mt-1" style={{ color: "var(--pencil-gray)" }}>
              한 장씩 차례로 그려요. 화면을 켜 둔 채로 기다려 주세요.
            </p>
          </div>
        )}

        {/* 완료 */}
        {step === "done" && (
          <div className="paper-surface stitched-border px-5 py-8 text-center" style={{ borderRadius: "4px" }}>
            <img src="/assets/stickers/gift.png" alt="" className="w-28 mx-auto mb-4" />
            <h2 className="title-handwritten text-2xl mb-2">
              {doneCount}칸 채웠어요!
            </h2>

            {error && (
              <p className="text-handwritten text-sm mb-4" style={{ color: "var(--flannel-red)" }}>
                {error}
              </p>
            )}

            {failedPhotos.length > 0 && (
              <div className="text-left mb-4 p-3 rounded" style={{ border: "1.5px solid var(--flannel-red)", background: "var(--cream)" }}>
                <p className="text-handwritten text-sm font-bold mb-1" style={{ color: "var(--ink)" }}>
                  {failedPhotos.length}장은 못 그렸어요
                </p>
                <ul className="flex flex-col gap-0.5">
                  {failedPhotos.map((p) => (
                    <li key={p.id} className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>
                      {p.month ? MONTH_LABELS[p.month - 1] : ""}{p.title.trim() ? ` · ${p.title.trim()}` : ""}: {p.error ?? "문제가 생겼어요"}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col gap-3 mt-4">
              {failedPhotos.length > 0 && !error && (
                <button
                  onClick={handleRetryFailed}
                  className="btn-crayon btn-red w-full text-base"
                >
                  못 그린 {failedPhotos.length}장 다시 그리기
                </button>
              )}
              <button
                onClick={() => router.push(`/a/${code}`)}
                className={`btn-crayon ${failedPhotos.length > 0 && !error ? "btn-outline-ink" : "btn-red"} w-full text-base`}
              >
                앨범 보러 가기
              </button>
              <button
                onClick={() => router.push(`/a/${code}/result`)}
                className="btn-crayon btn-outline-ink w-full text-base"
              >
                결과물 저장하기
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BatchPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>로딩 중...</p>
        </div>
      </div>
    }>
      <BatchContent />
    </Suspense>
  );
}
