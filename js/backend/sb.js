/* Tiny dependency-free Supabase client for AATAA.
   The game itself never needs the network; this only powers optional accounts,
   cloud save and (later) admin reads. It wraps Auth + PostgREST with fetch and
   keeps the session in localStorage under `aataa.auth`.
   Only the public publishable key lives here — NEVER the secret/service_role key. */
(function () {
  'use strict';
  var A = window.AATAA || (window.AATAA = {});
  var CFG = A.backendConfig = {
    url: 'https://krcbopibdrsaaorbaghn.supabase.co',
    key: 'sb_publishable_XMQ_AJ1MuzWktlRpWWGpQA_ppfEtKOT'
  };
  var AUTHKEY = 'aataa.auth';

  function getSession() { try { return JSON.parse(localStorage.getItem(AUTHKEY) || 'null'); } catch (e) { return null; } }
  function setSession(s) { try { localStorage.setItem(AUTHKEY, JSON.stringify(s)); } catch (e) {} }
  function clearSession() { try { localStorage.removeItem(AUTHKEY); } catch (e) {} }

  function qs(params) {
    if (!params) return '';
    var parts = Object.keys(params).map(function (k) {
      var v = params[k];
      if (v === undefined || v === null) return '';
      return encodeURIComponent(k) + '=' + encodeURIComponent(v);
    }).filter(Boolean);
    return parts.length ? '?' + parts.join('&') : '';
  }

  function raw(method, path, opts) {
    opts = opts || {};
    var sess = getSession();
    var headers = { apikey: CFG.key };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.headers) Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
    if (sess && sess.access_token && !opts.noAuth) headers.Authorization = 'Bearer ' + sess.access_token;

    return fetch(CFG.url + path, {
      method: method,
      headers: headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      // access token expired: refresh once, then replay the original request
      if (res.status === 401 && sess && sess.refresh_token && !opts._retried && !opts.noAuth) {
        return refreshSession().then(function (ok) {
          if (ok) return raw(method, path, Object.assign({}, opts, { _retried: true }));
          return res.text().then(function () { throw makeError(res.status, 'Session expired'); });
        });
      }
      return res.text().then(function (text) {
        var data = null;
        if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
        if (!res.ok) throw makeError(res.status, data);
        return data;
      });
    });
  }

  function makeError(status, data) {
    var msg = 'Something went wrong (' + status + ')';
    if (data && typeof data === 'object') msg = data.msg || data.message || data.error_description || data.error || msg;
    else if (typeof data === 'string' && data) msg = data;
    var e = new Error(msg); e.status = status; e.data = data; return e;
  }

  function saveAuth(data) {
    if (!data || !data.access_token) return null;
    var sess = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || null,
      expires_at: Date.now() + (data.expires_in || 3600) * 1000,
      user: data.user || null
    };
    setSession(sess);
    return sess;
  }

  function refreshSession() {
    var sess = getSession();
    if (!sess || !sess.refresh_token) return Promise.resolve(false);
    return raw('POST', '/auth/v1/token?grant_type=refresh_token', {
      noAuth: true,
      body: { refresh_token: sess.refresh_token }
    }).then(function (data) { saveAuth(data); return true; }).catch(function () { return false; });
  }

  var auth = {
    session: getSession,
    restore: function () {
      var s = getSession();
      if (s && s.expires_at && s.expires_at - Date.now() < 60000) return refreshSession();
      return Promise.resolve(!!s);
    },
    signup: function (email, password, meta) {
      return raw('POST', '/auth/v1/signup', { noAuth: true, body: { email: email, password: password, data: meta || {} } })
        .then(function (data) { return { session: saveAuth(data), user: data.user || null, confirmed: !!(data.access_token) }; });
    },
    login: function (email, password) {
      return raw('POST', '/auth/v1/token?grant_type=password', { noAuth: true, body: { email: email, password: password } })
        .then(function (data) { return { session: saveAuth(data), user: data.user || null }; });
    },
    resetPassword: function (email) {
      return raw('POST', '/auth/v1/recover', { noAuth: true, body: { email: email } });
    },
    logout: function () {
      return raw('POST', '/auth/v1/logout', {}).catch(function () {}).then(function () { clearSession(); });
    },
    me: function () { return raw('GET', '/auth/v1/user'); },
    onAuthChange: null
  };

  // Thin PostgREST helpers. Query is an object of column filters, e.g. { id: 'eq.x' }.
  function select(table, query, extraHeaders) {
    return raw('GET', '/rest/v1/' + table + qs(query), { headers: Object.assign({ Accept: 'application/json' }, extraHeaders || {}) });
  }
  function insert(table, row, prefer) {
    return raw('POST', '/rest/v1/' + table, { headers: { Prefer: prefer || 'return=representation' }, body: row });
  }
  // Upsert with the conflict target in the URL (PostgREST requirement), e.g. conflictCols = 'user_id,key'
  function upsertOn(table, row, conflictCols) {
    return raw('POST', '/rest/v1/' + table + '?on_conflict=' + encodeURIComponent(conflictCols), {
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: row
    });
  }
  function update(table, patch, query) {
    return raw('PATCH', '/rest/v1/' + table + qs(query), { headers: { Prefer: 'return=representation' }, body: patch });
  }
  function remove(table, query) {
    return raw('DELETE', '/rest/v1/' + table + qs(query), { headers: { Prefer: 'return=minimal' } });
  }
  function rpc(name, body) {
    return raw('POST', '/rest/v1/rpc/' + name, { body: body || {} });
  }

  A.sb = {
    url: CFG.url, key: CFG.key,
    auth: auth,
    session: getSession,
    select: select, insert: insert, upsertOn: upsertOn,
    update: update, remove: remove, rpc: rpc,
    _raw: raw, _clearSession: clearSession
  };
})();
