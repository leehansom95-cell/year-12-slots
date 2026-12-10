"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";

function DoneContent() {
  const { code } = useParams<{ code: string }>();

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
          <h1 className="title-handwritten text-2xl mb-2">채워줬어요!</h1>
          <p className="text-handwritten text-sm mb-8" style={{ color: "var(--pencil-gray)" }}>
            앨범에 예쁜 한 칸이 추가됐어요
          </p>

          <div className="flex flex-col gap-3">
            <Link href={`/a/${code}`} className="btn-crayon btn-green block text-center">
              앨범 다시 보기
            </Link>
            <Link href="/" className="btn-crayon btn-red block text-center">
              나도 내 앨범 만들기
            </Link>
          </div>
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
