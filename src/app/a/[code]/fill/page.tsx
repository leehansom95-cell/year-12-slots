"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { TITLE_PLACEHOLDERS, MAX_TITLE_LENGTH, MAX_AUTHOR_LENGTH } from "@/types";
import { getOwnerKey } from "@/lib/owner-key";
import { getSavedAuthorName, saveAuthorName } from "@/lib/year-end";
import { getDeviceId } from "@/lib/device-id";
import { resizeImageForUpload, readErrorMessage, networkErrorMessage, MAX_UPLOAD_BYTES } from "@/lib/resize-image";
import { readTakenAt, formatTakenAt } from "@/lib/photo-date";
import { EN_MONTHS } from "@/lib/minimal";

type Step = "photo" | "consent" | "generating" | "preview";
/** 칸에 넣는 방식: 사진 그대로(AI 없음) / 크레용 그림으로(AI) */
type FillStyle = "photo" | "crayon";

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

function FillFlow() {
  const { code } = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const month = Number(searchParams.get("m") || "1");
  const router = useRouter();

  const [step, setStep] = useState<Step>("photo");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [title, setTitle] = useState("");
  const [generatedImage, setGeneratedImage] = useState("");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [authorName, setAuthorName] = useState("");
  const [takenAt, setTakenAt] = useState<Date | null>(null);
  const [filledMonths, setFilledMonths] = useState<Set<number>>(new Set());
  const [albumYear, setAlbumYear] = useState<number | null>(null);
  const [ownerKey, setOwnerKey] = useState<string | null>(null);
  const [fillStyle, setFillStyle] = useState<FillStyle>("photo");

  // 주인인지(이 기기에 관리 키가 있는지), 전에 쓴 이름이 있는지
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage는 마운트 후에만 읽을 수 있다
    setOwnerKey(getOwnerKey(code));
    setAuthorName(getSavedAuthorName());
  }, [code]);

  // 이미 채워진 달 (촬영 달로 옮기자고 제안할 때 확인용)
  useEffect(() => {
    fetch(`/api/albums/${code}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setAlbumYear(data.album?.year ?? null);
        setFilledMonths(new Set((data.slots as { month: number; status: string }[])
          .filter((sl) => sl.status === "filled").map((sl) => sl.month)));
      })
      .catch(() => {});
  }, [code]);

  // 플레이스홀더 돌아가며 보여주기
  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % TITLE_PLACEHOLDERS.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    if (!original.type.startsWith("image/")) { setError("이미지 파일만 올릴 수 있어요"); return; }
    if (original.size > 30 * 1024 * 1024) { setError("30MB 이하의 사진만 올릴 수 있어요"); return; }
    setError("");
    // 촬영 날짜는 줄이기 전에 원본에서 읽는다 (줄이면 위치·날짜 정보가 지워짐)
    setTakenAt(await readTakenAt(original));
    // 업로드 전에 1600px JPEG로 줄인다 (Vercel 요청 크기 한도 대응)
    const file = await resizeImageForUpload(original);
    if (file.size > MAX_UPLOAD_BYTES) { setError("사진이 너무 커요. 다른 사진으로 해 주세요"); return; }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setStep("consent");
  }

  async function handleGenerate() {
    if (!photo) return;
    setStep("generating");
    setError("");
    try {
      const formData = new FormData();
      formData.append("photo", photo);
      formData.append("albumCode", code);
      formData.append("month", String(month));
      formData.append("deviceId", getDeviceId());
      // 사진 그대로면 AI 없이 올리기만 한다 (하루 그림 한도를 쓰지 않음)
      const endpoint = fillStyle === "photo" ? "/api/upload-photo" : "/api/generate";
      const res = await fetch(endpoint, { method: "POST", body: formData });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, fillStyle === "photo" ? "사진을 올리지 못했어요" : "변환에 실패했어요"));
      }
      const data = await res.json();
      setGeneratedImage(data.imageUrl);
      setStep("preview");
    } catch (err) {
      setError(networkErrorMessage(err) ?? (err instanceof Error ? err.message : "변환에 실패했어요"));
      setStep("photo");
    }
  }

  async function handleConfirm() {
    const deviceId = getDeviceId();
    const trimmedAuthor = ownerKey ? "" : authorName.trim();
    const url = ownerKey
      ? `/api/albums/${code}/slots/${month}?key=${ownerKey}`
      : `/api/albums/${code}/slots/${month}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim() || null,
        imagePath: generatedImage,
        deviceId,
        authorName: trimmedAuthor || null,
      }),
    });
    if (res.ok) {
      saveAuthorName(trimmedAuthor);
      // 주인은 바로 앨범으로, 친구는 완료 화면(→ 내 12칸 만들기)으로
      router.push(ownerKey ? `/a/${code}` : `/a/${code}/done?m=${month}`);
    } else {
      setError(await readErrorMessage(res, "저장에 실패했어요"));
    }
  }

  function handleRetry() {
    if (retryCount >= 1) { setError("다시 만들기는 1회까지 가능해요"); return; }
    setRetryCount((c) => c + 1);
    handleGenerate();
  }

  const monthTag = `(${String(month).padStart(2, "0")})`;

  return (
    <div className="theme-min">
      <div className="max-w-[430px] mx-auto px-5 pb-10">
        <div className="flex justify-between pt-5 mb-10">
          <button onClick={() => router.push(`/a/${code}`)} className="min-label">← 앨범</button>
          <span className="min-label">{monthTag} {EN_MONTHS[month - 1]}</span>
        </div>

        {/* 사진 고르기 */}
        {step === "photo" && (
          <div className="flex flex-col gap-6">
            <div>
              <p className="text-[22px] leading-snug">{MONTH_LABELS[month - 1]}의 한 장</p>
              <p className="min-label mt-1">그 달을 떠올리게 하는 사진을 골라 주세요</p>
            </div>
            <label className="relative aspect-square cursor-pointer flex items-center justify-center" style={{ background: "rgba(27,26,24,0.045)" }}>
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="선택한 사진" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[13px]" style={{ color: "var(--min-muted)" }}>+ 사진 고르기</span>
              )}
              <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
            </label>
            {error && <p className="text-[12px]" style={{ color: "#A23B2A" }}>{error}</p>}
          </div>
        )}

        {/* 확인 + 넣는 방식 */}
        {step === "consent" && (
          <div className="flex flex-col gap-6">
            <p className="text-[22px] leading-snug">{MONTH_LABELS[month - 1]} 칸, 이 사진으로 할까요?</p>
            {photoPreview && (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoPreview} alt="선택한 사진" className="w-full aspect-square object-cover" />
                <div className="flex justify-between mt-1.5">
                  <span className="min-label">
                    {takenAt ? formatTakenAt(takenAt, albumYear ?? undefined) : "찍은 날짜가 없는 사진"}
                  </span>
                  <span className="min-label">{EN_MONTHS[month - 1]}</span>
                </div>
              </div>
            )}
            {(() => {
              if (!takenAt) return null;
              const takenMonth = takenAt.getMonth() + 1;
              const canMove = takenMonth !== month && !filledMonths.has(takenMonth);
              if (!canMove) return null;
              return (
                <button onClick={() => router.replace(`/a/${code}/fill?m=${takenMonth}`)} className="text-[13px] underline text-left -mt-3">
                  {MONTH_LABELS[month - 1]} 대신 찍은 달인 {MONTH_LABELS[takenMonth - 1]} 칸에 넣기
                </button>
              );
            })()}

            {/* 넣는 방식 */}
            <div className="grid grid-cols-2 gap-2">
              {([
                ["photo", "사진 그대로", "바로 들어가요"],
                ["crayon", "크레용 그림으로", "AI가 그려 줘요 · 20초쯤"],
              ] as const).map(([value, label, hint]) => (
                <button
                  key={value}
                  onClick={() => setFillStyle(value)}
                  className="text-left px-3 py-3"
                  style={{
                    border: `1px solid ${fillStyle === value ? "var(--min-ink)" : "var(--min-line)"}`,
                  }}
                >
                  <span className="block text-[14px]">{label}</span>
                  <span className="block min-label mt-0.5">{hint}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <button onClick={handleGenerate} className="min-btn min-btn-solid w-full">이 사진으로 하기</button>
              <button onClick={() => setStep("photo")} className="min-btn w-full">다른 사진 고르기</button>
            </div>
            <p className="min-label text-center">사진 속 사람들에게 동의를 받은 뒤 올려 주세요</p>
          </div>
        )}

        {/* 올리는 중 / 그리는 중 */}
        {step === "generating" && (
          <div className="flex flex-col items-center justify-center min-h-[50dvh] gap-2">
            <p className="text-[15px]">{fillStyle === "photo" ? "사진을 넣는 중" : "크레용으로 그리는 중"}</p>
            <p className="min-label">{fillStyle === "photo" ? "금방 끝나요" : "20초쯤 걸려요. 화면을 켜 둔 채 기다려 주세요"}</p>
          </div>
        )}

        {/* 결과 + 제목 */}
        {step === "preview" && (
          <div className="flex flex-col gap-6">
            {generatedImage && (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={generatedImage} alt="칸에 들어갈 사진" className="w-full aspect-square object-cover" />
                <div className="flex justify-between mt-1.5">
                  <span className="min-label">{EN_MONTHS[month - 1]}</span>
                  <span className="min-label">{title.trim()}</span>
                </div>
              </div>
            )}

            {fillStyle === "crayon" && (
              <button onClick={handleRetry} disabled={retryCount >= 1} className="min-btn w-full">
                다시 그리기 ({1 - retryCount}번 남음)
              </button>
            )}

            <label className="block">
              <span className="min-label">제목 (안 써도 돼요)</span>
              <div className="relative">
                <input type="text" value={title}
                  onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE_LENGTH))}
                  placeholder={TITLE_PLACEHOLDERS[placeholderIdx]}
                  className="min-input" />
                <span className="absolute right-0 top-1/2 -translate-y-1/2 min-label">{title.length}/{MAX_TITLE_LENGTH}</span>
              </div>
            </label>

            {!ownerKey && (
              <label className="block">
                <span className="min-label">누가 채웠는지 (안 써도 돼요)</span>
                <div className="relative">
                  <input type="text" value={authorName}
                    onChange={(e) => setAuthorName(e.target.value.slice(0, MAX_AUTHOR_LENGTH))}
                    placeholder="이름이나 별명"
                    className="min-input" />
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 min-label">{authorName.length}/{MAX_AUTHOR_LENGTH}</span>
                </div>
              </label>
            )}

            {error && <p className="text-[12px] text-center" style={{ color: "#A23B2A" }}>{error}</p>}
            <button onClick={handleConfirm} className="min-btn min-btn-solid w-full">칸에 넣기</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FillPage() {
  return (
    <Suspense fallback={
      <div className="theme-min flex items-center justify-center">
        <p className="min-label">불러오는 중</p>
      </div>
    }>
      <FillFlow />
    </Suspense>
  );
}
