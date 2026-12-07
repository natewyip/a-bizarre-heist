'use strict';
/* =========================================================
   mask.js — the heist mask editor (draw or upload a design)
   ========================================================= */
/* paint the player's mask (cut to its shape, with eye holes) into an icon canvas */
function maskIconInto(c) {
  const paint = src => {
    const g = c.getContext('2d'), w = c.width, hh = c.height, s = Math.min(w, hh) * 0.92;
    g.clearRect(0, 0, w, hh);
    const t = maskTextureFrom(src); g.drawImage(t.image, (w - s) / 2, (hh - s) / 2, s, s); t.dispose();
  };
  paint(null);
  const url = Save.data.maskImg;
  if (url) { const img = new Image(); img.onload = () => paint(img); img.src = url; }
}
const MaskEd = {
  S: 512,
  open(onDone) {
    if (this.isOpen) return;
    this.isOpen = true; this.onDone = onDone || null;
    const el = $('#maskEd'); el.innerHTML = ''; el.hidden = false;
    Input.unlock && Input.unlock();
    const S = this.S;
    this.tool = 'pen'; this.size = 10; this.fillShapes = false;
    this.hsv = [0, 0.85, 0.85]; this.undoStack = []; this.dirty = false;
    // canvases: the design, a stroke/shape layer, and the guide (outline + eye holes) on top
    const draw = this.draw = document.createElement('canvas'); draw.width = draw.height = S;
    const temp = this.temp = document.createElement('canvas'); temp.width = temp.height = S;
    const guide = document.createElement('canvas'); guide.width = guide.height = S; guide.className = 'guide';
    this.g = draw.getContext('2d', { willReadFrequently: true }); this.tg = temp.getContext('2d');
    maskGuide(guide.getContext('2d'), S);
    this.g.drawImage(blankMaskCanvas(S), 0, 0);
    if (Save.data.maskImg) { const img = new Image(); img.onload = () => { this.g.drawImage(img, 0, 0, S, S); this.refresh(); }; img.src = Save.data.maskImg; }
    this.blankPat = this.g.createPattern(blankMaskCanvas(S), 'no-repeat');
    const wrap = h('div', { class: 'canvasWrap' }); wrap.append(draw, temp, guide);
    this.bindCanvas(temp);
    // tools
    const TOOLS = [['pen', 'pen', 'Pen'], ['pencil', 'pencil', 'Pencil'], ['marker', 'marker', 'Highlighter'], ['eraser', 'eraser', 'Eraser'], ['rect', 'rect', 'Square'], ['ellipse', 'ellipse', 'Circle'], ['fill', 'bucket', 'Fill'], ['pick', 'drop', 'Pick color']];
    const toolBtns = {};
    const tools = h('div', { class: 'tools' }, ...TOOLS.map(([k, ic, n]) => (toolBtns[k] = h('button', { class: 'btn' + (k === this.tool ? ' sel' : ''), onclick: () => { Sfx.click(); this.tool = k; for (const b in toolBtns) toolBtns[b].classList.toggle('sel', b === k); } }, Icon.el(ic, 15, 'currentColor', { style: 'vertical-align:-0.2em;display:inline-block;margin-right:6px' }), n))));
    const fillT = h('button', { class: 'btn', style: 'grid-column:1/-1', onclick: () => { this.fillShapes = !this.fillShapes; fillT.classList.toggle('sel', this.fillShapes); fillT.textContent = this.fillShapes ? 'Shapes: filled' : 'Shapes: outline'; } }, 'Shapes: outline');
    tools.append(fillT);
    const sizeIn = h('input', { type: 'range', min: 1, max: 60, value: this.size, oninput: e => { this.size = +e.target.value; sizeV.textContent = this.size; } });
    const sizeV = h('span', { style: 'width:22px;text-align:right' }, String(this.size));
    const left = h('div', { class: 'side' }, h('div', { class: 'cap' }, 'Tools'), tools, h('label', {}, 'Size', sizeIn, sizeV),
      h('div', { class: 'muted', style: 'font-size:12px' }, 'Hold Shift for a perfect square or circle. The dashed line is the edge of the mask and the dark ovals are the eye holes.'));
    // color: hue/saturation wheel + brightness + hex + swatches
    const wheel = this.wheel = h('canvas', { class: 'wheel', width: 360, height: 360 });
    this.paintWheel();
    const pickWheel = e => {
      const r = wheel.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
      const d = Math.min(1, Math.hypot(x, y)); this.hsv[0] = (Math.atan2(y, x) / TAU + 1) % 1; this.hsv[1] = d; this.syncColor();
    };
    wheel.addEventListener('pointerdown', e => { try { wheel.setPointerCapture(e.pointerId); } catch (er) { } pickWheel(e); wheel.onpointermove = pickWheel; });
    wheel.addEventListener('pointerup', () => { wheel.onpointermove = null; });
    this.valIn = h('input', { type: 'range', min: 0, max: 100, value: Math.round(this.hsv[2] * 100), oninput: e => { this.hsv[2] = +e.target.value / 100; this.syncColor(); } });
    this.hexIn = h('input', { class: 'hex', maxlength: 7, spellcheck: 'false', onchange: e => { const v = e.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) this.setHex(v[0] === '#' ? v : '#' + v); else this.syncColor(); } });
    this.curSw = h('i');
    const sw = ['#000000', '#ffffff', '#f2efe8', '#d9483b', '#e6b95f', '#ffd36b', '#7cc47f', '#2e8b57', '#5aa9e6', '#2b4fa8', '#a479e0', '#ff7ab8', '#8a5a2b', '#555555'];
    const swatches = h('div', { class: 'swatches' }, ...sw.map(c => h('button', { style: `background:${c}`, title: c, 'aria-label': c, onclick: () => this.setHex(c) })));
    // 3D preview
    const pv = h('div', { class: 'pv' });
    const right = h('div', { class: 'side' }, h('div', { class: 'cap' }, 'Color'), wheel, h('label', {}, 'Brightness', this.valIn), h('div', { class: 'cur' }, this.curSw, this.hexIn), swatches, h('div', { class: 'cap' }, 'Preview'), pv);
    // footer
    const file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: e => { const f = e.target.files && e.target.files[0]; if (f) this.upload(f); file.value = ''; } });
    const foot = h('div', { class: 'foot' }, file,
      h('button', { class: 'btn', onclick: () => { Sfx.click(); file.click(); } }, 'Upload image'),
      h('button', { class: 'btn', onclick: () => this.undo() }, 'Undo'),
      h('button', { class: 'btn', onclick: () => { this.snap(); this.g.globalCompositeOperation = 'source-over'; this.g.globalAlpha = 1; this.g.drawImage(blankMaskCanvas(S), 0, 0); this.refresh(); } }, 'Clear'),
      h('button', { class: 'btn', onclick: () => this.close(false) }, 'Cancel'),
      h('button', { class: 'btn gold', onclick: () => this.save() }, 'Save mask'));
    const win = h('div', { class: 'win box' }, h('div', { class: 'scroll' },
      h('div', { class: 'head' }, h('div', {}, h('div', { class: 'ttl' }, 'YOUR HEIST MASK'), h('div', { class: 'muted', style: 'font-size:13px' }, 'Draw a design or upload an image. Your crew sees it when you mask up.')), h('button', { class: 'btn x', 'aria-label': 'Close', onclick: () => this.close(false) }, Icon.el('x', 18, 'currentColor', { stroke: 2.8 }))),
      h('div', { class: 'main' }, left, wrap, right), foot));
    el.append(win);
    this._key = e => { if (e.code === 'Escape') { e.stopPropagation(); this.close(false); } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); this.undo(); } };
    addEventListener('keydown', this._key, true);
    this.syncColor();
    this.mountPreview(pv);
  },
  /* ---- colour ---- */
  hex() { const [hh, s, v] = this.hsv; const f = n => { const k = (n + hh * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); },
  setHex(hex) {
    const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hh = 0; if (d) { if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh /= 6; if (hh < 0) hh += 1; }
    this.hsv = [hh, mx ? d / mx : 0, mx]; this.valIn.value = Math.round(mx * 100); this.syncColor();
  },
  syncColor() { this.color = this.hex(); this.hexIn.value = this.color; this.curSw.style.background = this.color; this.paintWheel(); },
  paintWheel() {
    const c = this.wheel, g = c.getContext('2d'), W = c.width, R0 = W / 2;
    if (!this._wheelImg) {
      const id = g.createImageData(W, W);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const dx = (x - R0) / R0, dy = (y - R0) / R0, d = Math.hypot(dx, dy), i = (y * W + x) * 4;
        if (d > 1) { id.data[i + 3] = 0; continue; }
        const hh = (Math.atan2(dy, dx) / TAU + 1) % 1, s = d;
        const f = n => { const k = (n + hh * 6) % 6; return 1 - s * Math.max(0, Math.min(k, 4 - k, 1)); };
        id.data[i] = f(5) * 255; id.data[i + 1] = f(3) * 255; id.data[i + 2] = f(1) * 255; id.data[i + 3] = d > 0.985 ? (1 - d) / 0.015 * 255 : 255;
      }
      this._wheelImg = id;
    }
    g.putImageData(this._wheelImg, 0, 0);
    g.fillStyle = `rgba(0,0,0,${1 - this.hsv[2]})`; g.beginPath(); g.arc(R0, R0, R0, 0, TAU); g.fill();
    const a = this.hsv[0] * TAU, mx = R0 + Math.cos(a) * this.hsv[1] * R0, my = R0 + Math.sin(a) * this.hsv[1] * R0;
    g.lineWidth = 4; g.strokeStyle = '#000'; g.beginPath(); g.arc(mx, my, 11, 0, TAU); g.stroke();
    g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(mx, my, 11, 0, TAU); g.stroke();
  },
  /* ---- drawing ---- */
  snap() { this.undoStack.push(this.g.getImageData(0, 0, this.S, this.S)); if (this.undoStack.length > 25) this.undoStack.shift(); this.dirty = true; },
  undo() { const d = this.undoStack.pop(); if (!d) return; Sfx.click(); this.g.putImageData(d, 0, 0); this.refresh(); },
  pt(e, el) { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * this.S, y: (e.clientY - r.top) / r.height * this.S }; },
  strokeStyle() {
    const t = this.tool, s = this.size;
    if (t === 'pencil') return { w: Math.max(1, s * 0.35), cap: 'round', a: 0.9, grain: true };
    if (t === 'marker') return { w: s * 2.2, cap: 'butt', a: 0.38 };
    if (t === 'eraser') return { w: s * 1.6, cap: 'round', a: 1, erase: true };
    return { w: s, cap: 'round', a: 1 };
  },
  bindCanvas(el) {
    let down = false, last = null, start = null, st = null;
    const tg = this.tg, S = this.S;
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      try { el.setPointerCapture(e.pointerId); } catch (er) { }
      const p = this.pt(e, el), t = this.tool;
      if (t === 'fill') { this.snap(); this.flood(p.x | 0, p.y | 0, this.color); this.refresh(); return; }
      if (t === 'pick') { const d = this.g.getImageData(clamp(p.x | 0, 0, S - 1), clamp(p.y | 0, 0, S - 1), 1, 1).data; this.setHex('#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('')); return; }
      down = true; last = p; start = p; st = this.strokeStyle();
      tg.clearRect(0, 0, S, S);
      el.style.opacity = t === 'marker' ? 0.38 : 1;
      if (t !== 'rect' && t !== 'ellipse') this.seg(p, p, st);
    });
    el.addEventListener('pointermove', e => {
      if (!down) return;
      const p = this.pt(e, el), t = this.tool;
      if (t === 'rect' || t === 'ellipse') this.shape(start, p, e.shiftKey);
      else { this.seg(last, p, st); last = p; }
    });
    const up = e => {
      if (!down) return; down = false;
      this.snap();
      const g = this.g;
      g.save();
      g.globalAlpha = st.erase ? 1 : st.a;
      g.drawImage(this.temp, 0, 0);
      g.restore();
      tg.clearRect(0, 0, S, S); el.style.opacity = 1;
      this.refresh();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  },
  seg(a, b, st) {
    const g = this.tg;
    g.save();
    g.strokeStyle = st.erase ? this.blankPat : this.color; g.fillStyle = g.strokeStyle;
    g.lineWidth = st.w; g.lineCap = st.cap; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + (a === b ? 0.01 : 0), b.y); g.stroke();
    if (st.grain) { // pencil: a little graphite texture along the line
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2) + 1;
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < n; i++) { const k = i / n; g.fillRect(a.x + (b.x - a.x) * k + rand(-st.w, st.w) / 2, a.y + (b.y - a.y) * k + rand(-st.w, st.w) / 2, 1, 1); }
    }
    g.restore();
  },
  shape(a, b, even) {
    const g = this.tg, S = this.S; g.clearRect(0, 0, S, S);
    let w = b.x - a.x, hh = b.y - a.y;
    if (even) { const m = Math.max(Math.abs(w), Math.abs(hh)); w = Math.sign(w || 1) * m; hh = Math.sign(hh || 1) * m; }
    g.save(); g.strokeStyle = g.fillStyle = this.color; g.lineWidth = Math.max(1, this.size * 0.6); g.lineJoin = 'round';
    g.beginPath();
    if (this.tool === 'rect') g.rect(a.x, a.y, w, hh);
    else g.ellipse(a.x + w / 2, a.y + hh / 2, Math.abs(w / 2), Math.abs(hh / 2), 0, 0, TAU);
    if (this.fillShapes) g.fill(); else g.stroke();
    g.restore();
  },
  /* scanline flood fill with a small tolerance */
  flood(x0, y0, hex) {
    const S = this.S; if (x0 < 0 || y0 < 0 || x0 >= S || y0 >= S) return;
    const img = this.g.getImageData(0, 0, S, S), d = img.data;
    const i0 = (y0 * S + x0) * 4, r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2];
    const nr = parseInt(hex.slice(1, 3), 16), ng = parseInt(hex.slice(3, 5), 16), nb = parseInt(hex.slice(5, 7), 16);
    if (Math.abs(nr - r0) + Math.abs(ng - g0) + Math.abs(nb - b0) < 4) return;
    const tol = 48, seen = new Uint8Array(S * S);
    const ok = i => { const j = i * 4; return !seen[i] && Math.abs(d[j] - r0) + Math.abs(d[j + 1] - g0) + Math.abs(d[j + 2] - b0) <= tol; };
    const stack = [[x0, y0]];
    while (stack.length) {
      let [x, y] = stack.pop();
      while (x >= 0 && ok(y * S + x)) x--;
      x++;
      let up = false, dn = false;
      while (x < S && ok(y * S + x)) {
        const i = y * S + x, j = i * 4; seen[i] = 1; d[j] = nr; d[j + 1] = ng; d[j + 2] = nb; d[j + 3] = 255;
        if (y > 0) { const u = ok(i - S); if (u && !up) { stack.push([x, y - 1]); up = true; } else if (!u) up = false; }
        if (y < S - 1) { const v = ok(i + S); if (v && !dn) { stack.push([x, y + 1]); dn = true; } else if (!v) dn = false; }
        x++;
      }
    }
    this.g.putImageData(img, 0, 0);
  },
  upload(f) {
    if (!/^image\//.test(f.type)) { UI.toast('That file is not an image.'); return; }
    if (f.size > 12e6) { UI.toast('That image is too big (12 MB max).'); return; }
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const S = this.S, k = Math.max(S / img.width, S / img.height), w = img.width * k, hh = img.height * k;
      this.snap(); this.g.save(); this.g.globalAlpha = 1; this.g.fillStyle = '#000'; this.g.fillRect(0, 0, S, S);
      this.g.drawImage(img, (S - w) / 2, (S - hh) / 2, w, hh); this.g.restore();
      URL.revokeObjectURL(url); this.refresh(); UI.toast('Image placed on your mask.');
    };
    img.onerror = () => { URL.revokeObjectURL(url); UI.toast('That image could not be opened.'); };
    img.src = url;
  },
  /* ---- 3D preview ---- */
  mountPreview(el) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping;
    el.append(r.domElement); r.domElement.style.cssText = 'width:100%;height:100%;display:block';
    const sc = this.sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#f2e8ff', '#2a2030', 1.0));
    const k = new THREE.DirectionalLight('#ffffff', 1.4); k.position.set(1.5, 2, 3); sc.add(k);
    const rim = new THREE.DirectionalLight('#9b6ad8', 1.0); rim.position.set(-2, 1.5, -2); sc.add(rim);
    const av = this.av = makePlayerAvatar(Save.data.ap || DEFAULT_AP, {}); sc.add(av.root);
    av.root.updateMatrixWorld(true);
    const hp = av.j.head.getWorldPosition(V3());
    this.cam = new THREE.PerspectiveCamera(28, 1, 0.05, 20); this.cam.position.set(hp.x, hp.y + 0.12, hp.z + 1.3); this.cam.lookAt(hp.x, hp.y + 0.1, hp.z);
    this.refresh(true);
    let last = performance.now(), t = 0;
    const loop = now => {
      if (!this.isOpen) return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const w = el.clientWidth, hh = el.clientHeight;
      if (w && (r.domElement.width !== Math.floor(w * r.getPixelRatio()) || r.domElement.height !== Math.floor(hh * r.getPixelRatio()))) { r.setSize(w, hh, false); this.cam.aspect = w / Math.max(1, hh); this.cam.updateProjectionMatrix(); }
      av.resetPose(); av.breathe(t); av.root.rotation.y = Math.sin(t * 0.7) * 0.75;
      r.render(sc, this.cam);
    };
    requestAnimationFrame(loop);
  },
  refresh(now) {
    if (!this.av) return;
    const go = () => {
      this._rt = 0;
      const tex = maskTextureFrom(this.draw);
      const old = this.av.maskMesh && this.av.maskMesh.material.map;
      if (this.av.maskMesh) { this.av.maskMesh.material.map = tex; this.av.maskMesh.material.needsUpdate = true; } else applyMask(this.av, tex);
      if (old && old !== tex) old.dispose();
    };
    if (now) go(); else if (!this._rt) this._rt = setTimeout(go, 120);
  },
  /* ---- save / close ---- */
  exportURL() {
    const tryOne = (size, type, q) => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(this.draw, 0, 0, size, size); const u = c.toDataURL(type, q); return u.startsWith('data:' + type) ? u : null; };
    for (const [s, t, q] of [[384, 'image/webp', 0.86], [320, 'image/webp', 0.78], [384, 'image/jpeg', 0.82], [256, 'image/jpeg', 0.7], [192, 'image/jpeg', 0.6]]) {
      const u = tryOne(s, t, q); if (u && u.length < 160000) return u;
    }
    return tryOne(160, 'image/jpeg', 0.5);
  },
  save() {
    const url = this.exportURL();
    if (!url) { UI.toast('Could not save the mask. Try a simpler design.'); return; }
    Save.data.maskImg = url; Save.write();
    Net.saveMask(url);
    Sfx.cash(); UI.toast('Mask saved. Put it on in a heist with 3.', 'gold');
    this.close(true);
  },
  close(saved) {
    if (!this.isOpen) return;
    if (!saved && this.dirty && !(this._discardT && performance.now() - this._discardT < 3000)) { this._discardT = performance.now(); UI.toast('You have unsaved changes. Close again to discard them.'); return; }
    this._discardT = 0;
    this.isOpen = false;
    removeEventListener('keydown', this._key, true);
    clearTimeout(this._rt); this._rt = 0;
    if (this.av) { this.av.dispose && this.av.dispose(); this.av = null; }
    if (this.r) { this.r.dispose(); this.r.forceContextLoss(); this.r = null; }
    const el = $('#maskEd'); el.hidden = true; el.innerHTML = '';
    this.undoStack = [];
    if (this.onDone) this.onDone(saved);
  }
};
