/* Unit tests for the Bulls & Cows pure rules. Run: node tests/bulls.test.js
   The authoritative server logic is the matching PL/pgSQL in
   supabase/migrations/006_bulls_cows_arena.sql; these guard the shared mirror. */
'use strict';
const assert = require('assert');
const B = require('../js/games/bulls-core.js');

let n = 0;
function test(name, fn) { fn(); n++; console.log('  ✓ ' + name); }

test('scoreGuess matches the spec examples', () => {
  assert.deepStrictEqual(B.scoreGuess('five', 'calf'), { bulls: 0, cows: 1 });
  assert.deepStrictEqual(B.scoreGuess('five', 'fine'), { bulls: 3, cows: 0 });
});

test('full match is all bulls, no cows', () => {
  assert.deepStrictEqual(B.scoreGuess('crane', 'crane'), { bulls: 5, cows: 0 });
});

test('all letters right but wrong positions are cows', () => {
  // crane -> nacer is a permutation with no fixed positions? n a c e r vs c r a n e:
  // positions: n!=c, a!=r, c!=a, e!=n, r!=e => 0 bulls, 5 cows
  assert.deepStrictEqual(B.scoreGuess('crane', 'nacer'), { bulls: 0, cows: 5 });
});

test('mixed bull and cow counts never double-count a letter', () => {
  const r = B.scoreGuess('storm', 'motrs');
  // m,o,t,r,s all present once; exact-position matches counted as bulls only
  assert.strictEqual(r.bulls + r.cows, 5);
});

test('validWord enforces length, letters and no repeats', () => {
  assert.strictEqual(B.validWord('crane', 5), true);
  assert.strictEqual(B.validWord('crane', 4), false);
  assert.strictEqual(B.validWord('crane', 6), false);
  assert.strictEqual(B.validWord('crane1', 6), false);
  assert.strictEqual(B.validWord('cranes', 6), true);  // c r a n e s are all distinct
  assert.strictEqual(B.validWord('canner', 6), false); // repeated n
});

test('sanitizeGuess strips junk and lowercases', () => {
  assert.strictEqual(B.sanitizeGuess(' Cr!AnE ', 5), 'crane');
  assert.strictEqual(B.sanitizeGuess('abcdef', 4), 'abcd');
});

test('rankPlayers puts the fastest solver first', () => {
  const players = [
    { id: 'a', solved: true, finishMs: 40000, guesses: 4, bestBulls: 5, totalBulls: 12 },
    { id: 'b', solved: true, finishMs: 25000, guesses: 3, bestBulls: 5, totalBulls: 10 }
  ];
  const ranked = B.rankPlayers(players);
  assert.strictEqual(ranked[0].id, 'b');
});

test('no solver: best bulls, then fewer guesses, then cumulative bulls', () => {
  const players = [
    { id: 'a', solved: false, guesses: 8, bestBulls: 3, totalBulls: 14 },
    { id: 'b', solved: false, guesses: 6, bestBulls: 3, totalBulls: 9 },
    { id: 'c', solved: false, guesses: 5, bestBulls: 4, totalBulls: 11 }
  ];
  const ranked = B.rankPlayers(players);
  assert.deepStrictEqual(ranked.map(p => p.id), ['c', 'b', 'a']);
});

test('identical unsolved stats are a draw at the top', () => {
  const players = [
    { id: 'a', solved: false, guesses: 5, bestBulls: 3, totalBulls: 10 },
    { id: 'b', solved: false, guesses: 5, bestBulls: 3, totalBulls: 10 }
  ];
  const ranked = B.rankPlayers(players);
  assert.strictEqual(B.topIsDraw(ranked), true);
});

test('a solver beats an unsolved player regardless of stats', () => {
  const players = [
    { id: 'a', solved: false, guesses: 1, bestBulls: 4, totalBulls: 20 },
    { id: 'b', solved: true, finishMs: 99000, guesses: 10, bestBulls: 5, totalBulls: 30 }
  ];
  assert.strictEqual(B.rankPlayers(players)[0].id, 'b');
});

test('suggested room codes are 4 chars from the unambiguous alphabet', () => {
  for (let i = 0; i < 50; i++) {
    const c = B.roomCode();
    assert.match(c, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/);
  }
});

console.log('\nBulls & Cows core: ' + n + ' tests passed\n');
