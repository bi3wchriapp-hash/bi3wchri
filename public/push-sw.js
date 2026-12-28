// Added to the app's service worker (see importScripts in vite.config.js): shows phone notifications
// and opens the right page when one is tapped. The text comes ready in the member's language (worker/push.js).
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {} } catch (_) {}
  e.waitUntil(self.registration.showNotification(p.t || 'SoukMR', {
    body: p.b || '', tag: p.g || 'soukmr', renotify: true, lang: p.l || 'ar', dir: p.d || 'auto',
    icon: '/icon-192.png', badge: '/badge-96.png', data: { u: p.u || '/' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  // Only pages of this site.
  let u; try { u = new URL((e.notification.data && e.notification.data.u) || '/', self.location.origin) } catch (_) { u = new URL('/', self.location.origin) }
  if (u.origin !== self.location.origin) u = new URL('/', self.location.origin);
  e.waitUntil((async () => {
    const L = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => { const q = new URL(c.url).pathname; return q === '/' || /^\/(ar|fr|en|de|es|ff|wo)\/?$/i.test(q) });
    const c = L.find(x => x.focused) || L.find(x => x.visibilityState === 'visible') || L[0];
    if (c) { let w = c; try { w = (await c.focus()) || c } catch (_) {} w.postMessage({ type: 'soukmr-open', hash: u.hash }); return }
    await self.clients.openWindow(u.pathname + u.hash);
  })());
});
