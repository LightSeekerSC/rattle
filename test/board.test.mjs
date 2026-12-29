import test from 'node:test'; import assert from 'node:assert/strict';
import { deal, neighbours, paths, points, roll, seeded, solve } from '../app/board.js'; import { words } from './helpers.mjs';

/** A second, unrelated way to find every word: walk every path that is still the start of a word. */
function walk(board, min) {
  const starts = new Set(), out = new Map(), near = neighbours(Math.sqrt(board.length));
  for (const w of words.list) for (let i = 1; i <= w.length; i++) starts.add(w.slice(0, i));
  const go = (i, text, used) => {
    text += board[i]; if (!starts.has(text)) return;
    used = [...used, i]; if (text.length >= min && words.has(text)) (out.get(text) ?? out.set(text, new Set()).get(text)).add(used.join());
    for (const j of near[i]) if (!used.includes(j)) go(j, text, used);
  };
  board.forEach((_, i) => go(i, '', [])); return out;
}
test('the solver finds exactly the words a full walk finds, and every tile they can use', () => {
  const random = seeded('check');
  for (const size of [4, 4, 5, 6]) {
    const board = roll(size, random), a = solve(board, words, 3), b = walk(board, 3);
    assert.deepEqual(a.map((w) => w.word).sort(), [...b.keys()].sort());
    for (const w of a) {
      const all = [...b.get(w.word)].map((p) => p.split(',').map(Number));
      assert.deepEqual([...w.cells].sort(), [...new Set(all.flat())].sort()); assert.deepEqual([...w.starts].sort(), [...new Set(all.map((p) => p[0]))].sort());
    }
  }
});
test('corners touch 3 tiles, edges 5, the middle 8', () => assert.deepEqual([0, 1, 5].map((i) => neighbours(4)[i].length), [3, 5, 8]));
test('Qu is one tile and two letters', () => {
  const board = ['qu', 'i', 'z', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x'];
  assert.deepEqual(paths(board, 'quiz'), [[0, 1, 2]]); assert.equal(points('quiz'), 2);
});
test('a tile is used once per word', () => assert.deepEqual(paths(['t', 'o', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x'], 'toot'), []));
test('points match Boggle Party: one for three letters, one more per letter', () => assert.deepEqual(['cat', 'cats', 'house', 'planet'].map(points), [1, 2, 3, 4]));
test('the same day gives the same board, and other days differ', () => {
  const d = (s) => deal(4, 3, words, seeded(s)).board.join(); assert.equal(d('rattle 2027-01-05'), d('rattle 2027-01-05')); assert.notEqual(d('rattle 2027-01-05'), d('rattle 2027-01-06'));
});
test('every setting deals a board with words people know', () => {
  for (const size of [4, 5, 6]) for (const min of [3, 4, 5, 6]) for (let i = 0; i < 8; i++) { const { board, all, good } = deal(size, min, words); assert.equal(board.length, size * size); assert.ok(all.every((w) => w.word.length >= min)); assert.ok(good >= 1, `${size} ${min}`); }
});
test('the word list is sane', () => {
  assert.ok(words.list.length > 170000); for (const w of ['cat', 'trains', 'online', 'quiz', 'emoji']) assert.ok(words.has(w), w); for (const w of ['at', 'xqz', 'london']) assert.ok(!words.has(w), w);
  assert.ok(words.familiarity('train') >= 5); assert.ok(words.familiarity('zoea') <= 1); assert.equal(words.familiarity('shit'), -1);
});
