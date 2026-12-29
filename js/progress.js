/* AATAA progression: the crew earns XP for playing, climbs levels, collects badges and unlocks small treats.
   Everything lives on this phone (localStorage 'aataa.prog'); there are no accounts and nothing is uploaded.
   Events come from the rest of the app:  A.progStart(gameId), A.progResult(o, rows), A.progEvent(name, xp, why).
   Celebrations (level-up and badges) only pop up on calm screens, never mid-game. */
(function () {
  'use strict';
  var A = window.AATAA;
  var KEY = 'aataa.prog';

  // XP needed to reach each level (level 1 is where everyone starts), then +500 per level
  var LV = [0, 40, 100, 180, 300, 450, 650, 900, 1250, 1700];
  var NAMES = [['Silent Room', '🤫'], ['Ice Breakers', '🧊'], ['Warm-Up Squad', '🔥'], ['Regulars', '🙌'], ['Party Starters', '🎉'],
    ['Game Night Gang', '🌙'], ['Chaos Crew', '🌀'], ['Main Characters', '⭐'], ['Legends', '👑'], ['AATAA Royalty', '💎']];
  // what each level unlocks (the app checks these levels itself: packs in data/packs.js, twists in data/twists.js)
  var UNLOCK = {
    2: ['🎲 Party breaks: surprise group challenges between rounds'],
    3: ['😂 “Memes” nicknames', '🦹 Game Night twists: The Heist and Crowd’s Choice'],
    4: ['✨ Golden confetti'],
    5: ['🎰 Game Night twist: Jackpot'],
    6: ['🚀 “Space” nicknames']
  };
  A.progUnlocks = UNLOCK;

  function blank() { return { xp: 0, c: {}, gp: {}, ach: {} }; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && typeof d.xp === 'number') { d.c = d.c || {}; d.gp = d.gp || {}; d.ach = d.ach || {}; return d; }
    } catch (e) {}
    return blank();
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  A.progReset = function () { try { localStorage.removeItem(KEY); } catch (e) {} pend = fresh(); };
  A.progGet = load;

  function levelOf(xp) {
    var lv = 1;
    while (lv < LV.length && xp >= LV[lv]) lv++;
    if (lv >= LV.length) lv = LV.length + Math.floor((xp - LV[LV.length - 1]) / 500);
    return lv;
  }
  function startOf(lv) { return lv <= LV.length ? LV[lv - 1] : LV[LV.length - 1] + 500 * (lv - LV.length); }
  function nameOf(lv) {
    if (lv <= NAMES.length) return NAMES[lv - 1];
    return ['AATAA Royalty ' + (lv - NAMES.length + 1), '💎'];
  }
  function infoAt(xp) {
    var lv = levelOf(xp), base = startOf(lv), next = startOf(lv + 1), n = nameOf(lv);
    return { xp: xp, lv: lv, name: n[0], emoji: n[1], base: base, next: next, pct: Math.max(0, Math.min(100, Math.round((xp - base) / (next - base) * 100))) };
  }
  A.progInfo = function () { return infoAt(load().xp); };
  A.progLevel = function () { return levelOf(load().xp); };
  A.packOpen = function (k) { var p = A.data.packs[k]; return A.progLevel() >= ((p && p.lv) || 1); };

  // whether surprises and celebrations may pop up by themselves (never inside the automated test frame unless the test asks)
  A.autoFX = function () { return A.fxForce || window.self === window.top; };

  /* ---------- badges ---------- */
  var BADGES = [
    { id: 'first', e: '🎮', n: 'First Round', d: 'Start your first game', t: function (d) { return d.c.start >= 1; } },
    { id: 'explorer', e: '🧭', n: 'Explorer', d: 'Play 5 different games', t: function (d) { return Object.keys(d.gp).length >= 5; } },
    { id: 'all', e: '🎓', n: 'Seen It All', d: 'Play every game', t: function (d) { return Object.keys(d.gp).length >= A.games.length; } },
    { id: 'night1', e: '🌙', n: 'Night Owl', d: 'Finish a Game Night', t: function (d) { return d.c.night >= 1; } },
    { id: 'night3', e: '🦉', n: 'Night Regular', d: 'Finish 3 Game Nights', t: function (d) { return d.c.night >= 3; } },
    { id: 'full', e: '🏠', n: 'Full House', d: 'Finish a game with 8 or more players', t: function (d) { return d.c.big >= 1; } },
    { id: 'duo', e: '🤝', n: 'Dynamic Duo', d: 'Finish a game with just 2 players', t: function (d) { return d.c.duo >= 1; } },
    { id: 'sherlock', e: '🔍', n: 'Sherlock', d: 'Catch an imposter', t: function (d) { return d.c.caught >= 1; } },
    { id: 'smooth', e: '🕵️', n: 'Smooth Operator', d: 'Win as the imposter', t: function (d) { return d.c.impwin >= 1; } },
    { id: 'fire', e: '🔥', n: 'On Fire', d: 'Play 3 days in a row', t: function () { return A.streak() >= 3; } },
    { id: 'desi', e: '🇮🇳', n: 'Desi Mode', d: 'Finish a game in Hinglish', t: function (d) { return d.c.hi >= 1; } },
    { id: 'wordsmith', e: '✍️', n: 'Wordsmith', d: 'Play Imposter with your own words', t: function (d) { return d.c.own >= 1; } },
    { id: 'guest', e: '🎉', n: 'Guest of Honour', d: 'Welcome a friend mid-game', t: function (d) { return d.c.join >= 1; } },
    { id: 'more', e: '🔁', n: 'One More Round', d: 'Tap “One more round” 3 times', t: function (d) { return d.c.again >= 3; } },
    { id: 'twist', e: '🎁', n: 'Plot Twist', d: 'Get a surprise twist in Game Night', t: function (d) { return d.c.twist >= 1; } },
    { id: 'sport', e: '🕺', n: 'Good Sport', d: 'Do 3 party breaks', t: function (d) { return d.c.brk >= 3; } },
    { id: 'recruit', e: '📲', n: 'Recruiter', d: 'Show the invite QR to a friend', t: function (d) { return d.c.inv >= 1; } },
    { id: 'lvl5', e: '⭐', n: 'Party Starter', d: 'Reach level 5', t: function (d) { return levelOf(d.xp) >= 5; } },
    { id: 'marathon', e: '🏅', n: 'Marathon', d: 'Start 50 games', t: function (d) { return d.c.start >= 50; } }
  ];
  A.progBadges = BADGES;
  var BADGE_XP = 10;

  /* ---------- XP and pending celebrations ---------- */
  function fresh() { return { xp: 0, why: [], ach: [], lv: null }; }
  var pend = fresh();

  function award(n, why) {
    var d = load(), before = levelOf(d.xp);
    d.xp += n; save(d);
    pend.xp += n; if (why) pend.why.push(why + ' +' + n);
    var after = levelOf(d.xp);
    if (after > before) pend.lv = { from: pend.lv ? pend.lv.from : before, to: after };
  }
  function checkBadges() {
    for (var guard = 0; guard < 4; guard++) {
      var d = load(), got = false;
      BADGES.forEach(function (b) {
        if (d.ach[b.id]) return;
        var ok = false; try { ok = b.t(d); } catch (e) {}
        if (ok) { d.ach[b.id] = Date.now(); save(d); pend.ach.push(b); award(BADGE_XP, 'Badge: ' + b.n); got = true; d = load(); }
      });
      if (!got) break;
    }
  }
  A.progAdd = function (n, why) { award(n, why); checkBadges(); };
  // count something (and optionally give XP for it)
  A.progEvent = function (name, xp, why) {
    var d = load(); d.c[name] = (d.c[name] || 0) + 1; save(d);
    if (xp) award(xp, why);
    checkBadges();
  };
  A.progStart = function (gid) {
    var d = load(), first = !d.gp[gid];
    d.gp[gid] = (d.gp[gid] || 0) + 1; d.c.start = (d.c.start || 0) + 1; save(d);
    award(10, 'Game played'); if (first) award(15, 'New game tried');
    checkBadges();
  };
  // a scoreboard just finished. Returns what was gained since the last calm moment: { xp, why, ach, lv }
  A.progResult = function (o, rows) {
    var d = load();
    d.c.res = (d.c.res || 0) + 1;
    if (rows.length >= 8) d.c.big = (d.c.big || 0) + 1;
    if (rows.length === 2) d.c.duo = (d.c.duo || 0) + 1;
    if (A.lang && A.lang() === 'hi') d.c.hi = (d.c.hi || 0) + 1;
    if (o.crewKind === 'night') { d.c.night = (d.c.night || 0) + 1; save(d); award(40, 'Game Night finished'); }
    else { save(d); award(5 + (rows.length >= 5 ? 5 : 0), 'Finished a game'); }
    checkBadges();
    return A.progTake();
  };
  A.progImposter = function (crewWin) {
    var d = load();
    if (crewWin) d.c.caught = (d.c.caught || 0) + 1; else d.c.impwin = (d.c.impwin || 0) + 1;
    save(d); award(4, 'Imposter round'); checkBadges();
  };
  A.progTake = function () { var p = pend; pend = fresh(); return p; };
  A.progPeek = function () { return pend; };

  /* ---------- screens ---------- */
  function unlockLines(from, to) {
    var out = [];
    for (var l = from + 1; l <= to; l++) (UNLOCK[l] || []).forEach(function (u) { out.push(u); });
    return out;
  }

  // the "you levelled up / new badge" moment
  A.progCelebrate = function (p) {
    if (!p || !(p.lv || (p.ach && p.ach.length))) return;
    var old = A.$('#lvl'); if (old) old.parentNode.removeChild(old);
    var inf = p.lv ? infoAt(startOf(p.lv.to)) : A.progInfo(), body = '';
    if (p.lv) {
      var un = unlockLines(p.lv.from, p.lv.to);
      body += '<div class="wav">' + inf.emoji + '</div><p class="eyebrow">' + A.L('Level up!', 'Level up!') + '</p><h2>' + A.L('Level ', 'Level ') + inf.lv + ' · <span class="grad">' + A.esc(inf.name) + '</span></h2>' +
        '<p class="mute">' + A.L('The whole crew just got better at this.', 'Poori crew ab aur mast ho gayi.') + '</p>' +
        (un.length ? '<div class="unlocks"><b>' + A.L('Unlocked', 'Unlock hua') + '</b>' + un.map(function (u) { return '<span>' + A.esc(u) + '</span>'; }).join('') + '</div>' : '');
    }
    if (p.ach && p.ach.length) {
      body += (p.lv ? '' : '<div class="wav">' + p.ach[0].e + '</div><p class="eyebrow">' + A.L('New badge', 'Naya badge') + '</p>') +
        '<div class="newbadges">' + p.ach.map(function (b) {
          return '<div class="nb"><span>' + b.e + '</span><div><b>' + A.esc(b.n) + '</b><small>' + A.esc(b.d) + '</small></div></div>';
        }).join('') + '</div>';
    }
    var d = document.createElement('div'); d.id = 'lvl'; d.className = 'sheet welcome'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="sheetcard card wcard">' + body + '<button class="btn primary big" id="lvlok">' + A.L('Nice!', 'Mast!') + '</button></div>';
    document.body.appendChild(d);
    function bye() { if (d.parentNode) d.parentNode.removeChild(d); }
    A.$('#lvlok').onclick = bye; d.addEventListener('click', function (e) { if (e.target === d) bye(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') bye(); });
    A.confetti(p.lv ? 120 : 70); A.sfx('win'); A.buzz([30, 20, 30]);
    if (A.hiPaint) A.hiPaint(d);
  };
  // on a calm screen: show any celebration that is waiting (non-result games end here)
  A.progCalm = function () {
    var p = A.progTake();
    if (!(p.lv || p.ach.length) || !A.autoFX()) return;
    setTimeout(function () { A.progCelebrate(p); }, 700);
  };

  var WHYHI = { 'Game played': 'Game khela', 'New game tried': 'Naya game try kiya', 'Finished a game': 'Game poora kiya', 'Game Night finished': 'Game Night poori hui',
    'Imposter round': 'Imposter round', 'Party break': 'Party break', 'Surprise twist': 'Surprise twist', 'Invited friends': 'Dosto ko bulaya' };
  function whyText(s) {
    var m = String(s).match(/^(.*) (\+\d+)$/), base = m ? m[1] : s;
    if (A.lang && A.lang() === 'hi') {
      if (WHYHI[base]) base = WHYHI[base];
      else if (base.indexOf('Badge: ') === 0) {
        var bn = base.slice(7), ex = A.data && A.data.hiUI && A.data.hiUI.exact;
        base = 'Badge: ' + ((ex && ex[bn]) || (A.tr && A.tr(bn)) || bn);
      }
    }
    return base + (m ? ' ' + m[2] : '');
  }

  // "+25 XP" strip for the results screen; the bar slides from where it was to where it is now
  A.progChip = function (g, animate) {
    if (!g || !g.xp) return '';
    var inf = A.progInfo(), prev = infoAt(Math.max(0, inf.xp - g.xp)), from = animate ? (prev.lv === inf.lv ? prev.pct : 0) : inf.pct;
    return '<div class="xpchip" id="xpchip"><div class="xph"><b>⭐ +' + g.xp + ' XP</b><span>Lv ' + inf.lv + ' · ' + A.esc(inf.name) + '</span></div>' +
      '<div class="xpbar"><i id="xpfill" style="width:' + from + '%" data-to="' + inf.pct + '"></i></div>' +
      (g.why && g.why.length ? '<small>' + A.esc(g.why.slice(0, 3).map(whyText).join(' · ')) + '</small>' : '') + '</div>';
  };
  A.progAnimate = function () {
    var f = A.$('#xpfill'); if (!f) return;
    A.timeout(function () { var x = A.$('#xpfill'); if (x) x.style.width = x.dataset.to + '%'; }, 450);
  };

  // small level pill for the home screen
  A.progPill = function () {
    var inf = A.progInfo(); if (!inf.xp) return '';
    return '<button class="xppill" id="lvlpill" aria-label="Crew level ' + inf.lv + ', ' + A.esc(inf.name) + '"><span class="xpem">' + inf.emoji + '</span>' +
      '<span class="xpt"><b>Lv ' + inf.lv + ' · ' + A.esc(inf.name) + '</b><i class="xpbar mini"><u style="width:' + inf.pct + '%"></u></i></span></button>';
  };

  // level card and badge wall for the crew screen
  A.progCard = function () {
    var inf = A.progInfo(), nxt = null;
    for (var l = inf.lv + 1; l < inf.lv + 12; l++) if (UNLOCK[l]) { nxt = l; break; }
    return '<div class="lvlcard"><div class="lvlhead"><span class="lvlem">' + inf.emoji + '</span><div><b>Level ' + inf.lv + ' · ' + A.esc(inf.name) + '</b>' +
      '<small>' + inf.xp + ' XP · ' + (inf.next - inf.xp) + ' to level ' + (inf.lv + 1) + '</small></div></div>' +
      '<div class="xpbar"><i style="width:' + inf.pct + '%"></i></div>' +
      (nxt ? '<p class="mute small">Level ' + nxt + ' unlocks: ' + UNLOCK[nxt].map(function (u) { return A.esc(u.replace(/^\S+\s/, '')); }).join(' · ') + '</p>' : '') +
      '<p class="mute small">XP comes from playing: games, finishing rounds, trying new games and Game Nights.</p></div>';
  };
  A.progBadgesHtml = function () {
    var d = load(), got = BADGES.filter(function (b) { return d.ach[b.id]; }).length;
    return '<div class="card badgewall"><h3>🏅 Badges · ' + got + ' of ' + BADGES.length + '</h3><div class="bgrid">' + BADGES.map(function (b) {
      var on = !!d.ach[b.id];
      return '<div class="bdg' + (on ? ' on' : '') + '"><span class="be">' + (on ? b.e : '🔒') + '</span><b>' + A.esc(b.n) + '</b><small>' + A.esc(b.d) + '</small></div>';
    }).join('') + '</div></div>';
  };
})();
