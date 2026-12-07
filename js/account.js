'use strict';
/* =========================================================
   account.js — optional accounts for copies of the game outside
   claude.ai (for example GitHub Pages). On claude.ai your save is
   already kept in your claude.ai account, so none of this shows there.

   Linking: your username + password make a key (PBKDF2, 600k rounds,
   in your browser). The password never leaves your device. Your save
   is encrypted with that key (AES-GCM) and stored on a few public Nostr
   relays (https://nostr.com), signed so nobody else can replace it.
   Logging in anywhere with the same username and password rebuilds the
   key, finds the save and decrypts it. No server, no email, no sign-up.

   Usernames are first come, first served: once someone links a name,
   linking it with a different password is refused.
   ========================================================= */
const Account = {
  LIB: 'https://cdn.jsdelivr.net/npm/nostr-tools@2.26.1/+esm',
  RELAYS: ['wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub', 'wss://relay.snort.social'],
  KIND: 30078, D: 'abh-account', STORE: 'abh_account_v1', ITER: 600000, MAX: 60000, SYNC_MS: 15000,
  cur: null, lib: null, pool: null, syncT: 0, syncing: null, again: false, lastTs: 0,

  init() {
    try {
      const c = JSON.parse(localStorage.getItem(this.STORE) || 'null');
      if (c && this.validName(c.name) && /^[0-9a-f]{64}$/.test(c.sk) && /^[0-9a-f]{64}$/.test(c.ek) && /^[0-9a-f]{64}$/.test(c.pk)) this.cur = c;
    } catch (e) { }
    // a change that hasn't been backed up yet goes out when the tab is hidden or closed
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && this.syncT) this.syncNow().catch(() => { }); });
  },
  available() { return Net.mode !== 'claude'; },
  linked() { return this.available() && !!this.cur; },
  validName(v) { return typeof v === 'string' && /^[A-Za-z0-9_]{3,16}$/.test(v); },
  store() { try { if (this.cur) localStorage.setItem(this.STORE, JSON.stringify(this.cur)); else localStorage.removeItem(this.STORE); } catch (e) { } },

  /* ---- bytes ---- */
  hex(u8) { return Array.from(u8, x => x.toString(16).padStart(2, '0')).join(''); },
  bytes(s) { return new Uint8Array(s.match(/../g).map(x => parseInt(x, 16))); },
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
  unb64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); },
  async pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); },

  /* ---- the relay library loads only when an account is used ---- */
  async load() {
    if (this.lib) return this.lib;
    if (navigator.onLine === false) throw { code: 'offline' };
    let lib = null;
    try { lib = await Promise.race([import(this.LIB), wait(8000).then(() => null)]); } catch (e) { }
    if (!lib || typeof lib.SimplePool !== 'function') throw { code: 'offline' };
    this.lib = lib; this.pool = new lib.SimplePool();
    return lib;
  },
  /* username + password -> signing key and encryption key (the same on every device) */
  async keys(name, pw) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('a-bizarre-heist/account/v1/' + name.toLowerCase()), iterations: this.ITER }, base, 512));
    const sk = this.hex(bits.slice(0, 32)), ek = this.hex(bits.slice(32));
    return { sk, ek, pk: this.lib.getPublicKey(this.bytes(sk)) };
  },
  async aes(ek) { return crypto.subtle.importKey('raw', this.bytes(ek), 'AES-GCM', false, ['encrypt', 'decrypt']); },
  async seal(obj, ek) {
    let data = new TextEncoder().encode(JSON.stringify(obj)), flag = 0;
    if (typeof CompressionStream === 'function') { data = await this.pipe(data, new CompressionStream('gzip')); flag = 1; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.aes(ek), data));
    const out = new Uint8Array(13 + ct.length); out[0] = flag; out.set(iv, 1); out.set(ct, 13);
    return this.b64(out);
  },
  async unseal(text, ek) {
    const raw = this.unb64(text);
    let data = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(1, 13) }, await this.aes(ek), raw.slice(13)));
    if (raw[0] === 1) data = await this.pipe(data, new DecompressionStream('gzip'));
    return JSON.parse(new TextDecoder().decode(data));
  },

  /* ---- relays ---- */
  async query(filter) {
    await this.load();
    let evs = [];
    try { evs = await Promise.race([this.pool.querySync(this.RELAYS, filter, { maxWait: 5000 }), wait(7000).then(() => [])]); } catch (e) { }
    return (evs || []).filter(e => { try { return this.lib.verifyEvent(e); } catch (x) { return false; } });
  },
  async latest(pk) {
    const evs = await this.query({ kinds: [this.KIND], authors: [pk], '#d': [this.D] });
    return evs.sort((a, b) => b.created_at - a.created_at)[0] || null;
  },
  // which accounts have linked this username (normally zero or one)
  async owners(name) {
    const evs = await this.query({ kinds: [this.KIND], '#t': ['abh-name:' + name.toLowerCase()], limit: 50 });
    return new Set(evs.filter(e => e.tags.some(t => t[0] === 'd' && t[1] === this.D)).map(e => e.pubkey));
  },
  // a big custom mask is shrunk for the online copy so the save fits on the relays
  shrinkMask(url) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 160; c.getContext('2d').drawImage(im, 0, 0, 160, 160); res(c.toDataURL('image/jpeg', 0.55)); } catch (e) { res(null); } };
      im.onerror = () => res(null);
      im.src = url;
    });
  },
  async publish(cur, save, at) {
    await this.load();
    const body = { name: cur.name, at, save };
    let content = await this.seal(body, cur.ek);
    if (content.length > this.MAX && save.maskImg) {
      body.save = Object.assign({}, save, { maskImg: await this.shrinkMask(save.maskImg) });
      content = await this.seal(body, cur.ek);
    }
    if (content.length > this.MAX) { body.save = Object.assign({}, save); delete body.save.maskImg; content = await this.seal(body, cur.ek); }
    const ts = this.lastTs = Math.max(Math.floor(at / 1000), this.lastTs + 1);
    const ev = this.lib.finalizeEvent({ kind: this.KIND, created_at: ts, tags: [['d', this.D], ['t', 'abh-name:' + cur.name.toLowerCase()]], content }, this.bytes(cur.sk));
    const sent = this.pool.publish(this.RELAYS, ev).map(p => Promise.race([p, wait(8000).then(() => { throw new Error('timeout'); })]));
    const ok = (await Promise.allSettled(sent)).filter(r => r.status === 'fulfilled').length;
    if (!ok) throw { code: 'publish' };
    return ok;
  },

  /* ---- what the menus call ---- */
  async link(name, pw) {
    if (!this.validName(name)) throw { code: 'name' };
    if (pw.length < 6) throw { code: 'short' };
    await this.load();
    const k = await this.keys(name, pw);
    const own = await this.owners(name);
    if (own.has(k.pk)) throw { code: 'exists' };
    if (own.size) throw { code: 'taken' };
    const at = Date.now(), cur = { name, pk: k.pk, sk: k.sk, ek: k.ek, localAt: at, syncedAt: 0 };
    const prevName = Save.data.username;
    Save.data.username = name;
    try { await this.publish(cur, Save.data, at); } catch (e) { Save.data.username = prevName; throw e; }
    cur.syncedAt = at; this.cur = cur; this.store();
    Save.write(); Net.changed();
  },
  async login(name, pw) {
    if (!this.validName(name) || !pw) throw { code: 'wrong' };
    await this.load();
    const k = await this.keys(name, pw);
    const ev = await this.latest(k.pk);
    if (!ev) throw { code: 'wrong' };
    let body = null;
    try { body = await this.unseal(ev.content, k.ek); } catch (e) { }
    if (!body || !body.save || typeof body.save !== 'object') throw { code: 'wrong' };
    const at = +body.at || Date.now();
    this.cur = { name: this.validName(body.name) ? body.name : name, pk: k.pk, sk: k.sk, ek: k.ek, localAt: at, syncedAt: at };
    this.store();
    Save.data = deepMerge(DEFAULT_SAVE(), body.save);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(Save.data)); } catch (e) { }
  },
  // on boot: if another device saved newer progress, use it
  async pull() {
    if (!this.linked()) return;
    try {
      const ev = await Promise.race([this.latest(this.cur.pk), wait(7000).then(() => null)]);
      if (!ev) return;
      const body = await this.unseal(ev.content, this.cur.ek);
      if (body && body.save && (+body.at || 0) > (this.cur.localAt || 0) + 2000) {
        Save.data = deepMerge(DEFAULT_SAVE(), body.save);
        this.cur.localAt = this.cur.syncedAt = +body.at; this.store();
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(Save.data)); } catch (e) { }
        setTimeout(() => UI.toast('Loaded your newer progress from your account.', 'gold', 4200), 1200);
      }
    } catch (e) { }
  },
  // called after every local save; only real changes count (so an untouched old save never overwrites newer progress)
  touch() {
    if (!this.linked()) return;
    const j = JSON.stringify(Save.data);
    if (j === this.lastJson) return;
    this.lastJson = j;
    this.cur.localAt = Date.now(); this.store();
    if (!this.syncT) this.syncT = setTimeout(() => this.syncNow().catch(() => { }), this.SYNC_MS);
  },
  async syncNow() {
    clearTimeout(this.syncT); this.syncT = 0;
    if (!this.linked()) return;
    if (this.syncing) { this.again = true; return this.syncing; }
    const cur = this.cur, at = cur.localAt || Date.now();
    this.syncing = this.publish(cur, Save.data, at).then(() => { if (this.cur === cur) { cur.syncedAt = at; this.store(); } }).finally(() => {
      this.syncing = null;
      if (this.again) { this.again = false; this.touch(); }
    });
    return this.syncing;
  },
  backedUp() { return !!(this.cur && this.cur.syncedAt && this.cur.syncedAt >= this.cur.localAt); },
  // forget the account on this browser and wipe the local save (the online copy stays)
  logout() {
    clearTimeout(this.syncT); this.syncT = 0;
    this.cur = null; this.store();
    Save.reset();
  },

  msg(code) {
    return ({
      offline: "Can't reach the account servers. Check your internet and try again.",
      name: 'Usernames are 3 to 16 letters, numbers or underscores.',
      short: 'Use at least 6 characters for your password.',
      mismatch: "The two passwords don't match.",
      taken: 'Someone else already linked that username. Try a different one.',
      exists: 'That username and password are already an account. Use Log in to load it.',
      wrong: "Wrong username or password, or that account doesn't exist.",
      publish: "Couldn't save your account online. Check your internet and try again."
    })[code] || 'Something went wrong. Try again.';
  },
  /* the link / log in form (shown in the prompt box). Resolves true when it worked. */
  form(link, sub) {
    return new Promise(res => {
      const box = $('#promptBox'); box.innerHTML = '';
      const name = h('input', { type: 'text', maxlength: 16, placeholder: 'Username', autocomplete: 'username', spellcheck: 'false', id: 'acctName' });
      name.value = link ? (Save.data.username || '') : '';
      const pw = h('input', { type: 'password', maxlength: 64, placeholder: 'Password', autocomplete: link ? 'new-password' : 'current-password', id: 'acctPw' });
      const pw2 = link ? h('input', { type: 'password', maxlength: 64, placeholder: 'Type the password again', autocomplete: 'new-password', id: 'acctPw2' }) : null;
      const err = h('div', { class: 'err' });
      const label = link ? 'Link my account' : 'Log in';
      const ok = h('button', { class: 'btn gold' }, label), no = h('button', { class: 'btn' }, 'Cancel');
      box.append(...[h('div', { class: 'cap' }, link ? 'Link your account' : 'Log in to your account'), h('div', { class: 'rule' }),
        sub ? h('div', { class: 'muted', style: 'font-size:13px' }, sub) : null, name, pw, pw2, err, h('div', { class: 'row' }, no, ok)].filter(Boolean));
      box.hidden = false;
      setTimeout(() => (link && name.value ? pw : name).focus(), 50);
      let busy = false;
      const close = v => { box.hidden = true; box.innerHTML = ''; res(v); };
      const submit = async () => {
        if (busy) return;
        const n = name.value.trim(), p = pw.value;
        const bad = !this.validName(n) ? 'name' : !p ? (link ? 'short' : 'wrong') : link && p.length < 6 ? 'short' : link && p !== pw2.value ? 'mismatch' : null;
        if (bad) { err.textContent = this.msg(bad); Sfx.deny(); return; }
        busy = true; ok.disabled = no.disabled = true; ok.textContent = 'Checking…'; err.textContent = '';
        try { await (link ? this.link(n, p) : this.login(n, p)); Sfx.cash(); close(true); }
        catch (x) { err.textContent = this.msg(x && x.code); Sfx.deny(); busy = false; ok.disabled = no.disabled = false; ok.textContent = label; }
      };
      ok.onclick = submit;
      no.onclick = () => { if (busy) return; Sfx.click(); close(false); };
      for (const i of [name, pw, pw2]) if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); else if (e.key === 'Escape') no.onclick(); e.stopPropagation(); });
    });
  },
  async loginFlow(sub) {
    if (!(await this.form(false, sub))) return false;
    UI.banner('LOGGED IN', `Welcome back, ${this.cur.name}`);
    await wait(900);
    location.reload();
    return true;
  },
  /* the Account part of the Settings menu */
  panel() {
    const box = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }), redraw = () => UI.menuOpen && UI.menuOpen.redraw();
    box.append(h('div', { class: 'cap' }, 'Account'));
    if (this.cur) {
      const when = this.backedUp() ? `Last backup ${new Date(this.cur.syncedAt).toLocaleString()}.` : 'Your newest progress is waiting to be backed up.';
      box.append(h('div', { style: 'font-size:14px' }, `Linked to ${this.cur.name}. Your save is backed up online and protected by your password.`), h('div', { class: 'muted', style: 'font-size:13px' }, when));
      const out = h('button', { class: 'btn' }, 'Log out');
      out.onclick = () => {
        Sfx.click();
        const yes = h('button', { class: 'btn red' }, 'Log out'), stay = h('button', { class: 'btn', onclick: redraw }, 'Stay logged in');
        const note = h('div', {}, 'Your save leaves this browser. To get it back, log in with your username and password.');
        yes.onclick = async () => {
          yes.disabled = stay.disabled = true; yes.textContent = 'Backing up…';
          try { await this.syncNow(); }
          catch (e) {
            note.textContent = "Couldn't back up your newest progress (no connection). If you log out now, anything since your last backup is lost.";
            yes.disabled = stay.disabled = false; yes.textContent = 'Log out anyway';
            yes.onclick = () => { this.logout(); location.reload(); };
            return;
          }
          this.logout(); location.reload();
        };
        out.replaceWith(h('div', { class: 'box', style: 'padding:12px' }, note, h('div', { style: 'display:flex;gap:8px;margin-top:8px' }, yes, stay)));
      };
      box.append(h('div', { style: 'display:flex;gap:8px' }, out));
    } else {
      box.append(h('div', { style: 'font-size:14px' }, 'Your save is only in this browser. Link your account to protect your username with a password, then log in on any device to get your save back.'));
      const lk = h('button', { class: 'btn gold' }, 'Link my account'), li = h('button', { class: 'btn' }, 'Log in');
      lk.onclick = async () => {
        Sfx.click();
        if (await this.form(true, "Pick a password. You'll need it with your username to get back into your account. Don't reuse a password from anything else.")) { UI.toast(`Account linked. ${this.cur.name}'s save is backed up online.`, 'gold'); if (Hub.refreshHud) Hub.refreshHud(); UI.closeMenu(); Game.openSettings(); }
      };
      li.onclick = () => { Sfx.click(); this.loginFlow(Save.data.username ? "Logging in swaps this browser's save for your account's save." : ''); };
      box.append(h('div', { style: 'display:flex;gap:8px' }, lk, li));
    }
    return box;
  }
};
Account.init();

/* hook into saving: a linked save is backed up shortly after it changes, and a newer
   save from another device is picked up when the game starts */
(() => {
  const flush = Save.flush, load = Save.load, reset = Save.reset;
  Save.flush = async function () { const r = await flush.apply(this, arguments); if (!this.locked) Account.touch(); return r; };
  Save.load = async function () {
    await load.apply(this, arguments);
    if (Account.linked()) await Account.pull();
    if (typeof sanitizeSave === 'function') sanitizeSave(this.data);
    Account.lastJson = JSON.stringify(this.data);
  };
  Save.reset = function () { if (Account.cur) { Account.cur = null; Account.store(); } return reset.apply(this, arguments); };
})();
