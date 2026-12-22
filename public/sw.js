// Service worker: lets the installed app open without internet.
//
// v2 replaces v1, which served every non-page file (the manifest and icons
// included) from its cache forever, so an updated manifest never reached the
// phone. All caches of other versions are deleted.
const CACHE_NAME = 'food-diary-shell-v2';
const APP_ROOT = '/food-diary/';

// Paths of the build files (/assets/...) a page uses, e.g. "assets/index-abc.js".
const assetPaths = (html) => Array.from(new Set(Array.from(html.matchAll(/assets\/[^"'\s)]+/g), (match) => match[0])));

// Saves the page and the build files it uses, and removes build files of
// older app versions, so old versions do not pile up after each update.
async function storePage(cache, html) {
  const used = assetPaths(html);
  await Promise.all(used.map(async (path) => {
    const url = APP_ROOT + path;
    if (!(await cache.match(url))) {
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response);
    }
  }));
  const keys = await cache.keys();
  await Promise.all(keys.map((request) => {
    const path = new URL(request.url).pathname;
    const index = path.indexOf('assets/');
    if (index === -1) return undefined;
    return used.includes(path.slice(index)) ? undefined : cache.delete(request);
  }));
}

const deleteOtherCaches = () => caches.keys().then((keys) =>
  Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))));

self.addEventListener('install', (event) => {
  // Store everything needed offline right away, in this version's own cache.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(APP_ROOT);
    if (!response.ok) return;
    const html = await response.clone().text();
    await cache.put(APP_ROOT, response);
    await storePage(cache, html);
  })().catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(deleteOtherCaches());
  self.clients.claim();
});

// Looks only in this version's cache, never in caches of older versions.
const fromCache = (request) => caches.open(CACHE_NAME).then((cache) => cache.match(request));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Pages: network first, the saved copy only without internet.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil((async () => {
            const cache = await caches.open(CACHE_NAME);
            const html = await copy.clone().text();
            await cache.put(APP_ROOT, copy);
            await storePage(cache, html);
            await deleteOtherCaches();
          })().catch(() => undefined));
        }
        return response;
      }).catch(() => fromCache(APP_ROOT).then((cached) => cached || Response.error()))
    );
    return;
  }

  // Build files under /assets/ have the content hash in their name and never
  // change, so they are served from the cache first.
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      fromCache(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return response;
        });
      })
    );
    return;
  }

  // Everything else (manifest, icons) keeps its name between versions, so it
  // comes from the network first; the saved copy is only for working offline.
  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    }).catch(() => fromCache(request).then((cached) => cached || Response.error()))
  );
});
