"use client";

/**
 * 포토부스 스타일 시안 페이지 (실험용, 앨범·서버와 연결 안 됨)
 * 고른 사진은 이 브라우저 안에서만 쓰이고 서버로 올라가지 않는다.
 */

import { useEffect, useRef, useState } from "react";
import { readTakenAt } from "@/lib/photo-date";
import { renderPhotoboothStory, type BoothFrame, type BoothTone } from "@/lib/photobooth";

interface Picked {
  image: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  takenAt: Date | null;
  thumb: string;
}

const MAX_SIDE = 900;

async function loadPhoto(file: File): Promise<Omit<Picked, "takenAt"> | null> {
  try {
    let source: ImageBitmap | HTMLImageElement;
    try {
      source = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      source = await new Promise<HTMLImageElement>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });
    }
    const w = "naturalWidth" in source ? source.naturalWidth : source.width;
    const h = "naturalHeight" in source ? source.naturalHeight : source.height;
    // 작게 줄여서 들고 있기 (12장을 원본으로 들고 있으면 폰 메모리가 부족해짐)
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
    if ("close" in source) source.close();
    const small = await createImageBitmap(c).catch(() => null);
    return {
      image: small ?? (c as unknown as HTMLImageElement),
      width: c.width,
      height: c.height,
      thumb: c.toDataURL("image/jpeg", 0.6),
    };
  } catch {
    return null;
  }
}

/** 화면을 그리는 중이 아니라 사진을 고르거나 그릴 때 읽기 (미리 렌더링 중엔 시간을 읽지 않음) */
function currentYear() {
  return new Date().getFullYear();
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export default function PhotoboothLabPage() {
  const [slots, setSlots] = useState<(Picked | null)[]>(Array(12).fill(null));
  const [name, setName] = useState("");
  const [tone, setTone] = useState<BoothTone>("bw");
  const [dateStamp, setDateStamp] = useState(true);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pickMonthRef = useRef<number | null>(null);
  const singleInputRef = useRef<HTMLInputElement | null>(null);

  // 바뀔 때마다 다시 그리기
  useEffect(() => {
    const handle = setTimeout(() => {
      const year = currentYear();
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvasRef.current = canvas;
      const frames: BoothFrame[] = slots.map((s, i) => ({
        month: i + 1,
        image: s?.image ?? null,
        imageWidth: s?.width,
        imageHeight: s?.height,
        takenAt: s?.takenAt ?? null,
      }));
      renderPhotoboothStory(
        canvas,
        frames,
        {
          year,
          name,
          tone,
          dateStamp,
          siteHost: window.location.host,
          sansFamily: "-apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
          monoFamily: "'Courier New', Courier, monospace",
        },
        makeCanvas
      );
      setPreview(canvas.toDataURL("image/jpeg", 0.9));
    }, 150);
    return () => clearTimeout(handle);
  }, [slots, name, tone, dateStamp]);

  // 여러 장 고르기: 찍은 달로 넣고, 그 달이 차 있거나 날짜가 없으면 앞쪽 빈 달에
  async function handleMany(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setBusy(true);
    setNotice("");
    const year = currentYear();
    const next = [...slots];
    let skipped = 0;
    for (const file of files) {
      const takenAt = await readTakenAt(file);
      const loaded = await loadPhoto(file);
      if (!loaded) { skipped++; continue; }
      const wanted = takenAt && takenAt.getFullYear() === year ? takenAt.getMonth() : -1;
      const idx = wanted >= 0 && !next[wanted] ? wanted : next.findIndex((s) => !s);
      if (idx < 0) { skipped++; continue; }
      next[idx] = { ...loaded, takenAt };
    }
    setSlots(next);
    setBusy(false);
    if (skipped > 0) setNotice(`${skipped}장은 넣을 칸이 없거나 열 수 없어서 뺐어요.`);
  }

  // 특정 달 한 칸만 고르기
  function pickFor(month: number) {
    pickMonthRef.current = month;
    singleInputRef.current?.click();
  }

  async function handleSingle(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const m = pickMonthRef.current;
    if (!file || m === null) return;
    setBusy(true);
    const takenAt = await readTakenAt(file);
    const loaded = await loadPhoto(file);
    setBusy(false);
    if (!loaded) { setNotice("이 사진은 열 수 없었어요."); return; }
    setSlots((prev) => prev.map((s, i) => (i === m ? { ...loaded, takenAt } : s)));
  }

  function clearMonth(month: number) {
    setSlots((prev) => prev.map((s, i) => (i === month ? null : s)));
  }

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.92));
    if (!blob) return;
    const file = new File([blob], `12kan-photobooth-${currentYear()}.jpg`, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch {
        // 공유 창을 닫은 경우 아래 다운로드로
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
  }

  const filled = slots.filter(Boolean).length;

  return (
    <div className="min-h-dvh" style={{ background: "#1c1917", color: "#f3efe6" }}>
      <div className="max-w-md mx-auto px-5 py-8">
        <p className="text-xs tracking-widest mb-2" style={{ fontFamily: "'Courier New', monospace", opacity: 0.6 }}>
          STYLE TEST · PHOTOBOOTH
        </p>
        <h1 className="text-2xl font-bold mb-2">포토부스 스타일 시안</h1>
        <p className="text-sm mb-6" style={{ opacity: 0.7 }}>
          사진을 고르면 이 폰 안에서 바로 포토부스 띠로 만들어요. 서버로 올라가지 않고, 앨범에도 저장되지 않아요.
        </p>

        {/* 사진 고르기 */}
        <label
          className="flex items-center justify-center py-4 mb-4 cursor-pointer text-base font-bold"
          style={{ border: "2px solid #f3efe6", borderRadius: 4, opacity: busy ? 0.6 : 1 }}
        >
          {busy ? "사진 준비하는 중..." : filled === 0 ? "사진 고르기 (최대 12장)" : `+ 사진 더 고르기 (${12 - filled}칸 남음)`}
          <input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={handleMany} />
        </label>
        <input ref={singleInputRef} type="file" accept="image/*" className="hidden" onChange={handleSingle} />
        {notice && <p className="text-xs mb-3" style={{ color: "#ff9a2e" }}>{notice}</p>}

        {/* 달별 칸 */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {slots.map((s, i) => (
            <div key={i} className="relative">
              <button
                onClick={() => pickFor(i)}
                className="w-full aspect-[4/5] overflow-hidden flex items-center justify-center text-xs"
                style={{ background: "#0d0c0b", border: "1px solid rgba(243,239,230,0.25)", borderRadius: 2 }}
              >
                {s ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.thumb} alt="" className="w-full h-full object-cover" style={{ filter: tone === "bw" ? "grayscale(1)" : undefined }} />
                ) : (
                  <span style={{ opacity: 0.5 }}>{i + 1}월</span>
                )}
              </button>
              {s && (
                <button
                  onClick={() => clearMonth(i)}
                  aria-label={`${i + 1}월 사진 빼기`}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 text-xs leading-5 text-center"
                  style={{ background: "#f3efe6", color: "#1c1917", borderRadius: 999 }}
                >
                  ×
                </button>
              )}
              {s && (
                <span className="absolute bottom-0.5 left-1 text-[10px]" style={{ fontFamily: "'Courier New', monospace", color: "#ff9a2e" }}>
                  {i + 1}월
                </span>
              )}
            </div>
          ))}
        </div>

        {/* 옵션 */}
        <div className="flex flex-col gap-3 mb-6">
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 10))}
            placeholder="이름 (예: 한솜)"
            className="px-3 py-2 text-sm"
            style={{ background: "transparent", border: "1px solid rgba(243,239,230,0.4)", borderRadius: 4, color: "#f3efe6" }}
          />
          <div className="flex gap-2">
            {(["bw", "color"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTone(t)}
                className="flex-1 py-2 text-sm"
                style={{
                  borderRadius: 4,
                  border: "1px solid #f3efe6",
                  background: tone === t ? "#f3efe6" : "transparent",
                  color: tone === t ? "#1c1917" : "#f3efe6",
                }}
              >
                {t === "bw" ? "흑백" : "바랜 컬러 필름"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={dateStamp} onChange={(e) => setDateStamp(e.target.checked)} />
            날짜 도장 넣기 (찍은 날짜가 없으면 달만)
          </label>
        </div>

        {/* 결과 */}
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="포토부스 스타일 12칸 미리보기" className="w-full mb-4" style={{ borderRadius: 4 }} />
        )}
        <button
          onClick={save}
          className="w-full py-3 text-base font-bold mb-10"
          style={{ background: "#ff9a2e", color: "#1c1917", borderRadius: 4 }}
        >
          이미지 저장하기
        </button>
      </div>
    </div>
  );
}
