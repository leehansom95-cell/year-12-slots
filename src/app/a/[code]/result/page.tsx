"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback, Suspense } from "react";
import { getOwnerKey } from "@/lib/owner-key";
import { getSerifFontFamily, getUiFontFamily } from "@/lib/minimal";
import { buildRecapData, RECAP_H, RECAP_W, type RecapData } from "@/lib/recap-canvas";
import { RECAP_STYLES, type RecapStyleId } from "@/lib/recap-styles";
import type { Album, Slot } from "@/types";

function ResultContent() {
  const { code } = useParams<{ code: string }>();
  const [album, setAlbum] = useState<Album | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [style, setStyle] = useState<RecapStyleId>("minimal");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef<RecapData | null>(null);

  const fetchAlbum = useCallback(async () => {
    const ownerKey = getOwnerKey(code);
    const url = ownerKey ? `/api/albums/${code}?key=${ownerKey}` : `/api/albums/${code}`;
    const res = await fetch(url);
    if (!res.ok) { setLoading(false); return; }
    const data = await res.json();
    setAlbum(data.album);
    setSlots(data.slots);
    setLoading(false);
  }, [code]);

  useEffect(() => { fetchAlbum(); }, [fetchAlbum]);

  const generateImage = useCallback(async () => {
    if (!album || !canvasRef.current) return;
    setGenerating(true);
    if (!dataRef.current) {
      dataRef.current = await buildRecapData(album, slots, getUiFontFamily(), window.location.host, getSerifFontFamily());
    }
    const canvas = canvasRef.current;
    canvas.width = RECAP_W;
    canvas.height = RECAP_H;
    const draw = RECAP_STYLES.find((s) => s.id === style)?.draw ?? RECAP_STYLES[0].draw;
    draw(canvas.getContext("2d")!, dataRef.current);
    setImageUrl(canvas.toDataURL("image/png"));
    setGenerating(false);
  }, [album, slots, style]);

  useEffect(() => {
    if (album && !loading) generateImage();
  }, [album, loading, generateImage]);

  function handleDownload() {
    if (!imageUrl) return;
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = `${album?.owner_name ?? "album"}-${album?.year ?? "2026"}.png`;
    a.click();
  }

  async function handleShare() {
    if (!imageUrl) return;
    try {
      const blob = await (await fetch(imageUrl)).blob();
      const file = new File([blob], "album.png", { type: "image/png" });
      await navigator.share({ files: [file] });
    } catch {
      handleDownload();
    }
  }

  const filled = slots.filter((sl) => sl.status === "filled").length;

  return (
    <div className="theme-min min-h-dvh">
      <div className="content-container px-5 pt-5 pb-10">
        <div className="flex items-baseline justify-between">
          <a href={`/a/${code}`} className="min-label">← 앨범</a>
          <span className="min-label">{filled} / 12</span>
        </div>

        <p className="text-center mt-8 text-[15px]">{filled >= 12 ? "(12) 완성" : "(save)"}</p>
        <p className="min-label text-center mt-1">스토리 크기(9:16) 이미지로 저장돼요</p>

        <div className="flex justify-center gap-1.5 mt-5">
          {RECAP_STYLES.map((s) => (
            <button
              key={s.id}
              onClick={() => setStyle(s.id)}
              className="min-label px-3 py-1.5 rounded-full"
              style={
                style === s.id
                  ? { background: "var(--min-ink)", color: "var(--bone)" }
                  : { boxShadow: "inset 0 0 0 1px var(--min-line)" }
              }
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {loading || generating ? (
            <p className="min-label text-center py-24">{loading ? "불러오는 중" : "이미지 만드는 중"}</p>
          ) : imageUrl ? (
            <>
              <img
                src={imageUrl}
                alt="저장할 이미지"
                className="w-full max-w-[300px] mx-auto block"
                style={{ boxShadow: "0 0 0 1px var(--min-line)" }}
              />
              <div className="flex gap-2 mt-6">
                <button onClick={handleDownload} className="min-btn flex-1">저장하기</button>
                <button onClick={handleShare} className="min-btn min-btn-solid flex-1">공유하기</button>
              </div>
              <a href={`/lab/recap?code=${code}`} className="min-label block text-center mt-5 underline underline-offset-4">
                영상으로 만들기 (시안)
              </a>
            </>
          ) : (
            <p className="min-label text-center py-24">앨범을 찾지 못했어요</p>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense fallback={<div className="theme-min min-h-dvh" />}>
      <ResultContent />
    </Suspense>
  );
}
