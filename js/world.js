'use strict';
/* =========================================================
   world.js — scene construction helpers and static locations
   ========================================================= */
function boxUV(geo, scale = 1, off = V3()) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + off.x, y = p.getY(i) + off.y, z = p.getZ(i) + off.z;
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (nx > 0.5) uv.setXY(i, z / scale, y / scale);
    else if (ny > 0.5) uv.setXY(i, x / scale, z / scale);
    else uv.setXY(i, x / scale, y / scale);
  }
  uv.needsUpdate = true;
  return geo;
}
function newWorld(opts = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.bg || '#050505');
  if (opts.fog) scene.fog = new THREE.Fog(opts.fog[0], opts.fog[1], opts.fog[2]);
  scene.environment = R.envTex;
  return { scene, boxes: [], glass: [], updaters: [], npcs: [], spawn: V3(), yaw: 0, t: 0, kind: opts.kind || '' };
}
function addBox(W, w, hgt, d, x, y, z, mat, o = {}) {
  const geo = new THREE.BoxGeometry(w, hgt, d);
  if (o.uv) boxUV(geo, o.uv, V3(x, y + hgt / 2, z));
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y + hgt / 2, z);
  m.castShadow = o.cast !== false; m.receiveShadow = true;
  (o.parent || W.scene).add(m);
  if (o.collide !== false) { const b = new THREE.Box3().setFromCenterAndSize(m.position.clone(), V3(w, hgt, d)); b.mesh = m; if (o.noBullet) b.noBullet = true; W.boxes.push(b); }
  return m;
}
function addCollider(W, cx, y0, cz, w, hgt, d) { const b = new THREE.Box3(V3(cx - w / 2, y0, cz - d / 2), V3(cx + w / 2, y0 + hgt, cz + d / 2)); W.boxes.push(b); return b; }
function addPlane(W, w, d, x, y, z, mat, rotX = -Math.PI / 2) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = rotX; m.position.set(x, y, z); m.receiveShadow = true;
  W.scene.add(m); return m;
}
function texMat(name, rx, ry, extra = {}) { return MAT.std(extra.color || '#ffffff', extra.rough != null ? extra.rough : 0.9, extra.metal || 0, Object.assign({ map: Tex.rep(Tex.get(name), rx, ry) }, extra.opts || {})); }
function worldMat(name, extra = {}) { const t = Tex.get(name).clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; return MAT.std(extra.color || '#ffffff', extra.rough != null ? extra.rough : 0.9, extra.metal || 0, Object.assign({ map: t }, extra.opts || {})); }
function spot(W, color, intensity, pos, target, o = {}) {
  const l = new THREE.SpotLight(color, intensity, o.dist || 20, o.angle || 0.9, o.pen != null ? o.pen : 0.6, o.decay || 1.2);
  l.position.copy(pos); l.target.position.copy(target);
  W.scene.add(l, l.target);
  if (o.shadow) { l.castShadow = true; l.shadow.mapSize.set(o.res || 1024, o.res || 1024); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.3; l.shadow.camera.far = o.dist || 20; }
  return l;
}
function point(W, color, intensity, pos, dist = 10, decay = 1.5) { const l = new THREE.PointLight(color, intensity, dist, decay); l.position.copy(pos); W.scene.add(l); return l; }
function emissiveBox(W, w, hgt, d, x, y, z, color, k = 1.5) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false })); m.position.set(x, y, z); W.scene.add(m); return m; }
function disposeScene(scene) {
  scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { for (const k of ['map', 'emissiveMap', 'roughnessMap', 'bumpMap']) if (m[k] && m[k] !== R.envTex && !Tex._isShared(m[k])) m[k].dispose(); m.dispose(); }); }
  });
}
Tex._isShared = t => Object.values(Tex._c).includes(t);

/* ---------- reusable props ---------- */
function crate(W, x, z, s = 1, rot = 0, y = 0) {
  const m = addBox(W, s, s, s, x, y, z, Tex._crateMat || (Tex._crateMat = MAT.std('#ffffff', 0.85, 0, { map: Tex.rep(Tex.get('wood'), 0.5, 0.5) })));
  m.rotation.y = rot;
  return m;
}
function barrel(W, x, z, color = '#2f5a8a') {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 18), MAT.std(color, 0.5, 0.5));
  m.position.set(x, 0.45, z); m.castShadow = m.receiveShadow = true; W.scene.add(m);
  for (const y of [0.15, 0.75]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.015, 6, 24), MAT.std(shade(color, 0.6), 0.5, 0.5)); r.rotation.x = Math.PI / 2; r.position.set(x, y, z); W.scene.add(r); }
  addCollider(W, x, 0, z, 0.6, 0.9, 0.6);
  return m;
}
function palm(W, x, z, hgt = 7, seed = 1) {
  const rr = mulberry32(seed);
  const g = new THREE.Group(); g.position.set(x, 0, z); W.scene.add(g);
  const trunkM = MAT.std('#7a6040', 0.95);
  let p = V3(0, 0, 0); const lean = V3(rr() - 0.5, 0, rr() - 0.5).multiplyScalar(0.25);
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.008, 0.2 - i * 0.008, hgt / 8, 9), trunkM);
    p = p.clone().add(V3(lean.x * i * 0.3, hgt / 8, lean.z * i * 0.3));
    seg.position.copy(p).add(V3(0, -hgt / 16, 0)); seg.castShadow = true; g.add(seg);
  }
  const leafM = MAT.std('#2f6b2e', 0.8, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + rr();
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.2, 1, 6), leafM);
    const pos = leaf.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) { const yy = pos.getY(k); pos.setZ(k, -Math.pow((yy + 1.6) / 3.2, 2) * 1.4); pos.setX(k, pos.getX(k) * (1 - Math.abs(yy) / 2.2)); }
    leaf.geometry.computeVertexNormals();
    leaf.position.copy(p); leaf.rotation.set(-1.1, a, 0, 'YXZ'); leaf.translateY(1.5); leaf.castShadow = true;
    g.add(leaf);
  }
  addCollider(W, x, 0, z, 0.4, hgt, 0.4);
  return g;
}

/* =========================================================
   INTRO — Meryl's table
   ========================================================= */
function buildIntro() {
  const W = newWorld({ bg: '#030304', fog: ['#030304', 4, 12], kind: 'intro' });
  const S = W.scene;
  addPlane(W, 8, 8, 0, 0, -0.5, texMat('wood', 4, 4, { rough: 0.7 }));
  const wall = worldMat('wallpaper', { rough: 0.95 });
  wall.map.repeat.set(1, 1);
  addBox(W, 7, 3, 0.2, 0, 0, -3.6, wall, { uv: 1.2 });
  addBox(W, 0.2, 3, 7, -3.4, 0, -0.5, wall, { uv: 1.2 });
  addBox(W, 0.2, 3, 7, 3.4, 0, -0.5, wall, { uv: 1.2 });
  addBox(W, 7, 3, 0.2, 0, 0, 2.8, wall, { uv: 1.2 });
  addPlane(W, 7, 7, 0, 3, -0.5, MAT.std('#1a1a1a', 1), Math.PI / 2);
  // table
  const tw = MAT.std('#ffffff', 0.55, 0, { map: Tex.rep(Tex.get('tableWood'), 1, 1) });
  addBox(W, 1.8, 0.06, 1.05, 0, 0.72, -0.35, tw);
  for (const [x, z] of [[-0.8, -0.78], [0.8, -0.78], [-0.8, 0.08], [0.8, 0.08]]) addBox(W, 0.07, 0.72, 0.07, x, 0, z, MAT.std('#2a1a10', 0.7));
  // chairs
  const chairM = MAT.std('#3b2414', 0.7);
  addBox(W, 0.5, 0.05, 0.5, 0, 0.46, -1.15, chairM); addBox(W, 0.5, 0.6, 0.05, 0, 0.5, -1.42, chairM);
  // lamp
  const shadeM = MAT.std('#2d4a35', 0.5, 0.6, { side: THREE.DoubleSide });
  const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 24, 1, true), shadeM); lamp.position.set(0, 2.3, -0.55); S.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(3), toneMapped: false })); bulb.position.set(0, 2.22, -0.55); S.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6), MAT.std('#111')); cord.position.set(0, 2.7, -0.55); S.add(cord);
  const key = spot(W, '#ffc98a', 3.6, V3(0, 2.25, -0.55), V3(0, 0.7, -0.5), { angle: 1.0, pen: 0.7, dist: 6, shadow: true, res: 1024 });
  W.key = key; W.bulb = bulb;
  const hemi = new THREE.HemisphereLight('#3a4466', '#120a06', 0.35); S.add(hemi);
  // window with blinds behind Meryl
  emissiveBox(W, 1.4, 1.1, 0.02, 1.2, 1.7, -3.48, '#3b5a99', 0.9);
  for (let i = 0; i < 9; i++) addBox(W, 1.45, 0.035, 0.04, 1.2, 1.17 + i * 0.12, -3.44, MAT.std('#b9b2a0', 0.6), { collide: false });
  const moon = spot(W, '#6f8fd6', 1.2, V3(1.2, 1.8, -3.2), V3(0, 0.8, -0.6), { angle: 0.8, pen: 1, dist: 7 });
  // props on table
  const cash = MAT.std('#5d8a4e', 0.85);
  for (let i = 0; i < 4; i++) addBox(W, 0.17, 0.02, 0.08, 0.45 + i * 0.01, 0.75 + i * 0.02, -0.15, cash, { collide: false }).rotation.y = 0.3 + i * 0.1;
  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.03, 18), MAT.std('#6f7a80', 0.2, 0.8)); ash.position.set(-0.55, 0.765, -0.05); S.add(ash);
  for (let i = 0; i < 5; i++) addBox(W, 0.06, 0.003, 0.09, -0.25 + i * 0.07, 0.752, 0.0 + (i % 2) * 0.02, MAT.std(i % 2 ? '#f2efe8' : '#e8e2d8', 0.6), { collide: false }).rotation.y = rand(-0.4, 0.4);
  // Meryl, seated and leaning on the table
  const m = makeMeryl();
  m.root.position.set(0, 0, -1.2);
  S.add(m.root);
  W.meryl = m;
  // lava rock in her hand + a bill
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), MAT.std('#2a2524', 0.95)); rock.position.set(0, -0.09, 0.03); m.j.handR.add(rock);
  const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.07), MAT.std('#cfd6b8', 0.8, 0, { side: THREE.DoubleSide })); bill.position.set(0, -0.11, 0.05); bill.rotation.set(0.2, 0.3, 0.4); m.j.handL.add(bill); if (m.ball) m.ball.visible = false;
  W.mood = 'idle';
  W.updaters.push((dt, t) => {
    m.resetPose();
    m.j.hips.position.y = 0.52;
    m.set({
      hipL: [-1.5, 0, 0.12], hipR: [-1.5, 0, -0.12], kneeL: [1.45], kneeR: [1.45],
      spine: [0.42, 0, 0], neck: [-0.25, 0, 0], head: [-0.12 + Math.sin(t * 0.8) * 0.02, Math.sin(t * 0.5) * 0.06, 0.12],
      shL: [-1.15, 0, 0.32], elL: [-1.05, -0.75, 0], handL: [0, 0, 0.3],
      shR: [-1.15, 0, -0.32], elR: [-1.05, 0.75, 0], handR: [0, 0, -0.3]
    });
    if (W.mood === 'stink') {
      const k = Math.min(1, (t - W.moodT) * 3);
      m.j.spine.rotation.x = lerp(0.42, 0.12, k);
      m.j.shR.rotation.set(lerp(-1.15, -1.5, k), 0, -0.35);
      m.j.elR.rotation.set(-1.4, 0.4 + Math.sin(t * 14) * 0.35 * k, 0);
      m.j.head.rotation.set(0.05, -0.3 * k, 0.15);
    }
    m.breathe(t, 1.3);
    key.intensity = 3.2 + Math.sin(t * 17) * 0.05 + (Math.random() < 0.01 ? -1 : 0);
  });
  W.cam = { pos: V3(0, 1.17, 0.9), look: V3(0, 1.22, -0.9) };
  return W;
}

/* =========================================================
   CUSTOMIZATION — grimy bathroom, avatar on display
   ========================================================= */
function buildCustomRoom() {
  const W = newWorld({ bg: '#0b1211', fog: ['#0b1211', 5, 14], kind: 'custom' });
  const S = W.scene;
  addPlane(W, 10, 10, 0, 0, 0, texMat('tiles', 6, 6, { rough: 0.35 }));
  const tileWall = worldMat('bathTile', { rough: 0.4 });
  addBox(W, 10, 4, 0.2, 0, 0, -2.4, tileWall, { uv: 1 });
  addBox(W, 0.2, 4, 8, -3.2, 0, 0, tileWall, { uv: 1 });
  addBox(W, 0.2, 4, 8, 3.2, 0, 0, tileWall, { uv: 1 });
  // mirror and sink
  const frame = MAT.std('#8d8a80', 0.4, 0.7);
  addBox(W, 1.3, 1.0, 0.05, -1.7, 1.3, -2.28, frame, { collide: false });
  const mir = addBox(W, 1.2, 0.9, 0.02, -1.7, 1.35, -2.24, MAT.std('#9fb6b0', 0.02, 1, { envMapIntensity: 1.3 }), { collide: false });
  addBox(W, 0.9, 0.18, 0.5, -1.7, 0.82, -2.05, MAT.std('#e9e6df', 0.25), { collide: false });
  addBox(W, 0.2, 0.82, 0.2, -1.7, 0, -2.1, MAT.std('#e9e6df', 0.25), { collide: false });
  const lampBar = emissiveBox(W, 1.0, 0.06, 0.06, -1.7, 2.0, -2.2, '#fff2d0', 2.2);
  // towel rack, shower curtain
  addBox(W, 0.8, 0.03, 0.03, 1.7, 1.4, -2.25, MAT.std('#c0c0c0', 0.3, 1), { collide: false });
  addBox(W, 0.5, 0.8, 0.03, 1.7, 0.6, -2.22, MAT.std('#b8322a', 0.95), { collide: false });
  const key = spot(W, '#fff1d8', 2.6, V3(1.2, 3.2, 2.4), V3(0, 1.0, 0), { angle: 0.7, pen: 0.8, dist: 10, shadow: true });
  const rim = spot(W, '#7fe0ff', 1.6, V3(-2, 2.5, -1.8), V3(0, 1.2, 0), { angle: 0.8, pen: 1, dist: 8 });
  const fill = new THREE.HemisphereLight('#c8e0ff', '#202520', 0.55); S.add(fill);
  point(W, '#ffe2b0', 0.6, V3(-1.7, 1.9, -1.9), 4);
  W.cam = { pos: V3(0, 1.3, 2.7), look: V3(0, 1.15, 0) };
  return W;
}

/* =========================================================
   TRAINING ROOM
   ========================================================= */
function buildTraining() {
  const W = newWorld({ bg: '#0a0a0c', fog: ['#0a0a0c', 25, 60], kind: 'training' });
  const S = W.scene;
  const floor = addPlane(W, 28, 40, 0, 0, -12, MAT.std('#ffffff', 0.85, 0, { map: Tex.rep(Tex.get('concrete'), 7, 10) }));
  const lineM = new THREE.MeshBasicMaterial({ color: '#c9a227', toneMapped: true });
  for (const x of [-4.5, 4.5]) { const l = addPlane(W, 0.12, 22, x, 0.01, -14, MAT.std('#d4a63a', 0.7)); }
  for (let i = 0; i < 12; i++) { const s = addPlane(W, 0.6, 0.12, -11 + i * 2, 0.01, -2, MAT.std(i % 2 ? '#d4a63a' : '#1a1a1a', 0.7)); }
  const wallM = worldMat('block', { rough: 0.95 });
  addBox(W, 28, 7, 0.4, 0, 0, -32, wallM, { uv: 3 });
  addBox(W, 28, 7, 0.4, 0, 0, 8, wallM, { uv: 3 });
  addBox(W, 0.4, 7, 40, -14, 0, -12, wallM, { uv: 3 });
  addBox(W, 0.4, 7, 40, 14, 0, -12, wallM, { uv: 3 });
  addPlane(W, 28, 40, 0, 7, -12, MAT.std('#141414', 1), Math.PI / 2);
  // trusses
  const steel = MAT.std('#3a3d42', 0.6, 0.7);
  for (let z = 6; z > -32; z -= 6) addBox(W, 28, 0.35, 0.25, 0, 6.3, z, steel, { collide: false, cast: false });
  // lights
  const sun = new THREE.DirectionalLight('#fff2e0', 0.9); sun.position.set(6, 14, 4); sun.target.position.set(0, 0, -10);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 24, bottom: -24, near: 1, far: 50 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  S.add(sun, sun.target);
  S.add(new THREE.HemisphereLight('#d8e4ff', '#2a241c', 0.55));
  for (const [x, z] of [[-6, 0], [6, 0], [-6, -14], [6, -14], [0, -24]]) {
    const lampM = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.3, 16, 1, true), MAT.std('#2b2d30', 0.5, 0.6, { side: THREE.DoubleSide })); lampM.position.set(x, 5.6, z); S.add(lampM);
    emissiveBox(W, 0.5, 0.05, 0.5, x, 5.45, z, '#fff1d6', 2);
    point(W, '#ffe9c8', 0.6, V3(x, 5.2, z), 16, 1.2);
  }
  // shooting lanes
  const laneM = MAT.std('#6b5a45', 0.85, 0, { map: Tex.rep(Tex.get('wood'), 1, 0.3) });
  for (const x of [-4.5, 4.5]) addBox(W, 0.2, 1.3, 9, x, 0, -24, laneM);
  addBox(W, 9, 1.0, 0.6, 0, 0, -19.5, laneM, { uv: 1 });
  const tgtTex = Tex.make(256, 384, (g, w, hh) => { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, hh); g.fillStyle = '#1d2129'; g.beginPath(); g.arc(128, 90, 50, 0, TAU); g.fill(); g.fillRect(48, 140, 160, 240); g.strokeStyle = '#b3201b'; g.lineWidth = 6; for (let r = 20; r < 120; r += 26) { g.beginPath(); g.arc(128, 220, r, 0, TAU); g.stroke(); } g.fillStyle = '#b3201b'; g.font = '900 34px Nunito'; g.textAlign = 'center'; g.fillText('HOWLER', 128, 370); }, { repeat: false });
  for (const x of [-2.5, 0, 2.5]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), MAT.std('#ffffff', 0.9, 0, { map: tgtTex, side: THREE.DoubleSide })); t.position.set(x, 1.4, -29); S.add(t);
    addBox(W, 0.05, 0.8, 0.05, x, 0, -29.02, steel, { collide: false });
  }
  // cover
  crate(W, -6, -6, 1.1, 0.2); crate(W, -6, -6, 0.9, 0.5, 1.1); crate(W, 7, -9, 1.2, -0.3); crate(W, -8, -12, 1.2, 0.1); crate(W, 3.5, -4, 1.0, 0.4);
  barrel(W, -10, -3, '#b3201b'); barrel(W, -10.7, -3.6, '#b3201b'); barrel(W, 11, -15, '#2f5a8a');
  const sandM = MAT.std('#8f7d5a', 0.95);
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(capsule(0.22, 0.5), sandM); s.rotation.z = Math.PI / 2; s.position.set(-2 + i * 0.85, 0.22, -11); s.castShadow = true; S.add(s); const s2 = s.clone(); s2.position.y = 0.6; s2.position.x += 0.4; if (i < 4) S.add(s2); }
  addCollider(W, 0, 0, -11, 4.6, 0.8, 0.6);
  // Meryl's platform
  const plat = MAT.std('#3a3d42', 0.55, 0.6);
  addBox(W, 4, 1.2, 3, 11, 0, -6, plat, { uv: 1 });
  for (let i = 0; i < 4; i++) addBox(W, 0.06, 1.0, 0.06, 9.1, 1.2, -7.3 + i * 0.86, steel, { collide: false });
  addBox(W, 0.06, 0.06, 3, 9.1, 2.15, -6, steel, { collide: false });
  for (let i = 0; i < 3; i++) addBox(W, 1.2, 0.3 * (i + 1), 0.6, 12.2, 0, -2.9 - i * 0.6, plat);
  const sign = makeSprite("MERYL'S TRAINING ROOM", { size: 80, color: '#e6b95f', stroke: '#1a0f05', height: 0.9, font: "'Dela Gothic One', sans-serif" }); sign.position.set(0, 5, -31.6); S.add(sign);
  const sign2 = makeSprite('NO RUNNING WITH GUNS (UNLESS IT IS FROM HOWLER)', { size: 44, color: '#d8d5cf', height: 0.35 }); sign2.position.set(-13.7, 3, -10); S.add(sign2);
  const m = makeMeryl();
  m.root.position.set(11, 1.2, -6); m.root.rotation.y = -Math.PI / 2 - 0.35; S.add(m.root);
  W.meryl = m;
  W.updaters.push((dt, t) => {
    m.resetPose();
    m.set({ shL: [0.15, 0, 0.55], elL: [-1.6, 0.3, 0], shR: [0.15, 0, -0.55], elR: [-1.6, -0.3, 0], hipL: [0, 0, 0.08], hipR: [0, 0, -0.08], head: [0.1, 0, 0] });
    m.breathe(t);
    if (W.merylPoint) { m.j.shR.rotation.set(-1.45, 0.25, -0.1); m.j.elR.rotation.set(-0.1, 0, 0); }
    if (W.merylFace) { const d = W.merylFace.clone().sub(m.root.position); m.root.rotation.y = dampAngle(m.root.rotation.y, Math.atan2(d.x, d.z), 3, dt); }
  });
  // ---- STAFF ONLY corner (Meryl's sneaking lesson) ----
  const Z = W.tZone = { x0: -13.6, x1: -7.4, z0: -28.6, z1: -16 };
  const tape = MAT.std('#d9483b', 0.7);
  addPlane(W, Z.x1 - Z.x0, Z.z1 - Z.z0, (Z.x0 + Z.x1) / 2, 0.006, (Z.z0 + Z.z1) / 2, MAT.std('#5a1a16', 0.95, 0, { transparent: true, opacity: 0.32, depthWrite: false }));
  addPlane(W, Z.x1 - Z.x0, 0.16, (Z.x0 + Z.x1) / 2, 0.012, Z.z1, tape);
  addPlane(W, 0.16, Z.z1 - Z.z0, Z.x1, 0.012, (Z.z0 + Z.z1) / 2, tape);
  const so = makeSprite('STAFF ONLY', { size: 72, color: '#ff8a7a', stroke: '#2a0805', height: 0.45, font: "'Dela Gothic One', sans-serif" }); so.position.set((Z.x0 + Z.x1) / 2, 3.1, Z.z1); S.add(so);
  const deskM = MAT.std('#4a3a2a', 0.7);
  addBox(W, 1.7, 0.78, 0.8, -11.6, 0, -25.6, deskM);
  addBox(W, 0.55, 0.38, 0.05, -11.9, 0.78, -25.85, MAT.std('#15171a', 0.4, 0.3), { collide: false });
  emissiveBox(W, 0.49, 0.32, 0.01, -11.9, 0.97, -25.82, '#5aa9e6', 0.9);
  crate(W, -9.4, -20.6, 1.1, 0.3); crate(W, -12.2, -19.3, 0.9, -0.2); crate(W, -9.0, -24.8, 0.8, 0.15);
  W.keycardPos = V3(-11.2, 0.8, -25.45);
  W.spawn.set(0, 0, 4); W.yaw = 0;
  W.enemySpots = [V3(0, 0, -15), V3(-3, 0, -17), V3(3, 0, -17), V3(-8, 0, -20), V3(8, 0, -20)];
  W.bounds = { minX: -13.5, maxX: 13.5, minZ: -31.5, maxZ: 7.5 };
  return W;
}

/* =========================================================
   HIDEOUT (hub) — the crew's secret garage under the shop
   ========================================================= */
const easeIO = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const cyc = (t, period, off = 0) => (((t + off) % period) + period) % period / period;
/* 0 → rises a..b → holds → falls c..d → 0 */
const env = (p, a, b, c, d) => (p < a ? 0 : p < b ? easeIO((p - a) / (b - a)) : p < c ? 1 : p < d ? 1 - easeIO((p - c) / (d - c)) : 0);

function corkTex() {
  return Tex.make(1024, 600, (g, w, hh) => {
    g.fillStyle = '#8f6238'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 26000, ['#6f4826', '#a9784a', '#5e3c1f'], 1, 3, 0.7);
    g.strokeStyle = '#2b1a0d'; g.lineWidth = 22; g.strokeRect(0, 0, w, hh);
    const pins = [];
    const photo = (x, y, pw, ph, rot, draw) => {
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-pw / 2 + 6, -ph / 2 + 6, pw, ph);
      g.fillStyle = '#f3efe6'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.save(); g.beginPath(); g.rect(-pw / 2 + 10, -ph / 2 + 10, pw - 20, ph - 34); g.clip(); g.translate(-pw / 2 + 10, -ph / 2 + 10); draw(pw - 20, ph - 34); g.restore();
      g.restore(); pins.push([x, y - ph / 2 + 12]);
    };
    photo(150, 160, 180, 200, -0.06, (pw, ph) => { g.fillStyle = '#7fb6e0'; g.fillRect(0, 0, pw, ph); g.fillStyle = '#d9c7a4'; g.fillRect(20, 50, pw - 40, ph - 50); g.fillStyle = '#2f6b5a'; g.fillRect(14, 42, pw - 28, 14); g.fillStyle = '#3a4a5a'; for (let i = 0; i < 3; i++) g.fillRect(30 + i * 40, 80, 26, 30); g.fillStyle = '#b3201b'; g.font = '900 14px Nunito'; g.fillText('PAWN & GOLD', 30, 70); });
    photo(380, 140, 170, 190, 0.05, (pw, ph) => { g.fillStyle = '#1d2129'; g.fillRect(0, 0, pw, ph); g.fillStyle = '#b3201b'; g.beginPath(); g.arc(pw / 2, ph / 2, 52, 0, TAU); g.fill(); g.fillStyle = '#f2e6d0'; g.font = '900 22px Nunito'; g.textAlign = 'center'; g.fillText('HOWLER', pw / 2, ph / 2 + 8); });
    photo(610, 170, 190, 200, -0.03, (pw, ph) => { g.fillStyle = '#e8b98a'; g.fillRect(0, 0, pw, ph); g.fillStyle = '#d2c4a8'; g.fillRect(10, 30, pw - 20, ph - 30); g.fillStyle = '#4a3a2a'; for (let i = 0; i < 4; i++) g.fillRect(20 + i * 38, 60, 22, 70); g.fillStyle = '#2a2a2a'; g.font = '900 13px Nunito'; g.fillText('BANK OF HONOLULU', 20, 22); });
    photo(840, 170, 170, 190, 0.07, (pw, ph) => { g.fillStyle = '#120c0a'; g.fillRect(0, 0, pw, ph); g.fillStyle = '#2b211d'; g.beginPath(); g.ellipse(pw / 2, ph / 2 + 10, 55, 44, 0.3, 0, TAU); g.fill(); g.strokeStyle = '#ff7a2a'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(pw / 2 - 40 + i * 12, ph / 2 - 10 + (i % 3) * 10); g.lineTo(pw / 2 - 30 + i * 12, ph / 2 + 25 - (i % 2) * 14); g.stroke(); } });
    // Oahu map
    g.save(); g.translate(560, 430); g.rotate(-0.02);
    g.fillStyle = '#e9e2cf'; g.fillRect(-170, -110, 340, 220); g.fillStyle = '#9fc6d8'; g.fillRect(-160, -100, 320, 200);
    g.fillStyle = '#6f9b5a'; g.beginPath(); const isl = [[-120, -20], [-80, -70], [-10, -80], [40, -60], [90, -40], [130, 10], [110, 50], [60, 70], [0, 80], [-60, 60], [-110, 30]]; isl.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    g.strokeStyle = '#c0392b'; g.lineWidth = 6; for (const [x, y] of [[40, 50], [-20, 30], [-60, -40]]) { g.beginPath(); g.moveTo(x - 10, y - 10); g.lineTo(x + 10, y + 10); g.moveTo(x + 10, y - 10); g.lineTo(x - 10, y + 10); g.stroke(); }
    g.fillStyle = '#2a2a2a'; g.font = '900 20px Nunito'; g.fillText('O A H U', -150, -76);
    g.restore(); pins.push([560, 330]);
    // sticky notes
    const note = (x, y, rot, lines, col = '#f6e26b') => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-58, -48, 120, 100); g.fillStyle = col; g.fillRect(-62, -52, 120, 100); g.fillStyle = '#2b2b2b'; g.font = "700 17px 'Trebuchet MS', sans-serif"; lines.forEach((l, i) => g.fillText(l, -52, -20 + i * 22)); g.restore(); pins.push([x, y - 44]); };
    note(200, 430, 0.08, ['VAULT DRILL', '≈ 50 sec', 'DEFEND IT']);
    note(860, 420, -0.06, ['LAVA ROCK', 'NORTH SHORE', 'MERYL WANTS'], '#ffb3cf');
    note(330, 520, -0.1, ['NO CIVVIES', 'HURT!'], '#bff0a8');
    // red string
    g.strokeStyle = '#d4211f'; g.lineWidth = 3;
    const links = [[0, 1], [1, 2], [2, 3], [1, 4], [3, 6], [0, 5], [4, 6]];
    for (const [a, b] of links) { if (!pins[a] || !pins[b]) continue; g.beginPath(); g.moveTo(...pins[a]); const mx = (pins[a][0] + pins[b][0]) / 2, my = (pins[a][1] + pins[b][1]) / 2 + 30; g.quadraticCurveTo(mx, my, ...pins[b]); g.stroke(); }
    for (const [x, y] of pins) { g.fillStyle = '#7a0e0e'; g.beginPath(); g.arc(x + 2, y + 2, 9, 0, TAU); g.fill(); g.fillStyle = '#e0302b'; g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); g.fillStyle = '#ffb0a8'; g.beginPath(); g.arc(x - 2, y - 3, 3, 0, TAU); g.fill(); }
  }, { repeat: false });
}
function camFeedTex(i) {
  return Tex.make(256, 192, (g, w, hh) => {
    const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#1d2a35'); gr.addColorStop(1, '#0b1015'); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    g.strokeStyle = 'rgba(160,200,220,.35)'; g.lineWidth = 2;
    if (i % 3 === 0) { for (const [a, b] of [[0, 0], [w, 0], [0, hh], [w, hh]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(w / 2 + (a ? 30 : -30), hh / 2 + (b ? 20 : -20)); g.stroke(); } g.strokeRect(w / 2 - 30, hh / 2 - 20, 60, 40); }
    else if (i % 3 === 1) { g.fillStyle = 'rgba(160,200,220,.25)'; for (let k = 0; k < 4; k++) g.fillRect(20 + k * 56, 60, 40, 90); g.fillStyle = 'rgba(30,40,50,.9)'; g.beginPath(); g.arc(150, 95, 12, 0, TAU); g.fill(); g.fillRect(140, 108, 22, 44); }
    else { g.fillStyle = 'rgba(160,200,220,.2)'; g.fillRect(30, 110, 200, 50); g.fillStyle = 'rgba(179,32,27,.8)'; g.beginPath(); g.arc(70, 80, 14, 0, TAU); g.fill(); }
    for (let y = 0; y < hh; y += 3) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#d6f0ff'; g.font = '700 14px monospace'; g.fillText(`CAM 0${i + 1}  HOWLER`, 10, 20); g.fillText('11:47:0' + i + ' PM', 10, hh - 10);
    g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(w - 18, 16, 5, 0, TAU); g.fill();
  }, { repeat: false });
}
function blueprintTex() {
  return Tex.make(512, 320, (g, w, hh) => {
    g.fillStyle = '#1f4f8f'; g.fillRect(0, 0, w, hh);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; for (let i = 0; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, hh); g.stroke(); } for (let i = 0; i < hh; i += 16) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.strokeStyle = '#e8f2ff'; g.lineWidth = 3; g.strokeRect(40, 40, 432, 240); g.beginPath(); g.moveTo(184, 40); g.lineTo(184, 140); g.moveTo(328, 40); g.lineTo(328, 280); g.moveTo(40, 160); g.lineTo(328, 160); g.stroke();
    g.strokeStyle = '#ffd36b'; g.lineWidth = 4; g.strokeRect(360, 70, 80, 70); g.fillStyle = '#ffd36b'; g.font = '700 16px monospace'; g.fillText('VAULT', 370, 112);
    g.fillStyle = '#e8f2ff'; g.font = '700 14px monospace'; g.fillText('BANK OF HONOLULU — FLOOR 1', 44, 30);
    g.strokeStyle = '#ff6b5c'; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(110, 300); g.lineTo(110, 200); g.lineTo(250, 200); g.lineTo(250, 100); g.lineTo(360, 100); g.stroke();
  }, { repeat: false });
}
function pegboardTex() {
  return Tex.make(512, 320, (g, w, hh) => {
    g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 5000, ['#6a4c30', '#8a6a48'], 1, 2, 0.6);
    g.fillStyle = '#3a2816'; for (let y = 12; y < hh; y += 22) for (let x = 12; x < w; x += 22) { g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3;
    for (const [x, y, ww, h2] of [[40, 230, 90, 26], [380, 230, 110, 22]]) g.strokeRect(x, y, ww, h2);
  }, { repeat: false });
}
function buildGarage() {
  const W = newWorld({ bg: '#030304', fog: ['#040406', 5, 15], kind: 'garage' });
  const S = W.scene;
  const X0 = -6.2, X1 = 6.2, Z0 = -4.4, Z1 = 4.2, HH = 3.3;
  // floor with puddles + oil stains
  addPlane(W, X1 - X0, Z1 - Z0, 0, 0, (Z0 + Z1) / 2, MAT.std('#5c5955', 1, 0, { map: Tex.rep(Tex.get('concrete'), 3, 2.2), roughnessMap: Tex.rep(Tex.get('concreteRough'), 2.2, 1.6), envMapIntensity: 0.8 }));
  const stain = Tex.make(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(8,8,10,.75)'); gr.addColorStop(0.7, 'rgba(8,8,10,.35)'); gr.addColorStop(1, 'rgba(8,8,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, { repeat: false });
  for (const [x, z, s] of [[-3.5, 1.4, 1.6], [3.2, -0.4, 1.2], [0.6, 1.8, 0.9], [-1.2, -3.6, 1.3]]) { const p = addPlane(W, s, s * 0.8, x, 0.006, z, new THREE.MeshStandardMaterial({ map: stain, transparent: true, roughness: 0.15, depthWrite: false })); p.rotation.z = x; }
  // walls
  const brick = MAT.std('#7d6f66', 0.95, 0, { map: Tex.get('brick').clone() }); brick.map.needsUpdate = true; brick.map.wrapS = brick.map.wrapT = THREE.RepeatWrapping;
  const block = worldMat('block', { rough: 0.95, color: '#8a8680' });
  addBox(W, X1 - X0, HH, 0.3, 0, 0, Z0, brick, { uv: 2 });
  addBox(W, 0.3, HH, Z1 - Z0, X0, 0, (Z0 + Z1) / 2, brick, { uv: 2 });
  addBox(W, 0.3, HH, Z1 - Z0, X1, 0, (Z0 + Z1) / 2, block, { uv: 2.2 });
  addPlane(W, X1 - X0, Z1 - Z0, 0, HH, (Z0 + Z1) / 2, MAT.std('#0c0c0d', 1), Math.PI / 2);
  // ceiling beams & pipes
  const steel = MAT.std('#2a2c30', 0.55, 0.7), pipeM = MAT.std('#4a4f55', 0.45, 0.8), rust = MAT.std('#5a3a26', 0.9, 0.3);
  for (let x = -5; x <= 5; x += 2.5) addBox(W, 0.22, 0.3, Z1 - Z0, x, HH - 0.3, (Z0 + Z1) / 2, steel, { collide: false, cast: false });
  for (const [z, y, m] of [[-3.7, 3.05, pipeM], [-1.2, 3.1, rust], [1.4, 3.0, pipeM]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, X1 - X0, 10), m); p.rotation.z = Math.PI / 2; p.position.set(0, y, z); S.add(p); }
  // ---- secret vault door (back wall, right) ----
  const vx = 4.55, vy = 1.3, vz = Z0 + 0.16;
  const vRecess = addBox(W, 2.5, 2.5, 0.05, vx, vy - 1.25, vz - 0.02, new THREE.MeshBasicMaterial({ color: '#0b0604' }), { collide: false });
  const frameR = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.11, 12, 48), MAT.std('#6d7075', 0.35, 0.9)); frameR.position.set(vx, vy, vz + 0.04); S.add(frameR);
  const hinge = grp(S, vx - 1.15, vy, vz + 0.12); hinge.rotation.y = -0.62;
  const dm = MAT.std('#8d9196', 0.3, 0.95);
  const door = mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.32, 48), dm, hinge, 1.15, 0, 0.12); door.rotation.x = Math.PI / 2;
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const b = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), MAT.std('#5e6166', 0.4, 0.9), hinge, 1.15 + Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.3); b.rotation.x = Math.PI / 2; }
  const wheel = mesh(new THREE.TorusGeometry(0.42, 0.045, 10, 32), MAT.std('#c9a227', 0.3, 1), hinge, 1.15, 0, 0.36);
  for (let i = 0; i < 3; i++) { const sp = mesh(new THREE.BoxGeometry(0.84, 0.05, 0.05), MAT.std('#c9a227', 0.3, 1), hinge, 1.15, 0, 0.36); sp.rotation.z = i * Math.PI / 3; }
  const glowV = point(W, '#ff9a4a', 1.4, V3(vx + 0.5, vy - 0.2, vz + 0.6), 4.5, 1.8);
  emissiveBox(W, 0.06, 2.0, 0.02, vx + 1.05, vy - 0.1, vz + 0.03, '#ffb06b', 1.4);
  // click the vault door to go through to Darby's room
  {
    const vg = grp(S); vg.add(frameR); vg.add(hinge);
    const vMats = [dm, frameR.material, wheel.material];
    vg.traverse(o => { if (o.isMesh) o.userData.npc = 'vault'; });
    W.vaultHinge = hinge;
    W.npcs.push({ id: 'vault', label: 'The vault', role: 'Darby · Go Fish & Stand storage', hum: { root: vg, j: { head: grp(S, vx, vy + 0.95, vz + 0.2) }, glow: (r, g, b) => { for (const m of vMats) m.emissive.setRGB(r * 2.2, g * 2.2, b * 2.2); } } });
  }
  // ---- planning wall (left) ----
  const corkM = new THREE.MeshStandardMaterial({ map: corkTex(), roughness: 0.9 });
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.75), corkM); cork.position.set(X0 + 0.17, 1.75, -1.3); cork.rotation.y = Math.PI / 2; S.add(cork);
  emissiveBox(W, 0.05, 0.04, 2.6, X0 + 0.25, 2.75, -1.3, '#fff0d0', 1.6);
  spot(W, '#ffe3b0', 1.4, V3(X0 + 0.5, 2.8, -1.3), V3(X0 + 0.1, 1.6, -1.3), { angle: 0.95, pen: 0.8, dist: 4 });
  // ---- CCTV wall (back left) ----
  const monFrame = MAT.std('#1a1b1e', 0.5, 0.4);
  const screens = [];
  addBox(W, 2.2, 0.06, 0.5, -4.4, 0.95, Z0 + 0.42, steel);
  for (let i = 0; i < 6; i++) {
    const x = -5.1 + (i % 3) * 0.72, y = 1.35 + ((i / 3) | 0) * 0.56;
    addBox(W, 0.66, 0.5, 0.3, x, y - 0.25, Z0 + 0.4, monFrame, { collide: false });
    const sm = new THREE.MeshBasicMaterial({ map: camFeedTex(i), toneMapped: false });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42), sm); sc.position.set(x, y, Z0 + 0.556); S.add(sc); screens.push(sm);
  }
  const monL = point(W, '#6fa8ff', 0.8, V3(-4.4, 1.7, Z0 + 1.2), 5, 1.6);
  // click the camera feeds to head out into Oahu (open world)
  {
    const cg = grp(S);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.2, 0.2), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(-4.4, 1.63, Z0 + 0.6); cg.add(hit);
    cg.traverse(o => { if (o.isMesh) o.userData.npc = 'cctv'; });
    W.npcs.push({ id: 'cctv', label: 'Camera feeds', role: 'Head out into Oahu · free roam', hum: { root: cg, j: { head: grp(S, -4.4, 1.85, Z0 + 0.6) }, glow: (r, g, b) => { const k = 1 + (r + g + b) * 5; for (const m of screens) m.color.setScalar(k); } } });
  }
  // ---- neon signs ----
  // three separate ゴ glyphs (each one can be clicked)
  W.glyphs = [];
  for (let i = 0; i < 3; i++) {
    const tx = Tex.label('ゴ', { size: 120, color: '#e9c9ff', glow: '#9b4fd6', font: "'Dela Gothic One', sans-serif", pad: 26 });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.58 / tx.aspect), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false }));
    g.position.set(-2.1 + (i - 1) * 0.55, 2.55, Z0 + 0.17); g.userData.glyph = i; g.flash = 0; S.add(g); W.glyphs.push(g);
  }
  W.updaters.push((dt, t) => { for (const g of W.glyphs) { g.flash = Math.max(0, g.flash - dt * 2.5); g.material.color.setScalar(1 + g.flash * 1.6); g.scale.setScalar(1 + g.flash * 0.18); } });
  const gogoL = point(W, '#9b4fd6', 0.9, V3(-2.1, 2.5, Z0 + 0.6), 4.5, 1.6);
  const neon = Tex.label('ALOHA', { size: 110, color: '#ffd1ec', glow: '#ff3cac', font: "'Dela Gothic One', sans-serif", pad: 40 });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9 / neon.aspect), new THREE.MeshBasicMaterial({ map: neon, transparent: true, toneMapped: false })); nm.position.set(X1 - 0.17, 2.6, -1.0); nm.rotation.y = -Math.PI / 2; S.add(nm);
  const neonL = point(W, '#ff3cac', 0.8, V3(X1 - 0.6, 2.5, -1.0), 5, 1.6);
  // ---- gear wall (right) ----
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ map: pegboardTex(), roughness: 0.9 })); peg.position.set(X1 - 0.17, 1.45, -2.7); peg.rotation.y = -Math.PI / 2; S.add(peg);
  const guns = [['smg', -3.25, 1.75], ['revolver', -2.55, 1.85], ['pistol', -2.0, 1.85], ['smg', -3.2, 1.15]];
  for (const [id, z, y] of guns) { const g = buildWeapon(id).group; g.scale.setScalar(2.1); g.position.set(X1 - 0.24, y, z); g.rotation.set(0, Math.PI, 0); g.rotation.y = -Math.PI / 2 + Math.PI / 2; g.rotateY(-Math.PI / 2); S.add(g); }
  addBox(W, 0.7, 0.9, 1.8, X1 - 0.5, 0, -2.6, MAT.std('#3b2a1c', 0.7));
  const ammo = MAT.std('#4a5a32', 0.7);
  addBox(W, 0.4, 0.25, 0.3, X1 - 0.5, 0.9, -2.0, ammo, { collide: false }); addBox(W, 0.4, 0.25, 0.3, X1 - 0.5, 0.9, -3.1, ammo, { collide: false });
  const bagM = MAT.std('#1f2227', 0.9);
  for (const [x, z, r] of [[X1 - 1.3, -3.5, 0.3], [X1 - 1.8, -3.7, -0.5]]) { const b = makeBag('#23262c'); b.position.set(x, 0, z); b.rotation.y = r; S.add(b); }
  // ---- crates behind Usagi ----
  const stencil = Tex.make(256, 128, (g) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 256, 128); g.fillStyle = 'rgba(30,20,10,.75)'; g.font = "900 34px 'Dela Gothic One', Impact"; g.textAlign = 'center'; g.fillText('ALOHA', 128, 56); g.font = '900 22px Nunito'; g.fillText('PLUMBING CO.', 128, 92); }, { repeat: false });
  for (const [x, z, y, s] of [[3.95, -3.0, 0, 0.5]]) { crate(W, x, z, s, 0, y); const d = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.9, s * 0.45), new THREE.MeshStandardMaterial({ map: stencil, transparent: true, roughness: 0.9 })); d.position.set(x, y + s * 0.5, z + s / 2 + 0.005); S.add(d); }
  // ---- your locker: click it to open your inventory ----
  {
    const lx = 2.5, lz = Z0 + 0.45, LW = 0.74, LH = 1.95, LD = 0.55;
    const g = grp(S, lx, 0, lz);
    const body = MAT.std('#34444e', 0.45, 0.75), doorM = MAT.std('#42555f', 0.4, 0.8), dark = MAT.std('#161b1f', 0.6, 0.6), brass = MAT.std('#c9a227', 0.3, 1);
    mesh(new THREE.BoxGeometry(LW, LH, LD), body, g, 0, LH / 2, 0);
    mesh(new THREE.BoxGeometry(LW - 0.08, LH - 0.1, 0.03), doorM, g, 0, LH / 2, LD / 2 + 0.01);
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(LW * 0.46, 0.016, 0.012), dark, g, 0, LH - 0.2 - i * 0.042, LD / 2 + 0.03);
    for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(LW * 0.46, 0.016, 0.012), dark, g, 0, 0.42 - i * 0.042, LD / 2 + 0.03);
    mesh(new THREE.BoxGeometry(0.035, 0.24, 0.045), brass, g, LW / 2 - 0.12, LH * 0.52, LD / 2 + 0.045);
    const lock = mesh(new THREE.BoxGeometry(0.07, 0.08, 0.035), brass, g, LW / 2 - 0.12, LH * 0.45, LD / 2 + 0.07);
    const shackle = mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI), MAT.std('#bfc3c8', 0.3, 1), g, LW / 2 - 0.12, LH * 0.45 + 0.04, LD / 2 + 0.07);
    // stickers on the door
    const stk = Tex.make(256, 384, (q, w, hh) => {
      q.clearRect(0, 0, w, hh);
      q.save(); q.translate(80, 110); q.rotate(-0.18); q.fillStyle = '#ffd36b'; q.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 26 : 56; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); q.fill(); q.fillStyle = '#5b1866'; q.font = "900 26px 'Dela Gothic One', Impact"; q.textAlign = 'center'; q.fillText('ゴ', 0, 10); q.restore();
      q.save(); q.translate(170, 250); q.rotate(0.12); q.fillStyle = '#f2efe8'; q.fillRect(-62, -26, 124, 52); q.fillStyle = '#b3201b'; q.font = "900 20px 'Dela Gothic One', Impact"; q.textAlign = 'center'; q.fillText('NO HOWLERS', 0, 8); q.restore();
      q.save(); q.translate(84, 300); q.rotate(-0.08); q.fillStyle = '#7cc47f'; q.beginPath(); q.arc(0, 0, 34, 0, TAU); q.fill(); q.fillStyle = '#0d2a12'; q.font = '900 15px Nunito'; q.textAlign = 'center'; q.fillText('ALOHA', 0, 5); q.restore();
    }, { repeat: false });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(LW * 0.8, LW * 1.2), new THREE.MeshStandardMaterial({ map: stk, transparent: true, roughness: 0.7 })); sm.position.set(-0.02, LH * 0.6, LD / 2 + 0.03); g.add(sm);
    addCollider(W, lx, 0, lz, LW, LH, LD);
    const nm = (Save.data && Save.data.username) || 'Your';
    const label = `${nm}'s locker`;
    const sign = makeSprite(label.toUpperCase(), { size: 60, color: '#e6b95f', stroke: '#1a0f05', height: 0.17, font: "'Dela Gothic One', sans-serif" });
    sign.position.set(lx, LH + 0.24, lz + 0.12); S.add(sign);
    const plate = mesh(new THREE.BoxGeometry(Math.min(1.6, 0.17 * sign.scale.x / sign.scale.y + 0.16), 0.24, 0.03), MAT.std('#1d1410', 0.7), S, lx, LH + 0.24, lz + 0.02);
    const lampL = point(W, '#ffd9a0', 0.55, V3(lx, LH + 0.5, lz + 0.7), 3, 1.8);
    const anchor = grp(g, 0, LH - 0.05, 0);
    const mats = [body, doorM];
    g.traverse(o => { if (o.isMesh) o.userData.npc = 'locker'; }); sm.userData.npc = 'locker';
    W.npcs.push({ id: 'locker', label, role: 'Inventory · your heist mask', hum: { root: g, j: { head: anchor }, glow: (r, gg, b) => { for (const m of mats) m.emissive.setRGB(r * 2.2, gg * 2.2, b * 2.2); } } });
  }
  barrel(W, 5.4, 1.6, '#2f5a8a'); barrel(W, 5.6, 2.3, '#6a6a2a');
  // ---- planning table (front left) ----
  const tw = MAT.std('#ffffff', 0.6, 0, { map: Tex.rep(Tex.get('tableWood'), 1, 1) });
  addBox(W, 2.0, 0.06, 1.1, -4.0, 0.78, 0.6, tw);
  for (const [dx, dz] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) addBox(W, 0.07, 0.78, 0.07, -4.0 + dx, 0, 0.6 + dz, MAT.std('#2a1a10', 0.7));
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshStandardMaterial({ map: blueprintTex(), roughness: 0.8 })); bp.rotation.set(-Math.PI / 2, 0, 0.12); bp.position.set(-4.05, 0.843, 0.6); S.add(bp);
  const cash = makeLootModel('cash'); cash.position.set(-3.35, 0.84, 0.85); cash.rotation.y = 0.4; S.add(cash);
  const pg = buildWeapon('pistol').group; pg.position.set(-4.6, 0.86, 0.85); pg.rotation.set(Math.PI / 2, 0, 0.6); pg.scale.setScalar(1.1); S.add(pg);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 16), MAT.std('#c9a227', 0.3, 1)); lampBase.position.set(-4.75, 0.83, 0.3); S.add(lampBase);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 16, 1, false, 0, Math.PI), MAT.std('#1f6a3a', 0.3, 0.3, { side: THREE.DoubleSide })); lampShade.rotation.set(0, 0, Math.PI / 2); lampShade.position.set(-4.75, 1.18, 0.3); S.add(lampShade);
  emissiveBox(W, 0.26, 0.02, 0.05, -4.75, 1.16, 0.3, '#fff0c8', 2);
  point(W, '#ffd9a0', 0.9, V3(-4.7, 1.1, 0.4), 3.2, 1.8);
  for (const [x, z, r] of [[-4.0, 1.5, 0.2], [-3.2, -0.2, 2.6]]) { const ch = grp(S, x, 0, z); ch.rotation.y = r; mesh(new THREE.BoxGeometry(0.45, 0.05, 0.45), MAT.std('#2a1a10', 0.7), ch, 0, 0.46, 0); mesh(new THREE.BoxGeometry(0.45, 0.5, 0.05), MAT.std('#2a1a10', 0.7), ch, 0, 0.72, -0.2); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) mesh(new THREE.BoxGeometry(0.04, 0.46, 0.04), MAT.std('#1a1008', 0.7), ch, a, 0.23, b); }
  // ---- couch (front right) ----
  const leather = MAT.std('#2f3a2c', 0.45, 0.1);
  const couch = grp(S, 4.6, 0, 0.9); couch.rotation.y = -Math.PI / 2 + 0.25;
  mesh(roundedBox(2.1, 0.42, 0.9, 0.08), leather, couch, 0, 0.21, 0); mesh(roundedBox(2.1, 0.55, 0.25, 0.08), leather, couch, 0, 0.62, -0.33);
  for (const s of [-1, 1]) mesh(roundedBox(0.22, 0.6, 0.9, 0.08), leather, couch, s * 1.0, 0.36, 0);
  for (const s of [-0.5, 0.5]) mesh(roundedBox(0.9, 0.14, 0.7, 0.06), MAT.std('#38452f', 0.5), couch, s, 0.47, 0.05);
  addCollider(W, 4.6, 0, 0.9, 1.0, 0.8, 2.1);
  // ---- caged work lamp over the crew + light shaft + dust ----
  const lampY = 2.75, lampP = V3(0, lampY, -2.6);
  const cage = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 18, 1, true), MAT.std('#1e2023', 0.5, 0.7, { side: THREE.DoubleSide })); cage.position.copy(lampP).add(V3(0, 0.12, 0)); S.add(cage);
  for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 4, 16, Math.PI), MAT.std('#2a2a2a', 0.5, 0.8)); w.position.copy(lampP).add(V3(0, -0.02, 0)); w.rotation.set(0, i * Math.PI / 6, Math.PI); S.add(w); }
  const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(3), toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), bulbM); bulb.position.copy(lampP); S.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, HH - lampY), MAT.std('#111')); cord.position.set(0, (HH + lampY) / 2 + 0.1, -2.6); S.add(cord);
  const key = spot(W, '#ffbe7a', 3.6, lampP.clone().add(V3(0, -0.05, 0)), V3(0, 0, -2.6), { angle: 0.95, pen: 0.85, dist: 9, decay: 1.5, shadow: true, res: 2048 });
  const shaftTex = Tex.make(16, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffd7a0'); gr.addColorStop(0.5, '#5a4028'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 16, 128); }, { repeat: false });
  const shaft = new THREE.Mesh(new THREE.ConeGeometry(2.3, lampY, 40, 1, true), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  shaft.position.set(0, lampY / 2, -2.6); S.add(shaft);
  const NDUST = 140, dpos = new Float32Array(NDUST * 3), dvel = [];
  for (let i = 0; i < NDUST; i++) { const y = Math.random() * lampY, rad = (1 - y / lampY) * 2.0 * Math.sqrt(Math.random()), a = Math.random() * TAU; dpos.set([Math.cos(a) * rad, y, -2.6 + Math.sin(a) * rad], i * 3); dvel.push(V3(rand(-0.03, 0.03), rand(-0.02, 0.03), rand(-0.03, 0.03))); }
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: '#ffdcb0', size: 0.022, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  S.add(dust);
  // ---- string lights along the back wall ----
  const bulbs = [];
  for (let i = 0; i <= 24; i++) { const k = i / 24, x = lerp(X0 + 0.4, X1 - 0.4, k), y = 3.0 - Math.sin(k * Math.PI * 3) ** 2 * 0.22; const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(pick(['#ffcf7a', '#ff9f6b', '#ffe2a0'])).multiplyScalar(2.2), toneMapped: false })); b.position.set(x, y, Z0 + 0.25); S.add(b); bulbs.push(b); }
  // ---- ambient + rim ----
  S.add(new THREE.HemisphereLight('#2a3350', '#0b0806', 0.17));
  const rim = spot(W, '#4f7fff', 1.3, V3(-3.5, 3.0, -4.0), V3(0, 1.1, -2.4), { angle: 0.7, pen: 1, dist: 10 });
  const fill = spot(W, '#6a5a8a', 0.55, V3(0, 2.6, 2.8), V3(0, 1.2, -2.6), { angle: 0.8, pen: 1, dist: 9 });
  // ---- drips into puddles ----
  const drops = [];
  const dropM = new THREE.MeshStandardMaterial({ color: '#cfe6ff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.8 });
  const ringM = new THREE.MeshBasicMaterial({ color: '#9fb8d0', transparent: true, opacity: 0.45 });
  W.updaters.push((dt, t) => {
    if (Math.random() < dt * 0.8) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), dropM); d.scale.y = 1.8; d.position.set(pick([1.9, -2.7, 3.1, -0.9]), 3.05, pick([-1.2, 1.4])); d.v = 0; S.add(d); drops.push(d); }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (d.isRing) { d.life += dt; d.scale.setScalar(1 + d.life * 3); d.material.opacity = 0.45 * (1 - d.life / 0.8); if (d.life > 0.8) { S.remove(d); d.geometry.dispose(); d.material.dispose(); drops.splice(i, 1); } continue; }
      d.v += 9.8 * dt; d.position.y -= d.v * dt;
      if (d.position.y < 0.02) { const r = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.045, 20), ringM.clone()); r.rotation.x = -Math.PI / 2; r.position.set(d.position.x, 0.012, d.position.z); r.isRing = true; r.life = 0; S.add(r); S.remove(d); d.geometry.dispose(); drops[i] = r; }
    }
    // lights: gentle flicker, monitor glow, dust drift, string lights twinkle
    const flick = (Math.sin(t * 0.9) > 0.985 && Math.random() < 0.4) ? 0.35 : 1;
    key.intensity = (3.6 + Math.sin(t * 19) * 0.05) * flick; bulbM.color.setRGB(3 * flick, 2.43 * flick, 1.62 * flick);
    shaft.material.opacity = 0.16 * flick;
    monL.intensity = 0.7 + Math.sin(t * 11) * 0.08 + (Math.random() < 0.02 ? -0.4 : 0);
    for (let i = 0; i < screens.length; i++) screens[i].color.setScalar(0.85 + Math.sin(t * 7 + i * 1.7) * 0.08 + (Math.random() < 0.01 ? -0.4 : 0));
    neonL.intensity = 0.8 + Math.sin(t * 2.6) * 0.07; gogoL.intensity = 0.9 + Math.sin(t * 1.7 + 1) * 0.08;
    glowV.intensity = 1.3 + Math.sin(t * 1.3) * 0.15;
    const p = dgeo.attributes.position;
    for (let i = 0; i < NDUST; i++) {
      let x = p.getX(i) + dvel[i].x * dt + Math.sin(t * 0.7 + i) * 0.002, y = p.getY(i) + dvel[i].y * dt, z = p.getZ(i) + dvel[i].z * dt;
      const rad = (1 - y / lampY) * 2.0, dx = x, dz = z + 2.6;
      if (y < 0.05 || y > lampY - 0.05 || dx * dx + dz * dz > rad * rad) { y = Math.random() * lampY; const rr2 = (1 - y / lampY) * 1.9 * Math.sqrt(Math.random()), a = Math.random() * TAU; x = Math.cos(a) * rr2; z = -2.6 + Math.sin(a) * rr2; }
      p.setXYZ(i, x, y, z);
    }
    p.needsUpdate = true;
    for (let i = 0; i < bulbs.length; i++) bulbs[i].scale.setScalar(0.9 + Math.sin(t * 3 + i * 2.1) * 0.12);
  });
  // menacing ゴ particles drifting up behind the crew
  const gogos = [];
  W.updaters.push((dt, t) => {
    if (Math.random() < dt * 0.25 && gogos.length < 4) {
      const s = makeSprite('ゴ', { size: 96, color: '#9b4fd6', stroke: '#1a0826', font: "'Dela Gothic One', sans-serif", height: rand(0.3, 0.5) });
      s.position.set(rand(-3, 3), rand(1.7, 2.5), rand(-3.8, -3.2)); s.life = 0; s.material.opacity = 0; S.add(s); gogos.push(s);
    }
    for (let i = gogos.length - 1; i >= 0; i--) { const s = gogos[i]; s.life += dt; s.position.y += dt * 0.22; s.material.opacity = Math.min(1, s.life * 1.5) * Math.max(0, 1 - (s.life - 1.8) / 1.2) * 0.7; if (s.life > 3) { S.remove(s); s.material.map.dispose(); s.material.dispose(); gogos.splice(i, 1); } }
  });
  /* ---- the crew ---- */
  const crew = [
    { id: 'paco', make: makePaco, pos: [-2.3, -1.85], yaw: 0.42, role: 'Training room', label: 'Paco Lovelantes' },
    { id: 'charming', make: makeCharmingMan, pos: [-1.15, -2.7], yaw: 0.22, role: 'Shop: arrows, gear & accessories', label: 'Charming Man' },
    { id: 'jodio', make: makeJodio, pos: [0.05, -4.02], yaw: 0, role: 'Choose a heist', label: 'Jodio Joestar' },
    { id: 'dragona', make: makeDragona, pos: [1.15, -2.65], yaw: -0.24, role: 'Party: invite players', label: 'Dragona Joestar' },
    { id: 'usagi', make: makeUsagi, pos: [2.3, -1.95], yaw: -0.5, role: 'Stand skins, tasks & inventory', label: 'Usagi Alohaoe' }
  ];
  for (const c of crew) {
    const hum = c.make();
    hum.root.position.set(c.pos[0], 0, c.pos[1]); hum.root.rotation.y = c.yaw;
    S.add(hum.root);
    hum.root.traverse(o => { if (o.isMesh) o.userData.npc = c.id; });
    c.hum = hum; c.look = 0;
    W.npcs.push(c);
  }
  crate(W, 2.3, -2.05, 0.5, -0.5);
  const N = id => W.npcs.find(n => n.id === id);
  // poses
  const CROSS = { shL: [-0.82, 0, 0.2], elL: [-1.6, -1.35, 0], handL: [0, 0, 0.25], shR: [-0.66, 0, -0.24], elR: [-1.75, 1.3, 0], handR: [0, 0, -0.25] };
  const LEAN = { spine: [-0.12, 0, 0], neck: [0.04, 0, 0], hipL: [-0.6, 0.12, 0.14], kneeL: [1.95, 0, 0], footL: [-0.35, 0, 0], hipR: [0.06, 0, -0.05], kneeR: [0.06, 0, 0], shL: [0.22, 0, 0.17], elL: [-0.55, 0.25, 0], handL: [0, 0, 0.25], shR: [0.22, 0, -0.17], elR: [-0.55, -0.25, 0], handR: [0, 0, -0.25] };
  const KNIFE = { shR: [-0.55, 0, -0.12], elR: [-1.3, 0.25, 0], shL: [0.06, 0, 0.12], elL: [-0.22, 0, 0], hipL: [0, 0, 0.06], hipR: [0, 0, -0.06] };
  const SCRATCH = { shR: [-0.62, 0, -0.04], elR: [-1.3, 0.85, 0], shL: [-0.78, 0, 0.04], elL: [-1.35, -0.6, 0], head: [0.28, 0.22, 0], hipL: [0, 0, 0.06], hipR: [0, 0, -0.06] };
  const HIPS = { shL: [0.22, 0, 0.5], elL: [-0.25, 0, -1.45], handL: [0, 0, -0.3], shR: [0.22, 0, -0.5], elR: [-0.25, 0, 1.45], handR: [0, 0, 0.3], hipL: [0, 0, 0.13], hipR: [0, 0, -0.13] };
  const FLEX = { shL: [0, 0, 1.42], elL: [0, 0, 1.85], shR: [0, 0, -1.42], elR: [0, 0, -1.85], hipL: [0, 0, 0.16], hipR: [0, 0, -0.16], kneeL: [0.12, 0, 0], kneeR: [0.12, 0, 0], spine: [-0.06, 0, 0], head: [-0.08, 0, 0] };
  const SIT = { hipL: [-1.5, 0, 0.08], hipR: [-1.5, 0, -0.08], kneeL: [1.42, 0, 0], kneeR: [1.52, 0, 0], spine: [0.2, 0, 0], neck: [0.22, 0, 0], head: [0.26, 0, 0], shL: [-0.62, 0, 0.12], elL: [-1.15, -0.55, 0], shR: [-0.62, 0, -0.12], elR: [-1.15, 0.55, 0], handR: [0.35, 0, 0.55], handL: [0.35, 0, -0.5] };
  const CHEER = { hipL: [-1.5, 0, 0.08], hipR: [-1.5, 0, -0.08], kneeL: [1.15, 0, 0], kneeR: [1.25, 0, 0], spine: [-0.06, 0, 0], neck: [0, 0, 0], head: [-0.1, 0, 0], shL: [-1.35, 0, 0.2], elL: [-0.8, -0.4, 0], shR: [-1.35, 0, -0.2], elR: [-0.8, 0.4, 0], handR: [0.3, 0, 0.55], handL: [0.3, 0, -0.5] };
  const camP = W.cam ? null : null;
  const lookAtCam = (n, dt) => {
    // the hovered crew member turns their head toward you
    n.look = damp(n.look, W.hoverId === n.id ? 1 : 0, 5, dt);
    const h = n.hum, head = h.j.head;
    // watching something (a Stand Arrow roll): turn head and shoulders toward W.watchAt
    const ww = n.lookW || 0;
    if (ww > 0.01 && W.watchAt) {
      const hp = head.getWorldPosition(V3()), c = W.watchAt;
      const yawWorld = Math.atan2(c.x - hp.x, c.z - hp.z);
      const rel = angDiff(h.root.rotation.y, yawWorld);
      const body = clamp(rel * 0.45, -0.6, 0.6);
      h.j.spine.rotation.y = lerp(h.j.spine.rotation.y, body, ww);
      const relH = clamp(rel - body, -1.0, 1.0);
      const pitch = clamp(-Math.atan2(c.y - hp.y, Math.hypot(c.x - hp.x, c.z - hp.z)), -0.45, 0.45) - (n.flinch || 0) * 0.35;
      head.rotation.y = lerp(head.rotation.y, relH, ww); head.rotation.x = lerp(head.rotation.x, pitch, ww); head.rotation.z = lerp(head.rotation.z, 0, ww);
      if (n.flinch) h.j.spine.rotation.x -= n.flinch * 0.12;
      return;
    }
    if (n.look < 0.01) return;
    const hp = head.getWorldPosition(V3());
    const c = R.camera.position;
    const yawWorld = Math.atan2(c.x - hp.x, c.z - hp.z);
    const rel = clamp(angDiff(h.root.rotation.y + h.j.spine.rotation.y, yawWorld), -0.9, 0.9);
    const pitch = clamp(-Math.atan2(c.y - hp.y, Math.hypot(c.x - hp.x, c.z - hp.z)), -0.4, 0.4);
    head.rotation.y = lerp(head.rotation.y, rel, n.look); head.rotation.x = lerp(head.rotation.x, pitch, n.look);
  };
  // n.still (0..1): stop what they're doing to watch · n.act (0..1): their reaction gesture
  const still = n => 1 - (n.still || 0), act = n => n.act || 0;
  W.updaters.push((dt, t) => {
    // Dragona: arms crossed, slow weight shift, glances at Jodio now and then
    { const n = N('dragona'), d = n.hum; d.resetPose(); d.set(CROSS);
      const sway = Math.sin(t * 0.45);
      d.j.hips.rotation.z = sway * 0.03; d.j.hips.position.x = sway * 0.018; d.j.spine.rotation.z = -sway * 0.03;
      d.j.hipL.rotation.z = 0.05 + Math.max(0, sway) * 0.05; d.j.hipR.rotation.z = -0.06 + Math.min(0, sway) * 0.05;
      d.j.kneeR.rotation.x = 0.1 + Math.max(0, -sway) * 0.12; d.j.kneeL.rotation.x = 0.04 + Math.max(0, sway) * 0.1;
      const gl = env(cyc(t, 9, 2), 0.1, 0.2, 0.45, 0.56) * still(n);
      d.j.head.rotation.set(0.04, lerp(-0.08, -0.62, gl), lerp(0.05, -0.05, gl));
      // reaction: uncrosses an arm and points at you
      if (act(n) > 0.01) { const a = act(n); d.j.shR.rotation.set(lerp(-0.66, -1.45, a), 0, lerp(-0.24, -0.1, a)); d.j.elR.rotation.set(lerp(-1.75, -0.25, a), lerp(1.3, 0, a), 0); }
      d.breathe(t); lookAtCam(n, dt); }
    // Jodio: leaning on the wall with one foot up, scanning the room
    { const n = N('jodio'), j = n.hum; j.resetPose(); j.set(LEAN); j.j.hips.position.z = -0.12;
      const sj = still(n);
      j.j.head.rotation.set(0.06 + Math.sin(t * 0.3) * 0.03 * sj, Math.sin(t * 0.21) * 0.42 * sj, Math.sin(t * 0.17) * 0.04 * sj);
      j.j.footL.rotation.x = -0.35 + Math.max(0, Math.sin(t * 0.9)) * 0.08 * sj;
      // reaction: pushes off the wall a little and spreads his hands
      if (act(n) > 0.01) { const a = act(n); j.j.spine.rotation.x += a * 0.1; j.j.shL.rotation.z += a * 0.45; j.j.shR.rotation.z -= a * 0.45; j.j.elL.rotation.x -= a * 0.5; j.j.elR.rotation.x -= a * 0.5; }
      j.breathe(t, 0.7); lookAtCam(n, dt); }
    // Charming Man: knife flips, the occasional itchy scratch
    { const n = N('charming'), c = n.hum; c.resetPose();
      const sc = env(cyc(t, 11, 5), 0.0, 0.08, 0.27, 0.35) * still(n);
      c.blend(KNIFE, SCRATCH, sc);
      if (sc > 0.01) c.j.elR.rotation.y += Math.sin(t * 15) * 0.1 * sc;
      // watching: the knife flips stop; reacting: one flip, faster
      const flipOn = n.act > 0.01 ? true : (n.still || 0) < 0.5;
      const P = n.act > 0.01 ? cyc(t, 1.4) : cyc(t, 4.2);
      if (flipOn && sc < 0.05 && P < 0.32) { const k = P / 0.32; c.knife.position.y = -0.08 + Math.sin(Math.PI * k) * 0.36; c.knife.rotation.x = -easeIO(k) * TAU * 2; c.j.elR.rotation.x -= env(P, 0, 0.03, 0.05, 0.09) * 0.25; }
      else { c.knife.position.y = -0.08; c.knife.rotation.x = Math.sin((P - 0.32) * TAU * 1.2) * 0.25 * (1 - sc) * still(n); }
      if (sc < 0.05) c.j.head.rotation.set(0.22 + Math.sin(t * 0.4) * 0.04, 0.1, 0.05);
      c.breathe(t); lookAtCam(n, dt); }
    // Paco: hands on hips, then a big double-biceps flex
    { const n = N('paco'), p = n.hum; p.resetPose();
      const k = Math.max(env(cyc(t, 6.5), 0.25, 0.38, 0.78, 0.92) * still(n), act(n));
      p.blend(HIPS, FLEX, k);
      p.j.hips.position.y = p.rest.hips.y - 0.025 * k;
      const pump = 1 + k * (0.16 + 0.05 * Math.sin(t * 4.5));
      p.bicepL.scale.setScalar(pump); p.bicepR.scale.setScalar(pump);
      p.torso.scale.set(1 + k * 0.04, 1, p.torsoZ * (1 + k * 0.03));
      p.breathe(t, 1.4); lookAtCam(n, dt); }
    // Usagi: sitting on a crate playing a phone game, celebrating now and then
    { const n = N('usagi'), u = n.hum; u.resetPose(); u.j.hips.position.y = 0.56;
      const su = still(n), w = Math.max(env(cyc(t, 10, 3), 0, 0.05, 0.14, 0.22) * su, act(n));
      u.blend(SIT, CHEER, w);
      // watching: the phone drops to her lap
      if (su < 0.99) { const dn = (1 - su) * (1 - w); u.j.shL.rotation.x += dn * 0.4; u.j.shR.rotation.x += dn * 0.4; u.j.elL.rotation.x += dn * 0.35; u.j.elR.rotation.x += dn * 0.35; }
      u.j.handR.rotation.x += Math.sin(t * 7) * 0.03 * (1 - w) * su; u.j.handL.rotation.x += Math.sin(t * 7 + 1.7) * 0.03 * (1 - w) * su;
      u.j.head.rotation.z = Math.sin(t * 0.6) * 0.05 * su;
      u.phoneScreen.material.color.setScalar(0.85 + w * 0.6 + Math.sin(t * 6) * 0.05);
      u.breathe(t, 0.8); lookAtCam(n, dt); }
  });
  W.cam = { pos: V3(0, 1.58, 2.45), look: V3(0, 1.08, -2.8) };
  return W;
}
