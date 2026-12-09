"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useState, Suspense } from "react";
import { CAPTION_TEMPLATES, MAX_NAME_LENGTH, MAX_CAPTION_LENGTH } from "@/types";
import { getDeviceId } from "@/lib/device-id";

type Step = "name" | "photo" | "consent" | "caption" | "generating" | "preview";

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

function FillFlow() {
  const { code } = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const month = Number(searchParams.get("m") || "1");
  const router = useRouter();

  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [customCaption, setCustomCaption] = useState("");
  const [generatedImage, setGeneratedImage] = useState("");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setError("10MB 이하의 사진만 올릴 수 있어요"); return; }
    if (!file.type.startsWith("image/")) { setError("이미지 파일만 올릴 수 있어요"); return; }
    setError("");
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
        const data = await res.json();
        throw new Error(data.error || "변환에 실패했어요");
      }
      const data = await res.json();
      setGeneratedImage(data.imageUrl);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "변환에 실패했어요");
      setStep("caption");
    }
  }

  async function handleConfirm() {
    const deviceId = getDeviceId();
    const finalCaption = caption === "custom" ? customCaption : caption;
    const res = await fetch(`/api/albums/${code}/slots/${month}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ friendName: name, caption: finalCaption, imagePath: generatedImage, deviceId }),
    });
    if (res.ok) {
      router.push(`/a/${code}/done`);
    } else {
      const data = await res.json();
      setError(data.error || "저장에 실패했어요");
    }
  }

  function handleRetry() {
    if (retryCount >= 1) { setError("다시 만들기는 1회까지 가능해요"); return; }
    setRetryCount((c) => c + 1);
    handleGenerate();
  }

  const progressPct =
    step === "name" ? 16 : step === "photo" ? 32 : step === "consent" ? 48
    : step === "caption" ? 64 : step === "generating" ? 80 : 100;

  return (
    <div className="min-h-dvh plaid-bg px-4 py-6">
      {/* 장식 */}
      <img src="/assets/stickers/sticker-star.png" alt="" className="fixed top-4 right-4 w-8 opacity-40 pointer-events-none" />

      <div className="paper-surface stitched-border px-5 py-6" style={{ borderRadius: "4px" }}>
        {/* 진행도 */}
        <div className="flex items-center gap-2 mb-6">
          <span className="speech-bubble">{MONTH_LABELS[month - 1]}</span>
          <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--cream)" }}>
            <div className="h-full rounded-full transition-all duration-300" style={{ background: "var(--flannel-red)", width: `${progressPct}%` }} />
          </div>
        </div>

        {/* 이름 */}
        {step === "name" && (
          <div className="flex flex-col gap-5">
            <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>이름을 알려주세요</h2>
            <input
              type="text" value={name}
              onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
              placeholder="이름 (최대 8자)" className="input-handwritten" autoFocus
            />
            <p className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>{name.length}/{MAX_NAME_LENGTH}</p>
            <button onClick={() => setStep("photo")} disabled={!name.trim()} className="btn-crayon btn-red w-full">다음</button>
          </div>
        )}

        {/* 사진 */}
        {step === "photo" && (
          <div className="flex flex-col gap-5">
            <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>사진을 골라주세요</h2>
            <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>손그림으로 바뀌어요</p>
            <label className="flex flex-col items-center justify-center aspect-square rounded cursor-pointer"
              style={{ border: "2.5px dashed var(--pencil-gray)", background: "var(--cream)" }}>
              {photoPreview ? (
                <img src={photoPreview} alt="선택한 사진" className="w-full h-full object-cover rounded" />
              ) : (
                <>
                  <img src="/assets/stickers/sticker-heart.png" alt="" className="w-10 mb-2 opacity-60" />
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
            <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>확인해주세요</h2>
            {photoPreview && <img src={photoPreview} alt="선택한 사진" className="w-full aspect-square object-cover rounded polaroid-card" />}
            <button onClick={() => setStep("caption")} className="btn-crayon btn-red w-full">사진 속 사람들에게 허락받았어요</button>
            <button onClick={() => setStep("photo")} className="btn-crayon btn-outline-ink w-full">다른 사진 고르기</button>
          </div>
        )}

        {/* 문구 */}
        {step === "caption" && (
          <div className="flex flex-col gap-4">
            <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>어떤 날이었나요?</h2>
            <div className="grid grid-cols-2 gap-2">
              {CAPTION_TEMPLATES.map((tmpl) => (
                <button key={tmpl}
                  onClick={() => { setCaption(tmpl); setCustomCaption(""); }}
                  className="text-handwritten py-3 px-3 rounded text-sm transition-all"
                  style={{
                    border: caption === tmpl ? "2.5px solid var(--flannel-red)" : "2px solid var(--pencil-gray)",
                    background: caption === tmpl ? "rgba(180,42,34,0.08)" : "var(--cream)",
                    fontWeight: caption === tmpl ? 700 : 400,
                    color: "var(--ink)",
                  }}
                >{tmpl}</button>
              ))}
            </div>
            <div className="relative">
              <input type="text" value={customCaption}
                onChange={(e) => { setCustomCaption(e.target.value.slice(0, MAX_CAPTION_LENGTH)); setCaption("custom"); }}
                placeholder="직접 입력 (최대 12자)" className="input-handwritten" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>
                {customCaption.length}/{MAX_CAPTION_LENGTH}
              </span>
            </div>
            {error && <p className="text-handwritten text-xs" style={{ color: "var(--flannel-red)" }}>{error}</p>}
            <button onClick={handleGenerate}
              disabled={!caption || (caption === "custom" && !customCaption.trim())}
              className="btn-crayon btn-red w-full mt-1">그림으로 바꾸기</button>
          </div>
        )}

        {/* 변환 중 */}
        {step === "generating" && (
          <div className="flex flex-col items-center justify-center min-h-[50dvh] gap-4">
            <img src="/assets/stickers/sticker-star.png" alt="" className="w-14 float-anim" />
            <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>손그림으로 바꾸는 중...</p>
          </div>
        )}

        {/* 미리보기 */}
        {step === "preview" && (
          <div className="flex flex-col gap-5">
            <h2 className="text-handwritten text-xl font-bold" style={{ color: "var(--ink)" }}>어때요?</h2>
            {generatedImage && (
              <div className="polaroid-card overflow-hidden">
                <img src={generatedImage} alt="변환된 그림" className="w-full aspect-square object-cover" />
                <div className="px-2 py-2 text-center">
                  <p className="text-handwritten text-sm" style={{ color: "var(--ink)" }}>
                    {MONTH_LABELS[month - 1]} · {name}
                  </p>
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={handleRetry} disabled={retryCount >= 1}
                className="btn-crayon btn-outline-ink flex-1" style={{ opacity: retryCount >= 1 ? 0.4 : 1 }}>
                다시 만들기 ({1 - retryCount}회)
              </button>
              <button onClick={handleConfirm} className="btn-crayon btn-red flex-1">이걸로 할래요</button>
            </div>
            {error && <p className="text-handwritten text-xs text-center" style={{ color: "var(--flannel-red)" }}>{error}</p>}
          </div>
        )}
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
