/* AATAA surprises: little things that make a night feel alive.
   - Party breaks: a quick, silly group challenge that can pop up after a round (from crew level 2).
   - Game Night twists: double points, an underdog boost, a heist, a crowd vote, a jackpot (some unlock with the crew level).
   Everyone can switch surprises off in setup. The words are in data/twists.js. Nothing here needs a server. */
(function () {
  'use strict';
  var A = window.AATAA;
  var rounds = 0, lastBreak = -9, usedBreaks = [];

  A.surpriseOn = function () { return A.S.surprise !== false; };
  A.surpriseOK = function () { return A.surpriseOn() && A.autoFX(); };

  function who(p) { return p.emoji + ' ' + p.name; }
  function closeSheet(id) { var o = A.$('#' + id); if (o && o.parentNode) o.parentNode.removeChild(o); }
  function openSheet(id, html) {
    closeSheet(id);
    var d = document.createElement('div'); d.id = id; d.className = 'sheet welcome'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="sheetcard card wcard">' + html + '</div>';
    document.body.appendChild(d);
    if (A.hiPaint) A.hiPaint(d);
    return d;
  }

  /* ---------- party breaks ---------- */
  function fill(text, p, q) {
    var letters = 'ABCDEFGHIJKLMNOPRSTUVW';
    return A.esc(text).replace(/\{p\}/g, '<b>' + A.esc(who(p)) + '</b>').replace(/\{q\}/g, '<b>' + A.esc(who(q)) + '</b>').replace(/\{L\}/g, '<b>' + letters.charAt(A.rand(letters.length)) + '</b>');
  }
  A.partyBreak = function (done) {
    var list = A.data.twists.breaks, ps = A.S.players;
    var idxs = list.map(function (x, i) { return i; }).filter(function (i) { return usedBreaks.indexOf(i) < 0 && (ps.length > 1 || list[i][1].indexOf('{q}') < 0); });
    if (!idxs.length) { usedBreaks = []; idxs = list.map(function (x, i) { return i; }).filter(function (i) { return ps.length > 1 || list[i][1].indexOf('{q}') < 0; }); }
    var k = A.pick(idxs); usedBreaks.push(k);
    var item = list[k], p = A.pick(ps), q = A.pick(ps.filter(function (x) { return x !== p; }).concat(ps.length < 2 ? [p] : []));
    var d = openSheet('brk', '<p class="eyebrow">' + A.L('🎲 Party break!', '🎲 Party break!') + '</p><div class="wav">' + item[0] + '</div>' +
      '<p class="brktxt">' + fill(A.L(item[1], item[2]), p, q) + '</p>' +
      '<div class="row2"><button class="btn ghost" id="brkskip">' + A.L('Skip', 'Skip') + '</button><button class="btn primary" id="brkok">' + A.L('We did it! +5 XP', 'Kar liya! +5 XP') + '</button></div>');
    A.sfx('whoosh'); A.buzz([20, 30, 20]);
    function end() { closeSheet('brk'); if (done) done(); }
    A.$('#brkok').onclick = function () {
      A.progEvent('brk', 5, 'Party break');
      A.toast('🎉 +5 XP'); A.confetti(50); A.sfx('win');
      end();
    };
    A.$('#brkskip').onclick = end;
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') end(); });
    return d;
  };
  // called when a scoreboard has just been shown (not inside a Game Night: those get twists instead)
  A.surpriseAfterResult = function (inNight) {
    rounds++;
    if (inNight || !A.surpriseOK() || A.progLevel() < 2) return;
    if (rounds < 2 || rounds - lastBreak < 3 || Math.random() > 0.45) return;
    lastBreak = rounds;
    A.timeout(function () { if (A.$('.results') && !A.$('#lvl') && !A.$('#dlg') && !A.$('#welcome')) A.partyBreak(); }, 2800);
  };

  /* ---------- Game Night twists ---------- */
  function lows(N) { var m = Math.min.apply(null, N.pts); return N.pts.map(function (v, i) { return v === m ? i : -1; }).filter(function (i) { return i >= 0; }); }
  function leader(N) { var m = Math.max.apply(null, N.pts); return N.pts.indexOf(m); }
  var OK = {
    double: function () { return true; },
    underdog: function (N) { return Math.max.apply(null, N.pts) > Math.min.apply(null, N.pts); },
    steal: function (N) { return Math.max.apply(null, N.pts) >= 2 && Math.max.apply(null, N.pts) > Math.min.apply(null, N.pts); },
    crowd: function () { return true; },
    jackpot: function () { return true; }
  };
  A.twistChoices = function (N) {
    var T = A.data.twists.night, lv = A.progLevel(), used = N.twistUsed || [];
    var ids = Object.keys(T).filter(function (k) { return lv >= T[k].lv && OK[k](N) && used.indexOf(k) < 0; });
    if (!ids.length) ids = Object.keys(T).filter(function (k) { return lv >= T[k].lv && OK[k](N); });
    return ids;
  };

  function finish(N, id) {
    A.progEvent('twist', 5, 'Surprise twist');
    if (A.nightSave) A.nightSave();
    N._noSay = true; A.nightHub(); N._noSay = false;
  }

  A.showTwist = function (N, id) {
    var tw = A.data.twists.night[id], title = A.L(tw.t[0], tw.t[1]), desc = A.L(tw.d[0], tw.d[1]), extra = '', btn = A.L('Let’s go', 'Chalo');
    N.twists = (N.twists || 0) + 1; N.twistUsed = (N.twistUsed || []).concat(id);
    var done = false;
    function wrap(html) { return '<p class="eyebrow">' + A.L('🎁 Surprise twist!', '🎁 Surprise twist!') + '</p><div class="wav">' + tw.e + '</div><h2>' + A.esc(title) + '</h2>' + html; }
    var ps = A.S.players, d;

    if (id === 'double') {
      N.twist = { id: 'double', idx: N.idx };
      d = openSheet('twist', wrap('<p class="mute">' + A.esc(desc) + '</p><button class="btn primary big" id="twok">' + btn + '</button>'));
      A.$('#twok').onclick = function () { closeSheet('twist'); finish(N, id); };
    } else if (id === 'underdog') {
      var lo = A.pick(lows(N)); N.pts[lo] += 3;
      d = openSheet('twist', wrap('<p class="mute">' + A.esc(desc).replace('{n}', '<b>' + A.esc(who(ps[lo])) + '</b>') + '</p><button class="btn primary big" id="twok">' + btn + '</button>'));
      A.$('#twok').onclick = function () { closeSheet('twist'); finish(N, id); };
    } else if (id === 'steal') {
      var ld = leader(N), lo2 = A.pick(lows(N).filter(function (i) { return i !== ld; }));   // the board has a gap, so the leader is never in last place
      N.pts[ld] -= 2; N.pts[lo2] += 2;
      d = openSheet('twist', wrap('<p class="mute">' + A.esc(desc).replace('{n}', '<b>' + A.esc(who(ps[lo2])) + '</b>').replace('{m}', '<b>' + A.esc(who(ps[ld])) + '</b>') + '</p><button class="btn primary big" id="twok">' + btn + '</button>'));
      A.$('#twok').onclick = function () { closeSheet('twist'); finish(N, id); };
    } else if (id === 'crowd') {
      var pick = -1;
      d = openSheet('twist', wrap('<p class="mute">' + A.esc(desc) + '</p><div class="pgrid">' + A.pchips(ps) + '</div><button class="btn primary big" id="twok" disabled>' + A.L('Give +2', '+2 do') + '</button>'));
      A.$$('.pchip', d).forEach(function (b) {
        b.onclick = function () { pick = +b.dataset.i; A.$$('.pchip', d).forEach(function (x) { x.classList.toggle('sel', x === b); }); A.$('#twok').disabled = false; A.beep(520, 40); };
      });
      A.$('#twok').onclick = function () {
        if (pick < 0) return;
        N.pts[pick] += 2; closeSheet('twist'); A.toast('🗳️ ' + ps[pick].name + ' +2'); finish(N, id);
      };
    } else {   // jackpot
      d = openSheet('twist', wrap('<p class="mute">' + A.esc(desc) + '</p><div class="spinner" id="spin" aria-live="polite">❓</div><button class="btn primary big" id="twok">' + A.L('Spin 🎰', 'Spin 🎰') + '</button>'));
      A.$('#twok').onclick = function () {
        if (done) { closeSheet('twist'); return finish(N, id); }
        var btnEl = A.$('#twok'); btnEl.disabled = true;
        var win = A.rand(ps.length), n = 0, steps = 16;
        (function tick() {
          var sp = A.$('#spin'); if (!sp) return;
          var shown = n < steps ? ps[(win + n + 1) % ps.length] : ps[win];
          sp.textContent = shown.emoji + ' ' + shown.name; A.beep(380 + n * 25, 40, 'triangle', 0.1);
          if (n++ < steps) return void A.timeout(tick, 60 + n * 9);
          N.pts[win] += 4; done = true; sp.classList.add('hit'); A.confetti(80); A.sfx('win');
          btnEl.disabled = false; btnEl.textContent = A.L('+4 for ' + ps[win].name + '!', ps[win].name + ' ko +4!');
          if (A.hiPaint) A.hiPaint(d);
        })();
      };
    }
    A.sfx('whoosh'); A.buzz([20, 30, 20]);
    return d;
  };

  // called when the Game Night hub is on screen
  A.surpriseNight = function () {
    var N = A.night; if (!N || !N.active || !A.surpriseOK()) return;
    if (N.idx < 1 || N.twistIdx === N.idx) return;
    var n = N.twists || 0, last = N.idx === N.plan.length - 1;
    if (n >= 2) return;
    if (!(Math.random() < 0.6 || (last && !n))) return;
    var ids = A.twistChoices(N); if (!ids.length) return;
    N.twistIdx = N.idx;
    A.timeout(function () { if (A.night === N && A.$('#go') && !A.$('#lvl') && !A.$('#dlg')) A.showTwist(N, A.pick(ids)); }, 900);
  };
  // 2 while a "Double Points" twist is active for the game being played, otherwise 1
  A.twistMult = function () { var N = A.night; return N && N.twist && N.twist.id === 'double' && N.twist.idx === N.idx ? 2 : 1; };
  A.twistBar = function () {
    var N = A.night; if (!N || !N.twist || N.twist.idx !== N.idx) return '';
    var tw = A.data.twists.night[N.twist.id];
    return '<div class="twistbar"><span>' + tw.e + '</span><div><b>' + A.esc(A.L(tw.t[0], tw.t[1])) + '</b><small>' + A.esc(A.L(tw.d[0], tw.d[1])) + '</small></div></div>';
  };
})();
