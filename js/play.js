'use strict';
/* =========================================================
   play.js — first-person player, weapons, combat, enemies,
             effects, HUD and stand abilities
   ========================================================= */
const WEAPONS = {
  pistol: { id: 'pistol', name: 'Howl-17 Pistol', dmg: 26, rpm: 420, auto: false, mag: 17, reserve: 136, reload: 1.35, spread: 0.005, moveSpread: 0.02, recoil: 0.026, snd: 'pistol' },
  revolver: { id: 'revolver', name: 'Dragon .357', dmg: 72, rpm: 130, auto: false, mag: 6, reserve: 48, reload: 2.1, spread: 0.003, moveSpread: 0.015, recoil: 0.07, snd: 'revolver' },
  smg: { id: 'smg', name: 'Hustle-9 SMG', dmg: 15, rpm: 800, auto: true, mag: 32, reserve: 256, reload: 1.8, spread: 0.013, moveSpread: 0.03, recoil: 0.014, snd: 'smg' }
};

/* ---------------- ray helpers ---------------- */
function rayBox(o, d, b, maxT = Infinity) {
  let tmin = 0, tmax = maxT;
  for (let i = 0; i < 3; i++) {
    const ax = i === 0 ? 'x' : i === 1 ? 'y' : 'z';
    const dv = d[ax], ov = o[ax];
    if (Math.abs(dv) < 1e-9) { if (ov < b.min[ax] || ov > b.max[ax]) return Infinity; continue; }
    let t1 = (b.min[ax] - ov) / dv, t2 = (b.max[ax] - ov) / dv;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  return tmin;
}
function raySphere(o, d, c, r) { const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z; const b = ox * d.x + oy * d.y + oz * d.z; const cc = ox * ox + oy * oy + oz * oz - r * r; const disc = b * b - cc; if (disc < 0) return Infinity; const t = -b - Math.sqrt(disc); return t >= 0 ? t : Infinity; }
function rayCylY(o, d, cx, cz, r, y0, y1) {
  const ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return Infinity;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0) return Infinity;
  const y = o.y + d.y * t;
  return (y < y0 || y > y1) ? Infinity : t;
}
function losClear(a, b) {
  const W = World.cur; if (!W) return true;
  const d = b.clone().sub(a); const L = d.length(); if (L < 1e-4) return true; d.multiplyScalar(1 / L);
  for (const bx of W.boxes) { if (bx.noBullet) continue; if (rayBox(a, d, bx, L) < L) return false; }
  return true;
}

/* ---------------- physics ---------------- */
const Phys = {
  boxes() {
    const W = World.cur; if (!W) return [];
    if (!W.glass.length) return W.boxes;
    const out = W.boxes.slice(); for (const g of W.glass) if (g.alive) out.push(g.box); return out;
  },
  /* lowest walkable height at x,z: 0 outside, lower inside a basement footprint */
  base(x, z) { const W = World.cur; if (W && W.pits) for (const p of W.pits) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.y; return 0; },
  move(e, dt) {
    const boxes = this.boxes();
    e.pos.x += e.vel.x * dt; this.resolve(e, boxes);
    e.pos.z += e.vel.z * dt; this.resolve(e, boxes);
    e.pos.y += e.vel.y * dt;
    if (e.vel.y > 0) for (const b of boxes) {
      if (e.pos.x + e.R * 0.6 < b.min.x || e.pos.x - e.R * 0.6 > b.max.x || e.pos.z + e.R * 0.6 < b.min.z || e.pos.z - e.R * 0.6 > b.max.z) continue;
      if (e.pos.y + e.H > b.min.y && e.pos.y + e.H < b.min.y + 0.4 && e.pos.y < b.min.y) { e.pos.y = b.min.y - e.H; e.vel.y = 0; }
    }
    const g = this.ground(e, boxes);
    const wasGround = e.onGround;
    if (e.pos.y <= g + 0.001 || (wasGround && e.pos.y - g < 0.38 && e.vel.y <= 0)) {
      if (!wasGround && e.vel.y < -7 && e.onLand) e.onLand(e.vel.y);
      e.pos.y = g; e.vel.y = 0; e.onGround = true;
    } else e.onGround = false;
    const bd = World.cur && World.cur.bounds;
    if (bd) { e.pos.x = clamp(e.pos.x, bd.minX, bd.maxX); e.pos.z = clamp(e.pos.z, bd.minZ, bd.maxZ); }
  },
  resolve(e, boxes) {
    for (const b of boxes) {
      if (e.pos.y + e.H <= b.min.y + 0.01 || e.pos.y >= b.max.y - 0.37) continue;
      const cx = clamp(e.pos.x, b.min.x, b.max.x), cz = clamp(e.pos.z, b.min.z, b.max.z);
      const dx = e.pos.x - cx, dz = e.pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= e.R * e.R) continue;
      if (d2 > 1e-10) { const d = Math.sqrt(d2), push = e.R - d; e.pos.x += dx / d * push; e.pos.z += dz / d * push; }
      else {
        const l = e.pos.x - b.min.x, r = b.max.x - e.pos.x, n = e.pos.z - b.min.z, f = b.max.z - e.pos.z, m = Math.min(l, r, n, f);
        if (m === l) e.pos.x = b.min.x - e.R; else if (m === r) e.pos.x = b.max.x + e.R; else if (m === n) e.pos.z = b.min.z - e.R; else e.pos.z = b.max.z + e.R;
      }
    }
  },
  ground(e, boxes) {
    let g = this.base(e.pos.x, e.pos.z);
    for (const b of boxes) {
      if (b.max.y > e.pos.y + 0.38) continue;
      const k = e.R * 0.6;
      if (e.pos.x + k < b.min.x || e.pos.x - k > b.max.x || e.pos.z + k < b.min.z || e.pos.z - k > b.max.z) continue;
      if (b.max.y > g) g = b.max.y;
    }
    return g;
  }
};
/* the floor height under a point, for debris that should land on the right storey */
function floorUnder(p) {
  const W = World.cur, fh = W && W.b && W.b.FH;
  if (!fh) return 0.01;
  return Math.max(Phys.base(p.x, p.z), Math.floor((p.y + 0.3) / fh) * fh) + 0.01;
}

/* ---------------- effects ---------------- */
const FX = {
  list: [], vmList: [], _m: {},
  mat(color, add = false) { const k = color + add; return this._m[k] || (this._m[k] = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); },
  geo: null,
  init() {
    this.geo = { spark: new THREE.BoxGeometry(0.015, 0.015, 0.09), chunk: new THREE.BoxGeometry(0.03, 0.03, 0.03), shard: new THREE.PlaneGeometry(0.08, 0.12), drop: new THREE.SphereGeometry(0.03, 6, 4), shell: new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 8), smoke: new THREE.SphereGeometry(0.2, 8, 6), tracer: new THREE.BoxGeometry(0.012, 0.012, 1) };
    this.shellMat = MAT.std('#d4a63a', 0.3, 1);
    this.shardMat = new THREE.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  },
  add(obj, life, upd, vm = false) { (vm ? R.vmCam : R.scene).add(obj); const e = { obj, life, t: 0, upd, vel: V3(), vm }; (vm ? this.vmList : this.list).push(e); return e; },
  update(dt) {
    for (const L of [this.list, this.vmList]) for (let i = L.length - 1; i >= 0; i--) {
      const e = L[i]; e.t += dt;
      if (e.upd) e.upd(e, dt);
      if (e.t >= e.life) { if (e.obj.parent) e.obj.parent.remove(e.obj); if (e.own && e.obj.material) { const mp = e.obj.material.map; if (mp && mp !== _flashTex) mp.dispose(); e.obj.material.dispose(); } L.splice(i, 1); }
    }
  },
  clear() { for (const L of [this.list, this.vmList]) { for (const e of L) if (e.obj.parent) e.obj.parent.remove(e.obj); L.length = 0; } },
  particles(p, n, geo, mat, speed, life, grav = 9.8, spreadDir) {
    const fy = floorUnder(p);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat); m.position.copy(p);
      const e = this.add(m, life * rand(0.6, 1.2), (e, dt) => { e.vel.y -= grav * dt; e.obj.position.addScaledVector(e.vel, dt); e.obj.lookAt(e.obj.position.clone().add(e.vel)); if (e.obj.position.y < fy) { e.obj.position.y = fy; e.vel.multiplyScalar(0.3); } });
      e.vel.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
      if (spreadDir) e.vel.add(spreadDir.clone().multiplyScalar(speed * 0.6));
    }
  },
  impact(p, dir) { this.particles(p, 6, this.geo.spark, this.mat('#ffcf6b', true), 4, 0.25, 6, dir ? dir.clone().negate() : null); this.particles(p, 4, this.geo.chunk, this.mat('#8a857c'), 2, 0.5, 9.8, dir ? dir.clone().negate() : null); this.puff(p, '#a09a90', 0.4); Sfx.ric(p); },
  blood(p, dir) { this.particles(p, 8, this.geo.drop, this.mat('#8a0f12'), 3, 0.5, 9.8, dir); },
  shards(p, n = 26) {
    const fy = floorUnder(p) + 0.01;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo.shard, this.shardMat); m.position.copy(p).add(V3(rand(-0.6, 0.6), rand(-0.4, 0.6), rand(-0.1, 0.1))); m.scale.setScalar(rand(0.4, 1.3));
      const e = this.add(m, rand(0.7, 1.4), (e, dt) => { e.vel.y -= 9.8 * dt; e.obj.position.addScaledVector(e.vel, dt); e.obj.rotation.x += e.spin * dt; e.obj.rotation.y += e.spin * dt; if (e.obj.position.y < fy) { e.obj.position.y = fy; e.vel.set(0, 0, 0); e.spin = 0; } });
      e.vel.set(rand(-2, 2), rand(0, 2), rand(-2, 2)); e.spin = rand(-12, 12);
    }
  },
  puff(p, color = '#bbb', size = 0.6, life = 0.7) {
    const m = new THREE.Mesh(this.geo.smoke, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
    m.position.copy(p); m.scale.setScalar(size * 0.4);
    const e = this.add(m, life, (e) => { const k = e.t / e.life; e.obj.scale.setScalar(size * (0.4 + k)); e.obj.material.opacity = 0.45 * (1 - k); e.obj.position.y += 0.005; });
    e.own = true;
  },
  tracer(a, b, color = '#ffe2a0') {
    const d = b.clone().sub(a), L = d.length(); if (L < 0.5) return;
    const m = new THREE.Mesh(this.geo.tracer, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    const seg = Math.min(L, 3.5);
    m.scale.set(1, 1, seg);
    const dir = d.clone().normalize();
    m.position.copy(a).addScaledVector(dir, seg / 2);
    const speed = 160;
    const e = this.add(m, L / speed + 0.02, (e, dt) => { e.obj.position.addScaledVector(dir, speed * dt); e.obj.material.opacity = 0.85 * (1 - e.t / e.life); });
    m.lookAt(m.position.clone().add(dir));
    e.own = true;
  },
  flashLight: null,
  muzzle(p, color = '#ffb35c') {
    if (!this.flashLight || this.flashLight.parent !== R.scene) { this.flashLight = new THREE.PointLight(color, 0, 7, 2); R.scene.add(this.flashLight); }
    this.flashLight.position.copy(p); this.flashLight.color.set(color); this.flashLight.intensity = 3; this._fl = 0.05;
  },
  tickLight(dt) { if (this.flashLight && this._fl > 0) { this._fl -= dt; if (this._fl <= 0) this.flashLight.intensity = 0; } },
  enemyFlash(p) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(p); s.scale.setScalar(0.35); const e = this.add(s, 0.06); e.own = true;
  },
  text(p, str, color = '#ffd36b', size = 0.5, life = 1.1) {
    const s = makeSprite(str, { size: 80, color, stroke: '#1a0826', font: "'Dela Gothic One', sans-serif", height: size });
    s.position.copy(p);
    const e = this.add(s, life, (e, dt) => { e.obj.position.y += dt * 0.6; e.obj.material.opacity = 1 - Math.max(0, (e.t - life * 0.6) / (life * 0.4)); });
    e.own = true;
  },
  explosion(p, r = 4) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(p);
    const e = this.add(s, 0.6, (e) => { const k = e.t / e.life; e.obj.scale.setScalar(r * (0.2 + k)); e.obj.material.opacity = 0.9 * (1 - k); });
    e.own = true;
    for (let i = 0; i < 6; i++) this.puff(p.clone().add(V3(rand(-1, 1), rand(0, 1), rand(-1, 1))), '#3a3533', 2.4, 1.6);
    this.particles(p, 24, this.geo.spark, this.mat('#ffcf6b', true), 9, 0.6, 6);
    this.muzzle(p, '#ff9a3c'); this.flashLight.intensity = 8; this._fl = 0.25;
  },
  ring(p, color = '#9b6ad8', r = 4, life = 0.6) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.copy(p); m.position.y = floorUnder(p) + 0.04;
    const e = this.add(m, life, (e) => { const k = e.t / e.life; e.obj.scale.setScalar(r * (0.1 + k)); e.obj.material.opacity = 0.8 * (1 - k); });
    e.own = true;
  },
  shell() {
    const m = new THREE.Mesh(this.geo.shell, this.shellMat);
    m.position.set(0.16, -0.08, -0.32);
    const e = this.add(m, 0.6, (e, dt) => { e.vel.y -= 6 * dt; e.obj.position.addScaledVector(e.vel, dt); e.obj.rotation.x += 20 * dt; e.obj.rotation.z += 14 * dt; }, true);
    e.vel.set(rand(0.9, 1.4), rand(0.9, 1.4), rand(0.1, 0.4));
  }
};

/* ---------------- HUD ---------------- */
const HUD = {
  init() {
    this.hpBar = $('#hpBar'); this.hpLag = $('#hpLag'); this.hpNum = $('#hpNum'); this.arBar = $('#arBar'); this.arNum = $('#arNum'); this.arWrap = $('#arWrap');
    this.ammoName = $('#ammoName'); this.ammoNum = $('#ammoNum'); this.hit = $('#hitmark'); this.vig = $('#vignette'); this.low = $('#lowhp');
    this.interactEl = $('#interact'); this.standEl = $('#standHud'); this.dmgDir = $('#dmgDir'); this.detect = $('#detect'); this.zoneEl = $('#zoneTag');
  },
  show(o) {
    $('#hud').hidden = !o;
    if (!o) { this.zone(null); return; }
    $('#vitals').hidden = !o.vitals; $('#ammo').hidden = !o.ammo; $('#hotbar').hidden = !o.hotbar; $('#xhair').hidden = !o.xhair;
    this.standEl.hidden = !o.stand; $('#heistPanel').hidden = !o.heist;
    if (!o.objective) $('#objective').hidden = true;
  },
  zone(text) { if (!this.zoneEl) return; this.zoneEl.hidden = !text; if (text) this.zoneEl.textContent = text; },
  update() {
    const P = Player;
    const hf = clamp(P.hp / P.maxHp, 0, 1);
    this.hpBar.style.transform = `scaleX(${hf})`; this.hpLag.style.transform = `scaleX(${hf})`; this.hpNum.textContent = Math.ceil(P.hp);
    this.arWrap.hidden = P.maxArmor <= 0;
    if (P.maxArmor > 0) { this.arBar.style.transform = `scaleX(${clamp(P.armor / P.maxArmor, 0, 1)})`; this.arNum.textContent = Math.ceil(P.armor); }
    this.low.style.opacity = hf < 0.35 && !P.downed ? (0.35 - hf) * 2.2 * (0.7 + 0.3 * Math.sin(performance.now() / 180)) : 0;
    const g = P.gun;
    this.ammoNum.innerHTML = '';
    if (StandCtl.summoned) { this.ammoName.textContent = 'Stand mode'; this.ammoNum.append(h('small', {}, 'R to put it away')); $('#ammo').style.opacity = 1; }
    else if (P.slot === 1 && g) { this.ammoName.textContent = g.def.name; this.ammoNum.append(String(g.mag), h('small', {}, ' / ' + g.reserve)); $('#ammo').style.opacity = P.reloadT > 0 ? 0.6 : 1; }
    else if (P.slot === 2) { this.ammoName.textContent = 'Fists'; this.ammoNum.append(h('small', {}, 'Click to punch')); $('#ammo').style.opacity = 1; }
    else { this.ammoName.textContent = P.weaponsLocked() ? 'Unmasked' : 'Holstered'; this.ammoNum.append(h('small', {}, P.weaponsLocked() ? 'Weapons locked' : '1 gun · 2 fists')); }
    // stand panel
    const S = StandCtl, def = S.id ? STANDS[S.id] : null;
    this.standEl.hidden = !def || $('#hud').hidden;
    if (def && ((this._sT = (this._sT || 0) - 1) <= 0)) {
      this._sT = 6;
      this.standEl.innerHTML = '';
      this.standEl.append(h('div', {}, h('span', { style: 'color:var(--violet)' }, def.name)));
      if (!S.summoned) this.standEl.append(h('div', { class: 'muted', style: 'font-size:12px' }, '[R] Summon'));
      else for (const [k, name, key, max] of [['punch', 'Punch', 'M1', 0.55], ['barrage', 'Barrage', 'Q', 7], ['special', def.ability, 'F', def.cd]]) {
        const cd = S.cd[k] || 0;
        this.standEl.append(h('div', { class: 'muted', style: 'font-size:12px' }, `[${key}] ${name}${cd > 0 ? ' · ' + cd.toFixed(cd < 1 ? 1 : 0) + 's' : ''}`), h('div', { class: 'cd' }, h('i', { style: `width:${cd > 0 ? (1 - cd / max) * 100 : 100}%` })));
      }
    }
  },
  hotbar() {
    const hb = $('#hotbar'); hb.innerHTML = '';
    const P = Player;
    if (StandCtl.summoned) {
      for (const [k, n] of [['M1', 'Punch'], ['Q', 'Barrage'], ['F', 'Special'], ['R', 'Return']]) hb.append(h('div', { class: 'box slot on' }, h('span', { class: 'k' }, k), h('span', { style: 'font-size:12px' }, n)));
      return;
    }
    const lock = P.weaponsLocked();
    if (P.gun) hb.append(h('div', { class: 'box slot' + (P.slot === 1 ? ' on' : ''), style: lock ? 'opacity:.4' : '' }, h('span', { class: 'k' }, '1'), iconCanvas(P.gun.def.id, 52, 30), h('span', { class: 'q' }, P.gun.def.id === 'smg' ? 'SMG' : P.gun.def.id === 'revolver' ? '.357' : 'Pistol')));
    hb.append(h('div', { class: 'box slot' + (P.slot === 2 ? ' on' : ''), style: lock ? 'opacity:.4' : '' }, h('span', { class: 'k' }, '2'), h('span', { style: 'font-size:22px;line-height:0' }, Icon.el('fist', 26, 'currentColor', { style: 'display:inline-block;vertical-align:middle' })), h('span', { class: 'q' }, 'Fists')));
    if (P.canMask && !P.masked) hb.append(h('div', { class: 'box slot' }, h('span', { class: 'k' }, 'Shift'), h('span', { style: 'font-size:12px;font-weight:900;color:var(--gold)' }, 'MASK'), h('span', { class: 'q' }, 'Go loud')));
  },
  hitmark(kill) { const e = this.hit; e.classList.toggle('kill', !!kill); e.style.transition = 'none'; e.style.opacity = 1; void e.offsetWidth; e.style.transition = 'opacity .35s'; e.style.opacity = 0; Sfx.hit(kill); },
  hurt(fromPos) {
    const v = this.vig; v.style.transition = 'none'; v.style.opacity = 0.85; void v.offsetWidth; v.style.transition = 'opacity .6s'; v.style.opacity = 0;
    if (fromPos) {
      const ang = Math.atan2(fromPos.x - Player.pos.x, fromPos.z - Player.pos.z);
      const rel = angDiff(Player.yaw + Math.PI, ang);
      const i = h('i'); i.style.transform = `rotate(${-rel}rad)`; i.style.opacity = 1; this.dmgDir.append(i);
      setTimeout(() => { i.style.opacity = 0; }, 50); setTimeout(() => i.remove(), 700);
    }
  },
  /* prompts: hold prompts (prog given) use the framed hold-E panel; quick hints stay a line of text.
     at: the world point being interacted with, so the panel sits on it */
  interact(text, prog, key = 'E', dim, at) {
    const el = this.interactEl;
    if (HoldE.popT > 0) { el.hidden = true; return; }
    if (text && prog != null && !dim) { el.hidden = true; HoldE.show(text, prog, at, key); return; }
    HoldE.hide();
    if (!text) { el.hidden = true; return; }
    el.hidden = false; el.innerHTML = '';
    el.style.opacity = dim ? 0.6 : 1;
    if (key) el.append(h('span', { class: 'k' }, key));
    el.append(text);
  },
  /* the hold finished: play the completion pop, then hide */
  interactPop() { HoldE.popNow(); }
};

/* ---------------- hold-E panel ----------------
   A wood-framed square. Holding E fills it with gold from the bottom while the icon (a rounded square ring with
   a dot) turns a quarter turn; at full it snaps to a diamond and the whole thing pops, then hides.
   Drawn on a canvas and only updated at 15 fps, like the reference. */
const HoldE = {
  el: null, cv: null, g: null, lab: null, S: 78, dpr: 1, p: 0, key: 'E', text: '', at: null, popT: 0, fr: -1, shown: false,
  FRAME: {
    top: ['#8b3a0c', '#9b521d', '#834a20', '#482616'], bottom: ['#7a4513', '#723c0f', '#9a5e29', '#7c4c24'],
    left: ['#673315', '#935b39', '#824825', '#89511d'], right: ['#915c0c', '#894d09', '#9e591c', '#6c3002']
  },
  init() {
    if (this.el) return;
    this.cv = document.createElement('canvas'); this.lab = h('div', { class: 'lab' });
    this.el = h('div', { id: 'holdE', hidden: true }, this.cv, this.lab);
    ($('#hud') || document.body).append(this.el);
    this.dpr = Math.max(1, Math.min(3, Math.round(window.devicePixelRatio || 1)));
    this.cv.width = this.cv.height = this.S * this.dpr; this.g = this.cv.getContext('2d');
    this.loop = () => { if (this.shown) this.tick(); requestAnimationFrame(this.loop); }; requestAnimationFrame(this.loop);
  },
  show(text, prog, at, key) {
    this.init();
    this.p = clamp(prog, 0, 1); this.at = at || null; this.key = key || 'E';
    if (text !== this.text) { this.text = text; this.lab.innerHTML = ''; if (!/^hold /i.test(text)) this.lab.append(h('b', {}, `Hold ${this.key}`)); this.lab.append(text); }
    if (!this.shown) { this.shown = true; this.el.hidden = false; this.fr = -1; }
    this.place(); this.tick();
  },
  hide() { if (!this.shown || this.popT > 0) return; this.shown = false; if (this.el) this.el.hidden = true; this.text = ''; },
  popNow() { if (!this.shown) return; this.p = 1; this.popT = performance.now(); this.fr = -1; this.tick(); },
  place() {
    const el = this.el; let x = innerWidth / 2, y = innerHeight / 2 + 88;
    if (this.at && R.camera) {
      const v = this.at.clone().project(R.camera);
      if (v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2) { x = clamp((v.x + 1) / 2 * innerWidth, 60, innerWidth - 60); y = clamp((1 - v.y) / 2 * innerHeight, 60, innerHeight - 90); }
    }
    el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
  },
  tick() {
    const now = performance.now();
    let k = 0, ps = 1;
    if (this.popT > 0) {
      // completion: icon 1 → 1.06 → 1.13 → 1.19 and panel 1 → 1.03 → 1.06, one step per 15 fps frame, then gone
      const step = Math.floor((now - this.popT) / (1000 / 15));
      if (step > 3) { this.popT = 0; this.shown = false; this.el.hidden = true; this.text = ''; return; }
      k = [1, 1.06, 1.13, 1.19][step]; ps = [1, 1.03, 1.06, 1.06][step];
      const key = 100 + step; if (key === this.fr) return; this.fr = key;
      this.el.style.transform = `translate(-50%,-50%) scale(${ps})`;
      this.draw(1, k, true);
      return;
    }
    // quantise progress to the 15 fps the reference updates at
    const fr = Math.floor(now / (1000 / 15)) * 1000 + Math.round(this.p * 999);
    if (Math.floor(fr / 1000) === Math.floor(this.fr / 1000) && this.fr >= 0) return;
    this.fr = fr; this.el.style.transform = 'translate(-50%,-50%)';
    this.draw(this.p, 1, false);
  },
  draw(p, iconK, done) {
    const g = this.g, S = this.S, d = this.dpr, F = this.FRAME;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, S, S);
    // wooden frame: four 1px bands a side, outer to inner
    for (let i = 0; i < 4; i++) {
      const L = S - 2 * i;
      g.fillStyle = F.top[i]; g.fillRect(i, i, L, 1);
      g.fillStyle = F.bottom[i]; g.fillRect(i, S - 1 - i, L, 1);
      g.fillStyle = F.left[i]; g.fillRect(i, i + 1, 1, L - 2);
      g.fillStyle = F.right[i]; g.fillRect(S - 1 - i, i + 1, 1, L - 2);
    }
    const x0 = 4, y0 = 4, W = S - 8;
    const bg = g.createLinearGradient(0, y0, 0, y0 + W); bg.addColorStop(0, '#181614'); bg.addColorStop(1, '#131311');
    g.fillStyle = bg; g.fillRect(x0, y0, W, W);
    // gold fill rising from the bottom; the gradient spans the fill's own height
    const fh = Math.round(W * clamp(p, 0, 1)), fy = y0 + W - fh;
    if (fh > 0) {
      const gr = g.createLinearGradient(0, fy, 0, fy + fh);
      for (const [o, c] of [[0, '#fff4c8'], [0.05, '#fae284'], [0.25, '#f5cc6a'], [0.4, '#ecbb4d'], [0.6, '#dfa53b'], [0.8, '#ca8c33'], [1, '#a86424']]) gr.addColorStop(o, c);
      g.fillStyle = gr; g.fillRect(x0, fy, W, fh);
      const hl = ['#fff0cb', '#fff8c9', '#fceca4'];
      for (let i = 0; i < Math.min(3, fh); i++) { g.fillStyle = hl[i]; g.fillRect(x0, fy + i, W, 1); }
    }
    // the icon: cream over the dark part, maroon over the gold (clipped in panel space, not icon space)
    const rot = done ? Math.PI / 4 : (95 * Math.PI / 180) * smoothstep(0.22, 0.93, p);
    this.icon(rot, iconK, '#efecd6', '#fdf6cf');
    if (fh > 0) { g.save(); g.beginPath(); g.rect(x0, fy, W, fh); g.clip(); this.icon(rot, iconK, '#741a14', '#741a14'); g.restore(); }
  },
  icon(rot, k, ringC, dotC) {
    const g = this.g, c = this.S / 2, s = 19 * k, r = 4.2 * k;
    g.save(); g.translate(c, c); g.rotate(rot);
    const path = () => { g.beginPath(); g.moveTo(-s / 2 + r, -s / 2); g.arcTo(s / 2, -s / 2, s / 2, s / 2, r); g.arcTo(s / 2, s / 2, -s / 2, s / 2, r); g.arcTo(-s / 2, s / 2, -s / 2, -s / 2, r); g.arcTo(-s / 2, -s / 2, s / 2, -s / 2, r); g.closePath(); };
    g.lineJoin = 'round';
    path(); g.lineWidth = (2.5 + 3) * k; g.strokeStyle = '#000'; g.stroke();
    path(); g.lineWidth = 2.5 * k; g.strokeStyle = ringC; g.stroke();
    g.beginPath(); g.arc(0, 0, (2.25 + 1.5) * k, 0, TAU); g.fillStyle = '#000'; g.fill();
    g.beginPath(); g.arc(0, 0, 2.25 * k, 0, TAU); g.fillStyle = dotC; g.fill();
    g.restore();
  }
};
function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/* ---------------- player ---------------- */
const Player = {
  pos: V3(), vel: V3(), yaw: 0, pitch: 0, onGround: true, R: 0.32, H: 1.75, eye: 1.62,
  hp: 100, maxHp: 100, armor: 0, maxArmor: 0, armorT: 0, downed: false, out: false, god: false,
  enabled: false, canMove: true, canShoot: true, gun: null, slot: 0, drawT: 0, reloadT: 0, vm: null, fvm: null,
  fist: { cd: 0, t: 0, side: 1, n: 0, chainT: 9, buf: 0, mv: null, dur: 0.3, hit: true }, ads: 0, adsFov0: null, pYaw: 0, pRoll: 0, masked: false, stealth: false, canMask: false, maskT: 0, susAct: false,
  bob: 0, stepPh: 0, kick: 0, sway: V3(), lastHurt: -99, speedMul: 1, dmgMul: 1, carry: null, moved: 0, jumped: 0, shots: 0, recoilT: 0, sprint: false, mode: null,
  /* camFx: extra camera offsets a game mode can drive (kneeling, crawling, getting up) */
  camFx: { dy: 0, pitch: 0, roll: 0 }, camLock: false, protT: 0, crawlSpeed: 0.85,
  get drawn() { return this.slot === 1; },
  reset(pos, yaw = 0) {
    this.pos.copy(pos); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.onGround = true; this.downed = false; this.out = false;
    this.camFx.dy = 0; this.camFx.pitch = 0; this.camFx.roll = 0; this.camLock = false;
    this.hp = this.maxHp; this.armor = this.maxArmor; this.carry = null; this.moved = 0; this.jumped = 0; this.kick = 0; this.speedMul = 1; this.dmgMul = 1;
    this.onLand = () => Sfx.land();
    this.endAds(); this.pYaw = 0; this.pRoll = 0; this.fist.n = 0; this.fist.t = 0; this.fist.buf = 0;
  },
  /* stealth: unmasked players can't run or use weapons */
  weaponsLocked() { return this.stealth && !this.masked; },
  noRun() { return this.stealth && !this.masked; },
  setMasked(v) {
    this.masked = !!v; this.maskT = 0;
    const ov = $('#maskView'); if (ov) { ov.classList.remove('putting'); ov.classList.toggle('on', this.masked); }
  },
  maskUp() {
    if (this.masked || this.maskT > 0 || !this.canMask || this.downed || this.out) return;
    this.maskT = 1.1; const ov = $('#maskView'); if (ov) ov.classList.add('putting');
    Sfx.noise({ type: 'bandpass', freq: 700, sweep: 1800, q: 1, gain: 0.35, dur: 0.5 });
  },
  loadout(opts = {}) {
    const s = Save.data;
    const wid = opts.weapon || s.eq.weapon || 'pistol';
    this.gun = opts.noGun ? null : { def: WEAPONS[wid], mag: WEAPONS[wid].mag, reserve: WEAPONS[wid].reserve, cd: 0 };
    const armor = opts.armor !== undefined ? opts.armor : s.eq.armor;
    const armorItem = armor && ITEMS[armor];
    this.maxArmor = armorItem && armorItem.armor || 0; this.armor = this.maxArmor;
    this.armorSlow = armorItem && armorItem.slow || 1;
    if (this.vm) { R.vmCam.remove(this.vm.root); this.vm = null; }
    if (this.fvm) { R.vmCam.remove(this.fvm.root); this.fvm = null; }
    const ap = resolveAp(s.ap);
    if (this.gun) { this.vm = buildViewmodel(wid, ap.skin, PLAYER_OUTFIT.shirt); this.vm.root.visible = false; R.vmCam.add(this.vm.root); }
    this.fvm = buildFistsVM(ap.skin, PLAYER_OUTFIT.shirt); this.fvm.root.visible = false; R.vmCam.add(this.fvm.root);
    this.holster(true);
    HUD.hotbar();
  },
  selectSlot(n, silent) {
    if (n === this.slot) return;
    if (n && StandCtl.summoned) StandCtl.desummon(true);
    if (n && this.weaponsLocked()) { if (!silent) { UI.toast("You can't use weapons while unmasked. Press Shift to put on your mask."); Sfx.deny(); } return; }
    if (n === 1 && !this.gun) return;
    this.slot = n; this.drawT = 0; this.reloadT = 0;
    if (this.vm) this.vm.root.visible = n === 1;
    if (this.fvm) this.fvm.root.visible = n === 2;
    R.vmOn = n > 0 || StandCtl.summoned;
    if (n && !silent) Sfx.noise({ type: 'bandpass', freq: 1800, q: 2, gain: 0.25, dur: 0.12 });
    HUD.hotbar();
    if (n === 1 && this.mode && this.mode.onDraw) this.mode.onDraw();
    if (n === 2 && this.mode && this.mode.onFists) this.mode.onFists();
  },
  draw() { this.selectSlot(1); },
  endAds() { if (this.adsFov0 != null) { R.setFov(this.adsFov0); this.adsFov0 = null; } this.ads = 0; const xh = typeof HUD !== 'undefined' && HUD._xh; if (xh && xh._o) { xh._o = ''; xh.style.opacity = ''; } },
  holster(silent) {
    this.slot = 0; this.reloadT = 0; this.endAds(); this.pYaw = 0; this.pRoll = 0;
    if (this.vm) this.vm.root.visible = false;
    if (this.fvm) this.fvm.root.visible = false;
    R.vmOn = !!StandCtl.summoned;
    if (!silent) HUD.hotbar();
  },
  damage(d, fromPos) {
    if (this.downed || this.out || this.god || !this.enabled || this.protT > 0) return;
    let rem = d;
    if (this.armor > 0) { const a = Math.min(this.armor, rem); this.armor -= a; rem -= a; }
    this.hp -= rem; this.lastHurt = performance.now() / 1000;
    Sfx.hurt(); HUD.hurt(fromPos); this.kick -= 0.02;
    if (this.hp <= 0) { this.hp = 0; StandCtl.desummon(true); if (this.mode && this.mode.onPlayerDown) this.mode.onPlayerDown(); }
  },
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); },
  forward(out = V3()) { return out.set(0, 0, -1).applyQuaternion(R.camera.quaternion); },
  muzzleWorld() { const a = this.ads; return V3(0.12 * (1 - a), lerp(-0.12, -0.05, a), -0.55).applyQuaternion(R.camera.quaternion).add(R.camera.position); },
  update(dt) {
    const m = Input.mouse, now = performance.now() / 1000;
    if (this.enabled) {
      const sens = 0.0021 * (Save.data.settings.sens || 1) * (1 - 0.35 * this.ads);
      this.yaw -= m.dx * sens; this.pitch -= m.dy * sens;
      this.pitch = clamp(this.pitch, -1.5, 1.5);
      this.sway.x = damp(this.sway.x, clamp(-m.dx * 0.0012, -0.06, 0.06), 10, dt);
      this.sway.y = damp(this.sway.y, clamp(m.dy * 0.0012, -0.06, 0.06), 10, dt);
    }
    let fx = 0, fz = 0;
    if (this.protT > 0) this.protT -= dt;
    // downed players can still crawl (slowly) when the mode allows it
    const crawl = this.downed && this.crawlSpeed > 0 && !!(this.mode && this.mode.canCrawl);
    const steer = this.enabled && this.canMove && !this.out && (!this.downed || crawl);
    const control = steer && !this.downed;
    if (steer) { if (Input.held('KeyW')) fz += 1; if (Input.held('KeyS')) fz -= 1; if (Input.held('KeyD')) fx += 1; if (Input.held('KeyA')) fx -= 1; }
    this.sprint = control && Input.held('ShiftLeft') && fz > 0 && this.reloadT <= 0 && !this.noRun() && !(this.slot === 1 && Input.mouse.r);
    // mask up (Shift). Unmasked players can't run, so Shift is free in stealth
    if (control && this.canMask && !this.masked && (Input.pressed('ShiftLeft') || Input.pressed('ShiftRight'))) this.maskUp();
    if (this.maskT > 0) {
      this.maskT -= dt;
      if (this.maskT <= 0) {
        this.setMasked(true);
        Sfx.tone({ freq: 220, to: 110, type: 'sawtooth', gain: 0.08, dur: 0.25 }); UI.toast('Mask on. Weapons free.', 'gold', 2000);
        HUD.hotbar(); if (this.mode && this.mode.onMask) this.mode.onMask();
      }
    }
    const carryMul = this.carry ? (this.carry.heavy ? 0.7 : 0.85) : 1;
    const spd = crawl ? this.crawlSpeed * (fz < 0 ? 0.55 : 1) : (this.sprint ? 7.0 : 4.6) * this.speedMul * carryMul * (this.armorSlow || 1) * (this.maskT > 0 ? 0.5 : 1) * (1 - 0.45 * this.ads);
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    let wx = fx * cs - fz * sn, wz = -fx * sn - fz * cs;
    const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
    const acc = this.onGround ? 12 : 3;
    this.vel.x = damp(this.vel.x, wx * spd, acc, dt); this.vel.z = damp(this.vel.z, wz * spd, acc, dt);
    if (control && Input.pressed('Space') && this.onGround) { this.vel.y = 5.6; this.onGround = false; this.jumped++; Sfx.noise({ type: 'lowpass', freq: 400, gain: 0.12, dur: 0.06 }); }
    this.vel.y -= 17 * dt;
    if (this.preMove) this.preMove(dt, fx, fz, control);
    const before = this.pos.clone();
    Phys.move(this, dt);
    const hs = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    this.moved += hs;
    const speed = hs / Math.max(dt, 1e-4);
    const bobK = this.onGround ? clamp(speed / 5, 0, 1.3) : 0;
    this.bob += dt * (this.sprint ? 13 : 9.5) * (bobK > 0.05 ? 1 : 0);
    const ph = Math.sin(this.bob);
    if (bobK > 0.2 && Math.sign(ph) !== Math.sign(this.stepPh) && ph < 0) Sfx.step();
    this.stepPh = ph;
    const eyeH = this.downed ? (crawl ? 0.36 : 0.5) : this.eye, cf = this.camFx;
    this.kick = damp(this.kick, 0, 9, dt);
    if (!this.camLock) {
      R.camera.position.set(this.pos.x, this.pos.y + eyeH + cf.dy + (crawl ? 0 : Math.abs(ph) * 0.045 * bobK), this.pos.z);
      R.camera.rotation.set(clamp(this.pitch + this.kick + cf.pitch, -1.55, 1.55), this.yaw + this.pYaw, (this.downed && !crawl ? 0.25 : 0) + cf.roll + this.pRoll + (crawl ? 0 : Math.sin(this.bob * 0.5) * 0.004 * bobK * (1 - 0.8 * this.ads)));
    }
    if (this.maxArmor > 0 && now - this.lastHurt > 4 && this.armor < this.maxArmor && !this.downed) this.armor = Math.min(this.maxArmor, this.armor + dt * 25);
    if (this.buffT > 0) { this.buffT -= dt; if (this.buffT <= 0) { this.dmgMul = 1; this.speedMul = 1; } }
    this.updateWeapon(dt, speed);
  },
  updateWeapon(dt, speed) {
    const control = this.enabled && !this.out && this.canShoot;
    if (control && !this.downed && Input.pressed('KeyR')) StandCtl.toggle();
    // with a kit Stand out, 1/2/3 are Stand moves instead of weapon slots
    if (control && !(StandCtl.summoned && StandCtl.kit && StandCtl.kit())) {
      if (Input.pressed('Digit1') && this.gun) this.selectSlot(this.slot === 1 ? 0 : 1);
      if (Input.pressed('Digit2') && !this.downed) this.selectSlot(this.slot === 2 ? 0 : 2);
    }
    // hold right mouse with the gun out: a slight zoom, the sights come up to your eye
    const adsWant = control && !this.downed && this.slot === 1 && !!this.gun && Input.mouse.r && !this.sprint && this.reloadT <= 0 && this.drawT > 0.5 && !this.camLock;
    this.ads = damp(this.ads, adsWant ? 1 : 0, adsWant ? 13 : 16, dt); if (!adsWant && this.ads < 0.004) this.ads = 0;
    if (this.ads > 0) { if (this.adsFov0 == null) this.adsFov0 = R.camera.fov; const f = this.adsFov0 * (1 - 0.22 * this.ads); if (Math.abs(R.camera.fov - f) > 0.02) R.setFov(f); }
    else if (this.adsFov0 != null) this.endAds();
    if (this.slot !== 2) { this.pYaw = damp(this.pYaw, 0, 12, dt); this.pRoll = damp(this.pRoll, 0, 12, dt); }
    if (this.slot === 2) { if (this.downed) this.holster(); else this.updateFists(dt, speed, control); return; }
    const g = this.gun, vm = this.vm;
    if (!g) return;
    g.cd -= dt;
    if (this.slot !== 1 || !vm) return;
    this.drawT = Math.min(1, this.drawT + dt * 3.2);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { const take = Math.min(g.def.mag - g.mag, g.reserve); g.mag += take; g.reserve -= take; }
    }
    if (control && Input.pressed('KeyF')) this.reload();
    const want = control && (g.def.auto ? Input.mouse.l : Input.mouse.lDown);
    if (want && g.cd <= 0 && this.drawT > 0.85 && this.reloadT <= 0 && !this.sprint) this.fire();
    const h0 = vm.holder, base = vm.base;
    const bobK = this.onGround ? clamp(speed / 5, 0, 1.2) : 0.2;
    this.recoilT = damp(this.recoilT, 0, 14, dt);
    const reloadK = this.reloadT > 0 ? Math.sin(clamp(1 - this.reloadT / g.def.reload, 0, 1) * Math.PI) : 0;
    vm._spr = damp(vm._spr || 0, this.sprint ? 1 : 0, 8, dt);
    const drawK = 1 - smooth(this.drawT), a = smooth(this.ads), calm = 1 - 0.78 * a;
    const ap = vm.adsAt || (vm.adsAt = vm.isSmg ? V3(0, -0.074, -0.3) : V3(0, -0.066, -0.29));
    const bx = lerp(base.x, ap.x, a), by = lerp(base.y, ap.y, a), bz = lerp(base.z, ap.z, a);
    h0.position.set(bx + (this.sway.x + Math.cos(this.bob * 0.5) * 0.008 * bobK) * calm - vm._spr * 0.04, by - (this.sway.y + Math.abs(Math.sin(this.bob * 0.5)) * 0.01 * bobK) * calm - drawK * 0.3 - reloadK * 0.08 - vm._spr * 0.05, bz + this.recoilT * (0.06 - 0.025 * a));
    h0.rotation.set(this.recoilT * (0.22 - 0.12 * a) - drawK * 0.9 + reloadK * 0.35 - vm._spr * 0.35, (this.sway.x * 2) * calm + vm._spr * 0.7, reloadK * 0.7 + this.sway.x * 1.5 * calm);
    const xh = HUD._xh || (HUD._xh = $('#xhair')); if (xh) { const o = a > 0.01 ? (1 - a * 0.85).toFixed(2) : ''; if (xh._o !== o) { xh._o = o; xh.style.opacity = o; } }
    if (vm.w.slide) vm.w.slide.position.z = this.recoilT * (vm.w.kick || 0.02) * 1.4;
    if (vm.w.mag) vm.w.mag.position.y = (vm.w.mag._y != null ? vm.w.mag._y : (vm.w.mag._y = vm.w.mag.position.y)) - reloadK * 0.15;
    if (vm.w.cyl) vm.w.cyl.rotation.z = damp(vm.w.cyl.rotation.z, vm.w.cyl._target || 0, 18, dt);
    vm.flash.material.opacity = damp(vm.flash.material.opacity, 0, 40, dt);
  },
  /* fists: a four-hit chain. Jab (left), cross (right), hook (left), then a rising right uppercut that lifts them off their feet */
  updateFists(dt, speed, control) {
    const F = this.fist, vm = this.fvm; if (!vm) return;
    F.cd -= dt; if (F.t > 0) F.t -= dt; F.chainT += dt;
    this.drawT = Math.min(1, this.drawT + dt * 4);
    if (control && Input.mouse.lDown) F.buf = 0.32;             // a click during a punch queues the next one
    else if (F.buf > 0) F.buf -= dt;
    if (control && F.buf > 0 && F.cd <= 0 && this.drawT > 0.6 && !this.sprint) {
      F.buf = 0;
      if (F.chainT > 0.62 || F.n >= FIST_CHAIN.length) F.n = 0;  // a pause, or the finisher, starts the chain over
      const mv = FIST_CHAIN[F.n]; F.n++;
      F.mv = mv; F.t = F.dur = mv.dur; F.cd = mv.cd; F.chainT = -mv.dur; F.side = mv.side; F.hit = false;
      Sfx.noise({ type: 'bandpass', freq: mv.fin ? 520 : 760 + F.n * 90, sweep: mv.fin ? 420 : 260, q: 1, gain: mv.fin ? 0.32 : 0.24, dur: mv.fin ? 0.18 : 0.11 });
    }
    // the hit lands as the arm reaches full extension
    const mv = F.mv, u = mv && F.t > 0 ? 1 - F.t / F.dur : 1;
    if (mv && !F.hit && u >= mv.at) { F.hit = true; this.punch(mv); }
    const bobK = this.onGround ? clamp(speed / 5, 0, 1.2) : 0.2;
    const drawK = 1 - smooth(this.drawT), now = performance.now() / 1000;
    // extension: a snappy strike out to `at`, a slower pull back; wind: the little cock before it
    const ext = !mv || F.t <= 0 ? 0 : u < mv.at ? 1 - Math.pow(1 - u / mv.at, 3) : 1 - smooth((u - mv.at) / (1 - mv.at));
    const wind = !mv || F.t <= 0 ? 0 : Math.sin(clamp(u / (mv.at * 0.55), 0, 1) * Math.PI) * (u < mv.at * 0.55 ? 1 : 0);
    let yaw = 0, roll = 0;
    for (const [arm, s] of [[vm.R, 1], [vm.L, -1]]) {
      const idle = Math.sin(this.bob * 0.5 + (s > 0 ? 0 : Math.PI)) * 0.012 * bobK + Math.sin(now * 1.7 + s) * 0.004;
      let px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0;
      if (mv && F.t > 0) {
        if (mv.side === s) {
          if (mv.kind === 'jab') { px = -s * 0.075 * ext; py = 0.045 * ext; pz = -0.3 * ext + 0.03 * wind; rx = -0.16 * ext; ry = s * 0.24 * ext; rz = s * 0.12 * ext; }
          else if (mv.kind === 'cross') { px = -s * 0.12 * ext + s * 0.02 * wind; py = 0.05 * ext; pz = -0.36 * ext + 0.05 * wind; rx = -0.2 * ext; ry = s * 0.38 * ext; rz = s * 0.2 * ext; }
          else if (mv.kind === 'hook') { px = s * 0.07 * wind - s * 0.09 * ext; py = 0.07 * ext + 0.02 * wind; pz = -0.17 * ext; rx = -0.12 * ext; ry = s * 0.95 * ext - s * 0.15 * wind; rz = s * 0.75 * ext; }
          else { px = -s * 0.07 * ext; py = -0.09 * wind + 0.2 * ext; pz = 0.04 * wind - 0.2 * ext; rx = 0.62 * ext - 0.25 * wind; ry = s * 0.2 * ext; rz = s * 0.35 * ext; }
        } else {
          // the other hand guards the chin and pulls back as the body turns
          const g = mv.kind === 'jab' ? 0.4 : 1;
          px = s * 0.02 * ext * g; py = 0.05 * ext * g; pz = 0.05 * ext * g; rx = -0.08 * ext * g;
        }
        const tw = mv.kind === 'jab' ? 0.012 : mv.kind === 'cross' ? 0.03 : mv.kind === 'hook' ? 0.045 : 0.02;
        yaw = mv.side * tw * ext; roll = -mv.side * tw * 0.9 * ext;
      }
      arm.arm.position.set(arm.base.x + this.sway.x + px, arm.base.y + idle - drawK * 0.35 - this.sway.y + py, arm.base.z + pz);
      arm.arm.rotation.set(rx, ry, rz);
    }
    // the camera turns with the shoulders, and the uppercut rocks your head back a touch
    this.pYaw = damp(this.pYaw, -yaw, 22, dt); this.pRoll = damp(this.pRoll, roll + (mv && mv.fin && F.t > 0 ? 0 : 0), 22, dt);
    if (mv && mv.fin && F.t > 0 && u > mv.at && u < mv.at + 0.15) this.kick = Math.min(this.kick, -0.025);
  },
  punch(mv = FIST_CHAIN[0]) {
    const eye = R.camera.position.clone(), fwd = this.forward();
    const flat = V3(fwd.x, 0, fwd.z).normalize();
    let best = null, bd = 9;
    for (const e of Enemies.list) {
      if (e.dead) continue;
      const d = e.chestPos().sub(eye), L = d.length();
      if (L > (mv.fin ? 2.35 : 2.2) || (L > 0.6 && d.normalize().dot(fwd) < 0.5)) continue;
      if (L < bd) { bd = L; best = e; }
    }
    if (best) {
      const side = V3(-flat.z, 0, flat.x).multiplyScalar(mv.side * (mv.kind === 'hook' ? 0.6 : 0.15));
      Combat.damageEnemy(best, mv.dmg * this.dmgMul, { dir: flat.clone().add(side).normalize(), stun: mv.fin ? 0.5 : 0.22, kind: mv.fin ? 'upper' : 'fist' });
      Sfx.punch(best.pos); if (mv.fin) Sfx.noise({ type: 'lowpass', freq: 260, gain: 0.4, dur: 0.12 });
      const at = mv.kind === 'upper' || mv.kind === 'jab' ? best.headPos().add(V3(0, -0.08, 0)) : best.chestPos().add(V3(0, 0.25, 0));
      FX.particles(at, mv.fin ? 9 : 4, FX.geo.spark, FX.mat('#ffe2a0', true), mv.fin ? 3.5 : 2, 0.22, 4);
      this.kick -= mv.fin ? 0.03 : 0.012;
      if (mv.fin && !best.dead && !best.remote) this.launchHit(best, flat);
    }
    const r = Combat.raycast(eye, fwd, 1.7);
    for (const g of r.glass) Game.breakGlass(g.i, true);
    if (!best && r.world) Sfx.punch(r.point);
  },
  /* the uppercut finisher: up off their feet, back a couple of metres, limp */
  launchHit(e, flat) {
    if (e.knockDown) { e.knockDown(flat, 4.3, { up: 2.4, dur: rand(1.8, 2.6), from: this.pos.clone(), flee: e.ps !== 'brawl' }); return; }
    if (typeof ES !== 'undefined') {
      const x = ES.get(e); if (x.pose && x.pose !== P_RISE) return;
      ES.clearPose(e, x); ES.startRag(e, x, V3(flat.x * 4.3, 3.6, flat.z * 4.3), P_THROWN); x.pd = 2.6;
    }
  },
  reload() {
    const g = this.gun; if (!g || this.reloadT > 0 || g.mag >= g.def.mag || g.reserve <= 0) return;
    this.reloadT = g.def.reload; Sfx.reload();
  },
  fire() {
    const g = this.gun;
    if (g.mag <= 0) { Sfx.empty(); g.cd = 0.25; this.reload(); return; }
    g.mag--; g.cd = 60 / g.def.rpm; this.shots++;
    Sfx.shot(g.def.snd);
    this.recoilT = 1;
    const vm = this.vm; vm.flash.material.opacity = 1; vm.flash.material.rotation = Math.random() * TAU; vm.flash.scale.setScalar(rand(0.1, 0.15));
    if (vm.w.cyl) vm.w.cyl._target = (vm.w.cyl._target || 0) + TAU / 6;
    if (vm.w.eject) FX.shell();
    const mw = this.muzzleWorld(); FX.muzzle(mw);
    const moving = Math.hypot(this.vel.x, this.vel.z) > 1;
    const sp = (g.def.spread + (moving ? g.def.moveSpread * (1 - 0.5 * this.ads) : 0) + (this.onGround ? 0 : 0.03)) * (1 - 0.65 * this.ads);
    const dir = this.forward().add(V3(rand(-sp, sp), rand(-sp, sp), rand(-sp, sp))).normalize();
    const rk = 1 - 0.4 * this.ads;
    this.pitch += g.def.recoil * 0.45 * rk; this.kick += g.def.recoil * 0.5 * rk; this.yaw += rand(-1, 1) * g.def.recoil * 0.15 * rk;
    Combat.playerShot(R.camera.position.clone(), dir, g.def.dmg * this.dmgMul, mw);
    if (g.mag <= 0) setTimeout(() => this.reload(), 250);
    if (this.mode && this.mode.onNoise) this.mode.onNoise(this.pos, 'shot');
  }
};

/* the fist chain: side +1 is the right hand; `at` is when in the swing it lands */
const FIST_CHAIN = [
  { kind: 'jab', side: -1, dur: 0.24, at: 0.36, cd: 0.27, dmg: 11 },
  { kind: 'cross', side: 1, dur: 0.28, at: 0.38, cd: 0.31, dmg: 13 },
  { kind: 'hook', side: -1, dur: 0.32, at: 0.42, cd: 0.35, dmg: 15 },
  { kind: 'upper', side: 1, dur: 0.44, at: 0.45, cd: 0.62, dmg: 20, fin: true }
];

/* ---------------- enemies ---------------- */
const ETYPES = {
  dummy: { hp: 100, speed: 0, model: 'grunt' },
  grunt: { hp: 110, speed: 3.3, model: 'grunt', gun: 'pistol', range: 24, dmg: [2.5, 4], rof: [0.75, 1.35] },
  brawler: { hp: 170, speed: 3.9, model: 'brawler', melee: [5, 8] },
  heavy: { hp: 400, speed: 2.3, model: 'heavy', gun: 'shotgun', range: 13, dmg: [7, 11], rof: [1.4, 2.1] },
  guard: { hp: 100, speed: 2.2, model: 'guard', gun: 'pistol', range: 24, dmg: [2, 3.5], rof: [0.85, 1.4] },
  swat: { hp: 300, speed: 3.0, model: 'heavy', gun: 'smg', range: 22, dmg: [1.5, 2.8], rof: [0.26, 0.5] }
};
const ETYPE_IDX = ['dummy', 'grunt', 'brawler', 'heavy', 'guard', 'swat'];
let ENEMY_SEQ = 1;

/* ---------------- ragdoll (verlet particles + distance constraints) ----------------
   Any Humanoid can be turned into a ragdoll: joints become particles, bones become
   rigid links, and every frame the skeleton is re-aimed along the simulated links. */
const RAG_LINKS = [['pelvis', 'chest'], ['chest', 'head'], ['chest', 'shL'], ['chest', 'shR'], ['shL', 'shR'], ['pelvis', 'hipL'], ['pelvis', 'hipR'], ['hipL', 'hipR'],
  ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'], ['hipL', 'knL'], ['knL', 'ftL'], ['hipR', 'knR'], ['knR', 'ftR'],
  ['shL', 'hipL'], ['shR', 'hipR'], ['shL', 'hipR'], ['shR', 'hipL'], ['pelvis', 'shL'], ['pelvis', 'shR'], ['head', 'shL'], ['head', 'shR'], ['chest', 'hipL'], ['chest', 'hipR']];
const RAG_RAD = { head: 0.13, chest: 0.13, pelvis: 0.12, shL: 0.08, shR: 0.08, elL: 0.05, elR: 0.05, haL: 0.045, haR: 0.045, hipL: 0.08, hipR: 0.08, knL: 0.06, knR: 0.06, ftL: 0.055, ftR: 0.055 };
const _DOWN = V3(0, -1, 0), _M4 = new THREE.Matrix4();
class Ragdoll {
  constructor(hum, impulse, baseVel, hitPart) {
    this.hum = hum; hum.root.updateMatrixWorld(true);
    const J = hum.j, wp = o => o.getWorldPosition(V3());
    const P = this.P = {
      pelvis: wp(J.hips), chest: wp(J.chest), head: hum.headMesh.getWorldPosition(V3()),
      shL: wp(J.shL), shR: wp(J.shR), elL: wp(J.elL), elR: wp(J.elR), haL: wp(J.handL), haR: wp(J.handR),
      hipL: wp(J.hipL), hipR: wp(J.hipR), knL: wp(J.kneeL), knR: wp(J.kneeR), ftL: wp(J.footL), ftR: wp(J.footR)
    };
    this.keys = Object.keys(P);
    this.prev = {};
    const imp = impulse || V3();
    const near = hitPart === 'head' ? { head: 1, chest: 0.55, shL: 0.4, shR: 0.4 } : hitPart === 'legs' ? { knL: 1, knR: 1, ftL: 0.8, ftR: 0.8, pelvis: 0.5 } : { chest: 1, shL: 0.7, shR: 0.7, head: 0.75, pelvis: 0.45 };
    for (const k of this.keys) {
      const v = baseVel ? V3(baseVel.x, 0, baseVel.z) : V3();
      v.addScaledVector(imp, near[k] != null ? near[k] : 0.2);
      v.x += rand(-0.15, 0.15); v.z += rand(-0.15, 0.15);
      this.prev[k] = P[k].clone().addScaledVector(v, -1 / 60);
    }
    this.links = RAG_LINKS.map(([a, b]) => [a, b, P[a].distanceTo(P[b])]);
    this.t = 0; this.sleep = false; this.still = 0;
    this.damp = 0.993; this.slide = 0;   // slide > 0: skid along the ground with that friction coefficient instead of sticking
  }
  step(dt) {
    if (this.sleep) return;
    this.t += dt;
    const c = this.P.pelvis;
    this.near = Phys.boxes().filter(b => b.max.x > c.x - 2.2 && b.min.x < c.x + 2.2 && b.max.z > c.z - 2.2 && b.min.z < c.z + 2.2);
    const n = 2, h = Math.min(dt, 1 / 30) / n;
    let motion = 0;
    for (let s = 0; s < n; s++) motion += this._step(h);
    if (motion < 0.0006) this.still += dt; else this.still = 0;
    if (this.t > 7 || this.still > 0.6) this.sleep = true;
  }
  _step(h) {
    const P = this.P, Q = this.prev, g = 15, dm = this.damp;
    let motion = 0; this._h = h;
    for (const k of this.keys) {
      const p = P[k], q = Q[k];
      const vx = (p.x - q.x) * dm, vy = (p.y - q.y) * dm, vz = (p.z - q.z) * dm;
      motion += Math.abs(vx) + Math.abs(vy) + Math.abs(vz);
      q.copy(p); p.x += vx; p.y += vy - g * h * h; p.z += vz;
    }
    for (let it = 0; it < 8; it++) {
      for (const L of this.links) {
        const pa = P[L[0]], pb = P[L[1]];
        const dx = pb.x - pa.x, dy = pb.y - pa.y, dz = pb.z - pa.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const k = (d - L[2]) / d * 0.5;
        pa.x += dx * k; pa.y += dy * k; pa.z += dz * k; pb.x -= dx * k; pb.y -= dy * k; pb.z -= dz * k;
      }
      if (it % 2 === 1) for (const k of this.keys) this.collide(k);
    }
    return motion / this.keys.length;
  }
  collide(k) {
    const p = this.P[k], q = this.prev[k], r = RAG_RAD[k];
    let floor = Phys.base(p.x, p.z);
    for (const b of this.near) if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && b.max.y <= p.y + 0.22 && b.max.y > floor) floor = b.max.y;
    if (p.y < floor + r) {
      p.y = floor + r; q.y = p.y;
      if (this.slide) {
        // Coulomb friction: a fixed deceleration, so a fast body skids and rolls a long way
        const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), red = this.slide * 15 * this._h * this._h / 4;
        if (d <= red) { q.x = p.x; q.z = p.z; } else { q.x += dx / d * red; q.z += dz / d * red; }
      } else { q.x = lerp(q.x, p.x, 0.3); q.z = lerp(q.z, p.z, 0.3); }
    }
    for (const b of this.near) {
      if (b.max.y < p.y + 0.22 || b.min.y > p.y + r) continue;
      if (p.x < b.min.x - r || p.x > b.max.x + r || p.z < b.min.z - r || p.z > b.max.z + r) continue;
      const l = p.x - (b.min.x - r), rr = (b.max.x + r) - p.x, n = p.z - (b.min.z - r), f = (b.max.z + r) - p.z, m = Math.min(l, rr, n, f);
      if (m === l) p.x = b.min.x - r; else if (m === rr) p.x = b.max.x + r; else if (m === n) p.z = b.min.z - r; else p.z = b.max.z + r;
    }
  }
  basis(x, y) { const z = V3().crossVectors(x, y); return new THREE.Quaternion().setFromRotationMatrix(_M4.makeBasis(x, y, z)); }
  apply() {
    const h = this.hum, J = h.j, P = this.P;
    h.root.position.set(0, 0, 0); h.root.quaternion.identity();
    const up = P.chest.clone().sub(P.pelvis).normalize();
    const right = P.hipL.clone().sub(P.hipR); right.addScaledVector(up, -right.dot(up)).normalize();
    const qH = this.basis(right, up);
    J.hips.position.copy(P.pelvis); J.hips.quaternion.copy(qH);
    const spineW = V3(0, 0.06, 0).applyQuaternion(qH).add(P.pelvis);
    const cu = P.chest.clone().sub(spineW).normalize();
    const cr = P.shL.clone().sub(P.shR); cr.addScaledVector(cu, -cr.dot(cu)).normalize();
    const qC = this.basis(cr, cu);
    J.spine.quaternion.copy(qH.clone().invert().multiply(qC)); J.chest.quaternion.identity();
    const hu = P.head.clone().sub(P.chest).normalize();
    const hr = cr.clone().addScaledVector(hu, -cr.dot(hu)).normalize();
    J.neck.quaternion.copy(qC.clone().invert().multiply(this.basis(hr, hu))); J.head.quaternion.identity();
    const limb = (joint, parentQ, a, b) => { const d = P[b].clone().sub(P[a]).normalize().applyQuaternion(parentQ.clone().invert()); joint.quaternion.setFromUnitVectors(_DOWN, d); return parentQ.clone().multiply(joint.quaternion); };
    limb(J.elL, limb(J.shL, qC, 'shL', 'elL'), 'elL', 'haL'); J.handL.quaternion.identity();
    limb(J.elR, limb(J.shR, qC, 'shR', 'elR'), 'elR', 'haR'); J.handR.quaternion.identity();
    limb(J.kneeL, limb(J.hipL, qH, 'hipL', 'knL'), 'knL', 'ftL'); J.footL.quaternion.identity();
    limb(J.kneeR, limb(J.hipR, qH, 'hipR', 'knR'), 'knR', 'ftR'); J.footR.quaternion.identity();
  }
}
function makeHealthBar() {
  const g = new THREE.Group();
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#111', transparent: true, opacity: 0.75, depthWrite: false }));
  bg.scale.set(0.82, 0.09, 1);
  const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#d9483b', depthWrite: false }));
  fg.center.set(0, 0.5); fg.position.x = -0.39; fg.scale.set(0.78, 0.06, 1);
  g.add(bg, fg);
  return { g, fg };
}
class Enemy {
  constructor(type, pos, o = {}) {
    this.id = o.id || (ENEMY_SEQ++);
    this.type = type; this.def = ETYPES[type];
    const seed = o.seed != null ? o.seed : Math.random();
    this.hum = this.def.make ? this.def.make(seed) : makeHowler(this.def.model, seed);
    this.root = this.hum.root; R.scene.add(this.root);
    this.pos = pos.clone(); this.vel = V3(); this.yaw = o.yaw || 0; this.R = 0.3; this.H = 1.8; this.onGround = true;
    this.maxHp = this.def.hp * (o.hpMul || 1); this.hp = this.maxHp; this.dmgMul = o.dmgMul || 1;
    this.remote = !!o.remote; this.state = 0; this.stun = 0; this.book = 0; this.jam = 0;
    this.fireCd = rand(0.6, 1.6); this.punchCd = 0.8; this.punchT = 0; this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeT = 0;
    this.dead = false; this.deadT = 0; this.flash = 0; this.walkPh = Math.random() * 10; this.retarget = 0; this.losT = 0; this.los = false; this.fc = 0;
    this.patrol = o.patrol || null; this.patrolI = 0; this.waitT = 0; this.alert = !o.patrol; this.sus = 0;
    this.weave = rand(0, 10); this.speedMul = o.speedMul || 1;
    if (this.def.gun) this.gun = gunToHand(this.hum, this.def.gun);
    this.bar = makeHealthBar(); this.root.add(this.bar.g); this.bar.g.position.y = 2.12; this.bar.g.visible = !!o.showBar;
    this.alwaysBar = !!o.showBar;
    this.mats = this.hum.allMats();
    this.flinchT = 0; this.staggerT = 0; this.fl = { x: 0, z: -1 }; this.lastHitDir = null;
    this.netPos = this.pos.clone(); this.netYaw = this.yaw;
    this.place();
  }
  place() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
  headPos() { return V3(this.pos.x, this.pos.y + 1.72 * (this.hum.cfg.height || 1), this.pos.z).add(V3(Math.sin(this.yaw) * 0.03, 0, Math.cos(this.yaw) * 0.03)); }
  chestPos() { return V3(this.pos.x, this.pos.y + 1.25, this.pos.z); }
  /* a short additive "got hit" reaction: lean away from the shot, head snap, arms jerk, brief stagger */
  flinch(dir, head) {
    this.flinchT = 0.34; this.flinchHead = !!head; this.staggerT = 0.28;
    if (dir) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); const l = Math.hypot(dir.x, dir.z) || 1; this.fl = { x: (c * dir.x - s * dir.z) / l, z: (s * dir.x + c * dir.z) / l }; this.lastHitDir = V3(dir.x, 0, dir.z).normalize(); }
    else this.fl = { x: rand(-0.3, 0.3), z: -1 };
  }
  hit(d, o = {}) {
    if (this.dead) return;
    if (this.book > 0) d *= 1.5;
    this.hp -= d; this.flash = 1;
    this.flinch(o.dir, o.head);
    if (o.dir && !this.remote && this.stun <= 0) { this.pos.x += o.dir.x * 0.05; this.pos.z += o.dir.z * 0.05; }
    if (!this.alwaysBar) { this.bar.g.visible = true; this._barT = 3; }
    if (!this.alert) { this.alert = true; if (Game.mode && Game.mode.onAlert) Game.mode.onAlert('shot'); }
    if (this.hp <= 0) this.die(o);
  }
  die(o = {}) {
    if (this.dead) return;
    this.dead = true; this.hp = 0; this.deadT = 0; this.bar.g.visible = false; this.state = 5;
    FX.blood(this.chestPos(), V3(0, 1, 0));
    Sfx.flesh(this.pos);
    this.place();
    let dir = o.dir || this.lastHitDir;
    if (!dir) { dir = this.pos.clone().sub(Player.pos); dir.y = 0; }
    dir = V3(dir.x, 0, dir.z).normalize();
    const force = o.force || (o.head ? 3.2 : 2.4);
    const imp = dir.multiplyScalar(force); imp.y = o.force ? force * 0.45 : 0.7;
    this.rag = new Ragdoll(this.hum, imp, this.remote ? null : this.vel, o.head ? 'head' : null);
    if (Game.mode && Game.mode.onEnemyDeath) Game.mode.onEnemyDeath(this, o);
  }
  dispose() { R.scene.remove(this.root); this.root.traverse(c => { if (c.isMesh) { c.geometry.dispose(); } }); }
  pickTarget(targets) {
    let best = null, bd = 1e9;
    // downed players are off limits: Howler only goes after people still standing
    for (const t of targets) { if (!t.alive || t.downed) continue; const d = t.pos.distanceToSquared(this.pos); if (d < bd) { bd = d; best = t; } }
    this.target = best;
  }
  update(dt, targets) {
    this.flash = Math.max(0, this.flash - dt * 6);
    const fl = this.flash;
    for (const m of this.mats) { m.emissive.setRGB(fl * 0.9, fl * 0.1, fl * 0.05); }
    if (this._barT > 0) { this._barT -= dt; if (this._barT <= 0 && !this.alwaysBar) this.bar.g.visible = false; }
    this.bar.fg.scale.x = 0.78 * clamp(this.hp / this.maxHp, 0, 1);
    if (this.book > 0) this.book -= dt;
    if (this.jam > 0) this.jam -= dt;
    if (this.flinchT > 0) this.flinchT -= dt;
    if (this.staggerT > 0) this.staggerT -= dt;
    if (this.dead) {
      this.deadT += dt;
      if (this.rag && !this.rag.sleep) { this.rag.step(dt); this.rag.apply(); }
      else if (this.deadT > 7.5) this.root.position.y -= dt * 0.35;
      return;
    }
    if (this.remote) { this.updateRemote(dt); return; }
    if (this.stun > 0) {
      this.stun -= dt; this.state = 4; this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); this.vel.y -= 17 * dt; Phys.move(this, dt); this.anim(dt, 0); this.place(); return;
    }
    this.retarget -= dt;
    if (this.retarget <= 0) { this.pickTarget(targets); this.retarget = 0.45; }
    const T = this.target;
    let mx = 0, mz = 0, face = null, speed = this.def.speed * this.speedMul * (this.staggerT > 0 ? 0.3 : 1);
    this.state = 0;
    const W = World.cur;
    if (!this.alert && this.patrol) {
      const p = this.patrol[this.patrolI];
      const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
      this.patrolT = (this.patrolT || 0) + dt;
      if (d < 0.6 || this.patrolT > 14) { this.waitT += dt; if (this.waitT > 2.5) { this.waitT = 0; this.patrolT = 0; this.patrolI = (this.patrolI + 1) % this.patrol.length; } face = this.yaw + Math.sin(this.waitT * 1.5) * 0.02; }
      else { const wp = W.nav ? W.nav.next(this.pos, p) : p; const ddx = wp.x - this.pos.x, ddz = wp.z - this.pos.z, dd = Math.hypot(ddx, ddz) || 1; mx = ddx / dd; mz = ddz / dd; face = Math.atan2(mx, mz); speed *= 0.55; }
      if (this.sus > 0.3 && this.susTarget) { mx = mz = 0; const st = this.susTarget; face = Math.atan2(st.x - this.pos.x, st.z - this.pos.z); }
    } else if (T) {
      const tp = T.pos;
      const dx = tp.x - this.pos.x, dz = tp.z - this.pos.z, dist = Math.hypot(dx, dz) || 0.001;
      this.losT -= dt;
      if (this.losT <= 0) { this.losT = 0.25; this.los = losClear(this.headPos(), V3(tp.x, tp.y + 1.4, tp.z)); }
      const toward = () => { const wp = (W.nav && !(this.los && Math.abs(tp.y - this.pos.y) < 1.4)) ? W.nav.next(this.pos, tp) : tp; const ddx = wp.x - this.pos.x, ddz = wp.z - this.pos.z, dd = Math.hypot(ddx, ddz) || 1; return [ddx / dd, ddz / dd]; };
      const t = this.type;
      if (t === 'dummy') { face = Math.atan2(dx, dz); }
      else if (t === 'brawler') {
        if (this.punchT > 0) {
          const prev = this.punchT; this.punchT -= dt; this.state = 2; face = Math.atan2(dx, dz);
          if (prev > 0.16 && this.punchT <= 0.16 && dist < 2.0) { Combat.hurtTarget(T, rand(...this.def.melee) * this.dmgMul, this.pos); Sfx.punch(this.pos); }
        } else {
          this.punchCd -= dt;
          if (dist < 1.55 && this.punchCd <= 0) { this.punchT = 0.5; this.punchCd = 1.25; }
          else if (dist > 1.2) {
            [mx, mz] = toward();
            if (this.los && dist > 2.5) { const w = Math.sin(this.weave += dt * 2.4) * 0.75; mx += -mz * w; mz += mx * w; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; }
            face = Math.atan2(dx, dz); this.state = 1;
          } else face = Math.atan2(dx, dz);
        }
      } else {
        // gunmen: grunt, guard (alert), heavy
        const range = this.def.range;
        const ideal = t === 'heavy' ? 6 : 11;
        if (!this.los || dist > range * 0.85) { [mx, mz] = toward(); this.state = 1; }
        else if (dist < ideal * 0.55) { mx = -dx / dist * 0.7; mz = -dz / dist * 0.7; this.state = 1; }
        else { this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeDir *= -1; this.strafeT = rand(1, 2.6); } mx = -dz / dist * this.strafeDir * 0.6; mz = dx / dist * this.strafeDir * 0.6; if (dist > ideal) { mx += dx / dist * 0.5; mz += dz / dist * 0.5; } this.state = 3; }
        if (this.los) face = Math.atan2(dx, dz);
        if (this.los && dist < range && this.jam <= 0) {
          this.fireCd -= dt;
          if (this.fireCd <= 0) { this.fireCd = rand(...this.def.rof); this.shoot(T, dist); }
          this.state = 3;
        }
      }
    }
    // unstick: if we want to move but are not getting anywhere, sidestep around the obstacle
    if (mx || mz) {
      const ml = Math.hypot(mx, mz) || 1, mag = Math.min(1, ml), dx = mx / ml, dz = mz / ml;
      const moved = this._lp ? Math.hypot(this.pos.x - this._lp.x, this.pos.z - this._lp.z) / dt : speed;
      if (moved < speed * mag * 0.3) this.stuckT = (this.stuckT || 0) + dt; else this.stuckT = Math.max(0, (this.stuckT || 0) - dt * 2);
      if (this.stuckT > 0.35 && !(this.avoidT > 0)) { this.avoidT = rand(0.9, 1.5); this.avoidSide = this.pickSide(dx, dz); }
      if (this.avoidT > 0) {
        this.avoidT -= dt; const s = this.avoidSide;
        mx = (dx * 0.2 - dz * s) * Math.max(mag, 0.8); mz = (dz * 0.2 + dx * s) * Math.max(mag, 0.8);
        if (this.avoidT <= 0) this.stuckT = 0;
      }
    }
    this._lp = this._lp || V3(); this._lp.copy(this.pos);
    // separation
    for (const o of Enemies.list) {
      if (o === this || o.dead) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.6 && d2 > 1e-6) { const d = Math.sqrt(d2); mx += dx / d * 0.6; mz += dz / d * 0.6; }
    }
    this.vel.x = damp(this.vel.x, mx * speed, 8, dt); this.vel.z = damp(this.vel.z, mz * speed, 8, dt); this.vel.y -= 17 * dt;
    Phys.move(this, dt);
    if (face == null && (Math.abs(this.vel.x) + Math.abs(this.vel.z) > 0.3)) face = Math.atan2(this.vel.x, this.vel.z);
    if (face != null) this.yaw = dampAngle(this.yaw, face, 10, dt);
    this.anim(dt, Math.hypot(this.vel.x, this.vel.z));
    this.place();
  }
  pickSide(dx, dz) {
    const boxes = Phys.boxes(), y = this.pos.y;
    const blocked = (px, pz) => boxes.some(b => px > b.min.x - 0.35 && px < b.max.x + 0.35 && pz > b.min.z - 0.35 && pz < b.max.z + 0.35 && b.max.y > y + 0.4 && b.min.y < y + 1.7);
    const sides = Math.random() < 0.5 ? [1, -1] : [-1, 1];
    for (const s of sides) { const px = this.pos.x + (dx * 0.6 - dz * s) * 1.6, pz = this.pos.z + (dz * 0.6 + dx * s) * 1.6; if (!blocked(px, pz)) return s; }
    return sides[0];
  }
  shoot(T, dist) {
    this.fc++;
    const muzzle = this.gun ? this.gun.muzzle.getWorldPosition(V3()) : this.headPos();
    const tChest = V3(T.pos.x, T.pos.y + (T.downed ? 0.4 : 1.3), T.pos.z);
    let acc = clamp(0.82 - dist * 0.026, 0.25, 0.8);
    if (T.moving) acc *= 0.75;
    if (this.type === 'heavy') acc = dist < 8 ? 0.85 : 0.4;
    const hit = Math.random() < acc;
    const end = hit ? tChest : tChest.clone().add(V3(rand(-1.2, 1.2), rand(-0.6, 0.9), rand(-1.2, 1.2)));
    FX.tracer(muzzle, end, '#ffcf8a'); FX.enemyFlash(muzzle);
    Sfx.shot(this.def.gun === 'shotgun' ? 'shotgun' : this.def.gun === 'smg' ? 'smg' : 'pistol', this.pos);
    if (hit) { let d = rand(...this.def.dmg) * this.dmgMul; if (this.type === 'heavy') d *= clamp(1.3 - dist / 13, 0.35, 1); Combat.hurtTarget(T, d, this.pos); }
  }
  updateRemote(dt) {
    if (this.punchT > 0) this.punchT -= dt;
    const k = 1 - Math.exp(-12 * dt);
    const before = this.pos.clone();
    this.pos.lerp(this.netPos, k);
    this.yaw = dampAngle(this.yaw, this.netYaw, 12, dt);
    const sp = before.distanceTo(this.pos) / Math.max(dt, 1e-4);
    if (this.state === 4) this.anim(dt, 0); else this.anim(dt, sp);
    this.place();
  }
  anim(dt, speed) {
    this.animBase(dt, speed);
    if (this.flinchT > 0) {
      const hm = this.hum, k0 = clamp(this.flinchT / 0.34, 0, 1), k = k0 * k0 * (3 - 2 * k0);
      const fz = this.fl.z, fx = this.fl.x, j = hm.j;
      j.spine.rotation.x += fz * 0.38 * k; j.spine.rotation.z -= fx * 0.28 * k;
      j.head.rotation.x += fz * (this.flinchHead ? 0.75 : 0.22) * k; j.head.rotation.z -= fx * 0.3 * k;
      j.shL.rotation.z += 0.3 * k; j.shR.rotation.z -= 0.3 * k; j.shL.rotation.x -= 0.15 * k; j.shR.rotation.x -= 0.15 * k;
      j.kneeL.rotation.x += 0.18 * k; j.kneeR.rotation.x += 0.12 * k;
      j.hips.position.y -= 0.025 * k;
    }
  }
  animBase(dt, speed) {
    const hm = this.hum;
    hm.resetPose();
    const amt = clamp(speed / 3.2, 0, 1);
    this.walkPh += dt * (2.2 + speed * 2.4);
    if (amt > 0.05) hm.walk(this.walkPh, amt);
    else hm.breathe(this.walkPh * 0.5);
    const t = this.type;
    if (this.state === 4) {
      hm.set({ shL: [-0.2, 0, 0.5], shR: [-0.2, 0, -0.5], head: [0.3 + Math.sin(this.walkPh * 9) * 0.05, 0, 0], spine: [0.2, 0, 0] });
      return;
    }
    if (t === 'brawler') {
      hm.j.shL.rotation.x = -1.05; hm.j.shL.rotation.z = -0.25; hm.j.elL.rotation.x = -1.7;
      hm.j.shR.rotation.x = -0.95; hm.j.shR.rotation.z = 0.25; hm.j.elR.rotation.x = -1.8;
      if (this.state === 2) {
        const p = 1 - clamp(this.punchT / 0.5, 0, 1);
        const k = p < 0.6 ? -p / 0.6 * 0.4 : (p - 0.6) / 0.4;
        hm.j.shR.rotation.x = -0.95 - 0.7 * Math.max(0, k); hm.j.elR.rotation.x = -1.8 + 1.7 * Math.max(0, k); hm.j.spine.rotation.y = -0.4 * Math.max(0, k) + 0.25 * Math.min(0, k) * -1;
      }
    } else if (this.gun && (this.state === 3 || this.alert)) {
      const aimP = this.target ? clamp(Math.atan2((this.target.pos.y + 1.2) - (this.pos.y + 1.4), Math.max(1, Math.hypot(this.target.pos.x - this.pos.x, this.target.pos.z - this.pos.z))), -0.6, 0.6) : 0;
      hm.j.shR.rotation.set(-Math.PI / 2 - aimP, 0, 0.05); hm.j.elR.rotation.set(0, 0, 0);
      hm.j.shL.rotation.set(-1.35 - aimP, 0, -0.55); hm.j.elL.rotation.set(-0.45, -0.3, 0);
      hm.j.head.rotation.x = -aimP * 0.5;
    }
  }
  animDeath(dt) {
    this.deadT += dt;
    const k = clamp(this.deadT / 0.55, 0, 1);
    this.root.rotation.set(-smooth(k) * Math.PI / 2 * 0.98, this.yaw, 0, 'YXZ');
    this.root.position.set(this.pos.x, this.pos.y + Math.sin(k * Math.PI) * 0.15, this.pos.z);
    if (this.deadT > 7) this.root.position.y = this.pos.y - (this.deadT - 7) * 0.4;
  }
}
const Enemies = {
  list: [], byId: new Map(),
  add(e) { this.list.push(e); this.byId.set(e.id, e); return e; },
  remove(e) { e.dispose(); this.list.splice(this.list.indexOf(e), 1); this.byId.delete(e.id); },
  clear() { for (const e of this.list) e.dispose(); this.list.length = 0; this.byId.clear(); },
  alive() { return this.list.filter(e => !e.dead); },
  update(dt, targets) {
    for (const e of this.list) e.update(dt, targets);
    for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; if (e.dead && e.deadT > 9) this.remove(e); }
  }
};

/* ---------------- combat ---------------- */
const Combat = {
  raycast(o, d, maxD = 150) {
    const W = World.cur;
    let tw = maxD;
    if (W) for (const b of W.boxes) { if (b.noBullet) continue; const t = rayBox(o, d, b, tw); if (t < tw) tw = t; }
    let te = Infinity, en = null, head = false;
    for (const e of Enemies.list) {
      if (e.dead) continue;
      const hp = e.headPos();
      const th = raySphere(o, d, hp, 0.16);
      if (th < te) { te = th; en = e; head = true; }
      const tb = rayCylY(o, d, e.pos.x, e.pos.z, 0.3 * (e.hum.cfg.bulk || 1), e.pos.y, e.pos.y + 1.52);
      if (tb < te) { te = tb; en = e; head = false; }
    }
    const tEnd = Math.min(tw, te);
    const glass = [];
    if (W) for (const g of W.glass) { if (!g.alive) continue; const t = rayBox(o, d, g.box, tEnd); if (t < tEnd) glass.push(g); }
    return { glass, enemy: te < tw ? en : null, head, t: tEnd, point: o.clone().addScaledVector(d, tEnd), world: tw < te && tw < maxD };
  },
  playerShot(o, d, dmg, muzzle) {
    const r = this.raycast(o, d);
    for (const g of r.glass) Game.breakGlass(g.i, true);
    if (r.enemy) {
      const e = r.enemy, dd = dmg * (r.head ? 2 : 1);
      this.damageEnemy(e, dd, { head: r.head, kind: 'bullet', dir: d.clone() });
      FX.blood(r.point, d.clone().multiplyScalar(0.5));
    } else if (r.world) FX.impact(r.point, d);
    FX.tracer(muzzle, r.point);
  },
  damageEnemy(e, d, o = {}) {
    if (e.dead) return;
    if (e.remote) {
      this.queueHit([e.id, Math.round(d), o.stun || 0, o.book || 0, o.push ? +o.push.x.toFixed(2) : 0, o.push ? +o.push.z.toFixed(2) : 0, o.jam || 0]);
      e.flash = 1; e.hp -= d * (e.book > 0 ? 1.5 : 1);
      e.flinch(o.dir || (o.push ? o.push.clone() : null), o.head);
      HUD.hitmark(e.hp <= 0);
      return;
    }
    if (!o.dir && o.push) { o.dir = o.push.clone().normalize(); o.force = o.force || 5; }
    if (o.stun) e.stun = Math.max(e.stun, o.stun);
    if (o.book) e.book = Math.max(e.book, o.book);
    if (o.jam) e.jam = Math.max(e.jam, o.jam);
    if (o.push) { e.pos.x += o.push.x; e.pos.z += o.push.z; const b = Phys.boxes(); Phys.resolve(e, b); Phys.resolve(e, b); }
    const was = e.dead;
    e.hit(d, { byMe: o.byMe !== false, by: o.by, dir: o.dir, head: o.head, force: o.force });
    if (o.byMe !== false) HUD.hitmark(!was && e.dead);
  },
  q: [], _qt: 0,
  queueHit(row) { this.q.push(row); if (!this._qt) this._qt = setTimeout(() => this.flushHits(), 80); },
  flushHits() { this._qt = 0; if (!this.q.length) return; const h = this.q.splice(0, 40); Net.pemit('act', { a: 'hits', h }); if (this.q.length) this._qt = setTimeout(() => this.flushHits(), 80); },
  hurtTarget(T, d, from) {
    if (T.local) Player.damage(d, from);
    else if (T.peer) Net.pemit('pdmg', { t: T.peer, d: Math.round(d), x: +from.x.toFixed(1), z: +from.z.toFixed(1) });
  }
};

/* ---------------- bystanders ----------------
   0 calm · 1 fleeing · 2 calling Howler · 3 sitting down, quiet · 4 gone
   The host simulates them; everyone else just follows the synced state. */
const CIV_DOWN = { hipL: [-1.42, 0, 0.12], hipR: [-1.42, 0, -0.12], kneeL: [0.35, 0, 0], kneeR: [0.5, 0, 0], spine: [0.22, 0, 0], neck: [0.15, 0, 0], head: [0.2, 0, 0], shL: [-2.55, 0, 0.55], elL: [-2.15, 0, 0], shR: [-2.55, 0, -0.55], elR: [-2.15, 0, 0] };
class Civilian {
  constructor(pos, o = {}) {
    this.id = o.id; this.look = o.look || 'guest'; this.seed = o.seed != null ? o.seed : Math.random();
    this.hum = makeCivilian(this.seed, this.look);
    this.root = this.hum.root; R.scene.add(this.root);
    this.pos = pos.clone(); this.vel = V3(); this.yaw = o.yaw || 0; this.R = 0.27; this.H = 1.7; this.onGround = true;
    this.state = 0; this.callK = 0; this.sus = 0; this.waitT = rand(0.5, 4); this.goal = null; this.walkPh = Math.random() * 10; this.fleeT = 0;
    this.spots = o.spots || null; this.exits = o.exits || []; this.remote = !!o.remote;
    this.netPos = this.pos.clone(); this.netYaw = this.yaw; this.calm = o.calm || 0;
    this.sprite = makeCallSprite(); this.sprite.visible = false; this.sprite.position.y = 2.1; this.root.add(this.sprite);
    this._spK = -1;
    this.place();
  }
  get alive() { return this.state !== 4; }
  place() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
  headPos() { return V3(this.pos.x, this.pos.y + (this.state === 3 ? 0.85 : 1.58), this.pos.z); }
  chestPos() { return V3(this.pos.x, this.pos.y + (this.state === 3 ? 0.6 : 1.2), this.pos.z); }
  /* can this person see point p (a player's head)? */
  sees(p, range = 15, fov = 0.34) {
    if (this.state === 4) return false;
    const h = this.headPos(), dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
    if (d > range || Math.abs(p.y - h.y) > 2.6) return false;
    if (d > 2.5 && (Math.sin(this.yaw) * dx + Math.cos(this.yaw) * dz) / d < fov) return false;
    return losClear(h, p);
  }
  scare(callChance = 0.5) {
    if (this.state !== 0) return;
    if (Math.random() < callChance) this.startCall(); else { this.state = 1; this.fleeT = 0; this.goal = null; }
    Sfx.tone({ freq: 900, to: 1300, type: 'sine', gain: 0.03, dur: 0.15 });
  }
  startCall() { this.state = 2; this.callK = 0; this.vel.set(0, 0, 0); }
  subdue() { if (this.state === 4) return; this.state = 3; this.callK = 0; this.vel.set(0, 0, 0); }
  /* host simulation. ctx: { onCall(civ), threats: [pos] } */
  update(dt, ctx = {}) {
    if (this.state === 4) { this.root.visible = false; return; }
    if (this.remote) {
      const b = this.pos.clone();
      this.pos.lerp(this.netPos, 1 - Math.exp(-10 * dt)); this.yaw = dampAngle(this.yaw, this.netYaw, 10, dt);
      this.anim(dt, b.distanceTo(this.pos) / Math.max(dt, 1e-4)); this.place(); this.drawCall(); return;
    }
    const W = World.cur;
    let mx = 0, mz = 0, speed = 1.25, face = null;
    const goTo = (p) => { const wp = W && W.nav ? W.nav.next(this.pos, p) : p; const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z, d = Math.hypot(dx, dz) || 1; mx = dx / d; mz = dz / d; };
    if (this.state === 0) {
      if (this.goal) {
        goTo(this.goal);
        if (Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < 0.6 && Math.abs(this.goal.y - this.pos.y) < 1) { this.goal = null; this.waitT = rand(3, 9); this.lookYaw = rand(-Math.PI, Math.PI); }
        if ((this.goalT += dt) > 22) this.goal = null;
      } else {
        this.waitT -= dt;
        if (this.lookYaw != null) face = this.lookYaw;
        if (this.waitT <= 0 && this.spots && this.spots.length) {
          const near = this.spots.filter(s => Math.abs(s.y - this.pos.y) < 1 || Math.random() < 0.15);
          this.goal = pick(near.length ? near : this.spots); this.goalT = 0;
        }
      }
    } else if (this.state === 1) {
      speed = 4.3; this.fleeT += dt;
      if (!this.goal && this.exits.length) { let bd = 1e9; for (const e of this.exits) { const d = e.distanceTo(this.pos); if (d < bd) { bd = d; this.goal = e; } } }
      if (this.goal) { goTo(this.goal); if (Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < 1.1 && Math.abs(this.goal.y - this.pos.y) < 1.2) { this.state = 4; this.root.visible = false; return; } }
      if (this.fleeT > 30 || !this.goal) this.state = 3;
    } else if (this.state === 2) {
      speed = 0;
      this.callK += dt / 7;
      const th = ctx.threats && ctx.threats.length ? ctx.threats.reduce((a, b) => a.distanceToSquared(this.pos) < b.distanceToSquared(this.pos) ? a : b) : null;
      if (th) face = Math.atan2(this.pos.x - th.x, this.pos.z - th.z);
      if (this.callK >= 1) { this.callK = 0; this.state = 1; this.goal = null; this.fleeT = 0; if (ctx.onCall) ctx.onCall(this); }
    } else if (this.state === 3) speed = 0;
    for (const o of ctx.crowd || []) {
      if (o === this || o.state === 4) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.4 && d2 > 1e-6 && speed > 0) { const d = Math.sqrt(d2); mx += dx / d * 0.5; mz += dz / d * 0.5; }
    }
    this.vel.x = damp(this.vel.x, mx * speed, 8, dt); this.vel.z = damp(this.vel.z, mz * speed, 8, dt); this.vel.y -= 17 * dt;
    Phys.move(this, dt);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (face == null && sp > 0.3) face = Math.atan2(this.vel.x, this.vel.z);
    if (face != null) this.yaw = dampAngle(this.yaw, face, 6, dt);
    this.anim(dt, sp); this.place(); this.drawCall();
  }
  drawCall() {
    const on = this.state === 2;
    this.sprite.visible = on;
    if (on) { const k = Math.round(this.callK * 40); if (k !== this._spK) { this._spK = k; this.sprite.draw(this.callK); } }
  }
  anim(dt, speed) {
    const hm = this.hum; hm.resetPose();
    this.walkPh += dt * (2.2 + speed * 2.3);
    hm.phone.visible = this.state === 2;
    if (this.state === 3) {
      hm.set(CIV_DOWN); hm.j.hips.position.y = hm.rest.hips.y * 0.17;
      hm.j.head.rotation.x += Math.sin(this.walkPh * 3) * 0.02; return;
    }
    const amt = clamp(speed / 3, 0, 1);
    if (amt > 0.05) hm.walk(this.walkPh, amt); else hm.breathe(this.walkPh * 0.5);
    if (this.state === 1) {
      const s = Math.sin(this.walkPh * 1.3);
      hm.j.shL.rotation.set(-2.2 + s * 0.3, 0, 0.5); hm.j.elL.rotation.set(-0.9, 0, 0);
      hm.j.shR.rotation.set(-2.2 - s * 0.3, 0, -0.5); hm.j.elR.rotation.set(-0.9, 0, 0);
      hm.j.spine.rotation.x = 0.2;
    } else if (this.state === 2) {
      hm.j.shR.rotation.set(-0.45, 0, -0.55); hm.j.elR.rotation.set(-2.45, 0, 0); hm.j.handR.rotation.set(0, 0, 0.3);
      hm.j.head.rotation.z = 0.12; hm.j.shL.rotation.set(-0.3, 0, 0.12);
    }
  }
  dispose() { R.scene.remove(this.root); this.hum.dispose(); }
}

/* Humanoid Stands (def.front): it waits behind your right shoulder, and when it attacks it floats out
   in front of you and does the punching with its own fists. You stay you: your own hands, which keep
   still. It stands a little to the right so the crosshair stays clear, turned in toward what you aim at.
   front: true covers acts 1-4 (punch, barrage, finisher, grab); a list such as [1, 2] picks the acts.
   Every new humanoid Stand should set it. Small or creature Stands (def.lift) float at shoulder height. */
function standFrontAct(id, act) {
  const d = id && STANDS[id]; if (!d || !d.front || !act) return false;
  return (Array.isArray(d.front) ? d.front : [1, 2, 3, 4]).includes(act);
}
// where it stands while it attacks: ahead of you, to the right and a little low, so you look past
// its left shoulder and the crosshair stays clear while its fists fly in toward what you aim at
const STAND_FRONT = 1.3, STAND_FRONT_SIDE = 0.42, STAND_FRONT_DY = -0.22;
/* the spot in front of a user (pos, flat forward f) and the way it faces: in toward the aim point */
function standFrontSpot(pos, f) {
  const r = V3(-f.z, 0, f.x), p = pos.clone().addScaledVector(f, STAND_FRONT).addScaledVector(r, STAND_FRONT_SIDE);
  const aim = pos.clone().addScaledVector(f, 3.6), yaw = Math.atan2(aim.x - p.x, aim.z - p.z);
  p.y = pos.y + STAND_FRONT_DY; return { p, yaw };
}
/* your own hands while a humanoid Stand fights in front of you: they stay up in your guard, just
   tensing (a tremor during the barrage). The Stand does the punching, not you. */
function standOwnHands(vm, front, act, t) {
  if (!vm || !vm.R) return;
  const P = Player, intro = clamp(t * 4, 0, 1);
  for (const [a, s] of [[vm.R, 1], [vm.L, -1]]) {
    const drop = front ? 0.015 : 0, sh = front && (act === 2 || act === 4) ? rand(-0.004, 0.004) : 0;
    armSet(a, P.sway.x + s * drop * 0.35 + sh, Math.sin(t * 2.2 + s) * 0.01 - P.sway.y - (1 - intro) * 0.4 - drop + sh, drop * 0.25);
  }
}

/* ---------------- stand mode ----------------
   R summons / dismisses the Stand. While it is out the moveset is Stand-only:
   M1 punch · Q barrage · F the Stand's own special. */
const StandCtl = {
  id: null, skin: null, model: null, vm: null, summoned: false, t: 0, cd: { punch: 0, barrage: 0, special: 0 },
  act: 0, actT: 0, side: 1, ticks: 0, extra: null, extraT: 0,
  setup() {
    this.desummon(true);
    const s = Save.data;
    this.id = s.eq.stand && s.owned.stands.includes(s.eq.stand) && STANDS[s.eq.stand] ? s.eq.stand : null;
    this.skin = this.id ? (s.eq.skins[this.id] || null) : null;
    this.cd = { punch: 0, barrage: 0, special: 0 }; this.extra = null; this.act = 0;
  },
  def() { return this.id ? STANDS[this.id] : null; },
  /* Stands are invisible to normal people, but most of them make a scene; only some are allowed while unmasked */
  allowed() { const d = this.def(); return !!d && (!Player.weaponsLocked() || !!d.stealthOk); },
  toggle() { if (this.summoned) this.desummon(); else this.summon(); },
  summon() {
    const def = this.def();
    if (!def) { UI.toast("You don't have a Stand yet. Awaken one with a Mysterious Arrow.", '', 2600); Sfx.deny(); return; }
    if (Player.downed || Player.out) return;
    if (!this.allowed()) { UI.toast('Your Stand would blow your cover. Put your mask on first (Shift).', '', 2600); Sfx.deny(); return; }
    Player.holster(true);
    this.summoned = true; this.t = 0; this.act = 0; this.actT = 0;
    this.clearModel();
    this.model = makeStand(this.id, this.skin); this.model.root.scale.setScalar(0.01); R.scene.add(this.model.root);
    this.place(1);
    // a humanoid Stand fights for you, so on your screen you keep your own two hands
    this.vm = def.front ? SF.ownArms(SF.skinHex(), PLAYER_OUTFIT.shirt, { grip: false }) : buildStandArmsVM(this.id, this.skin);
    R.vmCam.add(this.vm.root); R.vmOn = true;
    Sfx.standSummon();
    const cry = def.cry && def.cry.length <= 18 ? def.cry : def.name.toUpperCase() + '!';
    FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(this.fwd(), 1.6), cry, '#ffd36b', 0.42, 1.2);
    HUD.hotbar();
    if (Game.mode && Game.mode.onStand) Game.mode.onStand(true);
  },
  desummon(silent) {
    if (!this.summoned) return;
    this.summoned = false; this.act = 0;
    if (this.vm) { R.vmCam.remove(this.vm.root); this.vm = null; }
    if (this.model) { const m = this.model; this.model = null; const s0 = m.root.scale.x; FX.add(m.root, 0.22, e => m.root.scale.setScalar(Math.max(0.01, s0 * (1 - e.t / 0.22)))); }
    R.vmOn = Player.slot > 0;
    if (!silent) Sfx.whoosh();
    HUD.hotbar();
    if (Game.mode && Game.mode.onStand) Game.mode.onStand(false);
  },
  clearModel() { if (this.model) { R.scene.remove(this.model.root); this.model = null; } },
  fwd() { const f = Player.forward(); f.y = 0; return f.lengthSq() < 1e-6 ? V3(0, 0, -1) : f.normalize(); },
  place(k) {
    const m = this.model; if (!m) return;
    const f = this.fwd(), r = V3(-f.z, 0, f.x), front = standFrontAct(this.id, this.act), d = this.def();
    let target, yaw = Math.atan2(f.x, f.z);
    if (front) { const S = standFrontSpot(Player.pos, f); target = S.p; yaw = S.yaw; k = Math.max(k, 1 - Math.exp(-22 * (1 / 60))); }
    else {
      // a small floating Stand (def.lift) waits at shoulder height and darts up beside you when it strikes
      const lift = (d && d.lift) || 0, dart = lift && this.act === 1;
      target = Player.pos.clone().addScaledVector(r, dart ? 0.42 : lift ? 0.55 : 0.62).addScaledVector(f, dart ? 0.8 : -0.45);
      target.y = Player.pos.y + 0.22 + lift + Math.sin(this.t * 2.2) * 0.05;
      if (dart) k = Math.max(k, 1 - Math.exp(-26 * (1 / 60)));
    }
    if (k >= 1) m.root.position.copy(target); else m.root.position.lerp(target, k);
    m.root.rotation.y = yaw;
    m.root.scale.setScalar(Math.min(1, 0.01 + this.t * 6));
  },
  hitCone(range, dot, dmg, o = {}) {
    const eye = R.camera.position, f = this.fwd(), hits = [];
    for (const e of Enemies.list) {
      if (e.dead || Math.abs(e.pos.y - Player.pos.y) > 1.8) continue;
      const d = e.pos.clone().sub(Player.pos); d.y = 0; const L = d.length();
      if (L > range || (L > 1.1 && d.normalize().dot(f) < dot)) continue;
      if (!losClear(eye, e.chestPos())) continue;
      Combat.damageEnemy(e, dmg * Player.dmgMul, Object.assign({ dir: f.clone() }, o)); hits.push(e);
    }
    const r = Combat.raycast(eye, Player.forward(), range);
    for (const g of r.glass) Game.breakGlass(g.i, true);
    return hits;
  },
  punch() {
    this.cd.punch = 0.5; this.act = 1; this.actT = 0.26; this.side = -this.side;
    Sfx.noise({ type: 'bandpass', freq: 700, sweep: 200, q: 1, gain: 0.3, dur: 0.12 });
    const hits = this.hitCone(3.2, 0.55, 24, { stun: 0.2, force: 4 });
    for (const e of hits) { Sfx.punch(e.pos); FX.particles(e.chestPos(), 4, FX.geo.spark, FX.mat('#ffd36b', true), 3, 0.2, 4); }
    if (hits.length) Player.kick -= 0.015;
    this.noise();
  },
  barrage() {
    this.cd.barrage = 7; this.act = 2; this.actT = 1.6; this.ticks = 0;
    FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(this.fwd(), 1.7), (this.def().cry || 'ORA ORA ORA').slice(0, 18), '#ffd36b', 0.4, 1.0);
    this.noise();
  },
  special() {
    const def = this.def(), k = def.kind || 'smash';
    this.cd.special = def.cd || 12; this.act = 3; this.actT = 0.45;
    Sfx.standSummon();
    const f = this.fwd();
    const alive = () => Enemies.list.filter(e => !e.dead && Math.abs(e.pos.y - Player.pos.y) < 2);
    const cone = (range, dot) => alive().filter(e => { const d = e.pos.clone().sub(Player.pos); d.y = 0; const L = d.length(); return L <= range && (L < 1.2 || d.normalize().dot(f) > dot); });
    const aim = () => { const r = Combat.raycast(R.camera.position, Player.forward(), 60); return { p: r.point, e: r.enemy }; };
    FX.text(Player.pos.clone().add(V3(0, 2.1, 0)).addScaledVector(f, 1.7), (def.ability || 'Special').toUpperCase() + '!', '#ffd36b', 0.4, 1.2);
    if (k === 'smash') { for (const e of cone(3.8, 0.45)) { Combat.damageEnemy(e, 70 * Player.dmgMul, { stun: 1, dir: f.clone(), force: 8 }); Sfx.punch(e.pos); } FX.ring(Player.pos.clone().addScaledVector(f, 1.5), '#ffd36b', 3, 0.5); }
    else if (k === 'heal') { Player.heal(35); FX.ring(Player.pos, '#7ee08a', 3); }
    else if (k === 'erase') { for (const e of cone(14, 0.75)) { const push = Player.pos.clone().addScaledVector(f, 1.8).sub(e.pos); push.y = 0; Combat.damageEnemy(e, 45, { push, stun: 0.6 }); } FX.ring(Player.pos, '#3459a8', 6); }
    else if (k === 'freeze') { for (const e of cone(12, 0.55)) { Combat.damageEnemy(e, 10, { stun: 4 }); FX.text(e.headPos().add(V3(0, 0.4, 0)), 'ドスン', '#9be08f', 0.35); } }
    else if (k === 'book') { const a = aim(); if (a.e) { Combat.damageEnemy(a.e, 15, { stun: 6, book: 6 }); FX.text(a.e.headPos().add(V3(0, 0.4, 0)), 'BOOK', '#f4efe2', 0.35); } }
    else if (k === 'bomb') { this.boom(aim().p); }
    else if (k === 'rain') { const a = aim(); this.extra = a.p.clone(); this.extra.y = floorUnder(a.p); this.extraT = 2.6; FX.ring(this.extra, '#62d0ff', 4.2, 2.6); }
    else if (k === 'shift') { for (const e of cone(10, 0.55)) { const d = e.pos.clone().sub(Player.pos); d.y = 0; d.normalize().multiplyScalar(6); Combat.damageEnemy(e, 15, { push: d, stun: 1.2, jam: 3 }); } }
    else if (k === 'buff') { Player.dmgMul = 1.6; Player.speedMul = 1.25; Player.buffT = 8; FX.ring(Player.pos, '#3faa5a', 3); UI.toast(`${def.ability}: +60% damage, +25% speed for 8s`, 'gold', 2500); }
    else if (k === 'wait') { for (const e of alive()) if (e.pos.distanceTo(Player.pos) < 16) Combat.damageEnemy(e, 5, { stun: 3 }); FX.ring(Player.pos, '#ff9fc0', 16, 0.9); }
    if (Game.mode && Game.mode.onStandFx) Game.mode.onStandFx(k, Player.pos.clone());
    this.noise();
  },
  noise() { if (!this.def().stealthOk && Game.mode && Game.mode.onNoise) Game.mode.onNoise(Player.pos, 'stand'); },
  boom(p) {
    FX.explosion(p, 4); Sfx.boom(p);
    for (const e of Enemies.list) { if (e.dead) continue; const d = e.pos.distanceTo(p); if (d < 4.5) { const dir = e.pos.clone().sub(p); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); Combat.damageEnemy(e, 140 * (1 - d / 5.5), { stun: 0.5, dir: dir.normalize(), force: 7 }); } }
    if (Game.mode && Game.mode.onNoise) Game.mode.onNoise(p, 'boom');
  },
  update(dt) {
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= dt;
    this.updateRain(dt);
    if (!this.summoned) return;
    if (Player.downed || Player.out || !this.def()) { this.desummon(true); return; }
    if (!this.allowed()) { this.desummon(); return; }
    this.t += dt;
    if (Player.enabled && Player.canShoot && !UI.menuOpen) {
      if (this.act !== 2 && Input.mouse.l && this.cd.punch <= 0) this.punch();
      if (this.act !== 2 && Input.pressed('KeyQ')) { if (this.cd.barrage <= 0) this.barrage(); else Sfx.deny(); }
      if (this.act !== 2 && Input.pressed('KeyF')) { if (this.cd.special <= 0) this.special(); else Sfx.deny(); }
    }
    if (this.act) {
      this.actT -= dt;
      if (this.act === 2) {
        this.ticks += dt;
        if (this.ticks > 0.09) {
          this.ticks = 0;
          const hits = this.hitCone(3.4, 0.4, 7, { stun: 0.3 });
          if (hits.length) { Sfx.punch(hits[0].pos); for (const e of hits) FX.particles(e.chestPos(), 2, FX.geo.spark, FX.mat('#ffd36b', true), 3, 0.18, 4); }
          else if (Math.random() < 0.4) Sfx.noise({ type: 'bandpass', freq: 600, q: 1, gain: 0.12, dur: 0.06 });
          if (Math.random() < 0.3) FX.text(Player.pos.clone().addScaledVector(this.fwd(), 1.8).add(V3(rand(-0.8, 0.8), 1.4 + rand(0, 0.6), 0)), pick(['ORA', 'DORA', 'ORAAA']), '#ffd36b', 0.3, 0.6);
        }
      }
      if (this.actT <= 0) this.act = 0;
    }
    this.place(1 - Math.exp(-10 * dt));
    if (this.model) StandCtl.poseModel(this.model, this.act, this.t);
    this.animVM(dt);
  },
  updateRain(dt) {
    if (!this.extra) return;
    this.extraT -= dt; this.ticks2 = (this.ticks2 || 0) + dt;
    if (this.ticks2 > 0.08) {
      this.ticks2 = 0;
      for (let i = 0; i < 3; i++) {
        const p = this.extra.clone().add(V3(rand(-4, 4), 0, rand(-4, 4))), fy = p.y;
        const drop = new THREE.Mesh(FX.geo.drop, FX.mat('#8fd8ff')); drop.scale.set(1.6, 4, 1.6); drop.position.copy(p).add(V3(0, 3.2, 0));
        FX.add(drop, 0.2, (e, dt) => { e.obj.position.y -= 18 * dt; if (e.obj.position.y < fy + 0.1 && !e.done) { e.done = true; FX.ring(e.obj.position.clone(), '#8fd8ff', 0.6, 0.3); } });
      }
      for (const e of Enemies.list) if (!e.dead && e.pos.distanceTo(this.extra) < 4.4) Combat.damageEnemy(e, 6, { stun: 0.35 });
    }
    if (this.extraT <= 0) this.extra = null;
  },
  animVM(dt) {
    const vm = this.vm; if (!vm) return;
    const P = Player, t = this.t;
    if (this.def() && this.def().front) { standOwnHands(vm, standFrontAct(this.id, this.act), this.act, t); return; }
    for (const [arm, s] of [[vm.R, 1], [vm.L, -1]]) {
      let k = 0;
      if (this.act === 1 && this.side === s) k = Math.sin(clamp(1 - this.actT / 0.26, 0, 1) * Math.PI);
      else if (this.act === 2) k = Math.max(0, Math.sin(t * 30 + (s > 0 ? 0 : Math.PI)));
      else if (this.act === 3) k = Math.sin(clamp(1 - this.actT / 0.45, 0, 1) * Math.PI) * 1.2;
      const bob = Math.sin(t * 2.2 + s) * 0.01, jit = this.act === 2 ? rand(-0.03, 0.03) : 0;
      const intro = clamp(t * 4, 0, 1);
      arm.arm.position.set(arm.base.x + P.sway.x - s * k * 0.12 + jit, arm.base.y + bob - P.sway.y - (1 - intro) * 0.4 + k * 0.06, arm.base.z - k * 0.42);
      arm.arm.rotation.set(-k * 0.15, s * k * 0.3, 0);
    }
  },
  /* poses a Stand model (also used for other players' Stands) */
  poseModel(m, act, t) {
    if (!m.hum) return;
    const hum = m.hum; hum.resetPose();
    if (act === 2) { const ph = t * 34; hum.set({ shL: [-1.55 + Math.sin(ph) * 0.3, 0, -0.25], elL: [-0.3 - Math.max(0, Math.cos(ph)) * 1.2], shR: [-1.55 - Math.sin(ph) * 0.3, 0, 0.25], elR: [-0.3 - Math.max(0, -Math.cos(ph)) * 1.2], spine: [0.15, Math.sin(ph * 0.5) * 0.2, 0] }); }
    else if (act === 1 || act === 3) hum.set({ shR: [-1.5, 0, 0.1], elR: [-0.1], shL: [-0.4, 0, -0.3], elL: [-0.9], spine: [0.1, -0.25, 0] });
    else { hum.set({ shL: [-0.82, 0, 0.2], elL: [-1.6, -1.35, 0], shR: [-0.66, 0, -0.24], elR: [-1.75, 1.3, 0], hipL: [-0.2, 0, 0.05], hipR: [-0.05, 0, -0.05], kneeL: [0.4, 0, 0], kneeR: [0.15, 0, 0] }); hum.breathe(t); }
  }
};

/* ---------------- task & stat tracking ---------------- */
const TASKS = [
  { id: 'glazier', name: "Woah, the Glaziers aren't gonna be happy", goal: 10, desc: 'Break 10 windows with {stand} equipped.', skin: 'glass' },
  { id: 'hr', name: 'Howler HR Is Calling', goal: 30, desc: 'Take down 30 Howler agents with {stand} equipped.', skin: 'corporate' },
  { id: 'bagman', name: 'Bag It, Tag It', goal: 6, desc: 'Secure 6 loot bags with {stand} equipped.', skin: 'magma' },
  { id: 'payday', name: 'Lava Rock Fortune', goal: 25000, desc: 'Earn $25,000 from heists with {stand} equipped.', skin: 'goldrush', money: true }
];
const Progress = {
  add(taskId, n = 1) {
    const s = Save.data, st = s.eq.stand;
    if (!st || !s.owned.stands.includes(st)) return;
    const task = TASKS.find(t => t.id === taskId); if (!task) return;
    const owned = s.owned.skins[st] || [];
    if (owned.includes(task.skin)) return;
    const key = taskId + ':' + st;
    const before = s.tasks[key] || 0;
    const now = Math.min(task.goal, before + n);
    s.tasks[key] = now;
    if (now >= task.goal) {
      (s.owned.skins[st] = owned).push(task.skin);
      UI.banner('SKIN UNLOCKED', `${STAND_SKINS[task.skin].name.toUpperCase()} ${STANDS[st].name.toUpperCase()}`);
      Sfx.cash();
    } else if (!task.money && (now === task.goal - 1 || Math.floor(now / Math.max(1, task.goal / 5)) !== Math.floor(before / Math.max(1, task.goal / 5)))) {
      UI.toast(`${task.name}: ${now}/${task.goal}`, '', 2200);
    }
    Save.write();
  }
};
