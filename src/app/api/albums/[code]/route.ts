import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const url = new URL(request.url);
  const key = url.searchParams.get("key");

  const admin = createAdminClient();

  const { data: album, error } = await admin
    .from("albums")
    .select("*")
    .eq("code", code)
    .maybeSingle();

  if (!album || error) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  const isOwner = !!key && key === album.owner_key;

  // Fetch slots
  let query = admin.from("slots").select("*").eq("album_id", album.id);

  if (!isOwner) {
    query = query.eq("status", "filled");
  }

  const { data: slots } = await query.order("month", { ascending: true });

  return NextResponse.json({
    album: {
      id: album.id,
      code: album.code,
      owner_name: album.owner_name,
      year: album.year,
    },
    slots: slots ?? [],
    isOwner,
  });
}
