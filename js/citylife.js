'use strict';
/* =========================================================
   citylife.js — the street reacts properly.
   - Stand moves (Hustle's grab, combos, throws, slams...) land
     on everyday people and police the same way they land on
     heist guards: the Stand's pose system drives the body.
   - Nobody can see a Stand. A Stand attack looks like something
     invisible did it, so people stop and stare instead of
     running from you or calling it in (unless you're holding a gun).
   - Walk into someone and they tell you off; sprint into them
     and they go over (streetlife.js handles the sprint).
   - Where a bullet lands matters: head, chest, arm or leg.
   - Shoppers browse inside the walk-in shops, clerks greet you,
     and one warm light follows you between shop interiors.
   ========================================================= */
const CL_LINES = {
  puzzled: ['Huh? What was that?', 'Did you see that?!', 'Who did that?!', 'Chee, chicken skin...', 'Ho, what just happened?', 'Must be the night marchers...', 'Brah... ghosts?'],
  puzzledKill: ['He just dropped!', 'Somebody call an ambulance!', 'Nobody even touched him!', 'Ho... is he okay?!'],
  victim: ['Ow! What the heck?!', 'Something wen hit me!', 'Who did that?!', 'Ho! What was that?!', 'Get off me! ...What?'],
  cop: ['Did anybody see that?', 'What in the...', 'HPD! Who did that?!'],
  bump: ['Hey! Watch it!', 'Eh, watch where you going!', 'Excuse you!', 'Ho, careful brah!', "Hey! I'm walking here!", 'Rude, brah.'],
  bumpCop: ['Watch it, pal.', 'Easy there.', 'Mind yourself.'],
  leg: ['My leg! Agh!', "I'm hit! My leg!", 'Aaah, my leg!'],
  arm: ["My arm! I can't hold the phone!", 'Agh, my arm!', "I can't move my arm!"],
  chest: ["Ugh... I'm hit...", 'Help... somebody...', 'Agh, my chest!'],
  hello: ['Aloha! Let me know if you need anything.', 'Howzit! Come in, come in.', 'Hi! Take your time.', 'Welcome in!']
};

const CityLife = {
  calmStates: { walk: 1, idle: 1, clerk: 1, chat: 1, argue: 1, watch: 1 },

  standHit(kind) { return kind === 'stand' || (typeof StandCtl !== 'undefined' && StandCtl.summoned && kind !== 'bullet' && kind !== 'car' && kind !== 'boom'); },
  posed(e) { const x = e.sx; return !!(x && ((x.pose && x.pose !== P_RISE) || x.rag)); },

  /* ---------- nobody can see a Stand ---------- */
  puzzle(e, at, kill, force, victim) {
    if (!e || e.dead || e.kd || e.remote || this.posed(e)) return;
    if (e.ow === 'cop') { if (Wanted.stars) return; }
    else if (e.ow === 'ped') {
      if (!this.calmStates[e.ps] && !(force && (e.ps === 'flee' || e.ps === 'walk'))) return;
      if (typeof StreetLife !== 'undefined' && StreetLife.social[e.ps]) StreetLife.endSocial(e);
      if (e.ps === 'flee' || e.ps === 'chat' || e.ps === 'argue' || e.ps === 'watch') e.calm();
      e.pendingCall = null;
    } else return;
    const fresh = !e._puz;
    const look = at ? at.clone() : e.pos.clone();
    if (victim) { const a = rand(-Math.PI, Math.PI); look.set(e.pos.x + Math.sin(a) * 3, e.pos.y, e.pos.z + Math.cos(a) * 3); }
    e._puz = { t: 0, dur: victim ? rand(3.5, 5) : rand(3, 5.5), at: look, ph: rand(0, TAU), kill: !!kill, victim: !!victim };
    if (fresh && (victim || Math.random() < 0.55) && typeof StreetLife !== 'undefined') {
      const lines = e.ow === 'cop' ? CL_LINES.cop : victim ? CL_LINES.victim : kill ? CL_LINES.puzzledKill : CL_LINES.puzzled;
      OpenWorld.later(victim ? 0.15 : rand(0.25, 0.9), () => { if (e._puz && !e.dead) StreetLife.say(e, pick(lines), e.ow === 'cop' ? 'cop' : 'shout', 2.2); });
    }
  },

  /* ---------- bumping into people ---------- */
  bump(e, nx, nz) {
    const OW = OpenWorld;
    if (e.dead || e.kd || this.posed(e) || e._puz || e._clutch || (e._bumpT || 0) > OW.t) return;
    e._bumpT = OW.t + 4;
    e._bump = { t: 0, dur: 0.85, face: Math.atan2(Player.pos.x - e.pos.x, Player.pos.z - e.pos.z) };
    e.vel.x += nx * 1.5; e.vel.z += nz * 1.5;
    if (typeof StreetLife !== 'undefined') StreetLife.say(e, pick(e.ow === 'cop' ? CL_LINES.bumpCop : CL_LINES.bump), e.ow === 'cop' ? 'cop' : 'argue', 2);
    const k = Sfx.distGain(e.pos); if (k > 0.05) Sfx.noise({ type: 'lowpass', freq: 520, gain: 0.2 * k, dur: 0.08 });
  },

  /* ---------- where the bullet went ---------- */
  partOf(e, o) {
    if (o.head) return 'head';
    const r = Combat._lastRay;
    if (!r || r.enemy !== e || !r.point) return 'chest';
    const p = r.point, y = p.y - e.pos.y, L = e.hum.legLen || 0.9;
    if (y > 1.47) return 'head';
    const dx = p.x - e.pos.x, dz = p.z - e.pos.z, lat = dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw);   // + is their left
    if (y < L * 0.97) return lat >= 0 ? 'legL' : 'legR';
    if (Math.abs(lat) > 0.18 * ((e.hum.cfg && e.hum.cfg.bulk) || 1)) return lat >= 0 ? 'armL' : 'armR';
    return 'chest';
  },
  wound(e, part, o) {
    const W = e.wound || (e.wound = { leg: 0, arm: 0, chest: false });
    const say = (lines, p = 0.75) => { if (Math.random() < p && typeof StreetLife !== 'undefined') OpenWorld.later(0.25, () => { if (!e.dead && !e.kd) StreetLife.say(e, pick(lines), e.ow === 'cop' ? 'cop' : 'argue', 1.9); }); };
    if (part === 'legL' || part === 'legR') {
      W.leg = part === 'legL' ? 1 : -1; e.limp = W.leg;
      if (e.ow === 'cop') e.speedMul = Math.min(e.speedMul || 1, 0.55);
      say(CL_LINES.leg);
    } else if (part === 'armL' || part === 'armR') {
      W.arm = part === 'armL' ? 1 : -1; e.noPhone = true;
      if (e.ow === 'ped') say(CL_LINES.arm, 0.85);
    } else if (part === 'chest') {
      W.chest = true;
      const dir = o.dir ? V3(o.dir.x, 0, o.dir.z) : V3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
      e._clutch = { t: 0, dur: e.ow === 'cop' ? 0.45 : 0.7, dir };
      if (e.ow === 'ped') say(CL_LINES.chest, 0.6);
    }
  },

  /* ---------- per-person behaviour that replaces a normal step ---------- */
  stand(e, dt, face, mx = 0, mz = 0, sp = 0) {
    owCommon(e, dt); if (e.stateT != null) e.stateT += dt;
    const s = owSteer(e, mx, mz, sp, dt, face);
    if (e.ow === 'cop') e.state = 0;
    e.anim(dt, s); e.place(); if (e.drawCall) e.drawCall();
    return true;
  },
  special(e, dt) {
    if (e._clutch) return this.clutchTick(e, dt);
    if (e._puz) {
      if ((e.ow === 'cop' && Wanted.stars) || (e.ow === 'ped' && !this.calmStates[e.ps] && e.ps !== 'walk')) e._puz = null;
      else return this.puzTick(e, dt);
    }
    if (e._bump && e._bump.t < 0.7) { e._bump.t += dt; return this.stand(e, dt, e._bump.face); }
    if (e.shopper && e.ow === 'ped') return this.shopTick(e, dt);
    return false;
  },
  puzTick(e, dt) {
    const z = e._puz; z.t += dt;
    if (z.t > z.dur) { e._puz = null; if (e.ps === 'clerk' || e.clerk) e.calm(); return false; }
    const base = Math.atan2(z.at.x - e.pos.x, z.at.z - e.pos.z);
    const face = base + (z.t > 0.9 ? Math.sin((z.t - 0.9) * 1.4 + z.ph) * (z.victim ? 1.6 : 0.9) : 0);
    return this.stand(e, dt, face);
  },
  clutchTick(e, dt) {
    const c = e._clutch; c.t += dt;
    if (c.t < c.dur) return this.stand(e, dt, null);
    e._clutch = null;
    // then a coin flip: go down for a few seconds and limp off after, or just limp off
    if (!e.limp) e.limp = Math.random() < 0.5 ? 1 : -1;
    if (e.ow === 'ped') {
      if (Math.random() < 0.5) e.knockDown(c.dir, 2.4, { dur: 4, up: 0.3, from: Player.pos.clone(), flee: true });
      else e.panic(Player.pos, { force: true });
    } else {
      e.speedMul = Math.min(e.speedMul || 1, 0.6);
      if (Math.random() < 0.5) e.knockDown(c.dir, 2.4, { dur: 2.6, up: 0.3 });
    }
    return false;
  },
  shopTick(e, dt) {
    const sh = e.shop; if (!sh) { e.shopper = false; return false; }
    const P = e.pos, I = sh.inside, inside = P.x > I.x0 && P.x < I.x1 && P.z > I.z0 && P.z < I.z1;
    if (e.ps === 'flee') {
      if (!inside) { e.shopper = false; e._exit = 0; return false; }
      // out through the door first, then run
      const g = (e._exit || 0) === 0 ? sh.doorIn : sh.doorOut, dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz) || 1;
      if (d < 0.7 && !e._exit) e._exit = 1;
      return this.stand(e, dt, null, dx / d, dz / d, 3.6);
    }
    if (e.ps !== 'walk' && e.ps !== 'idle') return false;
    if (!e._goal || (e._browseT -= dt) <= 0) { e._goal = sh.spot(); e._browseT = rand(5, 11); e._lookYaw = rand(-Math.PI, Math.PI); }
    const dx = e._goal.x - P.x, dz = e._goal.z - P.z, d = Math.hypot(dx, dz);
    if (d > 0.6 && !(e.stuckT > 1.2)) return this.stand(e, dt, null, dx / d, dz / d, 0.85);
    return this.stand(e, dt, e._lookYaw);
  },
  addShopper(sh) {
    const p = sh.doorIn.clone(); p.x += rand(-0.4, 0.4);
    const v = Enemies.add(new Ped(p, { yaw: rand(-Math.PI, Math.PI) }));
    v.shopper = true; v.shop = sh; v.set('idle'); v.idleFor = 1e9; v._goal = sh.spot(); v._browseT = rand(3, 7);
    return v;
  },

  /* ---------- body language: wounds, puzzlement, a stagger when bumped ---------- */
  pose(e, dt, speed) {
    const J = e.hum.j, W = e.wound;
    if (e._puz) {
      const z = e._puz, k = clamp(z.t / 0.3, 0, 1) * clamp((z.dur - z.t) / 0.4, 0, 1), sw = Math.sin(z.t * 1.6 + z.ph);
      if (z.victim && z.t < 1.2) {
        // hands up by the face, flinching from whatever that was
        const f = 1 - clamp((z.t - 0.8) / 0.4, 0, 1);
        J.shL.rotation.set(-2.0 * f, 0, 0.3 * f); J.elL.rotation.set(-1.6 * f, 0, 0); J.shR.rotation.set(-2.0 * f, 0, -0.3 * f); J.elR.rotation.set(-1.6 * f, 0, 0); J.spine.rotation.x -= 0.12 * f;
      } else {
        // palms out: "what was that?"
        J.shL.rotation.set(-0.4 * k, 0, 0.55 * k); J.elL.rotation.set(-1.2 * k, 0, 0); J.shR.rotation.set(-0.4 * k, 0, -0.55 * k); J.elR.rotation.set(-1.2 * k, 0, 0);
        if (J.handL) J.handL.rotation.set(0, 0.8 * k, 0); if (J.handR) J.handR.rotation.set(0, -0.8 * k, 0);
      }
      J.head.rotation.y += sw * 0.5 * k; J.head.rotation.z += 0.1 * k * sw;
    }
    if (e._bump) {
      const b = e._bump, k = Math.sin(clamp(b.t / b.dur, 0, 1) * Math.PI);
      J.spine.rotation.x -= 0.22 * k; J.head.rotation.x -= 0.1 * k; J.shL.rotation.z += 0.35 * k; J.shR.rotation.z -= 0.35 * k;
    }
    if (!W && !e.limp) return;
    const moving = clamp(speed / 1.0, 0, 1), ph = Math.sin(e.walkPh || 0);
    if (e.limp) {
      // the hurt leg barely swings and the body dips when weight goes on it
      const s = e.limp, kL = s > 0 ? 'L' : 'R';
      J['hip' + kL].rotation.x *= 0.35; J['knee' + kL].rotation.x *= 0.4;
      const dip = Math.max(0, -ph * s);
      J.hips.position.y -= dip * 0.06 * moving; J.spine.rotation.z += s * (0.05 + 0.12 * dip * moving);
    }
    // police keep their gun arms; only the gait and a brief clutch show on them
    if (e.ow === 'cop') { if (e._clutch) { J.shR.rotation.set(-0.85, 0, 0.5); J.elR.rotation.set(-1.85, 0, 0); J.shL.rotation.set(-0.85, 0, -0.5); J.elL.rotation.set(-1.85, 0, 0); J.spine.rotation.x += 0.35; } return; }
    if (W && W.leg && !W.chest) {
      const s = W.leg, kL = s > 0 ? 'L' : 'R';
      J['sh' + kL].rotation.set(-0.35, 0, -s * 0.06); J['el' + kL].rotation.set(-0.55, 0, 0); J.spine.rotation.x += 0.2;   // a hand pressed on the thigh
    }
    if (W && W.arm) {
      const s = W.arm, kH = s > 0 ? 'L' : 'R', kG = s > 0 ? 'R' : 'L';
      J['sh' + kH].rotation.set(0.12, 0, s * 0.08); J['el' + kH].rotation.set(-0.2, 0, 0);                                     // the hurt arm hangs
      if (!W.chest && !W.leg) { J['sh' + kG].rotation.set(-0.75, 0, s * 0.62); J['el' + kG].rotation.set(-1.55, 0, 0); }       // the good hand holds it
    }
    if (W && W.chest) {
      const both = !!e._clutch;
      J.shR.rotation.set(-0.85, 0, 0.5); J.elR.rotation.set(-1.85, 0, 0);
      if (both || !W.arm) { if (both) { J.shL.rotation.set(-0.85, 0, -0.5); J.elL.rotation.set(-1.85, 0, 0); } }
      J.spine.rotation.x += both ? 0.4 : 0.22; J.head.rotation.x += 0.15;
      if (both) J.hips.position.y -= 0.04;
    }
  },

  /* ---------- per frame ---------- */
  tick(dt) {
    const W = World.cur, OW = OpenWorld;
    if (!W || !W.shops) return;
    // one warm light follows you into whichever shop you're in or at
    const P = Player.pos;
    let best = null, bd = 1e9;
    for (const sh of W.shops) {
      if (!sh.lamp) continue;
      const I = sh.inside, dx = Math.max(I.x0 - P.x, 0, P.x - I.x1), dz = Math.max(I.z0 - P.z, 0, P.z - I.z1), d = Math.hypot(dx, dz);
      if (d < bd) { bd = d; best = sh; }
    }
    const L = W.shopLight;
    if (L) {
      const want = best && bd < 6 && !OW.car ? 1.5 * clamp(1 - bd / 6, 0, 1) : 0;
      if (best && best !== this._lit) { if (L.intensity < 0.05) { L.position.copy(best.lamp); this._lit = best; } }
      L.intensity = damp(L.intensity, this._lit === best ? want : 0, 6, dt);
    }
    // the clerk says hello when you walk in
    const inShop = best && bd === 0 ? best : null;
    if (inShop && inShop !== this._in) {
      const c = inShop.clerk;
      if (c && !c.dead && c.ps === 'clerk' && !c._puz && Player.slot !== 1 && typeof StreetLife !== 'undefined' && (OW.t - (inShop._helloT || -99)) > 30) { inShop._helloT = OW.t; StreetLife.say(c, pick(CL_LINES.hello), 'chat', 2.4); }
    }
    this._in = inShop;
  }
};

/* ---------------- wiring ---------------- */
(function hookCityLife() {
  // the last ray the player fired, so a hit knows where on the body it landed
  const rc0 = Combat.raycast;
  Combat.raycast = function (o, d, maxD) { const r = rc0.call(this, o, d, maxD); this._lastRay = r; return r; };
  const dmg0 = Combat.damageEnemy;
  Combat.damageEnemy = function (e, d, o = {}) {
    if (e && !e.dead && !e.remote && o.kind === 'bullet' && (e.ow === 'ped' || e.ow === 'cop') && Game.mode === OpenWorld) {
      const part = CityLife.partOf(e, o);
      e._hitPart = part;
      if (part === 'head') { d = Math.max(d, e.hp + 50); o.head = true; }     // a shot to the head is the end of it
    }
    return dmg0.call(this, e, d, o);
  };

  for (const C of [Ped, Cop]) {
    const up0 = C.prototype.update;
    C.prototype.update = function (dt, targets) {
      if (this.remote) return up0.call(this, dt, targets);
      if (this.dead) { this._puz = null; this._clutch = null; this._bump = null; return up0.call(this, dt, targets); }
      const x = this.sx;
      if (x && (x.pose || x.rag)) {
        // a Stand has hold of them: its pose system drives the body, exactly like it does for heist guards
        if (this.kd) { this.kd = null; this.hum.resetPose(); }
        this._puz = null; this._clutch = null; this._bump = null;
        if (this.sprite) this.sprite.visible = false; if (this.hum.phone) this.hum.phone.visible = false;
        if (this.ow === 'ped' && this.ps === 'call') { OpenWorld.callStopped(this, 'smash'); this.ps = 'walk'; }
        if (typeof StreetLife !== 'undefined') { StreetLife.clearBubble(this); StreetLife.release(this); if (this.fight && !this.fight.done) StreetLife.endFight(this.fight, null, null); }
        if (x.pose !== P_RISE) this._wasPosed = true;
        Enemy.prototype.update.call(this, dt, targets);
        return;
      }
      if (this.state === 4 && this.stun <= 0) this.state = 0;
      if (this._wasPosed) {
        // the Stand let go: they have no idea what just happened to them
        this._wasPosed = false; this.stun = 0;
        if (!this.kd) CityLife.puzzle(this, this.pos.clone(), false, true, true);
      }
      if (x) { ES.pre(this, x, dt); if (this.dead) return; }
      if (x) x._ext = true;
      try {
        if (!(this.kd || this.stun > 0 || Game.mode !== OpenWorld) && CityLife.special(this, dt)) { /* handled */ }
        else up0.call(this, dt, targets);
      } finally { if (x) x._ext = false; }
      if (x && !this.dead) ES.after(this, x, dt);
      if (this._bump) {
        const b = this._bump; if (b.t >= 0.7) b.t += dt;
        if (b.t > b.dur) this._bump = null;
      }
    };
    // nothing knocks a person flat while a Stand is holding them
    const kd0 = C.prototype.knockDown;
    C.prototype.knockDown = function (dir, force, o) { if (CityLife.posed(this)) return; return kd0.call(this, dir, force, o); };
    // after a Stand put them on the floor, they get up puzzled rather than running
    const kdu0 = C.prototype.kdUpdate;
    C.prototype.kdUpdate = function (dt) { const K = this.kd; kdu0.call(this, dt); if (K && !this.kd && K.puzzle && !this.dead) { if (this.ps === 'flee') this.calm(); CityLife.puzzle(this, this.pos.clone(), false, true, true); } };
  }

  // people: no panicking at a Stand nobody can see, and wounds where the bullet went
  const panic0 = Ped.prototype.panic;
  Ped.prototype.panic = function (from, o) { if (this._noPanic) return; return panic0.call(this, from, o); };
  const call0 = Ped.prototype.startCall;
  Ped.prototype.startCall = function (crime) {
    if (this.noPhone) { if (typeof StreetLife !== 'undefined' && !this._noPhoneSaid) { this._noPhoneSaid = true; StreetLife.say(this, "I can't even hold my phone!", 'argue', 2); } return false; }
    return call0.call(this, crime);
  };
  const pedHit = Ped.prototype.hit;
  Ped.prototype.hit = function (d, o = {}) {
    const kind = this._hitKind, part = this._hitPart; this._hitPart = null;
    const sh = !this.dead && o.byMe !== false && kind !== 'bullet' && CityLife.standHit(kind) && Player.slot !== 1 && !OpenWorld.car;
    if (sh) this._noPanic = true;
    try { pedHit.call(this, d, o); } finally { this._noPanic = false; }
    if (this.dead) return;
    if (sh) {
      if (this.kd) { this.kd.flee = false; this.kd.puzzle = true; }
      else if (!CityLife.posed(this)) { if (this.ps === 'flee') this.calm(); CityLife.puzzle(this, this.pos.clone(), false, true, true); }
      return;
    }
    if (part && part !== 'head') CityLife.wound(this, part, o);
  };
  const copHit = Cop.prototype.hit;
  Cop.prototype.hit = function (d, o = {}) {
    const part = this._hitPart; this._hitPart = null;
    copHit.call(this, d, o);
    if (!this.dead && part && part !== 'head') CityLife.wound(this, part, o);
  };
  const pa0 = Ped.prototype.anim;
  Ped.prototype.anim = function (dt, speed) { pa0.call(this, dt, speed); if (!this.kd && this.state !== 4) CityLife.pose(this, dt, speed); };
  const ca0 = Cop.prototype.anim;
  Cop.prototype.anim = function (dt, speed) { ca0.call(this, dt, speed); if (!this.kd && this.state !== 4) CityLife.pose(this, dt, speed); };

  // anyone hurt limps
  const steer0 = owSteer;
  owSteer = function (e, mx, mz, speed, dt, face) { return steer0(e, mx, mz, e.limp ? speed * 0.42 : speed, dt, face); };

  // per frame
  const slu0 = StreetLife.update;
  StreetLife.update = function (dt) { slu0.call(this, dt); CityLife.tick(dt); };
})();
