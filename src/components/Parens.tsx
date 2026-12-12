/**
 * 레퍼런스의 큰 괄호: 글꼴 대신 얇은 곡선으로 그려서 높이에 맞게 늘어나도 굵기가 그대로다.
 */
export default function Parens({ side }: { side: "left" | "right" }) {
  const d = side === "left" ? "M13 1 C 3 20, 3 80, 13 99" : "M1 1 C 11 20, 11 80, 1 99";
  return (
    <svg
      viewBox="0 0 14 100"
      preserveAspectRatio="none"
      className="w-[14px] h-full shrink-0"
      aria-hidden="true"
    >
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
