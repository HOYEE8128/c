/* 계산기 PWA — 오프라인 캐시
   버전을 올리면 새 파일로 갈아끼운다. */
const VER = 'calc-v6';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    /* addAll 이 실패하면 여기서 설치를 같이 실패시킨다.
       예전처럼 실패를 삼키고 skipWaiting 하면, 아래 activate 가
       옛 캐시를 지워버려서 새 캐시는 비었는데 옛것도 없는 상태가 된다.
       그러면 비행기 모드에서 계산기가 아예 안 열린다.
       설치를 실패시키면 옛 버전이 그대로 살아 있고, 다음에 다시 시도한다. */
    caches.open(VER)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VER).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const isDoc = req.mode === 'navigate' || req.destination === 'document';

  if (isDoc) {
    /* HTML 은 네트워크 우선.
       캐시 우선으로 두면 고친 화면이 폰에 안 들어와서
       옛날 페이지를 계속 보게 된다. 오프라인일 때만 캐시로 떨어진다. */
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(VER).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true })
            .then((hit) => hit || caches.match('./index.html'))
        )
    );
    return;
  }

  /* 나머지(아이콘·매니페스트)는 캐시 우선.
     비행기 모드에서도 뜨게 하는 쪽이 중요하다. */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(VER).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
