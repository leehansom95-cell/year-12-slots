-- 이미지 위치 조정 (object-position %)
ALTER TABLE slots
  ADD COLUMN image_pos_x smallint NOT NULL DEFAULT 50,
  ADD COLUMN image_pos_y smallint NOT NULL DEFAULT 50;
