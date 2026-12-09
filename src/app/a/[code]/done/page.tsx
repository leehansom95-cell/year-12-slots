"use client";

import { useParams } from "next/navigation";
import Link from "next/link";

export default function DonePage() {
  const { code } = useParams<{ code: string }>();

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 paper-bg text-center">
      <div className="text-5xl mb-4">🎉</div>
      <h1 className="text-2xl font-bold mb-2">채워줬어요!</h1>
      <p className="text-sm text-muted mb-8">앨범에 예쁜 한 칸이 추가됐어요</p>

      <div className="flex flex-col gap-3 w-full max-w-[280px]">
        <Link
          href={`/a/${code}`}
          className="py-3 rounded-lg border-2 border-border text-sm font-medium text-center hover:bg-foreground/5 transition-colors"
        >
          앨범 다시 보기
        </Link>
        <Link
          href="/"
          className="py-3 rounded-lg bg-accent text-white text-sm font-medium text-center hover:brightness-95 transition-all"
        >
          나도 내 앨범 만들기
        </Link>
      </div>
    </div>
  );
}
