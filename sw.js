const CACHE_NAME = 'jp30-cache-v17';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './assets/icon.svg',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './data/syllabus.json',
  './js/app.js',
  './js/clinicPetController.js',
  './js/petData.js',
  './js/clinicStoryData.js',
  './js/habitController.js',
  './js/mnemonicMedia.js',
  './js/mnemonicFeedbackController.js',
  './js/playerController.js',
  './js/townController.js',
  './js/battleController.js',
  './js/printController.js',
  './js/storage.js',
  './js/speech.js',
  './js/promptBuilder.js',
  './js/adventurer.js',
  './js/quiz.js',
  './js/iconMapper.js',
  './js/sfx.js',
  './js/town.js',
  './js/battle.js',
  './js/vocabExtend.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => {
              // 略過單一資源快取失敗，避免整個 Service Worker 安裝中斷
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.status === 200) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const networkResponse = await networkPromise;
  return networkResponse || new Response('Offline', { status: 503, statusText: 'Offline' });
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (response && response.ok && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if (shell) return shell;
    }
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  } finally {
    clearTimeout(timeoutId);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  // 略過無結尾斜線的導覽轉址路徑（交由瀏覽器原生處理 GitHub Pages 301）
  if (request.mode === 'navigate' && !path.endsWith('/') && !path.endsWith('.html')) return;

  if (path.includes('/data/') || path.includes('/assets/')) {
    event.respondWith(staleWhileRevalidate(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});
