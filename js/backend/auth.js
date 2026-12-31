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
          (!isLogin ? '<label class="field"><span>Display name (optional)</span><input id="au-name" type="text" maxlength="40" autocomplete="name" placeholder="What should the crew call you?"></label>' : '') +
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
      var action = isLogin
        ? A.sb.auth.login(email, pass)
        : A.sb.auth.signup(email, pass, { display_name: name || email.split('@')[0], avatar_emoji: '🎮' });
      action.then(function (res) {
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
        '<form class="card authcard" id="profileform" novalidate>' +
          '<p class="label">Avatar</p>' +
          '<div class="avatarpick" id="avatarpick">' + AVATARS.map(function (e) {
            return '<button type="button" class="avopt' + (e === chosen ? ' on' : '') + '" data-emoji="' + e + '">' + e + '</button>';
          }).join('') + '</div>' +
          '<label class="field"><span>Display name</span><input id="pf-name" type="text" maxlength="40" value="' + A.esc(p.display_name || '') + '"></label>' +
          '<label class="field"><span>Username</span><input id="pf-user" type="text" maxlength="20" value="' + A.esc(p.username || '') + '" placeholder="lowercase, numbers, _"></label>' +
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
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      errEl.hidden = true;
      var name = (A.$('#pf-name').value || '').trim();
      var uname = (A.$('#pf-user').value || '').trim().toLowerCase();
      var bio = (A.$('#pf-bio').value || '').trim();
      if (!name) { errEl.textContent = 'Display name cannot be empty.'; errEl.hidden = false; return; }
      if (uname && !/^[a-z0-9_]{3,20}$/.test(uname)) { errEl.textContent = 'Username: 3–20 lowercase letters, numbers or _'; errEl.hidden = false; return; }
      save.disabled = true; save.textContent = 'Saving…';
      var patch = { display_name: name, username: uname || null, bio: bio || null, avatar_emoji: chosen, updated_at: new Date().toISOString() };
      A.sb.update('profiles', patch, { id: 'eq.' + A.auth.user.id }).then(function (rows) {
        A.auth.profile = (rows && rows[0]) || Object.assign({}, A.auth.profile, patch);
        emit(); A.toast('Profile saved'); accountView();
      }).catch(function (e) {
        save.disabled = false; save.textContent = 'Save profile';
        errEl.textContent = friendlyError(e, 'Could not save the profile.'); errEl.hidden = false;
      });
    });
    if (A.cloud && A.cloud.refreshUI) A.cloud.refreshUI();
  }
})();
