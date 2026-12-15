/* Picks 3 games as a "ladder": warm-up -> main event -> wildcard. Pure scoring, no AI. */
(function () {
  'use strict';
  var A = window.AATAA;

  var VIBE_LABEL = { funny: 'Funny', brainy: 'Brainy', teasing: 'Teasing', active: 'Active', sneaky: 'Sneaky', chill: 'Chill' };
  A.vibeLabel = function (t) { return VIBE_LABEL[t] || t; };

  A.fits = function (g) {
    var n = A.S.players.length;
    return n >= g.min && n <= g.max;
  };

  function score(g) {
    var vibes = A.S.vibes.length ? A.S.vibes : null;
    var match = vibes ? g.tags.filter(function (t) { return vibes.indexOf(t) >= 0; }).length * 3 : 1.5;
    var s = match + Math.random() * 2 + (A.isFav(g.id) ? 2 : 0);
    // Never Have I Ever's prompts are everyday, school-level confessions; adults found them childish as an opener
    if (g.id === 'never' && A.ageRank() >= 1) s -= 4;
    return s;
  }

  function whyFor(g) {
    var vibes = A.S.vibes.length ? A.S.vibes : null;
    var hit = vibes ? g.tags.filter(function (t) { return vibes.indexOf(t) >= 0; }).map(A.vibeLabel) : [];
    return hit.length ? 'Matches your ' + hit.join(' + ').toLowerCase() + ' mood' : 'A crowd-pleaser for ' + A.S.players.length + ' people';
  }

  // replace one lineup card with a different game that fits the crowd; returns false if nothing else fits
  A.swap = function (i) {
    var cur = A.picks && A.picks[i]; if (!cur) return false;
    var inUse = {}; A.picks.forEach(function (x) { inUse[x.g.id] = 1; });
    var pool = A.games.filter(function (g) { return A.fits(g) && !inUse[g.id]; });
    var timed = pool.filter(function (g) { return g.mins[0] <= A.S.time; });
    if (timed.length) pool = timed;
    if (!pool.length) return false;
    var best = pool.map(function (g) {
      return { g: g, s: score(g) + (g.energy === cur.g.energy ? 3 : 0) + (A.seen.indexOf(g.id) < 0 ? 2 : 0) };
    }).sort(function (a, b) { return b.s - a.s; })[0].g;
    A.picks[i] = { g: best, role: cur.role, why: whyFor(best) };
    if (A.seen.indexOf(best.id) < 0) A.seen.push(best.id);
    return true;
  };

  A.recommend = function () {
    var S = A.S, vibes = S.vibes.length ? S.vibes : null;
    var pool = A.games.filter(function (g) { return A.fits(g) && g.mins[0] <= S.time; });
    if (!pool.length) pool = A.games.filter(A.fits);

    var scored = pool.map(function (g) { return { g: g, s: score(g) }; });

    var roles = [
      { label: 'Warm-up', e: 1, note: 'Easy start — no one has to be brave yet.' },
      { label: 'Main event', e: 2, note: 'Once the room is warm, this is the one.' },
      { label: 'Wildcard', e: 3, note: 'Loud, silly, unpredictable. Save it for last.' }
    ];
    var out = [], used = {};

    roles.forEach(function (r) {
      var tier = scored.filter(function (x) { return x.g.energy === r.e && !used[x.g.id]; });
      if (!tier.length) return;
      var fresh = tier.filter(function (x) { return A.seen.indexOf(x.g.id) < 0; });
      if (!fresh.length) {               // we've shown them all: start cycling again
        A.seen = A.seen.filter(function (id) { return !tier.some(function (x) { return x.g.id === id; }); });
        fresh = tier;
      }
      fresh.sort(function (a, b) { return b.s - a.s; });
      used[fresh[0].g.id] = true;
      out.push({ g: fresh[0].g, role: r });
    });

    // small groups may miss a tier: top up with the best leftovers
    scored.sort(function (a, b) { return b.s - a.s; });
    scored.forEach(function (x) {
      if (out.length < 3 && !used[x.g.id]) { used[x.g.id] = true; out.push({ g: x.g, role: { label: 'Bonus pick', e: 0, note: '' } }); }
    });

    out.forEach(function (o) { o.why = whyFor(o.g); });
    return out;
  };
})();
