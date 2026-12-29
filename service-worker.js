const CACHE_NAME = 'amaya-exchange-v3';
 
const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
 
// নেট দুর্বল হলে এতক্ষণ অপেক্ষা করে ফোনে রাখা কপি দেখাবে
const SLOW_NETWORK_MS = 5000;
 
// Install: কোনো একটা ফাইল না পেলেও বাকিগুলো সেভ হবে
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(
        APP_FILES.map(file => cache.add(new Request(file, { cache: 'no-cache' })))
      ))
      .then(() => self.skipWaiting())
  );
});
 
// Activate: পুরনো cache মুছে ফেলে
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});
 
// অ্যাপের পেজ যে লিংকেই খুলুক, সবসময় এই একটা কপিই রাখা হয়
const PAGE_KEY = './index.html';
 
// Fetch
self.addEventListener('fetch', event => {
 
  // শুধু GET request handle করবে
  if (event.request.method !== 'GET') return;
 
  // অন্য domain-এর request (যেমন Google Apps Script API) cache করবে না
  if (new URL(event.request.url).origin !== self.location.origin) return;
 
  const isPage = event.request.mode === 'navigate';
  const cacheKey = isPage ? PAGE_KEY : event.request;
 
  // পেজের বেলায় ব্রাউজারের পুরনো কপি না নিয়ে সার্ভারে নতুন ভার্সন আছে কিনা দেখে
  const network = (isPage
    ? fetch(event.request.url, { cache: 'no-cache', credentials: 'same-origin' })
    : fetch(event.request)
  ).then(async response => {
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(cacheKey, response.clone());
    }
    return response;
  });
 
  // নেট ধীর হলেও পেছনে নতুন ভার্সন নামানো শেষ হবে
  event.waitUntil(network.catch(() => {}));
 
  event.respondWith((async () => {
    const cached = await caches.match(cacheKey);
    if (!cached) return network;
 
    const slow = new Promise(resolve => setTimeout(resolve, SLOW_NETWORK_MS));
    try {
      const response = await Promise.race([network, slow]);
      // নেট ধীর, বা সার্ভারে সাময়িক সমস্যা হলে ফোনের কপি
      return response && response.status < 500 ? response : cached;
    } catch (e) {
      return cached; // Internet না থাকলে
    }
  })());
});
 
