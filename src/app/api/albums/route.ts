import { NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

export async function POST(request: Request) {
  const body = await request.json();
  const ownerName = (body.ownerName as string)?.trim();

  if (!ownerName || ownerName.length > 8) {
    return NextResponse.json(
      { error: "이름은 1~8자 이내로 입력해주세요." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  const code = crypto.randomBytes(4).toString("hex");
  const ownerKey = crypto.randomBytes(16).toString("hex");

  const { data: album, error } = await admin
    .from("albums")
    .insert({
      owner_name: ownerName,
      code,
      owner_key: ownerKey,
      year: new Date().getFullYear(),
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

  return NextResponse.json({
    album: {
      id: album.id,
      code: album.code,
      owner_name: album.owner_name,
      year: album.year,
    },
    ownerKey,
  });
}
