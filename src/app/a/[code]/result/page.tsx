"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback, Suspense } from "react";
import { getOwnerKey } from "@/lib/owner-key";
import type { Album, Slot } from "@/types";

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

const SLOT_ROTATIONS = [-1.2, 1.5, -0.8, 1.8, -1.5, 0.6, -2, 1.2, 0.4, -1.8, 1, -0.5];

/**
 * next/font는 폰트 이름을 해시된 이름(예: "__Gaegu_xxxx")으로 바꿔 등록한다.
 * 그래서 캔버스에서 "Gaegu"라고 쓰면 폰트를 못 찾고 기본 폰트로 그려진다.
 * 실제 등록된 이름은 CSS 변수 --font-gaegu에 들어 있으니 그걸 쓴다.
 */
function getHandwrittenFontFamily(): string {
  const fromVar = getComputedStyle(document.documentElement).getPropertyValue("--font-gaegu").trim();
  return `${fromVar ? fromVar + ", " : ""}Gaegu, cursive, sans-serif`;
}

/** 캔버스에 쓸 글자들의 폰트(한글 구간 포함)를 미리 받아 둔다. */
async function preloadCanvasFont(family: string, texts: string[]) {
  if (!("fonts" in document)) return;
  const sample = texts.join("");
  try {
    await Promise.all([
      document.fonts.load(`bold 64px ${family}`, sample),
      document.fonts.load(`32px ${family}`, sample),
    ]);
    await document.fonts.ready;
  } catch {
    // 폰트를 못 받아도 기본 폰트로 그린다
  }
}

/** 최대 폭을 넘으면 말줄임표로 자른다. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
  return t + "…";
}

function ResultContent() {
  const { code } = useParams<{ code: string }>();
  const [album, setAlbum] = useState<Album | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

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

  async function generateImage() {
    if (!album || !canvasRef.current) return;
    setGenerating(true);

    const fontFamily = getHandwrittenFontFamily();
    const siteHost = window.location.host;
    const labelTexts = slots.map((sl) => `${MONTH_LABELS[sl.month - 1]} · ${sl.title ?? ""}`);
    await preloadCanvasFont(fontFamily, [
      `${album.owner_name}의 ${album.year}`,
      "올해의 12칸 — 올해의 추억을 손그림 앨범 한 장으로 …· 완성! 그린 사람",
      ...slots.map((sl) => sl.author_name ?? ""),
      siteHost,
      ...MONTH_LABELS,
      ...labelTexts,
    ]);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    // ── 배경: 종이색 ──
    ctx.fillStyle = "#F3EFE6";
    ctx.fillRect(0, 0, W, H);

    // ── 바느질 점선 테두리 ──
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "#2A221E";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.25;
    ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);

    // ── 타이틀 ──
    ctx.textAlign = "center";
    ctx.fillStyle = "#B42A22";
    ctx.font = `bold 64px ${fontFamily}`;
    ctx.fillText(`${album.owner_name}의 ${album.year}`, W / 2, 140);

    // ── 부제 ──
    ctx.fillStyle = "#8C847C";
    ctx.font = `32px ${fontFamily}`;
    ctx.fillText("올해의 12칸", W / 2, 190);

    // ── 12칸 그리드 ──
    const filledForLayout = slots.filter((sl) => sl.status === "filled");
    const hasAuthors = filledForLayout.some((sl) => !!sl.author_name);
    const isComplete = filledForLayout.length >= 12;

    // ── 12칸 완성 도장 ──
    if (isComplete) {
      ctx.save();
      ctx.translate(W - 118, 122);
      ctx.rotate(-12 * Math.PI / 180);
      ctx.strokeStyle = "#B42A22";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#B42A22";
      ctx.textAlign = "center";
      ctx.font = `bold 32px ${fontFamily}`;
      ctx.fillText("12칸", 0, -4);
      ctx.font = `bold 28px ${fontFamily}`;
      ctx.fillText("완성!", 0, 28);
      ctx.restore();
    }

    const gridTop = 230;
    const gridPadding = 60;
    const cols = 3;
    const rows = 4;
    const gap = 20;
    const availW = W - gridPadding * 2;
    const cellW = (availW - gap * (cols - 1)) / cols;
    // 폴라로이드 하단 여백 (그린 사람 줄이 있으면 조금 더)
    const cellH = cellW + (hasAuthors ? 62 : 40);

    const filledSlots = new Map(slots.filter(s => s.status === "filled").map(s => [s.month, s]));

    // 이미지 로딩
    const imagePromises: Promise<{ month: number; img: HTMLImageElement } | null>[] = [];
    for (let m = 1; m <= 12; m++) {
      const slot = filledSlots.get(m);
      if (slot?.image_path) {
        imagePromises.push(
          new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => resolve({ month: m, img });
            img.onerror = () => resolve(null);
            img.src = slot.image_path!;
          })
        );
      }
    }
    const loadedImages = (await Promise.all(imagePromises)).filter(Boolean) as { month: number; img: HTMLImageElement }[];
    const imageMap = new Map(loadedImages.map(li => [li.month, li.img]));

    for (let m = 1; m <= 12; m++) {
      const col = (m - 1) % cols;
      const row = Math.floor((m - 1) / cols);
      const x = gridPadding + col * (cellW + gap);
      const y = gridTop + row * (cellH + gap);
      const rotation = SLOT_ROTATIONS[m - 1] * Math.PI / 180;

      ctx.save();
      ctx.translate(x + cellW / 2, y + cellH / 2);
      ctx.rotate(rotation);

      const slot = filledSlots.get(m);
      const img = imageMap.get(m);

      if (slot && img) {
        // 폴라로이드 카드
        ctx.fillStyle = "#fff";
        ctx.shadowColor = "rgba(42,34,30,0.15)";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 3;
        ctx.fillRect(-cellW / 2, -cellH / 2, cellW, cellH);
        ctx.shadowColor = "transparent";

        // 테두리
        ctx.strokeStyle = "#2A221E";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-cellW / 2, -cellH / 2, cellW, cellH);

        // 이미지 (position 반영 crop)
        const imgSize = cellW - 12;
        const posX = (slot.image_pos_x ?? 50) / 100;
        const posY = (slot.image_pos_y ?? 50) / 100;
        const natW = img.naturalWidth;
        const natH = img.naturalHeight;
        const scale = Math.max(1, 1); // object-cover: crop to square
        const cropSize = Math.min(natW, natH);
        const sx = (natW - cropSize) * posX;
        const sy = (natH - cropSize) * posY;
        ctx.drawImage(img, sx, sy, cropSize, cropSize, -imgSize / 2, -cellH / 2 + 6, imgSize, imgSize);

        // 라벨
        ctx.fillStyle = "#2A221E";
        ctx.font = `24px ${fontFamily}`;
        ctx.textAlign = "center";
        const label = slot.title ? `${MONTH_LABELS[m - 1]} · ${slot.title}` : MONTH_LABELS[m - 1];
        if (slot.author_name) {
          ctx.fillText(fitText(ctx, label, cellW - 16), 0, cellH / 2 - 34);
          ctx.fillStyle = "#8C847C";
          ctx.font = `20px ${fontFamily}`;
          ctx.fillText(fitText(ctx, `그린 사람 ${slot.author_name}`, cellW - 16), 0, cellH / 2 - 9);
        } else {
          ctx.fillText(fitText(ctx, label, cellW - 16), 0, cellH / 2 - (hasAuthors ? 22 : 10));
        }
      } else {
        // 빈칸
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = "#8C847C";
        ctx.lineWidth = 2;
        ctx.strokeRect(-cellW / 2, -cellH / 2, cellW, cellH);
        ctx.setLineDash([]);

        ctx.fillStyle = "#8C847C";
        ctx.font = `26px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillText(MONTH_LABELS[m - 1], 0, 4);
      }

      ctx.restore();
    }

    // ── 하단 텍스트 ──
    const bottomY = gridTop + rows * (cellH + gap) + (hasAuthors ? 28 : 40);
    ctx.fillStyle = "#8C847C";
    ctx.font = `30px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText("올해의 12칸 — 올해의 추억을 손그림 앨범 한 장으로", W / 2, bottomY);

    // ── 사이트 주소 (저장본을 본 사람이 찾아올 수 있게) ──
    ctx.fillStyle = "#B42A22";
    ctx.font = `bold 34px ${fontFamily}`;
    ctx.fillText(siteHost, W / 2, bottomY + (hasAuthors ? 44 : 52));

    // ── 결과 URL 생성 ──
    const dataUrl = canvas.toDataURL("image/png");
    setImageUrl(dataUrl);
    setGenerating(false);
  }

  useEffect(() => {
    if (album && !loading) generateImage();
  }, [album, loading]);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>불러오는 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh plaid-bg">
      <div className="content-container px-4 py-6">
        <div className="paper-surface stitched-border p-4 text-center" style={{ borderRadius: "4px" }}>
          <p className="title-handwritten text-xl mb-1">
            {slots.filter((sl) => sl.status === "filled").length >= 12 ? "12칸 완성!" : "결과물 저장"}
          </p>
          <p className="text-handwritten text-xs mb-4" style={{ color: "var(--pencil-gray)" }}>
            인스타 스토리 크기(9:16)로 저장돼요
          </p>

          {generating ? (
            <div className="py-20">
              <img src="/assets/stickers/star-1.png" alt="" className="w-28 mx-auto mb-3 float-anim" />
              <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>이미지 만드는 중...</p>
            </div>
          ) : imageUrl ? (
            <>
              <img src={imageUrl} alt="결과물" className="w-full max-w-[300px] mx-auto rounded shadow-lg mb-4" />
              <div className="flex gap-3">
                <button onClick={handleShare} className="btn-crayon btn-green flex-1">공유하기</button>
                <button onClick={handleDownload} className="btn-crayon btn-red flex-1">저장하기</button>
              </div>
            </>
          ) : (
            <p className="text-handwritten text-sm py-10" style={{ color: "var(--pencil-gray)" }}>채워진 칸이 없어요</p>
          )}
        </div>

        {/* 숨겨진 캔버스 */}
        <canvas ref={canvasRef} className="hidden" />

        <div className="mt-4 text-center">
          <a href={`/a/${code}`} className="text-handwritten text-sm underline" style={{ color: "var(--paper)" }}>
            앨범으로 돌아가기
          </a>
        </div>
      </div>
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>불러오는 중...</p>
        </div>
      </div>
    }>
      <ResultContent />
    </Suspense>
  );
}
