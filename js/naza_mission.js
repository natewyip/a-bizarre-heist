'use strict';
/* =========================================================
   naza_mission.js — "Moon Sample", the NAZA story quest.
   Director Kapule sends you to the moon. An asteroid sends
   you to Jupiter instead, where Mateo Algo hands you a gun
   for CaseOh, the Keis chase you down a canyon, and CaseOh
   gets you home.
   ========================================================= */

/* ---------------- noise for the planet and rock textures ---------------- */
function nzHash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
/* value noise that wraps around in x every px cells (so planet maps have no seam) */
function nzVal(x, y, px, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % px) + px) % px, x1 = (x0 + 1) % px;
  return lerp(lerp(nzHash(x0, iy, s), nzHash(x1, iy, s), u), lerp(nzHash(x0, iy + 1, s), nzHash(x1, iy + 1, s), u), v);
}
function nzFbm(x, y, px, s, oct = 4) { let a = 0.5, f = 1, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * nzVal(x * f, y * f, px * f, s + i * 17); n += a; a *= 0.5; f *= 2; } return sum / n; }
const nzRGB = hex => { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; };
const nzMix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function nzTexC(key, w, hh, fn, o = {}) {
  if (Tex._c[key]) return Tex._c[key];
  const c = document.createElement('canvas'); c.width = w; c.height = hh; fn(c.getContext('2d'), w, hh);
  const t = new THREE.CanvasTexture(c); t.encoding = o.linear ? THREE.LinearEncoding : THREE.sRGBEncoding; t.anisotropy = 4;
  if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
  return (Tex._c[key] = t);
}
function nzPixels(g, w, hh, fn) {
  const im = g.createImageData(w, hh), d = im.data, o = [0, 0, 0, 255];
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { o[3] = 255; fn(x, y, o); const i = (y * w + x) * 4; d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3]; }
  g.putImageData(im, 0, 0);
}
const NzTex = {
  earth() {
    return nzTexC('nzEarth', 768, 384, (g, w, hh) => {
      const deep = nzRGB('#0a2552'), shal = nzRGB('#1f6aa8'), grn = nzRGB('#3d6b2c'), dry = nzRGB('#a48558'), mtn = nzRGB('#6b5a44'), ice = nzRGB('#eef3f7');
      nzPixels(g, w, hh, (x, y, o) => {
        const lat = Math.abs(y / hh - 0.5) * 2, n = nzFbm(x / w * 6, y / hh * 3, 6, 11, 5), m = nzFbm(x / w * 12, y / hh * 6, 12, 23, 3);
        let c;
        if (lat > 0.86 + (m - 0.5) * 0.12) c = ice;
        else if (n < 0.53) c = nzMix(shal, deep, clamp((0.53 - n) / 0.12, 0, 1));
        else { c = nzMix(grn, dry, clamp(1 - Math.abs(lat - 0.3) / 0.14, 0, 1) * clamp((m - 0.4) * 3, 0, 1)); if (n > 0.66) c = nzMix(c, mtn, clamp((n - 0.66) * 6, 0, 1)); }
        o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
      });
    });
  },
  clouds() {
    return nzTexC('nzClouds', 512, 256, (g, w, hh) => nzPixels(g, w, hh, (x, y, o) => { const n = nzFbm(x / w * 8, y / hh * 4, 8, 51, 5); o[0] = o[1] = o[2] = 255; o[3] = clamp((n - 0.5) * 4, 0, 1) * 235; }));
  },
  moon() {
    return nzTexC('nzMoon', 512, 256, (g, w, hh) => {
      nzPixels(g, w, hh, (x, y, o) => { const n = nzFbm(x / w * 8, y / hh * 4, 8, 7, 5), m = nzFbm(x / w * 3, y / hh * 1.5, 3, 9, 3); let v = 120 + (n - 0.5) * 70; if (m > 0.56) v -= (m - 0.56) * 260; o[0] = v; o[1] = v * 0.98; o[2] = v * 0.95; });
      const rr = mulberry32(42);
      for (let i = 0; i < 160; i++) {
        const x = rr() * w, y = hh * 0.1 + rr() * hh * 0.8, r = 1.5 + Math.pow(rr(), 3) * 16;
        g.fillStyle = 'rgba(40,40,38,0.35)'; g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(230,230,222,0.35)'; g.lineWidth = Math.max(0.8, r * 0.18); g.beginPath(); g.arc(x + r * 0.12, y + r * 0.12, r, 0, TAU); g.stroke();
      }
    });
  },
  jupiter() {
    return nzTexC('nzJupiter', 768, 384, (g, w, hh) => {
      const pal = ['#ead9b5', '#c99a6a', '#f2e6ca', '#b67646', '#e6cba0', '#a3653f', '#efdcc0', '#c58b5c', '#dcc39c', '#8f5634'].map(nzRGB);
      nzPixels(g, w, hh, (x, y, o) => {
        const v = y / hh, t = nzFbm(x / w * 10, v * 18, 10, 9, 4), t2 = nzFbm(x / w * 30, v * 40, 30, 3, 3);
        let b = v * 13 + (t - 0.5) * 1.3 + (t2 - 0.5) * 0.35;
        const i = Math.floor(b), f = b - i, ca = pal[((i % pal.length) + pal.length) % pal.length], cb = pal[(((i + 1) % pal.length) + pal.length) % pal.length];
        let c = nzMix(ca, cb, smooth(clamp((f - 0.65) / 0.35, 0, 1)));
        const pole = Math.pow(Math.abs(v - 0.5) * 2, 3); c = nzMix(c, [90, 70, 60], pole * 0.6);
        // the Great Red Spot
        const ex = (x / w - 0.62) / 0.075, ey = (v - 0.67) / 0.034, e2 = ex * ex + ey * ey;
        if (e2 < 1.6) { const k = smooth(clamp(1.6 - e2, 0, 1)), sw = 0.5 + 0.5 * Math.sin(Math.sqrt(e2) * 14 + Math.atan2(ey, ex) * 2); c = nzMix(c, nzMix([196, 92, 58], [222, 140, 96], sw * 0.6), k * 0.92); }
        o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
      });
    });
  },
  rock() {
    return nzTexC('nzRock', 512, 512, (g, w, hh) => {
      const a = nzRGB('#6a3a1f'), b = nzRGB('#8d5229'), c2 = nzRGB('#3e2112'), sp = nzRGB('#c28a52');
      nzPixels(g, w, hh, (x, y, o) => { const n = nzFbm(x / w * 8, y / hh * 8, 8, 5, 5), m = nzFbm(x / w * 32, y / hh * 32, 32, 8, 2); let c = nzMix(c2, nzMix(a, b, clamp((n - 0.4) * 3, 0, 1)), clamp(n * 1.6, 0, 1)); if (m > 0.72) c = nzMix(c, sp, (m - 0.72) * 2.4); o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; });
      const rr = mulberry32(77); g.strokeStyle = 'rgba(25,10,4,0.55)'; g.lineCap = 'round';
      for (let i = 0; i < 26; i++) { let x = rr() * w, y = rr() * hh; g.lineWidth = 0.8 + rr() * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (rr() - 0.5) * 50; y += (rr() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    }, { rep: [1, 1] });
  },
  sky() {
    return nzTexC('nzSky', 1024, 512, (g, w, hh) => {
      const top = nzRGB('#1c0d07'), mid = nzRGB('#6b3216'), hor = nzRGB('#c77434'), band = nzRGB('#e2a061');
      nzPixels(g, w, hh, (x, y, o) => {
        const v = y / hh; // 0 top, 0.5 horizon
        let c = v < 0.5 ? nzMix(top, mid, smooth(clamp(v / 0.42, 0, 1))) : mid;
        if (v > 0.3 && v < 0.56) c = nzMix(c, hor, smooth(clamp((v - 0.3) / 0.2, 0, 1)) * (v < 0.5 ? 1 : clamp((0.56 - v) / 0.06, 0, 1)));
        const n = nzFbm(x / w * 24, v * 60, 24, 31, 4); const k = clamp((n - 0.55) * 3, 0, 1) * clamp(1 - Math.abs(v - 0.4) / 0.2, 0, 1);
        c = nzMix(c, band, k * 0.55);
        if (v > 0.5) c = nzMix(c, [60, 26, 10], clamp((v - 0.5) * 3, 0, 1));
        o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
      });
    });
  },
  soft() { return nzTexC('nzSoft', 64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); },
  smoke() {
    return nzTexC('nzSmoke', 128, 128, (g, w) => {
      nzPixels(g, w, w, (x, y, o) => { const dx = x / w - 0.5, dy = y / w - 0.5, r = Math.sqrt(dx * dx + dy * dy) * 2, n = nzFbm(x / w * 4, y / w * 4, 4, 13, 4); o[0] = o[1] = o[2] = 255; o[3] = clamp((1 - r) * 1.6 * (0.45 + n), 0, 1) * 255; });
    });
  },
  /* a single tongue of flame: round, hot base that tears into a ragged tip */
  flame() {
    return nzTexC('nzFlame', 64, 128, (g, w, hh) => {
      nzPixels(g, w, hh, (x, y, o) => {
        const u = x / w - 0.5, v = 1 - y / hh;                       // v: 0 at the base, 1 at the tip
        const n = nzFbm(x / w * 3, y / hh * 5, 4, 31, 3) - 0.5;
        const half = 0.36 * Math.pow(1 - v, 0.65) * (v < 0.18 ? Math.sqrt(v / 0.18) : 1) + n * 0.12 * v;
        const edge = 1 - clamp(Math.abs(u + n * 0.18 * v) / Math.max(0.001, half), 0, 1);
        const a = clamp(Math.pow(edge, 0.7) * (1 - Math.pow(v, 2.2)) * 1.4, 0, 1);
        const hot = clamp(edge * 1.3 - v * 0.9, 0, 1);
        o[0] = 255; o[1] = 150 + 105 * hot; o[2] = 60 + 195 * Math.pow(hot, 2); o[3] = a * 255;
      });
    });
  },
  /* soot over painted metal */
  scorch() {
    return nzTexC('nzScorch', 256, 256, (g, w) => {
      nzPixels(g, w, w, (x, y, o) => {
        const n = nzFbm(x / w * 5, y / w * 5, 5, 57, 5), m = nzFbm(x / w * 18, y / w * 18, 18, 71, 3);
        const soot = clamp((n - 0.42) * 3.2, 0, 1), streak = clamp((nzFbm(x / w * 2, y / w * 14, 2, 5, 3) - 0.55) * 4, 0, 1) * 0.5;
        const k = 1 - Math.max(soot, streak) * 0.88, c = 205 + m * 40;
        o[0] = c * k + soot * 18; o[1] = c * k * 0.97 + soot * 8; o[2] = c * k * 0.93;
      });
    }, { rep: [2, 1] });
  },
  /* a bloodstain wrapped round a sphere: centred at the front (u 0.25), soaking down from the wound */
  wound() {
    return nzTexC('nzWound', 512, 256, (g, w, hh) => {
      const cx = w * 0.25, cy = hh * 0.5;
      nzPixels(g, w, hh, (x, y, o) => {
        const dx = (x - cx) / 34, dy = (y - cy) / 30, n = nzFbm(x / w * 16, y / hh * 8, 16, 41, 4);
        let d = Math.sqrt(dx * dx + dy * dy) + (n - 0.5) * 0.9;
        // soaked fabric runs downward
        const run = Math.abs(x - cx) < 46 && y > cy ? clamp(1 - Math.abs(x - cx + Math.sin(y * 0.09) * 6) / (10 + 26 * nzFbm(x / w * 40, 1, 40, 9, 2)), 0, 1) * clamp(1 - (y - cy) / 90, 0, 1) : 0;
        const a = Math.max(clamp((1.25 - d) * 2.2, 0, 1), run * 0.9);
        const core = clamp((0.55 - d) * 3, 0, 1);
        o[0] = lerp(118, 52, core) + n * 18; o[1] = lerp(10, 2, core); o[2] = lerp(12, 4, core); o[3] = a * 255;
      });
    });
  },
  splat() {
    return nzTexC('nzSplat', 128, 128, (g, w) => {
      const c = w / 2; g.fillStyle = '#fff'; const rr = mulberry32(19);
      g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 34 + (rr() - 0.5) * 14; i ? g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.fill();
      for (let i = 0; i < 12; i++) { const a = rr() * TAU, d = 38 + rr() * 20, r = 2 + rr() * 6; g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, r, 0, TAU); g.fill(); }
    });
  },
  panel() {
    return nzTexC('nzPanel', 256, 80, (g, w, hh) => {
      g.fillStyle = '#c7ccd2'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) { const gr = g.createLinearGradient(0, j * 16, 0, j * 16 + 15); gr.addColorStop(0, '#1d3f8a'); gr.addColorStop(1, '#0f2457'); g.fillStyle = gr; g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); }
    });
  },
  marker() {
    return nzTexC('nzMarker', 128, 512, (g, w, hh) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,30,20,0)'); gr.addColorStop(0.2, 'rgba(255,30,20,0.55)'); gr.addColorStop(0.8, 'rgba(255,30,20,0.55)'); gr.addColorStop(1, 'rgba(255,30,20,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, hh);
      g.fillStyle = '#fff2ee';
      for (let k = 0; k < 3; k++) { const cy = 70 + k * 170; g.beginPath(); g.moveTo(w / 2 - 15, cy - 50); g.lineTo(w / 2 + 15, cy - 50); g.lineTo(w / 2 + 8, cy + 22); g.lineTo(w / 2 - 8, cy + 22); g.closePath(); g.fill(); g.beginPath(); g.arc(w / 2, cy + 46, 13, 0, TAU); g.fill(); }
    });
  }
};
/* a glow on the edge of a sphere, for atmospheres */
function nzRim(color, power = 3, k = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, p: { value: power }, k: { value: k } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float p; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), p) * k; gl_FragColor = vec4(c * f, f); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
}

/* ---------------- sprites: fire, smoke, sparks, blood ---------------- */
const NzFx = {
  list: [],
  q() { const g = typeof Gfx !== 'undefined' ? Gfx.s.gfx : 'high'; return g === 'low' ? 0.4 : g === 'medium' ? 0.7 : 1; },
  spawn(o) {
    const add = !!o.add;
    const m = new THREE.SpriteMaterial({ map: o.flame ? NzTex.flame() : o.smoke ? NzTex.smoke() : NzTex.soft(), color: o.c0 || '#ffffff', transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: 0 });
    if (add) m.toneMapped = false;
    m.rotation = o.rot != null ? o.rot : rand(0, TAU);
    const s = new THREE.Sprite(m); s.position.copy(o.p); s.scale.setScalar(o.s0 || 1); (o.parent || R.scene).add(s);
    if (o.flame) s.center.set(0.5, 0.12);   // flames grow up from their base
    const e = { s, m, t: 0, life: o.life || 1, vel: o.v ? o.v.clone() : V3(), s0: o.s0 || 1, s1: o.s1 != null ? o.s1 : (o.s0 || 1), ar: o.ar || 1, op: o.op != null ? o.op : 1, c0: new THREE.Color(o.c0 || '#ffffff'), c1: o.c1 ? new THREE.Color(o.c1) : null, grav: o.grav || 0, drag: o.drag || 0, spin: o.spin || 0, fin: o.fin || 0.08, floor: o.floor };
    this.list.push(e); return e;
  },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i]; e.t += dt; const k = e.t / e.life;
      if (k >= 1 || !e.s.parent) { if (e.s.parent) e.s.parent.remove(e.s); e.m.dispose(); this.list.splice(i, 1); continue; }
      e.vel.y -= e.grav * dt; if (e.drag) e.vel.multiplyScalar(Math.exp(-e.drag * dt));
      e.s.position.addScaledVector(e.vel, dt);
      if (e.floor != null && e.s.position.y < e.floor) { e.s.position.y = e.floor; e.vel.set(0, 0, 0); }
      { const sc = lerp(e.s0, e.s1, Math.sqrt(k)); e.s.scale.set(sc, sc * e.ar, 1); }
      e.m.opacity = e.op * Math.min(1, e.t / e.fin) * (1 - k);
      if (e.c1) e.m.color.copy(e.c0).lerp(e.c1, k);
      e.m.rotation += e.spin * dt;
    }
  },
  clear() { for (const e of this.list) { if (e.s.parent) e.s.parent.remove(e.s); e.m.dispose(); } this.list.length = 0; },
  /* a fire that keeps burning: em = { p, r, rate, smoke, acc, sacc } */
  burn(em, dt) {
    const q = this.q();
    em.acc = (em.acc || 0) + em.rate * q * dt;
    while (em.acc >= 1) {
      em.acc--;
      const p = em.p.clone().add(V3(rand(-1, 1) * em.r, rand(-0.1, 0.15), rand(-1, 1) * em.r));
      // tongues of flame licking upward, white-yellow at the root, deep orange as they tear off
      this.spawn({ p, v: V3(rand(-0.25, 0.25), rand(0.9, 1.9) * (em.h || 1), rand(-0.25, 0.25)), life: rand(0.38, 0.75), s0: em.r * 0.9 + 0.3, s1: em.r * 0.35 + 0.08, ar: rand(1.6, 2.4), flame: true, rot: rand(-0.22, 0.22), spin: rand(-0.3, 0.3), c0: '#fff0c8', c1: '#ff3a0a', add: true, op: 0.9, fin: 0.06 });
      if (Math.random() < 0.35) this.spawn({ p: p.clone().add(V3(0, em.r * 0.6, 0)), v: V3(rand(-0.4, 0.4), rand(1.8, 3) * (em.h || 1), rand(-0.4, 0.4)), life: rand(0.3, 0.55), s0: em.r * 0.5 + 0.15, s1: 0.05, ar: 2.6, flame: true, rot: rand(-0.3, 0.3), c0: '#ffb050', c1: '#b81a04', add: true, op: 0.75, fin: 0.05 });
      if (Math.random() < 0.18) this.spawn({ p: p.clone(), v: V3(rand(-1, 1), rand(2.5, 5), rand(-1, 1)), life: rand(0.8, 1.6), s0: 0.06, s1: 0.03, c0: '#ffcf6b', c1: '#ff5a1a', add: true, grav: -0.5 });
    }
    // the hot glow pooled at the base of the fire
    em.gacc = (em.gacc || 0) + 5 * dt;
    while (em.gacc >= 1) { em.gacc--; this.spawn({ p: em.p.clone().add(V3(rand(-0.3, 0.3) * em.r, em.r * 0.3, rand(-0.3, 0.3) * em.r)), v: V3(0, 0.3, 0), life: rand(0.5, 0.8), s0: em.r * 2.6 + 0.6, s1: em.r * 2.2 + 0.5, c0: '#ff6a1a', c1: '#ff2a00', add: true, op: 0.22, fin: 0.2 }); }
    em.sacc = (em.sacc || 0) + (em.smoke || 0) * q * dt;
    while (em.sacc >= 1) {
      em.sacc--;
      this.spawn({ p: em.p.clone().add(V3(rand(-0.5, 0.5) * em.r, 0.8 + em.r, rand(-0.5, 0.5) * em.r)), v: V3(rand(-0.4, 0.4) + (em.wind || 0.6), rand(1.6, 2.6), rand(-0.4, 0.4)), life: rand(3, 4.5), s0: em.r + 0.6, s1: em.r * 3 + 3, c0: '#3d2c22', c1: '#120c09', smoke: true, op: 0.6, fin: 0.3, spin: rand(-0.3, 0.3) });
    }
  },
  /* a quick burst of liquid: blood (red) or the Keis' gold */
  burst(p, n, color, glow, speed = 3, size = 0.07) {
    n = Math.max(2, Math.round(n * this.q()));
    for (let i = 0; i < n; i++) this.spawn({ p: p.clone(), v: V3(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1)), life: rand(0.5, 1.1), s0: size * rand(0.8, 1.6), s1: size * 0.6, c0: color, add: !!glow, grav: 9.8, floor: 0.03, op: 1, fin: 0.02 });
  }
};
/* a flat splash on the ground that spreads out */
function nzPool(scene, x, z, color, r, grow = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: NzTex.splat(), color, transparent: true, depthWrite: false, roughness: o.rough != null ? o.rough : 0.15, metalness: o.metal || 0.1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, emissive: o.emissive || '#000000', emissiveIntensity: o.ei || 0 }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rand(0, TAU); m.position.set(x, (o.y || 0) + 0.015 + rand(0, 0.004), z); m.scale.setScalar(grow ? r * 0.2 : r); scene.add(m);
  m.userData.r = r; m.userData.grow = grow;
  return m;
}

/* ---------------- sound: long noises the one-shot helpers can't do ---------------- */
const NzSnd = {
  loops: [],
  loop(o) {
    if (!Sfx.ctx) return null;
    const C = Sfx.ctx, src = C.createBufferSource(); src.buffer = Sfx.noiseBuf; src.loop = true; src.playbackRate.value = o.rate || 1;
    const f = C.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.value = o.freq || 400; f.Q.value = o.q || 0.7;
    const g = C.createGain(); g.gain.value = 0.0001;
    src.connect(f); f.connect(g); g.connect(Sfx.master); src.start();
    const t = C.currentTime; g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain || 0.3), t + (o.attack || 0.6));
    const L = {
      set(gain, freq, ramp = 0.3) { const t = C.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + ramp); if (freq) { f.frequency.cancelScheduledValues(t); f.frequency.setValueAtTime(f.frequency.value, t); f.frequency.exponentialRampToValueAtTime(freq, t + ramp); } },
      stop(ramp = 0.6) { if (L.dead) return; L.dead = true; const t = C.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(0.0001, t + ramp); try { src.stop(t + ramp + 0.05); } catch (e) { } }
    };
    this.loops.push(L); return L;
  },
  stopAll(ramp = 0.6) { for (const L of this.loops) L.stop(ramp); this.loops = []; },
  beep(f = 880) { Sfx.tone({ freq: f, type: 'square', gain: 0.06, dur: 0.12 }); },
  /* the Keis: a three-beat metallic chant */
  keis(delay = 0) {
    for (let i = 0; i < 3; i++) {
      const d = delay + i * 0.34;
      Sfx.tone({ freq: 196, to: 160, type: 'sawtooth', gain: 0.06, dur: 0.24, delay: d });
      Sfx.tone({ freq: 1320, to: 1040, type: 'triangle', gain: 0.025, dur: 0.22, delay: d });
      Sfx.noise({ type: 'highpass', freq: 4500, gain: 0.1, dur: 0.12, delay: d + 0.17 });
    }
  },
  heart(delay = 0, k = 1) { Sfx.tone({ freq: 55, to: 40, gain: 0.35 * k, dur: 0.12, delay }); Sfx.tone({ freq: 50, to: 36, gain: 0.25 * k, dur: 0.14, delay: delay + 0.22 }); }
};

/* ---------------- overlays: letterbox, captions, flashes, the helmet visor, the death card ---------------- */
const Cine = {
  el: null,
  css: `
#nzCine{position:fixed;inset:0;pointer-events:none;z-index:24}
body.nzCineOn #dlg{bottom:calc(10.5vh + 14px)}
#nzCine>i{position:absolute;left:0;right:0;height:0;background:#000;transition:height .7s ease}
#nzCine>i.t{top:0}#nzCine>i.b{bottom:0}
#nzCine.on>i{height:10.5vh}
#nzCine .cap{position:absolute;left:0;right:0;bottom:3.4vh;text-align:center;font-weight:900;font-size:13px;letter-spacing:.32em;color:#e9e3d6;opacity:0;transition:opacity .6s;text-transform:uppercase}
#nzCine .cap.show{opacity:1}
#nzCine .big{position:absolute;left:0;right:0;top:43%;text-align:center;font-family:var(--display);font-size:clamp(30px,5vw,62px);letter-spacing:.14em;color:#fff;opacity:0;transition:opacity .8s;text-shadow:0 4px 24px #000}
#nzCine .big.show{opacity:1}
#nzFlash{position:fixed;inset:0;pointer-events:none;z-index:29;opacity:0;background:#fff}
#nzAlert{position:fixed;inset:0;pointer-events:none;z-index:23;opacity:0;box-shadow:inset 0 0 160px 40px #ff1a1a}
#nzAlert.on{animation:nzAl .5s infinite alternate}
@keyframes nzAl{from{opacity:.1}to{opacity:.7}}
#nzVisor{position:fixed;inset:0;pointer-events:none;z-index:9;display:none;background:radial-gradient(ellipse 78% 74% at 50% 47%,transparent 60%,rgba(12,8,5,.5) 80%,rgba(0,0,0,.94) 100%)}
#nzVisor.on{display:block}
#nzVisor:before{content:'';position:absolute;left:7%;top:5%;width:42%;height:20%;border-radius:50%;background:linear-gradient(165deg,rgba(255,240,220,.13),transparent 62%);transform:rotate(-11deg)}
#nzVisor:after{content:'';position:absolute;right:9%;bottom:12%;width:22%;height:9%;border-radius:50%;background:linear-gradient(-20deg,rgba(255,230,200,.07),transparent 70%)}
#nzVisor .o2{position:absolute;left:50%;top:13vh;transform:translateX(-50%);font:800 11px/1 ui-monospace,Consolas,monospace;letter-spacing:.24em;color:#9fe8c8;text-shadow:0 0 6px #2fae7a;opacity:.85;white-space:nowrap}
#nzVisor .o2 b{color:#ff8a6a;text-shadow:0 0 6px #c33}
#nzDead{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;z-index:31;opacity:0;transition:opacity .9s}
#nzDead.on{opacity:1}
#nzDead b{font-family:var(--display);font-size:clamp(40px,7vw,86px);color:#c3120f;letter-spacing:.1em;text-shadow:0 0 30px #5a0000;font-weight:400}
#nzDead span{margin-top:10px;color:#d8cfc2;font-size:14px;letter-spacing:.22em;text-transform:uppercase;font-weight:800}
`,
  init() {
    if (this.el) return;
    document.head.append(h('style', {}, this.css));
    this.cap = h('div', { class: 'cap' }); this.big = h('div', { class: 'big' });
    this.el = h('div', { id: 'nzCine' }, h('i', { class: 't' }), h('i', { class: 'b' }), this.cap, this.big);
    this.flashEl = h('div', { id: 'nzFlash' }); this.alertEl = h('div', { id: 'nzAlert' });
    this.o2 = h('div', { class: 'o2' }); this.visorEl = h('div', { id: 'nzVisor' }, this.o2);
    this.deadEl = h('div', { id: 'nzDead' });
    document.body.append(this.el, this.flashEl, this.alertEl, this.visorEl, this.deadEl);
  },
  on(v) { this.init(); this.el.classList.toggle('on', !!v); document.body.classList.toggle('nzCineOn', !!v); if (!v) { this.caption(''); this.title(''); } },
  caption(t, ms) { this.init(); clearTimeout(this._ct); if (t) this.cap.textContent = t; this.cap.classList.toggle('show', !!t); if (t && ms) this._ct = setTimeout(() => this.cap.classList.remove('show'), ms); },
  title(t, ms) { this.init(); clearTimeout(this._bt); if (t) this.big.textContent = t; this.big.classList.toggle('show', !!t); if (t && ms) this._bt = setTimeout(() => this.big.classList.remove('show'), ms); },
  flash(op, color = '#fff', ms = 120) { this.init(); const f = this.flashEl; f.style.transition = `opacity ${ms}ms`; f.style.background = color; f.style.opacity = op; },
  alert(on) { this.init(); this.alertEl.classList.toggle('on', !!on); },
  visor(on) { this.init(); this.visorEl.classList.toggle('on', !!on); },
  dead(title, sub) { this.init(); this.deadEl.innerHTML = ''; if (title) this.deadEl.append(h('b', {}, title), h('span', {}, sub || '')); this.deadEl.classList.toggle('on', !!title); },
  off() { this.on(false); this.flash(0, '#fff', 0); this.alert(false); this.visor(false); this.dead(null); }
};

/* ---------------- props: the moon ship, an asteroid, the escape shuttle, Algo's ship, the player in a suit ---------------- */
const nzZ = g => { g.rotateX(Math.PI / 2); return g; };   // a cylinder's axis from y to z
function buildCraft() {
  const G = new THREE.Group();
  const white = MAT.std('#eceeef', 0.45, 0.1), silver = MAT.std('#c3c8ce', 0.3, 0.85), dark = MAT.std('#1d1f23', 0.5, 0.4), gold = MAT.std('#c9952e', 0.32, 1), metal = MAT.std('#6c7178', 0.35, 0.8, { side: THREE.DoubleSide }), glassM = MAT.std('#16222e', 0.06, 0.7);
  mesh(nzZ(new THREE.CylinderGeometry(1.95, 1.95, 4.6, 40)), silver, G);
  mesh(nzZ(new THREE.CylinderGeometry(1.97, 1.97, 0.45, 40, 1, true)), dark, G, 0, 0, 1.4);
  mesh(nzZ(new THREE.CylinderGeometry(1.985, 1.985, 1.4, 40, 1, true)), gold, G, 0, 0, -1.3);
  const lg = mesh(new THREE.CircleGeometry(0.75, 36), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.5 }), G, 1.99, 0.1, 0.2); lg.rotation.y = Math.PI / 2;
  const cap = grp(G, 0, 0, 2.3);
  mesh(nzZ(new THREE.CylinderGeometry(0.75, 1.95, 2.6, 40)), white, cap, 0, 0, 1.3);
  mesh(nzZ(new THREE.CylinderGeometry(0.42, 0.75, 0.5, 24)), white, cap, 0, 0, 2.85);
  mesh(nzZ(new THREE.CylinderGeometry(1.99, 1.99, 0.25, 40)), dark, cap, 0, 0, 0.05);
  for (const a of [-0.5, 0.5]) { const w = mesh(new THREE.CircleGeometry(0.2, 16), glassM, cap, Math.sin(a) * 1.42, 0.75, 1.2); w.lookAt(cap.localToWorld(V3(Math.sin(a) * 4, 2, 0.4))); }
  const bell = mesh(nzZ(new THREE.CylinderGeometry(0.55, 1.25, 1.8, 28, 1, true)), metal, G, 0, 0, -3.2);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: NzTex.soft(), color: '#8fc8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.material.toneMapped = false; glow.position.set(0, 0, -4.4); glow.scale.setScalar(3.2); G.add(glow);
  const panels = [];
  const pm = new THREE.MeshStandardMaterial({ map: NzTex.panel(), roughness: 0.35, metalness: 0.5 });
  for (const s of [-1, 1]) {
    mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), metal, G, s * 2.5, 0, -0.6);
    const p = grp(G, s * 6.4, 0, -0.6); mesh(new THREE.BoxGeometry(7.2, 0.05, 2.2), pm, p); panels.push(p);
  }
  const dish = grp(G, 0, 2.3, -0.8); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), metal, dish, 0, -0.3, 0);
  const dg = new THREE.SphereGeometry(0.55, 20, 8, 0, TAU, 0, 0.9); mesh(dg, MAT.std('#e8eaec', 0.4, 0.2, { side: THREE.DoubleSide }), dish, 0, 0.1, 0).rotation.x = Math.PI;
  G.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { G, cap, panels, glow, bell };
}
function buildAsteroid(seed = 3) {
  const rr = mulberry32(seed), g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = V3();
  const craters = []; for (let i = 0; i < 9; i++) craters.push({ c: V3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize(), r: 0.2 + rr() * 0.35 });
  const a1 = rr() * 6, a2 = rr() * 6, a3 = rr() * 6;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let n = 1 + 0.2 * Math.sin(2.7 * v.x + a1) * Math.sin(2.3 * v.y + a2) * Math.sin(2.9 * v.z + a3) + 0.08 * Math.sin(7.3 * v.x + a2) * Math.sin(6.1 * v.z + a1) + 0.04 * Math.sin(13 * v.y + a3);
    for (const C of craters) { const d = v.distanceTo(C.c) / C.r; if (d < 1.25) n += d < 1 ? -0.09 * (1 - d * d) : 0.03 * Math.sin((d - 1) / 0.25 * Math.PI); }
    v.multiplyScalar(n); p.setXYZ(i, v.x * 1.25, v.y * 0.9, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, MAT.std('#5e544a', 0.96, 0.05, { flatShading: true }));
  m.castShadow = true; return m;
}
function buildPod() {
  const G = new THREE.Group();
  const white = MAT.std('#eceae4', 0.5, 0.08), orange = MAT.std('#e0641e', 0.55), dark = MAT.std('#18191c', 0.6, 0.3), metal = MAT.std('#7b8087', 0.35, 0.8), inside = MAT.basic('#0a0705');
  mesh(new THREE.CylinderGeometry(1.5, 1.22, 0.5, 36), dark, G, 0, 0.55, 0);
  mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.7, 36), white, G, 0, 1.65, 0);
  mesh(new THREE.CylinderGeometry(0.55, 1.45, 1.9, 36), white, G, 0, 3.45, 0);
  mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, TAU, 0, Math.PI / 2), white, G, 0, 4.4, 0);
  for (const y of [0.88, 2.42]) { const r = mesh(new THREE.TorusGeometry(1.46, 0.05, 8, 40), orange, G, 0, y, 0); r.rotation.x = Math.PI / 2; }
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.6, x = Math.cos(a), z = Math.sin(a); limbBetween(G, V3(x * 1.1, 0.9, z * 1.1), V3(x * 1.9, 0.08, z * 1.9), 0.06, metal); mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 14), metal, G, x * 1.9, 0.04, z * 1.9); }
  // the hatch on +x: a dark opening and its door swung open
  const hole = mesh(roundedBox(0.2, 1.15, 0.9, 0.12), inside, G, 1.38, 1.62, 0);
  const rim = mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 30), orange, G, 1.47, 1.62, 0); rim.rotation.y = Math.PI / 2; rim.scale.set(1, 1.24, 1);
  const hinge = grp(G, 1.47, 1.62, 0.47); const door = mesh(roundedBox(0.1, 1.12, 0.92, 0.1), white, hinge, 0.04, 0, -0.47); hinge.rotation.y = 1.9;
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), metal, door, 0.06, 0, -0.3).rotation.z = Math.PI / 2;
  const lg = mesh(new THREE.CircleGeometry(0.42, 30), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.5 }), G, 0, 3.0, 1.0); lg.lookAt(V3(0, 3.6, 4));
  const tag = mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: NazaTex.name('ESCAPE 1'), roughness: 0.6 }), G, -0.6, 1.95, 1.43); tag.rotation.y = -0.4;
  const fl = new THREE.MeshBasicMaterial({ color: '#ffb067', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); fl.toneMapped = false;
  const fg = new THREE.ConeGeometry(1.0, 5, 20, 1, true); fg.rotateX(Math.PI); fg.translate(0, -2.5, 0);
  const flame = mesh(fg, fl, G, 0, 0.3, 0); flame.visible = false;
  G.traverse(o => { if (o.isMesh && o !== flame) { o.castShadow = true; o.receiveShadow = true; } });
  return { G, hinge, flame, fl };
}
function makeAstronaut() {
  const ap = typeof resolveAp === 'function' && Save.data ? resolveAp(Save.data.ap) : { skin: '#c68e62' };
  const hum = new Humanoid({ skin: ap.skin || '#c68e62', body: 'm', bulk: 1.12, hair: 'Bald', gloveMat: nzGlove(), face: { eyes: 'Classic', mouth: 'Neutral' }, outfit: nazaSuitOutfit() });
  suitUp(hum, { name: ((Save.data && Save.data.username) || 'CREW').toUpperCase().slice(0, 10) });
  const helm = makeSpaceHelmet(); hum.j.head.add(helm); helm.position.set(0, -0.03, 0.005);
  return hum;
}
/* a long white arm with a glove, for the hand that reaches out of the shuttle */
function nzArm() {
  const G = new THREE.Group(), suit = MAT.std('#e9ebee', 0.85, 0, { map: NazaTex.suit() }), glove = nzGlove();
  const sleeve = mesh(new THREE.CylinderGeometry(0.075, 0.085, 1, 14), suit, G); sleeve.rotation.z = Math.PI / 2; sleeve.position.x = 0.5;
  const ring = mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 18), MAT.std('#8f9bab', 0.3, 0.8), G); ring.rotation.y = Math.PI / 2;
  const hand = grp(G, 1, 0, 0); mesh(handGeo(1.25, 1), glove, hand).rotation.z = Math.PI / 2;
  G.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { G, sleeve, ring, hand, len(L) { sleeve.scale.y = L; sleeve.position.x = L / 2; ring.position.x = L - 0.05; hand.position.x = L; } };
}

/* ---------------- poses ---------------- */
const NZ_POSE = {
  algoSit: { spine: [-0.2, 0, 0], neck: [0.05, 0, 0], head: [-0.12, 0.15, 0.06], hipL: [-1.45, 0.14, 0], hipR: [-1.45, -0.14, 0], kneeL: [0.4], kneeR: [0.18], shR: [-0.4, 0, 0.7], elR: [-0.8, 0, 0], shL: [-0.28, 0, 0.1], elL: [-0.95, 0, 0] },
  algoOffer: { shL: [-1.05, 0, -0.05], elL: [-0.35, 0, 0] },
  algoLimp: { spine: [-0.08, 0, 0.05], neck: [0.3, 0, 0.1], head: [0.42, 0.1, 0.32], shR: [0.05, 0, 0.22], elR: [-0.25, 0, 0], shL: [0.05, 0, 0.18], elL: [-0.15, 0, 0] },
  aimTwo: { shL: [-1.5, 0, -0.12], shR: [-1.5, 0, 0.12], elL: [-0.08], elR: [-0.08], spine: [0.04, 0, 0] },
  offer: { shR: [-1.25, 0, 0.05], elR: [-0.25, 0, 0], shL: [-0.1, 0, 0.12], elL: [-0.3] }
};

/* ======================================================================= */
const NazaMission = {
  phase: null, busy: false, talking: false, spawnHere: null, noStand: false, T: 0, ctl: false, W: null,
  storyDef(step, extra) {
    return Object.assign({
      title: 'Moon Sample', giver: 'Director Kapule · NAZA', icon: 'moon',
      blurb: 'NAZA needs a civilian volunteer to fly to the moon, scoop up a sample of moon dust and bring it home. The rocket is fueled on launch pad 1: talk to Director Kapule to board.',
      step, rewards: [{ icon: 'cash', text: '$1,000,000,000' }, { icon: 'home', text: 'A mansion' }], log: []
    }, extra || {});
  },
  accepted() { return !!(Save.data && Save.data.moon && Save.data.moon.accepted); },
  done() { return Quests.isDone('moon'); },
  say(name, text, o = {}) { return UI.dlg.say(name, text, Object.assign({ pitch: name === 'Director Kapule' ? 210 : 300 }, o)); },

  /* ---------- the director at the pad ---------- */
  directorOpt(it, at) {
    if (this.busy || this.talking || UI.dlg.visible) return null;
    if (this.done()) return { id: 'naza_dir', text: 'Talk to Director Kapule', fn: () => this.chat() };
    if (this.accepted()) return { id: 'naza_board', text: 'Board the rocketship', hold: 0.7, at, fn: () => this.boardRocket() };
    return { id: 'naza_dir', text: 'Talk to Director Kapule', fn: () => this.briefing() };
  },
  async briefing() {
    this.talking = true;
    if (typeof Quests !== 'undefined') Quests.event('director');
    try {
      await this.say('Director Kapule', 'Aloha! Director Kapule, NAZA. You here about the flyer? We need one brave civilian volunteer.');
      await this.say('Director Kapule', 'The job: fly to the moon, scoop up some moon dust, fly home. Our last crew is, uh... still out there somewhere.');
      await this.say('Director Kapule', 'Bring me a sample and NAZA pays you one billion dollars. And a mansion. With a pool.');
      Save.data.moon = { accepted: true }; Save.write();
      Quests.setStory(this.storyDef('Sample some moon dust'));
      UI.toast('New story quest: Moon Sample. Click it (or press J) to see the rewards.', 'gold', 4200);
      Sfx.tone({ freq: 523, to: 784, type: 'triangle', gain: 0.08, dur: 0.25 });
      await this.say('Director Kapule', "The rocket's fueled up on launch pad 1. Talk to me again when you're ready to board.");
    } finally { UI.dlg.hide(); this.talking = false; }
  },
  async chat() {
    this.talking = true;
    const lines = ["Rocket three is on order. Insurance didn't cover asteroids, apparently.", 'Keep the suit clean. Well, cleaner.', "CaseOh won't stop talking about you. Or about burgers.", 'Next time we send a drone. Probably.'];
    try { await this.say('Director Kapule', pick(lines), { auto: 2800 }); } finally { UI.dlg.hide(); this.talking = false; }
  },

  /* ---------- liftoff from Oahu ---------- */
  async boardRocket() {
    if (this.busy) return;
    if (typeof Wanted !== 'undefined' && Wanted.stars > 0) { UI.toast("NAZA won't launch with the cops on your tail. Lose them first.", '', 2600); Sfx.deny(); return; }
    this.busy = true;
    const OW = OpenWorld, W = OW.W, rk = W.nazaRocket;
    Player.enabled = false; Player.camLock = true; Player.holster(true); StandCtl.desummon(true); R.vmOn = false; HUD.interact(null);
    await UI.fade(true, 700);
    HUD.show(null); OWHud.hide(); Quests.hidden = true; Cine.on(true);
    const y0 = rk.G.position.y, P0 = rk.G.position.clone(), pad = V3(P0.x, y0, P0.z);
    const fl = this.rocketFlames(rk);
    const light = new THREE.PointLight('#ff9a3c', 0, 140, 1.4); light.position.set(pad.x, y0 + 2, pad.z); W.scene.add(light);
    const camP = V3(P0.x - 44, y0 + 1.5, P0.z - 50);
    let T = -4.6; const at = x => Game.until(() => T >= x);
    let rumble = null;
    W.updaters.push(dt => {
      if (Game.mode !== OW) return;
      T += dt;
      const lift = T > 0 ? 0.5 * 4.4 * T * T + 1.0 * T : 0;
      rk.G.position.y = y0 + lift;
      const ign = clamp((T + 1.5) / 0.6, 0, 1);
      fl(ign);
      light.intensity = ign * (5 + Math.random() * 3); light.position.y = y0 + lift - 3;
      if (ign > 0) {
        const n = (lift < 40 ? 34 : 8) * NzFx.q() * dt;
        for (let i = 0; i < n + (Math.random() < n % 1 ? 1 : 0); i++) {
          const a = rand(0, TAU), sp = rand(7, 15);
          NzFx.spawn({ p: V3(pad.x + Math.cos(a) * 3, y0 + rand(-3, 1), pad.z + Math.sin(a) * 3), v: V3(Math.cos(a) * sp, rand(0.5, 3), Math.sin(a) * sp), drag: 0.55, life: rand(3.5, 6), s0: 4, s1: rand(14, 22), c0: '#e9e3da', c1: '#9c958c', smoke: true, op: 0.75, fin: 0.25, spin: rand(-0.2, 0.2) });
        }
        if (lift > 2) for (let i = 0; i < 3; i++) NzFx.spawn({ p: V3(P0.x + rand(-1.5, 1.5), y0 + lift - rand(4, 14), P0.z + rand(-1.5, 1.5)), v: V3(rand(-1, 1), rand(-6, -2), rand(-1, 1)), life: rand(2, 3), s0: 3, s1: 9, c0: '#f1ece4', c1: '#b9b2a8', smoke: true, op: 0.6, fin: 0.2 });
      }
      NzFx.update(dt);
      const sh = ign * (T < 3 ? 0.07 : 0.035) * (1 - clamp(T / 10, 0, 1));
      R.camera.position.set(camP.x + rand(-sh, sh), camP.y + rand(-sh, sh), camP.z + rand(-sh, sh));
      R.camera.lookAt(P0.x, y0 + 24 + lift * 0.94, P0.z);
    });
    await UI.fade(false, 800);
    Cine.caption('NAZA launch pad 1  ·  Moon Sample mission');
    await at(-3); Cine.title('3'); NzSnd.beep(660);
    await at(-2); Cine.title('2'); NzSnd.beep(660);
    await at(-1.5); rumble = NzSnd.loop({ freq: 260, gain: 0.9, attack: 0.8 }); Sfx.noise({ type: 'lowpass', freq: 600, sweep: 120, gain: 0.9, dur: 1.2 });
    await at(-1); Cine.title('1'); NzSnd.beep(660);
    await at(0); Cine.title('LIFTOFF', 1600); NzSnd.beep(990); Sfx.tone({ freq: 48, to: 30, gain: 0.7, dur: 1.4 }); if (rumble) rumble.set(1.1, 420, 1);
    Cine.caption('');
    await at(6.6);
    await UI.fade(true, 900);
    if (rumble) rumble.stop(0.4);
    NzFx.clear();
    OW.exit();
    this.busy = false;
    this.space();
  },
  rocketFlames(rk) {
    const outer = new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); outer.toneMapped = false;
    const inner = new THREE.MeshBasicMaterial({ color: '#fff0c4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); inner.toneMapped = false;
    const list = [];
    for (const [x, r, hh] of [[0, 2.3, 20], [-3.75, 1.05, 15], [3.75, 1.05, 15]]) {
      const g1 = new THREE.ConeGeometry(r, hh, 22, 1, true); g1.rotateX(Math.PI); g1.translate(0, -hh / 2, 0);
      const g2 = new THREE.ConeGeometry(r * 0.55, hh * 0.5, 16, 1, true); g2.rotateX(Math.PI); g2.translate(0, -hh * 0.25, 0);
      const a = new THREE.Mesh(g1, outer), b = new THREE.Mesh(g2, inner); a.position.set(x, 0.7, 0); b.position.set(x, 0.7, 0); a.visible = b.visible = false; rk.G.add(a, b); list.push(a, b);
    }
    return k => { outer.opacity = 0.72 * k; inner.opacity = 0.9 * k; for (const m of list) { m.visible = k > 0.01; m.scale.set(1 + Math.random() * 0.1, (0.35 + 0.65 * k) * (1 + Math.random() * 0.18), 1 + Math.random() * 0.1); } };
  },

  /* ---------- space: the trip, the asteroid, the fall into Jupiter ---------- */
  enterMode(W, fov) {
    Game.setWorld(W, fov ? { fov: true } : { fovValue: 52 });
    this.W = W; Game.mode = this; Player.mode = this; Game.state = 'naza';
  },
  space() {
    this.phase = 'space'; this.T = 0;
    const W = newWorld({ bg: '#000000', kind: 'space' }), S = W.scene;
    this.enterMode(W, false);
    R.camera.near = 0.5; R.camera.far = 60000; R.camera.updateProjectionMatrix();
    S.add(new THREE.HemisphereLight('#9fb0c8', '#000000', 0.12));
    const sun = new THREE.DirectionalLight('#fff4e6', 2.6); sun.position.set(-0.65, 0.35, -0.6).multiplyScalar(100); S.add(sun);
    // stars
    { const n = 4200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), rr = mulberry32(5);
      for (let i = 0; i < n; i++) { const u = rr() * 2 - 1, a = rr() * TAU, k = Math.sqrt(1 - u * u), d = 30000; pos.set([Math.cos(a) * k * d, u * d, Math.sin(a) * k * d], i * 3); const w = 0.55 + rr() * 0.45, t = rr(); col.set([w * (t < 0.2 ? 1 : 0.85 + t * 0.15), w * 0.92, w * (t > 0.8 ? 1 : 0.85)], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false })); S.add(pts); this.stars = pts; }
    const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: NzTex.soft(), color: '#fff3dd', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sunS.material.toneMapped = false; sunS.position.set(-0.65, 0.35, -0.6).normalize().multiplyScalar(26000); sunS.scale.setScalar(2600); S.add(sunS);
    // earth behind, the moon ahead
    const earth = mesh(new THREE.SphereGeometry(700, 96, 64), MAT.std('#ffffff', 0.7, 0, { map: NzTex.earth() }), S, -700, -520, -1900);
    const clouds = mesh(new THREE.SphereGeometry(708, 96, 64), new THREE.MeshStandardMaterial({ map: NzTex.clouds(), transparent: true, depthWrite: false, roughness: 1 }), S, -700, -520, -1900);
    mesh(new THREE.SphereGeometry(735, 64, 48), nzRim('#5fa8ff', 2.6, 1.2), S, -700, -520, -1900);
    const moon = mesh(new THREE.SphereGeometry(190, 64, 48), MAT.std('#ffffff', 0.95, 0, { map: NzTex.moon() }), S, 380, 140, 3200);
    // jupiter (shown after the crash)
    const jup = mesh(new THREE.SphereGeometry(3000, 128, 96), MAT.std('#ffffff', 0.85, 0, { map: NzTex.jupiter() }), S, 0, -3000, 3900); jup.visible = false; jup.rotation.z = 0.05;
    const jupRim = mesh(new THREE.SphereGeometry(3070, 96, 64), nzRim('#ffc27a', 2.2, 0.9), S, 0, -3000, 3900); jupRim.visible = false;
    // the ship and the rock
    const craft = buildCraft(); S.add(craft.G);
    const ast = buildAsteroid(7); ast.scale.setScalar(5.5); ast.visible = false; S.add(ast);
    this.sp = { craft, ast, astV: V3(), earth, clouds, moon, jup, jupRim, pos: V3(), vel: V3(), spin: V3(), hit: false, jupT: -1, shake: 0, trail: 0, entry: 0, sun };
    HUD.show(null); Cine.on(true); Quests.hidden = true;
    this.spaceScript();
  },
  async spaceScript() {
    const S = this.sp, at = x => Game.until(() => this.T >= x || this.phase !== 'space');
    await UI.fade(false, 1000);
    Cine.caption('Trans-lunar coast  ·  Day 2', 3800);
    await at(5.4);
    // the asteroid
    const hitP = V3(6.4, 0, 55 * 8.5);
    S.ast.position.copy(hitP).add(V3(430, 34, 70)); S.astV.copy(hitP).sub(S.ast.position).divideScalar(3.1); S.ast.visible = true;
    await at(6.2); Cine.caption('Proximity alert'); Cine.alert(true);
    for (let i = 0; i < 5; i++) { NzSnd.beep(i % 2 ? 700 : 940); await wait(420); }
    await at(8.5);
    Cine.alert(false); Cine.caption('');
    await at(9.2); Cine.caption('Off course', 3200);
    await at(12.4);
    await UI.fade(true, 700);
    // forty-one days of drifting later
    S.earth.visible = S.clouds.visible = S.moon.visible = S.ast.visible = false; S.earth.parent.children.forEach(o => { if (o.material && o.material.uniforms && o !== S.jupRim) o.visible = false; });
    S.jup.visible = S.jupRim.visible = true; S.pos.set(0, 0, 0); S.vel.set(0, -40, 150); S.spin.multiplyScalar(0.35);
    Cine.title('41 DAYS LATER');
    await wait(1700);
    S.jupT = this.T;
    Cine.title(''); await UI.fade(false, 900);
    Cine.caption('Jupiter', 3000);
    await Game.until(() => S.entry >= 1 || this.phase !== 'space');
    Cine.flash(1, '#ffd2a0', 250); Sfx.boom(); NzSnd.stopAll(0.3);
    await wait(450);
    await UI.fade(true, 200); Cine.flash(0, '#fff', 0);
    this.jupiter();
  },
  spaceUpdate(dt) {
    const S = this.sp, T = this.T, c = S.craft, cam = R.camera;
    S.earth.rotation.y += dt * 0.012; S.clouds.rotation.y += dt * 0.016; S.jup.rotation.y += dt * 0.01;
    if (S.jupT < 0 && !S.hit) { S.pos.set(0, 0, 55 * T); c.G.rotation.set(0, 0, Math.sin(T * 0.4) * 0.04); }
    else {
      if (S.jupT >= 0) {
        const jc = S.jup.position, toJ = jc.clone().sub(S.pos), dist = toJ.length() - 3000; toJ.normalize();
        const sp = 120 + 60 * (T - S.jupT) + 20 * Math.pow(T - S.jupT, 2);
        S.vel.lerp(toJ.multiplyScalar(sp), 1 - Math.exp(-0.8 * dt));
        S.entry = clamp(1 - (dist - 40) / 1000, 0, 1);
      }
      S.pos.addScaledVector(S.vel, dt);
      c.G.rotation.x += S.spin.x * dt; c.G.rotation.y += S.spin.y * dt; c.G.rotation.z += S.spin.z * dt;
    }
    c.G.position.copy(S.pos);
    c.glow.material.opacity = S.hit ? (Math.random() < 0.3 ? 0.5 : 0.05) : 0.75 + Math.random() * 0.2;
    if (S.ast.visible) { S.ast.position.addScaledVector(S.astV, dt); S.ast.rotation.x += dt * 0.7; S.ast.rotation.y += dt * 0.45; }
    if (!S.hit && T >= 8.5) this.spaceImpact();
    // fire and smoke trailing from the wreck
    if (S.hit) {
      S.trail += (S.entry > 0 ? 60 : 22) * NzFx.q() * dt;
      while (S.trail >= 1) {
        S.trail--;
        const p = S.pos.clone().add(V3(rand(-1.5, 1.5), rand(-1.5, 1.5), rand(-1.5, 1.5)));
        if (Math.random() < 0.5 || S.entry > 0) NzFx.spawn({ p, v: S.vel.clone().multiplyScalar(-0.04).add(V3(rand(-1, 1), rand(-1, 1), rand(-1, 1))), life: rand(0.4, 0.9), s0: 1.6 + S.entry * 4, s1: 0.3, c0: S.entry > 0 ? '#fff1c2' : '#ffc06a', c1: '#ff3a10', add: true });
        else NzFx.spawn({ p, v: V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), life: rand(2, 3.5), s0: 1.2, s1: 6, c0: '#5a5550', c1: '#1c1a18', smoke: true, op: 0.55 });
      }
    }
    // camera shots
    const cp = S.pos;
    if (S.jupT >= 0) {
      const k = T - S.jupT, back = S.vel.clone().normalize();
      cam.position.copy(cp).addScaledVector(back, -lerp(48, 26, clamp(k / 5, 0, 1))).add(V3(lerp(26, 9, clamp(k / 5, 0, 1)), 10, 0));
      cam.lookAt(cp.clone().addScaledVector(back, 20));
      if (S.entry > 0 && !S.entrySnd) { S.entrySnd = NzSnd.loop({ freq: 500, gain: 0.5, attack: 1.2 }); }
      if (S.entrySnd) S.entrySnd.set(0.3 + S.entry * 1.0, 300 + S.entry * 900, 0.2);
      S.shake = Math.max(S.shake, S.entry * 0.5);
      Cine.flash(S.entry * 0.45, '#ff8a3c', 80);
    } else if (T < 2.7) { cam.position.set(cp.x + 6.5, cp.y + 2.4, cp.z + 20); cam.lookAt(cp.x - 1, cp.y - 0.6, cp.z - 4); }
    else if (T < 5.4) { cam.position.set(cp.x - 5, cp.y + 5.2, cp.z - 17); cam.lookAt(cp.x + 2.5, cp.y + 2, cp.z + 40); }
    else if (T < 8.5) { cam.position.set(cp.x - 15, cp.y + 3, cp.z + 3); cam.lookAt(cp.x + 12, cp.y + 2, cp.z + 9); }
    else { const k = T - 8.5; cam.position.set(cp.x - 22 - k * 5, cp.y + 8 + k, cp.z - 16 - k * 3); cam.lookAt(cp); }
    if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 0.8); const s = S.shake * 0.6; cam.position.add(V3(rand(-s, s), rand(-s, s), rand(-s, s))); }
    if (S.jupRim.visible) S.jupRim.position.copy(S.jup.position);
  },
  spaceImpact() {
    const S = this.sp, c = S.craft; S.hit = true;
    const hp = c.panels[1].getWorldPosition(V3());
    Cine.flash(1, '#ffffff', 60); setTimeout(() => Cine.flash(0, '#ffffff', 700), 90);
    Sfx.boom(); Sfx.noise({ type: 'lowpass', freq: 1400, sweep: 90, gain: 1, dur: 1.2 }); S.shake = 1.4;
    for (let i = 0; i < 30; i++) NzFx.spawn({ p: hp.clone(), v: V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(6, 30)), life: rand(0.5, 1.4), s0: rand(1.5, 5), s1: rand(4, 10), c0: '#fff0c0', c1: '#ff4a10', add: true });
    for (let i = 0; i < 14; i++) { const m = buildAsteroid(20 + i); m.scale.setScalar(rand(0.25, 0.8)); m.position.copy(hp); R.scene.add(m); const v = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(8, 26)); const sp = V3(rand(-3, 3), rand(-3, 3), rand(-3, 3)); this.W.updaters.push(dt => { m.position.addScaledVector(v, dt); m.rotation.x += sp.x * dt; m.rotation.y += sp.y * dt; }); }
    // the right wing tears off and tumbles away
    const pn = c.panels[1]; const wp = pn.getWorldPosition(V3()); R.scene.attach(pn); const pv = V3(16, 6, 30), ps = V3(2.5, 4, 1.5);
    this.W.updaters.push(dt => { pn.position.addScaledVector(pv, dt); pn.rotation.x += ps.x * dt; pn.rotation.y += ps.y * dt; pn.rotation.z += ps.z * dt; });
    S.vel.set(-24, 7, 34); S.spin.set(0.5, 1.4, 2.2); S.astV.multiplyScalar(0.7).add(V3(0, -6, 10));
  },

  /* ---------- Jupiter ---------- */
  jupiter() {
    this.phase = 'jupiter'; this.T = 0;
    NzFx.clear();
    const W = newWorld({ bg: '#7a3f1c', fog: ['#8a4a22', 26, 320], kind: 'jupiter' }), S = W.scene;
    this.enterMode(W, true);
    R.camera.near = 0.05; R.camera.far = 3000; R.camera.updateProjectionMatrix();
    W.bounds = { minX: -21, maxX: 21, minZ: -57, maxZ: 20 };
    const J = this.J = { fires: [], lights: [], keis: [], drips: [], pools: [], anims: [], flash: 0, lightT: 6 };
    this.buildJupiter(W, J);
    // you, in a suit, with only your fists
    Suit.forced = true; this.noStand = true;
    Player.maxHp = 100; Player.reset(V3(0.6, 0, 7.5), 0.05); Player.loadout({ noGun: true }); Player.selectSlot(2, true);
    if (Player.fvm) Player.fvm.root.visible = false; R.vmOn = false;
    Player.enabled = false; Player.camLock = true; this.ctl = false; Game.fps = true;
    R.camera.position.set(0.6, 0.35, 7.5); R.camera.rotation.set(0.15, 0.05, 0.55);
    HUD.show(null); Cine.on(false); Cine.visor(true); Quests.hidden = false;
    Quests.setStory(this.storyDef('Go forward and meet the stranger', { log: ['Launch from NAZA pad 1', 'Get hit by an asteroid', 'Crash on Jupiter'] }));
    J.wind = NzSnd.loop({ freq: 380, gain: 0.16, attack: 2 }); J.crackle = NzSnd.loop({ type: 'bandpass', freq: 2400, q: 0.8, gain: 0.07, attack: 1.5 });
    this.wake();
  },
  async wake() {
    UI.eyesSet(0);
    await UI.fade(false, 400);
    await wait(900);
    NzSnd.heart(0, 0.8); NzSnd.heart(1.1, 0.7);
    await UI.eyes(0.45, 1300);
    await UI.eyes(0.1, 700);
    // getting up off the ground
    let k = 0; const from = { y: 0.35, x: 0.15, z: 0.55 };
    this.cam = dt => { k = Math.min(1, k + dt / 2.2); const e = smooth(k); R.camera.position.set(0.6, lerp(from.y, Player.eye, e), 7.5); R.camera.rotation.set(lerp(from.x, 0, e), 0.05, lerp(from.z, 0, e)); };
    await UI.eyes(1, 2200);
    await Game.until(() => k >= 1);
    this.cam = null; Player.pitch = 0; Player.yaw = 0.05;
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: false, objective: false });
    UI.toast('Your Stand and guns are gone. Only your fists made it.', '', 3600);
    await this.giveControl();
  },
  async giveControl() {
    Player.camLock = false; this.ctl = true; HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: false, objective: false }); Quests.hidden = false;
    if (Player.slot === 2 && Player.fvm) { Player.fvm.root.visible = true; R.vmOn = true; }
    if (document.pointerLockElement) { Player.enabled = true; return; }
    Player.enabled = false; await Game.requestControl();
  },
  takeControl() { this.ctl = false; Player.enabled = false; Player.camLock = true; HUD.interact(null); },

  buildJupiter(W, J) {
    const S = W.scene, rr = mulberry32(2026);
    const rockM = MAT.std('#ffffff', 0.95, 0, { map: NzTex.rock(), bumpMap: NzTex.rock(), bumpScale: 0.5 });
    const rockD = MAT.std('#7a5640', 0.95, 0, { map: NzTex.rock() });
    // light: a dim orange sun through thick cloud, glow from below
    S.add(J.hemi = new THREE.HemisphereLight('#ffb27a', '#3a1a0c', 0.85));
    const sun = J.sun = new THREE.DirectionalLight('#ffd2a6', 1.15); sun.position.set(30, 60, 20); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 200; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    S.add(sun, sun.target); J.sunOff = V3(30, 60, 20);
    // sky and a couple of Jupiter's moons hanging in it
    const sky = J.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 32), new THREE.MeshBasicMaterial({ map: NzTex.sky(), side: THREE.BackSide, fog: false })); S.add(sky);
    const io = mesh(new THREE.SphereGeometry(48, 32, 24), new THREE.MeshBasicMaterial({ color: '#e8d27a', fog: false, map: NzTex.moon() }), sky, -380, 420, -1100);
    const eu = mesh(new THREE.SphereGeometry(26, 32, 24), new THREE.MeshBasicMaterial({ color: '#d8e2ea', fog: false, map: NzTex.moon() }), sky, 260, 330, -1200);
    // the ground
    const gt = NzTex.rock().clone(); gt.needsUpdate = true; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(30, 60); Tex._c.nzRockG = gt;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 600), MAT.std('#ffffff', 0.96, 0, { map: gt, bumpMap: gt, bumpScale: 0.35 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -190); ground.receiveShadow = true; S.add(ground);
    // rocks
    const rock = (x, z, s, o = {}) => {
      const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V3(), a = rr() * 6, b = rr() * 6;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.22 * Math.sin(v.x * 3.1 + a) * Math.sin(v.z * 2.7 + b) + 0.1 * Math.sin(v.y * 6 + a); p.setXYZ(i, v.x * n, v.y * n, v.z * n); }
      g.computeVertexNormals();
      const sx = s * (o.sx || rand(0.8, 1.5)), sy = s * (o.sy || rand(0.45, 1)), sz = s * (o.sz || rand(0.8, 1.4));
      const m = new THREE.Mesh(g, o.mat || (rr() < 0.5 ? rockM : rockD)); m.scale.set(sx, sy, sz); m.position.set(x, sy * (o.sink != null ? o.sink : 0.45), z); m.rotation.y = rr() * TAU; m.castShadow = m.receiveShadow = true; S.add(m);
      if (o.col) W.boxes.push(new THREE.Box3(V3(x - sx * 0.72, 0, z - sz * 0.72), V3(x + sx * 0.72, m.position.y + sy * 0.8, z + sz * 0.72)));
      return m;
    };
    // the crater rim around the crash site
    for (let z = 20; z > -60; z -= 6) { rock(-25 - rand(0, 3), z, rand(3.5, 7), { sy: rand(0.8, 1.6) }); rock(25 + rand(0, 3), z, rand(3.5, 7), { sy: rand(0.8, 1.6) }); }
    for (let x = -24; x <= 24; x += 5) rock(x, 25 + rand(0, 3), rand(3, 6), { sy: rand(0.7, 1.4) });
    for (let i = 0; i < 26; i++) { const x = rand(-19, 19), z = rand(-55, 16); if (Math.abs(x) < 3 && z > -50) continue; if (Math.hypot(x - 2, z + 4) < 9 || Math.hypot(x + 8, z + 47) < 7 || Math.hypot(x - 0.6, z - 7.5) < 4) continue; rock(x, z, rand(0.3, 1.1), { col: true }); }
    // the canyon: rock walls on both sides of the run, with an alcove for the escape shuttle
    const wall = (x0, x1, z0, z1, hh) => {
      const w = x1 - x0, d = z0 - z1, g = new THREE.BoxGeometry(w, hh, d, 3, 6, Math.max(2, Math.round(d / 2))), p = g.attributes.position, inner = x0 > 0 ? -w / 2 : w / 2;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wz = (z0 + z1) / 2 + z, n = Math.sin(wz * 0.7 + y * 0.9) * 0.3 + Math.sin(wz * 0.23 - y * 0.4) * 0.5 + Math.sin(wz * 1.9 + y * 2.3) * 0.12;
        const out = Math.abs(x - inner) < 0.01 ? (x0 > 0 ? 1 : -1) * Math.max(0, n) * 0.8 : 0;
        p.setXYZ(i, x + out, y + (y > 0 ? n * 1.4 : 0), z);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, rockM); m.position.set((x0 + x1) / 2, hh / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; S.add(m);
      W.boxes.push(new THREE.Box3(V3(x0, 0, z1), V3(x1, hh, z0)));
    };
    const runs = [[-60, -323], [-337, -376]];
    for (const [a, b] of runs) for (let z = a; z > b; z -= 12) { const z1 = Math.max(b, z - 12); wall(-10, -5.6, z, z1, rand(9, 16)); }
    for (let z = -60; z > -376; z -= 12) { const z1 = Math.max(-376, z - 12); wall(5.6, 10, z, z1, rand(9, 16)); }
    wall(-13, -11.6, -323, -337, 11); wall(-13, -5.6, -321.6, -323, 10); wall(-13, -5.6, -337, -338.4, 10);
    wall(-10, 10, -374, -378, 18);
    // the canyon mouth: a ridge across the back of the crater
    for (const [x0, x1] of [[-22, -5.6], [5.6, 22]]) { wall(x0, x1, -58, -62, rand(7, 10)); }
    // glowing cracks along the canyon floor
    const lavaM = new THREE.MeshBasicMaterial({ color: '#ff6a1a' }); lavaM.toneMapped = false;
    for (let z = -70; z > -370; z -= rand(5, 11)) for (const s of [-1, 1]) { if (rr() < 0.35) continue; const L = rand(1.5, 4), cr = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.05, 0.12), L), lavaM); cr.rotation.x = -Math.PI / 2; cr.rotation.z = rand(-0.5, 0.5); cr.position.set(s * rand(4.6, 5.3), 0.012, z); S.add(cr); }
    // falling ash
    { const n = Math.round(700 * NzFx.q()), pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([rand(-30, 30), rand(0, 22), rand(-30, 30)], i * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      J.ash = new THREE.Points(g, new THREE.PointsMaterial({ color: '#d9b896', size: 0.07, transparent: true, opacity: 0.75, depthWrite: false })); J.ash.frustumCulled = false; S.add(J.ash); }

    /* our ship, broken and burning right in front of where you wake */
    const burnt = MAT.std('#3b3532', 0.8, 0.3), dark = MAT.std('#151516', 0.9, 0.1);
    const white = new THREE.MeshStandardMaterial({ map: NzTex.scorch(), color: '#d6d1c9', roughness: 0.72, metalness: 0.1 });
    const silver = new THREE.MeshStandardMaterial({ map: NzTex.scorch(), color: '#a4a9ae', roughness: 0.45, metalness: 0.65 });
    const capG = grp(S, 0.4, 1.35, -1.8); capG.rotation.set(0.35, 0.7, 1.15);
    mesh(nzZ(new THREE.CylinderGeometry(0.75, 1.95, 2.6, 36)), white, capG, 0, 0, 1.3); mesh(nzZ(new THREE.CylinderGeometry(1.99, 1.99, 0.25, 36)), burnt, capG, 0, 0, 0.05);
    mesh(nzZ(new THREE.CylinderGeometry(0.42, 0.75, 0.5, 20)), burnt, capG, 0, 0, 2.85);
    const lg1 = mesh(new THREE.CircleGeometry(0.5, 30), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.7, color: '#bbb' }), capG, 1.31, 0.3, 1.2); lg1.lookAt(capG.localToWorld(V3(6, 0.6, 1.6)));
    W.boxes.push(new THREE.Box3(V3(-1.7, 0, -3.8), V3(2.6, 2.6, 0.2)));
    const smG = grp(S, 6.2, 1.95, -7.8); smG.rotation.set(0, 0.9, 0); mesh(new THREE.CylinderGeometry(1.95, 1.95, 4.6, 36, 1, true), silver, smG).rotation.z = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(1.96, 1.96, 1.4, 36, 1, true), MAT.std('#7a5a22', 0.4, 0.9, { side: THREE.DoubleSide }), smG, -1.3, 0, 0).rotation.z = Math.PI / 2;
    mesh(new THREE.CircleGeometry(1.9, 36), dark, smG, 2.28, 0, 0).rotation.y = Math.PI / 2;
    W.boxes.push(new THREE.Box3(V3(3.6, 0, -10.6), V3(8.8, 3.9, -5)));
    const bellG = grp(S, 9.6, 0.95, -2.6); bellG.rotation.set(0.3, 0.4, 1.4); mesh(new THREE.CylinderGeometry(0.55, 1.25, 1.8, 24, 1, true), MAT.std('#4a4c50', 0.5, 0.8, { side: THREE.DoubleSide }), bellG);
    W.boxes.push(new THREE.Box3(V3(8.5, 0, -3.8), V3(10.8, 1.7, -1.4)));
    const pm = new THREE.MeshStandardMaterial({ map: NzTex.panel(), roughness: 0.4, metalness: 0.5, color: '#999' });
    const pan = mesh(new THREE.BoxGeometry(7.2, 0.05, 2.2), pm, S, -5.5, 1.3, -7); pan.rotation.set(0.2, 0.5, 0.35);
    const pan2 = mesh(new THREE.BoxGeometry(3.4, 0.05, 2.2), pm, S, 12, 0.6, -10); pan2.rotation.set(0.1, -0.7, -0.2);
    for (let i = 0; i < 26; i++) { const a = rand(0, TAU), d = rand(3, 13), b = mesh(new THREE.BoxGeometry(rand(0.1, 0.6), rand(0.04, 0.3), rand(0.1, 0.8)), pick([burnt, silver, white, dark]), S, 2.5 + Math.cos(a) * d, 0.08, -4 + Math.sin(a) * d * 0.8); b.rotation.set(rand(-0.4, 0.4), rand(0, TAU), rand(-0.4, 0.4)); b.castShadow = true; }
    nzPool(S, 2.5, -4.5, '#0c0805', 13, 0, { rough: 0.95, metal: 0 });
    for (const [x, y, z, r, rate, sm] of [[0.6, 1.9, -1.6, 0.9, 30, 3], [-0.6, 0.4, 0.2, 0.6, 18, 1.5], [5.2, 3.3, -7.8, 1.1, 30, 4], [7.6, 1.6, -9.6, 0.7, 18, 1.5], [-2.2, 0.1, -5.4, 0.7, 16, 1], [3.6, 0.1, 0.9, 0.5, 12, 0.8], [9.4, 0.5, -1.6, 0.5, 12, 1], [-5.8, 0.6, -6.4, 0.4, 10, 0.6]]) J.fires.push({ p: V3(x, y, z), r, rate, smoke: sm });
    for (const p of [V3(0.6, 3, -1), V3(5.5, 4.4, -6.6), V3(-2, 1.4, -4.2)]) { const l = point(W, '#ff7a26', 2.2, p, 22, 1.6); J.lights.push({ l, base: 2.2, ph: rand(0, 10) }); }

    /* the stranger's ship */
    const shipG = grp(S, -9.4, 1.25, -48.6); shipG.rotation.set(0, 0, -0.2);
    const hullM = MAT.std('#e4e2dc', 0.55, 0.12), noseM = MAT.std('#1b1c1f', 0.6, 0.2);
    mesh(roundedBox(9, 2.3, 2.6, 0.8), hullM, shipG); mesh(new THREE.ConeGeometry(1.25, 2.4, 24), noseM, shipG, 5.6, -0.1, 0).rotation.z = -Math.PI / 2;
    mesh(new THREE.BoxGeometry(2.2, 2.2, 0.15), hullM, shipG, -3.6, 1.8, 0).rotation.z = 0.45;
    const lg2 = mesh(new THREE.CircleGeometry(0.85, 32), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.6 }), shipG, -1.2, 0.2, 1.31);
    const nm2 = mesh(new THREE.PlaneGeometry(2.6, 0.66), new THREE.MeshStandardMaterial({ map: NazaTex.name('NAZA-7'), roughness: 0.6 }), shipG, 1.9, 0.35, 1.31);
    for (let i = 0; i < 4; i++) mesh(new THREE.CircleGeometry(0.17, 16), MAT.std('#16222e', 0.06, 0.7), shipG, 3.4 + i * 0.5, 0.75, 1.3);
    const wing = mesh(new THREE.BoxGeometry(4.6, 0.14, 2.8), hullM, S, -12.5, 0.45, -42.5); wing.rotation.set(0.2, 0.6, 0.25); wing.castShadow = true;
    shipG.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    W.boxes.push(new THREE.Box3(V3(-14.6, 0, -49.9), V3(-3.8, 2.6, -47.3)));
    nzPool(S, -9.4, -48.6, '#0c0805', 9, 0, { rough: 0.95, metal: 0 });
    J.fires.push({ p: V3(-13.6, 2.4, -48.6), r: 0.5, rate: 14, smoke: 1.4 }, { p: V3(-4.6, 0.2, -49.6), r: 0.35, rate: 8, smoke: 0.6 });
    { const l = point(W, '#ff7a26', 1.4, V3(-12, 3, -46.5), 16, 1.6); J.lights.push({ l, base: 1.4, ph: 3 }); }

    /* Mateo Algo, sitting against it, hand on the wound */
    const A = this.algo = makeAlgo(); S.add(A.root);
    A.root.position.set(-6.2, 0.14 - A.legLen, -46.45); A.root.rotation.y = 0.22;
    A.gun = caseGun(); A.j.handL.add(A.gun); A.gun.position.set(0, -0.08, 0.03); A.gun.rotation.set(-Math.PI / 2, 0, 0);
    // the wound: a wet stain soaked into the suit over his belly, and a glove red from holding it
    if (A.belly) {
      const bel = A.belly, st = mesh(bel.geometry, new THREE.MeshStandardMaterial({ map: NzTex.wound(), transparent: true, roughness: 0.2, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), bel.parent);
      st.position.copy(bel.position); st.scale.copy(bel.scale).multiplyScalar(1.012); st.castShadow = false;
    }
    A.j.handR.traverse(o => { if (o.isMesh) o.material = MAT.std('#7c1712', 0.28, 0.05); });
    const hlm = makeSpaceHelmet(); hlm.position.set(-4.95, 0.2, -45.9); hlm.rotation.set(0.25, -0.8, 1.2); S.add(hlm);
    J.algoPool = nzPool(S, -6.0, -45.9, '#5a0406', 1.3, 1);
    A.pose = NZ_POSE.algoSit; A.offerK = 0; A.limpK = 0;
    W.boxes.push(new THREE.Box3(V3(-6.9, 0, -47.3), V3(-5.5, 0.9, -45.4)));

    /* the escape shuttle in its alcove */
    const pod = this.pod = buildPod(); pod.G.position.set(-9.2, 0, -330); S.add(pod.G);
    pod.hatch = V3(-7.6, 0, -330);
    W.boxes.push(new THREE.Box3(V3(-10.7, 0, -331.6), V3(-7.75, 4.6, -328.4)));
    { const l = point(W, '#ffd9a0', 0.8, V3(-8.2, 1.6, -330), 4, 2); }

    /* the Keis, waiting in the smoke */
    // a whole swarm of them: rows of five across the canyon, staggered
    const nK = Gfx.s.gfx === 'low' ? 10 : 16, sr = mulberry32(77);
    for (let i = 0; i < nK; i++) {
      const K = makeKeis(i + 1); K.root.visible = false; K.hp = 2;
      const row = Math.floor(i / 5), col = i % 5;
      K.slot = i === 0 ? [0, 0] : [clamp((col - 2) * 1.85 + (row % 2 ? 0.9 : 0) + (sr() - 0.5) * 0.6, -4.2, 4.2), row * 2.3 + (sr() - 0.5) * 0.8 + (col % 2) * 0.5];
      S.add(K.root); J.keis.push(K);
    }

    /* CaseOh hides behind the shuttle; your third-person body for the cutscenes */
    const C = this.caseoh = makeCaseOh(); C.root.visible = false; S.add(C.root);
    const av = this.avatar = makeAstronaut(); av.root.visible = false; S.add(av.root);
    av.gun = caseGun(); av.j.handR.add(av.gun); av.gun.position.set(0, -0.08, 0.03); av.gun.rotation.set(-Math.PI / 2, 0, 0);

    /* the red warning strips for the lunges (one per lane, so patterns can mark several at once) */
    this.markers = [0, 1, 2].map(() => {
      const mk = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1), new THREE.MeshBasicMaterial({ map: NzTex.marker(), transparent: true, depthWrite: false, opacity: 0 }));
      mk.material.toneMapped = false; mk.rotation.x = -Math.PI / 2; mk.position.y = 0.03; mk.visible = false; S.add(mk); return mk;
    });
    this.marker = this.markers[0];
  },
  hideMarkers() { for (const m of this.markers || []) m.visible = false; },

  /* ---------- every frame ---------- */
  update(dt) {
    if (Game.mode !== this) return;
    this.T += dt;
    if (this.phase === 'space') this.spaceUpdate(dt);
    else if (this.phase === 'jupiter') this.jupUpdate(dt);
    NzFx.update(dt); FX.update(dt); FX.tickLight(dt);
  },
  jupUpdate(dt) {
    const J = this.J, W = this.W, t = this.T;
    if (this.ctl && !this.dying) Player.update(dt);
    else if (this.cam) this.cam(dt);
    if (J.shake > 0) { J.shake = Math.max(0, J.shake - dt * 2); const s = J.shake * 0.08; R.camera.position.add(V3(rand(-s, s), rand(-s, s), rand(-s, s))); }
    for (const f of J.fires) NzFx.burn(f, dt);
    for (const L of J.lights) L.l.intensity = L.base * (0.75 + 0.25 * Math.sin(t * 13 + L.ph) * Math.sin(t * 7.3 + L.ph * 2) + Math.random() * 0.15);
    for (let i = J.anims.length - 1; i >= 0; i--) if (J.anims[i](dt, t)) J.anims.splice(i, 1);
    this.algoUpdate(dt, t);
    for (const K of J.keis) if (K.root.visible) { K.update(dt, t); this.keisUpdate(K, dt, t); }
    if (this.chase && this.chase.on) this.chaseUpdate(dt, t);
    this.interact(dt);
    // the sun's shadow box and the sky follow you
    const cp = R.camera.position;
    J.sun.position.set(cp.x + J.sunOff.x, J.sunOff.y, cp.z + J.sunOff.z); J.sun.target.position.set(cp.x, 0, cp.z); J.sun.target.updateMatrixWorld();
    J.sky.position.copy(cp);
    // ash drifts down around the camera
    if (J.ash) { const p = J.ash.geometry.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) { a[i] += (0.6 + Math.sin(t + i) * 0.3) * dt; a[i + 1] -= 0.55 * dt; if (a[i + 1] < 0) a[i + 1] += 22; } p.needsUpdate = true; J.ash.position.set(Math.floor(cp.x / 60) * 60, 0, Math.floor(cp.z / 60) * 60); if (Math.abs(cp.x - J.ash.position.x) > 30) J.ash.position.x += 60 * Math.sign(cp.x - J.ash.position.x); if (Math.abs(cp.z - J.ash.position.z) > 30) J.ash.position.z += 60 * Math.sign(cp.z - J.ash.position.z); }
    // lightning in the cloud deck
    if ((J.lightT -= dt) <= 0) { J.lightT = rand(5, 13); J.flash = 1; const d = rand(0.6, 2.4); Sfx.noise({ type: 'lowpass', freq: 220, sweep: 60, gain: 0.55, dur: 1.4, delay: d }); Sfx.noise({ type: 'lowpass', freq: 500, sweep: 90, gain: 0.3, dur: 0.5, delay: d }); }
    if (J.flash > 0) { J.flash = Math.max(0, J.flash - dt * 3.2); }
    J.hemi.intensity = 0.85 + J.flash * (Math.random() < 0.5 ? 1.8 : 0.6);
    // blood keeps spreading
    if (J.algoPool && J.algoPool.userData.grow) { const s = J.algoPool.scale.x; if (s < J.algoPool.userData.r) J.algoPool.scale.setScalar(Math.min(J.algoPool.userData.r, s + dt * 0.05)); }
    for (const p of J.pools) if (p.scale.x < p.userData.r) p.scale.setScalar(Math.min(p.userData.r, p.scale.x + dt * p.userData.grow));
    // the suit readout
    if ((J.o2T = (J.o2T || 0) - dt) <= 0) { J.o2T = 1; J.o2 = Math.max(9, (J.o2 || 64) - 0.07); Cine.o2.innerHTML = ''; Cine.o2.append(`O2 ${J.o2.toFixed(0)}%   ·   SUIT 41%   ·   `, h('b', {}, 'EXT 1,200 C'), `   ·   ${this.chase && this.chase.on ? 'HR 178' : 'HR 112'}`); }
    if (this.ctl) HUD.update();
  },

  /* ---------- Algo ---------- */
  algoUpdate(dt, t) {
    const A = this.algo; if (!A) return;
    A.resetPose();
    A.blend(NZ_POSE.algoSit, Object.assign({}, NZ_POSE.algoSit, NZ_POSE.algoOffer), A.offerK);
    if (A.limpK > 0) {
      const cur = {}; for (const k in A.j) cur[k] = [A.j[k].rotation.x, A.j[k].rotation.y, A.j[k].rotation.z];
      A.blend(cur, Object.assign({}, cur, NZ_POSE.algoLimp), smooth(A.limpK));
    }
    if (A.limpK < 1) { A.breathe(t * 2.4, 2.8 * (1 - A.limpK)); A.j.chest.rotation.x += Math.sin(t * 3.8) * 0.015 * (1 - A.limpK); }
    if (A.eyes) A.eyes.set(A.limpK > 0 ? clamp(A.limpK * 1.6, 0, 1) : 0.05 + 0.05 * Math.sin(t * 0.7) + (((t * 0.31) % 1) > 0.95 ? 0.8 : 0));
    if (A.setMouth) A.setMouth(A.talkT > 0 ? Math.abs(Math.sin(t * 9)) * 0.7 : 0.12);
    A.talkT = Math.max(0, (A.talkT || 0) - dt);
    // he's still bleeding
    if (A.limpK < 1 && (A.dripT = (A.dripT || 0) - dt) <= 0) { A.dripT = rand(0.35, 0.8); const p = A.j.handR.getWorldPosition(V3()); NzFx.spawn({ p, v: V3(rand(-0.1, 0.1), -0.2, rand(-0.1, 0.1)), life: 1, s0: 0.035, s1: 0.03, c0: '#7a0a0c', grav: 9.8, floor: 0.03, fin: 0.01 }); }
  },
  async talkAlgo() {
    if (this.algoTalked) return; this.algoTalked = true;
    this.takeControl();
    const A = this.algo, J = this.J, head = A.head3.G.getWorldPosition(V3()).add(V3(0, 0.05, 0));
    await this.lookAt(head, 0.7);
    A.talkT = 2.4;
    await this.say('Mateo Algo', "I don't have long left...", { pitch: 140, cps: 20, auto: 1200 });
    J.anims.push(dt => { A.offerK = Math.min(1, A.offerK + dt * 1.6); return A.offerK >= 1; });
    A.talkT = 1.6;
    await this.say('Mateo Algo', 'Take this to Case.', { pitch: 140, cps: 20, auto: 1300 });
    UI.dlg.hide();
    // the gun comes to you
    const g = A.gun, from = g.getWorldPosition(V3()); R.scene.attach(g); let k = 0;
    J.anims.push(dt => { k = Math.min(1, k + dt * 2.4); const to = R.camera.position.clone().add(V3(0, -0.35, 0).add(Player.forward().multiplyScalar(0.4))); g.position.lerpVectors(from, to, smooth(k)); if (k >= 1) { g.visible = false; return true; } });
    await wait(450);
    Sfx.tone({ freq: 660, to: 990, type: 'triangle', gain: 0.08, dur: 0.18 }); Sfx.noise({ type: 'bandpass', freq: 1800, q: 2, gain: 0.25, dur: 0.12 });
    UI.toast("Got CaseOh's gun", 'gold', 2600);
    this.items = ["CaseOh's gun"]; Quests.storyStep('Take the gun to Case', { items: this.items });
    await wait(700);
    // his eyes close, his arms go limp
    Sfx.noise({ type: 'lowpass', freq: 420, sweep: 160, gain: 0.25, dur: 1.4, attack: 0.2 });
    J.anims.push(dt => { A.limpK = Math.min(1, A.limpK + dt * 0.75); A.offerK = Math.max(0, A.offerK - dt * 1.2); return A.limpK >= 1; });
    await wait(2300);
    J.algoPool.userData.grow = 0;
    // and then, from the smoke behind you
    this.revealKeis();
    await wait(600);
    await this.lookAt(V3(0, 1.3, -20), 0.9);
    NzSnd.keis(0); NzSnd.keis(1.15);
    for (const K of J.keis) K.talking = true;
    await this.say('THE KEIS', 'KEIS KEIS KEIS, O ALGO O ALGO', { pitch: 95, cps: 15, auto: 1300 });
    UI.dlg.hide();
    this.startChase();
  },
  /* turn the first-person camera to look at a point */
  lookAt(p, sec = 0.6) {
    const e = R.camera.position.clone(), q0 = R.camera.quaternion.clone(), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(e, p, V3(0, 1, 0)));
    let k = 0; this.cam = dt => { k = Math.min(1, k + dt / sec); R.camera.position.copy(e); R.camera.quaternion.copy(q0).slerp(q1, smooth(k)); };
    return Game.until(() => k >= 1);
  },

  /* ---------- the Keis ---------- */
  revealKeis() {
    const J = this.J;
    J.keis.forEach((K, i) => { K.root.visible = true; K.alive = true; K.mode = 'approach'; K.root.position.set(K.slot[0] * 1.3 + rand(-0.6, 0.6), -2.2, -16 + K.slot[1]); K.root.rotation.y = Math.PI; K.rise = 0; });
    Sfx.noise({ type: 'bandpass', freq: 900, sweep: 300, q: 1.5, gain: 0.25, dur: 1.4, attack: 0.3 });
  },
  keisUpdate(K, dt, t) {
    if (!K.alive) { this.keisDead(K, dt); return; }
    const P = Player.pos, r = K.root, b = K.body, C = this.chase;
    if (K.mode === 'lunge') return;   // chaseUpdate drives it
    // sway and hop on the tip, like a waddle
    const sway = Math.sin(t * 2.3 + K.ph), hop = Math.abs(Math.sin(t * 4.4 + K.ph));
    let tx = r.position.x;
    if (K.mode === 'approach') { tx = K.slot[0] * 1.3 + sway * 0.6 + (P.x - 2) * 0.4; r.position.z = Math.max(P.z + 7 + K.slot[1], r.position.z - 2.8 * dt); }
    else if (K.mode === 'chase') { tx = clamp(K.slot[0] + sway * 0.7 + P.x * 0.12, -4.3, 4.3); r.position.z = damp(r.position.z, C.packZ + K.slot[1], 8, dt); }
    else if (K.mode === 'hold') { tx = clamp(K.slot[0] * 1.2 + sway * 0.4, -4.3, 4.3); r.position.z = damp(r.position.z, K.holdZ + K.slot[1] * 0.8, 2, dt); }
    r.position.x = damp(r.position.x, tx, 3, dt);
    K.rise = Math.min(1, (K.rise || 0) + dt * 0.8);
    r.position.y = lerp(-2.2, 0.42 + hop * 0.3, smooth(K.rise));
    b.rotation.set(0.12 + (K.mode === 'chase' ? 0.12 : 0) - (K.hitK || 0) * 0.5, 0, sway * 0.3);
    r.rotation.y = dampAngle(r.rotation.y, Math.atan2(P.x - r.position.x, P.z - r.position.z), 5, dt);
    if (K.hitK) K.hitK = Math.max(0, K.hitK - dt * 4);
  },
  keisDead(K, dt) {
    if (K.dieT == null) return;
    K.dieT += dt; const k = smooth(clamp(K.dieT / 0.7, 0, 1));
    K.body.rotation.x = lerp(K.body.rotation.x, -Math.PI / 2 * 0.96, k); K.body.rotation.z = lerp(K.body.rotation.z, K.fallZ || 0.3, k);
    K.root.position.y = lerp(K.root.position.y, 0.06, k);
    for (const e of K.eyes) e.lid.rotation.x = 1.6;
    K.setMouth(0.35);
    if (K.dieT < 3 && (K.dripT = (K.dripT || 0) - dt) <= 0) { K.dripT = 0.12; NzFx.burst(K.bowG.getWorldPosition(V3()), 2, '#ffcf3a', true, 1.2, 0.05); }
  },
  startChase() {
    const J = this.J, P = Player.pos;
    this.W.bounds = { minX: -21, maxX: 21, minZ: -372.5, maxZ: 20 };
    const lead = J.keis[0].root.position.z;
    this.chase = { on: true, packZ: Math.max(P.z + 11, lead), stillT: 0, lungeT: 3.0, attacks: [], chantT: 0.6, t: 0, lastPat: '' };
    for (const K of J.keis) K.mode = 'chase';
    Quests.storyStep('RUN FOR YOUR LIFE', { urgent: true, items: this.items });
    UI.banner('RUN', 'Hold Shift to sprint  ·  A / D to dodge the red marks');
    J.shake = 0.4;
    // whip round to face the canyon and run
    const e = R.camera.position.clone(), q0 = R.camera.quaternion.clone(); Player.yaw = 0; Player.pitch = 0;
    const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0, R.camera.rotation.order));
    let k = 0; this.cam = dt => { k = Math.min(1, k + dt / 0.35); R.camera.position.copy(e); R.camera.quaternion.copy(q0).slerp(q1, smooth(k)); };
    Game.until(() => k >= 1).then(() => { this.cam = null; this.giveControl(); });
    J.runSnd = NzSnd.loop({ type: 'bandpass', freq: 160, q: 2, gain: 0.08, attack: 0.5 });
  },
  chaseUpdate(dt, t) {
    const C = this.chase, P = Player.pos, J = this.J;
    C.t += dt;
    const gap = C.packZ - P.z;
    const vp = gap > 15 ? 8.6 : gap > 9 ? 6.3 : 5.9;
    C.packZ -= vp * dt;
    if (C.packZ < P.z + 1.2 && !this.dying) { this.impale('caught'); return; }
    // standing around gets you killed
    const sp = Math.hypot(Player.vel.x, Player.vel.z);
    if (this.ctl && Player.enabled) { if (sp < 2.2) C.stillT += dt; else C.stillT = Math.max(0, C.stillT - dt * 1.5); }
    if (C.stillT > 2.4 && !this.dying) { this.impale('slow'); return; }
    if ((C.chantT -= dt) <= 0) { C.chantT = rand(2.2, 3.4); NzSnd.keis(0); }
    J.shake = Math.max(J.shake || 0, gap < 6 ? 0.25 : 0);
    // stab patterns: the red marks first, then the stabs down those lanes. They don't aim at you;
    // they pick lanes at random and never close all three at the same moment.
    if (!C.attacks.length && (C.lungeT -= dt) <= 0 && this.ctl && Player.enabled) this.pattern(C);
    for (let i = C.attacks.length - 1; i >= 0; i--) {
      const a = C.attacks[i];
      if (a.delay > 0) { a.delay -= dt; if (a.delay <= 0) this.warnOn(a, P); continue; }
      if (a.phase === 'warn') {
        a.t += dt; a.mk.material.opacity = (0.55 + 0.45 * Math.abs(Math.sin(a.t * 14))) * Math.min(1, a.t * 6);
        if (a.t >= a.dur) {
          const busy = new Set(C.attacks.map(b => b.K).filter(Boolean));
          const K = J.keis.filter(k => k.alive && !busy.has(k)).sort((p, q) => Math.abs(p.root.position.x - a.x) - Math.abs(q.root.position.x - a.x))[0];
          if (!K) { a.mk.visible = false; C.attacks.splice(i, 1); continue; }
          const z0 = K.root.position.z, z1 = a.z1 - 3;
          Object.assign(a, { phase: 'lunge', K, x0: K.root.position.x, z0, z1, t: 0, ldur: clamp((z0 - z1) / 46, 0.3, 0.6), rec: 0, pz: z0 });
          K.mode = 'lunge';
          Sfx.noise({ type: 'bandpass', freq: rand(800, 1000), sweep: 3200, q: 1.2, gain: 0.38, dur: 0.3 });
        }
      } else if (a.phase === 'lunge') {
        const K = a.K, r = K.root; a.t += dt;
        if (a.t < a.ldur) {
          const k = a.t / a.ldur;
          r.position.set(lerp(a.x0, a.x, smooth(Math.min(1, k * 4))), lerp(0.6, 1.15, Math.min(1, k * 5)), lerp(a.z0, a.z1, k)); r.rotation.y = Math.PI; K.body.rotation.set(lerp(0, -Math.PI / 2, Math.min(1, k * 5)), 0, 0);
          a.mk.material.opacity = 1;
          // swept along the lane, so a fast stab can't skip past you between frames
          const tip = K.tipWorld();
          if (!this.dying && k > 0.12 && Math.abs(tip.x - P.x) < 0.8 && P.z <= a.pz + 0.5 && P.z >= tip.z - 0.5) { this.impale('stab', K); return; }
          a.pz = tip.z;
        } else {
          // pull back into the pack
          a.rec += dt; a.mk.visible = false;
          K.body.rotation.x = lerp(-Math.PI / 2, 0.2, smooth(clamp(a.rec / 0.5, 0, 1)));
          r.position.y = lerp(1.15, 0.5, smooth(clamp(a.rec / 0.5, 0, 1)));
          if (a.rec > 0.55) { K.mode = 'chase'; C.attacks.splice(i, 1); if (!C.attacks.length) C.lungeT = rand(1.3, 2.4) * (C.t > 20 ? 0.8 : 1); }
        }
      }
    }
    // made it past the shuttle
    if (P.z < -338.5 && !this.dying) this.rescue();
  },
  /* pick the next stab pattern. Lanes are chosen at random, not from where you stand */
  pattern(C) {
    const L = [-3, 0, 3], r3 = () => Math.floor(Math.random() * 3);
    const pats = C.t > 7 ? ['single', 'double', 'pinch', 'sweep', 'cross', 'burst', 'double', 'sweep'] : ['single', 'double', 'pinch', 'single'];
    let p; do p = pick(pats); while (p === C.lastPat && Math.random() < 0.75); C.lastPat = p;
    const add = (li, delay) => C.attacks.push({ x: L[li] + rand(-0.35, 0.35), delay: delay || 0.001, dur: 0.95, phase: 'wait', t: 0 });
    if (p === 'single') add(r3());
    else if (p === 'double') { const safe = r3(); for (let i = 0; i < 3; i++) if (i !== safe) add(i); }
    else if (p === 'pinch') { add(0); add(2); }
    else if (p === 'sweep') (Math.random() < 0.5 ? [0, 1, 2] : [2, 1, 0]).forEach((li, n) => add(li, n * 0.6));
    else if (p === 'cross') { add(0); add(2); add(1, 0.95); }      // both sides, then the middle once they've passed
    else if (p === 'burst') { let li = r3(); for (let n = 0; n < 4; n++) { add(li, n * 0.5); li = (li + 1 + Math.floor(Math.random() * 2)) % 3; } }
  },
  warnOn(a, P) {
    const C = this.chase, used = new Set(C.attacks.map(b => b.mk).filter(Boolean));
    let mk = this.markers.find(m => !used.has(m));
    if (!mk) { mk = new THREE.Mesh(this.markers[0].geometry, this.markers[0].material.clone()); mk.rotation.x = -Math.PI / 2; R.scene.add(mk); this.markers.push(mk); }
    const z0 = P.z + 1.5, z1 = P.z - 8;
    Object.assign(a, { phase: 'warn', t: 0, z0, z1, mk });
    mk.visible = true; mk.material.opacity = 0; mk.scale.set(1, z0 - z1, 1); mk.position.set(a.x, 0.03, (z0 + z1) / 2);
    Sfx.tone({ freq: 1200, to: 900, type: 'square', gain: 0.045, dur: 0.1 }); Sfx.tone({ freq: 1200, to: 900, type: 'square', gain: 0.045, dur: 0.1, delay: 0.18 });
  },

  /* ---------- death by key ---------- */
  async impale(why, K) {
    if (this.dying) return; this.dying = true;
    const C = this.chase; if (C) C.on = false; this.hideMarkers();
    this.takeControl(); Player.holster(true); R.vmOn = false; HUD.show(null); Quests.hidden = true;
    if (this.J.runSnd) this.J.runSnd.stop(0.2);
    const P = Player.pos.clone(), yaw = Player.yaw, fwd = V3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const chest = V3(P.x, P.y + 1.28, P.z);
    K = K || this.J.keis.filter(k => k.alive).sort((a, b) => a.root.position.distanceTo(P) - b.root.position.distanceTo(P))[0];
    // its blade, straight through you
    const r = K.root; K.mode = 'lunge'; r.position.copy(chest).addScaledVector(fwd, 0.62); r.rotation.y = Math.atan2(fwd.x, fwd.z); K.body.rotation.set(-Math.PI / 2, 0, 0); K.talking = true;
    const blood = MAT.std('#6e0508', 0.08, 0.15);
    const sleeve = mesh(new THREE.BoxGeometry(0.122, 0.5, 0.064), blood, K.blade, 0, 0.21, 0);
    const tipB = mesh(new THREE.ConeGeometry(0.085, 0.27, 4), blood, K.blade, 0, 0.012, 0); tipB.rotation.set(Math.PI, Math.PI / 4, 0); tipB.scale.set(1, 1, 0.55);
    for (let i = 0; i < 7; i++) { const d = mesh(new THREE.SphereGeometry(rand(0.008, 0.016), 8, 6), blood, K.blade, rand(-0.05, 0.05), rand(0.0, 0.4), 0.034 * (Math.random() < 0.5 ? 1 : -1)); d.scale.y = 1.8; }
    // the hit
    Sfx.noise({ type: 'lowpass', freq: 900, sweep: 200, gain: 0.9, dur: 0.25 }); Sfx.flesh(); Sfx.hurt(); HUD.hurt();
    NzFx.burst(chest.clone().addScaledVector(fwd, 0.35), 14, '#8a0a0c', false, 2.4, 0.06);
    const vig = HUD.vig; if (vig) { vig.style.transition = 'opacity .3s'; vig.style.opacity = 0.9; }
    // look down at it
    const e0 = R.camera.position.clone(), p0 = Player.pitch; let k = 0;
    this.cam = dt => {
      k = Math.min(1, k + dt / 0.9); const s = smooth(k);
      R.camera.position.set(e0.x, lerp(e0.y, e0.y - 0.28, s), e0.z);
      R.camera.rotation.set(lerp(p0, -1.0, s), yaw, lerp(0, 0.1, s) + Math.sin(this.T * 1.4) * 0.01);
    };
    let drip = 0; this.J.anims.push(dt => {
      if ((drip -= dt) <= 0) { drip = rand(0.1, 0.22); const tp = K.tipWorld(); NzFx.spawn({ p: tp.add(V3(rand(-0.02, 0.02), -0.02, rand(-0.02, 0.02))), v: V3(0, -0.4, 0), life: 0.9, s0: 0.03, s1: 0.025, c0: '#7a0507', grav: 9.8, floor: 0.03, fin: 0.01 }); }
      if (!this.J.deathPool) { this.J.deathPool = nzPool(R.scene, chest.x + fwd.x * 0.5, chest.z + fwd.z * 0.5, '#5a0406', 0.9, 0.25); this.J.pools.push(this.J.deathPool); }
      return !this.dying;
    });
    UI.eyes(0.55, 700);
    for (let i = 0; i < 4; i++) NzSnd.heart(0.4 + i * (0.9 + i * 0.25), 1 - i * 0.2);
    await wait(2700);
    await UI.eyes(0, 1700);
    Cine.dead('YOU DIED', why === 'slow' ? 'Too slow. The Keis caught up.' : why === 'caught' ? 'The Keis caught up.' : 'The Keis got you.');
    await wait(2200);
    this.restart();
  },
  async restart(abandon) {
    await UI.fade(true, 500);
    Cine.dead(null); UI.eyesSet(1);
    this.endMission();
    if (Save.data.moon) Save.data.moon.accepted = true;
    this.spawnHere = abandon ? 'abandon' : 'restart';
    OpenWorld.enter();
  },
  endMission() {
    NzSnd.stopAll(0.3); NzFx.clear(); Cine.off();
    Suit.forced = false; this.noStand = false; this.dying = false; this.ctl = false; this.cam = null; this.chase = null; this.phase = null; this.busy = false; this.algoTalked = false; this.rescued = false; this.items = null;
    Player.camLock = false; Quests.hidden = false;
    const vig = HUD.vig; if (vig) { vig.style.transition = 'opacity .6s'; vig.style.opacity = 0; }
    this.J = null; this.algo = null; this.caseoh = null; this.avatar = null; this.pod = null; this.marker = null; this.markers = null;
  },

  /* ---------- CaseOh ---------- */
  async rescue() {
    if (this.rescued) return; this.rescued = true;
    const C = this.chase; C.on = false; this.hideMarkers();
    this.takeControl(); Player.holster(true); R.vmOn = false; HUD.show(null); Quests.hidden = true; Cine.on(true); Cine.visor(false);
    if (this.J.runSnd) this.J.runSnd.stop(0.4);
    const J = this.J, S = R.scene, ca = this.caseoh, av = this.avatar, pod = this.pod;
    for (const K of J.keis) if (K.alive) { K.mode = 'hold'; K.holdZ = -321.5; }
    C.attacks = [];
    // you, holding out the gun at the hatch
    av.root.visible = true; av.root.position.set(-5.1, 0, -331.2); av.root.rotation.y = -Math.PI / 2; av.gun.visible = true;
    J.anims.push((dt, t) => { if (!av.root.visible) return true; av.resetPose(); av.set(av.pose || NZ_POSE.offer); av.breathe(t * 2, 2.5); });
    const arm = nzArm(); S.add(arm.G); arm.G.position.set(-8.6, 1.38, -330.2); arm.len(0.2); arm.G.visible = false;
    this.cam = () => { R.camera.position.set(-1.3, 1.7, -336.6); R.camera.lookAt(-6.7, 1.3, -330.8); };
    await wait(700);
    // a hand reaches out of the shuttle...
    const gunP = av.gun.getWorldPosition(V3()), base = arm.G.position.clone(), dir = gunP.clone().sub(base), full = dir.length() - 0.06; dir.normalize();
    arm.G.quaternion.setFromUnitVectors(V3(1, 0, 0), dir); arm.G.visible = true;
    Sfx.noise({ type: 'bandpass', freq: 600, sweep: 1600, q: 1, gain: 0.2, dur: 0.4 });
    let k = 0; await new Promise(res => J.anims.push(dt => { k = Math.min(1, k + dt / 0.55); arm.len(lerp(0.2, full, smooth(k))); if (k >= 1) { res(); return true; } }));
    // ...and takes the gun
    arm.hand.attach(av.gun); Sfx.noise({ type: 'bandpass', freq: 2400, q: 2, gain: 0.3, dur: 0.08 });
    av.pose = { shR: [-0.6, 0, 0.1], elR: [-0.3], shL: [-0.1, 0, 0.12] };
    await wait(250);
    k = 0; await new Promise(res => J.anims.push(dt => { k = Math.min(1, k + dt / 0.45); arm.len(lerp(full, 0.1, smooth(k))); if (k >= 1) { arm.G.visible = false; res(); return true; } }));
    this.items = []; Quests.storyStep('Someone took the gun', { items: [] });
    await wait(500);
    // CaseOh jumps out from the side
    ca.root.visible = true; ca.guns.forEach(g => g.visible = true);
    const j0 = V3(-9.6, 0, -333.6), j1 = V3(-1.4, 0, -334.8); ca.root.position.copy(j0); ca.root.rotation.y = 0.3;
    this.cam = () => { R.camera.position.set(3.4, 2.5, -341.5); R.camera.lookAt(-4.6, 1.3, -332.2); };
    Sfx.whoosh();
    k = 0; await new Promise(res => J.anims.push(dt => {
      k = Math.min(1, k + dt / 0.8); const e = smooth(k);
      ca.root.position.lerpVectors(j0, j1, e); ca.root.position.y = Math.sin(k * Math.PI) * 1.5; ca.root.rotation.y = lerp(1.2, 0.05, e);
      ca.resetPose(); ca.set(k < 0.8 ? { shL: [-2.2, 0, 0.5], shR: [-2.2, 0, -0.5], hipL: [-0.9], hipR: [0.3], kneeL: [1.2], kneeR: [0.9] } : NZ_POSE.aimTwo);
      if (k >= 1) { res(); return true; }
    }));
    Sfx.land(); Sfx.noise({ type: 'lowpass', freq: 200, gain: 0.7, dur: 0.25 }); J.shake = 0.6;
    let caPose = NZ_POSE.aimTwo; let recoil = 0;
    J.anims.push((dt, t) => { if (!ca.root.visible) return true; if (ca.running) return; ca.resetPose(); ca.set(caPose); recoil = Math.max(0, recoil - dt * 8); ca.j.elL.rotation.x -= recoil * 0.3; ca.j.elR.rotation.x -= recoil * 0.3; ca.breathe(t * 2, 2); });
    // "I HAVE A GUN"
    const headP = () => ca.head3.G.getWorldPosition(V3());
    this.cam = () => { const hp = headP(); R.camera.position.set(hp.x + 0.35, hp.y + 0.02, hp.z + 1.25); R.camera.lookAt(hp.x, hp.y - 0.04, hp.z); };
    let yell = true; J.anims.push((dt, t) => { if (!yell) { ca.setMouth(0); return true; } ca.setMouth(0.82 + Math.sin(t * 30) * 0.12); J.shake = Math.max(J.shake, 0.35); });
    Sfx.noise({ type: 'bandpass', freq: 520, q: 0.8, gain: 0.35, dur: 2.2, attack: 0.05 }); Sfx.tone({ freq: 160, to: 120, type: 'sawtooth', gain: 0.08, dur: 2.2 });
    await this.say('CaseOh', 'I HAVE A GUNNNNNNNNNNN', { pitch: 150, cps: 26, auto: 900 });
    yell = false; UI.dlg.hide();
    // he lights them up
    this.cam = () => { const p = ca.root.position; R.camera.position.set(p.x - 1.0, 2.05, p.z - 2.5); R.camera.lookAt(p.x + 0.2, 1.2, -320); };
    // he holds both triggers down and sprays the whole canyon
    const killK = K => { K.alive = false; K.talking = false; K.dieT = 0; K.fallZ = rand(-0.5, 0.5); Sfx.noise({ type: 'bandpass', freq: 3000, q: 3, gain: 0.18, dur: 0.3, delay: 0.3 }); J.pools.push(nzPool(S, K.root.position.x, K.root.position.z - 0.4, '#e6ad22', 1.1, 0.5, { metal: 1, rough: 0.18, emissive: '#6a4400', ei: 0.5 })); };
    await new Promise(res => {
      let side = 0, fireT = 0, el = 0, after = 0, n = 0;
      J.anims.push((dt, t) => {
        el += dt; fireT -= dt;
        ca.setMouth(0.72 + Math.sin(t * 28) * 0.16);
        // the aim swings back and forth across the pack
        const sx = Math.sin(el * 2.7) * 4.8 + Math.sin(el * 7.3) * 0.6, sz = -319.2 + Math.sin(el * 1.6) * 2.4, p = ca.root.position;
        ca.root.rotation.y = dampAngle(ca.root.rotation.y, Math.atan2(sx - p.x, sz - p.z), 12, dt);
        while (fireT <= 0) {
          fireT += rand(0.042, 0.06); n++;
          const g = ca.guns[side = 1 - side], mz = g.localToWorld(V3(0, 0.035, -0.28));
          // whatever the sweep crosses gets hit; after a couple of seconds he picks off the stragglers too
          const alive = J.keis.filter(k => k.alive);
          let K = null;
          for (const k of alive) if (Math.abs(k.root.position.x - sx) < 1.15 && Math.abs(k.root.position.z - sz) < 3.6 && (!K || Math.random() < 0.5)) K = k;
          if (!K && alive.length && Math.random() < (el > 2.4 ? 0.5 : 0.12)) K = pick(alive);
          let tgt;
          if (K) tgt = K.bowG.getWorldPosition(V3()).add(V3(rand(-0.28, 0.28), rand(-0.35, 0.35), 0));
          else tgt = V3(sx + rand(-2.4, 2.4), Math.random() < 0.55 ? 0.02 : rand(0.4, 2.6), sz + rand(-3, 5));
          FX.tracer(mz, tgt, Math.random() < 0.3 ? '#fff4d0' : '#ffd890'); FX.muzzle(mz, '#ffc070'); FX.enemyFlash(mz);
          Sfx.shot(side ? 'smg' : 'pistol'); recoil = 1; J.shake = Math.max(J.shake, 0.32);
          if (n % 2) NzFx.spawn({ p: g.localToWorld(V3(0.04, 0.07, -0.04)), v: V3(rand(0.8, 2) * (side ? 1 : -1), rand(1.6, 2.8), rand(-0.6, 0.6)), life: 1.1, s0: 0.022, s1: 0.022, c0: '#d9a63c', grav: 9.8, floor: 0.02 });
          if (K) {
            K.hitK = 1; K.hp--;
            NzFx.burst(tgt, 8, '#ffd24a', true, 3.4, 0.07); NzFx.burst(tgt, 4, '#c8901c', false, 2.2, 0.05);
            if (Math.random() < 0.4) J.pools.push(nzPool(S, K.root.position.x + rand(-0.6, 0.6), K.root.position.z + rand(-0.6, 0.6), '#e0a81e', rand(0.2, 0.4), 0.3, { metal: 0.9, rough: 0.2, emissive: '#5a3a00', ei: 0.4 }));
            Sfx.tone({ freq: rand(1500, 2400), to: rand(900, 1200), type: 'triangle', gain: 0.035, dur: 0.1 });
            if (K.hp <= 0) killK(K);
          } else if (tgt.y < 0.1) { NzFx.burst(tgt, 5, '#ffe2a0', true, 3.2, 0.04); NzFx.burst(tgt, 3, '#7a5a40', false, 1.3, 0.09); }
          else NzFx.burst(tgt, 3, '#ffe2a0', true, 2.4, 0.035);   // ricochets off the canyon
        }
        if (el > 7) for (const k of J.keis) if (k.alive) killK(k);   // nobody is left standing
        if (!J.keis.some(k => k.alive) && (after += dt) > 0.45) { ca.setMouth(0); res(); return true; }
      });
    });
    for (const K of J.keis) K.talking = false;
    await wait(700);
    // GO GO GO
    caPose = { shL: [-0.4, 0, 0.3], shR: [-1.9, 0, -0.4], elR: [-0.4], elL: [-0.5] };
    this.cam = () => { const p = ca.root.position; R.camera.position.set(p.x + 1.8, 1.85, p.z + 2.8); R.camera.lookAt(p.x - 0.4, 1.6, p.z); };
    ca.root.rotation.y = -2.2;
    yell = true; J.anims.push((dt, t) => { if (!yell) { ca.setMouth(0); return true; } ca.setMouth(0.7 + Math.sin(t * 24) * 0.2); });
    await this.say('CaseOh', 'GO GO GO!', { pitch: 150, cps: 22, auto: 700 });
    yell = false; UI.dlg.hide();
    // he runs for the shuttle
    ca.running = true; const r0 = ca.root.position.clone(), r1 = V3(-6.9, 0, -330.1), r2 = V3(-8.6, 0, -330.0);
    k = 0; J.anims.push((dt, t) => {
      k += dt; const a = clamp(k / 1.1, 0, 1), b = clamp((k - 1.1) / 0.45, 0, 1);
      if (a < 1) { ca.root.position.lerpVectors(r0, r1, a); ca.root.rotation.y = Math.atan2(r1.x - r0.x, r1.z - r0.z); }
      else { ca.root.position.lerpVectors(r1, r2, b); ca.root.rotation.y = -Math.PI / 2; ca.root.position.y = Math.sin(b * Math.PI) * 0.4; }
      ca.resetPose(); ca.walk(t * 11, 1);
      if (b >= 1) { ca.root.visible = false; return true; }
    });
    this.cam = () => { R.camera.position.set(1.6, 2.2, -340.5); R.camera.lookAt(-6.2, 1.2, -331); };
    await wait(1500);
    // your turn
    av.root.visible = false; Cine.on(false); Cine.visor(true);
    Player.pos.set(-5.1, 0, -331.2); Player.vel.set(0, 0, 0); Player.yaw = Math.PI / 2; Player.pitch = 0;
    Quests.storyStep('Follow CaseOh into the escape shuttle', { items: [] });
    this.boardReady = true;
    await this.giveControl();
  },
  interact(dt) {
    if (!this.ctl || !Player.enabled || this.dying) { return; }
    const P = Player.pos;
    let opt = null;
    if (!this.algoTalked && this.algo && Math.hypot(P.x - this.algo.root.position.x, P.z - this.algo.root.position.z) < 2.7) opt = { text: 'Talk to the stranger', fn: () => this.talkAlgo() };
    else if (this.boardReady && Math.hypot(P.x - this.pod.hatch.x, P.z - this.pod.hatch.z) < 3.3) opt = { text: 'Board the escape shuttle', fn: () => this.liftoff() };
    HUD.interact(opt ? opt.text : null, null, 'E');
    if (opt && Input.pressed('KeyE')) opt.fn();
  },
  async liftoff() {
    if (!this.boardReady) return; this.boardReady = false;
    this.takeControl(); Player.holster(true); R.vmOn = false; HUD.show(null); Quests.hidden = true; Cine.on(true); Cine.visor(false);
    const J = this.J, pod = this.pod, G = pod.G;
    this.cam = () => { R.camera.position.set(2.6, 1.6, -343.5); R.camera.lookAt(G.position.x, G.position.y + 2.6, G.position.z); };
    // the hatch shuts
    let k = 0; await new Promise(res => J.anims.push(dt => { k = Math.min(1, k + dt / 0.6); pod.hinge.rotation.y = lerp(1.9, 0, smooth(k)); if (k >= 1) { res(); return true; } }));
    Sfx.noise({ type: 'lowpass', freq: 700, gain: 0.6, dur: 0.15 });
    Quests.storyStep('Escape Jupiter', { items: [] });
    await wait(500);
    const roar = NzSnd.loop({ freq: 320, gain: 0.8, attack: 0.5 });
    pod.flame.visible = true; let T = 0;
    J.anims.push(dt => {
      T += dt; pod.fl.opacity = Math.min(0.85, T * 2) * (0.85 + Math.random() * 0.15); pod.flame.scale.set(1 + Math.random() * 0.1, 0.8 + Math.random() * 0.4, 1 + Math.random() * 0.1);
      const lift = T > 0.8 ? 0.5 * 5 * Math.pow(T - 0.8, 2) : 0; G.position.y = lift; J.shake = Math.max(J.shake, T < 2 ? 0.5 : 0.2);
      if (Math.random() < 0.7) NzFx.spawn({ p: V3(G.position.x + rand(-1, 1), Math.max(0.3, lift - 1), G.position.z + rand(-1, 1)), v: V3(rand(-4, 4), rand(0, 2), rand(-4, 4)), drag: 0.8, life: rand(2, 3.5), s0: 1.2, s1: 6, c0: '#c9b9a8', c1: '#6a5a4c', smoke: true, op: 0.7 });
      return !this.J;
    });
    this.cam = () => { R.camera.position.set(2.6, 1.6, -343.5); R.camera.lookAt(G.position.x, G.position.y + 2.6, G.position.z); };
    await wait(3400);
    // and your eyes close
    await UI.eyes(0, 1500);
    roar.stop(1);
    await UI.fade(true, 600);
    await wait(500);
    this.goHome();
  },
  goHome() {
    this.endMission();
    UI.eyesSet(1);
    this.spawnHere = 'return';
    OpenWorld.enter();
  },

  /* ---------- back on Oahu ---------- */
  async afterEnter(why) {
    await Game.until(() => Game.mode === OpenWorld && Game.fps);
    this.spawnHere = null;
    if (why === 'return') {
      UI.eyesSet(0);
      Quests.setStory(this.storyDef('Report to Director Kapule', { log: ['Launch from NAZA pad 1', 'Crash on Jupiter', "Get CaseOh's gun from Mateo Algo", 'Outrun the Keis', 'Escape with CaseOh'] }));
      if (!OpenWorld.W.nazaCase && typeof NazaSite !== 'undefined') NazaSite.spawnCase(OpenWorld.W, true);
      await Game.until(() => Player.enabled);
      await UI.eyes(1, 2600);
      this.talking = true;
      try {
        await this.say('Director Kapule', 'Well uh, our spaceship is gone and we got no moon sample, so no money or mansion. But you brought CaseOh back, so we will at least let you keep the suit.');
      } finally { UI.dlg.hide(); this.talking = false; }
      this.finish();
    } else if (why === 'restart' || why === 'abandon') {
      Quests.setStory(this.storyDef('Sample some moon dust'));
      await Game.until(() => Player.enabled);
      this.talking = true;
      try { await this.say('Director Kapule', why === 'abandon' ? "Cold feet? It's fine. The rocket's still fueled whenever you're ready." : "Whoa, you zoned out for a second there. Rocket's fueled up on pad 1 whenever you're ready.", { auto: 3200 }); } finally { UI.dlg.hide(); this.talking = false; }
    } else if (this.accepted() && !this.done()) Quests.setStory(this.storyDef('Sample some moon dust'));
  },
  finish() {
    const S = Quests.S; if (!S.done.includes('moon')) S.done.push('moon');
    if (Save.data.moon) Save.data.moon.accepted = false;
    grant('astroJacket'); grant('astroPants'); Save.write();
    Quests.setStory(this.storyDef('Quest complete. You kept the suit.', { lost: true, note: 'Kept: Astronaut Jacket and Astronaut Pants. Wear them from your locker (Inventory, Clothing). Each piece: 15% less damage and faster reloads, a little slower on foot. Both together: twice the jump height and lighter gravity.', log: ['Launch from NAZA pad 1', 'Crash on Jupiter', "Get CaseOh's gun from Mateo Algo", 'Outrun the Keis', 'Escape with CaseOh', 'Report to Director Kapule'] }));
    UI.banner('QUEST COMPLETE', 'Moon Sample  ·  Astronaut Jacket  ·  Astronaut Pants');
    Sfx.cash();
    setTimeout(() => UI.toast('New: Astronaut Jacket and Astronaut Pants. Wear them from your locker.', 'gold', 5200), 1800);
    setTimeout(() => { if (Quests.story && Quests.story.lost) Quests.setStory(null); }, 40000);
  }
};

/* ---------------- hooks ---------------- */
(function hookNaza() {
  // no Stand on Jupiter
  const baseToggle = StandCtl.toggle.bind(StandCtl);
  StandCtl.toggle = function (...a) { if (NazaMission.noStand) { UI.toast("Your Stand can't reach you out here.", '', 1800); Sfx.deny(); return; } return baseToggle(...a); };
  // coming back from the mission: skip Meryl's greeting and land by the director
  const baseEnter = OpenWorld.enter;
  OpenWorld.enter = function (...a) {
    const why = NazaMission.spawnHere;
    if (why) { const say = UI.dlg.say; UI.dlg.say = function (name, ...b) { if (name === 'Meryl Mei Qi') { UI.dlg.say = say; return Promise.resolve(); } return say.call(this, name, ...b); }; setTimeout(() => { if (UI.dlg.say !== say) UI.dlg.say = say; }, 15000); }
    const p = baseEnter.apply(this, a);
    NazaMission.afterEnter(why).catch(e => console.error(e));
    return p;
  };
  // the pause menu during the mission
  const basePause = Game.pause.bind(Game);
  Game.pause = function () {
    basePause();
    if (Game.mode === NazaMission && NazaMission.phase === 'jupiter' && !NazaMission.dying) {
      const win = $('#pause .win'); if (win) win.append(h('button', { class: 'btn red', onclick: () => { $('#pause').hidden = true; NazaMission.restart(true); } }, 'Abandon the mission (back to NAZA)'));
    }
  };
})();
