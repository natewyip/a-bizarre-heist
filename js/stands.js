'use strict';
/* =========================================================
   stands.js — the first awakened Stands, each with its own kit
     November Rain (mythical) · DO the HUSTLE (epic) · Big Mouth Strikes Again (mythical)
   Stand out (R, masked):            M1 · 1 · 2 · 3
   Casing (sneaky, unmasked, no Stand out):  3 · 4
   Enemy status effects (soaked, held down, ragdolled, choked, contorting, bleeding,
   flattened) live in ES and are simulated by whoever owns the enemy (the host in co-op).
   ========================================================= */

const RARITY = {
  common: { name: 'Rare', color: '#4aa3ff' },
  epic: { name: 'Epic', color: '#a86bff' },
  legendary: { name: 'Legendary', color: '#ffd23f' },
  mythical: { name: 'Mythical', color: '#ff5c8a' },
  pinnacle: { name: 'Pinnacle', color: '#ffffff' }
};
Object.assign(STANDS, {
  nr: {
    name: 'November Rain', rarity: 'mythical', pal: ['#d8f2ff', '#2a66b0', '#7fe6ff'], feat: 'nr9', kit: 'nr', cry: 'NOVEMBER RAIN!', ability: 'Downpour',
    desc: 'Hold click to spray. Soaked enemies build up to 3 stacks; 2 brings the rain down on them. 1 raises a water barrier that flattens anything that hits it. Casing: 3 sprays a quiet mark, 4 bursts it.'
  },
  hustle: {
    name: 'DO the HUSTLE', rarity: 'epic', pal: ['#e23b32', '#f6efe4', '#ffd23f'], feat: 'hustle9', kit: 'hustle', cry: 'DO THE HUSTLE!', ability: 'Muscle Control',
    desc: '1 chokes someone and throws them where you aim. 2 is a T-pose charge that marks everyone it hits; press 2 again to make their muscles seize. Fill the bar and press 3 to HUSTLE. Casing: 3 climbs walls and ceilings, 4 snatches loot.'
  },
  bigmouth: {
    name: 'Big Mouth Strikes Again', rarity: 'mythical', pal: ['#2a1640', '#f3ecff', '#ff7ad9'], feat: 'bm9', kit: 'bm', cry: 'BIG MOUTH!', ability: 'Confetti',
    desc: 'Click to stab. 1 bursts you into confetti: invisible for 5 seconds. 2 lunges for the throat and makes them bleed. 3 is a knife barrage. Casing: 3 next to a bystander lifts their ID, then 3 again becomes them.'
  },
  matte: {
    name: 'Mattekudasai', rarity: 'common', pal: ['#a9d86c', '#3f6a37', '#ff8a2a'], feat: 'matte9', kit: 'mk', cry: 'MATTEKUDASAI!', ability: 'Copy', lift: 0.78,
    desc: 'Click to jab. 1 copies both your hands for a four-arm barrage; the last hit stuns and knocks back. 2 sends it out riding a drone: it clamps onto a head and pecks, then hops to the next one, faster each time (up to 10). Press 2 again to call it back. Casing: 3 copies a nearby camera, and the fake footage shorts it out for good.'
  },
  smooth: {
    name: 'Smooth Operators', rarity: 'common', pal: ['#f4c63a', '#3b3b42', '#fff1b0'], feat: 'smooth9', kit: 'sop', cry: 'SMOOTH OPERATORS!', ability: 'Operators',
    desc: 'Four of them. Click to shove. 1 rides with them in a fast dash: whoever they hit loses their face. 2 has them hold on to you for 3 seconds and catch every bullet, then throw each one back. Casing: 3 drives them around for 60 seconds while you whistle. Nobody notices them. They climb walls, carry loot, break glass and hand things off.'
  },
  sp: {
    name: 'Star Platinum', rarity: 'pinnacle', pal: ['#7262d2', '#d9452b', '#e8b93a'], feat: 'sp9', kit: 'sp', cry: 'STAR PLATINUM!', ability: 'Star Finger', front: true,
    desc: 'Click to punch. Hold 1 for the ORA barrage; let go and the last punch launches them. Double-tap 1 for the full rush: it can\'t be cancelled, and if the last hit lands, Star Platinum grabs one of them by the neck (you can\'t be hurt until the uppercut). 2 is Knee Surgery. Hold 3 to inhale everything in front of it (up to 5s). 4 is Slam: it stays put and stomps a hidden shockwave under everyone nearby. Casing (and on the street): 3 is Star Finger.'
  }
});

/* ---------------- small helpers ---------------- */
const P_KNEEL = 2, P_CRUSH = 3, P_GRAB = 4, P_CONTORT = 5, P_CLENCH = 6, P_FLAT = 7, P_THROWN = 8, P_COMBO = 9, P_RISE = 11;
const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const v3a = (a, lim = 600) => V3(clamp(+a[0] || 0, -lim, lim), clamp(+a[1] || 0, -lim, lim), clamp(+a[2] || 0, -lim, lim));
const xzDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function rrect(g, x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const PRISM = new THREE.MeshBasicMaterial({ color: '#ff66ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const CIV_NAMES = ['Darby', 'Kalani', 'Marisol', 'Teddy', 'Noa', 'Priya', 'Gus', 'Lena', 'Mo', 'Ivy', 'Keoni', 'Rosa', 'Walt', 'June'];

const S9 = {
  k(p) { return p && Sfx.ctx ? Sfx.distGain(p) : 1; },
  spray() { Sfx.noise({ type: 'bandpass', freq: rand(2600, 3400), q: 0.8, gain: 0.07, dur: 0.12 }); },
  splash(p) { Sfx.noise({ type: 'bandpass', freq: 1400, sweep: 500, q: 1, gain: 0.35 * this.k(p), dur: 0.18 }); },
  water() { Sfx.noise({ type: 'lowpass', freq: 1800, sweep: 600, gain: 0.4, dur: 0.6 }); Sfx.noise({ type: 'bandpass', freq: 3000, q: 0.6, gain: 0.15, dur: 0.8, delay: 0.1 }); },
  thud(p) { const k = this.k(p); Sfx.noise({ type: 'lowpass', freq: 500, sweep: 90, gain: 1.1 * k, dur: 0.55 }); Sfx.tone({ freq: 72, to: 26, gain: 0.95 * k, dur: 0.5 }); },
  creak() { Sfx.tone({ freq: rand(70, 110), to: rand(40, 60), type: 'sawtooth', gain: 0.06, dur: 0.18 }); Sfx.noise({ type: 'bandpass', freq: 260, q: 4, gain: 0.25, dur: 0.12 }); },
  pop() { Sfx.noise({ type: 'bandpass', freq: 900, q: 3, gain: 0.35, dur: 0.05 }); Sfx.tone({ freq: 200, to: 90, gain: 0.2, dur: 0.08 }); },
  swish() { Sfx.noise({ type: 'bandpass', freq: 3500, sweep: 7000, q: 2, gain: 0.22, dur: 0.1 }); },
  gleam() { Sfx.tone({ freq: 2600, to: 3900, type: 'triangle', gain: 0.05, dur: 0.25 }); Sfx.tone({ freq: 3900, to: 5200, type: 'sine', gain: 0.04, dur: 0.3, delay: 0.06 }); },
  confetti() { for (let i = 0; i < 6; i++) Sfx.tone({ freq: rand(1400, 2800), type: 'triangle', gain: 0.03, dur: 0.05, delay: i * 0.035 }); Sfx.noise({ type: 'bandpass', freq: 5000, q: 0.7, gain: 0.12, dur: 0.35 }); },
  ting(p) { Sfx.tone({ freq: 3200, to: 2600, type: 'sine', gain: 0.08 * this.k(p), dur: 0.15 }); },
  splat(p) { const k = this.k(p); Sfx.noise({ type: 'lowpass', freq: 600, sweep: 200, gain: 0.8 * k, dur: 0.2 }); Sfx.noise({ type: 'bandpass', freq: 1800, q: 1, gain: 0.3 * k, dur: 0.15 }); },
  roar() { Sfx.tone({ freq: 110, to: 70, type: 'sawtooth', gain: 0.12, dur: 0.6 }); Sfx.tone({ freq: 165, to: 90, type: 'square', gain: 0.05, dur: 0.6 }); Sfx.noise({ type: 'lowpass', freq: 700, gain: 0.5, dur: 0.5 }); }
};

/* ---------------- effects ---------------- */
const WATER_VS = 'uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec3 p = position; float w = sin(p.y*9.0+uT*5.0)*0.025 + sin(p.x*7.0-uT*4.0)*0.02; p += normal*w; vec4 mv = modelViewMatrix*vec4(p,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = p; gl_Position = projectionMatrix*mv; }';
const WATER_FS = 'uniform float uT; uniform float uA; uniform float uK; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); f = pow(f, 2.0); float band = 0.5+0.5*sin(vP.y*14.0 - uT*6.0 + sin(vP.x*5.0+uT)*2.0); vec3 c = mix(vec3(0.16,0.42,0.75), vec3(0.78,0.96,1.0), f*0.8 + band*0.2); gl_FragColor = vec4(c, (0.08 + f*0.7 + band*0.08)*uA*uK); }';
const FX9 = {
  _g: null, puddles: [], craters: [],
  g() {
    if (this._g) return this._g;
    return (this._g = { paper: new THREE.PlaneGeometry(0.05, 0.035), disc: new THREE.CircleGeometry(1, 28), ring: new THREE.RingGeometry(0.86, 1, 32), cyl: new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), sphere: new THREE.SphereGeometry(1, 30, 20), coin: new THREE.CylinderGeometry(0.035, 0.035, 0.006, 14), rib: new THREE.PlaneGeometry(1, 1, 16, 1) });
  },
  waterMat(k = 1) { return new THREE.ShaderMaterial({ uniforms: { uT: { value: rand(0, 9) }, uA: { value: 1 }, uK: { value: k } }, vertexShader: WATER_VS, fragmentShader: WATER_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide }); },
  _cm: null,
  confMat() { if (!this._cm) this._cm = ['#ff4d6d', '#ffd23f', '#4aa3ff', '#7cff6b', '#c86bff', '#ff8a3d', '#ffffff', '#3ff0ff', '#ff7ad9'].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); return pick(this._cm); },
  /* a burst of paper confetti that flutters down and shrinks to nothing */
  confetti(p, n = 70, o = {}) {
    const G = this.g();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(G.paper, this.confMat());
      m.position.set(p.x + rand(-0.25, 0.25), p.y + rand(0.05, o.h || 1.8), p.z + rand(-0.25, 0.25)); m.rotation.set(rand(0, TAU), rand(0, TAU), 0);
      const s0 = rand(0.7, 1.3);
      const e = FX.add(m, rand(0.7, 1.3) * (o.life || 1), (e, dt) => {
        e.vel.y -= 2.2 * dt; e.vel.multiplyScalar(1 - 2.4 * dt); e.obj.position.addScaledVector(e.vel, dt);
        e.obj.rotation.x += e.spin * dt; e.obj.rotation.z += e.spin * 0.7 * dt; e.obj.position.x += Math.sin(e.t * 9 + e.ph) * 0.004;
        e.obj.scale.setScalar(s0 * Math.min(1, (1 - e.t / e.life) * 2.2));
      });
      const a = rand(0, TAU), sp = rand(0.5, 1) * (o.out || 3);
      e.vel.set(Math.cos(a) * sp, rand(0.3, 1.4) * (o.up || 2), Math.sin(a) * sp); e.spin = rand(-14, 14); e.ph = rand(0, 9);
    }
  },
  /* confetti rushing back together into a body at p (from the floor, or chest first) */
  reform(p, n = 80, dur = 0.5, topFirst) {
    const G = this.g();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(G.paper, this.confMat());
      const a = rand(0, TAU), r0 = rand(0.6, 1.3);
      const from = topFirst ? V3(p.x + Math.cos(a) * r0, p.y + rand(0.9, 2.3), p.z + Math.sin(a) * r0) : V3(p.x + Math.cos(a) * r0, p.y + 0.03, p.z + Math.sin(a) * r0);
      const to = V3(p.x + Math.cos(a) * rand(0.05, 0.22), p.y + (topFirst ? rand(0.95, 1.8) : rand(0.05, 1.8)), p.z + Math.sin(a) * rand(0.05, 0.18));
      m.position.copy(from); m.rotation.set(rand(0, TAU), rand(0, TAU), 0);
      const s0 = rand(0.7, 1.2), d = dur * rand(0.55, 1) + (topFirst ? 0 : rand(0, 0.12));
      FX.add(m, d, (e) => { const k = clamp(e.t / e.life, 0, 1), q = k * k * (3 - 2 * k); e.obj.position.lerpVectors(from, to, q); e.obj.position.y += Math.sin(k * Math.PI) * 0.2; e.obj.rotation.x += 0.35; e.obj.rotation.y += 0.2; e.obj.scale.setScalar(s0 * (1 - k * 0.7)); });
    }
  },
  drop(from, vel, life, onEnd, color = '#9fe4ff') {
    const m = new THREE.Mesh(FX.geo.drop, FX.mat(color)); m.scale.set(1.3, 1.3, 3.2); m.position.copy(from);
    const e = FX.add(m, life, (e, dt) => {
      e.vel.y -= 9.8 * dt; e.obj.position.addScaledVector(e.vel, dt); e.obj.lookAt(e.obj.position.clone().add(e.vel));
      if (e.t + dt >= e.life && !e.done) { e.done = true; if (onEnd) onEnd(e.obj.position.clone()); }
    });
    e.vel.copy(vel); return e;
  },
  /* a stream of water thrown from a to b (arcs under gravity) */
  stream(a, b, n, speed = 18, spread = 0.04, onLand) {
    const T = Math.max(0.06, a.distanceTo(b) / speed);
    for (let i = 0; i < n; i++) {
      const tt = T * rand(0.85, 1.1), v = b.clone().sub(a).multiplyScalar(1 / tt); v.y += 0.5 * 9.8 * tt;
      v.x += rand(-1, 1) * spread * speed; v.y += rand(-1, 1) * spread * speed; v.z += rand(-1, 1) * spread * speed;
      this.drop(a.clone().add(V3(rand(-0.03, 0.03), rand(-0.03, 0.03), rand(-0.03, 0.03))), v, tt, i === 0 ? onLand : null);
    }
  },
  splash(p, n = 5, s = 2.4) { FX.particles(p, n, FX.geo.drop, FX.mat('#bfefff'), s, 0.4, 9.8); },
  puddleMat: null,
  puddle(p, grow = 0.12, max = 1.3, mark) {
    const fy = floorUnder(p);
    if (!mark) for (const q of this.puddles) if (!q.mark && Math.abs(q.y - fy) < 0.3 && Math.hypot(q.x - p.x, q.z - p.z) < q.r * 0.8 + 0.25) { q.r = Math.min(max, q.r + grow); q.t = 0; q.mesh.scale.set(q.r * q.sx, q.r * q.sy, 1); return q; }
    if (!this.puddleMat) this.puddleMat = new THREE.MeshStandardMaterial({ color: '#4f9fe0', transparent: true, opacity: 0.5, roughness: 0.04, metalness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(this.g().disc, this.puddleMat.clone()); m.rotation.set(-Math.PI / 2, 0, rand(0, TAU)); m.position.set(p.x, fy + 0.012, p.z); m.renderOrder = 2;
    const q = { x: p.x, y: fy, z: p.z, r: mark ? 0.42 : 0.3, sx: rand(0.8, 1.2), sy: rand(0.8, 1.2), t: 0, life: mark ? 1e9 : 24, mesh: m, mark: !!mark };
    m.scale.set(q.r * q.sx, q.r * q.sy, 1); R.scene.add(m);
    if (mark) { const gl = new THREE.Mesh(this.g().ring, new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); gl.position.z = 0.002; m.add(gl); q.glow = gl; }
    this.puddles.push(q);
    if (this.puddles.length > 36) { const i = this.puddles.findIndex(o => !o.mark); if (i >= 0) this.dropPuddle(this.puddles[i]); }
    return q;
  },
  dropPuddle(q) { const i = this.puddles.indexOf(q); if (i >= 0) this.puddles.splice(i, 1); if (q.mesh.parent) q.mesh.parent.remove(q.mesh); q.mesh.material.dispose(); if (q.glow) q.glow.material.dispose(); },
  updPuddles(dt) {
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const q = this.puddles[i]; q.t += dt;
      if (q.glow) q.glow.material.opacity = 0.25 + 0.2 * Math.sin(SK.t * 4 + i);
      const left = q.life - q.t;
      if (left < 3) q.mesh.material.opacity = 0.5 * Math.max(0, left / 3);
      if (left <= 0) this.dropPuddle(q);
    }
    for (let i = this.craters.length - 1; i >= 0; i--) { const c = this.craters[i]; c.t += dt; if (c.t > 50) c.m.material.opacity = Math.max(0, 1 - (c.t - 50) / 5); if (c.t > 55) { if (c.m.parent) c.m.parent.remove(c.m); c.m.material.dispose(); this.craters.splice(i, 1); } }
  },
  _crTex: null,
  craterTex() {
    if (this._crTex) return this._crTex;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const rg = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    rg.addColorStop(0, 'rgba(10,10,12,.92)'); rg.addColorStop(0.35, 'rgba(30,30,34,.75)'); rg.addColorStop(0.55, 'rgba(70,68,64,.45)'); rg.addColorStop(0.62, 'rgba(160,156,148,.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(12,12,14,.85)'; g.lineCap = 'round';
    for (let i = 0; i < 13; i++) {
      let a = i / 13 * TAU + rand(-0.2, 0.2), r = 18, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      g.lineWidth = rand(2, 4); g.beginPath(); g.moveTo(x, y);
      while (r < rand(80, 124)) { r += rand(8, 16); a += rand(-0.25, 0.25); x = 128 + Math.cos(a) * r; y = 128 + Math.sin(a) * r; g.lineTo(x, y); g.lineWidth *= 0.9; }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return (this._crTex = t);
  },
  crater(p) {
    const fy = floorUnder(p);
    const m = new THREE.Mesh(this.g().disc, new THREE.MeshStandardMaterial({ map: this.craterTex(), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.rotation.set(-Math.PI / 2, 0, rand(0, TAU)); m.position.set(p.x, fy + 0.014, p.z); m.scale.setScalar(0.85); m.renderOrder = 3; R.scene.add(m);
    this.craters.push({ m, t: 0 });
  },
  /* the bullet that hit November Rain's barrier, squashed into a disc */
  flatBullet(p) {
    if (!this._coinMat) this._coinMat = MAT.std('#d4a63a', 0.3, 1);
    const m = new THREE.Mesh(this.g().coin, this._coinMat); m.position.copy(p); m.rotation.set(rand(0, TAU), 0, rand(0, TAU));
    const fy = floorUnder(p) + 0.004;
    const e = FX.add(m, 2.6, (e, dt) => { if (e.obj.position.y > fy) { e.vel.y -= 9.8 * dt; e.obj.position.addScaledVector(e.vel, dt); e.obj.rotation.x += 9 * dt; e.obj.rotation.z += 6 * dt; if (e.obj.position.y <= fy) { e.obj.position.y = fy; e.obj.rotation.set(0, e.obj.rotation.y, 0); S9.ting(e.obj.position); } } });
    e.vel.set(rand(-0.6, 0.6), rand(0.4, 1.2), rand(-0.6, 0.6));
    this.splash(p, 4, 1.6); S9.ting(p);
  },
  /* a stretched muscle that shoots out, grabs, and snaps back */
  tendril(from, to) {
    if (!this._tMat) this._tMat = MAT.std('#c8584a', 0.55, 0.05);
    const d = to.clone().sub(from), L = d.length(); if (L < 0.1) return;
    const geo = new THREE.CylinderGeometry(0.03, 0.045, 1, 8, 6); geo.translate(0, 0.5, 0); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, this._tMat); m.position.copy(from); m.lookAt(to);
    const e = FX.add(m, 0.32, (e) => { const k = e.t < 0.09 ? e.t / 0.09 : 1 - (e.t - 0.09) / 0.23; m.scale.set(1 + Math.sin(e.t * 60) * 0.25, 1 + Math.cos(e.t * 55) * 0.25, Math.max(0.01, L * k)); });
    e.upd2 = null; setTimeout(() => geo.dispose(), 600);
  },
  /* "DO the HUSTLE" slammed into the air above someone */
  hustleSprite(p) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.save(); g.translate(512, 160); g.transform(1, 0, -0.22, 1, 0, 0);
    g.font = "900 70px 'Dela Gothic One', Impact, sans-serif"; g.lineWidth = 14; g.strokeStyle = '#b3100b'; g.strokeText('DO the', -230, -84); g.fillStyle = '#fff'; g.fillText('DO the', -230, -84);
    g.font = "900 160px 'Dela Gothic One', Impact, sans-serif"; g.lineWidth = 26; g.strokeStyle = '#fff'; g.strokeText('HUSTLE', 0, 44); g.shadowColor = '#ff1a1a'; g.shadowBlur = 34; g.fillStyle = '#ff2a20'; g.fillText('HUSTLE', 0, 44);
    g.restore();
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); s.renderOrder = 40; s.position.copy(p);
    const e = FX.add(s, 1.7, (e) => {
      const k = e.t, sc = k < 0.12 ? lerp(3.2, 0.9, k / 0.12) : k < 0.2 ? lerp(0.9, 1.05, (k - 0.12) / 0.08) : 1;
      s.scale.set(2.7 * sc, 0.84 * sc, 1); s.material.opacity = k > 1.3 ? Math.max(0, 1 - (k - 1.3) / 0.4) : 1; s.position.y = p.y + Math.max(0, k - 1.15) * 0.9;
      s.material.rotation = k < 0.2 ? Math.sin(k * 90) * 0.04 : 0;
    });
    e.own = true;
  },
  /* a yellow afterimage of a model's current pose */
  ghost(src, color = '#ffd23f', life = 0.5) {
    src.updateMatrixWorld(true);
    const g = src.clone(true), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    g.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; } if (o.isSprite) o.visible = false; });
    const s0 = g.scale.x;
    FX.add(g, life, (e, dt) => { const k = e.t / e.life; mat.opacity = 0.55 * (1 - k); g.scale.setScalar(s0 * (1 + k * 0.12)); if (e.t + dt >= e.life) mat.dispose(); });
    return g;
  },
  /* a quick prismatic slash arc in front of the camera */
  slash(p, f) {
    const m = new THREE.Mesh(this.g().rib, PRISM); m.position.copy(p); m.lookAt(p.clone().add(f)); m.rotateZ(rand(-0.9, 0.9));
    FX.add(m, 0.22, (e) => { const k = e.t / e.life; m.scale.set(1.6 * (0.4 + k), 0.06 * (1 - k) + 0.01, 1); });
  },
  embers(p, color = '#ff3b30', n = 1, r = 0.6) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(FX.geo.spark, FX.mat(color, true)); m.position.set(p.x + rand(-r, r), p.y + rand(0, 1.6), p.z + rand(-r, r));
      const e = FX.add(m, rand(0.4, 0.8), (e, dt) => { e.obj.position.y += dt * 1.6; e.obj.rotation.y += dt * 4; e.obj.scale.setScalar(1 - e.t / e.life); });
      e.vel.set(0, 1, 0);
    }
  }
};

/* sparkle on a knife's tip */
let _sparkTex = null;
function sparkTex() {
  if (_sparkTex) return _sparkTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,255,.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(32, 0); g.lineTo(35, 29); g.lineTo(64, 32); g.lineTo(35, 35); g.lineTo(32, 64); g.lineTo(29, 35); g.lineTo(0, 32); g.lineTo(29, 29); g.closePath(); g.fill();
  return (_sparkTex = new THREE.CanvasTexture(c));
}
/* The Stand models, first-person arms and model poses live in standforms.js:
   Big Mouth is a knife in your hand, the HUSTLE is your own muscles, November Rain walks. */

/* ---------------- enemy status ---------------- */
function makeWetMeter() {
  const c = document.createElement('canvas'); c.width = 168; c.height = 40;
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(0.64, 0.152, 1); s.renderOrder = 25; s._k = -1;
  const cols = [['#b6fdff', '#40f0ff'], ['#40d6ff', '#2a8ef0'], ['#2a7ce8', '#1b36b0']];
  s.draw = (w, hot) => {
    const key = Math.round(w * 40) + (hot ? 1000 : 0); if (key === s._k) return; s._k = key;
    const g = c.getContext('2d'); g.clearRect(0, 0, 168, 40);
    for (let i = 0; i < 3; i++) {
      const x = 6 + i * 53, f = clamp(w - i, 0, 1);
      g.fillStyle = 'rgba(6,14,30,.86)'; rrect(g, x, 9, 50, 22, 6); g.fill();
      if (f > 0) { const gr = g.createLinearGradient(x, 0, x + 50, 0); gr.addColorStop(0, cols[i][0]); gr.addColorStop(1, cols[i][1]); g.fillStyle = gr; rrect(g, x + 3, 12, Math.max(6, 44 * f), 16, 4); g.fill(); }
      g.lineWidth = 2.5; g.strokeStyle = f >= 1 ? (hot ? '#ffffff' : '#c9f6ff') : 'rgba(150,210,255,.55)'; rrect(g, x, 9, 50, 22, 6); g.stroke();
    }
    t.needsUpdate = true;
  };
  return s;
}
let _markTex = null;
function markSprite() {
  if (!_markTex) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 10; g.fillStyle = '#e8241c'; g.beginPath(); g.arc(48, 48, 36, 0, TAU); g.fill(); g.stroke();
    g.font = "900 50px 'Dela Gothic One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('H', 48, 51);
    _markTex = new THREE.CanvasTexture(c); _markTex.encoding = THREE.sRGBEncoding;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _markTex, transparent: true, depthWrite: false })); s.scale.setScalar(0.26); s.renderOrder = 26; return s;
}
const ES = {
  get(e) { return e.sx || (e.sx = { wet: 0, wetT: 0, drain: 0, pose: 0, netPose: 0, pt: 0, pd: 0, slowT: 0, slowD: 1, slowK: 1, mark: 0, markK: 1, dots: [], distT: 0, distP: null, bleedT: 0, hold: null, rag: null, grabBy: null, dir: null, roll: 0, from: null, fxT: 0 }); },
  addDot(x, total, dur, by, o = {}) { x.dots.push({ dps: total / dur, t: dur, delay: o.delay || 0, by, vanish: !!o.vanish, choke: !!o.choke, acc: 0 }); },
  setPose(e, x, p, dur) { ES.clearPose(e, x); x.pose = p; x.pt = 0; x.pd = dur; },
  hurt(e, d, by, vanish) {
    if (e.dead || d <= 0) return;
    const me = SK.me(), byMe = !by || by === me;
    e.hit(d, byMe ? { byMe: true, vanish } : { byMe: false, by, vanish });
    if (byMe) { if (e.dead) HUD.hitmark(true); SK.onDealt(d); }
    if (e.dead && vanish) ES.vanish(e, true);
  },
  /* owner-side rules + timers (runs before the enemy's own update) */
  pre(e, x, dt) {
    x.pt += dt;
    if (x.drain > 0) { x.wet = Math.max(0, x.wet - x.drain * dt); if (x.wet <= 0) x.drain = 0; }
    if (e.remote) return;
    if (x.wet > 0 && !x.drain) { x.wetT += dt; if (x.wetT > 4) x.wet = Math.max(0, x.wet - dt * 0.6); }
    if (x.slowT > 0) { x.slowT -= dt; x.slowK = lerp(1, 0.42, clamp(x.slowT / x.slowD, 0, 1)); }
    if (x.mark > 0) x.mark -= dt;
    if (x.distT > 0) x.distT -= dt;
    if (x.bleedT > 0) x.bleedT -= dt;
    for (let i = x.dots.length - 1; i >= 0; i--) {
      const d = x.dots[i];
      if (d.delay > 0) { d.delay -= dt; continue; }
      const st = Math.min(dt, d.t); d.t -= dt; d.acc += d.dps * st;
      if (d.acc >= 4 || d.t <= 0) { const a = d.acc; d.acc = 0; ES.hurt(e, a, d.by, d.vanish); if (e.dead) return; }
      if (d.t <= 0) x.dots.splice(i, 1);
    }
    const p = x.pose;
    if (!p) return;
    if (p === P_RISE) { if (x.pt >= x.pd) { ES.clearPose(e, x); x.pose = 0; } return; }
    if (p === P_THROWN) { if (x.rag && (x.rag.sleep || x.pt > 3.4)) ES.endRag(e, x); return; }
    if (p === P_CRUSH) { if (x.pt > x.pd) ES.endRag(e, x); return; }
    if (p === P_GRAB && x.grabBy === SK.me() && !HU.grab && x.pt > 0.3) { ES.endPose(e, x); return; }
    if (p === P_COMBO && x.grabBy === SK.me() && !HU.combo && x.pt > 0.3) { ES.endPose(e, x); return; }
    if (x.pt > x.pd) ES.endPose(e, x);
  },
  /* visuals (runs after the enemy's own update, so it can override the pose) */
  after(e, x, dt) {
    if (e.dead) { ES.hideFx(x); return; }
    const h = e.hum, p = x.pose;
    // HUSTLE mark
    if (x.mark > 0) { if (!x.mk) { x.mk = markSprite(); } if (x.mk.parent !== R.scene) R.scene.add(x.mk); x.mk.visible = true; x.mk.position.copy(ES.top(e, x)).add(V3(0, 0.62, 0)); x.mk.scale.setScalar(0.26 * (1 + 0.15 * Math.sin(SK.t * 9))); }
    else if (x.mk) x.mk.visible = false;
    if (!p) {
      if (x.col) x.col.visible = false;
      if (x.slowT > 0 && (x.fxT -= dt) <= 0) { x.fxT = 0.14; FX9.drop(e.chestPos().add(V3(rand(-0.2, 0.2), rand(-0.3, 0.4), rand(-0.2, 0.2))), V3(0, -0.5, 0), 0.45, null, '#bfefff'); }
      if (x.bleedT > 0) ES.bleedFx(e, x, dt, 0.35);
      ES.meter(e, x, x.wet > 0.02);
      return;
    }
    const J = h.j;
    switch (p) {
      case P_KNEEL: { const k = smooth(clamp(x.pt / 0.22, 0, 1)); Pose.kneel(h, k); ES.pressArms(h, k, x.pt); ES.column(e, x, dt, 1); break; }
      case P_CRUSH: {
        if (!x.rag) { const k = smooth(clamp(x.pt / 0.15, 0, 1)); Pose.kneel(h, k); ES.pressArms(h, k, x.pt); J.spine.rotation.x += 0.35 * k; if (x.pt > 0.45) ES.startRag(e, x, V3(rand(-0.6, 0.6), -2.2, rand(-0.6, 0.6)), P_CRUSH); }
        if (x.rag) { ES.stepRag(e, x, dt, true); if ((x.fxT -= dt) <= 0) { x.fxT = 0.18; FX.particles(x.rag.P.chest.clone(), 2, FX.geo.drop, FX.mat('#8a0f12'), 1.2, 0.4, 9.8); } }
        ES.column(e, x, dt, 1.3); break;
      }
      case P_GRAB: case P_COMBO: {
        let hold = x.hold && SK.t - x.hold.at < 0.3 ? x.hold : null;
        if (!hold && !e.remote && x.grabBy && Heist.active) { const rp = Heist.remotes.get(x.grabBy); if (rp) { const f = V3(-Math.sin(rp.yaw), 0, -Math.cos(rp.yaw)); hold = { p: V3(rp.pos.x + f.x * 1.15, rp.pos.y + (p === P_COMBO ? 0.45 : 0.22), rp.pos.z + f.z * 1.15), yaw: Math.atan2(-f.x, -f.z) }; } }
        if (hold) { e.pos.copy(hold.p); e.vel.set(0, 0, 0); e.yaw = hold.yaw; Phys.resolve(e, Phys.boxes()); e.place(); }
        const t = x.pt;
        J.hipL.rotation.set(-0.15 + Math.sin(t * 11) * 0.45, 0, 0.08); J.hipR.rotation.set(-0.15 - Math.sin(t * 11 + 0.8) * 0.45, 0, -0.08);
        J.kneeL.rotation.x = 0.35 + Math.max(0, Math.sin(t * 11 + 1.3)) * 0.6; J.kneeR.rotation.x = 0.35 + Math.max(0, -Math.sin(t * 11 + 0.5)) * 0.6;
        J.shL.rotation.set(-2.55, 0, -0.35); J.elL.rotation.set(-1.25, 0, 0); J.shR.rotation.set(-2.55, 0, 0.35); J.elR.rotation.set(-1.25, 0, 0);
        J.head.rotation.set(-0.35 + Math.sin(t * 17) * 0.06, Math.sin(t * 5) * 0.15, 0); J.spine.rotation.set(-0.12, 0, 0);
        if (p === P_COMBO) { const j2 = Math.sin(t * 20) * 0.1; J.spine.rotation.x = 0.55 + j2; J.shL.rotation.set(-0.6 + j2, 0, 0.8); J.shR.rotation.set(-0.6 - j2, 0, -0.8); J.hipL.rotation.x = -0.8; J.hipR.rotation.x = -0.6; J.kneeL.rotation.x = 1.2; J.kneeR.rotation.x = 1.0; }
        e.bar.g.visible = false; break;
      }
      case P_CONTORT: {
        if (!x.dir) x.dir = V3(rand(-1, 1), 0, rand(-1, 1)).normalize();
        const k = smooth(clamp(x.pt / 0.3, 0, 1)), t = x.pt, A = 1.3 * k;
        const n = (a, b) => Math.sin(t * a + b) * Math.sin(t * a * 0.37 + b * 2.1);
        J.spine.rotation.set(n(9, 1) * 0.6 * A, n(7, 2) * 0.5 * A, n(11, 3) * 0.5 * A);
        J.neck.rotation.set(n(13, 4) * 0.5 * A, n(8, 5) * 0.6 * A, 0);
        for (const [s, q] of [[1, 'L'], [-1, 'R']]) {
          J['sh' + q].rotation.set(-1.2 * k + n(10, s * 6) * 1.6 * A, n(6, s) * 0.8 * A, s * (0.4 * k + n(12, s * 3) * 1.1 * A));
          J['el' + q].rotation.set(-1.0 * k - Math.abs(n(14, s * 7)) * 1.4 * A, 0, 0);
          J['hip' + q].rotation.set(-0.6 * k + n(9, s * 8) * 1.2 * A, 0, s * n(7, s * 9) * 0.6 * A);
          J['knee' + q].rotation.x = Math.abs(n(11, s * 10)) * 1.9 * A;
        }
        const roll = (x.roll || 1.6) + n(3, 11) * 0.5 * k;
        ES.layLerp(e, x, roll, k, 0.14);
        ES.bulge(e, x, t, k);
        if (!e.remote && (x.fxT -= dt) <= 0) { x.fxT = rand(0.25, 0.5); if (e.pos.distanceTo(Player.pos) < 14) S9.creak(); }
        e.bar.g.visible = false; break;
      }
      case P_CLENCH: {
        const k = smooth(clamp(x.pt / 0.12, 0, 1)) * (1 - smooth(clamp((x.pt - x.pd + 0.25) / 0.25, 0, 1)));
        h.walk(-x.pt * 8, 0.4 * k);
        J.shL.rotation.set(-0.95 * k, 0, -0.5 * k); J.elL.rotation.set(-2.1 * k, 0, 0);
        J.shR.rotation.set(-0.95 * k, 0, 0.5 * k); J.elR.rotation.set(-2.1 * k, 0, 0);
        J.head.rotation.set(0.25 * k + Math.sin(x.pt * 30) * 0.03, 0, 0); J.spine.rotation.x = 0.15 * k;
        if (!e.remote && x.dir && x.pt < x.pd - 0.2) { const s = 1.3 * (1 - x.pt / x.pd); e.pos.x += x.dir.x * s * dt; e.pos.z += x.dir.z * s * dt; Phys.resolve(e, Phys.boxes()); e.place(); }
        ES.bleedFx(e, x, dt, 1); break;
      }
      case P_FLAT: {
        if (!x.dir) x.dir = V3(rand(-1, 1), 0, rand(-1, 1)).normalize();
        const k = clamp(x.pt / 0.07, 0, 1);
        h.set({ shL: [0, 0, 1.25], shR: [0, 0, -1.25], hipL: [0, 0, 0.35], hipR: [0, 0, -0.35], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0] });
        ES.layLerp(e, x, Math.PI, 1, 0.03);
        const wob = x.pt < 0.45 ? Math.sin(x.pt * 42) * 0.28 * (1 - x.pt / 0.45) : 0;
        h.root.scale.set(lerp(1, 1.3, k) * (1 + wob * 0.25), lerp(1, 1.08, k), Math.max(0.06, lerp(1, 0.13, k) * (1 - wob)));
        e.bar.g.visible = false; break;
      }
      case P_THROWN: if (!x.rag && e.remote) ES.startRag(e, x, x.ragImp || V3(0, 2, 0), P_THROWN); if (x.rag) ES.stepRag(e, x, dt, false); break;
      case P_RISE: ES.rise(e, x); break;
    }
    ES.meter(e, x, x.wet > 0.02);
  },
  top(e, x) { return (x.rag || x.pose === P_CONTORT || x.pose === P_FLAT) ? e.hum.j.hips.getWorldPosition(V3()).add(V3(0, 0.3, 0)) : e.headPos(); },
  meter(e, x, on) {
    if (!on) { if (x.meter) x.meter.visible = false; return; }
    if (!x.meter) x.meter = makeWetMeter();
    if (x.meter.parent !== R.scene) R.scene.add(x.meter);
    x.meter.position.copy(ES.top(e, x)).add(V3(0, 0.4, 0)); x.meter.visible = true; x.meter.draw(x.wet, x.drain > 0);
  },
  hideFx(x) { if (x.meter) x.meter.visible = false; if (x.col) x.col.visible = false; if (x.mk) x.mk.visible = false; },
  pressArms(h, k, t) {
    const J = h.j, sh = Math.sin(t * 46) * 0.012 * k;
    J.shL.rotation.set(-0.55 * k, 0, 0.3 * k); J.elL.rotation.set(-0.35 * k, 0, 0); J.shR.rotation.set(-0.55 * k, 0, -0.3 * k); J.elR.rotation.set(-0.35 * k, 0, 0);
    J.head.rotation.x += 0.45 * k; J.spine.rotation.x += 0.2 * k; J.hips.position.x += sh; J.hips.position.y -= 0.03 * k;
  },
  column(e, x, dt, s) {
    if (!x.col) x.col = new THREE.Mesh(FX9.g().cyl, FX9.waterMat(0.75));
    if (x.col.parent !== R.scene) R.scene.add(x.col);
    const c = x.col, pel = x.rag ? x.rag.P.pelvis : e.pos, fy = x.rag ? floorUnder(pel) : e.pos.y;
    c.visible = true; c.position.set(pel.x, fy + 1.5, pel.z); c.scale.set(0.55 * s, 3.0, 0.55 * s); c.material.uniforms.uT.value += dt * 1.5;
    c.material.uniforms.uA.value = Math.min(1, x.pt * 4) * Math.min(1, Math.max(0, (x.pd - x.pt) / 0.4));
    if ((x.fxT2 = (x.fxT2 || 0) - dt) <= 0) { x.fxT2 = 0.035; FX9.drop(V3(pel.x + rand(-0.45, 0.45), fy + 3.1, pel.z + rand(-0.45, 0.45)), V3(0, -13, 0), 0.22, null, '#aee9ff'); }
    if (Math.random() < dt * 3) FX.ring(V3(pel.x, fy, pel.z), '#5fb6ff', 1.3 * s, 0.4);
  },
  bleedFx(e, x, dt, rate) {
    if ((x.fxT -= dt) > 0) return; x.fxT = 0.12 / rate;
    FX.particles(e.headPos().add(V3(0, -0.2, 0)), 2, FX.geo.drop, FX.mat('#8a0f12'), 0.6, 0.5, 9.8);
    if (Math.random() < 0.25 && typeof Blood !== 'undefined') Blood.add(V3(e.pos.x + rand(-0.2, 0.2), floorUnder(e.pos.clone().add(V3(0, 0.3, 0))), e.pos.z + rand(-0.2, 0.2)), rand(0.08, 0.16), 1, rand(0, TAU));
  },
  /* lying on the floor (k: 0 standing → 1 lying), placed by the hips */
  layLerp(e, x, roll, k, lift) {
    const h = e.hum, dir = x.dir, fy = e.pos.y;
    const head = V3(e.pos.x + dir.x * 0.85, 0, e.pos.z + dir.z * 0.85);
    const qL = lyingQuat(dir, roll), qU = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), e.yaw);
    const hipsL = lyingHips(h, head, dir, fy, lift), hipsU = V3(e.pos.x, e.pos.y + h.legLen, e.pos.z);
    placeByHips(h, k >= 1 ? qL : qU.slerp(qL, k), k >= 1 ? hipsL : hipsU.lerp(hipsL, k));
  },
  bulge(e, x, t, k) {
    const h = e.hum, parts = [h.torso, h.upperL, h.upperR, h.foreL, h.foreR, h.bicepL, h.bicepR].filter(Boolean);
    if (!x.sc) x.sc = parts.map(m => [m, m.scale.clone()]);
    x.sc.forEach(([m, s0], i) => { const b = 1 + Math.max(0, Math.sin(t * (8 + i * 1.7) + i * 2)) * 0.5 * k; m.scale.set(s0.x * b, s0.y * (1 + (b - 1) * 0.3), s0.z * b); });
  },
  restoreScales(x) { if (x.sc) { for (const [m, s0] of x.sc) m.scale.copy(s0); x.sc = null; } },
  startRag(e, x, v, pose) {
    const h = e.hum; h.root.updateMatrixWorld(true);
    const r = new Ragdoll(h, null, null, null), hh = 1 / 120;
    for (const k of r.keys) r.prev[k] = r.P[k].clone().addScaledVector(v, -hh).add(V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(0.0025));
    x.rag = r; if (x.pose !== pose) { x.pose = pose; x.pt = 0; } if (pose === P_THROWN) x.pd = 3.4;
    if (x.col && pose === P_THROWN) x.col.visible = false;
  },
  stepRag(e, x, dt, press) {
    const r = x.rag;
    if (!r.sleep) r.step(dt); else r.t += dt;
    if (press && !r.sleep) for (const k of r.keys) r.prev[k].y += 0.0035;
    r.apply();
    const pel = r.P.pelvis;
    if (!e.remote) { e.pos.x = pel.x; e.pos.z = pel.z; }
    e.bar.g.visible = false;
    // a thrown body bowls over anyone it flies into
    if (!e.remote && x.pose === P_THROWN && x.hitSet && r.t < 1.6) {
      const sp = pel.distanceTo(r.prev.pelvis) * 120;
      if (sp > 3.5) for (const o of Enemies.list) {
        if (o === e || o.dead || x.hitSet.has(o.id) || o.chestPos().distanceTo(pel) > 0.95) continue;
        x.hitSet.add(o.id); ES.hurt(o, 30, x.thrownBy); o.stun = Math.max(o.stun, 1.1); Sfx.punch(o.pos); FX.text(o.headPos().add(V3(0, 0.35, 0)), 'ドン', '#ffd23f', 0.34, 0.7);
      }
    }
  },
  endRag(e, x) {
    const r = x.rag;
    if (!r) { ES.endPose(e, x); return; }
    const pel = r.P.pelvis.clone(), hd = r.P.head;
    const dir = V3(hd.x - pel.x, 0, hd.z - pel.z); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
    const up = r.P.chest.clone().sub(pel).normalize(), rt = r.P.hipL.clone().sub(r.P.hipR).normalize(), fw = V3().crossVectors(rt, up);
    x.from = { lying: true, dir, roll: fw.y > 0 ? Math.PI : 0 };
    x.rag = null;
    if (!e.remote) { e.pos.set(pel.x, floorUnder(pel.clone().add(V3(0, 0.3, 0))), pel.z); e.vel.set(0, 0, 0); Phys.resolve(e, Phys.boxes()); }
    ES.clearPose(e, x, true); x.pose = P_RISE; x.pt = 0; x.pd = 0.8;
  },
  endPose(e, x) {
    const p = x.pose;
    if (p === P_RISE || !p) { ES.clearPose(e, x); x.pose = 0; return; }
    if (x.rag) { ES.endRag(e, x); return; }
    const lying = p === P_CONTORT || p === P_FLAT;
    x.from = lying ? { lying: true, dir: x.dir || V3(0, 0, 1), roll: p === P_FLAT ? Math.PI : (x.roll || 1.6), flat: p === P_FLAT } : { lying: false };
    ES.clearPose(e, x, true);
    x.pose = P_RISE; x.pt = 0; x.pd = lying ? 0.7 : (p === P_GRAB || p === P_COMBO ? 0.5 : 0.3); x.grabBy = null;
  },
  clearPose(e, x, keepFrom) {
    if (x.col) x.col.visible = false;
    ES.restoreScales(x);
    e.root.scale.set(1, 1, 1); e.root.rotation.set(0, e.yaw, 0);
    x.rag = null; x.hold = null; if (!keepFrom) x.from = null;
  },
  rise(e, x) {
    const h = e.hum, F = x.from || {}, k = clamp(x.pt / Math.max(0.05, x.pd), 0, 1);
    if (F.lying) {
      const a = smooth(k), dir = F.dir || V3(0, 0, 1), tuck = Math.sin(a * Math.PI);
      h.set({ hipL: [-1.3 * tuck, 0, 0.1 * tuck], hipR: [-1.0 * tuck, 0, -0.1 * tuck], kneeL: [1.7 * tuck, 0, 0], kneeR: [1.4 * tuck, 0, 0], spine: [0.35 * tuck, 0, 0], shL: [-0.6 * tuck, 0, 0.3 * tuck], shR: [-0.9 * tuck, 0, -0.2 * tuck] });
      x.dir = dir; ES.layLerp(e, x, F.roll != null ? F.roll : Math.PI, 1 - smooth(clamp((a - 0.1) / 0.9, 0, 1)), 0.12);
      if (F.flat) { const s = k < 0.45 ? lerp(0.13, 1.18, smooth(k / 0.45)) : lerp(1.18, 1, (k - 0.45) / 0.55); h.root.scale.set(lerp(1.3, 1, k), lerp(1.08, 1, k), s); }
    } else Pose.kneel(h, (1 - smooth(k)) * 0.7);
    if (k >= 1) { ES.clearPose(e, x); if (e.remote) x.pose = 0; }
  },
  vanish(e, net) {
    if (e._vanished) return; e._vanished = true;
    const c = e.rag ? e.rag.P.chest.clone() : e.chestPos();
    for (let i = 0; i < 3; i++) FX.blood(c.clone().add(V3(rand(-0.3, 0.3), rand(-0.2, 0.3), rand(-0.3, 0.3))), V3(rand(-1, 1), 1.5, rand(-1, 1)));
    FX.particles(c, 26, FX.geo.drop, FX.mat('#9c0f14'), 5, 0.7, 9.8);
    FX.puff(c, '#7a0b10', 1.3, 0.6); FX.puff(c, '#5aa8e8', 1.0, 0.5); FX9.splash(c, 10, 4);
    if (typeof Blood !== 'undefined') for (let i = 0; i < 5; i++) Blood.add(V3(c.x + rand(-0.9, 0.9), floorUnder(c.clone().add(V3(0, 0.3, 0))), c.z + rand(-0.9, 0.9)), rand(0.25, 0.5), 1, rand(0, TAU));
    Sfx.flesh(c); S9.splat(c);
    e.root.visible = false; e.deadT = Math.max(e.deadT, 8.5);
    if (e.sx) ES.hideFx(e.sx);
    if (net && Heist.active && Heist.host && !Heist.solo) Net.pemit('fx', { k: 'vanish', e: e.id });
  },
  /* ---- co-op: snapshot rows ---- */
  row(e) {
    const x = e.sx; if (!x) return [0, 0, -1, 0];
    return [Math.round(clamp(x.wet, 0, 3) * 10), x.pose | 0, x.grabBy && Heist.active ? Heist.members.indexOf(x.grabBy) : -1, (x.mark > 0 ? 1 : 0) | (x.slowT > 0 ? 2 : 0) | (x.bleedT > 0 ? 4 : 0) | (x.distT > 0 ? 8 : 0)];
  },
  fromRow(e, row) {
    if (!Array.isArray(row) || row.length < 14) return;
    const x = ES.get(e), b = row[13] | 0;
    x.wet = clamp((row[10] | 0) / 10, 0, 3);
    x.mark = b & 1 ? Math.max(x.mark, 1) : 0; x.slowT = b & 2 ? 1 : 0; x.bleedT = b & 4 ? 1 : 0; x.distT = b & 8 ? 1 : 0;
    const gi = row[12] | 0; x.grabBy = gi >= 0 ? Heist.members[gi] : null;
    const np = row[11] | 0;
    if (np !== x.netPose) { x.netPose = np; ES.onNetPose(e, x, np); }
  },
  onNetPose(e, x, np) {
    if (np === x.pose) return;
    if (np === P_RISE) { if (x.rag) { ES.endRag(e, x); return; } if (x.pose) { ES.endPose(e, x); return; } }
    if ((np === P_THROWN || np === P_CRUSH) && x.rag) { x.pose = np; return; }
    if (!np && x.pose === P_RISE) return; // finish getting up on our own
    ES.clearPose(e, x); x.pose = np; x.pt = 0;
    x.pd = { [P_KNEEL]: 3, [P_CRUSH]: 2.6, [P_FLAT]: 2.6, [P_CONTORT]: 2, [P_CLENCH]: 1.6, [P_RISE]: 0.5 }[np] || 6;
    if (np === P_CONTORT || np === P_FLAT) { x.dir = V3(rand(-1, 1), 0, rand(-1, 1)).normalize(); x.roll = rand(0.8, 2.4); }
  },
  netRag(e, v) { if (e.dead) return; const x = ES.get(e); x.ragImp = v3a(v, 40); if (!x.rag) { ES.startRag(e, x, x.ragImp, P_THROWN); x.netPose = P_THROWN; } },
  netVanish(e) { if (!e.dead) { e.hp = 0; e.die({ byMe: false }); } ES.vanish(e, false); }
};

/* hook the enemy class */
const _enemyUpdate0 = Enemy.prototype.update;
Enemy.prototype.update = function (dt, targets) {
  const x = this.sx;
  if (!x || x._ext) return _enemyUpdate0.call(this, dt, targets);   // _ext: citylife.js runs pre/after around street people itself
  if (!this.dead) ES.pre(this, x, dt);
  const sp = this.speedMul, s0 = this.sus, st0 = this.susTarget;
  let dist = false;
  if (!this.dead && !this.remote) {
    if (x.pose) this.stun = Math.max(this.stun, 0.05);
    if (x.slowT > 0) this.speedMul = sp * x.slowK;
    // distracted guards stop and stare at the noise
    if (x.distT > 0 && !this.alert && this.patrol && x.distP) { dist = true; this.sus = Math.max(0.31, s0); this.susTarget = x.distP; }
  }
  _enemyUpdate0.call(this, dt, targets);
  this.speedMul = sp;
  if (dist) { this.sus = s0; this.susTarget = st0; }
  ES.after(this, x, dt);
};
const _enemyDie0 = Enemy.prototype.die;
Enemy.prototype.die = function (o = {}) {
  const x = this.sx;
  if (!x || this.dead) return _enemyDie0.call(this, o);
  const rag = x.rag, keep = !!(x.pose && !rag);
  if (keep) { ES.restoreScales(x); this.root.scale.set(1, 1, 1); this.place = function () { }; }
  _enemyDie0.call(this, o);
  if (keep) delete this.place;
  if (rag) { this.rag = rag; rag.sleep = false; rag.t = Math.min(rag.t, 4); rag.apply(); }
  x.rag = null; x.pose = 0; x.dots.length = 0; ES.hideFx(x);
};
const _enemyHit0 = Enemy.prototype.hit;
Enemy.prototype.hit = function (d, o = {}) {
  // punching someone while disguised: they blame the person you copied
  const dz = Heist.active && !Heist.alarm && !this.alert && !this.dead ? SK.hitterDz(o) : null;
  if (!dz) return _enemyHit0.call(this, d, o);
  Heist._noAlert = true;
  try { _enemyHit0.call(this, d, o); } finally { Heist._noAlert = false; }
  if (!this.dead) { this.alert = false; this.sus = 0; }
  Heist.blameDisguise(dz.peer, dz.dz);
};
const _enemyPick0 = Enemy.prototype.pickTarget;
Enemy.prototype.pickTarget = function (targets) { return _enemyPick0.call(this, targets.filter(t => !SK.invisT(t))); };
const _enemyDispose0 = Enemy.prototype.dispose;
Enemy.prototype.dispose = function () { const x = this.sx; if (x) for (const o of [x.meter, x.col, x.mk]) if (o && o.parent) o.parent.remove(o); return _enemyDispose0.call(this); };

/* ---------------- status ops (run by the enemy's owner) ---------------- */
const SX = {
  wq: new Map(), wqT: 0,
  run(e, op, g = {}) {
    if (!e || e.dead) return;
    if (!e.remote) return SX.apply(e, op, g, SK.me());
    if (op === 'wet') { this.wq.set(e.id, (this.wq.get(e.id) || 0) + g.n); return; }
    Net.pemit('act', { a: 'sx', op, e: e.id, g });
  },
  flush(dt) {
    if ((this.wqT -= dt) > 0 || !this.wq.size) return;
    this.wqT = 0.25;
    const w = [...this.wq].slice(0, 20).map(([id, n]) => [id, +n.toFixed(2)]); this.wq.clear();
    Net.pemit('act', { a: 'sx', op: 'wetb', w });
  },
  world(op, g = {}) { if (SK.owner()) SX.applyWorld(op, g, SK.me()); else Net.pemit('act', { a: 'sx', op, g }); },
  /* host: a teammate's request */
  net(a, peer) {
    const g = a.g && typeof a.g === 'object' ? a.g : {};
    if (a.op === 'wetb' && Array.isArray(a.w)) { for (const r of a.w.slice(0, 24)) { const e = Array.isArray(r) && Enemies.byId.get(r[0] | 0); if (e && !e.dead) SX.apply(e, 'wet', { n: clamp(+r[1] || 0, 0, 1.5) }, peer); } return; }
    if (a.e != null) { const e = Enemies.byId.get(a.e | 0); if (e && !e.dead) SX.apply(e, String(a.op), g, peer); return; }
    SX.applyWorld(String(a.op), g, peer);
  },
  apply(e, op, g, by) {
    const x = ES.get(e);
    switch (op) {
      case 'wet': x.wet = Math.min(3, x.wet + clamp(+g.n || 0, 0, 1.5)); x.wetT = 0; x.drain = 0; break;
      case 'rain': {
        const n = x.wet; if (n < 0.05) return;
        const st = Math.floor(n + 0.001);
        if (st >= 3) { ES.setPose(e, x, P_CRUSH, 2.6); ES.addDot(x, 190, 2.0, by, { delay: 0.45, vanish: true }); x.drain = n / 2.4; }
        else if (st === 2) { ES.setPose(e, x, P_KNEEL, 3); ES.addDot(x, 60, 3, by); x.drain = n / 3; }
        else { x.slowT = x.slowD = 2.5; ES.addDot(x, 12, 1, by); x.drain = n / 0.7; }
        if (!e.alert) e.alert = true;
        break;
      }
      case 'flat': {
        if (x.pose === P_FLAT) return;
        ES.setPose(e, x, P_FLAT, 2.6); x.dir = V3(rand(-1, 1), 0, rand(-1, 1)).normalize();
        ES.hurt(e, 130 * clamp(+g.k || 1, 0.5, 2), by); break;
      }
      case 'grab': {
        if (x.pose && x.pose !== P_RISE) return;
        const d = clamp(+g.d || 3, 1, 6);
        ES.setPose(e, x, P_GRAB, d + 0.8); x.grabBy = by; ES.addDot(x, 8 * d, d, by, { choke: true }); break;
      }
      case 'drop': if (x.pose === P_GRAB || x.pose === P_COMBO) { x.dots = x.dots.filter(o => !o.choke); ES.endPose(e, x); } break;
      case 'combo': if (x.pose === P_GRAB) { x.dots = x.dots.filter(o => !o.choke); x.pose = P_COMBO; x.pt = 0; x.pd = 2.2; x.grabBy = by; } break;
      case 'throw': {
        if (x.pose !== P_GRAB && x.pose !== P_COMBO && !(x.pose === P_THROWN && x.rag)) return;
        x.dots = x.dots.filter(o => !o.choke);
        const v = Array.isArray(g.v) ? v3a(g.v, 40) : V3(0, 3, 0);
        if (!(x.pose === P_THROWN && x.rag)) { x.hold = null; ES.startRag(e, x, v, P_THROWN); }
        x.thrownBy = by; x.hitSet = new Set([e.id]); x.grabBy = null;
        if (Heist.active && Heist.host && !Heist.solo) Net.pemit('fx', { k: 'erag', e: e.id, v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] });
        break;
      }
      case 'mark': x.mark = 10; x.markK = +g.r ? 1.6 : 1; break;
      case 'contort': {
        if (!(x.mark > 0) || (x.pose && x.pose !== P_RISE)) { x.mark = 0; if (!x.pose) ES.hurt(e, 40 * (x.markK || 1), by); return; }
        const k = clamp(+g.k || x.markK || 1, 1, 2); x.mark = 0;
        ES.setPose(e, x, P_CONTORT, 2.0); x.dir = V3(rand(-1, 1), 0, rand(-1, 1)).normalize(); x.roll = rand(0.8, 2.4);
        ES.addDot(x, 80 * k, 2, by); break;
      }
      case 'bleed': {
        ES.addDot(x, 36, 6, by); x.bleedT = 6;
        if (!x.pose || x.pose === P_RISE) {
          ES.setPose(e, x, P_CLENCH, 1.6);
          const d = Array.isArray(g.d) ? V3(clamp(+g.d[0] || 0, -1, 1), 0, clamp(+g.d[1] || 0, -1, 1)) : V3(0, 0, 1);
          if (d.lengthSq() < 1e-4) d.set(0, 0, 1); x.dir = d.normalize(); e.yaw = Math.atan2(-x.dir.x, -x.dir.z);
        }
        break;
      }
    }
  },
  applyWorld(op, g, by) {
    if (op === 'distract' && Array.isArray(g.p)) SX.distract(v3a(g.p), clamp(+g.r || 12, 2, 20), clamp(+g.t || 6, 1, 10));
    else if (op === 'gbreak') SK.glassBreak(g.i | 0, by);
    else if (op === 'bmfail') { const c = SK.civs()[g.c | 0]; if (c && c.state === 0) { c.bmCall = true; c.startCall(); } }
  },
  distract(p, r, t) {
    for (const e of Enemies.list) if (!e.dead && e.type === 'guard' && !e.alert && e.pos.distanceTo(p) < r) { const x = ES.get(e); x.distT = t; x.distP = p.clone(); FX.text(e.headPos().add(V3(0, 0.5, 0)), '?', '#ffd36b', 0.45, 1.3); }
    for (const c of SK.civs()) if (c.state === 0 && c.pos.distanceTo(p) < r) { c.distT = t; c.lookYaw = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); c.goal = null; c.waitT = Math.max(c.waitT, t); c.sus = Math.max(0, c.sus - 0.3); }
    // people on the street stop and stare at the noise too
    for (const e of Enemies.list) if (!e.dead && e.ow === 'ped' && !e.remote && (e.ps === 'walk' || e.ps === 'idle') && e.pos.distanceTo(p) < r && e.set) {
      e.set('idle'); e.idleFor = t; e.lookYaw = Math.atan2(p.x - e.pos.x, p.z - e.pos.z); FX.text(e.headPos().add(V3(0, 0.5, 0)), '?', '#ffd36b', 0.4, 1.2);
    }
  }
};

/* ---------------- shared Stand-kit state ---------------- */
const SK = {
  t: 0, wetList: [], _ui: null,
  me() { return Heist.active ? Heist.me() : (Net.myPeer || 'me'); },
  owner() { return !Heist.active || Heist.host; },
  ctl() { return Player.enabled && !Player.out && !Player.downed && Player.canShoot && !UI.menuOpen; },
  casing() { return !!(Player.stealth && !Player.masked && Player.maskT <= 0 && !StandCtl.summoned && !Player.downed && !Player.out); },
  civs() { return Heist.active ? Heist.civs : (typeof Training !== 'undefined' && Training.civs) || []; },
  right(f) { return V3(-f.z, 0, f.x); },
  invisT(t) { return !!(t.iv || (t.local && BM.inv)); },
  hitterDz(o) {
    if (o.byMe !== false && !o.by) return BM.dz ? { peer: SK.me(), dz: [BM.dz.look, BM.dz.seed, BM.dz.ci] } : null;
    const rp = o.by && Heist.remotes && Heist.remotes.get(o.by);
    return rp && rp.X && Array.isArray(rp.X.dz) ? { peer: o.by, dz: rp.X.dz } : null;
  },
  onDealt(d) { if (StandCtl.id === 'hustle' && !HU.rage) HU.bar = Math.min(100, HU.bar + d * 0.2); },
  /* nearest enemy in front of us */
  front(range, dot, filter) {
    const f = StandCtl.fwd(), eye = R.camera.position; let best = null, bd = 1e9;
    for (const e of Enemies.list) {
      if (e.dead || (filter && !filter(e))) continue;
      const d = e.pos.clone().sub(Player.pos); if (Math.abs(d.y) > 1.8) continue; d.y = 0; const L = d.length();
      if (L > range || (L > 0.8 && d.normalize().dot(f) < dot)) continue;
      if (!losClear(eye, e.chestPos())) continue;
      if (L < bd) { bd = L; best = e; }
    }
    return best;
  },
  civOnRay(o, d, maxT) { for (const c of this.civs()) { if (c.state === 4) continue; if (rayCylY(o, d, c.pos.x, c.pos.z, 0.32, c.pos.y, c.pos.y + 1.75) < maxT) return c; } return null; },
  civName(c) { return CIV_NAMES[Math.floor(((c.seed || 0) * 9973) % CIV_NAMES.length)] || 'them'; },
  /* the frame tick shared by every kit (called from StandCtl.update) */
  frame(dt) {
    this.t += dt;
    PRISM.color.setHSL((this.t * 0.8) % 1, 1, 0.62);
    FX9.updPuddles(dt); this.updGlass(dt); SX.flush(dt);
    if (this.owner()) for (const c of this.civs()) if (c.distT > 0) c.distT -= dt;
  },
  clear() {
    NR.reset(); HU.reset(); BM.reset();
    for (const q of FX9.puddles) if (q.mesh.parent) q.mesh.parent.remove(q.mesh);
    FX9.puddles.length = 0; FX9.craters.length = 0; this.wetList.length = 0; SX.wq.clear();
    Player.eye = 1.62; Player.H = 1.75; Player.R = 0.32; Player.speedMul = 1; Player.dmgMul = 1; Player.preMove = SK.preMove;
    const cf = Player.camFx; cf.roll = 0; cf.pitch = 0;
    this.aura(0); this.invisFx(0); const u = this.ui(); u.qte.className = ''; u.title.className = ''; u.tag.style.display = 'none';
  },
  preMove(dt, fx, fz, control) { const K = StandCtl.kit(); if (K && K.preMove) K.preMove(dt, fx, fz, control); },
  /* ---- world bits ---- */
  wetGlass(i, mine) {
    const W = World.cur, g = W && W.glass[i]; if (!g || !g.alive || g.wet) return;
    const sz = g.box.getSize(V3()), m = new THREE.Mesh(new THREE.BoxGeometry(sz.x + 0.014, sz.y + 0.006, sz.z + 0.014), FX9.waterMat(0.6));
    m.position.copy(g.box.getCenter(V3())); R.scene.add(m);
    g.wet = { m, drip: 0 }; this.wetList.push(g);
    if (mine && Heist.active && !Heist.solo) Net.pemit('fx', { k: 'gwet', i });
  },
  updGlass(dt) {
    for (let k = this.wetList.length - 1; k >= 0; k--) {
      const g = this.wetList[k];
      if (!g.alive || !g.wet) { if (g.wet && g.wet.m) { if (g.wet.m.parent) g.wet.m.parent.remove(g.wet.m); g.wet.m.geometry.dispose(); g.wet.m.material.dispose(); } g.wet = null; this.wetList.splice(k, 1); continue; }
      g.wet.m.material.uniforms.uT.value += dt;
      if ((g.wet.drip -= dt) > 0) continue;
      g.wet.drip = rand(0.07, 0.16);
      const b = g.box, y0 = b.min.y, p = V3(rand(b.min.x, b.max.x), rand(lerp(y0, b.max.y, 0.4), b.max.y), rand(b.min.z, b.max.z));
      const m = new THREE.Mesh(FX.geo.drop, FX.mat('#c8f2ff')); m.scale.set(0.8, 1.6, 0.8); m.position.copy(p);
      const fy = floorUnder(V3(p.x, y0 + 0.3, p.z));
      const e = FX.add(m, 3, (e, dt) => {
        const o = e.obj.position;
        if (o.y > y0 + 0.01 && !e.fall) { o.y -= dt * rand(0.25, 0.6); if (o.y <= y0 + 0.01) e.fall = true; }
        else { e.vel.y -= 9.8 * dt; o.addScaledVector(e.vel, dt); if (o.y <= fy) { e.t = e.life; FX9.splash(V3(o.x, fy + 0.02, o.z), 2, 0.9); FX9.puddle(V3(o.x, fy, o.z), 0.02, 0.45); } }
      });
      e.vel.set(0, 0, 0);
    }
  },
  dent(p, mine) {
    FX9.crater(p); S9.thud(p);
    FX.puff(p.clone().add(V3(0, 0.25, 0)), '#9a9a9a', 1.5, 0.9);
    FX.particles(p.clone().add(V3(0, 0.12, 0)), 16, FX.geo.chunk, FX.mat('#7d7a74'), 4.5, 0.8, 9.8);
    FX9.splash(p.clone().add(V3(0, 0.1, 0)), 14, 4.5); FX.ring(p, '#9fe4ff', 2.6, 0.5);
    if (p.distanceTo(Player.pos) < 10) Player.kick -= 0.02;
    if (mine) {
      SX.world('distract', { p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], r: 13, t: 6 });
      if (Heist.active && !Heist.solo) Net.pemit('fx', { k: 'dent', p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)] });
    }
  },
  /* owner: a casing burst breaks a wet display. Far away: nobody blames you. Too close: people suspect you. */
  glassBreak(i, by) {
    const W = World.cur, g = W && W.glass[i]; if (!g || !g.alive) return;
    const pos = Heist.active ? Heist.posOf(by) : Player.pos;
    const far = !pos || pos.distanceTo(g.center) > 8;
    FX9.splash(g.center.clone(), 16, 4);
    if (Heist.active) { Heist._quietGlass = true; try { Heist.breakGlass(i, by === SK.me(), false); } finally { Heist._quietGlass = false; } }
    else Game.breakGlass(i, true);
    SX.distract(g.center.clone(), 14, 7);
    if (Heist.active) Heist.toastFor(by, far ? 'The display bursts. Everyone looks at it, not you.' : 'Too close! People think you had something to do with that.');
    if (!far && pos) SK.suspect(pos);
  },
  suspect(pos) {
    const head = V3(pos.x, pos.y + 1.5, pos.z);
    for (const e of Enemies.list) {
      if (e.dead || e.type !== 'guard' || e.alert) continue;
      const d = head.clone().sub(e.headPos()); if (d.length() > 16) continue;
      const fw = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)); const fl = V3(d.x, 0, d.z).normalize();
      if (fl.dot(fw) < 0.2 && d.length() > 3) continue; if (!losClear(e.headPos(), head)) continue;
      e.sus = Math.min(0.97, e.sus + 0.7); e.susTarget = pos.clone(); FX.text(e.headPos().add(V3(0, 0.5, 0)), '!?', '#ff6b5c', 0.45, 1.3);
    }
    for (const c of this.civs()) if (c.state === 0 && c.sees(head, 15, 0.1)) { c.sus = Math.min(0.97, c.sus + 0.7); FX.text(c.headPos().add(V3(0, 0.45, 0)), '!?', '#ff6b5c', 0.38, 1.2); }
    // street people who saw it back away from you
    for (const e of Enemies.list) if (!e.dead && e.ow === 'ped' && !e.remote && e.sees && e.panic && e.sees(head, 15)) { e.panic(pos); FX.text(e.headPos().add(V3(0, 0.45, 0)), '!?', '#ff6b5c', 0.38, 1.2); }
  },
  /* ---- co-op ---- */
  presence() {
    const X = {};
    if (BM.inv) X.iv = 1; if (BM.reformT > 0 && BM.top) X.rf = 1; if (BM.dz) X.dz = [BM.dz.look, +(+BM.dz.seed).toFixed(6), BM.dz.ci];
    if (HU.rage) X.rg = 1; if (HU.lowT > 0) X.lb = 1; if (HU.climb && (HU.climb.wall || HU.climb.ceil)) X.cl = HU.climb.ceil ? 2 : 1;
    if (HU.run) X.ka = 4; else if (HU.grab || HU.combo) X.ka = 2;
    if (NR.bar) X.bw = 1;
    return X;
  },
  localFlags() { return { iv: !!BM.inv, dz: BM.dz ? [BM.dz.look, BM.dz.seed, BM.dz.ci] : null, lb: HU.lowT > 0 }; },
  remoteFlags(rp) { const X = rp.X || {}; return { iv: !!X.iv, dz: Array.isArray(X.dz) ? X.dz : null, lb: !!X.lb }; },
  onFx(d) {
    if (d.k === 'erag') { const e = Enemies.byId.get(d.e | 0); if (e && Array.isArray(d.v)) ES.netRag(e, d.v); }
    else if (d.k === 'vanish') { const e = Enemies.byId.get(d.e | 0); if (e) ES.netVanish(e); }
    else if (d.k === 'dzoff' && d.t === Net.myPeer) BM.dropDisguise('blamed');
    else if (d.k === 'dent' && Array.isArray(d.p)) this.dent(v3a(d.p), false);
    else if (d.k === 'gwet') this.wetGlass(d.i | 0, false);
  },
  /* ---- HUD overlays ---- */
  ui() {
    if (this._ui) return this._ui;
    const st = document.createElement('style'); st.textContent = STAND_CSS; document.head.append(st);
    const hud = $('#hud') || document.body, mk = id => { const d = document.createElement('div'); d.id = id; hud.append(d); return d; };
    return (this._ui = { aura: mk('aura9'), invis: mk('invis9'), qte: mk('qte9'), title: mk('hustle9'), tag: mk('tag9') });
  },
  aura(v) { const u = this.ui(); u.aura.style.opacity = v ? (0.65 + 0.35 * Math.sin(this.t * 8)).toFixed(2) : 0; },
  invisFx(v) { const u = this.ui(); u.invis.style.opacity = v ? 1 : 0; },
  hustleTitle() {
    const el = this.ui().title; el.className = ''; el.innerHTML = '<span class="a">DO the</span><span class="b">HUSTLE</span>';
    void el.offsetWidth; el.className = 'on'; clearTimeout(this._htT); this._htT = setTimeout(() => { el.className = ''; }, 1600);
  },
  qteDraw(Q, res) {
    const el = this.ui().qte;
    if (!Q) { if (res == null) { el.className = ''; return; } el.className = 'on ' + (res ? 'ok' : 'bad'); clearTimeout(this._qT); this._qT = setTimeout(() => { el.className = ''; }, 650); return; }
    el.className = 'on'; el.innerHTML = '';
    el.append(h('div', { class: 't' }, 'LIFT THEIR ID'), h('div', { class: 'row' }, ...Q.keys.map((k, i) => h('div', { class: 'k' + (i < Q.i ? ' done' : i === Q.i ? ' cur' : '') }, k))), h('div', { class: 'bar' }, h('i', { style: `width:${clamp(Q.t / Q.T, 0, 1) * 100}%` })));
  },
  tag() {
    const el = this.ui().tag; let s = '';
    if (BM.inv) s = `INVISIBLE · ${BM.inv.t.toFixed(1)}s · 1 to reform`;
    else if (BM.dz) { const t = Math.ceil(BM.dz.t); s = `DISGUISED AS ${BM.dz.name.toUpperCase()} · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · 3 to drop it`; }
    else if (BM.idc && this.casing()) s = `HOLDING ${BM.idc.name.toUpperCase()}'S ID · 3 to become them`;
    else if (HU.rage) s = `DO the HUSTLE · ${HU.rage.t.toFixed(1)}s`;
    else if (HU.climb) s = `MUSCLE CLIMB · ${HU.climb.t.toFixed(1)}s${HU.climb.ceil ? ' · Space to let go' : ''}`;
    else if (HU.lowT > 0) s = `LOW BLAME · ${HU.lowT.toFixed(1)}s`;
    else if (NR.marks.length && this.casing()) s = `WATER MARKS ${NR.marks.length}/4 · 4 to burst`;
    if (!s || $('#hud').hidden) { el.style.display = 'none'; return; }
    el.style.display = 'block'; if (el.textContent !== s) el.textContent = s;
  },
  panel(el, K) {
    const S = StandCtl, def = S.def(), rar = RARITY[def.rarity] || RARITY.common, cas = this.casing();
    el.innerHTML = '';
    el.append(h('div', {}, h('span', { style: `color:${rar.color}` }, def.name), h('span', { class: 'muted', style: 'font-size:10px;margin-left:6px;letter-spacing:.1em' }, rar.name.toUpperCase())));
    const mode = S.summoned ? 'battle' : cas ? 'casing' : null;
    if (!S.summoned) el.append(h('div', { class: 'muted', style: 'font-size:12px' }, cas ? 'Casing moves · Stand out needs a mask' : '[R] Summon'));
    if (mode) for (const [key, name, cd, max] of K.rows(S.cd, mode)) {
      const c = cd || 0;
      el.append(h('div', { class: 'muted', style: 'font-size:12px' }, `[${key}] ${name}${c > 0 ? ' · ' + c.toFixed(c < 1 ? 1 : 0) + 's' : ''}`), h('div', { class: 'cd' }, h('i', { style: `width:${c > 0 ? (1 - c / max) * 100 : 100}%` })));
    }
    if (K.extra) K.extra(el);
  }
};
const STAND_CSS = `
#aura9{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 42%,rgba(255,40,20,.22) 70%,rgba(190,0,0,.55) 100%);transition:opacity .2s}
#invis9{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(ellipse at center,transparent 50%,rgba(150,110,255,.16) 78%,rgba(255,120,220,.32) 100%)}
#qte9{position:absolute;left:50%;top:71%;transform:translate(-50%,-50%);display:none;flex-direction:column;align-items:center;gap:9px;pointer-events:none}
#qte9.on{display:flex}
#qte9 .t{font:900 13px Nunito,sans-serif;letter-spacing:.2em;color:#ffd6f3;text-shadow:0 2px 0 #000}
#qte9 .row{display:flex;gap:9px}
#qte9 .k{width:48px;height:48px;border-radius:10px;display:grid;place-items:center;font:900 22px 'Dela Gothic One',sans-serif;color:#fff;background:#1d1228;border:2px solid #4b2d6b;box-shadow:0 3px 0 #000;transition:transform .08s,background .08s}
#qte9 .k.done{background:#ff7ad9;border-color:#ffd1f1;color:#2a1640}
#qte9 .k.cur{border-color:#fff;transform:scale(1.14);box-shadow:0 0 18px #ff7ad9,0 3px 0 #000}
#qte9 .bar{width:276px;height:6px;background:#0009;border-radius:3px;overflow:hidden}
#qte9 .bar i{display:block;height:100%;background:linear-gradient(90deg,#ff7ad9,#ffd23f)}
#qte9.ok .k{background:#7cff6b;border-color:#e6ffe0;color:#103a0c}
#qte9.bad .k{background:#ff3b30;border-color:#ffd0cc}
#hustle9{position:absolute;left:50%;top:26%;pointer-events:none;display:none;text-align:center;white-space:nowrap;transform:translate(-50%,-50%)}
#hustle9.on{display:block;animation:hustleIn 1.55s cubic-bezier(.2,1.3,.4,1) forwards}
#hustle9 .a{display:block;font:900 36px 'Dela Gothic One',Impact,sans-serif;color:#fff;-webkit-text-stroke:2px #c4120c;paint-order:stroke fill;font-style:italic;transform:skewX(-12deg) translateX(-120px);text-shadow:0 3px 0 #5a0000}
#hustle9 .b{display:block;font:900 96px/0.9 'Dela Gothic One',Impact,sans-serif;color:#ff2a20;-webkit-text-stroke:5px #fff;paint-order:stroke fill;font-style:italic;transform:skewX(-12deg);text-shadow:0 0 26px #ff1a1a,0 7px 0 #5a0000;letter-spacing:.02em}
@keyframes hustleIn{0%{transform:translate(-50%,-50%) scale(2.8);opacity:0}7%{transform:translate(-50%,-50%) scale(.9);opacity:1}12%{transform:translate(-50%,-50%) scale(1.06)}18%{transform:translate(-50%,-50%) scale(1)}80%{transform:translate(-50%,-50%) scale(1.03);opacity:1}100%{transform:translate(-50%,-62%) scale(1.25);opacity:0}}
#tag9{position:absolute;left:50%;top:12%;transform:translateX(-50%);pointer-events:none;display:none;padding:5px 12px;border-radius:8px;background:#000a;border:1px solid #ffffff22;font:800 12px Nunito,sans-serif;color:#fff;letter-spacing:.1em;white-space:nowrap}
`;

/* ---------------- Stand model poses (shared with teammates' Stands; filled in by standforms.js) ---------------- */
const KPOSE = { nr() { }, hustle() { }, bm() { } };
function armSet(a, x, y, z, rx = 0, ry = 0, rz = 0) { a.arm.position.set(a.base.x + x, a.base.y + y, a.base.z + z); a.arm.rotation.set(rx, ry, rz); }

/* ======================= November Rain ======================= */
const NR = {
  bar: null, spraying: false, tickT: 0, act3T: 0, marks: [], ghost: null, ghostT: 0, aim: null,
  keys: [['M1', 'Spray'], ['1', 'Barrier'], ['2', 'Downpour'], ['R', 'Return']],
  ckeys: [['3', 'Drizzle'], ['4', 'Burst']],
  reset() {
    if (this.bar) { const B = this.bar; for (const o of [B.m, B.ring]) if (o.parent) o.parent.remove(o); this.bar = null; }
    this.spraying = false; this.marks.length = 0; this.ghost = null; this.ghostT = 0; this.act3T = 0; this.aim = null;
  },
  rows(cd, mode) {
    if (mode === 'battle') return [['M1', 'Spray (hold)', 0, 1], ['1', this.bar ? `Barrier up · ${this.bar.t.toFixed(1)}s` : 'Water Barrier', cd.bar, 12], ['2', 'Downpour', cd.rain, 8]];
    return [['3', `Drizzle · ${this.marks.length}/4 marks`, cd.csp, 1.5], ['4', 'Burst', cd.cact, 1]];
  },
  battle(dt) {
    const cd = StandCtl.cd;
    if (Input.pressed('Digit1')) { if (this.bar) this.endBarrier(); else if ((cd.bar || 0) <= 0) this.startBarrier(); else Sfx.deny(); }
    if (Input.pressed('Digit2')) { if ((cd.rain || 0) <= 0) this.downpour(); else Sfx.deny(); }
    if (Input.pressed('Digit3')) Sfx.deny();
    this.spraying = Input.mouse.l && !this.bar;
  },
  tick(dt) {
    if (!SK.ctl()) this.spraying = false;
    if (this.act3T > 0) this.act3T -= dt;
    StandCtl.act = this.bar ? 2 : this.act3T > 0 ? 3 : this.spraying ? 1 : 0;
    if (this.spraying) this.spray(dt); else this.aim = null;
    if (this.bar) this.updBarrier(dt);
  },
  always(dt) {
    if (this.bar && !StandCtl.summoned) this.endBarrier(true);
    if (this.ghostT > 0) this.updGhost(dt);
  },
  /* nozzle(), manifest(), ghostHand(), updGhost() and place() come from standforms.js (they need the model) */
  spray(dt) {
    const eye = R.camera.position.clone(), f = Player.forward();
    if ((this.tickT -= dt) <= 0 || !this.aim) {
      this.tickT = 0.1;
      const r = Combat.raycast(eye, f, 13);
      this.aim = r.point.clone();
      for (const g of r.glass) SK.wetGlass(g.i, true);
      if (r.enemy) { SX.run(r.enemy, 'wet', { n: 0.125 }); FX9.splash(r.point, 3, 2); }
      else this.land(r);
      S9.spray();
    }
    FX9.stream(this.nozzle(), this.aim, 3, 19, 0.03, p => { if (Math.random() < 0.35) FX9.splash(p, 2, 1.5); });
  },
  /* water hitting the world: a puddle where it lands (or runs down to) */
  land(r) {
    const p = r.point.clone(), fy = floorUnder(p.clone().add(V3(0, 0.3, 0)));
    if (!r.world) { p.y = floorUnder(p); FX9.puddle(p); return; }
    if (p.y - fy < 0.35) { FX9.puddle(p); return; }
    if (Math.random() < 0.5) { const f = Player.forward(); p.addScaledVector(V3(f.x, 0, f.z).normalize(), -0.3); p.y = floorUnder(p.clone().add(V3(0, 0.3, 0))); FX9.puddle(p, 0.06); }
  },
  startBarrier() {
    const m = new THREE.Mesh(FX9.g().sphere, FX9.waterMat(1)); m.scale.setScalar(0.2); R.scene.add(m);
    const ring = new THREE.Group(); for (let i = 0; i < 28; i++) { const d = new THREE.Mesh(FX.geo.drop, FX.mat('#c8f4ff')); d.scale.setScalar(1.7); ring.add(d); } R.scene.add(ring);
    this.bar = { t: 5, k: 0, m, ring, flat: new Set() };
    this.spraying = false; S9.water(); Sfx.standSummon();
    FX.text(Player.pos.clone().add(V3(0, 1.95, 0)).addScaledVector(StandCtl.fwd(), 3.2), 'ザァァ', '#c8f4ff', 0.42, 1.0);
  },
  updBarrier(dt) {
    const B = this.bar; B.t -= dt; B.k = Math.min(1, B.k + dt * 4.5);
    const c = Player.pos.clone().add(V3(0, 0.95, 0)), R0 = 1.7 * (0.15 + 0.85 * easeOutBack(B.k));
    B.m.position.copy(c); B.m.scale.set(R0, R0 * 0.95, R0);
    const u = B.m.material.uniforms; u.uT.value += dt; u.uA.value = B.t < 0.4 ? Math.max(0, B.t / 0.4) : 1;
    B.ring.position.copy(c);
    B.ring.children.forEach((d, i) => { const a = i / B.ring.children.length * TAU + SK.t * 2.4; d.position.set(Math.cos(a) * R0 * 0.98, Math.sin(a * 3 + SK.t * 4) * 0.7, Math.sin(a) * R0 * 0.98); });
    for (const e of Enemies.list) {
      if (e.dead || B.flat.has(e.id) || Math.abs(e.pos.y - Player.pos.y) > 1.6) continue;
      if (xzDist(e.pos, Player.pos) < 1.7 + e.R) this.flatten(e);
    }
    if (B.t <= 0) this.endBarrier();
  },
  flatten(e) {
    if (this.bar) this.bar.flat.add(e.id);
    SX.run(e, 'flat', {});
    const p = e.pos.clone();
    FX9.splash(p.clone().add(V3(0, 0.6, 0)), 12, 4); FX.ring(p, '#7fd8ff', 2.2, 0.45); S9.splat(p);
    FX.text(e.headPos().add(V3(0, 0.3, 0)), 'ペシャッ', '#c8f4ff', 0.38, 0.9); HUD.hitmark(false);
  },
  endBarrier(silent) {
    const B = this.bar; if (!B) return; this.bar = null;
    if (B.ring.parent) B.ring.parent.remove(B.ring);
    const m = B.m; const e = FX.add(m, 0.3, e => { m.scale.multiplyScalar(1.04); m.material.uniforms.uA.value = Math.max(0, 1 - e.t / 0.3); }); e.own = true;
    if (!silent) { FX9.splash(Player.pos.clone().add(V3(0, 1, 0)), 16, 3.5); S9.splash(); }
    StandCtl.cd.bar = 12;
  },
  /* bullets and fists that hit the barrier get flattened instead of hitting us */
  onDamage(d, from) {
    if (!this.bar) return d;
    let att = null;
    if (from) {
      for (const e of Enemies.list) if (!e.dead && e.pos === from) { att = e; break; }
      if (!att) { let bd = 1.2; for (const e of Enemies.list) { if (e.dead) continue; const dd = xzDist(e.pos, from); if (dd < bd) { bd = dd; att = e; } } }
    }
    if (att && !att.gun && xzDist(att.pos, Player.pos) < 2.8) this.flatten(att);
    else {
      const c = Player.pos.clone().add(V3(0, 1.1, 0));
      const dir = from ? V3(from.x - c.x, rand(-0.3, 0.4), from.z - c.z).normalize() : V3(rand(-1, 1), 0, rand(-1, 1)).normalize();
      FX9.flatBullet(c.addScaledVector(dir, 1.62));
    }
    return 0;
  },
  downpour() {
    const list = Enemies.list.filter(e => !e.dead && e.sx && e.sx.wet > 0.05 && e.pos.distanceTo(Player.pos) < 16);
    if (!list.length) { UI.toast('Nobody is soaked yet. Hold click to spray them first.', '', 2000); Sfx.deny(); return; }
    StandCtl.cd.rain = 8; this.act3T = 0.7;
    for (const e of list) {
      SX.run(e, 'rain', {});
      const p = e.pos.clone(); for (let i = 0; i < 14; i++) FX9.drop(V3(p.x + rand(-0.6, 0.6), p.y + rand(2.6, 3.6), p.z + rand(-0.6, 0.6)), V3(0, -11, 0), 0.28, i === 0 ? q => FX.ring(q, '#5fb6ff', 1.6, 0.4) : null, '#aee9ff');
    }
    S9.water(); FX.ring(Player.pos, '#7fd8ff', 6, 0.7);
    FX.text(Player.pos.clone().add(V3(0, 1.95, 0)).addScaledVector(StandCtl.fwd(), 3.2), 'DOWNPOUR!', '#9fe4ff', 0.42, 1.1);
  },
  /* ---- casing ---- */
  casing() {
    const cd = StandCtl.cd;
    if (Input.pressed('Digit3')) { if ((cd.csp || 0) <= 0) this.drizzle(); else Sfx.deny(); }
    if (Input.pressed('Digit4')) { if ((cd.cact || 0) <= 0) this.burst(); else Sfx.deny(); }
  },
  drizzle() {
    const eye = R.camera.position.clone(), f = Player.forward();
    const r = Combat.raycast(eye, f, 9);
    StandCtl.cd.csp = 1.5;
    this.manifest();
    const nz = this.ghostHand();
    // November Rain will not put water on a person
    if (r.enemy || SK.civOnRay(eye, f, r.t)) {
      FX9.stream(nz, nz.clone().addScaledVector(f, 0.8).add(V3(0, -0.5, 0)), 5, 6, 0.06);
      UI.toast("November Rain won't spray people. Aim at the floor or a display.", '', 2200); StandCtl.cd.csp = 0.6; return;
    }
    let mark;
    if (r.glass.length) {
      let g = r.glass[0], tg = 1e9; for (const q of r.glass) { const t = rayBox(eye, f, q.box, 9); if (t < tg) { tg = t; g = q; } }
      mark = { kind: 'glass', i: g.i, p: eye.clone().addScaledVector(f, tg) }; SK.wetGlass(g.i, true);
      if (this.marks.some(m => m.kind === 'glass' && m.i === g.i)) mark = null;
    } else {
      const p = r.point.clone();
      if (!r.world || p.y - floorUnder(p.clone().add(V3(0, 0.3, 0))) > 0.35) { if (r.world) p.addScaledVector(V3(f.x, 0, f.z).normalize(), -0.3); p.y = floorUnder(p.clone().add(V3(0, 0.3, 0))); }
      mark = { kind: 'floor', p, q: FX9.puddle(p, 0, 0, true) };
    }
    if (mark) { this.marks.push(mark); if (this.marks.length > 4) this.unmark(this.marks.shift()); }
    const to = mark ? mark.p : r.point;
    FX9.stream(nz, to, 12, 11, 0.05, p => FX9.splash(p, 4, 1.8));
    S9.spray(); setTimeout(() => S9.splash(to), 200);
  },
  unmark(m) { if (m.q) FX9.dropPuddle(m.q); },
  burst() {
    if (!this.marks.length) { UI.toast('Nothing to burst. Spray the floor or a display with 3 first.', '', 2000); Sfx.deny(); return; }
    StandCtl.cd.cact = 1;
    const W = World.cur;
    for (const m of this.marks.splice(0)) {
      this.unmark(m);
      if (m.kind === 'floor') { SK.dent(m.p, true); continue; }
      const g = W && W.glass[m.i]; if (!g || !g.alive) continue;
      if (SK.owner()) SK.glassBreak(m.i, SK.me()); else Net.pemit('act', { a: 'sx', op: 'gbreak', g: { i: m.i } });
    }
  }
};

/* ======================= DO the HUSTLE ======================= */
const HU = {
  bar: 0, rage: null, grab: null, run: null, combo: null, climb: null, lowT: 0, act: 0, actT: 0, side: 1, ghostReq: false,
  keys: [['M1', 'Punch'], ['1', 'Chokehold'], ['2', 'T-Charge'], ['3', 'HUSTLE'], ['R', 'Return']],
  ckeys: [['3', 'Climb'], ['4', 'Snatch']],
  reset() { if (this.rage) this.endRage(true); this.grab = null; this.run = null; this.combo = null; if (this.climb) this.climbEnd(); this.lowT = 0; this.bar = 0; this.act = 0; this.actT = 0; },
  rows(cd, mode) {
    if (mode === 'battle') return [['M1', 'Punch', cd.m1, 0.5], ['1', this.grab ? (this.rage ? 'Throw · or combo' : 'Throw') : 'Chokehold', cd.grab, 6], ['2', this.marked().length ? `Contract (${this.marked().length} marked)` : 'T-Charge', cd.run, 9], ['3', this.rage ? 'HUSTLING' : 'DO the HUSTLE', this.rage ? 0 : (100 - this.bar) / 10, 10]];
    return [['3', this.climb ? 'Climbing' : 'Muscle Climb', cd.climb, 12], ['4', 'Snatch (low blame)', cd.steal, 12]];
  },
  extra(el) { const p = Math.floor(this.bar); el.append(h('div', { class: 'muted', style: 'font-size:12px;margin-top:4px;color:#ff8a80' }, this.rage ? 'HUSTLING!' : `HUSTLE bar ${p}%${p >= 100 ? ' · press 3 with your Stand out' : ''}`), h('div', { class: 'cd' }, h('i', { style: `width:${clamp(this.bar, 0, 100)}%;background:linear-gradient(90deg,#ff2a20,#ffd23f)` }))); },
  marked() { return Enemies.list.filter(e => !e.dead && e.sx && e.sx.mark > 0); },
  battle(dt) {
    const cd = StandCtl.cd;
    if (Input.mouse.l && (cd.m1 || 0) <= 0 && !this.grab && !this.combo && !this.run) this.punch();
    if (Input.pressed('Digit1')) {
      if (this.combo) { }
      else if (this.grab) { if (this.rage && this.grab.t < this.grab.dur - 0.1) this.startCombo(); else this.throwIt(); }
      else if ((cd.grab || 0) <= 0) this.startGrab(); else Sfx.deny();
    }
    if (Input.pressed('Digit2')) {
      if (this.marked().length) this.detonate();
      else if (!this.run && (cd.run || 0) <= 0 && !this.grab && !this.combo) this.startRun(); else Sfx.deny();
    }
    if (Input.pressed('Digit3')) {
      if (this.rage) Sfx.deny();
      else if (this.bar >= 100) this.startRage();
      else { UI.toast(`The HUSTLE bar is at ${Math.floor(this.bar)}%. Deal or take more damage first.`, '', 1800); Sfx.deny(); }
    }
  },
  tick(dt) {
    if (this.grab) this.tickGrab(dt);
    if (this.combo) this.tickCombo(dt);
    if (this.run) this.tickRun(dt);
    StandCtl.act = this.combo ? (this.actT > 0 ? this.act : 2) : this.grab ? 2 : this.run ? 4 : this.actT > 0 ? this.act : 0;
  },
  always(dt) {
    let sp = 1, dm = 1;
    if (this.rage) {
      const G = this.rage; G.t -= dt; G.k = Math.min(1, G.k + dt * 4); this.bar = Math.max(0, G.t * 10); sp *= 1.35; dm *= 1.8;
      Player.eye = lerp(1.62, 2.03, G.k); SK.aura(1);
      if ((G.fx -= dt) <= 0) { G.fx = 0.05; FX9.embers(Player.pos, Math.random() < 0.3 ? '#ffd23f' : '#ff3b30', 1, 0.7); }
      if (G.t <= 0 || !StandCtl.summoned) this.endRage();
    }
    if (this.grab) sp *= 0.45;
    if (this.combo) sp *= 0.2;
    // only touch the multipliers while something of ours is changing them (other buffs use them too)
    if (sp !== 1 || dm !== 1 || this._mod) { Player.speedMul = sp; Player.dmgMul = dm; this._mod = sp !== 1 || dm !== 1; }
    if (this.lowT > 0) this.lowT -= dt;
    if (this.actT > 0) { this.actT -= dt; if (this.actT <= 0) this.act = 0; }
    if (this.climb) this.tickClimb(dt);
    if (!StandCtl.summoned) { if (this.grab) this.dropGrab(); if (this.combo) this.combo = null; this.run = null; }
  },
  post(m) {
    if (!m) return;
    const k = this.rage ? this.rage.k : 0;
    m.root.scale.multiplyScalar(1 + 0.25 * k);
    const M = m.M; if (M) for (const [mm, c] of [[M.m1, M.pal[0]], [M.m2, M.pal[1]], [M.m3, M.pal[2]]]) { mm.emissive.set(c).lerp(new THREE.Color('#ff1a0a'), k * (0.6 + 0.3 * Math.sin(SK.t * 12))); }
    if (this.ghostReq) { this.ghostReq = false; FX9.ghost(m.root); }
  },
  place(dt) {
    const S = StandCtl, m = S.model; if (!m) return;
    if (this.grab || this.combo) {
      const f = S.fwd(), r = SK.right(f), tp = Player.pos.clone().addScaledVector(f, this.combo ? 0.7 : 0.35).addScaledVector(r, 0.55); tp.y += 0.1;
      m.root.position.lerp(tp, 1 - Math.exp(-16 * dt)); m.root.rotation.y = Math.atan2(f.x, f.z); m.root.scale.setScalar(Math.min(1, 0.01 + S.t * 6));
    } else S.place(1 - Math.exp(-10 * dt));
  },
  punch() {
    const cd = StandCtl.cd; cd.m1 = this.rage ? 0.33 : 0.5; this.act = 1; this.actT = 0.25; this.side = -this.side;
    Sfx.noise({ type: 'bandpass', freq: 600, sweep: 200, q: 1, gain: 0.32, dur: 0.12 });
    const hits = StandCtl.hitCone(3.2, 0.55, 26, { stun: 0.2, force: 5 });
    for (const e of hits) { Sfx.punch(e.pos); FX.particles(e.chestPos(), 4, FX.geo.spark, FX.mat('#ffd23f', true), 3, 0.2, 4); }
    if (hits.length) Player.kick -= 0.018;
    StandCtl.noise();
  },
  startGrab() {
    const e = SK.front(2.7, 0.5, e => !(e.sx && e.sx.pose && e.sx.pose !== P_RISE));
    if (!e) { StandCtl.cd.grab = 0.8; this.act = 3; this.actT = 0.25; Sfx.whoosh(); return; }
    const dur = this.rage ? 5 : 3;
    this.grab = { e, t: 0, dur };
    SX.run(e, 'grab', { d: dur });
    Sfx.punch(e.pos); S9.creak(); FX.text(e.headPos().add(V3(0, 0.35, 0)), 'GRAB!', '#ff5a4d', 0.34, 0.8);
  },
  holdAt(e, dist, up) {
    const f = StandCtl.fwd(), c = R.camera.position, x = ES.get(e);
    x.hold = { p: V3(c.x + f.x * dist, c.y + 0.12 - 1.52 * (e.hum.cfg.height || 1) + up, c.z + f.z * dist), yaw: Math.atan2(-f.x, -f.z), at: SK.t };
  },
  tickGrab(dt) {
    const G = this.grab, e = G.e; G.t += dt;
    if (e.dead || (!e.remote && e.sx && e.sx.pose !== P_GRAB && G.t > 0.2)) { this.grab = null; StandCtl.cd.grab = 4; return; }
    this.holdAt(e, 1.15, 0);
    if (Math.random() < dt * 3) Sfx.noise({ type: 'bandpass', freq: 500, q: 2, gain: 0.12, dur: 0.2 });
    if (G.t >= G.dur) this.throwIt();
  },
  dropGrab() { const G = this.grab; this.grab = null; if (G && !G.e.dead) SX.run(G.e, 'drop', {}); StandCtl.cd.grab = 4; },
  throwV(k) { const v = Player.forward().multiplyScalar(k); v.y += 2.5; return v; },
  throwAt(e, v, dmg) {
    SX.run(e, 'throw', { v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] });
    if (e.remote) ES.startRag(e, ES.get(e), v, P_THROWN);
    Combat.damageEnemy(e, dmg * Player.dmgMul, { dir: StandCtl.fwd() });
  },
  throwIt() {
    const G = this.grab; if (!G) return; this.grab = null;
    StandCtl.cd.grab = 6; this.act = 3; this.actT = 0.35;
    if (G.e.dead) return;
    this.throwAt(G.e, this.throwV(this.rage ? 17 : 13), 35);
    Sfx.whoosh(); S9.creak(); Player.kick -= 0.03;
  },
  startCombo() {
    const G = this.grab; this.grab = null;
    SX.run(G.e, 'combo', {}); this.combo = { e: G.e, t: 0, step: 0, jolt: 0 }; Sfx.whoosh();
  },
  tickCombo(dt) {
    const C = this.combo, e = C.e; C.t += dt;
    const toss = smooth(clamp(C.t / 0.16, 0, 1)); C.jolt = Math.max(0, C.jolt - dt * 4);
    this.holdAt(e, 1.15 + toss * 0.55 + C.jolt * 0.45, toss * 0.3 + C.jolt * 0.3);
    const steps = [[0.2, 'knee', 40], [0.47, 'punch', 50], [0.74, 'punch', 60]];
    if (C.step < 3 && C.t >= steps[C.step][0] && !e.dead) { const [, kind, dmg] = steps[C.step]; C.step++; this.comboHit(e, kind, dmg); C.jolt = 1; }
    if (C.t >= 0.98 || e.dead) {
      this.combo = null; StandCtl.cd.grab = 6;
      if (!e.dead) { this.throwAt(e, this.throwV(19), 30); FX.text(e.headPos().add(V3(0, 0.5, 0)), 'DO the HUSTLE!', '#ff2a20', 0.4, 1.0); }
      this.act = 3; this.actT = 0.3; this.ghostReq = true; Sfx.punch(e.pos); Player.kick -= 0.04;
    }
  },
  comboHit(e, kind, dmg) {
    this.act = kind === 'knee' ? 7 : 8; this.actT = 0.24;
    Combat.damageEnemy(e, dmg * Player.dmgMul, { dir: StandCtl.fwd() });
    Sfx.punch(e.pos); FX.particles(e.chestPos(), 9, FX.geo.spark, FX.mat('#ffd23f', true), 5, 0.3, 4); FX.blood(e.chestPos(), StandCtl.fwd());
    FX.text(e.headPos().add(V3(rand(-0.3, 0.3), 0.35, 0)), kind === 'knee' ? 'ドゴォ' : 'バキィ', '#ffd23f', 0.38, 0.7);
    this.ghostReq = true; Player.kick -= 0.028;
  },
  startRun() { this.run = { t: 0, dur: this.rage ? 4 : 2, hit: new Set(), rage: !!this.rage }; Sfx.whoosh(); S9.creak(); },
  tickRun(dt) {
    const Rn = this.run; Rn.t += dt;
    const f = StandCtl.fwd();
    for (const e of Enemies.list) {
      if (e.dead || Rn.hit.has(e.id) || Math.abs(e.pos.y - Player.pos.y) > 1.6 || xzDist(e.pos, Player.pos) > 1.45) continue;
      Rn.hit.add(e.id);
      Combat.damageEnemy(e, 12 * Player.dmgMul, { dir: f.clone(), stun: 0.5, push: V3(f.x * 1.6, 0, f.z * 1.6) });
      SX.run(e, 'mark', { r: Rn.rage ? 1 : 0 }); const x = ES.get(e); x.mark = 10; x.markK = Rn.rage ? 1.6 : 1;
      Sfx.punch(e.pos); FX.text(e.headPos().add(V3(0, 0.45, 0)), 'MARKED', '#ff3b30', 0.3, 0.8);
    }
    if ((Rn.st = (Rn.st || 0) - dt) <= 0) { Rn.st = 0.14; Sfx.step(); }
    if (Rn.t >= Rn.dur) { this.run = null; StandCtl.cd.run = 9; }
  },
  detonate() {
    const list = this.marked();
    if (this.run) { this.run = null; StandCtl.cd.run = 9; }
    for (const e of list) { SX.run(e, 'contort', { k: e.sx.markK || 1 }); e.sx.mark = 0; FX.particles(e.chestPos(), 6, FX.geo.chunk, FX.mat('#c8584a'), 2, 0.4, 6); }
    this.act = 5; this.actT = 0.6; S9.creak(); S9.pop(); setTimeout(() => S9.pop(), 90); setTimeout(() => S9.creak(), 160);
    FX.text(Player.pos.clone().add(V3(0, 1.95, 0)).addScaledVector(StandCtl.fwd(), 3.2), 'CONTRACT!', '#ff5a4d', 0.4, 1);
  },
  startRage() {
    this.rage = { t: 10, k: 0, fx: 0 }; this.bar = 100;
    Player.H = 1.75 * 1.25; Player.R = 0.4;
    this.act = 6; this.actT = 0.7;
    // you see the title on screen; teammates see it slammed into the air above you (RemotePlayer.sync)
    SK.hustleTitle(); S9.roar(); Sfx.standSummon();
    FX.ring(Player.pos, '#ff2a2a', 4.5, 0.6); FX.particles(Player.pos.clone().add(V3(0, 1, 0)), 30, FX.geo.spark, FX.mat('#ff3b30', true), 6, 0.6, 2);
  },
  endRage(silent) {
    if (!this.rage) return; this.rage = null; this.bar = 0;
    Player.H = 1.75; Player.R = 0.32; Player.eye = 1.62; Player.speedMul = 1; Player.dmgMul = 1; SK.aura(0);
    const m = StandCtl.model; if (m && m.M) for (const [mm, c] of [[m.M.m1, m.M.pal[0]], [m.M.m2, m.M.pal[1]], [m.M.m3, m.M.pal[2]]]) mm.emissive.set(c);
    if (!silent) UI.toast('The HUSTLE wears off.', '', 1600);
  },
  onDamage(d, from) {
    if (this.grab && from && !this.grab.e.dead) {
      const f = StandCtl.fwd(), to = V3(from.x - Player.pos.x, 0, from.z - Player.pos.z), L = to.length();
      if (L > 2.2 && to.dot(f) / L > 0.35 && Math.random() < 0.7) { const e = this.grab.e; Combat.damageEnemy(e, d * 3, { dir: f.clone().negate(), byMe: false }); FX.blood(e.chestPos(), f.clone().negate()); return 0; }
    }
    if (!this.rage) this.bar = Math.min(100, this.bar + d * 1.3);
    return d;
  },
  preMove(dt, fx, fz, control) {
    if (this.run) { const f = StandCtl.fwd(), s = this.run.rage ? 12.5 : 10; Player.vel.x = f.x * s; Player.vel.z = f.z * s; }
    if (this.climb) this.climbMove(dt, fx, fz, control);
  },
  /* ---- casing ---- */
  casing() {
    const cd = StandCtl.cd;
    if (Input.pressed('Digit3')) { if (this.climb) this.climbEnd(); else if ((cd.climb || 0) <= 0) this.startClimb(); else Sfx.deny(); }
    if (Input.pressed('Digit4')) { if ((cd.steal || 0) <= 0) this.snatch(); else Sfx.deny(); }
  },
  startClimb() { this.climb = { t: 5, wall: false, ceil: false, snd: 0, ph: 0 }; StandCtl.cd.climb = 12; S9.creak(); S9.pop(); },
  climbEnd() {
    if (!this.climb) return; this.climb = null;
    const cf = Player.camFx; cf.roll = 0; cf.pitch = 0;
    const vm = Player.fvm; if (vm) { vm.root.visible = Player.slot === 2; for (const a of [vm.R, vm.L]) { a.arm.scale.set(1, 1, 1); armSet(a, 0, 0, 0); } }
    R.vmOn = Player.slot > 0 || StandCtl.summoned;
  },
  tickClimb(dt) {
    const C = this.climb; C.t -= dt; C.ph += dt;
    if ((C.snd -= dt) <= 0 && (C.wall || C.ceil)) { C.snd = rand(0.22, 0.4); S9.creak(); }
    const cf = Player.camFx;
    cf.roll = damp(cf.roll, C.ceil ? Math.sin(C.ph * 3) * 0.12 + 0.18 : C.wall ? Math.sin(C.ph * 9) * 0.05 : 0, 6, dt);
    cf.pitch = damp(cf.pitch, C.ceil ? -0.12 : 0, 6, dt);
    // our own arms, contracting and bulging as they haul us up
    const vm = Player.fvm;
    if (vm && Player.slot !== 2) {
      vm.root.visible = true; R.vmOn = true;
      const moving = C.wall || C.ceil;
      for (const [a, s] of [[vm.R, 1], [vm.L, -1]]) {
        const ph = C.ph * (moving ? 9 : 3) + (s > 0 ? 0 : Math.PI), reach = Math.max(0, Math.sin(ph));
        armSet(a, -s * 0.02, 0.14 + reach * 0.16 - (1 - Math.min(1, C.ph * 5)) * 0.4, -0.05 - reach * 0.1, 0.5 + reach * 0.4, 0, s * 0.2);
        const b = 1 + Math.max(0, Math.sin(C.ph * 13 + s * 2)) * 0.3; a.arm.scale.set(b, 1, b);
      }
    }
    if (C.t <= 0 || Player.downed || Player.out) this.climbEnd();
  },
  climbMove(dt, fx, fz, control) {
    const C = this.climb, P = Player, boxes = Phys.boxes();
    const sn = Math.sin(P.yaw), cs = Math.cos(P.yaw);
    let wx = fx * cs - fz * sn, wz = -fx * sn - fz * cs; const wl = Math.hypot(wx, wz); if (wl > 1e-3) { wx /= wl; wz /= wl; }
    const above = HU.boxAbove(P, boxes, 0.4);
    if (C.ceil) {
      if (!above || (control && Input.pressed('Space'))) C.ceil = false;
      else { P.vel.y = 2.6; P.onGround = false; return; }
    }
    const dx = wl > 1e-3 ? wx : -sn, dz = wl > 1e-3 ? wz : -cs;
    const wall = wl > 1e-3 && HU.wallAt(P.pos.x + dx * (P.R + 0.14), P.pos.z + dz * (P.R + 0.14), P.pos.y + 0.4, P.pos.y + P.H - 0.15, boxes);
    C.wall = !!wall;
    if (C.wall) {
      P.vel.y = fz < 0 ? -2.6 : 3.6; P.onGround = false;
      if (above && P.pos.y + P.H > above.min.y - 0.1) { C.ceil = true; C.wall = false; }
      return;
    }
    if (above && !P.onGround && P.vel.y > 0 && P.pos.y + P.H > above.min.y - 0.12) { C.ceil = true; P.vel.y = 2.6; }
  },
  boxAbove(P, boxes, gap) {
    const k = P.R * 0.6, top = P.pos.y + P.H;
    for (const b of boxes) { if (P.pos.x + k < b.min.x || P.pos.x - k > b.max.x || P.pos.z + k < b.min.z || P.pos.z - k > b.max.z) continue; if (b.min.y >= top - 0.06 && b.min.y <= top + gap) return b; }
    return null;
  },
  wallAt(x, z, y0, y1, boxes) {
    for (const b of boxes) { if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) continue; if (b.min.y < y1 && b.max.y > y0 && b.max.y > Player.pos.y + 0.45) return b; }
    return null;
  },
  snatch() {
    if (!Heist.active) { UI.toast('Nothing worth snatching here.', '', 1600); Sfx.deny(); return; }
    if (Heist.myCarry()) { UI.toast("You're already carrying something.", '', 1600); Sfx.deny(); return; }
    const eye = R.camera.position.clone(); let best = null, bd = 3.4;
    for (const L of Heist.loot) {
      if (L.state !== 0 || !Heist.accessible(L)) continue;
      const p = L.pos.clone().add(V3(0, 0.15, 0)), d = p.distanceTo(eye);
      if (d < bd && losClear(eye, p)) { bd = d; best = L; }
    }
    if (!best) { UI.toast('Nothing to snatch within reach.', '', 1600); Sfx.deny(); return; }
    StandCtl.cd.steal = 12; this.lowT = 8;
    const r = SK.right(StandCtl.fwd());
    FX9.tendril(eye.clone().add(V3(0, -0.25, 0)).addScaledVector(r, 0.18), best.pos.clone().add(V3(0, 0.15, 0)));
    const i = best.i; setTimeout(() => { if (Heist.active) Heist.request({ a: 'grab', i }); }, 140);
    S9.creak(); S9.pop(); UI.toast('Snatched. Nobody really saw how.', 'gold', 2000);
  },
  vm(dt) {
    const S = StandCtl, vm = S.vm; if (!vm) return;
    const P = Player, t = S.t, intro = clamp(t * 4, 0, 1), sw = P.sway, act = S.act;
    for (const [a, s] of [[vm.R, 1], [vm.L, -1]]) {
      let x = sw.x, y = -sw.y + Math.sin(t * 2.2 + s) * 0.01 - (1 - intro) * 0.4, z = 0, rx = 0, ry = 0, rz = 0;
      if (act === 1 || act === 8) { const k = this.side === s ? Math.sin(clamp(1 - this.actT / 0.25, 0, 1) * Math.PI) : 0; x -= s * k * 0.12; z -= k * 0.45; y += k * 0.06; ry = s * k * 0.3; }
      else if (act === 2) { if (s > 0) { x -= 0.08; y += 0.14 + Math.sin(t * 40) * 0.004; z -= 0.22; rx = 0.4; } else { y -= 0.06; } }
      else if (act === 3) { const k = Math.sin(clamp(1 - this.actT / 0.35, 0, 1) * Math.PI); z -= k * 0.4; y -= k * 0.08; rx = -k * 0.4; }
      else if (act === 4) { x += s * 0.34; y += 0.05; z += 0.12; rz = -s * 0.35; }
      else if (act === 5) { x += s * 0.06; y += 0.14 + Math.sin(t * 34) * 0.012; rx = 0.6; }
      else if (act === 6) { x += s * 0.12; y -= 0.05; rz = -s * 0.25; }
      else if (act === 7) { y -= 0.12; z -= 0.12; rx = -0.3; }
      armSet(a, x, y, z, rx, ry, rz);
    }
    const k = this.rage ? this.rage.k : 0;
    if (vm.M) for (const [mm, c] of [[vm.M.m1, vm.M.pal[0]], [vm.M.m2, vm.M.pal[1]]]) mm.emissive.set(c).lerp(new THREE.Color('#ff1a0a'), k * 0.7);
  }
};

/* ======================= Big Mouth Strikes Again ======================= */
const BM = {
  inv: null, reformT: 0, top: false, lunge: null, barr: null, qte: null, idc: null, dz: null, act: 0, actT: 0, ghosts: null,
  keys: [['M1', 'Stab'], ['1', 'Confetti'], ['2', 'Throat Lunge'], ['3', 'Knife Barrage'], ['R', 'Return']],
  ckeys: [['3', 'Lift ID / Disguise']],
  reset() { this.inv = null; this.reformT = 0; this.lunge = null; this.barr = null; if (this.qte) { this.qte = null; Player.canMove = true; } this.idc = null; this.dz = null; this.act = 0; this.actT = 0; this.ghosts = null; },
  rows(cd, mode) {
    if (mode === 'battle') return [['M1', this.inv ? 'Prismatic Stab' : 'Stab', cd.stab, 0.45], ['1', this.inv ? 'Reform' : 'Confetti (invisible)', cd.inv, 14], ['2', 'Throat Lunge', cd.lunge, 7], ['3', 'Knife Barrage', cd.barr, 9]];
    return [['3', this.dz ? 'Drop disguise' : this.idc ? `Become ${this.idc.name}` : 'Lift an ID (next to someone)', cd.qte, 4]];
  },
  battle(dt) {
    const cd = StandCtl.cd;
    if (Input.mouse.l && (cd.stab || 0) <= 0 && !this.barr && !this.lunge) { if (this.inv) this.prismStab(); else this.stab(); }
    if (Input.pressed('Digit1')) { if (this.inv) this.reform(false); else if ((cd.inv || 0) <= 0) this.vanish(); else Sfx.deny(); }
    if (Input.pressed('Digit2')) { if ((cd.lunge || 0) <= 0 && !this.barr && !this.lunge) this.startLunge(); else Sfx.deny(); }
    if (Input.pressed('Digit3')) { if ((cd.barr || 0) <= 0 && !this.lunge && !this.barr) this.startBarrage(); else Sfx.deny(); }
  },
  tick(dt) {
    if (this.lunge) this.tickLunge(dt);
    if (this.barr) this.tickBarrage(dt);
    StandCtl.act = this.inv ? 4 : this.barr ? 3 : this.lunge ? 2 : this.actT > 0 ? this.act : 0;
  },
  always(dt) {
    if (this.inv) { this.inv.t -= dt; if (this.inv.t <= 0 || !StandCtl.summoned) this.reform(false); }
    if (this.reformT > 0) this.reformT -= dt;
    if (this.actT > 0) { this.actT -= dt; if (this.actT <= 0) this.act = 0; }
    if (this.qte) this.tickQte(dt);
    if (this.dz) {
      this.dz.t -= dt;
      if (Player.masked || Player.maskT > 0) this.dropDisguise('mask');
      else if (Heist.active && Heist.alarm) this.dropDisguise('alarm');
      else if (this.dz.t <= 0) this.dropDisguise('time');
    }
  },
  post(m) { if (m) m.root.visible = !this.inv; },
  place(dt) { StandCtl.place(1 - Math.exp(-10 * dt)); },
  stab() {
    const cd = StandCtl.cd; cd.stab = 0.45; this.act = 1; this.actT = 0.22; S9.swish();
    const e = SK.front(2.6, 0.72); if (!e) return;
    const f = StandCtl.fwd(); Combat.damageEnemy(e, 34 * Player.dmgMul, { dir: f, stun: 0.15 });
    FX.blood(e.chestPos(), f); Sfx.flesh(e.pos); Player.kick -= 0.01; StandCtl.noise();
  },
  vanish() {
    this.inv = { t: 5 }; this.act = 0;
    FX9.confetti(Player.pos, 95, { out: 2.6, up: 1.6 }); S9.confetti(); SK.invisFx(1);
    for (const e of Enemies.list) e.retarget = 0;
    FX.text(Player.pos.clone().add(V3(0, 1.95, 0)).addScaledVector(StandCtl.fwd(), 3.2), 'POP!', '#ff7ad9', 0.4, 0.8);
  },
  reform(top) {
    if (!this.inv) return; this.inv = null; this.reformT = 0.5; this.top = !!top;
    StandCtl.cd.inv = 14; FX9.reform(Player.pos, 85, 0.45, top); S9.confetti(); SK.invisFx(0);
  },
  prismStab() {
    const f = StandCtl.fwd(), e = SK.front(2.9, 0.6);
    this.reform(true); this.act = 5; this.actT = 0.4; StandCtl.cd.stab = 0.6;
    S9.gleam(); S9.swish();
    FX9.slash(R.camera.position.clone().addScaledVector(Player.forward(), 1.1), Player.forward());
    if (!e) return;
    Combat.damageEnemy(e, 120 * Player.dmgMul, { dir: f, stun: 0.4, force: 5 });
    for (let i = 0; i < 2; i++) FX.blood(e.chestPos().add(V3(0, rand(-0.2, 0.2), 0)), f); Sfx.flesh(e.pos); Player.kick -= 0.03;
    FX.text(e.headPos().add(V3(0, 0.35, 0)), 'SHING', '#ffffff', 0.4, 0.8);
  },
  startLunge() {
    const wasInv = !!this.inv; if (wasInv) this.reform(true);
    this.lunge = { t: 0, inv: wasInv, hit: false, dir: StandCtl.fwd() };
    StandCtl.cd.lunge = 7; this.act = 2; this.actT = 0.35; S9.swish(); if (wasInv) S9.gleam();
  },
  tickLunge(dt) {
    const L = this.lunge; L.t += dt;
    if (!L.hit) for (const e of Enemies.list) {
      if (e.dead) continue; const d = e.pos.clone().sub(Player.pos); if (Math.abs(d.y) > 1.6) continue; d.y = 0; const dist = d.length();
      if (dist > 1.5 || (dist > 0.5 && d.normalize().dot(L.dir) < 0.3)) continue;
      L.hit = true;
      Combat.damageEnemy(e, (L.inv ? 85 : 25) * Player.dmgMul, { dir: L.dir.clone(), stun: 0.2 });
      SX.run(e, 'bleed', { d: [+L.dir.x.toFixed(2), +L.dir.z.toFixed(2)] });
      const nk = e.headPos().add(V3(0, -0.2, 0)); FX.blood(nk, L.dir.clone()); FX.blood(nk, V3(0, 1, 0)); Sfx.flesh(e.pos);
      FX.text(e.headPos().add(V3(0, 0.35, 0)), L.inv ? 'GLEAM' : 'SLASH', L.inv ? '#ffffff' : '#ff7ad9', 0.36, 0.8);
      break;
    }
    if (L.t > 0.24 || (L.hit && L.t > 0.12)) this.lunge = null;
  },
  preMove(dt) { if (this.lunge && !this.lunge.hit && this.lunge.t < 0.22) { const d = this.lunge.dir; Player.vel.x = d.x * 15; Player.vel.z = d.z * 15; } },
  startBarrage() {
    if (this.inv) this.reform(false);
    this.barr = { t: 1.3, tick: 0 }; StandCtl.cd.barr = 9;
    FX.text(Player.pos.clone().add(V3(0, 1.95, 0)).addScaledVector(StandCtl.fwd(), 3.2), 'BIG MOUTH!', '#ff7ad9', 0.4, 1);
  },
  tickBarrage(dt) {
    const B = this.barr; B.t -= dt; B.tick += dt;
    if (B.tick > 0.08) {
      B.tick = 0; S9.swish();
      const hits = StandCtl.hitCone(3.0, 0.5, 5, { stun: 0.6 });
      for (const e of hits) FX.particles(e.chestPos(), 2, FX.geo.drop, FX.mat('#8a0f12'), 2, 0.3, 9.8);
    }
    if (B.t <= 0) this.barr = null;
  },
  vm(dt) {
    const S = StandCtl, vm = S.vm; if (!vm) return;
    const P = Player, t = S.t, intro = clamp(t * 4, 0, 1), sw = P.sway, act = S.act;
    const kR = act === 1 || act === 5 ? Math.sin(clamp(1 - this.actT / (act === 5 ? 0.4 : 0.22), 0, 1) * Math.PI) : 0;
    const base = -sw.y + Math.sin(t * 2.2) * 0.01 - (1 - intro) * 0.4;
    let rz = 0, ry = 0.05, rx = 0.12, x = sw.x - 0.03, y = base + 0.02, z = 0;
    if (act === 2) { z = -0.45; y += 0.04; rx = 0; }
    else if (act === 3) { z = -0.2 - Math.abs(Math.sin(t * 50)) * 0.25; x += Math.sin(t * 37) * 0.06; rx = rand(-0.1, 0.1); }
    else { z = -kR * 0.4; x -= kR * 0.06; rx = 0.12 - kR * 0.1; }
    armSet(vm.R, x, y, z, rx, ry, rz);
    armSet(vm.L, sw.x + 0.02, base - 0.1 - (act === 2 ? -0.06 : 0), act === 2 ? -0.25 : 0.04, 0.1, -0.1, 0);
    // the barrage: one arm so fast it looks like many
    if (act === 3) {
      if (!this.ghosts || this.ghosts[0].parent !== vm.root) {
        const gm = new THREE.MeshBasicMaterial({ color: '#ffb8ec', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
        this.ghosts = []; for (let i = 0; i < 5; i++) { const g = vm.R.arm.clone(true); g.traverse(o => { if (o.isMesh) o.material = gm; if (o.isSprite) o.visible = false; }); vm.root.add(g); this.ghosts.push(g); }
      }
      this.ghosts.forEach((g, i) => { const a = (i - 2) * 0.32 + Math.sin(t * 60 + i) * 0.1; g.visible = Math.random() > 0.15; g.position.set(vm.R.base.x - 0.05 + Math.sin(a) * 0.22, vm.R.base.y + y + Math.cos(a * 1.7 + t * 40) * 0.08, vm.R.base.z - Math.abs(Math.sin(t * 50 + i * 1.3)) * 0.32); g.rotation.set(rand(-0.15, 0.15), a * 0.4, a * 0.5); });
    } else if (this.ghosts) for (const g of this.ghosts) g.visible = false;
    // invisible: the arms are barely there, the blade's edge shimmers
    const inv = !!this.inv, op = inv ? 0.14 : 1;
    if (vm.M) for (const mm of [vm.M.m1, vm.M.m2, vm.M.m3]) { mm.transparent = inv || vm.M.opacity < 1; mm.opacity = inv ? op : vm.M.opacity; }
    if (vm.knife) { const pr = inv || act === 5 || (this.lunge && this.lunge.inv); vm.knife.edge.visible = pr; vm.knife.tip.visible = !!(this.lunge && this.lunge.inv) || (inv && Math.sin(t * 6) > 0.6); if (vm.knife.tip.visible) { vm.knife.tip.material.color.copy(PRISM.color); vm.knife.tip.scale.setScalar(0.08 + Math.abs(Math.sin(t * 14)) * 0.05); } for (const mm of vm.knife.mats) { mm.transparent = inv; mm.opacity = inv ? 0.25 : 1; } }
  },
  /* ---- casing ---- */
  casing() {
    if (this.qte) return;
    if (Input.pressed('Digit3')) {
      if (this.dz) this.dropDisguise('manual');
      else if (this.idc) this.disguise();
      else if ((StandCtl.cd.qte || 0) > 0) Sfx.deny();
      else this.tryQte();
    }
  },
  tryQte() {
    const f = StandCtl.fwd(); let best = null, bd = 2.4;
    for (const c of SK.civs()) {
      if (c.state !== 0) continue; const d = c.pos.clone().sub(Player.pos); if (Math.abs(d.y) > 1.2) continue; d.y = 0; const L = d.length();
      if (L > bd || (L > 0.8 && d.normalize().dot(f) < 0.3)) continue; bd = L; best = c;
    }
    if (!best) { UI.toast('Get right next to a bystander first.', '', 1600); Sfx.deny(); return; }
    const keys = []; for (let i = 0; i < 5; i++) keys.push(pick(['W', 'A', 'S', 'D']));
    this.qte = { c: best, keys, i: 0, t: 3.5, T: 3.5 }; Player.canMove = false; Player.vel.x = Player.vel.z = 0;
    SK.qteDraw(this.qte); Sfx.blip(700);
  },
  tickQte(dt) {
    const Q = this.qte; Q.t -= dt;
    if (!SK.casing() || Q.c.state !== 0 || Q.c.pos.distanceTo(Player.pos) > 3.4) return this.qteEnd(false);
    for (const k of ['W', 'A', 'S', 'D']) if (Input.pressed('Key' + k)) {
      if (k === Q.keys[Q.i]) { Q.i++; Sfx.blip(600 + Q.i * 120); if (Q.i >= Q.keys.length) return this.qteEnd(true); }
      else return this.qteEnd(false);
    }
    if (Q.t <= 0) return this.qteEnd(false);
    SK.qteDraw(Q);
  },
  qteEnd(ok) {
    const Q = this.qte; if (!Q) return; this.qte = null; Player.canMove = true; SK.qteDraw(null, ok);
    StandCtl.cd.qte = ok ? 1 : 4;
    const c = Q.c, ci = SK.civs().indexOf(c), name = SK.civName(c);
    if (ok) { this.idc = { look: c.look, seed: c.seed, ci, name }; Sfx.cash(); UI.toast(`You lifted ${name}'s ID. Press 3 to become them.`, 'gold', 3200); }
    else { FX.text(c.headPos().add(V3(0, 0.45, 0)), 'HEY!', '#ff6b5c', 0.42, 1.1); Sfx.deny(); UI.toast(`${name} caught you. They're calling Howler!`, '', 2600); if (ci >= 0) SX.world('bmfail', { c: ci }); }
  },
  disguise() {
    const I = this.idc, c = SK.civs()[I.ci];
    if (!c || c.state === 4 || c.blamed) { this.idc = null; UI.toast(`${I.name} isn't around anymore. Their ID is useless now.`, '', 2200); Sfx.deny(); return; }
    this.dz = { look: I.look, seed: I.seed, ci: I.ci, t: 120, name: I.name }; this.idc = null;
    FX9.confetti(Player.pos, 90, { out: 2.2, up: 1.6 }); setTimeout(() => FX9.reform(Player.pos, 80, 0.5), 260); S9.confetti();
    UI.toast(`You look exactly like ${I.name} now. Anything you do gets pinned on them. Fists are free. 3 to drop it.`, 'gold', 3800);
    HUD.hotbar();
  },
  dropDisguise(why) {
    if (!this.dz) return; const name = this.dz.name; this.dz = null;
    if (Player.slot && Player.weaponsLocked()) Player.holster();
    FX9.confetti(Player.pos, 70, { out: 2, up: 1.4 }); setTimeout(() => FX9.reform(Player.pos, 70, 0.45), 220); S9.confetti();
    if (why === 'blamed') UI.toast(`Security pinned it on the real ${name}. Your cover held, but the disguise is gone.`, 'gold', 3800);
    else if (why === 'time') UI.toast('Your disguise wore off.', '', 2000);
    else if (why === 'alarm') UI.toast('The alarm is up. Your disguise is gone.', '', 2000);
    HUD.hotbar();
  }
};
const KITS = { nr: NR, hustle: HU, bm: BM };
NR.pose = KPOSE.nr; HU.pose = KPOSE.hustle; BM.pose = KPOSE.bm;

/* ---------------- plug the kits into StandCtl ---------------- */
StandCtl.kit = function () { const d = this.def(); return d && d.kit ? KITS[d.kit] : null; };
const _scSetup0 = StandCtl.setup;
StandCtl.setup = function () { _scSetup0.call(this); SK.clear(); };
const _scUpdate0 = StandCtl.update;
StandCtl.update = function (dt) {
  SK.frame(dt);
  const K = this.kit();
  if (!K) { _scUpdate0.call(this, dt); SK.tag(); return; }
  for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= dt;
  const ctl = SK.ctl();
  if (K.always) K.always(dt);
  if (!this.summoned) { if (ctl && SK.casing() && K.casing) K.casing(dt); SK.tag(); return; }
  if (Player.downed || Player.out) { this.desummon(true); SK.tag(); return; }
  if (!this.allowed()) { this.desummon(); SK.tag(); return; }
  this.t += dt;
  if (ctl) K.battle(dt);
  K.tick(dt);
  if (this.model) {
    if (K.place) K.place(dt); else this.place(1 - Math.exp(-10 * dt));
    this.poseModel(this.model, this.act, this.t);
    if (K.post) K.post(this.model);
  }
  if (K.vm) K.vm(dt); else this.animVM(dt);
  SK.tag();
};
const _scPose0 = StandCtl.poseModel;
StandCtl.poseModel = function (m, act, t) { const K = m && m.kit && KITS[m.kit]; if (K && K.pose) return K.pose(m, act, t); return _scPose0.call(this, m, act, t); };
const _scDesummon0 = StandCtl.desummon;
StandCtl.desummon = function (silent) {
  if (this.summoned) {
    if (NR.bar) NR.endBarrier(true);
    if (HU.grab) HU.dropGrab(); HU.combo = null; HU.run = null; if (HU.rage) HU.endRage(true);
    if (BM.inv) BM.reform(false); BM.lunge = null; BM.barr = null;
    if (this.vm && BM.ghosts) BM.ghosts = null;
  }
  return _scDesummon0.call(this, silent);
};
NR.vm = function () {
  const S = StandCtl, vm = S.vm; if (!vm) return;
  const P = Player, t = S.t, intro = clamp(t * 4, 0, 1), sw = P.sway, act = S.act;
  for (const [a, s] of [[vm.R, 1], [vm.L, -1]]) {
    let x = sw.x, y = -sw.y + Math.sin(t * 2.2 + s) * 0.01 - (1 - intro) * 0.4, z = 0, rx = 0, ry = 0, rz = 0;
    if (act === 1) { x -= s * 0.03; y -= 0.07 + Math.sin(t * 55 + s) * 0.006; z -= 0.06; rx = 0.1; ry = s * 0.06; }
    else if (act === 2) { x += s * 0.2; y += 0.13; z += 0.05; rz = -s * 0.55; }
    else if (act === 3) { y += 0.3; z -= 0.08; rx = 0.7; }
    armSet(a, x, y, z, rx, ry, rz);
  }
};

/* ---------------- hooks on the player, HUD and combat ---------------- */
Player.preMove = SK.preMove;
const _playerDamage0 = Player.damage;
Player.damage = function (d, fromPos) {
  if (this.downed || this.out || this.god || !this.enabled || this.protT > 0) return _playerDamage0.call(this, d, fromPos);
  const K = StandCtl.kit();
  if (K && K.onDamage) { d = K.onDamage(d, fromPos); if (d <= 0) return; }
  return _playerDamage0.call(this, d, fromPos);
};
const _playerSelect0 = Player.selectSlot;
Player.selectSlot = function (n, silent) {
  // disguised as a bystander: fists are fair game (it'll be pinned on them)
  if (n === 2 && BM.dz && this.weaponsLocked()) { const s = this.stealth; this.stealth = false; try { _playerSelect0.call(this, n, silent); } finally { this.stealth = s; } return; }
  return _playerSelect0.call(this, n, silent);
};
const _combatDamage0 = Combat.damageEnemy;
Combat.damageEnemy = function (e, d, o = {}) { if (e && !e.dead && o.byMe !== false) SK.onDealt(d); return _combatDamage0.call(this, e, d, o); };
const _hudUpdate0 = HUD.update;
HUD.update = function () { _hudUpdate0.call(this); const K = StandCtl.kit(); if (K && this._sT === 6 && !this.standEl.hidden) SK.panel(this.standEl, K); };
const _hudHotbar0 = HUD.hotbar;
HUD.hotbar = function () {
  const K = StandCtl.kit();
  if (K && StandCtl.summoned) { const hb = $('#hotbar'); hb.innerHTML = ''; for (const [k, n] of K.keys) hb.append(h('div', { class: 'box slot on' }, h('span', { class: 'k' }, k), h('span', { style: 'font-size:12px' }, n))); return; }
  _hudHotbar0.call(this);
  if (K && SK.casing() && K.ckeys) { const hb = $('#hotbar'), col = (RARITY[StandCtl.def().rarity] || RARITY.common).color; for (const [k, n] of K.ckeys) hb.append(h('div', { class: 'box slot' }, h('span', { class: 'k' }, k), h('span', { style: `font-size:11px;font-weight:800;color:${col}` }, n))); }
};

/* ---------------- teammates' kits ---------------- */
const _rpSync0 = RemotePlayer.prototype.sync;
RemotePlayer.prototype.sync = function (pr) {
  _rpSync0.call(this, pr);
  if (!pr || !pr.p) return;
  const X = pr.X && typeof pr.X === 'object' ? pr.X : {}, o = this.X || {}; this.X = X;
  const dzk = Array.isArray(X.dz) ? X.dz.slice(0, 3).join('|') : '';
  if (dzk !== (this._dzk || '')) {
    this._dzk = dzk;
    if (this.dzHum) { R.scene.remove(this.dzHum.root); this.dzHum.dispose(); this.dzHum = null; }
    if (dzk) { this.dzHum = makeCivilian(clamp(+X.dz[1] || 0, 0, 1), X.dz[0] === 'staff' ? 'staff' : 'guest'); if (this.dzHum.phone) this.dzHum.phone.visible = false; R.scene.add(this.dzHum.root); FX9.reform(this.pos, 60, 0.5); }
    FX9.confetti(this.pos, 60); S9.confetti();
  }
  if (X.iv && !o.iv) { FX9.confetti(this.pos, 80); S9.confetti(); }
  if (!X.iv && o.iv) FX9.reform(this.pos, 70, 0.45, !!X.rf);
  if (X.rg && !o.rg) { FX9.hustleSprite(this.pos.clone().add(V3(0, 2.9, 0))); S9.roar(); }
  if (X.bw && !this.water) { this.water = new THREE.Mesh(FX9.g().sphere, FX9.waterMat(1)); R.scene.add(this.water); }
  if (!X.bw && this.water) { R.scene.remove(this.water); this.water.material.dispose(); this.water = null; }
};
const _rpUpdate0 = RemotePlayer.prototype.update;
RemotePlayer.prototype.update = function (dt) {
  _rpUpdate0.call(this, dt);
  const X = this.X; if (!X) return;
  const h = this.hum;
  if (this.st !== 0) { if (this.dzHum) this.dzHum.root.visible = false; if (this.water) this.water.visible = false; this.root.scale.setScalar(1); return; }
  this.root.scale.setScalar(X.rg ? 1.25 : 1);
  if (X.rg) { this.hl.set(true, '#ff2a2a'); if (Math.random() < dt * 14) FX9.embers(this.pos, '#ff3b30', 1, 0.7); }
  if (X.cl) {
    const ph = this.t * 9;
    h.set({ shL: [-2.6 + Math.sin(ph) * 0.5, 0, 0.3], shR: [-2.6 - Math.sin(ph) * 0.5, 0, -0.3], elL: [-0.6], elR: [-0.6], hipL: [-0.8 + Math.sin(ph) * 0.4, 0, 0.3], hipR: [-0.8 - Math.sin(ph) * 0.4, 0, -0.3], kneeL: [1.2], kneeR: [1.2], spine: [0.2, Math.sin(ph * 0.5) * 0.2, 0] });
    if (X.cl === 2) { this.root.position.y = this.pos.y + 1.75 * (X.rg ? 1.25 : 1); this.root.rotation.set(0, this.yaw + Math.PI, Math.PI); }
  }
  if (X.ka === 4) { h.walk(this.t * 16, 1); h.set({ shL: [0, 0, 1.57], shR: [0, 0, -1.57], elL: [0], elR: [0] }); }
  else if (X.ka === 2) h.set({ shR: [-2.1, 0, 0.1], elR: [-0.1], shL: [-0.7, 0, -0.3], elL: [-1.3] });
  if (this.water) {
    this.water.visible = true; this.water.position.set(this.pos.x, this.pos.y + 0.95, this.pos.z); this.water.scale.setScalar(1.7); this.water.material.uniforms.uT.value += dt;
    if (this.stand) this.stand.root.position.set(this.pos.x, this.pos.y + 2.3, this.pos.z);
  }
  if (this.dzHum) {
    this.root.visible = false; const d = this.dzHum; d.root.visible = !X.iv;
    d.root.position.copy(this.pos); d.root.rotation.y = this.yaw + Math.PI; d.resetPose();
    this._dzPh = (this._dzPh || 0) + dt * (2.2 + (this.moving ? 6 : 0)); if (this.moving) d.walk(this._dzPh, 0.8); else d.breathe(this._dzPh);
  }
  if (X.iv) { this.root.visible = false; if (this.stand) this.stand.root.visible = false; }
  const top = !!X.rf; if (h.j.hipL.visible === top) { h.j.hipL.visible = !top; h.j.hipR.visible = !top; }
};
const _rpDispose0 = RemotePlayer.prototype.dispose;
RemotePlayer.prototype.dispose = function () { if (this.dzHum) { R.scene.remove(this.dzHum.root); this.dzHum.dispose(); } if (this.water) R.scene.remove(this.water); return _rpDispose0.call(this); };
