import Link from "next/link";

export const metadata = {
  title: "이용약관 — 올해의 12칸",
};

export default function TermsPage() {
  return (
    <div className="min-h-dvh plaid-bg px-4 py-8">
      <div className="paper-surface stitched-border max-w-[600px] mx-auto px-6 py-8" style={{ borderRadius: "4px" }}>
        <h1 className="title-handwritten text-2xl mb-6">이용약관</h1>

        <div className="text-handwritten text-sm space-y-4" style={{ color: "var(--ink)", lineHeight: 1.8 }}>
          <p>
            본 약관은 <strong>올해의 12칸</strong>(이하 &quot;서비스&quot;)의 이용에 관한 사항을 정합니다.
          </p>

          <h2 className="text-lg font-bold mt-6">1. 서비스 내용</h2>
          <p>
            서비스는 1~12월 추억 사진을 AI 손그림으로 변환하여 앨범을 만들고,
            결과물을 이미지로 저장할 수 있는 무료 웹 서비스입니다.
          </p>

          <h2 className="text-lg font-bold mt-6">2. 이용 조건</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>앨범 주인은 1인 1개의 앨범을 만들 수 있습니다.</li>
            <li>지인은 하나의 앨범에 1칸만 채울 수 있습니다.</li>
            <li>AI 변환은 하루 사용량과 전체 예산에 따라 제한될 수 있습니다.</li>
          </ul>

          <h2 className="text-lg font-bold mt-6">3. 콘텐츠 책임</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>사진을 업로드할 때 사진 속 사람들의 동의를 받아야 합니다.</li>
            <li>타인의 권리를 침해하는 사진은 올리지 마세요.</li>
            <li>앨범 주인은 부적절한 칸을 숨기거나 삭제할 수 있습니다.</li>
          </ul>

          <h2 className="text-lg font-bold mt-6">4. 서비스 운영</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>서비스는 사전 고지 없이 변경·중단될 수 있습니다.</li>
            <li>앨범과 그림은 2027년 2월 28일까지 보관 후 삭제될 수 있습니다.</li>
            <li>원본 사진은 저장하지 않으며, 변환된 그림만 보관합니다.</li>
          </ul>

          <h2 className="text-lg font-bold mt-6">5. 면책</h2>
          <p>
            서비스는 &quot;있는 그대로&quot; 제공되며, AI 변환 결과의 품질이나
            서비스 가용성에 대해 보증하지 않습니다.
          </p>

          <h2 className="text-lg font-bold mt-6">6. 연락처</h2>
          <p>문의: <strong>year12squares@gmail.com</strong></p>

          <p className="mt-8" style={{ color: "var(--pencil-gray)" }}>
            시행일: 2026년 12월 15일
          </p>
        </div>

        <div className="mt-8 text-center">
          <Link href="/" className="text-handwritten text-sm" style={{ color: "var(--flannel-red)" }}>
            홈으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
