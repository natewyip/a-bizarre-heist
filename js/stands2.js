'use strict';
/* =========================================================
   stands2.js — two common Stands (our own designs)
     Mattekudasai     · a green hooded bird-rabbit that copies things
     Smooth Operators · four little helpers on treads, the first group Stand
   Their names and stats live in stands.js (so a save that holds one loads
   cleanly); this file adds their models, first-person arms and kits.
   ========================================================= */
const S2 = {
  mat(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.05 }, o || {})); },
  ghost(c, op = 0.45) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }); },
  disc(parent, x, y, z, r, axis, mat, th = 0.026) {
    const d = mesh(new THREE.CylinderGeometry(r, r, th, 18), mat, parent, x, y, z);
    if (axis === 'x') d.rotation.z = Math.PI / 2; else if (axis === 'z') d.rotation.x = Math.PI / 2;
    return d;
  },
  cone(parent, r, hgt, mat, x, y, z, rx = 0, ry = 0, rz = 0) { const c = mesh(new THREE.ConeGeometry(r, hgt, 10), mat, parent, x, y, z); c.rotation.set(rx, ry, rz); return c; },
  floorAt(p, base) { const fy = floorUnder(V3(p.x, (base != null ? base : p.y) + 0.6, p.z)); return fy; },
  /* a dead guard whose face got taken: paint the head plain skin */
  faceless(e) {
    const hm = e && e.hum; if (!hm || !hm.faceTex || e._faceless) return; e._faceless = true;
    const cv = hm.faceTex.canvas || hm.faceTex.image; if (!cv || !cv.getContext) return;
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = (hm.face && typeof hm.face.skin === 'string' && hm.face.skin) || '#c98f6a'; g.fillRect(0, 0, cv.width, cv.height);
    hm.faceTex.needsUpdate = true;
  },
  _parts: {},
  partTex(kind) {
    if (this._parts[kind]) return this._parts[kind];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#2a1a14';
    if (kind === 'eye') { g.fillStyle = '#fbfbf6'; g.beginPath(); g.ellipse(32, 32, 24, 15, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#5a3a20'; g.beginPath(); g.arc(32, 32, 10, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(32, 32, 5, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(28, 28, 2.5, 0, TAU); g.fill(); }
    else if (kind === 'nose') { g.fillStyle = '#d99a78'; g.beginPath(); g.moveTo(32, 8); g.quadraticCurveTo(46, 40, 48, 48); g.quadraticCurveTo(32, 58, 16, 48); g.quadraticCurveTo(18, 40, 32, 8); g.fill(); g.stroke(); g.fillStyle = '#6a3a28'; g.beginPath(); g.arc(25, 47, 3.5, 0, TAU); g.arc(39, 47, 3.5, 0, TAU); g.fill(); }
    else { g.fillStyle = '#c4444e'; g.beginPath(); g.moveTo(8, 32); g.quadraticCurveTo(20, 16, 32, 26); g.quadraticCurveTo(44, 16, 56, 32); g.quadraticCurveTo(32, 54, 8, 32); g.fill(); g.stroke(); g.strokeStyle = '#5a1a20'; g.beginPath(); g.moveTo(10, 32); g.quadraticCurveTo(32, 38, 54, 32); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return (this._parts[kind] = t);
  },
  note(p) { Icon.float(p, pick(['note', 'notes', 'note']), '#ffffff', 0.26, 1.1); }
};
STANDS.matte.pal = ['#64c070', '#2c6b37', '#ff9a2e'];
STANDS.smooth.pal = ['#f4c63a', '#3b3b42', '#fff1b0'];
if (typeof VAULT_STAND_TAB !== 'undefined') Object.assign(VAULT_STAND_TAB, { matte: '#64c070', smooth: '#f4c63a' });

/* ======================= Mattekudasai: the model ======================= */
/* a small lime-green bird, about the size of a cat and hunched forward: a big hood for a head (a wide tube
   with its face tucked down inside, a short orange beak poking out), a grey dial on each side of the hood and
   one on its back, a fin along the top, a long tail sweeping up, thin arms with a spike down each forearm,
   grey dials on its knees and orange taloned feet. It floats at your shoulder (def.lift). */
S2.matteModel = function (standId, skinId) {
  const M = standMats(standId, skinId), root = new THREE.Group();
  const grey = S2.mat('#b6bcb0', { roughness: 0.3, metalness: 0.45 });
  const hoodM = M.m1.clone(); hoodM.side = THREE.DoubleSide;
  const inner = M.m2.clone(); inner.side = THREE.DoubleSide; inner.emissiveIntensity = 0;
  const U = new THREE.SphereGeometry(1, 18, 14);
  const E = (par, mat, x, y, z, sx, sy, sz) => { const m = mesh(U, mat, par, x, y, z); m.scale.set(sx, sy, sz); return m; };
  // a grey dial: a metal ring round a dark green face, turned to face along `axis`
  const dialAt = (par, x, y, z, r, axis) => {
    const g = grp(par, x, y, z);
    S2.disc(g, 0, 0, 0, r, 'y', grey, r * 0.34); S2.disc(g, 0, r * 0.07, 0, r * 0.6, 'y', M.m2, r * 0.34);
    mesh(new THREE.BoxGeometry(r * 0.16, r * 0.3, r * 0.48), grey, g, 0, r * 0.17, r * 0.24);
    g.quaternion.setFromUnitVectors(V3(0, 1, 0), axis.clone().normalize()); return g;
  };
  const body = grp(root), hips = grp(body, 0, 0.3, 0), j = { body, hips };
  E(hips, M.m1, 0, 0, -0.02, 0.1, 0.085, 0.11);                                    // haunches
  const spine = j.spine = grp(hips, 0, 0.03, 0);
  E(spine, M.m1, 0, 0.12, 0.02, 0.105, 0.15, 0.1);                                 // chest, round and hunched
  E(spine, M.m1, 0, 0.05, -0.035, 0.1, 0.1, 0.1);
  E(spine, M.m1, 0, 0.09, 0.07, 0.07, 0.1, 0.05);                                  // breast
  dialAt(spine, 0, 0.15, -0.085, 0.052, V3(0, 0.45, -1));                           // dial on the back
  const neck = j.neck = grp(spine, 0, 0.23, 0.04);
  E(neck, M.m1, 0, 0.02, 0, 0.055, 0.07, 0.055);
  const head = j.head = grp(neck, 0, 0.07, 0.01);
  // the hood: a round cowl with a wide opening facing forward (+z), a thick rolled rim round it and the
  // face deep inside: dark, two pale eyes and a short orange beak poking out
  const hood = grp(head, 0, 0.06, 0.025), R0 = 0.112, cut = 0.78;
  const shell = mesh(new THREE.SphereGeometry(R0, 30, 22, 0, Math.PI * 2, cut, Math.PI - cut), hoodM, hood);
  shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1.1, 1.06);                    // its open end turned to face +z
  const rr = R0 * Math.sin(cut), rz = R0 * Math.cos(cut) * 1.1;
  mesh(new THREE.TorusGeometry(rr, 0.017, 10, 32), M.m1, hood, 0, 0, rz);            // rolled rim (lies in xy, faces z)
  const faceM = S2.mat('#142017', { roughness: 0.7 });
  E(hood, faceM, 0, -0.004, 0.0, 0.088, 0.088, 0.075);                               // the dark face inside
  const eyeM = new THREE.MeshBasicMaterial({ color: '#f2ffd2' });
  for (const s of [-1, 1]) E(hood, eyeM, s * 0.03, 0.014, 0.07, 0.017, 0.019, 0.01);
  S2.cone(hood, 0.019, 0.06, M.m3, 0, -0.016, 0.088, Math.PI / 2);                   // short orange beak, out of the hood
  for (const s of [-1, 1]) dialAt(hood, s * 0.11, 0, -0.015, 0.042, V3(s, 0, 0));    // dials on the sides
  // a fin swept back along the top of the hood
  const fin = grp(hood, 0, 0.1, -0.035);
  S2.cone(fin, 0.032, 0.15, M.m1, 0, 0.02, -0.05, -1.2).scale.set(0.35, 1, 1);
  j.ears = [fin];
  // arms: thin, a dial at the shoulder, a long spike down the back of each forearm, three orange claws
  j.arms = [];
  for (const s of [-1, 1]) {
    const sh = grp(spine, s * 0.1, 0.15, 0.05); dialAt(sh, s * 0.014, 0, 0, 0.03, V3(s, 0, 0));
    limbBetween(sh, V3(0, 0, 0), V3(0, -0.09, 0.02), 0.022, M.m1);
    const el = grp(sh, 0, -0.09, 0.02); E(el, M.m1, 0, 0, 0, 0.023, 0.023, 0.023);
    limbBetween(el, V3(0, 0, 0), V3(0, -0.08, 0.03), 0.018, M.m1);
    S2.cone(el, 0.011, 0.17, M.m2, 0, -0.075, -0.03, Math.PI + 0.35);
    const hand = grp(el, 0, -0.08, 0.03); E(hand, M.m1, 0, 0, 0, 0.024, 0.022, 0.026);
    for (const dx of [-0.012, 0, 0.012]) S2.cone(hand, 0.006, 0.03, M.m3, dx, -0.026, 0.006, Math.PI);
    j.arms.push({ s, sh, el, hand });
  }
  // legs: a drumstick thigh, a dial on the knee, a thin shin raking back, a grey ankle ring, orange talons
  j.legs = [];
  for (const s of [-1, 1]) {
    const hp = grp(hips, s * 0.075, -0.01, 0);
    E(hp, M.m1, 0, -0.045, 0.02, 0.05, 0.075, 0.06);
    const kn = grp(hp, 0, -0.12, 0.05); dialAt(kn, s * 0.032, 0, 0, 0.032, V3(s, 0, 0));
    limbBetween(kn, V3(0, 0, 0), V3(0, -0.13, -0.05), 0.02, M.m1);
    const ft = grp(kn, 0, -0.13, -0.05);
    const ring = mesh(new THREE.TorusGeometry(0.022, 0.007, 8, 18), grey, ft, 0, 0.01, 0); ring.rotation.x = Math.PI / 2;
    E(ft, M.m3, 0, -0.016, 0.022, 0.03, 0.016, 0.045);
    for (const a of [-0.5, 0, 0.5]) S2.cone(ft, 0.008, 0.062, M.m3, Math.sin(a) * 0.03, -0.02, 0.05 + Math.cos(a) * 0.022, Math.PI / 2, 0, -a);
    S2.cone(ft, 0.007, 0.035, M.m3, 0, -0.02, -0.028, -Math.PI / 2);
    j.legs.push({ s, hp, kn, ft });
  }
  // the tail: long, sweeping back and up, a darker spike at the tip
  const tail = j.tail = grp(hips, 0, 0.02, -0.08);
  const tc = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0, 0.025, -0.12), V3(0, 0.12, -0.25), V3(0, 0.3, -0.32)]);
  mesh(taperTube(tc, 20, 10, u => lerp(0.055, 0.011, Math.pow(u, 0.8))), M.m1, tail);
  const tip = S2.cone(tail, 0.013, 0.08, M.m2, 0, 0.335, -0.335); tip.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(0, 1, -0.35).normalize());
  // the drone it rides (hidden until move 2)
  const dr = grp(root, 0, 0, 0), dm = S2.mat('#2b2f36', { roughness: 0.4, metalness: 0.4 }), rotM = S2.ghost('#cfe8ff', 0.35);
  mesh(roundedBox(0.36, 0.07, 0.36, 0.03), dm, dr, 0, -0.02, 0);
  const rotors = [];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const arm = mesh(new THREE.BoxGeometry(0.05, 0.025, 0.36), dm, dr, x * 0.13, -0.01, z * 0.13); arm.rotation.y = Math.atan2(x, z);
    const r = grp(dr, x * 0.26, 0.03, z * 0.26);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8), dm, r, 0, -0.02, 0);
    mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.004, 20), rotM, r);
    rotors.push(r);
  }
  mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: '#7dff8a', toneMapped: false }), dr, 0, 0, 0.19);
  dr.visible = false;
  SF.noShadow(dr);
  return {
    root, kit: 'mk', kind: 'matte', M, j, drone: dr, rotors, preview: { s: 1.9, y: 0.3 },
    idle(t, dt) { mattePose(this, 0, t, dt || 1 / 60); }
  };
};
/* 0 idle (floating, head tilting, tail swaying) · 1 jab (a lunge and a peck) · 2 four-arm barrage (arms
   flailing) · 3 riding the drone · 4 perched on a head, pecking */
function mattePose(m, act, t, dt) {
  const j = m.j, k = 1 - Math.exp(-14 * dt);
  const L = (o, key, v) => { o[key] = lerp(o[key], v, k); };
  const crouch = act === 3 || act === 4;
  L(j.hips.position, 'y', crouch ? 0.24 : 0.3);
  j.body.position.y = crouch ? 0 : Math.sin(t * 2.6) * 0.012;
  const lean = act === 4 ? 1.0 + Math.abs(Math.sin(t * 34)) * 0.35 : act === 1 ? 0.9 : act === 2 ? 0.72 : act === 3 ? 0.65 : 0.55 + Math.sin(t * 1.3) * 0.04;
  L(j.spine.rotation, 'x', lean);
  L(j.neck.rotation, 'x', act === 1 ? 0.25 : 0);
  // the hood keeps looking ahead whatever the body does; idle, it tilts its head like a bird
  L(j.head.rotation, 'x', -lean * 0.85 + (act === 4 ? 0.45 : 0));
  j.head.rotation.y = act === 0 ? Math.sin(t * 0.7) * 0.35 : 0;
  j.head.rotation.z = act === 0 ? Math.sin(t * 0.45) * 0.14 : 0;
  for (const e of j.ears) e.rotation.z = Math.sin(t * 3 + 1) * 0.08;
  j.tail.rotation.x = Math.sin(t * 2.1) * 0.08 + (act === 1 ? -0.3 : crouch ? -0.2 : 0);
  j.tail.rotation.y = Math.sin(t * 1.6) * 0.18;
  for (const a of j.arms) {
    const ph = a.s < 0 ? 0 : Math.PI; let sx = -0.2, ex = -0.9, sz = a.s * 0.25;
    if (act === 1 && a.s < 0) { sx = -1.4; ex = -0.1; }
    else if (act === 2) { const p = Math.sin(t * 42 + ph); sx = -1.2 + p * 0.45; ex = -0.2 - Math.max(0, -p) * 0.8; }
    else if (act === 3) { sx = -0.8; ex = -0.6; sz = a.s * 0.4; }
    else if (act === 4) { sx = -0.4; ex = -1.4; sz = a.s * 0.6; }
    else sx += Math.sin(t * 2.6 + ph) * 0.06;
    L(a.sh.rotation, 'x', sx); L(a.el.rotation, 'x', ex); L(a.sh.rotation, 'z', sz);
  }
  for (const g of j.legs) {
    const hx = crouch ? -1.1 : -0.15 + (act === 0 ? Math.sin(t * 2.6 + g.s) * 0.1 : 0), kx = crouch ? 1.4 : 0.2, fx = crouch ? -0.3 : 0;
    L(g.hp.rotation, 'x', hx); L(g.kn.rotation, 'x', kx); L(g.ft.rotation, 'x', fx); L(g.hp.rotation, 'z', g.s * (crouch ? 0.2 : 0.05));
  }
  m.drone.visible = act === 3;
  if (act === 3) for (const r of m.rotors) r.rotation.y += dt * 60;
}
S2.matteVM = function (standId, skinId) {
  const M = standMats(standId, skinId);
  const A = SF.ownArms(SF.skinHex(), PLAYER_OUTFIT.shirt);
  // copies of your own two arms, green and see-through, for the four-arm barrage
  const gm = S2.ghost(M.pal[0], 0.5), dupes = [];
  for (const [a, s] of [[A.R, 1], [A.L, -1]]) {
    const g = a.arm.clone(true); g.traverse(o => { if (o.isMesh) o.material = gm; });
    A.root.add(g); g.visible = false; dupes.push({ arm: g, base: a.base.clone(), s });
  }
  return { root: A.root, R: A.R, L: A.L, M: null, dupes, gm };
};

/* ======================= Mattekudasai: the kit ======================= */
const MK = {
  act: 0, actT: 0, barr: null, drone: null,
  keys: [['M1', 'Jab'], ['1', 'Four-Arm Barrage'], ['2', 'Drone Ride'], ['R', 'Return']],
  ckeys: [['3', 'Fake Footage']],
  reset() { this.barr = null; this.drone = null; this.act = 0; this.actT = 0; },
  rows(cd, mode) {
    if (mode === 'battle') return [['M1', 'Jab', cd.mj, 0.45], ['1', 'Four-Arm Barrage', cd.mb, 8], ['2', this.drone ? 'Call it back' : 'Drone Ride', this.drone ? 0 : cd.md, 12]];
    return [['3', 'Fake Footage (near a camera)', cd.mc, 25]];
  },
  battle() {
    const cd = StandCtl.cd;
    if (Input.mouse.l && (cd.mj || 0) <= 0 && !this.barr && !this.drone) this.jab();
    if (Input.pressed('Digit1')) { if ((cd.mb || 0) <= 0 && !this.barr && !this.drone) this.startBarrage(); else Sfx.deny(); }
    if (Input.pressed('Digit2')) { if (this.drone) this.endDrone(); else if ((cd.md || 0) <= 0 && !this.barr) this.startDrone(); else Sfx.deny(); }
  },
  tick(dt) {
    if (this.barr) this.tickBarrage(dt);
    if (this.drone) this.tickDrone(dt);
    StandCtl.act = this.drone ? (this.drone.mode === 'peck' || this.drone.mode === 'jump' ? 4 : 3) : this.barr ? 2 : this.actT > 0 ? this.act : 0;
  },
  always(dt) {
    if (this.actT > 0) { this.actT -= dt; if (this.actT <= 0) this.act = 0; }
    if (this.finT > 0) this.finT -= dt;
    if (!StandCtl.summoned) { this.barr = null; if (this.drone) this.endDrone(true); }
  },
  place(dt) {
    const S = StandCtl, m = S.model; if (!m) return;
    const D = this.drone;
    if (D) {
      m.root.scale.setScalar(damp(m.root.scale.x, 0.85, 10, dt));
      if (D.mode === 'peck' && D.e) { const hp = D.e.headPos(); m.root.position.set(hp.x - Math.sin(D.e.yaw) * 0.06, hp.y + 0.06, hp.z - Math.cos(D.e.yaw) * 0.06); m.root.rotation.y = D.e.yaw; }
      else { m.root.position.copy(D.pos); m.root.rotation.y = Math.atan2(D.dir.x, D.dir.z); }
      return;
    }
    if (m.root.scale.x < 0.99 && S.t > 0.2) m.root.scale.setScalar(damp(m.root.scale.x, 1, 10, dt));
    S.place(1 - Math.exp(-10 * dt));
  },
  pose(m, act, t) {
    if (!m.j) return;
    const dt = clamp(m._lt != null ? t - m._lt : 1 / 60, 0, 0.1) || 1 / 60; m._lt = t;
    mattePose(m, act, t, dt);
  },
  jab() {
    StandCtl.cd.mj = 0.45; this.act = 1; this.actT = 0.25;
    Sfx.noise({ type: 'bandpass', freq: 650, sweep: 220, q: 1, gain: 0.28, dur: 0.12 });
    const hits = StandCtl.hitCone(3.0, 0.6, 22, { stun: 0.2, force: 4 });
    for (const e of hits) { Sfx.punch(e.pos); FX.particles(e.chestPos(), 4, FX.geo.spark, FX.mat('#9cff9c', true), 3, 0.2, 4); }
    if (hits.length) Player.kick -= 0.015;
    StandCtl.noise();
  },
  startBarrage() {
    this.barr = { t: 0, dur: 1.15, tick: 0 }; StandCtl.cd.mb = 8;
    const f = StandCtl.fwd();
    FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(f, 2.2), 'マテマテマテ!', '#7dff8a', 0.4, 1.1);
    S9.swish(); StandCtl.noise();
  },
  tickBarrage(dt) {
    const B = this.barr; B.t += dt; B.tick += dt;
    if (B.tick > 0.065 && B.t < B.dur) {
      B.tick = 0;
      const hits = StandCtl.hitCone(3.0, 0.5, 4, { stun: 0.5 });
      if (hits.length) { Sfx.punch(hits[0].pos); for (const e of hits) FX.particles(e.chestPos(), 2, FX.geo.spark, FX.mat('#9cff9c', true), 3, 0.18, 4); }
      else if (Math.random() < 0.5) S9.swish();
    }
    if (B.t >= B.dur) {
      // the last punch lands with all four fists at once and throws them back
      this.barr = null; this.act = 1; this.actT = 0.3; this.finT = 0.3;
      const f = StandCtl.fwd();
      const hits = StandCtl.hitCone(3.3, 0.5, 26, { stun: 1.1, force: 9, push: V3(f.x * 7, 0, f.z * 7) });
      for (const e of hits) { Sfx.punch(e.pos); FX.particles(e.chestPos(), 10, FX.geo.spark, FX.mat('#7dff8a', true), 6, 0.35, 4); FX.text(e.headPos().add(V3(0, 0.4, 0)), 'ドン!', '#7dff8a', 0.4, 0.8); }
      FX.ring(Player.pos.clone().addScaledVector(f, 1.6), '#7dff8a', 2.4, 0.4); Player.kick -= 0.035;
      StandCtl.noise();
    }
  },
  /* ---- the drone ---- */
  startDrone() {
    const f = Player.forward(), p0 = R.camera.position.clone().addScaledVector(StandCtl.fwd(), 0.9); p0.y -= 0.35;
    this.drone = { mode: 'fly', t: 0, pos: p0, dir: f.clone(), n: 0, mul: 1, hit: new Set(), e: null, pk: 0, pecks: 0, jt: 0, jd: 0.32, from: null, snd: 0 };
    StandCtl.cd.md = 12;
    Sfx.noise({ type: 'bandpass', freq: 380, q: 3, gain: 0.12, dur: 0.4 }); S9.pop();
    FX.text(p0.clone().add(V3(0, 0.5, 0)), 'DRONE!', '#7dff8a', 0.34, 0.8);
  },
  endDrone(silent) {
    const D = this.drone; if (!D) return; this.drone = null;
    const m = StandCtl.model;
    if (!silent && m) { FX.puff(m.root.position.clone().add(V3(0, 0.3, 0)), '#bff5c0', 0.5, 0.5); S9.pop(); }
    if (D.e && D.e.sx) D.e.sx.mkPeck = 0;
  },
  nextTarget(D, from) {
    let best = null, bd = 8;
    for (const e of Enemies.list) {
      if (e.dead || D.hit.has(e.id)) continue;
      const d = e.pos.distanceTo(from); if (d < bd && losClear(from, e.headPos())) { bd = d; best = e; }
    }
    return best;
  },
  startPeck(D, e) { D.mode = 'peck'; D.e = e; D.pk = 0; D.pecks = 0; D.hit.add(e.id); D.n++; Sfx.punch(e.pos); FX.text(e.headPos().add(V3(0, 0.45, 0)), 'CLAMP!', '#7dff8a', 0.32, 0.7); },
  tickDrone(dt) {
    const D = this.drone; D.t += dt;
    if ((D.snd -= dt) <= 0 && D.mode !== 'peck') { D.snd = 0.12; Sfx.noise({ type: 'bandpass', freq: 520 + Math.random() * 60, q: 4, gain: 0.05, dur: 0.12 }); }
    if (D.mode === 'fly') {
      D.dir.lerp(Player.forward(), 1 - Math.exp(-5 * dt)).normalize();
      const prev = D.pos.clone(); D.pos.addScaledVector(D.dir, 9.5 * dt);
      if (!losClear(prev, D.pos)) { D.pos.copy(prev); D.mode = 'back'; FX.puff(D.pos, '#aaa', 0.3, 0.4); Sfx.noise({ type: 'lowpass', freq: 400, gain: 0.15, dur: 0.1 }); return; }
      for (const e of Enemies.list) { if (e.dead) continue; if (e.headPos().distanceTo(D.pos) < 0.95) { this.startPeck(D, e); return; } }
      if (D.t > 3.2) D.mode = 'back';
    } else if (D.mode === 'peck') {
      const e = D.e;
      if (e.dead) { D.pecks = 99; }
      else {
        D.pk += dt * D.mul;
        if (D.pk >= 0.085) {
          D.pk = 0; D.pecks++;
          Combat.damageEnemy(e, 5 * Player.dmgMul, { stun: 0.4, dir: V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)).negate() });
          Sfx.tone({ freq: 1500 + Math.random() * 300, to: 900, type: 'square', gain: 0.035, dur: 0.04 });
          if (Math.random() < 0.4) FX.particles(e.headPos().add(V3(Math.sin(e.yaw) * 0.1, -0.05, Math.cos(e.yaw) * 0.1)), 2, FX.geo.drop, FX.mat('#8a0f12'), 1.5, 0.3, 9.8);
          if (Math.random() < 0.25) FX.text(e.headPos().add(V3(rand(-0.25, 0.25), 0.35, 0)), 'ツン', '#7dff8a', 0.24, 0.5);
        }
      }
      if (D.pecks >= 9) {
        const from = e.headPos(), nx = D.n < 10 ? this.nextTarget(D, from) : null;
        if (nx) { D.mode = 'jump'; D.from = from.add(V3(0, 0.06, 0)); D.to = nx; D.jt = 0; D.mul *= 1.0125; D.jd = 0.32 / D.mul; D.e = null; S9.swish(); }
        else { D.mode = 'back'; D.e = null; D.pos.copy(from).add(V3(0, 0.3, 0)); }
      }
    } else if (D.mode === 'jump') {
      D.jt += dt; const k = clamp(D.jt / D.jd, 0, 1), to = D.to.headPos().add(V3(0, 0.06, 0));
      D.pos.lerpVectors(D.from, to, k); D.pos.y += Math.sin(Math.PI * k) * 0.9;
      D.dir.copy(to).sub(D.from).setY(0); if (D.dir.lengthSq() < 1e-4) D.dir.set(0, 0, 1); D.dir.normalize();
      if (k >= 1) { if (D.to.dead) { const nx = this.nextTarget(D, D.pos); if (nx && D.n < 10) { D.from = D.pos.clone(); D.to = nx; D.jt = 0; } else D.mode = 'back'; } else this.startPeck(D, D.to); }
    } else {
      const f = StandCtl.fwd(), home = Player.pos.clone().addScaledVector(SK.right(f), 0.62).add(V3(0, 1.0, 0));
      const d = home.clone().sub(D.pos), L = d.length();
      if (L < 0.5 || D.t > 9) { this.endDrone(true); return; }
      D.dir.copy(d).normalize(); D.pos.addScaledVector(D.dir, Math.min(L, 13 * dt));
    }
  },
  /* ---- casing: copy a camera. The fake footage shorts out the real one for good ---- */
  casing() {
    if (Input.pressed('Digit3')) { if ((StandCtl.cd.mc || 0) > 0) Sfx.deny(); else this.copyCam(); }
  },
  copyCam() {
    const W = World.cur;
    if (!Heist.active || !W || !W.cams) { UI.toast('No cameras here.', '', 1600); Sfx.deny(); return; }
    const eye = R.camera.position; let best = null, bd = 12;
    for (const c of W.cams) {
      if (Stealth.camOff(c)) continue;
      const p = c.head.getWorldPosition(V3()), d = p.distanceTo(eye);
      if (d < bd && losClear(eye, p.clone().add(V3(0, -0.12, 0)))) { bd = d; best = c; }
    }
    if (!best) { UI.toast('Get within sight of a working camera first.', '', 1800); Sfx.deny(); return; }
    StandCtl.cd.mc = 25;
    const c = best, gm = new THREE.MeshBasicMaterial({ color: '#46d35a', transparent: true, opacity: 0.6, depthWrite: false }), dupe = c.g.clone(true);
    dupe.traverse(o => { if (o.isMesh) o.material = gm; });
    const side = V3(Math.cos(c.curYaw), 0, -Math.sin(c.curYaw)).multiplyScalar(0.32);
    dupe.position.copy(c.g.position);
    FX.text(c.pos.clone().add(V3(0, 0.45, 0)), 'COPY', '#7dff8a', 0.32, 0.9); S9.pop();
    FX.add(dupe, 1.3, (e) => {
      const k = e.t / e.life;
      dupe.position.copy(c.g.position).addScaledVector(side, smooth(clamp(k * 3, 0, 1)));
      gm.opacity = k < 0.6 ? 0.35 + Math.abs(Math.sin(e.t * 40)) * 0.35 : 0.6 * (1 - (k - 0.6) / 0.4);
      if (!e.done && k > 0.55) { e.done = true; Stealth.killCam(c.i, true); }
    });
    UI.toast('Fake footage. The camera shorted out and stays down.', 'gold', 2400);
  },
  vm(dt) {
    const S = StandCtl, vm = S.vm; if (!vm) return;
    const t = S.t, intro = clamp(t * 4, 0, 1), sw = Player.sway, act = S.act;
    const base = -sw.y + Math.sin(t * 2.2) * 0.01 - (1 - intro) * 0.4;
    for (const [a, s] of [[vm.R, 1], [vm.L, -1]]) {
      let x = sw.x, y = base, z = 0, rx = 0, ry = 0, rz = 0;
      // the jab is the bird's (it darts up beside you); your hands only swing in on the barrage's last four-fist hit
      if (act === 1 && this.finT > 0) { const k = Math.sin(clamp(1 - this.finT / 0.3, 0, 1) * Math.PI); z -= k * 0.42; x -= s * k * 0.06; y += k * 0.05; }
      else if (act === 2) { const p = Math.abs(Math.sin(t * 40 + (s > 0 ? 0 : 1.6))); z -= p * 0.36; y += 0.03; x -= s * 0.03; }
      else if (act === 3 || act === 4) { x += s * 0.04; y -= 0.06; rx = -0.15; }
      armSet(a, x, y, z, rx, ry, rz);
    }
    const on = act === 2 || this.finT > 0;
    vm.dupes.forEach((d, i) => {
      d.arm.visible = on;
      if (!on) return;
      const p = Math.abs(Math.sin(t * 40 + (i ? 3.1 : 4.7)));
      d.arm.position.set(d.base.x - d.s * 0.07 + sw.x, d.base.y + base + 0.13, d.base.z - p * 0.36 - 0.02);
      d.arm.rotation.set(-0.08, d.s * 0.12, d.s * 0.15);
    });
    if (vm.gm) vm.gm.opacity = 0.38 + Math.sin(t * 30) * 0.08;
  }
};

/* ======================= Smooth Operators: the model ======================= */
S2.treadTex = function () {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#26262b'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#0d0d10'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 16, 3);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); return t;
};
S2.makeOp = function (parent, M, treadMat) {
  const g = grp(parent), wheels = [], spokeM = S2.mat('#d8d8d8', { metalness: 0.6, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const tr = grp(g, s * 0.068, 0.04, 0);
    mesh(new THREE.CapsuleGeometry(0.034, 0.1, 4, 12), treadMat, tr).rotation.x = Math.PI / 2;
    const wh = grp(tr, s * 0.03, 0, 0);
    S2.disc(wh, 0, 0, 0, 0.03, 'x', M.m2, 0.012);
    for (const a of [0, Math.PI / 2]) { const sp = mesh(new THREE.BoxGeometry(0.014, 0.05, 0.007), spokeM, wh, s * 0.004, 0, 0); sp.rotation.x = a; }
    mesh(new THREE.SphereGeometry(0.009, 8, 6), M.m1, wh, s * 0.008, 0, 0);
    wheels.push(wh);
  }
  const body = grp(g, 0, 0.085, 0);
  mesh(new THREE.BoxGeometry(0.1, 0.03, 0.075), M.m2, body, 0, 0, 0);
  mesh(new THREE.SphereGeometry(0.05, 14, 10), M.m1, body, 0, 0.06, 0).scale.set(1, 1.2, 0.85);
  const head = grp(body, 0, 0.145, 0);
  mesh(new THREE.SphereGeometry(0.048, 16, 12), M.m1, head);
  const eyeM = new THREE.MeshBasicMaterial({ color: '#1a1a1a' });
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.009, 8, 6), eyeM, head, s * 0.018, 0.008, 0.043).scale.set(1, 1.5, 0.6);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = grp(body, s * 0.056, 0.09, 0);
    limbBetween(sh, V3(0, 0, 0), V3(0, -0.06, 0), 0.012, M.m1);
    const el = grp(sh, 0, -0.06, 0);
    limbBetween(el, V3(0, 0, 0), V3(0, -0.055, 0), 0.011, M.m1);
    const hand = mesh(new THREE.SphereGeometry(0.016, 8, 6), M.m1, el, 0, -0.06, 0);
    arms.push({ s, sh, el, hand });
  }
  g.scale.setScalar(1.3);
  SF.noShadow(g);
  return { g, body, head, arms, wheels };
};
const SOP_FORM = [[0, 0.2], [-0.2, 0], [0.2, 0], [0, -0.2]];
S2.opsModel = function (standId, skinId) {
  const M = standMats(standId, skinId), root = new THREE.Group();
  const tt = S2.treadTex(), treadMat = new THREE.MeshStandardMaterial({ map: tt, roughness: 0.8 });
  const ops = SOP_FORM.map(([x, z]) => { const o = S2.makeOp(root, M, treadMat); o.g.position.set(x, 0, z); o.fx = x; o.fz = z; return o; });
  return {
    root, kit: 'sop', kind: 'ops', M, ops, tread: tt, spd: 0, world: false,
    idle(t, dt) { sopPose(this, 0, t, dt || 1 / 60); }
  };
};
/* 0 idle · 1 shove · 3 dash · 4 stealing a face · 5 holding on to you · 6 throwing bullets back · 7 carrying loot */
function sopPose(m, act, t, dt) {
  const k = 1 - Math.exp(-14 * dt), spin = (m.spd || 0) * dt / 0.03;
  m.tread.offset.y -= (m.spd || 0) * dt * 3;
  m.ops.forEach((o, i) => {
    for (const w of o.wheels) w.rotation.x += spin + (act === 0 && !m.spd ? 0 : 0);
    o.head.rotation.y = Math.sin(t * 1.3 + i * 1.7) * 0.25; o.head.rotation.x = act === 3 ? -0.3 : 0;
    o.body.rotation.x = lerp(o.body.rotation.x, act === 3 ? -0.25 : act === 7 ? 0.05 : 0, k);
    for (const a of o.arms) {
      let sx = -1.25 + Math.sin(t * 3 + i + a.s) * 0.12, ex = -0.25, sz = 0;
      if (act === 1) { sx = -1.6; ex = 0; }
      else if (act === 3) { sx = -2.75 + Math.sin(t * 14 + i * 1.3 + a.s) * 0.35; ex = 0.2; sz = a.s * 0.25; }
      else if (act === 4) { sx = -2.2 + Math.sin(t * 20 + i) * 0.5; ex = -0.6; }
      else if (act === 5) { sx = -1.5; ex = -1.2; sz = -a.s * 0.4; }
      else if (act === 6) { const thr = (Math.floor(t * 6.25) % 4) === i; sx = thr && a.s > 0 ? -2.9 : -1.0; ex = thr && a.s > 0 ? 0.3 : -0.8; }
      else if (act === 7) { sx = -3.0; ex = 0.1; sz = a.s * 0.2; }
      a.sh.rotation.x = lerp(a.sh.rotation.x, sx, k); a.el.rotation.x = lerp(a.el.rotation.x, ex, k); a.sh.rotation.z = lerp(a.sh.rotation.z, sz, k);
    }
  });
}
/* set the four on their own spots in the world (each op's own position + yaw) */
S2.opsWorld = function (m, on) {
  if (on === m.world) return; m.world = on;
  if (on) { m.root.position.set(0, 0, 0); m.root.rotation.set(0, 0, 0); m.root.scale.setScalar(1); }
  else m.ops.forEach(o => { o.g.position.set(o.fx, 0, o.fz); o.g.rotation.set(0, 0, 0); });
};
/* a chain of operators following a leader along its trail */
S2.trail = function (T, lead, gap, n) {
  if (!T.pts.length || T.pts[T.pts.length - 1].distanceTo(lead) > 0.04) { T.pts.push(lead.clone()); if (T.pts.length > 160) T.pts.shift(); }
  const out = [lead.clone()];
  let need = gap, acc = 0, i = T.pts.length - 1, prev = lead;
  while (out.length < n && i >= 0) {
    const p = T.pts[i], d = prev.distanceTo(p);
    if (acc + d >= need) { const k = (need - acc) / Math.max(d, 1e-6); out.push(prev.clone().lerp(p, k)); prev = out[out.length - 1]; acc = 0; need = gap; continue; }
    acc += d; prev = p; i--;
  }
  while (out.length < n) out.push((T.pts[0] || lead).clone());
  return out;
};
S2.opsVM = function (standId, skinId) {
  const M = standMats(standId, skinId), A = SF.ownArms(SF.skinHex(), PLAYER_OUTFIT.shirt);
  const tt = S2.treadTex(), treadMat = new THREE.MeshStandardMaterial({ map: tt, roughness: 0.8 });
  // two little operators hang on to your forearms while they catch bullets
  const cling = [[A.R, 1], [A.L, -1]].map(([a, s]) => { const o = S2.makeOp(a.arm, M, treadMat); o.g.scale.setScalar(0.55); o.g.position.set(s * 0.19, -0.2, -0.16); o.g.rotation.set(0.3, s * 0.9, 0); o.g.visible = false; return o; });
  SF.noShadow(A.root);
  return { root: A.root, R: A.R, L: A.L, M: null, cling, tread: tt };
};

/* ======================= Smooth Operators: the kit ======================= */
const SOP = {
  act: 0, actT: 0, dash: null, hold: null, pilot: null,
  keys: [['M1', 'Shove'], ['1', 'Face Thief'], ['2', 'Bullet Catch'], ['R', 'Return']],
  ckeys: [['3', 'Operator Scout']],
  reset() { if (this.pilot) this.endPilot('reset', true); if (this.dash) this.endDash(true); if (this.hold) this.endHold(true); this.act = 0; this.actT = 0; },
  rows(cd, mode) {
    if (mode === 'battle') return [['M1', 'Shove', cd.sm, 0.5], ['1', 'Face Thief', cd.sd, 10], ['2', this.hold ? (this.hold.mode === 'hold' ? `Catching (${this.hold.caught.length})` : 'Throwing back') : 'Bullet Catch', this.hold ? 0 : cd.sh, 14]];
    return [['3', this.pilot ? `Scouting · ${Math.ceil(this.pilot.t)}s` : 'Operator Scout', this.pilot ? 0 : cd.sc, 20]];
  },
  busy() { return !!(this.dash || (this.hold && this.hold.mode === 'throw')); },
  battle() {
    const cd = StandCtl.cd;
    if (this.dash) return;
    if (Input.mouse.l && (cd.sm || 0) <= 0 && !this.busy()) this.shove();
    if (Input.pressed('Digit1')) { if ((cd.sd || 0) <= 0 && !this.hold) this.startDash(); else Sfx.deny(); }
    if (Input.pressed('Digit2')) { if ((cd.sh || 0) <= 0 && !this.hold) this.startHold(); else Sfx.deny(); }
  },
  tick(dt) {
    if (this.dash) this.tickDash(dt);
    if (this.hold) this.tickHold(dt);
    StandCtl.act = this.dash ? (this.dash.steal ? 4 : 3) : this.hold ? (this.hold.mode === 'hold' ? 5 : 6) : this.actT > 0 ? this.act : 0;
  },
  always(dt) {
    if (this.actT > 0) { this.actT -= dt; if (this.actT <= 0) this.act = 0; }
    if (this.pilot) this.tickPilot(dt);
    if (!StandCtl.summoned) { if (this.dash) this.endDash(true); if (this.hold) this.endHold(true); }
  },
  place(dt) {
    const S = StandCtl, m = S.model; if (!m || !m.ops) return;
    if (this.dash) return; // tickDash moves them
    S2.opsWorld(m, false);
    m.root.visible = !this.hold;
    const f = S.fwd(), r = SK.right(f), tp = Player.pos.clone().addScaledVector(r, 0.75).addScaledVector(f, -0.2);
    const fy = S2.floorAt(tp, Player.pos.y); tp.y = fy > Player.pos.y - 1.5 && fy < Player.pos.y + 0.6 ? fy : Player.pos.y;
    const prev = m.root.position.clone();
    if (S.t < 0.05) m.root.position.copy(tp); else m.root.position.lerp(tp, 1 - Math.exp(-8 * dt));
    m.spd = damp(m.spd || 0, prev.distanceTo(m.root.position) / Math.max(dt, 1e-4), 10, dt);
    m.root.rotation.y = Math.atan2(f.x, f.z);
    m.root.scale.setScalar(Math.min(1, 0.01 + S.t * 6));
  },
  pose(m, act, t) {
    if (!m.ops) return;
    const dt = clamp(m._lt != null ? t - m._lt : 1 / 60, 0, 0.1) || 1 / 60; m._lt = t;
    sopPose(m, act, t, dt);
  },
  shove() {
    StandCtl.cd.sm = 0.5; this.act = 1; this.actT = 0.25;
    Sfx.noise({ type: 'bandpass', freq: 900, sweep: 300, q: 1, gain: 0.22, dur: 0.1 });
    const hits = StandCtl.hitCone(2.6, 0.55, 18, { stun: 0.25, force: 3 });
    for (const e of hits) { Sfx.punch(e.pos); FX.particles(e.chestPos(), 3, FX.geo.spark, FX.mat('#ffe27a', true), 3, 0.2, 4); }
    StandCtl.noise();
  },
  /* ---- 1: Face Thief. You ride along with them as they race forward ---- */
  startDash() {
    const m = StandCtl.model; if (!m || !m.ops) return;
    const f = StandCtl.fwd(), p = Player.pos.clone().addScaledVector(f, 0.55);
    this.dash = { t: 0, ent: { pos: p, vel: V3(), R: 0.2, H: 0.32, onGround: true }, trail: { pts: [] }, steal: null };
    S2.opsWorld(m, true); m.root.visible = true;
    Player.camLock = true; Player.canMove = false; Player.vel.set(0, 0, 0); R.vmOn = false; if (StandCtl.vm) StandCtl.vm.root.visible = false;
    StandCtl.cd.sd = 10; S9.swish(); Sfx.whoosh();
    FX.text(p.clone().add(V3(0, 0.8, 0)), 'SMOOTH!', '#ffe27a', 0.34, 0.8);
  },
  endDash(silent) {
    const D = this.dash; if (!D) return; this.dash = null;
    Player.camLock = false; Player.canMove = true; R.vmOn = Player.slot > 0 || StandCtl.summoned; if (StandCtl.vm) StandCtl.vm.root.visible = true;
    const m = StandCtl.model; if (m && m.ops) S2.opsWorld(m, false);
    if (!silent) S9.pop();
  },
  tickDash(dt) {
    const D = this.dash, m = StandCtl.model; if (!m) { this.endDash(true); return; }
    D.t += dt;
    const P = D.ent;
    if (!D.steal) {
      const f = V3(-Math.sin(Player.yaw), 0, -Math.cos(Player.yaw));
      P.vel.x = f.x * 12.5; P.vel.z = f.z * 12.5; P.vel.y -= 17 * dt;
      Phys.move(P, dt);
      for (const e of Enemies.list) {
        if (e.dead || Math.abs(e.pos.y - P.pos.y) > 1.6) continue;
        if (Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 0.85) { this.steal(D, e); break; }
      }
      if (D.t > 1.4) { this.endDash(); return; }
    } else {
      D.steal.t += dt;
      if (D.steal.t > 0.55 && !D.steal.done) this.takeFace(D);
      if (D.steal.t > 1.35) { this.endDash(); return; }
    }
    // the four: a leader and three behind it (or all over the victim)
    const pts = S2.trail(D.trail, P.pos, 0.26, 4), yaw = Math.atan2(-Math.sin(Player.yaw), -Math.cos(Player.yaw));
    m.ops.forEach((o, i) => {
      if (D.steal) {
        const e = D.steal.e, k = smooth(clamp(D.steal.t / 0.5, 0, 1)), hp = e.headPos(), fw = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
        const spot = [V3(-0.05, -0.12, 0), V3(0.05, -0.12, 0), V3(-0.06, 0.0, 0), V3(0.06, 0.0, 0)][i];
        const tgt = hp.clone().addScaledVector(fw, 0.13 + (i % 2) * 0.02).add(SK.right(fw).multiplyScalar(spot.x)).add(V3(0, spot.y, 0));
        o.g.position.lerpVectors(pts[i], tgt, k); o.g.rotation.set(-1.2 * k, Math.atan2(-fw.x, -fw.z), 0); o.g.scale.setScalar(1.3 * (1 - 0.4 * k));
      } else { o.g.position.copy(pts[i]); o.g.rotation.set(0, yaw, 0); o.g.scale.setScalar(1.3); }
    });
    m.spd = D.steal ? 0 : 12.5;
    // your view rides just behind the leader
    if (D.steal) {
      const e = D.steal.e, hp = e.headPos(), fw = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
      const cp = hp.clone().addScaledVector(fw, 0.75).add(V3(0, 0.05, 0));
      R.camera.position.lerp(cp, 1 - Math.exp(-8 * dt)); R.camera.lookAt(hp);
    } else {
      const f = V3(-Math.sin(Player.yaw), 0, -Math.cos(Player.yaw));
      R.camera.position.copy(P.pos).addScaledVector(f, -0.35).add(V3(0, 0.38, 0));
      R.camera.rotation.set(clamp(Player.pitch, -1.2, 1.2), Player.yaw, 0);
    }
  },
  steal(D, e) {
    D.steal = { e, t: 0, done: false };
    Combat.damageEnemy(e, 1, { stun: 2.5, dir: StandCtl.fwd() });
    Sfx.noise({ type: 'bandpass', freq: 1400, q: 2, gain: 0.15, dur: 0.3 }); S9.creak();
  },
  takeFace(D) {
    const S = D.steal, e = S.e; S.done = true;
    const m = StandCtl.model, hp = e.headPos(), fw = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
    // one part each: both eyes, the nose and the mouth
    ['eye', 'eye', 'nose', 'mouth'].forEach((kind, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: S2.partTex(kind), transparent: true, depthWrite: false }));
      sp.scale.setScalar(0.09); const p0 = hp.clone().addScaledVector(fw, 0.12).add(V3((i % 2 ? 0.04 : -0.04) * (i < 2 ? 1 : 0), i < 2 ? 0.03 : i === 2 ? -0.01 : -0.06, 0)); sp.position.copy(p0);
      const op = m && m.ops[i];
      FX.add(sp, 2.6, (fx) => { const k = clamp(fx.t / 0.35, 0, 1); if (op) { const hp2 = op.hand ? op.hand : op.arms[0].hand; const q = hp2.getWorldPosition(V3()); sp.position.lerpVectors(p0, q.add(V3(0, 0.05, 0)), smooth(k)); } sp.material.opacity = fx.t > 2.1 ? 1 - (fx.t - 2.1) / 0.5 : 1; });
    });
    S2.faceless(e);
    if (Heist.active && !Heist.solo) Net.pemit('fx', { k: 'faceless', e: e.id });
    const f = StandCtl.fwd();
    if (e.remote) for (let i = 0; i < 4; i++) Combat.damageEnemy(e, 400, { dir: f, force: 2 });
    else Combat.damageEnemy(e, 99999, { dir: f, force: 2 });
    FX.text(hp.clone().add(V3(0, 0.5, 0)), 'SMOOTH.', '#ffe27a', 0.4, 1.2);
    Sfx.noise({ type: 'highpass', freq: 2500, gain: 0.12, dur: 0.2 }); S9.pop(); setTimeout(() => S9.pop(), 90);
  },
  /* ---- 2: Bullet Catch ---- */
  startHold() {
    this.hold = { mode: 'hold', t: 3, caught: [], i: 0, iv: 0 };
    StandCtl.cd.sh = 14; S9.creak(); Sfx.blip(520);
    FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(StandCtl.fwd(), 2), 'HOLD ON!', '#ffe27a', 0.36, 0.9);
  },
  endHold(silent) { if (!this.hold) return; this.hold = null; Player.canMove = true; if (!silent) S9.pop(); },
  tickHold(dt) {
    const H = this.hold;
    if (H.mode === 'hold') {
      H.t -= dt;
      if (H.t <= 0) {
        if (!H.caught.length) { UI.toast('Nobody shot at you. The operators let go.', '', 1600); this.endHold(); return; }
        H.mode = 'throw'; H.i = 0; H.iv = 0.1; Player.canMove = false; Player.vel.x = Player.vel.z = 0;
        FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(StandCtl.fwd(), 2), `RETURN TO SENDER ×${H.caught.length}`, '#ffe27a', 0.34, 1.1);
      }
      return;
    }
    Player.protT = Math.max(Player.protT, 0.25); Player.canMove = false;
    H.iv -= dt;
    if (H.iv <= 0 && H.i < H.caught.length) {
      H.iv = 0.16;
      const c = H.caught[H.i], op = H.i % 4, f = StandCtl.fwd(), r = SK.right(f);
      const from = R.camera.position.clone().add(V3(0, -0.35, 0)).addScaledVector(r, [-0.25, 0.25, -0.12, 0.12][op]);
      const tgt = c.e && !c.e.dead ? c.e.chestPos() : c.from.clone().setY(Math.max(c.from.y, Player.pos.y) + 1.2);
      FX.tracer(from, tgt, '#ffe27a'); S9.swish();
      if (c.e && !c.e.dead) { const dir = tgt.clone().sub(from).setY(0).normalize(); Combat.damageEnemy(c.e, Math.max(16, c.d * 2.5) * Player.dmgMul, { dir, stun: 0.25 }); FX.blood(tgt, dir); Sfx.punch(c.e.pos); }
      H.i++;
    }
    if (H.i >= H.caught.length && H.iv <= 0) this.endHold();
  },
  onDamage(d, from) {
    const H = this.hold; if (!H) return d;
    if (H.mode === 'throw') return 0;
    if (!from) return d;
    // only bullets: a brawler's fist still lands
    let src = null, bd = 3;
    for (const e of Enemies.list) { if (e.dead) continue; const dd = Math.hypot(e.pos.x - from.x, e.pos.z - from.z); if (dd < bd) { bd = dd; src = e; } }
    if (src && src.type === 'brawler' && bd < 2) return d;
    H.caught.push({ e: src, from: from.clone(), d });
    const f = StandCtl.fwd(), p = R.camera.position.clone().addScaledVector(Player.forward(), 0.5).add(V3(rand(-0.2, 0.2), rand(-0.25, 0), 0));
    FX.particles(p, 3, FX.geo.spark, FX.mat('#ffe27a', true), 1.5, 0.15, 2);
    Sfx.tone({ freq: 2400, to: 1800, type: 'triangle', gain: 0.05, dur: 0.06 });
    if (H.caught.length % 3 === 1) FX.text(p.clone().addScaledVector(f, 0.6), 'CATCH', '#ffe27a', 0.22, 0.5);
    return 0;
  },
  /* ---- casing 3: Operator Scout. You stay put and whistle; you see through the lead operator ---- */
  casing() {
    if (Input.pressed('Digit3')) {
      if (this.pilot) this.endPilot('manual');
      else if ((StandCtl.cd.sc || 0) > 0) Sfx.deny();
      else this.startPilot();
    }
  },
  startPilot() {
    if (!Player.onGround) { Sfx.deny(); return; }
    const f = StandCtl.fwd(), start = Player.pos.clone().addScaledVector(f, 0.55);
    const m = makeStand('smooth', StandCtl.skin); S2.opsWorld(m, true); R.scene.add(m.root);
    const body = makePlayerAvatar(Save.data.ap || DEFAULT_AP, {}); body.root.position.copy(Player.pos); body.root.rotation.set(0, Player.yaw + Math.PI, 0); R.scene.add(body.root);
    if (Player.masked) applyMask(body, maskTextureFrom(null));
    this.pilot = { t: 60, ent: { pos: start, vel: V3(), R: 0.17, H: 0.34, onGround: true }, trail: { pts: [] }, m, body, carry: null, carryWait: 0, climb: false, holdT: 0, holdK: null, note: 0, mel: 0, melT: 0, bag: null, yaw: Player.yaw, beat: 0 };
    Player.holster(true); Player.camLock = true; Player.canMove = false; Player.vel.set(0, 0, 0); R.vmOn = false;
    S9.pop(); FX.puff(start.clone().add(V3(0, 0.2, 0)), '#fff3c0', 0.4, 0.5);
    UI.toast(Heist.active ? 'Operator Scout: you stay put and whistle. WASD drives the operators, walls are climbable, nobody notices them. E grabs loot, click breaks glass, 3 brings you back.' : 'Operator Scout: you stay put and whistle while you see through the lead operator. WASD drives them, walls are climbable, 3 brings you back. (Loot and glass only work in a heist.)', 'gold', 5200);
  },
  endPilot(why, silent) {
    const P = this.pilot; if (!P) return; this.pilot = null;
    const H = Heist, L = P.carry != null && H.active ? H.loot[P.carry] : null;
    if (L && L.state === 1 && L.holder === H.me()) {
      const p = P.ent.pos.clone().add(V3(0, 0.35, 0));
      H.request({ a: 'throw', i: L.i, p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], v: [0, 0, 0], so: 1 });
      if (!silent) UI.toast('The operators dropped the bag where they were.', '', 2400);
    }
    if (P.bag && P.bag.parent) P.bag.parent.remove(P.bag);
    if (P.m.root.parent) P.m.root.parent.remove(P.m.root);
    if (P.body.root.parent) P.body.root.parent.remove(P.body.root);
    try { P.body.dispose(); } catch (e) { }
    Player.camLock = false; Player.canMove = true; R.vmOn = Player.slot > 0 || StandCtl.summoned;
    StandCtl.cd.sc = 20;
    if (!silent) { FX.puff(P.ent.pos.clone().add(V3(0, 0.2, 0)), '#fff3c0', 0.4, 0.5); S9.pop(); if (why === 'time') UI.toast('The operators are back.', '', 1600); }
  },
  pilotLead() { return this.pilot ? this.pilot.ent.pos : null; },
  tickPilot(dt) {
    const P = this.pilot, H = Heist;
    // works anywhere you can case (heists and training); only loot needs a heist
    if (!World.cur || Player.masked || Player.maskT > 0 || Player.downed || Player.out || StandCtl.summoned || World.cur !== P.world && P.world) { this.endPilot('stop'); return; }
    P.world = World.cur;
    P.t -= dt; if (P.t <= 0) { this.endPilot('time'); return; }
    const E = P.ent;
    let fx = 0, fz = 0;
    if (!UI.menuOpen) { if (Input.held('KeyW')) fz += 1; if (Input.held('KeyS')) fz -= 1; if (Input.held('KeyD')) fx += 1; if (Input.held('KeyA')) fx -= 1; }
    const sn = Math.sin(Player.yaw), cs = Math.cos(Player.yaw);
    let wx = fx * cs - fz * sn, wz = -fx * sn - fz * cs; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
    const spd = 3.4;
    E.vel.x = damp(E.vel.x, wx * spd, 12, dt); E.vel.z = damp(E.vel.z, wz * spd, 12, dt);
    // climb anything in front of you
    P.climb = false;
    if (wl > 0.1) {
      const ax = E.pos.x + (wx / Math.max(wl, 1e-3)) * (E.R + 0.08), az = E.pos.z + (wz / Math.max(wl, 1e-3)) * (E.R + 0.08);
      for (const b of Phys.boxes()) { if (ax < b.min.x || ax > b.max.x || az < b.min.z || az > b.max.z) continue; if (b.min.y < E.pos.y + 0.3 && b.max.y > E.pos.y + 0.36) { P.climb = true; break; } }
    }
    if (P.climb) { E.vel.y = 2.4; E.onGround = false; } else E.vel.y -= 17 * dt;
    const before = E.pos.clone();
    Phys.move(E, dt);
    const moved = Math.hypot(E.pos.x - before.x, E.pos.z - before.z) / Math.max(dt, 1e-4);
    if (wl > 0.1) P.yaw = Math.atan2(wx, wz);
    // the four follow the leader; when they carry something they bunch up under it
    const m = P.m, carrying = P.carry != null && H.active;
    const pts = S2.trail(P.trail, E.pos, carrying ? 0.2 : 0.3, 4);
    m.ops.forEach((o, i) => {
      o.g.position.copy(pts[i]);
      if (carrying && i > 0) o.g.position.lerp(pts[0], 0.35);
      const ny = i ? Math.atan2(pts[i - 1].x - pts[i].x, pts[i - 1].z - pts[i].z) : P.yaw;
      o.g.rotation.set(P.climb ? -1.1 : 0, isFinite(ny) && pts[i].distanceTo(pts[Math.max(0, i - 1)]) > 0.02 ? ny : o.g.rotation.y, 0);
    });
    m.spd = moved;
    sopPose(m, carrying ? 7 : 0, SK.t, dt);
    // the bag rides on top of the four
    if (carrying) {
      const L = H.loot[P.carry];
      if (L && L.state === 1 && L.holder === H.me()) {
        P.carryWait = 0;
        if (!P.bag) { P.bag = makeBag(LOOT_INFO[L.type] && LOOT_INFO[L.type].heavy ? '#3b2f22' : '#24262b'); P.bag.scale.setScalar(0.7); R.scene.add(P.bag); }
        const c = V3(); for (const o of m.ops) c.add(o.g.position); c.multiplyScalar(0.25);
        P.bag.position.set(c.x, c.y + 0.5 + Math.sin(SK.t * 8) * 0.01, c.z); P.bag.rotation.y = P.yaw;
        const Z = World.cur.zone;
        if (Z && Math.hypot(E.pos.x - Z.c.x, E.pos.z - Z.c.z) < Z.r && (P.secT = (P.secT || 0) - dt) <= 0) { P.secT = 0.8; H.request({ a: 'secure', i: L.i }); }
      } else if ((P.carryWait -= dt) <= 0 || (L && L.state !== 1)) { P.carry = null; if (P.bag) { R.scene.remove(P.bag); P.bag = null; } }
    } else if (P.bag) { R.scene.remove(P.bag); P.bag = null; }
    // your view: just above the lead operator
    const lead = m.ops[0].g.position;
    R.camera.position.set(lead.x, lead.y + 0.36 + (P.climb ? 0.05 : 0), lead.z);
    R.camera.rotation.set(clamp(Player.pitch, -1.45, 1.45), Player.yaw, P.climb ? Math.sin(SK.t * 9) * 0.03 : 0);
    // meanwhile your body: hands behind the back, whistling, nodding to the beat
    S2.whistlePose(P.body, SK.t);
    P.body.root.position.copy(Player.pos);
    if ((P.melT -= dt) <= 0) {
      const MEL = [[659, 0.3], [784, 0.3], [880, 0.6], [784, 0.3], [659, 0.3], [587, 0.6], [523, 0.3], [587, 0.3], [659, 0.9], [0, 0.3], [587, 0.3], [659, 0.3], [784, 0.6], [659, 0.3], [587, 0.3], [523, 1.2]];
      const [fq, d] = MEL[P.mel % MEL.length]; P.mel++; P.melT = d;
      if (fq) { const near = Player.pos.distanceTo(R.camera.position), g = 0.045 * clamp(1 - near / 30, 0.25, 1); Sfx.tone({ freq: fq, to: fq * 1.01, type: 'sine', gain: g, dur: d * 0.85, attack: 0.03 }); }
      if (fq && P.mel % 3 === 0) { const hp = P.body.j.head.getWorldPosition(V3()); S2.note(hp.add(V3(rand(-0.15, 0.15), 0.35, 0))); }
    }
  },
  /* E / click while scouting (replaces the normal hold-E) */
  pilotInteract(dt) {
    const P = this.pilot, H = Heist, W = World.cur, lead = P.ent.pos;
    if (!P || !W) return;
    if (!H.active) {
      // training: nothing to steal here, so the operators just drive and climb
      HUD.interact('Scouting practice: loot and glass only work in heists', null, '3', true);
      P.holdK = null; return;
    }
    let best = null;
    const L = P.carry != null ? H.loot[P.carry] : null;
    if (L) {
      let tgt = null, bd = 1.8;
      for (const [peer, rp] of H.remotes) {
        if (rp.st !== 0 || Math.abs(rp.pos.y - lead.y) > 1.6) continue;
        const d = Math.hypot(rp.pos.x - lead.x, rp.pos.z - lead.z); if (d < bd) { bd = d; tgt = { peer, name: rp.n, pos: rp.pos }; }
      }
      if (Math.abs(Player.pos.y - lead.y) < 1.6 && Math.hypot(Player.pos.x - lead.x, Player.pos.z - lead.z) < bd) tgt = { self: true, name: 'yourself', pos: Player.pos };
      const nm = (LOOT_INFO[L.type] || { name: 'bag' }).name.toLowerCase();
      if (tgt) best = { key: 'give', text: `hand the ${nm} to ${tgt.name}`, time: 0.6, p: tgt.pos.clone().add(V3(0, 1.1, 0)), act: () => this.handOff(tgt) };
      else { HUD.interact(`Carrying the ${nm} · bring it to a teammate or back to yourself and hold E · or to the van`, null, 'E', true); P.holdK = null; return; }
    } else {
      let bd = 1.4;
      for (const Lt of H.loot) {
        if (!(Lt.state === 0 || (Lt.state === 3 && !Lt.flying)) || !H.accessible(Lt)) continue;
        const d = Lt.pos.distanceTo(lead.clone().add(V3(0, 0.2, 0))); if (d < bd) { bd = d; const nm = (LOOT_INFO[Lt.type] || { name: 'loot' }).name.toLowerCase(); best = { key: 'grab' + Lt.i, text: `grab the ${nm}`, time: 0.5, p: Lt.pos.clone().add(V3(0, 0.3, 0)), act: () => this.grab(Lt) }; }
      }
    }
    if (!best) {
      // glass: a click breaks it, and whoever is standing nearest gets the blame
      let gi = -1, gd = 1.6;
      (W.glass || []).forEach((g, i) => { if (!g.alive) return; const sz = g.box.getSize(V3()); const d = Math.hypot(g.center.x - lead.x, g.center.z - lead.z) - Math.max(sz.x, sz.z) * 0.5; if (d < gd && Math.abs(g.center.y - lead.y) < 2.4) { gd = d; gi = i; } });
      if (gi >= 0) {
        HUD.interact('Click to break the glass (whoever stands nearest gets blamed)', null, 'M1', false, W.glass[gi].center);
        if (Input.mouse.lDown) { SX.world('sobreak', { i: gi }); Sfx.click(); }
        P.holdK = null; return;
      }
      HUD.interact(null); P.holdK = null; return;
    }
    if (Input.held('KeyE')) {
      if (P.holdK !== best.key) { P.holdK = best.key; P.holdT = 0; }
      P.holdT += dt;
      if (P.holdT >= best.time) { HUD.interact(best.text, 1, 'E', false, best.p); HUD.interactPop(); best.act(); P.holdK = null; P.holdT = -0.4; Sfx.click(); return; }
    } else { P.holdK = null; P.holdT = 0; }
    HUD.interact(best.text, P.holdK === best.key ? P.holdT / best.time : 0, 'E', false, best.p);
  },
  grab(L) {
    const P = this.pilot, H = Heist;
    if (H.loot.some(x => x.state === 1 && x.holder === H.me())) { UI.toast("You're already carrying something. Hand it off first.", '', 2000); Sfx.deny(); return; }
    P.carry = L.i; P.carryWait = 1.2;
    H.request({ a: 'grab', i: L.i });
    S9.creak(); FX.text(L.pos.clone().add(V3(0, 0.5, 0)), 'HEAVE!', '#ffe27a', 0.28, 0.7);
  },
  handOff(tgt) {
    const P = this.pilot, H = Heist, i = P.carry; P.carry = null;
    if (P.bag) { R.scene.remove(P.bag); P.bag = null; }
    if (tgt.self) { UI.toast("You're holding it now.", 'gold', 1600); return; }
    H.request({ a: 'give', i, to: tgt.peer });
    UI.toast(`Handed to ${tgt.name}.`, 'gold', 1600);
  },
  vm(dt) {
    const S = StandCtl, vm = S.vm; if (!vm) return;
    const t = S.t, intro = clamp(t * 4, 0, 1), sw = Player.sway, act = S.act;
    const base = -sw.y + Math.sin(t * 2.2) * 0.01 - (1 - intro) * 0.4;
    for (const [a, s] of [[vm.R, 1], [vm.L, -1]]) {
      let x = sw.x, y = base, z = 0, rx = 0;
      if (act === 1) { const k = Math.sin(clamp(1 - this.actT / 0.25, 0, 1) * Math.PI); z -= k * 0.25; y -= k * 0.04; }
      else if (act === 5) { y -= 0.04 + Math.sin(t * 30 + s) * 0.004; x += s * 0.02; }
      else if (act === 6) { const thr = Math.floor(t * 6.25) % 2 === (s > 0 ? 0 : 1); z -= thr ? 0.3 : 0; y += thr ? 0.08 : -0.04; rx = thr ? 0.4 : 0; }
      armSet(a, x, y, z, rx, 0, 0);
    }
    const on = act === 5 || act === 6;
    for (const o of vm.cling) o.g.visible = on;
    if (on) { sopPose({ ops: vm.cling, tread: vm.tread, spd: 0 }, act, t, dt); }
  }
};
S2.whistlePose = function (hum, t) {
  hum.resetPose();
  const beat = t * Math.PI * 2 * 1.6;
  // hands clasped behind the back (forearms fold inward, behind the waist)
  hum.set({ shL: [0.5, 0, 0.12], shR: [0.5, 0, -0.12], elL: [0.3, 0, -1.35], elR: [0.3, 0, 1.35], head: [0.05 + Math.abs(Math.sin(beat)) * 0.06, Math.sin(beat * 0.5) * 0.22, Math.sin(beat * 0.5) * 0.1], spine: [-0.03, 0, 0] });
  hum.breathe && hum.breathe(t * 2);
};

/* ======================= plug them in ======================= */
Object.assign(KITS, { mk: MK, sop: SOP });
{
  const _ms = makeStand;
  makeStand = function (standId, skinId) {
    const f = STANDS[standId] && STANDS[standId].feat;
    if (f === 'matte9') return S2.matteModel(standId, skinId);
    if (f === 'smooth9') return S2.opsModel(standId, skinId);
    return _ms(standId, skinId);
  };
  const _vm = buildStandArmsVM;
  buildStandArmsVM = function (standId, skinId) {
    const f = STANDS[standId] && STANDS[standId].feat;
    if (f === 'matte9') return S2.matteVM(standId, skinId);
    if (f === 'smooth9') return S2.opsVM(standId, skinId);
    return _vm(standId, skinId);
  };
  const _clear = SK.clear;
  SK.clear = function () { MK.reset(); SOP.reset(); return _clear.call(this); };
  const _des = StandCtl.desummon;
  StandCtl.desummon = function (silent) {
    if (this.summoned) { MK.barr = null; if (MK.drone) MK.endDrone(true); if (SOP.dash) SOP.endDash(true); if (SOP.hold) SOP.endHold(true); }
    return _des.call(this, silent);
  };
  // the HUD line for the new kits
  const _tag = SK.tag;
  SK.tag = function () {
    let s = '';
    if (SOP.pilot) { const P = SOP.pilot; s = `OPERATOR SCOUT · ${Math.ceil(P.t)}s · ${!Heist.active ? 'WASD drive' : P.carry != null ? 'carrying loot' : 'E grab · click glass'} · 3 to come back`; }
    else if (SOP.hold) s = SOP.hold.mode === 'hold' ? `BULLET CATCH · ${SOP.hold.t.toFixed(1)}s · ${SOP.hold.caught.length} caught` : `RETURN TO SENDER · ${Math.max(0, SOP.hold.caught.length - SOP.hold.i)} left`;
    else if (MK.drone) s = `DRONE · ${MK.drone.n}/10 heads · 2 to call it back`;
    if (!s) return _tag.call(this);
    const el = this.ui().tag;
    if ($('#hud').hidden) { el.style.display = 'none'; return; }
    el.style.display = 'block'; if (el.textContent !== s) el.textContent = s;
  };
  // the operators don't trip cameras when they pick something up, and the body isn't "carrying" it
  const _crime = Stealth.crime;
  Stealth.crime = function () { if (SOP.pilot) return; return _crime.call(this); };
  const _mc = Heist.myCarry;
  Heist.myCarry = function () { const c = _mc.call(this); if (c && SOP.pilot && SOP.pilot.carry === c.i) return null; return c; };
  const _ui = Heist.updateInteract;
  Heist.updateInteract = function (dt) { if (SOP.pilot) return SOP.pilotInteract(dt); if (SOP.dash) { HUD.interact(null); return; } return _ui.call(this, dt); };
  // training has no heist interaction loop, so scouting gets its prompt here
  const _tu = Training.update;
  Training.update = function (dt) {
    const r = _tu.call(this, dt);
    if (Game.mode === this) { if (SOP.pilot) SOP.pilotInteract(dt); else if (this._scoutHint) { this._scoutHint = false; HUD.interact(null); } if (SOP.pilot) this._scoutHint = true; }
    return r;
  };
  // G (throw) belongs to your body, not the operators
  const _req = Heist.request;
  Heist.request = function (a) { if (a && a.a === 'throw' && !a.so && SOP.pilot && SOP.pilot.carry === (a.i | 0)) return; return _req.call(this, a); };
  // host: hand-offs between players, and bags the operators dropped
  const _ap = Heist.apply;
  Heist.apply = function (a, peer) {
    if (a && a.a === 'give') {
      const L = this.loot[a.i | 0], to = typeof a.to === 'string' ? a.to : null;
      if (!L || L.state !== 1 || L.holder !== peer || !to || !this.members.includes(to) || this.loot.some(x => x.state === 1 && x.holder === to)) return;
      L.holder = to;
      this.toastFor(to, `The operators handed you the ${(LOOT_INFO[L.type] || { name: 'bag' }).name.toLowerCase()}.`);
      return;
    }
    const r = _ap.call(this, a, peer);
    if (a && a.a === 'throw' && a.so) {
      const L = this.loot[a.i | 0];
      if (L && L.state === 3) { L.soDrop = true; L.thrower = null; L.holder = null; L.vel.set(0, 0, 0); L.pos.y = Phys.ground({ pos: L.pos, R: 0.2 }, Phys.boxes()); L.flying = false; }
    }
    return r;
  };
  // glass the operators break: quiet, and whoever stands nearest is blamed
  const _aw = SX.applyWorld;
  SX.applyWorld = function (op, g, by) {
    if (op === 'sobreak') return S2.soBreak(g.i | 0, by);
    return _aw.call(this, op, g, by);
  };
  const _fx = SK.onFx;
  SK.onFx = function (d, peer) {
    if (d.k === 'faceless') { const e = Enemies.byId.get(d.e | 0); if (e) S2.faceless(e); return; }
    return _fx.call(this, d, peer);
  };
  // teammates see your drone, your operators, and you whistling
  const _pr = SK.presence;
  SK.presence = function () {
    const X = _pr.call(this);
    const D = MK.drone; if (D && StandCtl.summoned) X.md = [+D.pos.x.toFixed(2), +D.pos.y.toFixed(2), +D.pos.z.toFixed(2), D.mode === 'peck' && D.e ? D.e.id : -1];
    const P = SOP.pilot; if (P) X.sp = [+P.ent.pos.x.toFixed(2), +P.ent.pos.y.toFixed(2), +P.ent.pos.z.toFixed(2), +P.yaw.toFixed(2), P.carry != null ? 1 : 0, P.climb ? 1 : 0];
    if (SOP.dash && StandCtl.model) X.sd2 = [+SOP.dash.ent.pos.x.toFixed(2), +SOP.dash.ent.pos.y.toFixed(2), +SOP.dash.ent.pos.z.toFixed(2)];
    return X;
  };
  const _ru = RemotePlayer.prototype.update;
  RemotePlayer.prototype.update = function (dt) {
    _ru.call(this, dt);
    const X = this.X || {}, m = this.stand;
    if (m && m.kit === 'mk' && Array.isArray(X.md)) {
      const e = X.md[3] >= 0 ? Enemies.byId.get(X.md[3] | 0) : null;
      m.root.scale.setScalar(0.5);
      if (e && !e.dead) { const hp = e.headPos(); m.root.position.set(hp.x, hp.y + 0.06, hp.z); m.root.rotation.y = e.yaw; }
      else m.root.position.set(+X.md[0] || 0, +X.md[1] || 0, +X.md[2] || 0);
    } else if (m && m.kit === 'mk' && m.root.scale.x < 0.99) m.root.scale.setScalar(Math.min(1, m.root.scale.x + dt * 3));
    if (m && m.kind === 'ops' && this.st === 0) {
      S2.opsWorld(m, false);
      const f = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      if (Array.isArray(X.sd2)) { m.root.position.set(+X.sd2[0] || 0, +X.sd2[1] || 0, +X.sd2[2] || 0); m.root.scale.setScalar(1); }
      else if (this.sa === 5 || this.sa === 6) {
        // holding on: leg, arm, torso and head
        S2.opsWorld(m, true); const j = this.hum.j, spots = [j.kneeL, j.elR, j.spine, j.head];
        m.ops.forEach((o, i) => { const sp = spots[i]; if (!sp) return; sp.getWorldPosition(o.g.position); o.g.position.addScaledVector(f, 0.12); o.g.rotation.set(-1.3, this.yaw + Math.PI, 0); o.g.scale.setScalar(0.9); });
      } else {
        const tp = this.pos.clone().addScaledVector(SK.right(f), 0.75).addScaledVector(f, -0.2), fy = S2.floorAt(tp, this.pos.y); tp.y = fy > this.pos.y - 1.5 && fy < this.pos.y + 0.6 ? fy : this.pos.y;
        const prev = m._rp ? m._rp.clone() : tp.clone(); m._rp = m._rp ? m._rp.lerp(tp, 1 - Math.exp(-8 * dt)) : tp.clone();
        m.root.position.copy(m._rp); m.root.scale.setScalar(Math.min(1, 0.01 + this.st_t * 6)); m.spd = prev.distanceTo(m._rp) / Math.max(dt, 1e-4); m.root.rotation.y = Math.atan2(f.x, f.z);
      }
    }
    // a teammate scouting with their operators: their body whistles where it stands, the four roam
    if (Array.isArray(X.sp) && this.st === 0) {
      if (!this.sopM) { this.sopM = makeStand('smooth', null); S2.opsWorld(this.sopM, true); R.scene.add(this.sopM.root); this.sopT = { pts: [] }; this.sopBag = makeBag(); this.sopBag.scale.setScalar(0.7); R.scene.add(this.sopBag); }
      const lead = V3(+X.sp[0] || 0, +X.sp[1] || 0, +X.sp[2] || 0), sm = this.sopM;
      sm._lp = sm._lp ? sm._lp.lerp(lead, 1 - Math.exp(-14 * dt)) : lead.clone();
      const pts = S2.trail(this.sopT, sm._lp, X.sp[4] ? 0.2 : 0.3, 4);
      sm.ops.forEach((o, i) => { o.g.position.copy(pts[i]); o.g.rotation.set(X.sp[5] ? -1.1 : 0, i ? Math.atan2(pts[i - 1].x - pts[i].x, pts[i - 1].z - pts[i].z) || 0 : +X.sp[3] || 0, 0); });
      sm.spd = 2; sopPose(sm, X.sp[4] ? 7 : 0, this.t, dt);
      this.sopBag.visible = !!X.sp[4]; if (X.sp[4]) { const c = V3(); for (const o of sm.ops) c.add(o.g.position); this.sopBag.position.copy(c.multiplyScalar(0.25)).add(V3(0, 0.5, 0)); }
      S2.whistlePose(this.hum, this.t);
      if ((this._noteT = (this._noteT || 0) - dt) <= 0) { this._noteT = 0.9; S2.note(this.hum.j.head.getWorldPosition(V3()).add(V3(0, 0.35, 0))); }
    } else if (this.sopM) { R.scene.remove(this.sopM.root); R.scene.remove(this.sopBag); this.sopM = null; this.sopBag = null; }
  };
  const _rd = RemotePlayer.prototype.dispose;
  RemotePlayer.prototype.dispose = function () { if (this.sopM) { R.scene.remove(this.sopM.root); R.scene.remove(this.sopBag); } return _rd.call(this); };
  // the tiny operators read better a little bigger in menus
  const _pset = Preview.set;
  Preview.set = function (obj) { const r = _pset.call(this, obj); if (obj && obj.kind === 'ops') { obj.root.scale.setScalar(3.2); obj.root.position.y = 0.25; } return r; };
}
/* glass the operators break */
S2.soBreak = function (i, by) {
  const W = World.cur, g = W && W.glass[i]; if (!g || !g.alive) return;
  if (Heist.active) { Heist._quietGlass = true; try { Heist.breakGlass(i, false, false); } finally { Heist._quietGlass = false; } }
  SX.distract(g.center.clone(), 14, 6);
  // nearest person to the glass takes the blame: a bystander, a guard, or a player
  let best = null, bd = 1e9;
  for (const c of SK.civs()) { if (c.state !== 0) continue; const d = c.pos.distanceTo(g.center); if (d < bd) { bd = d; best = { civ: c }; } }
  if (Heist.active) for (const t of Heist.targets()) { if (!t.alive) continue; const d = t.pos.distanceTo(g.center); if (d < bd) { bd = d; best = { peer: t.peer, pos: t.pos }; } }
  for (const e of Enemies.list) { if (e.dead || e.type !== 'guard') continue; const d = e.pos.distanceTo(g.center); if (d < bd) { bd = d; best = { guard: e }; } }
  if (!best) return;
  if (best.civ) { const c = best.civ; c.blamed = true; c.state = 1; c.fleeT = 0; c.goal = null; FX.text(c.headPos().add(V3(0, 0.5, 0)), "IT WASN'T ME!", '#ff6b5c', 0.36, 1.6); }
  else if (best.guard) { FX.text(best.guard.headPos().add(V3(0, 0.5, 0)), '...huh?', '#ffd36b', 0.36, 1.4); }
  else if (best.pos) { SK.suspect(best.pos); if (Heist.active) Heist.toastFor(best.peer, 'The glass broke right next to you. People think it was you!'); }
};

/* ======================= host: guards return bags the operators dropped ======================= */
const SOG = {
  t: 0,
  tick(dt) {
    const H = Heist; if (!H.active || !H.host) return;
    if ((this.t -= dt) > 0) return; this.t = 0.25;
    for (const L of H.loot) {
      if (!L.soDrop || L.state !== 3 || L.flying || L.fetchBy != null || H.alarm) continue;
      const bp = L.pos.clone().add(V3(0, 0.3, 0));
      for (const e of Enemies.list) {
        if (e.dead || e.type !== 'guard' || e.alert || e.fetch || (e.sx && e.sx.pose)) continue;
        const d = e.pos.distanceTo(L.pos); if (d > 10 || Math.abs(e.pos.y - L.pos.y) > 2) continue;
        const to = V3(L.pos.x - e.pos.x, 0, L.pos.z - e.pos.z).normalize();
        if (d > 2.5 && to.dot(V3(Math.sin(e.yaw), 0, Math.cos(e.yaw))) < 0.2) continue;
        if (!losClear(e.headPos(), bp)) continue;
        e.fetch = { L, stage: 'go', t: 0 }; L.fetchBy = e.id;
        FX.text(e.headPos().add(V3(0, 0.5, 0)), '?', '#ffd36b', 0.45, 1.2);
        break;
      }
    }
  },
  drop(e) {
    const F = e.fetch; if (!F) return; e.fetch = null;
    const L = F.L; L.fetchBy = null;
    if (L.state === 1 && L.holder === 'g' + e.id) { L.state = 3; L.holder = null; L.pos.copy(e.pos).add(V3(0, 0.6, 0)); L.vel.set(0, 0, 0); L.flying = true; }
  }
};
{
  const _eu = Enemy.prototype.update;
  Enemy.prototype.update = function (dt, targets) {
    const F = this.fetch;
    if (!F || this.remote) return _eu.call(this, dt, targets);
    if (this.dead || this.alert || Heist.alarm || !Heist.active) { SOG.drop(this); return _eu.call(this, dt, targets); }
    F.t += dt;
    const L = F.L, goal = F.stage === 'go' ? L.pos : L.home;
    if (F.stage === 'go' && (L.state !== 3 || L.flying)) { this.fetch = null; L.fetchBy = null; return _eu.call(this, dt, targets); }
    const p0 = this.patrol, i0 = this.patrolI, pt0 = this.patrolT, s0 = this.sus;
    this.patrol = [goal]; this.patrolI = 0; this.patrolT = 0; if (this.sus < 0.3) this.sus = 0;
    try { _eu.call(this, dt, targets); }
    finally { this.patrol = p0; this.patrolI = i0; this.patrolT = pt0; if (this.sus === 0) this.sus = s0 < 0.3 ? 0 : this.sus; }
    const d = Math.hypot(this.pos.x - goal.x, this.pos.z - goal.z);
    if (F.stage === 'go' && d < 0.9) {
      L.state = 1; L.holder = 'g' + this.id; F.stage = 'back'; F.t = 0;
      FX.text(this.headPos().add(V3(0, 0.5, 0)), 'This goes back.', '#ffd36b', 0.3, 1.4);
    } else if (F.stage === 'back') {
      L.pos.copy(this.chestPos());
      if (d < 0.9 || F.t > 40) { L.state = 0; L.holder = null; L.pos.copy(L.home); L.soDrop = false; L.fetchBy = null; this.fetch = null; FX.text(this.headPos().add(V3(0, 0.5, 0)), 'There.', '#ffd36b', 0.3, 1.1); }
    }
  };
  const _ed = Enemy.prototype.die;
  Enemy.prototype.die = function (o) { if (this.fetch) SOG.drop(this); return _ed.call(this, o); };
  // bags a guard carries (any client: state 1 with no player holding it)
  const _lv = Heist.updateLootVisuals;
  Heist.updateLootVisuals = function (dt) {
    _lv.call(this, dt);
    for (const L of this.loot) {
      if (L.state !== 1 || (L.holder && this.members.includes(L.holder))) continue;
      if (!L.bag) { L.bag = makeBag(LOOT_INFO[L.type].heavy ? '#3b2f22' : '#24262b'); R.scene.add(L.bag); }
      L.bag.visible = true; L.bag.position.lerp(L.pos, this.host ? 1 : 1 - Math.exp(-15 * dt));
    }
  };
  const _hu = Heist.update;
  Heist.update = function (dt) { _hu.call(this, dt); if (this.active) SOG.tick(dt); };
  // a bag that comes to rest a hair above a floor slab still counts as landed
  const _sb = Heist.simBag;
  Heist.simBag = function (L, dt) {
    _sb.call(this, L, dt);
    if (!L.flying || L.state !== 3 || Math.abs(L.vel.x) + Math.abs(L.vel.z) > 0.3 || L.vel.y > 0) return;
    const g = Phys.ground({ pos: L.pos, R: 0.2 }, Phys.boxes());
    if (L.pos.y - g < 0.2) { L.pos.y = g; L.vel.set(0, 0, 0); L.flying = false; }
  };
  const _hs = Heist.start;
  Heist.start = async function (o) { if (SOP.pilot) SOP.endPilot('reset', true); return _hs.call(this, o); };
}

/* ======================= inventory icons ======================= */
{
  const _di = drawIcon;
  drawIcon = function (id, c) {
    if (id === 'stand:matte' || id === 'stand:smooth') return S2.icon(id.slice(6), c);
    return _di(id, c);
  };
}
S2.icon = function (id, c) {
  const g = c.getContext('2d'), w = c.width, hh = c.height;
  g.clearRect(0, 0, w, hh); g.save(); g.translate(w / 2, hh / 2); const s = Math.min(w, hh) / 100; g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const ink = '#16131f';
  if (id === 'matte') {
    g.strokeStyle = ink; g.lineWidth = 2.2;
    // ears
    for (const sd of [-1, 1]) { g.fillStyle = '#64c070'; g.beginPath(); g.ellipse(sd * 10, -34, 6, 17, sd * 0.25, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#2c6b37'; g.beginPath(); g.ellipse(sd * 10, -33, 2.5, 11, sd * 0.25, 0, TAU); g.fill(); }
    // hood + head
    g.fillStyle = '#2c6b37'; g.beginPath(); g.arc(0, -10, 21, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#64c070'; g.beginPath(); g.arc(0, -6, 18, 0, TAU); g.fill(); g.stroke();
    // beak
    g.fillStyle = '#ff9a2e'; g.beginPath(); g.moveTo(-6, 0); g.lineTo(26, 6); g.lineTo(-4, 9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(-7, -9, 3, 0, TAU); g.arc(7, -9, 3, 0, TAU); g.fill();
    // body and discs
    g.fillStyle = '#64c070'; rrect(g, -14, 12, 28, 30, 10); g.fill(); g.stroke();
    g.fillStyle = '#2c6b37'; for (const [x, y] of [[0, 24], [-19, 16], [19, 16]]) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.stroke(); }
    // the green copy echo
    g.globalAlpha = 0.35; g.fillStyle = '#7dff8a'; g.beginPath(); g.arc(22, -4, 16, 0, TAU); g.fill(); g.globalAlpha = 1;
  } else {
    const op = (x, y, k) => {
      g.save(); g.translate(x, y); g.scale(k, k);
      g.strokeStyle = ink; g.lineWidth = 2;
      g.fillStyle = '#3b3b42'; rrect(g, -14, 10, 28, 10, 5); g.fill(); g.stroke();
      g.fillStyle = '#d8d8d8'; for (const sx of [-8, 8]) { g.beginPath(); g.arc(sx, 15, 4, 0, TAU); g.fill(); g.stroke(); }
      g.fillStyle = '#f4c63a'; rrect(g, -8, -6, 16, 16, 6); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -14, 8, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.ellipse(-3, -15, 1.4, 2.2, 0, 0, TAU); g.ellipse(3, -15, 1.4, 2.2, 0, 0, TAU); g.fill();
      g.strokeStyle = '#f4c63a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-6, -2); g.lineTo(-16, -8); g.moveTo(6, -2); g.lineTo(16, -8); g.stroke();
      g.restore();
    };
    op(-26, 14, 0.9); op(26, 14, 0.9); op(-10, -16, 0.8); op(12, -18, 0.8);
  }
  g.restore();
};
