/**
 * 비밀키(관리 링크)를 localStorage에 저장/조회
 * key: `y12_owner_${albumCode}`
 */
const PREFIX = "y12_owner_";

export function saveOwnerKey(albumCode: string, ownerKey: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${PREFIX}${albumCode}`, ownerKey);
}

export function getOwnerKey(albumCode: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`${PREFIX}${albumCode}`);
}

export function generateOwnerKey(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}
