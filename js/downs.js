'use strict';
/* =========================================================
   downs.js — going down, crawling, revives, bleeding out,
              Howler body drags and hostage trades.
   Rules: one down per life (co-op only). A second hit to zero,
   or bleeding out, means Howler drags you off. Meryl trades one
   hostage per player; in co-op only while a teammate still lives.
   ========================================================= */
const BLEED_TIME = 60, REVIVE_TIME = 3, CUSTODY_SOLO = 7, CUSTODY_GROUP = 18;
const MERYL_TRADE_SOLO = [
  "Damn it, {n}! Fine. I've got a hostage. I'll trade them for you, so come back in through the front.",
  "Ugh, they actually got you? Hold tight. I'm swapping a hostage for you. Don't make me do this twice.",
  "Damn it! Sit tight, {n}. Howler wants their people back, so I'm trading a hostage for you.",
  "Are you kidding me? Okay. One hostage for one idiot. You're coming out the front door.",
  "Damn it, rookie. I've got a hostage on the line. Hang on, I'm getting you out.",
  "Howler's got you? Not for long. I'm handing over a hostage. Finish the job this time."
];
const MERYL_TRADE_GROUP = [
  "Damn it, {n}. Your crew's still in there, so I can make a trade. I'm using a hostage to get you out.",
  "They dragged you off? Fine. I'm trading a hostage for you while your crew holds the line.",
  "Damn it! Hang tight, {n}. One hostage for you, then get back to your crew.",
  "Of course they got you. I'm swapping a hostage. You'll come back in at the front entrance."
];
const MERYL_NO_MORE = [
  "That was your only hostage, {n}. I've got nothing left to trade. Damn it.",
  "Damn it. No more hostages, {n}. I can't get you out this time.",
  "I already traded for you once. I'm out of hostages. Sorry, {n}."
];
const merylLine = (list, name) => pick(list).replace(/\{n\}/g, name || 'rookie');

/* ---------------- lying bodies ----------------
   A body on the floor is placed by its hips. dir = which way the head points,
   roll 0 = face down (crawling), PI = face up. */
const _bm = new THREE.Matrix4();
function lyingQuat(dir, roll, out = new THREE.Quaternion()) {
  const Y = V3(dir.x, 0, dir.z); if (Y.lengthSq() < 1e-6) Y.set(0, 0, 1); Y.normalize();
  const side = V3(-Y.z, 0, Y.x);
  const Z = V3(0, -Math.cos(roll), 0).addScaledVector(side, Math.sin(roll)).normalize();
  const X = V3().crossVectors(Y, Z);
  return out.setFromRotationMatrix(_bm.makeBasis(X, Y, Z));
}
function standQuat(yaw, out = new THREE.Quaternion()) { return out.setFromAxisAngle(V3(0, 1, 0), yaw + Math.PI); }
function headToHips(hum) { return hum.torsoLen + 0.115 + hum.headR * 1.02; }
function placeByHips(hum, q, hips) { hum.root.quaternion.copy(q); hum.root.position.copy(hips).sub(V3(0, hum.legLen, 0).applyQuaternion(q)); }
function lyingHips(hum, head, dir, floorY, lift = 0.12) { const l = Math.hypot(dir.x, dir.z) || 1, d = headToHips(hum); return V3(head.x - dir.x / l * d, floorY + lift, head.z - dir.z / l * d); }
function layBody(hum, head, dir, roll, floorY, lift) { const q = lyingQuat(dir, roll); placeByHips(hum, q, lyingHips(hum, head, dir, floorY, lift)); return q; }

/* joint poses (apply after resetPose) */
const Pose = {
  /* army crawl, face down: forearms pull along the floor, knees drag up on alternating sides */
  crawl(h, ph, amt) {
    const j = h.j, a = Math.sin(ph);
    for (const [k, s, p] of [['L', 1, a], ['R', -1, -a]]) {
      const r = ((p + 1) / 2) * amt + (1 - amt) * 0.35;
      j['sh' + k].rotation.set(-1.55 - r * 1.2, 0, s * (0.5 - r * 0.32));
      j['el' + k].rotation.set(-(1.5 - r * 1.25), 0, 0);
      j['hand' + k].rotation.set(0.4, 0, 0);
    }
    for (const [k, s, p] of [['L', 1, -a], ['R', -1, a]]) {
      const r = Math.max(0, p) * amt;
      j['hip' + k].rotation.set(-0.08 - r * 0.3, 0, s * (0.1 + r * 0.55));
      j['knee' + k].rotation.x = 0.18 + r * 0.9;
    }
    j.neck.rotation.x = -0.35; j.head.rotation.set(-0.55, Math.sin(ph * 0.5) * 0.12 * amt, 0);
    j.spine.rotation.z = Math.sin(ph) * 0.07 * amt;
  },
  /* unconscious and being dragged by the wrists */
  limp(h, t) {
    const j = h.j;
    j.shL.rotation.set(-2.85, 0, 0.2); j.shR.rotation.set(-2.85, 0, -0.2);
    j.elL.rotation.set(-0.12, 0, 0); j.elR.rotation.set(-0.12, 0, 0);
    j.hipL.rotation.set(-0.04, 0, 0.1); j.hipR.rotation.set(-0.06, 0, -0.12);
    j.kneeL.rotation.x = 0.1; j.kneeR.rotation.x = 0.22;
    j.head.rotation.set(0.15, Math.sin(t * 3.1) * 0.28, Math.sin(t * 2.3) * 0.14);
  },
  /* lying on the back while a teammate patches them up; reach = arm up to be pulled */
  hurt(h, t, reach) {
    const j = h.j;
    j.hipL.rotation.set(-0.55, 0, 0.12); j.kneeL.rotation.x = 1.0; j.hipR.rotation.set(-0.1, 0, -0.1); j.kneeR.rotation.x = 0.22;
    j.shL.rotation.set(-0.45, 0.6, 0.15); j.elL.rotation.set(-1.25, 0, 0);
    j.shR.rotation.set(lerp(-0.2, -1.5, reach), 0, lerp(-0.35, -0.08, reach)); j.elR.rotation.set(lerp(-0.4, -0.12, reach), 0, 0);
    j.head.rotation.set(0.35 + Math.sin(t * 1.7) * 0.05, -0.15, 0);
    j.chest.position.y = h.rest.chest.y + Math.sin(t * 4.2) * 0.008;
  },
  /* right foot planted, left knee on the floor */
  kneel(h, k) {
    const j = h.j;
    j.hips.position.y = lerp(h.rest.hips.y, h.legLen * 0.53, k);
    j.hipR.rotation.set(-1.45 * k, 0, -0.08 * k); j.kneeR.rotation.x = 1.5 * k;
    j.hipL.rotation.set(0.14 * k, 0, 0.06 * k); j.kneeL.rotation.x = 1.55 * k; j.footL.rotation.x = 0.7 * k;
    j.spine.rotation.x = 0.45 * k; j.neck.rotation.x = 0.2 * k;
  },
  /* the reviver's arms: press, wrap, tie, then haul them up */
  reviveArms(h, p, t) {
    const j = h.j;
    if (p < 0.86) {
      const wrap = p > 0.3 && p < 0.75 ? 1 : 0.3, w = t * 7.5;
      j.shL.rotation.set(-0.95 + Math.abs(Math.sin(t * 8)) * 0.06, 0.1, -0.14); j.elL.rotation.set(-0.4, 0, 0);
      j.shR.rotation.set(-0.9 + Math.sin(w) * 0.24 * wrap, -0.1, 0.2 + Math.cos(w) * 0.18 * wrap); j.elR.rotation.set(-0.75 + Math.cos(w) * 0.32 * wrap, 0, 0);
      if (p > 0.75) { const q = Math.sin(clamp((p - 0.75) / 0.11, 0, 1) * Math.PI); j.shL.rotation.z -= q * 0.4; j.shR.rotation.z += q * 0.4; }
      j.head.rotation.x = 0.4;
    } else {
      const q = clamp((p - 0.86) / 0.14, 0, 1), pull = smooth(clamp((q - 0.4) / 0.6, 0, 1));
      j.shL.rotation.set(-1.35 + pull * 0.35, 0, -0.1); j.shR.rotation.set(-1.3 + pull * 0.35, 0, 0.1);
      j.elL.rotation.set(-0.15 - pull * 1.0, 0, 0); j.elR.rotation.set(-0.15 - pull * 1.0, 0, 0);
      j.spine.rotation.x = lerp(0.45, -0.05, pull); j.head.rotation.x = 0.25;
    }
  },
  /* a Howler agent bent over, both hands on the body's wrists */
  drag(h, k) {
    const j = h.j;
    j.spine.rotation.x = 0.72 * k; j.neck.rotation.x = -0.3 * k; j.head.rotation.x = -0.3 * k;
    j.shL.rotation.set(-1.1 * k, 0, -0.06); j.shR.rotation.set(-1.1 * k, 0, 0.06);
    j.elL.rotation.set(-0.25 * k, 0, 0); j.elR.rotation.set(-0.25 * k, 0, 0);
    j.hipL.rotation.x += -0.25 * k; j.hipR.rotation.x += -0.25 * k; j.kneeL.rotation.x += 0.35 * k; j.kneeR.rotation.x += 0.35 * k;
  }
};

/* ---------------- see-through highlight (teammates in blue, downed in red) ---------------- */
const HL_VS = 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
const HL_FS = 'uniform vec3 uC; uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); f = pow(f, 1.6); gl_FragColor = vec4(uC, (0.12 + f * 0.85) * uA); }';
function addHighlight(hum) {
  const mat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color('#ff3b30') }, uA: { value: 1 } }, vertexShader: HL_VS, fragmentShader: HL_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const list = [], src = [];
  hum.root.traverse(o => { if (o.isMesh && !o.userData.hl) src.push(o); });
  for (const o of src) {
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    if (g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.03) continue;
    const m = new THREE.Mesh(g, mat); m.userData.hl = true; m.renderOrder = 30; m.visible = false; m.castShadow = m.receiveShadow = false; o.add(m); list.push(m);
  }
  let on = false;
  return { mat, set(v, color) { if (color) mat.uniforms.uC.value.set(color); if (v === on) return; on = v; for (const m of list) m.visible = v; } };
}

/* ---------------- "(name) is down" sign ---------------- */
function makeDownSign() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 136;
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set(1.5, 0.4, 1); s.renderOrder = 31; s._k = '';
  s.draw = (name, secs, k, rev) => {
    const key = name + '|' + secs + '|' + (rev ? 'r' + Math.round(k * 25) : 'b');
    if (key === s._k) return; s._k = key;
    const g = c.getContext('2d'); g.clearRect(0, 0, 512, 136);
    const txt = `${name} is down`; let fs = 46; const font = n => `900 ${n}px 'Dela Gothic One', Impact, sans-serif`;
    g.font = font(fs); const w = g.measureText(txt).width; if (w > 490) { fs = Math.floor(fs * 490 / w); g.font = font(fs); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 10; g.strokeStyle = '#1a0505'; g.strokeText(txt, 256, 40); g.fillStyle = '#ff4a3d'; g.fillText(txt, 256, 40);
    g.fillStyle = 'rgba(16,6,6,.88)'; g.fillRect(106, 80, 300, 20); g.fillStyle = rev ? '#5ad1ff' : '#ff4a3d'; g.fillRect(110, 84, 292 * clamp(k, 0, 1), 12);
    g.font = '900 22px Nunito, sans-serif'; g.lineWidth = 5; const sub = rev ? 'BEING REVIVED' : `BLEEDING OUT · ${secs}s`;
    g.strokeText(sub, 256, 120); g.fillStyle = '#fff'; g.fillText(sub, 256, 120);
    t.needsUpdate = true;
  };
  return s;
}

/* ---------------- blood on the floor ---------------- */
const Blood = {
  list: [], max: 150,
  init() {
    if (this.mat) return;
    const tex = Tex.make(128, 128, (g) => {
      const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(112,6,8,${a})`); gr.addColorStop(0.72, `rgba(86,4,6,${a * 0.92})`); gr.addColorStop(1, 'rgba(70,2,4,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
      blob(64, 64, 38, 0.95);
      for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, d = 18 + Math.random() * 30; blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 4 + Math.random() * 11, 0.85); }
    }, { repeat: false });
    this.mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.16, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.geo = new THREE.PlaneGeometry(1, 1); this.geo.rotateX(-Math.PI / 2);
  },
  add(p, size = 0.3, stretch = 1, yaw = 0) {
    this.init(); if (!R.scene) return;
    const m = new THREE.Mesh(this.geo, this.mat);
    m.position.set(p.x, floorUnder(p) + 0.006 + (this.list.length % 9) * 0.0005, p.z);
    m.rotation.y = yaw + rand(-0.25, 0.25); m.scale.set(size, 1, size * stretch); m.receiveShadow = true;
    R.scene.add(m); this.list.push(m);
    if (this.list.length > this.max) { const o = this.list.shift(); if (o.parent) o.parent.remove(o); }
  },
  clear() { for (const m of this.list) if (m.parent) m.parent.remove(m); this.list = []; }
};

/* ---------------- the Howler prisoner van ---------------- */
function makeHowlerVan() {
  const g = new THREE.Group();
  const body = MAT.std('#15171c', 0.38, 0.5), red = MAT.std('#a51d18', 0.5, 0.2), glass = MAT.std('#18222d', 0.05, 0.9), chrome = MAT.std('#c9cdd2', 0.25, 1), tire = MAT.std('#0c0c0c', 0.85);
  mesh(roundedBox(4.7, 2.1, 2.16, 0.16), body, g, -0.35, 1.4, 0);
  mesh(roundedBox(1.6, 1.5, 2.12, 0.32), body, g, 2.6, 1.08, 0);
  const ws = mesh(new THREE.BoxGeometry(0.06, 0.78, 1.86), glass, g, 2.05, 1.95, 0); ws.rotation.z = -0.35;
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.9, 0.55, 0.04), glass, g, 1.55, 1.95, s * 1.085);
  mesh(new THREE.BoxGeometry(6.08, 0.2, 2.19), red, g, 0.05, 0.98, 0);
  mesh(new THREE.BoxGeometry(0.12, 0.3, 2.0), chrome, g, 3.42, 0.62, 0);
  mesh(new THREE.BoxGeometry(0.14, 0.26, 2.1), chrome, g, -2.76, 0.55, 0);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.05, 0.16, 0.36), new THREE.MeshBasicMaterial({ color: '#fff4d6', toneMapped: false }), g, 3.42, 1.05, s * 0.72);
  for (const [x, z] of [[2.3, 1.02], [2.3, -1.02], [-1.6, 1.02], [-1.6, -1.02]]) { const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), tire, g, x, 0.42, z); w.rotation.x = Math.PI / 2; const hc = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 12), chrome, g, x, 0.42, z); hc.rotation.x = Math.PI / 2; }
  const emb = Tex._howler(), lab = Tex.label('HOWLER CO.', { size: 64, color: '#f2e6d0', font: "'Dela Gothic One', sans-serif" }), lab2 = Tex.label('PRISONER TRANSPORT', { size: 40, color: '#e3b2a8' });
  for (const s of [-1, 1]) {
    const rot = s > 0 ? 0 : Math.PI;
    const e = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshStandardMaterial({ map: emb, roughness: 0.5, transparent: true })); e.position.set(-1.75, 1.62, s * 1.09); e.rotation.y = rot; g.add(e);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5 / lab.aspect), new THREE.MeshBasicMaterial({ map: lab, transparent: true })); l.position.set(0.2, 1.82, s * 1.09); l.rotation.y = rot; g.add(l);
    const l2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2 / lab2.aspect), new THREE.MeshBasicMaterial({ map: lab2, transparent: true })); l2.position.set(0.2, 1.35, s * 1.09); l2.rotation.y = rot; g.add(l2);
  }
  // rear doors (the cargo box ends at x = -2.7)
  const doors = [];
  for (const s of [1, -1]) {
    const piv = grp(g, -2.72, 0.42, s * 1.06);
    mesh(new THREE.BoxGeometry(0.05, 1.86, 1.04), body, piv, 0, 0.94, -s * 0.52);
    mesh(new THREE.BoxGeometry(0.06, 0.45, 0.75), glass, piv, -0.006, 1.45, -s * 0.52);
    mesh(new THREE.BoxGeometry(0.06, 0.05, 0.22), chrome, piv, -0.04, 0.95, -s * 0.9);
    doors.push({ piv, s });
  }
  const inner = mesh(new THREE.PlaneGeometry(2.0, 1.86), MAT.basic('#050505'), g, -2.705, 1.36, 0); inner.rotation.y = -Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.5, 0.06, 1.2), chrome, g, 1.4, 2.47, 0);
  const lights = [];
  for (const [s, c] of [[1, '#ff2a2a'], [-1, '#2a6bff']]) { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); lights.push(m); mesh(new THREE.BoxGeometry(0.42, 0.14, 0.5), m, g, 1.4, 2.57, s * 0.32); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return {
    group: g, doors, lights,
    setDoors(k) { for (const d of doors) d.piv.rotation.y = d.s * 1.85 * k; },
    flash(t) { const a = Math.sin(t * 13) > 0; lights[0].color.set(a ? '#ff2a2a' : '#300606'); lights[1].color.set(a ? '#071230' : '#2a6bff'); },
    dispose() { g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  };
}

/* ---------------- body drags ----------------
   When someone is taken, a Howler agent (not a target, can't be shot) runs in,
   grabs them by the wrists, drags them out the front and into a prisoner van.
   Every client runs this on its own; it is only a cinematic. */
const Drags = {
  list: [],
  start(o) {
    const W = World.cur, fd = (W && W.frontDoor) || V3(0, 0, 0), bd = W && W.backDoor;
    const slot = this.list.filter(D => !D.finished).length;
    const cell = W && W.nav ? W.nav.cellOf(o.head) : 'F';
    const inside = !/^[FBLR]$/.test(cell);
    // use whichever exit is nearer: the van pulls up out front, or in the back lot
    const back = !!bd && (cell === 'B' || (cell !== 'F' && Math.hypot(o.head.x - bd.x, o.head.z - bd.z) < Math.hypot(o.head.x - fd.x, o.head.z - fd.z)));
    const park = back ? V3(bd.x - 9 - slot * 7.5, 0, bd.z + 6.6) : V3(fd.x + 4.4 + slot * 7.5, 0, -7.6);
    const van = makeHowlerVan(); van.group.position.copy(park).add(V3(-46, 0, 0)); R.scene.add(van.group);
    const npc = makeHowler('grunt', Math.random()); R.scene.add(npc.root);
    const npos = inside ? (back ? V3(bd.x + 0.5, 0, bd.z + 1.4) : V3(fd.x + 0.5, 0, -1.4)) : park.clone().add(V3(-3.6, 0, 1.3));
    const dir = V3(o.dir.x, 0, o.dir.z); if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1); dir.normalize();
    const D = { o, van, npc, park, drop: park.clone().add(V3(-3.6, 0, 0)), stage: 0, st: 0, t: 0, vanT: 0, npos, nyaw: 0, head: o.head.clone(), dir, feet: null, ph: 0, trail: 0, hidden: false, finished: false, roll: o.roll != null ? o.roll : Math.PI };
    this.list.push(D);
    Sfx.tone({ freq: 620, to: 920, type: 'square', gain: 0.03, dur: 0.35 });
    return D;
  },
  update(dt) { for (const D of this.list.slice()) this.step(D, dt); },
  step(D, dt) {
    const W = World.cur, nh = D.npc, vg = D.van.group;
    D.t += dt; D.vanT += dt;
    if (D.stage < 4) {
      const k = clamp(D.vanT / 2.4, 0, 1);
      vg.position.set(D.park.x - 46 * Math.pow(1 - k, 3), 0, D.park.z);
      D.van.setDoors(D.stage === 3 ? 1 - smooth(clamp((D.st - 1.15) / 0.45, 0, 1)) : smooth(clamp((D.vanT - 2.3) / 0.6, 0, 1)));
    }
    D.van.flash(D.t);
    if (D.vanT < 2.4 && ((D._eng = (D._eng || 0) - dt) <= 0)) { D._eng = 0.12; const k = clamp(1 - vg.position.distanceTo(Player.pos) / 60, 0, 1); if (k > 0) Sfx.noise({ type: 'lowpass', freq: 160, gain: 0.2 * k, dur: 0.1 }); }
    const go = (target, speed) => {
      const wp = W && W.nav ? W.nav.next(D.npos, target) : target;
      const d = wp.clone().sub(D.npos), L = d.length();
      if (L > 1e-4) D.npos.addScaledVector(d, Math.min(1, speed * dt / L));
      return Math.hypot(target.x - D.npos.x, target.z - D.npos.z) + Math.abs(target.y - D.npos.y);
    };
    const body = D.o.body;
    if (D.stage === 0) {
      // run to the body and stop just past the head
      const away = D.npos.clone().sub(D.head).setY(0); if (away.lengthSq() < 1e-4) away.copy(D.dir); away.normalize();
      const tgt = D.head.clone().addScaledVector(away, 0.95);
      const before = D.npos.clone(), dist = go(tgt, 6.4), mv = D.npos.clone().sub(before);
      if (mv.lengthSq() > 1e-7) D.nyaw = dampAngle(D.nyaw, Math.atan2(mv.x, mv.z), 12, dt);
      D.ph += dt * 13; nh.resetPose(); nh.walk(D.ph, 1);
      if (dist < 0.3 || D.t > 11) { if (D.t > 11) D.npos.copy(tgt); D.stage = 1; D.st = 0; Sfx.noise({ type: 'bandpass', freq: 500, q: 1, gain: 0.25, dur: 0.2 }); }
    } else if (D.stage === 1) {
      // bend down, grab the wrists, turn the body so it trails behind
      D.st += dt; const k = smooth(clamp(D.st / 0.55, 0, 1));
      const to = D.head.clone().sub(D.npos); D.nyaw = dampAngle(D.nyaw, Math.atan2(to.x, to.z), 14, dt);
      const want = D.npos.clone().sub(D.head).setY(0).normalize();
      D.dir.lerp(want, 1 - Math.exp(-9 * dt)).normalize();
      D.roll = lerp(D.roll, Math.PI, 1 - Math.exp(-8 * dt));
      nh.resetPose(); Pose.drag(nh, k);
      if (D.st >= 0.6) { D.stage = 2; D.st = 0; D.dir.copy(want); D.roll = Math.PI; D.feet = D.head.clone().addScaledVector(D.dir, -1.6); }
    } else if (D.stage === 2) {
      // walk backwards out the front door, dragging the body
      const before = D.npos.clone(), dist = go(D.drop, 4.4), mv = D.npos.clone().sub(before);
      if (mv.lengthSq() > 1e-7) D.nyaw = dampAngle(D.nyaw, Math.atan2(-mv.x, -mv.z), 9, dt);
      D.ph -= dt * 11; nh.resetPose(); nh.walk(D.ph, 0.75); Pose.drag(nh, 1);
      const face = V3(Math.sin(D.nyaw), 0, Math.cos(D.nyaw));
      D.head.copy(D.npos).addScaledVector(face, 1.0);
      const f = D.feet.clone().sub(D.head); f.y = 0; const fl = f.length() || 1;
      D.feet.copy(D.head).addScaledVector(f, 1.6 / fl); D.feet.y = D.head.y;
      D.dir.copy(D.head).sub(D.feet).setY(0).normalize();
      D.trail += mv.length();
      if (D.trail > 0.42) { D.trail = 0; Blood.add(D.head.clone().addScaledVector(D.dir, -0.7), rand(0.2, 0.3), 2.0, Math.atan2(D.dir.x, D.dir.z)); }
      if ((dist < 0.45 && D.vanT > 2.9) || D.t > 30) { if (D.t > 30) D.npos.copy(D.drop); D.stage = 3; D.st = 0; D.liftFrom = D.head.clone(); D.npcFrom = D.npos.clone(); }
    } else if (D.stage === 3) {
      // heave the body into the back, climb in, slam the doors
      D.st += dt;
      const k = clamp(D.st / 0.8, 0, 1), inside = D.park.clone().add(V3(-1.7, 1.0, 0));
      const to = inside.clone().sub(D.npos); D.nyaw = dampAngle(D.nyaw, Math.atan2(to.x, to.z), 10, dt);
      if (k < 1) { D.head.lerpVectors(D.liftFrom, inside, smooth(k)); D.head.y = lerp(D.liftFrom.y, inside.y, Math.sin(k * Math.PI / 2)); D.dir.set(1, 0, 0); }
      else D.hidden = true;
      nh.resetPose(); Pose.drag(nh, 1 - k * 0.6); nh.j.shL.rotation.x -= k * 1.2; nh.j.shR.rotation.x -= k * 1.2;
      if (D.st > 0.85) { const q = smooth(clamp((D.st - 0.85) / 0.35, 0, 1)); D.npos.lerpVectors(D.npcFrom, inside.clone().setY(0.55), q); if (q >= 1) nh.root.visible = false; }
      if (D.st > 1.2 && !D._slam) { D._slam = true; Sfx.noise({ type: 'lowpass', freq: 260, gain: 0.5, dur: 0.18 }); }
      if (D.st > 1.75) { D.stage = 4; D.st = 0; }
    } else if (D.stage === 4) {
      D.st += dt; vg.position.x = D.park.x + 55 * Math.pow(D.st / 3.2, 2); D.van.setDoors(0);
      if ((D._eng = (D._eng || 0) - dt) <= 0) { D._eng = 0.1; const k = clamp(1 - vg.position.distanceTo(Player.pos) / 60, 0, 1); if (k > 0) Sfx.noise({ type: 'lowpass', freq: 200, gain: 0.22 * k, dur: 0.09 }); }
      if (D.st > 3.2) this.finish(D);
    }
    nh.root.position.copy(D.npos); nh.root.rotation.set(0, D.nyaw, 0);
    if (body && !D.finished) {
      body.root.visible = !D.hidden;
      if (!D.hidden) {
        body.resetPose(); Pose.limp(body, D.t);
        if (D.stage === 0) Pose.limp(body, 0);
        const fy = D.stage >= 3 ? D.head.y : floorUnder(D.head) - 0.01;
        layBody(body, D.head, D.dir, D.roll, fy, D.stage >= 3 ? 0 : 0.12);
      }
    }
  },
  finish(D) {
    if (D.finished) return; D.finished = true;
    R.scene.remove(D.van.group); D.van.dispose(); R.scene.remove(D.npc.root); D.npc.dispose();
    this.list.splice(this.list.indexOf(D), 1);
    if (D.o.onDone) D.o.onDone(D);
  },
  cancel(D) {
    if (!D || D.finished) return; D.finished = true;
    if (D.van.group.parent) R.scene.remove(D.van.group); D.van.dispose(); if (D.npc.root.parent) R.scene.remove(D.npc.root); D.npc.dispose();
    const i = this.list.indexOf(D); if (i >= 0) this.list.splice(i, 1);
  },
  clear() { for (const D of this.list.slice()) this.cancel(D); this.list = []; }
};

/* ---------------- first-person hands for crawling and reviving ----------------
   Open hands with jointed fingers, a bandage roll and a gauze pad. */
function buildReviveVM(skinHex, sleeveHex) {
  const root = new THREE.Group(); root.visible = false;
  const skin = MAT.std(skinHex, 0.58), sleeve = MAT.std(sleeveHex, 0.9), cuffM = MAT.std(shade(sleeveHex, 0.72), 0.9);
  const nail = MAT.std(shade(skinHex, 1.18), 0.3), knuck = MAT.std(shade(skinHex, 0.92), 0.6);
  const white = MAT.std('#f3f1ea', 0.85), tape = MAT.std('#ece7da', 0.9, 0, { side: THREE.DoubleSide });
  const make = s => {
    const arm = grp(root);
    const wrist = V3(0, 0, 0), elbow = V3(s * 0.1, -0.2, 0.32);
    limbBetween(arm, elbow, wrist.clone().add(V3(0, 0, 0.01)), 0.031, skin);
    const sa = elbow.clone().lerp(wrist, -0.7), sb = elbow.clone().lerp(wrist, 0.45);
    limbBetween(arm, sa, sb, 0.046, sleeve);
    const cuff = mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 18), cuffM, arm); cuff.position.copy(sb); cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), wrist.clone().sub(elbow).normalize());
    const hand = grp(arm, 0, 0, 0);
    mesh(roundedBox(0.084, 0.028, 0.094, 0.013), skin, hand, 0, 0, -0.045);
    mesh(new THREE.SphereGeometry(0.03, 10, 8), skin, hand, s * 0.022, -0.006, -0.012).scale.set(1.1, 0.55, 1.2); // heel of the palm
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const L1 = [0.032, 0.036, 0.034, 0.027][i], L2 = L1 * 0.8;
      const b = grp(hand, s * (-0.03 + i * 0.02), 0.002, -0.088);
      mesh(capsule(0.0098, L1, 8), skin, b, 0, 0, -L1 / 2).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.0108, 8, 6), knuck, b, 0, 0.003, 0);
      const k2 = grp(b, 0, 0, -L1);
      mesh(capsule(0.0088, L2, 8), skin, k2, 0, 0, -L2 / 2).rotation.x = Math.PI / 2;
      mesh(new THREE.BoxGeometry(0.012, 0.003, 0.012), nail, k2, 0, 0.0085, -L2 + 0.005);
      b.rotation.y = s * (i - 1.5) * 0.05;
      fingers.push([b, k2]);
    }
    const th = grp(hand, -s * 0.044, -0.004, -0.03); th.rotation.set(0, s * 0.75, s * 0.35);
    mesh(capsule(0.011, 0.034, 8), skin, th, 0, 0, -0.02).rotation.x = Math.PI / 2;
    const th2 = grp(th, 0, 0, -0.04); mesh(capsule(0.0095, 0.024, 8), skin, th2, 0, 0, -0.014).rotation.x = Math.PI / 2;
    return { arm, hand, fingers, th, th2, s };
  };
  const R0 = make(1), L0 = make(-1);
  const roll = grp(R0.hand, 0, -0.045, -0.055);
  const rc = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.056, 18), white, roll); rc.rotation.z = Math.PI / 2;
  const core = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.058, 10), MAT.std('#cfc6b4', 0.8), roll); core.rotation.z = Math.PI / 2;
  const pad = mesh(roundedBox(0.09, 0.012, 0.075, 0.005), white, L0.hand, 0, -0.022, -0.05);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tape); root.add(strip); strip.visible = false;
  root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  return { root, R: R0, L: L0, roll, pad, strip };
}
function curlHand(H, c) {
  for (const [b, k2] of H.fingers) { b.rotation.x = -c * 1.15; k2.rotation.x = -c * 1.35; }
  H.th2.rotation.x = -c * 0.9; H.th.rotation.x = -c * 0.3;
}

/* ---------------- co-op teammate ---------------- */
class RemotePlayer {
  constructor(peer, pr) {
    this.peer = peer; this.n = cleanName(pr.n); this.uid = typeof pr.uid === 'string' ? pr.uid.slice(0, 80) : null;
    this.hum = makePlayerAvatar(pr.ap || DEFAULT_AP, {});
    this.root = this.hum.root; R.scene.add(this.root);
    this.wid = WEAPONS[pr.wid] ? pr.wid : 'pistol';
    this.gun = gunToHand(this.hum, this.wid);
    this.tag = makeSprite(this.n, { size: 44, color: '#ffffff', stroke: '#000', height: 0.22 }); this.tag.position.y = 2.25; this.root.add(this.tag);
    this.bag = makeBag(); this.bag.scale.setScalar(0.8); this.bag.position.set(0, -0.1, -0.2); this.bag.rotation.set(0.2, 0, Math.PI / 2); this.hum.j.chest.add(this.bag); this.bag.visible = false;
    const p = pr.p || [0, 0, 0];
    this.pos = V3(p[0], p[1], p[2]); this.net = this.pos.clone(); this.yaw = pr.r || 0; this.pitch = 0; this.sh = pr.sh || 0; this.st = 0; this.hp = 100; this.ph = 0; this.moving = false;
    this.w = 0; this.mk = false; this.bagOn = false; this.sd = null; this.sa = 0; this.stand = null; this.st_t = 0;
    this.bt = BLEED_TIME; this.rv = null; this.upT = 0; this.revK = 0; this.crawlPh = 0; this.trailD = 0; this.lieDir = V3(0, 0, 1); this.drag = null; this.t = 0;
    this.hl = addHighlight(this.hum);
    this.sign = makeDownSign(); this.sign.visible = false; R.scene.add(this.sign);
    this._q = new THREE.Quaternion();
  }
  sync(pr) {
    if (!pr || !pr.p) return;
    this.net.set(pr.p[0], pr.p[1], pr.p[2]);
    this.netYaw = pr.r || 0; this.pitch = pr.pi || 0; this.hp = pr.hp != null ? pr.hp : 100; this.w = pr.w | 0;
    this.bagOn = !!pr.bag; this.bag.visible = this.bagOn;
    if (pr.mk && !this.mk) this.putMask();
    this.bt = pr.bt | 0;
    this.rv = Array.isArray(pr.rv) ? [pr.rv[0] | 0, clamp((pr.rv[1] | 0) / 100, 0, 1)] : null;
    const st = clamp(pr.st | 0, 0, 3);
    if (st !== this.st) this.onSt(this.st, st);
    // Stand
    const sd = Array.isArray(pr.sd) && STANDS[pr.sd[0]] ? pr.sd : null;
    const sk = sd ? sd[0] + '|' + (sd[1] || '') : '';
    if (sk !== (this._sk || '')) { this._sk = sk; if (this.stand) { R.scene.remove(this.stand.root); this.stand = null; } if (sd) { this.stand = makeStand(sd[0], STAND_SKINS[sd[1]] ? sd[1] : null); R.scene.add(this.stand.root); this.st_t = 0; } }
    this.sa = pr.sa | 0;
    if ((pr.sh | 0) > this.sh) {
      const n = (pr.sh | 0) - this.sh; this.sh = pr.sh | 0;
      if (n < 20 && this.st === 0) {
        const m = this.gun.muzzle.getWorldPosition(V3());
        const dir = V3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.netYaw, 0, 'YXZ'));
        const r = Combat.raycast(V3(this.pos.x, this.pos.y + 1.62, this.pos.z), dir, 80);
        FX.tracer(m, r.point); FX.enemyFlash(m); Sfx.shot(this.wid === 'smg' ? 'smg' : this.wid === 'revolver' ? 'revolver' : 'pistol', this.pos);
        if (r.world) FX.impact(r.point, dir);
        if (Heist.host && Heist.active) Heist.onNoise(this.pos, 'shot');
      }
    }
  }
  onSt(prev, st) {
    this.st = st;
    if (st === 1) { this.lieDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.revK = 0; Sfx.tone({ freq: 300, to: 120, type: 'sawtooth', gain: 0.05, dur: 0.4 }); if (Heist.active) UI.toast(`${this.n} is down! Get to them and hold E for 3 seconds.`, '', 3500); }
    if (prev === 1 && st === 0) { this.upT = 1; this.upFromQ = this.root.quaternion.clone(); this.upFromHips = this.hum.j.hips.getWorldPosition(V3()); }
    if (st === 2 && prev !== 2) {
      if (this.drag) Drags.cancel(this.drag);
      const dir = prev === 1 ? this.lieDir.clone() : V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.drag = Drags.start({ body: this.hum, head: V3(this.pos.x, this.pos.y, this.pos.z), dir, roll: prev === 1 ? 0 : Math.PI, onDone: () => { this.drag = null; this.root.visible = false; } });
      if (this.stand) this.stand.root.visible = false;
      if (Heist.active) UI.toast(`Howler took ${this.n}!`, '', 3000);
    }
    if (prev >= 2 && st <= 1) { if (this.drag) { Drags.cancel(this.drag); this.drag = null; } this.pos.copy(this.net); this.root.visible = true; this.root.quaternion.identity(); if (st === 0 && Heist.active) UI.toast(`${this.n} is back in. Meryl traded a hostage.`, 'gold', 3000); }
  }
  putMask() {
    this.mk = true;
    applyMask(this.hum, maskTextureFrom(null));
    if (this.uid) Net.getMaskTex(this.uid).then(t => { if (t && this.root.parent) applyMask(this.hum, t); });
  }
  update(dt) {
    this.t += dt;
    const before = this.pos.clone();
    this.pos.lerp(this.net, 1 - Math.exp(-14 * dt));
    if (this.netYaw != null) this.yaw = dampAngle(this.yaw, this.netYaw, 14, dt);
    const sp = before.distanceTo(this.pos) / Math.max(dt, 1e-4);
    this.moving = sp > 1.5;
    const h = this.hum;
    this.tag.visible = this.st === 0;
    const meDown = Heist.life === 'downed';
    // the drag cinematic owns the body while Howler has them
    if (this.st >= 2) {
      this.hl.set(false); this.sign.visible = false;
      if (this.stand) this.stand.root.visible = false;
      if (!this.drag) this.root.visible = false;
      return;
    }
    this.root.visible = true;
    if (this.stand) this.stand.root.visible = this.st === 0;
    h.resetPose();
    if (this.st === 1) {
      // downed: crawling face down, or on their back while someone patches them up
      const rk = Heist.revivingOf(this.peer);
      this.revK = damp(this.revK, rk >= 0 ? 1 : 0, 4, dt);
      const crawling = sp > 0.15 && rk < 0;
      if (crawling) {
        this.crawlPh += dt * 4.2;
        const mv = this.pos.clone().sub(before).setY(0); if (mv.lengthSq() > 1e-6) { const m = mv.clone().normalize(); this.lieDir.lerp(m, 1 - Math.exp(-6 * dt)).normalize(); }
        this.trailD += sp * dt; if (this.trailD > 0.4) { this.trailD = 0; Blood.add(this.pos.clone().addScaledVector(this.lieDir, -0.7), rand(0.2, 0.32), 1.6, Math.atan2(this.lieDir.x, this.lieDir.z)); }
      }
      if (this.revK < 0.5) Pose.crawl(h, this.crawlPh, crawling ? 1 : 0.2);
      else Pose.hurt(h, this.t, rk > 0.86 ? smooth(clamp((rk - 0.86) / 0.06, 0, 1)) : 0);
      layBody(h, this.pos, this.lieDir, this.revK * Math.PI, this.pos.y);
      this.gun.group.visible = false;
      this.hl.set(true, '#ff3b30');
      this.sign.visible = Heist.revPeer !== this.peer; this.sign.position.set(this.pos.x, this.pos.y + 1.15, this.pos.z);
      const rev = rk >= 0; this.sign.draw(this.n, Math.max(0, this.bt), rev ? rk : this.bt / BLEED_TIME, rev);
      return;
    }
    this.sign.visible = false;
    this.hl.set(meDown, '#3aa0ff');
    if (this.upT > 0) {
      // getting back up after a revive: hips rise, body swings upright, knees tuck then straighten
      this.upT = Math.max(0, this.upT - dt / 0.95);
      const k = 1 - this.upT, a = smooth(k);
      const q = this._q.copy(this.upFromQ || this.root.quaternion).slerp(standQuat(this.yaw), a);
      const hipsUp = V3(this.pos.x, this.pos.y + h.legLen, this.pos.z), hipsLow = this.upFromHips || hipsUp;
      const tuck = Math.sin(k * Math.PI);
      h.set({ hipL: [-1.3 * tuck, 0, 0.1 * tuck], hipR: [-1.0 * tuck, 0, -0.1 * tuck], kneeL: [1.7 * tuck, 0, 0], kneeR: [1.4 * tuck, 0, 0], spine: [0.35 * tuck, 0, 0], shL: [-0.6 * tuck, 0, 0.3 * tuck], shR: [-0.9 * tuck, 0, -0.2 * tuck] });
      placeByHips(h, q, hipsLow.clone().lerp(hipsUp, smooth(clamp((k - 0.1) / 0.9, 0, 1))));
      this.gun.group.visible = false;
      if (this.upT <= 0) this.root.quaternion.identity();
      return;
    }
    this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw + Math.PI, 0);
    if (this.stand) {
      this.st_t += dt;
      const f = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = V3(-f.z, 0, f.x);
      // a humanoid Stand attacking floats out in front of its user and does the punching
      const sid = (this._sk || '').split('|')[0], front = standFrontAct(sid, this.sa), FS = front ? standFrontSpot(this.pos, f) : null;
      const tp = front ? FS.p : this.pos.clone().addScaledVector(r, 0.62).addScaledVector(f, this.sa ? 0.9 : -0.45);
      if (!front) tp.y += 0.22 + ((STANDS[sid] && STANDS[sid].lift) || 0) + Math.sin(this.st_t * 2.2) * 0.05;
      this.stand.root.position.lerp(tp, 1 - Math.exp(-(front ? 16 : 10) * dt)); this.stand.root.rotation.y = front ? FS.yaw : Math.atan2(f.x, f.z);
      this.stand.root.scale.setScalar(Math.min(1, 0.01 + this.st_t * 6));
      StandCtl.poseModel(this.stand, this.sa, this.st_t);
    }
    if (this.rv) {
      // kneeling over a downed teammate: press, wrap, tie, pull
      const k = smooth(clamp(this.rv[1] / 0.12, 0, 1));
      Pose.kneel(h, k * (this.rv[1] > 0.93 ? 1 - smooth((this.rv[1] - 0.93) / 0.07) * 0.5 : 1)); Pose.reviveArms(h, this.rv[1], this.t);
      this.gun.group.visible = false;
      return;
    }
    this.ph += dt * (2 + sp * 2.4);
    if (sp > 0.3) h.walk(this.ph, clamp(sp / 4.5, 0, 1)); else h.breathe(this.ph);
    this.gun.group.visible = this.w === 1;
    if (this.w === 1) { h.j.shR.rotation.set(-Math.PI / 2 - this.pitch, 0, 0.05); h.j.elR.rotation.set(0, 0, 0); h.j.shL.rotation.set(-1.35 - this.pitch, 0, -0.55); h.j.elL.rotation.set(-0.45, -0.3, 0); }
    else if (this.w === 2) { h.j.shL.rotation.set(-1.05, 0, -0.25); h.j.elL.rotation.set(-1.7, 0, 0); h.j.shR.rotation.set(-0.95, 0, 0.25); h.j.elR.rotation.set(-1.8, 0, 0); }
    h.j.head.rotation.x = -this.pitch * 0.5;
  }
  dispose() { if (this.drag) Drags.cancel(this.drag); R.scene.remove(this.root); R.scene.remove(this.sign); if (this.stand) R.scene.remove(this.stand.root); this.hum.dispose(); }
}

/* ---------------- the local player's side of all this (mixed into Heist) ---------------- */
Object.assign(Heist, {
  canCrawl: true,
  lifeSt() { return { alive: 0, downed: 1, dead: 2, out: 3 }[this.life] || 0; },
  initLife() {
    Object.assign(this, { life: 'alive', downsLeft: this.solo ? 0 : 1, hostLeft: 1, bleed: BLEED_TIME, deathSeq: null, custody: null, revPeer: null, revK: 0, revT: 0, revDone: 0, revSlot: 0, upT: 0, crawlPh: 0, trailD: 0, hbT: 0, allGoneT: 0, specI: 0, beingRevK: 0, _camP: null });
    const cf = Player.camFx; cf.dy = cf.pitch = cf.roll = 0; Player.camLock = false; Player.protT = 0;
    if (this.rvm) R.vmCam.remove(this.rvm.root);
    const ap = resolveAp(Save.data.ap); this.rvm = buildReviveVM(ap.skin, PLAYER_OUTFIT.shirt); R.vmCam.add(this.rvm.root);
    Blood.clear(); Drags.clear();
    $('#downed').hidden = true; $('#custody').hidden = true; document.body.classList.remove('downedFx');
  },
  cleanupLife() {
    Drags.clear(); Blood.clear();
    if (this.deathSeq && this.deathSeq.body) { R.scene.remove(this.deathSeq.body.root); this.deathSeq.body.dispose(); }
    this.deathSeq = null; this.custody = null; this.revPeer = null;
    if (this.rvm) { R.vmCam.remove(this.rvm.root); this.rvm = null; }
    const cf = Player.camFx; cf.dy = cf.pitch = cf.roll = 0; Player.camLock = false; Player.protT = 0; Player.canMove = true;
    $('#downed').hidden = true; $('#custody').hidden = true; document.body.classList.remove('downedFx');
  },
  hudFor(mode) {
    const play = mode === 'play';
    HUD.show({ vitals: play, ammo: play, hotbar: play, xhair: play, stand: play && !!StandCtl.id, heist: true, objective: true });
  },
  anyTeammateAlive() { for (const rp of this.remotes.values()) if (rp.st <= 1) return true; return false; },
  /* who (if anyone) is reviving me right now */
  revivedBy() { const mi = this.members.indexOf(this.me()); for (const rp of this.remotes.values()) if (rp.st === 0 && rp.rv && rp.rv[0] === mi) return { rp, k: rp.rv[1] }; return null; },
  /* progress of anyone reviving this peer, or -1 */
  revivingOf(peer) {
    if (this.revPeer === peer) return this.revK;
    const mi = this.members.indexOf(peer); if (mi < 0) return -1;
    for (const rp of this.remotes.values()) if (rp.peer !== peer && rp.st === 0 && rp.rv && rp.rv[0] === mi) return rp.rv[1];
    return -1;
  },
  /* Player hit 0 health */
  onPlayerDown() {
    if (!this.active || this.life !== 'alive') return;
    const c = this.myCarry(); if (c) this.request({ a: 'throw', i: c.i, p: [Player.pos.x, Player.pos.y + 0.5, Player.pos.z], v: [0, 0, 0] });
    StandCtl.desummon(true); Player.holster(true); this.cancelRevive(true);
    if (!this.solo && this.downsLeft > 0) this.goDown(); else this.die('hit');
  },
  goDown() {
    this.life = 'downed'; this.downsLeft--; this.bleed = BLEED_TIME; this.crawlPh = 0; this.beingRevK = 0;
    Player.downed = true; Player.hp = 0; Player.vel.set(0, 0, 0);
    this.hudFor('down'); document.body.classList.add('downedFx');
    $('#downed').hidden = false; $('#custody').hidden = true;
    Sfx.tone({ freq: 220, to: 80, type: 'sawtooth', gain: 0.09, dur: 0.7 });
    UI.toast("You're down! Crawl (WASD) toward a teammate: they glow blue. Howler won't shoot you while you're down.", '', 5200);
  },
  revive(by) {
    if (this.life !== 'downed') return;
    this.life = 'alive'; Player.downed = false; Player.hp = Player.maxHp * 0.5; this.upT = 1;
    Object.assign(Player.camFx, { dy: -1.26, pitch: 0.6, roll: -0.22 });
    $('#downed').hidden = true; document.body.classList.remove('downedFx'); this.hudFor('play'); HUD.hotbar();
    if (this.rvm) this.rvm.root.visible = false; R.vmOn = Player.slot > 0 || StandCtl.summoned;
    Player.protT = 1.2;
    Sfx.tone({ freq: 330, to: 660, type: 'triangle', gain: 0.08, dur: 0.35 });
    const rp = by && this.remotes.get(by);
    UI.toast(`${rp ? rp.n : 'A teammate'} got you up! Half health. Go down again and Howler takes you.`, 'gold', 4500);
  },
  die(why) {
    if (this.life === 'dead' || this.life === 'out') return;
    const wasDown = this.life === 'downed';
    this.life = 'dead'; Player.downed = false; Player.out = true; Player.hp = 0; Player.vel.set(0, 0, 0);
    StandCtl.desummon(true); Player.holster(true); this.cancelRevive(true);
    $('#downed').hidden = true; document.body.classList.remove('downedFx'); this.hudFor('dead'); HUD.interact(null);
    if (this.rvm) this.rvm.root.visible = false; R.vmOn = false;
    // a stand-in body for the cinematic
    const body = makePlayerAvatar(Save.data.ap, {}); R.scene.add(body.root);
    if (Player.masked) maskTextureFromURL(Save.data.maskImg || null).then(t => { if (body.root.parent) applyMask(body, t); });
    const dir = V3(-Math.sin(Player.yaw), 0, -Math.cos(Player.yaw));
    this.deathSeq = { t: 0, body, drag: null, camA: Player.yaw + Math.PI * 0.8 };
    this.deathSeq.drag = Drags.start({ body, head: Player.pos.clone(), dir, roll: wasDown ? 0 : Math.PI, onDone: () => this.afterDrag() });
    Player.camLock = true; this._camP = null;
    UI.banner(why === 'bleed' ? 'BLED OUT' : 'TAKEN DOWN', 'Howler is dragging you out');
    Sfx.tone({ freq: 160, to: 50, type: 'sawtooth', gain: 0.1, dur: 0.9 });
  },
  afterDrag() {
    const S = this.deathSeq; if (!S || !this.active) return;
    if (S.body) { R.scene.remove(S.body.root); S.body.dispose(); S.body = null; }
    S.drag = null;
    const name = Save.data.username || 'rookie';
    $('#custody').hidden = false;
    if (this.hostLeft > 0) {
      const total = this.solo ? CUSTODY_SOLO : CUSTODY_GROUP;
      this.custody = { t: total, total };
      $('#custodyTitle').textContent = 'IN HOWLER CUSTODY';
      this.merylCall(merylLine(this.solo ? MERYL_TRADE_SOLO : MERYL_TRADE_GROUP, name));
    } else {
      this.life = 'out'; this.custody = null;
      $('#custodyTitle').textContent = 'OUT OF THE HEIST';
      this.merylCall(merylLine(MERYL_NO_MORE, name));
    }
  },
  merylCall(line) {
    for (const d of [0, 280]) setTimeout(() => Sfx.tone({ freq: 880, to: 860, type: 'sine', gain: 0.05, dur: 0.2 }), d);
    setTimeout(() => {
      if (!this.active) return;
      UI.dlg.say('Meryl Mei Qi · phone call', line, { pitch: 290, cps: 40, auto: 3600 }).then(() => { if (this.active && UI.dlg.nameEl.textContent === 'Meryl Mei Qi · phone call') UI.dlg.hide(); });
    }, 650);
  },
  respawn() {
    const W = World.cur;
    this.custody = null; this.deathSeq = null; this.hostLeft--; this.life = 'alive'; this.downsLeft = this.solo ? 0 : 1;
    $('#custody').hidden = true; Player.camLock = false; this._camP = null;
    const mi = Math.max(0, this.members.indexOf(this.me()));
    Player.reset(W.spawn.clone().add(V3((mi % 2 ? 1 : -1) * Math.ceil(mi / 2) * 1.2, 0, 0)), W.yaw);
    Player.protT = 4;
    const g = Player.gun; if (g) { g.mag = g.def.mag; g.reserve = Math.max(g.reserve, Math.round(g.def.reserve * 0.5)); }
    this.hudFor('play'); HUD.hotbar();
    UI.banner('BACK IN', 'Meryl traded a hostage for you');
    UI.toast("You're back at the front entrance. That was your one hostage trade: if Howler takes you again, you're out.", 'gold', 6000);
  },
  /* ---- reviving a teammate (hold E, 3 seconds) ---- */
  startRevive(peer) {
    this.revPeer = peer; this.revT = 0; this.revK = 0; this.revSlot = Player.slot;
    Player.holster(true); StandCtl.desummon(true); Player.canMove = false; Player.vel.set(0, 0, 0); this.hold.key = null;
    Sfx.noise({ type: 'bandpass', freq: 900, q: 1, gain: 0.2, dur: 0.25 });
  },
  cancelRevive(silent) {
    if (!this.revPeer) return;
    this.revPeer = null; Player.canMove = true; this.revDone = silent ? 0 : 0.35; this._revCancel = true;
  },
  updateReviving(dt) {
    const rp = this.remotes.get(this.revPeer);
    const ok = rp && rp.st === 1 && Input.held('KeyE') && Player.enabled && Math.hypot(rp.pos.x - Player.pos.x, rp.pos.z - Player.pos.z) < 3.2;
    if (!ok) { this.cancelRevive(); HUD.interact(null); return; }
    this.revT += dt; this.revK = clamp(this.revT / REVIVE_TIME, 0, 1);
    // keep looking at them
    const eye = R.camera.position, d = V3(rp.pos.x - eye.x, rp.pos.y + 0.12 - eye.y, rp.pos.z - eye.z);
    Player.yaw = dampAngle(Player.yaw, Math.atan2(-d.x, -d.z), 6, dt);
    Player.pitch = damp(Player.pitch, clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) + 0.25, -1.2, 0.2), 6, dt);
    if ((this._rvS = (this._rvS || 0) - dt) <= 0) { this._rvS = 0.42; Sfx.noise({ type: 'bandpass', freq: rand(1200, 2200), q: 2, gain: 0.12, dur: 0.16 }); }
    const k = this.revK;
    HUD.interact(k < 0.3 ? `Pressing on ${rp.n}'s wound` : k < 0.75 ? `Wrapping a bandage` : k < 0.86 ? 'Tying it off' : `Pulling ${rp.n} up`, k);
    if (k >= 1) {
      Net.pemit('fx', { k: 'revive', t: this.revPeer, by: Net.myPeer });
      rp.revLock = this.t + 2.5; // their presence takes a moment to say they're up
      this.revPeer = null; this.revDone = 0.55; this._revCancel = false; Player.canMove = true;
      Sfx.tone({ freq: 392, to: 784, type: 'triangle', gain: 0.07, dur: 0.3 });
      UI.toast(`You got ${rp.n} back up!`, 'gold', 2400);
    }
  },
  /* ---- per frame ---- */
  updateLife(dt) {
    const cf = Player.camFx;
    Drags.update(dt);
    if (this.upT > 0) { this.upT = Math.max(0, this.upT - dt / 0.9); const k = smooth(1 - this.upT); cf.dy = -1.26 * (1 - k); cf.pitch = 0.6 * (1 - k); cf.roll = -0.22 * (1 - k); }
    if (this.life === 'downed') this.updateDownedLocal(dt);
    else if (this.life === 'alive') this.updateReviveVM(dt);
    else this.updateDeadCam(dt);
  },
  updateDownedLocal(dt) {
    const cf = Player.camFx, by = this.revivedBy();
    if (!by) this.bleed -= dt;
    const sp = Math.hypot(Player.vel.x, Player.vel.z), moving = sp > 0.2 && !by;
    if (moving) {
      this.crawlPh += dt * 4.2; this.trailD += sp * dt;
      if (this.trailD > 0.4) { this.trailD = 0; Blood.add(Player.pos.clone().addScaledVector(V3(-Math.sin(Player.yaw), 0, -Math.cos(Player.yaw)), -0.7), rand(0.2, 0.32), 1.6, Player.yaw); }
    }
    this.beingRevK = damp(this.beingRevK, by ? 1 : 0, 3.5, dt);
    cf.dy = damp(cf.dy, (moving ? Math.sin(this.crawlPh * 2) * 0.03 : 0) + this.beingRevK * 0.06, 10, dt);
    cf.roll = damp(cf.roll, (moving ? Math.sin(this.crawlPh) * 0.07 : 0.04) - this.beingRevK * 0.32, 6, dt);
    cf.pitch = damp(cf.pitch, this.beingRevK * 0.85, 4, dt);
    this.hbT -= dt;
    if (this.hbT <= 0) { this.hbT = lerp(0.55, 1.2, clamp(this.bleed / BLEED_TIME, 0, 1)); Sfx.tone({ freq: 64, to: 46, type: 'sine', gain: 0.16, dur: 0.12 }); setTimeout(() => Sfx.tone({ freq: 58, to: 42, type: 'sine', gain: 0.1, dur: 0.1 }), 150); }
    this.animCrawlVM(moving, by);
    const secs = Math.max(0, Math.ceil(this.bleed));
    $('#bleedBar').style.width = (clamp(this.bleed / BLEED_TIME, 0, 1) * 100).toFixed(1) + '%';
    $('#downedText').textContent = by ? `${by.rp.n} is reviving you… ${Math.floor(by.k * 100)}%` : this.anyTeammateAlive() ? `Bleeding out in ${secs}s. Crawl to a teammate (glowing blue).` : `Bleeding out in ${secs}s. Nobody is left standing to help you.`;
    if (this.bleed <= 0) this.die('bleed');
  },
  animCrawlVM(moving, by) {
    const vm = this.rvm; if (!vm) return;
    vm.root.visible = !by || this.beingRevK < 0.6; R.vmOn = vm.root.visible;
    vm.roll.visible = false; vm.pad.visible = false; vm.strip.visible = false;
    const ph = this.crawlPh, now = performance.now() / 1000;
    for (const [A, s, off] of [[vm.L, -1, 0], [vm.R, 1, Math.PI]]) {
      const c = Math.sin(ph + off), reach = moving ? (c + 1) / 2 : 0.3, lift = moving ? Math.max(0, Math.cos(ph + off)) * 0.05 : 0;
      A.arm.position.set(s * 0.17, -0.2 + lift - (1 - reach) * 0.03 + Math.sin(now * 9 + s) * 0.0015, lerp(-0.27, -0.58, reach));
      A.arm.rotation.set(-0.2 - lift * 2.5, s * 0.18, s * 0.12);
      curlHand(A, moving ? 0.4 - reach * 0.3 : 0.45 + Math.sin(now * 2.2 + s) * 0.04);
    }
  },
  updateReviveVM(dt) {
    const vm = this.rvm, cf = Player.camFx; if (!vm) return;
    if (this.revDone > 0) this.revDone = Math.max(0, this.revDone - dt);
    const active = !!this.revPeer;
    if (!active && this.revDone <= 0) {
      if (vm.root.visible) { vm.root.visible = false; R.vmOn = Player.slot > 0 || StandCtl.summoned; if (this.revSlot) { const s = this.revSlot; this.revSlot = 0; Player.selectSlot(s, true); } }
      if (this.upT <= 0) { cf.dy = damp(cf.dy, 0, 8, dt); cf.pitch = damp(cf.pitch, 0, 8, dt); cf.roll = damp(cf.roll, 0, 8, dt); }
      return;
    }
    vm.root.visible = true; R.vmOn = true;
    const t = performance.now() / 1000, k = this.revK;
    const tail = active ? 0 : 1 - this.revDone / (this._revCancel ? 0.35 : 0.55);
    const kneel = active ? smooth(clamp(this.revT / 0.35, 0, 1)) * (k > 0.88 ? 1 - smooth((k - 0.88) / 0.12) * 0.4 : 1) : (this._revCancel ? 1 - smooth(tail) : 0.6 * (1 - smooth(tail)));
    cf.dy = -0.82 * kneel; cf.roll = Math.sin(t * 1.3) * 0.012 * kneel; cf.pitch = damp(cf.pitch, 0, 6, dt);
    this.animReviveHands(active ? k : (this._revCancel ? k : 1), t, tail);
  },
  animReviveHands(p, t, drop) {
    const vm = this.rvm, L = vm.L, Rh = vm.R;
    const inK = smooth(clamp(this.revT / 0.3, 0, 1));
    const lp = V3(-0.05, -0.3, -0.48), rp = V3(0.13, -0.26, -0.42), lr = V3(-0.3, 0.15, 0.1), rr = V3(-0.25, -0.2, -0.15);
    let lc = 0.12, rc = 0.88;
    if (p < 0.3) {          // press the gauze on the wound, pull the bandage loose
      const q = smooth(clamp((p - 0.06) / 0.14, 0, 1));
      lp.y -= Math.abs(Math.sin(t * 8)) * 0.012 * q;
      rp.x += Math.sin(t * 3) * 0.012; rp.z += q * 0.03; rr.z += Math.sin(t * 3) * 0.1;
    } else if (p < 0.75) {  // wrap: the roll circles around the pressing hand three times
      const w = (p - 0.3) / 0.45 * TAU * 3;
      rp.set(lp.x + 0.02 + Math.cos(w) * 0.11, lp.y + 0.035 + Math.sin(w) * 0.06, lp.z + 0.02 - Math.sin(w) * 0.05);
      rr.set(-0.25 + Math.sin(w) * 0.25, -0.2 + Math.cos(w) * 0.3, -0.15);
      lp.y -= 0.006;
    } else if (p < 0.86) {  // tie it off: both hands tug apart
      const q = Math.sin(clamp((p - 0.75) / 0.11, 0, 1) * Math.PI);
      lp.x -= q * 0.07; rp.set(0.07 + q * 0.08, -0.29, -0.47); lc = 0.75; rc = 0.92;
    } else {                // grab their hand and haul them up
      const q = clamp((p - 0.86) / 0.14, 0, 1), reach = smooth(clamp(q / 0.45, 0, 1)), pull = smooth(clamp((q - 0.45) / 0.55, 0, 1));
      lp.set(-0.06, lerp(-0.3, -0.21, reach) + pull * 0.1, lerp(-0.48, -0.6, reach) + pull * 0.26);
      rp.set(0.06, lerp(-0.26, -0.21, reach) + pull * 0.1, lerp(-0.42, -0.6, reach) + pull * 0.26);
      lr.set(lerp(-0.3, 0.2, reach) + pull * 0.3, 0.25, 0.05); rr.set(lerp(-0.25, 0.2, reach) + pull * 0.3, -0.25, -0.05);
      lc = rc = lerp(0.08, 0.95, smooth(clamp((q - 0.38) / 0.14, 0, 1)));
    }
    const low = (1 - inK) * 0.45 + smooth(clamp(drop, 0, 1)) * 0.5 - 0.17; // -0.135 lifts the work into the lower half of the view
    L.arm.position.set(lp.x, lp.y - low, lp.z); L.arm.rotation.set(lr.x, lr.y, lr.z);
    Rh.arm.position.set(rp.x, rp.y - low, rp.z); Rh.arm.rotation.set(rr.x, rr.y, rr.z);
    curlHand(L, lc); curlHand(Rh, rc);
    vm.pad.visible = p < 0.8; vm.roll.visible = p > 0.08 && p < 0.84;
    vm.roll.rotation.x = p > 0.3 && p < 0.75 ? -(p - 0.3) * 60 : 0;
    const strip = vm.strip; strip.visible = p > 0.3 && p < 0.84;
    if (strip.visible) {
      vm.root.updateMatrixWorld(true);
      const a = vm.root.worldToLocal(vm.roll.getWorldPosition(V3())), b = vm.root.worldToLocal(vm.pad.getWorldPosition(V3()));
      const d = b.clone().sub(a), len = d.length();
      if (len > 1e-4) {
        const Y = d.multiplyScalar(1 / len), Z = V3(0, 0, 1).addScaledVector(Y, -Y.z).normalize(), X = V3().crossVectors(Y, Z);
        strip.quaternion.setFromRotationMatrix(_bm.makeBasis(X, Y, Z)); strip.position.copy(a).lerp(b, 0.5); strip.scale.set(0.042, len, 1);
      }
    }
  },
  updateDeadCam(dt) {
    const S = this.deathSeq;
    if (S && S.drag) {
      const D = S.drag; S.t += dt; S.camA += dt * 0.12;
      const tgt = D.stage >= 3 ? D.van.group.position.clone().add(V3(-1.2, 1.1, 0)) : D.head.clone().add(V3(0, 0.35, 0));
      this.placeCam(tgt, tgt.clone().add(V3(Math.sin(S.camA) * 3.8, 2.5, Math.cos(S.camA) * 3.8)), dt, 5);
      return;
    }
    // in custody or out: watch a teammate (mouse orbits, click switches), or circle the building
    const live = [...this.remotes.values()].filter(rp => rp.st <= 1);
    let watching = null;
    if (live.length) {
      if (Input.mouse.lDown) this.specI++;
      watching = live[this.specI % live.length];
      const tgt = watching.pos.clone().add(V3(0, watching.st === 1 ? 0.5 : 1.5, 0));
      const pt = clamp(Player.pitch, -1.0, 0.6);
      this.placeCam(tgt, tgt.clone().add(V3(Math.sin(Player.yaw) * Math.cos(pt) * 3.6, 0.6 - Math.sin(pt) * 3.6, Math.cos(Player.yaw) * Math.cos(pt) * 3.6)), dt, 10);
    } else {
      const b = World.cur.b, c = V3(0, 3, b ? b.BD / 2 : 10), r = b ? Math.max(b.BW, b.BD) * 0.8 + 10 : 26;
      this.orbA = (this.orbA || 0) + dt * 0.07;
      this.placeCam(c, c.clone().add(V3(Math.sin(this.orbA) * r, 10, -Math.abs(Math.cos(this.orbA)) * r - 4)), dt, 2);
    }
    const tx = $('#custodyText'), bar = $('#custodyBar');
    const spec = watching ? ` Watching ${watching.n} (click to switch).` : '';
    if (this.life === 'out') { tx.textContent = 'No hostages left to trade.' + spec; bar.style.width = '0%'; return; }
    const C = this.custody; if (!C) return;
    const can = this.solo || this.anyTeammateAlive();
    if (can) C.t -= dt;
    tx.textContent = (can ? `Meryl is trading a hostage for you. Back in ${Math.max(0, Math.ceil(C.t))}s.` : 'Nobody on your crew is standing, so Meryl can\'t make the trade.') + spec;
    bar.style.width = (clamp(1 - C.t / C.total, 0, 1) * 100).toFixed(1) + '%';
    if (C.t <= 0) this.respawn();
  },
  placeCam(tgt, want, dt, k) {
    const d = want.clone().sub(tgt), L = d.length(); if (L < 1e-4) return; d.multiplyScalar(1 / L);
    let t = L; for (const b of Phys.boxes()) { const h = rayBox(tgt, d, b, t); if (h < t) t = h; }
    const p = tgt.clone().addScaledVector(d, Math.max(0.35, t - 0.25));
    if (!this._camP) this._camP = p.clone(); else this._camP.lerp(p, 1 - Math.exp(-k * dt));
    R.camera.position.copy(this._camP); R.camera.lookAt(tgt);
  }
});
