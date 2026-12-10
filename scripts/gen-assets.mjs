import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const model = "gemini-2.5-flash-image";

const ASSETS_DIR = path.resolve("public/assets");

const ASSETS = [
  // Stickers
  {
    path: "stickers/sticker-star.png",
    prompt: "A single hand-drawn crayon star sticker, yellow, childlike scribble style, thick waxy crayon texture. Isolated on a pure white background with no other objects, no shadows, no paper texture. Simple, cute, 4-year-old drawing style.",
  },
  {
    path: "stickers/sticker-snowflake.png",
    prompt: "A single hand-drawn crayon snowflake sticker, blue, childlike scribble style, thick waxy crayon texture. Isolated on a pure white background with no other objects, no shadows, no paper texture. Simple, cute, 4-year-old drawing style.",
  },
  {
    path: "stickers/sticker-gift.png",
    prompt: "A single hand-drawn crayon gift box sticker with a ribbon, red and green colors, childlike scribble style, thick waxy crayon texture. Isolated on a pure white background with no other objects, no shadows, no paper texture. Simple, cute, 4-year-old drawing style.",
  },
  {
    path: "stickers/sticker-heart.png",
    prompt: "A single hand-drawn crayon heart sticker, pink/red, childlike scribble style, thick waxy crayon texture. Isolated on a pure white background with no other objects, no shadows, no paper texture. Simple, cute, 4-year-old drawing style.",
  },
  {
    path: "stickers/sticker-mitten.png",
    prompt: "A single hand-drawn crayon winter mitten sticker, red with simple pattern, childlike scribble style, thick waxy crayon texture. Isolated on a pure white background with no other objects, no shadows, no paper texture. Simple, cute, 4-year-old drawing style.",
  },
  {
    path: "stickers/speech-bubble.png",
    prompt: "A single hand-drawn crayon speech bubble sticker, dark red/maroon filled color, oval rounded shape, childlike scribble style, thick waxy crayon texture. Isolated on a pure white background with no other objects, no shadows, no paper texture.",
  },
  // Tapes - horizontal strips
  {
    path: "tapes/tape-red.png",
    prompt: "A single piece of red washi tape / masking tape, horizontal strip, slightly torn edges, semi-transparent, with subtle texture. Isolated on a pure white background. No other objects. Realistic masking tape look.",
  },
  {
    path: "tapes/tape-green.png",
    prompt: "A single piece of dark green washi tape / masking tape, horizontal strip, slightly torn edges, semi-transparent, with subtle texture. Isolated on a pure white background. No other objects. Realistic masking tape look.",
  },
  {
    path: "tapes/tape-cream.png",
    prompt: "A single piece of cream/beige washi tape / masking tape, horizontal strip, slightly torn edges, semi-transparent, with subtle texture. Isolated on a pure white background. No other objects. Realistic masking tape look.",
  },
  {
    path: "tapes/tape-brown.png",
    prompt: "A single piece of brown kraft washi tape / masking tape, horizontal strip, slightly torn edges, semi-transparent, with subtle texture. Isolated on a pure white background. No other objects. Realistic masking tape look.",
  },
  {
    path: "tapes/tape-yellow.png",
    prompt: "A single piece of mustard yellow washi tape / masking tape, horizontal strip, slightly torn edges, semi-transparent, with subtle texture. Isolated on a pure white background. No other objects. Realistic masking tape look.",
  },
  // Cover
  {
    path: "covers/flannel-cover.png",
    prompt: "A cozy fabric book cover texture, dark burgundy/maroon felt or velvet material, slightly worn and soft looking, with subtle fabric grain texture. No text, no objects, just the fabric surface filling the entire frame. Warm, vintage, handmade feel.",
  },
  {
    path: "covers/label-paper.png",
    prompt: "A small aged kraft paper label/tag, slightly yellowed, with rough torn edges, old paper texture. Isolated on a pure white background. No text on it, just the blank label shape. Vintage stationery style.",
  },
];

async function generateAsset(asset) {
  const outPath = path.join(ASSETS_DIR, asset.path);
  console.log(`  Generating: ${asset.path}...`);

  try {
    const response = await genai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: asset.prompt }] }],
      config: { responseModalities: ["IMAGE", "TEXT"] },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p) => p.inlineData?.mimeType?.startsWith("image/"));

    if (!imagePart?.inlineData) {
      console.log(`  ✗ No image for ${asset.path}`);
      return false;
    }

    const buf = Buffer.from(imagePart.inlineData.data, "base64");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buf);
    console.log(`  ✓ ${asset.path} (${(buf.length / 1024).toFixed(0)}KB)`);
    return true;
  } catch (err) {
    console.log(`  ✗ ${asset.path}: ${err.message}`);
    return false;
  }
}

async function main() {
  console.log(`Generating ${ASSETS.length} assets...\n`);

  // Sequential to avoid rate limits
  let ok = 0;
  for (const asset of ASSETS) {
    const success = await generateAsset(asset);
    if (success) ok++;
    // Small delay to avoid rate limiting
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log(`\nDone: ${ok}/${ASSETS.length} generated`);
}

main();
