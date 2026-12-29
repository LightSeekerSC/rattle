import fs from 'node:fs'; import { Words } from '../app/words.js';
export const words = new Words(fs.readFileSync(new URL('../app/words.txt', import.meta.url), 'utf8'));
export const game = (board, found = [], more = {}) => ({ id: 1, mode: 'round', size: Math.sqrt(board.length), secs: 90, min: 3, board, tries: [], played: 90000, found: found.map((w, i) => ({ w, t: (i + 1) * 90000 / (found.length + 1), dx: i % 2 ? 1 : -1, dy: 0 })), ...more });
