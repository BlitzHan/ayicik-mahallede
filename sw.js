// Çevrimdışı oynamak için: önce ağ, ağ yoksa önbellek. Sürüm değişince eski önbellek silinir.
const CACHE = 'ayi-senlik-v1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'icerik/icerik.json',
  'css/senlik.css','js/ui/festival.js','js/world/festival.js','js/engine/trail.js','ses/konusma/liste.json',
  'css/oyun.css', 'css/bulmaca.css', 'css/panel.css', 'css/garaj.css', 'css/pist.css',
  'js/main.js', 'js/core/store.js', 'js/core/catalog.js', 'js/core/carCatalog.js', 'js/core/speech.js', 'js/core/sfx.js', 'js/core/content.js',
  'js/engine/input.js', 'js/engine/physics.js', 'js/engine/carPhysics.js', 'js/engine/trackPhysics.js',
  'js/world/bear.js', 'js/world/car.js', 'js/world/tracks.js', 'js/world/props.js', 'js/world/world.js',
  'js/world/sky.js', 'js/world/water.js', 'js/world/decor.js', 'js/world/particles.js',
  'js/puzzles/index.js', 'js/parent/panel.js', 'js/ui/gardrop.js', 'js/ui/garaj.js', 'js/ui/pistSec.js', 'css/gardrop.css',
  'ikon/mahalle.webp', 'ikon/ikon-192.png', 'ikon/ikon-512.png',
  'vendor/three.module.min.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^ayi-(?:v|senlik-v)\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    // Yeni sürümle eski dosyalar karışmasın: tarayıcı önbelleği yerine sunucuya sorarak tazele
    (e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
