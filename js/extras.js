'use strict';
/* =========================================================
   extras.js — bystanders, helicopter, heist masks,
               fist and Stand-arm viewmodels
   ========================================================= */

/* drop shadows on tiny details (rings, laces, studs) to keep draw calls down */
Humanoid.prototype.trimShadows = function () {
  this.root.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius < 0.05) o.castShadow = false;
    o.receiveShadow = false;
  });
};

/* ---------------- bystanders ---------------- */
let _floralTex = null;
function floralTex() {
  if (_floralTex) return _floralTex;
  _floralTex = Tex.make(256, 256, (g, w, hh) => {
    g.fillStyle = '#1f6f8b'; g.fillRect(0, 0, w, hh);
    const rr = mulberry32(5);
    for (let i = 0; i < 22; i++) {
      const x = rr() * w, y = rr() * hh, s = 10 + rr() * 12;
      g.fillStyle = pick(['#ffffff', '#ffd36b', '#ff8fb0'], rr);
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.55, s * 0.32, a, 0, TAU); g.fill(); }
      g.fillStyle = '#e8433f'; g.beginPath(); g.arc(x, y, s * 0.25, 0, TAU); g.fill();
      g.fillStyle = '#2f7a3a'; g.beginPath(); g.ellipse(x + s, y + s * 0.6, s * 0.7, s * 0.25, 0.6, 0, TAU); g.fill();
    }
  });
  return _floralTex;
}
const CIV_TOPS = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#e67e22', '#1abc9c', '#ecf0f1', '#34495e', '#ff8fb0'];
function makeCivilian(seed, look = 'guest') {
  const rr = mulberry32(((seed * 1e9) | 0) ^ 0x9e37);
  const fem = rr() < 0.5;
  const skin = pick(['#ffe3c8', '#f1c9a5', '#d6a77a', '#a8764f', '#7a4e2f', '#4a2a18', '#e8b48a'], rr);
  let outfit;
  if (look === 'staff') outfit = [{ type: 'top', color: '#f2f0ea', sleeves: 'short', collar: 'crew', trim: '#2c3e50' }, { type: 'pants', color: '#2c3e50', belt: '#111' }, { type: 'shoes', style: 'dress', color: '#111', sole: '#111' }];
  else if (look === 'party') outfit = fem
    ? [{ type: 'dress', color: pick(['#b3122a', '#1f3a8a', '#141414', '#6a3fb5', '#c9a227'], rr), rough: 0.5 }, { type: 'shoes', style: 'dress', color: '#111', sole: '#111' }]
    : [{ type: 'top', color: pick(['#141414', '#24283a', '#f2f0ea'], rr), sleeves: 'long', collar: 'crew', trim: '#0d0d0d' }, { type: 'pants', color: '#141414', belt: '#0d0d0d' }, { type: 'shoes', style: 'dress', color: '#0b0b0b', sole: '#111' }];
  else outfit = [
    rr() < 0.35 ? { type: 'top', color: '#ffffff', map: floralTex(), sleeves: 'short', collar: 'crew' } : { type: 'top', color: pick(CIV_TOPS, rr), sleeves: pick(['short', 'short', 'long'], rr), collar: 'crew' },
    { type: 'pants', color: pick(['#3d4a5c', '#2a2a2e', '#c9b48a', '#6b4a2e', '#7a8a6a'], rr), len: rr() < 0.45 ? 'shorts' : 'long' },
    { type: 'shoes', style: 'sneaker', color: pick(['#ece9e2', '#222222', '#c0392b', '#2e86de'], rr) }
  ];
  const hairC = pick(['#0e0c0b', '#3b2415', '#6b3e1f', '#a8743a', '#e2c36f', '#cfcfcf'], rr);
  const hum = new Humanoid({
    skin, body: fem ? 'f' : 'm', outfit, height: 0.93 + rr() * 0.12, bulk: 0.88 + rr() * 0.22,
    hair: fem ? pick(['Bob', 'Long', 'Bun', 'Curly', 'Slick'], rr) : pick(['Buzz', 'Slick', 'Bald', 'Curly', 'Spiky', 'Pompadour'], rr), hairColor: hairC,
    face: fem
      ? { eyes: pick(['Lashes', 'Classic', 'Wide'], rr), eyeColor: pick(LOOK.eyeColor.slice(0, 5), rr), mouth: pick(['Lipstick', 'Smile', 'Neutral'], rr), lips: '#b3384a', hairColor: hairC, facial: 'None' }
      : { eyes: pick(['Classic', 'Sleepy', 'Wide', 'Sharp'], rr), eyeColor: pick(LOOK.eyeColor.slice(0, 5), rr), mouth: pick(['Neutral', 'Smile', 'Frown'], rr), hairColor: hairC, facial: pick(['None', 'None', 'Stubble', 'Mustache', 'Goatee'], rr) }
  });
  const phone = grp(hum.j.handR, 0, -0.08, 0.035);
  mesh(roundedBox(0.07, 0.14, 0.01, 0.008), MAT.std('#111', 0.3, 0.5), phone);
  mesh(new THREE.PlaneGeometry(0.06, 0.12), new THREE.MeshBasicMaterial({ color: '#7fd0ff', toneMapped: false }), phone, 0, 0, 0.006);
  phone.visible = false; hum.phone = phone;
  hum.trimShadows();
  return hum;
}
/* little floating "calling Howler" meter over a bystander's head */
function makeCallSprite() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72;
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set(0.9, 0.25, 1); s.renderOrder = 9;
  s.draw = (k, label = 'CALLING HOWLER') => {
    const g = c.getContext('2d'); g.clearRect(0, 0, 256, 72);
    g.fillStyle = 'rgba(20,18,16,.85)'; g.fillRect(4, 4, 248, 64); g.strokeStyle = '#d9483b'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 64);
    g.fillStyle = '#ffd6cf'; g.font = '900 22px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText(label, 128, 32);
    g.fillStyle = '#3a1a18'; g.fillRect(20, 44, 216, 12); g.fillStyle = '#ff5a4a'; g.fillRect(20, 44, 216 * clamp(k, 0, 1), 12);
    t.needsUpdate = true;
  };
  return s;
}

/* ---------------- Howler helicopter ---------------- */
function makeHelicopter() {
  const g = new THREE.Group();
  const body = MAT.std('#1c2330', 0.4, 0.5), glassM = MAT.std('#29435a', 0.05, 0.8, { transparent: true, opacity: 0.75 });
  mesh(roundedBox(2.2, 1.9, 4.8, 0.75), body, g, 0, 0, 0);
  const nose = mesh(new THREE.SphereGeometry(1.05, 18, 12, 0, TAU, 0, Math.PI / 2), glassM, g, 0, 0.05, 2.2); nose.rotation.x = Math.PI / 2;
  const tail = mesh(new THREE.CylinderGeometry(0.2, 0.4, 5.2, 12), body, g, 0, 0.35, -4.6); tail.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.12, 1.4, 0.9), body, g, 0, 0.9, -7.0);
  const tailRotor = grp(g, 0.18, 0.95, -7.0);
  for (const a of [0, Math.PI / 2]) { const b = mesh(new THREE.BoxGeometry(0.04, 1.4, 0.14), MAT.std('#111', 0.5), tailRotor); b.rotation.x = a; }
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.1, 0.1, 4.2), MAT.std('#111', 0.5, 0.6), g, s * 1.0, -1.35, 0.2); for (const z of [-1, 1.2]) mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), MAT.std('#111', 0.5, 0.6), g, s * 0.95, -1.1, z); }
  const rotor = grp(g, 0, 1.2, 0);
  mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 10), MAT.std('#111', 0.5, 0.6), rotor);
  for (let i = 0; i < 4; i++) { const b = mesh(new THREE.BoxGeometry(0.32, 0.05, 10), MAT.std('#141414', 0.6), rotor, 0, 0.18, 0); b.rotation.y = i * Math.PI / 4 * 2 / 1; b.rotation.y = i * Math.PI / 2; }
  mesh(new THREE.BoxGeometry(2.25, 0.25, 3.2), MAT.std('#b3201b', 0.6), g, 0, -0.35, 0.2);
  const tx = Tex.label('HOWLER', { size: 64, color: '#f2e6d0', font: "'Dela Gothic One', sans-serif" });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8 / tx.aspect), new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide })); p.position.set(s * 1.13, 0.3, 0.3); p.rotation.y = s * Math.PI / 2; g.add(p); }
  const light = new THREE.SpotLight('#eaf2ff', 3, 70, 0.28, 0.5, 1.2);
  light.position.set(0, -1.0, 2.0); light.target.position.set(0, -30, 10); g.add(light, light.target);
  const beamM = new THREE.MeshBasicMaterial({ color: '#cfe2ff', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 26, 24, 1, true), beamM); beam.position.set(0, -14, 8); beam.rotation.x = -0.35; g.add(beam);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  beam.castShadow = false;
  return { group: g, rotor, tailRotor, light };
}

/* ---------------- heist masks ----------------
   The design is a square image. On the head it is wrapped onto a curved face
   shell; the oval outline and eye holes are cut out of it. */
const MASK_UV = { phiLen: 2.3, th0: 0.2, thSpan: 0.58 };
const MASK_EYES = [[0.335, 0.425], [0.665, 0.425]];
const MASK_EYE_R = [0.085, 0.052];
const MASK_OVAL = { cx: 0.5, cy: 0.51, rx: 0.46, ry: 0.49 };
function maskGuide(g, S) {
  g.save();
  g.strokeStyle = 'rgba(230,185,95,.9)'; g.lineWidth = Math.max(2, S / 200); g.setLineDash([S / 40, S / 60]);
  g.beginPath(); g.ellipse(MASK_OVAL.cx * S, MASK_OVAL.cy * S, MASK_OVAL.rx * S, MASK_OVAL.ry * S, 0, 0, TAU); g.stroke();
  g.setLineDash([]); g.fillStyle = 'rgba(10,10,12,.55)';
  for (const [x, y] of MASK_EYES) { g.beginPath(); g.ellipse(x * S, y * S, MASK_EYE_R[0] * S, MASK_EYE_R[1] * S, 0, 0, TAU); g.fill(); g.stroke(); }
  g.restore();
}
function blankMaskCanvas(S = 512) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#f2efe8'; g.fillRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S * 0.42, S * 0.1, S / 2, S / 2, S * 0.62); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(120,110,100,.25)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return c;
}
const _maskTexCache = new Map();
function maskTextureFrom(src) {
  // src: an image/canvas with the design, or null for the blank mask
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.drawImage(src || blankMaskCanvas(), 0, 0, 512, 512);
  // gentle 3D shading so flat drawings still read as a mask
  const sh = g.createRadialGradient(256, 210, 60, 256, 270, 300); sh.addColorStop(0, 'rgba(255,255,255,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = sh; g.fillRect(0, 0, 512, 512);
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000';
  g.beginPath(); g.ellipse(MASK_OVAL.cx * 512, MASK_OVAL.cy * 512, MASK_OVAL.rx * 512, MASK_OVAL.ry * 512, 0, 0, TAU); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (const [x, y] of MASK_EYES) { g.beginPath(); g.ellipse(x * 512, y * 512, MASK_EYE_R[0] * 512, MASK_EYE_R[1] * 512, 0, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return t;
}
/* load a stored data: URL into a mask texture (cached) */
function maskTextureFromURL(url) {
  if (!url) return Promise.resolve(maskTextureFrom(null));
  if (_maskTexCache.has(url)) return _maskTexCache.get(url);
  const p = new Promise(res => {
    if (typeof url !== 'string' || !url.startsWith('data:image/') || url.length > 600000) { res(maskTextureFrom(null)); return; }
    const img = new Image();
    img.onload = () => res(maskTextureFrom(img));
    img.onerror = () => res(maskTextureFrom(null));
    img.src = url;
  });
  _maskTexCache.set(url, p);
  return p;
}
function applyMask(hum, tex) {
  if (hum.maskMesh) { hum.accGroup.remove(hum.maskMesh); hum.maskMesh.geometry.dispose(); }
  const r = hum.headR;
  const geo = new THREE.SphereGeometry(r * 1.13, 36, 26, Math.PI / 2 - MASK_UV.phiLen / 2, MASK_UV.phiLen, Math.PI * MASK_UV.th0, Math.PI * MASK_UV.thSpan);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.42 }));
  m.castShadow = true;
  hum.accGroup.add(m); hum.maskMesh = m;
  hum._mats = null;
  return m;
}

/* ---------------- first-person fists ---------------- */
/* opt.grip: the right fist is curled round a handle (the knife Stand); opt.rElbow moves the right elbow */
function buildFistsVM(skinHex, sleeveHex, opt = {}) {
  const root = new THREE.Group();
  const skin = MAT.std(skinHex, 0.6), sleeve = MAT.std(sleeveHex, 0.9);
  const make = s => {
    const arm = grp(root);
    const wrist = V3(s * 0.12, -0.13, -0.3), elbow = s > 0 && opt.rElbow ? opt.rElbow.clone() : V3(s * 0.25, -0.33, 0.0), d = wrist.clone().sub(elbow);
    // forearm tapering to the wrist, sleeve over the elbow end
    const fore = mesh(new THREE.CylinderGeometry(0.026, 0.036, d.length(), 16), skin, arm);
    fore.position.copy(elbow).add(wrist).multiplyScalar(0.5); fore.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
    limbBetween(arm, elbow.clone().lerp(wrist, -0.5), elbow.clone().lerp(wrist, 0.42), 0.048, sleeve);
    const fist = grp(arm, wrist.x, wrist.y, wrist.z);
    mesh(fistGeo(0.95, s, { grip: s > 0 && opt.grip }), skin, fist);
    // knuckles forward and a little up, back of the hand up toward you and rolled slightly in
    aimFist(fist, V3(-s * 0.15, 0.25, -1), V3(-s * 0.25, 1, 0.35));
    return { arm, base: arm.position.clone(), fist };
  };
  const R0 = make(1), L0 = make(-1);
  root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  return { root, R: R0, L: L0, skin, sleeve };
}

/* ---------------- first-person Stand arms (stand mode) ---------------- */
function buildStandArmsVM(standId, skinId) {
  const M = standMats(standId, skinId);
  const root = new THREE.Group();
  const make = s => {
    const arm = grp(root);
    const wrist = V3(s * 0.2, -0.16, -0.5), elbow = V3(s * 0.36, -0.42, -0.12);
    limbBetween(arm, elbow, wrist, 0.05, M.m1);
    limbBetween(arm, elbow.clone().lerp(wrist, -0.6), elbow.clone().lerp(wrist, 0.3), 0.065, M.m2);
    const fist = grp(arm, wrist.x, wrist.y, wrist.z);
    mesh(roundedBox(0.11, 0.1, 0.12, 0.03), M.m1, fist, 0, 0.01, -0.05);
    mesh(new THREE.TorusGeometry(0.058, 0.012, 8, 18), M.m3, fist, 0, 0, 0.02);
    return { arm, base: arm.position.clone() };
  };
  const R0 = make(1), L0 = make(-1);
  root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  return { root, R: R0, L: L0, M };
}
