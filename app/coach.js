// Turns a finished round into advice. measure() works out the facts about one game; coach() compares them with earlier games.
import { solve, points, neighbours } from './board.js';
import { COMMON, KNOWN } from './words.js';
import { scores } from './game.js';

const sum = (list, f) => list.reduce((n, x) => n + f(x), 0), pts = (list) => sum(list, (w) => w.points);
const share = ([got, of]) => (of ? got / of : 0);
const vowel = /[aeiou]/;

/** Words made by adding an ending, or one letter in front. */
export function grown(w) {
  const out = ['s', 'es', 'd', 'ed', 'r', 'er', 'rs', 'ers', 'y', 'ly', 'st', 'est', 'n', 'en', 'ing'].map((e) => w + e), last = w.at(-1);
  if (last === 'e') out.push(`${w.slice(0, -1)}ing`);
  if (last === 'y') out.push(`${w.slice(0, -1)}ies`, `${w.slice(0, -1)}ied`);
  if (!vowel.test(last) && vowel.test(w.at(-2))) out.push(...['ed', 'er', 'ers', 'ing', 'y'].map((e) => w + last + e));
  for (let c = 97; c < 123; c++) out.push(String.fromCharCode(c) + w);
  return out;
}
/** Words sitting on the same tiles: pieces of a word, forwards and backwards. */
export function inside(w) {
  const out = new Set();
  for (let i = 0; i < w.length; i++) for (let j = i + 3; j <= w.length; j++) { const p = w.slice(i, j); out.add(p); out.add([...p].reverse().join('')); }
  out.delete(w); return [...out];
}
const PATTERNS = [['ending in -ING', /ing$/], ['ending in -ER or -ERS', /..ers?$/], ['ending in -ED', /..ed$/], ['ending in -EST', /..est$/], ['ending in -Y', /..y$/],
  ['with QU', /qu/], ['with CH', /ch/], ['with SH', /sh/], ['with TH', /th/], ['with CK', /ck/], ['with WH', /wh/], ['with a double letter', /(.)\1/], ['with EA', /ea/], ['with OU or OW', /o[uw]/], ['starting with a vowel', /^[aeiou]/]];

/** Where a tile is, in words. */
export function place(i, size) {
  const r = Math.floor(i / size), c = i % size, v = r === 0 ? 'top' : r === size - 1 ? 'bottom' : '', h = c === 0 ? 'left' : c === size - 1 ? 'right' : '';
  return v && h ? `${v} ${h} corner` : v || h ? `${v || h} edge` : 'middle';
}

/** The part of the board a tile is in, by thirds, for advice about a whole area. */
export function region(i, size) {
  const third = (x) => Math.floor((x + 0.5) / size * 3), v = ['top', '', 'bottom'][third(Math.floor(i / size))], h = ['left', '', 'right'][third(i % size)];
  return v && h ? `${v} ${h}` : v || (h ? `${h} side` : 'middle');
}

export function measure(game, words) {
  const n = game.board.length, size = Math.sqrt(n), got = new Map(game.found.map((f) => [f.w, f]));
  const all = solve(game.board, words, game.min).filter((w) => w.fam >= 0 || got.has(w.word));
  for (const w of all) w.found = got.has(w.word);
  const found = all.filter((w) => w.found), missed = all.filter((w) => !w.found);
  let bar = COMMON; if (all.filter((w) => w.fam >= COMMON).length < 12) bar = KNOWN;
  const fair = all.filter((w) => w.fam >= bar), fairGot = fair.filter((w) => w.found), fairMissed = fair.filter((w) => !w.found), rate = fair.length ? fairGot.length / fair.length : 0;
  const tiles = game.board.map((t, i) => { const via = all.filter((w) => w.cells.includes(i)), ok = via.filter((w) => w.fam >= bar); return { all: via.length, found: via.filter((w) => w.found).length, missed: via.filter((w) => !w.found).length, starts: all.filter((w) => w.starts.includes(i)).length,
    fair: ok.length, fairFound: ok.filter((w) => w.found).length, fairMissed: ok.filter((w) => !w.found).length, fairStarts: fair.filter((w) => w.starts.includes(i)).length }; });
  const lengths = []; for (let l = game.min; l <= 8; l++) { const f = (w) => (l === 8 ? w.word.length >= 8 : w.word.length === l); const a = all.filter(f), c = fair.filter(f); if (a.length) lengths.push({ length: l, all: a.length, found: a.filter((w) => w.found).length, fair: c.length, fairFound: c.filter((w) => w.found).length }); }

  // Kinds of missed words. got/of say how well you did at each, so later games can be compared.
  const byWord = new Map(all.map((w) => [w.word, w])), kinds = {};
  const related = (make) => { const from = new Map(); for (const f of found) for (const v of make(f.word)) { const w = byWord.get(v); if (w && w.fam >= KNOWN && !from.has(w)) from.set(w, f.word); } return from; };
  const kind = (id, list, from) => { const m = list.filter((w) => !w.found); kinds[id] = { missed: m, from, left: pts(m), got: list.length - m.length, of: list.length }; };
  const g = related(grown); kind('endings', [...g.keys()], g);
  const s = related(inside); for (const w of [...s.keys()]) if (g.has(w)) s.delete(w); kind('inside', [...s.keys()], s);
  const long = Math.max(5, game.min); kind('long', fair.filter((w) => w.word.length >= long));
  if (game.min === 3) kind('short', fair.filter((w) => w.word.length === 3));
  const patterns = PATTERNS.map(([name, re]) => { const list = fair.filter((w) => re.test(w.word)); return [list.filter((w) => w.found).length, list.length]; });
  const no = game.tries.filter((t) => t.why === 'no').length, again = game.tries.filter((t) => t.why === 'again').length;
  const mine = scores(game)[0];
  return { game, size, all, found, missed, fair, fairGot, fairMissed, rate, bar, tiles, lengths, kinds, patterns, no, again, score: mine.score, plain: pts(found),
    possible: pts(all), pace: game.played > 5000 ? found.length / (game.played / 60000) : 0 };
}

const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const best = (list, n = 6) => [...list].sort((a, b) => b.points * (3 + b.fam) - a.points * (3 + a.fam)).slice(0, n);

/** Practice rounds, one for each kind of advice. */
export const DRILLS = {
  endings: { size: 4, secs: 120, min: 3, hints: true }, inside: { size: 4, secs: 120, min: 3, hints: true }, long: { size: 5, secs: 180, min: 5 }, short: { size: 4, secs: 30, min: 3 },
  area: { size: 5, secs: 90, min: 3 }, backwards: { size: 4, secs: 90, min: 3 }, pace: { size: 5, secs: 180, min: 3 }, guess: { size: 4, secs: 60, min: 3 }, misses: { size: 4, secs: 120, min: 4 },
  again: { size: 5, secs: 120, min: 3 }, rivals: { size: 5, secs: 120, min: 4 }, pattern: { size: 5, secs: 180, min: 4 },
};
/** The one-line reminder shown while playing. */
export const REMINDERS = {
  endings: 'After every word, try S, ED, ER and ING.', inside: 'After every word, read it backwards and look inside it.', long: 'Five letters or more. Build out from the middle.', short: 'Sweep: every three-letter word you can see.',
  area: 'Visit all four corners before the time is half gone.', backwards: 'Start on the right side and read toward the left.', pace: 'Stuck for 5 seconds? Jump to a new starting tile.', guess: 'Not sure? Swipe it anyway. Wrong guesses are free.',
  misses: 'Check the word in your head before you swipe.', again: 'Work across the board, tile by tile, so you don’t circle back.', rivals: 'Skip the obvious. Longer, odder words score double.', pattern: 'Look for your blind spot first.',
};

/** Up to three pieces of advice, most points first. past: measure() of earlier games, newest first. */
export function coach(m, past = []) {
  const { game, size, kinds, fairMissed, rate, found } = m, tips = [], recent = past.slice(0, 10);
  const add = (id, weight, tip) => {
    const before = recent.map((p) => p.kinds[id]).filter((k) => k?.of), usual = before.length ? sum(before, (k) => k.left) / before.length : null;
    tips.push({ id, value: weight * (usual == null ? tip.left : tip.left * 0.65 + usual * 0.35), usual: before.length >= 3 ? usual : null, words: [], ...tip });
  };
  const pairs = (k) => { const top = best(k.missed, 6); return top.map((w) => ({ word: w.word, from: k.from.get(w) })); };

  if (!found.length) {
    const easy = fairMissed.filter((w) => w.word.length <= game.min + 1).sort((a, b) => b.fam - a.fam).slice(0, 6);
    return { tips: [{ id: 'short', value: 1, left: pts(easy), title: 'Start with the easy ones', why: 'You didn’t find a word this time. These were the most common words on the board.', how: 'Pick a vowel, look at the letters touching it, and try each one before and after it.', words: easy.map((w) => ({ word: w.word })) }], good: null, focus: null };
  }
  let k = kinds.endings;
  if (k.missed.length >= 2) add('endings', 0.85, { left: k.left, title: 'Add an ending before you move on', why: `You found the start of ${k.missed.length} more words and stopped. For example, you had ${pairs(k)[0].from.toUpperCase()} but not ${pairs(k)[0].word.toUpperCase()}.`,
    how: 'Each time a word counts, look at the tiles touching its last letter for S, D, R, Y or ING. Then try one letter in front.', words: pairs(k) });
  k = kinds.inside;
  if (k.missed.length >= 2) { const p = pairs(k); add('inside', 0.65, { left: k.left, title: 'Read each word again, backwards and inside', why: `${k.missed.length} words you missed were sitting on tiles you had already traced. ${p[0].from.toUpperCase()} also holds ${p[0].word.toUpperCase()}.`,
    how: 'Any path works in both directions. After a word counts, read it from the end, then drop the first or last letter.', words: p }); }
  k = kinds.long;
  if (k.missed.length >= 3 && share([k.got, k.of]) < Math.max(0.35, rate)) add('long', 0.3, { left: k.left, title: `Reach for ${Math.max(5, game.min)} letters or more`, why: `You found ${k.got} of the ${plural(k.of, 'everyday word')} that long. Each is worth ${Math.max(5, game.min) - 2} points or more, against 1 for a three-letter word.`,
    how: 'Find a common chunk such as ST, TR, EA, ER or IN, then grow it from both ends instead of starting from the first letter.', words: best(k.missed).map((w) => ({ word: w.word })) });
  k = kinds.short;
  if (k && k.missed.length >= 6 && share([k.got, k.of]) < Math.max(0.4, rate)) add('short', 0.45, { left: k.left, title: 'Sweep up the short words first', why: `You found ${k.got} of ${plural(k.of, 'everyday three-letter word')}. They are worth only 1 point each, but they take a second and lead to longer ones.`,
    how: 'Spend the first 20 seconds on three-letter words around each vowel. Then go back and extend them.', words: [...k.missed].sort((a, b) => b.fam - a.fam).slice(0, 6).map((w) => ({ word: w.word })) });

  // A part of the board that got less attention than its words deserved.
  if (m.fairGot.length >= 5) {
    const near = neighbours(size), lag = m.tiles.map((t) => t.fair * rate - t.fairFound), around = lag.map((v, i) => v + 0.5 * sum(near[i], (j) => lag[j]) / near[i].length), i = around.indexOf(Math.max(...around)), t = m.tiles[i];
    if (lag[i] >= 2.5 && t.fairFound < 0.5 * t.fair * rate) { const via = fairMissed.filter((w) => w.cells.includes(i)); add('area', 0.35, { left: pts(via), tile: i, title: `You passed over the ${region(i, size)}`, why: `${plural(t.fair, 'everyday word')} ran through the ${game.board[i].toUpperCase()} there and you found ${t.fairFound}. At your rate on the rest of the board, you would have had about ${Math.round(t.fair * rate)}.`,
      how: 'Halfway through the time, ask which corner you haven’t used yet and start your next three words there.', words: best(via).map((w) => ({ word: w.word })) }); }
  }
  // Judged over a few games, because one round is too few words to call a habit.
  const lately = [game, ...past.slice(0, 4).map((p) => p.game)], across = lately.flatMap((g) => g.found.filter((f) => f.dx)), right = across.filter((f) => f.dx > 0).length;
  if (across.length >= 24 && right / across.length >= 0.7) { const back = fairMissed.filter((w) => w.path.at(-1) % size < w.path[0] % size); if (back.length >= 3) add('backwards', 0.3, { left: pts(back), title: 'You mostly read left to right', why: `${lately.length > 1 ? `Over your last ${lately.length} games, ` : ''}${right} of your ${across.length} sideways words ran to the right. On any board, about half run to the left.`, how: 'Every few words, start from the right side on purpose. Turning the board with the rotate button also breaks the habit.', words: best(back).map((w) => ({ word: w.word })) }); }

  if (game.found.length >= 6 && game.played >= 45000) {
    const times = [0, ...game.found.map((f) => f.t), game.played], gaps = times.slice(1).map((t, i) => [t - times[i], times[i]]).sort((a, b) => b[0] - a[0]), typical = game.played / (game.found.length + 1), [gap, from] = gaps[0];
    if (gap > Math.max(12000, typical * 3)) add('pace', 0.55, { left: Math.round((gap - typical) / game.played * m.plain) + 1, title: 'Move on sooner when you’re stuck', why: `You went ${Math.round(gap / 1000)} seconds without a word, starting ${clock(from)} into the round. You usually found one every ${Math.max(1, Math.round(typical / 1000))}.`, how: 'If nothing comes in 5 seconds, stop staring at the same letters. Jump to a tile on the far side, or rotate the board.' });
    else { const third = game.played / 3, a = game.found.filter((f) => f.t < third).length, c = game.found.filter((f) => f.t >= 2 * third).length; if (a >= 5 && c < a * 0.45) add('pace', 0.55, { left: Math.round((a - c) * m.plain / found.length * 0.6), title: 'Keep something for the end', why: `You found ${plural(a, 'word')} in the first third and ${c} in the last.`, how: 'When new words dry up, go back over the ones you have. Endings and backwards words are quick points when your eyes are tired.' }); }
  }
  const tried = m.no + found.length;
  if (found.length >= 8 && m.no / tried < 0.08) add('guess', 0.5, { left: Math.max(2, Math.round(m.plain * 0.12)), title: 'Guess more', why: m.no ? `Only ${m.no} of your ${tried} tries ${m.no === 1 ? 'was' : 'were'} wrong. That is a sign you skip words you’re unsure of.` : 'Every word you tried was right. That is a sign you skip words you’re unsure of.', how: 'Wrong words cost no points, here or in Boggle Party. If it looks like a word, swipe it.', words: best(m.missed.filter((w) => w.fam >= 2 && w.fam < 5), 5).map((w) => ({ word: w.word })) });
  if (m.no >= 6 && m.no / tried > 0.4) add('misses', 0.6, { left: Math.round(m.no * 1.8 / Math.max(20, game.played / 1000) * m.plain) + 1, title: 'Fewer hopeful swipes', why: `${m.no} of your ${tried} tries weren’t words. Guessing is free, but each one takes about 2 seconds.`, how: 'Guess when it sounds like a word. If you’re only joining letters, look for a vowel with a common pair such as ST, CH or ND instead.', tried: [...new Set(game.tries.filter((t) => t.why === 'no').map((t) => t.w))].slice(0, 6) });
  if (m.again >= 4) add('again', 0.6, { left: Math.round(m.again * 1.8 / Math.max(20, game.played / 1000) * m.plain) + 1, title: 'You circled back to words you had', why: `You entered ${m.again} words a second time.`, how: 'Work in one direction, for example clockwise from the top left. Finish with one starting tile before you go to the next.' });
  if (game.rivals?.length) {
    const theirs = new Set(game.rivals.flatMap((r) => r.words)), both = found.filter((w) => theirs.has(w.word)), fresh = m.missed.filter((w) => !theirs.has(w.word) && w.fam >= KNOWN);
    if (found.length >= 5 && both.length / found.length >= 0.5) add('rivals', 0.45, { left: pts(both), title: 'Look for words the others miss', why: `The others also found ${both.length} of your ${found.length} words, so those didn’t count double.`, how: 'Everyone sees the short, common words. Once you have a few, spend your time on five letters and up, and on odd letters such as K, V, W and X.', words: best(fresh).map((w) => ({ word: w.word })) });
  }
  // A kind of word you keep missing, judged over many games.
  const games = [m, ...past.slice(0, 20)], overall = sum(games, (g) => g.fairGot.length) / Math.max(1, sum(games, (g) => g.fair.length));
  const weak = PATTERNS.map(([name, re], i) => { const got = sum(games, (g) => g.patterns[i][0]), of = sum(games, (g) => g.patterns[i][1]); return { name, got, of, r: share([got, of]), now: fairMissed.filter((w) => re.test(w.word)) }; }).filter((p) => p.of >= 20 && p.r < overall * 0.6 && p.now.length >= 2).sort((a, b) => (overall - b.r) * b.of - (overall - a.r) * a.of)[0];
  if (past.length >= 3 && weak) add('pattern', 0.6, { left: pts(weak.now), title: `Your blind spot: words ${weak.name}`, why: `Over your last ${games.length} games you found ${weak.got} of ${weak.of} (${Math.round(weak.r * 100)}%), against ${Math.round(overall * 100)}% for everyday words in general.`, how: 'Before you start on ordinary words, scan the board once for just this pattern.', words: best(weak.now).map((w) => ({ word: w.word })) });

  tips.sort((a, b) => b.value - a.value);
  return { tips: tips.slice(0, 3), good: praise(m, past), focus: follow(m, past) };
}
/** One true good thing about the round. */
function praise(m, past) {
  const { game, found } = m, same = past.filter((p) => p.game.size === game.size && p.game.secs === game.secs && p.game.min === game.min && p.game.mode === game.mode && !!p.game.rivals?.length === !!game.rivals?.length);
  const usual = past.length >= 3 ? sum(past.slice(0, 10), (p) => p.rate) / Math.min(10, past.length) : null, rare = found.filter((w) => w.fam >= 0 && w.fam <= 2 && w.word.length >= 4), top = found[0]?.word.toUpperCase();
  if (same.length >= 2 && m.score > Math.max(...same.map((p) => p.score))) return `Your best score yet with these settings, up from ${Math.max(...same.map((p) => p.score))}.`;
  if (usual != null && m.rate > usual * 1.15) return `You found ${Math.round(m.rate * 100)}% of the everyday words. You usually find ${Math.round(usual * 100)}%.`;
  if (rare.length) return `${rare[0].word.toUpperCase()} is a word most people would miss.`;
  if (found[0].word.length >= 6) return `${top} is a strong find at ${found[0].word.length} letters.`;
  const area = m.lengths.filter((l) => l.fair >= 4).sort((a, b) => b.fairFound / b.fair - a.fairFound / a.fair)[0];
  if (area && area.fairFound >= 3) return `Your ${area.length}-letter words were the strongest: ${area.fairFound} of ${area.fair} everyday ones.`;
  return `${top} was your best word.`;
}
/** How the thing you were working on went, compared with before. */
function follow(m, past) {
  const id = m.game.focus, k = id && m.kinds[id]; if (!k?.of) return null;
  const before = past.slice(0, 10).map((p) => p.kinds[id]).filter((x) => x?.of), old = before.length ? sum(before, (x) => x.got) / sum(before, (x) => x.of) : null;
  return { id, got: k.got, of: k.of, old, name: { endings: 'adding endings', inside: 'reading words backwards and inside', long: 'long words', short: 'short words' }[id] };
}
/** Missed words that come up often, so knowing them pays off again and again. */
export const worthLearning = (m, words, n = 8) => m.missed.filter((w) => w.fam >= 0 && w.fam < COMMON && words.frequency(w.word) >= 4).sort((a, b) => 2 ** words.frequency(b.word) * b.points - 2 ** words.frequency(a.word) * a.points).slice(0, n);
/** Words you had several chances at and keep missing, over many games. */
export function keepMissing(list, n = 12) {
  const seen = new Map();
  for (const m of list) for (const w of m.all) if (w.fam >= 1) { const s = seen.get(w.word) ?? seen.set(w.word, { word: w.word, seen: 0, found: 0, points: w.points }).get(w.word); s.seen++; if (w.found) s.found++; }
  return [...seen.values()].filter((s) => s.seen >= 3 && s.found / s.seen <= 0.25).sort((a, b) => (b.seen - b.found) * b.points - (a.seen - a.found) * a.points).slice(0, n);
}
