/** 미니멀 시안에서 쓰는 영문 달 이름 (레퍼런스처럼 소문자) */
export const EN_MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
] as const;

/** 미니멀 시안 색 (캔버스용) */
export const MIN_COLORS = {
  bone: "#EFEBE2",
  boneDeep: "#E4DFD3",
  ink: "#1B1A18",
  muted: "#8B867D",
};

/** 캔버스에 쓸 글꼴: next/font가 등록한 Instrument Sans 이름 + 한글은 기기 기본 글꼴 */
export function getUiFontFamily(): string {
  const fromVar = getComputedStyle(document.documentElement).getPropertyValue("--font-ui").trim();
  return `${fromVar ? fromVar + ", " : ""}-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
}

/** 세리프(Instrument Serif) + 한글은 기기 기본 명조/고딕 */
export function getSerifFontFamily(): string {
  const fromVar = getComputedStyle(document.documentElement).getPropertyValue("--font-serif").trim();
  return `${fromVar ? fromVar + ", " : ""}"Apple SD Gothic Neo", "Noto Sans KR", serif`;
}
