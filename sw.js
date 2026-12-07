/* sw.js — keeps a copy of A Bizarre Heist so it opens without internet.
   Network first: online you always get the newest version (and the copy is refreshed);
   offline, or when the network hangs, the saved copy is used and the game runs solo.
   Only the game's own files and three.js are handled; online-play traffic is left alone. */
const CACHE = 'abh-v1';
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js';
const mine = url => url.origin === self.location.origin || url.href === THREE;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch('./index.html', { cache: 'no-cache' });
      if (!res.ok) return;
      const html = await res.clone().text();
      await c.put('./index.html', res.clone());
      await c.put('./', res);
      const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
      await Promise.all(srcs.map(async s => {
        try {
          const u = new URL(s, self.location.href);
          if (!mine(u)) return;
          const r = await fetch(u.href, { mode: u.origin === self.location.origin ? 'same-origin' : 'cors', cache: 'no-cache' });
          if (r.ok) await c.put(u.href, r);
        } catch (err) { }
      }));
    } catch (err) { }
  })().then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!mine(url)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await Promise.race([
        fetch(req),
        new Promise((_, no) => setTimeout(() => no(new Error('slow')), 6000))
      ]);
      if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) c.put(req, res.clone()).catch(() => { });
      return res;
    } catch (err) {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') { const page = await c.match('./index.html'); if (page) return page; }
      return Response.error();
    }
  })());
});
