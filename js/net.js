'use strict';
/* =========================================================
   net.js — saving (db + localStorage) and online play (room)
   ========================================================= */
const SAVE_KEY = 'abh_save_v1';
function DEFAULT_SAVE() {
  return {
    v: 1, username: null, introDone: false, customDone: false, tutorialDone: false,
    ap: Object.assign({}, DEFAULT_AP),
    money: 0,
    items: { arrow4: 0 },
    owned: { stands: [], skins: {}, acc: [], gear: ['pistol'] },
    eq: { stand: null, skins: {}, weapon: 'pistol', armor: null, head: null, face: null, neck: null },
    tasks: {}, stats: { heists: 0, wins: 0, kills: 0, windows: 0, earned: 0, bags: 0 },
    settings: { sens: 1, vol: 0.6, fov: 80 }
  };
}
function deepMerge(base, over) {
  for (const k in over) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) deepMerge(base[k], v);
    else base[k] = v;
  }
  return base;
}
const Save = {
  data: DEFAULT_SAVE(), source: 'new', _timer: 0, _writing: false, _dirty: false,
  async load() {
    let d = null;
    if (Net.db && Net.uid) {
      try {
        const snap = await Promise.race([Net.db.doc(`data/users/${Net.uid}/profile`).get(), wait(8000).then(() => null)]);
        if (snap && snap.exists) { const v = snap.data(); if (v && v.save) { d = JSON.parse(JSON.stringify(v.save)); this.source = 'cloud'; } }
      } catch (e) { }
    }
    if (!d) { try { const s = localStorage.getItem(SAVE_KEY); if (s) { d = JSON.parse(s); this.source = 'local'; } } catch (e) { } }
    this.data = deepMerge(DEFAULT_SAVE(), d || {});
  },
  locked: false, // true during admin mode: nothing is persisted, so leaving restores the pre-admin save
  write() { if (this.locked) return; clearTimeout(this._timer); this._timer = setTimeout(() => this.flush(), 800); },
  async flush() {
    if (this.locked) return;
    const json = JSON.stringify(this.data);
    try { localStorage.setItem(SAVE_KEY, json); } catch (e) { }
    if (!(Net.db && Net.uid) || Net.dbBlocked) return;
    if (this._writing) { this._dirty = true; return; }
    this._writing = true;
    try { await Net.db.doc(`data/users/${Net.uid}/profile`).set({ save: JSON.parse(json), at: Date.now() }); }
    catch (e) { if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) Net.dbBlocked = true; }
    this._writing = false;
    if (this._dirty) { this._dirty = false; this.flush(); }
  },
  reset() { this.data = DEFAULT_SAVE(); this.flush(); }
};

const cleanName = s => String(s == null ? '' : s).replace(/[^\w .'-]/g, '').slice(0, 18) || 'Player';

const Net = {
  room: null, db: null, user: null, uid: null, ok: false, connected: false, myPeer: null, dbBlocked: false,
  party: null, proom: null, joiningPty: null, peers: [], pending: [], loc: 'title',
  listeners: {}, _bcast: 0, canAdmin: false, bans: [],
  mode: 'offline', // 'claude' (claude.ai rooms + account) · 'p2p' (other hosts, e.g. GitHub Pages) · 'offline' (solo)
  async init() {
    if (!window.claude || typeof window.claude.use !== 'function') return this.initP2P();
    this.mode = 'claude';
    const use = n => window.claude.use(n).catch(() => null);
    const [user, db, room] = await Promise.all([use('user'), use('db'), use('room')]);
    this.user = user; this.db = db; this.room = room;
    if (user) { try { this.uid = await user.id(); } catch (e) { } try { this.canAdmin = !!(await user.canEdit()); } catch (e) { } }
    if (db) this.watchBans();
    if (room) this.setupRoom();
  },
  /* Outside claude.ai: connect players browser to browser (p2p.js). Boot waits a few
     seconds at most; a slow connection still joins the lobby when it arrives. With no
     internet the import fails and the game stays solo. */
  initP2P() {
    if (typeof P2P === 'undefined') return;
    const go = P2P.lobby().then(r => {
      if (!r || this.room) return;
      this.room = r; this.mode = 'p2p';
      this.setupRoom(); this.changed();
      if (Game.onNetMode) Game.onNetMode();
    }).catch(() => { });
    return Promise.race([go, wait(4000)]);
  },
  /* ---- server admin: bans live in the shared db (only owner/editors may write them) ---- */
  watchBans() {
    try {
      this.db.doc('admin/bans').onSnapshot(s => {
        const d = s.exists ? s.data() : null;
        this.bans = d && Array.isArray(d.list) ? d.list.filter(b => b && typeof b.id === 'string').map(b => ({ id: b.id, n: cleanName(b.n), at: +b.at || 0 })) : [];
        if (Game.onBans) Game.onBans();
        this.changed();
      }, () => { });
    } catch (e) { }
  },
  isBanned(id) { return !!id && this.bans.some(b => b.id === id); },
  adminEmit(data) { if (!this.room) return Promise.reject({ code: 'offline' }); return this.room.emit('admin', data); },
  async ban(p) {
    if (!this.db) throw { code: 'offline' };
    if (!p.by) throw { code: 'noid' };
    if (p.by === this.uid) throw { code: 'self' };
    const list = this.bans.filter(b => b.id !== p.by).concat([{ id: p.by, n: cleanName(p.n), at: Date.now() }]).slice(-200);
    await this.db.doc('admin/bans').set({ list });
    this.adminEmit({ k: 'ban', id: p.by }).catch(() => { });
  },
  async unban(id) {
    if (!this.db) throw { code: 'offline' };
    await this.db.doc('admin/bans').set({ list: this.bans.filter(b => b.id !== id) });
    this.adminEmit({ k: 'unban', id }).catch(() => { });
  },
  setupRoom() {
    const r = this.room; this.ok = true;
    r.onConnection(c => { this.connected = c; this.changed(); }, () => { this.ok = false; this.changed(); });
    r.onPeers(ch => {
      this.peers = ch.peers;
      const me = ch.peers.find(p => p.sameTab); if (me) this.myPeer = me.peer;
      if (this.party) {
        for (const p of ch.left) {
          if (p.peer === this.party.leader && p.peer !== this.myPeer) { this.dropParty('The party leader went offline. Party closed.'); break; }
          if (this.isLeader() && this.party.members.some(m => m.peer === p.peer)) { this.party.members = this.party.members.filter(m => m.peer !== p.peer); this.broadcastParty(); UI.toast(`${p.presence && p.presence.n ? cleanName(p.presence.n) : 'A player'} left the party.`); }
        }
      }
      this.changed();
    }, () => { });
    r.on('admin', m => { if (Game.onAdminEvent) Game.onAdminEvent(m.data || {}, m); }, () => { });
    r.on('invite', m => {
      const d = m.data || {};
      if (!this.myPeer || d.to !== this.myPeer || m.sameTab || this.isBanned(m.by)) return;
      if (this.pending.some(p => p.from === m.peer)) return;
      const inv = { from: m.peer, n: cleanName(d.n), pty: String(d.pty || '').slice(0, 24), t: Date.now() };
      this.pending.push(inv);
      Game.showInvite(inv);
      this.changed();
    });
    r.on('invreply', m => {
      const d = m.data || {};
      if (d.to !== this.myPeer || m.sameTab) return;
      if (!this.isLeader() || d.pty !== this.party.id) return;
      if (d.leave) { this.party.members = this.party.members.filter(x => x.peer !== m.peer); this.broadcastParty(); UI.toast(`${cleanName(d.n)} left the party.`); this.changed(); return; }
      if (d.ok) {
        if (this.party.members.length >= 4) { UI.toast('Party is full (4 max).'); return; }
        if (!this.party.members.some(x => x.peer === m.peer)) this.party.members.push({ peer: m.peer, n: cleanName(d.n) });
        this.broadcastParty(); UI.toast(`${cleanName(d.n)} joined your party!`, 'gold'); Sfx.cash();
      } else UI.toast(`${cleanName(d.n)} declined your invite.`);
      this.changed();
    });
    r.on('party', m => {
      const d = m.data || {};
      if (!d.pty || d.leader !== m.peer) return;
      const members = Array.isArray(d.members) ? d.members.slice(0, 4).map(x => ({ peer: String(x.peer), n: cleanName(x.n) })) : [];
      const inIt = members.some(x => x.peer === this.myPeer);
      if (this.party && this.party.id === d.pty && !this.isLeader()) {
        if (d.disband || !inIt) { this.dropParty(d.disband ? 'The party was disbanded.' : 'You were removed from the party.'); return; }
        this.party = { id: d.pty, leader: d.leader, members }; this.changed(); return;
      }
      if (!this.party && inIt && this.joiningPty === d.pty && !d.disband) {
        this.joiningPty = null;
        this.party = { id: d.pty, leader: d.leader, members };
        this.joinPartyRoom();
        UI.toast(`You joined ${cleanName((members.find(x => x.peer === d.leader) || {}).n)}'s party.`, 'gold');
        this.changed();
      }
    });
    setInterval(() => { if (this.isLeader()) this.broadcastParty(); this.pending = this.pending.filter(p => Date.now() - p.t < 60000); }, 4000);
  },
  changed() { this.setLobby(); if (Game.onNet) Game.onNet(); },
  isLeader() { return !!(this.party && this.party.leader === this.myPeer); },
  inParty() { return !!(this.party && this.party.members.length > 1); },
  setLobby() {
    if (!this.room) return;
    const s = Save.data;
    const p = { n: s.username || 'Newcomer', loc: this.loc, pty: this.party ? this.party.id : null, lead: this.isLeader() };
    const key = JSON.stringify(p);
    if (key === this._lastLobby) return;
    this._lastLobby = key;
    this.presence(p);
  },
  presence(p) { if (this.room) this.room.presence(p).catch(() => { }); },
  emit(topic, data) { if (this.room) return this.room.emit(topic, data).catch(() => { }); },
  pemit(topic, data) { if (this.proom) return this.proom.emit(topic, data).catch(() => { }); },
  ppresence(p) { if (this.proom) this.proom.presence(p).catch(() => { }); },
  ppeers() { return this.proom ? this.proom.peers() : []; },
  onlinePlayers() {
    return this.peers.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.n && !this.isBanned(p.by)).map(p => ({ peer: p.peer, by: p.by, n: cleanName(p.presence.n), loc: String(p.presence.loc || ''), pty: p.presence.pty || null, lead: !!p.presence.lead, otherTab: p.isMe, guest: p.guest }));
  },
  name() { return Save.data.username || 'Player'; },
  async ensureParty() {
    if (this.party) return;
    const id = 'p' + Math.random().toString(36).slice(2, 10);
    this.party = { id, leader: this.myPeer, members: [{ peer: this.myPeer, n: this.name() }] };
    await this.joinPartyRoom();
    this.changed();
  },
  async invite(peer) {
    if (!this.room || !this.myPeer) return;
    if (this.party && !this.isLeader()) { UI.toast('Only the party leader can invite.'); return; }
    await this.ensureParty();
    this.emit('invite', { to: peer, pty: this.party.id, n: this.name() });
    UI.toast('Invite sent.');
  },
  async accept(inv) {
    this.pending = this.pending.filter(p => p !== inv);
    if (this.party && this.party.id !== inv.pty) await this.leaveParty(true);
    this.joiningPty = inv.pty;
    this.emit('invreply', { to: inv.from, ok: true, pty: inv.pty, n: this.name() });
    setTimeout(() => { if (this.joiningPty === inv.pty) { this.joiningPty = null; UI.toast('That party could not be joined. The invite may have expired.'); } }, 9000);
    this.changed();
  },
  decline(inv) { this.pending = this.pending.filter(p => p !== inv); this.emit('invreply', { to: inv.from, ok: false, pty: inv.pty, n: this.name() }); this.changed(); },
  async leaveParty(silent) {
    if (!this.party) return;
    if (this.isLeader()) this.emit('party', { pty: this.party.id, leader: this.myPeer, members: [], disband: true });
    else this.emit('invreply', { to: this.party.leader, leave: true, pty: this.party.id, n: this.name() });
    await this.leavePartyRoom();
    this.party = null;
    if (!silent) UI.toast('You left the party.');
    this.changed();
  },
  kick(peer) { if (!this.isLeader()) return; this.party.members = this.party.members.filter(m => m.peer !== peer); this.broadcastParty(); this.changed(); },
  broadcastParty() { if (!this.isLeader()) return; this.emit('party', { pty: this.party.id, leader: this.myPeer, members: this.party.members }); },
  dropParty(msg) { this.leavePartyRoom(); this.party = null; if (msg) UI.toast(msg); if (Game.onPartyLost) Game.onPartyLost(); this.changed(); },
  async joinPartyRoom() {
    if (!this.room || !this.party) return;
    try {
      const pr = await this.room.join('pty-' + this.party.id);
      this.proom = pr;
      for (const t of ['hstart', 'act', 'pdmg', 'fx', 'hend']) pr.on(t, m => { const f = this.listeners[t]; if (f) f(m); }, () => { });
      pr.onPeers(ch => { if (this.listeners.peers) this.listeners.peers(ch); }, () => { });
    } catch (e) { this.proom = null; }
  },
  async leavePartyRoom() { const pr = this.proom; this.proom = null; if (pr) { try { await pr.leave(); } catch (e) { } } },
  on(topic, fn) { this.listeners[topic] = fn; },
  /* ---- masks: everyone can see your mask, only you can change it ---- */
  _masks: new Map(),
  async saveMask(img) {
    if (this.uid) this._masks.delete(this.uid);
    if (!this.db || !this.uid || this.dbBlocked) return;
    try { await this.db.doc('masks/' + this.uid).set({ img: img || '', at: Date.now() }); } catch (e) { }
  },
  getMaskTex(uid) {
    if (uid && uid === this.uid) return maskTextureFromURL(Save.data.maskImg || null);
    if (!uid || !this.db) return Promise.resolve(null);
    if (this._masks.has(uid)) return this._masks.get(uid);
    const p = Promise.race([this.db.doc('masks/' + uid).get(), wait(8000).then(() => null)])
      .then(s => { const d = s && s.exists ? s.data() : null; return d && typeof d.img === 'string' && d.img ? maskTextureFromURL(d.img) : null; })
      .catch(() => null);
    this._masks.set(uid, p);
    return p;
  }
};
