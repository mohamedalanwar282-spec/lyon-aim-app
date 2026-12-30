/* Service worker: مطلوب عشان كروم على أندرويد يعرض «تثبيت التطبيق»، وكمان بيستقبل إشعارات الويب.
   network-first من غير أي كاش. أي طلب لصفحة (navigation) بيتجاب من الشبكة بـ no-store
   عشان أحدث نسخة توصل على طول ومفيش صفحة قديمة ملزوقة. */
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try {
      const ks = await caches.keys();
      await Promise.all(ks.map((k) => caches.delete(k)));
    } catch (err) { }
    try { await self.clients.claim(); } catch (err) { }
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const isDoc = req.mode === 'navigate' || String(req.headers.get('accept') || '').indexOf('text/html') >= 0;
  e.respondWith(fetch(req, isDoc ? { cache: 'no-store' } : undefined).catch(() => caches.match(req)));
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
