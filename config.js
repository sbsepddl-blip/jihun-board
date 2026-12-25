/* 지훈이 하루 보드 · 설정 파일
 *
 * 1) 그냥 써 보기 (동기화 없이 이 폰에만 저장)
 *    → 아래 세 칸을 비워 두세요. 그대로 '로컬 테스트 모드'로 동작합니다.
 *
 * 2) 엄마 폰 ↔ 지훈이 키즈폰 실시간 동기화 (현재 연결됨)
 *    → 아래 값이 채워져 있으면 두 폰이 같은 보드를 봅니다. (SETUP.md 참고)
 */
window.JI_HOME_CONFIG = Object.assign({
  // Supabase 프로젝트 주소
  SUPABASE_URL: 'https://uibupogjlxyzyaobstab.supabase.co',
  // Supabase publishable key (anon 역할 · 이 값은 공개되어도 되는 키입니다)
  SUPABASE_ANON_KEY: 'sb_publishable_AseRDf8tJlZRZT06yG6hpQ_xTrI7CEg',
  // 우리 가족만 아는 코드. 바꾸려면 엄마 모드 → 설정 · 동기화에서 바꿀 수 있어요.
  FAMILY_CODE: 'jihoon-home-9f3k27',
  // 동기화 확인 주기(밀리초). 키즈폰 배터리를 생각해 5초로 둡니다.
  POLL_MS: 5000,
  APP_NAME: '지훈이 하루 보드'
}, window.JI_HOME_CONFIG || {});
