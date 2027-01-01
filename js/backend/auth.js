/* Optional accounts for AATAA.
   Guests keep the exact same local-first experience. Signing in adds a profile
   and (next wave) cloud backup. This module owns session state and the account
   screen; all network access goes through the tiny client in sb.js. */
(function () {
  'use strict';
  var A = window.AATAA;
  if (!A.sb) return;

  var AVATARS = ['🎮', '😎', '🦊', '🐼', '🦄', '🔥', '⚡', '🎯', '🎲', '🕵️', '🧠', '👑'];
  var SYNC_KEYS = ['aataa.prefs', 'aataa.crew', 'aataa.prog', 'aataa.stats', 'aataa.favs', 'aataa.mem', 'aataa.tips', 'aataa.night'];

  A.auth = { user: null, profile: null, ready: null, _listeners: [] };

  function emit() {
    var u = A.auth.user, p = A.auth.profile;
    var name = p && (p.display_name || p.username) || (u && (u.user_metadata && u.user_metadata.display_name)) || (u && u.email ? u.email.split('@')[0] : null);
    var icon = p && p.avatar_emoji || (u && u.user_metadata && u.user_metadata.avatar_emoji) || '👤';
    A.$$('[data-acct-label]').forEach(function (el) { el.textContent = name || 'Account & backup'; });
    A.$$('[data-acct-icon]').forEach(function (el) { el.textContent = icon; });
    A.auth._listeners.forEach(function (fn) { try { fn(A.auth.user, A.auth.profile); } catch (e) {} });
  }
  A.auth.onChange = function (fn) { A.auth._listeners.push(fn); };
  A.auth.label = function () {
    var u = A.auth.user, p = A.auth.profile;
    return (p && (p.display_name || p.username)) || (u && u.email ? u.email.split('@')[0] : 'Account & backup') || 'Account & backup';
  };
  A.auth.icon = function () { return (A.auth.profile && A.auth.profile.avatar_emoji) || '👤'; };

  function loadProfile() {
    var u = A.auth.user;
    if (!u) { A.auth.profile = null; return Promise.resolve(null); }
    return A.sb.select('profiles', { id: 'eq.' + u.id, select: '*' }).then(function (rows) {
      A.auth.profile = (rows && rows[0]) || null;
      return A.auth.profile;
    }).catch(function () { A.auth.profile = null; return null; });
  }

  // restore a cached session synchronously for first paint, then validate/refresh
  var cached = A.sb.session();
  if (cached && cached.user) A.auth.user = cached.user;
  A.auth.ready = A.sb.auth.restore().then(function () {
    var s = A.sb.session();
    A.auth.user = s && s.user ? s.user : null;
    if (A.auth.user) return loadProfile();
  }).catch(function () {}).then(function () { emit(); });

  /* ---------------- data export / deletion ---------------- */
  A.auth.exportObject = function () {
    var data = { app: 'AATAA', exportedAt: new Date().toISOString(), data: {} };
    SYNC_KEYS.forEach(function (k) {
      var v = localStorage.getItem(k);
      if (v != null) { try { data.data[k] = JSON.parse(v); } catch (e) { data.data[k] = v; } }
    });
    return data;
  };
  A.auth.downloadData = function () {
    var blob = new Blob([JSON.stringify(A.auth.exportObject(), null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'aataa-data-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

  function friendlyError(e, fallback) {
    var m = (e && e.message) || '';
    if (/invalid login credentials/i.test(m)) return 'Incorrect email or password.';
    if (/already registered|already been registered|user already exists|duplicate/i.test(m)) return 'This email is already registered. Sign in instead.';
    if (/password/i.test(m) && /at least|length|6/i.test(m)) return 'Use at least 6 characters for the password.';
    if (/email/i.test(m) && /invalid|valid|format/i.test(m)) return 'Enter a valid email address.';
    if (/rate limit|too many|429/i.test(m)) return 'Too many attempts. Wait a moment and try again.';
    if (/username/i.test(m) && /unique|duplicate|23505/i.test(m)) return 'That username is taken. Try another.';
    return fallback || 'Something went wrong. Please try again.';
  }

  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

  /* ---------------- usernames / handles ----------------
     A username is the permanent @handle for future crew/friend features.
     It is suggested automatically so claiming one is one tap, not a chore. */
  function sanitizeHandle(s) {
    var out = String(s || '').toLowerCase()
      .normalize('NFKD').replace(/[̀-ͯ]/g, '')   // strip accents
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '').replace(/_+/g, '_')
      .slice(0, 20).replace(/_+$/g, '');
    return out;
  }
  function handleValid(h) { return /^[a-z0-9_]{3,20}$/.test(h || ''); }
  function suggestHandles(base) {
    var b = sanitizeHandle(base) || 'player';
    if (b.length > 13) b = b.slice(0, 13).replace(/_+$/g, '');
    var picks = [b];
    function fit(x) { x = x.replace(/[^a-z0-9_]/g, '_').slice(0, 20).replace(/_+$/g, ''); return x; }
    var n1 = Math.floor(100 + Math.random() * 900);
    var n2 = Math.floor(10 + Math.random() * 90);
    picks.push(fit(b + n1));
    picks.push(fit(b + '_' + n2));
    // de-duplicate while keeping three valid handles
    var uniq = [];
    picks.forEach(function (x) { if (handleValid(x) && uniq.indexOf(x) < 0) uniq.push(x); });
    var extra = 0;
    while (uniq.length < 3) { var c = fit(b + '_' + Math.floor(100 + Math.random() * 9000) + (extra++)); if (uniq.indexOf(c) < 0) uniq.push(c); }
    return uniq.slice(0, 3);
  }
  // returns true (free), false (taken), or null (could not check / offline)
  function handleAvailable(h, exceptId) {
    if (!handleValid(h)) return Promise.resolve(false);
    return A.sb.select('profiles', { username: 'eq.' + h, select: 'id' }).then(function (rows) {
      rows = rows || [];
      if (exceptId) rows = rows.filter(function (r) { return r.id !== exceptId; });
      return rows.length === 0;
    }).catch(function () { return null; });
  }
  A.auth.username = { sanitize: sanitizeHandle, valid: handleValid, suggestions: suggestHandles, available: handleAvailable };

  // wires the @handle input + status line + suggestion chips used in signup and "claim username"
  function wireHandleField(input, statusEl, chipsEl, getSource, exceptId, onCommitted) {
    var state = { value: input.value || '', available: null, checking: false, touched: false, seq: 0, autoSeq: 0 };
    function setStatus(kind, msg) {
      if (!statusEl) return;
      statusEl.className = 'handlestatus' + (kind ? ' ' + kind : '');
      statusEl.textContent = msg || '';
    }
    function renderChips(list) {
      if (!chipsEl) return;
      chipsEl.innerHTML = (list || []).map(function (h) {
        return '<button type="button" class="hchip" data-h="' + A.esc(h) + '">@' + A.esc(h) + '</button>';
      }).join('');
      A.$$('.hchip', chipsEl).forEach(function (c) {
        c.addEventListener('click', function () {
          input.value = c.dataset.h; state.touched = true; state.value = c.dataset.h; check();
          input.focus();
        });
      });
    }
    function regenerate() { renderChips(suggestHandles(getSource() || input.value || 'player')); }
    function check() {
      var h = sanitizeHandle(input.value.replace(/^@+/, ''));
      if (h !== input.value) input.value = h;
      state.value = h;
      if (!h) { state.available = null; setStatus('', ''); return; }
      if (!handleValid(h)) { state.available = false; setStatus('bad', 'Use 3–20 lowercase letters, numbers or _'); return; }
      var seq = ++state.seq; state.checking = true; setStatus('check', 'Checking…');
      handleAvailable(h, typeof exceptId === 'function' ? exceptId() : exceptId).then(function (free) {
        if (seq !== state.seq) return;
        state.checking = false; state.available = free;
        if (free === true) setStatus('ok', '✓ @' + h + ' is available');
        else if (free === false) { setStatus('bad', '@' + h + ' is taken — try one of these:'); regenerate(); }
        else setStatus('unknown', 'Couldn’t check online — you can still continue.');
        if (onCommitted) onCommitted(state);
      });
    }
    input.addEventListener('input', function () { state.touched = true; check(); });
    if (chipsEl) {
      var dice = chipsEl.parentNode && chipsEl.parentNode.querySelector('.hdice');
      if (dice) dice.addEventListener('click', function () { regenerate(); if (!state.touched && input.value) check(); });
    }
    regenerate();
    if (input.value) check();
    return {
      state: state,
      // signup/claim auto-fill follows the name/email until the user edits the
      // handle; it walks the suggestions and lands on one that is actually free,
      // so most people never type or fix a handle at all
      autoFill: function (base) {
        if (state.touched) return;
        var run = ++state.autoSeq;
        var list = suggestHandles(base);
        renderChips(list);
        (function pick(i) {
          if (state.touched || run !== state.autoSeq) return;
          if (i >= list.length) { input.value = list[0]; check(); return; }
          handleAvailable(list[i], typeof exceptId === 'function' ? exceptId() : exceptId).then(function (free) {
            if (state.touched || run !== state.autoSeq) return;
            if (free === true) {
              input.value = list[i]; state.value = list[i]; state.available = true;
              setStatus('ok', '✓ @' + list[i] + ' is available');
            } else if (free === false) {
              pick(i + 1);
            } else {
              input.value = list[0]; check();   // offline: normal check shows the unknown state
            }
          });
        })(0);
      },
      ensure: function () {
        var h = sanitizeHandle(input.value.replace(/^@+/, ''));
        input.value = h; state.value = h;
        if (!handleValid(h)) return Promise.resolve({ ok: false, reason: 'format' });
        return handleAvailable(h, typeof exceptId === 'function' ? exceptId() : exceptId).then(function (free) {
          state.available = free;
          if (free === false) { setStatus('bad', '@' + h + ' is taken — pick a suggestion.'); return { ok: false, reason: 'taken' }; }
          if (free === true) setStatus('ok', '✓ @' + h + ' is available');
          return { ok: true, handle: h, online: free !== null };
        });
      }
    };
  }

  /* ---------------- the account screen ---------------- */
  A.showAccount = function (tab) {
    if (A.auth.user) return accountView();
    return authView(tab || 'login');
  };

  function authView(mode, notice) {
    var isLogin = mode === 'login';
    A.render(
      '<div class="center authwrap">' +
        '<div class="authhead"><div class="bigav gem2">🔐</div>' +
        '<p class="eyebrow">Account &amp; backup</p>' +
        '<h1>' + (isLogin ? 'Welcome back' : 'Create your account') + '</h1>' +
        '<p class="mute">Play without an account as always. Sign in to back up crew stats, XP, favourites and settings across devices.</p></div>' +
        '<div class="authtabs" role="tablist">' +
          '<button type="button" class="atab' + (isLogin ? ' on' : '') + '" id="tablogin">Sign in</button>' +
          '<button type="button" class="atab' + (!isLogin ? ' on' : '') + '" id="tabsignup">Create account</button>' +
        '</div>' +
        (notice ? '<p class="authnotice" id="authnotice">' + A.esc(notice) + '</p>' : '') +
        '<form class="card authcard" id="authform" novalidate>' +
          (!isLogin ? '<label class="field"><span>What should the crew call you? <em class="opt">optional</em></span><input id="au-name" type="text" maxlength="40" autocomplete="name" placeholder="e.g. Vismay"></label>' +
            '<div class="field"><span>Username <em class="opt">your permanent @handle</em></span>' +
              '<div class="handlewrap"><span class="at">@</span><input id="au-user" aria-label="Username" type="text" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="vismay"></div>' +
              '<div class="handlestatus" id="au-user-status" role="status"></div>' +
              '<div class="handlechips" id="au-chips"></div>' +
            '</div>' : '') +
          '<label class="field"><span>Email</span><input id="au-email" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="you@example.com"></label>' +
          '<label class="field"><span>Password</span><input id="au-pass" type="password" autocomplete="' + (isLogin ? 'current-password' : 'new-password') + '" minlength="6" maxlength="200" placeholder="At least 6 characters"></label>' +
          '<p class="autherr" id="autherr" role="alert" hidden></p>' +
          '<button class="btn primary big" type="submit" id="authgo">' + (isLogin ? 'Sign in' : 'Create account') + '</button>' +
          (isLogin ? '<button type="button" class="link authlink" id="authforgot">Forgot password?</button>' : '<p class="mute small">No email spam. Your crew data stays yours.</p>') +
        '</form>' +
        '<button class="btn ghost" id="authguest">Continue as guest</button>' +
      '</div>',
      {
        '#tablogin': function () { authView('login'); },
        '#tabsignup': function () { authView('signup'); },
        '#authguest': function () { A.showHome(); }
      },
      { back: function () { A.showHome(); }, title: 'Account', mode: 'app' }
    );

    var form = A.$('#authform'), errEl = A.$('#autherr'), go = A.$('#authgo');
    function fail(msg) { errEl.textContent = msg; errEl.hidden = false; }
    function setBusy(b) { go.disabled = b; go.textContent = b ? 'Working…' : (isLogin ? 'Sign in' : 'Create account'); }

    // guided @handle: follows the display name / email until the user edits it
    var handleCtl = null;
    if (!isLogin) {
      var nameEl = A.$('#au-name'), emailEl = A.$('#au-email');
      handleCtl = wireHandleField(A.$('#au-user'), A.$('#au-user-status'), A.$('#au-chips'),
        function () { return ((nameEl.value || '').trim() || (emailEl.value || '').split('@')[0]); }, null);
      A.$('#au-chips').innerHTML = '';   // wait until we have a name/email to suggest from
      var autoTimer = null;
      function autoFromSource() {
        clearTimeout(autoTimer);
        autoTimer = setTimeout(function () {
          handleCtl.autoFill(((nameEl.value || '').trim() || (emailEl.value || '').split('@')[0]));
        }, 350);
      }
      nameEl.addEventListener('input', autoFromSource);
      emailEl.addEventListener('input', function () { if (!(nameEl.value || '').trim()) autoFromSource(); });
    }

    A.$('#authforgot') && A.$('#authforgot').addEventListener('click', function () {
      var email = (A.$('#au-email').value || '').trim();
      if (!validEmail(email)) { fail('Enter your email above first, then tap Forgot password.'); return; }
      A.sb.auth.resetPassword(email).then(function () {
        authView('login', 'Reset link sent. Check your email (and spam folder).');
      }).catch(function (e) { fail(friendlyError(e, 'Could not send a reset link.')); });
    });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      errEl.hidden = true;
      var email = (A.$('#au-email').value || '').trim();
      var pass = A.$('#au-pass').value || '';
      var name = !isLogin ? (A.$('#au-name').value || '').trim() : '';
      if (!validEmail(email)) return fail('Enter a valid email address.');
      if (pass.length < 6) return fail('Use at least 6 characters for the password.');
      setBusy(true);
      // A handle is recommended, never forced: if left blank the account is
      // created without one and the account screen prompts to claim it later.
      // If they typed one, make sure it is valid/free before creating the account.
      var wantsHandle = !isLogin && handleCtl && (A.$('#au-user').value || '').trim();
      var handleStep = wantsHandle ? handleCtl.ensure() : Promise.resolve({ ok: true, handle: null });
      handleStep.then(function (hr) {
        if (hr && hr.ok === false) {
          setBusy(false);
          fail(hr.reason === 'taken'
            ? 'That username is taken — tap one of the suggestions below the field.'
            : 'Pick a username: 3–20 lowercase letters, numbers or _.');
          return null;
        }
        var meta = { display_name: name || email.split('@')[0], avatar_emoji: '🎮' };
        if (!isLogin && hr && hr.handle) meta.username = hr.handle;
        var action = isLogin ? A.sb.auth.login(email, pass) : A.sb.auth.signup(email, pass, meta);
        return action.then(function (res) {
          if (!res.session) {
            setBusy(false);
            if (!isLogin && A.analytics) A.analytics.track('user_registered', { meta: { confirmed: false } });
            authView('login', 'Account created. Check your email to confirm, then sign in.');
            return;
          }
          A.auth.user = res.user || (A.sb.session() && A.sb.session().user);
          if (A.analytics) A.analytics.track(isLogin ? 'user_logged_in' : 'user_registered', { meta: { confirmed: true } });
          if (!isLogin && A.analytics) A.analytics.track('user_logged_in', { meta: { via: 'signup' } });
          return loadProfile().then(function () {
            emit();
            A.toast(isLogin ? 'Welcome back' : 'Account created');
            if (A.cloud && A.cloud.afterLogin) A.cloud.afterLogin();
            accountView();
          });
        });
      }).catch(function (e) { setBusy(false); fail(friendlyError(e)); });
    });
  }

  function accountView(notice) {
    var u = A.auth.user, p = A.auth.profile || {};
    var chosen = p.avatar_emoji || '🎮';
    A.render(
      '<div class="authwrap">' +
        '<div class="accthead card">' +
          '<div class="acctavatar" id="acctavatar">' + A.esc(chosen) + '</div>' +
          '<div class="acctid"><h1>' + A.esc(p.display_name || (u.email || 'Player').split('@')[0]) + '</h1>' +
          '<p class="mute small">' + (p.username ? '@' + A.esc(p.username) + ' · ' : '') + A.esc(u.email || '') + '</p></div>' +
        '</div>' +
        (notice ? '<p class="authnotice">' + A.esc(notice) + '</p>' : '') +
        (!p.username ? '<form class="card claimhandle" id="claimform" novalidate>' +
          '<p class="label">Claim your username</p>' +
          '<p class="mute small">Your @handle is how future friends and crew features find you. Pick one now — it only takes a second.</p>' +
          '<div class="handlewrap"><span class="at">@</span><input id="claim-user" type="text" maxlength="20" autocapitalize="none" spellcheck="false" placeholder="yourhandle"></div>' +
          '<div class="handlestatus" id="claim-status" role="status"></div>' +
          '<div class="handlechips" id="claim-chips"></div>' +
          '<button class="btn primary" type="submit" id="claimgo">Claim username</button>' +
        '</form>' : '') +
        '<form class="card authcard" id="profileform" novalidate>' +
          '<p class="label">Avatar</p>' +
          '<div class="avatarpick" id="avatarpick">' + AVATARS.map(function (e) {
            return '<button type="button" class="avopt' + (e === chosen ? ' on' : '') + '" data-emoji="' + e + '">' + e + '</button>';
          }).join('') + '</div>' +
          '<label class="field"><span>Display name</span><input id="pf-name" type="text" maxlength="40" value="' + A.esc(p.display_name || '') + '"></label>' +
          (p.username ? '<label class="field"><span>Username</span><div class="handlewrap"><span class="at">@</span><input id="pf-user" type="text" maxlength="20" autocapitalize="none" spellcheck="false" value="' + A.esc(p.username || '') + '" placeholder="lowercase, numbers, _"></div><div class="handlestatus" id="pf-user-status" role="status"></div></label>' : '') +
          '<label class="field"><span>Bio</span><textarea id="pf-bio" maxlength="200" rows="2" placeholder="A line for the crew">' + A.esc(p.bio || '') + '</textarea></label>' +
          '<p class="autherr" id="pferr" role="alert" hidden></p>' +
          '<button class="btn primary" type="submit" id="pfsave">Save profile</button>' +
        '</form>' +
        '<div class="card authcard">' +
          '<p class="label">Cloud backup</p>' +
          '<p class="mute small" id="syncstate">Sign in to back up your crew stats, XP, favourites and settings.</p>' +
          '<button class="btn primary" id="syncnow">Back up now</button>' +
          '<button class="btn ghost" id="dashbtn">📊 Your gaming dashboard</button>' +
        '</div>' +
        '<div class="card authcard">' +
          '<p class="label">Your data</p>' +
          '<p class="mute small">Export a JSON copy of everything AATAA stores on this phone: crew stats, XP, favourites, settings and saved nights.</p>' +
          '<button class="btn ghost" id="exportbtn">⬇ Download my data</button>' +
          '<button class="btn ghost" id="logoutbtn">Sign out</button>' +
        '</div>' +
        '<div class="card dangerzone">' +
          '<p class="label danger">Danger zone</p>' +
          '<p class="mute small">Delete your account, profile and cloud backup. This cannot be undone. This phone’s local crew stats stay until you reset them in the app.</p>' +
          '<button class="btn danger" id="deletebtn">Delete account</button>' +
        '</div>' +
      '</div>',
      {
        '#logoutbtn': function () {
          if (A.analytics) A.analytics.track('user_logged_out');
          A.sb.auth.logout().then(function () {
            A.auth.user = null; A.auth.profile = null; emit(); A.toast('Signed out'); A.showHome();
          });
        },
        '#exportbtn': function () { A.auth.downloadData(); A.toast('Data exported'); },
        '#syncnow': function () { if (A.cloud && A.cloud.syncNow) A.cloud.syncNow(true); },
        '#dashbtn': function () { if (A.showDashboard) A.showDashboard(); },
        '#deletebtn': function () {
          A.dialog({
            title: 'Delete account?',
            text: 'Your profile and cloud backup will be permanently deleted. Local stats on this phone are kept.',
            ok: 'Delete account', cancel: 'Keep it', danger: true,
            onOk: function () {
              A.sb.rpc('delete_my_account').then(function () {
                A.sb._clearSession();
                A.auth.user = null; A.auth.profile = null; emit();
                A.toast('Account deleted'); A.showHome();
              }).catch(function (e) { A.toast(friendlyError(e, 'Could not delete the account.')); });
            }
          });
        }
      },
      { back: function () { A.showHome(); }, title: 'Account', mode: 'app' }
    );

    var form = A.$('#profileform'), errEl = A.$('#pferr'), save = A.$('#pfsave');
    A.$$('#avatarpick .avopt').forEach(function (b) {
      b.addEventListener('click', function () {
        chosen = b.dataset.emoji;
        A.$$('#avatarpick .avopt').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    // live @handle availability while editing the profile
    var pfUser = A.$('#pf-user');
    if (pfUser) wireHandleField(pfUser, A.$('#pf-user-status'), null,
      function () { return (A.$('#pf-name').value || '').trim(); },
      function () { return A.auth.user.id; });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      errEl.hidden = true;
      var name = (A.$('#pf-name').value || '').trim();
      var pfUserEl = A.$('#pf-user');
      var uname = pfUserEl ? sanitizeHandle((pfUserEl.value || '').replace(/^@+/, '')) : (p.username || '');
      var bio = (A.$('#pf-bio').value || '').trim();
      if (!name) { errEl.textContent = 'Display name cannot be empty.'; errEl.hidden = false; return; }
      if (uname && !handleValid(uname)) { errEl.textContent = 'Username: 3–20 lowercase letters, numbers or _'; errEl.hidden = false; return; }
      save.disabled = true; save.textContent = 'Saving…';
      var patch = { display_name: name, username: uname || null, bio: bio || null, avatar_emoji: chosen, updated_at: new Date().toISOString() };
      // confirm the handle is free (excluding this user) before saving
      var freeCheck = uname ? handleAvailable(uname, A.auth.user.id) : Promise.resolve(true);
      freeCheck.then(function (free) {
        if (free === false) {
          save.disabled = false; save.textContent = 'Save profile';
          errEl.textContent = 'That username is taken — try another.'; errEl.hidden = false; return null;
        }
        return A.sb.update('profiles', patch, { id: 'eq.' + A.auth.user.id }).then(function (rows) {
          A.auth.profile = (rows && rows[0]) || Object.assign({}, A.auth.profile, patch);
          emit(); A.toast('Profile saved'); accountView('Profile saved');
        });
      }).catch(function (e) {
        save.disabled = false; save.textContent = 'Save profile';
        errEl.textContent = friendlyError(e, 'Could not save the profile.'); errEl.hidden = false;
      });
    });

    // one-tap username claim for accounts created without a handle
    var claimForm = A.$('#claimform');
    if (claimForm) {
      var claimSource = (p.display_name || '') + ' ' + ((u.email || '').split('@')[0]);
      var claimCtl = wireHandleField(A.$('#claim-user'), A.$('#claim-status'), A.$('#claim-chips'),
        function () { return claimSource; }, null);
      claimCtl.autoFill(claimSource);   // pre-pick a free @handle: one tap to claim
      claimForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var btn = A.$('#claimgo');
        claimCtl.ensure().then(function (r) {
          if (!r.ok) { A.$('#claim-status').textContent = r.reason === 'taken' ? 'That username is taken — pick a suggestion.' : 'Use 3–20 lowercase letters, numbers or _'; A.$('#claim-status').className = 'handlestatus bad'; return; }
          btn.disabled = true; btn.textContent = 'Claiming…';
          A.sb.update('profiles', { username: r.handle, updated_at: new Date().toISOString() }, { id: 'eq.' + A.auth.user.id })
            .then(function (rows) {
              A.auth.profile = (rows && rows[0]) || Object.assign({}, A.auth.profile, { username: r.handle });
              emit(); A.toast('@' + r.handle + ' is yours'); accountView('Username claimed');
            })
            .catch(function (e) {
              btn.disabled = false; btn.textContent = 'Claim username';
              var st = A.$('#claim-status'); st.className = 'handlestatus bad';
              st.textContent = friendlyError(e, 'Could not claim that username.');
            });
        });
      });
    }
    if (A.cloud && A.cloud.refreshUI) A.cloud.refreshUI();
  }
})();
