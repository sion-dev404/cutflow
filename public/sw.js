// 오프라인에서도 열리도록 앱 파일을 보관
const CACHE = 'cutflow-v1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './icon.svg', './manifest.webmanifest']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.url.startsWith('blob:')) return;
  const url = new URL(r.url);
  const isFont = url.host.includes('fonts.g');
  if (url.origin !== location.origin && !isFont) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cl = res.clone(); caches.open(CACHE).then(c => c.put(r, cl)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const cl = res.clone(); caches.open(CACHE).then(c => c.put(r, cl)); }
    return res;
  })));
});
