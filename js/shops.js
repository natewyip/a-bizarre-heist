'use strict';
/* =========================================================
   shops.js — Kalihi's storefronts are real shops: a glass
   front with a door that swings open as you walk through it,
   a counter with a register and a clerk behind it, and the
   fittings of the trade (plate lunch tables, aisles, barber
   chairs, washers, jewelry cases, arcade cabinets...).
   Every one of them sells something, and every one of them
   can be robbed (open.js and citylife.js run that side).
   ========================================================= */
const SHOP_DEFS = [
  ['ONO PLATE LUNCH', '#c0392b', 'food'], ['KALIHI NAILS & SPA', '#d35d9a', 'salon'], ['ISLAND CELLULAR', '#2a6fb0', 'cell'],
  ["MAMA'S MANAPUA", '#b5651d', 'bakery'], ['808 LAUNDROMAT', '#1f8a8a', 'laundry'], ['ALOHA PAWN', '#3d3d3d', 'pawn'],
  ['KING ST LIQUOR', '#7a1f2b', 'liquor'], ['LUCKY TEN TAILOR', '#6b3fa0', 'tailor'], ['POKE STOP', '#127a5a', 'food'],
  ['GAME ROOM 808', '#2b1b5e', 'arcade'], ['KALIHI FLORIST', '#4a8a2a', 'florist'], ['FOREVER GOLD JEWELRY', '#9a7b1a', 'jewelry'],
  ['HALE BARBERSHOP', '#2c3e50', 'barber'], ['NORTH SHORE SURF', '#1c7fb0', 'surf'], ['DA KINE MART', '#a0522d', 'mart'],
  ['BOBA BAY TEA', '#8a5cc2', 'cafe'], ['PALAMA DRUGS', '#d0342c', 'pharmacy'], ['KAM BOWL SAIMIN', '#8e2b2b', 'food'],
  ['KALIHI KICKS', '#e0662a', 'shoes'], ['PALAMA BAKERY', '#c27c3a', 'bakery']
];
/* what each trade looks like, what's in the till, and what you can buy at the counter */
const SHOP_KINDS = {
  food: { floor: 'tile', wall: '#f6e5cf', till: [160, 420], svc: { text: 'Buy a plate lunch ($8) · +35 health', cost: 8, heal: 35, msg: 'Two scoop rice, mac salad. +35 health' } },
  cafe: { floor: 'wood', wall: '#efe4f7', till: [140, 360], svc: { text: 'Buy a boba tea ($6) · +20 health', cost: 6, heal: 20, msg: 'Taro milk tea, extra boba. +20 health' } },
  bakery: { floor: 'tile', wall: '#fbeedd', till: [150, 380], svc: { text: 'Buy a box of malasadas ($7) · +30 health', cost: 7, heal: 30, msg: 'Still warm. +30 health' } },
  mart: { floor: 'tile', wall: '#eef1f4', till: [250, 620], svc: { text: 'Buy a spam musubi ($5) · +25 health', cost: 5, heal: 25, msg: 'Spam musubi. +25 health' } },
  liquor: { floor: 'tile', wall: '#f1e9e4', till: [300, 700], svc: { text: 'Buy a can of Hawaiian Sun ($3) · +12 health', cost: 3, heal: 12, msg: 'Lilikoi passion. +12 health' } },
  pharmacy: { floor: 'tile', wall: '#f3f7f7', till: [280, 650], svc: { text: 'Buy a first aid kit ($40) · full health', cost: 40, heal: 999, msg: 'Bandaged up. Full health' } },
  salon: { floor: 'tile', wall: '#fbe6ef', till: [140, 340], svc: { text: 'Get your nails done ($30)', cost: 30, heal: 10, msg: 'Fresh set. Feeling good.' } },
  barber: { floor: 'wood', wall: '#e9edf1', till: [130, 320], svc: { text: 'Get a fresh cut ($40)', cost: 40, disguise: 1, label: 'Fresh haircut' } },
  tailor: { floor: 'wood', wall: '#efe9f6', till: [180, 420], svc: { text: 'Buy a new aloha shirt ($90)', cost: 90, disguise: 2, label: 'New aloha shirt' } },
  laundry: { floor: 'tile', wall: '#e6f4f3', till: [90, 260], svc: { text: 'Wash your clothes ($6)', cost: 6, disguise: 1, label: 'Clean clothes' } },
  cell: { floor: 'tile', wall: '#eef3fa', till: [380, 900], svc: { text: 'Buy a burner phone ($50)', cost: 50, msg: 'A prepaid burner. Nobody has this number.' } },
  pawn: { floor: 'wood', wall: '#ece6dc', till: [450, 1000], cases: true, svc: { text: 'Buy a box of ammo ($60)', cost: 60, ammo: true } },
  jewelry: { floor: 'carpet', wall: '#f3ecdc', till: [600, 1300], cases: true, svc: null },
  florist: { floor: 'tile', wall: '#eef6e8', till: [120, 300], svc: { text: 'Buy a lei ($15)', cost: 15, heal: 8, msg: 'Plumeria lei. Aloha!' } },
  surf: { floor: 'wood', wall: '#e3f2f8', till: [220, 520], svc: { text: 'Buy board wax ($4)', cost: 4, msg: 'Sticky Bumps, cool water. Smells like coconut.' } },
  arcade: { floor: 'dark', wall: '#251a45', till: [200, 480], svc: { text: 'Play a round ($2)', cost: 2, arcade: true } },
  shoes: { floor: 'wood', wall: '#f5ece4', till: [250, 560], svc: { text: 'Buy fresh kicks ($80)', cost: 80, disguise: 1, label: 'New kicks' } }
};

const OahuShops = {
  i: 0,
  reset() { this.i = 0; this._m = null; },
  next() { return SHOP_DEFS[this.i++ % SHOP_DEFS.length]; },
  tex(k, w, h, fn) { const key = 'ow_shop_' + k; return Tex._c[key] || (Tex._c[key] = Tex.make(w, h, fn)); },
  /* shared materials for every shop in this world */
  mats(K) {
    if (this._m && this._m.W === K.W) return this._m;
    const std = K.std, M = K.M, cache = {};
    const stucco = this.tex('stucco', 256, 256, (g, w, h) => { g.fillStyle = '#ebe6dc'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 2600, ['#ddd7cb', '#f7f4ee', '#d2ccbf'], 1, 3, 0.6); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, h - 10, w, 10); });
    const carpet = this.tex('carpet', 128, 128, (g, w, h) => { g.fillStyle = '#4a1f2c'; g.fillRect(0, 0, w, h); Tex.speckle(g, w, h, 3000, ['#3a1621', '#5c2a38'], 1, 2, 0.7); });
    const dark = this.tex('arcfloor', 128, 128, (g, w, h) => { g.fillStyle = '#16131f'; g.fillRect(0, 0, w, h); const c = ['#ff3fa4', '#3fe0ff', '#ffe23f', '#7dff5a']; const rr = mulberry32(9); for (let i = 0; i < 40; i++) { g.fillStyle = c[i % 4]; g.globalAlpha = 0.6; g.beginPath(); g.arc(rr() * w, rr() * h, 1.5 + rr() * 2.5, 0, TAU); g.fill(); } g.globalAlpha = 1; });
    const m = {
      W: K.W,
      ext: std('#ffffff', 0.92, 0, { map: stucco }), kick: std('#2a2c30', 0.55, 0.3), frame: std('#1d1f23', 0.4, 0.6), ceil: std('#f4f2ec', 0.95),
      steel: std('#b9bec3', 0.35, 0.8), vinyl: std('#b3122a', 0.55), cream: std('#efe7d6', 0.8), mirror: std('#cfe0ea', 0.03, 1),
      velvet: std('#2a1420', 0.95), washer: std('#f4f4f1', 0.35, 0.2), board: std('#1d1f22', 0.9), plant: std('#3f7f34', 0.9),
      floors: { tile: M.tile, wood: M.wood, carpet: std('#ffffff', 0.98, 0, { map: carpet }), dark: std('#ffffff', 0.8, 0.1, { map: dark }) },
      paint(c) { return cache[c] || (cache[c] = std(c, 0.85)); },
      em(c) { const k = 'em' + c; if (!cache[k]) { cache[k] = MAT.basic(c); cache[k].toneMapped = false; } return cache[k]; },
      open: (() => { const t = OahuShops.tex('opensign', 256, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = "900 64px 'Dela Gothic One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff3b3b'; g.shadowBlur = 18; g.fillStyle = '#ff6a5a'; g.fillText('OPEN', w / 2, h / 2 + 4); g.shadowBlur = 0; g.fillStyle = '#ffe1dc'; g.fillText('OPEN', w / 2, h / 2 + 4); }); const mm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); mm.toneMapped = false; return mm; })(),
      menu: {}
    };
    return (this._m = m);
  },
  menuMat(m, kind, color) {
    if (m.menu[kind]) return m.menu[kind];
    const items = {
      food: ['LOCO MOCO  9.50', 'CHICKEN KATSU  10', 'KALUA PIG  11', 'GARLIC SHRIMP  13', 'SAIMIN  7.25'],
      cafe: ['MILK TEA  5.50', 'TARO BOBA  6', 'LYCHEE SLUSH  6.25', 'MATCHA  5.75', 'MOCHI  3'],
      bakery: ['MALASADA  1.50', 'MANAPUA  2.75', 'BUTTER MOCHI  2', 'HAUPIA PIE  4', 'COCO PUFF  2.25'],
      mart: ['SPAM MUSUBI  2.50', 'HOT DOG  3', 'SHAVE ICE  4', 'ICE  2', 'LOTTO  ---']
    }[kind] || ['ONO  ---'];
    const t = this.tex('menu_' + kind, 512, 256, (g, w, h) => {
      g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#ffe9b0'; g.font = "900 34px 'Dela Gothic One', sans-serif"; g.textAlign = 'center'; g.fillText('MENU', w / 2, 46);
      g.font = "800 26px Nunito, sans-serif"; g.textAlign = 'left';
      items.forEach((s, i) => { const [a, b] = s.split('  '); g.fillStyle = '#f4f1ea'; g.fillText(a, 34, 92 + i * 34); g.textAlign = 'right'; g.fillStyle = '#ffd36b'; g.fillText(b, w - 34, 92 + i * 34); g.textAlign = 'left'; });
    });
    const mm = new THREE.MeshBasicMaterial({ map: t }); mm.toneMapped = false;
    return (m.menu[kind] = mm);
  },

  /* a walk-in shop on the footprint x0..x1 × z0..z1 with its front on the n or s face */
  build(K, x0, z0, x1, z1, face, o = {}) {
    const { W, B, M, col, sign } = K, m = this.mats(K);
    const [name, color, kind] = o.def || this.next();
    const KD = SHOP_KINDS[kind];
    const rf = K.rf;
    const y0 = K.SL, H = 4.2, y1 = y0 + H, CH = 3.45, T = 0.25;
    const w = x1 - x0, d = z1 - z0;
    const zF = face === 's' ? z1 : z0, din = face === 's' ? -1 : 1, out = -din;
    const X = u => x0 + u, Z = v => zF + din * v;
    // a box in shop space: u across the front, v deep from the front, yb up from the floor
    const bx = (mat, u0, v0, u1, v1, yb, h, op = {}) => B.box(mat, Math.abs(u1 - u0), h, Math.abs(v1 - v0), X((u0 + u1) / 2), y0 + yb, Z((v0 + v1) / 2), op);
    const solid = (u0, v0, u1, v1, h, ya = 0) => col(X(Math.min(u0, u1)), y0 + ya, Math.min(Z(v0), Z(v1)), X(Math.max(u0, u1)), y0 + ya + h, Math.max(Z(v0), Z(v1)));
    const cylAt = (mat, rt, rb, h, u, v, yb, seg = 10, op) => B.cyl(mat, rt, rb, h, X(u), y0 + yb, Z(v), seg, op);
    // plane facing into the shop from the back wall (or outward from the front when `outward`)
    const plate = (mat, u, v, yc, wd, ht, toFront = true) => { const g = new THREE.PlaneGeometry(wd, ht); if ((toFront ? out : din) < 0) g.rotateY(Math.PI); g.translate(X(u), y0 + yc, Z(v)); B.geo(mat, g, { cast: false }); };
    const sidePlate = (mat, u, v, yc, wd, ht, faceU) => { const g = new THREE.PlaneGeometry(wd, ht); g.rotateY(faceU > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(X(u), y0 + yc, Z(v)); B.geo(mat, g, { cast: false }); };

    /* ---------- the shell ---------- */
    B.plane(m.floors[KD.floor] || M.tile, x0, z0, x1, z1, y0 + 0.006, KD.floor === 'tile' ? 1.2 : 2.4, { cast: false });
    B.plane(m.ceil, x0, z0, x1, z1, y0 + CH, 4, { down: true });
    // the ceiling void above the drop ceiling is closed off so you never see daylight through it
    const lamp = kind === 'arcade' ? m.em('#b46bff') : kind === 'jewelry' || kind === 'tailor' || kind === 'cafe' ? M.emWarm : M.emCool;
    for (let u = 2.2; u < w - 1.2; u += 3.4) for (let v = 2.2; v < d - 1.2; v += 3.6) bx(lamp, u - 0.6, v - 0.22, u + 0.6, v + 0.22, CH - 0.035, 0.035, { cast: false });
    const wall = (xa, za, xb, zb, ya, yb, mat, t, op = {}) => {
      const along = Math.abs(xb - xa) > Math.abs(zb - za), L = along ? Math.abs(xb - xa) : Math.abs(zb - za);
      const ww = along ? L : t, dd = along ? t : L, cxw = (xa + xb) / 2, czw = (za + zb) / 2;
      B.box(mat, ww, yb - ya, dd, cxw, ya, czw, { uv: op.uv || [3, 3], uvy: ya, cast: op.cast });
      if (op.col === false) return null;
      const b = col(cxw - ww / 2, ya, czw - dd / 2, cxw + ww / 2, yb, czw + dd / 2); if (op.bld) b.bld = op.bld; return b;
    };
    const inn = m.paint(KD.wall), zB = Z(d);
    wall(x0, z0, x0, z1, y0, y1, m.ext, T, { bld: '#e9e4da' }); wall(x1, z0, x1, z1, y0, y1, m.ext, T, { bld: '#e9e4da' }); wall(x0, zB, x1, zB, y0, y1, m.ext, T, { bld: '#e9e4da' });
    // painted linings inside
    wall(x0 + 0.14, z0, x0 + 0.14, z1, y0, y0 + CH, inn, 0.03, { col: false, cast: false });
    wall(x1 - 0.14, z0, x1 - 0.14, z1, y0, y0 + CH, inn, 0.03, { col: false, cast: false });
    wall(x0, Z(d - 0.14), x1, Z(d - 0.14), y0, y0 + CH, inn, 0.03, { col: false, cast: false });
    // a skirting board and a band of the brand colour round the top of the walls
    const brand = m.paint(color);
    bx(M.dark, 0.16, 0.2, 0.2, d - 0.16, 0, 0.12, { cast: false }); bx(M.dark, w - 0.2, 0.2, w - 0.16, d - 0.16, 0, 0.12, { cast: false }); bx(M.dark, 0.16, d - 0.2, w - 0.16, d - 0.16, 0, 0.12, { cast: false });
    bx(brand, 0.17, d - 0.2, w - 0.17, d - 0.155, CH - 0.32, 0.22, { cast: false });
    // roof, or the walk-ups above
    if (o.floors > 0) K.bldg(x0, z0, x1, z1, o.floors * 3.4, 'apt', o.color || '#efe6d2', { y0: y1, map: false });
    else { B.box(M.roof, w + 0.3, 0.3, d + 0.3, (x0 + x1) / 2, y1, (z0 + z1) / 2, { uv: [8, 8] }); B.box(m.ext, w + 0.3, 0.7, 0.25, (x0 + x1) / 2, y1, Z(-0.02), { uv: [3, 3], uvy: y1 }); K.roofStuff(x0, z0, x1, z1, y1 + 0.3); }
    // the space between the drop ceiling and the floor above
    bx(m.ext, 0, -0.14, w, 0.14, CH, H - CH, { uv: [3, 3], uvy: y0 + CH, col: false });
    W.map.blds.push([x0, z0, x1, z1]);

    /* ---------- the storefront: piers, kick plates, glass, a header and the door ---------- */
    const dW = 1.3, du = w > 12.5 ? Math.max(2.4, w * 0.28) : w / 2, da = du - dW / 2, db = du + dW / 2;
    bx(m.ext, 0, -0.16, 0.55, 0.16, 0, H, { uv: [3, 3], uvy: y0, col: true });
    bx(m.ext, w - 0.55, -0.16, w, 0.16, 0, H, { uv: [3, 3], uvy: y0, col: true });
    bx(brand, 0.55, -0.17, w - 0.55, 0.14, 3.0, H - 3.0, { col: false });          // the sign band
    bx(m.frame, da - 0.09, -0.12, db + 0.09, 0.12, 2.5, 0.5, { col: false });      // over the door
    const shopPanes = [];
    for (const [a, b] of [[0.55, da - 0.09], [db + 0.09, w - 0.55]]) {
      if (b - a < 0.1) continue;
      bx(m.kick, a, -0.12, b, 0.12, 0, 0.45, { col: true });
      bx(m.frame, a, -0.08, b, 0.08, 2.96, 0.06, { col: false });                  // transom bar
      // its own mesh, so it can shatter (streetcrime.js)
      const g = new THREE.BoxGeometry(b - a, 2.51, 0.04), gm = new THREE.Mesh(g, M.glass);
      gm.position.set(X((a + b) / 2), y0 + 0.45 + 1.255, Z(0)); gm.renderOrder = 2; W.scene.add(gm);
      const gb = solid(a, -0.06, b, 0.06, 3.0);
      shopPanes.push({ m: gm, box: gb, along: true, L: b - a, h: 2.51, c: gm.position.clone(), shop: null, hp: 5 });
      // mullions
      const n = Math.max(1, Math.round((b - a) / 2.3));
      for (let k = 1; k < n; k++) { const u = a + (b - a) * k / n; bx(m.frame, u - 0.03, -0.06, u + 0.03, 0.06, 0.45, 2.51, { col: false }); }
      // the OPEN sign hangs in one window
      if (a < du) { const g2 = new THREE.PlaneGeometry(0.9, 0.34); if (out < 0) g2.rotateY(Math.PI); g2.translate(X((a + b) / 2), y0 + 2.2, Z(0.06)); B.geo(m.open, g2, { cast: false }); }
    }
    for (const u of [da - 0.09, db + 0.09]) bx(m.frame, u - 0.05, -0.1, u + 0.05, 0.1, 0, 2.5, { col: true });   // door jambs
    sign(name, X(w / 2), y0 + 3.6, Z(-0.19), face === 's' ? 0 : Math.PI, Math.min(w - 1.5, 8), { bg: color, size: 54, pad: 22, maxH: 0.95 });
    // the awning
    B.box(K.awn(color), w - 0.6, 0.12, 1.7, X(w / 2), y0 + 3.0, Z(-0.85), { rx: -din * 0.22, cast: true });
    // a mat inside the door
    bx(m.board, da + 0.05, 0.25, db - 0.05, 1.3, 0.008, 0.012, { cast: false });

    // the door: one merged frame and a glass pane, hinged on the left jamb
    const leaf = grp(W.scene, X(da), y0, Z(0));
    {
      const fr = [], L = dW - 0.02;
      const add = (gw, gh, gd, x, y) => { const g = new THREE.BoxGeometry(gw, gh, gd); g.translate(x, y, 0); fr.push(g); };
      add(0.07, 2.44, 0.06, 0.035, 1.22); add(0.07, 2.44, 0.06, L - 0.035, 1.22); add(L, 0.08, 0.06, L / 2, 2.4); add(L, 0.22, 0.06, L / 2, 0.11);
      add(L - 0.2, 0.04, 0.1, L / 2, 1.05);                                         // push bar
      mesh(mergeGeos(fr), m.frame, leaf).castShadow = true;
      const gl = mesh(new THREE.BoxGeometry(L - 0.14, 2.08, 0.02), M.glass, leaf, L / 2, 1.26, 0); gl.renderOrder = 2;
    }
    const doorBox = new THREE.Box3(V3(Math.min(X(da), X(db)), y0, Math.min(Z(-0.07), Z(0.07))), V3(Math.max(X(da), X(db)), y0 + 2.5, Math.max(Z(-0.07), Z(0.07))));
    const D = { id: 'shop' + W.shops.length, swing: true, leaf, hs: -din, din, box: doorBox, x: X(du), z: Z(0), k: 0 };
    W.doors.push(D);

    /* ---------- the counter, the register, the clerk ---------- */
    const cu0 = w > 12.5 ? Math.max(du + 1.6, w * 0.5) : 0.9, cu1 = w - 1.15, cv0 = d - 2.4, cv1 = d - 1.7;
    const counterTop = kind === 'jewelry' || kind === 'pawn' ? M.glass : kind === 'food' || kind === 'cafe' ? m.steel : M.white;
    const counterBody = kind === 'arcade' ? m.paint('#3a2a6a') : kind === 'jewelry' ? M.woodD : kind === 'food' ? brand : m.paint('#5b4a3c');
    bx(counterBody, cu0, cv0, cu1, cv1, 0, 0.98, { col: true });
    bx(counterTop === M.glass ? m.steel : counterTop, cu0 - 0.04, cv0 - 0.04, cu1 + 0.04, cv1 + 0.04, 0.98, 0.05);
    const ru = cu1 - 0.75;
    bx(M.black, ru - 0.24, cv0 + 0.15, ru + 0.24, cv0 + 0.55, 1.03, 0.2); bx(M.dark, ru - 0.2, cv0 + 0.47, ru + 0.2, cv0 + 0.51, 1.18, 0.26);
    bx(m.em('#7dff9a'), ru - 0.15, cv0 + 0.465, ru + 0.15, cv0 + 0.47, 1.22, 0.14, { cast: false });
    // the back wall behind the counter
    if (kind === 'food' || kind === 'cafe' || kind === 'bakery') {
      bx(m.steel, cu0 - 0.2, d - 0.75, w - 0.16, d - 0.16, 0, 0.92, { col: true });
      plate(this.menuMat(m, kind === 'food' ? 'food' : kind, color), (cu0 + w) / 2 - 0.1, d - 0.17, 2.45, Math.min(3.2, w - cu0 - 0.5), 1.4);
      for (let u = cu0; u < w - 0.6; u += 0.55) cylAt(m.steel, 0.16, 0.16, 0.3, u, d - 0.45, 0.92, 12);
    } else if (kind !== 'arcade') {
      const sm = kind === 'mart' || kind === 'liquor' || kind === 'pharmacy' ? M.shelf : kind === 'cell' ? m.paint(color) : M.woodD;
      bx(sm, cu0 - 0.2, d - 0.6, w - 0.16, d - 0.16, 0, 2.2, { col: true, uv: [2.4, 1.6], uvy: y0 + 0.05 });
    }
    const S = {
      id: W.shops.length, name, kind, color, KD, door: D, face, din,
      x0, z0, x1, z1, center: V3((x0 + x1) / 2, y0, (z0 + z1) / 2),
      inside: { x0: Math.min(x0, x1) + 0.2, x1: Math.max(x0, x1) - 0.2, z0: Math.min(Z(0.1), Z(d)), z1: Math.max(Z(0.1), Z(d)) },
      clerkPos: V3(X(ru), y0, Z(d - 1.05)), clerkYaw: Math.atan2(0, -din), reg: V3(X(ru), y0 + 1.1, Z(cv0 + 0.3)),
      cases: [], robbedT: -999, regLooted: false, clerk: null, goneT: 0,
      doorIn: V3(X(du), y0, Z(1.0)), doorOut: V3(X(du), y0, Z(-2.2)),
      spot: () => V3(X(rand(0.9, w - 0.9)), y0, Z(rand(1.1, cv0 - 0.75))),
      lamp: V3((x0 + x1) / 2, y0 + CH - 0.4, Z(d / 2))
    };
    W.ints.push({ id: 'shopReg', shop: S, x: S.reg.x, y: S.reg.y, z: Z(cv0 - 0.55), r: 1.9 });

    /* ---------- the trade ---------- */
    const zone = { u0: 0.75, u1: w - 0.75, v0: 1.6, v1: cv0 - 0.85 };
    const clearOfDoor = (u0, u1) => u1 < da - 0.5 || u0 > db + 0.5;
    const table = (u, v, top = M.white) => {
      cylAt(top, 0.42, 0.42, 0.04, u, v, 0.74, 16); cylAt(m.steel, 0.035, 0.035, 0.74, u, v, 0, 6); cylAt(M.dark, 0.22, 0.25, 0.03, u, v, 0, 12);
      for (const s of [-1, 1]) { cylAt(m.vinyl, 0.19, 0.19, 0.07, u + s * 0.62, v, 0.45, 12); cylAt(m.steel, 0.025, 0.025, 0.45, u + s * 0.62, v, 0, 6); }
      solid(u - 0.45, v - 0.45, u + 0.45, v + 0.45, 0.8);
    };
    const shelfRun = (u, va, vb, h = 1.7) => {
      bx(M.metal, u - 0.48, va, u + 0.48, vb, 0, 0.12); const g = new THREE.BoxGeometry(0.92, h - 0.15, Math.abs(vb - va) - 0.06); g.translate(X(u), y0 + 0.12 + (h - 0.15) / 2, Z((va + vb) / 2)); uvWorld(g, 2.4, 1.6, y0 + 0.05); B.geo(M.shelf, g, { cast: false });
      bx(M.metal, u - 0.06, va, u + 0.06, vb, h - 0.04, 0.05); solid(u - 0.48, va, u + 0.48, vb, h);
    };
    const glassCase = (u0, v0, u1, v1, fill, i) => {
      bx(M.woodD, u0, v0, u1, v1, 0, 0.82, { col: true }); bx(m.velvet, u0 + 0.05, v0 + 0.05, u1 - 0.05, v1 - 0.05, 0.82, 0.02);
      const g = new THREE.BoxGeometry(Math.abs(u1 - u0) - 0.04, 0.28, Math.abs(v1 - v0) - 0.04); g.translate(X((u0 + u1) / 2), y0 + 0.97, Z((v0 + v1) / 2)); B.geo(M.glass, g, { cast: false });
      fill(u0, v0, u1, v1);
      const c = { shop: S, i, p: V3(X((u0 + u1) / 2), y0 + 1.0, Z((v0 + v1) / 2)), sx: Math.abs(u1 - u0), sz: Math.abs(v1 - v0), looted: false, smashed: false };
      S.cases.push(c);
      W.ints.push({ id: 'shopCase', shop: S, c, x: c.p.x, y: c.p.y, z: c.p.z, r: 1.5 });
    };
    const goldBits = (u0, v0, u1, v1) => { for (let k = 0; k < 6; k++) { const u = lerp(u0 + 0.15, u1 - 0.15, rf(0, 1)), v = lerp(v0 + 0.12, v1 - 0.12, rf(0, 1)); bx(k % 3 ? M.gold : m.paint('#dfe8ef'), u - 0.05, v - 0.03, u + 0.05, v + 0.03, 0.84, 0.03); } };
    const pawnBits = (u0, v0, u1, v1) => { for (let k = 0; k < 4; k++) { const u = lerp(u0 + 0.2, u1 - 0.2, k / 3), v = (v0 + v1) / 2; bx(pick([M.gold, M.black, M.chrome, m.paint('#7a5a3a')]), u - 0.08, v - 0.06, u + 0.08, v + 0.06, 0.84, rf(0.03, 0.09)); } };
    const caseRun = (fill) => {
      const n = Math.max(2, Math.min(4, Math.floor((zone.v1 - zone.v0) / 1.7)));
      for (let k = 0; k < n; k++) { const v = zone.v0 + 0.3 + k * 1.7; glassCase(0.45, v, 1.15, v + 1.4, fill, k); }
      if (clearOfDoor(w - 1.15, w - 0.45)) for (let k = 0; k < Math.min(2, n); k++) { const v = zone.v0 + 0.3 + k * 1.7; glassCase(w - 1.15, v, w - 0.45, v + 1.4, fill, n + k); }
    };
    const rack = (u, va, vb, cols) => {
      cylAt(M.chrome, 0.02, 0.02, Math.abs(vb - va), u, (va + vb) / 2, 1.55, 6, { rx: Math.PI / 2 });
      for (const v of [va, vb]) cylAt(M.chrome, 0.025, 0.025, 1.55, u, v, 0, 6);
      for (let v = Math.min(va, vb) + 0.15; v < Math.max(va, vb) - 0.1; v += 0.2) bx(m.paint(pick(cols)), u - 0.24, v - 0.02, u + 0.24, v + 0.02, 0.55, rf(0.8, 0.98), { cast: false });
      solid(u - 0.3, va, u + 0.3, vb, 1.6);
    };
    const mannequin = (u, v, c) => { cylAt(M.white, 0.03, 0.18, 0.08, u, v, 0, 10); cylAt(M.chrome, 0.015, 0.015, 0.8, u, v, 0, 6); cylAt(m.paint(c), 0.16, 0.3, 0.95, u, v, 0.75, 12); cylAt(m.paint(c), 0.17, 0.14, 0.35, u, v, 1.6, 12); const hd = new THREE.SphereGeometry(0.12, 10, 8); hd.translate(X(u), y0 + 2.12, Z(v)); B.geo(M.white, hd); solid(u - 0.25, v - 0.25, u + 0.25, v + 0.25, 2); };
    const plant = (u, v) => { cylAt(M.dark, 0.22, 0.17, 0.42, u, v, 0, 10); for (let k = 0; k < 3; k++) { const g = new THREE.IcosahedronGeometry(0.3, 0); g.translate(X(u) + rf(-0.12, 0.12), y0 + 0.65 + k * 0.2, Z(v) + rf(-0.12, 0.12)); B.geo(m.plant, g); } solid(u - 0.22, v - 0.22, u + 0.22, v + 0.22, 1); };

    switch (kind) {
      case 'food': case 'cafe': {
        for (let v = zone.v0 + 0.5; v < zone.v1 - 0.3; v += 2.2) for (let u = 1.2; u < w - 1.0; u += 2.3) if (clearOfDoor(u - 0.9, u + 0.9) && !(u > cu0 - 1 && v > zone.v1 - 1.5)) table(u, v, kind === 'cafe' ? m.paint('#d9c3ef') : M.white);
        // a drinks fridge on the side wall
        bx(M.metal, 0.2, zone.v1 - 0.4, 0.95, zone.v1 + 1.0, 0, 2.1, { col: true }); sidePlate(M.fridge, 0.96, zone.v1 + 0.3, 1.1, 1.3, 1.8, 1);
        plant(w - 0.6, 0.8);
        break;
      }
      case 'bakery': {
        // a curved glass display of pastries in front of the counter
        const u0 = cu0, u1 = cu1;
        bx(M.white, u0, cv0 - 0.75, u1, cv0 - 0.05, 0, 0.85, { col: true });
        const g = new THREE.BoxGeometry(u1 - u0 - 0.04, 0.5, 0.66); g.translate(X((u0 + u1) / 2), y0 + 1.1, Z(cv0 - 0.4)); B.geo(M.glass, g, { cast: false });
        for (let k = 0; k < 14; k++) { const u = lerp(u0 + 0.2, u1 - 0.2, (k % 7) / 6), v = cv0 - (k < 7 ? 0.25 : 0.55); bx(m.paint(pick(['#d99a4e', '#f0d9a8', '#b5651d', '#f4f1ea', '#e8b4c8'])), u - 0.07, v - 0.06, u + 0.07, v + 0.06, 0.87 + (k < 7 ? 0.22 : 0), 0.06); }
        bx(M.woodD, 0.2, 1.4, 0.75, zone.v1 + 0.6, 0, 1.9, { col: true });
        for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) bx(m.paint('#c98a46'), 0.78, 1.6 + j * 0.42, 0.95, 1.9 + j * 0.42, 0.25 + k * 0.42, 0.12);
        if (w > 9) table(w - 1.6, 2.0);
        break;
      }
      case 'mart': case 'liquor': case 'pharmacy': {
        // aisles; the ones in line with the counter stop short so there's room to stand at the register
        for (let u = 1.4; u < w - 2.3; u += 2.2) if (clearOfDoor(u - 0.6, u + 0.6)) { const vb = u + 0.6 > cu0 ? zone.v1 - 1.7 : zone.v1 - 0.2; if (vb - zone.v0 > 1.5) shelfRun(u, zone.v0 + 0.3, vb, kind === 'liquor' ? 1.9 : 1.65); }
        bx(M.metal, w - 0.95, zone.v0 + 0.2, w - 0.2, zone.v1, 0, 2.3, { col: true }); sidePlate(M.fridge, w - 0.96, (zone.v0 + zone.v1) / 2 + 0.1, 1.2, zone.v1 - zone.v0 - 0.4, 1.9, -1);
        if (kind === 'pharmacy') bx(m.paint('#d0342c'), w * 0.5 - 0.9, d - 0.17, w * 0.5 + 0.9, d - 0.16, 2.5, 0.5, { cast: false });
        break;
      }
      case 'salon': {
        for (let v = zone.v0 + 0.4; v < zone.v1; v += 1.8) for (const u of [1.3, w - 2.2]) if (clearOfDoor(u - 0.7, u + 0.7)) {
          bx(M.white, u - 0.55, v - 0.3, u + 0.55, v + 0.3, 0, 0.74, { col: true }); bx(m.paint('#f7d6e4'), u - 0.57, v - 0.32, u + 0.57, v + 0.32, 0.74, 0.03);
          cylAt(M.chrome, 0.015, 0.015, 0.45, u + 0.4, v, 0.77, 6); bx(M.emWarm, u + 0.28, v - 0.08, u + 0.48, v + 0.08, 1.2, 0.05, { cast: false });
          for (const s of [-1, 1]) { bx(m.paint('#e8a0bf'), u - 0.25, v + s * 0.62 - 0.22, u + 0.25, v + s * 0.62 + 0.22, 0.42, 0.08); bx(m.paint('#e8a0bf'), u - 0.25, v + s * 0.84 - 0.04, u + 0.25, v + s * 0.84 + 0.04, 0.42, 0.5); }
        }
        bx(M.shelf, 0.17, zone.v1 + 0.2, 0.3, zone.v1 + 1.4, 1.2, 0.9, { cast: false, uv: [1.2, 0.8], uvy: y0 + 1.2 });
        plant(w - 0.6, 0.8);
        break;
      }
      case 'barber': {
        for (let k = 0; k < 3; k++) {
          const v = zone.v0 + 0.5 + k * 1.9; if (v > zone.v1 + 0.3) break;
          const u = 1.35;
          sidePlate(m.mirror, 0.16, v, 1.65, 1.1, 1.2, 1);
          bx(M.white, 0.17, v - 0.6, 0.55, v + 0.6, 0.9, 0.06);
          cylAt(M.chrome, 0.22, 0.28, 0.1, u, v, 0, 14); cylAt(M.chrome, 0.06, 0.06, 0.4, u, v, 0.1, 8);
          bx(m.vinyl, u - 0.28, v - 0.28, u + 0.28, v + 0.28, 0.5, 0.12); bx(m.vinyl, u + 0.18, v - 0.28, u + 0.3, v + 0.28, 0.6, 0.65);
          bx(m.vinyl, u - 0.05, v - 0.36, u + 0.25, v - 0.3, 0.68, 0.08); bx(m.vinyl, u - 0.05, v + 0.3, u + 0.25, v + 0.36, 0.68, 0.08);
          solid(u - 0.32, v - 0.36, u + 0.32, v + 0.36, 1.2);
        }
        // a waiting bench under the window, and the pole by the door
        if (clearOfDoor(w - 3.2, w - 0.8)) { bx(M.woodD, w - 3.2, 0.5, w - 0.8, 0.95, 0.42, 0.06, { col: true }); for (const u of [w - 3.1, w - 0.9]) bx(M.dark, u - 0.03, 0.55, u + 0.03, 0.9, 0, 0.42); }
        for (let k = 0; k < 6; k++) B.cyl(k % 2 ? M.white : M.red, 0.07, 0.07, 0.18, X(db + 0.4), y0 + 1.4 + k * 0.18, Z(-0.3), 10);
        B.cyl(M.chrome, 0.09, 0.09, 0.06, X(db + 0.4), y0 + 1.34, Z(-0.3), 10); B.cyl(M.chrome, 0.09, 0.09, 0.06, X(db + 0.4), y0 + 2.48, Z(-0.3), 10);
        break;
      }
      case 'tailor': case 'shoes': {
        if (kind === 'tailor') {
          for (let u = 1.6; u < w - 1.4; u += 2.0) if (clearOfDoor(u - 0.5, u + 0.5) && (u + 0.4 < cu0 || zone.v1 - zone.v0 > 3.4)) rack(u, zone.v0 + 0.3, u + 0.4 > cu0 ? zone.v1 - 1.7 : zone.v1 - 0.2, ['#b3122a', '#1f3a8a', '#f2efe8', '#141414', '#c9a227', '#6a3fb5', '#2f6b4f', '#e8b39a']);
          mannequin(0.9, 0.9, '#6b3fa0'); if (clearOfDoor(w - 1.4, w - 0.4)) mannequin(w - 0.9, 0.9, '#c9a227');
          sidePlate(m.mirror, w - 0.17, zone.v1 - 0.4, 1.3, 0.9, 1.9, -1);
        } else {
          // shoe walls: little angled shelves stacked up both sides
          for (const [uw, s] of [[0.17, 1], [w - 0.17, -1]]) for (let j = 0; j < 4; j++) for (let v = zone.v0; v < zone.v1; v += 0.42) bx(m.paint(pick(['#f2efe8', '#141414', '#e0662a', '#2a6fb0', '#c0392b', '#7dff5a'])), uw + s * 0.06, v, uw + s * 0.34, v + 0.3, 0.6 + j * 0.42, 0.12, { cast: false });
          for (const [uw, s] of [[0.17, 1], [w - 0.17, -1]]) bx(M.woodD, uw, zone.v0 - 0.1, uw + s * 0.38, zone.v1 + 0.2, 0, 0.5, { col: true });
          if (clearOfDoor(w / 2 - 1.2, w / 2 + 1.2)) { bx(m.paint('#3d3d3d'), w / 2 - 1.1, zone.v0 + 1.0, w / 2 + 1.1, zone.v0 + 1.5, 0, 0.45, { col: true }); }
          else bx(m.paint('#3d3d3d'), w / 2 - 1.1, zone.v1 - 0.6, w / 2 + 1.1, zone.v1 - 0.1, 0, 0.45, { col: true });
        }
        break;
      }
      case 'laundry': {
        const um = du < w / 2 ? Math.min(w - 1.7, du + 2.6) : Math.max(2.7, du - 2.6);
        for (let v = zone.v0 + 0.4; v < zone.v1 - 0.2; v += 0.78) for (const s of [-1, 1]) {
          const u = um + s * 0.38;
          bx(m.washer, u - 0.36, v - 0.36, u + 0.36, v + 0.36, 0, 0.9);
          const g = new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16); g.rotateZ(Math.PI / 2); g.translate(X(u + s * 0.37), y0 + 0.5, Z(v)); B.geo(M.dark, g);
        }
        solid(um - 0.76, zone.v0, um + 0.76, zone.v1 - 0.2, 0.92);
        // a stack of dryers on the side wall, a folding table
        for (let v = zone.v0; v < zone.v1; v += 0.82) for (let j = 0; j < 2; j++) {
          bx(m.washer, 0.18, v, 0.95, v + 0.78, j * 0.85, 0.82);
          const g = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16); g.rotateZ(Math.PI / 2); g.translate(X(0.96), y0 + j * 0.85 + 0.42, Z(v + 0.39)); B.geo(M.chrome, g);
        }
        solid(0.18, zone.v0, 0.95, zone.v1, 1.7);
        if (w > 12 && clearOfDoor(w - 1.4, w - 0.3) && um < w - 3) { bx(M.white, w - 1.3, zone.v0, w - 0.4, zone.v0 + 1.8, 0, 0.88, { col: true }); }
        break;
      }
      case 'pawn': {
        caseRun(pawnBits);
        // guitars, a TV and a surfboard on the back wall over the counter
        for (let k = 0; k < 3; k++) {
          const u = cu0 + 0.3 + k * 0.6; if (u > w - 0.5) break;
          const g1 = new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14); g1.rotateX(Math.PI / 2); g1.translate(X(u), y0 + 1.55, Z(d - 0.24)); B.geo(m.paint(pick(['#8a4b1f', '#c9a227', '#1d1f22', '#b8302a'])), g1);
          bx(M.woodD, u - 0.03, d - 0.27, u + 0.03, d - 0.22, 1.7, 0.7);
        }
        bx(M.black, cu0 + 1.9, d - 0.6, cu0 + 2.8, d - 0.2, 2.3, 0.55);
        break;
      }
      case 'jewelry': {
        caseRun(goldBits);
        bx(m.paint('#f3e7c4'), cu0, cv0 - 0.8, cu1, cv0 - 0.06, 0, 0.82, { col: true });
        const g = new THREE.BoxGeometry(cu1 - cu0 - 0.04, 0.28, 0.7); g.translate(X((cu0 + cu1) / 2), y0 + 0.97, Z(cv0 - 0.43)); B.geo(M.glass, g, { cast: false });
        goldBits(cu0, cv0 - 0.8, cu1, cv0 - 0.06);
        sidePlate(m.mirror, 0.17, zone.v0 + 0.8, 1.5, 0.8, 1.6, 1);
        plant(w - 0.6, 0.8);
        break;
      }
      case 'florist': {
        for (let v = zone.v0 + 0.2; v < zone.v1; v += 1.3) for (const u of [1.1, w - 1.1]) {
          if (!clearOfDoor(u - 0.6, u + 0.6)) continue;
          for (let j = 0; j < 3; j++) { bx(M.woodD, u - 0.55, v, u + 0.55, v + 0.35, j * 0.35, 0.05); for (let k = 0; k < 3; k++) { const uu = u - 0.36 + k * 0.36, vv = v + 0.17, yb = j * 0.35 + 0.05; cylAt(m.steel, 0.12, 0.1, 0.26, uu, vv, yb, 10); for (let q = 0; q < 3; q++) { const f = new THREE.IcosahedronGeometry(0.08, 0); f.translate(X(uu) + rf(-0.07, 0.07), y0 + yb + 0.34 + rf(0, 0.12), Z(vv) + rf(-0.07, 0.07)); B.geo(m.paint(pick(['#f04a6a', '#ffd23f', '#ffffff', '#ff8ac2', '#ff7a3f', '#c070ff'])), f); } } }
          solid(u - 0.55, v, u + 0.55, v + 0.4, 1.1);
        }
        bx(M.metal, cu0 - 0.2, d - 0.6, cu0 + 1.6, d - 0.16, 0, 2.2, { col: true }); plate(M.fridge, cu0 + 0.7, d - 0.61, 1.2, 1.6, 1.8, true);
        break;
      }
      case 'surf': {
        for (const [uw, s] of [[0.2, 1], [w - 0.2, -1]]) {
          if (s < 0 && !clearOfDoor(w - 1, w)) continue;
          for (let v = zone.v0; v < zone.v1 + 0.6; v += 0.45) {
            const g = new THREE.CapsuleGeometry(0.2, 1.9, 4, 10); g.scale(1, 1, 0.18); g.rotateY(Math.PI / 2); g.rotateZ(s * 0.12); g.translate(X(uw + s * 0.25), y0 + 1.2, Z(v)); B.geo(m.paint(pick(['#1c7fb0', '#ffd23f', '#f04a6a', '#ffffff', '#7dff5a', '#ff7a3f'])), g);
          }
          solid(uw, zone.v0 - 0.2, uw + s * 0.5, zone.v1 + 0.8, 2.3);
        }
        if (clearOfDoor(w / 2 - 0.6, w / 2 + 0.6)) rack(w / 2, zone.v0 + 0.5, zone.v1 - 0.4, ['#1c7fb0', '#141414', '#f2efe8', '#127a5a']);
        break;
      }
      case 'arcade': {
        for (const [uw, s] of [[0.2, 1], [w - 0.2, -1]]) {
          for (let v = zone.v0 - 0.4; v < cv0 - 0.4; v += 0.95) {
            if (s < 0 && !clearOfDoor(w - 1.2, w)) continue;
            const c = pick(['#ff3fa4', '#3fe0ff', '#ffe23f', '#7dff5a', '#ff7a3f', '#b46bff']);
            bx(m.board, uw, v, uw + s * 0.8, v + 0.75, 0, 1.85);
            bx(m.paint(c), uw + s * 0.02, v - 0.01, uw + s * 0.82, v + 0.76, 1.85, 0.2);
            const g = new THREE.PlaneGeometry(0.56, 0.44); g.rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); g.rotateZ(s * 0.25); g.translate(X(uw + s * 0.83), y0 + 1.42, Z(v + 0.375)); B.geo(m.em(c), g, { cast: false });
            bx(M.dark, uw + s * 0.8, v + 0.05, uw + s * 1.0, v + 0.7, 0.95, 0.12);
            solid(uw, v, uw + s * 1.0, v + 0.75, 2);
          }
        }
        bx(m.em('#ff3fa4'), 0.17, d - 0.18, w - 0.17, d - 0.16, 2.9, 0.05, { cast: false });
        bx(m.em('#3fe0ff'), 0.17, d - 0.18, w - 0.17, d - 0.16, 2.75, 0.05, { cast: false });
        break;
      }
      case 'cell': {
        for (let v = zone.v0 + 0.6; v < zone.v1; v += 2.2) {
          const u = du < w / 2 ? Math.min(w - 2, du + 2.4) : Math.max(2, du - 2.4);
          bx(M.white, u - 0.9, v - 0.45, u + 0.9, v + 0.45, 0, 0.9, { col: true });
          for (let k = 0; k < 4; k++) { const uu = u - 0.6 + k * 0.4; bx(M.black, uu - 0.06, v - 0.12, uu + 0.06, v + 0.12, 0.9, 0.02); bx(m.em(pick(['#3fa9ff', '#7dff9a', '#ffd36b'])), uu - 0.05, v - 0.1, uu + 0.05, v + 0.1, 0.921, 0.003, { cast: false }); }
        }
        sidePlate(m.paint(color), 0.165, zone.v0 + 1.4, 1.9, 2.4, 1.3, 1);
        plant(w - 0.6, 0.8);
        break;
      }
    }

    W.shops.push(S);
    for (const p of shopPanes) p.shop = S;
    S.panes = shopPanes; (W.panes || (W.panes = [])).push(...shopPanes);
    return S;
  }
};
