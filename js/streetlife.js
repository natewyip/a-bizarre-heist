'use strict';
/* =========================================================
   streetlife.js — Kalihi's people get lives of their own.
   - Bystanders stop to talk story, sometimes argue, sometimes
     throw hands; a crowd gathers, someone calls 911 and HPD
     comes to break it up.
   - Taggers paint the walls; a cop who sees it gives chase.
   - People dive out of the way of speeding cars, get knocked
     flat (and get back up), shove past each other, and a few
     of them punch back.
   - Carjacking is a short key-prompt struggle.
   - Bail out of a fast car and you tumble down the road.
   ========================================================= */

const SL_LINES = {
  chat: ['Eh, howzit!', 'You went beach today?', 'Traffic on the H-1 was junk.', 'Like go get plate lunch?', 'Shoots, see you bumbye.', 'My cousin stay working Ala Moana.', 'Ho, hot today, ah?', 'You watched the game last night?', 'Raining again up Kalihi Valley.', 'Need one ride later?', 'Garlic shrimp or chicken katsu?', 'Da surf was firing this morning.', 'Wea you going?', 'Long time no see!', 'Aunty made malasadas, come.', 'Gas went up again, brah.'],
  reply: ['Shoots!', 'Ho, for real?', 'Nah, no can.', 'Rajah that.', 'Ae, same.', 'Chee, nice.', 'Laters!', 'Den we go!', 'Choke people over there.', 'Ho, that sounds ono.'],
  argue: ['You wen bang my car!', 'Eh, you like beef?', 'Who you calling junk?', 'Give me back my money!', 'Get outta my face!', 'You talking stink about me?', 'Try say that again!', 'Back off, brah!', 'You owe me twenty bucks!', 'Das my parking spot!'],
  win: ['Stay down!', 'Next time, brah.', 'Learn your lesson.'],
  crowd: ['Ho, fight!', 'Somebody call the cops!', 'Chee, look at that!', 'Broke da mouth!'],
  copBrawl: ['Break it up!', 'HPD! Both of you, cool it!', 'Enough! Go home!'],
  copTag: ['Hey! Drop the can!', 'HPD! Stop right there!'],
  arrest: ["You're under arrest for vandalism.", 'Hands on your head.'],
  caught: ['Okay, okay! Was just art!', 'Aw, come on, officer...', 'Was not me!'],
  shoved: ['Watch it!', 'Eh! Rude!', 'Ho, what the heck?', 'Slow down!'],
  brave: ['Oh, you like scrap?', 'Big mistake, brah.', 'Come then!'],
  jacked: ['Take it, take it!', 'My car!', 'Somebody help!'],
  floor: ['Not today!', 'Get off my car!']
};
const QTE_KEYS = ['KeyQ', 'KeyF', 'KeyX', 'KeyC', 'KeyV', 'KeyZ', 'KeyG'];
const _s1 = V3(), _s2 = V3();

/* ---------------- knocked flat, then back up (people and police) ---------------- */
function slKnockDown(dir, force, o = {}) {
  if (this.dead || this.kd || this.remote) return;
  this.place(); this.root.updateMatrixWorld(true);
  const d = V3(dir.x, 0, dir.z); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize();
  const imp = d.multiplyScalar(force); imp.y = force * 0.35 + (o.up || 0.6);
  const rag = new Ragdoll(this.hum, imp, this.vel, o.legs ? 'legs' : null);
  rag.damp = 0.998; rag.slide = 0.65;
  // we step it at a fixed 120 Hz substep, so halve the starting offsets (Ragdoll seeds them for 60 Hz)
  for (const k of rag.keys) { const p = rag.P[k], q = rag.prev[k]; q.set(p.x - (p.x - q.x) * 0.5, p.y - (p.y - q.y) * 0.5, p.z - (p.z - q.z) * 0.5); }
  this.kd = { rag, t: 0, acc: 0, dur: o.dur || rand(2.2, 3.4), phase: 'down', ut: 0, from: o.from ? o.from.clone() : null, flee: o.flee !== false };
  this.bar.g.visible = false; if (this.sprite) this.sprite.visible = false; if (this.hum.phone) this.hum.phone.visible = false;
  StreetLife.clearBubble(this);
  if (this.ps === 'call') OpenWorld.callStopped(this, 'smash');
  StreetLife.release(this);
  this.vel.set(0, 0, 0); this.punchT = 0;
  const k = Sfx.distGain(this.pos); if (k > 0.08) Sfx.noise({ type: 'lowpass', freq: 380, gain: 0.35 * k, dur: 0.14, delay: 0.25 });
}
function slKdUpdate(dt) {
  const K = this.kd, hm = this.hum;
  K.t += dt;
  if (K.phase === 'down') {
    K.acc += dt;
    const W = World.cur, c = K.rag.P.pelvis;
    W._q = W.grid.near(c.x, c.z, 3);
    try { let n = 0; while (K.acc >= 1 / 60 && n < 4) { K.acc -= 1 / 60; K.rag.step(1 / 60); n++; } } finally { W._q = null; }
    K.rag.apply();
    this.pos.x = c.x; this.pos.z = c.z;
    if (K.t > K.dur && (K.rag.sleep || K.t > K.dur + 2)) {
      const pel = K.rag.P.pelvis, head = K.rag.P.head;
      this.pos.set(pel.x, Math.max(0, pel.y - 0.2), pel.z); this.vel.set(0, 0, 0); this.onGround = false;
      this.yaw = Math.atan2(head.x - pel.x, head.z - pel.z);
      K.phase = 'up'; K.ut = 0;
      hm.resetPose(); this.place();
    }
    return;
  }
  // getting up: from a crouch to standing
  K.ut += dt;
  const k = clamp(K.ut / 0.95, 0, 1), s = 1 - k * k * (3 - 2 * k);
  this.vel.x = 0; this.vel.z = 0; this.vel.y -= 17 * dt; Phys.move(this, dt);
  hm.resetPose();
  for (const j in CIV_DOWN) { const r = CIV_DOWN[j]; if (hm.j[j]) hm.j[j].rotation.set((r[0] || 0) * s, (r[1] || 0) * s, (r[2] || 0) * s); }
  hm.j.hips.position.y = lerp(hm.rest.hips.y, hm.rest.hips.y * 0.17, s);
  this.place();
  if (k >= 1) {
    this.kd = null;
    if (this.ow === 'ped' && K.flee && !this.clerk) this.panic(K.from || Player.pos, { force: true });
  }
}

const StreetLife = {
  bubbles: [], fights: [], tags: [], tagger: null, tagT: 20, dirT: 0, qte: null, tum: null, getUp: null,

  reset() {
    for (const b of this.bubbles) this.dropBubble(b);
    this.bubbles = []; this.fights = []; this.tags = []; this.tagger = null; this.tagT = 20;
    if (this.qte) this.endQte(false, true);
    if (this.tum) { const T = this.tum; if (T.hum.root.parent) T.hum.root.parent.remove(T.hum.root); if (T.hum.dispose) T.hum.dispose(); this.tum = null; }
    this.getUp = null; Player.canMove = true; Player.canShoot = true; Player.camFx.dy = 0; Player.camFx.roll = 0; Player.camFx.pitch = 0;
  },

  /* ---------- speech bubbles ---------- */
  bubbleTex(text, kind) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 176;
    const g = c.getContext('2d');
    g.font = "800 34px Nunito, sans-serif";
    const words = text.split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > 420 && cur) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
    const L = lines.slice(0, 2), bw = Math.min(500, Math.max(...L.map(l => g.measureText(l).width)) + 56), bh = 26 + L.length * 42;
    const x0 = (512 - bw) / 2, y0 = 6, r = 26;
    const col = { chat: ['#fffdf7', '#2a2118', '#1c1712'], argue: ['#ffe3de', '#c0281f', '#6a0f0c'], cop: ['#e6eeff', '#1f3a8a', '#13213f'], shout: ['#fff3c4', '#c98a00', '#3b2a00'] }[kind] || ['#fffdf7', '#2a2118', '#1c1712'];
    g.beginPath();
    g.moveTo(x0 + r, y0); g.lineTo(x0 + bw - r, y0); g.quadraticCurveTo(x0 + bw, y0, x0 + bw, y0 + r);
    g.lineTo(x0 + bw, y0 + bh - r); g.quadraticCurveTo(x0 + bw, y0 + bh, x0 + bw - r, y0 + bh);
    g.lineTo(272, y0 + bh); g.lineTo(250, y0 + bh + 30); g.lineTo(244, y0 + bh);
    g.lineTo(x0 + r, y0 + bh); g.quadraticCurveTo(x0, y0 + bh, x0, y0 + bh - r);
    g.lineTo(x0, y0 + r); g.quadraticCurveTo(x0, y0, x0 + r, y0); g.closePath();
    g.fillStyle = col[0]; g.fill(); g.lineWidth = 6; g.strokeStyle = col[1]; g.stroke();
    g.fillStyle = col[2]; g.textAlign = 'center'; g.textBaseline = 'middle';
    L.forEach((l, i) => g.fillText(l, 256, y0 + 13 + 21 + i * 42));
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
  },
  say(e, text, kind = 'chat', life = 2.8) {
    if (!e || e.dead || e.kd || !e.root) return;
    const cam = R.camera.position; if ((e.pos.x - cam.x) ** 2 + (e.pos.z - cam.z) ** 2 > 32 * 32) return;
    this.clearBubble(e);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.bubbleTex(text, kind), transparent: true, depthWrite: false }));
    s.scale.set(1.9, 1.9 * 176 / 512, 1); s.position.y = 2.45; s.renderOrder = 8; e.root.add(s);
    const b = { e, s, t: 0, life }; e._bub = b; this.bubbles.push(b);
    if (this.bubbles.length > 10) this.dropBubble(this.bubbles.shift());
  },
  clearBubble(e) { if (e._bub) { const i = this.bubbles.indexOf(e._bub); if (i >= 0) this.bubbles.splice(i, 1); this.dropBubble(e._bub); } },
  dropBubble(b) { if (b.s.parent) b.s.parent.remove(b.s); b.s.material.map.dispose(); b.s.material.dispose(); if (b.e._bub === b) b.e._bub = null; },
  bubblesTick(dt) {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i]; b.t += dt;
      if (b.t > b.life || b.e.dead || b.e.kd) { this.bubbles.splice(i, 1); this.dropBubble(b); continue; }
      b.s.material.opacity = clamp((b.life - b.t) / 0.35, 0, 1) * clamp(b.t / 0.12, 0, 1);
    }
  },

  /* ---------- who is busy with what ---------- */
  social: { chat: 1, argue: 1, fight: 1 },
  release(e) {
    const o = e.partner; e.partner = null; e.talking = false; e.lead = false;
    if (o && o.partner === e) { o.partner = null; o.talking = false; o.lead = false; if (this.social[o.ps]) { o.set('walk'); o.goal = null; } }
  },
  endSocial(e) { this.release(e); if (this.social[e.ps]) { e.set('walk'); e.goal = null; } },
  init(e) {
    if (e._sl) return; e._sl = true;
    e.brave = Math.random() < 0.2; e.punchSide = 1; e.punchCd = 0; e.punchT = 0;
    const r = Math.random();
    e.kindP = e.clerk ? 'clerk' : r < 0.12 ? 'jog' : r < 0.3 ? 'phone' : 'stroll';
    if (e.kindP === 'jog') e.walkSp = rand(2.6, 3.2); else if (e.kindP === 'phone') e.walkSp *= 0.78;
  },
  startChat(a, b) {
    a.set('chat'); b.set('chat'); a.partner = b; b.partner = a; a.lead = true; b.lead = false;
    a.chatFor = rand(7, 14); a.talkT = rand(0.3, 0.8); a.turn = false; a.vel.set(0, 0, 0); b.vel.set(0, 0, 0);
  },
  startArgue(a, b) {
    a.set('argue'); b.set('argue'); a.lead = true; b.lead = false; a.argueFor = rand(5, 7.5); a.talkT = 0.2;
  },
  startFight(a, b) {
    a.set('fight'); b.set('fight'); a.lead = true; b.lead = false;
    for (const e of [a, b]) { e.punchCd = rand(0.2, 0.7); e.punchT = 0; }
    const F = { a, b, pos: a.pos.clone().add(b.pos).multiplyScalar(0.5), t: 0, done: false, called: false, crowd: false };
    this.fights.push(F); a.fight = F; b.fight = F;
    const k = Sfx.distGain(F.pos); if (k > 0.1) Sfx.tone({ freq: rand(500, 700), to: rand(900, 1200), type: 'sawtooth', gain: 0.03 * k, dur: 0.3 });
  },
  endFight(F, winner, loser) {
    if (F.done) return; F.done = true;
    for (const e of [F.a, F.b]) { e.fight = null; this.release(e); if (e.ps === 'fight') { e.set('walk'); e.goal = null; } }
    if (winner && !winner.dead && !winner.kd) this.say(winner, pick(SL_LINES.win), 'argue');
  },

  /* ---------- per-person behaviour (returns true when it handled the frame) ---------- */
  pedTick(e, dt) {
    this.init(e);
    if (e.punchT > 0) e.punchT -= dt;
    const st = e.ps;
    if (!this.custom[st]) { if (e.sprite && st !== 'call' && e._slCall) { e._slCall = false; e.sprite.visible = false; } return false; }
    owCommon(e, dt); e.stateT += dt;
    let mx = 0, mz = 0, sp = 0, face = null;
    const P = Player.pos;
    const toward = (x, z, near, speed) => { const dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz) || 1e-3; face = Math.atan2(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; sp = speed; } return d; };
    switch (st) {
      case 'chat': case 'argue': {
        const o = e.partner;
        if (!o || o.dead || o.kd || o.partner !== e || o.ps !== st) { this.endSocial(e); break; }
        toward(o.pos.x, o.pos.z, st === 'argue' ? 1.15 : 1.45, 1.1);
        if (e.lead) {
          e.talkT -= dt;
          if (e.talkT <= 0) {
            const arg = st === 'argue';
            e.talkT = arg ? rand(1.3, 2) : rand(2.2, 3.4); e.turn = !e.turn;
            const who = e.turn ? e : o, other = who === e ? o : e;
            who.talking = true; other.talking = false;
            this.say(who, pick(arg ? SL_LINES.argue : (who === e ? SL_LINES.chat : SL_LINES.reply)), arg ? 'argue' : 'chat', arg ? 1.8 : 2.8);
          }
          if (st === 'chat' && e.stateT > e.chatFor) { if (Math.random() < 0.25) this.startArgue(e, o); else { const a = e, b = o; this.endSocial(a); this.endSocial(b); } }
          else if (st === 'argue' && e.stateT > e.argueFor) {
            if (Math.random() < 0.55) this.startFight(e, o);
            else { this.say(o, 'Whatevers, brah.', 'chat'); const b = o; this.endSocial(e); b.set('flee'); b.fleeFor = 5; b.fleeFrom = e.pos.clone(); }
          }
        }
        break;
      }
      case 'fight': {
        const o = e.partner, F = e.fight;
        if (!F || F.done || !o || o.dead || o.kd || o.ps !== 'fight') { if (F && !F.done) this.endFight(F, e, o); else { this.release(e); e.set('walk'); } break; }
        F.t += dt * 0.5; F.pos.copy(e.pos).add(o.pos).multiplyScalar(0.5);
        const d = toward(o.pos.x, o.pos.z, 0.95, 2.4);
        e.punchCd -= dt;
        if (d < 1.25 && e.punchCd <= 0) { e.punchCd = rand(0.65, 1.15); e.punchT = 0.3; e.punchSide = -e.punchSide; e.landed = false; }
        if (e.punchT > 0 && e.punchT < 0.15 && !e.landed) {
          e.landed = true;
          if (d < 1.4 && Math.random() < 0.72) {
            const dir = V3(o.pos.x - e.pos.x, 0, o.pos.z - e.pos.z).normalize();
            Enemy.prototype.hit.call(o, rand(7, 12), { dir, byMe: false });
            const k = Sfx.distGain(o.pos); if (k > 0.05) Sfx.punch(o.pos);
            if (!o.dead && o.hp < o.maxHp * 0.38) { this.endFight(F, e, o); o.knockDown(dir, 3.4, { dur: rand(2.4, 3.4), from: e.pos }); }
          }
        }
        if (F.t > 16) this.endFight(F, null, null);
        break;
      }
      case 'watch': {
        const F = e.watchOf;
        if (!F || F.done || e.stateT > e.watchFor) { e.watchOf = null; e.set('walk'); e.goal = null; break; }
        toward(F.pos.x, F.pos.z, 4.5, 1.2);
        break;
      }
      case 'call911': {
        const F = e.watchOf;
        e.callK911 = (e.callK911 || 0) + dt / 4;
        if (F) face = Math.atan2(F.pos.x - e.pos.x, F.pos.z - e.pos.z);
        if (e.sprite) { e.sprite.visible = true; e._slCall = true; const kk = Math.round(e.callK911 * 40); if (kk !== e._spK) { e._spK = kk; e.sprite.draw(e.callK911, 'CALLING 911'); } }
        if (e.callK911 >= 1) {
          e.callK911 = 0; if (e.sprite) { e.sprite.visible = false; e._slCall = false; }
          if (F && !F.done) this.dispatch(F);
          e.set(F && !F.done ? 'watch' : 'walk'); e.watchFor = 8;
        }
        break;
      }
      case 'tagGo': {
        const T = e.tagJob;
        if (!T) { e.set('walk'); break; }
        const d = toward(T.sx, T.sz, 0.25, e.walkSp * 1.1);
        if (d < 0.45) { e.set('tag'); this.beginTag(e); }
        else if (e.stateT > 20) { e.tagJob = null; e.set('walk'); this.tagger = null; }
        break;
      }
      case 'tag': {
        const T = e.tagJob; if (!T) { e.set('walk'); break; }
        face = Math.atan2(-T.fx, -T.fz);
        this.tagTick(e, dt);
        break;
      }
      case 'tagFlee': {
        const f = e.fleeFrom || P, dx = e.pos.x - f.x, dz = e.pos.z - f.z, d = Math.hypot(dx, dz) || 1;
        mx = dx / d; mz = dz / d; sp = e.stateT < 5 ? 4.1 : 3.2;
        if (e.cop && !e.cop.dead) e.fleeFrom = e.cop.pos;
        if (e.stateT > 25) { e.set('walk'); e.goal = null; e.ring = null; }
        break;
      }
      case 'arrested': {
        if (e.cop) face = Math.atan2(e.cop.pos.x - e.pos.x, e.cop.pos.z - e.pos.z);
        if (e.stateT > 10) { e.done = true; e.set('walk'); e.goal = null; e.ring = null; e.cop = null; }
        break;
      }
      case 'brawl': {
        if (OpenWorld.car || Player.downed || this.tum || e.stateT > e.brawlT || e.hp < e.maxHp * 0.3 || Player.slot === 1) { e.set('flee'); e.fleeFor = 8; e.fleeFrom = P.clone(); break; }
        const d = toward(P.x, P.z, 1.0, 3.7);
        e.punchCd -= dt;
        if (d < 1.3 && e.punchCd <= 0) { e.punchCd = rand(0.8, 1.25); e.punchT = 0.3; e.punchSide = -e.punchSide; e.landed = false; }
        if (e.punchT > 0 && e.punchT < 0.15 && !e.landed) { e.landed = true; if (d < 1.5) { Player.damage(rand(5, 9), e.pos); Sfx.punch(e.pos); Player.kick -= 0.03; } }
        break;
      }
    }
    const s = owSteer(e, mx, mz, sp, dt, face);
    e.anim(dt, s); e.place();
    return true;
  },
  custom: { chat: 1, argue: 1, fight: 1, watch: 1, call911: 1, tagGo: 1, tag: 1, tagFlee: 1, arrested: 1, brawl: 1 },

  /* body language on top of the base walk */
  pose(e, dt, sp) {
    const hm = e.hum, j = hm.j, t = e.walkPh;
    const punchArm = () => {
      if (!(e.punchT > 0)) return;
      const k = Math.sin((1 - clamp(e.punchT / 0.3, 0, 1)) * Math.PI), R0 = e.punchSide > 0;
      const sh = R0 ? j.shR : j.shL, el = R0 ? j.elR : j.elL;
      sh.rotation.set(lerp(-1.25, -1.62, k), 0, (R0 ? -1 : 1) * lerp(0.35, 0.05, k)); el.rotation.set(lerp(-1.95, -0.12, k), 0, 0);
      j.spine.rotation.y += (R0 ? 1 : -1) * 0.38 * k;
    };
    switch (e.ps) {
      case 'walk': case 'idle':
        if (e.kindP === 'phone' && hm.phone) { hm.phone.visible = true; j.shR.rotation.set(-0.85, 0, -0.28); j.elR.rotation.set(-1.55, 0, 0); j.head.rotation.x += 0.32; }
        if (e.kindP === 'jog' && sp > 1.6) { j.elL.rotation.x = -1.45; j.elR.rotation.x = -1.45; j.spine.rotation.x += 0.12; }
        break;
      case 'chat':
        if (e.talking) { j.shR.rotation.set(-0.55 + Math.sin(t * 1.7) * 0.25, 0, -0.25); j.elR.rotation.set(-1.15 + Math.sin(t * 2.3) * 0.35, 0, 0); j.head.rotation.x += Math.sin(t * 2.9) * 0.05; }
        else { j.shL.rotation.set(0.15, 0, 0.32); j.elL.rotation.set(-1.4, 0, 0); j.head.rotation.x += Math.sin(t * 1.3) * 0.06; }
        break;
      case 'argue':
        j.spine.rotation.x += 0.14;
        j.shR.rotation.set(-1.15 + Math.sin(t * 4.1) * 0.5, 0, -0.35); j.elR.rotation.set(-0.7, 0, 0);
        j.shL.rotation.set(-0.45 + Math.cos(t * 3.3) * 0.35, 0, 0.45); j.elL.rotation.set(-0.9, 0, 0);
        break;
      case 'fight': case 'brawl':
        j.shL.rotation.set(-1.25, 0, 0.35); j.elL.rotation.set(-1.95, 0, 0); j.shR.rotation.set(-1.2, 0, -0.35); j.elR.rotation.set(-2.0, 0, 0);
        j.spine.rotation.x += 0.18; j.head.rotation.x -= 0.1; punchArm();
        break;
      case 'watch':
        j.shL.rotation.set(-0.5, 0, 0.62); j.elL.rotation.set(-1.95, 0, 0); j.shR.rotation.set(-0.5, 0, -0.62); j.elR.rotation.set(-1.95, 0, 0);
        j.head.rotation.z = Math.sin(t * 0.7) * 0.08;
        break;
      case 'call911':
        if (hm.phone) hm.phone.visible = true;
        j.shR.rotation.set(-0.45, 0, -0.55); j.elR.rotation.set(-2.45, 0, 0); j.handR.rotation.set(0, 0, 0.3); j.head.rotation.z = 0.12;
        break;
      case 'tag':
        j.shR.rotation.set(-1.95 + Math.sin(t * 5.5) * 0.18, 0, -0.15 + Math.cos(t * 4.3) * 0.3); j.elR.rotation.set(-0.25, 0, 0); j.head.rotation.x -= 0.15;
        break;
      case 'arrested':
        hm.resetPose(); hm.set(CIV_DOWN); j.hips.position.y = hm.rest.hips.y * 0.2;
        j.shL.rotation.set(-2.7, 0, 0.95); j.elL.rotation.set(-2.3, 0, 0); j.shR.rotation.set(-2.7, 0, -0.95); j.elR.rotation.set(-2.3, 0, 0);
        break;
    }
  },

  /* ---------- graffiti ---------- */
  findWall(e) {
    const W = OpenWorld.W; let best = null, bd = 1e9;
    for (const b of W.grid.near(e.pos.x, e.pos.z, 16)) {
      if (!b.bld || b.max.y - b.min.y < 2.8) continue;
      const qx = clamp(e.pos.x, b.min.x, b.max.x), qz = clamp(e.pos.z, b.min.z, b.max.z);
      const dx = e.pos.x - qx, dz = e.pos.z - qz, d = Math.hypot(dx, dz); if (d < 0.3 || d > 16) continue;
      let fx = 0, fz = 0, x, z;
      if (Math.abs(dx) > Math.abs(dz)) { fx = Math.sign(dx); if (b.max.z - b.min.z < 3.6) continue; x = fx > 0 ? b.max.x : b.min.x; z = clamp(qz, b.min.z + 1.7, b.max.z - 1.7); }
      else { fz = Math.sign(dz); if (b.max.x - b.min.x < 3.6) continue; z = fz > 0 ? b.max.z : b.min.z; x = clamp(qx, b.min.x + 1.7, b.max.x - 1.7); }
      const sx = x + fx * 0.75, sz = z + fz * 0.75;
      if (W.grid.near(sx, sz, 0.6).some(o => !o.car && o !== b && o.max.y > 0.6 && sx > o.min.x - 0.35 && sx < o.max.x + 0.35 && sz > o.min.z - 0.35 && sz < o.max.z + 0.35)) continue;
      if (this.tags.some(t => Math.hypot(t.x - x, t.z - z) < 2.8)) continue;
      if (d < bd) { bd = d; best = { x, z, fx, fz, sx, sz, y: b.min.y }; }
    }
    return best;
  },
  tagStyle() {
    const words = ['KALIHI', 'MOKE', 'SKOOT', 'ZERO8', 'KOLOHE', 'NALU', 'MANO', 'KAIJU', 'LOKO', 'PUEO', '808', 'RAJAH', 'SHAKA', 'ONO', 'BUMBYE', 'PAKALOLO'.slice(0, 4) + 'O'];
    const pal = [['#ff3fa4', '#7a1bd1'], ['#3fe0ff', '#1b4ad1'], ['#ffe23f', '#e0501b'], ['#7dff5a', '#127a3a'], ['#ff7a3f', '#b3121b'], ['#ffffff', '#5a5a5a']];
    const [c1, c2] = pick(pal);
    return { text: pick(words), c1, c2, out: pick(['#111111', '#1a0f2a', '#0d1f2a']), rot: rand(-0.12, 0.08), skew: rand(-0.25, 0.1), drips: [], seed: Math.random() };
  },
  drawTag(g, w, h, T, k) {
    g.clearRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, 0, w * clamp(k, 0, 1), h); g.clip();
    let fs = 150; g.font = `900 ${fs}px 'Dela Gothic One', 'Arial Black', sans-serif`;
    const tw = g.measureText(T.text).width; if (tw > 420) { fs = Math.floor(fs * 420 / tw); g.font = `900 ${fs}px 'Dela Gothic One', 'Arial Black', sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.translate(w / 2, h / 2); g.rotate(T.rot); g.transform(1, 0, T.skew, 1, 0, 0);
    g.lineJoin = 'round';
    g.strokeStyle = T.out; g.lineWidth = 24; g.strokeText(T.text, 0, 6);
    g.strokeStyle = T.c2; g.lineWidth = 10; g.strokeText(T.text, 0, 0);
    const gr = g.createLinearGradient(0, -fs / 2, 0, fs / 2); gr.addColorStop(0, T.c1); gr.addColorStop(1, T.c2);
    g.fillStyle = gr; g.fillText(T.text, 0, 0);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    const rnd = mulberry32((T.seed * 1e6) | 0);
    for (let i = 0; i < 9; i++) g.fillRect((rnd() - 0.5) * tw * 0.9, -fs * 0.28 + rnd() * 8, 12 + rnd() * 10, 4);
    g.restore();
    // overspray specks and drips
    g.fillStyle = T.c2;
    const rnd2 = mulberry32((T.seed * 3e6) | 0);
    for (let i = 0; i < 70 * k; i++) { g.globalAlpha = 0.25 + rnd2() * 0.4; g.fillRect(rnd2() * w * k, h * 0.2 + rnd2() * h * 0.6, 2, 2); }
    g.globalAlpha = 1;
    if (k >= 1) for (let i = 0; i < 7; i++) { const x = w * (0.15 + rnd2() * 0.7), y = h * (0.55 + rnd2() * 0.12), L = 14 + rnd2() * 46; g.fillRect(x, y, 3.5, L); g.beginPath(); g.arc(x + 1.75, y + L, 3.4, 0, TAU); g.fill(); }
  },
  beginTag(e) {
    const T = e.tagJob, W = OpenWorld.W;
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); mat.userData.dt = 0.45;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), mat);
    m.position.set(T.x + T.fx * 0.025, T.y + 1.55, T.z + T.fz * 0.025); m.rotation.y = Math.atan2(T.fx, T.fz); m.renderOrder = 2;
    W.scene.add(m);
    T.style = this.tagStyle(); T.canvas = c; T.tex = tex; T.mesh = m; T.k = 0; T.drawT = 0; T.sndT = 0; T.dur = rand(8, 12);
    const rec = { x: T.x, z: T.z, mesh: m }; this.tags.push(rec);
    if (this.tags.length > 24) { const o = this.tags.shift(); if (o.mesh.parent) o.mesh.parent.remove(o.mesh); o.mesh.geometry.dispose(); o.mesh.material.map.dispose(); o.mesh.material.dispose(); }
  },
  tagTick(e, dt) {
    const T = e.tagJob;
    T.k = Math.min(1, T.k + dt / T.dur);
    if ((T.drawT -= dt) <= 0 || T.k >= 1) { T.drawT = 0.25; this.drawTag(T.canvas.getContext('2d'), 512, 256, T.style, T.k); T.tex.needsUpdate = true; }
    const near = e.pos.distanceTo(R.camera.position) < 40;
    if (near) {
      if ((T.sndT -= dt) <= 0) { T.sndT = rand(0.3, 0.6); const k = Sfx.distGain(e.pos); if (k > 0.08) Sfx.noise({ type: 'highpass', freq: 5200, gain: 0.12 * k, dur: rand(0.2, 0.4) }); }
      if (Math.random() < dt * 12) {
        const hand = e.hum.j.handR.getWorldPosition(V3());
        FX.particles(hand, 2, FX.geo.drop, FX.mat(T.style.c1), 2.2, 0.22, 0, V3(-T.fx, 0, -T.fz));
      }
    }
    if (T.k >= 1) { e.tagJob = null; e.done = true; e.set('walk'); e.goal = null; this.tagger = null; }
  },

  /* ---------- HPD comes to deal with it ---------- */
  dispatch(F) {
    if (F.copSent) return; F.copSent = true;
    let cop = null, bd = 40;
    for (const c of Enemies.list) if (c.ow === 'cop' && !c.dead && !c.duty && !c.kd) { const d = c.pos.distanceTo(F.pos); if (d < bd) { bd = d; cop = c; } }
    if (!cop && !Wanted.stars) cop = OpenWorld.spawnCop(OpenWorld.pos(), 30, 70, 'cop', { near: F.pos });
    if (cop) cop.duty = { kind: 'brawl', F, t: 0, arrived: false };
  },
  endDuty(e) { e.duty = null; e.ring = null; e.goal = null; },
  copTick(e, dt) {
    if (Wanted.stars > 0) { if (e.duty) this.endDuty(e); return false; }
    const D = e.duty; if (!D) return false;
    owCommon(e, dt); D.t += dt;
    let mx = 0, mz = 0, sp = 0, face = null;
    if (D.kind === 'brawl') {
      const F = D.F, dx = F.pos.x - e.pos.x, dz = F.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
      if (!D.arrived) {
        if (F.done && D.t > 20) { this.endDuty(e); return false; }
        if (d > 3) { mx = dx / d; mz = dz / d; sp = 3.9; }
        else {
          D.arrived = true; D.at = D.t; this.say(e, pick(SL_LINES.copBrawl), 'cop', 3);
          for (const p of [F.a, F.b]) if (!p.dead && (p.ps === 'fight' || p.ps === 'argue')) { p.set('flee'); p.fleeFor = 7; p.fleeFrom = e.pos.clone(); }
          this.endFight(F, null, null);
        }
      } else { face = Math.atan2(dx, dz); if (D.t - D.at > 4) { this.endDuty(e); return false; } }
      if (D.t > 45) { this.endDuty(e); return false; }
    } else if (D.kind === 'tag') {
      const tg = D.tagger;
      if (!tg || tg.dead || !Enemies.list.includes(tg) || tg.done) { this.endDuty(e); return false; }
      const dx = tg.pos.x - e.pos.x, dz = tg.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
      if (tg.ps === 'arrested') { face = Math.atan2(dx, dz); if (d > 1.6) { mx = dx / d; mz = dz / d; sp = 1.5; } }
      else if (tg.kd) { face = Math.atan2(dx, dz); }
      else if (d > 1.2) { mx = dx / d; mz = dz / d; sp = 4.4; }
      else {
        tg.set('arrested'); tg.cop = e; tg.vel.set(0, 0, 0); tg.tagJob = null;
        this.say(e, pick(SL_LINES.arrest), 'cop', 3); OpenWorld.later(1.4, () => this.say(tg, pick(SL_LINES.caught), 'chat'));
        if (this.tagger === tg) this.tagger = null;
      }
      if (D.t > 50) { this.endDuty(e); return false; }
    }
    const s = owSteer(e, mx, mz, sp, dt, face); e.state = sp > 2 ? 1 : 0; e.anim(dt, s); e.place();
    return true;
  },

  /* ---------- the street director: starts conversations, taggers, crowds ---------- */
  director() {
    const OW = OpenWorld, P = OW.pos();
    const peds = Enemies.list.filter(e => e.ow === 'ped' && !e.dead && !e.clerk && !e.kd);
    for (const e of peds) this.init(e);
    // talk story
    let chats = 0; for (const e of peds) if (this.social[e.ps]) chats++;
    if (chats < 8 && !Wanted.stars) {
      for (const a of peds) {
        if (a.ps !== 'walk' || a.stateT < 3 || a.crossing || a.kindP === 'jog' || Math.random() > 0.08) continue;
        if (Math.hypot(a.pos.x - P.x, a.pos.z - P.z) > 55) continue;
        const b = peds.find(o => o !== a && (o.ps === 'walk' || o.ps === 'idle') && o.kindP !== 'jog' && !o.crossing && o.pos.distanceTo(a.pos) < 4.5);
        if (b) { this.startChat(a, b); break; }
      }
    }
    // a tagger goes to work
    this.tagT -= 0.5;
    if (this.tagger && (this.tagger.dead || this.tagger.done || !Enemies.list.includes(this.tagger) || (this.tagger.ps !== 'tagGo' && this.tagger.ps !== 'tag'))) this.tagger = null;
    if (this.tagT <= 0 && !this.tagger && !Wanted.stars) {
      this.tagT = rand(30, 60);
      const cands = peds.filter(e => e.ps === 'walk' && !e.done && e.kindP !== 'jog' && Math.hypot(e.pos.x - P.x, e.pos.z - P.z) > 10 && Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < 50);
      for (let k = 0; k < 4 && cands.length; k++) {
        const e = cands.splice(Math.floor(Math.random() * cands.length), 1)[0], wall = this.findWall(e);
        if (wall) { e.tagJob = wall; e.set('tagGo'); this.tagger = e; break; }
      }
    }
    // a cop who sees the tagger gives chase
    const tg = this.tagger;
    if (tg && tg.ps === 'tag') {
      for (const c of Enemies.list) {
        if (c.ow !== 'cop' || c.dead || c.duty || c.kd || Wanted.stars) continue;
        if (c.pos.distanceTo(tg.pos) > 30 || !losClear(c.headPos(), tg.headPos())) continue;
        c.duty = { kind: 'tag', tagger: tg, t: 0 }; tg.cop = c; tg.tagJob = null;
        tg.set('tagFlee'); tg.fleeFrom = c.pos;
        this.say(c, pick(SL_LINES.copTag), 'cop', 2.6); this.say(tg, 'Uh oh...', 'chat', 1.6);
        this.tagger = null;
        break;
      }
    }
    // fights draw a crowd, and a call
    for (let i = this.fights.length - 1; i >= 0; i--) {
      const F = this.fights[i];
      if (F.done && F.t > 0) { if (!F.lingerT) F.lingerT = OW.t; if (OW.t - F.lingerT > 20) this.fights.splice(i, 1); continue; }
      if (!F.crowd) {
        F.crowd = true;
        let shouts = 0, caller = false;
        for (const e of peds) {
          if (e === F.a || e === F.b || this.social[e.ps] || (e.ps !== 'walk' && e.ps !== 'idle')) continue;
          if (e.pos.distanceTo(F.pos) > 15) continue;
          e.set('watch'); e.watchOf = F; e.watchFor = rand(7, 13);
          if (shouts < 2 && Math.random() < 0.5) { shouts++; OW.later(rand(0.3, 1.6), () => { if (e.ps === 'watch') this.say(e, pick(SL_LINES.crowd), 'shout', 2); }); }
          if (!caller && Math.random() < 0.55) { caller = true; e.set('call911'); e.watchOf = F; e.callK911 = 0; }
        }
        // a patrol that is already close comes over
        for (const c of Enemies.list) if (c.ow === 'cop' && !c.dead && !c.duty && c.pos.distanceTo(F.pos) < 30) { this.dispatch(F); break; }
        if (!caller && Math.random() < 0.4) OW.later(rand(6, 10), () => { if (!F.done) this.dispatch(F); });
      }
    }
  },

  /* ---------- cars coming: dive out of the way ---------- */
  dodge() {
    const OW = OpenWorld;
    for (const c of Traffic.cars) {
      if (c.disposed || c.speed < 8 || c.air) continue;
      const f = c.fwd(_s1), r = c.right(_s2), reach = c.speed * 1.0 + c.T.len / 2;
      for (const e of Enemies.list) {
        if (e.dead || e.kd || e.remote || (e.ow !== 'ped' && e.ow !== 'cop') || e.clerk) continue;
        if (e._dodgeT && e._dodgeT > OW.t) continue;
        const dx = e.pos.x - c.pos.x, dz = e.pos.z - c.pos.z;
        if (Math.abs(dx) > reach + 2 || Math.abs(dz) > reach + 2) continue;
        const a = dx * f.x + dz * f.z; if (a < c.T.len * 0.3 || a > reach) continue;
        const l = dx * r.x + dz * r.z; if (Math.abs(l) > c.T.w / 2 + 0.9) continue;
        e._dodgeT = OW.t + 2.5;
        if (Math.random() < 0.68) {
          const s = l >= 0 ? 1 : -1;
          e.knockDown(V3(r.x * s, 0, r.z * s), 4.4, { dur: rand(1.1, 1.6), up: 1.2, from: c.pos });
          const k = Sfx.distGain(e.pos); if (k > 0.08) Sfx.tone({ freq: rand(600, 900), to: rand(1100, 1400), type: 'sawtooth', gain: 0.035 * k, dur: 0.3 });
        }
      }
    }
  },

  /* ---------- nobody walks through anybody ---------- */
  separate() {
    const OW = OpenWorld, L = this._sep || (this._sep = []); L.length = 0;
    for (const e of Enemies.list) if (!e.dead && !e.kd && !e.remote && e.ow && e.ps !== 'arrested' && !(e.sx && (e.sx.pose || e.sx.rag))) L.push(e);
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        if (Math.abs(dx) > 0.6 || Math.abs(dz) > 0.6 || Math.abs(b.pos.y - a.pos.y) > 1.2) continue;
        const d2 = dx * dx + dz * dz, m = 0.56; if (d2 >= m * m) continue;
        const d = Math.sqrt(d2), nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, push = (m - d) * 0.5;
        a.pos.x -= nx * push; a.pos.z -= nz * push; b.pos.x += nx * push; b.pos.z += nz * push;
      }
    }
    if (OW.car || this.tum) return;
    const pv = Math.hypot(Player.vel.x, Player.vel.z);
    for (const e of L) {
      const dx = e.pos.x - Player.pos.x, dz = e.pos.z - Player.pos.z; if (Math.abs(dx) > 0.7 || Math.abs(dz) > 0.7 || Math.abs(e.pos.y - Player.pos.y) > 1.2) continue;
      const d = Math.hypot(dx, dz), m = 0.62; if (d >= m) continue;
      const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
      e.pos.x += nx * (m - d) * 0.75; e.pos.z += nz * (m - d) * 0.75; Player.pos.x -= nx * (m - d) * 0.25; Player.pos.z -= nz * (m - d) * 0.25;
      // sprint into someone and they go over
      if (Player.sprint && pv > 5.5 && (nx * Player.vel.x + nz * Player.vel.z) > pv * 0.5 && e.ow === 'ped' && !e.clerk && !(e._shoveT > OW.t)) {
        e._shoveT = OW.t + 2;
        e.knockDown(V3(Player.vel.x, 0, Player.vel.z), 3.4, { dur: rand(1.4, 2), from: Player.pos });
        OW.later(1.6, () => this.say(e, pick(SL_LINES.shoved), 'argue', 2));
        Sfx.punch(e.pos); Player.vel.multiplyScalar(0.6);
      }
      // just walking into someone: they stay up, but they let you know about it
      else if (!Player.sprint && pv > 1.1 && (nx * Player.vel.x + nz * Player.vel.z) > pv * 0.55 && typeof CityLife !== 'undefined' &&
        (e.ow === 'cop' ? !Wanted.stars : (e.ps === 'walk' || e.ps === 'idle' || e.ps === 'clerk' || e.ps === 'chat' || e.ps === 'watch'))) CityLife.bump(e, nx, nz);
    }
  },

  /* ================= carjacking: a quick struggle at the door ================= */
  qteCss() {
    if (this._css) return; this._css = true;
    const st = document.createElement('style');
    st.textContent = `
#qte{position:fixed;left:50%;top:58%;transform:translate(-50%,-50%);z-index:13;display:flex;flex-direction:column;align-items:center;gap:12px;pointer-events:none;font-family:Nunito,sans-serif}
#qte .qt{font:900 15px 'Dela Gothic One',sans-serif;letter-spacing:.14em;color:#fff4d6;text-shadow:0 2px 0 #1a0826,0 0 14px rgba(0,0,0,.6)}
#qte .row{display:flex;gap:16px}
#qte .kc{position:relative;width:64px;height:64px;display:grid;place-items:center;transition:transform .12s, opacity .2s}
#qte .kc .cap{width:46px;height:46px;border-radius:10px;background:linear-gradient(#f6f1e4,#d9d0bd);box-shadow:0 5px 0 #8a7f69,0 7px 12px rgba(0,0,0,.45);display:grid;place-items:center;font:900 24px 'Dela Gothic One',sans-serif;color:#22170f}
#qte .kc svg.rg{position:absolute;inset:0;transform:rotate(-90deg)}
#qte .kc.cur{transform:scale(1.18)}
#qte .kc.wait{opacity:.45}
#qte .kc.ok .cap{background:linear-gradient(#bff5b0,#79d36a);box-shadow:0 5px 0 #3f8a33,0 7px 12px rgba(0,0,0,.45)}
#qte .kc.bad .cap{background:linear-gradient(#ffb3a8,#ff6a5a);box-shadow:0 5px 0 #a3261b,0 7px 12px rgba(0,0,0,.45)}
#qte.fail .qt{color:#ff8a7a}
#qte.win .qt{color:#bff5b0}`;
    document.head.appendChild(st);
  },
  qteBuild(Q) {
    this.qteCss();
    const el = document.createElement('div'); el.id = 'qte';
    const title = document.createElement('div'); title.className = 'qt'; title.textContent = Q.cop ? 'WRESTLE THE OFFICER OUT' : Q.gun ? 'MAKE THEM GET OUT' : 'PULL THE DRIVER OUT';
    const row = document.createElement('div'); row.className = 'row';
    Q.caps = Q.keys.map((k, i) => {
      const kc = document.createElement('div'); kc.className = 'kc' + (i ? ' wait' : ' cur');
      kc.innerHTML = `<svg class="rg" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="29" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="5"/><circle class="arc" cx="32" cy="32" r="29" fill="none" stroke="#ffd36b" stroke-width="5" stroke-linecap="round" stroke-dasharray="182.2" stroke-dashoffset="0"/></svg><div class="cap">${k.slice(3)}</div>`;
      row.appendChild(kc); return kc;
    });
    el.append(title, row);
    document.body.appendChild(el);
    Q.el = el;
  },
  startJack(c) {
    const OW = OpenWorld;
    if (this.qte || OW.car || c.wreck || c.disposed) return;
    const gun = Player.slot === 1, cop = c.driver === 'cop';
    const pool = QTE_KEYS.slice(), keys = [];
    for (let i = 0; i < (gun ? 2 : 3); i++) keys.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const Q = this.qte = { c, keys, i: 0, t: 0, win: gun ? 1.15 : cop ? 0.72 : 0.9, gun, cop, ai: c.ai, done: false };
    c.ai = { update: () => [0, 0, true] };          // they stand on the brake while you fight for the door
    c.vel.multiplyScalar(0.3);
    Player.canMove = false; Player.canShoot = false; Player.vel.set(0, 0, 0);
    this.qteBuild(Q);
    Sfx.noise({ type: 'lowpass', freq: 400, gain: 0.4, dur: 0.12 });
    if (!gun) Sfx.tone({ freq: 180, to: 120, type: 'square', gain: 0.04, dur: 0.15 });
  },
  qteTick(dt) {
    const Q = this.qte; if (!Q || Q.done) return;
    const OW = OpenWorld, c = Q.c;
    if (c.disposed || c.wreck || OW.car || OW.downing || Player.downed || Math.hypot(Player.pos.x - c.pos.x, Player.pos.z - c.pos.z) > c.T.len / 2 + 3) { this.endQte(false, true); return; }
    Q.t += dt;
    let hit = null;
    for (const k of QTE_KEYS) if (Input.pressed(k)) { hit = k; break; }
    if (hit) {
      if (hit === Q.keys[Q.i]) {
        Q.caps[Q.i].className = 'kc ok'; Q.i++; Q.t = 0;
        Sfx.tone({ freq: 520 + Q.i * 160, type: 'triangle', gain: 0.07, dur: 0.08 }); Sfx.punch(c.pos);
        if (Q.i >= Q.keys.length) { this.endQte(true); return; }
        Q.caps[Q.i].className = 'kc cur';
      } else { Q.caps[Q.i].className = 'kc bad'; this.endQte(false); return; }
    }
    if (Q.t > Q.win) { Q.caps[Q.i].className = 'kc bad'; this.endQte(false); return; }
    const arc = Q.caps[Q.i].querySelector('.arc'); if (arc) arc.setAttribute('stroke-dashoffset', (182.2 * clamp(Q.t / Q.win, 0, 1)).toFixed(1));
  },
  endQte(ok, silent) {
    const Q = this.qte; if (!Q || Q.done) return; Q.done = true;
    const OW = OpenWorld, c = Q.c;
    Player.canMove = true; Player.canShoot = true;
    if (Q.el) { Q.el.classList.add(ok ? 'win' : 'fail'); const el = Q.el; setTimeout(() => el.remove(), silent ? 0 : 450); }
    this.qte = null;
    if (silent || c.disposed) { if (!c.disposed && !c.wreck) c.ai = Q.ai; return; }
    const door = c.toWorld(c.T.w / 2 + 0.7, 0.2, 0); door.y = c.y;
    const out = c.toWorld(1, 0, 0).sub(c.pos); out.y = 0; out.normalize();    // the driver's side (+x)
    if (ok) {
      if (Q.cop) { Enemies.add(new Cop('cop', door, { yaw: c.yaw, lethal: true, alert: true })); OW.crime('cruiser', { copVictim: true }); }
      else {
        const v = Enemies.add(new Ped(door, { yaw: c.yaw + Math.PI / 2, seed: c.seed }));
        OW.crime(Q.gun ? 'gunjack' : 'carjack', { victim: v, victimCalls: true });
        if (!Q.gun) { v.knockDown(out, 3.6, { dur: rand(1.6, 2.4), from: Player.pos }); OW.later(2.4, () => this.say(v, pick(SL_LINES.jacked), 'argue', 2)); }
        else { v.panic(Player.pos, { force: true }); this.say(v, pick(SL_LINES.jacked), 'argue', 2); }
      }
      Sfx.punch(door); c.vel.set(0, 0, 0); c.vf = 0;
      OW.enterCar(c);
      return;
    }
    // it went wrong
    Sfx.deny();
    if (Q.cop) {
      c.ai = Q.ai;
      Enemies.add(new Cop('cop', door, { yaw: c.yaw, lethal: true, alert: true })); OW.crime('cruiser', { copVictim: true });
      c.driver = null; c.ai = null; c.setRider(null);
      UI.toast('The officer shoves you off and draws.', 'red', 2200);
    } else if (Math.random() < 0.5 && Q.ai) {
      c.ai = Q.ai; if (c.ai.scare) c.ai.scare();
      const f = c.fwd(); c.vel.addScaledVector(f, 7);
      Player.vel.addScaledVector(out, 5); Player.damage(6, c.pos);
      OW.crime('carjack', {}); UI.toast('They floored it.', '', 1800);
    } else {
      c.driver = null; c.ai = null; c.setRider(null); c.locked = false;
      const v = Enemies.add(new Ped(door, { yaw: c.yaw + Math.PI / 2, seed: c.seed }));
      this.init(v); v.set('brawl'); v.brawlT = rand(10, 15);
      this.say(v, pick(SL_LINES.floor), 'argue', 2);
      Player.vel.addScaledVector(out, 4);
      OW.crime('carjack', { victim: v, victimCalls: false }); UI.toast('The driver gets out swinging.', 'red', 2000);
    }
  },

  /* ================= bailing out at speed ================= */
  startTumble(o) {
    if (this.tum) return;
    const hum = makePlayerAvatar(Save.data.ap || DEFAULT_AP, {});
    hum.root.traverse(m => { if (m.isMesh) m.castShadow = true; });
    R.scene.add(hum.root);
    const f = V3(o.vel.x, 0, o.vel.z); const sp = f.length(); if (sp > 0.1) f.multiplyScalar(1 / sp); else f.set(Math.sin(o.yaw || 0), 0, Math.cos(o.yaw || 0));
    hum.root.position.copy(o.from); hum.root.rotation.y = Math.atan2(f.x, f.z);
    hum.set({ hipL: [-1.1, 0, 0.1], hipR: [-1.1, 0, -0.1], kneeL: [1.2], kneeR: [1.2], shL: [-0.6, 0, 0.4], shR: [-0.6, 0, -0.4] });
    hum.root.updateMatrixWorld(true);
    const rag = new Ragdoll(hum, V3(), null);
    rag.damp = 0.9993; rag.slide = 0.45;   // skid and roll along the road instead of sticking where you land
    const up = 2.2 + Math.min(2.5, sp * 0.06), side = o.side || V3();
    for (const k of rag.keys) {
      const v = V3(o.vel.x, up, o.vel.z).addScaledVector(side, 2.2);
      if (/head|chest|sh|el|ha/.test(k)) v.addScaledVector(f, 1.6 + sp * 0.05).y += 0.8;
      if (/ft|kn/.test(k)) v.addScaledVector(f, -1.2 - sp * 0.04);
      v.x += rand(-0.4, 0.4); v.z += rand(-0.4, 0.4);
      rag.prev[k].copy(rag.P[k]).addScaledVector(v, -1 / 120);
    }
    this.tum = { hum, rag, t: 0, acc: 0, f, dmg: o.dmg || 0, landed: false, prevPel: rag.P.pelvis.clone(), thudT: 0, camP: R.camera.position.clone() };
    Player.camLock = true; Player.vel.set(0, 0, 0); Player.holster(true); R.vmOn = false; StandCtl.desummon(true);
    HUD.show({ vitals: true, ammo: false, hotbar: false, xhair: false, stand: false });
    Sfx.whoosh();
  },
  tumbleUpdate(dt) {
    const T = this.tum, OW = OpenWorld, W = World.cur;
    T.t += dt; T.acc += dt;
    const pel = T.rag.P.pelvis;
    W._q = W.grid.near(pel.x, pel.z, 3);
    try { let n = 0; while (T.acc >= 1 / 60 && n < 4) { T.acc -= 1 / 60; T.rag.step(1 / 60); n++; } } finally { W._q = null; }
    T.rag.apply();
    // hitting the road: hurt once, thump on every bounce
    const vy = (pel.y - T.prevPel.y) / Math.max(dt, 1e-3), vh = Math.hypot(pel.x - T.prevPel.x, pel.z - T.prevPel.z) / Math.max(dt, 1e-3);
    if (pel.y < 0.45 && T.t > 0.15) {
      if (!T.landed) { T.landed = true; if (T.dmg) Player.damage(T.dmg, null); OW.shake(0.7); }
      if ((T.thudT -= dt) <= 0 && vh > 2.5) { T.thudT = 0.22; Sfx.noise({ type: 'lowpass', freq: 320, gain: Math.min(0.6, 0.15 + vh * 0.03), dur: 0.1 }); if (typeof Destruct !== 'undefined') Destruct.dust(V3(pel.x, 0.15, pel.z), 1, '#a39b8e'); }
    }
    Player.pos.set(pel.x, Math.max(0, pel.y - 0.3), pel.z); Player.vel.set((pel.x - T.prevPel.x) / Math.max(dt, 1e-3), 0, (pel.z - T.prevPel.z) / Math.max(dt, 1e-3));
    T.prevPel.copy(pel);
    // a chase cam that follows the tumble
    const want = V3(pel.x - T.f.x * 4.4, pel.y + 2.1, pel.z - T.f.z * 4.4);
    T.camP.lerp(want, 1 - Math.exp(-5 * dt));
    R.camera.position.copy(T.camP); R.camera.lookAt(pel.x, pel.y + 0.2, pel.z);
    if ((T.t > 1.3 && T.rag.sleep) || T.t > 4.5 || (OW.downing && T.t > 2.4)) this.endTumble();
  },
  endTumble() {
    const T = this.tum; if (!T) return; this.tum = null;
    const pel = T.rag.P.pelvis, OW = OpenWorld;
    if (T.hum.root.parent) T.hum.root.parent.remove(T.hum.root); if (T.hum.dispose) T.hum.dispose();
    Player.pos.set(pel.x, Math.max(0, pel.y - 0.15), pel.z); Player.vel.set(0, 0, 0); Player.onGround = false;
    Player.yaw = Math.atan2(-T.f.x, -T.f.z); Player.pitch = -0.3; Player.camLock = false;
    if (OW.downing) return;
    Player.camFx.dy = -1.15; Player.camFx.roll = 0.5; Player.canMove = false;
    this.getUp = { t: 0 };
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: !!StandCtl.id }); HUD.hotbar();
  },
  getUpTick(dt) {
    const G = this.getUp; if (!G) return;
    G.t += dt; const k = clamp(G.t / 0.9, 0, 1), s = k * k * (3 - 2 * k);
    Player.camFx.dy = -1.15 * (1 - s); Player.camFx.roll = 0.5 * (1 - s) * (1 - s);
    if (k >= 1) { Player.camFx.dy = 0; Player.camFx.roll = 0; Player.canMove = true; this.getUp = null; }
  },

  /* ---------- every frame, after the people have moved ---------- */
  update(dt) {
    if (Game.mode !== OpenWorld) return;
    this.dirT -= dt; if (this.dirT <= 0) { this.dirT = 0.5; this.director(); }
    this.dodge();
    this.separate();
    this.bubblesTick(dt);
    this.qteTick(dt);
    this.getUpTick(dt);
  }
};

/* ---------------- wiring ---------------- */
(function hookStreetLife() {
  for (const C of [Ped, Cop]) {
    C.prototype.knockDown = slKnockDown;
    C.prototype.kdUpdate = slKdUpdate;
    const baseUpdate = C.prototype.update;
    C.prototype.update = function (dt, targets) {
      if (this.dead) { if (this.kd) this.kd = null; return baseUpdate.call(this, dt, targets); }
      if (this.kd) { owCommon(this, dt); this.kdUpdate(dt); return; }
      if (this.stun > 0 || Game.mode !== OpenWorld) return baseUpdate.call(this, dt, targets);
      if (this.ow === 'ped' && StreetLife.pedTick(this, dt)) return;
      if (this.ow === 'cop' && StreetLife.copTick(this, dt)) return;
      return baseUpdate.call(this, dt, targets);
    };
  }
  // people: body language, and getting knocked down or fighting back when hit
  const baseAnim = Ped.prototype.anim;
  Ped.prototype.anim = function (dt, speed) { baseAnim.call(this, dt, speed); if (!this.kd && this.state !== 4) StreetLife.pose(this, dt, speed); };
  const pedHit = Ped.prototype.hit;
  Ped.prototype.hit = function (d, o = {}) {
    const kind = this._hitKind; this._hitKind = null;
    if (this.kd) { Enemy.prototype.hit.call(this, d, o); return; }
    StreetLife.release(this);
    if (this.fight && !this.fight.done) StreetLife.endFight(this.fight, null, null);
    pedHit.call(this, d, o);
    if (this.dead) return;
    if (kind === 'car' || kind === 'boom') { this.knockDown(o.dir || V3(0, 0, 1), Math.max(3, Math.min(9, o.force || 4)), { dur: rand(2.4, 3.6), from: Player.pos }); return; }
    StreetLife.init(this);
    if (this.brave && o.byMe !== false && (!kind || kind === 'fist' || kind === 'upper') && !OpenWorld.car && Player.slot !== 1 && !StandCtl.summoned && this.hp > this.maxHp * 0.35 && !this.clerk) {
      this.set('brawl'); this.brawlT = rand(10, 16); this.punchCd = 0.4; StreetLife.say(this, pick(SL_LINES.brave), 'argue', 2);
    }
  };
  const copHit = Cop.prototype.hit || Enemy.prototype.hit;
  Cop.prototype.hit = function (d, o = {}) {
    const kind = this._hitKind; this._hitKind = null;
    if (this.duty) StreetLife.endDuty(this);
    copHit.call(this, d, o);
    if (!this.dead && !this.kd && (kind === 'car' || kind === 'boom')) this.knockDown(o.dir || V3(0, 0, 1), Math.max(3, Math.min(9, o.force || 4)), { dur: rand(1.8, 2.6) });
  };
  // remember what kind of hit it was (cars and blasts knock people flat)
  const dmgBase = Combat.damageEnemy;
  Combat.damageEnemy = function (e, d, o = {}) { if (e) e._hitKind = o.kind || null; return dmgBase.call(this, e, d, o); };
  // carjacking becomes a struggle
  OpenWorld.jack = function (c) { StreetLife.startJack(c); };
  const baseInt = OpenWorld.interactUpdate;
  OpenWorld.interactUpdate = function (dt) { if (StreetLife.qte || StreetLife.tum) { HUD.interact(null); this.carIntOpt = null; return; } return baseInt.call(this, dt); };
  const baseExit = OpenWorld.exit;
  OpenWorld.exit = function () { StreetLife.reset(); return baseExit.apply(this, arguments); };
})();
