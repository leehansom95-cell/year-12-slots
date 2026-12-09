-- service_role에 테이블 권한 부여
GRANT ALL ON public.albums TO service_role;
GRANT ALL ON public.slots TO service_role;
GRANT ALL ON public.generations TO service_role;
GRANT ALL ON public.events TO service_role;

-- anon에도 읽기 권한
GRANT SELECT ON public.albums TO anon;
GRANT SELECT ON public.slots TO anon;
GRANT SELECT ON public.events TO anon;
GRANT INSERT ON public.events TO anon;

-- authenticated 사용자에게도 권한
GRANT ALL ON public.albums TO authenticated;
GRANT ALL ON public.slots TO authenticated;
GRANT ALL ON public.generations TO authenticated;
GRANT ALL ON public.events TO authenticated;
