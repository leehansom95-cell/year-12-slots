"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { TITLE_PLACEHOLDERS, MAX_TITLE_LENGTH, MAX_AUTHOR_LENGTH } from "@/types";
import { getOwnerKey } from "@/lib/owner-key";
import { getSavedAuthorName, saveAuthorName } from "@/lib/year-end";
import { getDeviceId } from "@/lib/device-id";
import { resizeImageForUpload, readErrorMessage, networkErrorMessage, MAX_UPLOAD_BYTES } from "@/lib/resize-image";
import { readTakenAt, formatTakenAt } from "@/lib/photo-date";

type Step = "photo" | "consent" | "generating" | "preview";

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
      const res = await fetch("/api/generate", { method: "POST", body: formData });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, "변환에 실패했어요"));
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

  return (
    <div className="min-h-dvh plaid-bg">
      {/* 장식 */}
      <img src="/assets/stickers/star-1.png" alt="" className="fixed top-3 right-2 w-36 opacity-85 pointer-events-none" style={{ transform: "rotate(10deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="fixed bottom-20 left-2 w-28 opacity-80 pointer-events-none" style={{ transform: "rotate(-12deg)" }} />
      <img src="/assets/stickers/tape-1.png" alt="" className="fixed top-1/3 left-1 w-24 opacity-70 pointer-events-none" style={{ transform: "rotate(4deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="fixed bottom-1/3 right-3 w-20 opacity-75 pointer-events-none" style={{ transform: "rotate(-8deg)" }} />
      <img src="/assets/stickers/star-2.png" alt="" className="fixed top-14 left-5 w-20 opacity-80 pointer-events-none" style={{ transform: "rotate(20deg)" }} />
      <img src="/assets/stickers/gift.png" alt="" className="fixed bottom-10 right-5 w-24 opacity-75 pointer-events-none" style={{ transform: "rotate(-5deg)" }} />

      <div className="content-container px-4 py-6">
        <div className="paper-surface stitched-border px-5 py-6" style={{ borderRadius: "4px" }}>
          {/* 사진 */}
          {step === "photo" && (
            <div className="flex flex-col gap-5">
              <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>
                {MONTH_LABELS[month - 1]} 사진을 골라주세요
              </h2>
              <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>손그림으로 바뀌어요</p>
              <label className="flex flex-col items-center justify-center aspect-square rounded cursor-pointer"
                style={{ border: "2.5px dashed var(--pencil-gray)", background: "var(--cream)" }}>
                {photoPreview ? (
                  <img src={photoPreview} alt="선택한 사진" className="w-full h-full object-cover rounded" />
                ) : (
                  <>
                    <img src="/assets/stickers/circle.png" alt="" className="w-24 mb-2 opacity-90" />
                    <span className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>눌러서 사진 선택</span>
                  </>
                )}
                <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
              </label>
              {error && <p className="text-handwritten text-xs" style={{ color: "var(--flannel-red)" }}>{error}</p>}
            </div>
          )}

          {/* 동의 */}
          {step === "consent" && (
            <div className="flex flex-col gap-5">
              <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>{MONTH_LABELS[month - 1]} 칸, 이 사진으로 할까요?</h2>
              {photoPreview && <img src={photoPreview} alt="선택한 사진" className="w-full aspect-square object-cover rounded polaroid-card" />}
              {(() => {
                if (!takenAt) {
                  return (
                    <p className="text-handwritten text-sm text-center -mt-2" style={{ color: "var(--pencil-gray)" }}>
                      찍은 날짜가 없는 사진이에요. {MONTH_LABELS[month - 1]} 칸에 넣을게요
                    </p>
                  );
                }
                const takenMonth = takenAt.getMonth() + 1;
                const canMove = takenMonth !== month && !filledMonths.has(takenMonth);
                return (
                  <div className="text-center -mt-2">
                    <p className="text-handwritten text-sm" style={{ color: "var(--ink)" }}>
                      {formatTakenAt(takenAt, albumYear ?? undefined)}
                      {takenMonth === month ? ` · ${MONTH_LABELS[month - 1]} 칸에 딱 맞아요` : ""}
                    </p>
                    {canMove && (
                      <button
                        onClick={() => router.replace(`/a/${code}/fill?m=${takenMonth}`)}
                        className="text-handwritten text-sm mt-1 underline"
                        style={{ color: "var(--flannel-red)" }}
                      >
                        {MONTH_LABELS[month - 1]} 대신 {MONTH_LABELS[takenMonth - 1]} 칸에 넣기
                      </button>
                    )}
                  </div>
                );
              })()}
              <button onClick={handleGenerate} className="btn-crayon btn-red w-full">이걸로 하기</button>
              <button onClick={() => setStep("photo")} className="btn-crayon btn-outline-ink w-full">다른 사진 고르기</button>
              <p className="text-handwritten text-xs text-center" style={{ color: "var(--pencil-gray)" }}>
                사진 속 사람들에게 동의를 받은 뒤 올려주세요
              </p>
            </div>
          )}

          {/* 변환 중 */}
          {step === "generating" && (
            <div className="flex flex-col items-center justify-center min-h-[50dvh] gap-4">
              <img src="/assets/stickers/star-2.png" alt="" className="w-32 float-anim" />
              <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>손그림으로 바꾸는 중...</p>
            </div>
          )}

          {/* 미리보기 + 제목 입력 */}
          {step === "preview" && (
            <div className="flex flex-col gap-5">
              <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>어때요?</h2>
              {generatedImage && (
                <div className="polaroid-card overflow-hidden">
                  <img src={generatedImage} alt="변환된 그림" className="w-full aspect-square object-cover" />
                </div>
              )}

              <div className="flex gap-3">
                <button onClick={handleRetry} disabled={retryCount >= 1}
                  className="btn-crayon btn-outline-ink flex-1" style={{ opacity: retryCount >= 1 ? 0.4 : 1 }}>
                  다시 만들기 ({1 - retryCount}회)
                </button>
              </div>

              <h2 className="text-handwritten text-lg font-bold mt-2" style={{ color: "var(--ink)" }}>제목을 붙여주세요</h2>
              <p className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>안 써도 괜찮아요</p>
              <div className="relative">
                <input type="text" value={title}
                  onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE_LENGTH))}
                  placeholder={TITLE_PLACEHOLDERS[placeholderIdx]}
                  className="input-handwritten" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>
                  {title.length}/{MAX_TITLE_LENGTH}
                </span>
              </div>

              {!ownerKey && (
                <>
                  <h2 className="text-handwritten text-lg font-bold mt-1" style={{ color: "var(--ink)" }}>누가 그렸는지 남길까요?</h2>
                  <div className="relative">
                    <input type="text" value={authorName}
                      onChange={(e) => setAuthorName(e.target.value.slice(0, MAX_AUTHOR_LENGTH))}
                      placeholder="이름이나 별명 (안 써도 돼요)"
                      className="input-handwritten" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>
                      {authorName.length}/{MAX_AUTHOR_LENGTH}
                    </span>
                  </div>
                </>
              )}

              {error && <p className="text-handwritten text-xs text-center" style={{ color: "var(--flannel-red)" }}>{error}</p>}
              <button onClick={handleConfirm} className="btn-crayon btn-red w-full">완료</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FillPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>로딩 중...</p>
        </div>
      </div>
    }>
      <FillFlow />
    </Suspense>
  );
}
