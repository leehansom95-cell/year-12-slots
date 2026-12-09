import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 paper-bg">
      {/* 타이틀 */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold tracking-tight mb-2">
          올해의 12칸
        </h1>
        <p className="text-muted text-sm">
          올해의 추억을 손그림 앨범 한 장으로
        </p>
      </div>

      {/* 예시 그리드 미리보기 */}
      <div className="w-full max-w-[280px] mb-10">
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, i) => (
            <div
              key={i}
              className={`
                aspect-square rounded-md
                ${i < 7
                  ? "hand-drawn-border bg-card flex items-center justify-center"
                  : "border-2 border-dashed border-border bg-card/50 flex items-center justify-center"
                }
              `}
            >
              {i < 7 ? (
                <span className="text-xl">
                  {["🎨", "🌸", "☀️", "🍦", "🎵", "🍂", "🎄"][i]}
                </span>
              ) : (
                <span className="text-xs text-muted/40">+</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <Link
        href="/api/auth/kakao"
        className="w-full max-w-[280px] bg-[#FEE500] text-[#3C1E1E] font-semibold py-3.5 rounded-lg text-center text-sm hover:brightness-95 transition-all"
      >
        카카오로 내 앨범 만들기
      </Link>

      <p className="text-[11px] text-muted mt-4 text-center leading-relaxed">
        사진을 올리면 아이 손그림처럼 바뀌어요
        <br />
        완성된 앨범은 인스타 스토리에 올릴 수 있어요
      </p>
    </div>
  );
}
