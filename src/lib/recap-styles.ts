/**
 * 저장 이미지(1080×1920) 스타일 모음.
 * minimal: 괄호 프레임 (recap-canvas.ts의 drawRecap)
 * calendar: 달력·갤러리 격자 (칸 사이 여백 없이, 위에 작은 달 표시)
 * editorial: 잡지 표지 + 목차 (가장 최근 달이 표지 사진)
 * index: 어두운 바탕의 목록 (플레이리스트·아카이브 목록처럼)
 */
import { EN_MONTHS } from "@/lib/minimal";
import { drawCoverRect, drawRecap, fit, RECAP_H, RECAP_W, type RecapCell, type RecapData } from "@/lib/recap-canvas";

export type RecapStyleId = "minimal" | "calendar" | "editorial" | "index";

const pad2 = (n: number) => String(n).padStart(2, "0");
const SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function byline(cell: RecapCell) {
  if (cell.title && cell.author) return `${cell.title} · ${cell.author}`;
  return cell.title ?? cell.author ?? "";
}

/* ───────── calendar: 갤러리·달력 격자 ───────── */
export function drawCalendar(ctx: CanvasRenderingContext2D, d: RecapData) {
  const f = d.fontFamily;
  const serif = d.serifFamily;
  const bg = "#F6F4EF";
  const ink = "#161513";
  const muted = "#8F8A80";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);

  const L = 60;
  const R = RECAP_W - 60;
  ctx.textBaseline = "alphabetic";

  // 큰 연도
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.font = `400 188px ${serif}`;
  ctx.fillText(String(d.year), L - 6, 268);

  // 오른쪽 작은 두 줄
  ctx.textAlign = "right";
  ctx.font = `400 24px ${f}`;
  ctx.fillStyle = muted;
  ctx.fillText("a year in twelve", R, 196);
  ctx.fillStyle = ink;
  ctx.fillText(`${d.name}의 열두 달`, R, 232);

  // 격자: 3열 × 4줄, 칸마다 위에 라벨 줄(달력의 요일 줄처럼), 사이 여백 없음
  const top = 330;
  const colW = (R - L) / 3;
  const labelH = 44;
  const photoH = 306;
  const rowH = labelH + photoH;
  for (let r = 0; r < 4; r++) {
    const y = top + r * rowH;
    ctx.fillStyle = ink;
    ctx.fillRect(L, y, R - L, 2);
    for (let c = 0; c < 3; c++) {
      const m = r * 3 + c + 1;
      const cell = d.cells[m - 1];
      const x = L + c * colW;
      // 라벨
      ctx.textAlign = "left";
      ctx.font = `500 20px ${f}`;
      ctx.fillStyle = cell.image ? ink : muted;
      ctx.fillText(`${pad2(m)}  ${SHORT[m - 1].toUpperCase()}`, x + (c === 0 ? 0 : 12), y + 31);
      if (cell.author) {
        ctx.textAlign = "right";
        ctx.font = `400 19px ${f}`;
        ctx.fillStyle = muted;
        ctx.fillText(fit(ctx, cell.author, colW - 110), x + colW - (c === 2 ? 0 : 12), y + 31);
      }
      // 사진 (칸 사이는 1px 선만)
      const px = x + (c === 0 ? 0 : 1);
      const pw = colW - (c === 0 ? 1 : c === 2 ? 1 : 2);
      const py = y + labelH;
      if (cell.image) {
        drawCoverRect(ctx, cell, px, py, pw, photoH);
      } else {
        ctx.fillStyle = "#ECE9E2";
        ctx.fillRect(px, py, pw, photoH);
        ctx.fillStyle = "#B9B3A8";
        ctx.textAlign = "center";
        ctx.font = `italic 400 40px ${serif}`;
        ctx.fillText(EN_MONTHS[m - 1], px + pw / 2, py + photoH / 2 + 12);
      }
    }
  }
  const bottom = top + rowH * 4;
  ctx.fillStyle = ink;
  ctx.fillRect(L, bottom + 18, R - L, 2);

  const filled = d.cells.filter((c) => c.image).length;
  ctx.font = `400 22px ${f}`;
  ctx.fillStyle = muted;
  ctx.textAlign = "left";
  ctx.fillText(d.host, L, bottom + 62);
  ctx.textAlign = "right";
  ctx.fillStyle = ink;
  ctx.fillText(`${filled} / 12`, R, bottom + 62);
}

/* ───────── editorial: 잡지 표지 + 목차 ───────── */
export function drawEditorial(ctx: CanvasRenderingContext2D, d: RecapData) {
  const f = d.fontFamily;
  const serif = d.serifFamily;
  const bg = "#EDEAE3";
  const ink = "#141311";
  const muted = "#8A857B";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);
  const L = 60;
  const R = RECAP_W - 60;
  const filled = d.cells.filter((c) => c.image);

  // 위 작은 줄
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 22px ${f}`;
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.fillText(`Vol. ${d.year}`, L, 96);
  ctx.textAlign = "center";
  ctx.fillText(`${d.name}의 열두 달`, RECAP_W / 2, 96);
  ctx.textAlign = "right";
  ctx.fillText(`No. ${pad2(filled.length)}/12`, R, 96);

  // 제호: 폭에 꽉 차게
  ctx.textAlign = "left";
  const word = "Twelve";
  let size = 300;
  ctx.font = `400 ${size}px ${serif}`;
  size = size * ((R - L) / ctx.measureText(word).width);
  ctx.font = `400 ${size}px ${serif}`;
  ctx.fillText(word, L, 132 + size * 0.74);
  const mastBottom = 132 + size * 0.74 + 26;
  ctx.fillRect(L, mastBottom, R - L, 2);

  // 표지 사진: 가장 최근에 채운 달
  const hero = filled[filled.length - 1];
  const heroY = mastBottom + 30;
  const heroH = 680;
  if (hero) {
    drawCoverRect(ctx, hero, L, heroY, R - L, heroH);
    ctx.textAlign = "left";
    ctx.font = `italic 400 40px ${serif}`;
    ctx.fillStyle = ink;
    ctx.fillText(`${EN_MONTHS[hero.month - 1]},`, L, heroY + heroH + 52);
    const w = ctx.measureText(`${EN_MONTHS[hero.month - 1]}, `).width;
    ctx.font = `400 24px ${f}`;
    ctx.fillStyle = muted;
    ctx.fillText(fit(ctx, byline(hero), R - L - w), L + w, heroY + heroH + 50);
  }

  // 목차: 2단 × 6줄
  const tocTop = heroY + heroH + 96;
  ctx.fillStyle = ink;
  ctx.fillRect(L, tocTop - 2, R - L, 1);
  const colGap = 40;
  const colW = (R - L - colGap) / 2;
  const rowH = (RECAP_H - 120 - tocTop) / 6;
  const thumb = Math.min(rowH - 22, 80);
  for (let i = 0; i < 12; i++) {
    const cell = d.cells[i];
    const col = Math.floor(i / 6);
    const row = i % 6;
    const x = L + col * (colW + colGap);
    const y = tocTop + row * rowH;
    const cy = y + rowH / 2;
    ctx.textAlign = "left";
    ctx.font = `400 22px ${f}`;
    ctx.fillStyle = cell.image ? ink : muted;
    ctx.fillText(pad2(i + 1), x, cy + 8);
    ctx.font = `${cell.image ? "italic " : ""}400 36px ${serif}`;
    ctx.fillText(EN_MONTHS[i], x + 44, cy + 6);
    if (cell.image) {
      drawCoverRect(ctx, cell, x + colW - thumb, cy - thumb / 2, thumb, thumb);
      const t = byline(cell);
      if (t) {
        // 제목은 달 이름 아래 작은 줄
        ctx.font = `400 19px ${f}`;
        ctx.fillStyle = muted;
        ctx.textAlign = "left";
        ctx.fillText(fit(ctx, t, colW - thumb - 64), x + 44, cy + 34);
      }
    } else {
      ctx.strokeStyle = "rgba(20,19,17,0.18)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + colW - thumb + 0.5, cy - thumb / 2 + 0.5, thumb - 1, thumb - 1);
    }
    ctx.fillStyle = "rgba(20,19,17,0.12)";
    ctx.fillRect(x, y + rowH - 1, colW, 1);
  }

  ctx.textAlign = "center";
  ctx.font = `400 21px ${f}`;
  ctx.fillStyle = muted;
  ctx.fillText(d.host, RECAP_W / 2, RECAP_H - 60);
}

/* ───────── index: 어두운 바탕 목록 ───────── */
export function drawIndex(ctx: CanvasRenderingContext2D, d: RecapData) {
  const f = d.fontFamily;
  const serif = d.serifFamily;
  const bg = "#1A1917";
  const fg = "#EEE9DF";
  const muted = "#7F7A71";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);
  const L = 60;
  const R = RECAP_W - 60;

  ctx.textBaseline = "alphabetic";
  ctx.font = `400 22px ${f}`;
  ctx.fillStyle = muted;
  ctx.textAlign = "left";
  ctx.fillText("올해의 12칸", L, 100);
  ctx.textAlign = "right";
  ctx.fillText(`(${d.year})`, R, 100);

  ctx.textAlign = "left";
  ctx.fillStyle = fg;
  ctx.font = `italic 400 76px ${serif}`;
  ctx.fillText("the year, in twelve", L - 2, 196);

  const top = 250;
  const bottom = 1740;
  const rowH = (bottom - top) / 12;
  const thumb = rowH - 22;
  for (let i = 0; i < 12; i++) {
    const cell = d.cells[i];
    const y = top + i * rowH;
    const cy = y + rowH / 2;
    ctx.fillStyle = "rgba(238,233,223,0.14)";
    ctx.fillRect(L, y, R - L, 1);

    ctx.textAlign = "left";
    ctx.font = `400 20px ${f}`;
    ctx.fillStyle = muted;
    ctx.fillText(pad2(i + 1), L, cy + 7);

    ctx.font = `${cell.image ? "italic " : ""}400 48px ${serif}`;
    ctx.fillStyle = cell.image ? fg : muted;
    ctx.fillText(EN_MONTHS[i], L + 60, cy + 15);

    const tx = R - thumb;
    if (cell.image) {
      drawCoverRect(ctx, cell, tx, cy - thumb / 2, thumb, thumb);
      const t = byline(cell);
      if (t) {
        ctx.textAlign = "right";
        ctx.font = `400 21px ${f}`;
        ctx.fillStyle = muted;
        ctx.fillText(fit(ctx, t, 300), tx - 24, cy + 8);
      }
    } else {
      ctx.strokeStyle = "rgba(238,233,223,0.18)";
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, cy - thumb / 2 + 0.5, thumb - 1, thumb - 1);
    }
  }
  ctx.fillStyle = "rgba(238,233,223,0.14)";
  ctx.fillRect(L, bottom, R - L, 1);

  ctx.textAlign = "left";
  ctx.font = `400 34px ${f}`;
  ctx.fillStyle = fg;
  ctx.fillText(`${d.name}의 열두 달`, L, 1820);
  ctx.textAlign = "right";
  ctx.font = `400 21px ${f}`;
  ctx.fillStyle = muted;
  ctx.fillText(d.host, R, 1818);
}

export const RECAP_STYLES: { id: RecapStyleId; label: string; draw: (ctx: CanvasRenderingContext2D, d: RecapData) => void }[] = [
  { id: "minimal", label: "괄호", draw: (ctx, d) => drawRecap(ctx, d) },
  { id: "calendar", label: "달력", draw: drawCalendar },
  { id: "editorial", label: "매거진", draw: drawEditorial },
  { id: "index", label: "목록", draw: drawIndex },
];
