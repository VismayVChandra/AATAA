/* Anonymous game counts. No visitor, session or user ids, no names, no prompts.
   Each row says: which game, what happened, how long it was played, which language.
   Does nothing until URL and KEY are filled in, and never blocks a game.
   The publishable (sb_publishable_…) key is designed to be public in frontend code;
   the secret / service_role key must NEVER be put here. */
(function () {
  'use strict';
  var A = window.AATAA;
  var cfg = A.statsConfig = {
    url: 'https://krcbopibdrsaaorbaghn.supabase.co',
    key: 'sb_publishable_XMQ_AJ1MuzWktlRpWWGpQA_ppfEtKOT'
  };
  var QKEY = 'aataa.statq', MAX = 200, cur = null, busy = false;

  // The app is also exercised inside an iframe by tests/smoke.html; don't double-count there.
  function on() { return !!(cfg.url && cfg.key) && window.self === window.top; }
  function read() { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (e) { return []; } }
  function write(q) { try { localStorage.setItem(QKEY, JSON.stringify(q.slice(-MAX))); } catch (e) {} }
  // random id per event (not per person), so a retried upload is not counted twice
  function uuid() {
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  }
  function drop(id) { write(read().filter(function (r) { return r.id !== id; })); }

  function flush() {
    if (busy || !on() || navigator.onLine === false) return;
    var row = read()[0]; if (!row) return;
    busy = true;
    fetch(cfg.url + '/rest/v1/game_events', {
      method: 'POST', keepalive: true,
      headers: { apikey: cfg.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row)
    }).then(function (r) {
      busy = false;
      // sent, already there (409), or rejected as invalid (400): don't retry. Anything else waits for later.
      if (r.ok || r.status === 409 || r.status === 400) { drop(row.id); flush(); }
    }).catch(function () { busy = false; });
  }

  function log(game, event, extra) {
    if (!on()) return;
    var row = { id: uuid(), game: game, event: event, lang: A.lang(), happened_at: new Date().toISOString(), seconds: null, completed: null };
    if (extra) { row.seconds = extra.seconds; row.completed = extra.completed; }
    var q = read(); q.push(row); write(q); flush();
  }

  // play time only counts while the page is visible and the game is not paused
  setInterval(function () { if (cur && !A.paused && document.visibilityState === 'visible') cur.seconds++; }, 1000);

  function end(completed) {
    if (!cur) return;
    var c = cur; cur = null;
    log(c.game, 'ended', { seconds: Math.min(c.seconds, 14400), completed: completed });
  }
  A.stats = {
    opened: function (game) { log(game, 'opened'); },
    started: function (game) { end(false); cur = { game: game, seconds: 0 }; log(game, 'started'); },
    ended: end,
    // tiny read-only surface for the smoke tests
    _queue: read, _active: function () { return !!cur; }, _flush: flush
  };
  window.addEventListener('online', flush);
  window.addEventListener('pagehide', function () { end(false); });
  window.addEventListener('load', flush);
})();
