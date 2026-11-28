// Ayıcık Mahallede — Süper Ayıcık 3D Gardırop Stüdyosu.
// openWardrobe({ player, store, sfx, speak, progress, saveProgress, onChange?, onCoins?, onRotate?, camera? })

import { CATALOG, CATEGORIES, PROGRESS_FIELD, isUnlocked, itemKey } from '../core/catalog.js';

let acik = null;

export function openWardrobe(opts = {}) {
  if (acik) return acik;
  acik = new Promise((resolve) => {
    baslat(opts || {}, resolve).catch((e) => { console.error('[gardirop] açılamadı:', e); resolve(); });
  }).finally(() => { acik = null; });
  return acik;
}

const SESSIZ = { play() {} };

const ALTIN_SVG = '<svg viewBox="0 0 24 24" class="gd-coin-svg" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#ffd54f" stroke="#e68a00" stroke-width="2"/><circle cx="12" cy="12" r="7" fill="none" stroke="#fff3a8" stroke-width="1.5"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="900" fill="#b26a00">★</text></svg>';

async function baslat(o, resolve) {
  const { player, store } = o;
  const sfx = o.sfx || SESSIZ;
  const ilerleme = () => (typeof o.progress === 'function' ? o.progress() : o.progress) || {};
  const kaydet = (p) => { try { (o.saveProgress || ((x) => store.saveProgress(x)))(p); } catch (e) { console.warn('[gardirop] kayıt:', e); } };
  const guvenli = (fn) => { try { return fn && fn(); } catch (e) { console.warn('[gardirop]', e); } };

  await cssYukle();

  const gomlekler = (store && store.shirts ? store.shirts() : [])
    .map((k) => ({ id: k.id, src: store.getShirt(k.id) })).filter((k) => k.src);

  let aktifKat = 'sapka';
  const sekmeler = [...CATEGORIES, { id: 'gomlek', ikon: '👕', ad: 'Tişört' }];

  // ---- DOM ----
  const kok = el('div', 'gd-kok');
  kok.setAttribute('role', 'dialog');
  kok.setAttribute('aria-modal', 'true');
  kok.setAttribute('aria-label', 'Gardırop');
  kok.tabIndex = -1;

  // Sol alan (döndürme sahnesi)
  const sahneAlan = el('div', 'gd-sahne');
  const dondurIpucu = el('div', 'gd-dondur-ipucu', '↻');
  dondurIpucu.setAttribute('aria-hidden', 'true');
  const zarBtn = el('button', 'gd-zar', '🎲');
  zarBtn.type = 'button';
  zarBtn.setAttribute('aria-label', 'Rastgele giydir');
  basGeribildirimi(zarBtn);
  sahneAlan.append(dondurIpucu, zarBtn);

  // Sürükleyerek 3D ayıyı 360° çevir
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

  const kapatBtn = el('button', 'gd-kapat', '✕');
  kapatBtn.type = 'button';
  kapatBtn.setAttribute('aria-label', 'Kapat');
  basGeribildirimi(kapatBtn);

  const tepsi = el('div', 'gd-tepsi');
  const ustBar = el('div', 'gd-ust');
  const altinKutu = el('div', 'gd-altin');
  altinKutu.innerHTML = ALTIN_SVG;
  const altinSayi = el('span', 'gd-altin-sayi', String(ilerleme().altin || 0));
  altinKutu.append(altinSayi);

  const sekmeBar = el('div', 'gd-sekmeler');
  const sekmeBtnler = new Map();
  for (const s of sekmeler) {
    const b = el('button', 'gd-sekme', el('span', '', s.ikon));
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

  const izgaraWrap = el('div', 'gd-izgara-wrap');
  const izgara = el('div', 'gd-izgara');
  izgaraWrap.append(izgara);
  tepsi.append(ustBar, izgaraWrap);
  kok.append(sahneAlan, tepsi, kapatBtn);

  function uygula(kat, deger, imgEl) {
    if (kat === 'sapka') {
      guvenli(() => player.setCostume(deger));
      kaydet({ kostum: deger });
    } else if (kat === 'gozluk') {
      guvenli(() => player.setGlasses?.(deger));
      kaydet({ gozluk: deger });
    } else if (kat === 'sirt') {
      guvenli(() => player.setBack?.(deger));
      kaydet({ sirt: deger });
    } else if (kat === 'kurk') {
      const val = deger || 'klasik';
      guvenli(() => player.setFur?.(val));
      kaydet({ kurk: val });
    } else if (kat === 'gomlek') {
      guvenli(() => player.setShirt(deger ? imgEl : null));
      kaydet({ gomlek: deger });
    }
    guvenli(() => o.onChange && o.onChange());
  }

  function kutlaEfekt(dugme) {
    dugme.classList.remove('gd-zipla'); void dugme.offsetWidth; dugme.classList.add('gd-zipla');
    guvenli(() => player.triggerCelebrate?.());
  }

  function ciz() {
    const pr = ilerleme();
    const altin = pr.altin || 0;
    altinSayi.textContent = String(altin);

    for (const [id, b] of sekmeBtnler) {
      const sel = id === aktifKat;
      b.classList.toggle('aktif', sel);
      b.setAttribute('aria-pressed', String(sel));
      // Sekmede alınabilecek kilitli eşya varsa ufak altın noktası
      const liste = CATALOG[id];
      const firsat = liste ? liste.some(it => !isUnlocked(pr, id, it.ad) && it.fiyat <= altin) : false;
      b.classList.toggle('firsat', firsat);
    }

    izgara.innerHTML = '';

    if (aktifKat === 'gomlek') {
      const seciliG = gomlekler.some((g) => g.id === pr.gomlek) ? pr.gomlek : null;
      const yok = el('button', 'gd-sec gd-yok' + (!seciliG ? ' gd-secili' : ''),
        [el('span', 'gd-emoji gd-soluk', '👕'), el('span', 'gd-emoji gd-ust', '🚫')]);
      yok.type = 'button';
      yok.setAttribute('aria-label', 'Tişörtsüz');
      yok.addEventListener('click', () => {
        uygula('gomlek', null, null);
        guvenli(() => sfx.play('pop'));
        ciz();
      });
      basGeribildirimi(yok);
      izgara.append(yok);

      if (!gomlekler.length) {
        const bilgi = el('div', 'gd-bos-gomlek',
          el('span', 'gd-bos-ikon', '📷'),
          el('span', 'gd-bos-yazi', 'Anne/Baba ⚙️ menüsünden gerçek tişört fotoğrafı ekleyebilir!'));
        izgara.append(bilgi);
        return;
      }
      for (const g of gomlekler) {
        const im = el('img');
        im.src = g.src; im.alt = ''; im.draggable = false;
        const b = el('button', 'gd-sec' + (seciliG === g.id ? ' gd-secili' : ''), im);
        b.type = 'button';
        b.setAttribute('aria-label', 'Tişört');
        b.addEventListener('click', () => {
          uygula('gomlek', g.id, im);
          guvenli(() => sfx.play('pop'));
          kutlaEfekt(b);
          ciz();
        });
        basGeribildirimi(b);
        izgara.append(b);
      }
      return;
    }

    const field = PROGRESS_FIELD[aktifKat];
    const secili = pr[field] || (aktifKat === 'kurk' ? 'klasik' : null);

    // Kürk dışında "çıkar" düğmesi ekle
    if (aktifKat !== 'kurk') {
      const yok = el('button', 'gd-sec' + (!secili ? ' gd-secili' : ''), el('span', 'gd-emoji', '🚫'));
      yok.type = 'button';
      yok.setAttribute('aria-label', 'Çıkar');
      yok.addEventListener('click', () => {
        uygula(aktifKat, null);
        guvenli(() => sfx.play('pop'));
        ciz();
      });
      basGeribildirimi(yok);
      izgara.append(yok);
    }

    for (const item of CATALOG[aktifKat]) {
      const acikMi = isUnlocked(pr, aktifKat, item.ad);
      const giyili = secili === item.ad;
      const alinabilir = !acikMi && altin >= item.fiyat;

      const b = el('button', 'gd-sec');
      b.type = 'button';
      b.setAttribute('aria-label', item.ad);
      b.setAttribute('aria-pressed', String(giyili));
      if (giyili) b.classList.add('gd-secili');
      if (!acikMi) b.classList.add('gd-kilitli');
      if (alinabilir) b.classList.add('gd-alinabilir');

      if (aktifKat === 'kurk') {
        const swatch = el('span', 'gd-kurk-renk');
        swatch.style.background = item.renk;
        swatch.append(el('span', 'gd-emoji gd-kurk-ikon', item.ikon));
        b.append(swatch);
      } else {
        b.append(el('span', 'gd-emoji', item.ikon));
      }

      if (!acikMi) {
        const fiyat = el('span', 'gd-fiyat');
        fiyat.innerHTML = ALTIN_SVG + `<span>${item.fiyat}</span>`;
        b.append(fiyat);
      }

      basGeribildirimi(b);
      b.addEventListener('click', () => {
        const cur = ilerleme();
        const curAltin = cur.altin || 0;
        if (isUnlocked(cur, aktifKat, item.ad)) {
          uygula(aktifKat, item.ad);
          guvenli(() => sfx.play('pop'));
          kutlaEfekt(b);
          ciz();
          return;
        }
        if (curAltin >= item.fiyat) {
          const yeniEsya = [...new Set([...(cur.esya || []), itemKey(aktifKat, item.ad)])];
          const patch = { altin: curAltin - item.fiyat, esya: yeniEsya };
          if (aktifKat === 'sapka') patch.kostumler = [...new Set([...(cur.kostumler || []), item.ad])];
          kaydet(patch);
          uygula(aktifKat, item.ad);
          guvenli(() => sfx.play('tada'));
          guvenli(() => o.onCoins && o.onCoins());
          ciz();
          const btnYeni = izgara.querySelector('.gd-secili') || b;
          kutlaEfekt(btnYeni);
          guvenli(() => o.speak && o.speak(item.soz || 'Yeni kostüm açıldı!', { key: 'kostum' }));
        } else {
          guvenli(() => sfx.play('no'));
          b.classList.remove('gd-salla'); void b.offsetWidth; b.classList.add('gd-salla');
        }
      });
      izgara.append(b);
    }
  }

  zarBtn.addEventListener('click', () => {
    const pr = ilerleme();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const hatPool = [null, ...CATALOG.sapka.filter(x => isUnlocked(pr, 'sapka', x.ad)).map(x => x.ad)];
    const glPool = [null, ...CATALOG.gozluk.filter(x => isUnlocked(pr, 'gozluk', x.ad)).map(x => x.ad)];
    const backPool = [null, ...CATALOG.sirt.filter(x => isUnlocked(pr, 'sirt', x.ad)).map(x => x.ad)];
    const furPool = CATALOG.kurk.filter(x => isUnlocked(pr, 'kurk', x.ad)).map(x => x.ad);
    const h = pick(hatPool), gl = pick(glPool), bk = pick(backPool), fr = pick(furPool);
    guvenli(() => player.setCostume(h));
    guvenli(() => player.setGlasses?.(gl));
    guvenli(() => player.setBack?.(bk));
    guvenli(() => player.setFur?.(fr));
    kaydet({ kostum: h, gozluk: gl, sirt: bk, kurk: fr });
    guvenli(() => sfx.play('tada'));
    guvenli(() => player.triggerCelebrate?.());
    guvenli(() => o.onChange && o.onChange());
    ciz();
  });

  ciz();

  // Dokunuş sızıntısını önle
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
    if (w > h) cam.setViewOffset(w, h, w * 0.22, 0, w, h); else cam.setViewOffset(w, h, 0, h * 0.18, w, h);
  };
  kaydir();
  addEventListener('resize', kaydir);

  let bitti = false;
  function kapat() {
    if (bitti) return;
    bitti = true;
    removeEventListener('keydown', tus, true);
    removeEventListener('keyup', tus, true);
    removeEventListener('resize', kaydir);
    kok.classList.add('gd-kapaniyor');
    setTimeout(() => {
      kok.remove();
      ov.birak();
      if (cam) cam.clearViewOffset();
      resolve();
    }, 230);
  }
  function tus(e) {
    e.stopPropagation();
    if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Esc')) kapat();
  }
  addEventListener('keydown', tus, true);
  addEventListener('keyup', tus, true);
  kapatBtn.addEventListener('click', kapat);

  guvenli(() => o.speak && o.speak('Ne giymek istersin?'));
}

// ───────────────────────── Yardımcılar ─────────────────────────

function el(tag, cls, ...cocuklar) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const c of cocuklar.flat()) if (c != null) e.append(c);
  return e;
}

function basGeribildirimi(d) {
  const ac = () => d.classList.add('gd-bas');
  const kapa = () => d.classList.remove('gd-bas');
  d.addEventListener('pointerdown', ac);
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) d.addEventListener(t, kapa);
}

function cssYukle() {
  if (document.querySelector('link[href*="gardrop.css"]')) return Promise.resolve();
  return new Promise((resolve) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('../../css/gardrop.css', import.meta.url).href;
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
