// Keeps finished games on this device.
const open = () => new Promise((ok, no) => { const r = indexedDB.open('rattle', 1); r.onupgradeneeded = () => r.result.createObjectStore('games', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db; const store = async (mode) => { db ??= open(); const t = (await db).transaction('games', mode); return [t.objectStore('games'), new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); })]; };
/** All games, newest first. */
export async function readGames() { const [s] = await store('readonly'); return new Promise((ok, no) => { const r = s.getAll(); r.onsuccess = () => ok(r.result.sort((a, b) => b.id - a.id)); r.onerror = () => no(r.error); }); }
export async function saveGames(games) { const [s, done] = await store('readwrite'); for (const g of games) s.put(g); return done; }
export async function deleteGames(ids) { const [s, done] = await store('readwrite'); if (ids) for (const id of ids) s.delete(id); else s.clear(); return done; }
