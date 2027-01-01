/* Bulls & Cows — Multiplayer Arena (online rooms, 2–8 devices).
   The whole game is server-authoritative: this client only renders state from
   bc_get_state and calls bc_* RPCs. The secret word and other players' private
   feedback never reach this client until the round ends. Polling (the same
   reliable pattern as presence/analytics) gives near-real-time updates without
   an extra websocket SDK. */
(function () {
  'use strict';
  var A = window.AATAA;
  var C = A.BullsCore || window.BullsCore;
  var IDKEY = 'aataa.bulls.ids', NAMEKEY = 'aataa.bulls.name', EMOJIKEY = 'aataa.bulls.emoji';
  var EMOJIS = ['🦊', '🐼', '🦄', '🐙', '🦉', '🐂'];

  var session = null;   // {code,token,playerId,name,emoji}
  var pollId = null, tickId = null, lastState = null, endedShown = false;

  A.games.push({
    id: 'bulls', name: 'Bulls & Cows Arena', emoji: '🐂', online: true,
    tagline: 'The classic word duel — private rooms, live rooms, one secret word, everyone guessing on their own phone.',
    min: 2, max: 8, mins: [5, 20], tags: ['brainy'], energy: 2,
    rules: [
      'Create a room and share its 4-letter code, or join a friend’s room. 2–8 players, each on their own phone.',
      'Everyone gets the same secret word. A <b>BULL</b> is a right letter in the right place; a <b>COW</b> is a right letter in the wrong place.',
      'Solve it first to win. If nobody does, the best bulls, then fewest guesses, then total bulls decide — ties are a draw.'
    ],
    start: function () { Arena.home(); }
  });

  /* ---------------- identity storage ---------------- */
  function readIds() { try { return JSON.parse(localStorage.getItem(IDKEY) || '{}'); } catch (e) { return {}; } }
  function writeIds(m) { try { localStorage.setItem(IDKEY, JSON.stringify(m)); } catch (e) {} }
  function saveIdentity(s) {
    var m = readIds(); m[s.code] = { token: s.token, playerId: s.playerId, name: s.name, emoji: s.emoji };
    writeIds(m);
    try { localStorage.setItem('aataa.bulls.last', s.code); } catch (e) {}
  }
  function storedIdentity(code) { return readIds()[code] || null; }
  function rememberedName() { try { return localStorage.getItem(NAMEKEY) || ''; } catch (e) { return ''; } }
  function rememberedEmoji() { try { return localStorage.getItem(EMOJIKEY) || EMOJIS[0]; } catch (e) { return EMOJIS[0]; } }
  function rememberProfile(name, emoji) {
    try { localStorage.setItem(NAMEKEY, name); localStorage.setItem(EMOJIKEY, emoji); } catch (e) {}
  }

  function stopPolling() { if (pollId) { clearInterval(pollId); pollId = null; } if (tickId) { clearInterval(tickId); tickId = null; } }

  function rpc(name, payload) { return A.sb.rpc(name, payload || {}); }

  /* ---------------- small render helpers ---------------- */
  function esc(s) { return A.esc(String(s == null ? '' : s)); }
  function mmss(ms) {
    var s = Math.max(0, Math.ceil((ms || 0) / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function diffLabel(d) { return C.DIFF[d] ? C.DIFF[d].label : d; }
  function diffLen(d) { return C.DIFF[d] ? C.DIFF[d].len : 5; }

  var Arena = {};

  /* ================= HOME: create / join ================= */
  Arena.home = function () {
    stopPolling(); session = null; lastState = null; endedShown = false;
    var lastName = rememberedName(), emoji = rememberedEmoji();
    var lastCode = ''; try { lastCode = localStorage.getItem('aataa.bulls.last') || ''; } catch (e) {}
    var lastId = lastCode ? storedIdentity(lastCode) : null;

    A.render(
      '<div class="bc-wrap" id="bc-root">' +
        '<div class="bc-hero"><div class="bc-logo">🐂</div>' +
          '<p class="eyebrow">Online arena · 2–8 players</p>' +
          '<h1>Bulls &amp; Cows <span class="grad">Arena</span></h1>' +
          '<p class="mute">One secret word. Everyone guesses on their own phone. Bulls for the right spot, cows for the wrong one — solve it first.</p>' +
        '</div>' +
        '<div class="card bc-card">' +
          '<label class="field"><span>Your name</span><input id="bc-name" maxlength="24" value="' + esc(lastName) + '" placeholder="What should the room call you?"></label>' +
          '<div class="bc-emojis" id="bc-emojis">' + EMOJIS.map(function (e) {
            return '<button type="button" class="bc-em' + (e === emoji ? ' on' : '') + '" data-e="' + e + '">' + e + '</button>';
          }).join('') + '</div>' +
          '<div class="authtabs bc-tabs"><button type="button" class="atab on" id="bc-tab-create">Create room</button>' +
            '<button type="button" class="atab" id="bc-tab-join">Join with code</button></div>' +
          '<div id="bc-pane-create">' +
            '<div class="bc-diffs" id="bc-diffs">' +
              ['easy', 'medium', 'hard'].map(function (d, i) {
                var info = C.DIFF[d];
                return '<button type="button" class="bc-diff' + (d === 'medium' ? ' on' : '') + '" data-d="' + d + '"><b>' + info.label + '</b><small>' + info.len + ' letters · ' + info.max + ' guesses</small></button>';
              }).join('') +
            '</div>' +
            '<button class="btn primary big" id="bc-create">🐂 Create private room</button>' +
          '</div>' +
          '<div id="bc-pane-join" hidden>' +
            '<label class="field"><span>Room code</span><input id="bc-code" class="bc-code-input" maxlength="4" autocapitalize="characters" spellcheck="false" placeholder="ABCD"></label>' +
            '<button class="btn primary big" id="bc-join">Join room</button>' +
          '</div>' +
          '<p class="bc-err" id="bc-err" role="alert" hidden></p>' +
        '</div>' +
        (lastId ? '<button class="btn ghost" id="bc-rejoin">↩ Rejoin room ' + esc(lastCode) + '</button>' : '') +
        '<button class="link" id="bc-back">← Back to AATAA</button>' +
      '</div>',
      {
        '#bc-back': function () { A.showHome(); },
        '#bc-tab-create': function () { A.$('#bc-pane-create').hidden = false; A.$('#bc-pane-join').hidden = true; A.$$('.bc-tabs .atab').forEach(function (b, i) { b.classList.toggle('on', i === 0); }); },
        '#bc-tab-join': function () { A.$('#bc-pane-create').hidden = true; A.$('#bc-pane-join').hidden = false; A.$$('.bc-tabs .atab').forEach(function (b, i) { b.classList.toggle('on', i === 1); }); A.$('#bc-code').focus(); },
        '#bc-emojis .bc-em': function (e, el) { A.$$('.bc-em').forEach(function (x) { x.classList.remove('on'); }); el.classList.add('on'); },
        '#bc-diffs .bc-diff': function (e, el) { A.$$('.bc-diff').forEach(function (x) { x.classList.remove('on'); }); el.classList.add('on'); },
        '#bc-create': function () { createRoom(); },
        '#bc-join': function () { joinRoom(); },
        '#bc-rejoin': function () { if (lastId) enterRoom(lastCode, lastId); }
      },
      { back: function () { A.showHome(); }, title: 'Bulls & Cows', mode: 'app' }
    );

    function chosenEmoji() { var on = A.$('#bc-emojis .bc-em.on'); return on ? on.dataset.e : EMOJIS[0]; }
    function chosenDiff() { var on = A.$('#bc-diffs .bc-diff.on'); return on ? on.dataset.d : 'medium'; }
    function profile() {
      var name = (A.$('#bc-name').value || '').trim();
      if (!name) { bcError('Tell the room your name first.'); A.$('#bc-name').focus(); return null; }
      var em = chosenEmoji(); rememberProfile(name, em); return { name: name, emoji: em };
    }
    function bcError(msg) { var el = A.$('#bc-err'); if (el) { el.textContent = msg; el.hidden = false; } A.toast(msg); }

    function createRoom() {
      var p = profile(); if (!p) return;
      var btn = A.$('#bc-create'); btn.disabled = true; btn.textContent = 'Creating…';
      rpc('bc_create_room', { p_name: p.name, p_emoji: p.emoji, p_difficulty: chosenDiff() })
        .then(function (r) {
          var s = { code: r.code, token: r.token, playerId: r.playerId, name: p.name, emoji: p.emoji };
          saveIdentity(s); enterRoom(r.code, s);
        })
        .catch(function (e) { btn.disabled = false; btn.textContent = '🐂 Create private room'; bcError(e.message || 'Could not create the room.'); });
    }
    function joinRoom() {
      var p = profile(); if (!p) return;
      var code = (A.$('#bc-code').value || '').trim().toUpperCase();
      if (code.length !== 4) return bcError('Enter the 4-letter room code.');
      var btn = A.$('#bc-join'); btn.disabled = true; btn.textContent = 'Joining…';
      var existing = storedIdentity(code);
      rpc('bc_join_room', { p_code: code, p_name: p.name, p_emoji: p.emoji, p_token: existing ? existing.token : null })
        .then(function (r) {
          var s = { code: r.code, token: r.token, playerId: r.playerId, name: p.name, emoji: p.emoji };
          saveIdentity(s); enterRoom(r.code, s);
        })
        .catch(function (e) { btn.disabled = false; btn.textContent = 'Join room'; bcError(e.message || 'Could not join.'); });
    }
  };

  /* ================= enter a room and route by status ================= */
  function enterRoom(code, identity) {
    session = identity || storedIdentity(code);
    if (!session) { Arena.home(); return; }
    session.code = code;
    stopPolling(); endedShown = false;
    fetchState(true);
    pollId = setInterval(function () { fetchState(false); }, 1500);
  }

  function fetchState(first) {
    if (!session) return;
    rpc('bc_get_state', { p_code: session.code, p_token: session.token })
      .then(function (st) {
        lastState = st;
        // keep own name/emoji fresh
        if (st.you) { session.name = st.you.name; session.emoji = st.you.emoji; }
        if (st.status === 'lobby') { if (!document.getElementById('bc-lobby')) renderLobby(st); else patchLobby(st); }
        else if (st.status === 'playing') { if (!document.getElementById('bc-game')) renderGame(st); else patchGame(st); }
        else if (st.status === 'ended') { if (!endedShown) { endedShown = true; renderResult(st); } else patchResult(st); }
      })
      .catch(function (e) {
        if (first) { A.toast(e.message || 'Could not reach the room'); setTimeout(Arena.home, 1200); }
      });
  }

  function leaveRoom() {
    var s = session; stopPolling();
    if (s) rpc('bc_leave_room', { p_code: s.code, p_token: s.token }).catch(function () {});
    A.showHome();
  }

  /* ================= LOBBY ================= */
  function renderLobby(st) {
    stopTick();
    var me = st.you || {};
    A.render(
      '<div class="bc-wrap" id="bc-root"><div id="bc-lobby">' +
        '<div class="bc-lobby-head card">' +
          '<p class="eyebrow">Private room</p>' +
          '<div class="bc-code-row"><span class="bc-code" id="bc-code-big">' + esc(st.code) + '</span>' +
            '<button class="bc-copy" id="bc-copy" title="Copy code">⧉ Copy</button></div>' +
          '<p class="mute small">Share the code. Friends open Bulls &amp; Cows Arena → Join with code.</p>' +
        '</div>' +
        '<div class="card bc-card">' +
          '<div class="bc-lobby-top"><h2>Players <span id="bc-count"></span></h2>' +
            '<div class="bc-diffs small" id="bc-lobby-diffs">' +
              ['easy', 'medium', 'hard'].map(function (d) { return '<button type="button" class="bc-diff sm" data-d="' + d + '"><b>' + diffLabel(d) + '</b><small>' + diffLen(d) + '</small></button>'; }).join('') +
            '</div>' +
          '</div>' +
          '<div class="bc-players" id="bc-players"></div>' +
          '<p class="bc-hint" id="bc-hint"></p>' +
          '<div class="bc-lobby-actions">' +
            '<button class="btn ghost" id="bc-ready"></button>' +
            '<button class="btn primary big" id="bc-start">Start game</button>' +
          '</div>' +
          '<button class="link" id="bc-leave">Leave room</button>' +
        '</div>' +
      '</div></div>',
      {
        '#bc-copy': copyCode,
        '#bc-ready': toggleReady,
        '#bc-start': startGame,
        '#bc-leave': leaveRoom,
        '#bc-lobby-diffs .bc-diff': function (e, el) {
          if (!me.host) { A.toast('Only the host chooses difficulty'); return; }
          rpc('bc_set_difficulty', { p_code: st.code, p_token: session.token, p_difficulty: el.dataset.d })
            .then(function () { fetchState(true); }).catch(function (er) { A.toast(er.message); });
        }
      },
      { back: leaveRoom, title: 'Room ' + st.code, mode: 'app' }
    );
    patchLobby(st);
  }

  function patchLobby(st) {
    var me = st.you || {};
    var box = A.$('#bc-players');
    if (box) box.innerHTML = (st.players || []).map(function (p) {
      return '<div class="bc-player' + (p.id === me.id ? ' me' : '') + '">' +
        '<span class="bc-pem">' + esc(p.emoji) + '</span>' +
        '<span class="bc-pn">' + esc(p.name) + (p.host ? ' <span class="bc-crown" title="Host">👑</span>' : '') + (p.id === me.id ? ' <small>(you)</small>' : '') + '</span>' +
        '<span class="bc-ready ' + (p.ready ? 'yes' : 'no') + '">' + (p.ready ? '✓ Ready' : '…') + '</span>' +
      '</div>';
    }).join('');
    var n = (st.players || []).length, ready = (st.players || []).filter(function (p) { return p.ready; }).length;
    var c = A.$('#bc-count'); if (c) c.textContent = n + '/8';
    A.$$('#bc-lobby-diffs .bc-diff').forEach(function (b) { b.classList.toggle('on', b.dataset.d === st.difficulty); b.disabled = !me.host; });
    var rb = A.$('#bc-ready');
    if (rb) { rb.textContent = me.ready ? '✓ Ready (tap to undo)' : 'I’m ready'; rb.classList.toggle('good', !!me.ready); }
    var sb = A.$('#bc-start');
    if (sb) {
      var can = me.host && ready >= 2 && n >= 2;
      sb.disabled = !can;
      sb.textContent = me.host ? '🚀 Start game' : 'Waiting for host…';
    }
    var hint = A.$('#bc-hint');
    if (hint) hint.textContent = ready < 2 ? (ready + ' ready · at least 2 players must be ready') : 'Everyone set — host can start!';
  }

  function copyCode() {
    var code = session.code;
    function done() { A.toast('Code ' + code + ' copied'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done).catch(function () { A.toast(code); });
    else A.toast(code);
  }
  function toggleReady() {
    var next = !(lastState && lastState.you && lastState.you.ready);
    rpc('bc_set_ready', { p_code: session.code, p_token: session.token, p_ready: next })
      .then(function () { fetchState(false); }).catch(function (e) { A.toast(e.message); });
  }
  function startGame() {
    rpc('bc_start', { p_code: session.code, p_token: session.token })
      .then(function () { endedShown = false; fetchState(true); })
      .catch(function (e) { A.toast(e.message); });
  }

  /* ================= GAME ================= */
  function renderGame(st) {
    stopTick();
    var len = st.length, me = st.you || {};
    A.render(
      '<div class="bc-wrap" id="bc-root"><div id="bc-game">' +
        '<div class="bc-game-top card">' +
          '<div class="bc-gt-left"><span class="bc-code-pill">' + esc(st.code) + '</span>' +
            '<span class="bc-diff-pill">' + diffLabel(st.difficulty) + ' · ' + len + ' letters</span></div>' +
          '<div class="bc-timer" id="bc-timer">--:--</div>' +
        '</div>' +
        '<div class="bc-attempts"><span id="bc-attempts"></span><span class="bc-live"><i></i> live</span></div>' +
        '<div class="bc-rivals" id="bc-rivals"></div>' +
        '<div class="card bc-guess-card">' +
          '<div class="bc-history" id="bc-history"></div>' +
          '<div class="bc-input-row">' +
            '<input id="bc-guess" class="bc-guess-input" maxlength="' + len + '" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + len + '-letter word">' +
            '<button class="btn primary" id="bc-submit">Guess</button>' +
          '</div>' +
          '<p class="bc-fb" id="bc-fb"></p>' +
        '</div>' +
        '<button class="link" id="bc-leave2">Leave room</button>' +
      '</div></div>',
      {
        '#bc-submit': submitGuess,
        '#bc-leave2': leaveRoom
      },
      { back: leaveRoom, title: 'Bulls & Cows', mode: 'app' }
    );
    var inp = A.$('#bc-guess');
    if (inp) {
      inp.addEventListener('input', function () { inp.value = C.sanitizeGuess(inp.value, len).toUpperCase(); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submitGuess(); });
    }
    startTick(st);
    patchGame(st);
    setTimeout(function () { var g = A.$('#bc-guess'); if (g && !g.disabled) g.focus(); }, 120);
  }

  function startTick(st) {
    stopTick();
    var offset = st.serverNow ? (Date.now() - new Date(st.serverNow).getTime()) : 0;
    tickId = setInterval(function () {
      var t = A.$('#bc-timer'); if (!t || !lastState || !lastState.endsAt) return;
      var left = new Date(lastState.endsAt).getTime() - (Date.now() - offset);
      t.textContent = mmss(left);
      t.classList.toggle('urgent', left < 60000);
    }, 250);
  }
  function stopTick() { if (tickId) { clearInterval(tickId); tickId = null; } }

  function patchGame(st) {
    var me = st.you || {};
    var left = st.maxGuesses - (me.guesses || 0);
    var at = A.$('#bc-attempts');
    if (at) at.innerHTML = 'Guesses left: <b>' + Math.max(0, left) + '</b> / ' + st.maxGuesses;
    var rv = A.$('#bc-rivals');
    if (rv) rv.innerHTML = (st.players || []).map(function (p) {
      return '<div class="bc-rival' + (p.solved ? ' solved' : '') + (p.id === me.id ? ' me' : '') + '" title="' + esc(p.name) + '">' +
        '<span class="bc-r-em">' + esc(p.emoji) + '</span>' +
        '<span class="bc-r-n">' + esc(p.name.split(' ')[0]) + '</span>' +
        '<span class="bc-r-g">' + (p.solved ? '✓' : p.guesses + '🎯') + '</span>' +
      '</div>';
    }).join('');
    renderHistory(st);
    var inp = A.$('#bc-guess'), btn = A.$('#bc-submit');
    var done = me.solved || left <= 0 || st.status !== 'playing';
    if (inp) inp.disabled = !!done;
    if (btn) { btn.disabled = !!done; btn.textContent = me.solved ? 'Solved ✓' : (left <= 0 ? 'No guesses' : 'Guess'); }
    var fb = A.$('#bc-fb');
    if (fb && me.solved) fb.innerHTML = '🎉 You solved it! Waiting for the round to end…';
    else if (fb && left <= 0) fb.textContent = 'Out of guesses — watch the results.';
  }

  function renderHistory(st) {
    var h = A.$('#bc-history'); if (!h) return;
    var gs = st.guesses || [];
    if (!gs.length) { h.innerHTML = '<p class="bc-empty">No guesses yet. Bulls = right spot, Cows = wrong spot.</p>'; return; }
    h.innerHTML = gs.slice().reverse().map(function (g) {
      var letters = g.guess.split('').map(function (ch, i) {
        // colour using the server counts is not per-letter; show neutral tiles + B/C totals
        return '<span class="bc-lt">' + esc(ch.toUpperCase()) + '</span>';
      }).join('');
      return '<div class="bc-row"><div class="bc-word">' + letters + '</div>' +
        '<div class="bc-score"><b class="b">🐂 ' + g.bulls + '</b><b class="c">🐄 ' + g.cows + '</b></div></div>';
    }).join('');
  }

  function submitGuess() {
    var inp = A.$('#bc-guess'); if (!inp || !lastState) return;
    var word = (inp.value || '').trim().toLowerCase();
    var len = lastState.length;
    if (!C.validWord(word, len)) { A.toast('Use a ' + len + '-letter word with no repeated letters'); inp.focus(); return; }
    var btn = A.$('#bc-submit'); btn.disabled = true;
    rpc('bc_submit_guess', { p_code: session.code, p_token: session.token, p_guess: word })
      .then(function (r) {
        inp.value = '';
        var fb = A.$('#bc-fb');
        if (fb) { fb.className = 'bc-fb show'; fb.innerHTML = '<b>' + r.bulls + ' 🐂 · ' + r.cows + ' 🐄</b>'; }
        return fetchState(false);
      })
      .catch(function (e) { A.toast(e.message || 'Guess rejected'); btn.disabled = false; });
  }

  /* ================= RESULT ================= */
  function renderResult(st) {
    stopTick();
    var me = st.you || {};
    var ranked = st.ranking || [];
    var winner = (st.players || []).filter(function (p) { return p.id === st.winnerId; })[0];
    var iAmHost = !!me.host;
    A.render(
      '<div class="bc-wrap" id="bc-root"><div id="bc-result">' +
        '<div class="card bc-result-hero">' +
          '<div class="bc-trophy">' + (winner ? '🏆' : '🤝') + '</div>' +
          '<h1>' + (winner ? esc(winner.name) + ' wins!' : 'It’s a draw!') + '</h1>' +
          '<p class="mute">The secret word was <span class="bc-secret">' + esc((st.secret || '').toUpperCase()) + '</span></p>' +
        '</div>' +
        '<div class="card bc-card"><div class="bc-ranks" id="bc-ranks">' +
          ranked.map(function (p) {
            var medal = p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : ('#' + p.rank);
            return '<div class="bc-rank' + (p.id === me.id ? ' me' : '') + (p.rank === 1 ? ' first' : '') + '">' +
              '<span class="bc-rank-pos">' + medal + '</span>' +
              '<span class="bc-pem">' + esc(p.emoji) + '</span>' +
              '<span class="bc-rank-name">' + esc(p.name) + (p.id === me.id ? ' (you)' : '') + '</span>' +
              '<span class="bc-rank-meta">' + (p.solved ? '✓ ' + mmss(p.finishMs) : (p.bestBulls + '🐂 best')) + ' · ' + p.guesses + ' guesses</span>' +
            '</div>';
          }).join('') +
        '</div></div>' +
        (iAmHost
          ? '<div class="bc-result-actions"><button class="btn primary big" id="bc-again">🔁 Play again</button>' +
            '<button class="btn ghost" id="bc-lobby">Return to lobby</button>' +
            '<button class="link" id="bc-leave3">Leave room</button></div>'
          : '<div class="bc-result-actions"><p class="mute">Waiting for the host to start another round…</p>' +
            '<button class="btn ghost" id="bc-leave3">Leave room</button></div>') +
      '</div></div>',
      {
        '#bc-again': function () { rematch(true); },
        '#bc-lobby': function () { rematch(false); },
        '#bc-leave3': leaveRoom
      },
      { back: leaveRoom, title: 'Results', mode: 'app' }
    );
  }
  function patchResult() { /* results are static once shown; polling continues for host rematch */
    if (lastState && lastState.status === 'lobby') { endedShown = false; renderLobby(lastState); }
  }
  function rematch(autoReady) {
    rpc('bc_rematch', { p_code: session.code, p_token: session.token })
      .then(function () {
        endedShown = false;
        if (autoReady) return rpc('bc_set_ready', { p_code: session.code, p_token: session.token, p_ready: true }).catch(function () {});
      })
      .then(function () { fetchState(true); })
      .catch(function (e) { A.toast(e.message); });
  }

  // expose for tests / deep links
  A.BullsArena = Arena;
})();
