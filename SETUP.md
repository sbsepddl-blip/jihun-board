# 지훈이 하루 보드 · 설치 안내 (3분 배포)

지훈이가 안드로이드 키즈폰 **크롬**에서 앱처럼 쓰고, 엄마 폰과 **실시간으로 같은 보드**를 보는 방법이에요.
파일은 전부 이 폴더(`projects/jihoon-board/`)에 있고, 서버·빌드 없이 그대로 올리면 됩니다.

---

## 0. 준비물 (모두 무료)

| 필요한 것 | 쓰는 곳 | 비고 |
|---|---|---|
| Supabase 계정 | 실시간 저장소 | 이미 프로젝트가 만들어져 있으면 1단계 SQL만 실행 |
| GitHub 계정 | 파일 올리기 | `sbsepddl-blip/jihoon-board` |
| 키즈폰 크롬 | 앱처럼 열기 | 홈 화면에 추가 |

---

## 1. Supabase — 표(테이블) 만들기 (1번만)

1. https://supabase.com 로그인 → 프로젝트 선택
2. 왼쪽 메뉴 **SQL Editor** → **New query**
3. 아래 SQL을 **그대로 복사해서 붙여넣기** → **Run**

```sql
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
```

> **Realtime(웹소켓) 설정은 필요 없어요.** 이 앱은 5초마다 가볍게 확인하는 방식(폴링)이라
> `alter publication ...` 같은 추가 설정 없이 바로 동작합니다.

4. Table Editor에 `board_state` 표가 생겼는지 확인 → 끝.
   (같은 SQL은 `supabase-schema.sql` 파일에도 들어 있어요.)

> 여러 기기에서 **동시에** 고치면 마지막에 저장된 내용이 남습니다. 한 명이 고치고 5초 안에 다른 폰에 반영되는 방식이에요.

---

## 2. `config.js` 값 채우기 (이미 채워져 있으면 건너뛰기)

`config.js`를 열면 아래 세 줄이 있습니다.

```js
SUPABASE_URL: 'https://uibupogjlxyzyaobstab.supabase.co',
SUPABASE_ANON_KEY: 'sb_publishable_AseRDf8tJlZRZT06yG6hpQ_xTrI7CEg',
FAMILY_CODE: 'jihoon-home-9f3k27',
```

- **SUPABASE_URL / SUPABASE_ANON_KEY**: Supabase → **Project Settings → API**에서 확인
  - 새 키 이름이 `sb_publishable_...` 이면 그대로 넣으면 됩니다. (앱이 `apikey` 헤더로 보냅니다)
  - 예전 `eyJ...` anon 키를 쓰면 앱이 자동으로 `Authorization: Bearer`까지 같이 보냅니다.
- **FAMILY_CODE**: 우리 가족만 아는 값. **엄마 모드 → 설정 · 동기화 → 가족 코드**에서 언제든 바꿀 수 있어요.
  - 바꾸면 새 코드의 보드는 비어 있어서, **엄마 폰과 지훈이 폰 둘 다** 같은 코드로 바꿔 주세요.
  - 코드를 모르면 남의 보드에 접근할 수 없으니, `jihoon-home-9f3k27`처럼 추측하기 어려운 값을 쓰세요.

> 값이 비어 있으면 앱은 **로컬 테스트 모드**로 이 폰에만 저장하고 정상 동작합니다.
> (엄마 모드 → 설정 · 동기화에 `로컬 테스트 모드` / `Supabase 실시간 연결됨`이 표시됩니다.)

---

## 3. 무료로 주소 만들기 (둘 중 하나)

### 방법 A. GitHub Pages (추천 · 무료)

1. https://github.com 에서 **New repository** → 이름 `jihoon-board` → **Public** → Create
2. **Add file → Upload files** → 이 폴더 안의 파일 **전부** 업로드
   (`index.html`, `styles.css`, `app.js`, `config.js`, `supabase-sync.js`, `sw.js`,
   `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `supabase-schema.sql`, `SETUP.md`)
3. **Commit changes**
4. 저장소 **Settings → Pages** → Branch `main` / 폴더 `/ (root)` → **Save**
5. 1~2분 뒤 주소가 나와요: `https://sbsepddl-blip.github.io/jihoon-board/`
   - 이 주소를 폰에서 열면 바로 앱처럼 동작합니다. (HTTPS라서 PWA 설치·오프라인 캐시도 됩니다)

### 방법 B. Vercel (자동 배포)

1. https://vercel.com 로그인 → **Add New → Project → Import** 에서 위 GitHub 저장소 선택
2. Framework Preset: **Other**, Build Command 비우기, Output Directory 비우기 → **Deploy**
3. `https://jihoon-board.vercel.app` 같은 주소가 나옵니다.

---

## 4. 지훈이 키즈폰에 앱처럼 설치

1. 키즈폰 **크롬**으로 위 주소를 엽니다.
2. 오른쪽 위 **⋮ → 홈 화면에 추가** → 이름 `지훈이 보드` → 추가
3. 홈 화면 아이콘을 누르면 주소창 없이 앱처럼 열립니다.
4. **키즈폰 허용 사이트 등록** (키즈폰 종류에 따라 이름이 달라요)
   - 보호자 앱(삼성 키즈폰/SKT 키즈폰/통신사 자녀 보호 앱) → **허용 사이트(화이트리스트)** 에
     위 주소의 도메인을 추가: GitHub Pages면 `sbsepddl-blip.github.io`, Vercel이면 `jihoon-board.vercel.app`
   - 허용 목록에 넣으면 키즈폰에서 이 주소만 열 수 있어요.
5. 키즈폰 크롬에서 **알림 허용**은 필요 없습니다. (보드는 열면 최신 상태로 자동 갱신)

> **엄마 폰**도 같은 주소를 열어 홈 화면에 추가하면 똑같이 쓰면 됩니다.
> 엄마 모드는 오른쪽 위 자물쇠 → PIN **0000** (엄마 모드 → 보상 · 카드에서 변경).

---

## 5. 화면 사용법 한눈에

- **위쪽 네모 메뉴 3개**: `일정` · `숙제` · `미션`
- **일정**: 오늘 학교·학원 타임라인(지금/다음 표시), `내 가방 챙기기` 준비물 체크, 다 챙기면 **보너스 별 +1**,
  주간 시간표, 다가오는 특별 일정, `✏️ 엄마한테 메모`
- **숙제**: 오늘 요일 숙제가 자동으로 뜨고, **체크하면 팡! 하며 사라지고 별 +1**,
  아래 `오늘 완료한 숙제`를 펼치면 **되돌리기** 가능, 다 하면 **올클리어 배너**,
  `+ 학교 숙제 적기`로 지훈이가 직접 추가
- **미션**: 오늘의 퀘스트(별 +1), **칭찬스티커 판**, 별 저금통, 보상 상점, **픽셀 카드 도록 + 카드 뽑기**
- **💡 아이디어함** (오른쪽 위 전구): 지훈·아빠·엄마 누구나 PIN 없이 한 줄로 아이디어 남기기,
  엄마 모드에서 상태(새 아이디어 → 만드는 중 → 완료!)와 삭제 관리
- **엄마 모드** (오른쪽 위 자물쇠 + PIN): 숙제·퀘스트/일정·준비물/보상·카드/설정·동기화 편집,
  지훈이 메모 미확인 확인, JSON 백업·복원

---

## 6. 문제가 생기면

| 증상 | 해결 |
|---|---|
| `연결 오류` / `HTTP 404` | 1단계 SQL을 다시 실행했는지 확인 (표 이름이 `board_state` 여야 함) |
| `HTTP 401` / `403` | `config.js`의 `SUPABASE_ANON_KEY`가 Project Settings → API의 키와 같은지 확인 |
| 두 폰이 서로 안 맞춰짐 | 두 폰의 **가족 코드**가 같은지 확인, 화면을 한 번 껐다 켜기(5초마다 확인) |
| 아이 폰에서 저장이 안 됨 | 크롬 시크릿 모드가 아닌지, 사이트 데이터 차단이 켜졌는지 확인 |
| 새로 올렸는데 예전 화면 | `sw.js`의 `CACHE = 'jihoon-board-v3'` 숫자를 올려 다시 올리면 갱신됩니다 |
| 처음 상태로 되돌리기 | 엄마 모드 → 설정 · 동기화 → **전체 초기화** (먼저 JSON 백업!) |

---

## 7. 개인정보 · 보안 메모

- `SUPABASE_ANON_KEY`(publishable)는 **웹페이지에 공개되어도 되는 키**입니다. 대신 아래 두 가지로 보호합니다.
  1) **가족 코드**: 이 코드를 모르면 우리 보드 행을 읽거나 쓸 수 없습니다. (추측 어려운 값 유지)
  2) 표에는 **아이 일정·숙제·별·카드만** 저장합니다. 주민등록번호·연락처·주소 같은 민감 정보는 넣지 마세요.
- 2026-12-29(v39)부터 표 `public.board_state`의 직접 `select/insert/update`는 닫혀 있습니다. 앱은 **가족 코드를 받는 RPC**(`board_get`·`board_put`)로만 그 코드의 1행을 읽고 씁니다. (SQL: `supabase-schema.sql` · `supabase-rls-patch.sql`)
- 코드를 바꾸고 싶으면 엄마 모드 → 가족 코드에서 새 값으로 바꾸고 두 폰 모두 바꿔 주세요. 기존 행을 지우려면 Supabase SQL Editor에서:
  `delete from public.board_state where family_code = '옛 코드';`
- 백업 파일(JSON)에는 보드 내용이 그대로 들어 있습니다. 필요 없으면 지워 주세요.

---

## 8. 파일 목록

```
index.html              화면 뼈대
styles.css              연한 파랑 + 흰색 디자인
app.js                  앱 로직(일정·숙제·미션·카드·엄마 모드)
supabase-sync.js        실시간 동기화(폴링 + REST)
config.js               Supabase 주소·키·가족 코드
manifest.webmanifest    홈 화면 추가용 정보
sw.js                   오프라인 캐시
icon-192.png / 512.png  앱 아이콘
supabase-schema.sql     Supabase SQL (1단계에서 붙여넣는 내용 · v39 RPC 방식)
supabase-rls-patch.sql  기존 표에 RLS 패치만 따로 적용할 때 쓰는 SQL
SETUP.md                이 파일
```
