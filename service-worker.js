const scope = self.registration.scope;
const prefix = 'sesion-putting:' + scope + ':';
const cacheName = prefix + 'v7';
const index = new URL('./index.html', scope).href;
const assets = new Set([
  './index.html', './styles.css', './app.js', './manifest.json',
  './apple-touch-icon.png', './icon-192.png', './icon-512.png', './guia.png'
].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(Array.from(assets, url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.search = '';
  const isStartPage = request.mode === 'navigate' && (url.href === scope || url.href === index);
  if (!isStartPage && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(isStartPage ? index : url.href) || await fetch(request);
  })());
});
