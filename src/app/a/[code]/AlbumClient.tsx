"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, Suspense } from "react";
import MinimalGrid from "@/components/MinimalGrid";
import Parens from "@/components/Parens";
import { getOwnerKey } from "@/lib/owner-key";
import type { Album, Slot } from "@/types";
import { yearEndCountdownLabel } from "@/lib/year-end";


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

  if (loading) {
    return (
      <div className="theme-min flex items-center justify-center">
        <p className="min-label">불러오는 중</p>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="theme-min flex flex-col items-center justify-center gap-5 px-6">
        <p className="text-[15px]">앨범을 찾을 수 없어요</p>
        <Link href="/" className="min-btn min-btn-solid inline-flex items-center">내 12칸 만들기</Link>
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

  return (
    <div className="theme-min pb-28">
      <div className="max-w-[430px] mx-auto px-5">
        {/* 맨 위 작은 줄 */}
        <div className="flex justify-between pt-5">
          <span className="min-label">올해의 12칸</span>
          <span className="min-label">{filledCount} / 12</span>
        </div>

        {/* (2026) */}
        <p className="text-center text-[15px] mt-14 mb-4">({album.year})</p>

        {/* 괄호로 감싼 12칸 */}
        <div className="flex items-stretch gap-2.5">
          <Parens side="left" />
          <MinimalGrid
            slots={slots}
            isOwner={isOwner}
            onSlotClick={handleSlotClick}
            onPositionChange={handlePositionChange}
            highlightMonth={!isOwner ? friendTarget : null}
          />
          <Parens side="right" />
        </div>

        {/* 이름 */}
        <p className="text-center text-[17px] mt-5">{album.owner_name}의 열두 달</p>
        {filledCount >= 12 ? (
          <p className="text-center min-label mt-1">{isOwner ? "다 채웠어요. 저장해서 올려 보세요" : "친구들이 함께 채운 올해예요"}</p>
        ) : countdown ? (
          <p className="text-center min-label mt-1">{countdown}</p>
        ) : null}
      </div>

      {/* 아래 버튼 */}
      <div className="fixed bottom-0 left-0 right-0 z-20" style={{ background: "var(--bone)", borderTop: "1px solid var(--min-line)" }}>
        <div className="max-w-[430px] mx-auto flex gap-2 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {isOwner ? (
            <>
              {filledCount < 12 && (
                <button onClick={() => router.push(`/a/${code}/batch`)} className="min-btn flex-1">한번에 채우기</button>
              )}
              {filledCount >= 1 && (
                <button onClick={() => router.push(`/a/${code}/result`)} className="min-btn flex-1">저장하기</button>
              )}
              <button onClick={handleCopyLink} className="min-btn min-btn-solid flex-1">
                {copied ? "링크 복사됨" : "친구에게 부탁하기"}
              </button>
            </>
          ) : friendTarget ? (
            <button onClick={() => router.push(`/a/${code}/fill?m=${friendTarget}`)} className="min-btn min-btn-solid flex-1">
              {friendTarget}월 칸 채워 주기
            </button>
          ) : (
            <button onClick={() => router.push("/")} className="min-btn min-btn-solid flex-1">나도 내 12칸 만들기</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AlbumClient() {
  return (
    <Suspense fallback={
      <div className="theme-min flex items-center justify-center">
        <p className="min-label">불러오는 중</p>
      </div>
    }>
      <AlbumContent />
    </Suspense>
  );
}
