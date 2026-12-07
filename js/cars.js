'use strict';
/* =========================================================
   cars.js — vehicles for open-world Oahu.
   Real bodies (extruded side profiles with wheel arches,
   a glass cabin with pillars, roof, bumpers, grille, lamps,
   mirrors, plates, spoked rims), a tyre-grip driving model
   with weight transfer, drifts, flips and airtime, impulse
   crashes, dents that stay, smoke and fire as the car dies,
   AI traffic and police units.
   Car space: +z is the nose, +x is the driver's (left) side.
   ========================================================= */
const CAR_TYPES = {
  compact: { name: 'Compact', body: 'sedan', len: 4.3, w: 1.8, h: 1.45, wr: 0.33, maxSp: 30, acc: 10, brake: 20, steer: 0.6, mu: 1.38, cs: 17, hp: 900, mass: 1, cam: 6.4, colors: ['#b8302a', '#2a5fa8', '#e8e6df', '#3d4a3a', '#c9a227', '#6b6f76', '#1f2228', '#8a2f4a', '#5e8fa8'] },
  suv: { name: 'Luxury SUV', body: 'suv', len: 4.95, w: 2.0, h: 1.85, wr: 0.4, maxSp: 31, acc: 10, brake: 19, steer: 0.55, mu: 1.3, cs: 16, hp: 1400, mass: 1.5, cam: 7.2, colors: ['#0c0d10', '#e8e8e8', '#2b2f36', '#5b5f66', '#3b2a22'] },
  truck: { name: 'Delivery truck', body: 'truck', len: 6.9, w: 2.4, h: 3.15, wr: 0.48, maxSp: 22, acc: 6.5, brake: 13, steer: 0.5, mu: 1.15, cs: 14, hp: 2000, mass: 3, cam: 10, colors: ['#f2f0ea', '#e8b923', '#c0392b', '#2f6db5'] },
  cruiser: { name: 'HPD cruiser', body: 'sedan', len: 4.95, w: 1.95, h: 1.5, wr: 0.35, maxSp: 36, acc: 13, brake: 22, steer: 0.58, mu: 1.45, cs: 18, hp: 1500, mass: 1.4, cam: 6.9, colors: ['#f4f4f2'], police: 'hpd' },
  moto: { name: 'Motorcycle', body: 'moto', len: 2.1, w: 0.8, h: 1.15, wr: 0.32, maxSp: 40, acc: 15, brake: 20, steer: 0.5, mu: 1.5, cs: 18, hp: 450, mass: 0.4, cam: 4.8, bike: true, colors: ['#c0392b', '#141414', '#2e86de', '#e8b923'] },
  van: { name: 'Unmarked van', body: 'van', len: 5.2, w: 2.0, h: 2.15, wr: 0.38, maxSp: 28, acc: 9, brake: 16, steer: 0.54, mu: 1.22, cs: 15, hp: 1700, mass: 2, cam: 7.8, colors: ['#1d2026'], police: 'dea' },
  swat: { name: 'SWAT truck', body: 'swat', len: 6.3, w: 2.5, h: 2.85, wr: 0.5, maxSp: 26, acc: 7.5, brake: 15, steer: 0.5, mu: 1.2, cs: 15, hp: 5200, mass: 4, cam: 9.4, colors: ['#16181c'], police: 'swat' }
};
const CC = { DARK: '#18191c', RUB: '#0f0f10', CHROME: '#c9cdd1', GRILLE: '#0b0c0e', INT: '#1b1c1f', UNDER: '#0c0c0d', HEAD: '#fff4d6', TAIL: '#e0281a', AMBER: '#ffa21a', REV: '#f2f2f2', TINT: '#2a2f36' };

/* ---------------- shared materials, textures and templates (cached between visits) ---------------- */
const CarKit = {
  m: {}, g: {}, tpl: {},
  mat(k, fn) { const c = this.m[k]; return c || (this.m[k] = fn()); },
  geo(k, fn) { const c = this.g[k]; return c || (this.g[k] = fn()); },
  label(k, text, o) { const key = 'ow_car_' + k; return Tex._c[key] || (Tex._c[key] = Tex.label(text, o)); },
  paintM() { return this.mat('paint', () => { const m = MAT.std('#ffffff', 0.26, 0.42, { vertexColors: true }); m.userData.dt = 0.32; return m; }); },
  trimM() { return this.mat('trim', () => { const m = MAT.std('#ffffff', 0.62, 0.3, { vertexColors: true }); m.userData.dt = 0.8; return m; }); },
  glassM() { return this.mat('glass', () => { const m = MAT.std('#0d141b', 0.04, 0.9, { transparent: true, opacity: 0.88 }); m.userData.dt = 0.12; return m; }); },
  glassBrokenM() {
    return this.mat('glassB', () => {
      const t = Tex._c.ow_crack || (Tex._c.ow_crack = Tex.make(256, 256, (g, w, h) => {
        g.fillStyle = '#0d141b'; g.fillRect(0, 0, w, h); const rr = mulberry32(77);
        g.strokeStyle = 'rgba(220,235,245,.85)'; g.lineCap = 'round';
        for (let c = 0; c < 4; c++) {
          const cx = rr() * w, cy = rr() * h;
          for (let k = 0; k < 11; k++) { const a = rr() * TAU; let x = cx, y = cy; g.lineWidth = 1 + rr() * 1.2; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += Math.cos(a + (rr() - 0.5) * 0.6) * 18; y += Math.sin(a + (rr() - 0.5) * 0.6) * 18; g.lineTo(x, y); } g.stroke(); }
          for (let ring = 1; ring < 4; ring++) { g.lineWidth = 0.8; g.beginPath(); for (let k = 0; k <= 12; k++) { const a = k / 12 * TAU, r = ring * 16 + rr() * 6; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); }
        }
      }));
      const m = MAT.std('#ffffff', 0.3, 0.5, { map: t, transparent: true, opacity: 0.93 }); m.userData.dt = 0.1; return m;
    });
  },
  lampM() { return this.mat('lamp', () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.toneMapped = false; return m; }); },
  wheelM() { return this.mat('wheel', () => { const m = MAT.std('#ffffff', 0.55, 0.45, { vertexColors: true }); m.userData.dt = 0.6; return m; }); },
  burntM() { return this.mat('burnt', () => { const m = MAT.std('#1a1714', 0.97, 0.12); m.userData.dt = 1.4; return m; }); },
  burntWheelM() { return this.mat('burntW', () => MAT.std('#0b0b0b', 0.9, 0.3)); },
  plateM() {
    return this.mat('plate', () => {
      const t = Tex._c.ow_plate || (Tex._c.ow_plate = Tex.make(256, 128, (g, w, h) => {
        g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, w, h);
        const cols = ['#e8413a', '#f29b30', '#f2d230', '#5ab45a', '#3a7fd0', '#7a4fc0'];
        cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h * 1.35, 150 - i * 6, Math.PI * 1.18, Math.PI * 1.82); g.stroke(); });
        g.fillStyle = '#1d2a6a'; g.font = "900 22px 'Nunito', sans-serif"; g.textAlign = 'center'; g.fillText('HAWAII', w / 2, 28);
        g.fillStyle = '#111'; g.font = "900 62px 'Nunito', sans-serif"; g.fillText('KLH 808', w / 2, 98);
        g.fillStyle = '#1d2a6a'; g.font = "800 14px 'Nunito', sans-serif"; g.fillText('ALOHA STATE', w / 2, 120);
        g.strokeStyle = '#333'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
      }, { repeat: false }));
      const m = MAT.std('#ffffff', 0.5, 0.2, { map: t }); m.userData.dt = 0.5; return m;
    });
  }
};

/* ---------------- geometry helpers ---------------- */
function carShape(cmds) {
  const s = new THREE.Shape();
  for (const c of cmds) {
    if (c[0] === 'm') s.moveTo(c[1], c[2]);
    else if (c[0] === 'l') s.lineTo(c[1], c[2]);
    else if (c[0] === 'q') s.quadraticCurveTo(c[1], c[2], c[3], c[4]);
    else if (c[0] === 'arch') { const [, zc, r, yc, yb] = c; s.lineTo(zc - r, yb); s.lineTo(zc - r, yc); s.absarc(zc, yc, r, Math.PI, 0, true); s.lineTo(zc + r, yb); }
  }
  return s;
}
/* a side profile (z forward, y up) extruded across the car's width, edges rounded */
function carExtrude(cmds, width, o = {}) {
  const bt = o.bt != null ? o.bt : 0.07, bs = o.bs != null ? o.bs : 0.05;
  const g = new THREE.ExtrudeGeometry(carShape(cmds), { depth: Math.max(0.02, width - 2 * bt), bevelEnabled: bt > 0, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: o.seg || 3, curveSegments: o.curve || 10 });
  g.rotateY(-Math.PI / 2); g.translate(width / 2 - bt, 0, 0);
  smoothNormals(g, o.crease || 38);
  return g;
}
/* weld normals across shared corners within a crease angle (extrusions come out flat-shaded) */
function smoothNormals(g, deg = 38) {
  const p = g.attributes.position, cnt = p.count, a = p.array, ct = Math.cos(deg * Math.PI / 180);
  const fn = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i += 3) {
    const ax = a[i * 3], ay = a[i * 3 + 1], az = a[i * 3 + 2];
    const ux = a[i * 3 + 3] - ax, uy = a[i * 3 + 4] - ay, uz = a[i * 3 + 5] - az, vx = a[i * 3 + 6] - ax, vy = a[i * 3 + 7] - ay, vz = a[i * 3 + 8] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 3; k++) { fn[(i + k) * 3] = nx; fn[(i + k) * 3 + 1] = ny; fn[(i + k) * 3 + 2] = nz; }
  }
  const map = new Map();
  for (let i = 0; i < cnt; i++) { const k = Math.round(a[i * 3] * 500) + ',' + Math.round(a[i * 3 + 1] * 500) + ',' + Math.round(a[i * 3 + 2] * 500); let L = map.get(k); if (!L) map.set(k, L = []); L.push(i); }
  const nor = new Float32Array(cnt * 3);
  for (const L of map.values()) for (const i of L) {
    let sx = 0, sy = 0, sz = 0;
    for (const j of L) { const d = fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2]; if (d >= ct) { sx += fn[j * 3]; sy += fn[j * 3 + 1]; sz += fn[j * 3 + 2]; } }
    const l = Math.hypot(sx, sy, sz) || 1; nor[i * 3] = sx / l; nor[i * 3 + 1] = sy / l; nor[i * 3 + 2] = sz / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
const cbox = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const crbox = (w, h, d, r, x, y, z, rx = 0) => { const g = roundedBox(w, h, d, r); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
const ccyl = (r1, r2, h, seg, x, y, z, axis = 'y') => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
/* a beam between two points in the z-y plane at a given x (pillars, struts) */
const cbeam = (x, z1, y1, z2, y2, t, wid) => { const L = Math.hypot(z2 - z1, y2 - y1), g = new THREE.BoxGeometry(t, L, wid); g.rotateX(Math.atan2(z2 - z1, y2 - y1)); g.translate(x, (y1 + y2) / 2, (z1 + z2) / 2); return g; };
/* a flat convex polygon (window glass, panels), wound so its face points along `out` */
function cpoly(pts, out) {
  const p0 = pts[0], tri = [];
  for (let i = 1; i + 1 < pts.length; i++) tri.push(p0, pts[i], pts[i + 1]);
  const ux = pts[1][0] - p0[0], uy = pts[1][1] - p0[1], uz = pts[1][2] - p0[2], vx = pts[2][0] - p0[0], vy = pts[2][1] - p0[1], vz = pts[2][2] - p0[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
  const pos = [], nor = [];
  for (let i = 0; i < tri.length; i += 3) { const order = flip ? [0, 2, 1] : [0, 1, 2]; for (const k of order) { pos.push(...tri[i + k]); nor.push(nx, ny, nz); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
/* merge parts into one non-indexed geometry with vertex colours; remembers which vertices are paint and where named parts live */
const _ccol = new THREE.Color();
function mergeColored(items) {
  let n = 0;
  const gs = items.map(it => { let g = it.g.index ? it.g.toNonIndexed() : it.g; if (!g.attributes.normal) g.computeVertexNormals(); n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), paint = new Uint8Array(n), ranges = {};
  let o = 0;
  gs.forEach((g, k) => {
    const it = items[k], cnt = g.attributes.position.count, pa = g.attributes.position.array, na = g.attributes.normal.array;
    pos.set(pa.subarray(0, cnt * 3), o * 3); nor.set(na.subarray(0, cnt * 3), o * 3);
    _ccol.set(it.c);
    for (let i = 0; i < cnt; i++) {
      let c = _ccol, isP = it.paint;
      if (it.vfn) { const r = it.vfn(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2], na[i * 3], na[i * 3 + 1], na[i * 3 + 2]); if (r) { c = r; isP = false; } }
      col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; paint[o + i] = isP ? 1 : 0;
    }
    if (it.name) ranges[it.name] = [o, cnt];
    o += cnt; if (g !== it.g) it.g.dispose(); g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere(); out.userData = { paint, ranges };
  return out;
}
/* tyre (lathe profile) + dark rim well + five spokes + hub, one geometry per size */
function wheelGeo(wr, tw) {
  return CarKit.geo('wh' + wr + '|' + tw, () => {
    const items = [];
    const pts = [[0.64, -0.5], [0.9, -0.5], [0.985, -0.36], [1, -0.14], [1, 0.14], [0.985, 0.36], [0.9, 0.5], [0.64, 0.5]].map(([r, y]) => new THREE.Vector2(r * wr, y * tw));
    const tire = new THREE.LatheGeometry(pts, 22); tire.rotateZ(Math.PI / 2); items.push({ g: tire, c: '#151515' });
    for (const s of [-1, 1]) {
      const well = new THREE.CircleGeometry(wr * 0.64, 20); well.rotateY(s * Math.PI / 2); well.translate(s * tw * 0.3, 0, 0); items.push({ g: well, c: '#24262a' });
      const lip = new THREE.TorusGeometry(wr * 0.62, wr * 0.035, 5, 22); lip.rotateY(Math.PI / 2); lip.translate(s * tw * 0.46, 0, 0); items.push({ g: lip, c: '#c4c8cc' });
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, g = new THREE.BoxGeometry(tw * 0.1, wr * 0.52, wr * 0.11); g.translate(0, wr * 0.32, 0); g.rotateX(a); g.translate(s * tw * 0.4, 0, 0); items.push({ g, c: '#b5b9bd' }); }
      const hub = new THREE.CylinderGeometry(wr * 0.13, wr * 0.15, tw * 0.12, 10); hub.rotateZ(Math.PI / 2); hub.translate(s * tw * 0.44, 0, 0); items.push({ g: hub, c: '#8d9196' });
    }
    return mergeColored(items);
  });
}

/* ---------------- the models ---------------- */
function carTemplate(type) {
  if (CarKit.tpl[type]) return CarKit.tpl[type];
  const T = CAR_TYPES[type], L = T.len, Wd = T.w, H = T.h, wr = T.wr;
  const paint = [], trim = [], glass = [], lamps = [], plates = [], labels = [];
  const P = (g, o = {}) => paint.push(Object.assign({ g, c: '#ffffff', paint: true }, o));
  const Pc = (g, c, o = {}) => paint.push(Object.assign({ g, c, paint: false }, o));
  const Tr = (g, c = CC.DARK, o = {}) => trim.push(Object.assign({ g, c }, o));
  const Gl = g => glass.push({ g, c: '#ffffff' });
  const Lp = (g, c) => lamps.push({ g, c });
  const out = { wheels: [], seat: V3(), bar: null, parts: {}, engine: V3(0, H * 0.6, L * 0.32), tw: T.bike ? 0.13 : Math.min(0.3, wr * 0.75) };
  const dark = new THREE.Color(CC.UNDER), archC = new THREE.Color('#121214');
  const shellFn = (zs, ra, yb) => (x, y, z, nx, ny, nz) => {
    if (ny < -0.6 && y < yb + 0.12) return dark;
    for (const zc of zs) { const dz = z - zc, dy = y - wr, d = Math.hypot(dz, dy); if (d < ra + 0.03 && y > yb - 0.02 && Math.abs(nx) < 0.6 && dz * nz + dy * ny < -0.15 * d) return archC; }
    return null;
  };
  const plate = (y, z, s) => { const g = new THREE.PlaneGeometry(0.46, 0.23); if (s < 0) g.rotateY(Math.PI); g.translate(0, y, z); plates.push({ g, c: '#ffffff' }); };
  const wheelsAt = (zf, zr, inset) => { const x = Wd / 2 - out.tw / 2 - inset; out.wheels.push({ x, z: zf, front: true }, { x: -x, z: zf, front: true }, { x, z: zr, front: false }, { x: -x, z: zr, front: false }); };

  if (T.body === 'sedan' || T.body === 'suv') {
    const suv = T.body === 'suv', cop = type === 'cruiser';
    const yb = wr * 0.62, ra = wr + 0.07;
    const zf = L / 2 - (suv ? 0.98 : 0.86 + (L - 4.3) * 0.22), zr = -L / 2 + (suv ? 1.0 : 0.9 + (L - 4.3) * 0.18);
    const belt = suv ? H * 0.6 : H * 0.62, hoodF = belt - (suv ? 0.1 : 0.13);
    const zA = zf - (suv ? 0.42 : 0.35), zRf = zA - (suv ? 0.62 : 0.68);
    const zC = suv ? -L / 2 + 0.14 : -L / 2 + 0.85, zRr = suv ? -L / 2 + 0.3 : zC + 0.5;
    const gw = Wd * (suv ? 0.88 : 0.84);
    // lower shell
    const shell = [['m', -L / 2 + 0.16, yb], ['arch', zr, ra, wr, yb], ['arch', zf, ra, wr, yb], ['l', L / 2 - 0.22, yb], ['q', L / 2, yb, L / 2, yb + 0.22],
      ['l', L / 2 + 0.02, hoodF - 0.15], ['q', L / 2 + 0.01, hoodF, L / 2 - 0.25, hoodF + 0.01], ['q', (L / 2 - 0.25 + zA) / 2, belt + 0.03, zA, belt]];
    if (suv) shell.push(['l', zC + 0.02, belt], ['l', -L / 2 + 0.03, belt - 0.04], ['l', -L / 2, yb + 0.25], ['q', -L / 2, yb, -L / 2 + 0.16, yb]);
    else shell.push(['l', zC, belt], ['q', -L / 2 + 0.45, belt + 0.03, -L / 2 + 0.12, belt - 0.05], ['q', -L / 2, belt - 0.09, -L / 2, belt - 0.24], ['l', -L / 2 - 0.01, yb + 0.22], ['q', -L / 2, yb, -L / 2 + 0.16, yb]);
    P(carExtrude(shell, Wd, { bt: 0.09, bs: 0.06, curve: 10 }), { vfn: shellFn([zf, zr], ra, yb) });
    // glass cabin, roof skin and pillars
    const gh = [['m', zA, belt - 0.04], ['q', zA - (zA - zRf) * 0.35, belt + (H - belt) * 0.6, zRf, H - 0.03], ['q', (zRf + zRr) / 2, H + 0.02, zRr, H - 0.03]];
    if (suv) gh.push(['q', zC + 0.03, (belt + H) / 2, zC, belt - 0.04]); else gh.push(['q', zC + 0.22, belt + (H - belt) * 0.45, zC, belt - 0.04]);
    gh.push(['l', zA, belt - 0.04]);
    Gl(carExtrude(gh, gw, { bt: 0.05, bs: 0.025, curve: 8, crease: 50 }));
    P(carExtrude([['m', zRf + 0.03, H - 0.075], ['q', (zRf + zRr) / 2, H - 0.035, zRr - 0.01, H - 0.075], ['l', zRr - 0.03, H + 0.004], ['q', (zRf + zRr) / 2, H + 0.05, zRf + 0.05, H + 0.004]], gw + 0.06, { bt: 0.03, bs: 0.015, curve: 8 }));
    const px = gw / 2 + 0.01;
    for (const s of [-1, 1]) {
      P(cbeam(s * px, zA + 0.02, belt, zRf + 0.02, H - 0.03, 0.06, 0.085));
      if (suv) P(cbeam(s * px, zC + 0.02, belt, zRr - 0.02, H - 0.03, 0.06, 0.12));
      else {
        // the C-pillar follows the rear-glass curve, tucked just inside it so nothing pokes above the roof
        const q = t => [(1 - t) * (1 - t) * zRr + 2 * t * (1 - t) * (zC + 0.22) + t * t * zC, (1 - t) * (1 - t) * (H - 0.03) + 2 * t * (1 - t) * (belt + (H - belt) * 0.45) + t * t * (belt - 0.04)];
        const cp = [];
        for (let k = 0; k <= 3; k++) { const t = k / 3, a = q(Math.max(0, t - 0.01)), b = q(Math.min(1, t + 0.01)), tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1, p = q(t); cp.push([p[0] - ty / l * 0.105, p[1] + tz / l * 0.105]); }
        for (let k = 0; k < 3; k++) P(cbeam(s * px, cp[k][0], cp[k][1], cp[k + 1][0], cp[k + 1][1], 0.06, 0.21));
      }
      const zB = (zA + zC) / 2 + (suv ? 0.25 : 0.05);
      Tr(cbeam(s * (px + 0.005), zB, belt, zB - 0.06, H - 0.04, 0.05, 0.1), CC.DARK);
      if (suv) Tr(cbeam(s * (px + 0.005), zC + 0.75, belt, zC + 0.72, H - 0.04, 0.05, 0.1), CC.DARK);
      // mirrors, door seams, handles, sill
      P(crbox(0.2, 0.12, 0.16, 0.04, s * (Wd / 2 + 0.07), belt + 0.07, zA - 0.12)); Tr(cbox(0.1, 0.04, 0.06, s * (Wd / 2 - 0.01), belt + 0.03, zA - 0.1));
      for (const z of [zA - 0.04, zB, suv ? zC + 0.75 : zC + 0.06]) Tr(cbox(0.012, belt - yb - 0.16, 0.014, s * (Wd / 2 + 0.002), (belt + yb) / 2 + 0.02, z), '#2a2b2e');
      for (const z of [zB + 0.22, suv ? zC + 0.95 : zC + 0.32]) Tr(crbox(0.03, 0.035, 0.16, 0.012, s * (Wd / 2 + 0.008), belt - 0.11, z), CC.CHROME);
      Tr(cbox(0.04, 0.07, zf - zr - 2 * ra - 0.05, s * (Wd / 2 + 0.01), yb + 0.05, (zf + zr) / 2), CC.DARK);
      // lamps
      Lp(crbox(suv ? 0.42 : 0.36, 0.13, 0.08, 0.035, s * (Wd / 2 - 0.3), hoodF - 0.1, L / 2 - 0.01), CC.HEAD);
      Lp(cbox(0.1, 0.05, 0.06, s * (Wd / 2 - 0.08), hoodF - 0.13, L / 2 - 0.04), CC.AMBER);
      if (suv) Lp(crbox(0.12, 0.34, 0.06, 0.03, s * (Wd / 2 - 0.1), belt - 0.12, -L / 2 + 0.01), CC.TAIL);
      else Lp(crbox(0.38, 0.13, 0.06, 0.03, s * (Wd / 2 - 0.24), belt - 0.17, -L / 2 - 0.005), CC.TAIL);
      Lp(cbox(0.08, 0.05, 0.03, s * (Wd / 2 - 0.5), belt - 0.18, -L / 2 + (suv ? 0.02 : -0.02)), CC.REV);
    }
    // bumpers, grille, exhaust, plates, interior
    Tr(crbox(Wd + 0.02, 0.22, 0.22, 0.07, 0, yb + 0.19, L / 2 - 0.07), CC.DARK, { name: 'bumperF' }); out.parts.bumperF = [Wd, 0.22, 0.22, 0, yb + 0.19, L / 2 - 0.07];
    Tr(crbox(Wd + 0.02, 0.22, 0.22, 0.07, 0, yb + 0.2, -L / 2 + 0.07), CC.DARK, { name: 'bumperR' }); out.parts.bumperR = [Wd, 0.22, 0.22, 0, yb + 0.2, -L / 2 + 0.07];
    Tr(crbox(Wd * (suv ? 0.56 : 0.46), suv ? 0.2 : 0.12, 0.05, 0.02, 0, hoodF - (suv ? 0.13 : 0.12), L / 2 + 0.005), CC.GRILLE);
    if (suv) for (let k = -2; k <= 2; k++) Tr(cbox(Wd * 0.54, 0.018, 0.02, 0, hoodF - 0.13 + k * 0.04, L / 2 + 0.03), CC.CHROME);
    else Tr(cbox(Wd * 0.47, 0.02, 0.02, 0, hoodF - 0.06, L / 2 + 0.02), CC.CHROME);
    Tr(ccyl(0.04, 0.04, 0.16, 8, Wd / 2 - 0.36, yb + 0.06, -L / 2 - 0.02, 'z'), CC.CHROME);
    plate(yb + 0.2, L / 2 + 0.05, 1); plate(belt - 0.3, -L / 2 - 0.02, -1);
    // the cabin: a dark floor at the beltline, dash, steering wheel, seats with headrests
    const sz = (zA + zC) / 2 + 0.25, cz = (zA + zC) / 2, sx = Wd * 0.22;
    Tr(cbox(gw - 0.1, 0.02, Math.abs(zA - zC) - 0.06, 0, belt + 0.005, cz), CC.INT);
    Tr(crbox(gw - 0.1, 0.16, 0.42, 0.05, 0, belt + 0.06, zA - 0.18), '#16171a');
    Tr(new THREE.TorusGeometry(0.16, 0.022, 6, 20).rotateX(-0.45).translate(sx, belt + 0.2, zA - 0.48), '#0e0f11');
    Tr(cbeam(sx, zA - 0.25, belt + 0.1, zA - 0.46, belt + 0.19, 0.04, 0.04), '#0e0f11');
    for (const s of [-1, 1]) {
      Tr(crbox(0.46, 0.5, 0.12, 0.05, s * sx, belt + 0.2, sz - 0.3, -0.16), CC.INT);
      Tr(crbox(0.24, 0.16, 0.1, 0.04, s * sx, belt + 0.53, sz - 0.36), CC.INT);
    }
    Tr(crbox(gw - 0.2, 0.42, 0.12, 0.05, 0, belt + 0.16, sz - 1.15, -0.2), CC.INT);
    // wipers, a chrome strip along the window line, antenna, third brake light, fog lamps
    for (const s of [-1, 1]) Tr(cbox(gw * 0.42, 0.014, 0.024, s * gw * 0.22, belt + 0.035, zA - 0.06, 0, 0, s * 0.12), '#0e0f11');
    for (const s of [-1, 1]) Tr(cbox(0.018, 0.022, Math.abs(zA - zC) - 0.1, s * (gw / 2 + 0.03), belt + 0.012, cz), CC.CHROME);
    Tr(ccyl(0.005, 0.007, 0.5, 4, -Wd * 0.3, (suv ? H : belt) + 0.25, suv ? zRr + 0.15 : -L / 2 + 0.4), '#111214');
    Lp(cbox(0.34, 0.035, 0.03, 0, H - 0.07, zRr - 0.07), CC.TAIL);
    for (const s of [-1, 1]) Lp(crbox(0.13, 0.055, 0.03, 0.015, s * (Wd / 2 - 0.27), yb + 0.13, L / 2 + 0.035), '#fff1c4');
    if (suv) for (const s of [-1, 1]) Tr(cbox(0.05, 0.05, Math.abs(zRf - zRr) - 0.2, s * (gw / 2 - 0.12), H + 0.05, (zRf + zRr) / 2), '#2b2c30');
    if (cop) {
      for (const s of [-1, 1]) { Pc(cbox(0.012, 0.13, L * 0.78, s * (Wd / 2 + 0.006), belt - 0.22, -0.05), '#1f3f86'); Pc(cbox(0.012, 0.035, L * 0.78, s * (Wd / 2 + 0.006), belt - 0.13, -0.05), '#c9a227'); }
      for (const s of [-1, 1]) { Tr(cbox(0.06, 0.42, 0.06, s * 0.42, yb + 0.36, L / 2 + 0.2)); }
      Tr(cbox(1.0, 0.07, 0.07, 0, yb + 0.46, L / 2 + 0.2)); Tr(cbox(1.0, 0.07, 0.07, 0, yb + 0.22, L / 2 + 0.2));
      Tr(ccyl(0.07, 0.06, 0.12, 10, gw / 2 + 0.1, belt + 0.12, zA - 0.05, 'z'), CC.CHROME);
      labels.push({ k: 'police', text: 'POLICE', o: { size: 64, color: '#1f3f86', font: "'Dela Gothic One', sans-serif", pad: 6 }, w: 1.2, y: belt - 0.38, z: -0.25, side: Wd / 2 + 0.012 });
      out.bar = { w: gw * 0.78, y: H + 0.02, z: (zRf + zRr) / 2 };
    }
    wheelsAt(zf, zr, 0.04);
    out.seat.set(Wd * 0.22, belt - 0.05, (zA + zC) / 2 + 0.25);
    out.engine.set(0, hoodF, (zf + zA) / 2 + 0.2);
    out.zf = zf; out.zr = zr;
  } else if (T.body === 'van' || T.body === 'swat') {
    const swat = T.body === 'swat';
    const yb = swat ? 0.48 : wr * 0.62, ra = wr + 0.08;
    const zf = L / 2 - (swat ? 1.15 : 0.95), zr = -L / 2 + (swat ? 1.15 : 1.05);
    const nose = swat ? 1.3 : 0.98, zA = swat ? L / 2 - 1.5 : L / 2 - 0.78, yA = swat ? 1.68 : 1.18, zRf = swat ? L / 2 - 1.8 : L / 2 - 1.45;
    const shell = swat
      ? [['m', -L / 2 + 0.1, yb], ['arch', zr, ra, wr, yb], ['arch', zf, ra, wr, yb], ['l', L / 2 - 0.1, yb], ['l', L / 2, yb + 0.18], ['l', L / 2 + 0.02, nose], ['l', L / 2 - 0.28, nose + 0.22], ['l', zA, yA], ['l', zRf, H - 0.02], ['l', -L / 2 + 0.12, H - 0.02], ['l', -L / 2, H - 0.14], ['l', -L / 2, yb + 0.1], ['l', -L / 2 + 0.1, yb]]
      : [['m', -L / 2 + 0.14, yb], ['arch', zr, ra, wr, yb], ['arch', zf, ra, wr, yb], ['l', L / 2 - 0.16, yb], ['q', L / 2, yb, L / 2, yb + 0.2], ['l', L / 2 + 0.01, nose], ['q', L / 2, nose + 0.14, L / 2 - 0.28, nose + 0.17], ['l', zA, yA], ['l', zRf, H - 0.03], ['q', zRf - 0.3, H + 0.02, zRf - 0.6, H], ['l', -L / 2 + 0.14, H], ['q', -L / 2, H, -L / 2, H - 0.16], ['l', -L / 2, yb + 0.2], ['q', -L / 2, yb, -L / 2 + 0.14, yb]];
    P(carExtrude(shell, Wd, { bt: swat ? 0.05 : 0.09, bs: swat ? 0.03 : 0.06, curve: 8, crease: swat ? 25 : 38 }), { vfn: shellFn([zf, zr], ra, yb) });
    // windscreen (follows the slope, inset from the edges) and door windows
    const hx = Wd / 2 - 0.16, e = 0.012;
    const sdz = zRf - zA, sdy = H - 0.03 - yA, n = V3(0, -sdz, sdy).normalize(); // outward normal of the slope
    const wsB = [zA + sdz * 0.06 + n.z * 0.012, yA + sdy * 0.06 + n.y * 0.012], wsT = [zA + sdz * 0.93 + n.z * 0.012, yA + sdy * 0.93 + n.y * 0.012];
    if (swat) { for (const s of [-1, 1]) Gl(cpoly([[s * 0.08, wsB[1], wsB[0] + e], [s * hx, wsB[1], wsB[0] + e], [s * hx, wsT[1], wsT[0] + e], [s * 0.08, wsT[1], wsT[0] + e]], [0, n.y, n.z])); }
    else Gl(cpoly([[-hx, wsB[1], wsB[0] + e], [hx, wsB[1], wsB[0] + e], [hx, wsT[1], wsT[0] + e], [-hx, wsT[1], wsT[0] + e]], [0, n.y, n.z]));
    for (const s of [-1, 1]) {
      const x = s * (Wd / 2 + 0.004);
      if (swat) {
        Gl(cpoly([[x, yA + 0.12, zA - 0.25], [x, yA + 0.12, zRf - 0.55], [x, H - 0.32, zRf - 0.55], [x, H - 0.32, zRf - 0.15]], [s, 0, 0]));
        for (const z of [-0.6, -1.6]) Gl(cpoly([[x, H - 0.75, z + 0.22], [x, H - 0.75, z - 0.22], [x, H - 0.55, z - 0.22], [x, H - 0.55, z + 0.22]], [s, 0, 0]));
        Tr(cbox(0.08, 0.06, 2.4, s * (Wd / 2 + 0.06), yb + 0.12, -0.3), CC.DARK);
      } else {
        Gl(cpoly([[x, yA, zA - 0.12], [x, yA, zRf - 0.85], [x, H - 0.16, zRf - 0.85], [x, H - 0.16, zRf + 0.05]], [s, 0, 0]));
        Gl(cpoly([[x, yA + 0.02, zRf - 1.05], [x, yA + 0.02, -L / 2 + 0.35], [x, H - 0.2, -L / 2 + 0.35], [x, H - 0.2, zRf - 1.05]], [s, 0, 0]));
        Tr(cbox(0.012, H - yb - 0.4, 0.014, x, (H + yb) / 2 - 0.1, zRf - 0.95), '#2a2b2e');
        Tr(cbox(0.012, 0.016, 2.1, x, H - 0.1, -0.5), '#2a2b2e');
      }
      P(crbox(0.22, 0.22, 0.12, 0.04, s * (Wd / 2 + 0.1), yA + 0.12, zA - 0.08)); Tr(cbox(0.14, 0.04, 0.05, s * (Wd / 2 + 0.01), yA + 0.05, zA - 0.06));
      Lp(crbox(0.3, 0.16, 0.08, 0.03, s * (Wd / 2 - 0.28), nose - 0.2, L / 2 - 0.01), CC.HEAD);
      Lp(crbox(0.12, 0.32, 0.06, 0.03, s * (Wd / 2 - 0.1), yb + 0.62, -L / 2 - 0.005), CC.TAIL);
    }
    if (!swat) Gl(cpoly([[-Wd / 2 + 0.2, yA + 0.15, -L / 2 - 0.006], [Wd / 2 - 0.2, yA + 0.15, -L / 2 - 0.006], [Wd / 2 - 0.2, H - 0.25, -L / 2 - 0.006], [-Wd / 2 + 0.2, H - 0.25, -L / 2 - 0.006]], [0, 0, -1]));
    Tr(crbox(Wd + 0.04, 0.26, 0.24, 0.06, 0, yb + 0.15, L / 2 - 0.06), swat ? '#0e0f11' : CC.DARK, { name: 'bumperF' }); out.parts.bumperF = [Wd, 0.26, 0.24, 0, yb + 0.15, L / 2 - 0.06];
    Tr(crbox(Wd + 0.04, 0.24, 0.24, 0.06, 0, yb + 0.15, -L / 2 + 0.06), CC.DARK, { name: 'bumperR' }); out.parts.bumperR = [Wd, 0.24, 0.24, 0, yb + 0.15, -L / 2 + 0.06];
    Tr(crbox(Wd * 0.56, 0.2, 0.05, 0.02, 0, nose - 0.22, L / 2 + 0.01), CC.GRILLE);
    if (swat) {
      for (const s of [-1, 1]) Tr(cbox(0.1, 0.5, 0.1, s * 0.55, yb + 0.35, L / 2 + 0.25));
      Tr(cbox(1.5, 0.12, 0.12, 0, yb + 0.55, L / 2 + 0.25)); Tr(cbox(1.5, 0.12, 0.12, 0, yb + 0.2, L / 2 + 0.25));
      Tr(cbox(0.8, 0.12, 0.8, 0, H + 0.05, -0.8), '#22252a');
      labels.push({ k: 'swat', text: 'SWAT', o: { size: 72, color: '#e8e6df', font: "'Dela Gothic One', sans-serif", pad: 8 }, w: 1.6, y: (H + yb) / 2 - 0.1, z: -0.9, side: Wd / 2 + 0.012 });
      labels.push({ k: 'police2', text: 'HONOLULU POLICE', o: { size: 40, color: '#c9a227', font: "'Dela Gothic One', sans-serif", pad: 6 }, w: 2.2, y: yb + 0.45, z: -0.6, side: Wd / 2 + 0.012 });
    } else Lp(cbox(0.18, 0.06, 0.04, 0, nose - 0.34, L / 2 + 0.03), '#7a1010');
    plate(yb + 0.22, L / 2 + 0.07, 1); plate(yb + 0.42, -L / 2 - 0.02, -1);
    Tr(cbox(Wd - 0.3, 0.5, 1.2, 0, yA - 0.05, zA - 0.7), CC.INT);
    wheelsAt(zf, zr, 0.06);
    out.seat.set(Wd * 0.25, yA - 0.1, zA - 0.75);
    out.engine.set(0, nose, L / 2 - 0.55);
    out.bar = swat ? { w: Wd * 0.62, y: H + 0.02, z: zRf - 0.4 } : { grille: true, y: nose - 0.34, z: L / 2 + 0.03 };
    out.zf = zf; out.zr = zr;
  } else if (T.body === 'truck') {
    const yb = 0.46, ra = wr + 0.08, cabL = 2.05, zc0 = L / 2 - cabL;
    const zf = L / 2 - 1.05, zr = -L / 2 + 1.3, hoodY = 1.45, wsT = H - 0.72;
    P(carExtrude([['m', zc0, yb], ['arch', zf, ra, wr, yb], ['l', L / 2 - 0.12, yb], ['l', L / 2 + 0.02, yb + 0.15], ['l', L / 2 + 0.03, hoodY - 0.15], ['q', L / 2 + 0.02, hoodY, L / 2 - 0.15, hoodY + 0.04], ['l', L / 2 - 0.3, hoodY + 0.08], ['l', L / 2 - 0.55, wsT], ['q', L / 2 - 0.62, wsT + 0.1, L / 2 - 0.8, wsT + 0.1], ['l', zc0, wsT + 0.12], ['l', zc0, yb]], Wd * 0.98, { bt: 0.08, bs: 0.05, curve: 8 }), { vfn: shellFn([zf], ra, yb) });
    const hx = Wd * 0.49 - 0.14, n = V3(0, 0.25, 0.4).normalize();
    Gl(cpoly([[-hx, hoodY + 0.14, L / 2 - 0.3], [hx, hoodY + 0.14, L / 2 - 0.3], [hx, wsT - 0.05, L / 2 - 0.53], [-hx, wsT - 0.05, L / 2 - 0.53]], [0, n.y, n.z]));
    for (const s of [-1, 1]) {
      const x = s * (Wd * 0.49 + 0.004);
      Gl(cpoly([[x, hoodY + 0.12, L / 2 - 0.62], [x, hoodY + 0.12, zc0 + 0.5], [x, wsT - 0.05, zc0 + 0.5], [x, wsT - 0.05, L / 2 - 0.7]], [s, 0, 0]));
      Tr(cbox(0.05, 0.05, 0.5, s * (Wd / 2 + 0.12), wsT - 0.2, L / 2 - 0.7)); Tr(crbox(0.06, 0.42, 0.2, 0.03, s * (Wd / 2 + 0.36), wsT - 0.3, L / 2 - 0.95), CC.DARK);
      Lp(crbox(0.34, 0.18, 0.08, 0.03, s * (Wd / 2 - 0.3), yb + 0.42, L / 2 + 0.01), CC.HEAD);
      Lp(crbox(0.16, 0.26, 0.05, 0.02, s * (Wd / 2 - 0.12), yb + 0.4, -L / 2 - 0.01), CC.TAIL);
      Tr(cbox(0.03, 0.42, 0.34, s * (Wd / 2 - 0.15), yb + 0.05, zr - 0.62), CC.RUB);
      for (let k = 0; k < 6; k++) Tr(cbox(0.02, H - yb - 0.75, 0.06, s * (Wd * 0.51 + 0.012), (H + yb) / 2 + 0.1, -L / 2 + 0.3 + k * ((L - cabL - 0.5) / 5)), '#cfcbc0');
    }
    const boxL = L - cabL - 0.12, bz = -L / 2 + boxL / 2;
    Pc(crbox(Wd * 1.02, H - yb - 0.3, boxL, 0.06, 0, (H + yb + 0.3) / 2, bz), '#f4f2ec');
    Tr(cbox(Wd * 0.9, 0.22, L - 0.3, 0, yb + 0.05, -0.1), CC.DARK);
    Tr(ccyl(0.28, 0.28, 1.1, 14, Wd / 2 - 0.3, yb + 0.05, zc0 - 0.6, 'z'), CC.CHROME);
    Tr(cbox(Wd + 0.08, 0.2, 0.14, 0, yb + 0.12, L / 2 + 0.03), CC.CHROME, { name: 'bumperF' }); out.parts.bumperF = [Wd, 0.2, 0.14, 0, yb + 0.12, L / 2 + 0.03];
    Tr(cbox(Wd, 0.16, 0.14, 0, yb + 0.05, -L / 2 - 0.02), CC.DARK, { name: 'bumperR' }); out.parts.bumperR = [Wd, 0.16, 0.14, 0, yb + 0.05, -L / 2 - 0.02];
    Tr(crbox(Wd * 0.62, 0.42, 0.05, 0.03, 0, hoodY - 0.4, L / 2 + 0.035), CC.GRILLE);
    for (let k = 0; k < 4; k++) Tr(cbox(Wd * 0.6, 0.02, 0.02, 0, hoodY - 0.55 + k * 0.1, L / 2 + 0.06), CC.CHROME);
    for (let k = 0; k < 3; k++) Tr(cbox(0.02, H - yb - 0.4, 0.02, -0.4 + k * 0.4, (H + yb) / 2, -L / 2 - 0.004), '#cfcbc0');
    plate(yb + 0.38, -L / 2 - 0.02, -1);
    labels.push({ k: 'fresh', text: 'KALIHI FRESH', o: { size: 64, color: '#1f6f3a', font: "'Dela Gothic One', sans-serif", pad: 10 }, w: boxL * 0.78, y: (H + yb) / 2 + 0.2, z: bz, side: Wd * 0.51 + 0.014 });
    out.wheels.push({ x: Wd / 2 - 0.22, z: zf, front: true }, { x: -Wd / 2 + 0.22, z: zf, front: true }, { x: Wd / 2 - 0.22, z: zr, front: false }, { x: -Wd / 2 + 0.22, z: zr, front: false });
    out.seat.set(Wd * 0.25, hoodY - 0.05, L / 2 - 1.0);
    out.engine.set(0, hoodY, L / 2 - 0.45);
    out.zf = zf; out.zr = zr;
  } else {
    // motorcycle: a naked sport bike, every part bolted to the next (forks on the axle, clamps on the forks,
    // bars on the clamps, a twin-spar frame from the headstock to the swingarm pivot, the engine hung in the frame)
    const zf = 0.72, zr = -0.72, ALU = '#8d9298', FR = '#202226', ENG = '#2d3035', BLK = '#121314', GOLD = '#c9a227';
    const tube = (a, b, r, seg = 8) => { const d = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Ln = d.length(); const g = new THREE.CylinderGeometry(r, r, Ln, seg); g.translate(0, Ln / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); g.translate(a[0], a[1], a[2]); return g; };
    const ball = (p, r, seg = 8) => new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).translate(p[0], p[1], p[2]);
    const path = (pts, r, c, seg = 8) => { for (let i = 0; i + 1 < pts.length; i++) Tr(tube(pts[i], pts[i + 1], r, seg), c); for (let i = 1; i + 1 < pts.length; i++) Tr(ball(pts[i], r, seg), c); };
    const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const rake = -0.352;                                     // the fork leans back about 20 degrees
    // --- front end ---
    for (const s of [-1, 1]) {
      const ax = [s * 0.085, wr - 0.02, zf + 0.007], top = [s * 0.085, 1.02, 0.463];
      Tr(tube(ax, along(ax, top, 0.5), 0.022, 10), GOLD);                       // upside-down forks: gold sliders below,
      Tr(tube(along(ax, top, 0.42), top, 0.034, 10), BLK);                     // fat black tubes above
      Tr(crbox(0.03, 0.1, 0.07, 0.012, s * 0.088, wr + 0.11, zf - 0.11), '#b8302a');   // brake calipers
      Tr(ccyl(0.155, 0.155, 0.008, 24, s * 0.072, wr, zf, 'x'), '#b9bdc2');    // discs
      Tr(ccyl(0.07, 0.07, 0.012, 12, s * 0.073, wr, zf, 'x'), '#3a3c40');
    }
    Tr(tube([-0.11, wr, zf], [0.11, wr, zf], 0.016), CC.CHROME);
    Tr(cbox(0.27, 0.045, 0.085, 0, 0.83, 0.533, rake), ALU);                   // lower triple clamp
    Tr(cbox(0.26, 0.04, 0.1, 0, 1.0, 0.47, rake), ALU);                       // upper triple clamp
    Tr(tube([0, 0.8, 0.545], [0, 1.0, 0.472], 0.045, 10), FR);                // headstock
    Tr(tube([0, 1.0, 0.47], [0, 1.06, 0.447], 0.022), BLK);                    // bar riser
    path([[-0.33, 1.08, 0.38], [-0.16, 1.066, 0.43], [0, 1.06, 0.447], [0.16, 1.066, 0.43], [0.33, 1.08, 0.38]], 0.014, BLK);
    for (const s of [-1, 1]) {
      Tr(tube([s * 0.265, 1.077, 0.397], [s * 0.35, 1.08, 0.372], 0.021, 10), '#0b0b0c');              // grips
      Tr(tube([s * 0.2, 1.07, 0.43], [s * 0.31, 1.058, 0.468], 0.006), ALU);                          // levers
      path([[s * 0.22, 1.07, 0.42], [s * 0.26, 1.17, 0.44], [s * 0.29, 1.23, 0.435]], 0.007, BLK);   // mirror stalks
      Tr(new THREE.SphereGeometry(0.055, 10, 8).scale(1.25, 0.75, 0.35).translate(s * 0.3, 1.255, 0.432), BLK);
      const mg = new THREE.CircleGeometry(0.046, 14); mg.rotateY(Math.PI); mg.translate(s * 0.3, 1.255, 0.412); Tr(mg, '#9fb6c6');
      Tr(tube([s * 0.075, 0.9, 0.5], [s * 0.075, 0.91, 0.56], 0.012), BLK);                            // headlight brackets
      Tr(tube([s * 0.09, 0.88, 0.585], [s * 0.16, 0.88, 0.585], 0.008), BLK); Lp(crbox(0.045, 0.03, 0.035, 0.01, s * 0.175, 0.88, 0.585), CC.AMBER);
    }
    P(new THREE.SphereGeometry(0.13, 16, 12).scale(1.05, 1.0, 0.72).translate(0, 0.93, 0.575));        // headlight cowl
    Lp(new THREE.SphereGeometry(0.085, 14, 10).scale(1, 1, 0.42).translate(0, 0.9, 0.652), CC.HEAD);
    Tr(new THREE.TorusGeometry(0.088, 0.012, 6, 18).translate(0, 0.9, 0.655), CC.CHROME);
    Tr(cbox(0.2, 0.14, 0.012, 0, 1.06, 0.585, -0.55), CC.TINT);                                        // flyscreen
    Tr(crbox(0.13, 0.065, 0.05, 0.015, 0, 1.1, 0.455, -0.6), BLK); Lp(cbox(0.1, 0.045, 0.006, 0, 1.105, 0.432, -0.6), '#5fc8ff'); // dash
    P(new THREE.CylinderGeometry(wr + 0.035, wr + 0.035, 0.13, 18, 1, true, 0.35, 1.75).rotateZ(Math.PI / 2).translate(0, wr, zf));   // front fender, held by the sliders
    // --- frame: twin aluminium spars from the headstock to the swingarm pivot, a subframe under the tail ---
    for (const s of [-1, 1]) {
      path([[s * 0.05, 0.95, 0.49], [s * 0.135, 0.84, 0.25], [s * 0.135, 0.72, 0.0], [s * 0.11, 0.52, -0.12]], 0.036, ALU, 10);
      Tr(tube([s * 0.13, 0.72, 0.02], [s * 0.13, 0.6, 0.06], 0.02), FR);                                  // engine mounts
      path([[s * 0.12, 0.7, 0.02], [s * 0.09, 0.84, -0.45], [s * 0.07, 0.87, -0.66]], 0.016, FR);        // subframe
      P(crbox(0.04, 0.17, 0.27, 0.02, s * 0.175, 0.8, 0.33));                                              // tank shrouds
      Tr(tube([s * 0.16, 0.76, 0.45], [s * 0.135, 0.84, 0.27], 0.012), FR);                               // radiator brackets
    }
    Tr(tube([-0.11, 0.742, -0.12], [0.11, 0.742, -0.12], 0.022), FR);
    // --- engine ---
    Tr(crbox(0.3, 0.26, 0.44, 0.06, 0, 0.44, 0.08), ENG);
    const cyc = [0, 0.66, 0.25], cax = [0, 0.9, 0.43];
    Tr(crbox(0.27, 0.26, 0.2, 0.04, ...cyc, 0.45), ENG);
    for (const t of [-0.08, -0.035, 0.01, 0.055]) Tr(cbox(0.31, 0.012, 0.22, cyc[0], cyc[1] + t * cax[1], cyc[2] + t * cax[2], 0.45), '#45494f');
    Tr(crbox(0.25, 0.1, 0.2, 0.03, 0, cyc[1] + 0.135 * cax[1], cyc[2] + 0.135 * cax[2], 0.45), '#5a5e64');
    Tr(ccyl(0.11, 0.11, 0.03, 18, 0.165, 0.45, 0.02, 'x'), '#7d8288'); Tr(ccyl(0.09, 0.09, 0.03, 16, -0.165, 0.45, 0.13, 'x'), '#7d8288');
    Tr(cbox(0.22, 0.03, 0.3, 0, 0.3, 0.08), BLK);
    Tr(crbox(0.36, 0.26, 0.05, 0.015, 0, 0.68, 0.46, 0.2), '#1a1b1d'); Tr(cbox(0.32, 0.22, 0.01, 0, 0.68, 0.487, 0.2), '#2c2e32');   // radiator
    Tr(tube([0.12, 0.6, 0.44], [0.1, 0.52, 0.3], 0.016), BLK);
    // exhaust on the right: headers wrap under the engine into a short stubby can
    path([[-0.06, 0.62, 0.36], [-0.08, 0.46, 0.42], [-0.1, 0.28, 0.3], [-0.12, 0.24, 0.05], [-0.15, 0.31, -0.2]], 0.025, '#8a6a4a');
    Tr(tube([-0.155, 0.31, -0.21], [-0.17, 0.52, -0.67], 0.066, 14), '#26272a');
    Tr(tube([-0.17, 0.52, -0.67], [-0.172, 0.535, -0.7], 0.07, 14), ALU); Tr(tube([-0.172, 0.535, -0.69], [-0.174, 0.55, -0.74], 0.03, 10), CC.CHROME);
    Tr(tube([-0.16, 0.5, -0.6], [-0.08, 0.68, -0.52], 0.012), FR);
    // --- rear: swingarm from the pivot to the axle, shock, chain on the left ---
    for (const s of [-1, 1]) Tr(tube([s * 0.105, 0.5, -0.12], [s * 0.088, wr, zr], 0.032, 10), ALU);
    Tr(tube([-0.1, 0.48, -0.22], [0.1, 0.48, -0.22], 0.026), ALU);
    Tr(ccyl(0.03, 0.03, 0.27, 10, 0, 0.5, -0.12, 'x'), CC.CHROME);
    Tr(tube([-0.11, wr, zr], [0.11, wr, zr], 0.016), CC.CHROME);
    Tr(tube([0, 0.48, -0.22], [0, 0.742, -0.12], 0.022, 10), BLK);
    for (let k = 0; k < 6; k++) { const p = along([0, 0.5, -0.214], [0, 0.72, -0.128], k / 5); Tr(new THREE.TorusGeometry(0.036, 0.008, 5, 12).rotateX(Math.PI / 2 + 0.365).translate(...p), '#e8b923'); }
    Tr(ccyl(0.06, 0.06, 0.02, 12, 0.105, 0.44, -0.02, 'x'), BLK); Tr(ccyl(0.12, 0.12, 0.012, 20, 0.095, wr, zr, 'x'), '#3a3c40');
    Tr(tube([0.103, 0.5, -0.02], [0.098, wr + 0.12, zr], 0.008), '#2a2a2a'); Tr(tube([0.103, 0.38, -0.02], [0.098, wr - 0.12, zr], 0.008), '#2a2a2a');
    Tr(ccyl(0.11, 0.11, 0.008, 20, -0.075, wr, zr, 'x'), '#b9bdc2'); Tr(crbox(0.03, 0.08, 0.07, 0.012, -0.09, wr + 0.1, zr + 0.07), BLK);
    P(new THREE.CylinderGeometry(wr + 0.03, wr + 0.03, 0.12, 16, 1, true, 0.55, 1.35).rotateZ(Math.PI / 2).translate(0, wr, zr));   // hugger
    // --- tank, seat, tail ---
    P(new THREE.SphereGeometry(1, 18, 12).scale(0.18, 0.13, 0.3).translate(0, 0.93, 0.18));
    for (const s of [-1, 1]) Tr(new THREE.SphereGeometry(1, 10, 8).scale(0.012, 0.06, 0.1).translate(s * 0.165, 0.9, 0.06), BLK);   // knee pads
    Tr(ccyl(0.04, 0.04, 0.016, 12, 0, 1.056, 0.25), CC.CHROME);
    Tr(crbox(0.27, 0.08, 0.44, 0.035, 0, 0.835, -0.2, -0.06), '#151515');
    P(crbox(0.2, 0.12, 0.4, 0.05, 0, 0.86, -0.56, -0.2));
    Lp(crbox(0.12, 0.04, 0.03, 0.01, 0, 0.885, -0.765), CC.TAIL);
    for (const s of [-1, 1]) { Tr(tube([s * 0.05, 0.83, -0.73], [s * 0.13, 0.82, -0.75], 0.008), BLK); Lp(crbox(0.04, 0.03, 0.035, 0.01, s * 0.14, 0.82, -0.75), CC.AMBER); }
    path([[0, 0.8, -0.68], [0, 0.72, -0.82]], 0.012, BLK);
    { const g = new THREE.PlaneGeometry(0.28, 0.14); g.rotateY(Math.PI); g.translate(0, 0.66, -0.835); plates.push({ g, c: '#ffffff' }); }
    // --- footpegs and their hangers ---
    for (const s of [-1, 1]) { Tr(tube([s * 0.11, 0.43, -0.04], [s * 0.21, 0.42, -0.04], 0.016), BLK); Tr(cbox(0.012, 0.18, 0.16, s * 0.12, 0.49, -0.07), ALU); }
    out.wheels.push({ x: 0, z: zf, front: true }, { x: 0, z: zr, front: false });
    out.seat.set(0, 0.875, -0.2); out.engine.set(0, 0.55, 0.1);
    out.zf = zf; out.zr = zr;
  }
  if (T.police && !out.bar) out.bar = { w: Wd * 0.62, y: H + 0.02, z: 0 };
  out.paint = mergeColored(paint); out.trim = mergeColored(trim); out.glass = glass.length ? mergeColored(glass) : null; out.lamps = mergeColored(lamps);
  if (plates.length) out.plates = mergeColored(plates);
  out.labels = labels;
  return (CarKit.tpl[type] = out);
}
// PlaneGeometry.toNonIndexed() gives vertices in index order (0,2,1, 2,3,1): fix the plate UVs to match
(function fixPlateUV() {
  const g = new THREE.PlaneGeometry(1, 1).toNonIndexed(), uv = g.attributes.uv.array;
  CarKit._plateUV = Array.from(uv); g.dispose();
})();

function buildCar(type, color) {
  const T = CAR_TYPES[type], K = CarKit, tp = carTemplate(type);
  const root = new THREE.Group(), tilt = grp(root, 0, T.h / 2, 0), base = grp(tilt, 0, -T.h / 2, 0), susp = grp(base);
  const paintG = tp.paint.clone(); paintG.userData = tp.paint.userData;
  { const c = new THREE.Color(color), ca = paintG.attributes.color.array, pm = tp.paint.userData.paint; for (let i = 0; i < pm.length; i++) if (pm[i]) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; } }
  const trimG = tp.trim.clone(); trimG.userData = tp.trim.userData;
  const glassG = tp.glass ? tp.glass.clone() : null;
  const mPaint = mesh(paintG, K.paintM(), susp); mPaint.castShadow = true; mPaint.receiveShadow = false;
  const mTrim = mesh(trimG, K.trimM(), susp); mTrim.castShadow = true;
  const mGlass = glassG ? mesh(glassG, K.glassM(), susp) : null;
  const mLamps = mesh(tp.lamps, K.lampM(), susp);
  let mPlates = null;
  if (tp.plates) { if (!tp.plates._uvFixed) { const n = tp.plates.attributes.position.count / 6, uv = []; for (let i = 0; i < n; i++) uv.push(...K._plateUV); tp.plates.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tp.plates._uvFixed = true; } mPlates = mesh(tp.plates, K.plateM(), susp); }
  for (const lb of tp.labels) {
    const t = K.label(lb.k, lb.text, lb.o), lm = K.mat(lb.k + 'L', () => { const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }); m.userData.dt = 0.3; return m; });
    const lg = K.geo('lbl' + lb.k + lb.w, () => new THREE.PlaneGeometry(lb.w, lb.w / t.aspect));
    for (const s of [-1, 1]) { const p = mesh(lg, lm, susp, s * lb.side, lb.y, lb.z); p.rotation.y = s * Math.PI / 2; }
  }
  // wheels: a steering pivot (front) and a spinning hub
  const wheels = [], steer = [], wg = wheelGeo(T.wr, tp.tw);
  for (const w of tp.wheels) { const piv = grp(base, w.x, T.wr, w.z), hub = grp(piv); const m = mesh(wg, K.wheelM(), hub); m.castShadow = true; wheels.push(hub); if (w.front) steer.push(piv); }
  // police lights: their own materials so each car flashes on its own
  let bar = null;
  if (T.police && tp.bar) {
    const mR = new THREE.MeshBasicMaterial({ color: '#3a0d0d' }), mB = new THREE.MeshBasicMaterial({ color: '#0d1838' }); mR.toneMapped = false; mB.toneMapped = false;
    const B = tp.bar;
    if (B.grille) { mesh(K.geo('barG', () => new THREE.BoxGeometry(0.16, 0.06, 0.04)), mR, susp, 0.22, B.y, B.z); mesh(K.geo('barG', () => new THREE.BoxGeometry(0.16, 0.06, 0.04)), mB, susp, -0.22, B.y, B.z); }
    else {
      mesh(K.geo('barB' + B.w, () => roundedBox(B.w, 0.1, 0.3, 0.04)), K.mat('barBase', () => MAT.std('#16171a', 0.5, 0.3)), susp, 0, B.y + 0.05, B.z);
      const lg = K.geo('barL' + B.w, () => roundedBox(B.w * 0.47, 0.11, 0.25, 0.04));
      mesh(lg, mR, susp, B.w * 0.25, B.y + 0.07, B.z); mesh(lg, mB, susp, -B.w * 0.25, B.y + 0.07, B.z);
    }
    bar = [mR, mB];
  }
  // a simple driver behind the glass (a bike gets a real rider instead: see Car.setRider)
  const dummy = grp(susp, tp.seat.x, tp.seat.y, tp.seat.z);
  if (!T.bike) {
    const sk = K.mat('dsk' + ((Math.random() * 4) | 0), () => MAT.std(pick(['#f1c9a5', '#d6a77a', '#a8764f', '#6b4a32']), 0.6));
    const sh = K.mat('dsh' + ((Math.random() * 5) | 0), () => MAT.std(pick(CIV_TOPS), 0.85));
    const hg = K.geo('dhead', () => new THREE.SphereGeometry(0.12, 10, 8)), tg = K.geo('dtorso', () => roundedBox(0.38, 0.5, 0.24, 0.08));
    mesh(tg, sh, dummy, 0, 0.25, 0); mesh(hg, sk, dummy, 0, 0.66, 0.02);
  }
  return { root, tilt, base, susp, wheels, steer, bar, dummy, meshes: { paint: mPaint, trim: mTrim, glass: mGlass, lamps: mLamps, plates: mPlates }, own: [paintG, trimG, glassG].filter(Boolean), tp };
}

/* a rider sat on a bike: hips on the seat, knees round the tank, feet on the pegs, hands on the bars */
function poseRider(h) {
  h.resetPose();
  h.set({
    spine: [0.5, 0, 0], chest: [0.1, 0, 0], neck: [-0.25, 0, 0], head: [-0.32, 0, 0],
    hipL: [-1.3, 0, 0.2], hipR: [-1.3, 0, -0.2], kneeL: [1.95, 0, 0], kneeR: [1.95, 0, 0], footL: [-0.55, 0, 0], footR: [-0.55, 0, 0],
    shL: [-1.25, 0, 0.12], shR: [-1.25, 0, -0.12], elL: [-0.45, 0, 0], elR: [-0.45, 0, 0], handL: [0.2, 0, -0.25], handR: [0.2, 0, 0.25]
  });
}

/* ---------------- the car ---------------- */
let CAR_SEQ = 1;
const _cf = V3(), _cr = V3();
const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
class Car {
  constructor(type, o = {}) {
    const T = this.T = CAR_TYPES[type]; this.type = type; this.id = CAR_SEQ++;
    this.color = o.color || pick(T.colors);
    const m = buildCar(type, this.color);
    this.root = m.root; this.tiltG = m.tilt; this.baseG = m.base; this.body = m.susp; this.wheels = m.wheels; this.steerP = m.steer; this.bar = m.bar; this.dummy = m.dummy; this.meshes = m.meshes; this.own = m.own; this.tp = m.tp;
    this.ka = m.tp.zf; this.kb = -m.tp.zr; this.kI = (this.ka * this.ka + this.kb * this.kb) * 0.55 + 0.25;
    this.pos = V3(o.x || 0, 0, o.z || 0); this.yaw = o.yaw || 0; this.vel = V3(); this.vf = 0; this.vr = 0; this.yawRate = 0; this.steer = 0; this.delta = 0; this.y = 0; this.hop = 0;
    this.air = false; this.vy = 0; this.pitch = 0; this.roll = 0; this.pitchV = 0; this.rollV = 0; this.flipped = false; this.flipT = 0;
    this._ax = 0; this._ay = 0; this.sp = 0; this.spV = 0; this.sr = 0; this.srV = 0; this.slipR = 0; this.slipF = 0; this.spinK = 0; this.lockK = 0; this.thr = 0;
    this.hp = T.hp; this.blown = 0; this.wreck = false; this.fireT = 0; this.burnT = 0; this.smokeT = 0; this.leakT = 0; this.dentT = 0; this.shattered = false; this.detached = {};
    this.driver = o.driver || null;          // 'ai' · 'cop' · 'player' · null (parked)
    this.parkBrake = !this.driver;
    this.locked = o.locked != null ? o.locked : Math.random() < 0.7;
    this.trunk = o.trunk != null ? o.trunk : Math.random() < 0.6;
    this.spot = o.spot || null; this.police = T.police || null; this.lightsOn = false; this.siren = false;
    this.ai = null; this.lastHitByPlayer = false; this.touched = false;
    this.box = new THREE.Box3(); this.box.car = this;
    const W = World.cur; W.scene.add(this.root); W.boxes.push(this.box); W.grid.dyn.push(this.box);
    this.y = this.groundAt(this.pos.x, this.pos.z);
    // who rides it: the same person every time (jacking an NPC rider pulls off the person you saw on it)
    this.seed = o.seed != null ? o.seed : Math.random(); this.rider = null;
    this.setRider(this.driver === 'ai' || this.driver === 'cop' ? 'ai' : null);
    this.place();
  }
  fwd(out = V3()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  right(out = V3()) { return out.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }
  get speed() { return Math.abs(this.vf); }
  local(p) { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { x: dx * c - dz * s, z: dx * s + dz * c }; }
  toWorld(lx, lz, y = 0) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return V3(this.pos.x + lx * c + lz * s, this.y + y, this.pos.z - lx * s + lz * c); }
  contains(p, pad = 0) { const l = this.local(p); return Math.abs(l.x) < this.T.w / 2 + pad && Math.abs(l.z) < this.T.len / 2 + pad; }
  circles() {
    const T = this.T, r = T.w / 2, n = Math.max(1, Math.round(T.len / T.w)), f = this.fwd(_cf), out = [];
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : -T.len / 2 + r + (T.len - 2 * r) * i / (n - 1); out.push(this.pos.x + f.x * t, this.pos.z + f.z * t, t); }
    return out;
  }
  groundAt(x, z) {
    let g = 0; const W = World.cur;
    for (const b of W.grid.near(x, z, 0.5)) { if (b.car || b.prop || b.max.y > 0.6) continue; if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y > g) g = b.max.y; }
    return g;
  }
  /* driving: thr -1..1, steer -1..1 (+ is left), hand = handbrake.
     A bicycle model: slip angles at each axle, grip capped by load (weight shifts under throttle and brakes),
     the handbrake takes most of the rear grip away, so the tail comes round and holds a drift on the throttle. */
  sim(dt, thr, steerIn, hand) {
    const T = this.T;
    if (this.air) { this.airSim(dt); return; }
    if (this.flipped) { this.slideSim(dt); return; }
    if (this.wreck) { thr = 0; steerIn = 0; hand = true; }
    this.thr = thr;
    this.steer = damp(this.steer, steerIn, T.bike ? 9 : 8, dt);
    const n = this.driver === 'player' ? 4 : 2, h = dt / n, g = 9.81;
    const a = this.ka, b = this.kb, wb = a + b, Iz = this.kI, hcg = T.h * 0.3;
    const maxSp = T.maxSp * (1 - 0.14 * Math.min(4, this.blown)) * (this.hp < T.hp * 0.2 ? 0.72 : 1);
    const mu = T.mu * (1 - 0.12 * Math.min(3, this.blown));
    const player = this.driver === 'player', driven = !!this.driver;
    let s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let vf = this.vel.x * s + this.vel.z * c, vl = this.vel.x * c - this.vel.z * s, w = this.yawRate;
    let slipR = 0, slipF = 0, spin = 0, lock = 0, axOut = 0;
    for (let k = 0; k < n; k++) {
      const sp = Math.abs(vf), sgn = vf >= 0 ? 1 : -1;
      const delta = this.steer * T.steer / (1 + sp * 0.045);
      // loads per unit mass (front + rear = g), shifted by acceleration
      const Nf = clamp(g * b / wb - hcg * this._ax / wb, 0.22 * g, 0.85 * g), Nr = g - Nf;
      const muR = mu * (hand ? 0.36 : 1), muF = mu * (this.wreck ? 0.6 : 1);
      // engine, brakes, rolling and air resistance (all per unit mass)
      let drive = 0, brk = 0;
      if (thr > 0) { if (vf < -0.4) brk = T.brake * thr; else drive = T.acc * thr * Math.max(0, 1 - Math.max(0, vf) / maxSp) * (vf < 7 ? 1.2 : 1); }
      else if (thr < 0) { if (vf > 0.4) brk = T.brake * -thr; else drive = -T.acc * 0.6 * -thr * Math.max(0, 1 + Math.min(0, vf) / (maxSp * 0.33)); }
      let Fxr = drive * 0.62, Fxf = drive * 0.38;
      const capR = muR * Nr, capF = muF * Nf;
      if (Math.abs(Fxr) > capR) { spin = Math.max(spin, Math.abs(Fxr) - capR); Fxr = Math.sign(Fxr) * capR; }
      if (Math.abs(Fxf) > capF) Fxf = Math.sign(Fxf) * capF;
      let bf = brk * 0.6, br = brk * 0.4 + (hand ? 6.5 : 0) + (this.wreck ? 3 : 0);
      bf = Math.min(bf, capF); br = Math.min(br, capR);
      if (hand && sp > 3) lock = 1; if (brk > capF * 0.9 && sp > 6) lock = Math.max(lock, 0.6);
      const res = 0.32 + 0.0016 * vf * vf + (driven && thr === 0 ? 0.9 : 0) + (this.blown ? 0.5 * this.blown : 0);
      let Fx = Fxr + Fxf - sgn * (bf + br + res);
      if (sp < 0.25 && drive === 0) { Fx = 0; vf *= 0.5; }
      else if (drive === 0 && Math.abs(Fx * h) > sp && Math.sign(Fx) !== sgn) Fx = -vf / h;
      // lateral grip left after the longitudinal work (friction circle)
      const FyRmax = Math.sqrt(Math.max(0.04, capR * capR - (Fxr - sgn * br) ** 2)), FyFmax = Math.sqrt(Math.max(0.04, capF * capF - (Fxf - sgn * bf) ** 2));
      let Fyf = 0, Fyr = 0;
      if (sp > 0.6 || Math.abs(vl) > 0.6) {
        const vyw = (vl + a * w) * Math.cos(delta) - vf * Math.sin(delta), vxw = vf * Math.cos(delta) + (vl + a * w) * Math.sin(delta);
        const af = Math.atan2(vyw, Math.max(Math.abs(vxw), 1.6)), ar = Math.atan2(vl - b * w, Math.max(sp, 1.6));
        const tyre = (al, C, max) => { const f = -C * al; if (Math.abs(f) <= max) return f; return Math.sign(f) * max * (1 - 0.2 * Math.min(1, (Math.abs(f) / max - 1) * 0.6)); };
        Fyf = tyre(af, T.cs * Nf, FyFmax); Fyr = tyre(ar, T.cs * Nr * 1.12, FyRmax);
        slipR = Math.max(slipR, Math.abs(vl - b * w)); slipF = Math.max(slipF, Math.abs(vyw));
      }
      const cd = Math.cos(delta), sd = Math.sin(delta);
      const dvf = Fx - Fyf * sd + w * vl, dvl = Fyr + Fyf * cd - w * vf, dw = (a * Fyf * cd - b * Fyr) / Iz;
      vf += dvf * h; vl += dvl * h; w += dw * h;
      // driving aids: AI holds its line; you keep a little help unless you're sliding on purpose
      const wLim = mu * g / Math.max(Math.abs(vf), 4), wk = clamp(vf * Math.tan(delta) / wb, -wLim, wLim), sliding = Math.abs(vl - b * w) > 2.4;
      const assist = player ? (hand ? 0.15 : sliding ? (thr > 0 ? 0.35 : 0.9) : 2.2) : (driven ? 7 : 0.4);
      w += (wk - w) * (1 - Math.exp(-assist * h));
      if (!player && driven) vl *= Math.exp(-3.5 * h);
      if (sp < 1.2 && Math.abs(vl) < 1.2) { w = lerp(w, wk, 0.35); vl *= 0.85; }
      w = clamp(w, -4.5, 4.5);
      this.yaw += w * h; s = Math.sin(this.yaw); c = Math.cos(this.yaw);
      this.vel.set(s * vf + c * vl, 0, c * vf - s * vl);
      this.pos.x += this.vel.x * h; this.pos.z += this.vel.z * h;
      axOut = Fx; this.delta = delta;
    }
    this.vf = vf; this.vr = -vl; this.yawRate = w;
    this._ax = damp(this._ax, axOut, 8, dt); this._ay = damp(this._ay, vf * w, 8, dt);
    this.slipR = slipR; this.slipF = slipF; this.spinK = spin; this.lockK = lock;
    this.collideStatic();
    this.clampBounds();
    const gy = this.groundAt(this.pos.x, this.pos.z);
    if (gy < this.y - 0.35 && this.speed > 6) { this.air = true; this.vy = 0; this.pitchV = -0.3; } else this.y = damp(this.y, gy, 14, dt);
  }
  clampBounds() { const bd = World.cur.bounds; if (bd) { this.pos.x = clamp(this.pos.x, bd.minX + 1, bd.maxX - 1); this.pos.z = clamp(this.pos.z, bd.minZ + 1, bd.maxZ - 1); } }
  /* upside down (or a burnt shell on its roof): slides to a stop */
  slideSim(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z), dec = 7.5 * dt;
    if (sp > dec) this.vel.multiplyScalar((sp - dec) / sp); else this.vel.set(0, 0, 0);
    this.yawRate = damp(this.yawRate, 0, 3, dt); this.yaw += this.yawRate * dt;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const f = this.fwd(_cf); this.vf = this.vel.x * f.x + this.vel.z * f.z; this.vr = 0;
    this.collideStatic(); this.clampBounds();
    this.y = damp(this.y, this.groundAt(this.pos.x, this.pos.z), 14, dt);
    if (sp > 3 && Math.random() < dt * 30 && typeof Destruct !== 'undefined') Destruct.sparks(this.toWorld(rand(-0.6, 0.6), rand(-1, 1), 0.1), 3);
  }
  /* airborne: ballistic, tumbling, lands upright or on its roof */
  airSim(dt) {
    this.vy -= 21 * dt; this.y += this.vy * dt;
    this.vel.multiplyScalar(Math.exp(-0.15 * dt));
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.yaw += this.yawRate * dt; this.pitch += this.pitchV * dt; this.roll += this.rollV * dt;
    this.steer = damp(this.steer, 0, 4, dt);
    const f = this.fwd(_cf); this.vf = this.vel.x * f.x + this.vel.z * f.z;
    this.collideStatic(); this.clampBounds();
    const g = this.groundAt(this.pos.x, this.pos.z);
    if (this.y <= g && this.vy < 0) { this.y = g; this.land(); }
  }
  land() {
    const iv = -this.vy;
    this.roll = wrapPi(this.roll); this.pitch = wrapPi(this.pitch);
    const up = Math.cos(this.roll) * Math.cos(this.pitch);
    if (iv > 4.5) {
      this.vy = iv * 0.3; this.pitchV *= 0.45; this.rollV *= 0.45; this.yawRate *= 0.6; this.vel.multiplyScalar(0.8);
      this.impact(iv * 0.8, null);
      if (Math.abs(up) < 0.4) this.rollV += Math.sign(this.roll || 1) * 2.4;     // on its side: tip over
      if (typeof Destruct !== 'undefined') Destruct.dust(V3(this.pos.x, this.y + 0.2, this.pos.z), 4, '#9c9488');
      return;
    }
    this.air = false; this.vy = 0; this.pitchV = 0; this.rollV = 0;
    this.flipped = up < 0;
    if (this.flipped) { this.flipT = 0; if (this.driver === 'player') UI.toast('Upside down. Get out (E).', 'red', 2600); }
    if (iv > 2) { this.impact(iv, null); Sfx.noise({ type: 'lowpass', freq: 380, gain: 0.5 * Sfx.distGain(this.pos), dur: 0.25 }); }
  }
  /* blasts, ramps, big side hits: throw the car */
  launch(vy, pitchV = 0, rollV = 0, spin = 0) {
    if (!this.air) { this.air = true; this.vy = 0; if (this.flipped) { this.roll = Math.PI * Math.sign(this.roll || 1); } }
    this.vy = Math.max(this.vy, 0) + vy; this.pitchV += pitchV; this.rollV += rollV; this.yawRate += spin;
    this.flipped = false;
  }
  collideStatic() {
    const W = World.cur, T = this.T, rad = T.w / 2 * 0.96, Iz = this.kI;
    const list = W.grid.near(this.pos.x, this.pos.z, T.len / 2 + 1.5), cs = this.circles();
    let worst = 0, wn = null, wp = null, wb = null;
    for (let i = 0; i < cs.length; i += 3) {
      let cx = cs[i], cz = cs[i + 1];
      for (const b of list) {
        if (b.car || b.max.y < this.y + 0.55 || b.min.y > this.y + T.h * 0.8) continue;
        const qx = clamp(cx, b.min.x, b.max.x), qz = clamp(cz, b.min.z, b.max.z);
        const dx = cx - qx, dz = cz - qz, d2 = dx * dx + dz * dz;
        if (d2 >= rad * rad) continue;
        let nx, nz, push;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; push = rad - d; }
        else {
          const l = cx - b.min.x, rr = b.max.x - cx, nn = cz - b.min.z, ff = b.max.z - cz, m = Math.min(l, rr, nn, ff);
          if (m === l) { nx = -1; nz = 0; push = l + rad; } else if (m === rr) { nx = 1; nz = 0; push = rr + rad; } else if (m === nn) { nx = 0; nz = -1; push = nn + rad; } else { nx = 0; nz = 1; push = ff + rad; }
        }
        const px = cx - nx * rad, pz = cz - nz * rad;
        if (b.prop && typeof Destruct !== 'undefined' && Destruct.carHitsProp(this, b.prop, px, pz, nx, nz)) continue;
        this.pos.x += nx * push; this.pos.z += nz * push; cx += nx * push; cz += nz * push;
        const rx = px - this.pos.x, rz = pz - this.pos.z, w = this.yawRate;
        const vcx = this.vel.x + w * rz, vcz = this.vel.z - w * rx, vn = vcx * nx + vcz * nz;
        if (vn < 0) {
          const rn = rz * nx - rx * nz, j = -(1.18) * vn / (1 + rn * rn / Iz);
          this.vel.x += nx * j; this.vel.z += nz * j; this.yawRate += rn * j / Iz;
          const tx = -nz, tz = nx, vt = vcx * tx + vcz * tz, rt = rz * tx - rx * tz;
          const jt = clamp(-vt / (1 + rt * rt / Iz), -0.32 * j, 0.32 * j);
          this.vel.x += tx * jt; this.vel.z += tz * jt; this.yawRate += rt * jt / Iz;
          if (-vn > worst) { worst = -vn; wn = [nx, nz]; wp = [px, pz]; wb = b; }
        }
      }
    }
    if (worst > 0) { const f = this.fwd(_cf); this.vf = this.vel.x * f.x + this.vel.z * f.z; }
    if (worst > 3) {
      this.impact(worst, null);
      if (worst > 4.5) this.dentAt(wp[0], this.y + 0.6, wp[1], wn[0], wn[1], worst);
      if (worst > 12.5 && typeof Destruct !== 'undefined') Destruct.wallHit(this, wb, wp, wn, worst);
      else if (worst > 6 && typeof Destruct !== 'undefined') Destruct.sparks(V3(wp[0], this.y + 0.5, wp[1]), Math.round(worst));
    }
  }
  impact(v, other) {
    const dmg = (v - 3) * (v - 3) * 2.2 / Math.sqrt(this.T.mass);   // a 45 mph wall hit costs an SUV ~40%
    this.hit(dmg, null, { crash: true, byPlayer: other && other.driver === 'player' });
    const k = Sfx.distGain(this.pos);
    Sfx.noise({ type: 'lowpass', freq: 700 + v * 40, sweep: 200, gain: Math.min(1, 0.2 + v * 0.05) * k, dur: 0.25 + Math.min(0.4, v * 0.02) });
    if (v > 9) Sfx.noise({ type: 'highpass', freq: 3500, gain: 0.25 * k, dur: 0.3, delay: 0.03 });
    if (v > 15 && !this.shattered) this.shatter();
    if (this.driver === 'player') { OW.shake(Math.min(1, v / 18)); if (v > 15) Player.damage((v - 15) * 2.4, null); }
    if (this.ai && this.ai.onBump) this.ai.onBump(v, other);
  }
  /* crumple the panels around a hit (world point, world push direction) */
  dentAt(wx, wy, wz, dx, dz, v, dy = 0.25) {
    if (this.dentT > 0 && v < 14) return; this.dentT = 0.12;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const ox = wx - this.pos.x, oz = wz - this.pos.z, lx = ox * c - oz * s, lz = ox * s + oz * c, ly = wy - this.y;
    const ddx = dx * c - dz * s, ddz = dx * s + dz * c;
    const R = 0.5 + Math.min(1.1, v * 0.04), depth = Math.min(0.26, (v - 3) * 0.012);
    if (!this.orig) this.orig = this.own.map(g => g.attributes.position.array.slice());
    const scuff = new THREE.Color('#6e7072');
    this.own.forEach((g, gi) => {
      const pa = g.attributes.position.array, o = this.orig[gi], na = g.attributes.normal.array, ca = g.attributes.color ? g.attributes.color.array : null, pm = g.userData && g.userData.paint;
      const touched = new Set();
      for (let i = 0, n = pa.length / 3; i < n; i++) {
        const x = pa[i * 3] - lx, y = pa[i * 3 + 1] - ly, z = pa[i * 3 + 2] - lz, d2 = x * x + y * y * 1.6 + z * z;
        if (d2 > R * R) continue;
        const f = (1 - Math.sqrt(d2) / R) ** 2 * depth * (0.75 + Math.random() * 0.5);
        let nx = pa[i * 3] + ddx * f, ny = pa[i * 3 + 1] - f * dy, nz = pa[i * 3 + 2] + ddz * f;
        const ex = nx - o[i * 3], ey = ny - o[i * 3 + 1], ez = nz - o[i * 3 + 2], el = Math.hypot(ex, ey, ez);
        if (el > 0.34) { const k = 0.34 / el; nx = o[i * 3] + ex * k; ny = o[i * 3 + 1] + ey * k; nz = o[i * 3 + 2] + ez * k; }
        pa[i * 3] = nx; pa[i * 3 + 1] = ny; pa[i * 3 + 2] = nz; touched.add((i / 3) | 0);
        if (ca && pm && pm[i] && f > 0.02) { const k = Math.min(0.7, f * 6); ca[i * 3] = lerp(ca[i * 3], scuff.r, k); ca[i * 3 + 1] = lerp(ca[i * 3 + 1], scuff.g, k); ca[i * 3 + 2] = lerp(ca[i * 3 + 2], scuff.b, k); }
      }
      if (!touched.size) return;
      for (const t of touched) {       // creased: flat normals on the bent faces
        const i = t * 9, ux = pa[i + 3] - pa[i], uy = pa[i + 4] - pa[i + 1], uz = pa[i + 5] - pa[i + 2], vx = pa[i + 6] - pa[i], vy = pa[i + 7] - pa[i + 1], vz = pa[i + 8] - pa[i + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (let k = 0; k < 3; k++) { na[i + k * 3] = nx; na[i + k * 3 + 1] = ny; na[i + k * 3 + 2] = nz; }
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; if (ca) g.attributes.color.needsUpdate = true;
    });
    // a big hit can tear a bumper off
    if (v > 15 && typeof Destruct !== 'undefined') { const part = lz > this.T.len * 0.3 ? 'bumperF' : lz < -this.T.len * 0.3 ? 'bumperR' : null; if (part && !this.detached[part] && Math.random() < 0.6) this.detach(part, dx, dz, v); }
  }
  detach(name, dx = 0, dz = 0, v = 8) {
    const g = this.meshes.trim.geometry, r = g.userData.ranges && g.userData.ranges[name], spec = this.tp.parts[name]; if (!r || !spec) return;
    this.detached[name] = true;
    const pa = g.attributes.position.array, [o, n] = r;
    for (let i = o; i < o + n; i++) { pa[i * 3] = pa[o * 3]; pa[i * 3 + 1] = pa[o * 3 + 1]; pa[i * 3 + 2] = pa[o * 3 + 2]; }
    if (this.orig) this.orig[1].set(pa.subarray(o * 3, (o + n) * 3), o * 3);
    g.attributes.position.needsUpdate = true;
    const [w, h, d, x, y, z] = spec, p = this.toWorld(x, z, y);
    Destruct.chunkBody(new THREE.BoxGeometry(w, h, d), CarKit.mat('bumperM', () => MAT.std('#1b1c1f', 0.6, 0.2)), p, V3(this.vel.x * 0.7 - dx * v * 0.2, 2.5, this.vel.z * 0.7 - dz * v * 0.2), this.yaw, [w / 2, h / 2, d / 2]);
  }
  shatter() {
    if (this.shattered || !this.meshes.glass) return; this.shattered = true;
    this.meshes.glass.material = CarKit.glassBrokenM();
    FX.shards(V3(this.pos.x, this.y + this.T.h * 0.7, this.pos.z), 22);
    Sfx.noise({ type: 'highpass', freq: 4200, gain: 0.35 * Sfx.distGain(this.pos), dur: 0.35 });
  }
  hit(dmg, p, o = {}) {
    if (o.byPlayer) { this.lastHitByPlayer = true; this.touched = true; }
    if (this.wreck) return;
    this.hp -= dmg;
    if (o.bullet && p && p.y - this.y < this.T.wr * 1.6 && Math.random() < 0.45) this.blowTire();
    if (o.bullet && p && p.y - this.y > this.T.h * 0.55 && Math.random() < 0.3) this.shatter();
    if (o.spikes) { this.blowTire(); this.blowTire(); }
    const k = this.hp / this.T.hp;
    if (k < 0.35 && !this.shattered && Math.random() < 0.5) this.shatter();
    if (this.hp <= 0) {
      // a crash alone never blows a car up on the spot: it catches fire first, so whoever is inside can get out
      if (o.crash) { this.hp = 1; if (!this.fireT) { this.ignite(); this.fireT = 4.5; } else this.fireT = Math.min(this.fireT, 2); }
      else this.explode(o.byPlayer);
    }
    else if (k < 0.3 && o.bullet && !this.fireT && Math.random() < 0.3) this.ignite();     // a round through a leaking tank
    else if (k < 0.15 && !this.fireT) this.ignite();
    if (this.ai && this.ai.onHit) this.ai.onHit(o);
  }
  ignite() { if (this.wreck || this.fireT) return; this.fireT = 6.5; if (this.driver === 'player') UI.toast('Your ride is on fire. Get out before it blows (E)!', 'red', 3000); }
  blowTire() { if (this.blown >= 4 || this.T.bike && this.blown >= 2) return; this.blown++; const k = Sfx.distGain(this.pos); Sfx.noise({ type: 'bandpass', freq: 1200, q: 0.8, gain: 0.7 * k, dur: 0.18 }); FX.puff(this.toWorld(rand(-1, 1) * this.T.w / 2, rand(-1, 1) * this.T.len * 0.35, 0.3), '#cfcac2', 0.8, 0.8); }
  explode(byPlayer) {
    if (this.wreck) return;
    this.wreck = true; this.hp = 0; this.fireT = 0; this.burnT = 24;
    const p = V3(this.pos.x, this.y + 1, this.pos.z);
    FX.explosion(p, 6.5); Sfx.boom(p); OW.shake(clamp(1.4 - p.distanceTo(Player.pos) / 40, 0, 1));
    const M = this.meshes;
    M.paint.material = CarKit.burntM(); M.trim.material = CarKit.burntM(); M.lamps.visible = false; if (M.plates) M.plates.visible = false;
    if (M.glass) M.glass.visible = false;
    for (const w of this.wheels) w.children[0].material = CarKit.burntWheelM();
    if (this.bar) { this.bar[0].color.set('#111'); this.bar[1].color.set('#111'); }
    this.lightsOn = false; this.siren = false; this.setRider(null);
    const wasPlayer = this.driver === 'player';
    if (this.driver === 'ai' || this.driver === 'cop') this.driver = null;
    if (this.ai) this.ai = null;
    // the blast throws the shell, and pieces of it
    this.launch(rand(6, 9) / Math.sqrt(Math.max(1, this.T.mass * 0.7)), rand(-2, 2), rand(-3.6, 3.6), rand(-2, 2));
    if (typeof Destruct !== 'undefined') {
      Destruct.carExplode(this);
      if (!this.T.bike && Math.random() < 0.7) { const w = pick(this.wheels); if (w.visible) { w.visible = false; Destruct.wheelOff(this, w); } }
      if (!this.detached.bumperF && Math.random() < 0.5) this.detach('bumperF', 0, 0, 12);
    }
    OW.blast(p, 7, 280, byPlayer || this.lastHitByPlayer, this);
    if (wasPlayer) Player.damage(999, p);
  }
  /* visuals: wheels, suspension, smoke and fire, skids, the collision box */
  tick(dt) {
    const T = this.T, tp = this.tp;
    if (this.dentT > 0) this.dentT -= dt;
    const spin = (this.air ? this.vf * 0.6 : this.vf) * dt / T.wr; for (const w of this.wheels) w.rotation.x += spin;
    for (const s of this.steerP) s.rotation.y = this.delta;
    // body on its springs: pitch under brakes and throttle, roll in corners
    const tpch = clamp(-this._ax * 0.0065, -0.075, 0.075), troll = clamp(this._ay * 0.0072, -0.085, 0.085) * (T.bike ? -4.5 : 1);
    this.spV += ((tpch - this.sp) * 120 - this.spV * 13) * dt; this.sp += this.spV * dt;
    this.srV += ((troll - this.sr) * 110 - this.srV * 12) * dt; this.sr += this.srV * dt;
    this.body.rotation.set(this.sp, 0, this.sr);
    this.body.position.y = this.blown ? -0.05 * Math.min(2, this.blown) : 0;
    if (!this.air) {
      if (this.flipped) { this.roll = damp(this.roll, Math.PI * (this.roll >= 0 ? 1 : -1), 9, dt); this.pitch = damp(this.pitch, 0, 9, dt); this.flipT += dt; if (this.flipT > 5 && !this.wreck && !this.fireT && this.hp < this.T.hp * 0.75) this.ignite(); }
      else { this.roll = damp(wrapPi(this.roll), 0, 10, dt); this.pitch = damp(wrapPi(this.pitch), 0, 10, dt); }
    }
    this.tiltG.rotation.set(this.pitch, 0, this.roll);
    // damage: smoke from the engine bay, then fire
    const k = this.hp / T.hp, dist2 = (this.pos.x - R.camera.position.x) ** 2 + (this.pos.z - R.camera.position.z) ** 2;
    const fxOk = dist2 < 120 * 120, D = typeof Destruct !== 'undefined' ? Destruct : null;
    if (fxOk && D) {
      const eng = () => this.toWorld(tp.engine.x + rand(-0.25, 0.25), tp.engine.z + rand(-0.2, 0.2), this.flipped ? 0.25 : tp.engine.y + 0.05);
      if (!this.wreck && k < 0.6) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = k < 0.35 ? 0.06 : 0.16; D.smoke(eng(), k < 0.35 ? 0.55 : 0.85, k < 0.35 ? 1.3 : 0.8, k < 0.35 ? 2.4 : 1.6, V3(this.vel.x * 0.5, 1.6, this.vel.z * 0.5)); } }
      if (!this.wreck && k < 0.3) { this.leakT -= dt; if (this.leakT <= 0) { this.leakT = 0.3; FX.particles(this.toWorld(0, -T.len * 0.3, 0.35), 1, FX.geo.drop, FX.mat('#5a4a20'), 0.4, 0.6, 9.8); } }
      if (this.fireT > 0) { this.flameT = (this.flameT || 0) - dt; if (this.flameT <= 0) { this.flameT = 0.035; D.flame(eng(), 0.9 + Math.random() * 0.5, V3(this.vel.x * 0.6, 2.2, this.vel.z * 0.6)); if (Math.random() < 0.3) D.smoke(eng(), 0.2, 1.4, 2.2, V3(0, 2.2, 0)); } }
      if (this.wreck && this.burnT > 0) {
        this.smokeT -= dt;
        if (this.smokeT <= 0) {
          this.smokeT = 0.05;
          const p = this.toWorld(rand(-0.5, 0.5) * T.w, rand(-0.4, 0.4) * T.len, T.h * 0.5);
          if (this.burnT > 8) D.flame(p, 1.4 + Math.random(), V3(0, 2.6, 0));
          if (Math.random() < 0.5) D.smoke(p.add(V3(0, 0.6, 0)), 0.15, 2.2, 3.2, V3(0, 3, 0));
        }
      }
    }
    if (this.fireT > 0) { this.fireT -= dt; if (this.fireT <= 0) this.explode(this.lastHitByPlayer); }
    if (this.wreck && this.burnT > 0) this.burnT -= dt;
    if (D && !this.air) D.skidTick(this, dt);
    if (this.bar) {
      if (this.lightsOn) { const ph = Math.floor(performance.now() / 140 + this.id) % 4; this.bar[0].color.set(ph < 2 ? (ph === 0 ? '#ff2a2a' : '#5a1010') : '#2a0808'); this.bar[1].color.set(ph >= 2 ? (ph === 2 ? '#3a6dff' : '#10204a') : '#080c22'); }
      else if (!this.wreck) { this.bar[0].color.set('#3a0d0d'); this.bar[1].color.set('#0d1838'); }
    }
    this.place();
  }
  place() {
    const T = this.T;
    this.root.position.set(this.pos.x, this.y, this.pos.z); this.root.rotation.y = this.yaw;
    const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw)), ex = c * T.w / 2 + s * T.len / 2, ez = s * T.w / 2 + c * T.len / 2;
    this.box.min.set(this.pos.x - ex, this.y, this.pos.z - ez); this.box.max.set(this.pos.x + ex, this.y + T.h * (T.bike ? 0.75 : 0.92), this.pos.z + ez);
  }
  dispose() {
    const W = World.cur;
    if (this.root.parent) this.root.parent.remove(this.root);
    if (W) { let i = W.boxes.indexOf(this.box); if (i >= 0) W.boxes.splice(i, 1); if (W.grid) { i = W.grid.dyn.indexOf(this.box); if (i >= 0) W.grid.dyn.splice(i, 1); } }
    this.box.min.set(1e6, 1e6, 1e6); this.box.max.set(1e6, 1e6, 1e6);
    if (this.spot) this.spot.car = null;
    if (!this.disposed) for (const g of this.own) g.dispose();   // the dentable panels are this car's own copies; the rest is shared
    this.dropRider();
    this.disposed = true;
  }
  /* who sits on it: 'player' (you, as you look), 'ai' (the same civilian every time, from the bike's seed) or null.
     Cars keep their cheap silhouette driver; bikes carry a real person. */
  setRider(who) {
    if (who === 'cop') who = 'ai';
    if (!this.T.bike) { this.dummy.visible = who === 'ai'; return; }
    if (this.rider && this.rider.who === who) { this.dummy.visible = true; return; }
    this.dropRider();
    if (!who) { this.dummy.visible = false; return; }
    let hum;
    try { hum = who === 'player' ? makePlayerAvatar(Save.data.ap || DEFAULT_AP, {}) : makeCivilian(this.seed, 'guest'); }
    catch (e) { this.dummy.visible = false; return; }
    poseRider(hum);
    hum.root.position.set(0, 0.085 - hum.legLen, 0.02);
    this.dummy.add(hum.root); this.dummy.visible = true;
    this.rider = { who, hum };
    if (who === 'player' && typeof Player !== 'undefined' && Player.masked && typeof maskTextureFromURL === 'function' && typeof applyMask === 'function')
      maskTextureFromURL(Save.data.maskImg || null).then(t => { if (this.rider && this.rider.hum === hum) applyMask(hum, t); }).catch(() => { });
  }
  dropRider() {
    const r = this.rider; if (!r) return; this.rider = null;
    if (r.hum.root.parent) r.hum.root.parent.remove(r.hum.root);
    r.hum.dispose(); if (r.hum.faceTex && r.hum.faceTex.dispose) r.hum.faceTex.dispose();
  }
}

/* ---------------- AI: law-abiding traffic on the road net ---------------- */
class TrafficAI {
  constructor(car, edge, dir) { this.car = car; this.mood = 'calm'; this.cruise = rand(10, 13); this.blockT = 0; this.ghostT = 0; this.honkT = 0; this.panicT = 0; this.set(edge, dir); }
  set(edge, dir) {
    const from = dir > 0 ? edge.a : edge.b, to = dir > 0 ? edge.b : edge.a;
    const ux = Math.sign(to.x - from.x), uz = Math.sign(to.z - from.z), rx = -uz, rz = ux, lane = OAHU.LANE;
    const gs = from.edges.length >= 2 ? 9.5 : 3, ge = to.edges.length >= 2 ? 10.2 : 4, len = edge.len, pts = [];
    for (let s = gs; s < len - ge - 2; s += 8) pts.push([from.x + ux * s + rx * lane, from.z + uz * s + rz * lane]);
    const sx = to.x - ux * ge + rx * lane, sz = to.z - uz * ge + rz * lane; pts.push([sx, sz]);
    this.stopSign = !!(to.stop && (to === edge.a ? edge.stemA : edge.stemB)); this.stopDone = false; this.waitT = 0;
    this.stopIdx = to.light || this.stopSign ? pts.length - 1 : -1; this.axis = edge.axis; this.edge = edge; this.dir = dir; this.to = to;
    const opts = to.edges.filter(e => e !== edge);
    const ne = opts.length ? pick(opts) : edge, other = ne === edge ? from : (ne.a === to ? ne.b : ne.a), nd = ne === edge ? -dir : (ne.a === to ? 1 : -1);
    let ex, ez, cx, cz;
    if (ne === edge) { ex = to.x - ux * ge - rx * lane; ez = to.z - uz * ge - rz * lane; cx = to.x - ux * 1.5; cz = to.z - uz * 1.5; this.turning = true; }
    else {
      const vx = Math.sign(other.x - to.x), vz = Math.sign(other.z - to.z), qx = -vz, qz = vx, gs2 = 9.5;
      ex = to.x + vx * gs2 + qx * lane; ez = to.z + vz * gs2 + qz * lane;
      if (vx === ux && vz === uz) { cx = (sx + ex) / 2; cz = (sz + ez) / 2; this.turning = false; }
      else { cx = to.x + rx * lane + qx * lane; cz = to.z + rz * lane + qz * lane; this.turning = true; }
    }
    for (let k = 1; k <= 6; k++) { const t = k / 6, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; pts.push([a * sx + b * cx + c * ex, a * sz + b * cz + c * ez]); }
    this.turnIdx = pts.length - 7; this.pts = pts; this.i = 0; this.next = { edge: ne, dir: nd };
  }
  onBump(v, other) { if (v > 4 && other && other.driver === 'player') this.scare(); }
  onHit(o) { if (o.bullet || o.byPlayer) this.scare(); }
  scare() { if (this.mood !== 'panic') { this.mood = 'panic'; this.panicT = rand(10, 18); const k = Sfx.distGain(this.car.pos); Sfx.tone({ freq: 400, type: 'square', gain: 0.05 * k, dur: 0.5 }); } }
  update(dt) {
    const c = this.car; if (c.wreck || c.flipped) return [0, 0, true];
    if (this.mood === 'panic' && (this.panicT -= dt) <= 0) this.mood = 'calm';
    let p = this.pts[this.i];
    const look = 4 + Math.abs(c.vf) * 0.45;
    while (this.i < this.pts.length - 1 && Math.hypot(p[0] - c.pos.x, p[1] - c.pos.z) < look) { this.i++; p = this.pts[this.i]; }
    if (this.i === this.pts.length - 1 && Math.hypot(p[0] - c.pos.x, p[1] - c.pos.z) < 3.6) { this.set(this.next.edge, this.next.dir); p = this.pts[this.i]; }
    const diff = angDiff(c.yaw, Math.atan2(p[0] - c.pos.x, p[1] - c.pos.z));
    const steer = clamp(diff * 2.6, -1, 1);
    let vt = this.mood === 'panic' ? 19 : this.cruise, red = false;
    if (this.turning && this.i > this.turnIdx) vt = Math.min(vt, 7);
    if (Math.abs(diff) > 0.6) vt = Math.min(vt, 5.5);
    if (this.stopIdx >= 0 && this.i <= this.stopIdx && this.mood !== 'panic') {
      const sp = this.pts[this.stopIdx], d = Math.hypot(sp[0] - c.pos.x, sp[1] - c.pos.z);
      const f = c.fwd(_cf), ahead = (sp[0] - c.pos.x) * f.x + (sp[1] - c.pos.z) * f.z;
      if (this.stopSign) {
        if (!this.stopDone && d < 45 && ahead > -0.5) { vt = Math.min(vt, Math.max(0, (d - 1.0) * 0.8)); red = true; if (d < 3 && c.speed < 0.7) { this.waitT += dt; if (this.waitT > 0.9) this.stopDone = true; } }
      } else {
        const st = World.cur.tl.state(this.axis);
        if ((st === 'r' || (st === 'y' && d > 9)) && d < 45 && ahead > -0.5) { vt = Math.min(vt, Math.max(0, (d - 1.0) * 0.8)); red = true; }
      }
    }
    if (this.ghostT > 0) this.ghostT -= dt;
    else {
      const g = OW.gapAhead(c, 16);
      if (g.gap < 99) {
        vt = Math.min(vt, Math.max(0, (g.gap - 2.2) * 1.1));
        if (g.who === 'player' && g.gap < 8 && (this.honkT -= dt) <= 0) { this.honkT = rand(2, 4); OW.honk(c); }
      }
    }
    if (vt < 0.6 && !red) { this.blockT += dt; if (this.blockT > 4) { this.blockT = 0; this.ghostT = 2.6; } } else this.blockT = Math.max(0, this.blockT - dt);
    const dv = vt - c.vf;
    return [dv > 0 ? clamp(dv * 0.6, 0, 1) : clamp(dv * 0.45, -1, 0), steer, false];
  }
}

/* ---------------- AI: police pursuit (roads when it can't see you, straight at you when it can) ---------------- */
function roadRoute(net, ax, az, bx, bz) {
  const s = net.nearest(ax, az), g = net.nearest(bx, bz);
  if (!s || !g) return [];
  const dist = new Map([[s, 0]]), prev = new Map(), open = [s];
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[bi])) bi = i;
    const n = open.splice(bi, 1)[0]; if (n === g) break;
    for (const e of n.edges) { const o = e.a === n ? e.b : e.a, d = dist.get(n) + e.len; if (!dist.has(o) || d < dist.get(o)) { dist.set(o, d); prev.set(o, n); open.push(o); } }
  }
  const path = []; let n = g; while (n) { path.unshift(n); n = prev.get(n); }
  return path;
}
class ChaseAI {
  constructor(car, o = {}) { this.car = car; this.route = []; this.ri = 0; this.reT = 0; this.stuckT = 0; this.revT = 0; this.losT = 0; this.los = false; this.bailAt = o.bailAt || 15; this.patrol = !!o.patrol; }
  onBump() { }
  onHit() { }
  update(dt) {
    const c = this.car; if (c.wreck || c.flipped) return [0, 0, true];
    const W = World.cur, tgt = OW.chaseTarget(c);
    if (!tgt) return [-0.6, 0, true];
    const dx = tgt.x - c.pos.x, dz = tgt.z - c.pos.z, d = Math.hypot(dx, dz);
    this.losT -= dt;
    if (this.losT <= 0) { this.losT = 0.4; this.los = d < 80 && losClear(V3(c.pos.x, c.y + 1.1, c.pos.z), V3(tgt.x, 1.1, tgt.z)); }
    let px = tgt.x, pz = tgt.z;
    if (!this.los) {
      this.reT -= dt;
      if (this.reT <= 0 || !this.route.length) { this.reT = 1.6; this.route = roadRoute(W.net, c.pos.x, c.pos.z, tgt.x, tgt.z); this.ri = 0; }
      while (this.ri < this.route.length && Math.hypot(this.route[this.ri].x - c.pos.x, this.route[this.ri].z - c.pos.z) < 9) this.ri++;
      if (this.ri < this.route.length) { px = this.route[this.ri].x; pz = this.route[this.ri].z; }
    }
    const diff = angDiff(c.yaw, Math.atan2(px - c.pos.x, pz - c.pos.z));
    let steer = clamp(diff * 2.6, -1, 1), vt = clamp(c.T.maxSp * 0.82 - Math.abs(diff) * 18, 6, c.T.maxSp * 0.82);
    if (OW.car && OW.car.driver === 'player') vt = Math.max(vt, Math.min(c.T.maxSp * 0.9, OW.car.speed + 4));
    else if (this.los && d < this.bailAt + 14) vt = Math.min(vt, Math.max(0, (d - this.bailAt) * 0.9));
    let thr = clamp((vt - c.vf) * 0.5, -1, 1);
    // stuck against something: back up and swing round
    if (this.revT > 0) { this.revT -= dt; return [-1, -steer, false]; }
    if (thr > 0.3 && Math.abs(c.vf) < 1.2) { this.stuckT += dt; if (this.stuckT > 1.6) { this.stuckT = 0; this.revT = 1.2; } } else this.stuckT = Math.max(0, this.stuckT - dt);
    return [thr, steer, false];
  }
}

/* ---------------- traffic manager ---------------- */
const Traffic = {
  cars: [],
  reset() { for (const c of this.cars) c.dispose(); this.cars = []; },
  add(c) { this.cars.push(c); return c; },
  remove(c) { const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); c.dispose(); },
  /* drop a moving car on a random lane of a road edge */
  spawnOnEdge(edge, dir, s, type, o = {}) {
    const from = dir > 0 ? edge.a : edge.b, to = dir > 0 ? edge.b : edge.a;
    const ux = Math.sign(to.x - from.x), uz = Math.sign(to.z - from.z), lane = OAHU.LANE;
    const x = from.x + ux * s - uz * lane, z = from.z + uz * s + ux * lane;
    const c = this.add(new Car(type, Object.assign({ x, z, yaw: Math.atan2(ux, uz), driver: o.driver || 'ai', locked: true }, o)));
    const f = c.fwd(); c.vel.set(f.x * 8, 0, f.z * 8); c.vf = 8;
    return c;
  },
  clearAt(x, z, r) { for (const c of this.cars) if (!c.disposed && Math.hypot(c.pos.x - x, c.pos.z - z) < r) return false; return true; },
  update(dt) {
    const L = this.cars;
    for (const c of L) {
      if (c.driver === 'player') continue;
      if (c.ai) { const [thr, st, hand] = c.ai.update(dt); c.sim(dt, thr, st, hand); }
      else if (c.air || c.speed > 0.05 || Math.abs(c.vr) > 0.05 || Math.abs(c.yawRate) > 0.02) c.sim(dt, 0, 0, c.parkBrake || c.wreck);   // abandoned cars roll on
    }
    // car against car: a few circles along each body
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        const lim = (a.T.len + b.T.len) / 2 + 0.4;
        if (Math.abs(a.pos.x - b.pos.x) > lim || Math.abs(a.pos.z - b.pos.z) > lim) continue;
        if (((a.ai && a.ai.ghostT > 0) || (b.ai && b.ai.ghostT > 0)) && a.driver !== 'player' && b.driver !== 'player') continue;
        if (Math.abs(a.y - b.y) > Math.max(a.T.h, b.T.h)) continue;
        this.pair(a, b);
      }
    }
    for (const c of L) c.tick(dt);
  },
  /* impulse between two bodies at the contact point: glancing hits spin cars, square ones stop them, big side hits roll them */
  pair(a, b) {
    const ca = a.circles(), cb = b.circles(), ra = a.T.w / 2, rb = b.T.w / 2;
    let hit = 0, nx = 0, nz = 0, px = 0, pz = 0;
    const ma = a.T.mass * (a.wreck ? 1.5 : 1), mb = b.T.mass * (b.wreck ? 1.5 : 1);
    for (let i = 0; i < ca.length; i += 3) for (let j = 0; j < cb.length; j += 3) {
      const dx = ca[i] - cb[j], dz = ca[i + 1] - cb[j + 1], d2 = dx * dx + dz * dz, R = ra + rb;
      if (d2 >= R * R || d2 < 1e-8) continue;
      const d = Math.sqrt(d2), push = R - d, ux = dx / d, uz = dz / d, wa = mb / (ma + mb), wb = ma / (ma + mb);
      a.pos.x += ux * push * wa; a.pos.z += uz * push * wa; b.pos.x -= ux * push * wb; b.pos.z -= uz * push * wb;
      hit++; nx += ux; nz += uz; px += cb[j] + ux * rb; pz += cb[j + 1] + uz * rb;
    }
    if (!hit) return;
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; px /= hit; pz /= hit;
    const rax = px - a.pos.x, raz = pz - a.pos.z, rbx = px - b.pos.x, rbz = pz - b.pos.z;
    const vax = a.vel.x + a.yawRate * raz, vaz = a.vel.z - a.yawRate * rax, vbx = b.vel.x + b.yawRate * rbz, vbz = b.vel.z - b.yawRate * rbx;
    const rv = (vax - vbx) * nx + (vaz - vbz) * nz;
    if (rv >= 0) return;
    const Ia = ma * a.kI, Ib = mb * b.kI, rna = raz * nx - rax * nz, rnb = rbz * nx - rbx * nz;
    const j = -(1.25) * rv / (1 / ma + 1 / mb + rna * rna / Ia + rnb * rnb / Ib);
    a.vel.x += nx * j / ma; a.vel.z += nz * j / ma; a.yawRate += rna * j / Ia;
    b.vel.x -= nx * j / mb; b.vel.z -= nz * j / mb; b.yawRate -= rnb * j / Ib;
    a.yawRate = clamp(a.yawRate, -6, 6); b.yawRate = clamp(b.yawRate, -6, 6);
    for (const c of [a, b]) { const f = c.fwd(_cf); c.vf = c.vel.x * f.x + c.vel.z * f.z; }
    const v = -rv;
    if (v > 2.5) {
      a.impact(v * Math.sqrt(mb / (ma + mb)) * 1.3, b); b.impact(v * Math.sqrt(ma / (ma + mb)) * 1.3, a);
      a.dentAt(px, a.y + 0.6, pz, nx, nz, v * 1.2); b.dentAt(px, b.y + 0.6, pz, -nx, -nz, v * 1.2);
      if (v > 7 && typeof Destruct !== 'undefined') { Destruct.sparks(V3(px, (a.y + b.y) / 2 + 0.6, pz), Math.round(v)); if (v > 12) FX.shards(V3(px, a.y + 1, pz), 10); }
      // a hard hit on the flank of a lighter car lifts and rolls it
      if (v > 15) for (const [c, sgn, m2] of [[a, -1, mb / ma], [b, 1, ma / mb]]) {
        if (m2 < 0.8 || c.T.bike) continue;
        const lx = (nx * sgn) * Math.cos(c.yaw) - (nz * sgn) * Math.sin(c.yaw);
        if (Math.abs(lx) > 0.6 && Math.random() < 0.65) c.launch(clamp((v - 13) * 0.32 * Math.min(2, m2), 1.5, 6.5), rand(-0.4, 0.4), -Math.sign(lx) * clamp((v - 12) * 0.42, 2.5, 7.5));
      }
    }
    OW.onCarCrash(a, b, v);
  }
};
