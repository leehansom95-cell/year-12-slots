"use client";

import { useState, useRef, useCallback } from "react";
import type { Slot } from "@/types";

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

/* 칸마다 고정 기울기 (-2° ~ 2°) */
const SLOT_ROTATIONS = [-1.2, 1.5, -0.8, 1.8, -1.5, 0.6, -2, 1.2, 0.4, -1.8, 1, -0.5];
const TAPE_VARIANTS = ["red", "green", "cream", "brown", "yellow"];

interface AlbumGridProps {
  slots: Slot[];
  isOwner: boolean;
  onSlotClick: (month: number) => void;
  onPositionChange?: (month: number, x: number, y: number) => void;
  /** 친구에게 부탁받은 달 (빈칸을 강조) */
  highlightMonth?: number | null;
}

/* ── 위치 조정 모달 ── */
function PositionModal({
  slot,
  onSave,
  onClose,
}: {
  slot: Slot;
  onSave: (x: number, y: number) => void;
  onClose: () => void;
}) {
  const [posX, setPosX] = useState(slot.image_pos_x ?? 50);
  const [posY, setPosY] = useState(slot.image_pos_y ?? 50);
  const dragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((clientX: number, clientY: number) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
    setPosX(x);
    setPosY(y);
  }, []);

  const handleStart = useCallback((clientX: number, clientY: number) => {
    dragging.current = true;
    handleMove(clientX, clientY);
  }, [handleMove]);

  const handleEnd = useCallback(() => {
    dragging.current = false;
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div
        className="relative z-10 w-[85vw] max-w-[360px] paper-surface p-4"
        style={{ borderRadius: "6px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-handwritten text-base font-bold text-center mb-3" style={{ color: "var(--ink)" }}>
          드래그해서 위치 조정
        </p>

        {/* 미리보기 — 드래그 영역 */}
        <div
          ref={containerRef}
          className="relative aspect-square overflow-hidden rounded mx-auto mb-4 cursor-move"
          style={{ border: "2px solid var(--ink)", maxWidth: "280px" }}
          onMouseDown={(e) => { e.preventDefault(); handleStart(e.clientX, e.clientY); }}
          onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={(e) => { const t = e.touches[0]; handleStart(t.clientX, t.clientY); }}
          onTouchMove={(e) => { const t = e.touches[0]; handleMove(t.clientX, t.clientY); }}
          onTouchEnd={handleEnd}
        >
          <img
            src={slot.image_path!}
            alt=""
            className="w-full h-full object-cover pointer-events-none"
            style={{ objectPosition: `${posX}% ${posY}%` }}
            draggable={false}
          />
          {/* 십자 가이드 */}
          <div className="absolute inset-0 pointer-events-none" style={{ opacity: 0.3 }}>
            <div className="absolute top-1/3 left-0 right-0 border-t border-dashed" style={{ borderColor: "var(--cream)" }} />
            <div className="absolute top-2/3 left-0 right-0 border-t border-dashed" style={{ borderColor: "var(--cream)" }} />
            <div className="absolute left-1/3 top-0 bottom-0 border-l border-dashed" style={{ borderColor: "var(--cream)" }} />
            <div className="absolute left-2/3 top-0 bottom-0 border-l border-dashed" style={{ borderColor: "var(--cream)" }} />
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={onClose} className="btn-crayon btn-outline-ink flex-1 text-sm">취소</button>
          <button onClick={() => onSave(posX, posY)} className="btn-crayon btn-red flex-1 text-sm">완료</button>
        </div>
      </div>
    </div>
  );
}

export default function AlbumGrid({ slots, isOwner, onSlotClick, onPositionChange, highlightMonth }: AlbumGridProps) {
  const slotMap = new Map(slots.map((s) => [s.month, s]));
  const [adjustingSlot, setAdjustingSlot] = useState<Slot | null>(null);

  function handleSlotClick(month: number) {
    const slot = slotMap.get(month);
    // 주인이 채워진 칸 탭 → 위치 조정 모달
    if (isOwner && slot?.status === "filled" && slot.image_path && onPositionChange) {
      setAdjustingSlot(slot);
      return;
    }
    onSlotClick(month);
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
          const slot = slotMap.get(month);
          const isFilled = slot?.status === "filled";
          const isReserved = slot?.status === "reserved";
          const isHidden = slot?.status === "hidden";
          const rotation = SLOT_ROTATIONS[month - 1];
          const tapeColor = TAPE_VARIANTS[(month - 1) % 5];

          return (
            <button
              key={month}
              onClick={() => handleSlotClick(month)}
              disabled={isReserved && !isOwner}
              className="relative transition-transform duration-150 hover:scale-[1.03] focus:outline-none"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              {isFilled && slot?.image_path ? (
                /* ── 채워진 폴라로이드 카드 ── */
                <div className="polaroid-card overflow-hidden">
                  <div className="aspect-square relative">
                    <img
                      src={slot.image_path}
                      alt={`${month}월`}
                      className="w-full h-full object-cover"
                      style={{ objectPosition: `${slot.image_pos_x ?? 50}% ${slot.image_pos_y ?? 50}%` }}
                    />
                    {/* 테이프 */}
                    <img
                      src={`/assets/tapes/tape-${tapeColor}.png`}
                      alt=""
                      className="absolute -top-1.5 left-1/2 w-10 h-3 object-contain pointer-events-none"
                      style={{ transform: `translateX(-50%) rotate(${(month % 3) * 2 - 2}deg)` }}
                    />
                  </div>
                  {/* 라벨 */}
                  <div className="px-1.5 py-1.5 text-center">
                    <p className="text-handwritten text-[11px] truncate" style={{ color: "var(--ink)" }}>
                      {slot.title ? `${MONTH_LABELS[month - 1]} · ${slot.title}` : MONTH_LABELS[month - 1]}
                    </p>
                    {slot.author_name && (
                      <p className="text-handwritten text-[10px] truncate leading-tight" style={{ color: "var(--pencil-gray)" }}>
                        그린 사람 {slot.author_name}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                /* ── 빈칸 ── */
                <div className="slot-empty aspect-square flex flex-col items-center justify-center gap-0.5"
                  style={{
                    opacity: isHidden && isOwner ? 0.4 : 1,
                    borderColor: isReserved || highlightMonth === month ? "var(--flannel-red)" : undefined,
                    borderWidth: highlightMonth === month ? 3 : undefined,
                  }}
                >
                  {isReserved ? (
                    <>
                      <span className="text-handwritten text-xs" style={{ color: "var(--flannel-red)" }}>채우는 중</span>
                      <span className="text-handwritten text-[10px]" style={{ color: "var(--pencil-gray)" }}>{MONTH_LABELS[month - 1]}</span>
                    </>
                  ) : isHidden && isOwner ? (
                    <>
                      <span className="text-handwritten text-xs" style={{ color: "var(--pencil-gray)" }}>숨김</span>
                      <span className="text-handwritten text-[10px]" style={{ color: "var(--pencil-gray)" }}>{MONTH_LABELS[month - 1]}</span>
                    </>
                  ) : highlightMonth === month ? (
                    <>
                      <span className="text-handwritten text-sm font-bold" style={{ color: "var(--flannel-red)" }}>여기!</span>
                      <span className="text-handwritten text-[10px]" style={{ color: "var(--flannel-red)" }}>{MONTH_LABELS[month - 1]}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-handwritten text-lg" style={{ color: "var(--pencil-gray)", opacity: 0.5 }}>+</span>
                      <span className="text-handwritten text-[10px]" style={{ color: "var(--pencil-gray)" }}>{MONTH_LABELS[month - 1]}</span>
                    </>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* 위치 조정 모달 */}
      {adjustingSlot && (
        <PositionModal
          slot={adjustingSlot}
          onClose={() => setAdjustingSlot(null)}
          onSave={(x, y) => {
            onPositionChange?.(adjustingSlot.month, x, y);
            setAdjustingSlot(null);
          }}
        />
      )}
    </>
  );
}
