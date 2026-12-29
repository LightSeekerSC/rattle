// The rules of a round. Drawing and input live in app.js.
import { points, paths } from './board.js';

export const SURVIVAL = { start: 45, perPoint: 2 }; // seconds; Netflix doesn't publish its numbers, so these are our own
export const DAILY = { size: 4, secs: 90, min: 3 };
export const SKILLS = { casual: { perMinute: 6, taste: 0.75 }, sharp: { perMinute: 12, taste: 0.6 }, expert: { perMinute: 22, taste: 0.42 } };
export const RIVALS = ['Pip', 'Juno', 'Moss'];

/** What happens when a word is entered: ok, again (already found), short, no (not a word) or off (not on the board). */
export function judge(word, { board, min, found }, words) {
  if (word.length < min) return 'short';
  if (found.some((f) => f.w === word)) return 'again';
  if (!words.has(word)) return 'no';
  return paths(board, word, 1).length ? 'ok' : 'off';
}
/** The words a computer player finds: common and short ones first, at a pace that slows as the board runs dry. */
export function rivalWords(all, secs, skill, random = Math.random) {
  const { perMinute, taste } = SKILLS[skill], left = all.filter((w) => w.fam >= 1).map((w) => ({ w: w.word, k: Math.exp(taste * (w.fam - 9) - 0.35 * (w.word.length - 3)) })), out = [];
  let total = left.reduce((s, x) => s + x.k, 0); const start = total;
  for (let t = 0; left.length;) {
    t += -Math.log(1 - random()) * 60 / (perMinute * Math.min(1, 0.25 + 1.5 * total / start));
    if (t > secs) break;
    let r = random() * total, i = 0;
    while (i < left.length - 1 && (r -= left[i].k) > 0) i++;
    out.push(left[i].w); total -= left[i].k; left.splice(i, 1);
  }
  return out;
}
/** Everyone's score. With other players, a word nobody else found counts double, as in Party Mode. */
export function scores(game) {
  const sides = [{ name: 'You', words: game.found.map((f) => f.w) }, ...(game.rivals ?? [])], count = new Map();
  for (const s of sides) for (const w of s.words) count.set(w, (count.get(w) ?? 0) + 1);
  const many = sides.length > 1;
  return sides.map((s, i) => ({ name: s.name, you: i === 0, words: s.words.length, unique: many ? s.words.filter((w) => count.get(w) === 1).length : 0,
    score: s.words.reduce((n, w) => n + points(w) * (many && count.get(w) === 1 ? 2 : 1), 0) }));
}
