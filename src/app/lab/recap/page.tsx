"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { getSerifFontFamily, getUiFontFamily } from "@/lib/minimal";
import { RECAP_SAMPLES } from "@/lib/recap-samples";
import { buildRecapData, RECAP_H, RECAP_W, type RecapData } from "@/lib/recap-canvas";
import { RECAP_STYLES, type RecapStyleId } from "@/lib/recap-styles";

/**
 * 영상 시안: 저장 이미지 스타일마다 다르게 움직인다 (recap-styles.ts의 motion 참고).
 * ?style=calendar|editorial|index 로 처음 스타일을 고를 수 있다.
 * ?code=앨범코드 로 실제 앨범, 없으면 샘플 그림으로 보여 준다.
 * 녹화는 브라우저의 MediaRecorder로 기기 안에서만 한다(서버 비용 없음).
 */

function pickMimeType(): string {
  const options = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  if (typeof MediaRecorder === "undefined") return "";
  return options.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

function RecapLab() {
  const params = useSearchParams();
  const code = params.get("code");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef<RecapData | null>(null);
  const rafRef = useRef<number>(0);
  const initialStyle = (RECAP_STYLES.find((x) => x.id === params.get("style"))?.id ?? "minimal") as RecapStyleId;
  const [styleId, setStyleId] = useState<RecapStyleId>(initialStyle);
  const style = RECAP_STYLES.find((x) => x.id === styleId) ?? RECAP_STYLES[0];
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [video, setVideo] = useState<{ url: string; type: string } | null>(null);

  // 데이터 불러오기
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const font = getUiFontFamily();
      const host = window.location.host;
      let data: RecapData;
      if (code) {
        const res = await fetch(`/api/albums/${code}`);
        if (!res.ok) { setError("앨범을 찾지 못했어요"); return; }
        const json = await res.json();
        data = await buildRecapData(json.album, json.slots, font, host, getSerifFontFamily());
      } else {
        data = await buildRecapData(
          { owner_name: "한솜", year: new Date().getFullYear() },
          RECAP_SAMPLES,
          font,
          host,
          getSerifFontFamily(),
        );
      }
      if (cancelled) return;
      if (!data.cells.some((c) => c.image)) { setError("채워진 칸이 아직 없어요"); return; }
      dataRef.current = data;
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, [code]);

  /** 처음부터 한 번 재생. 끝나면 resolve */
  const play = useCallback((): Promise<void> => {
    const canvas = canvasRef.current;
    const data = dataRef.current;
    if (!canvas || !data) return Promise.resolve();
    cancelAnimationFrame(rafRef.current);
    const ctx = canvas.getContext("2d")!;
    const total = style.duration(data);
    const start = performance.now();
    return new Promise((resolve) => {
      const frame = (now: number) => {
        const t = (now - start) / 1000;
        style.draw(ctx, data, Math.min(t, total));
        if (t < total) rafRef.current = requestAnimationFrame(frame);
        else resolve();
      };
      rafRef.current = requestAnimationFrame(frame);
    });
  }, [style]);

  useEffect(() => {
    if (ready) play();
    return () => cancelAnimationFrame(rafRef.current);
  }, [ready, play]);

  async function handleRecord() {
    const canvas = canvasRef.current;
    const mimeType = pickMimeType();
    if (!canvas || !mimeType || !("captureStream" in canvas)) {
      setError("이 브라우저에서는 영상 저장이 안 돼요");
      return;
    }
    setError("");
    setVideo(null);
    setRecording(true);
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((r) => { recorder.onstop = () => r(); });
    recorder.start(250);
    await play();
    // 마지막 장면이 조금 더 담기게
    await new Promise((r) => setTimeout(r, 300));
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    const type = mimeType.split(";")[0];
    setVideo({ url: URL.createObjectURL(new Blob(chunks, { type })), type });
    setRecording(false);
  }

  async function handleShare() {
    if (!video) return;
    const ext = video.type === "video/mp4" ? "mp4" : "webm";
    const file = new File([await (await fetch(video.url)).blob()], `12kan.${ext}`, { type: video.type });
    try {
      await navigator.share({ files: [file] });
    } catch {
      const a = document.createElement("a");
      a.href = video.url;
      a.download = file.name;
      a.click();
    }
  }

  return (
    <div className="theme-min min-h-dvh">
      <div className="content-container px-5 pt-5 pb-10">
        <div className="flex items-baseline justify-between">
          {code ? <a href={`/a/${code}`} className="min-label">← 앨범</a> : <span className="min-label">샘플</span>}
          <span className="min-label">(video) 시안</span>
        </div>

        <div className="flex justify-center gap-1.5 mt-5">
          {RECAP_STYLES.map((x) => (
            <button
              key={x.id}
              disabled={recording}
              onClick={() => { setStyleId(x.id); setVideo(null); }}
              className="min-label px-3 py-1.5 rounded-full"
              style={
                styleId === x.id
                  ? { background: "var(--min-ink)", color: "var(--bone)" }
                  : { boxShadow: "inset 0 0 0 1px var(--min-line)" }
              }
            >
              {x.label}
            </button>
          ))}
        </div>
        <p className="min-label text-center mt-3">{style.motion}</p>

        <div className="mt-5 mx-auto max-w-[300px]">
          <canvas
            ref={canvasRef}
            width={RECAP_W}
            height={RECAP_H}
            className="w-full block"
            style={{ boxShadow: "0 0 0 1px var(--min-line)", aspectRatio: "9 / 16" }}
          />
        </div>

        {error && <p className="min-label text-center mt-4">{error}</p>}
        {!ready && !error && <p className="min-label text-center mt-4">불러오는 중</p>}

        {ready && (
          <div className="flex gap-2 mt-6">
            <button onClick={() => play()} disabled={recording} className="min-btn flex-1">다시 보기</button>
            <button onClick={handleRecord} disabled={recording} className="min-btn min-btn-solid flex-1">
              {recording ? "녹화 중" : "영상으로 저장"}
            </button>
          </div>
        )}

        {video && (
          <div className="mt-8">
            <p className="min-label text-center mb-3">({video.type === "video/mp4" ? "mp4" : "webm"}) 녹화된 영상</p>
            <video src={video.url} controls playsInline className="w-full max-w-[300px] mx-auto block" />
            <button onClick={handleShare} className="min-btn min-btn-solid w-full mt-4">공유하기</button>
          </div>
        )}

        <p className="min-label text-center mt-8 leading-relaxed">
          녹화하는 동안 화면을 끄거나 다른 앱으로 넘어가면 영상이 끊겨요.
        </p>
      </div>
    </div>
  );
}

export default function RecapLabPage() {
  return (
    <Suspense fallback={<div className="theme-min min-h-dvh" />}>
      <RecapLab />
    </Suspense>
  );
}
