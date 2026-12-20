/* AATAA QR codes: a small, self-contained QR encoder (byte mode, error-correction level M, versions 1 to 10), so the invite code
   is drawn on the phone itself and works offline. No library, no network.
   A.qr(text) → { size, get(x, y) } (true = dark module), or null if the text is too long.
   A.qrSvg(text, px) → an <svg> string with a quiet zone, ready to put on a white card. */
(function () {
  'use strict';
  var A = window.AATAA;

  // error correction codewords per block and number of blocks, level M, versions 1..10
  var ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

  function rawModules(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function dataCodewords(v) { return Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v]; }

  // Reed-Solomon over GF(256), polynomial 0x11D
  function mul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; }
    return z & 0xFF;
  }
  function divisor(d) {
    var r = [], i, j, root = 1;
    for (i = 0; i < d - 1; i++) r.push(0);
    r.push(1);
    for (i = 0; i < d; i++) {
      for (j = 0; j < d; j++) { r[j] = mul(r[j], root); if (j + 1 < d) r[j] ^= r[j + 1]; }
      root = mul(root, 2);
    }
    return r;
  }
  function remainder(data, div) {
    var r = div.map(function () { return 0; });
    data.forEach(function (b) {
      var f = b ^ r.shift(); r.push(0);
      div.forEach(function (c, i) { r[i] ^= mul(c, f); });
    });
    return r;
  }

  function utf8(s) {
    var out = [];
    unescape(encodeURIComponent(s)).split('').forEach(function (c) { out.push(c.charCodeAt(0)); });
    return out;
  }

  function codewords(bytes, v) {
    var bits = [];
    function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, v >= 10 ? 16 : 8);
    bytes.forEach(function (b) { put(b, 8); });
    var cap = dataCodewords(v) * 8;
    put(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; data.push(b); }

    // split into blocks, add error correction, interleave
    var nb = BLK[v], ecl = ECC[v], raw = Math.floor(rawModules(v) / 8);
    var shortN = nb - raw % nb, shortLen = Math.floor(raw / nb), div = divisor(ecl), blocks = [], k2 = 0;
    for (var j = 0; j < nb; j++) {
      var dat = data.slice(k2, k2 + shortLen - ecl + (j < shortN ? 0 : 1)); k2 += dat.length;
      var ec = remainder(dat, div);
      if (j < shortN) dat.push(0);
      blocks.push(dat.concat(ec));
    }
    var out = [];
    for (var c = 0; c < blocks[0].length; c++) {
      blocks.forEach(function (blk, bi) { if (c !== shortLen - ecl || bi >= shortN) out.push(blk[c]); });
    }
    return out;
  }

  function build(bytes) {
    var v = 1;
    while (v <= 10 && bytes.length > dataCodewords(v) - (v >= 10 ? 3 : 2)) v++;
    if (v > 10) return null;
    var size = v * 4 + 17, mod = [], fn = [], x, y;
    for (y = 0; y < size; y++) { mod.push([]); fn.push([]); for (x = 0; x < size; x++) { mod[y].push(false); fn[y].push(false); } }
    function setF(px, py, dark) { if (px >= 0 && py >= 0 && px < size && py < size) { mod[py][px] = !!dark; fn[py][px] = true; } }

    for (var i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)); setF(cx + dx, cy + dy, d !== 2 && d !== 4); }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var pos = [];
    if (v > 1) {
      var n = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
      pos = [6];
      for (var p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
    }
    pos.forEach(function (ax, ia) {
      pos.forEach(function (ay, ib) {
        if ((ia === 0 && ib === 0) || (ia === 0 && ib === pos.length - 1) || (ia === pos.length - 1 && ib === 0)) return;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setF(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      });
    });
    function formatBits(mask) {
      var d = (0 << 3) | mask, r = d;                       // level M has the format code 0
      for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var bitsF = ((d << 10) | r) ^ 0x5412;
      function bit(i) { return ((bitsF >>> i) & 1) !== 0; }
      for (var a = 0; a <= 5; a++) setF(8, a, bit(a));
      setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8));
      for (a = 9; a < 15; a++) setF(14 - a, 8, bit(a));
      for (a = 0; a < 8; a++) setF(size - 1 - a, 8, bit(a));
      for (a = 8; a < 15; a++) setF(8, size - 15 + a, bit(a));
      setF(8, size - 8, true);
    }
    formatBits(0);
    if (v >= 7) {
      var rem = v;
      for (var t = 0; t < 12; t++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var vb = (v << 12) | rem;
      for (var u = 0; u < 18; u++) { var on = ((vb >>> u) & 1) !== 0, a2 = size - 11 + u % 3, b2 = Math.floor(u / 3); setF(a2, b2, on); setF(b2, a2, on); }
    }

    // place the data, zig-zagging up and down in pairs of columns
    var cw = codewords(bytes, v), bi = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var xx = right - j, up = ((right + 1) & 2) === 0, yy = up ? size - 1 - vert : vert;
          if (!fn[yy][xx] && bi < cw.length * 8) { mod[yy][xx] = ((cw[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0; bi++; }
        }
      }
    }

    function maskFn(m, px, py) {
      switch (m) {
        case 0: return (px + py) % 2 === 0;
        case 1: return py % 2 === 0;
        case 2: return px % 3 === 0;
        case 3: return (px + py) % 3 === 0;
        case 4: return (Math.floor(px / 3) + Math.floor(py / 2)) % 2 === 0;
        case 5: return px * py % 2 + px * py % 3 === 0;
        case 6: return (px * py % 2 + px * py % 3) % 2 === 0;
        default: return ((px + py) % 2 + px * py % 3) % 2 === 0;
      }
    }
    function applyMask(m) { for (var py = 0; py < size; py++) for (var px = 0; px < size; px++) if (!fn[py][px] && maskFn(m, px, py)) mod[py][px] = !mod[py][px]; }

    // pick the mask that leaves the fewest confusing patterns
    function penalty() {
      var score = 0, py, px, run, dark = 0, line, i2;
      function lineScore(get) {
        var s = 0, r = 1, k;
        for (k = 1; k <= size; k++) {
          if (k < size && get(k) === get(k - 1)) r++; else { if (r >= 5) s += 3 + (r - 5); r = 1; }
        }
        var str = ''; for (k = 0; k < size; k++) str += get(k) ? '1' : '0';
        var idx = -1;
        while ((idx = str.indexOf('10111010000', idx + 1)) >= 0) s += 40;
        idx = -1;
        while ((idx = str.indexOf('00001011101', idx + 1)) >= 0) s += 40;
        return s;
      }
      for (py = 0; py < size; py++) { (function (r) { score += lineScore(function (k) { return mod[r][k]; }); })(py); }
      for (px = 0; px < size; px++) { (function (c) { score += lineScore(function (k) { return mod[k][c]; }); })(px); }
      for (py = 0; py < size - 1; py++) for (px = 0; px < size - 1; px++) {
        var c0 = mod[py][px]; if (c0 === mod[py][px + 1] && c0 === mod[py + 1][px] && c0 === mod[py + 1][px + 1]) score += 3;
      }
      for (py = 0; py < size; py++) for (px = 0; px < size; px++) if (mod[py][px]) dark++;
      var total = size * size, k5 = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      return score + Math.max(0, k5) * 10;
    }
    var best = 0, bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); formatBits(m);
      var sc = penalty();
      if (sc < bestScore) { bestScore = sc; best = m; }
      applyMask(m);
    }
    applyMask(best); formatBits(best);
    return { size: size, version: v, mask: best, get: function (px, py) { return mod[py][px]; } };
  }

  A.qr = function (text) { return build(utf8(String(text))); };

  /* The invite screen: a big, scannable code that opens AATAA on a friend's phone, plus share and copy for the group chat. */
  A.showInvite = function () {
    var url = A.siteUrl(), shown = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (A.progEvent) A.progEvent('inv', A.progGet().c.inv ? 0 : 10, 'Invited friends');       // XP only the first time
    A.render(
      '<div class="center invite"><p class="eyebrow">Invite friends</p><h1>Scan to <span class="grad">play</span></h1>' +
      '<p class="mute">Point a friend’s camera here. AATAA opens right in their browser: no app, no sign-up, free.</p>' +
      '<button class="qrcard" id="qrbig" aria-label="Show the code bigger">' + A.qrSvg(url) + '</button>' +
      '<p class="qrurl">' + A.esc(shown) + '</p>' +
      '<div class="stack"><button class="btn primary big" id="qshare">📤 Send the link</button>' +
      '<button class="btn ghost" id="qcopy">🔗 Copy the link</button>' +
      '<button class="btn ghost" id="qfull">🔆 Show bigger for the room</button></div></div>',
      {
        '#qshare': function () { A.invite(); },
        '#qcopy': function () {
          function ok() { A.toast('🔗 Link copied'); }
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { A.toast(shown, 4000); });
          else A.toast(shown, 4000);
        },
        '#qfull': function () { A.qrFull(url); },
        '#qrbig': function () { A.qrFull(url); }
      },
      { back: function () { if (A.picks) A.showPicks(); else A.showHome(); }, title: 'Invite', mode: 'app' }
    );
  };
  // the code as big as the screen allows, on white, tap anywhere to close
  A.qrFull = function (url) {
    var old = A.$('#qrfull'); if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div'); d.id = 'qrfull'; d.className = 'qrfull'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.tabIndex = 0;
    d.innerHTML = A.qrSvg(url) + '<p>Tap anywhere to close</p>';
    document.body.appendChild(d);
    function bye() { if (d.parentNode) d.parentNode.removeChild(d); }
    d.addEventListener('click', bye); d.addEventListener('keydown', bye); d.focus();
  };

  A.qrSvg = function (text, px, dark) {
    var q = A.qr(text); if (!q) return '';
    var quiet = 4, n = q.size + quiet * 2, d = '';
    for (var y = 0; y < q.size; y++) {
      var x = 0;
      while (x < q.size) {
        if (!q.get(x, y)) { x++; continue; }
        var s = x; while (x < q.size && q.get(x, y)) x++;
        d += 'M' + (s + quiet) + ' ' + (y + quiet) + 'h' + (x - s) + 'v1h-' + (x - s) + 'z';
      }
    }
    return '<svg class="qrsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '"' + (px ? ' width="' + px + '" height="' + px + '"' : '') +
      ' role="img" aria-label="QR code that opens AATAA" shape-rendering="crispEdges"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path fill="' + (dark || '#150f33') + '" d="' + d + '"/></svg>';
  };
})();
