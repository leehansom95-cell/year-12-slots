import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { RESERVATION_MINUTES } from "@/types";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string; month: string }> }
) {
  const { code, month: monthStr } = await params;
  const month = parseInt(monthStr, 10);

  if (isNaN(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "잘못된 월입니다." }, { status: 400 });
  }

  const body = await request.json();
  const deviceId = body.deviceId as string | undefined;
  const authorType = body.authorType as "owner" | "friend" | undefined;

  const admin = createAdminClient();

  // Find album
  const { data: album } = await admin
    .from("albums")
    .select("id, owner_id")
    .eq("code", code)
    .maybeSingle();

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  // Determine if requester is owner
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isOwner = !!user && user.id === album.owner_id;
  const resolvedAuthorType = authorType ?? (isOwner ? "owner" : "friend");

  // For friends: check device hasn't already filled a slot in this album
  if (resolvedAuthorType === "friend" && deviceId) {
    const { data: existingSlot } = await admin
      .from("slots")
      .select("id")
      .eq("album_id", album.id)
      .eq("device_id", deviceId)
      .eq("author_type", "friend")
      .neq("status", "hidden")
      .maybeSingle();

    if (existingSlot) {
      return NextResponse.json(
        { error: "이미 이 앨범에 한 칸을 채웠어요." },
        { status: 409 }
      );
    }
  }

  // Check if slot is available
  const { data: existingSlot } = await admin
    .from("slots")
    .select("*")
    .eq("album_id", album.id)
    .eq("month", month)
    .maybeSingle();

  if (existingSlot) {
    if (existingSlot.status === "filled") {
      return NextResponse.json(
        { error: "이미 채워진 칸이에요." },
        { status: 409 }
      );
    }

    // If reserved, check if reservation expired
    if (
      existingSlot.status === "reserved" &&
      existingSlot.reserved_until &&
      new Date(existingSlot.reserved_until) > new Date()
    ) {
      return NextResponse.json(
        { error: "다른 사람이 채우고 있어요. 잠시 후 다시 시도해주세요." },
        { status: 409 }
      );
    }

    // Expired reservation or other state → update it
    const reservedUntil = new Date(
      Date.now() + RESERVATION_MINUTES * 60 * 1000
    ).toISOString();

    const { data: slot, error } = await admin
      .from("slots")
      .update({
        author_type: resolvedAuthorType,
        device_id: deviceId ?? null,
        status: "reserved",
        reserved_until: reservedUntil,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingSlot.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: "예약에 실패했습니다." }, { status: 500 });
    }

    return NextResponse.json({ slot });
  }

  // No existing slot → insert new reservation
  const reservedUntil = new Date(
    Date.now() + RESERVATION_MINUTES * 60 * 1000
  ).toISOString();

  const { data: slot, error } = await admin
    .from("slots")
    .insert({
      album_id: album.id,
      month,
      author_type: resolvedAuthorType,
      device_id: deviceId ?? null,
      status: "reserved",
      reserved_until: reservedUntil,
    })
    .select()
    .single();

  if (error) {
    console.error("reserve error:", error);
    return NextResponse.json({ error: "예약에 실패했습니다." }, { status: 500 });
  }

  return NextResponse.json({ slot });
}
