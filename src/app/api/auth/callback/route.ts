import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(`${origin}/?error=no_code`);
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("auth callback error:", error);
    return NextResponse.redirect(`${origin}/?error=auth_failed`);
  }

  // Check if user already has an album
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const admin = createAdminClient();
    const { data: album } = await admin
      .from("albums")
      .select("code")
      .eq("owner_id", user.id)
      .eq("year", 2026)
      .maybeSingle();

    if (album) {
      return NextResponse.redirect(`${origin}/a/${album.code}`);
    }
  }

  return NextResponse.redirect(`${origin}/start`);
}
