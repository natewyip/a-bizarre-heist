'use strict';
/* =========================================================
   standforms.js — what the first three Stands actually look like
     Big Mouth Strikes Again · a knife, held in your own hand
     DO the HUSTLE           · no body of its own: it's your muscles
     November Rain           · a white helmeted walker under a crown of blue plumes, on crescent blades and thin red legs
   Loaded right after stands.js. Builds the models, the first-person arms and the
   model poses, and puts the knife / the muscles on teammates' bodies.
   ========================================================= */

Object.assign(STANDS.nr, { pal: ['#eef0fb', '#2f6fd6', '#8e1a2a'] });
Object.assign(STANDS.hustle, { pal: ['#e8b08a', '#2a40c8', '#ff3b30'] });
Object.assign(STANDS.bigmouth, { pal: ['#e4e9f0', '#45464f', '#ff7ad9'] });

const SF = {
  std(c, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.45, metalness: 0 }, o)); },
  skinHex() { try { return resolveAp(Save.data.ap || DEFAULT_AP).skin; } catch (e) { return '#c98f6a'; } },
  dark(hex, k) { return '#' + new THREE.Color(hex).multiplyScalar(k).getHexString(); },
  mix(a, b, k) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(); },
  noShadow(o) { o.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } }); return o; }
};

/* a tube along `curve` whose radius follows rad(u), squashed to `flat` along `axis`;
   colorFn(u, unitOffset, color) paints vertex colours */
function taperTube(curve, segs, radial, rad, axis, flat, colorFn) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.attributes.position, cols = colorFn ? new Float32Array(pos.count * 3) : null;
  const P = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs; curve.getPointAt(u, P); const r = rad(u);
    for (let j = 0; j <= radial; j++) {
      const ix = i * (radial + 1) + j;
      n.fromBufferAttribute(pos, ix).sub(P); o.copy(n);
      if (axis) o.addScaledVector(axis, o.dot(axis) * (flat - 1));
      o.multiplyScalar(r);
      pos.setXYZ(ix, P.x + o.x, P.y + o.y, P.z + o.z);
      if (cols) { colorFn(u, n, c); cols[ix * 3] = c.r; cols[ix * 3 + 1] = c.g; cols[ix * 3 + 2] = c.b; }
    }
  }
  if (cols) g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

/* ======================= Big Mouth Strikes Again: the knife ======================= */
/* long straight single-edged blade with a dark stripe down the spine, a flat rectangular
   guard, a dark ridged grip and a squared pommel with a little nub. Origin = middle of the grip,
   blade along +y, cutting edge on -x. */
function makeKnife(cols = {}) {
  const g = new THREE.Group();
  // no environment map in this game, so polished steel would read as dark grey: keep it bright like the panel
  const bladeMat = SF.std(cols.blade || '#eef1f6', { metalness: 0.3, roughness: 0.2, emissive: '#4a505c', emissiveIntensity: 0.45 });
  const spineMat = SF.std('#4b4d58', { metalness: 0.4, roughness: 0.35 });
  const guardMat = SF.std('#b4b8c2', { metalness: 0.45, roughness: 0.25, emissive: '#2a2c33', emissiveIntensity: 0.4 });
  const handleMat = SF.std(cols.handle || '#45464f', { roughness: 0.62 });
  const pomMat = SF.std('#8a8c96', { metalness: 0.45, roughness: 0.3, emissive: '#202228', emissiveIntensity: 0.4 });
  const L = 0.3, W = 0.038, y0 = 0.066;
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, L * 0.86); s.lineTo(-W * 0.22, L);
  s.quadraticCurveTo(-W / 2, L * 0.93, -W / 2, L * 0.8); s.lineTo(-W / 2, 0);
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0018, bevelSegments: 1, curveSegments: 5 });
  bg.translate(0, y0, -0.002);
  mesh(bg, bladeMat, g);
  mesh(new THREE.BoxGeometry(0.0045, L * 0.8, 0.0078), spineMat, g, W / 2 - 0.0065, y0 + L * 0.42, 0);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.0034, L * 0.78, 0.0066), PRISM); edge.position.set(-W / 2 - 0.0004, y0 + L * 0.4, 0); edge.visible = false; g.add(edge);
  mesh(roundedBox(0.066, 0.012, 0.025, 0.003), guardMat, g, 0.002, y0 - 0.006, 0);
  mesh(roundedBox(0.03, 0.112, 0.021, 0.006), handleMat, g, 0, 0, 0);
  for (let i = 0; i < 4; i++) mesh(roundedBox(0.033, 0.007, 0.023, 0.003), handleMat, g, 0, -0.04 + i * 0.026, 0);
  mesh(roundedBox(0.037, 0.02, 0.027, 0.004), pomMat, g, 0, -0.066, 0);
  mesh(roundedBox(0.016, 0.012, 0.015, 0.003), pomMat, g, -0.005, -0.081, 0);
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  tip.position.set(-W * 0.22, y0 + L, 0); tip.scale.setScalar(0.1); tip.visible = false; g.add(tip);
  SF.noShadow(g);
  return { g, edge, tip, mats: [bladeMat, spineMat, guardMat, handleMat, pomMat] };
}
SF.knifeCols = (M, skinned) => skinned ? { blade: SF.mix('#dfe4ea', M.pal[0], 0.55), handle: M.pal[1] } : { blade: '#e4e9f0', handle: '#45464f' };
/* point the blade (+y) along `blade` with the cutting edge (-x) facing `edge`, in the space of a parent turned by parentQ */
SF.orientKnife = function (g, blade, edge, parentQ) {
  const y = blade.clone().normalize(), e = edge.clone().addScaledVector(y, -edge.dot(y)).normalize();
  const x = e.clone().negate(), z = new THREE.Vector3().crossVectors(x, y);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  if (parentQ) q.premultiply(parentQ.clone().invert());
  g.quaternion.copy(q);
};
/* in a body's right hand: blade out front and a little down, spine up */
SF.knifeToHand = function (kn, hum) {
  hum.j.handR.add(kn.g); kn.g.position.set(0, -0.066, 0.012); kn.g.scale.setScalar(1);
  SF.orientKnife(kn.g, V3(0, -0.45, 0.9), V3(0, -0.9, -0.45));
};
SF.bmModel = function (standId, skinId) {
  const M = standMats(standId, skinId), root = new THREE.Group();
  const kn = makeKnife(SF.knifeCols(M, !!skinId));
  const disp = grp(root, 0, 1.02, 0); disp.rotation.set(0.15, 0, -2.2); disp.scale.setScalar(3.4);
  disp.add(kn.g); kn.g.position.set(0, -0.14, 0);
  return {
    root, kit: 'bm', kind: 'hand', M, knife: kn, disp,
    idle(t) { const gl = Math.sin(t * 1.3) > 0.9; kn.tip.visible = gl; kn.edge.visible = gl; if (gl) kn.tip.scale.setScalar(0.07 + Math.abs(Math.sin(t * 14)) * 0.05); disp.position.y = 1.02 + Math.sin(t * 2) * 0.04; }
  };
};

/* white cumulus puffs along a cut, and little chips falling out of it */
SF.clouds = function (a, b, n = 5, size = 1) {
  const mat = SF._cm || (SF._cm = new THREE.MeshStandardMaterial({ color: '#f7f7ff', emissive: '#cfd0ea', emissiveIntensity: 0.6, roughness: 1 }));
  const geo = SF._cg || (SF._cg = new THREE.SphereGeometry(1, 10, 8));
  for (let i = 0; i < n; i++) {
    const cl = new THREE.Group(); cl.position.copy(a).lerp(b, n === 1 ? 0.5 : i / (n - 1));
    const k = rand(0.05, 0.11) * size;
    for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(geo, mat); m.position.set(rand(-1, 1) * k, rand(-0.5, 0.8) * k, rand(-1, 1) * k); m.scale.setScalar(k * rand(0.55, 1.05)); cl.add(m); }
    const v = V3(rand(-0.35, 0.35), rand(0.15, 0.55), rand(-0.35, 0.35));
    FX.add(cl, rand(0.5, 0.85), (e, dt) => { const u = e.t / e.life; cl.position.addScaledVector(v, dt); cl.scale.setScalar(Math.max(0.001, u < 0.14 ? u / 0.14 : 1 - Math.pow((u - 0.14) / 0.86, 1.6))); });
  }
  FX.particles(a.clone().lerp(b, 0.5), Math.round(6 * size), FX.geo.chunk, FX.mat('#efe2c2'), 2.2, 0.6, 9.8);
};
/* a cut in front of the camera, from right to left */
SF.cut = function (dist = 1.15, size = 1) {
  const eye = R.camera.position, f = Player.forward(), r = SK.right(StandCtl.fwd()), up = V3(0, 1, 0);
  SF.clouds(eye.clone().addScaledVector(f, dist).addScaledVector(r, 0.38).addScaledVector(up, 0.12), eye.clone().addScaledVector(f, dist + 0.2).addScaledVector(r, -0.3).addScaledVector(up, -0.16), 4, size);
};

/* ======================= DO the HUSTLE: your own arms ======================= */
SF.huMats = function (hex, M, skinned) {
  const skin = SF.std(hex, { roughness: 0.55 }), vein = SF.std(SF.dark(hex, 0.68), { roughness: 0.6 });
  const bc = skinned ? M.pal[1] : '#2a40c8';
  const band = SF.std(bc, { roughness: 0.5 }), bandD = SF.std(SF.dark(bc, 0.5), { roughness: 0.5 });
  if (skinned) { vein.emissive.set(M.pal[2]); vein.emissiveIntensity = 0.5; }
  return { skin, vein, band, bandD };
};
/* a huge forearm along +y (elbow at the origin, wrist at y=len) and the fist past it:
   bunched muscle, veins, a blue wristband, knuckles and a thumb across the top */
SF.bigArm = function (parent, mats, len, s = 1) {
  const { skin, vein, band, bandD } = mats, sph = new THREE.SphereGeometry(1, 12, 9);
  const Rr = u => lerp(0.074, 0.044, u) + 0.02 * Math.sin(Math.PI * clamp(u * 1.35, 0, 1));
  const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.004 * s, len * 0.36, 0.008), V3(0, len * 0.72, 0.004), V3(0, len, 0)]);
  const fore = mesh(taperTube(curve, 24, 16, Rr, V3(0, 0, 1), 0.86), skin, parent);
  mesh(sph, skin, parent, 0, 0.004, 0).scale.set(0.075, 0.06, 0.066);
  const mus = [];
  for (const [a, y, sx, sy, sz] of [[0.5, 0.3, 0.046, 0.25, 0.04], [1.7, 0.27, 0.042, 0.22, 0.038], [2.9, 0.33, 0.04, 0.24, 0.036], [-1.0, 0.24, 0.04, 0.2, 0.036], [-2.2, 0.42, 0.03, 0.2, 0.03]]) {
    const r = Rr(y) * 0.6, m = mesh(sph, skin, parent, Math.cos(a) * r, len * y, Math.sin(a) * r * 0.86);
    m.scale.set(sx, len * sy, sz); m.rotation.y = -a; m.userData.s0 = m.scale.clone(); mus.push(m);
  }
  for (const [a0, y0, y1, ph] of [[0.9, 0.05, 0.93, 0], [2.3, 0.12, 0.86, 1.7], [-0.5, 0.1, 0.72, 3.1], [1.5, 0.45, 0.9, 4.4]]) {
    const pts = [];
    for (let i = 0; i <= 9; i++) { const u = lerp(y0, y1, i / 9), a = a0 + Math.sin(u * 9 + ph) * 0.24, r = Rr(u) + 0.005; pts.push(V3(Math.cos(a) * r, len * u, Math.sin(a) * r * 0.86)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.0046, 5, false), vein, parent);
  }
  const bnd = mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.05, 22), band, parent, 0, len - 0.004, 0); bnd.scale.z = 0.9;
  for (const y of [len - 0.028, len + 0.02]) { const t = mesh(new THREE.TorusGeometry(0.053, 0.0055, 6, 22), bandD, parent, 0, y, 0); t.rotation.x = Math.PI / 2; t.scale.y = 0.9; }
  // a real clenched fist past the band: knuckles up along the arm, curled fingers and thumb facing +z
  const fist = grp(parent, 0, len + 0.072, 0);
  const hand = mesh(fistGeo(1.3, s), skin, fist, 0, -0.082, 0);
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(-1, 0, 0), V3(0, 0, -1), V3(0, -1, 0)));
  return { fore, mus, fist, band: bnd };
};
/* manga trembling strokes and the little "プル" bubbles */
SF.lineTex = function () {
  if (SF._lt) return SF._lt;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.lineCap = 'round';
  for (const [y, l] of [[16, 86], [32, 108], [48, 74]]) for (const [w, col] of [[10, '#111'], [5, '#fff']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(12, y); g.lineTo(12 + l, y - 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return (SF._lt = t);
};
SF.bubTex = function () {
  if (SF._bt) return SF._bt;
  const c = document.createElement('canvas'); c.width = 128; c.height = 108; const g = c.getContext('2d');
  g.fillStyle = '#f2fbff'; g.strokeStyle = '#2a7fe0'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(42, 78); g.lineTo(28, 102); g.lineTo(60, 84); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(64, 48, 54, 38, -0.12, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#2a7fe0'; g.font = "900 40px 'Dela Gothic One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(64, 49); g.rotate(-0.16); g.fillText('プル', 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return (SF._bt = t);
};
SF.tremble = function (fist, s, k = 1) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: SF.lineTex(), transparent: true, depthWrite: false }));
    l.position.set(s * (0.085 + i * 0.012), 0.05 - i * 0.045, 0.02); l.userData.p = l.position.clone();
    l.scale.set(0.1 * k, 0.05 * k, 1); l.material.rotation = s > 0 ? 0 : Math.PI; fist.add(l); out.push(l);
  }
  return out;
};
SF.huModel = function (standId, skinId) {
  const M = standMats(standId, skinId), root = new THREE.Group();
  const mats = SF.huMats(SF.skinHex(), M, !!skinId);
  const disp = grp(root, 0.04, -0.12, 0); disp.scale.setScalar(3.1); disp.rotation.z = 0.1;
  const parts = SF.bigArm(disp, mats, 0.34, 1), lines = SF.tremble(parts.fist, 1), bubs = [];
  for (const [x, y] of [[0.15, 0.17], [-0.13, 0.29], [0.14, 0.4]]) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: SF.bubTex(), transparent: true, depthWrite: false })); b.position.set(x, y, 0.06); b.scale.set(0.09, 0.076, 1); disp.add(b); bubs.push(b); }
  SF.noShadow(root);
  return {
    root, kit: 'hustle', kind: 'body', M, disp, parts, lines, bubs,
    idle(t) {
      disp.position.x = 0.04 + rand(-0.004, 0.004); disp.position.y = -0.12 + rand(-0.004, 0.004);
      parts.mus.forEach((m, i) => { const p = 1 + Math.max(0, Math.sin(t * 7 + i * 1.3)) * 0.12; m.scale.set(m.userData.s0.x * p, m.userData.s0.y, m.userData.s0.z * p); });
      for (const l of lines) if (Math.random() < 0.25) { l.visible = Math.random() < 0.75; l.position.x = l.userData.p.x + rand(-0.006, 0.006); }
      bubs.forEach((b, i) => { const k = (t * 0.9 + i * 0.33) % 1; b.visible = k < 0.7; b.scale.set(0.09 * Math.min(1, k * 8), 0.076 * Math.min(1, k * 8), 1); });
    }
  };
};
/* the muscles on a body (teammates, and you during the reveal) */
function hustleOverlay(hum) {
  if (hum._hov) return hum._hov;
  const d = hum.dim, sph = new THREE.SphereGeometry(1, 12, 9), parts = [];
  const skinHex = '#' + hum.skinMat.color.getHexString();
  const vein = SF.std(SF.dark(skinHex, 0.68), { roughness: 0.6 }), band = SF.std('#2a40c8', { roughness: 0.5 }), bandD = SF.std('#151f6a');
  const add = (m, pump) => { m.castShadow = false; m.receiveShadow = false; m.userData.s0 = m.scale.clone(); m.userData.pump = !!pump; parts.push(m); return m; };
  const ell = (mat, par, x, y, z, sx, sy, sz, pump) => { const m = mesh(sph, mat, par, x, y, z); m.scale.set(sx, sy, sz); return add(m, pump); };
  const { ur, fr, ua, fa } = d;
  for (const k of ['L', 'R']) {
    const s = k === 'L' ? 1 : -1, sh = hum.j['sh' + k], el = hum.j['el' + k];
    const um = hum['upper' + k].material, fm = hum['fore' + k].material;
    ell(um, sh, s * ur * 0.15, -ur * 0.5, 0, ur * 1.38, ur * 1.5, ur * 1.32);
    ell(um, sh, 0, -ua * 0.5, ur * 0.55, ur * 1.22, ua * 0.3, ur * 1.06, true);
    ell(um, sh, 0, -ua * 0.46, -ur * 0.45, ur * 1.1, ua * 0.32, ur * 0.95);
    ell(fm, el, s * fr * 0.3, -fa * 0.28, fr * 0.25, fr * 1.62, fa * 0.3, fr * 1.42, true);
    ell(fm, el, -s * fr * 0.35, -fa * 0.32, fr * 0.3, fr * 1.26, fa * 0.27, fr * 1.16, true);
    for (const [a0, ph] of [[0.6, 0], [2.2, 1.9]]) {
      const pts = []; for (let i = 0; i <= 7; i++) { const u = 0.12 + i / 7 * 0.7, a = a0 + Math.sin(u * 8 + ph) * 0.3, r = fr * (1.6 - u * 0.55); pts.push(V3(Math.cos(a) * r * s, -fa * u, Math.sin(a) * r)); }
      add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0034, 4, false), vein, el));
    }
    const vb = []; for (let i = 0; i <= 5; i++) { const u = 0.25 + i / 5 * 0.5; vb.push(V3(s * ur * 0.3, -ua * u, ur * (1.16 + Math.sin(u * 7) * 0.08))); }
    add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vb), 12, 0.003, 4, false), vein, sh));
    add(mesh(new THREE.CylinderGeometry(fr * 1.32, fr * 1.26, fa * 0.13, 16), band, el, 0, -fa * 0.9, 0));
    for (const y of [-fa * 0.835, -fa * 0.965]) { const t = add(mesh(new THREE.TorusGeometry(fr * 1.32, fr * 0.11, 5, 16), bandD, el, 0, y, 0)); t.rotation.x = Math.PI / 2; t.userData.s0 = t.scale.clone(); }
  }
  for (const s of [-1, 1]) {
    // broad flat slabs high on the chest, not round bumps
    ell(hum.torso.material, hum.j.spine, s * 0.07, hum.spineY(0.8), hum.frontZ(0.8) - 0.03, 0.1, 0.055, 0.032, true).rotation.z = s * 0.12;
    ell(hum.skinMat, hum.j.chest, s * 0.085, 0.0, -0.03, 0.075, 0.045, 0.06);
  }
  const hands = [hum.j.handL, hum.j.handR];
  const o = hum._hov = {
    k: 0, parts,
    apply(t) {
      const k = this.k, on = k > 0.01;
      for (const m of parts) {
        m.visible = on; if (!on) continue;
        const p = m.userData.pump ? 1 + Math.max(0, Math.sin(t * 8 + m.id)) * 0.09 : 1;
        m.scale.copy(m.userData.s0).multiplyScalar(Math.max(0.001, k) * p);
      }
      for (const hd of hands) hd.scale.setScalar(1 + 0.25 * k);
    }
  };
  o.apply(0);
  return o;
}

/* ======================= November Rain: helmet, plume crown, crescent-blade arms, red stilts ======================= */
function plumeGeo(L, w) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(w * 0.62, L * 0.18, w * 0.42, L * 0.55);
  s.quadraticCurveTo(w * 0.3, L * 0.82, 0, L);
  s.quadraticCurveTo(-w * 0.18, L * 0.78, -w * 0.3, L * 0.5);
  s.quadraticCurveTo(-w * 0.42, L * 0.16, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -0.004);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L; p.setZ(i, p.getZ(i) - 0.14 * L * y * y); }
  g.computeVertexNormals();
  return g;
}
SF.nrModel = function (standId, skinId) {
  const M = standMats(standId, skinId), pal = M.pal, skinned = !!skinId;
  const root = new THREE.Group(), B = grp(root, 0, 1.55, 0);
  const white = M.m1, blue = M.m2, red = M.m3;
  const tr = M.opacity < 1, op = M.opacity;
  const dark = SF.std('#141726', { roughness: 0.4 });
  const purple = SF.std('#6d4fa6', { roughness: 0.4, emissive: '#2a1450' }), eye = new THREE.MeshBasicMaterial({ color: '#ff2a3a' });
  const lilac = SF.std(skinned ? SF.mix(pal[0], pal[1], 0.35) : '#cbbdf0', { roughness: 0.35, transparent: tr, opacity: op });
  const maroon = SF.std(skinned ? SF.dark(pal[2], 0.7) : '#5e1424', { roughness: 0.5 });
  // a small white chest over a dark red waist
  mesh(roundedBox(0.25, 0.15, 0.17, 0.05), white, B, 0, 0.27, 0);
  mesh(roundedBox(0.16, 0.05, 0.02, 0.01), lilac, B, 0, 0.29, 0.085);
  mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.16, 14), maroon, B, 0, 0.13, 0);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.07, 14, 10), white, B, s * 0.14, 0.31, 0).scale.set(1, 0.8, 0.9);
  mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 12), lilac, B, 0, 0.38, 0);
  // a white collar cup with a dark band, and the short pointed spike hanging under it
  const cup = [[0.06, 0.1], [0.12, 0.085], [0.135, 0.06], [0.11, 0.02], [0.085, 0]];
  mesh(new THREE.LatheGeometry(cup.map(([r, y]) => new THREE.Vector2(r, y)), 24), white, B, 0, 0, 0).material.side = THREE.DoubleSide;
  const band = mesh(new THREE.TorusGeometry(0.128, 0.008, 6, 24), dark, B, 0, 0.065, 0); band.rotation.x = Math.PI / 2;
  const spk = [[0.085, 0], [0.075, -0.08], [0.052, -0.2], [0.026, -0.32], [0.008, -0.4], [0, -0.43]];
  mesh(new THREE.LatheGeometry(spk.map(([r, y]) => new THREE.Vector2(r, y)), 18), white, B);
  for (const a of [0, 0.75, -0.75]) { // the dark lines down its face
    const p0 = V3(Math.sin(a) * 0.086, -0.01, Math.cos(a) * 0.086), p1 = V3(Math.sin(a) * 0.014, -0.39, Math.cos(a) * 0.014);
    limbBetween(B, p0, p1, a ? 0.003 : 0.0045, dark);
  }
  mesh(new THREE.ConeGeometry(0.03, 0.12, 12), lilac, B, 0, -0.37, 0).rotation.x = Math.PI;
  // the head: a white egg of a helmet, a black seam down the middle, slit eyes, a purple mouth plate
  const head = grp(B, 0, 0.47, 0.02), hg = grp(head, 0, 0.13, 0);
  mesh(new THREE.SphereGeometry(0.15, 28, 20), white, hg).scale.set(0.82, 1.12, 0.9);
  mesh(new THREE.BoxGeometry(0.012, 0.25, 0.03), dark, hg, 0, 0, 0.123);
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.062, 0.018, 0.03), dark, hg, s * 0.043, 0.035, 0.116); mesh(new THREE.BoxGeometry(0.034, 0.008, 0.02), eye, hg, s * 0.045, 0.035, 0.128); }
  for (const y of [0.09, -0.03]) { const ag = new THREE.TorusGeometry(0.128, 0.004, 4, 24, Math.PI * 0.62); ag.rotateZ(Math.PI / 2 - Math.PI * 0.31); const b = mesh(ag, dark, hg, 0, y, 0); b.rotation.x = Math.PI / 2; b.scale.set(0.86, 0.94, 1); }
  mesh(roundedBox(0.086, 0.055, 0.04, 0.015), purple, hg, 0, -0.085, 0.104);
  for (const s of [-1, 1]) mesh(roundedBox(0.035, 0.07, 0.06, 0.012), red, hg, s * 0.112, -0.05, 0.03);
  mesh(roundedBox(0.022, 0.075, 0.17, 0.01), white, hg, 0, 0.165, -0.01);
  const mouth = grp(hg, 0, -0.1, 0.14);
  // the crown of blue plumes fanned out behind the head
  const PL = grp(B, 0, 0.42, -0.08), plumes = [];
  const pLight = SF.std(skinned ? SF.mix(pal[1], '#ffffff', 0.25) : '#2a78e6', { emissive: skinned ? pal[1] : '#123c96', emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide, transparent: tr, opacity: op });
  const pDark = SF.std(skinned ? SF.dark(pal[1], 0.75) : '#173f9e', { emissive: skinned ? SF.dark(pal[1], 0.5) : '#0a225c', emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.1, side: THREE.DoubleSide, transparent: tr, opacity: op });
  const ribM = SF.std(skinned ? SF.mix(pal[1], '#ffffff', 0.6) : '#8fd6ff', { emissive: '#3fa8ff', emissiveIntensity: 0.35 });
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const back = i % 2, th = 0.2 + i * 0.17, L = (0.5 + 0.45 * Math.sin(Math.PI * (i + 0.8) / 8.6) + (back ? 0.07 : 0)) * 1.3;
    const pv = grp(PL, s * 0.05, 0, back ? -0.045 : 0);
    const rx = -0.32 - back * 0.12;
    pv.rotation.set(rx, s * 0.25, -s * th);
    mesh(plumeGeo(L, 0.13), back ? pDark : pLight, pv);
    mesh(new THREE.BoxGeometry(0.007, L * 0.78, 0.016), ribM, pv, 0, L * 0.42, 0.002);
    plumes.push({ g: pv, rz: -s * th, rx, ph: rand(0, TAU) });
  }
  // arms: a white upper arm out to the elbow, and from the elbow a great crescent blade, white fading to lilac,
  // its heel jutting up past the joint and its point bowing out and down to the floor
  const cA = new THREE.Color(pal[0]), cB = new THREE.Color(skinned ? SF.mix(pal[0], pal[1], 0.6) : '#c9a2ec'), cIn = new THREE.Color(skinned ? pal[1] : '#86c8ff');
  const bladeM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1, emissive: '#1c1c30', transparent: tr, opacity: op, depthWrite: op > 0.7 });
  const legs = [];
  for (const s of [-1, 1]) {
    const sh = V3(s * 0.17, 0.31, 0), el = V3(s * 0.5, 0.1, 0.02), mid = sh.clone().lerp(el, 0.5).add(V3(0, 0.03, 0));
    limbBetween(B, sh, mid, 0.034, white); limbBetween(B, mid, el, 0.05, white);
    mesh(new THREE.SphereGeometry(0.042, 12, 10), lilac, B, mid.x, mid.y, mid.z);
    const piv = grp(B, el.x, el.y, el.z);
    const curve = new THREE.CatmullRomCurve3([[-0.07, 0.27], [0, 0.03], [0.12, -0.4], [0.16, -0.78], [0.08, -1.22], [-0.12, -1.64]].map(([x, y]) => V3(s * x, y, 0)), false, 'centripetal');
    const geo = taperTube(curve, 64, 10, u => (u < 0.12 ? lerp(0.035, 0.1, u / 0.12) : lerp(0.1, 0.004, Math.pow((u - 0.12) / 0.88, 1.05))), V3(0, 0, 1), 0.3,
      (u, n, c) => { c.copy(cA).lerp(cB, smooth(clamp((u - 0.3) / 0.65, 0, 1))); const inner = -s * n.x; if (inner > 0.3) c.lerp(cIn, (inner - 0.3) * 0.7); });
    mesh(geo, bladeM, piv);
    mesh(new THREE.SphereGeometry(0.055, 12, 10), white, piv).scale.set(1, 1, 0.8);
    legs.push({ kind: 'blade', s, g: piv });
  }
  // and two thin dark-red insect legs: knees cocked up beside the collar, long shins bowing down to the floor
  for (const s of [-1, 1]) {
    const hip = grp(B, s * 0.08, 0.04, -0.03), kp = V3(s * 0.15, 0.07, -0.01);
    limbBetween(hip, V3(0, 0, 0), kp, 0.017, red);
    const knee = grp(hip, kp.x, kp.y, kp.z);
    mesh(new THREE.SphereGeometry(0.028, 10, 8), red, knee);
    const mid = V3(s * 0.08, -0.8, 0.02), ft = V3(s * 0.02, -1.66, 0.03);
    limbBetween(knee, V3(0, 0, 0), mid, 0.013, red); limbBetween(knee, mid, ft, 0.011, red);
    mesh(new THREE.ConeGeometry(0.018, 0.05, 8), dark, knee, ft.x, ft.y + 0.005, ft.z).rotation.x = Math.PI;
    legs.push({ kind: 'red', s, hip, knee });
  }
  SF.noShadow(root);
  root.scale.setScalar(0.8); // menus; the field sets its own scale
  return {
    root, kit: 'nr', kind: 'walker', M, B, head, plumes, legs, mouth, ph: 0, wk: 0,
    idle(t, dt) { nrPose(this, 0, t, dt || 1 / 60); }
  };
};
/* act: 0 follow · 1 tilt over and spray · 2 stand over you (barrier) · 3 rear up (downpour) · 4 half there (casing) */
function nrPose(m, act, t, dt) {
  const k = 1 - Math.exp(-9 * dt), wk = m.wk || 0, ph = m.ph || 0;
  // bs: blades swept back (spraying, so they stay out of your view)
  const T = act === 1 ? { bx: 0.85, hx: -0.5, sp: 0.08, yw: 0, pl: 1, bs: 0.75 }
    : act === 2 ? { bx: 0.5, hx: 0.4, sp: 0.05, yw: 1.0, pl: 1.12, bs: 0 }
      : act === 3 ? { bx: -0.38, hx: -0.55, sp: 0.22, yw: 0, pl: 1.25, bs: 0 }
        : act === 4 ? { bx: 0.45, hx: 0.12, sp: 0, yw: 0, pl: 1, bs: 0 }
          : { bx: 0, hx: 0, sp: 0, yw: 0, pl: 1, bs: 0 };
  for (const key in T) m['_' + key] = m['_' + key] == null ? T[key] : lerp(m['_' + key], T[key], k);
  const B = m.B, bz = Math.sin(ph) * 0.03 * wk;
  B.position.y = 1.55 + Math.sin(t * 1.6) * 0.02 + Math.abs(Math.sin(ph)) * 0.04 * wk;
  B.rotation.set(m._bx, 0, bz);
  m.head.rotation.set(m._hx + Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.5) * 0.08, 0);
  for (const L of m.legs) {
    const off = L.s > 0 ? 0 : Math.PI;
    if (L.kind === 'blade') {
      L.g.rotation.set(-m._bx + m._bs + Math.sin(ph + off) * 0.34 * wk, -L.s * m._yw, L.s * (m._sp + Math.max(0, Math.cos(ph + off)) * 0.1 * wk));
    } else {
      L.hip.rotation.set(-m._bx + Math.sin(ph + off + Math.PI) * 0.4 * wk, 0, L.s * m._sp * 0.8);
      L.knee.rotation.x = Math.max(0, Math.sin(ph + off + Math.PI + 1.3)) * 0.7 * wk;
    }
    const vis = !m.partial; if (L.g) L.g.visible = vis; if (L.hip) L.hip.visible = vis;
  }
  for (const p of m.plumes) p.g.rotation.set(p.rx - (m._pl - 1) * 0.6 + Math.sin(t * 1.3 + p.ph) * 0.03, p.g.rotation.y, p.rz * m._pl + Math.sin(t * 1.7 + p.ph) * 0.04 + bz * 0.5);
}
/* walk after the owner; the gait follows how fast it really moves */
SF.nrPlace = function (m, base, f, act, dt) {
  const r = V3(-f.z, 0, f.x);
  const back = act === 1 ? 0.2 : act === 2 ? -0.42 : act === 3 ? -0.3 : -0.75, side = act === 1 ? 1.1 : act === 2 ? 0 : act === 3 ? 1.2 : 1.05;
  const tp = base.clone().addScaledVector(f, back).addScaledVector(r, side);
  const fy = floorUnder(V3(tp.x, base.y + 0.6, tp.z)); tp.y = fy > base.y - 1.6 && fy < base.y + 0.7 ? fy : base.y;
  if (!m._p) m._p = tp.clone();
  const prev = m._p.clone();
  m._p.lerp(tp, 1 - Math.exp(-(act === 2 ? 9 : 6) * dt));
  const sp = Math.hypot(m._p.x - prev.x, m._p.z - prev.z) / Math.max(dt, 1e-4);
  m.wk = damp(m.wk || 0, clamp(sp / 2.2, 0, 1), 8, dt);
  m.ph = (m.ph || 0) + sp / 1.25 * Math.PI * dt;
  m.root.position.copy(m._p);
  const yaw = Math.atan2(f.x, f.z);
  m.yaw = m.yaw == null ? yaw : dampAngle(m.yaw, yaw, 8, dt);
  m.root.rotation.y = m.yaw;
};

/* ======================= first-person arms ======================= */
/* your own two arms (like the fists), with handles on each fist */
SF.ownArms = function (skinHex, sleeveHex, opt = {}) {
  const A = buildFistsVM(skinHex, sleeveHex, Object.assign({ grip: true }, opt));
  SF.noShadow(A.root);
  return A;
};
SF.bmVM = function (standId, skinId) {
  const M = standMats(standId, skinId);
  // the knife arm rises from the lower right
  const wrist = V3(0.12, -0.13, -0.3), elbow = V3(0.27, -0.4, 0.0);
  const A = SF.ownArms(SF.skinHex(), PLAYER_OUTFIT.shirt, { rElbow: elbow });
  const kn = makeKnife(SF.knifeCols(M, !!skinId));
  // grip: the handle runs diagonally across the curled fingers, from the heel of the hand out between thumb
  // and index, so the blade leans ahead of the knuckles; the edge faces the knuckle side
  const BL = V3(-1, 0.05, -1.2);
  A.R.fist.add(kn.g); kn.g.position.set(-0.002, -0.031, -0.061); kn.g.scale.setScalar(0.85);
  SF.orientKnife(kn.g, BL, V3(0, 0, -1));
  // straight wrist (knuckles carry on from the forearm), turned so the blade points ahead and a little left
  alignPair(A.R.fist, V3(0, 0, -1), BL, wrist.clone().sub(elbow), V3(-0.3, 0.22, -1));
  return { root: A.root, R: A.R, L: A.L, M: { m1: A.skin, m2: A.sleeve, m3: A.skin, pal: ['#000000', '#000000', '#000000'], opacity: 1 }, knife: kn };
};
SF.huVM = function (standId, skinId) {
  const M = standMats(standId, skinId), root = new THREE.Group();
  const mats = SF.huMats(SF.skinHex(), M, !!skinId);
  const make = s => {
    const arm = grp(root);
    // fists sit in the lower corners of the view, forearms rising up into them from below
    const elbow = V3(s * 0.34, -0.5, 0.02), wrist = V3(s * 0.17, -0.16, -0.36);
    const fa = grp(arm, elbow.x, elbow.y, elbow.z);
    fa.quaternion.setFromUnitVectors(V3(0, 1, 0), wrist.clone().sub(elbow).normalize());
    fa.rotateY(s > 0 ? -1.75 : 1.75);
    const parts = SF.bigArm(fa, mats, wrist.distanceTo(elbow), s);
    return { arm, base: arm.position.clone(), fa, parts, lines: SF.tremble(parts.fist, s, 0.7), s };
  };
  const R0 = make(1), L0 = make(-1);
  SF.noShadow(root);
  return { root, R: R0, L: L0, M: { m1: mats.skin, m2: mats.band, m3: mats.vein, pal: ['#000000', '#000000', '#000000'], opacity: 1 }, hu: true, bubT: 0.4 };
};
SF.nrVM = function () { const root = new THREE.Group(), mk = () => ({ arm: grp(root), base: V3() }); return { root, R: mk(), L: mk(), M: null }; };
const _buildStandArmsVMBase = buildStandArmsVM;
buildStandArmsVM = function (standId, skinId) {
  const def = STANDS[standId], f = def && def.feat;
  if (f === 'bm9') return SF.bmVM(standId, skinId);
  if (f === 'hustle9') return SF.huVM(standId, skinId);
  if (f === 'nr9') return SF.nrVM();
  return _buildStandArmsVMBase(standId, skinId);
};
const _makeStandBase = makeStand;
makeStand = function (standId, skinId) {
  const def = STANDS[standId], f = def && def.feat;
  if (f === 'bm9') return SF.bmModel(standId, skinId);
  if (f === 'hustle9') return SF.huModel(standId, skinId);
  if (f === 'nr9') return SF.nrModel(standId, skinId);
  return _makeStandBase(standId, skinId);
};

/* afterimages of your own arms after a big move */
SF.vmGhost = function (vm, color = '#ffd23f') {
  if (!vm) return;
  const g = vm.root.clone(true), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  g.traverse(o => { if (o.isMesh) o.material = mat; if (o.isSprite) o.visible = false; });
  g.position.copy(vm.root.position); g.quaternion.copy(vm.root.quaternion);
  FX.add(g, 0.42, (e, dt) => { const k = e.t / e.life; mat.opacity = 0.5 * (1 - k); g.position.z = -0.05 - k * 0.12; g.scale.setScalar(1 + k * 0.08); if (e.t + dt >= e.life) mat.dispose(); }, true);
};
SF.vmBubble = function (s) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SF.bubTex(), transparent: true, depthTest: false, depthWrite: false }));
  sp.renderOrder = 5; const p = V3(s * rand(0.2, 0.33), rand(-0.24, -0.06), -0.6); sp.position.copy(p);
  FX.add(sp, 0.8, (e, dt) => {
    const k = e.t / e.life, sc = k < 0.12 ? lerp(0.02, 0.1, k / 0.12) : k < 0.2 ? lerp(0.1, 0.085, (k - 0.12) / 0.08) : 0.085;
    sp.scale.set(sc, sc * 0.84, 1); sp.position.y = p.y + k * 0.03; sp.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    if (e.t + dt >= e.life) sp.material.dispose();
  }, true);
};

/* ======================= hooks into the kits ======================= */
KPOSE.nr = function (m, act, t) {
  if (!m.B) return;
  const dt = clamp(m._lt != null ? t - m._lt : 1 / 60, 0, 0.1) || 1 / 60; m._lt = t;
  nrPose(m, act, t, dt);
};
KPOSE.hustle = function (m, act, t) { if (m.idle) m.idle(t); };
KPOSE.bm = function (m, act, t) { if (m.knife) { const pr = act === 4 || act === 5; m.knife.edge.visible = pr; m.knife.tip.visible = pr; } };
NR.pose = KPOSE.nr; HU.pose = KPOSE.hustle; BM.pose = KPOSE.bm;

const _scSummon1 = StandCtl.summon;
StandCtl.summon = function () {
  _scSummon1.call(this);
  const m = this.model; if (!this.summoned || !m) return;
  const f = this.fwd(), r = SK.right(f);
  if (m.kind === 'hand' || m.kind === 'body') m.root.visible = false;
  if (m.kind === 'walker') { m._p = null; NR.place(1 / 60); FX9.splash(m.root.position.clone().add(V3(0, 0.2, 0)), 14, 3); S9.splash(m.root.position); }
  if (m.kit === 'bm') {
    FX.text(Player.pos.clone().add(V3(0, 2.25, 0)).addScaledVector(f, 2.4).addScaledVector(r, 0.9), 'ドドド', '#ff2a3a', 0.4, 1.3);
    SF.cut(1.0, 0.8); S9.gleam();
  }
  if (m.kit === 'hustle') { S9.creak(); setTimeout(() => S9.pop(), 120); }
};
NR.place = function (dt) {
  const S = StandCtl, m = S.model; if (!m || !m.B) return;
  SF.nrPlace(m, Player.pos, S.fwd(), S.act, dt);
  m.root.scale.setScalar(Math.min(1, 0.01 + S.t * 6));
};
NR.nozzle = function () {
  const m = StandCtl.model;
  if (m && m.mouth && StandCtl.summoned) { m.root.updateMatrixWorld(true); return m.mouth.getWorldPosition(V3()); }
  const f = Player.forward(), r = SK.right(StandCtl.fwd());
  return R.camera.position.clone().addScaledVector(f, 0.5).addScaledVector(r, 0.14).add(V3(0, -0.2, 0));
};
/* casing: only the top half of November Rain shows up beside you */
NR.manifest = function () {
  if (!this.ghost || this.ghost.root.parent !== R.scene) {
    const g = makeStand('nr', StandCtl.skin), mats = new Set();
    g.root.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.depthWrite = false; mats.add(o.material); } });
    g.partial = true; g.mats = [...mats]; g.root.scale.setScalar(1); R.scene.add(g.root); this.ghost = g;
  }
  this.ghostT = 1.15; this.updGhost(0);
};
NR.ghostHand = function () { const g = this.ghost; if (!g) return this.nozzle(); g.root.updateMatrixWorld(true); return g.mouth.getWorldPosition(V3()); };
NR.updGhost = function (dt) {
  const g = this.ghost; if (!g) return;
  this.ghostT -= dt;
  const f = StandCtl.fwd(), r = SK.right(f);
  g.root.visible = this.ghostT > 0;
  g.root.position.copy(Player.pos).addScaledVector(r, 0.95).addScaledVector(f, 0.85); g.root.position.y += -0.15 + Math.sin(SK.t * 2.2) * 0.04;
  g.root.rotation.y = Math.atan2(f.x, f.z);
  const k = Math.min(1, (1.15 - this.ghostT) * 6) * Math.min(1, Math.max(0, this.ghostT) * 3);
  for (const mm of g.mats) mm.opacity = 0.42 * k;
  KPOSE.nr(g, 4, SK.t); g.root.updateMatrixWorld(true);
};
BM.post = function (m) { if (m) m.root.visible = false; };
HU.post = function (m) {
  if (m) m.root.visible = false;
  if (this.ghostReq) { this.ghostReq = false; SF.vmGhost(StandCtl.vm); }
};
/* your arms never stop trembling: the muscles pump, the strokes flicker, "プル" pops up */
const _huVm1 = HU.vm;
HU.vm = function (dt) {
  _huVm1.call(this, dt);
  const vm = StandCtl.vm; if (!vm || !vm.hu) return;
  const t = StandCtl.t, act = StandCtl.act, hard = this.rage || act === 5 || act === 6 ? 1 : 0, amp = 0.0022 + hard * 0.004;
  for (const a of [vm.R, vm.L]) {
    a.arm.position.x += rand(-amp, amp); a.arm.position.y += rand(-amp, amp);
    a.parts.mus.forEach((m, i) => { const p = 1 + Math.max(0, Math.sin(t * (7 + hard * 9) + i * 1.3 + a.s)) * (0.1 + hard * 0.12); m.scale.set(m.userData.s0.x * p, m.userData.s0.y, m.userData.s0.z * p); });
    for (const l of a.lines) if (Math.random() < dt * 16) { l.visible = Math.random() < 0.7; l.position.x = l.userData.p.x + rand(-0.008, 0.008); l.position.y = l.userData.p.y + rand(-0.008, 0.008); }
  }
  if ((vm.bubT -= dt) <= 0) { vm.bubT = rand(0.8, 1.5) * (hard ? 0.45 : 1); SF.vmBubble(Math.random() < 0.5 ? 1 : -1); }
};
/* Big Mouth's cuts leave clouds behind */
const _bmStab1 = BM.stab, _bmPrism1 = BM.prismStab, _bmLunge1 = BM.startLunge, _bmBarr1 = BM.tickBarrage, _bmBarrS1 = BM.startBarrage;
BM.stab = function () { _bmStab1.call(this); SF.cut(1.1, 0.8); };
BM.prismStab = function () { _bmPrism1.call(this); SF.cut(1.3, 1.2); };
BM.startLunge = function () { _bmLunge1.call(this); setTimeout(() => { if (StandCtl.summoned) SF.cut(1.2, 1); }, 120); };
BM.startBarrage = function () { _bmBarrS1.call(this); FX.text(Player.pos.clone().add(V3(0, 2.3, 0)).addScaledVector(StandCtl.fwd(), 2.6).addScaledVector(SK.right(StandCtl.fwd()), -0.9), 'ドドドド', '#ff2a3a', 0.36, 1.2); };
BM.tickBarrage = function (dt) {
  const B = this.barr, before = B ? B.tick : 0;
  _bmBarr1.call(this, dt);
  if (B && B.tick < before) { const eye = R.camera.position, f = Player.forward(), r = SK.right(StandCtl.fwd()); const p = eye.clone().addScaledVector(f, rand(1.0, 1.5)).addScaledVector(r, rand(-0.35, 0.35)).add(V3(0, rand(-0.2, 0.15), 0)); SF.clouds(p, p.clone().addScaledVector(r, rand(-0.25, 0.25)), 1, 0.7); }
};

/* ======================= other people's bodies ======================= */
/* arm poses for the Stands that are your own body */
SF.bodyPose = function (h, kit, act, t) {
  if (kit === 'bm') {
    if (act === 1 || act === 5) h.set({ shR: [-1.5, 0, 0.08], elR: [-0.1] });
    else if (act === 2) h.set({ shR: [-1.6, 0, 0.05], elR: [0], spine: [0.3, -0.25, 0] });
    else if (act === 3) { const ph = t * 46; h.set({ shR: [-1.45 + Math.sin(ph) * 0.35, Math.cos(ph * 0.7) * 0.4, 0.15 + Math.sin(ph * 1.3) * 0.3], elR: [-0.4 - Math.max(0, Math.cos(ph)) * 0.9] }); }
    else h.set({ shR: [-0.55, 0, 0.12], elR: [-0.95, 0, 0] });
    return;
  }
  if (act === 1 || act === 8) { const s = act === 8 ? (Math.floor(t * 4) % 2 ? 1 : -1) : 1; if (s > 0) h.set({ shR: [-1.55, 0, 0.1], elR: [-0.05], shL: [-1.0, 0, -0.3], elL: [-1.6], spine: [0.15, -0.35, 0] }); else h.set({ shL: [-1.55, 0, -0.1], elL: [-0.05], shR: [-1.0, 0, 0.3], elR: [-1.6], spine: [0.15, 0.35, 0] }); }
  else if (act === 2) h.set({ shR: [-2.05, 0, 0.1], elR: [-0.15], shL: [-0.7, 0, -0.35], elL: [-1.4], spine: [-0.1, -0.2, 0] });
  else if (act === 3) h.set({ shR: [-0.9, 0, 0.3], elR: [-0.1], shL: [-0.4, 0, -0.3], spine: [0.4, -0.5, 0] });
  else if (act === 4) h.set({ shL: [0, 0, 1.57], shR: [0, 0, -1.57], elL: [0], elR: [0] });
  else if (act === 5) h.set({ shL: [0, 0, 1.45], shR: [0, 0, -1.45], elL: [0, 0, 1.7], elR: [0, 0, -1.7], head: [-0.2, 0, 0] });
  else if (act === 6) h.set({ shL: [-0.25, 0, 0.75], shR: [-0.25, 0, -0.75], elL: [-0.9], elR: [-0.9], spine: [-0.3, 0, 0], head: [-0.5, 0, 0] });
  else if (act === 7) h.set({ hipR: [-1.6, 0, 0], kneeR: [1.6], shL: [-1.3, 0, -0.2], shR: [-1.3, 0, 0.2], elL: [-0.9], elR: [-0.9], spine: [0.35, 0, 0] });
  else h.set({ shL: [-0.9, 0, 0.25], elL: [-1.7, 0, 0], shR: [-0.8, 0, -0.25], elR: [-1.8, 0, 0] });
};
SF.rpStand = function (rp, dt) {
  const m = rp.stand, kind = m ? m.kind : null, live = !!m && rp.st === 0 && rp.root.visible, h = rp.hum;
  if (rp._knm && rp._knm !== m) { const g = rp._knm.knife.g; if (g.parent) g.parent.remove(g); rp._knm = null; }
  if (kind === 'hand') {
    if (rp._knm !== m) { SF.knifeToHand(m.knife, h); rp._knm = m; }
    m.root.visible = false; m.knife.g.visible = live;
    if (live) SF.bodyPose(h, 'bm', rp.sa, rp.t);
  }
  const hov = h._hov;
  if (kind === 'body') {
    const o = hustleOverlay(h); o.k = damp(o.k, live ? 1 : 0, 6, dt); o.apply(rp.t); m.root.visible = false;
    if (live) { SF.bodyPose(h, 'hustle', rp.sa, rp.t); for (const j of [h.j.elL, h.j.elR]) j.rotation.z += rand(-0.03, 0.03); }
  } else if (hov && hov.k > 0) { hov.k = damp(hov.k, 0, 6, dt); if (hov.k < 0.01) hov.k = 0; hov.apply(rp.t); }
  if (kind === 'walker' && live) { const f = V3(-Math.sin(rp.yaw), 0, -Math.cos(rp.yaw)); SF.nrPlace(m, rp.pos, f, rp.sa, dt); }
};
const _rpUpdate2 = RemotePlayer.prototype.update;
RemotePlayer.prototype.update = function (dt) { _rpUpdate2.call(this, dt); SF.rpStand(this, dt); };
const _rpDispose2 = RemotePlayer.prototype.dispose;
RemotePlayer.prototype.dispose = function () { if (this._knm) { const g = this._knm.knife.g; if (g.parent) g.parent.remove(g); this._knm = null; } return _rpDispose2.call(this); };

/* ======================= inventory icons ======================= */
const _drawIconBase = drawIcon;
drawIcon = function (id, c) {
  if (id === 'stand:bigmouth' || id === 'stand:hustle' || id === 'stand:nr') return SF.icon(id.slice(6), c);
  return _drawIconBase(id, c);
};
SF.icon = function (id, c) {
  const g = c.getContext('2d'), w = c.width, hh = c.height;
  g.clearRect(0, 0, w, hh); g.save(); g.translate(w / 2, hh / 2); const s = Math.min(w, hh) / 100; g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const ink = '#16131f';
  if (id === 'bigmouth') {
    g.fillStyle = '#f4f4ff';
    for (const [x, y, r] of [[-34, -20, 9], [-24, -26, 11], [-12, -22, 8], [22, 22, 10], [33, 15, 12], [44, 24, 9], [6, 30, 7]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.rotate(0.5); g.strokeStyle = ink; g.lineWidth = 2.2;
    g.fillStyle = '#e6eaf0'; g.beginPath(); g.moveTo(-6, -5.5); g.lineTo(44, -5.5); g.lineTo(54, 0.5); g.lineTo(46, 6); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4b4d58'; g.fillRect(-4, -4.6, 46, 2.6);
    g.fillStyle = '#b4b8c2'; g.fillRect(-11, -9, 5, 18); g.strokeRect(-11, -9, 5, 18);
    g.fillStyle = '#45464f'; g.fillRect(-34, -5, 23, 10); g.strokeRect(-34, -5, 23, 10);
    g.strokeStyle = '#2c2d34'; g.lineWidth = 1.2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-31 + i * 5.5, -5); g.lineTo(-31 + i * 5.5, 5); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 2.2; g.fillStyle = '#6e707b'; g.fillRect(-41, -6.5, 7, 13); g.strokeRect(-41, -6.5, 7, 13);
  } else if (id === 'hustle') {
    g.rotate(-0.12); g.strokeStyle = ink; g.lineWidth = 2;
    g.fillStyle = '#e8b08a'; g.beginPath(); g.moveTo(-17, 52); g.quadraticCurveTo(-26, 22, -12, 2); g.lineTo(12, 2); g.quadraticCurveTo(24, 22, 16, 52); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#a8704f'; g.lineWidth = 1.6;
    for (const [x0, ph] of [[-6, 0], [5, 1.4]]) { g.beginPath(); for (let i = 0; i <= 10; i++) { const y = 48 - i * 4.4, x = x0 + Math.sin(i * 0.9 + ph) * 2.4; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 2; g.fillStyle = '#2a40c8'; g.fillRect(-14, -7, 28, 10); g.strokeRect(-14, -7, 28, 10);
    g.fillStyle = '#e8b08a'; rrect(g, -19, -37, 38, 31, 9); g.fill(); g.stroke();
    g.lineWidth = 1.6; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-15, -37 + i * 7.5); g.lineTo(12, -37 + i * 7.5); g.stroke(); }
    g.beginPath(); g.moveTo(-8, -38); g.quadraticCurveTo(6, -44, 17, -36); g.stroke();
    for (const [x, y, a] of [[-34, -30, 0.2], [-36, -20, 0.05], [27, -32, -0.2], [30, -21, -0.05]]) for (const [lw, col] of [[4.5, ink], [2.2, '#fff']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x < 0 ? -10 : 10), y - 3 + a * 10); g.stroke(); }
    g.fillStyle = '#f2fbff'; g.strokeStyle = '#2a7fe0'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(30, 14, 12, 8, -0.1, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#2a7fe0'; g.font = "900 9px 'Dela Gothic One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('プル', 30, 14.5);
  } else if (id === 'nr') {
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) {
      const a = sd * (0.3 + i * 0.19), L = 24 + Math.sin((i + 0.6) / 7 * Math.PI) * 14;
      g.save(); g.translate(0, -16); g.rotate(a); g.fillStyle = i % 2 ? '#1f56b8' : '#3d8bf0'; g.strokeStyle = '#0d2a66'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(5, -L * 0.4, 0, -L); g.quadraticCurveTo(-4, -L * 0.4, 0, 0); g.fill(); g.stroke(); g.restore();
    }
    // red insect legs: knees up by the collar, long shins to the floor
    for (const sd of [-1, 1]) for (const [lw, col] of [[3.4, ink], [1.8, '#8e1a2a']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(sd * 3, 3); g.lineTo(sd * 9, 0); g.quadraticCurveTo(sd * 13, 26, sd * 9, 48); g.stroke(); }
    // arms out to the elbows, then the crescent blades
    for (const sd of [-1, 1]) {
      for (const [lw, col] of [[5.5, ink], [3.4, '#eef0fb']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(sd * 6, -7); g.lineTo(sd * 20, -3); g.stroke(); }
      g.fillStyle = '#eef0fb'; g.strokeStyle = ink; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(sd * 17, -14); g.bezierCurveTo(sd * 30, -6, sd * 34, 22, sd * 16, 48); g.bezierCurveTo(sd * 26, 22, sd * 22, 0, sd * 15, -6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c9a2ec'; g.beginPath(); g.moveTo(sd * 27, 24); g.bezierCurveTo(sd * 26, 36, sd * 21, 43, sd * 16, 48); g.bezierCurveTo(sd * 21, 38, sd * 23, 30, sd * 24, 22); g.closePath(); g.fill();
    }
    // chest, dark red waist, collar cup and the short spike
    g.strokeStyle = ink; g.lineWidth = 1.4;
    g.fillStyle = '#5e1424'; g.fillRect(-4, -3, 8, 6);
    g.fillStyle = '#eef0fb'; rrect(g, -8, -11, 16, 9, 4); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-6.5, 2); g.lineTo(6.5, 2); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-4.5, 6); g.lineTo(0, 24); g.lineTo(4.5, 6); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, 7); g.lineTo(0, 21); g.stroke();
    g.fillStyle = '#f2f4fa'; g.beginPath(); g.ellipse(0, -18, 6.5, 8.5, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#141726'; g.fillRect(-0.7, -25.5, 1.4, 15); g.fillStyle = '#ff2a6a'; g.fillRect(-5, -19.5, 3.4, 1.4); g.fillRect(1.6, -19.5, 3.4, 1.4);
  }
  g.restore();
};
