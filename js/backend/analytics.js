/* Analytics v2: the full event taxonomy from the product spec.
   - Reuses the existing stats lifecycle (opened/started/ended) so every game
     path — start, rematch, results, leave, page close — is covered once.
   - Distinguishes active play time from paused/hidden time and records the real
     number of humans around the one phone (participants), not browser sessions.
   - Queues offline (aataa.evq / aataa.gsq) and never blocks gameplay.
   - Network flushing only happens in the real top-level app; the smoke iframe
     records events for assertions but never phones home. */
(function () {
  'use strict';
  var A = window.AATAA;
  if (!A) return;
  var LIVE = window.self === window.top;
  var EVQ = 'aataa.evq', GSQ = 'aataa.gsq', MAXQ = 300;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  }
  function readQ(k) { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } }
  function writeQ(k, q) { try { localStorage.setItem(k, JSON.stringify(q.slice(-MAXQ))); } catch (e) {} }

  var visitor = (function () {
    var v = null; try { v = localStorage.getItem('aataa.vid'); } catch (e) {}
    if (!v) { v = uuid(); try { localStorage.setItem('aataa.vid', v); } catch (e) {} }
    return v;
  })();
  var session = (function () {
    var s = null; try { s = sessionStorage.getItem('aataa.sid'); } catch (e) {}
    if (!s) { s = uuid(); try { sessionStorage.setItem('aataa.sid', s); } catch (e) {} }
    return s;
  })();
  function device() {
    var w = Math.min(window.innerWidth || 0, screen.width || 0);
    if (/Mobi|Android/i.test(navigator.userAgent) || w < 768) return 'mobile';
    if (/Tablet|iPad/i.test(navigator.userAgent) || w < 1100) return 'tablet';
    return 'desktop';
  }
  var DEV = device();
  function uid() { return A.auth && A.auth.user ? A.auth.user.id : null; }
  function lang() { try { return A.lang(); } catch (e) { return 'en'; } }
  function players() { try { return A.S && A.S.players ? A.S.players.length : null; } catch (e) { return null; } }

  /* ---------------- event queue ---------------- */
  function track(type, props) {
    var row = {
      dedupe_key: uuid(), event: type,
      user_id: uid(), anon_id: visitor, session_id: session,
      lang: lang(), device: DEV, occurred_at: new Date().toISOString(),
      meta: {}
    };
    props = props || {};
    ['game_id', 'participants', 'duration_ms', 'active_ms', 'paused_ms', 'completion'].forEach(function (k) {
      if (props[k] !== undefined && props[k] !== null) row[k] = props[k];
    });
    if (props.meta) row.meta = props.meta;
    var q = readQ(EVQ); q.push(row); writeQ(EVQ, q);
    scheduleFlush();
    return row;
  }

  /* ---------------- game session timing ---------------- */
  var active = null, lastEnd = { game: null, at: 0 };
  function startSession(gameId) {
    if (active) endSession(false, 'restarted');
    active = { playId: uuid(), game: gameId, startedAt: Date.now(), activeMs: 0, pausedMs: 0, lastN: players() };
    var n = players();
    track('game_started', { game_id: gameId, participants: n });
    if (n && n >= 2) track('multiplayer_session_started', { game_id: gameId, participants: n });
  }
  function endSession(completed, completion) {
    if (!active) return;
    var s = active; active = null;
    var total = Date.now() - s.startedAt;
    var status = completion || (completed ? 'completed' : 'abandoned');
    var n = players() || s.lastN;
    var common = {
      game_id: s.game, participants: n,
      duration_ms: Math.min(total, 86400000), active_ms: Math.min(s.activeMs, 86400000), paused_ms: Math.min(s.pausedMs, 86400000),
      completion: status === 'completed' ? 'completed' : (status === 'restarted' ? 'restarted' : 'abandoned')
    };
    track(completed ? 'game_completed' : 'game_abandoned', common);
    if (n && n >= 2) track('multiplayer_session_completed', common);
    var sq = readQ(GSQ);
    sq.push({
      dedupe_key: s.playId, user_id: uid(), anon_id: visitor, session_id: session, game_id: s.game,
      started_at: new Date(s.startedAt).toISOString(), ended_at: new Date().toISOString(),
      duration_ms: common.duration_ms, active_ms: common.active_ms, paused_ms: common.paused_ms,
      participants: n, lang: lang(), device: DEV, status: status === 'restarted' ? 'abandoned' : status, meta: {}
    });
    writeQ(GSQ, sq);
    lastEnd = { game: s.game, at: Date.now() };
    scheduleFlush();
  }

  setInterval(function () {
    if (!active) return;
    var hidden = document.visibilityState === 'hidden';
    if (hidden || A.paused) active.pausedMs += 1000; else active.activeMs += 1000;
    var n = players();
    if (n && active.lastN && n > active.lastN) track('player_joined', { game_id: active.game, participants: n });
    else if (n && active.lastN && n < active.lastN) track('player_left', { game_id: active.game, participants: n });
    if (n) active.lastN = n;
  }, 1000);

  /* ---------------- wrap the existing lifecycle (single source) ---------------- */
  function wrap(obj, name, fn) {
    if (!obj || typeof obj[name] !== 'function' || obj[name].__aataaV2) return;
    var orig = obj[name];
    var wrapped = function () { var r = orig.apply(this, arguments); try { fn.apply(this, arguments); } catch (e) {} return r; };
    wrapped.__aataaV2 = true;
    obj[name] = wrapped;
  }
  if (A.stats) {
    wrap(A.stats, 'opened', function (g) { track('game_opened', { game_id: g }); });
    wrap(A.stats, 'started', function (g) {
      // a quick restart of the same game from the result screen is a restart, not a fresh start
      if (lastEnd.game === g && Date.now() - lastEnd.at < 20000) {
        track('game_restarted', { game_id: g });
        active = { playId: uuid(), game: g, startedAt: Date.now(), activeMs: 0, pausedMs: 0, lastN: players() };
      } else startSession(g);
    });
    wrap(A.stats, 'ended', function (completed) { endSession(!!completed); });
  }
  wrap(A, 'setPaused', function (on) {
    if (!active) return;
    track(on ? 'game_paused' : 'game_resumed', { game_id: active.game });
  });
  wrap(A, 'showInvite', function () { track('invitation_created', { meta: { via: 'qr_screen' } }); });
  wrap(A, 'invite', function () { track('invitation_shared', { meta: { via: 'share_sheet' } }); });

  // page views: one event per distinct screen title/mode (game sub-screens share a title)
  var lastView = '';
  wrap(A, 'render', function (html, handlers, opts) {
    setTimeout(function () {
      try {
        var t = (A.$('#title') && A.$('#title').textContent || '').trim();
        var mode = document.body.dataset.mode || '';
        var key = mode + '|' + t;
        if (key && key !== lastView) { lastView = key; track('page_viewed', { meta: { title: t, mode: mode } }); }
      } catch (e) {}
    }, 0);
  });

  // language changes
  if (typeof A.setLang === 'function') {
    var origLang = A.setLang;
    if (!origLang.__aataaV2) {
      var wl = function (l) { var r = origLang.apply(this, arguments); try { track('language_changed', { meta: { lang: l } }); } catch (e) {} return r; };
      wl.__aataaV2 = true; A.setLang = wl;
    }
  }

  // session start + end
  track('website_opened', { meta: { referrer: (document.referrer || '').slice(0, 120) } });
  track('website_session_started');
  window.addEventListener('pagehide', function () {
    track('website_session_ended', { duration_ms: Math.min(Date.now() - (window.__AATAA_BOOT__ || Date.now()), 86400000) });
    if (active) endSession(false, 'abandoned');
    flush(true);
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(true); });

  /* ---------------- transport ---------------- */
  var flushTimer = null, flushing = false;
  function scheduleFlush() {
    if (!LIVE) return;
    clearTimeout(flushTimer); flushTimer = setTimeout(function () { flush(false); }, 1500);
  }
  function postRows(table, rows, conflict) {
    if (!A.sb) return Promise.reject(new Error('no client'));
    if (conflict) return A.sb.upsertOn(table, rows, conflict);
    return A.sb.insert(table, rows, 'return=minimal');
  }
  function flush(immediate) {
    if (!LIVE && !immediate) return Promise.resolve();
    if (flushing) return Promise.resolve();
    var ev = readQ(EVQ), gs = readQ(GSQ);
    if (!ev.length && !gs.length) return Promise.resolve();
    flushing = true;
    var jobs = [];
    if (ev.length) {
      var batch = ev.slice(0, 25), evKeys = batch.map(function (r) { return r.dedupe_key; });
      jobs.push(postRows('analytics_events', batch).then(function () {
        writeQ(EVQ, readQ(EVQ).filter(function (r) { return evKeys.indexOf(r.dedupe_key) < 0; }));
      }).catch(function () { return flushSequential(EVQ, 'analytics_events', null); }));
    }
    if (gs.length) {
      var sbatch = gs.slice(0, 25), gsKeys = sbatch.map(function (r) { return r.dedupe_key; });
      jobs.push(postRows('game_sessions', sbatch, 'dedupe_key').then(function () {
        writeQ(GSQ, readQ(GSQ).filter(function (r) { return gsKeys.indexOf(r.dedupe_key) < 0; }));
      }).catch(function () { return flushSequential(GSQ, 'game_sessions', 'dedupe_key'); }));
    }
    return Promise.all(jobs).catch(function () {}).then(function () { flushing = false; if (readQ(EVQ).length || readQ(GSQ).length) scheduleFlush(); });
  }
  // a bad row must not block the whole queue: send one by one, drop rejected/duplicate rows
  function flushSequential(qKey, table, conflict) {
    var q = readQ(qKey), row = q[0];
    if (!row) return Promise.resolve();
    return postRows(table, conflict ? [row] : row, conflict).then(function () {
      var rest = readQ(qKey).slice(1); writeQ(qKey, rest);
      return flushSequential(qKey, table, conflict);
    }).catch(function (e) {
      if (e && (e.status === 400 || e.status === 409)) { var rest = readQ(qKey).slice(1); writeQ(qKey, rest); return flushSequential(qKey, table, conflict); }
    });
  }
  window.addEventListener('online', function () { flush(false); });
  if (LIVE) setTimeout(function () { flush(false); }, 2500);

  A.analytics = {
    track: track, flush: flush,
    _queue: function () { return readQ(EVQ); },
    _sessions: function () { return readQ(GSQ); },
    _reset: function () { writeQ(EVQ, []); writeQ(GSQ, []); active = null; },
    _active: function () { return !!active; }
  };
})();
