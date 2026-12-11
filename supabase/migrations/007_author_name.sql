-- 칸마다 그린 사람 이름 (친구가 선택으로 입력, 최대 8자)
ALTER TABLE slots ADD COLUMN IF NOT EXISTS author_name varchar(8);
