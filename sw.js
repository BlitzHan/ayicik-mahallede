// Çevrimdışı oynamak için: önce ağ, ağ yoksa önbellek. Sürüm değişince eski önbellek silinir.
const CACHE = 'ayi-sariyer-v8';
const FILES = [
  'css/kesif.css','js/ui/kesif.js','js/engine/gezinti.js','js/world/kesif.js','js/world/ruzgar.js',
  'js/engine/surfaces.js','js/world/iskele.js','js/world/fener.js','js/world/sariyer.js',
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
  // Nine Ayı: aynı dosya adları altında yenilenen N04 seslerini ilk kurulumda da tazele.
  'ses/konusma/nine/0f81f62d1d.mp3',
  'ses/konusma/nine/155d563192.mp3',
  'ses/konusma/nine/1a441f9702.mp3',
  'ses/konusma/nine/23e0c66251.mp3',
  'ses/konusma/nine/4181047d4f.mp3',
  'ses/konusma/nine/4bce8b0fe7.mp3',
  'ses/konusma/nine/61bc7263d5.mp3',
  'ses/konusma/nine/6a78767407.mp3',
  'ses/konusma/nine/6bd9476f1e.mp3',
  'ses/konusma/nine/7fa45cdf83.mp3',
  'ses/konusma/nine/8b66d3d0fa.mp3',
  'ses/konusma/nine/8ba9b79cff.mp3',
  'ses/konusma/nine/9d88626145.mp3',
  'ses/konusma/nine/9f1132c885.mp3',
  'ses/konusma/nine/a0d3bf9686.mp3',
  'ses/konusma/nine/a12417b7f2.mp3',
  'ses/konusma/nine/a7c9024252.mp3',
  'ses/konusma/nine/a91ec3d301.mp3',
  'ses/konusma/nine/c9bff3cae4.mp3',
  'ses/konusma/nine/e576d7e523.mp3',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f,{cache:'reload'})))).then(() => self.skipWaiting()));
});
// Eski işçinin son ses isteği silinen önbelleği yeniden oluşturabilir.
// Sonraki gezinmede de yalnızca kendi eski oyun önbelleklerini temizle.
async function clearLegacy(){
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>/^ayi-(?:v|senlik-v|sariyer-v)\d+$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)));
}
self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim().then(clearLegacy));
});
self.addEventListener('fetch', e => {
  const req=e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  if (req.mode==='navigate') e.waitUntil(clearLegacy());
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try {
      const res=await fetch(req,{cache:'no-cache'});
      if (res.ok && res.status!==206) {
        // Başarısız bir depolama, çevrimiçi yanıtı engellemez.
        try { await cache.put(req,res.clone()); } catch {}
      }
      return res;
    } catch {
      const cached=await cache.match(req,{ignoreSearch:true});
      if (cached) return cached;
      return req.mode==='navigate' ? (await cache.match('index.html') || Response.error()) : Response.error();
    }
  })());
});
