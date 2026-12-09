import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

function generateCode(): string {
  return crypto.randomBytes(4).toString("hex"); // 8 hex chars
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  const body = await request.json();
  const ownerName = (body.ownerName as string)?.trim();

  if (!ownerName || ownerName.length > 8) {
    return NextResponse.json(
      { error: "이름은 1~8자 이내로 입력해주세요." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  // Check if user already has an album for this year
  const { data: existing } = await admin
    .from("albums")
    .select("id, code")
    .eq("owner_id", user.id)
    .eq("year", 2026)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ album: existing });
  }

  const code = generateCode();

  const { data: album, error } = await admin
    .from("albums")
    .insert({
      owner_id: user.id,
      owner_name: ownerName,
      code,
      year: 2026,
    })
    .select()
    .single();

  if (error) {
    console.error("album create error:", error);
    return NextResponse.json(
      { error: "앨범 생성에 실패했습니다." },
      { status: 500 }
    );
  }

  await logEvent("album_created", {
    albumId: album.id,
    props: { code, ownerName },
  });

  return NextResponse.json({ album });
}
