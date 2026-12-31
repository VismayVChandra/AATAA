/* Cloud backup for signed-in crews.
   The phone's `aataa.*` keys are bundled into ONE cloud_data row (key 'bundle')
   so backup/restore is atomic. Sync is deliberately simple and safe:
   - first association with data on both sides asks: merge / this phone / cloud
   - afterwards each side tracks a signature + the cloud timestamp; a one-sided
     change flows automatically, and simultaneous changes are merged (union/max)
   - no network? the game is unaffected; sync retries on "Back up now" / reconnect. */
(function () {
  'use strict';
  var A = window.AATAA;
  if (!A.sb || !A.auth) return;

  var KEYS = ['aataa.prefs', 'aataa.crew', 'aataa.prog', 'aataa.stats', 'aataa.favs', 'aataa.mem', 'aataa.tips', 'aataa.night'];
  var META = 'aataa.cloudmeta';
  var BUNDLE = 'bundle';
  var busy = false;

  function getMeta() { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch (e) { return {}; } }
  function setMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) {} }

  // small stable hash so we can tell whether local data changed since last sync
  function sig(str) {
    var h = 5381;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) { h = ((h << 5) + h + str.charCodeAt(i)) | 0; }
    return 'h' + (h >>> 0).toString(36) + ':' + str.length;
  }

  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }

  // union arrays (primitives, or objects matched by name/id/emoji), then deep-merge objects;
  // numbers take the larger (counters/XP), settings-like scalars prefer this phone.
  function unionArr(base, extra) {
    var out = base.slice();
    extra.forEach(function (item) {
      if (isObj(item)) {
        var key = item.name != null ? 'name' : (item.id != null ? 'id' : (item.emoji != null ? 'emoji' : null));
        var exists = key
          ? out.some(function (x) { return isObj(x) && x[key] === item[key]; })
          : out.some(function (x) { return JSON.stringify(x) === JSON.stringify(item); });
        if (!exists) out.push(item);
      } else if (out.indexOf(item) < 0) out.push(item);
    });
    return out;
  }
  function mergeVal(local, cloud) {
    if (local === undefined) return cloud;
    if (cloud === undefined) return local;
    if (Array.isArray(local) && Array.isArray(cloud)) return unionArr(cloud, local);
    if (isObj(local) && isObj(cloud)) {
      var out = {}, keys = {};
      Object.keys(cloud).forEach(function (k) { keys[k] = 1; });
      Object.keys(local).forEach(function (k) { keys[k] = 1; });
      Object.keys(keys).forEach(function (k) { out[k] = mergeVal(local[k], cloud[k]); });
      return out;
    }
    if (typeof local === 'number' && typeof cloud === 'number') return Math.max(local, cloud);
    return local;
  }
  function mergeBundles(localKeys, cloudKeys) { return mergeVal(localKeys || {}, cloudKeys || {}); }

  function collect() {
    var keys = {}, rawAll = '';
    KEYS.forEach(function (k) {
      var raw = localStorage.getItem(k);
      if (raw == null) return;
      try { keys[k] = JSON.parse(raw); rawAll += raw; } catch (e) { /* skip a corrupt key */ }
    });
    return { keys: keys, sig: sig(rawAll) };
  }
  function applyBundle(keys) {
    Object.keys(keys || {}).forEach(function (k) {
      if (KEYS.indexOf(k) < 0) return;                 // only ever restore known keys
      try { localStorage.setItem(k, JSON.stringify(keys[k])); } catch (e) {}
    });
  }
  function bundleSig(keys) {
    var raw = '';
    KEYS.forEach(function (k) { if (keys && keys[k] !== undefined) raw += JSON.stringify(keys[k]); });
    return sig(raw);
  }
  function hasData(keys) { return keys && Object.keys(keys).some(function (k) { return keys[k] != null && !(Array.isArray(keys[k]) && !keys[k].length) && !(isObj(keys[k]) && !Object.keys(keys[k]).length); }); }

  function choiceSheet() {
    return new Promise(function (resolve) {
      A.closeDlg && A.closeDlg();
      var d = document.createElement('div');
      d.id = 'dlg'; d.className = 'sheet';
      d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      d.innerHTML = '<div class="sheetcard card"><h3>Combine this phone with cloud backup?</h3>' +
        '<p class="mute">We found data both on this phone and in your cloud backup. Merge keeps crew stats, XP and favourites from both (recommended).</p>' +
        '<button class="btn primary" id="cm-merge">Merge &amp; back up</button>' +
        '<button class="btn ghost" id="cm-phone">Keep this phone’s data</button>' +
        '<button class="btn ghost" id="cm-cloud">Use cloud backup</button></div>';
      document.body.appendChild(d);
      function done(v) { A.closeDlg && A.closeDlg(); resolve(v); }
      d.querySelector('#cm-merge').onclick = function () { done('merge'); };
      d.querySelector('#cm-phone').onclick = function () { done('phone'); };
      d.querySelector('#cm-cloud').onclick = function () { done('cloud'); };
      d.addEventListener('click', function (e) { if (e.target === d) done(null); });
    });
  }

  function refreshUI() {
    var el = A.$('#syncstate'), btn = A.$('#syncnow');
    if (btn) { btn.disabled = busy; btn.textContent = busy ? 'Syncing…' : 'Back up now'; }
    if (!el) return;
    if (!A.auth.user) { el.textContent = 'Sign in to back up your crew stats, XP, favourites and settings.'; return; }
    var m = getMeta();
    if (busy) { el.textContent = 'Syncing…'; return; }
    el.textContent = m.lastSync ? ('Backed up · ' + new Date(m.lastSync).toLocaleString()) : 'Signed in — back up this phone’s data.';
  }

  function reloadPrompt(msg) {
    if (!A.dialog) { location.reload(); return; }
    A.dialog({
      title: 'Backup restored', text: msg || 'Your cloud data is on this phone. Reload to apply it everywhere.',
      ok: 'Reload', cancel: 'Later',
      onOk: function () { location.reload(); }
    });
  }

  function upload(uid, keys) {
    return A.sb.upsertOn('cloud_data', { user_id: uid, key: BUNDLE, payload: { v: 1, keys: keys } }, 'user_id,key')
      .then(function (rows) { return rows && rows[0] ? rows[0].updated_at : new Date().toISOString(); });
  }
  function pull(uid) {
    return A.sb.select('cloud_data', { user_id: 'eq.' + uid, key: 'eq.' + BUNDLE, select: 'payload,updated_at' })
      .then(function (rows) { return rows && rows[0] ? rows[0] : null; });
  }

  function syncNow(manual) {
    if (busy) return Promise.resolve();
    if (!A.auth.user) { if (manual) A.toast('Sign in first'); return Promise.resolve(); }
    var uid = A.auth.user.id;
    busy = true; refreshUI();
    var local = collect();
    var meta = getMeta();
    var cloudRow = null, choice = null;

    return pull(uid).then(function (row) {
      cloudRow = row;
      var cloudKeys = row && row.payload && row.payload.keys ? row.payload.keys : null;
      var cloudExists = !!(cloudKeys && hasData(cloudKeys));
      var localExists = hasData(local.keys);

      // nothing anywhere: still record a sync so the UI stops prompting
      if (!cloudExists && !localExists) {
        meta.lastSync = Date.now(); setMeta(meta); return;
      }
      // cloud empty -> this phone becomes the backup
      if (!cloudExists) {
        return upload(uid, local.keys).then(function (at) {
          meta.cloudAt = at; meta.sig = local.sig; meta.lastSync = Date.now(); setMeta(meta);
        });
      }
      // this phone empty -> restore cloud
      if (!localExists) {
        applyBundle(cloudKeys);
        meta.cloudAt = cloudRow.updated_at; meta.sig = bundleSig(cloudKeys); meta.lastSync = Date.now(); setMeta(meta);
        reloadPrompt('Your cloud backup was restored to this phone.');
        return;
      }
      // both have data
      var localChanged = meta.sig ? meta.sig !== local.sig : true;
      var cloudChanged = meta.cloudAt ? String(cloudRow.updated_at) !== String(meta.cloudAt) : true;
      var firstAssociation = !meta.lastSync;

      if (firstAssociation) {
        return choiceSheet().then(function (c) {
          choice = c;
          if (c === 'cloud') {
            applyBundle(cloudKeys);
            meta.cloudAt = cloudRow.updated_at; meta.sig = bundleSig(cloudKeys); meta.lastSync = Date.now(); setMeta(meta);
            reloadPrompt('Cloud backup replaced this phone’s data.');
            return;
          }
          var keysToUpload = c === 'phone' ? local.keys : mergeBundles(local.keys, cloudKeys);
          return upload(uid, keysToUpload).then(function (at) {
            meta.cloudAt = at; meta.sig = bundleSig(keysToUpload); meta.lastSync = Date.now(); setMeta(meta);
            if (c === 'merge') A.toast('Merged this phone with cloud backup');
          });
        });
      }
      if (cloudChanged && !localChanged) {
        applyBundle(cloudKeys);
        meta.cloudAt = cloudRow.updated_at; meta.sig = bundleSig(cloudKeys); meta.lastSync = Date.now(); setMeta(meta);
        reloadPrompt('Cloud changes were restored to this phone.');
        return;
      }
      if (localChanged && !cloudChanged) {
        return upload(uid, local.keys).then(function (at) {
          meta.cloudAt = at; meta.sig = local.sig; meta.lastSync = Date.now(); setMeta(meta);
        });
      }
      if (localChanged && cloudChanged) {
        var merged = mergeBundles(local.keys, cloudKeys);
        return upload(uid, merged).then(function (at) {
          meta.cloudAt = at; meta.sig = bundleSig(merged); meta.lastSync = Date.now(); setMeta(meta);
          A.toast('Merged changes from this phone and the cloud');
        });
      }
      // neither changed
      meta.lastSync = Date.now(); setMeta(meta);
    }).catch(function (e) {
      if (manual) A.toast((e && e.message) || 'Sync failed — will retry later');
    }).then(function () {
      busy = false; refreshUI();
    });
  }

  function afterLogin() { return syncNow(false); }

  A.cloud = {
    syncNow: syncNow, afterLogin: afterLogin, refreshUI: refreshUI,
    _pure: { sig: sig, mergeBundles: mergeBundles, collect: collect, KEYS: KEYS }
  };

  window.addEventListener('online', function () { if (A.auth.user) syncNow(false); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && A.auth.user && !busy) {
      var m = getMeta();
      if (!m.lastSync || Date.now() - m.lastSync > 45000) syncNow(false);
    }
  });
  setInterval(function () { if (A.auth.user && !busy) syncNow(false); }, 60000);
})();
