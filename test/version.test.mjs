import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const root = new URL('../app/', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
test('the version shown in the app is the one the service worker installs', () => {
  assert.equal(read('app.js').match(/const APP = (\d+);/)[1], read('sw.js').match(/rattle-app-(\d+)'/)[1]);
});
test('every app file is kept for offline use, and nothing that does not exist', () => {
  const sw = read('sw.js'), listed = sw.match(/SHELL = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1)).filter((s) => s !== './');
  for (const f of listed) assert.ok(fs.existsSync(new URL(f, root)), f);
  for (const f of fs.readdirSync(root, { recursive: true })) if (/\.(js|css|wasm|woff2)$/.test(f) && f !== 'sw.js') assert.ok(listed.includes(f), f);
});
