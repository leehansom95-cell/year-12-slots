"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveOwnerKey } from "@/lib/owner-key";
import { MAX_NAME_LENGTH } from "@/types";

type Phase = "cover" | "opening" | "input" | "dropping" | "writing";


export default function LandingPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("cover");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const coverRef = useRef<HTMLDivElement>(null);

  function handleCoverTap() {
    setPhase("opening");
    setTimeout(() => setPhase("input"), 800);
  }

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerName: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "앨범 생성에 실패했습니다.");
        setLoading(false);
        return;
      }

      saveOwnerKey(data.album.code, data.ownerKey);

      // 떨어지는 애니메이션 후 앨범으로 이동
      setPhase("dropping");
      setTimeout(() => setPhase("writing"), 650);
      setTimeout(() => router.push(`/a/${data.album.code}`), 1800);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh plaid-bg flex flex-col items-center justify-center px-6 py-10 relative overflow-hidden">
      {/* 장식 — 모바일+PC 양쪽 고려 */}
      {/* 좌측 */}
      <img src="/assets/stickers/star-1.png" alt="" className="absolute top-6 left-[3%] w-36 opacity-90 pointer-events-none" style={{ transform: "rotate(-12deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="absolute top-1/4 left-[5%] w-32 opacity-70 pointer-events-none" style={{ transform: "rotate(5deg)" }} />
      <img src="/assets/stickers/gift.png" alt="" className="absolute bottom-20 left-[8%] w-24 opacity-85 pointer-events-none" style={{ transform: "rotate(-6deg)" }} />
      <img src="/assets/stickers/tape-2.png" alt="" className="absolute bottom-1/3 left-[4%] w-28 opacity-70 pointer-events-none" style={{ transform: "rotate(7deg)" }} />
      <img src="/assets/stickers/star-2.png" alt="" className="absolute top-[45%] left-[15%] w-20 opacity-65 pointer-events-none" style={{ transform: "rotate(-20deg)" }} />
      {/* 우측 */}
      <img src="/assets/stickers/star-2.png" alt="" className="absolute top-12 right-[5%] w-24 opacity-85 pointer-events-none" style={{ transform: "rotate(18deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="absolute bottom-24 right-[6%] w-36 opacity-80 pointer-events-none" style={{ transform: "rotate(15deg)" }} />
      <img src="/assets/stickers/tape-1.png" alt="" className="absolute top-1/3 right-[4%] w-28 opacity-75 pointer-events-none" style={{ transform: "rotate(-3deg)" }} />
      <img src="/assets/stickers/tape-3.png" alt="" className="absolute top-2/3 right-[8%] w-32 opacity-65 pointer-events-none" style={{ transform: "rotate(-5deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="absolute top-16 right-[12%] w-20 opacity-60 pointer-events-none" style={{ transform: "rotate(-10deg)" }} />
      {/* 중앙 흩뿌림 (PC에서 보임) */}
      <img src="/assets/stickers/star-1.png" alt="" className="absolute bottom-40 right-[18%] w-20 opacity-75 pointer-events-none" style={{ transform: "rotate(25deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="absolute top-[15%] left-[20%] w-28 opacity-55 pointer-events-none" style={{ transform: "rotate(-8deg)" }} />
      <img src="/assets/stickers/gift.png" alt="" className="absolute top-[10%] right-[22%] w-20 opacity-60 pointer-events-none" style={{ transform: "rotate(12deg)" }} />
      <img src="/assets/stickers/tape-1.png" alt="" className="absolute bottom-[15%] left-[18%] w-24 opacity-55 pointer-events-none" style={{ transform: "rotate(-10deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="absolute bottom-[20%] right-[20%] w-28 opacity-50 pointer-events-none" style={{ transform: "rotate(8deg)" }} />
      <img src="/assets/stickers/star-2.png" alt="" className="absolute top-[60%] left-[25%] w-16 opacity-50 pointer-events-none" style={{ transform: "rotate(30deg)" }} />
      <img src="/assets/stickers/tape-3.png" alt="" className="absolute top-[35%] right-[25%] w-20 opacity-45 pointer-events-none" style={{ transform: "rotate(-15deg)" }} />

      {/* ═══ Phase: 표지 → 펼침 → 입력 (같은 wrapper) ═══ */}
      {(phase === "cover" || phase === "opening" || phase === "input") && (
        <div className="book-wrapper" onClick={phase === "cover" ? handleCoverTap : undefined} role={phase === "cover" ? "button" : undefined} tabIndex={phase === "cover" ? 0 : undefined} aria-label={phase === "cover" ? "앨범 열기" : undefined}>
          {/* 표지 — input이 되면 숨김 */}
          {phase !== "input" && (
            <div className={`album-cover mx-auto ${phase === "opening" ? "cover-opening" : ""}`} ref={coverRef}>
              <div className="album-cover-texture" />
              <div className="album-cover-label">
                <img src="/brand/logo.webp" alt="올해의 12칸" className="w-36 mx-auto" />
              </div>
            </div>
          )}

          {/* 내지 — opening 때 뒤에서 등장, input 때 그대로 유지 */}
          {(phase === "opening" || phase === "input") && (
            <div className={phase === "opening" ? "absolute inset-0 page-revealing" : ""}>
              <div className="paper-surface stitched-border w-full px-7 text-center flex flex-col items-center justify-center" style={{ borderRadius: "6px", aspectRatio: "3/4" }}>
                <img src="/brand/logo-small.webp" alt="올해의 12칸" className="w-32 mx-auto mb-3" />
                <p className="text-handwritten text-base mb-8" style={{ color: "var(--pencil-gray)" }}>
                  앨범에 표시할 이름을 알려주세요
                </p>

                {phase === "input" && (
                  <>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
                      placeholder="이름 (최대 8자)"
                      className="input-handwritten text-center mb-1 w-full"
                      autoFocus
                    />
                    <p className="text-xs mb-5" style={{ color: "var(--pencil-gray)" }}>
                      {name.length}/{MAX_NAME_LENGTH}
                    </p>

                    {error && (
                      <p className="text-sm mb-3" style={{ color: "var(--flannel-red)" }}>{error}</p>
                    )}

                    <button
                      onClick={handleCreate}
                      disabled={loading || !name.trim()}
                      className="btn-crayon btn-red w-full"
                    >
                      {loading ? "만드는 중..." : "내 앨범 만들기"}
                    </button>

                    <p className="text-xs mt-4 leading-relaxed" style={{ color: "var(--pencil-gray)" }}>
                      사진을 올리면 아이 손그림처럼 바뀌어요
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 하단 텍스트 — cover일 때만 보임 */}
          <p className="text-center mt-5 text-sm" style={{ color: "var(--paper)", fontFamily: "var(--font-body)", visibility: phase === "cover" ? "visible" : "hidden" }}>
            눌러서 시작하기
          </p>
        </div>
      )}

      {/* ═══ Phase: 앨범 떨어지는 중 / 글씨 써지는 중 ═══ */}
      {(phase === "dropping" || phase === "writing") && (
        <div className={phase === "dropping" ? "album-dropping" : ""}>
          <div className="album-cover">
            <div className="album-cover-texture" />
            <div className="album-cover-label">
              <p className="title-handwritten text-lg leading-tight">
                {phase === "writing" ? (
                  <span className="inline-block" style={{ animation: "fadeIn 800ms ease forwards" }}>
                    {name.trim()}의<br />{new Date().getFullYear()}
                  </span>
                ) : (
                  <>올해의<br />12칸</>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 하단 링크 */}
      <div className="absolute bottom-4 left-0 right-0 text-center">
        <a href="/terms" className="text-handwritten text-xs mx-2" style={{ color: "var(--paper)", opacity: 0.6 }}>이용약관</a>
        <span className="text-xs" style={{ color: "var(--paper)", opacity: 0.4 }}>·</span>
        <a href="/privacy" className="text-handwritten text-xs mx-2" style={{ color: "var(--paper)", opacity: 0.6 }}>개인정보처리방침</a>
      </div>

      {/* fadeIn keyframe for writing phase */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
