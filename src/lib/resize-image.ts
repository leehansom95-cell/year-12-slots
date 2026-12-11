/**
 * 업로드 전에 브라우저에서 사진을 줄인다.
 *
 * - Vercel 함수는 약 4.5MB가 넘는 요청 본문을 받지 않아서, 폰 원본 사진은 변환 전에 실패할 수 있다.
 * - 그림 변환에는 1600px 정도면 충분하고, 작을수록 업로드·변환이 빨라지고 비용도 준다.
 *
 * - 캔버스로 다시 저장하므로 위치(GPS) 등 사진 속 메타데이터는 서버로 가지 않는다.
 *   (촬영 날짜가 필요하면 이 함수보다 먼저 원본에서 읽을 것: photo-date.ts)
 *
 * 디코딩할 수 없는 형식(예: 크롬의 HEIC)이면 원본을 그대로 돌려준다.
 */
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;
/** 서버로 보낼 수 있는 안전한 최대 크기 (Vercel 한도 4.5MB보다 여유 있게) */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      // 회전 정보(EXIF)를 반영해서 디코딩
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // 일부 브라우저는 옵션을 지원하지 않음 → 아래 <img> 경로로
    }
  }
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode failed"));
    };
    img.src = url;
  });
}

export async function resizeImageForUpload(file: File): Promise<File> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    return file;
  }

  const srcW = "naturalWidth" in source ? source.naturalWidth : source.width;
  const srcH = "naturalHeight" in source ? source.naturalHeight : source.height;
  if (!srcW || !srcH) return file;

  // 작은 사진도 항상 캔버스로 다시 저장한다.
  // 다시 저장하면 위치(GPS)·촬영 정보 같은 메타데이터가 빠진 채로 올라간다.
  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));

  const w = Math.round(srcW * scale);
  const h = Math.round(srcH * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  // 투명 PNG도 흰 배경 위에 그려서 JPEG로
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  if ("close" in source) source.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
  );
  if (!blob) return file;

  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
}

/** 서버 응답이 JSON이 아닐 때(413 등)도 사람이 읽을 수 있는 오류 문구를 돌려준다. */
export async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  if (res.status === 413) return "사진이 너무 커요. 다른 사진으로 해 주세요";
  try {
    const data = await res.json();
    if (typeof data?.error === "string") return data.error;
  } catch {
    // JSON이 아닌 응답 (Vercel 시간 초과·서버 오류 페이지 등)
  }
  if (res.status === 504) return "그리는 데 시간이 너무 오래 걸렸어요. 다시 해 주세요";
  if (res.status >= 500) return "서버에 잠깐 문제가 생겼어요. 다시 해 주세요";
  return fallback;
}

/** fetch가 응답 없이 실패했을 때(Safari "Load failed" 등) 읽을 수 있는 문구로 바꾸기 */
export function networkErrorMessage(err: unknown): string | null {
  if (err instanceof TypeError) return "인터넷 연결이 잠깐 끊겼어요. 다시 해 주세요";
  return null;
}
