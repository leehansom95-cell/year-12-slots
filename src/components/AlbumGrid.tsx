"use client";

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
}

export default function AlbumGrid({ slots, isOwner, onSlotClick }: AlbumGridProps) {
  const slotMap = new Map(slots.map((s) => [s.month, s]));

  return (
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
            onClick={() => onSlotClick(month)}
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
                </div>
              </div>
            ) : (
              /* ── 빈칸 ── */
              <div className="slot-empty aspect-square flex flex-col items-center justify-center gap-0.5"
                style={{
                  opacity: isHidden && isOwner ? 0.4 : 1,
                  borderColor: isReserved ? "var(--flannel-red)" : undefined,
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
  );
}
