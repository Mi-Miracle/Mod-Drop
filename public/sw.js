// Service worker Mod Drop: пуш-сповіщення і «Поділитися → Mod Drop» (Android).
// Сторінки й файли не кешуються — панель завжди свіжа після оновлення програми.
const SHARE_CACHE = 'md-share';
const IOS = /iPhone|iPad|iPod/.test(self.navigator.userAgent);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// ── пуш ──
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Mod Drop', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    // якщо панель відкрита й перед очима — вона сама покаже сповіщення всередині.
    // На iPhone показуємо завжди: Safari вимикає пуші сайтам, які «мовчать».
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!IOS && wins.some(w => w.visibilityState === 'visible' && w.focused)) return;
    await self.registration.showNotification(d.title || 'Mod Drop', {
      body: d.body || '',
      icon: '/assets/icons/icon-192.png',
      badge: '/assets/icons/badge-96.png',
      tag: d.tag || undefined,
      renotify: !!d.tag,
      image: d.image || undefined,
      data: { url: d.url || '/' },
      timestamp: Date.now(),
    });
  })());
});

// браузер іноді сам міняє підписку (закінчився строк, оновився сервіс пушів) — без цього сповіщення «самі вимикались»
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    try {
      const key = e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey;
      const sub = e.newSubscription || (key ? await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }) : null);
      if (!sub) return;
      await fetch('/api/push/resubscribe', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sub: sub.toJSON(), old: e.oldSubscription ? e.oldSubscription.endpoint : '' }) });
    } catch (err) { /* панель відновить підписку сама під час наступного відкриття */ }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find(x => new URL(x.url).origin === self.location.origin);
    if (w) { await w.focus(); if (url.includes('#')) w.postMessage({ md: 'goto', hash: new URL(url).hash }); return; }
    await self.clients.openWindow(url);
  })());
});

// ── «Поділитися» з інших застосунків (Android) ──
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== self.location.origin || u.pathname !== '/share') return;
  e.respondWith((async () => {
    try {
      const fd = await e.request.formData();
      const cache = await caches.open(SHARE_CACHE);
      const file = fd.get('file');
      const meta = { title: fd.get('title') || '', text: fd.get('text') || '', url: fd.get('url') || '', at: Date.now(), file: null };
      if (file && typeof file === 'object' && file.size) {
        meta.file = { name: file.name || 'shared', type: file.type || 'application/octet-stream' };
        await cache.put('/__share/file', new Response(file, { headers: { 'Content-Type': meta.file.type } }));
      }
      await cache.put('/__share/meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
    } catch (err) { /* нічого: просто відкриємо панель */ }
    return Response.redirect('/?share=1', 303);
  })());
});
