'use strict';
/* =========================================================
   crew.js — the main crew, modelled from the anime close-ups:
   Meryl Mei Qi, Dragona Joestar, Jodio Joestar, Usagi Alohaoe, Paco Lovelantes
   ========================================================= */

/* ---------------- geometry helpers ---------------- */
// 0..1 triangle wave (period 2π): pointed hair tips along a hem
const triW = x => { const f = ((x / Math.PI) % 2 + 2) % 2; return 1 - Math.abs(f - 1); };

// a curved sheet hanging around the head's vertical axis (long hair, curtains)
// phi 0 = straight ahead; top/bot give the y of each column, rad its radius, back pushes it behind the body
function hairSheet(o) {
  const segU = o.segU || 48, segV = o.segV || 12, pos = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const phi = lerp(o.a0, o.a1, i / segU), y0 = o.top(phi), y1 = o.bot(phi);
    for (let j = 0; j <= segV; j++) {
      const t = j / segV, y = lerp(y0, y1, t), rr = o.rad(phi, t), zb = o.back ? o.back(t, phi) : 0;
      pos.push(Math.sin(phi) * rr, y, Math.cos(phi) * rr - zb);
    }
  }
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) { const a = i * (segV + 1) + j, b = a + segV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// one pointed lock of hair from base along dir
function hairSpike(add, base, dir, len, rad, sides = 5) {
  const d = dir.clone().normalize();
  const c = add(new THREE.ConeGeometry(rad, len, sides), base.x, base.y, base.z);
  c.quaternion.setFromUnitVectors(V3(0, 1, 0), d); c.position.addScaledVector(d, len * 0.42);
  return c;
}
// point on the front of the torso (spine space): x sideways, py torso height, over a garment shell or bare skin
function onTorso(hum, x, py, prof = 'top', lift = 0, t = CLOTH_T) { return V3(x, hum.spineY(py), shellZ(hum, py, x, prof, t) + lift); }
function onTorsoBack(hum, x, py, lift = 0) { const R = profR(hum.topProf, py) * hum.dim.tw + CLOTH_T; return V3(x, hum.spineY(py), -hum.torsoZ * Math.sqrt(Math.max(0, R * R - x * x)) - lift); }
// a flat strap lying on the chest, following the surface between [x, py] waypoints
function strapAcross(hum, way, w, th, mat, o = {}) {
  const prof = o.prof || 'top', t = o.t != null ? o.t : CLOTH_T, lift = (o.lift || 0.003) + th / 2;
  const curve = new THREE.CatmullRomCurve3(way.map(([x, py]) => V3(x, py, 0)));
  const n = o.n || 26, S = curve.getPoints(n).map(p => onTorso(hum, p.x, p.y, prof, lift, t));
  const parts = [], box = new THREE.BoxGeometry(w, 1, th);
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[i + 1], mid = a.clone().add(b).multiplyScalar(0.5), Y = b.clone().sub(a), len = Y.length(); Y.normalize();
    const Z = V3(mid.x * 0.55, 0, Math.max(0.06, mid.z)).normalize(); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    const X = V3().crossVectors(Y, Z);
    const m = new THREE.Matrix4().makeBasis(X, Y, Z); m.scale(V3(1, len * 1.06, 1)); m.setPosition(mid);
    parts.push({ geo: box, m });
  }
  return mesh(mergeParts(parts), mat, hum.j.spine);
}
// a round cord through spine-space points
function cordThrough(parent, pts, r, mat, seg = 40) { return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 7), mat, parent); }
function starGeo(R, r, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: depth * 0.35, bevelSegments: 1 }); g.center();
  return g;
}
// face a mesh along a surface normal
function faceOut(m, n) { m.quaternion.setFromUnitVectors(V3(0, 0, 1), n.clone().normalize()); return m; }

/* ---------------- crew textures ---------------- */
function textPatchTex(text, bg, fg, w = 160, hh = 72) {
  return Tex.make(w, hh, (g) => {
    g.fillStyle = bg; const r = hh * 0.22;
    g.beginPath(); g.moveTo(r, 2); g.lineTo(w - r, 2); g.quadraticCurveTo(w - 2, 2, w - 2, r); g.lineTo(w - 2, hh - r); g.quadraticCurveTo(w - 2, hh - 2, w - r, hh - 2); g.lineTo(r, hh - 2); g.quadraticCurveTo(2, hh - 2, 2, hh - r); g.lineTo(2, r); g.quadraticCurveTo(2, 2, r, 2); g.fill();
    g.strokeStyle = shade(bg, 0.7); g.lineWidth = 3; g.stroke();
    g.fillStyle = fg; g.font = `900 ${Math.round(hh * 0.62)}px 'Dela Gothic One', Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, hh / 2 + 2);
  }, { repeat: false });
}
function zigzagTex() {
  return Tex.make(64, 32, (g, w, hh) => {
    g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, w, hh);
    g.fillStyle = '#121212';
    for (let i = 0; i < 2; i++) { const x = i * 32; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, hh); g.closePath(); g.fill(); }
    g.fillRect(0, 0, w, 3); g.fillRect(0, hh - 3, w, 3);
  });
}
function alohaBagTex() {
  return Tex.make(256, 320, (g, w, hh) => {
    g.fillStyle = '#cda774'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 2600, ['#b8915e', '#dcb98a'], 1, 3, 0.5);
    g.strokeStyle = 'rgba(120,85,40,0.25)'; g.lineWidth = 2; for (let x = 20; x < w; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, hh); g.stroke(); }
    g.fillStyle = '#7a3b1c'; g.font = "900 54px 'Dela Gothic One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALOHA', w / 2, 58);
    // pineapple
    const px = w / 2, py = 205;
    g.fillStyle = '#2f8a3a';
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(px + i * 6, py - 40); g.quadraticCurveTo(px + i * 16, py - 80, px + i * 13 + (i > 0 ? 6 : -6), py - 100 + Math.abs(i) * 9); g.quadraticCurveTo(px + i * 8, py - 70, px + i * 3, py - 40); g.fill(); }
    g.fillStyle = '#f0b52b'; g.beginPath(); g.ellipse(px, py + 12, 44, 58, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(px, py + 12, 44, 58, 0, 0, TAU); g.clip();
    g.strokeStyle = '#b5761a'; g.lineWidth = 3;
    for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(px + i * 14 - 60, py - 50); g.lineTo(px + i * 14 + 60, py + 80); g.stroke(); g.beginPath(); g.moveTo(px + i * 14 + 60, py - 50); g.lineTo(px + i * 14 - 60, py + 80); g.stroke(); }
    g.restore();
  }, { repeat: false });
}

/* ---------------- crew hair styles (hooked into buildHair) ---------------- */
HAIR_EXTRA.PacoLong = (add, r, m) => {
  // long, straight blue hair falling down his back from under the cap
  add(hairCap(r * 1.06, hl(0.32, 0.5, 0.7), (a, th) => 0.02 * Math.sin(th)));
  add(hairSheet({
    a0: Math.PI - 1.0, a1: Math.PI + 1.0, segU: 72, segV: 20,
    top: () => r * 0.3,
    bot: phi => { const s = Math.abs(phi - Math.PI) / 1.0; return -r * (3.7 - 0.9 * s * s) - r * 0.42 * Math.pow(triW((phi - Math.PI) * 11 + Math.PI), 1.6); },
    // flares back off the nape and drapes over the mantle
    rad: (phi, t) => r * (1.09 + 0.3 * t), back: t => r * 1.62 * (1 - (1 - t) * (1 - t))
  }));
  const hm = MAT.std(shade('#3f8fc0', 1.18), 0.55, 0.05, { side: THREE.DoubleSide });
  const hi = hairSheet({ a0: Math.PI - 0.5, a1: Math.PI + 0.5, segU: 26, segV: 16, top: () => r * 0.1, bot: phi => -r * 3.3 - r * 0.3 * triW(phi * 14), rad: (phi, t) => r * (1.13 + 0.32 * t), back: t => r * 1.66 * (1 - (1 - t) * (1 - t)) });
  add(hi).material = hm; // lighter streak down the middle
  // loose locks tucked behind the ears
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) hairSpike(add, onSphere(r * 1.02, Math.PI * (0.5 + i * 0.04), s * (1.55 + i * 0.22)), V3(s * 0.12, -1, -0.32 - i * 0.1), r * (1.1 + i * 0.25), r * 0.13, 4);
};
HAIR_EXTRA.StraightLong = (add, r) => {
  // Dragona: long straight black hair, parted, framing the face and falling far down her back
  add(hairCap(r * 1.07, a => Math.PI * (a < 0.3 ? 0.27 : a < 1.0 ? lerp(0.27, 0.6, smooth((a - 0.3) / 0.7)) : 0.72), (a, th) => 0.035 * Math.sin(th) - (a < 0.12 ? 0.015 : 0)));
  for (const s of [-1, 1]) add(hairSheet({
    a0: s * 0.88, a1: s * 1.9, segU: 24, segV: 10,
    top: () => r * 0.55, bot: phi => -r * 1.0 - r * 0.28 * Math.pow(triW(phi * 15), 1.5) - r * 0.25 * (Math.abs(phi) - 0.88),
    rad: (phi, t) => r * (1.075 + 0.06 * t)
  }));
  add(hairSheet({
    a0: Math.PI - 1.3, a1: Math.PI + 1.3, segU: 80, segV: 18,
    top: () => r * 0.6, bot: phi => { const s = Math.abs(phi - Math.PI) / 1.3; return -r * (4.1 - 1.6 * s * s) - r * 0.4 * Math.pow(triW((phi - Math.PI) * 12), 1.5); },
    rad: (phi, t) => r * (1.09 + 0.16 * t), back: t => r * 0.55 * smooth(t)
  }));
};
HAIR_EXTRA.MessyShoulder = (add, r) => {
  // Meryl: messy black shoulder-length hair with spiky bangs
  add(hairCap(r * 1.1, a => Math.PI * (a < 0.4 ? 0.28 : a < 1.1 ? lerp(0.28, 0.58, smooth((a - 0.4) / 0.7)) : 0.66), (a, th) => 0.07 * Math.sin(th) * (a > 1.2 ? 1 : 0.55)));
  add(hairSheet({
    a0: Math.PI - 1.8, a1: Math.PI + 1.8, segU: 90, segV: 10,
    top: () => r * 0.5,
    bot: phi => { const side = clamp((Math.abs(phi - Math.PI) - 0.85) / 0.95, 0, 1); return -r * lerp(1.55, 0.85, side) - r * 0.55 * Math.pow(triW((phi - Math.PI) * 11 + 0.7), 1.4); },
    rad: (phi, t) => { const side = clamp((Math.abs(phi - Math.PI) - 0.85) / 0.95, 0, 1); return r * (1.12 + 0.3 * t + 0.12 * t * side); },
    back: t => r * 0.2 * t
  }));
  const rr = mulberry32(17);
  // spiky fringe over the forehead
  for (let i = 0; i < 9; i++) {
    const phi = -0.78 + i * 0.195 + (rr() - 0.5) * 0.06, th = Math.PI * (0.22 + rr() * 0.04);
    const p = onSphere(r * 1.04, th, phi);
    hairSpike(add, p, V3(Math.sin(phi) * 0.35 + (rr() - 0.5) * 0.3, -1, 0.42), r * (0.55 + rr() * 0.35), r * (0.13 + rr() * 0.04), 4);
  }
  // messy flicks around the sides and crown
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1, phi = s * (1.35 + rr() * 1.3), th = Math.PI * (0.42 + rr() * 0.22), p = onSphere(r * 1.08, th, phi);
    hairSpike(add, p, p.clone().normalize().add(V3(0, -0.9, 0)), r * (0.5 + rr() * 0.4), r * 0.14, 4);
  }
  // a few unruly flicks on the crown, swept back rather than standing up
  for (let i = 0; i < 4; i++) { const phi = Math.PI + (i - 1.5) * 0.6, p = onSphere(r * 1.1, Math.PI * (0.22 + rr() * 0.1), phi); hairSpike(add, p, p.clone().normalize().add(V3(0, -0.55, 0)), r * (0.4 + rr() * 0.2), r * 0.15, 4); }
};
HAIR_EXTRA.HoodBangs = (add, r) => {
  // Jodio: silver-white bangs spilling out from under the hood
  add(hairCap(r * 1.04, hl(0.3, 0.5, 0.66), (a, th) => 0.03 * Math.sin(th)));
  const rr = mulberry32(5);
  for (let i = 0; i < 8; i++) {
    const phi = -0.7 + i * 0.2, p = onSphere(r * 1.03, Math.PI * (0.2 + rr() * 0.03), phi);
    hairSpike(add, p, V3(phi * 0.45 + 0.15, -1, 0.45), r * (0.6 + (i % 3) * 0.14 + rr() * 0.1), r * 0.14, 4);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) hairSpike(add, onSphere(r * 1.04, Math.PI * 0.36, s * (0.95 + i * 0.25)), V3(s * 0.15, -1, 0.15), r * (0.75 + i * 0.15), r * 0.13, 4);
};
HAIR_EXTRA.Tuft = (add, r) => {
  // Usagi: a red-orange tuft poking out the front of the beanie
  const p0 = onSphere(r * 1.05, Math.PI * 0.33, 0);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.32; hairSpike(add, p0.clone().add(V3(Math.sin(a) * r * 0.16, -r * 0.05, 0)), V3(Math.sin(a) * 0.55, 0.85, 0.6), r * (0.38 + (i === 2 ? 0.16 : (i % 2) * 0.08)), r * 0.11, 5); }
};

/* ---------------- crew pieces ---------------- */
function beanieRound(hum, color) {
  const r = hum.headR, G = hum.accGroup, m = MAT.std(color, 0.85);
  const lim = a => Math.PI * (a < 0.6 ? 0.35 : lerp(0.35, 0.47, smooth(clamp((a - 0.6) / 1.2, 0, 1))));
  mesh(hairCap(r * 1.17, lim, (a, th) => 0.07 * Math.cos(th * 0.8)), m, G);
  // soft rolled edge following the brim line
  const pts = []; for (let i = 0; i <= 48; i++) { const phi = i / 48 * TAU, a = Math.abs(angDiff(0, phi)); pts.push(onSphere(r * 1.19, lim(a) - 0.04, phi)); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, r * 0.09, 10, true), MAT.std(shade(color, 0.92), 0.9), G);
}
function jodioHood(hum, col, edge) {
  const r = hum.headR, G = hum.accGroup, m = MAT.std(col, 0.88, 0, { side: THREE.DoubleSide }), em = MAT.std(edge, 0.75);
  const R = r * 1.33, off = V3(0, r * 0.03, -r * 0.1);
  const lim = a => Math.PI * (a < 1.3 ? lerp(0.19, 0.55, smooth(a / 1.3)) : lerp(0.55, 0.86, smooth(clamp((a - 1.3) / 0.9, 0, 1))));
  mesh(hairCap(R, lim, (a, th) => 0.05 * Math.sin(th) + (a > 2.2 ? 0.07 * Math.sin(th) : 0)), m, G, off.x, off.y, off.z);
  // softer inner lining so the opening reads as a hood, not a helmet
  mesh(hairCap(R * 0.95, a => lim(a) * 0.98), MAT.std(shade(col, 0.6), 0.95, 0, { side: THREE.BackSide }), G, off.x, off.y, off.z);
  const pts = []; for (let i = 0; i <= 40; i++) { const phi = lerp(-1.55, 1.55, i / 40); pts.push(onSphere(R * 1.01, lim(Math.abs(phi)), phi).add(off)); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, r * 0.07, 8), em, G);
  // where the hood gathers around the neck and drapes onto the shoulders
  const cowl = new THREE.LatheGeometry([[0.085, 0.15], [0.098, 0.09], [0.122, 0.04], [0.16, -0.01], [0.195, -0.05]].map(([a, b]) => new THREE.Vector2(a * hum.dim.sq / 0.95, b)), 32, 1.05, TAU - 2.1);
  const cw = mesh(cowl, m, hum.j.chest, 0, 0, -0.008); cw.scale.z = 0.68;
}
function pacoMantle(hum, leather, trim, ring) {
  const B = hum.dim.B, sq = hum.dim.sq, lm = MAT.std(leather, 0.62, 0.05, { side: THREE.DoubleSide }), tm = MAT.std(trim, 0.8), rm = MAT.std(ring, 0.3, 0.6);
  const zS = 0.66, gap = 0.5;
  // domed over the shoulder joints so they never poke through
  const prof = [[0.085 * sq, 0.075], [0.12 * sq, 0.06], [0.2 * B, 0.045], [0.27 * B, 0.03], [0.33 * B, -0.01], [0.365 * B, -0.07], [0.385 * B, -0.13], [0.39 * B, -0.17]];
  const geo = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 48, gap, TAU - gap * 2);
  const man = mesh(geo, lm, hum.j.chest); man.scale.z = zS;
  // stitched leather seams
  const seam = MAT.std(shade(leather, 0.7), 0.7);
  for (let i = 0; i < 6; i++) { const a = gap + 0.35 + i * (TAU - gap * 2 - 0.7) / 5; const pts = prof.slice(2).map(([pr, py]) => V3(Math.sin(a) * (pr + 0.004), py, Math.cos(a) * (pr + 0.004) * zS)); cordThrough(hum.j.chest, pts, 0.0035, seam, 12); }
  // pale trim along the hem and the front opening
  const last = prof[prof.length - 1], arc = TAU - gap * 2;
  const hem = []; for (let i = 0; i <= 64; i++) { const a = gap + arc * i / 64; hem.push(V3(Math.sin(a) * (last[0] + 0.004), last[1] + 0.004, Math.cos(a) * (last[0] + 0.004) * zS)); }
  cordThrough(hum.j.chest, hem, 0.012, tm, 96);
  for (const s of [-1, 1]) { const a = s * gap; cordThrough(hum.j.chest, prof.map(([pr, py]) => V3(Math.sin(a) * (pr + 0.003), py, Math.cos(a) * (pr + 0.003) * zS)), 0.01, tm, 24); }
  // teal ring grommets along the hem
  for (let i = 0; i < 12; i++) {
    const a = gap + 0.16 + i * (arc - 0.32) / 11, pr = lerp(prof[5][0], last[0], 0.55) + 0.006, py = lerp(prof[5][1], last[1], 0.55);
    const p = V3(Math.sin(a) * pr, py, Math.cos(a) * pr * zS);
    const g = mesh(new THREE.TorusGeometry(0.014, 0.0045, 6, 14), rm, hum.j.chest, p.x, p.y, p.z);
    faceOut(g, V3(Math.sin(a), 0.55, Math.cos(a) * zS));
  }
  return man;
}
function skullCone(parent, p, n, s = 1) {
  const g = grp(parent, p.x, p.y, p.z); faceOut(g, n);
  const bone = MAT.std('#eadfc4', 0.6), dark = MAT.std('#231a16', 0.8), cone = MAT.std('#ee8a2c', 0.7);
  const sk = mesh(new THREE.SphereGeometry(0.024 * s, 16, 12), bone, g, 0, 0.012 * s, 0.006 * s); sk.scale.set(1, 0.95, 0.7);
  mesh(roundedBox(0.026 * s, 0.014 * s, 0.016 * s, 0.005 * s), bone, g, 0, -0.008 * s, 0.006 * s);
  for (const x of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.0068 * s, 8, 6), dark, g, x * 0.0095 * s, 0.012 * s, 0.021 * s); e.scale.z = 0.5; }
  mesh(new THREE.ConeGeometry(0.0035 * s, 0.006 * s, 3), dark, g, 0, 0.002 * s, 0.022 * s).rotation.x = Math.PI;
  const c = mesh(new THREE.ConeGeometry(0.019 * s, 0.05 * s, 14), cone, g, 0, -0.04 * s, 0.004 * s); c.rotation.x = Math.PI; c.scale.z = 0.7;
  const wf = MAT.std('#c96c1c', 0.7);
  for (const d of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(0.002 * s, 0.045 * s, 0.002 * s), wf, g, 0, -0.04 * s, 0.017 * s); l.rotation.z = d * 0.35; }
  return g;
}
function bangle(hum, joint, y, r, mat, tube = 0.0085) { const b = mesh(new THREE.TorusGeometry(r, tube, 8, 24), mat, hum.j[joint], 0, y, 0); b.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.25; return b; }
function spiralTattoo(hum, joint, s, y, r, turns = 2.4, ink = '#141218') {
  const pts = [];
  for (let i = 0; i <= 90; i++) { const t = i / 90 * turns * TAU, rr = 0.003 + 0.0092 * t / TAU, dy = Math.cos(t) * rr, dz = Math.sin(t) * rr; pts.push(V3(s * Math.sqrt(Math.max(0, (r + 0.0018) ** 2 - dz * dz)), y + dy, dz)); }
  return cordThrough(hum.j[joint], pts, 0.0028, MAT.std(ink, 0.8), 140);
}

/* ---------------- Meryl Mei Qi ---------------- */
/* her purple dress with lighter paint splatters all over it */
function merylDressTex() {
  if (Tex._c && Tex._c.merylDress) return Tex._c.merylDress;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rr = mulberry32(77);
  g.fillStyle = '#5e2a91'; g.fillRect(0, 0, 256, 256);
  // soft fabric shading
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rr() < 0.5 ? '40,10,70' : '120,70,170'},0.06)`; g.beginPath(); g.arc(rr() * 256, rr() * 256, 20 + rr() * 50, 0, TAU); g.fill(); }
  const splat = (x, y, r, col) => {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, k = r * (0.65 + rr() * 0.6); i ? g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) : g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    g.fill();
    for (let i = 0; i < 6; i++) { const a = rr() * TAU, d = r * (1.2 + rr() * 1.4); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.1 + rr() * 0.22), 0, TAU); g.fill(); }
  };
  // draw everything three times shifted so the pattern tiles
  for (let i = 0; i < 22; i++) {
    const x = rr() * 256, y = rr() * 256, r = 5 + rr() * 13, col = pick(['#b88ae6', '#9c62d8', '#d6b8f4', '#8048c0'], rr);
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) splat(x + ox, y + oy, r, col);
  }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 4;
  if (Tex._c) Tex._c.merylDress = t;
  return t;
}
function makeMeryl() {
  const skin = '#d9a273', hairC = '#4b2e1d';
  const hum = new Humanoid({
    skin, body: 'f', hiFace: true, bust: 1.1, bulk: 1.2, arm: 1.55, leg: 1.15, muscle: true, height: 1.0, chestD: 1.1,
    hair: 'Bob', hairColor: hairC,
    face: { eyes: 'Lashes', eyeColor: '#3a2a22', mouth: 'Lipstick', lips: '#b0142a', hairColor: hairC, browColor: '#24150d', brows: 'Angry', brow: 1.55, liner: true, shadow: '#6a2f8e', cheeks: 'Soft blush' },
    outfit: [
      { type: 'dress', color: '#ffffff', map: merylDressTex(), neck: 0.79, rough: 0.78 },
      { type: 'shoes', style: 'dress', color: '#1d1a20', sole: '#111' }
    ]
  });
  const d = hum.dim, r = hum.headR;
  // a dark red clip holding a little twist of hair on top
  const clipM = MAT.std('#7a1420', 0.45, 0.1), hairM = MAT.std(hairC, 0.75);
  const bun = mesh(new THREE.SphereGeometry(r * 0.3, 16, 12), hairM, hum.j.head, 0, r * 2.24, -r * 0.36); bun.scale.set(1.1, 0.75, 1);
  const clip = mesh(roundedBox(r * 0.62, r * 0.13, r * 0.2, r * 0.05), clipM, hum.j.head, 0, r * 2.31, -r * 0.16); clip.rotation.x = -0.45;
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(r * 0.07, 8, 6), clipM, clip, s * r * 0.3, 0, 0);
  // purple bows on both shoulders
  for (const s of [-1, 1]) { const bw = bow(hum.j.spine, '#7a3ec6', s * 0.112 * d.B, hum.spineY(0.985) + 0.02, 0.025, 1.25); bw.rotation.set(-0.5, s * 0.25, 0); }
  // a string of white pearls
  const pearl = MAT.std('#f7f2e6', 0.22, 0.05, { envMapIntensity: 1.3 });
  const pg = new THREE.SphereGeometry(0.0085, 12, 10);
  for (let i = 0; i < 19; i++) {
    const a = (i / 18) * 2 - 1, x = a * 0.088 * Math.sqrt(d.B), py = 0.885 + 0.075 * a * a, p = onTorso(hum, x, py, 'body', 0.009);
    mesh(pg, pearl, hum.j.spine, p.x, p.y, p.z);
  }
  // black wristband
  mesh(new THREE.CylinderGeometry(d.fr * 1.12, d.fr * 1.1, 0.045, 18, 1, true), MAT.std('#151517', 0.9, 0, { side: THREE.DoubleSide }), hum.j.elL, 0, -d.fa * 0.86, 0);
  hum.ball = null;
  hum.name = 'Meryl Mei Qi';
  return hum;
}

/* ---------------- Dragona Joestar ---------------- */
function makeDragona() {
  const skin = '#e6b088';
  const hum = new Humanoid({
    skin, body: 'f', hiFace: true, height: 1.05, bulk: 0.94, arm: 0.95, chestW: 0.96, bust: 1.05, pants: skin, under: '#f17a22', // bare legs under the skirt
    hair: 'StraightLong', hairColor: '#131118',
    face: { eyes: 'Lashes', eyeColor: '#2f9c5c', mouth: 'Lipstick', lips: '#e4682c', hairColor: '#131118', brow: 1.0, star: true },
    outfit: [
      { type: 'top', color: '#f17a22', sleeves: 'none', hem: 0.04, rough: 0.62 },
      { type: 'shoes', style: 'slouch', color: '#cfd2d7', sole: '#2a2a2e' }
    ]
  });
  const d = hum.dim, B = d.B;
  // tight mini skirt continuing the bodycon top
  // (its top tucks up under the bodycon top so there's no gap at the waist)
  const sk = mesh(new THREE.CylinderGeometry(0.192 * B, 0.215 * B, 0.31, 30, 1, true), hum.topMat, hum.j.hips, 0, -0.05, 0); sk.scale.z = 0.7;
  Garments.ring(hum, hum.j.hips, 0.215 * B, 0.006, MAT.std('#c95e12', 0.7), -0.205, 0.7);
  // bunched gray scarf / cowl around the neck
  const scarf = MAT.std('#a2a6ad', 0.96), sq = d.sq;
  for (const [y, rr, tube, rx, rz] of [[-0.01, 0.112, 0.036, 0.1, 0.05], [0.03, 0.1, 0.034, -0.12, -0.06], [0.068, 0.09, 0.03, 0.08, 0.03], [0.1, 0.082, 0.024, -0.05, 0.0]]) {
    const t = mesh(new THREE.TorusGeometry(rr * sq, tube, 10, 28), scarf, hum.j.neck, 0, y, 0.004); t.rotation.set(Math.PI / 2 + rx, rz, 0); t.scale.set(1, 0.86, 1);
  }
  for (let i = 0; i < 7; i++) { const a = -1.1 + i * 0.37, f = mesh(new THREE.SphereGeometry(0.03, 8, 6), scarf, hum.j.neck, Math.sin(a) * 0.12 * sq, -0.03 + (i % 2) * 0.03, Math.cos(a) * 0.1 * sq); f.scale.set(1.2, 0.7, 0.8); }
  // big white medallion with a purple D
  const py = 0.8, mp = onTorso(hum, 0, py, 'top', 0.012);
  const med = grp(hum.j.spine, mp.x, mp.y, mp.z); med.rotation.x = -0.18;
  const disc = mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.014, 36), MAT.std('#f3f0e8', 0.4), med); disc.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.064, 36), new THREE.MeshStandardMaterial({ map: dEmblemTex(), roughness: 0.45, transparent: true })); face.position.z = 0.0075; med.add(face);
  mesh(new THREE.TorusGeometry(0.068, 0.004, 6, 36), MAT.std('#d8d4cb', 0.35, 0.3), med);
  mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 12), MAT.std('#d8d4cb', 0.35, 0.3), med, 0, 0.074, 0);
  // turquoise bangles: two on the right wrist, one on the left forearm
  const tq = MAT.std('#38c4c4', 0.3, 0.15);
  bangle(hum, 'elR', -d.fa * 0.86, d.fr * 1.12 + 0.006, tq); bangle(hum, 'elR', -d.fa * 0.77, d.fr * 1.14 + 0.006, tq);
  bangle(hum, 'elL', -d.fa * 0.5, d.fr * 1.2 + 0.006, tq, 0.01);
  // ink: a black spiral on the left shoulder, marks at the right elbow
  spiralTattoo(hum, 'shL', 1, -0.075, d.ur);
  tattooBands(hum, 'elR', d.fr * 1.03, [[-0.025, Math.PI * 1.1, 0.2], [-0.045, Math.PI * 0.8, 1.4], [-0.065, Math.PI * 0.5, 2.6]], '#141218');
  // crown of red, pink and purple roses with a purple spike on top
  flowerCrown(hum, ['#d3324e', '#8a3fc6', '#e9628a', '#6f2fb0', '#c62a44', '#b24fd8']);
  const r = hum.headR, spike = mesh(new THREE.ConeGeometry(r * 0.13, r * 0.75, 8), MAT.std('#7a3cc4', 0.45), hum.hairGroup, 0, r * 1.38, r * 0.12); spike.rotation.x = 0.12;
  mesh(new THREE.SphereGeometry(r * 0.15, 10, 8), MAT.std('#5c2a9a', 0.5), hum.hairGroup, 0, r * 1.08, r * 0.1);
  hum.name = 'Dragona Joestar';
  return hum;
}

/* ---------------- Jodio Joestar ---------------- */
function makeJodio() {
  const skin = '#f0cfb0';
  const hum = new Humanoid({
    skin, body: 'm', hiFace: true, height: 0.96, bulk: 0.86, arm: 0.9,
    hair: 'HoodBangs', hairColor: '#e7eaf0',
    face: { eyes: 'Sharp', eyeColor: '#7f9db2', mouth: 'Lipstick', lips: '#e47a36', hairColor: '#a9aeb8', star: true, brow: 1.0 },
    outfit: [
      { type: 'top', color: '#23252d', sleeves: 'none', collar: 'crew', collarColor: '#191a20' },
      { type: 'pants', color: '#1f2a5a', studs: '#f39a2c', flare: 0.02 },
      { type: 'shoes', style: 'sneaker', color: '#1c2342', sole: '#e9e9e9', accent: '#f39a2c', lace: '#ddd' }
    ]
  });
  // green emblem on the dark inner shirt
  badge(hum, heartEmblemTex(), 0.1, 0.1, 0.6);
  // loose, cropped khaki top over it, open down the middle
  Garments.top(hum, { color: '#bca97a', sleeves: 'short', hem: 0.36, open: 0.5, t: 0.021, trim: '#9b885a', rough: 0.9 });
  // navy hood up, lighter blue edge
  jodioHood(hum, '#1e2850', '#5b86d6');
  // blue strap from the right shoulder to the left hip, olive cord the other way
  strapAcross(hum, [[-0.11, 0.99], [-0.06, 0.8], [0.04, 0.55], [0.13, 0.3], [0.16, 0.14]], 0.042, 0.008, MAT.std('#2f6ad8', 0.6), { t: 0.034, lift: 0.004 });
  const cord = [[0.1, 0.99], [0.06, 0.78], [-0.04, 0.52], [-0.12, 0.3], [-0.16, 0.18]].map(([x, py]) => onTorso(hum, x, py, 'top', 0.016, 0.034));
  cordThrough(hum.j.spine, cord, 0.0075, MAT.std('#6e7838', 0.85), 50);
  // green star earring on the right ear
  const r = hum.headR, er = grp(hum.j.head, -r * 0.92, r * 0.72, -r * 0.03);
  mesh(new THREE.TorusGeometry(0.007, 0.0018, 6, 12), MAT.std('#d9dce0', 0.25, 0.9), er, 0, 0.006, 0).rotation.y = Math.PI / 2;
  const st = mesh(starGeo(0.016, 0.0072, 0.004), MAT.std('#3cc05a', 0.35, 0.2), er, 0, -0.012, 0); st.rotation.y = -Math.PI / 2;
  hum.name = 'Jodio Joestar';
  return hum;
}

/* ---------------- Usagi Alohaoe ---------------- */
function makeUsagi() {
  const skin = '#d39a6a';
  const hum = new Humanoid({
    skin, body: 'm', hiFace: true, height: 0.84, bulk: 0.88, arm: 0.88, headScale: 1.04,
    hair: 'Tuft', hairColor: '#e4552a',
    face: { eyes: 'Wide', eyeColor: '#3b7f9a', mouth: 'Neutral', hairColor: '#b8401e' },
    outfit: [
      { type: 'top', color: '#4fae46', sleeves: 'long', collar: 'turtle', collarColor: '#4fae46', cuff: '#3d9036' },
      { type: 'pants', color: '#4fae46' },
      { type: 'pants', color: '#d6322b', len: 'shorts', baggy: 0.006 },
      { type: 'shoes', style: 'sneaker', color: '#1c1c22', sole: '#f2f2f2', accent: '#e0508e' }
    ]
  });
  const d = hum.dim;
  // gray strap around the high collar
  const gm = MAT.std('#8b9097', 0.6, 0.2);
  Garments.ring(hum, hum.j.neck, 0.09 * d.sq + 0.004, 0.011, gm, 0.045);
  mesh(roundedBox(0.03, 0.026, 0.012, 0.004), MAT.std('#c9ccd1', 0.3, 0.8), hum.j.neck, 0, 0.045, 0.09 * d.sq + 0.016);
  // rounded cyan beanie
  beanieRound(hum, '#3cc3e3');
  // purple strap across the body to a dark bag at the left hip
  const pm = MAT.std('#8b4fd2', 0.6);
  strapAcross(hum, [[-0.1, 0.99], [-0.05, 0.8], [0.05, 0.52], [0.13, 0.26], [0.16, 0.1]], 0.034, 0.007, pm, { lift: 0.003 });
  const bag = grp(hum.j.hips, 0.19 * d.B, -0.03, 0.06); bag.rotation.set(0, 0.5, 0.06);
  mesh(roundedBox(0.13, 0.1, 0.055, 0.018), MAT.std('#26262e', 0.75), bag);
  mesh(roundedBox(0.134, 0.05, 0.06, 0.012), MAT.std('#1b1b21', 0.7), bag, 0, 0.03, 0.002);
  mesh(new THREE.BoxGeometry(0.03, 0.02, 0.008), pm, bag, 0, 0.012, 0.031);
  // phone (hub animation drives the screen glow)
  const phone = grp(hum.j.handR, 0, -0.08, 0.03);
  mesh(roundedBox(0.075, 0.15, 0.01, 0.008), MAT.std('#111', 0.3, 0.5), phone, 0, 0, 0);
  const scr = Tex.make(64, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#53e0ff'); gr.addColorStop(1, '#b06bff'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); g.fillStyle = '#ffde59'; for (let i = 0; i < 6; i++) g.fillRect(8 + (i % 3) * 18, 20 + ((i / 3) | 0) * 22, 12, 12); g.fillStyle = '#fff'; g.fillRect(24, 96, 16, 16); }, { repeat: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.135), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }));
  screen.position.set(0, 0, 0.006); phone.add(screen);
  hum.phone = phone; hum.phoneScreen = screen;
  // his ALOHA paper bag with the pineapple, set down beside him
  const ab = grp(hum.root, 0.43, 0, 0.12); ab.rotation.y = -0.35;
  const paper = MAT.std('#cda774', 0.95);
  mesh(new THREE.BoxGeometry(0.21, 0.27, 0.13), paper, ab, 0, 0.135, 0);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), new THREE.MeshStandardMaterial({ map: alohaBagTex(), roughness: 0.95 })); lbl.position.set(0, 0.135, 0.0655); ab.add(lbl);
  mesh(new THREE.BoxGeometry(0.214, 0.03, 0.134), MAT.std('#bf9a66', 0.95), ab, 0, 0.268, 0);
  for (const z of [-0.035, 0.035]) { const h = mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 16, Math.PI), MAT.std('#a9814f', 0.9), ab, 0, 0.283, z); h.rotation.y = 0; }
  hum.alohaBag = ab;
  hum.name = 'Usagi Alohaoe';
  return hum;
}

/* ---------------- Paco Lovelantes ---------------- */
function makePaco() {
  const skin = '#c98a58';
  const hum = new Humanoid({
    skin, body: 'm', hiFace: true, height: 1.04, bulk: 1.08, arm: 1.18, leg: 1.08, muscle: true,
    hair: 'PacoLong', hairColor: '#3f8fc0',
    face: { eyes: 'Fierce', eyeColor: '#8e56c9', mouth: 'Neutral', hairColor: '#27303a', browColor: '#1c2430', facial: 'Stubble', paint: 'stripes', brow: 1.9, hatch: true },
    outfit: [
      { type: 'pants', color: '#9a9ea4', baggy: 0.016, belt: '#3a2818', patches: true },
      { type: 'shoes', style: 'sneaker', color: '#1b1b1e', sole: '#ededed', accent: '#2fb3b0' }
    ]
  });
  const d = hum.dim;
  pecsAndAbs(hum, 3, 0.7);
  // orange cap worn forward with a teal PACO patch
  capHat(hum, '#f28a1f', '#de7414');
  const r = hum.headR, pp = onSphere(r * 1.125, Math.PI * 0.27, 0);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.78, r * 0.36), new THREE.MeshStandardMaterial({ map: textPatchTex('PACO', '#25aaa6', '#f6f1e4'), roughness: 0.7, transparent: true }));
  patch.position.copy(pp); faceOut(patch, pp.clone().normalize()); hum.accGroup.add(patch);
  // brown leather mantle with pale trim and teal grommets
  pacoMantle(hum, '#7a4a2a', '#e8d8b4', '#2bb0ad');
  // chunky teal bead necklace
  const bead = MAT.std('#2aa7a3', 0.35, 0.05);
  for (let i = 0; i < 13; i++) { const a = (i / 12) * 2 - 1, x = a * 0.1 * Math.sqrt(d.B), py = 0.9 + 0.08 * a * a; const p = onTorso(hum, x, py, 'body', 0.018, 0); mesh(new THREE.SphereGeometry(0.0185, 12, 10), bead, hum.j.spine, p.x, p.y, p.z); }
  // brown straps crossing in an X over the bare chest
  const sm = MAT.std('#5e3a20', 0.7), bm = MAT.std('#c9cdd2', 0.3, 0.9);
  strapAcross(hum, [[-0.16, 0.86], [-0.08, 0.68], [0.02, 0.5], [0.1, 0.36], [0.15, 0.24]], 0.036, 0.007, sm, { prof: 'body', t: 0, lift: 0.006 });
  strapAcross(hum, [[0.16, 0.86], [0.08, 0.68], [-0.02, 0.5], [-0.1, 0.36], [-0.15, 0.24]], 0.036, 0.007, sm, { prof: 'body', t: 0, lift: 0.012 });
  const cx = onTorso(hum, 0.0, 0.53, 'body', 0.026, 0); mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 14), bm, hum.j.spine, cx.x, cx.y, cx.z);
  // ice-cream skull pin on the chest
  const sp = onTorso(hum, -0.1 * d.B, 0.74, 'body', 0.02, 0);
  skullCone(hum.j.spine, sp, V3(-0.25, 0.1, 1), 1.0);
  // belt buckle: teal plate reading PACO
  const pz = d.pd / 2 + CLOTH_T + 0.016 + 0.028;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.045), new THREE.MeshStandardMaterial({ map: textPatchTex('PACO', '#21a3a0', '#eef6f4', 160, 72), roughness: 0.35, metalness: 0.3, transparent: true }));
  plate.position.set(0, 0.115, pz); hum.j.hips.add(plate);
  mesh(roundedBox(0.106, 0.05, 0.01, 0.004), MAT.std('#1d7f7c', 0.35, 0.5), hum.j.hips, 0, 0.115, pz - 0.006);
  hum.name = 'Paco Lovelantes';
  return hum;
}
