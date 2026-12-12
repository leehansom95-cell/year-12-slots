/**
 * 저장 이미지·영상(1080×1920) 스타일 모음.
 * 각 스타일의 draw(ctx, d, t)는 t(초)가 없으면 완성된 정지 이미지를,
 * t가 있으면 그 시점의 영상 장면을 그린다. duration(d)는 영상 길이.
 *
 * minimal  괄호 프레임. 사진이 가운데 크게 나왔다가 제 칸으로 들어간다.
 * calendar 달력 격자. 줄이 그어지고, 달이 차례로 위에서 아래로 채워진다.
 * editorial 잡지. 표지 사진이 한 장씩 넘어가고 목차가 한 줄씩 켜진다.
 * index    어두운 목록. 플레이리스트처럼 한 줄씩 재생되며 진행 선이 차오른다.
 */
import { EN_MONTHS } from "@/lib/minimal";
import {
  drawCoverRect,
  drawRecap,
  fit,
  recapDuration,
  recapProgressAt,
  RECAP_H,
  RECAP_W,
  type RecapCell,
  type RecapData,
} from "@/lib/recap-canvas";

export type RecapStyleId = "minimal" | "calendar" | "editorial" | "index";

const pad2 = (n: number) => String(n).padStart(2, "0");
const SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x: number) => {
  const v = clamp01(x);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const filledOf = (d: RecapData) => d.cells.filter((c) => c.image);

function byline(cell: RecapCell) {
  if (cell.title && cell.author) return `${cell.title} · ${cell.author}`;
  return cell.title ?? cell.author ?? "";
}

/* ───────── calendar ───────── */
const CAL = { lines: 0.9, start: 1.0, per: 0.42, reveal: 0.55, hold: 2.2 };

function calendarDuration(d: RecapData) {
  return CAL.start + Math.max(0, filledOf(d).length - 1) * CAL.per + CAL.reveal + CAL.hold;
}

export function drawCalendar(ctx: CanvasRenderingContext2D, d: RecapData, t?: number) {
  const f = d.fontFamily;
  const serif = d.serifFamily;
  const bg = "#F6F4EF";
  const ink = "#161513";
  const muted = "#8F8A80";
  const anim = t !== undefined;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);

  const L = 60;
  const R = RECAP_W - 60;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.font = `400 188px ${serif}`;
  ctx.fillText(String(d.year), L - 6, 268);

  ctx.textAlign = "right";
  ctx.font = `400 24px ${f}`;
  ctx.fillStyle = muted;
  ctx.fillText("a year in twelve", R, 196);
  ctx.fillStyle = ink;
  ctx.fillText(`${d.name}의 열두 달`, R, 232);

  // 채워진 달마다 언제 들어오는지 (0~1)
  const order = filledOf(d).map((c) => c.month);
  const reveal = (m: number) => {
    if (!anim) return 1;
    const i = order.indexOf(m);
    if (i < 0) return 0;
    return clamp01((t! - CAL.start - i * CAL.per) / CAL.reveal);
  };

  const top = 330;
  const colW = (R - L) / 3;
  const labelH = 44;
  const photoH = 306;
  const rowH = labelH + photoH;
  let placed = 0;
  for (let r = 0; r < 4; r++) {
    const y = top + r * rowH;
    // 줄이 왼쪽에서 오른쪽으로 그어짐 (줄마다 조금씩 늦게)
    const lineK = anim ? easeOut((t! - r * 0.12) / (CAL.lines - 0.36)) : 1;
    ctx.fillStyle = ink;
    ctx.fillRect(L, y, (R - L) * lineK, 2);
    const rowAlpha = anim ? clamp01((t! - r * 0.12 - 0.3) / 0.4) : 1;
    for (let c = 0; c < 3; c++) {
      const m = r * 3 + c + 1;
      const cell = d.cells[m - 1];
      const x = L + c * colW;
      const k = reveal(m);
      const on = cell.image && k > 0;
      if (cell.image && k >= 1) placed++;
      ctx.globalAlpha = rowAlpha;
      ctx.textAlign = "left";
      ctx.font = `500 20px ${f}`;
      ctx.fillStyle = on ? ink : muted;
      ctx.fillText(`${pad2(m)}  ${SHORT[m - 1].toUpperCase()}`, x + (c === 0 ? 0 : 12), y + 31);
      const px = x + (c === 0 ? 0 : 1);
      const pw = colW - (c === 0 ? 1 : c === 2 ? 1 : 2);
      const py = y + labelH;
      ctx.fillStyle = "#ECE9E2";
      ctx.fillRect(px, py, pw, photoH);
      if (!cell.image) {
        ctx.fillStyle = "#B9B3A8";
        ctx.textAlign = "center";
        ctx.font = `italic 400 40px ${serif}`;
        ctx.fillText(EN_MONTHS[m - 1], px + pw / 2, py + photoH / 2 + 12);
      }
      ctx.globalAlpha = 1;
      if (on) {
        // 위에서 아래로 내려오며 채워짐 (달력 한 장을 넘겨 붙이듯)
        const h = photoH * easeInOut(k);
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, pw, h);
        ctx.clip();
        drawCoverRect(ctx, cell, px, py, pw, photoH);
        ctx.restore();
        if (k < 1) {
          ctx.fillStyle = ink;
          ctx.fillRect(px, py + h - 2, pw, 2);
        }
        if (cell.author) {
          ctx.globalAlpha = clamp01(k * 2 - 1);
          ctx.textAlign = "right";
          ctx.font = `400 19px ${f}`;
          ctx.fillStyle = muted;
          ctx.fillText(fit(ctx, cell.author, colW - 110), x + colW - (c === 2 ? 0 : 12), y + 31);
          ctx.globalAlpha = 1;
        }
      }
    }
  }
  const bottom = top + rowH * 4;
  const lineK = anim ? easeOut((t! - 0.48) / (CAL.lines - 0.36)) : 1;
  ctx.fillStyle = ink;
  ctx.fillRect(L, bottom + 18, (R - L) * lineK, 2);

  ctx.font = `400 22px ${f}`;
  ctx.fillStyle = muted;
  ctx.textAlign = "left";
  ctx.fillText(d.host, L, bottom + 62);
  ctx.textAlign = "right";
  ctx.fillStyle = ink;
  ctx.fillText(`${anim ? placed : order.length} / 12`, R, bottom + 62);
}

/* ───────── editorial ───────── */
const ED = { start: 0.5, per: 1.1, turn: 0.5, hold: 2.0 };

function editorialDuration(d: RecapData) {
  return ED.start + filledOf(d).length * ED.per + ED.hold;
}

export function drawEditorial(ctx: CanvasRenderingContext2D, d: RecapData, t?: number) {
  const f = d.fontFamily;
  const serif = d.serifFamily;
  const bg = "#EDEAE3";
  const ink = "#141311";
  const muted = "#8A857B";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);
  const L = 60;
  const R = RECAP_W - 60;
  const filled = filledOf(d);
  const anim = t !== undefined;

  // 지금 표지에 있는 사진 번호와 넘기는 중인 정도
  let page = filled.length - 1;
  let turnK = 1;
  if (anim) {
    const s = (t! - ED.start) / ED.per;
    page = Math.min(filled.length - 1, Math.floor(s));
    turnK = page < 0 ? 0 : s >= filled.length ? 1 : clamp01(((s - page) * ED.per) / ED.turn);
  }
  const shownCount = page + 1; // 목차에 켜진 달 수

  ctx.textBaseline = "alphabetic";
  ctx.font = `400 22px ${f}`;
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.fillText(`Vol. ${d.year}`, L, 96);
  ctx.textAlign = "center";
  ctx.fillText(`${d.name}의 열두 달`, RECAP_W / 2, 96);
  ctx.textAlign = "right";
  ctx.fillText(`No. ${pad2(Math.max(0, shownCount))}/12`, R, 96);

  ctx.textAlign = "left";
  const word = "Twelve";
  let size = 300;
  ctx.font = `400 ${size}px ${serif}`;
  size = size * ((R - L) / ctx.measureText(word).width);
  ctx.font = `400 ${size}px ${serif}`;
  ctx.fillText(word, L, 132 + size * 0.74);
  const mastBottom = 132 + size * 0.74 + 26;
  ctx.fillRect(L, mastBottom, R - L, 2);

  // 표지: 이전 장 위로 새 장이 오른쪽에서 넘어와 덮음
  const heroY = mastBottom + 30;
  const heroH = 680;
  const heroW = R - L;
  ctx.fillStyle = "#E2DED5";
  ctx.fillRect(L, heroY, heroW, heroH);
  if (page >= 0) {
    const cur = filled[page];
    const prev = page > 0 ? filled[page - 1] : null;
    if (prev && turnK < 1) drawCoverRect(ctx, prev, L, heroY, heroW, heroH);
    const k = easeInOut(turnK);
    const edge = R - heroW * k;
    ctx.save();
    ctx.beginPath();
    ctx.rect(edge, heroY, R - edge, heroH);
    ctx.clip();
    drawCoverRect(ctx, cur, L, heroY, heroW, heroH);
    ctx.restore();
    if (turnK < 1 && edge > L) {
      // 넘기는 종이의 가장자리 그림자
      const g = ctx.createLinearGradient(edge - 40, 0, edge, 0);
      g.addColorStop(0, "rgba(20,19,17,0)");
      g.addColorStop(1, "rgba(20,19,17,0.22)");
      ctx.fillStyle = g;
      ctx.fillRect(Math.max(L, edge - 40), heroY, Math.min(40, edge - L), heroH);
    }
    const capCell = turnK < 0.5 && prev ? prev : cur;
    ctx.globalAlpha = turnK < 0.5 && prev ? 1 - turnK * 2 : prev ? (turnK - 0.5) * 2 : turnK;
    ctx.textAlign = "left";
    ctx.font = `italic 400 40px ${serif}`;
    ctx.fillStyle = ink;
    const head = `${EN_MONTHS[capCell.month - 1]}, `;
    ctx.fillText(head.trim(), L, heroY + heroH + 52);
    const w = ctx.measureText(head).width;
    ctx.font = `400 24px ${f}`;
    ctx.fillStyle = muted;
    ctx.fillText(fit(ctx, byline(capCell), R - L - w), L + w, heroY + heroH + 50);
    ctx.globalAlpha = 1;
  }

  // 목차
  const tocTop = heroY + heroH + 96;
  ctx.fillStyle = ink;
  ctx.fillRect(L, tocTop - 2, R - L, 1);
  const colGap = 40;
  const colW = (R - L - colGap) / 2;
  const rowH = (RECAP_H - 120 - tocTop) / 6;
  const thumb = Math.min(rowH - 22, 80);
  const shownMonths = new Set(filled.slice(0, Math.max(0, shownCount)).map((c) => c.month));
  const currentMonth = anim && page >= 0 && t! < ED.start + filled.length * ED.per ? filled[page].month : -1;
  for (let i = 0; i < 12; i++) {
    const cell = d.cells[i];
    const lit = !!cell.image && shownMonths.has(i + 1);
    const isCur = currentMonth === i + 1;
    const col = Math.floor(i / 6);
    const row = i % 6;
    const x = L + col * (colW + colGap);
    const y = tocTop + row * rowH;
    const cy = y + rowH / 2;
    ctx.textAlign = "left";
    ctx.font = `400 22px ${f}`;
    ctx.fillStyle = lit ? ink : muted;
    ctx.fillText(pad2(i + 1), x, cy + 8);
    ctx.font = `${lit ? "italic " : ""}400 36px ${serif}`;
    ctx.fillText(EN_MONTHS[i], x + 44, cy + 6);
    if (lit) {
      drawCoverRect(ctx, cell, x + colW - thumb, cy - thumb / 2, thumb, thumb);
      const tt = byline(cell);
      if (tt) {
        ctx.font = `400 19px ${f}`;
        ctx.fillStyle = muted;
        ctx.fillText(fit(ctx, tt, colW - thumb - 64), x + 44, cy + 34);
      }
    } else {
      ctx.strokeStyle = "rgba(20,19,17,0.18)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + colW - thumb + 0.5, cy - thumb / 2 + 0.5, thumb - 1, thumb - 1);
    }
    // 지금 표지인 달은 밑줄이 진하게 그어짐
    ctx.fillStyle = "rgba(20,19,17,0.12)";
    ctx.fillRect(x, y + rowH - 1, colW, 1);
    if (isCur) {
      ctx.fillStyle = ink;
      ctx.fillRect(x, y + rowH - 2, colW * easeOut(turnK), 2);
    }
  }

  ctx.textAlign = "center";
  ctx.font = `400 21px ${f}`;
  ctx.fillStyle = muted;
  ctx.fillText(d.host, RECAP_W / 2, RECAP_H - 60);
}

/* ───────── index ───────── */
const IX = { start: 0.6, per: 0.7, hold: 2.2 };

function indexDuration(d: RecapData) {
  return IX.start + filledOf(d).length * IX.per + IX.hold;
}

function drawPlayMark(ctx: CanvasRenderingContext2D, x: number, cy: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, cy - 9);
  ctx.lineTo(x + 14, cy);
  ctx.lineTo(x, cy + 9);
  ctx.closePath();
  ctx.fill();
}

export function drawIndex(ctx: CanvasRenderingContext2D, d: RecapData, t?: number) {
  const f = d.fontFamily;
  const serif = d.serifFamily;
  const bg = "#1A1917";
  const fg = "#EEE9DF";
  const muted = "#7F7A71";
  const anim = t !== undefined;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RECAP_W, RECAP_H);
  const L = 60;
  const R = RECAP_W - 60;

  const order = filledOf(d).map((c) => c.month);
  // 줄마다 재생 상태: -1 아직, 0~1 재생 중, 1 끝남
  const state = (m: number) => {
    if (!anim) return 1;
    const i = order.indexOf(m);
    if (i < 0) return -1;
    const s = (t! - IX.start - i * IX.per) / IX.per;
    return s < 0 ? -1 : Math.min(1, s);
  };
  const playing = anim
    ? order.find((m) => {
        const s = state(m);
        return s >= 0 && s < 1;
      })
    : undefined;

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
    const m = i + 1;
    const s = cell.image ? state(m) : -1;
    const y = top + i * rowH;
    const cy = y + rowH / 2;
    const isPlaying = playing === m;

    ctx.fillStyle = "rgba(238,233,223,0.14)";
    ctx.fillRect(L, y, R - L, 1);

    if (isPlaying) {
      drawPlayMark(ctx, L + 2, cy, fg);
    } else {
      ctx.textAlign = "left";
      ctx.font = `400 20px ${f}`;
      ctx.fillStyle = muted;
      ctx.fillText(pad2(m), L, cy + 7);
    }

    // 차례가 오기 전에는 빈 달과 같은 회색
    const lit = !!cell.image && s >= 0;
    ctx.textAlign = "left";
    ctx.font = `${lit ? "italic " : ""}400 48px ${serif}`;
    ctx.fillStyle = lit ? fg : muted;
    ctx.fillText(EN_MONTHS[i], L + 60, cy + 15);

    const tx = R - thumb;
    if (lit) {
      const a = isPlaying ? easeOut(s / 0.35) : 1;
      ctx.globalAlpha = a;
      const tw = thumb * (isPlaying ? 0.86 + 0.14 * a : 1);
      drawCoverRect(ctx, cell, tx + (thumb - tw) / 2, cy - tw / 2, tw, tw);
      const tt = byline(cell);
      if (tt) {
        ctx.textAlign = "right";
        ctx.font = `400 21px ${f}`;
        ctx.fillStyle = isPlaying ? fg : muted;
        ctx.fillText(fit(ctx, tt, 300), tx - 24, cy + 8);
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = "rgba(238,233,223,0.18)";
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, cy - thumb / 2 + 0.5, thumb - 1, thumb - 1);
    }

    // 재생 중인 줄 아래로 진행 선이 차오름
    if (isPlaying) {
      ctx.fillStyle = fg;
      ctx.fillRect(L, y + rowH - 2, (R - L) * s, 2);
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
  ctx.fillText(playing ? `now playing · ${EN_MONTHS[playing - 1]}` : d.host, R, 1818);
}

export interface RecapStyle {
  id: RecapStyleId;
  label: string;
  /** 영상에서 어떻게 움직이는지 한 줄 */
  motion: string;
  draw: (ctx: CanvasRenderingContext2D, d: RecapData, t?: number) => void;
  duration: (d: RecapData) => number;
}

export const RECAP_STYLES: RecapStyle[] = [
  {
    id: "minimal",
    label: "괄호",
    motion: "사진이 가운데 크게 나왔다가 제 칸으로 줄어들며 들어가요",
    draw: (ctx, d, t) => drawRecap(ctx, d, t === undefined ? undefined : recapProgressAt(t, d.cells)),
    duration: (d) => recapDuration(filledOf(d).length),
  },
  {
    id: "calendar",
    label: "달력",
    motion: "줄이 그어진 뒤 달마다 칸이 위에서 아래로 채워지고 숫자가 올라가요",
    draw: drawCalendar,
    duration: calendarDuration,
  },
  {
    id: "editorial",
    label: "매거진",
    motion: "표지 사진이 한 장씩 책장처럼 넘어가고 목차가 한 줄씩 켜져요",
    draw: drawEditorial,
    duration: editorialDuration,
  },
  {
    id: "index",
    label: "목록",
    motion: "플레이리스트처럼 한 줄씩 재생되며 진행 선이 차오르고 사진이 켜져요",
    draw: drawIndex,
    duration: indexDuration,
  },
];
