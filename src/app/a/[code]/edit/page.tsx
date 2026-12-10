"use client";

import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState, useCallback, Suspense } from "react";
import AlbumGrid from "@/components/AlbumGrid";
import type { Album, Slot } from "@/types";

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

function EditContent() {
  const { code } = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const key = searchParams.get("key") ?? "";

  const [album, setAlbum] = useState<Album | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchAlbum = useCallback(async () => {
    const res = await fetch(`/api/albums/${code}?key=${key}`);
    if (!res.ok) { setLoading(false); return; }
    const data = await res.json();
    setAlbum(data.album);
    setSlots(data.slots);
    setIsOwner(data.isOwner);
    setLoading(false);
  }, [code, key]);

  useEffect(() => { fetchAlbum(); }, [fetchAlbum]);

  async function handleHideToggle(month: number) {
    const slot = slots.find(s => s.month === month);
    if (!slot) return;
    setActionLoading(month);

    const action = slot.status === "hidden" ? "unhide" : "hide";
    const res = await fetch(`/api/albums/${code}/slots/${month}?key=${key}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });

    if (res.ok) {
      const data = await res.json();
      setSlots(prev => prev.map(s => s.month === month ? data.slot : s));
    }
    setActionLoading(null);
  }

  async function handleDelete(month: number) {
    setActionLoading(month);
    const res = await fetch(`/api/albums/${code}/slots/${month}?key=${key}`, {
      method: "DELETE",
    });

    if (res.ok) {
      setSlots(prev => prev.filter(s => s.month !== month));
    }
    setActionLoading(null);
  }

  async function handleCopyShareLink() {
    const shareUrl = `${window.location.origin}/a/${code}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <img src="/assets/stickers/star-1.png" alt="" className="w-24 h-24 mx-auto float-anim" />
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (!album || !isOwner) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh plaid-bg gap-4 px-6">
        <div className="paper-surface stitched-border px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-lg font-bold mb-2">접근할 수 없어요</p>
          <p className="text-handwritten text-sm mb-4" style={{ color: "var(--pencil-gray)" }}>
            관리 링크가 올바르지 않아요
          </p>
          <a href="/" className="btn-crayon btn-red inline-block px-6">홈으로</a>
        </div>
      </div>
    );
  }

  const filledSlots = slots.filter(s => s.status === "filled");
  const hiddenSlots = slots.filter(s => s.status === "hidden");

  return (
    <div className="min-h-dvh plaid-bg pb-6">
      {/* 장식 */}
      <img src="/assets/stickers/star-1.png" alt="" className="fixed top-3 right-2 w-36 opacity-85 pointer-events-none z-10" style={{ transform: "rotate(10deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="fixed bottom-24 left-2 w-28 opacity-80 pointer-events-none z-10" style={{ transform: "rotate(-15deg)" }} />
      <img src="/assets/stickers/tape-1.png" alt="" className="fixed top-1/4 left-1 w-24 opacity-70 pointer-events-none z-10" style={{ transform: "rotate(5deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="fixed top-1/3 right-3 w-20 opacity-75 pointer-events-none z-10" style={{ transform: "rotate(-8deg)" }} />
      <img src="/assets/stickers/star-2.png" alt="" className="fixed bottom-1/3 right-5 w-32 opacity-80 pointer-events-none z-10" style={{ transform: "rotate(18deg)" }} />

      <div className="content-container">
        {/* 헤더 */}
        <div className="mx-4 mt-4 mb-3 px-5 py-4 text-center">
          <p className="title-handwritten text-xl leading-tight">
            {album.owner_name}의 {album.year}
          </p>
          <p className="text-handwritten text-sm mt-1" style={{ color: "var(--flannel-red)" }}>
            관리 모드
          </p>
          <div className="mt-1">
            <span className="speech-bubble">{filledSlots.length}/12</span>
          </div>
        </div>

        {/* 앨범 그리드 (보기 전용) */}
      <div className="mx-4 mb-3 paper-surface stitched-border p-4" style={{ borderRadius: "4px" }}>
        <AlbumGrid
          slots={slots}
          isOwner={true}
          onSlotClick={(month) => {
            const slot = slots.find(s => s.month === month);
            if (!slot || slot.status !== "filled") {
              router.push(`/a/${code}/fill?m=${month}`);
            }
          }}
        />
      </div>

      {/* 슬롯 관리 리스트 */}
      {(filledSlots.length > 0 || hiddenSlots.length > 0) && (
        <div className="mx-4 mb-3 paper-surface stitched-border p-4" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-base font-bold mb-3" style={{ color: "var(--ink)" }}>칸 관리</p>
          <div className="flex flex-col gap-2">
            {slots.filter(s => s.status === "filled" || s.status === "hidden").map(slot => (
              <div key={slot.month} className="flex items-center gap-3 p-3 rounded"
                style={{
                  background: slot.status === "hidden" ? "rgba(140,132,124,0.1)" : "var(--cream)",
                  border: "1.5px solid var(--ink)",
                  opacity: slot.status === "hidden" ? 0.6 : 1,
                }}>
                {/* 썸네일 */}
                <div className="w-12 h-12 rounded overflow-hidden flex-shrink-0" style={{ border: "1px solid var(--ink)" }}>
                  {slot.image_path ? (
                    <img src={slot.image_path} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: "var(--cream)" }}>
                      <span className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>?</span>
                    </div>
                  )}
                </div>

                {/* 정보 */}
                <div className="flex-1 min-w-0">
                  <p className="text-handwritten text-sm font-bold truncate" style={{ color: "var(--ink)" }}>
                    {slot.title ? `${MONTH_LABELS[slot.month - 1]} · ${slot.title}` : MONTH_LABELS[slot.month - 1]}
                  </p>
                  <p className="text-handwritten text-xs truncate" style={{ color: "var(--pencil-gray)" }}>
                    {slot.status === "hidden" ? "숨김됨" : ""}
                  </p>
                </div>

                {/* 액션 버튼 */}
                <div className="flex gap-1.5 flex-shrink-0">
                  <button
                    onClick={() => handleHideToggle(slot.month)}
                    disabled={actionLoading === slot.month}
                    className="text-handwritten text-xs px-2.5 py-1.5 rounded"
                    style={{
                      border: "1.5px solid var(--pencil-gray)",
                      color: "var(--ink)",
                      background: "var(--paper)",
                    }}
                  >
                    {slot.status === "hidden" ? "보이기" : "숨기기"}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`${MONTH_LABELS[slot.month - 1]} 칸을 삭제할까요?`)) {
                        handleDelete(slot.month);
                      }
                    }}
                    disabled={actionLoading === slot.month}
                    className="text-handwritten text-xs px-2.5 py-1.5 rounded"
                    style={{
                      border: "1.5px solid var(--flannel-red)",
                      color: "var(--flannel-red)",
                      background: "var(--paper)",
                    }}
                  >
                    삭제
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 하단 액션 */}
      <div className="mx-4 flex flex-col gap-3">
        <button onClick={handleCopyShareLink} className="btn-crayon btn-green w-full text-base">
          {copied ? "복사됨!" : "친구에게 공유 링크 보내기"}
        </button>
        <button
          onClick={() => router.push(`/a/${code}/result`)}
          className="btn-crayon btn-red w-full text-base"
        >
          결과물 저장하기
        </button>
        <button
          onClick={() => router.push(`/a/${code}`)}
          className="btn-crayon btn-outline-ink w-full text-base"
        >
          앨범 보기
        </button>
      </div>
      </div>
    </div>
  );
}

export default function EditPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>로딩 중...</p>
        </div>
      </div>
    }>
      <EditContent />
    </Suspense>
  );
}
