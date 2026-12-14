// MyPaperDay offline support: pages network-first with a cached fallback, build assets cache-first.
const CACHE = 'tackday-v7';
const PHOTOS = 'tackday-photos-v1';
const SHELL = ['/today', '/month', '/diary', '/desk', '/journal', '/focus', '/manifest.webmanifest', '/icons/192', '/icons/512'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Month photos: keep each one once seen, so the calendar stays pictured offline.
  if (url.hostname === 'images.unsplash.com') {
    e.respondWith(
      caches.open(PHOTOS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      }))),
    );
    return;
  }
  if (url.origin !== location.origin) return;
  // accounts, sync and the daily feeds always go to the network
  if (url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      })),
    );
    return;
  }

  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok && (req.mode === 'navigate' || url.pathname.startsWith('/_next/'))) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('/month'))),
  );
});

// Reminders sent by the server arrive here, even with MyPaperDay closed.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  const med = d.kind === 'med';
  e.waitUntil(self.registration.showNotification(d.title || 'MyPaperDay', {
    body: d.body || '', tag: d.tag, icon: '/icons/192', badge: '/icons/192',
    data: { url: d.url || '/today', id: d.id, text: d.text, kind: d.kind },
    // a medicine stays on screen until answered, with its two buttons
    requireInteraction: med, renotify: med,
    actions: med ? [{ action: 'taken', title: 'Taken' }, { action: 'snooze', title: 'Snooze 10 min' }] : [],
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  const url = data.url || '/today';
  // Taken / Snooze on a medicine reminder: answered without opening the app
  if (data.kind === 'med' && (e.action === 'taken' || e.action === 'snooze')) {
    e.waitUntil(
      fetch('/api/meds/dose', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: data.id, action: e.action, text: data.text }) })
        .catch(() => {})
        .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
        .then(list => list.forEach(c => c.postMessage({ type: 'med-dose', id: data.id, action: e.action }))),
    );
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => new URL(c.url).origin === location.origin);
    if (open) { open.focus(); return open.navigate(url); }
    return self.clients.openWindow(url);
  }));
});
