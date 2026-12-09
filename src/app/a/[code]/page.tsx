"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AlbumGrid from "@/components/AlbumGrid";
import type { Album, Slot } from "@/types";

export default function AlbumPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [album, setAlbum] = useState<Album | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function fetchAlbum() {
      const res = await fetch(`/api/albums/${code}`);
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      setAlbum(data.album);
      setSlots(data.slots);
      setIsOwner(data.isOwner);
      setLoading(false);
    }
    fetchAlbum();
  }, [code]);

  function handleSlotClick(month: number) {
    const slot = slots.find((s) => s.month === month);
    if (slot?.status === "filled") {
      // TODO: 칸 상세 바텀시트
      return;
    }
    router.push(`/a/${code}/fill?m=${month}`);
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="text-muted text-sm">앨범을 불러오는 중...</div>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh gap-4 px-6">
        <p className="text-lg font-medium">앨범을 찾을 수 없어요</p>
        <a
          href="/"
          className="text-sm text-accent underline underline-offset-2"
        >
          내 앨범 만들기
        </a>
      </div>
    );
  }

  const filledCount = slots.filter((s) => s.status === "filled").length;

  return (
    <div className="min-h-dvh paper-bg pb-24">
      {/* 헤더 */}
      <div className="px-6 pt-8 pb-2">
        <h1 className="text-xl font-bold">{album.owner_name}의 {album.year}</h1>
        <p className="text-xs text-muted mt-1">{filledCount}/12칸 채워짐</p>
      </div>

      {/* 그리드 */}
      <AlbumGrid slots={slots} isOwner={isOwner} onSlotClick={handleSlotClick} />

      {/* 하단 액션 */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/90 backdrop-blur border-t border-border">
        <div className="app-container flex gap-3 p-4">
          {isOwner ? (
            <>
              <button
                onClick={handleCopyLink}
                className="flex-1 py-3 rounded-lg border-2 border-foreground text-sm font-medium hover:bg-foreground/5 transition-colors"
              >
                {copied ? "복사됨!" : "친구에게 부탁하기"}
              </button>
              <button
                onClick={() => {/* TODO: 결과물 저장 */}}
                className="flex-1 py-3 rounded-lg bg-accent text-white text-sm font-medium hover:brightness-95 transition-all"
              >
                결과물 저장
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                const emptyMonth = Array.from({ length: 12 }, (_, i) => i + 1)
                  .find((m) => !slots.some((s) => s.month === m && s.status !== "hidden"));
                if (emptyMonth) router.push(`/a/${code}/fill?m=${emptyMonth}`);
              }}
              className="flex-1 py-3 rounded-lg bg-accent text-white text-sm font-medium hover:brightness-95 transition-all"
            >
              칸 채워주기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
