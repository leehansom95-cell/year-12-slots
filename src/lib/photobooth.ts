/**
 * 포토부스 스타일: AI 없이 브라우저 캔버스로 만드는 12칸 이미지.
 *
 * 생김새 (실제 즉석 포토부스 띠와 90년대 필름카메라에서 가져온 것)
 * - 띠 하나에 4컷, 세로로. 12달이라 띠 3장(1~4월, 5~8월, 9~12월)을 나란히 둔다.
 * - 흑백 고대비, 진한 검정, 사진 둘레의 얇은 검은 테두리(반전 인화 방식의 흔적).
 * - 컷마다 노출이 조금씩 다르고, 입자와 가장자리 어두움이 있다.
 * - 오른쪽 아래 주황색 날짜 도장('26 3 14). 촬영 날짜가 없으면 달만.
 * - 비어 있는 달은 빛이 안 들어간 검은 컷으로 둔다.
 *
 * 캔버스를 만드는 함수를 밖에서 받아서, 브라우저와 서버(견본 이미지) 양쪽에서 같은 코드로 그린다.
 */

export type BoothTone = "bw" | "color";

export interface BoothFrame {
  month: number; // 1~12
  image: CanvasImageSource | null;
  imageWidth?: number;
  imageHeight?: number;
  takenAt: Date | null;
}

export interface BoothOptions {
  year: number;
  name: string;
  tone: BoothTone;
  dateStamp: boolean;
  siteHost?: string;
  /** 같은 입력이면 같은 결과가 나오도록 (입자·기울기) */
  seed?: number;
  /** 한글 글자를 그릴 폰트 (브라우저에선 시스템 산세리프) */
  sansFamily?: string;
  monoFamily?: string;
}

type AnyCanvas = {
  width: number;
  height: number;
  getContext(type: "2d"): unknown;
};
export type MakeCanvas = (w: number, h: number) => AnyCanvas;

export const STORY_W = 1080;
export const STORY_H = 1920;

const FRAME_W = 256;
const FRAME_H = 320; // 4:5
const STRIP_PAD = 20;
const STRIP_GAP = 16;
const STRIP_W = FRAME_W + STRIP_PAD * 2;
const STRIP_H = STRIP_PAD * 2 + FRAME_H * 4 + STRIP_GAP * 3 + 40; // 아래 여백을 조금 더 (실제 띠처럼)

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function ctx2d(c: AnyCanvas): CanvasRenderingContext2D {
  return c.getContext("2d") as CanvasRenderingContext2D;
}

/** 사진 한 컷을 포토부스 질감으로 만든 작은 캔버스 */
function developFrame(
  frame: BoothFrame,
  tone: BoothTone,
  makeCanvas: MakeCanvas,
  rand: () => number
): AnyCanvas {
  const c = makeCanvas(FRAME_W, FRAME_H);
  const ctx = ctx2d(c);

  if (!frame.image) {
    // 빈 달: 빛이 안 들어간 컷
    ctx.fillStyle = "#0d0c0b";
    ctx.fillRect(0, 0, FRAME_W, FRAME_H);
  } else {
    // 4:5로 채우기. 얼굴이 위쪽에 있는 경우가 많아 위쪽을 조금 더 남긴다.
    const iw = frame.imageWidth ?? FRAME_W;
    const ih = frame.imageHeight ?? FRAME_H;
    const scale = Math.max(FRAME_W / iw, FRAME_H / ih);
    const sw = FRAME_W / scale;
    const sh = FRAME_H / scale;
    const sx = (iw - sw) / 2;
    const sy = Math.max(0, (ih - sh) * 0.35);
    ctx.drawImage(frame.image, sx, sy, sw, sh, 0, 0, FRAME_W, FRAME_H);
  }

  const img = ctx.getImageData(0, 0, FRAME_W, FRAME_H);
  const d = img.data;
  const exposure = 0.94 + rand() * 0.14; // 컷마다 노출 차이
  const cx = FRAME_W / 2;
  const cy = FRAME_H * 0.45;
  const maxR2 = cx * cx + (FRAME_H * 0.6) ** 2;
  // 빈 칸은 색 보정 없이 깊은 검정 + 입자만
  if (!frame.image) tone = "bw";
  const grainAmt = tone === "bw" ? 22 : 14;
  const vignette = tone === "bw" ? 0.42 : 0.3;

  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const i = (y * FRAME_W + x) * 4;
      let r = d[i] / 255;
      let g = d[i + 1] / 255;
      let b = d[i + 2] / 255;

      const dx = x - cx;
      const dy = y - cy;
      const v = 1 - vignette * Math.min(1, (dx * dx + dy * dy) / maxR2);
      const grain = ((rand() + rand() + rand()) / 3 - 0.5) * (grainAmt / 255) * 2;

      if (tone === "bw") {
        let l = (0.3 * r + 0.59 * g + 0.11 * b) * exposure;
        // S 곡선으로 대비를 세게
        const s = l < 0.5 ? 2 * l * l : 1 - 2 * (1 - l) * (1 - l);
        l = 0.25 * l + 0.75 * s;
        l = l * v + grain;
        // 은염 인화 느낌: 아주 살짝 따뜻한 회색
        r = l * 1.02;
        g = l;
        b = l * 0.95;
      } else {
        // 바랜 컬러 필름: 채도 낮추고, 검정을 띄우고, 노랗게
        const l = 0.3 * r + 0.59 * g + 0.11 * b;
        r = (l + (r - l) * 0.8) * exposure;
        g = (l + (g - l) * 0.8) * exposure;
        b = (l + (b - l) * 0.8) * exposure;
        r = (0.06 + r * 0.92 * 1.06) * v + grain;
        g = (0.05 + g * 0.92) * v + grain;
        b = (0.07 + b * 0.84) * v + grain;
      }

      d[i] = Math.max(0, Math.min(255, r * 255));
      d[i + 1] = Math.max(0, Math.min(255, g * 255));
      d[i + 2] = Math.max(0, Math.min(255, b * 255));
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function stampText(frame: BoothFrame, year: number): string {
  const yy = String((frame.takenAt?.getFullYear() ?? year) % 100).padStart(2, "0");
  if (frame.takenAt) return `'${yy} ${frame.takenAt.getMonth() + 1} ${frame.takenAt.getDate()}`;
  return `'${yy} ${frame.month}`;
}

/** 90년대 필름카메라 날짜 도장: 주황색, 살짝 번진 빛 */
function drawStamp(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, mono: string) {
  ctx.save();
  ctx.font = `bold 21px ${mono}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(255, 120, 20, 0.9)";
  ctx.shadowBlur = 7;
  ctx.fillStyle = "#ff9a2e";
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 214, 150, 0.85)";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawStrip(
  frames: BoothFrame[],
  opts: BoothOptions,
  makeCanvas: MakeCanvas,
  rand: () => number
): AnyCanvas {
  const c = makeCanvas(STRIP_W, STRIP_H);
  const ctx = ctx2d(c);
  const mono = opts.monoFamily ?? "'Courier New', Courier, monospace";
  const sans = opts.sansFamily ?? "sans-serif";

  // 인화지: 아주 살짝 누런 흰색 + 종이 얼룩
  ctx.fillStyle = "#f3efe6";
  ctx.fillRect(0, 0, STRIP_W, STRIP_H);
  const paper = ctx.getImageData(0, 0, STRIP_W, STRIP_H);
  for (let i = 0; i < paper.data.length; i += 4) {
    const n = (rand() - 0.5) * 8;
    paper.data[i] += n;
    paper.data[i + 1] += n;
    paper.data[i + 2] += n - 1;
  }
  ctx.putImageData(paper, 0, 0);

  frames.forEach((f, idx) => {
    const x = STRIP_PAD;
    const y = STRIP_PAD + idx * (FRAME_H + STRIP_GAP);
    const developed = developFrame(f, opts.tone, makeCanvas, rand);
    // 반전 인화 방식의 검은 테두리
    ctx.fillStyle = "#111";
    ctx.fillRect(x - 3, y - 3, FRAME_W + 6, FRAME_H + 6);
    ctx.drawImage(developed as unknown as CanvasImageSource, x, y);

    if (!f.image) {
      ctx.save();
      ctx.fillStyle = "rgba(243, 239, 230, 0.35)";
      ctx.font = `bold 30px ${sans}`;
      ctx.textAlign = "center";
      ctx.fillText(`${f.month}월`, x + FRAME_W / 2, y + FRAME_H / 2 - 4);
      ctx.font = `16px ${sans}`;
      ctx.fillStyle = "rgba(243, 239, 230, 0.25)";
      ctx.fillText("아직 비어 있어요", x + FRAME_W / 2, y + FRAME_H / 2 + 24);
      ctx.restore();
    } else if (opts.dateStamp) {
      drawStamp(ctx, stampText(f, opts.year), x + FRAME_W - 12, y + FRAME_H - 14, mono);
    }
  });

  // 띠 아래 여백에 작은 글씨 (기계가 찍어 준 번호처럼)
  const first = frames[0].month;
  const last = frames[frames.length - 1].month;
  ctx.save();
  ctx.fillStyle = "rgba(40, 34, 30, 0.55)";
  ctx.font = `13px ${mono}`;
  ctx.textAlign = "center";
  ctx.fillText(`${opts.year} · ${first}—${last}`, STRIP_W / 2, STRIP_H - 18);
  ctx.restore();
  return c;
}

/** 스토리 크기(1080×1920) 이미지 한 장: 띠 3장 + 제목 */
export function renderPhotoboothStory(
  target: AnyCanvas,
  frames: BoothFrame[],
  opts: BoothOptions,
  makeCanvas: MakeCanvas
) {
  target.width = STORY_W;
  target.height = STORY_H;
  const ctx = ctx2d(target);
  const rand = rng(opts.seed ?? 12);
  const mono = opts.monoFamily ?? "'Courier New', Courier, monospace";
  const sans = opts.sansFamily ?? "sans-serif";

  // 바탕: 어두운 나무 책상 같은 따뜻한 검정 + 입자
  ctx.fillStyle = "#1c1917";
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  const bg = ctx.getImageData(0, 0, STORY_W, STORY_H);
  for (let i = 0; i < bg.data.length; i += 4) {
    const n = (rand() - 0.5) * 10;
    bg.data[i] += n;
    bg.data[i + 1] += n;
    bg.data[i + 2] += n;
  }
  ctx.putImageData(bg, 0, 0);

  // 제목
  ctx.save();
  ctx.fillStyle = "#f3efe6";
  ctx.textAlign = "left";
  ctx.font = `bold 120px ${mono}`;
  ctx.fillText(String(opts.year), 64, 230);
  ctx.font = `bold 34px ${sans}`;
  const title = opts.name.trim() ? `${opts.name.trim()}의 12칸` : "올해의 12칸";
  ctx.fillText(title, 70, 296);
  ctx.fillStyle = "rgba(243, 239, 230, 0.5)";
  ctx.font = `20px ${mono}`;
  ctx.textAlign = "right";
  const filled = frames.filter((f) => f.image).length;
  ctx.fillText(`${filled}/12 FRAMES`, STORY_W - 64, 290);
  ctx.restore();

  // 띠 3장
  const sorted = [...frames].sort((a, b) => a.month - b.month);
  const groups = [sorted.slice(0, 4), sorted.slice(4, 8), sorted.slice(8, 12)];
  const rotations = [-2.2, 1.1, -1.4];
  const offsetsY = [0, 34, 12];
  const gap = (STORY_W - STRIP_W * 3) / 4;
  const top = 360;

  groups.forEach((g, i) => {
    const strip = drawStrip(g, opts, makeCanvas, rand);
    const x = gap + i * (STRIP_W + gap);
    const y = top + offsetsY[i];
    ctx.save();
    ctx.translate(x + STRIP_W / 2, y + STRIP_H / 2);
    ctx.rotate((rotations[i] * Math.PI) / 180);
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(strip as unknown as CanvasImageSource, -STRIP_W / 2, -STRIP_H / 2);
    ctx.restore();
  });

  if (opts.siteHost) {
    ctx.save();
    ctx.fillStyle = "rgba(243, 239, 230, 0.4)";
    ctx.font = `18px ${mono}`;
    ctx.textAlign = "center";
    ctx.fillText(opts.siteHost, STORY_W / 2, STORY_H - 44);
    ctx.restore();
  }
}
