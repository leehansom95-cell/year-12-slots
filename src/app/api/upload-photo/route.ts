import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

/**
 * "사진 그대로" 칸: AI 변환 없이, 브라우저에서 줄인 사진을 그대로 저장소에 올린다.
 * 하루 그림 예산을 쓰지 않는다. (위치 정보는 브라우저에서 다시 저장할 때 이미 지워져 있다)
 */
export const maxDuration = 20;

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const formData = await request.formData();
  const photo = formData.get("photo") as File | null;
  const albumCode = formData.get("albumCode") as string | null;
  const month = Number(formData.get("month"));
  const deviceId = formData.get("deviceId") as string | null;

  if (!photo || !albumCode || !(month >= 1 && month <= 12)) {
    return NextResponse.json({ error: "필수 항목이 빠졌어요." }, { status: 400 });
  }
  if (!ALLOWED.has(photo.type) || photo.size > MAX_BYTES) {
    return NextResponse.json({ error: "사진이 너무 크거나 열 수 없는 형식이에요." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: album } = await admin.from("albums").select("id").eq("code", albumCode).maybeSingle();
  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없어요." }, { status: 404 });
  }

  const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
  const storagePath = `${album.id}/${month}_photo_${Date.now()}.${ext}`;
  const { error: uploadError } = await admin.storage
    .from("drawings")
    .upload(storagePath, Buffer.from(await photo.arrayBuffer()), { contentType: photo.type, upsert: true });

  if (uploadError) {
    console.error("photo upload error:", uploadError.message);
    return NextResponse.json({ error: "사진을 올리지 못했어요. 다시 해 주세요" }, { status: 500 });
  }

  const { data: { publicUrl } } = admin.storage.from("drawings").getPublicUrl(storagePath);
  await logEvent("photo_uploaded", { albumId: album.id, deviceId: deviceId ?? undefined, props: { month, storagePath } });
  return NextResponse.json({ imageUrl: publicUrl, storagePath });
}
