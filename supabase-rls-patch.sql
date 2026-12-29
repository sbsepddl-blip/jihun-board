-- ============================================================================
-- 지훈이 하루 보드 · 임시 보안(RLS) 패치  ·  2026-12-29
--
-- 목적: 공개 publishable 키만으로 GET /rest/v1/board_state 전체 행을 조회·수정하던
--       넓게 열린 정책(using (true))을 닫고, '가족 코드'를 받는 RPC 두 개로만
--       1행을 읽고 쓸 수 있게 바꿉니다.
--
-- 실행 방법: Supabase 대시보드 → 프로젝트 uibupogjlxyzyaobstab → SQL Editor → New query
--           → 이 파일 전체를 그대로 붙여넣고 Run.
--
-- 주의: 이 SQL을 실행하면 앱의 예전 '표 직접 REST' 방식은 막힙니다.
--       v39(2026-12-29) 앱은 board_get / board_put RPC를 먼저 쓰고,
--       RPC가 없을 때만 예전 방식으로 대체하도록 미리 배포되어 있어
--       SQL 실행 직후부터 자동으로 RPC 방식으로 동작합니다.
--       (앱은 새로고침 한 번이면 v39로 올라갑니다. board_state 데이터는 그대로 보존됩니다.)
-- ============================================================================

begin;

-- 1) RPC 함수 2개 만들기 ------------------------------------------------------
--    SECURITY DEFINER: 함수 소유자(postgres) 권한으로 실행되어
--    표에 직접 권한이 없는 anon도 이 함수를 통해서만 1행을 읽고 쓸 수 있습니다.

-- 1-1) 읽기: 가족 코드와 일치하는 1행만 반환 (없으면 빈 결과)
create or replace function public.board_get(p_code text)
returns table (family_code text, data jsonb, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select b.family_code, b.data, b.updated_at
    from public.board_state b
   where b.family_code = p_code
   limit 1;
$$;

-- 1-2) 쓰기: 가족 코드 행을 통째로 저장(없으면 새로 만듦)
create or replace function public.board_put(p_code text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_code is null or btrim(p_code) = '' or length(p_code) > 200 then
    raise exception 'board_put: bad family_code' using errcode = '22023';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'board_put: p_data must be a JSON object' using errcode = '22023';
  end if;

  insert into public.board_state (family_code, data, updated_at)
  values (p_code, p_data, now())
  on conflict (family_code) do update
    set data = excluded.data,
        updated_at = now();
end;
$$;

-- 1-3) 함수 실행 권한: 앱이 쓰는 anon(과 authenticated)에게만
revoke all on function public.board_get(text) from public;
revoke all on function public.board_put(text, jsonb) from public;
grant execute on function public.board_get(text) to anon, authenticated;
grant execute on function public.board_put(text, jsonb) to anon, authenticated;

-- 2) 표 직접 접근 차단 --------------------------------------------------------
-- 2-1) RLS 켜짐 확인 + board_state에 걸린 정책은 이름과 무관하게 전부 삭제
--      (정책이 하나도 없으면 anon/authenticated의 직접 select/insert/update는 전부 거부됩니다)
alter table public.board_state enable row level security;

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
     where schemaname = 'public' and tablename = 'board_state'
  loop
    execute format('drop policy if exists %I on public.board_state', p.policyname);
  end loop;
end $$;

-- 2-2) 표 권한 회수 (함수는 소유자 권한으로 돌기 때문에 영향 없음)
revoke all on table public.board_state from public, anon, authenticated;

-- 3) PostgREST 스키마 캐시 새로고침 (새 RPC가 바로 보이도록)
notify pgrst, 'reload schema';

commit;

-- ============================================================================
-- ▶ 실행 직후 확인 (SQL Editor에서 따로 실행해 보세요)
--   1) 정책 0줄이어야 정상:
--      select policyname from pg_policies
--       where schemaname = 'public' and tablename = 'board_state';
--   2) 함수 2개와 실행 권한 확인:
--      select proname, proacl from pg_proc
--       where proname in ('board_get', 'board_put');
--   3) 브라우저 대신 터미널로 확인하려면(전체 주소·키는 config.js 참고):
--      curl -s -o /dev/null -w "%{http_code}\n" \
--        -H "apikey: <publishable key>" \
--        "https://uibupogjlxyzyaobstab.supabase.co/rest/v1/board_state?select=family_code"
--        → 401 또는 403이면 정상 (200이면 아직 열려 있음)
--      curl -s -X POST -H "apikey: <publishable key>" -H "Content-Type: application/json" \
--        -d '{"p_code":"jihoon-home-9f3k27"}' \
--        "https://uibupogjlxyzyaobstab.supabase.co/rest/v1/rpc/board_get"
--        → [{"family_code":"jihoon-home-9f3k27","data":{...},"updated_at":"..."}] 이면 정상
--
-- ▶ 되돌리기(예전 방식으로 되돌릴 일이 있으면) — 지금은 필요 없습니다.
--   create policy "board_state read" on public.board_state for select using (true);
--   create policy "board_state insert" on public.board_state for insert with check (true);
--   create policy "board_state update" on public.board_state for update using (true) with check (true);
--   grant select, insert, update on public.board_state to anon, authenticated;
-- ============================================================================
