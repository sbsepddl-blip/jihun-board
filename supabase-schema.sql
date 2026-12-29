-- 지훈이 하루 보드 · Supabase 스키마 (2026-12-29 v39 · RPC 전환 후)
-- Supabase 대시보드 → SQL Editor → New query 에 그대로 붙여넣고 Run 하세요.
-- ※ 이미 table이 있는 프로젝트에서 다시 실행해도 안전합니다(if not exists / or replace).

-- 1) 보드 상태를 한 줄로 저장하는 표
create table if not exists public.board_state (
  family_code text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2) 행 단위 보안(RLS) 켜기 + 표 직접 접근 정책 전부 제거
--    (정책이 없으면 anon/authenticated의 직접 select/insert/update는 전부 거부)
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

-- 3) RPC 함수 2개 (가족 코드가 맞는 1행만 읽고 쓰기) — SECURITY DEFINER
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

-- 4) 권한: 함수 실행은 anon(앱의 publishable 키)·authenticated만, 표 직접 권한은 회수
revoke all on function public.board_get(text) from public;
revoke all on function public.board_put(text, jsonb) from public;
grant execute on function public.board_get(text) to anon, authenticated;
grant execute on function public.board_put(text, jsonb) to anon, authenticated;

revoke all on table public.board_state from public, anon, authenticated;

notify pgrst, 'reload schema';
