'use strict';
/* =========================================================
   open.js — open-world Oahu. Click the camera feed in the
   garage and walk out of IKO IKO onto Kalihi's streets:
   no bystander rules, five wanted stars, HPD, witnesses,
   cars to steal, a few shops and a safehouse.
   ========================================================= */

/* ---------------- physics: only test the colliders near a mover ---------------- */
(function patchPhysForOahu() {
  const baseBoxes = Phys.boxes, baseMove = Phys.move, baseLos = losClear;
  Phys.boxes = function () { const W = World.cur; if (W && W._q) return W._q; return baseBoxes.call(this); };
  Phys.move = function (e, dt) {
    const W = World.cur;
    if (!W || !W.grid) return baseMove.call(this, e, dt);
    W._q = W.grid.near(e.pos.x, e.pos.z, 2 + Math.hypot(e.vel.x, e.vel.z) * dt);
    try { baseMove.call(this, e, dt); } finally { W._q = null; }
  };
  losClear = function (a, b) {
    const W = World.cur;
    if (!W || !W.grid) return baseLos(a, b);
    const d = b.clone().sub(a), L = d.length(); if (L < 1e-4) return true; d.multiplyScalar(1 / L);
    for (const bx of W.grid.near((a.x + b.x) / 2, (a.z + b.z) / 2, L / 2 + 1)) { if (bx.noBullet) continue; if (rayBox(a, d, bx, L) < L) return false; }
    return true;
  };
  const baseDmg = Combat.damageEnemy, baseShot = Combat.playerShot, baseHurt = Combat.hurtTarget;
  Combat.damageEnemy = function (e, d, o = {}) {
    const was = e.dead;
    baseDmg.call(this, e, d, o);
    if (Game.mode === OpenWorld && o.byMe !== false) OpenWorld.onHurt(e, o, was);
  };
  Combat.playerShot = function (o, d, dmg, muzzle) {
    if (Game.mode !== OpenWorld) return baseShot.call(this, o, d, dmg, muzzle);
    return OpenWorld.playerShot(o, d, dmg, muzzle, baseShot);
  };
  Combat.hurtTarget = function (T, d, from) {
    if (T && T.local && Game.mode === OpenWorld && OpenWorld.car && !OpenWorld.car.wreck) { OpenWorld.car.hit(d * 2.5, null, {}); d *= 0.35; }
    return baseHurt.call(this, T, d, from);
  };
})();

/* ---------------- HPD, DEA and SWAT ---------------- */
function makeOfficer(kind, seed) {
  const rr = mulberry32(((seed * 1e9) | 0) ^ 0x51ce);
  const fem = kind === 'cop' && rr() < 0.3;
  const skin = pick(['#f1c9a5', '#d6a77a', '#a8764f', '#7a4e2f', '#e8b48a', '#4a2a18'], rr);
  const outfit = kind === 'cop'
    ? [{ type: 'top', color: '#22324f', sleeves: 'short', collar: 'crew', trim: '#16213a' }, { type: 'pants', color: '#1b2538', belt: '#0d0d0d' }, { type: 'shoes', style: 'dress', color: '#0b0b0b', sole: '#111' }]
    : kind === 'dea'
      ? [{ type: 'top', color: '#1c2230', sleeves: 'long', collar: 'crew', trim: '#12161f' }, { type: 'pants', color: '#4a4e55', belt: '#111' }, { type: 'shoes', style: 'boot', color: '#2a2018', sole: '#111' }]
      : [{ type: 'top', color: '#1b1d21', sleeves: 'long', collar: 'crew' }, { type: 'pants', color: '#1d2026', baggy: 0.012, belt: '#111' }, { type: 'shoes', style: 'boot', color: '#111', sole: '#0b0b0b' }];
  const hc = pick(['#121010', '#2b1b12', '#4a3020', '#6b3e1f'], rr);
  const hum = new Humanoid({
    skin, outfit, body: fem ? 'f' : 'm', bulk: kind === 'swat' ? 1.28 : fem ? 0.98 : 1.06, arm: kind === 'swat' ? 1.15 : 1.05, height: 0.97 + rr() * 0.08,
    hair: fem ? 'Bun' : pick(['Buzz', 'Slick', 'Buzz', 'Bald'], rr), hairColor: hc,
    face: fem ? { eyes: pick(['Lashes', 'Sharp'], rr), eyeColor: '#3a2618', mouth: 'Neutral', hairColor: hc, facial: 'None' }
      : { eyes: pick(['Sharp', 'Classic', 'Fierce'], rr), eyeColor: '#3a2618', mouth: pick(['Neutral', 'Frown'], rr), hairColor: hc, facial: pick(['None', 'Stubble', 'Mustache'], rr) }
  });
  const r = hum.headR, T = hum.torsoLen;
  const cap = (color) => {
    mesh(hairCap(r * 1.09, () => Math.PI * 0.4), MAT.std(color, 0.7), hum.accGroup);
    const bill = mesh(new THREE.BoxGeometry(r * 1.05, r * 0.05, r * 0.6), MAT.std('#0d0d0d', 0.4), hum.accGroup, 0, r * 0.35, r * 1.0); bill.rotation.x = 0.15;
  };
  if (kind === 'cop') {
    cap('#1b2538');
    const bdg = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.005, 6), MAT.std('#d4a63a', 0.3, 1), hum.j.spine, -0.09, hum.spineY(0.72), shellZ(hum, 0.72, -0.09) + 0.006); bdg.rotation.x = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.04, 0.07, 0.025), MAT.std('#111', 0.5), hum.j.spine, 0.1, hum.spineY(0.8), shellZ(hum, 0.8, 0.1) + 0.012);
  } else if (kind === 'dea') {
    cap('#1c2230');
    const lt = Tex._c.ow_dea || (Tex._c.ow_dea = Tex.label('DEA', { size: 72, color: '#f2c94c', font: "'Dela Gothic One', sans-serif", pad: 6 }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26 / lt.aspect), new THREE.MeshBasicMaterial({ map: lt, transparent: true }));
    back.position.set(0, hum.spineY(0.62), -shellZ(hum, 0.62) - 0.014); back.rotation.y = Math.PI; hum.j.spine.add(back);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1 / lt.aspect), back.material); front.position.set(0.08, hum.spineY(0.74), shellZ(hum, 0.74, 0.08) + 0.01); hum.j.spine.add(front);
  } else {
    mesh(roundedBox(0.5 * hum.dim.B, T * 0.8, 0.34 * hum.dim.B, 0.06), MAT.std('#23262b', 0.85), hum.j.spine, 0, T * 0.5, 0);
    mesh(hairCap(r * 1.18, () => Math.PI * 0.42), MAT.std('#15171a', 0.6, 0.1), hum.accGroup);
    mesh(new THREE.SphereGeometry(r * 1.12, 20, 10, Math.PI / 2 - 0.9, 1.8, Math.PI * 0.38, Math.PI * 0.22), MAT.std('#0d0f12', 0.1, 0.5, { transparent: true, opacity: 0.85, side: THREE.DoubleSide }), hum.accGroup);
    const lt = Tex._c.ow_pol || (Tex._c.ow_pol = Tex.label('POLICE', { size: 48, color: '#f2f0ea', bg: '#1a1c20' }));
    const pm = new THREE.MeshBasicMaterial({ map: lt });
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2 / lt.aspect), pm); p.position.set(0, T * 0.68, s * (0.34 * hum.dim.B * 0.5 + 0.005)); if (s < 0) p.rotation.y = Math.PI; hum.j.spine.add(p); }
  }
  hum.root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = false; } });
  hum.trimShadows();
  return hum;
}
Object.assign(ETYPES, {
  ped: { hp: 65, speed: 1.3, model: 'grunt', make: s => makeCivilian(s, 'guest') },
  clerk: { hp: 65, speed: 1.3, model: 'grunt', make: s => makeCivilian(s, 'staff') },
  cop: { hp: 120, speed: 3.6, model: 'grunt', gun: 'pistol', range: 26, dmg: [3, 5], rof: [0.75, 1.3], make: s => makeOfficer('cop', s) },
  dea: { hp: 150, speed: 3.8, model: 'grunt', gun: 'smg', range: 24, dmg: [1.8, 3.2], rof: [0.22, 0.45], make: s => makeOfficer('dea', s) },
  swatp: { hp: 340, speed: 3.2, model: 'heavy', gun: 'smg', range: 26, dmg: [2.4, 3.6], rof: [0.2, 0.4], make: s => makeOfficer('swat', s) }
});

/* ---------------- shared walking for street people ---------------- */
function owCommon(e, dt) {
  if (e.flash > 0 || e._fl) { e.flash = Math.max(0, e.flash - dt * 6); const fl = e.flash; for (const m of e.mats) m.emissive.setRGB(fl * 0.9, fl * 0.1, fl * 0.05); e._fl = fl > 0; }
  if (e._barT > 0) { e._barT -= dt; if (e._barT <= 0 && !e.alwaysBar) e.bar.g.visible = false; }
  e.bar.fg.scale.x = 0.78 * clamp(e.hp / e.maxHp, 0, 1);
  if (e.flinchT > 0) e.flinchT -= dt;
  if (e.staggerT > 0) e.staggerT -= dt;
}
function owSteer(e, mx, mz, speed, dt, face) {
  if (speed > 0 && (mx || mz)) {
    const ml = Math.hypot(mx, mz) || 1, dx = mx / ml, dz = mz / ml;
    const moved = e._lp ? Math.hypot(e.pos.x - e._lp.x, e.pos.z - e._lp.z) / Math.max(dt, 1e-4) : speed;
    if (moved < speed * 0.3) e.stuckT = (e.stuckT || 0) + dt; else e.stuckT = Math.max(0, (e.stuckT || 0) - dt * 2);
    if (e.stuckT > 0.45 && !(e.avoidT > 0)) { e.avoidT = rand(0.8, 1.4); e.avoidSide = e.pickSide(dx, dz); }
    if (e.avoidT > 0) { e.avoidT -= dt; const s = e.avoidSide; mx = dx * 0.2 - dz * s; mz = dz * 0.2 + dx * s; if (e.avoidT <= 0) e.stuckT = 0; }
    else { mx = dx; mz = dz; }
    for (const o of Enemies.list) { if (o === e || o.dead) continue; const ax = e.pos.x - o.pos.x, az = e.pos.z - o.pos.z, d2 = ax * ax + az * az; if (d2 < 0.5 && d2 > 1e-6) { const d = Math.sqrt(d2); mx += ax / d * 0.5; mz += az / d * 0.5; } }
  } else e.stuckT = 0;
  e._lp = e._lp || V3(); e._lp.copy(e.pos);
  e.vel.x = damp(e.vel.x, mx * speed, 8, dt); e.vel.z = damp(e.vel.z, mz * speed, 8, dt); e.vel.y -= 17 * dt;
  Phys.move(e, dt);
  const sp = Math.hypot(e.vel.x, e.vel.z);
  if (face == null && sp > 0.3) face = Math.atan2(e.vel.x, e.vel.z);
  if (face != null) e.yaw = dampAngle(e.yaw, face, 7, dt);
  return sp;
}
/* sidewalk loops around each block; at corners people sometimes cross to the next block */
function ringGoal(e) {
  const W = World.cur;
  if (!e.ring) {
    let best = null, bd = 1e9, bi = 0;
    for (const r of W.rings) for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], d = (p.x - e.pos.x) ** 2 + (p.z - e.pos.z) ** 2; if (d < bd) { bd = d; best = r; bi = i; } }
    e.ring = best; e.ri = bi; e.dir = Math.random() < 0.5 ? 1 : -1;
  }
  const p = e.ring.pts[e.ri]; e.goal = { x: p.x + rand(-0.5, 0.5), z: p.z + rand(-0.5, 0.5) }; e.goalT = 0;
}
function ringArrive(e) {
  const W = World.cur, here = e.ring.pts[e.ri];
  if (e.crossing) e.crossing = false;
  else if (Math.random() < 0.3) {
    const opts = [];
    for (const r of W.rings) {
      if (r === e.ring || r.kind === 'airport' || r.kind === 'airind') continue;
      for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], dx = Math.abs(p.x - here.x), dz = Math.abs(p.z - here.z); if ((dx < 1.2 && dz > 6 && dz < 16) || (dz < 1.2 && dx > 6 && dx < 16)) opts.push([r, i]); }
    }
    if (opts.length) { const [r, i] = pick(opts); e.ring = r; e.ri = i; e.crossing = true; ringGoal(e); return; }
  }
  e.ri = (e.ri + e.dir + e.ring.pts.length) % e.ring.pts.length; e.goal = null;
}
function ringWalk(e, dt, sp) {
  if (!e.goal) ringGoal(e);
  const g = e.goal, dx = g.x - e.pos.x, dz = g.z - e.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.8 || (e.goalT += dt) > 45) { if (d < 0.8) ringArrive(e); else { e.ring = null; e.goal = null; } return [0, 0, 0]; }
  return [dx / d, dz / d, sp];
}

/* ---------------- people on the street ---------------- */
class Ped extends Enemy {
  constructor(pos, o = {}) {
    super(o.clerk ? 'clerk' : 'ped', pos, { yaw: o.yaw || 0, seed: o.seed });
    this.ow = 'ped'; this.clerk = !!o.clerk; this.ps = this.clerk ? 'clerk' : 'walk';
    this.ring = o.ring || null; this.ri = o.ri || 0; this.dir = o.dir || 1; this.goal = null;
    this.walkSp = rand(1.15, 1.55); this.callK = 0; this.crime = null; this.pendingCall = null; this.stateT = 0; this.fleeFrom = null; this.fleeFor = 10;
    this.money = Math.floor(rand(12, 140)); this.aimK = 0; this.home = pos.clone(); this.homeYaw = o.yaw || 0;
    this.sprite = makeCallSprite(); this.sprite.visible = false; this.sprite.position.y = 2.15; this.root.add(this.sprite); this._spK = -1;
  }
  sees(p, range = 30) {
    const h = this.headPos(), dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
    if (d > range) return false;
    if (d > 3 && (Math.sin(this.yaw) * dx + Math.cos(this.yaw) * dz) / d < 0.15) return false;
    return losClear(h, p);
  }
  set(ps) { this.ps = ps; this.stateT = 0; }
  panic(from, o = {}) {
    if (this.dead || this.ps === 'cower' || this.ps === 'hands') return;
    if (this.ps === 'call' && !o.force) return;
    if (this.clerk) { this.cower(6); return; }
    if (this.ps === 'call') OpenWorld.callStopped(this, 'flee');
    this.set('flee'); this.fleeFor = rand(9, 16); this.fleeFrom = (from || Player.pos).clone(); this.goal = null; this.ring = null;
    if (Math.random() < 0.45) { const k = Sfx.distGain(this.pos); Sfx.tone({ freq: rand(650, 950), to: rand(1150, 1500), type: 'sawtooth', gain: 0.03 * k, dur: 0.38 }); }
  }
  startCall(crime) {
    if (this.dead || this.clerk || this.ps === 'call' || this.ps === 'cower' || this.ps === 'hands') return false;
    this.set('call'); this.callK = 0; this.crime = crime; this.vel.set(0, 0, 0); return true;
  }
  cower(t = 8) { if (this.dead) return; if (this.ps === 'call') OpenWorld.callStopped(this, 'scare'); this.set('cower'); this.cowerFor = t; this.crime = null; this.pendingCall = null; }
  hands() { if (this.dead) return; if (this.ps === 'call') OpenWorld.callStopped(this, 'scare'); this.set('hands'); this.crime = null; this.pendingCall = null; }
  calm() { this.set(this.clerk ? 'clerk' : 'walk'); this.ring = null; this.goal = null; }
  hit(d, o = {}) {
    const wasCall = this.ps === 'call';
    super.hit(d, o);
    if (this.dead) { this.sprite.visible = false; return; }
    if (wasCall) OpenWorld.callStopped(this, 'smash');
    if (this.ps === 'call') this.crime = null;
    this.ps = this.ps === 'call' ? 'walk' : this.ps;
    this.panic(Player.pos, { force: true });
  }
  update(dt, targets) {
    if (this.dead || this.stun > 0) { this.sprite.visible = false; if (this.hum.phone) this.hum.phone.visible = false; return super.update(dt, targets); }
    owCommon(this, dt);
    this.stateT += dt;
    let mx = 0, mz = 0, sp = 0, face = null;
    const P = Player.pos;
    switch (this.ps) {
      case 'walk': [mx, mz, sp] = ringWalk(this, dt, this.walkSp); if (sp === 0 && Math.random() < 0.1) { this.set('idle'); this.idleFor = rand(2, 6); this.lookYaw = rand(-Math.PI, Math.PI); } break;
      case 'idle': face = this.lookYaw; if (this.stateT > this.idleFor) this.set('walk'); break;
      case 'flee': {
        const f = this.fleeFrom || P, dx = this.pos.x - f.x, dz = this.pos.z - f.z, d = Math.hypot(dx, dz) || 1;
        mx = dx / d; mz = dz / d; sp = 4.3;
        if (this.pendingCall && this.stateT > 2.5) { const c = this.pendingCall; this.pendingCall = null; this.startCall(c); break; }
        if (this.stateT > this.fleeFor) this.calm();
        break;
      }
      case 'call':
        this.callK += dt / 5;
        face = Math.atan2(this.pos.x - P.x, this.pos.z - P.z);
        if (this.callK >= 1) { this.callK = 0; const c = this.crime; this.crime = null; this.set('flee'); this.fleeFor = rand(8, 14); this.fleeFrom = P.clone(); if (c) OpenWorld.callIn(this, c); }
        break;
      case 'cower': if (this.stateT > this.cowerFor && OpenWorld.aimTgt !== this) this.calm(); break;
      case 'hands': face = Math.atan2(P.x - this.pos.x, P.z - this.pos.z); if (this.stateT > 7 && OpenWorld.aimTgt !== this) { if (this.clerk) this.calm(); else { this.set('flee'); this.fleeFor = 10; this.fleeFrom = P.clone(); } } break;
      case 'clerk': { face = this.homeYaw; const dx = this.home.x - this.pos.x, dz = this.home.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 0.4) { mx = dx / d; mz = dz / d; sp = 1.2; face = null; } break; }
    }
    const s = owSteer(this, mx, mz, sp, dt, face);
    this.anim(dt, s); this.place(); this.drawCall();
  }
  drawCall() {
    const on = this.ps === 'call' && !this.dead;
    this.sprite.visible = on;
    if (on) { const k = Math.round(this.callK * 40); if (k !== this._spK) { this._spK = k; this.sprite.draw(this.callK, 'CALLING 911'); } }
  }
  anim(dt, speed) {
    const hm = this.hum; hm.resetPose(); this.walkPh += dt * (2.2 + speed * 2.3);
    if (hm.phone) hm.phone.visible = this.ps === 'call';
    if (this.state === 4) { hm.set({ shL: [-0.2, 0, 0.5], shR: [-0.2, 0, -0.5], head: [0.3 + Math.sin(this.walkPh * 9) * 0.05, 0, 0], spine: [0.2, 0, 0] }); return; }
    if (this.ps === 'cower') { hm.set(CIV_DOWN); hm.j.hips.position.y = hm.rest.hips.y * 0.17; hm.j.head.rotation.x += Math.sin(this.walkPh * 3) * 0.02; return; }
    const amt = clamp(speed / 3, 0, 1);
    if (amt > 0.05) hm.walk(this.walkPh, amt); else hm.breathe(this.walkPh * 0.5);
    if (this.ps === 'flee') {
      const s = Math.sin(this.walkPh * 1.3);
      hm.j.shL.rotation.set(-2.2 + s * 0.3, 0, 0.5); hm.j.elL.rotation.set(-0.9, 0, 0); hm.j.shR.rotation.set(-2.2 - s * 0.3, 0, -0.5); hm.j.elR.rotation.set(-0.9, 0, 0); hm.j.spine.rotation.x = 0.2;
    } else if (this.ps === 'call') {
      hm.j.shR.rotation.set(-0.45, 0, -0.55); hm.j.elR.rotation.set(-2.45, 0, 0); hm.j.handR.rotation.set(0, 0, 0.3); hm.j.head.rotation.z = 0.12; hm.j.shL.rotation.set(-0.3, 0, 0.12);
    } else if (this.ps === 'hands') hm.set({ shL: [-2.9, 0, 0.35], elL: [-0.5, 0, 0], shR: [-2.9, 0, -0.35], elR: [-0.5, 0, 0] });
    if (this.flinchT > 0) { const k0 = clamp(this.flinchT / 0.34, 0, 1), k = k0 * k0 * (3 - 2 * k0); hm.j.spine.rotation.x += this.fl.z * 0.38 * k; hm.j.spine.rotation.z -= this.fl.x * 0.28 * k; hm.j.head.rotation.x += this.fl.z * 0.3 * k; }
  }
}

/* ---------------- police on foot ---------------- */
class Cop extends Enemy {
  constructor(type, pos, o = {}) {
    super(type, pos, { yaw: o.yaw || 0, seed: o.seed });
    this.ow = 'cop'; this.ring = null; this.goal = null; this.seeT = rand(0, 0.35); this.sees = false; this.taserCd = rand(0.8, 1.6);
    this.lethal = !!o.lethal; this.searchGoal = null; this.searchT = 0; this.patrolSp = rand(1.1, 1.35); this.alert = !!o.alert;
    if (this.gun) this.gun.group.visible = this.alert;
  }
  update(dt, targets) {
    if (this.dead || this.stun > 0) return super.update(dt, targets);
    const Wn = Wanted;
    this.seeT -= dt;
    if (this.seeT <= 0) { this.seeT = 0.3; this.sees = OpenWorld.copCanSee(this); if (Wn.stars && this.sees) Wn.spot(); }
    const hunting = Wn.stars > 0;
    if (this.alert !== hunting) { this.alert = hunting; if (this.gun) this.gun.group.visible = hunting; }
    if (!hunting) {
      owCommon(this, dt); this.lethal = false;
      const [mx, mz, sp] = ringWalk(this, dt, this.patrolSp);
      const s = owSteer(this, mx, mz, sp, dt); this.state = 0; this.anim(dt, s); this.place(); return;
    }
    if (Wn.stars >= 2) this.lethal = true;
    if (Wn.searching && !this.sees) {
      owCommon(this, dt);
      const lk = Wn.lastKnown;
      if (!this.searchGoal || (this.searchT -= dt) <= 0 || Math.hypot(this.searchGoal.x - this.pos.x, this.searchGoal.z - this.pos.z) < 1.5) { this.searchT = rand(4, 8); this.searchGoal = { x: lk.x + rand(-14, 14), z: lk.z + rand(-14, 14) }; }
      const dx = this.searchGoal.x - this.pos.x, dz = this.searchGoal.z - this.pos.z, d = Math.hypot(dx, dz) || 1;
      const s = owSteer(this, dx / d, dz / d, d > 2 ? 3.0 : 0, dt); this.state = 1; this.anim(dt, s); this.place(); return;
    }
    if (!this.lethal) { owCommon(this, dt); this.nonLethal(dt); return; }
    super.update(dt, targets);
  }
  /* one star: run you down, tase you, cuff you */
  nonLethal(dt) {
    const P = Player.pos, dx = P.x - this.pos.x, dz = P.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
    const run = d > 1.5 && !OpenWorld.car;
    this.taserCd -= dt;
    if (this.sees && d < 11 && d > 2.2 && this.taserCd <= 0 && !OpenWorld.car) { this.taserCd = rand(2.8, 3.8); this.tase(); }
    if (d < 2.3 && !OpenWorld.car) OpenWorld.arrestTick(dt);
    const s = owSteer(this, run ? dx / d : 0, run ? dz / d : 0, run ? (d > 6 ? 4.2 : 2.6) : 0, dt, Math.atan2(dx, dz));
    this.state = d < 11 ? 3 : 1; this.anim(dt, s); this.place();
  }
  tase() {
    const from = this.gun ? this.gun.muzzle.getWorldPosition(V3()) : this.headPos(), to = V3(Player.pos.x, Player.pos.y + 1.1, Player.pos.z);
    const hit = Math.random() < 0.65;
    FX.tracer(from, hit ? to : to.clone().add(V3(rand(-1, 1), rand(-0.5, 0.5), rand(-1, 1))), '#9fe8ff');
    Sfx.noise({ type: 'bandpass', freq: 3800, q: 4, gain: 0.3 * Sfx.distGain(this.pos), dur: 0.35 });
    if (hit) OpenWorld.tased(this);
  }
}

/* ---------------- crimes and how much heat they bring ----------------
   cop: only matters if the police see it · stand: Stand work looks like an accident unless you're close or armed
   loud: heard (not just seen) within this many metres · minor: barely counts once you're already wanted */
const CRIMES = {
  speeding: { heat: 5, name: 'Speeding', cop: true, minor: true, cool: 6 },
  redlight: { heat: 4, name: 'Ran a red light', cop: true, minor: true, cool: 3 },
  smash: { heat: 3, name: 'Vandalism', minor: true, cool: 2 },
  ram: { heat: 18, name: 'Rammed an HPD unit', cool: 2 },
  hitrun: { heat: 12, name: 'Hit-and-run', cool: 1 },
  roadkill: { heat: 30, name: 'Vehicular homicide', cool: 0.3 },
  lockpick: { heat: 6, name: 'Car break-in', minor: true, cool: 2 },
  carjack: { heat: 14, name: 'Carjacking', cool: 1 },
  gunjack: { heat: 22, name: 'Carjacking at gunpoint', cool: 1 },
  cruiser: { heat: 36, name: 'Stole a police cruiser', cool: 2 },
  brandish: { heat: 3, name: 'Brandishing a weapon', minor: true, cool: 6 },
  aim: { heat: 8, name: 'Pointing a gun at people', minor: true, cool: 3 },
  shot: { heat: 12, name: 'Shots fired', loud: 40, minor: true, cool: 1.5 },
  stand: { heat: 9, name: 'Stand attack', stand: true, minor: true, cool: 1.5 },
  standkill: { heat: 30, name: 'Stand killing', stand: true, cool: 0.3 },
  assault: { heat: 8, name: 'Assault', minor: true, cool: 1.5 },
  copassault: { heat: 22, name: 'Assaulting an officer', cool: 1.5 },
  murder: { heat: 36, name: 'Murder', cool: 0.3 },
  copkill: { heat: 55, name: 'Killed an officer', cool: 0.3 },
  execute: { heat: 45, name: 'Executed a hostage', cool: 0.3 },
  boom: { heat: 18, name: 'Explosion', loud: 60, cool: 1 },
  pickpocket: { heat: 5, name: 'Failed pickpocket', cool: 2 },
  mug: { heat: 12, name: 'Mugging', cool: 2 },
  robbery: { heat: 38, name: 'Armed robbery', cool: 5 },
  disguise: { heat: 6, name: 'Failed disguise', cool: 2 },
  forgery: { heat: 10, name: 'Plate forgery', cool: 2 }
};
const ROAD_FULL = { 'King St': 'South King Street', 'School St': 'North School Street', 'Kam IV Rd': 'Kamehameha IV Road', 'Dillingham Blvd': 'Dillingham Boulevard', 'Nimitz Hwy': 'Nimitz Highway', 'Middle St': 'Middle Street', 'Kalihi St': 'Kalihi Street', 'Mokauea St': 'Mokauea Street', 'Gulick Ave': 'Gulick Avenue', 'Puuhale Rd': 'Puuhale Road', 'Waiakamilo Rd': 'Waiakamilo Road', 'Aolele St': 'Aolele Street' };

/* ---------------- the wanted level ---------------- */
const Wanted = {
  TH: [10, 35, 80, 150, 250],
  reset() { this.heat = 0; this.stars = 0; this.searching = false; this.searchT = 0; this.searchMax = 0; this.lastKnown = V3(); this.seenT = 99; },
  starsFor(h) { let s = 0; for (const t of this.TH) if (h >= t) s++; return s; },
  add(heat, why, o = {}) {
    if (heat <= 0) return;
    this.heat += heat;
    if (o.seen) { this.lastKnown.copy(Player.pos); this.seenT = 0; this.searching = false; }
    else { this.lastKnown.copy(o.pos || Player.pos); if (!this.stars || this.searching) this.beginSearch(); }
    const s = Math.min(5, Math.max(this.stars, this.starsFor(this.heat)));
    if (s > this.stars) this.setStars(s, why); else if (why && this.stars) OWHud.note(why);
  },
  setStars(s, why) {
    const prev = this.stars; s = clamp(s, 0, 5); if (s === prev) return;
    this.stars = s;
    if (s > prev) { this.heat = Math.max(this.heat, this.TH[s - 1]); if (this.searching) this.searchMax = 10 + 5 * s; OWHud.starsUp(s, why); }
    if (!s) { this.heat = 0; this.searching = false; }
    OpenWorld.onStars(prev, s);
  },
  beginSearch() { this.searching = true; this.searchT = 0; this.searchMax = 10 + 5 * Math.max(1, this.stars); },
  spot() { this.seenT = 0; this.lastKnown.copy(Player.pos); if (this.searching) { this.searching = false; OWHud.note('Spotted!'); } },
  drop(n, why) {
    if (!this.stars) return;
    const s = Math.max(0, this.stars - n);
    if (!s) return this.clear(why);
    const prev = this.stars; this.stars = s; this.heat = this.TH[s - 1]; this.beginSearch();
    UI.toast(why, 'gold', 3200); OpenWorld.onStars(prev, s);
  },
  clear(why) { const prev = this.stars; this.stars = 0; this.heat = 0; this.searching = false; if (prev) { if (why) UI.toast(why, 'gold', 3400); Sfx.cash(); OpenWorld.onStars(prev, 0); } },
  update(dt) {
    if (!this.stars) { this.heat = Math.max(0, this.heat - dt * 0.5); return; }
    this.seenT += dt;
    if (!this.searching && this.seenT > 2.5) this.beginSearch();
    if (this.searching) { this.searchT += dt; if (this.searchT >= this.searchMax) this.clear('You lost the cops.'); }
  }
};

/* ---------------- HUD: stars, cash, minimap, area names, speed ---------------- */
const OWHud = {
  el: null, mapImg: null, fr: 0, areaKey: '', areaT: 0,
  css: `
#owHud{position:fixed;inset:0;pointer-events:none;z-index:11}
#owHud .stars{position:absolute;right:max(18px,env(safe-area-inset-right,0px));top:14px;display:flex;gap:3px;line-height:1}
#owHud .stars i{font-style:normal;color:#ffffff12;transition:color .25s,transform .25s;display:block;width:30px;height:30px}
#owHud .stars i svg{display:block;overflow:visible}
#owHud .stars i svg path{stroke:#ffffff66;stroke-width:1.5px}
#owHud .stars i.on{color:#ffd36b;filter:drop-shadow(0 0 6px #ffb34799);transform:scale(1.08)}
#owHud .stars i.on svg path{stroke:#3a2205}
#owHud .stars.flash i.on{animation:owFlash .7s steps(2) infinite}
#owHud .stars.lock i.on{color:#ff6a5a}
@keyframes owFlash{50%{color:#5e5236;filter:none}}
#owHud .money .ic{display:inline-block}
body.owOn #objective{top:222px}
#owHud .money{position:absolute;right:max(18px,env(safe-area-inset-right,0px));top:52px;font-size:22px;font-weight:900;color:#9be08f;text-shadow:0 2px 3px #000,0 0 2px #000;font-variant-numeric:tabular-nums}
#owHud .search{position:absolute;right:max(18px,env(safe-area-inset-right,0px));top:82px;font-size:12px;font-weight:800;letter-spacing:.14em;color:#cfe0ff;text-shadow:0 1px 3px #000}
#owHud .area{position:absolute;right:max(18px,env(safe-area-inset-right,0px));top:104px;text-align:right;opacity:0;transition:opacity .7s}
#owHud .area.show{opacity:1}
#owHud .area b{display:block;font-family:var(--display);font-size:24px;color:#fff;text-shadow:0 2px 6px #000,0 0 2px #000;letter-spacing:.05em;font-weight:400}
#owHud .area span{font-size:13px;color:#ffe9b8;text-shadow:0 1px 3px #000}
#owHud .map{position:absolute;left:max(18px,env(safe-area-inset-left,0px));top:14px;width:190px;height:190px;border-radius:14px;overflow:hidden;border:3px solid #120d0a;box-shadow:0 4px 16px #0009;background:#22302a}
#owHud .map canvas{width:100%;height:100%;display:block}
#owHud .map .street{position:absolute;left:0;right:0;bottom:0;padding:3px 6px 4px;font-size:11px;font-weight:800;color:#fff;background:#000a;text-align:center;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#owHud .speed{position:absolute;right:max(18px,env(safe-area-inset-right,0px));bottom:18px;text-align:right;color:#fff;text-shadow:0 2px 4px #000}
#owHud .speed b{font-size:46px;font-weight:900;font-variant-numeric:tabular-nums;line-height:1}
#owHud .speed span{font-size:13px;letter-spacing:.14em;color:#ffe9b8;margin-left:4px}
#owHud .speed .car{font-size:12px;letter-spacing:.1em;color:#cfc8b8;text-transform:uppercase}
#owHud .speed .hp{width:160px;height:6px;background:#0008;margin:6px 0 0 auto;border-radius:3px;overflow:hidden}
#owHud .speed .hp i{display:block;height:100%;background:#9be08f;transition:width .2s}
#owHud .speed .keys{font-size:11px;color:#cfc8b8;margin-top:6px}
#owHud .arrest{position:absolute;left:50%;top:calc(50% + 96px);transform:translateX(-50%);text-align:center;font-weight:900;letter-spacing:.14em;font-size:13px;color:#cfe0ff;text-shadow:0 2px 3px #000}
#owHud .arrest div{width:220px;height:8px;background:#000a;border-radius:4px;margin-top:6px;overflow:hidden}
#owHud .arrest i{display:block;height:100%;background:#5aa0ff}
#owHud .tase{position:absolute;inset:0;background:radial-gradient(transparent 40%,#5ac8ff66);opacity:0;transition:opacity .5s}
#owHud .big{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:var(--display);font-size:min(15vw,132px);letter-spacing:.06em;background:radial-gradient(#0000 30%,#000b);opacity:0;transition:opacity .5s}
#owHud .big.show{opacity:1}
#owHud .big small{font-family:inherit;font-size:16px;letter-spacing:.12em;color:#eee;margin-top:6px;font-weight:700}
#owHud .big.wasted b{color:#d0352c;text-shadow:0 6px 0 #2a0505,0 0 40px #000;font-weight:400}
#owHud .big.busted b{color:#5aa0ff;text-shadow:0 6px 0 #081a3a,0 0 40px #000;font-weight:400}
`,
  init() {
    if (!$('#owStyle')) document.head.append(h('style', { id: 'owStyle' }, this.css));
    if (this.el) return;
    this.starsEl = h('div', { class: 'stars' }); for (let i = 0; i < 5; i++) { const s = h('i'); s.innerHTML = Icon.svg('star', 30, 'currentColor', { style: 'display:block' }); this.starsEl.append(s); }
    this.moneyEl = h('div', { class: 'money' }); this.searchEl = h('div', { class: 'search' });
    this.areaEl = h('div', { class: 'area' }, h('b'), h('span'));
    this.mapCv = h('canvas'); this.streetEl = h('div', { class: 'street' });
    this.mapEl = h('div', { class: 'map' }, this.mapCv, this.streetEl);
    this.speedEl = h('div', { class: 'speed', hidden: true }, h('div', {}, h('b', {}, '0'), h('span', {}, 'MPH')), h('div', { class: 'car' }), h('div', { class: 'hp' }, h('i')), h('div', { class: 'keys' }, 'W/S drive · A/D steer · Space handbrake · H horn · E get out'));
    this.arrestEl = h('div', { class: 'arrest', hidden: true }, 'BEING ARRESTED · FIGHT OR RUN', h('div', {}, h('i')));
    this.taseEl = h('div', { class: 'tase' });
    this.bigEl = h('div', { class: 'big' }, h('b'), h('small'));
    this.el = h('div', { id: 'owHud', hidden: true }, this.taseEl, this.starsEl, this.moneyEl, this.searchEl, this.areaEl, this.mapEl, this.speedEl, this.arrestEl, this.bigEl);
    document.body.append(this.el);
  },
  show(W) {
    this.init(); this.el.hidden = false; this.areaKey = ''; this.buildMap(W); document.body.classList.add('owOn');
    const dpr = Math.min(2, window.devicePixelRatio || 1); this.mapCv.width = this.mapCv.height = Math.round(190 * dpr);
  },
  hide() { document.body.classList.remove('owOn'); if (this.el) { this.el.hidden = true; this.bigEl.classList.remove('show'); } },
  note(text) { UI.toast(text, '', 2200); },
  starsUp(s, why) {
    UI.toast(`${s} STAR${s > 1 ? 'S' : ''} · ${why || 'Wanted'}`, 'red', 3000);
    [0, 0.09, 0.18].forEach((d, i) => Sfx.tone({ freq: [523, 659, 784][i] * (s >= 4 ? 0.8 : 1), type: 'square', gain: 0.05, dur: 0.12, delay: d }));
    if (s === 5) UI.banner('ISLAND LOCKDOWN', 'Shoot on sight');
  },
  driving(car) {
    this.speedEl.hidden = !car;
    $('.car', this.speedEl).textContent = car ? car.T.name + (car.police ? ' · stolen' : '') : '';
  },
  big(kind, sub) {
    const b = this.bigEl; b.className = 'big' + (kind ? ' ' + kind + ' show' : '');
    if (kind) { $('b', b).textContent = kind.toUpperCase(); $('small', b).textContent = sub || ''; }
  },
  tase() { const t = this.taseEl; t.style.transition = 'none'; t.style.opacity = 1; void t.offsetWidth; t.style.transition = 'opacity 1.2s'; t.style.opacity = 0; },
  buildMap(W) {
    const b = W.bounds, S = 2, x0 = b.minX - 30, z0 = b.minZ - 30, w = b.maxX - b.minX + 60, d = b.maxZ - b.minZ + 60;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(d * S);
    const g = cv.getContext('2d'); g.scale(S, S); g.translate(-x0, -z0);
    g.fillStyle = '#2f4430'; g.fillRect(x0, z0, w, d);
    g.fillStyle = '#4b4e53'; g.fillRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
    g.fillStyle = '#245f7c'; g.fillRect(x0, 123.4, w, 60);
    for (const [bx0, bz0, bx1, bz1, kind] of W.map.blocks) { g.fillStyle = kind === 'airport' ? '#55585e' : kind === 'airind' ? '#5c5a55' : '#8a877f'; g.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0); }
    g.strokeStyle = '#3a3d42'; g.lineWidth = 12; g.lineCap = 'square';
    for (const [ax, az, bx, bz] of W.map.roads) { g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke(); }
    g.strokeStyle = '#c9a42c'; g.lineWidth = 0.6; g.setLineDash([3, 3]);
    for (const [ax, az, bx, bz] of W.map.roads) { g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = '#d4cdbd'; g.strokeStyle = '#8f8778'; g.lineWidth = 0.6;
    for (const [bx0, bz0, bx1, bz1] of W.map.blds) { g.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0); g.strokeRect(bx0, bz0, bx1 - bx0, bz1 - bz0); }
    this.mapImg = { cv, x0, z0, S };
  },
  drawMap(W) {
    const cv = this.mapCv, g = cv.getContext('2d'), sz = cv.width, img = this.mapImg; if (!img) return;
    const OW = OpenWorld, c = OW.car, px = c ? c.pos.x : Player.pos.x, pz = c ? c.pos.z : Player.pos.z;
    const v = R.camera.getWorldDirection(V3()), th = Math.atan2(-v.x, -v.z), k = sz / 190 * 0.92;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#22302a'; g.fillRect(0, 0, sz, sz);
    g.translate(sz / 2, sz * 0.56); g.rotate(th); g.scale(k, k); g.translate(-px, -pz);
    g.drawImage(img.cv, img.x0, img.z0, img.cv.width / img.S, img.cv.height / img.S);
    if (Wanted.stars && Wanted.searching) { g.beginPath(); g.arc(Wanted.lastKnown.x, Wanted.lastKnown.z, 32, 0, TAU); g.fillStyle = 'rgba(90,150,255,.2)'; g.fill(); g.strokeStyle = 'rgba(140,180,255,.6)'; g.lineWidth = 1.2; g.stroke(); }
    const dot = (x, z, r, col, ring) => { g.beginPath(); g.arc(x, z, r / k, 0, TAU); g.fillStyle = col; g.fill(); if (ring) { g.lineWidth = 1.5 / k; g.strokeStyle = ring; g.stroke(); } };
    const blink = Math.floor(performance.now() / 250) % 2;
    for (const e of Enemies.list) {
      if (e.dead) continue;
      if (e.ow === 'cop' && (Wanted.stars || Math.hypot(e.pos.x - px, e.pos.z - pz) < 70)) dot(e.pos.x, e.pos.z, 3.2, Wanted.stars ? (blink ? '#ff4a4a' : '#4a7dff') : '#6f8fe0', '#000');
      else if (e.ow === 'assassin') dot(e.pos.x, e.pos.z, 4, '#b26bff', '#000');
      else if (e.ow === 'ped' && e.ps === 'call') dot(e.pos.x, e.pos.z, 2.6, blink ? '#ffd36b' : '#ff8a6b');
    }
    for (const car of Traffic.cars) if (car.police && car.driver === 'cop' && !car.wreck) dot(car.pos.x, car.pos.z, 4.2, car.lightsOn ? (blink ? '#4a7dff' : '#ff4a4a') : '#6f8fe0', '#000');
    if (OW.heli && OW.heli.alive) dot(OW.heli.pos.x, OW.heli.pos.z, 5, blink ? '#ff4a4a' : '#fff', '#000');
    for (const p of W.map.pois) {
      g.save(); g.translate(p.x, p.z); g.rotate(-th); g.scale(1 / k, 1 / k);
      g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fillStyle = '#120d0a'; g.fill(); g.lineWidth = 2; g.strokeStyle = p.color; g.stroke();
      Icon.draw(g, { base: 'star', store: 'bag', home: 'home', wrench: 'wrench', plane: 'plane' }[p.icon] || (Icon.P[p.icon] ? p.icon : 'dot'), 0, 0, 11, p.color);
      g.restore();
    }
    // you: an arrow at the centre, always pointing up
    g.setTransform(1, 0, 0, 1, 0, 0); g.translate(sz / 2, sz * 0.56);
    const s = sz / 190;
    g.beginPath(); g.moveTo(0, -8 * s); g.lineTo(6 * s, 7 * s); g.lineTo(0, 3.5 * s); g.lineTo(-6 * s, 7 * s); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2 * s; g.strokeStyle = '#120d0a'; g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0);
  },
  update(dt, W) {
    if (!this.el || this.el.hidden) return;
    const S = Wanted.stars, stars = this.starsEl.children;
    for (let i = 0; i < 5; i++) stars[i].classList.toggle('on', i < S);
    this.starsEl.classList.toggle('flash', S > 0 && Wanted.searching);
    this.starsEl.classList.toggle('lock', S >= 5);
    if (Admin.on) { if (!this._inf) { this._inf = true; this.moneyEl.textContent = ''; this.moneyEl.append(Icon.el('infinity', 26, 'currentColor', { stroke: 2.6 })); } }
    else { this._inf = false; this.moneyEl.textContent = fmtMoney(Save.data.money); }
    this.searchEl.textContent = S && Wanted.searching ? `SEARCHING · ${Math.max(0, Math.ceil(Wanted.searchMax - Wanted.searchT))}s` : S ? 'SPOTTED' : '';
    const OW = OpenWorld;
    this.arrestEl.hidden = !(OW.arrestK > 0.02); if (!this.arrestEl.hidden) $('i', this.arrestEl).style.width = (OW.arrestK * 100).toFixed(1) + '%';
    if (OW.car) { const c = OW.car; $('b', this.speedEl).textContent = Math.round(c.speed * 2.237); const k = clamp(c.hp / c.T.hp, 0, 1); const bar = $('.hp i', this.speedEl); bar.style.width = (k * 100).toFixed(0) + '%'; bar.style.background = k > 0.45 ? '#9be08f' : k > 0.22 ? '#ffd36b' : '#ff6a5a'; }
    if ((this.fr = (this.fr + 1) % 3) === 0) this.drawMap(W);
    this.areaT -= dt;
    if (this.areaT <= 0) {
      this.areaT = 0.5;
      const P = OW.car ? OW.car.pos : Player.pos, [name, sub] = OW.areaAt(P.x, P.z), key = name;
      const road = oahuRoadAt(P.x, P.z); this.streetEl.textContent = road ? (ROAD_FULL[road] || road) : name.toLowerCase().replace(/\b\w/g, m => m.toUpperCase());
      if (key !== this.areaKey) {
        this.areaKey = key; $('b', this.areaEl).textContent = name; $('span', this.areaEl).textContent = sub || '';
        this.areaEl.classList.add('show'); clearTimeout(this._at); this._at = setTimeout(() => this.areaEl.classList.remove('show'), 4200);
      }
    }
  }
};

/* ======================================================================
   OpenWorld: the game mode
   ====================================================================== */
const _g1 = V3(), _g2 = V3();
const OpenWorld = {
  W: null, active: false, car: null, t: 0,
  async enter() {
    Game.state = 'open';
    // stop the garage's hover picking while the screen fades
    Hub.setHover(null); Game.mode = null;
    UI.closeMenu(); $('#hubHud').hidden = true; $('#hoverTag').hidden = true;
    await UI.fade(true, 600);
    const W = buildOahu();
    Game.setWorld(W, { fov: true });
    this.W = W; this.active = true; Game.mode = this; Player.mode = this; this._lids = [];
    R.camera.far = 9000; R.camera.near = 0.1; R.camera.updateProjectionMatrix();
    Traffic.cars = []; Wanted.reset();
    Object.assign(this, { car: null, t: 0, crimeT: {}, laterQ: [], spT: 0, copT: 0, carT: 3, asT: 0, rbT: 8, heli: null, roadblocks: [], geysers: [], arrestK: 0, arrestAt: -9, aimTgt: null, aimT: 0, holdK: 0, holdId: null, rob: null, inSafe: false, safeUsed: false, shakeK: 0, camYaw: 0, camOff: 0, camPitch: 0.15, camIdle: 0, safeCd: 0, junction: null, downing: false, assassinNote: false, fov: Save.data.settings.fov || 80 });
    this.spots = [...W.parking, ...W.lotSpots, ...W.fixedCars.map(f => Object.assign({ fixed: true }, f))];
    for (const s of this.spots) { s.car = null; s.used = false; }
    for (const D of W.doors) { D.box0 = D.box.clone(); W.boxes.push(D.box); W.grid.dyn.push(D.box); D.open = false; D.k = 0; }
    this.cctv = [{ x0: 116, z0: -16, x1: 140, z1: 4 }, { x0: 112, z0: 4, x1: 142, z1: 20 }, { x0: -242, z0: 40, x1: -224, z1: 92 }];
    this.addCameras(W);
    this.collectDecor(W);
    // lights that come and go (the chopper's spotlight, muzzle flashes) exist from the start, so nothing recompiles mid-chase
    this.heliLight = new THREE.SpotLight('#eaf2ff', 0, 90, 0.3, 0.5, 1.2); W.scene.add(this.heliLight, this.heliLight.target);
    FX.muzzle(V3(0, -60, 0)); FX.flashLight.intensity = 0; FX._fl = 0;
    // Meryl in her back office
    const mer = makeMeryl(); mer.root.position.copy(W.merylPos); mer.root.rotation.y = W.merylYaw; W.scene.add(mer.root);
    const mb = new THREE.Box3(V3(W.merylPos.x - 0.35, 0, W.merylPos.z - 0.35), V3(W.merylPos.x + 0.35, 2, W.merylPos.z + 0.35)); W.boxes.push(mb); W.grid.dyn.push(mb);
    W.updaters.push((dt, t) => { mer.resetPose(); mer.set({ shL: [-0.1, 0, 0.12], shR: [-0.55, 0, -0.2], elR: [-1.6, 0.3, 0], elL: [-0.2] }); mer.breathe(t, 1.2); const d = Player.pos.clone().sub(mer.root.position); if (d.length() < 6) mer.root.rotation.y = dampAngle(mer.root.rotation.y, Math.atan2(d.x, d.z), 2.5, dt); });
    this.meryl = mer;
    Player.maxHp = 100; Player.reset(W.spawn, W.yaw); Player.loadout({}); StandCtl.setup();
    Player.stealth = false; Player.canMask = false; Player.setMasked(false);
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: !!StandCtl.id, objective: true });
    UI.objective('Oahu · free roam', 'E interact · 1 gun · 2 fists · R Stand · Shift run · Esc pause');
    setTimeout(() => { if (Game.mode === this) UI.objective(null); }, 12000);
    OWHud.show(W);
    Sfx.ambience('outdoor');
    Net.loc = 'open'; Net.setLobby();
    // fill the streets around the boutique before the fade lifts
    for (let i = 0; i < 12; i++) this.spawnPed(W.spawn, 10, 70);
    for (let i = 0; i < 10; i++) this.spawnTraffic(W.spawn, 25, 150);
    this.parkedTick(W.spawn, 60);
    this.spawnCop(W.spawn, 40, 90, 'cop');
    Game.fps = true;
    await UI.fade(false, 700);
    UI.dlg.say('Meryl Mei Qi', "Out through the showroom and you're on Kalihi's streets. Whatever you do out there, don't bring the cops to my door.", { pitch: 290, auto: 3800 }).then(() => UI.dlg.hide());
    const cpt = $('#clickPlay .muted'); if (cpt) { this._cpText = this._cpText || cpt.textContent; cpt.textContent = 'WASD move · Shift run · Space jump · E use, get in cars · 1 gun · 2 fists · R Stand · Esc pause'; }
    await Game.requestControl();
  },
  leave() { this.exit(); Game.enterHub(); },
  exit() {
    if (!this.active) return;
    this.active = false;
    if (this.car) { this.car.driver = null; if (this.car.setRider) this.car.setRider(null); this.car = null; }
    Player.camLock = false; Player.speedMul = 1; Player.dmgMul = 1; Player.buffT = 0;
    StandCtl.desummon(true); Enemies.clear(); Traffic.reset(); Player.holster(true); HUD.show(null); HUD.interact(null); Game.fps = false; UI.objective(null); StandCtl.clearModel();
    OWHud.hide(); this.sound(false); Sfx.ambience(null);
    const cpt = $('#clickPlay .muted'); if (cpt && this._cpText) cpt.textContent = this._cpText;
    R.camera.far = 600; R.camera.near = 0.05; R.camera.updateProjectionMatrix(); R.setFov(Save.data.settings.fov || 80);
    Player.stealth = false; Player.canMask = false; Player.setMasked(false);
    this.heli = null; this.roadblocks = []; this.geysers = []; Wanted.reset();
  },
  /* small props (signs, lamps, clutter) far from the camera are only a few pixels: skip drawing them past 80 m */
  collectDecor(W) {
    const skip = new Set(), sph = new THREE.Sphere(), wp = V3();
    const mark = o => o && o.traverse(c => skip.add(c));
    for (const x of W.explodables) mark(x.obj);
    for (const D of W.doors) { mark(D.hinge); mark(D.led); if (D.panels) D.panels.forEach(mark); }
    if (W.safePaint) mark(W.safePaint);
    mark(W.sky);
    W.scene.updateMatrixWorld(true);
    const list = [];
    W.scene.traverse(o => {
      if (!(o.isMesh || o.isSprite) || o.isInstancedMesh || skip.has(o) || !o.visible) return;
      if (o.isSprite) { o.getWorldPosition(wp); list.push({ o, x: wp.x, z: wp.z, r: 1 }); return; }
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      if (sph.radius < 6) list.push({ o, x: sph.center.x, z: sph.center.z, r: sph.radius });
    });
    this.decor = list; this.decorT = 0;
  },
  decorCull(dt) {
    if ((this.decorT -= dt) > 0) return; this.decorT = 0.25;
    const c = R.camera.position;
    for (const d of this.decor) { const R2 = 80 + d.r; d.o.visible = (d.x - c.x) ** 2 + (d.z - c.z) ** 2 < R2 * R2; }
  },
  addCameras(W) {
    const body = MAT.std('#e6e4de', 0.5), lens = MAT.std('#111', 0.2, 0.6), ledM = new THREE.MeshBasicMaterial({ color: '#ff3030' }); ledM.toneMapped = false;
    for (const [x, y, z, ry] of [[117, 4.5, -15.4, Math.PI * 0.75], [139.6, 3.6, 4.6, -Math.PI * 0.8], [-229, 5.2, 64, -Math.PI / 2]]) {
      const g = grp(W.scene, x, y, z); g.rotation.y = ry;
      mesh(new THREE.BoxGeometry(0.16, 0.14, 0.34), body, g, 0, 0, 0.1); mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), lens, g, 0, 0, 0.29).rotation.x = Math.PI / 2;
      mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), ledM, g, 0.05, 0.08, 0.2); mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), body, g, 0, 0.15, -0.05);
      g.rotation.x = 0.35;
    }
    W.updaters.push((dt, t) => { ledM.color.set(Math.floor(t * 1.5) % 2 ? '#ff3030' : '#300606'); });
  },
  pos() { return this.car ? this.car.pos : Player.pos; },
  playerHead() { return this.car ? V3(this.car.pos.x, this.car.y + 1.2, this.car.pos.z) : V3(Player.pos.x, Player.pos.y + 1.55, Player.pos.z); },
  areaAt(x, z) {
    for (const L of this.W.locs) if (x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.z1) return [L.name, L.sub];
    if (x < -228) return ['HONOLULU AIRPORT', 'Private immigration gate'];
    if (x < -156) return z > 26 ? ['AOLELE STREET', 'Airport side'] : ['AIRPORT INDUSTRIAL', 'Under the H-1'];
    if (z > 96) return ['KALIHI WATERFRONT', 'Keehi Lagoon'];
    if (z > 30) return ['KALIHI KAI', 'Warehouses and body shops'];
    if (z > -30) return ['KALIHI', 'Shops and plate lunch'];
    if (z > -90) return ['KALIHI', 'Walk-ups and corner stores'];
    return ['KALIHI VALLEY', 'Quiet streets'];
  },
  later(t, fn) { this.laterQ = this.laterQ || []; this.laterQ.push({ t, fn }); },
  pay(n) { if (!Admin.on) { Save.data.money += n; Save.write(); } Sfx.cash(); },
  spend(n) { if (Admin.on) return true; if (Save.data.money < n) { Sfx.deny(); UI.toast("You can't afford that.", '', 2200); return false; } Save.data.money -= n; Save.write(); Sfx.buy(); return true; },
  shake(k) { this.shakeK = Math.max(this.shakeK, k); },

  /* ================= every frame ================= */
  update(dt) {
    if (Game.mode !== this) return;
    const W = this.W; this.t += dt;
    if (this.laterQ && this.laterQ.length) for (let i = this.laterQ.length - 1; i >= 0; i--) { const q = this.laterQ[i]; if ((q.t -= dt) <= 0) { this.laterQ.splice(i, 1); q.fn(); } }
    if (StreetLife.tum) StreetLife.tumbleUpdate(dt); else if (this.car) this.driveUpdate(dt); else Player.update(dt);
    StandCtl.update(dt);
    Enemies.update(dt, [{ pos: Player.pos, local: true, alive: !Player.downed && !this.downing, moving: Math.hypot(Player.vel.x, Player.vel.z) > 2 }]);
    Traffic.update(dt);
    StreetLife.update(dt);
    this.hazards(dt);
    this.standOnStuff(dt);
    Wanted.update(dt);
    this.spawner(dt);
    this.policeTick(dt);
    this.heliUpdate(dt);
    this.assassins(dt);
    this.roadblockTick(dt);
    this.doorsUpdate(dt);
    this.aimUpdate(dt);
    this.robberyTick(dt);
    this.safehouse(dt);
    this.arrestUpdate(dt);
    this.geyserUpdate(dt);
    this.interactUpdate(dt);
    this.audio(dt);
    // the sun's shadow box and the sky follow you around
    const P = this.pos(), sx = Math.round(P.x / 4) * 4, sz = Math.round(P.z / 4) * 4;
    W.sun.position.set(sx + W.sunOff.x, W.sunOff.y, sz + W.sunOff.z); W.sun.target.position.set(sx, 0, sz); W.sun.target.updateMatrixWorld();
    W.sky.position.copy(R.camera.position);
    this.decorCull(dt);
    if (this.shakeK > 0) { this.shakeK = Math.max(0, this.shakeK - dt * 2.2); const s = this.shakeK * 0.12; R.camera.position.add(V3(rand(-s, s), rand(-s, s), rand(-s, s))); }
    FX.update(dt); FX.tickLight(dt);
    HUD.update(); if (this.car) HUD.standEl.hidden = true;
    OWHud.update(dt, W);
  },

  /* ================= driving ================= */
  driveUpdate(dt) {
    const c = this.car, m = Input.mouse, on = Player.enabled && !this.downing;
    let thr = 0, st = 0;
    if (on) { if (Input.held('KeyW') || Input.held('ArrowUp')) thr += 1; if (Input.held('KeyS') || Input.held('ArrowDown')) thr -= 1; if (Input.held('KeyA') || Input.held('ArrowLeft')) st += 1; if (Input.held('KeyD') || Input.held('ArrowRight')) st -= 1; }
    c.sim(dt, thr, st, on && Input.held('Space'));
    this.thr = thr;
    Player.pos.set(c.pos.x, c.y, c.pos.z); Player.vel.copy(c.vel);
    // camera: a chase cam you can swing with the mouse; it eases back behind the car
    const sens = Save.data.settings.sens || 1;
    if (on) { this.camOff -= m.dx * 0.0032 * sens; this.camPitch = clamp(this.camPitch + m.dy * 0.0022 * sens, -0.15, 0.7); }
    if (Math.abs(m.dx) + Math.abs(m.dy) < 0.5) this.camIdle += dt; else this.camIdle = 0;
    if (this.camIdle > 1.3) { this.camOff = damp(this.camOff, 0, 2.4, dt); this.camPitch = damp(this.camPitch, 0.15, 1.5, dt); }
    const head = c.speed > 3 && c.vf > 0 ? Math.atan2(c.vel.x, c.vel.z) : c.yaw;
    this.camYaw = dampAngle(this.camYaw, head, 3.2, dt);
    const yaw = this.camYaw + this.camOff, dist = c.T.cam + c.speed * 0.05, hgt = c.T.h + 1.0 + this.camPitch * 4.5;
    const from = V3(c.pos.x, c.y + c.T.h * 0.85, c.pos.z), to = V3(c.pos.x - Math.sin(yaw) * dist, c.y + hgt, c.pos.z - Math.cos(yaw) * dist);
    const dv = to.clone().sub(from), L = dv.length(); dv.multiplyScalar(1 / L);
    let t = L;
    for (const b of this.W.grid.near((from.x + to.x) / 2, (from.z + to.z) / 2, L / 2 + 1)) { if (b.car || b.max.y < 0.6) continue; const hit = rayBox(from, dv, b, t); if (hit < t) t = hit; }
    R.camera.position.copy(from).addScaledVector(dv, Math.max(0.8, t - 0.35));
    R.camera.lookAt(c.pos.x + Math.sin(c.yaw) * 1.5, c.y + c.T.h * 0.7 + 0.3, c.pos.z + Math.cos(c.yaw) * 1.5);
    const wantFov = this.fov + Math.min(14, c.speed * 0.35);
    if (Math.abs(R.camera.fov - wantFov) > 0.3) R.setFov(damp(R.camera.fov, wantFov, 3, dt));
    if (on && Input.pressed('KeyH')) this.honk(c);
    if (on && Input.pressed('KeyE') && !this.carIntOpt) this.exitCar();
    // traffic offences only matter if a cop sees them
    if (c.speed > 23) this.crime('speeding');
    let jn = null; for (const n of this.W.net.nodes) if (n.light && Math.abs(c.pos.x - n.x) < 6.5 && Math.abs(c.pos.z - n.z) < 6.5) { jn = n; break; }
    if (jn && jn !== this.junction && c.speed > 4) { const ax = Math.abs(c.vel.x) > Math.abs(c.vel.z) ? 'ew' : 'ns'; if (this.W.tl.state(ax) === 'r') this.crime('redlight'); }
    this.junction = jn;
    if (c.wreck && !this.downing) { this.exitCar(true); }
  },
  enterCar(c) {
    if (c.police) this.crime('cruiser', { copVictim: false });
    c.ai = null; c.driver = 'player'; c.locked = false; c.touched = true; c.box.noBullet = true; c.setRider(c.T.bike ? 'player' : null);
    if (c.spot) { c.spot.car = null; c.spot.used = true; c.spot = null; }
    this.car = c; this.junction = null;
    Player.holster(true); StandCtl.desummon(true); R.vmOn = false; Player.camLock = true; Player.vel.set(0, 0, 0);
    this.camYaw = c.yaw; this.camOff = 0; this.camPitch = 0.15;
    HUD.show({ vitals: true, ammo: false, hotbar: false, xhair: false, stand: false });
    OWHud.driving(c);
    Sfx.noise({ type: 'lowpass', freq: 500, gain: 0.35, dur: 0.12 });
    if (!c.T.bike) Sfx.noise({ type: 'lowpass', freq: 300, gain: 0.4, dur: 0.1, delay: 0.35 });
  },
  exitCar(force) {
    const c = this.car; if (!c) return;
    const W = this.W;
    const blocked = p => W.grid.near(p.x, p.z, 1).some(b => !b.noBullet && b !== c.box && p.x > b.min.x - 0.3 && p.x < b.max.x + 0.3 && p.z > b.min.z - 0.3 && p.z < b.max.z + 0.3 && b.max.y > c.y + 0.5 && b.min.y < c.y + 1.7);
    let spot = null;
    for (const [lx, lz] of [[c.T.w / 2 + 0.7, 0.3], [-(c.T.w / 2 + 0.7), 0.3], [0, -c.T.len / 2 - 0.9], [0, c.T.len / 2 + 0.9]]) { const p = c.toWorld(lx, lz, 0); if (!blocked(p)) { spot = p; break; } }
    if (!spot) spot = c.toWorld(c.T.w / 2 + 0.7, 0.3, 0);
    const bail = c.speed > 8 && !force;
    c.driver = null; c.box.noBullet = false; c.setRider(null); this.car = null;
    c.parkBrake = c.speed < 2;   // a car you bail out of keeps rolling
    Player.pos.set(spot.x, c.y, spot.z); Player.vel.set(c.vel.x * 0.4, 0, c.vel.z * 0.4); Player.yaw = c.yaw + Math.PI; Player.pitch = -0.05; Player.camLock = false; Player.onGround = true;
    R.setFov(this.fov);
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: !!StandCtl.id });
    OWHud.driving(null); HUD.hotbar();
    if (bail) {
      // you keep the car's speed and roll down the road
      StreetLife.startTumble({ from: V3(spot.x, c.y + 0.4, spot.z), vel: c.vel.clone().multiplyScalar(0.85), yaw: c.yaw, side: V3(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), dmg: clamp((c.speed - 8) * 2.2 + 6, 6, 60) });
    }
    Sfx.noise({ type: 'lowpass', freq: 300, gain: 0.35, dur: 0.1 });
  },
  honk(c) { const k = Sfx.distGain(c.pos); Sfx.tone({ freq: 392, type: 'square', gain: 0.05 * k, dur: 0.3 }); Sfx.tone({ freq: 494, type: 'square', gain: 0.04 * k, dur: 0.3 }); },
  /* AI drivers look down their lane for anything in the way */
  gapAhead(c, range) {
    const f = c.fwd(_g1), r = c.right(_g2); let gap = 99, who = null;
    const test = (x, z, half, wid, w) => { const dx = x - c.pos.x, dz = z - c.pos.z, a = dx * f.x + dz * f.z; if (a <= 0 || a > range + half) return; const l = Math.abs(dx * r.x + dz * r.z); if (l > wid) return; const g = a - c.T.len / 2 - half; if (g < gap) { gap = g; who = w; } };
    for (const o of Traffic.cars) { if (o === c || o.disposed) continue; if (Math.abs(o.pos.x - c.pos.x) > range + 8 || Math.abs(o.pos.z - c.pos.z) > range + 8) continue; test(o.pos.x, o.pos.z, o.T.len / 2 * 0.8, (c.T.w + o.T.w) / 2 + 0.3, o.driver === 'player' ? 'player' : 'car'); }
    if (!this.car) test(Player.pos.x, Player.pos.z, 0.4, c.T.w / 2 + 0.6, 'player');
    for (const e of Enemies.list) { if (e.dead) continue; if (Math.abs(e.pos.x - c.pos.x) > range || Math.abs(e.pos.z - c.pos.z) > range) continue; test(e.pos.x, e.pos.z, 0.4, c.T.w / 2 + 0.5, 'ped'); }
    // big debris in the road (a fallen pole or light) makes drivers stop, then creep over it
    if (typeof Destruct !== 'undefined' && Destruct.bodies) for (const B of Destruct.bodies) {
      if (B.mass < 40 || B.p.y > 1.5 || B.t > B.life) continue;
      if (Math.abs(B.p.x - c.pos.x) > range + B.long || Math.abs(B.p.z - c.pos.z) > range + B.long) continue;
      for (const s of B.samples()) test(s.x, s.z, 0.3, c.T.w / 2 + 0.3, 'debris');
    }
    return { gap, who };
  },
  chaseTarget(c) {
    if (!Wanted.stars) return null;
    if (Wanted.searching) return Wanted.lastKnown;
    const p = this.car ? this.car.pos : Player.pos;
    if (this.car) { const v = this.car.vel; return V3(p.x + v.x * 0.5, 0, p.z + v.z * 0.5); }
    return p;
  },
  onCarCrash(a, b, v) {
    const pl = a.driver === 'player' ? a : b.driver === 'player' ? b : null; if (!pl) return;
    const other = pl === a ? b : a;
    if (other.police && v > 4 && !other.wreck) this.crime('ram', { copVictim: true });
    else if (other.driver === 'ai' && v > 6) this.crime('smash');
  },
  carAt(p) { for (const c of Traffic.cars) { if (c === this.car || c.disposed) continue; const b = c.box; if (p.x > b.min.x - 0.1 && p.x < b.max.x + 0.1 && p.y > b.min.y - 0.1 && p.y < b.max.y + 0.1 && p.z > b.min.z - 0.1 && p.z < b.max.z + 0.1 && c.contains(p, 0.25)) return c; } return null; },
  /* moving cars against people, hydrants, gas tanks and spike strips */
  hazards(dt) {
    const W = this.W;
    for (const c of Traffic.cars) {
      if (c.disposed) continue;
      const v = c.speed; if (v < 3.2) continue;
      const reach = c.T.len / 2 + 1.2, byMe = c.driver === 'player';
      for (const e of Enemies.list) {
        if (e.dead || Math.abs(e.pos.x - c.pos.x) > reach || Math.abs(e.pos.z - c.pos.z) > reach || !c.contains(e.pos, 0.35)) continue;
        if (e._carT && this.t - e._carT < 0.6) continue;
        e._carT = this.t;
        const dir = c.vel.clone().normalize();
        e._byCar = byMe ? this.t : 0;
        Combat.damageEnemy(e, v * 11, { dir, force: v * 0.45, push: dir.clone().multiplyScalar(0.6), byMe, kind: 'car' });
        Sfx.punch(e.pos); c.vel.multiplyScalar(0.9); c.hit(v * 2, null, {});
      }
      if (!this.car && !this.downing && Player.protT <= 0 && Math.abs(Player.pos.x - c.pos.x) < reach && Math.abs(Player.pos.z - c.pos.z) < reach && c.contains(Player.pos, 0.25) && v > 4) {
        Player.damage(v * 2.4, c.pos); Player.protT = 0.7; const d = Player.pos.clone().sub(c.pos); d.y = 0; d.normalize();
        if (v > 9 && !StreetLife.tum) {
          // a real hit sends you over the hood and down the road
          StreetLife.startTumble({ from: V3(Player.pos.x, Player.pos.y + 0.5, Player.pos.z), vel: c.vel.clone().multiplyScalar(0.8).addScaledVector(d, 3), yaw: Math.atan2(c.vel.x, c.vel.z), side: d, dmg: 0 });
          c.dentAt(Player.pos.x, c.y + c.T.h * 0.6, Player.pos.z, -d.x, -d.z, v * 0.4); c.vel.multiplyScalar(0.92);
        } else { Player.vel.addScaledVector(d, 6).addScaledVector(c.vel, 0.4); Player.vel.y = 3.5; }
        this.shake(0.6);
      }
      for (const hy of W.smash) if (hy.alive && Math.abs(hy.pos.x - c.pos.x) < reach && Math.abs(hy.pos.z - c.pos.z) < reach && c.contains(hy.pos, 0.25)) this.breakHydrant(hy, byMe);
      for (const x of W.explodables) if (x.alive && x.kind === 'propane' && Math.abs(x.pos.x - c.pos.x) < reach && Math.abs(x.pos.z - c.pos.z) < reach && c.contains(x.pos, x.r)) this.explode(x, byMe);
      for (const rb of this.roadblocks) {
        if (c._spiked === rb) continue;
        const inStrip = rb.axis === 'ns' ? Math.abs(c.pos.x - rb.sx) < 5.6 && Math.abs(c.pos.z - rb.sz) < 1.3 : Math.abs(c.pos.z - rb.sz) < 5.6 && Math.abs(c.pos.x - rb.sx) < 1.3;
        if (inStrip) { c._spiked = rb; c.hit(0, null, { spikes: true }); if (c === this.car) UI.toast('Spike strip! Your tires are shredded.', 'red', 2400); }
      }
    }
  },
  /* a Stand's punches move cars too */
  standOnStuff(dt) {
    const S = StandCtl; if (!S.summoned || !S.act || S.act > 3) return;
    this.standT = (this.standT || 0) - dt; if (this.standT > 0) return; this.standT = S.act === 2 ? 0.1 : 0.25;
    const f = S.fwd(), P = Player.pos, dmg = S.act === 2 ? 22 : S.act === 3 ? 160 : 70, push = S.act === 2 ? 0.8 : S.act === 3 ? 7 : 3.2;
    for (const c of Traffic.cars) {
      if (c.disposed || c === this.car) continue;
      const d = c.pos.clone().sub(P); d.y = 0; const L = d.length() - c.T.w / 2;
      if (L > 3.4 || d.normalize().dot(f) < 0.35) continue;
      if (c._standT && this.t - c._standT < (S.act === 2 ? 0.09 : 0.24)) continue; c._standT = this.t;
      c.hit(dmg, null, { byPlayer: true }); c.vel.addScaledVector(f, push / Math.sqrt(c.T.mass)); c.yawRate += rand(-1, 1) * push * 0.1;
      Sfx.punch(c.pos); FX.particles(c.toWorld(0, 0, 1), 4, FX.geo.spark, FX.mat('#ffd36b', true), 4, 0.25, 5);
      if (c.driver === 'ai' && c.ai && c.ai.scare) c.ai.scare();
      this.crime('stand', { pos: c.pos.clone() });
    }
    for (const x of this.W.explodables) if (x.alive && x.pos.distanceTo(P) < 3.4 && x.pos.y < P.y + 2.5) this.explode(x, true);
    for (const hy of this.W.smash) if (hy.alive && hy.pos.distanceTo(P) < 2.8) this.breakHydrant(hy, true);
  },

  /* ================= shooting at things ================= */
  playerShot(o, d, dmg, muzzle, base) {
    const W = this.W, r = Combat.raycast(o, d);
    let best = r.t, what = null;
    if (this.heli && this.heli.alive) { const t = raySphere(o, d, this.heli.pos, 3.2); if (t < best) { best = t; what = ['heli']; } }
    for (const x of W.explodables) if (x.alive) { const t = raySphere(o, d, x.pos, x.r); if (t < best) { best = t; what = ['ex', x]; } }
    for (const hy of W.smash) if (hy.alive) { const t = raySphere(o, d, V3(hy.pos.x, hy.pos.y + 0.4, hy.pos.z), 0.3); if (t < best) { best = t; what = ['hyd', hy]; } }
    if (what) {
      const p = o.clone().addScaledVector(d, best);
      FX.tracer(muzzle, p); FX.impact(p, d);
      if (what[0] === 'heli') this.heliHit(dmg);
      else if (what[0] === 'ex') this.explode(what[1], true);
      else this.breakHydrant(what[1], true);
      return;
    }
    if (!r.enemy && r.world) { const c = this.carAt(r.point); if (c) { c.hit(dmg * 0.9, r.point, { bullet: true, byPlayer: true }); if (c.driver === 'ai' && c.ai && c.ai.scare) c.ai.scare(); } }
    base.call(Combat, o, d, dmg, muzzle);
  },
  explode(x, byPlayer) {
    if (!x.alive) return; x.alive = false;
    if (x.obj) x.obj.visible = false;
    if (x.inst) { x.inst.setMatrixAt(x.i, new THREE.Matrix4().makeScale(0, 0, 0)); x.inst.instanceMatrix.needsUpdate = true; }
    if (x.box) { x.box.min.set(1e6, 1e6, 1e6); x.box.max.set(1e6, 1e6, 1e6); }
    if (x.kind === 'transformer') {
      FX.particles(x.pos, 40, FX.geo.spark, FX.mat('#bfe6ff', true), 9, 0.9, 6); FX.puff(x.pos, '#2a2725', 2.4, 1.8); Sfx.boom(x.pos);
      Sfx.noise({ type: 'highpass', freq: 2500, gain: 0.5 * Sfx.distGain(x.pos), dur: 0.6 });
      this.blast(x.pos, 4, 90, byPlayer, null);
    } else { FX.explosion(x.pos, 5); Sfx.boom(x.pos); this.blast(x.pos, 6, 220, byPlayer, null); }
  },
  breakHydrant(hy, byPlayer) {
    if (!hy.alive) return; hy.alive = false;
    hy.inst.setMatrixAt(hy.i, new THREE.Matrix4().makeScale(0, 0, 0)); hy.inst.instanceMatrix.needsUpdate = true;
    this.geysers.push({ p: hy.pos.clone().add(V3(0, 0.3, 0)), t: 14, k: 0 });
    Sfx.noise({ type: 'lowpass', freq: 1500, gain: 0.5 * Sfx.distGain(hy.pos), dur: 0.8 });
    if (byPlayer) this.crime('smash', { pos: hy.pos.clone() });
  },
  geyserUpdate(dt) {
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      const g = this.geysers[i]; g.t -= dt; if (g.t <= 0) { this.geysers.splice(i, 1); continue; }
      if (g.p.distanceTo(this.pos()) > 80) continue;
      if ((g.k -= dt) <= 0) { g.k = 0.05; FX.particles(g.p, 3, FX.geo.drop, FX.mat('#cfe8ff'), 3.5, 1.4, 9.8, V3(0, 3.2, 0)); }
    }
  },
  /* explosions hurt people, cars, the chopper, and set off more explosions */
  blast(p, r, dmg, byPlayer, src) {
    for (const e of Enemies.list) {
      if (e.dead) continue; const d = e.pos.distanceTo(p); if (d > r) continue;
      const dir = e.pos.clone().sub(p); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
      Combat.damageEnemy(e, dmg * (1 - d / (r * 1.25)), { dir: dir.normalize(), force: 9, stun: 0.6, byMe: !!byPlayer, kind: 'boom' });
    }
    if (!this.car && !this.downing) { const d = Player.pos.distanceTo(p); if (d < r) { Player.damage(dmg * 0.45 * (1 - d / (r * 1.25)), p); const dir = Player.pos.clone().sub(p); dir.y = 0; dir.normalize(); Player.vel.addScaledVector(dir, 8); Player.vel.y = 4; } }
    for (const c of Traffic.cars) {
      if (c === src || c.wreck || c.disposed) continue; const d = c.pos.distanceTo(V3(p.x, c.y, p.z)); if (d > r) continue;
      const dir = c.pos.clone().sub(p); dir.y = 0; dir.normalize();
      c.hit(dmg * 2.4 * (1 - d / (r * 1.3)), null, { byPlayer }); c.vel.addScaledVector(dir, 6 / Math.sqrt(c.T.mass)); c.hop = Math.max(c.hop, 0.5);
    }
    if (this.heli && this.heli.alive && this.heli.pos.distanceTo(p) < r + 2) this.heliHit(dmg);
    for (const x of this.W.explodables) if (x.alive && x.pos.distanceTo(p) < r * 0.8) this.later(rand(0.15, 0.4), () => this.explode(x, byPlayer));
    for (const hy of this.W.smash) if (hy.alive && hy.pos.distanceTo(p) < 3.5) this.breakHydrant(hy, byPlayer);
    this.shake(clamp(1.3 - p.distanceTo(this.pos()) / 35, 0, 1));
    if (byPlayer) this.crime('boom', { pos: p.clone() });
  },

  /* ================= crimes, witnesses, 911 ================= */
  crime(kind, o = {}) {
    const C = CRIMES[kind]; if (!C || this.downing) return;
    const key = kind + (o.victim ? '#' + o.victim.id : '');
    if (this.crimeT[key] != null && this.t - this.crimeT[key] < (C.cool || 1)) return;
    this.crimeT[key] = this.t;
    const heat = C.minor && Wanted.stars >= 2 ? Math.ceil(C.heat * 0.25) : C.heat;
    const stand = !!(C.stand || o.stand), armed = Player.slot === 1 && !this.car, pos = o.pos || Player.pos;
    const head = this.playerHead();
    // the police: a victim in uniform, or any officer, cruiser or the chopper with eyes on you
    if (o.copVictim || this.copWitness(C, stand, armed, head)) { Wanted.add(heat, C.name, { seen: true }); this.scatter(pos, C, o.victim); return; }
    if (C.cop) return;
    if (C.loud) for (const e of Enemies.list) if (e.ow === 'cop' && !e.dead && e.pos.distanceTo(pos) < C.loud) { Wanted.add(heat, C.name + ' (heard)', { seen: false, pos }); this.scatter(pos, C, o.victim); return; }
    if ((!stand || armed) && this.cctvAt(Player.pos)) { this.later(2.2, () => Wanted.add(heat, 'Caught on CCTV · ' + C.name, { seen: false, pos: Player.pos.clone() })); }
    // bystanders: most run, a couple pull out their phones
    let callers = 0;
    for (const e of Enemies.list) {
      if (e.ow !== 'ped' || e.dead || e === o.victim || e.ps === 'call' || e.ps === 'cower' || e.ps === 'hands') continue;
      const d = Math.hypot(e.pos.x - Player.pos.x, e.pos.z - Player.pos.z);
      // nobody can see a Stand: what they notice is the victim, and to them something just happened by itself
      if (stand && !armed) {
        const tp = o.victim ? o.victim.pos : pos, dv = Math.hypot(e.pos.x - tp.x, e.pos.z - tp.z);
        if ((dv < 6 || (dv < 16 && e.sees(o.victim ? o.victim.headPos() : head, 16))) && typeof CityLife !== 'undefined') CityLife.puzzle(e, tp.clone(), kind === 'standkill');
        continue;
      }
      const heard = C.loud && d < C.loud;
      const seen = d < (stand ? 10 : 32) && e.sees(head, stand ? 10 : 32);
      if (!heard && !seen) continue;
      if (callers < 2 && Math.random() < (seen ? 0.65 : 0.35) && e.startCall({ kind, C, heat, pos: Player.pos.clone() })) callers++;
      else e.panic(pos);
    }
    if (stand && !armed && !Wanted.stars && typeof CityLife !== 'undefined') for (const e of Enemies.list) if (e.ow === 'cop' && !e.dead && e !== o.victim && e.pos.distanceTo(o.victim ? o.victim.pos : pos) < 16) CityLife.puzzle(e, (o.victim ? o.victim.pos : pos).clone(), kind === 'standkill');
    const v = o.victim;
    if (v && v.ow === 'ped' && !v.dead && o.victimCalls && !v.clerk && !(stand && !armed)) v.pendingCall = { kind, C, heat, pos: Player.pos.clone() };
  },
  scatter(pos, C, victim) { for (const e of Enemies.list) if (e.ow === 'ped' && !e.dead && e !== victim && e.pos.distanceTo(pos) < (C.loud || 18)) e.panic(pos); },
  copWitness(C, stand, armed, head) {
    const P = Player.pos;
    for (const e of Enemies.list) {
      if (e.ow !== 'cop' || e.dead || e.stun > 0) continue;
      const dx = P.x - e.pos.x, dz = P.z - e.pos.z, d = Math.hypot(dx, dz);
      if (d > (C.cop ? 40 : 55) || (stand && !armed)) continue;
      if (d > 4 && !Wanted.stars && (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / d < -0.15) continue;
      if (losClear(e.headPos(), head)) return true;
    }
    for (const c of Traffic.cars) {
      if (!c.police || c.driver !== 'cop' || c.wreck || c.disposed) continue;
      const d = Math.hypot(P.x - c.pos.x, P.z - c.pos.z); if (d > 45 || (stand && !armed)) continue;
      if (losClear(V3(c.pos.x, c.y + 1.3, c.pos.z), head)) return true;
    }
    return !!(this.heli && this.heli.alive && this.heli.sees);
  },
  copCanSee(cop) {
    const P = this.pos(), dx = P.x - cop.pos.x, dz = P.z - cop.pos.z, d = Math.hypot(dx, dz);
    if (d > (Wanted.stars >= 5 ? 80 : Wanted.stars ? 60 : 40)) return false;
    if (d > 4 && !Wanted.stars && (Math.sin(cop.yaw) * dx + Math.cos(cop.yaw) * dz) / d < 0.2) return false;
    return losClear(cop.headPos(), this.playerHead());
  },
  cctvAt(p) { return this.cctv.some(z => p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1); },
  callIn(ped, crime) { Wanted.add(crime.heat, '911 call · ' + crime.C.name, { seen: false, pos: crime.pos }); },
  callStopped(ped, how) {
    const msg = { smash: 'The phone went flying. Call cut off.', scare: 'They dropped the phone.', scramble: 'Smooth Operators scrambled the call.', flee: '' }[how];
    if (msg) UI.toast(msg, 'gold', 2200);
    ped.crime = null;
  },
  onHurt(e, o, wasDead) {
    if (wasDead || this.downing) return;
    const stand = o.kind === 'stand' || (StandCtl.summoned && o.kind !== 'bullet' && o.kind !== 'car' && o.kind !== 'boom');
    if (e.ow === 'ped') {
      if (e.dead) return;
      if (o.kind === 'car') this.crime('hitrun', { victim: e, victimCalls: true });
      else if (o.kind !== 'boom') this.crime(stand ? 'stand' : 'assault', { victim: e, victimCalls: true });
    } else if (e.ow === 'cop') {
      // an officer hit by something nobody can see doesn't know who to blame
      if (stand && Player.slot !== 1 && !this.car) { if (!e.dead && typeof CityLife !== 'undefined') CityLife.puzzle(e, e.pos.clone(), false); return; }
      e.lethal = true; if (!e.dead) this.crime('copassault', { victim: e, copVictim: true });
    }
  },
  onEnemyDeath(e, o) {
    if (e.ow === 'assassin') { this.pay(750); UI.toast('Howler Stand user down. +$750', 'gold', 2600); return; }
    if (!o.byMe || this.downing) return;
    if (e.ow === 'ped') {
      const byCar = e._byCar && this.t - e._byCar < 0.5;
      this.crime(byCar ? 'roadkill' : (e.ps === 'cower' || e.ps === 'hands') ? 'execute' : StandCtl.summoned && !byCar ? 'standkill' : 'murder', { victim: e });
      if (!e.clerk && e.money > 0 && Math.random() < 0.5) { const n = e.money; e.money = 0; this.later(0.4, () => { if (e.pos.distanceTo(Player.pos) < 6) { this.pay(n); UI.toast(`Picked up ${fmtMoney(n)}.`, 'gold', 1800); } }); }
    } else if (e.ow === 'cop') {
      if (StandCtl.summoned && Player.slot !== 1 && !this.car && !(e._byCar && this.t - e._byCar < 0.5)) { this.crime('standkill', { victim: e, pos: e.pos.clone() }); return; }
      this.crime('copkill', { victim: e, copVictim: true });
    }
  },
  onAlert() { },
  onDraw() { this.crime('brandish'); },
  onFists() { },
  onStand() { },
  onStandFx() { },
  onNoise(pos, kind) {
    if (kind === 'shot') this.crime('shot');
    else if (kind === 'boom') this.blast(pos, 4.5, 0, true, null);
  },

  /* ================= guns on people: intimidation, muggings, the Owson register ================= */
  aimUpdate(dt) {
    if (Player.slot !== 1 || this.car || !Player.enabled || this.downing) { this.aimTgt = null; return; }
    const eye = R.camera.position, f = Player.forward(_g1);
    let best = null, ba = 1e9;
    for (const e of Enemies.list) {
      if (e.ow !== 'ped' || e.dead) continue;
      const v = e.chestPos().sub(eye), d = v.length(); if (d > 18 || d < 0.5) continue;
      const a = Math.acos(clamp(v.dot(f) / d, -1, 1)); if (a > Math.max(0.07, 0.45 / d) || a > ba) continue;
      if (!losClear(eye, e.chestPos())) continue;
      ba = a; best = e;
    }
    if (best !== this.aimTgt) { this.aimTgt = best; this.aimT = 0; }
    if (!best) return;
    this.aimT += dt;
    if (this.aimT < 0.35) return;
    const d = best.pos.distanceTo(Player.pos);
    if (best.clerk) { if (best.ps !== 'hands') { best.hands(); this.startRobbery(best); } return; }
    if (best.ps === 'hands' || best.ps === 'cower') return;
    if (d < 7) best.hands(); else best.cower(8);
    this.crime('aim', { victim: best });
  },
  startRobbery(clerk) {
    const sh = clerk.shop || null;
    if ((sh && sh.regLooted && this.t - sh.robbedT < 150) || (this.rob && this.rob.clerk === clerk && this.rob.t < 90)) { UI.toast('"I already gave you everything!"', '', 2000); return; }
    this.rob = { clerk, shop: sh, k: 0, paid: false, alarm: 5.5, t: 0 };
    UI.toast('"Okay, okay! Don\'t shoot!"', '', 2000);
    this.crime('robbery', { victim: clerk });
  },
  robberyTick(dt) {
    const R0 = this.rob; if (!R0) return;
    R0.t += dt;
    const sh = R0.shop, nm = sh ? sh.name : 'Owson';
    if (R0.alarm > 0 && !R0.clerk.dead) { R0.alarm -= dt; if (R0.alarm <= 0) { Wanted.add(Wanted.stars >= 2 ? 10 : Math.max(1, Wanted.TH[1] - Wanted.heat), 'Silent alarm at ' + nm, { seen: false, pos: R0.clerk.pos.clone() }); } }
    if (!R0.paid && !R0.clerk.dead) {
      if (this.aimTgt === R0.clerk) R0.k += dt / 3.2;
      HUD.interact(this.aimTgt === R0.clerk ? 'Keep your gun on the clerk' : 'Aim at the clerk to make them empty the register', clamp(R0.k, 0, 0.999), 'M2', true);
      if (R0.k >= 1) { R0.paid = true; const till = sh ? sh.KD.till : [250, 650], n = Math.round(rand(till[0], till[1])); this.pay(n); if (sh) { sh.regLooted = true; sh.robbedT = this.t; } UI.toast(`The clerk empties the register: ${fmtMoney(n)}.`, 'gold', 2800); FX.text(R0.clerk.headPos().add(V3(0, 0.5, 0)), '$' + n, '#9be08f', 0.4); HUD.interact(null); }
    }
    if (R0.t > 150 && R0.clerk.pos.distanceTo(Player.pos) > 70) this.rob = null;
  },
  mug(e) {
    const n = e.money; e.money = 0;
    if (n > 0) { this.pay(n); UI.toast(`They hand over their wallet: ${fmtMoney(n)}.`, 'gold', 2200); }
    this.crime('mug', { victim: e, victimCalls: true });
    e.set('flee'); e.fleeFor = 10; e.fleeFrom = Player.pos.clone();
  },
  pickpocket(e) {
    const dx = Player.pos.x - e.pos.x, dz = Player.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    const behind = (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / d < -0.2;
    e.picked = true;
    if (Math.random() < (behind ? 0.8 : 0.3)) { const n = Math.max(5, Math.round(e.money * rand(0.4, 0.9))); e.money -= n; this.pay(n); UI.toast(`Lifted ${fmtMoney(n)}. They didn't notice.`, 'gold', 2000); }
    else { UI.toast('"HEY! Thief!"', 'red', 2000); e.yaw = Math.atan2(dx, dz); this.crime('pickpocket', { victim: e, victimCalls: true }); e.panic(Player.pos, { force: true }); }
  },

  /* ================= the law ================= */
  tased(cop) {
    if (this.car || this.downing) return;
    Player.speedMul = 0.2; Player.buffT = 1.4; Player.damage(3, cop.pos); Player.kick -= 0.05; OWHud.tase(); this.shake(0.4);
    Sfx.noise({ type: 'bandpass', freq: 2600, q: 6, gain: 0.35, dur: 0.6 });
  },
  arrestTick(dt) { this.arrestAt = this.t; if (Math.hypot(Player.vel.x, Player.vel.z) < 2.6) this.arrestK = Math.min(1, this.arrestK + dt / 2.6); },
  arrestUpdate(dt) {
    if (this.t - this.arrestAt > 0.25 || this.car || Wanted.stars !== 1) this.arrestK = Math.max(0, this.arrestK - dt * 0.6);
    if (this.arrestK >= 1 && !this.downing) this.down('busted');
  },
  onStars(prev, s) {
    for (const e of Enemies.list) if (e.ow === 'cop') { if (s >= 2) e.lethal = true; if (!s) { e.lethal = false; e.searchGoal = null; } }
    if (s > prev) { this.copT = 0; this.carT = Math.min(this.carT, 1.5); if (s >= 4 && !this.assassinNote) { this.assassinNote = true; this.later(3, () => UI.toast('Howler heard about you. Their Stand users are coming.', 'red', 3200)); } }
    if (!s) {
      for (const c of Traffic.cars) if (c.police && c.ai instanceof ChaseAI) { c.lightsOn = false; c.siren = false; this.toTraffic(c); }
      if (this.heli) this.heli.leaving = true;
      this.arrestK = 0;
    }
  },
  toTraffic(c) {
    let best = null, bd = 1e9;
    for (const e of this.W.net.edges) { const t = clamp(((c.pos.x - e.a.x) * (e.b.x - e.a.x) + (c.pos.z - e.a.z) * (e.b.z - e.a.z)) / (e.len * e.len), 0, 1); const px = lerp(e.a.x, e.b.x, t), pz = lerp(e.a.z, e.b.z, t), d = Math.hypot(c.pos.x - px, c.pos.z - pz); if (d < bd) { bd = d; best = e; } }
    if (!best || bd > 12) { c.ai = null; return; }
    const f = c.fwd(), dir = ((best.b.x - best.a.x) * f.x + (best.b.z - best.a.z) * f.z) >= 0 ? 1 : -1;
    c.ai = new TrafficAI(c, best, dir); this.syncAI(c);
  },
  syncAI(c) { const ai = c.ai, f = c.fwd(); while (ai.i < ai.pts.length - 1) { const p = ai.pts[ai.i]; if ((p[0] - c.pos.x) * f.x + (p[1] - c.pos.z) * f.z > 2) break; ai.i++; } },
  policeTick(dt) {
    const P = this.pos(), S = Wanted.stars;
    for (const c of Traffic.cars) {
      if (!c.police || c.driver !== 'cop' || c.wreck || c.disposed) continue;
      const d = Math.hypot(c.pos.x - P.x, c.pos.z - P.z);
      c.seeT = (c.seeT || 0) - dt;
      if (c.seeT <= 0) { c.seeT = 0.4; c.sees = d < 60 && losClear(V3(c.pos.x, c.y + 1.3, c.pos.z), this.playerHead()); if (S && c.sees) Wanted.spot(); }
      if (!(c.ai instanceof ChaseAI)) { if (S && d < 70 && c.sees) { c.ai = new ChaseAI(c); c.lightsOn = true; c.siren = true; } continue; }
      // on foot and close: everybody out
      if (!this.car && c.sees && d < c.ai.bailAt + 3 && c.speed < 4) { this.bail(c); continue; }
      // a passenger shoots at you while you drive
      if (this.car && S >= 2 && c.sees && d < 32) { c.shootT = (c.shootT || rand(0.6, 1.2)) - dt; if (c.shootT <= 0) { c.shootT = rand(1.1, 1.8); const from = c.toWorld(-0.5, 0.5, 1.3), to = this.playerHead(), hit = Math.random() < 0.5; FX.tracer(from, hit ? to : to.clone().add(V3(rand(-1.5, 1.5), rand(-0.5, 1), rand(-1.5, 1.5))), '#ffcf8a'); Sfx.shot('pistol', from); if (hit) Combat.hurtTarget({ pos: Player.pos, local: true }, rand(3, 6), from); } }
    }
  },
  bail(c) {
    c.ai = null; c.driver = null; c.setRider(null); c.locked = false; c.siren = false; c.vel.multiplyScalar(0.3);
    const n = c.crew || 2, type = c.type === 'swat' ? 'swatp' : c.type === 'van' ? 'dea' : 'cop';
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? -1 : 1, lz = i < 2 ? 0.3 : -1.4, p = c.toWorld(side * (c.T.w / 2 + 0.6), lz, 0); p.y = c.y;
      Enemies.add(new Cop(type, p, { yaw: c.yaw, lethal: Wanted.stars >= 2, alert: true }));
    }
    Sfx.noise({ type: 'lowpass', freq: 300, gain: 0.4 * Sfx.distGain(c.pos), dur: 0.1 }); Sfx.noise({ type: 'lowpass', freq: 280, gain: 0.4 * Sfx.distGain(c.pos), dur: 0.1, delay: 0.25 });
  },

  /* ================= keeping the streets populated ================= */
  ringPoint(P, minD, maxD, kinds) {
    const W = this.W;
    for (let k = 0; k < 16; k++) {
      const r = pick(W.rings); if (kinds && !kinds.includes(r.kind)) continue;
      const i = Math.floor(Math.random() * r.pts.length), a = r.pts[i], b = r.pts[(i + 1) % r.pts.length], t = Math.random();
      const x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), d = Math.hypot(x - P.x, z - P.z);
      if (d >= minD && d <= maxD) return { x, z, ring: r, ri: (i + 1) % r.pts.length };
    }
    return null;
  },
  spawnPed(P, minD = 35, maxD = 85) {
    const s = this.ringPoint(P, minD, maxD); if (!s) return null;
    const e = Enemies.add(new Ped(V3(s.x, OAHU.SLAB, s.z), { ring: s.ring, ri: s.ri, dir: 1, yaw: rand(-3, 3) }));
    if (Math.random() < 0.5) { e.dir = -1; e.ri = (s.ri - 1 + s.ring.pts.length) % s.ring.pts.length; }
    return e;
  },
  spawnCop(P, minD, maxD, type, o = {}) {
    let s = null;
    if (o.near) { for (let k = 0; k < 6 && !s; k++) s = this.ringPoint(o.near, 10, 45); }
    if (!s) s = this.ringPoint(P, minD, maxD); if (!s) return null;
    const e = Enemies.add(new Cop(type, V3(s.x, OAHU.SLAB, s.z), { yaw: rand(-3, 3), lethal: Wanted.stars >= 2, alert: Wanted.stars > 0 }));
    e.ring = s.ring; e.ri = s.ri; e.dir = Math.random() < 0.5 ? 1 : -1;
    return e;
  },
  spawnTraffic(P, minD, maxD, type, driver = 'ai') {
    const W = this.W;
    for (let k = 0; k < 12; k++) {
      const e = pick(W.net.edges); if (e.len < 30) continue;
      const dir = Math.random() < 0.5 ? 1 : -1, s = rand(12, e.len - 14);
      const from = dir > 0 ? e.a : e.b, to = dir > 0 ? e.b : e.a, ux = Math.sign(to.x - from.x), uz = Math.sign(to.z - from.z);
      const x = from.x + ux * s - uz * OAHU.LANE, z = from.z + uz * s + ux * OAHU.LANE, d = Math.hypot(x - P.x, z - P.z);
      if (d < minD || d > maxD || !Traffic.clearAt(x, z, 10)) continue;
      let ty = type; if (!ty) { const r = Math.random(); ty = r < 0.5 ? 'compact' : r < 0.71 ? 'suv' : r < 0.83 ? 'truck' : r < 0.94 ? 'moto' : 'cruiser'; }
      const c = Traffic.spawnOnEdge(e, dir, s, ty, { driver: ty === 'cruiser' ? 'cop' : driver });
      c.ai = new TrafficAI(c, e, dir); this.syncAI(c);
      return c;
    }
    return null;
  },
  spawnChase(type) {
    const P = this.pos(), W = this.W;
    const nodes = W.net.nodes.filter(n => { const d = Math.hypot(n.x - P.x, n.z - P.z); return d > 85 && d < 160; });
    const n = nodes.length ? pick(nodes) : pick(W.net.nodes), e = pick(n.edges), o = e.a === n ? e.b : e.a;
    const ux = Math.sign(o.x - n.x), uz = Math.sign(o.z - n.z), x = n.x + ux * 12 - uz * OAHU.LANE, z = n.z + uz * 12 + ux * OAHU.LANE;
    if (!Traffic.clearAt(x, z, 7)) return null;
    const c = Traffic.add(new Car(type, { x, z, yaw: Math.atan2(P.x - x, P.z - z), driver: 'cop', locked: true }));
    c.ai = new ChaseAI(c, { bailAt: type === 'swat' ? 20 : 15 }); c.lightsOn = true; c.siren = true; c.crew = type === 'swat' ? 4 : 2;
    return c;
  },
  /* parked cars fill the nearest empty spots, at most 18 at a time */
  parkedTick(P, maxN = 4) {
    let have = 0;
    for (const s of this.spots) {
      if (!s.car) continue;
      const c = s.car, d = Math.hypot(s.x - P.x, s.z - P.z);
      if (d > 85 && !c.touched && !c.driver && Math.hypot(c.pos.x - s.x, c.pos.z - s.z) < 2) { Traffic.remove(c); continue; }
      have++;
    }
    const room = Math.min(maxN, 18 - have); if (room <= 0) return;
    const near = [];
    for (const s of this.spots) { if (s.car || s.used) continue; const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < 62) near.push([d, s]); }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, s] of near.slice(0, room)) {
      const r = Math.random(), type = s.type || (s.types ? pick(s.types) : r < 0.56 ? 'compact' : r < 0.82 ? 'suv' : r < 0.9 && s.kind !== 'street' ? 'truck' : 'moto');
      const fam = s.fixed && s.type === 'compact';
      s.car = Traffic.add(new Car(type, { x: s.x, z: s.z, yaw: s.yaw, color: s.color, driver: null, spot: s, locked: fam ? false : undefined }));
      if (fam) s.car.family = true;
    }
  },
  spawner(dt) {
    this.spT -= dt; if (this.spT > 0) return; this.spT = 0.5;
    const P = this.pos(), S = Wanted.stars;
    let peds = 0, cops = 0;
    for (const e of Enemies.list.slice()) {
      const d = Math.hypot(e.pos.x - P.x, e.pos.z - P.z);
      e.root.visible = d < (e.ow === 'ped' ? 70 : 115);
      if (e.dead) continue;
      if (e.ow === 'ped') { if (e.clerk || e.shopper) { if (d > 95) { if (e.shop && e.shop.clerk === e) e.shop.clerk = null; Enemies.remove(e); } continue; } if (d > 95) { Enemies.remove(e); continue; } peds++; }
      else if (e.ow === 'cop') { if (d > (S ? 140 : 100)) { Enemies.remove(e); continue; } cops++; }
      else if (e.ow === 'assassin' && d > 150) Enemies.remove(e);
    }
    if (peds < (S >= 3 ? 7 : 12)) this.spawnPed(P);
    // every shop near you has someone on shift (a clerk who was killed is replaced after a while)
    for (const sh of this.W.shops || []) {
      const d = Math.hypot(sh.center.x - P.x, sh.center.z - P.z);
      if (sh.regLooted && this.t - sh.robbedT > 150) sh.regLooted = false;
      if (sh.clerk && (sh.clerk.dead || !Enemies.list.includes(sh.clerk))) { if (sh.clerk.dead && !sh.goneT) sh.goneT = this.t; if (!Enemies.list.includes(sh.clerk)) sh.clerk = null; }
      if (sh.clerk || d > 75 || (sh.goneT && this.t - sh.goneT < 90)) continue;
      sh.goneT = 0;
      const c = Enemies.add(new Ped(sh.clerkPos.clone(), { clerk: true, yaw: sh.clerkYaw }));
      c.money = 0; c.shop = sh; sh.clerk = c;
      if (!sh.owson && sh.kind !== 'jewelry' && Math.random() < 0.5 && typeof CityLife !== 'undefined') CityLife.addShopper(sh);
    }
    // cops on foot
    this.copT -= 0.5;
    const wantCops = [2, 3, 4, 6, 8, 10][S];
    if (cops < wantCops && this.copT <= 0) {
      const type = S <= 2 ? 'cop' : S === 3 ? pick(['cop', 'cop', 'swatp', 'dea']) : pick(['swatp', 'swatp', 'dea', 'cop']);
      this.spawnCop(P, S ? 45 : 50, S ? 75 : 95, type, { near: S ? Wanted.lastKnown : null });
      this.copT = S ? (S >= 4 ? 1.5 : 2.5) : 8;
    }
    // traffic and parked cars
    let ai = 0; const removeIf = [];
    for (const c of Traffic.cars) {
      if (c === this.car) continue;
      const d = Math.hypot(c.pos.x - P.x, c.pos.z - P.z);
      c.root.visible = d < 190;
      if (c.ai instanceof TrafficAI && !c.police) { if (d > 165) removeIf.push(c); else ai++; }
      else if (c.ai instanceof ChaseAI) { if (d > 220 || (!S && d > 120)) removeIf.push(c); }
      else if (!c.spot && d > (c.wreck ? 130 : 160)) removeIf.push(c);
      else if (c.police && c.ai instanceof TrafficAI && d > 170) removeIf.push(c);
    }
    for (const c of removeIf) Traffic.remove(c);
    if (ai < (S >= 3 ? 8 : 13)) this.spawnTraffic(P, 60, 150);
    if (!S && !Traffic.cars.some(c => c.police && c.driver === 'cop' && !c.wreck) && Math.random() < 0.05) this.spawnTraffic(P, 70, 150, 'cruiser', 'cop');
    this.parkedTick(P);
    // police units on wheels
    this.carT -= 0.5;
    const chase = Traffic.cars.filter(c => c.ai instanceof ChaseAI && !c.wreck);
    const wantCars = [0, 1, 2, 3, 3, 4][S];
    if (chase.length < wantCars && this.carT <= 0) {
      const hasVan = chase.some(c => c.type === 'van'), hasSwat = chase.some(c => c.type === 'swat');
      this.spawnChase(S >= 4 && !hasSwat ? 'swat' : S >= 3 && !hasVan ? 'van' : 'cruiser');
      this.carT = S >= 4 ? 3 : 5;
    }
    if (S >= 4 && !this.heli) this.spawnHeli();
  },

  /* ================= the HPD chopper ================= */
  spawnHeli() {
    const P = this.pos(), h = makeHelicopter();
    // repaint the Howler chopper as HPD Air One, and reuse the scene's spotlight (adding a light recompiles every shader)
    const lab = Tex._c.ow_hpd || (Tex._c.ow_hpd = Tex.label('HPD AIR ONE', { size: 56, color: '#14213d', font: "'Dela Gothic One', sans-serif" }));
    h.group.traverse(o => {
      if (!o.isMesh) return; const m = o.material;
      if (m.isMeshBasicMaterial && m.map && o.geometry.type === 'PlaneGeometry') { o.geometry.dispose(); o.geometry = new THREE.PlaneGeometry(2.7, 2.7 / lab.aspect); m.map = lab; }
      else if (m.color && m.color.getHexString() === 'b3201b') m.color.set('#3a7bff');
      else if (m.color && m.color.getHexString() === '1c2330') m.color.set('#e9e9ec');
    });
    h.group.remove(h.light, h.light.target); h.light = this.heliLight;
    h.group.position.set(P.x + 140, 70, P.z - 140); this.W.scene.add(h.group);
    this.heli = Object.assign(h, { alive: true, hp: 1600, pos: h.group.position, ang: Math.random() * TAU, seeT: 0, sees: false, shootT: 3, vy: 0, leaving: false });
    UI.toast('HPD Air One is overhead.', 'red', 2600);
    this.rotorSound(true);
  },
  heliHit(dmg) {
    const H = this.heli; if (!H || !H.alive) return;
    H.hp -= dmg; HUD.hitmark(H.hp <= 0);
    if (H.hp <= 0) { H.alive = false; H.vy = 0; FX.explosion(H.pos.clone(), 6); Sfx.boom(H.pos); UI.toast('You brought down the chopper!', 'gold', 2600); this.crime('copkill', { copVictim: true }); this.rotorSound(false); }
  },
  heliUpdate(dt) {
    const H = this.heli, L = this.heliLight;
    if (!H || !H.alive || H.leaving) L.intensity = 0;
    if (!H) return;
    const g = H.group;
    if (!H.alive) {
      H.vy -= 9.8 * dt; H.pos.y += H.vy * dt; g.rotation.y += dt * 4; g.rotation.z = Math.min(0.8, g.rotation.z + dt * 0.5);
      if ((H.smokeT = (H.smokeT || 0) - dt) <= 0) { H.smokeT = 0.08; FX.puff(H.pos.clone(), '#2a2725', 2, 1.6); }
      if (H.pos.y < 1) { FX.explosion(V3(H.pos.x, 1.5, H.pos.z), 8); Sfx.boom(H.pos); this.blast(V3(H.pos.x, 1, H.pos.z), 8, 300, true, null); g.parent && g.parent.remove(g); this.heli = null; }
      return;
    }
    H.rotor.rotation.y += dt * 32; H.tailRotor.rotation.x += dt * 44;
    if (H.leaving) {
      H.pos.y += dt * 8; H.pos.x += dt * 22; H.pos.z -= dt * 22;
      if (H.pos.distanceTo(this.pos()) > 320) { g.parent && g.parent.remove(g); this.heli = null; this.rotorSound(false); }
      return;
    }
    const tgt = Wanted.searching ? Wanted.lastKnown : this.pos();
    H.ang += dt * 0.22;
    const want = V3(tgt.x + Math.cos(H.ang) * 30, 34, tgt.z + Math.sin(H.ang) * 30);
    H.pos.lerp(want, 1 - Math.exp(-0.7 * dt));
    g.rotation.y = dampAngle(g.rotation.y, Math.atan2(tgt.x - H.pos.x, tgt.z - H.pos.z), 2, dt); g.rotation.z = Math.sin(this.t * 0.7) * 0.05;
    L.intensity = 3; L.position.set(H.pos.x, H.pos.y - 1.2, H.pos.z);
    L.target.position.set(tgt.x + Math.sin(this.t * 0.9) * 2, 0, tgt.z + Math.cos(this.t * 0.7) * 2); L.target.updateMatrixWorld();
    H.seeT -= dt;
    if (H.seeT <= 0) { H.seeT = 0.5; const d = H.pos.distanceTo(this.pos()); H.sees = d < 130 && losClear(H.pos.clone().add(V3(0, -1.6, 0)), this.playerHead()); if (H.sees && Wanted.stars) Wanted.spot(); }
    if (H.sees && Wanted.stars >= 4 && !this.downing && (H.shootT -= dt) <= 0) {
      H.shootT = rand(1.5, 2.6);
      const from = H.pos.clone().add(V3(0, -1.2, 0)), to = this.playerHead(), hit = Math.random() < 0.55;
      FX.tracer(from, hit ? to : to.clone().add(V3(rand(-2, 2), rand(-0.5, 0.5), rand(-2, 2))), '#ffcf8a'); Sfx.shot('revolver', from);
      if (hit) Combat.hurtTarget({ pos: Player.pos, local: true }, rand(6, 10), from);
    }
  },
  /* ================= Howler's Stand users (4+ stars) ================= */
  auraTex() { return Tex._c.ow_aura || (Tex._c.ow_aura = Tex.make(128, 128, (g, w, hh) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.35, 'rgba(200,140,255,.45)'); gr.addColorStop(1, 'rgba(120,40,200,0)'); g.clearRect(0, 0, w, hh); g.fillStyle = gr; g.fillRect(0, 0, w, hh); }, { repeat: false })); },
  assassins(dt) {
    const S = Wanted.stars;
    this.asT -= dt;
    let n = 0;
    for (const e of Enemies.list) {
      if (e.ow !== 'assassin') continue;
      if (e.aura) { e.aura.material.opacity = e.dead ? Math.max(0, e.aura.material.opacity - dt) : 0.45 + Math.sin(this.t * 6 + e.id) * 0.2; e.aura.scale.set(2.2 + Math.sin(this.t * 4) * 0.15, 2.9, 1); }
      if (e.dead) continue; n++;
      // a Stand-powered dash when you're out of reach
      const d = e.pos.distanceTo(Player.pos);
      if ((e.dashT = (e.dashT || 3) - dt) <= 0 && d > 9 && d < 50 && !this.car) {
        e.dashT = rand(3.5, 5.5); const dir = Player.pos.clone().sub(e.pos); dir.y = 0; dir.normalize();
        const from = e.chestPos(); e.pos.addScaledVector(dir, Math.min(7, d - 3)); const bx = Phys.boxes(); Phys.resolve(e, bx); Phys.resolve(e, bx);
        FX.tracer(from, e.chestPos(), '#c9a6ff'); FX.ring(e.pos.clone(), '#b26bff', 2, 0.4); Sfx.whoosh();
        if (Math.random() < 0.4) FX.text(e.headPos().add(V3(0, 0.5, 0)), 'ゴゴゴ', '#c9a6ff', 0.4, 1);
      }
    }
    if (S >= 4 && n < (S === 5 ? 2 : 1) && this.asT <= 0) {
      this.asT = 22;
      const s = this.ringPoint(this.pos(), 30, 55); if (!s) return;
      const e = Enemies.add(new Enemy('brawler', V3(s.x, OAHU.SLAB, s.z), { hpMul: 2.8, dmgMul: 2.3, speedMul: 1.4, showBar: true }));
      e.ow = 'assassin';
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.auraTex(), color: '#b26bff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
      aura.position.y = 1.1; aura.scale.set(2.2, 2.9, 1); e.root.add(aura); e.aura = aura;
      FX.text(e.headPos().add(V3(0, 0.6, 0)), 'ゴゴゴゴ', '#c9a6ff', 0.5, 1.6);
    }
  },
  /* ================= roadblocks with spike strips (3+ stars, while you drive) ================= */
  roadblockTick(dt) {
    const P = this.pos();
    for (let i = this.roadblocks.length - 1; i >= 0; i--) {
      const rb = this.roadblocks[i]; rb.t += dt;
      if (Math.hypot(rb.x - P.x, rb.z - P.z) > 180 || rb.t > 150) { rb.mesh.parent && rb.mesh.parent.remove(rb.mesh); for (const c of rb.cars) if (!c.disposed && c !== this.car) Traffic.remove(c); this.roadblocks.splice(i, 1); }
    }
    this.rbT -= dt;
    if (Wanted.stars >= 3 && this.car && this.rbT <= 0 && this.roadblocks.length < 2) { this.rbT = 24; this.roadblock(); }
  },
  roadblock() {
    const c = this.car, W = this.W, f = c.fwd();
    let best = null, bd = 1e9;
    for (const e of W.net.edges) { const t = clamp(((c.pos.x - e.a.x) * (e.b.x - e.a.x) + (c.pos.z - e.a.z) * (e.b.z - e.a.z)) / (e.len * e.len), 0, 1); const d = Math.hypot(c.pos.x - lerp(e.a.x, e.b.x, t), c.pos.z - lerp(e.a.z, e.b.z, t)); if (d < bd) { bd = d; best = e; } }
    if (!best || bd > 8) { this.rbT = 4; return; }
    const ux = (best.b.x - best.a.x) / best.len, uz = (best.b.z - best.a.z) / best.len, sgn = (ux * f.x + uz * f.z) >= 0 ? 1 : -1;
    let edge = best, node = sgn > 0 ? best.b : best.a, dist = Math.hypot(node.x - c.pos.x, node.z - c.pos.z);
    for (let k = 0; k < 3 && dist < 55; k++) { const nx = node.edges.find(e => e !== edge && e.axis === edge.axis); if (!nx) break; edge = nx; node = nx.a === node ? nx.b : nx.a; dist = Math.hypot(node.x - c.pos.x, node.z - c.pos.z); }
    if (dist < 45 || dist > 175) { this.rbT = 4; return; }
    const vx = edge.axis === 'ew' ? Math.sign(c.pos.x - node.x) : 0, vz = edge.axis === 'ns' ? Math.sign(c.pos.z - node.z) : 0;
    const bx = node.x + vx * 13, bz = node.z + vz * 13, px = -vz, pz = vx;
    const rb = { x: bx, z: bz, sx: bx + vx * 7, sz: bz + vz * 7, axis: edge.axis, cars: [], t: 0 };
    for (const s of [-1, 1]) {
      const car = Traffic.add(new Car('cruiser', { x: bx + px * s * 2.7, z: bz + pz * s * 2.7, yaw: Math.atan2(px, pz) + s * 0.35, driver: null, locked: false }));
      car.lightsOn = true; car.touched = false; rb.cars.push(car);
    }
    // the strip: a dark band with rows of spikes
    const g = new THREE.Group(), base = MAT.std('#1a1a1a', 0.6, 0.4), spike = MAT.std('#9aa0a6', 0.3, 0.9);
    mesh(new THREE.BoxGeometry(11, 0.05, 0.4), base, g, 0, 0.03, 0);
    const sg = new THREE.ConeGeometry(0.04, 0.12, 5);
    for (let i = 0; i < 22; i++) mesh(sg, spike, g, -5.25 + i * 0.5, 0.1, (i % 2 ? 0.1 : -0.1));
    g.position.set(rb.sx, 0.01, rb.sz); g.rotation.y = edge.axis === 'ns' ? 0 : Math.PI / 2; W.scene.add(g); rb.mesh = g;
    for (let i = 0; i < 3; i++) Enemies.add(new Cop(Wanted.stars >= 4 ? 'swatp' : 'cop', V3(bx - vx * 2.5 + px * rand(-4, 4), 0, bz - vz * 2.5 + pz * rand(-4, 4)), { yaw: Math.atan2(vx, vz), lethal: true, alert: true }));
    this.roadblocks.push(rb);
    UI.toast(`Roadblock ahead on ${ROAD_FULL[edge.name] || edge.name}!`, 'red', 3000);
  },

  /* ================= doors ================= */
  doorsUpdate(dt) {
    for (const D of this.W.doors) {
      if (D.swing) {
        // shop doors swing away from whoever walks through, then fall shut behind them
        const P = Player.pos, px = P.x - D.x, pz = P.z - D.z;
        let want = 0;
        if (!this.car && Math.abs(px) < 2.0 && Math.abs(pz) < 2.3 && Math.abs(P.y - D.leaf.position.y) < 2) want = Math.abs(D.k) > 0.12 ? Math.sign(D.k) : (pz * D.din < 0 ? 1 : -1);
        else for (const e of Enemies.list) if (!e.dead && Math.abs(e.pos.x - D.x) < 1.1 && Math.abs(e.pos.z - D.z) < 1.4) { want = Math.abs(D.k) > 0.12 ? Math.sign(D.k) : ((e.pos.z - D.z) * D.din < 0 ? 1 : -1); break; }
        const was = Math.abs(D.k);
        D.k = damp(D.k, want, want ? 8 : 3.4, dt);
        D.leaf.rotation.y = D.k * 1.45 * D.hs;
        if (was < 0.08 && Math.abs(D.k) >= 0.08 && D.leaf.position.distanceTo(P) < 12) { Sfx.tone({ freq: 1568, type: 'sine', gain: 0.05, dur: 0.5 }); Sfx.tone({ freq: 1245, type: 'sine', gain: 0.04, dur: 0.6, delay: 0.12 }); }
        if (Math.abs(D.k) > 0.3) { D.box.min.set(1e6, 1e6, 1e6); D.box.max.set(1e6, 1e6, 1e6); } else D.box.copy(D.box0);
        continue;
      }
      if (D.auto) {
        let near = Math.hypot(Player.pos.x - D.x, Player.pos.z - D.z) < 3.4;
        if (!near) for (const e of Enemies.list) if (!e.dead && Math.abs(e.pos.x - D.x) < 3 && Math.abs(e.pos.z - D.z) < 3) { near = true; break; }
        D.k = damp(D.k, near ? 1 : 0, 6, dt);
        D.panels[0].position.x = D.base[0] - D.k * 1.55; D.panels[1].position.x = D.base[1] + D.k * 1.55;
      } else {
        D.k = damp(D.k, D.open ? 1 : 0, 5, dt);
        D.hinge.rotation.y = D.k * 1.55;
        D.led.material.color.set(D.open ? '#30ff60' : '#ff3030');
      }
      const open = D.k > 0.6;
      if (open) { D.box.min.set(1e6, 1e6, 1e6); D.box.max.set(1e6, 1e6, 1e6); } else D.box.copy(D.box0);
    }
  },
  /* ================= the safehouse ================= */
  safehouse(dt) {
    const z = this.W.safeZone, P = Player.pos, inside = !this.car && P.x > z.x0 && P.x < z.x1 && P.z > z.z0 && P.z < z.z1;
    if (!inside) { this.inSafe = false; this.safeUsed = false; this.safeWarn = false; return; }
    if (!this.inSafe) this.inSafe = true;
    if (this.safeUsed || !Wanted.stars) return;
    const unseen = Wanted.seenT > 1.2;
    if (Wanted.stars <= 3 && unseen) { this.safeUsed = true; Wanted.clear('You slipped into IKO IKO. The cops drive right past.'); }
    else if (Wanted.stars >= 4 && Wanted.searching) { this.safeUsed = true; Wanted.drop(3, 'IKO IKO hides you. Three stars cleared.'); }
    else if (!this.safeWarn) { this.safeWarn = true; UI.toast(Wanted.stars >= 4 ? 'They saw you go in. Break line of sight first.' : "They saw you go in! Lose them, then come back.", '', 2600); }
  },
  disguise(cost, n, label, failCrime = 'disguise') {
    if (Wanted.stars && Wanted.seenT < 1.2) { this.crime(failCrime); UI.toast('A cop watched you do that. Nice try.', 'red', 2400); return; }
    if (!this.spend(cost)) return;
    Sfx.whoosh();
    if (Wanted.stars) Wanted.drop(n, `${label}: ${Math.min(n, Wanted.stars)} star${Math.min(n, Wanted.stars) > 1 ? 's' : ''} dropped.`);
    else UI.toast(`${label}. Looking fresh.`, 'gold', 2200);
  },

  /* ================= E: talk, buy, steal, rob ================= */
  intOption(it) {
    const S = Wanted.stars, at = V3(it.x, it.y, it.z);
    if (it.opt) return it.opt(it, at);
    switch (it.id) {
      case 'garage': return S ? { id: 'garage', text: 'Lose the cops before you head back to the garage', dim: true } : { id: 'garage', text: 'Camera feed: back to the garage', fn: () => this.leave() };
      case 'safe': return { id: 'safe', text: this.safeCd > this.t ? 'The safe is empty for now' : 'Open the hidden safe (heal and restock)', dim: this.safeCd > this.t, hold: 1.0, at, fn: () => { this.safeCd = this.t + 60; Player.hp = Player.maxHp; Player.armor = Player.maxArmor; if (Player.gun) { Player.gun.mag = Player.gun.def.mag; Player.gun.reserve = Player.gun.def.reserve; } Sfx.reload(); UI.toast('First aid and fresh mags. Meryl keeps a well-stocked safe.', 'gold', 2400); } };
      case 'keypad': { const D = this.W.doors.find(d => d.id === 'office'); return { id: 'keypad', text: D.open ? 'Lock the office' : 'Punch in the code', hold: 0.7, at, fn: () => { D.open = !D.open; Sfx.blip(880); Sfx.blip(1100); } }; }
      case 'outfit': return { id: 'outfit' + it.x, text: `Change your outfit ($100)${S ? ` · drops ${Math.min(2, S)} star${S > 1 ? 's' : ''}` : ''}`, hold: 1.6, at, fn: () => this.disguise(100, 2, 'New outfit') };
      case 'meryl': return { id: 'meryl', text: 'Talk to Meryl', fn: () => this.talkMeryl() };
      case 'shopReg': return this.shopRegOpt(it, at);
      case 'shopCase': return this.shopCaseOpt(it, at);
      case 'disguise': return { id: 'disguise', text: `Grab a cap and shades ($60)${S ? ' · drops 1 star' : ''}`, hold: 1.2, at, fn: () => this.disguise(60, 1, 'Cap and shades') };
      case 'rest': return { id: 'rest', text: "Crash on Jodio's bed (heal)", hold: 1.8, at, fn: () => { if (Wanted.stars) { UI.toast("You can't sleep with sirens outside.", '', 2000); return; } Player.hp = Player.maxHp; Player.armor = Player.maxArmor; UI.toast('A quick nap. Jodio will never know.', 'gold', 2200); } };
    }
    return null;
  },
  /* ================= shops: buy at the counter, or take what's in it ================= */
  shopRegOpt(it, at) {
    const sh = it.shop, cl = sh.clerk, v = sh.KD.svc, S = Wanted.stars, id = 'reg' + sh.id;
    const serving = cl && !cl.dead && !cl.kd && cl.ps === 'clerk' && !cl._puz && cl.pos.distanceTo(sh.clerkPos) < 2.2;
    if (serving) {
      if (!v) return { id, text: `${sh.name}: point a gun at the clerk to rob the place`, dim: true };
      const tail = v.disguise && S ? ` · drops ${Math.min(v.disguise, S)} star${Math.min(v.disguise, S) > 1 ? 's' : ''}` : '';
      return { id, text: v.text + tail, hold: v.disguise ? 1.2 : 0, at, fn: () => this.buyAt(sh, v) };
    }
    if (sh.regLooted && this.t - sh.robbedT < 150) return { id, text: 'The register is empty', dim: true };
    if (cl && !cl.dead && cl.ps === 'hands') return null;   // they're already emptying it for you
    return { id, text: 'Smash the register open', hold: 1.6, at, fn: () => this.smashRegister(sh) };
  },
  shopCaseOpt(it, at) {
    const c = it.c, sh = it.shop, id = 'case' + sh.id + '_' + c.i;
    if (c.looted) return { id, text: 'Smashed and empty', dim: true };
    return { id, text: sh.kind === 'jewelry' ? 'Smash the case and grab the jewelry' : 'Smash the case and grab what you can', hold: 1.1, at, fn: () => this.smashCase(sh, c) };
  },
  buyAt(sh, v) {
    if (v.disguise) { this.disguise(v.cost, v.disguise, v.label); return; }
    if (v.ammo && !Player.gun) { UI.toast("You don't have a gun to load.", '', 2000); return; }
    if (!this.spend(v.cost)) return;
    if (v.heal) Player.heal(v.heal);
    if (v.ammo) { const g = Player.gun; g.reserve = Math.min(Math.round(g.def.reserve * 1.5), g.reserve + g.def.mag * 2); Sfx.reload(); }
    if (v.arcade) {
      const r = Math.random();
      UI.toast(r < 0.3 ? 'NEW HIGH SCORE. Your initials go up on the board.' : r < 0.7 ? 'Game over on level 3. One more?' : 'You lose to a ten-year-old. Brutal.', 'gold', 2400);
    } else UI.toast(v.msg || 'Mahalo!', 'gold', 2200);
    if (sh.clerk && typeof StreetLife !== 'undefined') StreetLife.say(sh.clerk, pick(['Mahalo!', 'Come again!', 'Shoots, enjoy!', 'Have a good one!']), 'chat', 1.8);
  },
  silentAlarm(sh, delay = 5.5) {
    this.later(delay, () => {
      if (!sh.clerk || sh.clerk.dead) return;
      Wanted.add(Wanted.stars >= 2 ? 10 : Math.max(1, Wanted.TH[1] - Wanted.heat), 'Silent alarm at ' + sh.name, { seen: false, pos: sh.clerkPos.clone() });
    });
  },
  smashRegister(sh) {
    const K = sh.KD, n = Math.round(rand(K.till[0], K.till[1]) * 0.75);
    sh.regLooted = true; sh.robbedT = this.t;
    Sfx.punch(sh.reg); Sfx.cash(); FX.particles(sh.reg.clone(), 8, FX.geo.chunk, FX.mat('#2a2a2a'), 2.4, 0.7, 9.8);
    this.pay(n); UI.toast(`You pry the register open: ${fmtMoney(n)}.`, 'gold', 2400);
    FX.text(sh.reg.clone().add(V3(0, 0.45, 0)), '$' + n, '#9be08f', 0.4);
    this.crime('robbery', { pos: sh.reg.clone() });
    if (sh.clerk && !sh.clerk.dead) { sh.clerk.cower(10); this.silentAlarm(sh, 4); }
  },
  smashCase(sh, c) {
    c.looted = true; c.smashed = true;
    const n = Math.round(sh.kind === 'jewelry' ? rand(220, 480) : rand(90, 240));
    FX.shards(c.p.clone().add(V3(0, 0.15, 0)), 18); Sfx.glass(c.p); Sfx.cash();
    // the glass top is gone: a dark, cracked lid stands in for it
    if (!this._crackMat) this._crackMat = new THREE.MeshBasicMaterial({ map: Tex.make(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(230,240,245,0.85)'; g.lineWidth = 2; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(w / 2, h / 2); let x = w / 2, y = h / 2; const a = k / 14 * TAU + rand(-0.2, 0.2); for (let s = 0; s < 6; s++) { x += Math.cos(a + rand(-0.4, 0.4)) * 26; y += Math.sin(a + rand(-0.4, 0.4)) * 26; g.lineTo(x, y); } g.stroke(); } }), transparent: true, depthWrite: false });
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(c.sx - 0.06, c.sz - 0.06), this._crackMat); lid.rotation.x = -Math.PI / 2; lid.position.set(c.p.x, c.p.y + 0.115, c.p.z); this.W.scene.add(lid);
    // and the goods are gone: bare velvet over the display
    if (!this._velMat) this._velMat = new THREE.MeshStandardMaterial({ color: '#2a1420', roughness: 0.95 });
    const bare = new THREE.Mesh(new THREE.PlaneGeometry(c.sx - 0.1, c.sz - 0.1), this._velMat); bare.rotation.x = -Math.PI / 2; bare.position.set(c.p.x, c.p.y - 0.055, c.p.z); this.W.scene.add(bare);
    (this._lids || (this._lids = [])).push(lid, bare);
    this.pay(n); UI.toast(`Smash and grab: ${fmtMoney(n)}.`, 'gold', 2200);
    FX.text(c.p.clone().add(V3(0, 0.6, 0)), '$' + n, '#9be08f', 0.38);
    this.crime('robbery', { pos: c.p.clone() });
    if (sh.clerk && !sh.clerk.dead && sh.clerk.ps !== 'hands') { sh.clerk.cower(10); if (!c.alarmed) { c.alarmed = true; this.silentAlarm(sh, 5); } }
  },
  talkMeryl() {
    const lines = Wanted.stars
      ? ['Are those SIRENS? Lose them first. I mean it.', 'You brought HPD to my street? Out the back, now.']
      : ['The safe behind the painting has first aid and ammo. Help yourself. Don\'t make it a habit.', 'If HPD has your description, change at the racks. A new outfit does wonders.', 'Owson down the road keeps a silent alarm under the counter. Just so you know.', 'Spikes on King Street again. Drive like you have somewhere to be.', 'The camera feed by the counter goes straight back to the garage.'];
    UI.dlg.say('Meryl Mei Qi', pick(lines), { pitch: 290, auto: 3200 }).then(() => UI.dlg.hide());
  },
  nearCar() {
    let best = null, bd = 1e9;
    for (const c of Traffic.cars) {
      if (c.wreck || c.disposed || c === this.car) continue;
      if ((c.pos.x - Player.pos.x) ** 2 + (c.pos.z - Player.pos.z) ** 2 > 64) continue;
      const l = c.local(Player.pos), ex = Math.max(0, Math.abs(l.x) - c.T.w / 2), ez = Math.max(0, Math.abs(l.z) - c.T.len / 2), d = Math.hypot(ex, ez);
      if (d < 1.4 && d < bd) { bd = d; best = { c, l }; }
    }
    return best;
  },
  footOptions() {
    const P = Player.pos, W = this.W;
    let best = null, bd = 1e9;
    for (const it of W.ints) {
      if (it.car) continue;
      for (const q of it.alt ? [it, it.alt] : [it]) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < it.r && Math.abs(it.y - (P.y + 1)) < 2.4 && d < bd) { bd = d; best = it; } }
    }
    if (best) { const o = this.intOption(best); if (o) return o; }
    if (StandCtl.id === 'smooth') for (const e of Enemies.list) if (e.ow === 'ped' && !e.dead && e.ps === 'call' && e.pos.distanceTo(P) < 9) return { id: 'scr' + e.id, text: 'Scramble their call (Smooth Operators)', fn: () => { e.ps = 'walk'; this.callStopped(e, 'scramble'); e.panic(P, { force: true }); FX.ring(e.pos.clone(), '#f4c63a', 1.6, 0.5); Sfx.blip(1400); } };
    for (const e of Enemies.list) if (e.ow === 'ped' && !e.dead && !e.clerk && e.ps === 'hands' && e.money > 0 && e.pos.distanceTo(P) < 3) return { id: 'mug' + e.id, text: 'Take their wallet', fn: () => this.mug(e) };
    const nc = this.nearCar();
    if (nc) {
      const { c, l } = nc, rear = l.z < -c.T.len / 2 + 0.7;
      if (rear && c.trunk && !c.driver && c.speed < 1) return { id: 'trunk' + c.id, text: c.T.bike ? 'Rummage through the saddlebags' : 'Pop the trunk', hold: 1.2, at: c.toWorld(0, -c.T.len / 2, 0.9), fn: () => this.trunk(c) };
      if (c.speed < 3) {
        if (c.driver === 'ai' || c.driver === 'cop') return { id: 'jack' + c.id, text: Player.slot === 1 ? 'Carjack at gunpoint' : 'Pull the driver out', fn: () => this.jack(c) };
        if (!c.driver) {
          if (c.locked && !c.family) {
            if (StandCtl.id === 'smooth') return { id: 'slide' + c.id, text: 'Smooth Operators: slide the lock', fn: () => { c.locked = false; FX.ring(c.toWorld(c.T.w / 2, 0, 0.2), '#f4c63a', 1.4, 0.4); Sfx.blip(1300); this.crime(c.police ? 'cruiser' : 'lockpick', { stand: true }); this.enterCar(c); } };
            return { id: 'pick' + c.id, text: c.police ? 'Jimmy the cruiser door' : 'Pick the lock', hold: c.police ? 3 : 2.2, at: c.toWorld(c.T.w / 2, 0.3, 1.0), fn: () => { c.locked = false; if (!c.police) this.crime('lockpick'); this.enterCar(c); } };
          }
          return { id: 'in' + c.id, text: `Get in · ${c.T.name}`, fn: () => this.enterCar(c) };
        }
      }
    }
    for (const e of Enemies.list) if (e.ow === 'ped' && !e.dead && !e.clerk && !e.picked && (e.ps === 'walk' || e.ps === 'idle') && e.pos.distanceTo(P) < 1.7) return { id: 'pp' + e.id, text: 'Pickpocket', hold: 0.9, at: e.chestPos(), fn: () => this.pickpocket(e) };
    return null;
  },
  carOptions() {
    const c = this.car, z = this.W.plateZone;
    if (c.pos.x > z.x0 && c.pos.x < z.x1 && c.pos.z > z.z0 && c.pos.z < z.z1) {
      if (c.speed > 1.5) return { id: 'platesSlow', text: 'Stop in the bay to swap the plates', dim: true };
      return { id: 'plates', text: `Swap the plates ($150)${Wanted.stars ? ` · drops ${Wanted.stars <= 3 ? Math.min(2, Wanted.stars) : 1} star${Wanted.stars > 1 ? 's' : ''}` : ''}`, hold: 2.0, at: V3(c.pos.x, c.y + 1.4, c.pos.z), fn: () => this.disguise(150, Wanted.stars <= 3 ? 2 : 1, 'New plates', 'forgery') };
    }
    return null;
  },
  interactUpdate(dt) {
    this.carIntOpt = null;
    if (!Player.enabled || this.downing || UI.menuOpen) { if (!this.rob || this.rob.paid) HUD.interact(null); return; }
    const opt = this.car ? this.carOptions() : this.footOptions();
    if (this.car) this.carIntOpt = opt && !opt.dim ? opt : null;
    if (!opt) { this.holdK = 0; this.holdId = null; if (!this.rob || this.rob.paid || this.rob.clerk.dead) HUD.interact(null); return; }
    if (opt.id !== this.holdId) { this.holdId = opt.id; this.holdK = 0; }
    if (opt.hold && !opt.dim) {
      if (Input.held('KeyE')) { this.holdK += dt / opt.hold; if (this.holdK >= 1) { this.holdK = 0; HUD.interactPop(); this.holdId = null; opt.fn(); return; } }
      else this.holdK = Math.max(0, this.holdK - dt * 2);
      HUD.interact(opt.text, this.holdK, 'E', false, opt.at);
    } else {
      HUD.interact(opt.text, null, opt.dim ? '' : 'E', !!opt.dim, null);
      if (!opt.dim && Input.pressed('KeyE') && opt.fn) opt.fn();
    }
  },
  trunk(c) {
    c.trunk = false; c.touched = true;
    if (c.locked && !c.family) this.crime('lockpick');
    const r = Math.random(), where = c.T.bike ? 'saddlebags' : 'trunk';
    if (r < 0.45) { const n = Math.round(rand(40, c.type === 'suv' ? 600 : 300)); this.pay(n); UI.toast(`Found ${fmtMoney(n)} in the ${where}.`, 'gold', 2200); }
    else if (r < 0.68 && Player.gun) { Player.gun.reserve = Math.min(Math.round(Player.gun.def.reserve * 1.5), Player.gun.reserve + Player.gun.def.mag * 2); Sfx.reload(); UI.toast('Found a box of ammo.', 'gold', 2000); }
    else if (r < 0.8) { Player.heal(40); UI.toast('Found a first aid kit. +40 health', 'gold', 2000); }
    else UI.toast(pick(['Just gym clothes and a boogie board.', 'Empty, apart from sand.', 'A cooler full of melted ice.', 'Beach chairs. Nothing worth taking.', 'A box of Hawaiian Sun cans. Warm.']), '', 2400);
  },
  jack(c) {
    const gun = Player.slot === 1, p = c.toWorld(c.T.w / 2 + 0.7, 0.2, 0); p.y = c.y;
    if (c.driver === 'cop') { Enemies.add(new Cop('cop', p, { yaw: c.yaw, lethal: true, alert: true })); this.crime('cruiser', { copVictim: true }); }
    else { const v = Enemies.add(new Ped(p, { yaw: c.yaw + Math.PI / 2, seed: c.seed })); v.panic(Player.pos, { force: true }); this.crime(gun ? 'gunjack' : 'carjack', { victim: v, victimCalls: true }); }
    Sfx.punch(p); c.vel.set(0, 0, 0); c.vf = 0;
    this.enterCar(c);
  },

  /* ================= busted and wasted ================= */
  onPlayerDown() { this.down('wasted'); },
  async down(kind) {
    if (this.downing) return; this.downing = true;
    // knocked out by someone in your party: a friendly fight, so no hospital bill
    const ko = kind === 'wasted' && typeof Coop !== 'undefined' ? Coop.takeKO() : null;
    Player.downed = true; StandCtl.desummon(true); HUD.interact(null); this.arrestK = 0;
    if (this.car) { this.car.driver = null; this.car.box.noBullet = false; if (this.car.setRider) this.car.setRider(null); this.car = null; Player.camLock = false; OWHud.driving(null); }
    OWHud.big(kind, ko ? `${ko.n} took you out. Friendly fight: no bill` : kind === 'wasted' ? 'Hospital bill: $200' : 'Fine: $300');
    if (kind === 'wasted') { Sfx.tone({ freq: 220, to: 55, type: 'sawtooth', gain: 0.12, dur: 1.6 }); }
    else { [0, 0.25, 0.5].forEach(d => { Sfx.tone({ freq: 880, type: 'square', gain: 0.05, dur: 0.12, delay: d }); Sfx.tone({ freq: 660, type: 'square', gain: 0.05, dur: 0.12, delay: d + 0.12 }); }); }
    Player.enabled = false;
    await wait(2600);
    if (Game.mode !== this) return;
    await UI.fade(true, 700);
    OWHud.big(null);
    const fee = ko ? 0 : kind === 'wasted' ? 200 : 300;
    if (!Admin.on) { Save.data.money = Math.max(0, Save.data.money - fee); Save.write(); }
    Wanted.clear();
    for (const e of Enemies.list.slice()) if (e.ow === 'cop' || e.ow === 'assassin') Enemies.remove(e);
    for (const c of Traffic.cars.slice()) if (c.ai instanceof ChaseAI) Traffic.remove(c);
    if (this.heli) { this.heli.group.parent && this.heli.group.parent.remove(this.heli.group); this.heli = null; this.rotorSound(false); }
    for (const rb of this.roadblocks) { rb.mesh.parent && rb.mesh.parent.remove(rb.mesh); for (const c of rb.cars) if (!c.disposed) Traffic.remove(c); }
    this.roadblocks = []; this.rob = null;
    Player.reset(this.W.respawn, this.W.respawnYaw); Player.hp = Player.maxHp; Player.armor = Player.maxArmor; Player.downed = false;
    R.setFov(this.fov);
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: !!StandCtl.id }); HUD.hotbar();
    await UI.fade(false, 600);
    UI.toast(ko ? `Patched up at the Kalihi clinic. ${ko.n} owes you a rematch.` : kind === 'wasted' ? (Admin.on ? 'Patched up at the Kalihi clinic.' : 'Patched up at the Kalihi clinic. Hospital bill: $200.') : (Admin.on ? 'Released from HPD custody.' : 'Released from HPD custody with a $300 fine.'), '', 3200);
    this.downing = false;
    Player.enabled = Input.locked;
    if (!Input.locked) Game.pause();
  },

  /* ================= sound: engine, sirens, rotor ================= */
  sound(on) {
    const A = Sfx.ctx; if (!A) return;
    if (!on) { for (const k of ['eng', 'sir', 'rot']) if (this[k]) { try { this[k].stop(); } catch (e) { } this[k] = null; } return; }
  },
  loop(make) { const A = Sfx.ctx; if (!A) return null; return make(A); },
  audio(dt) {
    const A = Sfx.ctx; if (!A) return;
    // engine
    if (this.car && !this.car.wreck) {
      if (!this.eng) this.eng = this.loop(A => { const o = A.createOscillator(); o.type = 'sawtooth'; const o2 = A.createOscillator(); o2.type = 'square'; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = A.createGain(); g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(Sfx.master); o.start(); o2.start(); return { o, o2, g, f, stop() { o.stop(); o2.stop(); } }; });
      const c = this.car, base = c.T.bike ? 70 : c.T.mass > 2 ? 38 : 48, fr = base + c.speed * (c.T.bike ? 5 : 3.2) + Math.max(0, this.thr || 0) * 14;
      this.eng.o.frequency.setTargetAtTime(fr, A.currentTime, 0.05); this.eng.o2.frequency.setTargetAtTime(fr * 0.5, A.currentTime, 0.05);
      this.eng.g.gain.setTargetAtTime(0.022 + Math.abs(this.thr || 0) * 0.012, A.currentTime, 0.08);
    } else if (this.eng) { const e = this.eng; this.eng = null; e.g.gain.setTargetAtTime(0, A.currentTime, 0.05); setTimeout(() => { try { e.stop(); } catch (x) { } }, 300); }
    // sirens: one wailing voice, as loud as the nearest unit
    let sg = 0; const P = this.pos();
    for (const c of Traffic.cars) if (c.siren && !c.wreck) { const d = Math.hypot(c.pos.x - P.x, c.pos.z - P.z); sg = Math.max(sg, clamp(1 - d / 150, 0, 1)); }
    if (sg > 0 && !this.sir) this.sir = this.loop(A => { const o = A.createOscillator(); o.type = 'square'; const l = A.createOscillator(); l.frequency.value = 0.35; const lg = A.createGain(); lg.gain.value = 320; l.connect(lg); lg.connect(o.frequency); o.frequency.value = 980; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.8; const g = A.createGain(); g.gain.value = 0; o.connect(f); f.connect(g); g.connect(Sfx.master); o.start(); l.start(); return { g, stop() { o.stop(); l.stop(); } }; });
    if (this.sir) { this.sir.g.gain.setTargetAtTime(sg * sg * 0.018, A.currentTime, 0.2); if (sg === 0 && Wanted.stars === 0) { const s = this.sir; this.sir = null; s.g.gain.setTargetAtTime(0, A.currentTime, 0.2); setTimeout(() => { try { s.stop(); } catch (x) { } }, 600); } }
    if (this.rot && this.heli) { const d = this.heli.pos.distanceTo(R.camera.position); this.rot.g.gain.setTargetAtTime(clamp(1 - d / 220, 0, 1) * 0.12, A.currentTime, 0.2); }
  },
  rotorSound(on) {
    const A = Sfx.ctx; if (!A) return;
    if (on && !this.rot) this.rot = this.loop(A => { const src = A.createBufferSource(); src.buffer = Sfx.noiseBuf; src.loop = true; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; const am = A.createGain(); am.gain.value = 0.5; const l = A.createOscillator(); l.frequency.value = 17; const lg = A.createGain(); lg.gain.value = 0.5; l.connect(lg); lg.connect(am.gain); const g = A.createGain(); g.gain.value = 0; src.connect(f); f.connect(am); am.connect(g); g.connect(Sfx.master); src.start(); l.start(); return { g, stop() { src.stop(); l.stop(); } }; });
    else if (!on && this.rot) { const r = this.rot; this.rot = null; r.g.gain.setTargetAtTime(0, A.currentTime, 0.3); setTimeout(() => { try { r.stop(); } catch (x) { } }, 900); }
  }
};
const OW = OpenWorld;

/* ---------------- hooks: the garage's camera wall, the pause menu, party heists ---------------- */
Menus.cctv = function () {
  const row = (k, v) => [h('div', {}, k), h('div', {}, v)];
  UI.openMenu({
    who: 'Camera feeds', sub: 'IKO IKO Boutique · Kalihi', quote: "Meryl's cameras watch the boutique. Walk out the front door and Kalihi is yours: no bystanders to babysit, nobody telling you what to do.", render: (b) => {
      b.append(h('div', { class: 'kv', style: 'grid-template-columns:150px 1fr;max-width:600px' },
        ...row('WASD · Shift', 'Walk · run'), ...row('1 / 2', 'Gun / fists'), ...row('R', 'Summon or dismiss your Stand (M1 / Q / F)'), ...row('E', 'Get in cars, open trunks, talk, buy, pick pockets'),
        ...row('In a car', 'W/S drive · A/D steer · Space handbrake · H horn · E get out'), ...row('Aim at people', 'They put their hands up. Aim at any shop clerk to rob the register; hold E at the counter to smash it or the cases')));
      b.append(h('div', { class: 'muted', style: 'font-size:13px;margin-top:12px;max-width:600px;line-height:1.5' },
        'You bring your own loadout, but no masks and no casing moves. Crimes earn wanted stars (up to five). Witnesses call 911: you have five seconds to scare them, knock the phone away or scramble it with Smooth Operators. Break line of sight to start a search. Change outfits at IKO IKO or Owson, swap plates at the body shop, or slip back into IKO IKO unseen to lose the heat.'));
      b.append(h('button', { class: 'btn gold', style: 'margin-top:16px', onclick: () => { Hub.exit(); OpenWorld.enter(); } }, 'Head out into Oahu'));
    }
  }).state.id = 'cctv';
};
{
  const _open = Hub.open;
  Hub.open = function (id) {
    if (id === 'cctv') { Sfx.click(); this.setHover(null); Menus.cctv(); return; }
    return _open.call(this, id);
  };
  const _pause = Game.pause;
  Game.pause = function () {
    _pause.call(this);
    if (this.mode !== OpenWorld) return;
    const win = $('#pause .win'); if (!win) return;
    win.append(h('button', { class: 'btn', onclick: () => { $('#pause').hidden = true; OpenWorld.leave(); } }, 'Back to the garage'));
  };
  // a party leader can start a heist while you're out in Oahu
  const _hs = Game.onHeistStart;
  Game.onHeistStart = function (m) {
    if (this.state === 'open' && OpenWorld.active) {
      const d = m.data || {};
      if (m.sameTab || !Net.party || m.peer !== Net.party.leader) return;
      if (!HEIST_BY_ID[d.h] || !DIFFS[d.d] || !Array.isArray(d.members) || !d.members.includes(Net.myPeer)) return;
      $('#pause').hidden = true; OpenWorld.exit(); this.state = 'hub';
    }
    return _hs.call(this, m);
  };
}
