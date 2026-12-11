/**
 * OG 이미지용 손글씨 폰트(Gaegu Bold).
 * 한글 폰트 전체는 너무 커서, 이미지에 들어갈 글자만 Google Fonts에서 잘라 받아 온다.
 */
export async function loadGaeguForText(text: string): Promise<ArrayBuffer | null> {
  try {
    const chars = Array.from(new Set(Array.from(text))).join("");
    const cssUrl = `https://fonts.googleapis.com/css2?family=Gaegu:wght@700&text=${encodeURIComponent(chars)}`;
    const css = await (await fetch(cssUrl, { signal: AbortSignal.timeout(4000) })).text();
    const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
    if (!match) return null;
    const res = await fetch(match[1], { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}
