'use strict';
/* =========================================================
   roll.js — using a Stand Arrow in the hideout
   You walk to the front, lift the arrow and drive it into your stomach. The room drops
   into darkness, you burn white, fade to a black outline, and an aura ignites around
   you. It always starts purple, then settles on the Stand's rarity colour:
     blue common · purple epic · gold legendary · pink-red mythical · white pinnacle.
   The crew stop what they're doing to watch, then say what they think.

   Timing, measured frame by frame from the reference roll (seconds after the cut to dark):
     0.12–0.27 glint on the arrowhead          0.45 the arrow goes in
     0.55 impact: white body, purple room, light spikes and beams
     0.55–1.38 white → grey → black            0.85 crystal shards · 1.10 magenta orbs
     1.58 the aura ignites (purple)            2.18–2.62 it shifts to the rarity colour
     4.55–4.75 white flash, the figure greys   4.75–4.95 the flash lifts: sparks and bolts
   ========================================================= */

const ROLL_T0 = 2.05; // walk in, turn, lift the arrow… then the cut to dark
const ROLL_TL = { flare0: 0.117, flare1: 0.267, stab: 0.45, impact: 0.55, black: 1.38, aura: 1.58, shift0: 2.18, shift1: 2.62, lift: 4.55, peak: 4.68, clear: 4.75, calm: 4.85, end: 4.95, tail: 5.5 };
/* rarity looks. glow/edge/core/beam/spark: the light itself. sh/mid/hi: the colour the room is
   graded to (shadows, mid-tones, highlights); duo 0 keeps the room's own colours (pinnacle).
   wash: light the aura throws on the room. fill/haze: how bright the inside / outside of the aura gets. */
const ROLL_PAL = {
  epic: { glow: '#b267ff', edge: '#7b2fe0', core: '#f7eeff', beam: '#e15cff', spark: '#dcb8ff', duo: 1, sh: [0.05, 0.03, 0.14], mid: [0.62, 0.48, 0.71], hi: [1, 0.96, 1], wash: [0.9, 0.8, 1], washAmt: 0.2, fill: 0.2, haze: 0.2, chord: [587, 740, 880, 1175] },
  common: { glow: '#4cb4ff', edge: '#1769d6', core: '#effaff', beam: '#5fd0ff', spark: '#aee6ff', duo: 1, sh: [0.02, 0.05, 0.12], mid: [0.5, 0.7, 0.88], hi: [0.95, 1, 1], wash: [0.86, 0.95, 1], washAmt: 0.42, fill: 0.5, haze: 0.3, chord: [523, 659, 784] },
  legendary: { glow: '#ffd23f', edge: '#e39400', core: '#fffbe8', beam: '#ffe066', spark: '#fff0a0', duo: 1, sh: [0.08, 0.05, 0.0], mid: [0.8, 0.72, 0.42], hi: [1, 0.99, 0.9], wash: [1, 0.96, 0.82], washAmt: 0.48, fill: 0.55, haze: 0.34, chord: [659, 831, 988, 1319, 1661] },
  mythical: { glow: '#ff5c8a', edge: '#cf1745', core: '#fff0f4', beam: '#ff7aa8', spark: '#ffb0c8', duo: 1, sh: [0.1, 0.02, 0.05], mid: [0.72, 0.4, 0.52], hi: [1, 0.92, 0.95], wash: [1, 0.85, 0.9], washAmt: 0.38, fill: 0.45, haze: 0.3, chord: [698, 880, 1047, 1397, 1760] },
  pinnacle: { glow: '#ffffff', edge: '#c6cedd', core: '#ffffff', beam: '#ffffff', spark: '#ffffff', duo: 0, sh: [0.05, 0.03, 0.14], mid: [0.62, 0.48, 0.71], hi: [1, 1, 1], wash: [0.93, 0.95, 0.94], washAmt: 0.8, fill: 0.36, haze: 0.3, chord: [784, 988, 1175, 1568, 1976, 2349] }
};
/* the outline's shade (sRGB grey), frame by frame: white at the impact, black by 1.38, grey in the flash */
const ROLL_SIL = [[0.55, 0.976], [0.72, 0.914], [0.78, 0.765], [0.85, 0.62], [0.98, 0.49], [1.08, 0.32], [1.22, 0.18], [1.28, 0.08], [1.38, 0.004], [4.55, 0.004], [4.61, 0.1], [4.65, 0.38], [4.68, 0.52], [4.75, 0.52]];
const ROLL_FLASH = [[4.55, 0], [4.62, 0.4], [4.68, 0.78], [4.745, 0.78], [4.75, 0]];

const ROLL_CREW = {
  paco: { name: 'Paco Lovelantes', pitch: 200 },
  jodio: { name: 'Jodio Joestar', pitch: 480 },
  dragona: { name: 'Dragona Joestar', pitch: 560 },
  charming: { name: 'Charming Man', pitch: 380 },
  usagi: { name: 'Usagi Alohaoe', pitch: 700 }
};
const ROLL_LINES = {
  common: {
    paco: "Hey, everybody starts somewhere, hermano. We'll train it up!",
    jodio: 'Blue. Figures. It still makes money if you use it right.',
    dragona: 'Simple. Simple can be smooth, if you wear it right.',
    charming: "A blue one! Don't worry, friend. I've got plenty more arrows.",
    usagi: 'Aww, a blue one! Still counts, still yours!'
  },
  epic: {
    paco: "Purple! That's some real muscle, hermano!",
    jodio: "Epic, huh. Not bad. Don't let it go to your head.",
    dragona: 'Purple suits you. I approve.',
    charming: 'Epic! See? My arrows are worth every dollar.',
    usagi: 'Ooh, purple! That is an EPIC pull!'
  },
  legendary: {
    paco: "GOLD?! Hermano, you're shining like a trophy!",
    jodio: '...Okay. That one is actually good. Now go earn with it.',
    dragona: 'Golden. Now that is a smooth entrance.',
    charming: 'Legendary! Make sure you tell everyone where you bought that arrow.',
    usagi: "LEGENDARY! My hands are shaking and it isn't even mine!"
  },
  mythical: {
    paco: 'Whoa, that pink hit me right in the chest, hermano!',
    jodio: 'Mythical. Huh. Maybe Meryl was right about you.',
    dragona: 'Mythical. Very few people pull that off. You did.',
    charming: 'Mythical?! I think I undercharged you.',
    usagi: 'MYTHICAL?! Somebody screenshot that!'
  },
  pinnacle: {
    paco: "WOAH dude, that's pretty flashy!",
    jodio: "...Nobody blink. Was that real?",
    dragona: "Pinnacle. Okay. Now you're the smoothest one in this room.",
    charming: "Pinnacle! I'm putting your face on my shop sign.",
    usagi: "PINNACLE?! That's the rarest one there is! I'm gonna cry!"
  }
};
const ROLL_TALKERS = { common: 1, epic: 1, legendary: 2, mythical: 2, pinnacle: 3 };

/* your poses (joint rotations, applied after resetPose) */
const ROLL_POSE = {
  IDLE: { shL: [0.05, 0, 0.1], shR: [0.05, 0, -0.1], elL: [-0.15, 0, 0], elR: [-0.25, 0, 0] },
  RAISE: { shR: [-2.25, 0, -0.18], elR: [-0.45, 0, 0], shL: [-0.5, 0, 0.55], elL: [-0.6, 0, 0], spine: [-0.1, 0.25, 0], head: [-0.12, -0.1, 0], hipL: [-0.05, 0, 0.08], hipR: [0.1, 0, -0.08], kneeR: [0.15, 0, 0] },
  STAB: { shR: [-0.95, 0, 0.35], elR: [-1.35, 0.4, 0], shL: [-0.85, 0, -0.3], elL: [-1.35, -0.4, 0], spine: [0.38, 0.1, 0], neck: [0.15, 0, 0], head: [0.3, 0, 0], hipL: [-0.25, 0, 0.08], hipR: [-0.25, 0, -0.08], kneeL: [0.4, 0, 0], kneeR: [0.4, 0, 0] },
  PIERCED: { shL: [0.1, 0, 0.78], elL: [-0.5, -Math.PI / 2, 0], shR: [0.1, 0, -0.78], elR: [-0.5, Math.PI / 2, 0], spine: [-0.1, 0, 0], neck: [-0.08, 0, 0], head: [-0.22, 0, 0], hipL: [0, 0, 0.2], hipR: [0, 0, -0.2] },
  PULL: { shR: [-0.35, 0, -1.25], elR: [-0.25, 0, 0], shL: [0.15, 0, 0.35], elL: [-0.5, 0, 0], spine: [0.05, -0.25, 0], head: [0.1, -0.35, 0], hipL: [0, 0, 0.1], hipR: [0, 0, -0.12] },
  STAND: { shL: [0.05, 0, 0.12], shR: [0.05, 0, -0.12], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0], head: [0.02, 0, 0] }
};

const rhx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rmix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rcss = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a, 0, 1).toFixed(3)})`;
const rkey = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i]; return lerp(a[1], b[1], (t - a[0]) / Math.max(1e-6, b[0] - a[0])); } return K[K.length - 1][1]; };

/* the Stand Arrow you hold: a gold beetle-shaped head with a green stone, wooden shaft, pale fletching */
function makeRollArrow(kind) {
  const g = new THREE.Group(), B = kind === 'arrowB', L = kind === 'arrowL';
  const wood = MAT.std(B ? '#4a2a5a' : '#8a6a3a', 0.7), gold = MAT.std(B ? '#8a4fd8' : '#e6b95f', 0.28, 1), gem = MAT.std(B ? '#ff6fd0' : L ? '#4fe36a' : '#6b8f5b', 0.2, 0.1, B || L ? { emissive: B ? '#ff3fb8' : '#2fd04a', emissiveIntensity: 0.8 } : undefined), feather = MAT.std('#c9c1b0', 0.8, 0, { side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8), wood, g, 0, -0.04, 0);
  mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.04, 8), MAT.std('#3d2a14', 0.6), g, 0, -0.33, 0);
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.17); sh.quadraticCurveTo(0.075, 0.06, 0.052, -0.02); sh.lineTo(0.016, 0.0); sh.lineTo(0, -0.03); sh.lineTo(-0.016, 0.0); sh.lineTo(-0.052, -0.02); sh.quadraticCurveTo(-0.075, 0.06, 0, 0.17);
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), gold);
  head.position.set(0, 0.22, -0.005); g.add(head);
  for (const z of [0.012, -0.012]) mesh(new THREE.SphereGeometry(0.013, 10, 8), gem, g, 0, 0.275, z);
  for (const r of [0, Math.PI / 2]) { const f = mesh(new THREE.PlaneGeometry(0.05, 0.1), feather, g, 0, -0.27, 0); f.rotation.y = r; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.tip = V3(0, 0.39, 0);
  return g;
}

const ROLL_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const ROLL_FS = `
uniform sampler2D tScene;
uniform float uExpo, uDark, uDarkK, uDuo, uWash, uGrain, uFlash, uTime, uAsp, uH;
uniform vec3 uLift, uSh, uMid, uHi, uWashCol;
uniform vec2 uC;
varying vec2 vUv;
vec3 rrt(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 aces(vec3 c){
  const mat3 I = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
  const mat3 O = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
  c *= uExpo/0.6; c = I*c; c = rrt(c); c = O*c; return clamp(c, 0.0, 1.0);
}
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(0.41666))-0.055, step(vec3(0.0031308), c)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  vec3 c = srgb(aces(texture2D(tScene, vUv).rgb));
  vec3 d = pow(c, vec3(1.6))*vec3(1.0,0.75,0.45)*uDarkK + uLift*(1.0-vUv.y);
  c = mix(c, d, uDark);
  float l = dot(c, vec3(0.299,0.587,0.114));
  vec3 duo = mix(uSh, uMid, pow(clamp(l/0.32,0.0,1.0), 1.8));
  duo = mix(duo, uHi, clamp((l-0.32)/0.55, 0.0, 1.0));
  c = mix(c, duo, uDuo);
  vec2 p = (vUv-uC)*vec2(uAsp,1.0)/max(uH,1e-3);
  p.y *= p.y > 0.0 ? 1.7 : 0.75;
  float w = uWash*(0.5 + 0.5*(1.0-smoothstep(0.15, 1.5, length(p))));
  c = mix(c, uWashCol, clamp(w, 0.0, 1.0));
  c += (hash(vUv*vec2(1733.0,977.0)+fract(uTime*7.13))-0.5)*uGrain;
  c = mix(c, vec3(1.0), uFlash);
  gl_FragColor = vec4(c, 1.0);
}`;

const Roll = {
  active: false, fxOn: false,
  init() {
    if (this.ready) return; this.ready = true;
    this.oCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    const V = x => new THREE.Vector3(...(x || [0, 0, 0]));
    this.post = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null }, uExpo: { value: 1 }, uDark: { value: 0 }, uDarkK: { value: 1 }, uDuo: { value: 0 }, uWash: { value: 0 }, uGrain: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uAsp: { value: 1 }, uH: { value: 0.5 },
        uLift: { value: V() }, uSh: { value: V() }, uMid: { value: V() }, uHi: { value: V() }, uWashCol: { value: V() }, uC: { value: new THREE.Vector2(0.5, 0.5) }
      },
      vertexShader: ROLL_VS, fragmentShader: ROLL_FS, depthTest: false, depthWrite: false
    });
    this.post.toneMapped = false;
    const quad = (m, z) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.position.z = z; const s = new THREE.Scene(); s.add(q); return { s, q }; };
    this.postScene = quad(this.post, 0).s;
    this.cvB = document.createElement('canvas'); this.cvF = document.createElement('canvas');
    this.gB = this.cvB.getContext('2d'); this.gF = this.cvF.getContext('2d');
    const fxMat = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false });
    this.backQ = quad(fxMat(), -1); this.frontQ = quad(fxMat(), -1);
    this.avScene = new THREE.Scene();
    this.silMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.avScene.overrideMaterial = this.silMat;
    this._v2 = new THREE.Vector2();
    const css = document.createElement('style');
    css.textContent = `
#rollCard{position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:30;width:min(560px,calc(100vw - 32px));box-sizing:border-box;text-align:center;padding:14px 20px 16px;border:2px solid var(--rc);box-shadow:0 0 26px var(--rc),inset 0 0 22px rgba(0,0,0,.45);animation:rollIn .5s cubic-bezier(.2,1.5,.4,1) both}
#rollCard.out{animation:rollOut .3s ease-in both}
#rollCard .rar{font-weight:900;letter-spacing:.38em;font-size:13px;color:var(--rc);text-shadow:0 0 12px var(--rc)}
#rollCard .nm{font-family:var(--display);font-size:clamp(28px,5vw,46px);color:#fff;transform:skewX(-8deg);margin:4px 0 2px;text-shadow:4px 4px 0 rgba(0,0,0,.65),0 0 18px var(--rc)}
#rollCard .ab{color:var(--gold);font-weight:800;font-size:14px;letter-spacing:.06em}
#rollCard .ds{color:var(--muted);font-size:13px;margin:6px auto 0;max-width:470px}
#rollCard .row{display:flex;gap:8px;justify-content:center;margin-top:12px}
#rollCard .was{font-size:12px;letter-spacing:.08em;color:var(--muted);margin-top:6px}
#rollAsk{position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(6,3,12,.6)}
#rollAsk .box{width:min(440px,calc(100vw - 32px));box-sizing:border-box;padding:16px 18px;border:2px solid var(--rc);box-shadow:0 0 24px var(--rc);animation:askIn .3s cubic-bezier(.2,1.5,.4,1) both}
@keyframes askIn{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:scale(1)}}
#rollAsk .tx{font-size:14px;line-height:1.45}
#rollAsk .row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
@keyframes rollIn{from{opacity:0;transform:translateX(-50%) translateY(-18px) scale(.9)}to{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}
@keyframes rollOut{to{opacity:0;transform:translateX(-50%) translateY(-14px) scale(.96)}}`;
    document.head.append(css);
  },

  /* ---------------- start ---------------- */
  play(standId, prev) {
    const W = World.cur;
    if (this.active || Game.state !== 'hub' || !W || !W.npcs || !W.npcs.some(n => n.id === 'paco') || !STANDS[standId]) return false;
    this.init();
    Object.assign(this, { active: true, W, id: standId, prev: prev || null, t: 0, standK: 0, fxOn: false, P: [], cues: {}, card: null, closed: false, talkDone: false, leaveT: -1, speaker: null, stand: null, shake: 0, flinch: 0, crackT: 0, tinkT: 0, released: false, spikes: null });
    this.rar = ROLL_PAL[STANDS[standId].rarity] ? STANDS[standId].rarity : 'epic';
    const A = this.palA = ROLL_PAL.epic, B = this.palB = ROLL_PAL[this.rar];
    const cols = p => ({ glow: rhx(p.glow), edge: rhx(p.edge), core: rhx(p.core), beam: rhx(p.beam), spark: rhx(p.spark) });
    this.cA = cols(A); this.cB = cols(B);
    setTimeout(() => UI.closeMenu(), 0);
    UI.dlg.hide(); Hub.setHover(null);
    $('#hubHud').hidden = true; $('#hoverTag').hidden = true; R.renderer.domElement.style.cursor = 'default';
    // you
    const av = this.av = makePlayerAvatar(Save.data.ap || DEFAULT_AP, {});
    this.spot = V3(0, 0, -1.0); this.from = V3(1.55, 0, 2.25);
    av.root.position.copy(this.from);
    const d = this.spot.clone().sub(this.from); this.inYaw = Math.atan2(d.x, d.z);
    av.root.rotation.y = this.inYaw; W.scene.add(av.root);
    this.arrow = makeRollArrow(this.arrowId); this.hold('walk');
    this.walkPh = 0;
    for (const n of W.npcs) if (ROLL_CREW[n.id]) { n.still = 0; n.lookW = 0; n.act = 0; n.flinch = 0; n.flinchK = rand(0.6, 1); }
    W.watchAt = V3(0, 1.25, -1);
    return true;
  },
  /* where the arrow is: carried tip-down, gripped to stab, in your stomach, pulled out, or gone.
     Each grip puts a point on the shaft (arrow-space y) in the palm, then turns the arrow. */
  hold(where) {
    const a = this.arrow, av = this.av; this.arrowAt = where;
    if (a.parent) a.parent.remove(a);
    const grip = (rot, gy, fwd) => {
      av.j.handR.add(a); a.rotation.set(rot[0], rot[1], rot[2]);
      const g = V3(0, gy, 0).applyEuler(a.rotation);
      a.position.set(0, -0.06, 0).sub(g); a.position.z -= fwd;
    };
    if (where === 'walk') grip([Math.PI, 0, 0], -0.2, -0.015);
    else if (where === 'stab') grip([-0.15, 0, 0], -0.18, 0.045);
    else if (where === 'pull') grip([0, 0, -Math.PI / 2 - 0.35], -0.2, 0);
    else if (where === 'belly') {
      av.j.spine.add(a);
      // driven in and up under the ribs: the shaft hangs out of you, down past your knees' line
      const py = 0.3, th = -0.25, dir = V3(0, Math.cos(th), Math.sin(th));
      a.rotation.set(th, 0, 0);
      a.position.set(0, av.spineY(py), av.frontZ(py)).addScaledVector(dir, -0.16);
    }
    a.visible = where !== 'none';
  },
  once(name, cond, fn) { if (!this.cues[name] && cond) { this.cues[name] = 1; fn(); } },
  npc(id) { return this.W.npcs.find(n => n.id === id); },

  /* ---------------- every frame (replaces Hub.update while it plays) ---------------- */
  update(dt) {
    if (!this.active) return;
    this.t += dt; const t = this.t, k = t - ROLL_T0, TL = ROLL_TL;
    this.sounds(dt, t, k);
    this.poseYou(dt, t, k);
    this.cam(dt, k);
    this.crew(dt, t, k);
    this.standFx(dt, t, k);
    FX.update(dt);
    this.once('card', k >= TL.end + 0.25, () => this.showCard());
    this.once('talk', k >= TL.end + 0.5, () => this.talk());
    if (this.closed && this.leaveT < 0) this.leaveT = 0;
    if (this.leaveT >= 0) this.leave(dt);
    this.fxOn = this.active && k >= 0 && k < TL.tail;
    if (this.fxOn) this.drawFx(dt, k);
  },

  poseYou(dt, t, k) {
    const av = this.av, r = av.root, P = ROLL_POSE, TL = ROLL_TL;
    if (this.leaveT >= 0) return;
    av.resetPose();
    if (t < 1.35) {
      // walking in from behind the camera, slowing down as you arrive
      const u = t / 1.35, s = u * (1.4 - 0.4 * u), sp = (1.4 - 0.8 * u) * 3.53 / 1.35;
      r.position.lerpVectors(this.from, this.spot, s);
      this.walkPh += dt * sp * 4.2; av.walk(this.walkPh, clamp(sp / 2.6, 0.5, 1));
      r.rotation.y = this.inYaw;
    } else if (t < 1.7) {
      // turn around to face the room
      const u = (t - 1.35) / 0.35; r.position.copy(this.spot);
      r.rotation.y = this.inYaw + angDiff(this.inYaw, 0) * easeIO(u);
      this.walkPh += dt * 6; av.walk(this.walkPh, (1 - u) * 0.5); av.blend(P.IDLE, P.IDLE, 1);
    } else if (k < 0) {
      this.once('grip', true, () => this.hold('stab'));
      const u = clamp((t - 1.7) / 0.35, 0, 1); r.rotation.y = 0; av.blend(P.IDLE, P.RAISE, easeIO(u)); av.breathe(t);
    } else if (k < TL.impact) {
      if (k < 0.28) { av.blend(P.RAISE, P.RAISE, 1); av.j.shR.rotation.x -= Math.min(1, k / 0.28) * 0.12; }
      else if (k < TL.stab) { const u = (k - 0.28) / (TL.stab - 0.28); av.blend(P.RAISE, P.STAB, u * u); }
      else { av.blend(P.STAB, P.STAB, 1); const u = (k - TL.stab) / (TL.impact - TL.stab); av.j.spine.rotation.x += Math.sin(u * Math.PI) * 0.08; }
      av.j.hips.position.y = av.rest.hips.y - 0.04 * clamp((k - 0.28) / 0.17, 0, 1);
      this.once('stab', k >= TL.stab, () => this.hold('belly'));
    } else if (k < TL.lift) {
      av.blend(P.PIERCED, P.PIERCED, 1);
      const tr = 0.012; av.j.spine.rotation.z += Math.sin(t * 37) * tr; av.j.head.rotation.x += Math.sin(t * 29) * tr; av.j.shL.rotation.z += Math.sin(t * 31) * tr; av.j.shR.rotation.z += Math.sin(t * 33) * tr;
    } else if (k < TL.clear) {
      this.once('pull', k >= TL.lift + 0.03, () => this.hold('pull'));
      av.blend(P.PIERCED, P.PULL, 1 - Math.pow(1 - clamp((k - TL.lift) / 0.07, 0, 1), 2));
    } else {
      this.once('drop', true, () => this.hold('none'));
      av.blend(P.PULL, P.STAND, easeIO(clamp((k - TL.clear) / 0.45, 0, 1))); av.breathe(t);
    }
  },

  /* ---------------- camera ---------------- */
  cam(dt, k) {
    const cam = R.camera, A = this.spot, TL = ROLL_TL;
    const wantFov = Math.max(46, 2 * Math.atan(Math.tan(37 * Math.PI / 180) / cam.aspect) * 180 / Math.PI);
    if (Math.abs(cam.fov - wantFov) > 0.5) R.setFov(wantFov);
    if (k < 0 || k >= TL.clear || this.leaveT >= 0) {
      // the hideout view, with the same gentle mouse parallax as the hub
      const W = this.W, mx = clamp((Input.mouse.x / innerWidth - 0.5) || 0, -0.5, 0.5), my = clamp((Input.mouse.y / innerHeight - 0.5) || 0, -0.5, 0.5);
      Hub.fx = damp(Hub.fx || 0, mx, 3.2, dt); Hub.fy = damp(Hub.fy || 0, my, 3.2, dt);
      const cp = W.cam.pos;
      cam.position.set(cp.x + Hub.fx * 0.3, cp.y - Hub.fy * 0.12, cp.z);
      cam.lookAt(W.cam.look.x + Hub.fx * 0.3, W.cam.look.y - Hub.fy * 0.12, W.cam.look.z);
      cam.rotateY(-Hub.fx * 0.16); cam.rotateX(-Hub.fy * 0.09);
    } else if (k < TL.impact) {
      // the cut: close, low, three-quarters on
      cam.position.set(A.x - 0.78 + k * 0.05, A.y + 1.3, A.z + 2.05 - k * 0.12);
      cam.lookAt(A.x + 0.05, A.y + 1.26, A.z);
    } else {
      // square on, slowly pushing in
      const u = (k - TL.impact) / (TL.lift - TL.impact);
      cam.position.set(A.x, A.y + 1.0, A.z + 2.85 - 0.2 * Math.min(1, u));
      cam.lookAt(A.x, A.y + 0.94, A.z);
    }
    this.shake = Math.max(0, this.shake - dt * 3.5);
    if (this.shake > 0) { const s = this.shake * this.shake * 0.05; cam.position.x += rand(-s, s); cam.position.y += rand(-s, s); }
  },

  /* ---------------- the crew stop, look, flinch, react ---------------- */
  crew(dt, t, k) {
    const W = this.W;
    W.watchAt.copy(this.av.root.position); W.watchAt.y += 1.25;
    this.flinch = Math.max(0, this.flinch - dt * 2.2);
    for (const n of W.npcs) {
      if (!ROLL_CREW[n.id]) continue;
      const want = t > 0.15 && !this.released ? 1 : 0;
      n.still = damp(n.still || 0, want, 3.2, dt);
      n.lookW = damp(n.lookW || 0, want, 3.6, dt);
      n.act = damp(n.act || 0, this.speaker === n.id ? 1 : 0, 5, dt);
      n.flinch = this.flinch * (n.flinchK || 1);
    }
  },

  /* ---------------- your Stand shows up behind you after the flash ---------------- */
  standFx(dt, t, k) {
    const TL = ROLL_TL, av = this.av;
    this.once('stand', k >= TL.clear, () => {
      try {
        const st = makeStand(this.id, (Save.data.eq.skins || {})[this.id] || null);
        this.stand = st; this.standT = 0;
        if (st.kind === 'hand') { SF.knifeToHand(st.knife, av); st.knife.g.scale.setScalar(0.001); }
        else if (st.kind === 'body') this.hov = hustleOverlay(av);
        else { st.root.position.copy(this.spot).add(V3(0.62, (STANDS[this.id] && STANDS[this.id].lift) || 0, -0.95)); st.root.rotation.y = -0.15; st.root.scale.setScalar(0.001); this.W.scene.add(st.root); }
      } catch (e) { console.warn('stand preview', e); this.stand = null; }
    });
    const st = this.stand; if (!st) return;
    this.standT += dt;
    const out = this.leaveT >= 0 ? clamp(this.leaveT / 0.3, 0, 1) : 0, here = this.leaveT < 0;
    const sIn = easeOutBack(clamp(this.standT / 0.4, 0, 1)), kk = smooth(clamp(this.standT / 0.45, 0, 1));
    if (st.kind === 'hand') {
      // Big Mouth is the knife that shows up in your hand: you hold it up, it glints, the air it cuts turns to cloud
      // brandished up at your side, blade up and edge out, seen side-on from the crew's view (and a bit bigger so it reads)
      st.knife.g.scale.setScalar(Math.max(0.001, 1.6 * sIn * (1 - out)));
      if (here) {
        const F = { shR: [-0.2, 0, -0.85], elR: [-0.25, 0, -0.55] };
        for (const j in F) { const r = av.j[j].rotation, f = F[j]; r.set(lerp(r.x, f[0], kk), lerp(r.y, f[1], kk), lerp(r.z, f[2], kk)); }
      }
      av.root.updateMatrixWorld(true);
      const bd = V3(-1, 0.8, 0.15).normalize(); // out and up on a diagonal, below the card that slides in above
      SF.orientKnife(st.knife.g, bd, V3(-0.6, -1, 0), av.j.handR.getWorldQuaternion(new THREE.Quaternion()));
      const gl = out < 1 && (this.standT < 0.7 || Math.sin(t * 1.4) > 0.92);
      st.knife.tip.visible = gl; st.knife.edge.visible = gl; if (gl) st.knife.tip.scale.setScalar(0.08 + Math.abs(Math.sin(t * 14)) * 0.05);
      this.once('bmCut', this.standT > 0.3, () => {
        const p = st.knife.g.getWorldPosition(V3());
        SF.clouds(p.clone().addScaledVector(bd, 0.18).add(V3(0, -0.08, -0.1)), p.clone().addScaledVector(bd, 0.66).add(V3(0, 0.08, -0.1)), 5, 1.1); S9.gleam();
        FX.text(p.clone().addScaledVector(bd, 0.5).add(V3(-0.2, -0.35, 0.15)), 'ドドド', '#ff2a3a', 0.34, 1.6);
      });
    } else if (st.kind === 'body') {
      // the HUSTLE is your own muscles: they swell, tremble, and you flex
      this.hov.k = Math.max(0, sIn * (1 - out)); this.hov.apply(t);
      if (here) {
        const F = { shL: [0, 0, 1.45], shR: [0, 0, -1.45], elL: [0, 0, 1.7], elR: [0, 0, -1.7], head: [-0.12, 0, 0] };
        for (const j in F) { const r = av.j[j].rotation, f = F[j]; r.set(lerp(r.x, f[0], kk), lerp(r.y, f[1], kk), lerp(r.z, f[2], kk)); }
        for (const j of [av.j.elL, av.j.elR, av.j.shL, av.j.shR]) j.rotation.z += rand(-0.025, 0.025) * kk;
      }
      this.once('hustle', this.standT > 0.12, () => { FX9.hustleSprite(this.spot.clone().add(V3(0, 0.75, 0.4))); /* low, so the card above doesn't cover it */ S9.roar(); });
    } else {
      // November Rain steps up behind you
      st.root.scale.setScalar(Math.max(0.001, sIn * (1 - out)));
      st.idle(t, dt);
      this.once('splash', this.standT > 0.05, () => { const p = st.root.position.clone().add(V3(0, 0.1, 0)); FX9.splash(p, 16, 3.2); FX.ring(p, '#7fd8ff', 2.2, 0.5); S9.splash(p); });
    }
  },

  /* ---------------- leaving: the Stand fades, you walk off ---------------- */
  leave(dt) {
    this.leaveT += dt;
    const u = this.leaveT, av = this.av, r = av.root;
    const outYaw = Math.atan2(this.from.x - this.spot.x, this.from.z - this.spot.z);
    this.once('standOut', u > 0.01, () => { Sfx.whoosh(); });
    av.resetPose();
    if (u < 0.45) { r.rotation.y = outYaw * easeIO(clamp((u - 0.1) / 0.35, 0, 1)); av.blend(ROLL_POSE.STAND, ROLL_POSE.STAND, 1); av.breathe(this.t); }
    else {
      const w = clamp((u - 0.45) / 1.35, 0, 1), s = w * w * (1.6 - 0.6 * w);
      r.position.lerpVectors(this.spot, this.from, s); r.rotation.y = outYaw;
      this.walkPh += dt * 10; av.walk(this.walkPh, 0.9);
    }
    if (u > 0.9) this.released = true;
    if (u >= 1.85) this.finish();
  },

  /* ---------------- the card: what you got ---------------- */
  showCard() {
    const def = STANDS[this.id], RR = RARITY[this.rar] || { name: this.rar, color: '#ffffff' };
    const ok = h('button', { class: 'btn gold' }, 'Nice');
    const was = !this.prev ? 'Your Stand. Press R in the field (mask on) to summon it.'
      : this.prev === this.id ? 'Same Stand again. You keep it.'
        : `Replaced 「${STANDS[this.prev] ? STANDS[this.prev].name : this.prev}」. You only get one Stand.`;
    const el = this.card = h('div', { id: 'rollCard', class: 'box', style: `--rc:${RR.color}` },
      h('div', { class: 'rar' }, RR.name.toUpperCase()),
      h('div', { class: 'nm' }, `「${def.name}」`),
      h('div', { class: 'ab' }, def.ability || ''),
      h('div', { class: 'ds' }, def.desc || ''),
      h('div', { class: 'was' }, was),
      h('div', { class: 'row' }, ok));
    document.body.append(el);
    const close = () => { if (this.closed) return; this.closed = true; el.classList.add('out'); setTimeout(() => el.remove(), 320); };
    ok.onclick = e => { e.stopPropagation(); Sfx.click(); close(); };
  },

  /* ---------------- the crew say what they think ---------------- */
  async talk() {
    const ids = Object.keys(ROLL_CREW);
    let order = ids.slice().sort(() => Math.random() - 0.5);
    if (this.rar === 'pinnacle') order = ['paco', ...order.filter(x => x !== 'paco')];
    order = order.slice(0, ROLL_TALKERS[this.rar] || 1);
    for (const id of order) {
      if (!this.active || Game.state !== 'hub') break;
      const c = ROLL_CREW[id];
      this.speaker = id;
      await UI.dlg.say(c.name, ROLL_LINES[this.rar][id], { pitch: c.pitch, cps: 40, auto: 1700 });
    }
    this.speaker = null; this.talkDone = true;
    if (Game.state === 'hub') UI.dlg.hide();
  },

  finish() {
    const W = this.W;
    this.dispose();
    if (World.cur === W && Game.state === 'hub') {
      $('#hubHud').hidden = false; Hub.refreshHud();
      // let the crew go back to what they were doing
      const rel = dt => {
        let any = false;
        for (const n of W.npcs) if (ROLL_CREW[n.id]) {
          n.still = damp(n.still || 0, 0, 2.2, dt); n.lookW = damp(n.lookW || 0, 0, 2.6, dt); n.act = damp(n.act || 0, 0, 4, dt); n.flinch = 0;
          if (n.still > 0.005 || n.lookW > 0.005 || n.act > 0.005) any = true; else { n.still = n.lookW = n.act = 0; }
        }
        if (!any) { const i = W.updaters.indexOf(rel); if (i >= 0) W.updaters.splice(i, 1); }
      };
      W.updaters.push(rel);
    }
  },
  dispose() {
    this.active = false; this.fxOn = false;
    if (this.card) { this.card.remove(); this.card = null; }
    const W = this.W;
    if (this.av) { this.av.root.parent && this.av.root.parent.remove(this.av.root); this.av.dispose(); this.av = null; }
    if (this.arrow) { this.arrow.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.arrow = null; }
    if (this.stand) { const r = this.stand.root; r.parent && r.parent.remove(r); r.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.stand = null; }
    this.hov = null;
    if (World.cur === W) { for (const e of FX.list) e.t = e.life; FX.update(0); } // the clouds and text the reveal left behind
    this.P = [];
    if (W && W.npcs) for (const n of W.npcs) if (ROLL_CREW[n.id]) n.flinch = 0;
  },
  /* the world changed under us (a heist started, the page is leaving the hub) */
  abort() { const W = this.W; this.dispose(); if (W && W.npcs) for (const n of W.npcs) if (ROLL_CREW[n.id]) { n.still = n.lookW = n.act = 0; } },

  /* ---------------- sound ---------------- */
  sounds(dt, t, k) {
    const TL = ROLL_TL, S = Sfx;
    if (!S.ctx) return;
    // footsteps while walking in
    if (t < 1.6) { const s = Math.sin(this.walkPh); if ((this._lastS || 0) < 0 && s >= 0 || (this._lastS || 0) > 0 && s <= 0) S.step(); this._lastS = s; }
    this.once('raise', t >= 1.72, () => S.noise({ type: 'bandpass', freq: 700, sweep: 2600, q: 1.4, gain: 0.16, dur: 0.3 }));
    this.once('cut', k >= 0, () => { S.tone({ freq: 46, to: 38, type: 'sine', gain: 0.35, dur: 0.6 }); S.noise({ type: 'lowpass', freq: 300, gain: 0.2, dur: 0.4 }); });
    this.once('glint', k >= TL.flare0, () => { S.tone({ freq: 2400, to: 3800, type: 'sine', gain: 0.05, dur: 0.22 }); S.tone({ freq: 3600, type: 'triangle', gain: 0.03, dur: 0.3, delay: 0.03 }); });
    this.once('stabS', k >= TL.stab, () => { S.noise({ type: 'lowpass', freq: 800, gain: 0.55, dur: 0.12 }); S.tone({ freq: 120, to: 45, gain: 0.5, dur: 0.18 }); S.noise({ type: 'bandpass', freq: 2600, q: 2, gain: 0.16, dur: 0.08, delay: 0.02 }); });
    this.once('impact', k >= TL.impact, () => {
      this.shake = 1; this.flinch = 1;
      S.noise({ type: 'bandpass', freq: 3200, sweep: 500, q: 0.8, gain: 0.6, dur: 0.9 }); S.tone({ freq: 72, to: 34, gain: 0.7, dur: 0.8 });
      for (const [i, f] of [880, 1320, 1760].entries()) S.tone({ freq: f, type: 'triangle', gain: 0.035, dur: 1.1, delay: i * 0.03 });
      S.tone({ freq: 55, to: 82, type: 'sawtooth', gain: 0.045, dur: 1.0, attack: 0.3 });
    });
    if (k >= 0.85 && k < TL.aura) { this.tinkT -= dt; if (this.tinkT <= 0) { this.tinkT = rand(0.08, 0.16); S.tone({ freq: rand(2600, 4400), type: 'sine', gain: 0.018, dur: 0.07 }); } }
    this.once('ignite', k >= TL.aura, () => {
      this.shake = 0.7;
      S.noise({ type: 'bandpass', freq: 260, sweep: 3200, q: 1, gain: 0.6, dur: 0.55 }); S.tone({ freq: 110, to: 230, type: 'sawtooth', gain: 0.07, dur: 0.6 });
    });
    if (k >= TL.aura && k < TL.lift) { this.crackT -= dt; if (this.crackT <= 0) { this.crackT = rand(0.03, 0.09); S.noise({ type: 'highpass', freq: rand(1800, 4200), gain: rand(0.03, 0.08), dur: rand(0.02, 0.06) }); } }
    this.once('shift', k >= TL.shift0, () => { S.tone({ freq: 330, to: 990, type: 'triangle', gain: 0.07, dur: 0.45 }); S.noise({ type: 'bandpass', freq: 1200, sweep: 5200, q: 1.2, gain: 0.18, dur: 0.45 }); });
    this.once('chord', k >= TL.shift1, () => { this.palB.chord.forEach((f, i) => S.tone({ freq: f, type: 'triangle', gain: 0.06, dur: 1.5, delay: i * 0.045 })); });
    this.once('flash', k >= TL.lift + 0.05, () => { this.shake = 1; this.flinch = 1; S.noise({ type: 'lowpass', freq: 1400, sweep: 140, gain: 1.0, dur: 0.9 }); S.tone({ freq: 62, to: 26, gain: 0.9, dur: 0.7 }); S.tone({ freq: 1760, type: 'sine', gain: 0.05, dur: 1.0 }); });
    this.once('crack', k >= TL.clear, () => { S.noise({ type: 'highpass', freq: 1500, gain: 0.45, dur: 0.22 }); S.noise({ type: 'highpass', freq: 2200, gain: 0.35, dur: 0.18, delay: 0.09 }); });
  },

  /* ---------------- rendering (replaces R.render while the effect is on screen) ---------------- */
  sizeFx() {
    const q = Math.min(1, 1280 / innerWidth), w = Math.max(2, Math.round(innerWidth * q)), hh = Math.max(2, Math.round(innerHeight * q));
    if (this.fw === w && this.fh === hh && this.texB) return;
    this.fw = w; this.fh = hh;
    for (const c of [this.cvB, this.cvF]) { c.width = w; c.height = hh; }
    for (const [key, cv, Q] of [['texB', this.cvB, this.backQ], ['texF', this.cvF, this.frontQ]]) {
      if (this[key]) this[key].dispose();
      const tx = this[key] = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
      Q.q.material.map = tx; Q.q.material.needsUpdate = true;
    }
  },
  render() {
    const r = R.renderer, cam = R.camera, size = r.getDrawingBufferSize(this._v2);
    if (!this.rt || this.rt.width !== size.x || this.rt.height !== size.y) {
      if (this.rt) this.rt.dispose();
      this.rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    }
    const sil = this.silOn;
    if (sil) this.avScene.add(this.av.root);
    r.setRenderTarget(this.rt); r.clear(); r.render(R.scene, cam);
    r.setRenderTarget(null); r.clear();
    this.post.uniforms.tScene.value = this.rt.texture;
    r.render(this.postScene, this.oCam);
    r.render(this.backQ.s, this.oCam);
    if (sil) { r.clearDepth(); r.render(this.avScene, cam); this.W.scene.add(this.av.root); }
    r.render(this.frontQ.s, this.oCam);
  },
  scr(v) { const p = v.clone().project(R.camera); return { x: (p.x + 1) / 2 * this.fw, y: (1 - p.y) / 2 * this.fh, u: (p.x + 1) / 2, v: (p.y + 1) / 2 }; },

  drawFx(dt, k) {
    this.sizeFx();
    const TL = ROLL_TL, gB = this.gB, gF = this.gF, fw = this.fw, fh = this.fh;
    for (const g of [gB, gF]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, fw, fh); g.globalCompositeOperation = 'lighter'; }
    R.camera.updateMatrixWorld(); this.av.root.updateMatrixWorld(true);
    const root = this.av.root.position;
    const c = this.scr(V3(root.x, root.y + 0.98, root.z)), top = this.scr(V3(root.x, root.y + 1.86, root.z)), bot = this.scr(root);
    const H = this.H = Math.max(10, bot.y - top.y), cx = this.cx = c.x, cy = this.cy = c.y; this.footY = bot.y;
    const se = this.se = smoothstep(TL.shift0, TL.shift1, k);
    const col = this.col = {}; for (const n of ['glow', 'edge', 'core', 'beam', 'spark']) col[n] = rmix(this.cA[n], this.cB[n], se);
    const A = this.palA, B = this.palB;

    // ---- the outline (rendered as its own pass on top of the graded room) ----
    this.silOn = k >= TL.impact && k < TL.clear;
    if (this.silOn) { const v = rkey(ROLL_SIL, k); this.silMat.color.setRGB(v, v, v).convertSRGBToLinear(); }

    // ---- 1. glint on the arrowhead (front) ----
    if (k >= TL.flare0 && k < TL.flare1 + 0.02 && this.arrow) {
      const tp = this.scr(this.arrow.localToWorld(this.arrow.tip.clone()));
      const a = k < TL.flare1 - 0.04 ? 1 : clamp((TL.flare1 + 0.02 - k) / 0.06, 0, 1);
      this.drawFlare(gF, tp.x, tp.y, H, a * (1 - 0.15 * (k - TL.flare0) / 0.15));
    }
    // ---- 2. impact: bloom, light spikes, the horizontal streak (back) ----
    if (k >= TL.impact && k < TL.impact + 0.3) {
      const a = rkey([[TL.impact, 1], [TL.impact + 0.05, 0.85], [TL.impact + 0.14, 0.35], [TL.impact + 0.22, 0]], k);
      let gr = gB.createRadialGradient(cx, cy, 0, cx, cy, 0.62 * H);
      gr.addColorStop(0, rcss([255, 255, 255], a)); gr.addColorStop(0.45, rcss([255, 240, 255], a * 0.75)); gr.addColorStop(1, rcss([230, 160, 255], 0));
      gB.fillStyle = gr; gB.fillRect(cx - H, cy - H, 2 * H, 2 * H);
      if (!this.spikes) this.spikes = Array.from({ length: 11 }, (_, i) => ({ ang: (i / 11) * TAU + rand(-0.2, 0.2), len: rand(1.1, 2.1), w: rand(0.01, 0.018) }));
      for (const s of this.spikes) this.drawSpike(gB, cx, cy, s.ang, s.len * H, s.w * H, [255, 250, 255], a);
      const ly = cy - 0.12 * H; gr = gB.createLinearGradient(0, 0, fw, 0);
      gr.addColorStop(0, rcss([255, 120, 230], 0)); gr.addColorStop(0.5, rcss([255, 235, 255], a)); gr.addColorStop(1, rcss([255, 120, 230], 0));
      gB.fillStyle = gr; gB.fillRect(0, ly - 0.012 * H, fw, 0.024 * H);
      gB.fillStyle = rcss([255, 110, 220], a * 0.25); gB.fillRect(0, ly - 0.05 * H, fw, 0.1 * H);
    }
    // ---- 3. beams of light from behind you (back) ----
    if (k >= TL.impact && k < TL.aura + 0.06) {
      const a = Math.min(1, (k - TL.impact) / 0.03) * (1 - smoothstep(TL.aura - 0.13, TL.aura + 0.05, k));
      const ox = cx, oy = cy - 0.1 * H, kk = k - TL.impact;
      for (const [deg, w, al, drift] of [[103, 0.13, 0.9, 6], [68, 0.05, 0.7, -5], [52, 0.035, 0.6, -8], [165, 0.1, 0.85, -10], [196, 0.09, 0.8, 8], [18, 0.1, 0.85, 9], [-12, 0.08, 0.75, -7]]) {
        const ang = (deg + drift * kk) * Math.PI / 180, pul = 0.85 + 0.15 * Math.sin(kk * 9 + deg);
        this.drawBeam(gB, ox, oy, ang, 3.2 * H, w * 1.25 * H, [255, 238, 255], this.cA.beam, Math.min(1, a * al * pul * 1.25));
      }
    }
    // ---- 4. crystal shards and magenta orbs ----
    if (k >= 0.85 && k < TL.aura) {
      this.once('shardBurst', true, () => { for (let i = 0; i < 4; i++) this.spawnShards(); });
      this.spawnAcc = (this.spawnAcc || 0) + dt * 14; while (this.spawnAcc > 1) { this.spawnAcc--; this.spawnShards(); }
    }
    if (k >= 1.1 && k < TL.aura + 0.1) { this.orbAcc = (this.orbAcc || 0) + dt * 9; while (this.orbAcc > 1) { this.orbAcc--; this.P.push({ kd: 'orb', x: rand(-1.1, 1.1), y: rand(-0.9, 0.5), r: rand(0.03, 0.06), vx: rand(-0.1, 0.1), vy: rand(-0.25, -0.05), age: 0, life: rand(0.3, 0.5), front: Math.random() < 0.3 }); } }
    // ---- 5. the aura ----
    if (k >= TL.aura && k < TL.clear) this.drawAura(dt, k);
    // ---- 6. the flash, then it lifts ----
    if (k >= TL.lift && k < TL.clear) {
      const a = rkey([[TL.lift, 0], [TL.lift + 0.07, 0.4], [TL.peak, 0.9], [TL.clear, 0.9]], k);
      const gr = gB.createLinearGradient(0, 0, 0, fh); gr.addColorStop(0, rcss([255, 255, 255], a)); gr.addColorStop(0.7, rcss([255, 255, 255], a * 0.8)); gr.addColorStop(1, rcss([245, 250, 245], a * 0.4));
      gB.fillStyle = gr; gB.fillRect(0, 0, fw, fh);
    }
    if (k >= TL.clear && k < TL.clear + 0.24) {
      const u = (k - TL.clear) / 0.24, edge = lerp(fh * 0.95, -0.05 * fh, Math.pow(u, 0.8)), a = 0.9 * (1 - u * 0.7);
      const gr = gF.createLinearGradient(0, 0, 0, Math.max(1, edge)); gr.addColorStop(0, rcss([255, 255, 255], a)); gr.addColorStop(0.75, rcss([245, 248, 255], a * 0.6)); gr.addColorStop(1, rcss([255, 255, 255], 0));
      gF.fillStyle = gr; gF.fillRect(0, 0, fw, Math.max(1, edge));
      this.once('afterFx', true, () => this.spawnAfter());
    }
    // ---- particles ----
    this.stepParticles(dt, k);

    // ---- grading the room ----
    const U = this.post.uniforms;
    U.uTime.value = this.t; U.uAsp.value = innerWidth / innerHeight; U.uC.value.set(c.u, c.v); U.uH.value = H / fh;
    U.uExpo.value = R.renderer.toneMappingExposure;
    U.uFlash.value = rkey(ROLL_FLASH, k);
    if (k < TL.impact) {
      U.uDark.value = 1; U.uDarkK.value = k < TL.flare0 ? 0.55 : 0.36;
      const fl = k >= TL.flare0 && k < TL.flare1 ? 1 - (k - TL.flare0) / (TL.flare1 - TL.flare0) : 0;
      U.uLift.value.set(0.24 * fl, 0.13 * fl, 0.28 * fl);
      U.uDuo.value = 0; U.uWash.value = 0; U.uGrain.value = 0.02;
    } else if (k < TL.clear) {
      U.uDark.value = 0; U.uLift.value.set(0, 0, 0);
      U.uDuo.value = lerp(A.duo, B.duo, se);
      U.uSh.value.set(...rmix(A.sh, B.sh, se)); U.uMid.value.set(...rmix(A.mid, B.mid, se)); U.uHi.value.set(...rmix(A.hi, B.hi, se));
      U.uWashCol.value.set(...rmix(A.wash, B.wash, se));
      const ig = smoothstep(TL.aura, TL.aura + 0.1, k);
      U.uWash.value = lerp(0.1, lerp(A.washAmt, B.washAmt, se), ig);
      U.uGrain.value = 0.06;
    } else { U.uDark.value = 0; U.uDuo.value = 0; U.uWash.value = 0; U.uGrain.value = 0; U.uLift.value.set(0, 0, 0); }

    this.texB.needsUpdate = true; this.texF.needsUpdate = true;
  },

  /* a lens glint: a hairline streak across the whole screen, a short vertical spike,
     a hot core and a broken rainbow halo up and to the right */
  drawFlare(g, x, y, H, a) {
    if (a <= 0.01) return;
    const fw = this.fw;
    g.save(); g.translate(x, y); g.scale(1, 0.011);
    let gr = g.createRadialGradient(0, 0, 0, 0, 0, fw * 0.8);
    gr.addColorStop(0, rcss([255, 255, 255], a)); gr.addColorStop(0.12, rcss([255, 255, 255], a * 0.9)); gr.addColorStop(0.45, rcss([240, 235, 255], a * 0.45)); gr.addColorStop(1, rcss([200, 200, 255], 0));
    g.fillStyle = gr; g.fillRect(-fw * 0.8, -fw * 0.8, fw * 1.6, fw * 1.6); g.restore();
    g.save(); g.translate(x, y); g.scale(0.022, 1);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 0.34 * H); gr.addColorStop(0, rcss([255, 255, 255], a)); gr.addColorStop(0.4, rcss([255, 255, 255], a * 0.6)); gr.addColorStop(1, rcss([255, 255, 255], 0));
    g.fillStyle = gr; g.fillRect(-0.34 * H, -0.34 * H, 0.68 * H, 0.68 * H); g.restore();
    for (const r of [Math.PI / 4, -Math.PI / 4]) {
      g.save(); g.translate(x, y); g.rotate(r); g.scale(0.04, 1);
      gr = g.createRadialGradient(0, 0, 0, 0, 0, 0.12 * H); gr.addColorStop(0, rcss([255, 255, 255], a * 0.7)); gr.addColorStop(1, rcss([255, 255, 255], 0));
      g.fillStyle = gr; g.fillRect(-0.12 * H, -0.12 * H, 0.24 * H, 0.24 * H); g.restore();
    }
    gr = g.createRadialGradient(x, y, 0, x, y, 0.15 * H); gr.addColorStop(0, rcss([255, 255, 255], a)); gr.addColorStop(0.35, rcss([255, 255, 255], a * 0.8)); gr.addColorStop(1, rcss([255, 255, 255], 0));
    g.fillStyle = gr; g.fillRect(x - 0.15 * H, y - 0.15 * H, 0.3 * H, 0.3 * H);
    for (const [dx, dy, r, cc, al] of [[0.12, -0.1, 0.11, [80, 255, 90], 0.55], [-0.1, -0.02, 0.08, [210, 255, 60], 0.45], [0.13, 0.06, 0.07, [60, 220, 255], 0.5], [0.04, 0.12, 0.06, [80, 110, 255], 0.4], [-0.02, -0.13, 0.06, [255, 210, 60], 0.4], [0.18, -0.02, 0.05, [255, 80, 220], 0.25]]) {
      const px = x + dx * H, py = y + dy * H, rr = r * H;
      gr = g.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, rcss(cc, al * a)); gr.addColorStop(0.6, rcss(cc, al * a * 0.5)); gr.addColorStop(1, rcss(cc, 0));
      g.fillStyle = gr; g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
  },
  drawSpike(g, x, y, ang, len, w, c, a) {
    if (a <= 0.01) return;
    const dx = Math.cos(ang), dy = -Math.sin(ang), px = -dy, py = dx;
    const gr = g.createLinearGradient(x, y, x + dx * len, y + dy * len);
    gr.addColorStop(0, rcss(c, a)); gr.addColorStop(0.5, rcss(c, a * 0.55)); gr.addColorStop(1, rcss(c, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x + px * w, y + py * w); g.lineTo(x + dx * len, y + dy * len); g.lineTo(x - px * w, y - py * w); g.closePath(); g.fill();
  },
  drawBeam(g, x, y, ang, len, w, core, edge, a) {
    if (a <= 0.01) return;
    g.save(); g.translate(x, y); g.rotate(-ang);
    const gr = g.createLinearGradient(0, -w / 2, 0, w / 2);
    gr.addColorStop(0, rcss(edge, 0)); gr.addColorStop(0.28, rcss(edge, a * 0.5)); gr.addColorStop(0.5, rcss(core, a)); gr.addColorStop(0.72, rcss(edge, a * 0.5)); gr.addColorStop(1, rcss(edge, 0));
    g.fillStyle = gr; g.fillRect(0.12 * len / 3.2, -w / 2, len, w); g.restore();
  },
  spawnShards() {
    const side = Math.random() < 0.5 ? -1 : 1, x0 = side * rand(0.32, 0.85), y0 = rand(-0.55, 0.55), n = 3 + (Math.random() * 3 | 0), front = Math.random() < 0.3;
    for (let i = 0; i < n; i++) this.P.push({ kd: 'shard', x: x0 + rand(-0.07, 0.07), y: y0 + rand(-0.1, 0.1), vx: rand(-0.04, 0.04), vy: rand(-0.55, -0.25), rot: rand(-0.5, 0.5), w: rand(0.018, 0.03), h: rand(0.04, 0.085), age: -i * 0.02, life: rand(0.4, 0.7), front });
  },

  /* the aura: a burning ring of light around you, with a bright inside, rising wisps,
     sparks, crackling arcs and (once it has its colour) soft smoke and light spikes */
  drawAura(dt, k) {
    const TL = ROLL_TL, g = this.gB, H = this.H, cx = this.cx, cy = this.cy, col = this.col, se = this.se, A = this.palA, B = this.palB;
    const ig = smoothstep(TL.aura, TL.aura + 0.12, k), sc = 0.78 + 0.22 * ig + (k < TL.aura + 0.15 ? 0.06 * Math.sin((k - TL.aura) / 0.15 * Math.PI) : 0);
    this.auraSc = sc;
    const pulse = 1 + Math.sin(k * 21) * 0.04;
    // outer haze
    const haze = lerp(A.haze, B.haze, se) * ig;
    let gr = g.createRadialGradient(cx, cy, 0.3 * H, cx, cy, 1.6 * H);
    gr.addColorStop(0, rcss(col.glow, haze)); gr.addColorStop(0.5, rcss(col.glow, haze * 0.45)); gr.addColorStop(1, rcss(col.glow, 0));
    g.fillStyle = gr; g.fillRect(cx - 1.6 * H, cy - 1.6 * H, 3.2 * H, 3.2 * H);
    // inside
    const fill = lerp(A.fill, B.fill, se) * ig * pulse;
    gr = g.createRadialGradient(cx, cy, 0, cx, cy, 0.72 * H * sc);
    gr.addColorStop(0, rcss(col.core, fill)); gr.addColorStop(0.55, rcss(col.core, fill * 0.85)); gr.addColorStop(0.85, rcss(col.glow, fill * 0.5)); gr.addColorStop(1, rcss(col.glow, 0));
    g.fillStyle = gr; g.fillRect(cx - H, cy - H, 2 * H, 2 * H);
    // light pooling on the floor
    g.save(); g.translate(cx, this.footY); g.scale(1, 0.24);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 1.05 * H); gr.addColorStop(0, rcss(col.core, 0.4 * ig)); gr.addColorStop(0.5, rcss(col.glow, 0.22 * ig)); gr.addColorStop(1, rcss(col.glow, 0));
    g.fillStyle = gr; g.fillRect(-1.05 * H, -1.05 * H, 2.1 * H, 2.1 * H); g.restore();
    // the ring itself, under the wisps so it never breaks up
    const R0 = 0.57 * H * sc;
    g.lineCap = 'round';
    g.beginPath(); g.ellipse(cx, cy, R0, R0 * 1.02, 0, 0, TAU);
    g.strokeStyle = rcss(col.glow, 0.16 * ig); g.lineWidth = 0.2 * H; g.stroke();
    g.strokeStyle = rcss(col.glow, 0.22 * ig); g.lineWidth = 0.09 * H; g.stroke();
    g.strokeStyle = rcss(col.core, 0.3 * ig); g.lineWidth = 0.035 * H; g.stroke();
    // spawn
    const wispRate = k < TL.aura + 0.12 ? 520 : 170;
    this.wispAcc = (this.wispAcc || 0) + dt * wispRate;
    while (this.wispAcc > 1) {
      this.wispAcc--;
      const a = Math.random() * TAU;
      this.P.push({ kd: 'wisp', a, da: rand(0.35, 1.05) * (Math.random() < 0.5 ? 1 : -1), r: rand(-0.07, 0.12), w: rand(0.02, 0.07), age: 0, life: rand(0.22, 0.5), va: rand(0.9, 2.4) * (Math.cos(a) >= 0 ? 1 : -1), vr: rand(0.05, 0.5), ph: Math.random() * TAU });
    }
    this.sparkAcc = (this.sparkAcc || 0) + dt * (k < TL.aura + 0.12 ? 260 : 60);
    while (this.sparkAcc > 1) { this.sparkAcc--; const a = Math.random() * TAU, sp = rand(0.5, 1.4); this.P.push({ kd: 'spark', x: Math.cos(a) * 0.57 * sc, y: -Math.sin(a) * 0.58 * sc, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp - 0.2, age: 0, life: rand(0.25, 0.55), s: rand(0.004, 0.009) }); }
    this.arcAcc = (this.arcAcc || 0) + dt * 7;
    while (this.arcAcc > 1) { this.arcAcc--; this.P.push({ kd: 'arc', pts: this.jag(Math.random() * TAU, 0.55 * sc, 6, 0.07), age: 0, life: 0.09 }); }
    if (se > 0.5) {
      this.puffAcc = (this.puffAcc || 0) + dt * 26 * (this.rar === 'pinnacle' ? 1.8 : 1);
      while (this.puffAcc > 1) { this.puffAcc--; const a = Math.random() * TAU; this.P.push({ kd: 'puff', a, r: rand(0.5, 0.78), s: rand(0.1, 0.22), age: 0, life: rand(0.45, 0.8), vr: rand(0.15, 0.4) }); }
      this.spkT = (this.spkT || 0) - dt;
      if (this.spkT <= 0) { this.spkT = rand(0.3, 0.6); const base = Math.random() * TAU; for (let i = 0; i < 3; i++) this.P.push({ kd: 'spk', ang: base + rand(-0.5, 0.5), len: rand(0.9, 1.6), age: 0, life: 0.12 }); }
    }
  },
  /* a jagged lightning path, outward from a point on the ring (in H units) */
  jag(a, r0, n, step) {
    const pts = []; let x = Math.cos(a) * r0, y = -Math.sin(a) * r0, d = a;
    pts.push([x, y]);
    for (let i = 0; i < n; i++) { d += rand(-0.7, 0.7); x += Math.cos(d) * step; y -= Math.sin(d) * step; pts.push([x, y]); }
    return pts;
  },
  /* after the flash: bolts striking the floor, sweeping crescents, falling sparkles */
  spawnAfter() {
    for (let i = 0; i < 3; i++) {
      const x = rand(0.25, 0.75) * (i % 2 ? -1 : 1), y0 = rand(-0.95, -0.6), pts = [[x + rand(-0.1, 0.1), y0]];
      let px = pts[0][0], py = y0; while (py < 0.95) { py += rand(0.08, 0.16); px += rand(-0.08, 0.08); pts.push([px, py]); }
      this.P.push({ kd: 'bolt', pts, age: -i * 0.06, life: 0.16, front: true });
    }
    if (this.rar !== 'pinnacle') for (let i = 0; i < 2; i++) { const a0 = rand(0, TAU); this.P.push({ kd: 'cres', a0, a1: a0 + rand(1.6, 2.4) * (i ? -1 : 1), r: rand(0.5, 0.7), age: -i * 0.07, life: 0.38, front: true }); }
    for (let i = 0; i < 40; i++) this.P.push({ kd: 'twk', x: rand(-0.9, 0.9), y: rand(-1.0, 0.6), vx: rand(-0.1, 0.1), vy: rand(0.1, 0.6), age: -rand(0, 0.25), life: rand(0.35, 0.7), s: rand(0.004, 0.01), front: true });
  },
  stepParticles(dt, k) {
    const H = this.H, cx = this.cx, cy = this.cy, col = this.col, P = this.P, gB = this.gB, gF = this.gF;
    const X = x => cx + x * H, Y = y => cy + y * H;
    const auraA = smoothstep(ROLL_TL.aura, ROLL_TL.aura + 0.08, k) * (k < ROLL_TL.clear ? 1 : 0);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.age += dt;
      if (p.age > p.life || (p.kd === 'wisp' || p.kd === 'puff' || p.kd === 'spark' || p.kd === 'arc' || p.kd === 'spk') && k >= ROLL_TL.clear) { P.splice(i, 1); continue; }
      if (p.age < 0) continue;
      const u = p.age / p.life, f = Math.sin(Math.PI * u), g = p.front ? gF : gB;
      switch (p.kd) {
        case 'shard': {
          p.x += p.vx * dt; p.y += p.vy * dt;
          const a = (u < 0.15 ? u / 0.15 : 1 - Math.max(0, u - 0.6) / 0.4) * (0.75 + 0.25 * Math.sin(p.age * 40 + p.x * 9));
          const x = X(p.x), y = Y(p.y), w = p.w * H, hh = p.h * H;
          const gr = g.createRadialGradient(x, y, 0, x, y, hh * 1.3); gr.addColorStop(0, rcss([190, 120, 255], 0.55 * a)); gr.addColorStop(1, rcss([150, 80, 255], 0));
          g.fillStyle = gr; g.fillRect(x - hh * 1.3, y - hh * 1.3, hh * 2.6, hh * 2.6);
          g.save(); g.translate(x, y); g.rotate(p.rot); g.fillStyle = rcss([255, 250, 255], 0.95 * a);
          g.beginPath(); g.ellipse(0, 0, w / 2, hh / 2, 0, 0, TAU); g.fill();
          g.strokeStyle = rcss([210, 160, 255], 0.8 * a); g.lineWidth = Math.max(1, w * 0.35); g.stroke(); g.restore();
          break;
        }
        case 'orb': {
          p.x += p.vx * dt; p.y += p.vy * dt;
          const x = X(p.x), y = Y(p.y), r = p.r * H, a = f;
          const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.8);
          gr.addColorStop(0, rcss([255, 215, 255], a)); gr.addColorStop(0.35, rcss([255, 70, 255], a * 0.95)); gr.addColorStop(0.6, rcss([240, 40, 230], a * 0.5)); gr.addColorStop(1, rcss([200, 20, 200], 0));
          g.fillStyle = gr; g.fillRect(x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
          break;
        }
        case 'wisp': {
          p.a += p.va * dt; p.r += p.vr * dt;
          const R0 = 0.57 * (this.auraSc || 1), a = f * auraA;
          if (a < 0.01) break;
          g.beginPath();
          for (let s = 0; s <= 7; s++) { const v = s / 7, an = p.a + p.da * v, rr = (R0 + p.r + Math.sin(p.ph + v * 5 + p.age * 9) * 0.025 + Math.sin(v * Math.PI) * 0.05) * H; const x = cx + Math.cos(an) * rr, y = cy - Math.sin(an) * rr * 1.02; s ? g.lineTo(x, y) : g.moveTo(x, y); }
          g.lineCap = 'round'; g.lineJoin = 'round';
          g.strokeStyle = rcss(col.glow, 0.1 * a); g.lineWidth = p.w * 3.4 * H; g.stroke();
          g.strokeStyle = rcss(col.glow, 0.3 * a); g.lineWidth = p.w * 1.7 * H; g.stroke();
          g.strokeStyle = rcss(col.core, 0.9 * a); g.lineWidth = p.w * 0.6 * H; g.stroke();
          break;
        }
        case 'spark': {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.4 * dt;
          const x = X(p.x), y = Y(p.y), a = (1 - u) * auraA;
          g.strokeStyle = rcss(col.spark, a); g.lineWidth = Math.max(1, p.s * H); g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.035 * H, y - p.vy * 0.035 * H); g.stroke();
          break;
        }
        case 'arc': {
          const a = (1 - u) * auraA; if (a < 0.01) break;
          g.beginPath(); p.pts.forEach(([x, y], j) => j ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
          g.lineJoin = 'miter';
          g.strokeStyle = rcss(col.edge, 0.45 * a); g.lineWidth = 0.022 * H; g.stroke();
          g.strokeStyle = rcss(col.core, 0.95 * a); g.lineWidth = Math.max(1, 0.006 * H); g.stroke();
          break;
        }
        case 'puff': {
          p.r += p.vr * dt;
          const x = cx + Math.cos(p.a) * p.r * H, y = cy - Math.sin(p.a) * p.r * H, r = p.s * H * (1 + u * 0.6), a = f * 0.22 * auraA;
          const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rcss(col.core, a)); gr.addColorStop(1, rcss(col.core, 0));
          g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
          break;
        }
        case 'spk': this.drawSpike(g, cx, cy, p.ang, p.len * H, 0.01 * H, col.core, (1 - u) * 0.8 * auraA); break;
        case 'bolt': {
          const a = u < 0.3 ? 1 : 1 - (u - 0.3) / 0.7;
          g.beginPath(); p.pts.forEach(([x, y], j) => j ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
          g.lineJoin = 'miter';
          g.strokeStyle = rcss(col.glow, 0.4 * a); g.lineWidth = 0.035 * H; g.stroke();
          g.strokeStyle = rcss(col.core, a); g.lineWidth = Math.max(1.5, 0.009 * H); g.stroke();
          break;
        }
        case 'cres': {
          const a = f, an0 = p.a0 + (p.a1 - p.a0) * Math.max(0, u - 0.25), an1 = p.a0 + (p.a1 - p.a0) * Math.min(1, u * 1.4);
          g.beginPath(); g.arc(cx, cy, p.r * H, -Math.max(an0, an1), -Math.min(an0, an1));
          g.lineCap = 'round';
          g.strokeStyle = rcss(col.glow, 0.35 * a); g.lineWidth = 0.05 * H; g.stroke();
          g.strokeStyle = rcss(col.core, 0.9 * a); g.lineWidth = 0.014 * H; g.stroke();
          break;
        }
        case 'twk': {
          p.x += p.vx * dt; p.y += p.vy * dt;
          const x = X(p.x), y = Y(p.y), a = f, r = p.s * H;
          g.fillStyle = rcss(col.spark, a); g.beginPath(); g.arc(x, y, Math.max(1, r), 0, TAU); g.fill();
          g.fillStyle = rcss(col.glow, a * 0.25); g.beginPath(); g.arc(x, y, Math.max(2, r * 3.5), 0, TAU); g.fill();
          break;
        }
      }
    }
  }
};

/* ---------------- hooks ---------------- */
{
  const _render = R.render.bind(R);
  R.render = function () {
    if (Roll.active && World.cur !== Roll.W) Roll.abort();
    if (Roll.active && Roll.fxOn) { try { Roll.render(); return; } catch (e) { console.error(e); Roll.fxOn = false; } }
    _render();
  };
  const _hubUpdate = Hub.update;
  Hub.update = function (dt) { if (Roll.active) { Roll.update(dt); return; } return _hubUpdate.call(this, dt); };
  /* one Stand slot: a roll replaces whatever you have (you can roll the same one again).
     Legendary and up asks first. */
  Game.useArrow = async function (id) {
    if (Roll.active || Roll.asking) return;
    const s = Save.data, it = ITEMS[id];
    if ((s.items[id] || 0) <= 0) return;
    const pool = it.pool.filter(x => STANDS[x]);
    if (!pool.length) { UI.toast('No Stands can be awakened yet. Your arrow is safe until they arrive.'); Sfx.deny(); return; }
    const cur = s.owned.stands[0] || null;
    if (cur && ROLL_ASK.includes(STANDS[cur].rarity)) {
      Roll.asking = true; const ok = await rollAsk(cur); Roll.asking = false;
      if (!ok || Roll.active || (s.items[id] || 0) <= 0) return;
    }
    // each arrow rolls a tier by its odds, then a Stand from that tier (the one you have included)
    const got = rollArrow(id); Roll.arrowId = id;
    s.items[id]--; s.owned.stands = [got]; s.eq.stand = got; Save.write();
    if (!Roll.play(got, cur)) this.reveal(got, cur);
  };
  /* menus show your Stand's idle animation (November Rain sways, the HUSTLE trembles, the knife glints) */
  const _pvFrame = Preview.frame;
  Preview.frame = function (dt) { const o = this.obj; if (o && o.idle) o.idle(this.t + dt, dt); return _pvFrame.call(this, dt); };
}
const ROLL_ASK = ['legendary', 'mythical', 'pinnacle'];
function rollAsk(cur) {
  Roll.init();
  return new Promise(res => {
    const def = STANDS[cur], RR = RARITY[def.rarity] || RARITY.common;
    const no = h('button', { class: 'btn gold' }, 'Keep it'), yes = h('button', { class: 'btn red' }, 'Roll anyway');
    const wrap = h('div', { id: 'rollAsk' }, h('div', { class: 'box', style: `--rc:${RR.color}` },
      h('div', { class: 'cap' }, 'Are you sure you want to roll?'), h('div', { class: 'rule' }),
      h('div', { class: 'tx' }, 'You only have one Stand slot. Rolling replaces ', h('b', { style: `color:${RR.color}` }, `「${def.name}」`), ` (${RR.name}). You might roll it again, or you might lose it for good.`),
      h('div', { class: 'tx', style: 'opacity:.75;font-size:.9em;margin-top:6px' }, 'To keep it, store it with Darby first: click the vault door in the garage.'),
      h('div', { class: 'row' }, no, yes)));
    const done = v => { wrap.remove(); removeEventListener('keydown', key, true); Sfx.click(); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    yes.onclick = () => done(true); no.onclick = () => done(false);
    wrap.onclick = e => { if (e.target === wrap) done(false); };
    addEventListener('keydown', key, true);
    document.body.append(wrap); Sfx.blip(520);
  });
}
