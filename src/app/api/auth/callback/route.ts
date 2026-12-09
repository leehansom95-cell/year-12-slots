import { NextResponse } from "next/server";

// 로그인 제거됨 — 기존 매직링크 클릭 시 홈으로 리다이렉트
export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  return NextResponse.redirect(`${origin}/`);
}
