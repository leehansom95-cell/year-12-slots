import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const admin = createAdminClient();

  const { data: album, error } = await admin
    .from("albums")
    .select("*")
    .eq("code", code)
    .maybeSingle();

  if (!album || error) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  // Check if requester is the owner
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isOwner = !!user && user.id === album.owner_id;

  // Fetch slots
  let query = admin.from("slots").select("*").eq("album_id", album.id);

  if (!isOwner) {
    // Non-owners see only filled slots
    query = query.eq("status", "filled");
  }

  const { data: slots } = await query.order("month", { ascending: true });

  return NextResponse.json({
    album,
    slots: slots ?? [],
    isOwner,
  });
}
