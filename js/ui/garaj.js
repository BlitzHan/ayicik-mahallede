// Ayıcık Mahallede — Mario Kart tarzı 3D Araba Garajı.
// openGarage({ car, store, sfx, speak, progress, saveProgress, onChange?, onCoins?, onRotate?, camera? }) -> Promise<{ drive: boolean }>

import {
  CAR_CATALOG, CAR_CATEGORIES, carItemKey,
  normalizeCarConfig, isCarItemUnlocked, computeCarStats,
} from '../core/carCatalog.js';

let acik = null;

export function openGarage(opts = {}) {
  if (acik) return acik;
  acik = new Promise((resolve) => {
    baslat(opts || {}, resolve).catch((e) => { console.error('[garaj] açılamadı:', e); resolve({ drive: false }); });
  }).finally(() => { acik = null; });
  return acik;
}

const SESSIZ = { play() {} };
const ALTIN_SVG = '<svg viewBox="0 0 24 24" class="gr-coin-svg" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#ffd54f" stroke="#e68a00" stroke-width="2"/><circle cx="12" cy="12" r="7" fill="none" stroke="#fff3a8" stroke-width="1.5"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="900" fill="#b26a00">★</text></svg>';

async function baslat(o, resolve) {
  const { car, store } = o;
  const sfx = o.sfx || SESSIZ;
  const ilerleme = () => (typeof o.progress === 'function' ? o.progress() : o.progress) || {};
  const kaydet = (p) => { try { (o.saveProgress || ((x) => store.saveProgress(x)))(p); } catch (e) { console.warn('[garaj] kayıt:', e); } };
  const guvenli = (fn) => { try { return fn && fn(); } catch (e) { console.warn('[garaj]', e); } };

  await cssYukle();

  let aktifKat = 'teker';

  // ---- DOM ----
  const kok = el('div', 'gr-kok');
  kok.setAttribute('role', 'dialog');
  kok.setAttribute('aria-modal', 'true');
  kok.setAttribute('aria-label', 'Araba Garajı');
  kok.tabIndex = -1;

  // Sol 3D döndürme sahnesi
  const sahneAlan = el('div', 'gr-sahne');
  const dondurIpucu = el('div', 'gr-dondur-ipucu', '↻');
  dondurIpucu.setAttribute('aria-hidden', 'true');
  const zarBtn = el('button', 'gr-zar', '🎲');
  zarBtn.type = 'button';
  zarBtn.setAttribute('aria-label', 'Rastgele araba');
  basGeribildirimi(zarBtn);

  const surBtn = el('button', 'gr-sur', '🚗▶');
  surBtn.type = 'button';
  surBtn.setAttribute('aria-label', 'Arabaya bin ve sür');
  basGeribildirimi(surBtn);

  const pistBtn = el('button', 'gr-pist', '🏁');
  pistBtn.type = 'button';
  pistBtn.setAttribute('aria-label', 'Pist seç');
  basGeribildirimi(pistBtn);

  sahneAlan.append(dondurIpucu, zarBtn, surBtn, pistBtn);

  let dragId = null, lastX = 0;
  sahneAlan.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    dragId = e.pointerId;
    lastX = e.clientX;
    sahneAlan.setPointerCapture(e.pointerId);
  });
  sahneAlan.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    guvenli(() => o.onRotate && o.onRotate(dx));
  });
  const dragEnd = (e) => { if (e.pointerId === dragId) dragId = null; };
  sahneAlan.addEventListener('pointerup', dragEnd);
  sahneAlan.addEventListener('pointercancel', dragEnd);

  const kapatBtn = el('button', 'gr-kapat', '✕');
  kapatBtn.type = 'button';
  kapatBtn.setAttribute('aria-label', 'Kapat');
  basGeribildirimi(kapatBtn);

  // Sağ panel
  const tepsi = el('div', 'gr-tepsi');
  const ustBar = el('div', 'gr-ust');
  const altinKutu = el('div', 'gr-altin');
  altinKutu.innerHTML = ALTIN_SVG;
  const altinSayi = el('span', 'gr-altin-sayi', String(ilerleme().altin || 0));
  altinKutu.append(altinSayi);

  const sekmeBar = el('div', 'gr-sekmeler');
  const sekmeBtnler = new Map();
  for (const s of CAR_CATEGORIES) {
    const b = el('button', 'gr-sekme', el('span', '', s.ikon));
    b.type = 'button';
    b.setAttribute('aria-label', s.ad);
    b.dataset.kat = s.id;
    basGeribildirimi(b);
    b.addEventListener('click', () => {
      aktifKat = s.id;
      guvenli(() => sfx.play('pop'));
      ciz();
    });
    sekmeBtnler.set(s.id, b);
    sekmeBar.append(b);
  }
  ustBar.append(altinKutu, sekmeBar);

  // Mario Kart tarzı görsel istatistik çubukları
  const statBar = el('div', 'gr-statlar');
  const statRows = [
    { key: 'hiz', ikon: '⚡', label: 'Hız' },
    { key: 'donus', ikon: '🔄', label: 'Dönüş' },
    { key: 'ziplama', ikon: '🦘', label: 'Zıplama' },
  ].map(r => {
    const row = el('div', 'gr-stat');
    row.setAttribute('aria-label', r.label);
    const ik = el('span', 'gr-stat-ikon', r.ikon);
    const bar = el('div', 'gr-bar');
    const pills = [];
    for (let i = 0; i < 5; i++) {
      const p = el('span', 'gr-pill');
      pills.push(p);
      bar.append(p);
    }
    row.append(ik, bar);
    statBar.append(row);
    return { key: r.key, pills };
  });

  const izgaraWrap = el('div', 'gr-izgara-wrap');
  const izgara = el('div', 'gr-izgara');
  izgaraWrap.append(izgara);
  tepsi.append(ustBar, statBar, izgaraWrap);
  kok.append(sahneAlan, tepsi, kapatBtn);

  function mevcutAraba() {
    return normalizeCarConfig(ilerleme().araba);
  }

  function uygula(patch) {
    const yeni = normalizeCarConfig({ ...mevcutAraba(), ...patch });
    guvenli(() => car?.setConfig(yeni));
    guvenli(() => car?.triggerBounce?.());
    kaydet({ araba: yeni });
    guvenli(() => o.onChange && o.onChange());
    statGuncelle(yeni);
  }

  function statGuncelle(cfg) {
    const st = computeCarStats(cfg);
    for (const r of statRows) {
      const val = st[r.key] || 1;
      r.pills.forEach((p, idx) => p.classList.toggle('dolu', idx < val));
    }
  }

  function kutlaEfekt(dugme) {
    dugme.classList.remove('gr-zipla'); void dugme.offsetWidth; dugme.classList.add('gr-zipla');
  }

  function ciz() {
    const pr = ilerleme();
    const altin = pr.altin || 0;
    const cfg = normalizeCarConfig(pr.araba);
    altinSayi.textContent = String(altin);
    statGuncelle(cfg);

    for (const [id, b] of sekmeBtnler) {
      const sel = id === aktifKat;
      b.classList.toggle('aktif', sel);
      b.setAttribute('aria-pressed', String(sel));
      const liste = CAR_CATALOG[id] || [];
      const firsat = liste.some(it => !isCarItemUnlocked(pr, id, it.ad) && it.fiyat <= altin);
      b.classList.toggle('firsat', firsat);
    }

    izgara.innerHTML = '';
    const secili = cfg[aktifKat];

    for (const item of CAR_CATALOG[aktifKat] || []) {
      const acikMi = isCarItemUnlocked(pr, aktifKat, item.ad);
      const takili = secili === item.ad;
      const alinabilir = !acikMi && altin >= item.fiyat;

      const b = el('button', 'gr-sec');
      b.type = 'button';
      b.setAttribute('aria-label', item.ad);
      b.setAttribute('aria-pressed', String(takili));
      if (takili) b.classList.add('gr-secili');
      if (!acikMi) b.classList.add('gr-kilitli');
      if (alinabilir) b.classList.add('gr-alinabilir');

      if (aktifKat === 'renk') {
        const swatch = el('span', 'gr-renk-daire');
        swatch.style.background = item.hex;
        swatch.append(el('span', 'gr-emoji', '🚗'));
        b.append(swatch);
      } else {
        b.append(el('span', 'gr-emoji', item.ikon));
      }

      if (!acikMi) {
        const fiyat = el('span', 'gr-fiyat');
        fiyat.innerHTML = ALTIN_SVG + `<span>${item.fiyat}</span>`;
        b.append(fiyat);
      }

      basGeribildirimi(b);
      b.addEventListener('click', () => {
        const cur = ilerleme();
        const curAltin = cur.altin || 0;
        if (isCarItemUnlocked(cur, aktifKat, item.ad)) {
          uygula({ [aktifKat]: item.ad });
          guvenli(() => sfx.play(aktifKat === 'teker' ? 'wrench' : 'pop'));
          kutlaEfekt(b);
          ciz();
          return;
        }
        if (curAltin >= item.fiyat) {
          const yeniEsya = [...new Set([...(cur.esya || []), carItemKey(aktifKat, item.ad)])];
          kaydet({ altin: curAltin - item.fiyat, esya: yeniEsya });
          uygula({ [aktifKat]: item.ad });
          guvenli(() => sfx.play('tada'));
          guvenli(() => o.onCoins && o.onCoins());
          ciz();
          const btnYeni = izgara.querySelector('.gr-secili') || b;
          kutlaEfekt(btnYeni);
          guvenli(() => o.speak && o.speak(item.soz || 'Yeni araba parçası açıldı!'));
        } else {
          guvenli(() => sfx.play('no'));
          b.classList.remove('gr-salla'); void b.offsetWidth; b.classList.add('gr-salla');
        }
      });
      izgara.append(b);
    }
  }

  zarBtn.addEventListener('click', () => {
    const pr = ilerleme();
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const r = pick(CAR_CATALOG.renk.filter(x => isCarItemUnlocked(pr, 'renk', x.ad))).ad;
    const t = pick(CAR_CATALOG.teker.filter(x => isCarItemUnlocked(pr, 'teker', x.ad))).ad;
    const g = pick(CAR_CATALOG.govde.filter(x => isCarItemUnlocked(pr, 'govde', x.ad))).ad;
    const a = pick(CAR_CATALOG.aksesuar.filter(x => isCarItemUnlocked(pr, 'aksesuar', x.ad))).ad;
    uygula({ renk: r, teker: t, govde: g, aksesuar: a });
    guvenli(() => sfx.play('tada'));
    ciz();
  });

  ciz();

  for (const t of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel']) {
    kok.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  }
  kok.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });

  const ov = overlayAl(kok);
  guvenli(() => kok.focus({ preventScroll: true }));

  const cam = o.camera && o.camera.setViewOffset ? o.camera : null;
  const kaydir = () => {
    if (!cam) return;
    const w = innerWidth, h = innerHeight;
    if (w > h) cam.setViewOffset(w, h, w * 0.22, 0, w, h);
    else cam.setViewOffset(w, h, 0, h * 0.18, w, h);
  };
  kaydir();
  addEventListener('resize', kaydir);

  let bitti = false;
  function kapat(drive = false, pickTrack = false) {
    if (bitti) return;
    bitti = true;
    removeEventListener('keydown', tus, true);
    removeEventListener('keyup', tus, true);
    removeEventListener('resize', kaydir);
    kok.classList.add('gr-kapaniyor');
    setTimeout(() => {
      kok.remove();
      ov.birak();
      if (cam) cam.clearViewOffset();
      resolve({ drive, pickTrack });
    }, 230);
  }
  function tus(e) {
    e.stopPropagation();
    if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Esc')) kapat(false, false);
  }
  addEventListener('keydown', tus, true);
  addEventListener('keyup', tus, true);
  kapatBtn.addEventListener('click', () => kapat(false, false));
  surBtn.addEventListener('click', () => kapat(true, false));
  pistBtn.addEventListener('click', () => kapat(false, true));

  guvenli(() => o.speak && o.speak('Arabanı nasıl süsleyelim?'));
}

// ───────────────────────── Yardımcılar ─────────────────────────

function el(tag, cls, ...cocuklar) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const c of cocuklar.flat()) if (c != null) e.append(c);
  return e;
}

function basGeribildirimi(d) {
  const ac = () => d.classList.add('gr-bas');
  const kapa = () => d.classList.remove('gr-bas');
  d.addEventListener('pointerdown', ac);
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) d.addEventListener(t, kapa);
}

function cssYukle() {
  if (document.querySelector('link[href*="garaj.css"]')) return Promise.resolve();
  return new Promise((resolve) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('../../css/garaj.css', import.meta.url).href;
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
