/* 지훈이 하루 보드 · app.js
 * 외부 라이브러리 없이 동작하는 단일 파일 앱 로직.
 * 데이터는 이 폰(localStorage)에 저장되고, config.js에 Supabase 값이 채워지면
 * supabase-sync.js를 통해 엄마 폰 ↔ 지훈이 폰이 같은 보드를 봅니다.
 */
(function () {
  'use strict';

  var CFG = window.JI_HOME_CONFIG || {};
  var STORE_KEY = 'jihoon-board-state-v2';
  var DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
  var DAY_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var KIND_LABEL = { school: '학교', tkd: '태권도', soma: '소마', english: '영어학원', swim: '수영', other: '일정' };

  /* ─────────────────────────────────────────────
   * 1. 기본 데이터
   * ───────────────────────────────────────────── */
  var ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
  var WEEKDAYS = [1, 2, 3, 4, 5];

  function makeDefaults() {
    return {
      version: 2,
      pin: '0000',
      boardSize: 10,
      cardCost: 3,
      stars: { earned: 0, spent: 0 },
      homeworks: [
        { id: 'hw-calligraphy', title: '경필쓰기', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'hw-hanja', title: '한자', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'hw-english', title: '영어 (맥시마 앱)', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'hw-soma', title: '소마', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'hw-note', title: '학교 알림장 확인', days: WEEKDAYS.slice(), once: false, date: '' }
      ],
      missions: [
        { id: 'ms-vitamin', title: '아침 영양제', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'ms-bag-clothes', title: '귀가 후 가방·옷 정리', days: ALL_DAYS.slice(), once: false, date: '' },
        { id: 'ms-desk', title: '책상 정리', days: ALL_DAYS.slice(), once: false, date: '' }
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
      schedule: [
        { id: 'sc-school', kind: 'school', title: '신곡초등학교', place: '2학년 2반', days: WEEKDAYS.slice(), start: '08:20', end: '', back: '', memo: '8:20까지 등교', startDate: '', skipDates: [] },
        { id: 'sc-maxima', kind: 'english', title: '맥시마영어학원', place: '', days: WEEKDAYS.slice(), start: '14:00', end: '15:00', back: '', memo: '숙제 앱 따로 있음 · 1/4 시작', startDate: '2027-01-04', skipDates: [] },
        { id: 'sc-tkd-a', kind: 'tkd', title: '태권도', place: '', days: [1, 2, 3, 5], start: '15:30', end: '16:30', back: '', memo: '1/4부터 새 시간 (목요일 제외)', startDate: '2027-01-04', skipDates: [] },
        { id: 'sc-soma', kind: 'soma', title: '소마', place: '', days: [4], start: '15:00', end: '17:00', back: '', memo: '간식 챙기기 · 17:00 픽업 (12/31 방학)', startDate: '', skipDates: ['2026-12-31'] },
        { id: 'sc-swim', kind: 'swim', title: '수영', place: '', days: [2, 4], start: '18:00', end: '19:00', back: '', memo: '화·목 18:00~19:00', startDate: '2027-01-04', skipDates: [] }
      ],
      specials: [
        { id: 'sp-1', date: '2026-12-31', time: '10:20', title: '풀배터리 검사', memo: '' },
        { id: 'sp-2', date: '2027-01-04', time: '12:30', title: '병원', memo: '' },
        { id: 'sp-3', date: '2027-01-06', time: '09:00~11:00', title: '독서캠프', memo: '' },
        { id: 'sp-4', date: '2027-01-20', time: '11:30', title: '검사 결과 상담', memo: '' }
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
    ideasSeen: 0,
    sheet: null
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
      if (!create) return { hw: {}, ms: {}, prep: {}, prepBonus: false, stars: 0 };
      state.logs[k] = { hw: {}, ms: {}, prep: {}, prepBonus: false, stars: 0 };
    }
    var log = state.logs[k];
    if (!log.hw) log.hw = {};
    if (!log.ms) log.ms = {};
    if (!log.prep) log.prep = {};
    if (log.stars == null) log.stars = 0;
    return log;
  }
  function starBalance() { return Math.max(0, (state.stars.earned || 0) - (state.stars.spent || 0)); }
  function addStars(n) {
    state.stars.earned = (state.stars.earned || 0) + n;
    if (n > 0) {
      var log = dayLog(todayKey(), true);
      log.stars = (log.stars || 0) + n;
    }
  }

  /* ─────────────────────────────────────────────
   * 3. 저장 · 동기화 연결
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
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    var saved = null;
    if (raw) { try { saved = JSON.parse(raw); } catch (e) { saved = null; } }
    state = mergeState(makeDefaults(), saved || {});
    if (!state.meta || !state.meta.deviceId) {
      state.meta = state.meta || {};
      state.meta.deviceId = 'dev-' + Math.random().toString(36).slice(2, 10);
    }
    sanitize();
  }
  function sanitize() {
    ['homeworks', 'missions', 'preps', 'rewards', 'schedule', 'specials', 'ideas', 'memos', 'shopHistory'].forEach(function (k) {
      if (!Array.isArray(state[k])) state[k] = [];
    });
    if (!state.cards || typeof state.cards !== 'object') state.cards = { owned: {}, draws: 0 };
    if (!state.cards.owned) state.cards.owned = {};
    if (!state.logs || typeof state.logs !== 'object') state.logs = {};
    if (!state.calendar) state.calendar = { holidays: [], vacations: [], reopen: '' };
    if (!Array.isArray(state.calendar.holidays)) state.calendar.holidays = [];
    if (!Array.isArray(state.calendar.vacations)) state.calendar.vacations = [];
    if (!state.stars) state.stars = { earned: 0, spent: 0 };
    state.boardSize = (state.boardSize === 20 ? 20 : 10);
    state.pin = String(state.pin || '0000').replace(/\D/g, '').slice(0, 4) || '0000';
    state.cardCost = Math.max(1, parseInt(state.cardCost, 10) || 3);
  }

  window.JBData = {
    getState: function () { return state; },
    replaceState: function (remote) {
      state = mergeState(makeDefaults(), remote || {});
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
    if (hol) return { label: '휴일', text: '오늘은 학교 쉬는 날 · ' + hol };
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
      if (timetable) return s.days.indexOf(wd) >= 0;
      if (s.kind === 'school' && schoolOff(dateKey)) return false;
      if (s.restFrom && s.restTo && dateKey >= s.restFrom && dateKey <= s.restTo) return false;
      if (s.startDate && dateKey < s.startDate) return false;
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
  function itemsToday() { return schFor(todayKey(), now().getDay()); }
  function todayKinds() {
    var k = {};
    itemsToday().forEach(function (it) { k[it.kind] = true; });
    return k;
  }
  function prepsToday() {
    var kinds = todayKinds();
    return (state.preps || []).filter(function (p) {
      if (!p) return false;
      if (p.when === 'always') return true;
      return !!kinds[p.when];
    });
  }
  function homeworkToday(key) {
    var k = key || todayKey();
    var wd = parseYmd(k).getDay();
    return (state.homeworks || []).filter(function (h) {
      if (!h) return false;
      if (h.once) return h.date === k;
      return Array.isArray(h.days) && h.days.indexOf(wd) >= 0;
    });
  }
  function missionsToday(key) {
    var k = key || todayKey();
    var wd = parseYmd(k).getDay();
    return (state.missions || []).filter(function (m) {
      if (!m) return false;
      if (m.once) return m.date === k;
      return Array.isArray(m.days) && m.days.indexOf(wd) >= 0;
    });
  }
  function specialsUpcoming() {
    var k = todayKey();
    return (state.specials || []).filter(function (s) { return s && s.date >= k; })
      .sort(function (a, b) { return (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')); })
      .slice(0, 5);
  }
  function dday(dateKey) {
    var a = parseYmd(todayKey()), b = parseYmd(dateKey);
    return Math.round((b - a) / 86400000);
  }

  /* ─────────────────────────────────────────────
   * 5. 화면 공통(토스트 · 컨페티 · 시트)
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
    setTimeout(function () { root.innerHTML = ''; }, 230);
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
   * 6. 아이콘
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
   * 7. 내비게이션 · 뼈대 렌더
   * ───────────────────────────────────────────── */
  function pendingCounts() {
    var log = dayLog(todayKey(), false);
    var preps = prepsToday();
    var prepLeft = preps.filter(function (p) { return !log.prep[p.id]; }).length;
    var hw = homeworkToday();
    var hwLeft = hw.filter(function (h) { return !log.hw[h.id]; }).length;
    var ms = missionsToday();
    var msLeft = ms.filter(function (m) { return !log.ms[m.id]; }).length;
    return { prepLeft: prepLeft, prepTotal: preps.length, hwLeft: hwLeft, hwTotal: hw.length, msLeft: msLeft, msTotal: ms.length };
  }

  function renderNav() {
    var nav = document.getElementById('mainNav');
    if (!nav) return;
    var c = pendingCounts();
    var tabs = [
      { id: 'schedule', label: '일정', icon: ICON.calendar, left: c.prepLeft, word: '준비물' },
      { id: 'homework', label: '숙제', icon: ICON.homework, left: c.hwLeft, word: '숙제' },
      { id: 'mission', label: '미션', icon: ICON.mission, left: c.msLeft, word: '미션' }
    ];
    nav.innerHTML = tabs.map(function (t) {
      var active = (ui.view === t.id || (ui.view === 'weekly' && t.id === 'schedule') || (ui.view === 'mom' && t.id === '') ) ? ' is-active' : '';
      var badgeClass = t.left === 0 ? ' is-zero' : '';
      return '<button class="quad-btn' + active + '" data-act="tab" data-tab="' + t.id + '" aria-label="' + esc(t.label) + '">' +
        '<span class="quad-badge' + badgeClass + '">' + (t.left === 0 ? '✓' : t.left) + '</span>' +
        '<span class="quad-icon">' + t.icon + '</span>' +
        '<span class="quad-label">' + esc(t.label) + '</span>' +
        '<span class="quad-sub">' + (t.left === 0 ? '다 했어요' : t.word + ' ' + t.left + '개 남음') + '</span>' +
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
    else if (ui.view === 'mom') html = viewMom();
    else html = viewSchedule();
    root.innerHTML = html;
    updateSyncBadge();
  }

  /* ─────────────────────────────────────────────
   * 8. 일정(오늘) 화면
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
    var hwN = homeworkToday().length;
    var msN = missionsToday().length;
    var prepBonus = prepsToday().length ? 1 : 0;
    var possible = hwN + msN + prepBonus;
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

  function prepChipsHTML(kind) {
    var log = dayLog(todayKey(), false);
    var chips = prepsToday().filter(function (p) { return p.when === kind; });
    if (!chips.length) return '';
    return '<div class="prep-chips">' + chips.map(function (p) {
      var on = !!log.prep[p.id];
      return '<button class="chip' + (on ? ' is-checked' : '') + '" data-act="prep" data-id="' + esc(p.id) + '">' +
        '<span class="dot"></span>' + esc(p.title) + (on ? ' ✓' : '') + '</button>';
    }).join('') + '</div>';
  }

  function timelineHTML() {
    var rows = itemsWithState();
    var note = schoolNote(todayKey());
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
            prepChipsHTML(it.kind) +
          '</div></div>';
      }).join('') + '</div></div>';
  }

  function prepSectionHTML() {
    var list = prepsToday();
    var log = dayLog(todayKey(), false);
    var done = list.filter(function (p) { return log.prep[p.id]; }).length;
    var all = list.length > 0 && done === list.length;
    var order = { school: 1, tkd: 2, soma: 3, english: 4, always: 5, other: 6 };
    var sorted = list.slice().sort(function (a, b) { return (order[a.when] || 9) - (order[b.when] || 9); });
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎒</span>내 가방 챙기기</h2>' +
      '<span class="card-sub">' + done + ' / ' + list.length + '</span></div>' +
      (all ? '<div class="allclear" style="padding:14px;margin-bottom:12px"><h3 style="font-size:18px">스스로 준비 완료! 멋져요 👍</h3>' +
        '<p>' + (log.prepBonus ? '보너스 별도 받았어요 ⭐' : '') + '</p></div>' : '') +
      (list.length ? sorted.map(function (p) {
        var on = !!log.prep[p.id];
        return '<button class="check-row' + (on ? ' is-done' : '') + '" data-act="prep" data-id="' + esc(p.id) + '">' +
          '<span class="check-box">' + ICON.check + '</span>' +
          '<span class="check-text"><span class="check-title">' + esc(p.title) + '</span>' +
          '<span class="check-sub">' + esc(p.when === 'always' ? '매일 챙겨요' : (KIND_LABEL[p.when] || '') + ' 갈 때') + '</span></span>' +
          '</button>';
      }).join('') : '<p class="empty">오늘 챙길 준비물이 없어요.</p>') +
      '<p class="hint" style="margin-top:8px">다 챙기면 보너스 별 +1 ⭐ (하루 한 번)</p></div>';
  }

  function specialsHTML() {
    var list = specialsUpcoming();
    if (!list.length) return '';
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🗓️</span>다가오는 특별 일정</h2></div>' +
      list.map(function (s) {
        var d = parseYmd(s.date);
        var n = dday(s.date);
        var badge = n === 0 ? '<span class="dday-badge">오늘</span>' : '<span class="badge badge-soft">D-' + n + '</span>';
        return '<div class="special-row' + (n === 0 ? ' is-dday' : '') + '">' +
          '<div class="d">' + (d.getMonth() + 1) + '/' + d.getDate() + '<small>' + DAY_NAMES[d.getDay()] + '요일</small></div>' +
          '<div class="t">' + esc(s.title) + (s.memo ? '<small>' + esc((s.time ? s.time + ' · ' : '') + s.memo) + '</small>' : (s.time ? '<small>' + esc(s.time) + '</small>' : '')) + '</div>' +
          '<div>' + badge + '</div></div>';
      }).join('') + '</div>';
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

  function viewSchedule() {
    var dow = now().getDay();
    var hero = '<div class="card hero">' +
      '<p class="hero-greet">' + esc(greeting()) + '</p>' +
      '<p class="hero-sub">' + (now().getMonth() + 1) + '월 ' + now().getDate() + '일 ' + DAY_LONG[dow] + ' · 오늘의 별을 모아 봐요</p>' +
      starGaugeHTML() + '</div>';
    return hero + cheerCardHTML() + timelineHTML() + prepSectionHTML() +
      '<div class="btn-row"><button class="btn btn-ghost" data-act="tab" data-tab="weekly">📆 주간 시간표 보기</button></div>' +
      '<button class="btn btn-soft btn-lg btn-block" data-act="memo-sheet">✏️ 엄마한테 메모</button>' +
      specialsHTML();
  }

  /* ─────────────────────────────────────────────
   * 9. 주간 시간표
   * ───────────────────────────────────────────── */
  function viewWeekly() {
    var order = [1, 2, 3, 4, 5, 6, 0];
    var today = now().getDay();
    var rest = (state.schedule || []).filter(function (s) {
      return s.restFrom && s.restTo && todayKey() >= s.restFrom && todayKey() <= s.restTo;
    });
    var restHTML = rest.map(function (s) {
      var period = (s.restFrom && s.restTo) ? (kurz(s.restFrom) + '~' + kurz(s.restTo) + ' · ') : '';
      return '<div class="rest-note"><span>🏊</span><span>' + esc(s.title) + ' · ' + esc(period + (s.memo || '휴원 중')) +
        '</span><span class="badge badge-rest">휴원</span></div>';
    }).join('');
    var rows = order.map(function (wd) {
      var items = schFor(todayKey(), wd, { timetable: true });
      return '<div class="week-row' + (wd === today ? ' is-today' : '') + '">' +
        '<div class="week-day"><b>' + DAY_NAMES[wd] + '요일</b>' + (wd === today ? '<span class="badge badge-soft">오늘</span>' : '') + '</div>' +
        (items.length ? '<div class="week-items">' + items.map(function (it) {
          var t = it.start || '—';
          var extra = [it.place, it.end ? it.start + '~' + it.end : '', it.back ? '귀가 ' + it.back : ''].filter(Boolean).join(' · ');
          var badges = '';
          if (it.startDate && it.startDate > todayKey()) badges += ' <span class="badge badge-soft">' + esc(kurz(it.startDate)) + '부터</span>';
          if (it.restFrom && it.restTo && todayKey() >= it.restFrom && todayKey() <= it.restTo) badges += ' <span class="badge badge-rest">휴원</span>';
          return '<div class="week-item"><span class="t">' + esc(t) + '</span><span class="n">' + esc(it.title) + badges +
            (extra ? '<small> · ' + esc(extra) + '</small>' : '') + '</span></div>' +
            (it.memo ? '<div class="week-memo">' + esc(it.memo) + '</div>' : '');
        }).join('') + '</div>' : '<p class="week-empty">쉬는 날</p>') +
        '</div>';
    }).join('');
    return '<div class="card"><div class="card-head"><div><h2 class="card-title"><span class="emo">📆</span>주간 시간표</h2>' +
      '<p class="card-sub">신곡초 2학년 2반 · 태권도 · 소마 · 영어과외</p></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="tab" data-tab="schedule">오늘로</button></div>' +
      restHTML + rows + '</div>';
  }

  /* ─────────────────────────────────────────────
   * 10. 숙제 화면
   * ───────────────────────────────────────────── */
  function viewHomework() {
    var key = todayKey();
    var log = dayLog(key, false);
    var list = homeworkToday(key);
    var doneIds = list.filter(function (h) { return log.hw[h.id]; });
    var left = list.filter(function (h) { return !log.hw[h.id]; });
    var allClear = list.length > 0 && left.length === 0;
    var shape = '';
    var head = '<div class="card hero"><div class="card-head" style="margin-bottom:6px">' +
      '<div><p class="hero-greet" style="font-size:21px">오늘 숙제</p>' +
      '<p class="hero-sub">' + (list.length ? (left.length ? left.length + '개 남았어요!' : '오늘 숙제 끝!') : '오늘은 숙제가 없어요') + '</p></div>' +
      '<span class="badge badge-soft">' + doneIds.length + ' / ' + list.length + '</span></div>' +
      '<div class="gauge-track" style="margin-top:8px"><div class="gauge-fill' + (allClear ? ' is-gold' : '') + '" style="width:' +
      (list.length ? Math.round(doneIds.length / list.length * 100) : 0) + '%"></div></div></div>';

    if (allClear) {
      shape = '<div class="allclear"><h3>오늘 숙제 올클리어! 🎉</h3><p>지훈이 최고! 별도 ' + doneIds.length + '개 모았어요</p>' +
        '<div class="big-stars">★ ★ ★</div></div>';
    }

    var itemsHTML = left.length ? left.map(function (h) {
      return '<button class="hw-item" data-act="hw" data-id="' + esc(h.id) + '">' +
        '<span class="hw-check">' + ICON.check + '</span>' +
        '<span class="hw-text"><span class="hw-title">' + esc(h.title) + '</span>' +
        '<span class="hw-sub">' + (h.once ? '지훈이가 적은 숙제 · 엄마 확인' : '매일 숙제') + '</span></span>' +
        '<span class="hw-star">별 +1</span></button>';
    }).join('') : (list.length ? '' : '<p class="empty">오늘 할 숙제가 없어요. 신나게 놀아요!</p>');

    var doneHTML = '';
    if (doneIds.length) {
      doneHTML = '<button class="done-toggle" data-act="toggle-done">' +
        '<span>오늘 완료한 숙제 (' + doneIds.length + '개)</span><span>' + (ui.doneOpen ? '접기 ▲' : '펼치기 ▼') + '</span></button>';
      if (ui.doneOpen) {
        doneHTML += '<div class="done-list">' + doneIds.map(function (h) {
          return '<div class="done-row"><span class="t">' + esc(h.title) + '</span>' +
            '<button class="btn btn-sm btn-ghost" data-act="hw-undo" data-id="' + esc(h.id) + '">되돌리기</button></div>';
        }).join('') + '</div>';
      }
    }

    return head + shape + itemsHTML +
      '<button class="btn btn-primary btn-lg btn-block" data-act="hw-sheet">' + ICON.plus + ' 학교 숙제 적기</button>' +
      '<p class="hint" style="text-align:center">지훈이가 직접 적어도 돼요! 지우는 건 엄마만 할 수 있어요.</p>' +
      doneHTML;
  }

  /* ─────────────────────────────────────────────
   * 11. 숙제 · 준비물 체크 동작
   * ───────────────────────────────────────────── */
  function toggleHomework(id, el) {
    if (el && el.getAttribute('data-busy') === '1') return;
    var key = todayKey();
    var log = dayLog(key, true);
    if (log.hw[id]) {
      delete log.hw[id];
      state.stars.earned = Math.max(0, (state.stars.earned || 0) - 1);
      log.stars = Math.max(0, (log.stars || 0) - 1);
      save(); render();
      toast('숙제를 되돌렸어요');
      return;
    }
    if (el) { el.setAttribute('data-busy', '1'); el.classList.add('poof'); }
    burstFrom(el);
    setTimeout(function () {
      log.hw[id] = true;
      addStars(1);
      save(); render();
      var left = homeworkToday(key).filter(function (h) { return !dayLog(key, false).hw[h.id]; }).length;
      if (left === 0) {
        confetti(window.innerWidth / 2, window.innerHeight * 0.3, 34);
        toast('오늘 숙제 올클리어! 🎉 별 +1 ⭐', true);
      } else {
        toast('별 +1 ⭐ 최고예요!');
      }
    }, 330);
  }

  function togglePrep(id) {
    var key = todayKey();
    var log = dayLog(key, true);
    if (log.prep[id]) {
      delete log.prep[id];
      save(); render();
      return;
    }
    log.prep[id] = true;
    var list = prepsToday();
    var all = list.length > 0 && list.every(function (p) { return log.prep[p.id]; });
    if (all && !log.prepBonus) {
      log.prepBonus = true;
      addStars(1);
      save(); render();
      confetti(window.innerWidth / 2, window.innerHeight * 0.4, 30);
      toast('스스로 준비 완료! 보너스 별 +1 ⭐', true);
      return;
    }
    save(); render();
    if (all) toast('스스로 준비 완료! 멋져요 👍');
    else burstFrom(document.querySelector('[data-act="prep"][data-id="' + id + '"]'));
  }

  /* ─────────────────────────────────────────────
   * 12. 지훈이 직접 쓰기(숙제 · 엄마 메모)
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
    openSheet(sheetHead('학교 숙제 적기', '오늘 숙제로 바로 올라가요') +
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
    state.homeworks.push({ id: uid('hw'), title: title, days: [now().getDay()], once: true, date: todayKey(), by: '지훈' });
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
    state.cheers.unshift({ id: uid('cheer'), author: cheerAuthor, text: text, createdAt: new Date().toISOString() });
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

  /* ─────────────────────────────────────────────
   * 13. 픽셀 카드 도록 (오리지널 픽셀 아트)
   * ───────────────────────────────────────────── */
  var RARITY = {
    normal: { label: '노멀', weight: 45 },
    rare: { label: '레어', weight: 30 },
    epic: { label: '에픽', weight: 18 },
    legendary: { label: '전설', weight: 7 }
  };

  var CARDS = [
    {
      id: 'slime', name: '초원 슬라임', type: 'mob', rarity: 'normal', hp: 12, atk: 3,
      colors: { g: '#6FCF7B', d: '#3F9E55', k: '#123047', w: '#FFFFFF' },
      art: [
        '............', '............', '....gggg....', '...gggggg...',
        '..gggggggg..', '.gggggggggg.', '.ggkggggkgg.', '.gggggggggg.',
        '.gdggggggdg.', '..dddddddd..', '............', '............'
      ]
    },
    {
      id: 'skeleton', name: '네모 해골 궁수', type: 'mob', rarity: 'rare', hp: 20, atk: 7,
      colors: { b: '#EFE9DA', k: '#23374A', w: '#A9743F', a: '#CBD5E1' },
      art: [
        '............', '...bbbbbb...', '..bbbbbbbb..', '..bkkbbkkb..',
        '..bbbbbbbb..', '..bbbbbbbb..', '...bkbkbk...', '....bbbb....',
        '..b.bbbb.b..', '..a.bbbb.a..', '....bbbb....', '............'
      ]
    },
    {
      id: 'mage', name: '어둠 마법사', type: 'mob', rarity: 'epic', hp: 26, atk: 12,
      colors: { v: '#3B2A6B', p: '#6D46D8', c: '#7DE3FF', w: '#A9743F', o: '#7DE3FF' },
      art: [
        '............', '....vvvv....', '...vvvvvv...', '..vvccccvv..',
        '..vvvvvvvv..', '...pppppp..o', '..pppppppp.w', '..pppppppp.w',
        '..pppppppp.w', '..pppppppp.w', '...pppppp..w', '............'
      ]
    },
    {
      id: 'dokkaebi', name: '용암 뿔 도깨비', type: 'mob', rarity: 'epic', hp: 32, atk: 14,
      colors: { r: '#E4694A', d: '#9C3B2C', h: '#FFD98A', k: '#2A1512', y: '#FBBF24' },
      art: [
        '............', '.h........h.', '.hh......hh.', '..rrrrrrrr..',
        '..rkkrrkkr..', '..rrrrrrrr..', '..ryyyyyyr..', '..rrrrrrrr..',
        '..rdrrrrdr..', '..dddddddd..', '...d....d...', '............'
      ]
    },
    {
      id: 'wolf', name: '눈보라 늑대', type: 'mob', rarity: 'rare', hp: 22, atk: 9,
      colors: { w: '#F2F8FF', b: '#9EC9F5', k: '#1E3A5F', n: '#6B8299' },
      art: [
        '............', '..w......w..', '..ww....ww..', '..wwwwwwww..',
        '..wkkwwkkw..', '..wwwwwwww..', '...wwwwww...', '...wwnnww...',
        '....wwww....', '...bw..wb...', '............', '............'
      ]
    },
    {
      id: 'dragon', name: '번개 아기 드래곤', type: 'mob', rarity: 'legendary', hp: 30, atk: 16,
      colors: { b: '#5B9CF5', d: '#2F6FE0', y: '#FBBF24', w: '#E8F3FF', k: '#10243E' },
      art: [
        '............', '....bb......', '...bbbb.....', '..bbkkbb....',
        '..bbbbbb....', '.w.bbbbbb.y.', '.wwbbbbbbby.', '.wwbbbbbb.y.',
        '...bbbbbb...', '...bb..bb...', '..bb....bb..', '............'
      ]
    },
    {
      id: 'fox', name: '별빛 여우', type: 'mob', rarity: 'epic', hp: 24, atk: 11,
      colors: { o: '#F0A05A', c: '#FFE9C9', k: '#2A1B12', y: '#FBBF24' },
      art: [
        '............', '..o......o..', '..oo....oo..', '..oooooooo..',
        '..okkookko..', '..ooccccoo..', '...occcco...', '...oocccoo..',
        '....oooo....', '...o....o...', '.....y......', '............'
      ]
    },
    {
      id: 'golem', name: '황금 골렘', type: 'mob', rarity: 'legendary', hp: 40, atk: 15,
      colors: { g: '#E9B949', d: '#B8860B', k: '#3A2A00', l: '#FFE9A8' },
      art: [
        '............', '..gggggggg..', '..gkkggkkg..', '..gggggggg..',
        '..gggggggg..', '.gglgggglgg.', '.gggggggggg.', '.gggggggggg.',
        '..gggggggg..', '..dd....dd..', '..dd....dd..', '............'
      ]
    },
    {
      id: 'pickaxe', name: '나무 곡괭이', type: 'item', rarity: 'normal', effect: '채굴 +1',
      colors: { w: '#A9743F', s: '#CBD5E1', d: '#8C939B' },
      art: [
        '............', '....ssss....', '...ssssss...', '..ss....ss..',
        '.....ww.....', '.....ww.....', '.....ww.....', '.....ww.....',
        '.....ww.....', '.....ww.....', '....dddd....', '............'
      ]
    },
    {
      id: 'sword', name: '철 검', type: 'item', rarity: 'normal', effect: '공격 +2',
      colors: { s: '#D7DEE8', l: '#FFFFFF', h: '#A9743F', g: '#E9B949' },
      art: [
        '............', '.....ss.....', '....ssss....', '....slls....',
        '....slls....', '....slls....', '....slls....', '...gsssg....',
        '.....hh.....', '.....hh.....', '....gggg....', '............'
      ]
    },
    {
      id: 'emerald', name: '에메랄드', type: 'item', rarity: 'rare', effect: '반짝 +2',
      colors: { e: '#35C08E', d: '#1E7F5F', l: '#9CF0CE' },
      art: [
        '............', '............', '....eeee....', '...eeeeee...',
        '..eelleeee..', '..eeeeeeee..', '..eeeleeee..', '...eeeeee...',
        '....dddd....', '............', '............', '............'
      ]
    },
    {
      id: 'diamond', name: '다이아몬드', type: 'item', rarity: 'epic', effect: '단단함 +3',
      colors: { c: '#7DE3FF', d: '#2AA8D8', l: '#EAFBFF' },
      art: [
        '............', '....cccc....', '...cccccc...', '..ccllcccc..',
        '.cccccccccc.', '.cccccccccc.', '..cccccccc..', '...cccccc...',
        '....dddd....', '............', '............', '............'
      ]
    },
    {
      id: 'apple', name: '황금 사과', type: 'item', rarity: 'rare', effect: '회복 +3',
      colors: { y: '#FBBF24', d: '#C8870C', g: '#6FCF7B', w: '#FFF6DC' },
      art: [
        '............', '.......g....', '......gg....', '.....yyy....',
        '....yyyyy...', '...yyyyyyy..', '...ywwyyyy..', '...yyyyyyy..',
        '....yyyyy...', '.....ddd....', '............', '............'
      ]
    },
    {
      id: 'galaxy', name: '은하 블록', type: 'item', rarity: 'legendary', effect: '우주 +4',
      colors: { p: '#7C6BF5', b: '#3B82F6', w: '#FFFFFF', c: '#7DE3FF' },
      art: [
        '............', '.pppppppppp.', '.pwwbbbbwwp.', '.pwbcccbbwp.',
        '.pwbcccbbwp.', '.pwwbbbbwwp.', '.pppppppppp.', '.ppwwppwwpp.',
        '.pppppppppp.', '............', '............', '............'
      ]
    },
    {
      id: 'lavalamp', name: '용암 램프', type: 'item', rarity: 'epic', effect: '빛 +2',
      colors: { r: '#E4694A', o: '#F97316', y: '#FBBF24', d: '#7A2B1A' },
      art: [
        '............', '....dddd....', '...dyyyyd...', '..drrrrrrd..',
        '..droooorrd.', '..droooorrd.', '..drroorrd..', '...drrrrd...',
        '....dddd....', '............', '............', '............'
      ]
    }
  ];

  function cardById(id) {
    for (var i = 0; i < CARDS.length; i++) if (CARDS[i].id === id) return CARDS[i];
    return null;
  }
  function cardArtSVG(card) {
    if (!card) return '';
    var rows = card.art || [], rects = '';
    for (var y = 0; y < rows.length; y++) {
      var row = rows[y];
      for (var x = 0; x < row.length; x++) {
        var ch = row[x];
        if (ch === '.' || !card.colors[ch]) continue;
        rects += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + card.colors[ch] + '"/>';
      }
    }
    return '<svg viewBox="0 0 ' + (rows[0] ? rows[0].length : 12) + ' ' + rows.length + '" shape-rendering="crispEdges" role="img" aria-label="' + esc(card.name) + '">' + rects + '</svg>';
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
   * 14. 미션 화면(퀴스트 · 스티커 · 상점 · 도록)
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

  function stickerBoardHTML() {
    var size = state.boardSize === 20 ? 20 : 10;
    var earned = state.stars.earned || 0;
    var filled = earned % size;
    if (earned > 0 && filled === 0) filled = size;
    var cells = '';
    for (var i = 0; i < size; i++) {
      cells += '<div class="stamp' + (i < filled ? ' is-on' : '') + '">' + (i < filled ? '★' : '') + '</div>';
    }
    var left = filled >= size ? 0 : size - filled;
    return '<div class="card star-card"><div class="star-top"><div><div class="star-big">' +
      '<span class="star-icon">★</span><span class="num">' + starBalance() + '</span><span class="unit">개</span></div>' +
      '<p class="star-caption">쓸 수 있는 별 · 지금까지 모은 별 ' + (state.stars.earned || 0) + '개</p></div>' +
      '<div class="star-next">보상 상점에서<br>별을 쓸 수 있어요</div></div>' +
      '<div class="sticker-board size-' + size + '">' + cells + '</div>' +
      '<div class="board-foot"><span>칭찬스티커 판 (' + size + '칸)</span>' +
      '<span class="' + (left === 0 ? 'board-full' : '') + '">' + (left === 0 ? '판 하나 완성! 🎉' : left + '개 더 모으면 한 판 완성!') + '</span></div>' +
      (function () {
        var nr = nextRewardInfo();
        if (!nr) return '<div class="next-reward"><span class="lbl">🎁 모든 보상을 받을 수 있어요!</span></div>';
        return '<div class="next-reward"><div class="next-top"><span class="lbl">🎁 다음 보상 · ' + esc(nr.title) + '</span>' +
          '<span class="num">' + nr.left + '개 남음</span></div>' +
          '<div class="gauge-track" style="height:12px"><div class="gauge-fill is-gold" style="width:' + nr.pct + '%"></div></div></div>';
      })() + '</div>';
  }

  function missionListHTML() {
    var key = todayKey();
    var log = dayLog(key, false);
    var list = missionsToday(key);
    var done = list.filter(function (m) { return log.ms[m.id]; }).length;
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">⭐</span>오늘의 퀘스트</h2>' +
      '<span class="card-sub">' + done + ' / ' + list.length + '</span></div>' +
      (list.length ? list.map(function (m) {
        var on = !!log.ms[m.id];
        return '<button class="check-row' + (on ? ' is-done' : '') + '" data-act="ms" data-id="' + esc(m.id) + '">' +
          '<span class="check-box">' + ICON.check + '</span>' +
          '<span class="check-text"><span class="check-title">' + esc(m.title) + '</span>' +
          '<span class="check-sub">' + (on ? '완료! 별 +1 받았어요' : '탭하면 별 +1') + '</span></span>' +
          '<span class="hw-star">' + (on ? '완료' : '별 +1') + '</span></button>';
      }).join('') : '<p class="empty">오늘의 퀘스트가 없어요. 엄마 모드에서 추가할 수 있어요.</p>') +
      '<p class="hint" style="margin-top:6px">퀘스트는 엄마가 자유롭게 고칠 수 있어요.</p></div>';
  }

  function rewardShopHTML() {
    var bal = starBalance();
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎁</span>보상 상점</h2>' +
      '<span class="card-sub">★ ' + bal + '개</span></div>' +
      (state.rewards.length ? state.rewards.map(function (r) {
        var ok = bal >= r.cost;
        return '<div class="reward-row' + (ok ? '' : ' is-locked') + '">' +
          '<div><div class="reward-name">' + esc(r.title) + '</div><div class="reward-cost">★ ' + r.cost + '개 필요</div></div>' +
          '<button class="btn btn-sm ' + (ok ? 'btn-primary' : 'btn-ghost') + '" data-act="reward" data-id="' + esc(r.id) + '">' + (ok ? '받을래요' : '별 더 모아요') + '</button></div>';
      }).join('') : '<p class="empty">보상이 없어요. 엄마 모드에서 추가해요.</p>') + '</div>';
  }

  function cardDexHTML() {
    var owned = collectedCount();
    var bal = starBalance();
    var cost = state.cardCost;
    var can = bal >= cost;
    return '<div class="card"><div class="dex-head"><h2 class="card-title"><span class="emo">🎴</span>내 픽셀 카드 도록</h2>' +
      '<span class="dex-progress">수집 ' + owned + ' / ' + CARDS.length + '장</span></div>' +
      '<div class="gauge-track"><div class="gauge-fill" style="width:' + Math.round(owned / CARDS.length * 100) + '%"></div></div>' +
      '<div class="cards-grid">' + CARDS.map(function (c) {
        var n = ownedCount(c.id);
        return '<div class="pcard rarity-' + c.rarity + (n ? '' : ' is-locked') + '">' +
          '<span class="pcard-rarity">' + RARITY[c.rarity].label + '</span>' +
          (n > 1 ? '<span class="pcard-count">×' + n + '</span>' : '') +
          '<div class="pcard-art">' + cardArtSVG(c) + '</div>' +
          '<p class="pcard-name">' + esc(n ? c.name : '???') + '</p>' +
          '<div class="pcard-tag">' + (c.type === 'mob' ? '몹' : '아이템') + '</div>' +
          '<div class="pcard-stats">' + esc(n ? cardStatLine(c) : '???') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="draw-area"><button class="btn btn-gold btn-lg' + (can ? '' : ' is-locked') + '" data-act="draw">' +
        '★ ' + cost + '개로 카드 1장 뽑기</button>' +
        '<p class="draw-note">' + (can ? '별 ' + bal + '개 있어요!' : '별이 ' + (cost - bal) + '개 더 필요해요') + ' · 중복 카드는 ×2로 쌓여요</p></div></div>';
  }

  function viewMission() {
    return stickerBoardHTML() + missionListHTML() + rewardShopHTML() + cardDexHTML();
  }

  /* ─────────────────────────────────────────────
   * 15. 퀘스트 · 카드 뽑기 · 보상
   * ───────────────────────────────────────────── */
  function toggleMission(id) {
    var key = todayKey();
    var log = dayLog(key, true);
    if (log.ms[id]) {
      delete log.ms[id];
      state.stars.earned = Math.max(0, (state.stars.earned || 0) - 1);
      log.stars = Math.max(0, (log.stars || 0) - 1);
      save(); render();
      return;
    }
    log.ms[id] = true;
    addStars(1);
    save(); render();
    confetti(window.innerWidth / 2, window.innerHeight * 0.35, 12);
    toast('퀘스트 완료! 별 +1 ⭐');
  }

  function pickRarity() {
    var total = 0, k;
    for (k in RARITY) total += RARITY[k].weight;
    var r = Math.random() * total;
    for (k in RARITY) {
      r -= RARITY[k].weight;
      if (r <= 0) return k;
    }
    return 'normal';
  }

  function drawCard() {
    var cost = state.cardCost;
    if (starBalance() < cost) {
      toast('별이 ' + (cost - starBalance()) + '개 더 필요해요');
      return;
    }
    state.stars.spent = (state.stars.spent || 0) + cost;
    var pool = CARDS.filter(function (c) { return c.rarity === pickRarity(); });
    var card = pool[Math.floor(Math.random() * pool.length)] || CARDS[0];
    state.cards.owned[card.id] = ownedCount(card.id) + 1;
    state.cards.draws = (state.cards.draws || 0) + 1;
    save(); render();
    showDrawResult(card);
    if (card.rarity === 'epic' || card.rarity === 'legendary') {
      confetti(window.innerWidth / 2, window.innerHeight * 0.36, 30);
    }
  }

  function showDrawResult(card) {
    var n = ownedCount(card.id);
    openSheet('<div class="draw-stage"><div class="draw-card rarity-' + card.rarity + '">' +
      '<div class="pcard-art">' + cardArtSVG(card) + '</div>' +
      '<p class="pcard-name" style="font-size:16px;text-align:center;margin:8px 0 2px">' + esc(card.name) + '</p>' +
      '<div class="pcard-tag" style="text-align:center">' + RARITY[card.rarity].label + ' · ' + (card.type === 'mob' ? '몹' : '아이템') + '</div>' +
      '<div class="pcard-stats" style="text-align:center">' + esc(cardStatLine(card)) + '</div></div></div>' +
      '<p class="draw-title">' + esc(card.name) + ' 획득! ' + (n > 1 ? '(×' + n + ')' : '') + '</p>' +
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
    state.stars.spent = (state.stars.spent || 0) + r.cost;
    state.shopHistory.unshift({ id: uid('shop'), rewardId: r.id, title: r.title, cost: r.cost, date: todayKey(), at: new Date().toISOString() });
    if (state.shopHistory.length > 40) state.shopHistory = state.shopHistory.slice(0, 40);
    save(); render(); closeSheet();
    confetti(window.innerWidth / 2, window.innerHeight * 0.38, 24);
    toast('보상을 받았어요! 엄마한테 보여 주세요 🎁', true);
  }

  /* ─────────────────────────────────────────────
   * 16. 가족 아이디어함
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
   * 17. 엄마 모드 (PIN)
   * ───────────────────────────────────────────── */
  var pinBuffer = '';

  function openPinSheet() {
    pinBuffer = '';
    openSheet(sheetHead('엄마 모드', '4자리 숫자를 눌러 주세요') +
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
          ui.momUnlocked = true;
          ui.view = 'mom';
          closeSheet();
          render();
          toast('엄마 모드 열었어요');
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
   * 18. 엄마 모드 화면
   * ───────────────────────────────────────────── */
  function memosCardHTML() {
    var all = state.memos || [];
    var open = all.filter(function (m) { return m.status !== 'done'; });
    var done = all.filter(function (m) { return m.status === 'done'; }).slice(0, 5);
    if (!all.length) return '';
    return '<div class="memo-card"><h3><span>✏️ 지훈이 메모</span><span class="badge badge-rest">미확인 ' + open.length + '건</span></h3>' +
      (open.length ? open.map(function (m) {
        return '<div class="memo-item"><div class="txt">' + esc(m.text) +
          '<small>' + esc((m.createdAt || '').slice(5, 16).replace('T', ' ')) + '</small></div>' +
          '<button class="btn btn-sm btn-primary" data-act="memo-done" data-id="' + esc(m.id) + '">확인했어요</button></div>';
      }).join('') : '<p class="hint">새 메모가 없어요.</p>') +
      (done.length ? '<div style="margin-top:6px">' + done.map(function (m) {
        return '<div class="memo-item" style="opacity:.6"><div class="txt" style="text-decoration:line-through">' + esc(m.text) + '</div>' +
          '<button class="btn btn-sm btn-ghost" data-act="memo-del" data-id="' + esc(m.id) + '">지우기</button></div>';
      }).join('') + '</div>' : '') + '</div>';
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
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">⭐</span>오늘의 퀘스트 관리</h2></div>' +
      hwRowsHTML('ms', state.missions) +
      '<div class="field"><label>새 퀘스트 추가</label><div style="display:flex;gap:8px"><input class="input" id="newMs" placeholder="예: 신발 정리하기" maxlength="40"><button class="btn btn-primary btn-sm" data-act="add-ms">추가</button></div></div></div>';
  }

  function momPlanTab() {
    var reopen = state.calendar.reopen ? kurz(state.calendar.reopen) : '';
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">📅</span>주간 일정</h2></div>' +
      scheduleRowsHTML() +
      '<p class="hint">시작 시간과 요일만 고치면 오늘 일정·주간 시간표에 바로 반영돼요. 수영은 휴원 기간으로 등록되어 있어요.</p></div>' +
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
    return '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎁</span>보상 상점 관리</h2>' +
      '<span class="card-sub">현재 ★ ' + starBalance() + '개</span></div>' +
      (state.rewards || []).map(function (r) {
        return '<div class="row-edit"><div class="top">' +
          '<input class="input" value="' + esc(r.title) + '" data-edit="reward" data-id="' + esc(r.id) + '" data-field="title" aria-label="보상 이름">' +
          '<input class="input" type="number" min="1" value="' + r.cost + '" data-edit="reward" data-id="' + esc(r.id) + '" data-field="cost" aria-label="필요 별" style="width:80px;flex:0 0 80px">' +
          '<button class="btn btn-sm btn-danger" data-act="del" data-kind="reward" data-id="' + esc(r.id) + '">삭제</button></div></div>';
      }).join('') +
      '<div style="display:flex;gap:8px"><input class="input" id="newReward" placeholder="새 보상 이름"><input class="input" type="number" id="newRewardCost" value="10" min="1" style="width:86px;flex:0 0 86px"><button class="btn btn-primary btn-sm" data-act="add-reward">추가</button></div></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🎴</span>별 · 카드 설정</h2></div>' +
      '<div class="field"><label>카드 1장 뽑기 비용(별)</label><input class="input" type="number" min="1" max="99" value="' + state.cardCost + '" data-edit="settings" data-field="cardCost"></div>' +
      '<div class="field"><label>칭찬스티커 판 칸수</label><select class="input" data-edit="settings" data-field="boardSize">' +
        '<option value="10"' + (state.boardSize === 10 ? ' selected' : '') + '>10칸</option>' +
        '<option value="20"' + (state.boardSize === 20 ? ' selected' : '') + '>20칸</option></select></div>' +
      '<div class="field"><label>엄마 모드 PIN 변경 (숫자 4자리)</label><div style="display:flex;gap:8px">' +
        '<input class="input" id="pinNew" inputmode="numeric" maxlength="4" placeholder="새 PIN">' +
        '<input class="input" id="pinNew2" inputmode="numeric" maxlength="4" placeholder="한 번 더">' +
        '<button class="btn btn-primary btn-sm" data-act="pin-change">변경</button></div>' +
        '<p class="hint">기본 PIN은 0000 이에요. 아이가 모르는 번호로 바꿔 두세요.</p></div></div>' +
      '<div class="card"><div class="card-head"><h2 class="card-title"><span class="emo">🧾</span>받은 보상 기록</h2></div>' +
      ((state.shopHistory || []).length ? state.shopHistory.map(function (h) {
        return '<div class="special-row"><div class="d">' + esc(kurz(h.date)) + '</div><div class="t">' + esc(h.title) + '</div><div><span class="badge badge-soft">★ ' + h.cost + '</span></div></div>';
      }).join('') : '<p class="empty">아직 받은 보상이 없어요.</p>') + '</div>';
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
      memosCardHTML() +
      '<div class="mom-tabs">' + tabs.map(function (t) {
        return '<button class="mom-tab' + (ui.momTab === t.id ? ' is-active' : '') + '" data-act="mom-tab" data-tab="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') + '</div>' +
      body + ideasManageHTML() +
      '<button class="btn btn-ghost btn-block" data-act="lock-mom">엄마 모드 닫기</button>' +
      '</div>';
  }

  /* ─────────────────────────────────────────────
   * 19. 엄마 편집 동작
   * ───────────────────────────────────────────── */
  function findItem(kind, id) {
    var arr = kind === 'hw' ? state.homeworks : kind === 'ms' ? state.missions : kind === 'schedule' ? state.schedule :
      kind === 'prep' ? state.preps : kind === 'reward' ? state.rewards : kind === 'special' ? state.specials : null;
    if (!arr) return null;
    for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === String(id)) return arr[i];
    return null;
  }

  function applyEdit(kind, id, field, value) {
    if (kind === 'settings') {
      if (field === 'cardCost') state.cardCost = Math.max(1, Math.min(99, parseInt(value, 10) || 3));
      if (field === 'boardSize') state.boardSize = (String(value) === '20' ? 20 : 10);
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

  function deleteItem(kind, id, ev) {
    var map = { hw: 'homeworks', ms: 'missions', schedule: 'schedule', prep: 'preps', reward: 'rewards', special: 'specials' };
    var arrName = map[kind];
    if (!arrName) return;
    if (!window.confirm('정말 지울까요?')) return;
    state[arrName] = state[arrName].filter(function (x) { return String(x.id) !== String(id); });
    save(); render();
    toast('지웠어요');
  }

  function addItem(kind) {
    var inputId = kind === 'hw' ? 'newHw' : kind === 'ms' ? 'newMs' : kind === 'reward' ? 'newReward' : kind === 'prep' ? 'newPrep' : '';
    var input = inputId ? document.getElementById(inputId) : null;
    var title = input ? input.value.trim() : '';
    if (!title) { toast('이름을 적어 주세요'); if (input) input.focus(); return; }
    if (kind === 'hw') state.homeworks.push({ id: uid('hw'), title: title, days: ALL_DAYS.slice(), once: false, date: '' });
    if (kind === 'ms') state.missions.push({ id: uid('ms'), title: title, days: ALL_DAYS.slice(), once: false, date: '' });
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

  /* ─────────────────────────────────────────────
   * 20. 백업 · 복원 · 초기화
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
    state = mergeState(makeDefaults(), parsed);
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
   * 21. 동기화 상태 표시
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
   * 22. 이벤트 · 시작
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
        ui.view = el.getAttribute('data-tab');
        ui.doneOpen = false;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'close-sheet': closeSheet(); break;
      case 'hw':
      case 'hw-undo': toggleHomework(id, el); break;
      case 'prep': togglePrep(id); break;
      case 'ms': toggleMission(id); break;
      case 'toggle-done': ui.doneOpen = !ui.doneOpen; render(); break;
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
      case 'draw': drawCard(); break;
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
      if (e.key === 'Escape') closeSheet();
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
      if (ui.view === 'schedule' && !document.querySelector('.sheet.is-open')) render();
    }, 60000);

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { render(); if (window.JiSync) window.JiSync.kick(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /*__MOM__*/

  /*__INIT__*/
})();
