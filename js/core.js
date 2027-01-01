/* AATAA core: tiny helpers + reusable screens. No frameworks, no build step. */
(function () {
  'use strict';
  var A = window.AATAA = { games: [], data: {}, picks: null, seen: [], cleanups: [], cur: null };

  A.S = { count: 5, pack: 'avengers', players: [], age: 'mixed', who: 'friends', occ: 'any', vibes: [], time: 20, sound: true, lang: 'en' };

  /* ---------- tiny utils ---------- */
  A.$ = function (s, r) { return (r || document).querySelector(s); };
  A.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  A.rand = function (n) { return Math.floor(Math.random() * n); };
  A.pick = function (a) { return a[A.rand(a.length)]; };
  A.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = A.rand(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  A.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------- saved preferences (localStorage only, optional) ---------- */
  A.save = function () {
    try {
      var S = A.S;
      localStorage.setItem('aataa.prefs', JSON.stringify({ count: S.count, pack: S.pack, age: S.age, who: S.who, occ: S.occ, lang: S.lang, vibes: S.vibes, time: S.time, sound: S.sound, voice: !!S.voice, ready: !!S.ready, surprise: S.surprise !== false, players: S.players }));
    } catch (e) {}
  };
  A.load = function () {
    try {
      var p = JSON.parse(localStorage.getItem('aataa.prefs') || 'null');
      if (p) Object.keys(p).forEach(function (k) { A.S[k] = p[k]; });
    } catch (e) {}
  };

  /* ---------- content filtering ----------
     Items are plain strings (for everyone) or {t, m, a, d}:
       m = minimum age tier (1 = 18+, 2 = 25+), a = audiences it is for (friends | family | strangers | colleagues | kids), d = 1 for "deep talk" */
  A.aud = function () { return A.S.who || 'friends'; };
  A.audOK = function (list) { return !list || list.indexOf(A.aud()) >= 0; };
  A.ageRank = function () { return A.aud() === 'kids' ? 0 : ({ teen: 0, young: 1, adult: 2, mixed: 0 }[A.S.age] || 0); };
  A.txt = function (x) { return typeof x === 'string' ? x : x.t; };

  /* ---------- language: English (default) or Hinglish (Hindi in English letters), chosen by the players ----------
     Hinglish lives in data/hi-*.js as a map { "English prompt": "Hinglish prompt" }. Anything without an entry simply stays in English,
     so the app is never half-empty. No-repeat memory always uses the English text, so switching language never resets it. */
  A.lang = function () { return A.S.lang === 'hi' ? 'hi' : 'en'; };
  A.tr = function (t) { return A.lang() === 'hi' && A.data.hi && A.data.hi[t] ? A.data.hi[t] : t; };
  A.L = function (en, hi) { return A.lang() === 'hi' && hi ? hi : en; };          // for the odd inline label
  var rev = null;
  A.en = function (t) {                                                           // Hinglish text → its English original
    if (!rev) { rev = {}; var m = A.data.hi || {}; Object.keys(m).forEach(function (k) { rev[m[k]] = k; }); }
    return rev[t] || t;
  };
  A.setLang = function (l) { A.S.lang = l === 'hi' ? 'hi' : 'en'; A.save(); A.paintLang(); };
  A.paintLang = function () {
    var b = A.$('#lang'); if (!b) return;
    b.textContent = A.lang() === 'hi' ? 'HI' : 'EN';
    b.classList.toggle('on', A.lang() === 'hi');
    b.setAttribute('aria-label', 'Language: ' + (A.lang() === 'hi' ? 'Hinglish' : 'English') + '. Tap to change');
    A.$$('.chip[data-g="lang"]').forEach(function (c) { c.classList.toggle('on', c.dataset.v === A.lang()); });
    if (A.lang() === 'hi') { A.hiWatch(); A.hiPaint(document.body); }
  };

  /* ---------- Hinglish for everything on screen ----------
     Prompts are translated by the games themselves (A.tr). Everything else (buttons, headings, riddles, mysteries, forfeits…) is
     translated here as it appears: every text node is looked up, whole, in the prompt map (A.data.hi) and in data/hi-ui.js
     (exact phrases, plus patterns for lines that contain a name or a number). A line with no translation simply stays English. */
  var hiCache = {}, hiCacheN = 0, hiObs = null;
  A.hiMiss = null;                                   // set to {} to collect the English lines that have no Hinglish yet (used by the tests)
  function hiText(core) {
    if (hiCache.hasOwnProperty(core)) return hiCache[core];
    var H = A.data.hi || {}, U = A.data.hiUI || {}, ex = U.exact || {}, out = null, i;
    function look(t) {
      if (H.hasOwnProperty(t)) return H[t];
      if (ex.hasOwnProperty(t)) return ex[t];
      var rx = U.rx || [];
      for (var k = 0; k < rx.length; k++) if (rx[k][0].test(t)) return t.replace(rx[k][0], rx[k][1]);
      return null;
    }
    out = look(core);
    if (out === null) {                              // "💡 A hint", "✓ Correct", "⏭ Skip": keep the symbols, translate the words
      var m = core.match(/^([^A-Za-z0-9]+)([\s\S]+)$/);
      if (m) { var r = look(m[2]); if (r !== null) out = m[1] + r; }
    }
    if (out === null) {                              // a trailing symbol or ellipsis: "Reading the vibe…"
      var m2 = core.match(/^([\s\S]*?[A-Za-z0-9)])([^A-Za-z0-9)]+)$/);
      if (m2) { var r2 = look(m2[1]); if (r2 !== null) out = r2 + m2[2]; }
    }
    if (hiCacheN < 4000) { hiCache[core] = out; hiCacheN++; }
    return out;
  }
  function hiNode(n) {
    var p = n.parentNode;
    if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CANVAS)$/.test(p.nodeName)) return;
    if (p.closest && p.closest('[data-hi-skip]')) return;
    var t = n.nodeValue;
    if (!t || !/[A-Za-z]{2}/.test(t)) return;
    var m = t.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2].replace(/\s+/g, ' ');
    if (!core) return;
    var out = hiText(core);
    if (out === null) { if (A.hiMiss && /[A-Za-z]{3}/.test(core)) A.hiMiss[core] = 1; return; }
    if (out !== core) n.nodeValue = m[1] + out + m[3];
  }
  A.hiPaint = function (root) {
    if (A.lang() !== 'hi' || !root) return;
    if (root.nodeType === 3) return hiNode(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(hiNode);
  };
  A.hiWatch = function () {
    if (hiObs || !window.MutationObserver) return;
    var cfg = { childList: true, characterData: true, subtree: true };
    hiObs = new MutationObserver(function (muts) {
      if (A.lang() !== 'hi') return;
      hiObs.disconnect();                            // our own edits must not wake us up again
      muts.forEach(function (m) {
        if (m.type === 'characterData') hiNode(m.target);
        else [].forEach.call(m.addedNodes, function (x) { A.hiPaint(x); });
      });
      hiObs.observe(document.body, cfg);
    });
    hiObs.observe(document.body, cfg);
  };
  // game rules and taglines have markup, so they are translated as whole items: A.data.hiGames[id] = { tagline, rules: [3] }
  A.gameRules = function (g) { var h = A.lang() === 'hi' && A.data.hiGames && A.data.hiGames[g.id]; return h && h.rules ? h.rules : g.rules; };
  A.gameTagline = function (g) { var h = A.lang() === 'hi' && A.data.hiGames && A.data.hiGames[g.id]; return h && h.tagline ? h.tagline : g.tagline; };

  /* Occasions: any | hostel | roadtrip | team | wedding | festival | party.
     An item with `o: [...]` is themed: it only appears when one of those occasions is picked, and is mixed in near the front. */
  A.occ = function () { return A.S.occ || 'any'; };
  A.occOK = function (list) { return !list || list.indexOf(A.occ()) >= 0; };
  A.occMix = function (list, isThemed) {
    if (A.occ() === 'any') return list;
    var th = list.filter(isThemed), rest = list.filter(function (x) { return !isThemed(x); }), out = [];
    while (th.length || rest.length) {
      if (th.length) out.push(th.shift());
      if (rest.length) out.push(rest.shift());
      if (rest.length) out.push(rest.shift());
    }
    return out;
  };

  A.ageOK = function (x) { return typeof x === 'string' ? true : ((x.m || 0) <= A.ageRank() && A.audOK(x.a) && A.occOK(x.o) && (!x.s || A.spicyOn())); };

  /* Spicy mode (cheeky, never explicit): only for close friends aged 18+, only after the group confirms, and never saved:
     it is off again next time the app opens. Spicy items carry s: 1 and are hidden unless this is on (see data/spicy.js). */
  A.spicyEligible = function () { return A.S.who === 'friends' && (A.S.age === 'young' || A.S.age === 'adult'); };
  A.spicyOn = function () { return !!A.S.spicy && A.spicyEligible(); };
  // mixes spicy prompts in with the regular ones, one for one, starting with a regular one to warm up
  A.spicyMix = function (list, isSpicy) {
    if (!A.spicyOn()) return list;
    var sp = list.filter(isSpicy), rest = list.filter(function (x) { return !isSpicy(x); }), out = [];
    while (sp.length || rest.length) {
      if (rest.length) out.push(rest.shift());
      if (sp.length) out.push(sp.shift());
    }
    return out;
  };
  // turn it on (after a clear 18+ confirmation) or off; `after` runs with the new state
  A.toggleSpicy = function (after) {
    if (A.S.spicy) { A.S.spicy = false; if (after) after(false); return; }
    if (!A.spicyEligible()) { A.toast('Spicy is for close friends aged 18+'); return; }
    A.dialog({ title: A.L('🌶️ Turn on spicy mode?', '🌶️ Spicy mode on karein?'),
      text: A.L('For adults only: everyone playing must be 18 or older. Cheeky and flirty, never explicit. Anyone can skip any prompt.',
        'Sirf badon ke liye: khelne wale sab 18 ya usse upar hone chahiye. Cheeky aur flirty, kabhi explicit nahi. Koi bhi prompt skip kar sakta hai.'),
      ok: A.L('Yes, we’re all 18+', 'Haan, hum sab 18+ hain'), cancel: A.L('Not now', 'Abhi nahi'),
      onOk: function () { A.S.spicy = true; A.toast('🌶️ Spicy mode on'); if (after) after(true); } });
  };

  // "Deep talk" vibe: only for people who know each other, mixes the open-up prompts in ahead of the light ones (2 deep : 1 light)
  A.depthOn = function () { return A.S.vibes.indexOf('deep') >= 0 && (A.aud() === 'friends' || A.aud() === 'family'); };
  A.depthMix = function (list, isDeep) {
    if (!A.depthOn()) return list;
    var deep = list.filter(isDeep), light = list.filter(function (x) { return !isDeep(x); }), out = [];
    while (deep.length || light.length) {
      if (deep.length) out.push(deep.shift());
      if (deep.length) out.push(deep.shift());
      if (light.length) out.push(light.shift());
    }
    return out;
  };

  // `key` turns on no-repeat memory: prompts this phone hasn't shown yet come first
  A.deck = function (arr, key) {
    var items = arr.filter(A.ageOK), deepSet = {}, themeSet = {}, spicySet = {};
    items.forEach(function (x) { if (typeof x !== 'string') { if (x.d) deepSet[x.t] = 1; if (x.o) themeSet[x.t] = 1; if (x.s) spicySet[x.t] = 1; } });
    var texts = items.map(A.txt);                                    // English first: order, depth and memory all use it
    var ordered = A.depthMix(key ? A.unseenFirst(key, texts) : A.shuffle(texts), function (t) { return !!deepSet[t]; });
    ordered = A.spicyMix(ordered, function (t) { return !!spicySet[t]; });
    ordered = A.occMix(ordered, function (t) { return !!themeSet[t]; });
    return ordered.map(A.tr);                                         // then show it in the chosen language
  };

  /* ---------- no-repeat memory (hashes only, localStorage) ---------- */
  A.idOf = function (x) {
    if (typeof x === 'string') return A.en(x);
    if (Array.isArray(x)) return x[0] + '|' + x[1];
    return x.q || x.t || x.title || JSON.stringify(x);
  };
  A.memGet = function () { try { return JSON.parse(localStorage.getItem('aataa.mem') || '{}'); } catch (e) { return {}; } };
  A.memSet = function (m) { try { localStorage.setItem('aataa.mem', JSON.stringify(m)); } catch (e) {} };
  A.hid = function (x) { return A.hash(A.idOf(x)).toString(36); };
  A.unseenFirst = function (key, items) {
    var m = A.memGet(), set = {};
    (m[key] || []).forEach(function (h) { set[h] = 1; });
    var all = items.map(function (x) { return { x: x, h: A.hid(x) }; });
    var fresh = all.filter(function (a) { return !set[a.h]; });
    if (!fresh.length) { m[key] = []; A.memSet(m); fresh = all; }       // seen everything: start a new cycle
    var rest = all.filter(function (a) { return fresh.indexOf(a) < 0; });
    return A.shuffle(fresh).concat(A.shuffle(rest)).map(function (a) { return a.x; });
  };
  A.mark = function (key, item) {
    var m = A.memGet(), h = A.hid(item), l = m[key] || (m[key] = []);
    if (l.indexOf(h) < 0) { l.push(h); if (l.length > 800) l.shift(); }
    A.memSet(m);
  };
  A.resetMemory = function () { try { localStorage.removeItem('aataa.mem'); } catch (e) {} };

  /* ---------- players ---------- */
  A.makePlayers = function () {
    var pk = A.data.packs[A.S.pack];
    A.S.players = A.shuffle(pk.names).slice(0, A.S.count).map(function (n) { return { name: n[0], emoji: n[1] }; });
  };
  A.syncPlayers = function () {
    var S = A.S;
    if (!S.players.length) return A.makePlayers();
    if (S.players.length > S.count) S.players = S.players.slice(0, S.count);
    while (S.players.length < S.count) {
      var pk = A.data.packs[S.pack];
      var used = S.players.map(function (p) { return p.name; });
      var free = pk.names.filter(function (n) { return used.indexOf(n[0]) < 0; });
      var n = free.length ? A.pick(free) : ['Player ' + (S.players.length + 1), '🙂'];
      S.players.push({ name: n[0], emoji: n[1] });
    }
  };
  A.avatar = function (p) { return '<span class="av">' + p.emoji + '</span>'; };
  A.who = function (p) { return A.avatar(p) + '<b>' + A.esc(p.name) + '</b>'; };
  A.pchips = function (players, cls) {
    return players.map(function (p, i) {
      return '<button class="pchip ' + (cls || '') + '" data-i="' + i + '">' + A.who(p) + '</button>';
    }).join('');
  };

  /* ---------- timers/listeners that die when the screen changes ---------- */
  // Everything below is pause-aware: while A.paused, intervals skip, timeouts wait, and A.now() stands still.
  A.paused = false; A.pausedAt = 0; A.pausedTotal = 0; A.timerActive = false;
  A.now = function () { var t = performance.now(); return t - A.pausedTotal - (A.paused ? t - A.pausedAt : 0); };
  A.setPaused = function (on) {
    if (on === A.paused) return;
    if (on) { A.paused = true; A.pausedAt = performance.now(); }
    else { A.pausedTotal += performance.now() - A.pausedAt; A.paused = false; }
  };
  A.interval = function (fn, ms) {
    var id = setInterval(function () { if (!A.paused) fn(); }, ms);
    A.cleanups.push(function () { clearInterval(id); }); return id;
  };
  A.timeout = function (fn, ms) {
    var id;
    function fire() { if (A.paused) { id = setTimeout(fire, 150); return; } fn(); }
    id = setTimeout(fire, ms);
    A.cleanups.push(function () { clearTimeout(id); }); return id;
  };
  // countdown on the real clock (never drifts, even if the phone throttles the page); onTick(secondsLeft) fires when the number changes
  A.clock = function (secs, onTick, onEnd) {
    var end = A.now() + secs * 1000, last = -1, over = false;
    A.timerActive = true;
    var id = setInterval(function () {
      var left = Math.max(0, Math.ceil((end - A.now()) / 1000));
      if (left !== last) { last = left; onTick(left); }
      if (left <= 0 && !over) { over = true; clearInterval(id); if (onEnd) onEnd(); }
    }, 200);
    A.cleanups.push(function () { clearInterval(id); });
  };
  A.onCleanup = function (fn) { A.cleanups.push(fn); };
  A.cleanup = function () {
    var c = A.cleanups; A.cleanups = []; A.timerActive = false;
    c.forEach(function (f) { try { f(); } catch (e) {} });
  };

  /* ---------- in-app dialogs (replace the browser's confirm/prompt pop-ups) ---------- */
  A.closeDlg = function () {
    var d = A.$('#dlg'); if (!d) return;
    if (d._autoPaused) A.setPaused(false);
    d.parentNode.removeChild(d);
  };
  // o: { title, text, input (initial value → shows a text box), ok, cancel, danger, pause, onOk(value) }
  /* ---------------- a friend walks in mid-game ----------------
     A game can register A.joinHook (set to null whenever a game starts) so it can grow its own per-player state.
     A.fit pads a per-player array up to the current head count, so hooks and results stay in step. */
  A.MAXP = 12;
  A.joinHook = null;
  A.fit = function (arr, v) { while (arr.length < A.S.players.length) arr.push(v == null ? 0 : v); return arr; };
  A.addPlayerBtn = function () {
    return A.S.players.length < A.MAXP || A.canLeave() ? '<button class="btn ghost" id="addp">' + (A.S.players.length < A.MAXP ? '➕ A friend just walked in' : '👋 Someone’s leaving') + '</button>' : '';
  };
  var FUN_TITLES = ['the Chaos Captain', 'the Snack Inspector', 'the Meme Lord', 'the Plot Twist', 'the Vibe Curator', 'the Main Character',
    'the Gossip Radar', 'the Last-Minute Legend', 'the Party Starter', 'the Lone Brain Cell', 'the Lie Detector', 'the Dark Horse', 'the Guest of Honour'];
  A.funTitle = function (name) { return name + ' ' + A.pick(FUN_TITLES); };
  function welcomeLine(name) {
    var hi = A.lang && A.lang() === 'hi';
    return A.pick(hi
      ? [name + ' aa gaya! Ab maza double 🎉', name + ' ki entry ho gayi! 🔥', 'Sab normal raho. ' + name + ' aa gaye hain 😎']
      : [name + ' has entered the chat 💬', 'Everyone act normal. ' + name + ' is here 😎', name + ' just raised the fun average 📈', 'Plot twist: ' + name + ' showed up! 🎉']);
  }
  // emojis a friend can pick: unused ones from the pack first, plus some always-fun extras
  A.avatarChoices = function (ps) {
    var used = {}; ps.forEach(function (p) { used[p.emoji] = 1; });
    var pk = ((A.data.packs[A.S.pack] || {}).names || []).map(function (n) { return n[1]; });
    var extra = ['😎', '🤩', '🥳', '😈', '🦄', '🔥', '👑', '🍕', '🚀', '🌈', '🐉', '🎸'];
    return A.shuffle(pk.concat(extra).filter(function (e, i, a) { return !used[e] && a.indexOf(e) === i; }));
  };
  // full-screen welcome moment for the new player: big avatar, their name in lights, confetti and the host voice
  A.welcome = function (p) {
    var old = A.$('#welcome'); if (old) old.parentNode.removeChild(old);
    var d = document.createElement('div'); d.id = 'welcome'; d.className = 'sheet welcome'; d.setAttribute('role', 'dialog');
    d.innerHTML = '<div class="sheetcard card wcard"><div class="wav">' + p.emoji + '</div><h2>' + A.L('Welcome, ', 'Swagat hai, ') + '<span class="grad">' + A.esc(p.name) + '</span>!</h2>' +
      '<p class="wtitle">' + A.esc(A.funTitle(p.name)) + '</p><p class="mute">' + A.esc(welcomeLine(p.name)) + '</p>' +
      '<button class="btn primary big" id="wgo">' + A.L('Let’s play', 'Chalo khelte hain') + '</button></div>';
    document.body.appendChild(d);
    function bye() { if (d.parentNode) d.parentNode.removeChild(d); }
    A.$('#wgo').onclick = bye; d.addEventListener('click', function (e) { if (e.target === d) bye(); });
    setTimeout(bye, 5200);
    A.confetti(70); A.sfx('win'); A.buzz([30, 20, 30]); A.say('Welcome, ' + p.name + '!');
  };

  A.addPlayer = function (after) {
    var ps = A.S.players;
    if (ps.length >= A.MAXP) { if (A.canLeave()) A.leaveSheet(after); else A.toast('Max ' + A.MAXP + ' players'); return; }
    var pk = (A.data.packs[A.S.pack] || {}).names || [];
    var usedN = {}, usedE = {};
    ps.forEach(function (p) { usedN[p.name.toLowerCase()] = 1; usedE[p.emoji] = 1; });
    var free = pk.filter(function (n) { return !usedN[n[0].toLowerCase()] && !usedE[n[1]]; });
    var sug = free.length ? A.pick(free) : A.pick(pk.length ? pk : [['Guest', '🙂']]);
    var avs = A.avatarChoices(ps);
    var emoji = usedE[sug[1]] ? (avs[0] || sug[1]) : sug[1];
    var choices = [emoji].concat(avs.filter(function (e) { return e !== emoji; })).slice(0, 9);
    A.closeDlg();
    var d = document.createElement('div'); d.id = 'dlg'; d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="sheetcard card"><h3>' + A.L('Who just joined? 🎉', 'Kaun aaya hai? 🎉') + '</h3>' +
      '<p class="mute">' + A.L('Everyone loves seeing their own name. Type it in, and pick a face!', 'Apna naam dekhna sabko pasand hai. Naam likho aur apna face chuno!') + '</p>' +
      '<div class="joinav" id="jav">' + emoji + '</div>' +
      '<div class="emopick" id="jemo">' + choices.map(function (e) { return '<button type="button" class="emo' + (e === emoji ? ' on' : '') + '" data-e="' + e + '" aria-label="Pick ' + e + '">' + e + '</button>'; }).join('') + '</div>' +
      '<input type="text" id="dlgin" maxlength="14" autocomplete="off" placeholder="' + A.esc(A.L('Their name', 'Unka naam')) + '" value="">' +
      '<p class="jprev" id="jprev" aria-live="polite"></p>' +
      '<div class="row2"><button class="btn ghost" id="dlgno">Never mind</button><button class="btn primary" id="dlgok">' + A.L('Add them', 'Add karo') + '</button></div>' +
      (A.canLeave() ? '<p class="leavep"><button type="button" class="link" id="leavelink">' + A.L('👋 Someone’s leaving instead?', '👋 Koi ja raha hai kya?') + '</button></p>' : '') + '</div>';
    document.body.appendChild(d);
    var inp = A.$('#dlgin'), prev = A.$('#jprev');
    function paint() {
      var v = inp.value.trim();
      prev.innerHTML = v ? A.L('Hi, ', 'Namaste, ') + '<b>' + A.esc(v) + '</b>! 👋' : A.L('Leave it empty and we’ll call them ', 'Khaali chhodo to hum bulayenge ') + '<b>' + A.esc(sug[0]) + '</b>';
    }
    paint(); inp.addEventListener('input', paint);
    A.$$('.emo', d).forEach(function (b) {
      b.onclick = function () {
        emoji = b.dataset.e; A.$('#jav').textContent = emoji;
        A.$$('.emo', d).forEach(function (x) { x.classList.toggle('on', x === b); });
        A.beep(660, 50);
      };
    });
    function yes() {
      var name = inp.value.trim().slice(0, 14) || sug[0];
      if (usedN[name.toLowerCase()]) {
        prev.innerHTML = '<span class="err">' + A.esc(name) + A.L(' is already playing. Try another name!', ' pehle se khel raha hai. Koi aur naam try karo!') + '</span>';
        inp.focus(); inp.select(); return;
      }
      var p = { name: name, emoji: emoji };
      A.closeDlg();
      ps.push(p);
      if (A.progEvent) A.progEvent('join');
      A.S.count = ps.length; if (A.save) A.save();
      if (A.night && A.night.active) A.fit(A.night.pts);
      if (A.joinHook) A.joinHook();
      if (A.nightSave) A.nightSave();
      if (after) after();
      A.welcome(p);
    }
    A.$('#dlgok').onclick = yes;
    A.$('#dlgno').onclick = A.closeDlg;
    d.addEventListener('click', function (e) { if (e.target === d) A.closeDlg(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') A.closeDlg(); else if (e.key === 'Enter') { e.preventDefault(); yes(); } });
    var lv = A.$('#leavelink'); if (lv) lv.onclick = function () { A.leaveSheet(after); };
    inp.focus();
  };

  /* A friend heads home: remove them from the table without losing anyone else's score.
     A game that keeps per-player state registers A.leaveHook(index) (cleared at game start, like joinHook) and splices its own arrays. */
  A.leaveHook = null;
  A.minPlayers = function () { return Math.max(2, A.cur && A.cur.min ? A.cur.min : 2); };
  A.canLeave = function () { return A.S.players.length > A.minPlayers(); };
  A.removePlayer = function (i) {
    var ps = A.S.players, p = ps[i];
    if (!p || !A.canLeave()) return null;
    ps.splice(i, 1);
    A.S.count = ps.length; if (A.save) A.save();
    if (A.night && A.night.active && A.night.pts) A.night.pts.splice(i, 1);
    if (A.leaveHook) A.leaveHook(i);
    if (A.nightSave) A.nightSave();
    return p;
  };
  A.leaveSheet = function (after) {
    A.closeDlg();
    var ps = A.S.players, pick = -1;
    var d = document.createElement('div'); d.id = 'dlg'; d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="sheetcard card"><h3>' + A.L('Who’s heading out? 👋', 'Kaun ja raha hai? 👋') + '</h3>' +
      '<p class="mute">' + A.L('Their score goes with them. Everyone else keeps theirs.', 'Unka score unke saath jayega. Baaki sabka score wahi rahega.') + '</p>' +
      '<div class="pgrid" id="lvgrid">' + ps.map(function (p, i) { return '<button type="button" class="pchip" data-i="' + i + '">' + A.who(p) + '</button>'; }).join('') + '</div>' +
      '<div class="row2"><button class="btn ghost" id="dlgno">Never mind</button><button class="btn danger" id="dlgok" disabled>' + A.L('Say bye', 'Bye bolo') + '</button></div></div>';
    document.body.appendChild(d);
    A.$$('.pchip', d).forEach(function (b) {
      b.onclick = function () {
        pick = +b.dataset.i;
        A.$$('.pchip', d).forEach(function (x) { x.classList.toggle('sel', x === b); });
        A.$('#dlgok').disabled = false; A.beep(520, 40);
      };
    });
    A.$('#dlgno').onclick = A.closeDlg;
    A.$('#dlgok').onclick = function () {
      if (pick < 0) return;
      var p = A.removePlayer(pick);
      A.closeDlg();
      if (!p) return;
      A.toast(p.emoji + ' ' + A.L(p.name + ' has left. Come back soon!', p.name + ' chala gaya. Wapas aana!'), 2600);
      if (after) after({ left: pick });
    };
    d.addEventListener('click', function (e) { if (e.target === d) A.closeDlg(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') A.closeDlg(); });
  };

  // a forfeit for whoever loses: only ones that suit this crowd (some are written for friends and family only)
  A.forfeit = function () {
    var list = (A.data.bomb.forfeits || []).filter(A.ageOK);
    return A.txt(A.pick(list.length ? list : A.data.bomb.forfeits));
  };

  A.dialog = function (o) {
    A.closeDlg();
    var d = document.createElement('div');
    d.id = 'dlg'; d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="sheetcard card"><h3>' + A.esc(o.title) + '</h3>' +
      (o.text ? '<p class="mute">' + A.esc(o.text) + '</p>' : '') +
      (o.input !== undefined ? '<input type="text" id="dlgin" maxlength="' + (o.max || 40) + '" value="' + A.esc(o.input) + '">' : '') +
      '<div class="row2"><button class="btn ghost" id="dlgno">' + A.esc(o.cancel || 'Cancel') + '</button>' +
      '<button class="btn ' + (o.danger ? 'danger' : 'primary') + '" id="dlgok">' + A.esc(o.ok || 'OK') + '</button></div></div>';
    if (o.pause && !A.paused) { A.setPaused(true); d._autoPaused = true; }
    document.body.appendChild(d);
    function yes() {
      var v = o.input !== undefined ? A.$('#dlgin').value : null;
      A.closeDlg(); if (o.onOk) o.onOk(v);
    }
    A.$('#dlgok').onclick = yes;
    A.$('#dlgno').onclick = A.closeDlg;
    d.addEventListener('click', function (e) { if (e.target === d) A.closeDlg(); });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') A.closeDlg(); else if (e.key === 'Enter' && o.input !== undefined) { e.preventDefault(); yes(); }
    });
    var inp = A.$('#dlgin'); if (inp) { inp.focus(); inp.select(); } else A.$('#dlgok').focus();
  };

  /* ---------- the one render function every screen uses ---------- */
  A.leave = function () {
    A.dialog({ title: 'Leave this game?', text: 'This game’s scores will be lost.', ok: 'Leave', cancel: 'Keep playing', danger: true, pause: true,
      onOk: function () { A.showPicks(); } });
  };

  // each game gets its own colour pair, used for buttons, glows and highlights
  A.accents = {
    likely: ['#ff4d8d', '#ff9a3c'], wyr: ['#5b8cff', '#a855f7'], riddles: ['#2ee6c5', '#5b8cff'],
    imposter: ['#a855f7', '#ff4d8d'], mystery: ['#ffd23f', '#ff8a3c'], tod: ['#ff4d8d', '#8b5cf6'],
    bomb: ['#ff5468', '#ff9a3c'], charades: ['#34d399', '#2ee6c5'], whoami: ['#5b8cff', '#2ee6c5'],
    twotruths: ['#ffd23f', '#ff4d8d'], rank: ['#a855f7', '#5b8cff'], never: ['#ff9a3c', '#ff4d8d'], reaction: ['#34d399', '#ffd23f'],
    forbidden: ['#ff5468', '#ffd23f'], drawpass: ['#2ee6c5', '#a855f7'],
    bulls: ['#ffb020', '#ff5d5d'],
    _: ['#ff4d8d', '#ff9a3c']
  };
  A.accentFor = function (id) { return A.accents[id] || A.accents._; };
  A.setAccent = function (id) {
    var ac = A.accentFor(id), r = document.documentElement.style;
    r.setProperty('--a1', ac[0]); r.setProperty('--a2', ac[1]);
  };

  A.render = function (html, handlers, opts) {
    opts = opts || {};
    A.cleanup();
    A.hush();
    var app = A.$('#app');
    app.innerHTML = '<section class="screen ' + (opts.cls || '') + '">' + html + '</section>';
    window.scrollTo(0, 0);
    // tap a prompt card to hear it again when the host voice is on
    A.$$('.prompt', app).forEach(function (el) { el.addEventListener('click', function () { A.say(el.innerText); }); });
    Object.keys(handlers || {}).forEach(function (sel) {
      A.$$(sel, app).forEach(function (el) {
        el.addEventListener('click', function (ev) { A.unlockAudio(); A.buzz(6); handlers[sel](ev, el); });
      });
    });
    var back = opts.back !== undefined ? opts.back : (A.cur ? A.leave : null);
    var b = A.$('#back');
    b.hidden = !back;
    b.onclick = back || null;
    var ingame = !!A.cur;
    if (!ingame && A.stats) A.stats.ended(false);     // left the game without a results screen
    A.$('#title').textContent = opts.title || (ingame ? A.cur.name : 'AATAA');
    document.body.dataset.theme = opts.theme || '';
    document.body.dataset.mode = opts.mode || (ingame ? 'game' : 'app');
    A.setAccent(opts.accentId || (A.cur && A.cur.id) || '_');
    var hb = A.$('#pause'); if (hb) hb.hidden = !ingame;     // ⏸ button: pause + rules, available inside every game
    var lb = A.$('#lang'); if (lb) lb.hidden = ingame;       // language can be changed anywhere except mid-game
    var ib = A.$('#inv'); if (ib) ib.hidden = ingame;        // invite sheet stays out of the way while a game is running
    A.paintLang();
    A.closePause(); A.closeDlg(); A.setPaused(false);
  };

  /* ---------- pause + "How to play" sheet (stops every timer; Resume carries on where it was) ---------- */
  A.closePause = function () {
    var s = A.$('#pz'); if (!s) return;
    s.parentNode.removeChild(s); A.setPaused(false);
  };
  A.showPause = function () {
    var g = A.cur; if (!g || !g.rules || A.$('#pz')) return;
    A.setPaused(true);
    var d = document.createElement('div');
    d.id = 'pz'; d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Paused: ' + g.name);
    d.innerHTML = '<div class="sheetcard card howto"><h3>⏸ Paused</h3>' +
      '<p class="mute small">' + (A.timerActive ? 'The timer is stopped. ' : '') + 'Take your time; nothing moves until you resume.</p>' +
      '<h3 style="margin-top:4px">' + g.emoji + ' How to play ' + A.esc(g.name) + '</h3>' +
      '<ol class="steps"' + (A.lang() === 'hi' ? ' data-hi-skip' : '') + '>' + A.gameRules(g).map(function (r) { return '<li><span>' + r + '</span></li>'; }).join('') + '</ol>' +
      '<button class="btn primary" id="pzok">▶ Resume</button>' +
      '<button class="btn ghost" id="pzleave">Leave game</button></div>';
    d.addEventListener('click', function (e) { if (e.target === d) A.closePause(); });
    document.body.appendChild(d);
    A.$('#pzok').onclick = A.closePause;
    A.$('#pzleave').onclick = function () { A.closePause(); A.leave(); };
    A.$('#pzok').focus();
  };
  // a phone call or app switch pauses any running timer so nobody loses their turn
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && A.cur && A.timerActive) A.showPause();
  });

  /* ---------- confetti (canvas, ~2s, respects reduced motion) ---------- */
  A.confetti = function (count) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = A.$('#fx'); if (!cv) return;
    var W = cv.width = innerWidth, H = cv.height = innerHeight, x = cv.getContext('2d');
    var cols = A.progLevel && A.progLevel() >= 4 ? ['#ffd23f', '#ffb703', '#fff3b0', '#ff9a3c', '#ffe08a', '#ff4d8d']     // golden confetti, unlocked at crew level 4
      : ['#ff4d8d', '#ff9a3c', '#ffd23f', '#2ee6c5', '#5b8cff', '#a855f7'];
    var ps = []; count = count || 110;
    for (var i = 0; i < count; i++) {
      ps.push({ x: W / 2 + (Math.random() - .5) * 80, y: H * .42, vx: (Math.random() - .5) * 15, vy: -Math.random() * 16 - 4,
        s: 6 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length], life: 0 });
    }
    var t0 = performance.now();
    (function frame(t) {
      var el = t - t0; x.clearRect(0, 0, W, H);
      ps.forEach(function (p) {
        p.vy += .38; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.globalAlpha = Math.max(0, 1 - el / 2200); x.translate(p.x, p.y); x.rotate(p.r);
        x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); x.restore();
      });
      if (el < 2300) requestAnimationFrame(frame); else x.clearRect(0, 0, W, H);
    })(t0);
  };

  A.toast = function (msg, ms) {
    var t = A.$('#toast');
    t.textContent = msg; t.hidden = false;
    t.style.animationDuration = (ms || 1400) + 'ms';
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(A._tt);
    A._tt = setTimeout(function () { t.hidden = true; }, ms || 1400);
  };
  // one-time friendly hints for new users: each shows once per phone, never inside the automated test frame
  A.tip = function (key, msg, delay) {
    try {
      if (window.self !== window.top) return;
      var seen = JSON.parse(localStorage.getItem('aataa.tips') || '{}');
      if (seen[key]) return;
      seen[key] = 1; localStorage.setItem('aataa.tips', JSON.stringify(seen));
    } catch (e) { return; }
    setTimeout(function () { A.toast('💡 ' + msg, 4200); }, delay || 900);
  };

  /* ---------- sound / vibration / wake lock ---------- */
  var ac;
  A.unlockAudio = function () {
    if (!A.S.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
    } catch (e) {}
  };
  A.beep = function (f, ms, type, vol) {
    if (!A.S.sound || !ac) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain(), d = (ms || 100) / 1000;
      o.type = type || 'sine'; o.frequency.value = f || 700;
      g.gain.value = vol == null ? 0.18 : vol;
      o.connect(g); g.connect(ac.destination);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
      o.start(); o.stop(ac.currentTime + d + 0.02);
    } catch (e) {}
  };
  A.buzz = function (p) {
    var ua = navigator.userActivation;
    if (A.S.sound && navigator.vibrate && (!ua || ua.hasBeenActive)) { try { navigator.vibrate(p); } catch (e) {} }
  };

  // sliding-pitch tone and a noise burst: building blocks for richer effects
  A.sweep = function (f1, f2, ms, type, vol) {
    if (!A.S.sound || !ac) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain(), d = ms / 1000, t = ac.currentTime;
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(vol == null ? 0.15 : vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  };
  A.noise = function (ms, vol) {
    if (!A.S.sound || !ac) return;
    try {
      var len = Math.floor(ac.sampleRate * ms / 1000), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = buf; g.gain.value = vol == null ? 0.3 : vol; s.connect(g); g.connect(ac.destination); s.start();
    } catch (e) {}
  };
  // named sound effects, all synthesised (no audio files, works offline)
  A.sfx = function (name) {
    A.unlockAudio();
    function seq(notes, type, vol, gap) {
      notes.forEach(function (f, i) { setTimeout(function () { A.beep(f, gap * 1.5, type, vol); }, i * gap); });
    }
    switch (name) {
      case 'reveal': A.sweep(300, 900, 180, 'sine', 0.12); break;
      case 'hide': A.sweep(800, 300, 150, 'sine', 0.1); break;
      case 'whoosh': A.sweep(200, 1400, 220, 'triangle', 0.08); break;
      case 'win': seq([523, 659, 784, 1047, 1319], 'triangle', 0.16, 90); break;
      case 'lose': seq([392, 330, 262], 'sawtooth', 0.1, 160); break;
      case 'chime': seq([1319, 1760], 'sine', 0.12, 90); break;
      case 'boom': A.noise(700, 0.4); A.sweep(160, 40, 700, 'sawtooth', 0.3); break;
    }
  };

  /* ---------- read-aloud host voice (browser speech, free and offline-capable) ----------
     Natural-sounding browser voices (Edge/Chrome "Natural/Neural/Online", Google, Siri) are ranked above old
     robotic ones; prompts are spoken sentence by sentence for human-like pauses, and long lines are split so a
     phone never cuts a prompt off halfway. */
  var VOICE_GOOD = /natural|neural|online|premium|enhanced|studio|wavenet/i;
  var VOICE_NICE = /google|microsoft|neerja|prabhat|heera|veena|swara|madhur|kalpana|hemant|raveena|samantha|aria|jenny|zira|ava/i;
  var VOICE_ROBOT = /compact|espeak|festival|pico|novelty|whisper|zarvox|albert|bad news|good news|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|wobble|bahh|junior|ralph|fred|kathy|grandma|grandpa|rocko|shelley|sandy/i;
  A.pickVoice = function () {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [], hi = A.lang() === 'hi';
    if (vs.length && !A._voices) A._voices = vs; else if (!vs.length && A._voices) vs = A._voices;
    var best = null, bestScore = -1e9;
    vs.forEach(function (v) {
      var lang = String(v.lang || '').replace('_', '-').toLowerCase(), name = String(v.name || '');
      var s = 0;
      if (hi ? /^hi-in$/i.test(lang) : /^en-in$/i.test(lang)) s += 100;
      else if (hi && /^hi/i.test(lang)) s += 65;
      else if (/^en-in/i.test(lang)) s += hi ? 55 : 95;
      else if (/^en-gb/i.test(lang)) s += 40;
      else if (/^en-au/i.test(lang)) s += 35;
      else if (/^en-us/i.test(lang)) s += 30;
      else if (hi && /^en/i.test(lang)) s += 25;
      else if (/^en/i.test(lang)) s += 15;
      else return;                                     // wrong language family
      if (VOICE_GOOD.test(name)) s += 40;
      if (/google/i.test(name)) s += 20;
      if (VOICE_NICE.test(name)) s += 15;
      if (VOICE_ROBOT.test(name)) s -= 90;
      if (v.default) s += 3;
      if (s > bestScore) { bestScore = s; best = v; }
    });
    return best;
  };
  var saySeq = 0;
  A.hush = function () { saySeq++; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} };
  // split a prompt into speakable sentences, then split very long ones at commas so nothing gets clipped
  function sayChunks(s) {
    var sents = s.match(/[^.!?…]+[.!?…]+["'”’)\]]*\s*|[^.!?…]+$/g) || [s], out = [];
    sents.forEach(function (x) {
      x = x.trim(); if (!x) return;
      if (x.length <= 170) { out.push(x); return; }
      var words = x.split(' '), cur = '';
      words.forEach(function (w) {
        var next = cur ? cur + ' ' + w : w;
        if (cur && next.length > 150 && /[,;:]\s*$/.test(cur)) { out.push(cur); cur = w; }
        else if (cur && next.length > 220) { out.push(cur); cur = w; }
        else cur = next;
      });
      if (cur) out.push(cur);
    });
    return out.length ? out : [s];
  }
  A.say = function (text) {
    if (!A.S.voice || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try {
      A.hush();
      var seq = saySeq;
      var clean = String(text).replace(/<[^>]+>/g, ' ')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
        .replace(/&/g, ' and ')
        .replace(/\bAATAA\b/g, 'Aataa')            // speak it as the word, not five letters
        .replace(/\bvs\.?(?=\s|$)/gi, 'versus')
        .replace(/[—–]/g, ', ')
        .replace(/…/g, '...')
        .replace(/\s+/g, ' ').trim();
      if (!clean) return;
      var v = A.pickVoice(), list = sayChunks(clean), i = 0;
      function next() {
        if (seq !== saySeq || i >= list.length) return;
        var chunk = list[i++];
        var u = new SpeechSynthesisUtterance(chunk);
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = A.lang() === 'hi' ? 'hi-IN' : 'en-IN';
        u.rate = chunk.length > 120 ? 0.96 : 1;     // a touch slower on long prompts; short lines keep their punch
        u.pitch = 1.02;
        var done = false, guard;
        function go() { if (done) return; done = true; clearTimeout(guard); if (seq === saySeq) next(); }
        guard = setTimeout(go, Math.max(5000, chunk.length * 140 + 2500));   // safety net if a browser drops onend
        u.onend = go; u.onerror = go;
        speechSynthesis.speak(u);
        if (speechSynthesis.paused) speechSynthesis.resume();
      }
      next();
    } catch (e) {}
  };
  if (window.speechSynthesis) {
    // warm up the voice list (some browsers only fill it after the first call or an event)
    try { speechSynthesis.getVoices(); } catch (e) {}
    speechSynthesis.onvoiceschanged = function () { try { A._voices = speechSynthesis.getVoices(); } catch (e) {} };
  }

  /* ---------- stats, favourites, daily pick (localStorage only) ---------- */
  function key(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  A.today = function () { return key(new Date()); };
  A.getStats = function () {
    try { return JSON.parse(localStorage.getItem('aataa.stats') || 'null') || { days: [], plays: 0 }; } catch (e) { return { days: [], plays: 0 }; }
  };
  A.recordPlay = function () {
    var s = A.getStats(), t = A.today();
    s.plays = (s.plays || 0) + 1;
    if (s.days.indexOf(t) < 0) { s.days.push(t); s.days = s.days.slice(-60); }
    try { localStorage.setItem('aataa.stats', JSON.stringify(s)); } catch (e) {}
  };
  A.streak = function () {
    var set = {}; A.getStats().days.forEach(function (d) { set[d] = 1; });
    var d = new Date(), n = 0;
    if (!set[key(d)]) d.setDate(d.getDate() - 1);
    while (set[key(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  A.favs = function () { try { return JSON.parse(localStorage.getItem('aataa.favs') || '[]'); } catch (e) { return []; } };
  A.isFav = function (id) { return A.favs().indexOf(id) >= 0; };
  A.toggleFav = function (id) {
    var f = A.favs(), i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.push(id);
    try { localStorage.setItem('aataa.favs', JSON.stringify(f)); } catch (e) {}
    return i < 0;
  };
  A.hash = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  // same game + twist for everyone on the same day, no server needed
  A.daily = function () {
    var k = A.today(), pool = A.games.filter(A.fits);
    if (!pool.length) pool = A.games;
    return { key: k, game: pool[A.hash(k + 'g') % pool.length], twist: A.data.daily[A.hash(k + 't') % A.data.daily.length] };
  };

  var wl = null;
  A.keepAwake = function () {
    A.keepOn = true;
    try {
      if ('wakeLock' in navigator && !wl) {
        navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { wl = null; }); }).catch(function () {});
      }
    } catch (e) {}
  };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && A.keepOn) A.keepAwake();
  });

  /* ---------- reusable building blocks ---------- */
  A.chip = function (g, v, label, on) {
    return '<button class="chip' + (on ? ' on' : '') + '" data-g="' + g + '" data-v="' + A.esc(v) + '">' + label + '</button>';
  };
  // single-select chip group bound to an options object
  A.chipHandler = function (obj, after) {
    return function (e, el) {
      var g = el.dataset.g, v = el.dataset.v;
      if (typeof obj[g] === 'number') v = +v;
      obj[g] = v;
      A.$$('.chip[data-g="' + g + '"]').forEach(function (c) { c.classList.toggle('on', c === el); });
      if (after) after(g, v);
    };
  };

  // 3-2-1 style countdown that writes into `el`
  A.countdown = function (el, from, done) {
    var n = from;
    function bump() { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
    el.textContent = n; A.beep(520, 120);
    var id = A.interval(function () {
      n--;
      if (n > 0) { el.textContent = n; bump(); A.beep(520, 120); A.buzz(15); }
      else { clearInterval(id); A.beep(900, 300); if (done) done(); }
    }, 1000);
  };

  // "Pass the phone to X" screen
  A.pass = function (p, o) {
    o = o || {};
    A.render('<div class="center"><p class="eyebrow">' + (o.title || 'Pass the phone to') + '</p>' +
      '<div class="bigav">' + p.emoji + '</div><h1>' + A.esc(p.name) + '</h1>' +
      (o.sub ? '<p class="mute">' + o.sub + '</p>' : '') +
      '<button class="btn primary big" id="ok">' + (o.btn || ("I'm " + A.esc(p.name) + ' →')) + '</button></div>',
      { '#ok': o.onTap });
    A.sfx('whoosh');
    A.say('Pass the phone to ' + p.name);
  };

  // hold-to-reveal secret screen (stops shoulder surfers)
  A.secret = function (o) {
    A.render('<div class="center"><div class="who">' + A.who(o.player) + '</div>' +
      '<div class="secret" id="sec"><div class="cover">👀<br>Hold to reveal</div><div class="body">' + o.html + '</div></div>' +
      '<p class="mute small">Release to hide. Only ' + A.esc(o.player.name) + ' should be looking!</p>' +
      '<button class="btn primary big" id="fin" disabled>' + (o.done || 'Got it — hide &amp; pass') + '</button></div>',
      { '#fin': o.onDone });
    var sec = A.$('#sec'), fin = A.$('#fin');
    function open() { if (!sec.classList.contains('open')) A.sfx('reveal'); sec.classList.add('open'); fin.disabled = false; }
    function shut() { if (sec.classList.contains('open')) { A.sfx('hide'); sec.classList.remove('open'); } }
    sec.addEventListener('pointerdown', function (e) { e.preventDefault(); A.unlockAudio(); open(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { sec.addEventListener(t, shut); });
    sec.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // keyboard fallback for desktop testing
    sec.tabIndex = 0;
    sec.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); open(); } });
    sec.addEventListener('keyup', shut);
  };

  // pass a secret to each player in turn
  A.passAround = function (players, htmlFn, done, o) {
    o = o || {};
    var i = 0;
    (function step() {
      if (i >= players.length) return done();
      var p = players[i], last = i === players.length - 1;
      A.pass(p, {
        sub: o.sub,
        onTap: function () {
          A.secret({
            player: p, html: htmlFn(p, i),
            done: last ? (o.last || 'Got it — hide it') : 'Got it — hide &amp; pass',
            onDone: function () { i++; step(); }
          });
        }
      });
    })();
  };

  // numbers on the leaderboard count up from zero, so the reveal feels earned (skipped for reduced motion)
  A.countUp = function (root) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    A.$$('[data-count]', root).forEach(function (el, k) {
      var to = parseInt(el.dataset.count, 10); if (!(to > 0)) return;
      var dur = Math.min(1100, 500 + to * 45), delay = 250 + k * 70, t0 = null; el.textContent = '0';
      function step(t) {
        if (!document.body.contains(el)) return;
        if (t0 === null) t0 = t + delay;
        var p = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * e);
        if (p < 1) requestAnimationFrame(step); else el.textContent = to;
      }
      requestAnimationFrame(step);
    });
  };

  // end-of-game leaderboard, with funny group-chat-worthy titles and a share card
  A.results = function (o) {
    if (!o.quiet && A.cur && A.stats) A.stats.ended(true);   // reached a real results screen = completed
    var rows = A.S.players.map(function (p, i) { return { p: p, s: o.scores[i] }; }).sort(function (a, b) { return b.s - a.s; });
    var medals = ['🥇', '🥈', '🥉'];
    var inNight = !!(A.night && A.night.active && !o.noNight);
    if (inNight && A.night.awarded !== A.night.idx) A.nightAward(rows);
    // the crew's hall of fame: wins, points and the reigning champion are remembered on this phone
    if (!o.quiet && !o._rec && A.crewResult) { o._rec = true; o._champ = A.crewResult(String(o.title).replace(/<[^>]+>/g, ''), rows, o.crewKind); }
    // XP for finishing: what was earned since the last calm moment is shown under the board (and re-shown if the screen is redrawn)
    if (!o.quiet && !o._gain && A.progResult) o._gain = A.progResult(o, rows);
    var nextG = !inNight && A.nextUp ? A.nextUp() : null;
    var badges = [];                       // [{p, text}]
    if (o.titles && rows.length > 1 && rows[0].s > rows[rows.length - 1].s) {
      badges.push({ p: rows[0].p, text: A.pick(o.titles[0]) });
      badges.push({ p: rows[rows.length - 1].p, text: A.pick(o.titles[1]) });
    }
    var shareLines = rows.slice(0, 3).map(function (r, i) { return medals[i] + ' ' + r.p.emoji + ' ' + r.p.name + ' — ' + r.s + ' ' + (o.unit || 'pts'); });
    badges.forEach(function (b) { shareLines.push('🏷️ ' + b.p.name + ': ' + b.text); });

    // how the game ended: a tie, a one-point thriller, a close pack or a runaway winner each get their own note and styling
    var verdict = '', mood = '';
    if (rows.length > 1 && rows[0].s > 0) {
      var topTied = rows.filter(function (r) { return r.s === rows[0].s; });
      if (topTied.length > 1) {
        mood = 'tied';
        verdict = '🤝 Photo finish: ' + topTied.map(function (r) { return A.esc(r.p.name); }).join(' & ') + ' share the top spot!';
      } else {
        var gap = rows[0].s - rows[1].s;
        if (gap === 1) { mood = 'close'; verdict = '😮 One point in it — ' + A.esc(rows[0].p.name) + ' sneaks ahead!'; }
        else if (gap <= 3) { mood = 'close'; verdict = '🔥 ' + A.esc(rows[0].p.name) + ' holds off the pack by ' + gap + '!'; }
        else if (gap >= 5) { mood = 'runaway'; verdict = '🏃 ' + A.esc(rows[0].p.name) + ' runs away with it by ' + gap + '!'; }
      }
    }
    // a standalone round can grow into a full Game Night right from the result screen
    var nightOffer = !inNight && !o.noNight && !(o.recap && rows[0].s > 0) && A.planNight && A.nightStart && A.S.players.length >= 2;

    var unit = o.unit || 'pts', podium = '', rest = rows;
    if (rows.length >= 3) {
      podium = '<div class="podium">' + [1, 0, 2].map(function (k) {
        var r = rows[k];
        return '<div class="pod p' + (k + 1) + '"><div class="pav">' + r.p.emoji + '</div><div class="pname">' + A.esc(r.p.name) + '</div>' +
          '<div class="pbar"><span class="pm">' + medals[k] + '</span><b data-count="' + r.s + '">' + r.s + '</b><small>' + unit + '</small></div></div>';
      }).join('') + '</div>';
      rest = rows.slice(3);
    }
    if (!o.quiet) setTimeout(function () { if (rows[0].s > 0) { A.confetti(); A.sfx('win'); A.buzz([40, 30, 40]); } }, 350);
    A.render('<div class="center results' + (mood ? ' ' + mood : '') + '"><div class="bigav">' + (o.emoji || '🏆') + '</div><h1>' + o.title + '</h1>' +
      (verdict ? '<p class="verdict">' + verdict + '</p>' : '') + podium +
      (rest.length ? '<ol class="board">' + rest.map(function (r, i) {
        var idx = rows.indexOf(r);
        return '<li><span class="m">' + (medals[idx] || (idx + 1)) + '</span><span class="nm">' + A.who(r.p) + '</span><span class="pts"><span data-count="' + r.s + '">' + r.s + '</span> ' + unit + '</span></li>';
      }).join('') + '</ol>' : '') +
      (badges.length ? '<div class="badges">' + badges.map(function (b) { return '<div class="badge">🏷️ ' + A.who(b.p) + ' <span>' + A.esc(b.text) + '</span></div>'; }).join('') + '</div>' : '') +
      (o._champ ? '<p class="champline">' + A.esc(o._champ) + '</p>' : '') +
      (o.line ? '<p class="mute">' + o.line(rows) + '</p>' : '') +
      (o._gain && A.progChip ? A.progChip(o._gain, !o.quiet) : '') +
      '<div class="stack">' +
      (o.recap && rows[0].s > 0 ? '<button class="btn primary big" id="recap">🌙 See the night recap</button>' : '') +
      (inNight ? '<button class="btn primary big" id="home">Continue the night ▶</button>'
               : '<button class="btn ' + (o.recap && rows[0].s > 0 ? 'ghost' : 'primary big') + '" id="again">' + (o.againLabel || 'One more round 🔁') + '</button>') +
      (nextG ? '<button class="btn ghost" id="nextup">➡️ Next up: ' + nextG.emoji + ' ' + A.esc(nextG.name) + '</button>' : '') +
      (!inNight && A.moreGames ? '<button class="btn ghost" id="moregames">✨ See more games</button>' : '') +
      (nightOffer ? '<button class="btn ghost" id="nightres">🌙 Turn this into a Game Night</button>' : '') +
      '<button class="btn ghost" id="share">📤 Share this result</button>' + A.addPlayerBtn() +
      (inNight ? '' : '<button class="btn ghost" id="home">' + (o.homeLabel || 'Pick another game') + '</button>') + '</div></div>',
      {
        '#addp': function () {
          A.addPlayer(function (ev) {
            // someone left: drop their score unless the game's own hook already did (the array is usually shared)
            if (ev && ev.left != null && o.scores.length > A.S.players.length) o.scores.splice(ev.left, 1);
            A.fit(o.scores); A.results(Object.assign({}, o, { quiet: true }));
          });
        },
        '#again': function (e, el) { if (A.cur && A.stats) A.stats.started(A.cur.id); if (A.progEvent) A.progEvent('again'); if (o.again) o.again(e, el); },
        '#nextup': function () { if (A.intro && nextG) A.intro(nextG); },
        '#moregames': function () { A.showMoreGames(function () { A.results(Object.assign({}, o, { quiet: true })); }); },
        '#nightres': function () {
          var plan = A.planNight ? A.planNight() : [];
          if (plan && plan.length > 1) { if (A.jingle) A.jingle(); A.nightStart(plan); }
          else A.toast('Not enough games fit for a Game Night');
        },
        '#recap': function () {
          A.showRecap(o.recap({ rows: rows, badges: badges }), function () { A.results(Object.assign({}, o, { quiet: true })); });
        },
        '#share': function () { A.shareCard(String(o.title).replace(/<[^>]+>/g, ''), o.emoji || '🏆', shareLines); },
        '#home': function () { if (o.home) o.home(); else A.showPicks(); }
      });
    if (!o.quiet) A.countUp(A.$('#app'));
    if (!o.quiet && o._gain) {
      if (A.progAnimate) A.progAnimate();
      var g = o._gain;
      if ((g.lv || (g.ach && g.ach.length)) && A.autoFX && A.autoFX()) A.timeout(function () { if (A.$('.results')) A.progCelebrate(g); }, 1700);
      if (A.surpriseAfterResult) A.surpriseAfterResult(inNight);
    }
    if (rows[0].s > 0 && !o.quiet) A.say(String(o.title).replace(/<[^>]+>/g, '') + '. ' + rows[0].p.name + ' wins.');
  };

  // Game Night: award 3/2/1 points to the top three of a game's scoreboard
  A.nightAward = function (rows) {
    var N = A.night; N.awarded = N.idx; N.autoDone = true;
    var pg = N.plan[N.idx]; N.played = N.played || []; if (pg && N.played.indexOf(pg.id) < 0) N.played.push(pg.id);
    if (!rows[0] || !(rows[0].s > 0)) { if (A.nightSave) A.nightSave(); return; }
    var pts = [3, 2, 1], rank = -1, last = null, msg = [];
    var mult = A.twistMult ? A.twistMult() : 1;                  // a "Double Points" twist makes this game count twice
    rows.forEach(function (r) {
      if (r.s !== last) { rank++; last = r.s; }
      if (rank > 2 || !(r.s > 0)) return;
      var i = A.S.players.indexOf(r.p);
      N.pts[i] += pts[rank] * mult;
      if (rank === 0) msg.push(r.p.name + ' +' + pts[0] * mult);
    });
    A.toast('🌙 ' + msg.join(', '));
    if (A.nightSave) A.nightSave();
  };

  /* ---------- brand: start jingle ---------- */
  // a soft ripple from the exact spot a button is touched
  document.addEventListener('pointerdown', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.btn') : null;
    if (!b || b.disabled || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    var s = document.createElement('span'); s.className = 'ripple';
    s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
    b.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 650);
  }, { passive: true });

  A.jingle = function () {
    A.unlockAudio();
    [[523, 0], [659, 110], [784, 220], [1047, 330]].forEach(function (n) {
      setTimeout(function () { A.beep(n[0], 160, 'triangle', 0.16); }, n[1]);
    });
    A.buzz([30, 40, 30]);
  };

  /* ---------- sharing (all client-side) ---------- */
  A.siteUrl = function () { return location.origin + location.pathname.replace(/index\.html$/, ''); };

  A.invite = function () {
    var url = A.siteUrl();
    var text = 'Bored? Don’t know what to do? AATAA shuru. 🎉 Party games on one phone, no sign-up, works offline:';
    if (navigator.share) {
      navigator.share({ title: 'AATAA', text: text, url: url }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), '_blank', 'noopener');
    }
  };

  // draws a 1080x1080 result card on a canvas and shares it as an image (falls back to text)
  A.shareCard = function (title, emoji, lines) {
    var url = A.siteUrl();
    var text = 'We just played ' + title + ' on AATAA 🎉\n' + lines.join('\n') + '\n\nPlay with your gang: ' + url;
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 1080, 1080);
    g.addColorStop(0, '#2a1763'); g.addColorStop(0.55, '#150f33'); g.addColorStop(1, '#3b0f3a');
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
    var glow = x.createRadialGradient(900, 100, 10, 900, 100, 520);
    glow.addColorStop(0, 'rgba(255,77,141,.35)'); glow.addColorStop(1, 'rgba(255,77,141,0)');
    x.fillStyle = glow; x.fillRect(0, 0, 1080, 1080);

    x.textAlign = 'center'; x.fillStyle = '#fff';
    x.font = '900 70px system-ui, Arial, sans-serif';
    var lg = x.createLinearGradient(380, 0, 700, 0); lg.addColorStop(0, '#ff4d8d'); lg.addColorStop(1, '#ffd23f');
    x.fillStyle = lg; x.fillText('A A T A A', 540, 120);
    x.font = '170px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    x.fillStyle = '#fff'; x.fillText(emoji, 540, 330);
    x.font = '800 62px system-ui, Arial, sans-serif';
    x.fillText(title.length > 26 ? title.slice(0, 25) + '…' : title, 540, 430);

    x.textAlign = 'left';
    var y = 540;
    lines.slice(0, 6).forEach(function (ln) {
      x.fillStyle = 'rgba(255,255,255,.09)';
      x.beginPath(); (x.roundRect ? x.roundRect(110, y - 54, 860, 84, 24) : x.rect(110, y - 54, 860, 84)); x.fill();
      x.fillStyle = '#fff'; x.font = '600 38px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      var t = ln.length > 40 ? ln.slice(0, 39) + '…' : ln;
      x.fillText(t, 140, y + 2);
      y += 100;
    });
    x.textAlign = 'center'; x.fillStyle = '#a9a1d4'; x.font = '600 34px system-ui, Arial, sans-serif';
    x.fillText('Bored? Don’t know what to do? AATAA shuru.', 540, 1010);

    A.shareCanvas(c, text, 'aataa-result.png');
  };

  // share a finished canvas as an image (phone share sheet), or download it and open WhatsApp on desktop
  A.shareCanvas = function (c, text, fname) {
    c.toBlob(function (blob) {
      try {
        var file = new File([blob], fname, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], text: text }).catch(function () {});
          return;
        }
      } catch (e) {}
      if (navigator.share) { navigator.share({ title: 'AATAA', text: text }).catch(function () {}); return; }
      // desktop fallback: download the image and open WhatsApp with the text
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; a.click();
      A.toast('Image saved — attach it in your chat');
      setTimeout(function () { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); }, 600);
    }, 'image/png');
  };
})();
