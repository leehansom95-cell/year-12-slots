"use client";

import { useRef, useState, useCallback } from "react";
import type { Slot } from "@/types";
import { EN_MONTHS } from "@/lib/minimal";

interface MinimalGridProps {
  slots: Slot[];
  isOwner: boolean;
  onSlotClick: (month: number) => void;
  onPositionChange?: (month: number, x: number, y: number) => void;
  /** 친구에게 부탁받은 달 */
  highlightMonth?: number | null;
}

/** 주인이 채워진 칸을 누르면: 사진 위치 맞추기 */
function PositionSheet({ slot, onSave, onClose }: { slot: Slot; onSave: (x: number, y: number) => void; onClose: () => void }) {
  const [pos, setPos] = useState({ x: slot.image_pos_x ?? 50, y: slot.image_pos_y ?? 50 });
  const dragging = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const move = useCallback((cx: number, cy: number) => {
    if (!dragging.current || !boxRef.current) return;
    const r = boxRef.current.getBoundingClientRect();
    setPos({
      x: Math.round(Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100))),
      y: Math.round(Math.max(0, Math.min(100, ((cy - r.top) / r.height) * 100))),
    });
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0" style={{ background: "rgba(27,26,24,0.35)" }} />
      <div
        className="relative w-full max-w-[430px] px-6 pt-6 pb-8"
        style={{ background: "var(--bone)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between mb-4">
          <span className="min-label">({String(slot.month).padStart(2, "0")})</span>
          <span className="min-label">끌어서 위치 맞추기</span>
        </div>
        <div
          ref={boxRef}
          className="relative aspect-square overflow-hidden mx-auto mb-6 touch-none"
          style={{ maxWidth: 300 }}
          onPointerDown={(e) => { dragging.current = true; move(e.clientX, e.clientY); }}
          onPointerMove={(e) => move(e.clientX, e.clientY)}
          onPointerUp={() => { dragging.current = false; }}
          onPointerLeave={() => { dragging.current = false; }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slot.image_path!} alt="" draggable={false} className="w-full h-full object-cover pointer-events-none" style={{ objectPosition: `${pos.x}% ${pos.y}%` }} />
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="min-btn flex-1">취소</button>
          <button onClick={() => onSave(pos.x, pos.y)} className="min-btn min-btn-solid flex-1">완료</button>
        </div>
      </div>
    </div>
  );
}

export default function MinimalGrid({ slots, isOwner, onSlotClick, onPositionChange, highlightMonth }: MinimalGridProps) {
  const slotMap = new Map(slots.map((s) => [s.month, s]));
  const [adjusting, setAdjusting] = useState<Slot | null>(null);

  function handleClick(month: number) {
    const slot = slotMap.get(month);
    if (isOwner && slot?.status === "filled" && slot.image_path && onPositionChange) {
      setAdjusting(slot);
      return;
    }
    onSlotClick(month);
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-x-[6px] gap-y-3 flex-1 min-w-0">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
          const slot = slotMap.get(month);
          const filled = slot?.status === "filled" && slot.image_path;
          const reserved = slot?.status === "reserved";
          const hidden = slot?.status === "hidden";
          const asked = highlightMonth === month;

          return (
            <button
              key={month}
              onClick={() => handleClick(month)}
              disabled={reserved && !isOwner}
              className="text-left focus:outline-none min-w-0"
            >
              <div
                className="aspect-square relative overflow-hidden"
                style={{
                  background: filled ? undefined : "rgba(27,26,24,0.045)",
                  outline: asked ? "1px solid var(--min-ink)" : undefined,
                  outlineOffset: asked ? -1 : undefined,
                  opacity: hidden && isOwner ? 0.45 : 1,
                }}
              >
                {filled ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={slot!.image_path!}
                    alt={`${month}월`}
                    className="w-full h-full object-cover"
                    style={{ objectPosition: `${slot!.image_pos_x ?? 50}% ${slot!.image_pos_y ?? 50}%` }}
                  />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-[11px]" style={{ color: asked ? "var(--min-ink)" : "var(--min-muted)" }}>
                    {reserved ? "채우는 중" : hidden && isOwner ? "숨김" : asked ? "여기 채워 줘요" : "+"}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1 min-w-0">
                <span className="text-[10px] shrink-0" style={{ color: filled ? "var(--min-ink)" : "var(--min-muted)" }}>
                  {EN_MONTHS[month - 1]}
                </span>
                {filled && slot?.title && (
                  <span className="text-[10px] truncate" style={{ color: "var(--min-muted)" }}>{slot.title}</span>
                )}
              </div>
              {filled && slot?.author_name && (
                <p className="text-[10px] truncate leading-tight" style={{ color: "var(--min-muted)" }}>by {slot.author_name}</p>
              )}
            </button>
          );
        })}
      </div>

      {adjusting && (
        <PositionSheet
          slot={adjusting}
          onClose={() => setAdjusting(null)}
          onSave={(x, y) => {
            onPositionChange?.(adjusting.month, x, y);
            setAdjusting(null);
          }}
        />
      )}
    </>
  );
}
