'use strict';
/* =========================================================
   models.js — characters, faces, hair, stands, weapons, props
   ========================================================= */
if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;

const MAT = {
  std(color, rough = 0.8, metal = 0, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra || {})); },
  basic(color, extra) { return new THREE.MeshBasicMaterial(Object.assign({ color }, extra || {})); }
};
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
function capsule(r, len, rs = 12) { return new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, rs); }
function roundedBox(w, hgt, d, r, s = 3) {
  r = Math.min(r, w / 2 - 1e-4, hgt / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(w, hgt, d, s * 2, s * 2, s * 2);
  const p = g.attributes.position, n = g.attributes.normal;
  const hx = w / 2 - r, hy = hgt / 2 - r, hz = d / 2 - r;
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    v.sub(c);
    const L = v.length();
    if (L > 1e-7) { v.multiplyScalar(1 / L); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); }
    p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
  }
  return g;
}
function limbBetween(parent, a, b, r, mat) {
  const dir = b.clone().sub(a); const len = dir.length();
  const m = mesh(capsule(r, len), mat, parent);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  return m;
}
function shadowAll(o, cast = true, recv = true) { o.traverse(c => { if (c.isMesh) { c.castShadow = cast; c.receiveShadow = recv; } }); }

/* ---------------- appearance options ---------------- */
/* new options are only ever appended, so the numbers in older saves keep pointing at the same look */
const LOOK = {
  body: ['Male', 'Female'],
  skin: ['#ffe3c8', '#f6cfa4', '#e8b98a', '#d29a6a', '#b57a4c', '#8f5a36', '#6b3f24', '#4a2a18', '#fbeee2', '#efc49a', '#c98d5e', '#a2683f', '#5a3420', '#33200f'],
  eyes: ['Classic', 'Sharp', 'Sleepy', 'Wide', 'Lashes', 'Fierce', 'Round', 'Narrow', 'Droopy', 'Cat', 'Happy', 'Starry', 'Tired', 'Dot', 'Wink', 'Blank'],
  eyeColor: ['#3a2618', '#6b4423', '#2f6db5', '#3f8f4e', '#7a8088', '#8e56c9', '#b8322a', '#d9a520', '#1c1c22', '#62bde0', '#9ad19a', '#ff6fb5', '#ff8c1a', '#1fb5a5', '#7d3cff', '#c9ccd6'],
  mouth: ['Neutral', 'Smile', 'Smirk', 'Frown', 'Grin', 'Lipstick', 'Shout', 'Open smile', 'Teeth', 'Pout', 'Tongue', 'Fangs', 'Wavy', 'Surprised', 'Smug', 'Cat', 'Gritted', 'Lip bite', 'Small'],
  hair: ['Bald', 'Buzz', 'Pompadour', 'Bob', 'Spiky', 'Long', 'Mohawk', 'Curly', 'Bun', 'Slick', 'Afro', 'Ponytail', 'Twin tails', 'Side part', 'Undercut', 'Fringe', 'Top knot', 'Dreads', 'Braids', 'Spiky back', 'Long loose', 'Wavy'],
  hairColor: ['#0e0c0b', '#3b2415', '#6b3e1f', '#a8743a', '#e2c36f', '#cfcfcf', '#b8322a', '#6a3fb5', '#2e86de', '#e27fb0', '#2ecc71', '#f2f2f2', '#ff7a1a', '#7fe0e0', '#c9a0ff', '#7a0f1c', '#d4af37', '#2a3b8f'],
  facial: ['None', 'Stubble', 'Mustache', 'Goatee', 'Full Beard', 'Chinstrap', 'Soul patch', 'Handlebar', 'Thin mustache', 'Mutton chops', 'Long beard'],
  brows: ['Auto', 'Thin', 'Thick', 'Arched', 'Angry', 'Worried', 'Straight', 'Bushy', 'Slit', 'Unibrow', 'None'],
  nose: ['Default', 'Button', 'Pointed', 'Wide', 'Hooked', 'Small', 'Line', 'Round', 'None'],
  cheeks: ['Soft blush', 'None', 'Rosy', 'Freckles', 'Lots of freckles', 'Dimples', 'Beauty mark', 'Moles', 'Hatching'],
  marks: ['None', 'Eye scar', 'Cheek scar', 'Nose bandage', 'Cheek bandage', 'Tear lines', 'Face stripes', 'Star mark', 'Stitches', 'Heart', 'Tear drop', 'Lightning'],
  makeup: ['None', 'Eyeliner', 'Purple shadow', 'Blue shadow', 'Gold shadow', 'Smoky', 'Red shadow', 'Green shadow'],
  lipColor: ['#b3122a', '#7a1f2a', '#e05a8a', '#ff7f6e', '#6a1f6a', '#2a1a2a', '#c96a4a', '#8a4fd6'],
  glasses: ['None', 'Round', 'Square', 'Shades', 'Aviators', 'Visor', 'Half-rim', 'Monocle', 'Eyepatch', 'Heart shades', 'Star shades', 'Goggles'],
  earrings: ['None', 'Studs', 'Hoops', 'Cross', 'One hoop', 'Gold studs']
};
const DEFAULT_AP = { body: 0, skin: 2, eyes: 0, eyeColor: 1, mouth: 0, hair: 2, hairColor: 0, facial: 0, brows: 0, nose: 0, cheeks: 0, marks: 0, makeup: 0, lipColor: 0, glasses: 0, earrings: 0 };
const MAKEUP_SHADOW = { 'Purple shadow': '#7d3fb8', 'Blue shadow': '#2f6db5', 'Gold shadow': '#d9a520', 'Smoky': '#26202a', 'Red shadow': '#b8322a', 'Green shadow': '#3f8f4e' };
function resolveAp(ap) {
  ap = Object.assign({}, DEFAULT_AP, ap || {});
  const g = (k) => LOOK[k][clamp(ap[k] | 0, 0, LOOK[k].length - 1)];
  const mk = g('makeup');
  return {
    body: (ap.body | 0) === 1 ? 'f' : 'm', skin: g('skin'), eyes: g('eyes'), eyeColor: g('eyeColor'), mouth: g('mouth'), hair: g('hair'), hairColor: g('hairColor'), facial: g('facial'),
    brows: g('brows'), nose: g('nose'), cheeks: g('cheeks'), marks: g('marks'), makeup: mk, lips: g('lipColor'), glasses: g('glasses'), earrings: g('earrings'),
    shadow: MAKEUP_SHADOW[mk] || null, liner: mk === 'Eyeliner' || mk === 'Smoky'
  };
}
/* the face-texture part of a resolved look (what drawFace reads) */
function apFace(r) { return { skin: r.skin, eyes: r.eyes, eyeColor: r.eyeColor, mouth: r.mouth, hairColor: r.hairColor, facial: r.facial, brows: r.brows, nose: r.nose, cheeks: r.cheeks, marks: r.marks, shadow: r.shadow, liner: r.liner, lips: r.lips }; }
function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }

/* ---------------- face texture ---------------- */
function drawFace(g, f, W = 512, H = 256) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = f.skin; g.fillRect(0, 0, W, H);
  const cx = W * 0.25, ey = 118, ex = 31, my = ey + 44;
  let gr = g.createRadialGradient(cx, H * 0.42, 8, cx, H * 0.5, W * 0.2);
  gr.addColorStop(0, 'rgba(255,240,225,0.10)'); gr.addColorStop(1, 'rgba(60,20,10,0.10)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createLinearGradient(0, ey + 40, 0, H * 0.86);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,10,0,0.18)');
  g.fillStyle = gr; g.fillRect(0, ey + 40, W, H);
  // cheeks: blush, freckles, dimples, moles
  const ck = f.cheeks || 'Soft blush';
  if (ck !== 'None') {
    const ba = ck === 'Rosy' ? 0.34 : 0.16, br = ck === 'Rosy' ? 21 : 18;
    for (const s of [-1, 1]) { const b = g.createRadialGradient(cx + s * 40, ey + 28, 2, cx + s * 40, ey + 28, br); b.addColorStop(0, `rgba(225,90,80,${ba})`); b.addColorStop(1, 'rgba(225,90,80,0)'); g.fillStyle = b; g.fillRect(cx + s * 40 - 24, ey + 4, 48, 48); }
  }
  if (ck === 'Freckles' || ck === 'Lots of freckles') {
    const rr = mulberry32(31), n = ck === 'Freckles' ? 14 : 34;
    g.fillStyle = shade(f.skin, 0.62);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = rr() * TAU, d = Math.sqrt(rr()) * (ck === 'Freckles' ? 15 : 22); g.globalAlpha = 0.45 + rr() * 0.35; g.beginPath(); g.arc(cx + s * (34 + Math.cos(a) * d * 1.2), ey + 22 + Math.sin(a) * d * 0.6, 0.9 + rr() * 0.9, 0, TAU); g.fill(); }
    if (ck === 'Lots of freckles') for (let i = 0; i < 12; i++) { g.globalAlpha = 0.5; g.beginPath(); g.arc(cx + (rr() - 0.5) * 22, ey + 12 + rr() * 10, 0.9, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  if (ck === 'Dimples') { g.strokeStyle = 'rgba(70,30,15,0.32)'; g.lineWidth = 1.5; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 25, ey + 42, 4, s > 0 ? -0.6 : Math.PI - 0.9, s > 0 ? 0.9 : Math.PI + 0.6); g.stroke(); } }
  if (ck === 'Beauty mark') { g.fillStyle = '#2a1610'; g.beginPath(); g.arc(cx + 21, ey + 36, 2.1, 0, TAU); g.fill(); }
  if (ck === 'Moles') { g.fillStyle = '#3a2016'; for (const [x, y, r] of [[-38, 26, 1.8], [30, 46, 1.5], [44, 12, 1.4]]) { g.beginPath(); g.arc(cx + x, ey + y, r, 0, TAU); g.fill(); } }
  const browC = f.browColor || shade(f.hairColor || '#2a1a10', 0.75);
  // eye shadow
  if (f.shadow) for (const s of [-1, 1]) { g.fillStyle = f.shadow; g.globalAlpha = 0.55; g.beginPath(); g.ellipse(cx + s * ex, ey - 5, 15, 8, 0, Math.PI, TAU); g.fill(); g.globalAlpha = 1; }
  // eyes
  for (const s of [-1, 1]) drawEye(g, cx + s * ex, ey, s, f);
  // brows
  drawBrows(g, cx, ey, ex, f, browC);
  // nose
  drawNose(g, cx, ey, f);
  // facial hair under the mouth
  const fh = f.facial, hc = f.hairColor || '#2a1a10';
  if (fh === 'Stubble' || fh === 'Full Beard' || fh === 'Goatee' || fh === 'Chinstrap' || fh === 'Long beard' || fh === 'Mutton chops') {
    g.fillStyle = hc;
    const n = fh === 'Stubble' ? 2200 : 900;
    for (let i = 0; i < n; i++) {
      const x = cx + rand(-56, 56), y = rand(ey + 20, H * 0.84);
      const ax = Math.abs(x - cx);
      const inJaw = y > my - 16 + Math.max(0, (ax - 24)) * -0.55 && !(ax < 15 && Math.abs(y - my) < 7);
      if (!inJaw) continue;
      if (fh === 'Goatee' && !(ax < 18 && y > my - 12)) continue;
      if (fh === 'Chinstrap' && !(y > H * 0.70 || ax > 44)) continue;
      if (fh === 'Mutton chops' && !(ax > 40 && y < my + 14)) continue;
      g.globalAlpha = fh === 'Stubble' ? 0.18 : 0.5; g.fillRect(x, y, 1.6, 1.6);
    }
    g.globalAlpha = 1;
  }
  if (fh === 'Mutton chops') {
    g.fillStyle = hc;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 59, ey + 4); g.lineTo(cx + s * 47, ey + 6); g.quadraticCurveTo(cx + s * 42, ey + 30, cx + s * 26, my + 6); g.quadraticCurveTo(cx + s * 40, my + 16, cx + s * 52, my + 6); g.quadraticCurveTo(cx + s * 60, ey + 30, cx + s * 59, ey + 4); g.fill(); }
  }
  if (fh === 'Full Beard' || fh === 'Long beard') {
    const lb = fh === 'Long beard';
    g.fillStyle = hc; g.beginPath();
    g.moveTo(cx - 58, ey + 12); g.quadraticCurveTo(cx - 56, ey + 50, cx - 34, H * (lb ? 0.9 : 0.8)); g.quadraticCurveTo(cx, H * (lb ? 1.02 : 0.88), cx + 34, H * (lb ? 0.9 : 0.8));
    g.quadraticCurveTo(cx + 56, ey + 50, cx + 58, ey + 12); g.lineTo(cx + 46, ey + 14); g.quadraticCurveTo(cx + 34, my - 2, cx + 16, my - 10);
    g.lineTo(cx - 16, my - 10); g.quadraticCurveTo(cx - 34, my - 2, cx - 46, ey + 14); g.closePath(); g.fill();
    g.strokeStyle = shade(hc, 1.5); g.lineWidth = 1; g.globalAlpha = 0.35;
    for (let i = 0; i < (lb ? 140 : 90); i++) { const x = cx + rand(-50, 50) * (lb ? 0.8 : 1), y = rand(my, H * (lb ? 0.96 : 0.82)); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y + rand(3, 7)); g.stroke(); }
    g.globalAlpha = 1;
  }
  if (fh === 'Goatee') { g.fillStyle = hc; g.beginPath(); g.ellipse(cx, my + 17, 10, 9, 0, 0, TAU); g.fill(); }
  if (fh === 'Chinstrap') { g.strokeStyle = hc; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 58, ey + 10); g.quadraticCurveTo(cx - 52, H * 0.8, cx, H * 0.84); g.quadraticCurveTo(cx + 52, H * 0.8, cx + 58, ey + 10); g.stroke(); }
  // face paint / marks
  if (f.paint === 'stripes') {
    g.fillStyle = '#121014';
    for (const s of [-1, 1]) {
      const x = cx + s * ex;
      g.beginPath(); g.moveTo(x - 8, ey + 8); g.lineTo(x + 8, ey + 8); g.lineTo(x + 5, ey + 40); g.lineTo(x - 1, ey + 44); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x + s * 11, ey + 9); g.lineTo(x + s * 15, ey + 9); g.lineTo(x + s * 13, ey + 30); g.closePath(); g.fill();
    }
  } else if (f.paint === 'meryl') {
    // Meryl's marks: a line dropping from under each eye down the cheek, and one down the chin
    g.strokeStyle = '#141014'; g.lineCap = 'round';
    for (const s of [-1, 1]) { const x = cx + s * (ex + 3); g.lineWidth = 3.2; g.beginPath(); g.moveTo(x, ey + 9); g.quadraticCurveTo(x + s * 1.5, ey + 22, x - s * 1, ey + 36); g.stroke(); }
    g.lineWidth = 2.8; g.beginPath(); g.moveTo(cx, my + 11); g.lineTo(cx, my + 23); g.stroke();
  } else if (f.paint === 'slash') {
    g.strokeStyle = '#1a1210'; g.lineCap = 'round';
    for (const s of [-1, 1]) { g.lineWidth = 4.5; g.beginPath(); g.moveTo(cx + s * 16, ey + 19); g.lineTo(cx + s * 54, ey + 12); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(cx + s * 20, ey + 27); g.lineTo(cx + s * 50, ey + 22); g.stroke(); }
  }
  // mouth
  drawMouth(g, cx, my, f);
  if (fh === 'Mustache' || fh === 'Goatee' || fh === 'Full Beard' || fh === 'Long beard') {
    g.fillStyle = hc; g.beginPath();
    g.moveTo(cx - 17, my - 1); g.quadraticCurveTo(cx - 14, my - 12, cx, my - 9); g.quadraticCurveTo(cx + 14, my - 12, cx + 17, my - 1);
    g.quadraticCurveTo(cx + 9, my - 6, cx, my - 5); g.quadraticCurveTo(cx - 9, my - 6, cx - 17, my - 1); g.fill();
  }
  if (fh === 'Handlebar') {
    g.fillStyle = hc; g.beginPath();
    g.moveTo(cx, my - 9); g.quadraticCurveTo(cx - 12, my - 13, cx - 20, my - 4); g.quadraticCurveTo(cx - 25, my + 2, cx - 29, my - 6); g.quadraticCurveTo(cx - 27, my - 1, cx - 22, my + 1);
    g.quadraticCurveTo(cx - 12, my - 5, cx, my - 5); g.quadraticCurveTo(cx + 12, my - 5, cx + 22, my + 1); g.quadraticCurveTo(cx + 27, my - 1, cx + 29, my - 6); g.quadraticCurveTo(cx + 25, my + 2, cx + 20, my - 4); g.quadraticCurveTo(cx + 12, my - 13, cx, my - 9); g.fill();
  }
  if (fh === 'Thin mustache') { g.strokeStyle = hc; g.lineWidth = 2; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 2, my - 7); g.quadraticCurveTo(cx + s * 9, my - 9, cx + s * 14, my - 4); g.stroke(); } }
  if (fh === 'Soul patch') { g.fillStyle = hc; g.beginPath(); g.moveTo(cx - 4, my + 8); g.lineTo(cx + 4, my + 8); g.lineTo(cx + 2, my + 16); g.lineTo(cx - 2, my + 16); g.closePath(); g.fill(); }
  // marks: scars, bandages, tattoos
  if (f.marks && f.marks !== 'None') drawMarks(g, cx, ey, ex, my, f);
  // manga hatching on cheeks
  if (f.hatch || f.cheeks === 'Hatching') {
    g.strokeStyle = 'rgba(40,15,5,0.22)'; g.lineWidth = 1.2;
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = cx + s * (34 + i * 3), y = ey + 16; g.beginPath(); g.moveTo(x, y + i); g.lineTo(x - s * 6, y + 12 + i); g.stroke(); }
  }
  if (f.star) { // Joestar birthmark drawn on the back of the neck area
    drawStar(g, W * 0.75, H * 0.86, 9, '#5a3a2a');
  }
  if (f.scratch) { g.strokeStyle = 'rgba(180,40,40,0.55)'; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { const x = cx + 30 + i * 4; g.beginPath(); g.moveTo(x, ey + 30); g.lineTo(x + 8, ey + 52); g.stroke(); } }
}
function drawStar(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function eyePath(g, st, s) {
  g.beginPath();
  if (st === 'Wide' || st === 'Starry') g.ellipse(0, 0, 11, 8.5, 0, 0, TAU);
  else if (st === 'Sharp' || st === 'Fierce') { const o = s * 12.5, i = -s * 11; g.moveTo(i, 1.5); g.quadraticCurveTo(-s * 1, -9, o, -3.5); g.quadraticCurveTo(s * 2, 7.5, i, 1.5); }
  else if (st === 'Cat') { const o = s * 13, i = -s * 11.5; g.moveTo(i, 2); g.quadraticCurveTo(-s * 0.5, -8.5, o, -5.5); g.quadraticCurveTo(s * 3, 6.5, i, 2); }
  else if (st === 'Droopy') { const o = s * 12, i = -s * 11; g.moveTo(i, -1); g.quadraticCurveTo(s * 1, -9, o, 3.5); g.quadraticCurveTo(s * 1, 7.5, i, -1); }
  else if (st === 'Sleepy' || st === 'Tired') g.ellipse(0, 1, 11, 5.5, 0, 0, TAU);
  else if (st === 'Round') g.ellipse(0, 0, 9.5, 9, 0, 0, TAU);
  else if (st === 'Narrow') g.ellipse(0, 0.5, 12, 4.2, 0, 0, TAU);
  else g.ellipse(0, 0, 11, 6.8, 0, 0, TAU);
  g.closePath();
}
function drawEye(g, x, y, s, f) {
  let st = f.eyes;
  g.save(); g.translate(x, y);
  // eyes with no eyeball: closed arcs and dots
  if (st === 'Happy' || (st === 'Wink' && s === 1)) {
    g.strokeStyle = '#1d110b'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
    if (st === 'Happy') { g.moveTo(-10, 3); g.quadraticCurveTo(0, -9, 10, 3); } else { g.moveTo(-10, 0); g.quadraticCurveTo(0, 7, 10, 0); g.moveTo(s * 10, 0); g.lineTo(s * 13, -3); }
    g.stroke(); g.restore(); return;
  }
  if (st === 'Wink') st = 'Classic';
  if (st === 'Dot') { g.fillStyle = '#14100c'; g.beginPath(); g.ellipse(0, 0.5, 3.4, 4.4, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-1, -1.2, 1, 0, TAU); g.fill(); g.restore(); return; }
  eyePath(g, st, s);
  g.fillStyle = '#f7f3ee'; g.fill();
  g.save(); eyePath(g, st, s); g.clip();
  if (st !== 'Blank') {
    const ir = st === 'Wide' || st === 'Starry' ? 6.2 : st === 'Fierce' ? 4.3 : st === 'Narrow' ? 4 : st === 'Round' ? 5.9 : 5.3;
    const ig = g.createRadialGradient(0, 0.5, 0.5, 0, 0.5, ir);
    ig.addColorStop(0, shade(f.eyeColor, 1.35)); ig.addColorStop(1, shade(f.eyeColor, 0.7));
    g.fillStyle = f.glow ? f.eyeColor : ig; g.beginPath(); g.arc(0, 0.5, ir, 0, TAU); g.fill();
    if (!f.glow) { g.fillStyle = '#0b0807'; g.beginPath(); if (st === 'Cat') g.ellipse(0, 0.5, 1.3, ir * 0.85, 0, 0, TAU); else g.arc(0, 0.5, ir * 0.46, 0, TAU); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-1.7, -1.4, 1.4, 0, TAU); g.fill();
    if (st === 'Starry') { drawStar(g, 2.2, 2.4, 2.6, '#ffffff'); drawStar(g, -2.4, -1.6, 1.8, '#ffffff'); }
  }
  if (st === 'Sleepy') { g.fillStyle = f.skin; g.fillRect(-14, -9, 28, 8.5); }
  if (st === 'Tired') { g.fillStyle = f.skin; g.fillRect(-14, -9, 28, 6.5); }
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(-14, -9, 28, 3);
  g.restore();
  // lid lines
  const lidded = st === 'Sleepy' || st === 'Tired';
  g.strokeStyle = 'rgba(35,18,10,0.65)'; g.lineWidth = st === 'Blank' ? 1.8 : 1.1; eyePath(g, st, s); g.stroke();
  g.save(); g.beginPath(); g.rect(-16, -12, 32, lidded ? 12.5 : 11); g.clip();
  g.strokeStyle = '#1d110b'; g.lineWidth = st === 'Lashes' ? 3.6 : f.liner ? 3.8 : 2.6;
  if (st === 'Sleepy') { g.beginPath(); g.moveTo(-12, -0.5); g.quadraticCurveTo(0, -2.5, 12, -0.5); g.stroke(); }
  else if (st === 'Tired') { g.beginPath(); g.moveTo(-12, -2.5); g.quadraticCurveTo(0, -4.5, 12, -2.5); g.stroke(); }
  else { eyePath(g, st, s); g.stroke(); }
  g.restore();
  if (f.liner) { g.fillStyle = '#120a08'; g.beginPath(); g.moveTo(s * 9, -3.5); g.lineTo(s * 17, -7.5); g.lineTo(s * 11, -0.5); g.closePath(); g.fill(); }
  if (st === 'Lashes') { g.strokeStyle = '#1d110b'; g.lineWidth = 1.8; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(s * (6 + i * 2.6), -5 + i * 1.6); g.lineTo(s * (11 + i * 3.4), -10 + i * 2.6); g.stroke(); } }
  // under-eye line (manga); tired eyes get bags
  g.strokeStyle = st === 'Tired' ? 'rgba(80,40,60,0.45)' : 'rgba(60,25,12,0.3)'; g.lineWidth = st === 'Tired' ? 1.6 : 1;
  g.beginPath(); g.moveTo(-s * 6, 9); g.quadraticCurveTo(s * 3, 11, s * 9, 7); g.stroke();
  if (st === 'Tired') { g.beginPath(); g.moveTo(-s * 4, 12.5); g.quadraticCurveTo(s * 3, 14, s * 8, 11); g.stroke(); }
  g.restore();
}
/* eyebrows: 'Auto' follows the eye style, the way faces always did */
function drawBrows(g, cx, ey, ex, f, browC) {
  const bs = f.brows || 'Auto';
  if (bs === 'None') return;
  const th0 = f.brow || 1;
  if (bs === 'Unibrow') {
    g.fillStyle = browC; g.beginPath();
    g.moveTo(cx - ex - 15, ey - 15); g.quadraticCurveTo(cx - ex, ey - 22, cx, ey - 17); g.quadraticCurveTo(cx + ex, ey - 22, cx + ex + 15, ey - 15);
    g.lineTo(cx + ex + 15, ey - 11); g.quadraticCurveTo(cx + ex, ey - 17, cx, ey - 12); g.quadraticCurveTo(cx - ex, ey - 17, cx - ex - 15, ey - 11); g.closePath(); g.fill();
    return;
  }
  for (const s of [-1, 1]) {
    const x = cx + s * ex; g.fillStyle = browC; g.beginPath();
    const st = f.eyes;
    let mode = bs, th = th0;
    if (bs === 'Auto') mode = st === 'Fierce' || st === 'Sharp' || st === 'Cat' ? 'Angry' : st === 'Lashes' ? 'Arched' : st === 'Sleepy' || st === 'Tired' ? 'Straight' : st === 'Droopy' ? 'Worried' : 'Classic';
    if (bs === 'Thin') th = 0.55; else if (bs === 'Thick' || bs === 'Bushy') th = 1.8;
    if (mode === 'Angry') { g.moveTo(x - s * 13, ey - 9); g.lineTo(x + s * 15, ey - 20); g.lineTo(x + s * 15, ey - 20 + 4 * th); g.lineTo(x - s * 13, ey - 9 + 5.5 * th); }
    else if (mode === 'Arched') { const ah = bs === 'Arched' ? 4 : 0; g.moveTo(x - s * 12, ey - 13); g.quadraticCurveTo(x, ey - 24 - ah, x + s * 15, ey - 16); g.lineTo(x + s * 15, ey - 16 + 2.5 * th); g.quadraticCurveTo(x, ey - 24 - ah + 3.5 * th, x - s * 12, ey - 13 + 3 * th); }
    else if (mode === 'Straight') { g.moveTo(x - s * 12, ey - 15); g.lineTo(x + s * 14, ey - 15); g.lineTo(x + s * 14, ey - 15 + 4 * th); g.lineTo(x - s * 12, ey - 15 + 4.5 * th); }
    else if (mode === 'Worried') { g.moveTo(x - s * 12, ey - 21); g.quadraticCurveTo(x, ey - 20, x + s * 15, ey - 12); g.lineTo(x + s * 15, ey - 12 + 3.5 * th); g.quadraticCurveTo(x, ey - 20 + 4.5 * th, x - s * 12, ey - 21 + 4.5 * th); }
    else { g.moveTo(x - s * 12, ey - 14); g.quadraticCurveTo(x, ey - 21, x + s * 15, ey - 16); g.lineTo(x + s * 15, ey - 16 + 4 * th); g.quadraticCurveTo(x, ey - 21 + 5 * th, x - s * 12, ey - 14 + 5 * th); }
    g.closePath(); g.fill();
    if (bs === 'Bushy') { g.strokeStyle = browC; g.lineWidth = 1.3; for (let i = 0; i < 14; i++) { const u = i / 13, px = x - s * 12 + s * 27 * u, py = ey - 15 - Math.sin(u * Math.PI) * 4; g.beginPath(); g.moveTo(px, py + 5); g.lineTo(px + s * 3, py - 2.5); g.stroke(); } }
    if (bs === 'Slit') { g.save(); g.strokeStyle = f.skin; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x + s * 6, ey - 25); g.lineTo(x + s * 3, ey - 8); g.stroke(); g.restore(); }
  }
}
function drawNose(g, cx, ey, f) {
  const n = f.nose || 'Default';
  if (n === 'None') return;
  const ln = 'rgba(70,30,15,0.38)', fl = 'rgba(70,30,15,0.35)';
  g.strokeStyle = ln; g.fillStyle = fl; g.lineWidth = 1.8; g.lineCap = 'round';
  const nostrils = (dx, y, rx = 2.4) => { g.beginPath(); g.ellipse(cx - dx, y, rx, 1.4, 0, 0, TAU); g.ellipse(cx + dx + 1, y, rx, 1.4, 0, 0, TAU); g.fill(); };
  if (n === 'Button') { g.fillStyle = 'rgba(70,30,15,0.16)'; g.beginPath(); g.ellipse(cx + 1, ey + 25, 6, 4.5, 0, 0, TAU); g.fill(); g.fillStyle = fl; nostrils(3.5, ey + 27, 1.8); }
  else if (n === 'Pointed') { g.beginPath(); g.moveTo(cx + 2, ey + 2); g.lineTo(cx + 9, ey + 28); g.lineTo(cx - 3, ey + 30); g.stroke(); nostrils(4, ey + 30, 1.8); }
  else if (n === 'Wide') { g.beginPath(); g.moveTo(cx + 3, ey + 6); g.quadraticCurveTo(cx + 5, ey + 18, cx + 6, ey + 23); g.stroke(); g.beginPath(); g.moveTo(cx - 12, ey + 26); g.quadraticCurveTo(cx - 10, ey + 31, cx - 3, ey + 30); g.moveTo(cx + 13, ey + 26); g.quadraticCurveTo(cx + 11, ey + 31, cx + 4, ey + 30); g.stroke(); nostrils(7, ey + 29, 3); }
  else if (n === 'Hooked') { g.beginPath(); g.moveTo(cx + 2, ey + 2); g.quadraticCurveTo(cx + 12, ey + 10, cx + 9, ey + 26); g.quadraticCurveTo(cx + 6, ey + 32, cx - 3, ey + 29); g.stroke(); nostrils(4, ey + 29); }
  else if (n === 'Small') { g.beginPath(); g.moveTo(cx + 3, ey + 20); g.lineTo(cx + 4, ey + 26); g.lineTo(cx, ey + 27); g.stroke(); }
  else if (n === 'Line') { g.lineWidth = 2; g.beginPath(); g.moveTo(cx + 2, ey + 12); g.lineTo(cx + 4, ey + 25); g.stroke(); }
  else if (n === 'Round') { g.beginPath(); g.arc(cx + 1, ey + 24, 6.5, 0.2, Math.PI - 0.2); g.stroke(); nostrils(4, ey + 28, 2); }
  else { g.beginPath(); g.moveTo(cx + 3, ey + 4); g.quadraticCurveTo(cx + 6, ey + 18, cx + 6, ey + 25); g.quadraticCurveTo(cx + 2, ey + 30, cx - 4, ey + 28); g.stroke(); nostrils(5, ey + 28); }
}
function drawMarks(g, cx, ey, ex, my, f) {
  const m = f.marks; g.save(); g.lineCap = 'round';
  if (m === 'Eye scar') { const x = cx + ex + 2; g.strokeStyle = '#8a3a34'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 4, ey - 26); g.lineTo(x + 3, ey + 22); g.stroke(); g.lineWidth = 1.4; for (let i = 0; i < 5; i++) { const y = ey - 20 + i * 10, xx = x - 4 + (i * 10 + 6) * 7 / 48; g.beginPath(); g.moveTo(xx - 4, y); g.lineTo(xx + 4, y + 1); g.stroke(); } }
  else if (m === 'Cheek scar') { const x = cx - 40, y = ey + 26; g.strokeStyle = '#8a3a34'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 8, y + 8); g.moveTo(x + 8, y - 8); g.lineTo(x - 8, y + 8); g.stroke(); }
  else if (m === 'Nose bandage') { g.translate(cx + 1, ey + 12); g.rotate(-0.12); g.fillStyle = '#e9c9a3'; g.fillRect(-20, -5, 40, 10); g.fillStyle = '#f6e7d4'; g.fillRect(-7, -5, 14, 10); g.fillStyle = 'rgba(120,80,50,0.4)'; for (const x of [-15, -11, 11, 15]) for (const y of [-2, 2]) { g.beginPath(); g.arc(x, y, 0.8, 0, TAU); g.fill(); } }
  else if (m === 'Cheek bandage') { g.translate(cx + 40, ey + 26); g.rotate(0.2); g.fillStyle = '#f3efe8'; g.fillRect(-9, -9, 18, 18); g.strokeStyle = '#d8cbb8'; g.lineWidth = 3; g.beginPath(); g.moveTo(-13, -6); g.lineTo(13, 6); g.moveTo(-13, 6); g.lineTo(13, -6); g.stroke(); }
  else if (m === 'Tear lines') { g.strokeStyle = '#2a1a28'; g.lineWidth = 1.6; for (const s of [-1, 1]) for (const d of [-3, 3]) { g.beginPath(); g.moveTo(cx + s * ex + d, ey + 10); g.lineTo(cx + s * ex + d * 1.3, ey + 30); g.stroke(); } }
  else if (m === 'Face stripes') { g.fillStyle = '#b8322a'; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const y = ey + 16 + i * 9; g.beginPath(); g.moveTo(cx + s * 26, y); g.lineTo(cx + s * 52, y - 4); g.lineTo(cx + s * 52, y); g.lineTo(cx + s * 26, y + 3.5); g.closePath(); g.fill(); } }
  else if (m === 'Star mark') drawStar(g, cx + ex + 6, ey + 18, 6, '#3a2a5a');
  else if (m === 'Stitches') { g.strokeStyle = '#4a2a2a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx - 52, ey - 30); g.lineTo(cx + 20, ey + 40); g.stroke(); g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const u = i / 8, x = cx - 52 + 72 * u, y = ey - 30 + 70 * u; g.beginPath(); g.moveTo(x - 4, y + 4); g.lineTo(x + 4, y - 4); g.stroke(); } }
  else if (m === 'Heart') { const x = cx - ex - 6, y = ey + 19, k = 0.13; g.fillStyle = '#d8344f'; g.beginPath(); g.moveTo(x, y + 46 * k); g.bezierCurveTo(x - 70 * k, y + 6 * k, x - 52 * k, y - 50 * k, x - 22 * k, y - 44 * k); g.bezierCurveTo(x - 8 * k, y - 42 * k, x, y - 30 * k, x, y - 22 * k); g.bezierCurveTo(x, y - 30 * k, x + 8 * k, y - 42 * k, x + 22 * k, y - 44 * k); g.bezierCurveTo(x + 52 * k, y - 50 * k, x + 70 * k, y + 6 * k, x, y + 46 * k); g.fill(); }
  else if (m === 'Tear drop') { const x = cx + ex + 1, y = ey + 17; g.fillStyle = '#1f2a5a'; g.beginPath(); g.moveTo(x, y - 6); g.quadraticCurveTo(x + 4.5, y + 1, x, y + 4); g.quadraticCurveTo(x - 4.5, y + 1, x, y - 6); g.fill(); }
  else if (m === 'Lightning') { const x = cx + 28, y = ey - 46; g.fillStyle = '#e0b020'; g.strokeStyle = '#5a3a08'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 14); g.lineTo(x - 2, y + 14); g.lineTo(x - 7, y + 26); g.lineTo(x + 7, y + 9); g.lineTo(x + 1, y + 9); g.lineTo(x + 6, y); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
}
function drawMouth(g, cx, my, f) {
  const line = f.lipLine || '#6a2f25';
  g.lineCap = 'round'; g.strokeStyle = line; g.lineWidth = 2.6;
  const m = f.mouth;
  if (m === 'Smile') { g.beginPath(); g.moveTo(cx - 13, my - 3); g.quadraticCurveTo(cx, my + 8, cx + 13, my - 3); g.stroke(); }
  else if (m === 'Smirk') { g.beginPath(); g.moveTo(cx - 11, my + 1); g.quadraticCurveTo(cx + 2, my + 3, cx + 13, my - 5); g.stroke(); }
  else if (m === 'Frown') { g.beginPath(); g.moveTo(cx - 12, my + 4); g.quadraticCurveTo(cx, my - 4, cx + 12, my + 4); g.stroke(); }
  else if (m === 'Grin') {
    g.fillStyle = '#fbf6ee'; g.strokeStyle = '#3a1810'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(cx - 15, my - 4); g.quadraticCurveTo(cx, my + 12, cx + 15, my - 4); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 0.9; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * 5, my - 3.5); g.lineTo(cx + i * 5, my + 3); g.stroke(); }
  }
  else if (m === 'Lipstick') {
    const lc = f.lips || '#b3122a';
    g.fillStyle = lc; g.beginPath();
    g.moveTo(cx - 15, my); g.quadraticCurveTo(cx - 8, my - 8, cx - 2, my - 5); g.lineTo(cx, my - 3.5); g.lineTo(cx + 2, my - 5); g.quadraticCurveTo(cx + 8, my - 8, cx + 15, my);
    g.quadraticCurveTo(cx, my + 1.5, cx - 15, my); g.fill();
    g.fillStyle = shade(lc, 0.92); g.beginPath(); g.moveTo(cx - 14, my + 0.5); g.quadraticCurveTo(cx, my + 13, cx + 14, my + 0.5); g.quadraticCurveTo(cx, my + 2.5, cx - 14, my + 0.5); g.fill();
    g.strokeStyle = shade(lc, 0.5); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 15, my); g.quadraticCurveTo(cx, my + 2, cx + 15, my); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx + 4, my + 5, 4, 1.4, 0, 0, TAU); g.fill();
  }
  else if (m === 'Shout') {
    g.fillStyle = '#3a0f0a'; g.beginPath(); g.ellipse(cx, my + 3, 10, 9, 0, 0, TAU); g.fill();
    g.fillStyle = '#fbf6ee'; g.fillRect(cx - 7, my - 5, 14, 3.5);
    g.fillStyle = '#c44a4a'; g.beginPath(); g.ellipse(cx, my + 8, 6, 3, 0, 0, TAU); g.fill();
  }
  else if (m === 'Open smile') {
    g.fillStyle = '#3a0f0a'; g.beginPath(); g.moveTo(cx - 14, my - 3); g.quadraticCurveTo(cx, my - 1, cx + 14, my - 3); g.quadraticCurveTo(cx + 10, my + 13, cx, my + 13); g.quadraticCurveTo(cx - 10, my + 13, cx - 14, my - 3); g.fill();
    g.fillStyle = '#fbf6ee'; g.beginPath(); g.moveTo(cx - 12, my - 2.4); g.quadraticCurveTo(cx, my - 0.6, cx + 12, my - 2.4); g.lineTo(cx + 11, my + 1.6); g.quadraticCurveTo(cx, my + 3, cx - 11, my + 1.6); g.fill();
    g.fillStyle = '#d4545a'; g.beginPath(); g.ellipse(cx, my + 9.5, 7, 3.4, 0, 0, TAU); g.fill();
  }
  else if (m === 'Teeth' || m === 'Gritted') {
    const hgt = m === 'Teeth' ? 9 : 7;
    g.fillStyle = '#fbf6ee'; g.strokeStyle = '#3a1810'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(cx - 15, my - hgt / 2); g.lineTo(cx + 15, my - hgt / 2); g.quadraticCurveTo(cx + 17, my, cx + 15, my + hgt / 2); g.lineTo(cx - 15, my + hgt / 2); g.quadraticCurveTo(cx - 17, my, cx - 15, my - hgt / 2); g.fill(); g.stroke();
    g.lineWidth = 0.9; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * 5.5, my - hgt / 2); g.lineTo(cx + i * 5.5, my + hgt / 2); g.stroke(); }
    if (m === 'Gritted') { g.beginPath(); g.moveTo(cx - 15, my); g.lineTo(cx + 15, my); g.stroke(); }
  }
  else if (m === 'Pout') { const lc = '#b45a50'; g.fillStyle = lc; g.beginPath(); g.ellipse(cx, my - 1.5, 6.5, 3, 0, 0, TAU); g.fill(); g.fillStyle = shade(lc, 0.9); g.beginPath(); g.ellipse(cx, my + 2.5, 6, 3.2, 0, 0, TAU); g.fill(); g.strokeStyle = shade(lc, 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 6, my + 0.5); g.lineTo(cx + 6, my + 0.5); g.stroke(); }
  else if (m === 'Tongue') { g.beginPath(); g.moveTo(cx - 13, my - 2); g.quadraticCurveTo(cx, my + 6, cx + 13, my - 2); g.stroke(); g.fillStyle = '#e06070'; g.beginPath(); g.moveTo(cx - 6, my + 2.2); g.quadraticCurveTo(cx - 6, my + 12, cx, my + 12); g.quadraticCurveTo(cx + 6, my + 12, cx + 6, my + 2.2); g.closePath(); g.fill(); g.strokeStyle = '#a03a4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, my + 4); g.lineTo(cx, my + 9); g.stroke(); }
  else if (m === 'Fangs') { g.beginPath(); g.moveTo(cx - 13, my - 3); g.quadraticCurveTo(cx, my + 7, cx + 13, my - 3); g.stroke(); g.fillStyle = '#fbf6ee'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 9, my + 0.6); g.lineTo(cx + s * 5, my + 2.4); g.lineTo(cx + s * 7.5, my + 7.5); g.closePath(); g.fill(); } }
  else if (m === 'Wavy') { g.beginPath(); for (let i = 0; i <= 16; i++) { const x = cx - 13 + i * 26 / 16, y = my + Math.sin(i / 16 * TAU * 1.5) * 2.2; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  else if (m === 'Surprised') { g.fillStyle = '#3a0f0a'; g.beginPath(); g.ellipse(cx, my + 2, 5, 6.5, 0, 0, TAU); g.fill(); }
  else if (m === 'Smug') { g.beginPath(); g.moveTo(cx - 12, my); g.quadraticCurveTo(cx - 2, my + 2, cx + 6, my - 1); g.quadraticCurveTo(cx + 11, my - 3, cx + 14, my - 7); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx + 13, my - 9); g.lineTo(cx + 15, my - 5); g.stroke(); }
  else if (m === 'Cat') { g.beginPath(); g.moveTo(cx - 11, my - 2); g.quadraticCurveTo(cx - 5.5, my + 5, cx, my - 1); g.quadraticCurveTo(cx + 5.5, my + 5, cx + 11, my - 2); g.stroke(); }
  else if (m === 'Lip bite') { g.beginPath(); g.moveTo(cx - 12, my); g.quadraticCurveTo(cx, my + 1.6, cx + 12, my); g.stroke(); g.fillStyle = '#fbf6ee'; g.fillRect(cx - 5, my + 0.6, 10, 3); g.strokeStyle = '#3a1810'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(cx, my + 0.6); g.lineTo(cx, my + 3.6); g.stroke(); }
  else if (m === 'Small') { g.beginPath(); g.moveTo(cx - 5, my); g.quadraticCurveTo(cx, my + 1.4, cx + 5, my); g.stroke(); }
  else { g.beginPath(); g.moveTo(cx - 11, my); g.quadraticCurveTo(cx, my + 1.6, cx + 11, my); g.stroke(); }
  if (m !== 'Lipstick' && m !== 'Shout' && m !== 'Pout' && m !== 'Open smile' && m !== 'Tongue') { g.strokeStyle = 'rgba(70,30,15,0.28)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 5, my + 9); g.quadraticCurveTo(cx, my + 11, cx + 5, my + 9); g.stroke(); }
}
function makeFaceTexture(f, hi) {
  const k = hi ? 2 : 1;
  const t = Tex.make(512 * k, 256 * k, (g) => { g.setTransform(k, 0, 0, k, 0, 0); drawFace(g, f, 512, 256); }, { repeat: false });
  t.anisotropy = 8; t.faceScale = k;
  return t;
}

/* ---------------- hair ---------------- */
function hairCap(r, limit, bulge, segU = 48, segV = 14) {
  const pos = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const phi = Math.PI + (i / segU) * TAU;
    const a = Math.abs(angDiff(0, phi));
    const lim = limit(a, phi);
    for (let j = 0; j <= segV; j++) {
      const th = (j / segV) * lim;
      const rr = r * (1 + (bulge ? bulge(a, th, phi) : 0));
      pos.push(rr * Math.sin(th) * Math.sin(phi), rr * Math.cos(th), rr * Math.sin(th) * Math.cos(phi));
    }
  }
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) {
    const a = i * (segV + 1) + j, b = (i + 1) * (segV + 1) + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const hl = (f, s, b) => a => Math.PI * (a < Math.PI / 2 ? lerp(f, s, smooth(a / (Math.PI / 2))) : lerp(s, b, smooth((a - Math.PI / 2) / (Math.PI / 2))));
function onSphere(r, th, phi) { return V3(r * Math.sin(th) * Math.sin(phi), r * Math.cos(th), r * Math.sin(th) * Math.cos(phi)); }
const HAIR_EXTRA = {};
const HAIR_ALIAS = { 'Spiky back': 'SpikyBack', 'Long loose': 'LongLoose' };
function buildHair(group, style, color, r) {
  style = HAIR_ALIAS[style] || style;
  while (group.children.length) group.remove(group.children[0]);
  if (style === 'Bald') return;
  const m = MAT.std(color, style === 'Slick' ? 0.38 : 0.62, 0.05, { side: THREE.DoubleSide });
  const add = (geo, x = 0, y = 0, z = 0) => mesh(geo, m, group, x, y, z);
  if (style === 'Buzz') add(hairCap(r * 1.025, hl(0.30, 0.5, 0.62)));
  else if (style === 'Pompadour') {
    add(hairCap(r * 1.06, hl(0.27, 0.5, 0.64), (a, th) => 0.05 * Math.cos(th)));
    const q = add(capsule(r * 0.34, r * 0.75, 14), 0, r * 0.86, r * 0.52); q.rotation.set(-0.5, 0, Math.PI / 2); q.scale.set(1, 1, 1.25);
    const q2 = add(capsule(r * 0.3, r * 0.7, 12), 0, r * 0.98, r * 0.08); q2.rotation.set(-0.2, 0, Math.PI / 2);
  }
  else if (style === 'Bob') {
    add(hairCap(r * 1.1, a => Math.PI * (a < 0.6 ? 0.37 : a < 1.1 ? lerp(0.37, 0.78, smooth((a - 0.6) / 0.5)) : lerp(0.78, 0.72, (a - 1.1) / 2.04)), (a, th) => (th > Math.PI / 2 ? 1 / Math.sin(th) - 1 : 0) + 0.04 * (th / Math.PI)));
  }
  else if (style === 'Spiky') {
    add(hairCap(r * 1.04, hl(0.30, 0.5, 0.6)));
    const spots = [[0.12, 0], [0.26, 0.55], [0.26, -0.55], [0.3, 1.5], [0.3, -1.5], [0.36, 2.4], [0.36, -2.4], [0.22, 3.14], [0.42, 3.14], [0.44, 1.95], [0.44, -1.95], [0.2, 1.0], [0.2, -1.0]];
    for (const [tf, phi] of spots) {
      const th = tf * Math.PI, p = onSphere(r * 1.0, th, phi);
      const cone = add(new THREE.ConeGeometry(r * 0.2, r * 0.75, 6), p.x, p.y, p.z);
      const n = p.clone().normalize().add(V3(0, 0.35, -0.25)).normalize();
      cone.quaternion.setFromUnitVectors(V3(0, 1, 0), n);
      cone.position.add(n.clone().multiplyScalar(r * 0.3));
    }
  }
  else if (style === 'Long') {
    add(hairCap(r * 1.09, a => Math.PI * (a < 0.4 ? 0.34 : a < 1.0 ? lerp(0.34, 0.74, smooth((a - 0.4) / 0.6)) : 0.74), (a, th) => 0.02));
    const back = add(new THREE.CylinderGeometry(r * 1.0, r * 1.18, r * 2.6, 22, 1, true, Math.PI * 0.5 + 0.25, Math.PI - 0.5), 0, -r * 1.05, -r * 0.08);
  }
  else if (style === 'Mohawk') {
    add(hairCap(r * 1.008, hl(0.32, 0.52, 0.62)));
    for (let i = 0; i < 9; i++) {
      const th = lerp(0.2, 0.62, i / 8) * Math.PI;
      const p = onSphere(r * 1.0, th, 0);
      const fin = add(new THREE.BoxGeometry(r * 0.16, r * 0.55, r * 0.3), p.x, p.y, p.z);
      const n = p.clone().normalize();
      fin.quaternion.setFromUnitVectors(V3(0, 1, 0), n);
      fin.position.add(n.multiplyScalar(r * 0.22));
    }
  }
  else if (style === 'Curly') {
    const lim = hl(0.30, 0.55, 0.66);
    add(hairCap(r * 1.1, lim));
    const rr = mulberry32(7);
    for (let i = 0; i < 46; i++) {
      const phi = rr() * TAU, a = Math.abs(angDiff(0, phi)), th = rr() * lim(a) * 0.95;
      const p = onSphere(r * 1.13, th, phi);
      add(new THREE.SphereGeometry(r * rand(0.18, 0.26), 8, 6), p.x, p.y, p.z);
    }
  }
  else if (style === 'Bun') {
    add(hairCap(r * 1.05, hl(0.31, 0.52, 0.66)));
    add(new THREE.SphereGeometry(r * 0.42, 14, 10), 0, r * 0.72, -r * 0.82);
  }
  else if (style === 'Slick') {
    add(hairCap(r * 1.04, hl(0.25, 0.5, 0.7), (a, th) => a > 2 ? 0.05 * Math.sin(th) : 0.0));
  }
  else if (style === 'Jodio') {
    // short silver cut: swept fringe over the forehead, layered spikes at the back
    add(hairCap(r * 1.05, hl(0.29, 0.5, 0.66), (a, th) => 0.05 * Math.sin(th) * (a > 2 ? 1 : 0.4)));
    for (let i = 0; i < 6; i++) {
      const phi = -0.62 + i * 0.25, p = onSphere(r * 1.02, Math.PI * 0.27, phi);
      const dir = V3(0.35 + phi * 0.2, -1, 0.42).normalize();
      const c = add(new THREE.ConeGeometry(r * 0.15, r * (0.55 + (i % 2) * 0.18), 4), p.x, p.y, p.z);
      c.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); c.position.addScaledVector(dir, r * 0.22);
    }
    for (let i = 0; i < 9; i++) {
      const phi = Math.PI + (i - 4) * 0.3, th = Math.PI * (0.34 + (i % 2) * 0.14), p = onSphere(r, th, phi);
      const n = p.clone().normalize().add(V3(0, -0.35, 0)).normalize();
      const c = add(new THREE.ConeGeometry(r * 0.15, r * 0.62, 5), p.x, p.y, p.z);
      c.quaternion.setFromUnitVectors(V3(0, 1, 0), n); c.position.addScaledVector(n, r * 0.24);
    }
    for (const [th, phi] of [[0.12, 0.4], [0.14, -0.9], [0.16, 2.2]]) { const p = onSphere(r, Math.PI * th, phi); const n = p.clone().normalize().add(V3(0, 0.4, -0.5)).normalize(); const c = add(new THREE.ConeGeometry(r * 0.16, r * 0.5, 5), p.x, p.y, p.z); c.quaternion.setFromUnitVectors(V3(0, 1, 0), n); c.position.addScaledVector(n, r * 0.2); }
  }
  else if (style === 'Braids') {
    // black hair with two long locs falling in front of the shoulders and a braid down the back
    add(hairCap(r * 1.05, hl(0.3, 0.52, 0.72), (a, th) => 0.03 * Math.sin(th)));
    const bm = MAT.std(color, 0.55);
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const b = mesh(new THREE.SphereGeometry(r * (0.115 - i * 0.003), 8, 6), bm, group, s * r * (0.86 - i * 0.012), -r * 0.05 - i * r * 0.19, r * (0.32 + i * 0.03)); b.scale.set(1, 1.25, 1); }
    for (let i = 0; i < 8; i++) { const b = mesh(new THREE.SphereGeometry(r * (0.17 - i * 0.008), 8, 6), bm, group, Math.sin(i * 1.6) * r * 0.03, r * 0.05 - i * r * 0.21, -r * 1.0 - i * r * 0.015); b.scale.set(1, 1.2, 1); }
  }
  else if (style === 'SpikyBack') {
    // slicked back, fanning into spikes behind the head
    add(hairCap(r * 1.04, hl(0.23, 0.5, 0.72), (a, th) => a > 2 ? 0.06 * Math.sin(th) : 0));
    for (let i = 0; i < 13; i++) {
      const phi = Math.PI + (i - 6) * 0.2, th = Math.PI * (0.3 + (i % 3) * 0.09), p = onSphere(r * 0.97, th, phi);
      const n = p.clone().normalize(); n.y = n.y * 0.6 + 0.2; n.normalize();
      const len = r * (0.75 + (i % 2) * 0.4);
      const c = add(new THREE.ConeGeometry(r * 0.13, len, 5), p.x, p.y, p.z);
      c.quaternion.setFromUnitVectors(V3(0, 1, 0), n); c.position.addScaledVector(n, len * 0.42);
    }
  }
  else if (style === 'LongLoose') {
    // long hair to the shoulders, a few loose strands
    add(hairCap(r * 1.07, a => Math.PI * (a < 0.45 ? 0.33 : a < 1.0 ? lerp(0.33, 0.7, smooth((a - 0.45) / 0.55)) : 0.72), (a, th) => (th > Math.PI / 2 ? 1 / Math.sin(th) - 1 : 0) * 0.85));
    add(new THREE.CylinderGeometry(r * 1.02, r * 1.22, r * 2.4, 24, 1, true, Math.PI * 0.5 + 0.2, Math.PI - 0.4), 0, -r * 1.0, -r * 0.05);
    for (let i = 0; i < 6; i++) { const a = Math.PI * 0.5 + 0.35 + i * 0.42; const s = add(new THREE.ConeGeometry(r * 0.14, r * 0.7, 4), Math.sin(a) * r * 1.12, -r * 2.25, Math.cos(a) * r * 1.12); s.rotation.x = Math.PI; }
  }
  else if (style === 'Afro') {
    const lim = hl(0.33, 0.58, 0.7);
    const bul = (a, th) => { const front = a < 1.1 ? 1 - a / 1.1 : 0; return 0.42 * (1 - 0.65 * front * smooth(clamp(th / (lim(a) || 1), 0, 1))); };
    add(hairCap(r * 1.04, lim, bul));
    const rr = mulberry32(11);
    for (let i = 0; i < 70; i++) { const phi = rr() * TAU, a = Math.abs(angDiff(0, phi)), th = rr() * lim(a) * 0.94; const p = onSphere(r * 1.03 * (1 + bul(a, th)), th, phi); add(new THREE.SphereGeometry(r * (0.15 + rr() * 0.09), 7, 5), p.x, p.y, p.z); }
  }
  else if (style === 'Ponytail' || style === 'Twin tails') {
    const twin = style === 'Twin tails';
    add(hairCap(r * 1.04, hl(0.27, 0.5, 0.64), (a, th) => a > 2 ? 0.04 * Math.sin(th) : 0));
    const bm = MAT.std('#1b1b20', 0.6);
    const tails = twin ? [[-1, V3(-r * 0.86, r * 0.42, -r * 0.42)], [1, V3(r * 0.86, r * 0.42, -r * 0.42)]] : [[0, V3(0, r * 0.45, -r * 0.98)]];
    for (const [s, at] of tails) {
      const band = mesh(new THREE.TorusGeometry(r * 0.12, r * 0.045, 6, 14), bm, group, at.x, at.y, at.z); band.rotation.set(s ? 0 : 0.5, s ? Math.PI / 2 : 0, 0);
      for (let i = 0; i < 9; i++) { const u = i / 8; const q = add(new THREE.SphereGeometry(r * (0.2 - u * 0.09), 9, 7), at.x + s * r * Math.sin(u * 1.4) * 0.3, at.y - r * u * (twin ? 1.7 : 1.5) - r * 0.05, at.z - r * (s ? 0.05 : 0.1 + Math.sin(u * 1.6) * 0.3)); q.scale.set(1, 1.5, 1); }
    }
  }
  else if (style === 'Side part') {
    add(hairCap(r * 1.06, hl(0.28, 0.5, 0.64), (a, th, phi) => 0.06 * Math.sin(th) * (Math.sin(phi) > 0 ? 1.5 : 0.5)));
    const sw = add(capsule(r * 0.2, r * 0.85, 10), r * 0.2, r * 0.84, r * 0.5); sw.rotation.set(-0.45, 0, Math.PI / 2 - 0.3); sw.scale.set(1, 1, 0.75);
  }
  else if (style === 'Undercut') {
    mesh(hairCap(r * 1.012, hl(0.31, 0.52, 0.64)), MAT.std(shade(color, 0.72), 0.85, 0, { side: THREE.DoubleSide }), group);
    add(hairCap(r * 1.07, a => Math.PI * (a < 1.2 ? 0.27 : 0.21), (a, th) => 0.14 * Math.cos(th) + 0.04));
  }
  else if (style === 'Fringe') {
    add(hairCap(r * 1.08, a => Math.PI * (a < 0.7 ? 0.42 : a < 1.2 ? lerp(0.42, 0.62, smooth((a - 0.7) / 0.5)) : 0.66), () => 0.03));
  }
  else if (style === 'Top knot') {
    add(hairCap(r * 1.04, hl(0.28, 0.5, 0.66)));
    add(new THREE.SphereGeometry(r * 0.36, 14, 10), 0, r * 1.2, -r * 0.14);
    const band = mesh(new THREE.TorusGeometry(r * 0.2, r * 0.05, 6, 16), MAT.std('#1b1b20', 0.6), group, 0, r * 0.98, -r * 0.1); band.rotation.x = Math.PI / 2;
  }
  else if (style === 'Dreads') {
    add(hairCap(r * 1.05, hl(0.3, 0.52, 0.68)));
    const rr = mulberry32(5);
    for (let i = 0; i < 18; i++) { const phi = Math.PI + (i - 8.5) * 0.27, a = Math.abs(angDiff(0, phi)); if (a < 1.05) continue; const p = onSphere(r * 1.02, Math.PI * (0.46 + rr() * 0.08), phi), len = r * (1.1 + rr() * 0.6); add(capsule(r * 0.075, len, 6), p.x * 1.06, p.y - len * 0.45, p.z * 1.06); }
  }
  else if (style === 'Wavy') {
    add(hairCap(r * 1.08, a => Math.PI * (a < 0.45 ? 0.33 : a < 1.0 ? lerp(0.33, 0.68, smooth((a - 0.45) / 0.55)) : 0.7), (a, th) => 0.05 + 0.03 * Math.sin(th * 9 + a * 3)));
    for (let i = 0; i < 10; i++) { const phi = Math.PI + (i - 4.5) * 0.34; const p = onSphere(r * 1.06, Math.PI * 0.62, phi); const q = add(new THREE.SphereGeometry(r * 0.25, 8, 6), p.x, p.y - r * 0.38, p.z); q.scale.set(0.8, 1.7, 0.8); }
  }
  else if (HAIR_EXTRA[style]) HAIR_EXTRA[style](add, r, m, group, color); // crew-specific styles live in crew.js
  group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = false; } });
}

/* ---------------- humanoid ---------------- */
const TORSO_PROF = [[0, 0], [0.8, 0], [0.86, 0.05], [0.8, 0.24], [0.86, 0.44], [0.97, 0.63], [1.0, 0.78], [0.94, 0.9], [0.72, 0.97], [0.36, 1.0], [0, 1.0]];
const TOP_PROF = [[1.06, -0.07], [1.01, 0.04], [0.94, 0.14], [0.87, 0.26], [0.9, 0.44], [1.0, 0.63], [1.03, 0.78], [0.97, 0.9], [0.75, 0.975], [0.39, 1.01], [0, 1.01]];
/* body types: masculine (broad chest, straight waist) and feminine (narrow waist, wider hips) */
const PROFS = {
  n: { body: TORSO_PROF, top: TOP_PROF },
  m: {
    body: [[0, 0], [0.82, 0], [0.87, 0.05], [0.84, 0.24], [0.92, 0.44], [1.02, 0.62], [1.07, 0.78], [1.0, 0.9], [0.76, 0.97], [0.37, 1.0], [0, 1.0]],
    top: [[1.08, -0.07], [1.03, 0.04], [0.97, 0.14], [0.9, 0.26], [0.95, 0.44], [1.05, 0.62], [1.1, 0.78], [1.03, 0.9], [0.79, 0.975], [0.4, 1.01], [0, 1.01]]
  },
  f: {
    body: [[0, 0], [0.86, 0], [0.9, 0.06], [0.75, 0.3], [0.78, 0.46], [0.87, 0.62], [0.9, 0.76], [0.85, 0.9], [0.66, 0.97], [0.33, 1.0], [0, 1.0]],
    top: [[1.1, -0.07], [1.05, 0.04], [0.96, 0.14], [0.81, 0.3], [0.82, 0.46], [0.9, 0.62], [0.93, 0.76], [0.88, 0.9], [0.69, 0.975], [0.36, 1.01], [0, 1.01]]
  }
};
/* merge several transformed geometries into one (fewer draw calls) */
function mergeParts(parts) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  const v = V3(), nm = new THREE.Matrix3();
  for (const { geo, m } of parts) {
    const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(geo.index.getX(i) + off);
    else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count; geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); return g;
}
/* a relaxed hand: palm + four slightly curled fingers + thumb, merged into one mesh */
function handGeo(k, s) {
  const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1));
  const parts = [{ geo: roundedBox(0.03 * k, 0.078 * k, 0.07 * k, 0.012 * k), m: M(0, -0.04 * k, 0.004) }];
  for (let i = 0; i < 4; i++) {
    const len = (i === 0 || i === 3 ? 0.034 : 0.041) * k, z = (0.026 - i * 0.017) * k;
    parts.push({ geo: capsule(0.0092 * k, len, 8), m: M(-s * 0.004 * k, -0.082 * k - len * 0.42, z, 0, 0, -s * 0.32) });
  }
  parts.push({ geo: capsule(0.0105 * k, 0.034 * k, 8), m: M(-s * 0.011 * k, -0.035 * k, 0.04 * k, 0.75, 0, -s * 0.25) });
  return mergeParts(parts);
}
/* a closed fist, merged into one mesh. The wrist is at the origin, the knuckles point to -z,
   the back of the hand faces +y and the thumb sits on the -s*x side (s = 1: right hand).
   Each finger is three jointed segments curled under into the palm, with a knuckle bump on top;
   the thumb folds across the middle segments of the index and middle fingers.
   opt.grip loosens the curl a touch so a handle can run through it along x. */
function fistGeo(k = 1, s = 1, opt = {}) {
  const parts = [], q0 = new THREE.Quaternion();
  const P = (x, y, z) => V3(x * k, y * k, z * k);
  const blob = (x, y, z, sx, sy, sz) => parts.push({ geo: new THREE.SphereGeometry(1, 14, 10), m: new THREE.Matrix4().compose(P(x, y, z), q0, V3(sx * k, sy * k, sz * k)) });
  const seg = (a, b, r) => { const d = b.clone().sub(a), L = d.length(); parts.push({ geo: capsule(r * k, L, 10), m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1)) }); };
  // back of the hand: a slab that widens from the wrist to the knuckles, domed a little on top
  const back = roundedBox(0.074 * k, 0.028 * k, 0.088 * k, 0.012 * k, 3), bp = back.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const u = clamp(0.5 - bp.getZ(i) / (0.088 * k), 0, 1), x = bp.getX(i) * lerp(0.8, 1, u), y = bp.getY(i) * lerp(1, 0.78, u * u);
    bp.setX(i, x); bp.setY(i, y > 0 ? y + 0.0035 * k * Math.max(0, 1 - Math.pow(x / (0.037 * k), 2)) : y);
  }
  parts.push({ geo: back, m: new THREE.Matrix4().makeTranslation(0, 0, -0.044 * k) });
  blob(0, -0.002, 0.004, 0.028, 0.017, 0.022);                    // wrist
  blob(0, -0.016, -0.042, 0.03, 0.011, 0.036);                    // palm underneath
  seg(P(s * 0.023, -0.011, -0.016), P(s * 0.026, -0.015, -0.062), 0.012);  // heel of the hand, pinky side
  seg(P(-s * 0.018, -0.012, -0.012), P(-s * 0.031, -0.024, -0.046), 0.016); // thumb muscle
  const X = [-0.0275, -0.0092, 0.0092, 0.0265], R = [0.0089, 0.0093, 0.0088, 0.0079];
  const LP = [0.04, 0.044, 0.041, 0.033], LM = [0.025, 0.028, 0.026, 0.02], LD = [0.019, 0.02, 0.019, 0.017];
  const ZK = [-0.085, -0.087, -0.085, -0.079], YK = [0.002, 0.003, 0.001, -0.002];
  const g = opt.grip ? 1 : 0, DG = Math.PI / 180;
  const dir = a => V3(0, -Math.sin(a), -Math.cos(a));
  for (let i = 0; i < 4; i++) {
    const a1 = (82 - g * 6 + (i === 3 ? 6 : 0)) * DG, a2 = a1 + (100 - g * 6) * DG, a3 = a2 + (85 - g * 10) * DG;
    const k0 = P(s * X[i], YK[i], ZK[i]);
    const j1 = k0.clone().addScaledVector(dir(a1), LP[i] * k), j2 = j1.clone().addScaledVector(dir(a2), LM[i] * k), j3 = j2.clone().addScaledVector(dir(a3), LD[i] * k);
    seg(k0, j1, R[i]); seg(j1, j2, R[i] * 0.94); seg(j2, j3, R[i] * 0.86);
    blob(s * X[i], YK[i] + 0.0075, ZK[i] + 0.006, R[i] * 1.12, R[i] * 0.95, R[i] * 1.12);   // knuckle
    seg(P(s * X[i] * 0.45, 0.0125, -0.012), P(s * X[i], 0.0125 + YK[i] * 0.5, ZK[i] + 0.014), 0.0032); // tendon
  }
  const t0 = P(-s * 0.024, -0.008, -0.014), t1 = P(-s * 0.04, -0.027, -0.05), t2 = P(-s * 0.027, -0.05, -0.074), t3 = P(-s * 0.004, -0.054, -0.086);
  seg(t0, t1, 0.0125); seg(t1, t2, 0.0108); seg(t2, t3, 0.0097);
  return mergeParts(parts);
}
/* turn obj so its local directions la and lb land on va and vb (lb/vb only fix the roll about la/va) */
function alignPair(obj, la, lb, va, vb) {
  const fr = (a, b) => { const x = a.clone().normalize(), y = b.clone().addScaledVector(x, -b.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)); };
  obj.quaternion.setFromRotationMatrix(fr(va, vb).multiply(fr(la, lb).transpose()));
}
/* turn a fist so its knuckles (-z) point along `knuckles` and the back of the hand (+y) faces `back` */
function aimFist(obj, knuckles, back) {
  const z = knuckles.clone().normalize().negate(), y = back.clone().addScaledVector(z, -back.dot(z)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
function profR(prof, py) {
  for (let i = 1; i < prof.length; i++) { const a = prof[i - 1], b = prof[i]; if (b[1] > a[1] && py <= b[1]) return lerp(a[0], b[0], clamp((py - a[1]) / (b[1] - a[1]), 0, 1)); }
  return prof[prof.length - 2][0];
}
/* extra profile rows through the chest so a sculpted bust stays smooth */
function densifyProf(pts, y0 = 0.4, y1 = 0.95, step = 0.022) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]; out.push(p);
    const q = pts[i + 1]; if (!q || !(q[1] > p[1]) || q[1] <= y0 || p[1] >= y1) continue;
    const n = Math.max(1, Math.round((q[1] - p[1]) / step));
    for (let k = 1; k < n; k++) out.push([lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]);
  }
  return out;
}
/* push the front of a torso-shaped lathe out into one soft bust mound (female bodies),
   then rebuild normals and weld the seam (the seam sits at the back) */
function sculptBust(geo, hum, scaleZ, rows, segs) {
  if (!hum.bustAmt) return;
  const pos = geo.attributes.position, L = hum.dim.L;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); if (z <= 0) continue;
    const r = Math.hypot(x, z) || 1, front = Math.pow(z / r, 1.5);
    const dz = hum.bustDZ(pos.getY(i) / L, x) * front;
    if (dz > 1e-5) pos.setZ(i, z + dz / scaleZ);
  }
  geo.computeVertexNormals();
  if (rows && segs) {
    const n = geo.attributes.normal, last = segs * rows, v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let j = 0; j < rows; j++) { v.fromBufferAttribute(n, j); w.fromBufferAttribute(n, last + j); v.add(w).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(last + j, v.x, v.y, v.z); }
  }
}
class Humanoid {
  constructor(cfg) {
    this.cfg = cfg;
    const H = cfg.height || 1, B = cfg.bulk || 1, A = cfg.arm || 1, LG = cfg.leg || 1;
    const bare = !!cfg.outfit;
    const root = this.root = new THREE.Group();
    const j = this.j = {};
    this.skinMat = cfg.skinMat || MAT.std(cfg.skin, 0.55, 0, { envMapIntensity: 0.75 });
    this.shirtMat = cfg.shirtMat || (bare ? this.skinMat : MAT.std(cfg.shirt || '#333', 0.85));
    this.pantsMat = cfg.pantsMat || (bare ? this.skinMat : MAT.std(cfg.pants || '#223', 0.9));
    this.shoeMat = cfg.shoeMat || (bare ? this.skinMat : MAT.std(cfg.shoes || '#111', 0.55));
    const thigh = 0.43 * H, shin = 0.41 * H, footH = 0.075;
    this.legLen = thigh + shin + footH;
    const torsoLen = 0.47 * H;
    this.torsoLen = torsoLen;
    const body = PROFS[cfg.body] ? cfg.body : 'n', fem = body === 'f', mas = body === 'm';
    this.body = body; this.female = fem;
    this.prof = PROFS[body].body; this.topProf = PROFS[body].top;
    const pw = fem ? 0.37 : 0.34, pd = fem ? 0.235 : 0.22;
    j.hips = grp(root, 0, this.legLen, 0);
    mesh(roundedBox(pw * B, 0.2, pd * B, 0.08), bare ? MAT.std(cfg.under || '#26262b', 0.9) : (cfg.skirt ? this.shirtMat : this.pantsMat), j.hips, 0, 0.02, 0);
    j.spine = grp(j.hips, 0, 0.06, 0);
    const tw = 0.205 * B * (cfg.chestW || 1);
    const tProf = fem ? densifyProf(this.prof) : this.prof;
    const lathe = new THREE.LatheGeometry(tProf.map(([pr, py]) => new THREE.Vector2(pr * tw, py * (torsoLen + 0.05))), 32, Math.PI);
    this.torso = mesh(lathe, this.shirtMat, j.spine, 0, -0.02, 0);
    this.torsoZ = 0.6 * (cfg.chestD || 1) / (cfg.chestW || 1);
    this.torso.scale.z = this.torsoZ;
    j.chest = grp(j.spine, 0, torsoLen, 0);
    j.neck = grp(j.chest, 0, -0.01, 0);
    const nk = fem ? 0.88 : mas ? 1.08 : 1;
    mesh(new THREE.CylinderGeometry(0.056 * Math.sqrt(B) * nk, 0.07 * Math.sqrt(B) * nk, 0.11, 14), this.skinMat, j.neck, 0, 0.03, 0);
    j.head = grp(j.neck, 0, 0.065, 0);
    const hr = this.headR = 0.123 * (cfg.headScale || (fem ? 0.97 : 1));
    this.face = Object.assign({ skin: cfg.skin, eyes: 'Classic', eyeColor: '#3a2618', mouth: 'Neutral', hairColor: '#2a1a10', facial: 'None' }, cfg.face || {});
    this.faceTex = makeFaceTexture(this.face, cfg.hiFace);
    this.headMat = new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: 0.58 });
    if (cfg.headMat) this.headMat = cfg.headMat(this.faceTex);
    this.headMesh = mesh(new THREE.SphereGeometry(hr, 36, 24), this.headMat, j.head, 0, hr * 1.02, 0);
    this.headMesh.scale.set(0.92, 1.12, 0.98);
    this.headMesh.userData.part = 'head';
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(hr * 0.24, 10, 8), this.skinMat, j.head, s * hr * 0.9, hr * 1.0, -hr * 0.05); e.scale.set(0.5, 1, 0.8); }
    this.hairGroup = grp(j.head, 0, hr * 1.02, 0);
    this.hairGroup.scale.copy(this.headMesh.scale);
    buildHair(this.hairGroup, cfg.hair || 'Buzz', cfg.hairColor || '#2a1a10', hr);
    this.accGroup = grp(j.head, 0, hr * 1.02, 0); this.accGroup.scale.copy(this.headMesh.scale);
    const ak = fem ? 0.86 : mas ? 1.06 : 1;
    const ua = 0.28 * H, fa = 0.26 * H, ur = 0.05 * A * ak, fr = 0.043 * A * ak;
    this.armLen = [ua, fa];
    for (const s of [1, -1]) {
      const k = s === 1 ? 'L' : 'R';
      const sh = j['sh' + k] = grp(j.chest, s * (tw * (fem ? 0.93 : mas ? 1.04 : 1) + 0.03 * A), -0.07, 0);
      const upperMat = bare || cfg.sleeves === 'none' ? this.skinMat : this.shirtMat;
      const foreMat = !bare && cfg.sleeves === 'long' ? this.shirtMat : this.skinMat;
      mesh(new THREE.SphereGeometry(ur * 1.25, 12, 10), upperMat, sh, 0, 0, 0);
      this['upper' + k] = mesh(capsule(ur, ua - ur), upperMat, sh, 0, -ua / 2, 0);
      if (cfg.muscle) { this['bicep' + k] = mesh(new THREE.SphereGeometry(ur * 1.12, 12, 10), upperMat, sh, 0, -ua * 0.45, ur * 0.38); }
      const el = j['el' + k] = grp(sh, 0, -ua, 0); el.rotation.order = 'YXZ';
      this['fore' + k] = mesh(capsule(fr, fa - fr), foreMat, el, 0, -fa / 2, 0);
      const hand = j['hand' + k] = grp(el, 0, -fa, 0);
      mesh(handGeo(Math.sqrt(A) * (fem ? 0.9 : 1.05), s), cfg.gloveMat || this.skinMat, hand);
    }
    const tr = 0.074 * LG * Math.sqrt(B) * (fem ? 1.03 : 1), sr = 0.058 * LG * (fem ? 0.92 : 1);
    for (const s of [1, -1]) {
      const k = s === 1 ? 'L' : 'R';
      const hip = j['hip' + k] = grp(j.hips, s * (fem ? 0.105 : 0.095) * B, -0.02, 0);
      mesh(capsule(tr, thigh - tr), bare || cfg.skirt ? this.skinMat : this.pantsMat, hip, 0, -thigh / 2, 0);
      const kn = j['knee' + k] = grp(hip, 0, -thigh, 0);
      mesh(capsule(sr, shin - sr), bare || cfg.shorts || cfg.skirt ? this.skinMat : this.pantsMat, kn, 0, -shin / 2, 0);
      if (cfg.socks && !bare) mesh(new THREE.CylinderGeometry(sr * 1.1, sr * 1.05, shin * 0.35, 12), MAT.std(cfg.socks, 0.9), kn, 0, -shin * 0.8, 0);
      const ft = j['foot' + k] = grp(kn, 0, -shin, 0);
      if (bare) mesh(roundedBox(0.085, 0.07, 0.22, 0.03), this.skinMat, ft, 0, -0.035, 0.045);
      else mesh(roundedBox(0.1, 0.085, 0.25, 0.035), this.shoeMat, ft, 0, -0.035, 0.05);
    }
    if (cfg.skirt && !bare) {
      const sk = mesh(new THREE.CylinderGeometry(0.19 * B, 0.27 * B, 0.45, 20, 1, true), this.shirtMat, j.hips, 0, -0.18, 0);
      sk.material = this.shirtMat.clone(); sk.material.side = THREE.DoubleSide; this.skirt = sk;
    }
    this.dim = { H, B, A, LG, thigh, shin, ua, fa, ur, fr, tr, sr, tw, torsoLen, L: torsoLen + 0.05, sq: Math.sqrt(B) * nk, pw: pw * B, pd: pd * B };
    // bust: sculpted into the torso itself as one soft mound; garment shells and chest trinkets follow the same curve
    this.bustAmt = fem ? 0.036 * B * (cfg.bust || 1) : 0;
    if (fem) sculptBust(lathe, this, this.torsoZ, tProf.length, 32);
    this.clothMats = [];
    if (cfg.outfit) for (const g of cfg.outfit) { const f = Garments[g.type]; if (f) f.call(Garments, this, g); }
    root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    this.rest = {};
    for (const k in j) this.rest[k] = j[k].position.clone();
  }
  /* z of the torso surface (spine space) at normalized torso height py, plus an outward offset */
  frontZ(py, extra = 0) { return (profR(this.prof, py) * this.dim.tw + extra) * this.torsoZ + this.bustDZ(py, 0); }
  /* z of the body surface at height py and sideways offset x (spine space) */
  surfZ(py, x = 0, extra = 0) { const R = profR(this.prof, py) * (this.dim ? this.dim.tw : 0.205) + extra; return this.torsoZ * Math.sqrt(Math.max(0, R * R - x * x)) + this.bustDZ(py, x); }
  /* how far the bust pushes the chest forward at torso height py, sideways offset x:
     a fuller lower curve with a soft crease underneath, a long gentle slope up to the collarbone,
     one continuous mound across the chest with only a faint hint of a centre line */
  bustDZ(py, x = 0) {
    const a = this.bustAmt; if (!a) return 0;
    const u = py - 0.645, B = this.dim ? this.dim.B : 1;
    const gy = u < 0 ? Math.exp(-Math.pow(-u / 0.072, 2.4)) : Math.exp(-Math.pow(u / 0.13, 2));
    const ax = Math.abs(x), gx = Math.exp(-Math.pow(ax / (0.118 * B), 2.4)) * (1 - 0.09 * Math.exp(-Math.pow(x / 0.026, 2)));
    return a * gy * gx;
  }
  spineY(py) { return py * (this.dim ? this.dim.L : this.torsoLen + 0.05) - 0.02; }
  allMats() { if (this._mats) return this._mats; const s = new Set(); this.root.traverse(o => { if (o.isMesh && o.material && o.material.emissive) s.add(o.material); }); return (this._mats = [...s]); }
  glow(r, g, b) { for (const m of this.allMats()) m.emissive.setRGB(r, g, b); }
  setFace(patch) { Object.assign(this.face, patch); const g = this.faceTex.canvas.getContext('2d'); g.setTransform(this.faceTex.faceScale || 1, 0, 0, this.faceTex.faceScale || 1, 0, 0); drawFace(g, this.face, 512, 256); this.faceTex.needsUpdate = true; }
  setSkin(hex) { this.skinMat.color.set(hex); this.setFace({ skin: hex }); }
  setHair(style, color) { this.cfg.hair = style; this.cfg.hairColor = color; buildHair(this.hairGroup, style, color, this.headR); this._mats = null; }
  resetPose() { for (const k in this.j) { this.j[k].rotation.set(0, 0, 0); this.j[k].position.copy(this.rest[k]); } }
  set(p) { for (const k in p) { const r = p[k], jj = this.j[k]; if (!jj) continue; jj.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0); } }
  /* blend between two poses (k = 0 → A, 1 → B) */
  blend(A, B, k) {
    const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
    for (const key of keys) { const a = A[key] || [0, 0, 0], b = B[key] || [0, 0, 0], jj = this.j[key]; if (!jj) continue; jj.rotation.set(lerp(a[0] || 0, b[0] || 0, k), lerp(a[1] || 0, b[1] || 0, k), lerp(a[2] || 0, b[2] || 0, k)); }
  }
  walk(ph, amt) {
    const j = this.j, s = Math.sin(ph) * amt;
    j.hipL.rotation.x = -s * 0.75; j.hipR.rotation.x = s * 0.75;
    j.kneeL.rotation.x = Math.max(0, Math.sin(ph + 1.3)) * amt * 1.1;
    j.kneeR.rotation.x = Math.max(0, Math.sin(ph + 1.3 + Math.PI)) * amt * 1.1;
    j.shL.rotation.x = s * 0.55; j.shR.rotation.x = -s * 0.55;
    j.elL.rotation.x = -0.25 * amt - 0.1; j.elR.rotation.x = -0.25 * amt - 0.1;
    j.hips.position.y = this.rest.hips.y + Math.abs(Math.cos(ph)) * 0.035 * amt;
    j.spine.rotation.y = s * 0.12;
  }
  breathe(t, k = 1) { this.j.chest.position.y = this.rest.chest.y + Math.sin(t * 1.6) * 0.005 * k; this.j.head.rotation.x += Math.sin(t * 0.8) * 0.02 * k; }
  dispose() { this.root.traverse(c => { if (c.isMesh) { c.geometry.dispose(); } }); }
}

/* ---------------- layered 3D garments ----------------
   Each garment is its own thin shell sitting just outside the body,
   parented to the joints so it moves with the pose. */
const CLOTH_T = 0.011;
const Garments = {
  mat(h, o, colorKey = 'color') {
    const m = o.mat || MAT.std(o[colorKey] || '#444', o.rough != null ? o.rough : 0.82, o.metal || 0, Object.assign({ side: THREE.DoubleSide }, o.map && colorKey === 'color' ? { map: o.map } : {}));
    h.clothMats.push(m); return m;
  },
  ring(h, parent, r, tube, mat, y, zScale = 1, arc = TAU, start = 0) {
    // the arc start is baked into the geometry so zScale squashes depth, not width
    const g = new THREE.TorusGeometry(r, tube, 6, 36, arc); if (start) g.rotateZ(start);
    const t = mesh(g, mat, parent, 0, y, 0);
    t.rotation.set(Math.PI / 2, 0, 0); t.scale.y = zScale;
    return t;
  },
  top(h, o) {
    const d = h.dim, t = o.t || CLOTH_T, m = this.mat(h, o);
    let pts;
    if (o.hem != null) {
      const r0 = profR(h.prof, o.hem);
      pts = [[r0, o.hem]].concat(h.prof.filter(p => p[1] > o.hem && p[0] > 0), [[0, 1]]);
    } else pts = h.topProf;
    if (o.neck != null) {
      // strapless / strappy cut: the shell stops at the neckline instead of closing at the collar
      const rn = profR(h.topProf, o.neck);
      pts = pts.filter(p => p[1] < o.neck - 0.005 && p[0] > 0).concat([[rn, o.neck]]);
    }
    if (h.bustAmt) pts = densifyProf(pts);
    const v = pts.map(([r, y]) => new THREE.Vector2(r > 0 ? r * d.tw + t : 0, y * d.L + (y >= 0.9 ? t : 0)));
    const open = o.open || 0;
    const geo = new THREE.LatheGeometry(v, 36, open || Math.PI, TAU - open * 2);
    if (h.bustAmt) sculptBust(geo, h, h.torsoZ, open ? 0 : v.length, open ? 0 : 36);
    const shell = mesh(geo, m, h.j.spine, 0, -0.02, 0);
    shell.scale.z = h.torsoZ;
    const trimM = o.trim ? this.mat(h, { color: o.trim }) : m;
    const hemRing = this.ring(h, h.j.spine, v[0].x, 0.0065, trimM, -0.02 + v[0].y, h.torsoZ, TAU - open * 2, Math.PI / 2 + open);
    if (h.bustAmt) hemRing.position.z = h.bustDZ(v[0].y / d.L, 0) * 0.85;
    if (open > 0) for (const s of [-1, 1]) {
      // front edge trim strips of an open jacket/vest
      const a = s * open;
      const at = p => { const x = Math.sin(a) * p.x, z = Math.cos(a) * p.x; return V3(x, p.y - 0.02, z * h.torsoZ + h.bustDZ(p.y / d.L, x) * Math.pow(Math.cos(a), 1.5)); };
      for (let i = 1; i < v.length - 2; i++) limbBetween(h.j.spine, at(v[i - 1]), at(v[i]), 0.006, trimM);
    }
    if (o.sleeves && o.sleeves !== 'none') this.sleeves(h, { mat: o.sleeveColor ? null : m, color: o.sleeveColor, len: o.sleeves, t, cuff: o.cuff });
    const sq = d.sq, cm = o.collarColor ? this.mat(h, { color: o.collarColor }) : m;
    if (o.collar === 'turtle') {
      mesh(new THREE.CylinderGeometry(0.072 * sq, 0.09 * sq, 0.12, 20, 1, true), cm, h.j.neck, 0, 0.035, 0);
      for (const [y, r] of [[0.095, 0.072], [0.06, 0.08], [0.025, 0.087]]) this.ring(h, h.j.neck, r * sq + 0.002, 0.006, cm, y);
    } else if (o.collar === 'wide') {
      const c = mesh(new THREE.CylinderGeometry(0.17 * sq, 0.088 * sq, 0.13, 26, 1, true, 0.5, TAU - 1.0), cm, h.j.neck, 0, 0.06, -0.012); c.rotation.x = -0.14;
      this.ring(h, h.j.neck, 0.17 * sq, 0.007, cm, 0.125, 1, TAU - 1.0, Math.PI / 2 + 0.5).position.z = -0.03;
    } else if (o.collar === 'crew') {
      this.ring(h, h.j.neck, 0.078 * sq, 0.011, cm, -0.004);
    } else if (o.collar === 'hood') {
      const hd = mesh(new THREE.TorusGeometry(0.11 * sq, 0.045, 8, 18, Math.PI * 1.15), cm, h.j.chest, 0, 0.0, -0.05);
      hd.rotation.set(-Math.PI / 2 - 0.35, 0, -Math.PI * 0.075); hd.scale.set(1, 1, 0.8);
    }
    h.topMat = m; h.shirtMat = m;
    return m;
  },
  sleeves(h, o) {
    const d = h.dim, t = o.t || CLOTH_T, m = o.mat || this.mat(h, o);
    const mus = h.cfg.muscle ? 1.58 : 1.12;
    for (const k of ['L', 'R']) {
      const sh = h.j['sh' + k], el = h.j['el' + k];
      mesh(new THREE.SphereGeometry(d.ur * 1.25 + t, 16, 10, 0, TAU, 0, Math.PI * 0.62), m, sh);
      if (o.len === 'cap') continue;
      const ul = o.len === 'short' ? d.ua * 0.55 : d.ua;
      mesh(new THREE.CylinderGeometry(d.ur * mus + t, d.ur * (mus - 0.06) + t, ul, 16, 1, true), m, sh, 0, -ul / 2, h.cfg.muscle ? d.ur * 0.2 : 0);
      if (o.len === 'short') { this.ring(h, sh, d.ur * (mus - 0.06) + t, 0.006, m, -ul).position.z = h.cfg.muscle ? d.ur * 0.2 : 0; continue; }
      mesh(new THREE.SphereGeometry(d.fr * 1.22 + t, 12, 8), m, el);
      const fl = d.fa * 0.86;
      mesh(new THREE.CylinderGeometry(d.fr * 1.14 + t, d.fr * 1.03 + t, fl, 14, 1, true), m, el, 0, -fl / 2, 0);
      this.ring(h, el, d.fr * 1.03 + t, 0.007, o.cuff ? this.mat(h, { color: o.cuff }) : m, -fl);
    }
  },
  pants(h, o) {
    const d = h.dim, t = o.t || CLOTH_T, m = this.mat(h, o), B = d.B, bag = o.baggy || 0;
    mesh(roundedBox(d.pw + 2 * t + bag, 0.215, d.pd + 2 * t + bag, 0.085), m, h.j.hips, 0, 0.025, 0);
    const sm = o.studs ? this.mat(h, { color: o.studs, metal: 0.95, rough: 0.28 }) : null;
    const pm = o.patches ? this.mat(h, { color: shade(o.color, 0.72), rough: 0.95 }) : null;
    for (const s of [1, -1]) {
      const k = s === 1 ? 'L' : 'R', hip = h.j['hip' + k], kn = h.j['knee' + k];
      const tl = o.len === 'shorts' ? d.thigh * 0.62 : d.thigh + 0.02;
      const top = d.tr * 1.2 + t + bag, bot = (o.len === 'shorts' ? d.tr * 1.12 : d.tr * 1.0) + t + bag;
      mesh(new THREE.CylinderGeometry(top, bot, tl, 16, 1, true), m, hip, 0, -tl / 2 + 0.03, 0);
      if (o.len === 'shorts') { this.ring(h, hip, bot, 0.007, m, -tl + 0.03); continue; }
      mesh(new THREE.SphereGeometry(d.sr * 1.28 + t + bag * 0.8, 12, 10), m, kn);
      const sl = d.shin * 0.94, flare = o.flare || 0;
      const sTop = d.sr * 1.18 + t + bag, sBot = d.sr * 1.02 + t + flare + bag * 0.7;
      mesh(new THREE.CylinderGeometry(sTop, sBot, sl, 16, 1, true), m, kn, 0, -sl / 2, 0);
      this.ring(h, kn, sBot, 0.007, m, -sl);
      if (sm) {
        for (let i = 0; i < 8; i++) { const y = -0.04 - i * (sl - 0.07) / 7; const rr = lerp(sTop, sBot, -y / sl); mesh(new THREE.SphereGeometry(0.0115, 8, 6), sm, kn, s * (rr + 0.002), y, 0); }
        for (let i = 0; i < 4; i++) { const y = -0.02 - i * (tl - 0.08) / 3; const rr = lerp(top, bot, (-y + 0.03) / tl); mesh(new THREE.SphereGeometry(0.0115, 8, 6), sm, hip, s * (rr + 0.002), y, 0); }
      }
      if (pm) {
        const p1 = mesh(new THREE.BoxGeometry(0.075, 0.085, 0.008), pm, hip, s * 0.01, -tl * 0.55, top - 0.01); p1.rotation.z = s * 0.1;
        const p2 = mesh(new THREE.BoxGeometry(0.06, 0.07, 0.008), pm, kn, -s * 0.012, -sl * 0.45, sTop - 0.004); p2.rotation.z = -s * 0.15;
      }
      if (o.kneepad) {
        const km = this.mat(h, { color: o.kneepad, rough: 0.35 });
        const pad = mesh(new THREE.SphereGeometry(0.068, 16, 12), km, kn, 0, -0.01, d.sr * 1.15 + t + 0.018); pad.scale.set(1, 1.05, 0.6);
        this.ring(h, kn, d.sr * 1.2 + t + 0.004, 0.008, this.mat(h, { color: '#222' }), -0.05);
      }
    }
    if (o.belt) {
      const bm = this.mat(h, { color: o.belt, rough: 0.45 });
      this.ring(h, h.j.hips, d.pw / 2 + 0.002 + t + bag * 0.5, 0.017, bm, 0.115, (d.pd / 2 + t + 0.012) / (d.pw / 2 + 0.002 + t));
      mesh(new THREE.BoxGeometry(0.05, 0.036, 0.012), this.mat(h, { color: '#d8dbe0', metal: 1, rough: 0.25 }), h.j.hips, 0, 0.115, d.pd / 2 + t + 0.022);
    }
    h.pantsMat = m;
    return m;
  },
  shoes(h, o) {
    const d = h.dim, m = this.mat(h, o), sole = this.mat(h, { color: o.sole || '#ecebe8', rough: 0.7 });
    const acc = o.accent ? this.mat(h, { color: o.accent }) : null, lace = this.mat(h, { color: o.lace || '#f4f4f4' });
    for (const k of ['L', 'R']) {
      const ft = h.j['foot' + k], kn = h.j['knee' + k];
      const dress = o.style === 'dress';
      mesh(roundedBox(0.11, dress ? 0.08 : 0.094, 0.27, dress ? 0.038 : 0.042), m, ft, 0, -0.03, 0.055);
      mesh(roundedBox(0.117, dress ? 0.018 : 0.03, 0.28, 0.012), sole, ft, 0, dress ? -0.068 : -0.072, 0.055);
      if (o.style === 'sneaker') {
        for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.062, 0.006, 0.012), lace, ft, 0, 0.018 - i * 0.004, 0.095 - i * 0.028);
        if (acc) for (const s of [-1, 1]) { const sw = mesh(new THREE.BoxGeometry(0.004, 0.022, 0.12), acc, ft, s * 0.056, -0.035, 0.05); sw.rotation.x = -0.25; }
      }
      if (o.style === 'boot' || o.style === 'slouch') {
        const hgt = o.style === 'slouch' ? 0.2 : 0.17;
        mesh(new THREE.CylinderGeometry(d.sr * (o.style === 'slouch' ? 1.55 : 1.3) + 0.012, d.sr * 1.35 + 0.012, hgt, 16, 1, true), m, kn, 0, -d.shin + hgt / 2 - 0.02, 0);
        if (o.style === 'slouch') for (const [y, r] of [[-0.06, 1.42], [-0.12, 1.5]]) this.ring(h, kn, d.sr * r + 0.016, 0.01, m, -d.shin + 0.2 + y);
      }
      if (o.cuff) this.ring(h, kn, d.sr * 1.3 + 0.02, 0.02, this.mat(h, { color: o.cuff }), -d.shin + 0.07);
    }
  },
  leotard(h, o) {
    const d = h.dim, m = this.top(h, Object.assign({}, o, { hem: 0, sleeves: 'none' }));
    mesh(roundedBox(d.pw + 0.022, 0.13, d.pd + 0.022, 0.062), m, h.j.hips, 0, 0.06, 0);
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const c = mesh(new THREE.ConeGeometry(0.011, 0.032, 3), m, h.j.hips, s * (0.04 + i * 0.03), -0.02 - (i % 2) * 0.008, d.pd / 2 + 0.012); c.rotation.x = Math.PI; }
    return m;
  },
  dress(h, o) {
    const d = h.dim, m = this.top(h, Object.assign({}, o, { sleeves: o.sleeves || 'none' }));
    const sk = mesh(new THREE.CylinderGeometry(0.2 * d.B + 0.012, 0.29 * d.B, 0.5, 26, 1, true), m, h.j.hips, 0, -0.18, 0); sk.scale.z = 0.8;
    this.ring(h, h.j.hips, 0.29 * d.B, 0.008, m, -0.43, 0.8);
    return m;
  },
  vest(h, o) {
    const m = this.top(h, Object.assign({}, o, { open: o.open || 0.7, sleeves: 'none' }));
    if (o.rivets) {
      const rm = this.mat(h, { color: o.rivets, rough: 0.35, metal: 0.4 }), rim = this.mat(h, { color: '#1c1c22', rough: 0.5 });
      const d = h.dim;
      for (const k of ['L', 'R']) {
        const sh = h.j['sh' + k];
        for (const [yy, zz] of [[0.03, 0.03], [-0.02, 0.07]]) { const rv = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 16), rm, sh, 0, yy + d.ur * 1.1, zz); rv.rotation.x = 0.9; mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 16), rim, rv, 0, 0.006, 0).rotation.x = Math.PI / 2; }
      }
      for (const s of [-1, 1]) { const py = 0.72, a = s * (o.open || 0.7) * 1.35; const r = profR(h.topProf, py) * d.tw + 0.013; const rv = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 16), rm, h.j.spine, Math.sin(a) * r, h.spineY(py), Math.cos(a) * r * h.torsoZ); rv.rotation.x = Math.PI / 2; rv.rotation.z = -a * 0.6; }
    }
    return m;
  },
  bangles(h, o) {
    const m = this.mat(h, Object.assign({ rough: 0.3, metal: 0.3 }, o)), d = h.dim;
    for (const k of ['L', 'R']) for (let i = 0; i < (o.n || 2); i++) this.ring(h, h.j['hand' + k], d.fr * 1.25 + 0.006, 0.0075, m, 0.03 - i * 0.022);
  },
  straps(h, o) {
    const m = this.mat(h, o), d = h.dim;
    for (const k of ['L', 'R']) {
      this.ring(h, h.j['el' + k], d.fr * 1.18, 0.012, m, -d.fa * 0.35);
      this.ring(h, h.j['el' + k], d.fr * 1.12, 0.01, m, -d.fa * 0.6);
      const sh = h.j['sh' + k];
      this.ring(h, sh, d.ur * (h.cfg.muscle ? 1.5 : 1.1), 0.012, m, -d.ua * 0.75).position.z = h.cfg.muscle ? d.ur * 0.15 : 0;
      for (let i = 0; i < 3; i++) { const f = mesh(new THREE.BoxGeometry(0.012, 0.05, 0.004), m, h.j['el' + k], (i - 1) * 0.025, -d.fa * 0.35 - 0.03, d.fr * 1.18); f.rotation.z = (i - 1) * 0.3; }
    }
  }
};

/* ---------------- player avatar ---------------- */
const PLAYER_OUTFIT = { shirt: '#24283a', pants: '#39465a', shoes: '#ece9e2' };
function shellZ(hum, py, x = 0, prof = 'top', t = CLOTH_T) { const P = prof === 'body' ? hum.prof : prof === 'top' ? hum.topProf : prof; const R = profR(P, py) * hum.dim.tw + t; return hum.torsoZ * Math.sqrt(Math.max(0, R * R - x * x)) + (hum.bustDZ ? hum.bustDZ(py, x) : 0); }
/* bend a flat chest piece (spine child) over the bust: bakes its transform, then pushes each vertex out
   by however much the bust lifts the shirt at that spot, relative to the piece's top edge */
function bustConform(m, hum) {
  if (!hum.bustAmt) return m;
  m.updateMatrix(); const g = m.geometry; g.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
  const p = g.attributes.position, L = hum.dim.L;
  let yTop = -Infinity; for (let i = 0; i < p.count; i++) yTop = Math.max(yTop, p.getY(i));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + hum.bustDZ((y + 0.02) / L, x) - hum.bustDZ((yTop + 0.02) / L, x)); }
  g.computeVertexNormals(); return m;
}
function badge(hum, tex, w, hgt, py, x = 0, prof = 'top') {
  const P = prof === 'body' ? hum.prof : hum.topProf;
  const z = shellZ(hum, py, x, P) + 0.003;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, side: THREE.DoubleSide }));
  const R = profR(P, py) * hum.dim.tw + CLOTH_T;
  m.position.set(x, hum.spineY(py), z); m.rotation.y = Math.asin(clamp(x / R, -1, 1)) * 0.7;
  hum.j.spine.add(m); return m;
}
/* glasses and earrings: real 3D pieces on the head, rebuilt whenever the look changes */
function applyFaceAcc(hum, r) {
  const hr = hum.headR;
  if (!hum.faceAcc) { hum.faceAcc = grp(hum.j.head, 0, hr * 1.02, 0); hum.faceAcc.scale.copy(hum.headMesh.scale); hum.earAcc = grp(hum.j.head, 0, 0, 0); }
  for (const G of [hum.faceAcc, hum.earAcc]) while (G.children.length) { const c = G.children[0]; G.remove(c); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  buildGlasses(hum.faceAcc, r.glasses, hr);
  buildEarrings(hum.earAcc, r.earrings, hr);
  hum.faceAcc.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = false; } });
  hum._mats = null;
}
function buildGlasses(G, style, r) {
  if (!style || style === 'None') return;
  const frame = MAT.std(style === 'Aviators' || style === 'Monocle' ? '#c9a54a' : style === 'Heart shades' ? '#d8344f' : style === 'Star shades' ? '#e0b020' : '#16161a', 0.35, style === 'Aviators' || style === 'Monocle' ? 0.9 : 0.1);
  const dark = new THREE.MeshStandardMaterial({ color: '#0d0d14', roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.88 });
  const clear = new THREE.MeshStandardMaterial({ color: '#cfe6ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false });
  const ey = r * 0.12, ez = r * 1.0, ex = r * 0.36;
  const M = (geo, mat, x, y, z) => mesh(geo, mat, G, x, y, z);
  const temples = () => { for (const s of [-1, 1]) { const t = M(new THREE.BoxGeometry(r * 0.03, r * 0.05, r * 0.95), frame, s * r * 0.88, ey + r * 0.02, r * 0.45); t.rotation.y = s * 0.12; } };
  const lens = (shape, s, mat, sc = 1) => {
    const x = s * ex;
    let geo;
    if (shape === 'round') geo = new THREE.CircleGeometry(r * 0.2 * sc, 24);
    else if (shape === 'square') geo = new THREE.PlaneGeometry(r * 0.42 * sc, r * 0.3 * sc);
    else if (shape === 'heart' || shape === 'star') {
      const sh = new THREE.Shape(), k = r * 0.012 * sc;
      if (shape === 'heart') { sh.moveTo(0, -18 * k); sh.bezierCurveTo(-26 * k, -2 * k, -20 * k, 20 * k, -9 * k, 18 * k); sh.bezierCurveTo(-3 * k, 17 * k, 0, 12 * k, 0, 9 * k); sh.bezierCurveTo(0, 12 * k, 3 * k, 17 * k, 9 * k, 18 * k); sh.bezierCurveTo(20 * k, 20 * k, 26 * k, -2 * k, 0, -18 * k); }
      else for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 9 : 21) * k; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      geo = new THREE.ShapeGeometry(sh);
    } else { // aviator teardrop
      // mirrored by building the shape flipped (a negative scale would turn the lens's faces away from the viewer)
      const sh = new THREE.Shape(), k = r * 0.012, m = s < 0 ? -k : k; sh.moveTo(-17 * m, 10 * k); sh.lineTo(17 * m, 10 * k); sh.quadraticCurveTo(20 * m, -6 * k, 6 * m, -16 * k); sh.quadraticCurveTo(-10 * m, -20 * k, -17 * m, 10 * k);
      geo = new THREE.ShapeGeometry(sh);
    }
    const l = M(geo, mat, x, ey, ez); l.rotation.y = s * 0.3;
    // rim: the outline of the lens as a thin tube
    const pts = [];
    if (shape === 'round') for (let i = 0; i <= 32; i++) { const a = i / 32 * TAU; pts.push(V3(Math.cos(a) * r * 0.2 * sc, Math.sin(a) * r * 0.2 * sc, 0)); }
    else if (shape === 'square') { const w = r * 0.21 * sc, hh = r * 0.15 * sc; pts.push(V3(-w, -hh, 0), V3(w, -hh, 0), V3(w, hh, 0), V3(-w, hh, 0), V3(-w, -hh, 0)); }
    if (pts.length) { const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, r * 0.018, 5, false), frame); tube.position.copy(l.position); tube.rotation.copy(l.rotation); G.add(tube); }
    else { const e = new THREE.Mesh(geo.clone(), frame); e.scale.setScalar(1.12); e.position.copy(l.position); e.rotation.copy(l.rotation); e.position.z -= 0.002; G.add(e); }
    return l;
  };
  const bridge = (y = ey + r * 0.04) => { const b = M(new THREE.BoxGeometry(r * 0.22, r * 0.035, r * 0.03), frame, 0, y, ez + r * 0.04); return b; };
  if (style === 'Round') { lens('round', -1, clear); lens('round', 1, clear); bridge(); temples(); }
  else if (style === 'Square') { lens('square', -1, clear); lens('square', 1, clear); bridge(); temples(); }
  else if (style === 'Shades') { lens('square', -1, dark, 1.05); lens('square', 1, dark, 1.05); bridge(); temples(); }
  else if (style === 'Aviators') { lens('aviator', -1, dark); lens('aviator', 1, dark); bridge(ey + r * 0.1); bridge(ey + r * 0.13); temples(); }
  else if (style === 'Heart shades') { lens('heart', -1, dark, 1.1); lens('heart', 1, dark, 1.1); bridge(); temples(); }
  else if (style === 'Star shades') { lens('star', -1, dark, 1.1); lens('star', 1, dark, 1.1); bridge(); temples(); }
  else if (style === 'Half-rim') {
    for (const s of [-1, 1]) { const l = M(new THREE.PlaneGeometry(r * 0.42, r * 0.24), clear, s * ex, ey, ez); l.rotation.y = s * 0.3; const top = M(new THREE.BoxGeometry(r * 0.44, r * 0.05, r * 0.03), frame, s * ex, ey + r * 0.12, ez + r * 0.01); top.rotation.y = s * 0.3; }
    bridge(ey + r * 0.1); temples();
  }
  else if (style === 'Visor') {
    // a wraparound band of dark glass across the front, a thin strap round the back
    const vm = dark.clone(); vm.side = THREE.DoubleSide;
    M(new THREE.CylinderGeometry(r * 1.08, r * 1.08, r * 0.3, 32, 1, true, -1.05, 2.1), vm, 0, ey, 0);
    M(new THREE.CylinderGeometry(r * 1.06, r * 1.06, r * 0.08, 32, 1, true, 1.05, TAU - 2.1), frame, 0, ey, 0);
  }
  else if (style === 'Monocle') { lens('round', 1, clear, 1.05); const ch = M(new THREE.CylinderGeometry(r * 0.008, r * 0.008, r * 0.7, 4), frame, ex + r * 0.18, ey - r * 0.4, ez - r * 0.1); ch.rotation.z = 0.25; }
  else if (style === 'Eyepatch') {
    const p = M(new THREE.CircleGeometry(r * 0.2, 20), frame, -ex, ey, ez - r * 0.02); p.rotation.y = -0.3; p.scale.set(1.1, 0.9, 1);
    const strap = M(new THREE.TorusGeometry(r * 1.02, r * 0.018, 4, 40), frame, 0, ey + r * 0.06, 0); strap.rotation.set(Math.PI / 2, 0.35, 0);
  }
  else if (style === 'Goggles') {
    for (const s of [-1, 1]) { const c = M(new THREE.CylinderGeometry(r * 0.2, r * 0.22, r * 0.16, 18), MAT.std('#6b4a2a', 0.6, 0.3), s * ex, ey, ez - r * 0.04); c.rotation.set(Math.PI / 2, 0, -s * 0.3); c.rotation.order = 'ZXY'; const l = M(new THREE.CircleGeometry(r * 0.17, 18), new THREE.MeshStandardMaterial({ color: '#7fc8d8', roughness: 0.1, metalness: 0.4 }), s * ex * 1.03, ey, ez + r * 0.05); l.rotation.y = s * 0.3; }
    const strap = M(new THREE.TorusGeometry(r * 1.03, r * 0.035, 4, 40), MAT.std('#2a1a10', 0.8), 0, ey, 0); strap.rotation.x = Math.PI / 2;
  }
}
function buildEarrings(G, style, hr) {
  if (!style || style === 'None') return;
  const gold = MAT.std('#d4af37', 0.25, 1), silver = MAT.std('#d8dde3', 0.2, 1);
  const mt = style === 'Gold studs' || style === 'Hoops' || style === 'One hoop' ? gold : silver;
  for (const s of style === 'One hoop' ? [1] : [-1, 1]) {
    const x = s * hr * 0.93, y = hr * 0.8, z = -hr * 0.04;
    if (style === 'Studs' || style === 'Gold studs') mesh(new THREE.SphereGeometry(hr * 0.045, 8, 6), mt, G, x, y, z);
    else if (style === 'Hoops' || style === 'One hoop') { const t = mesh(new THREE.TorusGeometry(hr * 0.1, hr * 0.016, 6, 20), mt, G, x + s * hr * 0.02, y - hr * 0.09, z); t.rotation.y = Math.PI / 2; }
    else if (style === 'Cross') { mesh(new THREE.SphereGeometry(hr * 0.03, 6, 5), mt, G, x, y, z); mesh(new THREE.BoxGeometry(hr * 0.025, hr * 0.17, hr * 0.025), mt, G, x, y - hr * 0.13, z); mesh(new THREE.BoxGeometry(hr * 0.025, hr * 0.025, hr * 0.1), mt, G, x, y - hr * 0.1, z); }
  }
}
function makePlayerAvatar(apIdx, eq) {
  const ap = resolveAp(apIdx);
  const hum = new Humanoid({
    skin: ap.skin, hair: ap.hair, hairColor: ap.hairColor, body: ap.body, hiFace: true,
    face: apFace(ap),
    outfit: [
      { type: 'top', color: PLAYER_OUTFIT.shirt, sleeves: 'short', collar: 'crew', trim: '#d9b25a' },
      { type: 'pants', color: PLAYER_OUTFIT.pants, belt: '#1d1d22' },
      { type: 'shoes', style: 'sneaker', color: PLAYER_OUTFIT.shoes, sole: '#d6d3cc', accent: '#c0392b' }
    ]
  });
  const zip = mesh(new THREE.BoxGeometry(0.012, hum.dim.L * 0.88, 0.006), MAT.std('#d9b25a', 0.35, 0.9), hum.j.spine, 0, hum.spineY(0.48), shellZ(hum, 0.48) + 0.002);
  applyFaceAcc(hum, ap);
  return hum;
}

/* ---------------- crew textures & trinkets ---------------- */
function merylDressTex() {
  return Tex.make(512, 512, (g, w, hh) => {
    g.fillStyle = '#5b2367'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 14000, ['#3c1446', '#6d2c7a'], 1, 2, 0.8);
    const rr = mulberry32(42);
    for (let i = 0; i < 16; i++) {
      const x = rr() * w, y = rr() * hh, s = 26 + rr() * 22;
      g.strokeStyle = '#a983e6'; g.fillStyle = '#a983e6'; g.lineCap = 'round';
      const arms = 5 + ((rr() * 2) | 0);
      for (let k = 0; k < arms; k++) { const a = k * TAU / arms + rr() * 0.5; g.lineWidth = s * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * s * (0.7 + rr() * 0.4), y + Math.sin(a) * s * (0.7 + rr() * 0.4)); g.stroke(); }
      g.beginPath(); g.arc(x, y, s * 0.3, 0, TAU); g.fill();
    }
  });
}
function charmingStripeTex() {
  return Tex.make(256, 256, (g, w, hh) => {
    g.fillStyle = '#c7c9cc'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 3000, ['#b3b5b8', '#d8dadc'], 1, 2, 0.6);
    const rr = mulberry32(9);
    g.fillStyle = '#45484e';
    for (let i = -6; i < 14; i++) { const x = i * 26 + rr() * 6, wd = 6 + rr() * 9; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + wd, 0); g.lineTo(x + wd - 70, hh); g.lineTo(x - 70, hh); g.closePath(); g.fill(); }
  });
}
function gridTex(base, line) {
  return Tex.make(128, 128, (g, w, hh) => { g.fillStyle = base; g.fillRect(0, 0, w, hh); g.strokeStyle = line; g.lineWidth = 2; for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, hh); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
}
function dEmblemTex() {
  return Tex.make(128, 128, (g) => {
    g.fillStyle = '#f6f2ea'; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill();
    g.lineWidth = 7; g.strokeStyle = '#5b2a86'; g.stroke();
    g.fillStyle = '#5b2a86'; g.font = "900 78px 'Dela Gothic One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', 66, 70);
    g.strokeStyle = '#f6f2ea'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 56); g.lineTo(92, 56); g.stroke();
  }, { repeat: false });
}
function heartEmblemTex() {
  return Tex.make(128, 128, (g) => {
    const heart = (s, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(64, 64 + 46 * s); g.bezierCurveTo(64 - 70 * s, 64 + 6 * s, 64 - 52 * s, 64 - 50 * s, 64 - 22 * s, 64 - 44 * s); g.bezierCurveTo(64 - 8 * s, 64 - 42 * s, 64, 64 - 30 * s, 64, 64 - 22 * s); g.bezierCurveTo(64, 64 - 30 * s, 64 + 8 * s, 64 - 42 * s, 64 + 22 * s, 64 - 44 * s); g.bezierCurveTo(64 + 52 * s, 64 - 50 * s, 64 + 70 * s, 64 + 6 * s, 64, 64 + 46 * s); g.fill(); };
    heart(1.08, '#f3cf3a'); heart(0.88, '#2fb557'); heart(0.4, '#f3cf3a');
    g.fillStyle = '#16301e'; g.beginPath(); g.arc(64, 60, 7, 0, TAU); g.fill();
  }, { repeat: false });
}
function bow(parent, color, x, y, z, s = 1) {
  const m = MAT.std(color, 0.55);
  const b = grp(parent, x, y, z);
  for (const d of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(0.05 * s, 0.1 * s, 10), m, b, d * 0.05 * s, 0, 0); c.rotation.z = d * Math.PI / 2; c.scale.set(1, 1, 0.45); }
  mesh(new THREE.SphereGeometry(0.025 * s, 10, 8), m, b);
  for (const d of [-1, 1]) { const t = mesh(new THREE.BoxGeometry(0.025 * s, 0.07 * s, 0.01 * s), m, b, d * 0.02 * s, -0.045 * s, 0); t.rotation.z = d * 0.4; }
  return b;
}
function flowerCrown(hum, cols) {
  const r = hum.headR, G = hum.hairGroup;
  const leaf = MAT.std('#3d7a3a', 0.7);
  for (let i = 0; i < 11; i++) {
    const phi = -1.75 + i * 0.35, th = Math.PI * (0.2 + 0.05 * Math.abs(Math.sin(phi)));
    const n = onSphere(1, th, phi);
    const f = grp(G); f.position.copy(n.clone().multiplyScalar(r * 1.12));
    f.quaternion.setFromUnitVectors(V3(0, 0, 1), n);
    const col = cols[i % cols.length], pm = MAT.std(col, 0.55), dm = MAT.std(shade(col, 0.55), 0.6);
    const sz = r * (0.15 + (i % 3) * 0.025);
    mesh(new THREE.SphereGeometry(sz, 14, 10), pm, f).scale.set(1, 1, 0.62);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; const p = mesh(new THREE.SphereGeometry(sz * 0.62, 8, 6), pm, f, Math.cos(a) * sz * 0.85, Math.sin(a) * sz * 0.85, -sz * 0.15); p.scale.set(1, 1, 0.45); }
    mesh(new THREE.TorusGeometry(sz * 0.42, sz * 0.13, 6, 14), dm, f, 0, 0, sz * 0.5);
    if (i % 2) { const lf = mesh(new THREE.SphereGeometry(sz * 0.7, 8, 6), leaf, f, sz * 1.1, -sz * 0.5, -sz * 0.3); lf.scale.set(1.3, 0.45, 0.3); lf.rotation.z = 0.6; }
  }
}
function capHat(hum, color, brimColor, o = {}) {
  const r = hum.headR, G = hum.accGroup, m = MAT.std(color, 0.75), bm = MAT.std(brimColor || color, 0.7);
  if (o.beanie) {
    mesh(hairCap(r * 1.16, () => Math.PI * 0.36, (a, th) => 0.05 * Math.cos(th)), m, G);
    const fy = Math.cos(Math.PI * 0.34) * r * 1.16, fr = Math.sin(Math.PI * 0.34) * r * 1.16;
    const fold = mesh(new THREE.TorusGeometry(fr, r * 0.085, 8, 36), m, G, 0, fy, 0); fold.rotation.x = Math.PI / 2;
    if (o.brim) { const bill = mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, r * 0.05, 20, 1, false, -0.85, 1.7), bm, G, 0, r * 0.3, r * 0.45); bill.rotation.x = 0.18; }
  } else {
    mesh(hairCap(r * 1.11, () => Math.PI * 0.36, (a, th) => 0.03 * Math.cos(th)), m, G);
    const back = o.backwards ? -1 : 1;
    const bill = mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.85, r * 0.06, 20, 1, false, -0.85, 1.7), bm, G, 0, r * 0.42, back * r * 0.45);
    bill.rotation.set(back * 0.14, o.backwards ? Math.PI : 0, 0);
    if (o.backwards) { const strap = mesh(new THREE.TorusGeometry(r * 0.22, r * 0.035, 6, 14, Math.PI), bm, G, 0, r * 0.38, r * 0.98); strap.rotation.x = -0.2; }
    mesh(new THREE.SphereGeometry(r * 0.08, 8, 6), bm, G, 0, r * 1.1, 0);
  }
}
function pecsAndAbs(hum, rows = 3, k = 1) {
  const s = hum.skinMat, B = hum.dim.B;
  for (const x of [-1, 1]) { const p = mesh(new THREE.SphereGeometry(0.085 * B * k, 16, 12), s, hum.j.spine, x * 0.072 * B, hum.spineY(0.74), shellZ(hum, 0.74, x * 0.072 * B, 'body', -0.045 * k)); p.scale.set(1.1, 0.7, 0.42); }
  for (let r = 0; r < rows; r++) for (const x of [-1, 1]) { const py = 0.5 - r * 0.12; const a = mesh(new THREE.SphereGeometry(0.032 * B * k, 12, 8), s, hum.j.spine, x * 0.033 * B, hum.spineY(py), shellZ(hum, py, x * 0.033, 'body', -0.016 * k)); a.scale.set(1, 0.8, 0.42); }
}
function tattooBands(hum, joint, r, ys, color = '#2a2840') {
  const m = MAT.std(color, 0.8);
  for (const [y, arc, rot] of ys) { const t = mesh(new THREE.TorusGeometry(r, 0.005, 4, 20, arc), m, hum.j[joint], 0, y, 0); t.rotation.set(Math.PI / 2, 0, rot); }
}

/* ---------------- NPCs ---------------- */
/* Meryl, Dragona, Jodio, Usagi and Paco live in crew.js */
function makeCharmingMan() {
  const skin = '#c99266';
  const stripe = charmingStripeTex();
  const hum = new Humanoid({
    skin, body: 'm', hiFace: true, height: 1.04, bulk: 0.96, arm: 1.0,
    hair: 'SpikyBack', hairColor: '#121214',
    face: { eyes: 'Sharp', eyeColor: '#4d3322', mouth: 'Smirk', hairColor: '#121214', paint: 'slash', hatch: true, brow: 1.3 },
    outfit: [
      { type: 'top', color: '#ffffff', map: Tex.rep(stripe, 2, 2), sleeves: 'long', collar: 'crew', collarColor: '#3a3d42', trim: '#3a3d42' },
      { type: 'pants', color: '#ffffff', map: Tex.rep(stripe, 1, 2), belt: '#202226' },
      { type: 'shoes', style: 'dress', color: '#18181a', sole: '#0c0c0c' }
    ]
  });
  const knife = grp(hum.j.handR, 0, -0.08, 0.02);
  mesh(new THREE.BoxGeometry(0.02, 0.1, 0.025), MAT.std('#2b1b12', 0.6), knife, 0, 0, 0);
  mesh(new THREE.BoxGeometry(0.004, 0.13, 0.028), MAT.std('#d7dbe0', 0.15, 1), knife, 0, -0.115, 0.004);
  mesh(new THREE.ConeGeometry(0.014, 0.03, 4), MAT.std('#d7dbe0', 0.15, 1), knife, 0, -0.19, 0.004).rotation.x = Math.PI;
  hum.knife = knife;
  hum.name = 'Charming Man';
  return hum;
}
/* ---------------- Howler Co. agents ---------------- */
Tex._howler = function () {
  return Tex.make(256, 256, (g, w, hh) => {
    g.fillStyle = '#b3201b'; g.beginPath(); g.arc(128, 128, 124, 0, TAU); g.fill();
    g.strokeStyle = '#f2e6d0'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 108, 0, TAU); g.stroke();
    const P = [[60, 220], [52, 150], [62, 112], [70, 70], [84, 40], [96, 78], [122, 82], [176, 40], [196, 34], [192, 52], [168, 74], [182, 84], [150, 108], [128, 128], [130, 170], [150, 220]];
    g.fillStyle = '#f2e6d0'; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    g.fillStyle = '#b3201b'; g.beginPath(); g.ellipse(104, 96, 6, 4, -0.4, 0, TAU); g.fill();
  }, { repeat: false });
};
const HOWLER_SKINS = ['#f1c9a5', '#d6a77a', '#a8764f', '#7a4e2f', '#e8b48a', '#c58f62'];
function makeHowler(type = 'grunt', seed = Math.random()) {
  const rr = mulberry32((seed * 1e9) | 0);
  const skin = pick(HOWLER_SKINS, rr);
  const suit = type === 'brawler' ? '#2b2a30' : '#1d2129';
  let outfit;
  if (type === 'heavy') outfit = [{ type: 'top', color: '#2a3038', sleeves: 'long', collar: 'crew' }, { type: 'pants', color: '#272c33', baggy: 0.012, belt: '#151515' }, { type: 'shoes', style: 'boot', color: '#1a1a1a', sole: '#0e0e0e' }];
  else if (type === 'guard') outfit = [{ type: 'top', color: '#2c3a52', sleeves: 'short', collar: 'crew', trim: '#1f2a3c' }, { type: 'pants', color: '#1f2530', belt: '#111' }, { type: 'shoes', style: 'dress', color: '#0b0b0b', sole: '#111' }];
  else outfit = [{ type: 'top', color: suit, sleeves: type === 'brawler' ? 'short' : 'long', cuff: type === 'brawler' ? null : '#e8e6e1', trim: shade(suit, 0.75) }, { type: 'pants', color: suit }, { type: 'shoes', style: 'dress', color: '#0b0b0b', sole: '#151515' }];
  const fem = (type === 'grunt' || type === 'guard') && rr() < 0.38;
  const hum = new Humanoid({
    skin, outfit, body: fem ? 'f' : 'm',
    bulk: type === 'heavy' ? 1.3 : type === 'brawler' ? 1.22 : fem ? 0.98 : 1.05, arm: type === 'brawler' ? 1.4 : type === 'heavy' ? 1.2 : 1.05, muscle: type === 'brawler',
    hair: fem ? pick(['Bun', 'Bob', 'Slick', 'Long'], rr) : pick(['Buzz', 'Slick', 'Bald', 'Buzz'], rr), hairColor: pick(['#121010', '#2b1b12', '#4a3020', fem ? '#6b3e1f' : '#8a8a8a'], rr),
    face: fem
      ? { eyes: pick(['Lashes', 'Sharp', 'Lashes'], rr), eyeColor: pick(['#3a2618', '#2f6db5', '#3f8f4e'], rr), mouth: pick(['Lipstick', 'Neutral', 'Lipstick'], rr), lips: '#7a1f2a', hairColor: '#1a1410', facial: 'None', brow: 0.9 }
      : { eyes: pick(['Fierce', 'Sharp', 'Classic'], rr), eyeColor: '#3a2618', mouth: pick(['Neutral', 'Frown', 'Smirk'], rr), hairColor: '#1a1410', facial: pick(['None', 'None', 'Stubble', 'Mustache', 'Goatee'], rr), hatch: rr() < 0.5 }
  });
  if (type === 'grunt' || type === 'brawler') {
    const py = 0.86, y = hum.spineY(py), z = shellZ(hum, py) + 0.004;
    const v = new THREE.Shape(); v.moveTo(-0.06, 0.05); v.lineTo(0.06, 0.05); v.lineTo(0, -0.15); v.closePath();
    // shirt V: a tapered strip with rows, so it can bend over a bust
    const vg = new THREE.PlaneGeometry(0.12, 0.2, 1, 10), vp = vg.attributes.position;
    for (let i = 0; i < vp.count; i++) vp.setX(i, vp.getX(i) * clamp((vp.getY(i) + 0.1) / 0.2, 0, 1));
    bustConform(mesh(vg, MAT.std('#ecebe6', 0.7, 0, { side: THREE.DoubleSide }), hum.j.spine, 0, y - 0.05, z), hum);
    bustConform(mesh(new THREE.BoxGeometry(0.028, 0.15, 0.008, 1, 10, 1), MAT.std('#b3201b', 0.5), hum.j.spine, 0, y - 0.06, z + 0.006), hum);
    bustConform(mesh(new THREE.BoxGeometry(0.034, 0.03, 0.012), MAT.std('#8f1915', 0.5), hum.j.spine, 0, y + 0.03, z + 0.006), hum);
    for (const s of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(0.03, 0.17, 0.006, 1, 10, 1), MAT.std(shade(suit, 0.7), 0.7), hum.j.spine, s * 0.05, y - 0.03, z + 0.002); l.rotation.z = s * 0.3; bustConform(l, hum); }
  }
  const lpy = 0.7, lx = 0.1 * hum.dim.B;
  badge(hum, Tex.get('howler'), 0.07, 0.07, lpy, lx);
  const armR = hum.dim.ur * (hum.cfg.muscle ? 1.6 : 1.14) + CLOTH_T + 0.006;
  mesh(new THREE.CylinderGeometry(armR, armR, 0.06, 14, 1, true), MAT.std('#b3201b', 0.6, 0, { side: THREE.DoubleSide }), hum.j.shL, 0, -0.1, hum.cfg.muscle ? hum.dim.ur * 0.2 : 0);
  const sg = MAT.std('#0a0a0c', 0.1, 0.8);
  const r = hum.headR;
  for (const s of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(r * 0.48, r * 0.22, r * 0.08), sg, hum.accGroup, s * r * 0.3, r * 0.04, r * 0.9); l.rotation.y = s * 0.25; }
  mesh(new THREE.BoxGeometry(r * 0.2, r * 0.05, r * 0.05), sg, hum.accGroup, 0, r * 0.09, r * 0.97);
  mesh(new THREE.SphereGeometry(0.012, 8, 6), MAT.std('#111', 0.4), hum.j.head, -r * 0.95, r * 0.95, 0.0);
  if (type === 'heavy') {
    const T = hum.torsoLen;
    mesh(roundedBox(0.5 * hum.dim.B, T * 0.82, 0.34 * hum.dim.B, 0.06), MAT.std('#3a3f2e', 0.85), hum.j.spine, 0, T * 0.5, 0);
    mesh(hairCap(r * 1.18, () => Math.PI * 0.42), MAT.std('#2a2f26', 0.7, 0.1), hum.accGroup);
    mesh(new THREE.SphereGeometry(r * 1.12, 20, 10, Math.PI / 2 - 0.9, 1.8, Math.PI * 0.38, Math.PI * 0.22), MAT.std('#1a1d22', 0.1, 0.5, { transparent: true, opacity: 0.85, side: THREE.DoubleSide }), hum.accGroup);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: Tex.label('HOWLER', { size: 48, color: '#f2e6d0', bg: '#b3201b' }) }));
    plate.position.set(0, T * 0.7, 0.34 * hum.dim.B * 0.5 + 0.004); hum.j.spine.add(plate);
  }
  if (type === 'brawler') {
    for (const k of ['L', 'R']) { const kn = mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 16), MAT.std('#d4a63a', 0.25, 1), hum.j['hand' + k], 0, -0.08, 0.03); kn.rotation.y = Math.PI / 2; }
  }
  if (type === 'guard') {
    mesh(hairCap(r * 1.09, () => Math.PI * 0.4), MAT.std('#232a36', 0.8), hum.accGroup);
    const bill = mesh(new THREE.BoxGeometry(r * 1.05, r * 0.05, r * 0.6), MAT.std('#1a1f28', 0.7), hum.accGroup, 0, r * 0.35, r * 1.0); bill.rotation.x = 0.15;
    const bz = shellZ(hum, 0.72, -0.09) + 0.006;
    const bdg = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 6), MAT.std('#d4a63a', 0.3, 1), hum.j.spine, -0.09, hum.spineY(0.72), bz); bdg.rotation.x = Math.PI / 2;
  }
  hum.root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  hum.howlerType = type;
  return hum;
}

/* ---------------- stands ---------------- */
/* Stand catalog: empty for now. The Stand system (summon on Q, abilities, skins, tasks) stays ready.
   Add entries like { name, part, pal: [3 colors], feat, cry, ability, desc, cd, kind } to bring Stands back. */
const STANDS = {};
const STAND_SKINS = {
  glass: { name: 'Glazier', desc: 'Blue, dark blue and light blue. Slightly see-through.', pal: ['#2d6cdf', '#0d2a6b', '#9fd3ff'], opacity: 0.6, task: 'glazier' },
  corporate: { name: 'Corporate', desc: 'Black and gold. Howler would hate how good it looks.', pal: ['#16161a', '#c9a227', '#f2f2f2'], metal: 0.6, task: 'hr' },
  magma: { name: 'Magma', desc: 'Molten orange that glows in the dark.', pal: ['#2b0d06', '#ff5a1f', '#ffc04d'], glow: 0.9, task: 'bagman' },
  goldrush: { name: 'Gold Rush', desc: 'Solid gold, top to bottom.', pal: ['#d4af37', '#7a5c12', '#fff1b8'], metal: 1, task: 'payday' },
  pastel: { name: 'Pastel Dream', desc: 'Soft pinks, sky blues and butter yellow.', pal: ['#ffc7e1', '#b8e0ff', '#fff5b8'], price: 3000 },
  noir: { name: 'Noir', desc: 'Black and white, like a panel straight out of the manga.', pal: ['#1b1b1b', '#6e6e6e', '#e8e8e8'], price: 5000 },
  neon: { name: 'Neon Nights', desc: 'Hot pink and cyan that glow.', pal: ['#ff2bd6', '#2b1055', '#2bfff1'], glow: 0.7, price: 8000 },
  aloha: { name: 'Aloha Shirt', desc: 'Hibiscus red and palm green. Very Oahu.', pal: ['#e8433f', '#1f7a4a', '#ffe08a'], price: 4500 }
};
function standMats(standId, skinId) {
  const def = STANDS[standId], sk = skinId && STAND_SKINS[skinId];
  const pal = sk ? sk.pal : def.pal;
  const opacity = sk && sk.opacity != null ? sk.opacity : 0.92;
  const glow = sk && sk.glow != null ? sk.glow : 0.18;
  const metal = sk && sk.metal != null ? sk.metal : 0.25;
  const mk = (c, g = glow) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: g, roughness: 0.35, metalness: metal, transparent: opacity < 1, opacity, depthWrite: opacity > 0.7 });
  return { pal, m1: mk(pal[0]), m2: mk(pal[1]), m3: mk(pal[2], glow + 0.3), opacity };
}
function makeStand(standId, skinId) {
  const def = STANDS[standId];
  const M = standMats(standId, skinId);
  if (def.feat === 'so') {
    const root = new THREE.Group();
    const minis = [];
    // a swarm of tiny figures in the Stand's own colors
    for (let i = 0; i < 6; i++) {
      const m = new Humanoid({ skin: M.pal[0], skinMat: M.m1, shirtMat: M.m2, pantsMat: M.m1, shoeMat: M.m2, sleeves: 'none', hair: 'Bald', face: { skin: M.pal[0], eyes: 'Fierce', eyeColor: M.pal[2], mouth: 'Neutral', glow: true } });
      m.root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
      m.root.scale.setScalar(0.28);
      m.root.position.set((i % 3 - 1) * 0.35, (i / 3 | 0) * 0.02, (i / 3 | 0) * -0.3);
      root.add(m.root); minis.push(m);
    }
    return { root, minis, M, j: minis[0].j, isSwarm: true, hum: minis[0] };
  }
  const bulk = def.feat === 'hustle' ? 1.45 : 1.1, arm = def.feat === 'hustle' ? 1.9 : 1.25;
  const face = { skin: M.pal[0], eyes: 'Fierce', eyeColor: M.pal[2], mouth: 'Neutral', hairColor: M.pal[1], glow: true, lipLine: M.pal[1] };
  const hum = new Humanoid({ skin: M.pal[0], skinMat: M.m1, shirtMat: M.m2, pantsMat: M.m1, shoeMat: M.m2, sleeves: 'none', bulk, arm, muscle: true, hair: 'Bald', face, headMat: tex => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.25, transparent: M.opacity < 1, opacity: M.opacity, roughness: 0.4 }) });
  hum._m1 = M.m1; hum._m2 = M.m2;
  const r = hum.headR, A = hum.accGroup, ch = hum.j.chest;
  const f = def.feat;
  if (f === 'cd') {
    for (const s of [-1, 1]) { heart(ch, M.m3, s * 0.24, 0.02, 0.0, 0.05); const p = mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 0.9, 10), M.m3, A, s * r * 0.9, r * 0.3, -r * 0.2); p.rotation.x = 0.6; }
    heart(ch, M.m3, 0, -0.15, 0.13, 0.04);
    mesh(hairCap(r * 1.05, () => Math.PI * 0.3), M.m2, A);
  } else if (f === 'hand') {
    mesh(new THREE.BoxGeometry(r * 0.08, r * 1.6, r * 0.1), M.m3, A, 0, r * 0.2, r * 0.9).rotation.x = -0.2;
    mesh(new THREE.SphereGeometry(0.06, 12, 10), M.m3, hum.j.handR, 0, -0.06, 0.03);
    mesh(hairCap(r * 1.05, () => Math.PI * 0.32), M.m2, A);
    const dollar = makeSprite('$', { size: 64, color: '#ffd86b', height: 0.12 }); dollar.position.set(0, -0.12, 0.14); ch.add(dollar);
  } else if (f === 'echoes') {
    const tail = mesh(new THREE.TorusGeometry(r * 0.8, r * 0.18, 8, 16, Math.PI * 1.3), M.m2, A, 0, r * 0.5, -r * 0.6); tail.rotation.y = Math.PI / 2;
    for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.025, 8, 6), M.m2, ch, (i - 2) * 0.06, -0.1 - (i % 2) * 0.05, 0.13);
  } else if (f === 'hd') {
    mesh(new THREE.CylinderGeometry(r * 0.95, r * 1.05, r * 0.55, 20), M.m2, A, 0, r * 0.75, 0);
    mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.6, r * 0.06, 24), M.m2, A, 0, r * 0.5, 0);
    for (let i = 0; i < 4; i++) { const pg = mesh(new THREE.PlaneGeometry(0.1, 0.13), M.m1, ch, -0.18 + i * 0.12, -0.2, 0.135); pg.material = M.m1; }
  } else if (f === 'kq') {
    for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(r * 0.3, r * 0.6, 4), M.m2, A, s * r * 0.55, r * 0.95, 0); e.rotation.z = -s * 0.3; }
    const sk = mesh(new THREE.SphereGeometry(0.05, 12, 10), M.m3, hum.j.hips, 0, 0.02, 0.13);
    mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), M.m3, hum.j.hips, 0, 0.05, 0).rotation.x = Math.PI / 2;
  } else if (f === 'nr') {
    const drop = grp(A, 0, r * 1.25, 0);
    mesh(new THREE.SphereGeometry(r * 0.35, 14, 12), M.m3, drop);
    mesh(new THREE.ConeGeometry(r * 0.35, r * 0.6, 14), M.m3, drop, 0, r * 0.4, 0);
    mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 20), M.m3, ch, 0, -0.02, 0).rotation.x = Math.PI / 2;
  } else if (f === 'hustle') {
    mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 24), M.m3, hum.j.hips, 0, 0.06, 0).rotation.x = Math.PI / 2;
    mesh(hairCap(r * 1.05, () => Math.PI * 0.28), M.m2, A);
  } else if (f === 'matte') {
    for (const s of [-1, 1]) { const e = mesh(capsule(r * 0.16, r * 1.5), M.m2, A, s * r * 0.42, r * 1.55, 0); e.rotation.z = -s * 0.2; }
    mesh(new THREE.SphereGeometry(0.06, 10, 8), M.m2, hum.j.hips, 0, 0.0, -0.14);
  }
  hum.root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  return { root: hum.root, hum, j: hum.j, M };
}
function heart(parent, mat, x, y, z, s) {
  const g = grp(parent, x, y, z);
  for (const d of [-1, 1]) mesh(new THREE.SphereGeometry(s * 0.55, 10, 8), mat, g, d * s * 0.42, s * 0.2, 0);
  const c = mesh(new THREE.ConeGeometry(s * 0.78, s * 1.3, 12), mat, g, 0, -s * 0.5, 0); c.rotation.z = Math.PI;
  g.scale.z = 0.6;
  return g;
}

/* ---------------- weapons ---------------- */
const GUN_MATS = {};
function gunMats() {
  if (GUN_MATS.slide) return GUN_MATS;
  Object.assign(GUN_MATS, {
    slide: MAT.std('#2c2d30', 0.34, 0.85),
    frame: MAT.std('#141517', 0.7, 0.05),
    grip: MAT.std('#141517', 0.88, 0.05, { bumpMap: Tex.get('grip'), bumpScale: 0.0008 }),
    steel: MAT.std('#babdc1', 0.22, 1),
    dark: MAT.std('#070707', 0.65, 0.2),
    blued: MAT.std('#23262c', 0.28, 0.9),
    wood: MAT.std('#6b3a1d', 0.55, 0.05, { bumpMap: Tex.get('grip'), bumpScale: 0.0003 }),
    dot: new THREE.MeshBasicMaterial({ color: '#d9ff9c' }),
    red: new THREE.MeshBasicMaterial({ color: '#ff3b2f' }),
    glass: MAT.std('#335', 0.05, 0.6, { transparent: true, opacity: 0.4 })
  });
  return GUN_MATS;
}
function buildPistol() {
  const M = gunMats();
  const g = new THREE.Group();
  const slide = grp(g);
  mesh(roundedBox(0.03, 0.033, 0.19, 0.0045), M.slide, slide, 0, 0.046, -0.072);
  for (let i = 0; i < 7; i++) mesh(new THREE.BoxGeometry(0.0312, 0.022, 0.0017), M.dark, slide, 0, 0.045, 0.006 - i * 0.0043);
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(0.0312, 0.018, 0.0015), M.dark, slide, 0, 0.044, -0.128 - i * 0.004);
  mesh(new THREE.BoxGeometry(0.0016, 0.012, 0.034), M.dark, slide, 0.0152, 0.052, -0.052);
  mesh(new THREE.BoxGeometry(0.009, 0.009, 0.03), M.steel, slide, 0.008, 0.053, -0.052);
  mesh(new THREE.BoxGeometry(0.005, 0.007, 0.008), M.slide, slide, 0, 0.066, -0.158);
  mesh(new THREE.SphereGeometry(0.0014, 8, 6), M.dot, slide, 0, 0.0668, -0.1539);
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.0085, 0.008, 0.009), M.slide, slide, s * 0.0085, 0.066, 0.012); mesh(new THREE.SphereGeometry(0.0013, 8, 6), M.dot, slide, s * 0.0085, 0.067, 0.0168); }
  const brl = mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.012, 18), M.steel, slide, 0, 0.047, -0.168); brl.rotation.x = Math.PI / 2;
  const bore = mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.004, 14), M.dark, slide, 0, 0.047, -0.1735); bore.rotation.x = Math.PI / 2;
  const eng = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.011), new THREE.MeshStandardMaterial({ map: Tex.label('HOWL-17  ·  OAHU', { size: 40, color: '#c9ccd0', font: "'Nunito',sans-serif" }), transparent: true, roughness: 0.4, metalness: 0.6 }));
  eng.position.set(0.0154, 0.043, -0.098); eng.rotation.y = Math.PI / 2; slide.add(eng);
  mesh(roundedBox(0.028, 0.02, 0.17, 0.0035), M.frame, g, 0, 0.022, -0.068);
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.023, 0.004, 0.006), M.frame, g, 0, 0.0105, -0.118 - i * 0.012);
  const tg = mesh(new THREE.TorusGeometry(0.019, 0.0036, 8, 22, Math.PI), M.frame, g, 0, 0.012, -0.036); tg.rotation.set(0, Math.PI / 2, Math.PI);
  const trg = mesh(new THREE.BoxGeometry(0.005, 0.019, 0.006), M.frame, g, 0, 0.004, -0.036); trg.rotation.x = 0.25;
  const grip = mesh(roundedBox(0.031, 0.108, 0.052, 0.009), M.grip, g, 0, -0.036, 0.013); grip.rotation.x = -0.28;
  mesh(roundedBox(0.026, 0.012, 0.022, 0.004), M.frame, g, 0, 0.019, 0.042);
  const mag = mesh(roundedBox(0.032, 0.011, 0.05, 0.0035), M.frame, g, 0, -0.088, 0.028); mag.rotation.x = -0.28;
  mesh(new THREE.BoxGeometry(0.003, 0.005, 0.02), M.slide, g, -0.0155, 0.031, -0.048);
  mesh(new THREE.BoxGeometry(0.003, 0.006, 0.008), M.slide, g, -0.0155, 0.027, -0.085);
  const muzzle = grp(g, 0, 0.047, -0.18);
  return { group: g, slide, mag, muzzle, eject: V3(0.016, 0.055, -0.05), kick: 0.022 };
}
function buildRevolver() {
  const M = gunMats();
  const g = new THREE.Group(); const slide = grp(g);
  const brl = mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.13, 18), M.blued, g, 0, 0.052, -0.115); brl.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.008, 0.008, 0.13), M.blued, g, 0, 0.062, -0.115);
  mesh(new THREE.BoxGeometry(0.014, 0.014, 0.11), M.blued, g, 0, 0.04, -0.12);
  const bore = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 12), M.dark, g, 0, 0.052, -0.181); bore.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.004, 0.01, 0.01), M.blued, g, 0, 0.069, -0.17);
  const cyl = grp(g, 0, 0.043, -0.03);
  const drum = mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.042, 22), M.blued, cyl, 0, 0, 0); drum.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const fl = mesh(new THREE.BoxGeometry(0.004, 0.006, 0.034), M.dark, cyl, Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0); fl.rotation.z = a; }
  mesh(roundedBox(0.024, 0.05, 0.075, 0.006), M.blued, g, 0, 0.033, -0.022);
  const ham = mesh(new THREE.BoxGeometry(0.008, 0.016, 0.012), M.blued, slide, 0, 0.064, 0.016); ham.rotation.x = -0.5;
  const tg = mesh(new THREE.TorusGeometry(0.017, 0.0034, 8, 20, Math.PI), M.blued, g, 0, 0.012, -0.022); tg.rotation.set(0, Math.PI / 2, Math.PI);
  mesh(new THREE.BoxGeometry(0.005, 0.018, 0.006), M.steel, g, 0, 0.005, -0.022).rotation.x = 0.3;
  const grip = mesh(roundedBox(0.03, 0.095, 0.045, 0.012), M.wood, g, 0, -0.03, 0.026); grip.rotation.x = -0.38;
  const muzzle = grp(g, 0, 0.052, -0.185);
  return { group: g, slide, cyl, muzzle, eject: null, kick: 0.004 };
}
function buildSMG() {
  const M = gunMats();
  const g = new THREE.Group(); const slide = grp(g);
  mesh(roundedBox(0.036, 0.05, 0.25, 0.006), M.frame, g, 0, 0.037, -0.07);
  mesh(new THREE.BoxGeometry(0.03, 0.006, 0.2), M.slide, g, 0, 0.065, -0.07);
  for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.032, 0.004, 0.006), M.dark, g, 0, 0.069, -0.15 + i * 0.019);
  const sh = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 16), M.slide, g, 0, 0.037, -0.23); sh.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) { const ring = mesh(new THREE.TorusGeometry(0.0142, 0.0018, 6, 16), M.dark, g, 0, 0.037, -0.205 - i * 0.016); }
  const bore = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 12), M.dark, g, 0, 0.037, -0.271); bore.rotation.x = Math.PI / 2;
  const mag = mesh(roundedBox(0.022, 0.14, 0.032, 0.004), M.slide, g, 0, -0.055, -0.085); mag.rotation.x = 0.12;
  const grip = mesh(roundedBox(0.03, 0.1, 0.048, 0.009), M.grip, g, 0, -0.035, 0.03); grip.rotation.x = -0.25;
  const tg = mesh(new THREE.TorusGeometry(0.018, 0.0035, 8, 20, Math.PI), M.frame, g, 0, 0.012, -0.012); tg.rotation.set(0, Math.PI / 2, Math.PI);
  mesh(new THREE.BoxGeometry(0.005, 0.018, 0.006), M.frame, g, 0, 0.004, -0.012).rotation.x = 0.25;
  const fg = mesh(roundedBox(0.025, 0.07, 0.03, 0.008), M.frame, g, 0, -0.02, -0.165); fg.rotation.x = 0.1;
  const sight = grp(g, 0, 0.085, -0.04);
  mesh(roundedBox(0.026, 0.028, 0.05, 0.006), M.slide, sight, 0, 0, 0);
  const lens = mesh(new THREE.CircleGeometry(0.0095, 16), M.glass, sight, 0, 0.002, 0.0255);
  mesh(new THREE.SphereGeometry(0.0012, 6, 6), M.red, sight, 0, 0.002, -0.02);
  mesh(new THREE.BoxGeometry(0.006, 0.006, 0.006), M.slide, sight, 0.016, 0.004, 0);
  const st = mesh(new THREE.BoxGeometry(0.006, 0.03, 0.17), M.slide, g, -0.024, 0.02, 0.06);
  mesh(new THREE.BoxGeometry(0.0016, 0.012, 0.04), M.dark, slide, 0.0185, 0.045, -0.04);
  const muzzle = grp(g, 0, 0.037, -0.275);
  return { group: g, slide, mag, muzzle, eject: V3(0.019, 0.05, -0.04), kick: 0.012 };
}
function buildShotgun() {
  const M = gunMats();
  const g = new THREE.Group(); const slide = grp(g);
  const b = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.5, 14), M.blued, g, 0, 0.05, -0.28); b.rotation.x = Math.PI / 2;
  const t = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 14), M.blued, g, 0, 0.028, -0.25); t.rotation.x = Math.PI / 2;
  const pump = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.12, 14), M.frame, slide, 0, 0.028, -0.26); pump.rotation.x = Math.PI / 2;
  mesh(roundedBox(0.04, 0.06, 0.16, 0.008), M.blued, g, 0, 0.04, -0.03);
  const stock = mesh(roundedBox(0.035, 0.07, 0.22, 0.012), M.frame, g, 0, 0.0, 0.15); stock.rotation.x = 0.12;
  const muzzle = grp(g, 0, 0.05, -0.53);
  return { group: g, slide, muzzle, eject: null, kick: 0.03 };
}
const WEAPON_BUILD = { pistol: buildPistol, revolver: buildRevolver, smg: buildSMG, shotgun: buildShotgun };
function buildWeapon(id) { const w = (WEAPON_BUILD[id] || buildPistol)(); shadowAll(w.group, true, false); return w; }
/* attach a gun to a humanoid hand so the barrel follows the forearm */
function gunToHand(hum, id, k = 'R') {
  const w = buildWeapon(id);
  const m = new THREE.Matrix4().makeBasis(V3(-1, 0, 0), V3(0, 0, 1), V3(0, 1, 0));
  w.group.quaternion.setFromRotationMatrix(m);
  w.group.position.set(0, -0.07, 0.01);
  w.group.scale.setScalar(1.1);
  hum.j['hand' + k].add(w.group);
  return w;
}

/* ---------------- first-person viewmodel ---------------- */
function buildViewmodel(weaponId, skinHex, sleeveHex) {
  const root = new THREE.Group();
  const holder = grp(root);
  const w = buildWeapon(weaponId);
  holder.add(w.group);
  w.group.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  const skin = MAT.std(skinHex, 0.6), sleeve = MAT.std(sleeveHex, 0.9), cuff = MAT.std(shade(sleeveHex, 0.7), 0.9);
  const isSmg = weaponId === 'smg', isRev = weaponId === 'revolver';
  const gz = isRev ? 0.026 : isSmg ? 0.03 : 0.013;
  // right hand around the grip
  const rh = grp(holder, 0, -0.035, gz); rh.rotation.x = -0.28;
  mesh(roundedBox(0.026, 0.09, 0.066, 0.012), skin, rh, 0.026, -0.004, 0.004);
  for (let i = 0; i < 4; i++) { const f = mesh(capsule(0.0092, 0.03), skin, rh, 0.004, 0.024 - i * 0.021, -0.032); f.rotation.z = Math.PI / 2; }
  const thumb = mesh(capsule(0.0095, 0.045), skin, rh, -0.022, 0.035, -0.012); thumb.rotation.x = Math.PI / 2 + 0.25;
  const idx = mesh(capsule(0.0085, 0.05), skin, holder, 0.019, 0.018, -0.03 - (isSmg ? 0.01 : 0)); idx.rotation.x = Math.PI / 2;
  // left support hand
  const lh = grp(holder, -0.006, -0.045, gz - 0.02); lh.rotation.x = -0.28;
  if (isSmg) { lh.position.set(-0.004, -0.04, -0.17); lh.rotation.x = 0.1; }
  mesh(roundedBox(0.026, 0.085, 0.064, 0.012), skin, lh, -0.03, -0.004, 0.0);
  for (let i = 0; i < 4; i++) { const f = mesh(capsule(0.0095, 0.034), skin, lh, -0.006, 0.02 - i * 0.02, -0.042); f.rotation.z = Math.PI / 2; }
  const lt = mesh(capsule(0.0095, 0.045), skin, lh, -0.024, 0.04, -0.03); lt.rotation.x = Math.PI / 2;
  // forearms and sleeves (from off-screen to wrists)
  const rw = V3(0.03, -0.085, 0.05), re = V3(0.2, -0.27, 0.34);
  limbBetween(holder, re, rw, 0.033, skin);
  limbBetween(holder, re.clone().lerp(rw, -0.6), re.clone().lerp(rw, 0.45), 0.047, sleeve);
  const lw = isSmg ? V3(-0.03, -0.075, -0.14) : V3(-0.034, -0.09, 0.03), le = isSmg ? V3(-0.25, -0.26, 0.12) : V3(-0.2, -0.28, 0.32);
  limbBetween(holder, le, lw, 0.032, skin);
  limbBetween(holder, le.clone().lerp(lw, -0.6), le.clone().lerp(lw, 0.45), 0.046, sleeve);
  const watch = mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), MAT.std('#c9a227', 0.3, 1), holder, -0.075, -0.15, 0.115); watch.lookAt(le);
  // muzzle flash
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.scale.set(0.12, 0.12, 1); w.muzzle.add(flash); flash.position.z = -0.03;
  root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  const base = isSmg ? V3(0.12, -0.115, -0.38) : V3(0.13, -0.105, -0.36);
  holder.position.copy(base);
  return { root, holder, w, flash, base, isSmg };
}
let _flashTex = null;
function flashTex() {
  if (_flashTex) return _flashTex;
  _flashTex = Tex.make(128, 128, (g, w, hh) => {
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 60); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = gr; g.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? 22 : 62; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    g.closePath(); g.fill();
  }, { repeat: false });
  return _flashTex;
}

/* ---------------- loot & props ---------------- */
function makeLootModel(type) {
  const g = new THREE.Group();
  if (type === 'jewelry') {
    mesh(new THREE.BoxGeometry(0.5, 0.03, 0.3), MAT.std('#3a0d1a', 0.95), g, 0, 0.015, 0);
    const gems = ['#e0115f', '#0f52ba', '#50c878', '#ffffff', '#9966cc'];
    for (let i = 0; i < 9; i++) { const gm = mesh(new THREE.OctahedronGeometry(0.03), MAT.std(pick(gems), 0.05, 0.3, { envMapIntensity: 2, transparent: true, opacity: 0.9 }), g, rand(-0.2, 0.2), 0.05, rand(-0.11, 0.11)); gm.rotation.set(rand(0, 3), rand(0, 3), 0); }
    for (let i = 0; i < 5; i++) { const r = mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 16), MAT.std('#e5c15a', 0.2, 1), g, rand(-0.2, 0.2), 0.04, rand(-0.1, 0.1)); r.rotation.x = Math.PI / 2 + rand(-0.4, 0.4); }
  } else if (type === 'cash') {
    const band = MAT.std('#e8e2c8', 0.8), bill = MAT.std('#5d8a4e', 0.85);
    for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) for (let y = 0; y < 2 + ((x + z) % 2); y++) { mesh(new THREE.BoxGeometry(0.16, 0.05, 0.07), bill, g, (x - 1) * 0.17, 0.025 + y * 0.05, (z - 0.5) * 0.08); mesh(new THREE.BoxGeometry(0.03, 0.052, 0.072), band, g, (x - 1) * 0.17, 0.025 + y * 0.05, (z - 0.5) * 0.08); }
  } else if (type === 'gold') {
    const gm = MAT.std('#e5b53a', 0.22, 1);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3 - y; x++) { const b = mesh(new THREE.BoxGeometry(0.1, 0.045, 0.22), gm, g, (x - (2 - y) / 2) * 0.11, 0.023 + y * 0.046, 0); }
  } else if (type === 'lava') {
    const rock = mesh(new THREE.DodecahedronGeometry(0.16, 1), MAT.std('#221a18', 0.9, 0.05, { emissive: '#ff4a12', emissiveIntensity: 0.6, emissiveMap: lavaTex() }), g, 0, 0.17, 0);
    rock.scale.set(1, 0.85, 1.1);
    g.userData.glow = new THREE.PointLight('#ff6a2a', 1.2, 3); g.userData.glow.position.y = 0.2; g.add(g.userData.glow);
  } else if (type === 'art') {
    // painting handled in world (wall-mounted)
  }
  return g;
}
let _lavaTex = null;
function lavaTex() {
  if (_lavaTex) return _lavaTex;
  _lavaTex = Tex.make(256, 128, (g, w, hh) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#ffb050'; g.lineCap = 'round'; for (let i = 0; i < 26; i++) { g.lineWidth = rand(1, 4); g.beginPath(); let x = Math.random() * w, y = Math.random() * hh; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rand(-25, 25); y += rand(-15, 15); g.lineTo(x, y); } g.stroke(); } });
  return _lavaTex;
}
function makeBag(color = '#24262b') {
  const g = new THREE.Group();
  const m = MAT.std(color, 0.9);
  const b = mesh(capsule(0.17, 0.38, 12), m, g, 0, 0.17, 0); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.8);
  const strap = MAT.std('#111', 0.7);
  for (const s of [-1, 1]) { const st = mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI), strap, g, s * 0.12, 0.3, 0); st.rotation.y = Math.PI / 2; }
  mesh(new THREE.BoxGeometry(0.5, 0.012, 0.012), MAT.std('#b9a04a', 0.3, 1), g, 0, 0.34, 0.0);
  return g;
}
function paintingTex(seed) {
  const rr = mulberry32(seed);
  return Tex.make(256, 320, (g, w, hh) => {
    const pal = pick([['#1d3557', '#e63946', '#f1faee', '#a8dadc'], ['#2b2d42', '#ef233c', '#edf2f4', '#8d99ae'], ['#264653', '#e9c46a', '#f4a261', '#2a9d8f'], ['#3d0c45', '#ff8c42', '#ffd166', '#06d6a0']], rr);
    g.fillStyle = pal[0]; g.fillRect(0, 0, w, hh);
    for (let i = 0; i < 18; i++) { g.fillStyle = pal[1 + ((rr() * 3) | 0)]; g.globalAlpha = 0.5 + rr() * 0.5; const t = rr(); if (t < 0.4) { g.beginPath(); g.arc(rr() * w, rr() * hh, 10 + rr() * 60, 0, TAU); g.fill(); } else if (t < 0.7) g.fillRect(rr() * w, rr() * hh, 20 + rr() * 120, 10 + rr() * 80); else { g.beginPath(); g.moveTo(rr() * w, rr() * hh); g.lineTo(rr() * w, rr() * hh); g.lineTo(rr() * w, rr() * hh); g.fill(); } }
    g.globalAlpha = 1;
  }, { repeat: false });
}

/* ---------------- UI icons (2D canvas) ---------------- */
function drawIcon(id, c) {
  const g = c.getContext('2d'), w = c.width, hh = c.height;
  g.clearRect(0, 0, w, hh);
  if (id === 'mask') { if (typeof maskIconInto === 'function') maskIconInto(c); return; }
  g.save(); g.translate(w / 2, hh / 2); const s = Math.min(w, hh) / 100; g.scale(s, s);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const gold = '#e6b95f';
  if (id === 'arrow4' || id === 'arrowL' || id === 'arrowB') {
    // Mysterious: gold and green. Lucky: green glow and a clover on the shaft. Bizarre: violet head, pink stone, pink glow.
    const L = id === 'arrowL', B = id === 'arrowB';
    if (L || B) { const gl = g.createRadialGradient(0, 0, 4, 0, 0, 52); gl.addColorStop(0, L ? 'rgba(110,230,120,0.45)' : 'rgba(255,90,200,0.5)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(-50, -50, 100, 100); }
    g.rotate(-0.7);
    g.strokeStyle = B ? '#4a2a5a' : '#8a6a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(-34, 0); g.lineTo(26, 0); g.stroke();
    g.fillStyle = B ? '#8a4fd8' : gold; g.beginPath(); g.moveTo(44, 0); g.lineTo(22, -14); g.lineTo(27, 0); g.lineTo(22, 14); g.closePath(); g.fill();
    g.strokeStyle = B ? '#2a1040' : '#3d2a14'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = B ? '#ff6fd0' : L ? '#4fe36a' : '#6b8f5b'; g.beginPath(); g.arc(35, 0, B || L ? 3.8 : 3, 0, TAU); g.fill();
    g.fillStyle = B ? '#e7c8ff' : '#c9c1b0'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(-44, -10); g.lineTo(-38, 0); g.lineTo(-44, 10); g.closePath(); g.fill();
    if (L) { g.fillStyle = '#3ec35a'; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(-6 + Math.cos(a) * 4.5, -12 + Math.sin(a) * 4.5, 4.2, 0, TAU); g.fill(); } g.strokeStyle = '#2d8a3e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, -12); g.lineTo(-4, -2); g.stroke(); }
    if (B) { g.strokeStyle = '#ff9ae0'; g.lineWidth = 1.6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-20, s * 6); g.quadraticCurveTo(-8, s * 14, 6, s * 6); g.stroke(); } }
  } else if (id === 'pistol' || id === 'revolver' || id === 'smg') {
    g.fillStyle = '#9da2a9';
    if (id === 'smg') { g.fillRect(-36, -12, 64, 14); g.fillRect(-48, -8, 14, 6); g.fillRect(-8, 2, 9, 26); g.fillRect(14, 2, 11, 20); g.fillRect(-20, -18, 16, 6); }
    else if (id === 'revolver') { g.fillRect(-44, -12, 50, 7); g.fillStyle = '#7d828a'; g.beginPath(); g.ellipse(10, -6, 11, 9, 0, 0, TAU); g.fill(); g.fillStyle = '#6b3a1d'; g.beginPath(); g.moveTo(16, 0); g.lineTo(30, 0); g.lineTo(38, 26); g.lineTo(24, 28); g.closePath(); g.fill(); }
    else { g.fillRect(-36, -14, 62, 14); g.fillStyle = '#6d7178'; g.beginPath(); g.moveTo(12, 0); g.lineTo(26, 0); g.lineTo(32, 30); g.lineTo(16, 30); g.closePath(); g.fill(); g.strokeStyle = '#6d7178'; g.lineWidth = 3; g.beginPath(); g.arc(4, 4, 7, 0, Math.PI); g.stroke(); }
  } else if (id.startsWith('stand:') || id.startsWith('skin:')) {
    const pal = id.startsWith('stand:') ? STANDS[id.slice(6)].pal : STAND_SKINS[id.split(':')[1]].pal;
    const gr = g.createRadialGradient(0, -6, 4, 0, 0, 44); gr.addColorStop(0, pal[2]); gr.addColorStop(0.5, pal[0]); gr.addColorStop(1, pal[1]);
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, -18, 12, 14, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.lineTo(16, 40); g.lineTo(-16, 40); g.closePath(); g.fill();
    g.fillStyle = pal[2]; g.beginPath(); g.ellipse(-5, -19, 3, 2, 0, 0, TAU); g.ellipse(5, -19, 3, 2, 0, 0, TAU); g.fill();
  } else if (id === 'bundle') {
    g.fillStyle = '#6b4a2e'; g.fillRect(-32, -16, 64, 44); g.fillStyle = gold; g.fillRect(-4, -16, 8, 44); g.fillRect(-32, 2, 64, 8);
    g.strokeStyle = gold; g.lineWidth = 4; g.beginPath(); g.ellipse(-10, -24, 10, 7, -0.5, 0, TAU); g.ellipse(10, -24, 10, 7, 0.5, 0, TAU); g.stroke();
  } else if (id === 'soon') {
    g.fillStyle = '#4a4540'; g.font = '900 54px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2);
  }
  g.restore();
}
function iconCanvas(id, w = 120, hh = 70) { const c = document.createElement('canvas'); c.width = w * 2; c.height = hh * 2; c.style.width = w + 'px'; c.style.height = hh + 'px'; drawIcon(id, c); return c; }
