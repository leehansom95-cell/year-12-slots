"use client";

import type { Slot } from "@/types";

const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

interface AlbumGridProps {
  slots: Slot[];
  isOwner: boolean;
  onSlotClick: (month: number) => void;
}

export default function AlbumGrid({ slots, isOwner, onSlotClick }: AlbumGridProps) {
  const slotMap = new Map(slots.map((s) => [s.month, s]));

  return (
    <div className="grid grid-cols-3 gap-3 p-4">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
        const slot = slotMap.get(month);
        const isFilled = slot?.status === "filled";
        const isReserved = slot?.status === "reserved";
        const isHidden = slot?.status === "hidden";

        return (
          <button
            key={month}
            onClick={() => onSlotClick(month)}
            disabled={isReserved && !isOwner}
            className={`
              aspect-square rounded-md relative overflow-hidden
              transition-all duration-150
              ${isFilled
                ? "hand-drawn-border slot-card bg-card"
                : isHidden && isOwner
                  ? "border-2 border-dashed border-muted/40 opacity-50 bg-card/50"
                  : isReserved
                    ? "border-2 border-dashed border-accent-yellow/60 bg-accent-yellow/5"
                    : "border-2 border-dashed border-border bg-card/80 hover:border-accent/50 hover:bg-accent/5"
              }
            `}
          >
            {isFilled && slot?.image_path ? (
              <>
                <img
                  src={slot.image_path}
                  alt={`${month}월`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-foreground/70 px-1.5 py-1">
                  <p className="text-[10px] text-white truncate">
                    {MONTH_LABELS[month - 1]} · {slot.friend_name ?? "나"}
                  </p>
                </div>
              </>
            ) : isReserved ? (
              <div className="flex flex-col items-center justify-center h-full gap-1">
                <span className="text-lg">✏️</span>
                <span className="text-[10px] text-muted">채우는 중</span>
              </div>
            ) : isHidden && isOwner ? (
              <div className="flex flex-col items-center justify-center h-full gap-1">
                <span className="text-xs text-muted">숨김</span>
                <span className="text-[10px] text-muted">{MONTH_LABELS[month - 1]}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-1">
                <span className="text-2xl text-muted/40">+</span>
                <span className="text-[10px] text-muted">{MONTH_LABELS[month - 1]}</span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
