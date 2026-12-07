'use strict';
/* =========================================================
   stealth.js — security cameras that lock on, crouching (C),
   vision cones while crouched, and extra cameras in every heist.

   Cameras: seeing you is fine, but a camera that spots you locks on
   and follows you for 5 seconds (or until you get out of its sight).
   Seeing you commit a crime (trespassing, carrying loot, breaking
   glass, grabbing loot, wearing a mask) sounds the alarm at once.
   Each player's game checks the cameras for that player; the host
   raises the alarm.
   ========================================================= */
const STEALTH = {
  CAM_RANGE: 14, CAM_RANGE_CR: 9, CAM_DOT: 0.74, CAM_LOCK: 5, CAM_COOL: 4, CRIME_WINDOW: 1.2,
  GUARD_RANGE: 16, GUARD_RANGE_CR: 10, GUARD_DOT: 0.5,
  CROUCH_EYE: 1.02, CROUCH_SPEED: 0.55, CROUCH_HEAD: 0.95
};
const STEALTH_CSS = `
#crouchVig{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:4;background:radial-gradient(ellipse at center,transparent 38%,rgba(0,0,0,.28) 66%,rgba(0,0,0,.72) 100%)}
#crouchVig .lb{position:absolute;left:50%;bottom:118px;transform:translateX(-50%);font:700 11px Nunito,Arial,sans-serif;letter-spacing:.18em;color:rgba(255,255,255,.7);text-shadow:0 1px 3px #000}
#camWarn{position:fixed;left:50%;top:118px;transform:translateX(-50%);pointer-events:none;display:none;align-items:center;gap:8px;padding:6px 12px;border-radius:8px;background:rgba(20,0,0,.62);border:1px solid rgba(255,70,60,.6);font:800 12px Nunito,Arial,sans-serif;letter-spacing:.12em;color:#ffd5d0;z-index:6}
#camWarn i{width:9px;height:9px;border-radius:50%;background:#ff3b30;box-shadow:0 0 8px #ff3b30}
#camWarn.on{display:flex}
`;

/* ---------------- extra cameras ---------------- */
function stealthCamMesh(W, x, y, z, yaw, sweep, ceil) {
  const S = W.scene, black = MAT.std('#141414', 0.6), body = MAT.std('#e8e6e0', 0.5);
  const g = grp(S, x, y, z);
  const stemH = Math.max(0.22, ceil - y);
  mesh(new THREE.BoxGeometry(0.05, stemH, 0.05), black, g, 0, stemH / 2, 0);
  mesh(new THREE.BoxGeometry(0.16, 0.03, 0.16), black, g, 0, stemH, 0);
  const head = grp(g, 0, 0, 0); head.rotation.order = 'YXZ';
  mesh(new THREE.BoxGeometry(0.15, 0.13, 0.3), body, head, 0, 0, 0.12);
  const lens = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), black, head, 0, 0, 0.28); lens.rotation.x = Math.PI / 2;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false }));
  led.position.set(0.05, 0.05, 0.2); head.add(led);
  W.cams.push({ i: W.cams.length, g, head, led, pos: V3(x, y, z), yaw, curYaw: yaw, sweep, sus: 0, extra: true });
}
function stealthExtraCams(W, seed) {
  const b = W.b, L = W.layout; if (!b || !L) return;
  const FH = b.FH, rr = mulberry32((seed ^ 0xca3e5) >>> 0);
  const inBox = (x, y, z) => W.boxes.some(bx => x > bx.min.x - 0.12 && x < bx.max.x + 0.12 && z > bx.min.z - 0.12 && z < bx.max.z + 0.12 && y > bx.min.y - 0.05 && y < bx.max.y + 0.05);
  const near = (x, y, z) => W.cams.some(c => Math.abs(c.pos.y - y) < 1.5 && Math.hypot(c.pos.x - x, c.pos.z - z) < 5);
  const tryRoom = (f, x0, x1, z0, z1) => {
    if (x1 - x0 < 3.5 || z1 - z0 < 3.5) return false;
    const y = f * FH + 2.9, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (near(cx, y, cz)) return false;
    const corners = [[x0 + 0.45, z0 + 0.45], [x1 - 0.45, z0 + 0.45], [x0 + 0.45, z1 - 0.45], [x1 - 0.45, z1 - 0.45]];
    const start = (rr() * 4) | 0;
    for (let k = 0; k < 4; k++) {
      const [x, z] = corners[(start + k) % 4];
      if (inBox(x, y, z) || inBox(x, y - 0.4, z) || near(x, y, z)) continue;
      stealthCamMesh(W, x, y, z, Math.atan2(cx - x, cz - z), 0.5 + rr() * 0.2, f * FH + FH - 0.24);
      return true;
    }
    return false;
  };
  // restricted rooms first: most get a camera
  let n = 0;
  const zones = W.zones.slice().sort((a, b2) => (b2.x1 - b2.x0) * (b2.z1 - b2.z0) - (a.x1 - a.x0) * (a.z1 - a.z0));
  for (const z of zones) { if (n >= 6) break; if (rr() < 0.72 && tryRoom(z.f, z.x0, z.x1, z.z0, z.z1)) n++; }
  // and one or two public rooms, where a camera only watches
  let p = 0;
  const pub = (L.pub || []).slice();
  for (let i = pub.length - 1; i > 0; i--) { const j = (rr() * (i + 1)) | 0; [pub[i], pub[j]] = [pub[j], pub[i]]; }
  for (const key of pub) {
    if (p >= 2) break;
    const [f, c] = String(key).split(':').map(Number); if (!isFinite(f) || !isFinite(c)) continue;
    const col = c % b.cols, row = (c / b.cols) | 0, x0 = b.x0 + col * b.RS, z0 = row * b.RS;
    if (tryRoom(f, x0, x0 + b.RS, z0, z0 + b.RS)) p++;
  }
}
{
  const _bhm = buildHeistMap;
  buildHeistMap = function (def, seed) {
    const W = _bhm.call(this, def, seed);
    try { stealthExtraCams(W, seed); } catch (e) { console.warn('extra cameras', e); }
    return W;
  };
}

/* ---------------- crouching ---------------- */
const Crouch = {
  on: false, k: 0, _upd: false, _ui: null, told: false,
  ui() {
    if (this._ui) return this._ui;
    const st = document.createElement('style'); st.textContent = STEALTH_CSS; document.head.append(st);
    const vig = h('div', { id: 'crouchVig' }, h('div', { class: 'lb' }, 'CROUCHED · SILENT STEPS'));
    const cam = h('div', { id: 'camWarn' }, h('i'), h('span', {}, ''));
    document.body.append(vig, cam);
    return (this._ui = { vig, cam, camT: cam.querySelector('span') });
  },
  set(v, quiet) {
    v = !!v; if (v === this.on) return;
    this.on = v;
    if (!quiet) Sfx.noise({ type: 'lowpass', freq: v ? 500 : 700, gain: 0.07, dur: 0.1 });
    if (v && !this.told && Heist.active && !quiet) { this.told = true; UI.toast('Crouching: silent footsteps and harder to spot. You can see where guards and cameras are looking. C to stand.', 'gold', 4200); }
  },
  frame(dt) {
    this.k = damp(this.k, this.on ? 1 : 0, 10, dt);
    const u = this.ui();
    const show = this.k > 0.01 && Player.enabled && !Player.out;
    u.vig.style.opacity = show ? this.k.toFixed(3) : 0;
  }
};
{
  const _pu = Player.update;
  Player.update = function (dt) {
    const can = this.enabled && this.canMove && !this.out && !this.downed && !this.camLock && !UI.menuOpen;
    if (can && Input.pressed('KeyC')) Crouch.set(!Crouch.on);
    if (Crouch.on && (!this.enabled || this.downed || this.out || this.sprint || (can && Input.pressed('Space')))) Crouch.set(false);
    const sm = this.speedMul, eye = this.eye;
    const sm2 = Crouch.on ? sm * STEALTH.CROUCH_SPEED : sm, eye2 = eye - (1.62 - STEALTH.CROUCH_EYE) * Crouch.k;
    this.speedMul = sm2; this.eye = eye2; Crouch._upd = true;
    try { return _pu.call(this, dt); }
    finally {
      Crouch._upd = false;
      if (this.speedMul === sm2) this.speedMul = sm;
      if (this.eye === eye2) this.eye = eye;
    }
  };
  const _reset = Player.reset;
  Player.reset = function (...a) { Crouch.set(false, true); Crouch.k = 0; return _reset.apply(this, a); };
  const _step = Sfx.step;
  Sfx.step = function (...a) { if (Crouch.on && Crouch._upd) return; return _step.apply(this, a); };
}
/* flags the host reads for every player: crouching, and the admin "no detection" boost */
{
  const _lf = SK.localFlags, _rf = SK.remoteFlags, _pr = SK.presence;
  SK.localFlags = function () { return Object.assign(_lf.call(this), { cr: Crouch.on, nd: !!(typeof AdminFx !== 'undefined' && AdminFx.on && AdminFx.nodetect) }); };
  SK.remoteFlags = function (rp) { const X = (rp && rp.X) || {}; return Object.assign(_rf.call(this, rp || {}), { cr: !!X.cr, nd: !!X.nd }); };
  SK.presence = function () {
    const X = _pr.call(this);
    if (Crouch.on) X.cr = 1;
    if (typeof AdminFx !== 'undefined' && AdminFx.on && AdminFx.nodetect) X.nd = 1;
    return X;
  };
}
/* teammates crouch too */
{
  const _ru = RemotePlayer.prototype.update;
  RemotePlayer.prototype.update = function (dt) {
    _ru.call(this, dt);
    const on = !!(this.X && this.X.cr) && this.st === 0 && !this.rv && !(this.upT > 0);
    this._crK = damp(this._crK || 0, on ? 1 : 0, 10, dt);
    const k = this._crK; if (k < 0.01) return;
    const j = this.hum.j;
    this.root.position.y = this.pos.y - 0.34 * k;
    j.hipL.rotation.x -= 1.05 * k; j.hipR.rotation.x -= 1.05 * k;
    j.kneeL.rotation.x += 1.55 * k; j.kneeR.rotation.x += 1.55 * k;
    if (j.spine) j.spine.rotation.x += 0.28 * k;
  };
}

/* ---------------- Heist: detection ---------------- */
const Stealth = {
  crimeT: -99, camT: 0, caughtT: -99, cones: new Map(), coneWorld: null, _boxes: [],
  head(out = V3()) { return out.set(Player.pos.x, Player.pos.y + (Player.downed ? 0.5 : Crouch.on ? STEALTH.CROUCH_HEAD : 1.5), Player.pos.z); },
  crime() { if (Heist.active) this.crimeT = Heist.t; },
  /* what the cameras know about you right now */
  me() {
    const H = Heist, W = World.cur, st = H.lifeSt();
    return Object.assign({ pos: Player.pos, local: true, peer: H.me(), st, alive: st <= 1, downed: st === 1, masked: Player.masked || Player.maskT > 0, bag: !!H.myCarry(), zone: W.zoneAt(Player.pos) }, SK.localFlags());
  },
  camOff(c) { return !!(c.dead || Heist.F.cams || Heist.F['cam' + c.i]); },
  /* the local camera check: lock-on and crimes */
  camTick(dt) {
    const H = Heist, W = World.cur; if (!H.active || !W || !W.cams) return;
    let check = false;
    if ((this.camT -= dt) <= 0) { this.camT = 0.1; check = true; }
    const t = check ? this.me() : null, head = this.head(this._h || (this._h = V3()));
    let watching = null;
    for (const c of W.cams) {
      if (c.lockT == null) { c.lockT = 0; c.cd = 0; c.crimeK = 0; }
      if (H.F['cam' + c.i] && !c.dead) this.camDie(c);
      if (this.camOff(c) || H.alarm || Player.out || (t && (!t.alive || t.iv || t.nd))) { if (c.lockT > 0) { c.lockT = 0; c.cd = 1; } continue; }
      if (check) {
        const d = head.clone().sub(c.pos), dist = d.length(), range = Crouch.on ? STEALTH.CAM_RANGE_CR : STEALTH.CAM_RANGE;
        const hd = Math.hypot(d.x, d.z) || 1, dot = (Math.sin(c.curYaw) * d.x + Math.cos(c.curYaw) * d.z) / hd;
        const vis = dist <= range && dot >= (c.lockT > 0 ? 0.2 : STEALTH.CAM_DOT) && losClear(c.pos, head);
        if (vis) {
          if (c.lockT <= 0 && c.cd <= 0) { c.lockT = STEALTH.CAM_LOCK; Sfx.tone({ freq: 1320, type: 'square', gain: 0.03, dur: 0.07 }); Sfx.tone({ freq: 1320, type: 'square', gain: 0.03, dur: 0.07, delay: 0.11 }); }
          const crime = H.threat(t) >= 2 || H.t - this.crimeT < STEALTH.CRIME_WINDOW;
          if (crime) {
            // DO the HUSTLE's low blame buys a moment before the camera is sure
            c.crimeK += t.lb ? 0.1 / 1.5 : 1;
            if (c.crimeK >= 1) { this.caught(c, t); break; }
          } else c.crimeK = Math.max(0, c.crimeK - 0.05);
        } else if (c.lockT > 0) { c.lockT = 0; c.cd = 1.2; } // ducked out of sight
      }
      if (c.lockT > 0) { c.lockT -= dt; if (c.lockT <= 0) { c.lockT = 0; c.cd = STEALTH.CAM_COOL; } }
      else if (c.cd > 0) c.cd -= dt;
      if (c.lockT > 0 && (!watching || c.lockT > watching.lockT)) watching = c;
    }
    const u = Crouch.ui();
    if (watching && !H.alarm) { u.cam.classList.add('on'); const s = `CAMERA WATCHING YOU · ${Math.ceil(watching.lockT)}s`; if (u.camT.textContent !== s) u.camT.textContent = s; }
    else u.cam.classList.remove('on');
  },
  caught(c, t) {
    const H = Heist;
    for (const k of World.cur.cams) k.crimeK = 0;
    if (this.caughtT > H.t) return; this.caughtT = H.t + 1.5;
    FX.text(c.pos.clone().add(V3(0, 0.4, 0)), '!', '#ff3b30', 0.55, 1.3);
    if (t.dz) H.request({ a: 'camblame' }); else H.request({ a: 'camalarm' });
  },
  /* take a camera down for good (Mattekudasai). The host keeps it as a flag so everyone agrees */
  killCam(i, mine) {
    const W = World.cur, c = W && W.cams[i]; if (!c || c.dead) return;
    Heist.F['cam' + i] = 1; this.camDie(c);
    if (mine) { if (Heist.host) Heist.setFlag('cam' + i, 1); else Net.pemit('act', { a: 'camdown', i }); }
  },
  camDie(c) {
    if (c.dead) return; c.dead = true; c.lockT = 0;
    const p = c.head.getWorldPosition(V3());
    FX.particles(p, 14, FX.geo.spark, FX.mat('#9fe8ff', true), 3.5, 0.45, 6);
    FX.puff(p, '#5a5a5a', 0.5, 1.4);
    Sfx.noise({ type: 'highpass', freq: 3000, gain: 0.12, dur: 0.25 });
    Sfx.tone({ freq: 900, to: 60, type: 'sawtooth', gain: 0.05, dur: 0.35 });
  },
  /* ---- vision cones (only while crouched) ---- */
  coneMesh(color) {
    const N = 22, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 2) * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const idx = []; for (let i = 1; i <= N; i++) idx.push(0, i, i + 1); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false, fog: false });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 4; m.userData.N = N;
    return m;
  },
  coneFill(m, ox, oy, oz, yaw, half, range) {
    const N = m.userData.N, a = m.geometry.attributes.position, P = a.array, rayY = oy + 1.1;
    const bx = this._boxes; bx.length = 0;
    for (const b of World.cur.boxes) {
      if (b.noBullet || b.max.y < rayY || b.min.y > rayY) continue;
      if (b.max.x < ox - range || b.min.x > ox + range || b.max.z < oz - range || b.min.z > oz + range) continue;
      bx.push(b);
    }
    const o = this._o || (this._o = V3()), d = this._d || (this._d = V3());
    o.set(ox, rayY, oz);
    P[0] = ox; P[1] = oy; P[2] = oz;
    for (let i = 0; i <= N; i++) {
      const ang = yaw - half + (2 * half * i) / N; d.set(Math.sin(ang), 0, Math.cos(ang));
      let L = range; for (const b of bx) { const tt = rayBox(o, d, b, L); if (tt < L) L = tt; }
      const k = (i + 1) * 3; P[k] = ox + d.x * L; P[k + 1] = oy; P[k + 2] = oz + d.z * L;
    }
    a.needsUpdate = true;
  },
  coneTick(dt) {
    const W = World.cur;
    if (this.coneWorld !== W) { this.cones.clear(); this.coneWorld = W; }
    const show = Heist.active && !Heist.alarm && Crouch.k > 0.05 && Player.enabled && !Player.out;
    const used = this._used || (this._used = new Set()); used.clear();
    if (show) {
      const me = Player.pos;
      const cone = (key, color, ox, oy, oz, yaw, half, range, op) => {
        if (Math.abs(oy - me.y) > 3 || Math.hypot(ox - me.x, oz - me.z) > 32) return;
        let m = this.cones.get(key); if (!m) { m = this.coneMesh(color); W.scene.add(m); this.cones.set(key, m); }
        m.material.color.set(color); m.material.opacity = op * Crouch.k; m.visible = true; used.add(key);
        this.coneFill(m, ox, oy + 0.035, oz, yaw, half, range);
      };
      for (const e of Enemies.list) {
        if (e.dead || e.type !== 'guard' || e.alert) continue;
        if (e.sx && e.sx.pose) continue;
        cone(e, e.sus > 0.3 ? '#ff7a2a' : '#ffd23f', e.pos.x, e.pos.y, e.pos.z, e.yaw, Math.acos(STEALTH.GUARD_DOT), STEALTH.GUARD_RANGE_CR, 0.3);
      }
      for (const c of W.cams) {
        if (this.camOff(c)) continue;
        const fy = floorUnder(V3(c.pos.x, c.pos.y - 2.4, c.pos.z)) - 0.01;
        const dy = c.pos.y - (fy + STEALTH.CROUCH_HEAD), r = Math.sqrt(Math.max(1, STEALTH.CAM_RANGE_CR * STEALTH.CAM_RANGE_CR - dy * dy));
        cone(c, c.lockT > 0 ? '#ff3b30' : '#7fd8ff', c.pos.x, fy, c.pos.z, c.curYaw, Math.acos(STEALTH.CAM_DOT), r, c.lockT > 0 ? 0.32 : 0.24);
      }
    }
    for (const [k, m] of this.cones) if (!used.has(k)) { m.visible = false; if (k.dead) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); this.cones.delete(k); } }
  }
};

/* ---------------- Heist hooks ---------------- */
{
  // cameras look around, or follow whoever they locked on to
  Heist.updateCams = function (dt) {
    const W = World.cur, looped = !!this.F.cams, head = Stealth.head(Stealth._h2 || (Stealth._h2 = V3()));
    for (const c of W.cams) {
      if (c.aimYaw == null) { c.aimYaw = c.curYaw; c.aimPitch = 0.32; }
      let ty = c.yaw + Math.sin(this.t * 0.35 + c.i * 1.7) * c.sweep, tp = 0.32, k = 4;
      if (c.dead) { ty = c.aimYaw; tp = 1.05; k = 3; }
      else if (c.lockT > 0) {
        const dx = head.x - c.pos.x, dz = head.z - c.pos.z;
        ty = Math.atan2(dx, dz); tp = clamp(Math.atan2(c.pos.y - head.y, Math.hypot(dx, dz)), 0.05, 1.3); k = 7;
      }
      c.aimYaw = dampAngle(c.aimYaw, ty, k, dt); c.aimPitch = damp(c.aimPitch, tp, k, dt);
      c.curYaw = c.aimYaw;
      c.head.rotation.set(c.aimPitch, c.curYaw, 0);
      const off = c.dead || looped || this.F['cam' + c.i];
      c.led.material.color.set(c.dead ? '#151515' : off ? '#3a3a3a' : c.lockT > 0 ? '#ff2a2a' : (Math.sin(this.t * 4 + c.i) > 0 ? '#ff3b30' : '#5a1010'));
    }
  };
  // guards and bystanders: crouching makes you harder to see. Cameras are checked by each player's own game.
  Heist.perceive = function (dt, T) {
    this.perT -= dt; if (this.perT > 0) return;
    const step = 0.15 - this.perT; this.perT = 0.15;
    const su = new Map();
    const heads = T.map(t => V3(t.pos.x, t.pos.y + (t.downed ? 0.5 : t.cr ? STEALTH.CROUCH_HEAD : 1.5), t.pos.z));
    const bump = (peer, v) => su.set(peer, Math.max(su.get(peer) || 0, v));
    if (!this.alarm) {
      for (const e of Enemies.list) {
        if (e.dead || e.type !== 'guard' || e.alert) continue;
        let best = null, rate = 0, bth = 0;
        const fwd = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)), hp = e.headPos();
        T.forEach((t, i) => {
          const th = this.threat(t); if (!th) return;
          const d = t.pos.clone().sub(e.pos); if (Math.abs(d.y) > 2.4) return; d.y = 0; const dist = d.length();
          const range = t.cr ? STEALTH.GUARD_RANGE_CR : STEALTH.GUARD_RANGE;
          if (dist > range) return; if (dist > 2 && d.normalize().dot(fwd) < STEALTH.GUARD_DOT) return;
          if (!losClear(hp, heads[i])) return;
          const r = (th === 3 ? 2.8 : 1.25) * lerp(1.7, 0.45, dist / range) * (t.moving ? 1.25 : 1) * (e.sx && e.sx.distT > 0 ? 0.35 : 1) * (t.lb ? 0.25 : 1) * (t.cr ? 0.45 : 1);
          if (r > rate) { rate = r; best = t; bth = th; }
        });
        if (best) {
          e.sus = Math.min(1.05, e.sus + rate * step); e.susTarget = best.pos.clone(); bump(best.peer, e.sus);
          if (e.sus >= 1 && best.dz) { this.blameDisguise(best.peer, best.dz); continue; }
          if (e.sus >= 1) { this.triggerAlarm(bth === 3 ? 'guard' : 'trespass'); break; }
        }
        else e.sus = Math.max(0, e.sus - step * 0.3);
      }
    }
    for (const c of this.civs) {
      if (c.state !== 0) continue;
      let best = null, bth = 0;
      T.forEach((t, i) => { const th = this.threat(t); if (!th || th < bth) return; if (th === 2 && !(t.bag || c.look === 'staff')) return; if (!c.sees(heads[i], (th === 3 ? 18 : 13) * (t.cr ? 0.62 : 1))) return; best = t; bth = th; });
      if (!best) { c.sus = Math.max(0, c.sus - step * 0.3); continue; }
      if (bth === 3) { c.scare(c.look === 'staff' ? 0.6 : 0.45); continue; }
      c.sus += step * (best.bag ? 1.2 : 0.85) * (c.distT > 0 ? 0.35 : 1) * (best.lb ? 0.25 : 1) * (best.cr ? 0.6 : 1); bump(best.peer, c.sus * 0.9);
      if (c.sus >= 1 && best.dz) { c.sus = 0; this.blameDisguise(best.peer, best.dz); continue; }
      if (c.sus >= 1) { c.sus = 0; c.startCall(); UI.toast('Someone saw you and is calling Howler!', '', 2600); }
    }
    this.SU = this.members.map(p => Math.round(clamp(su.get(p) || 0, 0, 1) * 100));
  };
  const _th = Heist.threat;
  Heist.threat = function (t) { if (t && t.nd) return 0; return _th.call(this, t); };
  // crimes a camera can catch you in the act of
  const _req = Heist.request;
  Heist.request = function (a) { if (a && a.a === 'grab') Stealth.crime(); return _req.call(this, a); };
  const _bg = Heist.breakGlass;
  Heist.breakGlass = function (i, byMe, fromNet) { const W = World.cur, g = W && W.glass[i]; if (byMe && g && g.alive && !this._quietGlass) Stealth.crime(); return _bg.call(this, i, byMe, fromNet); };
  // the host acts on what a player's cameras saw
  const _ap = Heist.apply;
  Heist.apply = function (a, peer) {
    if (a && a.a === 'camalarm') { if (!this.alarm) this.triggerAlarm('camera'); return; }
    if (a && a.a === 'camblame') { const t = this.targets().find(x => x.peer === peer); if (t && t.dz) this.blameDisguise(peer, t.dz); return; }
    if (a && a.a === 'camdown') { const i = a.i | 0; if (World.cur.cams[i]) { this.setFlag('cam' + i, 1); Stealth.killCam(i, false); } return; }
    return _ap.call(this, a, peer);
  };
  const _up = Heist.update;
  Heist.update = function (dt) {
    _up.call(this, dt);
    if (!this.active) return;
    Stealth.camTick(dt); Stealth.coneTick(dt);
  };
  const _st = Heist.start;
  Heist.start = async function (o) {
    Stealth.crimeT = -99; Stealth.caughtT = -99; Crouch.set(false, true);
    const r = await _st.call(this, o);
    if (this.active && this.ap === 'stealth') setTimeout(() => { if (this.active && !this.alarm) UI.toast('Press C to crouch: silent steps, harder to spot, and you can see where guards and cameras look. Cameras lock on to you for a few seconds, and catch any crime they see.', '', 7000); }, 19500);
    return r;
  };
}
/* hide the camera warning outside heists */
{
  const _gf = Game.frame;
  Game.frame = function (dt) {
    const r = _gf.call(this, dt);
    if (!Heist.active && Crouch._ui) Crouch._ui.cam.classList.remove('on');
    if (!Heist.active && Game.state !== 'hub' && Game.state !== 'tutorial' && Crouch.on) Crouch.set(false, true);
    Crouch.frame(dt);
    return r;
  };
}
