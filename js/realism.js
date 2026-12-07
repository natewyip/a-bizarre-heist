'use strict';
/* =========================================================
   realism.js — the world gets solid and physical.
   · climb onto anything up to head height (Space at a ledge)
   · cars have their real shape: stand on the hood or the roof,
     ride along, get thrown off when the driver slams the brakes
   · bullet holes, blood spray and pools that stay
   · brass and shotgun shells that bounce and lie on the ground
   · gun smoke, hard landings, fall damage, a sprint FOV kick
   · a day and night cycle with street lamps and headlights
   · rain storms: wet shiny roads, splashes, less grip, thunder
   ========================================================= */

/* ---------------- car shapes: hood, windscreen, roof, trunk ---------------- */
const CarShape = {
  cache: {},
  /* [z0, z1, top] slices along the car (local z, + is the front), top above the car's base */
  of(c) {
    const k = c.type; if (this.cache[k]) return this.cache[k];
    const T = c.T, L = T.len, H = T.h, out = [];
    const add = (z0, z1, top) => out.push({ z0, z1, top });
    if (T.body === 'sedan') {
      const zf = L / 2 - (0.86 + (L - 4.3) * 0.22), zA = zf - 0.35, zRf = zA - 0.68, zC = -L / 2 + 0.85, zRr = zC + 0.5, belt = H * 0.62;
      add(zA, L / 2, belt); add(zRf, zA, (belt + H) / 2); add(zRr, zRf, H); add(zC, zRr, (belt + H) / 2); add(-L / 2, zC, belt);
    } else if (T.body === 'suv') {
      const zf = L / 2 - 0.98, zA = zf - 0.42, zRf = zA - 0.62, belt = H * 0.6;
      add(zA, L / 2, belt); add(zRf, zA, (belt + H) / 2); add(-L / 2, zRf, H);
    } else if (T.body === 'van') { add(L / 2 - 0.75, L / 2, H * 0.52); add(L / 2 - 1.3, L / 2 - 0.75, H * 0.78); add(-L / 2, L / 2 - 1.3, H); }
    else if (T.body === 'truck') { add(L / 2 - 2.0, L / 2, H * 0.74); add(-L / 2, L / 2 - 2.0, H); }
    else if (T.body === 'swat') { add(L / 2 - 1.1, L / 2, H * 0.6); add(-L / 2, L / 2 - 1.1, H); }
    else add(-L / 2, L / 2, H * 0.7);
    return (this.cache[k] = out);
  },
  /* the highest surface under a footprint of radius k that is at or below yMax (world y), or null */
  groundAt(c, x, z, k, yMax) {
    if (c.disposed || c.flipped) return null;
    const l = c.local({ x, z }), hw = c.T.w / 2;
    if (Math.abs(l.x) > hw + k || Math.abs(l.z) > c.T.len / 2 + k) return null;
    let g = null;
    for (const s of this.of(c)) {
      if (l.z + k < s.z0 || l.z - k > s.z1) continue;
      const y = c.y + s.top; if (y > yMax) continue;
      if (g === null || y > g) g = y;
    }
    return g;
  },
  /* the surface straight above a point (for climbing), or null */
  topAt(c, x, z) {
    if (c.disposed) return null;
    const l = c.local({ x, z }); if (Math.abs(l.x) > c.T.w / 2 || Math.abs(l.z) > c.T.len / 2) return null;
    for (const s of this.of(c)) if (l.z >= s.z0 && l.z <= s.z1) return c.y + s.top;
    return null;
  },
  /* push a mover out of the car's real (rotated) outline */
  resolve(e, c) {
    if (c.disposed || (typeof OpenWorld !== 'undefined' && e === Player && OpenWorld.car === c)) return;
    const T = c.T, hw = T.w / 2, hl = T.len / 2, R = e.R;
    let l = c.local(e.pos);
    if (Math.abs(l.x) > hw + R || Math.abs(l.z) > hl + R) return;
    if (e.pos.y + e.H <= c.y + 0.01) return;
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    let lx = l.x, lz = l.z, moved = false;
    for (const s of this.of(c)) {
      if (e.pos.y >= c.y + s.top - 0.37) continue;
      const cx = clamp(lx, -hw, hw), cz = clamp(lz, s.z0, s.z1), dx = lx - cx, dz = lz - cz, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      if (d2 > 1e-10) { const d = Math.sqrt(d2), p = R - d; lx += dx / d * p; lz += dz / d * p; }
      else {
        // deep inside: out through the nearest side of the whole car
        const a = hw - lx, b = lx + hw, f = hl - lz, r = lz + hl, m = Math.min(a, b, f, r);
        if (m === a) lx = hw + R; else if (m === b) lx = -hw - R; else if (m === f) lz = hl + R; else lz = -hl - R;
      }
      moved = true;
    }
    if (moved) { e.pos.x = c.pos.x + lx * cs + lz * sn; e.pos.z = c.pos.z - lx * sn + lz * cs; }
  }
};

(function patchPhysics() {
  const P0 = Phys;
  P0.resolve = function (e, boxes) {
    for (const b of boxes) {
      if (b.car) { CarShape.resolve(e, b.car); continue; }
      if (e.pos.y + e.H <= b.min.y + 0.01 || e.pos.y >= b.max.y - 0.37) continue;
      const cx = clamp(e.pos.x, b.min.x, b.max.x), cz = clamp(e.pos.z, b.min.z, b.max.z);
      const dx = e.pos.x - cx, dz = e.pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= e.R * e.R) continue;
      if (d2 > 1e-10) { const d = Math.sqrt(d2), push = e.R - d; e.pos.x += dx / d * push; e.pos.z += dz / d * push; }
      else {
        const l = e.pos.x - b.min.x, r = b.max.x - e.pos.x, n = e.pos.z - b.min.z, f = b.max.z - e.pos.z, m = Math.min(l, r, n, f);
        if (m === l) e.pos.x = b.min.x - e.R; else if (m === r) e.pos.x = b.max.x + e.R; else if (m === n) e.pos.z = b.min.z - e.R; else e.pos.z = b.max.z + e.R;
      }
    }
  };
  P0.ground = function (e, boxes) {
    let g = this.base(e.pos.x, e.pos.z); e._onCar = null;
    const k = e.R * 0.6;
    for (const b of boxes) {
      if (e.pos.x + k < b.min.x || e.pos.x - k > b.max.x || e.pos.z + k < b.min.z || e.pos.z - k > b.max.z) continue;
      if (b.car) {
        if (e === Player && typeof OpenWorld !== 'undefined' && OpenWorld.car === b.car) continue;
        const y = CarShape.groundAt(b.car, e.pos.x, e.pos.z, k, e.pos.y + 0.38);
        if (y !== null && y > g) { g = y; e._onCar = b.car; }
        continue;
      }
      if (b.max.y > e.pos.y + 0.38) continue;
      if (b.max.y > g) { g = b.max.y; e._onCar = null; }
    }
    return g;
  };
  // climbing: while a mantle plays, the player is moved by the animation, not by physics
  const baseMove = P0.move;
  P0.move = function (e, dt) {
    if (e === Player && Realism.mant) return Realism.mantleStep(dt);
    return baseMove.call(this, e, dt);
  };
})();

/* ---------------- textures ---------------- */
function rlCanvasTex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
function rlBlob(g, cx, cy, r, jag, n = 22) {
  g.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1 - jag + Math.random() * jag * 2); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.closePath(); g.fill();
}

const Realism = {
  t: 0, W: null, laterQ: [],
  decals: [], pools: [], brass: [],
  hour: 9.5, raining: 0, rainTarget: 0, wet: 0, weatherT: 140, boltT: 30, flashK: 0,
  mant: null, ride: null, dip: 0, fovK: 0, fovSet: false,
  get s() { return typeof Gfx !== 'undefined' ? Gfx.s : { gore: true, dayNight: true, weather: true, gfx: 'high' }; },
  get q() { return (typeof Gfx !== 'undefined' && Gfx.s.gfx) || 'high'; },
  later(t, fn) { this.laterQ.push({ t, fn }); },

  /* ---------- shared looks ---------- */
  init() {
    if (this.mats) return;
    const hole = rlCanvasTex(64, 64, (g, w) => {
      const c = w / 2;
      g.fillStyle = 'rgba(150,142,130,0.30)'; rlBlob(g, c, c, 27, 0.3);
      g.fillStyle = 'rgba(92,86,78,0.55)'; rlBlob(g, c, c, 17, 0.35);
      g.strokeStyle = 'rgba(25,22,20,0.55)'; g.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, L = 12 + Math.random() * 16; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * L * 0.5 + Math.random() * 4 - 2, c + Math.sin(a) * L * 0.5 + Math.random() * 4 - 2); g.lineTo(c + Math.cos(a) * L, c + Math.sin(a) * L); g.stroke(); }
      const gr = g.createRadialGradient(c, c, 0, c, c, 9); gr.addColorStop(0, 'rgba(6,5,5,1)'); gr.addColorStop(0.55, 'rgba(18,16,14,0.95)'); gr.addColorStop(1, 'rgba(40,36,32,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, 9, 0, TAU); g.fill();
    });
    const splat = (seed) => rlCanvasTex(128, 128, (g, w) => {
      const c = w / 2;
      g.fillStyle = 'rgba(96,6,8,0.92)'; rlBlob(g, c, c, 22 + seed * 4, 0.35, 28);
      for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, d = 22 + Math.random() * 34, r = 2 + Math.random() * 6; g.fillStyle = `rgba(${90 + Math.random() * 30 | 0},6,8,${0.7 + Math.random() * 0.3})`; rlBlob(g, c + Math.cos(a) * d, c + Math.sin(a) * d, r, 0.3, 10); }
      g.strokeStyle = 'rgba(100,8,10,0.85)'; g.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const a = Math.random() * TAU; g.lineWidth = 2 + Math.random() * 3; g.beginPath(); g.moveTo(c + Math.cos(a) * 18, c + Math.sin(a) * 18); g.lineTo(c + Math.cos(a) * (40 + Math.random() * 20), c + Math.sin(a) * (40 + Math.random() * 20)); g.stroke(); }
      const gr = g.createRadialGradient(c, c, 0, c, c, 26); gr.addColorStop(0, 'rgba(40,0,2,0.55)'); gr.addColorStop(1, 'rgba(40,0,2,0)'); g.fillStyle = gr; g.beginPath(); g.arc(c, c, 26, 0, TAU); g.fill();
    });
    const pool = rlCanvasTex(128, 128, (g, w) => {
      const c = w / 2; g.fillStyle = 'rgba(78,4,6,0.95)'; rlBlob(g, c, c, 50, 0.16, 36);
      const gr = g.createRadialGradient(c - 10, c - 12, 4, c, c, 52); gr.addColorStop(0, 'rgba(150,40,40,0.35)'); gr.addColorStop(0.5, 'rgba(60,0,2,0.1)'); gr.addColorStop(1, 'rgba(30,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, 52, 0, TAU); g.fill();
    });
    const dm = (map, rough, metal = 0) => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: rough, metalness: metal });
    this.mats = { hole: dm(hole, 0.95), splat: [dm(splat(0), 0.3), dm(splat(1), 0.3), dm(splat(2), 0.3)], pool: dm(pool, 0.12, 0.1) };
    this.plane = new THREE.PlaneGeometry(1, 1);
    this.geo = { pistol: new THREE.CylinderGeometry(0.0048, 0.0048, 0.02, 8), rifle: new THREE.CylinderGeometry(0.0058, 0.0058, 0.046, 8), shell: new THREE.CylinderGeometry(0.0105, 0.0105, 0.066, 10) };
    this.brassMat = MAT.std('#d4a63a', 0.28, 1); this.shellMat = MAT.std('#a81e1e', 0.55, 0.05);
  },
  maxDecals() { return { low: 30, medium: 70, high: 140, ultra: 220 }[this.q] || 120; },

  /* ---------- the world changed: forget the old one's things ---------- */
  sync() {
    const W = World.cur;
    if (W === this.W) return !!W;
    this.W = W; this.decals = []; this.pools = []; this.brass = []; this.laterQ = []; this.mant = null; this.ride = null;
    this.sky = null; this.rain = null; this.lamps = null; this.head = null; this.stopRainSnd();
    if (W && W.kind === 'oahu' && W.sun) this.buildSky(W);
    return !!W;
  },

  /* ---------- decals ---------- */
  near(x, z, r) { const W = World.cur; return W.grid ? W.grid.near(x, z, r) : W.boxes; },
  /* which face of which box a point sits on */
  faceAt(p, dir) {
    let best = null, bd = 0.07;
    for (const b of this.near(p.x, p.z, 1.2)) {
      if (b.car || b.prop || b.noBullet || b.noDecal) continue;
      if (p.x < b.min.x - 0.06 || p.x > b.max.x + 0.06 || p.y < b.min.y - 0.06 || p.y > b.max.y + 0.06 || p.z < b.min.z - 0.06 || p.z > b.max.z + 0.06) continue;
      const F = [[p.x - b.min.x, -1, 0, 0], [b.max.x - p.x, 1, 0, 0], [p.y - b.min.y, 0, -1, 0], [b.max.y - p.y, 0, 1, 0], [p.z - b.min.z, 0, 0, -1], [b.max.z - p.z, 0, 0, 1]];
      for (const f of F) { const d = Math.abs(f[0]); if (d < bd && (!dir || f[1] * dir.x + f[2] * dir.y + f[3] * dir.z < 0.05)) { bd = d; best = V3(f[1], f[2], f[3]); } }
    }
    return best;
  },
  decal(mat, p, n, size, list = this.decals, max = this.maxDecals()) {
    const W = World.cur; if (!W) return null;
    const m = new THREE.Mesh(this.plane, mat);
    m.position.copy(p).addScaledVector(n, 0.008 + Math.random() * 0.004);
    m.lookAt(m.position.clone().add(n)); m.rotateZ(Math.random() * TAU);
    m.scale.setScalar(size); m.renderOrder = 3; m.receiveShadow = true;
    W.scene.add(m); list.push(m);
    while (list.length > max) { const o = list.shift(); if (o.parent) o.parent.remove(o); }
    return m;
  },
  bulletHole(p, dir) {
    if (!this.sync() || !this.s.gore) return;
    const n = this.faceAt(p, dir); if (!n) return;
    this.decal(this.mats.hole, p, n, rand(0.07, 0.1));
  },
  bloodSpray(p, dir) {
    if (!this.sync() || !this.s.gore) return;
    const d = dir ? dir.clone() : V3(rand(-1, 1), 0, rand(-1, 1)); if (d.lengthSq() < 1e-6) d.set(1, 0, 0); d.normalize();
    // the wall behind them
    if (Math.random() < 0.7) {
      let best = 2.4;
      for (const b of this.near(p.x, p.z, 2.6)) { if (b.car || b.prop || b.noBullet) continue; const t = rayBox(p, d, b, best); if (t < best) best = t; }
      if (best < 2.4) { const hp = p.clone().addScaledVector(d, best), n = this.faceAt(hp, d); if (n) this.decal(pick(this.mats.splat), hp, n, rand(0.35, 0.8) * (1 - best / 4)); }
    }
    // drops on the floor
    if (Math.random() < 0.8) {
      const fx = p.x + d.x * rand(0.2, 1.1), fz = p.z + d.z * rand(0.2, 1.1);
      const gy = typeof worldGroundY === 'function' ? worldGroundY(fx, fz, p.y) : floorUnder(p);
      this.decal(pick(this.mats.splat), V3(fx, gy, fz), V3(0, 1, 0), rand(0.25, 0.6));
    }
  },
  deathPool(e) {
    if (!this.sync() || !this.s.gore) return;
    this.later(0.9, () => {
      if (World.cur !== this.W) return;
      const p = e.root ? e.root.position : e.pos;
      const gy = typeof worldGroundY === 'function' ? worldGroundY(p.x, p.z, p.y + 0.5) : 0.01;
      const m = this.decal(this.mats.pool, V3(p.x + rand(-0.2, 0.2), gy, p.z + rand(-0.2, 0.2)), V3(0, 1, 0), 0.15, this.pools, 16);
      if (m) { m.userData.grow = rand(1.2, 1.9); m.userData.t = 0; m.renderOrder = 2; }
    });
  },

  /* ---------- brass ---------- */
  casing(P, D) {
    if (!this.sync()) return;
    const q = R.camera.quaternion, right = V3(1, 0, 0).applyQuaternion(q), up = V3(0, 1, 0).applyQuaternion(q), fwd = V3(0, 0, -1).applyQuaternion(q);
    const p = R.camera.position.clone().addScaledVector(right, 0.17).addScaledVector(up, -0.11).addScaledVector(fwd, 0.4);
    const v = right.multiplyScalar(rand(1.7, 2.7)).addScaledVector(up, rand(1.1, 1.9)).addScaledVector(fwd, rand(-0.5, 0.2));
    if (P && P.vel) v.add(P.vel);
    this.brassAt(p, v, D && D.pellets ? 'shell' : D && (D.id === 'rifle' || D.id === 'sniper') ? 'rifle' : 'pistol');
  },
  worldCasing(pos, vel) { if (!this.sync()) return; this.brassAt(pos.clone(), V3(rand(-1, 1), rand(1, 2), rand(-1, 1)).add(vel ? vel.clone().multiplyScalar(0.9) : V3()), 'pistol'); },
  brassAt(p, v, kind) {
    const W = World.cur; if (!W) return;
    const m = new THREE.Mesh(this.geo[kind], kind === 'shell' ? this.shellMat : this.brassMat);
    m.position.copy(p); m.rotation.set(rand(0, TAU), rand(0, TAU), 0); m.castShadow = false;
    W.scene.add(m);
    this.brass.push({ m, v, spin: V3(rand(-30, 30), rand(-30, 30), rand(-30, 30)), rest: false, t: 0, kind, r: kind === 'shell' ? 0.0105 : 0.005 });
    const max = { low: 12, medium: 30, high: 60, ultra: 100 }[this.q] || 50;
    while (this.brass.length > max) { const o = this.brass.shift(); if (o.m.parent) o.m.parent.remove(o.m); }
  },
  brassUpdate(dt) {
    for (let i = this.brass.length - 1; i >= 0; i--) {
      const b = this.brass[i]; b.t += dt;
      if (b.t > 45) { if (b.m.parent) b.m.parent.remove(b.m); this.brass.splice(i, 1); continue; }
      if (b.rest) continue;
      b.v.y -= 9.8 * dt; b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.spin.x * dt; b.m.rotation.y += b.spin.y * dt; b.m.rotation.z += b.spin.z * dt;
      const p = b.m.position, fl = (typeof worldGroundY === 'function' ? worldGroundY(p.x, p.z, p.y + 0.1) : 0) + b.r;
      if (p.y < fl) {
        p.y = fl;
        if (b.v.y < -1.1) {
          b.v.y = -b.v.y * 0.32; b.v.x *= 0.55; b.v.z *= 0.55; b.spin.multiplyScalar(0.5);
          const k = Sfx.distGain ? Sfx.distGain(p) : 1;
          if (k > 0.05) { if (b.kind === 'shell') Sfx.noise({ type: 'bandpass', freq: 1300, q: 3, gain: 0.06 * k, dur: 0.04 }); else Sfx.tone({ freq: rand(3300, 4600), to: rand(2600, 3200), type: 'sine', gain: 0.022 * k, dur: 0.06 }); }
        } else { b.rest = true; b.m.rotation.set(Math.PI / 2, 0, rand(0, TAU), 'YXZ'); b.m.rotation.y = rand(0, TAU); }
      }
    }
  },
  muzzleSmoke(pos, D) {
    if (this.q === 'low' || !World.cur) return;
    const fwd = V3(0, 0, -1).applyQuaternion(R.camera.quaternion);
    const n = D && D.pellets ? 3 : D && D.auto ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(FX.geo.smoke, new THREE.MeshBasicMaterial({ color: '#d9d5cd', transparent: true, opacity: 0, depthWrite: false }));
      m.position.copy(pos).addScaledVector(fwd, 0.05 + i * 0.06).add(V3(rand(-0.02, 0.02), rand(-0.02, 0.02), rand(-0.02, 0.02)));
      const s0 = rand(0.1, 0.18) * (D && (D.pellets || D.scope) ? 1.6 : 1);
      m.scale.setScalar(s0);
      const e = FX.add(m, rand(1.1, 1.8), (e, dt) => { const k = e.t / e.life; e.obj.material.opacity = 0.16 * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k); e.obj.scale.setScalar(s0 * (1 + k * 3)); e.obj.position.addScaledVector(e.vel, dt); e.vel.multiplyScalar(Math.exp(-1.5 * dt)); e.vel.y += 0.25 * dt; });
      e.own = true; e.vel.copy(fwd).multiplyScalar(rand(0.5, 1)).add(V3(rand(-0.1, 0.1), rand(0.1, 0.25), rand(-0.1, 0.1)));
    }
  },

  /* ---------- climbing ---------- */
  canClimb() {
    const W = World.cur; if (!W || W.noClimb) return false;
    if (typeof OpenWorld !== 'undefined' && Game.mode === OpenWorld) return !OpenWorld.car;
    return !!W.climb;
  },
  colTop(x, z, feet) {
    let top = -Infinity;
    for (const b of this.near(x, z, 0.8)) {
      let y0, y1;
      if (b.car) { const t = CarShape.topAt(b.car, x, z); if (t === null || (typeof OpenWorld !== 'undefined' && OpenWorld.car === b.car)) continue; y0 = b.car.y; y1 = t; }
      else { if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z || b.noClimb) continue; y0 = b.min.y; y1 = b.max.y; }
      if (y1 <= feet + 0.05 || y0 >= feet + 2.6) continue;
      if (y1 > top) top = y1;
    }
    return top;
  },
  blockedAbove(x, z, y0, y1) {
    for (const b of this.near(x, z, 0.8)) {
      if (b.car) continue;
      if (x + 0.15 < b.min.x || x - 0.15 > b.max.x || z + 0.15 < b.min.z || z - 0.15 > b.max.z) continue;
      if (b.min.y < y1 && b.max.y > y0 + 0.06) return true;
    }
    return false;
  },
  tryMantle(air) {
    const P = Player; if (!this.canClimb()) return false;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), feet = P.pos.y;
    const lo = air ? 0.3 : 0.5, hi = air ? 1.95 : 2.35;
    for (const d of [0.2, 0.42, 0.66]) {
      const x = P.pos.x + fx * (P.R + d), z = P.pos.z + fz * (P.R + d);
      const top = this.colTop(x, z, feet);
      if (!(top > feet + lo && top <= feet + hi)) continue;
      // room to stand up there, and nothing over our head on the way
      if (this.blockedAbove(x, z, top, top + P.H - 0.05)) return false;
      if (this.blockedAbove(P.pos.x, P.pos.z, feet + P.H - 0.1, top + P.H - 0.1)) return false;
      const bd = World.cur.bounds; if (bd && (x < bd.minX || x > bd.maxX || z < bd.minZ || z > bd.maxZ)) return false;
      const h = top - feet;
      this.mant = { t: 0, dur: 0.26 + h * 0.17, from: P.pos.clone(), to: V3(x + fx * 0.08, top + 0.01, z + fz * 0.08), h };
      P.vel.set(0, 0, 0); P.onGround = false;
      Sfx.noise({ type: 'bandpass', freq: 1900, q: 1, gain: 0.14, dur: 0.05 });
      Sfx.noise({ type: 'bandpass', freq: 330, q: 1.4, gain: 0.16, dur: 0.22, delay: 0.05 });
      if (typeof Quests !== 'undefined') Quests.event('climb');
      return true;
    }
    return false;
  },
  mantleStep(dt) {
    const m = this.mant, P = Player; m.t += dt;
    const k = clamp(m.t / m.dur, 0, 1), ky = smooth(clamp(k * 1.45, 0, 1)), kx = smooth(clamp((k - 0.3) / 0.7, 0, 1));
    P.pos.set(lerp(m.from.x, m.to.x, kx), lerp(m.from.y, m.to.y, ky) + Math.sin(k * Math.PI) * 0.05, lerp(m.from.z, m.to.z, kx));
    P.vel.set(0, 0, 0);
    if (k >= 1) { this.mant = null; P.pos.copy(m.to); P.onGround = true; Sfx.land(); }
  },

  /* ---------- a hard landing ---------- */
  landed(v) {
    this.dip = Math.max(this.dip, clamp(-v * 0.013, 0, 0.22));
    if (typeof OpenWorld === 'undefined' || Game.mode !== OpenWorld || Player.god) return;
    const lim = 12.6 * Math.sqrt(Player.gravMul || 1);
    if (v < -lim) {
      const d = (-v - lim) * 7;
      Player.damage(d, null); OpenWorld.shake(clamp(d / 40, 0.2, 1));
      Sfx.noise({ type: 'lowpass', freq: 160, gain: 0.5, dur: 0.2 });
      if (d > 12) UI.toast('Hard landing.', 'red', 1400);
    }
  },

  /* ---------- riding on a car ---------- */
  rideBefore() {
    const r = this.ride, P = Player; if (!r) return;
    const c = r.c; this.ride = null;
    if (c.disposed || !P.onGround) return;
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    P.pos.x = c.pos.x + r.lx * cs + r.lz * sn; P.pos.z = c.pos.z - r.lx * sn + r.lz * cs; P.pos.y = c.y + r.dy;
    P.yaw += angDiff(r.yaw, c.yaw);
    // slam the brakes (or floor it) and you go flying
    const dv = Math.hypot(c.vel.x - r.vx, c.vel.z - r.vz);
    if (dv > 0.75 && c.speed > 5 && Math.random() < 0.5) {
      P.vel.set(r.vx * 0.9, 3.2, r.vz * 0.9); P.onGround = false; P.pos.y += 0.05;
      Sfx.noise({ type: 'lowpass', freq: 400, gain: 0.25, dur: 0.12 }); UI.toast('Thrown off the car.', 'red', 1400);
    }
  },
  rideAfter() {
    const P = Player, c = P._onCar;
    if (!c || !P.onGround || c.disposed || this.mant) return;
    const l = c.local(P.pos);
    this.ride = { c, lx: l.x, lz: l.z, dy: P.pos.y - c.y, yaw: c.yaw, vx: c.vel.x, vz: c.vel.z };
  },

  /* ---------- day, night and weather (the open world only) ---------- */
  buildSky(W) {
    const sk = this.sky = { W };
    // stars
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - u * u); pos[i * 3] = Math.cos(a) * r * 2500; pos[i * 3 + 1] = Math.abs(u) * 2500 + 60; pos[i * 3 + 2] = Math.sin(a) * r * 2500; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sk.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false }));
    sk.stars.renderOrder = -9; sk.stars.frustumCulled = false; W.scene.add(sk.stars);
    // the moon
    const mt = rlCanvasTex(128, 128, (g2, w) => { const c = w / 2; const gr = g2.createRadialGradient(c - 10, c - 10, 6, c, c, 60); gr.addColorStop(0, '#fbfdff'); gr.addColorStop(1, '#c9d2e2'); g2.fillStyle = gr; g2.beginPath(); g2.arc(c, c, 60, 0, TAU); g2.fill(); g2.fillStyle = 'rgba(120,130,150,0.35)'; for (let i = 0; i < 9; i++) { g2.beginPath(); g2.arc(c + rand(-35, 35), c + rand(-35, 35), rand(4, 13), 0, TAU); g2.fill(); } });
    sk.moon = new THREE.Mesh(new THREE.CircleGeometry(48, 32), new THREE.MeshBasicMaterial({ map: mt, fog: false, toneMapped: false, transparent: true, opacity: 0 }));
    W.scene.add(sk.moon);
    // street lamps near you light the road at night
    const nL = { low: 0, medium: 3, high: 5, ultra: 8 }[this.q] || 4;
    sk.lamps = []; for (let i = 0; i < nL; i++) { const l = new THREE.PointLight('#ffd6a0', 0, 24, 1.6); l.position.set(0, -50, 0); W.scene.add(l); sk.lamps.push(l); }
    sk.lampT = 0;
    // headlights for the car you drive
    const hl = new THREE.SpotLight('#fff4e0', 0, 55, 0.62, 0.55, 1.1); hl.position.set(0, -50, 0); W.scene.add(hl, hl.target); sk.head = hl;
    sk.c = { a: new THREE.Color(), b: new THREE.Color() };
    sk.base = { emWarm: W.M && W.M.emWarm ? W.M.emWarm.color.clone() : null };
    sk.wetMats = W.M ? ['asph', 'side', 'lot', 'tarmac', 'conc', 'concD'].map(k => W.M[k]).filter(Boolean).map(m => ({ m, r: m.roughness, c: m.color.clone() })) : [];
    // rain
    this.buildRain(W);
  },
  buildRain(W) {
    const n = { low: 500, medium: 1100, high: 1900, ultra: 2800 }[this.q] || 1500;
    const pos = new Float32Array(n * 6), drops = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { drops[i * 3] = rand(-22, 22); drops[i * 3 + 1] = rand(-4, 18); drops[i * 3 + 2] = rand(-22, 22); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c3cfdc', transparent: true, opacity: 0, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; W.scene.add(m);
    const splG = new THREE.RingGeometry(0.02, 0.05, 10); splG.rotateX(-Math.PI / 2);
    const spl = []; for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(splG, new THREE.MeshBasicMaterial({ color: '#dfe8f2', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; W.scene.add(s); spl.push({ s, t: 1 }); }
    this.rain = { m, n, drops, spl, si: 0 };
  },
  covered(p) {
    for (const b of this.near(p.x, p.z, 0.5)) { if (b.car || b.min.y < p.y + 0.3) continue; if (p.x >= b.min.x && p.x <= b.max.x && p.z >= b.min.z && p.z <= b.max.z) return true; }
    return false;
  },
  skyUpdate(dt) {
    const sk = this.sky, W = this.W; if (!sk || !W.sun) return;
    const s = this.s;
    if (s.dayNight) this.hour = (this.hour + dt / 60) % 24; // a game hour every real minute
    const hr = s.dayNight ? this.hour : 13;
    const ang = (hr - 6) / 12 * Math.PI, el = Math.sin(ang);
    const day = smooth(clamp((el + 0.1) / 0.36, 0, 1)), dusk = clamp(1 - Math.abs(el) / 0.32, 0, 1), night = 1 - day;
    const st = this.raining, C = sk.c, cam = R.camera.position;
    // the sun by day, the moon by night (the same light, so shadows stay sharp)
    const sd = V3(Math.cos(ang) * 0.85, Math.max(0.16, el), 0.42).normalize();
    const md = V3(-Math.cos(ang) * 0.6, 0.9, -0.3).normalize();
    const L = day > 0.04 ? sd : md;
    W.sunOff.set(L.x * 160, L.y * 160, L.z * 160);
    W.sun.intensity = (2.35 * day * (1 - 0.72 * st) + 0.32 * night * (1 - 0.6 * st)) + this.flashK * 2.5;
    C.a.set('#fff0d4'); C.b.set('#ff9a52'); C.a.lerp(C.b, dusk * 0.8 * day); C.b.set('#94aedc'); C.a.lerp(C.b, night);
    W.sun.color.copy(C.a);
    if (W.hemi) {
      W.hemi.intensity = lerp(0.2, 0.72, day) * (1 - 0.2 * st) + 0.1 * st + this.flashK * 1.6;
      C.a.set('#d8ecff'); C.b.set('#3c4c7a'); W.hemi.color.copy(C.a).lerp(C.b, night); C.b.set('#9aa3ad'); W.hemi.color.lerp(C.b, st * 0.5);
      C.a.set('#6d6650'); C.b.set('#16161c'); W.hemi.groundColor.copy(C.a).lerp(C.b, night);
    }
    // sky, fog and the far background
    C.a.set('#ffffff'); C.b.set('#ffc49a'); C.a.lerp(C.b, dusk * 0.7); C.b.set('#141c38'); C.a.lerp(C.b, night * 0.92); C.b.set('#7d8590'); C.a.lerp(C.b, st * 0.75 * (0.4 + 0.6 * day));
    if (this.flashK > 0) { C.b.set('#e8eeff'); C.a.lerp(C.b, this.flashK * 0.6); }
    W.sky.material.color.copy(C.a);
    if (W.scene.fog) {
      C.a.set('#c4d8e4'); C.b.set('#e3b38f'); C.a.lerp(C.b, dusk * 0.6 * day); C.b.set('#0c1222'); C.a.lerp(C.b, night * 0.95); C.b.set('#7f8a94'); C.a.lerp(C.b, st * 0.8 * (0.35 + 0.65 * day));
      W.scene.fog.color.copy(C.a); if (W.scene.background && W.scene.background.isColor) W.scene.background.copy(C.a);
      W.scene.fog.far = lerp(lerp(1700, 1000, night), 380, st); W.scene.fog.near = lerp(180, 40, st);
    }
    if (W.sunDisc) { W.sunDisc.position.copy(cam).addScaledVector(sd, 2600); W.sunDisc.lookAt(cam); W.sunDisc.material.opacity = 0.95 * clamp((el + 0.04) / 0.1, 0, 1) * (1 - st); W.sunDisc.visible = W.sunDisc.material.opacity > 0.01; C.a.set('#fff8e6'); C.b.set('#ff8a40'); W.sunDisc.material.color.copy(C.a).lerp(C.b, dusk); }
    sk.moon.position.copy(cam).addScaledVector(md, 2500); sk.moon.lookAt(cam); sk.moon.material.opacity = night * (1 - st * 0.85); sk.moon.visible = sk.moon.material.opacity > 0.01;
    sk.stars.position.copy(cam); sk.stars.material.opacity = night * night * (1 - st); sk.stars.visible = sk.stars.material.opacity > 0.01;
    // lamps glow at dusk and burn at night
    const lampK = clamp((0.55 - day) / 0.4, 0, 1);
    if (sk.base.emWarm) W.M.emWarm.color.copy(sk.base.emWarm).multiplyScalar(1 + lampK * 2.2);
    if (sk.lamps.length) {
      if ((sk.lampT -= dt) <= 0) {
        sk.lampT = 0.4;
        const near = [];
        if (lampK > 0 && W.lampHeads) for (const lh of W.lampHeads) { if (lh.P && !lh.P.alive) continue; const d = (lh.p.x - cam.x) ** 2 + (lh.p.z - cam.z) ** 2; if (d < 70 * 70) near.push([d, lh.p]); }
        near.sort((a, b) => a[0] - b[0]);
        sk.lamps.forEach((l, i) => { const t = near[i]; if (t) l.position.copy(t[1]); else l.position.set(0, -60, 0); l.userData.on = !!t; });
      }
      for (const l of sk.lamps) l.intensity = l.userData.on ? lampK * 2.6 : 0;
    }
    const car = typeof OpenWorld !== 'undefined' && OpenWorld.car;
    if (car && !car.T.bike && lampK > 0.25 && !car.wreck) {
      const f = car.fwd(V3()); sk.head.position.copy(car.toWorld(0, car.T.len / 2 - 0.2, car.T.h * 0.42));
      sk.head.target.position.copy(sk.head.position).addScaledVector(f, 20).add(V3(0, -2.2, 0)); sk.head.target.updateMatrixWorld();
      sk.head.intensity = 3.2 * lampK;
    } else if (car && car.T.bike && lampK > 0.25) {
      const f = car.fwd(V3()); sk.head.position.copy(car.toWorld(0, car.T.len / 2 - 0.1, car.T.h * 0.75));
      sk.head.target.position.copy(sk.head.position).addScaledVector(f, 18).add(V3(0, -2, 0)); sk.head.target.updateMatrixWorld(); sk.head.intensity = 2.4 * lampK;
    } else sk.head.intensity = 0;
    // wet roads shine
    for (const w of sk.wetMats) { w.m.roughness = lerp(w.r, 0.3, this.wet); w.m.color.copy(w.c).multiplyScalar(1 - 0.3 * this.wet); }
    this.dayK = day;
  },
  weatherUpdate(dt) {
    const s = this.s;
    if (!s.weather) this.rainTarget = 0;
    else if ((this.weatherT -= dt) <= 0) {
      if (this.rainTarget > 0) { this.rainTarget = 0; this.weatherT = rand(160, 340); }
      else if (Math.random() < 0.45) { this.rainTarget = rand(0.65, 1); this.weatherT = rand(80, 190); }
      else this.weatherT = rand(90, 200);
    }
    this.raining = damp(this.raining, this.rainTarget, 0.35, dt);
    if (this.raining < 0.004 && !this.rainTarget) this.raining = 0;
    this.wet = this.raining > this.wet ? damp(this.wet, this.raining, 0.5, dt) : damp(this.wet, this.raining, 0.03, dt);
    // lightning and thunder in a proper storm
    this.flashK = Math.max(0, this.flashK - dt * 6);
    if (this.raining > 0.6 && (this.boltT -= dt) <= 0) {
      this.boltT = rand(14, 40); this.flashK = 1;
      setTimeout(() => { this.flashK = 0.8; }, 140);
      const d = rand(0.6, 3.2);
      Sfx.noise({ type: 'lowpass', freq: 160, sweep: 70, gain: 0.55 / (0.5 + d * 0.3), dur: rand(2.2, 3.6), delay: d, attack: 0.05 });
      Sfx.noise({ type: 'lowpass', freq: 700, gain: 0.25 / (0.5 + d * 0.5), dur: 0.5, delay: d });
    }
    this.rainUpdate(dt);
    this.rainSound();
  },
  rainUpdate(dt) {
    const rn = this.rain; if (!rn) return;
    const k = this.raining, cam = R.camera.position;
    rn.m.visible = k > 0.01;
    if (!rn.m.visible) { for (const sp of rn.spl) sp.s.visible = false; return; }
    const inside = this.covered(cam);
    rn.m.material.opacity = (inside ? 0.08 : 0.34) * k;
    const P = rn.m.geometry.attributes.position, a = P.array, d = rn.drops, n = Math.floor(rn.n * clamp(k * 1.2, 0, 1));
    const fall = 21 * dt, wx = 1.6, wz = 0.7, len = 0.55;
    for (let i = 0; i < rn.n; i++) {
      const j = i * 3, o = i * 6;
      if (i >= n) { a[o] = a[o + 3] = 0; a[o + 1] = a[o + 4] = -500; a[o + 2] = a[o + 5] = 0; continue; }
      d[j + 1] -= fall; d[j] += wx * dt; d[j + 2] += wz * dt;
      if (d[j + 1] < -4) { d[j + 1] += 22; d[j] = rand(-22, 22); d[j + 2] = rand(-22, 22); }
      // keep the box of rain around you
      const x = cam.x + d[j], y = cam.y + d[j + 1], z = cam.z + d[j + 2];
      a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x - wx * 0.025; a[o + 4] = y + len; a[o + 5] = z - wz * 0.025;
    }
    P.needsUpdate = true;
    // splashes around your feet
    rn.acc = (rn.acc || 0) + (this.q === 'low' || inside ? 0 : k * 60 * dt);
    while (rn.acc >= 1) {
      rn.acc -= 1;
      const S = rn.spl[rn.si++ % rn.spl.length]; const x = cam.x + rand(-9, 9), z = cam.z + rand(-9, 9);
      const gy = typeof worldGroundY === 'function' ? worldGroundY(x, z, cam.y + 3) : 0;
      S.s.position.set(x, gy + 0.02, z); S.t = 0; S.s.visible = true;
    }
    for (const S of rn.spl) { if (!S.s.visible) continue; S.t += dt * 4; if (S.t >= 1) { S.s.visible = false; continue; } S.s.scale.setScalar(0.6 + S.t * 2.4); S.s.material.opacity = 0.5 * (1 - S.t); }
  },
  rainSnd: null,
  rainSound() {
    const k = this.raining;
    if (k > 0.02 && !this.rainSnd && Sfx.ctx) {
      const ctx = Sfx.ctx, src = ctx.createBufferSource(); src.buffer = Sfx.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.35;
      const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 600;
      const g = ctx.createGain(); g.gain.value = 0; const g2 = ctx.createGain(); g2.gain.value = 0.5;
      src.connect(f); f.connect(g); src.connect(f2); f2.connect(g2); g2.connect(g); g.connect(Sfx.master); src.start();
      this.rainSnd = { src, g, f };
    }
    if (this.rainSnd) {
      const car = typeof OpenWorld !== 'undefined' && OpenWorld.car && !OpenWorld.car.T.bike;
      const target = k * 0.16 * (car ? 0.55 : 1);
      this.rainSnd.g.gain.value = damp(this.rainSnd.g.gain.value, target, 3, 1 / 60);
      this.rainSnd.f.frequency.value = car ? 900 : 2600;
      if (k <= 0.005) this.stopRainSnd();
    }
  },
  stopRainSnd() { if (this.rainSnd) { try { this.rainSnd.src.stop(); } catch (e) { } this.rainSnd.g.disconnect(); this.rainSnd = null; } },
  clockEl: null,
  clockUpdate() {
    if (typeof OWHud === 'undefined' || !OWHud.mapEl) return;
    if (!this.clockEl) {
      document.head.append(h('style', {}, `#owHud .map .clock{position:absolute;right:6px;top:6px;padding:2px 7px;border-radius:8px;background:#000a;color:#fff;font-size:11px;font-weight:800;letter-spacing:.06em;font-variant-numeric:tabular-nums}
#owHud .map .clock i{font-style:normal;color:#9fc6ff;margin-left:5px}`));
      this.clockEl = h('div', { class: 'clock' }); OWHud.mapEl.append(this.clockEl);
    }
    const hr = this.s.dayNight ? this.hour : 13, H = Math.floor(hr), M = Math.floor((hr - H) * 60);
    const txt = `${(H % 12) || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`, w = this.raining > 0.5 ? 'STORM' : this.raining > 0.08 ? 'RAIN' : '';
    const key = txt + w; if (this.clockEl._k !== key) { this.clockEl._k = key; this.clockEl.textContent = txt; if (w) this.clockEl.append(h('i', {}, w)); }
  },

  /* ---------- every frame ---------- */
  update(dt) {
    this.t += dt;
    if (!this.sync()) return;
    for (let i = this.laterQ.length - 1; i >= 0; i--) { const q = this.laterQ[i]; if ((q.t -= dt) <= 0) { this.laterQ.splice(i, 1); q.fn(); } }
    this.brassUpdate(dt);
    for (const p of this.pools) { const u = p.userData; if (u.grow && u.t < 1) { u.t = Math.min(1, u.t + dt / 7); p.scale.setScalar(lerp(0.15, u.grow, 1 - (1 - u.t) ** 2)); } }
    if (this.sky && typeof OpenWorld !== 'undefined' && Game.mode === OpenWorld) { this.weatherUpdate(dt); this.skyUpdate(dt); this.clockUpdate(); }
    else this.stopRainSnd();
  },
  onSettings() {
    if (!this.s.weather) { this.rainTarget = 0; }
    if (!this.s.gore) { for (const L of [this.decals, this.pools]) { for (const m of L) if (m.parent) m.parent.remove(m); L.length = 0; } }
  }
};
Realism.init();

/* ---------------- hooks into the game ---------------- */
(function hookRealism() {
  const baseFrame = Game.frame.bind(Game);
  Game.frame = function (dt) { baseFrame(dt); try { Realism.update(dt); } catch (e) { console.error(e); } };

  const baseImpact = FX.impact.bind(FX);
  FX.impact = function (p, dir) { baseImpact(p, dir); try { Realism.bulletHole(p, dir); } catch (e) { } };
  const baseBlood = FX.blood.bind(FX);
  FX.blood = function (p, dir) {
    if (!Realism.s.gore) { FX.puff(p, '#9a948c', 0.2, 0.35); return; }
    baseBlood(p, dir); if (Math.random() < 0.65) try { Realism.bloodSpray(p, dir); } catch (e) { }
  };
  const baseDmg = Combat.damageEnemy;
  Combat.damageEnemy = function (e, d, o = {}) {
    const was = e.dead; const r = baseDmg.call(this, e, d, o);
    if (!was && e.dead && !e.noBlood) Realism.deathPool(e);
    return r;
  };

  const P = Player;
  const baseReset = P.reset.bind(P);
  P.reset = function (pos, yaw) {
    baseReset(pos, yaw); Realism.mant = null; Realism.ride = null; Realism.dip = 0;
    const L = this.onLand; this.onLand = v => { if (L) L(v); Realism.landed(v); };
  };
  const baseUpd = P.update.bind(P);
  P.update = function (dt) {
    Realism.rideBefore();
    const control = this.enabled && this.canMove && !this.out && !this.downed;
    if (control && !Realism.mant) {
      if (Input.pressed('Space') && this.onGround) { if (Realism.tryMantle(false)) delete Input.down.Space; }
      else if (!this.onGround && Input.held('Space') && this.vel.y < 2.5 && Realism.canClimb()) Realism.tryMantle(true);
    }
    baseUpd(dt);
    Realism.rideAfter();
    // camera: the mantle tilt, landing dip, sprint FOV
    if (!this.camLock) {
      if (Realism.mant) { const k = clamp(Realism.mant.t / Realism.mant.dur, 0, 1); R.camera.rotation.x -= Math.sin(k * Math.PI) * 0.13; R.camera.rotation.z += Math.sin(k * Math.PI) * 0.05; }
      if (Realism.dip > 0.001) { R.camera.position.y -= Realism.dip; Realism.dip = damp(Realism.dip, 0, 9, dt); }
    }
    const OW = typeof OpenWorld !== 'undefined' && Game.mode === OpenWorld;
    if (OW && !OpenWorld.car && this.adsFov0 == null && !(typeof Arsenal !== 'undefined' && Arsenal.scoped)) {
      const sp = Math.hypot(this.vel.x, this.vel.z);
      Realism.fovK = damp(Realism.fovK, this.sprint && sp > 5 ? 1 : 0, 5, dt);
      const base = Save.data.settings.fov || 80;
      if (Realism.fovK > 0.003) { R.setFov(base + Realism.fovK * 7); Realism.fovSet = true; }
      else if (Realism.fovSet) { R.setFov(base); Realism.fovSet = false; Realism.fovK = 0; }
    } else Realism.fovK = 0;
  };

  // rain: less grip
  const baseSim = Car.prototype.sim;
  Car.prototype.sim = function (dt, thr, steer, hand) {
    const w = Realism.wet; if (w < 0.02) return baseSim.call(this, dt, thr, steer, hand);
    const T = this.T, mu = T.mu; T.mu = mu * (1 - 0.2 * w);
    try { return baseSim.call(this, dt, thr, steer, hand); } finally { T.mu = mu; }
  };
})();
