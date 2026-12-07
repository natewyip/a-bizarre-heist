'use strict';
/* =========================================================
   destruct.js — things in Kalihi break.
   - Street furniture snaps off and tumbles as real rigid
     bodies (box corners against the road, walls, car roofs).
   - Fast hits punch holes in building walls and leave rubble.
   - Pooled smoke and fire (one draw call each), tyre marks
     and tyre smoke, a screech while you slide.
   - Explosions throw cars, props and debris; poles drop live
     wires and their transformers go up.
   ========================================================= */

/* ---------------- a soft puff atlas (2 x 2 cells) ---------------- */
function puffAtlas() {
  return Tex.make(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const rnd = mulberry32(777);
    for (let c = 0; c < 4; c++) {
      const ox = (c % 2) * 128, oy = Math.floor(c / 2) * 128;
      g.save(); g.beginPath(); g.rect(ox + 2, oy + 2, 124, 124); g.clip();
      for (let k = 0; k < 16; k++) {
        const a = rnd() * TAU, r = rnd() * 20, x = ox + 64 + Math.cos(a) * r, y = oy + 64 + Math.sin(a) * r, s = 16 + rnd() * 24;
        const gr = g.createRadialGradient(x, y, 0, x, y, s);
        gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
      }
      // shade the underside so the billows read as round
      g.globalCompositeOperation = 'source-atop';
      const sh = g.createLinearGradient(0, oy + 20, 0, oy + 110); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(60,60,60,0.55)');
      g.fillStyle = sh; g.fillRect(ox, oy, 128, 128);
      g.globalCompositeOperation = 'source-over';
      g.restore();
    }
  }, { repeat: false, linear: true });
}

const PUFF_VS = `
attribute float aSize;
attribute vec4 aCol;
attribute float aRot;
attribute float aVar;
uniform float uScale;
varying vec4 vCol;
varying float vRot;
varying float vVar;
#include <fog_pars_vertex>
void main() {
  vCol = aCol; vRot = aRot; vVar = aVar;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aCol.a > 0.002 ? aSize * uScale / max(0.2, -mvPosition.z) : 0.0;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PUFF_FS = `
uniform sampler2D uMap;
varying vec4 vCol;
varying float vRot;
varying float vVar;
#include <fog_pars_fragment>
void main() {
  vec2 p = gl_PointCoord - 0.5; p.y = -p.y;
  float c = cos(vRot), s = sin(vRot);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
  vec2 cell = vec2(mod(vVar, 2.0), floor(vVar * 0.5)) * 0.5;
  vec4 t = texture2D(uMap, cell + clamp(p, 0.0, 1.0) * 0.5);
  float a = t.a * vCol.a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol.rgb * t.rgb, a);
  #include <fog_fragment>
}`;

/* a ring buffer of camera-facing puffs: smoke (normal blending) or fire (additive) */
class Puffs {
  constructor(n, fire, tex) {
    this.n = n; this.fire = fire; this.head = 0; this.clock = 0; this.until = -1;
    const g = this.geo = new THREE.BufferGeometry();
    this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 4); this.S = new Float32Array(n); this.Rt = new Float32Array(n); this.Vr = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n); this.spin = new Float32Array(n); this.buoy = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.Vr[i] = i % 4; this.age[i] = 1; this.life[i] = 0; this.P[i * 3 + 1] = -500; }
    const dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(this.P, 3)); g.setAttribute('aCol', dyn(this.C, 4)); g.setAttribute('aSize', dyn(this.S, 1)); g.setAttribute('aRot', dyn(this.Rt, 1));
    g.setAttribute('aVar', new THREE.BufferAttribute(this.Vr, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uScale: { value: 400 } }]),
      vertexShader: PUFF_VS, fragmentShader: PUFF_FS, transparent: true, depthWrite: false, fog: !fire,
      blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    mat.uniforms.uMap.value = tex;
    this.mat = mat;
    this.pts = new THREE.Points(g, mat); this.pts.frustumCulled = false; this.pts.renderOrder = fire ? 4 : 3;
  }
  emit(x, y, z, vx, vy, vz, s0, s1, life, a0, r, gc, b, buoy) {
    const i = this.head; this.head = (this.head + 1) % this.n;
    this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0; this.buoy[i] = buoy;
    this.C[i * 4] = r; this.C[i * 4 + 1] = gc; this.C[i * 4 + 2] = b; this.C[i * 4 + 3] = 0;
    this.Rt[i] = Math.random() * TAU; this.spin[i] = (Math.random() - 0.5) * (this.fire ? 2.4 : 1.2); this.S[i] = s0;
    this.until = Math.max(this.until, this.clock + life + 0.1);
  }
  update(dt, scale) {
    this.clock += dt; this.mat.uniforms.uScale.value = scale;
    if (this.clock > this.until) return;
    const F = this.fire, drag = Math.exp(-(F ? 1.8 : 0.9) * dt), P = this.P, V = this.vel, C = this.C;
    for (let i = 0; i < this.n; i++) {
      const L = this.life[i]; if (this.age[i] >= L) continue;
      const a = this.age[i] += dt;
      if (a >= L) { C[i * 4 + 3] = 0; this.S[i] = 0; continue; }
      const t = a / L, j = i * 3;
      V[j] *= drag; V[j + 1] = V[j + 1] * drag + this.buoy[i] * dt; V[j + 2] *= drag;
      P[j] += V[j] * dt + (F ? 0 : 0.25 * dt); P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
      if (P[j + 1] < 0.06) { P[j + 1] = 0.06; V[j + 1] = Math.abs(V[j + 1]) * 0.2; }
      this.Rt[i] += this.spin[i] * dt;
      if (F) {
        // white-hot, orange, deep red, gone
        let r, g, b;
        if (t < 0.22) { const k = t / 0.22; r = 1; g = lerp(0.95, 0.62, k); b = lerp(0.7, 0.2, k); }
        else if (t < 0.6) { const k = (t - 0.22) / 0.38; r = lerp(1, 0.95, k); g = lerp(0.62, 0.3, k); b = lerp(0.2, 0.06, k); }
        else { const k = (t - 0.6) / 0.4; r = lerp(0.95, 0.35, k); g = lerp(0.3, 0.08, k); b = lerp(0.06, 0.03, k); }
        C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b;
        C[i * 4 + 3] = this.a0[i] * Math.min(1, t * 14) * Math.pow(1 - t, 1.3);
        this.S[i] = this.s0[i] * (0.7 + 0.8 * t) * (1 - 0.5 * t * t);
      } else {
        C[i * 4 + 3] = this.a0[i] * Math.min(1, t * 7) * Math.pow(1 - t, 1.25);
        this.S[i] = lerp(this.s0[i], this.s1[i], 1 - (1 - t) * (1 - t));
      }
    }
    const A = this.geo.attributes; A.position.needsUpdate = true; A.aCol.needsUpdate = true; A.aSize.needsUpdate = true; A.aRot.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

/* ---------------- tyre marks: a ring buffer of quads ---------------- */
class Skids {
  constructor(n) {
    this.n = n; this.i = 0; this.lo = 1e9; this.hi = -1;
    const g = this.geo = new THREE.BufferGeometry();
    this.P = new Float32Array(n * 12); this.C = new Float32Array(n * 16);
    const idx = new Uint32Array(n * 6);
    for (let q = 0; q < n; q++) { const b = q * 4; idx.set([b, b + 1, b + 2, b + 2, b + 1, b + 3], q * 6); }
    for (let i = 0; i < n * 4; i++) this.P[i * 3 + 1] = -100;
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mat = new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  add(x0, z0, x1, z1, y, w, a1, a0) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, px = -dz / L * w / 2, pz = dx / L * w / 2;
    const q = this.i; this.i = (this.i + 1) % this.n;
    const P = this.P, o = q * 12;
    P[o] = x0 + px; P[o + 1] = y; P[o + 2] = z0 + pz; P[o + 3] = x0 - px; P[o + 4] = y; P[o + 5] = z0 - pz;
    P[o + 6] = x1 + px; P[o + 7] = y; P[o + 8] = z1 + pz; P[o + 9] = x1 - px; P[o + 10] = y; P[o + 11] = z1 - pz;
    const C = this.C, c = q * 16;
    for (let k = 0; k < 4; k++) { C[c + k * 4] = 0.05; C[c + k * 4 + 1] = 0.05; C[c + k * 4 + 2] = 0.05; C[c + k * 4 + 3] = k < 2 ? a0 : a1; }
    this.lo = Math.min(this.lo, q); this.hi = Math.max(this.hi, q);
  }
  flush() {
    if (this.hi < 0) return;
    const p = this.geo.attributes.position, c = this.geo.attributes.color;
    p.updateRange.offset = this.lo * 12; p.updateRange.count = (this.hi - this.lo + 1) * 12;
    c.updateRange.offset = this.lo * 16; c.updateRange.count = (this.hi - this.lo + 1) * 16;
    p.needsUpdate = true; c.needsUpdate = true; this.lo = 1e9; this.hi = -1;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

/* ---------------- rigid bodies for debris ---------------- */
const _bq = new THREE.Quaternion(), _bm4 = new THREE.Matrix4(), _bR = new THREE.Matrix3(), _bRt = new THREE.Matrix3(), _bD = new THREE.Matrix3(), _bI = new THREE.Matrix3();
const _br = V3(), _bc = V3(), _bN = V3(), _bt = V3(), _btmp = V3(), _bvp = V3(), _brn = V3(), _bax = V3();
class Body {
  /* obj is centred on its own origin; p is its centre in the world; half = box half extents (collision) */
  constructor(obj, p, half, o = {}) {
    this.obj = obj; this.p = p.clone(); this.v = V3(); this.w = V3(); this.q = new THREE.Quaternion();
    if (o.q) this.q.copy(o.q); else if (o.yaw) this.q.setFromAxisAngle(V3(0, 1, 0), o.yaw);
    this.h = half; this.mass = o.mass || 20; this.life = o.life || 30; this.t = 0; this.sleep = false; this.still = 0;
    this.own = o.own || []; this.burn = o.burn || 0; this.kind = o.kind || 'chunk'; this.kickT = 0; this.metal = !!o.metal;
    const [hx, hy, hz] = half;
    this.Ib = [3 / (hy * hy + hz * hz + 1e-3), 3 / (hx * hx + hz * hz + 1e-3), 3 / (hx * hx + hy * hy + 1e-3)];
    this.rad = Math.hypot(hx, hy, hz); this.long = Math.max(hx, hy, hz);
    this.longAxis = hx >= hy && hx >= hz ? 0 : hy >= hz ? 1 : 2;
    obj.position.copy(this.p); obj.quaternion.copy(this.q);
  }
  wake() { this.sleep = false; this.still = 0; }
  invI() {
    _bm4.makeRotationFromQuaternion(this.q); _bR.setFromMatrix4(_bm4); _bRt.copy(_bR).transpose();
    _bD.set(this.Ib[0], 0, 0, 0, this.Ib[1], 0, 0, 0, this.Ib[2]);
    return _bI.copy(_bR).multiply(_bD).multiply(_bRt);
  }
  applyImp(r, n, j, I) { this.v.addScaledVector(n, j); _btmp.crossVectors(r, n).multiplyScalar(j).applyMatrix3(I); this.w.add(_btmp); }
  kAlong(r, n, I) { _brn.crossVectors(r, n).applyMatrix3(I); _btmp.crossVectors(_brn, r); return 1 + _btmp.dot(n); }
  contact(r, n, I, e, mu) {
    _bvp.crossVectors(this.w, r).add(this.v); const vn = _bvp.dot(n);
    if (vn < 0) {
      const j = -(1 + (vn < -1.5 ? e : 0)) * vn / this.kAlong(r, n, I);
      this.applyImp(r, n, j, I);
      _bt.copy(_bvp).addScaledVector(n, -vn); const vt = _bt.length();
      if (vt > 1e-4) { _bt.multiplyScalar(-1 / vt); const jt = Math.min(vt / this.kAlong(r, _bt, I), mu * j); this.applyImp(r, _bt, jt, I); }
    }
    return vn;
  }
  /* a few points along the long axis (cars and people test against these) */
  samples() {
    const out = [this.p.clone()];
    if (this.long > 1.2) {
      _bax.set(this.longAxis === 0 ? 1 : 0, this.longAxis === 1 ? 1 : 0, this.longAxis === 2 ? 1 : 0).applyQuaternion(this.q);
      for (const k of [-0.9, -0.45, 0.45, 0.9]) out.push(this.p.clone().addScaledVector(_bax, this.long * k));
    }
    return out;
  }
  step(dt, near) {
    const sub = 2, h = dt / sub;
    let touching = false;
    for (let s = 0; s < sub; s++) {
      this.v.y -= 19 * h;
      this.p.addScaledVector(this.v, h);
      _bq.set(this.w.x, this.w.y, this.w.z, 0).multiply(this.q);
      this.q.x += _bq.x * 0.5 * h; this.q.y += _bq.y * 0.5 * h; this.q.z += _bq.z * 0.5 * h; this.q.w += _bq.w * 0.5 * h; this.q.normalize();
      this.w.multiplyScalar(Math.exp(-0.3 * h)); this.v.multiplyScalar(Math.exp(-0.04 * h));
      const I = this.invI(), [hx, hy, hz] = this.h;
      for (let k = 0; k < 8; k++) {
        _br.set(k & 1 ? hx : -hx, k & 2 ? hy : -hy, k & 4 ? hz : -hz).applyQuaternion(this.q);
        _bc.copy(this.p).add(_br);
        // the road, slabs, roofs, and the tops of cars
        let g = 0, gc = null;
        for (const b of near) {
          if (_bc.x < b.min.x || _bc.x > b.max.x || _bc.z < b.min.z || _bc.z > b.max.z) continue;
          if (b.car) { if (b.max.y > g && _bc.y > b.max.y - 0.7 && !b.car.disposed && b.car.contains(_bc, 0)) { g = b.max.y; gc = b.car; } continue; }
          if (b.max.y <= _bc.y + 0.4 && b.max.y > g) g = b.max.y;
        }
        if (_bc.y < g) {
          touching = true; _bN.set(0, 1, 0);
          const pen = g - _bc.y, vn = this.contact(_br, _bN, I, 0.22, 0.7);
          this.p.y += pen * 0.5;
          if (vn < -3.2) { if (gc) Destruct.onRoof(this, gc, _bc, -vn); else Destruct.thud(this, -vn, _bc); }
        }
        // walls: push the corner back out of anything tall
        for (const b of near) {
          if (b.car || b.max.y <= _bc.y + 0.4 || b.min.y > _bc.y) continue;
          if (_bc.x <= b.min.x || _bc.x >= b.max.x || _bc.z <= b.min.z || _bc.z >= b.max.z) continue;
          const l = _bc.x - b.min.x, rr = b.max.x - _bc.x, nn = _bc.z - b.min.z, ff = b.max.z - _bc.z, m = Math.min(l, rr, nn, ff);
          if (m > 0.9) continue;
          if (m === l) _bN.set(-1, 0, 0); else if (m === rr) _bN.set(1, 0, 0); else if (m === nn) _bN.set(0, 0, -1); else _bN.set(0, 0, 1);
          const vn = this.contact(_br, _bN, I, 0.3, 0.4);
          this.p.addScaledVector(_bN, m * 0.6);
          if (vn < -4) Destruct.thud(this, -vn, _bc);
        }
      }
    }
    if (touching && this.v.lengthSq() < 0.06 && this.w.lengthSq() < 0.1) { this.still += dt; if (this.still > 0.45) { this.sleep = true; this.v.set(0, 0, 0); this.w.set(0, 0, 0); } }
    else this.still = 0;
  }
}

/* ---------------- the manager ---------------- */
const Destruct = {
  W: null, bodies: [], holes: [], scorches: [], live: [], dirty: new Map(), _scrK: 0, sndT: 0,
  /* only Oahu breaks; everything is rebuilt for each visit */
  sync() {
    const W = World.cur;
    if (!W || W.kind !== 'oahu') return false;
    if (this.W === W) return true;
    if (this.smokeP) { this.smokeP.dispose(); this.fireP.dispose(); this.skids.dispose(); }
    this.W = W; this.bodies = []; this.holes = []; this.scorches = []; this.live = []; this.dirty.clear();
    if (!this.tex) this.tex = puffAtlas();
    this.smokeP = new Puffs(1800, false, this.tex); this.fireP = new Puffs(1100, true, this.tex); this.skids = new Skids(2400);
    W.scene.add(this.smokeP.pts, this.fireP.pts, this.skids.mesh);
    this.unitBox = this.unitBox || new THREE.BoxGeometry(1, 1, 1);
    return true;
  },

  /* ---------- particles ---------- */
  smoke(p, shade = 0.5, size = 1, life = 2, vel) {
    if (!this.sync()) return;
    const c0 = 0.07, c1 = 0.8, v = lerp(c0, c1, clamp(shade, 0, 1));
    this.smokeP.emit(p.x, p.y, p.z, (vel ? vel.x : 0) + rand(-0.3, 0.3), (vel ? vel.y : 0.8) + rand(-0.2, 0.3), (vel ? vel.z : 0) + rand(-0.3, 0.3),
      size * 0.45, size * 1.75, life * rand(0.8, 1.2), 0.4 + (1 - shade) * 0.32, v, v * 0.98, v * 0.95, 0.5);
  },
  flame(p, size = 1, vel) {
    if (!this.sync()) return;
    this.fireP.emit(p.x + rand(-0.1, 0.1), p.y, p.z + rand(-0.1, 0.1), (vel ? vel.x : 0) + rand(-0.4, 0.4), (vel ? vel.y : 2) + rand(-0.3, 0.5), (vel ? vel.z : 0) + rand(-0.4, 0.4),
      size, size, rand(0.35, 0.65), 0.9, 1, 0.9, 0.6, 2.6);
  },
  ember(p, vel) {
    if (!this.sync()) return;
    this.fireP.emit(p.x, p.y, p.z, vel.x, vel.y, vel.z, 0.11, 0.11, rand(1.2, 2.4), 1, 1, 0.7, 0.3, -9);
  },
  dust(p, n = 4, color = '#9c9488') {
    if (!this.sync()) return;
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, s = rand(0.8, 2.6);
      this.smokeP.emit(p.x + rand(-0.3, 0.3), p.y + rand(0, 0.3), p.z + rand(-0.3, 0.3), Math.cos(a) * s, rand(0.3, 1.1), Math.sin(a) * s,
        rand(0.6, 1.1), rand(1.8, 2.8), rand(1.4, 2.6), 0.42, c.r, c.g, c.b, 0.12);
    }
  },
  sparks(p, n = 6) {
    FX.particles(p, Math.min(18, Math.max(2, n)), FX.geo.spark, FX.mat('#ffcf6b', true), 5.5, 0.35, 9.8);
  },
  /* the big bang: fireball, smoke column, embers, a shock ring and ground dust */
  boom(p, r) {
    if (!this.sync()) return;
    const n = Math.round(24 + r * 5);
    for (let k = 0; k < n; k++) {
      const d = V3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize(), s = rand(2, 4 + r * 0.9);
      this.fireP.emit(p.x + d.x * r * 0.15, p.y + d.y * r * 0.15, p.z + d.z * r * 0.15, d.x * s, d.y * s + 1.5, d.z * s, rand(1.1, 1.7) * r * 0.32, 0, rand(0.45, 1.0), 1, 1, 0.9, 0.6, 3);
    }
    for (let k = 0; k < Math.round(10 + r * 2); k++) this.smoke(V3(p.x + rand(-1, 1) * r * 0.3, p.y + rand(0, 1) * r * 0.25, p.z + rand(-1, 1) * r * 0.3), rand(0.03, 0.2), r * rand(0.5, 0.85), rand(3.5, 6.5), V3(rand(-1.5, 1.5), rand(2, 5.5), rand(-1.5, 1.5)));
    for (let k = 0; k < 22; k++) this.ember(p, V3(rand(-1, 1) * rand(3, 11), rand(3, 10), rand(-1, 1) * rand(3, 11)));
    FX.ring(V3(p.x, p.y - 0.6, p.z), '#ffe2b8', r * 1.7, 0.45);
    this.dust(V3(p.x, Math.max(0.2, p.y - 0.8), p.z), 10, '#8c8478');
    FX.particles(p, 12, FX.geo.chunk, FX.mat('#2b2724'), 9, 1.6, 9.8);
  },

  /* ---------- tyre marks, tyre smoke, the screech ---------- */
  skidTick(car, dt) {
    if (!this.sync()) return;
    const tp = car.tp, st = car._sk || (car._sk = tp.wheels.map(() => null));
    const cam = R.camera.position, d2 = (car.pos.x - cam.x) ** 2 + (car.pos.z - cam.z) ** 2;
    if (car.flipped || d2 > 110 * 110 || car.speed < 1.5) { st.fill(null); return; }
    const rearK = clamp(Math.max((car.slipR - 2) / 5, car.spinK > 0.5 ? car.spinK / 6 : 0, car.lockK), 0, 1);
    const frontK = clamp(Math.max((car.slipF - 2.6) / 5, car.lockK >= 0.6 && car.thr < 0 ? car.lockK : 0), 0, 1);
    let any = 0;
    tp.wheels.forEach((w, i) => {
      const k = w.front ? frontK : rearK;
      if (k < 0.12) { st[i] = null; return; }
      const p = car.toWorld(w.x, w.z, 0), last = st[i], a = 0.1 + k * 0.5;
      if (last) {
        const dd = Math.hypot(p.x - last.x, p.z - last.z);
        if (dd > 0.3) { if (dd < 4) this.skids.add(last.x, last.z, p.x, p.z, car.y + 0.025, car.T.bike ? 0.14 : 0.24, a, last.a); st[i] = { x: p.x, z: p.z, a }; }
      } else st[i] = { x: p.x, z: p.z, a: 0 };
      any = Math.max(any, k);
    });
    if (rearK > 0.3 && car.speed > 2.5) {
      car._tsT = (car._tsT || 0) - dt;
      if (car._tsT <= 0) {
        car._tsT = 0.045 / rearK;
        for (const w of tp.wheels) if (!w.front) { const p = car.toWorld(w.x, w.z, 0.25); this.smoke(p, 0.93, 0.8 + rearK * 1.2, 1.3 + rearK * 1.2, V3(-car.vel.x * 0.12, 0.5, -car.vel.z * 0.12)); }
      }
    }
    if (any > 0.12) this._scrK = Math.max(this._scrK, clamp(any, 0, 1) * Sfx.distGain(car.pos) * (car.driver === 'player' ? 1 : 0.7));
  },
  screech(k) {
    if (!Sfx.ctx) return;
    if (!this.scr) {
      if (k < 0.05) return;
      const C = Sfx.ctx, g = C.createGain(); g.gain.value = 0; g.connect(Sfx.master);
      const src = C.createBufferSource(); src.buffer = Sfx.noiseBuf; src.loop = true;
      const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2300; bp.Q.value = 7;
      const osc = C.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 1180;
      const bp2 = C.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 1200; bp2.Q.value = 12;
      const og = C.createGain(); og.gain.value = 0.45;
      src.connect(bp); bp.connect(g); osc.connect(bp2); bp2.connect(og); og.connect(g);
      src.start(); osc.start();
      this.scr = { g, osc, src };
    }
    const t = Sfx.now();
    this.scr.g.gain.setTargetAtTime(0.16 * k, t, 0.06);
    this.scr.osc.frequency.setTargetAtTime(1050 + k * 320 + Math.random() * 60, t, 0.05);
  },
  silence() { if (this.scr) { try { this.scr.g.gain.setTargetAtTime(0, Sfx.now(), 0.03); } catch (e) { } } },

  /* ---------- props: hide the batched pieces, throw a copy ---------- */
  hidePiece(pc) {
    const a = pc.mesh.geometry.attributes.position, A = a.array, o = pc.vo * 3, x = A[o], y = A[o + 1], z = A[o + 2];
    for (let i = pc.vo; i < pc.vo + pc.vc; i++) { A[i * 3] = x; A[i * 3 + 1] = y; A[i * 3 + 2] = z; }
    const lo = o, hi = (pc.vo + pc.vc) * 3, r = this.dirty.get(a);
    if (r) { r[0] = Math.min(r[0], lo); r[1] = Math.max(r[1], hi); } else this.dirty.set(a, [lo, hi]);
  },
  flushDirty() {
    for (const [a, r] of this.dirty) { a.updateRange.offset = r[0]; a.updateRange.count = r[1] - r[0]; a.needsUpdate = true; }
    this.dirty.clear();
  },
  slice(pc, c) {
    const src = pc.mesh.geometry, Pa = src.attributes.position.array, Na = src.attributes.normal.array, Ua = src.attributes.uv.array, Ia = src.index.array;
    const vo = pc.vo, vc = pc.vc, pos = new Float32Array(vc * 3);
    for (let i = 0; i < vc; i++) { pos[i * 3] = Pa[(vo + i) * 3] - c.x; pos[i * 3 + 1] = Pa[(vo + i) * 3 + 1] - c.y; pos[i * 3 + 2] = Pa[(vo + i) * 3 + 2] - c.z; }
    const idx = new Uint32Array(pc.ic); for (let k = 0; k < pc.ic; k++) idx[k] = Ia[pc.io + k] - vo;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Na.slice(vo * 3, (vo + vc) * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Ua.slice(vo * 2, (vo + vc) * 2), 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    return g;
  },
  addBody(B) {
    this.W.scene.add(B.obj); this.bodies.push(B);
    if (this.bodies.length > 85) { const old = this.bodies.find(b => b.t < b.life); if (old) old.life = old.t; }
    return B;
  },
  breakProp(P, vel, o = {}) {
    if (!P.alive || !this.sync()) return null;
    P.alive = false;
    if (P.box) { P.box.min.set(1e6, 1e6, 1e6); P.box.max.set(1e6, 1e6, 1e6); }
    if (!P.pieces.length) return null;
    const tall = P.h > 2.4, bb = new THREE.Box3(), tmp = V3();
    for (const pc of (tall ? [P.pieces[0]] : P.pieces)) { const A = pc.mesh.geometry.attributes.position.array; for (let i = pc.vo; i < pc.vo + pc.vc; i++) bb.expandByPoint(tmp.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2])); }
    const c = bb.getCenter(V3()), half = bb.getSize(V3()).multiplyScalar(0.5);
    const g = new THREE.Group(), own = [];
    for (const pc of P.pieces) {
      const geo = this.slice(pc, c); own.push(geo);
      const m = new THREE.Mesh(geo, pc.mesh.material); m.castShadow = pc.mesh.castShadow; m.receiveShadow = true; g.add(m);
      this.hidePiece(pc);
    }
    const metal = !['pole', 'tree', 'palm', 'bench', 'cone', 'bin'].includes(P.kind);
    const B = this.addBody(new Body(g, c, [Math.max(half.x, 0.05), Math.max(half.y, 0.05), Math.max(half.z, 0.05)], { mass: P.mass, life: tall ? 100 : 50, own, kind: P.kind, metal }));
    const sp = Math.hypot(vel.x, vel.z);
    if (tall) {
      // snapped at the base: it tips over the way it was hit
      const dx = sp > 0.1 ? vel.x / sp : 1, dz = sp > 0.1 ? vel.z / sp : 0, hy = half.y;
      const om = clamp(sp * 0.3 / hy, 0.5, 3.2);
      B.w.set(dz, 0, -dx).multiplyScalar(om);
      const vc = om * hy * 0.85 + sp * 0.12;
      B.v.set(dx * vc, Math.max(0.4, vel.y || 0), dz * vc);
    } else {
      B.v.copy(vel); if (B.v.y < 1) B.v.y = 1 + sp * 0.15;
      B.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(2 + sp * 0.6);
    }
    B.byPlayer = !!o.byPlayer;
    this.breakFx(P, c, sp, metal);
    if (P.kind === 'pole') { this.dropWires(P); if (P.trans && P.trans.alive) OpenWorld.later(0.25, () => OpenWorld.explode(P.trans, !!o.byPlayer)); }
    if (o.byPlayer && Game.mode === OpenWorld) OpenWorld.crime('smash', { pos: c.clone() });
    return B;
  },
  breakFx(P, c, sp, metal) {
    const base = V3(P.x, P.y0 + 0.3, P.z), k = Sfx.distGain(base), tall = P.h > 2.4;
    this.dust(base, tall ? 5 : 2, '#a8a196');
    if (metal) {
      this.sparks(base, tall ? 12 : 5);
      Sfx.tone({ freq: rand(200, 340), to: rand(110, 170), type: 'triangle', gain: 0.12 * k, dur: 0.5 });
      Sfx.noise({ type: 'highpass', freq: 2600, gain: 0.35 * k, dur: 0.18 });
    } else if (P.kind === 'cone' || P.kind === 'bin') {
      Sfx.noise({ type: 'lowpass', freq: 900, gain: 0.45 * k, dur: 0.1 });
      if (P.kind === 'bin') { FX.particles(V3(P.x, P.y0 + 0.8, P.z), 10, FX.geo.chunk, FX.mat('#cfc6b4'), 3.5, 1.4, 9.8); FX.particles(V3(P.x, P.y0 + 0.8, P.z), 6, FX.geo.shard, FX.mat('#e9e4d8'), 3, 1.8, 3); }
    } else {
      // wood: a crack and a thump
      Sfx.noise({ type: 'bandpass', freq: 1100, q: 1.4, gain: 0.6 * k, dur: 0.22 });
      Sfx.noise({ type: 'lowpass', freq: 240, gain: 0.7 * k, dur: 0.3, delay: 0.04 });
      FX.particles(base, 10, FX.geo.chunk, FX.mat('#7a6040'), 4, 1, 9.8);
    }
    if (P.kind === 'tree' || P.kind === 'palm') FX.particles(V3(P.x, P.y0 + P.h * 0.7, P.z), 18, FX.geo.shard, FX.mat('#3d7a33'), 3.5, 2.2, 2.4);
    if (P.kind === 'news' || P.kind === 'mail') FX.particles(c, 12, FX.geo.shard, FX.mat('#efece4'), 3.2, 2.4, 2);
    if (P.kind === 'meter') FX.particles(c, 12, FX.geo.drop, FX.mat('#d4b04a'), 3, 1.2, 9.8);
    if (P.kind === 'light' || P.kind === 'lamp') FX.shards(V3(P.x, P.y0 + P.h * 0.85, P.z), 8);
    if (P.kind === 'pole') { Sfx.noise({ type: 'bandpass', freq: 140, q: 3, gain: 0.5 * k, dur: 1.2, delay: 0.1 }); }
  },
  /* a car meets a prop: snap it (and lose some speed) or bounce off */
  carHitsProp(car, P, px, pz, nx, nz) {
    if (!P.alive) return true;
    const rx = px - car.pos.x, rz = pz - car.pos.z, w = car.yawRate;
    const vcx = car.vel.x + w * rz, vcz = car.vel.z - w * rx, vn = -(vcx * nx + vcz * nz);
    if (vn < 1.5) return false;
    const M = car.T.mass * 1200, power = vn * Math.sqrt(car.T.mass);
    if (power < P.brk) {
      if (vn > 4 && P.kind !== 'pole' && P.kind !== 'tree' && P.kind !== 'palm') this.sparks(V3(px, car.y + 0.5, pz), 4);
      return false;
    }
    const loss = clamp(P.mass / (M + P.mass) * 2.2, 0.01, 0.4);
    car.vel.multiplyScalar(1 - loss); car.yawRate += rand(-1, 1) * loss * 2;
    const f = car.fwd(_bt); car.vf = car.vel.x * f.x + car.vel.z * f.z;
    const dir = V3(vcx, 0, vcz).normalize().multiplyScalar(vn);
    this.breakProp(P, dir, { byPlayer: car.driver === 'player' });
    if (P.mass >= 100) { car.impact(3 + vn * loss * 1.2, null); car.dentAt(px, car.y + 0.6, pz, nx, nz, 6 + vn * 0.6); }
    else if (P.mass >= 20 && vn > 6) car.dentAt(px, car.y + 0.55, pz, nx, nz, 5 + vn * 0.25);
    if (car.driver === 'player') OpenWorld.shake(Math.min(0.6, P.mass / 600 + 0.1));
    return true;
  },
  /* a pole goes down: its wires sag to the road and the loose ends spark */
  dropWires(P) {
    const W = this.W; if (!W.wires || !P.spans) return;
    const A = W.wires.geo.attributes.position.array;
    for (const sp of P.spans) {
      const ends = [[sp.a, sp.ta, sp.b], [sp.b, sp.tb, sp.a]].map(([pole, tips, other]) => {
        if (pole.alive) return tips.map(t => t.clone());
        const dx = other.x - pole.x, dz = other.z - pole.z, L = Math.hypot(dx, dz) || 1;
        return tips.map((t, q) => V3(pole.x + dx / L * (2 + q * 0.8) + rand(-0.7, 0.7), 0.05, pole.z + dz / L * (2 + q * 0.8) + rand(-0.7, 0.7)));
      });
      const up = sp.a.alive && sp.b.alive;
      for (let q = 0; q < 3; q++) {
        const a = ends[0][q], b = ends[1][q], sag = up ? 0.6 : 1.5;
        for (let k = 0; k < 8; k++) for (let e = 0; e < 2; e++) {
          const t = (k + e) / 8, vi = sp.st + q * 16 + k * 2 + e;
          A[vi * 3] = lerp(a.x, b.x, t); A[vi * 3 + 1] = Math.max(0.04, lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag); A[vi * 3 + 2] = lerp(a.z, b.z, t);
        }
        if (q === 1 && (sp.a.alive || sp.b.alive)) this.live.push({ p: (sp.a.alive ? b : a).clone(), t: 14, k: 0 });
      }
    }
    W.wires.geo.attributes.position.needsUpdate = true;
  },
  liveWires(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const L = this.live[i]; L.t -= dt; if (L.t <= 0) { this.live.splice(i, 1); continue; }
      if ((L.k -= dt) <= 0) {
        L.k = rand(0.08, 0.5);
        FX.particles(L.p, 6, FX.geo.spark, FX.mat('#bfe6ff', true), 4.5, 0.3, 6);
        const k = Sfx.distGain(L.p); if (k > 0.1) Sfx.noise({ type: 'bandpass', freq: rand(2000, 4200), q: 2, gain: 0.25 * k, dur: 0.07 });
      }
      if (!OpenWorld.car && Player.protT <= 0 && Math.hypot(Player.pos.x - L.p.x, Player.pos.z - L.p.z) < 1.3 && Player.pos.y < 0.8) {
        Player.damage(14, L.p); Player.protT = 0.8; Player.vel.x += (Player.pos.x - L.p.x) * 5; Player.vel.z += (Player.pos.z - L.p.z) * 5; Player.vel.y = 3;
        UI.toast('Live wire!', 'red', 1400); FX.particles(L.p, 16, FX.geo.spark, FX.mat('#bfe6ff', true), 6, 0.4, 6);
      }
      for (const e of Enemies.list) if (!e.dead && Math.hypot(e.pos.x - L.p.x, e.pos.z - L.p.z) < 1.1 && !(e._zapT > OpenWorld.t)) { e._zapT = OpenWorld.t + 1; Combat.damageEnemy(e, 30, { dir: V3(e.pos.x - L.p.x, 0, e.pos.z - L.p.z).normalize(), force: 4, byMe: false }); }
    }
  },

  /* ---------- holes in walls ---------- */
  holeMat(i) {
    const key = 'ow_hole' + i;
    if (!Tex._c[key]) Tex._c[key] = Tex.make(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const rnd = mulberry32(31 + i * 977), cx = w / 2, cy = h * 0.56;
      let gr = g.createRadialGradient(cx, cy, w * 0.2, cx, cy, w * 0.5); gr.addColorStop(0, 'rgba(62,56,50,0.55)'); gr.addColorStop(1, 'rgba(62,56,50,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const pts = [], N = 24;
      for (let k = 0; k < N; k++) { const a = k / N * TAU, r = w * (0.27 + rnd() * 0.11); pts.push([cx + Math.cos(a) * r, Math.min(h - 2, cy + Math.sin(a) * r * 0.86)]); }
      const path = (s) => { g.beginPath(); pts.forEach(([x, y], k) => { const X = cx + (x - cx) * s, Y = cy + (y - cy) * s; k ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
      // cracks running out into the wall
      g.strokeStyle = 'rgba(28,24,20,0.85)';
      for (let k = 0; k < 16; k++) {
        let a = rnd() * TAU, x = cx + Math.cos(a) * w * 0.3, y = cy + Math.sin(a) * w * 0.26; g.beginPath(); g.moveTo(x, y); g.lineWidth = 1 + rnd() * 1.8;
        for (let s = 0; s < 5; s++) { a += (rnd() - 0.5) * 0.9; const L = 6 + rnd() * 14; x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); }
        g.stroke();
      }
      // broken edge: concrete core and brick
      path(1.12); g.fillStyle = '#857c70'; g.fill();
      for (let k = 0; k < 40; k++) { const a = rnd() * TAU, r = w * (0.3 + rnd() * 0.09); g.fillStyle = rnd() < 0.5 ? '#9a5238' : '#7e4430'; g.fillRect(cx + Math.cos(a) * r - 5, cy + Math.sin(a) * r * 0.86 - 2.5, 10 + rnd() * 6, 5); }
      // the dark inside, with rubble on its floor and bent rebar
      path(1); gr = g.createRadialGradient(cx, cy - 10, 4, cx, cy, w * 0.36); gr.addColorStop(0, '#040303'); gr.addColorStop(1, '#2a2420'); g.fillStyle = gr; g.fill();
      g.save(); path(1); g.clip();
      for (let k = 0; k < 30; k++) { const x = cx + (rnd() - 0.5) * w * 0.6, y = cy + w * (0.12 + rnd() * 0.2), s = 4 + rnd() * 12; g.fillStyle = `rgb(${90 + rnd() * 40 | 0},${84 + rnd() * 34 | 0},${76 + rnd() * 30 | 0})`; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.3, y - s * 0.8); g.lineTo(x + s * 0.7, y - s * 0.5); g.lineTo(x + s, y); g.fill(); }
      g.strokeStyle = '#4a3226'; g.lineWidth = 2.5;
      for (let k = 0; k < 4; k++) { const y = cy - w * 0.2 + k * w * 0.12; g.beginPath(); g.moveTo(cx - w * 0.4, y + (rnd() - 0.5) * 10); g.quadraticCurveTo(cx + (rnd() - 0.5) * 40, y + 20 + rnd() * 30, cx + w * 0.4, y + (rnd() - 0.5) * 10); g.stroke(); }
      g.restore();
    }, { repeat: false });
    const mk = 'holeM' + i;
    if (!this[mk]) { this[mk] = new THREE.MeshStandardMaterial({ map: Tex._c[key], transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); this[mk].userData.dt = 0.15; }
    return this[mk];
  },
  rubbleMat(color) { const k = 'rub' + color; return this[k] || (this[k] = MAT.std(color, 0.95)); },
  wallHit(car, b, wp, wn, v) {
    if (!this.sync() || !b || b.car || b.prop) return;
    const tall = b.max.y - b.min.y > 2.2, wide = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 1.6;
    if (!tall || !wide) { this.sparks(V3(wp[0], car.y + 0.5, wp[1]), Math.round(v)); return; }
    const ax = Math.abs(wn[0]) > Math.abs(wn[1]), fx = ax ? Math.sign(wn[0]) : 0, fz = ax ? 0 : Math.sign(wn[1]);
    let x = wp[0], z = wp[1];
    if (ax) x = fx > 0 ? b.max.x : b.min.x; else z = fz > 0 ? b.max.z : b.min.z;
    const size = clamp(2.5 + (v - 12.5) * 0.17, 2.5, 4.8) * (car.T.mass >= 2 ? 1.2 : 1);
    // a second hit near an old hole makes it bigger
    let H = this.holes.find(o => o.fx === fx && o.fz === fz && Math.abs(o.x - x) + Math.abs(o.z - z) < 2.2);
    if (H) { H.s = Math.min(6, Math.max(H.s, size) * 1.15); H.m.scale.set(H.s, H.s * 0.82, 1); H.m.position.y = H.y0 + H.s * 0.41; }
    else {
      const m = new THREE.Mesh(this.holeGeo || (this.holeGeo = new THREE.PlaneGeometry(1, 1)), this.holeMat(Math.floor(Math.random() * 3)));
      const y0 = Math.max(b.min.y, car.y) + 0.04;
      m.position.set(x + fx * 0.02, y0 + size * 0.41, z + fz * 0.02); m.rotation.y = Math.atan2(fx, fz); m.scale.set(size, size * 0.82, 1); m.renderOrder = 2;
      this.W.scene.add(m);
      H = { m, x, z, fx, fz, s: size, y0 }; this.holes.push(H);
      if (this.holes.length > 30) { const o = this.holes.shift(); if (o.m.parent) o.m.parent.remove(o.m); }
    }
    // rubble and a cloud of plaster
    const col = typeof b.bld === 'string' ? b.bld : '#8f897f', tx = -fz, tz = fx, n = Math.min(14, 5 + Math.round(v * 0.35));
    for (let k = 0; k < n; k++) {
      const sx = rand(0.12, 0.42), sy = rand(0.1, 0.3), sz = rand(0.12, 0.4), along = rand(-0.5, 0.5) * size;
      const m = new THREE.Mesh(this.unitBox, k % 3 ? this.rubbleMat(col) : this.rubbleMat('#8a8379')); m.scale.set(sx, sy, sz); m.castShadow = true;
      const p = V3(x + fx * 0.4 + tx * along, car.y + rand(0.2, size * 0.75), z + fz * 0.4 + tz * along);
      const B = this.addBody(new Body(m, p, [sx / 2, sy / 2, sz / 2], { mass: 18, life: rand(14, 22), kind: 'rubble' }));
      B.v.set(fx * rand(1, 5) + car.vel.x * 0.12 + tx * rand(-2, 2), rand(1, 4.5), fz * rand(1, 5) + car.vel.z * 0.12 + tz * rand(-2, 2));
      B.w.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    }
    this.dust(V3(x + fx * 0.7, car.y + 0.9, z + fz * 0.7), 9, '#bdb6aa');
    FX.particles(V3(x + fx * 0.3, car.y + 1, z + fz * 0.3), 14, FX.geo.chunk, FX.mat('#9a9286'), 5, 1, 9.8);
    const k = Sfx.distGain(car.pos);
    Sfx.noise({ type: 'lowpass', freq: 420, sweep: 140, gain: 0.95 * k, dur: 1.1 });
    for (let i = 0; i < 7; i++) Sfx.noise({ type: 'bandpass', freq: rand(500, 1600), q: 2, gain: 0.25 * k, dur: 0.05, delay: rand(0.08, 0.95) });
    if (car.driver === 'player') OpenWorld.shake(Math.min(1, v / 16));
  },

  /* ---------- explosions ---------- */
  scorch(x, y, z, size) {
    if (!Tex._c.ow_scorch) Tex._c.ow_scorch = Tex.make(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); const rnd = mulberry32(4242);
      for (let k = 0; k < 14; k++) {
        const a = rnd() * TAU, r = rnd() * w * 0.2, X = w / 2 + Math.cos(a) * r, Y = h / 2 + Math.sin(a) * r, s = w * (0.12 + rnd() * 0.2);
        const gr = g.createRadialGradient(X, Y, 0, X, Y, s); gr.addColorStop(0, 'rgba(10,8,7,0.75)'); gr.addColorStop(0.7, 'rgba(14,11,9,0.35)'); gr.addColorStop(1, 'rgba(14,11,9,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(X, Y, s, 0, TAU); g.fill();
      }
      for (let k = 0; k < 40; k++) { const a = rnd() * TAU, r = w * (0.25 + rnd() * 0.2); g.fillStyle = 'rgba(12,10,8,0.5)'; g.beginPath(); g.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 1 + rnd() * 4, 0, TAU); g.fill(); }
    }, { repeat: false });
    if (!this.scorchM) { this.scorchM = new THREE.MeshStandardMaterial({ map: Tex._c.ow_scorch, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); this.scorchM.userData.dt = 0.1; }
    const m = new THREE.Mesh(this.holeGeo || (this.holeGeo = new THREE.PlaneGeometry(1, 1)), this.scorchM);
    m.rotation.set(-Math.PI / 2, 0, Math.random() * TAU); m.position.set(x, y + 0.03, z); m.scale.set(size, size, 1); m.renderOrder = 1;
    this.W.scene.add(m); this.scorches.push(m);
    if (this.scorches.length > 16) { const o = this.scorches.shift(); if (o.parent) o.parent.remove(o); }
  },
  carExplode(car) {
    if (!this.sync()) return;
    this.scorch(car.pos.x, car.y, car.pos.z, car.T.len * 1.2);
    const burnt = CarKit.burntM(), n = car.T.bike ? 3 : 7;
    for (let k = 0; k < n; k++) {
      const sx = rand(0.25, 0.8), sy = rand(0.04, 0.2), sz = rand(0.2, 0.7);
      const m = new THREE.Mesh(this.unitBox, burnt); m.scale.set(sx, sy, sz); m.castShadow = true;
      const at = car.toWorld(rand(-0.4, 0.4) * car.T.w, rand(-0.4, 0.4) * car.T.len, car.T.h * 0.6);
      const B = this.addBody(new Body(m, at, [sx / 2, sy / 2, sz / 2], { mass: 25, life: 30, burn: rand(1.5, 3.5), kind: 'carpart', metal: true, yaw: car.yaw }));
      const d = V3(at.x - car.pos.x, 0, at.z - car.pos.z); if (d.lengthSq() < 0.01) d.set(rand(-1, 1), 0, rand(-1, 1)); d.normalize();
      const s = rand(4, 8); B.v.set(d.x * s + car.vel.x * 0.4, rand(5, 10), d.z * s + car.vel.z * 0.4); B.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(rand(5, 12));
    }
    // a door or the hood, in the car's own paint
    if (!car.T.bike && Math.random() < 0.8) {
      const hood = Math.random() < 0.45, side = Math.random() < 0.5 ? 1 : -1;
      const sx = hood ? car.T.w * 0.8 : 0.06, sy = hood ? 0.05 : car.T.h * 0.42, sz = car.T.len * (hood ? 0.28 : 0.24);
      const m = new THREE.Mesh(this.unitBox, CarKit.mat('panel' + car.color, () => MAT.std(car.color, 0.4, 0.4))); m.scale.set(sx, sy, sz); m.castShadow = true;
      const at = hood ? car.toWorld(0, car.T.len * 0.33, car.T.h * 0.6) : car.toWorld(side * car.T.w / 2, 0.25, car.T.h * 0.45);
      const B = this.addBody(new Body(m, at, [sx / 2, sy / 2, sz / 2], { mass: 30, life: 40, burn: 1.4, kind: 'carpart', metal: true, yaw: car.yaw }));
      const r = car.right(V3()).multiplyScalar(-side);
      if (hood) B.v.set(car.vel.x * 0.5 + rand(-1, 1), rand(11, 15), car.vel.z * 0.5 + rand(-1, 1)); else B.v.set(r.x * rand(6, 10) + car.vel.x * 0.5, rand(4, 7), r.z * rand(6, 10) + car.vel.z * 0.5);
      B.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(rand(4, 9));
    }
  },
  wheelOff(car, w) {
    if (!this.sync()) return;
    const src = w.children[0]; if (!src) return;
    const p = w.getWorldPosition(V3()), q = w.getWorldQuaternion(new THREE.Quaternion());
    const m = new THREE.Mesh(src.geometry, src.material); m.castShadow = true;
    const B = this.addBody(new Body(m, p, [car.tp.tw / 2 || 0.14, car.T.wr, car.T.wr], { mass: 22, life: 40, q, kind: 'wheel', burn: 2 }));
    const d = V3(p.x - car.pos.x, 0, p.z - car.pos.z).normalize();
    B.v.set(d.x * rand(5, 9) + car.vel.x * 0.6, rand(6, 10), d.z * rand(5, 9) + car.vel.z * 0.6);
    B.w.set(rand(-4, 4), rand(-4, 4), rand(-4, 4));
  },
  chunkBody(geo, mat, p, vel, yaw, half) {
    if (!this.sync()) { geo.dispose(); return null; }
    const m = new THREE.Mesh(geo, mat); m.castShadow = true;
    const B = this.addBody(new Body(m, p, half, { mass: 20, life: 30, own: [geo], yaw, kind: 'carpart', metal: true }));
    B.v.copy(vel); B.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(5);
    return B;
  },
  /* more than the base blast: throws cars, snaps props, scatters debris */
  blastExtra(p, r, dmg, byPlayer, src) {
    if (!this.sync()) return;
    this.boom(p, r);
    for (const c of Traffic.cars) {
      if (c === src || c.disposed) continue;
      const dx = c.pos.x - p.x, dz = c.pos.z - p.z, d = Math.hypot(dx, dz), R2 = r * 1.15;
      if (d > R2 || Math.abs(c.y + 1 - p.y) > r) continue;
      const k = 1 - d / R2, nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, sm = Math.sqrt(c.T.mass);
      c.vel.x += nx * k * 9 / sm; c.vel.z += nz * k * 9 / sm;
      if (k > 0.25) {
        const lx = nx * Math.cos(c.yaw) - nz * Math.sin(c.yaw);
        c.launch(k * rand(5, 8) / Math.sqrt(Math.max(1, c.T.mass * 0.6)), rand(-1, 1) * k * 2.4, (lx > 0 ? -1 : 1) * k * rand(2, 4) / sm, rand(-1.5, 1.5) * k);
        c.dentAt(c.pos.x - nx * c.T.w * 0.5, c.y + 0.8, c.pos.z - nz * c.T.w * 0.5, nx, nz, 8 + k * 14);
        if (k > 0.35) c.shatter();
      }
    }
    for (const P of this.W.props) {
      if (!P.alive) continue;
      const dx = P.x - p.x, dz = P.z - p.z, dy = P.y0 + Math.min(P.h, 2) * 0.5 - p.y, d = Math.hypot(dx, dy, dz);
      if (d > r * 0.9) continue;
      const k = 1 - d / (r * 0.9), force = k * dmg * 0.06;
      if (force < P.brk) continue;
      const L = Math.hypot(dx, dz) || 1;
      this.breakProp(P, V3(dx / L * force * 0.8, 1 + force * 0.45, dz / L * force * 0.8), { byPlayer });
    }
    for (const B of this.bodies) {
      const dx = B.p.x - p.x, dy = B.p.y - p.y, dz = B.p.z - p.z, d = Math.hypot(dx, dy, dz);
      if (d > r * 1.3 || d < 0.01) continue;
      const k = (1 - d / (r * 1.3)) / Math.sqrt(Math.max(1, B.mass / 25));
      B.v.x += dx / d * k * 12; B.v.z += dz / d * k * 12; B.v.y += 3 + k * 8; B.w.x += rand(-1, 1) * k * 8; B.w.z += rand(-1, 1) * k * 8; B.wake();
    }
  },

  /* ---------- debris against cars, people, roofs ---------- */
  onRoof(B, car, c, v) {
    car.hit(B.mass * v * 0.012, null, {});
    car.dentAt(c.x, car.y + car.T.h, c.z, 0, 0, 4 + v * (B.mass > 100 ? 1.6 : 0.6), B.mass > 100 ? 1.7 : 0.8);
    if (v > 6 && B.mass > 60) car.shatter();
    const k = Sfx.distGain(c); Sfx.noise({ type: 'lowpass', freq: 600, gain: Math.min(0.9, v * 0.08) * k, dur: 0.25 }); Sfx.tone({ freq: 140, to: 70, type: 'triangle', gain: 0.1 * k, dur: 0.2 });
    if (car.driver === 'player') OpenWorld.shake(Math.min(0.8, B.mass * v / 3000));
  },
  thud(B, v, c) {
    if (OpenWorld.t - this.sndT < 0.05) return; this.sndT = OpenWorld.t;
    const k = Sfx.distGain(c) * Math.min(1, v / 9) * Math.min(1, 0.3 + B.mass / 60); if (k < 0.03) return;
    if (B.metal) Sfx.tone({ freq: rand(260, 520), to: rand(150, 240), type: 'triangle', gain: 0.09 * k, dur: 0.22 });
    Sfx.noise({ type: 'lowpass', freq: 260 + v * 30, gain: 0.55 * k, dur: 0.12 });
    if (B.mass > 100 && v > 4) this.dust(c, 2, '#a8a196');
  },
  kickBody(B, at, vx, vz, power, M, car) {
    const r = at.clone().sub(B.p), I = B.invI();
    const rel = V3(vx, 0, vz); _bvp.crossVectors(B.w, r).add(B.v); rel.sub(_bvp); rel.y = 0;
    const rv = rel.length(); if (rv < 1) return 0;
    const n = rel.multiplyScalar(1 / rv), j = rv * power / B.kAlong(r, n, I);
    B.applyImp(r, n, j, I);
    B.v.y = Math.max(B.v.y, 1 + rv * 0.16); B.wake();
    return j;
  },
  bodyCars() {
    for (const B of this.bodies) {
      if (B.t > B.life) continue;
      if (B.kickT > 0) continue;
      for (const c of Traffic.cars) {
        if (c.disposed || c.speed < 2) continue;
        const reach = c.T.len / 2 + B.long + 0.5;
        if (Math.abs(c.pos.x - B.p.x) > reach || Math.abs(c.pos.z - B.p.z) > reach) continue;
        let hit = null;
        for (const s of B.samples()) { if (s.y > c.y + c.T.h || s.y < c.y - 0.5) continue; if (c.contains(s, 0.15)) { hit = s; break; } }
        if (!hit) continue;
        const M = c.T.mass * 1200, m = B.mass;
        const j = this.kickBody(B, hit, c.vel.x * 1.15, c.vel.z * 1.15, 1, M, c);
        if (!j) continue;
        B.kickT = 0.3;
        const dv = Math.min(c.speed * 0.4, j * m / M);
        const sp = c.speed || 1; c.vel.x -= c.vel.x / sp * dv; c.vel.z -= c.vel.z / sp * dv;
        const f = c.fwd(_bt); c.vf = c.vel.x * f.x + c.vel.z * f.z;
        if (m > 60) { c.impact(3 + dv * 2.2, null); const n = V3(c.vel.x, 0, c.vel.z).normalize(); c.dentAt(hit.x, c.y + 0.6, hit.z, -n.x, -n.z, 5 + dv * 3); }
        const k = Sfx.distGain(hit); Sfx.noise({ type: 'lowpass', freq: B.metal ? 1400 : 500, gain: Math.min(0.8, 0.15 + j * 0.03) * k, dur: 0.12 });
        if (B.metal) this.sparks(hit, 4);
        break;
      }
    }
  },
  bodyPeople(dt) {
    const OW = OpenWorld;
    const pv = Math.hypot(Player.vel.x, Player.vel.z);
    for (const B of this.bodies) {
      if (B.t > B.life) continue;
      const bs = B.v.length();
      // flying junk hurts
      if (bs > 7 && B.mass > 10) {
        for (const s of B.samples()) {
          if (!OW.car && Player.protT <= 0 && Math.hypot(s.x - Player.pos.x, s.z - Player.pos.z) < 0.6 && s.y > Player.pos.y - 0.2 && s.y < Player.pos.y + 1.9) {
            Player.damage(Math.min(45, bs * B.mass * 0.008 + 5), s); Player.protT = 0.6; Player.vel.addScaledVector(B.v, 0.35); Player.vel.y = Math.max(Player.vel.y, 2.5); OW.shake(0.5);
          }
          for (const e of Enemies.list) {
            if (e.dead || (e._debT && e._debT > OW.t)) continue;
            if (Math.hypot(s.x - e.pos.x, s.z - e.pos.z) > 0.6 || s.y < e.pos.y - 0.2 || s.y > e.pos.y + 1.9) continue;
            e._debT = OW.t + 0.6;
            Combat.damageEnemy(e, Math.min(140, bs * B.mass * 0.02), { dir: B.v.clone().setY(0).normalize(), force: Math.min(9, bs * 0.5), byMe: !!B.byPlayer, kind: 'car' });
          }
        }
      }
      // walk into the small stuff and it goes flying
      if (!OW.car && pv > 1.5 && B.mass < 60) {
        const dx = B.p.x - Player.pos.x, dz = B.p.z - Player.pos.z, d = Math.hypot(dx, dz);
        if (d < B.long * 0.8 + 0.45 && B.p.y < Player.pos.y + 1.6 && B.p.y + B.rad > Player.pos.y && (dx * Player.vel.x + dz * Player.vel.z) > 0 && !(B.kickT > 0)) {
          this.kickBody(B, B.p.clone().add(V3(-dx * 0.3, -B.h[1] * 0.5, -dz * 0.3)), Player.vel.x * 1.3, Player.vel.z * 1.3, 0.8);
          B.kickT = 0.25; Sfx.noise({ type: 'lowpass', freq: B.metal ? 1600 : 500, gain: 0.25, dur: 0.07 });
        }
      }
    }
  },
  /* on foot: run into light street furniture and knock it flying */
  playerKicks() {
    if (OpenWorld.car || OpenWorld.downing) return;
    const pv = Math.hypot(Player.vel.x, Player.vel.z); if (pv < 1.6) return;
    const R0 = (Player.R || 0.35) + 0.14;
    for (const b of this.W.grid.near(Player.pos.x, Player.pos.z, 1.2)) {
      const P = b.prop; if (!P || !P.alive) continue;
      if (b.min.y > Player.pos.y + 1.6 || b.max.y < Player.pos.y + 0.2) continue;
      const cx = clamp(Player.pos.x, b.min.x, b.max.x), cz = clamp(Player.pos.z, b.min.z, b.max.z), d = Math.hypot(Player.pos.x - cx, Player.pos.z - cz);
      if (d > R0) continue;
      const into = ((cx - Player.pos.x) * Player.vel.x + (cz - Player.pos.z) * Player.vel.z) / Math.max(d, 0.05);
      if (into < 1.1 || pv * 0.55 < P.brk) continue;
      this.breakProp(P, V3(Player.vel.x * 1.1, 1.5 + pv * 0.15, Player.vel.z * 1.1), { byPlayer: true });
    }
  },
  /* a Stand's punches snap poles and send bins down the street */
  standHits(dt) {
    const S = StandCtl; if (!S.summoned || !S.act || S.act > 3 || !this.sync()) return;
    this.stT = (this.stT || 0) - dt; if (this.stT > 0) return; this.stT = 0.12;
    const f = S.fwd(), P0 = Player.pos, pw = S.act === 3 ? 16 : S.act === 2 ? 4.5 : 9;
    for (const b of this.W.grid.near(P0.x, P0.z, 3.6)) {
      const P = b.prop; if (!P || !P.alive) continue;
      const dx = P.x - P0.x, dz = P.z - P0.z, d = Math.hypot(dx, dz);
      if (d > 3.4 || d < 0.01 || (dx * f.x + dz * f.z) / d < 0.35) continue;
      if (pw < P.brk) continue;
      this.breakProp(P, V3(f.x * pw * 1.3, 2 + pw * 0.25, f.z * pw * 1.3), { byPlayer: true });
    }
    for (const B of this.bodies) {
      const dx = B.p.x - P0.x, dz = B.p.z - P0.z, d = Math.hypot(dx, dz);
      if (d > 3.4 || d < 0.01 || (dx * f.x + dz * f.z) / d < 0.35) continue;
      const k = pw / Math.sqrt(Math.max(1, B.mass / 20));
      B.v.x += f.x * k * 1.2; B.v.z += f.z * k * 1.2; B.v.y += 1.5 + k * 0.3; B.w.x += rand(-1, 1) * k; B.w.z += rand(-1, 1) * k; B.wake();
    }
  },

  /* ---------- every frame ---------- */
  update(dt) {
    if (!this.sync()) return;
    const sc = R.renderer.domElement.height * 0.5 * R.camera.projectionMatrix.elements[5];
    this.smokeP.update(dt, sc); this.fireP.update(dt, sc);
    const W = this.W;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const B = this.bodies[i]; B.t += dt; if (B.kickT > 0) B.kickT -= dt;
      if (B.t > B.life) {
        B.p.y -= dt * 0.45; B.obj.position.y = B.p.y;
        if (B.t > B.life + 2.5) { this.removeBody(i); }
        continue;
      }
      if (!B.sleep) {
        B.step(dt, W.grid.near(B.p.x, B.p.z, B.rad + 1 + B.v.length() * dt));
        if (B.p.y < -6) { this.removeBody(i); continue; }
        B.obj.position.copy(B.p); B.obj.quaternion.copy(B.q);
      }
      if (B.burn > 0) {
        B.burn -= dt;
        if ((B.flT = (B.flT || 0) - dt) <= 0) { B.flT = 0.05; this.flame(B.p, 0.45 + Math.random() * 0.4, V3(0, 1.5, 0)); if (Math.random() < 0.3) this.smoke(B.p, 0.15, 0.9, 1.6, V3(0, 1.6, 0)); }
      }
    }
    this.bodyCars(); this.bodyPeople(dt);
    this.liveWires(dt);
    this.playerKicks();
    this.screech(this._scrK); this._scrK = 0;
    this.skids.flush();
    this.flushDirty();
  },
  removeBody(i) {
    const B = this.bodies[i]; if (B.obj.parent) B.obj.parent.remove(B.obj);
    for (const g of B.own) g.dispose();
    this.bodies.splice(i, 1);
  }
};

/* ---------------- wiring into the open world ---------------- */
(function hookDestruct() {
  const baseUpdate = OpenWorld.update, baseExit = OpenWorld.exit, baseBlast = OpenWorld.blast, baseStand = OpenWorld.standOnStuff;
  OpenWorld.update = function (dt) { baseUpdate.call(this, dt); if (Game.mode === this) Destruct.update(dt); };
  OpenWorld.exit = function () { Destruct.silence(); return baseExit.apply(this, arguments); };
  OpenWorld.blast = function (p, r, dmg, byPlayer, src) { baseBlast.call(this, p, r, dmg, byPlayer, src); Destruct.blastExtra(p, r, dmg, byPlayer, src); };
  OpenWorld.standOnStuff = function (dt) { baseStand.call(this, dt); Destruct.standHits(dt); };
})();
