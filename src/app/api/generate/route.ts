import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

const STYLE_PROMPT = `Redraw this photo as a 4-year-old toddler's WAX CRAYON scribble on paper. NOT colored pencil, NOT illustration — WAX CRAYON only.

WAX CRAYON TEXTURE IS THE #1 PRIORITY:
- The medium is THICK WAX CRAYONS (like Crayola). Waxy, chunky, blunt-tipped.
- Every stroke must look THICK (5-10mm wide), WAXY, and OPAQUE with visible wax buildup.
- Strokes should be SHORT and CHOPPY — not long smooth lines. Crayons break and skip on paper.
- You must see paper grain/tooth showing THROUGH the crayon — crayons never fully cover the paper.
- Colors layer with visible WAXY OVERLAP where strokes cross. Wax on wax creates lighter, shinier patches.
- Edges are ROUGH and BROKEN — crayons cannot make clean edges or fine details.
- NO thin lines, NO fine hatching, NO smooth gradients. If it looks like colored pencil, you've failed.

DRAWING STYLE — a 4-year-old child drew this:
- People must be HUGE and fill most of the frame. Head is 1/3 of the whole body.
- Faces: big wobbly circle with EXPRESSIVE eyes and mouth. Happy = curved arc eyes (^^ shape), excited = big round eyes, laughing = squeezed shut eyes. Big U-shaped smile or open laughing mouth. Read the mood from the original photo. NO nose, NO eyebrows, NO eyelashes.
- SKIN COLOR: natural light peach/beige tone (the "peach" crayon). NEVER red or pink skin.
- Arms are single thick lines sticking out. Legs are two lines going down.
- Hair is messy scribble lines on top of the head.
- Colors go OUTSIDE the lines. Nothing is neat.
- The ENTIRE background filled with heavy crayon scribbles matching the original photo's dominant color. NO white space.
- Objects drawn crudely — simple blob shapes only.
- MAXIMUM 3-4 colors. The drawing should look like a child spent 2 minutes on it.

FORBIDDEN: colored pencil texture, thin lines, smooth blending, fine details, shading, gradients, realistic proportions, artistic skill, red/pink skin.

No text. No watermarks. Output a single square image.`;

export const maxDuration = 60;

/**
 * 예산에 넣을 생성 기록: 완료된 것 + 지금 진행 중인 것.
 * 함수가 시간 초과로 끊기면 기록이 pending으로 남는데, 그건 그림이 안 나온 거라 빼요.
 */
function countsTowardBudget() {
  const stale = new Date(Date.now() - (maxDuration + 30) * 1000).toISOString();
  return `status.eq.done,and(status.eq.pending,created_at.gte.${stale})`;
}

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
    .select("id")
    .eq("code", albumCode)
    .maybeSingle();

  if (!album) {
    return NextResponse.json({ error: "앨범을 찾을 수 없습니다." }, { status: 404 });
  }

  // ── Budget checks ──
  // 하루 한도는 UTC 자정(= 한국 시간 오전 9시)에 초기화된다
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const { count: dailyCount } = await admin
    .from("generations")
    .select("*", { count: "exact", head: true })
    .gte("created_at", todayStart.toISOString())
    .or(countsTowardBudget());

  if ((dailyCount ?? 0) * COST_PER_IMAGE >= DAILY_BUDGET) {
    return NextResponse.json(
      {
        // 한국 시간 0~9시 사이면 '오늘', 그 뒤면 '내일' 오전 9시에 열린다
        error: `오늘 그릴 수 있는 그림이 다 나갔어요. ${
          (new Date().getUTCHours() + 9) % 24 < 9 ? "오늘" : "내일"
        } 오전 9시에 다시 열려요`,
        code: "daily_limit",
      },
      { status: 429 }
    );
  }

  const { count: totalCount } = await admin
    .from("generations")
    .select("*", { count: "exact", head: true })
    .or(countsTowardBudget());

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
        // Vercel이 함수를 끊기 전에 먼저 멈춰서, 읽을 수 있는 오류로 답하고 기록을 failed로 남기기
        abortSignal: AbortSignal.timeout((maxDuration - 8) * 1000),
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

    const isQuota = message.includes("429") || message.includes("quota") || message.includes("RESOURCE_EXHAUSTED");
    const isTimeout = (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) || message.toLowerCase().includes("abort");
    const userMessage = isQuota
      ? "지금 그리는 사람이 많아요. 1분쯤 뒤에 다시 해 주세요"
      : isTimeout
        ? "그리는 데 시간이 너무 오래 걸렸어요. 다시 해 주세요"
        : "그림으로 바꾸지 못했어요. 다시 해 주세요";

    return NextResponse.json(
      { error: userMessage },
      { status: isQuota ? 429 : 500 }
    );
  }
}
