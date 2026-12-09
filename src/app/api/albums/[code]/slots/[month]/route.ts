import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

type RouteParams = { params: Promise<{ code: string; month: string }> };

async function getAlbumAndAuth(code: string) {
  const admin = createAdminClient();
  const supabase = await createClient();

  const { data: album } = await admin
    .from("albums")
    .select("id, owner_id")
    .eq("code", code)
    .maybeSingle();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isOwner = !!user && !!album && user.id === album.owner_id;

  return { admin, album, user, isOwner };
}

// ─── POST: confirm a filled slot ────────────────────────────
export async function POST(request: Request, { params }: RouteParams) {
  const { code, month: monthStr } = await params;
  const month = parseInt(monthStr, 10);

  if (isNaN(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "잘못된 월입니다." }, { status: 400 });
  }

  const body = await request.json();
  const { friendName, caption, imagePath, deviceId } = body as {
    friendName?: string;
    caption?: string;
    imagePath?: string;
    deviceId?: string;
  };

  if (!imagePath) {
    return NextResponse.json({ error: "이미지가 필요합니다." }, { status: 400 });
  }

  const { admin, album, isOwner } = await getAlbumAndAuth(code);

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  // Find the reserved slot
  const { data: existingSlot } = await admin
    .from("slots")
    .select("*")
    .eq("album_id", album.id)
    .eq("month", month)
    .maybeSingle();

  if (!existingSlot) {
    return NextResponse.json({ error: "예약된 칸이 없습니다." }, { status: 404 });
  }

  if (existingSlot.status === "filled") {
    return NextResponse.json({ error: "이미 채워진 칸이에요." }, { status: 409 });
  }

  // Verify the reservation belongs to this requester
  if (existingSlot.device_id && deviceId && existingSlot.device_id !== deviceId && !isOwner) {
    return NextResponse.json({ error: "예약이 일치하지 않습니다." }, { status: 403 });
  }

  const { data: slot, error } = await admin
    .from("slots")
    .update({
      friend_name: friendName?.trim() || null,
      caption: caption?.trim() || null,
      image_path: imagePath,
      device_id: deviceId ?? existingSlot.device_id,
      status: "filled",
      reserved_until: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existingSlot.id)
    .select()
    .single();

  if (error) {
    console.error("slot confirm error:", error);
    return NextResponse.json({ error: "칸 채우기에 실패했습니다." }, { status: 500 });
  }

  await logEvent("slot_filled", {
    albumId: album.id,
    deviceId: deviceId ?? undefined,
    props: { month, authorType: slot.author_type },
  });

  return NextResponse.json({ slot });
}

// ─── PATCH: update or hide/unhide a slot ────────────────────
export async function PATCH(request: Request, { params }: RouteParams) {
  const { code, month: monthStr } = await params;
  const month = parseInt(monthStr, 10);

  const body = await request.json();
  const { action, caption, imagePath, deviceId } = body as {
    action?: "hide" | "unhide";
    caption?: string;
    imagePath?: string;
    deviceId?: string;
  };

  const { admin, album, isOwner } = await getAlbumAndAuth(code);

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  const { data: slot } = await admin
    .from("slots")
    .select("*")
    .eq("album_id", album.id)
    .eq("month", month)
    .maybeSingle();

  if (!slot) {
    return NextResponse.json({ error: "칸을 찾을 수 없습니다." }, { status: 404 });
  }

  // Hide/unhide — owner only
  if (action === "hide" || action === "unhide") {
    if (!isOwner) {
      return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
    }

    const newStatus = action === "hide" ? "hidden" : "filled";
    const { data: updated, error } = await admin
      .from("slots")
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq("id", slot.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: "업데이트에 실패했습니다." }, { status: 500 });
    }

    await logEvent(`slot_${action}`, { albumId: album.id, props: { month } });
    return NextResponse.json({ slot: updated });
  }

  // Edit — owner or same device friend
  const canEdit =
    isOwner || (slot.device_id && deviceId && slot.device_id === deviceId);

  if (!canEdit) {
    return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (caption !== undefined) updates.caption = caption.trim();
  if (imagePath !== undefined) updates.image_path = imagePath;

  const { data: updated, error } = await admin
    .from("slots")
    .update(updates)
    .eq("id", slot.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: "업데이트에 실패했습니다." }, { status: 500 });
  }

  return NextResponse.json({ slot: updated });
}

// ─── DELETE: remove a slot ──────────────────────────────────
export async function DELETE(request: Request, { params }: RouteParams) {
  const { code, month: monthStr } = await params;
  const month = parseInt(monthStr, 10);

  let deviceId: string | undefined;
  try {
    const body = await request.json();
    deviceId = body.deviceId;
  } catch {
    // no body
  }

  const { admin, album, isOwner } = await getAlbumAndAuth(code);

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  const { data: slot } = await admin
    .from("slots")
    .select("*")
    .eq("album_id", album.id)
    .eq("month", month)
    .maybeSingle();

  if (!slot) {
    return NextResponse.json({ error: "칸을 찾을 수 없습니다." }, { status: 404 });
  }

  const canDelete =
    isOwner || (slot.device_id && deviceId && slot.device_id === deviceId);

  if (!canDelete) {
    return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
  }

  const { error } = await admin.from("slots").delete().eq("id", slot.id);

  if (error) {
    return NextResponse.json({ error: "삭제에 실패했습니다." }, { status: 500 });
  }

  await logEvent("slot_deleted", {
    albumId: album.id,
    deviceId,
    props: { month },
  });

  return NextResponse.json({ success: true });
}
