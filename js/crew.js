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
  A.crewReset = function () { try { localStorage.removeItem(KEY); } catch (e) {} if (A.progReset) A.progReset(); };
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
    if (A.progImposter) A.progImposter(crewWin);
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

  /* ---------------- Game Night recap card ----------------
     d = { rows: [{p, s}] best first, games: [game], badges: [{p, text}], mins: minutes or 0, streak, title }
     A tall image made for the group chat: champion, top of the board, games played and a "who's next?" line. */
  var EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif';
  var SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
  function fitText(x, text, maxW, font, minPx) {
    var px = parseInt(font.match(/(\d+)px/)[1], 10), t = String(text);
    do { x.font = font.replace(/\d+px/, px + 'px'); if (x.measureText(t).width <= maxW) return t; px -= 2; } while (px >= (minPx || 20));
    while (t.length > 3 && x.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function rrect(x, a, b, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); x.fill(); }

  A.drawRecap = function (d) {
    var W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), rows = d.rows, champ = rows[0];
    var bg = x.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2a1763'); bg.addColorStop(0.5, '#150f33'); bg.addColorStop(1, '#3b0f3a');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    var g1 = x.createRadialGradient(540, 430, 10, 540, 430, 620);
    g1.addColorStop(0, 'rgba(255,210,63,.32)'); g1.addColorStop(1, 'rgba(255,210,63,0)'); x.fillStyle = g1; x.fillRect(0, 0, W, H);
    var g2 = x.createRadialGradient(980, 1250, 10, 980, 1250, 520);
    g2.addColorStop(0, 'rgba(255,77,141,.28)'); g2.addColorStop(1, 'rgba(255,77,141,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H);

    x.textAlign = 'center';
    var lg = x.createLinearGradient(380, 0, 700, 0); lg.addColorStop(0, '#ff4d8d'); lg.addColorStop(1, '#ffd23f');
    x.fillStyle = lg; x.font = '900 64px ' + SANS; x.fillText('A A T A A', 540, 104);
    var when = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    x.fillStyle = '#a9a1d4'; x.font = '700 30px ' + SANS;
    x.fillText('🌙 GAME NIGHT · ' + when.toUpperCase(), 540, 154);

    // the champion
    x.font = '90px ' + EMO; x.fillStyle = '#fff'; x.fillText('👑', 540, 248);
    x.font = '170px ' + EMO; x.fillText(champ.p.emoji, 540, 418);
    var gold = x.createLinearGradient(240, 0, 840, 0); gold.addColorStop(0, '#ffd23f'); gold.addColorStop(1, '#ff9a3c');
    x.fillStyle = gold; var nm = fitText(x, champ.p.name, 900, '900 88px ' + SANS, 48); x.fillText(nm, 540, 528);
    x.fillStyle = '#fff'; x.font = '700 38px ' + SANS; x.fillText('Champion of the night · ' + champ.s + ' pts', 540, 584);
    var sub = [];
    if (d.streak > 1) sub.push('🔥 ' + d.streak + ' wins in a row');
    var ct = A.crewTitle(champ.p.name); if (ct) sub.push(ct);
    if (sub.length) { x.fillStyle = '#ffd23f'; x.font = '700 34px ' + SANS + ',' + EMO; x.fillText(sub.join('  ·  '), 540, 632); }

    // the rest of the board (2nd to 5th)
    var y = 676, medals = ['🥈', '🥉', '4', '5'];
    rows.slice(1, 5).forEach(function (r, i) {
      x.fillStyle = 'rgba(255,255,255,.09)'; rrect(x, 100, y, 880, 72, 24);
      x.textAlign = 'left'; x.fillStyle = '#fff';
      x.font = (i < 2 ? '40px ' : '800 34px ') + (i < 2 ? EMO : SANS); x.fillText(medals[i], 130, y + 50);
      x.font = '40px ' + EMO; x.fillText(r.p.emoji, 206, y + 51);
      x.fillStyle = '#fff'; var n2 = fitText(x, r.p.name, 480, '700 36px ' + SANS, 24); x.fillText(n2, 272, y + 49);
      x.textAlign = 'right'; x.fillStyle = '#ffd23f'; x.font = '800 36px ' + SANS; x.fillText(r.s + ' pts', 950, y + 49);
      y += 84;
    });
    x.textAlign = 'center';

    // badges and the games played
    var by = y + 28;
    d.badges.slice(0, 1).forEach(function (b) {
      x.fillStyle = '#d8d2ff'; x.font = '600 32px ' + SANS + ',' + EMO;
      x.fillText(fitText(x, '🏷️ ' + b.p.name + ': ' + b.text, 880, '600 32px ' + SANS + ',' + EMO, 22), 540, by); by += 52;
    });
    x.font = '50px ' + EMO; x.fillStyle = '#fff';
    var strip = d.games.slice(0, 8).map(function (g) { return g.emoji; }).join('  ');
    if (strip) x.fillText(strip, 540, by + 46);
    x.fillStyle = '#a9a1d4'; x.font = '600 30px ' + SANS;
    var meta = d.games.length + ' game' + (d.games.length === 1 ? '' : 's') + ' · ' + rows.length + ' players' + (d.mins ? ' · ' + d.mins + ' min' : '');
    var inf = A.progInfo ? A.progInfo() : null;
    if (inf && inf.lv > 1) meta += ' · Crew Lv ' + inf.lv + ' ' + inf.name;
    x.fillText(fitText(x, meta, 940, '600 30px ' + SANS, 22), 540, by + 98);

    // the hook
    x.fillStyle = '#fff'; x.font = '800 38px ' + SANS + ',' + EMO; x.fillText('Who’s taking the crown next time? 👑', 540, 1254);
    x.fillStyle = '#a9a1d4'; x.font = '600 28px ' + SANS; x.fillText(A.siteUrl().replace(/^https?:\/\//, ''), 540, 1304);
    return c;
  };

  A.recapText = function (d) {
    var m = ['🥇', '🥈', '🥉'];
    return '🌙 ' + d.rows[0].p.name + ' just won our AATAA Game Night! 👑' + (d.streak > 1 ? ' (' + d.streak + ' wins in a row 🔥)' : '') + '\n' +
      d.rows.slice(0, 3).map(function (r, i) { return m[i] + ' ' + r.p.emoji + ' ' + r.p.name + ' · ' + r.s + ' pts'; }).join('\n') +
      '\n\nThink you can take the crown? ' + A.siteUrl();
  };

  // the recap screen: a big preview of the card with share and save buttons
  A.showRecap = function (d, back) {
    var c = A.drawRecap(d), url = c.toDataURL('image/png');
    A.render(
      '<div class="center" style="justify-content:flex-start;gap:14px"><p class="eyebrow">Your night in one picture</p>' +
      '<img class="recapimg" alt="Game Night recap card: ' + A.esc(d.rows[0].p.name) + ' is the champion" src="' + url + '">' +
      '<div class="stack"><button class="btn primary big" id="rshare">📤 Share to the group chat</button>' +
      '<button class="btn ghost" id="rsave">⬇ Save the picture</button>' +
      '<button class="btn ghost" id="rback">Back</button></div></div>',
      {
        '#rshare': function () { A.shareCanvas(c, A.recapText(d), 'aataa-game-night.png'); },
        '#rsave': function () { var a = document.createElement('a'); a.href = url; a.download = 'aataa-game-night.png'; a.click(); A.toast('Saved 📸'); },
        '#rback': back
      },
      { back: back, title: 'Recap', mode: 'app' }
    );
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
      A.champBanner() + (A.progCard ? A.progCard() : '') + '<div class="stack">' + cards + '</div>' +
      (A.progBadgesHtml ? A.progBadgesHtml() : '') +
      '<div class="stack"><button class="btn ghost" id="crewreset">Reset our stats</button></div>',
      {
        '#crewreset': function () {
          A.dialog({ title: 'Reset the hall of fame?', text: 'All wins, titles, XP, badges and the champion are erased on this phone.', ok: 'Reset', cancel: 'Keep', danger: true,
            onOk: function () { A.crewReset(); A.toast('Fresh start 🧹'); A.showCrew(); } });
        }
      },
      { back: function () { if (A.picks) A.showPicks(); else A.showHome(); }, title: 'Crew', mode: 'app' }
    );
  };
})();
