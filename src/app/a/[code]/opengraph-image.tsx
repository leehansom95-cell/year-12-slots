import { ImageResponse } from "next/og";
import { getAlbumSummary } from "@/lib/album-summary";
import { loadGaeguForText } from "@/lib/og-font";

export const alt = "올해의 12칸 앨범";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COLORS = {
  flannel: "#983a34",
  red: "#B42A22",
  green: "#1E5B32",
  paper: "#F3EFE6",
  cream: "#FFF9EE",
  ink: "#2A221E",
  gray: "#8C847C",
};

const ROTATIONS = [-1.2, 1.5, -0.8, 1.8, -1.5, 0.6, -2, 1.2, 0.4, -1.8, 1, -0.5];

/** 그림을 받아 data URL로 바꾼다. 늦거나 실패하면 빈칸으로 그린다. */
async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const summary = await getAlbumSummary(code);

  const ownerName = summary?.ownerName ?? "";
  const year = summary?.year ?? new Date().getFullYear();
  const filledCount = summary?.filled.length ?? 0;
  const title = summary ? `${ownerName}의 ${year}` : "올해의 12칸";
  const progress = `${filledCount}/12칸 채워졌어요`;
  const cta = filledCount >= 12 ? "12칸 완성! 구경하러 와요" : "한 칸 채워 줄래요?";

  const images = new Map<number, string>();
  if (summary) {
    const loaded = await Promise.all(
      summary.filled.map(async (s) => [s.month, await toDataUrl(s.imageUrl)] as const)
    );
    for (const [month, dataUrl] of loaded) if (dataUrl) images.set(month, dataUrl);
  }

  const monthLabels = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
  const fontData = await loadGaeguForText(
    [title, "올해의 12칸", progress, cta, ...monthLabels, "0123456789/"].join("")
  );

  const CELL = 118;
  const GAP = 16;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "48px 64px",
          backgroundColor: COLORS.flannel,
          backgroundImage:
            "linear-gradient(90deg, rgba(30,91,50,0.28) 0px, rgba(30,91,50,0.28) 4px, transparent 4px), linear-gradient(0deg, rgba(30,91,50,0.22) 0px, rgba(30,91,50,0.22) 4px, transparent 4px)",
          backgroundSize: "48px 48px",
          fontFamily: fontData ? "Gaegu" : undefined,
        }}
      >
        {/* 왼쪽: 제목 카드 */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            width: 470,
            height: 470,
            padding: "40px 44px",
            backgroundColor: COLORS.paper,
            borderRadius: 8,
            border: `3px dashed rgba(42,34,30,0.35)`,
            boxShadow: "6px 10px 0 rgba(42,34,30,0.35)",
            transform: "rotate(-2deg)",
          }}
        >
          {summary && <div style={{ display: "flex", fontSize: 30, color: COLORS.gray }}>올해의 12칸</div>}
          <div
            style={{
              display: "flex",
              fontSize: ownerName.length > 5 ? 64 : 78,
              color: COLORS.red,
              lineHeight: 1.1,
              marginTop: 10,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", fontSize: 36, color: COLORS.ink, marginTop: 28 }}>{progress}</div>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              marginTop: 28,
              padding: "10px 24px",
              fontSize: 34,
              color: COLORS.cream,
              backgroundColor: COLORS.red,
              border: `3px solid ${COLORS.ink}`,
              borderRadius: 10,
            }}
          >
            {cta}
          </div>
        </div>

        {/* 오른쪽: 12칸 미리보기 */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            width: CELL * 4 + GAP * 3,
            gap: GAP,
          }}
        >
          {monthLabels.map((label, i) => {
            const month = i + 1;
            const src = images.get(month);
            return (
              <div
                key={month}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: CELL,
                  height: CELL,
                  transform: `rotate(${ROTATIONS[i]}deg)`,
                  backgroundColor: src ? "#fff" : "rgba(243,239,230,0.9)",
                  border: src ? `2px solid ${COLORS.ink}` : `3px dashed ${COLORS.gray}`,
                  borderRadius: 4,
                  padding: src ? 6 : 0,
                }}
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} width={CELL - 16} height={CELL - 16} style={{ objectFit: "cover" }} alt="" />
                ) : (
                  <div style={{ display: "flex", fontSize: 28, color: COLORS.gray }}>{label}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fontData ? [{ name: "Gaegu", data: fontData, weight: 700, style: "normal" }] : undefined,
      headers: {
        // 같은 앨범 미리보기를 잠깐 캐시 (칸이 채워지면 10분 안에 반영)
        "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=86400",
      },
    }
  );
}
