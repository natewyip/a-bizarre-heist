'use strict';
/* =========================================================
   admin2.js — more admin tools
     · Boosts tab: invincibility, speed, damage, infinite ammo,
       no cooldowns, cameras and guards ignore you, refill health
     · Stands: roll an arrow that lands on the Stand you pick
     · Players: give an item to someone who is online
   Boosts only work while admin mode is on (and turn off with it).
   ========================================================= */
const AdminFx = {
  god: false, speed: 1, dmg: 1, ammo: false, nocd: false, nodetect: false,
  get on() { return Admin.on; },
  any() { return this.god || this.speed !== 1 || this.dmg !== 1 || this.ammo || this.nocd || this.nodetect; },
  off() { this.god = false; this.speed = 1; this.dmg = 1; this.ammo = false; this.nocd = false; this.nodetect = false; Player.god = false; },
  frame() {
    if (!Admin.on) { if (this.any()) this.off(); return; }
    Player.god = this.god;
    if (this.ammo && Player.gun && Player.gun.def) { Player.gun.mag = Player.gun.def.mag; Player.gun.reserve = Player.gun.def.reserve; if (Player.reloadT > 0 && Player.gun.mag > 0) Player.reloadT = 0; }
    if (this.nocd) for (const k in StandCtl.cd) if (StandCtl.cd[k] > 0) StandCtl.cd[k] = 0;
  }
};
{
  // speed: scale the walk speed only while Player.update runs
  const _pu = Player.update;
  Player.update = function (dt) {
    if (!Admin.on || AdminFx.speed === 1) return _pu.call(this, dt);
    const s0 = this.speedMul, k = AdminFx.speed; this.speedMul = s0 * k;
    try { return _pu.call(this, dt); } finally { if (this.speedMul === s0 * k) this.speedMul = s0; }
  };
  // damage: only hits you deal
  const _de = Combat.damageEnemy;
  Combat.damageEnemy = function (e, d, o = {}) { if (Admin.on && AdminFx.dmg !== 1 && o.byMe !== false) d *= AdminFx.dmg; return _de.call(this, e, d, o); };
  const _gf = Game.frame;
  Game.frame = function (dt) { AdminFx.frame(); return _gf.call(this, dt); };
  const _dis = Admin.disable;
  Admin.disable = function () { AdminFx.off(); return _dis.call(this); };
}

/* ---------------- the panel ---------------- */
{
  const _panel = Admin.panel;
  Admin.panel = function () {
    if (!this.on) return;
    const m = UI.openMenu({
      who: 'Admin panel', sub: 'Admin mode is on · this session is tracked', wide: true,
      tabs: [{ id: 'grant', label: 'Grant items' }, { id: 'session', label: 'This session' }, { id: 'boosts', label: 'Boosts' }, { id: 'gift', label: 'Give items' }, { id: 'players', label: 'Players & bans' }, { id: 'server', label: 'Server' }],
      render: (b, tab, redraw) => {
        b.append(h('div', { class: 'adminRow', style: 'margin-bottom:12px' },
          h('span', { class: 'muted', style: 'font-size:13px;flex:1;min-width:220px' }, 'Coins are infinite. When you turn admin mode off (click ゴ 1, 3, 2 again) you choose: keep what you did this session, or put your account back. Closing the game throws it away.'),
          h('button', { class: 'btn red', onclick: () => this.disable() }, 'Turn off admin mode')));
        if (tab === 'session' && this.sessionTab) this.sessionTab(b, redraw);
        else if (tab === 'grant') this.grantTab(b, redraw);
        else if (tab === 'boosts') this.boostTab(b, redraw);
        else if (tab === 'gift') this.giftTab(b, redraw);
        else if (tab === 'players') this.playersTab(b, redraw);
        else this.serverTab(b, redraw);
      }
    });
    m.state.id = 'admin';
  };
  void _panel;

  /* Boosts */
  Admin.boostTab = function (b, redraw) {
    const F = AdminFx;
    const row = (title, desc, ...ctl) => b.append(h('div', { class: 'box lrow', style: 'margin-bottom:8px;gap:12px' }, h('div', { class: 'grow' }, h('div', { style: 'font-weight:800' }, title), h('div', { class: 'muted', style: 'font-size:12px' }, desc)), ...ctl));
    const tog = (key, onTxt = 'On', offTxt = 'Off') => h('button', { class: 'btn' + (F[key] ? ' gold' : ''), onclick: () => { F[key] = !F[key]; Sfx.click(); redraw(); } }, F[key] ? onTxt : offTxt);
    const pickRow = (key, vals, fmt) => h('div', { class: 'adminRow', style: 'gap:6px;flex-wrap:nowrap' }, ...vals.map(v => h('button', { class: 'btn' + (F[key] === v ? ' gold' : ''), onclick: () => { F[key] = v; Sfx.click(); redraw(); } }, fmt(v))));
    b.append(h('div', { class: 'cap', style: 'margin:4px 0 8px' }, 'In-game boosts (heists, the hub, training)'));
    row('Invincible', 'Nothing hurts you. You can still be seen.', tog('god'));
    row('Run speed', 'How fast you move on foot.', pickRow('speed', [1, 1.5, 2, 3], v => v === 1 ? 'Normal' : `×${v}`));
    row('Damage', 'Everything you hit takes more damage: guns, fists and your Stand.', pickRow('dmg', [1, 2, 5, 20], v => v === 1 ? 'Normal' : `×${v}`));
    row('Infinite ammo', 'Your magazine never runs dry.', tog('ammo'));
    row('No Stand cooldowns', 'Every Stand move is ready again right away.', tog('nocd'));
    row('Undetectable', 'Cameras, guards and bystanders ignore you while you are unmasked. Teammates still see you.', tog('nodetect'));
    const heal = h('button', { class: 'btn gold', onclick: () => { Player.hp = Player.maxHp; Player.armor = Player.maxArmor; if (Heist.active && Heist.life === 'downed' && Heist.revive) { try { Heist.revive(Heist.me()); } catch (e) { } } Sfx.buy(); UI.toast('Health and armor refilled.', 'gold'); } }, 'Refill now');
    row('Refill health', 'Tops up your health and armor (and gets you up if you are down).', heal);
    b.append(h('div', { class: 'adminRow', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: () => { F.off(); Sfx.click(); redraw(); } }, 'Turn every boost off')));
    b.append(h('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'Boosts only affect you, and they switch off when admin mode does.'));
  };

  /* Give items to someone online */
  Admin.giftTab = function (b, redraw) {
    const note = this.serverNote(); if (note) { b.append(note); if (!Net.room || !Net.canAdmin) return; }
    const list = Net.onlinePlayers().filter(p => !p.otherTab);
    b.append(h('div', { class: 'cap', style: 'margin:4px 0 8px' }, 'Give an item to a player who is online'));
    if (!list.length) { b.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'Nobody else is online right now.')); return; }
    const who = h('select', { class: 'adminIn', style: 'max-width:220px' }, ...list.map(p => h('option', { value: p.peer }, p.n + (p.guest ? ' (guest)' : ''))));
    const ids = Object.keys(ITEMS);
    const what = h('select', { class: 'adminIn', style: 'max-width:260px' }, ...ids.map(id => h('option', { value: id }, `${ITEMS[id].name} · ${ITEMS[id].type}`)));
    const amt = h('input', { class: 'adminIn', type: 'number', min: 1, max: 99, value: 1, style: 'width:80px' });
    const syncAmt = () => { const it = ITEMS[what.value]; const cons = it && it.type === 'Consumable'; amt.disabled = !cons; amt.max = cons ? it.stack : 1; if (!cons) amt.value = 1; };
    what.onchange = syncAmt; syncAmt();
    for (const el of [who, what, amt]) el.addEventListener('keydown', e => e.stopPropagation());
    const send = h('button', { class: 'btn gold' }, 'Give');
    send.onclick = async () => {
      const p = list.find(x => x.peer === who.value), id = what.value, it = ITEMS[id]; if (!p || !it) return;
      const n = it.type === 'Consumable' ? clamp(Math.round(+amt.value || 1), 1, it.stack) : 1;
      send.disabled = true;
      try { await Net.adminEmit({ k: 'gift', to: p.peer, item: id, n, from: Save.data.username || 'An admin' }); UI.toast(`Sent ${n > 1 ? n + '× ' : ''}${it.name} to ${p.n}.`, 'gold'); Sfx.buy(); }
      catch (e) { UI.toast('Could not send it. Only the owner or editors can give items.'); }
      send.disabled = false;
    };
    b.append(h('div', { class: 'adminRow', style: 'gap:8px;flex-wrap:wrap' }, who, what, amt, send));
    b.append(h('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'It goes straight into their inventory and saves on their side. Consumables stack up to their limit; guns, masks and accessories are given once.'));
  };

  /* Stands: roll an arrow that lands on the one you pick */
  const _gt = Admin.grantTab;
  Admin.grantTab = function (b, redraw) {
    _gt.call(this, b, redraw);
    const sel = h('select', { class: 'adminIn', style: 'max-width:240px' }, ...Object.keys(STANDS).map(id => h('option', { value: id }, `${STANDS[id].name} (${(RARITY[STANDS[id].rarity] || { name: '' }).name})`)));
    sel.addEventListener('keydown', e => e.stopPropagation());
    const go = h('button', { class: 'btn gold' }, 'Use an arrow');
    go.onclick = () => Admin.forceRoll(sel.value);
    b.append(h('div', { class: 'cap', style: 'margin:14px 0 8px' }, 'Roll an arrow for a Stand of your choice'),
      h('div', { class: 'adminRow', style: 'gap:8px' }, sel, go),
      h('div', { class: 'muted', style: 'font-size:12px;margin-top:6px' }, 'Plays the full arrow scene and lands on the Stand you pick. Works from the hub.'));
  };
  Admin.forceRoll = function (id) {
    if (!STANDS[id]) return;
    if (Game.state !== 'hub' || Heist.active || (typeof Vault !== 'undefined' && Vault.active)) { UI.toast('Go back to the hub first, then roll.'); Sfx.deny(); return; }
    const s = Save.data, it = ITEMS.arrow4;
    if ((s.items.arrow4 || 0) <= 0) grant('arrow4', 1);
    if (UI.menuOpen) UI.closeMenu();
    const pool = it.pool;
    it.pool = [id];
    // useArrow reads the pool before it waits on anything, so it can go straight back
    try { Game.useArrow('arrow4'); } finally { it.pool = pool; }
  };
}

/* ---------------- receiving a gift ---------------- */
{
  const _oa = Game.onAdminEvent;
  Game.onAdminEvent = function (d, m) {
    if (d && d.k === 'gift') {
      if (!Net.myPeer || d.to !== Net.myPeer || (m && m.sameTab)) return;
      const id = typeof d.item === 'string' ? d.item : '', it = Object.prototype.hasOwnProperty.call(ITEMS, id) ? ITEMS[id] : null; if (!it || !it.type) return;
      const n = it.type === 'Consumable' ? clamp(Math.round(+d.n || 1), 1, it.stack) : 1;
      grant(id, n); Save.write();
      if (typeof HUD !== 'undefined' && HUD.hotbar) try { HUD.hotbar(); } catch (e) { }
      const from = String(d.from || 'An admin').replace(/[\u0000-\u001f]/g, ' ').slice(0, 24);
      UI.toast(`${from} gave you ${n > 1 ? n + '× ' : ''}${it.name}!`, 'gold', 3500); Sfx.buy();
      return;
    }
    return _oa.call(this, d, m);
  };
}
