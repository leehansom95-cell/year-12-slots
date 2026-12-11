import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";
import { MAX_AUTHOR_LENGTH } from "@/types";

type RouteParams = { params: Promise<{ code: string; month: string }> };

async function getAlbumAndAuth(code: string, request: Request) {
  const admin = createAdminClient();
  const url = new URL(request.url);
  const key = url.searchParams.get("key");

  const { data: album } = await admin
    .from("albums")
    .select("id, owner_key")
    .eq("code", code)
    .maybeSingle();

  const isOwner = !!key && !!album && key === album.owner_key;

  return { admin, album, isOwner };
}

// ─── POST: confirm a filled slot ────────────────────────────
export async function POST(request: Request, { params }: RouteParams) {
  const { code, month: monthStr } = await params;
  const month = parseInt(monthStr, 10);

  if (isNaN(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "잘못된 월입니다." }, { status: 400 });
  }

  const body = await request.json();
  const { title, imagePath, deviceId, authorName } = body as {
    title?: string;
    imagePath?: string;
    deviceId?: string;
    authorName?: string;
  };

  if (!imagePath) {
    return NextResponse.json({ error: "이미지가 필요합니다." }, { status: 400 });
  }

  const { admin, album, isOwner } = await getAlbumAndAuth(code, request);

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  // Check if slot already exists
  const { data: existingSlot } = await admin
    .from("slots")
    .select("*")
    .eq("album_id", album.id)
    .eq("month", month)
    .maybeSingle();

  if (existingSlot?.status === "filled") {
    return NextResponse.json({ error: "이미 채워진 칸이에요." }, { status: 409 });
  }

  // Verify the reservation belongs to this requester (if reserved)
  if (existingSlot?.device_id && deviceId && existingSlot.device_id !== deviceId && !isOwner) {
    return NextResponse.json({ error: "예약이 일치하지 않습니다." }, { status: 403 });
  }

  const slotData = {
    title: title?.trim() || null,
    image_path: imagePath,
    device_id: deviceId ?? existingSlot?.device_id ?? null,
    status: "filled" as const,
    reserved_until: null,
    updated_at: new Date().toISOString(),
  };

  // 그린 사람 이름 (친구만, 선택 입력)
  const trimmedAuthor = !isOwner ? authorName?.trim().slice(0, MAX_AUTHOR_LENGTH) : "";

  async function save(withAuthor: boolean) {
    const data = withAuthor && trimmedAuthor ? { ...slotData, author_name: trimmedAuthor } : slotData;
    if (existingSlot) {
      // Update existing reserved/hidden slot
      return admin.from("slots").update(data).eq("id", existingSlot.id).select().single();
    }
    // Create new slot directly
    return admin
      .from("slots")
      .insert({ album_id: album!.id, month, author_type: isOwner ? "owner" : "friend", ...data })
      .select()
      .single();
  }

  let result = await save(true);
  // author_name 컬럼(마이그레이션 007)이 아직 없으면 이름 없이 다시 저장
  if (result.error && trimmedAuthor && /author_name/.test(result.error.message ?? "")) {
    console.warn("author_name column missing — run supabase/migrations/007_author_name.sql");
    result = await save(false);
  }
  const slot = result.data;
  const error = result.error;

  if (error || !slot) {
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
  const { action, title, imagePath, deviceId, imagePosX, imagePosY } = body as {
    action?: "hide" | "unhide";
    title?: string;
    imagePath?: string;
    deviceId?: string;
    imagePosX?: number;
    imagePosY?: number;
  };

  const { admin, album, isOwner } = await getAlbumAndAuth(code, request);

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
  if (title !== undefined) updates.title = title.trim();
  if (imagePath !== undefined) updates.image_path = imagePath;
  if (imagePosX !== undefined) updates.image_pos_x = Math.max(0, Math.min(100, imagePosX));
  if (imagePosY !== undefined) updates.image_pos_y = Math.max(0, Math.min(100, imagePosY));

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

  const { admin, album, isOwner } = await getAlbumAndAuth(code, request);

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
