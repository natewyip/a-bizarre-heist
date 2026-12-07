'use strict';
/* =========================================================
   vault.js — Darby's room, behind the vault door in the garage.
   Beat Darby at Go Fish and he pays you a chip. Each chip unlocks a token,
   and a token stores one Stand, so a new arrow roll doesn't cost you it.
   Stored Stands swap with the one you have equipped.
   ========================================================= */
/* four tokens lie on the table, but only the first VAULT_MAX can be unlocked for now */
const VAULT_TOKENS = 4, VAULT_MAX = 2, VAULT_HOLD = 0.9;
const VT_W = 0.15, VT_D = 0.158, VT_H = 0.009, VT_STEP = 0.185, VT_FELT = 0.79, VT_ROWZ = 0.16;
const VAULT_RED = '#d42230', VAULT_LOCK_TAB = '#2e0307';
const VAULT_STAND_TAB = { nr: '#3fc9e0', hustle: '#f2c230', bigmouth: '#ec4a62' };
/* people you can meet in the vault room. Darby is the first; more get added here later */
const VAULT_PEOPLE = ['darby'];
/* a short game with a tarot deck: seven arcana, four suits each (28 cards). Five cards each,
   and the first to four books wins */
const FISH_RANKS = ['fool', 'magician', 'wheel', 'tower', 'star', 'moon', 'sun'];
const FISH_SUITS = ['W', 'C', 'S', 'P']; // wands, cups, swords, pentacles
const FISH_NUM = { fool: '0', magician: 'I', wheel: 'X', tower: 'XVI', star: 'XVII', moon: 'XVIII', sun: 'XIX' };
const FISH_TITLE = { fool: 'THE FOOL', magician: 'THE MAGICIAN', wheel: 'THE WHEEL', tower: 'THE TOWER', star: 'THE STAR', moon: 'THE MOON', sun: 'THE SUN' };
const FISH_WORD = { fool: 'Fools', magician: 'Magicians', wheel: 'Wheels', tower: 'Towers', star: 'Stars', moon: 'Moons', sun: 'Suns' };
const FISH_ONE = { fool: 'Fool', magician: 'Magician', wheel: 'Wheel', tower: 'Tower', star: 'Star', moon: 'Moon', sun: 'Sun' };
const FISH_SUIT_COL = { W: '#b5542c', C: '#2f6fb0', S: '#6c6f7d', P: '#c9a227' };
const FISH_DEAL = 5, FISH_WIN = 4;
const FISH_CW = 0.064, FISH_CH = 0.11, FISH_CT = 0.0012;
const FISH_CAM = new THREE.Vector3(0, 1.3, 0.98), FISH_LOOK = new THREE.Vector3(0, 0.9, -0.3);
const VQ_UP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const VQ_DOWN = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
const VQ_FLIP = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0));
const fishA = r => 'a ' + FISH_ONE[r];
/* Darby's lines (all original) */
const DARBY_LINES = {
  first: "Name's Darby. I keep the vault. Beat me at Go Fish and I pay you a chip. A chip opens a token, and a token keeps a Stand safe while you try your luck with another arrow.",
  greet: ['Back for another hand?', 'The vault is open. So is the table.', 'Chips do not win themselves.', 'Sit. Or store. Your call.'],
  start: ['Five cards each. The cards know things.', 'Cut the small talk. Deal.', 'Let us see what the arcana say about you.'],
  give: ['Tch. Take them.', 'Fine. They are yours.', 'You have a good nose.', 'Hmph. Lucky guess.'],
  fish: ['Not a one. Go fish.', 'Go fish.', 'Nothing here. The pile is right there.', 'Empty. Go fish.'],
  ask: [w => `Got any ${w}?`, w => `Hand over your ${w}.`, w => `${w}. Now.`, w => `I will take your ${w}.`],
  took: ['I thought so.', 'Much obliged.', 'Just as I read it.'],
  lucky: ['Hmph. The pile likes you.', 'Beginner\'s luck.'],
  lucky2: ['The cards favour me.', 'Right where I left it.'],
  book: ['That is a book.', 'Four of a kind. Mine.'],
  win: 'A deal is a deal. Here is your chip.',
  winMax: 'My chips are all yours already. Good game, though.',
  lose: ['The house keeps its chips today.', 'Better luck next hand.', 'Come back when you can read a face.'],
  noChip: 'Win a chip at the table first. Then the tokens open for you.'
};

/* ---------------- save: chips + the four tokens ---------------- */
function vaultFix(s) {
  s.chips = clamp(Math.floor(+s.chips || 0), 0, VAULT_MAX);
  const v = Array.isArray(s.vault) ? s.vault : [];
  s.vault = Array.from({ length: VAULT_TOKENS }, (_, i) => typeof v[i] === 'string' && STANDS[v[i]] ? v[i] : null);
  if (!s.fish || typeof s.fish !== 'object') s.fish = { wins: 0, losses: 0 };
  return s;
}
/* the save can finish loading before this file runs (Game.boot starts in game.js), so the
   vault also checks its own fields whenever it reads them */
function vaultSave() { const s = Save.data; if (!Array.isArray(s.vault) || s.vault.length !== VAULT_TOKENS || typeof s.chips !== 'number' || s.chips > VAULT_MAX) vaultFix(s); return s; }
const _vaultSanitize = sanitizeSave;
sanitizeSave = function (s) { _vaultSanitize(s); return vaultFix(s); };
/* a token is open once you've won that many chips (a stored Stand always stays reachable) */
function vaultOpen(i) { const s = vaultSave(); return i < s.chips || !!s.vault[i]; }
function vaultTabColor(id) { return VAULT_STAND_TAB[id] || ((RARITY[STANDS[id] && STANDS[id].rarity] || {}).color) || '#3fc9e0'; }
if (ITEMS.arrow4) ITEMS.arrow4.desc += ' To keep your Stand, store it with Darby in the vault first.';

/* ---------------- canvas art ---------------- */
function vaultCanvas(w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }
function vaultCanvasTex(c) { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }
function vaultFeltTex() {
  return Tex.make(256, 256, (g, w, hh) => {
    g.fillStyle = '#1e6838'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 5200, ['#17552d', '#25804a', '#1a5f33'], 1, 2, 0.55);
    g.strokeStyle = 'rgba(8,36,18,0.28)'; g.lineWidth = 1;
    const rr = mulberry32(5);
    for (let i = 0; i < 320; i++) { const x = rr() * w, y = rr() * hh, a = rr() * TAU, L = 3 + rr() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  });
}
function vaultFloorTex() {
  return Tex.make(256, 256, (g, w, hh) => {
    g.fillStyle = '#d7ae86'; g.fillRect(0, 0, w, hh);
    Tex.speckle(g, w, hh, 1800, ['#cda27a', '#e0bb95'], 1, 2, 0.35);
    g.strokeStyle = 'rgba(110,70,35,0.2)'; g.lineWidth = 2;
    for (let y = 0; y <= hh; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let r = 0; r < 4; r++) { const x = (r * 97 + 40) % w; g.beginPath(); g.moveTo(x, r * 64); g.lineTo(x, r * 64 + 64); g.stroke(); }
  });
}
/* ---------------- tarot cards (our own designs, drawn as paths) ---------------- */
const FISH_RANK_COL = { fool: '#d99a2b', magician: '#a8302b', wheel: '#2f62ad', tower: '#4b3568', star: '#1d3a78', moon: '#2a2858', sun: '#e07a1f' };
/* the four suit emblems */
function fishSuit(g, s, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k / 40, k / 40);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const col = FISH_SUIT_COL[s];
  g.fillStyle = col; g.strokeStyle = col;
  if (s === 'W') { // wand: a budding staff
    g.lineWidth = 5; g.beginPath(); g.moveTo(-9, 17); g.lineTo(9, -17); g.stroke();
    g.fillStyle = '#5f8f3a';
    for (const [lx, ly, a] of [[-2, 2, -0.9], [4, -8, 0.7], [-5, 9, 0.6]]) { g.save(); g.translate(lx, ly); g.rotate(a); g.beginPath(); g.ellipse(4, 0, 5, 2.2, 0, 0, TAU); g.fill(); g.restore(); }
  } else if (s === 'C') { // cup: a chalice
    g.beginPath(); g.moveTo(-12, -16); g.quadraticCurveTo(-12, 2, 0, 3); g.quadraticCurveTo(12, 2, 12, -16); g.closePath(); g.fill();
    g.fillRect(-2, 3, 4, 9); g.beginPath(); g.ellipse(0, 14, 9, 3, 0, 0, TAU); g.fill();
  } else if (s === 'S') { // sword
    g.beginPath(); g.moveTo(0, -19); g.lineTo(3.5, -13); g.lineTo(3, 8); g.lineTo(-3, 8); g.lineTo(-3.5, -13); g.closePath(); g.fill();
    g.fillRect(-10, 8, 20, 3.5); g.fillRect(-2, 11, 4, 7); g.beginPath(); g.arc(0, 19.5, 2.8, 0, TAU); g.fill();
  } else { // pentacle: a coin with a star
    g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.stroke();
    g.lineWidth = 2.2; g.beginPath();
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i * 2 % 5) * TAU / 5; const px = Math.cos(a) * 12, py = Math.sin(a) * 12; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  }
  g.restore();
}
function fishStar(g, x, y, r, n = 5, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.closePath(); g.fill();
}
/* the picture in the middle of each arcana card (panel origin at its top left, w × hh) */
function fishArt(g, r, w, hh) {
  const cx = w / 2, ink = '#1b1626';
  g.lineJoin = 'round'; g.lineCap = 'round';
  const sky = (a, b) => { const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, hh); };
  const hills = (col, y0, amp) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, hh); g.lineTo(0, y0); for (let x = 0; x <= w; x += 6) g.lineTo(x, y0 - Math.sin(x / w * Math.PI * 1.4 + 0.4) * amp); g.lineTo(w, hh); g.closePath(); g.fill(); };
  const dots = (n, seed, col) => { const rr = mulberry32(seed); g.fillStyle = col; for (let i = 0; i < n; i++) fishStar(g, rr() * w, rr() * hh * 0.55, 1.5 + rr() * 2.2, 4, 0.4); };
  if (r === 'sun') {
    sky('#ffe7a3', '#ffb347');
    g.save(); g.translate(cx, hh * 0.38);
    g.fillStyle = '#ffcf3d';
    for (let i = 0; i < 16; i++) { g.save(); g.rotate(i * TAU / 16); g.beginPath(); if (i % 2) { g.moveTo(-7, -38); g.lineTo(0, -66); g.lineTo(7, -38); } else { g.moveTo(-6, -38); g.quadraticCurveTo(10, -50, 0, -60); g.quadraticCurveTo(-8, -50, 6, -38); } g.closePath(); g.fill(); g.restore(); }
    const sg = g.createRadialGradient(-8, -8, 4, 0, 0, 40); sg.addColorStop(0, '#fff6c8'); sg.addColorStop(1, '#ffb21e'); g.fillStyle = sg; g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.fill();
    g.strokeStyle = '#c8741a'; g.lineWidth = 2.4; g.beginPath(); g.arc(-12, -4, 4, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(12, -4, 4, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(0, 8, 11, 0.2, Math.PI - 0.2); g.stroke();
    g.restore();
    hills('#7fb24a', hh * 0.8, 10); hills('#5d9236', hh * 0.9, 6);
    for (const x of [w * 0.22, w * 0.78]) { g.strokeStyle = '#3f6b25'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, hh); g.lineTo(x, hh * 0.78); g.stroke(); g.fillStyle = '#ffcf3d'; g.beginPath(); g.arc(x, hh * 0.76, 8, 0, TAU); g.fill(); g.fillStyle = '#7a4a1a'; g.beginPath(); g.arc(x, hh * 0.76, 3.5, 0, TAU); g.fill(); }
  } else if (r === 'moon') {
    sky('#1b1c46', '#3b3478'); dots(18, 7, '#fff3c4');
    g.fillStyle = '#f5ebc2'; g.beginPath(); g.arc(cx, hh * 0.3, 34, 0, TAU); g.fill();
    g.fillStyle = '#26245a'; g.beginPath(); g.arc(cx + 15, hh * 0.27, 30, 0, TAU); g.fill();
    for (const s of [-1, 1]) { const x = cx + s * 54; g.fillStyle = '#7b7397'; g.fillRect(x - 11, hh * 0.52, 22, hh * 0.3); g.fillStyle = '#5d5578'; for (let i = 0; i < 3; i++) g.fillRect(x - 11 + i * 9, hh * 0.49, 5, 6); g.fillStyle = '#ffd36b'; g.fillRect(x - 3, hh * 0.6, 6, 9); }
    g.fillStyle = '#2f5a86'; g.fillRect(0, hh * 0.84, w, hh * 0.16);
    g.strokeStyle = '#c8b77a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, hh * 0.84); g.bezierCurveTo(cx - 20, hh * 0.74, cx + 20, hh * 0.66, cx, hh * 0.56); g.stroke();
    g.fillStyle = '#d9604a'; g.beginPath(); g.ellipse(cx, hh * 0.91, 12, 6, 0, 0, TAU); g.fill();
  } else if (r === 'star') {
    sky('#122a5c', '#2b5a9a'); dots(10, 3, '#fff6d8');
    g.fillStyle = '#ffe58a'; fishStar(g, cx, hh * 0.3, 40, 8, 0.38);
    g.fillStyle = '#fff8dc'; fishStar(g, cx, hh * 0.3, 18, 8, 0.4);
    const rr = mulberry32(11); g.fillStyle = '#fff3c4';
    for (let i = 0; i < 7; i++) fishStar(g, 18 + rr() * (w - 36), hh * 0.12 + rr() * hh * 0.4, 6 + rr() * 4, 8, 0.4);
    hills('#4f7a3c', hh * 0.78, 6);
    g.fillStyle = '#4fa3d8'; g.beginPath(); g.ellipse(cx, hh * 0.88, w * 0.36, 14, 0, 0, TAU); g.fill();
    g.strokeStyle = '#bfe6ff'; g.lineWidth = 2.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 30, hh * 0.68); g.quadraticCurveTo(cx + s * 22, hh * 0.78, cx + s * 14, hh * 0.86); g.stroke(); }
  } else if (r === 'tower') {
    sky('#1d1630', '#5a3f74');
    g.fillStyle = '#6c6a78'; g.beginPath(); g.moveTo(w * 0.1, hh); g.lineTo(w * 0.3, hh * 0.82); g.lineTo(w * 0.7, hh * 0.8); g.lineTo(w * 0.9, hh); g.closePath(); g.fill();
    g.fillStyle = '#9b958a'; g.fillRect(cx - 24, hh * 0.3, 48, hh * 0.55);
    g.strokeStyle = '#6b665d'; g.lineWidth = 1.5; for (let y = hh * 0.33; y < hh * 0.84; y += 10) { g.beginPath(); g.moveTo(cx - 24, y); g.lineTo(cx + 24, y); g.stroke(); }
    g.fillStyle = '#ff8a2a'; for (const [x, y] of [[cx - 10, hh * 0.45], [cx + 8, hh * 0.6]]) { g.fillRect(x - 5, y - 8, 10, 14); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(x - 6, y - 8); g.quadraticCurveTo(x, y - 24, x + 6, y - 8); g.fill(); g.fillStyle = '#ff8a2a'; }
    g.save(); g.translate(cx + 22, hh * 0.22); g.rotate(0.5); g.fillStyle = '#e2b13a'; g.beginPath(); g.moveTo(-24, 8); g.lineTo(-24, -6); g.lineTo(-14, 2); g.lineTo(-6, -10); g.lineTo(2, 2); g.lineTo(12, -6); g.lineTo(12, 8); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#fff6a8'; g.beginPath(); g.moveTo(w * 0.15, 0); g.lineTo(cx - 2, hh * 0.12); g.lineTo(cx - 12, hh * 0.15); g.lineTo(cx + 18, hh * 0.3); g.lineTo(cx - 2, hh * 0.18); g.lineTo(cx + 6, hh * 0.15); g.lineTo(w * 0.24, 0); g.closePath(); g.fill();
    g.fillStyle = '#ffd36b'; const rr = mulberry32(21); for (let i = 0; i < 12; i++) { const x = cx + (rr() - 0.5) * 120, y = hh * (0.2 + rr() * 0.5); g.beginPath(); g.arc(x, y, 2 + rr() * 2, 0, TAU); g.fill(); }
  } else if (r === 'wheel') {
    sky('#7fb0e8', '#cfe3f7');
    g.fillStyle = '#ffffff'; for (const [x, y, s] of [[22, 30, 1], [w - 26, 40, 0.8], [30, hh - 40, 0.9], [w - 30, hh - 30, 1]]) { g.beginPath(); g.arc(x, y, 14 * s, 0, TAU); g.arc(x + 14 * s, y + 4, 11 * s, 0, TAU); g.arc(x - 12 * s, y + 5, 10 * s, 0, TAU); g.fill(); }
    g.save(); g.translate(cx, hh * 0.5);
    g.fillStyle = '#e9b949'; g.beginPath(); g.arc(0, 0, 54, 0, TAU); g.fill();
    g.fillStyle = '#2f62ad'; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fill();
    g.strokeStyle = '#f4dc8e'; g.lineWidth = 3.5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(i * TAU / 8) * 44, Math.sin(i * TAU / 8) * 44); g.stroke(); }
    g.fillStyle = '#e9b949'; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill();
    g.fillStyle = '#7a3a1a'; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 - Math.PI / 4; fishStar(g, Math.cos(a) * 49, Math.sin(a) * 49, 4.5, 4, 0.4); }
    g.restore();
  } else if (r === 'magician') {
    sky('#f4dfb0', '#e9c98a');
    g.strokeStyle = '#a8302b'; g.lineWidth = 4;
    g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU, d = 1 + Math.sin(t) * Math.sin(t); const x = cx + 26 * Math.cos(t) / d, y = hh * 0.13 + 26 * Math.sin(t) * Math.cos(t) / d; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 2; g.fillRect(cx - 4, hh * 0.24, 8, hh * 0.38); g.strokeRect(cx - 4, hh * 0.24, 8, hh * 0.38);
    g.fillStyle = '#fff6c8'; fishStar(g, cx, hh * 0.24, 9, 8, 0.45);
    g.fillStyle = '#a8302b'; g.beginPath(); g.moveTo(cx - 36, hh * 0.62); g.lineTo(cx + 36, hh * 0.62); g.lineTo(cx + 26, hh * 0.38); g.lineTo(cx - 26, hh * 0.38); g.closePath(); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#7a4a2a'; g.fillRect(12, hh * 0.68, w - 24, 10); g.fillRect(20, hh * 0.68, 8, hh * 0.3); g.fillRect(w - 28, hh * 0.68, 8, hh * 0.3);
    for (const [s, x] of [['C', w * 0.22], ['S', w * 0.42], ['P', w * 0.6], ['W', w * 0.8]]) fishSuit(g, s, x, hh * 0.63, 22);
  } else { // fool
    sky('#ffe9b0', '#f2c873');
    g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(w * 0.78, hh * 0.16, 20, 0, TAU); g.fill();
    g.fillStyle = '#9a8f80'; g.beginPath(); g.moveTo(0, hh); g.lineTo(0, hh * 0.64); g.lineTo(w * 0.62, hh * 0.7); g.lineTo(w * 0.7, hh); g.closePath(); g.fill();
    g.fillStyle = '#c7b9a0'; g.beginPath(); g.moveTo(w * 0.7, hh); g.lineTo(w * 0.62, hh * 0.7); g.lineTo(w * 0.7, hh * 0.72); g.lineTo(w * 0.78, hh); g.closePath(); g.fill();
    // a little traveller striding toward the edge, bundle on a stick
    g.save(); g.translate(w * 0.48, hh * 0.68);
    g.fillStyle = '#2f6fb0'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(-14, -34); g.lineTo(12, -34); g.lineTo(10, 0); g.closePath(); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-12, 14); g.moveTo(6, 0); g.lineTo(14, 12); g.stroke();
    g.fillStyle = '#f1c9a0'; g.beginPath(); g.arc(0, -44, 9, 0, TAU); g.fill();
    g.fillStyle = '#e04a3a'; g.beginPath(); g.moveTo(-10, -50); g.lineTo(12, -52); g.lineTo(4, -64); g.closePath(); g.fill();
    g.strokeStyle = '#6b4220'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-6, -28); g.lineTo(-30, -58); g.stroke();
    g.fillStyle = '#c9a227'; g.beginPath(); g.arc(-31, -60, 7, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(14, -24, 6, 0, TAU); g.fill();
    g.restore();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(w * 0.3, hh * 0.86, 10, 6, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(w * 0.36, hh * 0.82, 5, 0, TAU); g.fill();
  }
}
function fishFaceCanvas(r, s) {
  const w = 180, hh = 310, c = vaultCanvas(w, hh), g = c.getContext('2d');
  rrect(g, 1, 1, w - 2, hh - 2, 12); g.fillStyle = '#f7f0dc'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#cbbd98'; g.stroke();
  // suit-coloured frame
  g.lineWidth = 3; g.strokeStyle = FISH_SUIT_COL[s]; rrect(g, 7, 7, w - 14, hh - 14, 8); g.stroke();
  // top band: the arcana's colour + numeral, so a card peeking out of a stack still reads
  const band = FISH_RANK_COL[r];
  rrect(g, 12, 12, w - 24, 46, 6); g.fillStyle = band; g.fill();
  g.fillStyle = '#fff7e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "900 30px Georgia, 'Times New Roman', serif"; g.fillText(FISH_NUM[r], w / 2, 36);
  fishSuit(g, s, 32, 35, 22); fishSuit(g, s, w - 32, 35, 22);
  // picture
  g.save(); g.translate(16, 62); rrect(g, 0, 0, w - 32, 196, 4); g.clip(); fishArt(g, r, w - 32, 196); g.restore();
  g.lineWidth = 2; g.strokeStyle = '#3a2c1a'; rrect(g, 16, 62, w - 32, 196, 4); g.stroke();
  // name banner
  rrect(g, 14, 264, w - 28, 32, 5); g.fillStyle = '#efe2bd'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#8a7348'; g.stroke();
  g.fillStyle = '#2a1d10'; g.font = `800 ${FISH_TITLE[r].length > 10 ? 15 : 17}px Georgia, 'Times New Roman', serif`; g.fillText(FISH_TITLE[r], w / 2, 281);
  return c;
}
function fishBackCanvas() {
  const w = 180, hh = 310, c = vaultCanvas(w, hh), g = c.getContext('2d');
  rrect(g, 1, 1, w - 2, hh - 2, 12); g.fillStyle = '#f7f0dc'; g.fill();
  rrect(g, 8, 8, w - 16, hh - 16, 8); const bg = g.createLinearGradient(0, 0, 0, hh); bg.addColorStop(0, '#231a4a'); bg.addColorStop(1, '#3a1f52'); g.fillStyle = bg; g.fill();
  g.save(); rrect(g, 8, 8, w - 16, hh - 16, 8); g.clip();
  const rr = mulberry32(42); g.fillStyle = 'rgba(255,226,150,0.55)';
  for (let i = 0; i < 40; i++) fishStar(g, rr() * w, rr() * hh, 1.2 + rr() * 2, 4, 0.4);
  g.restore();
  g.strokeStyle = '#d9b45a'; g.lineWidth = 2.5; rrect(g, 14, 14, w - 28, hh - 28, 6); g.stroke();
  g.lineWidth = 1; rrect(g, 19, 19, w - 38, hh - 38, 4); g.stroke();
  // a sun with a crescent moon tucked against it, mirrored top and bottom
  const emblem = (y, flip) => {
    g.save(); g.translate(w / 2, y); if (flip) g.rotate(Math.PI);
    g.fillStyle = '#e8c15a';
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12); g.beginPath(); g.moveTo(-4, -24); g.lineTo(0, -36); g.lineTo(4, -24); g.closePath(); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, 23, 0, TAU); g.fill();
    g.fillStyle = '#231a4a'; g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fill();
    g.fillStyle = '#f3e3b8'; g.beginPath(); g.arc(-3, 0, 13, 0, TAU); g.fill();
    g.fillStyle = '#231a4a'; g.beginPath(); g.arc(3, -3, 11, 0, TAU); g.fill();
    g.restore();
  };
  emblem(hh * 0.3, false); emblem(hh * 0.7, true);
  g.fillStyle = '#e8c15a'; fishStar(g, w / 2, hh / 2, 9, 4, 0.35);
  return c;
}
/* a Stand token's face: cream card, bevel lines, coloured tabs, sepia portrait in the inset */
function vaultTokenPaint(T, id) {
  const c = T.c, g = c.getContext('2d'), w = c.width, hh = c.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh);
  const bg = g.createLinearGradient(0, 0, w, hh); bg.addColorStop(0, '#f8f0d8'); bg.addColorStop(1, '#eee2c2');
  g.fillStyle = bg; g.fillRect(0, 0, w, hh);
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(140,118,78,0.32)'; g.strokeRect(9, 9, w - 18, hh - 18);
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.strokeRect(14, 14, w - 28, hh - 28);
  g.strokeStyle = 'rgba(140,118,78,0.2)'; g.strokeRect(20, 20, w - 40, hh - 40);
  const tab = id ? vaultTabColor(id) : VAULT_RED, tw = 52, td = 18;
  g.fillStyle = tab;
  g.fillRect(w / 2 - tw / 2, 0, tw, td); g.fillRect(w / 2 - tw / 2, hh - td, tw, td); g.fillRect(0, hh / 2 - tw / 2, td, tw); g.fillRect(w - td, hh / 2 - tw / 2, td, tw);
  const ix = Math.round(w * 0.22), iw = w - 2 * ix;
  const ig = g.createLinearGradient(0, ix, 0, ix + iw); ig.addColorStop(0, '#efe2bd'); ig.addColorStop(1, '#e5d4a8');
  g.fillStyle = ig; g.fillRect(ix, ix, iw, iw);
  g.strokeStyle = 'rgba(110,88,50,0.38)'; g.lineWidth = 3; g.strokeRect(ix + 1.5, ix + 1.5, iw - 3, iw - 3);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.strokeRect(ix + 6, ix + 6, iw - 12, iw - 12);
  if (id && STANDS[id]) {
    const src = vaultCanvas(200, 200); drawIcon('stand:' + id, src);
    const t2 = vaultCanvas(200, 200), g2 = t2.getContext('2d');
    g2.filter = 'grayscale(1) sepia(1) contrast(1.7) brightness(0.62)'; g2.drawImage(src, 0, 0); g2.drawImage(src, 0, 0); g2.filter = 'none';
    g2.globalCompositeOperation = 'source-atop'; g2.globalAlpha = 0.3; g2.fillStyle = tab; g2.fillRect(0, 0, 200, 200);
    g.fillStyle = 'rgba(150,118,62,0.22)'; g.fillRect(ix + 4, ix + 4, iw - 8, iw - 8);
    g.drawImage(t2, ix + 4, ix + 4, iw - 8, iw - 8);
  }
  T.tex.needsUpdate = true; T.id = id || null; T.tabCol.set(tab);
  vaultTokenTint(T);
}
function vaultTokenTint(T) {
  const k = T.dim;
  // the table sits under a strong lamp, so base colours stay low to read as cream, not white
  T.bodyM.color.setRGB(lerp(0.42, 0.075, k), lerp(0.42, 0.064, k), lerp(0.42, 0.037, k));
  T.topM.color.copy(T.bodyM.color);
  T.tabM.color.copy(T.tabCol).multiplyScalar(0.55).lerp(T.lockCol, k);
}
function vaultWispCanvas() {
  const c = vaultCanvas(256, 128), g = c.getContext('2d'), rr = mulberry32(19);
  g.filter = 'blur(3px)';
  for (let s = 0; s < 6; s++) {
    let x = 14 + rr() * 50, y = 28 + rr() * 72; const a0 = rr() * TAU, f = 6 + rr() * 6;
    for (let i = 0; i < 44; i++) {
      const t = i / 44; x += 4.4; y += Math.sin(a0 + t * f) * 2.6;
      const r = 5 + Math.sin(t * Math.PI) * 9, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  g.filter = 'none';
  return c;
}
function vaultChipTop() {
  const c = vaultCanvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#b3202b'; g.beginPath(); g.arc(64, 64, 64, 0, TAU); g.fill();
  g.fillStyle = '#f3e6c4';
  for (let i = 0; i < 8; i++) { g.save(); g.translate(64, 64); g.rotate(i / 8 * TAU); g.fillRect(-9, -63, 18, 16); g.restore(); }
  g.strokeStyle = '#f3e6c4'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 38, 0, TAU); g.stroke();
  g.fillStyle = '#f3e6c4'; g.font = "38px 'Dela Gothic One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', 64, 66);
  return c;
}
function vaultChipSide() {
  const c = vaultCanvas(256, 16), g = c.getContext('2d');
  g.fillStyle = '#b3202b'; g.fillRect(0, 0, 256, 16);
  g.fillStyle = '#f3e6c4'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 8, 0, 14, 16);
  return c;
}

/* ---------------- Darby ---------------- */
HAIR_EXTRA.DarbyWaves = (add, r, m) => {
  const lim = hl(0.33, 0.56, 0.7);
  add(hairCap(r * 1.1, lim, (a, th) => 0.05 * Math.sin(th * 3 + a)));
  const rr = mulberry32(77), grey = MAT.std('#9b9da6', 0.45, 0.15, { side: THREE.DoubleSide });
  // big swept locks for volume, taller on top and flaring at the sides
  for (let i = 0; i < 40; i++) {
    const phi = (rr() * 2 - 1) * Math.PI, a = Math.abs(phi), th = rr() * lim(a) * 0.9;
    const p = onSphere(r * 1.12, th, phi);
    const s = add(new THREE.SphereGeometry(r * (0.26 + rr() * 0.14), 10, 8), p.x, p.y + r * 0.1 * Math.cos(th), p.z);
    s.scale.set(1.1, 0.75, 1.1);
  }
  // soft waves curling out at the edges of the mass (rounded, not spiky)
  for (let i = 0; i < 13; i++) {
    const phi = -2.7 + i * 0.45, a = Math.abs(phi), th = lim(a) * (0.62 + 0.22 * rr());
    const p = onSphere(r * 1.2, th, phi), n = p.clone().normalize().add(V3(0, 0.25, 0)).normalize();
    const w = add(capsule(r * 0.17, r * 0.34, 10), p.x, p.y, p.z);
    w.quaternion.setFromUnitVectors(V3(0, 1, 0), n); w.position.addScaledVector(n, r * 0.12); w.scale.set(1.25, 1, 0.8);
  }
  // grey streaks over his right temple
  for (let i = 0; i < 4; i++) {
    const phi = -0.75 - i * 0.24, th = Math.PI * (0.27 + i * 0.03), p = onSphere(r * 1.21, th, phi);
    const sl = add(new THREE.BoxGeometry(r * 0.34, r * 0.1, r * 0.24), p.x, p.y, p.z); sl.material = grey; sl.rotation.set(-0.5, phi, 0.2);
  }
  // grey sideburns down both cheeks, stacked like links
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const th = Math.PI * (0.43 + i * 0.045), p = onSphere(r * 1.02, th, s * 1.3);
    const b = add(new THREE.BoxGeometry(r * 0.2, r * 0.13, r * 0.12), p.x, p.y, p.z); b.material = grey; b.rotation.y = s * 1.3;
  }
};
function makeDarby() {
  const hum = new Humanoid({
    skin: '#d9a676', body: 'm', hiFace: true, height: 1.04, bulk: 1.1, arm: 1.1,
    hair: 'DarbyWaves', hairColor: '#141218',
    face: { eyes: 'Sharp', eyeColor: '#c21d2b', mouth: 'Neutral', hairColor: '#141218', browColor: '#141218', brow: 1.7, facial: 'None' },
    outfit: [
      { type: 'top', color: '#f5f2ea', sleeves: 'long', collar: 'wide', collarColor: '#ffffff', rough: 0.8 },
      { type: 'pants', color: '#2b2430' },
      { type: 'shoes', style: 'dress', color: '#3b2419', sole: '#140e0b' },
      { type: 'vest', color: '#8a2631', open: 0.36, t: CLOTH_T * 2.2, rough: 0.7 },
      { type: 'top', color: '#ede1c2', open: 1.15, sleeves: 'long', t: CLOTH_T * 3.6, rough: 0.85 }
    ]
  });
  const d = hum.dim, cream = MAT.std('#f4ecd6', 0.8, 0, { side: THREE.DoubleSide });
  // big flared cuffs at the end of the jacket sleeves
  for (const k of ['L', 'R']) {
    const r0 = d.fr * 1.03 + CLOTH_T * 3.6;
    mesh(new THREE.CylinderGeometry(r0 + 0.003, r0 + 0.013, 0.07, 16, 1, true), cream, hum.j['el' + k], 0, -d.fa * 0.86 + 0.03, 0);
  }
  // pink tie on the shirt, between the open vest
  const pink = MAT.std('#e98fb4', 0.55);
  strapAcross(hum, [[0, 0.95], [0, 0.82], [0.003, 0.68], [0.005, 0.56]], 0.034, 0.005, pink, { lift: 0.003 });
  const kp = onTorso(hum, 0, 0.955, 'top', 0.012);
  mesh(roundedBox(0.042, 0.032, 0.022, 0.008), pink, hum.j.spine, kp.x, kp.y, kp.z);
  // thick handlebar mustache, painted onto the face
  const ft = hum.faceTex, g = (ft.canvas || ft.image).getContext('2d'), k = ft.faceScale || 1, cx = 128, my = 162;
  g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#141218';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx, my - 15);
    g.quadraticCurveTo(cx + s * 19, my - 17, cx + s * 25, my - 6);
    g.quadraticCurveTo(cx + s * 30, my + 6, cx + s * 28, my + 22);
    g.lineTo(cx + s * 21, my + 22);
    g.quadraticCurveTo(cx + s * 22, my + 5, cx + s * 15, my - 4);
    g.quadraticCurveTo(cx + s * 8, my - 8, cx, my - 7);
    g.closePath(); g.fill();
  }
  g.setTransform(1, 0, 0, 1, 0, 0); ft.needsUpdate = true;
  const tag = makeSprite('Darby', { size: 52, color: '#ffffff', stroke: '#000000', height: 0.06 });
  tag.position.set(0, hum.headR * 2.95, 0); hum.j.head.add(tag); hum.tag = tag;
  hum.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  hum.name = 'Darby';
  return hum;
}
/* Darby's poses (seated behind the table, facing +z) */
const DARBY_SEAT = { hipL: [-1.5, 0, 0.12], hipR: [-1.5, 0, -0.12], kneeL: [1.45], kneeR: [1.45] };
const DARBY_BASE = { spine: [0.3, 0, 0], neck: [-0.12, 0, 0], head: [-0.08, 0, 0], shL: [-1.05, 0, 0.3], elL: [-1.0, -0.7, 0], handL: [0, 0, 0.3], shR: [-1.05, 0, -0.3], elR: [-1.0, 0.7, 0], handR: [0, 0, -0.3] };
const dPose = o => Object.assign({}, DARBY_BASE, o);
const DARBY_POSE = {
  idle: dPose({}),
  hold: dPose({ spine: [0.18, 0, 0], head: [-0.2, 0, 0], shL: [-1.3, 0, 0.42], elL: [-1.35, -0.15, 0], handL: [0.3, 0, 0] }),
  raise: dPose({ spine: [0.08, 0, 0], neck: [-0.2, 0, 0], head: [-0.32, -0.2, 0], shL: [-2.1, 0, 0.55], elL: [-1.0, 0, 0], handL: [0.55, 0, 0] }),
  flick: dPose({ spine: [0.04, 0, 0], neck: [-0.25, 0, 0], head: [-0.45, -0.15, 0], shL: [-2.4, 0, 0.5], elL: [-0.55, 0, 0], handL: [0.15, 0, 0] }),
  low: dPose({ spine: [0.36, 0, 0], head: [0.1, 0, 0], shL: [-1.2, 0, 0], elL: [-0.9, -0.7, 0], handL: [0, 0, 0], shR: [-1.2, 0, 0], elR: [-0.9, 0.7, 0], handR: [0, 0, 0] }),
  toss: dPose({ spine: [0.45, 0, 0], neck: [-0.3, 0, 0], head: [0.05, 0, 0], shL: [-1.7, 0, 0.1], elL: [-0.35, -0.2, 0], handL: [0, 0, 0], shR: [-1.7, 0, -0.1], elR: [-0.35, 0.2, 0], handR: [0, 0, 0] }),
  fish: dPose({ spine: [0.16, 0, 0], neck: [-0.05, 0, 0], head: [-0.05, 0, 0], shL: [-0.95, 0, 0.12], elL: [-1.3, -0.65, 0], handL: [0, 0, 0], shR: [-0.95, 0, -0.12], elR: [-1.3, 0.65, 0], handR: [0, 0, 0] }),
  deal: dPose({ spine: [0.45, 0, 0], shR: [-1.35, 0, -0.05], elR: [-0.55, 0.3, 0] })
};

/* ---------------- the room ---------------- */
function vaultChair(W, x, z, rotY) {
  const g = grp(W.scene, x, 0, z); g.rotation.y = rotY;
  const m = MAT.std('#6b3a22', 0.7), dk = MAT.std('#4e2a18', 0.7);
  mesh(roundedBox(0.46, 0.05, 0.44, 0.012), m, g, 0, 0.47, 0);
  for (const [lx, lz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) mesh(new THREE.BoxGeometry(0.045, 0.47, 0.045), dk, g, lx, 0.235, lz);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), dk, g, s * 0.2, 0.78, -0.2);
  mesh(new THREE.BoxGeometry(0.47, 0.08, 0.05), m, g, 0, 1.05, -0.2);
  for (let i = -1; i <= 1; i++) mesh(new THREE.BoxGeometry(0.05, 0.44, 0.025), m, g, i * 0.1, 0.78, -0.2);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}
function makeVaultToken(i) {
  const g = new THREE.Group(), c = vaultCanvas(256, 256), tex = vaultCanvasTex(c);
  const bodyM = MAT.std('#efe5c8', 0.8), topM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }), tabM = MAT.std(VAULT_RED, 0.6);
  mesh(roundedBox(VT_W, VT_H, VT_D, 0.003), bodyM, g);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(VT_W - 0.004, VT_D - 0.004), topM); top.rotation.x = -Math.PI / 2; top.position.y = VT_H / 2 + 0.0004; g.add(top);
  // raised coloured tabs at the middle of each edge, sticking out a little
  const th = 0.011, y = VT_H / 2 + th / 2 - 0.002;
  mesh(new THREE.BoxGeometry(0.046, th, 0.026), tabM, g, 0, y, -VT_D / 2 + 0.007);
  mesh(new THREE.BoxGeometry(0.046, th, 0.026), tabM, g, 0, y, VT_D / 2 - 0.007);
  mesh(new THREE.BoxGeometry(0.026, th, 0.046), tabM, g, -VT_W / 2 + 0.007, y, 0);
  mesh(new THREE.BoxGeometry(0.026, th, 0.046), tabM, g, VT_W / 2 - 0.007, y, 0);
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.vnpc = 'table'; o.userData.vtok = i; } });
  const T = { g, c, tex, bodyM, topM, tabM, i, dim: 0, lift: 0, hop: 0, id: undefined, tabCol: new THREE.Color(VAULT_RED), lockCol: new THREE.Color(VAULT_LOCK_TAB) };
  vaultTokenPaint(T, null);
  return T;
}
function makeVaultChip(W) {
  if (!W.chipMats) {
    const top = vaultCanvasTex(vaultChipTop()), side = vaultCanvasTex(vaultChipSide());
    W.chipMats = [MAT.std('#ffffff', 0.45, 0, { map: side }), MAT.std('#ffffff', 0.45, 0, { map: top }), MAT.std('#ffffff', 0.45, 0, { map: top })];
    W.chipGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.0075, 32);
  }
  const m = new THREE.Mesh(W.chipGeo, W.chipMats); m.castShadow = m.receiveShadow = true;
  W.scene.add(m); return m;
}
function buildVaultRoom() {
  const W = newWorld({ bg: '#140906', fog: ['#140906', 9, 20], kind: 'vault' });
  const S = W.scene;
  const X0 = -3.3, X1 = 3.3, Z0 = -2.3, Z1 = 4.2, HH = 3.3, ZM = (Z0 + Z1) / 2;
  addPlane(W, X1 - X0, Z1 - Z0, 0, 0, ZM, MAT.std('#d9b591', 0.85, 0, { map: Tex.rep(vaultFloorTex(), 3, 3) }));
  // terracotta walls with a darker band along the bottom
  const wallM = MAT.std('#cd5a3b', 0.95), bandM = MAT.std('#a13d27', 0.92), ledgeM = MAT.std('#7a3f24', 0.75);
  addBox(W, X1 - X0 + 0.4, HH, 0.2, 0, 0, Z0 - 0.1, wallM);
  addBox(W, 0.2, HH, Z1 - Z0, X0 - 0.1, 0, ZM, wallM);
  addBox(W, 0.2, HH, Z1 - Z0, X1 + 0.1, 0, ZM, wallM);
  addBox(W, X1 - X0, 0.6, 0.03, 0, 0, Z0 + 0.015, bandM, { collide: false });
  addBox(W, 0.03, 0.6, Z1 - Z0, X0 + 0.015, 0, ZM, bandM, { collide: false });
  addBox(W, 0.03, 0.6, Z1 - Z0, X1 - 0.015, 0, ZM, bandM, { collide: false });
  addBox(W, X1 - X0, 0.04, 0.06, 0, 0.6, Z0 + 0.03, ledgeM, { collide: false });
  addBox(W, 0.06, 0.04, Z1 - Z0, X0 + 0.03, 0.6, ZM, ledgeM, { collide: false });
  addBox(W, 0.06, 0.04, Z1 - Z0, X1 - 0.03, 0.6, ZM, ledgeM, { collide: false });
  addPlane(W, X1 - X0, Z1 - Z0, 0, HH, ZM, MAT.std('#2b1a12', 1), Math.PI / 2);
  // window with a thick wooden frame: two columns, three rows of warm panes
  const wx = 0.3, wy0 = 1.4, ww = 1.2, wh = 1.5, wz = Z0 + 0.01;
  emissiveBox(W, ww, wh, 0.02, wx, wy0 + wh / 2, wz + 0.01, '#f3da8e', 1.0);
  const frM = MAT.std('#77502f', 0.7);
  const fb = (w, hgt, x, y) => addBox(W, w, hgt, 0.14, x, y, wz + 0.07, frM, { collide: false });
  fb(ww + 0.24, 0.12, wx, wy0 + wh); fb(ww + 0.24, 0.12, wx, wy0 - 0.12);
  fb(0.12, wh, wx - ww / 2 - 0.06, wy0); fb(0.12, wh, wx + ww / 2 + 0.06, wy0);
  fb(0.07, wh, wx, wy0); fb(ww, 0.07, wx, wy0 + wh / 3 - 0.035); fb(ww, 0.07, wx, wy0 + 2 * wh / 3 - 0.035);
  addBox(W, ww + 0.36, 0.05, 0.22, wx, wy0 - 0.17, wz + 0.11, frM, { collide: false });
  // cream pillar on the left
  const creamM = MAT.std('#e4d8b6', 0.9);
  addBox(W, 0.5, HH, 0.5, X0 + 0.25, 0, -0.9, creamM);
  addBox(W, 0.6, 0.12, 0.6, X0 + 0.25, 0, -0.9, MAT.std('#cdbf98', 0.9));
  // doorway back to the garage (left wall)
  const exitG = grp(S), dz = 1.9;
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), new THREE.MeshBasicMaterial({ color: '#0d0704' })); hole.position.set(X0 + 0.012, 1.1, dz); hole.rotation.y = Math.PI / 2; exitG.add(hole);
  const exitM = MAT.std('#e6dab8', 0.85);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.1, 2.3, 0.1), exitM, exitG, X0 + 0.05, 1.15, dz + s * 0.55);
  mesh(new THREE.BoxGeometry(0.1, 0.12, 1.2), exitM, exitG, X0 + 0.05, 2.32, dz);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.17), new THREE.MeshStandardMaterial({ map: textPatchTex('GARAGE', '#2b1a12', '#f0d79a', 200, 60), roughness: 0.6, transparent: true }));
  sign.position.set(X0 + 0.02, 2.58, dz); sign.rotation.y = Math.PI / 2; exitG.add(sign);
  exitG.traverse(o => { o.userData.vnpc = 'exit'; });
  W.exitG = exitG; W.exitM = exitM;
  point(W, '#ff9a4a', 0.6, V3(X0 + 0.5, 1.4, dz), 3, 1.8);
  // broken boards leaning on the back wall (right)
  const bM = MAT.std('#8c6a45', 0.85, 0, { map: Tex.rep(Tex.get('wood'), 0.3, 1) }), bx = 1.75;
  for (let i = 0; i < 5; i++) { const L = 2.3 - (i % 2) * 0.35; const p = mesh(new THREE.BoxGeometry(0.12, L, 0.04), bM, S, bx + i * 0.25, L / 2, Z0 + 0.2 + (i % 2) * 0.05); p.rotation.z = (i - 2) * 0.03; p.rotation.x = -0.06; }
  for (const [y, rz, len, dx] of [[1.85, 0.04, 1.3, 0.5], [1.12, -0.05, 1.15, 0.45], [0.5, 0.08, 0.7, 0.75]]) { const p = mesh(new THREE.BoxGeometry(len, 0.1, 0.04), bM, S, bx + dx, y, Z0 + 0.28); p.rotation.z = rz; }
  // crate with X braces
  const cs = 0.8, cr = crate(W, 2.15, -0.7, cs, 0.45), brM = MAT.std('#5e4128', 0.8);
  for (let f = 0; f < 4; f++) {
    const hold = grp(cr); hold.rotation.y = f * Math.PI / 2;
    for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(cs * 1.24, 0.07, 0.03), brM, hold, 0, 0, cs / 2 + 0.016); p.rotation.z = s * Math.PI / 4; }
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(cs + 0.02, 0.07, 0.03), brM, hold, 0, s * (cs / 2 - 0.035), cs / 2 + 0.017);
  }
  // card table: green felt in a wooden rim
  const T = grp(S), woodM = MAT.std('#5a331f', 0.6), feltM = MAT.std('#949494', 0.95, 0, { map: Tex.rep(vaultFeltTex(), 3, 2) });
  mesh(new THREE.BoxGeometry(1.36, 0.03, 0.88), feltM, T, 0, VT_FELT - 0.015, 0);
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(1.46, 0.045, 0.05), woodM, T, 0, VT_FELT - 0.01, s * 0.465); mesh(new THREE.BoxGeometry(0.05, 0.045, 0.88), woodM, T, s * 0.705, VT_FELT - 0.01, 0); }
  mesh(new THREE.BoxGeometry(1.4, 0.1, 0.9), woodM, T, 0, VT_FELT - 0.08, 0);
  for (const [x, z] of [[-0.64, -0.4], [0.64, -0.4], [-0.64, 0.4], [0.64, 0.4]]) mesh(new THREE.BoxGeometry(0.07, VT_FELT - 0.03, 0.07), woodM, T, x, (VT_FELT - 0.03) / 2, z);
  T.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.vnpc = 'table'; } });
  W.tableG = T; W.feltM = feltM;
  vaultChair(W, 0, -0.74, 0); vaultChair(W, -0.98, 0.02, Math.PI / 2); vaultChair(W, 0.98, -0.02, -Math.PI / 2); vaultChair(W, 0.5, 0.8, Math.PI - 0.28);
  // light: warm and even, like a lazy afternoon
  S.add(new THREE.HemisphereLight('#fff0dc', '#6a3a26', 0.72));
  spot(W, '#ffe6c2', 2.1, V3(0.8, 3.2, 1.6), V3(0, 0.6, -0.3), { angle: 1.05, pen: 0.85, dist: 10, shadow: true, res: 1024 });
  point(W, '#ffd28a', 0.8, V3(0.3, 2.0, -1.6), 5);
  const fill = new THREE.DirectionalLight('#fff1e0', 0.45); fill.position.set(-2, 3, 3); S.add(fill);
  // Darby, seated behind the table
  const D = makeDarby(); D.root.position.set(0, 0, -0.74); S.add(D.root); W.darby = D;
  D.root.traverse(o => { o.userData.vnpc = 'darby'; });
  // you, standing by the near chair
  const P = makePlayerAvatar(vaultSave().ap); P.root.position.set(-0.42, 0, 0.92); P.root.rotation.y = Math.PI - 0.12; S.add(P.root); W.pav = P;
  // the four tokens lie face down in a row; Darby's chips sit by his right hand
  W.tokens = [];
  for (let i = 0; i < VAULT_TOKENS; i++) { const Tk = makeVaultToken(i); S.add(Tk.g); W.tokens.push(Tk); }
  W.chips = [];
  for (let k = 0; k < VAULT_MAX - (vaultSave().chips || 0); k++) { const c = makeVaultChip(W); c.position.set(-0.5, VT_FELT + 0.004 + k * 0.0078, -0.3); c.rotation.y = k * 0.7; W.chips.push(c); }
  W.cam = { pos: V3(0.2, 3.05, 2.85), look: V3(0.05, 0.62, -0.42) };
  return W;
}

/* ---------------- styles for the vault overlays ---------------- */
(function () {
  const pat = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30'><g fill='%232a2726'><circle cx='7.5' cy='7.5' r='3'/><path d='M22.5 17l4.5 4.5-4.5 4.5-4.5-4.5z'/></g></svg>\")";
  const css = `
#vaultHud{position:fixed;left:max(16px,env(safe-area-inset-left,0px));top:16px;z-index:9;padding:10px 16px;min-width:210px}
#vaultHud .nm{font-family:var(--display);font-size:17px;color:var(--gold);letter-spacing:.03em}
#vaultHud .ch{display:flex;align-items:center;gap:8px;margin:4px 0 8px;font-size:15px}
#vaultHud .ch b{font-size:20px;font-weight:900;display:inline-block}
#vaultHud .ch b.pop{animation:vPop .55s}
.vChip{width:22px;height:22px;border-radius:50%;background:radial-gradient(circle,#b3202b 0 36%,#f3e6c4 37% 45%,#b3202b 46% 100%);box-shadow:0 0 0 2px #6f0f16,inset 0 0 0 3px rgba(243,230,196,.85);flex:none}
@keyframes vPop{0%{transform:scale(1)}40%{transform:scale(1.6);color:var(--gold)}100%{transform:scale(1)}}
#vStore{position:fixed;inset:0;z-index:11;pointer-events:none}
#vStore[hidden]{display:none}
.vPlaque{position:absolute;transform:translate(-50%,-100%);box-sizing:border-box;padding:8px 8px 9px;background:#3a3a3a;border:2px solid #b8743f;border-radius:7px;box-shadow:inset 0 0 0 2px #262626,inset 0 0 0 3px rgba(184,116,63,.5),0 4px 10px rgba(0,0,0,.45);text-align:center;color:#ececec;opacity:0;transition:opacity .18s linear,background-color .12s;font-family:Nunito,sans-serif;min-height:66px;display:flex;flex-direction:column;justify-content:center}
.vPlaque.on{opacity:1}
.vPlaque.hov{background:#5e5e5e}
.vPlaque i{position:absolute;width:5px;height:5px;border-radius:50%;background:#c0302c}
.vPlaque i:nth-child(1){left:3px;top:3px}.vPlaque i:nth-child(2){right:3px;top:3px}.vPlaque i:nth-child(3){left:3px;bottom:3px}.vPlaque i:nth-child(4){right:3px;bottom:3px}
.vPlaque .t{font-weight:800;font-size:11px;letter-spacing:.14em;color:#c9c9c9}
.vPlaque .n{font-weight:900;font-size:clamp(13px,1.55vw,22px);line-height:1.08;text-transform:uppercase;letter-spacing:.03em;color:#f3f3f3}
.vPlaque .s{font-weight:700;font-size:13px;color:#cdcdcd;margin-top:1px}
.vPlaque.lock .n{font-size:clamp(18px,2.2vw,30px);color:#d6d6d6;letter-spacing:.05em}
#vBanner{position:absolute;left:0;right:0;bottom:0;height:122px;background-color:#1d1b1a;background-image:${pat};opacity:0;transition:opacity .15s linear;pointer-events:auto;box-shadow:0 -6px 22px rgba(0,0,0,.5)}
#vBanner.on{opacity:1}
#vBanner .ttl{position:absolute;left:0;right:0;top:28px;text-align:center;font-family:Nunito,sans-serif;font-weight:900;font-size:36px;letter-spacing:.06em;color:#f6f2ea;text-shadow:0 2px 0 #000}
#vBanner .sub{position:absolute;left:0;right:0;top:76px;text-align:center;font-size:13px;color:#cfc7b8;font-weight:700;padding:0 180px}
#vBanner .trim{position:absolute;left:2.5%;right:2.5%;height:3px;background:#c27a43;box-shadow:0 1px 0 #6a3a1c}
#vBanner .trim.a{top:7px}#vBanner .trim.b{bottom:11px}
#vBanner .trim:before,#vBanner .trim:after{content:'';position:absolute;top:-4.5px;width:12px;height:12px;background:#c27a43;transform:rotate(45deg)}
#vBanner .trim:before{left:-6px}#vBanner .trim:after{right:-6px}
#vBanner .trim b{position:absolute;left:50%;top:-4px;width:34px;height:11px;margin-left:-17px;background:#c27a43;border-radius:3px}
#vBanner .vBack{position:absolute;right:max(20px,env(safe-area-inset-right,0px));top:44px}
#vBubble,#vYou{position:fixed;z-index:13;pointer-events:none;background:#fbf5e6;color:#2a1810;border:2px solid #3b2116;border-radius:14px;padding:8px 14px;font-weight:800;font-size:15px;max-width:340px;box-shadow:0 6px 16px rgba(0,0,0,.4);line-height:1.35}
#vBubble[hidden],#vYou[hidden]{display:none}
#vBubble{transform:translate(0,-100%)}
#vBubble:after{content:'';position:absolute;left:14px;bottom:-11px;border:9px solid transparent;border-top-color:#3b2116;border-bottom:0}
#vYou{left:50%;bottom:44%;transform:translateX(-50%);background:#22262f;color:#f2efe6;border-color:#d9b25a}
#vBubble.pop,#vYou.pop{animation:vBub .22s ease-out}
@keyframes vBub{0%{opacity:0}100%{opacity:1}}
#vFish{position:fixed;inset:0;z-index:10;pointer-events:none}
#vFish[hidden]{display:none}
#vFish .score{position:absolute;left:50%;top:16px;transform:translateX(-50%);padding:8px 18px;font-size:15px;white-space:nowrap}
#vFish .score b{color:var(--gold)}
#vFish .status{position:absolute;left:50%;top:62px;transform:translateX(-50%);padding:6px 16px;font-size:14px;white-space:nowrap;color:#f3efe2}
#vFish .leave{position:absolute;right:max(16px,env(safe-area-inset-right,0px));top:16px;pointer-events:auto}
#vEnd{position:fixed;left:50%;top:46%;transform:translate(-50%,-50%);z-index:19;padding:20px 28px;text-align:center;min-width:320px}
#vEnd .hd{font-family:var(--display);font-size:30px;color:var(--gold)}
#vEnd .row{display:flex;gap:10px;justify-content:center;margin-top:14px}
`;
  document.head.append(h('style', { id: 'vaultCss' }, css));
})();

/* =========================================================
   VAULT mode
   ========================================================= */
const Vault = {
  W: null, active: false, view: null, clock: 0, ray: new THREE.Raycaster(), hover: null, holdP: 0, armed: false,
  opening: null, leaving: false, ui: null, F: null, anims: [], fired: {}, cutT: 0,
  _p: new THREE.Vector3(), _q: new THREE.Quaternion(), _m4: new THREE.Matrix4(), _o: { p: new THREE.Vector3(), q: new THREE.Quaternion() },

  /* ---------- the garage vault door swings open ---------- */
  fromHub() {
    if (this.opening || this.active || Game.state !== 'hub') return;
    const dir = R.camera.getWorldDirection(V3());
    this.opening = { t: 0, W: World.cur, p0: R.camera.position.clone(), l0: R.camera.position.clone().addScaledVector(dir, 4), fading: false };
    $('#hubHud').hidden = true; $('#hoverTag').hidden = true; R.renderer.domElement.style.cursor = 'default';
    Sfx.noise({ type: 'lowpass', freq: 380, sweep: 110, gain: 0.55, dur: 1.0 }); Sfx.tone({ freq: 62, to: 40, type: 'sine', gain: 0.35, dur: 0.8 }); Sfx.tone({ freq: 900, to: 520, type: 'triangle', gain: 0.03, dur: 0.5, delay: 0.1 });
  },
  doorTick(dt) {
    const o = this.opening; if (!o) return;
    o.t += dt;
    const k = smooth(clamp(o.t / 0.95, 0, 1));
    if (o.W && o.W.vaultHinge) o.W.vaultHinge.rotation.y = lerp(-0.62, -1.62, k);
    R.camera.position.lerpVectors(o.p0, V3(4.25, 1.4, -2.55), k * 0.85);
    R.camera.lookAt(this._p.lerpVectors(o.l0, V3(4.6, 1.25, -5.2), k));
    if (o.t > 0.5 && !o.fading) { o.fading = true; UI.fade(true, 380).then(() => this.enter()); }
  },
  async enter() {
    if (this.active) return;
    this.leaving = false;
    Game.state = 'vault'; Hub.exit(); UI.closeMenu(); UI.dlg.hide();
    await UI.fade(true, 250);
    this.opening = null;
    const W = buildVaultRoom();
    Game.setWorld(W, { fovValue: 50 });
    this.W = W; this.active = true; this.view = 'room'; this.clock = 0; this.hover = null; this.holdP = 0; this.F = null; this.anims = []; this.fx = this.fy = 0; this._tg = null; this.hoverTok = null;
    Game.mode = this;
    HUD.show({});
    this.buildUI();
    Sfx.ambience('vault');
    await UI.fade(false, 600);
    const s = vaultSave();
    if (!s.vaultMet) { s.vaultMet = true; Save.write(); this.darbySay(DARBY_LINES.first, 7); }
    else this.darbySay(pick(DARBY_LINES.greet), 2.6);
  },
  exit() {
    if (!this.active) return;
    this.active = false; this.F = null; this.view = null; this.anims = [];
    if (this.ui) { for (const k in this.ui) { const e = this.ui[k]; if (e && e.remove) e.remove(); } this.ui = null; }
    HoldE.hide(); $('#hoverTag').hidden = true; R.renderer.domElement.style.cursor = 'default';
    HUD.show(null);
  },
  leave() { if (this.leaving || !this.active) return; this.leaving = true; Sfx.click(); Game.enterHub(); },

  /* ---------- overlays ---------- */
  buildUI() {
    const ui = this.ui = {};
    ui.chipN = h('b', {}, String(vaultSave().chips || 0));
    ui.hud = h('div', { id: 'vaultHud', class: 'box' }, h('div', { class: 'nm' }, "Darby's vault"), h('div', { class: 'ch' }, h('span', { class: 'vChip' }), ui.chipN, h('span', {}, ` / ${VAULT_MAX} chips`)),
      h('button', { class: 'btn', onclick: () => this.leave() }, Icon.el('back', 15, 'currentColor', { stroke: 2.6, style: 'vertical-align:-0.2em;display:inline-block;margin-right:6px' }), 'Garage'));
    ui.bubble = h('div', { id: 'vBubble', hidden: true });
    ui.you = h('div', { id: 'vYou', hidden: true });
    ui.plaques = [];
    ui.store = h('div', { id: 'vStore', hidden: true });
    for (let i = 0; i < VAULT_TOKENS; i++) { const p = h('div', { class: 'vPlaque' }, h('i'), h('i'), h('i'), h('i'), h('div', { class: 't' }), h('div', { class: 'n' }), h('div', { class: 's' })); ui.plaques.push(p); ui.store.append(p); }
    ui.sub = h('div', { class: 'sub' });
    ui.banner = h('div', { id: 'vBanner' }, h('div', { class: 'trim a' }, h('b')), h('div', { class: 'ttl' }, 'STAND STORAGE'), ui.sub, h('div', { class: 'trim b' }, h('b')),
      h('button', { class: 'btn vBack', onclick: () => this.toRoom() }, 'Back · Esc'));
    ui.store.append(ui.banner);
    ui.score = h('div', { class: 'score box' }); ui.status = h('div', { class: 'status box' });
    ui.fish = h('div', { id: 'vFish', hidden: true }, ui.score, ui.status, h('button', { class: 'btn leave', onclick: () => this.fishQuit(true) }, 'Leave table'));
    document.body.append(ui.hud, ui.store, ui.fish, ui.bubble, ui.you);
  },
  hudChips(pop) { if (!this.ui) return; const b = this.ui.chipN; b.textContent = String(vaultSave().chips || 0); if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } },
  darbySay(text, dur = 2.2) {
    if (!this.ui) return;
    const b = this.ui.bubble; b.textContent = text; b.hidden = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    this.bubbleEnd = this.clock + dur;
    for (let i = 0; i < Math.min(5, 1 + (text.length / 14 | 0)); i++) Sfx.tone({ freq: rand(140, 200), type: 'triangle', gain: 0.045, dur: 0.06, delay: i * 0.085 });
  },
  youSay(text, dur = 1.5) {
    if (!this.ui) return;
    const b = this.ui.you; b.textContent = text; b.hidden = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    this.youEnd = this.clock + dur;
  },
  screen(v) { const p = v.clone().project(R.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, ok: p.z < 1 }; },
  overlays() {
    const ui = this.ui; if (!ui) return;
    if (!ui.bubble.hidden) {
      if (this.clock > this.bubbleEnd) ui.bubble.hidden = true;
      else {
        const hd = this.W.darby.j.head.getWorldPosition(this._p).add(V3(0.1, 0.3, 0)), s = this.screen(hd);
        const bw = ui.bubble.offsetWidth || 240, bh = ui.bubble.offsetHeight || 50;
        ui.bubble.style.left = clamp(s.x, 10, innerWidth - bw - 10) + 'px'; ui.bubble.style.top = clamp(s.y, bh + 10, innerHeight - 20) + 'px';
      }
    }
    if (!ui.you.hidden && this.clock > this.youEnd) ui.you.hidden = true;
  },
  anim(dur, fn, delay = 0) { this.anims.push({ t0: this.clock + delay, dur, fn }); },

  /* ---------- per frame ---------- */
  update(dt) {
    if (!this.active) return;
    this.clock += dt;
    FX.update(dt);
    const vf = Math.max(46, 2 * Math.atan(Math.tan(37 * Math.PI / 180) / R.camera.aspect) * 180 / Math.PI);
    if (Math.abs(R.camera.fov - vf) > 0.5) R.setFov(vf);
    for (let i = this.anims.length - 1; i >= 0; i--) { const a = this.anims[i]; if (this.clock < a.t0) continue; const k = clamp((this.clock - a.t0) / a.dur, 0, 1); a.fn(k); if (k >= 1) this.anims.splice(i, 1); }
    this.poseAvatar();
    if (this.view === 'room') this.roomUpdate(dt);
    else if (this.view === 'cut') this.cutUpdate(dt);
    else if (this.view === 'storage') this.storageUpdate(dt);
    else if (this.view === 'fish') this.fishUpdate(dt);
    this.overlays();
  },
  poseD(A, B, k) {
    const D = this.W.darby; D.resetPose(); D.j.hips.position.y = 0.52;
    D.set(DARBY_SEAT);
    if (B) D.blend(A, B, smooth(clamp(k, 0, 1))); else D.set(A);
    D.breathe(this.clock, 1.2);
  },
  poseAvatar() {
    const P = this.W.pav; if (!P || !P.root.visible) return;
    P.resetPose(); P.set({ shL: [0.04, 0, 0.1], shR: [0.04, 0, -0.1], elL: [-0.15], elR: [-0.15] }); P.breathe(this.clock, 1);
  },
  camRoom() { const c = this.W.cam; R.camera.position.copy(c.pos); R.camera.lookAt(c.look); },
  tokensRest() {
    for (const T of this.W.tokens) {
      T.g.visible = true; T.g.position.set((T.i - 1.5) * VT_STEP, VT_FELT + VT_H / 2, 0.02); T.g.quaternion.copy(VQ_FLIP);
      if (T.dim) { T.dim = 0; vaultTokenTint(T); }
    }
  },

  /* ---------- the room: hover + hold E ---------- */
  targets() {
    const W = this.W, D = W.darby;
    return this._tg || (this._tg = {
      darby: { id: 'darby', hold: true, text: 'Stand storage', at: () => D.j.head.getWorldPosition(V3()).add(V3(0, 0.36, 0)), glow: on => D.glow(on ? 0.07 : 0, on ? 0.05 : 0, on ? 0.03 : 0), act: () => this.cutStart() },
      table: { id: 'table', hold: true, text: 'Play Go Fish', at: () => V3(0, VT_FELT + 0.26, 0.02), glow: on => { W.feltM.emissive.setRGB(on ? 0.05 : 0, on ? 0.07 : 0, on ? 0.03 : 0); for (const T of W.tokens) T.bodyM.emissive.setRGB(on ? 0.08 : 0, on ? 0.06 : 0, on ? 0.02 : 0); }, act: () => this.fishStart() },
      exit: { id: 'exit', hold: false, label: 'Garage', role: 'Back to the hideout', at: () => V3(-3.25, 2.5, 1.9), glow: on => W.exitM.emissive.setRGB(on ? 0.12 : 0, on ? 0.09 : 0, on ? 0.04 : 0), act: () => this.leave() }
    });
  },
  setHover(n) {
    if (this.hover === n) return;
    if (this.hover) this.hover.glow(false);
    this.hover = n; this.holdP = 0; this.armed = false;
    R.renderer.domElement.style.cursor = n ? 'pointer' : 'default';
    if (!n || n.hold) $('#hoverTag').hidden = true;
    if (!n || !n.hold) HoldE.hide();
    if (!n) return;
    n.glow(true); Sfx.hover();
    if (!n.hold) { const tag = $('#hoverTag'); $('.n', tag).textContent = n.label; $('.r', tag).textContent = n.role; tag.hidden = false; }
  },
  roomUpdate(dt) {
    const W = this.W;
    this.poseD(DARBY_POSE.idle);
    const mx = clamp((Input.mouse.x / innerWidth - 0.5) || 0, -0.5, 0.5), my = clamp((Input.mouse.y / innerHeight - 0.5) || 0, -0.5, 0.5);
    W.darby.j.head.rotation.y += mx * 0.45 + Math.sin(this.clock * 0.5) * 0.05;
    this.fx = damp(this.fx || 0, mx, 3.2, dt); this.fy = damp(this.fy || 0, my, 3.2, dt);
    const cp = W.cam.pos, cl = W.cam.look;
    R.camera.position.set(cp.x + this.fx * 0.3, cp.y - this.fy * 0.12, cp.z);
    R.camera.lookAt(cl.x + this.fx * 0.3, cl.y - this.fy * 0.12, cl.z);
    R.camera.rotateY(-this.fx * 0.16); R.camera.rotateX(-this.fy * 0.09);
    this.tokensRest();
    if (Input.pressed('Escape')) { this.leave(); return; }
    if (UI.menuOpen || HoldE.popT > 0) { this.setHover(null); return; }
    const ndc = new THREE.Vector2((Input.mouse.x / innerWidth) * 2 - 1, -(Input.mouse.y / innerHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, R.camera);
    const hits = this.ray.intersectObjects([W.darby.root, W.tableG, W.exitG, ...W.tokens.map(T => T.g)], true);
    const id = hits.length ? hits[0].object.userData.vnpc : null;
    const n = id ? this.targets()[id] : null;
    this.setHover(n);
    if (!n) return;
    if (!n.hold) {
      const tag = $('#hoverTag'), s = this.screen(n.at());
      tag.style.left = clamp(s.x, (tag.offsetWidth || 160) / 2 + 10, innerWidth - (tag.offsetWidth || 160) / 2 - 10) + 'px'; tag.style.top = clamp(s.y, 80, innerHeight - 10) + 'px';
      if (Input.mouse.lDown) n.act();
      return;
    }
    if (Input.mouse.lDown) this.armed = true;
    if (!Input.mouse.l) this.armed = false;
    const on = Input.held('KeyE') || (this.armed && Input.mouse.l);
    this.holdP = on ? Math.min(1, this.holdP + dt / VAULT_HOLD) : Math.max(0, this.holdP - dt * 3);
    HoldE.show(n.text, this.holdP, n.at(), 'E');
    if (this.holdP >= 1) {
      this.holdP = 0; this.armed = false; HoldE.popNow(); Sfx.click();
      const act = n.act; this.setHover(null); act();
    }
  },

  /* =====================================================
     STAND STORAGE: Darby's card trick, then the four tokens
     timings follow the reference clip, from the moment the hold completes
     ===================================================== */
  cutStart() {
    const W = this.W;
    this.view = 'cut'; this.cutT = 0; this.fired = {};
    this.ui.hud.hidden = true; this.ui.store.hidden = false;
    this.ui.banner.classList.remove('on'); for (const p of this.ui.plaques) p.classList.remove('on', 'hov');
    this.refreshStore();
    const s = vaultSave();
    for (const T of W.tokens) {
      T.dim = 0; T.lift = 0; T.hop = 0; T.fl = null; T.tp = null;
      vaultTokenPaint(T, s.vault[T.i] || null);
      T.sp = V3((T.i - 1.5) * 0.135 + rand(-0.03, 0.03), VT_FELT + VT_H / 2, -0.07 + rand(-0.05, 0.05)); T.sy = rand(-0.5, 0.5);
      T.ax = V3(rand(-0.4, 0.4), rand(-0.3, 0.3), 1).normalize(); T.spin = T.i % 2 ? 2 : 1;
    }
    if (!(s.chips || 0) && !s.vault.some(Boolean)) this.anim(0.01, () => this.darbySay(DARBY_LINES.noChip, 3.2), 3.6);
  },
  cue(name, at) { if (this.cutT >= at && !this.fired[name]) { this.fired[name] = true; return true; } return false; },
  handPalm(k, out) { return this.W.darby.j['hand' + k].localToWorld(out.set(0, -0.07, 0.01)); },
  cutUpdate(dt) {
    const W = this.W, D = W.darby, P = DARBY_POSE;
    if (Input.pressed('Escape') && this.cutT >= 2.5) { this.toRoom(); return; }
    let skipped = false;
    if (Input.pressed('Escape') || (Input.mouse.lDown && this.cutT < 2.5)) { this.cutT = Math.max(this.cutT, 3.4); this.fired.smoke = true; skipped = true; }
    const t = (this.cutT += dt);
    // Darby
    if (t < 0.12) this.poseD(P.idle);
    else if (t < 0.38) this.poseD(P.hold, P.raise, (t - 0.12) / 0.26);
    else if (t < 0.46) this.poseD(P.raise, P.flick, (t - 0.38) / 0.08);
    else if (t < 0.72) this.poseD(P.flick, P.raise, (t - 0.46) / 0.26);
    else if (t < 1.12) this.poseD(P.raise);
    else if (t < 1.22) this.poseD(P.low);
    else if (t < 1.32) this.poseD(P.low, P.toss, (t - 1.22) / 0.1);
    else if (t < 1.5) this.poseD(P.toss);
    else if (t < 2.1) this.poseD(P.toss, P.idle, (t - 1.5) / 0.6);
    else this.poseD(P.idle);
    if (t >= 0.4 && t < 1.05) { D.j.head.rotation.x -= 0.25; }
    D.root.updateMatrixWorld(true);
    // tokens
    const up = V3(0, 1, 0), hand = this.handPalm('L', V3()), low = this.handPalm('L', V3()).add(this.handPalm('R', V3())).multiplyScalar(0.5);
    for (const T of W.tokens) {
      const i = T.i, g = T.g; g.visible = true;
      const stackAt = (base) => base.clone().addScaledVector(up, 0.025 + i * (VT_H + 0.0015));
      const tl = 0.4 + i * 0.03, te = 0.93 + i * 0.035;
      if (t < 0.12) { g.position.set((i - 1.5) * VT_STEP, VT_FELT + VT_H / 2, 0.02); g.quaternion.copy(VQ_FLIP); }
      else if (t < tl) { g.position.copy(stackAt(hand)); g.quaternion.identity(); T.fl = null; }
      else if (t < te) {
        if (!T.fl) T.fl = g.position.clone();
        const u = (t - tl) / (te - tl), end = stackAt(hand), H = 0.3 + 0.04 * i;
        g.position.lerpVectors(T.fl, end, u).addScaledVector(up, H * 4 * u * (1 - u)); g.position.x += Math.sin(Math.PI * u) * (0.06 + 0.07 * (i - 1.5)); g.position.z += Math.sin(Math.PI * u) * 0.05 * ((i % 2) - 0.5);
        g.quaternion.setFromAxisAngle(T.ax, u * TAU * T.spin);
      } else if (t < 1.12) { g.position.copy(stackAt(hand)); g.quaternion.identity(); }
      else if (t < 1.22) { g.position.copy(stackAt(low)); g.quaternion.identity(); T.tp = null; }
      else {
        const ts = 1.22 + i * 0.02, tz = 1.32 + i * 0.025, s0 = 1.37 + i * 0.01;
        if (t < ts) { g.position.copy(stackAt(low)); g.quaternion.identity(); }
        else if (t < tz) {
          if (!T.tp) T.tp = stackAt(low);
          const u = (t - ts) / (tz - ts), e = smooth(u);
          g.position.lerpVectors(T.tp, T.sp, e).addScaledVector(up, 0.08 * Math.sin(Math.PI * u));
          g.quaternion.setFromAxisAngle(up, (T.sy + (i % 2 ? TAU : -TAU)) * e);
        } else if (t < s0) { g.position.copy(T.sp); g.quaternion.setFromAxisAngle(up, T.sy); }
        else {
          const u = clamp((t - s0) / (1.5 - s0), 0, 1), e = 1 - Math.pow(1 - u, 3);
          const row = V3((i - 1.5) * VT_STEP, VT_FELT + VT_H / 2, VT_ROWZ);
          g.position.lerpVectors(T.sp, row, e); g.quaternion.setFromAxisAngle(up, T.sy * (1 - e));
          if (u >= 1) this.tokenIdle(T, dt);
        }
      }
      if (t > te && t < 1.12 && this.cue('land' + i, te)) Sfx.blip(820 + i * 60);
      // the locked ones dim after the banner shows
      const want = vaultOpen(i) ? 0 : clamp((t - 2.23) / 0.14, 0, 1);
      if (want !== T.dim) { T.dim = want; vaultTokenTint(T); }
    }
    // camera
    const cam = (p, l) => { R.camera.position.copy(p); R.camera.lookAt(l); };
    if (t < 0.12) { /* keep the room view for the pop */ }
    else if (t < 1.07) { const k = (t - 0.12) / 0.95; cam(V3(0.16 + k * 0.04, 1.04 + k * 0.03, 0.34), V3(0.3, 1.46, -0.55)); }
    else if (t < 1.12) cam(V3(0.5, 1.3, 0.78), V3(0.18, 1.3, -0.6));
    else if (t < 1.22) cam(V3(0.08, 1.04, 0.36), V3(0, 0.86, -0.08));
    else if (t < 2.4) cam(V3(0, 1.5, 0.62), V3(0, 0.79, -0.1));
    else {
      const k = smooth(clamp((t - 2.4) / 1.0, 0, 1));
      cam(this._p.lerpVectors(V3(0, 1.5, 0.62), V3(0, 1.25, 0.4), k).clone(), V3().lerpVectors(V3(0, 0.79, -0.1), V3(0, 0.795, 0.225), k));
    }
    // sounds + effects on cue
    if (this.cue('lift', 0.13)) Sfx.whoosh();
    if (this.cue('flick', 0.4)) S9.swish();
    if (this.cue('toss', 1.24)) Sfx.whoosh();
    if (this.cue('slide', 1.38)) Sfx.noise({ type: 'bandpass', freq: 1800, q: 0.8, gain: 0.14, dur: 0.16 });
    if (this.cue('smoke', 1.57)) this.smoke();
    if (this.cue('banner', 2.17)) { this.ui.banner.classList.add('on'); Sfx.tone({ freq: 220, to: 330, type: 'triangle', gain: 0.05, dur: 0.25 }); }
    for (let i = 0; i < VAULT_TOKENS; i++) if (this.cue('pl' + i, 2.43 + i * 0.1)) { this.ui.plaques[i].classList.add('on'); Sfx.blip(560 + i * 70); }
    if (t >= 2.5 && !skipped) this.storageInput(dt);
    if (t >= 3.4) { this.view = 'storage'; this.ui.banner.classList.add('on'); for (const p of this.ui.plaques) p.classList.add('on'); }
    this.placePlaques();
  },
  smoke() {
    const mat = () => new THREE.SpriteMaterial({ map: this.wispTex || (this.wispTex = vaultCanvasTex(vaultWispCanvas())), transparent: true, depthWrite: false, opacity: 0 });
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Sprite(mat()); s.position.set(-0.36 + i * 0.08 + rand(-0.02, 0.02), VT_FELT + 0.03 + rand(0, 0.03), VT_ROWZ + rand(-0.06, 0.05)); s.scale.set(rand(0.2, 0.3), rand(0.09, 0.13), 1);
      const sp = V3(rand(0.02, 0.06), rand(0.02, 0.05), rand(-0.03, 0.01)), life = rand(0.5, 0.62);
      FX.add(s, life, (e, dt) => { const k = e.t / e.life; e.obj.position.addScaledVector(sp, dt); e.obj.material.opacity = 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.15)); e.obj.scale.x *= 1 + dt * 0.4; });
    }
    Sfx.noise({ type: 'highpass', freq: 2500, gain: 0.08, dur: 0.5 });
  },
  tokenIdle(T, dt) {
    const row = V3((T.i - 1.5) * VT_STEP, VT_FELT + VT_H / 2, VT_ROWZ);
    T.lift = damp(T.lift, this.hoverTok === T.i ? 1 : 0, 14, dt); T.hop = Math.max(0, T.hop - dt * 3.2);
    T.g.position.copy(row); T.g.position.y += T.lift * 0.012 + Math.sin(Math.PI * T.hop) * 0.03;
    T.g.quaternion.identity();
  },
  storageUpdate(dt) {
    const W = this.W;
    this.poseD(DARBY_POSE.idle); W.darby.root.updateMatrixWorld(true);
    R.camera.position.set(0, 1.25, 0.4); R.camera.lookAt(0, 0.795, 0.225);
    for (const T of W.tokens) { T.g.visible = true; this.tokenIdle(T, dt); }
    if (Input.pressed('Escape')) { this.toRoom(); return; }
    this.storageInput(dt);
    this.placePlaques();
  },
  storageInput() {
    const W = this.W;
    const ndc = new THREE.Vector2((Input.mouse.x / innerWidth) * 2 - 1, -(Input.mouse.y / innerHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, R.camera);
    const hits = this.ray.intersectObjects(W.tokens.map(T => T.g), true);
    const i = hits.length ? hits[0].object.userData.vtok : null;
    if (i !== this.hoverTok) { this.hoverTok = i; if (i != null) Sfx.hover(); this.ui.plaques.forEach((p, k) => p.classList.toggle('hov', k === i)); }
    R.renderer.domElement.style.cursor = i != null ? 'pointer' : 'default';
    if (i != null && Input.mouse.lDown) this.tokenClick(i);
  },
  placePlaques() {
    const W = this.W;
    for (const T of W.tokens) {
      const p = this.ui.plaques[T.i], x = (T.i - 1.5) * VT_STEP, z = VT_ROWZ - VT_D / 2 - 0.012, y = VT_FELT + VT_H;
      const a = this.screen(V3(x - VT_W / 2, y, z)), b = this.screen(V3(x + VT_W / 2, y, z)), c = this.screen(V3(x, y, z));
      p.style.left = c.x + 'px'; p.style.top = (c.y - 6) + 'px'; p.style.width = Math.max(90, (b.x - a.x) * 0.98) + 'px';
    }
  },
  refreshStore() {
    const s = vaultSave(), cur = s.owned.stands[0] || null;
    this.ui.plaques.forEach((p, i) => {
      const id = s.vault[i], open = vaultOpen(i);
      p.classList.toggle('lock', !open);
      $('.t', p).textContent = open ? `TOKEN ${i + 1}` : '';
      $('.n', p).textContent = !open ? 'LOCKED' : id ? STANDS[id].name : 'EMPTY';
      $('.s', p).textContent = !open ? (i >= VAULT_MAX ? 'Not available yet' : '') : id ? 'Stored' : 'Click to store';
      $('.t', p).hidden = !open; $('.s', p).hidden = !open && i < VAULT_MAX;
    });
    const n = Math.min(VAULT_TOKENS, Math.max(s.chips || 0, s.vault.filter(Boolean).length));
    this.ui.sub.textContent = (cur ? `Equipped: 「${STANDS[cur].name}」 · click a token to store or swap it` : 'No Stand equipped · click a stored token to take it out') + ` · ${n} / ${VAULT_MAX} tokens open`;
  },
  tokenClick(i) {
    const s = vaultSave(), cur = s.owned.stands[0] || null, here = s.vault[i], T = this.W.tokens[i];
    if (!vaultOpen(i)) { Sfx.deny(); T.hop = 0.6; this.darbySay(i >= VAULT_MAX ? 'That one stays shut for now. I only deal two chips.' : 'That token is still locked. Beat me at Go Fish for a chip.', 2.6); return; }
    if (!here && !cur) { Sfx.deny(); UI.toast('You have no Stand equipped to store.'); return; }
    if (!here) { s.vault[i] = cur; s.owned.stands = []; s.eq.stand = null; UI.toast(`「${STANDS[cur].name}」 stored in token ${i + 1}.`, 'gold'); }
    else if (!cur) { s.owned.stands = [here]; s.eq.stand = here; s.vault[i] = null; UI.toast(`「${STANDS[here].name}」 is equipped again.`, 'gold'); }
    else { s.vault[i] = cur; s.owned.stands = [here]; s.eq.stand = here; UI.toast(`Swapped: 「${STANDS[here].name}」 equipped, 「${STANDS[cur].name}」 stored.`, 'gold'); }
    Save.write();
    vaultTokenPaint(T, s.vault[i] || null); T.hop = 1;
    FX.puff(V3((i - 1.5) * VT_STEP, VT_FELT + 0.04, VT_ROWZ), '#ffffff', 0.35, 0.5);
    Sfx.standSummon();
    this.refreshStore();
  },
  toRoom() {
    if (this.view !== 'storage' && this.view !== 'cut') return;
    Sfx.click();
    this.view = 'room'; this.hoverTok = null;
    this.ui.store.hidden = true; this.ui.hud.hidden = false;
    this.camRoom(); this.tokensRest();
  },

  /* =====================================================
     GO FISH against Darby
     ===================================================== */
  fishCards() {
    const W = this.W;
    if (W.fishCards) return W.fishCards;
    const geo = new THREE.BoxGeometry(FISH_CW, FISH_CH, FISH_CT), edge = MAT.std('#efe9dc', 0.7);
    const bt = vaultCanvasTex(fishBackCanvas()); bt.repeat.x = -1; bt.offset.x = 1; // read correctly from behind
    const back = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.55 });
    const cards = [];
    for (const s of FISH_SUITS) for (const r of FISH_RANKS) {
      const face = new THREE.MeshStandardMaterial({ map: vaultCanvasTex(fishFaceCanvas(r, s)), roughness: 0.5 });
      const m = new THREE.Mesh(geo, [edge, edge, edge, edge, face, back]); m.castShadow = true; m.receiveShadow = true; m.visible = false;
      W.scene.add(m);
      const c = { r, s, m, place: null, fromP: V3(), fromQ: new THREE.Quaternion(), t0: 0, dur: 0, arc: 0, hov: 0, hovT: 0 };
      m.userData.card = c; cards.push(c);
    }
    return (W.fishCards = cards);
  },
  async fishStart() {
    const W = this.W;
    this.view = 'fish'; this.setHover(null); HoldE.hide();
    const cards = this.fishCards();
    // the whole deck sits in one neat face-down pile in the middle; the top card is the last one
    const F = this.F = { cards, pile: cards.slice(), hands: { you: [], darby: [] }, books: { you: [], darby: [] }, mem: {}, turn: 'you', phase: 'deal', pick: null, pilePick: null, dealing: true };
    for (let i = F.pile.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [F.pile[i], F.pile[j]] = [F.pile[j], F.pile[i]]; }
    F.pile.forEach((c, i) => { c.place = { k: 'pile', i }; c.dur = 0; c.hov = c.hovT = 0; c.flash = false; c.m.visible = true; this.fishPlace(c, this._o); c.m.position.copy(this._o.p); c.m.quaternion.copy(this._o.q); });
    for (const T of W.tokens) T.g.visible = false;
    W.pav.root.visible = false;
    this.ui.hud.hidden = true; this.ui.fish.hidden = false;
    if (this.ui.end) { this.ui.end.remove(); this.ui.end = null; }
    this.fishScore(); this.fishStatus('Darby deals five cards each.');
    Sfx.click();
    this.darbySay(pick(DARBY_LINES.start), 2.2);
    await this.fw(F, 0.7); if (this.F !== F) return;
    for (let i = 0; i < FISH_DEAL * 2; i++) {
      const c = F.pile.pop(), who = i % 2 ? 'darby' : 'you';
      F.hands[who].push(c); this.fishLayout(who, c, 0.34, 0.06); Sfx.blip(700 + (i % 2) * 120);
      this.fishScore();
      await this.fw(F, 0.12); if (this.F !== F) return;
    }
    F.dealing = false;
    await this.fw(F, 0.4); if (this.F !== F) return;
    await this.fishBooks(F, 'you'); await this.fishBooks(F, 'darby');
    this.fishRun(F);
  },
  fw(F, sec) { const end = this.clock + sec; return Game.until(() => this.clock >= end || this.F !== F || !this.active); },
  fishStatus(t) { if (this.ui) this.ui.status.textContent = t; },
  fishScore() {
    const F = this.F; if (!F || !this.ui) return;
    this.ui.score.innerHTML = '';
    this.ui.score.append('Books · You ', h('b', {}, String(F.books.you.length)), ' · Darby ', h('b', {}, String(F.books.darby.length)), ` · Pile ${F.pile.length} · First to ${FISH_WIN} books`);
  },
  fishMove(c, place, dur = 0.38, arc = 0.06) {
    c.fromP.copy(c.m.position); c.fromQ.copy(c.m.quaternion); c.t0 = this.clock; c.dur = dur; c.arc = arc; c.place = place;
  },
  fishLayout(who, moving, dur = 0.42, arc = 0.07) {
    const H = this.F.hands[who];
    // your hand: cards of the same arcana stack into a little tower (each one a bit higher and
    // further back), one tower per arcana. Darby's hand stays a plain fan.
    const places = [];
    if (who === 'you') {
      H.sort((a, b) => FISH_RANKS.indexOf(a.r) - FISH_RANKS.indexOf(b.r) || FISH_SUITS.indexOf(a.s) - FISH_SUITS.indexOf(b.s));
      const groups = [];
      for (const c of H) { const g = groups[groups.length - 1]; if (g && g.r === c.r) g.n++; else groups.push({ r: c.r, n: 1 }); }
      let gi = 0, j = 0;
      for (let k = 0; k < H.length; k++) { if (k && H[k].r !== H[k - 1].r) { gi++; j = 0; } places.push({ k: who, i: gi, n: groups.length, j: j++ }); }
    } else H.forEach((c, i) => places.push({ k: who, i, n: H.length, j: 0 }));
    H.forEach((c, k) => {
      const pl = places[k], cur = c.place;
      if (c === moving) this.fishMove(c, pl, dur, arc);
      else if (this.clock - c.t0 < c.dur) c.place = pl; // already flying: just retarget
      else if (!cur || cur.k !== who || cur.i !== pl.i || cur.n !== pl.n || cur.j !== pl.j) this.fishMove(c, pl, 0.22, 0);
    });
  },
  fanBasis(who) {
    const O = this._fO || (this._fO = V3()), N = this._fN || (this._fN = V3()), X = this._fX || (this._fX = V3()), Y = this._fY || (this._fY = V3());
    if (who === 'you') { O.set(0, 0.985, 0.6); N.copy(FISH_CAM).sub(O).normalize(); }
    else {
      const D = this.W.darby; this.handPalm('L', O); O.add(this.handPalm('R', this._p)).multiplyScalar(0.5).add(V3(0, 0.06, 0.03));
      N.copy(D.j.head.getWorldPosition(this._p)).sub(O).normalize();
    }
    Y.set(0, 1, 0).addScaledVector(N, -N.y).normalize(); X.crossVectors(Y, N);
    return { O, N, X, Y };
  },
  fishPlace(c, out) {
    const pl = c.place;
    if (pl.k === 'pile') {
      // a neat stack: each card only a hair off square (fixed per height, so it never jitters)
      const i = pl.i, jx = Math.sin(i * 12.99) * 0.0011, jz = Math.sin(i * 7.31 + 1) * 0.0011, ja = Math.sin(i * 3.7) * 0.025;
      out.p.set(jx, VT_FELT + FISH_CT * (i + 0.5) + c.hov * 0.012, -0.05 + jz);
      out.q.setFromAxisAngle(V3(0, 1, 0), ja).multiply(VQ_DOWN);
    } else if (pl.k === 'book') {
      const col = pl.b % 4, row = Math.floor(pl.b / 4), you = pl.who === 'you';
      out.p.set((you ? 1 : -1) * (0.33 + col * 0.082) + pl.j * 0.007, VT_FELT + 0.0008 + pl.j * FISH_CT, (you ? 1 : -1) * (0.15 - row * 0.112));
      out.q.copy(VQ_UP); if (!you) out.q.premultiply(this._q.setFromAxisAngle(V3(0, 1, 0), Math.PI));
    } else {
      const { O, N, X, Y } = this.fanBasis(pl.k), you = pl.k === 'you', n = pl.n, i = pl.i;
      const step = you ? Math.min(0.2, 0.9 / Math.max(1, n - 1)) : Math.min(0.09, 0.8 / Math.max(1, n - 1)), Rr = you ? 0.3 : 0.22, a = (i - (n - 1) / 2) * step;
      const up = V3().addScaledVector(Y, Math.cos(a)).addScaledVector(X, Math.sin(a)), right = V3().addScaledVector(X, Math.cos(a)).addScaledVector(Y, -Math.sin(a));
      // towers (your hand only): card j of a stack sits higher and a little behind card j-1
      const j = pl.j || 0, depth = you ? i * 0.005 - j * 0.0016 : i * 0.0009;
      out.p.copy(O).addScaledVector(X, Rr * Math.sin(a)).addScaledVector(Y, Rr * (Math.cos(a) - 1)).addScaledVector(N, depth + c.hov * 0.004).addScaledVector(up, c.hov * 0.024 + j * 0.023);
      out.q.setFromRotationMatrix(this._m4.makeBasis(right, up, N));
    }
  },
  fishTick(dt) {
    const F = this.F; if (!F) return;
    const o = this._o;
    for (const c of F.cards) {
      if (!c.place || !c.m.visible) continue;
      c.hov = damp(c.hov, c.hovT, 14, dt);
      this.fishPlace(c, o);
      const k = c.dur > 0 ? clamp((this.clock - c.t0) / c.dur, 0, 1) : 1, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      c.m.position.lerpVectors(c.fromP, o.p, e); c.m.position.y += c.arc * Math.sin(Math.PI * k);
      c.m.quaternion.slerpQuaternions(c.fromQ, o.q, e);
    }
  },
  fishUpdate(dt) {
    const W = this.W, F = this.F;
    this.poseD(F && F.dealing ? DARBY_POSE.deal : DARBY_POSE.fish);
    W.darby.j.head.rotation.x += 0.08; W.darby.root.updateMatrixWorld(true);
    R.camera.position.copy(FISH_CAM); R.camera.lookAt(FISH_LOOK);
    if (!F) return;
    this.fishTick(dt);
    if (Input.pressed('Escape')) { this.fishQuit(true); return; }
    // hover + click: your cards when asking, the pile when fishing (any card of it gives the top one)
    for (const c of F.cards) c.hovT = c.flash ? 1 : 0;
    let hit = null;
    if (F.phase === 'ask' || F.phase === 'fish') {
      const list = F.phase === 'ask' ? F.hands.you : F.pile;
      const ndc = new THREE.Vector2((Input.mouse.x / innerWidth) * 2 - 1, -(Input.mouse.y / innerHeight) * 2 + 1);
      this.ray.setFromCamera(ndc, R.camera);
      const hits = this.ray.intersectObjects(list.map(c => c.m), false);
      hit = hits.length ? hits[0].object.userData.card : null;
      if (hit && F.phase === 'fish') hit = F.pile[F.pile.length - 1] || null;
      if (hit) { if (F.phase === 'ask') { for (const c of F.hands.you) if (c.r === hit.r) c.hovT = 1; } else hit.hovT = 1; }
      if (hit !== this.fishHov) { this.fishHov = hit; if (hit) Sfx.hover(); }
      if (hit && Input.mouse.lDown) {
        if (F.phase === 'ask') { F.pick = hit.r; F.phase = 'busy'; }
        else { F.pilePick = hit; F.phase = 'busy'; }
        Sfx.click();
      }
    }
    R.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
  },
  fishWaitAsk(F) { F.pick = null; F.phase = 'ask'; return Game.until(() => F.pick != null || this.F !== F || !this.active).then(() => F.pick); },
  fishWaitPile(F) { F.pilePick = null; F.phase = 'fish'; return Game.until(() => F.pilePick != null || this.F !== F || !this.active).then(() => F.pilePick); },
  /* take the top card of the pile; resolves to that card */
  async fishDraw(F, who) {
    const c = F.pile.pop(); if (!c) return null;
    c.hovT = 0;
    F.hands[who].push(c); this.fishLayout(who, c, 0.45, 0.08);
    Sfx.noise({ type: 'bandpass', freq: 2600, q: 1.5, gain: 0.12, dur: 0.08 });
    this.fishScore();
    await this.fw(F, 0.48);
    return c;
  },
  fishTake(F, from, to, c) {
    F.hands[from].splice(F.hands[from].indexOf(c), 1); c.flash = false;
    F.hands[to].push(c); this.fishLayout(from); this.fishLayout(to, c, 0.42, 0.09);
    Sfx.noise({ type: 'bandpass', freq: 2200, q: 1.5, gain: 0.12, dur: 0.07 });
  },
  async fishBooks(F, who) {
    const H = F.hands[who], cnt = {};
    for (const c of H) cnt[c.r] = (cnt[c.r] || 0) + 1;
    for (const r in cnt) {
      if (cnt[r] < 4) continue;
      const set = H.filter(c => c.r === r), b = F.books[who].length;
      F.books[who].push(r);
      set.forEach((c, j) => { H.splice(H.indexOf(c), 1); this.fishMove(c, { k: 'book', who, b, j }, 0.5, 0.08); });
      this.fishLayout(who);
      Sfx.cash();
      if (who === 'you') this.fishStatus(`Book of ${FISH_WORD[r]}!`); else this.darbySay(pick(DARBY_LINES.book), 1.6);
      this.fishScore();
      await this.fw(F, 0.6); if (this.F !== F) return;
      const bp = V3((who === 'you' ? 1 : -1) * (0.36 + (b % 4) * 0.082), VT_FELT + 0.03, (who === 'you' ? 1 : -1) * (0.15 - Math.floor(b / 4) * 0.112));
      FX.puff(bp, '#fff3d0', 0.25, 0.45);
    }
  },
  /* the short game: over as soon as someone has FISH_WIN books (or nothing is left to play) */
  fishDone(F) {
    const y = F.books.you.length, d = F.books.darby.length;
    return y >= FISH_WIN || d >= FISH_WIN || y + d >= FISH_RANKS.length || (!F.pile.length && !F.hands.you.length && !F.hands.darby.length);
  },
  darbyChoose(F) {
    const cnt = {};
    for (const c of F.hands.darby) cnt[c.r] = (cnt[c.r] || 0) + 1;
    const ranks = Object.keys(cnt), mem = ranks.filter(r => F.mem[r]);
    if (mem.length && Math.random() < 0.85) return pick(mem);
    if (Math.random() < 0.2) return pick(ranks);
    const max = Math.max(...ranks.map(r => cnt[r]));
    return pick(ranks.filter(r => cnt[r] === max));
  },
  async fishRun(F) {
    while (this.F === F && !this.fishDone(F)) {
      const again = F.turn === 'you' ? await this.fishYouTurn(F) : await this.fishDarbyTurn(F);
      if (this.F !== F) return;
      if (!again) F.turn = F.turn === 'you' ? 'darby' : 'you';
      this.fishScore();
    }
    if (this.F === F) this.fishEnd(F);
  },
  async fishYouTurn(F) {
    if (!F.hands.you.length) {
      if (!F.pile.length) { this.fishStatus('No cards and the pile is empty. Darby plays.'); await this.fw(F, 1.1); return false; }
      this.fishStatus('Your hand is empty. Click the pile to draw.');
      const c = await this.fishWaitPile(F); if (!c || this.F !== F) return false;
      await this.fishDraw(F, 'you'); if (this.F !== F) return false;
      await this.fishBooks(F, 'you');
      return !this.fishDone(F);
    }
    this.fishStatus('Your turn. Click a card to ask Darby for that arcana.');
    const r = await this.fishWaitAsk(F); if (r == null || this.F !== F) return false;
    F.mem[r] = true;
    this.youSay(`Got any ${FISH_WORD[r]}?`);
    this.fishStatus(`You ask Darby for ${FISH_WORD[r]}.`);
    await this.fw(F, 0.8); if (this.F !== F) return false;
    const got = F.hands.darby.filter(c => c.r === r);
    if (got.length) {
      this.darbySay(pick(DARBY_LINES.give), 1.8);
      await this.fw(F, 0.35);
      for (const c of got) { this.fishTake(F, 'darby', 'you', c); await this.fw(F, 0.1); if (this.F !== F) return false; }
      delete F.mem[r];
      this.fishStatus(`Darby hands over ${got.length === 1 ? fishA(r) : got.length + ' ' + FISH_WORD[r]}. Go again.`);
      await this.fw(F, 0.5); if (this.F !== F) return false;
      await this.fishBooks(F, 'you');
      return !this.fishDone(F);
    }
    this.darbySay(pick(DARBY_LINES.fish), 1.8);
    if (!F.pile.length) { this.fishStatus('The pile is empty. Darby plays.'); await this.fw(F, 1.0); return false; }
    this.fishStatus('Go fish! Click the pile to draw.');
    const top = await this.fishWaitPile(F); if (!top || this.F !== F) return false;
    const c = await this.fishDraw(F, 'you'); if (!c || this.F !== F) return false;
    const lucky = c.r === r;
    this.fishStatus(lucky ? `You fished up ${fishA(r)}! Go again.` : `You drew ${fishA(c.r)}. Darby's turn.`);
    if (lucky) this.darbySay(pick(DARBY_LINES.lucky), 1.6);
    await this.fishBooks(F, 'you');
    await this.fw(F, 0.6);
    return lucky && !this.fishDone(F);
  },
  async fishDarbyTurn(F) {
    F.phase = 'wait';
    await this.fw(F, 0.6); if (this.F !== F) return false;
    if (!F.hands.darby.length) {
      if (!F.pile.length) { this.fishStatus('Darby is out of cards and the pile is empty.'); await this.fw(F, 1); return false; }
      this.darbySay('Out of cards. I will draw.', 1.6);
      await this.fishDraw(F, 'darby'); if (this.F !== F) return false;
      await this.fishBooks(F, 'darby');
      if (this.fishDone(F) || !F.hands.darby.length) return false;
    }
    for (const k in F.mem) if (Math.random() < 0.15) delete F.mem[k];
    const r = this.darbyChoose(F);
    this.darbySay(pick(DARBY_LINES.ask)(FISH_WORD[r]), 1.9);
    this.fishStatus(`Darby asks for ${FISH_WORD[r]}.`);
    await this.fw(F, 0.95); if (this.F !== F) return false;
    const mine = F.hands.you.filter(c => c.r === r);
    if (mine.length) {
      for (const c of mine) c.flash = true;
      this.fishStatus(`You hand over ${mine.length === 1 ? fishA(r) : mine.length + ' ' + FISH_WORD[r]}.`);
      await this.fw(F, 0.6); if (this.F !== F) return false;
      for (const c of mine) { this.fishTake(F, 'you', 'darby', c); await this.fw(F, 0.1); if (this.F !== F) return false; }
      delete F.mem[r];
      this.darbySay(pick(DARBY_LINES.took), 1.5);
      await this.fw(F, 0.6); if (this.F !== F) return false;
      await this.fishBooks(F, 'darby');
      return !this.fishDone(F);
    }
    delete F.mem[r];
    this.youSay('Go fish.');
    this.fishStatus(`You have no ${FISH_WORD[r]}. Darby fishes.`);
    await this.fw(F, 0.7); if (this.F !== F) return false;
    if (!F.pile.length) { await this.fw(F, 0.4); return false; }
    const c = await this.fishDraw(F, 'darby'); if (!c || this.F !== F) return false;
    const lucky = c.r === r;
    if (lucky) { this.darbySay(pick(DARBY_LINES.lucky2), 1.6); this.fishStatus(`Darby fished up ${fishA(r)} and goes again.`); }
    await this.fishBooks(F, 'darby');
    await this.fw(F, 0.5);
    return lucky && !this.fishDone(F);
  },
  async fishEnd(F) {
    F.phase = 'over';
    const y = F.books.you.length, d = F.books.darby.length, win = y > d, s = vaultSave();
    s.fish = s.fish || { wins: 0, losses: 0 };
    if (win) s.fish.wins++; else s.fish.losses++;
    let chip = false;
    if (win && (s.chips || 0) < VAULT_MAX) { s.chips = (s.chips || 0) + 1; chip = true; }
    Save.write();
    this.fishStatus(win ? `You win, ${y} books to ${d}!` : `Darby wins, ${d} books to ${y}.`);
    this.darbySay(win ? (chip ? DARBY_LINES.win : DARBY_LINES.winMax) : pick(DARBY_LINES.lose), 3.2);
    if (chip) { await this.fw(F, 0.5); if (this.F !== F) return; this.chipSlide(); }
    await this.fw(F, chip ? 1.7 : 0.9); if (this.F !== F) return;
    const again = h('button', { class: 'btn gold', onclick: () => this.fishStart() }, 'Play again');
    const back = h('button', { class: 'btn', onclick: () => this.fishQuit(false) }, 'Leave the table');
    const lines = [h('div', { class: 'hd' }, win ? 'You win!' : 'Darby wins'), h('div', {}, `Books: you ${y} · Darby ${d}`)];
    if (chip) lines.push(h('div', { style: 'color:var(--gold);margin-top:6px' }, `+1 chip. Token ${s.chips} is open: hold E on Darby to store your Stand.`));
    else if (win) lines.push(h('div', { class: 'muted', style: 'margin-top:6px' }, 'You already hold both of his chips.'));
    this.ui.end = h('div', { id: 'vEnd', class: 'box' }, ...lines, h('div', { class: 'row' }, again, back));
    document.body.append(this.ui.end);
    Sfx[win ? 'cash' : 'deny']();
  },
  chipSlide() {
    const W = this.W, c = W.chips.pop(); if (!c) { this.hudChips(true); return; }
    const p0 = c.position.clone(), p1 = V3(0.26, VT_FELT + 0.004, 0.22), r0 = c.rotation.y;
    Sfx.noise({ type: 'bandpass', freq: 1200, q: 1, gain: 0.15, dur: 0.6 });
    this.anim(0.7, k => { const e = 1 - Math.pow(1 - k, 3); c.position.lerpVectors(p0, p1, e); c.rotation.y = r0 + e * 7; });
    this.anim(0.45, k => {
      const e = smooth(k); c.position.lerpVectors(p1, V3(0.2, 1.06, 0.66), e); c.rotation.x = e * 1.2; c.scale.setScalar(1 - e * 0.7);
      if (k >= 1) { c.visible = false; this.hudChips(true); Sfx.cash(); }
    }, 0.85);
  },
  fishQuit(forfeit) {
    const F = this.F;
    if (forfeit && F && F.phase !== 'over') UI.toast('You left the table. No chips change hands.');
    this.F = null;
    if (this.ui.end) { this.ui.end.remove(); this.ui.end = null; }
    if (F) for (const c of F.cards) { c.m.visible = false; c.place = null; c.flash = false; }
    this.ui.fish.hidden = true; this.ui.you.hidden = true; this.ui.hud.hidden = false;
    this.W.pav.root.visible = true;
    this.view = 'room'; this.camRoom(); this.tokensRest();
    R.renderer.domElement.style.cursor = 'default';
    Sfx.click();
  }
};

/* ---------------- hooks into the rest of the game ---------------- */
{
  // click the vault door in the garage
  const _open = Hub.open;
  Hub.open = function (id) {
    if (id === 'vault') { Sfx.click(); this.setHover(null); Vault.fromHub(); return; }
    return _open.call(this, id);
  };
  const _upd = Hub.update;
  Hub.update = function (dt) { if (Vault.opening) { Vault.doorTick(dt); return; } return _upd.call(this, dt); };
  // a party heist can start while you're in the vault
  const _hs = Game.onHeistStart;
  Game.onHeistStart = function (m) {
    if (this.state === 'vault') {
      const d = m.data || {};
      const ok = !m.sameTab && Net.party && m.peer === Net.party.leader && HEIST_BY_ID[d.h] && DIFFS[d.d] && Array.isArray(d.members) && d.members.includes(Net.myPeer);
      if (!ok) return;
      Vault.exit(); this.state = 'hub';
    }
    return _hs.call(this, m);
  };
  // admin: chips
  const _ga = Admin.grantAll;
  Admin.grantAll = function () { _ga.call(this); vaultSave().chips = VAULT_MAX; Vault.hudChips(true); };
  const _gt = Admin.grantTab;
  Admin.grantTab = function (b, redraw) {
    _gt.call(this, b, redraw);
    const s = vaultSave(), set = n => { s.chips = clamp(n, 0, VAULT_MAX); Sfx.click(); Vault.hudChips(true); redraw(); };
    b.append(h('div', { class: 'cap', style: 'margin:14px 0 8px' }, "Darby's chips (Stand storage tokens)"),
      h('div', { class: 'adminRow' }, h('span', { style: 'margin-right:10px' }, `Chips: ${s.chips || 0} / ${VAULT_MAX}`),
        h('button', { class: 'btn', onclick: () => set((s.chips || 0) + 1) }, '+1'), h('button', { class: 'btn gold', onclick: () => set(VAULT_MAX) }, 'Max'), h('button', { class: 'btn', onclick: () => set(0) }, 'Reset')));
  };
}
