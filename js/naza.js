'use strict';
/* =========================================================
   naza.js — the NAZA Space Center on the east side of the map
   (visitor center, assembly building, mission control, a real
   launch pad with its rocket), and the people of the moon
   mission: Director Kapule, astronaut Mateo Algo, CaseOh, and
   the Keis. Also the astronaut jacket and pants you can wear.
   ========================================================= */

/* ---------------- textures ---------------- */
function nzTex(w, hh, fn, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh; fn(c.getContext('2d'), w, hh);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
/* the texture cache writes through to Tex._c, so world changes never dispose these shared textures */
const NazaTex = {
  _c: new Proxy({}, {
    get: (o, k) => (typeof k === 'string' && typeof Tex !== 'undefined' && Tex._c) ? Tex._c['nzt_' + k] : o[k],
    set: (o, k, v) => { if (typeof Tex !== 'undefined' && Tex._c) Tex._c['nzt_' + k] = v; else o[k] = v; return true; }
  }),
  /* the NAZA patch: a navy disc, stars, a ringed planet, a comet and the letters */
  logo() {
    return this._c.logo || (this._c.logo = nzTex(256, 256, (g, w) => {
      const c = w / 2, rr = mulberry32(9);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, 126, 0, TAU); g.fill();
      const gr = g.createRadialGradient(c - 30, c - 30, 10, c, c, 122); gr.addColorStop(0, '#1d4fb0'); gr.addColorStop(1, '#0a2466');
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, 120, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; for (let i = 0; i < 34; i++) { const a = rr() * TAU, d = rr() * 108; g.globalAlpha = 0.5 + rr() * 0.5; g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 0.8 + rr() * 1.6, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      // a ringed planet, top right
      const pg = g.createRadialGradient(170, 70, 4, 176, 78, 30); pg.addColorStop(0, '#ffe08a'); pg.addColorStop(1, '#e08a2a');
      g.fillStyle = pg; g.beginPath(); g.arc(176, 78, 26, 0, TAU); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.ellipse(176, 80, 44, 11, -0.35, 0, TAU); g.stroke();
      // a comet streaking up from the bottom left
      const cg = g.createLinearGradient(40, 214, 98, 168); cg.addColorStop(0, 'rgba(255,120,40,0)'); cg.addColorStop(1, 'rgba(255,170,70,1)');
      g.strokeStyle = cg; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 214); g.quadraticCurveTo(70, 196, 98, 168); g.stroke();
      g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(100, 166, 8, 0, TAU); g.fill();
      // the letters
      g.font = "italic 900 70px 'Dela Gothic One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = '#0a2466'; g.strokeText('NAZA', c, c + 10); g.fillStyle = '#ffffff'; g.fillText('NAZA', c, c + 10);
    }));
  },
  flag() {
    return this._c.flag || (this._c.flag = nzTex(96, 60, (g, w, hh) => {
      for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, i * hh / 13, w, hh / 13 + 1); }
      g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, w * 0.42, hh * 7 / 13);
      g.fillStyle = '#ffffff'; for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(4 + k * 6.4 + (r % 2) * 3, 4 + r * 6.2, 1.1, 0, TAU); g.fill(); }
    }));
  },
  suit() {
    return this._c.suit || (this._c.suit = nzTex(256, 256, (g, w) => {
      g.fillStyle = '#eef0f1'; g.fillRect(0, 0, w, w);
      const rr = mulberry32(5);
      for (let i = 0; i < 2600; i++) { g.fillStyle = rr() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.5)'; g.fillRect(rr() * w, rr() * w, 1.4, 1.4); }
      // quilted panels and stitching
      g.strokeStyle = 'rgba(80,90,100,0.16)'; g.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
      g.strokeStyle = 'rgba(80,90,100,0.1)'; g.lineWidth = 1; g.setLineDash([3, 3]);
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64 + 5); g.lineTo(w, i * 64 + 5); g.stroke(); g.beginPath(); g.moveTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32, w); g.stroke(); }
      g.setLineDash([]);
    }, [3, 3]));
  },
  name(t) { return this._c['n' + t] || (this._c['n' + t] = textPatchTex(t, '#1b2748', '#ffffff', 220, 56)); },
  stripes() {
    return this._c.vab || (this._c.vab = nzTex(256, 256, (g, w) => {
      g.fillStyle = '#e9ebe8'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(120,128,136,0.18)' : 'rgba(255,255,255,0.2)'; g.fillRect(i * 16, 0, 16, w); }
      g.strokeStyle = 'rgba(90,96,104,0.35)'; g.lineWidth = 1.5; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, w); g.stroke(); }
      for (let j = 0; j <= 8; j++) { g.beginPath(); g.moveTo(0, j * 32); g.lineTo(w, j * 32); g.stroke(); }
    }));
  },
  vertical(text, color = '#16181c') {
    return this._c['v' + text] || (this._c['v' + text] = nzTex(64, 256, (g, w, hh) => {
      g.fillStyle = color; g.font = "900 56px 'Dela Gothic One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      const n = text.length; for (let i = 0; i < n; i++) g.fillText(text[i], w / 2, hh * (i + 0.5) / n);
    }));
  }
};

/* ---------------- the rocket ---------------- */
function buildNazaRocket(s = 1) {
  const G = new THREE.Group(), add = (geo, mat, x, y, z, p = G) => mesh(geo, mat, p, x * s, y * s, z * s);
  const white = MAT.std('#f2f2ef', 0.42, 0.05), black = MAT.std('#17181a', 0.5, 0.2), metal = MAT.std('#5e636b', 0.3, 0.9), silver = MAT.std('#bfc4ca', 0.28, 0.85), orange = MAT.std('#d8702a', 0.55), glassM = MAT.std('#1a2836', 0.08, 0.7);
  const C = (rt, rb, h, seg = 40, open = false, t0, tl) => new THREE.CylinderGeometry(rt * s, rb * s, h * s, seg, 1, open, t0, tl);
  // core stage
  add(C(2.6, 2.6, 30), white, 0, 18, 0);
  for (const y of [3.6, 19, 32.4]) add(C(2.63, 2.63, 1.1, 40, true), black, 0, y, 0);
  add(C(2.64, 2.64, 7, 20, true, 0, Math.PI / 2), black, 0, 27, 0);
  add(C(2.64, 2.64, 7, 20, true, Math.PI, Math.PI / 2), black, 0, 10, 0);
  // the name down the side
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * s, 10 * s), new THREE.MeshStandardMaterial({ map: NazaTex.vertical('NAZA'), transparent: true, roughness: 0.5 }));
  nm.position.set(0, 18 * s, 2.66 * s); G.add(nm);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(1.4 * s, 40), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.5 }));
  logo.position.set(0, 26.5 * s, 2.66 * s); G.add(logo);
  // interstage and upper stage
  add(C(2.6, 2.6, 2.4), black, 0, 34.2, 0);
  add(C(2.2, 2.6, 1.4), white, 0, 36.1, 0);
  add(C(2.2, 2.2, 9), white, 0, 41.3, 0);
  add(C(2.23, 2.23, 0.6, 40, true), black, 0, 44.2, 0);
  // the capsule, its windows and the escape tower
  const cap = grp(G, 0, 45.8 * s, 0);
  add(C(0.95, 2.2, 3.8, 40), silver, 0, 1.9, 0, cap);
  add(C(0.55, 0.95, 0.8, 24), silver, 0, 4.2, 0, cap);
  for (const a of [-0.35, 0.35]) { const w = mesh(new THREE.CircleGeometry(0.28 * s, 16), glassM, cap, Math.sin(a) * 1.72 * s, 2.0 * s, Math.cos(a) * 1.72 * s); w.rotation.set(-0.35, a, 0); }
  add(C(0.12, 0.12, 5, 8), orange, 0, 7.1, 0, cap);
  for (const a of [0, 1, 2, 3]) { const l = add(C(0.05, 0.05, 3, 6), orange, Math.cos(a * Math.PI / 2) * 0.4, 5.6, Math.sin(a * Math.PI / 2) * 0.4, cap); l.rotation.z = Math.cos(a * Math.PI / 2) * -0.12; l.rotation.x = Math.sin(a * Math.PI / 2) * 0.12; }
  add(new THREE.ConeGeometry(0.3 * s, 1.2 * s, 12), black, 0, 10.2, 0, cap);
  // side boosters
  const boosters = [];
  for (const x of [-3.75, 3.75]) {
    const b = grp(G, x * s, 0, 0); boosters.push(b);
    add(C(1.05, 1.05, 26), white, 0, 16, 0, b);
    add(new THREE.ConeGeometry(1.05 * s, 3.2 * s, 28), black, 0, 30.6, 0, b);
    for (const y of [4.2, 26]) add(C(1.07, 1.07, 0.6, 28, true), black, 0, y, 0, b);
    add(C(0.55, 1.0, 2.2, 20, true), metal, 0, 1.9, 0, b);
    for (const y of [6, 26]) { const st = add(new THREE.BoxGeometry(1.5 * s, 0.3 * s, 0.3 * s), metal, -Math.sign(x) * 1.3, y, 0, b); }
  }
  // the core's engine bells
  for (const [x, z] of [[0, 0], [-1.2, -0.7], [1.2, -0.7], [0, 1.3]]) add(C(0.5, 1.05, 2.3, 20, true), metal, x, 1.95, z);
  add(C(2.3, 2.6, 0.5), black, 0, 3.05, 0);
  G.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { G, cap, boosters, height: 56 * s };
}

/* ---------------- people: shared pieces ---------------- */
const nzGlove = () => MAT.std('#e4e6e9', 0.72);
function nazaSuitOutfit() {
  const sm = NazaTex.suit();
  return [
    { type: 'top', color: '#ffffff', map: sm, sleeves: 'long', collar: 'crew', rough: 0.88 },
    { type: 'pants', color: '#ffffff', map: sm, rough: 0.88, baggy: 0.02, belt: '#cdd1d6' },
    { type: 'shoes', style: 'boot', color: '#e8e9ea', sole: '#52565c' }
  ];
}
/* everything that makes a white jumpsuit a spacesuit: neck ring, chest controls, hoses, patches, wrist rings, backpack */
function suitUp(hum, o = {}) {
  const d = hum.dim, J = hum.j, B = d.B;
  const metal = MAT.std('#8f9bab', 0.32, 0.75), blue = MAT.std('#2f5fb3', 0.4, 0.2), red = MAT.std('#c23a33', 0.45, 0.1), grey = MAT.std('#cdd0d4', 0.55), dark = MAT.std('#2a2d33', 0.5, 0.3), suitM = hum.clothMats[0];
  // a spacesuit has no bare wrists: the forearms are suit all the way down to the gloves
  for (const k of ['elL', 'elR']) for (const c of J[k].children) if (c.isMesh && c.material === hum.skinMat) c.material = suitM;
  // belly
  if (o.belly) {
    const py = 0.32, rr = 0.17 * B * o.belly, z = shellZ(hum, py, 0) - rr * 0.55;
    const bel = mesh(new THREE.SphereGeometry(rr, 28, 20), suitM, J.spine, 0, hum.spineY(py), z); bel.scale.set(1.25, 1.05, 0.95);
    const bel2 = mesh(new THREE.SphereGeometry(rr * 0.9, 24, 16), suitM, J.spine, 0, hum.spineY(0.52), z * 0.92); bel2.scale.set(1.3, 0.95, 0.85);
    hum.belly = bel;
  }
  // the helmet ring at the neck
  const nr = mesh(new THREE.TorusGeometry(0.108 * d.sq + 0.01, 0.019, 10, 36), metal, J.neck, 0, -0.012, 0); nr.rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.118 * d.sq + 0.01, 0.13 * d.sq + 0.012, 0.035, 36, 1, true), blue, J.neck, 0, -0.03, 0);
  // chest control box with switches and a little display
  const cp = onTorso(hum, 0, 0.6, 'top', 0.022), bw = 0.17 * Math.sqrt(B);
  const box = mesh(roundedBox(bw, 0.105, 0.06, 0.014), grey, J.spine, cp.x, cp.y, cp.z + (o.belly ? 0.05 * o.belly : 0)); box.rotation.x = -0.12;
  const disp = mesh(new THREE.PlaneGeometry(bw * 0.4, 0.04), MAT.basic('#7fe0a8'), box, -bw * 0.2, 0.02, 0.031); disp.material.toneMapped = false;
  [['#d33a2c', 0.12], ['#e8b923', 0.22], ['#2f6db5', 0.32]].forEach(([c, x]) => mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10), MAT.std(c, 0.4), box, bw * x, 0.02, 0.034).rotation.x = Math.PI / 2);
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(0.008, 0.016, 0.01), dark, box, -bw * 0.3 + i * bw * 0.13, -0.025, 0.033);
  const knob = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 14), metal, box, bw * 0.28, -0.024, 0.034); knob.rotation.x = Math.PI / 2;
  // red and blue connectors with hoses tucking round to the backpack
  for (const [s, m] of [[1, blue], [-1, red]]) {
    const p0 = onTorso(hum, s * 0.06 * B, 0.48, 'top', 0.02 + (o.belly ? 0.06 * o.belly : 0));
    const c = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 14), m, J.spine, p0.x, p0.y, p0.z); c.rotation.x = Math.PI / 2;
    const p1 = onTorso(hum, s * 0.16 * B, 0.42, 'top', 0.03 + (o.belly ? 0.05 * o.belly : 0)), p2 = V3(s * (0.215 * B + 0.04), hum.spineY(0.5), 0), p3 = onTorsoBack(hum, s * 0.12 * B, 0.6, 0.05);
    cordThrough(J.spine, [p0, p1, p2, p3], 0.011, MAT.std(s > 0 ? '#3a64b8' : '#b8443a', 0.6), 24);
  }
  // NAZA patch on the left chest, the name on the right
  const lp = onTorso(hum, 0.105 * B, 0.8, 'top', 0.006);
  faceOut(mesh(new THREE.CircleGeometry(0.046, 32), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.7 }), J.spine, lp.x, lp.y, lp.z), V3(lp.x * 2.8, 0.12, 1));
  if (o.name) {
    const rp = onTorso(hum, -0.105 * B, 0.83, 'top', 0.006);
    faceOut(mesh(new THREE.PlaneGeometry(0.11, 0.028), new THREE.MeshStandardMaterial({ map: NazaTex.name(o.name), roughness: 0.7 }), J.spine, rp.x, rp.y, rp.z), V3(rp.x * 2.8, 0.12, 1));
  }
  // flag on the right shoulder, NAZA on the left
  const fl = mesh(new THREE.PlaneGeometry(0.075, 0.047), new THREE.MeshStandardMaterial({ map: NazaTex.flag(), roughness: 0.7, side: THREE.DoubleSide }), J.shR, -d.ur * 1.32 - 0.004, -d.ua * 0.22, 0); fl.rotation.y = -Math.PI / 2;
  const sl = mesh(new THREE.CircleGeometry(0.032, 24), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.7 }), J.shL, d.ur * 1.32 + 0.004, -d.ua * 0.22, 0); sl.rotation.y = Math.PI / 2;
  // bearing rings at the wrists and the upper arms, pads on the knees
  for (const k of ['L', 'R']) {
    const w = mesh(new THREE.TorusGeometry(d.fr * 1.32, 0.011, 8, 28), metal, J['el' + k], 0, -d.fa * 0.9, 0); w.rotation.x = Math.PI / 2;
    const wb = mesh(new THREE.CylinderGeometry(d.fr * 1.3, d.fr * 1.3, 0.03, 28, 1, true), blue, J['el' + k], 0, -d.fa * 0.86, 0);
    const u = mesh(new THREE.TorusGeometry(d.ur * 1.36, 0.009, 8, 28), metal, J['sh' + k], 0, -d.ua * 0.08, 0); u.rotation.x = Math.PI / 2;
    const kp = mesh(new THREE.SphereGeometry(d.sr * 1.35, 16, 12), MAT.std('#dfe2e5', 0.75), J['knee' + k], 0, 0.0, d.sr * 0.55); kp.scale.set(1, 1, 0.6);
    mesh(new THREE.CylinderGeometry(d.sr * 1.25, d.sr * 1.15, 0.05, 20, 1, true), metal, J['knee' + k], 0, -d.shin * 0.85, 0);
  }
  // pockets on the thighs
  for (const k of ['L', 'R']) { const pk = mesh(roundedBox(0.09, 0.11, 0.03, 0.01), MAT.std('#e2e4e7', 0.8), J['hip' + k], (k === 'L' ? 1 : -1) * d.tr * 0.7, -d.thigh * 0.45, d.tr * 0.75); pk.rotation.y = (k === 'L' ? 1 : -1) * 0.6; }
  // life-support backpack
  if (o.pack !== false) {
    const bp = onTorsoBack(hum, 0, 0.6, 0);
    const pack = mesh(roundedBox(0.34 * B, 0.5, 0.17, 0.04), MAT.std('#e7e8e9', 0.7), J.spine, 0, bp.y, bp.z - 0.085);
    mesh(roundedBox(0.3 * B, 0.09, 0.02, 0.01), grey, pack, 0, 0.12, -0.09);
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 14), MAT.std('#cfd3d8', 0.4, 0.4), pack, s * 0.12 * B, -0.02, -0.08);
  }
  hum.root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
}
/* a full space helmet: shell, gold visor, neck ring */
function makeSpaceHelmet(o = {}) {
  const G = new THREE.Group();
  const shell = MAT.std('#f1f2f3', 0.35, 0.05), visor = MAT.std(o.clear ? '#9fb6c8' : '#d6a23a', 0.06, 1, { envMapIntensity: 1.6, transparent: !!o.clear, opacity: o.clear ? 0.35 : 1 }), metal = MAT.std('#8f9bab', 0.3, 0.8);
  const sh = mesh(new THREE.SphereGeometry(0.2, 36, 24), shell, G, 0, 0.18, 0); sh.scale.set(1, 1.08, 1.05);
  const vs = mesh(new THREE.SphereGeometry(0.203, 36, 24, -0.95, 1.9, 0.7, 1.25), visor, G, 0, 0.18, 0.004); vs.rotation.y = 0; vs.scale.set(1, 1.08, 1.05);
  const rim = mesh(new THREE.TorusGeometry(0.135, 0.018, 10, 36), metal, G, 0, 0.0, 0); rim.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14), MAT.std('#c9ccd0', 0.5), G, s * 0.19, 0.2, 0.02).rotation.z = Math.PI / 2;
  const lamp = mesh(roundedBox(0.06, 0.04, 0.04, 0.01), MAT.std('#d0d3d7', 0.5), G, 0.13, 0.33, 0.06);
  G.traverse(c => { if (c.isMesh) c.castShadow = true; });
  G.visor = vs;
  return G;
}

/* ---------------- sculpted heads (instead of a plain ball) ---------------- */
const gs3 = (n, x, y, z, w) => Math.exp(-((n.x - x) ** 2 + (n.y - y) ** 2 + (n.z - z) ** 2) / (w * w));
function sculptHead(hum, o) {
  const r = hum.headR * (o.scale || 1.12);
  for (const c of hum.j.head.children) c.visible = false;
  const G = grp(hum.j.head, 0, r * 0.96, r * 0.04);
  const skin = MAT.std(o.skin, o.rough != null ? o.rough : 0.5, 0, { envMapIntensity: 0.8 });
  // the sphere's poles go sideways, under the ears, so their pinched shading never shows on the crown
  const geo = new THREE.SphereGeometry(1, 72, 54).rotateZ(Math.PI / 2), P = geo.attributes.position, n = V3();
  for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(P, i).normalize(); const p = o.shape(n.clone()); P.setXYZ(i, p.x * r, p.y * r, p.z * r); }
  geo.computeVertexNormals();
  const head = mesh(geo, skin, G);
  // a neck wide enough for the head
  mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.72, r * 0.9, 24), skin, hum.j.neck, 0, r * 0.25, r * 0.02);
  const surf = (x, y, z, out = 0) => { const dd = V3(x, y, z).normalize(); return o.shape(dd.clone()).multiplyScalar(r).addScaledVector(dd, out * r); };
  const dir = (x, y, z) => V3(x, y, z).normalize();
  return { G, r, skin, head, surf, dir, hum };
}
/* eyes with lids that can close; returns { lids: [...], set(k) } */
function headEyes(H, o) {
  const { G, r } = H, white = MAT.std('#f0ebe2', 0.18), iris = MAT.std(o.iris || '#2a160c', 0.25), pup = MAT.std('#050403', 0.2);
  const lidM = H.skin, lids = [], balls = [];
  for (const s of [-1, 1]) {
    const dd = H.dir(s * o.x, o.y, 0.93), c = H.surf(s * o.x, o.y, 0.93, -o.sink);
    const piv = grp(G, c.x, c.y, c.z); faceOut(piv, dd.clone().add(V3(s * 0.15, 0, 0)));
    const er = o.size * r;
    mesh(new THREE.SphereGeometry(er, 18, 14), white, piv);
    // iris and pupil sit on the front of the ball (their rims meet the eyeball's surface)
    const ir = mesh(new THREE.SphereGeometry(er * 0.55, 18, 12), iris, piv, 0, 0, er * 0.845); ir.scale.z = 0.33;
    const pp = mesh(new THREE.SphereGeometry(er * 0.27, 12, 8), pup, piv, 0, 0, er * 0.975); pp.scale.z = 0.33;
    const gl = mesh(new THREE.SphereGeometry(er * 0.09, 8, 6), MAT.basic('#ffffff'), piv, er * 0.18, er * 0.2, er * 1.06); gl.material.toneMapped = false;
    // upper lid (a skin dome that tips forward to close) and a lower lid.
    // o.open: how far (radians) the upper lid's edge sits above the eye's centre; o.lower: how far the lower lid's edge sits below it
    const up = grp(piv); mesh(new THREE.SphereGeometry(er * 1.14, 18, 10, 0, TAU, 0, Math.PI / 2), lidM, up); up.rotation.x = -(o.open != null ? o.open : 0.3);
    const lo = grp(piv); mesh(new THREE.SphereGeometry(er * 1.1, 18, 10, 0, TAU, Math.PI / 2, Math.PI / 2), lidM, lo); lo.rotation.x = o.lower != null ? o.lower : 0.55;
    // a crease line over the lid
    const cr = mesh(new THREE.TorusGeometry(er * 1.16, er * 0.08, 6, 18, Math.PI), MAT.std(shade(o.skinHex || '#5a3a27', 0.72), 0.6), piv, 0, er * 0.12, 0); cr.rotation.set(0, 0, 0);
    lids.push({ up, lo, open: up.rotation.x, lower: lo.rotation.x }); balls.push(piv);
  }
  return {
    lids, balls,
    set(k) { for (const l of lids) { l.up.rotation.x = lerp(l.open, Math.PI / 2 + 0.05, k); l.lo.rotation.x = lerp(l.lower, 0.15, k); } }
  };
}

/* ---------------- Mateo Algo: bald, big round puffy face, heavy jowls, a huge pouty upper lip ---------------- */
function algoShape(n) {
  const p = n.clone();
  const low = smooth(clamp((0.25 - n.y) / 1.05, 0, 1));
  p.x *= 1 + 0.24 * low; p.z *= 1 + 0.05 * low;
  let push = 0;
  for (const s of [-1, 1]) {
    push += 0.15 * gs3(n, s * 0.6, -0.2, 0.72, 0.36);   // puffed cheeks
    push += 0.19 * gs3(n, s * 0.8, -0.55, 0.2, 0.42);   // jowls
    push += 0.05 * gs3(n, s * 0.45, 0.45, 0.75, 0.3);   // brow bone
  }
  push += 0.12 * gs3(n, 0, -0.85, 0.45, 0.34);           // double chin
  push += 0.06 * gs3(n, 0, -0.45, 0.88, 0.25);           // the mouth pushes forward
  push -= 0.05 * gs3(n, 0, 0.12, 0.98, 0.18);            // eyes sit in a soft valley
  p.addScaledVector(n, push);
  p.y *= 1.05; p.z *= 0.97;
  if (n.y < -0.82) p.y = lerp(p.y, -0.88, 0.45);
  return p;
}
function makeAlgo() {
  const skin = '#5c3a26';
  const hum = new Humanoid({ skin, body: 'm', bulk: 1.36, chestD: 1.28, chestW: 1.08, arm: 1.25, leg: 1.2, height: 1.0, hair: 'Bald', gloveMat: nzGlove(), face: { eyes: 'Classic', mouth: 'Neutral' }, outfit: nazaSuitOutfit() });
  suitUp(hum, { name: 'M. ALGO', belly: 0.8 });
  const H = sculptHead(hum, { skin, scale: 1.18, rough: 0.4, shape: algoShape });
  const S = H.surf, r = H.r, dark = MAT.std('#1b100a', 0.6);
  hum.eyes = headEyes(H, { x: 0.33, y: 0.15, size: 0.085, sink: 0.04, open: 0.14, lower: 0.42, iris: '#20120a', skinHex: skin });
  // heavy dark brows
  for (const s of [-1, 1]) { const b = mesh(capsule(r * 0.032, r * 0.2, 8), dark, H.G); b.position.copy(S(s * 0.34, 0.36, 0.86, 0.03)); b.rotation.set(0.25, 0, Math.PI / 2 - s * 0.18); b.scale.set(1, 1, 0.7); }
  // a broad flat nose
  limbBetween(H.G, S(0, 0.1, 1, -0.02), S(0, -0.08, 1, 0.07), r * 0.085, H.skin);
  const nb = mesh(new THREE.SphereGeometry(r * 0.16, 20, 16), H.skin, H.G); nb.position.copy(S(0, -0.15, 1, 0.07)); nb.scale.set(1.5, 0.85, 0.9);
  for (const s of [-1, 1]) {
    const w = mesh(new THREE.SphereGeometry(r * 0.11, 16, 12), H.skin, H.G); w.position.copy(S(s * 0.19, -0.18, 0.96, 0.025)); w.scale.set(0.9, 0.85, 0.8);
    const nh = mesh(new THREE.SphereGeometry(r * 0.045, 10, 8), MAT.std('#140906', 0.8), H.G); nh.position.copy(S(s * 0.09, -0.25, 0.97, 0.045)); nh.scale.set(1.2, 0.55, 1);
  }
  // the lips: a huge pouty upper lip, smaller lower lip
  const lipM = MAT.std('#5e3428', 0.38), lipL = MAT.std('#6e3d30', 0.36);
  const ul = grp(H.G); ul.position.copy(S(0, -0.37, 0.93, 0.055)); faceOut(ul, H.dir(0, -0.25, 1));
  const u1 = mesh(capsule(r * 0.115, r * 0.3, 14), lipM, ul); u1.rotation.z = Math.PI / 2; u1.scale.set(1, 1, 1.35);
  for (const s of [-1, 1]) { const u2 = mesh(new THREE.SphereGeometry(r * 0.1, 14, 10), lipM, ul, s * r * 0.08, r * 0.03, r * 0.035); u2.scale.set(1.1, 0.9, 1.1); }
  const ll = grp(H.G); ll.position.copy(S(0, -0.53, 0.86, 0.035)); faceOut(ll, H.dir(0, -0.5, 1));
  const l1 = mesh(capsule(r * 0.08, r * 0.24, 12), lipL, ll); l1.rotation.z = Math.PI / 2; l1.scale.set(1, 1, 1.2);
  const ml = mesh(capsule(r * 0.02, r * 0.36, 6), MAT.std('#1e0c07', 0.7), H.G); ml.position.copy(S(0, -0.46, 0.9, 0.02)); ml.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { const c = mesh(new THREE.SphereGeometry(r * 0.035, 8, 6), MAT.std('#2a140c', 0.7), H.G); c.position.copy(S(s * 0.27, -0.45, 0.86, 0.01)); }
  // talking: the lower lip drops, the upper lip lifts a touch, the mouth line opens into a dark gap
  const ll0 = ll.position.clone(), ul0 = ul.position.clone(), gap = mesh(new THREE.SphereGeometry(r * 0.13, 14, 10), MAT.std('#160604', 0.9), H.G);
  gap.position.copy(S(0, -0.46, 0.88, 0.0)); gap.scale.set(1.5, 0.05, 0.5);
  hum.setMouth = k => { k = clamp(k, 0, 1); ll.position.copy(ll0); ll.position.y -= r * 0.13 * k; ll.position.z -= r * 0.02 * k; ul.position.copy(ul0); ul.position.y += r * 0.02 * k; gap.scale.y = 0.05 + 0.75 * k; ml.visible = k < 0.15; };
  // ears
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(r * 0.21, 16, 12), H.skin, H.G); e.position.copy(S(s * 1, 0.02, -0.12, -0.02)); e.scale.set(0.38, 1, 0.72);
    const ei = mesh(new THREE.SphereGeometry(r * 0.13, 12, 10), MAT.std('#3e2618', 0.6), H.G); ei.position.copy(S(s * 1, 0.02, -0.08, 0.035)); ei.scale.set(0.3, 0.85, 0.6);
  }
  hum.head3 = H; hum.name = 'Mateo Algo';
  return hum;
}

/* ---------------- CaseOh: big, curly red-brown hair, a full beard, two guns ---------------- */
function caseShape(n) {
  const p = n.clone();
  const low = smooth(clamp((0.2 - n.y) / 1.0, 0, 1));
  p.x *= 1 + 0.18 * low; p.z *= 1 + 0.04 * low;
  let push = 0;
  for (const s of [-1, 1]) { push += 0.15 * gs3(n, s * 0.6, -0.18, 0.74, 0.38); push += 0.1 * gs3(n, s * 0.78, -0.5, 0.25, 0.42); push += 0.04 * gs3(n, s * 0.42, 0.45, 0.8, 0.28); }
  push += 0.07 * gs3(n, 0, -0.8, 0.5, 0.36);
  push -= 0.045 * gs3(n, 0, 0.12, 0.98, 0.18);
  p.addScaledVector(n, push); p.y *= 1.03;
  if (n.y < -0.82) p.y = lerp(p.y, -0.86, 0.45);
  return p;
}
function caseGun() {
  const G = new THREE.Group();
  const steel = MAT.std('#c9ced4', 0.22, 1), dark = MAT.std('#1c1d20', 0.4, 0.7), grip = MAT.std('#d0661e', 0.55), gold = MAT.std('#d9a640', 0.3, 1);
  mesh(roundedBox(0.035, 0.05, 0.22, 0.01), steel, G, 0, 0.02, -0.06);
  const bar = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.2, 14), steel, G, 0, 0.035, -0.17); bar.rotation.x = Math.PI / 2;
  const cyl = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 6), dark, G, 0, 0.012, -0.03); cyl.rotation.x = Math.PI / 2;
  const gp = mesh(roundedBox(0.032, 0.11, 0.045, 0.012), grip, G, 0, -0.045, 0.03); gp.rotation.x = 0.28;
  mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 14, Math.PI), dark, G, 0, -0.012, -0.005).rotation.y = Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.006, 0.012, 0.012), gold, G, 0, 0.062, -0.26);
  mesh(new THREE.BoxGeometry(0.004, 0.035, 0.05), gold, G, 0.018, 0.02, -0.07);
  G.traverse(c => { if (c.isMesh) c.castShadow = true; });
  return G;
}
function makeCaseOh(o = {}) {
  const skin = '#ebb995', hairC = '#7a3d1f';
  const hum = new Humanoid({ skin, body: 'm', bulk: 1.55, chestD: 1.42, chestW: 1.14, arm: 1.38, leg: 1.32, height: 1.05, hair: 'Bald', gloveMat: nzGlove(), face: { eyes: 'Classic', mouth: 'Neutral' }, outfit: nazaSuitOutfit() });
  suitUp(hum, { name: 'CASEOH', belly: 1.18 });
  const H = sculptHead(hum, { skin, scale: 1.2, rough: 0.5, shape: caseShape });
  const S = H.surf, r = H.r;
  hum.eyes = headEyes(H, { x: 0.33, y: 0.15, size: 0.095, sink: 0.045, open: 0.3, lower: 0.5, iris: '#5a3a1e', skinHex: skin });
  const browM = MAT.std('#6e3418', 0.8);
  hum.brows = [-1, 1].map(s => { const b = mesh(capsule(r * 0.035, r * 0.2, 8), browM, H.G); b.position.copy(S(s * 0.34, 0.37, 0.86, 0.035)); b.rotation.set(0.25, 0, Math.PI / 2 + s * 0.08); b.scale.set(1, 1, 0.7); b.userData.base = b.rotation.z; return b; });
  // round nose with a little redness
  limbBetween(H.G, S(0, 0.08, 1, -0.02), S(0, -0.08, 1, 0.06), r * 0.075, H.skin);
  const nb = mesh(new THREE.SphereGeometry(r * 0.15, 20, 16), MAT.std('#e6a688', 0.5), H.G); nb.position.copy(S(0, -0.14, 1, 0.07)); nb.scale.set(1.25, 0.95, 0.95);
  for (const s of [-1, 1]) { const w = mesh(new THREE.SphereGeometry(r * 0.09, 14, 10), H.skin, H.G); w.position.copy(S(s * 0.15, -0.17, 0.97, 0.02)); }
  // the mouth opens for yelling: a dark mouth, teeth, a tongue, lips that part
  const mouth = grp(H.G); mouth.position.copy(S(0, -0.41, 0.92, -0.01)); faceOut(mouth, H.dir(0, -0.3, 1));
  const cav = mesh(new THREE.SphereGeometry(r * 0.17, 20, 14), MAT.std('#3a0d0c', 0.8), mouth); cav.scale.set(1.25, 0.2, 0.5);
  const teeth = mesh(roundedBox(r * 0.3, r * 0.06, r * 0.05, r * 0.02), MAT.std('#f4efe4', 0.3), mouth, 0, r * 0.02, r * 0.06);
  const tongue = mesh(new THREE.SphereGeometry(r * 0.1, 12, 8), MAT.std('#c4515a', 0.5), mouth, 0, -r * 0.03, r * 0.02); tongue.scale.set(1.3, 0.45, 1);
  const lipM = MAT.std('#d98a7a', 0.45);
  const up = mesh(capsule(r * 0.045, r * 0.26, 10), lipM, mouth, 0, r * 0.045, r * 0.08); up.rotation.z = Math.PI / 2;
  const lo = mesh(capsule(r * 0.05, r * 0.24, 10), lipM, mouth, 0, -r * 0.04, r * 0.08); lo.rotation.z = Math.PI / 2;
  hum.mouthK = 0;
  hum.setMouth = k => { hum.mouthK = k; cav.scale.y = 0.2 + k * 1.05; lo.position.y = -r * (0.04 + k * 0.2); tongue.position.y = -r * (0.03 + k * 0.12); teeth.visible = k > 0.15; for (const b of hum.brows) b.rotation.z = b.userData.base + (b.position.x > 0 ? -1 : 1) * k * 0.35; };
  hum.setMouth(0);
  // ears
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(r * 0.2, 16, 12), H.skin, H.G); e.position.copy(S(s * 1, 0.02, -0.1, -0.02)); e.scale.set(0.38, 1, 0.72); }
  // beard, mustache and curls: thousands of hairs would be too many, so lots of small instanced tufts
  const rr = mulberry32(404), tuft = new THREE.SphereGeometry(1, 7, 5), curl = new THREE.TorusGeometry(1, 0.45, 5, 9);
  const beardC = ['#8a4622', '#9b5428', '#7a3c1c', '#a85e2e', '#6e3418'], hairCs = ['#7a3a1c', '#8c4826', '#6a321a', '#9a5530', '#5e2c16'];
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V3(), col = new THREE.Color();
  const place = (list, geo, colors, rough) => {
    const im = new THREE.InstancedMesh(geo, MAT.std('#ffffff', rough), list.length);
    list.forEach((t, i) => { q.setFromEuler(new THREE.Euler(rr() * TAU, rr() * TAU, rr() * TAU)); sc.setScalar(t.s); mtx.compose(t.p, q, sc); im.setMatrixAt(i, mtx); col.set(colors[(rr() * colors.length) | 0]); im.setColorAt(i, col); });
    im.castShadow = true; H.G.add(im); return im;
  };
  const beard = [], hair = [], must = [];
  for (let i = 0; i < 900; i++) {
    const u = rr() * 2 - 1, a = rr() * TAU, k = Math.sqrt(1 - u * u), n = V3(Math.cos(a) * k, u, Math.sin(a) * k);
    const ax = Math.abs(n.x);
    const inMouth = ax < 0.3 && n.y > -0.62 && n.y < -0.24 && n.z > 0.6;
    const jaw = n.y < -0.12 && n.z > -0.4 && !inMouth && !(n.y > -0.3 && ax < 0.5 && n.z > 0.75);
    const burns = ax > 0.82 && n.y < 0.3 && n.y > -0.2 && n.z > -0.3 && n.z < 0.45;
    if (jaw || burns) beard.push({ p: S(n.x, n.y, n.z, 0.04 + rr() * 0.03), s: r * (0.075 + rr() * 0.045) });
    const scalp = (n.y > 0.42 && !(n.z > 0.55 && n.y < 0.7)) || (n.y > -0.25 && n.z < -0.15) || (n.y > 0.15 && ax > 0.7 && n.z < 0.35);
    if (scalp && hair.length < 380) hair.push({ p: S(n.x, n.y, n.z, 0.07 + rr() * 0.07), s: r * (0.085 + rr() * 0.05) });
  }
  for (let i = 0; i < 26; i++) { const t = i / 25 * 2 - 1, x = t * 0.34, y = -0.32 - Math.abs(t) ** 2 * 0.1; must.push({ p: S(x, y, 0.94, 0.06), s: r * (0.07 + rr() * 0.02) }); }
  place(beard, tuft, beardC, 0.95); place(must, tuft, beardC, 0.95); place(hair, curl, hairCs, 0.9);
  // a base under the curls so there are no gaps
  const cap = mesh(new THREE.SphereGeometry(r * 1.06, 32, 16, 0, TAU, 0, Math.PI * 0.5), MAT.std(hairC, 0.95), H.G, 0, r * 0.02, -r * 0.06); cap.rotation.x = -0.35;
  // two guns, one in each hand
  hum.guns = [caseGun(), caseGun()];
  hum.j.handR.add(hum.guns[0]); hum.guns[0].position.set(0, -0.08, 0.02); hum.guns[0].rotation.set(-Math.PI / 2, 0, 0);
  hum.j.handL.add(hum.guns[1]); hum.guns[1].position.set(0, -0.08, 0.02); hum.guns[1].rotation.set(-Math.PI / 2, 0, 0);
  if (o.noGuns) hum.guns.forEach(g => g.visible = false);
  hum.head3 = H; hum.name = 'CaseOh';
  return hum;
}

/* ---------------- the Keis: a golden key with a face that talks ---------------- */
function makeKeis(seed = 1) {
  const rr = mulberry32(seed * 77 + 3);
  const root = new THREE.Group(), body = grp(root, 0, 0, 0);
  const tone = 0.9 + rr() * 0.2;
  const gold = MAT.std(new THREE.Color('#e2b33e').multiplyScalar(tone).getStyle(), 0.26, 1, { envMapIntensity: 1.35 });
  const goldD = MAT.std('#b6862a', 0.35, 1, { envMapIntensity: 1.2 });
  const lipM = MAT.std('#d0904a', 0.3, 0.85, { envMapIntensity: 1.2 });
  // the bow: a thick round plate with a real hole near the top
  const sh = new THREE.Shape(); sh.absarc(0, 0, 0.34, 0, TAU, false);
  const hole = new THREE.Path(); hole.absarc(0, 0.235, 0.055, 0, TAU, true); sh.holes.push(hole);
  const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 4, curveSegments: 56 }); bg.translate(0, 0, -0.035);
  const bowG = grp(body, 0, 1.36, 0);
  mesh(bg, gold, bowG);
  const rim = mesh(new THREE.TorusGeometry(0.335, 0.018, 10, 64), goldD, bowG); rim.position.z = 0.0;
  const hr = mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 24), goldD, bowG, 0, 0.235, 0.05);
  // the face
  const F = grp(bowG, 0, -0.03, 0.058);
  const eyeW = MAT.std('#f6f1e4', 0.2), eyeP = MAT.std('#0b0806', 0.2);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = grp(F, s * 0.1, 0.075, 0);
    const w = mesh(new THREE.SphereGeometry(0.052, 20, 14), eyeW, e); w.scale.set(1.15, 0.85, 0.42);
    const p = mesh(new THREE.SphereGeometry(0.024, 12, 10), eyeP, e, s * -0.008, -0.004, 0.019); p.scale.z = 0.4;
    const lid = mesh(new THREE.SphereGeometry(0.058, 18, 10, 0, TAU, 0, Math.PI / 2), gold, e); lid.rotation.x = 0.55; lid.scale.set(1.15, 0.85, 0.5);
    const brow = mesh(capsule(0.012, 0.075, 6), goldD, e, 0, 0.06, 0.012); brow.rotation.z = Math.PI / 2 + s * 0.35;
    eyes.push({ e, p, lid });
  }
  // nose
  const nose = mesh(new THREE.SphereGeometry(0.045, 16, 12), gold, F, 0, -0.02, 0.02); nose.scale.set(1.1, 0.9, 0.7);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.012, 8, 6), MAT.std('#3a2408', 0.6, 0.5), F, s * 0.02, -0.045, 0.035).scale.set(1.2, 0.6, 0.6);
  // the big lips and the dark mouth between them
  const M = grp(F, 0, -0.14, 0.004);
  const cav = mesh(new THREE.SphereGeometry(0.075, 18, 12), MAT.std('#200d02', 0.7), M); cav.scale.set(1.4, 0.15, 0.35);
  const teeth = mesh(roundedBox(0.11, 0.022, 0.02, 0.008), MAT.std('#fbf6e6', 0.3), M, 0, 0.012, 0.012);
  const upper = grp(M, 0, 0.022, 0.018), lower = grp(M, 0, -0.022, 0.018);
  const u = mesh(capsule(0.032, 0.11, 12), lipM, upper); u.rotation.z = Math.PI / 2; u.scale.set(1, 1, 0.8);
  for (const s of [-1, 1]) { const b = mesh(new THREE.SphereGeometry(0.03, 12, 10), lipM, upper, s * 0.03, 0.008, 0.004); b.scale.set(1.1, 0.95, 0.85); }
  const l = mesh(capsule(0.036, 0.1, 12), lipM, lower); l.rotation.z = Math.PI / 2; l.scale.set(1, 1, 0.85);
  // neck collar between bow and blade
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 24), goldD, body, 0, 0.98, 0);
  for (const y of [0.94, 1.03]) mesh(new THREE.TorusGeometry(0.078, 0.014, 8, 24), gold, body, 0, y, 0).rotation.x = Math.PI / 2;
  // the blade: a long shaft with a groove, cut teeth, and a wicked point
  const blade = grp(body, 0, 0, 0);
  mesh(new THREE.BoxGeometry(0.11, 0.78, 0.055), gold, blade, 0, 0.53, 0);
  mesh(new THREE.BoxGeometry(0.018, 0.7, 0.012), goldD, blade, 0, 0.53, 0.026);
  mesh(new THREE.BoxGeometry(0.018, 0.7, 0.012), goldD, blade, 0, 0.53, -0.026);
  const teethH = [0.07, 0.11, 0.05, 0.12, 0.08, 0.1];
  teethH.forEach((t, i) => mesh(new THREE.BoxGeometry(t, 0.06, 0.05), gold, blade, 0.055 + t / 2, 0.36 + i * 0.07, 0));
  const tip = mesh(new THREE.ConeGeometry(0.078, 0.26, 4), gold, blade, 0, 0.01, 0); tip.rotation.set(Math.PI, Math.PI / 4, 0); tip.scale.set(1, 1, 0.5);
  tip.userData.tip = true;
  root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  const K = {
    root, body, bowG, blade, F, eyes, upper, lower, cav, teeth, talkK: 0, talking: false, ph: rr() * 10, alive: true,
    /* where the point is, in world space */
    tipWorld(out = V3()) { return tip.getWorldPosition(out); },
    setMouth(k) { upper.position.y = 0.022 + k * 0.03; lower.position.y = -0.022 - k * 0.065; cav.scale.y = 0.15 + k * 1.1; teeth.visible = k > 0.12; },
    update(dt, t) {
      const talk = this.talking ? clamp(0.5 + 0.5 * Math.sin(t * 17 + this.ph) * Math.sin(t * 5.3 + this.ph * 2), 0, 1) : 0;
      this.talkK = damp(this.talkK, talk, 18, dt); this.setMouth(this.talkK);
      // blink now and then
      const bl = (Math.sin(t * 0.9 + this.ph * 3) > 0.985) ? 1 : 0;
      for (const e of eyes) e.lid.rotation.x = lerp(0.55, 1.6, bl);
    }
  };
  K.setMouth(0);
  return K;
}

/* ---------------- Director Kapule ---------------- */
function makeDirector() {
  const hum = new Humanoid({
    skin: '#b98257', body: 'm', bulk: 1.12, height: 1.02, hair: 'Side part', hairColor: '#b9b6b0',
    face: { eyes: 'Classic', eyeColor: '#2a1a10', mouth: 'Neutral', hairColor: '#b9b6b0', facial: 'Mustache', brows: 'Thick' },
    outfit: [
      { type: 'top', color: '#1f2c4f', sleeves: 'long', collar: 'crew', trim: '#16213a', rough: 0.7 },
      { type: 'pants', color: '#3a3f48', belt: '#111' },
      { type: 'shoes', style: 'dress', color: '#14100d', sole: '#0b0b0b' }
    ]
  });
  const d = hum.dim, J = hum.j;
  // white collar, tie, a NAZA pin and a lanyard badge
  const cp = onTorso(hum, 0, 0.93, 'top', 0.006);
  for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.05, 0.035, 0.012), MAT.std('#f4f4f0', 0.6), J.spine, s * 0.03, cp.y, cp.z); c.rotation.set(-0.2, 0, s * 0.6); }
  const tp = onTorso(hum, 0, 0.78, 'top', 0.01);
  const tie = mesh(new THREE.BoxGeometry(0.035, 0.2, 0.01), MAT.std('#a8262a', 0.5), J.spine, 0, tp.y, tp.z); tie.rotation.x = -0.12;
  const lp = onTorso(hum, 0.1 * d.B, 0.82, 'top', 0.008);
  faceOut(mesh(new THREE.CircleGeometry(0.018, 20), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.5 }), J.spine, lp.x, lp.y, lp.z), V3(lp.x * 2.6, 0.1, 1));
  const bp = onTorso(hum, -0.06 * d.B, 0.62, 'top', 0.012);
  const badge = mesh(new THREE.PlaneGeometry(0.06, 0.085), new THREE.MeshStandardMaterial({ map: NazaTex.name('DIRECTOR'), roughness: 0.6 }), J.spine, bp.x, bp.y, bp.z); badge.rotation.z = Math.PI / 2;
  // glasses
  const fr = MAT.std('#1a1a1c', 0.4, 0.5), r = hum.headR;
  for (const s of [-1, 1]) { const g = mesh(new THREE.TorusGeometry(r * 0.2, r * 0.025, 6, 20), fr, J.head, s * r * 0.33, r * 1.12, r * 0.95); }
  mesh(new THREE.BoxGeometry(r * 0.24, r * 0.03, r * 0.03), fr, J.head, 0, r * 1.14, r * 0.97);
  // a tablet in his hand
  const tab = mesh(roundedBox(0.16, 0.22, 0.012, 0.01), MAT.std('#26282c', 0.4, 0.3), J.handL, 0.02, -0.1, 0.03); tab.rotation.set(0.3, 0.2, 0.1);
  hum.name = 'Director Kapule';
  return hum;
}

/* ---------------- the campus ---------------- */
const NazaSite = {
  pad: V3(424, 0, 72), dirPos: V3(410, 0, 44), casePos: V3(406.4, 0, 45.2), board: V3(431, 0, 58),
  build(ctx) {
    const { W, B, M, SL, col, sign, std, S, int, poi, loc, palmB, fence, glassPane, parkSpot, rr } = ctx;
    const X0 = 276, X1 = 474, Z0 = -156, Z1 = 121;
    const white = std('#ebedea', 0.85), conc = M.conc, dark = M.dark;
    const vab = std('#ffffff', 0.85, 0, { map: NazaTex.stripes() });
    const red = std('#b5452c', 0.65, 0.35), steel = std('#7a7f86', 0.45, 0.7);
    const T = (m, x0, z0, x1, z1, y = SL + 0.004, tile = 6) => B.plane(m, x0, z0, x1, z1, y, tile);
    const noCull = o => { o.userData.noCull = true; return o; };
    const plate = (tex, w, hh, x, y, z, ry, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 })); m.position.set(x, y, z); m.rotation.y = ry; S.add(m); if (o.noCull) noCull(m); return m; };
    const disc = (r, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.55 })); m.position.set(x, y, z); m.rotation.y = ry; S.add(noCull(m)); return m; };
    const lampPost = (x, z, h = 7) => {
      B.cyl(dark, 0.07, 0.11, h, x, SL, z, 8); B.box(dark, 0.5, 0.14, 0.3, x, SL + h, z);
      B.box(M.emWarm, 0.4, 0.03, 0.22, x, SL + h - 0.02, z, { cast: false });
      const b = col(x - 0.12, SL, z - 0.12, x + 0.12, SL + h, z + 0.12); b.noClimb = true;
      if (W.lampHeads) W.lampHeads.push({ p: V3(x, SL + h - 0.3, z), P: null });
    };

    /* ground: lawns, the entry road, lots, the crawlerway and the pad apron */
    T(M.grass, X0 + 1, Z0 + 1, X1 - 1, Z1 - 1, SL + 0.002, 8);
    T(M.tarmac, X0, -38, 418, -22, SL + 0.006, 6);
    T(M.tarmac, 402, -22, 418, 22, SL + 0.006, 6);
    T(M.lot, 288, -60, 338, -40, SL + 0.007, 5);
    T(M.dirt, 360, -102, 378, 24, SL + 0.006, 5);
    T(M.lot, 378, 18, 470, 116, SL + 0.007, 8);
    T(M.lot, 336, -100, 400, -40, SL + 0.005, 6);

    /* the fence all round, with the gate opposite King Street */
    fence(X0 + 0.6, Z0 + 0.6, X0 + 0.6, -42, 2.6); fence(X0 + 0.6, -18, X0 + 0.6, Z1 - 0.6, 2.6);
    fence(X0 + 0.6, Z0 + 0.6, X1 - 0.6, Z0 + 0.6, 2.6); fence(X0 + 0.6, Z1 - 0.6, X1 - 0.6, Z1 - 0.6, 2.6);
    // guard booth and a boom barrier (raised, so you can drive in)
    B.box(white, 3, 2.8, 3, 281.5, SL, -45); col(280, SL, -46.5, 283, SL + 2.8, -43.5);
    B.box(M.dglass, 3.05, 1.0, 2.6, 281.5, SL + 1.3, -45, { cast: false });
    B.box(dark, 3.4, 0.2, 3.4, 281.5, SL + 2.8, -45);
    B.box(M.yellowP, 0.4, 1.1, 0.4, 280.2, SL, -40.5);
    for (let i = 0; i < 6; i++) B.box(i % 2 ? M.white : M.red, 0.12, 0.8, 0.12, 280.2, SL + 1.1 + i * 0.8, -40.5);
    // the stone monument sign at the gate
    B.box(conc, 0.9, 3.4, 9, 280, SL, -12); col(279.55, SL, -16.5, 280.45, SL + 3.4, -7.5);
    disc(1.3, 279.53, SL + 1.9, -14.6, -Math.PI / 2);
    sign('NAZA SPACE CENTER', 279.53, SL + 2.25, -10.6, -Math.PI / 2, 5.6, { color: '#0d2a6b', size: 64, maxH: 0.8 });
    sign('Kalihi Campus · Visitors welcome', 279.53, SL + 1.3, -10.6, -Math.PI / 2, 4.2, { color: '#3a3f48', size: 40, font: "'Nunito', Arial, sans-serif", weight: 800, maxH: 0.4 });
    for (const z of [-50, -64, -78, -10, 4, 18]) palmB(286, z, 8.5, (z * 13) | 0);
    for (let x = 300; x <= 396; x += 24) { lampPost(x, -40); lampPost(x + 12, -20); }
    for (const z of [-6, 14]) lampPost(400, z);

    /* visitor center */
    const vx0 = 290, vx1 = 336, vz0 = -100, vz1 = -66, vh = 10;
    B.box(white, vx1 - vx0, vh, vz1 - vz0, (vx0 + vx1) / 2, SL, (vz0 + vz1) / 2); col(vx0, SL, vz0, vx1, SL + vh, vz1);
    B.box(M.roof, vx1 - vx0 + 0.4, 0.4, vz1 - vz0 + 0.4, (vx0 + vx1) / 2, SL + vh, (vz0 + vz1) / 2);
    glassPane(vx0 + 2, vz1 + 0.04, vx1 - 2, vz1 + 0.04, SL + 0.3, SL + 7.6, { col: false });
    for (let x = vx0 + 2; x <= vx1 - 2; x += 3.5) B.box(dark, 0.14, 7.4, 0.14, x, SL + 0.3, vz1 + 0.1);
    B.box(white, 14, 0.4, 5, (vx0 + vx1) / 2, SL + 4.2, vz1 + 2.5); for (const s of [-1, 1]) B.cyl(dark, 0.12, 0.12, 4.2, (vx0 + vx1) / 2 + s * 6.5, SL, vz1 + 4.6, 8);
    sign('NAZA VISITOR CENTER', (vx0 + vx1) / 2, SL + 8.7, vz1 + 0.08, 0, 20, { color: '#0d2a6b', size: 64, maxH: 1.3 });
    disc(2.4, vx1 - 4, SL + 8.6, vz1 + 0.09, 0);
    for (const [x, c] of [[300, '#0d2a6b'], [304, '#d02a2a'], [308, '#e8b923']]) { B.cyl(M.metal, 0.06, 0.08, 9, x, SL, -60, 8); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 })); f.position.set(x + 1.15, SL + 8.2, -60); S.add(f); if (c === '#0d2a6b') { const l = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), side: THREE.DoubleSide })); l.position.set(x + 1.15, SL + 8.2, -59.99); S.add(l); } }
    for (let i = 0; i < 6; i++) { parkSpot(294 + i * 7, -56, 0, { kind: 'lot' }); parkSpot(294 + i * 7, -44, Math.PI, { kind: 'lot' }); }

    /* the rocket garden */
    const garden = [[300, -2, 0.22], [310, 6, 0.3], [322, -4, 0.26], [332, 8, 0.18]];
    for (const [x, z, s] of garden) { const R = buildNazaRocket(s); R.G.position.set(x, SL + 0.6, z); R.G.rotation.y = rr() * TAU; S.add(noCull(R.G)); B.cyl(conc, 3.4 * s + 0.8, 3.6 * s + 0.9, 0.6, x, SL, z, 18); const b = col(x - 2.6 * s - 0.4, SL, z - 2.6 * s - 0.4, x + 2.6 * s + 0.4, SL + R.height, z + 2.6 * s + 0.4); b.noClimb = true; }
    sign('ROCKET GARDEN', 316, SL + 1.0, -17.6, 0, 4, { bg: '#0d2a6b', size: 48, pad: 18, maxH: 0.6 });
    B.box(dark, 0.1, 1.0, 0.1, 314.2, SL, -17.7); B.box(dark, 0.1, 1.0, 0.1, 317.8, SL, -17.7);

    /* the vehicle assembly building: the tallest thing on Oahu's south shore */
    const ax0 = 338, ax1 = 398, az0 = -152, az1 = -104, ah = 56;
    B.box(vab, ax1 - ax0, ah, az1 - az0, (ax0 + ax1) / 2, SL, (az0 + az1) / 2, { uv: [16, 16], uvy: SL, uvx: ax0, uvz: az0 }); col(ax0, SL, az0, ax1, SL + ah, az1);
    B.box(M.roof, ax1 - ax0 + 0.6, 0.6, az1 - az0 + 0.6, (ax0 + ax1) / 2, SL + ah, (az0 + az1) / 2);
    B.box(std('#9aa0a6', 0.6, 0.4), 18, 46, 0.4, 369, SL, az1 + 0.1);
    for (let y = 4; y < 46; y += 4) B.box(dark, 18.2, 0.12, 0.5, 369, SL + y, az1 + 0.15);
    disc(7, ax0 + 9, SL + 44, az1 + 0.12, 0);
    plate(NazaTex.flag(), 13, 8, ax1 - 10, SL + 44, az1 + 0.12, 0, { noCull: true });
    // and its low annex
    B.box(white, 28, 9, 22, 322, SL, -128); col(308, SL, -139, 336, SL + 9, -117);
    B.box(M.roof, 28.4, 0.3, 22.4, 322, SL + 9, -128);

    /* mission control */
    const mx0 = 418, mx1 = 466, mz0 = -112, mz1 = -76, mh = 13;
    B.box(white, mx1 - mx0, mh, mz1 - mz0, (mx0 + mx1) / 2, SL, (mz0 + mz1) / 2); col(mx0, SL, mz0, mx1, SL + mh, mz1);
    B.box(M.dglass, mx1 - mx0 + 0.1, 3.2, mz1 - mz0 + 0.1, (mx0 + mx1) / 2, SL + 7.6, (mz0 + mz1) / 2, { cast: false });
    B.box(M.roof, mx1 - mx0 + 0.4, 0.4, mz1 - mz0 + 0.4, (mx0 + mx1) / 2, SL + mh, (mz0 + mz1) / 2);
    sign('MISSION CONTROL', (mx0 + mx1) / 2, SL + 4.4, mz1 + 0.08, 0, 14, { color: '#0d2a6b', size: 64, maxH: 1.1 });
    const dish = (x, y, z, r, tilt, ry) => {
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(t * r, t * t * r * 0.35)); }
      const g = new THREE.LatheGeometry(pts, 32); g.rotateX(tilt); g.rotateY(ry); g.translate(x, y, z);
      B.geo(std('#e9ebee', 0.5, 0.2, { side: THREE.DoubleSide }), g);
      B.cyl(steel, r * 0.06, r * 0.06, r * 0.5, x, y, z, 8, { rx: tilt, ry });
    };
    for (const [x, z] of [[426, -104], [440, -100], [456, -86]]) { B.cyl(steel, 0.2, 0.3, 2, x, SL + mh, z, 8); dish(x, SL + mh + 2.2, z, 2.4, -0.6, rr() * TAU); }
    // the big radar dish
    B.box(conc, 6, 8, 6, 452, SL, -138); col(449, SL, -141, 455, SL + 8, -135);
    dish(452, SL + 10, -138, 11, -0.75, -2.3);

    /* the launch pad */
    const P = this.pad;
    B.box(conc, 22, 6, 22, P.x, SL, P.z); col(P.x - 11, SL, P.z - 11, P.x + 11, SL + 6, P.z + 11);
    B.box(dark, 8, 0.3, 26, P.x, SL + 6, P.z);
    for (let i = 0; i < 5; i++) B.box(conc, 22 - i * 1.6, 0.5, 2, P.x, SL, P.z - 12 - i * 2 + 1);   // steps up the north side
    const rk = buildNazaRocket(1); rk.G.position.set(P.x, SL + 6, P.z); S.add(noCull(rk.G)); W.nazaRocket = rk;
    { const b = col(P.x - 5, SL + 6, P.z - 3, P.x + 5, SL + 6 + rk.height, P.z + 3); b.noClimb = true; }
    // the launch tower: a red lattice with swing arms to the rocket
    const tx = P.x + 11, tz = P.z, tw = 6, th = 74;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(red, 0.5, th, 0.5, tx + dx * tw / 2, SL + 6, tz + dz * tw / 2);
    for (let y = 4; y < th; y += 4) {
      B.box(red, tw, 0.3, 0.3, tx, SL + 6 + y, tz - tw / 2); B.box(red, tw, 0.3, 0.3, tx, SL + 6 + y, tz + tw / 2);
      B.box(red, 0.3, 0.3, tw, tx - tw / 2, SL + 6 + y, tz); B.box(red, 0.3, 0.3, tw, tx + tw / 2, SL + 6 + y, tz);
      const L = Math.hypot(tw, 4), a = Math.atan2(4, tw);
      B.box(red, L, 0.18, 0.18, tx, SL + 6 + y - 2, tz - tw / 2, { rz: (y / 4) % 2 ? a : -a }); B.box(red, L, 0.18, 0.18, tx, SL + 6 + y - 2, tz + tw / 2, { rz: (y / 4) % 2 ? -a : a });
      B.box(red, 0.18, 0.18, L, tx + tw / 2, SL + 6 + y - 2, tz, { rx: (y / 4) % 2 ? a : -a });
    }
    { const b = col(tx - tw / 2, SL + 6, tz - tw / 2, tx + tw / 2, SL + 6 + th, tz + tw / 2); b.noClimb = true; }
    for (const [y, L] of [[14, 6.4], [30, 6.4], [46, 6.9]]) B.box(red, L, 1.2, 1.4, tx - tw / 2 - L / 2 + 0.2, SL + 6 + y, tz);
    B.box(white, 7.8, 3, 2.6, tx - tw / 2 - 3.6, SL + 6 + 47.3, tz);   // the crew access arm at the capsule
    B.box(steel, 2.2, 3, 2.2, tx, SL + 6, tz - tw / 2 - 1.1); // elevator cage at the bottom
    sign('CREW ACCESS', tx, SL + 9.6, tz - tw / 2 - 2.25, Math.PI, 3.2, { bg: '#0d2a6b', size: 44, pad: 16, maxH: 0.5 });
    // the water tower and the flame trench
    B.cyl(steel, 0.3, 0.3, 26, 452 - 2.6, SL, 104 - 2.6, 8); B.cyl(steel, 0.3, 0.3, 26, 452 + 2.6, SL, 104 - 2.6, 8); B.cyl(steel, 0.3, 0.3, 26, 452 + 2.6, SL, 104 + 2.6, 8); B.cyl(steel, 0.3, 0.3, 26, 452 - 2.6, SL, 104 + 2.6, 8);
    { const g = new THREE.SphereGeometry(6, 28, 20); g.translate(452, SL + 30, 104); B.geo(std('#e8eaec', 0.5, 0.3), g); const l = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshStandardMaterial({ map: NazaTex.logo(), roughness: 0.5 })); l.position.set(452, SL + 30, 110.02); S.add(noCull(l)); }
    { const b = col(448.5, SL, 100.5, 455.5, SL + 36, 107.5); b.noClimb = true; }
    B.box(dark, 10, 0.3, 30, P.x, SL - 0.02, P.z + 28);
    for (let x = 384; x <= 464; x += 20) lampPost(x, 20, 9);
    for (const z of [50, 80, 110]) lampPost(382, z, 9);

    /* who's here */
    poi(P.x, P.z, 'NAZA', '#4aa3ff', 'rocket');
    loc('NAZA SPACE CENTER', X0, Z0, X1, Z1, { sub: 'Sand Island · Honolulu' });
    const dp = this.dirPos;
    int({ id: 'naza_dir', x: dp.x, y: SL + 1.6, z: dp.z, r: 2.6, label: 'Talk to Director Kapule', opt: (it, at) => (typeof NazaMission !== 'undefined' ? NazaMission.directorOpt(it, at) : null) });
    const dir = makeDirector(); dir.root.position.set(dp.x, SL, dp.z); dir.root.rotation.y = -2.2; S.add(dir.root);
    { const b = col(dp.x - 0.35, SL, dp.z - 0.35, dp.x + 0.35, SL + 1.9, dp.z + 0.35); b.noClimb = true; }
    W.updaters.push((dt, t) => {
      dir.resetPose(); dir.set({ shL: [-0.35, 0, 0.1], elL: [-1.3, 0.2, 0], shR: [0.05, 0, -0.08], elR: [-0.15] }); dir.breathe(t, 1.1);
      const d = Player.pos.clone().sub(dir.root.position); if (d.length() < 9) dir.root.rotation.y = dampAngle(dir.root.rotation.y, Math.atan2(d.x, d.z), 2.5, dt);
    });
    W.nazaDirector = dir;
    // CaseOh hangs around after you bring him home
    W.nazaSL = SL;
    if (typeof Quests !== 'undefined' && Quests.isDone && Save.data && Quests.isDone('moon')) this.spawnCase(W, false);
    // coming home from Jupiter (or restarting the mission): wake up in front of the director
    if (typeof NazaMission !== 'undefined' && NazaMission.spawnHere) { W.spawn = V3(dp.x - 3.2, SL, dp.z - 2.6); W.yaw = Math.atan2(3.2, 2.6) + Math.PI; }
  },
  /* CaseOh standing next to the director; `late` when the world is already running (the grid is built) */
  spawnCase(W, late) {
    if (W.nazaCase) return W.nazaCase;
    const SL = W.nazaSL || 0, cp = this.casePos, ca = makeCaseOh({ noGuns: true });
    ca.root.position.set(cp.x, SL, cp.z); ca.root.rotation.y = -2.4; W.scene.add(ca.root);
    const b = new THREE.Box3(V3(cp.x - 0.45, SL, cp.z - 0.45), V3(cp.x + 0.45, SL + 2, cp.z + 0.45)); b.noClimb = true; W.boxes.push(b);
    if (late && W.grid && W.grid.dyn) W.grid.dyn.push(b);
    const lines = ["You saved my life out there, bro. I owe you a burger. Like, a big one.", "Still got my guns. Never leaving home without them again.", "Jupiter? Never again. NEVER again.", "Those keys are still out there somewhere... KEIS KEIS KEIS. Nah, I'm good."];
    const it = { id: 'naza_case', pos: V3(cp.x, SL + 1.6, cp.z), x: cp.x, y: SL + 1.6, z: cp.z, r: 2.4, label: 'Talk to CaseOh' };
    it.opt = () => (UI.dlg.visible ? null : { id: 'naza_case', text: 'Talk to CaseOh', fn: () => { ca.talkT = 2.6; UI.dlg.say('CaseOh', pick(lines), { pitch: 120, auto: 3200 }).then(() => UI.dlg.hide()); } });
    (W.ints = W.ints || []).push(it);
    W.updaters.push((dt, t) => {
      ca.resetPose(); ca.set({ shL: [0.05, 0, 0.2], shR: [0.05, 0, -0.2], elL: [-0.2], elR: [-0.2] }); ca.breathe(t, 1.0);
      ca.talkT = Math.max(0, (ca.talkT || 0) - dt); ca.setMouth(ca.talkT > 0 ? clamp(0.5 + 0.5 * Math.sin(t * 16), 0, 1) * 0.6 : 0);
      const d = Player.pos.clone().sub(ca.root.position); if (d.length() < 8) ca.root.rotation.y = dampAngle(ca.root.rotation.y, Math.atan2(d.x, d.z), 2.5, dt);
    });
    W.nazaCase = ca;
    return ca;
  }
};

/* the rocket, the dishes and the logos are landmarks: never cull them with the small street clutter */
(function patchDecor() {
  if (typeof OpenWorld === 'undefined') return;
  const base = OpenWorld.collectDecor;
  OpenWorld.collectDecor = function (W) {
    base.call(this, W);
    const keep = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.noCull) return true; return false; };
    this.decor = this.decor.filter(d => !keep(d.o));
  };
})();

/* ---------------- the astronaut suit you get to keep ---------------- */
Object.assign(ITEMS, {
  astroJacket: { name: 'Astronaut Jacket', type: 'Clothing', slot: 'Chest', stack: 1, price: 0, cat: 'none', desc: 'NAZA flight jacket, scorched on Jupiter. 15% less damage taken and 15% faster reloads, but 5% slower on foot. Wear it with the pants for the full set: twice the jump height and lighter gravity.' },
  astroPants: { name: 'Astronaut Pants', type: 'Clothing', slot: 'Pants', stack: 1, price: 0, cat: 'none', desc: 'NAZA flight pants with the knee pads still on. 15% less damage taken and 15% faster reloads, but 5% slower on foot. Full set with the jacket: twice the jump height and lighter gravity.' }
});
const Suit = {
  pieces() { const s = Save.data; if (!s || !s.eq) return 0; return (s.eq.chest === 'astroJacket' ? 1 : 0) + (s.eq.pants === 'astroPants' ? 1 : 0); },
  full() { return this.pieces() === 2; },
  // the mission puts you in a suit no matter what you own
  forced: false,
  /* recompute the buffs from what you're wearing right now (the loadout calls this; so does the Wear button) */
  apply() {
    const P = Player, n = this.pieces();
    if (typeof Arsenal !== 'undefined') Arsenal.reloadMul = Math.pow(0.85, n);
    P.armorSlow = (P._armorSlowBase || 1) * Math.pow(0.95, n);
    P.suitDR = Math.pow(0.85, n);
    P.gravMul = this.full() ? 0.85 : 1; P.jumpMul = this.full() ? 1.3 : 1;
    if (P.gun && P.gun.def && P.gun.def.id && typeof Arsenal !== 'undefined' && Arsenal.defFor) P.gun.def = Arsenal.defFor(P.gun.def.id);
  }
};
(function patchClothes() {
  const baseSan = sanitizeSave;
  sanitizeSave = function (s) {
    baseSan(s);
    s.owned.clothes = (s.owned.clothes || []).filter(id => ITEMS[id] && ITEMS[id].type === 'Clothing');
    for (const k of ['chest', 'pants']) if (s.eq[k] && !s.owned.clothes.includes(s.eq[k])) s.eq[k] = null;
  };
  const baseOwns = owns;
  owns = function (id) { const it = ITEMS[id]; if (it && it.type === 'Clothing') { const c = Save.data.owned.clothes || []; return c.includes(id) ? 1 : 0; } return baseOwns(id); };
  const baseGrant = grant;
  grant = function (id, n = 1) { const it = ITEMS[id]; if (it && it.type === 'Clothing') { const s = Save.data; s.owned.clothes = s.owned.clothes || []; if (!s.owned.clothes.includes(id)) s.owned.clothes.push(id); return; } return baseGrant(id, n); };
  // the icons
  const baseIcon = drawIcon;
  drawIcon = function (id, cv) {
    if (id !== 'astroJacket' && id !== 'astroPants') return baseIcon(id, cv);
    const g = cv.getContext('2d'), w = cv.width, hh = cv.height; g.clearRect(0, 0, w, hh);
    g.save(); g.translate(w / 2, hh / 2); const k = Math.min(w, hh) / 100; g.scale(k, k);
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#5b6470'; g.fillStyle = '#eef0f2';
    if (id === 'astroJacket') {
      g.beginPath(); g.moveTo(-14, -38); g.lineTo(14, -38); g.lineTo(34, -30); g.lineTo(46, 6); g.lineTo(34, 10); g.lineTo(26, -10); g.lineTo(26, 38); g.lineTo(-26, 38); g.lineTo(-26, -10); g.lineTo(-34, 10); g.lineTo(-46, 6); g.lineTo(-34, -30); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#2f5fb3'; g.fillRect(-12, -40, 24, 6);
      g.fillStyle = '#cdd0d4'; g.fillRect(-12, 0, 24, 14); g.strokeRect(-12, 0, 24, 14);
      g.fillStyle = '#d33a2c'; g.beginPath(); g.arc(-5, 7, 2.5, 0, TAU); g.fill(); g.fillStyle = '#e8b923'; g.beginPath(); g.arc(3, 7, 2.5, 0, TAU); g.fill();
      g.fillStyle = '#0d2a6b'; g.beginPath(); g.arc(14, -20, 6, 0, TAU); g.fill();
    } else {
      g.beginPath(); g.moveTo(-26, -38); g.lineTo(26, -38); g.lineTo(30, 40); g.lineTo(8, 40); g.lineTo(0, -6); g.lineTo(-8, 40); g.lineTo(-30, 40); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#cdd1d6'; g.fillRect(-26, -38, 52, 7);
      g.fillStyle = '#dfe2e5'; g.strokeStyle = '#7b8490'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 18, 14, 8, 6, 0, 0, TAU); g.fill(); g.stroke(); }
    }
    g.restore();
  };
  // the locker: a Clothing section
  const baseInv = Menus.inventory;
  Menus.inventory = function (b, redraw) {
    baseInv.call(this, b, redraw);
    const s = Save.data, split = b.querySelector('.split'); if (!split) return;
    const left = split.children[0], side = split.children[1];
    left.append(h('div', { class: 'cap', style: 'margin:6px 0 8px' }, 'Clothing'));
    const g = h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-bottom:12px' }); left.append(g);
    const own = s.owned.clothes || [];
    if (!own.length) { g.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'Nothing yet. NAZA might have something for a brave volunteer.')); return; }
    for (const id of own) {
      const it = ITEMS[id], k = it.slot === 'Chest' ? 'chest' : 'pants', on = s.eq[k] === id;
      const show = () => side.append(UI.itemTip(it, h('div', {},
        h('div', { class: 'muted', style: 'font-size:13px' }, Suit.full() ? 'Full set bonus active: 2x jump height, lighter gravity.' : 'Wear both pieces for the full set bonus.'),
        h('button', { class: 'btn' + (on ? '' : ' gold'), style: 'margin-top:10px', onclick: () => { s.eq[k] = on ? null : id; Save.write(); Sfx.buy(); Suit.apply(); redraw(); } }, on ? 'Take off' : 'Wear'))));
      if (split._shows) split._shows[id] = show;
      const card = h('div', { class: 'box card' + (on ? ' sel' : ''), 'data-k': id, onclick: () => { Sfx.click(); if (split._pick) split._pick(id, show); else { side.innerHTML = ''; show(); } } },
        h('div', { class: 'icon', style: 'height:60px' }, iconCanvas(id, 96, 54)), h('div', { class: 't', style: 'font-size:14px' }, it.name), h('div', { class: 's' }, on ? 'Wearing · ' + it.slot : it.slot));
      g.append(card);
    }
    if (split._restore) split._restore();
  };
})();
/* white sleeves on your first-person arms when you wear the jacket (or the mission suits you up) */
function vmSleeveColor(sleeve) { return (Suit.forced || (Save.data && Save.data.eq && Save.data.eq.chest === 'astroJacket')) ? '#e9ebee' : sleeve; }
(function patchSuitBuffs() {
  const baseFists = buildFistsVM;
  buildFistsVM = function (skin, sleeve, opt) { const suited = Suit.forced || Suit.pieces() > 0 && Save.data.eq.chest === 'astroJacket'; return baseFists(Suit.forced ? '#e4e6e9' : skin, suited ? '#e9ebee' : sleeve, opt); };
  const P = Player;
  const baseLoad = P.loadout.bind(P);
  P.loadout = function (opts = {}) {
    if (typeof Arsenal !== 'undefined') Arsenal.reloadMul = Math.pow(0.85, Suit.pieces());
    baseLoad(opts);
    this._armorSlowBase = this.armorSlow || 1;
    Suit.apply();
  };
  const baseDmg = P.damage.bind(P);
  P.damage = function (d, from) { return baseDmg(d * (this.suitDR || 1), from); };
  const baseUpd = P.update.bind(P);
  P.update = function (dt) {
    const j0 = this.jumped;
    baseUpd(dt);
    if (this.jumped > j0 && this.jumpMul && this.jumpMul !== 1) this.vel.y *= this.jumpMul;
    if (this.gravMul && this.gravMul !== 1 && !this.onGround) this.vel.y += 17 * (1 - this.gravMul) * dt;
  };
})();
