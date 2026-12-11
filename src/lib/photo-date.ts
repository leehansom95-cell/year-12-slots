import exifr from "exifr";

/**
 * 사진 원본에 저장된 촬영 날짜를 읽는다. 없으면 null (스크린샷·저장한 이미지 등).
 * 업로드용으로 줄인 파일에는 날짜가 지워져 있으니, 반드시 줄이기 전에 읽는다.
 */
export async function readTakenAt(file: File): Promise<Date | null> {
  try {
    const exif = await exifr.parse(file, { pick: ["DateTimeOriginal", "CreateDate"] });
    const date = exif?.DateTimeOriginal ?? exif?.CreateDate;
    return date instanceof Date && !isNaN(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}

/** "3월 14일에 찍은 사진" / 다른 해면 "2025년 3월 14일에 찍은 사진" */
export function formatTakenAt(date: Date, albumYear?: number): string {
  const y = date.getFullYear();
  const md = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return albumYear && y !== albumYear ? `${y}년 ${md}에 찍은 사진` : `${md}에 찍은 사진`;
}
