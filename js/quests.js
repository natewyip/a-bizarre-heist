'use strict';
/* =========================================================
   quests.js — quests. The one you're tracking sits under the
   minimap; click it (or press J) for the quest log with the
   steps and rewards. Side quests track themselves from what
   you do in Oahu; story quests (NAZA) drive their own steps.
   ========================================================= */
Object.assign(Icon.P, {
  cash: [['M3 6.5h18v11H3z', 's'], ['M12 9.2a2.8 2.8 0 1 0 .01 0z', 's'], ['M6 9.3v5.4M18 9.3v5.4', 's']],
  rocket: [['M12 2.6c3 2.4 4.4 5.8 4.4 9.6l-1.6 4.4H9.2l-1.6-4.4c0-3.8 1.4-7.2 4.4-9.6z', 's'], ['M12 8.2a1.7 1.7 0 1 0 .01 0z', 'f'], ['M7.8 13.4l-3 3.4.4 3 3.3-2.2M16.2 13.4l3 3.4-.4 3-3.3-2.2M10.4 18.4l1.6 3 1.6-3', 's']],
  moon: [['M15.2 3.4a8.8 8.8 0 1 0 5.4 12.6 7.2 7.2 0 0 1-5.4-12.6z', 'f']],
  jacket: [['M8.6 3.6L12 6l3.4-2.4 4.6 2.2 1.2 6.4-2.8.8-.8-2.6V20.4H6.4V10.4l-.8 2.6-2.8-.8L4 5.8z', 's'], ['M12 6v14.4', 's']],
  pants: [['M6.8 3.6h10.4l1.4 16.8h-4l-2.6-10.6-2.6 10.6h-4z', 's'], ['M6.8 6.6h10.4', 's']],
  scroll: [['M6.4 4h11.2a2 2 0 0 1 2 2v1.6H8.4V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v12.2a1.8 1.8 0 0 0 1.8 1.8h11.6a1.8 1.8 0 0 0 1.8-1.8V9', 's'], ['M10.6 11.2h6M10.6 14.6h6', 's']],
  gun: [['M3 8.4h15.2l1 1.8h1.8v2.2H13l-1 1.2h-1.6l-.6 1.6-1.2 3.4H5.4l1.6-5-1.4-1-2.6-.2z', 'f']],
  pin: [['M12 21.2s6.4-6.2 6.4-11a6.4 6.4 0 0 0-12.8 0c0 4.8 6.4 11 6.4 11z', 's'], ['M12 7.6a2.4 2.4 0 1 0 .01 0z', 'f']]
});

/* side quests: steps advance from events the game sends (Quests.event) */
const QUEST_DEFS = {
  naza: {
    title: 'One Small Step', giver: 'A flyer on a lamp post', icon: 'rocket', order: 0,
    blurb: 'NAZA is hiring "brave civilian volunteers" for a quick trip to the moon. The campus is out on the east side of the map, past Sand Island Road.',
    steps: [{ text: 'Find the NAZA campus (east edge of the map)', ev: 'naza' }, { text: 'Talk to Director Kapule at the launch pad', ev: 'director' }],
    rewards: [{ icon: 'scroll', text: 'Unlocks the Moon Sample quest' }]
  },
  joyride: {
    title: 'Joyride', giver: 'Kalihi', icon: 'pin', order: 1,
    blurb: 'Every car in Kalihi is somebody else\'s. Take one for a spin.',
    steps: [{ text: 'Get into any car (E at the driver door)', ev: 'car' }, { text: 'Drive 800 meters', ev: 'drive', n: 800, unit: 'm' }],
    rewards: [{ icon: 'cash', text: '$2,500', money: 2500 }]
  },
  rooftop: {
    title: 'Rooftop Runner', giver: 'Kalihi', icon: 'pin', order: 2,
    blurb: 'Fences, dumpsters, bus stops, car roofs: nearly everything up to head height can be climbed. Run at it and press Space.',
    steps: [{ text: 'Climb onto things (Space at a ledge)', ev: 'climb', n: 5 }, { text: 'Stand on the roof of a car', ev: 'carroof' }],
    rewards: [{ icon: 'cash', text: '$1,500', money: 1500 }]
  },
  hangup: {
    title: 'Hang Up', giver: 'Kalihi', icon: 'phone', order: 3,
    blurb: 'Witnesses call 911 when you commit crimes. Point a gun at a caller and they drop the phone.',
    steps: [{ text: 'Make 911 callers drop their phone by aiming at them', ev: 'phone', n: 2 }],
    rewards: [{ icon: 'cash', text: '$3,000', money: 3000 }]
  },
  window: {
    title: 'Window Down', giver: 'Kalihi', icon: 'gun', order: 4,
    blurb: 'Hold right mouse while you drive to stick your arm out of the window with your gun. Left mouse fires.',
    steps: [{ text: 'Fire shots from a moving car', ev: 'driveby', n: 10 }],
    rewards: [{ icon: 'cash', text: '$4,000', money: 4000 }]
  },
  arms: {
    title: 'Arms Race', giver: 'Kalihi', icon: 'gun', order: 5,
    blurb: 'The gun counter now stocks a pump shotgun, an assault rifle, a bolt-action sniper and the Kahuna .50.',
    steps: [{ text: 'Buy a new gun', ev: 'buygun' }, { text: 'Switch guns with Q or the mouse wheel', ev: 'swapgun' }],
    rewards: [{ icon: 'cash', text: '$5,000', money: 5000 }]
  },
  night: {
    title: 'Night Shift', giver: 'Kalihi', icon: 'moon', order: 6,
    blurb: 'A full day in Oahu takes 24 minutes. The street lamps come on after sunset.',
    steps: [{ text: 'Stay out until 8 PM', ev: 'night' }],
    rewards: [{ icon: 'cash', text: '$2,000', money: 2000 }]
  }
};

const Quests = {
  el: null, hidden: false, key: '', story: null,
  get S() {
    const s = Save.data; if (!s) return { prog: {}, done: [], track: null };
    if (!s.quests) s.quests = { prog: {}, done: [], track: 'naza' };
    const q = s.quests; q.prog = q.prog || {}; q.done = q.done || []; return q;
  },
  def(id) { return id === 'story' ? this.story : QUEST_DEFS[id]; },
  isDone(id) { return this.S.done.includes(id); },
  stepOf(id) { const p = this.S.prog[id]; return p ? p.step : 0; },
  /* a game event: advance every side quest waiting on it */
  event(ev, n = 1) {
    if (!Save.data) return;
    const S = this.S; let changed = false;
    for (const id in QUEST_DEFS) {
      if (S.done.includes(id)) continue;
      if (id !== 'naza' && !this.unlocked(id)) continue;
      const D = QUEST_DEFS[id], p = S.prog[id] || (S.prog[id] = { step: 0, n: 0 }), st = D.steps[p.step];
      if (!st || st.ev !== ev) continue;
      p.n += n; changed = true;
      if (p.n >= (st.n || 1)) {
        p.step++; p.n = 0;
        if (p.step >= D.steps.length) this.complete(id);
        else { this.flash(); if (S.track === id || !S.track) Sfx.tone({ freq: 660, to: 990, type: 'triangle', gain: 0.07, dur: 0.16 }); }
      }
    }
    if (changed) { this.key = ''; Save.write(); }
  },
  unlocked(id) { return true; },
  complete(id, o = {}) {
    const S = this.S; if (S.done.includes(id)) return;
    S.done.push(id); delete S.prog[id];
    const D = this.def(id) || {}, rw = o.rewards || D.rewards || [];
    let money = 0; for (const r of rw) { if (r.money) money += r.money; if (r.item && typeof grant === 'function') grant(r.item); }
    if (money) { if (typeof OpenWorld !== 'undefined' && Game.mode === OpenWorld) OpenWorld.pay(money); else Save.data.money += money; }
    if (S.track === id) S.track = this.nextOpen();
    Save.write(); this.key = '';
    UI.banner('QUEST COMPLETE', D.title + (rw.length ? '  ·  ' + rw.map(r => r.text).join(' · ') : ''));
    Sfx.cash && Sfx.cash();
    if (o.after) o.after();
  },
  nextOpen() { return Object.keys(QUEST_DEFS).filter(k => !this.isDone(k)).sort((a, b) => QUEST_DEFS[a].order - QUEST_DEFS[b].order)[0] || null; },
  track(id) { this.S.track = id; Save.write(); this.key = ''; this.flash(); },

  /* ---------- story quests (driven by a mission) ---------- */
  setStory(o) { this.story = o ? Object.assign({ icon: 'rocket' }, o) : null; this.key = ''; if (o) this.flash(); },
  storyStep(text, o = {}) { if (!this.story) return; this.story.step = text; this.story.urgent = !!o.urgent; this.story.items = o.items || this.story.items; this.key = ''; this.flash(); Sfx.tone({ freq: 520, to: 780, type: 'triangle', gain: 0.07, dur: 0.18 }); },

  /* ---------- the panel under the minimap ---------- */
  css: `
#questPanel{position:fixed;left:max(18px,env(safe-area-inset-left,0px));top:216px;width:196px;box-sizing:border-box;z-index:19;cursor:pointer;background:linear-gradient(#100c14ee,#100c14cc);border:2px solid #120d0a;border-radius:12px;padding:8px 10px 9px;box-shadow:0 4px 14px #0008;color:#fff;user-select:none}
body:not(.owOn) #questPanel{top:14px}
#questPanel:hover{border-color:#ffd36b88}
#questPanel .k{display:flex;align-items:center;gap:5px;font-size:10px;letter-spacing:.18em;color:#ffd36b;font-weight:900}
#questPanel .t{font-family:var(--display);font-size:17px;margin-top:2px;line-height:1.1}
#questPanel .s{font-size:12.5px;line-height:1.35;color:#ece6da;margin-top:4px}
#questPanel .p{height:4px;background:#ffffff1f;border-radius:2px;margin-top:6px;overflow:hidden}
#questPanel .p i{display:block;height:100%;background:#ffd36b;transition:width .3s}
#questPanel .it{display:flex;align-items:center;gap:5px;margin-top:5px;font-size:11px;font-weight:800;color:#9fe0ff}
#questPanel .hint{font-size:10px;color:#a9a39a;margin-top:5px;letter-spacing:.06em}
#questPanel.urgent{border-color:#d0352c;background:linear-gradient(#2a0808ee,#1a0606cc)}
#questPanel.urgent .s{color:#ff6a5a;font-weight:900;font-size:15px;letter-spacing:.04em;animation:qPulse .45s infinite alternate}
#questPanel.flash{animation:qFlash .9s}
@keyframes qPulse{to{color:#fff;text-shadow:0 0 8px #ff3a2a}}
@keyframes qFlash{0%{transform:scale(1);box-shadow:0 0 0 0 #ffd36b}30%{transform:scale(1.04);box-shadow:0 0 18px 2px #ffd36b88}100%{transform:scale(1);box-shadow:0 4px 14px #0008}}
body.qOn.owOn #objective{top:calc(226px + var(--qh,0px))}
body.qOn:not(.owOn) #objective{top:calc(24px + var(--qh,0px))}
.qlog{display:grid;grid-template-columns:minmax(200px,280px) 1fr;gap:16px;min-height:340px}
.qlog .list{display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow:auto;padding-right:4px}
.qlog .q{display:flex;gap:10px;align-items:center;padding:10px 12px;cursor:pointer}
.qlog .q.sel{outline:2px solid #ffd36b}
.qlog .q.done{opacity:.5}
.qlog .q b{display:block;font-size:14px}
.qlog .q small{display:block;font-size:11.5px;color:#b9b2a6;margin-top:2px}
.qlog .det h3{font-family:var(--display);font-size:26px;margin:0;font-weight:400}
.qlog .det .giver{font-size:12px;color:#ffd36b;letter-spacing:.1em;text-transform:uppercase;margin-top:2px}
.qlog .det p{font-size:14px;line-height:1.5;color:#e6dfd2;max-width:520px}
.qlog .steps{display:flex;flex-direction:column;gap:6px;margin:10px 0 14px}
.qlog .steps div{display:flex;gap:8px;align-items:center;font-size:14px}
.qlog .steps .off{color:#8c857a}
.qlog .rw{display:flex;flex-wrap:wrap;gap:10px}
.qlog .rw div{display:flex;align-items:center;gap:8px;padding:10px 14px;font-weight:900;font-size:15px;color:#ffe9b8}
.qlog .rw.lost div{text-decoration:line-through;opacity:.55}
.qlog .cap2{font-size:11px;letter-spacing:.18em;color:#a9a39a;font-weight:900;margin:12px 0 6px}
`,
  init() {
    if (this.el) return;
    document.head.append(h('style', {}, this.css));
    this.el = h('div', { id: 'questPanel', hidden: true, title: 'Quest details (J)' });
    this.el.onclick = e => { e.stopPropagation(); Sfx.click(); this.openLog(); };
    document.body.append(this.el);
    addEventListener('keydown', e => { if (e.code === 'KeyJ' && !e.repeat && Game.fps && !UI.menuOpen && this.visible()) { this.openLog(); } });
  },
  visible() { return !this.hidden && Game.fps && !!Save.data && (Game.state === 'open' || !!this.story) && (this.story || this.S.track); },
  flash() { if (!this.el) return; this.el.classList.remove('flash'); void this.el.offsetWidth; this.el.classList.add('flash'); },
  current() {
    if (this.story) return { id: 'story', D: this.story, text: this.story.step || '', urgent: this.story.urgent, items: this.story.items };
    const id = this.S.track; if (!id || this.isDone(id)) return null;
    const D = QUEST_DEFS[id]; if (!D) return null;
    const p = this.S.prog[id] || { step: 0, n: 0 }, st = D.steps[p.step] || D.steps[0];
    return { id, D, text: st.text, n: p.n, of: st.n || 0, unit: st.unit || '', k: (p.step + (st.n ? p.n / st.n : 0)) / D.steps.length };
  },
  draw() {
    this.init();
    const vis = this.visible();
    this.el.hidden = !vis; document.body.classList.toggle('qOn', !!vis);
    if (!vis) return;
    const c = this.current(); if (!c) { this.el.hidden = true; document.body.classList.remove('qOn'); return; }
    const key = [c.id, c.text, c.n, c.urgent, c.items && c.items.join('|')].join('/');
    if (key === this.key) return; this.key = key;
    this.el.innerHTML = '';
    this.el.classList.toggle('urgent', !!c.urgent);
    this.el.append(h('div', { class: 'k' }, Icon.el(c.D.icon || 'scroll', 12, 'currentColor'), c.id === 'story' ? 'STORY QUEST' : 'QUEST'));
    this.el.append(h('div', { class: 't' }, c.D.title), h('div', { class: 's' }, c.text));
    if (c.of) { const pc = Math.round(Math.min(c.n, c.of)); this.el.append(h('div', { class: 's', style: 'font-size:11px;color:#bdb6aa;margin-top:2px' }, `${pc.toLocaleString()}${c.unit ? ' ' + c.unit : ''} / ${c.of.toLocaleString()}${c.unit ? ' ' + c.unit : ''}`)); }
    if (c.k != null) { const bar = h('div', { class: 'p' }, h('i')); bar.firstChild.style.width = Math.round(clamp(c.k, 0, 1) * 100) + '%'; this.el.append(bar); }
    if (c.items && c.items.length) for (const it of c.items) this.el.append(h('div', { class: 'it' }, Icon.el('gun', 13, 'currentColor'), it));
    this.el.append(h('div', { class: 'hint' }, 'Click or press J for rewards'));
    document.body.style.setProperty('--qh', this.el.offsetHeight + 'px');
  },

  /* ---------- the quest log ---------- */
  openLog(sel) {
    const inGame = Game.fps && Player.enabled;
    if ($('#pause') && !$('#pause').hidden) $('#pause').hidden = true;
    const wasPaused = Game.fps && !Player.enabled;
    if (inGame) { Game.suppressPause = true; Player.enabled = false; Input.unlock(); setTimeout(() => { Game.suppressPause = false; }, 300); }
    let pickId = sel || (this.story ? 'story' : this.S.track) || this.nextOpen() || Object.keys(QUEST_DEFS)[0];
    UI.openMenu({
      who: 'Quests', sub: 'Track one to show it under the map', wide: true,
      render: (b, tab, redraw) => {
        const wrap = h('div', { class: 'qlog' }), list = h('div', { class: 'list' }), det = h('div', { class: 'det' });
        wrap.append(list, det); b.append(wrap);
        const row = (id, D, sub, done) => {
          const r = h('div', { class: 'box q' + (id === pickId ? ' sel' : '') + (done ? ' done' : ''), onclick: () => { Sfx.click(); pickId = id; redraw(); } },
            Icon.el(done ? 'check' : D.icon || 'scroll', 20, done ? '#9be08f' : '#ffd36b'), h('div', {}, h('b', {}, D.title), h('small', {}, sub)));
          list.append(r);
        };
        if (this.story) row('story', this.story, this.story.step || '', false);
        const ids = Object.keys(QUEST_DEFS).sort((a, b2) => (this.isDone(a) - this.isDone(b2)) || QUEST_DEFS[a].order - QUEST_DEFS[b2].order);
        for (const id of ids) { const D = QUEST_DEFS[id], done = this.isDone(id); row(id, D, done ? 'Complete' : (D.steps[this.stepOf(id)] || D.steps[0]).text, done); }
        // the detail pane
        const D = this.def(pickId); if (!D) return;
        det.append(h('h3', {}, D.title), h('div', { class: 'giver' }, D.giver || ''));
        if (D.blurb) det.append(h('p', {}, D.blurb));
        det.append(h('div', { class: 'cap2' }, 'STEPS'));
        const steps = h('div', { class: 'steps' }); det.append(steps);
        if (pickId === 'story') {
          for (const s of (D.log || [])) steps.append(h('div', {}, Icon.el('check', 16, '#9be08f', { stroke: 2.8 }), h('span', { class: 'off' }, s)));
          steps.append(h('div', {}, Icon.el('next', 14, '#ffd36b'), h('span', {}, D.step || '')));
        } else {
          const done = this.isDone(pickId), at = this.stepOf(pickId), p = this.S.prog[pickId];
          D.steps.forEach((s, i) => {
            const ok = done || i < at, cur = !done && i === at;
            steps.append(h('div', {}, Icon.el(ok ? 'check' : cur ? 'next' : 'dot', ok ? 16 : 14, ok ? '#9be08f' : cur ? '#ffd36b' : '#6c665c', { stroke: 2.8 }),
              h('span', { class: ok ? 'off' : '' }, s.text + (cur && s.n > 1 ? `  (${Math.round(Math.min(p ? p.n : 0, s.n)).toLocaleString()} / ${s.n.toLocaleString()}${s.unit ? ' ' + s.unit : ''})` : ''))));
          });
        }
        det.append(h('div', { class: 'cap2' }, 'REWARDS'));
        const rw = h('div', { class: 'rw' + (D.lost ? ' lost' : '') });
        for (const r of (D.rewards || [])) rw.append(h('div', { class: 'box' }, Icon.el(r.icon || 'cash', 22, '#ffd36b'), r.text));
        det.append(rw);
        if (D.note) det.append(h('p', { class: 'muted', style: 'font-size:13px;margin-top:10px' }, D.note));
        if (pickId !== 'story' && !this.isDone(pickId)) {
          const tr = this.S.track === pickId;
          det.append(h('button', { class: 'btn' + (tr ? '' : ' gold'), style: 'margin-top:16px', onclick: () => { this.track(tr ? null : pickId); redraw(); } }, tr ? 'Stop tracking' : 'Track this quest'));
        }
      },
      onClose: () => { if ((inGame || wasPaused) && Game.fps) Game.requestControl(); }
    });
  },

  /* ---------- watch the world for side-quest events ---------- */
  _ownN: -1, _t: 0, _drive: 0, _naza: false, _night: false,
  update(dt) {
    this.draw();
    if (!Save.data || typeof OpenWorld === 'undefined' || Game.mode !== OpenWorld) return;
    const P = Player.pos;
    if (OpenWorld.car) { this._drive += OpenWorld.car.speed * dt; if (this._drive >= 10) { this.event('drive', this._drive); this._drive = 0; } }
    if (Player._onCar && Player.onGround && !OpenWorld.car) this.event('carroof');
    if ((this._t -= dt) > 0) return; this._t = 0.5;
    const n = typeof Arsenal !== 'undefined' ? Arsenal.ownedGuns().length : 0;
    if (this._ownN >= 0 && n > this._ownN) this.event('buygun');
    this._ownN = n;
    if (!this._naza && P.x > 272 && P.x < 476 && P.z > -158 && P.z < 123) { this._naza = true; this.event('naza'); UI.toast('NAZA campus', 'gold', 2200); }
    else if (this._naza && P.x < 262) this._naza = false;
    if (typeof Realism !== 'undefined' && Realism.s.dayNight && (Realism.hour >= 20 || Realism.hour < 4)) this.event('night');
  }
};

(function hookQuests() {
  const baseFrame = Game.frame.bind(Game);
  Game.frame = function (dt) { baseFrame(dt); try { Quests.update(dt); } catch (e) { console.error(e); } };
  if (typeof OpenWorld !== 'undefined') {
    const baseEnter = OpenWorld.enterCar;
    if (baseEnter) OpenWorld.enterCar = function (...a) { const r = baseEnter.apply(this, a); if (this.car) Quests.event('car'); return r; };
  }
  if (typeof Arsenal !== 'undefined') {
    const baseCycle = Arsenal.cycle.bind(Arsenal);
    Arsenal.cycle = function (d) { const before = Player.gun && Player.gun.def.id; const r = baseCycle(d); if (Player.gun && Player.gun.def.id !== before) Quests.event('swapgun'); return r; };
  }
})();
