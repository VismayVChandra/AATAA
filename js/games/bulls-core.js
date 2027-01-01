/* Bulls & Cows Arena — pure rules shared by the browser client and the Node
   unit tests. The authoritative copy of scoring/ranking lives in Postgres
   (migration 006, SECURITY DEFINER RPCs); this mirror is used for instant
   input validation and tests only. The server never trusts client scores. */
(function (root) {
  'use strict';

  var DIFF = {
    easy:   { key: 'easy',   len: 4, max: 10, seconds: 420, label: 'Easy' },
    medium: { key: 'medium', len: 5, max: 10, seconds: 600, label: 'Medium' },
    hard:   { key: 'hard',   len: 6, max: 12, seconds: 900, label: 'Hard' }
  };

  function diffFor(key) { return DIFF[key] || DIFF.medium; }

  // keep letters only, lowercase, capped to the difficulty length
  function sanitizeGuess(raw, len) {
    return String(raw == null ? '' : raw).toLowerCase().replace(/[^a-z]/g, '').slice(0, len || 6);
  }

  // the game starts with isograms: words with no repeated letters
  function validWord(w, len) {
    w = String(w == null ? '' : w).toLowerCase();
    if (len && w.length !== len) return false;
    if (!/^[a-z]+$/.test(w)) return false;
    var seen = {};
    for (var i = 0; i < w.length; i++) {
      if (seen[w[i]]) return false;
      seen[w[i]] = 1;
    }
    return true;
  }

  // BULL = right letter, right place. COW = right letter, wrong place.
  // Words have no repeated letters, so a simple positional scan is exact.
  function scoreGuess(secret, guess) {
    secret = String(secret || '').toLowerCase();
    guess = String(guess || '').toLowerCase();
    var bulls = 0, cows = 0;
    for (var i = 0; i < guess.length; i++) {
      if (guess[i] === secret[i]) bulls++;
      else if (secret.indexOf(guess[i]) >= 0) cows++;
    }
    return { bulls: bulls, cows: cows };
  }

  /* Spec tie-breaks, in order:
     1. first correct solver (earliest finish) wins;
     if nobody solves:
     2. highest bulls in a single best guess;
     3. fewest guesses used;
     4. highest cumulative bulls across all guesses;
     5. otherwise a draw (the caller marks the top tie as draw). */
  function rankPlayers(players) {
    return (players || []).slice().sort(function (a, b) {
      if (a.solved && b.solved) return (a.finishMs || 0) - (b.finishMs || 0);
      if (a.solved) return -1;
      if (b.solved) return 1;
      if ((b.bestBulls || 0) !== (a.bestBulls || 0)) return (b.bestBulls || 0) - (a.bestBulls || 0);
      if ((a.guesses || 0) !== (b.guesses || 0)) return (a.guesses || 0) - (b.guesses || 0);
      return (b.totalBulls || 0) - (a.totalBulls || 0);
    });
  }

  // after sorting, is the top spot an unbreakable tie?
  function topIsDraw(ranked) {
    if (!ranked || ranked.length < 2) return false;
    var a = ranked[0], b = ranked[1];
    if (a.solved || b.solved) return false;           // a solver has a strict finish time
    return (a.bestBulls || 0) === (b.bestBulls || 0) &&
           (a.guesses || 0) === (b.guesses || 0) &&
           (a.totalBulls || 0) === (b.totalBulls || 0);
  }

  function roomCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }

  // Small offline dictionary for the single-phone pass-and-play mode.
  // Every word is an isogram (no repeated letters) and matches its length.
  var LOCAL_WORDS = {
    4: ['boat', 'fish', 'bird', 'lion', 'bear', 'wolf', 'duck', 'frog', 'cake', 'lime',
        'gold', 'pink', 'blue', 'gray', 'king', 'jump', 'quiz', 'mint', 'clay', 'drum',
        'flag', 'snow', 'star', 'goat', 'hand'],
    5: ['crane', 'storm', 'light', 'plant', 'brick', 'cloud', 'dream', 'fruit', 'ghost', 'heart',
        'juice', 'knife', 'lemon', 'music', 'night', 'ocean', 'pearl', 'quick', 'tiger', 'zebra',
        'world', 'youth', 'amber', 'blaze', 'charm', 'dwarf', 'flame', 'grape', 'honey', 'ivory'],
    6: ['orange', 'planet', 'silver', 'monkey', 'garden', 'castle', 'dragon', 'flower', 'guitar',
        'island', 'jungle', 'market', 'number', 'pencil', 'quartz', 'rocket', 'winter', 'zephyr',
        'bridge', 'candle', 'donkey', 'falcon', 'goblin', 'hunter', 'jacket', 'lizard', 'meadow',
        'pirate', 'wizard']
  };

  function pickLocalWord(len) {
    var list = (LOCAL_WORDS[len] || LOCAL_WORDS[5]).filter(function (w) { return validWord(w, len); });
    return list[Math.floor(Math.random() * list.length)] || 'crane';
  }

  var api = {
    DIFF: DIFF, diffFor: diffFor, LOCAL_WORDS: LOCAL_WORDS,
    sanitizeGuess: sanitizeGuess, validWord: validWord, pickLocalWord: pickLocalWord,
    scoreGuess: scoreGuess, rankPlayers: rankPlayers, topIsDraw: topIsDraw,
    roomCode: roomCode
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.BullsCore = api; if (root.AATAA) root.AATAA.BullsCore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
