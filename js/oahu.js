'use strict';
/* =========================================================
   oahu.js — the open-world map: Kalihi, Honolulu.
   Street grid, IKO IKO Boutique (the base), Owson, the
   Joestar home, Kalihi Auto Body, the airport VIP gate,
   and the backdrop: Pearl Harbor to the west, Mount Kaʻala
   to the north-west, the Koʻolau range, downtown, the sea.
   x runs east, z runs south (toward the ocean), y up.
   ========================================================= */

/* ---------------- geometry batching: lots of boxes, few draw calls ---------------- */
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    g._vo = vo; g._vc = p.count; g._io = io; g._ic = g.index ? g.index.count : p.count;   // where this piece lands (breakable props find themselves again)
    pos.set(p.array.subarray(0, p.count * 3), vo * 3);
    if (n) nor.set(n.array.subarray(0, p.count * 3), vo * 3);
    if (u) uv.set(u.array.subarray(0, p.count * 2), vo * 2);
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo; io += a.length; }
    else { for (let i = 0; i < p.count; i++) idx[io + i] = vo + i; io += p.count; }
    vo += p.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
/* world-space UVs: su metres per tile across, sv metres per tile up; the tile starts at (ox, oy, oz) */
function uvWorld(g, su, sv, oy = 0, ox = 0, oz = 0) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - ox, y = p.getY(i) - oy, z = p.getZ(i) - oz;
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (ny > 0.5) uv.setXY(i, x / su, -z / su);
    else if (nx > 0.5) uv.setXY(i, z / su, y / sv);
    else uv.setXY(i, x / su, y / sv);
  }
  uv.needsUpdate = true;
  return g;
}
class Batch {
  constructor(W, chunk = 96) { this.W = W; this.chunk = chunk; this.m = new Map(); }
  put(mat, g, o = {}) {
    g.computeBoundingBox(); const bb = g.boundingBox;
    const big = o.big || bb.max.x - bb.min.x > this.chunk * 1.5 || bb.max.z - bb.min.z > this.chunk * 1.5;
    const cx = Math.floor((bb.min.x + bb.max.x) / 2 / this.chunk), cz = Math.floor((bb.min.z + bb.max.z) / 2 / this.chunk);
    const k = mat.uuid + (o.cast === false ? '|n' : '|c') + (big ? '|big' : `|${cx},${cz}`);
    let e = this.m.get(k); if (!e) this.m.set(k, e = { mat, cast: o.cast !== false, list: [] });
    if (o.part) g._part = o.part;
    e.list.push(g); return g;
  }
  /* y is the bottom of the box (unless it is tipped over with rx/rz, then y is its centre) */
  box(mat, w, h, d, x, y, z, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y + (o.rx || o.rz ? 0 : h / 2), z);
    if (o.uv) uvWorld(g, o.uv[0], o.uv[1] || o.uv[0], o.uvy || 0, o.uvx || 0, o.uvz || 0);
    this.put(mat, g, o);
    if (o.col) { const b = g.boundingBox.clone(); this.W.boxes.push(b); }
    return g;
  }
  cyl(mat, rt, rb, h, x, y, z, seg = 10, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y + (o.rx || o.rz ? 0 : h / 2), z);
    this.put(mat, g, o); return g;
  }
  geo(mat, g, o = {}) { this.put(mat, g, o); return g; }
  plane(mat, x0, z0, x1, z1, y, tile = 4, o = {}) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(o.down ? Math.PI / 2 : -Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    uvWorld(g, tile, tile); this.put(mat, g, Object.assign({ cast: false }, o)); return g;
  }
  flush() {
    for (const e of this.m.values()) {
      const g = mergeGeos(e.list); const ms = new THREE.Mesh(g, e.mat);
      ms.castShadow = e.cast; ms.receiveShadow = true; ms.matrixAutoUpdate = false; ms.updateMatrix();
      this.W.scene.add(ms);
      for (const pg of e.list) if (pg._part) pg._part.pieces.push({ mesh: ms, vo: pg._vo, vc: pg._vc, io: pg._io, ic: pg._ic });
    }
    this.m.clear();
  }
}
/* the static colliders sorted into 16 m cells so physics only looks at what is nearby */
function buildBoxGrid(boxes, cell = 16) {
  const map = new Map(), key = (i, k) => i * 4096 + k;
  for (const b of boxes) {
    const i0 = Math.floor(b.min.x / cell), i1 = Math.floor(b.max.x / cell), k0 = Math.floor(b.min.z / cell), k1 = Math.floor(b.max.z / cell);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { let a = map.get(key(i, k)); if (!a) map.set(key(i, k), a = []); a.push(b); }
  }
  let stamp = 1;
  return {
    dyn: [],
    near(x, z, r = 2) {
      const out = []; stamp++;
      const i0 = Math.floor((x - r) / cell), i1 = Math.floor((x + r) / cell), k0 = Math.floor((z - r) / cell), k1 = Math.floor((z + r) / cell);
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const a = map.get(key(i, k)); if (a) for (const b of a) if (b._st !== stamp) { b._st = stamp; out.push(b); } }
      for (const b of this.dyn) out.push(b);
      return out;
    }
  };
}

/* ---------------- noise for the mountains ---------------- */
function hash2(x, z) { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }

/* ---------------- textures (kept in the shared cache so a world swap doesn't throw them away) ---------------- */
const OT = {
  get(k, w, h, fn, o) { const key = 'ow_' + k; return Tex._c[key] || (Tex._c[key] = Tex.make(w, h, fn, o)); },
  asph() {
    return this.get('asph', 512, 512, (g, w, h) => {
      g.fillStyle = '#45474a'; g.fillRect(0, 0, w, h);
      Tex.speckle(g, w, h, 12000, ['#37393c', '#505357', '#5c6064', '#3c3e41'], 1, 3, 0.7);
      const rr = mulberry32(3);
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(40,41,44,.45)'; g.fillRect(rr() * w, rr() * h, 50 + rr() * 110, 30 + rr() * 70); }
      g.strokeStyle = 'rgba(25,25,27,.55)'; g.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) { g.beginPath(); let x = rr() * w, y = rr() * h; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (rr() - 0.5) * 50; y += (rr() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 5; i++) { const gr = g.createRadialGradient(0, 0, 2, 0, 0, 40); gr.addColorStop(0, 'rgba(15,15,16,.35)'); gr.addColorStop(1, 'rgba(15,15,16,0)'); g.save(); g.translate(rr() * w, rr() * h); g.scale(1, 0.6); g.fillStyle = gr; g.fillRect(-40, -40, 80, 80); g.restore(); }
    });
  },
  side() {
    return this.get('side', 256, 256, (g, w, h) => {
      g.fillStyle = '#bab6ae'; g.fillRect(0, 0, w, h);
      Tex.speckle(g, w, h, 5000, ['#a9a59d', '#c6c2ba', '#b0aca4', '#9d9991'], 1, 2, 0.6);
      g.fillStyle = 'rgba(70,66,60,.55)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 128, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(128, 0, 2, h);
      const rr = mulberry32(8); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(60,55,50,.12)'; g.beginPath(); g.ellipse(rr() * w, rr() * h, 10 + rr() * 20, 6 + rr() * 12, rr() * 3, 0, TAU); g.fill(); }
    });
  },
  grass() { return this.get('grass', 256, 256, (g, w, h) => { g.fillStyle = '#5e8a3a'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 9000, ['#4c7a2e', '#6f9c45', '#7ea852', '#567f34', '#8aa85a'], 1, 3, 0.8); }); },
  dirt() { return this.get('dirt', 256, 256, (g, w, h) => { g.fillStyle = '#8b7d66'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 9000, ['#7a6c56', '#9a8c74', '#6d604c', '#a89a82'], 1, 3, 0.8); }); },
  lot() {
    return this.get('lot', 256, 256, (g, w, h) => {
      g.fillStyle = '#9b978f'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 7000, ['#8d8981', '#a8a49c', '#83807a'], 1, 3, 0.7);
      g.strokeStyle = 'rgba(60,58,54,.5)'; g.lineWidth = 1.2; const rr = mulberry32(11);
      for (let i = 0; i < 6; i++) { g.beginPath(); let x = rr() * w, y = rr() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rr() - 0.5) * 40; y += (rr() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    });
  },
  roof() { return this.get('roof', 256, 256, (g, w, h) => { g.fillStyle = '#8a8780'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 6000, ['#7a7770', '#999690', '#6c6a65'], 1, 3, 0.7); g.fillStyle = 'rgba(30,30,30,.3)'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 64 + 30, w, 3); }); },
  corr() {
    return this.get('corr', 128, 128, (g, w, h) => {
      for (let x = 0; x < w; x += 8) { g.fillStyle = '#9aa1a6'; g.fillRect(x, 0, 4, h); g.fillStyle = '#7d858b'; g.fillRect(x + 4, 0, 4, h); }
      const rr = mulberry32(2); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(140,80,40,.25)'; g.fillRect(rr() * w, rr() * h, 3 + rr() * 6, 10 + rr() * 30); }
    });
  },
  apt() {
    return this.get('apt', 256, 256, (g, w, h) => {
      g.fillStyle = '#f3f0e9'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 2000, ['#e4e0d6', '#d7d2c7', '#faf8f2'], 1, 3, 0.6);
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 12, w, 12);
      const x0 = 62, x1 = 194, y0 = 58, y1 = 170;
      g.fillStyle = '#e6e2da'; g.fillRect(x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 20);
      g.fillStyle = '#26323d'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0 + 4; y < y1 - 2; y += 11) { g.fillStyle = 'rgba(160,195,215,.35)'; g.fillRect(x0 + 2, y, x1 - x0 - 4, 5); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x0 + 2, y, x1 - x0 - 4, 1); }
      g.fillStyle = '#cfcac0'; g.fillRect((x0 + x1) / 2 - 2, y0, 4, y1 - y0);
      g.fillStyle = '#d6d1c6'; g.fillRect(x0 - 12, y1 + 6, x1 - x0 + 24, 9);
      const gr = g.createLinearGradient(0, y1 + 15, 0, h); gr.addColorStop(0, 'rgba(70,62,50,.2)'); gr.addColorStop(1, 'rgba(70,62,50,0)'); g.fillStyle = gr; g.fillRect(x0, y1 + 15, x1 - x0, h - y1 - 15);
    });
  },
  shop() {
    return this.get('shop', 256, 256, (g, w, h) => {
      g.fillStyle = '#eeebe3'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 1500, ['#dedad1', '#f8f6f0'], 1, 3, 0.5);
      const gr = g.createLinearGradient(0, 64, w, 236); gr.addColorStop(0, '#2b3a46'); gr.addColorStop(0.45, '#3f5666'); gr.addColorStop(0.5, '#6d8798'); gr.addColorStop(0.56, '#34495a'); gr.addColorStop(1, '#1f2b35');
      g.fillStyle = '#b9bdc0'; g.fillRect(14, 58, w - 28, 182); g.fillStyle = gr; g.fillRect(20, 64, w - 40, 170);
      g.fillStyle = '#b9bdc0'; g.fillRect(w / 2 - 3, 64, 6, 170);
      g.fillStyle = '#8c877d'; g.fillRect(0, 238, w, 18);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(40, 234); g.lineTo(110, 64); g.lineTo(140, 64); g.lineTo(70, 234); g.fill();
    });
  },
  ware() {
    return this.get('ware', 256, 256, (g, w, h) => {
      for (let x = 0; x < w; x += 8) { g.fillStyle = '#b4b9bd'; g.fillRect(x, 0, 5, h); g.fillStyle = '#979da2'; g.fillRect(x + 5, 0, 3, h); }
      g.fillStyle = '#5f666c'; g.fillRect(44, 92, 168, 164);
      for (let y = 96; y < h; y += 7) { g.fillStyle = '#8a9096'; g.fillRect(48, y, 160, 4); g.fillStyle = '#737a80'; g.fillRect(48, y + 4, 160, 3); }
      const rr = mulberry32(5); for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(130,70,30,.22)'; g.fillRect(rr() * w, rr() * 60, 3 + rr() * 5, 20 + rr() * 70); }
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 10, w, 10);
    });
  },
  house() {
    return this.get('house', 256, 256, (g, w, h) => {
      for (let y = 0; y < h; y += 16) { g.fillStyle = '#f5f1e7'; g.fillRect(0, y, w, 16); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, y + 13, w, 3); }
      Tex.speckle(g, w, h, 900, ['#e8e2d4', '#fffdf6'], 1, 2, 0.5);
      const x0 = 72, x1 = 184, y0 = 54, y1 = 150;
      g.fillStyle = '#ffffff'; g.fillRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
      g.fillStyle = '#2a3540'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0 + 3; y < y1 - 2; y += 10) { g.fillStyle = 'rgba(175,205,220,.45)'; g.fillRect(x0 + 2, y, x1 - x0 - 4, 5); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x0 + 2, y, x1 - x0 - 4, 1); }
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
    });
  },
  tower() {
    return this.get('tower', 128, 128, (g, w, h) => {
      g.fillStyle = '#8e9aa3'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.fillStyle = (x * 7 + y * 3) % 5 === 0 ? '#c9d6de' : '#5d6d79'; g.fillRect(x + 2, y + 3, 12, 10); }
    });
  },
  chain() {
    return this.get('chain', 64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(200,205,208,1)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.moveTo(-w / 2, h / 2); g.lineTo(w / 2, -h / 2); g.stroke();
    });
  },
  wood() {
    return this.get('wood', 256, 256, (g, w, h) => {
      const rr = mulberry32(4);
      for (let y = 0; y < h; y += 32) { const c = ['#b07a46', '#a46e3c', '#bb8650', '#9c6636'][(y / 32) % 4]; g.fillStyle = c; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 31, w, 1); const off = rr() * w; g.fillRect(off, y, 1, 32); }
      Tex.speckle(g, w, h, 1500, ['#8a5a2e', '#c99a64'], 1, 3, 0.25);
    });
  },
  tile() {
    return this.get('tile', 128, 128, (g, w, h) => {
      g.fillStyle = '#e9e6df'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c4bfb5'; for (let i = 0; i <= 2; i++) { g.fillRect(i * 64 - 1, 0, 2, h); g.fillRect(0, i * 64 - 1, w, 2); }
      Tex.speckle(g, w, h, 400, ['#dcd8d0', '#f4f2ed'], 1, 2, 0.6);
    });
  },
  shelf() {
    return this.get('shelf', 256, 256, (g, w, h) => {
      g.fillStyle = '#e2e2de'; g.fillRect(0, 0, w, h);
      const cols = ['#d9483b', '#f1c40f', '#3498db', '#2ecc71', '#e67e22', '#9b59b6', '#ecf0f1', '#1abc9c', '#c0392b', '#2c3e50'];
      const rr = mulberry32(21);
      for (let row = 0; row < 4; row++) {
        const y = row * 64; g.fillStyle = '#bdbdb8'; g.fillRect(0, y + 58, w, 6);
        let x = 2; while (x < w - 6) { const pw = 10 + rr() * 16, ph = 22 + rr() * 30; g.fillStyle = cols[(rr() * cols.length) | 0]; g.fillRect(x, y + 58 - ph, pw - 2, ph); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 2, y + 62 - ph, pw - 6, 4); x += pw; }
      }
    });
  },
  fridge() {
    return this.get('fridge', 256, 256, (g, w, h) => {
      g.fillStyle = '#dff3ff'; g.fillRect(0, 0, w, h);
      const rr = mulberry32(31), cols = ['#e74c3c', '#2ecc71', '#f39c12', '#3498db', '#ecf0f1', '#8e44ad', '#16a085'];
      for (let row = 0; row < 5; row++) { const y = row * 51; g.fillStyle = '#9fb3bf'; g.fillRect(0, y + 48, w, 3); for (let x = 4; x < w - 8; x += 13) { g.fillStyle = cols[(rr() * cols.length) | 0]; g.fillRect(x, y + 14 + rr() * 6, 9, 34); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 2, y + 18, 2, 20); } }
      g.fillStyle = '#7f8c8d'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 4, h);
    });
  },
  sketch() {
    return this.get('sketch', 512, 200, (g, w, h) => {
      g.fillStyle = '#f2ead8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3a3330'; g.lineWidth = 2; g.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const cx = 52 + i * 102; g.fillStyle = '#fbf7ec'; g.fillRect(cx - 44, 10, 88, 180); g.strokeRect(cx - 44, 10, 88, 180);
        g.beginPath(); g.arc(cx, 38, 9, 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(cx, 47); g.lineTo(cx - 4, 90); g.moveTo(cx, 47); g.lineTo(cx + 4, 90); g.stroke();
        g.fillStyle = ['#b3122a', '#5b2367', '#1f6f8b', '#c9a227', '#141414'][i]; g.globalAlpha = 0.55;
        g.beginPath(); g.moveTo(cx - 12, 55); g.lineTo(cx + 12, 55); g.lineTo(cx + 26 + i * 3, 150); g.lineTo(cx - 26 - i * 3, 150); g.closePath(); g.fill(); g.globalAlpha = 1; g.stroke();
        g.beginPath(); g.moveTo(cx - 6, 150); g.lineTo(cx - 8, 182); g.moveTo(cx + 6, 150); g.lineTo(cx + 8, 182); g.stroke();
      }
    });
  },
  poster(k, text, bg, fg) { return this.get('poster_' + k, 256, 360, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = "900 64px 'Dela Gothic One', Impact"; g.textAlign = 'center'; const L = text.split('\n'); L.forEach((s, i) => g.fillText(s, w / 2, h / 2 - (L.length - 1) * 36 + i * 72 + 20)); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); }); },
  sky() {
    return this.get('sky', 8, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#2f6fae'); gr.addColorStop(0.32, '#5b9ad0'); gr.addColorStop(0.47, '#a9cde3'); gr.addColorStop(0.5, '#d4e5ee'); gr.addColorStop(0.53, '#c7dbe6'); gr.addColorStop(1, '#9fb7c4');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, { repeat: false });
  },
  cloud() {
    return this.get('cloud', 256, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); const rr = mulberry32(17);
      for (let i = 0; i < 26; i++) { const x = 40 + rr() * (w - 80), y = 50 + rr() * 40, r = 18 + rr() * 30; const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    }, { repeat: false });
  }
};

/* ---------------- the road layout ---------------- */
const OAHU = {
  HW: 6, SWB: 3, SLAB: 0.15, LANE: 2.2, PARK: 4.85,
  ROADS: [
    { name: 'Middle St', x: -150, z0: -150, z1: 90 }, { name: 'Kalihi St', x: -90, z0: -150, z1: 90 }, { name: 'Mokauea St', x: -30, z0: -150, z1: 90 },
    { name: 'Gulick Ave', x: 30, z0: -150, z1: 90 }, { name: 'Puuhale Rd', x: 90, z0: -150, z1: 90 }, { name: 'Waiakamilo Rd', x: 150, z0: -150, z1: 90 },
    { name: 'Kalihi Kai Rd', x: 210, z0: -150, z1: 90 }, { name: 'Sand Island Rd', x: 270, z0: -150, z1: 90 },
    { name: 'Aolele St', x: -222, z0: 30, z1: 116 },
    { name: 'Kam IV Rd', z: -150, x0: -150, x1: 270 }, { name: 'School St', z: -90, x0: -150, x1: 270 }, { name: 'King St', z: -30, x0: -150, x1: 270 },
    { name: 'Dillingham Blvd', z: 30, x0: -326, x1: 270 }, { name: 'Nimitz Hwy', z: 90, x0: -222, x1: 270 }
  ]
};
function oahuRoadAt(x, z) {
  for (const r of OAHU.ROADS) {
    if (r.x != null) { if (Math.abs(x - r.x) < OAHU.HW + 0.5 && z > r.z0 - 6 && z < r.z1 + 6) return r.name; }
    else if (Math.abs(z - r.z) < OAHU.HW + 0.5 && x > r.x0 - 6 && x < r.x1 + 6) return r.name;
  }
  return null;
}
function buildRoadNet() {
  const nodes = [], byKey = new Map();
  const node = (x, z) => { const k = x + ',' + z; let n = byKey.get(k); if (!n) { n = { id: nodes.length, x, z, edges: [] }; nodes.push(n); byKey.set(k, n); } return n; };
  const ns = OAHU.ROADS.filter(r => r.x != null), ew = OAHU.ROADS.filter(r => r.z != null);
  for (const a of ns) for (const b of ew) if (b.x0 <= a.x && a.x <= b.x1 && a.z0 <= b.z && b.z <= a.z1) node(a.x, b.z);
  for (const r of OAHU.ROADS) { if (r.x != null) { node(r.x, r.z0); node(r.x, r.z1); } else { node(r.x0, r.z); node(r.x1, r.z); } }
  const edges = [];
  for (const r of OAHU.ROADS) {
    const on = nodes.filter(n => r.x != null ? (n.x === r.x && n.z >= r.z0 && n.z <= r.z1) : (n.z === r.z && n.x >= r.x0 && n.x <= r.x1));
    on.sort((p, q) => r.x != null ? p.z - q.z : p.x - q.x);
    for (let i = 0; i + 1 < on.length; i++) {
      const a = on[i], b = on[i + 1], e = { id: edges.length, a, b, name: r.name, axis: r.x != null ? 'ns' : 'ew', len: Math.hypot(b.x - a.x, b.z - a.z) };
      edges.push(e); a.edges.push(e); b.edges.push(e);
    }
  }
  // four-way junctions get signals; T-junctions are stop-controlled on the stem road
  for (const n of nodes) {
    n.light = n.edges.length >= 4; n.stop = n.edges.length === 3;
    if (n.stop) for (const e of n.edges) if (n.edges.filter(o => o.axis === e.axis).length === 1) { if (e.a === n) e.stemA = true; else e.stemB = true; }
  }
  return { nodes, edges, byKey, at(x, z) { return byKey.get(x + ',' + z); }, nearest(x, z) { let best = null, bd = 1e9; for (const n of nodes) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } } return best; } };
}

/* ======================================================================
   buildOahu
   ====================================================================== */
function buildOahu() {
  const W = newWorld({ bg: '#a9cde3', kind: 'oahu' });
  const S = W.scene;
  S.fog = new THREE.Fog('#c4d8e4', 180, 1700);
  W.bounds = { minX: -332, maxX: 476, minZ: -158, maxZ: 123.4 };
  const B = new Batch(W);
  const rr = mulberry32(20261204);
  const rf = (a, b) => a + rr() * (b - a), ri = (a, b) => a + Math.floor(rr() * (b - a + 1)), rp = a => a[Math.floor(rr() * a.length)];
  const { HW, SWB, SLAB } = OAHU;
  W.map = { roads: [], blds: [], pois: [], blocks: [] };
  W.rings = []; W.parking = []; W.lotSpots = []; W.fixedCars = []; W.locs = []; W.ints = []; W.doors = []; W.explodables = []; W.smash = [];
  W.shops = []; OahuShops.reset();
  // one warm light follows you between shop interiors (built now at zero, so turning it up never recompiles shaders)
  W.shopLight = point(W, '#fff1dc', 0, V3(0, -40, 0), 14, 1.4);
  const col = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.Box3(V3(Math.min(x0, x1), y0, Math.min(z0, z1)), V3(Math.max(x0, x1), y1, Math.max(z0, z1))); W.boxes.push(b); return b; };
  /* breakable street furniture: each remembers its batched pieces, so it can be hidden in place and thrown as a real object */
  W.props = []; W.wireSpans = [];
  const prop = (kind, x, z, o = {}) => { const P = Object.assign({ kind, x, z, y0: SLAB, h: 2, r: 0.2, mass: 30, brk: 3, pieces: [], alive: true, box: null }, o); W.props.push(P); return P; };
  const propBox = (P, hw, hd = hw) => { const b = col(P.x - hw, P.y0, P.z - hd, P.x + hw, P.y0 + P.h, P.z + hd); b.prop = P; P.box = b; return b; };

  /* ---------- materials ---------- */
  const std = (c, r = 0.9, m = 0, o) => MAT.std(c, r, m, o);
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const M = {
    asph: std('#ffffff', 0.95, 0, { map: OT.asph() }),
    side: std('#ffffff', 0.92, 0, { map: OT.side() }),
    grass: std('#ffffff', 1, 0, Object.assign({ map: OT.grass() }, off)),
    dirt: std('#ffffff', 1, 0, Object.assign({ map: OT.dirt() }, off)),
    lot: std('#ffffff', 0.95, 0, Object.assign({ map: OT.lot() }, off)),
    tarmac: std('#9a9a96', 0.95, 0, Object.assign({ map: OT.asph() }, off)),
    roof: std('#ffffff', 0.95, 0, { map: OT.roof() }),
    corr: std('#ffffff', 0.55, 0.35, { map: OT.corr() }),
    corrG: std('#7fa08a', 0.55, 0.35, { map: OT.corr() }),
    corrR: std('#b07a62', 0.55, 0.35, { map: OT.corr() }),
    white: std('#f2f0ea', 0.7), trim: std('#ffffff', 0.6), dark: std('#2a2c30', 0.6, 0.3), black: std('#141518', 0.5, 0.3),
    metal: std('#9aa0a6', 0.45, 0.75), chrome: std('#d6dadd', 0.2, 1), pole: std('#6e5641', 0.95), conc: std('#aaa69e', 0.95), concD: std('#7d7a74', 0.95),
    glass: std('#86a9bd', 0.05, 0.5, { transparent: true, opacity: 0.28, depthWrite: false }),
    dglass: std('#1d2832', 0.08, 0.7),
    mark: new THREE.MeshStandardMaterial(Object.assign({ color: '#eeece4', roughness: 0.8 }, off)),
    yel: new THREE.MeshStandardMaterial(Object.assign({ color: '#e2b93c', roughness: 0.8 }, off)),
    chain: new THREE.MeshStandardMaterial({ map: OT.chain(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.6 }),
    leaf: std('#3d7a33', 0.85, 0, { side: THREE.DoubleSide }), trunk: std('#7a6040', 0.95), canopy: std('#4b8a3a', 0.95), canopy2: std('#3c7430', 0.95),
    wood: std('#ffffff', 0.7, 0, { map: OT.wood() }), woodD: std('#5a3a22', 0.7), tile: std('#ffffff', 0.5, 0, { map: OT.tile() }),
    charcoal: std('#26262a', 0.55, 0.15), drywall: std('#f3efe7', 0.9), gold: std('#c9a227', 0.3, 1),
    tire: std('#151515', 0.85), red: std('#b8302a', 0.6), yellowP: std('#e8b923', 0.55), blueP: std('#2a5fa8', 0.55), cardboard: std('#b08a5a', 0.95),
    water: std('#2a7598', 0.22, 0.15), emWarm: MAT.basic('#fff1d2'), emCool: MAT.basic('#eaf6ff'), shelf: std('#ffffff', 0.7, 0, { map: OT.shelf() }),
    fridge: MAT.basic('#ffffff', { map: OT.fridge() }), sketch: std('#ffffff', 0.9, 0, { map: OT.sketch() }), dumpster: std('#2f5d3a', 0.7, 0.2)
  };
  M.emWarm.toneMapped = false; M.emCool.toneMapped = false;
  W.M = M; W.lampHeads = [];
  const facCache = {};
  const TILE = { apt: [4, 3.4], shop: [5, 4.2], ware: [6, 6.5], house: [3.5, 3.15], tower: [8, 8] };
  const fac = (k, c) => facCache[k + c] || (facCache[k + c] = std(c, 0.9, 0, { map: OT[k]() }));

  /* ---------- sky, light, sea ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2900, 32, 16), new THREE.MeshBasicMaterial({ map: OT.sky(), side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  sky.renderOrder = -10; S.add(sky); W.sky = sky;
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: '#fff8e6', fog: false, toneMapped: false, transparent: true, opacity: 0.95 }));
  sunDisc.position.set(1400, 1700, 900).normalize().multiplyScalar(2700); sunDisc.lookAt(0, 0, 0); S.add(sunDisc); W.sunDisc = sunDisc;
  S.add(W.hemi = new THREE.HemisphereLight('#d8ecff', '#6d6650', 0.72));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.35);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  sun.position.set(70, 120, 45); S.add(sun, sun.target); W.sun = sun; W.sunOff = V3(70, 120, 45);
  // sea, harbour water under everything; the land sits on top
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), M.water); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.9; sea.receiveShadow = true; S.add(sea);

  /* ---------- the ground ---------- */
  B.plane(M.asph, -336, -175, 1700, 126, 0, 9, { big: true });
  B.plane(std('#ffffff', 1, 0, { map: OT.grass() }), -470, -175, -336, 126, 0, 8, { big: true });
  B.plane(std('#ffffff', 1, 0, { map: OT.grass() }), -900, -175, 1700, -158.2, 0.02, 8, { big: true });
  // sea wall along the south shore and the harbour edge to the west
  B.box(M.conc, 2200, 2.0, 2.0, 600, -1.1, 125.0, { uv: [4, 4], big: true, cast: false });
  B.box(M.conc, 2, 2.0, 302, -471, -1.1, -24, { uv: [4, 4], cast: false });
  // edges of the playable area: retaining wall north, sound wall east, airport fence west, sea rail south
  B.box(M.concD, 820, 2.4, 1.2, 72, 0, -159.4, { uv: [4, 2.4], col: true });
  B.box(M.conc, 1.4, 5.2, 300, 477.2, 0, -16, { uv: [4, 5.2], col: true });

  /* ---------- road network, markings, crosswalks ---------- */
  const net = buildRoadNet(); W.net = net;
  for (const e of net.edges) W.map.roads.push([e.a.x, e.a.z, e.b.x, e.b.z]);
  const mk = (x0, z0, x1, z1, mat, y = 0.004) => B.box(mat, Math.abs(x1 - x0) || 0.12, 0.02, Math.abs(z1 - z0) || 0.12, (x0 + x1) / 2, y, (z0 + z1) / 2, { cast: false });
  for (const e of net.edges) {
    const ga = e.a.edges.length >= 2 ? 9.5 : 2, gb = e.b.edges.length >= 2 ? 9.5 : 2;
    if (e.axis === 'ns') {
      const x = e.a.x, z0 = e.a.z + ga, z1 = e.b.z - gb; if (z1 <= z0) continue;
      mk(x - 0.17, z0, x - 0.17, z1, M.yel); mk(x + 0.17, z0, x + 0.17, z1, M.yel);
      mk(x - 3.95, z0, x - 3.95, z1, M.mark); mk(x + 3.95, z0, x + 3.95, z1, M.mark);
    } else {
      const z = e.a.z, x0 = e.a.x + ga, x1 = e.b.x - gb; if (x1 <= x0) continue;
      mk(x0, z - 0.17, x1, z - 0.17, M.yel); mk(x0, z + 0.17, x1, z + 0.17, M.yel);
      mk(x0, z - 3.95, x1, z - 3.95, M.mark); mk(x0, z + 3.95, x1, z + 3.95, M.mark);
    }
  }
  // zebra crossings + stop lines at the signalised junctions
  for (const n of net.nodes) {
    if (!n.light && !n.stop) continue;
    for (const e of n.edges) {
      const o = e.a === n ? e.b : e.a, dx = Math.sign(o.x - n.x), dz = Math.sign(o.z - n.z);
      if (n.stop && !(e.a === n ? e.stemA : e.stemB)) continue;
      for (let s = -5.2; s <= 5.2; s += 1.04) {
        if (dx) B.box(M.mark, 2.6, 0.02, 0.5, n.x + dx * 7.6, 0.004, n.z + s, { cast: false });
        else B.box(M.mark, 0.5, 0.02, 2.6, n.x + s, 0.004, n.z + dz * 7.6, { cast: false });
      }
      // stop line across the incoming lane (traffic drives on the right of its direction of travel)
      if (dx) B.box(M.mark, 0.45, 0.02, 4.2, n.x + dx * 9.4, 0.004, n.z - dx * 2.2, { cast: false });
      else B.box(M.mark, 4.2, 0.02, 0.45, n.x + dz * 2.2, 0.004, n.z + dz * 9.4, { cast: false });
    }
  }

  /* ---------- blocks ---------- */
  const XR = [-150, -90, -30, 30, 90, 150, 210, 270], ZR = [-150, -90, -30, 30, 90];
  const blocks = [];
  for (let i = 0; i < XR.length - 1; i++) for (let j = 0; j < 4; j++) {
    // the new east side: Kalihi Kai mixes houses and shops, Sand Island is more commercial
    const kind = i >= 5 ? [['mix', 'res', 'com', 'ind'], ['com', 'mix', 'com', 'ind']][i - 5][j] : ['res', 'mix', 'com', 'ind'][j];
    const b = { x0: XR[i] + HW, x1: XR[i + 1] - HW, z0: ZR[j] + HW, z1: ZR[j + 1] - HW, i, j, kind };
    blocks.push(b);
  }
  blocks.push({ x0: -216, x1: 264, z0: 96, z1: 123, kind: 'shore', id: 'shore' });
  // the Naza Space Center campus, east of Sand Island Rd
  blocks.push({ x0: 276, x1: 474, z0: -156, z1: 121, kind: 'naza', id: 'naza' });
  blocks.push({ x0: -216, x1: -156, z0: 36, z1: 84, kind: 'rental', id: 'rental' });
  blocks.push({ x0: -332, x1: -156, z0: -158, z1: 24, kind: 'airind', id: 'airind' });
  blocks.push({ x0: -332, x1: -228, z0: 36, z1: 123, kind: 'airport', id: 'airport' });
  blocks.push({ x0: -216, x1: -156, z0: -158, z1: -156, kind: 'none', id: 'none' });
  const blockAt = (i, j) => blocks.find(b => b.i === i && b.j === j);
  for (const b of blocks) {
    if (b.kind === 'none') continue;
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    B.box(M.side, w, SLAB, d, (b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2, { uv: [3, 3], cast: false });
    col(b.x0, 0, b.z0, b.x1, SLAB, b.z1);
    W.map.blocks.push([b.x0, b.z0, b.x1, b.z1, b.kind]);
    const ring = [{ x: b.x0 + 1.5, z: b.z0 + 1.5 }, { x: b.x1 - 1.5, z: b.z0 + 1.5 }, { x: b.x1 - 1.5, z: b.z1 - 1.5 }, { x: b.x0 + 1.5, z: b.z1 - 1.5 }];
    if (b.kind !== 'airport' && b.kind !== 'airind') W.rings.push({ pts: ring, kind: b.kind, b });
  }
  W.blocks = blocks;
  // airport curb walk and the industrial lot's road side
  W.rings.push({ pts: [{ x: -228.7, z: 38 }, { x: -228.7, z: 121 }, { x: -228.9, z: 121 }, { x: -228.9, z: 38 }], kind: 'airport' });
  W.rings.push({ pts: [{ x: -330, z: 22.5 }, { x: -157.5, z: 22.5 }, { x: -157.5, z: -150 }, { x: -158.5, z: -150 }, { x: -158.5, z: 21.5 }, { x: -330, z: 21.5 }], kind: 'airind' });

  /* ---------- props: helpers ---------- */
  const SL = SLAB;
  const roofStuff = (x0, z0, x1, z1, y) => {
    const n = ri(0, 3);
    for (let k = 0; k < n; k++) { const x = rf(x0 + 1.5, x1 - 1.5), z = rf(z0 + 1.5, z1 - 1.5); if (rr() < 0.5) B.box(M.metal, 1.4, 1.0, 1.1, x, y, z); else B.cyl(M.white, 0.9, 0.9, 1.8, x, y, z, 12); }
  };
  const bldg = (x0, z0, x1, z1, h, tex, color, o = {}) => {
    const y0 = o.y0 != null ? o.y0 : SL, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = TILE[tex];
    B.box(fac(tex, color), w, h, d, cx, y0, cz, { uv: t, uvy: y0, uvx: x0, uvz: z0 });
    if (o.col !== false) { const cb = col(x0, y0, z0, x1, y0 + h, z1); cb.bld = color; }
    if (o.roof !== false) { B.box(M.roof, w + 0.3, 0.3, d + 0.3, cx, y0 + h, cz, { uv: [8, 8] }); if (o.stuff !== false) roofStuff(x0, z0, x1, z1, y0 + h + 0.3); }
    if (o.map !== false) W.map.blds.push([x0, z0, x1, z1]);
  };
  const signs = [];
  const sign = (text, x, y, z, ry, wid, o = {}) => {
    const t = Tex.label(text, { size: o.size || 60, color: o.color || '#ffffff', bg: o.bg, pad: o.pad || 28, font: o.font || "'Dela Gothic One', sans-serif", weight: o.weight, stroke: o.stroke, glow: o.glowC });
    if (o.maxH && wid / t.aspect > o.maxH) wid = o.maxH * t.aspect;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, wid / t.aspect), new THREE.MeshBasicMaterial({ map: t, transparent: !o.bg, toneMapped: !o.glow, fog: true }));
    if (o.glow) m.material.color.setScalar(o.glow);
    m.position.set(x, y, z); m.rotation.y = ry; S.add(m); signs.push(m); return m;
  };
  const SHOPS = [['ONO PLATE LUNCH', '#c0392b'], ['KALIHI NAILS & SPA', '#d35d9a'], ['ISLAND CELLULAR', '#2a6fb0'], ["MAMA'S MANAPUA", '#b5651d'], ['KAM BOWL SAIMIN', '#8e2b2b'], ['808 LAUNDROMAT', '#1f8a8a'],
    ['ALOHA PAWN', '#3d3d3d'], ['LUCKY TEN TAILOR', '#6b3fa0'], ['POKE STOP', '#127a5a'], ['KALIHI FLORIST', '#4a8a2a'], ['FOREVER GOLD JEWELRY', '#9a7b1a'], ['HALE BARBERSHOP', '#2c3e50'], ['DA KINE MART', '#a0522d'], ['PALAMA BAKERY', '#c27c3a']];
  let shopI = 0;
  const shopFront = (x0, x1, zF, face, y0, color) => {
    const [name, c] = SHOPS[shopI++ % SHOPS.length];
    const dir = face === 's' ? 1 : -1, cx = (x0 + x1) / 2, w = Math.min(x1 - x0 - 1.5, 8);
    sign(name, cx, y0 + 3.62, zF + dir * 0.06, face === 's' ? 0 : Math.PI, w, { bg: c, size: 54, pad: 22, maxH: 0.95 });
    // awning, sloping down away from the wall
    B.box(awnM[c] || (awnM[c] = std(c, 0.85)), x1 - x0 - 0.6, 0.12, 1.7, cx, y0 + 3.0, zF + dir * 0.85, { rx: dir * 0.22, cast: true });
  };
  const awnM = {};
  // everything shops.js needs to build a walk-in shop
  const SK = { W, B, M, SL, col, sign, std, rf, bldg, roofStuff, awn: c => awnM[c] || (awnM[c] = std(c, 0.85)) };
  const PAL_APT = ['#efe6d2', '#9fc9c0', '#e8b39a', '#c7c4bd', '#e9d28a', '#a9bfd6', '#d7b8c9', '#bfd3a8'];
  const PAL_HOUSE = ['#cfe7dc', '#f2e2b8', '#d9e6f2', '#f0cfc0', '#e1ead0', '#ffffff'];
  // trees
  const tree = (x, z, s = 1, o = {}) => {
    const P = prop('tree', x, z, { h: 5.5 * s, r: 0.24 * s, mass: 260 * s, brk: 12.5 });
    B.cyl(M.trunk, 0.16 * s, 0.24 * s, 3.2 * s, x, SL, z, 7, { part: P });
    for (let k = 0; k < 4; k++) { const g = new THREE.IcosahedronGeometry(rf(1.6, 2.3) * s, 0); g.translate(x + rf(-1.3, 1.3) * s, SL + (3.4 + rf(0, 1.4)) * s, z + rf(-1.3, 1.3) * s); B.geo(k % 2 ? M.canopy : M.canopy2, g, { part: P }); }
    if (o.col !== false) { const b = col(x - 0.25, SL, z - 0.25, x + 0.25, SL + 3, z + 0.25); b.prop = P; P.box = b; }
  };
  const _o = new THREE.Object3D();
  const palmB = (x, z, h = 8, seed = 1, y0 = SL) => {
    const r2 = mulberry32(seed); let p = V3(0, 0, 0); const lean = V3(r2() - 0.5, 0, r2() - 0.5).multiplyScalar(0.25);
    const P = prop('palm', x, z, { y0, h: h + 1.5, r: 0.19, mass: 320, brk: 15 });
    for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(0.15 - i * 0.008, 0.19 - i * 0.008, h / 6, 7); p = p.clone().add(V3(lean.x * i * 0.3, h / 6, lean.z * i * 0.3)); g.translate(x + p.x, y0 + p.y - h / 12, z + p.z); B.geo(M.trunk, g, { part: P }); }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + r2(); const g = new THREE.PlaneGeometry(0.7, 3.2, 1, 5), pp = g.attributes.position;
      for (let k = 0; k < pp.count; k++) { const yy = pp.getY(k); pp.setZ(k, -Math.pow((yy + 1.6) / 3.2, 2) * 1.4); pp.setX(k, pp.getX(k) * (1 - Math.abs(yy) / 2.2)); }
      g.computeVertexNormals();
      _o.position.set(x + p.x, y0 + p.y, z + p.z); _o.rotation.set(-1.1, a, 0, 'YXZ'); _o.updateMatrix(); _o.translateY(1.5); _o.updateMatrix();
      g.applyMatrix4(_o.matrix); B.geo(M.leaf, g, { part: P });
    }
    const b = col(x - 0.2, y0, z - 0.2, x + 0.2, y0 + h, z + 0.2); b.prop = P; P.box = b;
  };
  // chain-link fence (axis-aligned), with posts and a top rail
  const fence = (x0, z0, x1, z1, h = 2.1, y0 = SL) => {
    const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.2) return;
    const along = x1 !== x0;
    const g = new THREE.PlaneGeometry(L, h); if (!along) g.rotateY(Math.PI / 2);
    g.translate((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (along ? p.getX(i) : p.getZ(i)) / 0.7, (p.getY(i) - y0) / 0.7);
    B.geo(M.chain, g, { cast: false });
    const n = Math.max(1, Math.round(L / 3));
    for (let k = 0; k <= n; k++) { const t = k / n; B.cyl(M.metal, 0.04, 0.04, h + 0.05, lerp(x0, x1, t), y0, lerp(z0, z1, t), 6); }
    B.cyl(M.metal, 0.03, 0.03, L, (x0 + x1) / 2, y0 + h, (z0 + z1) / 2, 6, along ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 });
    const fb = col(Math.min(x0, x1) - 0.06, y0, Math.min(z0, z1) - 0.06, Math.max(x0, x1) + 0.06, y0 + h, Math.max(z0, z1) + 0.06);
    fb.fence = true; (W.fences || (W.fences = [])).push(fb);   // fast runners vault these (streetcrime.js)
  };
  // axis-aligned wall slab between two points (thickness t)
  const wall = (x0, z0, x1, z1, y0, y1, mat, t = 0.25, o = {}) => {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    if (L < 0.01) return;
    const w = along ? L : t, d = along ? t : L, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    B.box(mat, w, y1 - y0, d, cx, y0, cz, { uv: o.uv || [2, 2], uvy: y0, cast: o.cast });
    if (o.col !== false) col(cx - w / 2, y0, cz - d / 2, cx + w / 2, y1, cz + d / 2);
  };
  const glassPane = (x0, z0, x1, z1, y0, y1, o = {}) => {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(along ? L : 0.05, y1 - y0, along ? 0.05 : L), M.glass); m.position.set(cx, (y0 + y1) / 2, cz); m.renderOrder = 2; S.add(m);
    if (o.col !== false) {
      const gb = col(cx - (along ? L / 2 : 0.06), y0, cz - (along ? 0.06 : L / 2), cx + (along ? L / 2 : 0.06), y1, cz + (along ? 0.06 : L / 2));
      // breakable (streetcrime.js)
      (W.panes || (W.panes = [])).push({ m, box: gb, along, L, h: y1 - y0, c: V3(cx, (y0 + y1) / 2, cz), shop: null, hp: 5 });
    }
    return m;
  };
  const counter = (x0, z0, x1, z1, h, mat, top) => { B.box(mat, x1 - x0, h, z1 - z0, (x0 + x1) / 2, SL, (z0 + z1) / 2, { col: true }); if (top) B.box(top, x1 - x0 + 0.06, 0.05, z1 - z0 + 0.06, (x0 + x1) / 2, SL + h, (z0 + z1) / 2); };
  const crateB = (x, z, s, y = SL, mat = M.cardboard) => B.box(mat, s, s * 0.8, s, x, y, z, { ry: rf(-0.3, 0.3) });
  const loc = (name, x0, z0, x1, z1, o = {}) => W.locs.push(Object.assign({ name, x0, z0, x1, z1 }, o));
  const poi = (x, z, label, color, icon) => W.map.pois.push({ x, z, label, color, icon });
  const int = (o) => { W.ints.push(o); return o; };
  const parkSpot = (x, z, yaw, o = {}) => W.lotSpots.push(Object.assign({ x, z, yaw }, o));

  /* ---------- generic block fillers ---------- */
  const resBlock = (b, skip = {}) => {
    const ix0 = b.x0 + SWB, ix1 = b.x1 - SWB, iz0 = b.z0 + SWB, iz1 = b.z1 - SWB;
    B.plane(M.grass, ix0, iz0, ix1, iz1, SL + 0.002, 6);
    const lw = (ix1 - ix0) / 3;
    for (const side of ['n', 's']) for (let k = 0; k < 3; k++) {
      if (skip[side + k]) continue;
      const lx0 = ix0 + k * lw, lx1 = lx0 + lw, hw = rf(8.5, 10), hd = rf(8, 9.5), set = rf(4.5, 6.5);
      const hx0 = lx0 + rf(0.6, 1.2), hx1 = hx0 + hw;
      const hz0 = side === 'n' ? iz0 + set : iz1 - set - hd, hz1 = hz0 + hd;
      house(hx0, hz0, hx1, hz1, rp(PAL_HOUSE), rr() < 0.5 ? M.corrG : rr() < 0.5 ? M.corrR : M.corr);
      // driveway + parked car
      const dx0 = hx1 + 0.6, dx1 = Math.min(lx1 - 0.4, dx0 + 2.8);
      if (dx1 - dx0 > 2.4) {
        const dz0 = side === 'n' ? iz0 : hz1 - 4, dz1 = side === 'n' ? hz0 + 4 : iz1;
        B.plane(M.lot, dx0, dz0, dx1, dz1, SL + 0.004, 4);
        if (rr() < 0.6) parkSpot((dx0 + dx1) / 2, side === 'n' ? iz0 + 3.2 : iz1 - 3.2, side === 'n' ? Math.PI : 0, { kind: 'drive' });
      }
      // a low fence along the front and a tree out back
      const fz = side === 'n' ? iz0 + 0.3 : iz1 - 0.3;
      if (rr() < 0.7) { fence(lx0 + 0.2, fz, hx0 + 1.5, fz, 1.1); fence(hx0 + 2.8, fz, Math.max(hx0 + 2.9, dx0 - 0.2), fz, 1.1); }
      if (rr() < 0.75) tree(rf(lx0 + 2, lx1 - 2), side === 'n' ? rf(hz1 + 2.5, hz1 + 5) : rf(hz0 - 5, hz0 - 2.5), rf(0.8, 1.15));
    }
  };
  const house = (x0, z0, x1, z1, color, roofM) => {
    const h = 3.1, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y0 = SL;
    B.box(M.concD, w + 0.2, 0.35, d + 0.2, cx, y0, cz);
    B.box(fac('house', color), w, h, d, cx, y0 + 0.35, cz, { uv: TILE.house, uvy: y0 + 0.35, uvx: x0, uvz: z0 });
    col(x0, y0, z0, x1, y0 + h + 0.35, z1);
    gable(x0, z0, x1, z1, y0 + 0.35 + h, roofM, fac('house', color));
    W.map.blds.push([x0, z0, x1, z1]);
  };
  // gable roof with the ridge along x
  const gable = (x0, z0, x1, z1, y, roofM, endM, rise = 1.5) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = d / 2 + 0.55, a = Math.atan2(rise, d / 2), L = half / Math.cos(a);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(w + 1.0, 0.1, L); g.translate(0, 0, s * L / 2); g.rotateX(s * a); g.translate(cx, y + rise + 0.05, cz);
      uvWorld(g, 3, 3); B.geo(roofM, g);
    }
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rise); sh.closePath();
      const g = new THREE.ShapeGeometry(sh); g.rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(s > 0 ? x1 : x0, y, cz);
      uvWorld(g, 3.5, 3.15); B.geo(endM, g);
    }
  };
  const cityBlock = (b, kind, skip = {}) => {
    const ix0 = b.x0 + SWB, ix1 = b.x1 - SWB, iz0 = b.z0 + SWB, iz1 = b.z1 - SWB;
    B.plane(M.lot, ix0, iz0, ix1, iz1, SL + 0.002, 5);
    for (const side of ['n', 's']) {
      if (skip[side]) continue;
      let x = ix0 + rf(0, 1.2);
      while (x < ix1 - 9) {
        const w = Math.min(ix1 - x, kind === 'com' ? rf(11, 16) : rf(15, 21));
        if (w < 9) break;
        const d = rf(11, 15), set = kind === 'com' ? 0.4 : rf(0.6, 2.0);
        const z0 = side === 'n' ? iz0 + set : iz1 - set - d, z1 = z0 + d, zF = side === 'n' ? z0 : z1;
        const shop = kind === 'com' || rr() < 0.45, floors = kind === 'com' ? ri(0, 1) : ri(1, 3);
        const color = rp(PAL_APT);
        if (shop) OahuShops.build(SK, x, z0, x + w, z1, side === 'n' ? 'n' : 's', { floors, color });
        else bldg(x, z0, x + w, z1, (floors + 1) * 3.4, 'apt', color);
        x += w + rf(1.2, 3.5);
      }
    }
    // dumpsters and a parked car or two in the middle
    if (skip.mid) return;
    const mz = (iz0 + iz1) / 2;
    if (rr() < 0.8) { B.box(M.dumpster, 1.8, 1.3, 1.1, rf(ix0 + 4, ix1 - 4), SL, mz + rf(-2, 2), { col: true }); }
    if (rr() < 0.7) parkSpot(rf(ix0 + 5, ix1 - 5), mz, rr() < 0.5 ? Math.PI / 2 : -Math.PI / 2, { kind: 'lot' });
  };
  const indBlock = (b, skip = {}) => {
    const ix0 = b.x0 + SWB, ix1 = b.x1 - SWB, iz0 = b.z0 + SWB, iz1 = b.z1 - SWB;
    B.plane(M.dirt, ix0, iz0, ix1, iz1, SL + 0.002, 6);
    for (const side of ['n', 's']) {
      if (skip[side]) continue;
      const w = rf(26, 34), d = rf(14, 17), x0 = rr() < 0.5 ? ix0 + 1 : ix1 - 1 - w;
      const z0 = side === 'n' ? iz0 + 1 : iz1 - 1 - d;
      bldg(x0, z0, x0 + w, z0 + d, 6.5, 'ware', rp(['#ffffff', '#e8e2d0', '#d6e0e6']), { stuff: false });
      // yard: fence, tyres, a propane tank
      const yx0 = x0 < (ix0 + ix1) / 2 ? x0 + w + 1 : ix0 + 0.5, yx1 = x0 < (ix0 + ix1) / 2 ? ix1 - 0.5 : x0 - 1;
      if (yx1 - yx0 > 6) {
        const fz = side === 'n' ? iz0 + 0.4 : iz1 - 0.4;
        fence(yx0, fz, yx0 + (yx1 - yx0) * 0.45, fz); fence(yx0 + (yx1 - yx0) * 0.45 + 4.5, fz, yx1, fz);
        for (let k = 0; k < 5; k++) { const tx = rf(yx0 + 1, yx1 - 1), tz = side === 'n' ? rf(z0 + 2, z0 + d - 2) : rf(z0 + 2, z0 + d - 2); for (let s = 0; s < ri(1, 4); s++) B.cyl(M.tire, 0.38, 0.38, 0.24, tx, SL + s * 0.25, tz, 12); }
        if (rr() < 0.6) propane(rf(yx0 + 1, yx1 - 1), side === 'n' ? z0 + d - 1 : z0 + 1);
        if (rr() < 0.6) parkSpot(rf(yx0 + 3, yx1 - 3), (z0 + z0 + d) / 2, rr() < 0.5 ? 0 : Math.PI, { kind: 'lot', types: ['truck', 'compact'] });
      }
    }
  };
  const propaneM = std('#f0efe9', 0.45, 0.4);
  const propane = (x, z) => {
    const g = grp(S, x, SL, z);
    const body = mesh(new THREE.CapsuleGeometry(0.38, 1.0, 4, 12), propaneM, g, 0, 0.88, 0);
    mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8), M.metal, g, 0, 1.72, 0);
    const lab = sign('PROPANE', 0, 0.95, 0.4, 0, 0.62, { bg: '#c0392b', size: 40, pad: 10 }); S.remove(lab); g.add(lab);
    const b = col(x - 0.4, SL, z - 0.4, x + 0.4, SL + 1.7, z + 0.4);
    W.explodables.push({ kind: 'propane', pos: V3(x, SL + 0.9, z), r: 0.55, obj: g, box: b, alive: true });
  };

  /* ---------- fill the Kalihi grid ---------- */
  for (const b of blocks) {
    if (b.kind === 'res') {
      if (b.i === 2) resBlock(b, { s1: true });
      else resBlock(b);
    } else if (b.kind === 'mix') cityBlock(b, 'mix');
    else if (b.kind === 'com') {
      if (b.i === 1) cityBlock(b, 'com', { s: true, mid: true });
      else if (b.i === 4) cityBlock(b, 'com', { s: true, n: true, mid: true });
      else cityBlock(b, 'com');
    } else if (b.kind === 'ind') {
      if (b.i === 3) indBlock(b, { n: true });
      else indBlock(b);
    }
  }

  /* ======================= IKO IKO BOUTIQUE (the base) ======================= */
  {
    const bk = blockAt(1, 2); // x -84..-36, z -24..24
    // neighbours on the same frontage
    OahuShops.build(SK, -81, 6, -73, 19.6, 's', { def: ['KALIHI SWEETS', '#e05a8a', 'bakery'] });
    OahuShops.build(SK, -47, 6, -39, 19.6, 's', { def: ['LANI SHAVE ICE', '#2fa7c9', 'cafe'] });
    const X0 = -71, X1 = -49, Z0 = -3, Z1 = 19, H = 4.6, y0 = SL, y1 = y0 + H;
    const ext = M.charcoal, inn = M.drywall;
    // floors
    B.plane(M.wood, X0, 6, X1, Z1, y0 + 0.006, 2.4, { cast: false }); B.plane(M.tile, X0, Z0, X1, 6, y0 + 0.006, 1.2, { cast: false });
    // ceiling + roof
    B.plane(std('#f5f3ee', 0.95), X0, Z0, X1, Z1, y1 - 0.01, 4, { down: true });
    B.box(ext, X1 - X0 + 0.6, 0.35, Z1 - Z0 + 0.6, (X0 + X1) / 2, y1, (Z0 + Z1) / 2);
    B.box(ext, X1 - X0 + 0.6, 0.9, 0.3, (X0 + X1) / 2, y1, Z1 + 0.15); // parapet on the front
    // outer walls (charcoal outside, white inside)
    const outer = (x0, z0, x1, z1, ya, yb) => { wall(x0, z0, x1, z1, ya, yb, ext, 0.3); };
    const lining = (x0, z0, x1, z1, ya, yb, dx, dz) => wall(x0 + dx, z0 + dz, x1 + dx, z1 + dz, ya, yb, inn, 0.04, { col: false, cast: false });
    outer(X0, Z0, X0, Z1, y0, y1); lining(X0, Z0, X0, Z1, y0, y1, 0.17, 0);
    outer(X1, Z0, X1, Z1, y0, y1); lining(X1, Z0, X1, Z1, y0, y1, -0.17, 0);
    outer(X0, Z0, X1, Z0, y0, y1); lining(X0, Z0, X1, Z0, y0, y1, 0, 0.17);
    // storefront: corner piers, base, header, two display windows and the entrance
    outer(X0, Z1, X0 + 1, Z1, y0, y1); outer(X1 - 1, Z1, X1, Z1, y0, y1);
    outer(-61.6, Z1, -60.6, Z1, y0, y1); outer(-57.4, Z1, -56.4, Z1, y0, y1);
    for (const [a, b] of [[X0 + 1, -61.6], [-56.4, X1 - 1]]) { wall(a, Z1, b, Z1, y0, y0 + 0.6, ext, 0.3); wall(a, Z1, b, Z1, y0 + 3.6, y1, ext, 0.3, { col: false }); glassPane(a, Z1, b, Z1, y0 + 0.6, y0 + 3.6); }
    wall(-60.6, Z1, -57.4, Z1, y0 + 3.2, y1, ext, 0.3, { col: false });
    B.box(M.gold, 3.3, 0.06, 0.34, -59, y0 + 3.17, Z1); // brass door header strip
    // the sign
    const serif = "Georgia, 'Times New Roman', serif";
    sign('IKO IKO', -59, y0 + 4.05, Z1 + 0.17, 0, 5.0, { font: serif, weight: 'italic 700', color: '#e9cf86', size: 110, pad: 12 });
    sign('BOUTIQUE · KALIHI', -59, y0 + 3.45, Z1 + 0.17, 0, 2.6, { font: serif, weight: '700', color: '#cfc6b0', size: 36, pad: 8 });
    // planters by the door
    for (const x of [-63.2, -54.8]) { B.box(ext, 1.0, 0.8, 1.0, x, y0, Z1 + 1.1, { col: true }); for (let k = 0; k < 3; k++) { const g = new THREE.IcosahedronGeometry(0.45, 0); g.translate(x + rf(-0.2, 0.2), y0 + 1.15 + k * 0.25, Z1 + 1.1 + rf(-0.2, 0.2)); B.geo(M.canopy2, g); } }
    // partitions: showroom back wall (z=6) with a doorway, the hall wall (z=3.6) with three doors, two dividers
    wall(X0, 6, -53.4, 6, y0, y1, inn, 0.2); wall(-51.8, 6, X1, 6, y0, y1, inn, 0.2); wall(-53.4, 6, -51.8, 6, y0 + 2.4, y1, inn, 0.2, { col: false });
    wall(X0, 3.6, -68.8, 3.6, y0, y1, inn, 0.2); wall(-67.6, 3.6, -61.2, 3.6, y0, y1, inn, 0.2); wall(-59.8, 3.6, -53.2, 3.6, y0, y1, inn, 0.2); wall(-51.8, 3.6, X1, 3.6, y0, y1, inn, 0.2);
    for (const [a, b] of [[-68.8, -67.6], [-61.2, -59.8], [-53.2, -51.8]]) wall(a, 3.6, b, 3.6, y0 + 2.3, y1, inn, 0.2, { col: false });
    wall(-66, Z0, -66, 3.6, y0, y1, inn, 0.2); wall(-56, Z0, -56, 3.6, y0, y1, std('#3b2f2a', 0.8), 0.2);
    // feature wall: logo + shelves with folded clothes and bags
    sign('IKO IKO', -59, y0 + 3.0, 6.12, 0, 3.0, { font: serif, weight: 'italic 700', color: '#e7c76a', size: 100, pad: 10, glow: 1.4 });
    const clothM = ['#b3122a', '#1f3a8a', '#f2efe8', '#141414', '#c9a227', '#6a3fb5', '#e8b39a', '#2f6b4f', '#d7b8c9'].map(c => std(c, 0.9));
    for (const x of [-69.2, -66.6, -51.5]) { for (let s = 0; s < 3; s++) { B.box(M.woodD, 2.2, 0.05, 0.45, x + 1, y0 + 0.7 + s * 0.65, 6.35); for (let k = 0; k < 4; k++) B.box(rp(clothM), 0.42, 0.14 + rr() * 0.1, 0.36, x + 0.25 + k * 0.52, y0 + 0.75 + s * 0.65, 6.35); } }
    // wall rails with hanging garments
    const rail = (x, z0, z1, side) => {
      B.cyl(M.chrome, 0.02, 0.02, z1 - z0, x, y0 + 1.7, (z0 + z1) / 2, 6, { rx: Math.PI / 2 });
      for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.32) B.box(rp(clothM), 0.05, rf(0.7, 1.05), 0.5, x + side * 0.02, y0 + 0.7, z, { ry: rf(-0.1, 0.1), cast: false });
    };
    rail(X0 + 0.55, 8.5, 17.5, 1); rail(X1 - 0.55, 8.5, 17.5, -1);
    // round racks
    for (const [x, z] of [[-65.5, 13], [-52.5, 13]]) {
      B.cyl(M.chrome, 0.03, 0.03, 1.45, x, y0, z, 6); const ring = new THREE.TorusGeometry(0.75, 0.02, 6, 24); ring.rotateX(Math.PI / 2); ring.translate(x, y0 + 1.45, z); B.geo(M.chrome, ring);
      for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; B.box(rp(clothM), 0.5, 0.85, 0.05, x + Math.cos(a) * 0.75, y0 + 0.55, z + Math.sin(a) * 0.75, { ry: -a + Math.PI / 2, cast: false }); }
      col(x - 0.85, y0, z - 0.85, x + 0.85, y0 + 1.5, z + 0.85);
    }
    // the cash wrap (glass counter) + register
    counter(-62, 8.3, -56, 9.3, 0.95, M.woodD);
    const gc = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 1.0), M.glass); gc.position.set(-59, y0 + 1.1, 8.8); S.add(gc);
    B.box(M.black, 0.45, 0.25, 0.35, -57.2, y0 + 0.95, 8.8); B.box(M.dark, 0.35, 0.25, 0.04, -57.2, y0 + 1.2, 8.7, { rx: -0.3 });
    // mannequins in the windows
    for (const [x, z, c] of [[-67.5, 17.8, '#b3122a'], [-64.5, 17.8, '#141414'], [-53.5, 17.8, '#c9a227'], [-50.8, 17.8, '#1f3a8a']]) {
      B.cyl(M.white, 0.03, 0.18, 0.08, x, y0, z, 10); B.cyl(M.chrome, 0.015, 0.015, 0.8, x, y0, z, 6);
      B.cyl(std(c, 0.85), 0.16, 0.3, 0.95, x, y0 + 0.75, z, 12); B.cyl(std(c, 0.85), 0.17, 0.14, 0.35, x, y0 + 1.6, z, 12);
      const hd = new THREE.SphereGeometry(0.12, 12, 8); hd.translate(x, y0 + 2.12, z); B.geo(M.white, hd);
    }
    // round ottoman + mirrors + rug
    B.cyl(std('#8a6a4a', 0.8), 0.9, 0.9, 0.45, -59, y0, 14.5, 18); col(-59.8, y0, 13.7, -58.2, y0 + 0.45, 15.3);
    for (const z of [10, 16]) { B.box(M.gold, 0.06, 2.2, 0.9, X0 + 0.2, y0 + 0.2, z); B.box(std('#cfe0ea', 0.02, 1), 0.02, 2.0, 0.8, X0 + 0.24, y0 + 0.3, z); }
    B.plane(std('#d8cbb2', 1, 0, off), -62, 11.5, -56, 17.5, y0 + 0.01, 6);
    // ceiling light strips
    for (const x of [-66, -59, -52]) B.box(M.emWarm, 0.18, 0.04, 10, x, y1 - 0.06, 12.5, { cast: false });
    point(W, '#ffdcb0', 1.25, V3(-59, y1 - 0.6, 12.5), 20, 1.4);
    // restroom
    B.box(M.white, 0.5, 0.42, 0.7, -70.3, y0, -1.6, { col: true }); B.box(M.white, 0.5, 0.45, 0.2, -70.6, y0 + 0.42, -1.6);
    B.box(M.white, 0.55, 0.85, 0.45, -67.2, y0, -2.55, { col: true }); B.box(std('#cfe0ea', 0.02, 1), 0.8, 0.9, 0.02, -67.2, y0 + 1.3, -2.8);
    // stock room: shelving and boxes
    for (const x of [-64.6, -61, -57.4]) {
      for (let s = 0; s < 4; s++) B.box(M.metal, 1.0, 0.04, 4.2, x, y0 + 0.2 + s * 0.6, -0.4, { cast: false });
      for (const dz of [-1.9, 1.9]) for (const dx of [-0.45, 0.45]) B.box(M.metal, 0.05, 2.2, 0.05, x + dx, y0, -0.4 + dz);
      col(x - 0.5, y0, -2.5, x + 0.5, y0 + 2.2, 1.7);
      for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) if (rr() < 0.8) crateB(x + rf(-0.2, 0.2), -2 + k * 1.1, rf(0.35, 0.5), y0 + 0.24 + s * 0.6);
    }
    for (let k = 0; k < 4; k++) crateB(rf(-65, -57), rf(2.2, 3.0), 0.55);
    // back office (dim): desk, leather chair, sketches, the hidden wall safe
    B.plane(std('#3a2a22', 0.9, 0, off), -56, Z0, X1, 3.6, y0 + 0.012, 3);
    counter(-54.8, -1.6, -51.4, -0.6, 0.76, M.woodD);
    B.box(M.black, 0.62, 0.5, 0.6, -53.1, y0, -2.3, { col: true }); B.box(M.black, 0.62, 0.75, 0.12, -53.1, y0 + 0.5, -2.62); // chair
    B.box(M.dark, 0.55, 0.03, 0.4, -53.1, y0 + 0.77, -1.1); B.box(M.dark, 0.55, 0.36, 0.03, -53.1, y0 + 0.79, -1.32, { rx: 0.25 }); // laptop
    const lapScr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ map: camFeedTex(2), toneMapped: false })); lapScr.position.set(-53.1, y0 + 0.97, -1.3); lapScr.rotation.x = -0.25; S.add(lapScr);
    const sk = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.64), M.sketch); sk.position.set(-52.5, y0 + 2.2, Z0 + 0.22); S.add(sk);
    // the safe hides behind a painting on the divider wall
    const safeG = grp(S, -55.87, y0 + 1.5, 0.6);
    mesh(new THREE.BoxGeometry(0.06, 0.75, 0.75), std('#5d6166', 0.35, 0.9), safeG, 0, 0, 0);
    const dial = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), M.chrome, safeG, 0.04, 0, 0); dial.rotation.z = Math.PI / 2;
    const paint = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9), new THREE.MeshStandardMaterial({ map: OT.poster('lei', 'ALOHA\nOE', '#1f6f8b', '#ffd36b'), roughness: 0.8 }));
    paint.rotation.y = Math.PI / 2; paint.position.set(-55.82, y0 + 1.5, 0.6); S.add(paint);
    W.safePaint = paint;
    point(W, '#ffc98a', 0.6, V3(-52.5, y1 - 1.0, 0.3), 9, 1.8);
    B.box(M.emWarm, 0.5, 0.05, 0.5, -52.5, y1 - 0.08, 0.3, { cast: false });
    // the keypad-locked office door
    {
      const hinge = grp(S, -53.2, y0, 3.6);
      const panel = mesh(new THREE.BoxGeometry(1.4, 2.3, 0.07), std('#2b2320', 0.6), hinge, 0.7, 1.15, 0);
      mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), M.gold, hinge, 1.25, 1.1, 0.07);
      const box = new THREE.Box3(V3(-53.2, y0, 3.5), V3(-51.8, y0 + 2.3, 3.7));
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.04), M.black); pad.position.set(-54.0, y0 + 1.35, 3.73); S.add(pad);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: '#ff3030', toneMapped: false })); led.position.set(-54.0, y0 + 1.42, 3.76); S.add(led);
      W.doors.push({ id: 'office', hinge, box, led, open: false, k: 0, x: -52.5, z: 3.6 });
    }
    W.spawn = V3(-52.5, y0, 1.7); W.yaw = Math.PI;
    W.respawn = V3(-59, SL, 22.3); W.respawnYaw = 0;
    W.merylPos = V3(-50.3, y0, -1.9); W.merylYaw = -0.6;
    W.safeZone = { x0: X0, z0: Z0, x1: X1, z1: Z1 };
    loc('IKO IKO BOUTIQUE', X0, Z0, X1, Z1, { inside: true, sub: 'Home base · Kalihi' });
    poi(-59, 8, 'IKO IKO', '#e9cf86', 'base');
    int({ id: 'garage', x: -53.1, y: y0 + 0.9, z: -1.0, r: 1.6, label: 'Camera feed: back to the garage' });
    int({ id: 'safe', x: -55.6, y: y0 + 1.5, z: 0.6, r: 1.5, label: 'Open the hidden safe (heal & restock)', hold: 1.0 });
    int({ id: 'keypad', x: -54.0, y: y0 + 1.35, z: 3.8, r: 1.7, label: 'Punch in the code', hold: 0.7, alt: { x: -52.5, z: 3.2 } });
    int({ id: 'outfit', x: X0 + 0.9, y: y0 + 1.3, z: 13, r: 2.2, label: 'Change your outfit ($100): drops 1–2 stars', hold: 1.6 });
    int({ id: 'outfit', x: X1 - 0.9, y: y0 + 1.3, z: 13, r: 2.2, label: 'Change your outfit ($100): drops 1–2 stars', hold: 1.6 });
    int({ id: 'meryl', x: W.merylPos.x, y: y0 + 1.6, z: W.merylPos.z, r: 2.0, label: 'Talk to Meryl' });
  }

  /* ======================= OWSON ======================= */
  {
    const X0 = 116, X1 = 140, Z0 = -16, Z1 = 4, H = 4.8, y0 = SL, y1 = y0 + H;
    const brand = '#1f5fbf', brick = std('#e9e4da', 0.85);
    // west half of the frontage: a plate-lunch spot, with walk-ups behind
    OahuShops.build(SK, 100, -12, 112, 4, 's', { def: ['RAINBOW PLATE LUNCH', '#e2622b', 'food'] });
    bldg(100, -21, 113, -14, 6.8, 'apt', '#a9bfd6');
    B.box(M.dumpster, 1.8, 1.3, 1.1, 120, SL, -19.2, { col: true });
    B.plane(M.tile, X0, Z0, X1, Z1, y0 + 0.006, 1.2, { cast: false });
    B.plane(std('#f6f6f2', 0.9), X0, Z0, X1, Z1, y1 - 0.01, 4, { down: true });
    B.box(M.white, X1 - X0 + 0.6, 0.4, Z1 - Z0 + 0.6, (X0 + X1) / 2, y1, (Z0 + Z1) / 2);
    wall(X0, Z0, X0, Z1, y0, y1, brick, 0.3, { uv: [3, 3] }); wall(X1, Z0, X1, Z1, y0, y1, brick, 0.3, { uv: [3, 3] }); wall(X0, Z0, X1, Z0, y0, y1, brick, 0.3, { uv: [3, 3] });
    wall(X0, Z1, X0 + 1, Z1, y0, y1, brick, 0.3); wall(X1 - 1, Z1, X1, Z1, y0, y1, brick, 0.3); wall(122.4, Z1, 123.4, Z1, y0, y1, brick, 0.3); wall(126.6, Z1, 127.6, Z1, y0, y1, brick, 0.3);
    for (const [a, b] of [[X0 + 1, 122.4], [127.6, X1 - 1]]) { wall(a, Z1, b, Z1, y0, y0 + 0.55, brick, 0.3); wall(a, Z1, b, Z1, y0 + 3.4, y1, std(brand, 0.5), 0.3, { col: false }); glassPane(a, Z1, b, Z1, y0 + 0.55, y0 + 3.4); }
    wall(123.4, Z1, 126.6, Z1, y0 + 2.7, y1, std(brand, 0.5), 0.3, { col: false });
    // sliding doors
    const dpL = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.65, 0.05), M.glass), dpR = dpL.clone(); dpL.position.set(124.2, y0 + 1.33, Z1); dpR.position.set(125.8, y0 + 1.33, Z1); S.add(dpL, dpR);
    W.doors.push({ id: 'owson', auto: true, panels: [dpL, dpR], base: [124.2, 125.8], box: new THREE.Box3(V3(123.4, y0, Z1 - 0.08), V3(126.6, y0 + 2.7, Z1 + 0.08)), open: false, k: 0, x: 125, z: Z1 });
    // canopy + signs
    B.box(M.white, X1 - X0 + 1, 0.35, 3.2, (X0 + X1) / 2, y0 + 3.55, Z1 + 1.6); B.box(std('#d23a2f', 0.5), X1 - X0 + 1, 0.12, 0.06, (X0 + X1) / 2, y0 + 3.6, Z1 + 3.22);
    for (let x = X0 + 2; x < X1; x += 4) B.box(M.emCool, 0.6, 0.03, 0.6, x, y0 + 3.53, Z1 + 1.6, { cast: false });
    sign('OWSON', 128, y0 + 4.25, Z1 + 0.18, 0, 5.4, { color: '#ffffff', bg: brand, size: 90, pad: 26, glow: 1.25 });
    // corner pylon
    B.box(M.metal, 0.35, 6.5, 0.35, 141.5, y0, 19.5, { col: true });
    sign('OWSON 24H', 141.5, y0 + 7.2, 19.7, 0, 3.4, { bg: brand, size: 70, pad: 20, glow: 1.3 }); sign('OWSON 24H', 141.5, y0 + 7.2, 19.3, Math.PI, 3.4, { bg: brand, size: 70, pad: 20, glow: 1.3 });
    // aisles
    for (const x of [119.5, 123.2, 126.9]) {
      B.box(std('#d6d6d1', 0.6, 0.2), 0.9, 1.65, 9.5, x, y0, -7, { col: true });
      const sg = new THREE.BoxGeometry(0.92, 1.5, 9.4); sg.translate(x, y0 + 0.8, -7); uvWorld(sg, 2.4, 1.6, y0 + 0.05); B.geo(M.shelf, sg, { cast: false });
    }
    // fridges across the back
    B.box(M.metal, 13, 2.4, 0.9, 123.5, y0, Z0 + 0.6, { col: true });
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 2.0), M.fridge); fr.position.set(123.5, y0 + 1.2, Z0 + 1.07); S.add(fr);
    // counter, register, back bar
    counter(131, -1.2, 138, 0.2, 1.0, std('#3b4f6b', 0.6), M.white);
    B.box(M.black, 0.5, 0.3, 0.4, 134.5, y0 + 1.05, -0.5); B.box(M.dark, 0.4, 0.3, 0.04, 134.5, y0 + 1.4, -0.7, { rx: 0.3 });
    B.box(std('#7a5a3a', 0.8), 7, 2.2, 0.6, 134.5, y0, -3.6, { col: true });
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.6), M.shelf); bb.position.set(134.5, y0 + 1.25, -3.29); S.add(bb);
    B.box(std('#c9c9c4', 0.4, 0.5), 1.4, 0.7, 0.6, 131.8, y0 + 1.0, -0.5); // hot case
    // coffee & a rack of caps / sunglasses (the disguise)
    B.box(std('#3a3a3a', 0.6), 0.7, 1.0, 6, X1 - 0.6, y0, -9, { col: true });
    B.cyl(M.chrome, 0.03, 0.03, 1.8, 130, y0, 2.0, 6); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; B.box(rp([M.red, M.dark, M.yellowP, M.white, M.canopy]), 0.22, 0.1, 0.2, 130 + Math.cos(a) * 0.28, y0 + 1.0 + (k % 3) * 0.3, 2.0 + Math.sin(a) * 0.28); }
    col(129.6, y0, 1.6, 130.4, y0 + 1.8, 2.4);
    for (const x of [121, 129, 137]) B.box(M.emCool, 4, 0.04, 0.5, x, y1 - 0.06, -6, { cast: false });
    point(W, '#f2f8ff', 1.2, V3(128, y1 - 0.6, -6), 22, 1.3);
    // parking lot
    for (let k = 0; k <= 9; k++) { const x = 111 + k * 3.1; mk(x, Z1 + 1.2, x, Z1 + 6.4, M.mark, SL + 0.006); mk(x, 15.4, x, 20.6, M.mark, SL + 0.006); }
    for (let k = 0; k < 9; k++) { const x = 112.55 + k * 3.1; if (Math.abs(x - 125) < 2) continue; parkSpot(x, Z1 + 3.6, Math.PI, { kind: 'lot' }); parkSpot(x, 18.1, 0, { kind: 'lot' }); }
    W.clerkPos = V3(134.5, y0, -2.3); W.clerkYaw = 0;
    loc('OWSON', X0, Z0, X1, Z1, { inside: true, sub: 'Convenience store · open 24 hours' });
    poi(128, -6, 'OWSON', '#6fb3ff', 'store');
    // Owson runs on the same shop rules as every other store (clerk, register, robbery)
    const OS = {
      id: W.shops.length, name: 'Owson', kind: 'mart', color: brand, KD: Object.assign({}, SHOP_KINDS.mart, { till: [300, 700] }), owson: true, door: null,
      x0: X0, z0: Z0, x1: X1, z1: Z1, center: V3(128, y0, -6), inside: { x0: X0 + 0.3, x1: X1 - 0.3, z0: Z0 + 0.3, z1: Z1 - 0.2 },
      clerkPos: V3(134.5, y0, -2.3), clerkYaw: 0, reg: V3(134.5, y0 + 1.1, -0.5), cases: [], robbedT: -999, regLooted: false, clerk: null, goneT: 0,
      doorIn: V3(125, y0, 2.6), doorOut: V3(125, y0, 6.5), spot: () => V3(rf(117.5, 129), y0, rf(-11.5, 1.5)), lamp: null
    };
    W.shops.push(OS);
    int({ id: 'shopReg', shop: OS, x: 134.5, y: y0 + 1.1, z: 0.4, r: 2.0 });
    int({ id: 'disguise', x: 130, y: y0 + 1.2, z: 2.0, r: 1.8, label: 'Grab a cap and shades ($60): drops 1 star', hold: 1.2 });
  }

  /* ======================= JOESTAR FAMILY HOME ======================= */
  {
    const X0 = -6.5, X1 = 3.5, Z0 = -118, Z1 = -107, y0 = SL, fy = y0 + 0.3, y1 = fy + 2.9;
    const ext = fac('house', '#cfe7dc'), inn = std('#efe6d4', 0.9);
    // raised floor + lanai
    B.box(M.concD, X1 - X0 + 0.2, 0.3, Z1 - Z0 + 0.2, (X0 + X1) / 2, y0, (Z0 + Z1) / 2); col(X0, y0, Z0, X1, fy, Z1);
    B.box(std('#9a7a58', 0.85), X1 - X0, 0.3, 1.7, (X0 + X1) / 2, y0, Z1 + 0.85); col(X0, y0, Z1, X1, fy, Z1 + 1.7);
    for (const x of [X0 + 0.2, -0.6, X1 - 0.2]) B.box(M.trim, 0.14, 2.7, 0.14, x, fy, Z1 + 1.6);
    B.box(M.corrG, X1 - X0 + 0.6, 0.08, 2.2, (X0 + X1) / 2, fy + 2.72, Z1 + 1.05, { rx: 0.12 });
    B.plane(M.wood, X0, Z0, X1, Z1, fy + 0.006, 1.8, { cast: false });
    B.plane(std('#f2ede2', 0.95), X0, Z0, X1, Z1, y1 - 0.01, 4, { down: true });
    gable(X0, Z0, X1, Z1, y1, M.corrG, ext, 1.6);
    const o = (x0, z0, x1, z1) => wall(x0, z0, x1, z1, fy, y1, ext, 0.22, { uv: TILE.house });
    o(X0, Z0, X0, Z1); o(X1, Z0, X1, Z1); o(X0, Z0, X1, Z0);
    o(X0, Z1, -3.4, Z1); o(-2.4, Z1, X1, Z1); wall(-3.4, Z1, -2.4, Z1, fy + 2.15, y1, ext, 0.22, { col: false });
    // interior linings
    for (const [x0, z0, x1, z1, dx, dz] of [[X0, Z0, X0, Z1, 0.13, 0], [X1, Z0, X1, Z1, -0.13, 0], [X0, Z0, X1, Z0, 0, 0.13], [X0, Z1, -3.4, Z1, 0, -0.13], [-2.4, Z1, X1, Z1, 0, -0.13]]) wall(x0 + dx, z0 + dz, x1 + dx, z1 + dz, fy, y1, inn, 0.03, { col: false, cast: false });
    // partitions
    wall(X0, -112.5, -4.6, -112.5, fy, y1, inn, 0.15); wall(-3.6, -112.5, 0.9, -112.5, fy, y1, inn, 0.15); wall(1.9, -112.5, X1, -112.5, fy, y1, inn, 0.15);
    for (const [a, b] of [[-4.6, -3.6], [0.9, 1.9]]) wall(a, -112.5, b, -112.5, fy + 2.1, y1, inn, 0.15, { col: false });
    wall(-1.5, Z0, -1.5, -112.5, fy, y1, inn, 0.15); wall(-0.5, -112.5, -0.5, -110.6, fy, y1, inn, 0.15);
    // jalousie windows (outside)
    const jal = (x, z, ry) => { const g = grp(S, x, fy + 1.55, z); g.rotation.y = ry; mesh(new THREE.BoxGeometry(1.1, 1.0, 0.06), M.trim, g); for (let k = 0; k < 7; k++) { const l = mesh(new THREE.BoxGeometry(0.95, 0.12, 0.012), std('#9cc4d6', 0.05, 0.4, { transparent: true, opacity: 0.6 }), g, 0, -0.4 + k * 0.135, 0.05); l.rotation.x = -0.6; } };
    jal(-5.0, Z1 + 0.13, 0); jal(1.6, Z1 + 0.13, 0); jal(X0 - 0.13, -110, -Math.PI / 2); jal(X0 - 0.13, -115.5, -Math.PI / 2); jal(X1 + 0.13, -110, Math.PI / 2); jal(X1 + 0.13, -115.5, Math.PI / 2); jal(-4.2, Z0 - 0.13, Math.PI); jal(1.2, Z0 - 0.13, Math.PI);
    // living room: couch against the west wall, coffee table, TV, rug, slippers at the door
    B.box(std('#8d6e52', 0.9), 0.9, 0.45, 2.6, -5.75, fy, -109.8, { col: true }); B.box(std('#7c5f45', 0.9), 0.22, 0.5, 2.6, -6.15, fy + 0.45, -109.8);
    B.box(M.woodD, 0.6, 0.42, 1.2, -4.5, fy, -109.8, { col: true });
    B.box(M.woodD, 0.5, 0.55, 1.4, -1.1, fy, -109.6, { col: true }); B.box(M.black, 0.55, 0.62, 0.8, -1.1, fy + 0.55, -109.6); B.box(std('#1d2a33', 0.1, 0.5), 0.02, 0.45, 0.62, -1.39, fy + 0.62, -109.6);
    B.plane(std('#a04a3a', 1, 0, off), -5.2, -111.0, -2.2, -108.6, fy + 0.012, 3);
    for (let k = 0; k < 4; k++) B.box(rp([M.red, M.blueP, M.black, M.yellowP]), 0.12, 0.03, 0.28, -2.0 + k * 0.17, fy, -107.5);
    // kitchen along the east wall
    B.box(std('#e9e2d0', 0.7), 0.6, 0.9, 3.2, 3.05, fy, -110.3, { col: true }); B.box(std('#d9d3c6', 0.4), 0.65, 0.04, 3.3, 3.05, fy + 0.9, -110.3);
    B.box(M.white, 0.7, 1.8, 0.7, 3.0, fy, -108.0, { col: true });
    B.cyl(std('#f0efe9', 0.5), 0.14, 0.14, 0.24, 3.05, fy + 0.94, -111.2, 12); // rice cooker
    B.cyl(M.woodD, 0.55, 0.55, 0.05, 1.0, fy + 0.72, -109.4, 16); B.cyl(M.woodD, 0.06, 0.06, 0.72, 1.0, fy, -109.4, 6); col(0.45, fy, -109.95, 1.55, fy + 0.75, -108.85);
    // Jodio's room
    B.box(std('#2a4a7a', 0.9), 1.0, 0.5, 2.0, -5.8, fy, -116.8, { col: true }); B.box(M.white, 0.9, 0.12, 0.4, -5.8, fy + 0.5, -117.6);
    const pj = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshStandardMaterial({ map: OT.poster('money', 'MONEY\nIS\nEVERY\nTHING', '#0f3d2a', '#7dffa8'), roughness: 0.8 })); pj.position.set(-3.6, fy + 1.6, Z0 + 0.15); S.add(pj);
    B.box(M.woodD, 1.2, 0.75, 0.55, -2.4, fy, -117.4, { col: true }); B.box(M.black, 0.4, 0.08, 0.3, -2.4, fy + 0.75, -117.4);
    const ball = new THREE.SphereGeometry(0.12, 12, 8); ball.translate(-3.0, fy + 0.12, -114.0); B.geo(std('#d35400', 0.8), ball);
    // Dragona's room
    B.box(std('#c98fbf', 0.9), 1.0, 0.5, 2.0, 2.8, fy, -116.8, { col: true }); B.box(M.white, 0.9, 0.12, 0.4, 2.8, fy + 0.5, -117.6);
    B.box(M.white, 1.1, 0.75, 0.45, -0.6, fy, -117.6, { col: true }); B.box(std('#e5f1f7', 0.02, 1), 0.7, 0.8, 0.02, -0.6, fy + 1.15, -117.82);
    for (const [x, z] of [[0.6, -117.6], [-1.1, -113.2]]) { B.cyl(std('#a0522d', 0.8), 0.15, 0.12, 0.3, x, fy, z, 10); for (let k = 0; k < 3; k++) { const g = new THREE.IcosahedronGeometry(0.22, 0); g.translate(x + rf(-0.1, 0.1), fy + 0.45 + k * 0.12, z + rf(-0.1, 0.1)); B.geo(M.canopy, g); } }
    point(W, '#ffd9a8', 0.85, V3(-1.5, y1 - 0.5, -111.5), 13, 1.6);
    // yard
    B.plane(M.lot, 4.2, -112, 6.8, -99, SL + 0.004, 4);
    fence(-6.8, -99.4, -3.4, -99.4, 1.1); fence(-1.9, -99.4, 4.0, -99.4, 1.1);
    tree(-5.0, -102.5, 0.75);
    B.box(std('#2d6b9a', 0.6), 0.35, 0.3, 0.45, -2.9, SL + 1.0, -99.9); B.box(M.metal, 0.06, 1.0, 0.06, -2.9, SL, -99.9);
    sign('JOESTAR', -2.9, SL + 1.45, -99.66, 0, 0.6, { bg: '#ffffff', color: '#1b1b1b', size: 40, pad: 10 });
    W.fixedCars.push({ type: 'compact', color: '#7a1f1f', x: 5.5, z: -105.5, yaw: 0 });
    loc('JOESTAR HOME', X0, Z0, X1, Z1 + 1.7, { inside: true, sub: "Jodio & Dragona's place" });
    poi(-1.5, -112, 'JOESTARS', '#9fd38a', 'home');
    int({ id: 'rest', x: -5.8, y: fy + 0.6, z: -116.8, r: 1.7, label: "Crash on Jodio's bed (heal)", hold: 1.8 });
  }

  /* ======================= KALIHI AUTO BODY ======================= */
  {
    const X0 = 44, X1 = 72, Z0 = 41, Z1 = 60, H = 6.5, y0 = SL, y1 = y0 + H, mat = fac('ware', '#f1ede2');
    B.plane(std('#8f8b84', 0.9, 0, off), X0, Z0, X1, Z1, y0 + 0.006, 4);
    B.box(M.roof, X1 - X0 + 0.4, 0.3, Z1 - Z0 + 0.4, (X0 + X1) / 2, y1, (Z0 + Z1) / 2);
    B.plane(std('#5d5a55', 0.95), X0, Z0, X1, Z1, y1 - 0.01, 4, { down: true });
    const w = (x0, z0, x1, z1, ya = y0, yb = y1, c = true) => wall(x0, z0, x1, z1, ya, yb, mat, 0.3, { uv: TILE.ware, col: c });
    w(X0, Z0, X0, Z1); w(X1, Z0, X1, Z1); w(X0, Z1, X1, Z1);
    w(X0, Z0, 50, Z0); w(59, Z0, 64, Z0); w(65.4, Z0, X1, Z0); w(50, Z0, 59, Z0, y0 + 4.8, y1, false); w(64, Z0, 65.4, Z0, y0 + 2.3, y1, false);
    sign('KALIHI AUTO BODY', 58, y0 + 5.6, Z0 - 0.17, Math.PI, 9, { bg: '#b8302a', size: 60, pad: 20 });
    sign('PAINT · PLATES · NO QUESTIONS', 58, y0 + 5.0, Z0 - 0.17, Math.PI, 5, { color: '#f2e6d0', size: 34, pad: 10 });
    // inside: lift, tool chests, tyres, bench
    for (const x of [62.5, 68.5]) { B.box(std('#c0392b', 0.5, 0.3), 0.4, 3.2, 0.4, x, y0, 46, { col: true }); B.box(std('#c0392b', 0.5, 0.3), 0.4, 3.2, 0.4, x, y0, 54, { col: true }); }
    B.box(M.metal, 6.4, 0.12, 0.25, 65.5, y0 + 1.6, 46); B.box(M.metal, 6.4, 0.12, 0.25, 65.5, y0 + 1.6, 54);
    for (const z of [48, 50.5]) B.box(std('#c0392b', 0.4, 0.4), 1.4, 1.1, 0.6, X1 - 0.6, y0, z, { col: true });
    B.box(M.woodD, 4, 0.9, 0.8, 50, y0, Z1 - 0.7, { col: true });
    for (let k = 0; k < 6; k++) for (let s = 0; s < ri(2, 5); s++) B.cyl(M.tire, 0.38, 0.38, 0.24, 46 + k * 0.9, y0 + s * 0.25, Z1 - 2.2, 12);
    for (const x of [45.2, 45.2]) { B.cyl(std('#2a5fa8', 0.6), 0.3, 0.3, 0.9, x, y0, 44, 12); }
    propane(73.5, 62); propane(74.4, 62.3);
    fence(39.5, 39.4, 44, 39.4); fence(72, 39.4, 80.5, 39.4); fence(80.6, 39.4, 80.6, 61); fence(39.4, 39.4, 39.4, 61);
    parkSpot(76.5, 50, 0, { kind: 'lot' });
    W.plateZone = { x0: 50, z0: Z0 + 0.5, x1: 59, z1: Z1 - 1.5 };
    W.map.blds.push([X0, Z0, X1, Z1]);
    loc('KALIHI AUTO BODY', X0, Z0, X1, Z1, { inside: true, sub: 'Drive in to swap plates' });
    poi(54.5, 50, 'AUTO BODY', '#ff8a6b', 'wrench');
    int({ id: 'plates', x: 54.5, y: y0 + 1.0, z: 50, r: 5.5, label: 'Swap the plates ($150): drops 1–2 stars', hold: 2.0, car: true });
  }

  /* ======================= WATERFRONT ======================= */
  {
    const b = blocks.find(q => q.id === 'shore');
    B.plane(M.grass, b.x0 + 3, b.z0 + 3, b.x1 - 3, b.z1 - 6, SL + 0.002, 6);
    for (let x = b.x0 + 6; x < b.x1 - 4; x += 13) palmB(x + rf(-2, 2), b.z0 + rf(5, 9), rf(7, 10), ri(1, 999));
    for (let x = b.x0 + 12; x < b.x1 - 4; x += 26) { B.box(M.woodD, 2.0, 0.08, 0.5, x, SL + 0.42, b.z1 - 3.5); B.box(M.metal, 1.8, 0.42, 0.4, x, SL, b.z1 - 3.5, { col: true }); }
    // railing along the sea wall
    B.box(M.metal, b.x1 - b.x0, 0.06, 0.06, (b.x0 + b.x1) / 2, SL + 1.05, b.z1 - 0.15, { big: true }); B.box(M.metal, b.x1 - b.x0, 0.05, 0.05, (b.x0 + b.x1) / 2, SL + 0.55, b.z1 - 0.15, { big: true });
    for (let x = b.x0; x <= b.x1; x += 3) B.box(M.metal, 0.06, 1.05, 0.06, x, SL, b.z1 - 0.15);
    col(b.x0, SL, b.z1 - 0.3, b.x1, SL + 1.1, b.z1 + 0.1);
    loc('KALIHI WATERFRONT', b.x0, b.z0, b.x1, b.z1, { sub: 'Keehi Lagoon' });
    // a couple of tugboats in the harbour
    for (const [x, z, r] of [[40, 170, 0.4], [-120, 210, -0.8], [260, 260, 1.2]]) {
      const g = grp(S, x, -0.6, z); g.rotation.y = r;
      mesh(new THREE.BoxGeometry(4, 1.6, 12), std('#b8302a', 0.6), g, 0, 0.6, 0); mesh(new THREE.BoxGeometry(3, 2.4, 4), M.white, g, 0, 2.4, -1); mesh(new THREE.CylinderGeometry(0.4, 0.4, 2, 10), M.black, g, 0, 4.2, -1);
    }
  }

  /* ======================= RENTAL LOT (west of Middle St) ======================= */
  {
    const b = blocks.find(q => q.id === 'rental');
    B.plane(M.tarmac, b.x0 + 3, b.z0 + 3, b.x1 - 3, b.z1 - 3, SL + 0.002, 8);
    fence(b.x0 + 2.6, b.z0 + 2.6, b.x1 - 2.6, b.z0 + 2.6); fence(b.x0 + 2.6, b.z0 + 2.6, b.x0 + 2.6, b.z1 - 2.6); fence(b.x1 - 2.6, b.z0 + 2.6, b.x1 - 2.6, b.z1 - 2.6);
    fence(b.x0 + 2.6, b.z1 - 2.6, -192, b.z1 - 2.6); fence(-184, b.z1 - 2.6, b.x1 - 2.6, b.z1 - 2.6);
    bldg(-212, 40, -200, 48, 3.4, 'shop', '#f4f1ea'); sign('ISLAND RIDE RENTALS · RETURN', -206, SL + 3.9, 48.08, 0, 7, { bg: '#127a5a', size: 48, pad: 18 });
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { const x = -208 + k * 5.4, z = 56 + r * 8.5; mk(x - 1.4, z - 2.6, x - 1.4, z + 2.6, M.mark, SL + 0.006); parkSpot(x + 1.3, z, r % 2 ? 0 : Math.PI, { kind: 'rental', types: ['compact', 'suv', 'compact', 'moto'] }); }
    loc('ISLAND RIDE RENTALS', b.x0, b.z0, b.x1, b.z1, { sub: 'Airport car return' });
  }

  /* ======================= AIRPORT INDUSTRIAL + H-1 VIADUCT ======================= */
  {
    const b = blocks.find(q => q.id === 'airind');
    B.plane(M.lot, b.x0 + 1, b.z0 + 1, b.x1 - 3, b.z1 - 3, SL + 0.002, 6);
    bldg(-320, -140, -276, -100, 12, 'ware', '#e8e6df', { stuff: false }); sign('PACIFIC AIR CARGO', -298, SL + 10.5, -99.82, 0, 12, { bg: '#1f3a8a', size: 56, pad: 22 });
    bldg(-262, -146, -210, -110, 11, 'ware', '#d6e0e6', { stuff: false });
    bldg(-320, -30, -270, 10, 9, 'ware', '#ece6d6', { stuff: false }); sign('HNL CATERING', -295, SL + 7.6, 10.18, 0, 9, { bg: '#b8302a', size: 56, pad: 22 });
    bldg(-250, -24, -214, 8, 8, 'ware', '#ffffff', { stuff: false });
    fence(-330, -98, -276, -98); fence(-262, -108, -200, -108); fence(-200, -108, -200, -150);
    for (let k = 0; k < 5; k++) parkSpot(-240 + k * 6, 14, Math.PI / 2, { kind: 'lot', types: ['truck', 'compact'] });
    for (let k = 0; k < 6; k++) propane(-268 + k * 0.9, 11.4);
    loc('AIRPORT INDUSTRIAL', b.x0, b.z0, b.x1, b.z1, { sub: 'Under the H-1' });
    // H-1 viaduct: deck at y=11 along z=-60 heading west forever, and a branch north at x=-178
    const deckM = std('#b9b5ad', 0.9), deckY = 11;
    const deck = (x0, z0, x1, z1) => {
      B.box(deckM, x1 - x0, 1.2, z1 - z0, (x0 + x1) / 2, deckY - 1.2, (z0 + z1) / 2, { uv: [8, 2], big: true });
      const along = x1 - x0 > z1 - z0;
      for (const s of [0, 1]) { if (along) B.box(M.conc, x1 - x0, 0.9, 0.4, (x0 + x1) / 2, deckY, s ? z1 - 0.2 : z0 + 0.2, { big: true }); else B.box(M.conc, 0.4, 0.9, z1 - z0, s ? x1 - 0.2 : x0 + 0.2, deckY, (z0 + z1) / 2, { big: true }); }
    };
    deck(-1600, -67, -171, -53); deck(-185, -260, -171, -67);
    const pillar = (x, z, alongX) => { B.box(M.conc, 2.2, deckY - 1.2, 2.2, x, 0, z, x > -335 && z > -160 ? { col: true } : {}); B.box(M.conc, alongX ? 2.6 : 10, 1.0, alongX ? 10 : 2.6, x, deckY - 2.2, z); };
    for (let x = -190; x > -1600; x -= 32) pillar(x, -60, true);
    for (let z = -95; z > -260; z -= 32) pillar(-178, z, false);
    // cars on the viaduct
    const vc = [];
    for (let k = 0; k < 10; k++) {
      const g = new THREE.Group(); mesh(new THREE.BoxGeometry(4.2, 1.2, 1.8), std(rp(['#d9d9d9', '#1b1b1b', '#7a1f1f', '#2a5fa8', '#e8e8e8', '#4a4a4a']), 0.4, 0.5), g, 0, 0.8, 0); mesh(new THREE.BoxGeometry(2.2, 0.6, 1.6), M.dglass, g, -0.2, 1.6, 0);
      S.add(g); vc.push({ g, t: rr(), lane: k % 2, sp: rf(0.012, 0.02) });
    }
    W.updaters.push((dt) => {
      for (const c of vc) {
        c.t = (c.t + dt * c.sp * (c.lane ? 1 : -1) + 1) % 1;
        const L = 1430 + 193, s = c.t * L;
        if (s < 1430) { c.g.position.set(-171 - s, deckY, c.lane ? -63.5 : -56.5); c.g.rotation.y = c.lane ? Math.PI : 0; }
        else { const q = s - 1430; c.g.position.set(c.lane ? -181.5 : -174.5, deckY, -67 - q); c.g.rotation.y = c.lane ? Math.PI / 2 : -Math.PI / 2; }
      }
    });
  }

  /* ======================= HONOLULU AIRPORT · VIP TERMINAL ======================= */
  {
    const b = blocks.find(q => q.id === 'airport');
    B.plane(M.grass, b.x0 + 1, b.z0 + 1, -246, 44, SL + 0.002, 6);
    const X0 = -298, X1 = -242, Z0 = 44, Z1 = 84, H = 9, y0 = SL;
    const panel = std('#eef0f0', 0.35, 0.2);
    // terminal box with a glass curtain wall facing the curb
    wall(X0, Z0, X0, Z1, y0, y0 + H, panel, 0.4, { uv: [4, 4] }); wall(X0, Z0, X1, Z0, y0, y0 + H, panel, 0.4, { uv: [4, 4] }); wall(X0, Z1, X1, Z1, y0, y0 + H, panel, 0.4, { uv: [4, 4] });
    B.box(panel, X1 - X0 + 0.8, 0.6, Z1 - Z0 + 0.8, (X0 + X1) / 2, y0 + H, (Z0 + Z1) / 2);
    B.box(panel, 0.6, 1.3, Z1 - Z0, X1, y0 + 7.9, (Z0 + Z1) / 2);
    glassPane(X1, Z0, X1, Z1, y0, y0 + 7.9);
    for (let z = Z0; z <= Z1 + 0.01; z += 2.5) B.box(M.charcoal, 0.12, 7.9, 0.1, X1, y0, z);
    B.box(M.charcoal, 0.12, 0.1, Z1 - Z0, X1, y0 + 3.9, (Z0 + Z1) / 2);
    sign('HONOLULU INTERNATIONAL · PRIVATE AVIATION', X1 + 0.32, y0 + 8.55, (Z0 + Z1) / 2, Math.PI / 2, 22, { color: '#1d2a3a', size: 56, pad: 10 });
    // interior seen through the glass
    B.plane(std('#d9d6cf', 0.25, 0.1, off), X0, Z0, X1, Z1, y0 + 0.006, 4);
    B.plane(std('#f4f4f2', 0.9), X0, Z0, X1, Z1, y0 + H - 0.02, 4, { down: true });
    for (let z = Z0 + 4; z < Z1; z += 6) B.box(M.emCool, 30, 0.04, 0.4, (X0 + X1) / 2, y0 + H - 0.08, z, { cast: false });
    for (const z of [52, 58, 70, 76]) { B.box(std('#2b2b2e', 0.6), 2.4, 0.42, 0.9, -252, y0, z); B.box(std('#2b2b2e', 0.6), 2.4, 0.5, 0.2, -252, y0 + 0.42, z - 0.35); }
    for (const z of [60, 68]) { B.box(M.woodD, 3, 1.1, 1.0, -268, y0, z); B.box(std('#1d2a3a', 0.5), 0.6, 0.5, 0.05, -268, y0 + 1.1, z - 0.3); }
    sign('PRIVATE IMMIGRATION', -296.6, y0 + 4.4, 64, Math.PI / 2, 9, { color: '#e9cf86', bg: '#1d2a3a', size: 56, pad: 20, glow: 1.2 });
    sign('ALOHA', -296.6, y0 + 6.6, 64, Math.PI / 2, 6, { color: '#ffffff', size: 90, pad: 10 });
    point(W, '#eaf4ff', 1.1, V3(-262, y0 + 7.5, 64), 46, 1.2);
    // canopy over the curb
    B.box(panel, 14, 0.4, 38, -235.5, y0 + 5.6, 64);
    for (let z = Z0 + 3; z <= Z1 - 3; z += 8.5) { B.cyl(M.chrome, 0.18, 0.18, 5.6, -229.4, y0, z, 12); col(-229.6, y0, z - 0.2, -229.2, y0 + 5.6, z + 0.2); }
    for (let z = Z0 + 6; z < Z1; z += 8) B.box(M.emCool, 0.5, 0.04, 0.5, -235.5, y0 + 5.58, z, { cast: false });
    sign('VIP TERMINAL · PRIVATE IMMIGRATION GATE', -229.0, y0 + 6.35, 64, Math.PI / 2, 14, { color: '#1d2a3a', bg: '#f2f2ef', size: 50, pad: 16 });
    // pylon at the entrance
    B.box(M.white, 1.2, 6, 0.5, -230, y0, 39.5, { col: true });
    sign('HNL', -230, y0 + 4.9, 39.77, 0, 1.1, { color: '#1d2a3a', size: 90, pad: 6 }); sign('VIP TERMINAL', -230, y0 + 4.0, 39.77, 0, 1.1, { color: '#1d2a3a', size: 40, pad: 6 });
    // tarmac + private gate
    B.plane(M.tarmac, b.x0 + 1, 88, -246, b.z1 - 1, SL + 0.003, 10);
    for (let x = -326; x < -250; x += 6) mk(x, 104.9, x + 3, 104.9, M.yel, SL + 0.007);
    fence(b.x0 + 0.5, 88, -262, 88, 2.6); fence(-256, 88, -246, 88, 2.6); fence(-246, 88, -246, b.z1 - 0.5, 2.6);
    sign('PRIVATE GATE · AUTHORIZED PERSONNEL ONLY', -259, SL + 2.9, 87.9, Math.PI, 3.4, { bg: '#b8302a', size: 34, pad: 10 });
    // the private jet
    {
      const g = grp(S, -290, SL, 106); const pw = std('#f6f6f4', 0.3, 0.3), ps = std('#1d2a3a', 0.4, 0.3);
      const fus = mesh(new THREE.CapsuleGeometry(1.25, 15, 6, 18), pw, g, 0, 2.2, 0); fus.rotation.z = Math.PI / 2;
      const win = mesh(new THREE.BoxGeometry(9, 0.32, 2.56), ps, g, 1, 2.6, 0);
      for (const s of [-1, 1]) { const wg = mesh(new THREE.BoxGeometry(3.2, 0.2, 7.5), pw, g, -0.5, 1.6, s * 4.6); wg.rotation.y = s * 0.35; const en = mesh(new THREE.CylinderGeometry(0.55, 0.5, 2.6, 14), M.metal, g, -6.5, 2.9, s * 1.9); en.rotation.z = Math.PI / 2; }
      const tail = mesh(new THREE.BoxGeometry(2.6, 3.4, 0.25), pw, g, -8.6, 4.4, 0); tail.rotation.z = 0.45;
      mesh(new THREE.BoxGeometry(1.6, 0.18, 4.6), pw, g, -9.4, 5.9, 0);
      for (const [x, z] of [[6, 0], [-1, 1.6], [-1, -1.6]]) { mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), M.metal, g, x, 0.8, z); const wh = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), M.tire, g, x, 0.32, z); wh.rotation.x = Math.PI / 2; }
      col(-299, SL, 104.5, -281, SL + 3.4, 107.5); col(-292, SL + 1.2, 99, -289, SL + 2.0, 113);
      // stairs
      const st = grp(S, -284.6, SL, 108.2); for (let k = 0; k < 6; k++) mesh(new THREE.BoxGeometry(0.9, 0.08, 0.3), M.metal, st, 0, 0.25 + k * 0.32, k * 0.28);
    }
    // palms along Aolele St + SUVs at the curb
    for (let z = 36; z <= 118; z += 10) { if (z < 44 || z > 86) palmB(-230.5, z, rf(8, 10), 300 + z); palmB(-214.3, z + 4, rf(8, 10), 400 + z); }
    for (const z of [52, 60, 68, 77]) W.fixedCars.push({ type: 'suv', color: '#0c0d10', x: -226.9, z, yaw: Math.PI });
    loc('HNL · VIP TERMINAL', b.x0, b.z0, b.x1, b.z1, { sub: 'Private immigration gate' });
    poi(-262, 64, 'AIRPORT', '#c9d8ff', 'plane');
  }

  /* ---------- utility poles, wires, transformers, hydrants, traffic lights ---------- */
  const wires = [], transformers = [], hydrants = [];
  const near = (x, z, r) => W.props.some(p => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r);
  const wire = (a, b) => { const n = 8; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, s0 = Math.sin(t0 * Math.PI) * 0.6, s1 = Math.sin(t1 * Math.PI) * 0.6; wires.push(lerp(a.x, b.x, t0), lerp(a.y, b.y, t0) - s0, lerp(a.z, b.z, t0), lerp(a.x, b.x, t1), lerp(a.y, b.y, t1) - s1, lerp(a.z, b.z, t1)); } };
  for (const r of OAHU.ROADS) {
    const ns = r.x != null, a0 = ns ? r.z0 : r.x0, a1 = ns ? r.z1 : r.x1, off2 = -(HW + 0.7);
    let prev = null, prevP = null, k = 0;
    for (let s = a0 + 4; s <= a1 - 4; s += 29) {
      const x = ns ? r.x + off2 : s, z = ns ? s : r.z + off2;
      if ((ns && net.nodes.some(n => n.x === r.x && Math.abs(n.z - z) < 8.5)) || (!ns && net.nodes.some(n => n.z === r.z && Math.abs(n.x - x) < 8.5))) { prev = null; continue; }
      if (x < -332 || z < -158) { prev = null; continue; }
      const P = prop('pole', x, z, { y0: 0, h: 10, r: 0.17, mass: 400, brk: 10, spans: [] });
      B.cyl(M.pole, 0.12, 0.17, 10, x, 0, z, 7, { part: P }); propBox(P, 0.18);
      B.box(M.pole, ns ? 2.2 : 0.14, 0.14, ns ? 0.14 : 2.2, x, 9.1, z, { part: P });
      if (k++ % 3 === 1) transformers.push({ p: V3(ns ? x + 0.35 : x, 8.2, ns ? z : z + 0.35), P });
      const tips = ns ? [V3(x - 1.0, 9.3, z), V3(x, 10, z), V3(x + 1.0, 9.3, z)] : [V3(x, 9.3, z - 1.0), V3(x, 10, z), V3(x, 9.3, z + 1.0)];
      if (prev) {
        const sp = { a: prevP, b: P, st: wires.length / 3, ta: prev, tb: tips, down: false };
        for (let q = 0; q < 3; q++) wire(prev[q], tips[q]);
        W.wireSpans.push(sp); prevP.spans.push(sp); P.spans.push(sp);
      }
      prev = tips; prevP = P;
    }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const wireMesh = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#1a1a1a' })); wireMesh.frustumCulled = false; S.add(wireMesh);
  W.wires = { geo: wg, mesh: wireMesh };
  if (transformers.length) {
    const tm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 10), std('#8d9399', 0.5, 0.6), transformers.length);
    transformers.forEach((t, i) => { _o.position.copy(t.p); _o.rotation.set(0, 0, 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); tm.setMatrixAt(i, _o.matrix); const x = { kind: 'transformer', pos: t.p.clone(), r: 0.5, inst: tm, i, alive: true, pole: t.P }; t.P.trans = x; W.explodables.push(x); });
    tm.castShadow = true; S.add(tm);
  }
  // hydrants at block corners
  for (const b of blocks) { if (b.kind === 'none' || b.kind === 'airport' || b.kind === 'airind') continue; for (const [x, z] of [[b.x0 + 0.8, b.z0 + 2.5], [b.x1 - 0.8, b.z1 - 2.5]]) hydrants.push(V3(x, SL, z)); }
  {
    const parts = [new THREE.CylinderGeometry(0.15, 0.18, 0.62, 10).translate(0, 0.31, 0), new THREE.SphereGeometry(0.15, 10, 6, 0, TAU, 0, Math.PI / 2).translate(0, 0.62, 0), new THREE.CylinderGeometry(0.06, 0.06, 0.46, 8).rotateZ(Math.PI / 2).translate(0, 0.42, 0), new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0.42, 0.14)];
    const hg = mergeGeos(parts);
    const hm = new THREE.InstancedMesh(hg, std('#e3b72a', 0.5, 0.2), hydrants.length);
    hydrants.forEach((p, i) => { _o.position.copy(p); _o.rotation.set(0, rr() * 3, 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); hm.setMatrixAt(i, _o.matrix); W.smash.push({ kind: 'hydrant', pos: p.clone(), inst: hm, i, alive: true }); });
    hm.castShadow = true; S.add(hm);
  }
  // traffic lights: each corner signal is its own breakable post
  const TL = { mats: {} };
  for (const ax of ['ew', 'ns']) for (const c of ['r', 'y', 'g']) TL.mats[ax + c] = new THREE.MeshBasicMaterial({ color: { r: '#ff3020', y: '#ffb020', g: '#30ff80' }[c], toneMapped: false });
  for (const n of net.nodes) {
    if (!n.light) continue;
    for (const e of n.edges) {
      const o = e.a === n ? e.b : e.a, ax = e.axis, dx = Math.sign(o.x - n.x), dz = Math.sign(o.z - n.z);
      // traffic coming from o toward n; its signal sits on the far right corner, facing it
      const hx = Math.min(156.4, n.x - dx * 7.2 + dz * 7.2), hz = n.z - dz * 7.2 - dx * 7.2;
      const face = dx ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : (dz > 0 ? 0 : Math.PI);
      const fx = Math.sin(face), fz = Math.cos(face);
      const P = prop('light', hx, hz, { y0: SL, h: 4.6, r: 0.09, mass: 120, brk: 8 });
      B.cyl(M.dark, 0.08, 0.09, 4.6, hx, SL, hz, 6, { part: P }); propBox(P, 0.12);
      B.box(M.black, 0.36, 1.05, 0.3, hx + fx * 0.25, SL + 3.4, hz + fz * 0.25, { ry: face, part: P });
      ['r', 'y', 'g'].forEach((c, q) => { const g = new THREE.SphereGeometry(0.11, 8, 6); g.translate(hx + fx * 0.41, SL + 4.25 - q * 0.33, hz + fz * 0.41); B.geo(TL.mats[ax + c], g, { cast: false, part: P }); });
    }
  }
  W.tl = {
    t: 0, mats: TL.mats,
    state(ax) { const t = this.t % 25; if (ax === 'ew') return t < 9 ? 'g' : t < 11.5 ? 'y' : 'r'; return t < 12.5 ? 'r' : t < 21.5 ? 'g' : t < 24 ? 'y' : 'r'; }
  };
  W.updaters.push((dt) => {
    const T = W.tl; T.t += dt;
    for (const ax of ['ew', 'ns']) { const s = T.state(ax); for (const c of ['r', 'y', 'g']) T.mats[ax + c].color.set(s === c ? { r: '#ff3020', y: '#ffb020', g: '#30ff80' }[c] : '#1a1a1a'); }
  });

  /* ---------- stop signs on the stem of every T junction ---------- */
  M.stop = std('#ffffff', 0.45, 0.1, { map: Tex.make(128, 128, (g, w, h) => {
    g.fillStyle = '#b3141b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 6; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4, rx = w / 2 + Math.cos(a) * w * 0.455, ry = h / 2 - Math.sin(a) * h * 0.455; i ? g.lineTo(rx, ry) : g.moveTo(rx, ry); }
    g.closePath(); g.stroke();
    g.fillStyle = '#f4f1ea'; g.font = "900 38px 'Nunito', Arial, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', w / 2, h / 2 + 2);
  }, { repeat: false }) });
  M.stop.userData.dt = 0.35;
  for (const n of net.nodes) {
    if (!n.stop) continue;
    for (const e of n.edges) {
      if (!(e.a === n ? e.stemA : e.stemB)) continue;
      const o = e.a === n ? e.b : e.a, dx = Math.sign(o.x - n.x), dz = Math.sign(o.z - n.z);
      const x = n.x + dx * 9.6 + dz * (HW + 0.9), z = n.z + dz * 9.6 - dx * (HW + 0.9);
      if (x < -331 || x > 156.5 || z > 122) continue;
      const face = Math.atan2(dx, dz), fx = Math.sin(face), fz = Math.cos(face);
      const P = prop('stop', x, z, { y0: SL, h: 2.75, r: 0.05, mass: 22, brk: 3.5 });
      B.cyl(M.metal, 0.035, 0.035, 2.4, x, SL, z, 6, { part: P }); propBox(P, 0.08);
      const fg = new THREE.CircleGeometry(0.38, 8, Math.PI / 8); fg.rotateY(face); fg.translate(x + fx * 0.05, SL + 2.32, z + fz * 0.05); B.geo(M.stop, fg, { part: P });
      const bg = new THREE.CircleGeometry(0.38, 8, Math.PI / 8); bg.rotateY(face + Math.PI); bg.translate(x + fx * 0.04, SL + 2.32, z + fz * 0.04); B.geo(M.metal, bg, { part: P });
    }
  }

  /* ---------- street furniture: lamps, bins, news boxes, benches, mailboxes, meters, cones ---------- */
  M.orange = std('#f06a1c', 0.6);
  const walkable = (x, z) => blocks.some(b => b.kind !== 'none' && b.kind !== 'airport' && b.kind !== 'airind' && b.kind !== 'shore' && x > b.x0 + 0.2 && x < b.x1 - 0.2 && z > b.z0 + 0.2 && z < b.z1 - 0.2);
  // (x, z) on a curb, the road on side (sx, sz) of it
  const lamp = (x, z, sx, sz) => {
    if (!walkable(x, z) || near(x, z, 1.6)) return;
    const P = prop('lamp', x, z, { y0: SL, h: 7.4, r: 0.1, mass: 150, brk: 7.5 });
    B.cyl(M.dark, 0.06, 0.11, 7.1, x, SL, z, 7, { part: P }); propBox(P, 0.13);
    B.cyl(M.dark, 0.14, 0.14, 0.5, x, SL, z, 8, { part: P });
    B.box(M.dark, sx ? 1.7 : 0.08, 0.08, sz ? 1.7 : 0.08, x + sx * 0.85, SL + 7.0, z + sz * 0.85, { part: P });
    B.box(M.dark, sx ? 0.62 : 0.3, 0.16, sz ? 0.62 : 0.3, x + sx * 1.72, SL + 6.9, z + sz * 1.72, { part: P });
    B.box(M.emWarm, sx ? 0.5 : 0.2, 0.03, sz ? 0.5 : 0.2, x + sx * 1.72, SL + 6.86, z + sz * 1.72, { cast: false, part: P });
    W.lampHeads.push({ p: V3(x + sx * 1.72, SL + 6.7, z + sz * 1.72), P });
  };
  const bin = (x, z) => {
    if (!walkable(x, z) || near(x, z, 1.1)) return;
    const P = prop('bin', x, z, { y0: SL, h: 1.0, r: 0.3, mass: 22, brk: 2 });
    B.cyl(M.dumpster, 0.29, 0.25, 0.92, x, SL, z, 10, { part: P }); propBox(P, 0.28);
    B.cyl(M.black, 0.31, 0.31, 0.08, x, SL + 0.92, z, 10, { part: P });
  };
  const news = (x, z, ry, mat) => {
    if (!walkable(x, z) || near(x, z, 1.0)) return;
    const P = prop('news', x, z, { y0: SL, h: 1.05, r: 0.28, mass: 35, brk: 2.5, ry });
    B.box(mat, 0.5, 0.75, 0.45, x, SL + 0.3, z, { ry, part: P }); propBox(P, 0.27);
    B.box(M.dglass, 0.4, 0.22, 0.02, x + Math.sin(ry) * 0.23, SL + 0.72, z + Math.cos(ry) * 0.23, { ry, part: P });
    B.box(M.dark, 0.06, 0.3, 0.06, x, SL, z, { part: P });
  };
  const bench = (x, z, ry) => {
    if (!walkable(x, z) || near(x, z, 1.6)) return;
    const along = Math.abs(Math.sin(ry)) > 0.5;   // seat runs along x when facing +-z
    const P = prop('bench', x, z, { y0: SL, h: 0.9, r: 0.5, mass: 45, brk: 3, ry });
    B.box(M.wood, 1.8, 0.06, 0.45, x, SL + 0.44, z, { ry, part: P });
    B.box(M.wood, 1.8, 0.36, 0.05, x - Math.sin(ry) * 0.22, SL + 0.52, z - Math.cos(ry) * 0.22, { ry, part: P });
    for (const s of [-0.75, 0.75]) B.box(M.dark, 0.06, 0.44, 0.4, x + Math.cos(ry) * s, SL, z - Math.sin(ry) * s, { ry, part: P });
    propBox(P, along ? 0.28 : 0.92, along ? 0.92 : 0.28);
  };
  const mailbox = (x, z, ry) => {
    if (!walkable(x, z) || near(x, z, 1.2)) return;
    const P = prop('mail', x, z, { y0: SL, h: 1.3, r: 0.3, mass: 60, brk: 4, ry });
    B.box(M.blueP, 0.52, 0.8, 0.46, x, SL + 0.22, z, { ry, part: P }); propBox(P, 0.3);
    const top = new THREE.CylinderGeometry(0.26, 0.26, 0.46, 12, 1, false, 0, Math.PI); top.rotateX(Math.PI / 2); top.rotateZ(Math.PI / 2); top.rotateY(ry); top.translate(x, SL + 1.02, z); B.geo(M.blueP, top, { part: P });
    for (const s of [-0.2, 0.2]) B.box(M.dark, 0.06, 0.22, 0.4, x + Math.cos(ry) * s, SL, z - Math.sin(ry) * s, { ry, part: P });
  };
  const meter = (x, z) => {
    if (!walkable(x, z) || near(x, z, 0.9)) return;
    const P = prop('meter', x, z, { y0: SL, h: 1.45, r: 0.08, mass: 15, brk: 2.5 });
    B.cyl(M.dark, 0.035, 0.04, 1.1, x, SL, z, 6, { part: P }); propBox(P, 0.09);
    B.box(M.metal, 0.2, 0.32, 0.16, x, SL + 1.1, z, { part: P });
    B.box(M.dglass, 0.14, 0.1, 0.17, x, SL + 1.24, z, { part: P });
  };
  const cone = (x, z, y0 = SL) => {
    if (near(x, z, 0.5)) return;
    const P = prop('cone', x, z, { y0, h: 0.72, r: 0.18, mass: 3, brk: 0.4 });
    B.cyl(M.orange, 0.03, 0.17, 0.68, x, y0 + 0.04, z, 10, { part: P }); propBox(P, 0.16);
    B.cyl(M.white, 0.085, 0.11, 0.13, x, y0 + 0.36, z, 10, { part: P });
    B.box(M.orange, 0.42, 0.04, 0.42, x, y0, z, { part: P });
  };
  const barrier = (x, z, ry, y0 = SL) => {
    if (near(x, z, 1.2)) return;
    const along = Math.abs(Math.sin(ry)) > 0.5;
    const P = prop('barrier', x, z, { y0, h: 1.05, r: 0.5, mass: 25, brk: 2, ry });
    for (let q = 0; q < 4; q++) B.box(q % 2 ? M.white : M.orange, 0.4, 0.24, 0.05, x + Math.cos(ry) * (q - 1.5) * 0.4, y0 + 0.78, z - Math.sin(ry) * (q - 1.5) * 0.4, { ry, part: P });
    for (const s of [-0.7, 0.7]) B.box(M.dark, 0.05, 0.9, 0.5, x + Math.cos(ry) * s, y0, z - Math.sin(ry) * s, { ry, part: P });
    propBox(P, along ? 0.26 : 0.85, along ? 0.85 : 0.26);
  };
  for (const b of blocks) {
    if (b.kind === 'none' || b.kind === 'airport' || b.kind === 'airind' || b.kind === 'shore' || b.kind === 'rental') continue;
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    // lamps on the two curbs the utility poles do not use (each road gets light from one side)
    for (const f of [0.22, 0.72]) { lamp(b.x0 + w * f, b.z0 + 0.55, 0, -1); lamp(b.x0 + 0.55, b.z0 + d * (f + 0.04), -1, 0); }
    const busy = b.kind === 'com' || b.kind === 'mix';
    // bins and news boxes near the corners, benches mid-block facing the street
    bin(b.x0 + 4.2, b.z0 + 0.65); bin(b.x1 - 5.5, b.z1 - 0.65);
    if (busy) { news(b.x0 + 6.0, b.z0 + 0.75, Math.PI, M.blueP); news(b.x0 + 6.7, b.z0 + 0.75, Math.PI, M.red); news(b.x1 - 0.75, b.z0 + 8.5, Math.PI / 2, M.yellowP); }
    if (b.kind !== 'ind') { bench(b.x0 + w * 0.5, b.z0 + 0.75, Math.PI); bench(b.x1 - 0.75, b.z0 + d * 0.5, Math.PI / 2); }
    if (b.kind === 'res' || b.kind === 'mix') mailbox(b.x0 + 2.6, b.z1 - 0.65, 0);
    if (b.kind === 'ind') {
      // road works: a coned-off strip with barriers on one curb
      const cz = b.z0 + 0.6, cx0 = b.x0 + w * 0.35;
      for (let q = 0; q < 6; q++) cone(cx0 + q * 2.2, cz);
      barrier(cx0 - 1.6, cz + 0.2, Math.PI); barrier(cx0 + 13.6, cz + 0.2, Math.PI);
    }
  }

  /* ---------- street parking along the curbs ---------- */
  for (const e of net.edges) {
    const L = e.len; if (L < 34) continue;
    for (let s = 15; s < L - 15; s += 7.2) {
      const x = lerp(e.a.x, e.b.x, s / L), z = lerp(e.a.z, e.b.z, s / L);
      for (const side of [-1, 1]) {
        if (rr() < 0.35) continue;
        const px = e.axis === 'ns' ? x + side * OAHU.PARK : x, pz = e.axis === 'ns' ? z : z + side * OAHU.PARK;
        if (px < -330 || pz > 122) continue;
        if (e.name === 'Aolele St' && side < 0) continue;
        // right-hand traffic: parked along the flow of its side
        const yaw = e.axis === 'ns' ? (side > 0 ? Math.PI : 0) : (side > 0 ? Math.PI / 2 : -Math.PI / 2);
        W.parking.push({ x: px, z: pz, yaw, kind: 'street' });
      }
    }
  }

  /* ---------- backdrop: Pearl Harbor (west), the Koʻolau and Mount Kaʻala, downtown, Diamond Head ---------- */
  const haze = new THREE.Color('#bcd3e0');
  const terrain = (o) => {
    const g = new THREE.PlaneGeometry(o.x1 - o.x0, o.z1 - o.z0, o.nx, o.nz); g.rotateX(-Math.PI / 2); g.translate((o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3), c0 = new THREE.Color(o.c0), c1 = new THREE.Color(o.c1), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), hh = o.h(x, z); p.setY(i, hh);
      const k = clamp(o.shade ? o.shade(x, z, hh) : hh / (o.hmax || 400), 0, 1);
      c.copy(c0).lerp(c1, k);
      if (o.hazeK) c.lerp(haze, clamp(o.hazeK(x, z), 0, 0.85));
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: !!o.flat, fog: o.fog !== false }));
    m.receiveShadow = false; m.castShadow = false; S.add(m); return m;
  };
  // Kalihi valley hills rising behind the town
  terrain({
    x0: -900, x1: 3600, z0: -1320, z1: -158, nx: 150, nz: 44, c0: '#4f7a3a', c1: '#6f9150', hmax: 300, fog: true,
    h: (x, z) => { const d = Math.max(0, -z - 160); const ridge = Math.abs(Math.sin(x * 0.011 + fbm(x * 0.003, z * 0.003) * 4)); const back = clamp((z + 1320) / 380, 0, 1); return Math.pow(d, 1.08) * 0.24 * (0.55 + 0.45 * ridge) * (0.7 + 0.6 * fbm(x * 0.004 + 9, z * 0.004)) * back * back * (3 - 2 * back); },
    shade: (x, z, hh) => 1 - Math.abs(Math.sin(x * 0.011 + fbm(x * 0.003, z * 0.003) * 4))
  });
  // little houses dotting the lower slopes
  for (let k = 0; k < 140; k++) {
    const x = rf(-500, 1200), z = rf(-420, -175); const d = Math.max(0, -z - 160);
    const hh = Math.pow(d, 1.08) * 0.24 * (0.55 + 0.45 * Math.abs(Math.sin(x * 0.011 + fbm(x * 0.003, z * 0.003) * 4))) * (0.7 + 0.6 * fbm(x * 0.004 + 9, z * 0.004));
    B.box(fac('house', rp(PAL_HOUSE)), rf(7, 11), 3.2, rf(6, 9), x, hh - 0.6, z, { uv: TILE.house, cast: false });
    B.box(rp([M.corrG, M.corrR, M.corr]), rf(8, 12), 0.6, rf(7, 10), x, hh + 2.6, z, { cast: false });
  }
  // the Koʻolau: jagged, fluted green cliffs to the north
  terrain({
    x0: -2200, x1: 3600, z0: -3400, z1: -1150, nx: 220, nz: 40, c0: '#3f6a3a', c1: '#7aa070', flat: true, fog: false,
    h: (x, z) => { const rz = -2050 + Math.sin(x * 0.0014) * 220; const d = Math.abs(z - rz); const prof = Math.pow(Math.max(0, 1 - d / 900), 1.25); const flute = 0.62 + 0.38 * Math.abs(Math.sin(x * 0.03 + fbm(x * 0.002, z * 0.002) * 6)); return prof * 560 * flute * (0.8 + 0.4 * fbm(x * 0.001, z * 0.001)); },
    shade: (x, z, hh) => clamp(hh / 520, 0, 1) * (0.5 + 0.5 * Math.abs(Math.sin(x * 0.03))),
    hazeK: (x, z) => 0.35 + Math.hypot(x, z) / 9000
  });
  // Mount Kaʻala and the Waiʻanae range, far north-west
  terrain({
    x0: -6200, x1: -2400, z0: -4800, z1: 900, nx: 70, nz: 120, c0: '#4b6f55', c1: '#8aa292', flat: true, fog: false,
    h: (x, z) => { const rx = -3900 + Math.sin(z * 0.0009) * 260; const d = Math.abs(x - rx); const amp = 420 + 520 * Math.exp(-(((z + 2600) / 900) ** 2)); const prof = Math.pow(Math.max(0, 1 - d / 1300), 1.3); const flute = 0.6 + 0.4 * Math.abs(Math.sin(z * 0.024 + fbm(x * 0.002, z * 0.002) * 5)); return Math.min(prof * amp * flute * (0.8 + 0.4 * fbm(x * 0.0012, z * 0.0012)), 880); },
    shade: (x, z, hh) => clamp(hh / 700, 0, 1),
    hazeK: () => 0.55
  });
  // Diamond Head to the far south-east
  terrain({
    x0: 2200, x1: 3600, z0: 300, z1: 1500, nx: 60, nz: 50, c0: '#7a8a62', c1: '#a8a888', flat: true, fog: false,
    h: (x, z) => { const r = Math.hypot(x - 2900, z - 900); return Math.max(-2, Math.exp(-(((r - 330) / 140) ** 2)) * 230 * (0.85 + 0.3 * fbm(x * 0.01, z * 0.01)) + Math.max(0, 1 - r / 640) * 40 - 8); },
    hazeK: () => 0.5
  });
  // Pearl Harbor: piers, grey ships, gantry cranes
  {
    const navy = std('#7f8a92', 0.7, 0.2), crane = std('#c0392b', 0.6, 0.3), craneW = std('#e8e8e8', 0.6, 0.3);
    for (const [x, z, len] of [[-700, -300, 260], [-820, -60, 300], [-760, 200, 240], [-1050, -180, 320]]) { B.box(M.conc, len, 2.2, 24, x, -1.0, z, { big: true, cast: false }); }
    for (const [x, z, len, r] of [[-700, -326, 150, 0], [-820, -88, 180, 0], [-760, 226, 120, 0], [-1060, -150, 200, 0], [-900, 80, 110, 0.4]]) {
      const g = grp(S, x, -0.8, z); g.rotation.y = r;
      mesh(new THREE.BoxGeometry(len, 9, 18), navy, g, 0, 3.5, 0); mesh(new THREE.BoxGeometry(len * 0.25, 10, 12), navy, g, -len * 0.1, 12, 0); mesh(new THREE.BoxGeometry(6, 18, 6), navy, g, -len * 0.1, 20, 0);
    }
    for (let k = 0; k < 6; k++) {
      const g = grp(S, -620 - k * 70, 0, -360 + (k % 2) * 520);
      for (const [dx, dz] of [[-6, -8], [6, -8], [-6, 8], [6, 8]]) mesh(new THREE.BoxGeometry(1.6, 44, 1.6), k % 2 ? craneW : crane, g, dx, 22, dz);
      mesh(new THREE.BoxGeometry(14, 3, 18), k % 2 ? craneW : crane, g, 0, 44, 0); mesh(new THREE.BoxGeometry(3, 3, 80), k % 2 ? crane : craneW, g, 0, 48, -16);
    }
  }
  // downtown Honolulu skyline to the east, with Aloha Tower
  {
    const tw = [];
    for (let k = 0; k < 34; k++) { const x = rf(620, 1500), z = rf(-170, 100), w = rf(24, 40), d = rf(24, 40), h = rf(40, 170); B.box(fac('tower', rp(['#cfd8de', '#e6e2d6', '#aab8c2', '#d8d0c0'])), w, h, d, x, 0, z, { uv: TILE.tower, cast: false }); }
    const atM = std('#7a8f8a', 0.6, 0.3);
    B.box(M.white, 14, 46, 14, 560, 0, 112, { cast: false }); B.box(atM, 16, 6, 16, 560, 46, 112, { cast: false });
    const ac = new THREE.ConeGeometry(9, 12, 4); ac.rotateY(Math.PI / 4); ac.translate(560, 58, 112); B.geo(atM, ac, { cast: false });
    sign('ALOHA', 560, 40, 104.9, Math.PI, 10, { color: '#1d2a3a', size: 70, pad: 6 });
  }
  // clouds hugging the mountains
  {
    const ct = OT.cloud();
    const cloud = (x, y, z, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, fog: false, transparent: true, opacity: rf(0.75, 0.95), depthWrite: false })); sp.position.set(x, y, z); sp.scale.set(s, s * 0.5, 1); S.add(sp); };
    for (let k = 0; k < 18; k++) cloud(rf(-1800, 3200), rf(380, 560), rf(-2300, -1700), rf(500, 900));
    for (let k = 0; k < 8; k++) cloud(rf(-4300, -3500), rf(500, 760), rf(-3200, -1900), rf(600, 1000));
    for (let k = 0; k < 6; k++) cloud(rf(-1000, 2500), rf(700, 900), rf(800, 2200), rf(600, 1000));
  }
  // an airliner on approach now and then
  {
    const g = new THREE.Group(); const pw = std('#f4f4f4', 0.4, 0.3);
    const f = mesh(new THREE.CapsuleGeometry(2.2, 34, 4, 12), pw, g, 0, 0, 0); f.rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(6, 0.4, 36), pw, g, 0, -0.6, 0); mesh(new THREE.BoxGeometry(4, 7, 0.5), std('#c0392b', 0.5), g, -17, 4, 0); mesh(new THREE.BoxGeometry(3, 0.3, 11), pw, g, -17, 1.4, 0);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.fog = false; } });
    S.add(g); let t = 0.2;
    W.updaters.push((dt) => { t = (t + dt / 85) % 1; const x = lerp(-3800, 2600, t); g.position.set(x, 260 - t * 210 + 30, 520); g.rotation.set(0, 0, -0.05); g.visible = t < 0.95; });
  }

  // the Naza Space Center (naza.js)
  if (typeof NazaSite !== 'undefined') NazaSite.build(Object.assign({}, SK, { S, blocks, int, poi, loc, palmB, tree, fence, wall, glassPane, parkSpot, rr, ri, rp }));

  B.flush();
  W.grid = buildBoxGrid(W.boxes);
  W.staticCount = W.boxes.length;
  W.signs = signs;
  return W;
}
