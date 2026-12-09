"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveOwnerKey } from "@/lib/owner-key";
import { MAX_NAME_LENGTH } from "@/types";

type Phase = "cover" | "input" | "dropping" | "writing" | "links";

const SAMPLE_IMAGES = [
  "/assets/samples/sample-spring.png",
  "/assets/samples/sample-summer.png",
  "/assets/samples/sample-autumn.png",
  "/assets/samples/sample-party.png",
  "/assets/samples/sample-music.png",
  "/assets/samples/sample-autumn.png",
  "/assets/samples/sample-family.png",
];

/* 슬롯마다 고정 기울기 */
const SLOT_ROTATIONS = [-1.5, 1, -0.5, 2, -1, 1.5, -2, 0.5, 1, -1.5, 2, -0.5];
const TAPE_VARIANTS = ["red", "green", "cream", "brown", "yellow"];

export default function LandingPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("cover");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [albumCode, setAlbumCode] = useState("");
  const [ownerKey, setOwnerKeyState] = useState("");
  const [copied, setCopied] = useState<"share" | "admin" | null>(null);
  const coverRef = useRef<HTMLDivElement>(null);

  function handleCoverTap() {
    setPhase("input");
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

      setAlbumCode(data.album.code);
      setOwnerKeyState(data.ownerKey);
      saveOwnerKey(data.album.code, data.ownerKey);

      // 떨어지는 애니메이션
      setPhase("dropping");
      setTimeout(() => setPhase("writing"), 650);
      setTimeout(() => setPhase("links"), 1800);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function copyToClipboard(text: string, type: "share" | "admin") {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/a/${albumCode}` : "";
  const adminUrl = typeof window !== "undefined" ? `${window.location.origin}/a/${albumCode}/edit?key=${ownerKey}` : "";

  return (
    <div className="min-h-dvh plaid-bg flex flex-col items-center justify-center px-6 py-10 relative overflow-hidden">
      {/* 장식 스티커 — 가장자리에만 */}
      <img src="/assets/stickers/sticker-snowflake.png" alt="" className="absolute top-6 left-4 w-10 opacity-60 pointer-events-none" style={{ transform: "rotate(-15deg)" }} />
      <img src="/assets/stickers/sticker-star.png" alt="" className="absolute top-8 right-6 w-8 opacity-50 pointer-events-none" style={{ transform: "rotate(12deg)" }} />
      <img src="/assets/stickers/sticker-gift.png" alt="" className="absolute bottom-16 left-6 w-9 opacity-50 pointer-events-none" style={{ transform: "rotate(-8deg)" }} />
      <img src="/assets/stickers/sticker-mitten.png" alt="" className="absolute bottom-24 right-4 w-9 opacity-50 pointer-events-none" style={{ transform: "rotate(20deg)" }} />

      {/* ═══ Phase: 닫힌 앨범 표지 ═══ */}
      {phase === "cover" && (
        <button onClick={handleCoverTap} className="focus:outline-none breathe" aria-label="앨범 열기">
          <div className="album-cover" ref={coverRef}>
            <div className="album-cover-texture" />
            <div className="album-cover-label">
              <p className="title-handwritten text-2xl leading-tight">
                올해의<br />12칸
              </p>
            </div>
          </div>
          <p className="text-center mt-5 text-sm" style={{ color: "var(--paper)", fontFamily: "var(--font-body)" }}>
            눌러서 시작하기
          </p>
        </button>
      )}

      {/* ═══ Phase: 이름 입력 ═══ */}
      {phase === "input" && (
        <div className="paper-surface stitched-border w-full max-w-[340px] px-7 py-8 text-center" style={{ borderRadius: "4px" }}>
          <p className="title-handwritten text-3xl mb-2">올해의 12칸</p>
          <p className="text-handwritten text-base mb-6" style={{ color: "var(--pencil-gray)" }}>
            앨범에 표시할 이름을 알려주세요
          </p>

          {/* 예시 그리드 — 채워진 칸 맛보기 */}
          <div className="grid grid-cols-4 gap-1 mb-6">
            {Array.from({ length: 8 }, (_, i) => (
              <div
                key={i}
                className="aspect-square rounded-sm overflow-hidden relative"
                style={{
                  transform: `rotate(${SLOT_ROTATIONS[i]}deg)`,
                  border: i < 7 ? "1.5px solid var(--ink)" : "1.5px dashed var(--pencil-gray)",
                  background: i < 7 ? "#fff" : "var(--cream)",
                }}
              >
                {i < 7 ? (
                  <>
                    <img
                      src={SAMPLE_IMAGES[i]}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                    {/* 테이프 */}
                    <img
                      src={`/assets/tapes/tape-${TAPE_VARIANTS[i % 5]}.png`}
                      alt=""
                      className="absolute -top-1 left-1/2 -translate-x-1/2 w-8 h-3 object-contain pointer-events-none"
                      style={{ transform: `translateX(-50%) rotate(${(i % 3) * 3 - 3}deg)` }}
                    />
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <span className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>+</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
            placeholder="이름 (최대 8자)"
            className="input-handwritten text-center mb-1"
            autoFocus
          />
          <p className="text-xs mb-4" style={{ color: "var(--pencil-gray)" }}>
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

      {/* ═══ Phase: 링크 안내 ═══ */}
      {phase === "links" && (
        <div className="paper-surface stitched-border w-full max-w-[340px] px-6 py-7" style={{ borderRadius: "4px" }}>
          <p className="title-handwritten text-2xl text-center mb-1">
            {name.trim()}의 {new Date().getFullYear()}
          </p>
          <p className="text-handwritten text-sm text-center mb-5" style={{ color: "var(--pencil-gray)" }}>
            앨범이 만들어졌어요
          </p>

          {/* 관리 링크 — 강조 */}
          <div className="mb-4 p-4 rounded" style={{ background: "rgba(180,42,34,0.08)", border: "2px solid var(--flannel-red)" }}>
            <p className="text-handwritten text-sm font-bold mb-2" style={{ color: "var(--flannel-red)" }}>
              나만 보는 관리 링크
            </p>
            <p className="text-xs mb-3" style={{ color: "var(--pencil-gray)" }}>
              이 링크를 꼭 저장하세요! 잃어버리면 앨범을 관리할 수 없어요.
            </p>
            <button
              onClick={() => copyToClipboard(adminUrl, "admin")}
              className="btn-crayon btn-red w-full text-base"
            >
              {copied === "admin" ? "복사됨!" : "관리 링크 복사하기"}
            </button>
          </div>

          {/* 공유 링크 */}
          <div className="mb-4 p-4 rounded" style={{ background: "rgba(30,91,50,0.08)", border: "2px solid var(--pine-green)" }}>
            <p className="text-handwritten text-sm font-bold mb-2" style={{ color: "var(--pine-green)" }}>
              친구에게 보낼 링크
            </p>
            <p className="text-xs mb-3" style={{ color: "var(--pencil-gray)" }}>
              친구들이 이 링크로 들어와서 칸을 채워줄 수 있어요.
            </p>
            <button
              onClick={() => copyToClipboard(shareUrl, "share")}
              className="btn-crayon btn-green w-full text-base"
            >
              {copied === "share" ? "복사됨!" : "공유 링크 복사하기"}
            </button>
          </div>

          <button
            onClick={() => router.push(`/a/${albumCode}`)}
            className="btn-crayon btn-outline-ink w-full text-base"
          >
            앨범 보러 가기
          </button>
        </div>
      )}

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
