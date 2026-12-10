import Link from "next/link";

export const metadata = {
  title: "개인정보처리방침 — 올해의 12칸",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh plaid-bg px-4 py-8">
      <div className="paper-surface stitched-border max-w-[600px] mx-auto px-6 py-8" style={{ borderRadius: "4px" }}>
        <h1 className="title-handwritten text-2xl mb-6">개인정보처리방침</h1>

        <div className="text-handwritten text-sm space-y-4" style={{ color: "var(--ink)", lineHeight: 1.8 }}>
          <p>
            <strong>올해의 12칸</strong>(이하 &quot;서비스&quot;)은 이용자의 개인정보를 소중히 다루며,
            아래와 같이 개인정보를 수집·이용·보관합니다.
          </p>

          <h2 className="text-lg font-bold mt-6">1. 수집하는 개인정보</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>앨범 주인: 표시 이름(최대 8자)</li>
            <li>지인: 표시 이름(최대 8자, 선택), 칸 제목(최대 16자)</li>
            <li>자동 수집: 기기 식별값(임의 생성 ID의 해시), 접속 로그</li>
            <li>사진: 업로드된 원본 사진은 저장하지 않으며, AI 변환된 그림만 보관합니다.</li>
          </ul>

          <h2 className="text-lg font-bold mt-6">2. 수집·이용 목적</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>앨범 생성 및 관리</li>
            <li>지인의 중복 참여 방지(1인 1칸)</li>
            <li>AI 변환 한도 관리</li>
            <li>서비스 개선을 위한 이용 통계(비식별 처리)</li>
          </ul>

          <h2 className="text-lg font-bold mt-6">3. 보관 기간</h2>
          <p>
            수집된 정보는 <strong>2027년 2월 28일</strong>까지 보관 후 파기합니다.
            이용자가 삭제를 요청하면 즉시 처리합니다.
          </p>

          <h2 className="text-lg font-bold mt-6">4. 제3자 제공</h2>
          <p>
            이용자의 사진은 AI 변환을 위해 Google Gemini API에 전송됩니다.
            유료 티어를 사용하며, Google의 제품 개선에 활용되지 않습니다.
            그 외 제3자에게 개인정보를 제공하지 않습니다.
          </p>

          <h2 className="text-lg font-bold mt-6">5. 이용자의 권리</h2>
          <p>
            앨범 주인은 자신의 앨범에서 칸을 숨기거나 삭제할 수 있습니다.
            개인정보 삭제, 열람, 정정 요청은 아래 연락처로 보내주세요.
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
