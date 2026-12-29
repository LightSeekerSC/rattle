// Rolls many 4x4 boards and writes into app/words.txt how often each word turned up: 9 is about 1 board in 6, each step down halves it.
import fs from 'fs';
import { Words } from '../app/words.js'; import { roll, solve, seeded } from '../app/board.js';
const file = new URL('../app/words.txt', import.meta.url), text = fs.readFileSync(file, 'utf8'), words = new Words(text);
const N = +process.argv[2] || 20000, seen = new Map(), random = seeded('often');
for (let i = 0; i < N; i++) for (const { word } of solve(roll(4, random), words)) seen.set(word, (seen.get(word) ?? 0) + 1);
const step = (w) => Math.max(0, Math.min(9, Math.round(9 + Math.log2((seen.get(w) ?? 0) / N * 6))));
fs.writeFileSync(file, text.trimEnd().split('\n').map((l) => l.slice(0, -1) + step(l.slice(0, -2))).join('\n') + '\n');
console.log([...seen].filter(([w]) => words.familiarity(w) >= 5).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([w, n]) => `${w} ${(n / N * 100).toFixed(1)}%`).join(', '));
