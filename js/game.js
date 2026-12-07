'use strict';
/* =========================================================
   game.js — flow: title → intro → customize → tutorial → hub,
             crew menus, training room, shop, inventory, results
   ========================================================= */
const World = { cur: null };

/* Item catalog. Arrows: the Mysterious Arrow is sold; Josuke crafts the Lucky and Bizarre ones from it.
   (arrow4 keeps its old id so older saves keep their arrows.) */
const ARROW_POOL = ['nr', 'hustle', 'bigmouth', 'matte', 'smooth', 'sp'];
const ITEMS = {
  arrow4: { name: 'Mysterious Arrow', type: 'Consumable', slot: 'Quick use', stack: 30, price: 1000, cat: 'arrows', desc: 'Awakens a Stand from any tier. You only get one Stand: a new roll replaces yours, and can land on the same one again. If yours is Legendary or better, you\'ll be asked first. Josuke in the vault can craft these into Lucky and Bizarre Arrows.', pool: ARROW_POOL, odds: { common: 37.4, epic: 26.7, legendary: 21.5, mythical: 13.9, pinnacle: 0.5 } },
  arrowL: { name: 'Lucky Arrow', type: 'Consumable', slot: 'Quick use', stack: 10, price: 0, cat: 'craft', desc: 'Crafted by Josuke from 3 Mysterious Arrows. It never lands on a Rare Stand. Replaces your Stand like any arrow.', pool: ARROW_POOL, odds: { epic: 42.5, legendary: 34.0, mythical: 22.1, pinnacle: 1.5 }, recipe: { arrow4: 3 } },
  arrowB: { name: 'Bizarre Arrow', type: 'Consumable', slot: 'Quick use', stack: 10, price: 0, cat: 'craft', desc: 'Crafted by Josuke from 9 Mysterious Arrows. It never lands on a Rare or Epic Stand. Replaces your Stand like any arrow.', pool: ARROW_POOL, odds: { legendary: 57.9, mythical: 37.7, pinnacle: 4.5 }, recipe: { arrow4: 9 } },
  revolver: { name: 'Dragon .357', type: 'Gear', slot: 'Weapon', stack: 1, price: 5000, cat: 'gear', desc: 'Six heavy rounds. 72 damage per shot, slow to fire and reload.' },
  smg: { name: 'Hustle-9 SMG', type: 'Gear', slot: 'Weapon', stack: 1, price: 8000, cat: 'gear', desc: 'Fully automatic at 800 rounds per minute. Low damage per bullet.' },
  pistol: { name: 'Howl-17 Pistol', type: 'Gear', slot: 'Weapon', stack: 1, price: 0, cat: 'gear', desc: "Meryl's gift. 17 rounds, 26 damage, never jams." },
  mask: { name: 'Heist Mask', type: 'Mask', slot: 'Face', stack: 1, price: 0, cat: 'none', desc: "A blank mask from Meryl. Draw on it or upload an image to make it yours. In a heist, press Shift to put it on. Once it's on, it stays on." }
};
const BUNDLES = [];
/* drop anything from an older save that no longer exists in the catalog */
function sanitizeSave(s) {
  for (const k of Object.keys(s.items)) if (!ITEMS[k] || ITEMS[k].type !== 'Consumable') delete s.items[k];
  s.owned.acc = (s.owned.acc || []).filter(id => ITEMS[id] && ITEMS[id].type === 'Accessory');
  s.owned.gear = (s.owned.gear || []).filter(id => ITEMS[id] && ITEMS[id].type === 'Gear');
  if (!s.owned.gear.includes('pistol')) s.owned.gear.unshift('pistol');
  s.owned.stands = (s.owned.stands || []).filter(id => STANDS[id]);
  for (const k of Object.keys(s.owned.skins || {})) if (!STANDS[k]) delete s.owned.skins[k];
  for (const k of Object.keys(s.eq.skins || {})) if (!STANDS[k]) delete s.eq.skins[k];
  for (const k of Object.keys(s.tasks || {})) if (!STANDS[k.split(':')[1]]) delete s.tasks[k];
  // one Stand slot: an older save that held several keeps the one it had equipped (else the newest)
  const keep = s.owned.stands.includes(s.eq.stand) ? s.eq.stand : s.owned.stands[s.owned.stands.length - 1];
  s.owned.stands = keep ? [keep] : [];
  s.eq.stand = keep || null;
  if (!s.owned.gear.includes(s.eq.weapon)) s.eq.weapon = 'pistol';
  for (const k of ['armor', 'head', 'face', 'neck']) if (s.eq[k] && !ITEMS[s.eq[k]]) s.eq[k] = null;
  s.owned.mask = !!(s.owned.mask || s.tutorialDone);
  if (typeof s.maskImg !== 'string' || !s.maskImg.startsWith('data:image/') || s.maskImg.length > 600000) delete s.maskImg;
  return s;
}
const SOON = {
  offers: ['Weekend Lava Rush', 'Limited-time offers rotate here.'],
  bundles: ['Speedwagon Bundle', 'More bundles arrive in a future update.'],
  arrows: ['Part 5 Arrow', 'Golden Wind Stands are coming in a future update.'],
  acc: ['Hats & Chains', 'Accessories are coming in a future update.'],
  gear: ['Throwables', 'Grenades and smoke are coming in a future update.']
};
/* arrow odds by tier. A tier with no Stands in it yet passes its share up to the next tier that has one
   (or down, if nothing above has one), so the Pinnacle chance stays exactly what the arrow says. */
const TIER_ORDER = ['common', 'epic', 'legendary', 'mythical', 'pinnacle'];
function arrowOdds(id) {
  const it = ITEMS[id]; if (!it || !it.odds) return null;
  const pool = it.pool.filter(x => STANDS[x]), has = t => pool.some(x => STANDS[x].rarity === t), eff = {};
  for (const t in it.odds) {
    const i = TIER_ORDER.indexOf(t); let j = i;
    while (j < TIER_ORDER.length && !has(TIER_ORDER[j])) j++;
    if (j >= TIER_ORDER.length) { j = i; while (j >= 0 && !has(TIER_ORDER[j])) j--; }
    if (j >= 0) eff[TIER_ORDER[j]] = (eff[TIER_ORDER[j]] || 0) + it.odds[t];
  }
  return eff;
}
function rollArrow(id) {
  const it = ITEMS[id], pool = it.pool.filter(x => STANDS[x]), eff = arrowOdds(id);
  if (!eff || !Object.keys(eff).length) return pick(pool);
  let r = Math.random() * Object.values(eff).reduce((a, b) => a + b, 0);
  for (const t of TIER_ORDER) if (eff[t]) { r -= eff[t]; if (r <= 0) return pick(pool.filter(x => STANDS[x].rarity === t)); }
  return pick(pool);
}
/* the "Chances" block for an arrow's tooltip: each tier, its odds, and which Stands are in it */
function arrowOddsEl(def) {
  const rows = [];
  for (const t of TIER_ORDER) if (def.odds[t] != null) {
    const R = RARITY[t], names = def.pool.filter(x => STANDS[x] && STANDS[x].rarity === t).map(x => STANDS[x].name);
    rows.push(h('div', { style: `color:${R.color};font-weight:800` }, R.name), h('div', { style: 'text-align:right;font-weight:800' }, def.odds[t].toFixed(1) + '%'),
      h('div', { class: 'muted', style: 'grid-column:1/-1;font-size:11px;margin:-3px 0 5px' }, names.length ? names.join(', ') : 'No Stands in this tier yet. Until there are, its share goes to the next tier up.'));
  }
  return h('div', {}, h('div', { class: 'cap' }, 'Chances'), h('div', { class: 'kv', style: 'grid-template-columns:1fr auto;row-gap:2px' }, ...rows));
}
function owns(id) {
  const s = Save.data, it = ITEMS[id];
  if (!it) return 0;
  if (it.type === 'Consumable') return s.items[id] || 0;
  if (it.type === 'Accessory') return s.owned.acc.includes(id) ? 1 : 0;
  if (it.type === 'Mask') return s.owned.mask ? 1 : 0;
  return s.owned.gear.includes(id) ? 1 : 0;
}
function grant(id, n = 1) {
  const s = Save.data, it = ITEMS[id];
  if (it.type === 'Mask') s.owned.mask = true;
  else if (it.type === 'Consumable') s.items[id] = Math.min(it.stack, (s.items[id] || 0) + n);
  else if (it.type === 'Accessory') { if (!s.owned.acc.includes(id)) s.owned.acc.push(id); }
  else if (!s.owned.gear.includes(id)) s.owned.gear.push(id);
}
function canBuy(id, n = 1) { const it = ITEMS[id]; return owns(id) + n <= it.stack; }
function dailyOffers() {
  const d = new Date(); const key = d.getUTCFullYear() + '-' + d.getUTCMonth() + '-' + d.getUTCDate();
  const rr = mulberry32(hashStr(key));
  const ids = Object.keys(ITEMS).filter(k => ITEMS[k].price > 0).sort(() => rr() - 0.5).slice(0, 3);
  return ids.map(id => ({ id, off: [0.2, 0.25, 0.3, 0.35][(rr() * 4) | 0] }));
}

/* ---------------- small 3D preview for menus ---------------- */
const Preview = {
  r: null, scene: null, cam: null, obj: null, holder: null, t: 0, running: false,
  ensure() {
    if (this.r) return;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); this.cam.position.set(0, 1.2, 4.6); this.cam.lookAt(0, 1.0, 0);
    this.scene.add(new THREE.HemisphereLight('#e8ddff', '#2a2030', 1.0));
    const k = new THREE.DirectionalLight('#ffffff', 1.3); k.position.set(2, 3, 3); this.scene.add(k);
    const rim = new THREE.DirectionalLight('#9b6ad8', 1.2); rim.position.set(-3, 2, -2); this.scene.add(rim);
    this.holder = new THREE.Group(); this.scene.add(this.holder);
  },
  mount(container, obj) {
    this.ensure();
    container.append(this.r.domElement);
    this.set(obj);
    if (!this.running) { this.running = true; let last = performance.now(); const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!this.r.domElement.isConnected) { this.running = false; return; } this.frame(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  },
  set(obj) {
    while (this.holder.children.length) { const c = this.holder.children[0]; this.holder.remove(c); c.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    this.obj = obj; if (obj) this.holder.add(obj.root);
    // a small Stand says how to frame it (bigger and raised so it fills the preview)
    if (obj && obj.preview) { obj.root.scale.setScalar(obj.preview.s); obj.root.position.y = obj.preview.y; }
  },
  frame(dt) {
    const el = this.r.domElement.parentElement; if (!el) return;
    const w = el.clientWidth, hh = el.clientHeight;
    if (this.r.domElement.width !== Math.floor(w * this.r.getPixelRatio()) || this.r.domElement.height !== Math.floor(hh * this.r.getPixelRatio())) { this.r.setSize(w, hh, false); this.cam.aspect = w / Math.max(1, hh); this.cam.updateProjectionMatrix(); }
    this.t += dt; this.holder.rotation.y += dt * 0.6;
    const o = this.obj;
    if (o && o.hum) { o.hum.resetPose(); o.hum.set({ shL: [-0.3, 0, 0.5], elL: [-1.3, -0.4, 0], shR: [-0.9, 0, -0.2], elR: [-0.6], spine: [0.05, 0, 0] }); o.root.position.y = 0.1 + Math.sin(this.t * 2) * 0.05; }
    else if (o && o.preview) o.root.position.y = o.preview.y + Math.sin(this.t * 2) * 0.04;
    this.r.render(this.scene, this.cam);
  }
};

/* ======================================================== */
const Game = {
  mode: null, _fps: false, state: 'boot', waiters: [], hovered: null,
  get fps() { return this._fps; },
  set fps(v) { this._fps = !!v; document.body.classList.toggle('fps', !!v); },
  async boot() {
    R.init(); Input.init(R.renderer.domElement); FX.init(); HUD.init(); UI.dlg.init();
    Input.onLockChange = locked => this.onLockChange(locked);
    window.__abh = { Game, Player, Save, Heist, Enemies, Net, StandCtl, World };
    TitleScreen.init();
    let last = performance.now();
    const loop = now => { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; try { this.frame(dt); } catch (e) { console.error(e); } R.render(); Input.endFrame(); };
    requestAnimationFrame(loop);
    if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) document.body.append(h('div', { id: 'mobileNote', class: 'box' }, 'A Bizarre Heist is a first-person shooter. It plays best on a computer with a keyboard and mouse.'));
    TitleScreen.status('Connecting…');
    await Net.init();
    TitleScreen.status('Loading your save…');
    await Save.load();
    sanitizeSave(Save.data); Save.write();
    Sfx.setVol(Save.data.settings.vol);
    R.setFov(Save.data.settings.fov || 80);
    TitleScreen.status(this.netLine());
    Net.on('hstart', m => this.onHeistStart(m));
    TitleScreen.ready();
    addEventListener('keydown', e => { if (e.code === 'Escape' && UI.menuOpen && !this.fps) UI.closeMenu(); });
    $('#hubSettings').onclick = () => { Sfx.click(); this.openSettings(); };
    $('#adminBtn').onclick = () => { Sfx.click(); Admin.panel(); };
  },
  netLine() {
    const s = Save.data, on = !!Net.room;
    const off = Net.mode === 'claude' ? ' (Offline: online party play needs the shared claude.ai link.)' : ' (Offline: playing solo. Connect to the internet and reload to play with friends.)';
    return s.username ? `Welcome back, ${s.username}.${on ? '' : off}` : (on ? 'A new face on Oahu.' : 'A new face on Oahu. (Offline mode)');
  },
  // a slow connection joined the online lobby after the title screen was already up
  onNetMode() { if (TitleScreen.phase !== 'loading') TitleScreen.status(this.netLine()); },
  async start() {
    Sfx.init();
    TitleScreen.leave();
    if (this.isBanned || Net.isBanned(Net.uid)) { this.isBanned = false; this.applyBan(); return; }
    const s = Save.data;
    if (!s.introDone || !s.username) await this.runIntro();
    else if (!s.customDone) await this.runCustom();
    else if (!s.tutorialDone) await this.runTutorial();
    else await this.enterHub();
  },
  frame(dt) {
    if (Admin.on) Save.data.money = ADMIN_MONEY;
    const W = World.cur;
    if (W) { W.t += dt; for (const u of W.updaters) u(dt, W.t); }
    if (this.mode && this.mode.update) this.mode.update(dt);
    if (this.waiters.length) for (let i = this.waiters.length - 1; i >= 0; i--) { const w = this.waiters[i]; if (w.fn()) { this.waiters.splice(i, 1); w.res(); } }
  },
  until(fn) { return new Promise(res => this.waiters.push({ fn, res })); },
  setWorld(W, opts = {}) {
    const prev = World.cur;
    StandCtl.desummon(true); Enemies.clear(); FX.clear(); StandCtl.clearModel(); FX.flashLight = null;
    Player.stealth = false; Player.canMask = false; Player.setMasked(false); HUD.zone(null);
    if (prev) disposeScene(prev.scene);
    World.cur = W; R.scene = W.scene;
    if (W.cam) { R.camera.position.copy(W.cam.pos); R.camera.lookAt(W.cam.look); }
    R.setFov(opts.fov ? (Save.data.settings.fov || 80) : (opts.fovValue || 60));
    R.vmOn = false;
  },
  onResize() { if (this.state === 'custom' && this.customCam) this.customCam(); },
  breakGlass(i, byMe) { if (this.mode && this.mode.breakGlass) this.mode.breakGlass(i, byMe); },
  /* ---------- pointer lock / pause ---------- */
  requestControl() {
    const cp = $('#clickPlay'); cp.hidden = false;
    return new Promise(res => {
      cp.onclick = () => { cp.hidden = true; Sfx.init(); Input.lock(); Player.enabled = true; res(); };
    });
  },
  onLockChange(locked) {
    if (!this.fps) return;
    if (!locked && Player.enabled && !this.suppressPause) this.pause();
  },
  pause() {
    Player.enabled = false;
    const p = $('#pause'); p.hidden = false; p.innerHTML = '';
    const win = h('div', { class: 'win box' });
    win.append(h('div', { class: 'ttl' }, 'PAUSED'), h('div', { class: 'rule' }));
    const resume = h('button', { class: 'btn gold' }, 'Resume');
    resume.onclick = () => { p.hidden = true; Input.lock(); Player.enabled = true; };
    win.append(resume);
    this.settingsControls(win);
    const m = this.mode;
    if (m === Tutorial) win.append(h('button', { class: 'btn', onclick: () => { p.hidden = true; Tutorial.skip(); } }, 'Skip the tutorial'));
    if (m === Training) win.append(h('button', { class: 'btn', onclick: () => { p.hidden = true; Training.leave(); } }, 'Back to the garage'));
    if (m === Heist) win.append(h('button', { class: 'btn red', onclick: () => { p.hidden = true; if (Heist.host) Heist.end(false, 'You walked away from the heist.'); else { Heist.exit(); Heist.ended = true; Game.enterHub(); } } }, Heist.host ? (Heist.solo ? 'Abandon heist' : 'Abandon heist (ends it for the crew)') : 'Leave the heist'));
    p.append(win);
  },
  settingsControls(win) {
    const s = Save.data.settings;
    const row = (label, min, max, step, val, fn) => { const inp = h('input', { type: 'range', min, max, step, value: val, id: 'set-' + label.replace(/\W/g, '') }); const out = h('span', { style: 'min-width:36px;text-align:right' }, String(val)); inp.oninput = () => { out.textContent = inp.value; fn(+inp.value); }; inp.onchange = () => Save.write(); return h('label', {}, h('span', {}, label), inp, out); };
    win.append(row('Mouse sensitivity', 0.2, 3, 0.1, s.sens, v => s.sens = v));
    win.append(row('Volume', 0, 1, 0.05, s.vol, v => { s.vol = v; Sfx.setVol(v); }));
    win.append(row('Field of view', 60, 100, 1, s.fov, v => { s.fov = v; if (this.fps) R.setFov(v); }));
  },
  openSettings() {
    UI.openMenu({
      who: 'Settings', sub: Save.data.username ? `Signed in as ${Save.data.username}` : '', render: (b) => {
        const box = h('div', { style: 'display:flex;flex-direction:column;gap:12px;max-width:460px' });
        this.settingsControls(box);
        box.append(h('div', { class: 'rule' }));
        if (Account.available()) box.append(Account.panel(), h('div', { class: 'rule' }));
        else box.append(h('div', { class: 'muted', style: 'font-size:13px' }, `Save: ${Net.db && Net.uid && !Net.dbBlocked ? 'kept in your claude.ai account and this browser' : 'kept in this browser only'}.`));
        const reset = h('button', { class: 'btn red' }, 'Start over (delete my save)');
        reset.onclick = () => {
          reset.replaceWith(h('div', { class: 'box', style: 'padding:12px' }, h('div', {}, Account.linked() ? 'This deletes your save on this browser and logs you out. Your linked account keeps its online copy: log in again to get it back.' : 'This deletes your name, money, Stands and items. It cannot be undone.'), h('div', { style: 'display:flex;gap:8px;margin-top:8px' }, h('button', { class: 'btn red', onclick: async () => { Save.reset(); await Save.flush(); location.reload(); } }, 'Delete everything'), h('button', { class: 'btn', onclick: () => UI.menuOpen.redraw() }, 'Keep my save'))));
        };
        box.append(reset);
        b.append(box);
      }
    });
  },
  /* ---------- INTRO ---------- */
  async runIntro() {
    this.state = 'intro';
    const W = buildIntro();
    this.setWorld(W, { fovValue: 55 });
    this.mode = {
      update: (dt) => {
        const t = W.t, mx = clamp((Input.mouse.x / innerWidth - 0.5) || 0, -0.5, 0.5), my = clamp((Input.mouse.y / innerHeight - 0.5) || 0, -0.5, 0.5);
        this.ix = damp(this.ix || 0, mx, 2.5, dt); this.iy = damp(this.iy || 0, my, 2.5, dt);
        R.camera.position.set(W.cam.pos.x + Math.sin(t * 0.4) * 0.02 + this.ix * 0.05, W.cam.pos.y + Math.sin(t * 0.7) * 0.01, W.cam.pos.z);
        R.camera.lookAt(W.cam.look.x, W.cam.look.y + Math.sin(t * 0.3) * 0.02, W.cam.look.z);
        R.camera.rotateY(-this.ix * 0.07); R.camera.rotateX(-this.iy * 0.04);
      }
    };
    UI.eyesSet(0);
    await wait(1000);
    await UI.eyes(0.3, 1500); await UI.eyes(0.08, 450); await UI.eyes(0.55, 1300); await UI.eyes(0.35, 380); await UI.eyes(1, 1500);
    await wait(500);
    const M = 'Meryl Mei Qi', voice = { pitch: 290, cps: 34 };
    let name = Save.data.username;
    await UI.dlg.say(M, 'Hello-', Object.assign({ auto: 450 }, voice));
    while (!name) {
      // outside claude.ai, a player with a linked account can log in here instead (new device, or after logging out)
      const alt = Account.available() ? 'I have an account' : null;
      const v = await UI.prompt({ title: 'Enter your username', label: '3 to 16 characters: letters, numbers and underscores.', placeholder: 'Username', max: 16, validate: v => /^[A-Za-z0-9_]{3,16}$/.test(v) ? null : 'Use 3 to 16 letters, numbers or underscores.', okText: 'That’s me', alt });
      if (v === UI.ALT) { if (await Account.loginFlow('')) return; continue; }
      name = v;
      Save.data.username = name; Save.write(); Net.setLobby();
    }
    await UI.dlg.say(M, `Hello- ${name}.`, voice);
    await UI.dlg.say(M, "I don't know how you got here, but now you're here. You're part of the team.", voice);
    W.mood = 'stink'; W.moodT = W.t;
    await UI.dlg.say(M, 'Our first heist starts soon. Now go clean yourself up, you STINK!', voice);
    UI.dlg.hide();
    await UI.eyes(0.4, 700); await UI.eyes(0.6, 300); await UI.eyes(0, 1400);
    Save.data.introDone = true; Save.write();
    await wait(600);
    await this.runCustom();
  },
  /* ---------- CUSTOMIZATION ---------- */
  // the look editor lives in title.js (the title's CUSTOMIZE button uses it too)
  async runCustom() { return Customizer.run({ story: true }); },
  /* ---------- TUTORIAL ---------- */
  async runTutorial() { this.state = 'tutorial'; UI.eyesSet(1); await Tutorial.run(); },
  /* ---------- HUB ---------- */
  async enterHub(opts = {}) {
    this.state = 'hub'; this.fps = false; Player.enabled = false; Player.holster(true); Input.unlock();
    if (this.mode && this.mode.exit && this.mode !== Hub) this.mode.exit();
    HUD.show(null); $('#results').hidden = true; $('#pause').hidden = true; $('#clickPlay').hidden = true; UI.dlg.hide(); UI.objective(null);
    await UI.fade(true, 400);
    const W = buildGarage();
    this.setWorld(W, { fovValue: 50 });
    UI.eyesSet(1);
    Sfx.ambience('garage');
    this.mode = Hub; Hub.enter(W);
    Net.loc = 'hub'; Net.setLobby();
    await UI.fade(false, 700);
    const s = Save.data;
    if (opts.welcome) {
      await wait(400);
      await UI.dlg.say('Jodio Joestar', "So you're the one Meryl dragged in. Whatever. Click me when you want to get paid.", { pitch: 480, auto: 2600 });
      await UI.dlg.say('Usagi Alohaoe', 'Oh! Meryl left you a Mysterious Arrow. Come see me, it\'s in your inventory!', { pitch: 700, auto: 2600 });
    }
    if (s.tutorialDone && !s.maskNote) {
      if (!opts.welcome) await wait(400);
      s.maskNote = true; s.owned.mask = true; Save.write();
      await UI.dlg.say('Meryl Mei Qi', `One more thing, ${s.username || 'rookie'}. I put a blank mask in your locker. Look in your inventory and make it yours before your first loud job.`, { pitch: 290, auto: 3600 });
      if (this.state === 'hub') { const lk = World.cur && World.cur.npcs.find(n => n.id === 'locker'); if (lk) { lk.hum.glow(0.06, 0.05, 0.02); setTimeout(() => { if (Hub.hover !== lk) lk.hum.glow(0, 0, 0); }, 2500); } UI.toast('Click your locker (back right) to open your inventory.', 'gold', 4500); }
    }
    if (opts.welcome || this.state === 'hub') UI.dlg.hide();
  },
  /* ---------- multiplayer hooks ---------- */
  onNet() {
    if (this.state === 'hub') Hub.refreshHud();
    if (UI.menuOpen && UI.menuOpen.state.id === 'party') UI.menuOpen.redraw();
  },
  onPartyLost() { },
  showInvite(inv) {
    const box = h('div', { class: 'box inv' });
    const acc = h('button', { class: 'btn gold' }, 'Accept'), dec = h('button', { class: 'btn' }, 'Decline');
    box.append(h('div', {}, h('b', {}, inv.n), ' invited you to their party.'), h('div', { class: 'row' }, acc, dec));
    $('#invites').append(box); Sfx.cash();
    const kill = () => box.remove();
    acc.onclick = () => { if (this.state === 'heist' || this.state === 'tutorial' || this.state === 'intro' || this.state === 'custom') { UI.toast('Finish what you are doing first, then accept from Dragona.'); return; } Net.accept(inv); kill(); };
    dec.onclick = () => { Net.decline(inv); kill(); };
    setTimeout(kill, 60000);
  },
  onHeistStart(m) {
    const d = m.data || {};
    if (m.sameTab || !Net.party || m.peer !== Net.party.leader) return;
    if (!HEIST_BY_ID[d.h] || !DIFFS[d.d] || !Array.isArray(d.members) || !d.members.includes(Net.myPeer)) return;
    if (this.state !== 'hub' && this.state !== 'training') return;
    if (this.mode === Training) Training.exit();
    UI.closeMenu();
    this.state = 'heist';
    UI.toast('Your party leader started a heist!', 'gold');
    Heist.start({ h: d.h, d: d.d, ap: d.ap === 'loud' ? 'loud' : 'stealth', seed: d.seed | 0, host: false, members: d.members.map(String).slice(0, 4) });
  },
  startHeist(hid, did, ap = 'stealth') {
    const seed = (Math.random() * 2 ** 31) | 0;
    this.state = 'heist';
    if (Net.inParty() && Net.isLeader()) {
      const members = Net.party.members.map(m => m.peer);
      Net.pemit('hstart', { h: hid, d: did, ap, seed, members });
      Heist.start({ h: hid, d: did, ap, seed, host: true, members });
    } else Heist.start({ h: hid, d: did, ap, seed, host: true, members: [Net.myPeer || 'me'] });
  },
  showResults(r) {
    HUD.show(null); UI.objective(null);
    const el = $('#results'); el.hidden = false; el.innerHTML = '';
    const win = h('div', { class: 'win box' });
    win.append(h('div', { class: 'ttl ' + (r.ok ? 'ok' : 'bad') }, r.ok ? 'HEIST COMPLETE' : 'HEIST FAILED'), h('div', { class: 'muted', style: 'text-align:center;margin-top:4px' }, `${r.def.name} · ${r.diff.name} · ${r.ap === 'loud' ? 'Loud' : 'Sneaky'}`));
    if (r.reason) win.append(h('div', { style: 'text-align:center;margin-top:6px' }, r.reason));
    win.append(h('div', { class: 'rule' }));
    const counts = {}; for (const t of r.sec) counts[t] = (counts[t] || 0) + 1;
    const kv = h('div', { class: 'kv' });
    for (const t in counts) kv.append(h('div', {}, `${LOOT_INFO[t].name} × ${counts[t]}`), h('div', { class: 'money' }, r.ok ? fmtMoney(LOOT_INFO[t].value * counts[t]) : '$0'));
    if (!r.sec.length) kv.append(h('div', { class: 'muted' }, 'No loot secured'), h('div', {}, ''));
    kv.append(h('div', {}, 'Difficulty multiplier'), h('div', {}, '×' + r.diff.mult));
    if (r.stealth) kv.append(h('div', {}, 'Stealth bonus (no alarm)'), h('div', { class: 'money' }, '+' + fmtMoney(r.stealth)));
    if (r.penalty) kv.append(h('div', {}, 'Masked up mid-heist (−10%)'), h('div', { style: 'color:#ff8a7a' }, '−' + fmtMoney(r.penalty)));
    kv.append(h('div', {}, 'Howler agents taken down'), h('div', {}, String(r.kills)));
    kv.append(h('div', {}, 'Time'), h('div', {}, `${Math.floor(r.time / 60)}:${String(r.time % 60).padStart(2, '0')}`));
    win.append(kv, h('div', { class: 'rule' }), h('div', { class: 'kv' }, h('div', { class: 'total' }, 'Payout'), h('div', { class: 'total money' }, fmtMoney(r.total))));
    win.append(h('div', { class: 'muted', style: 'font-size:13px;margin-top:6px' }, Admin.on ? 'Admin mode is on: this payout is logged. Keep it when you turn admin mode off.' : `Balance: ${fmtMoney(Save.data.money)}`));
    const back = h('button', { class: 'btn gold', style: 'width:100%;margin-top:14px' }, 'Back to the garage');
    back.onclick = () => { Sfx.click(); el.hidden = true; Heist.exit(); this.enterHub(); };
    win.append(back); el.append(win);
    if (r.ok) Sfx.cash(); else Sfx.deny();
  },
  /* ---------- server admin events (sent only by the owner/editors; the platform enforces it) ---------- */
  onAdminEvent(d, m) {
    if (d.k === 'announce') { const text = String(d.text || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 200).trim(); if (text) this.announce(text); }
    else if (d.k === 'refresh') this.serverRefresh();
    else if (d.k === 'ban' && Net.uid && d.id === Net.uid) this.applyBan();
    else if (d.k === 'unban' && Net.uid && d.id === Net.uid) this.liftBan();
  },
  onBans() {
    if (Net.isBanned(Net.uid)) { if (this.state !== 'boot' && this.state !== 'title') this.applyBan(); else this.isBanned = true; }
    else if (this.isBanned) this.liftBan();
    if (UI.menuOpen && UI.menuOpen.state.id === 'admin') UI.menuOpen.redraw();
  },
  applyBan() {
    if (this.isBanned && !$('#banScreen').hidden) return;
    this.isBanned = true;
    const el = $('#banScreen'); el.hidden = false; el.innerHTML = '';
    el.append(h('div', { class: 'box' }, h('div', { class: 'big' }, 'BANNED'), h('div', { style: 'margin-top:8px' }, 'You have been banned from this server.'), h('div', { class: 'muted', style: 'margin-top:6px;font-size:13px' }, "If you think this is a mistake, ask the game's owner to unban you.")));
    Player.enabled = false; Input.unlock(); UI.closeMenu();
    if (Heist.active) Heist.exit();
    Sfx.alarmOn(false); Sfx.drillOn(false);
    if (Net.party) Net.leaveParty(true);
    Net.loc = 'banned'; Net.setLobby();
  },
  liftBan() {
    if (!this.isBanned) return;
    this.isBanned = false; $('#banScreen').hidden = true;
    UI.toast('You were unbanned. Reloading…', 'gold');
    setTimeout(() => { try { location.reload(); } catch (e) { } }, 1400);
  },
  announce(text) {
    const box = h('div', { class: 'box ann' }, h('div', { class: 'l' }, 'SERVER ANNOUNCEMENT'), h('div', { class: 't' }, text));
    $('#announce').append(box); Sfx.cash();
    setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 400); }, 9000);
  },
  serverRefresh() {
    const el = $('#refreshScreen'); el.hidden = false; el.innerHTML = '';
    el.append(h('div', { class: 'box' }, h('div', { class: 'big' }, 'REFRESHING THE SERVER'), h('div', { class: 'muted', style: 'margin-top:6px' }, 'Hang tight, everyone is reloading…')));
    if (!Admin.on) Save.flush();
    setTimeout(() => { try { location.reload(); } catch (e) { } }, 1600);
    setTimeout(() => { el.hidden = true; if (Heist.active) Heist.exit(); if (this.state !== 'intro' && this.state !== 'custom' && this.state !== 'title' && this.state !== 'boot') this.enterHub(); }, 6000);
  },
  /* ---------- arrows ---------- */
  useArrow(id) {
    const s = Save.data, it = ITEMS[id];
    if ((s.items[id] || 0) <= 0) return;
    if (!it.pool.length) { UI.toast('No Stands can be awakened yet. Your arrow is safe until they arrive.'); Sfx.deny(); return; }
    // one Stand slot: the roll replaces what you have, and can land on the same one (roll.js adds the Legendary+ check)
    const cur = s.owned.stands[0] || null, got = pick(it.pool);
    s.items[id]--; s.owned.stands = [got]; s.eq.stand = got; Save.write();
    this.reveal(got, cur);
  },
  async reveal(standId, prev) {
    const def = STANDS[standId];
    const el = $('#reveal'); el.hidden = false; el.innerHTML = '';
    const inner = h('div', { class: 'inner' });
    const line = h('div', { class: 'sub' }, 'The arrow pierces you…');
    inner.append(line); el.append(inner);
    Sfx.whoosh(); await wait(1300);
    Sfx.standSummon();
    inner.innerHTML = '';
    const pv = h('div', { class: 'pv' });
    inner.append(h('div', { class: 'sub', style: 'color:#c9a6ff' }, 'ゴゴゴゴ  YOUR STAND HAS AWAKENED  ゴゴゴゴ'), h('div', { class: 'nm' }, `「${def.name}」`), pv,
      h('div', { class: 'muted', style: 'max-width:420px;margin:0 auto' }, `${def.ability}: ${def.desc}`),
      h('div', { style: 'margin-top:8px;font-size:13px;color:#d8c9ff' }, !prev ? 'Your Stand. Press R in the field (mask on) to summon it.' : prev === standId ? 'Same Stand again. You keep it.' : `Replaced 「${STANDS[prev] ? STANDS[prev].name : prev}」. You only get one Stand.`));
    const row = h('div', { style: 'display:flex;gap:8px;justify-content:center;margin-top:14px' });
    const ok = h('button', { class: 'btn gold' }, 'Nice');
    row.append(ok); inner.append(row);
    Preview.mount(pv, makeStand(standId, (Save.data.eq.skins || {})[standId] || null));
    const closeIt = () => { el.hidden = true; el.innerHTML = ''; if (UI.menuOpen) UI.menuOpen.redraw(); };
    ok.onclick = () => { Sfx.click(); closeIt(); };
  },
  buy(id, price, n = 1) {
    const s = Save.data;
    if (s.money < price) { Sfx.deny(); UI.toast('Not enough money. Pull off a heist first.'); return false; }
    if (!canBuy(id, n)) { Sfx.deny(); UI.toast('You already have the most you can carry of that.'); return false; }
    s.money -= price; grant(id, n); Save.write(); Sfx.buy(); UI.toast(`Bought ${ITEMS[id].name}${n > 1 ? ' × ' + n : ''}.`, 'gold'); Hub.refreshHud();
    return true;
  }
};

/* ======================================================== */
const Tutorial = {
  async run() {
    const W = buildTraining();
    Game.setWorld(W, { fov: true });
    Game.mode = this; Player.mode = this; this.W = W; this.skipped = false; this.done = false;
    this.stealthOn = false; this.civOn = false; this.civ = null; this.guard = null; this.resetting = false; this.holdT = 0;
    Net.loc = 'tutorial'; Net.setLobby();
    Sfx.ambience('training');
    Player.maxHp = 100; Player.reset(W.spawn, W.yaw);
    Player.loadout({ noGun: true, armor: null });
    StandCtl.id = null;
    HUD.show({ vitals: false, ammo: false, hotbar: true, xhair: true, objective: true });
    Game.fps = true;
    W.merylFace = Player.pos;
    await UI.fade(false, 700);
    const M = 'Meryl Mei Qi', v = { pitch: 290, cps: 36, noWait: true };
    const say = (t) => UI.dlg.say(M, t, v);
    say('Smells better already. Click the screen when you are ready.');
    await Game.requestControl();
    say('This is my training room. Use W A S D to move around.');
    UI.objective('Move around', 'W A S D');
    await Game.until(() => Player.moved > 9 || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(500);
    say('Good. Now jump with SPACE.');
    UI.objective('Jump', 'Press SPACE');
    const j0 = Player.jumped;
    await Game.until(() => Player.jumped > j0 || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(500);
    say('Hold SHIFT while you move forward to run. Running is loud, though, and you can only do it with your mask on during a job.');
    UI.objective('Run', 'Hold SHIFT + W');
    this.runT = 0;
    await Game.until(() => this.runT > 1.2 || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(500);
    say('Now press C to crouch. Crouched, your steps are silent and people have a harder time spotting you. Press C again, or jump, to stand up.');
    UI.objective('Crouch', 'Press C');
    await Game.until(() => (typeof Crouch !== 'undefined' && Crouch.on) || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(900);
    say("Here. A Howl-17. Don't lose it, it's the only one I'm handing out.");
    Player.loadout({ weapon: 'pistol', armor: null });
    UI.toast('Received: Howl-17 Pistol (slot 1)', 'gold');
    await wait(2200);
    say('Press 1 to whip it out.');
    UI.objective('Equip your pistol', 'Press 1');
    HUD.show({ vitals: false, ammo: true, hotbar: true, xhair: true, objective: true });
    await Game.until(() => Player.drawn || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(600);
    say('No bullets? Use your hands. Press 2 to put your fists up.');
    UI.objective('Put your fists up', 'Press 2');
    await Game.until(() => Player.slot === 2 || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(500);
    say('Left click throws a punch. Now press 1 to go back to the pistol.');
    UI.objective('Back to the pistol', 'Press 1');
    await Game.until(() => Player.slot === 1 || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(600);
    const dummy = Enemies.add(new Enemy('dummy', V3(0, 0, -14), { showBar: true, yaw: 0 }));
    FX.puff(V3(0, 1, -14), '#9a95a8', 2.4, 1.2); Sfx.whoosh();
    W.merylPoint = true;
    say("See that suit? HOWLER Co. They own half this island, and they'll stand between you and every payday. Shoot him.");
    UI.objective('Take down the Howler agent', 'Aim with the mouse, Left Click to shoot, F to reload');
    await Game.until(() => dummy.dead || this.skipped); if (this.skipped) return;
    W.merylPoint = false;
    UI.objectiveDone();
    say('Not bad.');
    await wait(1600);
    say('For a final test, beat one that resists.');
    await wait(1200);
    this.spawnResister();
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, objective: true });
    $('#vitals').classList.add('flash'); setTimeout(() => $('#vitals').classList.remove('flash'), 2800);
    UI.toast('That bar is your HEALTH. If it hits zero, you go down.', 'gold', 4200);
    UI.objective('Beat the Howler agent that fights back', 'Keep moving. He punches hard.');
    await Game.until(() => (this.resister && this.resister.dead) || this.skipped); if (this.skipped) return;
    UI.objectiveDone();
    await wait(1400);
    await this.lessonStealth(); if (this.skipped) return;
    await this.lessonMask(); if (this.skipped) return;
    await this.lessonBystander(); if (this.skipped) return;
    await this.lessonStand(); if (this.skipped) return;
    await this.lessonBriefing(); if (this.skipped) return;
    say("Alright, you're ready. Let's meet Jodio and the crew.");
    await wait(3200);
    await this.finish();
  },
  /* lesson: a Stand. Meryl lends you Star Platinum so you can feel how one fights */
  async lessonStand() {
    const S = StandCtl, before = Enemies.list.slice();
    for (const e of before) if (!e.dead) Enemies.remove(e);
    this.say("One more thing, and it's the big one. Some of us have a STAND: a spirit that fights for you. You'll get your own soon. For now, borrow this one. Star Platinum. Press R to call it.");
    S.desummon(true); S.id = 'sp'; S.skin = null; this.lent = true;
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: true, objective: true });
    UI.objective('Call the Stand', 'Press R');
    await Game.until(() => S.summoned || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(400);
    const dummy = this.standDummy = Enemies.add(new Enemy('dummy', V3(0, 0, -11), { showBar: true, yaw: 0 }));
    FX.puff(V3(0, 1, -11), '#9a95a8', 2.4, 1.2); Sfx.whoosh();
    this.say("See? It waits behind your shoulder. Walk up to that suit and Left Click. Your Stand floats out in front of you and throws the punch, not you. When it's done, it drifts back.");
    UI.objective('Hit the agent with your Stand', 'Get close, then Left Click');
    const h0 = dummy.hp;
    await Game.until(() => dummy.hp < h0 || dummy.dead || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(500);
    this.say("Every Stand has its own moves. Star Platinum's are on 1 to 4, some Stands use Q and F. The Stand panel on your screen lists every key and its cooldown. Press 1 for the barrage.");
    UI.objective('Use a Stand move', 'Press 1 (Barrage)');
    await Game.until(() => S.act === 2 || dummy.dead || this.skipped); if (this.skipped) return;
    UI.objectiveDone(); await wait(2200); if (this.skipped) return;
    this.say("Some Stands have quiet moves you can use unmasked while you case a job. Press R to put it away.");
    UI.objective('Put the Stand away', 'Press R');
    await Game.until(() => !S.summoned || this.skipped); if (this.skipped) return;
    UI.objectiveDone();
    this.returnStand();
    if (!dummy.dead) Enemies.remove(dummy); this.standDummy = null;
    this.say("I'll want that back. I'm giving you a Mysterious Arrow at the end: use it from the inventory at the hideout and see what wakes up. Big fighters like Star Platinum step in front of you to fight. Small ones do things their own way.");
    await wait(7200);
  },
  returnStand() {
    if (!this.lent) return; this.lent = false;
    StandCtl.desummon(true); StandCtl.id = null; StandCtl.skin = null;
    if (typeof SPK !== 'undefined' && SPK.reset) SPK.reset();
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: false, objective: true });
  },
  /* the rest of the game, in Meryl's words. E moves on, so nobody has to wait or rush */
  async lessonBriefing() {
    const lines = [
      ['Heists', 'Talk to Jodio', "Jobs come from Jodio at the hideout. Pick a job, pick sneaky or loud, and go. Sneaky pays a bonus if no alarm goes off."],
      ['Loot bags', 'Hold E to grab · G to throw', "Loot comes in bags. Hold E to grab one, G throws it to a friend or over a counter. Carry bags to the van out back to secure them, then get in the van and hold E to escape."],
      ['Stay alive', 'Your crew holds E to revive you', "Get dropped on a crew job and you go down instead of out. Crawl to a teammate and they hold E on you for three seconds to patch you up. Bleed out and Howler takes you."],
      ['The hideout', 'Click on anyone to talk', "At the hideout, click on anyone to talk. Charming Man sells arrows, guns and gear. Usagi does Stand skins and tasks. The locker has your inventory and your mask. Paco runs the training room. Darby and Josuke are down in the vault."],
      ['Weapons', '1 gun · 2 fists · Q next gun · F reload', "1 is your gun, 2 is your fists, F reloads. Buy more guns from Charming Man and Q switches between them. Hold right click to aim down the sights."],
      ['Oahu', 'Camera feeds · E cars · H horn · J quests', "The camera feeds by the door take you out to Oahu. Walk up to a car and press E to get in, H honks the horn. Crimes bring the police, and more stars means more cops. J opens your quest log."],
      ['Friends', 'Talk to Dragona', "Want company? Dragona invites friends into your party, up to four of you. The leader picks the heist and everyone comes along. Out in Oahu you see each other, ride around, and you can even fight each other."],
      ['Pause', 'Esc', "Esc pauses the game: settings, controls and the way out are all in there. The training room is always open if you want to practise."]
    ];
    for (const [title, hint, text] of lines) {
      UI.objective(title, hint + '  ·  E to continue');
      await UI.dlg.say('Meryl Mei Qi', text, { pitch: 290, cps: 40 });
      if (this.skipped) return;
    }
    UI.objective(null);
  },
  say(t) { return UI.dlg.say('Meryl Mei Qi', t, { pitch: 290, cps: 36, noWait: true }); },
  /* lesson: sneaky — no mask, stay unseen in restricted areas */
  async lessonStealth() {
    const W = this.W;
    Player.holster(); Player.stealth = true; Player.canMask = false; Player.setMasked(false); HUD.hotbar();
    HUD.show({ vitals: true, ammo: false, hotbar: true, xhair: true, objective: true });
    this.say("Every job can go two ways. Sneaky first: no mask. You're just another face, and nobody looks twice unless you're somewhere you shouldn't be.");
    UI.objective('Listen to Meryl', 'Sneaky or loud');
    await wait(5200); if (this.skipped) return;
    const a = V3(-6, 0, -16.5), b = V3(-6, 0, -27.6);
    this.guard = Enemies.add(new Enemy('guard', a, { patrol: [a, b], yaw: Math.PI }));
    FX.puff(V3(-6, 1, -16.5), '#9a95a8', 2, 1); Sfx.whoosh();
    const card = this.cardM = new THREE.Group();
    mesh(new THREE.BoxGeometry(0.2, 0.012, 0.13), MAT.std('#f2efe8', 0.5), card); mesh(new THREE.BoxGeometry(0.2, 0.013, 0.035), MAT.std('#d9483b', 0.6), card, 0, 0.001, -0.035);
    card.position.copy(W.keycardPos).add(V3(0, 0.01, 0)); card.rotation.y = 0.3; W.scene.add(card);
    this.say("See the STAFF ONLY corner? Grab the keycard off that desk. If the guard sees you in there, you're caught. You can't run or pull a weapon without a mask, so watch where he's looking.");
    UI.objective('Steal the keycard from the STAFF ONLY corner', "Stay out of the guard's sight while you're inside the red area");
    this.card = false; this.caught = 0; this.stealthOn = true;
    await Game.until(() => this.card || this.skipped);
    this.stealthOn = false; HUD.zone(null); HUD.interact(null); $('#detect').style.opacity = 0;
    if (this.skipped) return;
    UI.objectiveDone(); Sfx.cash();
    if (this.guard && !this.guard.dead) Enemies.remove(this.guard); this.guard = null;
    this.say(this.caught ? 'Got it. Sloppy, but you got it.' : 'Clean. Nobody saw a thing. Sneaky jobs pay a bonus for exactly that.');
    await wait(3000);
  },
  /* lesson: masks */
  async lessonMask() {
    Player.canMask = true; HUD.hotbar();
    this.say("Now the loud way. When a job goes bad, or you just want to kick the door in, mask up. Press Shift.");
    UI.objective('Put on your mask', 'Press Shift');
    await Game.until(() => Player.masked || this.skipped); if (this.skipped) return;
    UI.objectiveDone();
    this.say("Now everyone knows you're trouble. A mask doesn't come off. If one of us masks up, the whole crew is a target. Go loud halfway through a sneaky job and the pay drops ten percent.");
    await wait(6200);
  },
  /* lesson: bystanders on the phone */
  async lessonBystander() {
    const p = V3(2.2, 0, -7.5);
    const c = this.civ = new Civilian(p, { id: 0, seed: 0.37, look: 'guest', exits: [] });
    const d = Player.pos.clone().sub(p); c.yaw = Math.atan2(d.x, d.z); c.place();
    FX.puff(p.clone().add(V3(0, 1, 0)), '#9a95a8', 2, 1); Sfx.whoosh();
    c.startCall();
    this.say("Masked, people panic. That one is calling Howler right now! Hold E on them to hang up the call and sit them down.");
    UI.objective("Stop the bystander's call", 'Look at them and hold E before the call goes through');
    this.civOn = true;
    await Game.until(() => c.state === 3 || this.skipped);
    this.civOn = false; HUD.interact(null);
    if (this.skipped) return;
    UI.objectiveDone();
    this.say("Good. They'll stay down and keep quiet. On a loud job, do that to everyone who reaches for a phone. Every call brings Howler sooner.");
    await wait(5600); if (this.skipped) return;
    this.say("And loud jobs get worse the longer they take: bigger waves, then SWAT, then a helicopter. Get the bags and get out.");
    await wait(5200);
  },
  async caughtReset() {
    this.resetting = true; this.caught++;
    this.say("He saw you. Back out and try again. Wait until his back is turned.");
    Sfx.deny();
    await UI.fade(true, 400);
    Player.reset(V3(-3, 0, -9), 0.6);
    if (this.guard) { this.guard.sus = 0; this.guard.susTarget = null; this.guard.patrolI = 0; this.guard.pos.set(-6, 0, -16.5); this.guard.place(); }
    await UI.fade(false, 400);
    this.resetting = false;
  },
  updateLessons(dt) {
    const W = this.W, p = Player.pos;
    if (this.stealthOn) {
      const Z = W.tZone, inZ = p.x > Z.x0 && p.x < Z.x1 && p.z > Z.z0 && p.z < Z.z1;
      HUD.zone(inZ ? 'RESTRICTED · STAFF ONLY' : null);
      const g = this.guard;
      if (g && !this.resetting) {
        let seen = false;
        if (inZ) {
          const dv = p.clone().sub(g.pos); dv.y = 0; const dist = dv.length();
          const fwd = V3(Math.sin(g.yaw), 0, Math.cos(g.yaw));
          if (dist < 13 && (dist < 2 || dv.normalize().dot(fwd) > 0.5) && losClear(g.headPos(), V3(p.x, p.y + 1.5, p.z))) seen = true;
          if (seen) { g.sus = Math.min(1, g.sus + dt * lerp(1.7, 0.6, dist / 13)); g.susTarget = p.clone(); }
        }
        if (!seen) g.sus = Math.max(0, g.sus - dt * 0.4);
        if (g.sus >= 1) this.caughtReset();
      }
      const v = g ? g.sus : 0, det = $('#detect');
      det.style.opacity = v > 0.04 ? 0.4 + v * 0.6 : 0; det.textContent = v > 0.7 ? '!' : '?'; det.style.color = v > 0.7 ? '#ff6b5c' : '#ffd36b';
      // the keycard
      const kp = W.keycardPos, eye = R.camera.position, dk = kp.clone().sub(eye), L = dk.length();
      if (!this.card && L < 2.3 && dk.normalize().dot(Player.forward()) > 0.6) {
        if (Input.held('KeyE')) { this.holdT = (this.holdT || 0) + dt; if (this.holdT >= 0.6) { this.card = true; this.holdT = 0; if (this.cardM) this.cardM.visible = false; Sfx.click(); } }
        else this.holdT = 0;
        HUD.interact('Take the keycard', (this.holdT || 0) / 0.6);
      } else { this.holdT = 0; HUD.interact(null); }
    }
    const c = this.civ;
    if (c) {
      c.update(dt, { threats: [Player.pos], crowd: [], onCall: () => { this.say("Too slow, that call went through! Again. Hold E on them."); c.startCall(); } });
      if (this.civOn) {
        const eye = R.camera.position, dc = c.chestPos().sub(eye), L = dc.length();
        if (c.state === 2 && L < 4.2 && dc.normalize().dot(Player.forward()) > 0.55) {
          if (Input.held('KeyE')) { this.holdT = (this.holdT || 0) + dt; if (this.holdT >= 0.45) { this.holdT = 0; c.subdue(); Sfx.tone({ freq: 160, to: 120, type: 'sawtooth', gain: 0.05, dur: 0.18 }); FX.text(c.headPos().add(V3(0, 0.45, 0)), 'GET DOWN!', '#ffd36b', 0.32, 0.9); } }
          else this.holdT = 0;
          HUD.interact('Hang up their call and sit them down', (this.holdT || 0) / 0.45);
        } else { this.holdT = 0; HUD.interact(null); }
      }
    }
  },
  spawnResister() {
    if (this.resister && !this.resister.dead) Enemies.remove(this.resister);
    this.resister = Enemies.add(new Enemy('brawler', V3(rand(-3, 3), 0, -17), { showBar: true, speedMul: 0.85, dmgMul: 0.75 }));
    FX.puff(this.resister.pos.clone().add(V3(0, 1, 0)), '#9a95a8', 2.4, 1.2); Sfx.whoosh();
  },
  async finish() {
    if (this.done) return; this.done = true;
    Player.enabled = false; Game.fps = false; Input.unlock(); UI.dlg.hide(); UI.objective(null);
    const s = Save.data;
    if (!s.tutorialDone) { s.tutorialDone = true; s.money += 1000; s.items.arrow4 = (s.items.arrow4 || 0) + 1; }
    s.owned.mask = true;
    Save.write();
    await UI.fade(true, 900);
    this.exit();
    await Game.enterHub({ welcome: true });
  },
  skip() { this.skipped = true; Game.waiters.forEach(w => w.res()); Game.waiters = []; this.finish(); },
  update(dt) {
    if (Game.mode !== this) return;
    Player.update(dt);
    if (this.lent) StandCtl.update(dt);
    if (Player.sprint) this.runT = (this.runT || 0) + dt;
    Enemies.update(dt, [{ pos: Player.pos, local: true, alive: !Player.downed, moving: Math.hypot(Player.vel.x, Player.vel.z) > 2 }]);
    this.updateLessons(dt);
    FX.update(dt); FX.tickLight(dt);
    HUD.update();
  },
  async onPlayerDown() {
    Player.downed = true; Player.enabled = false;
    UI.dlg.say('Meryl Mei Qi', 'Get up. Again.', { pitch: 290, noWait: true });
    await UI.fade(true, 500);
    Player.reset(this.W.spawn, 0); Player.downed = false; Player.hp = Player.maxHp;
    this.spawnResister();
    await UI.fade(false, 500);
    Player.enabled = Input.locked;
    if (!Input.locked) Game.pause();
  },
  exit() {
    this.returnStand(); this.standDummy = null;
    this.stealthOn = false; this.civOn = false; this.guard = null;
    if (this.civ) { this.civ.dispose(); this.civ = null; }
    Enemies.clear(); Player.holster(true); HUD.show(null); HUD.zone(null); HUD.interact(null); Game.fps = false;
    $('#detect').style.opacity = 0;
    Player.stealth = false; Player.canMask = false; Player.setMasked(false);
  }
};

/* ======================================================== */
const Training = {
  async enter() {
    Game.state = 'training';
    UI.closeMenu(); $('#hubHud').hidden = true; $('#hoverTag').hidden = true;
    await UI.fade(true, 500);
    const W = buildTraining();
    W.scene.remove(W.meryl.root);
    const paco = makePaco(); paco.root.position.set(11, 1.2, -6); paco.root.rotation.y = -Math.PI / 2 - 0.35; W.scene.add(paco.root);
    W.updaters.push((dt, t) => { paco.resetPose(); paco.set({ shL: [-0.5, 0, 0.32], elL: [-1.7, -1.25, 0], shR: [-0.45, 0, -0.32], elR: [-1.7, 1.25, 0] }); paco.breathe(t, 1.5); const d = Player.pos.clone().sub(paco.root.position); paco.root.rotation.y = dampAngle(paco.root.rotation.y, Math.atan2(d.x, d.z), 3, dt); });
    Game.setWorld(W, { fov: true });
    Game.mode = this; Player.mode = this; this.W = W;
    Net.loc = 'training'; Net.setLobby();
    Sfx.ambience('training');
    Player.maxHp = 100; Player.reset(W.spawn, W.yaw); Player.loadout({}); StandCtl.setup();
    HUD.show({ vitals: true, ammo: true, hotbar: true, xhair: true, stand: !!StandCtl.id, objective: true });
    UI.objective('Training room', 'T: summon Howler agents · R: Stand · 1 gun · 2 fists · Esc: pause');
    Game.fps = true;
    await UI.fade(false, 600);
    UI.dlg.say('Paco Lovelantes', 'Press T and I\'ll send in some Howler punks. Go wild, hermano.', { pitch: 200, auto: 2800 }).then(() => UI.dlg.hide());
    await Game.requestControl();
  },
  civs: [],
  update(dt) {
    if (Game.mode !== this) return;
    Player.update(dt); StandCtl.update(dt);
    Enemies.update(dt, [{ pos: Player.pos, local: true, alive: !Player.downed, moving: Math.hypot(Player.vel.x, Player.vel.z) > 2 }]);
    if (this.civs.length) { const ctx = { crowd: this.civs, onCall: c => this.onCivCall(c) }; for (const c of this.civs) c.update(dt, ctx); }
    FX.update(dt); FX.tickLight(dt);
    HUD.update();
    if (Input.pressed('KeyT') && Player.enabled) this.summonMenu();
  },
  summonMenu() {
    Game.suppressPause = true; Player.enabled = false; Input.unlock();
    setTimeout(() => { Game.suppressPause = false; }, 300);
    const spawn = (type, n = 1) => { for (let i = 0; i < n; i++) { const sp = pick(this.W.enemySpots).clone().add(V3(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))); Enemies.add(new Enemy(type, sp, { yaw: 0 })); FX.puff(sp.clone().add(V3(0, 1, 0)), '#9a95a8', 2, 1); } Sfx.whoosh(); };
    UI.openMenu({
      who: 'Summon', sub: 'Paco sends in Howler agents for practice', render: (b) => {
        const g = h('div', { class: 'grid' });
        const card = (t, d, fn) => g.append(h('div', { class: 'box card', onclick: () => { Sfx.click(); fn(); } }, h('div', { class: 't' }, t), h('div', { class: 'd' }, d)));
        card('Standing dummy', 'Does not move or fight back.', () => spawn('dummy'));
        card('Brawler', 'Rushes you and punches.', () => spawn('brawler'));
        card('Gunman', 'Keeps distance and shoots.', () => spawn('grunt'));
        card('Heavy', 'Armored, slow, shotgun.', () => spawn('heavy'));
        card('A whole squad', 'Three gunmen and two brawlers.', () => { spawn('grunt', 3); spawn('brawler', 2); });
        card('Clear the room', 'Removes every agent.', () => Enemies.clear());
        card(Player.stealth ? 'Stop casing practice' : 'Casing practice', Player.stealth ? 'Back to normal training: mask off, bystanders leave.' : 'Unmasked, with bystanders around. Try your Stand\'s casing moves on 3 and 4. Shift masks up.', () => this.casing(!Player.stealth));
        card('Heal and refill', 'Full health, armor and ammo.', () => { Player.hp = Player.maxHp; Player.armor = Player.maxArmor; if (Player.gun) { Player.gun.mag = Player.gun.def.mag; Player.gun.reserve = Player.gun.def.reserve; } StandCtl.cd = { punch: 0, barrage: 0, special: 0 }; });
        b.append(g, h('div', { class: 'muted', style: 'font-size:13px;margin-top:12px' }, 'Task progress only counts during heists.'));
        b.append(h('button', { class: 'btn gold', style: 'margin-top:12px', onclick: () => { UI.closeMenu(); } }, 'Back to training'));
      }, onClose: () => { if (Game.mode === this) { $('#clickPlay').hidden = false; Game.requestControl(); } }
    });
  },
  async onPlayerDown() {
    Player.downed = true; Player.enabled = false;
    UI.dlg.say('Paco Lovelantes', 'Get up! Again!', { pitch: 200, auto: 1400 }).then(() => UI.dlg.hide());
    await UI.fade(true, 400);
    Player.reset(this.W.spawn, 0); Player.hp = Player.maxHp; Player.armor = Player.maxArmor;
    await UI.fade(false, 400);
    Player.enabled = Input.locked;
    if (!Input.locked) Game.pause();
  },
  onEnemyDeath(e, o) { },
  /* casing practice: unmasked, with a few bystanders wandering the room */
  casing(on) {
    for (const c of this.civs) c.dispose(); this.civs = [];
    StandCtl.desummon(true); Player.holster(true);
    Player.stealth = on; Player.canMask = on; Player.setMasked(false);
    if (on) {
      const spots = this.W.enemySpots;
      for (let i = 0; i < 4; i++) { const p = pick(spots).clone().add(V3(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))); this.civs.push(new Civilian(p, { id: i, spots, look: i === 3 ? 'staff' : 'guest', yaw: rand(-3, 3) })); }
      UI.toast('Casing practice: you are unmasked. Use 3 and 4 for your Stand\'s casing moves. Shift masks you up.', 'gold', 4200);
    }
    HUD.hotbar();
  },
  onCivCall(c) {
    if (!c.bmCall) return;
    c.bmCall = false;
    for (let i = 0; i < 3; i++) { const sp = pick(this.W.enemySpots).clone().add(V3(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))); Enemies.add(new Enemy('grunt', sp, { yaw: 0 })); FX.puff(sp.clone().add(V3(0, 1, 0)), '#9a95a8', 2, 1); }
    UI.toast('The bystander called Howler on you!', '', 2400);
  },
  leave() { this.exit(); Game.enterHub(); },
  exit() {
    StandCtl.desummon(true); Enemies.clear(); Player.holster(true); HUD.show(null); Game.fps = false; UI.objective(null); StandCtl.clearModel();
    for (const c of this.civs) c.dispose(); this.civs = [];
    Player.stealth = false; Player.canMask = false; Player.setMasked(false);
  }
};

/* ======================================================== */
const Hub = {
  W: null, ray: new THREE.Raycaster(),
  enter(W) {
    this.W = W; this.hover = null;
    $('#hubHud').hidden = false; this.refreshHud();
  },
  refreshHud() {
    if (Game.state !== 'hub') return;
    const s = Save.data;
    $('#hubName').textContent = s.username || '—';
    $('#hubMoney').textContent = Admin.on ? '∞' : fmtMoney(s.money);
    $('#hubAdmin').hidden = !Admin.on; $('#adminBtn').hidden = !Admin.on;
    const pe = $('#hubParty'); pe.innerHTML = '';
    if (Net.party && Net.party.members.length > 1) {
      pe.append(h('div', { class: 'muted' }, `Party (${Net.party.members.length}/4)`));
      for (const m of Net.party.members) pe.append(h('div', { class: m.peer === Net.party.leader ? 'lead' : '' }, m.peer === Net.party.leader ? Icon.el('star', 13, 'currentColor', { style: 'vertical-align:-0.15em;display:inline-block;margin-right:5px' }) : '· ', m.n + (m.peer === Net.myPeer ? ' (you)' : '')));
    } else pe.append(h('div', { class: 'muted' }, Net.room ? `Solo · ${Net.onlinePlayers().length} other player${Net.onlinePlayers().length === 1 ? '' : 's'} online` : 'Solo · offline'));
  },
  update(dt) {
    const W = this.W; if (!W) return;
    const mx = clamp((Input.mouse.x / innerWidth - 0.5) || 0, -0.5, 0.5), my = clamp((Input.mouse.y / innerHeight - 0.5) || 0, -0.5, 0.5);
    const cp = W.cam.pos;
    const wantFov = Math.max(46, 2 * Math.atan(Math.tan(37 * Math.PI / 180) / R.camera.aspect) * 180 / Math.PI);
    if (Math.abs(R.camera.fov - wantFov) > 0.5) R.setFov(wantFov);
    // the view gently follows the mouse: a little parallax plus a small turn toward the cursor
    this.fx = damp(this.fx || 0, mx, 3.2, dt); this.fy = damp(this.fy || 0, my, 3.2, dt);
    R.camera.position.set(cp.x + this.fx * 0.3, cp.y - this.fy * 0.12, cp.z);
    R.camera.lookAt(W.cam.look.x + this.fx * 0.3, W.cam.look.y - this.fy * 0.12, W.cam.look.z);
    R.camera.rotateY(-this.fx * 0.16); R.camera.rotateX(-this.fy * 0.09);
    if (UI.menuOpen || !$('#reveal').hidden) { this.setHover(null); return; }
    const ndc = new THREE.Vector2((Input.mouse.x / innerWidth) * 2 - 1, -(Input.mouse.y / innerHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, R.camera);
    if (Input.mouse.lDown && W.glyphs) {
      const gh = this.ray.intersectObjects(W.glyphs, false);
      if (gh.length) { const g = gh[0].object; g.flash = 1; Sfx.blip(300 + g.userData.glyph * 150); Admin.glyph(g.userData.glyph); return; }
    }
    const hits = this.ray.intersectObjects(W.npcs.map(n => n.hum.root), true);
    const id = hits.length ? hits[0].object.userData.npc : null;
    this.setHover(id ? W.npcs.find(n => n.id === id) : null);
    if (this.hover) {
      const tag = $('#hoverTag'); tag.hidden = false;
      const p = this.hover.hum.j.head.getWorldPosition(V3()).add(V3(0, 0.42, 0)).project(R.camera);
      const tw = tag.offsetWidth || 200, th = tag.offsetHeight || 60;
      // keep the name tag fully on screen
      const left = clamp((p.x + 1) / 2 * innerWidth, tw / 2 + 10, innerWidth - tw / 2 - 10);
      const top = clamp((1 - p.y) / 2 * innerHeight, th * 1.2 + 10, innerHeight - 10);
      tag.style.left = left + 'px'; tag.style.top = top + 'px';
      if (Input.mouse.lDown) this.open(this.hover.id);
    }
  },
  setHover(n) {
    if (this.hover === n) return;
    if (this.hover) this.hover.hum.glow(0, 0, 0);
    this.hover = n;
    if (this.W) this.W.hoverId = n ? n.id : null;
    const tag = $('#hoverTag');
    R.renderer.domElement.style.cursor = n ? 'pointer' : 'default';
    if (!n) { tag.hidden = true; return; }
    n.hum.glow(0.07, 0.05, 0.03);
    $('.n', tag).textContent = n.label; $('.r', tag).textContent = n.role;
    Sfx.hover();
  },
  open(id) {
    Sfx.click(); this.setHover(null);
    if (id === 'paco') Menus.paco();
    else if (id === 'jodio') Menus.heists();
    else if (id === 'dragona') Menus.party();
    else if (id === 'charming') Menus.shop();
    else if (id === 'usagi') Menus.usagi();
    else if (id === 'locker') Menus.locker();
  },
  exit() { $('#hubHud').hidden = true; $('#hoverTag').hidden = true; R.renderer.domElement.style.cursor = 'default'; }
};

/* ======================================================== */
const Menus = {
  paco() {
    UI.openMenu({
      who: 'Paco Lovelantes', sub: 'Training room', quote: 'You wanna get stronger, hermano? Hit the training room. Summon as many Howler punks as you want.', render: (b) => {
        b.append(h('div', { class: 'kv', style: 'grid-template-columns:140px 1fr;max-width:560px' },
          h('div', {}, 'T'), h('div', {}, 'Open the summon menu'), h('div', {}, '1 / 2'), h('div', {}, 'Gun / fists'), h('div', {}, 'F'), h('div', {}, 'Reload'), h('div', {}, 'R'), h('div', {}, 'Summon or dismiss your Stand'), h('div', {}, 'Stand: M1 / Q / F'), h('div', {}, 'Punch · barrage · special'), h('div', {}, 'Shift'), h('div', {}, 'Sprint'), h('div', {}, 'Esc'), h('div', {}, 'Pause, or go back to the garage')));
        b.append(h('button', { class: 'btn gold', style: 'margin-top:16px', onclick: () => { Hub.exit(); Training.enter(); } }, 'Enter the training room'));
      }
    }).state.id = 'paco';
  },
  heists() {
    let sel = HEISTS[0].id, diff = 'normal', ap = 'stealth';
    const m = UI.openMenu({
      who: 'Jodio Joestar', sub: 'Pick the job', quote: 'Money is everything on this island. Pick a job and let\'s go get rich.', wide: true, render: (b, tab, redraw) => {
        const inParty = Net.inParty(), leader = !Net.party || Net.isLeader();
        const g = h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(260px,1fr))' });
        for (const H of HEISTS) {
          const c = h('div', { class: 'box card' + (H.id === sel ? ' sel' : ''), onclick: () => { sel = H.id; Sfx.click(); redraw(); } },
            h('div', { class: 's' }, H.loc), h('div', { class: 't' }, H.name), h('div', { class: 'stars' }, [0, 1, 2].map(i => Icon.el(i < H.stars ? 'star' : 'starO', 16, 'currentColor', { style: 'display:inline-block;vertical-align:middle;margin-right:2px' }))),
            h('div', { class: 'd' }, H.desc),
            h('div', { class: 'kv', style: 'grid-template-columns:1fr auto;font-size:13px;margin-top:4px' }, h('div', { class: 'muted' }, 'Bags needed'), h('div', {}, String(H.req) + (H.special ? ' + the Lava Rock' : '')), h('div', { class: 'muted' }, 'Estimated take'), h('div', { class: 'money' }, H.est), h('div', { class: 'muted' }, 'Building'), h('div', {}, H.size || ''), h('div', { class: 'muted' }, 'Guards'), h('div', {}, String(H.guards))));
          g.append(c);
        }
        b.append(g, h('div', { class: 'rule' }));
        b.append(h('div', { class: 'cap' }, 'Approach'));
        const apCard = (k, t, d) => h('div', { class: 'box apCard' + (k === 'loud' ? ' loud' : '') + (ap === k ? ' sel' : ''), role: 'button', tabindex: '0', onclick: () => { ap = k; Sfx.click(); redraw(); } }, h('div', { class: 't' }, t), h('div', { class: 'd' }, d));
        b.append(h('div', { class: 'apRow' },
          apCard('stealth', 'SNEAKY', 'No masks. You blend in with the customers. Stay out of restricted areas when people can see you, find PINs, keys and switches. No running or weapons. +25% pay if no alarm goes off. Press Shift at any time to mask up and go loud (−10% pay).'),
          apCard('loud', 'LOUD', 'Masks on from the start. Everyone fears you: guards fight, people run or call Howler (hold E on them to hang up and sit them down). The longer it takes, the bigger the waves: SWAT and a helicopter join in.')),
          h('div', { class: 'rule' }));
        const row = h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center' }, h('span', { class: 'cap', style: 'margin-right:6px' }, 'Difficulty'));
        for (const k in DIFFS) row.append(h('button', { class: 'btn' + (diff === k ? ' sel' : ''), onclick: () => { diff = k; Sfx.click(); redraw(); } }, `${DIFFS[k].name} ×${DIFFS[k].mult}`));
        b.append(row);
        const crew = inParty ? `Crew: ${Net.party.members.map(x => x.n).join(', ')}` : 'Crew: just you. Visit Dragona to bring friends.';
        b.append(h('div', { class: 'muted', style: 'margin-top:10px;font-size:13px' }, crew));
        const go = h('button', { class: 'btn gold', style: 'margin-top:12px;font-size:16px;padding:10px 20px', disabled: !leader }, leader ? `Start ${HEIST_BY_ID[sel].name} (${ap === 'loud' ? 'loud' : 'sneaky'})` : 'Only the party leader can start a heist');
        go.onclick = () => { if (!leader) return; UI.closeMenu(); Hub.exit(); Game.startHeist(sel, diff, ap); };
        b.append(go);
        b.append(h('div', { class: 'muted', style: 'font-size:12px;margin-top:10px' }, 'In a heist: E interact (hold) · G throw bag · 1 gun · 2 fists · Shift mask · R Stand · F reload · Shift sprint'));
      }
    });
    m.state.id = 'heists';
  },
  party() {
    const m = UI.openMenu({
      who: 'Dragona Joestar', sub: 'Party', quote: 'Smooth moves need a smooth crew. Bring up to three friends. Only the leader picks the heist, and everyone comes along.', render: (b) => {
        if (!Net.room) {
          const txt = Net.mode === 'claude'
            ? ['Online play is not available here', 'Open this game from its claude.ai link while signed in. Share that link with friends (use Share, then give them access) and they can join you here. Your save also syncs to your account there.']
            : ["You're offline", 'Everything solo still works: heists, the hideout and Oahu. To play with friends, connect to the internet and reload this page. Anyone who opens the same page shows up here.'];
          b.append(h('div', { class: 'box', style: 'padding:14px 16px;max-width:640px' }, h('div', { class: 'cap' }, txt[0]), h('div', { class: 'rule' }), h('div', {}, txt[1])));
          return;
        }
        if (!Net.connected) b.append(h('div', { class: 'muted', style: 'margin-bottom:8px' }, 'Connecting to the lobby…'));
        const lead = Net.isLeader();
        const pBox = h('div', { class: 'list' });
        b.append(h('div', { class: 'cap' }, Net.party ? `Your party (${Net.party.members.length}/4)` : 'Your party'), pBox);
        if (Net.party) {
          for (const mm of Net.party.members) {
            const row = h('div', { class: 'box lrow' }, h('span', { style: 'color:var(--gold)' }, mm.peer === Net.party.leader ? Icon.el('star', 15, 'currentColor', { style: 'display:inline-block;vertical-align:middle' }) : '·'), h('span', { class: 'grow' }, mm.n + (mm.peer === Net.myPeer ? ' (you)' : '')));
            if (lead && mm.peer !== Net.myPeer) row.append(h('button', { class: 'btn red', onclick: () => { Net.kick(mm.peer); Sfx.click(); } }, 'Kick'));
            pBox.append(row);
          }
          pBox.append(h('button', { class: 'btn', style: 'align-self:flex-start', onclick: () => { Net.leaveParty(); } }, lead ? 'Disband party' : 'Leave party'));
        } else pBox.append(h('div', { class: 'muted' }, 'You are solo. Invite someone below to start a party. You will be the leader.'));
        b.append(h('div', { class: 'muted', style: 'font-size:13px;margin-top:8px;max-width:640px' }, 'Together: the leader picks a heist from Jodio and the whole party goes in. In Oahu free roam (the camera feeds) you see each other, ride around, and can fight each other with guns, fists and Stands. A knockout from a party member costs no hospital bill.'));
        if (Net.pending.length) {
          b.append(h('div', { class: 'rule' }), h('div', { class: 'cap' }, 'Invites'));
          for (const inv of Net.pending) b.append(h('div', { class: 'box lrow' }, h('span', { class: 'grow' }, `${inv.n} invited you`), h('button', { class: 'btn gold', onclick: () => Net.accept(inv) }, 'Accept'), h('button', { class: 'btn', onclick: () => Net.decline(inv) }, 'Decline')));
        }
        b.append(h('div', { class: 'rule' }), h('div', { class: 'cap' }, 'Players online'));
        const list = Net.onlinePlayers();
        if (!list.length) b.append(h('div', { class: 'muted' }, 'Nobody else has the game open right now. Share this game\'s link with friends so they can join.'));
        const canInvite = !Net.party || lead;
        for (const p of list) {
          const inMine = Net.party && Net.party.members.some(x => x.peer === p.peer);
          const where = { hub: 'in the garage', training: 'training', heist: 'on a heist', tutorial: 'in the tutorial', title: 'on the title screen', open: 'in Oahu' }[p.loc] || '';
          const btn = h('button', { class: 'btn gold', disabled: inMine || !canInvite || p.loc === 'heist' || p.loc === 'tutorial' || (Net.party && Net.party.members.length >= 4) }, inMine ? 'In party' : 'Invite');
          btn.onclick = () => { Sfx.click(); Net.invite(p.peer); btn.disabled = true; btn.textContent = 'Invited'; };
          b.append(h('div', { class: 'box lrow' }, h('span', { class: 'grow' }, p.n + (p.otherTab ? ' (your other tab)' : '') + (p.guest ? ' · guest' : '')), h('span', { class: 'muted', style: 'font-size:12px' }, where), btn));
        }
        if (!canInvite) b.append(h('div', { class: 'muted', style: 'font-size:13px;margin-top:6px' }, 'Only the party leader can invite.'));
      }
    });
    m.state.id = 'party';
  },
  shop() {
    const m = UI.openMenu({
      who: 'Charming Man', sub: 'Offers, bundles, arrows, accessories and gear', wide: true,
      quote: 'Everything here is legit. Mostly. Don\'t ask where it came from.',
      tabs: [{ id: 'offers', label: 'Offers' }, { id: 'bundles', label: 'Bundles' }, { id: 'arrows', label: 'Arrows' }, { id: 'acc', label: 'Accessories' }, { id: 'gear', label: 'Gear' }],
      render: (b, tab, redraw) => {
        const s = Save.data;
        b.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px' }, h('div', { class: 'cap' }, { offers: 'Today\'s offers', bundles: 'Bundles', arrows: 'Arrows', acc: 'Accessories', gear: 'Gear' }[tab]), h('div', { class: 'money', style: 'font-size:18px;font-weight:900' }, Admin.on ? '∞' : fmtMoney(s.money))));
        const split = h('div', { class: 'split' }), g = h('div', { class: 'grid' }), side = h('div', {});
        split.append(g, side); b.append(split);
        let focus = null;
        const showTip = (id, price, note) => { side.innerHTML = ''; side.append(UI.itemTip(ITEMS[id], h('div', {}, h('div', { class: 'kv', style: 'grid-template-columns:1fr auto' }, h('div', {}, 'Price'), h('div', { class: 'money' }, fmtMoney(price)), h('div', {}, 'You own'), h('div', {}, String(owns(id)))), note ? h('div', { class: 'muted', style: 'font-size:13px;margin-top:6px' }, note) : null))); };
        const itemCard = (id, price, was, tag) => {
          const it = ITEMS[id], full = !canBuy(id);
          const btn = h('button', { class: 'btn gold', disabled: full || s.money < price }, full ? (it.stack > 1 ? 'Stack full' : 'Owned') : 'Buy');
          btn.onclick = e => { e.stopPropagation(); if (Game.buy(id, price)) redraw(); };
          const c = h('div', { class: 'box card', onmouseenter: () => showTip(id, price), onclick: () => showTip(id, price) },
            h('div', { class: 'icon' }, iconCanvas(id, 110, 64)), tag ? h('span', { class: 'tag', style: 'align-self:flex-start' }, tag) : null,
            h('div', { class: 't' }, it.name), h('div', { class: 's' }, `${it.type} · ${it.slot}`),
            h('div', { class: 'pr' }, h('span', { class: 'money' }, fmtMoney(price)), was ? h('span', { class: 'was' }, fmtMoney(was)) : null, h('span', { style: 'flex:1' }), btn));
          g.append(c); if (!focus) { focus = id; showTip(id, price); }
        };
        const soon = () => { const [t, d] = SOON[tab]; g.append(h('div', { class: 'box card soon' }, h('div', { class: 'icon' }, iconCanvas('soon', 110, 64)), h('span', { class: 'tag', style: 'align-self:flex-start' }, 'FUTURE UPDATE'), h('div', { class: 't' }, t), h('div', { class: 'd' }, d))); };
        if (tab === 'offers') {
          for (const o of dailyOffers()) { const it = ITEMS[o.id]; const p = Math.round(it.price * (1 - o.off) / 50) * 50; itemCard(o.id, p, it.price, `-${Math.round(o.off * 100)}%`); }
          const now = new Date(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)); const ms = next - now;
          b.append(h('div', { class: 'muted', style: 'font-size:13px;margin-top:10px' }, `New offers in ${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m.`));
        } else if (tab === 'bundles') {
          for (const B of BUNDLES) {
            const was = Object.entries(B.items).reduce((a, [k, n]) => a + ITEMS[k].price * n, 0);
            const blocked = Object.entries(B.items).some(([k, n]) => !canBuy(k, n));
            const btn = h('button', { class: 'btn gold', disabled: blocked || s.money < B.price }, blocked ? 'Already owned' : 'Buy bundle');
            btn.onclick = e => { e.stopPropagation(); if (s.money < B.price) { Sfx.deny(); return; } s.money -= B.price; for (const [k, n] of Object.entries(B.items)) grant(k, n); Save.write(); Sfx.buy(); UI.toast(`Bought the ${B.name}.`, 'gold'); Hub.refreshHud(); redraw(); };
            g.append(h('div', { class: 'box card', onmouseenter: () => { side.innerHTML = ''; side.append(h('div', { class: 'box tip' }, h('div', { class: 'nm' }, B.name), h('div', { class: 'rule' }), h('div', { class: 'cap' }, 'Contains'), ...Object.entries(B.items).map(([k, n]) => h('div', {}, `${ITEMS[k].name} × ${n}`)), h('div', { class: 'rule' }), h('div', {}, B.desc))); } },
              h('div', { class: 'icon' }, iconCanvas('bundle', 110, 64)), h('span', { class: 'tag', style: 'align-self:flex-start' }, `SAVE ${fmtMoney(was - B.price)}`), h('div', { class: 't' }, B.name), h('div', { class: 'd' }, B.desc),
              h('div', { class: 'pr' }, h('span', { class: 'money' }, fmtMoney(B.price)), h('span', { class: 'was' }, fmtMoney(was)), h('span', { style: 'flex:1' }), btn)));
          }
        } else {
          for (const id in ITEMS) if (ITEMS[id].cat === tab && ITEMS[id].price > 0) itemCard(id, ITEMS[id].price);
        }
        soon();
      }
    });
    m.state.id = 'shop';
  },
  usagi(tab0) {
    const m = UI.openMenu({
      who: 'Usagi Alohaoe', sub: 'Stand skins, tasks and your inventory', wide: true, tab: tab0,
      quote: 'Ooh, your Stand would look SO good in a new skin. Some I sell, some you earn by doing tasks with that Stand equipped!',
      tabs: [{ id: 'skins', label: 'Stand Skins' }, { id: 'tasks', label: 'Tasks' }, { id: 'inv', label: 'Inventory' }],
      render: (b, tab, redraw) => {
        const s = Save.data, st = s.eq.stand && s.owned.stands.includes(s.eq.stand) ? s.eq.stand : null;
        if (tab !== 'inv' && !st) {
          b.append(h('div', { class: 'box', style: 'padding:14px 16px;max-width:620px' }, h('div', { class: 'cap' }, 'No Stand yet'), h('div', { class: 'rule' }),
            h('div', {}, 'You don\'t have a Stand yet. Use a Mysterious Arrow from the Inventory tab, or buy one from Charming Man. Skins and tasks are per Stand.'),
            h('button', { class: 'btn gold', style: 'margin-top:10px', onclick: () => { UI.menuOpen.state.tab = 'inv'; redraw(); } }, 'Open inventory')));
          return;
        }
        if (tab === 'skins') {
          const owned = s.owned.skins[st] || [];
          const cur = s.eq.skins[st] || null;
          const split = h('div', { class: 'split' }), g = h('div', { class: 'grid' }), side = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
          const pv = h('div', { class: 'preview3d' }); side.append(pv, h('div', { class: 'box tip' }, h('div', { class: 'nm' }, STANDS[st].name), h('div', { class: 'muted', style: 'font-size:13px' }, `Skin: ${cur ? STAND_SKINS[cur].name : 'Default'}`)));
          split.append(g, side); b.append(split);
          const preview = sk => Preview.set(makeStand(st, sk));
          Preview.mount(pv, makeStand(st, cur));
          const card = (sk, name, desc, pal, foot) => g.append(h('div', { class: 'box card' + ((sk || null) === cur ? ' sel' : ''), onmouseenter: () => preview(sk), onmouseleave: () => preview(cur) },
            h('div', { style: 'display:flex;gap:4px' }, ...pal.map(c => h('span', { style: `width:22px;height:22px;background:${c};border:1px solid #0006` }))),
            h('div', { class: 't' }, name), h('div', { class: 'd' }, desc), foot));
          card(null, 'Default', `${STANDS[st].name} as it first appeared.`, STANDS[st].pal, h('div', { class: 'pr' }, cur ? h('button', { class: 'btn', onclick: () => { delete s.eq.skins[st]; Save.write(); Sfx.click(); redraw(); } }, 'Equip') : h('span', { class: 'muted' }, 'Equipped')));
          for (const sk in STAND_SKINS) {
            const S = STAND_SKINS[sk], has = owned.includes(sk);
            let foot;
            if (has) foot = h('div', { class: 'pr' }, cur === sk ? h('span', { class: 'muted' }, 'Equipped') : h('button', { class: 'btn gold', onclick: () => { s.eq.skins[st] = sk; Save.write(); Sfx.click(); redraw(); } }, 'Equip'));
            else if (S.price) foot = h('div', { class: 'pr' }, h('span', { class: 'money' }, fmtMoney(S.price)), h('span', { style: 'flex:1' }), h('button', { class: 'btn gold', disabled: s.money < S.price, onclick: () => { if (s.money < S.price) return; s.money -= S.price; (s.owned.skins[st] = owned).push(sk); s.eq.skins[st] = sk; Save.write(); Sfx.buy(); UI.toast(`${S.name} ${STANDS[st].name} unlocked!`, 'gold'); Hub.refreshHud(); redraw(); } }, 'Buy'));
            else { const T = TASKS.find(t => t.skin === sk); const p = s.tasks[T.id + ':' + st] || 0; foot = h('div', {}, h('div', { style: 'font-size:12px;color:var(--gold)' }, `TASK: ${T.name}`), h('div', { style: 'font-size:12px' }, T.desc.replace('{stand}', STANDS[st].name)), h('div', { class: 'pbar' }, h('i', { style: `width:${p / T.goal * 100}%` })), h('div', { class: 'muted', style: 'font-size:12px' }, T.money ? `${fmtMoney(p)} / ${fmtMoney(T.goal)}` : `${p} / ${T.goal}`)); }
            card(sk, `${S.name}`, S.desc, S.pal, foot);
          }
        } else if (tab === 'tasks') {
          b.append(h('div', { class: 'muted', style: 'margin-bottom:10px' }, `Tasks for ${STANDS[st].name}. Progress only counts during heists while it is equipped.`));
          const list = h('div', { class: 'list', style: 'max-width:720px' });
          for (const T of TASKS) {
            const p = s.tasks[T.id + ':' + st] || 0, done = (s.owned.skins[st] || []).includes(T.skin);
            list.append(h('div', { class: 'box', style: 'padding:12px 14px' },
              h('div', { style: 'display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap' }, h('div', { style: 'font-weight:900' }, `"${T.name}"`), h('div', { style: 'color:var(--gold);font-size:13px' }, done ? 'COMPLETE' : `Reward: ${STAND_SKINS[T.skin].name} ${STANDS[st].name}`)),
              h('div', { style: 'font-size:14px' }, T.desc.replace('{stand}', STANDS[st].name) + (T.skin === 'glass' ? ' The skin turns its main colors blue, dark blue and light blue, slightly see-through.' : '')),
              h('div', { class: 'pbar' }, h('i', { style: `width:${done ? 100 : p / T.goal * 100}%` })), h('div', { class: 'muted', style: 'font-size:12px' }, done ? 'Unlocked' : T.money ? `${fmtMoney(p)} / ${fmtMoney(T.goal)}` : `${p} / ${T.goal}`)));
          }
          b.append(list);
        } else {
          Menus.inventory(b, redraw);
        }
      }
    });
    m.state.id = 'usagi';
  },
  locker() {
    const s = Save.data; Menus.invSel = null;
    const m = UI.openMenu({
      who: s.username ? `${s.username}'s locker` : 'Your locker', sub: 'Your inventory', wide: true,
      render: (b, tab, redraw) => Menus.inventory(b, redraw)
    });
    m.state.id = 'locker';
  },
  inventory(b, redraw) {
    const s = Save.data;
    const split = h('div', { class: 'split invSplit' }), left = h('div', {}), side = h('div', { class: 'invSide' });
    split.append(left, side); b.append(split);
    /* click a thing: its details and options pin to the right (they stay in view however far down you are).
       Click the same thing again and they go away. The pick survives a redraw (equip, use...). */
    const shows = {};
    const mark = () => { for (const c of left.querySelectorAll('.card[data-k]')) c.classList.toggle('pick', c.dataset.k === Menus.invSel); side.hidden = !side.childElementCount; };
    const pick = (key, show) => {
      if (Menus.invSel === key && side.childElementCount) { Menus.invSel = null; side.innerHTML = ''; mark(); return; }
      Menus.invSel = key; side.innerHTML = ''; show(); mark();
    };
    split._shows = shows; split._mark = mark; split._pick = pick;
    split._restore = () => { if (Menus.invSel && shows[Menus.invSel]) { side.innerHTML = ''; shows[Menus.invSel](); } else Menus.invSel = null; mark(); };
    const showTip = (def, actions) => { side.innerHTML = ''; side.append(UI.itemTip(def, actions)); };
    const section = (title) => { left.append(h('div', { class: 'cap', style: 'margin:6px 0 8px' }, title)); const g = h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-bottom:12px' }); left.append(g); return g; };
    const tile = (g, iconId, name, sub, equipped, onPick, key = iconId) => { shows[key] = onPick; const c = h('div', { class: 'box card' + (equipped ? ' sel' : ''), 'data-k': key, onclick: () => { Sfx.click(); pick(key, onPick); } }, h('div', { class: 'icon', style: 'height:60px' }, iconCanvas(iconId, 96, 54)), h('div', { class: 't', style: 'font-size:14px' }, name), h('div', { class: 's' }, sub)); g.append(c); return c; };
    // mask
    const gm = section('Mask');
    if (!s.owned.mask) gm.append(h('div', { class: 'muted', style: 'font-size:13px' }, "Finish Meryl's training to get your mask."));
    else {
      const openEd = () => MaskEd.open(saved => { if (saved) redraw(); });
      const showMask = () => showTip(ITEMS.mask, h('div', {},
        h('div', { class: 'muted', style: 'font-size:13px' }, s.maskImg ? 'Your design. Your crew sees it when you mask up.' : 'Still blank. Draw on it or upload an image.'),
        h('div', { style: 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap' }, h('button', { class: 'btn gold', onclick: openEd }, s.maskImg ? 'Edit mask' : 'Design your mask'))));
      tile(gm, 'mask', 'Heist Mask', s.maskImg ? 'Custom design' : 'Blank', false, showMask);
    }
    // stand: you only get one. A Stand Arrow replaces it.
    const gs = section('Stand (1 slot)'), sid = s.owned.stands[0];
    if (!sid) gs.append(h('div', { class: 'muted', style: 'font-size:13px;grid-column:1/-1' }, 'Empty. Use an arrow to awaken one.'));
    else {
      const def = STANDS[sid], RR = RARITY[def.rarity] || { name: def.rarity || 'Stand', color: '#ffffff' };
      const tl = tile(gs, 'stand:' + sid, def.name, RR.name, true, () => {
        const pv = h('div', { class: 'preview3d', style: 'height:220px' });
        const act = h('div', {}, h('div', { class: 'kv', style: 'grid-template-columns:110px 1fr' }, h('div', {}, 'Rarity'), h('div', { style: `color:${RR.color};font-weight:700` }, RR.name), h('div', {}, 'Summon'), h('div', {}, 'R (mask on)'), h('div', {}, 'Special'), h('div', {}, def.ability), h('div', {}, 'Skin'), h('div', {}, s.eq.skins[sid] && STAND_SKINS[s.eq.skins[sid]] ? STAND_SKINS[s.eq.skins[sid]].name : 'Default')),
          h('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'Using another arrow replaces this Stand. You can roll the same one again.'),
          h('div', { style: 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap' }, h('button', { class: 'btn', onclick: () => { UI.menuOpen.state.tab = 'skins'; redraw(); } }, 'Skins')));
        showTip({ name: `「${def.name}」`, slot: 'Stand', type: `${RR.name} Stand`, stack: 1, desc: def.desc }, act);
        side.prepend(pv); Preview.mount(pv, makeStand(sid, s.eq.skins[sid] || null));
      });
      tl.style.setProperty('--rc', RR.color); tl.querySelector('.s').style.color = RR.color;
    }
    // Stands stored with Darby (the vault in the garage)
    const kept = (s.vault || []).filter(id => id && STANDS[id]);
    gs.append(h('div', { class: 'muted', style: 'font-size:12px;grid-column:1/-1' }, kept.length ? `Darby is keeping: ${kept.map(id => '「' + STANDS[id].name + '」').join(', ')}. Swap ${kept.length > 1 ? 'them' : 'it'} in his vault.` : 'Want to keep this Stand before rolling? Store it with Darby: click the vault door in the garage.'));
    // items
    const gi = section('Items');
    let anyItem = false;
    for (const id of Object.keys(ITEMS).filter(k => ITEMS[k].type === 'Consumable')) {
      const n = s.items[id] || 0; if (!n) continue; anyItem = true;
      tile(gi, id, ITEMS[id].name, `× ${n}`, false, () => {
        const act = ITEMS[id].pool ? h('div', {}, h('button', { class: 'btn gold', onclick: () => { Game.useArrow(id); redraw(); } }, `Use ${ITEMS[id].name}`),
          id === 'arrow4' ? h('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'Josuke in the vault crafts 3 into a Lucky Arrow, or 9 into a Bizarre Arrow.') : null) : null;
        showTip(ITEMS[id], act);
      });
    }
    if (!anyItem) gi.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'No items. Charming Man sells Mysterious Arrows.'));
    // accessories (only shown once accessories exist in the catalog)
    const hasAcc = Object.values(ITEMS).some(it => it.type === 'Accessory');
    const ga = hasAcc ? section('Accessories') : null;
    if (ga && !s.owned.acc.length) ga.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'None yet.'));
    if (ga) for (const id of s.owned.acc) {
      const it = ITEMS[id], slot = it.slot.toLowerCase(), eq = s.eq[slot] === id;
      tile(ga, id, it.name, eq ? 'Worn' : it.slot, eq, () => showTip(it, h('button', { class: 'btn ' + (eq ? '' : 'gold'), onclick: () => { s.eq[slot] = eq ? null : id; Save.write(); Sfx.click(); redraw(); } }, eq ? 'Take off' : 'Wear')));
    }
    // gear
    const gg = section('Gear');
    for (const id of s.owned.gear) {
      const it = ITEMS[id], isW = it.slot === 'Weapon', eq = isW ? s.eq.weapon === id : s.eq.armor === id;
      tile(gg, id, it.name, eq ? 'Equipped' : it.slot, eq, () => showTip(it, isW ? (eq ? h('span', { class: 'muted' }, 'Equipped in slot 1') : h('button', { class: 'btn gold', onclick: () => { s.eq.weapon = id; Save.write(); Sfx.click(); redraw(); } }, 'Equip in slot 1')) : h('button', { class: 'btn ' + (eq ? '' : 'gold'), onclick: () => { s.eq.armor = eq ? null : id; Save.write(); Sfx.click(); redraw(); } }, eq ? 'Take off' : 'Equip')));
    }
    split._restore();
  }
};

/* ======================================================== */
/* Hidden admin mode: click the hideout's ゴ sign 1st, 3rd, 2nd → password.
   While on: infinite coins and nothing is saved. Turning it off (same clicks)
   or leaving the game puts the account back exactly as it was before. */
const ADMIN_MONEY = 999999999;
const Admin = {
  on: false, snap: null, seq: [], asking: false,
  HASH: '362a72ed54835e52c6c818f12593f03e34899b3995430bfee38bd5f41c550258',
  glyph(i) {
    const now = performance.now();
    this.seq = this.seq.filter(s => now - s.t < 6000);
    this.seq.push({ i, t: now });
    if (this.seq.slice(-3).map(s => s.i).join(',') === '0,2,1') { this.seq = []; if (this.on) this.disable(); else this.ask(); }
  },
  async check(pw) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pw));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('') === this.HASH;
    } catch (e) { return false; }
  },
  async ask() {
    if (this.asking) return; this.asking = true;
    const pw = await UI.prompt({ title: 'password for admin:', placeholder: 'Password', password: true, cancel: true, max: 40, okText: 'Enter', validate: v => v ? null : 'Type the password.' });
    this.asking = false;
    if (pw == null) return;
    if (await this.check(pw)) this.enable(); else { Sfx.deny(); UI.toast('Wrong password.'); }
  },
  async enable() {
    clearTimeout(Save._timer); await Save.flush();
    this.snap = JSON.parse(JSON.stringify(Save.data));
    this.on = true; Save.locked = true;
    Save.data.money = ADMIN_MONEY;
    Sfx.standSummon(); UI.banner('ADMIN MODE', 'Infinite coins · you choose what to keep when you turn it off');
    Hub.refreshHud();
  },
  disable() {
    if (!this.on) return;
    Save.data = deepMerge(DEFAULT_SAVE(), this.snap);
    this.snap = null; this.on = false; Save.locked = false;
    if (UI.menuOpen) UI.closeMenu();
    Sfx.whoosh(); UI.banner('ADMIN MODE OFF', 'Your account is back to how it was');
    Hub.refreshHud();
  },
  serverNote() {
    if (Net.mode !== 'claude') return h('div', { class: 'box', style: 'padding:12px 14px' }, "Server tools (bans and announcements) only work in the claude.ai version of the game, where claude.ai checks who owns it. This copy connects players directly, so nobody here can ban or announce.");
    if (!Net.room) return h('div', { class: 'box', style: 'padding:12px 14px' }, 'Server tools need online play. Open the game from its claude.ai link while signed in.');
    if (!Net.canAdmin) return h('div', { class: 'box', style: 'padding:12px 14px' }, "Only the game's owner and its editors can ban players, send announcements or refresh the server. The password opens this panel, but claude.ai decides who can use these tools.");
    return null;
  },
  panel() {
    if (!this.on) return;
    const m = UI.openMenu({
      who: 'Admin panel', sub: 'Admin mode is on · nothing you do now is saved', wide: true,
      tabs: [{ id: 'grant', label: 'Grant items' }, { id: 'players', label: 'Players & bans' }, { id: 'server', label: 'Server' }],
      render: (b, tab, redraw) => {
        b.append(h('div', { class: 'adminRow', style: 'margin-bottom:12px' },
          h('span', { class: 'muted', style: 'font-size:13px;flex:1;min-width:220px' }, 'Coins are infinite. Turn admin mode off (click ゴ 1, 3, 2 again) or leave the game, and your account goes back to how it was before.'),
          h('button', { class: 'btn red', onclick: () => this.disable() }, 'Turn off admin mode')));
        if (tab === 'grant') this.grantTab(b, redraw);
        else if (tab === 'players') this.playersTab(b, redraw);
        else this.serverTab(b, redraw);
      }
    });
    m.state.id = 'admin';
  },
  grantTab(b, redraw) {
    const s = Save.data;
    const sec = t => { b.append(h('div', { class: 'cap', style: 'margin:14px 0 8px' }, t)); const g = h('div', { class: 'grid adminGrid', style: 'grid-template-columns:repeat(auto-fill,minmax(170px,1fr))' }); b.append(g); return g; };
    b.append(h('div', { class: 'adminRow' }, h('button', { class: 'btn gold', onclick: () => { this.grantAll(); redraw(); } }, 'Grant everything')));
    const gi = sec('Items & guns');
    for (const id in ITEMS) {
      const it = ITEMS[id], n = owns(id), cons = it.type === 'Consumable';
      const btns = cons
        ? [h('button', { class: 'btn', onclick: () => { grant(id, 1); Sfx.click(); redraw(); } }, '+1'), h('button', { class: 'btn gold', onclick: () => { grant(id, it.stack); Sfx.buy(); redraw(); } }, 'Max')]
        : [h('button', { class: 'btn' + (n ? '' : ' gold'), disabled: !!n, onclick: () => { grant(id, 1); Sfx.buy(); redraw(); } }, n ? 'Owned' : 'Grant')];
      gi.append(h('div', { class: 'box card' }, h('div', { class: 'icon', style: 'height:54px' }, iconCanvas(id, 90, 48)), h('div', { class: 't', style: 'font-size:14px' }, it.name), h('div', { class: 's' }, cons ? `You have ${n} / ${it.stack}` : it.slot), h('div', { class: 'pr' }, ...btns)));
    }
    const gs = sec('Stands');
    if (!Object.keys(STANDS).length) gs.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'No Stands exist yet.'));
    // one slot: "Make mine" swaps your Stand for this one
    for (const id in STANDS) {
      const has = s.owned.stands[0] === id, RR = RARITY[STANDS[id].rarity] || { name: '', color: '#fff' };
      gs.append(h('div', { class: 'box card' + (has ? ' sel' : '') }, h('div', { class: 'icon', style: 'height:54px' }, iconCanvas('stand:' + id, 90, 48)), h('div', { class: 't', style: 'font-size:14px' }, STANDS[id].name), h('div', { class: 's', style: `color:${RR.color}` }, RR.name),
        h('div', { class: 'pr' }, h('button', { class: 'btn' + (has ? '' : ' gold'), disabled: has, onclick: () => { s.owned.stands = [id]; s.eq.stand = id; Save.write(); Sfx.standSummon(); redraw(); } }, has ? 'Yours' : 'Make mine'))));
    }
    const gk = sec('Stand skins');
    if (!s.owned.stands.length) gk.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'Grant a Stand first.'));
    const allSkins = Object.keys(STAND_SKINS);
    for (const st of s.owned.stands) {
      const owned = s.owned.skins[st] || [];
      gk.append(h('div', { class: 'box card' }, h('div', { class: 't', style: 'font-size:14px' }, STANDS[st].name), h('div', { class: 's' }, `${owned.length} / ${allSkins.length} skins`),
        h('div', { class: 'pr' }, h('button', { class: 'btn gold', disabled: owned.length >= allSkins.length, onclick: () => { s.owned.skins[st] = allSkins.slice(); Sfx.buy(); redraw(); } }, owned.length >= allSkins.length ? 'All owned' : 'Grant all skins'))));
    }
  },
  grantAll() {
    const s = Save.data;
    for (const id in ITEMS) grant(id, ITEMS[id].stack);
    // you only get one Stand, so this hands out every skin for every Stand instead
    for (const st in STANDS) s.owned.skins[st] = Object.keys(STAND_SKINS);
    Sfx.buy(); UI.toast('Granted every item and every Stand skin. Stands stay one slot: use an arrow or "Make mine".', 'gold');
  },
  playersTab(b, redraw) {
    const note = this.serverNote(); if (note) b.append(note);
    if (!Net.room) return;
    const can = Net.canAdmin && !!Net.db;
    b.append(h('div', { class: 'cap', style: 'margin:12px 0 8px' }, 'Players online'));
    const list = Net.onlinePlayers();
    if (!list.length) b.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'Nobody else is online right now.'));
    for (const p of list) {
      const self = p.by && p.by === Net.uid;
      const btn = h('button', { class: 'btn red', disabled: !can || !p.by || self }, self ? 'You' : !p.by ? 'No account id' : 'Ban');
      btn.onclick = async () => { btn.disabled = true; try { await Net.ban(p); UI.toast(`${p.n} was banned.`, 'gold'); } catch (e) { UI.toast(e && e.code === 'noid' ? "That player has no account id here, so they can't be banned." : 'Ban failed. Only the owner or editors can ban.'); } redraw(); };
      b.append(h('div', { class: 'box lrow', style: 'margin-bottom:8px' }, h('span', { class: 'grow' }, p.n + (p.otherTab ? ' (your other tab)' : '') + (p.guest ? ' · guest' : '')), h('span', { class: 'muted', style: 'font-size:12px' }, p.loc), btn));
    }
    b.append(h('div', { class: 'rule' }), h('div', { class: 'cap', style: 'margin:8px 0' }, `Banned players (${Net.bans.length})`));
    if (!Net.bans.length) b.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'Nobody is banned.'));
    for (const bn of Net.bans) {
      const btn = h('button', { class: 'btn gold', disabled: !can }, 'Unban');
      btn.onclick = async () => { btn.disabled = true; try { await Net.unban(bn.id); UI.toast(`${bn.n} was unbanned.`, 'gold'); } catch (e) { UI.toast('Unban failed. Only the owner or editors can unban.'); } redraw(); };
      b.append(h('div', { class: 'box lrow', style: 'margin-bottom:8px' }, h('span', { class: 'grow' }, bn.n), h('span', { class: 'muted', style: 'font-size:12px' }, bn.at ? new Date(bn.at).toLocaleDateString() : ''), btn));
    }
  },
  serverTab(b, redraw) {
    const note = this.serverNote(); if (note) b.append(note);
    if (!Net.room) return;
    const can = Net.canAdmin;
    b.append(h('div', { class: 'cap', style: 'margin:12px 0 8px' }, 'Server-wide announcement'));
    const inp = h('input', { class: 'adminIn', id: 'adminAnn', maxlength: 160, placeholder: 'Message everyone in the game sees…', disabled: !can });
    const send = h('button', { class: 'btn gold', disabled: !can }, 'Send');
    const go = async () => { const text = inp.value.trim(); if (!text) return; send.disabled = true; try { await Net.adminEmit({ k: 'announce', text }); inp.value = ''; UI.toast('Announcement sent.'); } catch (e) { UI.toast('Could not send. Only the owner or editors can announce.'); } send.disabled = false; };
    send.onclick = go; inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); e.stopPropagation(); });
    b.append(h('div', { class: 'adminRow' }, inp, send));
    b.append(h('div', { class: 'rule' }), h('div', { class: 'cap', style: 'margin:8px 0' }, 'Refresh the server'));
    b.append(h('div', { class: 'muted', style: 'font-size:13px;margin-bottom:8px' }, 'Reloads the game for every player who has it open. Heists in progress end. Admin mode ends too.'));
    const holder = h('div', { class: 'adminRow' });
    const ask = h('button', { class: 'btn red', disabled: !can }, 'Refresh for everyone');
    ask.onclick = () => {
      holder.innerHTML = '';
      const yes = h('button', { class: 'btn red' }, 'Yes, refresh now'), no = h('button', { class: 'btn' }, 'Cancel');
      yes.onclick = async () => { yes.disabled = true; try { await Net.adminEmit({ k: 'refresh' }); } catch (e) { UI.toast('Could not refresh. Only the owner or editors can do that.'); redraw(); } };
      no.onclick = () => redraw();
      holder.append(h('span', { style: 'flex:1' }, 'Everyone will reload. Sure?'), no, yes);
    };
    holder.append(ask); b.append(holder);
  }
};

/* ---------------- start ----------------
   Game.boot() runs at the end of title.js, the last script, so every file is loaded first */
