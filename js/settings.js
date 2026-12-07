'use strict';
/* =========================================================
   settings.js — graphics quality presets, a post-processing
   pipeline (bloom, film grade, vignette, grain), an FPS meter,
   a Settings entry on the title screen and extra options in
   every settings panel (quality, day/night, weather).
   ========================================================= */
const GFX_PRESETS = {
  low: { name: 'Low', pr: 0.75, shadows: false, shadowRes: 0, post: false, bloom: false, msaa: 0, decor: 55, desc: 'No shadows, no post effects, lower resolution. For older laptops.' },
  medium: { name: 'Medium', pr: 1, shadows: true, shadowRes: 1024, post: false, bloom: false, msaa: 0, decor: 75, desc: 'Soft shadows at native resolution, no post effects.' },
  high: { name: 'High', pr: 1.25, shadows: true, shadowRes: 2048, post: true, bloom: true, msaa: 4, decor: 95, desc: 'Sharp shadows, bloom on lights, film color grade.' },
  ultra: { name: 'Ultra', pr: 2, shadows: true, shadowRes: 4096, post: true, bloom: true, msaa: 4, decor: 140, desc: 'Everything at full resolution with long draw distance. Needs a strong GPU.' }
};
const SETTING_DEFAULTS = { gfx: 'high', dayNight: true, weather: true, showFps: false, shake: true, gore: true };

const Gfx = {
  get s() { const d = (typeof Save !== 'undefined' && Save.data) ? (Save.data.settings || (Save.data.settings = {})) : {}; for (const k in SETTING_DEFAULTS) if (d[k] === undefined) d[k] = SETTING_DEFAULTS[k]; return d; },
  preset() { return GFX_PRESETS[this.s.gfx] || GFX_PRESETS.high; },
  _scene: null,
  apply() {
    const P = this.preset(), dpr = window.devicePixelRatio || 1;
    const pr = P.pr < 1 ? Math.min(dpr, 1) * P.pr : Math.min(dpr, P.pr);
    if (R.renderer && Math.abs(R.renderer.getPixelRatio() - pr) > 0.01) { R.renderer.setPixelRatio(pr); R.renderer.setSize(innerWidth, innerHeight); }
    Post.enabled = P.post; Post.bloomOn = P.bloom; Post.samples = P.msaa; Post.resize();
    if (R.scene) this.applyScene(R.scene);
    FpsMeter.show(!!this.s.showFps);
  },
  /* shadows on or off, and the sun's shadow-map size, for every light in a scene */
  applyScene(scene) {
    const P = this.preset();
    scene.traverse(o => {
      if (!o.isLight || !o.shadow) return;
      if (o.userData._cs == null) o.userData._cs = o.castShadow;
      const want = !!o.userData._cs && P.shadows;
      if (o.castShadow !== want) o.castShadow = want;
      if (want && o.isDirectionalLight && P.shadowRes && o.shadow.mapSize.x !== P.shadowRes) {
        o.shadow.mapSize.set(P.shadowRes, P.shadowRes);
        if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
      }
    });
    this._scene = scene;
  },
  set(k, v) { this.s[k] = v; try { Save.write(); } catch (e) { } this.apply(); if (typeof Realism !== 'undefined' && Realism.onSettings) Realism.onSettings(); }
};

/* ---------------- post-processing ----------------
   The scene renders into a half-float target flagged so three.js still applies its own
   ACES tone mapping per material (lights marked toneMapped:false stay hot). The composite
   adds bloom, a gentle film grade, vignette and grain, then encodes to sRGB. */
const Post = {
  enabled: false, bloomOn: true, samples: 4, ok: true, rt: null, lv: [], w: 0, h: 0, t: 0,
  init() {
    if (this.quad) return;
    const r = R.renderer;
    this.ok = r.capabilities.isWebGL2;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.mBright = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uTh: { value: 0.78 }, uKnee: { value: 0.35 } }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tSrc; uniform float uTh, uKnee; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tSrc, vUv).rgb; float l = max(c.r, max(c.g, c.b));
          float s = clamp(l - uTh + uKnee, 0.0, 2.0 * uKnee); s = s * s / (4.0 * uKnee + 1e-4);
          float k = max(s, l - uTh) / max(l, 1e-4); gl_FragColor = vec4(c * k, 1.0); }`
    });
    this.mBlur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270;
          c += texture2D(tSrc, vUv + uDir * 1.3846154).rgb * 0.3162162; c += texture2D(tSrc, vUv - uDir * 1.3846154).rgb * 0.3162162;
          c += texture2D(tSrc, vUv + uDir * 3.2307692).rgb * 0.0702703; c += texture2D(tSrc, vUv - uDir * 3.2307692).rgb * 0.0702703;
          gl_FragColor = vec4(c, 1.0); }`
    });
    this.mCopy = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0); }' });
    this.mComp = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, uBloom: { value: 0.55 }, uOnB: { value: 1 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uVig: { value: 0.28 }, uGrain: { value: 0.028 }, uSat: { value: 1.07 }, uCon: { value: 1.05 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uHurt: { value: 0 } },
      vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tSrc, tB0, tB1, tB2; uniform float uBloom, uOnB, uTime, uVig, uGrain, uSat, uCon, uHurt; uniform vec2 uRes; uniform vec3 uTint; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
        void main(){
          vec2 d = vUv - 0.5; float r2 = dot(d, d);
          // the faintest lens fringe toward the corners
          vec2 ca = d * 0.0022 * r2 * 4.0;
          vec3 c = vec3(texture2D(tSrc, vUv + ca).r, texture2D(tSrc, vUv).g, texture2D(tSrc, vUv - ca).b);
          if (uOnB > 0.5) { vec3 b = texture2D(tB0, vUv).rgb * 0.55 + texture2D(tB1, vUv).rgb * 0.8 + texture2D(tB2, vUv).rgb * 1.1; c += b * uBloom; }
          c *= uTint;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, uSat);
          // split tone: cool shadows, warm highlights
          c += (vec3(-0.012, 0.0, 0.018) * (1.0 - smoothstep(0.0, 0.35, l))) + (vec3(0.02, 0.008, -0.014) * smoothstep(0.45, 1.0, l));
          c = (c - 0.18) * uCon + 0.18;
          c *= 1.0 - uVig * smoothstep(0.12, 0.62, r2 * 2.2);
          c = mix(c, c * vec3(1.25, 0.35, 0.3), uHurt * smoothstep(0.05, 0.5, r2 * 2.0));
          vec3 o = toSRGB(c);
          o += (hash(vUv * uRes + fract(uTime * 7.31)) - 0.5) * uGrain;
          gl_FragColor = vec4(o, 1.0);
        }`
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mComp); this.quad.frustumCulled = false; this.scene.add(this.quad);
  },
  mk(w, h, o = {}) {
    const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
    t.texture.generateMipmaps = false; return t;
  },
  resize() {
    if (!R.renderer) return;
    this.init();
    const r = R.renderer, v = r.getDrawingBufferSize(new THREE.Vector2()), w = v.x, h = v.y;
    const sameSize = this.rt && this.w === w && this.h === h && this.rt.samples === (this.ok ? this.samples : 0);
    if (!this.enabled || !this.ok) { this.free(); return; }
    if (sameSize) return;
    this.free();
    this.w = w; this.h = h;
    this.rt = this.mk(w, h, { depthBuffer: true, samples: this.samples });
    this.rt.isXRRenderTarget = true;               // keep three's per-material tone mapping
    this.rt.texture.encoding = THREE.LinearEncoding;
    this.lv = [2, 4, 8].map(k => ({ a: this.mk(Math.ceil(w / k), Math.ceil(h / k)), b: this.mk(Math.ceil(w / k), Math.ceil(h / k)), w: Math.ceil(w / k), h: Math.ceil(h / k) }));
    this.mComp.uniforms.uRes.value.set(w, h);
  },
  free() { if (this.rt) this.rt.dispose(); for (const l of this.lv) { l.a.dispose(); l.b.dispose(); } this.rt = null; this.lv = []; this.w = this.h = 0; },
  pass(mat, target) { this.quad.material = mat; R.renderer.setRenderTarget(target); R.renderer.render(this.scene, this.cam); },
  render(dt) {
    const r = R.renderer, U = this.mComp.uniforms;
    this.t += dt || 0.016;
    r.setRenderTarget(this.rt); r.clear();
    r.render(R.scene, R.camera);
    if (R.vmOn) { r.clearDepth(); r.render(R.vmScene, R.vmCam); }
    if (this.bloomOn) {
      this.mBright.uniforms.tSrc.value = this.rt.texture; this.pass(this.mBright, this.lv[0].a);
      for (let i = 0; i < this.lv.length; i++) {
        const L = this.lv[i];
        if (i > 0) { this.mCopy.uniforms.tSrc.value = this.lv[i - 1].a.texture; this.pass(this.mCopy, L.a); }
        this.mBlur.uniforms.tSrc.value = L.a.texture; this.mBlur.uniforms.uDir.value.set(1 / L.w, 0); this.pass(this.mBlur, L.b);
        this.mBlur.uniforms.tSrc.value = L.b.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / L.h); this.pass(this.mBlur, L.a);
      }
      U.tB0.value = this.lv[0].a.texture; U.tB1.value = this.lv[1].a.texture; U.tB2.value = this.lv[2].a.texture; U.uOnB.value = 1;
    } else U.uOnB.value = 0;
    U.tSrc.value = this.rt.texture; U.uTime.value = this.t;
    const hurt = typeof Player !== 'undefined' && Game.fps && Player.enabled ? clamp(1 - Player.hp / Math.max(1, Player.maxHp), 0, 1) : 0;
    U.uHurt.value = damp(U.uHurt.value, hurt > 0.55 ? (hurt - 0.55) * 1.4 : 0, 4, dt || 0.016);
    this.pass(this.mComp, null);
  }
};

/* the frame: route through the post chain when it's on */
(function patchRender() {
  const base = R.render.bind(R);
  let last = performance.now();
  R.render = function () {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    FpsMeter.tick(dt);
    if (R.scene !== Gfx._scene && R.scene) Gfx.applyScene(R.scene);
    if (Post.enabled && Post.ok && Post.rt) { try { Post.render(dt); return; } catch (e) { console.error(e); Post.ok = false; Post.free(); } }
    base();
  };
  const baseResize = R.resize.bind(R);
  R.resize = function () { baseResize(); Post.resize(); };
})();

/* ---------------- FPS meter ---------------- */
const FpsMeter = {
  el: null, acc: 0, n: 0, on: false,
  show(on) {
    this.on = on;
    if (on && !this.el) { this.el = h('div', { id: 'fpsMeter' }); document.body.append(this.el); }
    if (this.el) this.el.hidden = !on;
  },
  tick(dt) {
    if (!this.on || !this.el) return;
    this.acc += dt; this.n++;
    if (this.acc > 0.5) { const f = Math.round(this.n / this.acc); this.el.textContent = f + ' FPS · ' + (Gfx.preset().name); this.el.style.color = f >= 50 ? '#9be08f' : f >= 30 ? '#ffd36b' : '#ff6a5a'; this.acc = 0; this.n = 0; }
  }
};

/* ---------------- settings panels ---------------- */
(function patchSettingsUI() {
  const css = `
#fpsMeter{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:60;font:800 12px/1 var(--ui,system-ui);letter-spacing:.08em;padding:4px 8px;border-radius:6px;background:#000a;pointer-events:none}
#tSettings{top:50.6vh}
body.tSet #menu{z-index:46}
.setGrp{display:flex;flex-direction:column;gap:6px}
.setGrp .cap{font-size:12px;letter-spacing:.14em;color:var(--gold)}
.setSeg{display:flex;gap:6px;flex-wrap:wrap}
.setSeg .btn{padding:6px 12px;font-size:13px}
.setSeg .btn.on{background:var(--gold);color:#1a1210;border-color:var(--gold)}
.setNote{font-size:12px;color:var(--muted);line-height:1.35}
.setTog{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14px;cursor:pointer}
.setTog input{width:18px;height:18px;accent-color:#b0905f}
`;
  document.head.append(h('style', {}, css));
  const base = Game.settingsControls.bind(Game);
  Game.settingsControls = function (win) {
    base(win);
    const s = Gfx.s;
    const grp = h('div', { class: 'setGrp' });
    grp.append(h('div', { class: 'cap' }, 'GRAPHICS QUALITY'));
    const seg = h('div', { class: 'setSeg' }), note = h('div', { class: 'setNote' }, Gfx.preset().desc);
    for (const k of Object.keys(GFX_PRESETS)) {
      const b = h('button', { class: 'btn' + (s.gfx === k ? ' on' : ''), type: 'button' }, GFX_PRESETS[k].name);
      b.onclick = e => { e.preventDefault(); Sfx.click(); Gfx.set('gfx', k); for (const c of seg.children) c.classList.toggle('on', c === b); note.textContent = GFX_PRESETS[k].desc; };
      seg.append(b);
    }
    grp.append(seg, note);
    const tog = (label, key, sub) => {
      const inp = h('input', { type: 'checkbox' }); inp.checked = !!s[key];
      inp.onchange = () => { Sfx.click(); Gfx.set(key, inp.checked); };
      return h('label', { class: 'setTog' }, h('span', {}, label, sub ? h('div', { class: 'setNote' }, sub) : null), inp);
    };
    grp.append(tog('Day and night cycle', 'dayNight', 'A full day passes every 24 minutes in the open world.'), tog('Weather', 'weather', 'Passing rain showers over Kalihi.'), tog('Blood and bullet holes', 'gore'), tog('Camera shake', 'shake'), tog('Show FPS', 'showFps'));
    win.append(h('div', { class: 'rule' }), grp);
  };
  // the title screen gets its own Settings entry under Customize
  const baseInit = TitleScreen.init.bind(TitleScreen);
  TitleScreen.init = function () {
    baseInit();
    const b = $('#tSettings'); if (!b) return;
    b.onclick = () => this.openSettings();
    b.addEventListener('pointerenter', () => { if (this.phase === 'menu' && !this.busy) Sfx.hover(); });
  };
  const baseItems = TitleScreen.items.bind(TitleScreen);
  TitleScreen.items = function () { const a = baseItems(), b = $('#tSettings'); if (b) a.push(b); return a; };
  const baseLayout = TitleScreen.layout.bind(TitleScreen);
  TitleScreen.layout = function (t, sounds) {
    // a third menu entry springs in just after the others
    if (this.K && this.K.items && this.K.items.length < 3) this.K.items = this.K.items.concat([this.K.items[1] + (this.K.items[1] - this.K.items[0])]);
    baseLayout(t, sounds);
  };
  TitleScreen.openSettings = function () {
    if (this.phase !== 'menu' || this.busy) return;
    Sfx.init(); TSfx.confirm && TSfx.confirm();
    document.body.classList.add('tSet');
    const m = UI.openMenu({
      who: 'Settings', sub: 'Graphics, sound and controls', render: (b) => {
        const box = h('div', { style: 'display:flex;flex-direction:column;gap:12px;max-width:520px' });
        Game.settingsControls(box);
        b.append(box);
      }, onClose: () => document.body.classList.remove('tSet')
    });
    m.state.id = 'settings';
  };
  // the in-game settings window uses the same extra rows (it calls settingsControls)
  const baseBoot = Game.boot.bind(Game);
  Game.boot = async function () {
    const p = baseBoot();
    // apply the saved preset once the save has loaded
    p.then(() => Gfx.apply()).catch(e => console.error(e));
    return p;
  };
  // new worlds pick up the shadow setting
  const baseSet = Game.setWorld.bind(Game);
  Game.setWorld = function (W, opts) { baseSet(W, opts); Gfx.applyScene(W.scene); };
})();

/* the open world draws small clutter only within the preset's distance */
if (typeof OpenWorld !== 'undefined') {
  OpenWorld.decorCull = function (dt) {
    if ((this.decorT -= dt) > 0 || !this.decor) return; this.decorT = 0.25;
    const c = R.camera.position, D = Gfx.preset().decor;
    for (const d of this.decor) { const R2 = D + d.r; d.o.visible = (d.x - c.x) ** 2 + (d.z - c.z) ** 2 < R2 * R2; }
  };
  const baseShake = OpenWorld.shake.bind(OpenWorld);
  OpenWorld.shake = function (k) { if (Gfx.s.shake === false) k *= 0.15; baseShake(k); };
}
