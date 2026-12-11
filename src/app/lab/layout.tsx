import type { Metadata } from "next";

// 실험용 시안 페이지: 검색에 나오지 않게
export const metadata: Metadata = {
  title: "스타일 시안 · 올해의 12칸",
  robots: { index: false, follow: false },
};

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return children;
}
