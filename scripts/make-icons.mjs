// Draws the app icons: four letter cubes in a tray. Needs Playwright: node scripts/make-icons.mjs
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const cube = (x, y, turn, fill, letter) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-17" y="-17" width="34" height="34" rx="7" fill="${fill}"/><path d="${letter}" fill="none" stroke="#0d2a30" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const R = 'M-6 9V-9H2a5 5 0 0 1 0 10H-6M1 1L7 9', A = 'M-8 9L0 -9L8 9M-5 3H5', T = 'M-8 -9H8M0 -9V9';
const art = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%"><rect width="100" height="100" fill="#0f3f47"/><g transform="translate(50 50) scale(${1 - pad}) translate(-50 -50)">${cube(30, 30, 0, '#fff', R)}${cube(69, 30, -6, '#fff', A)}${cube(31, 69, 5, '#fff', T)}${cube(70, 70, 9, '#ffc83d', T)}</g></svg>`;
const b = await chromium.launch();
for (const [name, size, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 0.22], ['apple-touch-icon', 180, 0.05]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0">${art(pad)}`);
  await p.screenshot({ path: new URL(`../app/icons/${name}.png`, import.meta.url).pathname });
}
await b.close();
