import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) { console.error("GEMINI_API_KEY not set"); process.exit(1); }

const genai = new GoogleGenAI({ apiKey });
const model = "gemini-2.5-flash-image";
const OUT = "public/assets/stickers";

const ASSETS = [
  ["star-1.png", "A single small hand-drawn crayon star, golden yellow, childlike wobbly 5-pointed star, thick waxy crayon lines, simple and cute. Isolated on pure white background. No shadows, no other objects."],
  ["star-2.png", "A single small hand-drawn crayon star, coral pink color, childlike wobbly star shape with uneven points, thick waxy crayon scribble style. Isolated on pure white background. No shadows, no other objects."],
  ["star-3.png", "A single small hand-drawn crayon star, light blue, childlike wobbly star with slightly different sized points, thick waxy crayon texture. Isolated on pure white background. No shadows, no other objects."],
  ["gift.png", "A single small hand-drawn crayon gift box with a ribbon bow on top, red box with green ribbon, childlike simple drawing style, thick waxy crayon lines. Isolated on pure white background. No shadows, no other objects."],
  ["tape-1.png", "A single small piece of torn washi tape, horizontal strip, cream/beige with subtle stripe pattern, torn edges. Isolated on pure white background. No shadows. Wide rectangular."],
  ["tape-2.png", "A single small piece of torn washi tape, horizontal strip, mint green with subtle dot pattern, torn edges. Isolated on pure white background. No shadows. Wide rectangular."],
  ["tape-3.png", "A single small piece of torn washi tape, horizontal strip, dusty pink/rose with subtle stripe pattern, torn edges. Isolated on pure white background. No shadows. Wide rectangular."],
  ["circle.png", "A single small hand-drawn crayon circle, warm orange, wobbly imperfect circle outline like a child drew it, thick waxy crayon, not filled. Isolated on pure white background. No shadows, no other objects."],
];

async function gen(filename, prompt) {
  console.log(`  generating: ${filename}...`);
  try {
    const response = await genai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { responseModalities: ["IMAGE", "TEXT"] },
    });
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const img = parts.find((p) => p.inlineData?.mimeType?.startsWith("image/"));
    if (!img?.inlineData) { console.log(`  ✗ no image: ${filename}`); return; }
    const buf = Buffer.from(img.inlineData.data, "base64");
    fs.writeFileSync(path.join(OUT, filename), buf);
    console.log(`  ✓ ${filename} (${(buf.length / 1024).toFixed(0)}KB)`);
  } catch (e) { console.log(`  ✗ ${filename}: ${e.message?.substring(0, 120)}`); }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [file, prompt] of ASSETS) {
    await gen(file, prompt);
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log("\nDone");
}

main();
