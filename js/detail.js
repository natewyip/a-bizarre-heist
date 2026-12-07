'use strict';
/* =========================================================
   detail.js — surface detail on every lit material in the
   game. A tileable grit / blotch / streak texture is blended
   into each MeshStandardMaterial with triplanar mapping in
   object space, so flat-coloured blocks pick up wear, stains,
   rain streaks and grain without any per-object UVs.
   Per material: material.userData.dt = 0..1.5 (strength);
   default 1 for plain colours, 0.55 for already-textured.
   ========================================================= */
const Detail = (() => {
  const N = 256;
  const rnd = mulberry32(90210);
  const data = new Uint8Array(N * N * 4);
  // tileable value noise on an n x n lattice
  const lattice = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const vn = (L, n, x, y) => {
    const fx = x * n / N, fy = y * n / N, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
    const g = (i, j) => L[((j % n + n) % n) * n + ((i % n + n) % n)];
    return lerp(lerp(g(x0, y0), g(x0 + 1, y0), u), lerp(g(x0, y0 + 1), g(x0 + 1, y0 + 1), u), v);
  };
  const L4 = lattice(4), L8 = lattice(8), L16 = lattice(16), L32 = lattice(32), L64 = lattice(64);
  // fine grain: per-pixel noise, softened once
  const grain = new Float32Array(N * N); for (let i = 0; i < grain.length; i++) grain[i] = rnd();
  const soft = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += grain[((y + j + N) % N) * N + ((x + i + N) % N)] * (i || j ? 0.09 : 0.28);
    soft[y * N + x] = s;
  }
  // streaks: drips that run down a wall (texture v = world up)
  const streak = new Float32Array(N * N);
  for (let k = 0; k < 70; k++) {
    const x = Math.floor(rnd() * N), y0 = Math.floor(rnd() * N), len = 20 + rnd() * 110, w = 1 + Math.floor(rnd() * 3), a = 0.25 + rnd() * 0.75;
    for (let t = 0; t < len; t++) for (let i = 0; i < w; i++) { const yy = (y0 - t + N * 4) % N, xx = (x + i) % N; streak[yy * N + xx] = Math.max(streak[yy * N + xx], a * (1 - t / len) * (i === 0 || i === w - 1 ? 0.6 : 1)); }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const r = clamp(0.5 + (soft[i] - 0.5) * 1.6 + (vn(L64, 64, x, y) - 0.5) * 0.5, 0, 1);
    const g = clamp(vn(L4, 4, x, y) * 0.35 + vn(L8, 8, x, y) * 0.3 + vn(L16, 16, x, y) * 0.22 + vn(L32, 32, x, y) * 0.13, 0, 1);
    const gg = clamp(0.5 + (g - 0.5) * 2.1, 0, 1);
    data[i * 4] = r * 255; data[i * 4 + 1] = gg * 255; data[i * 4 + 2] = clamp(streak[i], 0, 1) * 255; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;

  const VPARS = '#include <common>\nvarying vec3 vDtP;\nvarying vec3 vDtN;';
  const VMAIN = `#include <begin_vertex>
vDtP = transformed; vDtN = objectNormal;
#ifdef USE_INSTANCING
vDtP = (instanceMatrix * vec4(transformed, 1.0)).xyz; vDtN = mat3(instanceMatrix) * objectNormal;
#endif`;
  const FPARS = `#include <common>
varying vec3 vDtP;
varying vec3 vDtN;
uniform sampler2D uDtMap;
uniform float uDtAmt;
float dtH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dtNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dtH(i), dtH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(dtH(i + vec3(0.0, 1.0, 0.0)), dtH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(dtH(i + vec3(0.0, 0.0, 1.0)), dtH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(dtH(i + vec3(0.0, 1.0, 1.0)), dtH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
vec3 dtSample;`;
  const FCOLOR = `#include <color_fragment>
{
  vec3 w = abs(normalize(vDtN + 1e-5)); w = w * w; w = w * w; w /= (w.x + w.y + w.z);
  vec3 p = vDtP * 0.55;
  dtSample = texture2D(uDtMap, p.zy).rgb * w.x + texture2D(uDtMap, p.xz).rgb * w.y + texture2D(uDtMap, p.xy).rgb * w.z;
  vec2 fp = w.y > 0.5 ? vDtP.xz : (w.x > w.z ? vDtP.zy : vDtP.xy);
  float fine = texture2D(uDtMap, fp * 3.1 + 0.37).r;
  float big = dtNoise(vDtP * 0.09);
  float dk = (dtSample.g - 0.5) * 0.34 + (fine - 0.5) * 0.17 + (big - 0.5) * 0.24 - dtSample.b * 0.12 * (1.0 - w.y);
  diffuseColor.rgb *= max(0.0, 1.0 + dk * uDtAmt);
}`;
  const FROUGH = `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.0 + ((dtSample.r - 0.5) * 0.45 + dtSample.b * 0.25) * uDtAmt), 0.04, 1.0);`;

  // one shared function on the prototype: every standard material gets the same program variant (the strength is a uniform)
  THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (sh) {
    const ud = this.userData || {};
    const amt = ud.dt != null ? ud.dt : (this.transparent && this.opacity < 0.95 ? 0.25 : this.map ? 0.55 : 1.0);
    sh.uniforms.uDtMap = { value: tex };
    sh.uniforms.uDtAmt = { value: amt };
    this._dtU = sh.uniforms.uDtAmt;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VPARS).replace('#include <begin_vertex>', VMAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FPARS).replace('#include <color_fragment>', FCOLOR).replace('#include <roughnessmap_fragment>', FROUGH);
  };
  return { tex, set(m, k) { m.userData.dt = k; if (m._dtU) m._dtU.value = k; } };
})();
