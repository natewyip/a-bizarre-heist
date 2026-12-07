'use strict';
/* =========================================================
   adminlog.js — admin mode keeps a log of the session
     · money in and out: heists, shops, the city, quests, bills
     · what happened: heists, Go Fish with Darby, arrows and
       Stands, Josuke's crafting, quests, admin-panel grants
     · turning admin mode off shows the log and asks: keep it or
       throw it away. Keeping saves everything as it is now, and
       your real balance moves by the net amount (never below $0).
   ========================================================= */
const ADL_GOOD = '#8fe39a', ADL_BAD = '#ff8a7a';
const ADL_KIND = { heist: '#ffd36b', darby: '#6fd39a', vault: '#6fd39a', stand: '#c9a6ff', craft: '#ff9ad5', buy: '#8fc8ff', item: '#8fc8ff', money: '#9aa4b2', quest: '#ffd36b', admin: '#ff8a7a' };
const ADL = {
  item: id => ITEMS[id] ? ITEMS[id].name : id,
  stand: id => STANDS[id] ? STANDS[id].name : id,
  rar: id => { const r = STANDS[id] && RARITY[STANDS[id].rarity]; return r ? r.name : ''; },
  standFull(id) { const r = this.rar(id); return `「${this.stand(id)}」${r ? ' (' + r + ')' : ''}`; },
  skin: sk => typeof STAND_SKINS !== 'undefined' && STAND_SKINS[sk] ? STAND_SKINS[sk].name : sk,
  quest: id => { const D = typeof Quests !== 'undefined' && Quests.def ? Quests.def(id) : null; return D && D.title ? D.title : id; },
  isArrow: id => !!(ITEMS[id] && Array.isArray(ITEMS[id].pool)),
  list(a) { return a.length <= 3 ? (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '') : `${a.slice(0, 2).join(', ')} and ${a.length - 2} more`; },
  money: n => (n < 0 ? '−' : '+') + fmtMoney(Math.abs(Math.round(n))),
  clock(t) { t = Math.max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; },
  span(ms) { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`; }
};

const AdminLog = {
  live: false, t0: 0, entries: [], gained: 0, lost: 0, last: null, ctx: null, why: null, scanT: 0,
  start() { this.live = true; this.t0 = performance.now(); this.entries = []; this.gained = 0; this.lost = 0; this.ctx = null; this.why = null; this.scanT = 0; this.last = this.view(Save.data); },
  stop() { this.live = false; this.ctx = null; this.why = null; },
  net() { return this.gained - this.lost; },
  empty() { return !this.entries.length && !this.gained && !this.lost; },

  /* the parts of a save the log cares about */
  view(s) {
    s = s || {}; const o = s.owned || {}, st = s.stats || {};
    return {
      items: Object.assign({}, s.items || {}), gear: (o.gear || []).slice(), acc: (o.acc || []).slice(), mask: !!o.mask,
      stand: (o.stands || [])[0] || null, skins: JSON.parse(JSON.stringify(o.skins || {})),
      chips: +s.chips || 0, vault: Array.isArray(s.vault) ? s.vault.slice() : [],
      quests: s.quests && Array.isArray(s.quests.done) ? s.quests.done.slice() : [],
      heists: st.heists || 0, wins: st.wins || 0
    };
  },
  /* what changed between two views, as readable lines */
  diff(a, b, all) {
    const L = [], add = (k, t, n, tag) => L.push({ k, t, n: n || t, tag: tag || '' });
    const vaultLines = [];
    for (let i = 0, n = Math.max(a.vault.length, b.vault.length); i < n; i++) {
      const x = a.vault[i] || null, y = b.vault[i] || null; if (x === y) continue;
      vaultLines.push(x && y ? `Vault token ${i + 1}: swapped 「${ADL.stand(x)}」 for 「${ADL.stand(y)}」` : y ? `Vault token ${i + 1}: stored 「${ADL.stand(y)}」` : `Vault token ${i + 1}: took out 「${ADL.stand(x)}」`);
    }
    if (a.stand !== b.stand) {
      if (vaultLines.length) { if (b.stand) add('info', `Equipped 「${ADL.stand(b.stand)}」`, null, 'equip'); }
      else if (b.stand) add('gain', `New Stand: ${ADL.standFull(b.stand)}` + (a.stand ? `, replacing 「${ADL.stand(a.stand)}」` : ''), ADL.standFull(b.stand), 'stand');
      else add('loss', `Lost 「${ADL.stand(a.stand)}」`, null, 'unequip');
    }
    for (const t of vaultLines) add('info', t, null, 'vault');
    for (const id of new Set([...Object.keys(a.items), ...Object.keys(b.items)])) {
      const d = (b.items[id] || 0) - (a.items[id] || 0);
      if (d > 0) add('gain', `+${d} ${ADL.item(id)}`, `${d > 1 ? d + ' ' : ''}${ADL.item(id)}`, 'item');
      else if (d < 0) add('loss', `−${-d} ${ADL.item(id)}`, ADL.item(id), 'used:' + id);
    }
    for (const k of ['gear', 'acc']) {
      for (const id of b[k]) if (!a[k].includes(id)) add('gain', `New: ${ADL.item(id)}`, ADL.item(id), 'item');
      for (const id of a[k]) if (!b[k].includes(id)) add('loss', `Gone: ${ADL.item(id)}`, ADL.item(id), 'gone');
    }
    if (b.mask && !a.mask) add('gain', 'New: Mask', 'a mask', 'item');
    for (const st in b.skins) for (const sk of b.skins[st] || []) if (!(a.skins[st] || []).includes(sk)) add('gain', `New skin: ${ADL.skin(sk)} for 「${ADL.stand(st)}」`, `the ${ADL.skin(sk)} skin`, 'item');
    if (b.chips > a.chips) add('gain', `+${b.chips - a.chips} Darby chip${b.chips - a.chips > 1 ? 's' : ''}: vault token ${b.chips} unlocked`, 'a Darby chip', 'chip');
    else if (b.chips < a.chips) add('loss', `Darby chips: ${a.chips} down to ${b.chips}`, null, 'chip');
    if (all) {
      for (const q of b.quests) if (!a.quests.includes(q)) add('gain', `Quest complete: ${ADL.quest(q)}`, null, 'quest');
      const hd = b.heists - a.heists, wd = b.wins - a.wins;
      if (hd > 0) add('info', `Heists: ${hd} played, ${wd} won`, null, 'heist');
    }
    return L;
  },
  /* a title for changes nothing announced */
  title(dm, L, v) {
    if (UI.menuOpen && UI.menuOpen.state && UI.menuOpen.state.id === 'admin') return { t: 'Admin panel', k: 'admin' };
    const st = L.find(l => l.tag === 'stand'), used = L.find(l => l.tag.startsWith('used:') && ADL.isArrow(l.tag.slice(5)));
    if (st) return { t: used ? `Used a ${used.n} and got ${st.n}` : `Got ${st.n}`, k: 'stand' };
    if (used && !L.some(l => l.k === 'gain')) return { t: `Used a ${used.n}` + (v.stand ? `: rolled 「${ADL.stand(v.stand)}」 again` : ''), k: 'stand' };
    if (L.some(l => l.tag === 'vault')) return { t: "Darby's vault", k: 'vault' };
    const gains = L.filter(l => l.k === 'gain' && (l.tag === 'item' || l.tag === 'chip')).map(l => l.n);
    if (dm < 0 && gains.length) return { t: `Bought ${ADL.list(gains)}`, k: 'buy' };
    if (dm < 0) return { t: 'Spent money', k: 'money' };
    if (dm > 0 && !L.length) return { t: 'Earned money', k: 'money' };
    if (gains.length) return { t: `Got ${ADL.list(gains)}`, k: 'item' };
    return { t: 'Inventory changed', k: 'item' };
  },
  add(title, kind, v, auto) {
    const e = { t: (performance.now() - this.t0) / 1000, at: performance.now(), title, kind, money: 0, v0: v, v1: v, n: 1, auto: !!auto };
    this.entries.push(e); return e;
  },
  ctxEntry() { return this.ctx && performance.now() < this.ctx.until ? this.ctx.e : null; },
  /* look for changes: money moved (it snaps back to infinite every frame) or the save changed */
  scan() {
    if (!this.live) return;
    if (!Admin.on) { this.stop(); return; }
    const s = Save.data; let dm = 0;
    if (s.money !== ADMIN_MONEY) { dm = Math.round((+s.money || 0) - ADMIN_MONEY); s.money = ADMIN_MONEY; }
    const v = this.view(s), prev = this.last;
    if (!dm && JSON.stringify(prev) === JSON.stringify(v)) return;
    this.last = v;
    if (dm > 0) this.gained += dm; else if (dm < 0) this.lost -= dm;
    let e = this.ctxEntry();
    if (!e) {
      const L = this.diff(prev, v);
      if (!dm && !L.length) { const P = this.entries[this.entries.length - 1]; if (P && P.v1 === prev) P.v1 = v; return; }
      const T = this.title(dm, L, v), P = this.entries[this.entries.length - 1];
      if (P && P.auto && P.title === T.t && P.v1 === prev && performance.now() - P.at < 30000) { e = P; e.n++; }
      else e = this.add(T.t, T.k, prev, true);
    }
    e.money += dm; e.v1 = v; e.at = performance.now();
  },
  /* money that never touches the save while admin mode is on (the city skips it) */
  cash(n, why) {
    if (!this.live || !n) return;
    this.scan(); if (!this.live) return;
    why = this.why || why;
    if (n > 0) this.gained += n; else this.lost -= n;
    let e = this.ctxEntry();
    if (!e) {
      const P = this.entries[this.entries.length - 1];
      if (P && P.auto && P.title === why && P.v1 === this.last && performance.now() - P.at < 30000) { e = P; e.n++; }
      else e = this.add(why, n > 0 ? 'money' : 'buy', this.last, true);
    }
    e.money += n; e.at = performance.now();
  },
  /* a named moment: changes right after it are filed under it */
  note(title, kind) {
    if (!this.live) return null;
    this.scan(); if (!this.live) return null;
    const e = this.add(title, kind, this.last, false);
    this.ctx = { e, until: performance.now() + 1500 };
    return e;
  },
  end(e, keepEmpty) {
    if (!e || !this.live) return;
    this.scan();
    // every hooked action changes the save before it returns, so its window closes here
    if (this.ctx && this.ctx.e === e) this.ctx = null;
    if (!keepEmpty && !e.money && !this.diff(e.v0, e.v1).length) { const i = this.entries.indexOf(e); if (i >= 0) this.entries.splice(i, 1); }
  },

  /* ---- the summary (admin panel tab, and the turn-off screen) ---- */
  render(b, final) {
    this.scan();
    const before = Admin.snap ? Math.round(+Admin.snap.money || 0) : 0, net = this.net(), after = Math.max(0, before + net);
    const cap = t => h('div', { class: 'cap', style: 'margin:14px 0 8px' }, t);
    const stat = (label, val, col) => h('div', { class: 'box', style: 'flex:1;min-width:150px;padding:10px 14px' }, h('div', { class: 'muted', style: 'font-size:12px' }, label), h('div', { style: `font-size:22px;font-weight:900;color:${col}` }, val));
    b.append(h('div', { class: 'cap', style: 'margin:2px 0 8px' }, `Money · ${ADL.span(performance.now() - this.t0)} in admin mode`),
      h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        stat('Gained', '+' + fmtMoney(this.gained), ADL_GOOD),
        stat('Spent or lost', '−' + fmtMoney(this.lost), ADL_BAD),
        stat('Net', ADL.money(net), net > 0 ? ADL_GOOD : net < 0 ? ADL_BAD : '#fff')),
      h('div', { class: 'muted', style: 'font-size:13px;margin-top:6px' }, `Your real balance is ${fmtMoney(before)}. Keep this session and it becomes ${fmtMoney(after)}.` + (before + net < 0 ? ' You spent more than you had, so it stops at $0.' : '')));

    const pill = l => h('span', { class: 'box', style: `padding:4px 10px;font-size:13px;font-weight:700;color:${l.k === 'gain' ? ADL_GOOD : l.k === 'loss' ? ADL_BAD : '#e8e2f4'}` }, l.t);
    const tot = this.diff(this.view(Admin.snap), this.view(Save.data), true);
    b.append(cap('What changed overall'));
    b.append(tot.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, ...tot.map(pill)) : h('div', { class: 'muted', style: 'font-size:13px' }, 'No items, Stands, chips or quests changed.'));

    b.append(cap(`What happened (${this.entries.length})`));
    if (!this.entries.length) b.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'Nothing yet. Play a heist, roll an arrow, beat Darby, buy something: it all shows up here.'));
    else {
      const list = h('div', { style: 'max-height:36vh;overflow:auto;display:flex;flex-direction:column;gap:6px;padding-right:4px' });
      for (const e of this.entries) {
        const L = this.diff(e.v0, e.v1);
        list.append(h('div', { class: 'box', style: `display:flex;gap:12px;align-items:flex-start;padding:8px 12px;border-left:3px solid ${ADL_KIND[e.kind] || '#9aa4b2'}` },
          h('div', { class: 'muted', style: 'font-size:12px;min-width:40px;padding-top:2px;font-variant-numeric:tabular-nums' }, ADL.clock(e.t)),
          h('div', { style: 'flex:1;min-width:0' },
            h('div', { style: 'font-weight:800' }, e.title + (e.n > 1 ? ` (${e.n} times)` : '')),
            L.length ? h('div', { style: 'font-size:12px;margin-top:3px;display:flex;flex-wrap:wrap;gap:3px 12px' }, ...L.map(l => h('span', { style: `color:${l.k === 'gain' ? ADL_GOOD : l.k === 'loss' ? ADL_BAD : '#cfc8dc'}` }, l.t))) : null),
          e.money ? h('div', { style: `font-weight:900;white-space:nowrap;color:${e.money > 0 ? ADL_GOOD : ADL_BAD}` }, ADL.money(e.money)) : null));
      }
      b.append(list);
      requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
    }

    b.append(h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin-top:16px' },
      h('button', { class: 'btn gold', onclick: () => Admin.finish(true) }, 'Keep changes and turn off'),
      h('button', { class: 'btn red', onclick: () => Admin.finish(false) }, 'Throw away and turn off'),
      final ? h('button', { class: 'btn', onclick: () => { Sfx.click(); UI.closeMenu(); } }, 'Stay in admin mode') : null),
      h('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'Keep: your items, Stand, skins, chips, vault and quests stay exactly as they are now, and your real balance moves by the net amount. Throw away: your account goes back to how it was when you turned admin mode on.'));
  },
  ask() {
    const m = UI.openMenu({ who: 'Admin mode: your session', sub: 'Keep what you did, or put your account back', wide: true, render: b => this.render(b, true) });
    m.state.id = 'adminEnd';
  }
};

/* ---------------- hooks ---------------- */
{
  // turning admin mode on starts a fresh log
  const _en = Admin.enable;
  Admin.enable = async function () { const r = await _en.apply(this, arguments); if (this.on) AdminLog.start(); return r; };
  // turning it off asks first (nothing happened: it just turns off, as before)
  const _off = Admin.disable;
  Admin.disable = function () {
    if (!this.on) return;
    if (!AdminLog.live) return _off.call(this);
    AdminLog.scan();
    if (AdminLog.empty()) { AdminLog.stop(); return _off.call(this); }
    Sfx.click(); AdminLog.ask();
  };
  Admin.finish = function (keep) {
    if (!this.on) return;
    AdminLog.scan();
    const before = this.snap ? Math.round(+this.snap.money || 0) : 0, net = AdminLog.net();
    AdminLog.stop();
    if (!keep) return _off.call(this);
    AdminFx.off();
    Save.data.money = Math.max(0, before + net);
    this.snap = null; this.on = false; Save.locked = false;
    clearTimeout(Save._timer); Save.flush();
    if (UI.menuOpen) UI.closeMenu();
    Sfx.cash(); UI.banner('ADMIN MODE OFF', `Session saved · balance ${fmtMoney(Save.data.money)}`);
    Hub.refreshHud();
  };
  Admin.sessionTab = function (b) { AdminLog.render(b, false); };

  // money moves and save writes get logged the moment they happen
  const _w = Save.write;
  Save.write = function () { if (AdminLog.live) AdminLog.scan(); return _w.apply(this, arguments); };
  const _gf = Game.frame;
  Game.frame = function (dt) {
    if (AdminLog.live) {
      if (!Admin.on) AdminLog.stop();
      else if (Save.data.money !== ADMIN_MONEY) AdminLog.scan();
      else if ((AdminLog.scanT -= dt) <= 0) { AdminLog.scanT = 0.25; AdminLog.scan(); }
    }
    return _gf.call(this, dt);
  };

  // named moments
  const _buy = Game.buy;
  Game.buy = function (id, price, n = 1) {
    const e = AdminLog.note(`Bought ${ADL.item(id)}${n > 1 ? ' × ' + n : ''}`, 'buy');
    try { return _buy.apply(this, arguments); } finally { AdminLog.end(e); }
  };
  const _hf = Heist.finish;
  Heist.finish = function (d) {
    const e = !this.ended && d ? AdminLog.note(`${d.ok ? 'Heist complete' : 'Heist failed'}: ${this.def ? this.def.name : 'heist'}${this.diff ? ' (' + this.diff.name + ')' : ''}`, 'heist') : null;
    try { return _hf.apply(this, arguments); } finally { AdminLog.end(e, true); }
  };
  const _fe = Vault.fishEnd;
  Vault.fishEnd = function (F) {
    let e = null;
    if (F && F.books && F.phase !== 'over') { const y = F.books.you.length, d = F.books.darby.length; e = AdminLog.note(y > d ? `Beat Darby at Go Fish, ${y} books to ${d}` : `Lost to Darby at Go Fish, ${y} books to ${d}`, 'darby'); }
    const r = _fe.apply(this, arguments); AdminLog.end(e, true); return r;
  };
  if (typeof JO !== 'undefined' && JO.pay) {
    const _jp = JO.pay;
    JO.pay = function (id) {
      const it = ITEMS[id], need = it && it.recipe ? it.recipe.arrow4 : 0;
      const e = AdminLog.note(`Josuke crafted a ${ADL.item(id)} from ${need} Mysterious Arrows`, 'craft');
      try { return _jp.apply(this, arguments); } finally { AdminLog.end(e); }
    };
  }
  const _qc = Quests.complete;
  Quests.complete = function (id) {
    const e = this.isDone(id) ? null : AdminLog.note(`Quest complete: ${ADL.quest(id)}`, 'quest');
    try { return _qc.apply(this, arguments); } finally { AdminLog.end(e, true); }
  };
  const _fr = Admin.forceRoll;
  Admin.forceRoll = function (id) {
    const e = AdminLog.note(`Admin roll for ${ADL.standFull(id)}`, 'admin');
    try { return _fr.apply(this, arguments); } finally { AdminLog.end(e); }
  };

  // the city: with admin mode on it never touches your money, so the log keeps the count
  const OW = OpenWorld, _pay = OW.pay, _spend = OW.spend, _buyAt = OW.buyAt, _disg = OW.disguise, _down = OW.down;
  OW.pay = function (n) { if (Admin.on) AdminLog.cash(Math.round(+n || 0), 'Cash earned in the city'); return _pay.apply(this, arguments); };
  OW.spend = function (n) { const ok = _spend.apply(this, arguments); if (ok && Admin.on) AdminLog.cash(-Math.round(+n || 0), 'Spent in the city'); return ok; };
  OW.buyAt = function (sh, v) {
    AdminLog.why = v && v.text ? String(v.text).split(' (')[0].replace(/^Buy /, 'Bought ') : null;
    try { return _buyAt.apply(this, arguments); } finally { AdminLog.why = null; }
  };
  OW.disguise = function (cost, n, label) { AdminLog.why = label || 'Disguise'; try { return _disg.apply(this, arguments); } finally { AdminLog.why = null; } };
  OW.down = function (kind) { if (Admin.on) AdminLog.cash(kind === 'wasted' ? -200 : -300, kind === 'wasted' ? 'Wasted: hospital bill' : 'Busted: bail fine'); return _down.apply(this, arguments); };
}
