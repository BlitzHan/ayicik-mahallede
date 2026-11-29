// Prosedürel çizgi film tarzı özelleştirilebilir 3D araba (Mario Kart tarzı tekerlekler, gövde, aksesuarlar).
import * as THREE from 'three';
import { toon } from './bear.js';
import { normalizeCarConfig, findCarItem, computeCarStats } from '../core/carCatalog.js';

const OUTLINE = new THREE.MeshBasicMaterial({ color: '#2b1a10', side: THREE.BackSide });
OUTLINE.userData.outline = true;

const SHADOW_GEO = new THREE.CircleGeometry(0.95, 24);
const SHADOW_MAT = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.82)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ color: '#000', map, transparent: true, opacity: 0.38, depthWrite: false });
})();

function addPart(geo, mat, sx, sy, sz, x, y, z, parent, outline = true) {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  parent.add(m);
  if (outline) {
    const o = new THREE.Mesh(geo, OUTLINE);
    o.userData.outline = true;
    o.scale.set(sx * 1.05 + 0.025, sy * 1.05 + 0.025, sz * 1.05 + 0.025);
    o.position.set(x, y, z);
    parent.add(o);
  }
  return m;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 18);
const CYL_LOW = new THREE.CylinderGeometry(1, 1, 1, 10);
const SPH = new THREE.SphereGeometry(1, 16, 12);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const TORUS = new THREE.TorusGeometry(1, 0.22, 8, 22);

function clearGroup(g) {
  while (g.children.length) {
    const c = g.children[0];
    g.remove(c);
  }
}

export function createCar(initialCfg) {
  let cfg = normalizeCarConfig(initialCfg);
  let stats = computeCarStats(cfg);

  const group = new THREE.Group();
  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  const bodyGroup = new THREE.Group();
  const addonGroup = new THREE.Group();
  const seatAnchor = new THREE.Object3D();
  chassisPivot.add(bodyGroup, addonGroup, seatAnchor);

  const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.0, 1.38, 1);

  // 4 tekerlek yuvası: [solÖn, sağÖn, solArka, sağArka]
  const corners = [
    { front: true, side: 1 },
    { front: true, side: -1 },
    { front: false, side: 1 },
    { front: false, side: -1 },
  ].map(c => {
    const steerPivot = new THREE.Group();
    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    group.add(steerPivot);
    return { ...c, steerPivot, spinPivot };
  });

  // Animasyon referansları
  let steeringWheel = null;
  let brakeLights = [];
  let sirenLights = null;
  let flagMesh = null;
  let boostFlames = [];
  let bounceT = 0;
  let animTime = 0;
  let pitchSmooth = 0;
  let rollSmooth = 0;

  function buildWheelMesh(spinPivot, tekerAd, side, r, w) {
    clearGroup(spinPivot);
    const tireMat = toon('#24272c');
    const darkMat = toon('#37474f');
    const rimGold = toon('#ffd54f', { emissive: '#5a3d00' });
    const rimRed = toon('#e53935');
    const rimSilver = toon('#cfd8dc');

    if (tekerAd === 'canavar') {
      // Dev canavar tekerlek: büyük lastik + dış dişler
      const wheel = new THREE.Group();
      wheel.rotation.z = Math.PI / 2;
      spinPivot.add(wheel);

      addPart(CYL, tireMat, r * 0.92, w, r * 0.92, 0, 0, 0, wheel);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const lug = new THREE.Mesh(BOX, tireMat);
        lug.scale.set(0.11, w * 0.92, 0.14);
        lug.position.set(Math.cos(a) * (r * 0.92), 0, Math.sin(a) * (r * 0.92));
        lug.rotation.y = -a;
        wheel.add(lug);
      }
      addPart(CYL_LOW, toon('#ff7043'), r * 0.54, w + 0.03, r * 0.54, 0, 0, 0, wheel, false);
      addPart(CYL_LOW, rimGold, r * 0.24, w + 0.06, r * 0.24, 0, 0, 0, wheel, false);
      return;
    }

    const wheel = new THREE.Group();
    wheel.rotation.z = Math.PI / 2;
    spinPivot.add(wheel);

    if (tekerAd === 'yaris') {
      // Geniş yarış slick tekerlek + kırmızı halka
      addPart(CYL, toon('#1b1e23'), r, w, r, 0, 0, 0, wheel);
      addPart(CYL, rimRed, r * 0.68, w + 0.02, r * 0.68, 0, 0, 0, wheel, false);
      addPart(CYL, darkMat, r * 0.54, w + 0.035, r * 0.54, 0, 0, 0, wheel, false);
      addPart(CYL_LOW, rimSilver, r * 0.24, w + 0.05, r * 0.24, 0, 0, 0, wheel, false);
      return;
    }

    if (tekerAd === 'mini') {
      // Mario Kart Roller mini tekerlek
      addPart(CYL, toon('#29b6f6'), r, w, r, 0, 0, 0, wheel);
      addPart(CYL, toon('#ffffff'), r * 0.65, w + 0.02, r * 0.65, 0, 0, 0, wheel, false);
      addPart(CYL_LOW, toon('#ffd54f'), r * 0.34, w + 0.04, r * 0.34, 0, 0, 0, wheel, false);
      return;
    }

    if (tekerAd === 'ahsap') {
      // Ahşap vagon tekerleği
      addPart(CYL, toon('#8d5a2b'), r, w, r, 0, 0, 0, wheel);
      const band = new THREE.Mesh(TORUS, darkMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(r * 0.88, r * 0.88, 0.35);
      wheel.add(band);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(BOX, toon('#5d3a1a'));
        sp.scale.set(r * 1.6, w + 0.025, 0.06);
        sp.rotation.y = (i / 3) * Math.PI;
        wheel.add(sp);
      }
      addPart(CYL_LOW, rimGold, r * 0.28, w + 0.05, r * 0.28, 0, 0, 0, wheel, false);
      return;
    }

    if (tekerAd === 'yildiz') {
      // Altın yıldızlı tekerlek
      addPart(CYL, tireMat, r, w, r, 0, 0, 0, wheel);
      addPart(CYL, rimGold, r * 0.64, w + 0.02, r * 0.64, 0, 0, 0, wheel, false);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const bar = new THREE.Mesh(BOX, toon('#fff8e1', { emissive: '#665000' }));
        bar.scale.set(0.06, w + 0.04, r * 0.52);
        bar.position.set(Math.sin(a) * r * 0.25, 0, Math.cos(a) * r * 0.25);
        bar.rotation.y = a;
        wheel.add(bar);
      }
      return;
    }

    if (tekerAd === 'gokkusagi') {
      // Gökkuşağı tekerlek
      addPart(CYL, tireMat, r, w, r, 0, 0, 0, wheel);
      const cols = ['#ef5350', '#ffca28', '#66bb6a', '#29b6f6', '#ab47bc'];
      cols.forEach((col, i) => {
        const rr = r * (0.76 - i * 0.12);
        addPart(CYL, toon(col, { emissive: new THREE.Color(col).multiplyScalar(0.18) }), rr, w + 0.02 + i * 0.008, rr, 0, 0, 0, wheel, false);
      });
      return;
    }

    // Standart kart tekerleği
    addPart(CYL, tireMat, r, w, r, 0, 0, 0, wheel);
    addPart(CYL, rimGold, r * 0.58, w + 0.02, r * 0.58, 0, 0, 0, wheel, false);
    for (let i = 0; i < 2; i++) {
      const sp = new THREE.Mesh(BOX, rimSilver);
      sp.scale.set(r * 0.98, w + 0.035, 0.055);
      sp.rotation.y = i * Math.PI / 2;
      wheel.add(sp);
    }
    addPart(CYL_LOW, darkMat, r * 0.22, w + 0.05, r * 0.22, 0, 0, 0, wheel, false);
  }

  function buildBody() {
    clearGroup(bodyGroup);
    brakeLights = [];
    steeringWheel = null;

    const renkDef = findCarItem('renk', cfg.renk);
    const hex = renkDef?.hex || '#e53935';
    const paint = toon(hex);
    const accent = toon('#ffffff');
    const dark = toon('#2c333b');
    const chrome = toon('#cfd8dc');
    const seatMat = toon('#3e2723');
    const lightFront = toon('#fff59d', { emissive: '#fbc02d' });
    const govde = cfg.govde;

    // Alt şasi tabanı
    addPart(BOX, dark, 0.88, 0.14, 1.85, 0, 0.08, 0.02, bodyGroup);

    if (govde === 'araba') {
      // Şirin spor/klasik üstü açık araba
      addPart(BOX, paint, 0.98, 0.34, 1.98, 0, 0.28, 0.02, bodyGroup);
      addPart(BOX, paint, 0.84, 0.22, 0.72, 0, 0.46, 0.56, bodyGroup);
      // Beyaz yarış şeridi
      addPart(BOX, accent, 0.22, 0.03, 0.74, 0, 0.575, 0.56, bodyGroup, false);
      // Ön cam çerçevesi
      const ws = addPart(BOX, toon('#b3e5fc', { transparent: true, opacity: 0.75 }), 0.78, 0.3, 0.06, 0, 0.68, 0.34, bodyGroup, false);
      ws.rotation.x = -0.35;
      addPart(BOX, chrome, 0.82, 0.05, 0.08, 0, 0.81, 0.28, bodyGroup, false);
      // Tamponlar
      addPart(BOX, chrome, 1.04, 0.12, 0.14, 0, 0.16, 1.02, bodyGroup);
      addPart(BOX, chrome, 1.04, 0.12, 0.14, 0, 0.16, -0.96, bodyGroup);
      seatAnchor.position.set(0, 0.24, -0.18);
    } else if (govde === 'cip') {
      // Güçlü yüksek cip
      addPart(BOX, paint, 1.04, 0.44, 1.98, 0, 0.34, 0.02, bodyGroup);
      addPart(BOX, paint, 0.94, 0.26, 0.78, 0, 0.56, 0.54, bodyGroup);
      // Ön koruma demiri
      addPart(BOX, chrome, 0.9, 0.24, 0.12, 0, 0.28, 1.06, bodyGroup);
      // Arka roll-bar
      for (const sx of [-0.4, 0.4]) addPart(CYL_LOW, dark, 0.05, 0.52, 0.05, sx, 0.76, -0.68, bodyGroup, false);
      addPart(BOX, dark, 0.9, 0.08, 0.1, 0, 1.0, -0.68, bodyGroup);
      seatAnchor.position.set(0, 0.32, -0.18);
    } else if (govde === 'roket') {
      // Roket gövdesi: yuvarlak burun konisi + aerodinamik yan kanatçıklar
      const nose = addPart(SPH, paint, 0.48, 0.34, 1.05, 0, 0.3, 0.06, bodyGroup);
      nose.scale.set(0.48, 0.34, 1.05);
      addPart(BOX, paint, 0.92, 0.28, 1.55, 0, 0.24, -0.05, bodyGroup);
      addPart(BOX, accent, 0.24, 0.04, 0.85, 0, 0.46, 0.5, bodyGroup, false);
      // Yan kanatçıklar
      for (const s of [-1, 1]) {
        const fin = addPart(BOX, paint, 0.28, 0.06, 0.65, s * 0.54, 0.24, -0.35, bodyGroup);
        fin.rotation.z = s * 0.22;
      }
      seatAnchor.position.set(0, 0.24, -0.18);
    } else {
      // Mario Kart tarzı go-kart
      addPart(BOX, paint, 0.76, 0.22, 1.72, 0, 0.22, 0.06, bodyGroup);
      // Ön burun konisi
      const nose = addPart(BOX, paint, 0.58, 0.24, 0.62, 0, 0.28, 0.68, bodyGroup);
      nose.rotation.x = 0.18;
      // Ön numara / şerit plakası
      addPart(BOX, accent, 0.36, 0.03, 0.42, 0, 0.41, 0.66, bodyGroup, false);
      // Yan tampon podları
      for (const s of [-1, 1]) addPart(BOX, paint, 0.2, 0.18, 0.95, s * 0.46, 0.21, -0.04, bodyGroup);
      seatAnchor.position.set(0, 0.20, -0.18);
    }

    // Koltuk arkalığı
    addPart(BOX, seatMat, 0.58, 0.12, 0.52, 0, seatAnchor.position.y + 0.04, seatAnchor.position.z + 0.02, bodyGroup, false);
    const back = addPart(BOX, seatMat, 0.56, 0.44, 0.12, 0, seatAnchor.position.y + 0.24, seatAnchor.position.z - 0.22, bodyGroup);
    back.rotation.x = -0.18;

    // Farlar (+Z ön)
    for (const s of [-1, 1]) {
      const hl = addPart(SPH, lightFront, 0.11, 0.11, 0.08, s * 0.32, 0.34, 0.96, bodyGroup, false);
      hl.userData.headlight = true;
      // Arka stop lambaları (-Z arka)
      const blMat = toon('#d50000', { emissive: '#4a0000' }).clone();
      const bl = addPart(BOX, blMat, 0.16, 0.1, 0.06, s * 0.32, 0.32, -0.94, bodyGroup, false);
      brakeLights.push(blMat);
      // İki egzoz borusu
      const ex = addPart(CYL_LOW, chrome, 0.06, 0.28, 0.06, s * 0.22, 0.22, -1.0, bodyGroup);
      ex.rotation.x = Math.PI / 2 - 0.2;
    }

    // Direksiyon kolonu + dönen direksiyon simidi
    const colY = seatAnchor.position.y + 0.38;
    const colZ = 0.30;
    const col = addPart(CYL_LOW, dark, 0.04, 0.42, 0.04, 0, colY - 0.12, colZ + 0.08, bodyGroup, false);
    col.rotation.x = 0.55;

    const swPivot = new THREE.Group();
    swPivot.position.set(0, colY, colZ - 0.02);
    swPivot.rotation.x = 0.52;
    bodyGroup.add(swPivot);

    steeringWheel = new THREE.Group();
    swPivot.add(steeringWheel);
    const rim = new THREE.Mesh(TORUS, dark);
    rim.scale.set(0.22, 0.22, 0.18);
    steeringWheel.add(rim);
    // Üst merkez kırmızı şerit (direksiyon dönüşü kolay görülsün)
    const topMark = new THREE.Mesh(BOX, toon('#ff3d00'));
    topMark.scale.set(0.06, 0.06, 0.07);
    topMark.position.set(0, 0.22, 0);
    steeringWheel.add(topMark);
    const sp = new THREE.Mesh(BOX, chrome);
    sp.scale.set(0.36, 0.045, 0.04);
    steeringWheel.add(sp);
    const hub = new THREE.Mesh(CYL_LOW, toon('#ffd54f'));
    hub.rotation.x = Math.PI / 2;
    hub.scale.set(0.065, 0.045, 0.065);
    steeringWheel.add(hub);
  }

  function buildAddon() {
    clearGroup(addonGroup);
    sirenLights = null;
    flagMesh = null;
    boostFlames = [];

    const ak = cfg.aksesuar;
    if (ak === 'yok') return;

    const renkHex = findCarItem('renk', cfg.renk)?.hex || '#e53935';
    const paint = toon(renkHex);
    const dark = toon('#2c333b');
    const chrome = toon('#cfd8dc');
    const topY = cfg.govde === 'cip' ? 0.62 : 0.44;

    if (ak === 'kanat') {
      // Mario Kart arka rüzgarlık
      for (const s of [-0.28, 0.28]) addPart(BOX, dark, 0.06, 0.36, 0.18, s, topY + 0.12, -0.84, addonGroup);
      addPart(BOX, paint, 1.06, 0.08, 0.28, 0, topY + 0.32, -0.86, addonGroup);
      for (const s of [-0.52, 0.52]) addPart(BOX, toon('#ffffff'), 0.05, 0.18, 0.32, s, topY + 0.32, -0.86, addonGroup);
    } else if (ak === 'siren') {
      // Polis / itfaiye ışıklı tepe lambası
      addPart(BOX, chrome, 0.62, 0.07, 0.16, 0, topY + 0.56, -0.44, addonGroup);
      const redM = toon('#ff1744', { emissive: '#ff1744' }).clone();
      const blueM = toon('#2979ff', { emissive: '#0d47a1' }).clone();
      const rDome = addPart(SPH, redM, 0.11, 0.12, 0.11, -0.18, topY + 0.64, -0.44, addonGroup, false);
      const bDome = addPart(SPH, blueM, 0.11, 0.12, 0.11, 0.18, topY + 0.64, -0.44, addonGroup, false);
      sirenLights = { redM, blueM, rDome, bDome };
    } else if (ak === 'bayrak') {
      // Anten + dalgalanan yarış bayrağı
      addPart(CYL_LOW, chrome, 0.022, 0.95, 0.022, -0.38, topY + 0.45, -0.85, addonGroup, false);
      const fl = new THREE.Group();
      fl.position.set(-0.38, topY + 0.85, -0.85);
      addonGroup.add(fl);
      addPart(BOX, toon('#ff3d00'), 0.03, 0.24, 0.38, 0, 0, -0.19, fl, false);
      addPart(BOX, toon('#ffd54f'), 0.035, 0.1, 0.16, 0, 0, -0.18, fl, false);
      flagMesh = fl;
    } else if (ak === 'roket') {
      // İkiz arka turbo roket
      for (const s of [-0.26, 0.26]) {
        const tube = addPart(CYL, chrome, 0.12, 0.46, 0.12, s, topY + 0.14, -0.86, addonGroup);
        tube.rotation.x = Math.PI / 2;
        addPart(CYL_LOW, toon('#e53935'), 0.135, 0.12, 0.135, s, topY + 0.14, -0.78, addonGroup, false);
        const flame = new THREE.Mesh(CONE, toon('#ff9100', { emissive: '#ff5722' }));
        flame.rotation.x = -Math.PI / 2;
        flame.scale.set(0.11, 0.36, 0.11);
        flame.position.set(s, topY + 0.14, -1.24);
        addonGroup.add(flame);
        boostFlames.push(flame);
      }
    }
  }

  function rebuildAll() {
    stats = computeCarStats(cfg);
    const r = stats.wheelRadius;
    const w = stats.wheelWidth;
    const wx = 0.56 + (w - 0.24) * 0.42;
    const wz = 0.66;

    chassisPivot.position.y = r * 0.65 + 0.04 + stats.lift;

    for (const c of corners) {
      c.steerPivot.position.set(c.side * wx, r, c.front ? wz : -wz);
      buildWheelMesh(c.spinPivot, cfg.teker, c.side, r, w);
    }
    buildBody();
    buildAddon();
  }

  rebuildAll();

  function setConfig(next) {
    cfg = normalizeCarConfig({ ...cfg, ...(next || {}) });
    rebuildAll();
    return cfg;
  }

  function triggerBounce() {
    bounceT = 0.35;
  }

  function animate({ speed = 0, steer = 0, throttle = 0, braking = false, boosting = false, wheelSpin = 0, roadPitch = 0 } = {}, dt = 0.016) {
    animTime += dt;
    const k = r => 1 - Math.exp(-r * dt);

    // Ön tekerlekler ve direksiyon simidi dönüşü
    for (const c of corners) {
      if (c.front) c.steerPivot.rotation.y = -steer * 0.48;
      c.spinPivot.rotation.x = wheelSpin;
    }
    if (steeringWheel) steeringWheel.rotation.z = -steer * 0.85;

    // Süspansiyon eğilmesi ve zıplama
    if (bounceT > 0) bounceT = Math.max(0, bounceT - dt);
    const bOff = bounceT > 0 ? Math.sin((1 - bounceT / 0.35) * Math.PI) * 0.16 : 0;
    const baseChassisY = stats.wheelRadius * 0.65 + 0.04 + stats.lift;
    const rumble = Math.sin(animTime * 28) * 0.009 * Math.min(1, Math.abs(speed));
    chassisPivot.position.y = baseChassisY + bOff + rumble;

    const targetPitch = boosting ? -0.09 : throttle > 0 ? -0.04 : braking ? 0.07 : 0;
    const targetRoll = -steer * 0.08 * Math.min(1, Math.abs(speed) + 0.25);
    pitchSmooth += (targetPitch - pitchSmooth) * k(12);
    rollSmooth += (targetRoll - rollSmooth) * k(12);
    chassisPivot.rotation.x = pitchSmooth - roadPitch;
    chassisPivot.rotation.z = rollSmooth;

    // Fren lambaları
    for (const m of brakeLights) {
      m.emissive.set(braking ? '#ff1744' : '#4a0000');
    }

    // Siren yanıp sönmesi
    if (sirenLights) {
      const alt = Math.sin(animTime * 14) > 0;
      sirenLights.redM.emissive.set(alt ? '#ff1744' : '#3a0000');
      sirenLights.blueM.emissive.set(!alt ? '#40c4ff' : '#002171');
    }

    // Bayrak dalgalanması
    if (flagMesh) {
      flagMesh.rotation.y = Math.sin(animTime * (6 + Math.abs(speed) * 8)) * 0.25;
    }

    // Roket alevi
    for (const fl of boostFlames) {
      const on = boosting || throttle > 0 || Math.abs(speed) > 0.15;
      fl.visible = on;
      if (on) {
        const sc = (boosting ? 1.75 : throttle > 0 ? 1.15 : 0.6) + Math.sin(animTime * 42) * 0.22;
        fl.scale.set(0.11 * (boosting ? 1.3 : 1), 0.36 * sc, 0.11 * (boosting ? 1.3 : 1));
      }
    }
  }

  return {
    group,
    shadow,
    seatAnchor,
    getConfig: () => ({ ...cfg }),
    getStats: () => ({ ...stats }),
    setConfig,
    triggerBounce,
    animate,
  };
}
