'use strict';
/* =========================================================
   p2p.js — online play for copies of the game outside claude.ai
   (for example GitHub Pages).

   Players connect browser to browser with Trystero
   (https://github.com/dmotz/trystero, MIT): public relays only
   introduce players to each other, then everything goes straight
   between them. No account, no server, no API keys.

   P2PRoom copies the small part of claude.ai's room API the game
   uses (emit / on / presence / onPeers / onConnection / join /
   peers / leave), so the lobby, parties, co-op heists and Oahu
   free roam work the same as on claude.ai.

   No internet: the library can't load, Net.room stays empty and
   the game is solo, exactly as before. Inside claude.ai none of
   this runs; the game uses claude.ai's own rooms.

   This file also registers sw.js on GitHub Pages, which keeps a
   copy of the game so it opens without internet after a first visit.
   ========================================================= */
const P2P = {
  APP: 'a-bizarre-heist.p2p.v1',
  LIB: 'https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm',
  lib: null, rooms: new Set(),
  // a lasting anonymous id for this browser (what claude.ai calls `by`); tabs share it
  by: (() => {
    try {
      let id = localStorage.getItem('abh_pid');
      if (!id) { id = 'p' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36); localStorage.setItem('abh_pid', id); }
      return id;
    } catch (e) { return 'p' + Math.random().toString(36).slice(2, 12); }
  })(),
  available() { return !(window.claude && typeof window.claude.use === 'function'); },
  async load() {
    if (this.lib) return this.lib;
    if (navigator.onLine === false || /[?&]solo=1\b/.test(location.search)) return null;   // ?solo=1 plays offline on purpose
    try { this.lib = await Promise.race([import(this.LIB), wait(7000).then(() => null)]); }
    catch (e) { this.lib = null; }
    return this.lib && typeof this.lib.joinRoom === 'function' ? this.lib : null;
  },
  /* the lobby everyone joins; null when offline */
  async lobby() {
    const lib = await this.load(); if (!lib) return null;
    try { return new P2PRoom(lib, 'lobby', true); } catch (e) { return null; }
  }
};

/* Topics that stay off in P2P play: admin events (bans, gifts, announcements) need
   claude.ai's verified owner and editors, which a peer-to-peer room can't check. */
const P2P_BLOCKED = new Set(['admin']);

class P2PRoom {
  constructor(lib, name, big) {
    const cfg = { appId: P2P.APP, identity: 'none' };   // one player per tab, like claude.ai rooms
    if (big && typeof lib.scale === 'function') cfg.use = [lib.scale()];   // the lobby can get big; parties are 4 at most
    this.r = lib.joinRoom(cfg, name);
    this.me = null; this.closed = false; P2P.rooms.add(this);
    this.pres = new Map(); this.acts = new Map(); this.peerFns = []; this.connFns = [];
    // presence: every player's own signed slot, synced to late joiners, removed when they leave
    this.st = this.r.makeUserState('presence', null);
    this.st.onChange((val, ctx) => {
      if (!ctx || !ctx.userId) return;
      if (ctx.removed) { this.drop(ctx.userId); return; }
      const fresh = !this.pres.has(ctx.userId);
      this.pres.set(ctx.userId, val == null ? null : val);
      this.changed(fresh && ctx.userId !== this.me ? [ctx.userId] : [], []);
    });
    // connected players count as present even before they share any presence (like claude.ai rooms)
    this.r.onUserJoin(u => this.add(u && u.userId));
    this.r.onUserLeave(u => this.drop(u && u.userId));
    if (typeof this.r.onError === 'function') this.r.onError(() => { });
    this.handlers = new Map();
    Promise.resolve(this.r.getSelf()).then(s => {
      this.me = s.userId;
      try { for (const id of Object.keys(this.r.getUsers() || {})) if (id !== this.me && !this.pres.has(id)) this.pres.set(id, null); } catch (e) { }
      for (const f of this.connFns) f(true);
      this.changed([], []);
    }).catch(() => { for (const f of this.connFns) f(false); });
  }
  entry(id, p) {
    const by = p && typeof p._by === 'string' ? p._by.slice(0, 40) : id;
    return { peer: id, presence: p || null, sameTab: id === this.me, isMe: id !== this.me && by === P2P.by, by, kind: 'viewer', guest: false };
  }
  peers() {
    const out = [];
    if (this.me) out.push(this.entry(this.me, this.pres.get(this.me)));
    for (const [id, p] of this.pres) if (id !== this.me) out.push(this.entry(id, p));
    return out;
  }
  changed(joined, left) {
    if (this.closed) return;
    const ch = { peers: this.peers(), joined: joined.map(id => this.entry(id, this.pres.get(id))), left };
    for (const f of this.peerFns) { try { f(ch); } catch (e) { console.error(e); } }
  }
  add(id) {
    if (!id || id === this.me || this.pres.has(id)) return;
    this.pres.set(id, null);
    this.changed([id], []);
  }
  drop(id) {
    if (!this.pres.has(id) || id === this.me) return;
    const p = this.pres.get(id); this.pres.delete(id);
    this.changed([], [this.entry(id, p)]);
  }
  action(topic) {
    let a = this.acts.get(topic);
    if (!a) {
      a = this.r.makeAction(topic); this.acts.set(topic, a);
      const list = []; this.handlers.set(topic, list);
      a.onMessage((data, ctx) => {
        if (this.closed) return;
        const id = ctx && ctx.userId, p = id ? this.pres.get(id) : null;
        const m = { data, peer: id || null, by: p && typeof p._by === 'string' ? p._by : id, sameTab: false };
        for (const f of list.slice()) { try { f(m); } catch (e) { console.error(e); } }
      });
    }
    return a;
  }
  /* ---- the claude.ai room API the game uses ---- */
  onConnection(fn) { this.connFns.push(fn); if (this.me) fn(true); }
  onPeers(fn) { this.peerFns.push(fn); if (this.me) fn({ peers: this.peers(), joined: [], left: [] }); }
  emit(topic, data) {
    if (this.closed) return Promise.resolve();
    if (P2P_BLOCKED.has(topic)) return Promise.reject({ code: 'not_granted' });
    return Promise.resolve().then(() => this.action(topic).send(data == null ? {} : data));
  }
  on(topic, fn) {
    if (P2P_BLOCKED.has(topic)) return () => { };
    this.action(topic);
    const list = this.handlers.get(topic); list.push(fn);
    return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); };
  }
  presence(p) { return Promise.resolve().then(() => this.st.set(Object.assign({}, p, { _by: P2P.by }))); }
  async join(name) { return new P2PRoom(P2P.lib, name, false); }
  async leave() { this.closed = true; this.pres.clear(); P2P.rooms.delete(this); try { await this.r.leave(); } catch (e) { } }
}

// closing the tab says goodbye right away, instead of friends waiting ~30 s for the connection to time out
addEventListener('pagehide', () => { if (P2P.rooms.size) P2P.gone = true; for (const rm of [...P2P.rooms]) { try { rm.r.leave(); } catch (e) { } } });
// coming back with the Back button restores a page whose connections were closed: reload to rejoin
addEventListener('pageshow', e => { if (e.persisted && P2P.gone) location.reload(); });

/* keep a copy of the game for offline play (GitHub Pages only; ?sw=1 turns it on for local testing) */
if ('serviceWorker' in navigator && P2P.available() && (/\.github\.io$/.test(location.hostname) || /[?&]sw=1\b/.test(location.search))) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
}
