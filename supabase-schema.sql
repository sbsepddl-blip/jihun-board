-- 지훈이 하루 보드 · Supabase 스키마
-- Supabase 대시보드 → SQL Editor → New query 에 그대로 붙여넣고 Run 하세요.

-- 1) 보드 상태를 한 줄로 저장하는 표
create table if not exists public.board_state (
  family_code text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2) 행 단위 보안(RLS) 켜기
alter table public.board_state enable row level security;

-- 3) 앱(anon / publishable 키)이 읽고 쓸 수 있게 정책 만들기
drop policy if exists "board_state read" on public.board_state;
create policy "board_state read"
  on public.board_state for select
  using (true);

drop policy if exists "board_state insert" on public.board_state;
create policy "board_state insert"
  on public.board_state for insert
  with check (true);

drop policy if exists "board_state update" on public.board_state;
create policy "board_state update"
  on public.board_state for update
  using (true) with check (true);

-- 4) 권한 부여 (Supabase가 자동으로 해 주지만, 안 될 때를 대비)
grant select, insert, update on public.board_state to anon, authenticated;
