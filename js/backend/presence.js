/* Live presence without a websocket: one heartbeat row per open tab, upserted
   every 25s. The admin view counts last_seen within 90s. The same visitor_id
   is shared by a person's tabs (so "visitors" != "sessions"), while each tab
   has its own session_id. Does nothing inside the automated smoke iframe. */
(function () {
  'use strict';
  var A = window.AATAA;
  if (!A || !A.sb || window.self !== window.top) return;

  var VID_KEY = 'aataa.vid', PS_KEY = 'aataa.psid';
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  }
  function getOrCreate(k, session) {
    try {
      var v = session ? sessionStorage.getItem(k) : localStorage.getItem(k);
      if (!v) { v = uuid(); session ? sessionStorage.setItem(k, v) : localStorage.setItem(k, v); }
      return v;
    } catch (e) { return uuid(); }
  }
  var visitorId = getOrCreate(VID_KEY, false);
  var sessionId = getOrCreate(PS_KEY, true);
  var startedAt = new Date().toISOString();
  var timer = null;

  function device() {
    var w = Math.min(window.innerWidth || 0, screen.width || 0);
    if (/Mobi|Android/i.test(navigator.userAgent) || w < 768) return 'mobile';
    if (/Tablet|iPad/i.test(navigator.userAgent) || w < 1100) return 'tablet';
    return 'desktop';
  }

  function snapshot() {
    var inGame = !!(A.cur && A.cur.id);
    var n = null;
    try { n = A.S && A.S.players ? A.S.players.length : null; } catch (e) {}
    return {
      session_id: sessionId,
      visitor_id: visitorId,
      user_id: A.auth && A.auth.user ? A.auth.user.id : null,
      kind: inGame ? 'game' : 'site',
      game_id: inGame ? A.cur.id : null,
      participants: inGame ? n : null,
      page: (location.pathname || '/').slice(0, 120),
      device: device(),
      started_at: startedAt,
      last_seen: new Date().toISOString()
    };
  }

  function beat() {
    return A.sb.upsertOn('presence_sessions', snapshot(), 'session_id').catch(function () { /* presence is best-effort */ });
  }

  function start() {
    if (timer) return;
    beat();
    timer = setInterval(beat, 25000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') beat(); });
    window.addEventListener('pagehide', function () {
      // best-effort final heartbeat; expiry cleans up if the browser cancels it
      try {
        var row = snapshot();
        fetch(A.sb.url + '/rest/v1/presence_sessions?on_conflict=session_id', {
          method: 'POST', keepalive: true,
          headers: { apikey: A.sb.key, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(row)
        }).catch(function () {});
      } catch (e) {}
    });
  }

  A.presence = { beat: beat, visitorId: visitorId, sessionId: sessionId };
  // wait for auth restore so the first heartbeat can carry the user id
  if (A.auth && A.auth.ready) A.auth.ready.then(start); else start();
})();
