/* 서비스워커 — 루트 범위(/deu-km-ai/) 패스스루.
   캐시를 만들지 않고 모든 요청을 그대로 네트워크로 넘깁니다.
   목적은 ① 사이트를 홈 화면에 '앱'으로 설치할 수 있게 하는 등록 조건 충족,
   ② 새 배포가 항상 즉시 반영되는 것(오래된 캐시로 인한 화면 어긋남 방지)입니다. */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // GET 요청만 다룹니다. 나머지는 브라우저 기본 동작에 맡깁니다.
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});
