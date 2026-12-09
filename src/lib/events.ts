import { createAdminClient } from "@/lib/supabase/admin";

export async function logEvent(
  name: string,
  opts?: { albumId?: string; deviceId?: string; props?: Record<string, unknown> }
) {
  const admin = createAdminClient();
  await admin.from("events").insert({
    name,
    album_id: opts?.albumId ?? null,
    device_id: opts?.deviceId ?? null,
    props: opts?.props ?? null,
  });
}
