/* 지훈이 하루 보드 · app.js (v40)
 * 외부 라이브러리 없이 동작하는 단일 파일 앱 로직.
 * 데이터는 이 폰(localStorage)에 저장되고, config.js에 Supabase 값이 채워지면
 * supabase-sync.js를 통해 엄마 폰 ↔ 지훈이 폰이 같은 보드를 봅니다.
 *
 * v40 업그레이드 (2026-12-29):
 *  - 엄마 모드에서는 미니게임(스도쿠·네모네모로직·오목·몹 배틀)을 해도 별이 차감되지 않음 (무료 체험 표시)
 *  - 별 사용 이력(starLogs): 게임·캡슐·보상·차감·취소·숙제·할일·집안일·보너스·선물 등 모든 별 증감을 기록 + 카드/시트 UI
 *  - 몹 배틀: 적이 없을 때 상대 진영 소환 자리까지 몰려가지 않고 중앙선에서 대기 · 최대 마리 수 안내 · 상대 소환 쿨타임 표시
 *            · 탭 이동 시 진행 즉시 저장 · 이어하기 때 같은 게임 기록 유지 · 근접 몹 겹침 완화
 * v37 업그레이드:
 *  - 캡슐 뽑기 보너스 별 확률을 36% → 60%로 상향 (+1 25% · +3 20% · +5 10% · +10 5%)
 * v36 업그레이드:
 *  - 달력(한 달 모아보기 · 일정 탭 컴팩트 달력)을 월요일 시작(월 화 수 목 금 토 일)으로 변경
 *  - 12/31(돌봄 방학 · 병원 검사 · 시댁, 태권도 쉼) · 1/4~1/8 돌봄 방학(방과후 운영) 일정 반영
 * v35 업그레이드:
 *  - 일정 탭 상단에 숙제 탭과 똑같은 < 날짜 > 이동 바 추가 (그 날짜의 일정·준비물·브리핑·별 표시)
 * v8 업그레이드:
 *  - 일정 탭: '준비물' 소그룹 개편 + '한 달 모아보기' 별 보드 달력
 *  - 숙제 탭: '숙제 & 할일' (경필쓰기·소마·알림장 / 아침 영양제·정리·책상 / 집안일 돕기)
 *  - 미션 탭: '미션 & 게임' (규칙 요약·제안, 보상 요청, 캡슐 뽑기 머신, 56종 도감, 1판 미니게임 4종)
 * v34 업그레이드:
 *  - 빙고 3×3 제거 → 스도쿠(Lv.1 4×4 · Lv.2 6×6 · Lv.3 9×9) · 네모네모로직(Lv.1 5×5 · Lv.2 7×7 · Lv.3 10×10) 추가
 *  - 몹 배틀 → 실시간 오토배틀(같은 몹 1마리씩 + 100코인 · 소환 쿨타임 · 적 처치 +50코인 · 3분 타이머 · 저장/이어하기)
 *  - 상단 헤더 🔄 새로고침(업데이트 반영) 버튼
 */
(function () {
  'use strict';

  var CFG = window.JI_HOME_CONFIG || {};
  var APP_VERSION = 'v40';
  var STORE_KEY = 'jihoon-board-state-v2';
  var DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
  var DAY_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  /* v36: 달력은 월요일 시작 — 열 순서 [월, 화, 수, 목, 금, 토, 일] */
  var WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
  function weekColOffset(wd) { return (wd + 6) % 7; } /* 월=0 … 일=6 */
  var KIND_LABEL = { school: '학교', tkd: '태권도', soma: '소마', english: '영어학원', swim: '수영', other: '일정' };

  /* ─────────────────────────────────────────────
   * 1. 기본 데이터
   * ───────────────────────────────────────────── */
  var ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
  var WEEKDAYS = [1, 2, 3, 4, 5];
  var STATE_VERSION = 3;

  function makeDefaults() {
    return {
      version: STATE_VERSION,
      pin: '0000',
      cardCost: 3,
      gameCost: 2,
      gameLock: true,
      stars: { earned: 0, spent: 0 },
      homeworks: [
        { id: 'hw-calligraphy', title: '경필쓰기', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'hw-soma', title: '소마', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'hw-note', title: '학교 알림장 확인', days: WEEKDAYS.slice(), once: false, date: '' }
      ],
      missions: [
        { id: 'ms-vitamin', title: '아침 영양제', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'ms-bag-clothes', title: '귀가 후 가방·옷 정리', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'ms-desk', title: '책상 정리', days: ALL_DAYS.slice(), once: false, date: '' }
      ],
      chores: [
        { id: 'ch-dish', title: '식탁 닦기', stars: 1 },
        { id: 'ch-shoes', title: '신발 정리', stars: 1 },
        { id: 'ch-laundry', title: '빨래 개기 돕기', stars: 2 },
        { id: 'ch-recycle', title: '분리수거 돕기', stars: 2 }
      ],
      preps: [
        { id: 'prep-pencil', title: '필통 · 알림장', when: 'school' },
        { id: 'prep-bottle', title: '물통', when: 'always' },
        { id: 'prep-tkd', title: '태권도복', when: 'tkd' },
        { id: 'prep-soma', title: '소마 간식', when: 'soma' },
        { id: 'prep-english', title: '맥시마 영어 책', when: 'english' }
      ],
      rewards: [
        { id: 'rw-game', title: '게임 20분', cost: 10 },
        { id: 'rw-card', title: '포켓몬 카드 1팩', cost: 30 }
      ],
      rewardRequests: [],
      ruleSuggestions: [],
      /* v32: 엄마·아빠가 응원/선물로 보낸 별 기록 { id, from:'엄마'|'아빠', stars, text, createdAt, date } */
      starGifts: [],
      /* v40: 별 사용 이력 { id, at, date, amount(+N/−N), cat, reason, balanceAfter, by } — 최근순 */
      starLogs: [],
      rules: [],
      gameHistory: [],
      /* v34: 게임 해금 레벨(스도쿠·네모네모로직) + 저장된 몹 배틀 */
      gameProgress: { sudoku: 1, nonogram: 1 },
      mobBattle: null,
      schedule: [
        { id: 'sc-school', kind: 'school', title: '신곡초등학교', place: '2학년 2반', days: WEEKDAYS.slice(), start: '08:20', end: '', back: '', memo: '', startDate: '', endDate: '2026-12-30', skipDates: [] },
        { id: 'sc-after-com', kind: 'other', title: '방과후 창의컴퓨터', place: '제1컴퓨터실 2층', days: [1], start: '09:00', end: '10:20', back: '', memo: '', startDate: '2026-12-31', endDate: '2027-01-29', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: [] },
        { id: 'sc-after-robot', kind: 'other', title: '방과후 로봇&코딩', place: '제1컴퓨터실 2층', days: [2], start: '09:00', end: '10:20', back: '', memo: '', startDate: '2026-12-31', endDate: '2027-01-29', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: [] },
        { id: 'sc-dolbom-mt', kind: 'other', title: '초등돌봄교실', place: '', days: [1, 2], start: '10:20', end: '14:00', back: '', memo: '', startDate: '2026-12-31', endDate: '2027-01-29', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: ['2027-01-01', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'] },
        { id: 'sc-dolbom-wtf', kind: 'other', title: '초등돌봄교실', place: '', days: [3, 4, 5], start: '09:00', end: '14:00', back: '', memo: '', startDate: '2026-12-31', endDate: '2027-01-29', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: ['2026-12-31', '2027-01-01', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'] },
        { id: 'sc-tkd-old-a', kind: 'tkd', title: '태권도', place: '', days: [1, 2], start: '16:00', end: '', back: '17:35', memo: '', startDate: '', endDate: '2027-01-03', skipDates: [] },
        { id: 'sc-tkd-old-b', kind: 'tkd', title: '태권도', place: '', days: [3, 5], start: '15:00', end: '', back: '16:40', memo: '', startDate: '', endDate: '2027-01-03', skipDates: [] },
        { id: 'sc-tkd-old-c', kind: 'tkd', title: '태권도', place: '', days: [4], start: '13:30', end: '', back: '', memo: '', startDate: '', endDate: '2027-01-03', skipDates: ['2026-12-31'] },
        { id: 'sc-maxima', kind: 'english', title: '맥시마영어학원', place: '', days: WEEKDAYS.slice(), start: '14:00', end: '15:00', back: '', memo: '', startDate: '2027-01-04', endDate: '', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: [] },
        { id: 'sc-tkd-a', kind: 'tkd', title: '태권도', place: '', days: [1, 2, 3, 5], start: '15:30', end: '16:30', back: '', memo: '', startDate: '2027-01-04', endDate: '', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: [] },
        { id: 'sc-soma', kind: 'soma', title: '소마', place: '', days: [4], start: '15:00', end: '17:00', back: '', memo: '', startDate: '', endDate: '', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: ['2026-12-31'] },
        { id: 'sc-swim', kind: 'swim', title: '수영', place: '', days: [2, 4], start: '18:00', end: '19:00', back: '', memo: '', startDate: '2027-01-04', endDate: '', restFrom: '2027-01-30', restTo: '2027-02-28', skipDates: [] }
      ],
      specials: [
        { id: 'sp-1', date: '2026-12-31', time: '10:20', title: '병원 검사', memo: '' },
        { id: 'sp-1231-dolbom', date: '2026-12-31', time: '종일', title: '돌봄 방학', memo: '' },
        { id: 'sp-1231-sidaek', date: '2026-12-31', time: '종일', title: '시댁', memo: '태권도는 쉬어요' },
        { id: 'sp-dolbom-0104', date: '2027-01-04', time: '종일', title: '돌봄 방학', memo: '방과후는 운영' },
        { id: 'sp-dolbom-0105', date: '2027-01-05', time: '종일', title: '돌봄 방학', memo: '방과후는 운영' },
        { id: 'sp-dolbom-0106', date: '2027-01-06', time: '종일', title: '돌봄 방학', memo: '' },
        { id: 'sp-dolbom-0107', date: '2027-01-07', time: '종일', title: '돌봄 방학', memo: '' },
        { id: 'sp-dolbom-0108', date: '2027-01-08', time: '종일', title: '돌봄 방학', memo: '' },
        { id: 'sp-3', date: '2027-01-06', time: '09:00~11:00', title: '독서캠프', memo: '' },
        { id: 'sp-4', date: '2027-01-20', time: '11:30', title: '병원 상담', memo: '' },
        { id: 'sp-bday-dad', date: '2027-01-23', time: '종일', title: '🎂 아빠 생일', memo: '' },
        { id: 'sp-bday-sy', date: '2027-01-30', time: '종일', title: '🎂 서연 생일', memo: '' },
        { id: 'sp-bday-mom', date: '2027-06-26', time: '종일', title: '🎂 엄마 생일', memo: '' },
        { id: 'sp-bday-jh', date: '2027-11-01', time: '종일', title: '🎂 지훈 생일', memo: '' }
      ],
      calendar: {
        holidays: [
          { date: '2026-12-25', label: '크리스마스' },
          { date: '2027-01-01', label: '새해 첫날' }
        ],
        vacations: [
          { from: '2026-12-28', to: '2027-01-08', label: '겨울방학' }
        ],
        reopen: '2027-01-11'
      },
      cards: { owned: {}, draws: 0 },
      ideas: [
        { id: 'idea-minigame', author: '엄마', text: '미니 게임 추가하기 (30분? 나중에 디벨롭)', status: 'new', createdAt: '2026-12-25' }
      ],
      memos: [],
      cheers: [
        { id: 'cheer-welcome', author: '엄마', text: '지훈아 오늘도 스스로 멋지게 해 보자! 사랑해 💙', createdAt: '2026-12-25' }
      ],
      shopHistory: [],
      logs: {},
      meta: { deviceId: '', updatedAt: '' }
    };
  }

  /* ─────────────────────────────────────────────
   * 2. 작은 도구들
   * ───────────────────────────────────────────── */
  var state = null;
  var ui = {
    view: 'schedule',
    momUnlocked: false,
    momTab: 'hw',
    doneOpen: false,
    msDoneOpen: false,
    ideasSeen: 0,
    sheet: null,
    calMonth: '',
    weekOffset: 0,
    calPick: '',
    famAuthor: '지훈',
    famDraft: '',
    game: null,
    hwDate: '',      /* v32: 숙제 & 할일 탭에서 보고 있는 날짜('' = 오늘) */
    schDate: '',     /* v35: 일정 탭에서 보고 있는 날짜('' = 오늘) */
    ruleQuick: false, /* v32: 미션 탭 별 규칙 — 한 줄 규칙 제안 입력칸 펼침 */
    giftFrom: '엄마',  /* v32: 별 선물 보낸 사람 기본값 */
    starLogFilter: 'all' /* v40: 별 사용 이력 시트 필터 all | spend | earn */
  };

  function now() {
    if (window.__JB_NOW__) { var d = new Date(window.__JB_NOW__); if (!isNaN(d)) return d; }
    return new Date();
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseYmd(s) { return new Date(String(s) + 'T00:00:00'); }
  function todayKey() { return ymd(now()); }
  function minutesOf(t) {
    if (!t) return null;
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim());
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }
  function hhmm(mins) {
    if (mins == null) return '';
    mins = ((mins % 1440) + 1440) % 1440;
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function isPlainObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function mergeState(base, saved) {
    if (!isPlainObject(saved)) return base;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(saved).forEach(function (k) {
      var bv = out[k], sv = saved[k];
      if (isPlainObject(bv) && isPlainObject(sv)) out[k] = mergeState(bv, sv);
      else if (sv !== undefined) out[k] = sv;
    });
    return out;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function deviceId() {
    if (!state.meta) state.meta = { deviceId: '', updatedAt: '' };
    if (!state.meta.deviceId) state.meta.deviceId = 'dev-' + Math.random().toString(36).slice(2, 10);
    return state.meta.deviceId;
  }
  function dayLog(key, create) {
    var k = key || todayKey();
    if (!state.logs[k]) {
      if (!create) return { hw: {}, ms: {}, prep: {}, chores: {}, hwSkipped: {}, prepSkipped: {}, prepBonus: false, allClearBonus: false, stars: 0 };
      state.logs[k] = { hw: {}, ms: {}, prep: {}, chores: {}, hwSkipped: {}, prepSkipped: {}, prepBonus: false, allClearBonus: false, stars: 0 };
    }
    var log = state.logs[k];
    if (!log.hw) log.hw = {};
    if (!log.ms) log.ms = {};
    if (!log.prep) log.prep = {};
    if (!log.chores) log.chores = {};
    if (!log.hwSkipped) log.hwSkipped = {};
    if (!log.prepSkipped) log.prepSkipped = {};
    if (log.stars == null) log.stars = 0;
    return log;
  }
  /* v30: 오늘만 건너뛴 항목(스킵) — 별 변화 없이 오늘 남은 개수에서 제외 */
  function isHwSkipped(log, id) { return !!(log && log.hwSkipped && log.hwSkipped[id]); }
  function isPrepSkipped(log, id) { return !!(log && log.prepSkipped && log.prepSkipped[id]); }
  function starBalance() { return Math.max(0, (state.stars.earned || 0) - (state.stars.spent || 0)); }
  /* v32: 날짜 이동 — 보너스 별을 그 날짜의 log.stars에 쌓기 위해 날짜 키를 받는다 */
  function validDayKey(k) { return (typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) ? k : ''; }
  /* v40: 별 사용 이력 — 모든 별 증감을 최근순으로 starLogs에 남긴다 */
  var STAR_LOG_MAX = 200;
  var STAR_CATS = {
    game: { label: '미니게임', emoji: '🎮' },
    gacha: { label: '캡슐', emoji: '🎰' },
    reward: { label: '보상', emoji: '🎁' },
    penalty: { label: '차감', emoji: '➖' },
    undo: { label: '취소', emoji: '↩️' },
    homework: { label: '숙제', emoji: '📝' },
    mission: { label: '할일', emoji: '✅' },
    chore: { label: '집안일', emoji: '🧹' },
    prep: { label: '준비물', emoji: '🎒' },
    bonus: { label: '보너스', emoji: '✨' },
    extra: { label: '추가포인트', emoji: '🌟' },
    gift: { label: '선물', emoji: '💝' }
  };
  function pushStarLog(amount, cat, reason) {
    amount = parseInt(amount, 10) || 0;
    if (!amount) return;
    if (!Array.isArray(state.starLogs)) state.starLogs = [];
    state.starLogs.unshift({
      id: uid('sl'),
      at: new Date().toISOString(),
      date: todayKey(),
      amount: amount,
      cat: cat || (amount < 0 ? 'spend' : 'earn'),
      reason: reason || '',
      balanceAfter: starBalance(),
      by: ui.momUnlocked ? '엄마' : '지훈'
    });
    if (state.starLogs.length > STAR_LOG_MAX) state.starLogs = state.starLogs.slice(0, STAR_LOG_MAX);
  }
  function addStars(n, forDay, cat, reason) {
    state.stars.earned = (state.stars.earned || 0) + n;
    if (n > 0) {
      var log = dayLog(validDayKey(forDay) || todayKey(), true);
      log.stars = (log.stars || 0) + n;
    }
    pushStarLog(n, cat, reason);
  }
  function takeStars(n, cat, reason) {
    state.stars.spent = (state.stars.spent || 0) + n;
    pushStarLog(-n, cat || 'spend', reason);
  }
  function unearn(n, forDay, cat, reason) {
    state.stars.earned = Math.max(0, (state.stars.earned || 0) - n);
    var log = dayLog(validDayKey(forDay) || todayKey(), true);
    log.stars = Math.max(0, (log.stars || 0) - n);
    pushStarLog(-n, cat, reason);
  }

  /* ─────────────────────────────────────────────
   * 3. 저장 · 동기화 연결 · v8 마이그레이션
   * ───────────────────────────────────────────── */
  var saveTimer = null;
  function save(opts) {
    opts = opts || {};
    if (!state.meta) state.meta = { deviceId: '', updatedAt: '' };
    state.meta.deviceId = deviceId();
    if (!opts.fromRemote) state.meta.updatedAt = new Date().toISOString();
    pruneLogs();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 공간 부족 */ }
    if (!opts.fromRemote && window.JiSync) window.JiSync.push(state);
  }
  function pruneLogs() {
    var keys = Object.keys(state.logs || {});
    if (keys.length <= 70) return;
    keys.sort();
    keys.slice(0, keys.length - 70).forEach(function (k) { delete state.logs[k]; });
  }
  function migrate(st) {
    if (!st || typeof st !== 'object') return st;
    if (!st.version || st.version < STATE_VERSION) {
      // v8: 기본 숙제에서 '한자'와 '영어 (맥시마 앱)' 제거 (기본 id만)
      if (Array.isArray(st.homeworks)) {
        st.homeworks = st.homeworks.filter(function (h) {
          return h && h.id !== 'hw-hanja' && h.id !== 'hw-english';
        });
      }
      st.version = STATE_VERSION;
    }
    return st;
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    var saved = null;
    if (raw) { try { saved = JSON.parse(raw); } catch (e) { saved = null; } }
    var wasOld = !!(saved && (!saved.version || saved.version < STATE_VERSION));
    state = migrate(mergeState(makeDefaults(), saved || {}));
    if (!state.meta || !state.meta.deviceId) {
      state.meta = state.meta || {};
      state.meta.deviceId = 'dev-' + Math.random().toString(36).slice(2, 10);
    }
    sanitize();
    if (wasOld) {
      // v7 → v8 마이그레이션 결과를 이 폰에만 조용히 저장 (원격으로 밀어 올리지 않음)
      pruneLogs();
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 못 해도 메모리 상태로 동작 */ }
    }
  }
  function sanitize() {
    ['homeworks', 'missions', 'chores', 'preps', 'rewards', 'schedule', 'specials', 'ideas', 'memos', 'shopHistory', 'rewardRequests', 'ruleSuggestions', 'rules', 'gameHistory', 'starGifts', 'starLogs'].forEach(function (k) {
      if (!Array.isArray(state[k])) state[k] = [];
    });
    (state.chores || []).forEach(function (c) {
      if (!c) return;
      c.stars = Math.max(1, Math.min(5, parseInt(c.stars, 10) || 1));
    });
    if (!state.cards || typeof state.cards !== 'object') state.cards = { owned: {}, draws: 0 };
    if (!state.cards.owned) state.cards.owned = {};
    if (!state.logs || typeof state.logs !== 'object') state.logs = {};
    Object.keys(state.logs).forEach(function (k) { dayLog(k, true); });
    if (!state.calendar) state.calendar = { holidays: [], vacations: [], reopen: '' };
    if (!Array.isArray(state.calendar.holidays)) state.calendar.holidays = [];
    if (!Array.isArray(state.calendar.vacations)) state.calendar.vacations = [];
    if (!state.stars) state.stars = { earned: 0, spent: 0 };
    state.pin = String(state.pin || '0000').replace(/\D/g, '').slice(0, 4) || '0000';
    state.cardCost = Math.max(1, Math.min(99, parseInt(state.cardCost, 10) || 3));
    state.gameCost = Math.max(1, Math.min(99, parseInt(state.gameCost, 10) || 2));
    state.gameLock = state.gameLock !== false;
    if (!state.gameProgress || typeof state.gameProgress !== 'object') state.gameProgress = {};
    state.gameProgress.sudoku = Math.max(1, Math.min(3, parseInt(state.gameProgress.sudoku, 10) || 1));
    state.gameProgress.nonogram = Math.max(1, Math.min(3, parseInt(state.gameProgress.nonogram, 10) || 1));
    if (state.mobBattle && (typeof state.mobBattle !== 'object' || !Array.isArray(state.mobBattle.mobs) || !(state.mobBattle.remainingMs > 0))) state.mobBattle = null;
    if (!Array.isArray(state.cheers)) state.cheers = [];
  }

  window.JBData = {
    getState: function () { return state; },
    getUi: function () { return ui; },
    replaceState: function (remote) {
      state = migrate(mergeState(makeDefaults(), remote || {}));
      sanitize();
      save({ fromRemote: true });
      render();
      toast('엄마 폰에서 바뀐 내용을 받았어요');
    },
    onStatus: function (st) { updateSyncBadge(st); }
  };

  /* ─────────────────────────────────────────────
   * 4. 날짜 · 오늘 계산
   * ───────────────────────────────────────────── */
  function isHoliday(key) {
    return (state.calendar.holidays || []).some(function (h) { return h.date === key; });
  }
  function holidayLabel(key) {
    var h = (state.calendar.holidays || []).filter(function (x) { return x.date === key; })[0];
    return h ? h.label : '';
  }
  function vacationOn(key) {
    return (state.calendar.vacations || []).filter(function (v) {
      return key >= v.from && key <= v.to;
    })[0] || null;
  }
  function schoolOff(key) {
    return isHoliday(key) || !!vacationOn(key);
  }
  function schoolNote(key) {
    var hol = holidayLabel(key);
    if (hol) return { label: '휴일', text: '학교 쉬는 날 · ' + hol };
    var vac = vacationOn(key);
    if (vac) {
      var reopen = state.calendar.reopen ? ' · 개학 ' + kurz(state.calendar.reopen) : '';
      return { label: '방학', text: vac.label + ' 중' + reopen };
    }
    return null;
  }
  function kurz(key) {
    if (!key) return '';
    var p = String(key).split('-');
    return parseInt(p[1], 10) + '/' + parseInt(p[2], 10);
  }
  function schFor(dateKey, wd, opts) {
    opts = opts || {};
    var timetable = !!opts.timetable;
    return (state.schedule || []).filter(function (s) {
      if (!s || !Array.isArray(s.days)) return false;
      if (timetable) {
        if (isHoliday(dateKey)) return false;
        if (s.restFrom && s.restTo && dateKey >= s.restFrom && dateKey <= s.restTo) return false;
        if (s.startDate && dateKey < s.startDate) return false;
        if (s.endDate && dateKey > s.endDate) return false;
        if (Array.isArray(s.skipDates) && s.skipDates.indexOf(dateKey) >= 0) return false;
        return s.days.indexOf(wd) >= 0;
      }
      if (isHoliday(dateKey)) return false;
      if (s.kind === 'school' && schoolOff(dateKey)) return false;
      if (s.restFrom && s.restTo && dateKey >= s.restFrom && dateKey <= s.restTo) return false;
      if (s.startDate && dateKey < s.startDate) return false;
      if (s.endDate && dateKey > s.endDate) return false;
      if (Array.isArray(s.skipDates) && s.skipDates.indexOf(dateKey) >= 0) return false;
      return s.days.indexOf(wd) >= 0;
    }).sort(function (a, b) {
      var am = minutesOf(a.start), bm = minutesOf(b.start);
      if (am == null && bm == null) return 0;
      if (am == null) return 1;
      if (bm == null) return -1;
      return am - bm;
    });
  }
  function itemsForKey(key) { var k = validDayKey(key) || todayKey(); return schFor(k, parseYmd(k).getDay()); }
  function itemsToday() { return schFor(todayKey(), now().getDay()); }
  function todayKinds() {
    var k = {};
    itemsToday().forEach(function (it) { k[it.kind] = true; });
    return k;
  }
  function prepsFor(key) {
    var wd = parseYmd(key).getDay();
    var todays = schFor(key, wd);
    var kinds = {};
    todays.forEach(function (it) { kinds[it.kind] = true; });
    // '매일 챙길 것(always)'은 그날 학교·학원 일정이 있는 날에만 보여요 (휴일·주말 등 쉬는 날엔 숨김)
    var hasAnySchedule = todays.length > 0;
    var list = (state.preps || []).filter(function (p) {
      if (!p) return false;
      if (p.when === 'always') return hasAnySchedule;
      return !!kinds[p.when];
    });
    // v30: 오늘 비·눈·소나기 예보(state.weather)면 '우산'을 자동으로 1개 추가 (이미 우산 항목이 있으면 중복 금지)
    if (key === todayKey() && hasAnySchedule && weatherRain()) {
      var hasUmbrella = list.some(function (p) {
        return /우산/.test(String(p.title || '')) || /umbrella/i.test(String(p.id || ''));
      });
      if (!hasUmbrella) list = list.concat([{ id: 'auto-rain-umbrella', title: '우산', when: 'always', auto: true }]);
    }
    return list;
  }
  function prepsToday() { return prepsFor(todayKey()); }
  function homeworkFor(key) {
    var k = key || todayKey();
    var wd = parseYmd(k).getDay();
    return (state.homeworks || []).filter(function (h) {
      if (!h) return false;
      if (h.once) return h.date === k;
      return Array.isArray(h.days) && h.days.indexOf(wd) >= 0;
    });
  }
  function homeworkToday(key) { return homeworkFor(key || todayKey()); }
  function missionsFor(key) {
    var k = key || todayKey();
    var wd = parseYmd(k).getDay();
    return (state.missions || []).filter(function (m) {
      if (!m) return false;
      if (m.once) return m.date === k;
      return Array.isArray(m.days) && m.days.indexOf(wd) >= 0;
    });
  }
  function missionsToday(key) { return missionsFor(key || todayKey()); }
  function dday(dateKey) {
    var a = parseYmd(todayKey()), b = parseYmd(dateKey);
    return Math.round((b - a) / 86400000);
  }

  /* v32: 숙제 & 할일 탭 날짜 이동 — 보는 날짜('' = 오늘) */
  function hwViewKey() { return validDayKey(ui.hwDate) || todayKey(); }
  /* v35: 일정 탭 날짜 이동 — 보는 날짜('' = 오늘) */
  function schViewKey() { return validDayKey(ui.schDate) || todayKey(); }
  function prepViewKey() { return ui.view === 'schedule' ? schViewKey() : todayKey(); }
  function dayDiff(key) { return Math.round((parseYmd(key) - parseYmd(todayKey())) / 86400000); }
  function shiftDayKey(key, delta) {
    var d = parseYmd(key);
    d.setDate(d.getDate() + delta);
    return ymd(d);
  }

  /* ─────────────────────────────────────────────
   * 5. 하루 목표 · 올클리어 계산
   * ───────────────────────────────────────────── */
  function dayTargets(key) {
    var hw = homeworkFor(key), ms = missionsFor(key), pr = prepsFor(key);
    return { hw: hw, ms: ms, preps: pr, total: hw.length + ms.length + pr.length };
  }
  function dayAllDone(key) {
    var t = dayTargets(key);
    if (!t.total) return false;
    var log = state.logs && state.logs[key];
    if (!log) return false;
    var hwOk = t.hw.every(function (h) { return (log.hw && log.hw[h.id]) || isHwSkipped(log, h.id); });
    var msOk = t.ms.every(function (m) { return log.ms && log.ms[m.id]; });
    var prOk = t.preps.every(function (p) { return (log.prep && log.prep[p.id]) || isPrepSkipped(log, p.id); });
    return hwOk && msOk && prOk;
  }
  function isDayClear(key) {
    var log = state.logs && state.logs[key];
    if (log && log.allClearBonus) return true;
    return dayAllDone(key);
  }
  function checkAllClear(forDay) {
    var key = validDayKey(forDay) || todayKey();
    var log = dayLog(key, true);
    if (log.allClearBonus) return false;
    if (!dayAllDone(key)) return false;
    log.allClearBonus = true;
    log.allClearAt = new Date().toISOString();
    addStars(1, key, 'bonus', '하루 올클리어 보너스');
    return true;
  }
  function hwLeftFor(key) {
    var log = dayLog(key || todayKey(), false);
    return homeworkFor(key || todayKey()).filter(function (h) { return !log.hw[h.id] && !isHwSkipped(log, h.id); }).length;
  }
  function hwLeftToday() {
    return hwLeftFor(todayKey());
  }
  function gameOpen() {
    /* v38: 엄마 모드에서는 숙제 완료 여부와 상관없이 게임을 항상 열어 준다 */
    if (ui.momUnlocked) return true;
    if (!state.gameLock) return true;
    return hwLeftToday() === 0;
  }
  /* v32: 오늘 받은 선물 별 + 승인된 추가 포인트 별 — 오늘 모은 별 목표치에 함께 포함 */
  /* v35: 임의 날짜에 받은 보너스 별(별 선물 + 추가 포인트) */
  function bonusStarsOn(key) {
    var k = validDayKey(key) || todayKey(), s = 0;
    (state.starGifts || []).forEach(function (g) {
      if (!g) return;
      var d = g.date || String(g.createdAt || '').slice(0, 10);
      if (d === k) s += Math.max(0, parseInt(g.stars, 10) || 0);
    });
    var log = state.logs && state.logs[k];
    if (log && log.extraPoints) {
      Object.keys(log.extraPoints).forEach(function (x) { s += Math.max(0, parseInt(log.extraPoints[x], 10) || 0); });
    }
    return s;
  }
  function bonusStarsToday() { return bonusStarsOn(todayKey()); }
  /* v35: 임의 날짜에 모을 수 있는 별 최대치 */
  function possibleFor(key, extraStars) {
    var k = validDayKey(key) || todayKey();
    var log = dayLog(k, false);
    var hwN = homeworkFor(k).filter(function (h) { return !isHwSkipped(log, h.id); }).length;
    var msN = missionsFor(k).length;
    var prepN = prepsFor(k).filter(function (p) { return !isPrepSkipped(log, p.id); }).length;
    var prepBonus = prepN ? 1 : 0;
    var clearBonus = (hwN + msN + prepN) ? 1 : 0;
    var chN = (state.chores || []).reduce(function (s, c) { return s + Math.max(1, parseInt(c.stars, 10) || 1); }, 0);
    return hwN + msN + prepBonus + clearBonus + chN + (extraStars || 0);
  }
  function todayPossible(extraStars) { return possibleFor(todayKey(), extraStars); }
  function logHasActivity(log) {
    if (!log) return false;
    if ((log.stars || 0) > 0) return true;
    if (log.allClearBonus) return true;
    var any = function (o) { return o && Object.keys(o).some(function (k) { return o[k]; }); };
    return any(log.hw) || any(log.ms) || any(log.prep) || any(log.chores) || any(log.hwSkipped) || any(log.prepSkipped);
  }
  function latestRecordDay() {
    var today = todayKey();
    var keys = Object.keys(state.logs || {}).filter(function (k) {
      return k <= today && logHasActivity(state.logs[k]);
    }).sort();
    if (keys.length) return keys[keys.length - 1];
    return today;
  }

  /* ─────────────────────────────────────────────
   * 6. 화면 공통(토스트 · 컨페티 · 시트)
   * ───────────────────────────────────────────── */
  function toast(msg, gold) {
    var root = document.getElementById('toastRoot');
    if (!root) return;
    while (root.children.length >= 2) root.removeChild(root.firstChild);
    var el = document.createElement('div');
    el.className = 'toast' + (gold ? ' is-gold' : '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(function () { el.remove(); }, 320);
    }, 2200);
  }

  var CONFETTI_COLORS = ['#60A5FA', '#BAE0FF', '#3B82F6', '#FBBF24', '#FFFFFF'];
  function confetti(x, y, count) {
    var fx = document.getElementById('fx');
    if (!fx) return;
    var n = count || 18;
    x = (x == null) ? window.innerWidth / 2 : x;
    y = (y == null) ? window.innerHeight * 0.35 : y;
    for (var i = 0; i < n; i++) {
      var p = document.createElement('span');
      p.className = 'confetti';
      var size = 6 + Math.random() * 7;
      p.style.left = (x - 4) + 'px';
      p.style.top = (y - 4) + 'px';
      p.style.width = size + 'px';
      p.style.height = (size * 1.4) + 'px';
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.style.setProperty('--dx', (Math.random() * 220 - 110).toFixed(0) + 'px');
      p.style.setProperty('--dy', (90 + Math.random() * 190).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() * 520 - 260).toFixed(0) + 'deg');
      p.style.setProperty('--dur', (0.8 + Math.random() * 0.6).toFixed(2) + 's');
      fx.appendChild(p);
      (function (node) { setTimeout(function () { node.remove(); }, 1600); })(p);
    }
  }
  function burstFrom(el) {
    if (!el || !el.getBoundingClientRect) { confetti(); return; }
    var r = el.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height / 2, 16);
  }

  function closeSheet() {
    var root = document.getElementById('sheetRoot');
    if (!root) return;
    var back = root.querySelector('.sheet-backdrop');
    var sheet = root.querySelector('.sheet');
    if (back) back.classList.remove('is-open');
    if (sheet) sheet.classList.remove('is-open');
    /* v32: 바로 뒤에 다른 시트(PIN 뒤 별 선물 시트 등)가 열렸으면 그 시트를 지우지 않음 */
    setTimeout(function () {
      if (root && (!sheet || root.contains(sheet)) && !root.querySelector('.sheet.is-open')) root.innerHTML = '';
    }, 230);
    ui.sheet = null;
  }
  function openSheet(html, opts) {
    opts = opts || {};
    var root = document.getElementById('sheetRoot');
    if (!root) return;
    root.innerHTML =
      '<div class="sheet-backdrop" data-act="close-sheet"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true">' +
        '<div class="sheet-grab"></div>' +
        html +
      '</div>';
    var back = root.querySelector('.sheet-backdrop');
    var sheet = root.querySelector('.sheet');
    requestAnimationFrame(function () {
      back.classList.add('is-open');
      sheet.classList.add('is-open');
      if (opts.focus) {
        var el = root.querySelector(opts.focus);
        if (el) setTimeout(function () { el.focus(); }, 260);
      }
    });
    ui.sheet = opts.name || 'sheet';
  }
  function sheetHead(title, sub) {
    return '<div class="sheet-head"><div><h2 class="sheet-title">' + esc(title) + '</h2>' +
      (sub ? '<p class="sheet-sub">' + esc(sub) + '</p>' : '') +
      '</div><button class="sheet-close" data-act="close-sheet" aria-label="닫기">✕</button></div>';
  }

  /* ─────────────────────────────────────────────
   * 7. 아이콘
   * ───────────────────────────────────────────── */
  var ICON = {
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3.5v3M16 3.5v3M3.5 10h17"/><circle cx="8.5" cy="14" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="14" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="14" r="1.1" fill="currentColor" stroke="none"/></svg>',
    homework: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h7.5L19 8v12.5H7z"/><path d="M14 3.5V8h5"/><path d="M9.5 13.5l1.8 1.8 3.4-3.6"/></svg>',
    mission: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.7 5.4 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 6.8"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.9 5.9 6.5 1-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.7l6.5-1z"/></svg>',
    backpack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8.5V7a5 5 0 0110 0v1.5"/><rect x="4.5" y="8.5" width="15" height="12" rx="3"/><path d="M9 13h6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4.5-1L20 7.5 16.5 4 5 15.5z"/><path d="M14.5 6l3.5 3.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
  };

  /* ─────────────────────────────────────────────
   * 8. 내비게이션 · 뼈대 렌더
   * ───────────────────────────────────────────── */
  function pendingCounts() {
    var log = dayLog(todayKey(), false);
    var preps = prepsToday().filter(function (p) { return !isPrepSkipped(log, p.id); });
    var prepLeft = preps.filter(function (p) { return !log.prep[p.id]; }).length;
    var hw = homeworkToday().filter(function (h) { return !isHwSkipped(log, h.id); });
    var hwLeft = hw.filter(function (h) { return !log.hw[h.id]; }).length;
    var ms = missionsToday();
    var msLeft = ms.filter(function (m) { return !log.ms[m.id]; }).length;
    return {
      prepLeft: prepLeft, prepTotal: preps.length,
      hwLeft: hwLeft, hwTotal: hw.length,
      msLeft: msLeft, msTotal: ms.length,
      todoLeft: hwLeft + msLeft
    };
  }

  function renderNav() {
    var nav = document.getElementById('mainNav');
    if (!nav) return;
    var c = pendingCounts();
    var bal = starBalance();
    var open = gameOpen();
    var tabs = [
      { id: 'schedule', label: '일정', icon: ICON.calendar, left: c.prepLeft, word: '준비물', badge: String(c.prepLeft) },
      { id: 'homework', label: '숙제', icon: ICON.homework, left: c.todoLeft, word: '할 일', badge: String(c.todoLeft) },
      { id: 'mission', label: '미션', icon: ICON.mission, badge: '★' + bal, sub: open ? (ui.momUnlocked ? '엄마 모드' : '게임 열림!') : '숙제 끝나면!', starBadge: true }
    ];
    nav.innerHTML = tabs.map(function (t) {
      var active = ((t.id === 'schedule' && (ui.view === 'schedule' || ui.view === 'weekly' || ui.view === 'calendar')) ||
        (t.id === 'homework' && ui.view === 'homework') ||
        (t.id === 'mission' && (ui.view === 'mission' || ui.view === 'game'))) ? ' is-active' : '';
      var zero = !t.starBadge && t.left === 0;
      var sub = t.starBadge ? t.sub : (zero ? '다 했어요' : t.word + ' ' + t.left + '개 남음');
      return '<button class="quad-btn' + active + '" data-act="tab" data-tab="' + t.id + '" aria-label="' + esc(t.label) + '">' +
        '<span class="quad-badge' + (zero ? ' is-zero' : '') + (t.starBadge ? ' is-star' : '') + '">' + (t.starBadge ? esc(t.badge) : (zero ? '✓' : t.badge)) + '</span>' +
        '<span class="quad-icon">' + t.icon + '</span>' +
        '<span class="quad-label">' + esc(t.label) + '</span>' +
        '<span class="quad-sub">' + esc(sub) + '</span>' +
        '</button>';
    }).join('');
  }

  var rendering = false;
  var renderAgain = false;
  function render() {
    if (rendering) { renderAgain = true; return; }
    rendering = true;
    try {
      paint();
    } finally {
      rendering = false;
    }
    if (renderAgain) { renderAgain = false; render(); }
  }

  function paint() {
    var label = document.getElementById('todayLabel');
    if (label) {
      var d = now();
      label.textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAY_LONG[d.getDay()];
    }
    renderNav();
    var root = document.getElementById('viewRoot');
    if (!root) return;
    var html = '';
    if (ui.view === 'schedule') html = viewSchedule();
    else if (ui.view === 'homework') html = viewHomework();
    else if (ui.view === 'mission') html = viewMission();
    else if (ui.view === 'weekly') html = viewWeekly();
    else if (ui.view === 'calendar') html = viewCalendar();
    else if (ui.view === 'game') html = viewGame();
    else if (ui.view === 'mom') html = viewMom();
    else html = viewSchedule();
    root.innerHTML = html;
    /* v34: 몹 배틀은 화면을 다시 그리지 않고 DOM을 직접 움직여요 */
    if (ui.view === 'game' && ui.game && ui.game.type === 'mob' && ui.game.phase === 'play') mobMount();
    else mobStopLoop();
    updateSyncBadge();
  }

  /* ─────────────────────────────────────────────
   * 9. 일정(오늘) 화면
   * ───────────────────────────────────────────── */
  function greeting() {
    var h = now().getHours();
    if (h < 6) return '지훈아, 아직 밤이야 🌙';
    if (h < 11) return '지훈아, 좋은 아침이야! ☀️';
    if (h < 17) return '지훈아, 좋은 오후야! ✨';
    if (h < 21) return '지훈아, 오늘도 잘하고 있어! 👍';
    return '지훈아, 오늘 하루 수고했어 🌙';
  }

  function starGaugeHTML() {
    var log = dayLog(todayKey(), false);
    var possible = todayPossible(bonusStarsToday());
    var earned = log.stars || 0;
    if (possible < earned) possible = earned;
    var pct = possible ? Math.min(100, Math.round(earned / possible * 100)) : 0;
    var gold = possible > 0 && earned >= possible;
    return '<div class="star-gauge">' +
      '<div class="gauge-top"><span class="gauge-label">오늘 모은 별</span>' +
      '<span class="gauge-value">★ ' + earned + ' / ' + possible + '</span></div>' +
      '<div class="gauge-track"><div class="gauge-fill' + (gold ? ' is-gold' : '') + '" style="width:' + pct + '%"></div></div>' +
      '</div>';
  }

  function itemsWithState() {
    var list = itemsToday();
    var nowMin = now().getHours() * 60 + now().getMinutes();
    var nextMarked = false;
    return list.map(function (it) {
      var s = minutesOf(it.start), e = minutesOf(it.end) || (s != null ? s + 90 : null);
      var cls = '', badge = '';
      if (s != null && e != null) {
        if (nowMin >= s && nowMin <= e) { cls = ' is-now'; badge = '<span class="badge badge-now">지금</span>'; }
        else if (nowMin > e) { cls = ' is-past'; }
        else if (!nextMarked) { nextMarked = true; badge = '<span class="badge badge-next">다음</span>'; }
      } else if (!nextMarked) { nextMarked = true; badge = '<span class="badge badge-next">다음</span>'; }
      return { it: it, cls: cls, badge: badge };
    });
  }

  function timelineHTML() {
    var rows = itemsWithState().slice();
    var tKey = todayKey();
    var todaySpecials = (state.specials || []).filter(function (sp) { return sp && sp.date === tKey; });
    todaySpecials.forEach(function (sp) {
      var st = (sp.time || '').match(/\d{1,2}:\d{2}/);
      var en = (sp.time || '').match(/~\s*(\d{1,2}:\d{2})/);
      var bStyle = 'background:#ffedd5;color:#9a3412', bLabel = '행사';
      if (/생일|🎂/.test(sp.title)) { bStyle = 'background:#fce7f3;color:#be185d'; bLabel = '🎂 생일'; }
      rows.push({
        it: { title: sp.title, start: st ? st[0] : (sp.time || '오늘'), end: en ? en[1] : '', back: '', place: '', memo: sp.memo || '' },
        cls: ' is-special',
        badge: '<span class="badge" style="' + bStyle + '">' + bLabel + '</span>'
      });
    });
    rows.sort(function (a, b) {
      var am = minutesOf(a.it.start), bm = minutesOf(b.it.start);
      if (am == null && bm == null) return 0;
      if (am == null) return -1;
      if (bm == null) return 1;
      return am - bm;
    });
    var note = schoolNote(tKey);
    var head = '';
    if (note) {
      head = '<div class="rest-note" style="background:#EEF6FF;border-color:#D5E9FF;color:#1D4ED8">' +
        '<span>🏫</span><span>' + esc(note.text) + '</span></div>';
    }
    if (!rows.length) {
      return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">📅</span>오늘 일정</h2></div>' +
        head + '<p class="empty">오늘은 학원 일정이 없어요. 집에서 푹 쉬어요!</p></div>';
    }
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">📅</span>오늘 일정</h2>' +
      '<span class="card-sub">' + rows.length + '개</span></div>' + head +
      '<div class="timeline">' + rows.map(function (r) {
        var it = r.it;
        var time = it.start ? esc(it.start) : '—';
        var tail = '';
        if (it.end) tail = '~' + it.end;
        if (it.back) tail = (tail ? tail + ' · ' : '') + '귀가 ' + it.back;
        var sub = [it.place, it.start && it.end ? it.start + '~' + it.end : ''].filter(Boolean).join(' · ');
        return '<div class="tl-item' + r.cls + '">' +
          '<div class="tl-time">' + time + (tail ? '<small>' + esc(tail) + '</small>' : '') + '</div>' +
          '<div class="tl-body">' +
            '<p class="tl-title">' + esc(it.title) + ' ' + r.badge + '</p>' +
            (sub ? '<p class="tl-sub">' + esc(sub) + '</p>' : '') +
            (it.memo ? '<p class="tl-memo">' + esc(it.memo) + '</p>' : '') +
          '</div></div>';
      }).join('') + '</div></div>';
  }

  /* ── 준비물 (v8: 소그룹 개편 · v26: 브리핑 카드 안으로 통합 · v30: 항목별 스킵 버튼 · v35: 날짜별) ── */
  function prepBodyHTML(key) {
    var k = validDayKey(key) || todayKey();
    var isToday = k === todayKey();
    var dayWord = isToday ? '오늘' : kurz(k);
    var allList = prepsFor(k);
    var log = dayLog(k, false);
    var skipList = allList.filter(function (p) { return isPrepSkipped(log, p.id); });
    var list = allList.filter(function (p) { return !isPrepSkipped(log, p.id); });
    var done = list.filter(function (p) { return log.prep[p.id]; }).length;
    var all = list.length > 0 && done === list.length;
    var alwaysItems = list.filter(function (p) { return p.when === 'always'; });
    var schoolItems = list.filter(function (p) { return p.when === 'school'; });
    var academyItems = list.filter(function (p) { return p.when !== 'always' && p.when !== 'school'; });

    function rowHTML(p, sub) {
      var on = !!log.prep[p.id];
      return '<div class="prep-line">' +
        '<button class="check-row prep-row' + (on ? ' is-done' : '') + '" data-act="prep" data-id="' + esc(p.id) + '">' +
        '<span class="check-box">' + ICON.check + '</span>' +
        '<span class="check-text"><span class="check-title">' + esc(p.title) + '</span>' +
        '<span class="check-sub">' + esc(sub) + '</span></span></button>' +
        (on ? '' : '<button class="skip-btn" data-act="prep-skip" data-id="' + esc(p.id) + '" aria-label="' + esc(p.title) + ' ' + (isToday ? '오늘은' : '이 날은') + ' 건너뛰기">스킵</button>') +
        '</div>';
    }
    function groupHTML(emoji, title, items, subFn) {
      if (!items.length) return '';
      var gDone = items.filter(function (p) { return log.prep[p.id]; }).length;
      return '<div class="prep-group" data-group="' + esc(title) + '">' +
        '<div class="prep-group-title"><span class="pg-emoji">' + emoji + '</span><span class="pg-name">' + esc(title) + '</span>' +
        '<span class="pg-count">' + gDone + ' / ' + items.length + '</span></div>' +
        items.map(function (p) { return rowHTML(p, subFn(p)); }).join('') +
        '</div>';
    }

    var groups = groupHTML('💧', '매일 챙길 것', alwaysItems, function (p) { return p.id === 'auto-rain-umbrella' ? '비·눈 예보 · 오늘 꼭 챙겨요 ☔' : '매일 챙겨요'; }) +
      groupHTML('🏫', '학교 준비물', schoolItems, function () { return '학교 갈 때 챙겨요'; }) +
      groupHTML('🎒', '학원 준비물', academyItems, function (p) { return (KIND_LABEL[p.when] || '학원') + ' 갈 때'; });

    var skippedHTML = skipList.length ? '<div class="skipped-note"><span class="skipped-tag">스킵됨</span>' +
      skipList.map(function (p) {
        return '<button class="skipped-chip" data-act="prep-unskip" data-id="' + esc(p.id) + '" aria-label="' + esc(p.title) + ' 스킵 되돌리기">' + esc(p.title) + ' · 되돌리기 ↩</button>';
      }).join('') + '</div>' : '';

    return '<div class="card-head"><h2 class="card-title"><span class="emo">🎒</span>' + (isToday ? '오늘의 준비물' : esc(dayWord) + ' 준비물') + '</h2>' +
      (list.length ? '<span class="card-sub">' + done + ' / ' + list.length + '</span>' : '') + '</div>' +
      (all ? '<div class="allclear" style="padding:14px;margin-bottom:12px"><h3 style="font-size:18px">스스로 준비 완료! 멋져요 👍</h3>' +
        '<p>' + (log.prepBonus ? '보너스 별도 받았어요 ⭐' : '') + '</p></div>' : '') +
      (list.length ? groups : (allList.length ? '<p class="brief-empty prep-empty">' + dayWord + ' 준비물은 모두 스킵했어요</p>' : '<p class="brief-empty prep-empty">' + (isToday ? '오늘 준비물 없음' : '이 날 준비물 없음') + '</p>')) +
      skippedHTML +
      (list.length ? '<p class="hint" style="margin-top:8px">다 챙기면 보너스 별 +1 ⭐ (하루 한 번)</p>' : '');
  }

  function prepSectionHTML() {
    return '<div class="card prep-card">' + prepBodyHTML() + '</div>';
  }

  function cheerCardHTML() {
    var list = state.cheers || [];
    var latest = list[0];
    var body = latest
      ? '<div class="cheer-msg"><strong>' + esc(latest.author || '엄마') + '</strong> ' + esc(latest.text) + '</div>'
      : '<div class="cheer-msg cheer-empty">첫 응원 메시지를 남겨 주세요!</div>';
    return '<div class="card cheer-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:#F0F7FF;border:1.5px solid #CFE4FF;">' +
      '<div style="min-width:0;flex:1;">' +
        '<div style="font-size:12px;font-weight:700;color:#2563EB;margin-bottom:4px;">💌 오늘의 응원 한마디' + (list.length > 1 ? ' (' + list.length + ')' : '') + '</div>' +
        body +
      '</div>' +
      '<button class="btn btn-soft" style="flex-shrink:0;padding:10px 12px;font-size:13px;" data-act="cheer-sheet">응원 남기기</button>' +
    '</div>';
  }

  function monthEntryHTML() {
    var latest = latestRecordDay();
    var log = state.logs[latest];
    var stars = log ? (log.stars || 0) : 0;
    return '<button class="month-entry" data-act="cal-open">' +
      '<span class="month-entry-ico" aria-hidden="true">🗓️</span>' +
      '<span class="month-entry-text"><b>한 달 모아보기</b>' +
      '<small>별 보드 달력 · 올클리어 도장 · 오늘까지 ★' + stars + '</small></span>' +
      '<span class="month-entry-arrow" aria-hidden="true">›</span></button>';
  }

  /* ─────────────────────────────────────────────
   * 9-B. v28 일정 탭 (브리핑+준비물 · 별 보드 달력 · 가족 보드 · 1줄 새 소식 띠)
   * ───────────────────────────────────────────── */
  function hasBatchim(s) {
    var t = String(s || '').replace(/\s+$/, '');
    if (!t) return false;
    var c = t.charCodeAt(t.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return false;
    return (c - 0xAC00) % 28 !== 0;
  }

  /* v30: 날씨 값(숫자/문자)을 'n°' 형태로 */
  function tempVal(v) {
    if (v === undefined || v === null || v === '') return '';
    var s = String(v).trim();
    if (!s) return '';
    if (/^-?\d+(\.\d+)?$/.test(s)) return s + '°';
    return s;
  }
  /* v30: state.weather에 비·눈·소나기 예보가 있으면 true ('우산' 자동 준비물용) */
  function weatherRain() {
    var w = state && state.weather;
    if (!w) return false;
    if (typeof w === 'string') return /비|눈|소나기/.test(w);
    if (typeof w === 'object') {
      if (w.rain === true || w.snow === true || w.rain === 'true' || w.snow === 'true') return true;
      var txt = [w.summary, w.desc, w.sky, w.condition].join(' ');
      return /비|눈|소나기/.test(txt);
    }
    return false;
  }
  /* 날씨 (v30): low/high 있으면 '{최저}° / {최고}° · {요약}', temp 단독도 호환. 없으면 계절 한 줄(추운 겨울날 🧣) */
  function weatherInfo() {
    var w = state && state.weather;
    if (typeof w === 'string' && w.trim()) return { has: true, summary: w.trim(), shortLine: w.trim() };
    if (w && typeof w === 'object') {
      var sky = String(w.summary || w.desc || w.sky || w.condition || '').trim();
      var tempTxt = '';
      var lowT = tempVal(w.low), highT = tempVal(w.high);
      if (lowT || highT) {
        tempTxt = (lowT && highT) ? (lowT + ' / ' + highT) : (lowT || highT);
      } else if (w.temp !== undefined && w.temp !== null && w.temp !== '') {
        tempTxt = String(w.temp).trim();
        if (!/[도°]/.test(tempTxt)) tempTxt += '°';
      }
      var parts = [];
      if (tempTxt) parts.push(tempTxt);
      if (sky) parts.push(sky);
      var line = parts.join(' · ');
      if (!line) line = String(w.tip || w.text || w.message || w.line || '').trim();
      if (line) return { has: true, summary: sky || line, shortLine: line };
    }
    var m = now().getMonth() + 1;
    if (m === 12 || m <= 2) return { has: false, summary: '겨울 날씨', shortLine: '추운 겨울날 🧣' };
    if (m >= 6 && m <= 8) return { has: false, summary: '여름 날씨', shortLine: '더운 여름날 🧊' };
    return { has: false, summary: '좋은 날씨', shortLine: '좋은 날씨 ☀️' };
  }

  /* v31: 쉬는 날 놀이 제안 한 줄 — 비·눈 / 추운 날 / 맑고 포근한 날 + 날짜로 매일 바뀜 */
  function restPlayLine() {
    var w = state && state.weather;
    var low = null, high = null;
    if (w && typeof w === 'object') {
      if (w.low !== undefined && w.low !== null && w.low !== '') low = parseFloat(w.low);
      if (w.high !== undefined && w.high !== null && w.high !== '') high = parseFloat(w.high);
      if (isNaN(low)) low = null;
      if (isNaN(high)) high = null;
    }
    var pool;
    if (weatherRain()) {
      pool = [
        '빨리 숙제 끝내고 집에서 영화나 보드게임 어때?',
        '비·눈 오는 날! 숙제 후 포근하게 레고 놀이 어때?'
      ];
    } else if ((low !== null && low <= 0) || (high !== null && high <= 5)) {
      pool = [
        '빨리 숙제 끝내고 따뜻하게 옷 입고 잠깐 놀자!',
        '숙제 후 레고랑 보드게임 한 판 어때?'
      ];
    } else {
      pool = [
        '빨리 숙제 끝내고 놀자! 자전거 타는 건 어때?',
        '숙제 끝내고 공원에서 신나게 뛰어놀자!',
        '오늘은 숙제 싹 끝내고 자전거 타러 가 볼까?'
      ];
    }
    var p = String(todayKey()).split('-');
    var seed = (parseInt(p[0], 10) || 0) * 372 + (parseInt(p[1], 10) || 0) * 31 + (parseInt(p[2], 10) || 0);
    return pool[seed % pool.length];
  }

  /* 다정한 자동 인사 (v27: 문장마다 줄바꿈 <br>, v31: 쉬는 날엔 날씨 맞춤 놀이 제안 · v35: 날짜 인자) */
  function briefGreetHTML(key) {
    var k = validDayKey(key) || todayKey();
    var isToday = k === todayKey();
    var diff = dayDiff(k);
    var items = isToday ? itemsToday() : itemsForKey(k);
    var specs = (state.specials || []).filter(function (sp) { return sp && sp.date === k; });
    var names = [];
    var hasSchool = items.some(function (it) { return it.kind === 'school'; });
    if (hasSchool) names.push('학교');
    items.forEach(function (it) {
      if (it.kind === 'school') return;
      var t = String(it.title || '').trim();
      if (t && names.indexOf(t) < 0) names.push(t);
    });
    specs.forEach(function (sp) {
      var t = String(sp.title || '').trim();
      if (t && names.indexOf(t) < 0) names.push(t);
    });
    /* 오늘 아님: '내일은' / '어제는' / '12/31엔' */
    var dayWord = diff === 0 ? '오늘은' : (diff === -1 ? '어제는' : (diff === 1 ? '내일은' : esc(kurz(k)) + '엔'));
    if (!names.length) {
      if (isToday) return '지훈아!<br>오늘은 신나는 쉬는 날이야❤️<br>' + esc(restPlayLine());
      return '지훈아!<br>' + dayWord + ' 신나는 쉬는 ' + (diff === -1 ? '날이었어❤️' : '날이야❤️');
    }
    var core;
    if (names.length === 1) core = names[0];
    else if (names.length === 2) core = names[0] + '랑 ' + names[1];
    else if (names.length === 3) core = names.join(', ');
    else core = names.slice(0, 3).join(', ') + ' 등';
    if (!isToday) return '지훈아!<br>' + dayWord + ' ' + esc(core) + (hasBatchim(core) ? '이' : '가') + (diff === -1 ? ' 있는 날이었어❤️' : ' 있는 날이야❤️');
    return '지훈아!<br>오늘은 ' + esc(core) + (hasBatchim(core) ? '이' : '가') + ' 있는 날이야❤️<br>' + esc(weatherInfo().shortLine);
  }

  /* 날씨 · 일정 요약 브리핑 (그 날짜의 시간순 일정, 없으면 1줄 안내) — v35: 날짜 인자 */
  function briefingScheduleHTML(key) {
    var k = validDayKey(key) || todayKey();
    var isToday = k === todayKey();
    var rows = isToday
      ? itemsWithState().slice()
      : itemsForKey(k).map(function (it) { return { it: it, cls: '', badge: '' }; });
    var specs = (state.specials || []).filter(function (sp) { return sp && sp.date === k; });
    specs.forEach(function (sp) {
      var st = (sp.time || '').match(/\d{1,2}:\d{2}/);
      rows.push({
        it: { title: sp.title, start: st ? st[0] : (sp.time || (isToday ? '오늘' : '종일')), end: '', place: '', memo: sp.memo || '' },
        cls: ' is-special',
        badge: '<span class="badge badge-spec">행사</span>'
      });
    });
    rows.sort(function (a, b) {
      var am = minutesOf(a.it.start), bm = minutesOf(b.it.start);
      if (am == null && bm == null) return 0;
      if (am == null) return -1;
      if (bm == null) return 1;
      return am - bm;
    });
    var note = schoolNote(key);
    var noteHTML = note ? '<div class="brief-note">🏫 ' + esc(note.text) + '</div>' : '';
    if (!rows.length) {
      return noteHTML + '<div class="brief-empty">일정 없음</div>';
    }
    var list = rows.map(function (r) {
      var it = r.it;
      var time = it.start ? esc(it.start) : '—';
      var tail = it.end ? '~' + it.end : '';
      var sub = it.place || it.memo || '';
      return '<div class="brief-row' + (r.cls || '') + '">' +
        '<span class="br-time">' + time + (tail ? '<small>' + esc(tail) + '</small>' : '') + '</span>' +
        '<span class="br-title">' + esc(it.title) + ' ' + (r.badge || '') + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
        '</div>';
    }).join('');
    return noteHTML + '<div class="brief-rows">' + list + '</div>';
  }

  function compactGaugeHTML(key) {
    var k = validDayKey(key) || todayKey();
    var isToday = k === todayKey();
    var log = dayLog(k, false);
    var possible = possibleFor(k, bonusStarsOn(k));
    var earned = log.stars || 0;
    if (possible < earned) possible = earned;
    var pct = possible ? Math.min(100, Math.round(earned / possible * 100)) : 0;
    var gold = possible > 0 && earned >= possible;
    return '<div class="star-gauge v26-gauge">' +
      '<div class="gauge-top"><span class="gauge-label">' + (isToday ? '오늘 모은 별' : esc(kurz(k)) + ' 모은 별') + '</span>' +
      '<span class="gauge-value">★ ' + earned + ' / ' + possible + '</span></div>' +
      '<div class="gauge-track"><div class="gauge-fill' + (gold ? ' is-gold' : '') + '" style="width:' + pct + '%"></div></div>' +
      '</div>';
  }

  /* v35: 오늘이 아닌 날의 인사 한 줄 */
  function dayGreeting(key) {
    var diff = dayDiff(key);
    if (diff === -1) return '지훈아, 어제 하루 어땠어? 🌙';
    if (diff === 1) return '지훈아, 내일 일정을 미리 보자! ✨';
    if (diff < 0) return '지훈아, ' + kurz(key) + ' 그날 일정이야 ✨';
    return '지훈아, ' + kurz(key) + ' 일정을 미리 보는 중! ✨';
  }

  /* 첫 블록(통합): 작은 날짜·인사말 + 모은 별 바 (v27: 응원 전광판 제거 · v35: 날짜 인자) */
  function topBlockHTML(key) {
    var k = validDayKey(key) || todayKey();
    var isToday = k === todayKey();
    var d = parseYmd(k);
    var dow = d.getDay();
    return '<div class="card v26-top">' +
      '<p class="v26-greet"><span class="v26-date">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAY_LONG[dow] + '</span>' +
      '<span class="v26-hi">' + esc(isToday ? greeting() : dayGreeting(k)) + '</span></p>' +
      compactGaugeHTML(k) +
      '</div>';
  }

  /* 둘째 블록: 아침 브리핑 + 준비물 통합 (v28: 일정·준비물 블록은 빈 날에도 항상 표시 · v35: 날짜별) */
  function briefCardHTML(key) {
    var k = validDayKey(key) || todayKey();
    var isToday = k === todayKey();
    var w = weatherInfo();
    return '<div class="card v26-brief">' +
      '<p class="brief-greet">' + briefGreetHTML(k) + '</p>' +
      '<div class="brief-briefing">' +
        (isToday ? '<p class="brief-weather"><span class="bw-emo" aria-hidden="true">🌤️</span><span><b>날씨</b> ' + esc(w.shortLine) + '</span></p>' : '') +
        briefingScheduleHTML(k) +
      '</div>' +
      '<div class="brief-divider"></div>' +
      '<div class="brief-prep">' + prepBodyHTML(k) + '</div>' +
      '</div>';
  }

  /* 셋째 블록: 별 보드 달력 (컴팩트 · 메인에 기본 펼침) */
  function calPickOfMonth(mk, viewKey) {
    var p = String(mk).split('-');
    var prefix = p[0] + '-' + pad2(parseInt(p[1], 10)) + '-';
    if (ui.calPick && ui.calPick.indexOf(prefix) === 0) return ui.calPick;
    var vk = validDayKey(viewKey) || todayKey();
    if (vk.indexOf(prefix) === 0) return vk;
    if (mk === calMonthInit()) return todayKey();
    return '';
  }

  function calDetailHTML(key) {
    if (!key) return '<div class="cal-detail is-empty">날짜를 누르면 그날의 별·일정·이모지를 볼 수 있어요.</div>';
    var d = parseYmd(key), wd = d.getDay();
    var log = state.logs[key];
    var stars = log ? (log.stars || 0) : 0;
    var clear = isDayClear(key);
    var items = schFor(key, wd, { timetable: true });
    var specs = (state.specials || []).filter(function (sp) { return sp && sp.date === key; });
    var note = schoolNote(key);
    var top = '<div class="cal-detail-head"><b>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAY_NAMES[wd] + '요일</b>' +
      (key === todayKey() ? '<span class="badge badge-soft">오늘</span>' : '') +
      '<span class="cal-detail-stars">' + (clear ? '✨ 올클리어' : (stars > 0 ? '★ ' + stars + '개' : '모은 별 없음')) + '</span></div>';
    var evs = [];
    specs.forEach(function (sp) {
      evs.push('<span class="cal-detail-ev">' + esc(sp.title) + (sp.time ? ' <small>' + esc(sp.time) + '</small>' : '') + '</span>');
    });
    var schs = items.map(function (it) {
      return '<span class="cal-detail-sch"><b>' + esc(it.start || '') + '</b> ' + esc(it.title) + '</span>';
    });
    var body = '';
    if (evs.length) body += '<div class="cal-detail-evs">' + evs.join('') + '</div>';
    if (schs.length) body += '<div class="cal-detail-schs">' + schs.join('') + '</div>';
    if (note) body += '<div class="cal-detail-note">🏫 ' + esc(note.text) + '</div>';
    if (!body) body = '<div class="cal-detail-none">이 날은 일정이 없어요.</div>';
    return '<div class="cal-detail" data-pick="' + key + '">' + top + body + '</div>';
  }

  function compactCalendarHTML(viewKey) {
    var today = todayKey();
    var mk = ui.calMonth || calMonthInit();
    var parts = mk.split('-');
    var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
    var first = new Date(y, m - 1, 1);
    var startWd = weekColOffset(first.getDay()); /* v36: 월요일 시작 */
    var daysIn = new Date(y, m, 0).getDate();
    var latest = latestRecordDay();
    var pick = calPickOfMonth(mk, viewKey);
    var monthStars = 0, clearDays = 0;
    var cells = '';
    for (var b = 0; b < startWd; b++) cells += '<span class="cm-cell is-blank" aria-hidden="true"></span>';
    for (var d = 1; d <= daysIn; d++) {
      var key = y + '-' + pad2(m) + '-' + pad2(d);
      var log = state.logs[key];
      var stars = log ? (log.stars || 0) : 0;
      var clear = isDayClear(key);
      var isToday = key === today;
      if (stars > 0) monthStars += stars;
      if (clear) clearDays++;
      var spList = (state.specials || []).filter(function (sp) { return sp && sp.date === key; });
      var hol = holidayLabel(key);
      var isDolbomOff = key >= '2027-01-04' && key <= '2027-01-08';
      var evCls = '', evTxt = '';
      var vacSp = spList.filter(function (sp) { return /돌봄|방학/.test(sp.title || ''); })[0];
      if (vacSp) { evCls = ' is-green'; evTxt = '방학'; }
      else if (spList.length) {
        var isBday = /생일|🎂/.test(spList[0].title);
        evCls = isBday ? ' is-bday' : ' is-party';
        evTxt = isBday ? '🎂' : '🎉';
      } else if (isDolbomOff) { evCls = ' is-green'; evTxt = '돌봄'; }
      else if (hol) { evCls = ' is-hol'; evTxt = '휴'; }
      var cls = 'cm-cell' + (isToday ? ' is-today' : '') + (clear ? ' is-clear' : '') + (key > today ? ' is-future' : '') +
        (key === latest ? ' has-char' : '') + (key === pick ? ' is-pick' : '') + (hol ? ' is-holiday' : '');
      var mark = clear
        ? '<span class="cm-stamp" aria-label="올클리어 도장">✨</span>'
        : (stars > 0 ? '<span class="cm-stars">★' + stars + '</span>' : '');
      cells += '<button class="' + cls + '" data-act="cal-pick" data-cal="' + key + '" aria-label="' + m + '월 ' + d + '일' + (clear ? ' 올클리어' : (stars ? ' 별 ' + stars + '개' : '')) + '">' +
        (key === latest ? '<span class="cm-char" aria-hidden="true">' + JIHOON_CHAR_SVG + '</span>' : '') +
        '<span class="cm-num">' + d + '</span>' +
        mark +
        (evTxt ? '<span class="cm-ev' + evCls + '">' + evTxt + '</span>' : '') +
        (isToday ? '<span class="cm-today">오늘</span>' : '') +
        '</button>';
    }
    var weekHeads = WEEK_ORDER.map(function (d) {
      return '<span class="cm-wd' + (d === 0 ? ' is-sun' : d === 6 ? ' is-sat' : '') + '">' + DAY_NAMES[d] + '</span>';
    }).join('');
    var isCur = mk === calMonthInit();
    return '<div class="card v26-cal">' +
      '<div class="cm-head">' +
        '<button class="cm-nav" data-act="cal-prev" aria-label="이전 달">‹</button>' +
        '<h2 class="cm-title">' + m + '월 <small>' + y + '</small>' + (isCur ? '' : '<button class="cm-todaybtn" data-act="cal-today">오늘</button>') + '</h2>' +
        '<button class="cm-nav" data-act="cal-next" aria-label="다음 달">›</button>' +
      '</div>' +
      '<div class="cm-weekheads">' + weekHeads + '</div>' +
      '<div class="cm-grid" id="calGridV26">' + cells + '</div>' +
      '<div class="cm-sum"><span>이 달 모은 별 <b>★' + monthStars + '</b></span><span class="dot">·</span><span>올클리어 <b>' + clearDays + '일</b></span></div>' +
      calDetailHTML(pick) +
      '</div>';
  }

  /* 다섯째 블록: 메모장 · 응원보드 (지훈 · 엄마 · 아빠 통합 가족 보드) */
  var FAM_AUTHORS = ['지훈', '엄마', '아빠'];

  function famAuthorClass(a) {
    return a === '엄마' ? ' is-mom' : a === '아빠' ? ' is-dad' : a === '서연' ? ' is-sis' : ' is-kid';
  }

  function boardItems() {
    var out = [];
    (state.cheers || []).forEach(function (c, i) {
      if (!c || !String(c.text || '').trim()) return;
      var stamp = c.createdAt || c.date || '';
      out.push({ kind: 'cheer', id: c.id, author: c.author || '엄마', text: String(c.text), createdAt: stamp, _t: Date.parse(stamp) || 0, _o: i });
    });
    (state.memos || []).forEach(function (m, i) {
      if (!m || !String(m.text || '').trim()) return;
      var stamp2 = m.createdAt || '';
      out.push({ kind: 'memo', id: m.id, author: m.by || '지훈', text: String(m.text), createdAt: stamp2, _t: Date.parse(stamp2) || 0, _o: i });
    });
    out.sort(function (a, b) {
      if (b._t !== a._t) return b._t - a._t;
      if (a.kind !== b.kind) return a.kind === 'cheer' ? -1 : 1;
      return a._o - b._o;
    });
    return out;
  }

  function boardDateLabel(iso) {
    if (!iso) return '';
    var s = String(iso);
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    var lbl = (d.getMonth() + 1) + '/' + d.getDate();
    if (ymd(d) === todayKey()) return '오늘 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return lbl;
  }

  function boardRowHTML(it) {
    var own = it.author === '지훈';
    var canDel = own || ui.momUnlocked;
    return '<div class="fam-row" data-kind="' + it.kind + '" data-id="' + esc(it.id) + '" data-author="' + esc(it.author) + '">' +
      '<span class="fam-chip' + famAuthorClass(it.author) + '">' + esc(it.author) + '</span>' +
      '<span class="fam-text">' + esc(it.text) + '</span>' +
      '<span class="fam-date">' + esc(boardDateLabel(it.createdAt)) + '</span>' +
      '<button class="fam-del' + (canDel ? '' : ' is-locked') + '" data-act="board-del" data-kind="' + it.kind + '" data-id="' + esc(it.id) + '" aria-label="삭제" title="' + (canDel ? '삭제' : '엄마 PIN 필요') + '">✕</button>' +
      '</div>';
  }

  function familyBoardHTML() {
    var all = boardItems();
    var top = all.slice(0, 6);
    var author = ui.famAuthor || '지훈';
    return '<div class="card v26-fam" id="familyBoard">' +
      '<div class="card-head"><h2 class="card-title"><span class="emo">📝</span>메모장 · 응원보드</h2>' +
      '<span class="card-sub">' + (all.length ? all.length + '개' : '') + '</span></div>' +
      '<div class="fam-authors">' + FAM_AUTHORS.map(function (a) {
        return '<button class="quick-chip fam-author-chip' + (a === author ? ' is-on' : '') + famAuthorClass(a) + '" data-act="fam-author" data-author="' + esc(a) + '">' + esc(a) + '</button>';
      }).join('') + '</div>' +
      '<div class="fam-compose">' +
        '<input class="input fam-input" id="famText" maxlength="60" placeholder="' + esc(author === '지훈' ? '엄마한테 한 줄 남겨 보세요' : author + '가 한 줄 남겨 주세요') + '" autocomplete="off" value="' + esc(ui.famDraft || '') + '">' +
        '<button class="btn btn-primary fam-send" data-act="fam-add">남기기</button>' +
      '</div>' +
      (all.length
        ? '<div class="fam-list">' + top.map(boardRowHTML).join('') + '</div>' +
          (all.length > 6 ? '<button class="btn btn-ghost btn-sm btn-block fam-all" data-act="board-all">전체 보기 (' + all.length + ')</button>' : '')
        : '<p class="empty" style="margin-top:10px">아직 남긴 메모나 응원이 없어요. 첫 한 줄을 남겨 보세요! ✍️</p>') +
      starGiftBlockHTML() +
      '</div>';
  }

  /* v32: 별 선물 · 응원 블럭 — 엄마·아빠 PIN(0000) 확인 후 별 + 응원 한마디를 보내요 */
  function starGiftBlockHTML() {
    var gifts = (state.starGifts || []).slice(0, 3);
    return '<div class="gift-block" id="starGiftBlock">' +
      '<div class="gift-head">' +
        '<span class="gift-title">🎁 별 선물 · 응원</span>' +
        '<button class="gift-btn" data-act="gift-open">' + (ui.momUnlocked ? '별 선물 보내기' : '🔒 별 선물 보내기') + '</button>' +
      '</div>' +
      '<p class="gift-sub">엄마·아빠가 응원하거나 선물로 별을 보내면 지훈이 별에 바로 쌓여요! (엄마·아빠 PIN 필요)</p>' +
      (gifts.length ? '<div class="gift-list">' + gifts.map(function (g) {
        var who = g.from === '아빠' ? '아빠' : '엄마';
        return '<div class="gift-row">' +
          '<span class="fam-chip' + famAuthorClass(who) + '">' + esc(who) + '</span>' +
          '<span class="gift-star">★ +' + Math.max(1, parseInt(g.stars, 10) || 1) + '</span>' +
          '<span class="gift-msg">' + esc(g.text || '별 선물 도착!') + '</span>' +
          '<span class="fam-date">' + esc(boardDateLabel(g.createdAt)) + '</span>' +
        '</div>';
      }).join('') + '</div>' : '') +
    '</div>';
  }

  var GIFT_CHIPS = ['오늘도 멋졌어! 💙', '숙제 잘했어! 👏', '사랑해 지훈아! 💝'];
  function openGiftSheet() {
    var from = ui.giftFrom === '아빠' ? '아빠' : '엄마';
    openSheet(sheetHead('⭐ 별 선물 · 응원 보내기', '엄마·아빠가 지훈이에게 별을 선물해요') +
      '<div class="sheet-body">' +
        '<div class="author-chips">' + ['엄마', '아빠'].map(function (a) {
          return '<button class="author-chip' + (a === from ? ' is-on' : '') + '" data-act="gift-from" data-author="' + esc(a) + '">' + esc(a) + '</button>';
        }).join('') + '</div>' +
        '<div class="quick-chips gift-amt-chips">' + [1, 2, 3, 5].map(function (n) {
          return '<button class="quick-chip gift-amt-chip' + (n === 1 ? ' is-on' : '') + '" data-act="gift-amt" data-n="' + n + '">+' + n + '⭐</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>별 개수 (직접 입력도 돼요)</label><input class="input" id="giftStars" type="number" min="1" max="99" value="1" inputmode="numeric"></div>' +
        '<div class="quick-chips">' + GIFT_CHIPS.map(function (c) {
          return '<button class="quick-chip" data-act="gift-chip" data-text="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>응원 · 선물 한마디 (짧게)</label><input class="input" id="giftText" maxlength="40" placeholder="예: 오늘 숙제 끝내느라 멋졌어!" autocomplete="off"></div>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-gold" data-act="gift-send">별 보내기 🎁</button></div>', { focus: '#giftText' });
  }

  function sendStarGift() {
    var amtEl = document.getElementById('giftStars');
    var stars = parseInt(amtEl ? amtEl.value : '1', 10);
    if (isNaN(stars)) stars = 1;
    stars = Math.max(1, Math.min(99, stars));
    var txtEl = document.getElementById('giftText');
    var text = txtEl ? txtEl.value.trim() : '';
    if (!text) text = '별 선물 도착! ⭐';
    var from = ui.giftFrom === '아빠' ? '아빠' : '엄마';
    if (!Array.isArray(state.starGifts)) state.starGifts = [];
    var g = { id: uid('gift'), from: from, stars: stars, text: text, createdAt: new Date().toISOString(), date: todayKey() };
    state.starGifts.unshift(g);
    if (state.starGifts.length > 50) state.starGifts = state.starGifts.slice(0, 50);
    addStars(stars, null, 'gift', '별 선물 · ' + from + (text && text !== '별 선물 도착! ⭐' ? ' · ' + text : ''));
    var log = dayLog(todayKey(), true);
    log.gifts = log.gifts || {};
    log.gifts[g.id] = stars;
    save(); closeSheet(); render();
    confetti(window.innerWidth / 2, window.innerHeight * 0.4, 30);
    toast(from + '가 지훈이에게 별 +' + stars + '개 선물! 🎁', true);
  }

  function addFamilyMsg() {
    var input = document.getElementById('famText');
    var text = input ? input.value.trim() : String(ui.famDraft || '').trim();
    if (!text) { toast('한 줄 적어 주세요'); if (input) input.focus(); return; }
    var author = ui.famAuthor || '지훈';
    if (author === '지훈') {
      state.memos.unshift({ id: uid('memo'), text: text, createdAt: new Date().toISOString(), by: '지훈', status: 'new' });
    } else {
      if (!Array.isArray(state.cheers)) state.cheers = [];
      state.cheers.unshift({ id: uid('cheer'), author: author, text: text, createdAt: new Date().toISOString(), device: deviceId() });
      if (state.cheers.length > 50) state.cheers = state.cheers.slice(0, 50);
    }
    ui.famDraft = '';
    save(); render();
    toast(author === '지훈' ? '메모를 남겼어요 ✍️' : author + ' 응원 한마디를 남겼어요 💌');
    var el = document.getElementById('famText');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }

  function deleteBoardItem(kind, id) {
    if (kind === 'cheer') state.cheers = (state.cheers || []).filter(function (c) { return String(c.id) !== String(id); });
    else state.memos = (state.memos || []).filter(function (m) { return String(m.id) !== String(id); });
    save(); render();
    if (ui.sheet === 'board') openBoardSheet();
    toast('삭제했어요');
  }

  function openBoardSheet() {
    var all = boardItems();
    var momN = all.filter(function (x) { return x.kind === 'cheer'; }).length;
    var kidN = all.filter(function (x) { return x.kind === 'memo'; }).length;
    openSheet(sheetHead('📝 메모장 · 응원보드 전체', '응원 ' + momN + '개 · 메모 ' + kidN + '개 · 최신순') +
      '<div class="sheet-body"><div class="fam-list fam-list-all">' + all.map(boardRowHTML).join('') + '</div></div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">닫기</button></div>',
      { name: 'board' });
  }

  /* v26: 일정 첫 탭 맨 위 '새 소식' 알림 띠 (미처리 항목이 있을 때만) */
  function cheerSeenIds() {
    try { return JSON.parse(localStorage.getItem('jihoon-board-cheer-seen') || '[]') || []; } catch (e) { return []; }
  }
  function markCheerSeen(ids) {
    var cur = cheerSeenIds();
    (ids || []).forEach(function (id) { if (id && cur.indexOf(id) < 0) cur.push(id); });
    try { localStorage.setItem('jihoon-board-cheer-seen', JSON.stringify(cur.slice(-60))); } catch (e) { /* noop */ }
  }
  function todayNewCheers() {
    var seen = cheerSeenIds();
    var myDev = (state.meta && state.meta.deviceId) || '';
    var tk = todayKey();
    var out = (state.cheers || []).filter(function (c) {
      if (!c || !String(c.text || '').trim()) return false;
      if (c.id && seen.indexOf(c.id) >= 0) return false;
      if (c.device && myDev && c.device === myDev) return false; // 이 폰에서 직접 쓴 응원은 새 소식에서 제외
      var t = Date.parse(c.createdAt || c.date || '');
      if (isNaN(t)) return false;
      return ymd(new Date(t)) === tk;
    });
    out.sort(function (a, b) { return (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0); });
    return out;
  }
  /* v32: 오늘 받은 별 선물 — 일정 탭 알림 띠용 */
  function giftSeenIds() {
    try { return JSON.parse(localStorage.getItem('jihoon-board-gift-seen') || '[]') || []; } catch (e) { return []; }
  }
  function markGiftSeen(ids) {
    var cur = giftSeenIds();
    (ids || []).forEach(function (id) { if (id && cur.indexOf(id) < 0) cur.push(id); });
    try { localStorage.setItem('jihoon-board-gift-seen', JSON.stringify(cur.slice(-60))); } catch (e) { /* noop */ }
  }
  function todayNewGifts() {
    var seen = giftSeenIds();
    var tk = todayKey();
    var out = (state.starGifts || []).filter(function (g) {
      if (!g) return false;
      if (g.id && seen.indexOf(g.id) >= 0) return false;
      return (g.date || String(g.createdAt || '').slice(0, 10)) === tk;
    });
    out.sort(function (a, b) { return (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0); });
    return out;
  }
  /* v27: 새 소식 알림 띠 — 여러 건이어도 딱 1줄, 3초마다 부드럽게 교차(탭 시 항목별 동작 그대로) */
  var ALERT_ROT_MS = 3000;
  var alertRotTimer = null;
  function childAlertItems() {
    var allRules = (state.ruleSuggestions || []).filter(function (x) { return x && x.status === 'pending' && (!x.by || x.by === '지훈'); });
    var eps = allRules.filter(function (x) { return x.kind === 'extra_point'; });
    var rs = allRules.filter(function (x) { return x.kind !== 'extra_point'; });
    var ideas = (state.ideas || []).filter(function (x) { return x && (x.status || 'new') === 'new' && (!x.author || x.author === '지훈'); });
    var reqs = (state.rewardRequests || []).filter(function (x) { return x && x.status === 'pending' && (!x.by || x.by === '지훈'); });
    var cheers = todayNewCheers();
    var gifts = todayNewGifts();
    var out = [];
    if (gifts.length) {
      var g = gifts[0];
      out.push({ act: 'alert-gift', cls: 'is-gift', text: '🎁 ' + (g.from === '아빠' ? '아빠' : '엄마') + '가 별 +' + Math.max(1, parseInt(g.stars, 10) || 1) + '개 선물했어요!' + (gifts.length > 1 ? ' (' + gifts.length + '건)' : '') });
    }
    if (cheers.length) {
      var c = cheers[0];
      var who = c.author || '엄마';
      var josa = who === '서연' ? '이' : '가';
      out.push({ act: 'alert-cheer', cls: 'is-cheer', text: '💌 ' + who + josa + ' 응원 메시지를 보냈어요!' + (cheers.length > 1 ? ' (' + cheers.length + '건)' : '') });
    }
    if (eps.length) out.push({ act: 'alert-extrapoint', cls: 'is-ep', text: '⭐ 지훈이가 추가 포인트를 요청했어요! (' + eps.length + '건)' });
    if (rs.length) out.push({ act: 'alert-rules', cls: 'is-rule', text: '🙋 지훈이가 규칙을 제안했어요! (' + rs.length + '건)' });
    if (ideas.length) out.push({ act: 'alert-ideas', cls: 'is-idea', text: '💡 지훈이가 아이디어를 냈어요! (' + ideas.length + '건)' });
    if (reqs.length) out.push({ act: 'alert-reqs', cls: 'is-req', text: '🎁 지훈이가 보상을 요청했어요! (' + reqs.length + '건)' });
    return out;
  }
  function alertDotsInner(idx, total) {
    var d = '';
    for (var i = 0; i < total; i++) d += '<i' + (i === idx ? ' class="is-on"' : '') + '></i>';
    return d;
  }
  function childAlertsHTML() {
    var items = childAlertItems();
    if (!items.length) { ui.alertIdx = 0; return ''; }
    var idx = (ui.alertIdx || 0) % items.length;
    ui.alertIdx = idx;
    var it = items[idx];
    return '<div class="kid-alerts" id="kidAlerts" data-count="' + items.length + '" data-idx="' + idx + '">' +
      '<button class="kid-alert ' + it.cls + '" id="kidAlertBtn" data-act="' + it.act + '" aria-live="off" aria-label="새 소식 ' + (idx + 1) + '/' + items.length + ' · ' + esc(it.text) + '">' +
        '<span class="ka-txt">' + esc(it.text) + '</span>' +
        (items.length > 1 ? '<span class="ka-dots" aria-hidden="true">' + alertDotsInner(idx, items.length) + '</span>' : '') +
        '<span class="ka-arrow" aria-hidden="true">›</span></button></div>';
  }
  function rotateAlertStrip() {
    if (document.hidden || ui.view !== 'schedule') return;
    if (document.querySelector('.sheet.is-open')) return;
    var wrap = document.getElementById('kidAlerts');
    var btn = document.getElementById('kidAlertBtn');
    if (!wrap || !btn) return;
    var items = childAlertItems();
    if (items.length < 2) return;
    if (wrap.getAttribute('data-count') !== String(items.length)) { render(); return; }
    if (btn.classList.contains('is-swap-out')) return;
    ui.alertIdx = ((ui.alertIdx || 0) + 1) % items.length;
    btn.classList.add('is-swap-out');
    clearTimeout(alertRotTimer);
    alertRotTimer = setTimeout(function () {
      var b = document.getElementById('kidAlertBtn');
      var w = document.getElementById('kidAlerts');
      if (!b || !w || ui.view !== 'schedule') return;
      var list = childAlertItems();
      if (!list.length) { render(); return; }
      var j = (ui.alertIdx || 0) % list.length;
      ui.alertIdx = j;
      var it = list[j];
      b.className = 'kid-alert ' + it.cls + ' is-swap-in';
      b.setAttribute('data-act', it.act);
      b.setAttribute('aria-label', '새 소식 ' + (j + 1) + '/' + list.length + ' · ' + it.text);
      var txt = b.querySelector('.ka-txt');
      if (txt) txt.textContent = it.text;
      var dots = b.querySelector('.ka-dots');
      if (dots) dots.innerHTML = alertDotsInner(j, list.length);
      w.setAttribute('data-count', String(list.length));
      w.setAttribute('data-idx', String(j));
      clearTimeout(alertRotTimer);
      alertRotTimer = setTimeout(function () {
        var bb = document.getElementById('kidAlertBtn');
        if (bb) bb.classList.remove('is-swap-in');
      }, 320);
    }, 170);
  }
  function scrollToId(id) {
    setTimeout(function () {
      var el = document.getElementById(id);
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  function viewSchedule() {
    var key = schViewKey();
    var isToday = key === todayKey();
    return schDayNavHTML(key) + topBlockHTML(key) + (isToday ? childAlertsHTML() : '') + briefCardHTML(key) +
      compactCalendarHTML(key) + familyBoardHTML();
  }

  /* ─────────────────────────────────────────────
   * 10. 주간 시간표
   * ───────────────────────────────────────────── */
  function viewWeekly() {
    var order = [1, 2, 3, 4, 5, 6, 0];
    var base = now();
    var todayStr = todayKey();
    var dow = base.getDay();
    var mondayDelta = dow === 0 ? -6 : (1 - dow);
    var offset = ui.weekOffset || 0;
    var monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() + mondayDelta + offset * 7);
    var sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
    var weekTitle = offset === 0 ? '이번 주 시간표' : (offset === 1 ? '다음 주 시간표' : (offset === -1 ? '지난 주 시간표' : (kurz(ymd(monday)) + ' 주 시간표')));
    var rangeStr = kurz(ymd(monday)) + '~' + kurz(ymd(sunday));
    var restHTML = '';
    if (ymd(sunday) >= '2027-01-30' && ymd(monday) <= '2027-02-28') {
      restHTML = '<div class="rest-note" style="background:#EEF6FF;border-color:#D5E9FF;color:#1D4ED8"><span>✈️</span><span>클락 한 달 살이 기간 (1/30~2/28)</span></div>';
    }
    var rows = order.map(function (wd, idx) {
      var d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      var dayKey = ymd(d);
      var isToday = dayKey === todayStr;
      var items = schFor(dayKey, wd, { timetable: true });
      var daySpecials = (state.specials || []).filter(function (sp) { return sp && sp.date === dayKey; });
      return '<div class="week-row' + (isToday ? ' is-today' : '') + '">' +
        '<div class="week-day"><b>' + DAY_NAMES[wd] + ' <small style="font-weight:500;opacity:.68">' + esc(kurz(dayKey)) + '</small></b>' + (isToday ? '<span class="badge badge-soft">오늘</span>' : '') + '</div>' +
        ((items.length || daySpecials.length) ? '<div class="week-items">' +
          daySpecials.map(function (sp) {
            var st = (sp.time || '').match(/\d{1,2}:\d{2}/);
            var tShort = st ? st[0] : (sp.time || '종일');
            return '<div class="week-item"><span class="t" style="color:#92400e">' + esc(tShort) + '</span><span class="n" style="color:#92400e;font-weight:800">' + esc(sp.title) + '</span></div>' +
              (sp.memo ? '<div class="week-memo">' + esc(sp.memo) + '</div>' : '');
          }).join('') +
          items.map(function (it) {
            var t = it.start || '—';
            var badges = '';
            if (it.restFrom && it.restTo && dayKey >= it.restFrom && dayKey <= it.restTo) badges += ' <span class="badge badge-rest">휴원</span>';
            var memoTxt = (it.memo || '').replace(/\d{1,2}:\d{2}까지\s*등교\s*(→\s*)?/g, '').replace(/\d{1,2}:\d{2}\s*픽업/g, '').replace(/\s*·\s*$/g, '').replace(/^\s*·\s*/g, '').trim();
            if (dayKey >= '2027-01-04' && dayKey <= '2027-01-08' && memoTxt.indexOf('돌봄 이동') >= 0) memoTxt = memoTxt.replace('돌봄 이동', '끝나고 집으로');
            var subParts = [it.place || '', memoTxt].filter(Boolean);
            return '<div class="week-item"><span class="t">' + esc(t) + '</span><span class="n">' + esc(it.title) + badges + '</span></div>' +
              (subParts.length ? '<div class="week-memo">' + esc(subParts.join(' · ')) + '</div>' : '');
          }).join('') + '</div>' : '<p class="week-empty">쉬는 날</p>') +
        '</div>';
    }).join('');
    var navHTML = '<div class="btn-row" style="gap:6px;margin:8px 0 12px">' +
      '<button class="btn btn-sm btn-ghost" data-act="week-prev" aria-label="이전 주">‹</button>' +
      '<button class="btn btn-sm ' + (offset === 0 ? 'btn-primary' : 'btn-ghost') + '" data-act="week-this" style="flex:1">이번 주</button>' +
      '<button class="btn btn-sm ' + (offset === 1 ? 'btn-primary' : 'btn-ghost') + '" data-act="week-next1" style="flex:1">다음 주</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="week-next" aria-label="다음 주">›</button>' +
      '</div>';
    return '<div class="card"><div class="card-head"><div><h2 class="card-title"><span class="emo">📆</span>' + esc(weekTitle) + '</h2>' +
      '<p class="card-sub">신곡초 2학년 2반 · ' + esc(rangeStr) + '</p></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="tab" data-tab="schedule">오늘로</button></div>' +
      navHTML + restHTML + rows +
      '<p class="hint" style="margin-top:10px">각 날짜에 맞춰 돌봄·방과후·1/4~ 새 학원 시간표·특별 일정이 자동으로 보여요!</p></div>';
  }

  /* ─────────────────────────────────────────────
   * 11. 한 달 모아보기 (별 보드 달력 + 지훈이 캐릭터)
   * ───────────────────────────────────────────── */
  var CHAR_ROWS = [
    '....hhhh....', '...hhhhhh...', '..hhhhhhhh..', '..hssssssh..',
    '..hssssssh..', '..hskssksh..', '..hssmmssh..', '.sbbbbbbbbs.',
    '.sbbbybbbbs.', '..bbbbbbbb..', '..bbbbbbbb..', '..pp....pp..',
    '..pp....pp..', '.wwww..wwww.'
  ];
  var CHAR_COLORS = { h: '#2B3A55', s: '#FFE0BD', k: '#12263D', m: '#D98A8A', b: '#60A5FA', y: '#FBBF24', p: '#34407A', w: '#FFFFFF' };

  function pixelSVG(rows, colors, cls) {
    var rects = '';
    for (var y = 0; y < rows.length; y++) {
      var row = rows[y];
      for (var x = 0; x < row.length; x++) {
        var ch = row[x];
        if (ch === '.' || !colors[ch]) continue;
        rects += '<rect x="' + x + '" y="' + y + '" width="1.04" height="1.04" fill="' + colors[ch] + '"/>';
      }
    }
    return '<svg viewBox="0 0 ' + (rows[0] ? rows[0].length : 12) + ' ' + rows.length + '" shape-rendering="crispEdges"' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true">' + rects + '</svg>';
  }
  var JIHOON_CHAR_SVG = pixelSVG(CHAR_ROWS, CHAR_COLORS);

  function calMonthInit() {
    var d = now();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }
  function shiftMonth(mk, delta) {
    var p = String(mk || calMonthInit()).split('-');
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1 + delta, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function viewCalendar() {
    var today = todayKey();
    var mk = ui.calMonth || calMonthInit();
    var parts = mk.split('-');
    var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
    var first = new Date(y, m - 1, 1);
    var startWd = weekColOffset(first.getDay()); /* v36: 월요일 시작 */
    var daysIn = new Date(y, m, 0).getDate();
    var latest = latestRecordDay();
    var monthStars = 0, clearDays = 0;
    var cells = '';
    for (var b = 0; b < startWd; b++) cells += '<div class="cal-cell is-blank"></div>';
    for (var d = 1; d <= daysIn; d++) {
      var key = y + '-' + pad2(m) + '-' + pad2(d);
      var log = state.logs[key];
      var stars = log ? (log.stars || 0) : 0;
      var clear = isDayClear(key);
      var isToday = key === today;
      var future = key > today;
      if (stars > 0) monthStars += stars;
      if (clear) clearDays++;
      var cls = 'cal-cell' + (isToday ? ' is-today' : '') + (clear ? ' is-clear' : '') +
        (future ? ' is-future' : '') + (key === latest ? ' has-char' : '');
      var spList = (state.specials || []).filter(function (sp) { return sp && sp.date === key; });
      var hol = holidayLabel ? holidayLabel(key) : '';
      var isDolbomOff = key >= '2027-01-04' && key <= '2027-01-08';
      var evTags = [];
      spList.slice(0, 2).forEach(function (sp) {
        var lbl = sp.title.replace(/\s*\(.*?\)\s*/g, '').replace('클락 한 달 살이', '클락').slice(0, 7);
        var clsEv = 'cal-ev';
        if (/생일|🎂/.test(sp.title)) clsEv += ' is-bday';
        else if (/파티|캠프|발표|행사/.test(sp.title)) clsEv += ' is-party';
        else if (/돌봄|방학/.test(sp.title)) clsEv += ' is-green';
        evTags.push('<span class="' + clsEv + '">' + esc(lbl) + '</span>');
      });
      if (!evTags.length && isDolbomOff) {
        evTags.push('<span class="cal-ev is-green">돌봄방학</span>');
      } else if (!evTags.length && hol) {
        evTags.push('<span class="cal-ev is-hol">' + esc(hol.replace('크리스마스', '성탄절').replace('새해 첫날', '새해').slice(0, 5)) + '</span>');
      }
      cells += '<div class="' + cls + '" data-cal="' + key + '">' +
        (key === latest ? '<span class="cal-char" title="지훈이 말">' + JIHOON_CHAR_SVG + '</span>' : '') +
        (clear
          ? '<span class="cal-stamp" aria-label="올클리어 도장">✨</span><span class="cal-mini">' + d + '</span>'
          : '<span class="cal-num">' + d + '</span>') +
        evTags.join('') +
        (stars > 0 ? '<span class="cal-stars">★' + stars + '</span>' : '') +
        (isToday ? '<span class="cal-today">오늘</span>' : '') +
        '</div>';
    }
    var weekHeads = WEEK_ORDER.map(function (d) {
      return '<div class="cal-wd' + (d === 0 ? ' is-sun' : d === 6 ? ' is-sat' : '') + '">' + DAY_NAMES[d] + '</div>';
    }).join('');
    var isCur = mk === calMonthInit();
    return '<div class="card cal-top">' +
        '<div class="cal-toprow">' +
          '<button class="btn btn-sm btn-ghost" data-act="tab" data-tab="schedule">← 일정</button>' +
          (isCur ? '' : '<button class="btn btn-sm btn-soft" data-act="cal-today">오늘로</button>') +
        '</div>' +
        '<div class="cal-monthnav">' +
          '<button class="cal-navbtn" data-act="cal-prev" aria-label="이전 달">‹</button>' +
          '<h2 class="cal-monthtitle">' + y + '년 ' + m + '월</h2>' +
          '<button class="cal-navbtn" data-act="cal-next" aria-label="다음 달">›</button>' +
        '</div>' +
      '</div>' +
      '<div class="card cal-card">' +
        '<div class="cal-weekheads">' + weekHeads + '</div>' +
        '<div class="cal-grid" id="calGrid">' + cells + '</div>' +
        '<div class="cal-summary"><span>이 달 모은 별 <b>★' + monthStars + '</b></span><span class="dot">·</span><span>올클리어 <b>' + clearDays + '일</b></span></div>' +
        '<div class="cal-legend">' +
          '<span><i class="lg lg-clear">✨</i>올클리어 도장</span>' +
          '<span><i class="lg lg-star">★</i>모은 별 개수</span>' +
          '<span><i class="lg lg-char">' + JIHOON_CHAR_SVG + '</i>지훈이 말</span>' +
        '</div>' +
      '</div>';
  }

  /* ─────────────────────────────────────────────
   * 12. 숙제 & 할일 화면
   * ───────────────────────────────────────────── */
  function doneBoxHTML(title, items, open, toggleAct, undoAct) {
    if (!items.length) return '';
    var listHTML = open
      ? '<div class="done-list" data-done-list="' + esc(title) + '">' + items.map(function (it) {
          return '<div class="done-row"><span class="done-check">✓</span><span class="t">' + esc(it.title) + '</span>' +
            '<button class="btn btn-sm btn-undo" data-act="' + undoAct + '" data-id="' + esc(it.id) + '">↩ 되돌리기</button></div>';
        }).join('') + '</div>'
      : '';
    return '<button class="done-toggle' + (open ? ' is-open' : '') + '" data-act="' + toggleAct + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="done-toggle-label"><span class="done-toggle-ico">' + (open ? '📂' : '📁') + '</span>' + esc(title) + ' (' + items.length + '개)</span>' +
      '<span class="done-toggle-arrow">' + (open ? '접기 ▲' : '펼치기 ▼') + '</span></button>' + listHTML;
  }

  /* v32: 날짜 이동 바 — [ ‹ ]  12월 26일 (토) · 오늘  [ › ]  (+ 오늘로)
   * v35: 숙제(hw)·일정(sch) 탭이 같은 마크업/CSS를 그대로 씁니다 */
  function dayNavHTML(prefix, key) {
    var today = todayKey();
    var d = parseYmd(key);
    var diff = dayDiff(key);
    var dateLbl = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DAY_NAMES[d.getDay()] + ')';
    var rel = diff === 0 ? '오늘' : diff === -1 ? '어제' : diff === 1 ? '내일' : (diff < 0 ? Math.abs(diff) + '일 전' : diff + '일 후');
    return '<div class="daynav" id="' + prefix + 'DayNav" role="group" aria-label="날짜 이동">' +
      '<button class="daynav-arrow" data-act="' + prefix + '-day-prev" aria-label="이전 날짜">‹</button>' +
      '<div class="daynav-mid">' +
        '<span class="daynav-date" id="' + prefix + 'DayDate">' + esc(dateLbl) + '</span>' +
        '<span class="daynav-rel' + (diff === 0 ? ' is-today' : '') + '">' + esc(rel) + '</span>' +
        (diff !== 0 ? '<button class="daynav-today" data-act="' + prefix + '-day-today">오늘로</button>' : '') +
      '</div>' +
      '<button class="daynav-arrow" data-act="' + prefix + '-day-next" aria-label="다음 날짜">›</button>' +
    '</div>';
  }
  function hwDayNavHTML(key) { return dayNavHTML('hw', key); }
  function schDayNavHTML(key) { return dayNavHTML('sch', key); }

  function viewHomework() {
    var key = hwViewKey();
    var isToday = key === todayKey();
    var dayWord = isToday ? '오늘' : kurz(key);
    var log = dayLog(key, false);
    var hwList = homeworkFor(key);
    var hwDone = hwList.filter(function (h) { return log.hw[h.id]; });
    var hwSkip = hwList.filter(function (h) { return !log.hw[h.id] && isHwSkipped(log, h.id); });
    var hwLeft = hwList.filter(function (h) { return !log.hw[h.id] && !isHwSkipped(log, h.id); });
    var msList = missionsFor(key);
    var msDone = msList.filter(function (m) { return log.ms[m.id]; });
    var msLeft = msList.filter(function (m) { return !log.ms[m.id]; });
    var chList = state.chores || [];
    var chDone = chList.filter(function (c) { return log.chores && log.chores[c.id]; });
    var total = hwList.length - hwSkip.length + msList.length;
    var doneN = hwDone.length + msDone.length;
    var allDone = total > 0 && hwLeft.length === 0 && msLeft.length === 0;
    var pct = total ? Math.round(doneN / total * 100) : 0;
    var sub = total === 0 ? (isToday ? '오늘은' : '이 날은') + ' 숙제와 할일이 없어요' : (allDone ? (isToday ? '오늘' : '이 날') + ' 숙제 & 할일 끝!' :
      [hwLeft.length ? '숙제 ' + hwLeft.length + '개' : '', msLeft.length ? '할일 ' + msLeft.length + '개' : ''].filter(Boolean).join(' · ') + ' 남았어요!');
    var head = hwDayNavHTML(key) +
      '<div class="card hero"><div class="card-head" style="margin-bottom:6px">' +
      '<div><p class="hero-greet" style="font-size:21px">숙제 & 할일</p>' +
      '<p class="hero-sub">' + esc(sub) + '</p></div>' +
      '<span class="badge badge-soft">' + doneN + ' / ' + total + '</span></div>' +
      '<div class="gauge-track" style="margin-top:8px"><div class="gauge-fill' + (allDone ? ' is-gold' : '') + '" style="width:' + pct + '%"></div></div></div>';

    var clearBanner = allDone
      ? '<div class="allclear"><h3>' + (isToday ? '오늘' : '이 날') + ' 숙제 & 할일 올클리어! 🎉</h3><p>지훈이 최고! 준비물까지 다 하면 하루 올클리어 도장 ✨</p><div class="big-stars">★ ★ ★</div></div>'
      : '';

    var hwItemsHTML = hwLeft.length ? hwLeft.map(function (h) {
      return '<div class="hw-line">' +
        '<button class="hw-item" data-act="hw" data-id="' + esc(h.id) + '">' +
        '<span class="hw-check">' + ICON.check + '</span>' +
        '<span class="hw-text"><span class="hw-title">' + esc(h.title) + '</span>' +
        '<span class="hw-sub">' + (h.once ? '지훈이가 적은 숙제 · 엄마 확인' : '숙제 · 누르면 별 +1') + '</span></span>' +
        '<span class="hw-star">별 +1</span></button>' +
        '<button class="skip-btn" data-act="hw-skip" data-id="' + esc(h.id) + '" aria-label="' + esc(h.title) + ' 오늘은 건너뛰기">스킵</button>' +
        '</div>';
    }).join('') : (hwList.length ? '' : '<p class="empty">' + (isToday ? '오늘 할 숙제가 없어요. 신나게 놀아요!' : '이 날은 할 숙제가 없어요.') + '</p>');
    var hwDoneBox = doneBoxHTML(dayWord + ' 완료한 숙제', hwDone, ui.doneOpen, 'toggle-done', 'hw-undo');
    var hwSkipBox = hwSkip.length ? '<div class="skipped-note"><span class="skipped-tag">스킵됨</span>' +
      hwSkip.map(function (h) {
        return '<button class="skipped-chip" data-act="hw-unskip" data-id="' + esc(h.id) + '" aria-label="' + esc(h.title) + ' 스킵 되돌리기">' + esc(h.title) + ' · 되돌리기 ↩</button>';
      }).join('') + '</div>' : '';

    var msItemsHTML = msLeft.length ? msLeft.map(function (m) {
      return '<button class="hw-item ms-item" data-act="ms" data-id="' + esc(m.id) + '">' +
        '<span class="hw-check">' + ICON.check + '</span>' +
        '<span class="hw-text"><span class="hw-title">' + esc(m.title) + '</span>' +
        '<span class="hw-sub">할일 · 누르면 별 +1</span></span>' +
        '<span class="hw-star">별 +1</span></button>';
    }).join('') : (msList.length ? '' : '<p class="empty">' + (isToday ? '오늘 할일이 없어요.' : '이 날은 할일이 없어요.') + '</p>');
    var msDoneBox = doneBoxHTML(isToday ? '완료한 할일' : dayWord + ' 완료한 할일', msDone, ui.msDoneOpen, 'toggle-ms-done', 'ms-undo');

    var choreHTML = chList.length ? chList.map(function (c) {
      var on = !!(log.chores && log.chores[c.id]);
      var st = Math.max(1, parseInt(c.stars, 10) || 1);
      return '<button class="check-row chore-row' + (on ? ' is-done' : '') + '" data-act="chore" data-id="' + esc(c.id) + '">' +
        '<span class="check-box">' + ICON.check + '</span>' +
        '<span class="check-text"><span class="check-title">' + esc(c.title) + '</span>' +
        '<span class="check-sub">' + (on ? '완료! 별 +' + st + ' 받았어요 (다시 누르면 되돌리기)' : '도와 주고 별 +' + st + ' 받기') + '</span></span>' +
        '<span class="hw-star">+' + st + '⭐</span></button>';
    }).join('') : '<p class="empty">집안일 목록이 없어요. 엄마 모드에서 추가해요.</p>';

    /* v26: 숙제·할일도 집안일 카드처럼 하나의 큰 카드 블럭으로 묶음 */
    var hwCard = '<div class="card hw-card hw-card-hw" data-hw-card="hw">' +
      '<div class="card-head"><h2 class="card-title"><span class="emo">📝</span>숙제</h2>' +
      '<span class="sec-count">' + hwLeft.length + '개 남음</span></div>' +
      '<div class="hw-card-list">' + hwItemsHTML + '</div>' +
      hwDoneBox +
      hwSkipBox +
      '<p class="hint" style="margin-top:8px">지훈이가 직접 적어도 돼요! 지우는 건 엄마만 할 수 있어요.</p>' +
      '<button class="btn btn-primary btn-block hw-add-btn" data-act="hw-sheet">' + ICON.plus + ' 학교 숙제 적기</button>' +
      '</div>';
    var msCard = '<div class="card hw-card hw-card-ms" data-hw-card="ms">' +
      '<div class="card-head"><h2 class="card-title"><span class="emo">✅</span>할일</h2>' +
      '<span class="sec-count">' + msLeft.length + '개 남음</span></div>' +
      '<div class="hw-card-list">' + msItemsHTML + '</div>' +
      msDoneBox +
      '</div>';

    return head + clearBanner + hwCard + msCard +
      '<div class="card help-card"><div class="card-head"><h2 class="card-title"><span class="emo">🧹</span>추가 포인트 얻기 · 집안일 돕기</h2>' +
      '<span class="card-sub">' + chDone.length + ' / ' + chList.length + '</span></div>' +
      extraPointBoxHTML() + choreHTML +
      '<p class="hint" style="margin-top:8px">집안일을 도우면 별을 더 받아요! 엄마 모드에서 항목과 별 개수를 바꿀 수 있어요.</p></div>';
  }

  /* v32: 추가 포인트 직접 요청 — 지훈이가 한 일을 적어 엄마 확인을 받아요 (ruleSuggestions kind:'extra_point') */
  function extraPointList() {
    return (state.ruleSuggestions || []).filter(function (x) { return x && x.kind === 'extra_point'; });
  }
  function extraPointBoxHTML() {
    var list = extraPointList();
    var pending = list.filter(function (r) { return r.status === 'pending'; });
    var recent = list.filter(function (r) { return r.status !== 'pending'; }).slice(0, 2);
    var chips = ['동생이랑 책 읽어줬어요', '심부름했어요'];
    var pendingHTML = pending.length ? '<div class="ep-list">' + pending.map(function (r) {
      var st = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
      return '<div class="ep-item is-pending"><span class="ep-ico" aria-hidden="true">⏳</span>' +
        '<span class="ep-txt">' + esc(r.text) + '</span><span class="ep-star">⭐+' + st + '</span></div>';
    }).join('') + '</div><p class="ep-wait">요청했어요! 엄마가 확인해 줄 거예요</p>' : '';
    var recentHTML = recent.length ? '<div class="ep-list">' + recent.map(function (r) {
      var st = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
      return '<div class="ep-item' + (r.status === 'approved' ? ' is-ok' : ' is-no') + '"><span class="ep-ico" aria-hidden="true">' + (r.status === 'approved' ? '✅' : '🙈') + '</span>' +
        '<span class="ep-txt">' + esc(r.text) + '</span><span class="ep-star">' + (r.status === 'approved' ? '별 +' + st + ' 받았어요!' : '이번엔 아쉽게 됐어요') + '</span></div>';
    }).join('') + '</div>' : '';
    return '<div class="ep-box" id="extraReqBox">' +
      '<div class="ep-title"><span>✏️ 추가 포인트 직접 요청</span><span class="ep-sub">한 일을 적으면 엄마가 확인해서 별을 줘요</span></div>' +
      '<div class="ep-form">' +
        '<input class="input ep-input" id="extraReqText" maxlength="40" placeholder="예: 책 읽어줬어요" autocomplete="off">' +
        '<select class="input ep-stars" id="extraReqStars" aria-label="요청 별 개수">' +
          [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '">⭐' + n + '</option>'; }).join('') +
        '</select>' +
        '<button class="btn btn-primary btn-sm ep-send" data-act="ep-add">요청</button>' +
      '</div>' +
      '<div class="quick-chips ep-chips">' + chips.map(function (c) {
        return '<button class="quick-chip ep-chip" data-act="ep-chip" data-text="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>' +
      pendingHTML + recentHTML +
    '</div>';
  }
  function addExtraPointRequest() {
    var input = document.getElementById('extraReqText');
    var text = input ? input.value.trim() : '';
    if (!text) { toast('어떤 걸 했는지 적어 주세요'); if (input) input.focus(); return; }
    var sEl = document.getElementById('extraReqStars');
    var stars = parseInt(sEl ? sEl.value : '1', 10);
    if (isNaN(stars)) stars = 1;
    stars = Math.max(1, Math.min(10, stars));
    if (!Array.isArray(state.ruleSuggestions)) state.ruleSuggestions = [];
    state.ruleSuggestions.unshift({ id: uid('ep'), text: text, kind: 'extra_point', stars: stars, status: 'pending', by: '지훈', createdAt: new Date().toISOString(), date: todayKey() });
    if (state.ruleSuggestions.length > 40) state.ruleSuggestions = state.ruleSuggestions.slice(0, 40);
    save(); render();
    toast('추가 포인트 요청! 엄마가 확인해 줄 거예요 ⭐');
  }

  /* ─────────────────────────────────────────────
   * 13. 숙제 · 할일 · 집안일 · 준비물 체크 동작
   * ───────────────────────────────────────────── */
  function toggleHomework(id, el) {
    if (el && el.getAttribute('data-busy') === '1') return;
    var key = hwViewKey();
    var log = dayLog(key, true);
    if (log.hw[id]) {
      delete log.hw[id];
      var hwUndo = findItem('hw', id);
      unearn(1, key, 'undo', '숙제 취소 · ' + (hwUndo ? hwUndo.title : '숙제'));
      save(); render();
      toast('숙제를 되돌렸어요 · 별 -1');
      return;
    }
    if (log.hwSkipped && log.hwSkipped[id]) delete log.hwSkipped[id];
    if (el) { el.setAttribute('data-busy', '1'); el.classList.add('poof'); }
    burstFrom(el);
    setTimeout(function () {
      var l = dayLog(key, true);
      if (l.hw[id]) return;
      l.hw[id] = true;
      var hwDone = findItem('hw', id);
      addStars(1, key, 'homework', '숙제 · ' + (hwDone ? hwDone.title : '숙제'));
      var cleared = checkAllClear(key);
      save(); render();
      if (cleared) {
        confetti(window.innerWidth / 2, window.innerHeight * 0.3, 36);
        toast('하루 올클리어! 🎉 보너스 별 +1 ⭐', true);
      } else if (hwLeftFor(key) === 0) {
        toast((key === todayKey() ? '오늘' : '') + '숙제 끝! 🎉 별 +1 ⭐');
      } else {
        toast('별 +1 ⭐ 최고예요!');
      }
    }, 330);
  }

  /* v30: 숙제 건너뛰기 (별 추가·차감 없음, 남은 개수에서 제외) — v32: 보는 날짜 기준 */
  function skipHomework(id) {
    var key = hwViewKey();
    var log = dayLog(key, true);
    if (log.hw[id]) { toast('이미 한 숙제예요'); return; }
    log.hwSkipped[id] = true;
    save(); render();
    toast((key === todayKey() ? '오늘은' : '이 날은') + ' 이 숙제 건너뛰어요 · 별 변화 없음');
  }
  function unskipHomework(id) {
    var log = dayLog(hwViewKey(), true);
    if (log.hwSkipped) delete log.hwSkipped[id];
    save(); render();
    toast('숙제 스킵을 되돌렸어요');
  }

  function toggleMission(id, el) {
    if (el && el.getAttribute('data-busy') === '1') return;
    var key = hwViewKey();
    var log = dayLog(key, true);
    if (log.ms[id]) {
      delete log.ms[id];
      var msUndo = findItem('ms', id);
      unearn(1, key, 'undo', '할일 취소 · ' + (msUndo ? msUndo.title : '할일'));
      save(); render();
      toast('할일을 되돌렸어요 · 별 -1');
      return;
    }
    if (el) { el.setAttribute('data-busy', '1'); el.classList.add('poof'); }
    burstFrom(el);
    setTimeout(function () {
      var l = dayLog(key, true);
      if (l.ms[id]) return;
      l.ms[id] = true;
      var msDone = findItem('ms', id);
      addStars(1, key, 'mission', '할일 · ' + (msDone ? msDone.title : '할일'));
      var cleared = checkAllClear(key);
      save(); render();
      if (cleared) {
        confetti(window.innerWidth / 2, window.innerHeight * 0.3, 36);
        toast('하루 올클리어! 🎉 보너스 별 +1 ⭐', true);
      } else {
        var left = missionsFor(key).filter(function (m) { return !dayLog(key, false).ms[m.id]; }).length;
        toast(left === 0 ? '할일 끝! 🎉 별 +1 ⭐' : '별 +1 ⭐ 멋져요!');
      }
    }, 330);
  }

  function toggleChore(id, el) {
    var c = (state.chores || []).filter(function (x) { return String(x.id) === String(id); })[0];
    if (!c) return;
    var key = hwViewKey();
    var log = dayLog(key, true);
    var st = Math.max(1, parseInt(c.stars, 10) || 1);
    if (log.chores[id]) {
      delete log.chores[id];
      unearn(st, key, 'undo', '집안일 취소 · ' + c.title);
      save(); render();
      toast('집안일을 되돌렸어요 · 별 -' + st);
      return;
    }
    log.chores[id] = true;
    addStars(st, key, 'chore', '집안일 · ' + c.title);
    save(); render();
    burstFrom(el || document.querySelector('[data-act="chore"][data-id="' + id + '"]'));
    toast('집안일 도우미! 별 +' + st + ' ⭐', true);
  }

  function togglePrep(id, el) {
    var key = prepViewKey();
    var isToday = key === todayKey();
    var log = dayLog(key, true);
    if (log.prep[id]) {
      delete log.prep[id];
      save(); render();
      toast('준비물 체크를 풀었어요');
      return;
    }
    log.prep[id] = true;
    if (log.prepSkipped && log.prepSkipped[id]) delete log.prepSkipped[id];
    var list = prepsFor(key).filter(function (p) { return !isPrepSkipped(log, p.id); });
    var all = list.length > 0 && list.every(function (p) { return log.prep[p.id]; });
    var gained = 0;
    if (all && !log.prepBonus) { log.prepBonus = true; addStars(1, key, 'prep', '준비물 모두 챙김 보너스'); gained += 1; }
    var cleared = checkAllClear(key);
    if (cleared) gained += 1;
    save(); render();
    if (cleared) {
      confetti(window.innerWidth / 2, window.innerHeight * 0.35, 36);
      toast((isToday ? '하루' : '이 날') + ' 올클리어! 🎉 보너스 별 +' + gained + ' ⭐', true);
    } else if (all) {
      confetti(window.innerWidth / 2, window.innerHeight * 0.4, 30);
      toast((isToday ? '준비물 완벽!' : '이 날 준비물 완벽!') + ' 보너스 별 +' + gained + ' ⭐', true);
    } else {
      burstFrom(el || document.querySelector('[data-act="prep"][data-id="' + id + '"]'));
      toast('준비물 체크!');
    }
  }

  /* v30: 준비물 오늘만 건너뛰기 (별 추가·차감 없음, 남은 개수에서 제외) — v35: 보는 날짜 기준 */
  function skipPrep(id) {
    var key = prepViewKey();
    var log = dayLog(key, true);
    if (log.prep[id]) { toast('이미 챙긴 준비물이에요'); return; }
    log.prepSkipped[id] = true;
    save(); render();
    toast((key === todayKey() ? '오늘은' : '이 날은') + ' 이 준비물 건너뛰어요 · 별 변화 없음');
  }
  function unskipPrep(id) {
    var log = dayLog(prepViewKey(), true);
    if (log.prepSkipped) delete log.prepSkipped[id];
    save(); render();
    toast('준비물 스킵을 되돌렸어요');
  }

  /* ─────────────────────────────────────────────
   * 14. 지훈이 직접 쓰기(숙제 · 메모 · 응원 · 보상 요청 · 규칙 제안)
   * ───────────────────────────────────────────── */
  var HW_CHIPS = ['수학 익힘', '받아쓰기', '일기 쓰기', '독서록', '준비물 챙기기'];
  var MEMO_CHIPS = [
    { label: '연필', text: '연필이 없어요' },
    { label: '지우개', text: '지우개가 없어요' },
    { label: '알림장', text: '알림장 챙겨 주세요' },
    { label: '준비물', text: '준비물이 필요해요' },
    { label: '숙제', text: '숙제를 도와주세요' }
  ];

  function openHomeworkSheet() {
    openSheet(sheetHead('학교 숙제 적기', '보고 있는 날짜의 숙제로 바로 올라가요') +
      '<div class="sheet-body">' +
        '<div class="field"><label>숙제 이름</label>' +
        '<input class="input" id="hwTitle" maxlength="40" placeholder="예: 수학 익힘 32쪽" autocomplete="off"></div>' +
        '<div class="quick-chips">' + HW_CHIPS.map(function (c) {
          return '<button class="quick-chip" data-act="hw-chip" data-text="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-primary" data-act="hw-add">올리기</button></div>', { focus: '#hwTitle' });
  }

  function addKidHomework() {
    var input = document.getElementById('hwTitle');
    var title = input ? input.value.trim() : '';
    if (!title) { toast('숙제 이름을 적어 주세요'); if (input) input.focus(); return; }
    var key = hwViewKey(); /* v32: 보고 있는 날짜 기준 (기본 오늘) */
    state.homeworks.push({ id: uid('hw'), title: title, days: [parseYmd(key).getDay()], once: true, date: key, by: '지훈' });
    save(); closeSheet(); render();
    toast('숙제를 올렸어요! 하나씩 해 봐요 💪');
  }

  function openMemoSheet() {
    openSheet(sheetHead('엄마한테 메모', '엄마 폰에서 바로 볼 수 있어요') +
      '<div class="sheet-body">' +
        '<div class="quick-chips" id="memoChips">' + MEMO_CHIPS.map(function (c) {
          return '<button class="quick-chip" data-act="memo-chip" data-text="' + esc(c.text) + '">' + esc(c.label) + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>메모</label>' +
        '<input class="input" id="memoText" maxlength="60" placeholder="예: 연필이 없어요" autocomplete="off"></div>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-primary" data-act="memo-add">엄마한테 보내기</button></div>', { focus: '#memoText' });
  }

  var cheerAuthor = '엄마';
  var CHEER_CHIPS = ['오늘도 파이팅! 💪', '스스로 잘했어! 👍', '사랑해 지훈아! 💙', '멋진 하루 보내! ✨'];

  function openCheerSheet() {
    var list = (state.cheers || []).slice(0, 8);
    var historyHTML = list.length
      ? '<div style="margin-top:14px;border-top:1px solid #E2EEFF;padding-top:10px;display:flex;flex-direction:column;gap:6px;">' +
          '<div style="font-size:12px;font-weight:700;color:#64748B;">최근 응원 메시지</div>' +
          list.map(function (c) {
            return '<div style="background:#F8FBFF;border-radius:10px;padding:8px 10px;font-size:13px;color:#1E3A5F;">' +
              '<strong style="color:#2563EB;">' + esc(c.author || '엄마') + '</strong> · ' + esc(c.text) + '</div>';
          }).join('') +
        '</div>'
      : '';
    openSheet(sheetHead('💌 응원 메시지 남기기', '지훈이 화면 맨 위에 예쁘게 떠요') +
      '<div class="sheet-body">' +
        '<div class="quick-chips" style="margin-bottom:8px;">' + ['엄마', '아빠', '서연'].map(function (a) {
          return '<button class="quick-chip cheer-author-chip' + (a === cheerAuthor ? ' is-on' : '') + '" data-act="cheer-author" data-author="' + esc(a) + '">' + esc(a) + '</button>';
        }).join('') + '</div>' +
        '<div class="quick-chips">' + CHEER_CHIPS.map(function (t) {
          return '<button class="quick-chip" data-act="cheer-chip" data-text="' + esc(t) + '">' + esc(t) + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>응원 한마디</label>' +
        '<input class="input" id="cheerText" maxlength="60" placeholder="예: 오늘도 최고야 지훈아!" autocomplete="off"></div>' +
        historyHTML +
      '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">닫기</button>' +
      '<button class="btn btn-primary" data-act="cheer-add">응원 보내기 💌</button></div>', { focus: '#cheerText' });
  }

  function addCheer() {
    var input = document.getElementById('cheerText');
    var text = input ? input.value.trim() : '';
    if (!text) { toast('응원 메시지를 적어 주세요'); if (input) input.focus(); return; }
    if (!Array.isArray(state.cheers)) state.cheers = [];
    state.cheers.unshift({ id: uid('cheer'), author: cheerAuthor, text: text, createdAt: new Date().toISOString(), device: deviceId() });
    if (state.cheers.length > 50) state.cheers = state.cheers.slice(0, 50);
    save(); closeSheet(); render();
    toast('응원 메시지를 보냈어요 💌');
  }

  function addMemo() {
    var input = document.getElementById('memoText');
    var text = input ? input.value.trim() : '';
    if (!text) { toast('메모를 적어 주세요'); if (input) input.focus(); return; }
    state.memos.unshift({ id: uid('memo'), text: text, createdAt: new Date().toISOString(), by: '지훈', status: 'new' });
    save(); closeSheet(); render();
    toast('엄마한테 메모를 남겼어요 ✏️');
  }

  /* ── 보상 요청 (지훈이 → 엄마 확인) ── */
  var REQ_CHIPS = [
    { title: '게임 30분', cost: 15 },
    { title: '아이스크림 하나', cost: 8 },
    { title: '포켓몬 카드 2팩', cost: 50 },
    { title: '레고 미니 세트', cost: 40 }
  ];
  function openRewardRequestSheet() {
    openSheet(sheetHead('갖고 싶은 보상 요청하기', '엄마가 확인하고 상점에 넣어 줄 거예요') +
      '<div class="sheet-body">' +
        '<div class="quick-chips">' + REQ_CHIPS.map(function (c) {
          return '<button class="quick-chip" data-act="req-chip" data-title="' + esc(c.title) + '" data-cost="' + c.cost + '">' + esc(c.title) + ' ★' + c.cost + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>보상 이름</label><input class="input" id="reqTitle" maxlength="30" placeholder="예: 게임 30분" autocomplete="off"></div>' +
        '<div class="field"><label>희망 별 개수</label><input class="input" id="reqCost" type="number" min="1" max="99" value="10" inputmode="numeric"></div>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-primary" data-act="req-add">요청 보내기</button></div>', { focus: '#reqTitle' });
  }
  function addRewardRequest() {
    var t = document.getElementById('reqTitle');
    var c = document.getElementById('reqCost');
    var title = t ? t.value.trim() : '';
    if (!title) { toast('갖고 싶은 보상을 적어 주세요'); if (t) t.focus(); return; }
    var cost = Math.max(1, Math.min(99, parseInt(c ? c.value : '10', 10) || 10));
    if (!Array.isArray(state.rewardRequests)) state.rewardRequests = [];
    state.rewardRequests.unshift({ id: uid('req'), title: title, cost: cost, status: 'pending', by: '지훈', createdAt: new Date().toISOString() });
    if (state.rewardRequests.length > 40) state.rewardRequests = state.rewardRequests.slice(0, 40);
    save(); closeSheet(); render();
    toast('보상 요청을 보냈어요! 엄마가 확인할 거예요 🎁');
  }

  /* ── 규칙 / 미션 제안 ── */
  var ruleKind = 'mission';
  var RULE_CHIPS = ['게임은 숙제 끝나고!', '주말엔 게임 30분!', '양치 3분 채우기', '책 10쪽 읽기'];
  function openRuleSheet() {
    ruleKind = 'mission';
    openSheet(sheetHead('규칙 / 미션 제안하기', '지훈이가 제안하면 엄마가 확인해요') +
      '<div class="sheet-body">' +
        '<div class="author-chips">' +
          '<button class="author-chip is-on" data-act="rule-kind" data-kind="mission">할일로 제안</button>' +
          '<button class="author-chip" data-act="rule-kind" data-kind="rule">규칙으로 제안</button>' +
        '</div>' +
        '<div class="quick-chips">' + RULE_CHIPS.map(function (c) {
          return '<button class="quick-chip" data-act="rule-chip" data-text="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>제안 내용</label><input class="input" id="ruleText" maxlength="60" placeholder="예: 게임은 숙제 끝나고!" autocomplete="off"></div>' +
        '<div class="field"><label>⭐ 별 개수 (1~10개)</label>' +
          '<div class="quick-chips rule-star-chips" id="ruleStarChips">' + [1, 2, 3, 5, 10].map(function (n) {
            return '<button class="quick-chip rule-star-chip' + (n === 1 ? ' is-on' : '') + '" data-act="rule-star" data-n="' + n + '">⭐ ' + n + '개</button>';
          }).join('') + '</div>' +
          '<input class="input rule-star-input" id="ruleStars" type="number" min="1" max="10" value="1" inputmode="numeric" aria-label="별 개수 (1~10)">' +
        '</div>' +
      '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-primary" data-act="rule-add">제안 보내기</button></div>', { focus: '#ruleText' });
  }
  function addRuleSuggestion() {
    var quick = document.getElementById('ruleQuickText');
    var t = document.getElementById('ruleText') || quick;
    var text = t ? t.value.trim() : '';
    if (!text) { toast('제안할 내용을 적어 주세요'); if (t) t.focus(); return; }
    var sIn = document.getElementById('ruleStars') || document.getElementById('ruleQuickStars');
    var starsN = parseInt(sIn ? sIn.value : '1', 10);
    if (isNaN(starsN)) starsN = 1;
    starsN = Math.max(1, Math.min(10, starsN));
    var kind = quick ? 'rule' : ruleKind; /* v32: 한 줄 규칙 제안칸은 바로 '우리 규칙'으로 */
    if (!Array.isArray(state.ruleSuggestions)) state.ruleSuggestions = [];
    state.ruleSuggestions.unshift({ id: uid('rs'), text: text, kind: kind, stars: starsN, status: 'pending', by: '지훈', createdAt: new Date().toISOString() });
    if (state.ruleSuggestions.length > 40) state.ruleSuggestions = state.ruleSuggestions.slice(0, 40);
    if (quick) ui.ruleQuick = false;
    save(); closeSheet(); render();
    toast((quick ? '규칙' : '제안') + '을 보냈어요! (⭐ ' + starsN + '개) 엄마가 확인할 거예요 💡');
  }

  /* ─────────────────────────────────────────────
   * 15. 픽셀 카드 도감 (56종 · 오리지널 픽셀 아트 코드 생성)
   * ───────────────────────────────────────────── */
  var RARITY = {
    normal: { label: '노멀', weight: 45 },
    rare: { label: '레어', weight: 30 },
    epic: { label: '에픽', weight: 18 },
    legendary: { label: '전설', weight: 7 }
  };

  var PALETTES = {
    grass: { main: '#6FCF7B', dark: '#3F9E55', acc: '#FBBF24', bright: '#FFFFFF' },
    water: { main: '#6FC3F5', dark: '#2F8FD8', acc: '#BAE6FF', bright: '#EAF7FF' },
    fire: { main: '#F5875A', dark: '#C2492B', acc: '#FBBF24', bright: '#FFF1D6' },
    ice: { main: '#A8DCF7', dark: '#5FA9DD', acc: '#E8F8FF', bright: '#FFFFFF' },
    storm: { main: '#7CA8FF', dark: '#3B6FE0', acc: '#FBBF24', bright: '#EAF1FF' },
    shadow: { main: '#7C6BA8', dark: '#4B3D74', acc: '#C4A8FF', bright: '#E9E1FF' },
    gold: { main: '#E9B949', dark: '#B8860B', acc: '#FFF1B8', bright: '#FFFFFF' },
    star: { main: '#B79CFF', dark: '#7C5CE6', acc: '#FBBF24', bright: '#FFFFFF' },
    leaf: { main: '#63C28B', dark: '#2E8B62', acc: '#FFE07A', bright: '#F2FFF7' },
    stone: { main: '#A9B4C2', dark: '#6B7787', acc: '#FBBF24', bright: '#FFFFFF' },
    sea: { main: '#4FB7C9', dark: '#2A7F93', acc: '#E8F7FF', bright: '#FFFFFF' },
    night: { main: '#5B6BB5', dark: '#34407A', acc: '#FBBF24', bright: '#F2F5FF' },
    snow: { main: '#E8F4FF', dark: '#9EC3E6', acc: '#3B82F6', bright: '#FFFFFF' },
    white: { main: '#F2F6FA', dark: '#B9CADD', acc: '#FBBF24', bright: '#FFFFFF' },
    toy: { main: '#FFB454', dark: '#D97A1A', acc: '#3B82F6', bright: '#FFF6E8' },
    bone: { main: '#EFE9DA', dark: '#AEB9C6', acc: '#CBD5E1', bright: '#FFFFFF' },
    darkmage: { main: '#6D46D8', dark: '#3B2A6B', acc: '#7DE3FF', bright: '#7DE3FF' },
    lava: { main: '#E4694A', dark: '#9C3B2C', acc: '#FBBF24', bright: '#FFE08A' },
    snowgreen: { main: '#F2F8FF', dark: '#6B8299', acc: '#9EC9F5', bright: '#FFFFFF' },
    dragon: { main: '#5B9CF5', dark: '#2F6FE0', acc: '#FBBF24', bright: '#E8F3FF' },
    starfox: { main: '#F0A05A', dark: '#B56B2E', acc: '#FBBF24', bright: '#FFE9C9' },
    purple: { main: '#A78BFA', dark: '#6D46D8', acc: '#FBBF24', bright: '#FFFFFF' },
    rainbow: { main: '#FF9EC4', dark: '#7C5CE6', acc: '#FBBF24', bright: '#FFFFFF' },
    emerald: { main: '#35C08E', dark: '#1E7F5F', acc: '#9CF0CE', bright: '#FFFFFF' },
    diamond: { main: '#7DE3FF', dark: '#2AA8D8', acc: '#EAFBFF', bright: '#FFFFFF' },
    apple: { main: '#FBBF24', dark: '#C8870C', acc: '#6FCF7B', bright: '#FFF6DC' },
    galaxy: { main: '#7C6BF5', dark: '#3B6FDE', acc: '#7DE3FF', bright: '#FFFFFF' },
    lavalamp: { main: '#E4694A', dark: '#7A2B1A', acc: '#F97316', bright: '#FBBF24' },
    woodish: { main: '#A9743F', dark: '#6E4A28', acc: '#FBBF24', bright: '#E9D3B5' },
    steel: { main: '#CBD5E1', dark: '#8C939B', acc: '#FBBF24', bright: '#FFFFFF' },
    potionred: { main: '#F26D6D', dark: '#B23A3A', acc: '#FFE1E1', bright: '#FFFFFF' },
    potionblue: { main: '#5B9CF5', dark: '#2F6FE0', acc: '#EAF4FF', bright: '#FFFFFF' },
    potionstar: { main: '#B79CFF', dark: '#7C5CE6', acc: '#FBBF24', bright: '#FFFFFF' },
    chestwood: { main: '#C98B4B', dark: '#7E5226', acc: '#FBBF24', bright: '#FFFFFF' }
  };

  var MOB_TEMPLATES = {
    slime: {
      map: { m: 'main', d: 'dark', k: 'eye' },
      rows: [
        '............', '............', '....mmmm....', '...mmmmmm...',
        '..mmmmmmmm..', '.mmmmmmmmmm.', '.mmkmmmmkmm.', '.mmmmmmmmmm.',
        '.mddddddddm.', '..dddddddd..', '............', '............'
      ]
    },
    skeleton: {
      map: { b: 'main', k: 'eye', a: 'acc' },
      rows: [
        '............', '...bbbbbb...', '..bbbbbbbb..', '..bkkbbkkb..',
        '..bbbbbbbb..', '..bbbbbbbb..', '...bkbkbk...', '....bbbb....',
        '..b.bbbb.b..', '..a.bbbb.a..', '....bbbb....', '............'
      ]
    },
    mage: {
      map: { v: 'dark', p: 'main', c: 'acc', w: 'wood', o: 'acc' },
      rows: [
        '............', '....vvvv....', '...vvvvvv...', '..vvccccvv..',
        '..vvvvvvvv..', '...pppppp..o', '..pppppppp.w', '..pppppppp.w',
        '..pppppppp.w', '..pppppppp.w', '...pppppp..w', '............'
      ]
    },
    dokkaebi: {
      map: { r: 'main', d: 'dark', k: 'eye', h: 'acc', y: 'acc' },
      rows: [
        '............', '.h........h.', '.hh......hh.', '..rrrrrrrr..',
        '..rkkrrkkr..', '..rrrrrrrr..', '..ryyyyyyr..', '..rrrrrrrr..',
        '..rdrrrrdr..', '..dddddddd..', '...d....d...', '............'
      ]
    },
    wolf: {
      map: { w: 'main', b: 'acc', k: 'eye', n: 'dark' },
      rows: [
        '............', '..w......w..', '..ww....ww..', '..wwwwwwww..',
        '..wkkwwkkw..', '..wwwwwwww..', '...wwwwww...', '...wwnnww...',
        '....wwww....', '...bw..wb...', '............', '............'
      ]
    },
    dragon: {
      map: { b: 'main', d: 'dark', y: 'acc', w: 'bright', k: 'eye' },
      rows: [
        '............', '....bb......', '...bbbb.....', '..bbkkbb....',
        '..bbbbbb....', '.w.bbbbbb.y.', '.wwbbbbbbby.', '.wwbbbbbb.y.',
        '...bbbbbb...', '...bb..bb...', '..bb....bb..', '............'
      ]
    },
    fox: {
      map: { o: 'main', c: 'bright', k: 'eye', y: 'acc' },
      rows: [
        '............', '..o......o..', '..oo....oo..', '..oooooooo..',
        '..okkookko..', '..ooccccoo..', '...occcco...', '...oocccoo..',
        '....oooo....', '...o....o...', '.....y......', '............'
      ]
    },
    golem: {
      map: { g: 'main', d: 'dark', k: 'eye', l: 'acc' },
      rows: [
        '............', '..gggggggg..', '..gkkggkkg..', '..gggggggg..',
        '..gggggggg..', '.gglgggglgg.', '.gggggggggg.', '.gggggggggg.',
        '..gggggggg..', '..dd....dd..', '..dd....dd..', '............'
      ]
    },
    turtle: {
      map: { m: 'main', s: 'dark', l: 'acc', k: 'eye' },
      rows: [
        '............', '....mmmm....', '....kmmk....', '...ssssss...',
        '..ssssssss..', '.ssllssllss.', '.ssssssssss.', '..ssssssss..',
        '..mmmmmmmm..', '..mm....mm..', '............', '............'
      ]
    },
    owl: {
      map: { m: 'main', d: 'dark', b: 'bright', k: 'eye', a: 'acc' },
      rows: [
        '............', '..m......m..', '..mm....mm..', '..mmmmmmmm..',
        '..mbkmmkbm..', '..mmmmmmmm..', '..mmmaammm..', '..mmmmmmmm..',
        '..mmddddmm..', '..mmmmmmmm..', '...m....m...', '............'
      ]
    },
    ghost: {
      map: { m: 'main', k: 'eye', a: 'acc' },
      rows: [
        '............', '....mmmm....', '...mmmmmm...', '..mmmmmmmm..',
        '..mkkmmkkm..', '..mmmmmmmm..', '..mmmammmm..', '..mmmmmmmm..',
        '..mmmmmmmm..', '..mm.mm.mm..', '..m..m...m..', '............'
      ]
    },
    robot: {
      map: { m: 'main', k: 'eye', a: 'acc', d: 'dark' },
      rows: [
        '............', '.....aa.....', '.....mm.....', '..mmmmmmmm..',
        '..mkkmmkkm..', '..mmmmmmmm..', '..mmmmmmmm..', '....dddd....',
        '..mmmmmmmm..', '..mmammamm..', '...mm..mm...', '............'
      ]
    }
  };

  var ITEM_TEMPLATES = {
    pickaxe: {
      map: { w: 'wood', s: 'main', d: 'dark' },
      rows: [
        '............', '....ssss....', '...ssssss...', '..ss....ss..',
        '.....ww.....', '.....ww.....', '.....ww.....', '.....ww.....',
        '.....ww.....', '.....ww.....', '....dddd....', '............'
      ]
    },
    sword: {
      map: { s: 'main', l: 'bright', h: 'wood', g: 'acc' },
      rows: [
        '............', '.....ss.....', '....ssss....', '....slls....',
        '....slls....', '....slls....', '....slls....', '...gsssg....',
        '.....hh.....', '.....hh.....', '....gggg....', '............'
      ]
    },
    emerald: {
      map: { e: 'main', d: 'dark', l: 'bright' },
      rows: [
        '............', '............', '....eeee....', '...eeeeee...',
        '..eelleeee..', '..eeeeeeee..', '..eeeleeee..', '...eeeeee...',
        '....dddd....', '............', '............', '............'
      ]
    },
    diamond: {
      map: { c: 'main', d: 'dark', l: 'bright' },
      rows: [
        '............', '....cccc....', '...cccccc...', '..ccllcccc..',
        '.cccccccccc.', '.cccccccccc.', '..cccccccc..', '...cccccc...',
        '....dddd....', '............', '............', '............'
      ]
    },
    apple: {
      map: { y: 'main', d: 'dark', g: 'acc', w: 'bright' },
      rows: [
        '............', '.......g....', '......gg....', '.....yyy....',
        '....yyyyy...', '...yyyyyyy..', '...ywwyyyy..', '...yyyyyyy..',
        '....yyyyy...', '.....ddd....', '............', '............'
      ]
    },
    galaxy: {
      map: { p: 'main', b: 'dark', w: 'bright', c: 'acc' },
      rows: [
        '............', '.pppppppppp.', '.pwwbbbbwwp.', '.pwbcccbbwp.',
        '.pwbcccbbwp.', '.pwwbbbbwwp.', '.pppppppppp.', '.ppwwppwwpp.',
        '.pppppppppp.', '............', '............', '............'
      ]
    },
    lavalamp: {
      map: { r: 'main', o: 'acc', y: 'bright', d: 'dark' },
      rows: [
        '............', '....dddd....', '...dyyyyd...', '..drrrrrrd..',
        '..droooord..', '..droooord..', '..drroorrd..', '...drrrrd...',
        '....dddd....', '............', '............', '............'
      ]
    },
    potion: {
      map: { m: 'main', l: 'bright', w: 'wood' },
      rows: [
        '............', '.....ww.....', '.....ww.....', '....mmmm....',
        '...mmmmmm...', '..mmmllmmm..', '..mmmmmmmm..', '..mmmmmmmm..',
        '..mmmmmmmm..', '...mmmmmm...', '....mmmm....', '............'
      ]
    },
    shield: {
      map: { d: 'dark', m: 'main', l: 'acc' },
      rows: [
        '............', '..dddddddd..', '..dmmmmmmd..', '..dmmmmmmd..',
        '..dmmllmmd..', '..dmmllmmd..', '..dmmmmmmd..', '...dmmmmd...',
        '....dmmd....', '.....dd.....', '............', '............'
      ]
    },
    key: {
      map: { m: 'main', a: 'acc' },
      rows: [
        '............', '...mmmmmm...', '...mm..mm...', '...mm..mm...',
        '...mmmmmm...', '.....mm.....', '.....mm.....', '.....mm.....',
        '.....mmmm.m.', '.....mm.....', '.....mm.mm..', '............'
      ]
    },
    crystal: {
      map: { m: 'main', l: 'bright', d: 'dark' },
      rows: [
        '............', '.....mm.....', '....mmmm....', '...mmllmm...',
        '..mmllmmmm..', '..mmllmmmm..', '..mmmmmmmm..', '...mmmmmm...',
        '....mmmm....', '.....mm.....', '............', '............'
      ]
    },
    book: {
      map: { d: 'dark', m: 'main', a: 'acc' },
      rows: [
        '............', '..dddddddd..', '..dmmmmmmd..', '..dmmmmmmd..',
        '..dmmaammd..', '..dmmaammd..', '..dmmmmmmd..', '..dmmmmmmd..',
        '..dmmmmmmd..', '..dddddddd..', '............', '............'
      ]
    },
    chest: {
      map: { a: 'acc', m: 'main', d: 'dark' },
      rows: [
        '............', '..aaaaaaaa..', '..mmmmmmmm..', '..mmmmmmmm..',
        '..aaaaaaaa..', '..mmmmmmmm..', '..mmaaaamm..', '..mmmmmmmm..',
        '..mmmmmmmm..', '..dddddddd..', '............', '............'
      ]
    }
  };

  /* 변형 파츠(왕관 · 불꽃 · 얼음 · 별빛 · 그림자 오라 등) — 'a'=palette.acc, 'b'=palette.bright */
  var OVERLAYS = {
    crown: ['...a.a.a....', '...aaaaaa...'],
    flame: ['.....a..a...', '....aa..aa..', '....ab..ba..'],
    ice: ['.b........b.', '.a........a.', '.b........b.', '.a........a.'],
    star: ['.b..........', 'bbb.........', '.b..........', '..........b.', '.........bbb', '..........b.'],
    shadow: ['.a........a.', '.aa......aa.', '.a........a.'],
    halo: ['....bbbb....', '..bb....bb..'],
    wings: ['a..........a', 'aa........aa', 'aa........aa', '.a........a.'],
    bolt: ['.........a..', '........aa..', '.......aa...', '........aa..', '.........a..'],
    leaf: ['.....aa.....', '....a..a....'],
    horn: ['..a......a..', '..aa....aa..', '...a....a...'],
    bubble: ['...a........', '.a.......a..', '..........a.', '..a.........']
  };

  /* 아이템 오버레이 행은 y 오프셋을 갖는다 (위쪽 6줄 기준) */
  var OVERLAY_OFFSETS = { crown: 0, flame: 0, halo: 0, leaf: 0, horn: 0, bolt: 1, bubble: 0, ice: 0, star: 1, shadow: 8, wings: 4 };

  var CARD_SPECS = [
    /* ── 몹 32종 ── */
    { id: 'slime', name: '초원 슬라임', type: 'mob', rarity: 'normal', hp: 12, atk: 3, tpl: 'slime', pal: 'grass', ov: '' },
    { id: 'slime-water', name: '물방울 슬라임', type: 'mob', rarity: 'normal', hp: 13, atk: 3, tpl: 'slime', pal: 'water', ov: 'bubble' },
    { id: 'slime-fire', name: '불꽃 슬라임', type: 'mob', rarity: 'rare', hp: 15, atk: 5, tpl: 'slime', pal: 'fire', ov: 'flame' },
    { id: 'slime-crown', name: '왕관 슬라임', type: 'mob', rarity: 'legendary', hp: 20, atk: 8, tpl: 'slime', pal: 'gold', ov: 'crown' },
    { id: 'skeleton', name: '네모 해골 궁수', type: 'mob', rarity: 'rare', hp: 20, atk: 7, tpl: 'skeleton', pal: 'bone', ov: '' },
    { id: 'skeleton-ice', name: '얼음 해골 궁수', type: 'mob', rarity: 'epic', hp: 24, atk: 9, tpl: 'skeleton', pal: 'ice', ov: 'ice' },
    { id: 'skeleton-fire', name: '불꽃 해골 궁수', type: 'mob', rarity: 'epic', hp: 24, atk: 10, tpl: 'skeleton', pal: 'fire', ov: 'flame' },
    { id: 'mage', name: '어둠 마법사', type: 'mob', rarity: 'epic', hp: 26, atk: 12, tpl: 'mage', pal: 'darkmage', ov: '' },
    { id: 'mage-storm', name: '번개 마법사', type: 'mob', rarity: 'legendary', hp: 28, atk: 14, tpl: 'mage', pal: 'storm', ov: 'bolt' },
    { id: 'dokkaebi', name: '용암 뿔 도깨비', type: 'mob', rarity: 'epic', hp: 32, atk: 14, tpl: 'dokkaebi', pal: 'lava', ov: '' },
    { id: 'dokkaebi-ice', name: '얼음 뿔 도깨비', type: 'mob', rarity: 'rare', hp: 26, atk: 10, tpl: 'dokkaebi', pal: 'ice', ov: 'ice' },
    { id: 'dokkaebi-shadow', name: '그림자 뿔 도깨비', type: 'mob', rarity: 'epic', hp: 30, atk: 13, tpl: 'dokkaebi', pal: 'shadow', ov: 'shadow' },
    { id: 'wolf', name: '눈보라 늑대', type: 'mob', rarity: 'rare', hp: 22, atk: 9, tpl: 'wolf', pal: 'snowgreen', ov: '' },
    { id: 'wolf-leaf', name: '숲 늑대', type: 'mob', rarity: 'normal', hp: 20, atk: 7, tpl: 'wolf', pal: 'leaf', ov: 'leaf' },
    { id: 'wolf-fire', name: '불꽃 늑대', type: 'mob', rarity: 'rare', hp: 23, atk: 10, tpl: 'wolf', pal: 'fire', ov: 'flame' },
    { id: 'dragon', name: '번개 아기 드래곤', type: 'mob', rarity: 'legendary', hp: 30, atk: 16, tpl: 'dragon', pal: 'dragon', ov: '' },
    { id: 'dragon-ice', name: '얼음 아기 드래곤', type: 'mob', rarity: 'epic', hp: 28, atk: 13, tpl: 'dragon', pal: 'ice', ov: 'ice' },
    { id: 'dragon-fire', name: '불꽃 아기 드래곤', type: 'mob', rarity: 'legendary', hp: 32, atk: 17, tpl: 'dragon', pal: 'fire', ov: 'flame' },
    { id: 'dragon-gold', name: '황금 아기 드래곤', type: 'mob', rarity: 'legendary', hp: 34, atk: 18, tpl: 'dragon', pal: 'gold', ov: 'crown' },
    { id: 'fox', name: '별빛 여우', type: 'mob', rarity: 'epic', hp: 24, atk: 11, tpl: 'fox', pal: 'starfox', ov: 'star' },
    { id: 'fox-leaf', name: '숲 여우', type: 'mob', rarity: 'rare', hp: 22, atk: 9, tpl: 'fox', pal: 'leaf', ov: 'leaf' },
    { id: 'fox-fire', name: '불꽃 여우', type: 'mob', rarity: 'epic', hp: 25, atk: 12, tpl: 'fox', pal: 'fire', ov: 'flame' },
    { id: 'golem', name: '황금 골렘', type: 'mob', rarity: 'legendary', hp: 40, atk: 15, tpl: 'golem', pal: 'gold', ov: '' },
    { id: 'golem-stone', name: '돌 골렘', type: 'mob', rarity: 'rare', hp: 34, atk: 11, tpl: 'golem', pal: 'stone', ov: 'horn' },
    { id: 'golem-ice', name: '얼음 골렘', type: 'mob', rarity: 'epic', hp: 36, atk: 12, tpl: 'golem', pal: 'ice', ov: 'ice' },
    { id: 'turtle-grass', name: '초록 거북', type: 'mob', rarity: 'normal', hp: 18, atk: 6, tpl: 'turtle', pal: 'grass', ov: 'leaf' },
    { id: 'turtle-sea', name: '바다 거북', type: 'mob', rarity: 'rare', hp: 22, atk: 8, tpl: 'turtle', pal: 'sea', ov: 'bubble' },
    { id: 'owl-night', name: '밤 부엉이', type: 'mob', rarity: 'rare', hp: 21, atk: 9, tpl: 'owl', pal: 'night', ov: 'halo' },
    { id: 'owl-snow', name: '눈 부엉이', type: 'mob', rarity: 'epic', hp: 24, atk: 11, tpl: 'owl', pal: 'snow', ov: 'ice' },
    { id: 'ghost-white', name: '하얀 유령', type: 'mob', rarity: 'normal', hp: 16, atk: 6, tpl: 'ghost', pal: 'white', ov: 'bubble' },
    { id: 'ghost-star', name: '별빛 유령', type: 'mob', rarity: 'epic', hp: 24, atk: 12, tpl: 'ghost', pal: 'star', ov: 'star' },
    { id: 'robot-toy', name: '장난감 로봇', type: 'mob', rarity: 'rare', hp: 26, atk: 10, tpl: 'robot', pal: 'toy', ov: 'bolt' },
    /* ── 아이템 ★ 24종 ── */
    { id: 'pickaxe', name: '나무 곡괭이', type: 'item', rarity: 'normal', effect: '채굴 +1', tpl: 'pickaxe', pal: 'woodish', ov: '' },
    { id: 'sword', name: '철 검', type: 'item', rarity: 'normal', effect: '공격 +2', tpl: 'sword', pal: 'steel', ov: '' },
    { id: 'emerald', name: '에메랄드', type: 'item', rarity: 'rare', effect: '반짝 +2', tpl: 'emerald', pal: 'emerald', ov: '' },
    { id: 'diamond', name: '다이아몬드', type: 'item', rarity: 'epic', effect: '단단함 +3', tpl: 'diamond', pal: 'diamond', ov: '' },
    { id: 'apple', name: '황금 사과', type: 'item', rarity: 'rare', effect: '회복 +3', tpl: 'apple', pal: 'apple', ov: '' },
    { id: 'galaxy', name: '은하 블록', type: 'item', rarity: 'legendary', effect: '우주 +4', tpl: 'galaxy', pal: 'galaxy', ov: '' },
    { id: 'lavalamp', name: '용암 램프', type: 'item', rarity: 'epic', effect: '빛 +2', tpl: 'lavalamp', pal: 'lavalamp', ov: '' },
    { id: 'potion-red', name: '빨간 포션', type: 'item', rarity: 'normal', effect: '회복 +1', tpl: 'potion', pal: 'potionred', ov: '' },
    { id: 'potion-blue', name: '파란 포션', type: 'item', rarity: 'rare', effect: '집중 +2', tpl: 'potion', pal: 'potionblue', ov: 'bubble' },
    { id: 'potion-star', name: '별빛 포션', type: 'item', rarity: 'epic', effect: '반짝 +3', tpl: 'potion', pal: 'potionstar', ov: 'star' },
    { id: 'shield-wood', name: '나무 방패', type: 'item', rarity: 'normal', effect: '방어 +1', tpl: 'shield', pal: 'woodish', ov: '' },
    { id: 'shield-steel', name: '강철 방패', type: 'item', rarity: 'rare', effect: '방어 +2', tpl: 'shield', pal: 'steel', ov: '' },
    { id: 'shield-ice', name: '얼음 방패', type: 'item', rarity: 'epic', effect: '방어 +3', tpl: 'shield', pal: 'ice', ov: 'ice' },
    { id: 'key-gold', name: '황금 열쇠', type: 'item', rarity: 'rare', effect: '보물 +2', tpl: 'key', pal: 'gold', ov: '' },
    { id: 'key-ice', name: '얼음 열쇠', type: 'item', rarity: 'epic', effect: '보물 +3', tpl: 'key', pal: 'ice', ov: 'ice' },
    { id: 'crystal-purple', name: '보라 수정', type: 'item', rarity: 'rare', effect: '마력 +2', tpl: 'crystal', pal: 'purple', ov: '' },
    { id: 'crystal-ice', name: '얼음 수정', type: 'item', rarity: 'epic', effect: '마력 +3', tpl: 'crystal', pal: 'ice', ov: 'ice' },
    { id: 'crystal-rainbow', name: '무지개 수정', type: 'item', rarity: 'legendary', effect: '마력 +5', tpl: 'crystal', pal: 'rainbow', ov: 'star' },
    { id: 'book-magic', name: '마법 책', type: 'item', rarity: 'rare', effect: '지혜 +2', tpl: 'book', pal: 'purple', ov: '' },
    { id: 'book-star', name: '별빛 책', type: 'item', rarity: 'legendary', effect: '지혜 +4', tpl: 'book', pal: 'star', ov: 'star' },
    { id: 'chest-wood', name: '보물 상자', type: 'item', rarity: 'epic', effect: '보물 +3', tpl: 'chest', pal: 'chestwood', ov: '' },
    { id: 'chest-gold', name: '황금 보물 상자', type: 'item', rarity: 'legendary', effect: '보물 +5', tpl: 'chest', pal: 'gold', ov: 'crown' },
    { id: 'sword-ice', name: '얼음 검', type: 'item', rarity: 'rare', effect: '공격 +3', tpl: 'sword', pal: 'ice', ov: 'ice' },
    { id: 'sword-fire', name: '불꽃 검', type: 'item', rarity: 'epic', effect: '공격 +4', tpl: 'sword', pal: 'fire', ov: 'flame' }
  ];

  var CARDS = CARD_SPECS.map(function (spec) {
    var tpl = (spec.type === 'mob' ? MOB_TEMPLATES : ITEM_TEMPLATES)[spec.tpl];
    var pal = PALETTES[spec.pal] || PALETTES.grass;
    var base = {
      eye: pal.eye || '#12263D', bright: pal.bright || '#FFFFFF', wood: pal.wood || '#A9743F',
      main: pal.main, dark: pal.dark, acc: pal.acc
    };
    var rects = [], sil = [];
    function pushRows(rows, offsetY, mapFn) {
      for (var y = 0; y < rows.length; y++) {
        var row = rows[y];
        for (var x = 0; x < row.length; x++) {
          var ch = row[x];
          if (ch === '.') continue;
          var col = mapFn(ch);
          if (!col) continue;
          rects.push({ x: x, y: y + (offsetY || 0), c: col });
          sil.push([x, y + (offsetY || 0)]);
        }
      }
    }
    pushRows(tpl.rows, 0, function (ch) { var slot = tpl.map[ch]; return slot ? base[slot] : null; });
    if (spec.ov && OVERLAYS[spec.ov]) {
      var off = (spec.type === 'item' || spec.type === 'mob') ? 0 : 0;
      pushRows(OVERLAYS[spec.ov], off, function (ch) {
        return ch === 'a' ? pal.acc : ch === 'b' ? (pal.bright || '#FFFFFF') : null;
      });
    }
    return Object.assign({}, spec, { rects: rects, sil: sil });
  });

  /* 오버레이 위치 보정: 파츠별로 세로 위치를 카드 종류에 맞춰 다르게 적용 */
  function buildCardRects(card) {
    var tpl = (card.type === 'mob' ? MOB_TEMPLATES : ITEM_TEMPLATES)[card.tpl];
    var pal = PALETTES[card.pal] || PALETTES.grass;
    var base = {
      eye: pal.eye || '#12263D', bright: pal.bright || '#FFFFFF', wood: pal.wood || '#A9743F',
      main: pal.main, dark: pal.dark, acc: pal.acc
    };
    var rects = [], sil = [];
    for (var y = 0; y < tpl.rows.length; y++) {
      var row = tpl.rows[y];
      for (var x = 0; x < row.length; x++) {
        var ch = row[x];
        if (ch === '.') continue;
        var slot = tpl.map[ch];
        if (!slot) continue;
        rects.push({ x: x, y: y, c: base[slot] });
        sil.push([x, y]);
      }
    }
    if (card.ov && OVERLAYS[card.ov]) {
      var oy = OVERLAY_OFFSETS[card.ov] || 0;
      var orows = OVERLAYS[card.ov];
      for (var oi = 0; oi < orows.length; oi++) {
        var orow = orows[oi];
        for (var ox = 0; ox < orow.length; ox++) {
          var och = orow[ox];
          if (och === '.') continue;
          var oc = och === 'a' ? pal.acc : och === 'b' ? (pal.bright || '#FFFFFF') : null;
          if (!oc) continue;
          rects.push({ x: ox, y: oi + oy, c: oc });
          sil.push([ox, oi + oy]);
        }
      }
    }
    card.rects = rects;
    card.sil = sil;
  }
  CARDS.forEach(buildCardRects);

  function cardById(id) {
    for (var i = 0; i < CARDS.length; i++) if (CARDS[i].id === id) return CARDS[i];
    return null;
  }
  function cardArtSVG(card) {
    if (!card) return '';
    var rects = '';
    for (var i = 0; i < card.rects.length; i++) {
      var r = card.rects[i];
      rects += '<rect x="' + r.x + '" y="' + r.y + '" width="1.04" height="1.04" fill="' + r.c + '"/>';
    }
    return '<svg viewBox="0 0 12 12" shape-rendering="crispEdges" role="img" aria-label="' + esc(card.name) + '">' + rects + '</svg>';
  }
  function cardSilhouetteSVG(card) {
    if (!card) return '';
    var rects = '';
    for (var i = 0; i < card.sil.length; i++) {
      rects += '<rect x="' + card.sil[i][0] + '" y="' + card.sil[i][1] + '" width="1.02" height="1.02" fill="#C9DAEC"/>';
    }
    return '<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' + rects + '</svg>';
  }
  function cardStatLine(card) {
    if (card.type === 'mob') return 'HP ' + card.hp + ' · ATK ' + card.atk;
    return card.effect || '아이템';
  }
  function ownedCount(id) { return (state.cards.owned && state.cards.owned[id]) || 0; }
  function collectedCount() {
    return CARDS.filter(function (c) { return ownedCount(c.id) > 0; }).length;
  }

  /* ─────────────────────────────────────────────
   * 16. 미션 & 게임 화면
   * ───────────────────────────────────────────── */
  function nextRewardInfo() {
    var bal = starBalance();
    var list = (state.rewards || []).slice().sort(function (a, b) { return a.cost - b.cost; });
    var next = list.filter(function (r) { return r.cost > bal; })[0];
    if (!next) return null;
    return {
      title: next.title,
      cost: next.cost,
      left: next.cost - bal,
      pct: next.cost ? Math.min(100, Math.round(bal / next.cost * 100)) : 0
    };
  }

  function starCardHTML() {
    var nr = nextRewardInfo();
    return '<div class="card star-card"><div class="star-top"><div><div class="star-big">' +
      '<span class="star-icon">★</span><span class="num">' + starBalance() + '</span><span class="unit">개</span></div>' +
      '<p class="star-caption">쓸 수 있는 별 · 지금까지 모은 별 ' + (state.stars.earned || 0) + '개</p></div>' +
      '<div class="star-next">보상 상점에서<br>별을 쓸 수 있어요</div></div>' +
      (nr ? '<div class="next-reward"><div class="next-top"><span class="lbl">🎁 다음 보상 · ' + esc(nr.title) + '</span>' +
          '<span class="num">' + nr.left + '개 남음</span></div>' +
          '<div class="gauge-track" style="height:12px"><div class="gauge-fill is-gold" style="width:' + nr.pct + '%"></div></div></div>'
        : '<div class="next-reward"><span class="lbl">🎁 모든 보상을 받을 수 있어요!</span></div>') + '</div>';
  }

  /* v40: 별 사용 이력 — 카드(최근 3건) + 전체 시트(최근순 · 사용/획득 필터) */
  function starLogTimeText(l) {
    var s = String(l && l.at ? l.at : '');
    if (!s) return l && l.date ? String(l.date) : '';
    var d = new Date(s);
    if (isNaN(d)) return s.slice(0, 16).replace('T', ' ');
    var dd = ymd(d);
    return (dd === todayKey() ? '오늘' : (dd.slice(5, 7) + '/' + dd.slice(8, 10))) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function starLogTotals() {
    var spend = 0, earn = 0;
    (state.starLogs || []).forEach(function (l) {
      var a = parseInt(l && l.amount, 10) || 0;
      if (a < 0) spend += -a; else earn += a;
    });
    return { spend: spend, earn: earn };
  }
  function starLogRowHTML(l) {
    var c = STAR_CATS[l.cat] || { label: '별', emoji: '⭐' };
    var amt = parseInt(l.amount, 10) || 0;
    var plus = amt > 0;
    return '<div class="starlog-row' + (plus ? ' is-plus' : ' is-minus') + '">' +
      '<span class="starlog-ico" aria-hidden="true">' + c.emoji + '</span>' +
      '<div class="starlog-main"><b>' + esc(l.reason || c.label) + '</b>' +
        '<small>' + esc(starLogTimeText(l)) + ' · ' + esc(c.label) + '</small></div>' +
      '<div class="starlog-side"><span class="starlog-amt">' + (plus ? '+' : '−') + Math.abs(amt) + '★</span>' +
        '<small>남은 별 ' + Math.max(0, parseInt(l.balanceAfter, 10) || 0) + '</small></div></div>';
  }
  function starLogsCardHTML() {
    var list = Array.isArray(state.starLogs) ? state.starLogs : [];
    var t = starLogTotals();
    return '<div class="card starlog-card" id="starLogCard"><div class="card-head"><h2 class="card-title"><span class="emo">🧾</span>별 사용 이력</h2>' +
      '<span class="card-sub">사용 ' + t.spend + '★ · 획득 ' + t.earn + '★</span></div>' +
      (list.length ? '<div class="starlog-list">' + list.slice(0, 3).map(starLogRowHTML).join('') + '</div>'
        : '<p class="empty">아직 별 사용 이력이 없어요.<br>별을 쓰거나 모으면 여기에 차곡차곡 쌓여요.</p>') +
      '<button class="btn btn-soft btn-block" style="margin-top:8px" data-act="starlog-open">전체 이력 보기' +
        (list.length > 3 ? ' (' + list.length + '건)' : '') + '</button></div>';
  }
  function openStarLogSheet(filter) {
    var f = filter || ui.starLogFilter || 'all';
    ui.starLogFilter = f;
    var all = Array.isArray(state.starLogs) ? state.starLogs : [];
    var t = starLogTotals();
    var list = all.filter(function (l) {
      var a = parseInt(l && l.amount, 10) || 0;
      return f === 'spend' ? a < 0 : f === 'earn' ? a > 0 : true;
    });
    var filters = [['all', '전체'], ['spend', '사용'], ['earn', '획득']];
    openSheet(sheetHead('🧾 별 사용 이력', '지금 쓸 수 있는 별 ' + starBalance() + '개 · 사용 ' + t.spend + '★ · 획득 ' + t.earn + '★') +
      '<div class="starlog-filter">' + filters.map(function (x) {
        return '<button class="' + (f === x[0] ? 'is-on' : '') + '" data-act="starlog-filter" data-f="' + x[0] + '" aria-pressed="' + (f === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="sheet-body">' + (list.length
        ? '<div class="starlog-list">' + list.map(starLogRowHTML).join('') + '</div>'
        : '<p class="empty">' + (f === 'spend' ? '아직 별을 쓴 기록이 없어요.' : f === 'earn' ? '아직 별을 모은 기록이 없어요.' : '아직 별 사용 이력이 없어요.') + '</p>') + '</div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">닫기</button></div>', { name: 'starlog' });
  }

  /* v32: 별 규칙 — 크게 차지하지 않는 컴팩트 텍스트 목록(한 줄씩) + 한 줄 규칙 제안 */
  function rulesCardHTML() {
    var custom = state.rules || [];
    var optN = [1, 2, 3, 5, 10];
    return '<div class="card rules-card is-compact" id="rulesCard">' +
      '<div class="rc-head"><span class="rc-title"><span class="emo">⭐</span>별 모으는 규칙</span>' +
      '<button class="rc-add" data-act="rule-quick" aria-expanded="' + (ui.ruleQuick ? 'true' : 'false') + '">' + (ui.ruleQuick ? '닫기' : '+ 규칙 제안') + '</button></div>' +
      '<p class="rc-line">📝 숙제 <b>+1</b> · ✅ 할일 <b>+1</b> · 🎒 준비물 다 <b>+1</b> · 🧹 집안일 <b>+1~2</b> · ✨ 올클리어 <b>+1</b></p>' +
      custom.map(function (r) {
        var rs = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
        return '<p class="rc-line is-ours">🌟 ' + esc(r.text) + ' <b>⭐' + rs + '</b></p>';
      }).join('') +
      (ui.ruleQuick ? '<div class="rc-form">' +
        '<input class="input rc-input" id="ruleQuickText" maxlength="40" placeholder="예: 게임은 숙제 끝나고!" autocomplete="off">' +
        '<select class="input rc-star" id="ruleQuickStars" aria-label="별 개수">' + optN.map(function (n) { return '<option value="' + n + '">⭐' + n + '</option>'; }).join('') + '</select>' +
        '<button class="btn btn-primary btn-sm rc-send" data-act="rule-add">제안</button></div>' : '') +
      '<p class="rc-promise">🤝 솔직 체크 약속! 거짓으로 체크하면 엄마가 취소하고 별이 차감될 수 있어요.</p>' +
    '</div>';
  }

  /* ── 캡슐 뽑기 머신 ── */
  function capsuleSVG(cx, cy, r, color) {
    return '<g><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '"/>' +
      '<path d="M' + (cx - r) + ' ' + cy + ' a' + r + ' ' + r + ' 0 0 0 ' + (r * 2) + ' 0 z" fill="#FFFFFF" opacity=".92"/>' +
      '<circle cx="' + (cx - r * 0.35) + '" cy="' + (cy - r * 0.42) + '" r="' + (r * 0.22) + '" fill="#FFFFFF" opacity=".65"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#FFFFFF" stroke-width="1.6" opacity=".85"/></g>';
  }
  function gachaSVG() {
    var caps = [
      [86, 52, 13, '#FF8FA3'], [110, 44, 13, '#60A5FA'], [134, 54, 13, '#FBBF24'],
      [76, 76, 13, '#6FCF7B'], [101, 72, 13, '#B79CFF'], [127, 80, 13, '#FF9EC4'],
      [92, 98, 13, '#FBBF24'], [119, 100, 13, '#60A5FA'], [141, 94, 12, '#6FCF7B']
    ];
    var capHTML = caps.map(function (c) { return capsuleSVG(c[0], c[1], c[2], c[3]); }).join('');
    return '<svg viewBox="0 0 220 204" class="gacha-svg" role="img" aria-label="캡슐 뽑기 머신">' +
      '<ellipse cx="110" cy="197" rx="80" ry="6" fill="#D6E9FF"/>' +
      '<circle cx="110" cy="72" r="60" fill="#F7FCFF"/>' +
      capHTML +
      '<path d="M68 48 a48 48 0 0 1 24 -22" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity=".95"/>' +
      '<circle cx="110" cy="72" r="60" fill="none" stroke="#60A5FA" stroke-width="4"/>' +
      '<rect x="44" y="120" width="132" height="66" rx="20" fill="#E0F0FF" stroke="#3B82F6" stroke-width="4"/>' +
      '<rect x="78" y="166" width="64" height="22" rx="9" fill="#FFFFFF" stroke="#3B82F6" stroke-width="3"/>' +
      '<circle cx="110" cy="148" r="17" fill="#FFFFFF" stroke="#3B82F6" stroke-width="4"/>' +
      '<rect x="106" y="131" width="8" height="12" rx="4" fill="#3B82F6"/>' +
      '<circle cx="110" cy="148" r="5" fill="#3B82F6"/>' +
      '<path d="M64 138 l4 8 9 1 -6.5 6.3 1.5 8.8 -8 -4.2 -8 4.2 1.5 -8.8 -6.5 -6.3 9 -1z" fill="#FBBF24"/>' +
      '<path d="M156 138 l4 8 9 1 -6.5 6.3 1.5 8.8 -8 -4.2 -8 4.2 1.5 -8.8 -6.5 -6.3 9 -1z" fill="#FBBF24"/>' +
      '<rect x="62" y="186" width="28" height="10" rx="5" fill="#BAE0FF"/>' +
      '<rect x="130" y="186" width="28" height="10" rx="5" fill="#BAE0FF"/>' +
    '</svg>';
  }

  var GACHA_TIERS = [
    { id: 't3', cost: 3, emoji: '⭐', name: '일반 캡슐', short: '일반', capColor: '#60A5FA', desc: '노멀~전설', weights: { normal: 45, rare: 30, epic: 18, legendary: 7 } },
    { id: 't5', cost: 5, emoji: '💎', name: '레어 캡슐', short: '레어 보장', capColor: '#A78BFA', desc: '레어 이상 보장!', weights: { normal: 0, rare: 45, epic: 38, legendary: 17 } },
    { id: 't10', cost: 10, emoji: '👑', name: '황금 캡슐', short: '전설 50%', capColor: '#F59E0B', desc: '에픽↑ · 전설 50%!', weights: { normal: 0, rare: 0, epic: 50, legendary: 50 } }
  ];

  function gachaHTML() {
    var bal = starBalance(), cost = state.cardCost || 3, can = bal >= cost;
    return '<div class="card gacha-card"><div class="card-head"><h2 class="card-title"><span class="emo">🎰</span>캡슐 뽑기 머신</h2>' +
      '<span class="card-sub">뽑기 ' + (state.cards.draws || 0) + '번 · 수집 ' + collectedCount() + '/' + CARDS.length + '</span></div>' +
      '<div class="gacha-machine" id="gachaMachine">' + gachaSVG() + '</div>' +
      '<div class="gacha-cta">' +
        '<span class="gacha-badge">⭐ 별 ' + cost + '개 필요</span>' +
        '<button class="btn btn-gold btn-lg gacha-go' + (can ? '' : ' is-locked') + '" data-act="draw" data-tier="t3">뽑기!</button>' +
      '</div>' +
      '<p class="draw-note">' + (can ? '내 별 <b>' + bal + '개</b> · 뽑으면 <b>+1·+3·+5·+10 보너스 별</b> 이벤트 (60%)!' : '별이 ' + (cost - bal) + '개 더 필요해요 · +1·+3·+5·+10 보너스 이벤트 (60%)!') + '</p>' +
      (ui.momUnlocked ? '<p class="draw-note">👩 엄마 모드에서도 캡슐 뽑기는 별이 차감돼요.</p>' : '') + '</div>';
  }

  /* ── 미니게임 카드 (v34: 스도쿠 · 네모네모로직 · 미니 오목 · 몹 배틀) ── */
  var GAMES = [
    { id: 'sudoku', emoji: '🔢', title: '스도쿠', desc: '4×4 → 6×6 → 9×9 레벨 업!' },
    { id: 'nonogram', emoji: '🧩', title: '네모네모로직', desc: '숫자 힌트로 숨은 그림 찾기!' },
    { id: 'omok', emoji: '⚫', title: '미니 오목 9×9', desc: '아주 쉬운 AI와 5목 한 판!' },
    { id: 'mob', emoji: '👾', title: '몹 배틀', desc: '자동 전투! 3분 안에 적을 쓰러뜨려!' }
  ];
  function gameTitle(id) {
    var g = GAMES.filter(function (x) { return x.id === id; })[0];
    return g ? g.title : '미니게임';
  }
  /* v40: 엄마 모드 무료 게임이면 '무료', 아니면 '★N' */
  function gameCostTag(g) { return (g && g.free) ? '무료' : ('★' + (g && g.cost != null ? g.cost : state.gameCost)); }
  /* ── v34: 게임 진행도(해금 레벨) ── */
  function gameProgressOf(kind) {
    if (!state.gameProgress || typeof state.gameProgress !== 'object') state.gameProgress = {};
    var v = parseInt(state.gameProgress[kind], 10);
    if (!(v >= 1 && v <= 3)) v = 1;
    return v;
  }
  function unlockNextLevel(kind, lv) {
    var cur = gameProgressOf(kind);
    if (lv >= cur && lv < 3) { state.gameProgress[kind] = lv + 1; return true; }
    return false;
  }

  function gameCardHTML() {
    var open = gameOpen();
    var lock = state.gameLock;
    var mom = !!ui.momUnlocked;
    var cost = state.gameCost;
    var left = hwLeftToday();
    var lockHTML;
    if (mom) {
      lockHTML = '<div class="game-open-banner is-mom-free"><span>👩</span><div><b>엄마 모드 — 무료로 게임 열기</b>' +
        '<small>숙제와 상관없이 바로 열 수 있고, 별이 차감되지 않아요</small></div></div>';
    } else if (!open) {
      lockHTML = '<div class="game-lock"><span class="game-lock-emoji">🔒</span><div><b>숙제를 다 해야 게임 열림!</b>' +
        '<small>오늘 숙제 ' + left + '개 남았어요. 숙제를 먼저 끝내자!</small></div></div>';
    } else if (lock) {
      lockHTML = '<div class="game-open-banner"><span>🎉</span><div><b>숙제 끝! 게임 열림!</b>' +
        '<small>별 ' + cost + '개로 1판 놀 수 있어요</small></div></div>';
    } else {
      lockHTML = '<div class="game-open-banner"><span>🎮</span><div><b>게임 열림!</b>' +
        '<small>별 ' + cost + '개로 1판 놀 수 있어요</small></div></div>';
    }
    var items = GAMES.map(function (g) {
      var pill = mom ? '무료 체험' : (open ? ('★' + cost + ' · 1판') : '🔒');
      var desc = g.desc;
      if (g.id === 'sudoku' || g.id === 'nonogram') {
        var lv = gameProgressOf(g.id);
        desc = g.desc + ' · Lv.' + lv;
        if (open) pill = mom ? ('Lv.' + lv + ' · 무료') : ('Lv.' + lv + ' · ★' + cost);
      }
      if (g.id === 'mob' && state.mobBattle && state.mobBattle.remainingMs > 0) {
        desc = '저장된 전투 있음 · ' + mobTimeStr(state.mobBattle.remainingMs) + ' 남음';
        if (open) pill = '▶ 이어하기';
      }
      return '<button class="game-item' + (open ? '' : ' is-locked') + '" data-act="game" data-game="' + g.id + '">' +
        '<span class="game-item-emoji">' + g.emoji + '</span>' +
        '<span class="game-item-text"><b>' + esc(g.title) + '</b><small>' + esc(desc) + '</small></span>' +
        '<span class="game-item-cost">' + pill + '</span></button>';
    }).join('');
    return '<div class="card game-card"><div class="card-head"><h2 class="card-title"><span class="emo">🎮</span>미니게임</h2>' +
      '<span class="card-sub">1판 · ' + (mom ? '엄마 모드 · 별 차감 없음' : ('별 ' + cost + '개' + (lock ? ' · 숙제 잠금' : ''))) + '</span></div>' +
      lockHTML + '<div class="game-list">' + items + '</div>' +
      '<p class="hint" style="margin-top:8px">' + (mom ? '엄마 모드에서는 게임을 해도 별이 차감되지 않아요. 지훈이 모드에서는 1판에 별 ' + cost + '개를 써요.' : '1판이 끝나면 자동으로 종료돼요. 다시 하려면 별을 다시 쓰면 돼요!') + '</p></div>';
  }

  function rewardShopHTML() {
    var bal = starBalance();
    var pending = (state.rewardRequests || []).filter(function (r) { return r.status === 'pending'; }).length;
    return '<div class="card" id="rewardShopCard"><div class="card-head"><h2 class="card-title"><span class="emo">🎁</span>보상 상점</h2>' +
      '<span class="card-sub">★ ' + bal + '개</span></div>' +
      (state.rewards.length ? state.rewards.map(function (r) {
        var ok = bal >= r.cost;
        return '<div class="reward-row' + (ok ? '' : ' is-locked') + '">' +
          '<div><div class="reward-name">' + esc(r.title) + '</div><div class="reward-cost">★ ' + r.cost + '개 필요</div></div>' +
          '<button class="btn btn-sm ' + (ok ? 'btn-primary' : 'btn-ghost') + '" data-act="reward" data-id="' + esc(r.id) + '">' + (ok ? '받을래요' : '별 더 모아요') + '</button></div>';
      }).join('') : '<p class="empty">보상이 없어요. 엄마 모드에서 추가해요.</p>') +
      '<button class="btn btn-soft btn-block" style="margin-top:6px" data-act="req-sheet">+ 갖고 싶은 보상 요청하기</button>' +
      (pending ? '<p class="hint" style="margin-top:8px">📨 엄마가 확인 중인 보상 요청 ' + pending + '개가 있어요!</p>' : '') +
      '</div>';
  }

  function cardDexHTML() {
    var owned = collectedCount();
    var total = CARDS.length;
    return '<div class="card dex-card" id="dexCard"><div class="dex-head"><h2 class="card-title"><span class="emo">🎴</span>픽셀 카드 도감 <span class="dex-total">' + total + '종</span></h2>' +
      '<span class="dex-progress">수집 ' + owned + ' / ' + total + '장</span></div>' +
      '<div class="gauge-track"><div class="gauge-fill" style="width:' + Math.round(owned / total * 100) + '%"></div></div>' +
      '<div class="cards-grid">' + CARDS.map(function (c) {
        var n = ownedCount(c.id);
        return '<div class="pcard rarity-' + c.rarity + (n ? '' : ' is-locked') + '" data-card="' + esc(c.id) + '">' +
          '<span class="pcard-rarity">' + RARITY[c.rarity].label + '</span>' +
          (n > 1 ? '<span class="pcard-count">×' + n + '</span>' : '') +
          '<div class="pcard-art' + (n ? '' : ' is-silhouette') + '">' + (n ? cardArtSVG(c) : '<span class="pcard-q">?</span>' + cardSilhouetteSVG(c)) + '</div>' +
          '<p class="pcard-name">' + esc(n ? c.name : '???') + '</p>' +
          '<div class="pcard-tag">' + (n ? (c.type === 'mob' ? '몹' : '아이템') : '???') + '</div>' +
          '<div class="pcard-stats">' + esc(n ? cardStatLine(c) : '???') + '</div></div>';
      }).join('') + '</div>' +
      '<p class="hint" style="margin-top:10px">미수집 칸은 ??? 실루엣이에요. 캡슐 뽑기로 하나씩 모아 보자!</p></div>';
  }

  function viewMission() {
    return starCardHTML() + starLogsCardHTML() + rulesCardHTML() + gachaHTML() + gameCardHTML() + rewardShopHTML() + cardDexHTML();
  }

  /* ─────────────────────────────────────────────
   * 17. 캡슐 뽑기 · 보상
   * ───────────────────────────────────────────── */
  function pickRarityFor(weights) {
    var w = weights || { normal: 45, rare: 30, epic: 18, legendary: 7 };
    var total = 0, k;
    for (k in w) total += w[k];
    var r = Math.random() * total;
    for (k in w) {
      if (!w[k]) continue;
      r -= w[k];
      if (r <= 0) return k;
    }
    return 'rare';
  }

  var gachaBusy = false;
  var pendingReveal = null;
  function drawCardAnimated(el) {
    if (gachaBusy) return;
    var tierId = (el && el.getAttribute('data-tier')) || 't3';
    var tier = GACHA_TIERS.filter(function (x) { return x.id === tierId; })[0] || GACHA_TIERS[0];
    var cost = tier.cost;
    if (starBalance() < cost) { toast('별이 ' + (cost - starBalance()) + '개 더 필요해요'); return; }
    gachaBusy = true;
    takeStars(cost, 'gacha', '캡슐 뽑기 · ' + tier.name);
    save();
    var machine = document.getElementById('gachaMachine');
    if (machine) machine.classList.add('is-shaking');
    setTimeout(function () {
      var chosen = pickRarityFor(tier.weights);
      var pool = CARDS.filter(function (c) { return c.rarity === chosen; });
      var card = pool[Math.floor(Math.random() * pool.length)] || CARDS[0];
      state.cards.owned[card.id] = ownedCount(card.id) + 1;
      state.cards.draws = (state.cards.draws || 0) + 1;
      /* 🎁 보너스 별 잭팟 이벤트 (+1 / +3 / +5 / +10 · 총 60%) */
      var br = Math.random();
      var bonusStars = 0;
      if (br < 0.05) bonusStars = 10;      // 5%
      else if (br < 0.15) bonusStars = 5;  // 10%
      else if (br < 0.35) bonusStars = 3;  // 20%
      else if (br < 0.60) bonusStars = 1;  // 25%
      if (bonusStars > 0) addStars(bonusStars, null, 'bonus', '캡슐 보너스 별');
      save(); render();
      showGachaAnticipation(card, tier, bonusStars);
    }, 620);
  }

  function showGachaAnticipation(card, tier, bonusStars) {
    var glowCls = bonusStars >= 10 ? 'glow-legendary' : ('glow-' + card.rarity);
    var hint = bonusStars >= 10 ? '잭팟 기운이 폭발한다!! 👑' :
      card.rarity === 'legendary' ? '황금빛이 번쩍!! 🔥' :
      card.rarity === 'epic' ? '보랏빛이 반짝!! ✨' :
      card.rarity === 'rare' ? '파란빛이 두근두근!' : '캡슐이 흔들려요!';
    pendingReveal = { card: card, tier: tier, bonusStars: bonusStars || 0, opened: false };
    openSheet('<div class="gacha-event ' + glowCls + '" id="gachaEventStage" data-act="gacha-open">' +
      '<div class="gacha-rays"></div>' +
      '<div class="gacha-event-tier">' + tier.emoji + ' ' + esc(tier.name) + '</div>' +
      '<div class="gacha-event-cap">' +
        '<svg viewBox="0 0 48 48" width="96" height="96" aria-hidden="true">' + capsuleSVG(24, 24, 21, tier.capColor) + '</svg>' +
      '</div>' +
      '<p class="gacha-event-txt">두근두근… ' + hint + '</p>' +
      '<p class="gacha-event-tap">탭해서 바로 열기!</p>' +
    '</div>');
    setTimeout(function () {
      if (pendingReveal && !pendingReveal.opened) openPendingGacha();
    }, 1150);
  }

  function openPendingGacha() {
    if (!pendingReveal || pendingReveal.opened) return;
    pendingReveal.opened = true;
    var card = pendingReveal.card, tier = pendingReveal.tier, bonusStars = pendingReveal.bonusStars || 0;
    pendingReveal = null;
    gachaBusy = false;
    showDrawResult(card, tier, bonusStars);
    if (bonusStars >= 10 || card.rarity === 'legendary') {
      confetti(window.innerWidth / 2, window.innerHeight * 0.34, 58);
    } else if (bonusStars >= 5 || card.rarity === 'epic') {
      confetti(window.innerWidth / 2, window.innerHeight * 0.36, 38);
    } else if (bonusStars > 0 || card.rarity === 'rare') {
      confetti(window.innerWidth / 2, window.innerHeight * 0.38, 22);
    }
  }

  function showDrawResult(card, tier, bonusStars) {
    var n = ownedCount(card.id);
    var isNew = n <= 1;
    var banner = card.rarity === 'legendary' ? '👑 전설 대박!!' :
      card.rarity === 'epic' ? '💜 에픽 획득!' :
      card.rarity === 'rare' ? '💎 레어 획득!' : '🎉 카드 획득!';
    var capColor = (tier && tier.capColor) || '#FF8FA3';
    var bonusHTML = bonusStars > 0
      ? '<div class="draw-bonus' + (bonusStars >= 10 ? ' is-jackpot' : '') + '">' +
        (bonusStars >= 10 ? '👑 잭팟 이벤트! 별 +' + bonusStars + '개 당첨!!' :
          bonusStars >= 5 ? '🌟 럭키 이벤트! 별 +' + bonusStars + '개 당첨!' :
          '🎁 보너스 이벤트! 별 +' + bonusStars + '개!') +
        '</div>'
      : '';
    openSheet('<div class="draw-stage draw-stage-' + card.rarity + '">' +
      '<div class="draw-banner rarity-b-' + card.rarity + '">' + banner + (isNew ? ' · NEW!' : '') + '</div>' +
      bonusHTML +
      '<div class="capsule-pop"><svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true">' + capsuleSVG(24, 24, 21, capColor) + '</svg></div>' +
      '<div class="draw-card rarity-' + card.rarity + '">' +
      '<div class="pcard-art">' + cardArtSVG(card) + '</div>' +
      '<p class="pcard-name" style="font-size:17px;text-align:center;margin:8px 0 2px">' + esc(card.name) + '</p>' +
      '<div class="pcard-tag" style="text-align:center">' + RARITY[card.rarity].label + ' · ' + (card.type === 'mob' ? '몹' : '아이템') + '</div>' +
      '<div class="pcard-stats" style="text-align:center">' + esc(cardStatLine(card)) + '</div></div></div>' +
      '<p class="draw-title">' + esc(card.name) + ' ' + (n > 1 ? '(×' + n + ')' : '') + '</p>' +
      '<p class="draw-sub">' + (isNew ? '✨ 도감에 새 카드가 추가됐어요!' : '중복 카드가 ×' + n + '로 쌓였어요') + ' · 수집 ' + collectedCount() + ' / ' + CARDS.length + '장</p>' +
      '<div class="sheet-actions"><button class="btn btn-primary" data-act="close-sheet">좋아!</button></div>');
  }

  function redeemReward(id) {
    var r = (state.rewards || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    if (starBalance() < r.cost) { toast('별이 ' + (r.cost - starBalance()) + '개 더 필요해요'); return; }
    openSheet(sheetHead(r.title, '★ ' + r.cost + '개를 써요. 엄마한테 보여 주세요!') +
      '<div class="sheet-body"><p class="hint">정말 받을까요? 받으면 별 ' + r.cost + '개가 차감돼요.</p></div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-primary" data-act="reward-ok" data-id="' + esc(r.id) + '">받기</button></div>');
  }

  function confirmReward(id) {
    var r = (state.rewards || []).filter(function (x) { return x.id === id; })[0];
    if (!r || starBalance() < r.cost) { closeSheet(); return; }
    takeStars(r.cost, 'reward', '보상 교환 · ' + r.title);
    state.shopHistory.unshift({ id: uid('shop'), rewardId: r.id, title: r.title, cost: r.cost, date: todayKey(), at: new Date().toISOString() });
    if (state.shopHistory.length > 40) state.shopHistory = state.shopHistory.slice(0, 40);
    save(); render(); closeSheet();
    confetti(window.innerWidth / 2, window.innerHeight * 0.38, 24);
    toast('보상을 받았어요! 엄마한테 보여 주세요 🎁', true);
  }

  /* ─────────────────────────────────────────────
   * 18. 1판 미니게임 (v34: 스도쿠 · 네모네모로직 · 미니 오목 · 몹 배틀)
   *     - 빙고 3×3 제거
   *     - 스도쿠 Lv.1(4×4) / Lv.2(6×6) / Lv.3(9×9)
   *     - 네모네모로직 Lv.1(5×5) / Lv.2(7×7) / Lv.3(10×10)
   *     - 몹 배틀: 실시간 오토배틀(턴 없음 · 자동 이동/공격 · 3분 제한 · 이어하기)
   * ───────────────────────────────────────────── */
  var SUDOKU_LEVELS = [
    { lv: 1, size: 4, boxR: 2, boxC: 2, shape: '4×4', title: 'Lv.1 · 4×4 입문', desc: '숫자 1~4 · 처음 해 보는 스도쿠' },
    { lv: 2, size: 6, boxR: 2, boxC: 3, shape: '6×6', title: 'Lv.2 · 6×6 도전', desc: '숫자 1~6 · 2×3 박스' },
    { lv: 3, size: 9, boxR: 3, boxC: 3, shape: '9×9', title: 'Lv.3 · 9×9 클래식', desc: '숫자 1~9 · 진짜 스도쿠!' }
  ];
  var NONO_LEVELS = [
    { lv: 1, size: 5, shape: '5×5', title: 'Lv.1 · 5×5', desc: '하트 · 별 · 다이아 · 웃는 얼굴 · 고양이' },
    { lv: 2, size: 7, shape: '7×7', title: 'Lv.2 · 7×7', desc: '집 · 고양이 · 우산 · 물고기 · 버섯 · 배' },
    { lv: 3, size: 10, shape: '10×10', title: 'Lv.3 · 10×10', desc: '로켓 · 검 · 방패 · 성 · 공룡 · 왕관' }
  ];
  /* ── v34: 스도쿠 퍼즐 세트(고유해 검증 완료) ── */
  var SUDOKU_SETS = {
    4: [
      { q: '0000300110020314', a: '4123324114322314' },
      { q: '4200030200240001', a: '4213134231242431' },
      { q: '0140300203240000', a: '2143341213244231' },
      { q: '0204012003000402', a: '3214412323411432' },
      { q: '0040040001204230', a: '1342241331244231' },
      { q: '2304010004303000', a: '2314412314323241' },
    ],
    6: [
      { q: '205600360400500060610004000246000050', a: '245613361425534162612534153246426351' },
      { q: '032400500030314000020300003514000200', a: '132456546132314625625341263514451263' },
      { q: '623005500060050120100000010030436000', a: '623415541362354126162543215634436251' },
      { q: '600100043600020061561034000002005000', a: '652143143625324561561234416352235416' },
      { q: '356240004306030102000400503020000000', a: '356241124356435162261435513624642513' },
      { q: '002050000203064520010436500000006005', a: '632154451263364521215436543612126345' },
    ],
    9: [
      { q: '000001520008060000240890700090100800320070604875002031030004069080309047010020300', a: '967431528158267493243895716694153872321978654875642931732584169586319247419726385' },
      { q: '500391004600008020070640050400060910710924008300800400805130007007000301030200040', a: '582391764694578123173642859458763912716924538329815476845136297267459381931287645' },
      { q: '600000325730600000004380000500000734263004008080003260040856170100000080056001403', a: '618947325735612849924385617591268734263174958487593261349856172172439586856721493' },
      { q: '000000008874090600002500901403605780700004512018700060041000800005087400000046130', a: '159463278874291653362578941423615789796834512518729364641352897935187426287946135' },
      { q: '000000732190830000000620100805340007000215003030009400059060304084070205320408000', a: '468591732192837546573624198815346927947215863236789451759162384684973215321458679' },
    ],
  };
  /* ── v34: 네모네모로직 픽셀 그림(힌트 고유해 검증 완료) ── */
  var NONO_SETS = {
    5: [
      { name: '하트', c: '#FF7EA8', g: ['.#.#.','#####','#####','.###.','..#..'] },
      { name: '다이아', c: '#60A5FA', g: ['..#..','.###.','#####','.###.','..#..'] },
      { name: '별', c: '#FBBF24', g: ['..#..','..#..','#####','.###.','.#.#.'] },
      { name: '웃는 얼굴', c: '#FACC15', g: ['#####','#...#','#.#.#','#...#','.###.'] },
      { name: '고양이', c: '#FB923C', g: ['#...#','#####','#.#.#','#####','.###.'] },
    ],
    7: [
      { name: '집', c: '#60A5FA', g: ['...#...','..###..','.#####.','#######','.#...#.','.#.#.#.','.#...#.'] },
      { name: '고양이', c: '#FB923C', g: ['#.....#','##...##','#######','#.#.#.#','#######','.#####.','..#.#..'] },
      { name: '우산', c: '#A78BFA', g: ['...#...','..###..','.#####.','#######','...#...','...#...','...#...'] },
      { name: '물고기', c: '#38BDF8', g: ['...#...','..###.#','.######','#######','.######','..###.#','...#...'] },
      { name: '버섯', c: '#F87171', g: ['..###..','.#####.','#######','.#...#.','..###..','..###..','..###..'] },
      { name: '배', c: '#34D399', g: ['...#...','...#...','...#...','...#...','.#####.','#######','.#####.'] },
    ],
    10: [
      { name: '로켓', c: '#F97316', g: ['....##....','...####...','...#..#...','...####...','...####...','..######..','.##.##.##.','.#..##..#.','....##....','...####...'] },
      { name: '검', c: '#64748B', g: ['....##....','....##....','....##....','....##....','....##....','...####...','.########.','....##....','....##....','....##....'] },
      { name: '방패', c: '#3B82F6', g: ['##########','##########','###.##.###','###.##.###','##########','##########','.########.','.########.','..######..','...####...'] },
      { name: '성', c: '#8B5CF6', g: ['#.##..##.#','#.##..##.#','##########','##########','####..####','####..####','##########','##########','.########.','..####....'] },
      { name: '공룡', c: '#22C55E', g: ['..###.....','.#####....','.#.#.##...','.#####....','..#####...','...#####..','...####...','..#..#....','..#..#....','.##..##...'] },
      { name: '왕관', c: '#F59E0B', g: ['#..#..#..#','##.#..#.##','##########','##########','##.####.##','##.####.##','##########','##########','.########.','##########'] },
    ],
  };

  function shuffleArr(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function createGame(type, cost) {
    cost = (cost == null) ? state.gameCost : cost;
    if (type === 'sudoku') {
      return { type: 'sudoku', cost: cost, phase: 'select', lvIdx: 0, lv: 1, size: 4, boxR: 2, boxC: 2,
        values: [], given: [], solution: [], sel: -1, done: false, won: false, summary: '', historyId: '' };
    }
    if (type === 'nonogram') {
      return { type: 'nonogram', cost: cost, phase: 'select', lvIdx: 0, lv: 1, size: 5,
        sol: [], marks: [], mode: 'fill', puzzleName: '', color: '#60A5FA', done: false, won: false, summary: '', historyId: '' };
    }
    if (type === 'omok') {
      var board = [];
      for (var i = 0; i < 81; i++) board.push(0);
      return { type: 'omok', cost: cost, board: board, turn: 1, done: false, won: false, summary: '', historyId: '' };
    }
    if (type === 'mob') {
      state.mobBattle = null;
      return { type: 'mob', cost: cost, phase: 'play', battle: mobNewBattle(), done: false, won: false, summary: '', historyId: '' };
    }
    return null;
  }

  function recordGameResult(g, result, summary) {
    if (!Array.isArray(state.gameHistory)) state.gameHistory = [];
    var entry = null;
    for (var i = 0; i < state.gameHistory.length; i++) {
      if (state.gameHistory[i] && g.historyId && state.gameHistory[i].id === g.historyId) { entry = state.gameHistory[i]; break; }
    }
    if (!entry) {
      entry = { id: g.historyId || uid('game'), game: g.type, title: gameTitle(g.type), cost: g.cost || 0,
        date: todayKey(), at: new Date().toISOString(), result: '', summary: '' };
      state.gameHistory.unshift(entry);
      if (state.gameHistory.length > 30) state.gameHistory = state.gameHistory.slice(0, 30);
    }
    entry.result = result;
    entry.summary = summary || '';
    entry.at = new Date().toISOString();
    return entry;
  }

  function startGame(id) {
    if (!gameOpen()) {
      toast('숙제를 다 해야 게임이 열려요! 숙제 ' + hwLeftToday() + '개 남았어요');
      return;
    }
    /* v40: 엄마 모드에서는 게임을 해도 별이 차감되지 않는다 (무료 테스트·체험) */
    var momFree = !!ui.momUnlocked;
    /* v34: 저장된 몹 배틀이 있으면 별을 쓰기 전에 '이어서 하기 / 새 게임' 선택 */
    if (id === 'mob' && state.mobBattle && state.mobBattle.remainingMs > 0) {
      ui.game = { type: 'mob-resume', cost: state.gameCost, free: momFree };
      ui.view = 'game';
      render();
      window.scrollTo({ top: 0 });
      return;
    }
    var cost = state.gameCost;
    if (!momFree && starBalance() < cost) { toast('별이 ' + (cost - starBalance()) + '개 더 필요해요'); return; }
    var g = createGame(id, cost);
    if (!g) return;
    if (momFree) { g.free = true; g.cost = 0; }
    else takeStars(cost, 'game', '미니게임 · ' + gameTitle(id));
    if (!Array.isArray(state.gameHistory)) state.gameHistory = [];
    var hid = uid('game');
    g.historyId = hid;
    state.gameHistory.unshift({ id: hid, game: id, title: gameTitle(id), cost: momFree ? 0 : cost, free: momFree || undefined, date: todayKey(), at: new Date().toISOString(), result: '', summary: '' });
    if (state.gameHistory.length > 30) state.gameHistory = state.gameHistory.slice(0, 30);
    ui.game = g;
    ui.view = 'game';
    save(); render();
    window.scrollTo({ top: 0 });
  }

  function endGame(g, won, summary) {
    g.done = true; g.won = !!won; g.summary = summary || '';
    recordGameResult(g, won ? 'win' : 'done', g.summary);
    save(); render();
    if (won) confetti(window.innerWidth / 2, window.innerHeight * 0.3, 30);
  }

  function closeGame() {
    if (ui.game && ui.game.type === 'mob' && ui.game.phase === 'play') mobSnapshot(ui.game);
    mobStopLoop();
    ui.game = null;
    ui.view = 'mission';
    render();
    window.scrollTo({ top: 0 });
  }

  function viewGame() {
    var g = ui.game;
    if (!g) { ui.view = 'mission'; return viewMission(); }
    if (g.type === 'sudoku') return sudokuViewHTML(g);
    if (g.type === 'nonogram') return nonoViewHTML(g);
    if (g.type === 'mob-resume') return mobResumeHTML(g);
    if (g.type === 'mob') return g.phase === 'done' ? gameResultHTML(g) : mobHTML(g);
    if (g.type === 'omok') return g.done ? gameResultHTML(g) : omokHTML(g);
    return '';
  }

  function gameResultHTML(g) {
    var title = g.resultTitle || (g.type === 'omok' ? (g.won ? '오목 승리! 🎉' : '1판 끝! 도전 완료')
      : g.type === 'mob' ? (g.won ? '몹 배틀 승리! 🎉' : '시간 종료! 아쉽게 졌어요')
      : (g.won ? '1판 클리어! 🎉' : '1판 끝! 도전 완료'));
    return '<div class="card game-result">' +
      '<div class="game-result-emoji">' + (g.won ? '🏆' : '🎯') + '</div>' +
      '<h2>' + esc(title) + '</h2>' +
      '<p>' + esc(g.summary || '') + '</p>' +
      '<div class="game-result-cost">' + (g.free ? '👩 엄마 모드 · 별 차감 없음' : '⭐ 별 ' + g.cost + '개 사용 · 1판 완료') + '</div>' +
      '<button class="btn btn-primary btn-lg btn-block" data-act="game-close">닫기</button>' +
      '<p class="hint center">' + (g.free ? '엄마 모드에서는 별이 차감되지 않아요!' : '다시 하려면 별을 다시 쓰면 돼요!') + '</p></div>';
  }

  /* ── 레벨 선택 공통 ── */
  function levelListHTML(levels, unlocked, act) {
    return levels.map(function (L) {
      var lock = L.lv > unlocked;
      return '<button class="lv-item' + (lock ? ' is-locked' : '') + '" data-act="' + act + '" data-lv="' + L.lv + '"' + (lock ? ' disabled' : '') + '>' +
        '<span class="lv-badge">' + esc(L.shape) + '</span>' +
        '<span class="lv-text"><b>' + esc(L.title) + '</b><small>' + esc(L.desc) + '</small></span>' +
        '<span class="lv-state">' + (lock ? '🔒 잠김' : '도전! ▶') + '</span></button>';
    }).join('');
  }

  /* ─────────────────────────────────────────────
   * 18-1. 스도쿠 (Lv.1 4×4 · Lv.2 6×6 · Lv.3 9×9)
   * ───────────────────────────────────────────── */
  function sudokuStartLevel(g, lvIdx) {
    var L = SUDOKU_LEVELS[lvIdx];
    if (!L) return;
    var set = SUDOKU_SETS[L.size] || [];
    var pick = set[Math.floor(Math.random() * set.length)] || { q: '', a: '' };
    var n = L.size, i;
    g.lvIdx = lvIdx; g.lv = L.lv; g.size = n; g.boxR = L.boxR; g.boxC = L.boxC;
    g.values = []; g.given = []; g.solution = [];
    for (i = 0; i < n * n; i++) {
      var qc = parseInt(pick.q.charAt(i), 10) || 0;
      g.solution.push(parseInt(pick.a.charAt(i), 10) || 0);
      g.values.push(qc);
      g.given.push(qc > 0);
    }
    g.sel = -1; g.phase = 'play'; g.done = false; g.won = false; g.summary = '';
  }
  function sudokuConflicts(g) {
    var n = g.size, L = SUDOKU_LEVELS[g.lvIdx], bad = {}, v = g.values;
    function markGroup(idxs) {
      var seen = {};
      idxs.forEach(function (i) { var x = v[i]; if (!x) return; (seen[x] = seen[x] || []).push(i); });
      Object.keys(seen).forEach(function (k) {
        var arr = seen[k];
        if (arr.length > 1) arr.forEach(function (i) { if (!g.given[i]) bad[i] = true; });
      });
    }
    var r, c, dr, dc;
    for (r = 0; r < n; r++) { var row = []; for (c = 0; c < n; c++) row.push(r * n + c); markGroup(row); }
    for (c = 0; c < n; c++) { var col = []; for (r = 0; r < n; r++) col.push(r * n + c); markGroup(col); }
    for (var br = 0; br < n; br += L.boxR) {
      for (var bc = 0; bc < n; bc += L.boxC) {
        var box = [];
        for (dr = 0; dr < L.boxR; dr++) for (dc = 0; dc < L.boxC; dc++) box.push((br + dr) * n + (bc + dc));
        markGroup(box);
      }
    }
    return bad;
  }
  function sudokuSolved(g) {
    for (var i = 0; i < g.solution.length; i++) if (g.values[i] !== g.solution[i]) return false;
    return true;
  }
  function sudokuGridHTML(g, readonly) {
    var n = g.size, L = SUDOKU_LEVELS[g.lvIdx];
    var sel = readonly ? -1 : g.sel;
    var selVal = (sel >= 0) ? g.values[sel] : 0;
    var bad = readonly ? {} : sudokuConflicts(g);
    var cells = '';
    for (var i = 0; i < n * n; i++) {
      var r = Math.floor(i / n), c = i % n;
      var v = g.values[i];
      var cls = 'sdk-cell';
      if (c !== n - 1 && (c + 1) % L.boxC === 0) cls += ' br-thick';
      if (r !== n - 1 && (r + 1) % L.boxR === 0) cls += ' bb-thick';
      if (g.given[i]) cls += ' is-given';
      if (v) cls += ' is-filled';
      if (sel === i) cls += ' is-sel';
      if (v && selVal && v === selVal && sel !== i) cls += ' is-same';
      if (v && bad[i]) cls += ' is-bad';
      cells += '<button class="' + cls + '" data-act="sudoku-cell" data-i="' + i + '" aria-label="' + (r + 1) + '행 ' + (c + 1) + '열' + (readonly ? '' : ' 칸') + '">' + (v ? v : '') + '</button>';
    }
    return '<div class="sdk-grid sdk-n' + n + '" role="grid">' + cells + '</div>';
  }
  function sudokuViewHTML(g) {
    var L = (g.phase === 'play' || g.phase === 'clear') ? SUDOKU_LEVELS[g.lvIdx] : null;
    var unlocked = gameProgressOf('sudoku');
    var head = '<div class="card game-head"><div class="card-head"><h2 class="card-title"><span class="emo">🔢</span>스도쿠</h2>' +
      '<span class="card-sub">' + (L ? ('Lv.' + L.lv + ' · ' + L.shape + ' · ' + gameCostTag(g)) : (gameCostTag(g) + ' · 1판')) + '</span></div>';
    if (g.phase === 'select') {
      return head + '<p class="game-tip">가로·세로·네모 박스에 1부터 차례대로 숫자를 한 번씩만! Lv.1부터 차례로 깨면 다음 레벨이 열려요.</p></div>' +
        '<div class="card sdk-card"><div class="lv-list">' + levelListHTML(SUDOKU_LEVELS, unlocked, 'sudoku-pick') + '</div>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="game-close">닫기</button></div>';
    }
    if (g.phase === 'clear') return sudokuClearHTML(g, head);
    var n = g.size;
    var digits = '';
    for (var d = 1; d <= n; d++) digits += '<button class="sdk-key' + (g.sel >= 0 && g.values[g.sel] === d ? ' is-on' : '') + '" data-act="sudoku-num" data-n="' + d + '">' + d + '</button>';
    return head + '<p class="game-tip">빈칸을 누르고 아래 숫자를 눌러 채워요. 같은 줄에 같은 숫자가 있으면 빨갛게 보여요!</p></div>' +
      '<div class="card sdk-card">' +
        sudokuGridHTML(g, false) +
        '<div class="sdk-pad sdk-pad-n' + n + '"><div class="sdk-keys sdk-keys-n' + n + '">' + digits + '</div>' +
        '<button class="sdk-key sdk-erase" data-act="sudoku-erase" aria-label="지우기">⌫</button></div>' +
        '<div class="sdk-foot"><span class="sdk-progress" id="sdkProgress">빈칸 ' + sudokuEmptyCount(g) + '개 남음</span>' +
        '<button class="btn btn-ghost btn-sm" data-act="sudoku-levels">레벨 선택</button></div>' +
      '</div>';
  }
  function sudokuEmptyCount(g) {
    var n = 0;
    for (var i = 0; i < g.values.length; i++) if (!g.values[i]) n++;
    return n;
  }
  function sudokuClearHTML(g, head) {
    var L = SUDOKU_LEVELS[g.lvIdx];
    var next = SUDOKU_LEVELS[g.lvIdx + 1];
    return head + '<p class="game-tip">완성했어요! 🎉</p></div>' +
      '<div class="card game-result sdk-result">' +
      '<div class="game-result-emoji">🏆</div>' +
      '<h2>스도쿠 Lv.' + L.lv + ' 클리어!</h2>' +
      '<p>' + esc(L.shape) + ' 스도쿠 완성!' + (next ? ' 다음 레벨 Lv.' + next.lv + '이 열렸어요!' : ' 9×9 클래식까지 모두 깼어요! 스도쿠 마스터! 🏅') + '</p>' +
      '<div class="sdk-done-wrap">' + sudokuGridHTML(g, true) + '</div>' +
      (next ? '<button class="btn btn-primary btn-lg btn-block" data-act="sudoku-next" data-lv="' + next.lv + '">다음 레벨 Lv.' + next.lv + ' (' + esc(next.shape) + ') 도전! →</button>' : '') +
      '<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="game-close">닫기</button>' +
      '<p class="hint center">같은 1판 안에서 다음 레벨로 이어서 도전해요!</p></div>';
  }
  function sudokuPick(lv) {
    var g = ui.game;
    if (!g || g.type !== 'sudoku') return;
    if (lv < 1 || lv > 3) return;
    if (lv > gameProgressOf('sudoku')) { toast('아직 잠긴 레벨이에요! 앞 레벨을 먼저 깨 주세요'); return; }
    sudokuStartLevel(g, lv - 1);
    render();
    window.scrollTo({ top: 0 });
  }
  function sudokuTapCell(i) {
    var g = ui.game;
    if (!g || g.type !== 'sudoku' || g.phase !== 'play') return;
    g.sel = i;
    render();
  }
  function sudokuNum(num) {
    var g = ui.game;
    if (!g || g.type !== 'sudoku' || g.phase !== 'play') return;
    if (g.sel < 0) { toast('먼저 숫자를 넣을 빈칸을 눌러 주세요!'); return; }
    if (g.given[g.sel]) { toast('이 칸은 처음부터 주어진 숫자예요'); return; }
    g.values[g.sel] = num;
    var bad = sudokuConflicts(g);
    if (bad[g.sel]) toast('앗, 같은 줄에 ' + num + '이(가) 또 있어요!');
    if (sudokuSolved(g)) { sudokuClear(g); return; }
    save(); render();
  }
  function sudokuErase() {
    var g = ui.game;
    if (!g || g.type !== 'sudoku' || g.phase !== 'play') return;
    if (g.sel < 0 || g.given[g.sel] || !g.values[g.sel]) return;
    g.values[g.sel] = 0;
    save(); render();
  }
  function sudokuClear(g) {
    var L = SUDOKU_LEVELS[g.lvIdx];
    g.phase = 'clear'; g.done = true; g.won = true;
    g.summary = 'Lv.' + L.lv + ' ' + L.shape + ' 스도쿠 완성!';
    unlockNextLevel('sudoku', L.lv);
    recordGameResult(g, 'win', g.summary);
    save(); render();
    confetti(window.innerWidth / 2, window.innerHeight * 0.3, 30);
  }

  /* ─────────────────────────────────────────────
   * 18-2. 네모네모로직 (Lv.1 5×5 · Lv.2 7×7 · Lv.3 10×10)
   * ───────────────────────────────────────────── */
  function nonoStartLevel(g, lvIdx) {
    var L = NONO_LEVELS[lvIdx];
    if (!L) return;
    var arr = NONO_SETS[L.size] || [];
    var pz = arr[Math.floor(Math.random() * arr.length)];
    var n = L.size, r, c;
    g.lvIdx = lvIdx; g.lv = L.lv; g.size = n;
    g.puzzleName = pz.name; g.color = pz.c;
    g.sol = []; g.marks = [];
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        g.sol.push(pz.g[r].charAt(c) === '#' ? 1 : 0);
        g.marks.push(0);
      }
    }
    g.mode = 'fill'; g.phase = 'play'; g.done = false; g.won = false; g.summary = '';
  }
  function nonoRunsOf(arr) {
    var out = [], c = 0, i;
    for (i = 0; i < arr.length; i++) {
      if (arr[i]) c++;
      else if (c) { out.push(c); c = 0; }
    }
    if (c) out.push(c);
    return out.length ? out : [0];
  }
  function nonoCluesOf(g) {
    var n = g.size, rc = [], cc = [], r, c, arr;
    for (r = 0; r < n; r++) {
      arr = [];
      for (c = 0; c < n; c++) arr.push(g.sol[r * n + c]);
      rc.push(nonoRunsOf(arr));
    }
    for (c = 0; c < n; c++) {
      arr = [];
      for (r = 0; r < n; r++) arr.push(g.sol[r * n + c]);
      cc.push(nonoRunsOf(arr));
    }
    return { rows: rc, cols: cc };
  }
  function nonoBoardHTML(g) {
    var n = g.size, cl = nonoCluesOf(g), marks = g.marks;
    var r, c, arr;
    var rowDone = [], colDone = [];
    for (r = 0; r < n; r++) {
      arr = [];
      for (c = 0; c < n; c++) arr.push(marks[r * n + c] === 1 ? 1 : 0);
      rowDone.push(nonoRunsOf(arr).join(',') === cl.rows[r].join(','));
    }
    for (c = 0; c < n; c++) {
      arr = [];
      for (r = 0; r < n; r++) arr.push(marks[r * n + c] === 1 ? 1 : 0);
      colDone.push(nonoRunsOf(arr).join(',') === cl.cols[c].join(','));
    }
    var html = '<div class="nono-grid nono-n' + n + '" role="grid">';
    html += '<div class="nono-corner"></div>';
    for (c = 0; c < n; c++) {
      html += '<div class="nono-cclue' + (colDone[c] ? ' is-done' : '') + '" data-col="' + c + '">' +
        cl.cols[c].map(function (v) { return '<span>' + v + '</span>'; }).join('') + '</div>';
    }
    for (r = 0; r < n; r++) {
      html += '<div class="nono-rclue' + (rowDone[r] ? ' is-done' : '') + '" data-row="' + r + '">' +
        cl.rows[r].map(function (v) { return '<span>' + v + '</span>'; }).join('') + '</div>';
      for (c = 0; c < n; c++) {
        var i = r * n + c, m = marks[i];
        html += '<button class="nono-cell' + (m === 1 ? ' is-fill' : m === 2 ? ' is-x' : '') + '" data-act="nono-cell" data-i="' + i + '" aria-label="' + (r + 1) + '행 ' + (c + 1) + '열"></button>';
      }
    }
    html += '</div>';
    return html;
  }
  function nonoViewHTML(g) {
    var L = (g.phase === 'play' || g.phase === 'clear') ? NONO_LEVELS[g.lvIdx] : null;
    var unlocked = gameProgressOf('nonogram');
    var head = '<div class="card game-head"><div class="card-head"><h2 class="card-title"><span class="emo">🧩</span>네모네모로직</h2>' +
      '<span class="card-sub">' + (L ? ('Lv.' + L.lv + ' · ' + L.shape + ' · ' + gameCostTag(g)) : (gameCostTag(g) + ' · 1판')) + '</span></div>';
    if (g.phase === 'select') {
      return head + '<p class="game-tip">위·왼쪽 숫자는 칠해야 하는 칸의 개수예요. 칠하기 / ✕ 표시를 골라 칸을 눌러 그림을 완성해요!</p></div>' +
        '<div class="card nono-card"><div class="lv-list">' + levelListHTML(NONO_LEVELS, unlocked, 'nono-pick') + '</div>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="game-close">닫기</button></div>';
    }
    if (g.phase === 'clear') return nonoClearHTML(g, head);
    var filled = 0;
    for (var k = 0; k < g.marks.length; k++) if (g.marks[k] === 1) filled++;
    return head + '<p class="game-tip">숫자만큼 이어지는 칸을 칠해요. 힌트를 다 맞춘 줄은 흐리게 바뀌어요!</p></div>' +
      '<div class="card nono-card">' +
        '<div class="nono-modes">' +
          '<button class="nono-mode' + (g.mode === 'fill' ? ' is-on' : '') + '" data-act="nono-mode" data-mode="fill">■ 칠하기</button>' +
          '<button class="nono-mode' + (g.mode === 'x' ? ' is-on' : '') + '" data-act="nono-mode" data-mode="x">✕ 표시</button>' +
        '</div>' +
        nonoBoardHTML(g) +
        '<div class="sdk-foot"><span class="sdk-progress" id="nonoProgress">' + filled + '칸 칠함</span>' +
        '<button class="btn btn-ghost btn-sm" data-act="nono-levels">레벨 선택</button></div>' +
      '</div>';
  }
  function nonoClearHTML(g, head) {
    var next = NONO_LEVELS[g.lvIdx + 1];
    var px = '<div class="nono-pixel" style="grid-template-columns:repeat(' + g.size + ',1fr)">' +
      g.sol.map(function (v) { return '<i' + (v ? ' class="on" style="background:' + g.color + '"' : '') + '></i>'; }).join('') + '</div>';
    return head + '<p class="game-tip">그림을 찾았어요! 🎉</p></div>' +
      '<div class="card game-result nono-result">' +
      '<div class="game-result-emoji">🎉</div>' +
      '<h2>‘' + esc(g.puzzleName) + '’ 완성!</h2>' +
      '<p>숨은 그림은 바로 ‘' + esc(g.puzzleName) + '’!' + (next ? ' 다음 레벨 Lv.' + next.lv + '이 열렸어요!' : ' 10×10까지 모두 완성! 네모네모로직 마스터! 🏅') + '</p>' +
      '<div class="nono-reveal-wrap">' + px + '</div>' +
      (next ? '<button class="btn btn-primary btn-lg btn-block" data-act="nono-next" data-lv="' + next.lv + '">다음 레벨 Lv.' + next.lv + ' (' + esc(next.shape) + ') 도전! →</button>' : '') +
      '<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="game-close">닫기</button>' +
      '<p class="hint center">같은 1판 안에서 다음 레벨로 이어서 도전해요!</p></div>';
  }
  function nonoPick(lv) {
    var g = ui.game;
    if (!g || g.type !== 'nonogram') return;
    if (lv < 1 || lv > 3) return;
    if (lv > gameProgressOf('nonogram')) { toast('아직 잠긴 레벨이에요! 앞 레벨을 먼저 깨 주세요'); return; }
    nonoStartLevel(g, lv - 1);
    render();
    window.scrollTo({ top: 0 });
  }
  function nonoTap(i) {
    var g = ui.game;
    if (!g || g.type !== 'nonogram' || g.phase !== 'play') return;
    if (!(i >= 0 && i < g.marks.length)) return;
    if (g.mode === 'fill') g.marks[i] = g.marks[i] === 1 ? 0 : 1;
    else g.marks[i] = g.marks[i] === 2 ? 0 : 2;
    var ok = true;
    for (var k = 0; k < g.sol.length; k++) {
      if ((g.marks[k] === 1 ? 1 : 0) !== g.sol[k]) { ok = false; break; }
    }
    if (ok) { nonoClear(g); return; }
    save(); render();
  }
  function nonoClear(g) {
    var L = NONO_LEVELS[g.lvIdx];
    g.phase = 'clear'; g.done = true; g.won = true;
    g.summary = 'Lv.' + L.lv + ' ‘' + g.puzzleName + '’ 완성!';
    unlockNextLevel('nonogram', L.lv);
    recordGameResult(g, 'win', g.summary);
    save(); render();
    confetti(window.innerWidth / 2, window.innerHeight * 0.3, 30);
  }

  /* ── 미니 오목 9×9 ── */
  function omokHTML(g) {
    var cells = '';
    for (var i = 0; i < 81; i++) {
      var v = g.board[i];
      cells += '<button class="omok-cell" data-act="omok-cell" data-i="' + i + '" aria-label="' + (i + 1) + '번 칸">' +
        (v ? '<span class="stone ' + (v === 1 ? 'is-black' : 'is-white') + '"></span>' : '') + '</button>';
    }
    var moving = g.turn === 1;
    return '<div class="card game-head"><div class="card-head"><h2 class="card-title"><span class="emo">⚫</span>미니 오목 9×9</h2>' +
      '<span class="card-sub">1판 · ' + gameCostTag(g) + '</span></div>' +
      '<p class="game-tip">나(● 흑돌)가 먼저 두고 AI(○ 백돌)가 아주 쉽게 둬요. 가로·세로·대각선 5개를 먼저 만들면 승리!</p></div>' +
      '<div class="card omok-card">' +
        '<div class="omok-turn' + (moving ? ' is-me' : '') + '">' + (moving ? '● 내 차례! 빈 칸을 눌러 흑돌을 놓아요' : '○ AI 백돌이 두는 중…') + '</div>' +
        '<div class="omok-board">' + cells + '</div>' +
      '</div>';
  }
  var OMOK_DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function omokWin(board, idx, who) {
    var r0 = Math.floor(idx / 9), c0 = idx % 9;
    for (var d = 0; d < OMOK_DIRS.length; d++) {
      var dr = OMOK_DIRS[d][0], dc = OMOK_DIRS[d][1];
      var cnt = 1;
      for (var s = 1; s <= 4; s++) {
        var r = r0 + dr * s, c = c0 + dc * s;
        if (r < 0 || r > 8 || c < 0 || c > 8 || board[r * 9 + c] !== who) break;
        cnt++;
      }
      for (var s2 = 1; s2 <= 4; s2++) {
        var r2 = r0 - dr * s2, c2 = c0 - dc * s2;
        if (r2 < 0 || r2 > 8 || c2 < 0 || c2 > 8 || board[r2 * 9 + c2] !== who) break;
        cnt++;
      }
      if (cnt >= 5) return true;
    }
    return false;
  }
  function omokFindWin(board, who) {
    for (var i = 0; i < 81; i++) {
      if (board[i] !== 0) continue;
      board[i] = who;
      var win = omokWin(board, i, who);
      board[i] = 0;
      if (win) return i;
    }
    return -1;
  }
  function omokAiPick(board) {
    var block = omokFindWin(board, 1);
    if (block >= 0) return block;
    var cands = [];
    for (var i = 0; i < 81; i++) {
      if (board[i] !== 0) continue;
      var r = Math.floor(i / 9), c = i % 9, near = false;
      for (var dr = -1; dr <= 1 && !near; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          var rr = r + dr, cc = c + dc;
          if (rr < 0 || rr > 8 || cc < 0 || cc > 8) continue;
          if (board[rr * 9 + cc] !== 0) { near = true; break; }
        }
      }
      if (near) cands.push(i);
    }
    if (!cands.length) return 40;
    return cands[Math.floor(Math.random() * cands.length)];
  }
  function omokTap(i) {
    var g = ui.game;
    if (!g || g.done || g.type !== 'omok' || g.turn !== 1 || g.board[i] !== 0) return;
    g.board[i] = 1;
    if (omokWin(g.board, i, 1)) { endGame(g, true, '5목 완성! 오목 승리!'); return; }
    if (g.board.every(function (v) { return v !== 0; })) { endGame(g, false, '판이 가득 찼어요! 1판 완료'); return; }
    g.turn = 2;
    render();
    var gameRef = g;
    setTimeout(function () {
      if (ui.game !== gameRef || gameRef.done || gameRef.turn !== 2) return;
      var aiWin = omokFindWin(gameRef.board, 2);
      var move = aiWin >= 0 ? aiWin : omokAiPick(gameRef.board);
      gameRef.board[move] = 2;
      if (omokWin(gameRef.board, move, 2)) { endGame(gameRef, false, 'AI가 5목을 만들었어요! 1판 완료 · 다시 도전!'); return; }
      if (gameRef.board.every(function (v) { return v !== 0; })) { endGame(gameRef, false, '판이 가득 찼어요! 1판 완료'); return; }
      gameRef.turn = 1;
      render();
    }, 420);
  }

  /* ─────────────────────────────────────────────
   * 18-3. 몹 배틀 — 실시간 오토배틀 (v34)
   *   시작: 양쪽 똑같은 기본 몹 1마리 + 코인 100
   *   킬 보상 +50코인 · 소환 쿨타임 1.8초 · 3분 타이머 · 저장/이어하기
   * ───────────────────────────────────────────── */
  var MOB_KINDS = {
    basic: { id: 'basic', name: '초원 슬라임', short: '슬라임', cardId: 'slime', emoji: '🟢', cost: 40, hp: 60, atk: 8, range: 10, speed: 12, interval: 0.9 },
    tank: { id: 'tank', name: '돌 골렘', short: '골렘', cardId: 'golem-stone', emoji: '🪨', cost: 60, hp: 130, atk: 5, range: 9.5, speed: 7.5, interval: 1.1 },
    ranged: { id: 'ranged', name: '네모 해골 궁수', short: '궁수', cardId: 'skeleton', emoji: '🏹', cost: 80, hp: 45, atk: 15, range: 24, speed: 9, interval: 1.3 }
  };
  var MOB_ORDER = ['basic', 'tank', 'ranged'];
  var MOB_BATTLE_MS = 180000;
  var MOB_START_COINS = 100;
  var MOB_KILL_COINS = 50;
  var MOB_SUMMON_CD = 1800;
  var MOB_INCOME_TICK = 4;      /* 1초마다 양쪽 모두 +4코인 (시작 1초는 100 그대로) */
  var MOB_MAX_UNITS = 8;
  var MOB_AI_THINK_MS = 1100;
  var MOB_SAVE_EVERY_MS = 20000;

  function mobTimeStr(ms) {
    var s = Math.max(0, Math.ceil((ms || 0) / 1000));
    return Math.floor(s / 60) + ':' + pad2(s % 60);
  }
  function mobMakeUnit(id, side, kind, x, y) {
    var K = MOB_KINDS[kind] || MOB_KINDS.basic;
    return { id: id, side: side, kind: kind, x: x, y: y, hp: K.hp, maxHp: K.hp, cd: 0.2 };
  }
  function mobNewBattle() {
    return {
      v: 1, remainingMs: MOB_BATTLE_MS,
      coinsMe: MOB_START_COINS, coinsFoe: MOB_START_COINS,
      killsMe: 0, killsFoe: 0,
      cdMe: 0, cdFoe: 0, aiMs: 1200, autoSaveMs: MOB_SAVE_EVERY_MS, incMs: 1000, seq: 2,
      mobs: [
        mobMakeUnit(1, 'me', 'basic', 50, 84),
        mobMakeUnit(2, 'foe', 'basic', 50, 16)
      ]
    };
  }
  function mobFixBattle(b) {
    if (!b || typeof b !== 'object') b = mobNewBattle();
    if (!Array.isArray(b.mobs)) b.mobs = [];
    b.remainingMs = Math.max(0, +b.remainingMs || 0);
    b.coinsMe = +b.coinsMe || 0; b.coinsFoe = +b.coinsFoe || 0;
    b.killsMe = +b.killsMe || 0; b.killsFoe = +b.killsFoe || 0;
    b.cdMe = +b.cdMe || 0; b.cdFoe = +b.cdFoe || 0;
    b.aiMs = +b.aiMs || MOB_AI_THINK_MS; b.autoSaveMs = +b.autoSaveMs || MOB_SAVE_EVERY_MS;
    if (!(b.incMs >= 0)) b.incMs = 1000;
    b.seq = +b.seq || b.mobs.length;
    b.mobs = b.mobs.filter(function (u) { return u && u.hp > 0 && MOB_KINDS[u.kind]; }).map(function (u) {
      var K = MOB_KINDS[u.kind];
      u.x = Math.max(4, Math.min(96, +u.x || 50));
      u.y = Math.max(5, Math.min(95, +u.y || (u.side === 'me' ? 84 : 16)));
      u.maxHp = +u.maxHp || K.hp; u.hp = Math.min(u.maxHp, +u.hp || K.hp); u.cd = +u.cd || 0;
      return u;
    });
    return b;
  }
  function mobSnapshot(g) {
    if (!g || g.type !== 'mob' || g.phase !== 'play' || !g.battle) return;
    var b = clone(g.battle);
    b.remainingMs = Math.max(0, Math.round(b.remainingMs));
    delete b.autoSaveMs;
    b.historyId = g.historyId || ''; /* v40: 이어하기 때도 같은 게임 기록에 이어 쓰기 */
    b.cost = g.cost || 0;
    b.free = !!g.free;
    state.mobBattle = b;
  }
  function mobSnapshotIfPlaying() {
    if (ui.game && ui.game.type === 'mob' && ui.game.phase === 'play') mobSnapshot(ui.game);
  }

  var mobTimer = null, mobLastTs = 0, mobEls = {}, mobArena = null, mobFxLayer = null;
  function mobNowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function mobStopLoop() {
    if (mobTimer) { clearInterval(mobTimer); mobTimer = null; }
    mobEls = {}; mobArena = null; mobFxLayer = null;
  }
  function mobStartLoop() {
    if (mobTimer) return;
    mobLastTs = mobNowMs();
    mobTimer = setInterval(mobLoopStep, 60);
  }
  function mobSpawnEl(g, u) {
    if (!mobArena) return;
    var K = MOB_KINDS[u.kind] || MOB_KINDS.basic;
    var card = typeof cardById === 'function' ? cardById(K.cardId) : null;
    var el = document.createElement('div');
    el.className = 'mobb-unit ' + (u.side === 'me' ? 'is-me' : 'is-foe');
    el.setAttribute('data-uid', u.id);
    el.innerHTML = '<span class="mobb-art">' + (card ? cardArtSVG(card) : K.emoji) + '</span>' +
      '<span class="mobb-hp"><i></i></span>';
    mobArena.appendChild(el);
    mobEls[u.id] = el;
    mobPlaceEl(u, el);
  }
  function mobPlaceEl(u, el) {
    el.style.left = u.x.toFixed(2) + '%';
    el.style.top = u.y.toFixed(2) + '%';
    var bar = el.querySelector('.mobb-hp i');
    if (bar) bar.style.width = Math.max(0, Math.min(100, Math.round(u.hp / u.maxHp * 100))) + '%';
  }
  function mobMount() {
    var g = ui.game;
    if (!g || g.type !== 'mob' || g.phase !== 'play' || !g.battle) return;
    mobArena = document.getElementById('mobbArena');
    mobFxLayer = document.getElementById('mobbFx');
    if (!mobArena) return;
    mobEls = {};
    Array.prototype.forEach.call(mobArena.querySelectorAll('.mobb-unit'), function (n) { n.remove(); });
    mobFixBattle(g.battle);
    g.battle.mobs.forEach(function (u) { mobSpawnEl(g, u); });
    mobSyncDom(g);
    mobStartLoop();
  }
  function mobFloat(g, x, y, text, cls) {
    if (!mobFxLayer || !mobFxLayer.isConnected) return;
    var f = document.createElement('div');
    f.className = 'mobb-float' + (cls ? ' ' + cls : '');
    f.style.left = x + '%';
    f.style.top = y + '%';
    f.textContent = text;
    mobFxLayer.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 750);
  }
  function mobShot(from, to) {
    if (!mobFxLayer || !mobFxLayer.isConnected) return;
    var s = document.createElement('div');
    s.className = 'mobb-shot';
    s.style.left = from.x + '%';
    s.style.top = from.y + '%';
    mobFxLayer.appendChild(s);
    requestAnimationFrame(function () { s.style.left = to.x + '%'; s.style.top = to.y + '%'; });
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 170);
  }
  function mobFlash(g, target) {
    var el = mobEls[target.id];
    if (!el) return;
    el.classList.remove('is-hit');
    void el.offsetWidth;
    el.classList.add('is-hit');
    setTimeout(function () { if (el.classList.contains('is-hit')) el.classList.remove('is-hit'); }, 160);
  }
  function mobDist(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function mobSummon(g, side, kind) {
    var b = g.battle, K = MOB_KINDS[kind];
    if (!K) return false;
    var mine = side === 'me';
    var alive = b.mobs.filter(function (x) { return x.side === side && x.hp > 0; }).length;
    if (alive >= MOB_MAX_UNITS) return false;
    if (mine) {
      if (b.cdMe > 0) { toast('소환 쿨타임! ' + (b.cdMe / 1000).toFixed(1) + '초만 기다려 주세요'); return false; }
      if (b.coinsMe < K.cost) { toast('코인이 ' + Math.ceil(K.cost - b.coinsMe) + '개 더 필요해요'); return false; }
      b.coinsMe -= K.cost; b.cdMe = MOB_SUMMON_CD;
    } else {
      if (b.cdFoe > 0 || b.coinsFoe < K.cost) return false;
      b.coinsFoe -= K.cost; b.cdFoe = MOB_SUMMON_CD;
    }
    var u = mobMakeUnit(++b.seq, side, kind, 18 + Math.random() * 64, mine ? (78 + Math.random() * 12) : (10 + Math.random() * 12));
    b.mobs.push(u);
    return u;
  }
  function mobAiThink(g) {
    var b = g.battle;
    if (b.cdFoe > 0) return;
    var alive = b.mobs.filter(function (x) { return x.side === 'foe' && x.hp > 0; }).length;
    if (alive >= MOB_MAX_UNITS - 1) return;
    var kind = 'basic', r = Math.random();
    if (b.coinsFoe >= MOB_KINDS.ranged.cost && r < 0.42) kind = 'ranged';
    else if (b.coinsFoe >= MOB_KINDS.tank.cost && r < 0.72) kind = 'tank';
    if (b.coinsFoe < MOB_KINDS[kind].cost) return;
    mobSummon(g, 'foe', kind);
  }
  function mobKill(g, killer, victim) {
    var b = g.battle;
    if (killer.side === 'me') { b.killsMe++; b.coinsMe += MOB_KILL_COINS; }
    else { b.killsFoe++; b.coinsFoe += MOB_KILL_COINS; }
    mobFloat(g, victim.x, victim.y, '+' + MOB_KILL_COINS + '🪙', 'is-coin');
    var el = mobEls[victim.id];
    if (el && el.parentNode) { el.classList.add('is-down'); el.parentNode.removeChild(el); }
    delete mobEls[victim.id];
  }
  function mobCombatStep(g, dt) {
    var b = g.battle, mobs = b.mobs, i, j;
    for (i = 0; i < mobs.length; i++) {
      var u = mobs[i];
      if (u.hp <= 0) continue;
      var K = MOB_KINDS[u.kind] || MOB_KINDS.basic;
      if (u.cd > 0) u.cd = Math.max(0, u.cd - dt);
      var target = null, best = 1e9;
      for (j = 0; j < mobs.length; j++) {
        var v = mobs[j];
        if (v.side === u.side || v.hp <= 0) continue;
        var d = mobDist(u, v);
        if (d < best) { best = d; target = v; }
      }
      if (!target) {
        /* v40: 갈 상대가 없으면 상대 진영 소환 자리까지 몰려가지 않고 중앙선 근처에서 기다린다 (소환 자리 캠핑 방지) */
        var holdY = u.side === 'me' ? 54 : 46;
        if (Math.abs(holdY - u.y) > 0.5) {
          var stepY = K.speed * 0.35 * dt;
          u.y = u.y > holdY ? Math.max(holdY, u.y - stepY) : Math.min(holdY, u.y + stepY);
        }
        continue;
      }
      if (best > K.range) {
        var dx = target.x - u.x, dy = target.y - u.y;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var mv = K.speed * dt;
        var px = 0, py = 0;
        for (j = 0; j < mobs.length; j++) {
          var w = mobs[j];
          if (w === u || w.side !== u.side || w.hp <= 0) continue;
          var ex = u.x - w.x, ey = u.y - w.y;
          var ed = Math.sqrt(ex * ex + ey * ey);
          if (ed > 0.01 && ed < 9) { px += ex / ed * (9 - ed); py += ey / ed * (9 - ed); }
        }
        u.x += dx / len * mv + px * dt * 5;
        u.y += dy / len * mv + py * dt * 5;
        u.x = Math.max(4, Math.min(96, u.x));
        u.y = Math.max(5, Math.min(95, u.y));
      } else if (u.cd <= 0) {
        u.cd = K.interval;
        target.hp -= K.atk;
        mobFlash(g, target);
        if (u.kind === 'ranged') mobShot(u, target);
        mobFloat(g, target.x + (Math.random() * 6 - 3), target.y - 4, '-' + K.atk, 'is-dmg');
        if (target.hp <= 0) {
          target.hp = 0;
          mobKill(g, u, target);
        }
      }
    }
    var anyDead = false;
    for (i = 0; i < mobs.length; i++) if (mobs[i].hp <= 0) { anyDead = true; break; }
    if (anyDead) b.mobs = mobs.filter(function (x) { return x.hp > 0; });
  }
  function mobSyncDom(g) {
    var b = g.battle;
    if (!mobArena || !mobArena.isConnected) return;
    var seen = {}, i;
    for (i = 0; i < b.mobs.length; i++) {
      var u = b.mobs[i];
      if (u.hp <= 0) continue;
      seen[u.id] = 1;
      var el = mobEls[u.id];
      if (!el) { mobSpawnEl(g, u); el = mobEls[u.id]; }
      if (el) mobPlaceEl(u, el);
    }
    Object.keys(mobEls).forEach(function (k) {
      if (!seen[k]) {
        var e = mobEls[k];
        if (e && e.parentNode) e.parentNode.removeChild(e);
        delete mobEls[k];
      }
    });
    var tm = document.getElementById('mobbTimer'); if (tm) tm.textContent = mobTimeStr(b.remainingMs);
    var fc = document.getElementById('mobbFoeCd'); if (fc) fc.textContent = b.cdFoe > 0 ? ('⏳ ' + (b.cdFoe / 1000).toFixed(1) + 's') : '';
    var cm = document.getElementById('mobbCoinsMe'); if (cm) cm.textContent = Math.floor(b.coinsMe);
    var cf = document.getElementById('mobbCoinsFoe'); if (cf) cf.textContent = Math.floor(b.coinsFoe);
    var km = document.getElementById('mobbKillsMe'); if (km) km.textContent = b.killsMe;
    var kf = document.getElementById('mobbKillsFoe'); if (kf) kf.textContent = b.killsFoe;
    for (i = 0; i < MOB_ORDER.length; i++) {
      var kind = MOB_ORDER[i];
      var btn = document.querySelector('.mobb-buy[data-kind="' + kind + '"]');
      if (!btn) continue;
      var K = MOB_KINDS[kind];
      var cool = b.cdMe > 0, poor = b.coinsMe < K.cost;
      btn.classList.toggle('is-cool', cool);
      btn.classList.toggle('is-poor', !cool && poor);
      var cd = btn.querySelector('.mobb-buy-cd');
      if (cd) cd.textContent = cool ? '⏳ ' + (b.cdMe / 1000).toFixed(1) + 's' : (poor ? '코인 부족' : '');
    }
  }
  function mobLoopStep() {
    var g = ui.game;
    if (!g || g.type !== 'mob' || g.phase !== 'play' || !g.battle) { mobStopLoop(); return; }
    var t = mobNowMs();
    if (document.hidden) { mobLastTs = t; return; }
    if (!document.getElementById('mobbArena')) { mobLastTs = t; return; }
    var dtMs = t - mobLastTs;
    mobLastTs = t;
    if (dtMs <= 0) return;
    if (dtMs > 250) dtMs = 250;
    var b = g.battle, dt = dtMs / 1000;
    b.remainingMs -= dtMs;
    /* 1초마다 양쪽 코인 +4 (시작 직후 1초 동안은 100코인 그대로 보여요) */
    b.incMs -= dtMs;
    if (b.incMs <= 0) { b.incMs += 1000; b.coinsMe += MOB_INCOME_TICK; b.coinsFoe += MOB_INCOME_TICK; }
    if (b.cdMe > 0) b.cdMe = Math.max(0, b.cdMe - dtMs);
    if (b.cdFoe > 0) b.cdFoe = Math.max(0, b.cdFoe - dtMs);
    b.aiMs -= dtMs;
    if (b.aiMs <= 0) { b.aiMs = MOB_AI_THINK_MS; mobAiThink(g); }
    mobCombatStep(g, dt);
    b.autoSaveMs -= dtMs;
    if (b.autoSaveMs <= 0) { b.autoSaveMs = MOB_SAVE_EVERY_MS; mobSnapshot(g); save(); }
    mobSyncDom(g);
    if (b.remainingMs <= 0) { b.remainingMs = 0; mobFinish(g); }
  }
  function mobFinish(g) {
    var b = g.battle;
    mobStopLoop();
    g.phase = 'done'; g.done = true;
    var won = b.killsMe > b.killsFoe;
    g.won = won;
    g.resultTitle = won ? '몹 배틀 승리! 🎉' : (b.killsMe === b.killsFoe ? '무승부! 🤝' : '시간 종료! 아쉽게 졌어요');
    g.summary = '처치 나 ' + b.killsMe + ' : ' + b.killsFoe + ' 상대' + (won ? ' · 내가 더 많이 쓰러뜨렸어요!' : (b.killsMe === b.killsFoe ? ' · 팽팽한 무승부!' : ' · 다음엔 꼭 이겨 보자!'));
    g.battle.remainingMs = 0;
    state.mobBattle = null;
    recordGameResult(g, won ? 'win' : 'done', g.summary);
    save(); render();
    if (won) confetti(window.innerWidth / 2, window.innerHeight * 0.3, 30);
  }
  function mobHTML(g) {
    var b = g.battle;
    var shop = MOB_ORDER.map(function (kind) {
      var K = MOB_KINDS[kind];
      var card = typeof cardById === 'function' ? cardById(K.cardId) : null;
      return '<button class="mobb-buy" data-act="mob-summon" data-kind="' + kind + '">' +
        '<span class="mobb-buy-art">' + (card ? cardArtSVG(card) : K.emoji) + '</span>' +
        '<span class="mobb-buy-name">' + esc(K.short) + '</span>' +
        '<span class="mobb-buy-cost">🪙' + K.cost + '</span>' +
        '<span class="mobb-buy-cd"></span></button>';
    }).join('');
    return '<div class="card game-head"><div class="card-head"><h2 class="card-title"><span class="emo">👾</span>몹 배틀</h2>' +
      '<span class="card-sub">1판 · ' + (g.free ? '엄마 모드 무료' : ('★' + g.cost)) + ' · 3분</span></div>' +
      '<p class="game-tip">몹들이 스스로 움직이고 저절로 공격해요! 코인으로 몹을 소환하고 3분 동안 적을 더 많이 쓰러뜨리세요. 나와 상대 모두 소환 쿨타임 1.8초! 적 몹을 쓰러뜨리면 +50🪙!</p></div>' +
      '<div class="card mobb-card">' +
        '<div class="mobb-hud">' +
          '<div class="mobb-hud-side is-me"><span class="mobb-hud-label">나</span><span class="mobb-coins">🪙 <b id="mobbCoinsMe">' + Math.floor(b.coinsMe) + '</b></span></div>' +
          '<div class="mobb-timer" id="mobbTimer">' + mobTimeStr(b.remainingMs) + '</div>' +
          '<div class="mobb-hud-side is-foe"><span class="mobb-coins">🪙 <b id="mobbCoinsFoe">' + Math.floor(b.coinsFoe) + '</b></span><span class="mobb-hud-label">상대</span></div>' +
        '</div>' +
        '<div class="mobb-arena" id="mobbArena">' +
          '<div class="mobb-line"></div>' +
          '<div class="mobb-side-tag is-foe">상대 진영</div>' +
          '<div class="mobb-side-tag is-me">내 진영</div>' +
          '<div class="mobb-fx" id="mobbFx"></div>' +
        '</div>' +
        '<div class="mobb-kills"><span class="is-me">내 처치 <b id="mobbKillsMe">' + b.killsMe + '</b></span><span class="mobb-vs">VS</span><span class="is-foe">상대 처치 <b id="mobbKillsFoe">' + b.killsFoe + '</b></span><span class="mobb-foe-cd" id="mobbFoeCd"></span></div>' +
        '<div class="mobb-shop">' + shop + '</div>' +
        '<button class="btn btn-soft btn-block mobb-exit" data-act="mob-save-exit">💾 저장하고 나가기</button>' +
      '</div>';
  }
  function mobResumeHTML(r) {
    var sv = state.mobBattle || {};
    var mine = (sv.mobs || []).filter(function (u) { return u.side === 'me'; }).length;
    var foe = (sv.mobs || []).filter(function (u) { return u.side === 'foe'; }).length;
    return '<div class="card game-head"><div class="card-head"><h2 class="card-title"><span class="emo">👾</span>몹 배틀</h2>' +
      '<span class="card-sub">저장된 전투</span></div>' +
      '<p class="game-tip">저장해 둔 전투가 있어요! 이어서 할까요, 처음부터 새로 할까요?</p></div>' +
      '<div class="card mobb-resume">' +
        '<div class="mobb-resume-art">👾</div>' +
        '<h3>저장된 전투</h3>' +
        '<div class="mobb-resume-stats">' +
          '<span>⏱ 남은 시간 <b>' + mobTimeStr(sv.remainingMs || 0) + '</b></span>' +
          '<span>⚔️ 처치 <b>나 ' + (sv.killsMe || 0) + ' : ' + (sv.killsFoe || 0) + ' 상대</b></span>' +
          '<span>🪙 코인 <b>나 ' + Math.floor(sv.coinsMe || 0) + ' : ' + Math.floor(sv.coinsFoe || 0) + ' 상대</b></span>' +
          '<span>👾 몹 <b>나 ' + mine + '마리 : ' + foe + '마리 상대</b></span>' +
        '</div>' +
        '<button class="btn btn-primary btn-lg btn-block" data-act="mob-resume">▶ 이어서 하기</button>' +
        '<button class="btn btn-soft btn-block" style="margin-top:8px" data-act="mob-new">🔄 새 게임 시작 (' + (ui.momUnlocked ? '무료' : '★' + state.gameCost) + ')</button>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="game-close">닫기</button>' +
      '</div>';
  }
  function mobResume() {
    var sv = state.mobBattle;
    if (!sv || !Array.isArray(sv.mobs) || !(sv.remainingMs > 0)) { toast('저장된 전투가 없어요'); state.mobBattle = null; ui.game = null; ui.view = 'mission'; render(); return; }
    var b = mobFixBattle(clone(sv));
    b.autoSaveMs = MOB_SAVE_EVERY_MS;
    /* v40: v39 이전 저장분(historyId·cost 없음)은 최근의 끝나지 않은 '몹 배틀' 기록에 이어 붙인다 */
    var hid = sv.historyId || '', prevCost = null;
    if (!hid) {
      var openHist = (state.gameHistory || []).filter(function (h) { return h && h.game === 'mob' && !h.result; })[0];
      if (openHist) { hid = openHist.id; prevCost = openHist.cost; }
    }
    var resumeCost = (sv.cost != null) ? sv.cost : (prevCost != null ? prevCost : state.gameCost);
    ui.game = { type: 'mob', cost: resumeCost, free: !!sv.free, phase: 'play', battle: b, done: false, won: false, summary: '', historyId: hid };
    ui.view = 'game';
    render();
    window.scrollTo({ top: 0 });
    toast('저장한 전투를 이어서 시작해요! ⚔️');
  }
  function mobStartNew() {
    /* v40: 별이 부족할 때 저장된 전투를 잃지 않도록 먼저 확인 */
    if (!ui.momUnlocked && starBalance() < state.gameCost) { toast('별이 ' + (state.gameCost - starBalance()) + '개 더 필요해요'); return; }
    state.mobBattle = null;
    startGame('mob');
  }
  function mobPlayerSummon(kind) {
    var g = ui.game;
    if (!g || g.type !== 'mob' || g.phase !== 'play') return;
    var alive = g.battle.mobs.filter(function (x) { return x.side === 'me' && x.hp > 0; }).length;
    if (alive >= MOB_MAX_UNITS) { toast('몹은 최대 ' + MOB_MAX_UNITS + '마리까지 함께 싸울 수 있어요!'); return; }
    var u = mobSummon(g, 'me', kind);
    if (!u) { return; }
    if (mobArena) { mobSpawnEl(g, u); mobSyncDom(g); }
    save();
  }
  function mobSaveExit() {
    var g = ui.game;
    if (!g || g.type !== 'mob' || g.phase !== 'play') { closeGame(); return; }
    mobSnapshot(g);
    mobStopLoop();
    ui.game = null;
    ui.view = 'mission';
    save(); render();
    window.scrollTo({ top: 0 });
    toast('전투를 저장했어요! 다음에 이어서 할 수 있어요 💾', true);
  }

  /* ─────────────────────────────────────────────
   * 19. 가족 아이디어함
   * ───────────────────────────────────────────── */
  var ideaAuthor = '지훈';
  var IDEA_STATUS = [
    { id: 'new', label: '새 아이디어' },
    { id: 'doing', label: '만드는 중' },
    { id: 'done', label: '완료!' }
  ];
  function ideaStatusLabel(id) {
    var s = IDEA_STATUS.filter(function (x) { return x.id === id; })[0];
    return s ? s.label : '새 아이디어';
  }

  function openIdeaSheet() {
    ideaAuthor = '지훈';
    openSheet(sheetHead('앱 아이디어함', '가족 누구나 한 줄로 남겨요') +
      '<div class="sheet-body">' +
        '<div class="author-chips">' + ['지훈', '아빠', '엄마'].map(function (a) {
          return '<button class="author-chip' + (a === ideaAuthor ? ' is-on' : '') + '" data-act="idea-author" data-author="' + esc(a) + '">' + esc(a) + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><label>아이디어 한 줄</label>' +
        '<input class="input" id="ideaText" maxlength="60" placeholder="예: 숙제 다 하면 폭죽 터지게!" autocomplete="off"></div>' +
        '<button class="btn btn-primary btn-block" data-act="idea-add">' + ICON.plus + ' 아이디어 등록</button>' +
        '<div id="ideaList">' + ideaListHTML(8) + '</div>' +
      '</div>');
  }

  function ideaListHTML(limit) {
    var list = (state.ideas || []).slice(0, limit || 50);
    if (!list.length) return '<p class="empty">아직 아이디어가 없어요. 첫 번째로 남겨 보세요!</p>';
    return list.map(function (it) {
      var st = it.status || 'new';
      return '<div class="idea-row"><div class="t">' + esc(it.text) + '</div>' +
        '<div class="m"><span class="who">' + esc(it.author || '지훈') + '</span>' +
        '<span class="st ' + (st === 'doing' ? 'doing' : st === 'done' ? 'done' : '') + '">' + esc(ideaStatusLabel(st)) + '</span>' +
        '<span class="date">' + esc((it.date || '').slice(5).replace('-', '/')) + '</span></div></div>';
    }).join('');
  }

  function addIdea() {
    var input = document.getElementById('ideaText');
    var text = input ? input.value.trim() : '';
    if (!text) { toast('아이디어를 한 줄 적어 주세요'); if (input) input.focus(); return; }
    state.ideas.unshift({ id: uid('idea'), text: text, author: ideaAuthor, status: 'new', date: todayKey(), at: new Date().toISOString() });
    if (state.ideas.length > 200) state.ideas = state.ideas.slice(0, 200);
    save();
    if (input) input.value = '';
    var list = document.getElementById('ideaList');
    if (list) list.innerHTML = ideaListHTML(8);
    toast('아이디어를 남겼어요 💡');
    confetti(window.innerWidth / 2, window.innerHeight * 0.5, 10);
  }

  function cycleIdeaStatus(id) {
    var it = (state.ideas || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var order = ['new', 'doing', 'done'];
    var i = order.indexOf(it.status || 'new');
    it.status = order[(i + 1) % order.length];
    save(); render();
    toast('아이디어 상태: ' + ideaStatusLabel(it.status));
  }

  function deleteIdea(id) {
    state.ideas = (state.ideas || []).filter(function (x) { return x.id !== id; });
    save(); render();
    toast('아이디어를 지웠어요');
  }

  /* ─────────────────────────────────────────────
   * 20. 엄마 모드 (PIN)
   * ───────────────────────────────────────────── */
  var pinBuffer = '';
  var pinPending = null;

  function openPinSheet(opts) {
    opts = opts || {};
    pinBuffer = '';
    openSheet(sheetHead(opts.title || '엄마 모드', opts.sub || '4자리 숫자를 눌러 주세요') +
      '<div class="pin-dots">' + [0, 1, 2, 3].map(function (i) {
        return '<span class="pin-dot" data-pin-dot="' + i + '"></span>';
      }).join('') + '</div>' +
      '<div class="pin-err" id="pinErr"></div>' +
      '<div class="keypad">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) {
          return '<button data-act="pin-key" data-key="' + n + '">' + n + '</button>';
        }).join('') +
        '<button class="k-fn" data-act="pin-clear">지우기</button>' +
        '<button data-act="pin-key" data-key="0">0</button>' +
        '<button class="k-fn" data-act="close-sheet">닫기</button>' +
      '</div>', { name: 'pin' });
  }

  function pinPaint() {
    var dots = document.querySelectorAll('[data-pin-dot]');
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('is-on', i < pinBuffer.length);
    }
  }

  function pinKey(k) {
    if (pinBuffer.length >= 4) return;
    pinBuffer += String(k);
    pinPaint();
    if (pinBuffer.length === 4) {
      setTimeout(function () {
        if (pinBuffer === (state.pin || '0000')) {
          var pending = pinPending;
          pinPending = null;
          if (pending) {
            closeSheet();
            pending();
          } else {
            ui.momUnlocked = true;
            ui.view = 'mom';
            closeSheet();
            render();
            toast('엄마 모드 열었어요');
          }
        } else {
          var err = document.getElementById('pinErr');
          if (err) err.textContent = 'PIN이 맞지 않아요. 다시 눌러 주세요.';
          pinBuffer = '';
          pinPaint();
        }
      }, 140);
    }
  }

  function openMom() {
    pinPending = null;
    if (ui.momUnlocked) { ui.view = 'mom'; render(); window.scrollTo({ top: 0 }); return; }
    openPinSheet();
  }

  function lockMom() {
    ui.momUnlocked = false;
    ui.view = 'schedule';
    render();
    window.scrollTo({ top: 0 });
    toast('엄마 모드를 잠갔어요');
  }

  /* ─────────────────────────────────────────────
   * 21. 엄마 모드 화면
   * ───────────────────────────────────────────── */
  function fmtWhen(iso) {
    if (!iso) return '';
    var s = String(iso);
    return s.slice(5, 10).replace('-', '/') + ' ' + s.slice(11, 16);
  }

  function memosCardHTML() {
    var all = state.memos || [];
    var open = all.filter(function (m) { return m.status !== 'done'; });
    var done = all.filter(function (m) { return m.status === 'done'; }).slice(0, 5);
    if (!all.length) return '';
    return '<div class="alert-card memo-card"><h3><span>✏️ 지훈이 메모</span><span class="badge badge-rest">미확인 ' + open.length + '건</span></h3>' +
      (open.length ? open.map(function (m) {
        return '<div class="memo-item"><div class="txt">' + esc(m.text) +
          '<small>' + esc(fmtWhen(m.createdAt)) + '</small></div>' +
          '<div class="alert-actions"><button class="btn btn-sm btn-primary" data-act="memo-done" data-id="' + esc(m.id) + '">확인했어요</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="memo-del" data-id="' + esc(m.id) + '">삭제</button></div></div>';
      }).join('') : '<p class="hint">새 메모가 없어요.</p>') +
      (done.length ? '<div style="margin-top:6px">' + done.map(function (m) {
        return '<div class="memo-item" style="opacity:.6"><div class="txt" style="text-decoration:line-through">' + esc(m.text) + '</div>' +
          '<button class="btn btn-sm btn-ghost" data-act="memo-del" data-id="' + esc(m.id) + '">지우기</button></div>';
      }).join('') + '</div>' : '') + '</div>';
  }

  function rewardRequestsCardHTML() {
    var list = state.rewardRequests || [];
    if (!list.length) return '';
    var pending = list.filter(function (r) { return r.status === 'pending'; });
    var done = list.filter(function (r) { return r.status !== 'pending'; }).slice(0, 3);
    return '<div class="alert-card req-card"><h3><span>🎁 보상 요청</span><span class="badge badge-rest">요청됨 ' + pending.length + '건</span></h3>' +
      (pending.length ? pending.map(function (r) {
        return '<div class="memo-item"><div class="txt">' + esc(r.title) + ' <b class="req-star">★ ' + r.cost + '개</b>' +
          '<small>지훈 · ' + esc(fmtWhen(r.createdAt)) + '</small></div>' +
          '<div class="alert-actions"><button class="btn btn-sm btn-primary" data-act="req-approve" data-id="' + esc(r.id) + '">승인</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="req-reject" data-id="' + esc(r.id) + '">거절</button></div></div>';
      }).join('') : '<p class="hint">새 보상 요청이 없어요.</p>') +
      (done.length ? done.map(function (r) {
        return '<div class="memo-item" style="opacity:.7"><div class="txt">' + esc(r.title) + ' <small>' + (r.status === 'approved' ? '승인됨 · 상점에 추가' : '거절됨') + '</small></div>' +
          '<button class="btn btn-sm btn-ghost" data-act="req-del" data-id="' + esc(r.id) + '">지우기</button></div>';
      }).join('') : '') + '</div>';
  }

  function ruleSuggestionsCardHTML() {
    var list = (state.ruleSuggestions || []).filter(function (x) { return x && x.kind !== 'extra_point'; });
    if (!list.length) return '';
    var pending = list.filter(function (r) { return r.status === 'pending'; });
    var done = list.filter(function (r) { return r.status !== 'pending'; }).slice(0, 3);
    return '<div class="alert-card rule-req-card"><h3><span>💡 규칙 / 미션 제안</span><span class="badge badge-rest">제안됨 ' + pending.length + '건</span></h3>' +
      (pending.length ? pending.map(function (r) {
        return '<div class="memo-item"><div class="txt">' + esc(r.text) + ' <span class="badge badge-soft">' + (r.kind === 'rule' ? '규칙' : '할일') + '</span>' +
          ' <span class="badge badge-star-req">⭐ ' + Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1)) + '개</span>' +
          '<small>지훈 · ' + esc(fmtWhen(r.createdAt)) + '</small></div>' +
          '<div class="alert-actions"><button class="btn btn-sm btn-primary" data-act="rule-approve" data-id="' + esc(r.id) + '">추가</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="rule-reject" data-id="' + esc(r.id) + '">거절</button></div></div>';
      }).join('') : '<p class="hint">새 제안이 없어요.</p>') +
      (done.length ? done.map(function (r) {
        return '<div class="memo-item" style="opacity:.7"><div class="txt">' + esc(r.text) + ' <span class="badge badge-star-req">⭐ ' + Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1)) + '개</span> <small>' + (r.status === 'added' ? '추가됨' : '거절됨') + '</small></div>' +
          '<button class="btn btn-sm btn-ghost" data-act="rule-del" data-id="' + esc(r.id) + '">지우기</button></div>';
      }).join('') : '') + '</div>';
  }

  /* v32: 지훈이 추가 포인트 직접 요청 — 엄마가 확인하고 별을 줘요 */
  function extraPointRequestsCardHTML() {
    var list = extraPointList();
    if (!list.length) return '';
    var pending = list.filter(function (r) { return r.status === 'pending'; });
    var done = list.filter(function (r) { return r.status !== 'pending'; }).slice(0, 3);
    return '<div class="alert-card ep-card"><h3><span>⭐ 추가 포인트 요청</span><span class="badge badge-rest">요청됨 ' + pending.length + '건</span></h3>' +
      (pending.length ? pending.map(function (r) {
        var st = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
        return '<div class="memo-item"><div class="txt">' + esc(r.text) + ' <span class="badge badge-star-req">⭐ +' + st + '개</span>' +
          '<small>지훈 · ' + esc(fmtWhen(r.createdAt)) + '</small></div>' +
          '<div class="alert-actions"><button class="btn btn-sm btn-primary" data-act="ep-approve" data-id="' + esc(r.id) + '">별 주기</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="ep-reject" data-id="' + esc(r.id) + '">거절</button></div></div>';
      }).join('') : '<p class="hint">새 추가 포인트 요청이 없어요.</p>') +
      (done.length ? done.map(function (r) {
        var st = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
        return '<div class="memo-item" style="opacity:.7"><div class="txt">' + esc(r.text) + ' <span class="badge badge-star-req">⭐ +' + st + '개</span> <small>' + (r.status === 'approved' ? '승인됨 · 별 줬어요' : '거절됨') + '</small></div>' +
          '<button class="btn btn-sm btn-ghost" data-act="ep-del" data-id="' + esc(r.id) + '">지우기</button></div>';
      }).join('') : '') + '</div>';
  }
  function approveExtraPoint(id) {
    var r = (state.ruleSuggestions || []).filter(function (x) { return x.id === id && x.kind === 'extra_point'; })[0];
    if (!r || r.status !== 'pending') return;
    var st = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
    addStars(st, null, 'extra', '추가 포인트 · ' + r.text);
    var log = dayLog(todayKey(), true);
    log.extraPoints = log.extraPoints || {};
    log.extraPoints[r.id] = st;
    r.status = 'approved';
    r.approvedAt = new Date().toISOString();
    save(); render();
    toast('추가 포인트 승인! 별 +' + st + '개를 줬어요 ⭐', true);
  }
  function rejectExtraPoint(id) {
    var r = (state.ruleSuggestions || []).filter(function (x) { return x.id === id && x.kind === 'extra_point'; })[0];
    if (!r) return;
    r.status = 'rejected';
    save(); render();
    toast('추가 포인트 요청을 거절했어요');
  }
  function deleteExtraPoint(id) {
    state.ruleSuggestions = (state.ruleSuggestions || []).filter(function (x) { return !(x.id === id && x.kind === 'extra_point'); });
    save(); render();
  }

  function dayChipsHTML(kind, item) {
    var order = [1, 2, 3, 4, 5, 6, 0];
    return '<div class="day-chips">' + order.map(function (d) {
      var on = Array.isArray(item.days) && item.days.indexOf(d) >= 0;
      var cls = d === 0 ? ' is-sun' : d === 6 ? ' is-sat' : '';
      return '<button class="day-chip' + cls + (on ? ' is-on' : '') + '" data-act="day" data-kind="' + kind + '" data-id="' + esc(item.id) + '" data-day="' + d + '">' + DAY_NAMES[d] + '</button>';
    }).join('') + '</div>';
  }

  function hwRowsHTML(kind, list, opts) {
    opts = opts || {};
    return (list || []).map(function (it) {
      return '<div class="row-edit"><div class="top">' +
        '<input class="input" value="' + esc(it.title) + '" data-edit="' + kind + '" data-id="' + esc(it.id) + '" data-field="title" aria-label="이름">' +
        '<button class="btn btn-sm btn-danger" data-act="del" data-kind="' + kind + '" data-id="' + esc(it.id) + '">삭제</button></div>' +
        (opts.once ? '<div class="sub"><span class="tiny-label">' + esc(it.date || '') + ' · 지훈이가 적은 숙제</span></div>' : dayChipsHTML(kind, it)) +
        '</div>';
    }).join('');
  }

  function choreRowsHTML() {
    return (state.chores || []).map(function (c) {
      return '<div class="row-edit"><div class="top">' +
        '<input class="input" value="' + esc(c.title) + '" data-edit="chore" data-id="' + esc(c.id) + '" data-field="title" aria-label="집안일 이름">' +
        '<input class="input" type="number" min="1" max="5" value="' + c.stars + '" data-edit="chore" data-id="' + esc(c.id) + '" data-field="stars" aria-label="별 개수" style="width:66px;flex:0 0 66px">' +
        '<button class="btn btn-sm btn-danger" data-act="del" data-kind="chore" data-id="' + esc(c.id) + '">삭제</button></div>' +
        '<div class="sub"><span class="tiny-label">⭐ 받는 별 (1~5)</span></div></div>';
    }).join('');
  }

  function scheduleRowsHTML() {
    return (state.schedule || []).map(function (s) {
      return '<div class="row-edit"><div class="top">' +
        '<input class="input" value="' + esc(s.title) + '" data-edit="schedule" data-id="' + esc(s.id) + '" data-field="title" aria-label="이름">' +
        '<button class="btn btn-sm btn-danger" data-act="del" data-kind="schedule" data-id="' + esc(s.id) + '">삭제</button></div>' +
        '<div class="sub grid2">' +
          '<div class="mini"><span class="tiny-label">시작</span><input class="input" type="time" value="' + esc(s.start) + '" data-edit="schedule" data-id="' + esc(s.id) + '" data-field="start" aria-label="시작 시간"></div>' +
          '<div class="mini"><span class="tiny-label">집에</span><input class="input" type="time" value="' + esc(s.back) + '" data-edit="schedule" data-id="' + esc(s.id) + '" data-field="back" aria-label="귀가 시간"></div>' +
        '</div>' +
        '<div class="sub"><span class="tiny-label">메모</span>' +
          '<input class="input" value="' + esc(s.memo || '') + '" data-edit="schedule" data-id="' + esc(s.id) + '" data-field="memo" aria-label="메모" style="flex:1 1 auto;min-width:0">' +
        '</div>' + dayChipsHTML('schedule', s) + '</div>';
    }).join('');
  }

  function prepRowsHTML() {
    var opts = [['school', '학교'], ['tkd', '태권도'], ['soma', '소마'], ['english', '영어과외'], ['always', '매일']];
    return (state.preps || []).map(function (p) {
      return '<div class="row-edit"><div class="top">' +
        '<input class="input" value="' + esc(p.title) + '" data-edit="prep" data-id="' + esc(p.id) + '" data-field="title" aria-label="준비물">' +
        '<button class="btn btn-sm btn-danger" data-act="del" data-kind="prep" data-id="' + esc(p.id) + '">삭제</button></div>' +
        '<div class="sub"><span class="tiny-label">언제</span>' +
          '<select class="input" data-edit="prep" data-id="' + esc(p.id) + '" data-field="when" aria-label="언제 챙기나요">' +
          opts.map(function (o) { return '<option value="' + o[0] + '"' + (p.when === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
          '</select></div></div>';
    }).join('');
  }

  function specialRowsHTML() {
    return (state.specials || []).map(function (s) {
      return '<div class="row-edit"><div class="top">' +
        '<input class="input" value="' + esc(s.title) + '" data-edit="special" data-id="' + esc(s.id) + '" data-field="title" aria-label="일정 이름">' +
        '<button class="btn btn-sm btn-danger" data-act="del" data-kind="special" data-id="' + esc(s.id) + '">삭제</button></div>' +
        '<div class="sub grid2">' +
          '<div class="mini"><span class="tiny-label">날짜</span><input class="input" type="date" value="' + esc(s.date) + '" data-edit="special" data-id="' + esc(s.id) + '" data-field="date" aria-label="날짜"></div>' +
          '<div class="mini"><span class="tiny-label">시간</span><input class="input" value="' + esc(s.time || '') + '" data-edit="special" data-id="' + esc(s.id) + '" data-field="time" placeholder="예: 10:20" aria-label="시간"></div>' +
        '</div>' +
        '<div class="sub"><input class="input" value="' + esc(s.memo || '') + '" data-edit="special" data-id="' + esc(s.id) + '" data-field="memo" placeholder="메모" aria-label="메모" style="flex:1 1 auto;min-width:0"></div></div>';
    }).join('');
  }

  function holidayRowsHTML() {
    return (state.calendar.holidays || []).map(function (h, i) {
      return '<div class="row-edit"><div class="top">' +
        '<input class="input" type="date" value="' + esc(h.date) + '" data-edit="holiday" data-id="' + i + '" data-field="date" aria-label="날짜">' +
        '<input class="input" value="' + esc(h.label || '') + '" data-edit="holiday" data-id="' + i + '" data-field="label" aria-label="이름">' +
        '<button class="btn btn-sm btn-danger" data-act="del-holiday" data-id="' + i + '">삭제</button></div></div>';
    }).join('');
  }

  function momHWTab() {
    var todayHw = (state.homeworks || []).filter(function (h) { return !h.once; });
    var kidHw = (state.homeworks || []).filter(function (h) { return h.once; });
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">📝</span>숙제 관리</h2>' +
      '<span class="card-sub">요일 콕콕 → 바로 저장</span></div>' +
      hwRowsHTML('hw', todayHw) +
      '<div class="field"><label>새 숙제 추가</label><div class="sub" style="display:flex;gap:8px"><input class="input" id="newHw" placeholder="예: 구술 3번 읽기" maxlength="40"><button class="btn btn-primary btn-sm" data-act="add-hw">추가</button></div></div>' +
      '<p class="hint">여기서 추가한 숙제는 매일(월~일 전부) 반복돼요. 요일을 꺼서 조정하세요.</p></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">✏️</span>지훈이가 적은 숙제</h2></div>' +
      (kidHw.length ? hwRowsHTML('hw', kidHw, { once: true }) : '<p class="empty">아직 없어요.</p>') + '</div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">✅</span>할일 관리</h2>' +
      '<span class="card-sub">숙제 & 할일 탭의 할일</span></div>' +
      hwRowsHTML('ms', state.missions) +
      '<div class="field"><label>새 할일 추가</label><div style="display:flex;gap:8px"><input class="input" id="newMs" placeholder="예: 신발 정리하기" maxlength="40"><button class="btn btn-primary btn-sm" data-act="add-ms">추가</button></div></div></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🧹</span>집안일 돕기 관리</h2></div>' +
      choreRowsHTML() +
      '<div class="field"><label>새 집안일 추가</label><div style="display:flex;gap:8px"><input class="input" id="newChore" placeholder="예: 화분 물 주기" maxlength="30">' +
      '<input class="input" type="number" id="newChoreStars" min="1" max="5" value="1" style="width:66px;flex:0 0 66px;min-width:0">' +
      '<button class="btn btn-primary btn-sm" data-act="add-chore">추가</button></div></div></div>';
  }

  function momPlanTab() {
    var reopen = state.calendar.reopen ? kurz(state.calendar.reopen) : '';
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">📅</span>주간 일정</h2></div>' +
      scheduleRowsHTML() +
      '<p class="hint">시작 시간과 요일만 고치면 오늘 일정·주간 시간표에 바로 반영돼요.</p></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎒</span>준비물</h2></div>' +
      prepRowsHTML() +
      '<div style="display:flex;gap:8px;margin-top:6px"><input class="input" id="newPrep" placeholder="예: 수학 익힘책">' +
      '<select class="input" id="newPrepWhen" aria-label="언제 챙기나요" style="flex:0 0 108px">' +
        '<option value="always">매일</option><option value="school">학교</option><option value="tkd">태권도</option>' +
        '<option value="soma">소마</option><option value="english">영어과외</option></select>' +
      '<button class="btn btn-primary btn-sm" data-act="add-prep">추가</button></div>' +
      '<p class="hint">‘언제’를 고르면 그 일정이 있는 날에만 보여요.</p></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🗓️</span>특별 일정</h2></div>' +
      specialRowsHTML() +
      '<button class="btn btn-soft btn-sm" data-act="add-special">+ 특별 일정 추가</button></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🏫</span>학교 쉬는 날</h2></div>' +
      holidayRowsHTML() +
      '<div style="display:flex;gap:8px;margin-top:6px"><input class="input" type="date" id="newHoliday"><input class="input" id="newHolidayLabel" placeholder="이름(선택)"><button class="btn btn-primary btn-sm" data-act="add-holiday">추가</button></div>' +
      '<p class="hint">겨울방학은 ' + (state.calendar.vacations[0] ? state.calendar.vacations[0].from + ' ~ ' + state.calendar.vacations[0].to : '-') + (reopen ? ' · 개학 ' + reopen : '') + ' 로 반영되어 있어요.</p></div>';
  }

  function momShopTab() {
    var lock = state.gameLock;
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎁</span>보상 상점 관리</h2>' +
      '<span class="card-sub">현재 ★ ' + starBalance() + '개</span></div>' +
      (state.rewards || []).map(function (r) {
        return '<div class="row-edit"><div class="top">' +
          '<input class="input" value="' + esc(r.title) + '" data-edit="reward" data-id="' + esc(r.id) + '" data-field="title" aria-label="보상 이름">' +
          '<input class="input" type="number" min="1" value="' + r.cost + '" data-edit="reward" data-id="' + esc(r.id) + '" data-field="cost" aria-label="필요 별" style="width:80px;flex:0 0 80px">' +
          '<button class="btn btn-sm btn-danger" data-act="del" data-kind="reward" data-id="' + esc(r.id) + '">삭제</button></div></div>';
      }).join('') +
      '<div style="display:flex;gap:8px"><input class="input" id="newReward" placeholder="새 보상 이름"><input class="input" type="number" id="newRewardCost" value="10" min="1" style="width:86px;flex:0 0 86px"><button class="btn btn-primary btn-sm" data-act="add-reward">추가</button></div></div>' +
      starLogsCardHTML() +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎮</span>미니게임 설정</h2></div>' +
      '<div class="row-edit"><div class="top"><div style="flex:1;min-width:0"><div class="reward-name" style="font-size:15px">숙제 완료 잠금</div>' +
      '<div class="reward-cost">' + (lock ? '켜짐 · 숙제를 다 해야 게임 열림' : '꺼짐 · 언제나 게임 열림') + '</div></div>' +
      '<button class="btn btn-sm ' + (lock ? 'btn-primary' : 'btn-ghost') + '" data-act="toggle-gamelock">' + (lock ? '잠금 ON' : '잠금 OFF') + '</button></div></div>' +
      '<div class="field" style="margin-top:8px"><label>미니게임 1판 비용(별)</label><input class="input" type="number" min="1" max="99" value="' + state.gameCost + '" data-edit="settings" data-field="gameCost"></div>' +
      '<p class="hint">1판이 끝나면 자동 종료되고, 다시 하려면 별을 다시 씁니다. (엄마 모드에서는 게임을 해도 별이 차감되지 않아요.)</p></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎰</span>캡슐 · 보안 설정</h2></div>' +
      '<div class="field"><label>캡슐 1개 뽑기 비용(별)</label><input class="input" type="number" min="1" max="99" value="' + state.cardCost + '" data-edit="settings" data-field="cardCost"></div>' +
      '<div class="field"><label>엄마 모드 PIN 변경 (숫자 4자리)</label><div style="display:flex;gap:8px">' +
        '<input class="input" id="pinNew" inputmode="numeric" maxlength="4" placeholder="새 PIN">' +
        '<input class="input" id="pinNew2" inputmode="numeric" maxlength="4" placeholder="한 번 더">' +
        '<button class="btn btn-primary btn-sm" data-act="pin-change">변경</button></div>' +
        '<p class="hint">기본 PIN은 0000 이에요. 아이가 모르는 번호로 바꿔 두세요.</p></div></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🧾</span>받은 보상 기록</h2></div>' +
      ((state.shopHistory || []).length ? state.shopHistory.map(function (h) {
        return '<div class="special-row"><div class="d">' + esc(kurz(h.date)) + '</div><div class="t">' + esc(h.title) + '</div><div><span class="badge badge-soft">★ ' + h.cost + '</span></div></div>';
      }).join('') : '<p class="empty">아직 받은 보상이 없어요.</p>') + '</div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎮</span>미니게임 기록</h2></div>' +
      ((state.gameHistory || []).length ? state.gameHistory.slice(0, 10).map(function (h) {
        return '<div class="special-row"><div class="d">' + esc(kurz(h.date)) + '</div><div class="t">' + esc(h.title) + '</div><div><span class="badge badge-soft">' + (h.result === 'win' ? '승리' : h.result === 'done' ? '완료' : '') + (h.cost ? ' ★' + h.cost : ' 무료') + '</span></div></div>';
      }).join('') : '<p class="empty">아직 플레이 기록이 없어요.</p>') + '</div>';
  }

  function syncCardHTML() {
    var info = (window.JiSync && window.JiSync.info) ? window.JiSync.info() : { mode: 'local', state: 'local', lastSync: '', message: '' };
    var cloud = info.mode === 'cloud';
    var dot = info.state === 'connected' ? 'on' : info.state === 'offline' || info.state === 'error' ? 'err' : cloud ? 'warn' : '';
    var label = cloud ? (info.state === 'connected' ? 'Supabase 실시간 연결됨' : info.state === 'offline' ? '오프라인 · 다시 연결 중' : info.state === 'error' ? '연결 오류' : '연결 중…') : '로컬 테스트 모드';
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🔄</span>실시간 동기화</h2></div>' +
      '<div class="sync-box" data-sync-box><div class="state"><span class="sync-dot ' + dot + '"></span><span data-sync-state>' + esc(label) + '</span></div>' +
      '<div class="meta">' + (cloud ? '마지막 동기화: ' + esc(info.lastSync || '아직') : '이 폰에만 저장돼요. config.js에 Supabase 값을 넣으면 엄마 폰과 실시간으로 같아져요.') + '</div>' +
      '<div class="meta">기기 ID: ' + esc(deviceId()) + ' · 가족 코드: ' + esc(familyCode() || '없음') + '</div>' +
      (info.error ? '<div class="meta" style="color:#C0392B">오류: ' + esc(info.error) + '</div>' : '') + '</div>' +
      '<p class="hint" style="margin-top:10px">설정 방법은 같은 폴더의 <b>SETUP.md</b> 3단계를 보세요. 두 폰 모두 같은 주소로 열면 자동으로 연결돼요.</p></div>';
  }

  function familyCode() {
    return (window.JiSync && window.JiSync.familyCode) ? window.JiSync.familyCode() : (CFG.FAMILY_CODE || '');
  }

  function saveFamilyCode() {
    var el = document.getElementById('familyCodeInput');
    var v = el ? el.value.trim() : '';
    if (v.length < 8) { toast('가족 코드는 8자 이상으로 정해 주세요'); return; }
    if (window.JiSync) window.JiSync.setFamilyCode(v);
    save(); render();
    toast('가족 코드를 저장했어요');
  }

  function momSyncTab() {
    return syncCardHTML() +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🔑</span>가족 코드</h2></div>' +
      '<div class="field" style="margin-bottom:6px"><label>우리 가족 코드 (엄마 폰과 지훈이 폰이 같아야 해요)</label>' +
      '<div style="display:flex;gap:8px"><input class="input" id="familyCodeInput" value="' + esc(familyCode()) + '" autocapitalize="off" autocomplete="off">' +
      '<button class="btn btn-primary btn-sm" data-act="family-save">저장</button></div></div>' +
      '<p class="hint">바꾸면 새 코드의 보드는 비어 있어요. 지훈이 폰에서도 이 화면에서 같은 코드로 바꿔 주세요.</p></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">💾</span>백업 · 복원</h2></div>' +
      '<div class="btn-row"><button class="btn btn-soft" data-act="backup">JSON 백업</button>' +
      '<button class="btn btn-ghost" data-act="restore-sheet">복원</button></div>' +
      '<p class="hint" style="margin-top:8px">백업 파일은 폰의 다운로드 폴더에 저장돼요.</p></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">⚠️</span>전체 초기화</h2></div>' +
      '<p class="hint">별·숙제·메모·카드 기록이 모두 지워져요. 백업 후에 사용하세요.</p>' +
      '<button class="btn btn-danger btn-block" style="margin-top:10px" data-act="reset-sheet">모두 지우기</button></div>';
  }

  function ideasManageHTML() {
    var list = state.ideas || [];
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">💡</span>아이디어함 관리</h2>' +
      '<span class="card-sub">' + list.length + '개</span></div>' +
      (list.length ? list.map(function (it) {
        var st = it.status || 'new';
        return '<div class="idea-row"><div class="t">' + esc(it.text) + '</div>' +
          '<div class="m"><span class="who">' + esc(it.author || '지훈') + '</span>' +
          '<span class="st ' + (st === 'doing' ? 'doing' : st === 'done' ? 'done' : '') + '">' + esc(ideaStatusLabel(st)) + '</span>' +
          '<span class="date">' + esc((it.date || '').slice(5).replace('-', '/')) + '</span></div>' +
          '<div class="idea-actions"><button class="btn btn-sm btn-soft" data-act="idea-status" data-id="' + esc(it.id) + '">상태 바꾸기</button>' +
          '<button class="btn btn-sm btn-danger" data-act="idea-del" data-id="' + esc(it.id) + '">삭제</button></div></div>';
      }).join('') : '<p class="empty">아직 아이디어가 없어요.</p>') + '</div>';
  }

  /* ── 오늘 기록 · 별 조정 (엄마용: 체크 취소 회수 / 별 직접 차감) ── */
  function todayFixCardHTML() {
    var key = todayKey();
    var log = state.logs[key];
    var rows = [];
    if (log) {
      homeworkToday(key).forEach(function (h) {
        if (log.hw && log.hw[h.id]) rows.push({ kind: 'hw', id: h.id, tag: '숙제', title: h.title, star: 1 });
      });
      missionsToday(key).forEach(function (m) {
        if (log.ms && log.ms[m.id]) rows.push({ kind: 'ms', id: m.id, tag: '할일', title: m.title, star: 1 });
      });
      (state.chores || []).forEach(function (c) {
        if (log.chores && log.chores[c.id]) rows.push({ kind: 'chore', id: c.id, tag: '집안일', title: c.title, star: Math.max(1, parseInt(c.stars, 10) || 1) });
      });
      if (log.extraPoints) {
        Object.keys(log.extraPoints).forEach(function (rid) {
          var ep = (state.ruleSuggestions || []).filter(function (x) { return x.id === rid; })[0];
          rows.push({ kind: 'extra', id: rid, tag: '추가포인트', title: ep ? ep.text : '추가 포인트', star: Math.max(1, parseInt(log.extraPoints[rid], 10) || 1) });
        });
      }
      if (log.gifts) {
        Object.keys(log.gifts).forEach(function (gid) {
          var gg = (state.starGifts || []).filter(function (x) { return x.id === gid; })[0];
          rows.push({ kind: 'gift', id: gid, tag: '선물', title: gg ? (gg.from + ' → ' + (gg.text || '별 선물')) : '별 선물', star: Math.max(1, parseInt(log.gifts[gid], 10) || 1) });
        });
      }
    }
    return '<div class="card today-fix-card"><div class="card-head"><h2 class="card-title"><span class="emo">🛠️</span>오늘 기록 · 별 조정</h2>' +
      '<span class="card-sub">엄마용 · 솔직 체크</span></div>' +
      '<div class="penalty-row"><span class="penalty-label">별 직접 차감</span>' +
        '<button class="btn btn-sm btn-danger" data-act="penalty" data-n="1">−1⭐</button>' +
        '<button class="btn btn-sm btn-danger" data-act="penalty" data-n="2">−2⭐</button>' +
        '<button class="btn btn-sm btn-danger" data-act="penalty" data-n="3">−3⭐</button>' +
      '</div>' +
      (rows.length ? '<div class="fix-list">' + rows.map(function (r) {
        return '<div class="fix-row"><span class="fix-tag">' + r.tag + '</span><span class="t">' + esc(r.title) + '</span>' +
          '<span class="fix-star">+' + r.star + '⭐</span>' +
          '<button class="btn btn-sm btn-undo" data-act="mom-undo" data-kind="' + r.kind + '" data-id="' + esc(r.id) + '">취소·회수</button></div>';
      }).join('') + '</div>'
        : '<p class="hint">오늘 완료한 숙제·할일·집안일이 없어요.</p>') +
      '<p class="hint" style="margin-top:8px">체크를 취소하면 받은 별도 함께 회수돼요. (하루 올클리어 보너스는 유지)</p></div>';
  }

  function momUndoToday(kind, id) {
    var key = todayKey();
    var log = state.logs[key];
    if (!log) { toast('오늘 기록이 없어요'); return; }
    var n = 0, undoLabel = '체크 취소';
    if (kind === 'hw' && log.hw && log.hw[id]) {
      var hwUndo = findItem('hw', id);
      delete log.hw[id]; n = 1;
      undoLabel = '숙제 취소 · ' + (hwUndo ? hwUndo.title : '숙제');
    }
    else if (kind === 'ms' && log.ms && log.ms[id]) {
      var msUndo = findItem('ms', id);
      delete log.ms[id]; n = 1;
      undoLabel = '할일 취소 · ' + (msUndo ? msUndo.title : '할일');
    }
    else if (kind === 'chore' && log.chores && log.chores[id]) {
      var c = findItem('chore', id);
      delete log.chores[id];
      n = c ? Math.max(1, parseInt(c.stars, 10) || 1) : 1;
      undoLabel = '집안일 취소 · ' + (c ? c.title : '집안일');
    }
    else if (kind === 'extra' && log.extraPoints && log.extraPoints[id]) {
      n = Math.max(1, parseInt(log.extraPoints[id], 10) || 1);
      delete log.extraPoints[id];
      var ep = (state.ruleSuggestions || []).filter(function (x) { return x.id === id; })[0];
      if (ep) { ep.status = 'pending'; delete ep.approvedAt; }
      undoLabel = '추가 포인트 회수' + (ep ? ' · ' + ep.text : '');
    }
    else if (kind === 'gift' && log.gifts && log.gifts[id]) {
      n = Math.max(1, parseInt(log.gifts[id], 10) || 1);
      delete log.gifts[id];
      state.starGifts = (state.starGifts || []).filter(function (x) { return x.id !== id; });
      undoLabel = '별 선물 회수';
    }
    if (!n) { toast('이미 취소되어 있어요'); return; }
    unearn(n, null, 'undo', undoLabel);
    save(); render();
    toast('체크를 취소하고 별 ' + n + '개를 회수했어요');
  }

  function applyPenalty(n) {
    n = Math.max(1, Math.min(9, parseInt(n, 10) || 1));
    if ((state.stars.earned || 0) <= 0) { toast('차감할 별이 없어요'); return; }
    unearn(n, null, 'penalty', '엄마 별 직접 차감');
    var log = dayLog(todayKey(), true);
    log.penalty = (log.penalty || 0) + n;
    save(); render();
    toast('별 ' + n + '개를 차감했어요 · 남은 별 ' + starBalance() + '개');
  }

  function viewMom() {
    var tabs = [
      { id: 'hw', label: '숙제' },
      { id: 'plan', label: '일정' },
      { id: 'shop', label: '보상' },
      { id: 'sync', label: '설정' }
    ];
    var body = ui.momTab === 'plan' ? momPlanTab() : ui.momTab === 'shop' ? momShopTab() : ui.momTab === 'sync' ? momSyncTab() : momHWTab();
    return '<div class="mom">' +
      '<div class="mom-banner"><b>🔓 엄마 모드</b>' +
      '<button class="btn btn-sm btn-ghost" data-act="lock-mom">잠그기</button></div>' +
      memosCardHTML() + rewardRequestsCardHTML() + extraPointRequestsCardHTML() + ruleSuggestionsCardHTML() +
      todayFixCardHTML() +
      '<div class="mom-tabs">' + tabs.map(function (t) {
        return '<button class="mom-tab' + (ui.momTab === t.id ? ' is-active' : '') + '" data-act="mom-tab" data-tab="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') + '</div>' +
      body + ideasManageHTML() +
      '<button class="btn btn-ghost btn-block" data-act="lock-mom">엄마 모드 닫기</button>' +
      '</div>';
  }

  /* ─────────────────────────────────────────────
   * 22. 엄마 편집 동작
   * ───────────────────────────────────────────── */
  function findItem(kind, id) {
    var arr = kind === 'hw' ? state.homeworks : kind === 'ms' ? state.missions : kind === 'chore' ? state.chores :
      kind === 'schedule' ? state.schedule : kind === 'prep' ? state.preps : kind === 'reward' ? state.rewards :
      kind === 'special' ? state.specials : null;
    if (!arr) return null;
    for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === String(id)) return arr[i];
    return null;
  }

  function applyEdit(kind, id, field, value) {
    if (kind === 'settings') {
      if (field === 'cardCost') state.cardCost = Math.max(1, Math.min(99, parseInt(value, 10) || 3));
      if (field === 'gameCost') state.gameCost = Math.max(1, Math.min(99, parseInt(value, 10) || 2));
      save(); render(); return;
    }
    if (kind === 'holiday') {
      var h = state.calendar.holidays[parseInt(id, 10)];
      if (!h) return;
      h[field] = value;
      state.calendar.holidays = state.calendar.holidays.filter(function (x) { return x && x.date; });
      save(); render(); return;
    }
    var item = findItem(kind, id);
    if (!item) return;
    if (field === 'cost') item.cost = Math.max(1, parseInt(value, 10) || 1);
    else if (field === 'stars') item.stars = Math.max(1, Math.min(5, parseInt(value, 10) || 1));
    else item[field] = value;
    save(); render();
  }

  function toggleDay(kind, id, day) {
    var item = findItem(kind, id);
    if (!item) return;
    if (!Array.isArray(item.days)) item.days = [];
    var i = item.days.indexOf(day);
    if (i >= 0) item.days.splice(i, 1);
    else item.days.push(day);
    item.days.sort();
    save(); render();
  }

  function deleteItem(kind, id) {
    var map = { hw: 'homeworks', ms: 'missions', chore: 'chores', schedule: 'schedule', prep: 'preps', reward: 'rewards', special: 'specials' };
    var arrName = map[kind];
    if (!arrName) return;
    if (!window.confirm('정말 지울까요?')) return;
    state[arrName] = state[arrName].filter(function (x) { return String(x.id) !== String(id); });
    save(); render();
    toast('지웠어요');
  }

  function addItem(kind) {
    var inputId = kind === 'hw' ? 'newHw' : kind === 'ms' ? 'newMs' : kind === 'reward' ? 'newReward' : kind === 'prep' ? 'newPrep' : kind === 'chore' ? 'newChore' : '';
    var input = inputId ? document.getElementById(inputId) : null;
    var title = input ? input.value.trim() : '';
    if (!title) { toast('이름을 적어 주세요'); if (input) input.focus(); return; }
    if (kind === 'hw') state.homeworks.push({ id: uid('hw'), title: title, days: ALL_DAYS.slice(), once: false, date: '' });
    if (kind === 'ms') state.missions.push({ id: uid('ms'), title: title, days: ALL_DAYS.slice(), once: false, date: '' });
    if (kind === 'chore') {
      var sIn = document.getElementById('newChoreStars');
      var st = Math.max(1, Math.min(5, parseInt(sIn ? sIn.value : '1', 10) || 1));
      state.chores.push({ id: uid('ch'), title: title, stars: st });
    }
    if (kind === 'reward') {
      var costInput = document.getElementById('newRewardCost');
      var cost = Math.max(1, parseInt(costInput ? costInput.value : '10', 10) || 10);
      state.rewards.push({ id: uid('rw'), title: title, cost: cost });
    }
    if (kind === 'prep') {
      var whenSel = document.getElementById('newPrepWhen');
      state.preps.push({ id: uid('prep'), title: title, when: whenSel ? whenSel.value : 'always' });
    }
    save(); render();
    toast('추가했어요');
  }

  function addSpecial() {
    state.specials.push({ id: uid('sp'), date: todayKey(), time: '', title: '새 특별 일정', memo: '' });
    save(); render();
  }

  function addHoliday() {
    var d = document.getElementById('newHoliday');
    var l = document.getElementById('newHolidayLabel');
    if (!d || !d.value) { toast('날짜를 골라 주세요'); return; }
    state.calendar.holidays.push({ date: d.value, label: (l && l.value.trim()) || '쉬는 날' });
    save(); render();
    toast('쉬는 날을 추가했어요');
  }

  function changePin() {
    var a = document.getElementById('pinNew'), b = document.getElementById('pinNew2');
    var p1 = a ? a.value.replace(/\D/g, '') : '';
    var p2 = b ? b.value.replace(/\D/g, '') : '';
    if (p1.length !== 4) { toast('숫자 4자리로 정해 주세요'); return; }
    if (p1 !== p2) { toast('두 번이랑 달라요. 다시 확인해 주세요'); return; }
    state.pin = p1;
    save(); render();
    toast('PIN을 바꿨어요');
  }

  function memoAction(id, done) {
    var m = (state.memos || []).filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    if (done) { m.status = 'done'; m.doneAt = new Date().toISOString(); }
    else state.memos = state.memos.filter(function (x) { return x.id !== id; });
    save(); render();
    if (done) toast('확인 처리했어요');
  }

  function approveRewardRequest(id) {
    var r = (state.rewardRequests || []).filter(function (x) { return x.id === id; })[0];
    if (!r || r.status !== 'pending') return;
    state.rewards.push({ id: uid('rw'), title: r.title, cost: Math.max(1, parseInt(r.cost, 10) || 10) });
    r.status = 'approved';
    save(); render();
    toast('보상을 상점에 추가했어요 🎁');
  }
  function rejectRewardRequest(id) {
    var r = (state.rewardRequests || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    r.status = 'rejected';
    save(); render();
    toast('보상 요청을 거절했어요');
  }
  function deleteRewardRequest(id) {
    state.rewardRequests = (state.rewardRequests || []).filter(function (x) { return x.id !== id; });
    save(); render();
  }
  function approveRuleSuggestion(id) {
    var r = (state.ruleSuggestions || []).filter(function (x) { return x.id === id; })[0];
    if (!r || r.status !== 'pending') return;
    var rsStars = Math.max(1, Math.min(10, parseInt(r.stars, 10) || 1));
    if (r.kind === 'rule') {
      state.rules.push({ id: uid('rule'), text: r.text, stars: rsStars });
    } else {
      state.missions.push({ id: uid('ms'), title: r.text, days: ALL_DAYS.slice(), once: false, date: '' });
    }
    r.status = 'added';
    save(); render();
    toast(r.kind === 'rule' ? '우리 규칙에 추가했어요 🌟' : '할일에 추가했어요 ✅');
  }
  function rejectRuleSuggestion(id) {
    var r = (state.ruleSuggestions || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    r.status = 'rejected';
    save(); render();
    toast('제안을 거절했어요');
  }
  function deleteRuleSuggestion(id) {
    state.ruleSuggestions = (state.ruleSuggestions || []).filter(function (x) { return x.id !== id; });
    save(); render();
  }
  function toggleGameLock() {
    state.gameLock = !state.gameLock;
    save(); render();
    toast(state.gameLock ? '숙제 완료 잠금을 켰어요 🔒' : '숙제 완료 잠금을 껐어요 🔓');
  }

  /* ─────────────────────────────────────────────
   * 23. 백업 · 복원 · 초기화
   * ───────────────────────────────────────────── */
  function backupJSON() {
    try {
      var data = JSON.stringify(state, null, 2);
      var blob = new Blob([data], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'jihoon-board-' + todayKey() + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 800);
      toast('백업 파일을 만들었어요');
    } catch (e) { toast('백업을 만들지 못했어요'); }
  }

  function openRestoreSheet() {
    openSheet(sheetHead('백업에서 복원', '백업 JSON 파일을 붙여 넣어 주세요') +
      '<div class="sheet-body"><textarea class="input" id="restoreText" rows="6" placeholder="백업 JSON을 붙여 넣으세요"></textarea></div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-primary" data-act="restore-go">복원</button></div>');
  }

  function restoreFromJSON(text) {
    var parsed = null;
    try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object') { toast('JSON을 읽지 못했어요'); return false; }
    var keepDevice = state.meta ? state.meta.deviceId : '';
    state = migrate(mergeState(makeDefaults(), parsed));
    sanitize();
    state.meta = state.meta || {};
    if (!state.meta.deviceId) state.meta.deviceId = keepDevice;
    save(); render(); closeSheet();
    toast('복원했어요');
    return true;
  }

  function openResetSheet() {
    openSheet(sheetHead('모두 지울까요?', '별·숙제·카드·메모 기록이 사라져요') +
      '<div class="sheet-body"><p class="hint">지우기 전에 ‘JSON 백업’을 먼저 해 두면 다시 살릴 수 있어요.</p></div>' +
      '<div class="sheet-actions"><button class="btn btn-ghost" data-act="close-sheet">취소</button>' +
      '<button class="btn btn-danger" data-act="reset-go">모두 지우기</button></div>');
  }

  function resetAll() {
    var keepDevice = state.meta ? state.meta.deviceId : '';
    state = makeDefaults();
    state.meta.deviceId = keepDevice || deviceId();
    save(); render(); closeSheet();
    toast('처음 상태로 돌아갔어요');
  }

  /* ─────────────────────────────────────────────
   * 24. 동기화 상태 표시
   * ───────────────────────────────────────────── */
  function updateSyncBadge() {
    var el = document.querySelector('[data-sync-state]');
    if (!el) return;
    var info = (window.JiSync && window.JiSync.info) ? window.JiSync.info() : null;
    if (!info) return;
    var cloud = info.mode === 'cloud';
    el.textContent = cloud
      ? (info.state === 'connected' ? 'Supabase 실시간 연결됨' : info.state === 'offline' ? '오프라인 · 다시 연결 중' : info.state === 'error' ? '연결 오류' : '연결 중…')
      : '로컬 테스트 모드';
    var dot = document.querySelector('.sync-box .sync-dot');
    if (dot) {
      dot.className = 'sync-dot ' + (info.state === 'connected' ? 'on' : info.state === 'offline' || info.state === 'error' ? 'err' : cloud ? 'warn' : '');
    }
  }

  /* ─────────────────────────────────────────────
   * 25. 이벤트 · 시작
   * ───────────────────────────────────────────── */
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    var id = el.getAttribute('data-id');
    var kind = el.getAttribute('data-kind');
    var input;

    switch (act) {
      case 'tab':
        /* v40: 몹 배틀 도중 탭을 옮기면 진행 상황을 바로 저장(앱을 닫아도 잃지 않게) */
        if (ui.game && ui.game.type === 'mob' && ui.game.phase === 'play') { mobSnapshotIfPlaying(); save(); }
        mobStopLoop();
        ui.view = el.getAttribute('data-tab');
        ui.doneOpen = false;
        ui.msDoneOpen = false;
        ui.game = null;
        ui.hwDate = ''; /* v32: 탭을 옭길 때마다 숙제 탭은 오늘로 */
        ui.schDate = ''; /* v35: 일정 탭도 탭을 옭길 때마다 오늘로 */
        ui.calPick = '';
        ui.ruleQuick = false;
        if (ui.view === 'calendar') ui.calMonth = calMonthInit();
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'close-sheet': closeSheet(); break;
      case 'hw':
      case 'hw-undo': toggleHomework(id, el); break;
      case 'ms':
      case 'ms-undo': toggleMission(id, el); break;
      case 'chore': toggleChore(id, el); break;
      case 'prep': togglePrep(id, el); break;
      case 'prep-skip': skipPrep(id); break;
      case 'prep-unskip': unskipPrep(id); break;
      case 'hw-skip': skipHomework(id); break;
      case 'hw-unskip': unskipHomework(id); break;
      /* v32: 숙제 & 할일 날짜 이동 */
      case 'hw-day-prev': ui.hwDate = shiftDayKey(hwViewKey(), -1); render(); break;
      case 'hw-day-next': ui.hwDate = shiftDayKey(hwViewKey(), 1); render(); break;
      case 'hw-day-today': ui.hwDate = ''; render(); break;
      /* v35: 일정 탭 날짜 이동 */
      case 'sch-day-prev': ui.schDate = shiftDayKey(schViewKey(), -1); ui.calPick = ''; render(); break;
      case 'sch-day-next': ui.schDate = shiftDayKey(schViewKey(), 1); ui.calPick = ''; render(); break;
      case 'sch-day-today': ui.schDate = ''; ui.calPick = ''; render(); break;
      /* v32: 추가 포인트 직접 요청 */
      case 'ep-add': addExtraPointRequest(); break;
      case 'ep-chip':
        input = document.getElementById('extraReqText');
        if (input) input.value = el.getAttribute('data-text') || '';
        break;
      case 'ep-approve': approveExtraPoint(id); break;
      case 'ep-reject': rejectExtraPoint(id); break;
      case 'ep-del': deleteExtraPoint(id); break;
      case 'toggle-done': ui.doneOpen = !ui.doneOpen; render(); break;
      case 'toggle-ms-done': ui.msDoneOpen = !ui.msDoneOpen; render(); break;
      case 'hw-sheet': openHomeworkSheet(); break;
      case 'hw-chip':
        input = document.getElementById('hwTitle');
        if (input) input.value = el.getAttribute('data-text') || '';
        break;
      case 'hw-add': addKidHomework(); break;
      case 'memo-sheet': openMemoSheet(); break;
      case 'memo-chip':
        input = document.getElementById('memoText');
        if (input) {
          input.value = input.value.trim() ? input.value + ' / ' + el.getAttribute('data-text') : el.getAttribute('data-text');
        }
        el.classList.toggle('is-on');
        break;
      case 'memo-add': addMemo(); break;
      case 'cheer-sheet': openCheerSheet(); break;
      case 'cheer-author':
        cheerAuthor = el.getAttribute('data-author') || '엄마';
        Array.prototype.forEach.call(document.querySelectorAll('.cheer-author-chip'), function (b) {
          b.classList.toggle('is-on', b.getAttribute('data-author') === cheerAuthor);
        });
        break;
      case 'cheer-chip':
        input = document.getElementById('cheerText');
        if (input) input.value = el.getAttribute('data-text') || '';
        break;
      case 'cheer-add': addCheer(); break;
      case 'req-sheet': openRewardRequestSheet(); break;
      case 'req-chip':
        input = document.getElementById('reqTitle');
        if (input) input.value = el.getAttribute('data-title') || '';
        input = document.getElementById('reqCost');
        if (input) input.value = el.getAttribute('data-cost') || '10';
        break;
      case 'req-add': addRewardRequest(); break;
      case 'req-approve': approveRewardRequest(id); break;
      case 'req-reject': rejectRewardRequest(id); break;
      case 'req-del': deleteRewardRequest(id); break;
      case 'rule-sheet': openRuleSheet(); break;
      case 'rule-kind':
        ruleKind = el.getAttribute('data-kind') === 'rule' ? 'rule' : 'mission';
        Array.prototype.forEach.call(document.querySelectorAll('[data-act="rule-kind"]'), function (b) {
          b.classList.toggle('is-on', b.getAttribute('data-kind') === ruleKind);
        });
        break;
      case 'rule-chip':
        input = document.getElementById('ruleText');
        if (input) input.value = el.getAttribute('data-text') || '';
        break;
      case 'rule-star': {
        var rn = parseInt(el.getAttribute('data-n'), 10) || 1;
        var rIn = document.getElementById('ruleStars');
        if (rIn) rIn.value = rn;
        Array.prototype.forEach.call(document.querySelectorAll('.rule-star-chip'), function (b) {
          b.classList.toggle('is-on', parseInt(b.getAttribute('data-n'), 10) === rn);
        });
        break;
      }
      case 'rule-add': addRuleSuggestion(); break;
      case 'rule-quick': {
        ui.ruleQuick = !ui.ruleQuick;
        render();
        if (ui.ruleQuick) {
          var rq = document.getElementById('ruleQuickText');
          if (rq) { try { rq.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
        }
        break;
      }
      case 'gift-open':
        if (ui.momUnlocked) { openGiftSheet(); }
        else {
          pinPending = function () { openGiftSheet(); };
          openPinSheet({ title: '별 선물 · 엄마·아빠 PIN', sub: '별을 선물하려면 4자리 PIN을 눌러 주세요' });
        }
        break;
      case 'gift-from':
        ui.giftFrom = el.getAttribute('data-author') === '아빠' ? '아빠' : '엄마';
        Array.prototype.forEach.call(document.querySelectorAll('.author-chip[data-act="gift-from"]'), function (b) {
          b.classList.toggle('is-on', b.getAttribute('data-author') === ui.giftFrom);
        });
        break;
      case 'gift-amt': {
        var gAmt = parseInt(el.getAttribute('data-n'), 10) || 1;
        var gIn = document.getElementById('giftStars');
        if (gIn) gIn.value = gAmt;
        Array.prototype.forEach.call(document.querySelectorAll('.gift-amt-chip'), function (b) {
          b.classList.toggle('is-on', parseInt(b.getAttribute('data-n'), 10) === gAmt);
        });
        break;
      }
      case 'gift-chip':
        input = document.getElementById('giftText');
        if (input) input.value = el.getAttribute('data-text') || '';
        break;
      case 'gift-send': sendStarGift(); break;
      case 'alert-cheer': {
        var cids = todayNewCheers().map(function (x) { return x.id; });
        markCheerSeen(cids);
        render();
        scrollToId('familyBoard');
        break;
      }
      case 'alert-gift': {
        var gids = todayNewGifts().map(function (x) { return x.id; });
        markGiftSeen(gids);
        render();
        scrollToId('starGiftBlock');
        break;
      }
      case 'alert-extrapoint': ui.view = 'homework'; ui.hwDate = ''; render(); scrollToId('extraReqBox'); break;
      case 'alert-rules': ui.view = 'mission'; render(); scrollToId('rulesCard'); break;
      case 'alert-ideas': openIdeaSheet(); break;
      case 'alert-reqs': ui.view = 'mission'; render(); scrollToId('rewardShopCard'); break;
      case 'rule-approve': approveRuleSuggestion(id); break;
      case 'rule-reject': rejectRuleSuggestion(id); break;
      case 'rule-del': deleteRuleSuggestion(id); break;
      case 'toggle-gamelock': toggleGameLock(); break;
      case 'penalty': applyPenalty(el.getAttribute('data-n')); break;
      case 'mom-undo': momUndoToday(kind, id); break;
      case 'cal-open': ui.view = 'calendar'; ui.calMonth = calMonthInit(); ui.calPick = ''; render(); window.scrollTo({ top: 0 }); break;
      case 'cal-prev': ui.calMonth = shiftMonth(ui.calMonth, -1); ui.calPick = ''; render(); break;
      case 'cal-next': ui.calMonth = shiftMonth(ui.calMonth, 1); ui.calPick = ''; render(); break;
      case 'cal-today': ui.calMonth = calMonthInit(); ui.calPick = ''; render(); break;
      case 'cal-pick': {
        var picked = el.getAttribute('data-cal') || '';
        ui.calPick = picked;
        /* v35: 일정 탭에서 달력 날짜를 누르면 그 날짜로 같이 이동 */
        if (ui.view === 'schedule' && validDayKey(picked)) ui.schDate = picked === todayKey() ? '' : picked;
        render();
        break;
      }
      case 'fam-author':
        ui.famAuthor = el.getAttribute('data-author') || '지훈';
        render();
        break;
      case 'fam-add': addFamilyMsg(); break;
      case 'board-all': openBoardSheet(); break;
      case 'board-del': {
        var bKind = el.getAttribute('data-kind');
        var bItem = boardItems().filter(function (x) { return x.kind === bKind && String(x.id) === String(id); })[0];
        if (!bItem) break;
        var bDo = (function (item) {
          return function () {
            if (!window.confirm('"' + item.text.slice(0, 20) + '" 삭제할까요?')) return;
            deleteBoardItem(item.kind, item.id);
          };
        })(bItem);
        if (bItem.author === '지훈' || ui.momUnlocked) {
          bDo();
        } else {
          pinPending = bDo;
          openPinSheet({ title: '삭제하려면 엄마 PIN', sub: '엄마·아빠가 남긴 글은 엄마 PIN으로 지울 수 있어요' });
        }
        break;
      }
      case 'week-prev': ui.weekOffset = (ui.weekOffset || 0) - 1; render(); break;
      case 'week-this': ui.weekOffset = 0; render(); break;
      case 'week-next1': ui.weekOffset = 1; render(); break;
      case 'week-next': ui.weekOffset = (ui.weekOffset || 0) + 1; render(); break;
      case 'game': startGame(el.getAttribute('data-game')); break;
      case 'game-close': closeGame(); break;
      case 'starlog-open': openStarLogSheet('all'); break;
      case 'starlog-filter': openStarLogSheet(el.getAttribute('data-f') || 'all'); break;
      case 'refresh': appRefresh(); break;
      case 'omok-cell': omokTap(parseInt(el.getAttribute('data-i'), 10)); break;
      /* v34: 스도쿠 */
      case 'sudoku-pick': sudokuPick(parseInt(el.getAttribute('data-lv'), 10)); break;
      case 'sudoku-next': sudokuPick(parseInt(el.getAttribute('data-lv'), 10)); break;
      case 'sudoku-levels':
        if (ui.game && ui.game.type === 'sudoku') { ui.game.phase = 'select'; ui.game.sel = -1; render(); }
        break;
      case 'sudoku-cell': sudokuTapCell(parseInt(el.getAttribute('data-i'), 10)); break;
      case 'sudoku-num': sudokuNum(parseInt(el.getAttribute('data-n'), 10)); break;
      case 'sudoku-erase': sudokuErase(); break;
      /* v34: 네모네모로직 */
      case 'nono-pick': nonoPick(parseInt(el.getAttribute('data-lv'), 10)); break;
      case 'nono-next': nonoPick(parseInt(el.getAttribute('data-lv'), 10)); break;
      case 'nono-levels':
        if (ui.game && ui.game.type === 'nonogram') { ui.game.phase = 'select'; render(); }
        break;
      case 'nono-mode':
        if (ui.game && ui.game.type === 'nonogram' && ui.game.phase === 'play') {
          ui.game.mode = el.getAttribute('data-mode') === 'x' ? 'x' : 'fill';
          render();
        }
        break;
      case 'nono-cell': nonoTap(parseInt(el.getAttribute('data-i'), 10)); break;
      /* v34: 몹 배틀(오토배틀) */
      case 'mob-resume': mobResume(); break;
      case 'mob-new': mobStartNew(); break;
      case 'mob-summon': mobPlayerSummon(el.getAttribute('data-kind')); break;
      case 'mob-save-exit': mobSaveExit(); break;
      case 'memo-done': memoAction(id, true); break;
      case 'memo-del': memoAction(id, false); break;
      case 'mom': openMom(); break;
      case 'lock-mom': lockMom(); break;
      case 'mom-tab': ui.momTab = el.getAttribute('data-tab'); render(); break;
      case 'pin-key': pinKey(el.getAttribute('data-key')); break;
      case 'pin-clear': pinBuffer = ''; pinPaint(); break;
      case 'ideas': openIdeaSheet(); break;
      case 'idea-author':
        ideaAuthor = el.getAttribute('data-author') || '지훈';
        Array.prototype.forEach.call(document.querySelectorAll('.author-chip'), function (b) {
          b.classList.toggle('is-on', b.getAttribute('data-author') === ideaAuthor);
        });
        break;
      case 'idea-add': addIdea(); break;
      case 'idea-status': cycleIdeaStatus(id); break;
      case 'idea-del': deleteIdea(id); break;
      case 'draw': drawCardAnimated(el); break;
      case 'gacha-open': openPendingGacha(); break;
      case 'reward': redeemReward(id); break;
      case 'reward-ok': confirmReward(id); break;
      case 'day': toggleDay(kind, id, parseInt(el.getAttribute('data-day'), 10)); break;
      case 'del': deleteItem(kind, id); break;
      case 'del-holiday':
        if (!window.confirm('이 쉬는 날을 지울까요?')) return;
        state.calendar.holidays.splice(parseInt(id, 10), 1);
        save(); render();
        break;
      case 'add-hw': addItem('hw'); break;
      case 'add-ms': addItem('ms'); break;
      case 'add-chore': addItem('chore'); break;
      case 'add-prep': addItem('prep'); break;
      case 'add-reward': addItem('reward'); break;
      case 'add-special': addSpecial(); break;
      case 'add-holiday': addHoliday(); break;
      case 'pin-change': changePin(); break;
      case 'family-save': saveFamilyCode(); break;
      case 'backup': backupJSON(); break;
      case 'restore-sheet': openRestoreSheet(); break;
      case 'restore-go':
        input = document.getElementById('restoreText');
        restoreFromJSON(input ? input.value : '');
        break;
      case 'reset-sheet': openResetSheet(); break;
      case 'reset-go': resetAll(); break;
      default: break;
    }
  }

  function onChange(e) {
    var el = e.target.closest ? e.target.closest('[data-edit]') : null;
    if (!el || !el.isConnected) return;
    applyEdit(el.getAttribute('data-edit'), el.getAttribute('data-id'), el.getAttribute('data-field'), el.value);
  }

  function boot() {
    load();
    render();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeSheet(); return; }
      if (e.key !== 'Enter' || !e.target) return;
      if (e.target.id === 'extraReqText') { e.preventDefault(); addExtraPointRequest(); }
      else if (e.target.id === 'ruleQuickText') { e.preventDefault(); addRuleSuggestion(); }
    });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'famText') ui.famDraft = e.target.value;
    });

    if (window.JiSync && window.JiSync.init) {
      window.JiSync.init({
        getState: function () { return state; },
        onRemote: function (remote) { window.JBData.replaceState(remote); },
        onStatus: function () { updateSyncBadge(); }
      });
    }

    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () { /* 오프라인 캐시 없이 동작 */ });
      });
    }

    setInterval(function () {
      if ((ui.view === 'schedule' || ui.view === 'homework') && !document.querySelector('.sheet.is-open')) {
        var ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return; // 입력 중이면 화면을 갈아엎지 않아요
        render();
      }
    }, 60000);

    setInterval(rotateAlertStrip, ALERT_ROT_MS); // v27: 새 소식 알림 띠 3초마다 1줄 교차

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        /* v34: 전투 도중 앱을 내려도 진행 상황을 저장 */
        if (ui.game && ui.game.type === 'mob' && ui.game.phase === 'play') { mobSnapshot(ui.game); save(); }
        return;
      }
      render(); if (window.JiSync) window.JiSync.kick();
    });
    /* v34: 새로고침(업데이트 반영) 직후 안내 */
    try {
      if (window.sessionStorage.getItem('jb-just-updated')) {
        window.sessionStorage.removeItem('jb-just-updated');
        setTimeout(function () { toast('최신 버전으로 업데이트했어요! ✨', true); }, 400);
      }
    } catch (e) { /* 사파리 프라이빗 모드 등 */ }
    try { console.log('[지훈이 하루 보드] ' + APP_VERSION); } catch (e) {}
  }

  /* ── v34: 🔄 새로고침(업데이트 반영) 버튼 ──
   * 서비스워커 업데이트 확인 + 캐시 비우기 + Supabase 최신 상태 pull → 새로고침 */
  function appRefresh() {
    var btn = document.getElementById('refreshBtn');
    if (btn) {
      if (btn.classList.contains('is-spinning')) return;
      btn.classList.add('is-spinning');
    }
    if (navigator.onLine === false) {
      toast('인터넷이 연결돼 있지 않아요. 연결한 뒤에 다시 눌러 주세요');
      if (btn) setTimeout(function () { btn.classList.remove('is-spinning'); }, 700);
      return;
    }
    toast('업데이트 확인 중...');
    var swP = Promise.resolve();
    if ('serviceWorker' in navigator) {
      swP = navigator.serviceWorker.getRegistration().then(function (reg) {
        return reg ? reg.update() : null;
      }).catch(function () { return null; });
    }
    var cacheP = Promise.resolve();
    if (window.caches && window.caches.keys) {
      cacheP = window.caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return window.caches.delete(k); }));
      }).catch(function () {});
    }
    if (window.JiSync && window.JiSync.kick) { try { window.JiSync.kick(); } catch (e) { /* ignore */ } }
    var went = false;
    function go() {
      if (went) return;
      went = true;
      try { window.sessionStorage.setItem('jb-just-updated', APP_VERSION); } catch (e) {}
      window.location.reload();
    }
    Promise.all([swP, cacheP]).then(function () { setTimeout(go, 350); }, function () { setTimeout(go, 350); });
    setTimeout(go, 2500); /* 안전장치: 무슨 일이 있어도 최신으로 다시 열기 */
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /*__MOM__*/

  /*__INIT__*/
})();
