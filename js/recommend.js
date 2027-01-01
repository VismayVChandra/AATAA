/* Picks 3 games as a "ladder": warm-up -> main event -> wildcard. Pure scoring, no AI. */
(function () {
  'use strict';
  var A = window.AATAA;

  var VIBE_LABEL = { funny: 'Funny', brainy: 'Brainy', teasing: 'Teasing', active: 'Active', sneaky: 'Sneaky', chill: 'Chill', deep: 'Deep talk' };

  /* The crowd decides the games. BLOCK = never suggested. BONUS = nudges up or down (higher wins).
     Games that lean on knowing each other (Most Likely To, Rank Your Friends) fade for strangers and colleagues. */
  var BLOCK = { kids: ['never', 'rank', 'mystery'], strangers: ['rank'] };
  var BONUS = {
    friends: {},
    family: { whoami: 3, charades: 3, riddles: 2, wyr: 2, bomb: 2, reaction: 1, rank: -2, never: -3, drawpass: 3, forbidden: 2 },
    strangers: { whoami: 2, twotruths: 4, wyr: 2, riddles: 2, imposter: 2, charades: 2, mystery: 1, likely: -5, tod: -1, forbidden: 3, drawpass: 3 },
    colleagues: { whoami: 2, twotruths: 3, riddles: 2, imposter: 2, wyr: 2, charades: 2, bomb: 1, likely: -3, rank: -4, tod: -1, never: -2, forbidden: 3, drawpass: 3 },
    kids: { whoami: 3, riddles: 3, charades: 3, reaction: 3, bomb: 2, wyr: 2, imposter: 1, likely: -2, drawpass: 4, forbidden: 2 }
  };
  /* The occasion nudges games too: a road trip has no table for a duel, a team outing wants work-safe icebreakers. */
  var OCC_BONUS = {
    any: {},
    hostel: { whoami: 2, tod: 3, never: 3, imposter: 3, likely: 2, bomb: 2, twotruths: 2, rank: 1, reaction: -2 },
    roadtrip: { whoami: -4, riddles: 3, wyr: 3, forbidden: 3, mystery: 3, likely: 2, twotruths: 2, never: 1, reaction: -8, charades: -5, drawpass: -2 },
    team: { whoami: 2, forbidden: 3, drawpass: 3, twotruths: 3, riddles: 2, wyr: 2, charades: 2, imposter: 2, tod: -2, never: -3, rank: -3 },
    wedding: { whoami: 3, charades: 4, forbidden: 3, wyr: 2, twotruths: 2, riddles: 2, bomb: 2, drawpass: 1, tod: -1, never: -2 },
    festival: { whoami: 2, charades: 3, riddles: 3, forbidden: 2, drawpass: 2, wyr: 2, bomb: 1, likely: 1 },
    party: { whoami: 3, charades: 3, bomb: 3, tod: 3, reaction: 2, likely: 2, forbidden: 2, never: 1, riddles: -2, mystery: -3 }
  };
  function allowed(g) { return (BLOCK[A.aud()] || []).indexOf(g.id) < 0; }
  A.vibeLabel = function (t) { return VIBE_LABEL[t] || t; };

  A.fits = function (g) {
    var n = A.S.players.length;
    return n >= g.min && n <= g.max && allowed(g);
  };

  function score(g) {
    var vibes = A.S.vibes.length ? A.S.vibes : null;
    var match = vibes ? g.tags.filter(function (t) { return vibes.indexOf(t) >= 0; }).length * 3 : 1.5;
    var s = match + Math.random() * 2 + (A.isFav(g.id) ? 2 : 0) + ((BONUS[A.aud()] || {})[g.id] || 0) + ((OCC_BONUS[A.occ()] || {})[g.id] || 0);
    // Never Have I Ever's base prompts are everyday, school-level confessions; adults found them childish as an opener.
    // (The grown-up "Deep talk" set fixes that, so it is only held back when that vibe is off.)
    if (g.id === 'never' && A.ageRank() >= 1 && !A.depthOn()) s -= 4;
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
    var pool = A.games.filter(function (g) { return A.fits(g) && allowed(g) && !inUse[g.id]; });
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
    var base = A.games.filter(function (g) { return allowed(g) && !g.online; });
    var pool = base.filter(function (g) { return A.fits(g) && g.mins[0] <= S.time; });
    if (!pool.length) pool = base.filter(A.fits);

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

  // return more games beyond the 3-ladder, for "See more games" flow
  A.moreGames = function () {
    var S = A.S, vibes = S.vibes.length ? S.vibes : null;
    var base = A.games.filter(function (g) { return allowed(g) && !g.online; });
    var pool = base.filter(function (g) { return A.fits(g) && g.mins[0] <= S.time; });
    if (!pool.length) pool = base.filter(A.fits);

    var scored = pool.map(function (g) { return { g: g, s: score(g) }; });
    scored.sort(function (a, b) { return b.s - a.s; });

    var out = [];
    var used = {};
    // skip games already in the current picks
    if (A.picks) A.picks.forEach(function (x) { used[x.g.id] = 1; });

    scored.forEach(function (x) {
      if (out.length >= 8) return;       // show max 8 extra
      if (used[x.g.id]) return;
      used[x.g.id] = true;
      out.push({ g: x.g, role: { label: 'More games', e: 0, note: whyFor(x.g) } });
    });
    return out;
  };
})();
