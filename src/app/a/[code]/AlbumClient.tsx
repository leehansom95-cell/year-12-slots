"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, Suspense } from "react";
import AlbumGrid from "@/components/AlbumGrid";
import { getOwnerKey } from "@/lib/owner-key";
import type { Album, Slot } from "@/types";
import { yearEndCountdownLabel } from "@/lib/year-end";

type ViewPhase = "cover" | "flipping" | "open";

const TAPE_VARIANTS = ["red", "green", "cream", "brown", "yellow"];

function AlbumContent() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  // 공유 링크에 담긴 "이 달 채워 줘" (예: /a/abcd1234?m=3)
  const askedMonth = Number(useSearchParams().get("m")) || null;
  const [album, setAlbum] = useState<Album | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [copied, setCopied] = useState(false);
  const [phase, setPhase] = useState<ViewPhase>("cover");

  const fetchAlbum = useCallback(async () => {
    const ownerKey = getOwnerKey(code);
    const url = ownerKey
      ? `/api/albums/${code}?key=${ownerKey}`
      : `/api/albums/${code}`;
    const res = await fetch(url);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const data = await res.json();
    setAlbum(data.album);
    setSlots(data.slots);
    setIsOwner(data.isOwner);
    setLoading(false);

    // 주인이거나 재방문이면 바로 펼침
    const visitedKey = `y12_visited_${code}`;
    if (typeof window !== "undefined") {
      if (data.isOwner || sessionStorage.getItem(visitedKey)) {
        setPhase("open");
      } else {
        sessionStorage.setItem(visitedKey, "1");
      }
    }
  }, [code]);

  useEffect(() => {
    fetchAlbum();
  }, [fetchAlbum]);

  function handleSlotClick(month: number) {
    const slot = slots.find((s) => s.month === month);
    if (slot?.status === "filled") return;
    router.push(`/a/${code}/fill?m=${month}`);
  }

  async function handlePositionChange(month: number, x: number, y: number) {
    const ownerKey = getOwnerKey(code);
    if (!ownerKey) return;
    const res = await fetch(`/api/albums/${code}/slots/${month}?key=${ownerKey}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imagePosX: x, imagePosY: y }),
    });
    if (res.ok) {
      setSlots((prev) =>
        prev.map((s) => s.month === month ? { ...s, image_pos_x: x, image_pos_y: y } : s)
      );
    }
  }

  /** 아직 아무도 안 채운 달 (주인이 숨긴 달·누가 채우는 중인 달 제외) */
  function emptyMonths(): number[] {
    return Array.from({ length: 12 }, (_, i) => i + 1).filter(
      (m) => !slots.some((s) => s.month === m)
    );
  }

  async function handleCopyLink() {
    // 막연한 "채워 줘"보다 특정 달을 콕 집어 부탁한다
    const askMonth = emptyMonths()[0];
    const url = `${window.location.origin}/a/${code}${askMonth ? `?m=${askMonth}` : ""}`;
    const countdown = album ? yearEndCountdownLabel(album.year) : null;
    const text = !album
      ? "올해의 12칸에 한 칸 채워 줄래요?"
      : askMonth
        ? `${album.owner_name}의 ${album.year} 앨범에 ${askMonth}월 칸이 비어 있어요. 사진 한 장 골라서 채워 줄래요?${countdown ? ` (${countdown})` : ""}`
        : `${album.owner_name}의 ${album.year} 앨범 12칸이 다 채워졌어요. 구경하러 와요!`;

    // 폰에서는 공유 시트(카톡·인스타 등)를 바로 띄운다
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "올해의 12칸", text, url });
        return;
      } catch (err) {
        // 사용자가 공유를 취소한 경우는 그냥 끝낸다
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("이 주소를 복사해서 보내 주세요", url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleCoverTap() {
    setPhase("flipping");
    setTimeout(() => setPhase("open"), 750);
  }

  // Skip animation on tap during flipping
  function handleSkip() {
    if (phase === "flipping") setPhase("open");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <div className="text-2xl mb-2">
            <img src="/assets/stickers/star-1.png" alt="" className="w-24 h-24 mx-auto float-anim" />
          </div>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>앨범을 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh plaid-bg gap-4 px-6">
        <div className="paper-surface stitched-border px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-lg font-bold mb-3">앨범을 찾을 수 없어요</p>
          <a href="/" className="btn-crayon btn-red inline-block px-6">
            내 앨범 만들기
          </a>
        </div>
      </div>
    );
  }

  const filledCount = slots.filter((s) => s.status === "filled").length;
  const countdown = yearEndCountdownLabel(album.year);
  // 친구가 채울 달: 링크로 부탁받은 달이 비어 있으면 그 달, 아니면 첫 빈 달
  const friendEmpty = Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (m) => !slots.some((s) => s.month === m && s.status === "filled")
  );
  const friendTarget =
    askedMonth && friendEmpty.includes(askedMonth) ? askedMonth : friendEmpty[0] ?? null;

  /* ═══ 닫힌 표지 ═══ */
  if (phase === "cover" || phase === "flipping") {
    return (
      <div className="min-h-dvh plaid-bg flex flex-col items-center justify-center px-6" onClick={handleSkip}>
        {/* 장식 */}
        <img src="/assets/stickers/star-1.png" alt="" className="absolute top-6 left-[3%] w-32 opacity-85 pointer-events-none" style={{ transform: "rotate(-15deg)" }} />
        <img src="/assets/stickers/star-3.png" alt="" className="absolute top-4 right-[4%] w-36 opacity-85 pointer-events-none" style={{ transform: "rotate(10deg)" }} />
        <img src="/assets/stickers/tape-2.png" alt="" className="absolute top-1/4 right-[6%] w-24 opacity-75 pointer-events-none" style={{ transform: "rotate(-5deg)" }} />
        <img src="/assets/stickers/circle.png" alt="" className="absolute bottom-1/3 left-[5%] w-32 opacity-70 pointer-events-none" style={{ transform: "rotate(8deg)" }} />
        <img src="/assets/stickers/gift.png" alt="" className="absolute bottom-24 right-[8%] w-24 opacity-80 pointer-events-none" style={{ transform: "rotate(12deg)" }} />
        <img src="/assets/stickers/star-2.png" alt="" className="absolute bottom-12 left-[7%] w-24 opacity-85 pointer-events-none" style={{ transform: "rotate(-8deg)" }} />
        <img src="/assets/stickers/tape-3.png" alt="" className="absolute bottom-1/3 right-[5%] w-28 opacity-70 pointer-events-none" style={{ transform: "rotate(3deg)" }} />
        <img src="/assets/stickers/star-1.png" alt="" className="absolute top-[15%] left-[18%] w-20 opacity-55 pointer-events-none" style={{ transform: "rotate(20deg)" }} />
        <img src="/assets/stickers/circle.png" alt="" className="absolute top-[20%] right-[20%] w-24 opacity-50 pointer-events-none" style={{ transform: "rotate(-12deg)" }} />
        <img src="/assets/stickers/tape-1.png" alt="" className="absolute bottom-[20%] left-[15%] w-20 opacity-50 pointer-events-none" style={{ transform: "rotate(8deg)" }} />
        <img src="/assets/stickers/gift.png" alt="" className="absolute bottom-[15%] right-[18%] w-20 opacity-55 pointer-events-none" style={{ transform: "rotate(-10deg)" }} />

        <button
          onClick={phase === "cover" ? handleCoverTap : undefined}
          className={`focus:outline-none ${phase === "cover" ? "breathe" : ""}`}
        >
          <div className={`album-cover ${phase === "flipping" ? "cover-flipping" : ""}`}>
            <div className="album-cover-texture" />
            <div className="album-cover-label">
              <p className="title-handwritten text-lg leading-tight">
                {album.owner_name}의<br />{album.year}
              </p>
            </div>
          </div>
        </button>
        {phase === "cover" && (
          <p className="text-center mt-5 text-handwritten text-sm" style={{ color: "var(--paper)" }}>
            눌러서 앨범 열기
          </p>
        )}
      </div>
    );
  }

  /* ═══ 펼쳐진 내지 ═══ */
  return (
    <div className="min-h-dvh plaid-bg pb-24">
      {/* 장식 */}
      <img src="/assets/stickers/star-1.png" alt="" className="fixed top-5 right-[4%] w-28 opacity-85 pointer-events-none z-0" style={{ transform: "rotate(12deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="fixed bottom-28 left-[3%] w-36 opacity-80 pointer-events-none z-0" style={{ transform: "rotate(-10deg)" }} />
      <img src="/assets/stickers/tape-1.png" alt="" className="fixed top-1/4 left-[4%] w-24 opacity-70 pointer-events-none z-0" style={{ transform: "rotate(-4deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="fixed top-1/3 right-[3%] w-24 opacity-75 pointer-events-none z-0" style={{ transform: "rotate(6deg)" }} />
      <img src="/assets/stickers/star-2.png" alt="" className="fixed bottom-44 right-[6%] w-32 opacity-80 pointer-events-none z-0" style={{ transform: "rotate(-15deg)" }} />
      <img src="/assets/stickers/gift.png" alt="" className="fixed top-12 left-[5%] w-24 opacity-80 pointer-events-none z-0" style={{ transform: "rotate(8deg)" }} />
      <img src="/assets/stickers/tape-3.png" alt="" className="fixed bottom-1/3 left-[5%] w-28 opacity-65 pointer-events-none z-0" style={{ transform: "rotate(5deg)" }} />
      <img src="/assets/stickers/star-1.png" alt="" className="fixed top-[12%] left-[16%] w-20 opacity-50 pointer-events-none z-0" style={{ transform: "rotate(22deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="fixed bottom-[25%] right-[18%] w-24 opacity-45 pointer-events-none z-0" style={{ transform: "rotate(-8deg)" }} />
      <img src="/assets/stickers/tape-2.png" alt="" className="fixed top-[55%] right-[12%] w-20 opacity-50 pointer-events-none z-0" style={{ transform: "rotate(10deg)" }} />
      <img src="/assets/stickers/gift.png" alt="" className="fixed bottom-[40%] left-[14%] w-20 opacity-45 pointer-events-none z-0" style={{ transform: "rotate(-15deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="fixed top-[8%] right-[20%] w-16 opacity-40 pointer-events-none z-0" style={{ transform: "rotate(-5deg)" }} />

      <div className="content-container">
        {/* 헤더 */}
        <div className="mx-4 mt-4 mb-2 px-5 py-4 text-center">
          <p className="title-handwritten text-2xl leading-tight">
            {album.owner_name}의 {album.year}
          </p>
          <div className="mt-1">
            <span className="speech-bubble">{filledCount}/12</span>
          </div>
          {countdown && filledCount < 12 && (
            <p className="text-handwritten text-sm mt-1" style={{ color: "var(--paper)" }}>
              {countdown}
            </p>
          )}
        </div>

        {/* 12칸 완성 */}
        {filledCount >= 12 && (
          <div className="mx-4 mb-3 paper-surface stitched-border px-5 py-4 text-center" style={{ borderRadius: "4px" }}>
            <p className="title-handwritten text-xl">12칸 완성!</p>
            {isOwner ? (
              <>
                <p className="text-handwritten text-sm mt-1 mb-3" style={{ color: "var(--pencil-gray)" }}>
                  인스타 스토리 크기로 한 장에 담아 드려요
                </p>
                <button onClick={() => router.push(`/a/${code}/result`)} className="btn-crayon btn-red w-full">
                  스토리용 이미지 받기
                </button>
              </>
            ) : (
              <p className="text-handwritten text-sm mt-1" style={{ color: "var(--pencil-gray)" }}>
                친구들이 함께 채운 올해예요
              </p>
            )}
          </div>
        )}

        {/* 내지 — 12칸 그리드 */}
        <div className="mx-4 paper-surface stitched-border p-4" style={{ borderRadius: "4px" }}>
          <AlbumGrid
            slots={slots}
            isOwner={isOwner}
            onSlotClick={handleSlotClick}
            onPositionChange={handlePositionChange}
            highlightMonth={!isOwner ? friendTarget : null}
          />
        </div>
      </div>

      {/* 하단 액션 */}
      <div className="fixed bottom-0 left-0 right-0 z-20" style={{ background: "rgba(42,34,30,0.95)" }}>
        <div className="max-w-[430px] mx-auto flex justify-center gap-3 p-4">
          {isOwner ? (
            <>
              {filledCount < 12 && (
                <button onClick={() => router.push(`/a/${code}/batch`)} className="btn-crayon btn-red text-sm whitespace-nowrap">한번에 채우기</button>
              )}
              <button onClick={handleCopyLink} className="btn-crayon btn-green text-sm whitespace-nowrap">
                {copied ? "복사됨!" : "공유하기"}
              </button>
              {filledCount >= 1 && (
                <button onClick={() => router.push(`/a/${code}/result`)} className="btn-crayon btn-red text-sm whitespace-nowrap">저장하기</button>
              )}
            </>
          ) : (
            friendTarget ? (
              <button
                onClick={() => router.push(`/a/${code}/fill?m=${friendTarget}`)}
                className="btn-crayon btn-red flex-1 text-base"
              >
                {friendTarget}월 칸 채워주기
              </button>
            ) : (
              <button onClick={() => router.push("/")} className="btn-crayon btn-red flex-1 text-base">
                나도 내 12칸 만들기
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

export default function AlbumClient() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <img src="/assets/stickers/star-1.png" alt="" className="w-24 h-24 mx-auto float-anim" />
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>앨범을 불러오는 중...</p>
        </div>
      </div>
    }>
      <AlbumContent />
    </Suspense>
  );
}
