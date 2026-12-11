export type AuthorType = "owner" | "friend";
export type SlotStatus = "reserved" | "filled" | "hidden";

export interface Album {
  id: string;
  owner_id?: string | null;
  owner_name: string;
  code: string;
  year: number;
  created_at: string;
}

export interface Slot {
  id: string;
  album_id: string;
  month: number;
  author_type: AuthorType;
  title: string | null;
  tag: string | null;
  /** 그린 사람 이름 (친구가 선택 입력, 마이그레이션 007 이전 데이터는 없음) */
  author_name?: string | null;
  image_path: string | null;
  image_pos_x: number;
  image_pos_y: number;
  status: SlotStatus;
  device_id: string | null;
  reserved_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface Generation {
  id: string;
  album_id: string;
  month: number;
  owner_id: string | null;
  device_id: string | null;
  status: "pending" | "done" | "failed" | "rejected";
  result_path: string | null;
  error: string | null;
  created_at: string;
}

export const TITLE_PLACEHOLDERS = [
  "우리 락페 간 날",
  "술 퍼마심;;",
  "처음으로 같이 여행",
] as const;

export const MAX_NAME_LENGTH = 8;
export const MAX_TITLE_LENGTH = 16;
export const MAX_AUTHOR_LENGTH = 8;
export const RESERVATION_MINUTES = 10;
export const MAX_RETRIES = 1;

export const TAG_CATEGORIES = [
  "술자리", "음식", "여행", "운동", "공연·문화",
  "반려동물", "집콕", "일·공부", "기념일", "기타",
] as const;
export type TagCategory = (typeof TAG_CATEGORIES)[number];
