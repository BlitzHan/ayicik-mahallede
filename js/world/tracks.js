// Ayıcık Mahallede — 3 farklı 3D yarış pisti:
// 1) Sarıyer Büyükdere Sahil Pisti (gerçek harita yol/kıyı eğrisi ve semt yapıları bazlı)
// 2) Boğaz Rampa Pisti (su üstü rampa ve atlayış pisti)
// 3) Gökkuşağı Pisti (yıldızlı gökyüzünde dalgalı Mario Kart pisti)
import * as THREE from 'three';
import { toon, createBear, collapse } from './bear.js';
import * as P from './props.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createParticles } from './particles.js';

export const TRACKS = [
  {
    id: 'buyukdere',
    ad: 'Büyükdere Sahil',
    emoji: '⛴️',
    renk: '#26a69a',
    accent: '#ffd54f',
    music: 'yaris',
    badges: ['⛴️', '🕌', '⚡'],
    svgPath: 'M18 58 Q48 48 82 24 Q90 14 74 14 Q45 26 22 44 Q8 54 18 58 Z',
    soz: 'Sarıyer Büyükdere sahil pistindeyiz! Vın vın!',
  },
  {
    id: 'sahil',
    ad: 'Boğaz Rampa',
    emoji: '🏖️',
    renk: '#1e88e5',
    accent: '#ff9800',
    music: 'yaris',
    badges: ['🚀', '🏖️', '⚡'],
    svgPath: 'M20 52 C14 30 34 14 58 18 C82 22 90 42 74 54 C58 64 28 64 20 52 Z',
    soz: 'Boğaz rampa pistindeyiz! Rampalardan zıpla!',
  },
  {
    id: 'gokkusagi',
    ad: 'Gökkuşağı Pisti',
    emoji: '🌈',
    renk: '#7e57c2',
    accent: '#ff4081',
    music: 'yaris',
    badges: ['🌈', '⭐', '⚡'],
    svgPath: 'M18 46 C14 20 42 12 52 28 C62 44 88 20 84 44 C80 64 24 64 18 46 Z',
    soz: 'Gökkuşağı pistindeyiz! Yıldızlara doğru!',
  },
];

const SAMPLES = 140;
const ROAD_HALF_WIDTH = 5.4;

function sampleTrack(ctrlPts) {
  const curve = new THREE.CatmullRomCurve3(
    ctrlPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    true,
    'catmullrom',
    0.5,
  );
  const pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    pts.push(curve.getPointAt(i / SAMPLES));
  }
  const segs = [];
  for (let i = 0; i < SAMPLES; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % SAMPLES];
    const dx = p1.x - p0.x, dz = p1.z - p0.z, dy = p1.y - p0.y;
    const lenXZ = Math.max(0.001, Math.hypot(dx, dz));
    const tx = dx / lenXZ, tz = dz / lenXZ;
    const rx = -tz, rz = tx;
    segs.push({
      p0, p1, dx, dz, dy, lenXZ,
      len2: dx * dx + dz * dz,
      tx, tz, rx, rz,
      slope: dy / lenXZ,
    });
  }
  return { pts, segs };
}

function buildRoadRibbon(segs, hw, style, parent, disposables) {
  const N = segs.length;
  const pos = [];
  const nor = [];
  const col = [];
  const c = new THREE.Color();

  const rainbow = ['#ff5252', '#ff9800', '#ffee58', '#66bb6a', '#29b6f6', '#7e57c2', '#ec407a'];

  function pushTri(ax, ay, az, bx, by, bz, cx, cy, cz, colA, colB, colC) {
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    col.push(colA.r, colA.g, colA.b, colB.r, colB.g, colB.b, colC.r, colC.g, colC.b);
  }

  // Yol yüzeyi (şeritli / gökkuşağı / ahşap iskele)
  for (let i = 0; i < N; i++) {
    const s = segs[i];
    const sn = segs[(i + 1) % N];
    const cL0 = new THREE.Color(), cR0 = new THREE.Color();
    const cL1 = new THREE.Color(), cR1 = new THREE.Color();

    if (style === 'gokkusagi') {
      c.set(rainbow[i % rainbow.length]);
      const c2 = new THREE.Color(rainbow[(i + 1) % rainbow.length]);
      cL0.copy(c); cR0.copy(c);
      cL1.copy(c2); cR1.copy(c2);
    } else if (style === 'sahil') {
      c.set(i % 2 === 0 ? '#d7a86e' : '#c69358');
      cL0.copy(c); cR0.copy(c); cL1.copy(c); cR1.copy(c);
    } else {
      // Büyükdere asfalt: hafif açık/koyu ton + orta çizgi ayrı eklenir
      c.set(i % 2 === 0 ? '#3f4752' : '#454e59');
      cL0.copy(c); cR0.copy(c); cL1.copy(c); cR1.copy(c);
    }

    const l0x = s.p0.x - s.rx * hw, l0y = s.p0.y, l0z = s.p0.z - s.rz * hw;
    const r0x = s.p0.x + s.rx * hw, r0y = s.p0.y, r0z = s.p0.z + s.rz * hw;
    const l1x = sn.p0.x - sn.rx * hw, l1y = sn.p0.y, l1z = sn.p0.z - sn.rz * hw;
    const r1x = sn.p0.x + sn.rx * hw, r1y = sn.p0.y, r1z = sn.p0.z + sn.rz * hw;

    pushTri(l0x, l0y, l0z, r0x, r0y, r0z, l1x, l1y, l1z, cL0, cR0, cL1);
    pushTri(r0x, r0y, r0z, r1x, r1y, r1z, l1x, l1y, l1z, cR0, cR1, cL1);

    // Kaldırım / bordür şeritleri (sol & sağ kenar)
    const cw = 0.72;
    const curbCol = new THREE.Color(
      style === 'gokkusagi' ? (i % 2 === 0 ? '#ffd54f' : '#40c4ff')
        : style === 'sahil' ? (i % 2 === 0 ? '#fff59d' : '#ff8a65')
          : (i % 2 === 0 ? '#ef5350' : '#ffffff')
    );
    const cy0 = s.p0.y + 0.05, cy1 = sn.p0.y + 0.05;
    for (const side of [-1, 1]) {
      const i0 = side * hw, o0 = side * (hw + cw);
      const i1 = side * hw, o1 = side * (hw + cw);
      const ax = s.p0.x + s.rx * Math.min(i0, o0), az = s.p0.z + s.rz * Math.min(i0, o0);
      const bx = s.p0.x + s.rx * Math.max(i0, o0), bz = s.p0.z + s.rz * Math.max(i0, o0);
      const cx = sn.p0.x + sn.rx * Math.min(i1, o1), cz = sn.p0.z + sn.rz * Math.min(i1, o1);
      const dx = sn.p0.x + sn.rx * Math.max(i1, o1), dz = sn.p0.z + sn.rz * Math.max(i1, o1);
      pushTri(ax, cy0, az, bx, cy0, bz, cx, cy1, cz, curbCol, curbCol, curbCol);
      pushTri(bx, cy0, bz, dx, cy1, dz, cx, cy1, cz, curbCol, curbCol, curbCol);
    }

    // Orta kesik beyaz çizgi (Büyükdere asfalt yolu)
    if (style === 'buyukdere' && i % 2 === 0) {
      const mw = 0.22;
      const wc = new THREE.Color('#f5f7fa');
      const ax = s.p0.x - s.rx * mw, az = s.p0.z - s.rz * mw;
      const bx = s.p0.x + s.rx * mw, bz = s.p0.z + s.rz * mw;
      const cx = sn.p0.x - sn.rx * mw, cz = sn.p0.z - sn.rz * mw;
      const dx = sn.p0.x + sn.rx * mw, dz = sn.p0.z + sn.rz * mw;
      pushTri(ax, s.p0.y + 0.03, az, bx, s.p0.y + 0.03, bz, cx, sn.p0.y + 0.03, cz, wc, wc, wc);
      pushTri(bx, s.p0.y + 0.03, bz, dx, sn.p0.y + 0.03, dz, cx, sn.p0.y + 0.03, cz, wc, wc, wc);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = style === 'gokkusagi'
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide });

  const roadMesh = new THREE.Mesh(geo, mat);
  roadMesh.receiveShadow = true;
  parent.add(roadMesh);
  disposables.push(geo, mat);

  // Kenar koruma direkleri (seyrek aralıklarla hem derinlik hissi hem görsel sınır)
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 8);
  const postMat = new THREE.MeshToonMaterial({ color: style === 'gokkusagi' ? '#ffd54f' : '#ffffff' });
  const postCount = Math.floor(N / 4) * 2;
  const postIM = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const dummy = new THREE.Object3D();
  let pi = 0;
  for (let i = 0; i < N; i += 4) {
    if (pi + 1 >= postCount) break;
    const s = segs[i];
    for (const side of [-1, 1]) {
      dummy.position.set(s.p0.x + s.rx * side * (hw + 0.55), s.p0.y + 0.36, s.p0.z + s.rz * side * (hw + 0.55));
      dummy.updateMatrix();
      postIM.setMatrixAt(pi++, dummy.matrix);
    }
  }
  postIM.count = pi;
  postIM.instanceMatrix.needsUpdate = true;
  postIM.castShadow = true;
  parent.add(postIM);
  disposables.push(postGeo, postMat);
}

function buildStartGate(seg0, hw, parent, disposables) {
  const g = new THREE.Group();
  g.position.copy(seg0.p0);
  g.rotation.y = Math.atan2(seg0.tx, seg0.tz);

  const postGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.6, 10);
  const postMat = toon('#ffffff');
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(postGeo, postMat);
    p.position.set(side * (hw + 0.4), 2.3, 0);
    p.castShadow = true;
    g.add(p);
  }

  // Damalı üst tak + yarım şerit çizgisi
  const n = 10;
  const tileW = (hw * 2 + 0.8) / n;
  const tileGeo = new THREE.BoxGeometry(tileW, 0.7, 0.36);
  const blackMat = toon('#212121');
  const whiteMat = toon('#ffffff');
  const stripGeo = new THREE.BoxGeometry(tileW, 0.04, 1.0);
  for (let i = 0; i < n; i++) {
    const x = -(hw + 0.4) + tileW * (i + 0.5);
    const topTile = new THREE.Mesh(tileGeo, i % 2 === 0 ? blackMat : whiteMat);
    topTile.position.set(x, 4.45, 0);
    topTile.castShadow = true;
    g.add(topTile);

    const groundTile = new THREE.Mesh(stripGeo, i % 2 === 0 ? whiteMat : blackMat);
    groundTile.position.set(x, 0.03, 0);
    g.add(groundTile);
  }
  const flag = P.emojiSprite('🏁', 1.7);
  flag.position.set(0, 5.45, 0);
  g.add(flag);

  parent.add(g);
  disposables.push(postGeo, tileGeo, stripGeo);
  return g;
}

function addBoostPad(seg, u, lat, parent, disposables) {
  const g = new THREE.Group();
  const x = seg.p0.x + seg.rx * lat;
  const y = seg.p0.y + 0.06;
  const z = seg.p0.z + seg.rz * lat;
  g.position.set(x, y, z);
  g.rotation.y = Math.atan2(seg.tx, seg.tz);
  g.rotation.x = -Math.atan(seg.slope);

  const baseGeo = new THREE.BoxGeometry(2.5, 0.08, 3.2);
  const baseMat = new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.85 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  g.add(base);

  const chevGeo = new THREE.ConeGeometry(0.75, 1.05, 3);
  const chevMat = new THREE.MeshBasicMaterial({ color: '#ffea00' });
  const chevrons = [];
  for (let k = -1; k <= 1; k++) {
    const ch = new THREE.Mesh(chevGeo, chevMat);
    ch.rotation.x = Math.PI / 2;
    ch.scale.set(1.0, 0.65, 0.16);
    ch.position.set(0, 0.07, k * 0.95);
    g.add(ch);
    chevrons.push(ch);
  }
  parent.add(g);
  disposables.push(baseGeo, baseMat, chevGeo, chevMat);
  return { u, x, y, z, radius: 2.35, cooldown: 0, mesh: g, baseMat, chevrons };
}

function addJumpRamp(seg, u, lat, power, parent, disposables) {
  const g = new THREE.Group();
  const x = seg.p0.x + seg.rx * lat;
  const y = seg.p0.y + 0.04;
  const z = seg.p0.z + seg.rz * lat;
  g.position.set(x, y, z);
  g.rotation.y = Math.atan2(seg.tx, seg.tz);

  // Turuncu-sarı rampa kaması
  const shape = new THREE.Shape();
  shape.moveTo(-2.0, 0);
  shape.lineTo(2.0, 0);
  shape.lineTo(2.0, 1.15);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: false });
  geo.translate(0, 0, -1.7);
  geo.rotateY(-Math.PI / 2); // rampanın yüksek ucu +Z ileri baksın
  const mat = toon('#ff6d00', { emissive: '#5a2200' });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);

  const stripeGeo = new THREE.BoxGeometry(2.4, 0.08, 3.0);
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#ffea00' });
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, 0.62, 0.1);
  stripe.rotation.x = -0.28;
  g.add(stripe);

  parent.add(g);
  disposables.push(geo, stripeGeo, stripeMat);
  return { u, x, y, z, radius: 2.5, power, cooldown: 0, mesh: g };
}

function minDistToTrack(segs, x, z) {
  let best2 = Infinity;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    let t = ((x - s.p0.x) * s.dx + (z - s.p0.z) * s.dz) / (s.len2 || 1);
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = s.p0.x + s.dx * t;
    const cz = s.p0.z + s.dz * t;
    const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (d2 < best2) best2 = d2;
  }
  return Math.sqrt(best2);
}

const isClearOfTrack = (segs, x, z, clearance) => minDistToTrack(segs, x, z) >= clearance;

function addBuyukdereEnvironment(scene, segs, hw, disposables) {
  scene.fog = new THREE.Fog('#c7ebff', 65, 195);
  const sky = createSky(scene, { top: '#3d9be9', horizon: '#c7ebff' });

  // Boğaz suyu ve Büyükdere kıyı sığlık halkaları
  const waterFx = createWater(scene, {
    size: 520,
    level: 0,
    islands: [
      { x: -68, z: 52, r: 18 },
      { x: -32, z: 38, r: 16 },
      { x: 2, z: 26, r: 15 },
      { x: 34, z: 10, r: 16 },
      { x: 64, z: -8, r: 16 },
      { x: 88, z: -28, r: 16 },
    ],
  });

  // Gerçek Büyükdere OSM kıyı çizgisinden türetilmiş kara parçası (y: 0..0.92)
  const coastPts = [
    [-160, 125], [-87, 60], [-66, 48], [-32, 37], [4, 24],
    [38, 5], [76, -18], [100, -45], [135, -100], [135, -155], [-160, -155],
  ];
  const landShape = new THREE.Shape();
  coastPts.forEach(([x, z], i) => {
    if (i === 0) landShape.moveTo(x, -z);
    else landShape.lineTo(x, -z);
  });
  landShape.closePath();
  const landGeo = new THREE.ExtrudeGeometry(landShape, { depth: 0.92, bevelEnabled: false });
  landGeo.rotateX(-Math.PI / 2);
  const landMat = toon('#8ac967');
  const land = new THREE.Mesh(landGeo, landMat);
  land.receiveShadow = true;
  scene.add(land);
  disposables.push(landGeo);

  // Kıyı boyunca taş rıhtım şeridi
  const quayPts = [[-87, 60], [-66, 48], [-32, 37], [4, 24], [38, 5], [76, -18], [100, -45]];
  const quayGeo = new THREE.BoxGeometry(1, 0.96, 1.5);
  const quayMat = toon('#d7ccc8');
  for (let i = 0; i < quayPts.length - 1; i++) {
    const [x0, z0] = quayPts[i], [x1, z1] = quayPts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const q = new THREE.Mesh(quayGeo, quayMat);
    q.scale.set(len + 1.2, 1, 1);
    q.position.set((x0 + x1) / 2, 0.48, (z0 + z1) / 2);
    q.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    q.receiveShadow = true;
    scene.add(q);
  }
  disposables.push(quayGeo);

  // Kuzeybatıdaki yeşil Sarıyer sırtları (pistten tamamen uzakta, arka plan tepeleri)
  const hillGeo = new THREE.CylinderGeometry(16, 26, 12, 16);
  const hillMat = toon('#6fb353');
  for (const [hx, hz, sx, sy] of [[-115, -40, 1.0, 1.1], [-55, -78, 1.0, 1.2], [12, -88, 1.1, 1.3], [82, -96, 1.0, 1.1]]) {
    if (!isClearOfTrack(segs, hx, hz, 26 * sx + hw + 4)) continue;
    const h = new THREE.Mesh(hillGeo, hillMat);
    h.position.set(hx, sy * 4.5, hz);
    h.scale.set(sx, sy, sx);
    scene.add(h);
  }
  // Karşı kıyı (Anadolu yakası silueti)
  for (const [hx, hz, sx] of [[45, 118, 1.4], [118, 86, 1.5], [155, 25, 1.3]]) {
    if (!isClearOfTrack(segs, hx, hz, 26 * sx + hw + 4)) continue;
    const h = new THREE.Mesh(hillGeo, toon('#7bb37d'));
    h.position.set(hx, 5.5, hz);
    h.scale.set(sx, 1.1, sx);
    scene.add(h);
  }
  disposables.push(hillGeo);

  // ---- GERÇEK BÜYÜKDERE YAPILARI ----
  const dynamic = [];

  // 1) Büyükdere İskelesi -> Boğaz'a uzanan tarihi iskele + yanaşmış vapur
  const pier = new THREE.Group();
  pier.position.set(33, 0.9, 21);
  pier.rotation.y = 0.55;
  P.mesh(new THREE.BoxGeometry(5.0, 0.45, 11.5), '#bcaaa4', 0, 0.25, 4.5, pier);
  P.mesh(new THREE.BoxGeometry(4.4, 2.4, 3.6), '#fff8e1', 0, 1.6, 7.6, pier);
  P.mesh(new THREE.BoxGeometry(4.9, 0.55, 4.0), '#1e88e5', 0, 3.05, 7.6, pier);
  const pierSign = P.emojiSprite('⛴️', 1.3);
  pierSign.position.set(0, 4.5, 7.6);
  pier.add(pierSign);
  scene.add(pier);

  const ferry = P.boat('#fafafa');
  collapse(ferry);
  ferry.position.set(43, 0.45, 27);
  ferry.rotation.y = 0.7;
  scene.add(ferry);
  dynamic.push({ obj: ferry, baseY: 0.45, kind: 'bob', amp: 0.12, spd: 1.8 });

  // 2) Çayırbaşı balıkçı tekneleri iskelesi
  const smallPier = new THREE.Group();
  smallPier.position.set(-59, 0.9, 53);
  smallPier.rotation.y = 0.42;
  P.mesh(new THREE.BoxGeometry(2.6, 0.35, 8.0), '#a1887f', 0, 0.2, 3.5, smallPier);
  scene.add(smallPier);
  for (const [bx, bz, col, phase] of [[-55, 61, '#ef5350', 0], [-64, 62, '#ffd54f', 1.7]]) {
    const fb = P.boat(col);
    collapse(fb);
    fb.scale.setScalar(0.55);
    fb.position.set(bx, 0.32, bz);
    fb.rotation.y = 0.9;
    scene.add(fb);
    dynamic.push({ obj: fb, baseY: 0.32, kind: 'bob', amp: 0.09, spd: 2.2, phase });
  }

  // 3) Büyükdere Balıkçılar Çarşısı & Ali Yılmaz Parkı (pist ortası meydan)
  const market = new THREE.Group();
  market.position.set(-14, 0.92, 18);
  for (const [sx, sz, col] of [[-2.2, 0, '#1e88e5'], [2.2, 0, '#ef5350']]) {
    P.mesh(new THREE.BoxGeometry(2.6, 1.2, 1.6), '#fff8e1', sx, 0.6, sz, market);
    P.mesh(new THREE.BoxGeometry(3.0, 0.35, 2.0), col, sx, 1.5, sz, market);
  }
  const fishSign = P.emojiSprite('🐟', 1.2);
  fishSign.position.set(0, 3.0, 0);
  market.add(fishSign);
  scene.add(market);

  // 4) Büyükdere Camii (Kara Kethüda Camii) — iç yeşil adada, yoldan uzak
  const mosque = P.mosque();
  mosque.scale.setScalar(0.68);
  mosque.position.set(20, 0.92, -2);
  mosque.rotation.y = 0.35;
  scene.add(mosque);

  // 5) Çelik Gülersoy Parkı (iki cadde arası yeşil alan)
  for (const [tx, tz, s] of [[28, -5, 1.0], [33, -9, 1.1], [37, -13, 0.9]]) {
    if (!isClearOfTrack(segs, tx, tz, hw + 2.4)) continue;
    const tr = P.tree(0, 0, 0, s, '#43a047');
    tr.position.set(tx, 0.92, tz);
    scene.add(tr);
  }
  const parkSign = P.emojiSprite('🌳', 1.1);
  parkSign.position.set(32, 4.4, -9);
  scene.add(parkSign);

  // 6) Tarihi Büyükdere Dondurmacısı (NE sahil)
  const iceShop = P.house(3.8, 2.6, 3.4, '#fff8e1', '#ec407a');
  iceShop.position.set(56, 0.92, -21);
  iceShop.rotation.y = 0.5;
  const iceSign = P.emojiSprite('🍦', 1.2);
  iceSign.position.set(0, 4.4, 0);
  iceShop.add(iceSign);
  scene.add(iceShop);

  // 7) Mehmet İpgin İlkokulu (SW Çayırbaşı tarafı)
  const sch = P.school();
  sch.scale.setScalar(0.78);
  sch.position.set(-44, 0.92, 4);
  sch.rotation.y = 0.28;
  scene.add(sch);
  if (sch.userData.flag) dynamic.push({ obj: sch.userData.flag, kind: 'flag' });

  // 8) Büyükdere yalıları ve yamaç evleri
  const houseSpots = [
    [-76, 15, '#fff3e0', '#e53935', 0.2],
    [-25, -4, '#e3f2fd', '#1e88e5', 0.35],
    [-6, -18, '#fce4ec', '#ec407a', 0.4],
    [18, -32, '#fffde7', '#fb8c00', 0.45],
    [42, -46, '#e8f5e9', '#43a047', 0.5],
    [70, -54, '#ede7f6', '#8e24aa', 0.3],
    [99, -35, '#fff3e0', '#e53935', -0.4],
  ];
  for (const [x, z, wall, roof, ry] of houseSpots) {
    if (!isClearOfTrack(segs, x, z, hw + 3.4)) continue;
    const hs = P.house(4.2, 2.8, 3.8, wall, roof);
    hs.position.set(x, 0.92, z);
    hs.rotation.y = ry;
    scene.add(hs);
  }

  // Ağaçlar (Büyükdere yeşil dokusu — yalnız yoldan güvenli mesafedekiler konur)
  const treeSpots = [
    [-82, 46], [-56, 34], [-34, 24], [-18, 12], [-2, 15],
    [15, 7], [46, -15], [64, -27], [78, -46], [54, -44],
    [24, -24], [-52, 16], [-62, 18], [96, -14],
  ];
  for (const [tx, tz] of treeSpots) {
    if (!isClearOfTrack(segs, tx, tz, hw + 2.4)) continue;
    const tr = P.tree(0, 0, 0, 0.9 + ((Math.abs(tx) % 3) * 0.14), '#4caf50');
    tr.position.set(tx, 0.92, tz);
    scene.add(tr);
  }

  // Bitiş düzlüğünde tezahürat yapan minik ayılar
  const fans = [];
  const fanCols = ['#e53935', '#1e88e5', '#fdd835', '#ec407a'];
  for (let i = 0; i < 4; i++) {
    const fx = -10 + i * 5.2, fz = 16.5;
    if (!isClearOfTrack(segs, fx, fz, hw + 1.4)) continue;
    const f = createBear({ renk: fanCols[i], olcek: 0.65, npc: true });
    collapse(f.head); collapse(f.body, new Set([f.head]));
    f.group.position.set(fx, 0.92, fz);
    f.group.rotation.y = 0.35;
    scene.add(f.group);
    fans.push({ m: f, phase: i * 1.1 });
  }

  // Uçan martılar
  const birds = [];
  for (let i = 0; i < 4; i++) {
    const b = P.bird();
    collapse(b.head); collapse(b.body, new Set([b.head]));
    b.group.scale.setScalar(1.3);
    scene.add(b.group);
    birds.push({ ...b, cx: 28 + i * 12, cz: 26 - i * 8, r: 9 + i * 2, h: 8 + i, t: i * 1.5 });
  }

  return {
    update(time, dt, camera) {
      sky.update(time, camera);
      waterFx.update(time);
      for (const d of dynamic) {
        if (d.kind === 'bob') d.obj.position.y = d.baseY + Math.sin(time * d.spd + (d.phase || 0)) * d.amp;
        else if (d.kind === 'flag') d.obj.rotation.y = Math.sin(time * 5) * 0.25;
      }
      for (const f of fans) {
        f.m.animate({ speed: 0.2, grounded: true, talking: true }, dt);
        f.m.group.position.y = 0.92 + Math.abs(Math.sin(time * 5 + f.phase)) * 0.22;
      }
      for (const b of birds) {
        b.t += dt;
        const a = b.t * 0.45;
        b.group.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(b.t * 2) * 0.5, b.cz + Math.sin(a) * b.r);
        b.group.rotation.y = -a;
        b.animate({ talking: false }, dt);
      }
    },
  };
}

function addSahilEnvironment(scene, segs, hw, disposables) {
  scene.fog = new THREE.Fog('#bfe6fb', 65, 195);
  const sky = createSky(scene, { top: '#2b95eb', horizon: '#c8ecff' });
  const waterFx = createWater(scene, {
    size: 520,
    level: 0,
    islands: [
      { x: 0, z: 42, r: 16 },
      { x: 48, z: 0, r: 15 },
      { x: 0, z: -42, r: 16 },
      { x: -46, z: 0, r: 15 },
    ],
  });

  // Kumlu adalar yolun altında kalır (üst yüzey y = 1.28, yol y >= 1.60)
  const islGeo = new THREE.CylinderGeometry(14, 16, 2.0, 24);
  const islMat = toon('#f4d993');
  const grassGeo = new THREE.CylinderGeometry(11.5, 12.2, 0.32, 24);
  const grassMat = toon('#8bd36a');
  for (const [ix, iz] of [[0, 42], [48, 0], [0, -42], [-46, 0]]) {
    const sand = new THREE.Mesh(islGeo, islMat);
    sand.position.set(ix, 0.0, iz);
    sand.receiveShadow = true;
    scene.add(sand);
    const gr = new THREE.Mesh(grassGeo, grassMat);
    gr.position.set(ix, 1.12, iz);
    gr.receiveShadow = true;
    scene.add(gr);
  }
  disposables.push(islGeo, grassGeo);

  // Yol altı ahşap iskele ayakları
  const legGeo = new THREE.CylinderGeometry(0.32, 0.38, 4.5, 8);
  const legMat = toon('#795548');
  const legIM = new THREE.InstancedMesh(legGeo, legMat, Math.floor(segs.length / 6) * 2);
  const dummy = new THREE.Object3D();
  let li = 0;
  for (let i = 0; i < segs.length; i += 6) {
    if (li + 1 >= legIM.count) break;
    const s = segs[i];
    for (const side of [-1, 1]) {
      dummy.position.set(s.p0.x + s.rx * side * 4.4, s.p0.y - 2.2, s.p0.z + s.rz * side * 4.4);
      dummy.updateMatrix();
      legIM.setMatrixAt(li++, dummy.matrix);
    }
  }
  legIM.count = li;
  legIM.instanceMatrix.needsUpdate = true;
  scene.add(legIM);
  disposables.push(legGeo);

  for (const [tx, tz] of [[-11, 50], [12, 48], [56, 8], [55, -10], [10, -52], [-12, -50], [-55, -8], [-54, 10]]) {
    if (!isClearOfTrack(segs, tx, tz, hw + 2.6)) continue;
    const tr = P.tree(0, 0, 0, 1.15, '#5cc96b');
    tr.position.set(tx, 1.26, tz);
    scene.add(tr);
  }

  return {
    update(time, _dt, camera) {
      sky.update(time, camera);
      waterFx.update(time);
    },
  };
}

function addRainbowEnvironment(scene, segs, disposables) {
  scene.background = new THREE.Color('#131842');
  scene.fog = new THREE.Fog('#1b2258', 85, 210);

  // Yıldızlı gece gökyüzü parçacıkları
  const starCount = 650;
  const sp = new Float32Array(starCount * 3);
  const sc = new Float32Array(starCount * 3);
  const palette = [[1, 1, 1], [1, 0.92, 0.55], [0.65, 0.9, 1], [1, 0.72, 0.95]];
  for (let i = 0; i < starCount; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.random() * Math.PI * 0.72;
    const r = 135 + Math.random() * 40;
    sp[i * 3] = Math.cos(th) * Math.sin(ph) * r;
    sp[i * 3 + 1] = Math.cos(ph) * r - 10;
    sp[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * r;
    const c = palette[i % palette.length];
    sc[i * 3] = c[0]; sc[i * 3 + 1] = c[1]; sc[i * 3 + 2] = c[2];
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const starMat = new THREE.PointsMaterial({ size: 1.5, vertexColors: true, sizeAttenuation: true });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);
  disposables.push(starGeo, starMat);

  // Aşağıda yüzen pofuduk bulutlar
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const cl = P.cloud();
    const a = (i / 16) * Math.PI * 2;
    const rad = 22 + (i % 3) * 20;
    cl.position.set(Math.cos(a) * rad, -2 + (i % 4) * 1.4, Math.sin(a) * rad);
    cl.scale.setScalar(1.8 + (i % 3) * 0.45);
    scene.add(cl);
    clouds.push({ cl, baseY: cl.position.y, phase: i * 0.8 });
  }

  // Yol üstünde dev gökkuşağı kemerleri
  const archCols = ['#ff5252', '#ffeb3b', '#40c4ff', '#e040fb'];
  for (let k = 0; k < 4; k++) {
    const idx = Math.floor(((k + 0.25) / 4) * segs.length) % segs.length;
    const s = segs[idx];
    const archGeo = new THREE.TorusGeometry(6.8, 0.38, 8, 24, Math.PI);
    const archMat = new THREE.MeshBasicMaterial({ color: archCols[k] });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.copy(s.p0);
    arch.rotation.y = Math.atan2(s.tx, s.tz);
    scene.add(arch);
    disposables.push(archGeo, archMat);
  }

  return {
    update(time, _dt, camera) {
      stars.position.x = camera.position.x * 0.25;
      stars.position.z = camera.position.z * 0.25;
      stars.rotation.y = time * 0.008;
      for (const c of clouds) c.cl.position.y = c.baseY + Math.sin(time * 0.7 + c.phase) * 0.45;
    },
  };
}

export function buildTrack(trackId) {
  const def = TRACKS.find(t => t.id === trackId) || TRACKS[0];
  const scene = new THREE.Scene();
  const disposables = [];

  scene.add(new THREE.HemisphereLight('#ffffff', '#7fb069', def.id === 'gokkusagi' ? 1.85 : 1.65));
  const sun = new THREE.DirectionalLight('#fff4e0', def.id === 'gokkusagi' ? 1.6 : 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  const SUN_OFS = new THREE.Vector3(18, 40, 14);
  const updateSun = (x, y, z) => { sun.position.set(x + SUN_OFS.x, y + SUN_OFS.y, z + SUN_OFS.z); sun.target.position.set(x, y, z); };
  updateSun(0, 0, 0);

  let ctrlPts;
  if (def.id === 'buyukdere') {
    // Sarıyer Büyükdere gerçek yol eğrisi: Demokrasi Şehitleri Cad. (sahil) -> Çayırbaşı Cad. (iç/yamaç)
    ctrlPts = [
      [-10, 1.1, 28],
      [18, 1.1, 14],
      [50, 1.1, -3],
      [78, 1.3, -21],
      [85, 1.8, -35],
      [68, 2.7, -41],
      [42, 3.0, -31],
      [14, 2.1, -15],
      [-14, 1.4, 2],
      [-42, 1.7, 16],
      [-68, 1.4, 28],
      [-64, 1.2, 41],
      [-36, 1.1, 36],
    ];
  } else if (def.id === 'sahil') {
    ctrlPts = [
      [-12, 1.6, 40],
      [18, 1.7, 38],
      [44, 2.3, 18],
      [48, 2.6, -10],
      [26, 2.0, -38],
      [-8, 1.8, -44],
      [-40, 2.5, -24],
      [-48, 1.9, 6],
      [-34, 1.6, 32],
    ];
  } else {
    ctrlPts = [
      [0, 7.0, 42],
      [38, 9.2, 36],
      [55, 11.5, 4],
      [34, 8.2, -28],
      [0, 12.2, -44],
      [-38, 9.0, -30],
      [-54, 6.5, 2],
      [-34, 10.2, 34],
    ];
  }

  const { pts, segs } = sampleTrack(ctrlPts);
  const hw = ROAD_HALF_WIDTH;

  buildRoadRibbon(segs, hw, def.id, scene, disposables);
  buildStartGate(segs[0], hw, scene, disposables);

  // Ortam
  const env = def.id === 'buyukdere'
    ? addBuyukdereEnvironment(scene, segs, hw, disposables)
    : def.id === 'sahil'
      ? addSahilEnvironment(scene, segs, hw, disposables)
      : addRainbowEnvironment(scene, segs, disposables);

  // Hızlandırıcı pedler (⚡)
  const padSpecs = def.id === 'buyukdere'
    ? [[0.14, 0], [0.30, -1.5], [0.54, 1.2], [0.74, -1.2], [0.89, 0]]
    : def.id === 'sahil'
      ? [[0.10, 0], [0.33, 1.4], [0.56, -1.2], [0.76, 0], [0.91, 0]]
      : [[0.12, 0], [0.27, 1.5], [0.46, -1.5], [0.64, 0], [0.80, 1.5], [0.92, 0]];
  const boostPads = padSpecs.map(([u, lat]) => {
    const idx = Math.floor(u * SAMPLES) % SAMPLES;
    return addBoostPad(segs[idx], u, lat, scene, disposables);
  });

  // Atlayış rampaları (🚀)
  const rampSpecs = def.id === 'sahil'
    ? [[0.20, 0, 11.8], [0.48, 0, 12.2], [0.82, 0, 11.5]]
    : def.id === 'gokkusagi'
      ? [[0.36, 0, 11.5], [0.72, 0, 11.5]]
      : [[0.84, 0, 10.6]];
  const ramps = rampSpecs.map(([u, lat, pwr]) => {
    const idx = Math.floor(u * SAMPLES) % SAMPLES;
    return addJumpRamp(segs[idx], u, lat, pwr, scene, disposables);
  });

  // Altınlar (InstancedMesh)
  const coinPts = [
    new THREE.Vector2(0, -0.045), new THREE.Vector2(0.24, -0.045),
    new THREE.Vector2(0.26, -0.075), new THREE.Vector2(0.35, -0.075),
    new THREE.Vector2(0.37, -0.04), new THREE.Vector2(0.37, 0.04),
    new THREE.Vector2(0.35, 0.075), new THREE.Vector2(0.26, 0.075),
    new THREE.Vector2(0.24, 0.045), new THREE.Vector2(0, 0.045),
  ];
  const coinGeo = new THREE.LatheGeometry(coinPts, 18);
  const coinMat = toon('#ffd54f', { emissive: '#7a4f00' });
  const coins = [];
  for (let i = 4; i < SAMPLES - 2; i += 4) {
    const s = segs[i];
    const lat = Math.sin(i * 0.45) * 2.4;
    // Rampa sonrası altınlar havada yay çizsin!
    let extraY = 0;
    for (const r of ramps) {
      const du = (i / SAMPLES - r.u + 1) % 1;
      if (du > 0.005 && du < 0.065) extraY = Math.sin(((du - 0.005) / 0.06) * Math.PI) * 3.0;
    }
    coins.push({
      i: coins.length,
      x: s.p0.x + s.rx * lat,
      y: s.p0.y + 0.85 + extraY,
      z: s.p0.z + s.rz * lat,
      taken: false,
    });
  }
  const coinIM = new THREE.InstancedMesh(coinGeo, coinMat, coins.length);
  scene.add(coinIM);
  disposables.push(coinGeo);

  const cq = new THREE.Quaternion(), ce = new THREE.Euler(), cs = new THREE.Vector3(), cp = new THREE.Vector3(), cm = new THREE.Matrix4();
  function updateCoins(time) {
    for (const c of coins) {
      ce.set(Math.PI / 2, 0, time * 3.2 + c.i);
      cq.setFromEuler(ce);
      cs.setScalar(c.taken ? 0 : 1);
      cp.set(c.x, c.y + Math.sin(time * 3.5 + c.i) * 0.1, c.z);
      coinIM.setMatrixAt(c.i, cm.compose(cp, cq, cs));
    }
    coinIM.instanceMatrix.needsUpdate = true;
  }
  updateCoins(0);
  coinIM.computeBoundingSphere();

  // Kırılabilir kutular (📦)
  const crateSpecs = [[0.18, -2.5], [0.29, 2.5], [0.43, -2.4], [0.60, 2.5], [0.70, -2.5], [0.87, 2.4]];
  const crates = crateSpecs.map(([u, lat]) => {
    const s = segs[Math.floor(u * SAMPLES) % SAMPLES];
    const x = s.p0.x + s.rx * lat;
    const y = s.p0.y;
    const z = s.p0.z + s.rz * lat;
    const mesh = P.smashCrate(1.15);
    mesh.position.set(x, y, z);
    mesh.traverse(o => { if (o.isMesh && !o.userData.outline) o.castShadow = true; });
    scene.add(mesh);
    return { x, y, z, radius: 1.0, broken: false, coins: 3, mesh };
  });

  function resetItems() {
    for (const c of coins) c.taken = false;
    for (const cr of crates) { cr.broken = false; cr.mesh.visible = true; }
  }

  function projectXZ(x, z) {
    let bestI = 0, bestT = 0, bestD2 = Infinity;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      let t = ((x - s.p0.x) * s.dx + (z - s.p0.z) * s.dz) / (s.len2 || 1);
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const cx = s.p0.x + s.dx * t;
      const cz = s.p0.z + s.dz * t;
      const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
      if (d2 < bestD2) { bestD2 = d2; bestI = i; bestT = t; }
    }
    const s = segs[bestI];
    const cx = s.p0.x + s.dx * bestT;
    const cy = s.p0.y + s.dy * bestT;
    const cz = s.p0.z + s.dz * bestT;
    const lateral = (x - cx) * s.rx + (z - cz) * s.rz;
    return {
      u: (bestI + bestT) / SAMPLES,
      x: cx,
      y: cy,
      z: cz,
      lateral,
      tangent: { x: s.tx, z: s.tz },
      right: { x: s.rx, z: s.rz },
      slope: s.slope,
    };
  }

  const fx = createParticles(scene);

  function animate(time, dt, camera) {
    updateCoins(time);
    for (const pad of boostPads) {
      pad.baseMat.color.setHSL((time * 0.5) % 1, 0.95, 0.55);
      pad.chevrons.forEach((ch, idx) => {
        const pulse = (time * 4 - idx * 0.4) % 1;
        ch.scale.setScalar(0.85 + Math.sin(pulse * Math.PI) * 0.25);
      });
    }
    env.update(time, dt, camera);
  }

  function dispose() {
    for (const d of disposables) { try { d.dispose(); } catch (_) {} }
  }

  const seg0 = segs[0];
  return {
    id: def.id,
    def,
    scene,
    fx,
    halfWidth: hw,
    points: pts,
    startPos: { x: seg0.p0.x, y: seg0.p0.y, z: seg0.p0.z },
    startYaw: Math.atan2(seg0.tx, seg0.tz),
    boostPads,
    ramps,
    coins,
    crates,
    projectXZ,
    updateSun,
    updateCoins,
    resetItems,
    animate,
    dispose,
  };
}
