-- 비밀키(관리 링크) 칼럼 추가
-- 기존 owner_id 대신 owner_key로 주인 판별
ALTER TABLE public.albums ADD COLUMN IF NOT EXISTS owner_key TEXT;

-- 기존 앨범이 있으면 임시 키 부여
UPDATE public.albums SET owner_key = encode(gen_random_bytes(16), 'hex') WHERE owner_key IS NULL;

-- NOT NULL 제약 추가
ALTER TABLE public.albums ALTER COLUMN owner_key SET NOT NULL;

-- owner_id는 nullable로 변경 (더 이상 필수 아님)
ALTER TABLE public.albums ALTER COLUMN owner_id DROP NOT NULL;
