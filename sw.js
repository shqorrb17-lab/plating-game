// 오프라인 캐시: "인터넷 먼저, 안 되면 저장본" 방식.
// 온라인이면 항상 최신 파일을 받아 오므로, 게임을 고쳐도 폰에 바로 반영된다.
const CACHE = 'pdak-tour-v5';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'js/core.js', 'js/sfx.js', 'js/guide.js', 'fonts/Galmuri14.woff2', 'fonts/Galmuri11-Bold.woff2', 'fonts/Galmuri7.woff2',
  'js/s1-coil.js', 'js/s2-edge.js', 'js/s3-line.js', 'js/s4-vision.js', 'js/s5-peel.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request))
  );
});
