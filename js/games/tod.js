(function () {
  'use strict';
  var A = window.AATAA;

  A.games.push({
    id: 'tod', name: 'Truth or Dare 2.0', emoji: '🎡',
    tagline: 'The classic, but the phone picks who and adds chaos twists.',
    min: 2, max: 12, mins: [10, 30], tags: ['teasing', 'funny', 'deep'], energy: 2,
    rules: [
      'Hit <b>Spin</b>. The phone picks who’s in the hot seat. Everyone gets a turn before anyone goes twice.',
      'They choose <b>Truth</b>, <b>Dare</b>, or roll the dice for a <b>Chaos</b> twist.',
      'Answer out loud, then tap Done. Can’t do it? Take a silly forfeit instead. Mild only. Nobody gets embarrassed for real.'
    ],
    start: function () {
      var T = A.data.tod, players = A.S.players;
      var turns = players.map(function () { return 0; });   // fair spin: everyone goes once before anyone goes twice
      var factUsed = {}, last = -1;
      // a friend walks in: they join this round, so they're due a turn soon
      A.joinHook = function () { A.fit(turns, Math.min.apply(null, turns)); };
      A.leaveHook = function (i) { turns.splice(i, 1); factUsed = {}; last = -1; };

      // each pile is a shuffled deck that never repeats a prompt until the whole deck has been shown
      var memKey = { truth: 'truths', dare: 'dares', chaos: 'chaos' };
      var make = {
        truth: function () { return A.deck(T.truths, 'truths'); },
        dare: function () { return A.deck(T.dares, 'dares'); },
        chaos: function () { return A.unseenFirst('chaos', T.chaos); }
      };
      var pile = { truth: { l: make.truth(), i: 0 }, dare: { l: make.dare(), i: 0 }, chaos: { l: make.chaos(), i: 0 } };
      function draw(kind) {
        var d = pile[kind];
        if (d.i >= d.l.length) { d.l = make[kind](); d.i = 0; }
        var t = d.l[d.i++];
        A.mark(memKey[kind], t);
        return A.tr(t);
      }

      // pick randomly among the people who have had the fewest turns, never the same person twice in a row
      function pickNext() {
        var min = Math.min.apply(null, turns), c = [];
        players.forEach(function (p, i) { if (turns[i] === min) c.push(i); });
        if (c.length > 1) c = c.filter(function (i) { return i !== last; });
        return c[A.rand(c.length)];
      }

      function ready() {
        var min = Math.min.apply(null, turns), round = min + 1, total = 0;
        turns.forEach(function (n) { total += n; });
        var due = turns.filter(function (n) { return n === min; }).length;
        var tally = total ? '<div class="tally" aria-label="Turns so far">' + players.map(function (p, i) {
          return '<span class="tl' + (turns[i] === min ? ' due' : '') + '" title="' + A.esc(p.name) + '"><i>' + p.emoji + '</i><b>' + turns[i] + '</b></span>';
        }).join('') + '</div>' : '';
        A.render('<div class="center"><div class="bigav">🎡</div><h1>' + A.L('Who’s next?', 'Ab kiski baari?') + '</h1>' +
          '<p class="eyebrow">' + A.L('Round ' + round + ' · ' + due + ' still to go', 'Round ' + round + ' · ' + due + ' ki baari baaki') + '</p>' + tally +
          '<p class="mute">' + A.L('Spin to pick the hot seat.', 'Spin karo, hot seat pe kaun baithega?') + '</p>' +
          '<button class="btn primary big" id="spin">' + A.L('Spin!', 'Spin karo!') + '</button>' + A.addPlayerBtn() + '</div>',
          { '#spin': spin, '#addp': function () { A.addPlayer(ready); } });
      }

      function spin() {
        A.render('<div class="center"><p class="eyebrow">Spinning…</p><div class="spin" id="sp"></div></div>');
        var el = A.$('#sp'), ticks = 0, total = 16 + A.rand(6);
        var target = pickNext();
        var idx = A.rand(players.length);
        (function tick() {
          var p = players[idx % players.length];
          el.innerHTML = A.who(p);
          A.beep(300 + (ticks % 5) * 60, 40, 'square', 0.08);
          ticks++;
          if (ticks > total && idx % players.length === target) { last = target; turns[target]++; return chosen(p); }
          idx++;
          A.timeout(tick, 60 + ticks * 12);
        })();
      }

      function chosen(p) {
        A.buzz(120); A.sfx('chime');
        A.render('<div class="center"><p class="eyebrow">' + A.L('In the hot seat', 'Hot seat pe') + '</p><div class="bigav">' + p.emoji + '</div><h1>' + A.esc(p.name) + '</h1>' +
          '<p class="mute">' + A.L('Choose wisely…', 'Soch samajh ke chuno…') + '</p>' +
          '<div class="stack"><button class="btn primary big" data-k="truth">🫣 ' + A.L('Truth', 'Truth (sach)') + '</button>' +
          '<button class="btn danger big" data-k="dare">😈 Dare</button>' +
          '<button class="btn ghost" data-k="chaos">🎲 ' + A.L('Surprise me (chaos!)', 'Surprise karo (chaos!)') + '</button></div></div>',
          { '[data-k]': function (e, el) { card(p, el.dataset.k); } });
        A.say(A.L(p.name + '. Truth, dare, or chaos?', p.name + '. Truth, dare, ya chaos?'));
      }

      // Done / forfeit stay locked for a few seconds so the answer is heard before anyone taps through
      function lock(secs) {
        var d = A.$('#done'), s = A.$('#skip'), left = secs;
        d.disabled = true; s.disabled = true;
        (function tick() {
          if (left <= 0) { d.disabled = false; s.disabled = false; d.textContent = '✔ ' + A.L('Done!', 'Ho gaya!'); return; }
          d.textContent = '✔ ' + A.L('Done in ', 'Ho gaya: ') + left + '…';
          left--; A.timeout(tick, 1000);
        })();
      }

      function card(p, kind) {
        var text, pi = players.indexOf(p), wait = { truth: 4, dare: 6, chaos: 5 }[kind];
        if (kind === 'truth') {
          if (p.fact && !factUsed[pi] && Math.random() < 0.5) {      // an inside joke from "Make it personal", once per person
            factUsed[pi] = 1;
            text = A.L('Your friends say you’re most likely to ' + p.fact + '. True or false? Defend yourself!',
                       'Dosto ka kehna hai ki sabse zyada chance tumhara hai ki tum ' + p.fact + '. Sach ya jhooth? Apni safai do!');
          } else { text = draw('truth'); }
        } else if (kind === 'dare') { text = draw('dare'); }
        else { text = draw('chaos').replace(/\{p\}/g, p.name); }
        var label = { truth: 'Truth', dare: 'Dare', chaos: 'Chaos' }[kind];
        A.render('<div class="center"><span class="kind ' + kind + '">' + label + A.L(' for ', ' · ') + A.esc(p.name) + '</span>' +
          '<div class="prompt"><b>' + A.esc(text) + '</b></div>' +
          '<div class="stack"><button class="btn good big" id="done" disabled>✔ ' + A.L('Done in ', 'Ho gaya: ') + wait + '…</button>' +
          '<button class="btn ghost" id="skip" disabled>' + A.L('Can’t do it → forfeit', 'Nahi ho paya → forfeit') + '</button></div>' +
          '<p class="mute small">' + A.L('Do it out loud first. The buttons unlock in a moment.', 'Pehle bol ke karo. Buttons thodi der mein khulenge.') + '</p></div>',
          { '#done': ready, '#skip': function () { forfeit(p); } });
        lock(wait);
        A.say(p.name + '. ' + text);
      }

      function forfeit(p) {
        var f = A.forfeit();
        A.render('<div class="center"><div class="bigav">🙈</div><h1>Forfeit!</h1>' +
          '<div class="prompt"><small>' + A.esc(p.name) + ' must…</small><b>' + A.esc(f) + '</b></div>' +
          '<button class="btn primary big" id="ok">Done → next spin</button></div>', { '#ok': ready });
      }
      ready();
    }
  });
})();
