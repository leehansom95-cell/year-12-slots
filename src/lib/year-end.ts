/** 한국 시간 기준으로 올해가 며칠 남았는지 (12월 31일이면 0). */
export function daysLeftInYearKST(now: Date = new Date()): { year: number; days: number } {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const today = Date.UTC(year, kst.getUTCMonth(), kst.getUTCDate());
  const lastDay = Date.UTC(year, 11, 31);
  return { year, days: Math.round((lastDay - today) / 86_400_000) };
}

/** 12월에만 보여 줄 연말 카운트다운 문구. 해당 연도 앨범이 아니거나 12월이 아니면 null. */
export function yearEndCountdownLabel(albumYear: number, now: Date = new Date()): string | null {
  const { year, days } = daysLeftInYearKST(now);
  if (albumYear !== year || days > 30) return null;
  return days === 0 ? "올해 마지막 날!" : `올해 끝나기까지 D-${days}`;
}

const AUTHOR_KEY = "y12_author_name";

export function getSavedAuthorName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(AUTHOR_KEY) ?? "";
}

export function saveAuthorName(name: string) {
  if (typeof window === "undefined") return;
  if (name) localStorage.setItem(AUTHOR_KEY, name);
}
