/* 지훈이 하루 보드 · supabase-sync.js
 * config.js에 Supabase 주소·key·가족 코드가 채워지면
 * board_state 테이블 한 행을 읽고 써서 엄마 폰과 지훈이 폰이 같은 보드를 봅니다.
 * 값이 비어 있으면 아무 일도 하지 않고 localStorage만 사용합니다.
 *
 * v39 (2026-12-29) · 임시 보안(RLS) 전환
 *  - 표(public.board_state) 직접 조회·수정은 DB에서 막고,
 *    가족 코드를 받는 RPC로만 1행을 읽고 씁니다.
 *      읽기: POST {URL}/rest/v1/rpc/board_get  {"p_code": 가족코드}
 *      쓰기: POST {URL}/rest/v1/rpc/board_put  {"p_code": 가족코드, "p_data": 보드 JSON 전체}
 *  - DB에 RPC 함수가 아직 없으면(패치 전, HTTP 404) 예전 직접 REST 방식으로 자동 대체합니다.
 *    → 이 파일을 먼저 올려도, SQL 패치를 나중에 실행해도 어느 순간에도 끊기지 않습니다.
 *
 * 키 종류 호환:
 *  - 신규 sb_publishable_... 키 → apikey 헤더만 사용 (Authorization 없이 동작)
 *  - 기존 eyJ... (anon JWT) 키 → apikey + Authorization: Bearer 둘 다 사용
 */
window.JiSync = (function () {
  'use strict';

  var cfg = window.JI_HOME_CONFIG || {};
  var URL_BASE = String(cfg.SUPABASE_URL || '').replace(/\/+$/, '');
  var KEY = String(cfg.SUPABASE_ANON_KEY || '').trim();
  var CFG_CODE = String(cfg.FAMILY_CODE || '').trim();
  var CODE_KEY = 'jihoon-board-family-code';
  var POLL_MS = Math.max(2500, parseInt(cfg.POLL_MS, 10) || 5000);
  var USING_PUBLISHABLE = /^sb_publishable_/.test(KEY);

  function storedCode() {
    try { return String(localStorage.getItem(CODE_KEY) || '').trim(); } catch (e) { return ''; }
  }
  var code = storedCode() || CFG_CODE;

  var st = { mode: 'local', state: 'connecting', lastSync: '', error: '' };
  var hooks = { getState: null, onRemote: null, onStatus: null };
  var timer = null;
  var pushTimer = null;
  var pushing = false;
  var dirty = false;
  var pendingRemote = null;
  var lastPushedAt = 0;

  function hasCloud() { return !!(URL_BASE && KEY && code); }
  function info() {
    return {
      mode: hasCloud() ? 'cloud' : 'local',
      state: hasCloud() ? st.state : 'local',
      lastSync: st.lastSync,
      error: st.error,
      familyCode: code
    };
  }
  function setState(s, err) {
    st.state = s;
    st.error = err ? String(err).slice(0, 120) : '';
    if (hooks.onStatus) { try { hooks.onStatus(info()); } catch (e) { /* ignore */ } }
  }
  function stamp() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }
  function headers(extra) {
    var h = { apikey: KEY, 'Content-Type': 'application/json' };
    if (!USING_PUBLISHABLE) h.Authorization = 'Bearer ' + KEY;
    if (extra) { Object.keys(extra).forEach(function (k) { h[k] = extra[k]; }); }
    return h;
  }
  function rpcUrl(fn) {
    return URL_BASE + '/rest/v1/rpc/' + fn;
  }
  function endpoint(query) {
    return URL_BASE + '/rest/v1/board_state' + (query || '');
  }
  function localState() {
    return hooks.getState ? hooks.getState() : null;
  }
  function canApplyNow() {
    var a = document.activeElement;
    if (!a) return true;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    if (a.isContentEditable) return false;
    return true;
  }

  function applyRemote(remote) {
    if (!remote || !hooks.onRemote) return;
    try {
      hooks.onRemote(remote);
      st.lastSync = stamp();
      setState('connected');
    } catch (e) {
      setState('error', e && e.message);
    }
  }

  function applyRows(rows) {
    setState('connected');
    st.lastSync = stamp();
    if (!rows || !rows.length) {
      // 아직 행이 없으면 지금 상태를 올립니다.
      pushNow();
      return;
    }
    var remote = rows[0].data;
    var local = localState();
    var remoteAt = (remote && remote.meta && remote.meta.updatedAt) || rows[0].updated_at || '';
    var localAt = (local && local.meta && local.meta.updatedAt) || '';
    if (remoteAt && remoteAt > localAt) {
      if (canApplyNow() && !dirty) applyRemote(remote);
      else pendingRemote = remote;
    } else if (localAt && localAt > remoteAt && !pushing) {
      pushNow();
    }
    if (pendingRemote && canApplyNow() && !dirty) {
      var r = pendingRemote;
      pendingRemote = null;
      applyRemote(r);
    }
  }

  /* 패치 전(예전) 방식: 표를 직접 GET */
  function pullLegacy() {
    return fetch(
      endpoint('?family_code=eq.' + encodeURIComponent(code) + '&select=family_code,data,updated_at'),
      { headers: headers(), cache: 'no-store' }
    ).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(applyRows);
  }

  function pull() {
    if (!hasCloud() || pushing) return Promise.resolve();
    return fetch(rpcUrl('board_get'), {
      method: 'POST',
      headers: headers(),
      cache: 'no-store',
      body: JSON.stringify({ p_code: code })
    }).then(function (res) {
      if (res.status === 404) return pullLegacy();   // RPC 함수가 아직 없음 → 예전 방식
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json().then(applyRows);
    }).catch(function (e) {
      setState(navigator.onLine === false ? 'offline' : 'error', e && e.message);
    });
  }

  /* 패치 전(예전) 방식: 표에 직접 upsert */
  function writeLegacy(state) {
    var body = JSON.stringify([{ family_code: code, data: state, updated_at: new Date().toISOString() }]);
    return fetch(endpoint('?on_conflict=family_code'), {
      method: 'POST',
      headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: body
    });
  }

  /* RPC 방식: board_put(p_code, p_data) */
  function writeRpc(state) {
    return fetch(rpcUrl('board_put'), {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ p_code: code, p_data: state })
    }).then(function (res) {
      if (res.status === 404) return writeLegacy(state);  // RPC 함수가 아직 없음 → 예전 방식
      return res;
    });
  }

  function pushNow() {
    if (!hasCloud()) return Promise.resolve();
    var state = localState();
    if (!state) return Promise.resolve();
    if (pushing) { dirty = true; return Promise.resolve(); }
    pushing = true;
    return writeRpc(state).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      dirty = false;
      lastPushedAt = Date.now();
      st.lastSync = stamp();
      setState('connected');
    }).catch(function (e) {
      dirty = true;
      setState(navigator.onLine === false ? 'offline' : 'error', e && e.message);
    }).then(function () {
      pushing = false;
      if (dirty) schedulePush(1200);
    });
  }

  function schedulePush(delay) {
    if (!hasCloud()) return;
    dirty = true;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushTimer = null; pushNow(); }, delay || 600);
  }

  function push() {
    if (!hasCloud()) return;
    schedulePush(600);
  }

  function startPolling() {
    if (!hasCloud() || timer) return;
    timer = setInterval(function () {
      if (document.hidden) return;
      if (Date.now() - lastPushedAt < 1500) return;
      pull();
    }, POLL_MS);
  }

  function init(opts) {
    hooks.getState = opts && opts.getState;
    hooks.onRemote = opts && opts.onRemote;
    hooks.onStatus = opts && opts.onStatus;
    if (!hasCloud()) {
      setState('local');
      return;
    }
    setState('connecting');
    window.addEventListener('online', function () { setState('connecting'); pull(); });
    window.addEventListener('offline', function () { setState('offline'); });
    window.addEventListener('focus', function () { pull(); });
    pull();
    startPolling();
  }

  function kick() {
    if (!hasCloud()) return;
    pull();
  }

  function setFamilyCode(next) {
    var c = String(next || '').trim();
    if (!c) return false;
    code = c;
    try { localStorage.setItem(CODE_KEY, c); } catch (e) { /* 저장 못 해도 이번 세션은 사용 */ }
    st.lastSync = '';
    st.state = 'connecting';
    setState('connecting');
    if (hasCloud()) { pull(); startPolling(); }
    return true;
  }

  function familyCode() { return code; }

  return {
    init: init,
    push: push,
    kick: kick,
    pull: pull,
    info: info,
    familyCode: familyCode,
    setFamilyCode: setFamilyCode,
    configured: hasCloud()
  };
})();
