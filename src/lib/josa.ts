/** 이름 마지막 글자의 받침 유무로 조사 결정 */
function hasBatchim(name: string): boolean {
  const last = name.charAt(name.length - 1);
  const code = last.charCodeAt(0);
  // 한글 범위: 0xAC00 ~ 0xD7A3
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

/** "한솜이와 성혜의 웃겼던 날" 형태의 문구 생성 */
export function buildCaption(
  ownerName: string,
  friendName: string | null,
  template: string
): string {
  if (!friendName) {
    return `${ownerName}의 ${template}`;
  }
  const particle = hasBatchim(ownerName) ? "이와" : "와";
  return `${ownerName}${particle} ${friendName}의 ${template}`;
}
