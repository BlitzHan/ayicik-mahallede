// Keşif Defteri • Ayrı görev envanteri, mevcut profil ve yedekleme katmanı.
import { sfx } from '../core/sfx.js';
import { icon } from './festival.js';

const IDS = ['cati', 'orman', 'kiyi'];
const RECORD = 'kesifDefteriV1';
const GOLD = 15;
const clues = {
  cati: 'Kırmızı tenteye zıpla. Çatılardan uçurtmaya ulaş.',
  orman: 'Sarı çiçeğe bas. Açılan köprüden yuvaya git.',
  kiyi: 'İskeleden mavi sallara bin. Yelkenliye ulaş.',
  seyir: 'Sarı basamakları çık. Dürbünden Boğaz’a bak!',
};

function readState(profile) {
  const saved = profile[RECORD]?.done;
  const done = {};
  for (const id of IDS) if (saved?.[id] === true) done[id] = true;
  // Kilidi ayrı bir bayrak değil, yalnızca üç gerçek damga açar.
  return Object.freeze({ done: Object.freeze(done), unlocked: IDS.every(id => done[id]) });
}

const glyphs = {
  defter: '<path fill="#f8b947" d="M6 3h13a2 2 0 0 1 2 2v16H6q-3 0-3-3V6q0-3 3-3Z"/><path fill="#fff7da" d="M21 16H6a2.5 2.5 0 0 0 0 5h15Z"/><path d="M7 3v13m3-7 2 2 5-5"/>',
  altin: '<circle cx="12" cy="12" r="10" fill="#ffd54f" stroke="#f7a72c"/><path d="m12 5 2 4 5 .8-3.5 3.3.8 5-4.3-2.4-4.3 2.4.8-5L5 9.8l5-.8Z" fill="#b76d12" stroke="none"/>',
  kapat: '<path d="m6 6 12 12M6 18 18 6" stroke-width="3"/>',
  kilit: '<rect x="4.5" y="10" width="15" height="11" rx="3" fill="#ffd273"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  dur: '<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor"/>',
  damga: '<path d="m5 12 4 4 10-10" stroke-width="3.6"/>',
  seyir: '<path d="M8 5h8M3 14l3-9 3-2h6l3 2 3 9m-12 1h6"/><g fill="#6adde0"><circle cx="6" cy="15" r="4.5"/><circle cx="18" cy="15" r="4.5"/></g>',
};
const glyph = key => `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor"
  stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">${glyphs[key]}</svg>`;

// Çatı, yuva ve yelkenli: üzerlerindeki işaretler oyun alanındakilerle eşleşir.
// Metin ve emoji çizmek yerine her platformda aynı üç kartpostalı kullan.
const cards = {
  cati: `<path fill="#ffc47c" d="M-150 59Q-58 24 0 64q75-40 180 4 81-28 150-14v58h-480Z"/>
    <path fill="#fff0c7" d="M-18 99 57 43l66 46v21H-18Z"/>
    <path fill="#cb4634" d="M17 65V35h17v26M-21 105l77-68 71 52-8 9-63-44-67 58Z"/>
    <path d="M16 35h19M58 43l62 46" stroke="#fb785b" stroke-width="7"/>
    <circle cx="57" cy="82" r="13" fill="#3b7775" stroke="#ffe3a2" stroke-width="5"/>
    <path d="M45 82h25M57 70v25" stroke="#ffe3a2" stroke-width="3"/>
    <path d="M131 69q-3 17-30 5T76 58" fill="none" stroke="#623d43" stroke-width="2"/>
    <path fill="#e74133" d="m128 7 29 25-26 40-28-38Z"/>
    <path fill="#ffce39" d="m128 7 2 26-27 1Zm3 65-1-39 27-1Z"/>
    <path d="m128 7 29 25-26 40-28-38Z" fill="none" stroke="#ad3a28" stroke-width="2"/>
    <path fill="#f34836" d="m99 65 11 17 2-13-17 9Z"/>`,
  orman: `<path fill="#78ce99" d="M-150 27Q-60 12 0 36q58-43 120-8t60 6q70-41 150 0v76h-480Z"/>
    <path fill="#269076" d="M-150 77Q-80 49-18 76L-3 46 4 65 28 9l32 70-16-2 15 21h93l-18-14 20-39 26 41 24-56 27 54 99-20v46h-480Z"/>
    <path fill="#75422b" d="M130 110q23-49 3-110h33q-15 28-3 110Zm13-35Q89 88 53 61l29 23 59 5Z"/>
    <path fill="#52b366" d="M98 0a25 25 0 0 0 42 17q7 13 20 5 1 8 20 9 16 0 24-13 19 7 22-18Z"/>
    <path fill="#e89335" d="M63 54q-6-31 14-31 17 1 17 31Z"/>
    <circle cx="103" cy="42" r="18" fill="#5cacf5"/>
    <g fill="#184b58"><circle cx="80" cy="32" r="3"/><circle cx="99" cy="38" r="3"/></g>
    <path fill="#ffbe39" d="m83 35 13 4-12 6Zm11 6-10 5 11 4Z"/>
    <path fill="#ad5d2e" d="M52 49q27 7 78 0-5 33-38 32T52 49Z"/>
    <path fill="none" stroke="#edaf59" stroke-width="5" d="M53 58q31 11 65 3M71 72q34 1 58-19"/>
    <path stroke="#53b255" stroke-width="6" d="M32 81v30"/>
    <path d="M32 76v12m-6-6h12m-11-5 10 10m-10 0 10-10" stroke="#ffdc55" stroke-width="17"/>
    <circle cx="32" cy="82" r="7" fill="#e88224"/>`,
  kiyi: `<circle cx="145" cy="26" r="16" fill="#ffdb72"/>
    <path fill="#6dbdaa" d="M-150 56Q-85 15 0 65Q42 32 86 57T180 47Q277 34 330 56v46h-480Z"/>
    <path fill="#298bbd" d="M-150 67Q-90 58 0 66q24-6 62 0t118-4q77 9 150 0v48h-480Z"/>
    <path d="M22 35q11-10 20 0 6-13 17-11" fill="none" stroke="white" stroke-width="5"/>
    <path stroke="#71432c" stroke-width="4" d="M96 14v63"/>
    <path fill="#ff6247" d="M94 12h22l-20 9Zm7 13 34 38h-34Z"/>
    <path fill="#fff8e5" d="M91 19v44H56Z"/>
    <path fill="#e54e37" d="M46 69h99l-17 19H62Z"/>
    <path d="M50 70h93" stroke="#ffe3a3" stroke-width="6"/>
    <path d="M20 91q12-8 25 0t25 0 25 0 25 0 25 0 25 0M5 104q14-7 28-1t29-1" fill="none" stroke="#8de6f3" stroke-width="5"/>`,
};

function art(id) {
  return `<svg class="kd-resim" viewBox="0 0 180 110" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <rect width="180" height="110" fill="#9fe3f4"/>
    <path d="M5 23q2-10 12-8 12-16 22 0 10-1 12 8Z" fill="#fffdf7"/>
    ${cards[id]}</svg>`;
}

export function createJournal({store, routes, lookout, onGo, onPause, onUnlock}) {
  const names = Object.fromEntries(routes.map(r => [r.id, r.name]));
  names.seyir = lookout?.name || 'Boğaz Terası';
  let current = readState(store.progress()), active = '', picked = '', noticeLeft = 0;
  const hud = document.getElementById('hud');
  const launcher = document.createElement('button');
  launcher.id = 'kesif-dugme';
  launcher.type = 'button';
  launcher.hidden = true;
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', 'kesif-defteri');
  launcher.innerHTML = glyph('defter') + '<span>Keşif</span><small></small>';
  const notice = document.createElement('div');
  notice.id = 'kesif-odul';
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  hud.append(launcher, notice);

  const panel = document.createElement('dialog');
  panel.id = 'kesif-defteri';
  panel.setAttribute('aria-labelledby', 'kesif-baslik');
  // Sadece sabit şablon; veriler ve bölge adları textContent ile eklenir.
  panel.innerHTML = `
    <div class="kd-sayfa">
      <header>${glyph('defter')}<h2 id="kesif-baslik">Keşif Defteri</h2>
        <b id="kesif-sayac"></b>
        <button type="button" id="kesif-kapat" aria-label="Oyuna dön">${glyph('kapat')}</button>
      </header>
      <div class="kd-rotalar" role="group" aria-label="Yol seç">
        ${IDS.map(id => `<button type="button" data-rota="${id}">${art(id)}<span></span>
          <i aria-hidden="true">${glyph('damga')}</i></button>`).join('')}
      </div>
      <div class="kd-ipucu">
        <div>
          <p aria-live="polite"></p>
          <small>${icon('jump')} Sadece zıpla. Ayıcık yönünü bulur.</small>
        </div>
        <button type="button" id="kesif-git"></button>
      </div>
      <button type="button" data-rota="seyir">
        ${glyph('seyir')}<span></span><small></small><i aria-hidden="true"></i>
      </button>
    </div>`;
  document.body.append(panel);
  const find = selector => panel.querySelector(selector);
  const tiles = [...panel.querySelectorAll('[data-rota]')];
  const terrace = find('[data-rota="seyir"]');
  const go = find('#kesif-git');
  const count = () => Object.keys(current.done).length;
  const next = () => IDS.find(id => !current.done[id]) || 'seyir';
  const allowed = id => IDS.includes(id) || (id === 'seyir' && current.unlocked);

  function updateBadge() {
    const label = count() + '/3';
    launcher.querySelector('small').textContent = label;
    launcher.title = 'Keşif Defteri · ' + label;
    launcher.setAttribute('aria-label', launcher.title);
    launcher.classList.toggle('kd-tam', current.unlocked);
  }

  function select(id) {
    if (!allowed(id)) return;
    picked = id;
    for (const tile of tiles) tile.setAttribute('aria-pressed', String(tile.dataset.rota === id));
    const stopping = active === id;
    const text = stopping ? 'Yolu bırak' : current.done[id] ? 'Yeniden git' : 'Yola çık';
    go.innerHTML = (stopping ? glyph('dur') : icon('paw')) + text;
    go.classList.toggle('kd-dur', stopping);
    find('.kd-ipucu p').textContent = clues[id];
  }

  function open() {
    if (launcher.hidden || hud.hidden || panel.open || document.body.classList.contains('ilk-adim')) return;
    if (onPause(true) === false) return;
    notice.hidden = true;
    noticeLeft = 0;
    find('#kesif-sayac').textContent = count() + '/3';
    terrace.disabled = !current.unlocked;
    terrace.querySelector('small').textContent = current.unlocked ? 'Yol açık!' : '3 damga topla';
    terrace.querySelector('i').innerHTML = current.unlocked ? '›' : glyph('kilit');
    for (const tile of tiles) {
      const id = tile.dataset.rota;
      tile.querySelector('span').textContent = names[id];
      if (id === 'seyir') continue;
      const done = !!current.done[id];
      tile.querySelector('i').hidden = !done;
      tile.setAttribute('aria-label', names[id] + (done ? ' · Damgan var' : ''));
    }
    select(allowed(active) ? active : next());
    panel.showModal();
    find('[aria-pressed="true"]').focus({ preventScroll: true });
    panel.scrollTop = 0;
    sfx.play('open');
  }

  function close() {
    if (!panel.open) return;
    panel.close();
    launcher.blur();
    onPause(false);
  }

  launcher.onclick = open;
  find('#kesif-kapat').onclick = close;
  panel.oncancel = event => { event.preventDefault(); close(); };
  panel.onkeydown = event => {
    event.stopPropagation();
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const choices = tiles.filter(tile => !tile.disabled);
    const index = choices.findIndex(tile => tile.dataset.rota === picked);
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const tile = choices[(index + step + choices.length) % choices.length];
    tile.focus();
    select(tile.dataset.rota);
  };
  for (const tile of tiles) tile.onclick = () => {
    sfx.play('pop');
    select(tile.dataset.rota);
  };
  go.onclick = () => {
    if (!panel.open || !allowed(picked)) return;
    const id = picked === active ? '' : picked;
    close();
    onGo(id);
  };

  function sync() {
    close();
    current = readState(store.progress());
    active = picked = '';
    noticeLeft = 0;
    notice.hidden = launcher.hidden = true;
    updateBadge();
  }

  function complete(id) {
    if (!IDS.includes(id) || current.done[id]) return false;
    const profile = store.progress();
    const before = readState(profile);
    if (before.done[id]) return false;
    const journal = profile[RECORD];
    const patch = {
      [RECORD]: { ...journal, v: 1, done: { ...journal?.done, [id]: true } },
      altin: (Number(profile.altin) || 0) + GOLD,
    };
    // Aynı profil yazımı: damga saklanmadıysa altın da kalıcı olmaz. store,
    // Safari/kota hatalarında aynı canlı ilerleme nesnesini bellekte tutar.
    try { store.saveProgress(patch); }
    catch { Object.assign(profile, patch); }
    current = readState(patch);
    updateBadge();
    notice.textContent = (current.unlocked ? names.seyir + ' açıldı!' : names[id] + ' ✓') + '  +' + GOLD;
    notice.insertAdjacentHTML('beforeend', glyph('altin'));
    notice.setAttribute('aria-label', notice.textContent + ' altın');
    notice.hidden = false;
    noticeLeft = 3.5;
    if (current.unlocked) onUnlock?.(current);
    return true;
  }

  function update({visible, active: target, dt = 0}) {
    active = typeof target === 'string' ? target : target?.id || '';
    if (launcher.hidden !== !visible) launcher.hidden = !visible;
    if (noticeLeft > 0) {
      noticeLeft = Math.max(0, noticeLeft - dt);
      if (noticeLeft === 0 || !visible) notice.hidden = true;
    }
  }

  updateBadge();
  return { state: () => current, isUnlocked: () => current.unlocked, complete, sync, update, open, close };
}
