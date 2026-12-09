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
  friend_name: string | null;
  caption: string;
  image_path: string | null;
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

export const CAPTION_TEMPLATES = [
  "즐거웠던 날",
  "웃겼던 날",
  "맛있었던 날",
  "떠났던 날",
  "고마웠던 날",
  "처음 만난 날",
] as const;

export const MAX_NAME_LENGTH = 8;
export const MAX_CAPTION_LENGTH = 12;
export const RESERVATION_MINUTES = 10;
export const MAX_RETRIES = 1;
