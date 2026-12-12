/**
 * 미니멀 시안의 저장 이미지·영상 (1080×1920, 인스타 스토리·릴스 크기)
 *
 * 레퍼런스: bone 바탕, 작은 글씨, "(12)" 같은 괄호 표기, 사진을 감싸는 큰 괄호.
 * 같은 그림 함수로 정지 이미지(모든 칸이 제자리)와 영상(사진이 가운데서 크게 나타났다가
 * 제 칸으로 줄어들며 들어감)을 둘 다 그린다.
 */
import { EN_MONTHS, MIN_COLORS } from "@/lib/minimal";

export const RECAP_W = 1080;
export const RECAP_H = 1920;

export interface RecapCell {
  month: number; // 1~12
  image: CanvasImageSource | null;
  imageWidth: number;
  imageHeight: number;
  posX: number; // 0~100 (앨범에서 맞춘 위치)
  posY: number;
  title: string | null;
  author: string | null;
}

export interface RecapData {
  year: number;
  name: string;
  host: string;
  cells: RecapCell[]; // 12개, 달 순서
  fontFamily: string;
  serifFamily: string;
}

const PAD_X = 120; // 괄호 안쪽 사진 영역 시작
const GAP_X = 12;
const GAP_Y = 14;
const CAPTION_H = 50;
const GRID_TOP = 392;
const CELL = (RECAP_W - PAD_X * 2 - GAP_X * 2) / 3; // 272
const ROW_H = CELL + CAPTION_H;
const GRID_BOTTOM = GRID_TOP + ROW_H * 4 + GAP_Y * 3;

export function cellRect(month: number) {
  const i = month - 1;
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x: PAD_X + col * (CELL + GAP_X), y: GRID_TOP + row * (ROW_H + GAP_Y), size: CELL };
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/** 직사각형 칸에 object-fit: cover + 위치 반영 */
export function drawCoverRect(ctx: CanvasRenderingContext2D, cell: RecapCell, x: number, y: number, w: number, h: number) {
  if (!cell.image) return;
  const scale = Math.max(w / cell.imageWidth, h / cell.imageHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (cell.imageWidth - sw) * (cell.posX / 100);
  const sy = (cell.imageHeight - sh) * (cell.posY / 100);
  ctx.drawImage(cell.image, sx, sy, sw, sh, x, y, w, h);
}

/** object-fit: cover + 위치 반영해서 정사각형으로 그리기 */
export function drawCover(ctx: CanvasRenderingContext2D, cell: RecapCell, x: number, y: number, size: number) {
  if (!cell.image) return;
  const crop = Math.min(cell.imageWidth, cell.imageHeight);
  const sx = (cell.imageWidth - crop) * (cell.posX / 100);
  const sy = (cell.imageHeight - crop) * (cell.posY / 100);
  ctx.drawImage(cell.image, sx, sy, crop, crop, x, y, size, size);
}

export function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}

function drawParen(ctx: CanvasRenderingContext2D, side: "left" | "right") {
  const top = GRID_TOP - 8;
  const bottom = GRID_BOTTOM - CAPTION_H + 18;
  const h = bottom - top;
  const outer = side === "left" ? 66 : RECAP_W - 66; // 곡선이 가장 바깥으로 나오는 x
  const tip = side === "left" ? 92 : RECAP_W - 92; // 위아래 끝의 x
  ctx.beginPath();
  ctx.moveTo(tip, top);
  ctx.bezierCurveTo(outer, top + h * 0.2, outer, top + h * 0.8, tip, bottom);
  ctx.strokeStyle = MIN_COLORS.ink;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.stroke();
}

/**
 * progress: 달마다 0~1 (1 = 제자리), -1 = 아직 안 나옴. 없으면 모두 제자리(정지 이미지).
 */
export function drawRecap(ctx: CanvasRenderingContext2D, data: RecapData, progress?: number[]) {
  const f = data.fontFamily;
  const filled = data.cells.filter((c) => c.image).length;

  ctx.fillStyle = MIN_COLORS.bone;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);

  // 맨 위 작은 줄
  ctx.fillStyle = MIN_COLORS.muted;
  ctx.font = `400 26px ${f}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText("올해의 12칸", 72, 118);
  ctx.textAlign = "right";
  ctx.fillText(`${filled} / 12`, RECAP_W - 72, 118);

  // (2026)
  ctx.fillStyle = MIN_COLORS.ink;
  ctx.textAlign = "center";
  ctx.font = `400 34px ${f}`;
  ctx.fillText(`(${data.year})`, RECAP_W / 2, 336);

  drawParen(ctx, "left");
  drawParen(ctx, "right");

  // 칸 바탕과 글씨 (사진은 아래에서 따로)
  const moving: { cell: RecapCell; t: number }[] = [];
  for (const cell of data.cells) {
    const { x, y, size } = cellRect(cell.month);
    const p = progress ? progress[cell.month - 1] : 1;
    const placed = cell.image && p >= 1;

    if (!cell.image || p < 1) {
      ctx.fillStyle = "rgba(27, 26, 24, 0.045)";
      ctx.fillRect(x, y, size, size);
      if (!cell.image) {
        ctx.fillStyle = MIN_COLORS.muted;
        ctx.font = `400 28px ${f}`;
        ctx.textAlign = "center";
        ctx.fillText("+", x + size / 2, y + size / 2 + 10);
      }
    }
    if (placed) drawCover(ctx, cell, x, y, size);
    if (cell.image && p >= 0 && p < 1) moving.push({ cell, t: p });

    // 캡션: 왼쪽 영문 달(늘 보임), 오른쪽 제목(사진이 들어오면 나타남)
    ctx.textAlign = "left";
    ctx.font = `400 21px ${f}`;
    ctx.fillStyle = placed ? MIN_COLORS.ink : MIN_COLORS.muted;
    const monthText = EN_MONTHS[cell.month - 1];
    ctx.fillText(monthText, x, y + size + 28);
    ctx.globalAlpha = !cell.image ? 0 : p >= 1 ? 1 : Math.max(0, (p - 0.7) / 0.3);
    if (cell.image && (cell.title || cell.author)) {
      const used = ctx.measureText(monthText).width + 12;
      ctx.textAlign = "right";
      ctx.fillStyle = MIN_COLORS.muted;
      ctx.font = `400 20px ${f}`;
      const right = cell.author ? `${cell.title ?? ""}${cell.title ? " · " : ""}by ${cell.author}` : cell.title ?? "";
      ctx.fillText(fit(ctx, right, size - used), x + size, y + size + 28);
    }
    ctx.globalAlpha = 1;
  }

  // 이름
  ctx.fillStyle = MIN_COLORS.ink;
  ctx.textAlign = "center";
  ctx.font = `400 38px ${f}`;
  ctx.fillText(`${data.name}의 열두 달`, RECAP_W / 2, 1806);
  ctx.fillStyle = MIN_COLORS.muted;
  ctx.font = `400 22px ${f}`;
  ctx.fillText(data.host, RECAP_W / 2, 1862);

  // 움직이는 사진: 가운데서 크게 → 제 칸으로
  for (const { cell, t } of moving) {
    const end = cellRect(cell.month);
    const big = 780;
    const sx = (RECAP_W - big) / 2;
    const sy = (RECAP_H - big) / 2 - 40;
    // 앞 25%는 크게 머무르고, 나머지 동안 줄어들며 이동
    const k = t < 0.25 ? 0 : easeOutCubic((t - 0.25) / 0.75);
    const size = big + (end.size - big) * k;
    const x = sx + (end.x - sx) * k;
    const y = sy + (end.y - sy) * k;
    ctx.save();
    ctx.shadowColor = "rgba(27, 26, 24, 0.18)";
    ctx.shadowBlur = 30 * (1 - k);
    ctx.shadowOffsetY = 10 * (1 - k);
    ctx.fillStyle = MIN_COLORS.bone;
    ctx.fillRect(x, y, size, size);
    ctx.restore();
    drawCover(ctx, cell, x, y, size);
  }
}

/** 영상 시간표: 채워진 칸만 차례로, 한 장에 PER초 */
export const RECAP_TIMING = { lead: 0.6, per: 0.8, hold: 2.6 };

export function recapDuration(filledCount: number) {
  return RECAP_TIMING.lead + filledCount * RECAP_TIMING.per + RECAP_TIMING.hold;
}

export function recapProgressAt(timeSec: number, cells: RecapCell[]): number[] {
  const order = cells.filter((c) => c.image).map((c) => c.month);
  const progress = Array(12).fill(1) as number[];
  order.forEach((m, i) => {
    const start = RECAP_TIMING.lead + i * RECAP_TIMING.per;
    const t = (timeSec - start) / RECAP_TIMING.per;
    progress[m - 1] = t < 0 ? -1 : Math.min(1, t);
  });
  return progress;
}

/* ───────── 브라우저에서 앨범 데이터로 RecapData 만들기 ───────── */

interface SlotLike {
  month: number;
  status: string;
  image_path: string | null;
  image_pos_x?: number | null;
  image_pos_y?: number | null;
  title?: string | null;
  author_name?: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function buildRecapData(
  album: { owner_name: string; year: number },
  slots: SlotLike[],
  fontFamily: string,
  host: string,
  serifFamily = fontFamily,
): Promise<RecapData> {
  const byMonth = new Map(slots.filter((s) => s.status === "filled" && s.image_path).map((s) => [s.month, s]));
  const cells = await Promise.all(
    Array.from({ length: 12 }, async (_, i): Promise<RecapCell> => {
      const month = i + 1;
      const slot = byMonth.get(month);
      const img = slot?.image_path ? await loadImage(slot.image_path) : null;
      return {
        month,
        image: img,
        imageWidth: img?.naturalWidth ?? 0,
        imageHeight: img?.naturalHeight ?? 0,
        posX: slot?.image_pos_x ?? 50,
        posY: slot?.image_pos_y ?? 50,
        title: slot?.title ?? null,
        author: slot?.author_name ?? null,
      };
    }),
  );

  if ("fonts" in document) {
    const sample = [`${album.owner_name}의 열두 달`, "올해의 12칸 / +()·…by", host, ...EN_MONTHS, ...cells.map((c) => `${c.title ?? ""}${c.author ?? ""}`), "0123456789"].join("");
    try {
      await Promise.all([
        document.fonts.load(`400 34px ${fontFamily}`, sample),
        document.fonts.load(`500 34px ${fontFamily}`, sample),
        document.fonts.load(`400 34px ${serifFamily}`, sample + "TWELVEVol.No"),
        document.fonts.load(`italic 400 34px ${serifFamily}`, sample),
      ]);
      await document.fonts.ready;
    } catch {
      // 글꼴을 못 받아도 기본 글꼴로 그린다
    }
  }

  return { year: album.year, name: album.owner_name, host, cells, fontFamily, serifFamily };
}
