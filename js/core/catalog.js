// Ayıcık Mahallede — kostüm, gözlük, sırt aksesuarı ve kürk kataloğu.

export const CATEGORIES = [
  { id: 'sapka', ikon: '🧢', ad: 'Şapka' },
  { id: 'gozluk', ikon: '😎', ad: 'Gözlük' },
  { id: 'sirt', ikon: '🦸', ad: 'Sırt' },
  { id: 'kurk', ikon: '🐻', ad: 'Kürk' },
];

export const CATALOG = {
  sapka: [
    { ad: 'kep', ikon: '🧢', fiyat: 0, soz: 'Kasketin hazır!' },
    { ad: 'pervane', ikon: '🌀', fiyat: 5, soz: 'Pervaneli şapka açıldı!' },
    { ad: 'kulaklik', ikon: '🎧', fiyat: 10, soz: 'Havalı kulaklık açıldı!' },
    { ad: 'cicek', ikon: '🌸', fiyat: 15, soz: 'Çiçekli taç açıldı!' },
    { ad: 'korsan', ikon: '🏴‍☠️', fiyat: 22, soz: 'Korsan şapkası açıldı!' },
    { ad: 'fes', ikon: '🎩', fiyat: 30, soz: 'Kırmızı fes açıldı!' },
    { ad: 'sihirbaz', ikon: '🧙', fiyat: 40, soz: 'Sihirbaz şapkası açıldı!' },
    { ad: 'astronot', ikon: '🧑‍🚀', fiyat: 55, soz: 'Astronot kaskı açıldı!' },
    { ad: 'kask', ikon: '⛑️', fiyat: 70, soz: 'Yeşil kask açıldı!' },
    { ad: 'tac', ikon: '👑', fiyat: 90, soz: 'Altın taç açıldı!' },
  ],
  gozluk: [
    { ad: 'gunes', ikon: '😎', fiyat: 0, soz: 'Güneş gözlüğün hazır!' },
    { ad: 'yuvarlak', ikon: '🤓', fiyat: 8, soz: 'Yuvarlak gözlük açıldı!' },
    { ad: 'yildiz', ikon: '🤩', fiyat: 18, soz: 'Yıldızlı gözlük açıldı!' },
    { ad: 'maske', ikon: '🦸', fiyat: 28, soz: 'Kahraman maskesi açıldı!' },
  ],
  sirt: [
    { ad: 'canta', ikon: '🎒', fiyat: 0, soz: 'Sırt çantan hazır!' },
    { ad: 'pelerin', ikon: '🦸', fiyat: 12, soz: 'Süper kahraman pelerini açıldı!' },
    { ad: 'kanat', ikon: '🐝', fiyat: 25, soz: 'Arı kanatları açıldı!' },
    { ad: 'roket', ikon: '🚀', fiyat: 45, soz: 'Roket çantası açıldı!' },
  ],
  kurk: [
    { ad: 'klasik', ikon: '🐻', fiyat: 0, renk: '#a0622d', soz: 'Klasik kürk hazır!' },
    { ad: 'kutup', ikon: '🐻‍❄️', fiyat: 6, renk: '#eef6ff', soz: 'Kutup ayısı kürkü açıldı!' },
    { ad: 'panda', ikon: '🐼', fiyat: 14, renk: '#f5f5f5', soz: 'Panda kürkü açıldı!' },
    { ad: 'mavi', ikon: '💙', fiyat: 24, renk: '#3b9eff', soz: 'Mavi ayıcık kürkü açıldı!' },
    { ad: 'pembe', ikon: '🩷', fiyat: 32, renk: '#f06292', soz: 'Pembe ayıcık kürkü açıldı!' },
    { ad: 'altin', ikon: '✨', fiyat: 50, renk: '#f4b41a', soz: 'Altın ayıcık kürkü açıldı!' },
  ],
};

export const PROGRESS_FIELD = {
  sapka: 'kostum',
  gozluk: 'gozluk',
  sirt: 'sirt',
  kurk: 'kurk',
};

export function itemKey(kat, ad) {
  return `${kat}:${ad}`;
}

export function allItems() {
  const out = [];
  for (const kat of Object.keys(CATALOG)) {
    for (const item of CATALOG[kat]) out.push({ ...item, kat, key: itemKey(kat, item.ad) });
  }
  return out;
}

export function findItem(kat, ad) {
  const list = CATALOG[kat];
  if (!list || !ad) return null;
  const item = list.find(x => x.ad === ad);
  return item ? { ...item, kat, key: itemKey(kat, item.ad) } : null;
}

export function isUnlocked(pr, itemOrKat, adOpt) {
  const item = typeof itemOrKat === 'string' ? findItem(itemOrKat, adOpt) : itemOrKat;
  if (!item) return false;
  if (item.fiyat <= 0) return true;
  const esya = pr?.esya || [];
  if (esya.includes(item.key || itemKey(item.kat, item.ad))) return true;
  if (item.kat === 'sapka' && Array.isArray(pr?.kostumler) && pr.kostumler.includes(item.ad)) return true;
  return false;
}

export function hasAffordableLocked(pr) {
  const altin = pr?.altin || 0;
  return allItems().some(item => !isUnlocked(pr, item) && item.fiyat <= altin);
}

export function nextLockedGift(pr) {
  const locked = allItems().filter(item => !isUnlocked(pr, item));
  if (!locked.length) return null;
  locked.sort((a, b) => a.fiyat - b.fiyat);
  return locked[0];
}
