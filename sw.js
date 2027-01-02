/* Service worker: تثبيت التطبيق + إشعارات الويب + فتح التطبيق من غير نت.
   الشبكة الأول دايمًا (no-store) عشان أحدث نسخة توصل على طول،
   وبنحتفظ بنسخة من الصفحة الأساسية عشان لو النت قطع التطبيق يفتح بالشكل بس من غير بيانات. */
const SHELL_CACHE = 'lyon-shell-v133';
const SHELL_KEEP = [SHELL_CACHE];
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './assets/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    try {
      const c = await caches.open(SHELL_CACHE);
      await Promise.all(SHELL_FILES.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    } catch (err) { }
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try {
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => SHELL_KEEP.indexOf(k) < 0).map((k) => caches.delete(k)));
    } catch (err) { }
    try { await self.clients.claim(); } catch (err) { }
  })());
});

function shellUrl() { try { return new URL('./index.html', self.registration.scope).href; } catch (e) { return './index.html'; } }

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u;
  try { u = new URL(req.url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;           // الـAPI وGitHub بره الكاش خالص
  if (u.pathname.indexOf('/api') === 0) return;

  const isDoc = req.mode === 'navigate' || String(req.headers.get('accept') || '').indexOf('text/html') >= 0;

  if (isDoc) {
    e.respondWith((async () => {
      try {
        const r = await fetch(req, { cache: 'no-store' });
        if (r && r.ok) {
          try { const c = await caches.open(SHELL_CACHE); await c.put(shellUrl(), r.clone()); } catch (err) { }
        }
        return r;
      } catch (err) {
        const m = await caches.match(shellUrl());
        if (m) return m;
        throw err;
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r && r.ok && r.type === 'basic') {
        try { const c = await caches.open(SHELL_CACHE); await c.put(req, r.clone()); } catch (err) { }
      }
      return r;
    } catch (err) {
      const m2 = await caches.match(req);
      if (m2) return m2;
      throw err;
    }
  })());
});

/* ===== إشعارات الويب ===== */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) {
    try { d = { body: e.data.text() }; } catch (e2) { d = {}; }
  }
  const title = d.title || 'Lyon Aim';
  const opts = {
    body: d.body || '',
    icon: './assets/icons/icon-192.png',
    badge: './assets/icons/icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'lyonaim',
    data: { url: d.url || './' },
    vibrate: [90, 40, 90]
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil((async () => {
    const base = String(url).split('#')[0];
    let list = [];
    try { list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); } catch (err) { }
    for (const c of list) {
      if (String(c.url).indexOf(base) === 0) {
        try { await c.focus(); } catch (err) { }
        if (c.navigate) { try { await c.navigate(url); } catch (err) { } }
        return;
      }
    }
    if (self.clients.openWindow) { try { await self.clients.openWindow(url); } catch (err) { } }
  })());
});
