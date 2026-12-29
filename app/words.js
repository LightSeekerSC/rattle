// The dictionary. Each line of words.txt is a word, then how familiar it is (0 to 9, or x for words
// that count but are never suggested), then how often it turns up on a 4x4 board (0 to 9).
export const COMMON = 5, KNOWN = 3; // familiarity from here up: everyday words, and words most people know

export class Words {
  constructor(text) {
    const lines = text.split('\n'); if (!lines[lines.length - 1]) lines.pop();
    const n = lines.length;
    this.list = new Array(n); this.fam = new Int8Array(n); this.often = new Uint8Array(n); this.mask = new Int32Array(n); this.index = new Map();
    for (let i = 0; i < n; i++) {
      const line = lines[i], w = line.slice(0, -2), f = line.charCodeAt(line.length - 2) - 48;
      let m = 0; for (let j = 0; j < w.length; j++) m |= 1 << (w.charCodeAt(j) - 97);
      this.list[i] = w; this.fam[i] = f > 9 ? -1 : f; this.often[i] = line.charCodeAt(line.length - 1) - 48; this.mask[i] = m; this.index.set(w, i);
    }
  }
  has(w) { return this.index.has(w); }
  familiarity(w) { return this.fam[this.index.get(w)] ?? -1; }
  frequency(w) { return this.often[this.index.get(w)] ?? 0; }
}
