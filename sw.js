// Service worker TBS TRANS: membuat aplikasi bisa dipasang & terbuka lebih cepat.
// Data (Apps Script) TIDAK pernah disimpan di sini.
const V = 'tbs-v17';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.hostname.indexOf('script.google') >= 0 || u.hostname.indexOf('googleusercontent') >= 0) return;
  // halaman: ambil yang terbaru, jika lambat/offline pakai simpanan
  if (r.mode === 'navigate' || u.pathname.endsWith('/config.js')) {
    e.respondWith(new Promise(res => {
      let done = false;
      const t = setTimeout(() => caches.match(r, { ignoreSearch: true }).then(c => { if (c && !done) { done = true; res(c); } }), 2500);
      fetch(r, { cache: 'no-cache' }).then(n => {
        const cp = n.clone(); caches.open(V).then(c => c.put(r, cp));
        clearTimeout(t); if (!done) { done = true; res(n); }
      }).catch(() => caches.match(r, { ignoreSearch: true }).then(c => { clearTimeout(t); if (!done) { done = true; res(c || Response.error()); } }));
    }));
    return;
  }
  // file pendukung (ikon, library, font): pakai simpanan lalu perbarui di belakang
  e.respondWith(caches.open(V).then(c => c.match(r).then(hit => {
    const net = fetch(r).then(n => { if (n && (n.ok || n.type === 'opaque')) c.put(r, n.clone()); return n; }).catch(() => hit);
    return hit || net;
  })));
});
