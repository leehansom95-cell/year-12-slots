import { createAdminClient } from "@/lib/supabase/admin";

export interface AlbumSummary {
  ownerName: string;
  year: number;
  filled: { month: number; imageUrl: string; title: string | null }[];
}

const CODE_RE = /^[0-9a-z]{4,32}$/i;

/** 공유 미리보기(메타 태그·OG 이미지)용 앨범 요약. 공개된(채워진) 칸만 담는다. */
export async function getAlbumSummary(code: string): Promise<AlbumSummary | null> {
  if (!CODE_RE.test(code)) return null;
  try {
    const admin = createAdminClient();
    const { data: album } = await admin
      .from("albums")
      .select("id, owner_name, year")
      .eq("code", code)
      .maybeSingle();
    if (!album) return null;

    const { data: slots } = await admin
      .from("slots")
      .select("month, image_path, title")
      .eq("album_id", album.id)
      .eq("status", "filled")
      .order("month", { ascending: true });

    return {
      ownerName: album.owner_name,
      year: album.year,
      filled: (slots ?? [])
        .filter((s) => !!s.image_path)
        .map((s) => ({ month: s.month, imageUrl: s.image_path as string, title: s.title })),
    };
  } catch (err) {
    console.error("album summary error:", err);
    return null;
  }
}
