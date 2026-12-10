-- 1) friend_name, caption 삭제 → title, tag 추가
ALTER TABLE slots ADD COLUMN title varchar(16);
ALTER TABLE slots ADD COLUMN tag varchar(20);

-- 기존 caption 데이터를 title로 이전
UPDATE slots SET title = caption WHERE caption IS NOT NULL AND caption != '';

-- 기존 컬럼 삭제
ALTER TABLE slots DROP COLUMN IF EXISTS friend_name;
ALTER TABLE slots DROP COLUMN IF EXISTS caption;
