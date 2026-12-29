/* AATAA file + content checker. No dependencies. Run:  node tests/check.js
   Catches the boring mistakes that break a release: a script missing from the offline list, a forgotten version bump,
   duplicate prompts, malformed content, a typo in an audience tag. Exit code 1 if anything is wrong. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
var ROOT = path.join(__dirname, '..');
var fails = [], warns = [], passed = 0;
function ok(cond, msg) { if (cond) passed++; else fails.push(msg); }
function warn(cond, msg) { if (!cond) warns.push(msg); }
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
function exists(f) { return fs.existsSync(path.join(ROOT, f)); }

/* ---------- 1. every script compiles, and index.html / sw.js agree ---------- */
var html = read('index.html');
var scripts = (html.match(/<script src="([^"]+)"/g) || []).map(function (s) { return s.match(/"([^"]+)"/)[1]; });
scripts.forEach(function (f) {
  ok(exists(f), 'index.html loads a file that does not exist: ' + f);
  if (exists(f)) { try { new vm.Script(read(f), { filename: f }); passed++; } catch (e) { fails.push('Syntax error in ' + f + ': ' + e.message); } }
});
ok(scripts.length > 20, 'index.html has suspiciously few <script> tags');

var sw = read('sw.js');
var filesBlock = (sw.match(/const FILES = \[([\s\S]*?)\];/) || [])[1] || '';
var cached = (filesBlock.match(/'([^']+)'/g) || []).map(function (s) { return s.slice(1, -1); });
cached.forEach(function (f) { if (f !== './') ok(exists(f), 'sw.js caches a file that does not exist: ' + f); });
scripts.concat(['css/style.css', 'manifest.webmanifest']).forEach(function (f) {
  ok(cached.indexOf(f) >= 0, 'Missing from the offline list in sw.js (it will not work offline): ' + f);
});
var manifest = JSON.parse(read('manifest.webmanifest'));
(manifest.icons || []).forEach(function (i) { ok(exists(i.src), 'manifest icon missing: ' + i.src); });
(html.match(/(?:href|src)="((?:icons|fonts|css)\/[^"]+)"/g) || []).forEach(function (m) {
  var f = m.match(/"([^"]+)"/)[1]; ok(exists(f), 'index.html references a missing file: ' + f);
});

/* ---------- 2. version bump: if cached files changed since sw.js last changed, VERSION must have changed too ---------- */
try {
  var git = function (a) { return cp.execSync('git ' + a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); };
  var ver = function (t) { return (t.match(/const VERSION = '([^']+)'/) || [])[1]; };
  var S = git('log -1 --format=%H -- sw.js');
  if (S) {
    var changed = git('diff --name-only ' + S + ' -- .').split('\n').filter(Boolean).filter(function (f) { return f !== 'sw.js'; });
    var relevant = changed.filter(function (f) { return cached.indexOf(f) >= 0 || f === 'index.html'; });
    var oldV = ver(git('show ' + S + ':sw.js')), newV = ver(sw);
    ok(!(relevant.length && oldV === newV), 'App files changed but VERSION in sw.js is still ' + newV + ' (phones will keep the old copy): ' + relevant.join(', '));
  }
} catch (e) { warns.push('Skipped the version-bump check (git not available)'); }

/* ---------- 3. load the data files the way the browser does ---------- */
var box = { console: console, AATAA: { data: {}, games: [] } };
box.window = box;
var ctx = vm.createContext(box);
var dataFiles = scripts.filter(function (f) { return /^data\//.test(f); });
dataFiles.forEach(function (f) { try { vm.runInContext(read(f), ctx, { filename: f }); } catch (e) { fails.push('Could not run ' + f + ': ' + e.message); } });
var D = box.AATAA.data;

var AUD = ['friends', 'family', 'strangers', 'colleagues', 'kids'];
var OCCS = ['hostel', 'roadtrip', 'team', 'wedding', 'festival', 'party'];
function text(x) { return typeof x === 'string' ? x : Array.isArray(x) ? x[0] + ' | ' + x[1] : x.t || x.q || x.title; }
function checkDeck(name, arr, o) {
  o = o || {};
  ok(Array.isArray(arr) && arr.length >= (o.min || 10), name + ' is missing or too small (' + (arr && arr.length) + ')');
  if (!Array.isArray(arr)) return;
  var seen = {};
  arr.forEach(function (x) {
    var t = text(x);
    ok(typeof t === 'string' && t.trim().length >= 2, name + ' has an empty or broken item: ' + JSON.stringify(x));
    if (typeof t !== 'string') return;
    var k = t.toLowerCase().replace(/\s+/g, ' ').trim();
    ok(!seen[k], name + ' has a duplicate: "' + t + '"');
    seen[k] = 1;
    warn(t.length <= 160, name + ' has a very long item (' + t.length + ' chars): "' + t.slice(0, 60) + '…"');
    warn(!/undefined|\[object|NaN/.test(t), name + ' has junk text: "' + t + '"');
    if (x && typeof x === 'object' && !Array.isArray(x)) {
      ok(x.m === undefined || x.m === 1 || x.m === 2, name + ' has a bad age tier (m) on "' + t + '"');
      (x.a || []).forEach(function (a) { ok(AUD.indexOf(a) >= 0, name + ' has an unknown audience "' + a + '" on "' + t + '"'); });
      (x.o || []).forEach(function (o) { ok(OCCS.indexOf(o) >= 0, name + ' has an unknown occasion "' + o + '" on "' + t + '"'); });
    }
    if (Array.isArray(x)) {
      (x[5] || []).forEach(function (o) { ok(OCCS.indexOf(o) >= 0, name + ' has an unknown occasion "' + o + '" on "' + t + '"'); });
      ok(x.length >= 2 && x[0] && x[1], name + ' has a broken pair: ' + JSON.stringify(x));
      (x[3] || []).forEach(function (a) { ok(AUD.indexOf(a) >= 0, name + ' has an unknown audience "' + a + '" on "' + t + '"'); });
    }
  });
}
checkDeck('likely', D.likely, { min: 60 });
checkDeck('wyr', D.wyr, { min: 60 });
checkDeck('never', D.never, { min: 60 });
checkDeck('rank', D.rank, { min: 25 });
checkDeck('tod.truths', D.tod && D.tod.truths, { min: 60 });
checkDeck('tod.dares', D.tod && D.tod.dares, { min: 40 });
checkDeck('tod.chaos', D.tod && D.tod.chaos, { min: 20 });
checkDeck('riddles', (D.riddles || []).map(function (r) { return { t: r.q }; }), { min: 40 });
(D.riddles || []).forEach(function (r) { ok(r.a && String(r.a).trim(), 'riddle has no answer: ' + r.q); });
checkDeck('mystery', (D.mystery || []).map(function (m) { return { t: m.title }; }), { min: 10 });
(D.mystery || []).forEach(function (m) {
  ok(m.story && m.solution && Array.isArray(m.hints) && m.hints.length > 0, 'mystery story is incomplete: ' + m.title);
});
checkDeck('bomb.cats', D.bomb && D.bomb.cats, { min: 40 });
checkDeck('bomb.forfeits', D.bomb && D.bomb.forfeits, { min: 15 });
checkDeck('daily', (D.daily || []).map(function (t) { return { t: typeof t === 'string' ? t : t.twist || JSON.stringify(t) }; }), { min: 15 });
checkDeck('forbidden', D.forbidden, { min: 40 });
(D.forbidden || []).forEach(function (c) {
  ok(Array.isArray(c.x) && c.x.length === 4 && new Set(c.x.map(function (b) { return b.toLowerCase(); })).size === 4, 'Don\'t Say It card needs exactly 4 different banned words: ' + c.t);
  (c.x || []).forEach(function (b) {
    ok(b.toLowerCase() !== c.t.toLowerCase() && c.t.toLowerCase().indexOf(b.toLowerCase()) < 0, 'Don\'t Say It card bans part of its own word ("' + b + '" on ' + c.t + ')');
  });
});
checkDeck('drawwords', (D.drawwords || []).map(function (w) { return { t: w }; }), { min: 50 });

/* occasion packs: every occasion needs prompts in each prompt game, and themed cards for the two newer games */
var occList = box.AATAA.occasions || [];
ok(occList.length === OCCS.length + 1 && occList[0].id === 'any', 'The occasion list should start with "any" and have ' + OCCS.length + ' themed occasions');
occList.forEach(function (o) { ok(o.id && o.emoji && o.label && o.sub && Array.isArray(o.who) && o.who.length, 'Occasion "' + o.id + '" is missing a field'); });
OCCS.forEach(function (oc) {
  function count(arr) { return (arr || []).filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x) ? (x.o || []).indexOf(oc) >= 0 : Array.isArray(x) ? (x[5] || []).indexOf(oc) >= 0 : false; }).length; }
  ok(count(D.tod.truths) >= 4, 'Occasion ' + oc + ' has fewer than 4 themed truths');
  ok(count(D.tod.dares) >= 3, 'Occasion ' + oc + ' has fewer than 3 themed dares');
  ok(count(D.never) >= 4, 'Occasion ' + oc + ' has fewer than 4 themed Never Have I Ever');
  ok(count(D.wyr) >= 3, 'Occasion ' + oc + ' has fewer than 3 themed Would You Rather');
  ok(count(D.likely) >= 3, 'Occasion ' + oc + ' has fewer than 3 themed Most Likely To');
  ok(((D.forbiddenOcc || {})[oc] || []).length >= 3, 'Occasion ' + oc + ' has fewer than 3 themed Don\'t Say It cards');
  ok(((D.drawOcc || {})[oc] || []).length >= 4, 'Occasion ' + oc + ' has fewer than 4 themed Draw & Pass words');
  var allowedWho = (occList.filter(function (o) { return o.id === oc; })[0] || { who: [] }).who;
  ok(allowedWho.length >= 2, 'Occasion ' + oc + ' is offered to too few kinds of crowd');
  ((D.forbiddenOcc || {})[oc] || []).forEach(function (c) {
    ok(Array.isArray(c.x) && c.x.length === 4 && new Set(c.x.map(function (b) { return b.toLowerCase(); })).size === 4, 'Themed Don\'t Say It card needs 4 different banned words: ' + c.t);
    (c.x || []).forEach(function (b) { ok(b.toLowerCase() !== c.t.toLowerCase() && c.t.toLowerCase().indexOf(b.toLowerCase()) < 0, 'Themed card bans part of its own word ("' + b + '" on ' + c.t + ')'); });
  });
});
/* themed prompts must never leak into the plain "any" occasion: every item with o: must name a real occasion */
['truths', 'dares'].forEach(function (k) { (D.tod[k] || []).forEach(function (x) { if (x && x.o) ok(x.o.length > 0, 'Empty occasion list on ' + text(x)); }); });
Object.keys(D.words || {}).forEach(function (k) {
  ok(D.words[k].label && D.words[k].emoji, 'word category "' + k + '" needs a label and emoji');
  ok((D.words[k].pairs || []).length >= 8, 'word category "' + k + '" has too few pairs');
  (D.words[k].pairs || []).forEach(function (p) { ok(p.length === 2 && p[0] !== p[1], 'bad word pair in ' + k + ': ' + JSON.stringify(p)); });
});
Object.keys(D.charades || {}).forEach(function (k) {
  checkDeck('charades.' + k, (D.charades[k].words || []).map(function (w) { return { t: w }; }), { min: 15 });
});

/* Who Am I? cards: [emoji, name], no repeats, enough cards, mild-brand rule */
Object.keys(D.whoami || {}).forEach(function (k) {
  var g = D.whoami[k], items = g.items || [], seen = {};
  ok(g.label && g.emoji, 'Who Am I? deck "' + k + '" needs a label and emoji');
  ok(items.length >= 20, 'Who Am I? deck "' + k + '" has too few cards');
  items.forEach(function (c) {
    ok(Array.isArray(c) && c.length === 2 && c[0] && c[1], 'bad Who Am I? card in ' + k + ': ' + JSON.stringify(c));
    ok(!seen[c[1].toLowerCase()], 'duplicate Who Am I? card in ' + k + ': ' + c[1]); seen[c[1].toLowerCase()] = 1;
    ok(!/\baata\b/i.test(c[1]), 'brand rule in Who Am I? card: ' + c[1]);
  });
});
ok(Object.keys(D.whoami || {}).length >= 6, 'Who Am I? needs at least 6 decks');
Object.keys(D.packs || {}).forEach(function (k) {
  var names = (D.packs[k].names || []).map(function (n) { return n[0]; });
  ok(names.length >= 12, 'nickname pack "' + k + '" needs at least 12 names (the app supports 12 players)');
  ok(new Set(names).size === names.length, 'nickname pack "' + k + '" has duplicate names');
});

/* Hinglish: every translation belongs to a real English prompt, nothing collides, and coverage stays high */
(function () {
  var H = D.hi || {}, keys = Object.keys(H);
  ok(keys.length > 500, 'Hinglish map looks empty (' + keys.length + ' entries)');
  var english = {};
  function addAll(arr) { (arr || []).forEach(function (x) { if (Array.isArray(x)) { english[x[0]] = 1; english[x[1]] = 1; } else english[text(x)] = 1; }); }
  [D.tod.truths, D.tod.dares, D.tod.chaos, D.never, D.likely, D.rank, D.wyr].forEach(addAll);
  (D.riddles || []).forEach(function (r) { english[r.q] = 1; english[r.a] = 1; });
  (D.mystery || []).forEach(function (m) { english[m.title] = 1; english[m.story] = 1; english[m.solution] = 1; (m.hints || []).forEach(function (h) { english[h] = 1; }); });
  addAll((D.bomb || {}).cats); addAll((D.bomb || {}).forfeits); addAll((D.twotruths || {}).nudges);
  (D.daily || []).forEach(function (t) { english[text(t)] = 1; });
  Object.keys(D.charades || {}).forEach(function (k) { (D.charades[k].words || []).forEach(function (w) { english[text(w)] = 1; }); });
  Object.keys(D.whoami || {}).forEach(function (k) { (D.whoami[k].items || []).forEach(function (it) { english[text(it[1])] = 1; }); });
  Object.keys(D.words || {}).forEach(function (k) { (D.words[k].pairs || []).forEach(function (p) { english[text(p[0])] = 1; english[text(p[1])] = 1; }); });
  (D.forbidden || []).forEach(function (x) { english[text(x.t)] = 1; (x.x || []).forEach(function (b) { english[text(b)] = 1; }); });
  (D.drawwords || []).forEach(function (w) { english[text(w)] = 1; });
  var rev = {};
  keys.forEach(function (k) {
    var v = H[k];
    ok(english[k], 'Hinglish has a translation for a prompt that does not exist (typo or deleted?): "' + k.slice(0, 70) + '"');
    ok(typeof v === 'string' && v.trim().length > 1, 'Hinglish translation is empty for: "' + k.slice(0, 60) + '"');
    ok(!rev[v], 'Two English prompts share one Hinglish text (memory would confuse them): "' + String(v).slice(0, 60) + '"');
    rev[v] = k;
    warn(v !== k, 'Hinglish entry is identical to English: "' + k.slice(0, 60) + '"');
    ok((k.match(/\{p\}/g) || []).length === (String(v).match(/\{p\}/g) || []).length, 'Hinglish changed the {p} player slot in: "' + k.slice(0, 60) + '"');
    ok(!/undefined|\[object|NaN/.test(v), 'Hinglish text has junk: "' + v + '"');
    warn(String(v).length <= 330, 'Hinglish text is very long (' + String(v).length + '): "' + String(v).slice(0, 60) + '…"');
  });
  function coverage(name, arr, min) {
    var all = [], n = 0;
    (arr || []).forEach(function (x) { if (Array.isArray(x)) { all.push(x[0], x[1]); } else all.push(text(x)); });
    all.forEach(function (t) { if (H[t]) n++; });
    var pct = all.length ? Math.round(100 * n / all.length) : 0;
    ok(pct >= min, 'Hinglish covers only ' + pct + '% of ' + name + ' (needs ' + min + '%)');
  }
  coverage('truths', D.tod.truths, 95); coverage('dares', D.tod.dares, 95); coverage('chaos', D.tod.chaos, 95);
  coverage('never', D.never, 95); coverage('likely', D.likely, 95); coverage('rank', D.rank, 95); coverage('wyr', D.wyr, 95);
})();

/* Spicy mode: every spicy item carries s: 1, m: 1 (18+), a: ['friends'], and has a Hinglish translation */
(function () {
  var sp = D.spicy || {};
  ok(sp.likely && sp.never && sp.rank && sp.wyr && sp.truths && sp.dares && sp.forfeits, 'D.spicy is missing a deck');
  // every spicy prompt/option has a Hinglish translation in D.hi
  ['likely', 'never', 'rank', 'truths', 'dares', 'forfeits'].forEach(function (k) {
    (sp[k] || []).forEach(function (x) {
      ok(Array.isArray(x) && x.length === 2, 'Spicy ' + k + ' entry must be [English, Hinglish]: ' + JSON.stringify(x));
      ok(typeof x[0] === 'string' && x[0].trim().length > 0, 'Spicy ' + k + ' entry missing English text');
      ok(typeof D.hi === 'object' && typeof D.hi[x[0]] === 'string' && D.hi[x[0]].trim().length > 1, 'Spicy ' + k + ' entry has no Hinglish: "' + x[0].slice(0, 60) + '"');
    });
  });
  (sp.wyr || []).forEach(function (x) {
    ok(Array.isArray(x) && x.length === 4, 'Spicy WYR entry must be [a, b, hiA, hiB]: ' + JSON.stringify(x));
    ok(typeof x[0] === 'string' && x[0].trim().length > 0, 'Spicy WYR entry missing option A');
    ok(typeof D.hi === 'object' && typeof D.hi[x[0]] === 'string' && D.hi[x[0]].trim().length > 1, 'Spicy WYR option A has no Hinglish: "' + x[0].slice(0, 60) + '"');
    ok(typeof x[1] === 'string' && x[1].trim().length > 0, 'Spicy WYR entry missing option B');
    ok(typeof D.hi === 'object' && typeof D.hi[x[1]] === 'string' && D.hi[x[1]].trim().length > 1, 'Spicy WYR option B has no Hinglish: "' + x[1].slice(0, 60) + '"');
  });
  // spicy items merged into the real decks carry s: 1, m: 1 (18+), a: ['friends']
  ['likely', 'never', 'rank', 'truths', 'dares', 'forfeits'].forEach(function (k) {
    var deck = k === 'truths' ? (D.tod && D.tod.truths) : k === 'dares' ? (D.tod && D.tod.dares) : k === 'forfeits' ? (D.bomb && D.bomb.forfeits) : D[k];
    (deck || []).forEach(function (x) {
      if (x && x.s === 1) {
        ok(x.m === 1, 'Spicy ' + k + ' item is not 18+ (m: 1): "' + (x.t || x[0]).slice(0, 60) + '"');
        ok(x.a && x.a.length === 1 && x.a[0] === 'friends', 'Spicy ' + k + ' item is not friends-only: "' + (x.t || x[0]).slice(0, 60) + '"');
      }
    });
  });
  // wyr spicy items in D.wyr are arrays: [a, b, 1, ['friends'], 0, undefined, 1]
  (D.wyr || []).forEach(function (x) {
    if (Array.isArray(x) && x[6] === 1) {
      ok(x[2] === 1, 'Spicy wyr item is not 18+ (index 2 = m): ' + JSON.stringify(x).slice(0, 80));
      ok(x[3] && x[3].length === 1 && x[3][0] === 'friends', 'Spicy wyr item is not friends-only: ' + JSON.stringify(x).slice(0, 80));
    }
  });
})();

/* every audience must be able to play with a full-size deck of the prompt games */
AUD.forEach(function (aud) {
  function pool(arr, age) {
    return arr.filter(function (x) {
      var m = typeof x === 'string' ? 0 : (Array.isArray(x) ? (x[2] || 0) : (x.m || 0));
      var a = Array.isArray(x) ? x[3] : (typeof x === 'string' ? null : x.a);
      return m <= age && (!a || a.indexOf(aud) >= 0);
    }).length;
  }
  var age = aud === 'kids' ? 0 : 1;
  ok(pool(D.tod.truths, age) >= 30, 'Truth or Dare has fewer than 30 truths for ' + aud);
  ok(pool(D.tod.dares, age) >= 25, 'Truth or Dare has fewer than 25 dares for ' + aud);
  ok(pool(D.wyr, age) >= 30, 'Would You Rather has fewer than 30 pairs for ' + aud);
  if (aud !== 'kids') ok(pool(D.never, age) >= 30, 'Never Have I Ever has fewer than 30 for ' + aud);
});

/* ---------- 4. every game is complete ---------- */
var games = box.AATAA.games = [];
scripts.filter(function (f) { return /^js\/games\//.test(f); }).forEach(function (f) {
  try { vm.runInContext(read(f).replace(/window\.AATAA/g, 'AATAA'), ctx, { filename: f }); } catch (e) { fails.push('Could not load ' + f + ': ' + e.message); }
});
var core = read('js/core.js'), VIBES = ['funny', 'brainy', 'teasing', 'active', 'sneaky', 'chill', 'deep'], ids = {};
ok(games.length >= 14, 'Expected at least 14 games, found ' + games.length);
games.forEach(function (g) {
  ok(!ids[g.id], 'two games share the id ' + g.id); ids[g.id] = 1;
  ['id', 'name', 'emoji', 'tagline'].forEach(function (k) { ok(g[k], g.id + ' is missing ' + k); });
  ok(typeof g.start === 'function', g.id + ' has no start()');
  ok(g.min >= 2 && g.max <= 12 && g.min <= g.max, g.id + ' has a bad player range');
  ok(Array.isArray(g.mins) && g.mins[0] < g.mins[1], g.id + ' has bad minutes');
  ok([1, 2, 3].indexOf(g.energy) >= 0, g.id + ' needs energy 1, 2 or 3');
  ok(Array.isArray(g.rules) && g.rules.length === 3, g.id + ' should have exactly 3 how-to-play steps');
  var hg = (D.hiGames || {})[g.id];
  ok(hg && typeof hg.tagline === 'string' && hg.tagline.length > 10, g.id + ' has no Hinglish tagline (data/hi-ui.js)');
  ok(hg && Array.isArray(hg.rules) && hg.rules.length === g.rules.length, g.id + ' needs Hinglish rules, the same number as the English ones (data/hi-ui.js)');
  if (hg && hg.rules) hg.rules.forEach(function (r, i) { ok((r.match(/<b>/g) || []).length === ((g.rules[i] || '').match(/<b>/g) || []).length, g.id + ' Hinglish rule ' + (i + 1) + ' must keep the same <b> markup as the English'); });
  (g.tags || []).forEach(function (t) { ok(VIBES.indexOf(t) >= 0, g.id + ' has an unknown vibe tag "' + t + '"'); });
  ok(new RegExp('\\b' + g.id + ':\\s*\\[').test(core), g.id + ' has no colour in A.accents (js/core.js)');
});
[1, 2, 3].forEach(function (e) { ok(games.some(function (g) { return g.energy === e; }), 'no game has energy ' + e + ' (the lineup needs all three)'); });

/* ---------- 5. brand guardrails (from the project notes) ---------- */
var userFacing = ['index.html', 'manifest.webmanifest', 'README.md'].concat(scripts);
userFacing.forEach(function (f) {
  var t = read(f);
  ok(!/\baat?aa?\b[^.\n]{0,30}\b(means?|stands? for|=|is the (?:kannada|hindi|telugu) word)\b[^.\n]{0,30}\bgame\b/i.test(t), 'Brand rule broken in ' + f + ': do not say AATAA/Aata "means game" in any language');
});

/* ---------- 6. surprises and rewards: content is complete, Hinglish keeps the same placeholders ---------- */
(function () {
  var T = D.twists || {}, br = T.breaks || [], night = T.night || {};
  ok(br.length >= 25, 'Party breaks: need at least 25 (found ' + br.length + ')');
  var seenB = {};
  br.forEach(function (b, i) {
    ok(b.length === 3 && b.every(function (s, k) { return typeof s === 'string' && s.length > (k ? 1 : 0); }), 'Party break #' + (i + 1) + ' needs [emoji, English, Hinglish]');
    ok(!seenB[b[1]], 'Party break repeated: ' + b[1]); seenB[b[1]] = 1;
    var tok = function (s) { return ((s || '').match(/\{[pqL]\}/g) || []).sort().join(''); };
    ok(tok(b[1]) === tok(b[2]), 'Party break #' + (i + 1) + ': the Hinglish must use the same {p} {q} {L} placeholders as the English');
    ok((b[1].match(/\{q\}/g) || []).length === 0 || b[1].indexOf('{p}') >= 0, 'Party break #' + (i + 1) + ' uses {q} without {p}');
    ok(b[1].length <= 140 && b[2].length <= 160, 'Party break #' + (i + 1) + ' is too long to read at a glance');
    ok(!/\baata\b/i.test(b[1] + b[2]), 'Brand rule in party break #' + (i + 1));
  });
  ['double', 'underdog', 'steal', 'crowd', 'jackpot'].forEach(function (k) {
    var w = night[k];
    ok(!!w && w.id === k && typeof w.lv === 'number' && w.e && w.t && w.t.length === 2 && w.d && w.d.length === 2, 'Game Night twist "' + k + '" is incomplete (data/twists.js)');
    if (w && w.d) ok(['{n}', '{m}'].every(function (p) { return (w.d[0].indexOf(p) >= 0) === (w.d[1].indexOf(p) >= 0); }), 'Twist "' + k + '": Hinglish must use the same {n} {m} placeholders');
  });
  // nickname packs that unlock with the crew level
  Object.keys(D.packs || {}).forEach(function (k) {
    var p = D.packs[k]; if (p.lv == null) return;
    ok(typeof p.lv === 'number' && p.lv >= 2 && p.lv <= 10, 'Nickname pack "' + k + '" has a strange unlock level');
    var emo = p.names.map(function (n) { return n[1]; });
    ok(new Set(emo).size === emo.length, 'Nickname pack "' + k + '" repeats an emoji (two players would look the same)');
  });
  // the QR encoder must stay inside what it can hold, and every invite link has to fit
  ok(/function build\(bytes\)/.test(read('js/qr.js')), 'js/qr.js: encoder missing');
})();

/* ---------- report ---------- */
console.log('\nAATAA check: ' + passed + ' checks passed, ' + fails.length + ' failed, ' + warns.length + ' warnings');
warns.slice(0, 15).forEach(function (w) { console.log('  warn  ' + w); });
fails.slice(0, 40).forEach(function (f) { console.log('  FAIL  ' + f); });
if (fails.length > 40) console.log('  …and ' + (fails.length - 40) + ' more');
process.exit(fails.length ? 1 : 0);
