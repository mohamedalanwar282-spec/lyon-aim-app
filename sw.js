/* Lyon Aim — Service Worker self-destruct.
   التطبيق مبقاش بيستخدم Service Worker (كان بيخلي الأجهزة تعلق على نسخة قديمة).
   الملف ده فاضل على نفس المسار عشان أي جهاز عنده نسخة قديمة يمسحها ويجيب النسخة الجديدة. */
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch (e) { /* ignore */ }
    try { await self.registration.unregister(); } catch (e) { /* ignore */ }
    try {
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((c) => { try { c.navigate(c.url); } catch (e) { /* ignore */ } });
    } catch (e) { /* ignore */ }
  })());
});

/* لو لسه بيتحكم في أي طلب: يروح للشبكة على طول، ومن غير كاش. */
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request, { cache: 'no-store' }).catch(() => new Response('', { status: 504 })));
});
