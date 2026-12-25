// 「加到主畫面」用的 Service Worker：讓遊戲沒網路也能開（自己玩、附近連線都可以；用房號連線仍需網路）。
// 遊戲頁：先上網拿最新版（3 秒拿不到就用上次存的），所以改版不用改這支也會更新。
// 函式庫（vendor/，檔名帶版本）、圖示、字型：有存就直接用，沒有才下載並存起來。
// FILES 改了、或圖示換了：CACHE 要換版號（tools/deploy-site.mjs 會照 FILES 把檔案帶上去）
const CACHE = 'bumper-cars-v3';
const FILES = ['./', 'manifest.webmanifest', 'vendor/three-r128.min.js', 'vendor/peerjs-1.5.4.min.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const PAGE = new URL('./', self.location).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); // 少一個檔就算沒裝好，下次再裝：不會留下半套
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const k of await caches.keys()) { if (k === CACHE || !k.startsWith('bumper-cars-')) continue;
      const old = await caches.open(k); for (const req of await old.keys()) if (CDN.test(req.url) && !/three\.js|peerjs/.test(req.url) && !await c.match(req)) { const r = await old.match(req); if (r && r.type !== 'opaque') await c.put(req, r); } // 字型搬過來，換版後馬上斷網字也不會跑掉
      await caches.delete(k); }
    await self.clients.claim();
  })());
});
// 頁面把第一次載入時用到的外部檔案（字型等）告訴這裡，補存起來
self.addEventListener('message', e => {
  const urls = (e.data && e.data.cache) || [];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.filter(u => CDN.test(u)).map(async u => {
    if (await c.match(u, { ignoreVary: true })) return;
    try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch (err) {} // 一定要 cors：字型檔存成「看不到內容」的那種，之後拿出來瀏覽器不收，字就跑掉
  }))));
});

const wait = ms => new Promise(res => setTimeout(res, ms));
async function pageFirst(e) {
  const c = await caches.open(CACHE);
  const net = fetch(e.request).then(r => { if (r.ok) e.waitUntil(c.put(PAGE, r.clone()).catch(() => {})); return r; });
  net.catch(() => {});
  try {
    const r = await Promise.race([net, wait(3000)]);
    if (r) return r;
  } catch (err) {}
  return (await c.match(PAGE)) || net; // 沒網路／太慢：用存著的版本（連 ?room= 邀請連結也能開）
}
async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit && !(hit.type === 'opaque' && req.mode === 'cors')) return hit;
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {}); return r; });
  if (!/^https:\/\/fonts\./.test(req.url)) return net;
  // 連著沒有外網的熱點時，字型會一直等不到，整頁就卡在空白：等 3 秒就算了，用手機自己的字
  net.catch(() => {});
  try { const r = await Promise.race([net, wait(3000)]); if (r) return r; } catch (err) {}
  return req.destination === 'style' ? new Response('', { headers: { 'content-type': 'text/css' } }) : Response.error();
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === self.location.origin) return e.respondWith(pageFirst(e));
  if (url.origin === self.location.origin || CDN.test(req.url)) return e.respondWith(cacheFirst(req));
});
