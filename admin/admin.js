/* AATAA admin dashboard. All reads go through Supabase RLS as the signed-in
   admin; this file contains no secrets (publishable key lives in sb.js). */
(function () {
  'use strict';
  var sb = window.AATAA.sb;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var GAME_EMOJI = {
    likely: '👉', wyr: '🤔', riddles: '🧩', imposter: '🕵️', mystery: '🔍', tod: '🎲',
    charades: '🎭', whoami: '🪪', bomb: '💣', twotruths: '🤥', rank: '🏆', never: '🙈',
    reaction: '⚡', forbidden: '🚫', drawpass: '🎨'
  };
  function gem(id) { return GAME_EMOJI[id] || '🎲'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtMin(ms) { var m = Math.round((ms || 0) / 60000); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60) + 'm'; }
  function fmtTime(iso) { try { return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; } }
  function fmtAgo(iso) { var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000); if (s < 60) return Math.round(s) + 's ago'; if (s < 3600) return Math.round(s / 60) + 'm ago'; return Math.round(s / 3600) + 'h ago'; }

  var loginView = $('#loginview'), deniedView = $('#deniedview'), dashView = $('#dashview');
  var eventsRows = [];

  function show(view) { loginView.hidden = view !== 'login'; deniedView.hidden = view !== 'denied'; dashView.hidden = view !== 'dash'; }
  function showDenied(detail) {
    var s = sb.session();
    var em = $('#deniedemail');
    if (em) em.textContent = s && s.user && s.user.email ? ('Signed in as ' + s.user.email) : '';
    var derr = $('#deniederr');
    if (derr) { if (detail) { derr.textContent = detail; derr.hidden = false; } else derr.hidden = true; }
    show('denied');
  }

  $('#loginform').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('#loginbtn'), err = $('#loginerr');
    err.hidden = true; btn.disabled = true; btn.textContent = 'Checking…';
    sb.auth.login($('#em').value.trim(), $('#pw').value).then(function () {
      return sb.rpc('is_admin');
    }).then(function (isAdmin) {
      if (isAdmin === true) { $('#adminemail').textContent = sb.session().user.email; show('dash'); loadAll(); }
      else { showDenied(); }
    }).catch(function (er) {
      err.textContent = /invalid login/i.test(er.message) ? 'Incorrect email or password.' : (er.message || 'Sign in failed');
      err.hidden = false;
    }).then(function () { btn.disabled = false; btn.textContent = 'Sign in'; });
  });
  $('#deniedlogout').addEventListener('click', function () { sb.auth.logout().then(function () { show('login'); }); });
  var switchBtn = $('#deniedswitch');
  if (switchBtn) switchBtn.addEventListener('click', function () {
    sb.auth.logout().then(function () {
      show('login');
      var em = $('#em'); if (em) { em.value = 'vismay527@gmail.com'; setTimeout(function () { $('#pw').focus(); }, 50); }
    });
  });
  $('#logout').addEventListener('click', function () { sb.auth.logout().then(function () { show('login'); }); });
  $('#refresh').addEventListener('click', loadAll);
  $('#range').addEventListener('change', loadEvents);
  $('#exportcsv').addEventListener('click', exportCsv);

  function boot() {
    sb.auth.restore().then(function () {
      var s = sb.session();
      if (!s) return show('login');
      $('#adminemail').textContent = s.user.email || '';
      return sb.rpc('is_admin').then(function (ok) {
        if (ok === true) { show('dash'); loadAll(); } else showDenied();
      }).catch(function (e) { showDenied('Could not verify admin access: ' + ((e && e.message) || 'network error')); });
    });
  }

  function kpi(label, value, sub) {
    return '<div class="akpi"><b>' + esc(value) + '</b><small>' + esc(label) + '</small>' + (sub ? '<span class="delta">' + esc(sub) + '</span>' : '') + '</div>';
  }

  function loadAll() {
    sb.rpc('presence_prune').catch(function () {});
    loadOverview(); loadPresence(); loadGames(); loadDaily(); loadEngagement(); loadEvents(); loadFeed();
  }

  function loadOverview() {
    sb.select('admin_overview').then(function (rows) {
      var o = (rows && rows[0]) || {};
      $('#kpis').innerHTML =
        kpi('Registered accounts', o.total_accounts ?? '—') +
        kpi('Game sessions', o.total_game_sessions ?? '—', (o.total_completed || 0) + ' completed') +
        kpi('Visits · 24h', o.visits_24h ?? '—') +
        kpi('Sessions · 24h', o.sessions_24h ?? '—');
    }).catch(function () { $('#kpis').innerHTML = kpi('Overview unavailable', '—', 'Check RLS / migration 002'); });
  }

  function loadPresence() {
    sb.select('admin_presence').then(function (rows) {
      var p = (rows && rows[0]) || {};
      $('#presence').innerHTML =
        cell(p.online_visitors ?? 0, 'visitors online') +
        cell(p.online_sessions ?? 0, 'open tabs') +
        cell(p.active_game_sessions ?? 0, 'games running') +
        cell(p.active_participants ?? 0, 'players in games');
    }).catch(function () { $('#presence').innerHTML = cell('—', 'presence unavailable'); });
  }
  function cell(n, l) { return '<div class="livecell"><b>' + esc(n) + '</b><small>' + esc(l) + '</small></div>'; }

  function loadGames() {
    sb.select('admin_game_performance').then(function (rows) {
      var tb = $('#gametable tbody');
      if (!rows || !rows.length) { tb.innerHTML = '<tr><td colspan="7" class="mute">No completed sessions yet.</td></tr>'; return; }
      tb.innerHTML = rows.map(function (g) {
        var pct = g.completion_pct == null ? '—' : g.completion_pct + '%';
        var cls = g.completion_pct >= 70 ? 'ok' : g.completion_pct >= 40 ? 'warn' : 'bad';
        return '<tr>' +
          '<td><span class="gcell"><span class="gem">' + gem(g.game_id) + '</span>' + esc(g.game_id) + '</span></td>' +
          '<td>' + (g.starts ?? 0) + '</td>' +
          '<td>' + (g.completions ?? 0) + '</td>' +
          '<td>' + (g.abandonments ?? 0) + '</td>' +
          '<td>' + fmtMin(g.avg_active_ms) + '</td>' +
          '<td><span class="pill ' + cls + '">' + pct + '</span></td>' +
          '<td>' + (g.avg_players ? Number(g.avg_players).toFixed(1) : '—') + '</td>' +
        '</tr>';
      }).join('');
    }).catch(function (e) { $('#gametable tbody').innerHTML = '<tr><td colspan="7" class="mute">Could not load game performance.</td></tr>'; });
  }

  function loadDaily() {
    sb.select('admin_daily_activity', { order: 'day.desc', limit: 30 }).then(function (rows) {
      rows = (rows || []).slice().reverse();
      var max = 1; rows.forEach(function (r) { max = Math.max(max, r.events || 0); });
      $('#dailyhint').textContent = rows.length ? rows.length + ' days' : '';
      $('#dailybars').innerHTML = rows.map(function (r) {
        var h = Math.round(6 + 130 * (r.events || 0) / max);
        var d = String(r.day).slice(5, 10);
        return '<div class="abard" title="' + r.day + ': ' + r.events + ' events / ' + r.sessions + ' sessions"><i style="height:' + h + 'px"></i><small>' + d + '</small></div>';
      }).join('') || '<span class="mute">No activity yet.</span>';
    }).catch(function () {});
  }

  function rangeSince(days) {
    if (days === '2') { var y = new Date(); y.setDate(y.getDate() - 1); y.setHours(0, 0, 0, 0); return y.toISOString(); }
    var d = new Date(); d.setDate(d.getDate() - (+days || 7)); return d.toISOString();
  }
  function rangeUntil(days) {
    if (days === '2') { var t = new Date(); t.setHours(0, 0, 0, 0); return t.toISOString(); }
    return null;
  }

  function loadEngagement() {
    var since = new Date(Date.now() - 30 * 86400000).toISOString();
    sb.select('analytics_events', {
      select: 'occurred_at,session_id,anon_id,user_id',
      occurred_at: 'gte.' + since, limit: 20000
    }).then(function (rows) {
      rows = rows || [];
      var today = new Date().toISOString().slice(0, 10);
      var t7 = Date.now() - 7 * 86400000;
      var visitors = {}, days = {}, sessions = {};
      var dau = {}, wau = {}, mau = {};
      rows.forEach(function (r) {
        // one browser = one visitor even across login: anon_id is stable and
        // present on every event; user_id only links the signed-in identity
        var v = r.anon_id || r.user_id || r.session_id;
        var day = String(r.occurred_at).slice(0, 10);
        visitors[v] = 1; sessions[r.session_id] = 1;
        days[v] = days[v] || {}; days[v][day] = 1;
        mau[v] = 1;
        if (new Date(r.occurred_at).getTime() >= t7) wau[v] = 1;
        if (day === today) dau[v] = 1;
      });
      var nV = Object.keys(visitors).length, nS = Object.keys(sessions).length;
      var returning = Object.keys(days).filter(function (v) { return Object.keys(days[v]).length >= 2; }).length;
      var cells = [
        [Object.keys(dau).length, 'DAU · today'],
        [Object.keys(wau).length, 'WAU · 7 days'],
        [Object.keys(mau).length, 'MAU · 30 days'],
        [nV ? (nS / nV).toFixed(1) : '0', 'Sessions / visitor'],
        [nV ? Math.round(100 * returning / nV) + '%' : '—', 'Returning visitors']
      ];
      $('#engagement').innerHTML = cells.map(function (c) {
        return '<div class="engcell"><b>' + esc(c[0]) + '</b><small>' + esc(c[1]) + '</small></div>';
      }).join('');
    }).catch(function () { $('#engagement').innerHTML = '<span class="mute">Engagement needs migration 002 analytics access.</span>'; });
  }

  function loadEvents() {
    var days = $('#range').value;
    var q = { select: 'occurred_at,event,game_id,user_id,anon_id,session_id,lang,device,participants,duration_ms,active_ms,completion,meta', order: 'occurred_at.desc', limit: 5000 };
    q.occurred_at = 'gte.' + rangeSince(days);
    var until = rangeUntil(days);
    sb.select('analytics_events', q).then(function (rows) {
      eventsRows = rows || [];
      if (until) eventsRows = eventsRows.filter(function (r) { return r.occurred_at < until; });
      $('#eventcount').textContent = eventsRows.length + ' events';
      var tb = $('#eventtable tbody');
      tb.innerHTML = eventsRows.slice(0, 200).map(function (r) {
        var who = r.user_id ? '👤 user' : '🎭 ' + String(r.anon_id || '').slice(0, 6);
        var dur = r.active_ms ? fmtMin(r.active_ms) : (r.duration_ms ? fmtMin(r.duration_ms) : '—');
        var status = r.completion ? '<span class="pill ' + (r.completion === 'completed' ? 'ok' : 'warn') + '">' + esc(r.completion) + '</span>' : '—';
        return '<tr>' +
          '<td>' + fmtTime(r.occurred_at) + '</td>' +
          '<td><b>' + esc(r.event) + '</b></td>' +
          '<td>' + (r.game_id ? gem(r.game_id) + ' ' + esc(r.game_id) : '—') + '</td>' +
          '<td class="ev-meta">' + who + '</td>' +
          '<td>' + esc(r.device || '—') + '</td>' +
          '<td>' + (r.participants ?? '—') + '</td>' +
          '<td>' + dur + '</td>' +
          '<td>' + status + '</td>' +
        '</tr>';
      }).join('') || '<tr><td colspan="8" class="mute">No events in this range.</td></tr>';
    }).catch(function () { $('#eventcount').textContent = 'Could not load events'; });
  }

  function loadFeed() {
    sb.select('analytics_events', { select: 'occurred_at,event,game_id,participants,completion,device', order: 'occurred_at.desc', limit: 22 }).then(function (rows) {
      var icons = { website_opened: '👋', game_started: '🎮', game_completed: '🏁', game_abandoned: '🚪', invitation_shared: '📤', invitation_created: '🔳', user_registered: '✨', user_logged_in: '🔑', player_joined: '➕', player_left: '➖' };
      $('#feed').innerHTML = (rows || []).map(function (r) {
        var detail = [r.game_id, r.participants ? r.participants + ' players' : null, r.completion].filter(Boolean).join(' · ');
        return '<li><span class="fi">' + (icons[r.event] || '•') + '</span><span class="ft"><b>' + esc(r.event.replace(/_/g, ' ')) + '</b>' + (detail ? '<small>' + esc(detail) + '</small>' : '') + '</span><span class="ftime">' + fmtAgo(r.occurred_at) + '</span></li>';
      }).join('') || '<li class="mute">Waiting for live events…</li>';
    }).catch(function () {});
  }

  function exportCsv() {
    if (!eventsRows.length) return;
    var cols = ['occurred_at', 'event', 'game_id', 'user_id', 'anon_id', 'session_id', 'lang', 'device', 'participants', 'duration_ms', 'active_ms', 'completion'];
    var csv = [cols.join(',')].concat(eventsRows.map(function (r) {
      return cols.map(function (c) { var v = r[c]; if (v == null) v = ''; v = String(v).replace(/"/g, '""'); return /[",\n]/.test(v) ? '"' + v + '"' : v; }).join(',');
    })).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'aataa-events-' + $('#range').value + 'd-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  // gentle live refresh while the admin tab is visible
  setInterval(function () { if (!document.hidden && !dashView.hidden) { loadPresence(); loadFeed(); } }, 12000);

  boot();
})();
