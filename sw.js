// 말랑 젤리 공장 service worker: 게임 파일을 미리 저장해 두고 인터넷 없이도 실행되게 합니다.
// 게임을 고친 뒤에는 꼭 VERSION을 올려 주세요. 올리지 않으면 새 버전이 받아지지 않고, 업데이트 안내도 나오지 않아요.
const VERSION = 'jelly-factory-v10';
const PREFIX = VERSION.replace(/\d+$/, '');
const CORE = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

// 새 버전을 통째로 받아 두고 바로 넘겨받음 → 화면(업데이트 알리미)이 "새 버전이 나왔어요"를 띄움
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // 게임 파일: 이 버전의 저장본을 그대로 씀. 새 파일은 VERSION이 바뀔 때 한꺼번에 받음
  const page = req.mode === 'navigate';
  e.respondWith(caches.open(VERSION).then(c => c.match(page ? './' : req, {ignoreSearch: true}).then(hit => hit ||
    fetch(req).then(res => { if (res.ok && !page) c.put(req, res.clone()); return res; })
      .catch(() => new Response('', {status: 504})))));
});
