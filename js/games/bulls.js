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
  var histCount = 0, rivalsSig = '', lobbySig = '';

  A.games.push({
    id: 'bulls', name: 'Bulls & Cows', emoji: '🐂',
    tagline: 'The classic word duel — pass one phone around the room, or open a private online room on separate phones.',
    min: 2, max: 12, mins: [10, 20], tags: ['brainy'], energy: 2,
    rules: [
      'One secret word. A <b>BULL</b> is a right letter in the right place; a <b>COW</b> is a right letter in the wrong place. Words have no repeated letters.',
      'Pass-and-play: hand the phone to each player for their own guesses. Online Arena: create a room, share the 4-letter code, and everyone plays on their own phone.',
      'Solve it first to win. If nobody does, the best bulls, then fewest guesses, then total bulls decide — ties are a draw.'
    ],
    start: function () { Local.chooseMode(); }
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
  Arena.home = function (prefillCode, prefillError) {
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
        '#bc-back': function () { Local.chooseMode(); },
        '#bc-tab-create': function () { A.$('#bc-pane-create').hidden = false; A.$('#bc-pane-join').hidden = true; A.$$('.bc-tabs .atab').forEach(function (b, i) { b.classList.toggle('on', i === 0); }); },
        '#bc-tab-join': function () { A.$('#bc-pane-create').hidden = true; A.$('#bc-pane-join').hidden = false; A.$$('.bc-tabs .atab').forEach(function (b, i) { b.classList.toggle('on', i === 1); }); A.$('#bc-code').focus(); },
        '#bc-emojis .bc-em': function (e, el) { A.$$('.bc-em').forEach(function (x) { x.classList.remove('on'); }); el.classList.add('on'); },
        '#bc-diffs .bc-diff': function (e, el) { A.$$('.bc-diff').forEach(function (x) { x.classList.remove('on'); }); el.classList.add('on'); },
        '#bc-create': function () { createRoom(); },
        '#bc-join': function () { joinRoom(); },
        '#bc-rejoin': function () { if (lastId) enterRoom(lastCode, lastId); }
      },
      { back: function () { Local.chooseMode(); }, title: 'Bulls & Cows', mode: 'app' }
    );

    // a shared ?bc= link that could not auto-join lands here with the code ready
    if (prefillCode) {
      var joinTab = A.$('#bc-tab-join'); if (joinTab) joinTab.click();
      var codeInput = A.$('#bc-code'); if (codeInput) codeInput.value = prefillCode;
      if (prefillError) { var pe = A.$('#bc-err'); if (pe) { pe.textContent = prefillError; pe.hidden = false; } }
    }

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
    lobbySig = '';
    var me = st.you || {};
    A.render(
      '<div class="bc-wrap" id="bc-root"><div id="bc-lobby">' +
        '<div class="bc-lobby-head card">' +
          '<p class="eyebrow">Private room</p>' +
          '<div class="bc-code-row"><span class="bc-code" id="bc-code-big">' + esc(st.code) + '</span>' +
            '<button class="bc-copy" id="bc-copy" title="Copy code">⧉ Copy code</button></div>' +
          '<button class="btn primary bc-share" id="bc-share">🔗 Share invite link</button>' +
          '<p class="mute small">Friends tap the link and land straight in this room — or enter code <b>' + esc(st.code) + '</b> in Join with code.</p>' +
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
        '#bc-share': shareInvite,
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
    if (box) {
      var sig = (st.players || []).map(function (p) { return p.id + ':' + (p.ready ? 1 : 0) + ':' + (p.host ? 1 : 0) + ':' + p.name; }).join('|');
      if (sig !== lobbySig) {
        lobbySig = sig;
        box.innerHTML = (st.players || []).map(function (p) {
          return '<div class="bc-player' + (p.id === me.id ? ' me' : '') + '">' +
            '<span class="bc-pem">' + esc(p.emoji) + '</span>' +
            '<span class="bc-pn">' + esc(p.name) + (p.host ? ' <span class="bc-crown" title="Host">👑</span>' : '') + (p.id === me.id ? ' <small>(you)</small>' : '') + '</span>' +
            '<span class="bc-ready ' + (p.ready ? 'yes' : 'no') + '">' + (p.ready ? '✓ Ready' : '…') + '</span>' +
          '</div>';
        }).join('');
      }
    }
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

  // A link that opens AATAA straight into this room (code carried in ?bc=).
  function inviteLink(code) {
    var base = (A.siteUrl && A.siteUrl()) || (location.origin + location.pathname);
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'bc=' + encodeURIComponent(code);
  }
  function inviteCodeFromURL(search) {
    try {
      var s = search != null ? String(search) : location.search;
      var qi = s.indexOf('?');
      if (qi >= 0) s = s.slice(qi + 1);
      var hi = s.indexOf('#');
      if (hi >= 0) s = s.slice(0, hi);
      var q = new URLSearchParams(s);
      var c = (q.get('bc') || '').trim().toUpperCase();
      return /^[A-Z0-9]{4}$/.test(c) ? c : null;
    } catch (e) { return null; }
  }
  function shareInvite() {
    if (!session) return;
    var code = session.code, url = inviteLink(code);
    var text = 'Join my Bulls & Cows room on AATAA! Code ' + code + ' — ';
    if (navigator.share) {
      navigator.share({ title: 'Bulls & Cows · room ' + code, text: text, url: url }).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { A.toast('Invite link copied — send it to friends'); }).catch(function () { A.toast(url); });
    } else {
      A.toast(url);
    }
  }

  // Deep link: ?bc=CODE -> join immediately with a remembered/guest identity.
  function guestIdentity(code) {
    var name = rememberedName(), emoji = rememberedEmoji();
    if (!name) {
      name = 'Player ' + Math.floor(1000 + Math.random() * 9000);
      rememberProfile(name, emoji);
    }
    var existing = storedIdentity(code);
    return existing || { name: name, emoji: emoji };
  }
  function openInvite(code) {
    code = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) { Arena.home(); return; }
    var identity = guestIdentity(code);
    // simple joining screen so the tap gets immediate feedback
    A.render(
      '<div class="bc-wrap"><div class="card bc-joining"><div class="bc-logo">🐂</div>' +
        '<h2>Joining room ' + esc(code) + '…</h2><p class="mute">Setting up your seat at the table.</p>' +
        '<div class="spinner hit"></div></div></div>',
      {}, { back: function () { Arena.home(); }, title: 'Bulls & Cows', mode: 'app' }
    );
    rpc('bc_join_room', {
      p_code: code, p_name: identity.name, p_emoji: identity.emoji,
      p_token: identity.token || null
    }).then(function (r) {
      var s = { code: r.code, token: r.token, playerId: r.playerId, name: identity.name, emoji: identity.emoji };
      saveIdentity(s);
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
      enterRoom(r.code, s);
      A.toast('Joined room ' + r.code + ' — tap Ready');
    }).catch(function (e) {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (err) {}
      // room gone / started / full: land on the join tab with the code prefilled
      Arena.home(code, (e && e.message) || 'Could not join that room.');
    });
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
            '<input id="bc-guess" class="bc-guess-input" maxlength="' + len + '" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + new Array(len + 1).join('•') + '" aria-label="Your guess">' +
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
    rivalsSig = '';
    renderHistory(st);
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
    if (rv) {
      var sig = (st.players || []).map(function (p) { return p.id + ':' + p.guesses + ':' + (p.solved ? 1 : 0); }).join('|');
      if (sig !== rivalsSig) {
        rivalsSig = sig;
        rv.innerHTML = (st.players || []).map(function (p) {
          return '<div class="bc-rival' + (p.solved ? ' solved' : '') + (p.id === me.id ? ' me' : '') + '" title="' + esc(p.name) + '">' +
            '<span class="bc-r-em">' + esc(p.emoji) + '</span>' +
            '<span class="bc-r-n">' + esc(p.name.split(' ')[0]) + '</span>' +
            '<span class="bc-r-g">' + (p.solved ? '✓' : p.guesses + '🎯') + '</span>' +
          '</div>';
        }).join('');
      }
    }
    updateHistory(st);
    var inp = A.$('#bc-guess'), btn = A.$('#bc-submit');
    var done = me.solved || left <= 0 || st.status !== 'playing';
    if (inp) inp.disabled = !!done;
    if (btn) { btn.disabled = !!done; btn.textContent = me.solved ? 'Solved ✓' : (left <= 0 ? 'No guesses' : 'Guess'); }
    var fb = A.$('#bc-fb');
    if (fb && me.solved) fb.innerHTML = '🎉 You solved it! Waiting for the round to end…';
    else if (fb && left <= 0) fb.textContent = 'Out of guesses — watch the results.';
  }

  function historyRowHTML(g, isNew) {
    var letters = g.guess.split('').map(function (ch) {
      return '<span class="bc-lt">' + esc(ch.toUpperCase()) + '</span>';
    }).join('');
    return '<div class="bc-row' + (isNew ? ' new' : '') + '"><div class="bc-word">' + letters + '</div>' +
      '<div class="bc-score"><b class="b">🐂 ' + g.bulls + '</b><b class="c">🐄 ' + g.cows + '</b></div></div>';
  }
  function renderHistory(st) {
    var h = A.$('#bc-history'); if (!h) return;
    var gs = st.guesses || []; histCount = gs.length;
    if (!gs.length) { h.innerHTML = '<p class="bc-empty">No guesses yet. Bulls = right spot, Cows = wrong spot.</p>'; return; }
    h.innerHTML = gs.slice().reverse().map(function (g) { return historyRowHTML(g, false); }).join('');
  }
  // Polls must not rebuild (and re-animate) rows that already exist: prepend only new guesses.
  function updateHistory(st) {
    var h = A.$('#bc-history'); if (!h) return;
    var gs = st.guesses || [];
    if (gs.length === histCount) return;
    if (gs.length < histCount) { renderHistory(st); return; }
    var empty = h.querySelector('.bc-empty'); if (empty) empty.remove();
    for (var i = histCount; i < gs.length; i++) h.insertAdjacentHTML('afterbegin', historyRowHTML(gs[i], true));
    histCount = gs.length;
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

  /* =====================================================================
     SINGLE-PHONE PASS-AND-PLAY (the classic AATAA party flow)
     One app-chosen secret; each player gets the phone for their own run of
     guesses. Scoring/ranking mirrors the server rules in bulls-core.
     ===================================================================== */
  var Local = {};
  var L = null;   // active local match

  function localPlayers() {
    var ps = (A.S && A.S.players) || [];
    if (ps.length >= 2) return ps;
    // defensive fallback if started outside the normal flow
    return [{ name: 'Player 1', emoji: '🦊' }, { name: 'Player 2', emoji: '🐼' }];
  }

  Local.chooseMode = function () {
    stopPolling(); L = null;
    A.render(
      '<div class="bc-wrap" id="bc-root">' +
        '<div class="bc-hero"><div class="bc-logo">🐂</div>' +
          '<p class="eyebrow">Bulls &amp; Cows</p>' +
          '<h1>How do you want to <span class="grad">play?</span></h1>' +
          '<p class="mute">One secret word. Bulls = right letter, right spot · Cows = right letter, wrong spot.</p>' +
        '</div>' +
        '<button class="btn primary big bc-mode" id="bc-mode-local"><span>📱 Pass &amp; play on this phone</span><small>Everyone around one screen · 2–12 players</small></button>' +
        '<button class="btn ghost big bc-mode" id="bc-mode-online"><span>🌐 Online rooms</span><small>Create a code · everyone on their own phone</small></button>' +
        '<button class="link" id="bc-mode-back">← Back to games</button>' +
      '</div>',
      {
        '#bc-mode-local': function () { Local.setup(); },
        '#bc-mode-online': function () { Arena.home(); },
        '#bc-mode-back': function () { if (A.showPicks) A.showPicks(); else A.showHome(); }
      },
      { back: function () { if (A.showPicks) A.showPicks(); else A.showHome(); }, title: 'Bulls & Cows', mode: 'app' }
    );
  };

  Local.setup = function () {
    var diff = 'medium';
    A.render(
      '<div class="bc-wrap" id="bc-root">' +
        '<div class="bc-hero"><div class="bc-logo sm">📱</div><h1>Pass &amp; play</h1>' +
          '<p class="mute">The phone goes to each player in turn. Pick the word length:</p></div>' +
        '<div class="card bc-card">' +
          '<div class="bc-diffs" id="bc-local-diffs">' +
            ['easy', 'medium', 'hard'].map(function (d) {
              var info = C.DIFF[d];
              return '<button type="button" class="bc-diff' + (d === 'medium' ? ' on' : '') + '" data-d="' + d + '"><b>' + info.label + '</b><small>' + info.len + ' letters · ' + info.max + ' guesses</small></button>';
            }).join('') +
          '</div>' +
          '<p class="bc-local-players" id="bc-local-players"></p>' +
          '<button class="btn primary big" id="bc-local-start">Start round</button>' +
          '<button class="link" id="bc-local-back">← Change mode</button>' +
        '</div>' +
      '</div>',
      {
        '#bc-local-diffs .bc-diff': function (e, el) {
          diff = el.dataset.d;
          A.$$('#bc-local-diffs .bc-diff').forEach(function (x) { x.classList.toggle('on', x === el); });
        },
        '#bc-local-start': function () { startLocal(diff); },
        '#bc-local-back': function () { Local.chooseMode(); }
      },
      { back: Local.chooseMode, title: 'Pass & play', mode: 'app' }
    );
    var ps = localPlayers();
    var box = A.$('#bc-local-players');
    if (box) box.innerHTML = ps.map(function (p) {
      return '<span class="bc-lp"><span>' + esc(p.emoji || '🙂') + '</span>' + esc(p.name) + '</span>';
    }).join('');
  };

  function startLocal(diffKey) {
    var d = C.diffFor(diffKey);
    var ps = localPlayers();
    L = {
      diff: d,
      secret: C.pickLocalWord(d.len),
      players: ps.map(function (p) {
        return { name: p.name, emoji: p.emoji || '🙂', guesses: [], count: 0,
          bestBulls: 0, bestCows: 0, totalBulls: 0, solved: false, finishMs: null, startedAt: 0 };
      }),
      idx: 0
    };
    renderPass();
  }

  function curP() { return L.players[L.idx]; }

  function renderPass() {
    var p = curP();
    p.startedAt = Date.now();
    A.render(
      '<div class="bc-wrap" id="bc-root"><div class="card bc-pass">' +
        '<div class="bc-pass-em">' + esc(p.emoji) + '</div>' +
        '<p class="eyebrow">Pass the phone</p>' +
        '<h1>' + esc(p.name) + '</h1>' +
        '<p class="mute">Make sure only ' + esc(p.name.split(' ')[0]) + ' can see the screen, then start their challenge.</p>' +
        '<button class="btn primary big" id="bc-pass-ready">I’m ' + esc(p.name.split(' ')[0]) + ' — ready</button>' +
      '</div></div>',
      { '#bc-pass-ready': renderTurn },
      { back: Local.chooseMode, title: 'Pass & play', mode: 'app' }
    );
  }

  function renderTurn() {
    var p = curP(), d = L.diff;
    A.render(
      '<div class="bc-wrap" id="bc-root"><div id="bc-local-turn">' +
        '<div class="bc-game-top card">' +
          '<div class="bc-gt-left"><span class="bc-pem">' + esc(p.emoji) + '</span><b>' + esc(p.name) + '</b>' +
            '<span class="bc-diff-pill">' + d.label + ' · ' + d.len + '</span></div>' +
          '<div class="bc-attempts" style="padding:0"><span id="bc-l-attempts"></span></div>' +
        '</div>' +
        '<div class="card bc-guess-card">' +
          '<div class="bc-history" id="bc-l-history"></div>' +
          '<div class="bc-input-row">' +
            '<input id="bc-l-guess" class="bc-guess-input" maxlength="' + d.len + '" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + new Array(d.len + 1).join('•') + '" aria-label="Your guess">' +
            '<button class="btn primary" id="bc-l-submit">Guess</button>' +
          '</div>' +
          '<p class="bc-fb" id="bc-l-fb"></p>' +
          '<button class="btn ghost" id="bc-l-next" hidden></button>' +
        '</div>' +
      '</div></div>',
      {
        '#bc-l-submit': submitLocalGuess,
        '#bc-l-next': nextPlayer
      },
      { back: Local.chooseMode, title: 'Bulls & Cows', mode: 'app' }
    );
    var inp = A.$('#bc-l-guess');
    inp.addEventListener('input', function () { inp.value = C.sanitizeGuess(inp.value, d.len).toUpperCase(); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submitLocalGuess(); });
    paintLocalTurn();
    setTimeout(function () { var g = A.$('#bc-l-guess'); if (g && !g.disabled) g.focus(); }, 80);
  }

  function paintLocalTurn(justGuessed) {
    var p = curP(), d = L.diff;
    var left = d.max - p.count;
    var at = A.$('#bc-l-attempts');
    if (at) at.innerHTML = 'Guesses left: <b>' + Math.max(0, left) + '</b> / ' + d.max;
    var h = A.$('#bc-l-history');
    if (h) {
      h.innerHTML = p.guesses.length ? p.guesses.slice().reverse().map(function (g, ri) {
        var letters = g.guess.split('').map(function (ch) { return '<span class="bc-lt">' + esc(ch.toUpperCase()) + '</span>'; }).join('');
        return '<div class="bc-row' + (justGuessed && ri === 0 ? ' new' : '') + '"><div class="bc-word">' + letters + '</div>' +
          '<div class="bc-score"><b class="b">🐂 ' + g.bulls + '</b><b class="c">🐄 ' + g.cows + '</b></div></div>';
      }).join('') : '<p class="bc-empty">No guesses yet. Bulls = right spot, Cows = wrong spot.</p>';
    }
    var inp = A.$('#bc-l-guess'), btn = A.$('#bc-l-submit'), next = A.$('#bc-l-next');
    var done = p.solved || p.count >= d.max;
    if (inp) inp.disabled = done;
    if (btn) btn.disabled = done;
    if (next) {
      next.hidden = !done;
      var last = L.idx >= L.players.length - 1;
      next.textContent = p.solved ? (last ? 'See results 🏆' : 'Next player →') : (last ? 'See results' : 'Next player →');
      next.className = 'btn primary big';
    }
    var fb = A.$('#bc-l-fb');
    if (fb && p.solved) { fb.className = 'bc-fb show'; fb.innerHTML = '🎉 ' + esc(p.name) + ' solved it in ' + p.count + ' guess' + (p.count === 1 ? '' : 'es') + '!'; }
    else if (fb && p.count >= d.max) { fb.className = 'bc-fb'; fb.textContent = 'Out of guesses.'; }
  }

  function submitLocalGuess() {
    var p = curP(), d = L.diff;
    var inp = A.$('#bc-l-guess');
    var word = (inp.value || '').trim().toLowerCase();
    if (!C.validWord(word, d.len)) { A.toast('Use a ' + d.len + '-letter word with no repeated letters'); inp.focus(); return; }
    if (p.guesses.some(function (g) { return g.guess === word; })) { A.toast('Already tried that word'); return; }
    var r = C.scoreGuess(L.secret, word);
    p.guesses.push({ guess: word, bulls: r.bulls, cows: r.cows });
    p.count++;
    p.bestBulls = Math.max(p.bestBulls, r.bulls);
    p.bestCows = Math.max(p.bestCows, r.cows);
    p.totalBulls += r.bulls;
    if (r.bulls === d.len) { p.solved = true; p.finishMs = Date.now() - p.startedAt; }
    inp.value = '';
    // the new history row already shows the BULL/COW badges; no duplicate count line
    paintLocalTurn(true);
  }

  function nextPlayer() {
    if (L.idx < L.players.length - 1) { L.idx++; renderPass(); }
    else renderLocalResults();
  }

  function renderLocalResults() {
    var ranked = C.rankPlayers(L.players);
    var topDraw = C.topIsDraw(ranked);
    var winner = topDraw ? null : ranked[0];
    A.render(
      '<div class="bc-wrap" id="bc-root"><div id="bc-local-result">' +
        '<div class="card bc-result-hero">' +
          '<div class="bc-trophy">' + (winner ? '🏆' : '🤝') + '</div>' +
          '<h1>' + (winner ? esc(winner.name) + ' wins!' : 'It’s a draw!') + '</h1>' +
          '<p class="mute">The secret word was <span class="bc-secret">' + esc(L.secret.toUpperCase()) + '</span></p>' +
        '</div>' +
        '<div class="card bc-card"><div class="bc-ranks">' +
          ranked.map(function (p, i) {
            var medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : ('#' + (i + 1));
            return '<div class="bc-rank' + (i === 0 ? ' first' : '') + '">' +
              '<span class="bc-rank-pos">' + medal + '</span>' +
              '<span class="bc-pem">' + esc(p.emoji) + '</span>' +
              '<span class="bc-rank-name">' + esc(p.name) + '</span>' +
              '<span class="bc-rank-meta">' +
                (p.solved ? '✓ ' + mmss(p.finishMs) : p.bestBulls + '🐂 best') +
                ' · ' + p.count + ' guess' + (p.count === 1 ? '' : 'es') +
              '</span>' +
            '</div>';
          }).join('') +
        '</div></div>' +
        '<div class="bc-result-actions">' +
          '<button class="btn primary big" id="bc-l-again">🔁 Play again</button>' +
          '<button class="btn ghost" id="bc-l-mode">Change mode</button>' +
          '<button class="link" id="bc-l-home">Back to games</button>' +
        '</div>' +
      '</div></div>',
      {
        '#bc-l-again': function () { startLocal(L.diff.key); },
        '#bc-l-mode': function () { Local.chooseMode(); },
        '#bc-l-home': function () { if (A.showPicks) A.showPicks(); else A.showHome(); }
      },
      { back: Local.chooseMode, title: 'Results', mode: 'app' }
    );
  }

  // expose for tests / deep links
  Arena.inviteLink = inviteLink;
  Arena.inviteCodeFromURL = inviteCodeFromURL;
  Arena.openInvite = openInvite;
  A.BullsArena = Arena;
  A.BullsLocal = Local;

  // A friend opened a shared invite link (?bc=CODE): drop them straight into the room.
  function bootInvite() {
    try {
      var code = inviteCodeFromURL();
      if (code) openInvite(code);
    } catch (e) { /* never let deep-link handling break boot */ }
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'complete') setTimeout(bootInvite, 350);
    else if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('load', function () { setTimeout(bootInvite, 350); });
    }
  }
})();
