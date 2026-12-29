import test from 'node:test'; import assert from 'node:assert/strict';
import { deal, seeded, solve } from '../app/board.js'; import { DRILLS, REMINDERS, coach, grown, inside, keepMissing, measure, place, region } from '../app/coach.js'; import { judge, rivalWords, scores } from '../app/game.js'; import { KNOWN } from '../app/words.js'; import { game, words } from './helpers.mjs';
const board = [...'traisdenolepmgut'], everything = solve(board, words, 3);
const ids = (g, past) => coach(measure(g, words), past).tips.map((t) => t.id);

test('words that grow from a word, and words inside it', () => {
  for (const w of ['trains', 'trained', 'training', 'strain']) assert.ok(grown('train').includes(w), w);
  assert.ok(grown('hope').includes('hoping')); assert.ok(grown('run').includes('running')); assert.ok(grown('try').includes('tries'));
  assert.ok(inside('train').includes('rain')); assert.ok(inside('stop').includes('pots')); assert.ok(!inside('stop').includes('stop'));
});
test('stopping short of endings is noticed', () => {
  const all = new Set(everything.filter((w) => w.fam >= KNOWN).map((w) => w.word)), stems = [...all].filter((w) => grown(w).some((x) => all.has(x))).slice(-14);
  const m = measure(game(board, stems), words); assert.ok(m.kinds.endings.missed.length >= 2);
  const t = coach(m).tips.find((x) => x.id === 'endings'); assert.ok(t); for (const w of t.words) { assert.ok(!stems.includes(w.word)); assert.ok(stems.includes(w.from)); assert.ok(all.has(w.word)); }
});
test('ignoring part of the board is noticed, and the right part is named', () => {
  const b = deal(5, 3, words, seeded('area')).board, left = solve(b, words, 3).filter((w) => w.fam >= 5 && w.cells.every((c) => c % 5 <= 2)).map((w) => w.word);
  const m = measure(game(b, left), words), t = coach(m).tips.find((x) => x.id === 'area'); assert.ok(t, 'has the tip'); assert.ok(t.tile % 5 >= 3); assert.match(t.title, /right/);
});
test('a long silence, wild guessing and circling back are noticed', () => {
  const f = everything.filter((w) => w.fam >= 5).map((w) => w.word).slice(0, 14), g = game(board, f);
  g.found.forEach((x, i) => { x.t = i < 7 ? 1000 + i * 3000 : 60000 + i * 1500; }); const tips = coach(measure(g, words)).tips; assert.ok(tips.some((t) => t.id === 'pace' && /52 seconds/.test(t.why)), JSON.stringify(tips.map((t) => t.why)));
  const wild = game(board, f.slice(0, 6), { tries: Array.from({ length: 30 }, (_, i) => ({ w: 'trx', t: i * 2000, why: 'no' })) }); assert.ok(measure(wild, words).no === 30);
});
test('finding everything leaves no advice about missed words, and finding nothing still helps', () => {
  assert.ok(!ids(game(board, everything.map((w) => w.word))).some((id) => ['endings', 'inside', 'long', 'short', 'area'].includes(id)));
  const t = coach(measure(game(board), words)); assert.equal(t.tips.length, 1); assert.ok(t.tips[0].words.length);
});
test('map numbers add up', () => {
  const m = measure(game(board, ['train', 'rain']), words);
  m.tiles.forEach((t, i) => { assert.equal(t.all, t.found + t.missed); assert.equal(t.fair, t.fairFound + t.fairMissed); assert.equal(t.all, m.all.filter((w) => w.cells.includes(i)).length); });
  assert.equal(m.lengths.reduce((n, l) => n + l.all, 0), m.all.length); assert.equal(m.score, 5);
});
test('random games never break the coach, and every suggested word is really on the board and missed', () => {
  const random = seeded('fuzz'), past = [];
  for (let i = 0; i < 150; i++) {
    const size = 4 + i % 3, min = 3 + i % 4, { board: b, all } = deal(size, min, words, random), found = all.filter((w) => random() < (w.fam / 9) ** 2 * random() * 1.4).map((w) => w.word).sort(() => random() - 0.5);
    const g = game(b, found, { id: i + 1, min, focus: Object.keys(DRILLS)[i % 12], tries: Array.from({ length: Math.floor(random() * 20) }, () => ({ w: 'abc', t: 1, why: random() < 0.6 ? 'no' : 'again' })) });
    if (i % 4 === 0) g.rivals = [{ name: 'Pip', words: rivalWords(all, 90, 'expert', random) }];
    const m = measure(g, words), c = coach(m, past.slice(0, 20)); assert.ok(c.tips.length <= 3);
    for (const t of c.tips) { assert.ok(DRILLS[t.id] && REMINDERS[t.id], t.id); assert.doesNotMatch(t.title + t.why + t.how, /undefined|NaN|null/); assert.ok(Number.isFinite(t.left) && t.left >= 0); for (const w of t.words) { assert.ok(all.some((x) => x.word === w.word), w.word); assert.ok(!found.includes(w.word)); } }
    if (found.length) assert.ok(c.good && !/undefined|NaN/.test(c.good)); past.unshift(m);
  }
  for (const k of keepMissing(past)) assert.ok(k.found / k.seen <= 0.25 && k.seen >= 3);
});
test('hidden words never appear anywhere unless you found them', () => { const b = [...'shitxxxxxxxxxxxx']; assert.ok(!measure(game(b, ['his']), words).all.some((w) => w.word === 'shit')); assert.ok(measure(game(b, ['shit']), words).all.some((w) => w.word === 'shit')); });
test('unique words count double, but only with other players', () => {
  const g = game(board, ['train', 'rain']); assert.equal(scores(g)[0].score, 5); g.rivals = [{ name: 'Pip', words: ['rain', 'ran'] }]; assert.deepEqual(scores(g).map((s) => [s.score, s.unique]), [[8, 1], [4, 1]]);
});
test('better computer players find more, and never a word that is not there', () => {
  const random = seeded('rivals'), all = deal(5, 3, words, random).all, avg = (s) => { let n = 0; for (let i = 0; i < 40; i++) { const w = rivalWords(all, 90, s, random); n += w.length; assert.equal(new Set(w).size, w.length); assert.ok(w.every((x) => all.some((y) => y.word === x))); } return n / 40; };
  const [a, b, c] = ['casual', 'sharp', 'expert'].map(avg); assert.ok(a < b && b < c, `${a} ${b} ${c}`); assert.ok(a > 5 && c < 40, `${a} ${b} ${c}`);
});
test('entries are judged', () => {
  const r = { board, min: 3, found: [{ w: 'rain' }] }; assert.deepEqual(['train', 'rain', 'ra', 'trx', 'zebra'].map((w) => judge(w, r, words)), ['ok', 'again', 'short', 'no', 'off']);
});
test('places have names', () => assert.deepEqual([0, 1, 5, 7, 15].map((i) => place(i, 4)), ['top left corner', 'top edge', 'middle', 'right edge', 'bottom right corner']));
test('areas have names', () => assert.deepEqual([0, 2, 13, 12, 22].map((i) => region(i, 5)), ['top left', 'top', 'right side', 'middle', 'bottom']));
