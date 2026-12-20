(function () {
  'use strict';
  var A = window.AATAA;

  A.games.push({
    id: 'whoami', name: 'Who Am I?', emoji: '🤔',
    tagline: 'Phone on your forehead. Everyone else sees who you are. You have to guess!',
    min: 2, max: 12, mins: [10, 30], tags: ['active', 'funny', 'brainy'], energy: 2,
    rules: [
      'Pick a deck (places, famous people, characters, food…). Each player gets one timed turn.',
      'Hold the phone on your <b>forehead</b> with the screen facing your friends. They see the picture and name, <b>you can’t</b>.',
      'Friends give clues without saying the name (or only answer <b>yes or no</b>). Tilt down = got it, tilt up = pass.'
    ],
    start: function () {
      var players = A.S.players, n = players.length;
      var touch = 'ontouchstart' in window;
      var opts = { deck: 'places', help: 'clues', mode: touch ? 'tilt' : 'tap', secs: 60 };
      var scores, turn, queue;
      // a friend walks in: they play from the next round, which starts again from the first player
      A.joinHook = function () { n = players.length; if (scores) A.fit(scores); turn = 0; };
      A.leaveHook = function (i) { n = players.length; if (scores) scores.splice(i, 1); turn = 0; };

      function allCards() {
        var d = A.data.whoami;
        if (opts.deck === 'mixed') return Object.keys(d).reduce(function (a, k) { return a.concat(d[k].items); }, []);
        return d[opts.deck].items;
      }
      function nextCard() {
        if (!queue.length) queue = A.unseenFirst('whoami:' + opts.deck, allCards()).reverse();   // pop() takes unseen cards first
        var c = queue.pop();
        A.mark('whoami:' + opts.deck, c);
        return c;
      }

      function setup() {
        var d = A.data.whoami;
        A.render('<div class="center left"><p class="eyebrow">Who Am I? setup</p>' +
          '<div class="card" style="width:100%"><h3>Deck</h3><div class="chips">' +
          Object.keys(d).map(function (k) { return A.chip('deck', k, d[k].emoji + ' ' + d[k].label, opts.deck === k); }).join('') +
          A.chip('deck', 'mixed', '🎲 Mixed', opts.deck === 'mixed') + '</div></div>' +
          '<div class="card" style="width:100%"><h3>How do friends help?</h3><div class="chips">' +
          A.chip('help', 'clues', '🗣️ Give clues', opts.help === 'clues') +
          A.chip('help', 'yesno', '🙋 Only answer yes / no', opts.help === 'yesno') + '</div>' +
          '<p class="mute small" style="margin-top:8px">Yes / no: the guesser asks questions like “Am I a place?” and friends can only say yes or no.</p></div>' +
          '<div class="card" style="width:100%"><h3>Marking answers</h3><div class="chips">' +
          A.chip('mode', 'tilt', '🤳 Tilt the phone', opts.mode === 'tilt') +
          A.chip('mode', 'tap', '👆 A friend taps', opts.mode === 'tap') + '</div></div>' +
          '<div class="card" style="width:100%"><h3>Seconds per turn</h3><div class="chips">' +
          [45, 60, 90].map(function (s) { return A.chip('secs', s, s + 's', opts.secs === s); }).join('') + '</div></div>' +
          '<button class="btn primary big" id="go">Start</button></div>',
          { '.chip': A.chipHandler(opts), '#go': function () { scores = players.map(function () { return 0; }); turn = 0; queue = []; intro(); } });
      }

      function intro() {
        var p = players[turn % n], tilt = opts.mode === 'tilt';
        A.render('<div class="center"><p class="eyebrow">Turn ' + (turn + 1) + '</p><div class="bigav">' + p.emoji + '</div><h1>' + A.esc(p.name) + ' is up!</h1>' +
          '<p class="mute">Hold the phone on your forehead, <b>screen facing your friends</b>. Don’t peek! ' +
          (opts.help === 'yesno' ? 'Ask yes / no questions to work out who or what you are.' : 'Friends give clues without saying the name.') + '</p>' +
          '<button class="btn primary big" id="ready">I’m ready</button></div>',
          { '#ready': function () { ensureMotion(function () { count(p); }); } });
        void tilt;
      }

      function ensureMotion(cb) {
        if (opts.mode === 'tilt' && window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') {
          DeviceMotionEvent.requestPermission().then(function () { cb(); }, function () { cb(); });
        } else cb();
      }

      function count(p) {
        A.render('<div class="center"><div class="cd" id="cd">3</div><p class="mute">Phone on forehead, ' + A.esc(p.name) + '!</p></div>');
        A.countdown(A.$('#cd'), 3, function () { play(p); });
      }

      function play(p) {
        var left = opts.secs, got = [], skipped = [], card = nextCard(), tilt = opts.mode === 'tilt';
        A.render('<div class="center" style="justify-content:flex-start;gap:10px">' +
          '<div class="ring" id="ring"><div class="timer" id="t">' + left + '</div></div>' +
          '<div class="tag">✓ <b id="sc">0</b> guessed</div>' +
          '<div class="word big" id="w"><div><div id="pic" style="font-size:84px;line-height:1.1">' + card[0] + '</div><div id="nm">' + A.esc(card[1]) + '</div></div></div>' +
          '<p class="mute small">' + (tilt ? 'Tilt DOWN = got it · Tilt UP = pass' : 'Friends: tap when ' + A.esc(p.name) + ' gets it.') + '</p>' +
          '<div class="row2"><button class="btn good big" id="ok">✓ Got it</button><button class="btn skip big" id="pass">⏭ Pass</button></div></div>',
          { '#ok': correct, '#pass': pass });

        function flash(cls) { var w = A.$('#w'); w.classList.remove('flash-ok', 'flash-no'); void w.offsetWidth; w.classList.add(cls); }
        function show() { A.$('#pic').textContent = card[0]; A.$('#nm').textContent = card[1]; A.$('#sc').textContent = got.length; }
        function correct() { got.push(card); A.beep(880, 120); A.buzz(40); card = nextCard(); show(); flash('flash-ok'); }
        function pass() { skipped.push(card); A.beep(300, 120); card = nextCard(); show(); flash('flash-no'); }

        if (tilt) {
          var armed = true, flip = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? -1 : 1;
          var h = function (e) {
            var g = e.accelerationIncludingGravity; if (!g || g.z == null) return;
            var z = g.z * flip;
            if (armed) { if (z < -6) { armed = false; correct(); } else if (z > 6) { armed = false; pass(); } }
            else if (Math.abs(z) < 3) armed = true;
          };
          window.addEventListener('devicemotion', h);
          A.onCleanup(function () { window.removeEventListener('devicemotion', h); });
        }

        A.clock(left, function (s) {
          var t = A.$('#t'), rg = A.$('#ring'); if (!t || !rg) return;
          t.textContent = s;
          rg.style.setProperty('--p', s / opts.secs * 100 + '%');
          if (s <= 10 && s > 0) { t.classList.add('low'); rg.classList.add('low'); A.beep(700, 60); }
        }, function () { A.beep(300, 600, 'sawtooth'); A.buzz(400); summary(p, got, skipped); });
      }

      function summary(p, got, skipped) {
        scores[turn % n] += got.length;
        var more = (turn + 1) % n !== 0;
        function wl(arr, cls) {
          return arr.length ? '<div class="wlist">' + arr.map(function (c) { return '<span class="' + cls + '">' + c[0] + ' ' + A.esc(c[1]) + '</span>'; }).join('') + '</div>' : '<p class="mute small">—</p>';
        }
        A.render('<div class="center" style="justify-content:flex-start"><p class="eyebrow">Time’s up!</p>' +
          '<h1>' + A.esc(p.name) + ' guessed ' + got.length + '</h1>' +
          '<div class="card" style="width:100%;text-align:left"><h3>✓ Guessed</h3>' + wl(got, 'ok') + '<h3 style="margin-top:12px">⏭ Passed</h3>' + wl(skipped, '') + '</div>' +
          '<button class="btn primary big" id="next">' + (more ? 'Next player →' : 'See scores →') + '</button></div>',
          {
            '#next': function () {
              turn++;
              if (more) return intro();
              A.results({
                title: 'Who Am I? scores', emoji: '🤔', scores: scores, unit: 'pts',
                titles: [['Mind Reader', 'Forehead Genius', 'Quickest Brain', 'Clue Whisperer'],
                         ['Forehead Blank', 'Needs More Clues', 'Still Guessing', 'Buffering…']],
                againLabel: 'Another round',
                line: function (rows) { return rows[0].s ? A.esc(rows[0].p.name) + ' reads minds. Forehead champion.' : 'Nobody scored yet. Try easier clues!'; },
                again: intro
              });
            }
          });
      }

      setup();
    }
  });
})();
