// Offline-first service worker for Habit Tracker.
// Flutter's loader registers this script and activates new versions.
const BUILD_ID = '42439ddb40dd92ff';
const CACHE = `habit-tracker-${BUILD_ID}`;
const PRECACHE = [
  "./",
  "index.html",
  "manifest.json",
  "favicon.png",
  "flutter_bootstrap.js",
  "flutter.js",
  "main.dart.js",
  "version.json",
  "sqlite3.wasm",
  "drift_worker.js",
  "icons/Icon-192.png",
  "icons/Icon-512.png",
  "icons/Icon-maskable-192.png",
  "icons/Icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "canvaskit/canvaskit.js",
  "canvaskit/canvaskit.wasm",
  "canvaskit/chromium/canvaskit.js",
  "canvaskit/chromium/canvaskit.wasm",
  "assets/AssetManifest.bin",
  "assets/AssetManifest.bin.json",
  "assets/FontManifest.json",
  "assets/NOTICES",
  "assets/assets/emoji/emoji.tsv",
  "assets/assets/fonts/DCEmoji.ttf",
  "assets/assets/fonts/JetBrainsMono-400.ttf",
  "assets/assets/fonts/JetBrainsMono-500.ttf",
  "assets/assets/fonts/JetBrainsMono-600.ttf",
  "assets/assets/fonts/JetBrainsMono-700.ttf",
  "assets/assets/fonts/Lucide.ttf",
  "assets/assets/fonts/PlusJakartaSans-400.ttf",
  "assets/assets/fonts/PlusJakartaSans-500.ttf",
  "assets/assets/fonts/PlusJakartaSans-600.ttf",
  "assets/assets/fonts/PlusJakartaSans-700.ttf",
  "assets/assets/fonts/PlusJakartaSans-800.ttf",
  "assets/assets/fonts/Vazirmatn-400.ttf",
  "assets/assets/fonts/Vazirmatn-500.ttf",
  "assets/assets/fonts/Vazirmatn-600.ttf",
  "assets/assets/fonts/Vazirmatn-700.ttf",
  "assets/assets/fonts/Vazirmatn-800.ttf",
  "assets/assets/icon/app_icon_256.png",
  "assets/fonts/MaterialIcons-Regular.otf",
  "assets/fonts/fallback/Roboto-Regular.ttf",
  "assets/packages/material_ui/shaders/ink_sparkle.frag",
  "assets/shaders/ink_sparkle.frag",
  "assets/shaders/stretch_effect.frag"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: 'reload' }));
          } catch (e) {
            // A single optional asset failing must not block installation.
            console.warn('Precache failed', url, e);
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith('habit-tracker-') && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('./', self.location.href).pathname)) return;

  // App navigations: try the network for the freshest shell, fall back to the
  // cached index while offline. The cache name changes with each build.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE);
            cache.put(new URL('./index.html', self.location.href).href, response.clone());
          }
          return response;
        } catch (_) {
          const cached =
            (await caches.match(request)) ||
            (await caches.match(new URL('./index.html', self.location.href).href));
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  // Database and worker scripts must stay in sync with the current build.
  if (url.pathname.endsWith('/sqlite3.wasm') || url.pathname.endsWith('/drift_worker.js')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      })(),
    );
    return;
  }

  // Everything else same-origin: cache-first, then network, then cache.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (_) {
        const fallback = await cache.match(new URL('./index.html', self.location.href).href);
        return fallback || Response.error();
      }
    })(),
  );
});
