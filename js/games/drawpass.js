(function () {
  'use strict';
  var A = window.AATAA;

  var COLORS = ['#14102e', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];
  var SIZES = [3, 7, 14];

  A.games.push({
    id: 'drawpass', name: 'Draw & Pass', emoji: '✏️',
    tagline: 'Draw it, pass it, guess it. The reveal at the end is the best part.',
    min: 3, max: 12, mins: [8, 25], tags: ['funny', 'chill', 'brainy'], energy: 2,
    rules: [
      'The first player gets a secret word and <b>draws it</b> on the phone. The next player sees <b>only the drawing</b> and writes a guess.',
      'The phone keeps passing: the next person <b>draws the last guess</b>, then someone <b>guesses that drawing</b>. Nobody sees anything older than the last step.',
      'At the end, watch how the word <b>changed</b> from step to step. The further it drifts, the funnier it gets.'
    ],
    start: function () {
      var players = A.S.players, n = players.length;
      var opts = { secs: 45 };
      // a friend walks in: the next chain is passed through everyone, including them
      A.joinHook = function () { n = players.length; };
      A.leaveHook = function () { n = players.length; };
      var themedW = (A.data.drawOcc || {})[A.occ()] || [];
      var words = A.occMix(A.unseenFirst('drawwords', A.data.drawwords.concat(themedW)), function (w) { return themedW.indexOf(w) >= 0; }), wi = 0;

      function setup() {
        A.render('<div class="center left"><p class="eyebrow">Draw &amp; Pass</p>' +
          '<div class="card" style="width:100%"><h3>Drawing time</h3><div class="chips">' +
          [30, 45, 60].map(function (s) { return A.chip('secs', s, s + 's', opts.secs === s); }).join('') + '</div>' +
          '<p class="mute small" style="margin-top:8px">Stick figures are welcome. Terrible drawings make a better game. The phone passes ' + n + ' times, then shows the whole chain.</p></div>' +
          '<button class="btn primary big" id="go">Start</button></div>',
          { '.chip': A.chipHandler(opts), '#go': startChain });
      }

      var order, chain, k;
      function startChain() {
        if (wi >= words.length) { words = A.shuffle(words); wi = 0; }
        var w = words[wi++]; A.mark('drawwords', w);
        order = A.shuffle(players.map(function (p, i) { return i; }));
        chain = [{ type: 'word', text: w, by: -1 }];
        k = 0;
        turn();
      }

      // even steps draw, odd steps guess; the last step is a guess when n is even, a drawing when n is odd
      function turn() {
        if (k >= n) return reveal();
        var p = players[order[k]], prev = chain[chain.length - 1];
        var drawing = k % 2 === 0;
        A.pass(p, {
          sub: 'Everyone else: look away!<br><small>' + (drawing ? (k === 0 ? 'You will get a secret word to draw.' : 'You will draw what the last person guessed.')
                                                                   : 'You will see a drawing and guess what it is.') + '</small>',
          btn: drawing ? 'Show me what to draw →' : 'Show me the drawing →',
          onTap: function () { drawing ? draw(p, prev) : guess(p, prev); }
        });
      }

      function draw(p, prev) {
        var cv, ctx, strokes = [], cur = null, color = COLORS[0], size = SIZES[1], done = false;
        var prompt = prev.type === 'word' ? 'Draw this word' : 'Draw what the last person guessed';
        A.render('<div class="center dp" style="justify-content:flex-start;gap:10px">' +
          '<div class="dprompt"><small>' + prompt + '</small><b>' + A.esc(prev.text) + '</b></div>' +
          '<canvas id="cv" class="dcv" aria-label="Drawing area"></canvas>' +
          '<div class="dtools"><div class="swatches">' + COLORS.map(function (c, i) {
            return '<button class="swatch' + (i === 0 ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '" aria-label="Colour ' + (i + 1) + '"></button>';
          }).join('') + '<button class="swatch eraser" data-c="#ffffff" aria-label="Eraser">⌫</button></div>' +
          '<div class="sizes">' + SIZES.map(function (s, i) { return '<button class="sz' + (i === 1 ? ' on' : '') + '" data-s="' + s + '" aria-label="Brush ' + (i + 1) + '"><i style="width:' + (s + 4) + 'px;height:' + (s + 4) + 'px"></i></button>'; }).join('') +
          '<button class="sz" id="undo" aria-label="Undo">↶</button><button class="sz" id="clr" aria-label="Clear">🗑</button></div></div>' +
          '<div class="ring dsm" id="ring"><div class="timer" id="t">' + opts.secs + '</div></div>' +
          '<button class="btn primary big" id="fin">Done drawing</button></div>',
          {
            '.swatch': function (e, el) { color = el.dataset.c; A.$$('.swatch').forEach(function (s) { s.classList.toggle('on', s === el); }); },
            '.sz[data-s]': function (e, el) { size = +el.dataset.s; A.$$('.sz[data-s]').forEach(function (s) { s.classList.toggle('on', s === el); }); },
            '#undo': function () { strokes.pop(); redraw(); },
            '#clr': function () { strokes = []; redraw(); },
            '#fin': submit
          });
        cv = A.$('#cv'); ctx = cv.getContext('2d');
        var box = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
        var W = Math.max(200, Math.round(box.width)), H = Math.round(W * 3 / 4);
        cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        function redraw() {
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
          strokes.forEach(function (s) {
            ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = s.w;
            if (s.p.length === 1) { ctx.beginPath(); ctx.arc(s.p[0][0], s.p[0][1], s.w / 2, 0, 7); ctx.fill(); return; }
            ctx.beginPath(); ctx.moveTo(s.p[0][0], s.p[0][1]);
            for (var i = 1; i < s.p.length; i++) ctx.lineTo(s.p[i][0], s.p[i][1]);
            ctx.stroke();
          });
        }
        function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
        cv.addEventListener('pointerdown', function (e) {
          e.preventDefault(); if (done) return;
          try { cv.setPointerCapture(e.pointerId); } catch (x) {}
          cur = { c: color, w: size, p: [pt(e)] }; strokes.push(cur); redraw();
        });
        cv.addEventListener('pointermove', function (e) {
          if (!cur) return; e.preventDefault();
          var ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
          (ev.length ? ev : [e]).forEach(function (x) { cur.p.push(pt(x)); });
          redraw();
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { cv.addEventListener(t, function () { cur = null; }); });
        redraw();

        function submit() {
          if (done) return; done = true;
          chain.push({ type: 'draw', img: cv.toDataURL('image/png'), by: order[k], blank: !strokes.length });
          k++; turn();
        }
        A.clock(opts.secs, function (s) {
          var t = A.$('#t'), rg = A.$('#ring'); if (!t || !rg) return;
          t.textContent = s; rg.style.setProperty('--p', s / opts.secs * 100 + '%');
          if (s <= 8 && s > 0) { t.classList.add('low'); rg.classList.add('low'); }
        }, function () { A.beep(300, 500, 'sawtooth'); A.buzz(300); submit(); });
      }

      function guess(p, prev) {
        var sent = false;
        A.render('<div class="center dp" style="justify-content:flex-start;gap:12px">' +
          '<p class="eyebrow">What is this drawing?</p>' +
          '<img class="dimg" alt="The previous drawing" src="' + prev.img + '">' +
          '<label class="field" style="width:100%"><span class="who">Your guess</span>' +
          '<input type="text" id="gs" maxlength="40" placeholder="e.g. a cow in a hat" autocomplete="off"></label>' +
          '<button class="btn primary big" id="fin">Send my guess</button></div>',
          { '#fin': submit });
        var inp = A.$('#gs');
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        function submit() {
          if (sent) return; sent = true;
          var t = (inp.value || '').trim().slice(0, 40) || '(no idea)';
          chain.push({ type: 'guess', text: t, by: order[k] });
          k++; turn();
        }
      }

      /* ---------- the reveal ---------- */
      function reveal() {
        var r = 0;
        function show() {
          var e = chain[r], last = r === chain.length - 1;
          var who = e.by >= 0 ? A.who(players[e.by]) : '';
          var body, label;
          if (e.type === 'word') { label = 'It started as…'; body = '<div class="word big">' + A.esc(e.text) + '</div>'; }
          else if (e.type === 'draw') { label = players[e.by].name + ' drew…'; body = '<img class="dimg" alt="A drawing" src="' + e.img + '">' + (e.blank ? '<p class="mute small">(a masterpiece of minimalism)</p>' : ''); }
          else { label = players[e.by].name + ' guessed…'; body = '<div class="word big">' + A.esc(e.text) + '</div>'; }
          A.render('<div class="center" style="justify-content:flex-start;gap:12px"><p class="eyebrow">Reveal ' + (r + 1) + ' of ' + chain.length + '</p>' +
            (who ? '<div class="who">' + who + '</div>' : '') + '<h2>' + A.esc(label) + '</h2>' + body +
            '<button class="btn primary big" id="nx">' + (last ? 'The verdict →' : 'Next →') + '</button></div>',
            { '#nx': function () { r++; last ? finish() : show(); } });
          if (e.type !== 'draw') A.say(label + ' ' + e.text);
          A.sfx(r === 0 ? 'whoosh' : 'chime');
        }
        show();
      }

      function finish() {
        var first = chain[0].text, end = chain[chain.length - 1];
        var endsOnDrawing = end.type === 'draw';
        var match = !endsOnDrawing && end.text.toLowerCase().replace(/[^a-z0-9]/g, '') === first.toLowerCase().replace(/[^a-z0-9]/g, '');
        A.render('<div class="center"><div class="bigav">' + (match ? '🎉' : '🤣') + '</div>' +
          '<h1>' + (match ? 'Perfect telephone!' : 'Lost in translation') + '</h1>' +
          '<div class="card" style="width:100%"><p class="mute small">It started as</p><h2>' + A.esc(first) + '</h2>' +
          (endsOnDrawing ? '<p class="mute small" style="margin-top:8px">It ended as a drawing. Shout what you think it shows!</p><img class="dimg" alt="The last drawing" src="' + end.img + '">'
                         : '<p class="mute small" style="margin-top:8px">It ended as</p><h2>' + A.esc(end.text) + '</h2>') + '</div>' +
          '<div class="stack"><button class="btn primary big" id="again">Another chain</button>' + A.addPlayerBtn() +
          '<button class="btn ghost" id="home">Pick another game</button></div></div>',
          { '#again': startChain, '#home': function () { A.showPicks(); }, '#addp': function () { A.addPlayer(function () { finish(); }); } });
        setTimeout(function () { if (match) A.confetti(120); A.sfx(match ? 'win' : 'chime'); }, 300);
      }

      setup();
    }
  });
})();
