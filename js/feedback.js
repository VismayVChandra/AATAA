/* In-app feedback: 1-5 rating + quick tags + a comment.
   Sent to a free Google Form (see data/config.js) or, if none is set up, handed to the phone's share sheet.
   Nothing leaves the phone until the player taps Send. No name, no account, no tracking. */
(function () {
  var A = window.AATAA;
  var LABELS = ['', 'Not for us', 'Meh', 'Okay', 'Fun!', 'Loved it!'];
  var TAGS = [['rep', '🔁 Prompts repeated'], ['long', '⏱️ Took too long'], ['how', '🤔 Instructions unclear'],
              ['more', '🎮 Want more games'], ['slow', '🐢 Setup felt slow'], ['fun', '🎉 Great as it is']];
  var KEY = 'aataa.fb', QKEY = 'aataa.fbq';
  var F = A.feedback = {};

  function read(k) { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function cfg() { return A.feedbackForm || {}; }
  function platform() { var u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : 'Other'; }

  // true if this phone already sent feedback in the last 24 hours (so we stop nagging)
  F.recent = function () { var l = read(KEY), last = l[l.length - 1]; return !!last && Date.now() - last.t < 864e5; };

  function post(e) {
    var C = cfg();
    var body = new URLSearchParams();
    if (C.rating) body.append(C.rating, String(e.rating));
    if (C.tags) body.append(C.tags, e.tags.join(', '));
    if (C.comment) body.append(C.comment, e.comment);
    if (C.info) body.append(C.info, e.game + ' | ' + e.players + ' players | ' + e.plat + ' | ' + e.ver);
    return fetch(C.url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
  }
  function queue(e) { var q = read(QKEY); q.push(e); write(QKEY, q.slice(-10)); }

  // retry feedback that could not be sent while offline
  F.flush = function () {
    if (!cfg().url || navigator.onLine === false) return;
    var q = read(QKEY); if (!q.length) return;
    write(QKEY, []);
    q.forEach(function (e) { post(e).catch(function () { queue(e); }); });
  };

  function shareText(e) {
    return 'AATAA feedback: ⭐ ' + e.rating + '/5 (' + LABELS[e.rating] + ')' +
      (e.tags.length ? '\n' + e.tags.join(' · ') : '') +
      (e.comment ? '\n“' + e.comment + '”' : '') +
      (e.game ? '\nGame: ' + e.game : '');
  }
  function share(e) {
    var text = shareText(e);
    if (navigator.share) navigator.share({ title: 'AATAA feedback', text: text }).catch(function () {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  function leave(from) { if (from === 'home') A.showHome(); else A.showPicks(); }

  function thanks(rating, from, viaShare) {
    var face = rating >= 4 ? '🎉' : rating === 3 ? '🙂' : '🫶';
    var msg = rating >= 4 ? 'Glad you had fun. Tell a friend who sits in silent rooms.'
            : rating === 3 ? 'Okay is a start. Your note tells us what to improve.'
            : 'Sorry it fell flat. Your note tells us exactly what to fix.';
    A.render('<div class="center"><div class="bigav">' + face + '</div><h1>Thank <span class="grad">you!</span></h1>' +
      '<p class="mute">' + msg + (viaShare ? '<br><br>If the share sheet did not open, your note is saved on this phone.' : '') + '</p>' +
      '<div class="stack"><button class="btn primary big" id="back2">' + (from === 'home' ? 'Back home' : 'Back to the lineup') + '</button></div></div>',
      { '#back2': function () { leave(from); } },
      { back: null, title: 'Feedback', mode: 'app' });
    if (rating >= 4) { A.confetti(70); A.sfx('win'); }
  }

  F.open = function (from) {
    A.cur = null;
    var game = A.lastGame || '';
    var st = { rating: 0, tags: {} };
    var tagHtml = TAGS.map(function (t) { return '<button class="chip fbtag" data-k="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    var stars = [1, 2, 3, 4, 5].map(function (n) { return '<button class="star" data-n="' + n + '" aria-label="' + n + ' out of 5">★</button>'; }).join('');
    var C = cfg();

    A.render('<div class="fb"><p class="eyebrow">Tell us honestly</p>' +
      '<h1>How was <span class="grad">AATAA</span>?</h1>' +
      '<p class="mute">Tap a star, add a note if you like. It takes ten seconds.</p>' +
      '<div class="stars" role="group" aria-label="Rating out of 5">' + stars + '</div>' +
      '<p class="starlabel" id="sl">Tap a star</p>' +
      '<div class="fbtags">' + tagHtml + '</div>' +
      '<label class="field"><span class="who">Anything we should fix or add? <small>(optional)</small></span>' +
      '<textarea id="fbc" maxlength="400" rows="4" placeholder="What was fun? What was boring? Which game or moment?"></textarea>' +
      '<small class="mute" id="cnt">0 / 400</small></label>' +
      '<button class="btn primary big" id="send" disabled>Send feedback</button>' +
      '<p class="mute tiny">' + (C.url ? 'Only your rating and note are sent. No name, no account.' : 'This opens your share sheet, so you choose who receives it.') + '</p></div>',
      {
        '.star': function (ev, el) {
          st.rating = +el.getAttribute('data-n');
          A.$$('.star').forEach(function (s) { s.classList.toggle('on', +s.getAttribute('data-n') <= st.rating); });
          A.$('#sl').textContent = LABELS[st.rating];
          A.$('#send').disabled = false;
        },
        '.fbtag': function (ev, el) {
          var k = el.getAttribute('data-k');
          if (st.tags[k]) delete st.tags[k]; else st.tags[k] = 1;
          el.classList.toggle('on', !!st.tags[k]);
        },
        '#send': function () {
          if (!st.rating) return;
          var tags = TAGS.filter(function (t) { return st.tags[t[0]]; }).map(function (t) { return t[1].replace(/^\S+\s/, ''); });
          var e = { t: Date.now(), rating: st.rating, tags: tags, comment: (A.$('#fbc').value || '').trim().slice(0, 400),
                    game: game, players: A.S.players.length, plat: platform(), ver: A.version || '' };
          var l = read(KEY); l.push(e); write(KEY, l.slice(-20));
          var viaShare = !cfg().url;
          if (viaShare) share(e); else post(e).catch(function () { queue(e); });
          thanks(e.rating, from, viaShare);
        }
      },
      { back: function () { leave(from); }, title: 'Feedback', mode: 'app' });
    var ta = A.$('#fbc');
    ta.addEventListener('input', function () { A.$('#cnt').textContent = ta.value.length + ' / 400'; });
  };

  window.addEventListener('online', F.flush);
  setTimeout(F.flush, 3000);
})();
