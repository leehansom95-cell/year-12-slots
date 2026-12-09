"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useState, Suspense } from "react";
import { CAPTION_TEMPLATES, MAX_NAME_LENGTH, MAX_CAPTION_LENGTH } from "@/types";
import { getDeviceId } from "@/lib/device-id";

type Step = "name" | "photo" | "consent" | "caption" | "generating" | "preview";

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

  const MONTH_LABELS = [
    "1월", "2월", "3월", "4월", "5월", "6월",
    "7월", "8월", "9월", "10월", "11월", "12월",
  ];

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("10MB 이하의 사진만 올릴 수 있어요");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("이미지 파일만 올릴 수 있어요");
      return;
    }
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
      body: JSON.stringify({
        friendName: name,
        caption: finalCaption,
        imagePath: generatedImage,
        deviceId,
      }),
    });

    if (res.ok) {
      router.push(`/a/${code}/done`);
    } else {
      const data = await res.json();
      setError(data.error || "저장에 실패했어요");
    }
  }

  function handleRetry() {
    if (retryCount >= 1) {
      setError("다시 만들기는 1회까지 가능해요");
      return;
    }
    setRetryCount((c) => c + 1);
    handleGenerate();
  }

  return (
    <div className="min-h-dvh paper-bg px-6 py-8">
      {/* 진행 표시 */}
      <div className="flex items-center gap-2 mb-6">
        <span className="text-sm text-muted">{MONTH_LABELS[month - 1]}</span>
        <div className="flex-1 h-1 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-accent rounded-full transition-all duration-300"
            style={{
              width: `${
                step === "name" ? 16
                : step === "photo" ? 32
                : step === "consent" ? 48
                : step === "caption" ? 64
                : step === "generating" ? 80
                : 100
              }%`,
            }}
          />
        </div>
      </div>

      {/* 이름 입력 */}
      {step === "name" && (
        <div className="flex flex-col gap-6">
          <h2 className="text-xl font-bold">이름을 알려주세요</h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
            placeholder="이름 (최대 8자)"
            className="w-full px-4 py-3 rounded-lg border-2 border-border bg-card text-foreground focus:border-accent focus:outline-none transition-colors"
            autoFocus
          />
          <p className="text-xs text-muted">{name.length}/{MAX_NAME_LENGTH}</p>
          <button
            onClick={() => setStep("photo")}
            disabled={!name.trim()}
            className="py-3 rounded-lg bg-accent text-white text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-95 transition-all"
          >
            다음
          </button>
        </div>
      )}

      {/* 사진 선택 */}
      {step === "photo" && (
        <div className="flex flex-col gap-6">
          <h2 className="text-xl font-bold">사진을 골라주세요</h2>
          <p className="text-sm text-muted">손그림으로 바뀌어요</p>
          <label className="flex flex-col items-center justify-center aspect-square rounded-lg border-2 border-dashed border-border bg-card cursor-pointer hover:border-accent/50 transition-colors">
            {photoPreview ? (
              <img src={photoPreview} alt="선택한 사진" className="w-full h-full object-cover rounded-lg" />
            ) : (
              <>
                <span className="text-3xl mb-2">📷</span>
                <span className="text-sm text-muted">눌러서 사진 선택</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />
          </label>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      )}

      {/* 동의 */}
      {step === "consent" && (
        <div className="flex flex-col gap-6">
          <h2 className="text-xl font-bold">확인해주세요</h2>
          {photoPreview && (
            <img src={photoPreview} alt="선택한 사진" className="w-full aspect-square object-cover rounded-lg" />
          )}
          <button
            onClick={() => setStep("caption")}
            className="py-3 rounded-lg bg-accent text-white text-sm font-medium hover:brightness-95 transition-all"
          >
            사진 속 사람들에게 허락받았어요
          </button>
          <button
            onClick={() => setStep("photo")}
            className="py-3 rounded-lg border-2 border-border text-sm font-medium hover:bg-foreground/5 transition-colors"
          >
            다른 사진 고르기
          </button>
        </div>
      )}

      {/* 문구 */}
      {step === "caption" && (
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">어떤 날이었나요?</h2>
          <div className="grid grid-cols-2 gap-2">
            {CAPTION_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl}
                onClick={() => { setCaption(tmpl); setCustomCaption(""); }}
                className={`py-3 px-3 rounded-lg border-2 text-sm transition-all ${
                  caption === tmpl
                    ? "border-accent bg-accent/10 font-medium"
                    : "border-border hover:border-accent/40"
                }`}
              >
                {tmpl}
              </button>
            ))}
          </div>
          <div className="relative">
            <input
              type="text"
              value={customCaption}
              onChange={(e) => {
                setCustomCaption(e.target.value.slice(0, MAX_CAPTION_LENGTH));
                setCaption("custom");
              }}
              placeholder="직접 입력 (최대 12자)"
              className="w-full px-4 py-3 rounded-lg border-2 border-border bg-card text-foreground focus:border-accent focus:outline-none transition-colors"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
              {customCaption.length}/{MAX_CAPTION_LENGTH}
            </span>
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <button
            onClick={handleGenerate}
            disabled={!caption || (caption === "custom" && !customCaption.trim())}
            className="py-3 rounded-lg bg-accent text-white text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-95 transition-all mt-2"
          >
            그림으로 바꾸기
          </button>
        </div>
      )}

      {/* 변환 중 */}
      {step === "generating" && (
        <div className="flex flex-col items-center justify-center min-h-[60dvh] gap-4">
          <div className="animate-pulse text-4xl">🎨</div>
          <p className="text-sm text-muted">손그림으로 바꾸는 중...</p>
        </div>
      )}

      {/* 미리보기 */}
      {step === "preview" && (
        <div className="flex flex-col gap-6">
          <h2 className="text-xl font-bold">어때요?</h2>
          {generatedImage && (
            <img
              src={generatedImage}
              alt="변환된 그림"
              className="w-full aspect-square object-cover rounded-lg hand-drawn-border"
            />
          )}
          <div className="flex gap-3">
            <button
              onClick={handleRetry}
              disabled={retryCount >= 1}
              className="flex-1 py-3 rounded-lg border-2 border-border text-sm font-medium disabled:opacity-40 hover:bg-foreground/5 transition-colors"
            >
              다시 만들기 ({1 - retryCount}회)
            </button>
            <button
              onClick={handleConfirm}
              className="flex-1 py-3 rounded-lg bg-accent text-white text-sm font-medium hover:brightness-95 transition-all"
            >
              이걸로 할래요
            </button>
          </div>
          {error && <p className="text-xs text-red-500 text-center">{error}</p>}
        </div>
      )}
    </div>
  );
}

export default function FillPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-dvh text-muted text-sm">로딩 중...</div>}>
      <FillFlow />
    </Suspense>
  );
}
