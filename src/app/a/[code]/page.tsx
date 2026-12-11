import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getAlbumSummary } from "@/lib/album-summary";
import AlbumClient from "./AlbumClient";

type Props = { params: Promise<{ code: string }> };

/** 카톡·스레드 등에 링크를 붙였을 때 앨범마다 다른 미리보기가 뜨게 한다. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const summary = await getAlbumSummary(code);
  if (!summary) {
    return { title: "올해의 12칸" };
  }

  const filled = summary.filled.length;
  const title = `${summary.ownerName}의 ${summary.year} · 올해의 12칸`;
  const description =
    filled >= 12
      ? "12칸이 다 채워졌어요. 올해의 추억을 구경하러 와요"
      : `${filled}/12칸 채워졌어요. 사진 한 장으로 한 칸 채워 줄래요?`;

  // openGraph.images를 비워 두면 같은 폴더의 opengraph-image.tsx가 쓰인다
  return {
    title,
    description,
    openGraph: { title, description, type: "website", url: `/a/${code}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** 메타데이터가 요청마다 달라지는 페이지라는 표시 (Cache Components 규칙) */
async function Connection() {
  await connection();
  return null;
}

export default function AlbumPage() {
  return (
    <>
      <AlbumClient />
      <Suspense fallback={null}>
        <Connection />
      </Suspense>
    </>
  );
}
