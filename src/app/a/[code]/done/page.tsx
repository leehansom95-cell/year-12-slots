"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";

function DoneContent() {
  const { code } = useParams<{ code: string }>();
  const month = Number(useSearchParams().get("m")) || null;

  return (
    <div className="min-h-dvh plaid-bg flex items-center justify-center">
      {/* 장식 */}
      <img src="/assets/stickers/star-1.png" alt="" className="absolute top-5 left-3 w-36 opacity-85 pointer-events-none" style={{ transform: "rotate(-10deg)" }} />
      <img src="/assets/stickers/star-3.png" alt="" className="absolute top-10 right-4 w-20 opacity-80 pointer-events-none" style={{ transform: "rotate(15deg)" }} />
      <img src="/assets/stickers/tape-2.png" alt="" className="absolute bottom-1/4 left-2 w-28 opacity-70 pointer-events-none" style={{ transform: "rotate(6deg)" }} />
      <img src="/assets/stickers/circle.png" alt="" className="absolute bottom-16 right-3 w-32 opacity-75 pointer-events-none" style={{ transform: "rotate(-12deg)" }} />
      <img src="/assets/stickers/star-2.png" alt="" className="absolute top-1/3 right-2 w-28 opacity-80 pointer-events-none" style={{ transform: "rotate(20deg)" }} />
      <img src="/assets/stickers/tape-3.png" alt="" className="absolute bottom-1/3 right-6 w-20 opacity-65 pointer-events-none" style={{ transform: "rotate(-4deg)" }} />

      <div className="content-container px-6 w-full">
        <div className="paper-surface stitched-border w-full px-6 py-8 text-center" style={{ borderRadius: "4px" }}>
          <img src="/assets/stickers/gift.png" alt="" className="w-32 mx-auto mb-4" />
          <h1 className="title-handwritten text-2xl mb-2">
            {month && month >= 1 && month <= 12 ? `${month}월 칸을 채워줬어요!` : "채워줬어요!"}
          </h1>
          <p className="text-handwritten text-sm mb-8" style={{ color: "var(--pencil-gray)" }}>
            앨범에 예쁜 한 칸이 추가됐어요
          </p>

          {/* 채우러 온 친구가 다음 앨범 주인이 되도록 */}
          <div className="mb-4 px-4 py-4 rounded" style={{ background: "var(--cream)", border: "2px dashed var(--pencil-gray)" }}>
            <p className="text-handwritten text-lg font-bold mb-1" style={{ color: "var(--ink)" }}>
              너의 12칸도 만들어 볼래요?
            </p>
            <p className="text-handwritten text-sm mb-4" style={{ color: "var(--pencil-gray)" }}>
              이름만 쓰면 바로 시작해요. 올해가 끝나기 전에 친구들한테 채워 달라고 해 보세요
            </p>
            <Link href="/" className="btn-crayon btn-red block text-center text-lg">
              내 12칸 만들기
            </Link>
          </div>

          <Link href={`/a/${code}`} className="btn-crayon btn-outline-ink block text-center">
            앨범 다시 보기
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function DonePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh plaid-bg">
        <div className="paper-surface px-8 py-6 text-center" style={{ borderRadius: "4px" }}>
          <p className="text-handwritten text-sm" style={{ color: "var(--pencil-gray)" }}>로딩 중...</p>
        </div>
      </div>
    }>
      <DoneContent />
    </Suspense>
  );
}
