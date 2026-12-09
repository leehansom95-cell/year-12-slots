import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

const STYLE_PROMPT = `Transform this photo into a child's hand-drawn illustration style.
Use warm crayon and colored pencil textures with simple, soft lines.
Keep the composition and main subjects from the original photo,
but render everything as if drawn by a child — slightly imperfect,
warm and cozy, with gentle pastel and warm tones.
No text. No watermarks. Output a single illustration image.`;

const COST_PER_IMAGE = parseInt(process.env.COST_PER_IMAGE_KRW ?? "50", 10);
const DAILY_BUDGET = parseInt(process.env.DAILY_BUDGET_KRW ?? "5000", 10);
const TOTAL_BUDGET = parseInt(process.env.TOTAL_BUDGET_KRW ?? "100000", 10);

export async function POST(request: Request) {
  const formData = await request.formData();
  const photo = formData.get("photo") as File | null;
  const albumCode = formData.get("albumCode") as string | null;
  const month = formData.get("month") as string | null;
  const deviceId = formData.get("deviceId") as string | null;

  if (!photo || !albumCode || !month) {
    return NextResponse.json({ error: "필수 항목이 누락됐습니다." }, { status: 400 });
  }

  const admin = createAdminClient();

  // Resolve album
  const { data: album } = await admin
    .from("albums")
    .select("id, owner_id")
    .eq("code", albumCode)
    .maybeSingle();

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  // ── Budget checks ──
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const { count: dailyCount } = await admin
    .from("generations")
    .select("*", { count: "exact", head: true })
    .gte("created_at", todayStart.toISOString())
    .in("status", ["done", "pending"]);

  if ((dailyCount ?? 0) * COST_PER_IMAGE >= DAILY_BUDGET) {
    return NextResponse.json(
      { error: "오늘 그림 그리기가 마감됐어요. 내일 다시 와주세요" },
      { status: 429 }
    );
  }

  const { count: totalCount } = await admin
    .from("generations")
    .select("*", { count: "exact", head: true })
    .in("status", ["done", "pending"]);

  if ((totalCount ?? 0) * COST_PER_IMAGE >= TOTAL_BUDGET) {
    return NextResponse.json(
      { error: "전체 예산이 소진되었습니다." },
      { status: 429 }
    );
  }

  // ── Create generation record ──
  const { data: generation } = await admin
    .from("generations")
    .insert({
      album_id: album.id,
      month: parseInt(month, 10),
      owner_id: album.owner_id,
      device_id: deviceId,
      status: "pending",
    })
    .select()
    .single();

  if (!generation) {
    return NextResponse.json({ error: "생성 기록에 실패했습니다." }, { status: 500 });
  }

  try {
    // ── Call Gemini ──
    const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const model = process.env.IMAGE_MODEL ?? "gemini-2.0-flash-exp";

    const photoBytes = Buffer.from(await photo.arrayBuffer());
    const photoBase64 = photoBytes.toString("base64");

    const response = await genai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: photo.type || "image/jpeg",
                data: photoBase64,
              },
            },
            { text: STYLE_PROMPT },
          ],
        },
      ],
      config: {
        responseModalities: ["IMAGE", "TEXT"],
      },
    });

    // Extract generated image from response
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p) => p.inlineData?.mimeType?.startsWith("image/"));

    if (!imagePart?.inlineData) {
      throw new Error("No image in Gemini response");
    }

    const imageBuffer = Buffer.from(imagePart.inlineData.data!, "base64");
    const ext = imagePart.inlineData.mimeType === "image/png" ? "png" : "jpg";
    const storagePath = `${album.id}/${month}_${Date.now()}.${ext}`;

    // ── Upload to Supabase Storage ──
    const { error: uploadError } = await admin.storage
      .from("drawings")
      .upload(storagePath, imageBuffer, {
        contentType: imagePart.inlineData.mimeType ?? "image/png",
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    const {
      data: { publicUrl },
    } = admin.storage.from("drawings").getPublicUrl(storagePath);

    // ── Mark generation done ──
    await admin
      .from("generations")
      .update({ status: "done", result_path: storagePath })
      .eq("id", generation.id);

    await logEvent("generation_done", {
      albumId: album.id,
      deviceId: deviceId ?? undefined,
      props: { month: parseInt(month, 10), storagePath },
    });

    return NextResponse.json({ imageUrl: publicUrl, storagePath });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("generation error:", message);

    await admin
      .from("generations")
      .update({ status: "failed", error: message })
      .eq("id", generation.id);

    return NextResponse.json(
      { error: "그림 생성에 실패했습니다. 다시 시도해주세요." },
      { status: 500 }
    );
  }
}
