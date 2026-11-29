// Ses: efektler önce ses dosyasından (Kenney CC0, ses/efekt/*.m4a), yoksa prosedürel; döngülü müzik.
// Web Audio yoksa her çağrı sessizce hiçbir şey yapmaz.

let ctx = null, master = null, sfxBus = null, musicBus = null;
const vol = { sfx: 0.7, music: 0.15 };
let unlocked = false;
let speaking = false;
let muted = (() => {
  try {
    if (new URLSearchParams(location.search).get('sessiz') === '1') return true;
    return localStorage.getItem('ayi:sessiz') === '1';
  } catch (_) { return false; }
})();
function mixMusic() {
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(vol.music * (speaking ? 0.28 : 1), ctx.currentTime, speaking ? 0.07 : 0.32);
  if (engine && ctx && engine.active) {
    engine.gain.gain.setTargetAtTime(0.045 * (speaking ? 0.35 : 1), ctx.currentTime, 0.08);
  }
}

let engine = null;
function ensureEngine() {
  if (engine || !ctx || !sfxBus) return engine;
  try {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 56;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(sfxBus);
    osc.start();
    engine = { osc, lp, gain, active: false };
  } catch (_) { engine = null; }
  return engine;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music; musicBus.connect(master);
  } catch (_) { ctx = null; }
  return ctx;
}

// Kaydedilmiş efektler: ilk dokunuşta yüklenir; yüklenemeyen ad prosedürel sese düşer
const DOSYA = { jump: ['jump'], land: ['land'], coin: ['coin'], star: ['star'], yes: ['yes'], no: ['no'], pop: ['pop'],
  step: ['step0', 'step1', 'step2', 'step3'], open: ['open'], whoosh: ['whoosh'], bounce: ['bounce'] };
const KAZANC = { step: 0.35, land: 0.5, coin: 0.6, jump: 0.55 };
const tampon = {};
let yuklendi = false;
function yukle() {
  if (yuklendi || !ctx) return; yuklendi = true;
  const kok = new URL('../../ses/efekt/', import.meta.url);
  for (const [ad, dosyalar] of Object.entries(DOSYA)) {
    Promise.all(dosyalar.map(f => fetch(new URL(f + '.m4a', kok)).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))))
      .then(list => { tampon[ad] = list; }).catch(() => {});
  }
}
function calDosya(name, t, pitch = 1) {
  const list = tampon[name]; if (!list) return false;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = Math.max(0.5, Math.min(2.0, pitch * (0.97 + Math.random() * 0.06)));   // her seferinde hafif farklı
  g.gain.value = KAZANC[name] ?? 0.8;
  src.connect(g); g.connect(sfxBus); src.start(t);
  return true;
}

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// Tek nota: zarf + isteğe bağlı perde kayması ve filtre
function tone(freq, t, dur, { type = 'triangle', gain = 0.3, to = null, attack = 0.005, release = 0.08, dest = sfxBus, lp = null, vibrato = 0 } = {}) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  if (vibrato) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = 18; lg.gain.value = vibrato; l.connect(lg); lg.connect(o.frequency);
    l.start(t); l.stop(t + dur + release);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
  let node = o;
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
  node.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + release + 0.02);
}

let noiseBuf = null;
function noise(t, dur, { gain = 0.2, type = 'bandpass', freq = 1000, to = null, q = 1, attack = 0.01, dest = sfxBus } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t); s.stop(t + dur + 0.05);
}

const EFEKT = {
  jump(t, p = 1) { tone(330 * p, t, 0.16, { type: 'square', gain: 0.12, to: 760 * p, lp: 2200 }); },
  land(t) { tone(140, t, 0.08, { type: 'sine', gain: 0.3, to: 70 }); noise(t, 0.08, { gain: 0.06, type: 'lowpass', freq: 500 }); },
  coin(t, p = 1) { tone(988 * p, t, 0.06, { type: 'triangle', gain: 0.14, lp: 4200 }); tone(1319 * p, t + 0.06, 0.2, { type: 'triangle', gain: 0.14, lp: 4200 }); },
  star(t) {
    [72, 76, 79, 84, 88, 91].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.18, { type: 'triangle', gain: 0.2 }));
    tone(mtof(96), t + 0.45, 0.5, { type: 'sine', gain: 0.12, vibrato: 8 });
    noise(t + 0.4, 0.5, { gain: 0.05, type: 'highpass', freq: 6000 });
  },
  yes(t) { [72, 76, 79].forEach((m, i) => tone(mtof(m), t + i * 0.1, i === 2 ? 0.35 : 0.1, { type: 'triangle', gain: 0.22 })); },
  no(t) { tone(330, t, 0.28, { type: 'sine', gain: 0.18, to: 220, vibrato: 6 }); },
  pop(t, p = 1) { tone(560 * p, t, 0.06, { type: 'sine', gain: 0.25, to: 980 * p }); },
  step(t) { noise(t, 0.04, { gain: 0.05, type: 'lowpass', freq: 700 }); },
  splash(t) {
    noise(t, 0.6, { gain: 0.25, type: 'bandpass', freq: 1500, to: 300, q: 0.7 });
    [0.1, 0.22, 0.35].forEach((d, i) => tone(400 + i * 150, t + d, 0.06, { type: 'sine', gain: 0.1, to: 900 + i * 200 }));
  },
  open(t) { [60, 64, 67, 72].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.5 - i * 0.05, { type: 'triangle', gain: 0.16 })); },
  talk(t) {
    for (let i = 0; i < 4; i++) tone(320 + Math.random() * 280, t + i * 0.075, 0.05, { type: 'square', gain: 0.06, lp: 1800 });
  },
  whoosh(t) { noise(t, 0.35, { gain: 0.16, type: 'bandpass', freq: 400, to: 2400, q: 1.2 }); },
  bounce(t) { tone(160, t, 0.35, { type: 'sine', gain: 0.3, to: 620, vibrato: 25 }); },
  smash(t) {
    tone(180, t, 0.14, { type: 'triangle', gain: 0.34, to: 55 });
    noise(t, 0.22, { gain: 0.28, type: 'bandpass', freq: 950, to: 280, q: 0.8 });
    tone(660, t + 0.06, 0.12, { type: 'sine', gain: 0.16, to: 1120 });
  },
  dash(t) {
    noise(t, 0.22, { gain: 0.18, type: 'bandpass', freq: 500, to: 2800, q: 1.4 });
    tone(260, t, 0.16, { type: 'sine', gain: 0.22, to: 720 });
  },
  tada(t) {
    [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.065, i === 3 ? 0.42 : 0.14, { type: 'triangle', gain: 0.22 }));
    tone(mtof(96), t + 0.26, 0.45, { type: 'sine', gain: 0.12, vibrato: 6 });
  },
  meow(t) {
    tone(520, t, 0.14, { type: 'triangle', gain: 0.14, to: 820, lp: 2400 });
    tone(820, t + 0.14, 0.2, { type: 'triangle', gain: 0.12, to: 440, lp: 2200 });
  },
  seagull(t) {
    tone(1200, t, 0.12, { type: 'sine', gain: 0.08, to: 1750 });
    tone(1650, t + 0.15, 0.14, { type: 'sine', gain: 0.07, to: 1150 });
  },
  horn(t) {
    tone(146, t, 0.45, { type: 'triangle', gain: 0.18, lp: 900 });
    tone(220, t, 0.45, { type: 'sine', gain: 0.14 });
  },
  carHorn(t) {
    for (const d of [0, 0.16]) {
      tone(523, t + d, 0.11, { type: 'triangle', gain: 0.24, lp: 2600 });
      tone(659, t + d, 0.11, { type: 'square', gain: 0.08, lp: 2400 });
    }
  },
  carStart(t) {
    tone(90, t, 0.16, { type: 'triangle', gain: 0.2, to: 190, lp: 900 });
    tone(190, t + 0.15, 0.18, { type: 'triangle', gain: 0.16, to: 120, lp: 800 });
    noise(t, 0.14, { gain: 0.06, type: 'lowpass', freq: 500 });
  },
  carBoost(t) {
    noise(t, 0.34, { gain: 0.2, type: 'bandpass', freq: 420, to: 2600, q: 1.2 });
    tone(280, t, 0.28, { type: 'triangle', gain: 0.2, to: 920, lp: 3200 });
  },
  carBrake(t) {
    noise(t, 0.14, { gain: 0.12, type: 'bandpass', freq: 1800, to: 900, q: 2.0 });
    tone(320, t, 0.12, { type: 'sine', gain: 0.08, to: 160 });
  },
  wrench(t) {
    tone(680, t, 0.05, { type: 'triangle', gain: 0.2, to: 980 });
    tone(880, t + 0.065, 0.06, { type: 'triangle', gain: 0.18, to: 1240 });
  },
  boostPad(t) {
    [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.045, 0.09, { type: 'triangle', gain: 0.18 }));
    noise(t, 0.25, { gain: 0.16, type: 'bandpass', freq: 650, to: 2800, q: 1.3 });
  },
  lap(t) {
    [72, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.08, i === 2 ? 0.34 : 0.12, { type: 'triangle', gain: 0.24 }));
  },
};

const lastPlay = {};
const MIN_GAP = { step: 0.13, coin: 0.04, talk: 0.25 };

// ---------------- Müzik ----------------
const _ = null;
// mel/bass: 32 adım (sekizlik), kök notaya göre yarım ses farkı; null = sus
const PARCALAR = {
  baslik: {
    bpm: 112, root: 72, bassRoot: 48, lead: 'triangle', bassType: 'triangle', leadGain: 0.13,
    mel: [0, _, 4, _, 7, _, 4, _, 5, _, 9, _, 7, _, _, _, 4, _, 7, _, 12, _, 11, 9, 7, _, 5, _, 4, _, _, _],
    bass: [0, _, _, _, 7, _, _, _, 5, _, _, _, 7, _, _, _, 0, _, _, _, 7, _, _, _, 5, _, _, _, 7, _, _, _],
  },
  mahalle: {
    bpm: 104, root: 65, bassRoot: 41, lead: 'triangle', bassType: 'sine', leadGain: 0.12,
    mel: [0, _, 2, 4, 5, _, 4, 2, 0, _, -3, _, 0, _, _, _, 4, _, 5, 7, 9, _, 7, 5, 4, _, 2, _, 0, _, _, _],
    bass: [0, _, 7, _, 0, _, 7, _, 5, _, 12, _, 5, _, 12, _, 0, _, 7, _, 0, _, 7, _, 7, _, 2, _, 0, _, 7, _],
  },
  okul: {
    bpm: 120, root: 67, bassRoot: 43, lead: 'square', bassType: 'triangle', leadGain: 0.07, lp: 2600,
    mel: [0, 4, 7, 4, 0, 4, 7, 12, 11, 7, 9, 7, 4, _, _, _, 5, 9, 12, 9, 5, 9, 12, 14, 12, 11, 9, 7, 0, _, _, _],
    bass: [0, _, 7, _, 0, _, 7, _, 0, _, 7, _, 0, _, 7, _, 5, _, 0, _, 5, _, 0, _, 7, _, 2, _, 0, _, 7, _],
  },
  cami: {   // sakin, yumuşak, enstrümantal pentatonik
    bpm: 66, root: 62, bassRoot: 50, lead: 'sine', bassType: 'sine', leadGain: 0.12, attack: 0.08, pad: true,
    mel: [0, _, _, 2, 4, _, _, _, 7, _, 4, _, 2, _, _, _, 0, _, _, 2, 4, _, 7, _, 9, _, 7, _, 4, _, _, _],
    bass: [0, _, _, _, _, _, _, _, -5, _, _, _, _, _, _, _, -3, _, _, _, _, _, _, _, -5, _, _, _, _, _, _, _],
  },
  sahil: {  // yumuşak sahil melodisi
    bpm: 100, root: 69, bassRoot: 45, lead: 'triangle', bassType: 'triangle', leadGain: 0.08, lp: 1800,
    mel: [0, _, 4, 5, 7, _, 5, 4, 5, _, 4, 2, 0, _, _, _, 2, _, 4, 5, 7, _, 9, 7, 5, 4, 2, 4, 0, _, _, _],
    bass: [0, _, 7, 7, 0, _, 7, 7, 5, _, 12, 12, 7, _, 14, 14, 0, _, 7, 7, 0, _, 7, 7, 5, _, 7, _, 0, _, 7, 7],
  },
  yaris: {  // enerjik Mario Kart tarzı yarış melodisi
    bpm: 138, root: 72, bassRoot: 48, lead: 'square', bassType: 'triangle', leadGain: 0.065, lp: 2800,
    mel: [0, 4, 7, _, 9, 7, 4, _, 5, 9, 12, _, 11, 9, 7, _, 4, 7, 12, _, 14, 12, 9, _, 7, _, 5, 4, 2, _, 0, _],
    bass: [0, _, 7, _, 0, _, 7, _, 5, _, 12, _, 5, _, 12, _, 0, _, 7, _, 9, _, 4, _, 7, _, 2, _, 0, _, 7, _],
  },
};

let track = null;       // {def, bus, step, next}
let schedTimer = null;

function scheduleTrack() {
  if (!ctx || !track || !track.def) return;   // dosyadan çalan parçanın zamanlayıcısı yok
  const d = track.def, stepDur = 60 / d.bpm / 2;
  while (track.next < ctx.currentTime + 0.15) {
    const i = track.step % 32, t = track.next;
    const m = d.mel[i];
    if (m !== null && m !== undefined) {
      let len = 1; while (len < 4 && d.mel[(i + len) % 32] === null) len++;
      tone(mtof(d.root + m), t, stepDur * len * 0.9, { type: d.lead, gain: d.leadGain, attack: d.attack || 0.01, release: 0.1, dest: track.bus, lp: d.lp || null });
    }
    const b = d.bass[i];
    if (b !== null && b !== undefined) {
      let len = 1; while (len < 8 && d.bass[(i + len) % 32] === null) len++;
      tone(mtof(d.bassRoot + b), t, stepDur * len * (d.pad ? 1 : 0.6), { type: d.bassType, gain: d.pad ? 0.1 : 0.16, attack: d.pad ? 0.3 : 0.01, release: d.pad ? 0.6 : 0.08, dest: track.bus });
    }
    track.step++; track.next += stepDur;
  }
}

function startScheduler() {
  if (schedTimer) return;
  schedTimer = setInterval(scheduleTrack, 30);
}

let wantedMusic = null;

// Bölge müzikleri (OpenGameArt CC0, ses/muzik/*.m4a); yoksa prosedürel parça çalar
const MUZIK = { baslik: 'baslik', mahalle: 'mahalle', okul: 'okul', cami: 'cami', sahil: 'mahalle' };
const MUZIK_KAZANC = { baslik: 0.55, mahalle: 0.5, okul: 0.45, cami: 0.5, sahil: 0.45 };
const muzikTampon = {};
function muzikYukle(name) {
  if (!muzikTampon[name]) {
    muzikTampon[name] = fetch(new URL(`../../ses/muzik/${MUZIK[name]}.m4a`, import.meta.url))
      .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
      .catch(() => null);
  }
  return muzikTampon[name];
}

function prosedurel(name) {
  if (!PARCALAR[name]) return;
  const now = ctx.currentTime;
  try {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(1, now + 0.8);
      bus.connect(musicBus);
      track = { name, def: PARCALAR[name], bus, step: 0, next: now + 0.1 };
      startScheduler();
    } catch (_) {}
}

export const sfx = {
  isMuted() { return muted; },
  setMuted(val) {
    muted = !!val;
    try {
      if (new URLSearchParams(location.search).get('sessiz') !== '1') {
        localStorage.setItem('ayi:sessiz', muted ? '1' : '0');
      }
    } catch (_) {}
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.04);
    }
    if (muted && engine && ctx) {
      engine.active = false;
      engine.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
    }
    if (!muted) {
      if (!ctx) sfx.unlock();
      else { try { ctx.resume?.(); } catch (_) {} }
      if (wantedMusic && !track) sfx.music(wantedMusic);
    }
  },
  unlock() {
    if (muted) return;
    if (!ensure()) return;
    try {
      ctx.resume?.();
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
      s.buffer = b; s.connect(ctx.destination); s.start(0);
    } catch (_) {}
    unlocked = true; yukle();
    if (wantedMusic && !track) sfx.music(wantedMusic);
  },
  play(name, opts) {
    if (muted || !ctx || !unlocked || (!EFEKT[name] && !tampon[name])) return;
    try {
      const now = ctx.currentTime;
      if (MIN_GAP[name] && now - (lastPlay[name] || -1) < MIN_GAP[name]) return;
      lastPlay[name] = now;
      const pitch = opts && typeof opts.pitch === 'number' ? opts.pitch : 1;
      if (!calDosya(name, now + 0.005, pitch)) EFEKT[name]?.(now + 0.005, pitch);
    } catch (_) {}
  },
  music(name) {
    wantedMusic = name || null;
    if (muted || !ctx || !unlocked) return;
    if (track && track.name === name) return;
    try {
      const now = ctx.currentTime;
      if (track) {   // eski parçayı yumuşakça kıs
        const old = track.bus, oldSrc = track.src;
        if (oldSrc) setTimeout(() => { try { oldSrc.stop(); } catch (_) {} }, 900);
        old.gain.setValueAtTime(old.gain.value, now);
        old.gain.linearRampToValueAtTime(0.0001, now + 0.6);
        setTimeout(() => { try { old.disconnect(); } catch (_) {} }, 900);
        track = null;
      }
      if (!name) return;
      if (MUZIK[name]) {
        const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(musicBus);
        const tr = { name, bus, src: null }; track = tr;
        muzikYukle(name).then(buf => {
          if (track !== tr) return;   // bu arada başka parçaya geçildi
          if (!buf) { track = null; bus.disconnect(); if (PARCALAR[name]) { const w = wantedMusic; wantedMusic = null; prosedurel(name); wantedMusic = w; } return; }
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(bus);
          const t = ctx.currentTime; src.start(t + 0.05); tr.src = src;
          bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(MUZIK_KAZANC[name] ?? 0.5, t + 1.2);
        });
        return;
      }
      prosedurel(name);
    } catch (_) {}
  },
  ambience(region) {
    if (muted || !ctx || ctx.state !== 'running' || speaking || track?.name !== region) return;
    const t = ctx.currentTime + 0.02;
    const dest = track.bus;
    if (region === 'sahil') {
      noise(t, 2.6, { gain: 0.14, type: 'lowpass', freq: 1200, to: 370, attack: 0.85, dest });
      if (Math.random() < 0.45) EFEKT.seagull(t + 0.4);
    } else if (region === 'mahalle' || region === 'cami') {
      const pitch = 1550 + Math.random() * 260;
      tone(pitch, t, 0.13, { type: 'sine', gain: 0.035, to: pitch * 1.35, attack: 0.035, dest });
      tone(pitch * 1.24, t + 0.21, 0.15, { type: 'sine', gain: 0.026, to: pitch, attack: 0.035, dest });
    }
  },
  setSpeaking(value) { speaking = value; mixMusic(); },
  setVolume(s, m) {
    if (typeof s === 'number') vol.sfx = Math.max(0, Math.min(1, s));
    if (typeof m === 'number') vol.music = Math.max(0, Math.min(1, m));
    if (sfxBus) sfxBus.gain.value = vol.sfx;
    mixMusic();
  },
  setEngine(active, speed0to1 = 0, throttle = 0) {
    if (!ctx) return;
    if (!active || muted || !unlocked) {
      if (engine && engine.active) {
        engine.active = false;
        engine.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
      }
      return;
    }
    const eng = ensureEngine();
    if (!eng) return;
    eng.active = true;
    const sp = Math.max(0, Math.min(1, speed0to1));
    const th = throttle ? 14 : 0;
    const freq = 56 + sp * 75 + th;
    const cut = 260 + sp * 260 + th * 4;
    const targetGain = 0.045 * (speaking ? 0.35 : 1);
    const now = ctx.currentTime;
    eng.osc.frequency.setTargetAtTime(freq, now, 0.08);
    eng.lp.frequency.setTargetAtTime(cut, now, 0.08);
    eng.gain.gain.setTargetAtTime(targetGain, now, 0.08);
  },
};

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  try {
    if (document.hidden && engine && engine.active) {
      engine.active = false;
      engine.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
    }
    document.hidden ? ctx.suspend() : (unlocked && ctx.resume());
  } catch (_) {}
});
