'use strict';
/* =========================================================
   heist.js — heist rules (sneaky / loud), bystanders, escalation,
              co-op sync (host-authoritative)
   ========================================================= */

/* RemotePlayer (co-op teammates) lives in downs.js together with downs, revives and custody */
/* ---------------- the heist mode ---------------- */
const Heist = {
  active: false,
  async start(o) {
    this.def = HEIST_BY_ID[o.h] || HEISTS[0]; this.diff = DIFFS[o.d] || DIFFS.normal; this.seed = o.seed >>> 0;
    this.ap = o.ap === 'loud' ? 'loud' : 'stealth';
    this.host = !!o.host; this.members = (o.members && o.members.length ? o.members : [Net.myPeer || 'me']).slice(0, 4);
    this.solo = this.members.length <= 1 || !Net.proom;
    Object.assign(this, { active: true, ended: false, t: 0, alarm: false, alarmT: 0, alarmWhy: '', wave: 0, waveT: 0, spawnQ: [], spawnT: 0, secured: [], hold: { key: null, t: 0 }, sendT: 0, kills: 0, myBags: 0, lastSecureReq: 0, F: {}, teamMasked: this.ap === 'loud', maskedMid: false, heli: null, heliM: null, civs: [], SU: [], brokenG: new Set(), perT: 0, laserT: 0, _escNote: false, _objT: 0 });
    this.remotes = new Map();
    Net.loc = 'heist'; Net.setLobby();
    await UI.fade(true, 500);
    UI.closeMenu(); $('#hubHud').hidden = true; $('#hoverTag').hidden = true; $('#custom').hidden = true;
    const W = buildHeistMap(this.def, this.seed);
    Game.setWorld(W, { fov: true });
    Sfx.ambience('outdoor');
    this.loot = W.loot;
    Player.mode = this; Game.mode = this;
    const mi = Math.max(0, this.members.indexOf(Net.myPeer));
    const loud = this.ap === 'loud';
    Player.reset((loud ? W.spawnLoud : W.spawn).clone().add(V3((mi % 2 ? 1 : -1) * Math.ceil(mi / 2) * 1.2, 0, 0)), loud ? W.yawLoud : W.yaw);
    Player.loadout({});
    StandCtl.setup();
    this.initLife();
    Player.stealth = !loud; Player.canMask = !loud; Player.setMasked(loud);
    HUD.hotbar();
    this.spawnCivs();
    if (this.host) this.spawnGuards();
    this.bindNet();
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: !!StandCtl.id, heist: true, objective: true });
    Game.fps = true;
    UI.objective(this.objectiveText());
    await UI.fade(false, 600);
    UI.banner(this.def.name.toUpperCase(), `${this.def.loc} · ${this.diff.name} · ${loud ? 'LOUD' : 'SNEAKY'}`);
    setTimeout(() => {
      if (!this.active) return;
      UI.toast(loud ? 'Loud: masks on. People will call Howler or run. Hold E on them to hang up their call and make them sit down.' : 'Sneaky: no mask, so you look like a normal customer. Stay out of restricted areas when people can see you. No running or weapons. Press Shift to mask up and go loud (−10% pay).', '', 8000);
    }, 1600);
    setTimeout(() => {
      if (!this.active) return;
      UI.toast(this.solo ? 'If Howler takes you down, Meryl can trade one hostage to get you back. After that, the job is over.' : 'One down per life: if you drop, crawl to a teammate and they hold E to get you up. A second drop (or bleeding out) means Howler takes you, and Meryl can trade one hostage per player.', '', 8000);
    }, 10500);
    Game.requestControl();
  },
  spawnCivs() {
    const W = World.cur, rr = mulberry32(this.seed ^ 0xc1c1), spec = W.layout.civ;
    let n = 0;
    for (const [look, f, where, count] of spec) for (let i = 0; i < count; i++) {
      let pos, spots = null, yaw = rr() * TAU;
      if (where === 'fix') { const fx = (W.fix[f] || [])[i]; if (!fx) continue; pos = fx.p.clone(); yaw = fx.yaw; }
      else { const list = (W.spots[f] || {})[where] || []; if (!list.length) continue; pos = list[(rr() * list.length) | 0].clone(); spots = list; }
      const c = new Civilian(pos, { id: n++, seed: rr(), look, spots, exits: W.exits, remote: !this.host, yaw });
      c.fixed = where === 'fix';
      this.civs.push(c);
    }
  },
  spawnGuards() {
    const W = World.cur, rr = mulberry32(this.seed ^ 0x51ed), gf = W.layout.gf;
    for (let i = 0; i < this.def.guards; i++) {
      const sp = W.spots[gf[i % gf.length]]; if (!sp) continue;
      const all = sp.pub.concat(sp.res); if (all.length < 2) continue;
      const pts = []; for (let k = 0; k < 3; k++) pts.push(all[(rr() * all.length) | 0].clone());
      const e = Enemies.add(new Enemy('guard', pts[0], { patrol: pts, hpMul: this.diff.hp, dmgMul: this.diff.dmg, id: ENEMY_SEQ++, seed: rr() }));
      e.yaw = rr() * TAU;
    }
  },
  bindNet() {
    if (this.solo) return;
    Net.on('act', m => { if (!this.host || !this.active) return; this.apply(m.data || {}, m.peer); });
    Net.on('pdmg', m => { const d = m.data || {}; if (d.t === Net.myPeer && this.active) Player.damage(+d.d || 0, V3(+d.x || 0, 0, +d.z || 0)); });
    Net.on('fx', m => { if (!this.active || m.sameTab) return; this.onFx(m.data || {}, m.peer); });
    Net.on('hend', m => { if (!this.active || this.host) return; const d = m.data || {}; this.finish({ ok: !!d.ok, sec: Array.isArray(d.sec) ? d.sec.filter(t => LOOT_INFO[t]) : [], alarm: !!d.alarm, t: d.t | 0, reason: String(d.reason || '').slice(0, 80), ap: d.ap === 'loud' ? 'loud' : 'stealth', mm: !!d.mm }); });
    Net.on('peers', ch => {
      if (!this.active) return;
      for (const p of ch.left) {
        const rp = this.remotes.get(p.peer); if (rp) { rp.dispose(); this.remotes.delete(p.peer); }
        if (!this.host && p.peer === this.members[0]) this.finish({ ok: false, sec: [], alarm: this.alarm, t: this.t | 0, reason: 'The host left the heist.', ap: this.ap });
      }
    });
  },
  unbindNet() { for (const t of ['act', 'pdmg', 'fx', 'hend', 'peers']) Net.on(t, null); },
  /* ---- small queries used by the map and objectives ---- */
  me() { return Net.myPeer || 'me'; },
  loudNow() { return this.alarm || this.teamMasked; },
  lootLeft(type) { return this.loot.some(l => l.type === type && l.state === 0); },
  drillText(id) { const D = World.cur.drills.find(d => d.id === id); if (!D || D.st === 0) return null; if (D.st === 2) return null; return D.jam ? `The drill jammed! Fix it` : `Defend the drill (${Math.floor(D.p * 100)}%)`; },
  isMasked(peer) { if (peer === this.me() || peer === Net.myPeer) return Player.masked; const rp = this.remotes.get(peer); return !!(rp && rp.mk); },
  posOf(peer) { if (peer === this.me() || peer === Net.myPeer) return Player.pos; const rp = this.remotes.get(peer); return rp ? rp.pos : null; },
  toastFor(peer, msg) { if (peer === this.me() || peer === Net.myPeer) UI.toast(msg); else if (!this.solo) Net.pemit('fx', { k: 'toast', t: peer, m: msg }); },
  canEscape() { return this.secured.length >= this.def.req && (!this.def.special || this.secured.includes(this.def.special)); },
  objectiveText() {
    if (this.canEscape()) return 'Escape! Get to the van out back and hold E. (More loot = more money.)';
    const need = Math.max(0, this.def.req - this.secured.length);
    const main = HEIST_OBJ[this.def.id](this);
    const bags = need > 0 ? `Secure ${need} more bag${need === 1 ? '' : 's'} at the van out back` : '';
    return [main, bags].filter(Boolean).join(' · ');
  },
  setFlag(k, v = 1) {
    if (this.F[k] === v) return;
    this.F[k] = v;
    const fx = World.cur && World.cur.flagFx[k]; if (fx) fx(v, this);
    UI.objective(this.objectiveText());
  },
  /* ---- actions: the host applies them, clients send them ---- */
  request(a) { if (this.host) this.apply(a, this.me()); else Net.pemit('act', a); },
  apply(a, peer) {
    const W = World.cur, L = a.i != null && a.a !== 'civ' ? this.loot[a.i | 0] : null;
    if (a.a === 'grab' && L) {
      if (this.loot.some(x => x.state === 1 && x.holder === peer)) return;
      if ((L.state === 0 && this.accessible(L)) || (L.state === 3 && !L.flying)) { L.state = 1; L.holder = peer; L.flying = false; }
    } else if (a.a === 'throw' && L) {
      if (L.state === 1 && L.holder === peer && Array.isArray(a.p) && Array.isArray(a.v)) { L.state = 3; L.pos.set(+a.p[0], +a.p[1], +a.p[2]); L.vel.set(clamp(+a.v[0], -15, 15), clamp(+a.v[1], -15, 15), clamp(+a.v[2], -15, 15)); L.flying = true; L.thrower = peer; }
    } else if (a.a === 'secure' && L) {
      if (L.state === 1 && L.holder === peer) this.secureLoot(L, peer);
    } else if (a.a === 'use') {
      const it = W.inter.find(x => x.k === a.k); if (!it) return;
      const m = this.isMasked(peer), p = this.posOf(peer);
      if (p && p.distanceTo(it.pos) > (it.r || 2.3) + 2) return;
      if (!it.text(this, m) || (it.dim && it.dim(this, m))) return;
      it.act(this, peer, m);
    } else if (a.a === 'civ') {
      const c = this.civs[a.i | 0], p = this.posOf(peer);
      if (c && c.state !== 3 && c.state !== 4 && this.isMasked(peer) && p && p.distanceTo(c.pos) < 5.5) { c.subdue(); if (!this.solo) Net.pemit('fx', { k: 'getdown', i: c.id }); this.onGetDown(c); }
    } else if (a.a === 'laser') { if (!this.alarm) this.triggerAlarm('laser'); }
    else if (a.a === 'noise') { const p = this.posOf(peer); if (p && ['stand', 'force', 'punch'].includes(a.k)) this.onNoise(p, a.k, true); }
    else if (a.a === 'escape' && this.canEscape()) this.end(true);
    else if (a.a === 'hits' && Array.isArray(a.h)) {
      for (const r of a.h.slice(0, 40)) if (Array.isArray(r)) this.apply({ a: 'hit', e: r[0], d: r[1], s: r[2], b: r[3], px: r[4], pz: r[5], j: r[6] }, peer);
    } else if (a.a === 'hit') {
      const e = Enemies.byId.get(a.e | 0); if (!e || e.dead) return;
      const rp = this.remotes.get(peer); const hdir = rp ? e.pos.clone().sub(rp.pos).setY(0).normalize() : null;
      Combat.damageEnemy(e, clamp(+a.d || 0, 0, 400), { dir: hdir, stun: clamp(+a.s || 0, 0, 6), book: clamp(+a.b || 0, 0, 6), jam: clamp(+a.j || 0, 0, 5), push: (a.px || a.pz) ? V3(clamp(+a.px, -12, 12), 0, clamp(+a.pz, -12, 12)) : null, byMe: false, by: peer });
    }
    else if (a.a === 'sx') SX.net(a, peer);
  },
  onGetDown(c) { Sfx.tone({ freq: 160, to: 120, type: 'sawtooth', gain: 0.05, dur: 0.18 }); FX.text(c.headPos().add(V3(0, 0.45, 0)), 'GET DOWN!', '#ffd36b', 0.32, 0.9); },
  accessible(L) {
    const W = World.cur;
    if (L.needGlass != null && W.glass[L.needGlass] && W.glass[L.needGlass].alive) return false;
    if (L.needFlag && !this.F[L.needFlag]) return false;
    return true;
  },
  startDrill(id) {
    const D = World.cur.drills.find(d => d.id === id); if (!D || D.st) return;
    D.st = 1; D.p = 0; D.jam = false; D.ji = 0; D.jams = [0.28 + Math.random() * 0.15, 0.62 + Math.random() * 0.15];
    this.onNoise(D.pos, 'drill');
  },
  secureLoot(L, peer) {
    L.state = 2; L.holder = null; L.flying = false; this.secured.push(L.type);
    if (peer === this.me() || peer === Net.myPeer) this.onMySecure(L);
    else if (!this.solo) Net.pemit('fx', { k: 'secured', i: L.i, by: peer });
    UI.objective(this.objectiveText());
    if (this.canEscape() && !this._escNote) { this._escNote = true; UI.banner('ESCAPE AVAILABLE', 'Get to the van'); }
  },
  onMySecure(L) {
    Sfx.cash(); UI.toast(`${LOOT_INFO[L.type].name} secured (+${fmtMoney(LOOT_INFO[L.type].value * this.diff.mult)})`, 'gold', 2200);
    Save.data.stats.bags++; this.myBags++; Progress.add('bagman');
  },
  breakGlass(i, byMe, fromNet) {
    const W = World.cur, g = W && W.glass[i]; if (!g || !g.alive) return;
    g.alive = false; g.mesh.visible = false; this.brokenG.add(i); FX.shards(g.center, g.big ? 34 : 18); Sfx.glass(g.center);
    if (byMe) { Save.data.stats.windows++; Progress.add('glazier'); }
    if (!fromNet && !this.solo) Net.pemit('fx', { k: 'glass', i });
    // a November Rain burst breaks it quietly: the Stand code decides who gets blamed
    if (this.host && !this._quietGlass) this.onNoise(g.center, 'glass', true);
  },
  onFx(d, peer) {
    if (d.k === 'glass') this.breakGlass(d.i | 0, false, true);
    else if (d.k === 'kill' && d.by === Net.myPeer) this.creditKill();
    else if (d.k === 'secured' && d.by === Net.myPeer) { const L = this.loot[d.i | 0]; if (L) this.onMySecure(L); }
    else if (d.k === 'revive' && d.t === Net.myPeer) this.revive(typeof d.by === 'string' ? d.by : peer);
    else if (d.k === 'toast' && d.t === Net.myPeer) UI.toast(String(d.m || '').slice(0, 120));
    else if (d.k === 'getdown') { const c = this.civs[d.i | 0]; if (c) this.onGetDown(c); }
    else if (d.k === 'heli' && Array.isArray(d.p) && this.heliM) { const a = this.heliM.group.position.clone().add(V3(0, -1, 0)); FX.tracer(a, V3(+d.p[0], +d.p[1], +d.p[2]), '#ffcf8a'); Sfx.shot('smg', a); }
    else if (d.k === 'boom' && Array.isArray(d.p)) { const p = V3(+d.p[0], +d.p[1], +d.p[2]); FX.explosion(p, 4); Sfx.boom(p); if (this.host) this.triggerAlarm('noise'); }
    else SK.onFx(d, peer);
  },
  creditKill() {
    this.kills++; Save.data.stats.kills++; Progress.add('hr');
    if (Player.gun) Player.gun.reserve += Math.round(Player.gun.def.mag * 0.35);
  },
  /* ---- hooks from play.js ---- */
  onEnemyDeath(e, o) {
    if (o.byMe) this.creditKill();
    else if (this.host && o.by && o.by !== Net.myPeer && !this.solo) Net.pemit('fx', { k: 'kill', e: e.id, by: o.by });
  },
  /* noise: host decides who hears it. Clients forward the kinds the host can't see. */
  onNoise(p, kind, fromHost) {
    if (kind === 'boom' && !this.solo && !fromHost) Net.pemit('fx', { k: 'boom', p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)] });
    if (!this.host) { if (['stand', 'force', 'punch'].includes(kind)) Net.pemit('act', { a: 'noise', k: kind }); return; }
    const R0 = { shot: 30, boom: 40, glass: 14, stand: 9, force: 12, drill: 24, punch: 5 }[kind] || 10;
    if (!this.alarm) {
      if (kind === 'shot' || kind === 'boom' || kind === 'drill') this.triggerAlarm(kind === 'drill' ? 'drill' : 'shot');
      else for (const e of Enemies.list) if (!e.dead && e.type === 'guard' && e.pos.distanceTo(p) < R0) { this.triggerAlarm('noise'); break; }
    }
    for (const c of this.civs) if (c.state === 0 && c.pos.distanceTo(p) < R0) c.scare(0.5);
  },
  onAlert() { if (this._noAlert) return; if (this.host) this.triggerAlarm('guard'); },
  /* Big Mouth: whatever a disguised player did gets pinned on the bystander they copied */
  blameDisguise(peer, dz) {
    if (!this.host || !Array.isArray(dz)) return;
    for (const e of Enemies.list) if (!e.dead && !e.alert) e.sus = 0;
    for (const c of this.civs) c.sus = 0;
    for (const cam of World.cur.cams) cam.sus = 0;
    const c = this.civs[dz[2] | 0];
    if (c && c.state === 0) { c.blamed = true; FX.text(c.headPos().add(V3(0, 0.5, 0)), "IT WASN'T ME!", '#ff6b5c', 0.36, 1.6); c.state = 1; c.fleeT = 0; c.goal = null; }
    if (peer === this.me() || peer === Net.myPeer) BM.dropDisguise('blamed');
    else if (!this.solo) Net.pemit('fx', { k: 'dzoff', t: peer });
  },
  onStand() { },
  onStandFx() { },
  onMask() { HUD.hotbar(); if (this.host && !this.teamMasked) this.onTeamMasked(true); },
  onTeamMasked(byMe) {
    if (this.teamMasked) return;
    this.teamMasked = true;
    if (this.ap === 'stealth') this.maskedMid = true;
    UI.banner('MASKS ON', 'The crew is compromised. Everyone sees you as a threat now.');
    if (!Player.masked) UI.toast('Someone in your crew masked up. Press Shift to put on your mask: your weapons stay locked until you do.', 'gold', 5000);
    UI.objective(this.objectiveText());
  },
  /* onPlayerDown, revive, die, custody and respawn live in downs.js */
  myCarry() { const me = this.me(); return this.loot.find(l => l.state === 1 && l.holder === me) || null; },
  targets() {
    const W = World.cur;
    const st = this.lifeSt();
    const out = [{ pos: Player.pos, local: true, peer: this.me(), st, alive: st <= 1, downed: st === 1, moving: Math.hypot(Player.vel.x, Player.vel.z) > 2, masked: Player.masked || Player.maskT > 0, bag: !!this.myCarry() }];
    for (const [peer, rp] of this.remotes) out.push({ pos: rp.pos, local: false, peer, st: rp.st, alive: rp.st <= 1, downed: rp.st === 1, moving: rp.moving, masked: rp.mk, bag: rp.bagOn });
    for (const t of out) t.zone = W.zoneAt(t.pos);
    // Stand states: invisible (Big Mouth), disguised (Big Mouth), low blame (DO the HUSTLE)
    Object.assign(out[0], SK.localFlags());
    for (let i = 1; i < out.length; i++) Object.assign(out[i], SK.remoteFlags(this.remotes.get(out[i].peer)));
    return out;
  },
  /* 3 = hostile (masked crew), 2 = suspicious (restricted area or carrying loot), 0 = a normal person */
  threat(t) { if (!t.alive || t.iv) return 0; if (this.teamMasked || t.masked) return 3; if (t.bag || t.zone) return 2; return 0; },
  triggerAlarm(why) {
    if (this.alarm) return;
    this.alarm = true; this.alarmT = this.t; this.alarmWhy = why; this.waveT = 22;
    for (const e of Enemies.list) e.alert = true;
    this.alarmFx(why);
    if (this.host) {
      for (const d of Object.values(World.cur.doors)) if (d.lock === 'card') this.setFlag('d_' + d.id, 1);
      for (const c of this.civs) if (c.state === 0 && Math.random() < 0.65) c.scare(0.3);
    }
  },
  alarmFx(why) {
    Sfx.alarmOn(true);
    const msgs = { guard: 'A guard spotted you.', trespass: 'You were caught somewhere you should not be.', camera: 'A camera caught you.', call: 'Someone got through to Howler.', noise: 'Someone heard that.', shot: 'Gunshots! Howler is on the way.', drill: 'The drill is loud. Howler is on the way.', laser: 'You tripped the laser grid.' };
    UI.banner('ALARM!', msgs[why] || 'Howler is on the way.');
    if (!Player.masked && Player.maskT <= 0) UI.toast('The alarm is up! Press Shift to put your mask on.', 'gold', 4500);
    UI.objective(this.objectiveText());
  },
  onCivCall(c) {
    // a bystander who caught Big Mouth lifting their ID calls a few agents straight over
    if (c.bmCall) {
      c.bmCall = false;
      const sp = World.cur.enemySpawns || [];
      if (sp.length) { const at = pick(sp); for (let i = 0; i < 3; i++) Enemies.add(new Enemy('grunt', at.clone().add(V3(rand(-2, 2), 0, rand(-2, 2))), { hpMul: this.diff.hp, dmgMul: this.diff.dmg })); }
      UI.toast('The bystander called Howler on you. Agents are on their way!', '', 2800);
      return;
    }
    if (!this.alarm) this.triggerAlarm('call');
    else { this.waveT = Math.max(5, this.waveT - 6); UI.toast('A bystander got through to Howler. Reinforcements are coming sooner.', '', 2600); }
  },
  /* ---- per-frame ---- */
  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const W = World.cur;
    Player.update(dt);
    StandCtl.update(dt);
    if (!this.solo) {
      for (const p of Net.ppeers()) {
        if (p.sameTab || !this.members.includes(p.peer) || !p.presence || !p.presence.p) continue;
        let rp = this.remotes.get(p.peer);
        if (!rp) { rp = new RemotePlayer(p.peer, p.presence); this.remotes.set(p.peer, rp); }
        rp.sync(p.presence);
        if (!this.host && p.peer === this.members[0] && p.presence.H) this.applyHostState(p.presence.H);
      }
      for (const rp of this.remotes.values()) rp.update(dt);
    }
    const T = this.targets();
    if (this.host) this.hostUpdate(dt, T);
    else { Enemies.update(dt, T); for (const c of this.civs) c.update(dt); }
    this.updateCams(dt); this.updateLasers(dt); this.updateHeli(dt); this.updateDoors(dt); this.updateDrillFx();
    this.updateLootVisuals(dt);
    this.updateInteract(dt);
    this.updateLife(dt);
    if (Input.pressed('KeyG') && Player.enabled) { const c = this.myCarry(); if (c) { const f = Player.forward(); this.request({ a: 'throw', i: c.i, p: [+(Player.pos.x + f.x * 0.6).toFixed(2), +(Player.pos.y + 1.3).toFixed(2), +(Player.pos.z + f.z * 0.6).toFixed(2)], v: [+(f.x * 9).toFixed(2), +(f.y * 9 + 3).toFixed(2), +(f.z * 9).toFixed(2)] }); Sfx.whoosh(); } }
    const c = this.myCarry();
    if (c && W.zone && Player.pos.distanceTo(W.zone.c) < W.zone.r && this.t - this.lastSecureReq > 0.8) { this.lastSecureReq = this.t; this.request({ a: 'secure', i: c.i }); }
    Player.carry = c ? { i: c.i, heavy: !!LOOT_INFO[c.type].heavy, type: c.type } : null;
    W.zoneLabel.material.color.set(this.canEscape() ? '#ffd36b' : '#ffffff');
    // sneaky HUD: where am I, and how suspicious do people find me?
    const sneaking = !this.alarm && !this.teamMasked && !Player.masked;
    if (sneaking) { const z = W.zoneAt(Player.pos); HUD.zone(c ? 'CARRYING LOOT · PEOPLE WILL NOTICE' : z ? 'RESTRICTED · ' + z : null); } else HUD.zone(null);
    const mi = this.members.indexOf(this.me()), v = ((this.SU[mi >= 0 ? mi : 0]) | 0) / 100;
    const det = $('#detect'); det.style.opacity = !this.alarm && v > 0.04 ? 0.4 + v * 0.6 : 0; det.textContent = v > 0.7 ? '!' : '?'; det.style.color = v > 0.7 ? '#ff6b5c' : '#ffd36b';
    this.sendT -= dt;
    if (!this.solo && this.sendT <= 0) { this.sendT = 1 / 12; this.sendPresence(); }
    this.updatePanel();
    HUD.update();
    FX.update(dt); FX.tickLight(dt);
    if ((this._objT -= dt) <= 0) { this._objT = 0.5; UI.objective(this.objectiveText()); }
  },
  hostUpdate(dt, T) {
    if (!this.teamMasked && T.some(t => t.masked && t.alive)) this.onTeamMasked();
    this.perceive(dt, T);
    const threats = T.filter(t => this.threat(t) === 3).map(t => t.pos);
    const ctx = { onCall: c => this.onCivCall(c), threats, crowd: this.civs };
    for (const c of this.civs) c.update(dt, ctx);
    if (this.alarm) this.updateWaves(dt);
    Enemies.update(dt, T);
    for (const D of World.cur.drills) {
      if (D.st !== 1 || D.jam) continue;
      D.p += dt / (D.dur * (1 + 0.1 * (this.members.length - 1)));
      if (D.ji < D.jams.length && D.p >= D.jams[D.ji]) { D.jam = true; D.ji++; UI.banner('DRILL JAMMED', 'Fix it (hold E at the drill)'); }
      if (D.p >= 1) { D.p = 1; D.st = 2; this.setFlag(D.flag, 1); }
    }
    for (const L of this.loot) if (L.flying) this.simBag(L, dt);
    // solo: over once there are no hostages left. co-op: over once nobody is standing (no one left to trade for)
    const gone = T.every(t => t.st >= (this.solo ? 3 : 2));
    this.allGoneT = gone ? (this.allGoneT || 0) + dt : 0;
    if (this.allGoneT > 7) this.end(false, this.solo ? 'Howler took you, and Meryl had no hostages left to trade.' : 'Nobody on the crew was left standing. Howler took everyone.');
  },
  perceive(dt, T) {
    this.perT -= dt; if (this.perT > 0) return;
    const step = 0.15 - this.perT; this.perT = 0.15;
    const W = World.cur, su = new Map();
    const heads = T.map(t => V3(t.pos.x, t.pos.y + (t.downed ? 0.5 : 1.5), t.pos.z));
    const bump = (peer, v) => su.set(peer, Math.max(su.get(peer) || 0, v));
    if (!this.alarm) {
      for (const e of Enemies.list) {
        if (e.dead || e.type !== 'guard' || e.alert) continue;
        let best = null, rate = 0, bth = 0;
        const fwd = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)), hp = e.headPos();
        T.forEach((t, i) => {
          const th = this.threat(t); if (!th) return;
          const d = t.pos.clone().sub(e.pos); if (Math.abs(d.y) > 2.4) return; d.y = 0; const dist = d.length();
          if (dist > 16) return; if (dist > 2 && d.normalize().dot(fwd) < 0.5) return;
          if (!losClear(hp, heads[i])) return;
          // distracted guards (November Rain) and low-blame players (DO the HUSTLE) are noticed far less
          const r = (th === 3 ? 2.8 : 1.25) * lerp(1.7, 0.45, dist / 16) * (t.moving ? 1.25 : 1) * (e.sx && e.sx.distT > 0 ? 0.35 : 1) * (t.lb ? 0.25 : 1);
          if (r > rate) { rate = r; best = t; bth = th; }
        });
        if (best) {
          e.sus = Math.min(1.05, e.sus + rate * step); e.susTarget = best.pos.clone(); bump(best.peer, e.sus);
          if (e.sus >= 1 && best.dz) { this.blameDisguise(best.peer, best.dz); continue; }
          if (e.sus >= 1) { this.triggerAlarm(bth === 3 ? 'guard' : 'trespass'); break; }
        }
        else e.sus = Math.max(0, e.sus - step * 0.3);
      }
      if (!this.alarm && !this.F.cams) for (const c of W.cams) {
        let seen = null;
        T.forEach((t, i) => {
          if (seen) return; const th = this.threat(t); if (!th) return;
          const d = heads[i].clone().sub(c.pos), dist = d.length(); if (dist > 14) return;
          const hd = Math.hypot(d.x, d.z) || 1; if ((Math.sin(c.curYaw) * d.x + Math.cos(c.curYaw) * d.z) / hd < 0.74) return;
          if (!losClear(c.pos, heads[i])) return; seen = t;
        });
        if (seen) {
          c.sus = Math.min(1.05, c.sus + step * (this.threat(seen) === 3 ? 1.7 : 0.6) * (seen.lb ? 0.25 : 1)); bump(seen.peer, c.sus);
          if (c.sus >= 1 && seen.dz) { this.blameDisguise(seen.peer, seen.dz); continue; }
          if (c.sus >= 1) { this.triggerAlarm('camera'); break; }
        }
        else c.sus = Math.max(0, c.sus - step * 0.4);
      }
    }
    for (const c of this.civs) {
      if (c.state !== 0) continue;
      let best = null, bth = 0;
      T.forEach((t, i) => { const th = this.threat(t); if (!th || th < bth) return; if (th === 2 && !(t.bag || c.look === 'staff')) return; if (!c.sees(heads[i], th === 3 ? 18 : 13)) return; best = t; bth = th; });
      if (!best) { c.sus = Math.max(0, c.sus - step * 0.3); continue; }
      if (bth === 3) { c.scare(c.look === 'staff' ? 0.6 : 0.45); continue; }
      c.sus += step * (best.bag ? 1.2 : 0.85) * (c.distT > 0 ? 0.35 : 1) * (best.lb ? 0.25 : 1); bump(best.peer, c.sus * 0.9);
      if (c.sus >= 1 && best.dz) { c.sus = 0; this.blameDisguise(best.peer, best.dz); continue; }
      if (c.sus >= 1) { c.sus = 0; c.startCall(); UI.toast('Someone saw you and is calling Howler!', '', 2600); }
    }
    this.SU = this.members.map(p => Math.round(clamp(su.get(p) || 0, 0, 1) * 100));
  },
  updateWaves(dt) {
    const W = World.cur;
    this.waveT -= dt;
    if (this.waveT <= 0) {
      this.wave++; this.waveT = Math.max(24, 44 - this.wave * 3);
      const n = Math.round((this.def.waveBase + this.wave * 1.8) * this.diff.wave * (1 + 0.35 * (this.members.length - 1)));
      const swat = this.wave >= 3 ? Math.min(0.38, 0.12 + this.wave * 0.04) : 0;
      for (let i = 0; i < n; i++) { const r = Math.random(); this.spawnQ.push(this.wave >= 4 && r < 0.08 ? 'heavy' : r < 0.08 + swat ? 'swat' : r < 0.36 + swat ? 'brawler' : 'grunt'); }
      UI.banner(`ASSAULT WAVE ${this.wave}`, this.wave >= 3 ? 'Howler SWAT is in the response team' : 'Howler response team incoming');
    }
    this.spawnT -= dt;
    const cap = 10 + 2 * this.members.length + Math.min(8, this.wave);
    if (this.spawnQ.length && this.spawnT <= 0 && Enemies.alive().length < cap) {
      this.spawnT = 0.6;
      const q = this.spawnQ.shift(), obj = typeof q === 'object' && q, type = obj ? q.type : q;
      const sp = ((obj && obj.at) || pick(W.enemySpawns)).clone().add(V3(rand(-2, 2), 0, rand(-2, 2)));
      Enemies.add(new Enemy(type, sp, { hpMul: this.diff.hp, dmgMul: this.diff.dmg, id: ENEMY_SEQ++ }));
    }
    if (!this.heli && this.t - this.alarmT > 140) { this.heli = { ang: rand(0, TAU), dropT: 14, fireT: 5, k: 0 }; UI.banner('HELICOPTER', 'Howler air support has arrived'); }
  },
  heliPos(ang) { const b = World.cur.b, r = Math.max(b.BW, b.BD) / 2 + 14; return V3(Math.cos(ang) * r, (b.maxF + 1) * b.FH + 12, b.BD / 2 + Math.sin(ang) * r); },
  updateHeli(dt) {
    const H = this.heli; if (!H) return;
    if (!this.heliM) { this.heliM = makeHelicopter(); R.scene.add(this.heliM.group); }
    if (this.host) H.ang += dt * 0.16;
    H.k = Math.min(1, H.k + dt * 0.25);
    const p = this.heliPos(H.ang); p.y += (1 - smooth(H.k)) * 45;
    const m = this.heliM;
    m.group.position.lerp(p, this.host ? 1 : 1 - Math.exp(-4 * dt)); m.group.rotation.set(0.08, -H.ang, 0.12);
    m.rotor.rotation.y += dt * 32; m.tailRotor.rotation.x += dt * 44;
    this._hb = (this._hb || 0) - dt;
    if (this._hb <= 0) { this._hb = 0.11; const k = clamp(1 - m.group.position.distanceTo(Player.pos) / 90, 0, 1); if (k > 0) Sfx.noise({ type: 'lowpass', freq: 180, gain: 0.25 * k, dur: 0.07 }); }
    if (!this.host) return;
    H.fireT -= dt;
    if (H.fireT <= 0) {
      H.fireT = rand(1.1, 1.7);
      const gun = m.group.position.clone().add(V3(0, -1, 0));
      const tg = this.targets().filter(t => t.alive && !t.downed && losClear(gun, V3(t.pos.x, t.pos.y + 1.3, t.pos.z)));
      if (tg.length) {
        const t = pick(tg), hit = Math.random() < 0.35;
        const end = V3(t.pos.x, t.pos.y + 1.2, t.pos.z).add(hit ? V3() : V3(rand(-1.5, 1.5), rand(-0.5, 0.5), rand(-1.5, 1.5)));
        FX.tracer(gun, end, '#ffcf8a'); Sfx.shot('smg', gun);
        if (!this.solo) Net.pemit('fx', { k: 'heli', p: [+end.x.toFixed(1), +end.y.toFixed(1), +end.z.toFixed(1)] });
        if (hit) Combat.hurtTarget(t, rand(2.5, 4) * this.diff.dmg, gun);
      }
    }
    H.dropT -= dt;
    if (H.dropT <= 0) {
      H.dropT = 32;
      const b = World.cur.b, at = V3(clamp(m.group.position.x, b.x0 - 14, b.x1 + 14), 0, clamp(m.group.position.z, -14, b.z1 + 12));
      if (at.x > b.x0 - 1 && at.x < b.x1 + 1 && at.z > -1 && at.z < b.z1 + 1) at.z = -6;
      for (let i = 0; i < 3; i++) this.spawnQ.unshift({ type: 'swat', at });
      UI.toast('SWAT are rappelling down from the helicopter!', '', 2400);
    }
  },
  updateCams(dt) {
    const W = World.cur;
    for (const c of W.cams) {
      c.curYaw = c.yaw + Math.sin(this.t * 0.35 + c.i * 1.7) * c.sweep;
      c.head.rotation.set(0.32, c.curYaw, 0);
      const off = this.F.cams;
      c.led.material.color.set(off ? '#3a3a3a' : c.sus > 0.05 ? '#ff2a2a' : (Math.sin(this.t * 4 + c.i) > 0 ? '#ff3b30' : '#5a1010'));
    }
  },
  updateLasers(dt) {
    const Lz = World.cur.lasers; if (!Lz || this.F.lasers || Player.out) return;
    const p = Player.pos;
    this.laserT -= dt;
    for (const b of Lz.beams) {
      if (Math.abs(p.x - b.x) < Player.R && p.z > b.z0 && p.z < b.z1 && b.y > p.y && b.y < p.y + Player.H) {
        if (this.laserT <= 0) { this.laserT = 0.6; Sfx.tone({ freq: 1200, to: 600, type: 'square', gain: 0.05, dur: 0.15 }); if (this.alarm) Player.damage(7 * this.diff.dmg, null); else this.request({ a: 'laser' }); }
        return;
      }
    }
  },
  updateDoors(dt) {
    for (const d of Object.values(World.cur.doors)) { const tgt = d.open ? d.openRot : 0; d.hinge.rotation[d.rot] = damp(d.hinge.rotation[d.rot], tgt, 2.2, dt); }
  },
  updateDrillFx() {
    const W = World.cur;
    let on = false;
    for (const D of W.drills) {
      if (!D.mesh) { D.mesh = new THREE.Group(); mesh(new THREE.BoxGeometry(0.4, 0.3, 0.5), MAT.std('#d4a63a', 0.5, 0.3), D.mesh); mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8), MAT.std('#888', 0.3, 0.9), D.mesh, 0, 0, 0.35).rotation.x = Math.PI / 2; D.mesh.position.copy(D.pos); R.scene.add(D.mesh); D.mesh.visible = false; }
      D.mesh.visible = D.st === 1;
      if (D.st === 1 && !D.jam) { on = true; D.mesh.rotation.z = Math.sin(this.t * 60) * 0.02; }
    }
    Sfx.drillOn(on);
  },
  simBag(L, dt) {
    const prev = L.pos.clone();
    L.vel.y -= 14 * dt; L.pos.addScaledVector(L.vel, dt);
    const d = L.pos.clone().sub(prev), len = d.length();
    if (len > 1e-5) {
      d.multiplyScalar(1 / len);
      for (const b of Phys.boxes()) { const t = rayBox(prev, d, b, len); if (t < len) { L.pos.copy(prev).addScaledVector(d, Math.max(0, t - 0.15)); L.vel.x *= -0.2; L.vel.z *= -0.2; if (d.y < -0.5) L.vel.y = 0; break; } }
    }
    const g = Phys.ground({ pos: L.pos, R: 0.2 }, Phys.boxes());
    if (L.pos.y <= g) { L.pos.y = g; L.vel.set(0, 0, 0); L.flying = false; }
    const Z = World.cur.zone;
    if (Z && Math.hypot(L.pos.x - Z.c.x, L.pos.z - Z.c.z) < Z.r && L.pos.y < 1.5) this.secureLoot(L, L.thrower || this.me());
  },
  updateLootVisuals(dt) {
    for (const L of this.loot) {
      if (L.state === 0) { if (L.model) L.model.visible = true; if (L.bag) L.bag.visible = false; }
      else {
        if (L.model) L.model.visible = false;
        if (L.state === 3) { if (!L.bag) { L.bag = makeBag(LOOT_INFO[L.type].heavy ? '#3b2f22' : '#24262b'); R.scene.add(L.bag); } L.bag.visible = true; L.bag.position.lerp(L.pos, this.host ? 1 : 1 - Math.exp(-15 * dt)); L.bag.rotation.y += L.flying ? dt * 6 : 0; }
        else if (L.bag) L.bag.visible = false;
      }
      if (L.model && L.type === 'lava' && L.state === 0) L.model.rotation.y += dt * 0.4;
    }
  },
  /* ---- client: read the host's world state ---- */
  applyHostState(H) {
    const W = World.cur;
    if (H.F && typeof H.F === 'object') for (const k of Object.keys(H.F).slice(0, 80)) if (this.F[k] !== H.F[k]) this.setFlag(k, H.F[k] | 0);
    if (H.TM && !this.teamMasked) this.onTeamMasked();
    if (H.MM) this.maskedMid = true;
    if (H.A && !this.alarm) { this.alarm = true; this.alarmT = this.t; for (const e of Enemies.list) e.alert = true; this.alarmFx(typeof H.AW === 'string' ? H.AW : ''); }
    if (H.Wv > this.wave) { this.wave = H.Wv; UI.banner(`ASSAULT WAVE ${this.wave}`, this.wave >= 3 ? 'Howler SWAT is in the response team' : 'Howler response team incoming'); }
    if (Array.isArray(H.HC) && !this.heli) { this.heli = { ang: H.HC[0] / 100, k: 0 }; UI.banner('HELICOPTER', 'Howler air support has arrived'); }
    if (Array.isArray(H.HC) && this.heli) { this.heli.ang = H.HC[0] / 100; }
    if (Array.isArray(H.G)) for (const i of H.G) { const g = W.glass[i | 0]; if (g && g.alive) this.breakGlass(i | 0, false, true); }
    if (Array.isArray(H.L)) H.L.forEach((row, i) => {
      const L = this.loot[i]; if (!L || !Array.isArray(row)) return;
      const st = row[0] | 0, hi = row[1] | 0;
      if (st === 2 && L.state !== 2) { this.secured.push(L.type); if (this.canEscape() && !this._escNote) { this._escNote = true; UI.banner('ESCAPE AVAILABLE', 'Get to the van'); } }
      L.state = st; L.holder = hi >= 0 ? this.members[hi] : null; L.pos.set(row[2] / 10, row[3] / 10, row[4] / 10); L.flying = !!row[5];
    });
    if (Array.isArray(H.D)) H.D.forEach((row, i) => { const D = W.drills[i]; if (D && Array.isArray(row)) { D.st = row[0] | 0; D.p = (row[1] | 0) / 100; D.jam = !!row[2]; } });
    if (Array.isArray(H.SU)) this.SU = H.SU;
    if (Array.isArray(H.C)) H.C.forEach((row, i) => {
      const c = this.civs[i]; if (!c || !Array.isArray(row)) return;
      c.netPos.set(row[0] / 10, row[1] / 10, row[2] / 10); c.netYaw = row[3] / 100;
      const st = row[4] | 0; if (st === 4) c.root.visible = false; c.state = st; c.callK = (row[5] | 0) / 100;
    });
    if (Array.isArray(H.E)) {
      const seen = new Set();
      for (const row of H.E) {
        if (!Array.isArray(row)) continue;
        const id = row[0] | 0; seen.add(id);
        let e = Enemies.byId.get(id);
        const type = ETYPE_IDX[row[8] | 0] || 'grunt';
        if (!e) { e = Enemies.add(new Enemy(type, V3(row[1] / 10, row[2] / 10, row[3] / 10), { id, remote: true, seed: (id * 0.6180339) % 1 })); e.fc = row[7] | 0; }
        e.netPos.set(row[1] / 10, row[2] / 10, row[3] / 10); e.netYaw = row[4] / 100;
        e.hp = e.maxHp * (row[5] | 0) / 100; e.state = row[6] | 0; e.alert = this.alarm || e.type !== 'guard';
        const ti = row[9] | 0; const tPeer = ti >= 0 ? this.members[ti] : null;
        e.target = tPeer === Net.myPeer ? { pos: Player.pos } : tPeer && this.remotes.get(tPeer) ? { pos: this.remotes.get(tPeer).pos } : null;
        if ((row[7] | 0) > e.fc && !e.dead) { e.fc = row[7] | 0; if (e.gun && e.target) { const m = e.gun.muzzle.getWorldPosition(V3()); const tp = e.target.pos.clone().add(V3(rand(-0.6, 0.6), 1.2 + rand(-0.3, 0.4), rand(-0.6, 0.6))); FX.tracer(m, tp, '#ffcf8a'); FX.enemyFlash(m); Sfx.shot(e.def.gun === 'shotgun' ? 'shotgun' : e.def.gun === 'smg' ? 'smg' : 'pistol', e.pos); } }
        if (e.state === 2 && !e._punching) { e._punching = true; e.punchT = 0.5; setTimeout(() => { e._punching = false; }, 500); }
        if (row.length > 10 && !e.dead) ES.fromRow(e, row);
        if ((row[5] | 0) <= 0 && !e.dead) e.die({ byMe: false, dir: e.lastHitDir });
      }
      for (const e of Enemies.list.slice()) if (!seen.has(e.id)) { if (!e.dead) Enemies.remove(e); else if (e.deadT > 8) Enemies.remove(e); }
    }
  },
  sendPresence() {
    const s = Save.data;
    const pres = {
      n: s.username, ap: s.ap, uid: Net.uid || null, wid: Player.gun ? Player.gun.def.id : 'pistol',
      p: [+Player.pos.x.toFixed(2), +Player.pos.y.toFixed(2), +Player.pos.z.toFixed(2)], r: +Player.yaw.toFixed(2), pi: +Player.pitch.toFixed(2),
      hp: Math.round(Player.hp), st: this.lifeSt(), w: Player.slot, sh: Player.shots, bag: this.myCarry() ? 1 : 0,
      bt: this.life === 'downed' ? Math.max(0, Math.ceil(this.bleed)) : 0, rv: this.revPeer ? [this.members.indexOf(this.revPeer), Math.round(this.revK * 100)] : 0, hg: this.hostLeft,
      mk: Player.masked ? 1 : 0, sd: StandCtl.summoned ? [StandCtl.id, StandCtl.skin || ''] : 0, sa: StandCtl.summoned ? StandCtl.act : 0,
      X: SK.presence()
    };
    if (this.host) {
      const mi = p => this.members.indexOf(p), W = World.cur;
      pres.H = {
        A: this.alarm ? 1 : 0, AW: this.alarmWhy, Wv: this.wave, TM: this.teamMasked ? 1 : 0, MM: this.maskedMid ? 1 : 0, F: this.F,
        E: Enemies.list.slice(0, 24).map(e => [e.id, Math.round(e.pos.x * 10), Math.round(e.pos.y * 10), Math.round(e.pos.z * 10), Math.round(e.yaw * 100), Math.max(0, Math.round(e.hp / e.maxHp * 100)), e.state, e.fc, ETYPE_IDX.indexOf(e.type), e.target ? mi(e.target.peer) : -1].concat(ES.row(e))),
        L: this.loot.map(L => [L.state, L.holder ? mi(L.holder) : -1, Math.round(L.pos.x * 10), Math.round(L.pos.y * 10), Math.round(L.pos.z * 10), L.flying ? 1 : 0]),
        G: [...this.brokenG],
        D: W.drills.map(D => [D.st, Math.round(D.p * 100), D.jam ? 1 : 0]),
        SU: this.SU,
        C: this.civs.map(c => [Math.round(c.pos.x * 10), Math.round(c.pos.y * 10), Math.round(c.pos.z * 10), Math.round(c.yaw * 100), c.state, Math.round(c.callK * 100)]),
        HC: this.heli ? [Math.round(this.heli.ang * 100)] : 0
      };
    }
    Net.ppresence(pres);
  },
  /* ---- interaction (hold E) ---- */
  updateInteract(dt) {
    if (!Player.enabled || Player.out || this.life !== 'alive') { HUD.interact(null); if (this.revPeer) this.cancelRevive(); return; }
    if (this.revPeer) { this.updateReviving(dt); return; }
    const W = World.cur;
    const eye = R.camera.position, fwd = Player.forward();
    const near = (p, r = 2.3) => { const d = p.clone().sub(eye); const L = d.length(); if (L > r) return -1; const dot = L < 0.9 ? 1 : d.normalize().dot(fwd); return dot > 0.55 ? dot - L * 0.1 : -1; };
    let best = null, bs = -1;
    const consider = (key, text, time, p, act, r, dim) => { const s = near(p, r); if (s > bs) { bs = s; best = { key, text, time, act, dim, p }; } };
    const carrying = this.myCarry(), m = Player.masked;
    if (!Player.downed) {
      if (!carrying) for (const L of this.loot) {
        if (L.state === 0 && this.accessible(L)) consider('l' + L.i, LOOT_INFO[L.type].verb, LOOT_INFO[L.type].time, L.pos.clone().add(V3(0, 0.15, 0)), () => this.request({ a: 'grab', i: L.i }));
        else if (L.state === 3 && !L.flying) consider('b' + L.i, `Pick up the ${LOOT_INFO[L.type].name.toLowerCase()} bag`, 0.25, L.pos.clone().add(V3(0, 0.2, 0)), () => this.request({ a: 'grab', i: L.i }));
      }
      for (const it of W.inter) {
        const tx = it.text(this, m); if (!tx) continue;
        const dim = it.dim ? it.dim(this, m) : false;
        consider('i' + it.k, tx, typeof it.time === 'function' ? it.time(this) : it.time, it.pos, dim ? null : () => this.request({ a: 'use', k: it.k }), it.r, dim);
      }
      for (const c of this.civs) {
        if (c.state === 3 || c.state === 4) continue;
        if (c.state === 0 && !this.teamMasked && !this.alarm) continue;
        if (m) consider('c' + c.id, c.state === 2 ? 'Hang up their call and sit them down' : 'Make them sit down and stay quiet', 0.45, c.chestPos(), () => this.request({ a: 'civ', i: c.id }), 4.2);
        else if (c.state === 2) consider('c' + c.id, 'Put your mask on (Shift) to stop their call', 0, c.chestPos(), null, 4.2, true);
      }
      for (const [peer, rp] of this.remotes) if (rp.st === 1 && this.revivingOf(peer) < 0 && !(rp.revLock > this.t)) { const s0 = bs; consider('rev' + peer, `Hold E to revive ${rp.n} (3s)`, REVIVE_TIME, rp.pos.clone().add(V3(0, 0.2, 0)), () => { }, 3.0); if (bs > s0 && best.key === 'rev' + peer) bs += 0.5; }
      if (this.canEscape() && W.zone && Player.pos.distanceTo(W.zone.c) < W.zone.r) { best = { key: 'esc', text: 'Escape with the loot', time: 1.5, act: () => this.request({ a: 'escape' }) }; bs = 9; }
    }
    if (carrying && !best) { HUD.interact(`Carrying ${LOOT_INFO[carrying.type].name.toLowerCase()} · G to throw · walk into the green circle by the van to secure`, null, 'G'); this.hold.key = null; return; }
    if (!best) { HUD.interact(null); this.hold.key = null; return; }
    if (best.dim) { HUD.interact(best.text, null, null, true); this.hold.key = null; return; }
    if (best.key.startsWith('rev') && Input.held('KeyE')) { this.startRevive(best.key.slice(3)); this.updateReviving(dt); return; }
    if (Input.held('KeyE')) {
      if (this.hold.key !== best.key) { this.hold.key = best.key; this.hold.t = 0; }
      this.hold.t += dt;
      if (this.hold.t >= best.time) { HUD.interact(best.text, 1, 'E', false, best.p); HUD.interactPop(); best.act(); this.hold.key = null; this.hold.t = -0.4; Sfx.click(); }
    } else { this.hold.key = null; this.hold.t = 0; }
    HUD.interact(best.text, this.hold.key === best.key ? this.hold.t / Math.max(0.01, best.time) : (best.time > 0.3 ? 0 : null), 'E', false, best.p);
  },
  updatePanel() {
    if ((this._pT = (this._pT || 0) - 1) > 0) return; this._pT = 10;
    const p = $('#heistPanel'); p.innerHTML = '';
    const mm = Math.floor(this.t / 60), ss = String(Math.floor(this.t % 60)).padStart(2, '0');
    const val = this.secured.reduce((a, t) => a + LOOT_INFO[t].value, 0) * this.diff.mult;
    const loud = this.loudNow();
    const state = this.alarm ? (this.wave ? `LOUD · WAVE ${this.wave}` : 'LOUD · ASSAULT INCOMING') : this.teamMasked ? 'MASKED · NO ALARM YET' : 'SNEAKY';
    const intel = (World.cur.layout.intel || []).map(([k, n]) => h('span', { class: 'chip' + (this.F[k] ? ' on' : '') }, this.F[k] ? Icon.el('check', 13, 'currentColor', { stroke: 3, style: 'vertical-align:-0.15em;display:inline-block;margin-right:4px' }) : null, n));
    const drills = World.cur.drills.filter(D => D.st === 1);
    p.append(h('div', { class: 'h' }, this.def.name.toUpperCase()),
      h('div', { class: 'state' + (loud ? ' loud' : '') }, state),
      h('div', { class: 'rule' }),
      h('div', { class: 'kv', style: 'grid-template-columns:1fr auto' },
        h('div', {}, 'Bags secured'), h('div', {}, `${this.secured.length} / ${this.def.req}`),
        h('div', {}, 'Take'), h('div', { class: 'money' }, fmtMoney(val)),
        h('div', {}, 'Time'), h('div', {}, `${mm}:${ss}`),
        ...drills.flatMap(D => [h('div', {}, 'Drill'), h('div', {}, D.jam ? 'JAMMED' : Math.floor(D.p * 100) + '%')]),
        !this.solo ? h('div', {}, 'Crew') : null, !this.solo ? h('div', {}, String(this.members.length)) : null),
      h('div', { class: 'intel' }, ...intel));
    if (this.maskedMid) p.append(h('div', { class: 'muted', style: 'font-size:11px;margin-top:4px' }, 'Masked mid-heist: −10% pay'));
  },
  end(ok, reason) {
    if (this.ended) return;
    const data = { ok, sec: this.secured.slice(), alarm: this.alarm, t: Math.round(this.t), reason: reason || '', ap: this.ap, mm: this.maskedMid };
    if (!this.solo) Net.pemit('hend', data);
    this.finish(data);
  },
  finish(d) {
    if (this.ended) return; this.ended = true;
    this.active = false;
    Sfx.alarmOn(false); Sfx.drillOn(false);
    Player.enabled = false; Input.unlock(); Game.fps = false; HUD.zone(null);
    const base = d.ok ? d.sec.reduce((a, t) => a + LOOT_INFO[t].value, 0) : 0;
    const take = Math.round(base * this.diff.mult);
    const stealth = d.ok && d.ap === 'stealth' && !d.alarm && !d.mm ? Math.round(take * 0.25) : 0;
    const penalty = d.ok && d.mm ? Math.round(take * 0.10) : 0;
    const total = take + stealth - penalty;
    const s = Save.data;
    s.money += total; s.stats.heists++; if (d.ok) s.stats.wins++; s.stats.earned += total;
    if (total > 0) Progress.add('payday', total);
    Save.write();
    this.unbindNet();
    Game.showResults({ ok: d.ok, def: this.def, diff: this.diff, sec: d.sec, take, stealth, penalty, total, kills: this.kills, time: d.t, reason: d.reason, ap: d.ap });
  },
  exit() {
    this.active = false; Sfx.alarmOn(false); Sfx.drillOn(false);
    for (const rp of this.remotes.values()) rp.dispose(); this.remotes.clear();
    for (const c of this.civs) c.dispose(); this.civs = [];
    if (this.heliM) { R.scene.remove(this.heliM.group); this.heliM = null; } this.heli = null;
    this.unbindNet(); Net.ppresence({ p: null, H: null });
    this.cleanupLife();
    $('#detect').style.opacity = 0; HUD.zone(null);
    StandCtl.desummon(true);
    Player.stealth = false; Player.canMask = false; Player.setMasked(false);
  }
};
