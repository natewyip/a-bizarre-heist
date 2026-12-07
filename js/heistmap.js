'use strict';
/* =========================================================
   heistmap.js — heist list and the multi-floor building builder
   (floors, slabs, stairs, locked doors, trapdoors, nav graph,
    restricted zones, cameras, lasers, objectives)
   ========================================================= */
const HEISTS = [
  { id: 'pawn', name: 'Waikīkī Pawn Pinch', loc: 'Kalākaua Ave, Waikīkī', stars: 1, theme: 'pawn', req: 4, guards: 2, waveBase: 4, sign: 'KALĀKAUA PAWN & GOLD', est: '$7k–$14k', size: '2 floors',
    desc: "A Howler-backed pawn shop. Find the case key in the owner's office upstairs to open the displays quietly, read the safe combination in the back room, and carry it all out to the van in the alley." },
  { id: 'bank', name: 'Bank of Honolulu', loc: 'Bishop St, Downtown Honolulu', stars: 2, theme: 'bank', req: 5, guards: 4, waveBase: 5, sign: 'BANK OF HONOLULU', est: '$20k–$34k', size: '3 floors + vault',
    desc: "Lift a keycard from the staff break room, read the vault PIN off the manager's computer upstairs, then take the stairwell down to the vault. Or mask up and drill it." },
  { id: 'estate', name: 'The Lava Rock', loc: 'Howler Estate, North Shore', stars: 3, theme: 'estate', req: 3, guards: 6, waveBase: 6, special: 'lava', sign: 'HOWLER ESTATE', est: '$32k+', size: '3 floors + secret basement',
    desc: 'Howler is throwing a party. Blend in, cut the laser grid at the fuse box, find the secret book in the upstairs library and follow the trapdoor down to the Lava Rock.' }
];
const HEIST_BY_ID = Object.fromEntries(HEISTS.map(h => [h.id, h]));
const DIFFS = {
  normal: { id: 'normal', name: 'Normal', mult: 1, hp: 1, dmg: 1, wave: 1 },
  hard: { id: 'hard', name: 'Hard', mult: 1.7, hp: 1.35, dmg: 1.35, wave: 1.3 },
  expert: { id: 'expert', name: 'Expert', mult: 2.6, hp: 1.8, dmg: 1.8, wave: 1.6 }
};
const LOOT_INFO = {
  jewelry: { name: 'Jewelry', value: 1500, time: 1.2, verb: 'Bag the jewelry' },
  cash: { name: 'Cash', value: 2200, time: 1.4, verb: 'Bag the cash' },
  gold: { name: 'Gold', value: 4200, time: 1.7, heavy: true, verb: 'Bag the gold' },
  art: { name: 'Painting', value: 3200, time: 2.4, verb: 'Cut the painting' },
  lava: { name: 'The Lava Rock', value: 20000, time: 2.0, heavy: true, verb: 'Take the Lava Rock' }
};
const HEIST_THEMES = {
  pawn: { sky: ['#5aa8ff', '#bfe3ff', '#fff2d6'], fog: '#cde2f0', sun: ['#fff1da', 1.75, [30, 45, -25]], hemi: ['#d6ebff', '#6b5a42', 0.62], ext: '#e7d6bb', trim: '#2f6b5a', floor: ['tiles', 2], floor2: ['wood', 2.5], wall: '#ece6da', lights: '#fff4e0', li: 0.9, night: false },
  bank: { sky: ['#3d4fa8', '#ff9a66', '#ffd5a0'], fog: '#e6b08a', sun: ['#ffb46b', 1.55, [-45, 18, -30]], hemi: ['#ffd0a0', '#4a3a3a', 0.55], ext: '#d9d2c4', trim: '#7a6a52', floor: ['marble', 4], floor2: ['carpet', 3], wall: '#e3dccd', lights: '#fff0d8', li: 0.95, night: false },
  estate: { sky: ['#04071a', '#121845', '#3a2a66'], fog: '#0c1230', sun: ['#8fa8ff', 0.55, [20, 40, 30]], hemi: ['#4a5a9a', '#1a1410', 0.36], ext: '#f2ede2', trim: '#3b2a1a', floor: ['wood', 2.5], floor2: ['carpet', 3], wall: '#efe6d6', lights: '#ffd9a0', li: 1.05, night: true }
};
const HM = { FH: 3.8, RS: 9, WT: 0.28, SLAB: 0.22, STEPS: 13, RUN: 0.42, SW: 1.6 };

/* Hand-made layouts. Cells are numbered col + row * cols, row 0 faces the street.
   links: 'open' (no wall) or { off, lock, w, sign } (a doorway, optionally locked). */
const LAYOUTS = {
  pawn: {
    cols: 2, rows: 2, floors: { 0: [0, 1, 2, 3], 1: [0, 1, 2, 3] },
    links: {
      0: { '0-1': 'open', '0-2': { off: -2.6, sign: 'STAFF ONLY' }, '1-3': { off: -2.6 }, '2-3': { off: -1 } },
      1: { '0-1': { off: 0 }, '1-3': { off: -2.6 }, '2-3': { off: -1 } }
    },
    stairs: [{ cell: 3, from: 0, side: 'back' }],
    front: { cell: 0, off: 2.6 }, back: { cell: 2, off: -2 },
    pub: ['0:0', '0:1'],
    names: { '0:2': 'BACK ROOM', '0:3': 'STOCKROOM', '1:0': 'UPSTAIRS LOUNGE', '1:1': 'UPSTAIRS STORAGE', '1:2': "OWNER'S OFFICE", '1:3': 'UPSTAIRS' },
    gf: [0, 1], civ: [['guest', 0, 'pub', 4], ['staff', 0, 'fix', 1], ['staff', 0, 'res', 1]],
    intel: [['key', 'Case key'], ['combo', 'Safe combination'], ['cams', 'Cameras looped']]
  },
  bank: {
    cols: 3, rows: 2, floors: { '-1': [4, 5], 0: [0, 1, 2, 3, 4, 5], 1: [0, 1, 2] },
    links: {
      '-1': { '4-5': { lock: 'vault', off: 0, w: 2.2 } },
      0: { '0-1': 'open', '1-2': 'open', '1-4': { off: 0, sign: 'STAFF ONLY' }, '3-4': { off: 0 }, '4-5': { lock: 'card', off: -1.5, sign: 'STAIRWELL' } },
      1: { '0-1': { off: 0 }, '1-2': { off: 0, sign: 'SECURITY' } }
    },
    stairs: [{ cell: 0, from: 0, side: 'back' }, { cell: 5, from: -1, side: 'back' }],
    front: { cell: 1, off: 0 }, back: { cell: 3, off: 1.5 },
    pub: ['0:0', '0:1', '0:2'], noSpots: ['-1:4'],
    names: { '0:3': 'BREAK ROOM', '0:4': 'TELLER OFFICE', '0:5': 'STAIRWELL', '-1:4': 'VAULT', '-1:5': 'VAULT CORRIDOR', '1:0': 'MEZZANINE', '1:1': "MANAGER'S OFFICE", '1:2': 'SECURITY ROOM' },
    gf: [0, 0, 1, -1], civ: [['guest', 0, 'pub', 6], ['staff', 0, 'fix', 2], ['staff', 0, 'res', 1], ['staff', 1, 'res', 1]],
    intel: [['card', 'Keycard'], ['pin', 'Vault PIN'], ['cams', 'Cameras looped']]
  },
  estate: {
    cols: 3, rows: 3, floors: { '-1': [7, 8], 0: [0, 1, 2, 3, 4, 5, 6, 7, 8], 1: [3, 4, 5, 6, 7, 8] },
    links: {
      '-1': { '7-8': { off: -1.5 } },
      0: { '0-1': 'open', '1-2': 'open', '1-4': 'open', '3-4': { off: 0, sign: 'KITCHEN' }, '4-5': { off: 0, sign: 'GALLERY' }, '4-7': 'open', '3-6': { off: 1.5 }, '7-8': { off: -1.5, sign: 'PRIVATE' } },
      1: { '3-4': { off: 0 }, '4-5': { off: 0 }, '4-7': 'open', '7-8': { off: -1.5, sign: 'LIBRARY' }, '3-6': { off: 0 } }
    },
    stairs: [{ cell: 7, from: 0, side: 'back' }, { cell: 8, from: -1, side: 'back', trap: true }],
    front: { cell: 1, off: 0 }, back: { cell: 6, off: 0 },
    pub: ['0:0', '0:1', '0:2', '0:4', '0:5', '0:7'],
    names: { '0:3': 'KITCHEN', '0:6': 'UTILITY ROOM', '0:8': 'STUDY', '1:3': 'MASTER BEDROOM', '1:4': 'UPSTAIRS', '1:5': "BOSS'S OFFICE", '1:6': 'CLOSET', '1:7': 'UPSTAIRS', '1:8': 'LIBRARY', '-1:7': 'LAVA VAULT', '-1:8': 'SECRET PASSAGE' },
    gf: [0, 0, 0, 1, 1, -1], civ: [['party', 0, 'pub', 10], ['staff', 0, 'fix', 1], ['staff', 0, 'res', 2], ['staff', 1, 'res', 1]],
    intel: [['lasers', 'Lasers cut'], ['trap', 'Trapdoor open'], ['cams', 'Cameras looped']]
  }
};

/* ---------------- glass helpers ---------------- */
function addGlassPane(W, axis, fixed, s, e, y0, y1, mat, thick = 0.06) {
  const len = e - s, mid = (s + e) / 2, hh = y1 - y0;
  const geo = axis === 'x' ? new THREE.BoxGeometry(len, hh, thick) : new THREE.BoxGeometry(thick, hh, len);
  const m = new THREE.Mesh(geo, mat); m.position.set(axis === 'x' ? mid : fixed, y0 + hh / 2, axis === 'x' ? fixed : mid); m.renderOrder = 2;
  W.scene.add(m); m.updateMatrixWorld(true);
  const g = { i: W.glass.length, mesh: m, box: new THREE.Box3().setFromObject(m), alive: true, center: m.position.clone(), big: len * hh > 2 };
  W.glass.push(g);
  return g;
}
function addGlassBox(W, w, hh, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, y + hh / 2, z); m.renderOrder = 2; W.scene.add(m); m.updateMatrixWorld(true);
  const g = { i: W.glass.length, mesh: m, box: new THREE.Box3().setFromObject(m), alive: true, center: m.position.clone(), big: false };
  W.glass.push(g); return g;
}
let _booksTex = null;
function booksTex() {
  if (_booksTex) return _booksTex;
  _booksTex = Tex.make(256, 256, (g, w, hh) => {
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, w, hh);
    const cols = ['#6b1f2a', '#1f3a5a', '#3a5a2a', '#8a6a2a', '#2a2a2a', '#5a2a5a', '#9a8a6a', '#7a3a1a'];
    for (let r = 0; r < 4; r++) {
      const y0 = r * 64 + 6; let x = 4;
      g.fillStyle = '#24160c'; g.fillRect(0, r * 64 + 58, w, 6);
      while (x < w - 6) { const bw = 6 + Math.random() * 10, bh = 38 + Math.random() * 14; g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(x, y0 + (52 - bh), bw, bh); g.fillStyle = 'rgba(255,220,150,.35)'; g.fillRect(x + 1, y0 + (52 - bh) + 6, bw - 2, 2); x += bw + 1; }
    }
  });
  return _booksTex;
}

/* ---------------- the builder ---------------- */
function buildHeistMap(def, seed) {
  const L = LAYOUTS[def.id], rr = mulberry32(seed), TH = HEIST_THEMES[def.theme];
  const { FH, RS, WT, SLAB } = HM;
  const W = newWorld({ bg: TH.sky[1], fog: [TH.fog, 55, 190], kind: 'heist' });
  const S = W.scene, cols = L.cols, rows = L.rows, BW = cols * RS, BD = rows * RS, x0 = -BW / 2, x1 = BW / 2, z0 = 0, z1 = BD;
  const fl = Object.keys(L.floors).map(Number).sort((a, b) => a - b), minF = fl[0], maxF = fl[fl.length - 1];
  const has = (f, c) => !!(L.floors[f] && L.floors[f].includes(c));
  const cellB = c => { const cc = c % cols, r = (c / cols) | 0; return { c, col: cc, row: r, x0: x0 + cc * RS, x1: x0 + (cc + 1) * RS, z0: r * RS, z1: (r + 1) * RS, cx: x0 + (cc + 0.5) * RS, cz: (r + 0.5) * RS }; };
  W.b = { x0, x1, z0, z1, RS, FH, cols, rows, minF, maxF, BW, BD };
  Object.assign(W, { loot: [], inter: [], doors: {}, flagFx: {}, cams: [], zones: [], spots: {}, fix: {}, pits: [], stairs: [], drills: [], lasers: null, exits: [], layout: L });
  /* sky + light */
  const skyTex = Tex.make(16, 256, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, TH.sky[0]); gr.addColorStop(0.55, TH.sky[1]); gr.addColorStop(1, TH.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, hh); if (TH.night) { g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * w, Math.random() * hh * 0.5, 0.6, 0.6); } }, { repeat: false });
  S.add(new THREE.Mesh(new THREE.SphereGeometry(330, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));
  if (TH.night) { const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14), new THREE.MeshBasicMaterial({ color: '#f4f1e0', fog: false })); moon.position.set(60, 140, 200); S.add(moon); }
  else { const sunD = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(TH.sun[0]).multiplyScalar(2), fog: false, toneMapped: false })); sunD.position.set(...TH.sun[2].map(v => v * 5)); S.add(sunD); }
  const sun = new THREE.DirectionalLight(TH.sun[0], TH.sun[1]);
  sun.position.set(...TH.sun[2]).add(V3(0, 0, BD / 2)); sun.target.position.set(0, 0, BD / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const ext = Math.max(BW, BD) / 2 + 24;
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 190 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  S.add(sun, sun.target);
  S.add(new THREE.HemisphereLight(TH.hemi[0], TH.hemi[1], TH.hemi[2]));
  /* materials */
  const M = {
    wall: MAT.std(TH.wall, 0.92), ext: worldMat('concrete', { color: TH.ext }), base: worldMat('concrete', { color: '#8c877e' }),
    wood: MAT.std('#ffffff', 0.6, 0, { map: Tex.rep(Tex.get('tableWood'), 1, 1) }), darkWood: MAT.std('#3a2414', 0.6), steel: MAT.std('#7c8288', 0.35, 0.85),
    gold: MAT.std('#d4a63a', 0.3, 1), black: MAT.std('#161616', 0.45, 0.3), white: MAT.std('#f2f0ea', 0.6), rail: MAT.std('#2a2522', 0.4, 0.6),
    stair: worldMat('wood', { color: '#b89a7a', rough: 0.7 }), ceil: worldMat('ceiling', { color: '#f4f0e8' }), roof: MAT.std('#5f5a55', 0.95),
    trim: MAT.std(TH.trim, 0.6, 0.2), marble: MAT.std('#ffffff', 0.3, 0, { map: Tex.rep(Tex.get('marble'), 1, 1) }), fabric: MAT.std('#7a2230', 0.95)
  };
  const floorMat = f => f < 0 ? worldMat('concrete', { color: '#77736c', rough: 0.85 }) : worldMat(f === 0 ? TH.floor[0] : TH.floor2[0], { rough: f === 0 && TH.floor[0] === 'marble' ? 0.3 : 0.7 });
  const floorMats = {}; for (const f of fl) floorMats[f] = floorMat(f);
  const glassM = new THREE.MeshStandardMaterial({ color: '#cde9ff', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.24, envMapIntensity: 1.6, depthWrite: false });
  W.glassMat = glassM;
  /* ground around the footprint (never over it, so the basement and stair holes stay open) */
  const asphalt = worldMat('asphalt', { rough: 0.92 }), side = worldMat('sidewalk', { rough: 0.9 }), grass = MAT.std(TH.night ? '#2c4a2a' : '#5f8f45', 0.95);
  const gplane = (xa, xb, za, zb, mat, y = 0, uvs = 4) => { const geo = new THREE.PlaneGeometry(xb - xa, zb - za); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (xb - xa) / uvs, uv.getY(i) * (zb - za) / uvs); const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set((xa + xb) / 2, y, (za + zb) / 2); m.receiveShadow = true; S.add(m); return m; };
  gplane(-90, 90, -28, -4, asphalt, 0, 6);
  gplane(-90, 90, -4, 0, side, 0.004, 2);
  gplane(-90, x0, 0, z1, side, 0.004, 2); gplane(x1, 90, 0, z1, side, 0.004, 2);
  gplane(-90, 90, z1, z1 + 16, asphalt, 0.002, 6);
  gplane(-90, 90, z1 + 16, z1 + 60, grass, 0, 8);
  for (let x = -84; x < 84; x += 6) addPlane(W, 3, 0.18, x, 0.012, -16, MAT.std('#f2e9c9', 0.8));
  /* ---------- stairs (needed before slabs for the holes) ---------- */
  for (const s of L.stairs) {
    const cb = cellB(s.cell), y0 = s.from * FH, y1 = y0 + FH, len = HM.STEPS * HM.RUN;
    const za = s.side === 'back' ? cb.z1 - WT / 2 - HM.SW : cb.z0 + WT / 2, zb = za + HM.SW, zm = (za + zb) / 2;
    const xa = cb.cx - len / 2, xb = cb.cx + len / 2;
    const st = { k: W.stairs.length, cell: s.cell, from: s.from, to: s.from + 1, x0: xa, x1: xb, z0: za, z1: zb, y0, y1, trap: !!s.trap, side: s.side, bottom: V3(xa - 0.75, y0, zm), top: V3(xb + 0.75, y1, zm) };
    W.stairs.push(st);
    const rise = FH / HM.STEPS;
    for (let i = 0; i < HM.STEPS; i++) {
      addBox(W, HM.RUN, (i + 1) * rise, HM.SW, xa + (i + 0.5) * HM.RUN, y0, zm, M.stair, { uv: 1 });
      addBox(W, 0.04, 0.03, HM.SW, xa + i * HM.RUN + 0.02, y0 + (i + 1) * rise - 0.015, zm, M.rail, { collide: false, cast: false });
    }
    if (!s.trap) {
      const rz = s.side === 'back' ? za - 0.05 : zb + 0.05;
      addBox(W, len, 0.05, 0.08, cb.cx, y1 + 0.95, rz, M.rail, { collide: false });
      addCollider(W, cb.cx, y1, rz, len, 1.0, 0.08);
      addBox(W, 0.08, 0.05, HM.SW, xa - 0.04, y1 + 0.95, zm, M.rail, { collide: false });
      addCollider(W, xa - 0.04, y1, zm, 0.08, 1.0, HM.SW);
      for (let i = 0; i <= 6; i++) addBox(W, 0.035, 0.95, 0.035, xa + i * len / 6, y1, rz, M.rail, { collide: false, cast: false });
      // banister following the flight
      const ban = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, Math.hypot(len, FH)), M.rail);
      ban.position.set(cb.cx, y0 + FH / 2 + 0.95, s.side === 'back' ? za + 0.05 : zb - 0.05); ban.rotation.y = Math.PI / 2; ban.rotation.x = 0; ban.rotateX(-Math.atan2(FH, len)); S.add(ban);
    }
  }
  const holeAt = (lvl, c) => W.stairs.find(s => s.to === lvl && s.cell === c) || null;
  /* ---------- slabs (floors, ceilings, roof) ---------- */
  const slab = (xa, xb, za, zb, y, mats) => { if (xb - xa < 0.01 || zb - za < 0.01) return; addBox(W, xb - xa, SLAB, zb - za, (xa + xb) / 2, y - SLAB, (za + zb) / 2, mats, { uv: 2.5 }); };
  for (let lvl = minF; lvl <= maxF + 1; lvl++) {
    const y = lvl * FH;
    for (let c = 0; c < cols * rows; c++) {
      const isFloor = has(lvl, c), isCeil = has(lvl - 1, c);
      if (!isFloor && !isCeil) continue;
      const cb = cellB(c), top = isFloor ? floorMats[lvl] : M.roof, bot = isCeil ? M.ceil : M.base;
      const mats = [M.ext, M.ext, top, bot, M.ext, M.ext];
      const hole = holeAt(lvl, c);
      if (!hole) slab(cb.x0, cb.x1, cb.z0, cb.z1, y, mats);
      else { slab(cb.x0, cb.x1, cb.z0, hole.z0, y, mats); slab(cb.x0, cb.x1, hole.z1, cb.z1, y, mats); slab(cb.x0, hole.x0, hole.z0, hole.z1, y, mats); slab(hole.x1, cb.x1, hole.z0, hole.z1, y, mats); }
      if (!isFloor && lvl > 0) { // roof parapet bits on exposed roof edges
        for (const [ax, fx, a, b] of [['x', cb.z0, cb.x0, cb.x1], ['x', cb.z1, cb.x0, cb.x1], ['z', cb.x0, cb.z0, cb.z1], ['z', cb.x1, cb.z0, cb.z1]]) {
          const outer = (ax === 'x' && (fx === z0 || fx === z1)) || (ax === 'z' && (fx === x0 || fx === x1));
          if (!outer) continue;
          if (ax === 'x') addBox(W, b - a, 0.6, WT, (a + b) / 2, y, fx, M.ext, { uv: 2 }); else addBox(W, WT, 0.6, b - a, fx, y, (a + b) / 2, M.ext, { uv: 2 });
        }
      }
    }
  }
  for (const c of (L.floors[minF] || [])) if (minF < 0) { const cb = cellB(c); W.pits.push({ x0: cb.x0, x1: cb.x1, z0: cb.z0, z1: cb.z1, y: minF * FH }); }
  /* ---------- walls, doors and the nav graph ---------- */
  const nav = new Map(); const node = k => { if (!nav.has(k)) nav.set(k, []); return nav.get(k); };
  const link = (a, b, pts, gate) => { node(a).push({ to: b, pts, gate }); node(b).push({ to: a, pts: pts.slice().reverse(), gate }); };
  const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
  const wallSeg = (axis, fixed, s, e, ya, yb, mat) => { if (e - s < 0.02 || yb - ya < 0.02) return; const len = e - s, mid = (s + e) / 2; if (axis === 'x') addBox(W, len, yb - ya, WT, mid, ya, fixed, mat, { uv: 2 }); else addBox(W, WT, yb - ya, len, fixed, ya, mid, mat, { uv: 2 }); };
  const wall = (axis, fixed, a, b, f, opens, mat) => {
    const y0 = f * FH, wh = FH - SLAB;
    opens = opens.slice().sort((p, q) => p.c - q.c);
    let cur = a;
    for (const o of opens) {
      const s = o.c - o.w / 2, e = o.c + o.w / 2;
      wallSeg(axis, fixed, cur, s, y0, y0 + wh, mat);
      if (o.kind === 'door') wallSeg(axis, fixed, s, e, y0 + 2.45, y0 + wh, mat);
      else { wallSeg(axis, fixed, s, e, y0, y0 + 0.95, mat); wallSeg(axis, fixed, s, e, y0 + 2.5, y0 + wh, mat); const g = addGlassPane(W, axis, fixed, s, e, y0 + 0.95, y0 + 2.5, glassM); g.window = true; }
      cur = e;
    }
    wallSeg(axis, fixed, cur, b, y0, y0 + wh, mat);
  };
  const doorMat = MAT.std('#5a3a22', 0.6), vaultMat = MAT.std('#9aa1a8', 0.3, 0.95);
  const doorPanel = (id, axis, fixed, c, f, lock, w) => {
    const y0 = f * FH, hgt = lock === 'vault' ? 2.45 : 2.4, th = lock === 'vault' ? 0.4 : 0.08;
    const hinge = new THREE.Group();
    if (axis === 'x') hinge.position.set(c - w / 2, y0, fixed); else hinge.position.set(fixed, y0, c - w / 2);
    S.add(hinge);
    const pm = mesh(new THREE.BoxGeometry(axis === 'x' ? w : th, hgt, axis === 'x' ? th : w), lock === 'vault' ? vaultMat : doorMat, hinge, axis === 'x' ? w / 2 : 0, hgt / 2, axis === 'x' ? 0 : w / 2);
    pm.castShadow = true;
    if (lock === 'vault') {
      for (const sgn of [-1, 1]) { const wh = mesh(new THREE.TorusGeometry(0.38, 0.05, 8, 24), M.gold, hinge, axis === 'x' ? w / 2 : sgn * 0.22, 1.25, axis === 'x' ? sgn * 0.22 : w / 2); if (axis === 'z') wh.rotation.y = Math.PI / 2; }
    } else {
      mesh(new THREE.SphereGeometry(0.04, 8, 6), M.gold, hinge, axis === 'x' ? w - 0.15 : 0.07, 1.0, axis === 'x' ? 0.07 : w - 0.15);
      // card reader light, on the wall beside the door
      if (lock === 'card') {
        const off = WT / 2 + 0.03;
        const rd = axis === 'x' ? emissiveBox(W, 0.12, 0.18, 0.04, c - w / 2 - 0.28, y0 + 1.3, fixed - off, '#ff3b30', 1.4) : emissiveBox(W, 0.04, 0.18, 0.12, fixed - off, y0 + 1.3, c - w / 2 - 0.28, '#ff3b30', 1.4);
        W.flagFx['__rd_' + id] = rd;
      }
    }
    const col = axis === 'x' ? addCollider(W, c, y0, fixed, w, hgt, th + 0.12) : addCollider(W, fixed, y0, c, th + 0.12, hgt, w);
    W.doors[id] = { id, lock, hinge, col, open: false, rot: 'y', openRot: -1.7, pos: axis === 'x' ? V3(c, y0, fixed) : V3(fixed, y0, c), axis, f, w };
    W.flagFx['d_' + id] = () => openDoor(id);
    return W.doors[id];
  };
  const openDoor = id => {
    const d = W.doors[id]; if (!d || d.open) return;
    d.open = true; const i = W.boxes.indexOf(d.col); if (i >= 0) W.boxes.splice(i, 1);
    if (W.flagFx['__rd_' + id]) W.flagFx['__rd_' + id].material.color.set('#3dff7a');
    W.nav.dirty();
    Sfx.noise({ type: 'lowpass', freq: d.lock === 'vault' ? 200 : 600, gain: 0.25, dur: d.lock === 'vault' ? 0.9 : 0.25 });
  };
  W.openDoor = openDoor;
  const wallSign = (text, x, y, z, rotY, w = 1.3, bg = '#2a2a2e', color = '#f2e6d0') => {
    const tx = Tex.label(text, { size: 52, color, bg, font: "'Dela Gothic One', sans-serif", pad: 18 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / tx.aspect), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
    m.position.set(x, y, z); m.rotation.y = rotY; S.add(m); return m;
  };
  const interior = (f, axis, fixed, s, e, a, b, lk) => {
    const mid = (s + e) / 2, y0 = f * FH, mat = f < 0 ? M.base : M.wall;
    if (lk === 'open') { link(`${f}:${a}`, `${f}:${b}`, [axis === 'z' ? V3(fixed, y0, mid) : V3(mid, y0, fixed)]); return; }
    if (!lk) { wall(axis, fixed, s, e, f, [], mat); return; }
    const cc = mid + (lk.off || 0), w = lk.w || 1.8;
    wall(axis, fixed, s, e, f, [{ c: cc, w, kind: 'door' }], mat);
    const pt = axis === 'z' ? V3(fixed, y0, cc) : V3(cc, y0, fixed);
    let gate = null;
    if (lk.lock) { const id = lk.lock; doorPanel(id, axis, fixed, cc, f, lk.lock, w); gate = () => W.doors[id].open; }
    link(`${f}:${a}`, `${f}:${b}`, [pt], gate);
    if (lk.sign) for (const sg of [-1, 1]) axis === 'x' ? wallSign(lk.sign, cc, y0 + 2.75, fixed + sg * (WT / 2 + 0.012), sg > 0 ? 0 : Math.PI) : wallSign(lk.sign, fixed + sg * (WT / 2 + 0.012), y0 + 2.75, cc, sg > 0 ? Math.PI / 2 : -Math.PI / 2);
  };
  const exterior = (f, axis, fixed, s, e, c) => {
    const cb = cellB(c);
    if (f < 0) { wall(axis, fixed, s, e, f, [], M.base); return; }
    const inPos = axis === 'z' ? Math.abs(cb.x0 - fixed) < 0.01 : Math.abs(cb.z0 - fixed) < 0.01;
    const iM = M.wall, oM = M.ext;
    const mats = axis === 'z' ? [inPos ? iM : oM, inPos ? oM : iM, oM, oM, oM, oM] : [oM, oM, oM, oM, inPos ? iM : oM, inPos ? oM : iM];
    const opens = [];
    const isFront = axis === 'x' && Math.abs(fixed - z0) < 0.01, isBack = axis === 'x' && Math.abs(fixed - z1) < 0.01;
    const D = f === 0 && isFront && L.front.cell === c ? L.front : f === 0 && isBack && L.back.cell === c ? L.back : null;
    if (D) {
      const dx = cb.cx + D.off, dw = isFront ? 2.4 : 1.8;
      opens.push({ c: dx, w: dw, kind: 'door' });
      if (D.off > 0.5) opens.push({ c: cb.cx - 2.4, w: 2.6, kind: 'win' }); else if (D.off < -0.5) opens.push({ c: cb.cx + 2.4, w: 2.6, kind: 'win' }); else opens.push({ c: cb.cx - 3.0, w: 2.0, kind: 'win' }, { c: cb.cx + 3.0, w: 2.0, kind: 'win' });
      const out = isFront ? V3(dx, 0, z0 - 1.2) : V3(dx, 0, z1 + 1.2), inn = isFront ? V3(dx, 0, z0 + 1.0) : V3(dx, 0, z1 - 1.0);
      link(isFront ? 'F' : 'B', `0:${c}`, [out, inn]);
      W.exits.push(out.clone());
      if (isFront) W.frontDoor = V3(dx, 0, z0); else W.backDoor = V3(dx, 0, z1);
      // door frame
      const fz = isFront ? z0 - WT / 2 - 0.03 : z1 + WT / 2 + 0.03;
      addBox(W, dw + 0.3, 0.16, 0.08, dx, 2.42, fz, M.trim, { collide: false });
      for (const sg of [-1, 1]) addBox(W, 0.12, 2.45, 0.08, dx + sg * (dw / 2 + 0.06), 0, fz, M.trim, { collide: false });
    } else if (axis === 'x') opens.push({ c: cb.cx - 2.3, w: 2.6, kind: 'win' }, { c: cb.cx + 2.3, w: 2.6, kind: 'win' });
    else opens.push({ c: cb.cz, w: 2.6, kind: 'win' });
    wall(axis, fixed, s, e, f, opens, mats);
  };
  for (const f of fl) {
    const links = L.links[f] || {};
    for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) {
      const a = c > 0 ? (c - 1) + r * cols : -1, b = c < cols ? c + r * cols : -1;
      const ha = a >= 0 && has(f, a), hb = b >= 0 && has(f, b);
      if (!ha && !hb) continue;
      const x = x0 + c * RS, za = r * RS, zb = (r + 1) * RS;
      if (ha && hb) interior(f, 'z', x, za, zb, a, b, links[key(a, b)]); else exterior(f, 'z', x, za, zb, ha ? a : b);
    }
    for (let c = 0; c < cols; c++) for (let r = 0; r <= rows; r++) {
      const a = r > 0 ? c + (r - 1) * cols : -1, b = r < rows ? c + r * cols : -1;
      const ha = a >= 0 && has(f, a), hb = b >= 0 && has(f, b);
      if (!ha && !hb) continue;
      const z = r * RS, xa = x0 + c * RS, xb = xa + RS;
      if (ha && hb) interior(f, 'x', z, xa, xb, a, b, links[key(a, b)]); else exterior(f, 'x', z, xa, xb, ha ? a : b);
    }
  }
  /* stairs in the nav graph */
  for (const s of W.stairs) {
    const gate = s.trap ? () => W.doors.trap && W.doors.trap.open : null;
    link(`${s.from}:${s.cell}`, 'S' + s.k, [s.bottom], gate);
    link('S' + s.k, `${s.to}:${s.cell}`, [s.top], gate);
  }
  link('F', 'L', [V3(x0 - 3, 0, -3)]); link('F', 'R', [V3(x1 + 3, 0, -3)]);
  link('B', 'L', [V3(x0 - 3, 0, z1 + 3)]); link('B', 'R', [V3(x1 + 3, 0, z1 + 3)]);
  const cache = new Map();
  W.nav = {
    dirty() { cache.clear(); },
    cellOf(p) {
      for (const s of W.stairs) if (p.x > s.x0 - 0.1 && p.x < s.x1 + 0.1 && p.z > s.z0 - 0.05 && p.z < s.z1 + 0.05 && p.y > s.y0 + 0.1 && p.y < s.y1 - 0.15) return 'S' + s.k;
      if (p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1) { const f = Math.round(p.y / FH); return f + ':' + (clamp(((p.x - x0) / RS) | 0, 0, cols - 1) + clamp((p.z / RS) | 0, 0, rows - 1) * cols); }
      if (p.z < z0) return 'F'; if (p.z > z1) return 'B'; return p.x < x0 ? 'L' : 'R';
    },
    path(a, b) {
      const k = a + '|' + b; if (cache.has(k)) return cache.get(k);
      const prev = new Map([[a, null]]); const q = [a];
      while (q.length) { const n = q.shift(); if (n === b) break; for (const e of (nav.get(n) || [])) if (!prev.has(e.to) && (!e.gate || e.gate())) { prev.set(e.to, { from: n, pts: e.pts }); q.push(e.to); } }
      let pts = [];
      if (prev.has(b)) { let n = b; while (n !== a) { const p = prev.get(n); pts = p.pts.concat(pts); n = p.from; } }
      cache.set(k, pts); return pts;
    },
    next(from, to) {
      const a = this.cellOf(from), b = this.cellOf(to);
      if (a === b) return to;
      const pts = this.path(a, b), dd = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i], nx = pts[i + 1] || to, sameY = Math.abs(pt.y - from.y) <= 1.2;
        if (sameY && dd(pt, from) <= 0.6) continue; // reached it
        if (sameY && Math.abs(nx.y - from.y) <= 1.2 && dd(from, nx) < dd(pt, nx) - 0.05) continue; // already past it
        return pt;
      }
      return to;
    }
  };
  /* restricted zones */
  W.zoneAt = p => { const f = Math.floor((p.y + 1.2) / FH); for (const z of W.zones) if (z.f === f && p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1) return z.name; return null; };
  for (const f of fl) for (const c of L.floors[f]) if (!L.pub.includes(f + ':' + c)) { const cb = cellB(c); W.zones.push({ f, x0: cb.x0, x1: cb.x1, z0: cb.z0, z1: cb.z1, name: L.names[f + ':' + c] || 'STAFF ONLY' }); }
  /* interior lights */
  for (const f of fl) for (const c of L.floors[f]) {
    const cb = cellB(c), yc = (f + 1) * FH - SLAB;
    const col = f < 0 ? '#ffe2b0' : TH.lights;
    for (const dx of [-2.4, 2.4]) emissiveBox(W, 1.1, 0.04, 0.55, cb.cx + dx, yc - 0.02, cb.cz - 1.2, col, TH.night ? 1.6 : 1.3);
    point(W, col, (f < 0 ? 0.75 : TH.li) * (TH.night && f === 0 ? 1.15 : 1), V3(cb.cx, yc - 0.7, cb.cz - 0.6), 11, 1.4);
  }
  /* ---------- props ---------- */
  const deco = (w, hh, d, x, y, z, mat) => addBox(W, w, hh, d, x, y, z, mat, { collide: false });
  const box = (w, hh, d, x, y, z, mat, o) => addBox(W, w, hh, d, x, y, z, mat, o);
  const screen = (x, y, z, rot, col = '#4aa3ff') => { deco(rot ? 0.05 : 0.52, 0.34, rot ? 0.52 : 0.05, x, y, z, M.black); return emissiveBox(W, rot ? 0.07 : 0.46, 0.28, rot ? 0.46 : 0.07, x, y + 0.17, z, col, 0.8); };
  const desk = (x, y, z, rot = 0, mon = true) => { const w = rot ? 0.8 : 1.6, d = rot ? 1.6 : 0.8; box(w, 0.06, d, x, y + 0.74, z, M.wood); box(w * 0.92, 0.74, d * 0.9, x, y, z, M.darkWood); return mon ? screen(x, y + 0.8, z, rot) : null; };
  const plant = (x, y, z) => { box(0.45, 0.45, 0.45, x, y, z, MAT.std('#7a4a2a', 0.8)); const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), MAT.std('#3f7a35', 0.85)); b.position.set(x, y + 0.85, z); b.castShadow = true; S.add(b); };
  const shelf = (x, y, z, rot) => {
    const w = rot ? 0.5 : 2.2, d = rot ? 2.2 : 0.5;
    box(w, 2.0, d, x, y, z, MAT.std('#5a5f66', 0.6, 0.5));
    for (let i = 0; i < 6; i++) deco(0.3 + rr() * 0.2, 0.25 + rr() * 0.2, 0.3, x + (rot ? (w / 2 + 0.02) * (i % 2 ? 1 : -1) * 0.2 : (rr() - 0.5) * 1.8), y + 0.4 + ((i / 2) | 0) * 0.55, z + (rot ? (rr() - 0.5) * 1.8 : 0), MAT.std(pick(['#b3201b', '#2f5a8a', '#d4a63a', '#333', '#6b8f5b'], rr), 0.7));
  };
  const counter = (x, y, z, w, d) => { box(w, 1.0, d, x, y, z, M.marble); deco(w + 0.1, 0.05, d + 0.1, x, y + 1.0, z, M.darkWood); };
  const couch = (x, y, z, rot, color) => { const m = MAT.std(color || pick(['#6b1f2a', '#1f3a5a', '#3a5a2a'], rr), 0.95); if (!rot) { box(2.2, 0.45, 0.9, x, y, z, m); box(2.2, 0.5, 0.22, x, y + 0.45, z + 0.34, m, { collide: false }); } else { box(0.9, 0.45, 2.2, x, y, z, m); box(0.22, 0.5, 2.2, x + 0.34 * rot, y + 0.45, z, m, { collide: false }); } };
  const table = (x, y, z, r = 0.6, cloth = '#f4efe6') => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 20), MAT.std(cloth, 0.9)); t.position.set(x, y + 0.76, z); t.castShadow = true; S.add(t); const sk = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, 0.72, 20, 1, true), MAT.std(cloth, 0.95, 0, { side: THREE.DoubleSide })); sk.position.set(x, y + 0.38, z); S.add(sk); addCollider(W, x, y, z, r * 1.6, 0.78, r * 1.6); for (let i = 0; i < 3; i++) { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 8), MAT.std('#e8c070', 0.1, 0.2, { transparent: true, opacity: 0.7 })); gl.position.set(x + Math.cos(i * 2.1) * r * 0.5, y + 0.86, z + Math.sin(i * 2.1) * r * 0.5); S.add(gl); } };
  const bookshelf = (x, y, z, rot) => { const w = rot ? 0.45 : 2.4, d = rot ? 2.4 : 0.45; const bm = MAT.std('#ffffff', 0.8, 0, { map: booksTex() }); box(w, 2.3, d, x, y, z, [rot ? bm : M.darkWood, rot ? bm : M.darkWood, M.darkWood, M.darkWood, rot ? M.darkWood : bm, rot ? M.darkWood : bm]); };
  const crateAt = (x, y, z, s = 1) => crate(W, x, z, s, 0, y);
  const rug = (x, y, z, w, d, color = '#7a2230') => addPlane(W, w, d, x, y + 0.015, z, MAT.std(color, 0.95, 0, { map: Tex.rep(Tex.get('carpet'), w / 2, d / 2) }));
  const chandelier = (x, y, z) => { const g = grp(S, x, y, z); mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), M.gold, g, 0, -0.35, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff2c8', toneMapped: false }), g, Math.cos(a) * 0.55, -0.75, Math.sin(a) * 0.55); } mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 24), M.gold, g, 0, -0.78, 0).rotation.x = Math.PI / 2; point(W, '#ffe2a8', 0.8, V3(x, y - 0.9, z), 9, 1.5); };
  const statue = (x, y, z) => { box(0.7, 0.9, 0.7, x, y, z, MAT.std('#cfc8ba', 0.5)); const st = new THREE.Mesh(capsule(0.24, 1.0), MAT.std('#e9e4da', 0.4)); st.position.set(x, y + 1.45, z); st.castShadow = true; S.add(st); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), MAT.std('#e9e4da', 0.4)); hd.position.set(x, y + 2.2, z); S.add(hd); };
  const addLoot = (type, pos, o = {}) => { const Lt = Object.assign({ i: W.loot.length, type, home: pos.clone(), pos: pos.clone(), state: 0, holder: null, vel: V3(), flying: false }, o); if (!Lt.model) { Lt.model = makeLootModel(type); Lt.model.position.copy(pos); S.add(Lt.model); } W.loot.push(Lt); return Lt; };
  const glassCase = (x, y, z, rot, type = 'jewelry', h0 = 0.9) => { const w = rot ? 0.7 : 1.5, d = rot ? 1.5 : 0.7; box(w, h0, d, x, y, z, MAT.std('#2a2420', 0.5, 0.2)); deco(w + 0.04, 0.03, d + 0.04, x, y + h0, z, M.gold); const g = addGlassBox(W, w, 0.42, d, x, y + h0 + 0.03, z, glassM); const Lt = addLoot(type, V3(x, y + h0 + 0.03, z), { needGlass: g.i }); if (rot) Lt.model.rotation.y = Math.PI / 2; Lt.caseGlass = g; return Lt; };
  const painting = (x, y, z, face) => { const gp = new THREE.Group(); gp.position.set(x, y + 1.75, z); gp.rotation.y = Math.atan2(face.x, face.z); S.add(gp); mesh(new THREE.BoxGeometry(1.3, 1.6, 0.06), MAT.std('#b8902f', 0.35, 0.8), gp); const cm = mesh(new THREE.PlaneGeometry(1.1, 1.4), MAT.std('#ffffff', 0.8, 0, { map: paintingTex((rr() * 1e6) | 0) }), gp, 0, 0, 0.032); return addLoot('art', V3(x, y + 1.0, z).addScaledVector(face, 0.25), { model: cm, frame: gp }); };
  const cam = (x, y, z, yaw, sweep = 0.55) => { const g = grp(S, x, y, z); mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), M.black, g, 0, 0.1, 0); const head = grp(g, 0, 0, 0); head.rotation.order = 'YXZ'; mesh(new THREE.BoxGeometry(0.15, 0.13, 0.3), MAT.std('#e8e6e0', 0.5), head, 0, 0, 0.12); const lens = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), M.black, head, 0, 0, 0.28); lens.rotation.x = Math.PI / 2; const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false })); led.position.set(0.05, 0.05, 0.2); head.add(led); W.cams.push({ i: W.cams.length, g, head, led, pos: V3(x, y, z), yaw, curYaw: yaw, sweep, sus: 0 }); };
  const use = (k, pos, o) => { const it = Object.assign({ k, pos, r: 2.3, time: 1 }, o); W.inter.push(it); return it; };
  const flagProp = (flag, obj) => { const prev = W.flagFx[flag]; W.flagFx[flag] = (v, H) => { if (prev) prev(v, H); obj.visible = !v; }; };
  const fixSpot = (f, x, z, yaw) => { (W.fix[f] = W.fix[f] || []).push({ p: V3(x, f * FH, z), yaw }); };
  const zone = (f, xa, xb, za, zb, name) => W.zones.unshift({ f, x0: xa, x1: xb, z0: za, z1: zb, name });
  const casesLift = cs => { for (const Lt of cs) { const g = Lt.caseGlass; use('case' + g.i, g.center.clone(), { r: 2.2, time: 2, text: () => g.alive ? 'Lift the case lid' : null, act: H => H.setFlag('c' + g.i) }); W.flagFx['c' + g.i] = () => { g.alive = false; g.mesh.visible = false; }; } };
  const casesWithKey = cs => { for (const Lt of cs) { const g = Lt.caseGlass; use('case' + g.i, g.center.clone(), { r: 2.2, time: 1.2, text: H => H.F.key && g.alive ? 'Unlock the display case' : null, act: H => H.setFlag('c' + g.i) }); W.flagFx['c' + g.i] = () => { g.alive = false; g.mesh.visible = false; }; } };
  const C = cellB, Y = f => f * FH;
  const K = { W, S, L, M, rr, C, Y, FH, RS, box, deco, desk, screen, plant, shelf, counter, couch, table, bookshelf, crateAt, rug, chandelier, statue, addLoot, glassCase, painting, cam, use, flagProp, fixSpot, zone, casesWithKey, casesLift, wallSign, glassM, openDoor, doorPanel };
  HEIST_FURNISH[def.id](K);
  /* ---------- outside: sign, van, palms ---------- */
  const fd = W.frontDoor || V3(0, 0, 0), bd = W.backDoor || V3(0, 0, z1);
  const signTex = Tex.label(def.sign, { size: 72, color: '#f5efe0', bg: TH.trim, font: "'Dela Gothic One', sans-serif", pad: 36 });
  const sw = Math.min(BW * 0.6, 8.5);
  const signM = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / signTex.aspect), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }));
  signM.position.set(clamp(fd.x, x0 + sw / 2 + 0.3, x1 - sw / 2 - 0.3), 3.15, -0.2); signM.rotation.y = Math.PI; S.add(signM);
  addBox(W, BW + 0.3, 0.3, 0.42, 0, 2.62, -0.05, M.trim, { collide: false });
  if (def.theme === 'pawn') { const aw = addBox(W, 4.6, 0.1, 1.5, fd.x, 2.75, -0.85, MAT.std('#c0392b', 0.8), { collide: false }); aw.rotation.x = -0.25; }
  const van = new THREE.Group(); const vz = z1 + 8.5; van.position.set(bd.x + 2.5, 0, vz); S.add(van);
  const vanM = MAT.std('#e9eef0', 0.4, 0.3);
  mesh(roundedBox(5.2, 2.1, 2.2, 0.2), vanM, van, 0, 1.35, 0);
  mesh(roundedBox(1.3, 1.4, 2.15, 0.25), vanM, van, -3.0, 1.0, 0);
  mesh(new THREE.BoxGeometry(0.05, 0.7, 1.9), MAT.std('#223', 0.1, 0.8), van, -3.64, 1.35, 0);
  for (const [dx, dz] of [[-2.6, 1], [-2.6, -1], [1.6, 1], [1.6, -1]]) { const wh = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 18), MAT.std('#111', 0.8), van, dx, 0.4, dz); wh.rotation.x = Math.PI / 2; }
  const vanTex = Tex.label('ALOHA PLUMBING', { size: 64, color: '#1f6f8b', font: "'Dela Gothic One', sans-serif" });
  const vs = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6 / vanTex.aspect), new THREE.MeshBasicMaterial({ map: vanTex, transparent: true })); vs.position.set(0, 1.6, -1.11); vs.rotation.y = Math.PI; van.add(vs);
  addCollider(W, van.position.x - 0.5, 0, vz, 6.6, 2.4, 2.3);
  W.zone = { c: V3(bd.x, 0, z1 + 4.6), r: 2.4 };
  const zoneM = new THREE.Mesh(new THREE.CircleGeometry(W.zone.r, 40), new THREE.MeshBasicMaterial({ color: '#6fe08a', transparent: true, opacity: 0.18, depthWrite: false }));
  zoneM.rotation.x = -Math.PI / 2; zoneM.position.copy(W.zone.c); zoneM.position.y = 0.03; S.add(zoneM);
  const zr = new THREE.Mesh(new THREE.RingGeometry(W.zone.r - 0.1, W.zone.r, 48), new THREE.MeshBasicMaterial({ color: '#6fe08a', transparent: true, opacity: 0.7, side: THREE.DoubleSide })); zr.rotation.x = -Math.PI / 2; zr.position.copy(W.zone.c); zr.position.y = 0.035; S.add(zr);
  const zl = makeSprite('SECURE LOOT HERE', { size: 48, color: '#bdfcc9', stroke: '#0b2a14', height: 0.35 }); zl.position.copy(W.zone.c).add(V3(0, 2.6, 0)); S.add(zl); W.zoneLabel = zl;
  for (let i = 0; i < 8; i++) palm(W, (i % 2 ? x1 + 6 : x0 - 6) + (rr() - 0.5) * 3, -3 + Math.floor(i / 2) * (BD / 3 + 2), 6 + rr() * 3, i + 3);
  for (const x of [x0 - 10, x1 + 10, x0 + 4]) { const car = addBox(W, 4.2, 1.2, 1.9, x, 0.25, -12.5, MAT.std(pick(['#b3201b', '#2f5a8a', '#e6b95f', '#2a2a2a'], rr), 0.3, 0.6)); car.geometry = roundedBox(4.2, 1.2, 1.9, 0.3); }
  if (TH.night) for (const x of [x0 - 3, x1 + 3]) { addBox(W, 0.15, 4.5, 0.15, x, 0, -3.2, MAT.std('#333', 0.5, 0.6)); emissiveBox(W, 0.5, 0.15, 0.3, x, 4.5, -3.2, '#ffd9a0', 2); point(W, '#ffd9a0', 1.2, V3(x, 4.2, -3.2), 14, 1.4); }
  if (TH.night) { for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: pick(['#ff7ab6', '#ffd36b', '#7ae0ff', '#a8ff7a'], rr), toneMapped: false })); b.position.set(x0 + 0.5 + i * (BW - 1) / 13, 3.3 + Math.sin(i * 0.9) * 0.12, -0.35); S.add(b); } }
  /* spawns + spots */
  W.spawn = V3(fd.x - 1.5, 0, -3.4); W.yaw = Math.PI;
  W.spawnLoud = V3(bd.x - 1.5, 0, z1 + 3.2); W.yawLoud = 0;
  W.enemySpawns = [V3(x0 - 16, 0, -8), V3(x1 + 16, 0, -8), V3(x0 - 10, 0, z1 + 8), V3(x1 + 10, 0, z1 + 8), V3(fd.x, 0, -18)];
  W.bounds = { minX: x0 - 24, maxX: x1 + 24, minZ: -24, maxZ: z1 + 16 };
  const free = (x, z, y) => {
    for (const b of W.boxes) { if (b.max.y <= y + 0.25 || b.min.y >= y + 1.6) continue; if (x + 0.45 > b.min.x && x - 0.45 < b.max.x && z + 0.45 > b.min.z && z - 0.45 < b.max.z) return false; }
    for (const s of W.stairs) if (x > s.x0 - 1.1 && x < s.x1 + 1.1 && z > s.z0 - 0.9 && z < s.z1 + 0.9 && y >= s.y0 - 0.1 && y <= s.y1 + 0.1) return false;
    return true;
  };
  for (const f of fl) {
    W.spots[f] = { pub: [], res: [] };
    for (const c of L.floors[f]) {
      if ((L.noSpots || []).includes(f + ':' + c)) continue;
      const cb = cellB(c);
      for (const dx of [-3.2, -1.1, 1.1, 3.2]) for (const dz of [-3.2, -1.1, 1.1, 3.2]) { const p = V3(cb.cx + dx, f * FH, cb.cz + dz); if (free(p.x, p.z, p.y)) (W.zoneAt(p) ? W.spots[f].res : W.spots[f].pub).push(p); }
    }
  }
  return W;
}

/* ---------------- furnishing for each heist ---------------- */
const HEIST_FURNISH = {
  pawn(K) {
    const { W, C, Y, box, deco, desk, plant, shelf, counter, couch, rug, crateAt, addLoot, glassCase, painting, cam, use, flagProp, fixSpot, zone, casesWithKey, M, S } = K;
    const c0 = C(0), c1 = C(1), c2 = C(2), c3 = C(3), y1 = Y(1);
    /* showroom */
    const cases = [glassCase(-6.4, 0, 3.0, false), glassCase(-6.4, 0, 6.2, false), glassCase(2.7, 0, 2.8, false), glassCase(6.4, 0, 2.8, false)];
    casesWithKey(cases);
    counter(4.6, 0, 6.6, 5.4, 0.8);
    deco(0.45, 0.3, 0.35, 6.6, 1.05, 6.6, M.black); emissiveBox(W, 0.2, 0.08, 0.02, 6.6, 1.3, 6.42, '#7fffb0', 1);
    addLoot('cash', V3(5.6, 1.05, 6.6));
    fixSpot(0, 4.4, 7.9, Math.PI);
    zone(0, 1.0, 8.86, 7.0, 8.86, 'BEHIND THE COUNTER');
    shelf(-8.5, 0, 4.5, true);
    for (let i = 0; i < 3; i++) { const gt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 8, 16), MAT.std(pick(['#8a4a1a', '#b3201b', '#222'], K.rr), 0.5)); gt.position.set(8.8, 1.4, 2.5 + i * 1.4); gt.rotation.y = Math.PI / 2; S.add(gt); deco(0.05, 0.8, 0.08, 8.82, 1.55, 2.5 + i * 1.4, M.darkWood); }
    plant(0.7, 0, 0.7); plant(-8.4, 0, 8.3);
    cam(8.6, 2.9, 0.45, -Math.PI / 4);
    /* back room: security desk + combination note */
    desk(-3.2, 0, 16.9, 0); desk(-5.0, 0, 16.9, 0);
    use('cams', V3(-4.1, 1.1, 16.4), { time: 5, text: H => H.F.cams ? null : 'Loop the security cameras', act: H => H.setFlag('cams') });
    deco(0.04, 0.9, 1.3, -8.84, 1.1, 12.5, MAT.std('#b08a5a', 0.95));
    const note = deco(0.02, 0.12, 0.12, -8.81, 1.5, 12.3, MAT.std('#ffe46b', 0.9));
    use('combo', V3(-8.5, 1.5, 12.4), { time: 1.2, r: 2.2, text: H => H.F.combo ? null : 'Read the sticky note', act: H => { H.setFlag('combo'); } });
    W.flagFx.combo = (v, H) => { if (v) UI.toast('Safe combination: 4 - 7 - 1 - 9', 'gold', 3500); };
    crateAt(-7.8, 0, 16.9, 0.9); addLoot('cash', V3(-7.8, 0.92, 16.9));
    crateAt(-1.2, 0, 10.3, 1);
    /* stockroom */
    crateAt(7.9, 0, 10.2, 1); crateAt(7.9, 0, 11.4, 1); crateAt(6.7, 0, 10.2, 0.8);
    addLoot('cash', V3(7.9, 1.02, 10.2));
    shelf(8.55, 0, 14.0, true);
    cam(8.6, 2.9, 9.45, -Math.PI / 4);
    /* upstairs office: case key + safe + painting */
    desk(-4.5, y1, 12.5, 0);
    const keyM = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), M.gold); keyM.position.set(-4.1, y1 + 0.79, 12.3); keyM.rotation.x = Math.PI / 2; S.add(keyM);
    use('key', V3(-4.1, y1 + 0.85, 12.3), { time: 0.8, text: H => H.F.key ? null : 'Take the display case key', act: H => H.setFlag('key') });
    flagProp('key', keyM);
    W.flagFx.key = ((prev) => (v, H) => { prev && prev(v, H); if (v) UI.toast('Got the display case key. The cases downstairs open quietly now.', 'gold', 3200); })(W.flagFx.key);
    // hollow safe against the back wall, door facing the room (-z)
    const sx = -7.3, sz = 17.35;
    const safeM = MAT.std('#3a3f46', 0.35, 0.8);
    box(1.5, 0.12, 0.95, sx, y1, sz, safeM); box(1.5, 0.12, 0.95, sx, y1 + 1.62, sz, safeM);
    box(0.12, 1.5, 0.95, sx - 0.69, y1 + 0.12, sz, safeM); box(0.12, 1.5, 0.95, sx + 0.69, y1 + 0.12, sz, safeM);
    box(1.5, 1.5, 0.1, sx, y1 + 0.12, sz + 0.43, safeM); deco(1.3, 0.04, 0.8, sx, y1 + 0.85, sz, safeM);
    const hinge = new THREE.Group(); hinge.position.set(sx - 0.75, y1 + 0.12, sz - 0.48); S.add(hinge);
    mesh(new THREE.BoxGeometry(1.5, 1.5, 0.1), MAT.std('#4a5058', 0.3, 0.85), hinge, 0.75, 0.75, 0);
    mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20), M.gold, hinge, 0.75, 0.8, -0.07);
    const scol = addCollider(W, sx, y1 + 0.12, sz - 0.48, 1.5, 1.5, 0.14);
    W.doors.safe = { id: 'safe', lock: 'safe', hinge, col: scol, open: false, rot: 'y', openRot: 1.9 };
    W.flagFx.safe = () => K.openDoor('safe');
    for (const [t, dx, yy] of [['gold', -0.35, 0.13], ['gold', 0.35, 0.13], ['cash', 0, 0.9]]) addLoot(t, V3(sx + dx, y1 + yy, sz), { needFlag: 'safe' });
    use('safe', V3(sx, y1 + 1.0, sz - 0.75), { time: 3, text: (H, m) => H.F.safe ? null : H.F.combo ? 'Dial the safe combination (4-7-1-9)' : m ? null : 'Locked safe. The combination is written down somewhere.', dim: (H, m) => !H.F.combo && !H.F.safe, act: H => { if (H.F.combo) H.setFlag('safe'); } });
    const D = { id: 'safe', name: 'safe', pos: V3(sx, y1 + 1.0, sz - 0.62), dur: 38, flag: 'safe', st: 0, p: 0 }; W.drills.push(D);
    use('drill_safe', D.pos, { r: 2.4, time: H => D.st === 0 ? 1.5 : 2, text: (H, m) => H.F.safe || H.F.combo ? (D.jam ? 'Fix the jammed drill' : null) : D.st === 0 ? (m ? 'Place the drill on the safe' : null) : D.jam ? 'Fix the jammed drill' : null, act: (H, peer, m) => { if (D.st === 0 && m) H.startDrill('safe'); else if (D.jam) D.jam = false; } });
    K.bookshelf(-8.6, y1, 12.0, true);
    painting(-0.17, y1, 15.6, V3(-1, 0, 0));
    /* upstairs lounge + storage */
    rug(-4.5, y1, 4.8, 4, 3); couch(-4.5, y1, 7.4, 0, '#6b1f2a'); box(1.2, 0.4, 0.6, -4.5, y1, 5.6, M.darkWood);
    painting(-8.83, y1, 7.4, V3(1, 0, 0));
    plant(-8.3, y1, 0.7);
    shelf(4.5, y1, 0.6, false); shelf(8.55, y1, 4.5, true);
    crateAt(1.6, y1, 1.6, 1); addLoot('cash', V3(1.6, y1 + 1.02, 1.6));
    crateAt(6.8, y1, 7.6, 1); addLoot('cash', V3(6.8, y1 + 1.02, 7.6));
    cam(8.6, y1 + 2.9, 9.45, -Math.PI / 4);
    plant(8.3, y1, 9.7);
  },
  bank(K) {
    const { W, C, Y, box, deco, desk, plant, shelf, counter, couch, table, rug, crateAt, addLoot, painting, cam, use, flagProp, fixSpot, zone, M, S, glassM } = K;
    const y1 = Y(1), yb = Y(-1);
    /* lobby */
    counter(9.2, 0, 5.8, 7.6, 0.8);
    for (let i = 0; i < 3; i++) { const sx = 5.5 + i * 2.5; addGlassPane(W, 'x', 5.8, sx + 0.05, sx + 2.45, 1.05, 2.25, glassM, 0.05); }
    zone(0, 4.64, 13.36, 6.2, 8.86, 'BEHIND THE COUNTER');
    fixSpot(0, 7.0, 7.3, Math.PI); fixSpot(0, 11.0, 7.3, Math.PI);
    addLoot('cash', V3(9.0, 1.03, 6.05)); addLoot('cash', V3(12.2, 1.03, 6.05));
    for (const dx of [-2.6, 2.6]) box(1.8, 0.45, 0.5, dx, 0, 3.0, M.darkWood);
    rug(0, 0, 4.5, 3.4, 5.5, '#7a1f2a');
    for (const x of [-1.6, 1.6]) for (const z of [1.2, 7.8]) { box(0.1, 0.95, 0.1, x, 0, z, M.gold, { collide: false }); }
    plant(-4.0, 0, 0.7); plant(4.0, 0, 0.7); plant(13.0, 0, 0.7); plant(-13.0, 0, 0.7);
    cam(13.2, 3.0, 0.45, -Math.PI / 4); cam(-13.2, 3.0, 0.45, Math.PI / 4);
    /* teller office */
    desk(-2.0, 0, 11.6, 0); desk(2.2, 0, 15.6, 0);
    addLoot('cash', V3(-2.4, 0.8, 11.5)); addLoot('cash', V3(2.6, 0.8, 15.5));
    shelf(-2.5, 0, 17.6, false);
    cam(4.2, 3.0, 17.6, -2.36);
    /* break room: the keycard */
    table(-9.0, 0, 13.0, 0.7, '#e8e2d0');
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.005, 0.055), MAT.std('#d9483b', 0.5)); card.position.set(-8.8, 0.8, 12.9); S.add(card);
    use('card', V3(-8.8, 0.85, 12.9), { time: 0.8, text: H => H.F.card ? null : 'Take the keycard', act: H => H.setFlag('card') });
    flagProp('card', card);
    W.flagFx.card = ((prev) => (v, H) => { prev && prev(v, H); if (v) UI.toast('Got a keycard. It opens the stairwell behind the teller office.', 'gold', 3200); })(W.flagFx.card);
    box(0.8, 1.9, 0.7, -13.0, 0, 10.2, M.white); counter(-13.0, 0, 13.2, 0.7, 2.6);
    deco(0.3, 0.35, 0.3, -13.0, 1.05, 12.6, M.black);
    couch(-11.5, 0, 16.9, 0, '#1f3a5a');
    /* stairwell door: keycard or force (W.doors.card from the layout) */
    const cd = W.doors.card;
    use('door_card', cd.pos.clone().add(V3(-0.6, 1.2, 0)), { r: 2.4, time: H => H.F.card ? 0.8 : 4, text: (H, m) => H.F.d_card ? null : H.F.card ? 'Swipe the keycard' : m ? 'Force the door open' : 'Locked. Needs a staff keycard.', dim: (H, m) => !H.F.card && !m && !H.F.d_card, act: (H, peer, m) => { if (H.F.card) H.setFlag('d_card'); else if (m) { H.setFlag('d_card'); H.onNoise(cd.pos, 'force'); } } });
    /* vault corridor + vault */
    const vd = W.doors.vault;
    deco(0.04, 0.28, 0.2, 4.66, yb + 1.25, 11.9, M.black); const kp = emissiveBox(W, 0.05, 0.08, 0.14, 4.68, yb + 1.33, 11.9, '#ff5a4a', 1.2);
    W.flagFx.d_vault = ((prev) => (v, H) => { prev && prev(v, H); if (v) { kp.material.color.set('#3dff7a'); UI.banner('VAULT OPEN', 'Bag the gold and cash'); Sfx.boom(vd.pos); } })(W.flagFx.d_vault);
    use('vault', V3(5.2, yb + 1.3, 12.0), { r: 2.4, time: 2.5, text: (H, m) => H.F.d_vault ? null : H.F.pin ? 'Enter the PIN on the vault keypad' : m ? null : "Vault keypad. You need the manager's PIN.", dim: (H, m) => !H.F.pin && !H.F.d_vault, act: H => { if (H.F.pin) H.setFlag('d_vault'); } });
    const D = { id: 'vault', name: 'vault door', pos: V3(5.0, yb + 1.3, 13.6), dur: 70, flag: 'd_vault', st: 0, p: 0 }; W.drills.push(D);
    use('drill_vault', D.pos, { r: 2.6, time: H => D.st === 0 ? 1.5 : 2, text: (H, m) => H.F.d_vault ? null : D.st === 0 ? (m && !H.F.pin ? 'Place the drill on the vault door' : null) : D.jam ? 'Fix the jammed drill' : null, act: (H, peer, m) => { if (D.st === 0 && m) H.startDrill('vault'); else if (D.jam) D.jam = false; } });
    cam(13.2, yb + 2.9, 9.45, -Math.PI / 4);
    const pallet = MAT.std('#5a5f66', 0.5, 0.6);
    for (const [t, x, z] of [['gold', -3.2, 11], ['gold', -3.2, 13.5], ['gold', -3.2, 16], ['cash', 2.6, 11], ['cash', 2.6, 16]]) { box(0.8, 0.5, 0.6, x, yb, z, pallet); addLoot(t, V3(x, yb + 0.5, z), { needFlag: 'd_vault' }); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) deco(0.55, 0.3, 0.06, -1.6 + i * 0.6, yb + 0.6 + j * 0.34, 17.8, MAT.std('#b8bcc2', 0.3, 0.9));
    spot(W, '#fff1d8', 1.6, V3(0, yb + 3.3, 13.5), V3(0, yb, 13.5), { angle: 0.9, dist: 8 });
    /* mezzanine, manager office (PIN), security room */
    couch(-11.0, y1, 2.2, 0, '#1f3a5a'); plant(-13.0, y1, 0.7);
    const scr = desk(0, y1, 5.6, 0);
    use('pin', V3(0, y1 + 1.0, 5.2), { time: 2.5, text: H => H.F.pin ? null : "Read the vault PIN on the manager's screen", act: H => H.setFlag('pin') });
    W.flagFx.pin = (v) => { if (v) { scr.material.color.set(new THREE.Color('#7dff9a').multiplyScalar(0.8)); UI.toast('Vault PIN: 0 - 8 - 2 - 5', 'gold', 3500); } };
    K.bookshelf(3.9, y1, 2.2, true);
    painting(-4.33, y1, 7.2, V3(1, 0, 0));
    desk(9.0, y1, 7.4, 0); desk(11.0, y1, 7.4, 0);
    use('cams', V3(10.0, y1 + 1.0, 6.9), { time: 5, text: H => H.F.cams ? null : 'Loop the security cameras', act: H => H.setFlag('cams') });
    for (let i = 0; i < 3; i++) emissiveBox(W, 0.6, 0.38, 0.04, 8.2 + i * 0.75, y1 + 1.9, 8.83, '#4aa3ff', 0.6);
  },
  estate(K) {
    const { W, C, Y, box, deco, desk, plant, shelf, counter, couch, table, rug, crateAt, addLoot, glassCase, painting, cam, use, flagProp, fixSpot, zone, casesWithKey, chandelier, statue, M, S, glassM } = K;
    const y1 = Y(1), yb = Y(-1), FH = K.FH;
    /* party floor */
    chandelier(0, FH - 0.22, 4.5); chandelier(0, FH - 0.22, 13.5);
    table(-9.5, 0, 3.2); table(-9.5, 0, 6.6); table(9.5, 0, 2.6); table(-2.4, 0, 11.4); table(2.4, 0, 15.6);
    counter(9.6, 0, 6.9, 6, 0.7); for (let i = 0; i < 6; i++) deco(0.07, 0.3, 0.07, 7.2 + i * 0.9, 1.05, 6.9, MAT.std(pick(['#6b8f5b', '#b3201b', '#e8c070', '#2f5a8a'], K.rr), 0.2, 0.2));
    fixSpot(0, 9.6, 7.9, Math.PI);
    zone(0, 6.4, 13.36, 7.25, 8.86, 'BEHIND THE BAR');
    couch(-12.8, 0, 5.0, -1, '#3b2a6a');
    rug(0, 0, 13.5, 6, 6, '#3b1f4a');
    plant(-4.0, 0, 0.7); plant(4.0, 0, 0.7);
    /* gallery */
    painting(13.33, 0, 11.5, V3(-1, 0, 0)); painting(13.33, 0, 15.5, V3(-1, 0, 0)); painting(9.0, 0, 17.83, V3(0, 0, -1));
    statue(7.6, 0, 11.8); statue(10.8, 0, 14.2);
    cam(13.2, 3.0, 9.45, -Math.PI / 4);
    /* kitchen */
    counter(-12.9, 0, 13.5, 0.9, 6.0); counter(-9.0, 0, 12.4, 2.8, 1.0);
    deco(0.8, 0.06, 0.6, -12.9, 1.02, 15.4, M.black);
    box(0.9, 2.0, 0.8, -6.0, 0, 17.4, M.steel);
    /* utility: the laser fuse box */
    box(0.5, 0.8, 0.25, -13.2, 1.0, 22.5, MAT.std('#6a6f55', 0.6, 0.4));
    const fuseL = emissiveBox(W, 0.06, 0.06, 0.03, -13.06, 1.6, 22.4, '#ff3b30', 1.5);
    use('lasers', V3(-12.8, 1.4, 22.5), { time: 3, text: H => H.F.lasers ? null : 'Cut the power to the laser grid', act: H => H.setFlag('lasers') });
    W.flagFx.lasers = (v) => { if (v) { fuseL.material.color.set('#444'); UI.banner('LASERS OFF', 'The vault grid is down'); } };
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.8, 16), MAT.std('#b8bcc2', 0.4, 0.7)); boiler.position.set(-6.0, 0.9, 25.8); boiler.castShadow = true; S.add(boiler); K.W.boxes.push(new THREE.Box3(V3(-6.45, 0, 25.35), V3(-5.55, 1.8, 26.25)));
    shelf(-13.0, 0, 25.5, true);
    /* stair hall */
    statue(-3.6, 0, 19.3); statue(3.6, 0, 19.3);
    /* study + trapdoor */
    desk(9.8, 0, 21.0, 0, false); deco(0.3, 0.4, 0.3, 10.4, 0.8, 20.9, MAT.std('#d4a63a', 0.4, 0.6));
    K.bookshelf(13.1, 0, 21.0, true);
    couch(6.4, 0, 19.6, 0, '#4a2a1a');
    const st = W.stairs.find(s => s.trap);
    const th = new THREE.Group(); th.position.set(st.x0, 0, st.z0); S.add(th);
    const tm = mesh(new THREE.BoxGeometry(st.x1 - st.x0, 0.22, st.z1 - st.z0), worldMat('wood', { color: '#a88a68', rough: 0.7 }), th, (st.x1 - st.x0) / 2, -0.11, (st.z1 - st.z0) / 2);
    tm.receiveShadow = true;
    const tcol = addCollider(W, (st.x0 + st.x1) / 2, -0.22, (st.z0 + st.z1) / 2, st.x1 - st.x0, 0.22, st.z1 - st.z0);
    W.doors.trap = { id: 'trap', lock: 'trap', hinge: th, col: tcol, open: false, rot: 'x', openRot: -1.9 };
    W.flagFx.trap = (v) => { if (v) { K.openDoor('trap'); UI.banner('SOMETHING OPENED', 'A trapdoor in the study, downstairs'); Sfx.boom(V3(9, 0, 26)); } };
    /* upstairs: bedroom, closet, office, library */
    box(2.2, 0.6, 2.0, -11.6, y1, 12.4, MAT.std('#e8e2d6', 0.9)); box(2.2, 1.1, 0.2, -11.6, y1, 11.3, M.darkWood);
    const bedCases = [glassCase(-6.0, y1, 17.4, false, 'jewelry', 0.8), glassCase(-12.9, y1, 16.3, true, 'jewelry', 0.8)];
    rug(-9, y1, 14.5, 3, 2.4, '#5a2a3a');
    shelf(-13.0, y1, 22.5, true); shelf(-9.0, y1, 26.6, false);
    crateAt(-6.2, y1, 21.0, 0.8); addLoot('cash', V3(-6.2, y1 + 0.82, 21.0));
    bedCases.push(glassCase(-6.2, y1, 25.2, true, 'jewelry', 0.8));
    K.casesLift(bedCases);
    desk(9.0, y1, 14.0, 0, true); addLoot('cash', V3(8.4, y1 + 0.8, 13.9));
    painting(13.33, y1, 11.5, V3(-1, 0, 0));
    deco(1.2, 1.8, 0.03, 9.0, y1 + 0.9, 17.84, MAT.std('#b3201b', 0.9));
    cam(13.2, y1 + 2.9, 17.6, -2.36);
    plant(-4.0, y1, 9.7); box(1.8, 0.45, 0.5, 0, y1, 9.6, M.darkWood);
    // library: four shelves, one hides the red book
    const shelves = [[13.1, 20.4, true], [13.1, 23.9, true], [7.3, 26.55, false], [10.6, 26.55, false]];
    const right = (W.seedHint = (K.rr() * 4) | 0);
    shelves.forEach(([x, z, rot], i) => {
      K.bookshelf(x, y1, z, rot);
      const fp = V3(x + (rot ? -0.5 : 0), y1 + 1.3, z + (rot ? 0 : -0.5));
      use('shelf' + i, fp, { time: 1.6, r: 2.3, text: H => H.F['s' + i] ? null : 'Search the bookshelf', act: (H, peer) => { H.setFlag('s' + i); if (i !== right) H.toastFor(peer, 'Nothing here but dusty books.'); } });
      if (i === right) {
        const book = new THREE.Mesh(new THREE.BoxGeometry(rot ? 0.2 : 0.06, 0.3, rot ? 0.06 : 0.2), MAT.std('#d0151c', 0.5)); book.position.copy(fp).add(V3(rot ? 0.12 : 0, 0.1, rot ? 0 : 0.12)); book.visible = false; S.add(book);
        W.flagFx['s' + i] = (v) => { book.visible = !!v; if (v) UI.toast('A red book sticks out from the rest...', 'gold', 2600); };
        use('book', fp.clone().add(V3(0, 0.05, 0)), { time: 1.0, r: 2.3, text: H => H.F['s' + i] && !H.F.trap ? 'Pull the red book' : null, act: H => H.setFlag('trap') });
        W.flagFx.trap = ((prev) => (v, H) => { prev && prev(v, H); if (v) book.rotation.set(rot ? 0 : -0.5, 0, rot ? 0.5 : 0); })(W.flagFx.trap);
      }
    });
    couch(7.0, y1, 21.5, 1, '#5a3a1a');
    /* the secret basement: lasers + the Lava Rock */
    point(W, '#ff9a4a', 0.9, V3(9, yb + 2.4, 21), 9, 1.6);
    box(1.1, 1.0, 1.1, -2.2, yb, 22.5, M.marble);
    const lg = addGlassBox(W, 1.0, 0.9, 1.0, -2.2, yb + 1.0, 22.5, glassM);
    addLoot('lava', V3(-2.2, yb + 1.0, 22.5), { needGlass: lg.i });
    use('lavacase', V3(-2.2, yb + 1.4, 22.5), { time: 2.5, text: H => lg.alive ? 'Lift the glass case' : null, act: H => H.setFlag('lavacase') });
    W.flagFx.lavacase = () => { lg.alive = false; lg.mesh.visible = false; };
    spot(W, '#ffb070', 2.4, V3(-2.2, yb + 3.4, 22.5), V3(-2.2, yb + 1, 22.5), { angle: 0.45, pen: 0.6, dist: 6 });
    const beams = [];
    const lm = new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false, transparent: true, opacity: 0.85 });
    for (const [x, ys] of [[3.0, [0.3, 0.95, 1.6]], [1.8, [0.62, 1.28]], [0.6, [0.3, 0.95, 1.6]]]) for (const yy of ys) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 8.7, 6), lm); m.rotation.x = Math.PI / 2; m.position.set(x, yb + yy, 22.5); S.add(m);
      beams.push({ x, y: yb + yy, z0: 18.14, z1: 26.86, mesh: m });
      for (const zz of [18.2, 26.8]) deco(0.12, 0.12, 0.12, x, yb + yy - 0.06, zz, M.black);
    }
    W.lasers = { beams };
    W.flagFx.lasers = ((prev) => (v, H) => { prev && prev(v, H); for (const b of beams) b.mesh.visible = !v; })(W.flagFx.lasers);
    for (const z of [19, 26]) { const tl = emissiveBox(W, 0.1, 0.3, 0.1, 13.2, yb + 2.0, z, '#ff9a4a', 1.8); }
  }
};

/* objective line for each heist (the loot/escape part is added by Heist) */
const HEIST_OBJ = {
  pawn(H) {
    const F = H.F, out = [];
    if (!H.loudNow()) {
      if (!F.key) out.push("Find the display case key in the owner's office upstairs");
      else if (H.lootLeft('jewelry')) out.push('Unlock the display cases and bag the jewelry');
      if (!F.combo) out.push('Read the safe combination in the back room');
      else if (!F.safe) out.push("Open the safe in the owner's office");
    } else {
      if (H.lootLeft('jewelry')) out.push('Smash the display cases');
      if (!F.safe) out.push(F.combo ? 'Open the safe upstairs' : H.drillText('safe') || 'Drill the safe upstairs');
    }
    return out.slice(0, 2).join(' · ');
  },
  bank(H) {
    const F = H.F, out = [];
    if (!F.d_vault) {
      if (H.loudNow() && !F.pin) out.push(H.drillText('vault') || 'Drill the vault in the basement');
      else {
        if (!F.card && !F.d_card) out.push('Find a keycard in the staff break room');
        else if (!F.d_card) out.push('Open the stairwell door behind the teller office');
        if (!F.pin) out.push("Read the vault PIN on the manager's computer upstairs");
        else out.push('Go down to the vault and enter the PIN');
      }
    } else if (H.lootLeft('gold') || H.lootLeft('cash')) out.push('Bag the gold and cash in the vault');
    return out.slice(0, 2).join(' · ');
  },
  estate(H) {
    const F = H.F, out = [];
    const rock = H.loot.find(l => l.type === 'lava');
    if (rock && rock.state !== 2) {
      if (!F.lasers && !H.loudNow()) out.push('Cut the laser power at the fuse box in the utility room');
      if (!F.trap) out.push('Find the secret book in the upstairs library');
      else if (rock.state === 0) out.push('Take the trapdoor in the study down to the Lava Rock');
      else out.push('Get the Lava Rock to the van out back');
    } else out.push('Grab paintings and jewelry if you have time');
    return out.slice(0, 2).join(' · ');
  }
};
