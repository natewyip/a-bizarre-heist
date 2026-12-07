'use strict';
/* =========================================================
   arsenal.js — more guns (pump shotgun, assault rifle, bolt
   sniper with a real scope, Kahuna .50), switching between
   every gun you own (Q / mouse wheel), drive-by shooting with
   your arm out of the window (hold right mouse in a car), and
   callers who drop their phone when you point a gun at them.
   ========================================================= */
Object.assign(WEAPONS, {
  deagle: { id: 'deagle', name: 'Kahuna .50', short: '.50', dmg: 58, rpm: 210, auto: false, mag: 7, reserve: 56, reload: 1.75, spread: 0.004, moveSpread: 0.026, recoil: 0.085, snd: 'deagle' },
  shotgun: { id: 'shotgun', name: 'Kalihi 12 Pump', short: 'Pump', dmg: 17, pellets: 9, cone: 0.05, rpm: 72, auto: false, mag: 6, reserve: 42, reload: 2.5, spread: 0.01, moveSpread: 0.02, recoil: 0.11, snd: 'shotgun', pump: true },
  rifle: { id: 'rifle', name: 'KR-47 Rifle', short: 'KR-47', dmg: 31, rpm: 600, auto: true, mag: 30, reserve: 210, reload: 2.25, spread: 0.0055, moveSpread: 0.034, recoil: 0.021, snd: 'rifle' },
  sniper: { id: 'sniper', name: 'Haleakala .308', short: '.308', dmg: 145, rpm: 44, auto: false, mag: 5, reserve: 35, reload: 3.0, spread: 0.0004, hipSpread: 0.07, moveSpread: 0.05, recoil: 0.16, snd: 'sniper', scope: 4.6, bolt: true }
});
WEAPONS.pistol.short = 'Pistol'; WEAPONS.revolver.short = '.357'; WEAPONS.smg.short = 'SMG';
Object.assign(ITEMS, {
  deagle: { name: 'Kahuna .50', type: 'Gear', slot: 'Weapon', stack: 1, price: 9000, cat: 'gear', desc: 'A gold-trimmed .50 hand cannon. 58 damage, seven rounds, a kick you feel in your teeth.' },
  shotgun: { name: 'Kalihi 12 Pump', type: 'Gear', slot: 'Weapon', stack: 1, price: 14000, cat: 'gear', desc: 'Nine pellets a shell. Devastating up close, useless across the street. Pump it between shots.' },
  rifle: { name: 'KR-47 Rifle', type: 'Gear', slot: 'Weapon', stack: 1, price: 24000, cat: 'gear', desc: 'Fully automatic, 600 rounds a minute, 31 damage a bullet. Hold it steady and it holds a line.' },
  sniper: { name: 'Haleakala .308', type: 'Gear', slot: 'Weapon', stack: 1, price: 38000, cat: 'gear', desc: 'Bolt-action with a 4.6x scope. Hold right mouse to look through it. 145 damage, wild from the hip.' }
});
SOON.gear = ['Throwables', 'Grenades and smoke are coming in a future update.'];

/* ---------------- shared: the ground under a point ---------------- */
function worldGroundY(x, z, yMax = 1e9) {
  const W = World.cur; if (!W) return 0;
  let g = Phys.base(x, z);
  const list = W.grid ? W.grid.near(x, z, 0.6) : W.boxes;
  for (const b of list) { if (b.car || b.max.y > yMax + 0.05) continue; if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y > g) g = b.max.y; }
  return g;
}

/* ---------------- sounds ---------------- */
(function patchShotSounds() {
  const base = Sfx.shot.bind(Sfx);
  Sfx.shot = function (kind = 'pistol', pos) {
    const k = this.distGain(pos);
    if (kind === 'rifle') {
      this.noise({ type: 'lowpass', freq: 3600, sweep: 520, gain: 0.8 * k, dur: 0.15 });
      this.tone({ freq: 115, to: 42, gain: 0.55 * k, dur: 0.1 });
      this.noise({ type: 'highpass', freq: 5600, gain: 0.26 * k, dur: 0.035 });
    } else if (kind === 'sniper') {
      this.noise({ type: 'lowpass', freq: 2400, sweep: 220, gain: 1.15 * k, dur: 0.5 });
      this.tone({ freq: 82, to: 26, gain: 0.95 * k, dur: 0.4 });
      this.noise({ type: 'highpass', freq: 6800, gain: 0.38 * k, dur: 0.05 });
      this.noise({ type: 'lowpass', freq: 800, gain: 0.22 * k, dur: 0.7, delay: 0.32 });
    } else if (kind === 'deagle') {
      this.noise({ type: 'lowpass', freq: 2300, sweep: 260, gain: 1.05 * k, dur: 0.36 });
      this.tone({ freq: 88, to: 30, gain: 0.85 * k, dur: 0.26 });
      this.noise({ type: 'highpass', freq: 5200, gain: 0.3 * k, dur: 0.05 });
    } else base(kind, pos);
    // outdoors every shot rolls off the buildings
    const W = World.cur;
    if (W && W.kind === 'oahu') this.noise({ type: 'lowpass', freq: kind === 'sniper' ? 700 : 1100, gain: (kind === 'smg' || kind === 'rifle' ? 0.08 : 0.15) * k, dur: 0.6, delay: rand(0.16, 0.3) });
  };
  Sfx.pump = function () { this.noise({ type: 'bandpass', freq: 900, q: 2, gain: 0.35, dur: 0.07 }); this.noise({ type: 'bandpass', freq: 1500, q: 2, gain: 0.35, dur: 0.07, delay: 0.16 }); };
  Sfx.bolt = function () { this.noise({ type: 'bandpass', freq: 2200, q: 3, gain: 0.28, dur: 0.05 }); this.noise({ type: 'bandpass', freq: 1400, q: 3, gain: 0.3, dur: 0.06, delay: 0.22 }); this.tone({ freq: 900, type: 'square', gain: 0.03, dur: 0.02, delay: 0.42 }); };
})();

/* ---------------- gun models ---------------- */
function arsenalMats() {
  const M = gunMats();
  if (!M.poly) Object.assign(M, {
    poly: MAT.std('#1c1d1f', 0.78, 0.05, { bumpMap: Tex.get('grip'), bumpScale: 0.0005 }),
    walnut: MAT.std('#5a2f16', 0.5, 0.05, { bumpMap: Tex.get('grip'), bumpScale: 0.0002 }),
    goldT: MAT.std('#d4a63a', 0.25, 1),
    chromeG: MAT.std('#d9dde2', 0.16, 1),
    shell: MAT.std('#b8262a', 0.55, 0.1), brass: MAT.std('#c9a04a', 0.3, 1),
    lens: MAT.std('#173a55', 0.02, 0.9, { envMapIntensity: 2 })
  });
  return M;
}
function buildDeagle() {
  const M = arsenalMats(), g = new THREE.Group(), slide = grp(g);
  mesh(roundedBox(0.034, 0.042, 0.25, 0.005), M.chromeG, slide, 0, 0.05, -0.085);
  for (let i = 0; i < 8; i++) mesh(new THREE.BoxGeometry(0.0352, 0.026, 0.0018), M.dark, slide, 0, 0.05, 0.018 - i * 0.0045);
  // the triangular barrel top and its gold flutes
  const tri = mesh(new THREE.CylinderGeometry(0.0001, 0.019, 0.17, 3), M.chromeG, slide, 0, 0.074, -0.12); tri.rotation.x = Math.PI / 2; tri.rotation.y = Math.PI; tri.scale.set(1, 1, 0.55);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.002, 0.006, 0.15), M.goldT, slide, s * 0.0172, 0.058, -0.12);
  mesh(new THREE.BoxGeometry(0.006, 0.01, 0.01), M.slide, slide, 0, 0.082, -0.2); mesh(new THREE.SphereGeometry(0.0014, 8, 6), M.dot, slide, 0, 0.087, -0.196);
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.009, 0.009, 0.01), M.slide, slide, s * 0.009, 0.075, 0.025); mesh(new THREE.SphereGeometry(0.0013, 8, 6), M.dot, slide, s * 0.009, 0.077, 0.0305); }
  const brl = mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.012, 18), M.chromeG, slide, 0, 0.05, -0.208); brl.rotation.x = Math.PI / 2;
  const bore = mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.004, 14), M.dark, slide, 0, 0.05, -0.2145); bore.rotation.x = Math.PI / 2;
  const eng = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.012), new THREE.MeshStandardMaterial({ map: Tex.label('KAHUNA .50  ·  AE', { size: 40, color: '#2a2520', font: "'Nunito',sans-serif" }), transparent: true, roughness: 0.4, metalness: 0.6 }));
  eng.position.set(0.0178, 0.047, -0.1); eng.rotation.y = Math.PI / 2; slide.add(eng);
  mesh(roundedBox(0.031, 0.024, 0.2, 0.004), M.chromeG, g, 0, 0.022, -0.075);
  const tg = mesh(new THREE.TorusGeometry(0.021, 0.004, 8, 22, Math.PI), M.chromeG, g, 0, 0.011, -0.03); tg.rotation.set(0, Math.PI / 2, Math.PI);
  const trg = mesh(new THREE.BoxGeometry(0.006, 0.02, 0.006), M.goldT, g, 0, 0.003, -0.03); trg.rotation.x = 0.25;
  const grip = mesh(roundedBox(0.035, 0.118, 0.06, 0.011), M.walnut, g, 0, -0.04, 0.02); grip.rotation.x = -0.26;
  for (const s of [-1, 1]) { const md = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 16), M.goldT, g, s * 0.0185, -0.035, 0.018); md.rotation.z = Math.PI / 2; }
  const mag = mesh(roundedBox(0.036, 0.012, 0.058, 0.004), M.chromeG, g, 0, -0.097, 0.037); mag.rotation.x = -0.26;
  const ham = mesh(new THREE.BoxGeometry(0.009, 0.016, 0.012), M.slide, slide, 0, 0.066, 0.045); ham.rotation.x = -0.6;
  const muzzle = grp(g, 0, 0.05, -0.22);
  return { group: g, slide, mag, muzzle, eject: V3(0.018, 0.06, -0.05), kick: 0.03 };
}
function buildShotgun2() {
  const M = arsenalMats(), g = new THREE.Group(), slide = grp(g);
  const b = mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.52, 18), M.blued, g, 0, 0.056, -0.33); b.rotation.x = Math.PI / 2;
  const bore = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 14), M.dark, g, 0, 0.056, -0.591); bore.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.006, 0.004, 0.48), M.blued, g, 0, 0.069, -0.33);                       // vent rib
  mesh(new THREE.SphereGeometry(0.0028, 8, 6), M.brass, g, 0, 0.073, -0.585);                           // bead
  const t = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.44, 16), M.blued, g, 0, 0.03, -0.3); t.rotation.x = Math.PI / 2;
  const cap = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 16), M.chromeG, g, 0, 0.03, -0.525); cap.rotation.x = Math.PI / 2;
  // the pump: ribbed walnut
  const pump = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 18), M.walnut, slide, 0, 0.03, -0.27); pump.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const r = mesh(new THREE.TorusGeometry(0.0192, 0.0016, 5, 18), M.dark, slide, 0, 0.03, -0.215 - i * 0.015); }
  // receiver with loading port and a shell carrier on its side
  mesh(roundedBox(0.042, 0.066, 0.18, 0.008), M.blued, g, 0, 0.044, -0.035);
  mesh(new THREE.BoxGeometry(0.002, 0.026, 0.07), M.dark, g, 0.0215, 0.046, -0.05);
  const car = grp(g, -0.023, 0.046, -0.04);
  mesh(new THREE.BoxGeometry(0.006, 0.03, 0.09), M.poly, car);
  for (let i = 0; i < 4; i++) { const s = mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.03, 12), M.shell, car, -0.009, 0, -0.03 + i * 0.02); const h0 = mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.008, 12), M.brass, car, -0.009, -0.016, -0.03 + i * 0.02); }
  const tg = mesh(new THREE.TorusGeometry(0.02, 0.004, 8, 22, Math.PI), M.blued, g, 0, 0.01, 0.02); tg.rotation.set(0, Math.PI / 2, Math.PI);
  mesh(new THREE.BoxGeometry(0.006, 0.02, 0.006), M.chromeG, g, 0, 0.002, 0.02).rotation.x = 0.25;
  // stock: a walnut pistol-grip stock with a rubber butt pad
  const neck = mesh(roundedBox(0.036, 0.06, 0.09, 0.012), M.walnut, g, 0, 0.012, 0.09); neck.rotation.x = 0.35;
  const stock = mesh(roundedBox(0.038, 0.075, 0.2, 0.014), M.walnut, g, 0, 0.005, 0.22); stock.rotation.x = 0.1;
  mesh(roundedBox(0.04, 0.085, 0.018, 0.006), M.dark, g, 0, -0.006, 0.325).rotation.x = 0.1;
  const muzzle = grp(g, 0, 0.056, -0.6);
  return { group: g, slide, pump: slide, muzzle, eject: V3(0.024, 0.05, -0.05), kick: 0.03 };
}
function buildRifle() {
  const M = arsenalMats(), g = new THREE.Group(), slide = grp(g);
  // receiver and dust cover
  mesh(roundedBox(0.04, 0.056, 0.27, 0.006), M.blued, g, 0, 0.04, -0.05);
  mesh(roundedBox(0.036, 0.02, 0.22, 0.008), M.slide, slide, 0, 0.074, -0.03);
  for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.037, 0.004, 0.004), M.dark, slide, 0, 0.084, 0.05 - i * 0.012);
  const ch = mesh(new THREE.BoxGeometry(0.012, 0.012, 0.02), M.blued, slide, 0.022, 0.065, 0.02);                // charging handle
  // barrel, gas tube, muzzle brake
  const brl = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.36, 16), M.blued, g, 0, 0.045, -0.36); brl.rotation.x = Math.PI / 2;
  const gt = mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.2, 12), M.blued, g, 0, 0.068, -0.27); gt.rotation.x = Math.PI / 2;
  const mb = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 14), M.slide, g, 0, 0.045, -0.555); mb.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.004, 0.006, 0.006), M.dark, g, s * 0.0115, 0.045, -0.54 - i * 0.012);
  const bore = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12), M.dark, g, 0, 0.045, -0.581); bore.rotation.x = Math.PI / 2;
  // wooden handguard and the front sight tower
  mesh(roundedBox(0.048, 0.046, 0.17, 0.014), M.walnut, g, 0, 0.04, -0.27);
  mesh(roundedBox(0.04, 0.03, 0.14, 0.01), M.walnut, g, 0, 0.071, -0.27);
  const fs = mesh(new THREE.BoxGeometry(0.01, 0.04, 0.012), M.blued, g, 0, 0.07, -0.49); mesh(new THREE.BoxGeometry(0.003, 0.016, 0.003), M.dark, g, 0, 0.096, -0.49);
  mesh(new THREE.BoxGeometry(0.03, 0.012, 0.02), M.blued, g, 0, 0.087, -0.15);                               // rear sight block
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.004, 0.012, 0.006), M.dark, g, s * 0.008, 0.097, -0.15);
  // the curved magazine
  const mg = grp(g, 0, 0.012, -0.08); let y = 0, z = 0;
  for (let i = 0; i < 6; i++) { const seg = mesh(roundedBox(0.03, 0.03, 0.05, 0.004), M.slide, mg, 0, y, z); seg.rotation.x = i * 0.1; y -= 0.026; z -= 0.004 * i; for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.002, 0.018, 0.034), M.dark, seg, s * 0.0155, 0, 0); }
  // grip, trigger, stock
  const grip = mesh(roundedBox(0.032, 0.1, 0.045, 0.009), M.poly, g, 0, -0.032, 0.07); grip.rotation.x = -0.3;
  const tg = mesh(new THREE.TorusGeometry(0.019, 0.0035, 8, 20, Math.PI), M.blued, g, 0, 0.012, 0.03); tg.rotation.set(0, Math.PI / 2, Math.PI);
  mesh(new THREE.BoxGeometry(0.005, 0.018, 0.006), M.blued, g, 0, 0.004, 0.03).rotation.x = 0.25;
  const stock = mesh(roundedBox(0.038, 0.07, 0.25, 0.012), M.walnut, g, 0, 0.022, 0.21); stock.rotation.x = 0.13;
  mesh(roundedBox(0.04, 0.08, 0.014, 0.005), M.blued, g, 0, 0.007, 0.33).rotation.x = 0.13;
  const muzzle = grp(g, 0, 0.045, -0.585);
  return { group: g, slide, mag: mg, muzzle, eject: V3(0.022, 0.07, -0.02), kick: 0.014, sightY: 0.093 };
}
function buildSniper() {
  const M = arsenalMats(), g = new THREE.Group(), slide = grp(g);
  const brl = mesh(new THREE.CylinderGeometry(0.0095, 0.0075, 0.56, 16), M.blued, g, 0, 0.046, -0.42); brl.rotation.x = Math.PI / 2;
  const sup = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 16), M.slide, g, 0, 0.046, -0.72); sup.rotation.x = Math.PI / 2;
  const bore = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 12), M.dark, g, 0, 0.046, -0.756); bore.rotation.x = Math.PI / 2;
  // receiver and the bolt
  const rc = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.22, 18), M.blued, g, 0, 0.05, -0.04); rc.rotation.x = Math.PI / 2;
  const bolt = grp(slide, 0.024, 0.052, 0.03);
  mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 8), M.chromeG, bolt, 0.012, 0, 0).rotation.z = Math.PI / 2;
  mesh(new THREE.SphereGeometry(0.008, 12, 10), M.chromeG, bolt, 0.034, -0.004, 0);
  // the scope: tube, bells, turrets, lenses
  const sc = grp(g, 0, 0.098, -0.06);
  const tube = mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.2, 18), M.frame, sc); tube.rotation.x = Math.PI / 2;
  const ob = mesh(new THREE.CylinderGeometry(0.022, 0.0135, 0.07, 20), M.frame, sc, 0, 0, -0.13); ob.rotation.x = -Math.PI / 2;
  const ey = mesh(new THREE.CylinderGeometry(0.018, 0.0135, 0.05, 20), M.frame, sc, 0, 0, 0.12); ey.rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.02, 20), M.lens, sc, 0, 0, -0.166).rotation.y = Math.PI;
  mesh(new THREE.CircleGeometry(0.016, 20), M.lens, sc, 0, 0, 0.146);
  mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 12), M.frame, sc, 0, 0.018, -0.01);
  const wt = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 12), M.frame, sc, 0.018, 0, -0.01); wt.rotation.z = Math.PI / 2;
  for (const z of [-0.06, 0.05]) { mesh(new THREE.BoxGeometry(0.03, 0.03, 0.014), M.blued, g, 0, 0.078, -0.06 + z); }
  // a stock with a cheek rest, grip and a short magazine
  mesh(roundedBox(0.04, 0.05, 0.3, 0.01), M.poly, g, 0, 0.026, -0.2);
  const grip = mesh(roundedBox(0.034, 0.1, 0.05, 0.01), M.poly, g, 0, -0.035, 0.1); grip.rotation.x = -0.22;
  const st = mesh(roundedBox(0.04, 0.08, 0.26, 0.012), M.poly, g, 0, 0.018, 0.27);
  mesh(roundedBox(0.036, 0.03, 0.14, 0.008), M.poly, g, 0, 0.068, 0.25);
  mesh(roundedBox(0.042, 0.09, 0.016, 0.006), M.dark, g, 0, 0.018, 0.405);
  const mag = mesh(roundedBox(0.03, 0.05, 0.07, 0.004), M.slide, g, 0, -0.012, -0.02);
  const tg = mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 20, Math.PI), M.blued, g, 0, 0.0, 0.055); tg.rotation.set(0, Math.PI / 2, Math.PI);
  // a folded bipod under the fore-end
  for (const s of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.16, 6), M.blued, g, s * 0.012, 0.004, -0.39); l.rotation.x = Math.PI / 2; }
  const muzzle = grp(g, 0, 0.046, -0.76);
  return { group: g, slide, bolt, mag, muzzle, eject: V3(0.022, 0.06, 0.0), kick: 0.02, sightY: 0.098 };
}
Object.assign(WEAPON_BUILD, { deagle: buildDeagle, shotgun: buildShotgun2, rifle: buildRifle, sniper: buildSniper });

/* ---------------- first-person view for long guns ---------------- */
const LONG_VM = {
  rifle: { grip: 0.075, fore: -0.27, foreY: 0.018, base: V3(0.115, -0.128, -0.3), ads: V3(0, -0.093, -0.27) },
  shotgun: { grip: 0.03, fore: -0.27, foreY: 0.012, base: V3(0.115, -0.13, -0.3), ads: V3(0, -0.071, -0.27) },
  sniper: { grip: 0.1, fore: -0.3, foreY: 0.006, base: V3(0.115, -0.13, -0.29), ads: V3(0, -0.098, -0.24) }
};
function buildLongVM(wid, skinHex, sleeveHex) {
  const L = LONG_VM[wid];
  const root = new THREE.Group(), holder = grp(root);
  const w = buildWeapon(wid); holder.add(w.group);
  const skin = MAT.std(skinHex, 0.6), sleeve = MAT.std(sleeveHex, 0.9);
  // right hand around the pistol grip
  const rh = grp(holder, 0, -0.035, L.grip); rh.rotation.x = -0.3;
  mesh(roundedBox(0.026, 0.09, 0.066, 0.012), skin, rh, 0.026, -0.004, 0.004);
  for (let i = 0; i < 4; i++) { const f = mesh(capsule(0.0092, 0.03), skin, rh, 0.004, 0.024 - i * 0.021, -0.032); f.rotation.z = Math.PI / 2; }
  const thumb = mesh(capsule(0.0095, 0.045), skin, rh, -0.022, 0.035, -0.012); thumb.rotation.x = Math.PI / 2 + 0.25;
  const idx = mesh(capsule(0.0085, 0.05), skin, holder, 0.019, 0.016, L.grip - 0.05); idx.rotation.x = Math.PI / 2;
  // left hand cupping the fore-end from below, fingers curled up the far side
  const lh = grp(holder, 0, L.foreY - 0.03, L.fore);
  mesh(roundedBox(0.06, 0.024, 0.085, 0.01), skin, lh, -0.004, -0.006, 0);
  for (let i = 0; i < 4; i++) { const f = mesh(capsule(0.0088, 0.034), skin, lh, -0.03, 0.02, -0.03 + i * 0.019); f.rotation.z = 0.25; }
  const lt = mesh(capsule(0.009, 0.04), skin, lh, 0.028, 0.016, 0.01); lt.rotation.set(0.2, 0, -0.3);
  // forearms and sleeves
  const rw = V3(0.03, -0.09, L.grip + 0.04), re = V3(0.2, -0.28, L.grip + 0.33);
  limbBetween(holder, re, rw, 0.033, skin);
  limbBetween(holder, re.clone().lerp(rw, -0.6), re.clone().lerp(rw, 0.45), 0.047, sleeve);
  const lw = V3(-0.012, L.foreY - 0.05, L.fore + 0.045), le = V3(-0.2, -0.27, L.fore + 0.3);
  limbBetween(holder, le, lw, 0.032, skin);
  limbBetween(holder, le.clone().lerp(lw, -0.6), le.clone().lerp(lw, 0.45), 0.046, sleeve);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.scale.set(wid === 'shotgun' ? 0.2 : 0.15, wid === 'shotgun' ? 0.2 : 0.15, 1); w.muzzle.add(flash); flash.position.z = -0.03;
  root.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  holder.position.copy(L.base);
  return { root, holder, w, flash, base: L.base.clone(), isSmg: false, long: true, adsAt: L.ads.clone() };
}
(function patchViewmodel() {
  const base = buildViewmodel;
  buildViewmodel = function (wid, skin, sleeve) {
    if (typeof vmSleeveColor === 'function') sleeve = vmSleeveColor(sleeve);
    if (LONG_VM[wid]) return buildLongVM(wid, skin, sleeve);
    const vm = base(wid, skin, sleeve);
    if (wid === 'deagle') { vm.adsAt = V3(0, -0.087, -0.3); vm.flash.scale.set(0.16, 0.16, 1); }
    return vm;
  };
})();

/* ---------------- icons (canvas silhouettes) ---------------- */
(function patchIcons() {
  const base = drawIcon;
  drawIcon = function (id, c) {
    if (!['deagle', 'shotgun', 'rifle', 'sniper'].includes(id)) return base(id, c);
    const g = c.getContext('2d'), w = c.width, hh = c.height;
    g.clearRect(0, 0, w, hh);
    g.save(); g.translate(w / 2, hh / 2); const s = Math.min(w / 120, hh / 70) * 1.15; g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
    const steel = '#9da2a9', dark = '#6d7178', wood = '#7a4422', gold = '#e6b95f';
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    if (id === 'deagle') {
      poly([[-38, -16], [28, -16], [28, -2], [-38, -2]], '#c8ccd2'); g.fillStyle = gold; g.fillRect(-36, -11, 60, 2);
      poly([[10, -2], [26, -2], [33, 26], [16, 28]], wood); g.strokeStyle = dark; g.lineWidth = 3; g.beginPath(); g.arc(3, 3, 7, 0, Math.PI); g.stroke();
    } else if (id === 'shotgun') {
      poly([[-56, -10], [8, -10], [8, -5], [-56, -5]], dark); poly([[-50, -4], [-2, -4], [-2, 0], [-50, 0]], steel);
      poly([[-38, -6], [-18, -6], [-18, 2], [-38, 2]], wood); poly([[0, -12], [22, -12], [22, 2], [0, 2]], dark);
      poly([[18, -10], [56, -6], [58, 12], [44, 12], [20, 4]], wood);
    } else if (id === 'rifle') {
      poly([[-58, -8], [-20, -8], [-20, -4], [-58, -4]], dark); poly([[-36, -12], [-14, -12], [-14, 0], [-36, 0]], wood);
      poly([[-14, -13], [24, -13], [24, 1], [-14, 1]], steel); poly([[-6, 1], [6, 1], [2, 22], [-10, 20]], dark);
      poly([[12, 1], [22, 1], [24, 16], [14, 18]], '#2a2a2a'); poly([[22, -11], [58, -6], [58, 9], [24, 2]], wood);
    } else {
      poly([[-62, -6], [-8, -6], [-8, -3], [-62, -3]], dark); poly([[-30, -20], [12, -20], [12, -13], [-30, -13]], '#2b2d31');
      g.fillStyle = '#5a8fb8'; g.beginPath(); g.ellipse(-31, -16.5, 2, 4, 0, 0, TAU); g.fill();
      poly([[-12, -9], [20, -9], [20, 2], [-12, 2]], '#3a3c40'); poly([[16, -9], [58, -6], [60, 10], [46, 10], [22, 6], [14, 14], [6, 14], [12, 2]], '#3a3c40');
    }
    g.restore();
  };
})();
(function patchHotbar() {
  const base = HUD.hotbar.bind(HUD);
  HUD.hotbar = function () {
    base();
    const P = Player; if (!P.gun || StandCtl.summoned) return;
    const q = $('#hotbar .slot .q'); if (q) q.textContent = P.gun.def.short || P.gun.def.name;
    const n = Arsenal.ownedGuns().length;
    if (n > 1) $('#hotbar').append(h('div', { class: 'box slot' }, h('span', { class: 'k' }, 'Q'), h('span', { style: 'font-size:11px;font-weight:900;color:var(--gold)' }, `${n} GUNS`), h('span', { class: 'q' }, 'Switch')));
  };
})();

/* ---------------- switching, firing, scope ---------------- */
const Arsenal = {
  ammo: {}, wheel: 0, reloadMul: 1,
  ownedGuns() { const s = Save.data; const list = ((s && s.owned && s.owned.gear) || []).filter(id => WEAPONS[id]); if (!list.includes('pistol')) list.unshift('pistol'); return list; },
  defFor(wid) { const d = WEAPONS[wid] || WEAPONS.pistol; return this.reloadMul === 1 ? d : Object.assign({}, d, { reload: d.reload * this.reloadMul }); },
  makeGun(wid) { const a = this.ammo[wid], d = this.defFor(wid); return { def: d, mag: a ? a.mag : d.mag, reserve: a ? a.reserve : d.reserve, cd: 0.25 }; },
  cycle(dir) {
    const P = Player; if (!P.gun) return;
    const list = this.ownedGuns(); if (list.length < 2) { UI.toast('Buy more guns from Charming Man to switch between them.', '', 1800); return; }
    let i = list.indexOf(P.gun.def.id); if (i < 0) i = 0;
    this.equip(list[(i + dir + list.length) % list.length]);
  },
  equip(wid) {
    const P = Player, cur = P.gun;
    if (cur) this.ammo[cur.def.id] = { mag: cur.mag, reserve: cur.reserve };
    P.gun = this.makeGun(wid);
    if (P.vm) R.vmCam.remove(P.vm.root);
    const ap = resolveAp(Save.data.ap);
    P.vm = buildViewmodel(wid, ap.skin, PLAYER_OUTFIT.shirt); R.vmCam.add(P.vm.root);
    P.vm.root.visible = P.slot === 1; P.drawT = 0; P.reloadT = 0; P.endAds(); this.scope(false);
    if (Save.data.eq.weapon !== wid) { Save.data.eq.weapon = wid; Save.write(); }
    Sfx.noise({ type: 'bandpass', freq: 1500, q: 2, gain: 0.25, dur: 0.12 });
    HUD.hotbar();
    if (P.slot !== 1) P.selectSlot(1);
  },
  scopeEl: null, scoped: false,
  scope(on) {
    on = !!on;   // a gun without a scope gives undefined here, and toggle('on', undefined) would flip the overlay on
    if (on === this.scoped) return; this.scoped = on;
    if (!this.scopeEl) {
      this.scopeEl = h('div', { id: 'scopeOv' }, h('i', { class: 'h' }), h('i', { class: 'v' }), h('i', { class: 'd' }));
      document.head.append(h('style', {}, `#scopeOv{position:fixed;inset:0;pointer-events:none;z-index:9;display:none;background:radial-gradient(circle at 50% 50%,transparent 0,transparent calc(min(42vw,42vh) - 2px),#000 min(42vw,42vh))}
#scopeOv.on{display:block}
#scopeOv:before{content:'';position:absolute;left:50%;top:50%;width:calc(min(84vw,84vh));height:calc(min(84vw,84vh));transform:translate(-50%,-50%);border-radius:50%;box-shadow:inset 0 0 60px 18px #000c,inset 0 0 0 3px #111}
#scopeOv i{position:absolute;background:#0b0b0b}
#scopeOv .h{left:0;right:0;top:50%;height:2px;transform:translateY(-50%)}
#scopeOv .v{top:0;bottom:0;left:50%;width:2px;transform:translateX(-50%)}
#scopeOv .d{left:50%;top:50%;width:5px;height:5px;border-radius:50%;background:#d3302a;transform:translate(-50%,-50%);box-shadow:0 0 4px #ff4a3a}
#scopeOv .h:after,#scopeOv .v:after{content:'';position:absolute;background:#0b0b0b}`));
      document.body.append(this.scopeEl);
    }
    this.scopeEl.classList.toggle('on', on);
    if (Player.vm) Player.vm.holder.visible = !on;
    if (on) Sfx.noise({ type: 'bandpass', freq: 2600, q: 4, gain: 0.08, dur: 0.05 });
  }
};
addEventListener('wheel', e => { if (Game.fps && Player.enabled) Arsenal.wheel += Math.sign(e.deltaY); }, { passive: true });

(function patchPlayer() {
  const P = Player;
  const baseLoad = P.loadout.bind(P);
  P.loadout = function (opts = {}) {
    Arsenal.ammo = {}; Arsenal.scope(false);
    baseLoad(opts);
    if (this.gun) { const wid = this.gun.def.id; this.gun.def = Arsenal.defFor(wid); }
  };
  const baseUpd = P.update.bind(P);
  P.update = function (dt) {
    // look slower through a scope
    if (Arsenal.scoped) { Input.mouse.dx *= 0.28; Input.mouse.dy *= 0.28; }
    baseUpd(dt);
  };
  const baseUW = P.updateWeapon.bind(P);
  P.updateWeapon = function (dt, speed) {
    const control = this.enabled && !this.out && this.canShoot && !this.downed;
    if (control && this.gun && !StandCtl.summoned) {
      let d = 0;
      if (Input.pressed('KeyQ')) d = 1;
      if (Arsenal.wheel) { d = Arsenal.wheel > 0 ? 1 : -1; }
      Arsenal.wheel = 0;
      if (d && (this.slot === 1 || Input.pressed('KeyQ'))) Arsenal.cycle(d);
    } else Arsenal.wheel = 0;
    baseUW(dt, speed);
    const g = this.gun, vm = this.vm;
    if (!g || !vm) { Arsenal.scope(false); return; }
    const D = g.def;
    // the sniper: past three quarters of the way up, you're looking down the scope
    const sc = this.slot === 1 && !!D.scope && this.ads > 0.82;
    Arsenal.scope(sc);
    if (sc && this.adsFov0 != null) { const f = this.adsFov0 / D.scope; if (Math.abs(R.camera.fov - f) > 0.02) R.setFov(f); }
    // pump / bolt action between shots
    if (this.slot === 1 && (D.pump || D.bolt) && vm.w) {
      const since = (60 / D.rpm) - g.cd, cyc = clamp(since / (60 / D.rpm * 0.8), 0, 1), k = g._cyc ? Math.sin(cyc * Math.PI) : 0;
      if (g._cyc && cyc >= 1) g._cyc = false;
      if (D.pump && vm.w.pump) vm.w.pump.position.z = k * 0.07;
      if (D.bolt && vm.w.bolt) { vm.w.bolt.position.z = 0.03 + k * 0.06; vm.w.bolt.rotation.z = -k * 1.2; }
      if (g._cycSnd && since > 0.18) { g._cycSnd = false; if (D.pump) Sfx.pump(); else Sfx.bolt(); if (typeof Realism !== 'undefined') Realism.casing(this, D); }
    }
  };
  P.fire = function () {
    const g = this.gun, D = g.def;
    if (g.mag <= 0) { Sfx.empty(); g.cd = 0.25; this.reload(); return; }
    g.mag--; g.cd = 60 / D.rpm; this.shots++;
    Sfx.shot(D.snd);
    this.recoilT = 1;
    const vm = this.vm; vm.flash.material.opacity = 1; vm.flash.material.rotation = Math.random() * TAU; vm.flash.scale.setScalar(rand(0.1, 0.15) * (D.pellets ? 1.5 : D.scope ? 1.3 : 1));
    if (vm.w.cyl) vm.w.cyl._target = (vm.w.cyl._target || 0) + TAU / 6;
    if (D.pump || D.bolt) { g._cyc = true; g._cycSnd = true; }
    else { if (vm.w.eject) FX.shell(); if (typeof Realism !== 'undefined') Realism.casing(this, D); }
    const mw = this.muzzleWorld(); FX.muzzle(mw, D.pellets ? '#ffc070' : '#ffb35c');
    if (typeof Realism !== 'undefined') Realism.muzzleSmoke(mw, D);
    const moving = Math.hypot(this.vel.x, this.vel.z) > 1;
    let sp = (D.spread + (moving ? D.moveSpread * (1 - 0.5 * this.ads) : 0) + (this.onGround ? 0 : 0.03)) * (1 - 0.65 * this.ads);
    if (D.scope) sp = Arsenal.scoped ? D.spread + (moving ? 0.01 : 0) : D.hipSpread;
    const n = D.pellets || 1, eye = R.camera.position.clone(), f = this.forward();
    for (let i = 0; i < n; i++) {
      const c = D.pellets ? D.cone * (1 - 0.3 * this.ads) : sp;
      const dir = f.clone().add(V3(rand(-c, c), rand(-c, c), rand(-c, c))).normalize();
      Combat.playerShot(eye.clone(), dir, D.dmg * this.dmgMul, mw);
    }
    const rk = 1 - 0.4 * this.ads;
    this.pitch += D.recoil * 0.45 * rk; this.kick += D.recoil * 0.5 * rk; this.yaw += rand(-1, 1) * D.recoil * 0.15 * rk;
    if (g.mag <= 0) setTimeout(() => this.reload(), 250);
    if (this.mode && this.mode.onNoise) this.mode.onNoise(this.pos, 'shot');
  };
})();

/* ---------------- drive-by: right mouse sticks your arm out of the window ---------------- */
const DriveBy = {
  on: false, k: 0, yaw: 0, pitch: 0, arm: null, armCar: null, cd: 0, scareT: 0, recoil: 0,
  buildArm(c) {
    const wid = Player.gun.def.id, ap = resolveAp(Save.data.ap);
    const skin = MAT.std(ap.skin, 0.6), sleeve = MAT.std(typeof vmSleeveColor === 'function' ? vmSleeveColor(PLAYER_OUTFIT.shirt) : PLAYER_OUTFIT.shirt, 0.9);
    const g = new THREE.Group();
    limbBetween(g, V3(0, 0, 0), V3(0, -0.015, 0.29), 0.05, sleeve);
    limbBetween(g, V3(0, -0.015, 0.29), V3(0, 0, 0.54), 0.04, skin);
    mesh(roundedBox(0.05, 0.085, 0.09, 0.02), skin, g, 0, -0.012, 0.58);
    const w = buildWeapon(wid);
    w.group.rotation.y = Math.PI; w.group.position.set(0, 0.02, 0.585); w.group.scale.setScalar(1.05); g.add(w.group);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    flash.scale.set(0.3, 0.3, 1); w.muzzle.add(flash); flash.position.z = -0.05;
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    World.cur.scene.add(g);
    this.arm = { g, w, flash, wid }; this.armCar = c;
  },
  dropArm() { if (this.arm) { if (this.arm.g.parent) this.arm.g.parent.remove(this.arm.g); this.arm.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } this.arm = null; if (this.armCar && this.armCar.rider && this.armCar.rider.hum) this.armCar.rider.hum.j.shR.visible = true; this.armCar = null; },
  shoulder(c) {
    if (c.T.bike && c.rider && c.rider.hum) { c.rider.hum.root.updateMatrixWorld(true); return c.rider.hum.j.shR.getWorldPosition(V3()); }
    return c.toWorld(c.T.w / 2 - 0.2, c.T.len * 0.03, c.T.h * 0.62);
  },
  start(OW, c) {
    this.on = true; this.k = 0; this.cd = 0.3;
    this.yaw = OW.camYaw + OW.camOff; this.pitch = -0.04;
    if (!this.arm || this.armCar !== c || this.arm.wid !== Player.gun.def.id) { this.dropArm(); this.buildArm(c); }
    Player.slot = 1;
    HUD.show({ vitals: true, ammo: true, hotbar: false, xhair: true, stand: false });
    Sfx.noise({ type: 'bandpass', freq: 1500, q: 2, gain: 0.25, dur: 0.12 });
    OW.crime('brandish');
  },
  stop(OW) {
    if (!this.on) return;
    this.on = false; Player.slot = 0; Player.reloadT = 0;
    if (OW && OW.car) { OW.camOff = angDiff(OW.camYaw, this.yaw); OW.camPitch = 0.15; OW.camIdle = 0; HUD.show({ vitals: true, ammo: false, hotbar: false, xhair: false, stand: false }); }
  },
  update(OW, dt) {
    const c = OW.car, P = Player, m = Input.mouse;
    const can = P.enabled && !OW.downing && !!P.gun && !c.wreck;
    const want = can && m.r;
    if (want && !this.on) this.start(OW, c);
    if (!want && this.on) this.stop(OW);
    this.k = damp(this.k, this.on ? 1 : 0, this.on ? 10 : 14, dt);
    if (!this.on && this.k < 0.02) { if (this.arm) this.dropArm(); return; }
    if (!this.arm) return;
    const sens = Save.data.settings.sens || 1;
    if (this.on) { this.yaw -= m.dx * 0.0022 * sens; this.pitch = clamp(this.pitch - m.dy * 0.0022 * sens, -0.55, 0.5); }
    const cp = Math.cos(this.pitch), fwd = V3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    const right = V3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const sh = this.shoulder(c);
    // camera: over the shoulder, looking where you aim
    if (this.on) {
      const pivot = V3(c.pos.x, c.y + c.T.h + 0.55, c.pos.z).addScaledVector(right, -0.45);
      const back = fwd.clone().negate(); let t = 3.0;
      for (const b of OW.W.grid.near(pivot.x, pivot.z, 4)) { if (b.car || b.max.y < 0.6) continue; const hit = rayBox(pivot, back, b, t); if (hit < t) t = hit; }
      const want = pivot.clone().addScaledVector(back, Math.max(0.6, t - 0.3));
      R.camera.position.lerp(want, 1 - Math.exp(-18 * dt));
      R.camera.lookAt(pivot.clone().addScaledVector(fwd, 30));
      const f = OW.fov * 0.82; if (Math.abs(R.camera.fov - f) > 0.2) R.setFov(damp(R.camera.fov, f, 10, dt));
    }
    // the arm points at whatever the crosshair is on
    const camF = R.camera.getWorldDirection(V3()), aimAt = R.camera.position.clone().addScaledVector(camF, 30);
    const A = this.arm.g;
    if (c.T.bike && c.rider && c.rider.hum) c.rider.hum.j.shR.visible = this.k < 0.2;
    A.position.copy(sh); A.lookAt(aimAt);
    A.translateZ(-(1 - this.k) * 0.55 - this.recoil * 0.05);
    A.rotateX(-this.recoil * 0.25);
    A.visible = this.k > 0.05;
    this.recoil = damp(this.recoil, 0, 12, dt);
    this.arm.flash.material.opacity = damp(this.arm.flash.material.opacity, 0, 40, dt);
    // reload and fire
    const g = P.gun, D = g.def;
    this.cd -= dt;
    if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { const take = Math.min(D.mag - g.mag, g.reserve); g.mag += take; g.reserve -= take; } }
    if (this.on && Input.pressed('KeyR') && P.reloadT <= 0 && g.mag < D.mag && g.reserve > 0) { P.reloadT = D.reload * 1.25; Sfx.reload(); }
    const trig = D.auto ? m.l : m.lDown;
    if (this.on && trig && this.k > 0.8 && this.cd <= 0 && P.reloadT <= 0) this.fire(OW, c, camF);
    // pointing a gun out of the window scares people on the sidewalk
    if (this.on && (this.scareT -= dt) <= 0) {
      this.scareT = 0.3;
      for (const e of Enemies.list) {
        if (e.ow !== 'ped' || e.dead || e.ps === 'cower' || e.ps === 'hands') continue;
        const v = e.chestPos().sub(R.camera.position), d = v.length(); if (d > 24) continue;
        if (v.dot(camF) / d < Math.cos(Math.max(0.12, 1.2 / d))) continue;
        e.cower(7); OW.crime('aim', { victim: e });
      }
    }
  },
  fire(OW, c, camF) {
    const P = Player, g = P.gun, D = g.def;
    if (g.mag <= 0) { Sfx.empty(); this.cd = 0.3; if (g.reserve > 0) { P.reloadT = D.reload * 1.25; Sfx.reload(); } return; }
    g.mag--; this.cd = 60 / D.rpm;
    Sfx.shot(D.snd);
    const mz = this.arm.w.muzzle.getWorldPosition(V3());
    FX.muzzle(mz); this.recoil = 1; this.arm.flash.material.opacity = 1; this.arm.flash.material.rotation = Math.random() * TAU;
    if (typeof Realism !== 'undefined') { Realism.muzzleSmoke(mz, D); Realism.worldCasing(mz, c.vel); }
    const r = Combat.raycast(R.camera.position.clone(), camF, 160);
    const tgt = r.point.distanceTo(R.camera.position) < mz.distanceTo(R.camera.position) + 1 ? R.camera.position.clone().addScaledVector(camF, 40) : r.point;
    const sp = D.pellets ? D.cone : D.spread * 2.5 + 0.01 + Math.min(0.025, c.speed * 0.0012);
    for (let i = 0; i < (D.pellets || 1); i++) {
      const d = tgt.clone().sub(mz).normalize().add(V3(rand(-sp, sp), rand(-sp, sp), rand(-sp, sp))).normalize();
      Combat.playerShot(mz.clone(), d, D.dmg * P.dmgMul, mz);
    }
    OW.onNoise(P.pos, 'shot');
    if (typeof Quests !== 'undefined') Quests.event('driveby');
    if (g.mag <= 0 && g.reserve > 0) setTimeout(() => { if (this.on && P.reloadT <= 0) { P.reloadT = D.reload * 1.25; Sfx.reload(); } }, 250);
  }
};
(function patchDriving() {
  const OW = OpenWorld;
  const baseDrive = OW.driveUpdate.bind(OW);
  OW.driveUpdate = function (dt) {
    baseDrive(dt);
    if (this.car) DriveBy.update(this, dt); else { DriveBy.stop(this); DriveBy.dropArm(); }
  };
  const baseExit = OW.exitCar.bind(OW);
  OW.exitCar = function (force) { DriveBy.stop(this); DriveBy.dropArm(); return baseExit(force); };
  const baseEnter = OW.enterCar.bind(OW);
  OW.enterCar = function (c) { DriveBy.stop(this); DriveBy.dropArm(); return baseEnter(c); };
  const baseLeave = OW.exit.bind(OW);
  OW.exit = function () { DriveBy.stop(null); DriveBy.dropArm(); Arsenal.scope(false); return baseLeave(); };
  // the drive-by hint on the speedometer
  const baseDriving = OWHud.driving.bind(OWHud);
  OWHud.driving = function (car) { baseDriving(car); const k = this.speedEl && $('.keys', this.speedEl); if (k) k.textContent = 'W/S drive · A/D steer · Space handbrake · H horn · E get out · Hold right mouse: shoot out the window'; };
})();

/* ---------------- callers drop their phone ---------------- */
let _phoneScreenTex = null;
function phoneScreenTex() {
  if (_phoneScreenTex) return _phoneScreenTex;
  _phoneScreenTex = Tex.make(64, 128, (g, w, hh) => {
    const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#0e2a44'); gr.addColorStop(1, '#06121f'); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    g.fillStyle = '#e8f2ff'; g.font = "900 20px 'Nunito', sans-serif"; g.textAlign = 'center'; g.fillText('911', w / 2, 34);
    g.fillStyle = '#8fd18a'; g.font = "700 11px 'Nunito', sans-serif"; g.fillText('CALLING', w / 2, 50);
    g.fillStyle = '#c9d6e6'; g.fillText('00:07', w / 2, 64);
    g.fillStyle = '#d33a32'; g.beginPath(); g.arc(w / 2, 104, 11, 0, TAU); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(w / 2, 108, 6, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  }, { repeat: false });
  return _phoneScreenTex;
}
Arsenal.dropPhone = function (ped, flung) {
  const src = ped.hum && ped.hum.phone; if (!src) return;
  ped.root.updateMatrixWorld(true);
  const p = src.getWorldPosition(V3());
  const g = new THREE.Group();
  mesh(roundedBox(0.075, 0.15, 0.011, 0.008), MAT.std('#141416', 0.3, 0.5), g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.132), new THREE.MeshBasicMaterial({ map: phoneScreenTex(), toneMapped: false })); scr.position.z = 0.0062; g.add(scr);
  mesh(new THREE.BoxGeometry(0.02, 0.02, 0.004), MAT.std('#2a2a2e', 0.4, 0.6), g, 0.022, 0.05, -0.007);
  g.position.copy(p); g.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
  World.cur.scene.add(g);
  const floor = worldGroundY(p.x, p.z, p.y) + 0.006;
  const vel = flung ? V3(rand(-3, 3), rand(2.5, 4), rand(-3, 3)) : V3(rand(-0.4, 0.4), rand(0.2, 0.8), rand(-0.4, 0.4));
  const spin = V3(rand(-12, 12), rand(-8, 8), rand(-12, 12)).multiplyScalar(flung ? 1.4 : 0.6);
  let rest = false, t = 0, bounces = 0;
  const e = FX.add(g, 30, (e, dt) => {
    t += dt;
    if (!rest) {
      vel.y -= 9.8 * dt; g.position.addScaledVector(vel, dt);
      g.rotation.x += spin.x * dt; g.rotation.y += spin.y * dt; g.rotation.z += spin.z * dt;
      if (g.position.y <= floor) {
        g.position.y = floor;
        if (Math.abs(vel.y) > 1.2 && bounces < 2) { vel.y *= -0.28; vel.x *= 0.5; vel.z *= 0.5; spin.multiplyScalar(0.4); bounces++; Sfx.noise({ type: 'bandpass', freq: 2600, q: 3, gain: 0.12 * Sfx.distGain(g.position), dur: 0.04 }); }
        else { rest = true; const up = Math.random() < 0.6; g.rotation.set(up ? -Math.PI / 2 : Math.PI / 2, 0, rand(0, TAU)); g.position.y = floor + 0.004; Sfx.noise({ type: 'bandpass', freq: 3200, q: 4, gain: 0.1 * Sfx.distGain(g.position), dur: 0.05 }); }
      }
    }
    if (e.t > e.life - 1) g.scale.setScalar(Math.max(0.001, e.life - e.t));
  });
  e.own = false;
  // they won't be calling anyone for a while
  if (!ped.noPhone) { ped.noPhone = true; ped._phoneLost = true; OpenWorld.later(25, () => { if (ped._phoneLost) { ped.noPhone = false; ped._phoneLost = false; } }); }
  if (ped.hum.phone) ped.hum.phone.visible = false;
};
(function patchCallStopped() {
  const base = OpenWorld.callStopped.bind(OpenWorld);
  OpenWorld.callStopped = function (ped, how) {
    if ((how === 'scare' || how === 'smash') && ped && !ped.dead) { try { Arsenal.dropPhone(ped, how === 'smash'); } catch (e) { console.error(e); } }
    if (how === 'scare') { UI.toast('They dropped the phone. Call cut off.', 'gold', 2200); ped.crime = null; if (typeof Quests !== 'undefined') Quests.event('phone'); return; }
    return base(ped, how);
  };
})();
