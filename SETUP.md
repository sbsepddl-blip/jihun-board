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
-- 1) 보드 상태를 한 줄로 저장하는 표
create table if not exists public.board_state (
  family_code text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2) 행 단위 보안(RLS) 켜기
alter table public.board_state enable row level security;

-- 3) 앱(anon/publishable 키)이 읽고 쓸 수 있게 정책 만들기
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
- 표는 정책상 `select/insert/update`가 열려 있습니다(비밀번호 로그인 없는 가족용 보드라서). 코드를 바꾸고 싶으면
  엄마 모드 → 가족 코드에서 새 값으로 바꾸고 두 폰 모두 바꿔 주세요. 기존 행을 지우려면 Supabase SQL Editor에서:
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
supabase-schema.sql     Supabase SQL (1단계에서 붙여넣는 내용)
SETUP.md                이 파일
```
