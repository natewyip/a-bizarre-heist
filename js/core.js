'use strict';
/* =========================================================
   core.js — math helpers, renderer, input, audio, textures, UI
   ========================================================= */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const smooth = t => t * t * (3 - 2 * t);
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function dampAngle(a, b, k, dt) { return a + angDiff(a, b) * (1 - Math.exp(-k * dt)); }
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
const $ = (s, root = document) => root.querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return e;
}
const fmtMoney = n => '$' + Math.round(n).toLocaleString('en-US');
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------------- renderer ---------------- */
const R = {
  init() {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.setSize(innerWidth, innerHeight);
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.autoClear = false;
    this.renderer = r;
    $('#stage').appendChild(r.domElement);
    r.domElement.tabIndex = 0;
    this.camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 600);
    this.camera.rotation.order = 'YXZ';
    this.vmScene = new THREE.Scene();
    this.vmCam = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.01, 10);
    this.vmScene.add(this.vmCam);
    this.vmHemi = new THREE.HemisphereLight(0xfff2e0, 0x30302a, 0.9);
    this.vmKey = new THREE.DirectionalLight(0xffffff, 1.4);
    this.vmKey.position.set(0.6, 1.4, 0.8);
    this.vmScene.add(this.vmHemi, this.vmKey);
    this.envTex = makeEnvMap(r);
    this.vmScene.environment = this.envTex;
    this.scene = new THREE.Scene();
    this.vmOn = false;
    addEventListener('resize', () => this.resize());
  },
  resize() {
    const w = innerWidth, hh = innerHeight;
    this.camera.aspect = w / hh; this.camera.updateProjectionMatrix();
    this.vmCam.aspect = w / hh; this.vmCam.updateProjectionMatrix();
    this.renderer.setSize(w, hh);
    if (Game && Game.onResize) Game.onResize();
  },
  render() {
    const r = this.renderer;
    r.clear();
    r.render(this.scene, this.camera);
    if (this.vmOn) { r.clearDepth(); r.render(this.vmScene, this.vmCam); }
  },
  setFov(f) { this.camera.fov = f; this.camera.updateProjectionMatrix(); }
};

function makeEnvMap(renderer) {
  const s = new THREE.Scene();
  const bm = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 14), bm(new THREE.Color(0.16, 0.15, 0.14)));
  s.add(room);
  const lightBox = (w, hh, d, x, y, z, col) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial({ color: col }));
    m.position.set(x, y, z); s.add(m);
  };
  lightBox(6, 0.1, 3, 0, 3.9, 0, new THREE.Color(5, 4.8, 4.5));
  lightBox(0.1, 2.5, 4, -6.9, 1, 0, new THREE.Color(1.2, 1.5, 2.4));
  lightBox(0.1, 2, 3, 6.9, 0.5, 2, new THREE.Color(2.6, 1.8, 1.1));
  lightBox(4, 2, 0.1, 0, 0.5, -6.9, new THREE.Color(0.8, 0.8, 0.9));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.05, 0.05) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3.9; s.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return tex;
}

/* ---------------- procedural textures ---------------- */
const Tex = {
  make(w, hh, draw, opts = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const g = c.getContext('2d');
    draw(g, w, hh);
    const t = new THREE.CanvasTexture(c);
    if (!opts.linear) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    if (opts.repeat !== false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.canvas = c;
    return t;
  },
  rep(t, x, y) { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); return c; },
  speckle(g, w, hh, n, cols, smin, smax, alpha = 1) {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = alpha * Math.random();
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      const s = rand(smin, smax);
      g.fillRect(Math.random() * w, Math.random() * hh, s, s);
    }
    g.globalAlpha = 1;
  },
  _c: {},
  get(name) { return this._c[name] || (this._c[name] = this['_' + name]()); },
  _concrete() {
    return this.make(512, 512, (g, w, hh) => {
      g.fillStyle = '#7d7a75'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * w, y = Math.random() * hh, r = rand(30, 120);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const d = Math.random() < 0.5;
        gr.addColorStop(0, d ? 'rgba(40,38,35,.18)' : 'rgba(200,196,188,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      this.speckle(g, w, hh, 9000, ['#5c5955', '#a19d96', '#6d6a65'], 1, 2.5, 0.6);
      g.strokeStyle = 'rgba(40,38,36,.35)'; g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, hh - 2);
    });
  },
  _concreteRough() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 7; i++) {
        const x = Math.random() * w, y = Math.random() * hh, r = rand(25, 70);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(20,20,20,.95)'); gr.addColorStop(0.7, 'rgba(30,30,30,.7)'); gr.addColorStop(1, 'rgba(216,216,216,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * rand(0.4, 0.8), Math.random() * 3, 0, TAU); g.fill();
      }
      this.speckle(g, w, hh, 2000, ['#bbb', '#fff', '#999'], 1, 2, 0.5);
    }, { linear: true });
  },
  _asphalt() {
    return this.make(512, 512, (g, w, hh) => {
      g.fillStyle = '#3a3a3c'; g.fillRect(0, 0, w, hh);
      this.speckle(g, w, hh, 16000, ['#222', '#555', '#2c2c2e', '#6a6a6a'], 1, 2.2, 0.8);
      g.strokeStyle = 'rgba(20,20,20,.5)'; g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * hh; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(-30, 30); y += rand(-30, 30); g.lineTo(x, y); } g.stroke(); }
    });
  },
  _sidewalk() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#a7a39a'; g.fillRect(0, 0, w, hh);
      this.speckle(g, w, hh, 5000, ['#8d897f', '#bdb9b0'], 1, 2, 0.6);
      g.strokeStyle = '#6e6b64'; g.lineWidth = 3; g.strokeRect(0, 0, w, hh);
    });
  },
  _wood() {
    return this.make(512, 512, (g, w, hh) => {
      const pw = 64;
      for (let x = 0; x < w; x += pw) {
        const base = pick(['#6b4a2e', '#5e3f26', '#734f31', '#654428']);
        g.fillStyle = base; g.fillRect(x, 0, pw, hh);
        for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(30,18,8,${rand(0.05, 0.25)})`; g.lineWidth = rand(0.5, 2); g.beginPath(); const yy = Math.random() * hh; g.moveTo(x, yy); g.bezierCurveTo(x + pw * 0.3, yy + rand(-6, 6), x + pw * 0.6, yy + rand(-6, 6), x + pw, yy + rand(-4, 4)); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 0, 2, hh);
        const cut = Math.random() * hh; g.fillRect(x, cut, pw, 2);
      }
    });
  },
  _tableWood() {
    return this.make(512, 256, (g, w, hh) => {
      g.fillStyle = '#4a2c18'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 120; i++) { g.strokeStyle = `rgba(${pick(['20,10,4', '110,70,40'])},${rand(0.08, 0.3)})`; g.lineWidth = rand(0.5, 2.5); g.beginPath(); const y = Math.random() * hh; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rand(-10, 10), w * 0.7, y + rand(-10, 10), w, y + rand(-8, 8)); g.stroke(); }
      g.fillStyle = 'rgba(255,220,180,.05)'; g.fillRect(0, 0, w, hh * 0.4);
    });
  },
  _wallpaper() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#2f3d33'; g.fillRect(0, 0, w, hh);
      g.fillStyle = '#273329';
      for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, hh);
      g.fillStyle = 'rgba(210,190,140,.12)';
      for (let y = 16; y < hh; y += 64) for (let x = 22; x < w; x += 32) { g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.fill(); }
      this.speckle(g, w, hh, 1500, ['#1a221c', '#4a5a4e'], 1, 3, 0.4);
      for (let i = 0; i < 3; i++) { const x = Math.random() * w, y = Math.random() * hh; g.fillStyle = 'rgba(90,80,60,.35)'; g.beginPath(); g.ellipse(x, y, rand(10, 30), rand(20, 50), 0, 0, TAU); g.fill(); }
    });
  },
  _block() {
    return this.make(512, 512, (g, w, hh) => {
      g.fillStyle = '#5d5c58'; g.fillRect(0, 0, w, hh);
      const bw = 128, bh = 64;
      for (let y = 0; y < hh; y += bh) for (let x = ((y / bh) % 2) * (bw / 2) - bw; x < w; x += bw) {
        g.fillStyle = `rgb(${88 + rand(-8, 8)},${87 + rand(-8, 8)},${83 + rand(-8, 8)})`;
        g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      }
      this.speckle(g, w, hh, 8000, ['#44433f', '#7a7974'], 1, 2, 0.6);
      for (let i = 0; i < 6; i++) { const x = Math.random() * w; const gr = g.createLinearGradient(x, 0, x, hh); gr.addColorStop(0, 'rgba(30,40,30,.0)'); gr.addColorStop(0.6, 'rgba(30,40,30,.25)'); gr.addColorStop(1, 'rgba(20,30,20,.45)'); g.fillStyle = gr; g.fillRect(x, hh * rand(0.2, 0.6), rand(8, 30), hh); }
    });
  },
  _brick() {
    return this.make(512, 512, (g, w, hh) => {
      g.fillStyle = '#6f6a63'; g.fillRect(0, 0, w, hh);
      const bw = 64, bh = 28;
      for (let y = 0; y < hh; y += bh) for (let x = ((y / bh) % 2) * (bw / 2) - bw; x < w; x += bw) {
        g.fillStyle = `rgb(${140 + rand(-20, 20)},${70 + rand(-12, 12)},${52 + rand(-10, 10)})`;
        g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
      this.speckle(g, w, hh, 5000, ['#5a2a1d', '#b3735a'], 1, 2, 0.5);
    });
  },
  _metal() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#6c6f73'; g.fillRect(0, 0, w, hh);
      for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#55585c'); gr.addColorStop(0.5, '#8d9095'); gr.addColorStop(1, '#55585c'); g.fillStyle = gr; g.fillRect(x, 0, 16, hh); }
      this.speckle(g, w, hh, 2000, ['#3a3c3f', '#9a9da1', '#6b4a2e'], 1, 3, 0.4);
    });
  },
  _tiles() {
    return this.make(256, 256, (g, w, hh) => {
      const s = 64;
      for (let y = 0; y < hh; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = ((x + y) / s) % 2 ? '#d9d4c9' : '#2a2a2e'; g.fillRect(x, y, s, s); }
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2;
      for (let i = 0; i <= w; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, hh); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
      this.speckle(g, w, hh, 1500, ['#000', '#fff'], 1, 2, 0.15);
    });
  },
  _bathTile() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#3d4f4a'; g.fillRect(0, 0, w, hh);
      const s = 32;
      for (let y = 0; y < hh; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = `rgb(${150 + rand(-12, 12)},${178 + rand(-12, 12)},${168 + rand(-10, 10)})`; g.fillRect(x + 1.5, y + 1.5, s - 3, s - 3); }
      for (let i = 0; i < 10; i++) { const x = Math.random() * w; const gr = g.createLinearGradient(0, hh * 0.3, 0, hh); gr.addColorStop(0, 'rgba(90,70,30,0)'); gr.addColorStop(1, 'rgba(90,70,30,.35)'); g.fillStyle = gr; g.fillRect(x, hh * 0.3, rand(3, 10), hh); }
    });
  },
  _marble() {
    return this.make(512, 512, (g, w, hh) => {
      g.fillStyle = '#e9e5de'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(110,100,95,${rand(0.08, 0.3)})`; g.lineWidth = rand(0.5, 3); g.beginPath(); let x = Math.random() * w, y = Math.random() * hh; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rand(-60, 60); y += rand(-20, 60); g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.strokeRect(0, 0, w, hh);
    });
  },
  _carpet() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#6b1f2a'; g.fillRect(0, 0, w, hh);
      g.strokeStyle = 'rgba(230,185,95,.35)'; g.lineWidth = 3;
      for (let i = -w; i < w * 2; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + hh, hh); g.stroke(); g.beginPath(); g.moveTo(i + hh, 0); g.lineTo(i, hh); g.stroke(); }
      this.speckle(g, w, hh, 6000, ['#4a121b', '#8a2a38'], 1, 2, 0.6);
    });
  },
  _corrugated() {
    return this.make(256, 256, (g, w, hh) => {
      for (let y = 0; y < hh; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#5a5f63'); gr.addColorStop(0.5, '#8e9396'); gr.addColorStop(1, '#4a4e52'); g.fillStyle = gr; g.fillRect(0, y, w, 16); }
      this.speckle(g, w, hh, 2500, ['#6b4a2e', '#3a3a3a', '#a07a50'], 1, 4, 0.35);
    });
  },
  _grip() {
    return this.make(128, 128, (g, w, hh) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff'; g.fillRect(Math.random() * w, Math.random() * hh, 1.5, 1.5); }
    }, { linear: true });
  },
  _ceiling() {
    return this.make(256, 256, (g, w, hh) => {
      g.fillStyle = '#c9c6bf'; g.fillRect(0, 0, w, hh);
      this.speckle(g, w, hh, 4000, ['#a9a69f', '#e0ddd6'], 1, 2, 0.6);
      g.strokeStyle = '#8f8c86'; g.lineWidth = 4; g.strokeRect(0, 0, w, hh);
    });
  },
  label(text, opts = {}) {
    const fs = opts.size || 64, font = `${opts.weight || 900} ${fs}px ${opts.font || "'Nunito', sans-serif"}`;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = font;
    const tw = Math.ceil(g.measureText(text).width) + (opts.pad || 24) * 2;
    c.width = opts.w || tw; c.height = opts.h || Math.ceil(fs * 1.5);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (opts.bg) { g.fillStyle = opts.bg; g.fillRect(0, 0, c.width, c.height); }
    if (opts.glow) { g.shadowColor = opts.glow; g.shadowBlur = fs * 0.35; }
    if (opts.stroke) { g.lineWidth = opts.strokeW || fs * 0.12; g.strokeStyle = opts.stroke; g.strokeText(text, c.width / 2, c.height / 2); }
    g.fillStyle = opts.color || '#fff'; g.fillText(text, c.width / 2, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    t.aspect = c.width / c.height;
    return t;
  }
};

function makeSprite(text, opts = {}) {
  const t = Tex.label(text, opts);
  const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: opts.depthTest !== false });
  const s = new THREE.Sprite(m);
  const hgt = opts.height || 0.3;
  s.scale.set(hgt * t.aspect, hgt, 1);
  if (opts.renderOrder) s.renderOrder = opts.renderOrder;
  return s;
}

/* ---------------- input ---------------- */
const Input = {
  keys: {}, down: {}, mouse: { dx: 0, dy: 0, l: false, r: false, lDown: false, x: 0, y: 0, clickX: 0, clickY: 0 },
  locked: false, wantLock: false, onLockChange: null,
  init(canvas) {
    this.canvas = canvas;
    const typing = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); };
    addEventListener('keydown', e => {
      if (typing(e)) return;
      if (!this.keys[e.code]) this.down[e.code] = true;
      this.keys[e.code] = true;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && Game.fps) e.preventDefault();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.mouse.l = this.mouse.r = false; });
    addEventListener('mousemove', e => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      if (this.locked || (this.mouse.r && Game.fps)) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; }
    });
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) { this.mouse.l = true; this.mouse.lDown = true; this.mouse.clickX = e.clientX; this.mouse.clickY = e.clientY; }
      if (e.button === 2) this.mouse.r = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  },
  lock() {
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  },
  unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } },
  pressed(code) { return !!this.down[code]; },
  held(code) { return !!this.keys[code]; },
  endFrame() { this.down = {}; this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.lDown = false; }
};

/* ---------------- audio (all synthesized) ---------------- */
const Sfx = {
  ctx: null, master: null, vol: 0.6, noiseBuf: null, ambient: [],
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = this.vol;
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  now() { return this.ctx.currentTime; },
  env(node, t, a, peak, dec) { const g = node.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  noise(o) {
    if (!this.ctx) return;
    const t = this.now() + (o.delay || 0);
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = this.ctx.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.value = o.freq || 2000; f.Q.value = o.q || 0.7;
    if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + (o.dur || 0.2));
    const g = this.ctx.createGain();
    this.env(g, t, o.attack || 0.002, o.gain || 0.5, o.dur || 0.2);
    src.connect(f); f.connect(g); g.connect(o.out || this.master);
    src.start(t, Math.random() * 0.5); src.stop(t + (o.attack || 0.002) + (o.dur || 0.2) + 0.05);
  },
  tone(o) {
    if (!this.ctx) return;
    const t = this.now() + (o.delay || 0);
    const osc = this.ctx.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.freq || 440, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.dur || 0.2));
    const g = this.ctx.createGain();
    this.env(g, t, o.attack || 0.003, o.gain || 0.3, o.dur || 0.2);
    osc.connect(g); g.connect(o.out || this.master);
    osc.start(t); osc.stop(t + (o.attack || 0.003) + (o.dur || 0.2) + 0.05);
  },
  distGain(pos) {
    if (!pos) return 1;
    const d = R.camera.position.distanceTo(pos);
    return clamp(1 / (1 + d * 0.12), 0.05, 1);
  },
  shot(kind = 'pistol', pos) {
    const k = this.distGain(pos);
    if (kind === 'revolver') {
      this.noise({ type: 'lowpass', freq: 2600, sweep: 300, gain: 0.95 * k, dur: 0.32 });
      this.tone({ freq: 95, to: 35, gain: 0.8 * k, dur: 0.22, type: 'sine' });
      this.noise({ type: 'highpass', freq: 5000, gain: 0.25 * k, dur: 0.05 });
    } else if (kind === 'smg') {
      this.noise({ type: 'lowpass', freq: 3800, sweep: 600, gain: 0.55 * k, dur: 0.1 });
      this.tone({ freq: 140, to: 60, gain: 0.4 * k, dur: 0.07 });
    } else if (kind === 'shotgun') {
      this.noise({ type: 'lowpass', freq: 1800, sweep: 200, gain: 1 * k, dur: 0.4 });
      this.tone({ freq: 70, to: 30, gain: 0.9 * k, dur: 0.3 });
    } else {
      this.noise({ type: 'lowpass', freq: 3200, sweep: 400, gain: 0.75 * k, dur: 0.18 });
      this.tone({ freq: 120, to: 45, gain: 0.6 * k, dur: 0.12 });
      this.noise({ type: 'highpass', freq: 6000, gain: 0.2 * k, dur: 0.03 });
    }
  },
  click() { this.tone({ freq: 1800, to: 1200, type: 'square', gain: 0.06, dur: 0.03 }); },
  hover() { this.tone({ freq: 900, type: 'triangle', gain: 0.03, dur: 0.03 }); },
  empty() { this.tone({ freq: 2400, type: 'square', gain: 0.05, dur: 0.02 }); },
  reload() { this.noise({ type: 'bandpass', freq: 2400, q: 3, gain: 0.3, dur: 0.05 }); this.noise({ type: 'bandpass', freq: 1500, q: 3, gain: 0.35, dur: 0.06, delay: 0.55 }); this.tone({ freq: 700, type: 'square', gain: 0.05, dur: 0.03, delay: 0.9 }); },
  hit(kill) { this.tone({ freq: kill ? 900 : 1600, type: 'square', gain: 0.07, dur: 0.04 }); if (kill) this.tone({ freq: 600, type: 'square', gain: 0.06, dur: 0.06, delay: 0.05 }); },
  flesh(pos) { const k = this.distGain(pos); this.noise({ type: 'lowpass', freq: 700, gain: 0.35 * k, dur: 0.08 }); },
  punch(pos) { const k = this.distGain(pos); this.noise({ type: 'lowpass', freq: 500, gain: 0.7 * k, dur: 0.1 }); this.tone({ freq: 80, to: 40, gain: 0.5 * k, dur: 0.1 }); },
  hurt() { this.noise({ type: 'lowpass', freq: 400, gain: 0.6, dur: 0.15 }); this.tone({ freq: 160, to: 80, type: 'sawtooth', gain: 0.08, dur: 0.15 }); },
  ric(pos) { const k = this.distGain(pos); this.tone({ freq: rand(2000, 3500), to: rand(800, 1400), type: 'sine', gain: 0.05 * k, dur: 0.12 }); },
  glass(pos) {
    const k = this.distGain(pos);
    this.noise({ type: 'highpass', freq: 3000, gain: 0.6 * k, dur: 0.35 });
    for (let i = 0; i < 9; i++) this.tone({ freq: rand(2400, 7000), type: 'sine', gain: rand(0.04, 0.12) * k, dur: rand(0.05, 0.25), delay: rand(0, 0.35) });
  },
  blip(pitch = 520) { this.tone({ freq: pitch * rand(0.94, 1.06), type: 'triangle', gain: 0.05, dur: 0.04 }); },
  whoosh() { this.noise({ type: 'bandpass', freq: 400, sweep: 2600, q: 1.2, gain: 0.5, dur: 0.35 }); },
  standSummon() { this.whoosh(); this.tone({ freq: 220, to: 660, type: 'sawtooth', gain: 0.06, dur: 0.3 }); this.tone({ freq: 330, to: 990, type: 'triangle', gain: 0.06, dur: 0.35, delay: 0.05 }); },
  boom(pos) { const k = this.distGain(pos); this.noise({ type: 'lowpass', freq: 900, sweep: 120, gain: 1.2 * k, dur: 0.9 }); this.tone({ freq: 60, to: 25, gain: 1 * k, dur: 0.6 }); },
  cash() { [0, 0.07, 0.14, 0.21].forEach((d, i) => this.tone({ freq: [880, 1108, 1318, 1760][i], type: 'triangle', gain: 0.08, dur: 0.15, delay: d })); },
  buy() { this.cash(); this.noise({ type: 'bandpass', freq: 3000, q: 2, gain: 0.15, dur: 0.1 }); },
  deny() { this.tone({ freq: 200, type: 'square', gain: 0.06, dur: 0.12 }); this.tone({ freq: 150, type: 'square', gain: 0.06, dur: 0.15, delay: 0.12 }); },
  step() { this.noise({ type: 'lowpass', freq: 260, gain: 0.12, dur: 0.06 }); },
  land() { this.noise({ type: 'lowpass', freq: 220, gain: 0.3, dur: 0.1 }); },
  drill: null,
  drillOn(on) {
    if (!this.ctx) return;
    if (on && !this.drill) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 95;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 13; const lg = this.ctx.createGain(); lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const g = this.ctx.createGain(); g.gain.value = 0.05;
      o.connect(f); f.connect(g); g.connect(this.master); o.start(); lfo.start();
      this.drill = { o, lfo, g };
    } else if (!on && this.drill) { try { this.drill.o.stop(); this.drill.lfo.stop(); } catch (e) { } this.drill = null; }
  },
  alarm: null,
  alarmOn(on) {
    if (!this.ctx) return;
    if (on && !this.alarm) {
      const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = 700;
      const lfo = this.ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 0.9; const lg = this.ctx.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(o.frequency);
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1;
      const g = this.ctx.createGain(); g.gain.value = 0.022;
      o.connect(f); f.connect(g); g.connect(this.master); o.start(); lfo.start();
      this.alarm = { o, lfo };
    } else if (!on && this.alarm) { try { this.alarm.o.stop(); this.alarm.lfo.stop(); } catch (e) { } this.alarm = null; }
  },
  amb: null,
  ambience(kind) {
    if (!this.ctx) return;
    if (this.amb) { this.amb.stop(); this.amb = null; }
    if (!kind) return;
    const nodes = [];
    const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.master);
    g.gain.linearRampToValueAtTime(1, this.now() + 1.5);
    const hum = this.ctx.createOscillator(); hum.frequency.value = kind === 'garage' ? 60 : 50;
    const hg = this.ctx.createGain(); hg.gain.value = kind === 'garage' ? 0.025 : 0.015; hum.connect(hg); hg.connect(g); hum.start(); nodes.push(hum);
    const buzz = this.ctx.createOscillator(); buzz.type = 'sawtooth'; buzz.frequency.value = 120;
    const bf = this.ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 2400; bf.Q.value = 8;
    const bg = this.ctx.createGain(); bg.gain.value = kind === 'garage' ? 0.004 : 0.002; buzz.connect(bf); bf.connect(bg); bg.connect(g); buzz.start(); nodes.push(buzz);
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const nf = this.ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = kind === 'outdoor' ? 700 : 300;
    const ng = this.ctx.createGain(); ng.gain.value = kind === 'outdoor' ? 0.05 : 0.02; src.connect(nf); nf.connect(ng); ng.connect(g); src.start(); nodes.push(src);
    let alive = true;
    const drip = () => {
      if (!alive) return;
      if (kind === 'garage') this.tone({ freq: rand(900, 1500), to: rand(1800, 2600), type: 'sine', gain: 0.035, dur: 0.08, out: g });
      setTimeout(drip, rand(700, 2600));
    };
    if (kind === 'garage') setTimeout(drip, 800);
    this.amb = { stop: () => { alive = false; const t = this.now(); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.5); setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch (e) { } }), 600); } };
  }
};

/* ---------------- UI ---------------- */
const UI = {
  /* ---- fade / eyes ---- */
  fade(on, ms = 600) {
    const f = $('#fade'); f.style.transition = `opacity ${ms}ms`; f.style.opacity = on ? 1 : 0;
    return wait(ms);
  },
  eyeVal: 0,
  eyes(target, ms) {
    const el = $('#eyes'), stage = $('#stage');
    const from = this.eyeVal, t0 = performance.now();
    return new Promise(res => {
      const step = () => {
        const t = clamp((performance.now() - t0) / ms, 0, 1);
        const v = lerp(from, target, smooth(t));
        this.eyeVal = v;
        el.style.setProperty('--open', v.toFixed(4));
        stage.style.filter = v < 0.999 ? `blur(${((1 - v) * 7).toFixed(2)}px) brightness(${(0.55 + v * 0.45).toFixed(3)})` : '';
        if (t < 1) requestAnimationFrame(step); else res();
      };
      step();
    });
  },
  eyesSet(v) { this.eyeVal = v; $('#eyes').style.setProperty('--open', v); $('#stage').style.filter = v < 0.999 ? `blur(${((1 - v) * 7).toFixed(2)}px)` : ''; },

  /* ---- dialog with typewriter ---- */
  dlg: {
    typing: false, full: '', shown: 0, timer: 0, onAdvance: null, typeRes: null, visible: false,
    init() {
      this.el = $('#dlg'); this.nameEl = $('.dlg-name', this.el); this.textEl = $('.dlg-text', this.el); this.hintEl = $('.dlg-hint', this.el);
      this.el.addEventListener('click', e => { e.stopPropagation(); this.advance(); });
      addEventListener('keydown', e => {
        if (e.code === 'KeyE' && this.visible && !(e.target && e.target.tagName === 'INPUT')) this.advance();
      });
    },
    show(name) { this.visible = true; this.el.hidden = false; this.nameEl.textContent = name || ''; },
    hide() { this.visible = false; this.el.hidden = true; this.typing = false; clearInterval(this.timer); this.onAdvance = null; },
    type(name, text, opts = {}) {
      this.show(name);
      clearInterval(this.timer);
      this.full = text; this.shown = 0; this.typing = true;
      this.textEl.textContent = '';
      this.hintEl.hidden = true;
      const cps = opts.cps || 38, pitch = opts.pitch || 520;
      return new Promise(res => {
        this.typeRes = res;
        this.timer = setInterval(() => {
          this.shown++;
          this.textEl.textContent = this.full.slice(0, this.shown);
          const ch = this.full[this.shown - 1];
          if (ch && ch !== ' ' && this.shown % 2 === 0) Sfx.blip(pitch);
          if (this.shown >= this.full.length) this.finish();
        }, 1000 / cps);
      });
    },
    finish() {
      clearInterval(this.timer);
      this.typing = false;
      this.textEl.textContent = this.full;
      const r = this.typeRes; this.typeRes = null;
      if (r) r();
    },
    advance() {
      if (!this.visible) return;
      if (this.typing) { this.finish(); return; }
      if (this.onAdvance) { const f = this.onAdvance; this.onAdvance = null; this.hintEl.hidden = true; Sfx.click(); f(); }
    },
    /* say: types the line; resolves when the player advances (E / click) unless opts.auto (ms) or opts.noWait */
    async say(name, text, opts = {}) {
      await this.type(name, text, opts);
      if (opts.noWait) return;
      if (opts.auto != null) { await wait(opts.auto); return; }
      this.hintEl.hidden = false;
      await new Promise(res => { this.onAdvance = res; });
    }
  },

  /* ---- prompt (username etc.) ---- */
  ALT: { alt: true }, // what prompt() resolves with when its `alt` button is pressed
  prompt({ title, label, placeholder = '', max = 16, validate, okText = 'Confirm', password = false, cancel = false, alt = null }) {
    const box = $('#promptBox');
    box.innerHTML = '';
    const input = h('input', { id: 'promptInput', type: password ? 'password' : 'text', maxlength: max, placeholder, autocomplete: password ? 'off' : 'off', spellcheck: 'false' });
    const err = h('div', { class: 'err' });
    const ok = h('button', { class: 'btn gold' }, okText);
    const no = cancel ? h('button', { class: 'btn' }, 'Cancel') : null;
    const other = alt ? h('button', { class: 'btn', style: 'margin-right:auto' }, alt) : null;
    box.append(...[h('div', { class: 'cap' }, title || ''), h('div', { class: 'rule' }), label ? h('div', { class: 'muted', style: 'font-size:13px' }, label) : null, input, err, h('div', { class: 'row' }, other, no, ok)].filter(Boolean));
    box.hidden = false;
    setTimeout(() => input.focus(), 50);
    return new Promise(res => {
      const submit = () => {
        const v = password ? input.value : input.value.trim();
        const e = validate ? validate(v) : null;
        if (e) { err.textContent = e; Sfx.deny(); return; }
        Sfx.click(); box.hidden = true; res(v);
      };
      const close = () => { Sfx.click(); box.hidden = true; res(null); };
      ok.onclick = submit;
      if (no) no.onclick = close;
      if (other) other.onclick = () => { Sfx.click(); box.hidden = true; res(UI.ALT); };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); else if (e.key === 'Escape' && cancel) close(); e.stopPropagation(); });
    });
  },

  /* ---- toasts / banner / objective ---- */
  toast(text, cls = '', ms = 3200) {
    const t = h('div', { class: 'box toast ' + cls }, text);
    $('#toasts').append(t);
    const all = $('#toasts').children; if (all.length > 4) all[0].remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
  },
  banner(text, sub = '') {
    const b = $('#banner');
    b.innerHTML = ''; b.append(document.createTextNode(text)); if (sub) b.append(h('span', { class: 's' }, sub));
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  objective(text, prog) {
    const o = $('#objective');
    if (!text) { o.hidden = true; return; }
    o.hidden = false; o.classList.remove('done');
    $('#objText').textContent = text; $('#objProg').textContent = prog || '';
  },
  objectiveProg(p) { $('#objProg').textContent = p || ''; },
  objectiveDone() { $('#objective').classList.add('done'); Sfx.tone({ freq: 660, type: 'triangle', gain: 0.07, dur: 0.1 }); Sfx.tone({ freq: 990, type: 'triangle', gain: 0.07, dur: 0.18, delay: 0.09 }); },

  /* ---- generic menu window ---- */
  openMenu({ who, sub, quote, tabs, tab, render, onClose, wide }) {
    const m = $('#menu');
    m.innerHTML = '';
    const win = h('div', { class: 'win box' });
    if (wide) win.style.width = 'min(1100px,100%)';
    const close = h('button', { class: 'btn x', 'aria-label': 'Close' }, 'Close ', Icon.el('x', 14, 'currentColor', { stroke: 2.8 }));
    const head = h('div', { class: 'head' }, h('div', {}, h('div', { class: 'who' }, who), sub ? h('div', { class: 'sub' }, sub) : null), close);
    win.append(head);
    if (quote) win.append(h('div', { class: 'quote' }, '“' + quote + '”'));
    win.append(h('div', { class: 'rule' }));
    let tabBar = null; const body = h('div', { class: 'body' });
    const state = { tab: tab || (tabs && tabs[0].id) };
    const draw = () => { body.innerHTML = ''; render(body, state.tab, draw); if (tabBar) [...tabBar.children].forEach(b => b.classList.toggle('sel', b.dataset.id === state.tab)); };
    if (tabs) {
      tabBar = h('div', { class: 'tabs' }, tabs.map(t => h('button', { class: 'btn', 'data-id': t.id, onclick: () => { Sfx.click(); state.tab = t.id; draw(); } }, t.label)));
      win.append(tabBar);
    }
    win.append(body);
    m.append(win);
    m.hidden = false;
    const doClose = () => { m.hidden = true; m.innerHTML = ''; this.menuOpen = null; if (onClose) onClose(); };
    close.onclick = () => { Sfx.click(); doClose(); };
    m.onclick = e => { if (e.target === m) doClose(); };
    this.menuOpen = { redraw: draw, close: doClose, state };
    draw();
    return this.menuOpen;
  },
  closeMenu() { if (this.menuOpen) this.menuOpen.close(); },
  menuOpen: null,

  /* ---- item tooltip in the image-2 layout ---- */
  itemTip(def, extra) {
    const tip = h('div', { class: 'box tip' });
    tip.append(h('div', { class: 'nm' }, def.name));
    tip.append(h('div', { class: 'rule' }));
    tip.append(h('div', { class: 'kv' },
      h('div', {}, 'Slot'), h('div', {}, def.slot || '—'),
      h('div', {}, 'Type'), h('div', {}, def.type || '—'),
      h('div', {}, 'Stack limit'), h('div', {}, String(def.stack || 1))));
    tip.append(h('div', { class: 'rule' }));
    tip.append(h('div', { class: 'cap' }, 'Description'));
    tip.append(h('div', {}, def.desc || ''));
    if (def.odds && typeof arrowOddsEl === 'function') { tip.append(h('div', { class: 'rule' })); tip.append(arrowOddsEl(def)); }
    if (extra) { tip.append(h('div', { class: 'rule' })); tip.append(extra); }
    return tip;
  }
};
