import { Words, KNOWN } from './words.js';
import { deal, neighbours, paths, points, seeded } from './board.js';
import { DAILY, RIVALS, SURVIVAL, judge, rivalWords, scores } from './game.js';
import { DRILLS, REMINDERS, coach, grown, inside, keepMissing, measure, place, worthLearning } from './coach.js';
import { deleteGames, readGames, saveGames } from './store.js';

const APP = 1; // must match VERSION in sw.js; bump both on every change
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const { data, aria, style, ...rest } = props, e = Object.assign(document.createElement(tag), rest); Object.assign(e.dataset, data); for (const k in aria) e.setAttribute(`aria-${k}`, aria[k]); for (const k in style) e.style.setProperty(k, style[k]); e.append(...kids.filter((k) => k != null && k !== false)); return e; };
const svg = (tag, attrs = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
// All GitHub Pages apps of one person share this storage, so every key carries the app's name.
const saved = { get: (k) => { try { return localStorage.getItem(`rattle.${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`rattle.${k}`, v); } catch { /* only a preference */ } } };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- messages and dialogs ----------
let noticeTimer;
function notice(text, seconds) { clearTimeout(noticeTimer); $('notice').textContent = text; $('notice').hidden = !text; if (seconds) noticeTimer = setTimeout(() => notice(''), seconds * 1000); }
function show(id) { const d = $(id); if (!d.open) { d.tabIndex = -1; d.showModal(); d.focus({ preventScroll: true }); } }
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
function ask(title, text, ok, then) { const [h, p] = $('ask').querySelectorAll('h2,p'); h.textContent = title; p.textContent = text; $('ask-ok').textContent = ok; $('ask-ok').onclick = () => { $('ask').close(); then(); }; show('ask'); }

// ---------- sound ----------
let audio;
const on = (k) => saved.get(k) !== 'off';
function tone(freq, at = 0, long = 0.07, type = 'triangle', loud = 0.12) {
  if (!on('sound')) return;
  try {
    audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long);
  } catch { /* no sound is fine */ }
}
const buzz = (ms) => { if (on('buzz')) navigator.vibrate?.(ms); };

// ---------- state ----------
let words, games = [], view = 'home';
const DEFAULT = { mode: 'round', size: 4, secs: 90, min: 3, rivals: 0, skill: 'sharp', hints: false };
let setup = { ...DEFAULT }; try { setup = { ...DEFAULT, ...JSON.parse(saved.get('setup') ?? '{}') }; } catch { /* start fresh */ }
const measured = new Map(); // facts about a game, worked out once
const facts = (g) => measured.get(g.id) ?? measured.set(g.id, measure(g, words)).get(g.id);
/** Facts about the games before this one, newest first. */
const before = (g, n = 20) => games.filter((x) => x.id < g.id && x.found.length).slice(0, n).map(facts);

// ---------- moving between screens ----------
const VIEWS = ['home', 'progress', 'play', 'review'];
function go(to, remember = true) {
  if (remember && to !== view) { if (view === 'home') history.pushState({ to }, ''); else history.replaceState({ to }, ''); }
  view = to; document.body.dataset.view = to;
  for (const v of VIEWS) $(v).hidden = v !== to;
  $('start-bar').hidden = to !== 'home'; $('back').hidden = to !== 'review';
  $('title').replaceChildren(...(to === 'review' ? ['Results'] : [...'RATTLE'].map((c) => el('i', { textContent: c })))); $('title').setAttribute('aria-label', to === 'review' ? 'Results' : 'Rattle');
  for (const b of $('tabs').children) if (b.dataset.v === to) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  if (to === 'home') drawHome(); if (to === 'progress') drawProgress();
}
// The phone's back button pauses a round, and otherwise returns to the start.
addEventListener('popstate', () => { if (view === 'play') { history.pushState({ to: 'play' }, ''); if ($('paused').open) resume(); else pause(); } else {
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (view === 'review' && shown.from === 'progress') { history.pushState({ to: 'progress' }, ''); go('progress', false); } else go('home', false);
} });
const leave = () => (history.state?.to ? history.back() : go('home', false));
$('back').onclick = leave;
for (const b of $('tabs').children) b.onclick = () => (b.dataset.v === 'home' && view !== 'home' ? leave() : go(b.dataset.v));

// ---------- start screen ----------
const CHOICES = { size: [[4, '4 × 4'], [5, '5 × 5'], [6, '6 × 6']], secs: [[30, '0:30'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00'], [0, 'No limit']],
  min: [[3, '3'], [4, '4'], [5, '5'], [6, '6']], rivals: [[0, 'None'], [1, '1'], [2, '2'], [3, '3']], skill: [['casual', 'Casual'], ['sharp', 'Sharp'], ['expert', 'Expert']] };
function drawHome() {
  saved.set('setup', JSON.stringify(setup));
  const { mode } = setup, done = games.find((g) => g.mode === 'daily' && g.day === today());
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.v === mode);
  $('mode-note').textContent = mode === 'round' ? 'Longer words score more: 3 letters is 1 point, 4 is 2, 5 is 3, and so on.' : mode === 'survival' ? `You start with ${SURVIVAL.start} seconds. Every word adds ${SURVIVAL.perPoint} seconds per point, so long words keep you alive.`
    : done ? `You scored ${scores(done)[0].score} on today’s board. A new one comes tomorrow.` : 'A new 4 × 4 board every day. 90 seconds, one try.';
  for (const k in CHOICES) {
    $(`opt-${k}`).hidden = mode === 'daily' || (k === 'secs' && mode !== 'round') || (k === 'rivals' && (mode !== 'round' || !setup.secs)) || (k === 'skill' && (mode !== 'round' || !setup.rivals || !setup.secs));
    $(`opt-${k}`).lastElementChild.replaceChildren(...CHOICES[k].map(([v, name]) => el('button', { type: 'button', textContent: name, aria: { pressed: setup[k] === v }, onclick: () => { setup[k] = v; drawHome(); $(`opt-${k}`).querySelector('[aria-pressed=true]').focus(); } })));
  }
  $('hints').closest('label').hidden = mode === 'daily'; $('hints').checked = setup.hints;
  $('start').textContent = mode === 'daily' && done ? 'See today’s result' : 'Start'; $('start').disabled = !words;
  const last = words && games.find((g) => g.found.length), tip = last && coach(facts(last), before(last)).tips[0];
  $('next').hidden = !tip; if (tip) { $('next').querySelector('b').textContent = tip.title; $('next').querySelector('p').textContent = 'From your last game'; $('next').lastElementChild.onclick = () => practise(tip.id); }
}
for (const b of $('mode').children) b.onclick = () => { setup.mode = b.dataset.v; drawHome(); };
$('hints').onchange = () => { setup.hints = $('hints').checked; drawHome(); };
$('start').onclick = () => {
  const done = setup.mode === 'daily' && games.find((g) => g.mode === 'daily' && g.day === today());
  if (done) return review(done);
  if (setup.mode === 'daily') return begin({ mode: 'daily', day: today(), ...DAILY, rivals: 0 });
  if (setup.mode === 'survival') return begin({ mode: 'survival', size: setup.size, secs: SURVIVAL.start, min: setup.min, rivals: 0, hints: setup.hints });
  begin({ mode: 'round', size: setup.size, secs: setup.secs, min: setup.min, rivals: setup.secs ? setup.rivals : 0, skill: setup.skill, hints: setup.hints });
};
function practise(id) { const d = DRILLS[id]; begin({ mode: 'round', focus: id, rivals: id === 'rivals' ? 2 : 0, skill: 'sharp', hints: false, ...d }); }

// ---------- playing ----------
let round = null; // the game being played, with what only matters while it runs
const place2 = (i, turn, n) => { let r = Math.floor(i / n), c = i % n; for (let k = 0; k < turn; k++) [r, c] = [c, n - 1 - r]; return [r, c]; };
function drawTray(tray, board, turn, make) {
  const n = Math.sqrt(board.length), spots = new Array(board.length);
  board.forEach((t, i) => { const [r, c] = place2(i, turn, n); spots[r * n + c] = make(t, i); });
  tray.style.setProperty('--n', n); tray.replaceChildren(...spots, svg('svg', { viewBox: `0 0 ${n * 100} ${n * 100}`, 'aria-hidden': 'true' }));
}
const cube = (tag, t, props = {}) => el(tag, { className: `cube${t.length > 1 ? ' two' : ''}`, textContent: t === 'qu' ? 'Qu' : t.toUpperCase(), ...props });
function trace(tray, path, turn) {
  const n = +tray.style.getPropertyValue('--n'), at = path.map((i) => { const [r, c] = place2(i, turn, n); return [c * 100 + 50, r * 100 + 50]; }), s = tray.querySelector('svg');
  s.replaceChildren(...(at.length ? [svg('polyline', { points: at.map((p) => p.join()).join(' ') }), svg('circle', { cx: at[0][0], cy: at[0][1] - 0, r: 13 })] : []));
}
async function begin(options) {
  const { board, all } = deal(options.size, options.min, words, options.mode === 'daily' ? seeded(`rattle ${options.day}`) : undefined);
  const { rivals: count, ...rest } = options;
  round = { ...rest, id: Date.now(), board, found: [], tries: [], played: 0, all: new Map(all.map((w) => [w.word, w])), count, turn: 0, path: [], typed: '', bonus: 0, since: null, over: false };
  $('play').classList.remove('late'); $('got').replaceChildren(); $('enter').hidden = true; $('rotate').disabled = true;
  go('play'); say(REMINDERS[options.focus] ?? (options.min > 3 ? `Words of ${options.min} letters or more` : 'Swipe across letters, or tap them one by one'));
  layTray(); tick();
  const mine = round;
  if (!calm.matches) { // shake the tray
    $('tray').classList.add('roll'); const cubes = [...$('tray').querySelectorAll('.cube')], real = cubes.map((c) => c.textContent), kind = cubes.map((c) => c.className);
    for (let i = 0; i < 9; i++) { for (const c of cubes) { c.className = 'cube'; c.textContent = String.fromCharCode(65 + Math.random() * 26); } tone(140 + Math.random() * 160, 0, 0.05, 'square', 0.03); await new Promise((ok) => setTimeout(ok, 80)); if (round !== mine) return; }
    cubes.forEach((c, i) => { c.textContent = real[i]; c.className = kind[i]; }); $('tray').classList.remove('roll');
  }
  round.ready = true; $('rotate').disabled = false; $('tray').focus({ preventScroll: true });
  if (document.hidden) pause(); else if (!$('paused').open) round.since = performance.now();
  tick();
}
function layTray() {
  drawTray($('tray'), round.board, round.turn, (t, i) => cube('div', t, { data: { i } }));
  const n = round.size; $('tray').setAttribute('aria-label', `Board. ${Array.from({ length: n }, (_, r) => round.board.slice(r * n, r * n + n).join(' ')).join(', ')}. Type a word and press Enter.`);
  drawPath();
}
const elapsed = () => round.played + (round.since == null ? 0 : performance.now() - round.since);
const allowed = () => (round.secs + round.bonus) * 1000;
function tick() {
  if (!round || round.over) return;
  const t = elapsed(), left = allowed() - t, s = round.secs ? Math.max(0, Math.ceil(left / 1000)) : Math.floor(t / 1000);
  $('clock').textContent = clock(s); $('fuse').hidden = !round.secs;
  $('fuse').firstElementChild.style.transform = `scaleX(${round.secs ? Math.max(0, Math.min(1, left / (round.mode === 'survival' ? 60000 : allowed()))) : 0})`;
  const late = !!round.secs && left < 10500; if (late && s !== round.lastSecond && s > 0 && round.since != null) tone(660, 0, 0.05); round.lastSecond = s;
  $('play').classList.toggle('late', late);
  $('score').textContent = round.found.reduce((n, f) => n + points(f.w), 0); $('count').textContent = plural(round.found.length, 'word');
  if (round.secs && left <= 0) finish();
}
setInterval(() => { if (round?.since != null) tick(); }, 100);

function say(text, word = '', kind = '') { const [b, s] = $('say').children; b.textContent = word.toUpperCase(); s.textContent = text; $('say').className = kind; }
function drawPath() {
  for (const c of $('tray').querySelectorAll('.cube')) c.classList.toggle('on', round.path.includes(+c.dataset.i));
  trace($('tray'), round.path, round.turn);
}
const spelled = () => round.path.map((i) => round.board[i]).join('');
let flash;
function clearFlash() { clearTimeout(flash); $('tray').classList.remove('ok', 'no', 'old'); }
function setPath(path, tapping = false) {
  clearFlash(); const longer = path.length > round.path.length; round.path = path; drawPath();
  if (path.length) { if (longer) { tone(330 * 2 ** (Math.min(path.length, 14) / 12), 0, 0.05); buzz(8); } say(tapping && path.length > 1 ? 'Tap the last letter again to enter it' : tapping ? 'Now tap a letter next to it' : '', spelled()); } else say('');
  $('enter').hidden = !(tapping && path.length > 1);
}
function enter(word, path) {
  const why = judge(word, round, words), t = Math.round(elapsed());
  clearFlash(); round.typed = ''; $('enter').hidden = true;
  if (why === 'ok') {
    const n = round.size, [r0, c0] = place2(path[0], round.turn, n), [r1, c1] = place2(path.at(-1), round.turn, n), p = points(word);
    round.found.push({ w: word, t, dx: Math.sign(c1 - c0), dy: Math.sign(r1 - r0) });
    let more = ''; if (round.mode === 'survival') { round.bonus += p * SURVIVAL.perPoint; more = ` · ${p * SURVIVAL.perPoint} more seconds`; }
    if (round.hints) { const have = new Set(round.found.map((f) => f.w)), next = new Set([...grown(word), ...inside(word)].filter((w) => !have.has(w) && round.all.get(w)?.fam >= KNOWN)); if (next.size) more += ` · leads to ${next.size} more`; }
    say(plural(p, 'point') + more, word, 'ok'); $('tray').classList.add('ok'); tone(523, 0, 0.09); tone(784, 0.07, 0.14); buzz(20);
    $('got').prepend(el('span', { textContent: word.toUpperCase() }));
  } else {
    if (word.length > 1) round.tries.push({ w: word, t, why });
    say({ short: `Words need ${round.min} letters or more`, again: 'You already have this one', no: 'Not in the word list', off: 'Not on this board' }[why], word, why === 'again' ? '' : 'no');
    $('tray').classList.add(why === 'again' ? 'old' : 'no'); tone(150, 0, 0.12, 'sawtooth', 0.05);
  }
  round.path = path; drawPath(); flash = setTimeout(() => { clearFlash(); if (round && !swiping) { round.path = []; drawPath(); } }, 420);
  tick();
}
// Swiping enters the word on release. Tapping adds one letter at a time, and tapping the last letter again enters it.
let swiping = null, tapped = [];
function tileAt(x, y, whole) {
  const box = $('tray').querySelector('svg').getBoundingClientRect(), n = round.size, size = box.width / n, c = Math.floor((x - box.left) / size), r = Math.floor((y - box.top) / size);
  if (c < 0 || r < 0 || c >= n || r >= n) return null;
  // While swiping, only the middle of a cube counts, so diagonal moves don't clip its neighbours.
  if (!whole && Math.hypot(x - box.left - (c + 0.5) * size, y - box.top - (r + 0.5) * size) > size * 0.4) return null;
  return +$('tray').children[r * n + c].dataset.i;
}
function reach(i) {
  const p = swiping.path; if (i == null || i === p.at(-1)) return;
  if (i === p.at(-2)) p.pop(); else if (!p.includes(i) && neighbours(round.size)[p.at(-1)].includes(i)) p.push(i); else return;
  swiping.moved = true; setPath([...p]);
}
const running = () => round?.ready && round.since != null && !round.over;
$('tray').onpointerdown = (e) => {
  if (!running() || swiping || e.button) return;
  const i = tileAt(e.clientX, e.clientY, true); if (i == null) return;
  try { $('tray').setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  if (!round.path.length || $('tray').matches('.ok,.no,.old')) tapped = [];
  swiping = { id: e.pointerId, path: [i], x: e.clientX, y: e.clientY, moved: false }; round.typed = '';
  if (!tapped.length) setPath([i]);
};
$('tray').onpointermove = (e) => {
  if (e.pointerId !== swiping?.id || !running()) return;
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { // fast swipes skip ahead, so walk the line between two readings
    const steps = Math.ceil(Math.hypot(q.clientX - swiping.x, q.clientY - swiping.y) / 6);
    for (let k = 1; k <= steps; k++) reach(tileAt(swiping.x + (q.clientX - swiping.x) * k / steps, swiping.y + (q.clientY - swiping.y) * k / steps));
    swiping.x = q.clientX; swiping.y = q.clientY;
  }
};
$('tray').onpointerup = (e) => {
  if (e.pointerId !== swiping?.id) return;
  const { path, moved } = swiping; swiping = null; if (!running()) return;
  if (moved) { tapped = []; if (path.length > 1) enter(spelled(), path); else setPath([]); return; }
  const i = path[0], last = tapped.at(-1);
  if (i === last) { if (tapped.length > 1) { const p = tapped; tapped = []; round.path = p; return enter(spelled(), p); } tapped = []; }
  else if (tapped.includes(i)) tapped = tapped.slice(0, tapped.indexOf(i) + 1);
  else if (last != null && neighbours(round.size)[last].includes(i)) tapped = [...tapped, i];
  else tapped = [i];
  setPath([...tapped], true);
};
$('tray').onpointercancel = (e) => { if (e.pointerId === swiping?.id) { swiping = null; tapped = []; if (round) setPath([]); } };
$('enter').onclick = () => { if (running() && tapped.length > 1) { const p = tapped; tapped = []; round.path = p; enter(spelled(), p); } };
$('rotate').onclick = () => { if (!running()) return; round.turn = (round.turn + 1) % 4; tapped = []; round.path = []; clearFlash(); $('enter').hidden = true; layTray(); };
addEventListener('keydown', (e) => {
  if (view !== 'play' || !round?.ready || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') return pause();
  if (!running()) return;
  if (/^[a-z]$/i.test(e.key)) round.typed += e.key.toLowerCase();
  else if (e.key === 'Backspace' && round.typed) round.typed = round.typed.slice(0, -1);
  else if (e.key === 'Enter' && round.typed) { e.preventDefault(); return enter(round.typed, paths(round.board, round.typed, 1)[0] ?? []); }
  else return;
  e.preventDefault(); clearFlash(); tapped = []; round.path = paths(round.board, round.typed, 1)[0] ?? []; drawPath(); say(round.typed ? 'Press Enter' : '', round.typed);
});

function pause() {
  if (!round || round.over || $('paused').open) return;
  if (round.since != null) { round.played = elapsed(); round.since = null; }
  swiping = null; tapped = []; round.path = []; clearFlash(); drawPath(); say('');
  $('paused-note').textContent = round.secs ? `${clock(Math.max(0, Math.ceil((allowed() - round.played) / 1000)))} left. The board is hidden until you resume.` : 'The board is hidden until you resume.';
  $('tray').style.visibility = 'hidden'; show('paused');
}
function resume() { $('paused').close(); }
$('paused').addEventListener('close', () => { $('tray').style.visibility = ''; if (round && !round.over && round.ready) { round.since = performance.now(); $('tray').focus({ preventScroll: true }); } });
$('resume').onclick = resume; $('pause').onclick = pause;
document.addEventListener('visibilitychange', () => { if (document.hidden && view === 'play') pause(); });
$('stop').onclick = $('paused-end').onclick = () => finish();

async function finish() {
  if (!round || round.over) return;
  const r = round, last = swiping?.moved && spelled();
  if (last && judge(last, r, words) === 'ok') r.found.push({ w: last, t: Math.round(elapsed()), dx: 0, dy: 0 }); // time ran out mid-swipe on a good word, so it counts
  r.played = Math.round(Math.min(elapsed(), r.secs ? allowed() : Infinity)); r.since = null; r.over = true; swiping = null; tapped = []; clearFlash(); if ($('paused').open) $('paused').close();
  round = null;
  if (!r.found.length && r.played < 10000 && r.mode !== 'daily') return leave(); // nothing happened, so there is nothing to look at
  tone(523, 0, 0.12); tone(392, 0.12, 0.12); tone(262, 0.24, 0.25); buzz([30, 40, 30]);
  const all = [...r.all.values()].filter((w) => w.fam >= 0);
  const game = { id: r.id, mode: r.mode, day: r.day, focus: r.focus, size: r.size, secs: r.secs, min: r.min, skill: r.skill, board: r.board, found: r.found, tries: r.tries, played: r.played, bonus: r.bonus,
    rivals: r.count ? RIVALS.slice(0, r.count).map((name) => ({ name, words: rivalWords(all, r.played / 1000, r.skill) })) : undefined };
  games.unshift(game); review(game);
  try { await saveGames([game]); navigator.storage?.persist?.().catch(() => {}); } catch (e) { console.error(e); notice('This game could not be saved. Private browsing windows can’t save anything.'); }
}

// ---------- results ----------
let shown = null; // { game, m, advice, tab, layer, wide, only, word, tile }
function review(game) {
  const m = facts(game); shown = { from: view, game, m, advice: coach(m, before(game)), tab: 'coach', layer: 'all', wide: false, only: 'all', word: null, tile: null };
  go('review'); $('again').textContent = game.mode === 'daily' ? 'Play a round' : 'Play again'; drawReview(); $('panel').scrollTop = 0;
}
$('again').onclick = () => { const g = shown.game; if (g.mode === 'daily') return begin({ mode: 'round', size: 4, secs: 90, min: 3, rivals: 0 }); begin({ mode: g.mode, size: g.size, secs: g.secs, min: g.min, rivals: g.rivals?.length ?? 0, skill: g.skill, hints: g.focus ? !!DRILLS[g.focus]?.hints : setup.hints, focus: g.focus }); };
for (const b of $('tabs2').children) b.onclick = () => { shown.tab = b.dataset.v; shown.word = shown.tile = null; drawReview(); $('panel').scrollTop = 0; };
function drawReview() { for (const b of $('tabs2').children) b.setAttribute('aria-selected', b.dataset.v === shown.tab); ({ coach: drawCoach, words: drawWords, map: drawMap })[shown.tab](); drawBoard(); }

const LAYERS = { all: ['All words', 'fair', 'all'], found: ['You found', 'fairFound', 'found'], missed: ['You missed', 'fairMissed', 'missed'], starts: ['Word starts', 'fairStarts', 'starts'] };
const layerValues = (layer) => shown.m.tiles.map((t) => t[LAYERS[layer][shown.wide ? 2 : 1]]);
// One hue from white to deep rust. Letters turn white once the cube is dark enough.
const STOPS = [[255, 255, 255], [250, 205, 189], [240, 142, 115], [210, 80, 50], [138, 36, 16]];
const heat = (v, max) => { const x = (max ? v / max : 0) * 4, i = Math.min(3, Math.floor(x)); return STOPS[i].map((a, k) => Math.round(a + (STOPS[i + 1][k] - a) * (x - i))); };
const paint = (c, v, max) => { c.style.background = `rgb(${heat(v, max)})`; if (max && v / max > 0.66) c.style.color = '#fff'; };
function drawBoard() {
  const { game, m, tab, layer, word, tile } = shown, map = tab === 'map', values = map && layerValues(layer), max = map && Math.max(...values), w = word && m.all.find((x) => x.word === word);
  drawTray($('map'), game.board, 0, (t, i) => {
    const c = cube(map ? 'button' : 'div', t, map ? { type: 'button', onclick: () => pickTile(i), aria: { pressed: tile === i, label: `${t.toUpperCase()}, ${place(i, m.size)}: ${plural(values[i], 'word')}` } } : {});
    if (map) { paint(c, values[i], max); c.append(el('small', { textContent: values[i] })); }
    if (w && w.path.includes(i) && !map) c.classList.add('on'); if (tile === i) c.classList.add('ring');
    return c;
  });
  $('map').setAttribute('aria-label', 'The board'); trace($('map'), w ? w.path : [], 0);
  const line = $('word-line');
  if (w) line.replaceChildren(el('b', { textContent: w.word.toUpperCase() }), el('span', { textContent: `${plural(w.points, 'point')}${w.found ? ', you found it' : ''}` }), el('a', { href: `https://en.wiktionary.org/wiki/${w.word}#English`, target: '_blank', rel: 'noopener', textContent: 'What it means' }));
  else line.textContent = map ? 'Tap a letter to see the words that use it' : 'Tap any word to see it on the board';
}
function chip(word, note) {
  const w = shown.m.all.find((x) => x.word === word);
  return el('button', { type: 'button', className: `w${w?.found ? ' got' : ''}${w && w.fam < KNOWN ? ' rare' : ''}`, data: { w: word }, aria: { pressed: shown.word === word, label: `${word}${w?.found ? ', found' : ''}` }, onclick: () => pickWord(word) }, word, note && el('small', { textContent: note }));
}
function pickWord(word) { shown.word = shown.word === word ? null : word; if (shown.tab !== 'map') shown.tile = null; for (const c of $('tab-body').querySelectorAll('.w')) c.setAttribute('aria-pressed', c.dataset.w === shown.word); drawBoard(); }
const scope = () => el('div', { className: 'seg', role: 'group', aria: { label: 'Which words' } }, ...[[false, 'Everyday words'], [true, 'All words']].map(([v, name]) => el('button', { type: 'button', textContent: name, aria: { pressed: shown.wide === v }, onclick: () => { const y = $('panel').scrollTop; shown.wide = v; drawReview(); $('panel').scrollTop = y; } })));

function drawCoach() {
  const { game, m, advice } = shown, table = game.rivals && scores(game), top = table && Math.max(...table.map((s) => s.score));
  const describe = game.mode === 'daily' ? 'Daily board' : `${game.mode === 'survival' ? `Survival, lasted ${clock(Math.round(game.played / 1000))}` : game.secs ? clock(game.secs) : 'No time limit'}, ${game.size} × ${game.size}, ${game.min}+ letters`;
  const { focus } = advice, parts = [];
  parts.push(el('section', {}, el('small', { textContent: describe }), el('div', { className: 'result' }, el('div', {}, el('b', { textContent: m.score }), el('small', { textContent: m.score === 1 ? 'point' : 'points' })),
    el('div', {}, el('b', { textContent: game.found.length }), el('small', { textContent: `of ${m.all.length} words` })), el('div', {}, el('b', { textContent: `${Math.round(m.rate * 100)}%` }), el('small', { textContent: 'of everyday words' }))),
  advice.good && el('p', { className: 'good', textContent: advice.good }),
  focus && el('p', { textContent: `You were practicing ${focus.name}: you got ${focus.got} of ${focus.of} (${Math.round(focus.got / focus.of * 100)}%)${focus.old == null ? '.' : `, against ${Math.round(focus.old * 100)}% before.`}` })));
  if (table) parts.push(el('section', {}, el('h2', { textContent: table[0].score === top ? (table.filter((s) => s.score === top).length > 1 ? 'A tie for first' : 'You won') : `${table.find((s) => s.score === top).name} won` }),
    el('table', {}, el('tr', {}, ...['Player', 'Words', 'Unique', 'Points'].map((t) => el('th', { textContent: t }))), ...[...table].sort((a, b) => b.score - a.score).map((s) => el('tr', { className: s.you ? 'you' : '' }, ...[s.name, s.words, s.unique, s.score].map((t) => el('td', { textContent: t }))))), el('small', { textContent: 'Unique words count double. The other players are simulated.' })));
  parts.push(el('section', {}, el('h2', { textContent: advice.tips.length ? 'What would help most' : 'Nothing stood out' }), !advice.tips.length && el('p', { textContent: 'No clear weak spot this time. Try a bigger board or a longer shortest word.' }), ...advice.tips.map((t) => el('div', { className: 'tip' },
    el('h3', { textContent: t.title }), el('p', { textContent: t.why }), el('p', { textContent: t.how }),
    t.words.length ? el('div', { className: 'chips' }, ...t.words.map((w) => chip(w.word, w.from && `from ${w.from}`))) : null, t.tried && el('p', { className: 'fine', textContent: `You tried: ${t.tried.join(', ')}` }),
    el('p', { className: 'left', textContent: `About ${plural(t.left, 'point')} left on the board this way${t.usual != null ? `. You usually leave ${Math.round(t.usual)}` : ''}.` }),
    el('button', { type: 'button', className: 'wide', textContent: 'Practice this', onclick: () => practise(t.id) })))));
  const learn = worthLearning(m, words);
  if (learn.length) parts.push(el('section', {}, el('h2', { textContent: 'Worth remembering' }), el('p', { className: 'fine', textContent: 'You missed these less familiar words. They turn up on many boards, so each one pays off again.' }), el('div', { className: 'chips' }, ...learn.map((w) => chip(w.word)))));
  parts.push(lengthRows('Everyday words by length', m.lengths));
  parts.push(el('button', { type: 'button', className: 'plain danger', textContent: 'Delete this game', style: { 'justify-self': 'start', 'padding-inline': '0' }, onclick: () => ask('Delete this game?', 'It will no longer count toward your progress and advice.', 'Delete', async () => { games = games.filter((g) => g !== game); measured.delete(game.id); await deleteGames([game.id]).catch(console.error); leave(); }) }));
  $('tab-body').replaceChildren(...parts);
}
const lengthRows = (title, rows) => el('section', {}, el('h2', { textContent: title }), el('div', { className: 'rows' }, ...rows.filter((r) => r.fair).flatMap((r) => [el('span', { textContent: `${r.length}${r.length === 8 ? '+' : ''} letters` }), el('div', { className: 'meter', title: `${r.fairFound} of ${r.fair}` }, el('i', { style: { width: `${r.fairFound / r.fair * 100}%` } })), el('small', { textContent: `${r.fairFound} of ${r.fair}` })])));

function drawWords() {
  const { m, wide, only } = shown, pool = m.all.filter((w) => (wide || w.fam >= m.bar || w.found) && (only === 'all' || w.found === (only === 'found')));
  const top = [...m.all].sort((a, b) => b.points - a.points || b.fam - a.fam).slice(0, 8), fair = m.fair.filter((w) => !top.includes(w)).sort((a, b) => b.points - a.points || b.fam - a.fam).slice(0, 8), groups = new Map();
  for (const w of pool) (groups.get(w.word.length) ?? groups.set(w.word.length, []).get(w.word.length)).push(w);
  $('tab-body').replaceChildren(
    el('section', {}, el('h2', { textContent: 'Best words on this board' }), el('div', { className: 'chips' }, ...top.map((w) => chip(w.word, w.points))), fair.length ? el('p', { className: 'fine', textContent: 'And the best everyday ones' }) : null, el('div', { className: 'chips' }, ...fair.map((w) => chip(w.word, w.points)))),
    el('section', {}, el('h2', { textContent: 'Every word' }), scope(), el('div', { className: 'seg', role: 'group', aria: { label: 'Show' } }, ...[['all', 'Both'], ['missed', 'Missed'], ['found', 'Found']].map(([v, name]) => el('button', { type: 'button', textContent: name, aria: { pressed: only === v }, onclick: () => { const y = $('panel').scrollTop; shown.only = v; drawReview(); $('panel').scrollTop = y; } }))),
      el('p', { className: 'fine', textContent: `Yellow words are yours.${wide ? ' Slanted words are rare.' : ''}` }), !pool.length && el('p', { textContent: 'None.' })),
    ...[...groups].map(([n, list]) => el('section', {}, el('h3', { textContent: `${n} letters, ${plural(list[0].points, 'point')} each (${list.length})` }), el('div', { className: 'chips' }, ...list.map((w) => chip(w.word))))));
}

function drawMap() {
  const { game, m, layer, tile, wide } = shown, values = layerValues(layer), max = Math.max(...values), total = (wide ? m.all : m.fair).length;
  const all = layerValues('all'), mine = layerValues('found'), hot = all.indexOf(Math.max(...all)), at = (i) => `${game.board[i].toUpperCase()} at the ${place(i, m.size)}`.replace('at the middle', 'in the middle');
  const minis = el('div', { className: 'minis', role: 'group', aria: { label: 'What the map counts' } }, ...Object.entries(LAYERS).map(([k, [name]]) => { const v = layerValues(k), top = Math.max(...v); return el('button', { type: 'button', aria: { pressed: layer === k }, onclick: () => { const y = $('panel').scrollTop; shown.layer = k; shown.word = null; drawReview(); $('panel').scrollTop = y; } }, el('div', { className: 'mini', style: { 'grid-template-columns': `repeat(${m.size},1fr)` } }, ...v.map((x) => { const i = el('i'); paint(i, x, top); return i; })), name); }));
  const cold = all.map((v, i) => i).filter((i) => !mine[i] && all[i]).sort((a, b) => all[b] - all[a])[0];
  let list = null;
  if (tile != null) {
    const via = (wide ? m.all : m.fair).filter((w) => (layer === 'starts' ? w.starts : w.cells).includes(tile) && (layer === 'found' ? w.found : layer === 'missed' ? !w.found : true));
    list = el('section', {}, el('h2', { textContent: `${plural(via.length, 'word')} ${layer === 'starts' ? 'starting at' : 'using'} this ${game.board[tile] === 'qu' ? 'Qu' : game.board[tile].toUpperCase()}` }), el('div', { className: 'chips' }, ...via.map((w) => chip(w.word))));
  }
  $('tab-body').replaceChildren(el('section', {}, minis, el('div', { className: 'ramp', aria: { hidden: true } }, el('span', { textContent: 'No words' }), el('i', { style: { background: `linear-gradient(90deg,${STOPS.map((s) => `rgb(${s})`)})` } }), el('span', { textContent: plural(max, 'word') })), scope(), el('small', { textContent: 'Each map has its own scale, so compare the shapes.' })),
    ...(list ? [list] : []),
    el('section', {}, el('h2', { textContent: 'What the map shows' }), el('p', { textContent: `The busiest letter was the ${at(hot)}: ${all[hot]} of the ${total} ${wide ? '' : 'everyday '}words use it, and you found ${mine[hot]} of those.` }),
      cold != null && el('p', { textContent: `None of your words used the ${at(cold)}. ${all[cold] === 1 ? 'One word does.' : `${all[cold]} words do.`}` })));
}
function pickTile(i) { const y = $('panel').scrollTop; shown.tile = shown.tile === i ? null : i; shown.word = null; drawReview(); $('panel').scrollTop = y; $('map').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }

// ---------- progress ----------
function drawProgress() {
  const played = games.filter((g) => g.found.length), root = $('progress');
  if (!played.length) return root.replaceChildren(el('section', { className: 'empty' }, el('h2', { textContent: 'No games yet' }), el('p', { textContent: 'Play a round and your scores, your trouble words and your progress show up here.' })));
  const list = played.slice(0, 30).map(facts), ten = list.slice(0, 10), longest = played.flatMap((g) => g.found).reduce((a, f) => (f.w.length > a.length ? f.w : a), ''), parts = [];
  parts.push(el('div', { className: 'tiles' }, ...[[played.length, played.length === 1 ? 'game' : 'games'], [played.reduce((n, g) => n + g.found.length, 0), 'words found'], [longest.length, `letters in ${longest.toUpperCase()}`]].map(([v, t]) => el('div', {}, el('b', { textContent: v }), el('small', { textContent: t })))));
  if (list.length >= 2) parts.push(el('section', {}, el('h2', { textContent: 'Everyday words you found' }), lineChart([...list].reverse().map((m) => ({ v: Math.round(m.rate * 100), id: m.game.id }))), el('small', { textContent: `Last ${list.length} games. Bigger boards and shorter rounds bring it down.` })));
  const rows = new Map(); for (const m of ten) for (const l of m.lengths) { const r = rows.get(l.length) ?? rows.set(l.length, { length: l.length, fair: 0, fairFound: 0 }).get(l.length); r.fair += l.fair; r.fairFound += l.fairFound; }
  parts.push(lengthRows(ten.length > 1 ? `By length, last ${ten.length} games` : 'By length', [...rows.values()].sort((a, b) => a.length - b.length)));
  const keep = keepMissing(list);
  if (keep.length) parts.push(el('section', {}, el('h2', { textContent: 'Words you keep missing' }), el('div', { className: 'chips' }, ...keep.map((k) => el('span', { className: 'w', style: { display: 'inline-flex', 'align-items': 'center' } }, k.word, el('small', { textContent: `${k.seen - k.found} of ${k.seen}` })))), el('small', { textContent: 'How often you missed it, out of the boards it was on.' })));
  parts.push(el('section', { className: 'games' }, el('h2', { textContent: 'Games' }), el('div', {}, ...played.slice(0, 60).map((g) => el('button', { type: 'button', onclick: () => review(g) }, el('span', { textContent: `${g.mode === 'daily' ? 'Daily' : g.mode === 'survival' ? 'Survival' : g.secs ? clock(g.secs) : 'No limit'}, ${g.size} × ${g.size}${g.min > 3 ? `, ${g.min}+` : ''}` }), el('b', { textContent: scores(g)[0].score }), el('small', { textContent: new Date(g.id).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) }), el('small', { textContent: plural(g.found.length, 'word') }))))));
  root.replaceChildren(...parts);
}
/** A line of percentages, oldest first. Touch or point at it to read one game. */
function lineChart(data) {
  const W = 360, H = 150, L = 34, R = 44, T = 26, B = 8, top = Math.max(20, Math.ceil(Math.max(...data.map((d) => d.v)) / 20) * 20), x = (i) => L + (W - L - R) * i / (data.length - 1), y = (v) => H - B - (H - T - B) * v / top, out = el('output', { hidden: true }), cross = svg('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' }), dot = svg('circle', { class: 'dot', r: 5, visibility: 'hidden' }), last = data.length - 1;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': `Share of everyday words found, from ${data[0].v}% to ${data[last].v}% over ${data.length} games` },
    ...[0, top / 2, top].flatMap((v) => { const t = svg('text', { x: 0, y: y(v) + 4 }); t.textContent = `${v}%`; return [svg('line', { class: 'grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }), t]; }),
    svg('polyline', { class: 'line', points: data.map((d, i) => `${x(i)},${y(d.v)}`).join(' ') }), svg('circle', { class: 'dot', r: 5, cx: x(last), cy: y(data[last].v) }), cross, dot);
  const end = svg('text', { class: 'end', x: x(last) + 9, y: y(data[last].v) + 5 }); end.textContent = `${data[last].v}%`; s.append(end);
  const point = (i) => { for (const [e, a] of [[cross, { x1: x(i), x2: x(i) }], [dot, { cx: x(i), cy: y(data[i].v) }]]) { for (const k in a) e.setAttribute(k, a[k]); e.setAttribute('visibility', 'visible'); } out.hidden = false; out.style.left = `${Math.max(18, Math.min(82, x(i) / W * 100))}%`; out.replaceChildren(el('b', { textContent: `${data[i].v}%` }), ` ${new Date(data[i].id).toLocaleDateString([], { month: 'short', day: 'numeric' })}`); now = i; };
  let now = last; const hide = () => { out.hidden = true; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
  s.onpointermove = s.onpointerdown = (e) => { const b = s.getBoundingClientRect(); point(Math.max(0, Math.min(last, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * last)))); };
  s.onpointerleave = hide; s.onblur = hide; s.onfocus = () => { if (s.matches(':focus-visible')) point(last); }; s.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); point(Math.max(0, Math.min(last, now + d))); } };
  return el('div', { className: 'chart' }, s, out);
}

// ---------- settings ----------
$('open-settings').onclick = () => { offerUpdate(); show('settings'); };
const sizes = [85, 92, 100, 110, 120, 135];
function textSize(step = 0) {
  let i = sizes.indexOf(+saved.get('textSize')); if (i < 0) i = 2;
  i = Math.max(0, Math.min(sizes.length - 1, i + step)); if (step) saved.set('textSize', sizes[i]);
  document.documentElement.style.setProperty('--ui', sizes[i] / 100);
  const [less, out, more] = $('text-size').lastElementChild.children; out.textContent = `${sizes[i]}%`; less.disabled = i === 0; more.disabled = i === sizes.length - 1;
}
$('text-size').lastElementChild.children[0].onclick = () => textSize(-1); $('text-size').lastElementChild.children[2].onclick = () => textSize(1); textSize();
for (const k of ['sound', 'buzz']) { $(k).checked = on(k); $(k).onchange = () => { saved.set(k, $(k).checked ? 'on' : 'off'); if (k === 'sound') tone(523); else buzz(20); }; }
$('buzz-row').hidden = !navigator.vibrate;
$('backup').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'rattle', version: 1, games })], { type: 'application/json' })), download: `rattle-${today()}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
$('restore').onclick = () => $('restore-file').click();
/** Checks a game from a file, because a damaged one would break every screen that adds up games. */
function sound(g) {
  const time = (x) => Number.isFinite(x?.t) && typeof x.w === 'string' && /^[a-z]{2,}$/.test(x.w);
  return g && Number.isFinite(g.id) && ['round', 'survival', 'daily'].includes(g.mode) && [4, 5, 6].includes(g.size) && [3, 4, 5, 6].includes(g.min) && Number.isFinite(g.secs) && Number.isFinite(g.played) && Array.isArray(g.board) && g.board.length === g.size ** 2 && g.board.every((t) => /^([a-z]|qu)$/.test(t))
    && Array.isArray(g.found) && g.found.every(time) && Array.isArray(g.tries) && g.tries.every(time) && (g.rivals == null || (Array.isArray(g.rivals) && g.rivals.every((r) => typeof r?.name === 'string' && Array.isArray(r.words) && r.words.every((w) => typeof w === 'string'))));
}
$('restore-file').onchange = async () => {
  const f = $('restore-file').files[0]; $('restore-file').value = ''; if (!f) return; $('settings').close();
  try {
    const d = JSON.parse(await f.text()); if (d.app !== 'rattle' || !Array.isArray(d.games) || !d.games.every(sound)) throw new Error('not a Rattle file');
    const have = new Set(games.map((g) => g.id)), fresh = d.games.filter((g) => !have.has(g.id)); await saveGames(fresh); games = await readGames();
    notice(fresh.length ? `${plural(fresh.length, 'game')} added.` : 'You already have every game in that file.', 8); go(view, false);
  } catch (e) { console.warn(e); notice('That file could not be opened. Choose one saved by Rattle.', 8); }
};
$('erase').onclick = () => ask('Erase all games?', `This removes ${plural(games.length, 'game')} and all advice based on them. It can’t be undone.`, 'Erase', async () => { await deleteGames().catch(console.error); games = []; measured.clear(); $('settings').close(); if (view === 'review') leave(); else go(view, false); });

// ---------- installing ----------
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const phone = iphone || /Android/.test(navigator.userAgent);
let installEvent, installDone = installed;
function offerInstall() { $('install-strip').hidden = installDone || !(phone || installEvent); $('install-now').hidden = !installEvent; $('install-steps').hidden = !!installEvent; }
function installHelp() {
  $('install-steps').replaceChildren(...(iphone ? ['Open this page in Safari, if it isn’t already.', 'Tap the Share button.', 'Scroll down and tap Add to Home Screen, then Add.', 'Open Rattle from its new icon.']
    : ['Open this page in Chrome, if it isn’t already.', 'Tap the ⋮ menu.', 'Tap Install app, or Add to Home screen and then Install.', 'Open Rattle from its new icon.']).map((textContent) => el('li', { textContent })));
  $('install-note').textContent = iphone ? 'Install before you start playing. iPhones keep the installed app’s games separate from Safari’s.' : 'You get an icon that opens full screen and works without a signal.';
  offerInstall(); show('install-help');
}
async function install() {
  if (!installEvent) return installHelp();
  const e = installEvent; installEvent = null; // the browser allows each offer to be used once
  $('install-help').close(); e.prompt(); if ((await e.userChoice).outcome === 'accepted') installDone = true;
  offerInstall();
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; offerInstall(); });
addEventListener('appinstalled', () => { installDone = true; $('install-help').close(); offerInstall(); notice('Installed. Open Rattle from its new icon.', 10); });
$('install-strip').onclick = $('install-now').onclick = install;

// ---------- updates ----------
let registration, checkedAt = Date.now(), updating = false;
function offerUpdate(text) {
  const ready = !!registration?.waiting && !!navigator.serviceWorker.controller;
  $('update-strip').hidden = !ready; $('version').textContent = text ?? `Version ${APP}${ready ? '. An update is ready' : ''}`;
  $('update').textContent = ready ? 'Install update' : 'Check for updates'; $('update').hidden = !registration;
}
function installUpdate() { updating = true; $('update-strip').textContent = 'Updating…'; registration.waiting?.postMessage('update'); }
$('update-strip').onclick = installUpdate;
$('update').onclick = async () => {
  if (registration.waiting) return installUpdate();
  offerUpdate('Checking…'); $('update').disabled = true;
  try {
    checkedAt = Date.now(); await registration.update();
    const next = registration.installing;
    if (next) {
      offerUpdate('Downloading the update…');
      await new Promise((ok) => { const see = () => { if (next.state !== 'installing') ok(); }; next.addEventListener('statechange', see); see(); });
      offerUpdate(next.state === 'redundant' ? 'The download failed. Try again.' : undefined);
    } else offerUpdate(registration.waiting ? undefined : `Version ${APP} is the latest`);
  } catch { offerUpdate('Couldn’t check. Are you online?'); }
  $('update').disabled = false;
};
async function workOffline() {
  if (!('serviceWorker' in navigator)) return;
  try {
    registration = await navigator.serviceWorker.register('sw.js');
    if (!registration) return;
    const follow = (sw) => sw?.addEventListener('statechange', () => offerUpdate());
    follow(registration.installing); registration.addEventListener('updatefound', () => follow(registration.installing));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checkedAt > 36e5) { checkedAt = Date.now(); registration.update().catch(() => {}); } });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) location.reload(); });
    offerUpdate();
  } catch (e) { console.warn(e); }
}

// ---------- start ----------
go('home', false); offerInstall(); workOffline();
try { games = await readGames(); } catch (e) { console.error(e); notice('Your games can’t be saved here. Private browsing windows can’t save anything; use a normal one.'); }
try {
  const r = await fetch('words.txt'); if (!r.ok) throw new Error(r.status);
  words = new Words(await r.text()); if (view === 'home') drawHome(); if (view === 'progress') drawProgress();
} catch (e) { console.error(e); notice('The word list didn’t load. Check your connection and open Rattle again.'); }
if (saved.get('version') && +saved.get('version') !== APP) notice(`Updated to version ${APP}.`, 8);
saved.set('version', APP);
if (location.hash === '#install' && !installed) installHelp();
