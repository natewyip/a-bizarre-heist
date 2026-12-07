'use strict';
/* =========================================================
   title.js — the title screen: a click-to-start gate, the opening
   (white flash → panel slides in → logo drops → menu springs in →
   menu lights up, each beat with its own synthesized sound), the
   stormy beach behind it where you and your Stand fight Howler
   agents, and the look editor used by CUSTOMIZE and by the story.
   ========================================================= */

/* ---------------- title sounds (all synthesized) ---------------- */
const TSfx = {
  bus: null, amb: null,
  out() {
    if (!Sfx.ctx) return null;
    if (!this.bus) { this.bus = Sfx.ctx.createGain(); this.bus.gain.value = 1; this.bus.connect(Sfx.master); }
    return this.bus;
  },
  // the opening hit: a bright crash and a low boom while the screen is white
  flash() {
    const out = this.out(); if (!out) return;
    Sfx.noise({ type: 'highpass', freq: 2400, sweep: 7000, gain: 0.5, dur: 0.9, attack: 0.004, out });
    Sfx.noise({ type: 'bandpass', freq: 1700, sweep: 420, q: 0.8, gain: 0.38, dur: 0.5, out });
    Sfx.tone({ freq: 125, to: 36, type: 'sine', gain: 0.85, dur: 0.75, out });
    Sfx.tone({ freq: 1568, to: 1480, type: 'triangle', gain: 0.1, dur: 1.2, attack: 0.01, out });
    Sfx.tone({ freq: 2093, to: 1976, type: 'sine', gain: 0.07, dur: 1.4, attack: 0.01, out });
  },
  // the side panel sweeping in
  slide() {
    const out = this.out(); if (!out) return;
    Sfx.noise({ type: 'bandpass', freq: 280, sweep: 2600, q: 1.1, gain: 0.42, dur: 0.42, attack: 0.05, out });
    Sfx.noise({ type: 'lowpass', freq: 240, gain: 0.25, dur: 0.16, delay: 0.4, out });
  },
  // the logo dropping into place: a pop, a sparkle run and a soft landing
  logo() {
    const out = this.out(); if (!out) return;
    Sfx.tone({ freq: 330, to: 990, type: 'sine', gain: 0.22, dur: 0.12, out });
    [1319, 1568, 1976, 2637, 3136].forEach((f, i) => Sfx.tone({ freq: f, type: 'triangle', gain: 0.065, dur: 0.22, delay: 0.05 + i * 0.045, out }));
    Sfx.noise({ type: 'highpass', freq: 6000, gain: 0.1, dur: 0.35, delay: 0.05, out });
    Sfx.noise({ type: 'lowpass', freq: 300, gain: 0.3, dur: 0.12, delay: 0.17, out });
  },
  // each menu entry springing in
  item(i) {
    const out = this.out(); if (!out) return;
    Sfx.noise({ type: 'bandpass', freq: 900, sweep: 3800, q: 1.4, gain: 0.2, dur: 0.14, out });
    Sfx.tone({ freq: 660 + i * 130, type: 'triangle', gain: 0.055, dur: 0.06, delay: 0.1, out });
  },
  // the menu lighting up
  lit() { const out = this.out(); if (!out) return; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => Sfx.tone({ freq: f, type: 'sine', gain: 0.045, dur: 1.1, attack: 0.06, delay: i * 0.03, out })); },
  confirm() {
    const out = this.out(); if (!out) return;
    Sfx.tone({ freq: 880, to: 1320, type: 'triangle', gain: 0.1, dur: 0.12, out });
    Sfx.tone({ freq: 1320, type: 'sine', gain: 0.07, dur: 0.25, delay: 0.08, out });
    Sfx.noise({ type: 'bandpass', freq: 2000, sweep: 5000, q: 1, gain: 0.14, dur: 0.2, out });
  },
  thunder(delay = 0, k = 1) {
    const out = this.out(); if (!out) return;
    Sfx.noise({ type: 'lowpass', freq: 900, sweep: 90, gain: 0.45 * k, dur: 1.5, attack: 0.03, delay, rate: 0.6, out });
    Sfx.noise({ type: 'lowpass', freq: 240, gain: 0.35 * k, dur: 1.2, attack: 0.15, delay: delay + 0.15, rate: 0.5, out });
    Sfx.tone({ freq: 48, to: 28, gain: 0.3 * k, dur: 1.4, attack: 0.08, delay, out });
  },
  // the fight, kept well under the menu sounds
  punch(k = 1) { const out = this.out(); if (!out) return; Sfx.noise({ type: 'lowpass', freq: 650, gain: 0.3 * k, dur: 0.09, out }); Sfx.tone({ freq: 95, to: 45, gain: 0.24 * k, dur: 0.09, out }); },
  swing() { const out = this.out(); if (!out) return; Sfx.noise({ type: 'bandpass', freq: 500, sweep: 1900, q: 1.5, gain: 0.12, dur: 0.18, out }); },
  gun(kind) {
    const out = this.out(); if (!out) return;
    if (kind === 'shotgun') { Sfx.noise({ type: 'lowpass', freq: 1500, sweep: 200, gain: 0.3, dur: 0.38, out }); Sfx.tone({ freq: 70, to: 30, gain: 0.26, dur: 0.25, out }); }
    else { Sfx.noise({ type: 'lowpass', freq: 2800, sweep: 400, gain: 0.24, dur: 0.16, out }); Sfx.tone({ freq: 120, to: 45, gain: 0.18, dur: 0.1, out }); }
    Sfx.noise({ type: 'bandpass', freq: 3200, sweep: 900, q: 4, gain: 0.05, dur: 0.12, delay: 0.09, out });
  },
  // rain, wind and the odd droplet
  ambience(on) {
    if (this.amb) { this.amb.stop(); this.amb = null; }
    if (!on || !Sfx.ctx) return;
    const C = Sfx.ctx, g = C.createGain(); g.gain.value = 0; g.connect(this.out());
    g.gain.linearRampToValueAtTime(1, C.currentTime + 1.2);
    const nodes = [];
    const loop = (rate, type, freq, q, gain) => {
      const s = C.createBufferSource(); s.buffer = Sfx.noiseBuf; s.loop = true; s.playbackRate.value = rate;
      const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const gg = C.createGain(); gg.gain.value = gain;
      s.connect(f); f.connect(gg); gg.connect(g); s.start(); nodes.push(s); return f;
    };
    loop(1, 'bandpass', 2600, 0.5, 0.065);
    loop(0.8, 'highpass', 5200, 0.6, 0.02);
    const wind = loop(0.35, 'lowpass', 380, 0.9, 0.055);
    const lfo = C.createOscillator(); lfo.frequency.value = 0.13; const lg = C.createGain(); lg.gain.value = 150; lfo.connect(lg); lg.connect(wind.frequency); lfo.start(); nodes.push(lfo);
    let alive = true;
    const drop = () => { if (!alive) return; Sfx.tone({ freq: rand(1800, 3600), to: rand(900, 1500), type: 'sine', gain: rand(0.006, 0.016), dur: 0.04, out: g }); setTimeout(drop, rand(90, 280)); };
    drop();
    this.amb = { stop: () => { alive = false; const t = C.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.6); setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) { } }); g.disconnect(); }, 700); } };
  }
};

/* ---------------- the stormy beach behind the menu ---------------- */
// where everyone stands (x, z on the sand); the camera looks past your left shoulder
const TITLE_LAYOUT = {
  cam: { pos: [0.62, 1.62, 2.85], look: [-0.6, 1.9, -3.0] },
  you: [0.85, 1.2], foe: [-0.35, -0.75], gunner: [-3.6, -7.5], heavy: [-1.6, -11],
  flyer: [-1.25, 2.5, -2.9]
};
function buildTitleWorld() {
  const L = TITLE_LAYOUT;
  const W = newWorld({ bg: '#a3a283', kind: 'title' });
  const S = W.scene;
  S.fog = new THREE.FogExp2('#a6a585', 0.043);
  // stormy sky
  const skyTex = Tex.make(512, 256, (g, w, hh) => {
    const gr = g.createLinearGradient(0, 0, 0, hh);
    gr.addColorStop(0, '#4f5743'); gr.addColorStop(0.3, '#727861'); gr.addColorStop(0.47, '#a8a888'); gr.addColorStop(0.53, '#b9b693'); gr.addColorStop(1, '#a6a37f');
    g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    const rr = mulberry32(77);
    for (let i = 0; i < 70; i++) {
      const x = rr() * w, y = 18 + rr() * 100, rx = 30 + rr() * 70, ry = 8 + rr() * 16;
      g.globalAlpha = 0.08 + rr() * 0.14; g.fillStyle = rr() < 0.6 ? '#3d4434' : '#8e9277';
      for (const dx of [-w, 0, w]) { g.beginPath(); g.ellipse(x + dx, y, rx, ry, 0, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }, { repeat: false });
  skyTex.wrapS = THREE.RepeatWrapping;
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), skyMat); sky.renderOrder = -1; S.add(sky);
  // sand, wet sand, water and foam
  const sandTex = Tex.make(256, 256, (g, w, hh) => { g.fillStyle = '#b8a674'; g.fillRect(0, 0, w, hh); Tex.speckle(g, w, hh, 5000, ['#a89566', '#c8b688', '#ad9a6b', '#d2c194'], 1, 3, 0.55); });
  const sand = addPlane(W, 140, 140, 0, 0, 0, MAT.std('#ffffff', 0.95, 0, { map: Tex.rep(sandTex, 40, 40) }));
  sand.renderOrder = 0;
  const water = new THREE.MeshStandardMaterial({ color: '#7fa69a', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88, envMapIntensity: 1.2 });
  const wet = MAT.std('#8f7f58', 0.35, 0.05);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), water); sea.rotation.x = -Math.PI / 2; sea.rotation.z = 0.5; sea.position.set(-24, 0.025, -26); S.add(sea);
  const shore = new THREE.Mesh(new THREE.PlaneGeometry(61, 3), wet); shore.rotation.x = -Math.PI / 2; shore.rotation.z = 0.5; shore.position.set(-11.5, 0.012, -5.6); shore.receiveShadow = true; S.add(shore);
  const foamM = new THREE.MeshBasicMaterial({ color: '#e7e5d2', transparent: true, opacity: 0.7, fog: true });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(61, 0.25), foamM); foam.rotation.x = -Math.PI / 2; foam.rotation.z = 0.5; foam.position.set(-12.2, 0.03, -6.9); S.add(foam);
  // a tide pool in the foreground, bottom left
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 20), water); pool.rotation.x = -Math.PI / 2; pool.scale.set(1.7, 0.9, 1); pool.position.set(-1.6, 0.02, 1.4); S.add(pool);
  // palms fading into the haze
  [[-3.6, -7.5, 6.5, 3], [-6.5, -11, 7, 5], [-1.2, -14, 7.5, 7], [2.8, -13, 6, 9], [-9.5, -6.5, 6, 11], [5, -17, 8, 13], [-12, -15, 7, 17], [0.8, -21, 8, 19], [-4.8, -20, 7.5, 23], [7.5, -24, 8, 29]].forEach(([x, z, hgt, seed]) => palm(W, x, z, hgt, seed));
  // sandstone blocks far back
  const stoneM = MAT.std('#c4ae76', 0.9);
  [[-3, -26, 5, 6, 4], [3, -30, 7, 9, 5], [-9, -31, 6, 5, 6], [9, -28, 4, 7, 4], [-15, -24, 5, 4, 5], [15, -34, 9, 12, 6]].forEach(([x, z, w, hgt, d], i) => { const b = addBox(W, w, hgt, d, x, 0, z, stoneM, { collide: false }); b.rotation.y = i * 0.37; });
  // a red cliff on the right
  const rockM = new THREE.MeshStandardMaterial({ color: '#9a5646', roughness: 0.95, flatShading: true });
  const cliff = (x, y, z, sx, sy, sz, ry, seed) => {
    const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = Math.sin(vx * 12.9898 + vy * 78.233 + vz * 37.719 + seed * 4.1) * 43758.5453, k = 1 + ((n - Math.floor(n)) - 0.5) * 0.36;
      p.setXYZ(i, vx * k, vy * k, vz * k);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockM); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; S.add(m); return m;
  };
  cliff(6.2, 2.2, -2.5, 2.6, 5.5, 3.6, 0.3, 1); cliff(8.5, 4, -8.5, 4, 8.5, 5, 0.7, 2); cliff(4.6, 0.3, 0.6, 1.4, 1.6, 1.6, 0.2, 3); cliff(11, 6, -16, 5, 11, 6, 1.2, 4);
  // light, with lightning
  const hemi = new THREE.HemisphereLight('#e2e2c6', '#6b5c40', 1.0); S.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d0', 0.95); sun.position.set(-5, 12, 6); sun.target.position.set(0.2, 0, -1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  S.add(sun, sun.target);
  // rain
  const N = 1500, rp = new Float32Array(N * 6), sp = new Float32Array(N);
  const RX = [-7, 9], RY = [0, 9], RZ = [-12, 3.6], slant = 0.18, len = 0.42;
  for (let i = 0; i < N; i++) { const x = rand(RX[0], RX[1]), y = rand(RY[0], RY[1]), z = rand(RZ[0], RZ[1]); rp.set([x, y, z, x + slant * len, y - len, z], i * 6); sp[i] = rand(13, 18); }
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: '#eceedd', transparent: true, opacity: 0.38 }));
  rain.frustumCulled = false; S.add(rain);

  /* ---- the cast ---- */
  const you = makePlayerAvatar(Save.data.ap, {}); shadowAll(you.root, true, true); S.add(you.root);
  const P0 = V3(L.you[0], 0, L.you[1]), A0 = V3(L.foe[0], 0, L.foe[1]);
  you.root.position.copy(P0);
  let stand = null;
  const sid = Save.data.eq && Save.data.eq.stand;
  if (sid && STANDS[sid]) {
    try { stand = makeStand(sid, (Save.data.eq.skins || {})[sid]); if (stand && stand.root) S.add(stand.root); else stand = null; }
    catch (e) { console.warn('title stand', e); stand = null; }
  }
  const foe = makeHowler('brawler', 0.31); foe.root.position.copy(A0); S.add(foe.root);
  const gunner = makeHowler('grunt', 0.77); const gunB = gunToHand(gunner, 'pistol'); gunner.root.position.set(L.gunner[0], 0, L.gunner[1]); S.add(gunner.root);
  const heavy = makeHowler('heavy', 0.12); const gunD = gunToHand(heavy, 'shotgun'); heavy.root.position.set(L.heavy[0], 0, L.heavy[1]); S.add(heavy.root);
  const flyer = makeHowler('grunt', 0.53); S.add(flyer.root);
  W.cast = { you, stand, foe, gunner, heavy, flyer };

  const face = (hum, tx, tz) => { const p = hum.root.position; hum.root.rotation.y = Math.atan2(tx - p.x, tz - p.z); };
  const legs = (hum, k = 1) => { hum.j.hips.position.y = hum.rest.hips.y - 0.05 * k; hum.set({ hipL: [-0.32 * k, 0, 0.1 * k], kneeL: [0.42 * k], hipR: [0.26 * k, 0, -0.1 * k], kneeR: [0.36 * k] }); };
  const rot = (hum, j, x, y = 0, z = 0) => hum.j[j].rotation.set(x, y, z);
  const ramp = (u, a, b) => smooth(clamp((u - a) / (b - a), 0, 1));
  const bump = (u, a, d) => (u >= a && u <= a + d) ? Math.sin(Math.PI * (u - a) / d) : 0;
  const tmp = V3(), tmp2 = V3();
  const CYC = 4.4;
  let prevU = 0, cyc = 0, recoilB = 0, recoilD = 0, flash = 0, nextBolt = 3.5;
  const hitFx = (k) => {
    foe.j.chest.getWorldPosition(tmp); tmp.y += 0.05;
    FX.particles(tmp, 4 + (k > 1 ? 6 : 0), FX.geo.spark, FX.mat('#fff1b0', true), 3 * k, 0.2, 2);
    TSfx.punch(k);
  };
  const shoot = (hum, gun, kind, n) => {
    gun.muzzle.getWorldPosition(tmp);
    you.j.chest.getWorldPosition(tmp2);
    for (let i = 0; i < n; i++) {
      const miss = V3(rand(0.45, 0.9) * (Math.random() < 0.5 ? -1 : 1), rand(0.2, 0.9), rand(-0.3, 0.3));
      const dir = tmp2.clone().add(miss).sub(tmp).normalize();
      FX.tracer(tmp.clone(), tmp.clone().addScaledVector(dir, 22), '#ffe2a0');
    }
    FX.enemyFlash(tmp.clone()); FX.muzzle(tmp.clone(), '#ffb35c');
    TSfx.gun(kind);
  };
  W.updaters.push((dt, t) => {
    const u = t % CYC;
    if (u < prevU) { prevU = -1; cyc++; }
    const ev = at => prevU < at && u >= at;
    const hasStand = !!stand;
    /* ---- you ---- */
    const dodge = ramp(u, 1.18, 1.34) * (1 - ramp(u, 1.55, 1.85));
    const jl = hasStand ? 0 : bump(u, 1.9, 0.18), jr = hasStand ? 0 : bump(u, 2.12, 0.18), cr = bump(u, 2.4, 0.26);
    you.resetPose();
    you.root.position.set(P0.x - dodge * 0.22, 0, P0.z);
    face(you, A0.x, A0.z);
    legs(you, 1 + dodge * 0.4);
    rot(you, 'spine', 0.12 + dodge * 0.18, (jl - jr) * 0.3 - cr * 0.35, -dodge * 0.3);
    rot(you, 'shL', lerp(-0.82, -1.55, jl), 0, lerp(0.2, -0.05, jl)); rot(you, 'elL', lerp(-1.6, -0.1, jl), lerp(-1.35, 0, jl), 0);
    const pr = Math.max(jr, cr);
    rot(you, 'shR', lerp(-0.66, -1.55, pr), 0, lerp(-0.24, 0.05, pr)); rot(you, 'elR', lerp(-1.75, -0.1, pr), lerp(1.3, 0, pr), 0);
    rot(you, 'head', 0.06 - dodge * 0.1, 0, dodge * 0.25);
    you.breathe(t, 1.6);
    /* ---- your Stand: guard, then a barrage ---- */
    const barr = hasStand && u >= 1.85 && u < 2.55;
    if (stand) {
      const pre = ramp(u, 1.7, 1.88) * (1 - ramp(u, 2.6, 3.1));
      const sx = lerp(P0.x, A0.x, 0.3 + pre * 0.22), sz = lerp(P0.z, A0.z, 0.3 + pre * 0.22);
      stand.root.position.set(sx, 0.32 + (STANDS[sid].lift || 0) + Math.sin(t * 2.1) * 0.06, sz);
      if (!stand.hum && stand.idle) stand.idle(t, 1 / 60);
      const sp = stand.root.position; stand.root.rotation.y = Math.atan2(A0.x - sp.x, A0.z - sp.z);
      const m = stand.hum;
      if (m && m.j) {
        m.resetPose();
        if (barr) {
          const ph = t * 34;
          m.set({ shL: [-1.55 + Math.sin(ph) * 0.3, 0, -0.25], elL: [-0.3 - Math.max(0, Math.cos(ph)) * 1.2], shR: [-1.55 + Math.sin(ph + Math.PI) * 0.3, 0, 0.25], elR: [-0.3 - Math.max(0, Math.cos(ph + Math.PI)) * 1.2], spine: [0.15, Math.sin(ph * 0.5) * 0.12, 0] });
        } else {
          const fin = bump(u, 2.5, 0.25);
          m.set({ shL: [-0.82, 0, 0.2], elL: [-1.6, -1.35, 0], shR: [lerp(-0.66, -1.6, fin), 0, lerp(-0.24, 0.05, fin)], elR: [lerp(-1.75, -0.05, fin), lerp(1.3, 0, fin), 0], spine: [0.08, -fin * 0.4, 0] });
        }
        if (m.breathe) m.breathe(t * 1.5, 1);
      }
    }
    if (barr) { const n0 = Math.floor((prevU - 1.85) / 0.075), n1 = Math.floor((u - 1.85) / 0.075); if (n1 > n0 && prevU >= 1.85) hitFx(0.5); }
    if (!hasStand) { if (ev(1.99)) hitFx(0.8); if (ev(2.21)) hitFx(0.8); }
    if (ev(2.53)) hitFx(1.4);
    /* ---- the brawler ---- */
    const wind = ramp(u, 0.95, 1.25) * (1 - ramp(u, 1.28, 1.42)), swing = ramp(u, 1.28, 1.42) * (1 - ramp(u, 1.6, 1.95));
    const stag = ramp(u, 2.53, 2.8) * (1 - ramp(u, 3.35, 4.25));
    const flin = barr ? 0.5 + 0.5 * Math.sin(u * 61) : Math.max(bump(u, 1.99, 0.14), bump(u, 2.21, 0.14));
    foe.resetPose();
    foe.root.position.set(A0.x + (A0.x - P0.x) * 0.16 * stag, 0, A0.z + (A0.z - P0.z) * 0.16 * stag);
    face(foe, P0.x, P0.z);
    legs(foe, 1 - stag * 0.4);
    const bob = Math.sin(t * 5.2) * 0.03;
    foe.j.hips.position.y += bob;
    rot(foe, 'spine', 0.1 - stag * 0.42 - flin * 0.1, lerp(0, -0.5, wind) + swing * 0.55, flin * 0.06);
    rot(foe, 'head', -stag * 0.35 - flin * 0.3, flin * 0.2, 0);
    rot(foe, 'shL', -1.1 + stag * 0.7, 0, 0.3 + stag * 0.5); rot(foe, 'elL', -1.9 + stag * 1.2, -0.6, 0);
    rot(foe, 'shR', lerp(lerp(-0.9, -0.95, wind), -1.45, swing) + stag * 0.6, 0, lerp(lerp(-0.3, -1.25, wind), 0.5, swing) - stag * 0.5);
    rot(foe, 'elR', lerp(lerp(-2.0, -1.2, wind), -0.35, swing) + stag * 1.2, 0.6 * (1 - swing), 0);
    foe.breathe(t, 2);
    if (ev(1.28)) TSfx.swing();
    /* ---- the gunner ---- */
    face(gunner, P0.x, P0.z);
    gunner.resetPose(); legs(gunner, 0.6);
    gunner.root.position.x = L.gunner[0] + Math.sin(t * 0.45) * 0.4;
    recoilB = Math.max(0, recoilB - dt * 6);
    gunner.set({ shR: [-1.55 - recoilB * 0.3, 0, 0], elR: [-recoilB * 0.2], shL: [-1.42, 0, -0.55], elL: [-0.45], head: [0.05, 0, 0] });
    if (ev(0.55) || ev(3.05)) { recoilB = 1; gunner.root.updateMatrixWorld(true); shoot(gunner, gunB, 'pistol', 1); }
    /* ---- the heavy ---- */
    face(heavy, P0.x, P0.z);
    heavy.resetPose(); legs(heavy, 0.5);
    recoilD = Math.max(0, recoilD - dt * 3.5);
    heavy.set({ shR: [-1.3 - recoilD * 0.35, 0, 0.1], elR: [-0.3], shL: [-1.5 - recoilD * 0.3, 0, -0.45], elL: [-0.5], spine: [-recoilD * 0.15, 0, 0] });
    if (cyc % 2 === 1 && ev(3.7)) { recoilD = 1; heavy.root.updateMatrixWorld(true); shoot(heavy, gunD, 'shotgun', 5); }
    /* ---- the one you already sent flying, in slow motion ---- */
    flyer.resetPose();
    flyer.root.position.set(L.flyer[0] + Math.sin(t * 0.13) * 0.35, L.flyer[1] + Math.sin(t * 0.21) * 0.18, L.flyer[2] + Math.sin(t * 0.17) * 0.2);
    flyer.root.rotation.set(-0.55 + Math.sin(t * 0.3) * 0.15, 0.6 + t * 0.12, 0.85 + Math.sin(t * 0.23) * 0.12);
    flyer.set({ shL: [-2.6, 0, 0.7], shR: [-2.3, 0, -0.9], elL: [-0.5], elR: [-0.8], hipL: [0.55, 0, 0.25], hipR: [-0.35, 0, -0.15], kneeL: [1.0], kneeR: [1.25], spine: [-0.45, 0.1, 0.2], head: [-0.5, 0.3, 0] });
    /* ---- weather ---- */
    for (let i = 0; i < N; i++) {
      const o = i * 6; let y = rp[o + 1] - sp[i] * dt, x = rp[o] + sp[i] * slant * dt;
      if (y < RY[0]) { y += RY[1] - RY[0]; x = rand(RX[0], RX[1]); }
      else if (x > RX[1]) x -= RX[1] - RX[0];
      rp[o] = x; rp[o + 1] = y; rp[o + 3] = x + slant * len; rp[o + 4] = y - len;
    }
    rgeo.attributes.position.needsUpdate = true;
    nextBolt -= dt;
    if (nextBolt <= 0) { flash = 1; W.flash2 = t + rand(0.08, 0.16); nextBolt = rand(6, 13); TSfx.thunder(rand(0.35, 1.3), rand(0.7, 1)); }
    if (W.flash2 && t >= W.flash2) { flash = Math.max(flash, 0.8); W.flash2 = 0; }
    flash = Math.max(0, flash - dt * 4.5);
    skyMat.color.setScalar(1 + flash * 0.9);
    hemi.intensity = 1.0 + flash * 1.4;
    /* ---- the camera: handheld drift and a little mouse parallax ---- */
    const c = L.cam, mx = clamp((Input.mouse.x / innerWidth - 0.5) || 0, -0.5, 0.5), my = clamp((Input.mouse.y / innerHeight - 0.5) || 0, -0.5, 0.5);
    W.mx = damp(W.mx || 0, mx, 2, dt); W.my = damp(W.my || 0, my, 2, dt);
    R.camera.position.set(c.pos[0] + Math.sin(t * 0.37) * 0.03 + Math.sin(t * 1.3) * 0.005 + W.mx * 0.08, c.pos[1] + Math.sin(t * 0.53) * 0.02 - W.my * 0.04, c.pos[2] + Math.sin(t * 0.29) * 0.03);
    R.camera.lookAt(c.look[0] + Math.sin(t * 0.31) * 0.05, c.look[1] + Math.sin(t * 0.47) * 0.03, c.look[2]);
    prevU = u;
  });
  W.cam = { pos: V3(...L.cam.pos), look: V3(...L.cam.look) };
  return W;
}

/* ---------------- the title screen itself ---------------- */
const TitleScreen = {
  el: null, phase: 'loading', gateClicked: false, busy: false, W: null, fired: {},
  init() {
    const T = this.el = $('#title'); if (!T) return;
    T.style.setProperty('--tpat', `url("${this.pattern()}")`);
    T.style.setProperty('--tout', this.outline(0.42, '#1a1230'));
    this.drawStar();
    $('#tGate').addEventListener('pointerdown', () => { Sfx.init(); if (this.phase === 'gate') this.begin(); else this.gateClicked = true; });
    addEventListener('keydown', e => {
      if (this.phase === 'gate' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); Sfx.init(); this.begin(); }
      else if (this.phase === 'intro' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) { e.preventDefault(); this.skip(); }
    });
    T.addEventListener('pointerdown', e => { if (this.phase === 'intro' && !e.target.closest('#tGate')) this.skip(); });
    const play = $('#tPlay'), cust = $('#tCustom');
    play.onclick = () => this.play();
    cust.onclick = () => this.customize();
    for (const b of [play, cust]) b.addEventListener('pointerenter', () => { if (this.phase === 'menu' && !this.busy) Sfx.hover(); });
  },
  // the panel's tiled "□ +" pattern
  pattern() {
    const s = "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><g fill='none' stroke='#251a52' stroke-width='2.2' stroke-linecap='square'>" +
      "<rect x='3.5' y='3.5' width='9' height='9'/><path d='M24 3.5v9M19.5 8h9'/><path d='M8 19.5v9M3.5 24h9'/><rect x='19.5' y='19.5' width='9' height='9'/></g></svg>";
    return 'data:image/svg+xml,' + encodeURIComponent(s);
  },
  // a thick dark outline around the comic lettering (in vh so it scales with the text)
  outline(r, c) {
    const a = [];
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.push(`${(Math.cos(t) * r).toFixed(2)}vh ${(Math.sin(t) * r).toFixed(2)}vh 0 ${c}`); }
    a.push(`0 ${(r + 0.3).toFixed(2)}vh 0.5vh rgba(0,0,0,.45)`);
    return a.join(',');
  },
  // a tilted, slightly uneven five-point star behind the name
  drawStar() {
    const outer = [96, 84, 99, 82, 90], inner = [41, 44, 38, 43, 40];
    const pts = r => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + 0.24; const rr = (i % 2 ? inner[i >> 1] : outer[i >> 1]) * r; p.push(`${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`); } return 'M' + p.join('L') + 'Z'; };
    const s1 = $('#tStar'), s2 = $('#tStar2');
    if (s1) s1.setAttribute('d', pts(1));
    if (s2) s2.setAttribute('d', pts(0.82));
  },
  status(s) { const a = $('#titleStatus'), b = $('#tGateStatus'); if (a) a.textContent = s; if (b) b.textContent = s; },
  buildScene() {
    const W = buildTitleWorld();
    Game.setWorld(W, { fovValue: 50 });
    Game.state = 'title';
    Game.mode = { update: dt => { FX.update(dt); FX.tickLight(dt); } };
    UI.eyesSet(1);
    this.W = W;
  },
  ready() {
    if (!this.el) return;
    this.buildScene();
    this.phase = 'gate';
    const p = $('#tGatePress'); if (p) p.textContent = 'CLICK TO START';
    if (this.gateClicked || (Sfx.ctx && Sfx.ctx.state === 'running')) this.begin();
  },
  begin() {
    if (this.phase !== 'gate') return;
    $('#tGate').style.display = 'none';
    TSfx.ambience(true);
    this.runIntro(true);
  },
  // the opening, timed from the click (seconds)
  runIntro(withFlash) {
    this.phase = 'intro'; this.fired = {}; this.skipped = false;
    this.K = withFlash ? { fl: 0, pan: 0.42, logo: 1.15, items: [1.32, 1.6], lit: 3.3 } : { fl: -1, pan: 0, logo: 0.55, items: [0.72, 0.96], lit: 1.7 };
    for (const b of this.items()) { b.classList.remove('lit'); b.disabled = true; }
    const t0 = performance.now();
    const step = now => {
      if (this.phase !== 'intro') return;
      const t = (now - t0) / 1000;
      this.layout(t, true);
      if (t >= this.K.lit) { this.finish(false); return; }
      requestAnimationFrame(step);
    };
    this.layout(0, true);
    requestAnimationFrame(step);
  },
  items() { return [$('#tPlay'), $('#tCustom')]; },
  spring(t, a, k, w) { return t > 1.6 ? 0 : a * Math.exp(-k * t) * Math.cos(w * t); },
  cue(name, t, at, fn) { if (t >= at && !this.fired[name]) { this.fired[name] = true; if (t - at < 0.25) fn(); } },
  layout(t, sounds) {
    const K = this.K, fl = $('#tFlash'), panel = $('#tPanel'), logo = $('#tLogo');
    if (sounds) {
      if (K.fl >= 0) this.cue('fl', t, K.fl, () => TSfx.flash());
      this.cue('pan', t, K.pan, () => TSfx.slide());
      this.cue('logo', t, K.logo, () => TSfx.logo());
      K.items.forEach((at, i) => this.cue('i' + i, t, at, () => TSfx.item(i)));
    }
    // white, then the scene fades up through it
    fl.style.opacity = K.fl < 0 ? 0 : t < 0.26 ? 1 : Math.max(0, 1 - (t - 0.26) / 0.26).toFixed(3);
    // the panel sweeps in from the left
    const pk = clamp((t - K.pan) / 0.62, 0, 1), pe = 1 - Math.pow(1 - pk, 3);
    panel.style.transform = `translateX(${(-102 * (1 - pe)).toFixed(2)}%)`;
    // the logo drops from above and bounces
    const lt = t - K.logo;
    logo.style.opacity = lt < 0 ? 0 : 1;
    logo.style.transform = `translateY(${(lt < 0 ? -45 : this.spring(lt, -45, 6, 10)).toFixed(2)}vh)`;
    // the menu entries spring in from the left, overshoot, and settle
    this.items().forEach((b, i) => {
      const it = t - K.items[i];
      b.style.opacity = it < 0 ? 0 : Math.min(1, it * 7).toFixed(3);
      b.style.transform = `translate(${(it < 0 ? -60 : this.spring(it, -60, 5.5, 9)).toFixed(2)}vh,-50%)`;
    });
  },
  skip() {
    if (this.phase !== 'intro') return;
    this.finish(true);
  },
  finish(skipped) {
    this.phase = 'menu';
    this.layout(99, false);
    for (const b of this.items()) { b.classList.add('lit'); b.disabled = false; }
    if (!skipped) TSfx.lit();
  },
  lockMenu(on) { for (const b of this.items()) { b.disabled = on; b.classList.toggle('lit', !on); } },
  play() {
    if (this.phase !== 'menu' || this.busy) return;
    this.busy = true; TSfx.confirm(); this.lockMenu(true);
    Game.start();
  },
  // hand off to the game: fade the menu away and remove it
  leave() {
    if (this.phase === 'gone') return;
    this.phase = 'gone';
    TSfx.ambience(false);
    const T = this.el; this.W = null;
    if (!T) return;
    T.style.transition = 'opacity .8s'; T.style.opacity = '0'; T.style.pointerEvents = 'none';
    setTimeout(() => T.remove(), 850);
  },
  async customize() {
    if (this.phase !== 'menu' || this.busy) return;
    this.busy = true; TSfx.confirm(); this.lockMenu(true);
    const T = this.el;
    T.style.transition = 'opacity .35s'; T.style.opacity = '0'; T.style.pointerEvents = 'none';
    await UI.fade(true, 380);
    TSfx.ambience(false);
    T.style.visibility = 'hidden';
    this.phase = 'custom';
    try { await Customizer.run({ story: false }); } catch (e) { console.error(e); await UI.fade(true, 200); }
    // back to the beach, and the menu comes in again (no flash this time)
    this.buildScene();
    TSfx.ambience(true);
    T.style.transition = 'none'; T.style.opacity = '1'; T.style.visibility = ''; T.style.pointerEvents = '';
    this.runIntro(false);
    this.busy = false;
    await UI.fade(false, 450);
  }
};

/* ---------------- the look editor ---------------- */
const Customizer = {
  CATS: [
    { g: 'Face', k: 'eyes', n: 'Eyes', kind: 'face' },
    { g: 'Face', k: 'eyeColor', n: 'Eye color', kind: 'color' },
    { g: 'Face', k: 'brows', n: 'Brows', kind: 'face' },
    { g: 'Face', k: 'nose', n: 'Nose', kind: 'face' },
    { g: 'Face', k: 'mouth', n: 'Mouth', kind: 'face' },
    { g: 'Face', k: 'lipColor', n: 'Lip color', kind: 'color' },
    { g: 'Face', k: 'cheeks', n: 'Cheeks', kind: 'face' },
    { g: 'Face', k: 'makeup', n: 'Makeup', kind: 'face' },
    { g: 'Face', k: 'marks', n: 'Marks', kind: 'face' },
    { g: 'Face', k: 'facial', n: 'Facial hair', kind: 'face' },
    { g: 'Face', k: 'glasses', n: 'Glasses', kind: 'text' },
    { g: 'Face', k: 'earrings', n: 'Earrings', kind: 'text', cam: 'mid' },
    { g: 'Hair', k: 'hair', n: 'Style', kind: 'text', cam: 'mid' },
    { g: 'Hair', k: 'hairColor', n: 'Color', kind: 'color', cam: 'mid' },
    { g: 'Body', k: 'body', n: 'Body type', kind: 'text', cam: 'far' },
    { g: 'Body', k: 'skin', n: 'Skin', kind: 'color' }
  ],
  // which part of the 512×256 face texture each thumbnail shows [x, y, w, h]
  CROP: { eyes: [78, 82, 100, 78], brows: [78, 70, 100, 78], makeup: [78, 78, 100, 78], nose: [90, 104, 76, 60], mouth: [90, 130, 76, 60], cheeks: [64, 92, 128, 100], marks: [60, 64, 136, 108], facial: [60, 104, 136, 108] },
  async run(opts = {}) {
    const story = !!opts.story;
    Game.state = 'custom';
    const W = buildCustomRoom();
    Game.setWorld(W, { fovValue: 38 });
    this.W = W; this.story = story;
    this.orig = Object.assign({}, DEFAULT_AP, Save.data.ap || {});
    this.ap = Object.assign({}, this.orig);
    this.hum = null; this.rotY = 0; this.rotT = 0; this.cat = this.CATS[0]; this.look = V3(0, 1.68, 0);
    this.rebuild();
    const cp = this.camPreset('near'); R.camera.position.copy(cp.pos); this.look.copy(cp.look); R.camera.lookAt(this.look);
    Game.mode = { update: dt => this.update(dt) };
    this.bindDrag(true);
    this.buildUI();
    if (story) { UI.eyesSet(0); await UI.eyes(1, 1200); }
    else { UI.eyesSet(1); await UI.fade(false, 450); }
    const how = await new Promise(res => { this.finish = res; });
    this.bindDrag(false);
    const root = $('#custom'); root.hidden = true; root.innerHTML = '';
    this.finish = null;
    if (how === 'save') {
      Save.data.ap = Object.assign({}, this.ap);
      if (story) Save.data.customDone = true;
      Save.write();
      if (Net.setLobby) try { Net.setLobby(); } catch (e) { }
    }
    await UI.fade(true, story ? 700 : 450);
    this.hum = null; this.W = null;
    if (story) await Game.runTutorial();
  },
  rebuild() {
    const W = this.W, old = this.hum;
    const hum = makePlayerAvatar(this.ap, {}); shadowAll(hum.root, true, true);
    if (old) { W.scene.remove(old.root); old.dispose(); }
    hum.root.rotation.y = this.rotY;
    W.scene.add(hum.root); this.hum = hum; this.body = this.ap.body | 0;
  },
  // push the current look onto the avatar (body type needs a fresh model)
  apply() {
    if ((this.ap.body | 0) !== this.body) { this.rebuild(); return; }
    const r = resolveAp(this.ap), hum = this.hum;
    hum.skinMat.color.set(r.skin);
    hum.setFace(apFace(r));
    if (hum.cfg.hair !== r.hair || hum.cfg.hairColor !== r.hairColor) hum.setHair(r.hair, r.hairColor);
    applyFaceAcc(hum, r);
  },
  camPreset(which) {
    const n = innerWidth < 700;
    if (which === 'far') return { pos: V3(n ? 0 : 0.62, n ? 1.6 : 1.2, n ? 4.6 : 3.8), look: V3(n ? 0 : 0.62, n ? 0.7 : 0.97, 0) };
    if (which === 'mid') return { pos: V3(n ? 0 : 0.34, n ? 1.55 : 1.62, n ? 2.4 : 1.75), look: V3(n ? 0 : 0.34, n ? 1.3 : 1.55, 0) };
    return { pos: V3(n ? 0 : 0.2, 1.72, n ? 1.35 : 1.05), look: V3(n ? 0 : 0.2, n ? 1.5 : 1.68, 0) };
  },
  update(dt) {
    const hum = this.hum, W = this.W; if (!hum || !W) return;
    hum.resetPose();
    hum.set({ shL: [0.05, 0, 0.12], shR: [0.05, 0, -0.12], elL: [-0.15], elR: [-0.15], head: [Math.sin(W.t * 0.6) * 0.03, Math.sin(W.t * 0.4) * 0.07, 0] });
    hum.breathe(W.t, 1.2);
    if (!this.drag) this.rotY = damp(this.rotY, this.rotT, 6, dt);
    hum.root.rotation.y = this.rotY;
    const p = this.camPreset(this.cat.cam || (this.cat.kind === 'face' || this.cat.kind === 'color' || this.cat.k === 'glasses' ? 'near' : 'mid'));
    const k = 1 - Math.exp(-4 * dt);
    R.camera.position.lerp(p.pos, k); this.look.lerp(p.look, k); R.camera.lookAt(this.look);
  },
  bindDrag(on) {
    const cv = R.renderer.domElement;
    if (on) {
      this._down = e => { this.drag = true; this.lastX = e.clientX; };
      this._move = e => { if (!this.drag) return; const dx = e.clientX - this.lastX; this.lastX = e.clientX; this.rotY += dx * 0.012; this.rotT = this.rotY; };
      this._up = () => { this.drag = false; };
      cv.addEventListener('pointerdown', this._down); addEventListener('pointermove', this._move); addEventListener('pointerup', this._up);
    } else if (this._down) {
      cv.removeEventListener('pointerdown', this._down); removeEventListener('pointermove', this._move); removeEventListener('pointerup', this._up);
      this._down = this._move = this._up = null; this.drag = false;
    }
  },
  buildUI() {
    const root = $('#custom'); root.hidden = false; root.innerHTML = '';
    const panel = h('div', { class: 'panel box' });
    panel.append(h('div', { class: 'ttl' }, this.story ? 'CLEAN YOURSELF UP' : 'CUSTOMIZE'));
    const cats = h('div', { class: 'cats' });
    let grp = null, last = '';
    this.catBtns = [];
    for (const c of this.CATS) {
      if (c.g !== last) { last = c.g; grp = h('div', { class: 'cgrp' }, h('span', { class: 'cgl' }, c.g.toUpperCase())); cats.append(grp); }
      const b = h('button', { class: 'btn' }, c.n);
      b.onclick = () => { Sfx.click(); this.pick(c); };
      b._cat = c; grp.append(b); this.catBtns.push(b);
    }
    this.optsEl = h('div', { class: 'opts' });
    const rnd = h('button', { class: 'btn' }, 'Randomize');
    rnd.onclick = () => { Sfx.click(); this.randomize(); };
    const done = h('button', { class: 'btn gold' }, this.story ? 'Looking good. Done' : 'Save');
    done.onclick = () => { Sfx.cash(); if (this.finish) this.finish('save'); };
    const foot = h('div', { class: 'foot' }, rnd);
    if (!this.story) { const back = h('button', { class: 'btn' }, 'Cancel'); back.onclick = () => { Sfx.click(); this.ap = Object.assign({}, this.orig); if (this.finish) this.finish('cancel'); }; foot.append(back); }
    foot.append(done);
    panel.append(cats, this.optsEl, foot);
    root.append(panel, h('div', { class: 'note box' }, `${Save.data.username || 'You'} · ${this.story ? 'bathroom mirror' : 'drag to turn'}`));
    this.pick(this.cat);
  },
  pick(c) {
    this.cat = c;
    for (const b of this.catBtns) b.classList.toggle('gold', b._cat === c);
    // turn back to the mirror for anything on the face
    if (c.cam !== 'far' && c.cam !== 'mid') this.rotT = Math.round(this.rotY / TAU) * TAU;
    this.renderOpts();
  },
  renderOpts() {
    const c = this.cat, el = this.optsEl, list = LOOK[c.k], cur = this.ap[c.k] | 0;
    el.innerHTML = '';
    const choose = i => {
      this.ap[c.k] = i;
      // lip colour only shows on painted lips
      if (c.k === 'lipColor' && LOOK.mouth[this.ap.mouth | 0] !== 'Lipstick') this.ap.mouth = LOOK.mouth.indexOf('Lipstick');
      this.apply(); this.renderOpts();
    };
    list.forEach((v, i) => {
      let b;
      if (c.kind === 'color') {
        b = h('button', { class: 'sw' + (i === cur ? ' sel' : ''), style: `background:${v}`, 'aria-label': `${c.n} ${i + 1}`, title: v });
      } else if (c.kind === 'face') {
        b = h('button', { class: 'opt' + (i === cur ? ' sel' : ''), title: v });
        b.append(this.thumb(c.k, i), h('span', {}, v));
      } else {
        const label = c.k === 'body' ? (v === 'Male' ? 'Masculine' : 'Feminine') : v;
        b = h('button', { class: 'opt txt' + (i === cur ? ' sel' : '') }, label);
      }
      b.onclick = () => { Sfx.click(); choose(i); };
      el.append(b);
    });
  },
  // a little picture of your face with one option swapped in
  thumb(k, i) {
    const off = this._off || (this._off = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }));
    const g = off.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    drawFace(g, apFace(resolveAp(Object.assign({}, this.ap, { [k]: i }))), 512, 256);
    const [x, y, w, hh] = this.CROP[k] || [60, 64, 136, 108];
    const dpr = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas');
    c.width = Math.round(72 * dpr); c.height = Math.round(60 * dpr);
    const cg = c.getContext('2d'); cg.imageSmoothingQuality = 'high';
    cg.drawImage(off, x, y, w, hh, 0, 0, c.width, c.height);
    return c;
  },
  randomize() {
    const r = Math.random, ap = {};
    for (const k of Object.keys(LOOK)) ap[k] = (r() * LOOK[k].length) | 0;
    // keep the loud extras rarer so most rolls still look like a person
    if (r() < 0.7) ap.glasses = 0;
    if (r() < 0.7) ap.marks = 0;
    if (r() < 0.6) ap.earrings = 0;
    if (r() < 0.55) ap.makeup = 0;
    if (r() < 0.5) ap.brows = 0;
    if (r() < 0.5) ap.nose = 0;
    if (r() < 0.45) ap.cheeks = 0;
    if (ap.body === 1 && r() < 0.85) ap.facial = 0;
    if (ap.body === 1 && r() < 0.25) ap.mouth = LOOK.mouth.indexOf('Lipstick');
    this.ap = ap;
    this.apply(); this.renderOpts();
  }
};

// boot once every script has run (later files patch the title screen and the renderer)
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => Game.boot(), { once: true }); else Game.boot();
