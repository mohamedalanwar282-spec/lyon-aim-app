/* Service worker: مطلوب عشان كروم على أندرويد يعرض «تثبيت التطبيق».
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
