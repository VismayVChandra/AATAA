(function () {
  'use strict';
  var A = window.AATAA;

  A.games.push({
    id: 'forbidden', name: 'Don’t Say It', emoji: '🚫',
    tagline: 'Make friends guess the word, without saying the banned ones.',
    min: 3, max: 12, mins: [10, 30], tags: ['funny', 'brainy', 'active'], energy: 3,
    rules: [
      'One player is up. The phone shows a <b>secret word</b> and <b>4 banned words</b>. Only they look at the screen.',
      'They describe the word out loud so friends guess it, <b>without saying the word or any banned word</b>. Slip up and friends shout <b>BUZZ!</b>',
      'Tap ✓ when it’s guessed, ⏭ to skip, 🚫 when they slipped (−1). Beat the clock, then pass the phone. Highest score wins.'
    ],
    start: function () {
      var players = A.S.players, n = players.length;
      var opts = { secs: 60 };
      var themed = (A.data.forbiddenOcc || {})[A.occ()] || [];            // cards written for the picked occasion come up early
      var cards = A.occMix(A.unseenFirst('forbidden', A.data.forbidden.concat(themed)), function (c) { return themed.indexOf(c) >= 0; }), ci = 0;
      var scores, turn;
      // a friend walks in: they play from the next round, which starts again from the first player
      A.joinHook = function () { n = players.length; if (scores) A.fit(scores); turn = 0; };
      A.leaveHook = function (i) { n = players.length; if (scores) scores.splice(i, 1); turn = 0; };

      function nextCard() {
        if (ci >= cards.length) { cards = A.shuffle(cards); ci = 0; }
        var c = cards[ci++]; A.mark('forbidden', c); return c;
      }

      function setup() {
        A.render('<div class="center left"><p class="eyebrow">Don’t Say It</p>' +
          '<div class="card" style="width:100%"><h3>Seconds per turn</h3><div class="chips">' +
          [45, 60, 90].map(function (s) { return A.chip('secs', s, s + 's', opts.secs === s); }).join('') + '</div>' +
          '<p class="mute small" style="margin-top:8px">Everyone gets one turn. Friends are the referees: they shout BUZZ if a banned word slips out.</p></div>' +
          '<button class="btn primary big" id="go">Start</button></div>',
          { '.chip': A.chipHandler(opts), '#go': function () { scores = players.map(function () { return 0; }); turn = 0; intro(); } });
      }

      function intro() {
        var p = players[turn % n];
        A.render('<div class="center"><p class="eyebrow">Turn ' + (turn + 1) + ' of ' + n + '</p><div class="bigav">' + p.emoji + '</div><h1>' + A.esc(p.name) + ' is up!</h1>' +
          '<p class="mute">Only ' + A.esc(p.name) + ' looks at the screen. Describe the word so friends can guess it. No banned words, no spelling it, no “sounds like”.</p>' +
          '<button class="btn primary big" id="ready">I’m ready</button></div>',
          { '#ready': function () { count(p); } });
        A.say(p.name + ' is up.');
      }

      function count(p) {
        A.render('<div class="center"><div class="cd" id="cd">3</div><p class="mute">Get ready, ' + A.esc(p.name) + '!</p></div>');
        A.countdown(A.$('#cd'), 3, function () { play(p); });
      }

      function play(p) {
        var got = [], skipped = [], buzzed = [], card = nextCard();
        A.render('<div class="center" style="justify-content:flex-start;gap:12px">' +
          '<div class="ring" id="ring"><div class="timer" id="t">' + opts.secs + '</div></div>' +
          '<div class="tag" id="sc">✓ <b id="gn">0</b> · 🚫 <b id="bz">0</b></div>' +
          '<div class="word big" id="w"></div>' +
          '<div class="banned" id="bn"></div>' +
          '<div class="row2"><button class="btn good big" id="ok">✓ Got it</button><button class="btn skip big" id="pass">⏭ Skip</button></div>' +
          '<button class="btn danger" id="buzz">🚫 Buzzed (−1)</button></div>',
          { '#ok': correct, '#pass': skip, '#buzz': buzz });

        function show() {
          A.$('#w').textContent = card.t;
          A.$('#bn').innerHTML = '<small>Don’t say</small>' + card.x.map(function (b) { return '<span>' + A.esc(b) + '</span>'; }).join('');
          A.$('#gn').textContent = got.length; A.$('#bz').textContent = buzzed.length;
        }
        function flash(cls) { var w = A.$('#w'); w.classList.remove('flash-ok', 'flash-no'); void w.offsetWidth; w.classList.add(cls); }
        function correct() { got.push(card.t); A.beep(880, 120); A.buzz(40); card = nextCard(); show(); flash('flash-ok'); }
        function skip() { skipped.push(card.t); A.beep(300, 120); card = nextCard(); show(); flash('flash-no'); }
        function buzz() { buzzed.push(card.t); A.beep(180, 260, 'sawtooth'); A.buzz([60, 40, 60]); card = nextCard(); show(); flash('flash-no'); }
        show();

        A.clock(opts.secs, function (s) {
          var t = A.$('#t'), rg = A.$('#ring'); if (!t || !rg) return;
          t.textContent = s;
          rg.style.setProperty('--p', s / opts.secs * 100 + '%');
          if (s <= 10 && s > 0) { t.classList.add('low'); rg.classList.add('low'); A.beep(700, 60); }
        }, function () { A.beep(300, 600, 'sawtooth'); A.buzz(400); summary(p, got, skipped, buzzed); });
      }

      function summary(p, got, skipped, buzzed) {
        var gain = Math.max(0, got.length - buzzed.length);
        scores[turn % n] += gain;
        var more = (turn + 1) % n !== 0;
        function wl(arr, cls) { return arr.length ? '<div class="wlist">' + arr.map(function (w) { return '<span class="' + cls + '">' + A.esc(w) + '</span>'; }).join('') + '</div>' : '<p class="mute small">—</p>'; }
        A.render('<div class="center" style="justify-content:flex-start"><p class="eyebrow">Time’s up!</p>' +
          '<h1>' + A.esc(p.name) + ' scored ' + gain + '</h1>' +
          '<div class="card" style="width:100%;text-align:left"><h3>✓ Guessed (' + got.length + ')</h3>' + wl(got, 'ok') +
          '<h3 style="margin-top:12px">🚫 Slipped (' + buzzed.length + ')</h3>' + wl(buzzed, 'bad') +
          '<h3 style="margin-top:12px">⏭ Skipped (' + skipped.length + ')</h3>' + wl(skipped, '') + '</div>' +
          '<button class="btn primary big" id="next">' + (more ? 'Next player →' : 'See scores →') + '</button></div>',
          {
            '#next': function () {
              turn++;
              if (more) return intro();
              A.results({
                title: 'Word wizards', emoji: '🚫', scores: scores, unit: 'pts', againLabel: 'Another round',
                titles: [['Master of Words', 'Walking Thesaurus', 'Clue King/Queen', 'Dictionary With Legs'],
                         ['Tongue Tied', 'Said the Forbidden Word', 'Lost For Words', 'Silent Film Extra']],
                line: function (rows) { return rows[0].s ? A.esc(rows[0].p.name) + ' described their way to the top.' : 'Nobody scored. The words won.'; },
                again: function () { scores = players.map(function () { return 0; }); turn = 0; intro(); }
              });
            }
          });
      }

      setup();
    }
  });
})();
