/* AATAA crew memory: all-time stats, career titles and the reigning champion, kept only on this phone (no accounts, no server).
   Stats are keyed by player name, so "Priya" keeps her record from one night to the next. */
(function () {
  'use strict';
  var A = window.AATAA;
  var KEY = 'aataa.crew';

  function blank() { return { p: {}, champ: null, nights: 0 }; }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && d.p) return d; } catch (e) {}
    return blank();
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function P(d, name) {
    var k = String(name).toLowerCase();
    return d.p[k] || (d.p[k] = { n: name, g: 0, w: 0, pts: 0, imp: 0, impW: 0, caught: 0, crewW: 0, nights: 0, nightW: 0 });
  }
  function inCrew(name) {
    return A.S.players.some(function (p) { return p.name.toLowerCase() === String(name).toLowerCase(); });
  }

  A.crewGet = load;
  A.crewReset = function () { try { localStorage.removeItem(KEY); } catch (e) {} };
  A.crewStatsFor = function (name) { var d = load(); return d.p[String(name).toLowerCase()] || null; };
  A.crewHasStats = function () {
    var d = load();
    return A.S.players.some(function (p) { var s = d.p[p.name.toLowerCase()]; return s && (s.g > 0 || s.w > 0 || s.pts > 0); });
  };

  // a game started: everybody in the room gets a game played
  A.crewPlay = function () {
    var d = load();
    A.S.players.forEach(function (p) { P(d, p.name).g++; });
    save(d);
  };

  // career titles: the rarest one a player has earned wins
  A.crewTitle = function (name) {
    var s = A.crewStatsFor(name); if (!s) return null;
    if (s.nightW >= 2) return 'Night Legend 🌙';
    if (s.w >= 5) return 'Serial Winner 🏆';
    if (s.impW >= 3) return 'Master Liar 🕵️';
    if (s.crewW >= 5) return 'Born Detective 🔍';
    if (s.caught >= 4) return 'Caught Red-Handed 🙈';
    if (s.w >= 2) return 'On a Roll 🔥';
    if (s.g >= 15) return 'Never Misses a Night 🎉';
    if (s.g >= 5) return 'Regular 🙌';
    return null;
  };

  function crown(d, winner, game) {
    var old = d.champ, line;
    if (old && old.name.toLowerCase() === winner.toLowerCase()) {
      old.streak = (old.streak || 1) + 1; old.game = game; old.t = Date.now();
      line = '👑 ' + winner + ' defends the crown! ' + old.streak + ' in a row';
    } else {
      line = old && inCrew(old.name) ? '👑 New champion! ' + winner + ' takes the crown from ' + old.name : '👑 ' + winner + ' is the champion';
      d.champ = { name: winner, game: game, t: Date.now(), streak: 1 };
    }
    return line;
  }

  // a scoreboard just finished: rows are [{p, s}] sorted best first. Returns a one-line crown message (or null).
  A.crewResult = function (title, rows, kind) {
    var d = load();
    rows.forEach(function (r) { P(d, r.p.name).pts += r.s || 0; });
    if (kind === 'night') { d.nights = (d.nights || 0) + 1; rows.forEach(function (r) { P(d, r.p.name).nights++; }); }
    var top = rows[0], line = null;
    if (top && top.s > 0) {
      var winners = rows.filter(function (r) { return r.s === top.s; });
      winners.forEach(function (r) { var s = P(d, r.p.name); s.w++; if (kind === 'night') s.nightW++; });
      if (winners.length === 1) line = crown(d, winners[0].p.name, title);
    }
    save(d);
    return line;
  };

  // one Imposter round finished: imps are player indexes
  A.crewImposter = function (imps, crewWin) {
    var d = load();
    A.S.players.forEach(function (p, i) {
      var s = P(d, p.name);
      if (imps.indexOf(i) >= 0) { s.imp++; if (crewWin) s.caught++; else s.impW++; }
      else if (crewWin) s.crewW++;
    });
    save(d);
  };

  // "Next up": the next game from tonight's lineup that this crew hasn't played yet, so there is always an easy next step
  A.sessionPlayed = A.sessionPlayed || [];
  A.nextUp = function () {
    var cur = A.cur && A.cur.id, played = A.sessionPlayed;
    function fresh(g) { return g.id !== cur && played.indexOf(g.id) < 0; }
    var pool = (A.picks || []).map(function (x) { return x.g; }).filter(fresh);
    if (!pool.length) pool = A.games.filter(A.fits).filter(fresh);
    return pool[0] || null;
  };

  // banner for the reigning champion, only while they are in the room
  A.champBanner = function () {
    var c = load().champ;
    if (!c || !inCrew(c.name)) return '';
    return '<div class="champ"><span class="crownem">👑</span><div><b>' + A.esc(c.name) + '</b> is the reigning champion' +
      (c.streak > 1 ? ' · ' + c.streak + ' wins in a row' : '') + '<small>Won ' + A.esc(c.game) + '. Who’s taking the crown tonight?</small></div></div>';
  };

  // the crew's hall of fame
  A.showCrew = function () {
    A.cur = null;
    var d = load(), rows = A.S.players.map(function (p) { return { p: p, s: d.p[p.name.toLowerCase()] || { g: 0, w: 0, pts: 0, imp: 0, impW: 0 } }; })
      .sort(function (a, b) { return b.s.w - a.s.w || b.s.pts - a.s.pts || b.s.g - a.s.g; });
    var cards = rows.map(function (r) {
      var s = r.s, title = A.crewTitle(r.p.name);
      return '<div class="crewcard"><div class="who" style="font-size:20px">' + A.who(r.p) + '</div>' +
        (title ? '<span class="ctitle">' + A.esc(title) + '</span>' : '<span class="ctitle dim">Play more to earn a title</span>') +
        '<div class="cstats"><span>🏆 <b>' + s.w + '</b> wins</span><span>🎮 <b>' + s.g + '</b> games</span><span>⭐ <b>' + s.pts + '</b> pts</span></div>' +
        (s.imp ? '<p class="mute small">🕵️ Imposter ' + s.imp + '×, won ' + s.impW + ', caught ' + s.caught + '</p>' : '') + '</div>';
    }).join('');
    A.render(
      '<div class="introhero" style="align-items:flex-start;text-align:left"><p class="eyebrow">Hall of fame</p>' +
      '<h1>Your <span class="grad">crew</span></h1>' +
      '<p class="mute">' + (d.nights ? d.nights + ' Game Night' + (d.nights > 1 ? 's' : '') + ' played · ' : '') + 'Stats stay on this phone, matched by name.</p></div>' +
      A.champBanner() + '<div class="stack">' + cards + '</div>' +
      '<div class="stack"><button class="btn ghost" id="crewreset">Reset our stats</button></div>',
      {
        '#crewreset': function () {
          A.dialog({ title: 'Reset the hall of fame?', text: 'All wins, titles and the champion are erased on this phone.', ok: 'Reset', cancel: 'Keep', danger: true,
            onOk: function () { A.crewReset(); A.toast('Fresh start 🧹'); A.showCrew(); } });
        }
      },
      { back: function () { if (A.picks) A.showPicks(); else A.showHome(); }, title: 'Crew', mode: 'app' }
    );
  };
})();
