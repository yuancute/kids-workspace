// 小小成长工作台 - 轻量 PWA Service Worker（满足独立全屏安装条件，不强缓存接口与页面避免升级延迟）

const SW_VERSION = 'kw-pwa-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SW_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 保持网络优先直通，确保每次更新镜像后平板立刻拿到最新代码与打卡数据
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') return;

  event.respondWith(fetch(req));
});
