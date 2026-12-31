/* Personal gaming dashboard for signed-in players.
   Server numbers come from the caller's OWN game_sessions rows (RLS); on-device
   crew/streak stats supplement them. Read-only and safe offline. */
(function () {
  'use strict';
  var A = window.AATAA;
  if (!A) return;

  function gameMeta(id) {
    var g = (A.games || []).filter(function (x) { return x.id === id; })[0];
    return g || { name: id || 'Game', emoji: '🎲' };
  }
  function fmtMinutes(ms) {
    var m = Math.round((ms || 0) / 60000);
    if (m < 60) return m + ' min';
    return Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
  }
  function dayKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // Presentation copy mirrors the achievement rows seeded in migration 002.
  var ACH = [
    { code: 'first_game', icon: '🎮', name: 'First Game', desc: 'Play your first game on AATAA.' },
    { code: 'party_starter', icon: '🎉', name: 'Party Starter', desc: 'Complete five games with the crew.' },
    { code: 'explorer', icon: '🧭', name: 'Explorer', desc: 'Try five different games.' },
    { code: 'regular', icon: '📅', name: 'Regular', desc: 'Play on multiple days.' },
    { code: 'marathon', icon: '⏱️', name: 'Marathon', desc: 'Reach 60 cumulative minutes.' },
    { code: 'social_star', icon: '🌟', name: 'Social Star', desc: 'Play several group sessions.' }
  ];

  A.showDashboard = function () {
    var uid = A.auth && A.auth.user && A.auth.user.id;
    A.render(
      '<div class="dashwrap">' +
        '<div class="dashhead"><p class="eyebrow">Your dashboard</p><h1>Your <span class="grad">game night</span> in numbers</h1>' +
        '<p class="mute">Only you can see this. It combines this phone’s stats with games played while signed in.</p></div>' +
        '<div class="dashcards" id="dashcards"><div class="card dashloading">Loading your stats…</div></div>' +
        '<div class="card dashblock"><p class="label">Achievements</p><div class="achgrid" id="dashach"></div></div>' +
        '<div class="card dashblock"><p class="label">Last 14 days</p><div class="dashbars" id="dashbars"></div></div>' +
        '<div class="card dashblock"><p class="label">Most played</p><div id="dashgames"></div></div>' +
        '<div class="card dashblock"><p class="label">Recent activity</p><div id="dashrecent"></div></div>' +
      '</div>',
      {},
      { back: function () { A.showAccount(); }, title: 'Dashboard', mode: 'app' }
    );

    var local = { plays: 0, streak: 0 };
    try { var st = A.getStats ? A.getStats() : null; if (st) local.plays = st.plays || 0; local.streak = A.streak ? A.streak() : 0; } catch (e) {}

    function renderRows(rows) {
      rows = rows || [];
      var completed = rows.filter(function (r) { return r.status === 'completed'; });
      var activeMs = completed.reduce(function (t, r) { return t + (r.active_ms || r.duration_ms || 0); }, 0);
      var byGame = {};
      rows.forEach(function (r) { byGame[r.game_id] = (byGame[r.game_id] || 0) + 1; });
      var favId = Object.keys(byGame).sort(function (a, b) { return byGame[b] - byGame[a]; })[0];
      var distinct = Object.keys(byGame).length;

      var cards = [
        { e: '🎮', n: completed.length || local.plays, l: 'Games completed' },
        { e: '⏱️', n: fmtMinutes(activeMs), l: 'Time playing' },
        { e: '🧭', n: distinct, l: 'Different games' },
        { e: '🏆', n: favId ? gameMeta(favId).emoji + ' ' + gameMeta(favId).name : '—', l: 'Favourite game' },
        { e: '🔥', n: local.streak + '-day', l: 'Streak on this phone' }
      ];
      A.$('#dashcards').innerHTML = cards.map(function (c) {
        return '<div class="card dashcard"><span class="dc-e">' + c.e + '</span><b>' + A.esc(String(c.n)) + '</b><small>' + A.esc(c.l) + '</small></div>';
      }).join('');

      // 14-day activity (server days + local play days merged)
      var days = [], counts = {}, max = 1;
      for (var i = 13; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var k = dayKey(d); days.push(k); counts[k] = 0; }
      rows.forEach(function (r) { var k = dayKey(new Date(r.started_at)); if (counts[k] !== undefined) counts[k]++; });
      try { (A.getStats().days || []).forEach(function (ds) { if (counts[ds] !== undefined) counts[ds] += 1; }); } catch (e) {}
      days.forEach(function (k) { max = Math.max(max, counts[k]); });
      A.$('#dashbars').innerHTML = days.map(function (k) {
        var h = Math.round(8 + 64 * counts[k] / max);
        return '<div class="dbar" title="' + k + ': ' + counts[k] + '"><i style="height:' + h + 'px"></i><small>' + k.slice(8) + '</small></div>';
      }).join('');

      var ranked = Object.keys(byGame).map(function (id) { return { id: id, n: byGame[id] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
      A.$('#dashgames').innerHTML = ranked.length ? ranked.map(function (x) {
        var g = gameMeta(x.id);
        return '<div class="dashrow"><span class="gem sm">' + g.emoji + '</span><b>' + A.esc(g.name) + '</b><span class="dashn">' + x.n + '×</span></div>';
      }).join('') : '<p class="mute small">Play a game while signed in and it shows up here.</p>';

      A.$('#dashrecent').innerHTML = rows.length ? rows.slice(0, 8).map(function (r) {
        var g = gameMeta(r.game_id), when = new Date(r.started_at);
        return '<div class="dashrow"><span class="gem sm">' + g.emoji + '</span><div class="dashgrow"><b>' + A.esc(g.name) + '</b>' +
          '<small>' + (r.status === 'completed' ? 'Completed' : 'Abandoned') + ' · ' + (r.participants || '?') + ' players · ' + fmtMinutes(r.active_ms || r.duration_ms) + '</small></div>' +
          '<span class="dashwhen">' + when.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '</span></div>';
      }).join('') : '<p class="mute small">No signed-in games yet. Your next AATAA night starts the story.</p>';
    }

    function renderAch(earned) {
      earned = earned || {};
      var el = A.$('#dashach');
      if (!el) return;
      el.innerHTML = ACH.map(function (a) {
        var on = !!earned[a.code];
        return '<div class="ach' + (on ? ' on' : '') + '" title="' + A.esc(a.desc) + '">' +
          '<span class="ach-i">' + (on ? a.icon : '🔒') + '</span><b>' + A.esc(a.name) + '</b><small>' + A.esc(a.desc) + '</small></div>';
      }).join('');
    }
    renderAch({});

    if (!uid || !A.sb) { renderRows([]); return; }
    A.sb.select('game_sessions', {
      user_id: 'eq.' + uid, select: 'game_id,status,active_ms,duration_ms,participants,started_at',
      order: 'started_at.desc', limit: 500
    }).then(renderRows).catch(function () { renderRows([]); });
    // server evaluates awards from real sessions; safe to call repeatedly
    A.sb.rpc('check_achievements').then(function (rows) {
      var earned = {}; (rows || []).forEach(function (r) { earned[r.code] = 1; }); renderAch(earned);
    }).catch(function () {});
  };
})();
