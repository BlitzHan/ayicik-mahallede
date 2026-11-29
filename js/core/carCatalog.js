// Ayıcık Mahallede — araba renk, Mario Kart tarzı tekerlek, gövde ve aksesuar kataloğu.

export const DEFAULT_CAR = {
  renk: 'kirmizi',
  teker: 'standart',
  govde: 'kart',
  aksesuar: 'kanat',
};

export const CAR_CATEGORIES = [
  { id: 'renk', ikon: '🎨', ad: 'Renk' },
  { id: 'teker', ikon: '🛞', ad: 'Tekerlek' },
  { id: 'govde', ikon: '🏎️', ad: 'Gövde' },
  { id: 'aksesuar', ikon: '✨', ad: 'Aksesuar' },
];

export const CAR_CATALOG = {
  renk: [
    { ad: 'kirmizi', ikon: '❤️', hex: '#e53935', fiyat: 0, soz: 'Kırmızı araban hazır!' },
    { ad: 'mavi', ikon: '💙', hex: '#1e88e5', fiyat: 0, soz: 'Mavi araban hazır!' },
    { ad: 'sari', ikon: '💛', hex: '#fdd835', fiyat: 0, soz: 'Sarı araban hazır!' },
    { ad: 'yesil', ikon: '💚', hex: '#43a047', fiyat: 0, soz: 'Yeşil araban hazır!' },
    { ad: 'turuncu', ikon: '🧡', hex: '#fb8c00', fiyat: 0, soz: 'Turuncu araban hazır!' },
    { ad: 'mor', ikon: '💜', hex: '#8e24aa', fiyat: 0, soz: 'Mor araban hazır!' },
    { ad: 'pembe', ikon: '🩷', hex: '#ec407a', fiyat: 0, soz: 'Pembe araban hazır!' },
    { ad: 'turkuaz', ikon: '🩵', hex: '#00acc1', fiyat: 0, soz: 'Turkuaz araban hazır!' },
    { ad: 'beyaz', ikon: '🤍', hex: '#f5f5f5', fiyat: 0, soz: 'Beyaz araban hazır!' },
    { ad: 'altin', ikon: '✨', hex: '#f4b41a', fiyat: 10, soz: 'Altın araba açıldı!' },
  ],
  teker: [
    {
      ad: 'standart', ikon: '🛞', fiyat: 0, soz: 'Standart tekerlekler takıldı!',
      stats: { hiz: 3, donus: 3, ziplama: 3 },
      physics: { wheelRadius: 0.34, wheelWidth: 0.24, lift: 0, maxSpeed: 12.0, accel: 16, turnRate: 2.35, bounceMul: 1.0, trail: null },
    },
    {
      ad: 'canavar', ikon: '🦖', fiyat: 0, soz: 'Dev canavar tekerlekleri takıldı!',
      stats: { hiz: 3, donus: 2, ziplama: 5 },
      physics: { wheelRadius: 0.50, wheelWidth: 0.34, lift: 0.18, maxSpeed: 11.4, accel: 15, turnRate: 2.05, bounceMul: 1.22, trail: 'dust' },
    },
    {
      ad: 'yaris', ikon: '🏎️', fiyat: 0, soz: 'Hızlı yarış tekerlekleri takıldı!',
      stats: { hiz: 5, donus: 3, ziplama: 2 },
      physics: { wheelRadius: 0.32, wheelWidth: 0.32, lift: -0.02, maxSpeed: 14.0, accel: 19, turnRate: 2.4, bounceMul: 0.95, trail: null },
    },
    {
      ad: 'mini', ikon: '🛼', fiyat: 0, soz: 'Mini paten tekerlekleri takıldı!',
      stats: { hiz: 3, donus: 5, ziplama: 3 },
      physics: { wheelRadius: 0.25, wheelWidth: 0.20, lift: -0.06, maxSpeed: 11.2, accel: 22, turnRate: 2.9, bounceMul: 1.0, trail: null },
    },
    {
      ad: 'ahsap', ikon: '🪵', fiyat: 0, soz: 'Ahşap tekerlekler takıldı!',
      stats: { hiz: 2, donus: 4, ziplama: 4 },
      physics: { wheelRadius: 0.38, wheelWidth: 0.18, lift: 0.05, maxSpeed: 11.0, accel: 15, turnRate: 2.5, bounceMul: 1.08, trail: null },
    },
    {
      ad: 'yildiz', ikon: '⭐', fiyat: 8, soz: 'Yıldızlı tekerlekler açıldı!',
      stats: { hiz: 4, donus: 4, ziplama: 4 },
      physics: { wheelRadius: 0.36, wheelWidth: 0.26, lift: 0.02, maxSpeed: 13.4, accel: 20, turnRate: 2.65, bounceMul: 1.1, trail: 'sparkle' },
    },
    {
      ad: 'gokkusagi', ikon: '🌈', fiyat: 12, soz: 'Gökkuşağı tekerlekleri açıldı!',
      stats: { hiz: 5, donus: 5, ziplama: 4 },
      physics: { wheelRadius: 0.37, wheelWidth: 0.28, lift: 0.03, maxSpeed: 14.2, accel: 21, turnRate: 2.8, bounceMul: 1.12, trail: 'sparkle' },
    },
  ],
  govde: [
    { ad: 'kart', ikon: '🏎️', fiyat: 0, soz: 'Yarış kartı seçildi!', bonus: { hiz: 0, donus: 1, ziplama: 0 } },
    { ad: 'araba', ikon: '🚗', fiyat: 0, soz: 'Şirin araba seçildi!', bonus: { hiz: 0, donus: 0, ziplama: 0 } },
    { ad: 'cip', ikon: '🚙', fiyat: 0, soz: 'Güçlü cip seçildi!', bonus: { hiz: 0, donus: 0, ziplama: 1 } },
    { ad: 'roket', ikon: '🚀', fiyat: 10, soz: 'Roket gövdesi açıldı!', bonus: { hiz: 1, donus: 0, ziplama: 1 } },
  ],
  aksesuar: [
    { ad: 'yok', ikon: '🚫', fiyat: 0, soz: 'Aksesuar çıkarıldı!' },
    { ad: 'kanat', ikon: '🏁', fiyat: 0, soz: 'Yarış kanadı takıldı!' },
    { ad: 'siren', ikon: '🚨', fiyat: 0, soz: 'Işıklı siren takıldı!' },
    { ad: 'bayrak', ikon: '🚩', fiyat: 0, soz: 'Yarış bayrağı takıldı!' },
    { ad: 'roket', ikon: '🔥', fiyat: 8, soz: 'Turbo roketler açıldı!' },
  ],
};

export function carItemKey(kat, ad) {
  return `araba_${kat}:${ad}`;
}

export function findCarItem(kat, ad) {
  const list = CAR_CATALOG[kat];
  if (!list || !ad) return null;
  const item = list.find(x => x.ad === ad);
  return item ? { ...item, kat, key: carItemKey(kat, item.ad) } : null;
}

export function normalizeCarConfig(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {};
  return {
    renk: findCarItem('renk', cfg.renk)?.ad || DEFAULT_CAR.renk,
    teker: findCarItem('teker', cfg.teker)?.ad || DEFAULT_CAR.teker,
    govde: findCarItem('govde', cfg.govde)?.ad || DEFAULT_CAR.govde,
    aksesuar: findCarItem('aksesuar', cfg.aksesuar)?.ad || DEFAULT_CAR.aksesuar,
  };
}

export function isCarItemUnlocked(pr, kat, ad) {
  const item = findCarItem(kat, ad);
  if (!item) return false;
  if (item.fiyat <= 0) return true;
  const esya = pr?.esya || [];
  return esya.includes(item.key);
}

export function hasAffordableCarItem(pr) {
  const altin = pr?.altin || 0;
  for (const kat of Object.keys(CAR_CATALOG)) {
    for (const item of CAR_CATALOG[kat]) {
      if (!isCarItemUnlocked(pr, kat, item.ad) && item.fiyat <= altin) return true;
    }
  }
  return false;
}

const clampStat = v => Math.max(1, Math.min(5, v));

export function computeCarStats(cfg) {
  const norm = normalizeCarConfig(cfg);
  const teker = findCarItem('teker', norm.teker) || findCarItem('teker', DEFAULT_CAR.teker);
  const govde = findCarItem('govde', norm.govde) || findCarItem('govde', DEFAULT_CAR.govde);
  const ak = norm.aksesuar;

  const baseStats = teker.stats || { hiz: 3, donus: 3, ziplama: 3 };
  const bonus = govde.bonus || { hiz: 0, donus: 0, ziplama: 0 };
  const turboHiz = ak === 'roket' ? 1 : 0;

  const hiz = clampStat(baseStats.hiz + bonus.hiz + turboHiz);
  const donus = clampStat(baseStats.donus + bonus.donus);
  const ziplama = clampStat(baseStats.ziplama + bonus.ziplama);

  const p = teker.physics || {};
  const maxSpeed = (p.maxSpeed ?? 12.0) + bonus.hiz * 0.8 + turboHiz * 0.8;
  const accel = (p.accel ?? 16) + bonus.hiz * 1.5 + turboHiz * 2.0;
  const turnRate = (p.turnRate ?? 2.35) + bonus.donus * 0.16;
  const bounceMul = (p.bounceMul ?? 1.0) + bonus.ziplama * 0.08;

  return {
    hiz,
    donus,
    ziplama,
    wheelRadius: p.wheelRadius ?? 0.34,
    wheelWidth: p.wheelWidth ?? 0.24,
    lift: p.lift ?? 0,
    maxSpeed,
    accel,
    turnRate,
    bounceMul,
    trail: p.trail || (ak === 'roket' ? 'sparkle' : null),
  };
}
