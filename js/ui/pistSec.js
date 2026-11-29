// Ayıcık Mahallede — Pist Seçim Ekranı.
// openTrackPicker({ currentTrack, sfx, speak }) -> Promise<string | null>
import { TRACKS } from '../world/tracks.js';

let acik = null;

export function openTrackPicker(opts = {}) {
  if (acik) return acik;
  acik = new Promise((resolve) => {
    baslat(opts || {}, resolve).catch((e) => { console.error('[pistSec]', e); resolve(null); });
  }).finally(() => { acik = null; });
  return acik;
}

async function baslat(o, resolve) {
  const sfx = o.sfx || { play() {} };
  await cssYukle();

  const kok = document.createElement('div');
  kok.className = 'ps-kok';
  kok.setAttribute('role', 'dialog');
  kok.setAttribute('aria-modal', 'true');
  kok.setAttribute('aria-label', 'Pist Seç');
  kok.tabIndex = -1;

  const kutu = document.createElement('div');
  kutu.className = 'ps-kutu';

  const baslik = document.createElement('div');
  baslik.className = 'ps-baslik';
  baslik.textContent = '🏁 🏎️ 🏁';

  const kapatBtn = document.createElement('button');
  kapatBtn.type = 'button';
  kapatBtn.className = 'ps-kapat';
  kapatBtn.textContent = '✕';
  kapatBtn.setAttribute('aria-label', 'Kapat');

  const kartlar = document.createElement('div');
  kartlar.className = 'ps-kartlar';

  for (const t of TRACKS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ps-kart' + (o.currentTrack === t.id ? ' ps-aktif' : '');
    b.setAttribute('aria-label', t.ad);
    b.style.background = `linear-gradient(155deg, ${t.renk}, ${t.accent})`;

    const em = document.createElement('span');
    em.className = 'ps-kart-emoji';
    em.textContent = t.emoji;

    const map = document.createElement('div');
    map.className = 'ps-harita';
    map.innerHTML = `<svg viewBox="0 0 100 72" aria-hidden="true">
      <path d="${t.svgPath}" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${t.svgPath}" fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="6 5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

    const roz = document.createElement('div');
    roz.className = 'ps-rozetler';
    roz.textContent = t.badges.join(' ');

    const ad = document.createElement('span');
    ad.className = 'ps-kart-ad';
    ad.textContent = t.ad;

    b.append(em, map, roz, ad);
    b.addEventListener('click', () => {
      try { sfx.play('tada'); } catch (_) {}
      kapat(t.id);
    });
    kartlar.append(b);
  }

  kutu.append(baslik, kapatBtn, kartlar);

  if (o.currentTrack) {
    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.className = 'ps-mahalle';
    mBtn.setAttribute('aria-label', 'Mahalleye dön');
    mBtn.innerHTML = '🏡 <small>Mahalle</small>';
    mBtn.addEventListener('click', () => {
      try { sfx.play('pop'); } catch (_) {}
      kapat('mahalle');
    });
    kutu.append(mBtn);
  }

  kok.append(kutu);

  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel']) {
    kok.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }

  const ov = overlayAl(kok);
  try { kok.focus({ preventScroll: true }); } catch (_) {}

  let bitti = false;
  function kapat(secim) {
    if (bitti) return;
    bitti = true;
    removeEventListener('keydown', tus, true);
    kok.classList.add('ps-kapaniyor');
    setTimeout(() => {
      kok.remove();
      ov.birak();
      resolve(secim);
    }, 200);
  }
  function tus(e) {
    e.stopPropagation();
    if (e.key === 'Escape' || e.key === 'Esc') kapat(null);
  }
  addEventListener('keydown', tus, true);
  kapatBtn.addEventListener('click', () => kapat(null));

  try { o.speak && o.speak('Hangi pistte yarışalım?'); } catch (_) {}
}

function cssYukle() {
  if (document.querySelector('link[href*="pist.css"]')) return Promise.resolve();
  return new Promise((resolve) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('../../css/pist.css', import.meta.url).href;
    l.onload = l.onerror = () => resolve();
    document.head.append(l);
    setTimeout(resolve, 1500);
  });
}

function overlayAl(kok) {
  let ov = document.getElementById('overlay');
  let yarattim = false;
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'overlay';
    ov.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:50';
    document.body.append(ov);
    yarattim = true;
  }
  const onceki = { hidden: ov.hidden, display: ov.style.display, pe: ov.style.pointerEvents };
  ov.append(kok);
  ov.hidden = false;
  ov.style.pointerEvents = 'auto';
  if (getComputedStyle(ov).display === 'none') ov.style.display = 'block';
  return {
    birak() {
      if (yarattim) { ov.remove(); return; }
      if (ov.children.length) return;
      ov.hidden = onceki.hidden;
      ov.style.display = onceki.display;
      ov.style.pointerEvents = onceki.pe;
    },
  };
}
