"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { getSerifFontFamily, getUiFontFamily } from "@/lib/minimal";
import { buildRecapData, RECAP_H, RECAP_W, type RecapData } from "@/lib/recap-canvas";
import { RECAP_SAMPLES } from "@/lib/recap-samples";
import { RECAP_STYLES } from "@/lib/recap-styles";

/**
 * 저장 이미지 스타일 비교: 같은 앨범을 네 가지 스타일로 옆으로 넘겨 보며 비교.
 * ?code=앨범코드 면 실제 앨범, 없으면 샘플 그림.
 */
function StylesLab() {
  const code = useSearchParams().get("code");
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const [data, setData] = useState<RecapData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const font = getUiFontFamily();
      const serif = getSerifFontFamily();
      const host = window.location.host;
      let d: RecapData;
      if (code) {
        const res = await fetch(`/api/albums/${code}`);
        if (!res.ok) { setError("앨범을 찾지 못했어요"); return; }
        const json = await res.json();
        d = await buildRecapData(json.album, json.slots, font, host, serif);
      } else {
        d = await buildRecapData({ owner_name: "한솜", year: new Date().getFullYear() }, RECAP_SAMPLES, font, host, serif);
      }
      if (!cancelled) setData(d);
    })();
    return () => { cancelled = true; };
  }, [code]);

  useEffect(() => {
    if (!data) return;
    RECAP_STYLES.forEach((s, i) => {
      const c = canvases.current[i];
      if (c) s.draw(c.getContext("2d")!, data);
    });
  }, [data]);

  return (
    <div className="theme-min min-h-dvh">
      <div className="px-5 pt-5">
        <div className="flex items-baseline justify-between">
          {code ? <a href={`/a/${code}`} className="min-label">← 앨범</a> : <span className="min-label">샘플</span>}
          <span className="min-label">(styles) {RECAP_STYLES.length}</span>
        </div>
        <p className="min-label mt-2">옆으로 넘겨서 비교해 보세요</p>
      </div>

      {error && <p className="min-label text-center mt-10">{error}</p>}
      {!data && !error && <p className="min-label text-center mt-10">불러오는 중</p>}

      <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory px-5 py-6" style={{ scrollbarWidth: "none" }}>
        {RECAP_STYLES.map((s, i) => (
          <figure key={s.id} className="snap-center shrink-0 w-[76vw] max-w-[320px]">
            <canvas
              ref={(el) => { canvases.current[i] = el; }}
              width={RECAP_W}
              height={RECAP_H}
              className="w-full block"
              style={{ aspectRatio: "9 / 16", boxShadow: "0 0 0 1px var(--min-line)" }}
            />
            <figcaption className="flex justify-between items-baseline mt-2">
              <span className="text-[13px]">{s.label}</span>
              <a href={`/lab/recap?style=${s.id}${code ? `&code=${code}` : ""}`} className="min-label underline underline-offset-4">
                영상으로 보기
              </a>
            </figcaption>
          </figure>
        ))}
      </div>

      {code && (
        <div className="px-5 pb-10">
          <a href={`/a/${code}/result`} className="min-btn min-btn-solid w-full inline-flex items-center justify-center">
            골라서 저장하러 가기
          </a>
        </div>
      )}
    </div>
  );
}

export default function StylesLabPage() {
  return (
    <Suspense fallback={<div className="theme-min min-h-dvh" />}>
      <StylesLab />
    </Suspense>
  );
}
