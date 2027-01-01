/* AATAA: home -> crowd wizard (people, who they are, age, vibe, time) -> lineup -> how-to-play -> game */
(function () {
  'use strict';
  var A = window.AATAA, S = A.S;

  var VIBES = [
    ['funny', '😂', 'Funny', 'Laugh till it hurts'], ['brainy', '🧠', 'Brainy', 'Think hard, brag harder'],
    ['teasing', '😏', 'Teasing', 'Friendly roasting'], ['active', '🏃', 'Active', 'Get off the couch'],
    ['sneaky', '🕵️', 'Sneaky', 'Lies, bluffs, secrets'], ['chill', '😌', 'Chill', 'Easy and relaxed'],
    ['deep', '💬', 'Deep talk', 'Real stories. Open up a little']
  ];
  var AGES = [
    ['teen', '🎒', 'Teens', 'Keeps it clean'], ['young', '🎓', '18–25', 'College and early career'],
    ['adult', '💼', '25+', 'Grown-up banter'], ['mixed', '🌈', 'Mixed', 'Family-friendly for all']
  ];
  // how well the people in the room know each other: changes the games we suggest and the prompts we ask
  var WHO = [
    ['friends', '🫂', 'Close friends', 'You know each other well. Teasing and honesty welcome'],
    ['family', '👨‍👩‍👧', 'Family', 'All ages, warm and wholesome'],
    ['strangers', '🤝', 'Just met', 'Ice-breakers. No inside jokes needed'],
    ['colleagues', '💼', 'Colleagues', 'Fun and work-safe'],
    ['kids', '🧒', 'Kids', 'Simple, silly and safe']
  ];
  var WHO_LABEL = { friends: 'friends', family: 'family', strangers: 'new faces', colleagues: 'colleagues', kids: 'kids' };
  // setup steps; the age step is skipped for kids
  function steps() { return S.who === 'kids' ? ['count', 'who', 'occ', 'vibe', 'time'] : ['count', 'who', 'occ', 'age', 'vibe', 'time']; }
  // occasions that make sense for the chosen crowd (a hostel night for kids, say, does not)
  function occFor(who) { return A.occasions.filter(function (o) { return o.who.indexOf(who) >= 0; }); }
  function occLabel() {
    var o = A.occasions.filter(function (x) { return x.id === S.occ; })[0];
    return o && o.id !== 'any' ? o.emoji + ' ' + o.label : '';
  }
  var TIMES = [
    [10, '⚡', 'Quick', '~10 min · a round or two'], [20, '🔥', 'Good while', '~20 min · a proper session'],
    [30, '🌙', 'All night', '30+ min · settle in']
  ];

  // PWA install button (Chrome / Android)
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installEvt = e;
    var hl = A.$('#homelinks'); if (hl) hl.hidden = false;
  });

  /* ---------------- home ---------------- */
  A.showHome = function () {
    A.cur = null;
    // three floaters, kept in the top and bottom bands so they never sit on the text
    var fl = [['🕵️', '5%', '1%', 44, 7, 0], ['💣', '80%', '2%', 46, 8, -2], ['🧩', '84%', '86%', 40, 7.5, -3]];
    var names = A.games.map(function (g) { return '<span>' + g.emoji + ' ' + A.esc(g.name) + '</span>'; }).join('');
    var saved = A.nightSaved();

    A.render(
      '<div class="home"><div class="floaters">' + fl.map(function (f) {
        return '<span class="fl" style="--x:' + f[1] + ';--y:' + f[2] + ';--s:' + f[3] + 'px;--d:' + f[4] + 's;--dl:' + f[5] + 's">' + f[0] + '</span>';
      }).join('') + '</div>' +
      '<h1 class="logo xl" aria-label="AATAA"><span>A</span><span>A</span><span class="tbl">T</span><span>A</span><span>A</span></h1>' +
      '<p class="mnemonic">All About The <b>Adda</b>, Always</p>' +
      '<p class="tagline">Bored? Don’t know what to do? <b>AATAA shuru.</b></p>' +
      '<p class="sub">We’ll pick the games and run them from one phone.</p>' +
      '<button class="btn primary big glow" id="start" style="max-width:340px"><span>AATAA shuru!</span><i class="arr" aria-hidden="true">→</i></button>' +
      (saved ? '<button class="btn ghost slim" id="resume" style="max-width:340px">🌙 Resume Game Night · game ' + (saved.d.idx + 1) + ' of ' + saved.plan.length + '</button>' : '') +
      (S.ready ? '<button class="btn ghost slim" id="again" style="max-width:340px">⚡ Same crowd as last time · ' + S.players.length + ' people</button>' : '') +
      '<button class="bc-entry" id="bc-arena" style="max-width:340px">🐂 <b>Bulls &amp; Cows</b><span>Online Arena · 2–8 phones</span></button>' +
      (S.ready ? A.champBanner() : '') + A.progPill() +
      '<p class="trust"><span>' + A.games.length + ' games</span><i></i><span>No sign-up</span><i></i><span>Works offline</span>' +
      (A.streak() >= 2 ? '<i></i><span class="hot">🔥 ' + A.streak() + '-day streak</span>' : '') + '</p>' +
      '<p class="homelinks"><button class="link" id="account"><span data-acct-icon>' + (A.auth ? A.auth.icon() : '👤') + '</span> <span data-acct-label>' + (A.auth ? A.auth.label() : 'Account & backup') + '</span></button></p>' +
      '<p class="homelinks" id="homelinks"' + (installEvt ? '' : ' hidden') + '><button class="link" id="install">⬇ Install the app</button></p>' +
      '<div class="ticker"><div class="track">' + names + names + '</div></div></div>',
      {
        '#start': function () { A.jingle(); A.leaveTo(function () { wizard(0, 'fwd'); }); },
        '#resume': function () { A.nightResume(); },
        '#lvlpill': function () { A.showCrew(); },
        '#again': function () { A.syncPlayers(); finish(); },
        '#account': function () { if (A.showAccount) A.showAccount(); },
        '#bc-arena': function () { var g = A.games.filter(function (x) { return x.id === 'bulls'; })[0]; if (g) g.start(); },
        '#install': function () { if (installEvt) { installEvt.prompt(); installEvt = null; var hl = A.$('#homelinks'); if (hl) hl.hidden = true; } }
      },
      { back: null, mode: 'home', title: 'AATAA' }
    );
    A.progCalm();
  };

  /* ---------------- wizard ---------------- */
  // let the current screen drift away for a beat before the next one arrives (instant when motion is reduced)
  A.leaveTo = function (fn) {
    var s = A.$('#app .screen');
    if (!s || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return fn();
    s.classList.add('leaving');
    A.timeout(fn, 190);
  };
  function prog(step) {
    var s = '', n = steps().length;
    for (var i = 0; i < n; i++) s += '<div class="seg' + (i <= step ? ' on' : '') + (i === step ? ' now' : '') + '"></div>';
    return '<div class="prog">' + s + '</div>';
  }
  function tile(g, v, e, title, sub, on, one) {
    return '<button class="tile' + (on ? ' on' : '') + '" data-g="' + g + '" data-v="' + v + '"><span class="ck">✓</span>' +
      (one ? '<span class="e">' + e + '</span><div><b>' + title + '</b><small>' + sub + '</small></div>'
           : '<span class="e">' + e + '</span><b>' + title + '</b><small>' + sub + '</small>') + '</button>';
  }

  A.showSetup = function () { wizard(0, 'fwd'); };

  // one tap picks the answer and glides to the next question; the Next button is still there for anyone who wants it
  var advancing = false;
  function pickAndGo(el, go) {
    A.$$('.tile').forEach(function (t) { t.classList.toggle('on', t === el); });
    A.beep(620, 45, 'triangle', 0.12); A.buzz(10);
    if (advancing) return;
    advancing = true;
    A.timeout(function () { advancing = false; go(); }, 330);
    A.cleanups.push(function () { advancing = false; });
  }

  function wizard(step, dir) {
    A.cur = null; A.syncPlayers();
    var flow = steps(), key = flow[step], last = step >= flow.length - 1;
    var body = '', next = last ? 'Find our games ✨' : 'Continue';
    var h = {};
    dir = dir || 'fwd';

    if (key === 'count') {
      body = '<div class="stagger"><h1 class="q">How many in <em>the squad?</em></h1>' +
        '<p class="mute">Everyone gets a nickname, so it’s easy to remember who’s who.</p>' +
        '<div class="count"><button class="rbtn" id="minus" aria-label="fewer">−</button><div class="numwrap"><div class="bignum" id="cnt">' + S.count + '</div><span class="numlab">people</span></div><button class="rbtn" id="plus" aria-label="more">+</button></div>' +
        '<div class="bubbles" id="plist"></div>' +
        '<div class="tweaks"><div class="trow"><span>Nicknames</span><div class="packs">' + Object.keys(A.data.packs).map(function (k) {
          var p = A.data.packs[k];
          return A.packOpen(k) ? A.chip('pack', k, p.icon + ' ' + p.label, S.pack === k)
            : '<button class="chip locked" data-g="pack" data-v="' + k + '" aria-label="' + A.esc(p.label) + ' nicknames, unlocks at level ' + p.lv + '">🔒 ' + p.label + '</button>';
        }).join('') + '<button class="chip" id="shuf">🔀 Shuffle</button></div></div>' +
        '<div class="trow"><span>Prompts in</span><div class="segctl">' + A.chip('lang', 'en', 'English', A.lang() === 'en') + A.chip('lang', 'hi', 'Hinglish', A.lang() === 'hi') + '</div></div>' +
        '<div class="trow"><span>Surprises</span><div class="segctl">' + A.chip('surp', 'on', 'On', A.surpriseOn()) + A.chip('surp', 'off', 'Off', !A.surpriseOn()) + '</div></div>' +
        '<button class="btn ghost slim" id="names">✏️ Use real names &amp; pick faces</button></div>' +
        '<p class="mute small" style="text-align:center">Tap a face to rename it. In a hurry? <button class="link" id="quick">⚡ Skip the questions</button></p></div>';
      h['#quick'] = function () { S.ready = true; A.save(); finish(); };
      h['#minus'] = function () { step0(-1); };
      h['#plus'] = function () { step0(1); };
      h['#shuf'] = function () { A.makePlayers(); draw(); };
      h['#names'] = function () { A.showNames(); };
      h['.chip[data-g="lang"]'] = function (e, el) { A.setLang(el.dataset.v); };
      h['.chip[data-g="surp"]'] = function (e, el) {
        S.surprise = el.dataset.v === 'on'; A.save();
        A.$$('.chip[data-g="surp"]').forEach(function (c) { c.classList.toggle('on', c === el); });
        A.toast(S.surprise ? '🎁 Surprises on' : 'Surprises off');
      };
      h['.chip[data-g="pack"]'] = function (e, el) {
        if (el.classList.contains('locked')) {
          var need = (A.data.packs[el.dataset.v] || {}).lv || 2;
          A.toast('🔒 Unlocks at crew level ' + need + '. Play a few games!', 2400); return;
        }
        S.pack = el.dataset.v;
        A.$$('.chip[data-g="pack"]').forEach(function (c) { c.classList.toggle('on', c === el); });
        A.makePlayers(); draw(); A.save();
      };
    } else if (key === 'who') {
      body = '<div class="stagger"><h1 class="q">How do you <em>know each other?</em></h1><p class="mute">This changes the games we pick and how personal the questions get.</p>' +
        '<div class="tiles one">' + WHO.map(function (w) { return tile('who', w[0], w[1], w[2], w[3], S.who === w[0], true); }).join('') + '</div></div>';
      h['.tile'] = function (e, el) {
        S.who = el.dataset.v; A.save();
        if (A.$$('.prog .seg').length !== steps().length) A.$('.prog').outerHTML = prog(step);   // kids skip the age step, so the bar changes length
        pickAndGo(el, function () { wizard(step + 1, 'fwd'); });
      };
    } else if (key === 'occ') {
      var occs = occFor(S.who);
      if (!occs.some(function (o) { return o.id === S.occ; })) S.occ = 'any';
      body = '<div class="stagger"><h1 class="q">What’s the <em>occasion?</em></h1><p class="mute">Optional. We’ll bring prompts and games made for that kind of night.</p>' +
        '<div class="tiles one">' + occs.map(function (o) { return tile('occ', o.id, o.emoji, o.label, o.sub, S.occ === o.id, true); }).join('') + '</div></div>';
      h['.tile'] = function (e, el) {
        S.occ = el.dataset.v; A.save();
        pickAndGo(el, function () { wizard(step + 1, 'fwd'); });
      };
    } else if (key === 'age') {
      body = '<div class="stagger"><h1 class="q">How <em>old</em> is the crowd?</h1><p class="mute">We’ll tune the prompts to your age group.</p>' +
        '<div class="tiles">' + AGES.map(function (a) { return tile('age', a[0], a[1], a[2], a[3], S.age === a[0]); }).join('') + '</div>';
      if (S.who === 'friends') {
        body += '<div class="trow"><span>🌶️ Spicy mode</span><div class="segctl">' + A.chip('spicy', 'on', 'On', A.spicyOn()) + A.chip('spicy', 'off', 'Off', !A.spicyOn()) + '</div></div>';
      }
      body += '</div>';
      h['.tile'] = function (e, el) {
        var newAge = el.dataset.v;
        var newEligible = S.who === 'friends' && (newAge === 'young' || newAge === 'adult');
        S.age = newAge; A.save();
        if (!newEligible && S.spicy) { S.spicy = false; A.toast('🌶️ Spicy mode off'); }
        if (A.$$('.prog .seg').length !== steps().length) A.$('.prog').outerHTML = prog(step);
        if (newEligible) {
          A.$$('.tile').forEach(function (t) { t.classList.toggle('on', t === el); });
          A.beep(620, 45, 'triangle', 0.12); A.buzz(10);
          // Stay on this step: user can toggle spicy, then tap Next
        } else {
          pickAndGo(el, function () { wizard(step + 1, 'fwd'); });
        }
      };
      h['.chip[data-g="spicy"]'] = function (e, el) {
        A.toggleSpicy(function (on) {
          A.$$('.chip[data-g="spicy"]').forEach(function (c) {
            c.classList.toggle('on', c.dataset.v === (on ? 'on' : 'off'));
          });
        });
      };
    } else if (key === 'vibe') {
      var canDeep = S.who === 'friends' || S.who === 'family';
      if (!canDeep) S.vibes = S.vibes.filter(function (v) { return v !== 'deep'; });
      body = '<div class="stagger"><h1 class="q">What’s the <em>vibe?</em></h1><p class="mute">Pick any. Pick none and we’ll surprise you.</p>' +
        '<div class="tiles">' + VIBES.filter(function (v) { return v[0] !== 'deep' || canDeep; }).map(function (v) { return tile('vibe', v[0], v[1], v[2], v[3], S.vibes.indexOf(v[0]) >= 0); }).join('') + '</div></div>';
      h['.tile'] = function (e, el) {
        var v = el.dataset.v, i = S.vibes.indexOf(v);
        if (i >= 0) S.vibes.splice(i, 1); else S.vibes.push(v);
        el.classList.toggle('on', i < 0); A.save();
      };
    } else {
      body = '<div class="stagger"><h1 class="q">How long <em>do you have?</em></h1><p class="mute">We’ll only suggest games that fit.</p>' +
        '<div class="tiles one">' + TIMES.map(function (t) { return tile('time', t[0], t[1], t[2], t[3], S.time === t[0], true); }).join('') + '</div></div>';
      h['.tile'] = function (e, el) {
        S.time = +el.dataset.v; A.save();
        pickAndGo(el, finish);
      };
    }
    h['#next'] = function () { if (step < steps().length - 1) wizard(step + 1, 'fwd'); else finish(); };

    A.render(prog(step) + body + '<div class="cta"><button class="btn primary big" id="next">' + next + '</button></div>', h,
      { back: function () { if (step) wizard(step - 1, 'back'); else A.showHome(); }, mode: 'app', title: 'Step ' + (step + 1) + ' of ' + flow.length, cls: 'slide-' + dir });
    if (key === 'count') draw();

    function step0(d) {
      S.count = Math.max(2, Math.min(12, S.count + d));
      var c = A.$('#cnt'); c.textContent = S.count; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
      A.syncPlayers(); draw(); A.save();
    }
    function draw() {
      var box = A.$('#plist');
      box.innerHTML = S.players.map(function (p, i) {
        return '<button class="bub" data-i="' + i + '" style="animation-delay:' + (i * 35) + 'ms"><i>' + p.emoji + '</i><span>' + A.esc(p.name) + '</span></button>';
      }).join('');
      A.$$('.bub', box).forEach(function (b) {
        b.onclick = function () {
          var p = S.players[+b.dataset.i];
          A.dialog({ title: 'Rename ' + p.name, input: p.name, max: 14, ok: 'Save', onOk: function (n) {
            if (n && n.trim()) { p.name = n.trim().slice(0, 14); draw(); A.save(); }
          } });
        };
      });
    }
  }

  function finish() {
    A.keepAwake(); A.jingle(); A.seen = [];
    S.ready = true; A.save();
    var vibes = S.vibes.length ? S.vibes.map(A.vibeLabel).join(' + ') : 'surprise me';
    var t = S.time >= 30 ? '30+ min' : S.time + ' min';
    var faces = S.players.slice(0, 5).map(function (p, i) { return '<i style="animation-delay:' + (i * 90) + 'ms">' + p.emoji + '</i>'; }).join('');
    var lines = ['Counting heads…', 'Reading the vibe…', 'Dealing your games…'];
    A.render('<div class="center reading"><div class="orbit"><div class="ring"></div><div class="core"><span>🎲</span></div></div>' +
      '<h2 id="rline">' + lines[0] + '</h2>' +
      '<div class="faces">' + faces + '</div>' +
      '<p class="mute small">' + S.players.length + ' people · ' + A.esc(vibes) + ' · ' + t + '</p>' +
      '<div class="meter"><b></b></div></div>',
      {}, { back: null, mode: 'home', title: 'AATAA' });
    var faceset = ['🎲', '🕵️', '💣', '🎭'], k = 0;
    [1, 2].forEach(function (i) {
      A.timeout(function () {
        var l = A.$('#rline'), c = A.$('.core span');
        if (l) { l.textContent = lines[i]; l.classList.remove('swap'); void l.offsetWidth; l.classList.add('swap'); }
        if (c) c.textContent = faceset[i];
        A.beep(520 + i * 160, 50, 'triangle', 0.1);
      }, i * 520);
    });
    A.timeout(function () { A.newPicks(); }, 1600);
  }

  /* ---------------- lineup ---------------- */
  A.newPicks = function () {
    A.picks = A.recommend(); A.sessionPlayed = [];
    A.picks.forEach(function (x) { if (A.seen.indexOf(x.g.id) < 0) A.seen.push(x.g.id); });
    A.showPicks();
  };

  function fav(id) {
    var on = A.isFav(id);
    return '<span class="favbtn' + (on ? ' on' : '') + '" role="button" aria-label="Favourite" data-fav="' + id + '">' + (on ? '♥' : '♡') + '</span>';
  }

  /* "See more games": extra compatible games beyond the 3-game lineup */
  A.showMoreGames = function (back) {
    A.cur = null;
    var extras = A.moreGames ? A.moreGames() : [];
    var grid = extras.length ? '<div class="moregrid">' + extras.map(function (x) {
      var g = x.g, ac = A.accentFor(g.id);
      return '<div class="morecard" style="--a1:' + ac[0] + ';--a2:' + ac[1] + '">' +
        '<div class="row"><div class="gem sm">' + g.emoji + '</div><div><h2>' + A.esc(g.name) + '</h2>' +
        '<p class="mute small">' + A.esc(A.gameTagline(g)) + '</p></div></div>' +
        '<p class="why">' + A.esc(x.role.note) + '</p>' +
        '<div class="pickbtns"><button class="btn primary" data-play="' + g.id + '">Let’s play</button></div></div>';
    }).join('') + '</div>' : '<p class="mute">No more games fit this crowd right now. Try changing the crowd or time.</p>';
    function goBack() { if (back) back(); else A.showPicks(); }
    A.render(
      '<div class="introhero" style="align-items:flex-start;text-align:left"><p class="eyebrow">More games</p>' +
      '<h1>More for <span class="grad">your crowd</span></h1>' +
      '<p class="mute">Fresh picks that fit this crowd, beyond your 3-game lineup.</p></div>' +
      grid +
      '<div class="stack"><button class="btn ghost" id="backpicks">← Back to lineup</button></div>',
      {
        '#backpicks': goBack,
        '[data-play]': function (e, el) { A.intro(A.games.filter(function (g) { return g.id === el.dataset.play; })[0]); }
      },
      { back: goBack, title: 'More games', mode: 'app' }
    );
    A.progCalm();
  };

  A.showPicks = function () {
    // while a Game Night is running, "back to games" means "that game is over"
    if (A.night && A.night.active && A.night.pending) return A.nightAfterGame();
    A.cur = null;
    if (!A.picks) return A.showHome();
    var n = S.players.length;
    var plan = A.nightPlan = A.planNight();
    var planMins = plan.reduce(function (t, g) { return t + (g.mins[0] + g.mins[1]) / 2; }, 0);
    var nightCard = plan.length < 2 ? '' :
      '<div class="nightcard"><div class="row"><div class="gem sm">🌙</div><div><p class="eyebrow">New · let AATAA host</p><h2 style="margin:0">Run the whole night</h2></div></div>' +
      '<p class="why">Hands-free: AATAA runs ' + plan.length + ' games one after another (about ' + Math.round(planMins / 5) * 5 + ' min), keeps one scoreboard and crowns a champion.</p>' +
      '<div class="chain">' + plan.map(function (g) { return '<span>' + g.emoji + '</span>'; }).join('<i>›</i>') + '</div>' +
      '<button class="btn primary" id="night">🌙 Start Game Night</button></div>';
    var personalCount = S.players.filter(function (p) { return p.fact; }).length;
    var cards = A.picks.map(function (x, i) {
      var g = x.g, ac = A.accentFor(g.id);
      return '<div class="stepcard" style="--a1:' + ac[0] + ';--a2:' + ac[1] + '"><div class="num">' + (i + 1) + '</div>' +
        '<div class="pick"><span class="ribbon">' + x.role.label + '</span>' + fav(g.id) +
        '<div class="row"><div class="gem">' + g.emoji + '</div><div><h2>' + A.esc(g.name) + '</h2><p class="mute small">' + A.esc(A.gameTagline(g)) + '</p></div></div>' +
        '<div class="meta"><span>👥 ' + g.min + '–' + g.max + '</span><span>⏱ ~' + g.mins[0] + '–' + g.mins[1] + ' min</span></div>' +
        '<p class="why"><b>' + A.esc(x.why) + '.</b> ' + A.esc(x.role.note) + '</p>' +
        '<div class="pickbtns"><button class="btn primary" data-play="' + g.id + '">Let’s play</button>' +
        '<button class="btn ghost swap" data-swap="' + i + '" aria-label="Swap ' + A.esc(g.name) + ' for another game">🔄 Swap game</button></div></div></div>';
    }).join('');

    function gtile(g) {
      var ac = A.accentFor(g.id);
      return '<button class="gtile" data-play="' + g.id + '" style="--a1:' + ac[0] + ';--a2:' + ac[1] + '"><span class="gem">' + g.emoji + '</span><b>' + A.esc(g.name) + '</b>' + fav(g.id) + '</button>';
    }
    var fits = A.games.filter(function (g) { return !g.online && A.fits(g); });
    var favGames = fits.filter(function (g) { return A.isFav(g.id); });
    var all = (favGames.length ? '<p class="label" style="grid-column:1/-1;margin:4px 0 0">⭐ Your favourites</p>' + favGames.map(gtile).join('') + '<p class="label" style="grid-column:1/-1;margin:8px 0 0">All games</p>' : '') +
      fits.map(gtile).join('');

    var d = A.daily(), dac = A.accentFor(d.game.id);
    var daily = '<div class="daily" style="--a1:' + dac[0] + ';--a2:' + dac[1] + '"><div class="row"><div class="gem sm">' + d.game.emoji + '</div>' +
      '<div><p class="eyebrow">🔥 AATAA of the day</p><h2 style="margin:0">' + A.esc(d.game.name) + '</h2></div></div>' +
      '<p class="why"><b>Today’s twist:</b> ' + A.esc(d.twist) + '</p>' +
      '<button class="btn ghost" data-play="' + d.game.id + '">Play it with the twist</button></div>';

    A.render(
      '<div class="introhero" style="align-items:flex-start;text-align:left"><p class="eyebrow">Tonight · ' + n + ' ' + (WHO_LABEL[S.who] || 'people') + (occLabel() ? ' · ' + A.esc(occLabel()) : '') + '</p>' +
      '<h1>Your <span class="grad">lineup</span></h1>' +
      '<p class="mute"><b>Start at #1</b> and work down: warm-up, main event, wildcard. Don’t fancy one? Tap Swap.</p></div>' +
      A.champBanner() +
      '<div class="lineup">' + cards + '</div>' +
      '<button class="btn ghost big seemore" id="moregames"><span>See more games</span><i class="arr" aria-hidden="true">→</i></button>' +
      (nightCard || daily ? '<p class="label" style="margin:6px 0 -4px">Or try something different</p>' : '') +
      nightCard +
      daily +
      '<div class="stack"><button class="btn ghost" id="other">🔀 Shuffle the lineup</button>' +
      (S.who === 'strangers' || S.who === 'kids' ? '' : '<button class="btn ghost" id="personal">✍️ Add inside jokes' + (personalCount ? ' · ' + personalCount + ' added' : '') + '</button>') +
      (A.crewHasStats() ? '<button class="btn ghost" id="crew">🏆 Our crew’s hall of fame</button>' : '') +
      '<button class="btn ghost" id="edit">⚙️ Change the crowd</button>' +
      '<button class="btn ghost" id="invite">Invite friends to AATAA</button></div>' +
      '<details class="all"><summary>Browse all games for ' + n + ' people</summary><div class="gamegrid">' + all + '</div></details>' +
      '<p class="foot small"><button class="link" id="resetmem">♻️ Show me prompts I’ve already seen again</button></p>',
      {
        '#night': function () { A.jingle(); A.nightStart(A.nightPlan); },
        '#personal': function () { A.showPersonal(); },
        '#crew': function () { A.showCrew(); },
        '#resetmem': function () { A.resetMemory(); A.toast('Fresh start: all prompts are new again'); },
        '[data-fav]': function (e, el) {
          e.stopPropagation();
          var id = el.dataset.fav, on = A.toggleFav(id);
          A.$$('[data-fav="' + id + '"]').forEach(function (b) { b.textContent = on ? '♥' : '♡'; b.classList.toggle('on', on); });
          A.toast(on ? 'Added to favourites ♥' : 'Removed from favourites');
        },
        '[data-play]': function (e, el) { A.intro(A.games.filter(function (g) { return g.id === el.dataset.play; })[0]); },
        '[data-swap]': function (e, el) {
          if (A.swap(+el.dataset.swap)) { A.toast('Swapped 🔄'); A.showPicks(); } else A.toast('No other game fits this crowd');
        },
        '#other': function () { A.newPicks(); },
        '#moregames': function () { A.showMoreGames(); },
        '#edit': function () { wizard(0); },
        '#invite': function () { A.showInvite(); }
      },
      { back: function () { wizard(steps().length - 1, 'back'); }, title: 'Tonight', mode: 'app' }
    );
    A.tip('lineup', 'Tap “Let’s play” on #1 to begin. You can change the crowd or swap games any time.');
    A.progCalm();
  };

  /* ---------------- how to play ---------------- */
  A.intro = function (g) {
    if (A.stats) A.stats.opened(g.id);
    A.cur = null;
    var n = S.players.length, fitsN = n >= g.min && n <= g.max;
    var faces = S.players.slice(0, 8).map(function (p) { return '<i title="' + A.esc(p.name) + '">' + p.emoji + '</i>'; }).join('') + (n > 8 ? '<em>+' + (n - 8) + '</em>' : '');
    A.render(
      '<div class="introhero stagger"><div class="bigav gem2"><span class="halo"></span>' + g.emoji + '</div><h1>' + A.esc(g.name) + '</h1>' +
      '<p class="mute">' + A.esc(A.gameTagline(g)) + '</p>' +
      '<div class="meta"><span>👥 ' + g.min + '–' + g.max + '</span><span>⏱ ~' + g.mins[0] + '–' + g.mins[1] + ' min</span>' +
      (fitsN ? '<span class="okfit">✓ Fits your ' + n + '</span>' : '') + '</div></div>' +
      '<div class="card howto"><h3>How to play</h3><ol class="steps"' + (A.lang() === 'hi' ? ' data-hi-skip' : '') + '>' + A.gameRules(g).map(function (r) { return '<li><span>' + r + '</span></li>'; }).join('') + '</ol></div>' +
      '<div class="whoplay"><div class="faces2">' + faces + '</div><span>' + n + ' playing tonight</span></div>' +
      '<div class="cta"><button class="btn primary big glow" id="start">Start game</button></div>',
      { '#start': function () { A.cur = g; A.joinHook = null; A.leaveHook = null; if (A.night && A.night.active) A.night.pending = true; A.jingle(); A.recordPlay(); if (A.stats) A.stats.started(g.id); A.crewPlay(); A.progStart(g.id); A.sessionPlayed.push(g.id); g.start();
          A.tip('pause', 'Tap ⏸ at the top any time to pause the timers or re-read the rules.', 1800); } },
      { back: function () { if (A.night && A.night.active) A.nightHub(); else A.showPicks(); }, title: 'How to play', accentId: g.id, mode: 'app' }
    );
  };

  /* ---------------- real names (optional: nicknames are the default) ---------------- */
  A.showNames = function () {
    A.cur = null;
    var fields = S.players.map(function (p, i) {
      return '<label class="field"><span class="who namepick"><button type="button" class="avbtn" data-i="' + i + '" aria-label="Change face for player ' + (i + 1) + '">' + p.emoji + '</button>' +
        '<small>Player ' + (i + 1) + ' · tap the face to change it</small></span>' +
        '<input type="text" maxlength="14" data-i="' + i + '" value="' + A.esc(p.name) + '" placeholder="' + A.esc(p.name) + '" autocomplete="off"></label>';
    }).join('');
    A.render(
      '<div class="introhero" style="align-items:flex-start;text-align:left"><p class="eyebrow">Make it yours</p>' +
      '<h1>What should we <span class="grad">call everyone?</span></h1>' +
      '<p class="mute">People love seeing their own name on the screen. Type real names, pick a face for each person, or leave a nickname as it is.</p></div>' +
      '<div class="stack">' + fields + '</div>' +
      '<div class="cta"><button class="btn primary big" id="savenames">Lock in the squad 🎉</button></div>',
      {
        '.avbtn': function (e, el) {
          var p = S.players[+el.dataset.i], next = A.avatarChoices(S.players)[0];
          if (!next) return;
          p.emoji = next; el.textContent = next; A.beep(660, 50); A.buzz(15);
        },
        '#savenames': function () {
          var seen = {};
          A.$$('input[data-i]').forEach(function (inp) {
            var v = inp.value.trim().slice(0, 14), p = S.players[+inp.dataset.i];
            if (!v || seen[v.toLowerCase()]) return;          // empty or duplicate: keep the old name
            seen[v.toLowerCase()] = 1; p.name = v;
          });
          A.save(); wizard(0);
          A.toast('Squad locked in! 🎉 ' + S.players.slice(0, 4).map(function (p) { return p.emoji + ' ' + p.name; }).join(', ') + (S.players.length > 4 ? '…' : ''));
          A.sfx('win');
        }
      },
      { back: function () { wizard(0); }, title: 'Real names', mode: 'app' }
    );
  };

  /* ---------------- make it personal ---------------- */
  A.showPersonal = function () {
    A.cur = null;
    var fields = S.players.map(function (p, i) {
      return '<label class="field"><span class="who">' + A.who(p) + '<small> is most likely to…</small></span>' +
        '<input type="text" maxlength="60" data-i="' + i + '" placeholder="e.g. forget their own birthday" value="' + A.esc(p.fact || '') + '"></label>';
    }).join('');
    A.render(
      '<div class="introhero" style="align-items:flex-start;text-align:left"><p class="eyebrow">Optional · one minute</p>' +
      '<h1>Make it <span class="grad">personal</span></h1>' +
      '<p class="mute">Finish the sentence for each friend. AATAA will quietly slip these inside jokes into “Who’s Most Likely To” and Truth or Dare.</p></div>' +
      '<div class="stack">' + fields + '</div>' +
      '<div class="stack"><button class="btn ghost" id="suggest">🎲 Fill the empty ones with ideas</button>' +
      '<button class="btn primary big" id="save">Save</button></div>',
      {
        '#suggest': function () {
          var ideas = A.deck(A.data.likely), k = 0;
          A.$$('input[data-i]').forEach(function (inp) { if (!inp.value.trim()) inp.value = ideas[k++ % ideas.length]; });
        },
        '#save': function () {
          var n = 0;
          A.$$('input[data-i]').forEach(function (inp) {
            var v = inp.value.trim().replace(/^(is )?most likely to\s*/i, '').slice(0, 60);
            S.players[+inp.dataset.i].fact = v; if (v) n++;
          });
          A.save();
          A.toast(n ? n + ' inside joke' + (n > 1 ? 's' : '') + ' saved ✍️' : 'Cleared');
          A.showPicks();
        }
      },
      { back: function () { A.showPicks(); }, title: 'Make it personal', mode: 'app' }
    );
  };

  /* ---------------- Game Night ---------------- */
  // builds an ordered ladder of games (warm-up → main → wildcard) that fits the time you have
  A.planNight = function () {
    var keep = A.seen.slice(), pool = [], ids = {};
    A.seen = [];
    for (var r = 0; r < 2; r++) {
      var picks = A.recommend();
      picks.forEach(function (x) { if (!ids[x.g.id]) { ids[x.g.id] = 1; pool.push(x.g); } });
      A.seen = pool.map(function (g) { return g.id; });
    }
    A.seen = keep;
    var count = S.time <= 10 ? 2 : S.time <= 20 ? 4 : 5;
    pool = pool.map(function (g, i) { return { g: g, i: i }; })
      .sort(function (a, b) { return a.g.energy - b.g.energy || a.i - b.i; }).map(function (x) { return x.g; });
    while (pool.length > count) {
      var tiers = {};
      pool.forEach(function (g) { tiers[g.energy] = (tiers[g.energy] || 0) + 1; });
      var worst = Object.keys(tiers).sort(function (a, b) { return tiers[b] - tiers[a] || a - b; })[0];
      for (var k = pool.length - 1; k >= 0; k--) if (String(pool[k].energy) === worst) { pool.splice(k, 1); break; }
    }
    return pool;
  };

  A.nightStart = function (plan) {
    A.night = { active: true, plan: plan, idx: 0, pts: S.players.map(function () { return 0; }), pending: false, awarded: -1, autoDone: false, played: [], t0: Date.now() };
    A.nightHub();
  };

  // Game Night survives a reload or a crashed tab: the plan and scoreboard are kept on this phone for 12 hours
  var NKEY = 'aataa.night';
  A.nightSave = function () {
    var N = A.night;
    try {
      if (!N || !N.active) return localStorage.removeItem(NKEY);
      var idx = N.awarded === N.idx ? N.idx + 1 : N.idx;          // a game already scored counts as played
      localStorage.setItem(NKEY, JSON.stringify({ t: Date.now(), plan: N.plan.map(function (g) { return g.id; }), idx: idx, pts: N.pts, played: N.played || [], t0: N.t0 || 0,
        names: S.players.map(function (p) { return p.name; }) }));
    } catch (e) {}
  };
  A.nightClear = function () { try { localStorage.removeItem(NKEY); } catch (e) {} };
  A.nightSaved = function () {
    try {
      var d = JSON.parse(localStorage.getItem(NKEY) || 'null');
      if (!d || Date.now() - d.t > 12 * 36e5 || d.names.length !== S.players.length) return null;
      var plan = d.plan.map(function (id) { return A.games.filter(function (g) { return g.id === id; })[0]; }).filter(Boolean);
      if (plan.length !== d.plan.length || d.idx >= plan.length) return null;
      return { d: d, plan: plan };
    } catch (e) { return null; }
  };
  A.nightResume = function () {
    var s = A.nightSaved(); if (!s) return A.showHome();
    s.d.names.forEach(function (n, i) { S.players[i].name = n; });
    S.ready = true; A.keepAwake();
    A.night = { active: true, plan: s.plan, idx: s.d.idx, pts: s.d.pts, pending: false, awarded: -1, autoDone: false, played: s.d.played || [], t0: s.d.t0 || 0 };
    A.nightHub();
  };

  function standings(N, limit) {
    var rows = S.players.map(function (p, i) { return { p: p, s: N.pts[i] }; }).sort(function (a, b) { return b.s - a.s; });
    return '<ol class="board">' + rows.slice(0, limit || 5).map(function (r, i) {
      return '<li><span class="m">' + (['🥇', '🥈', '🥉'][i] || (i + 1)) + '</span><span class="nm">' + A.who(r.p) + '</span><span class="pts">' + r.s + ' pts</span></li>';
    }).join('') + '</ol>';
  }

  A.nightHub = function () {
    var N = A.night; A.cur = null; A.joinHook = null; A.leaveHook = null;
    if (!N || !N.active) return A.showPicks();
    if (N.idx >= N.plan.length) return A.nightFinal();
    A.nightSave();
    var g = N.plan[N.idx], ac = A.accentFor(g.id);
    var dots = N.plan.map(function (x, i) {
      return '<span class="dot' + (i < N.idx ? ' done' : i === N.idx ? ' now' : '') + '">' + x.emoji + '</span>';
    }).join('<i>›</i>');
    var any = N.pts.some(function (v) { return v > 0; });
    A.render(
      '<div class="introhero" style="align-items:flex-start;text-align:left"><p class="eyebrow">🌙 Game night · game ' + (N.idx + 1) + ' of ' + N.plan.length + '</p>' +
      '<h1>' + (N.idx === 0 ? A.L('Let’s <span class="grad">begin</span>', 'Chalo <span class="grad">shuru karein</span>') : A.L('Up <span class="grad">next</span>', 'Ab <span class="grad">agla</span>')) + '</h1></div>' +
      '<div class="chain big">' + dots + '</div>' + A.twistBar() +
      '<div class="pick" style="--a1:' + ac[0] + ';--a2:' + ac[1] + '"><span class="ribbon">Game ' + (N.idx + 1) + '</span>' +
      '<div class="row"><div class="gem">' + g.emoji + '</div><div><h2>' + A.esc(g.name) + '</h2><p class="mute small">' + A.esc(A.gameTagline(g)) + '</p></div></div>' +
      '<div class="meta"><span>👥 ' + g.min + '–' + g.max + '</span><span>⏱ ~' + g.mins[0] + '–' + g.mins[1] + ' min</span></div>' +
      '<button class="btn primary big" id="go">Start ' + A.esc(g.name) + '</button></div>' +
      (any ? '<div class="card"><h3>🏆 Night scoreboard</h3>' + standings(N, 5) + '</div>' : '') +
      '<div class="stack"><button class="btn ghost" id="skip">Skip this game</button>' + A.addPlayerBtn() + '<button class="btn ghost" id="end">End the night now</button></div>',
      {
        '#addp': function () { A.addPlayer(function () { A.nightHub(); }); },
        '#go': function () { A.intro(g); },
        '#skip': function () { N.idx++; A.nightHub(); },
        '#end': function () { N.idx = N.plan.length; A.nightHub(); }
      },
      { back: function () {
          A.dialog({ title: 'Leave Game Night?', text: 'The night scoreboard will be lost.', ok: 'Leave', cancel: 'Stay', danger: true,
            onOk: function () { A.night = null; A.nightClear(); A.showPicks(); } });
        }, title: 'Game night', mode: 'app', accentId: g.id }
    );
    if (!N._noSay) A.say(N.idx === 0 ? 'Welcome to game night. First up: ' + g.name : 'Up next: ' + g.name);
    A.surpriseNight();
    A.progCalm();
  };

  // runs when a game ends inside a night: award points (or ask who starred) and move on
  A.nightAfterGame = function () {
    var N = A.night; N.pending = false; A.cur = null;
    if (N.autoDone) { N.autoDone = false; N.idx++; return A.nightHub(); }
    var g = N.plan[N.idx];
    N.played = N.played || []; if (g && N.played.indexOf(g.id) < 0) N.played.push(g.id);
    A.render(
      '<div class="center"><div class="bigav">⭐</div><h1>Who starred in ' + A.esc(g.name) + '?</h1>' +
      '<p class="mute">Tap the MVP for +3 points on the night scoreboard.</p>' +
      '<div class="pgrid">' + A.pchips(S.players) + '</div>' +
      '<button class="btn ghost" id="skip">Nobody / skip</button></div>',
      {
        '.pchip': function (e, el) {
          var k = +el.dataset.i, mv = A.twistMult(); N.pts[k] += 3 * mv; A.toast('🌙 ' + S.players[k].name + ' +' + 3 * mv);
          N.idx++; A.nightHub();
        },
        '#skip': function () { N.idx++; A.nightHub(); }
      },
      { back: null, title: 'Game night', mode: 'app' }
    );
  };

  A.nightFinal = function () {
    var N = A.night; A.cur = null;
    N.active = false; A.nightClear();
    A.results({
      title: 'Champion of the night', emoji: '🏆', scores: N.pts, unit: 'pts', noNight: true, crewKind: 'night',
      againLabel: 'Start another night', homeLabel: 'Back to the lineup',
      titles: [['Night Champion', 'Ruler of the Room', 'Main Character Tonight', 'Undisputed King/Queen'],
               ['Always Fun to Have', 'Still Here for the Snacks', 'Winning Hearts Instead', 'Rematch Pending']],
      line: function (rows) { return rows[0].s ? A.esc(rows[0].p.name) + ' takes the crown tonight. Everyone else: see you next weekend.' : 'No points tonight. A peaceful night.'; },
      again: function () { A.nightStart(A.planNight()); },
      home: function () { A.night = null; A.showPicks(); },
      // the shareable recap card for the group chat
      recap: function (res) {
        var champ = res.rows[0], c = A.crewGet().champ;
        var played = (N.played || []).map(function (id) { return A.games.filter(function (g) { return g.id === id; })[0]; }).filter(Boolean);
        var mins = N.t0 && Date.now() - N.t0 < 12 * 36e5 ? Math.max(1, Math.round((Date.now() - N.t0) / 60000)) : 0;
        return { rows: res.rows, badges: res.badges, games: played.length ? played : N.plan.slice(0, 1), mins: mins,
                 streak: c && champ.s > 0 && c.name.toLowerCase() === champ.p.name.toLowerCase() ? (c.streak || 1) : 1 };
      }
    });
  };

  /* ---------------- boot ---------------- */
  A.load();
  A.$('#snd').textContent = S.sound ? '🔊' : '🔇';
  A.$('#snd').onclick = function () {
    S.sound = !S.sound; A.save();
    A.$('#snd').textContent = S.sound ? '🔊' : '🔇';
    A.unlockAudio();
  };
  A.$('#pause').onclick = function () { A.showPause(); };
  A.$('#lang').onclick = function () {
    A.setLang(A.lang() === 'hi' ? 'en' : 'hi');
    A.toast(A.lang() === 'hi' ? '🇮🇳 Hinglish on' : 'English on');
  };
  var invb = A.$('#inv');
  if (invb) invb.onclick = function () { A.showInvite(); };
  // host voice: reads prompts aloud (hidden if the browser has no speech support)
  var vb = A.$('#voice');
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) vb.hidden = true;
  vb.classList.toggle('off', !S.voice);
  vb.onclick = function () {
    S.voice = !S.voice; A.save();
    vb.classList.toggle('off', !S.voice);
    A.toast(S.voice ? '🗣️ Host voice on' : 'Host voice off');
    if (S.voice) A.say('Host voice on. I will read the prompts out loud.'); else A.hush();
  };
  A.showHome();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    // if a phone already ran an older version, tell it when the new one is ready (never reload mid-game on its own)
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || A.$('#upd')) return;
      var b = document.createElement('button');
      b.id = 'upd'; b.textContent = '✨ New version ready · tap to refresh';
      b.onclick = function () { location.reload(); };
      document.body.appendChild(b);
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reg.update().catch(function () {}); });
      }).catch(function () {});
    });
  }
})();
