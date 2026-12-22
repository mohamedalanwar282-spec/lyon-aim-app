/* Service worker بسيط: مطلوب عشان كروم على أندرويد يعرض «تثبيت التطبيق».
   بيشتغل network-first من غير أي كاش — يعني التحديثات بتوصل فورًا ومفيش نسخة قديمة. */
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(fetch(req).catch(() => caches.match(req)));
});
