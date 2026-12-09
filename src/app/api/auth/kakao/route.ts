import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "kakao",
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/callback`,
    },
  });

  if (error || !data.url) {
    return NextResponse.json({ error: "로그인에 실패했습니다." }, { status: 500 });
  }

  return NextResponse.redirect(data.url);
}
