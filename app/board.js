// Rolling letter cubes, and finding every word on them. A board is a list of n*n tiles, row by row; one tile can be "qu".
const DICE = {
  4: 'aaeegn abbjoo achops affkps aoottw cimotu deilrx delrvy distty eeghnw eeinsu ehrtvw eiosst elrtty himnuq hlnnrz',
  5: 'aaafrs aaeeee aafirs adennn aeeeem aeegmu aegmnn afirsy bjkqxz ccnstw ceiilt ceilpt ceipst ddlnor dhhlor dhhnot dhlnor eiiitt emottt ensssu fiprsy gorrvw hiprry nootuw ooottu',
  // The boxed 6x6 game also has a blank cube and a cube of letter pairs. They are swapped for plain vowels and consonants here.
  6: 'aaafrs aaeeee aaeeoo aafirs abdeio adennn aeeeem aeegmu aegmnn aeilmn aeinou afirsy adeirt bbjkxz ccenst cddlnn ceiitt ceipst cfgnuy ddhnot dhhlor dhhnow dhlnor ehilrs eiilst eilpst eioanr emttto ensssu gorrvw hirstv hoprst iprsyy jkqwxz nootuw ooottu',
};
/** Random numbers that repeat for the same seed (mulberry32), so a board can be made again. */
export function seeded(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function roll(size, random = Math.random) {
  const dice = DICE[size].split(' ');
  for (let i = dice.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [dice[i], dice[j]] = [dice[j], dice[i]]; }
  return dice.map((d) => { const c = d[Math.floor(random() * 6)]; return c === 'q' ? 'qu' : c; });
}
const nearCache = {};
/** For every tile, the tiles that touch it. */
export function neighbours(size) {
  return nearCache[size] ??= Array.from({ length: size * size }, (_, i) => {
    const r = Math.floor(i / size), c = i % size, out = [];
    for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if ((y !== r || x !== c) && y >= 0 && x >= 0 && y < size && x < size) out.push(y * size + x);
    return out;
  });
}
/** Every way to trace a word, as lists of tile numbers. */
export function paths(board, word, most = Infinity) {
  const near = neighbours(Math.sqrt(board.length)), out = [], path = [], used = new Uint8Array(board.length);
  const step = (i, at) => {
    const t = board[i];
    if (used[i] || !word.startsWith(t, at)) return;
    path.push(i);
    if (at + t.length === word.length) out.push(path.slice());
    else { used[i] = 1; for (const j of near[i]) { if (out.length >= most) break; step(j, at + t.length); } used[i] = 0; }
    path.pop();
  };
  for (let i = 0; i < board.length && out.length < most; i++) step(i, 0);
  return out;
}
export const points = (word) => Math.max(0, word.length - 2);
/** All words on a board: { word, points, fam, path, cells (every tile any route uses), starts }. Longest first. */
export function solve(board, words, shortest = 3) {
  const near = neighbours(Math.sqrt(board.length)), pairs = new Uint8Array(676), code = (t, k) => t.charCodeAt(k) - 97;
  let letters = 0;
  board.forEach((t, i) => {
    for (let k = 0; k < t.length; k++) { letters |= 1 << code(t, k); if (k) pairs[code(t, k - 1) * 26 + code(t, k)] = 1; }
    for (const j of near[i]) pairs[code(t, t.length - 1) * 26 + code(board[j], 0)] = 1;
  });
  const out = [], { list, mask, fam } = words;
  next: for (let i = 0; i < list.length; i++) {
    if (mask[i] & ~letters) continue;
    const w = list[i]; if (w.length < shortest) continue;
    for (let k = 1; k < w.length; k++) if (!pairs[code(w, k - 1) * 26 + code(w, k)]) continue next;
    const all = paths(board, w); if (!all.length) continue;
    out.push({ word: w, points: points(w), fam: fam[i], path: all[0], cells: [...new Set(all.flat())], starts: [...new Set(all.map((p) => p[0]))] });
  }
  return out.sort((a, b) => b.word.length - a.word.length || (a.word < b.word ? -1 : 1));
}
// Boards need enough words most people know, or a round is only frustrating.
const ENOUGH = { 4: { 3: 45, 4: 20, 5: 6, 6: 2 }, 5: { 3: 80, 4: 45, 5: 16, 6: 5 }, 6: { 3: 130, 4: 80, 5: 30, 6: 10 } };
export function deal(size, shortest, words, random = Math.random) {
  let best;
  for (let i = 0; i < 25; i++) {
    const board = roll(size, random), all = solve(board, words, shortest), good = all.filter((w) => w.fam >= 3).length;
    if (!best || good > best.good) best = { board, all, good };
    if (good >= ENOUGH[size][shortest]) break;
  }
  return best;
}
