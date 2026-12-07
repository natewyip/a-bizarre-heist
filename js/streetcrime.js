/* =========================================================
   Streets, part two
   - Fences: sprint into one and you vault it.
   - Windows break: drive through one, shoot it, or punch it enough.
     A clerk who sees it yells, calls 911 and runs.
   - Conversations are scripted exchanges with an ending that follows from
     what was said: they part ways, walk off together, or start arguing.
   - Street criminals: muggers, armed robbers, murderers. Below two stars,
     walk up to a cop, point the criminal out and get a tip. The criminal
     obeys, runs or fights. Talk to one first and then snitch, and he comes
     for you: killing him is self-defence.
   ========================================================= */

/* ---------------- what people say ---------------- */
const SC_TALK = [
  // walk off together
  { w: 1.2, end: 'together', lines: [[0, 'Garlic shrimp or chicken katsu?'], [1, 'Chicken katsu, no question.'], [0, 'Shoots, I know one spot on King Street.'], [1, 'Ho, I stay looking forward already!'], [0, 'Come, we go now.']],
    walk: ['Ho, I stay starving.', 'They give you extra mac salad there.', 'Almost there, brah.', 'Smell that? Katsu.'] },
  { w: 1, end: 'together', lines: [[0, 'Like go get plate lunch?'], [1, 'Rainbow Drive-In?'], [0, 'Ho, yes. Loco moco time.'], [1, 'Den we go!']],
    walk: ['Two scoop rice for me.', 'You driving back after?', 'Last time the line was crazy.', 'I stay so hungry, brah.'] },
  { w: 1, end: 'together', lines: [[0, 'Aunty made malasadas, come over.'], [1, 'Right now? You serious?'], [0, 'Still warm, brah.'], [1, 'Say no more. Let\'s go.']],
    walk: ['She made the custard ones?', 'Save me one with li hing.', 'Your aunty the best.'] },
  { w: 1, end: 'together', lines: [[0, 'Ho, hot today, ah?'], [1, 'Shave ice kind weather.'], [0, 'The truck by the park still open?'], [1, 'Should be. Come, we go check.']],
    walk: ['I getting rainbow.', 'Ice cream on the bottom, ah?', 'Azuki beans or nothing.'] },
  { w: 0.9, end: 'together', lines: [[0, 'You late again.'], [1, 'Traffic on the H-1 was junk.'], [0, 'Every time with you, brah.'], [1, 'Okay, okay. I buy lunch.'], [0, 'Deal. Let\'s go.']],
    walk: ['You said you buying, remember.', 'Okay, okay, I heard you.', 'Next time leave earlier.'] },
  // say goodbye and go their own ways
  { w: 1, end: 'part', lines: [[0, 'You went beach today?'], [1, 'Nah, I was working all day.'], [0, 'Waves was pumping at Sandy\'s.'], [1, 'Next time call me, brah!']] },
  { w: 1, end: 'part', lines: [[0, 'Need one ride later?'], [1, 'Yeah, my car stay in the shop.'], [0, 'I pick you up at six, then.'], [1, 'Mahalo, you the best.']] },
  { w: 1, end: 'part', lines: [[0, 'You watched the game last night?'], [1, 'Ho, that last play was nuts!'], [0, 'Ref was blind, though.'], [1, 'For real. We got robbed.']] },
  { w: 1, end: 'part', lines: [[0, 'Long time no see!'], [1, 'Ho, how you been?'], [0, 'Busy. New job down at the harbor.'], [1, 'Congrats! We gotta celebrate.'], [0, 'Saturday, my place.'], [1, 'I bring poke.']] },
  { w: 1, end: 'part', lines: [[0, 'Gas went up again, brah.'], [1, 'Five bucks a gallon. Crazy.'], [0, 'I taking TheBus from now on.'], [1, 'TheBus always late, though.'], [0, 'Still cheaper!']] },
  { w: 0.8, end: 'part', bye: false, lines: [[0, 'Excuse me, where\'s the bus stop?'], [1, 'Down King Street, by the bakery.'], [0, 'Mahalo!'], [1, 'No worries.']] },
  { w: 1, end: 'part', lines: [[0, 'You saw my text?'], [1, 'Sorry, my phone died.'], [0, 'Was about the party tonight.'], [1, 'Oh! I\'m in. What time?'], [0, 'Eight. Bring ice.'], [1, 'Got it.']] },
  { w: 1, end: 'part', lines: [[0, 'You heard about the shop on Dillingham?'], [1, 'The one that got robbed?'], [0, 'Yeah. Cops all over last night.'], [1, 'Ho, scary. Gotta be careful.']] },
  { w: 0.8, end: 'part', lines: [[0, 'Swear, I saw one window break by itself.'], [1, 'You need sleep, brah.'], [0, 'For real! Nobody touched it!'], [1, 'Uh-huh. Sure.']] },
  { w: 1, end: 'part', lines: [[0, 'Da surf was firing this morning.'], [1, 'How big?'], [0, 'Head high and glassy.'], [1, 'Ho, I missed it again!']] },
  { w: 1, end: 'part', lines: [[0, 'Raining again up Kalihi Valley.'], [1, 'Good for the plants, ah?'], [0, 'Not good for my laundry.'], [1, 'Hah! True, true.']] },
  { w: 1, end: 'part', lines: [[0, 'My cousin stay working Ala Moana.'], [1, 'He can hook us up one discount?'], [0, 'Maybe, if you ask nice.'], [1, 'I always ask nice!']] },
  { w: 1, end: 'part', lines: [[0, 'How\'s work?'], [1, 'Boss made me work double again.'], [0, 'Ho, rough.'], [1, 'At least get overtime.']] },
  { w: 1, end: 'part', lines: [[0, 'Your boy made varsity?'], [1, 'Starting quarterback!'], [0, 'Ho, proud papa!'], [1, 'Come watch Friday night.'], [0, 'For sure!']] },
  { w: 0.7, end: 'part', lines: [[0, 'You heard about the guy selling arrows?'], [1, 'Arrows? Like for hunting?'], [0, 'Nah, some vault downtown.'], [1, 'Sounds like one scam to me.']] },
  // it turns into an argument
  { w: 0.8, end: 'argue', lines: [[0, 'Eh, you still owe me twenty bucks.'], [1, 'I told you, payday is Friday!'], [0, 'You said that LAST Friday!']],
    argue: ['Pay me back, brah!', 'I said Friday!', 'Everybody knows you never pay back!', 'Who you calling cheap?', 'Twenty bucks. Right now.', 'Back off!'] },
  { w: 0.8, end: 'argue', lines: [[0, 'Eh, you wen bang my car!'], [1, 'Was one small scratch!'], [0, 'Small?! The whole door stay dented!']],
    argue: ['You paying for that!', 'Prove it was me!', 'I get one witness!', 'Your witness is your grandma!', 'Leave my grandma out of this!', 'Make me!'] },
  { w: 0.7, end: 'argue', lines: [[0, 'You talking stink about me?'], [1, 'What? Nah, never.'], [0, 'My sister heard you, brah.'], [1, 'Your sister lies!']],
    argue: ['Say that again!', 'Your sister LIES!', 'Oh, you like beef?', 'Bring it then!', 'Get outta my face!', 'You first!'] },
  { w: 0.7, end: 'argue', lines: [[0, 'Das my parking spot!'], [1, 'Get your name on it?'], [0, 'I been parking there ten years!']],
    argue: ['Move your car!', 'Make me!', 'I calling the tow truck!', 'Go ahead, brah!', 'You no respect nothing!', 'Whatevers!'] }
];
const SC_BYE = { a: ['Laters!', 'Shoots, see you!', 'Take care, ah!', 'Catch you bumbye.'], b: ['Bye!', 'See you!', 'Laters, brah!', 'Shoots!'] };
const SC_DUO_END = { a: ['Okay, this is my stop.', 'Ho, good times.', 'Next time my treat.'], b: ['Shoots, laters!', 'See you tomorrow!', 'Mahalo, brah!'] };
const SC_PHONE = ['Yeah, Mom, I stay on the way.', 'No, I said the blue one.', 'Uh-huh... uh-huh... no way!', 'Can you hear me now?', 'I\'ll be there in ten.', 'Tell him I said shoots.', 'Bring the cooler, ah?', 'Ho, for real? She said that?'];
const SC_LINES = {
  clerk: ['HEY, NOT COOL DUDE!', 'HEY, NOT COOL DUDE!', 'HEY! NOT COOL, DUDE! I\'m calling the cops!', 'Are you kidding me?! That\'s my window!'],
  clerkCall: ['Yeah, HPD? Some guy just smashed my window!', 'Hello, 911? Someone broke my shop window!'],
  mugDemand: ['Wallet. Now.', 'Empty your pockets, brah.', 'Don\'t scream. Just hand it over.'],
  mugVictim: ['Okay, okay! Take it!', 'Please, I get kids!', 'Here, just take it!'],
  mugTake: ['Pleasure doing business.', 'Smart choice.', 'Now walk away.'],
  mugAfter: ['Somebody stop him! He took my wallet!', 'Help! I just got mugged!'],
  robDemand: ['Open the register! NOW!', 'Nobody move! Empty the till!'],
  robVictim: ['Okay! Okay! Don\'t shoot!', 'Please, take it, take everything!'],
  robHurry: ['Faster!', 'All of it! The big bills too!'],
  robAfter: ['I just got robbed! Somebody call HPD!', 'He took everything!'],
  killPre: ['You shouldn\'t have talked.', 'You owe the wrong people, brah.', 'This is for my brother.'],
  killVictim: ['Wait, wait! I can explain!', 'Please, no!', 'Put it down, man!'],
  copSee: ['Hey! Drop it!', 'HPD! Stop right there!'],
  copFreeze: ['HPD! Freeze!', 'Police! Hands where I can see them!'],
  obey: ['Okay, okay! Don\'t shoot!', 'Alright, I give up!', 'I no like trouble, officer.'],
  run: ['Not today!', 'Catch me first!', 'No way!'],
  fight: ['You like some?!', 'Back off, cop!', 'Come then!'],
  rat: ['YOU RAT!', 'YOU SNITCHED ON ME?! YOU\'RE DEAD!', 'YOU RAT! I\'M GONNA GET YOU!'],
  arrest: ['You\'re under arrest.', 'Hands behind your back.', 'You have the right to remain silent.'],
  cuffed: ['This is a mistake, officer...', 'Aw, come on...', 'I want my lawyer.'],
  down: ['Suspect down.', 'Shots fired, suspect down.'],
  lost: ['Lost him.', 'He got away...'],
  hush1: ['You didn\'t see nothing, brah.', 'Mind your business.', 'Walk away, friend.'],
  hush2: ['Here. Keep your mouth shut.', 'Take this and forget my face.'],
  copAsk: ['What did you see?', 'Something going on? Show me.'],
  copThanks: ['Alright, thanks.', 'Alright, thanks. I got it from here.'],
  copNo: ['Him? He\'s just walking, brah.', 'That guy? Nah, he\'s clean.'],
  copNever: ['Alright, never mind then.', 'Okay. Stay safe.']
};
// states this file owns
const SC_STATES = { scDuoL: 1, scDuoF: 1, scClerk: 1, scGo: 1, scAct: 1, scVic: 1, scLeave: 1, scTalk: 1, scObey: 1, scCuff: 1, scEscort: 1, scRun: 1, scFight: 1, scRat: 1 };
if (typeof CRIMES !== 'undefined') CRIMES.vandal = { heat: 10, name: 'Smashed a shop window', minor: true, cool: 3 };

const _scV = V3(), _scV2 = V3(), _scBox = new THREE.Box3();

const SC = {
  W: null, panes: [], fences: [], perps: [], pt: null, nextT: 18, dirT: 0, repT: 0, tips: 0, _mats: null,

  reset() {
    if (this.pt) this.pointEnd(true);
    this.perps = []; this.nextT = 18; this.W = null; this.panes = []; this.fences = [];
    if (this._hint) this._hint.hidden = true;
  },
  initWorld(W) {
    this.W = W; this.panes = W.panes || []; this.fences = W.fences || [];
    // windows built outside a shop's own builder (Owson, the bank) still belong to the shop they front
    for (const p of this.panes) {
      if (!p.save) p.save = [p.box.min.clone(), p.box.max.clone()];
      if (p.shop || !W.shops) continue;
      for (const S of W.shops) {
        const x0 = Math.min(S.x0, S.x1) - 0.6, x1 = Math.max(S.x0, S.x1) + 0.6, z0 = Math.min(S.z0, S.z1) - 0.6, z1 = Math.max(S.z0, S.z1) + 0.6;
        if (p.c.x > x0 && p.c.x < x1 && p.c.z > z0 && p.c.z < z1) { p.shop = S; break; }
      }
    }
  },
  mats() {
    if (this._mats) return this._mats;
    const crack = rlCanvasTexSC(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineCap = 'round';
      const cx = w / 2, cy = h / 2, rays = 11, ends = [];
      for (let i = 0; i < rays; i++) {
        const a = i / rays * TAU + rand(-0.2, 0.2); let x = cx, y = cy, L = rand(60, 120); const pts = [[x, y]];
        g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 4; s++) { x += Math.cos(a + rand(-0.25, 0.25)) * L / 4; y += Math.sin(a + rand(-0.25, 0.25)) * L / 4; g.lineTo(x, y); pts.push([x, y]); g.lineWidth = Math.max(0.8, g.lineWidth - 0.4); }
        g.stroke(); ends.push(pts);
      }
      // the rings that join the rays
      for (const r of [1, 2]) {
        g.lineWidth = 1.1; g.beginPath();
        for (let i = 0; i <= rays; i++) { const p = ends[i % rays][r]; i ? g.lineTo(p[0] + rand(-4, 4), p[1] + rand(-4, 4)) : g.moveTo(p[0], p[1]); }
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(cx, cy, 5, 0, TAU); g.fill();
    });
    const mark = rlCanvasTexSC(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      g.beginPath(); g.moveTo(24, 30); g.lineTo(104, 30); g.lineTo(64, 96); g.closePath();
      g.fillStyle = '#ffd23a'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#2a1d05'; g.lineJoin = 'round'; g.stroke();
    });
    this._mats = {
      crack: new THREE.MeshBasicMaterial({ map: crack, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 }),
      mark: new THREE.SpriteMaterial({ map: mark, transparent: true, depthTest: false, depthWrite: false }),
      steel: MAT.std('#c9ccd1', 0.25, 0.9), dark: MAT.std('#1d1e22', 0.5, 0.4), grip: MAT.std('#3a2a1e', 0.8),
      jag: null
    };
    return this._mats;
  },

  /* ================= windows ================= */
  paneAt(p) {
    for (const q of this.panes) {
      if (q.broken) continue;
      const b = q.box;
      if (p.x > b.min.x - 0.1 && p.x < b.max.x + 0.1 && p.y > b.min.y - 0.1 && p.y < b.max.y + 0.1 && p.z > b.min.z - 0.1 && p.z < b.max.z + 0.1) return q;
    }
    return null;
  },
  paneRay(o, d, maxT) {
    let best = null, bt = maxT;
    for (const q of this.panes) {
      if (q.broken) continue;
      if (Math.abs(q.c.x - o.x) > maxT + q.L && Math.abs(q.c.z - o.z) > maxT + q.L) continue;
      const t = rayBox(o, d, q.box, bt); if (t < bt) { bt = t; best = q; }
    }
    return best ? { p: best, t: bt } : null;
  },
  hitPane(p, n, how, at, dir) {
    if (!p || p.broken) return;
    p.hp -= n;
    if (p.hp <= 0) { this.breakPane(p, how, dir); return; }
    // a crack where it was hit
    const M = this.mats(), q = (at || p.c).clone();
    if (p.along) q.z = p.c.z; else q.x = p.c.x;
    const s = new THREE.Mesh(this._crackGeo || (this._crackGeo = new THREE.PlaneGeometry(1, 1)), M.crack);
    s.position.copy(q); s.rotation.y = p.along ? 0 : Math.PI / 2; s.rotation.z = rand(0, TAU); s.scale.setScalar(rand(0.55, 0.85) + (5 - p.hp) * 0.08); s.renderOrder = 3;
    (this.W.scene).add(s); (p.cracks || (p.cracks = [])).push(s);
    const k = Sfx.distGain(q); Sfx.noise({ type: 'highpass', freq: 3800, gain: 0.32 * k, dur: 0.08 }); Sfx.tone({ freq: rand(2600, 4200), type: 'sine', gain: 0.05 * k, dur: 0.12 });
  },
  breakPane(p, how, dir, car) {
    if (p.broken) return;
    p.broken = true; p.brokeT = OpenWorld.t; p.m.visible = false;
    if (!p.save) p.save = [p.box.min.clone(), p.box.max.clone()];
    p.box.min.set(1e6, 1e6, 1e6); p.box.max.set(1e6, 1e6, 1e6);
    if (p.cracks) { for (const c of p.cracks) if (c.parent) c.parent.remove(c); p.cracks = null; }
    // jagged teeth left in the frame
    if (!p.jag) p.jag = this.jagMesh(p);
    p.jag.visible = true;
    // a shower of glass across the whole pane
    const n = Math.max(2, Math.round(p.L / 0.9));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5, pt = p.c.clone();
      if (p.along) pt.x += u * p.L; else pt.z += u * p.L;
      pt.y += rand(-0.6, 0.6) * p.h * 0.5;
      FX.shards(pt, how === 'car' ? 14 : 10);
    }
    Sfx.glass(p.c); Sfx.glass(p.c.clone().add(V3(0, -0.5, 0)));
    if (car) { car.vel.multiplyScalar(0.86); if (car === OpenWorld.car && OpenWorld.shake) OpenWorld.shake(0.25); }
    const byPlayer = how === 'car' ? car === OpenWorld.car : how !== 'npc';
    if (!byPlayer) return;
    // the clerk first: the crowd's panic below would otherwise send them cowering
    const clerk = this.clerkSaw(p);
    OpenWorld.crime('smash', clerk ? { pos: p.c.clone(), victim: clerk } : { pos: p.c.clone() });
  },
  jagMesh(p) {
    const M = this.mats();
    if (!M.jag) { M.jag = p.m.material.clone(); M.jag.side = THREE.DoubleSide; }
    const pos = [], L = p.L, H = p.h, n = Math.max(3, Math.round(L / 0.3));
    const tri = (a, b, c) => pos.push(a[0], a[1], 0, b[0], b[1], 0, c[0], c[1], 0);
    for (let i = 0; i < n; i++) {
      const x0 = -L / 2 + L * i / n, x1 = -L / 2 + L * (i + 1) / n, xm = lerp(x0, x1, rand(0.25, 0.75));
      if (Math.random() < 0.8) tri([x0, -H / 2], [x1, -H / 2], [xm, -H / 2 + rand(0.05, 0.4)]);
      if (Math.random() < 0.65) tri([x1, H / 2], [x0, H / 2], [xm, H / 2 - rand(0.05, 0.32)]);
    }
    for (const sx of [-1, 1]) { const y = rand(-0.4, 0.4) * H; tri([sx * L / 2, y - 0.3], [sx * L / 2, y + 0.3], [sx * (L / 2 - rand(0.1, 0.28)), y + rand(-0.1, 0.1)]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.jag); m.position.copy(p.c); m.rotation.y = p.along ? 0 : Math.PI / 2; m.renderOrder = 2;
    this.W.scene.add(m);
    return m;
  },
  repair(p) {
    p.broken = false; p.hp = 5; p.m.visible = true; if (p.jag) p.jag.visible = false;
    p.box.min.copy(p.save[0]); p.box.max.copy(p.save[1]);
  },
  /* the clerk at the counter saw you do it */
  clerkSaw(p) {
    const S = p.shop; if (!S) return null;
    const c = S.clerk;
    if (!c || c.dead || c.kd || !Enemies.list.includes(c)) return null;
    if (c._scClerk) return c;
    if (c.ps !== 'clerk' || c._puz) return null;
    const head = Player.pos.clone(); head.y += OpenWorld.car ? 1.1 : 1.5;
    if (!c.sees(head, 36)) return null;
    c._scClerk = { t: 0, called: false, from: Player.pos.clone() };
    StreetLife.say(c, pick(SC_LINES.clerk), 'shout', 2.6);
    c.set('scClerk');
    return c;
  },
  /* cars: a window in your way just goes */
  carGlass(car) {
    if (!this.panes.length || car.disposed) return;
    const sp = Math.hypot(car.vel.x, car.vel.z); if (sp < 2.5) return;
    const T = car.T, reach = T.len / 2 + 1.2 + sp * 0.06, rad = T.w / 2 + 0.2, cs = car.circles();
    for (const p of this.panes) {
      if (p.broken) continue;
      if (Math.abs(p.c.x - car.pos.x) > reach + p.L / 2 || Math.abs(p.c.z - car.pos.z) > reach + p.L / 2) continue;
      const b = p.box; if (b.max.y < car.y + 0.55 || b.min.y > car.y + T.h * 0.8) continue;
      for (let i = 0; i < cs.length; i += 3) {
        const qx = clamp(cs[i], b.min.x, b.max.x), qz = clamp(cs[i + 1], b.min.z, b.max.z);
        if ((cs[i] - qx) ** 2 + (cs[i + 1] - qz) ** 2 < rad * rad) { this.breakPane(p, car === OpenWorld.car ? 'car' : 'npc', V3(car.vel.x, 0, car.vel.z).normalize(), car); break; }
      }
    }
  },

  /* ================= fences ================= */
  tryVault() {
    const P = Player, W = OpenWorld.W;
    if (!this.fences.length || typeof Realism === 'undefined' || Realism.mant || OpenWorld.car || !P.onGround || P.downed || P.carry) return;
    const hs = Math.hypot(P.vel.x, P.vel.z); if (hs < 5.6 || !Input.held('KeyW')) return;
    const d = V3(P.vel.x / hs, 0, P.vel.z / hs), feet = P.pos.y, o = V3(P.pos.x, feet + 0.45, P.pos.z), look = P.R + 0.55;
    for (const b of W.grid.near(P.pos.x, P.pos.z, 2.2)) {
      if (!b.fence) continue;
      const t = rayBox(o, d, b, look); if (!(t < look)) continue;
      const h = b.max.y - feet; if (h < 0.4 || h > 2.9) return;
      // the far side of it, and room to land
      const far = o.clone().addScaledVector(d, t + 3), back = rayBox(far, d.clone().negate(), b, 3.2), exit = t + 3 - back;
      const land = V3(P.pos.x + d.x * (exit + P.R + 0.55), feet, P.pos.z + d.z * (exit + P.R + 0.55));
      for (const q of W.grid.near(land.x, land.z, 1)) {
        if (q.car || q === b) continue;
        if (land.x + P.R > q.min.x && land.x - P.R < q.max.x && land.z + P.R > q.min.z && land.z - P.R < q.max.z && q.max.y > feet + 0.3 && q.min.y < feet + P.H) return;
      }
      const bd = World.cur.bounds; if (bd && (land.x < bd.minX || land.x > bd.maxX || land.z < bd.minZ || land.z > bd.maxZ)) return;
      const total = exit + P.R + 0.55;
      Realism.mant = { t: 0, dur: clamp(total / Math.max(hs, 6), 0.3, 0.55) + h * 0.07, from: P.pos.clone(), to: land, h, vault: true, f: clamp((t + 0.05) / total, 0.2, 0.7), v: d.clone().multiplyScalar(Math.min(hs, 7.5)) };
      P.vel.set(0, 0, 0); P.onGround = false;
      Sfx.noise({ type: 'bandpass', freq: 2300, q: 2.2, gain: 0.22, dur: 0.28 }); Sfx.noise({ type: 'bandpass', freq: 900, q: 3, gain: 0.12, dur: 0.18, delay: 0.06 });
      if (typeof Quests !== 'undefined') Quests.event('climb');
      return;
    }
  },

  /* ================= people ================= */
  pick(arr) { let s = 0; for (const a of arr) s += a.w || 1; let r = Math.random() * s; for (const a of arr) { r -= a.w || 1; if (r <= 0) return a; } return arr[0]; },
  lineLife(text) { return clamp(1.4 + text.length * 0.055, 1.9, 4.2); },
  pedTick(e, dt) {
    if (e.ps === 'walk') { this.walkExtras(e, dt); if (e.ps === 'walk') return false; }
    const st = e.ps;
    if (st !== 'chat' && st !== 'argue' && !SC_STATES[st]) return false;
    StreetLife.init(e);
    if (e.punchT > 0) e.punchT -= dt;
    owCommon(e, dt); e.stateT += dt;
    const M = { mx: 0, mz: 0, sp: 0, face: null };
    const toward = (x, z, near, speed) => { const dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz) || 1e-3; M.face = Math.atan2(dx, dz); if (d > near) { M.mx = dx / d; M.mz = dz / d; M.sp = speed; } return d; };
    const away = (x, z, speed) => { const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz) || 1e-3; M.mx = dx / d; M.mz = dz / d; M.sp = speed; return d; };
    switch (st) {
      case 'chat': this.chatTick(e, dt, toward); break;
      case 'argue': this.argueTick(e, dt, toward); break;
      case 'scDuoL': this.duoLead(e, dt, M); break;
      case 'scDuoF': this.duoFollow(e, dt, toward, M); break;
      case 'scClerk': this.clerkTick(e, dt, toward, away); break;
      case 'scVic': this.vicTick(e, dt, toward); break;
      case 'scTalk': { const X = e._sc; if (!X) { e.set('walk'); break; } toward(Player.pos.x, Player.pos.z, 9, 0); this.talkTick(e, X); break; }
      default: this.perpTick(e, dt, toward, away, M);
    }
    const s = owSteer(e, M.mx, M.mz, M.sp, dt, M.face);
    e.anim(dt, s); e.place();
    return true;
  },
  walkExtras(e, dt) {
    // people on the phone talk into it now and then
    if (e.kindP === 'phone' && (e._phT = (e._phT == null ? rand(3, 12) : e._phT) - dt) <= 0) {
      e._phT = rand(9, 16);
      if (e.pos.distanceTo(R.camera.position) < 22) StreetLife.say(e, pick(SC_PHONE), 'chat', 2.6);
    }
    // a criminal who got scared and calmed down goes back to getting away
    if (e._sc && e._sc.state === 'leave' && !e.dead) e.set('scLeave');
  },

  /* ---------- conversations ---------- */
  chatTick(e, dt, toward) {
    const o = e.partner;
    if (!o || o.dead || o.kd || o.partner !== e || o.ps !== 'chat') { e._conv = null; StreetLife.endSocial(e); return; }
    toward(o.pos.x, o.pos.z, 1.45, 1.1);
    if (!e.lead) return;
    const C = e._conv || (e._conv = { S: this.pick(SC_TALK), i: 0, t: rand(0.3, 0.8), bye: 0 });
    C.t -= dt; if (C.t > 0) return;
    const S = C.S;
    if (C.i < S.lines.length) {
      const [w, text] = S.lines[C.i++], who = w === 0 ? e : o, other = who === e ? o : e;
      who.talking = true; other.talking = false;
      const life = this.lineLife(text); StreetLife.say(who, text, 'chat', life); C.t = life * 0.82 + 0.15;
      return;
    }
    // the ending follows from what they talked about
    if (S.end === 'argue') { e._conv = null; StreetLife.startArgue(e, o); e._argL = S.argue; e._argI = 0; return; }
    if (S.end === 'together') { e._conv = null; this.startDuo(e, o, S); return; }
    if (S.bye !== false && C.bye < 2) {
      const who = C.bye === 0 ? e : o, text = pick(C.bye === 0 ? SC_BYE.a : SC_BYE.b); C.bye++;
      who.talking = true; (who === e ? o : e).talking = false;
      StreetLife.say(who, text, 'chat', 1.9); C.t = 1.4; return;
    }
    e._conv = null; const b = o; StreetLife.endSocial(e); StreetLife.endSocial(b);
  },
  argueTick(e, dt, toward) {
    const o = e.partner;
    if (!o || o.dead || o.kd || o.partner !== e || o.ps !== 'argue') { StreetLife.endSocial(e); return; }
    toward(o.pos.x, o.pos.z, 1.15, 1.1);
    if (!e.lead) return;
    e.talkT -= dt;
    if (e.talkT <= 0) {
      e.talkT = rand(1.3, 2); e.turn = !e.turn;
      const who = e.turn ? e : o, other = who === e ? o : e; who.talking = true; other.talking = false;
      const L = e._argL, text = L ? L[(e._argI = (e._argI || 0) + 1) % L.length] : pick(SL_LINES.argue);
      StreetLife.say(who, text, 'argue', 1.8);
    }
    if (e.stateT > e.argueFor) {
      e._argL = null;
      if (Math.random() < 0.55) StreetLife.startFight(e, o);
      else { StreetLife.say(o, pick(['Whatevers, brah.', 'Not worth it.', 'I\'m out.']), 'chat'); const b = o; StreetLife.endSocial(e); b.set('flee'); b.fleeFor = 5; b.fleeFrom = e.pos.clone(); }
    }
  },
  startDuo(a, b, S) {
    StreetLife.release(a);
    a.set('scDuoL'); b.set('scDuoF');
    a._duo = { other: b, S, t: 0, dur: rand(26, 40), sayT: rand(4, 7), turn: false }; b._duo = { other: a, side: Math.random() < 0.5 ? 1 : -1 };
    a.talking = b.talking = false;
  },
  endDuo(a, b, talk) {
    for (const e of [a, b]) { if (e && e._duo) { e._duo = null; e.talking = false; if (e.ps === 'scDuoL' || e.ps === 'scDuoF') { e.set('walk'); e.goal = null; } } }
    if (talk && a && b && !a.dead && !b.dead) { StreetLife.say(a, pick(SC_DUO_END.a), 'chat', 2.2); OpenWorld.later(1.3, () => StreetLife.say(b, pick(SC_DUO_END.b), 'chat', 2)); }
  },
  duoLead(e, dt, M) {
    const D = e._duo, o = D && D.other;
    if (!D || !o || o.dead || o.kd || o.ps !== 'scDuoF') { this.endDuo(e, o, false); return; }
    D.t += dt;
    const [mx, mz, sp] = ringWalk(e, dt, e.walkSp * 0.9); M.mx = mx; M.mz = mz; M.sp = sp;
    if ((D.sayT -= dt) <= 0) {
      D.sayT = rand(5, 9); D.turn = !D.turn;
      const who = D.turn ? e : o; e.talking = who === e; o.talking = who === o;
      const L = D.S.walk || ['Almost there.'];
      if (D.wi == null) D.wi = Math.floor(Math.random() * L.length);
      const text = L[D.wi++ % L.length]; StreetLife.say(who, text, 'chat', this.lineLife(text));
    }
    if (D.t > D.dur) this.endDuo(e, o, true);
  },
  duoFollow(e, dt, toward, M) {
    const D = e._duo, a = D && D.other;
    if (!D || !a || a.dead || a.kd || a.ps !== 'scDuoL') { this.endDuo(e, a, false); return; }
    // walk beside them, a shoulder apart
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), rx = fz * D.side, rz = -fx * D.side;
    const tx = a.pos.x + rx * 0.8 + fx * 0.1, tz = a.pos.z + rz * 0.8 + fz * 0.1;
    const d = toward(tx, tz, 0.25, 0);
    M.sp = clamp(d * 2.2, 0, 3); if (d < 0.6) M.face = a.yaw;
  },

  /* ---------- the clerk who saw you break the window ---------- */
  clerkTick(e, dt, toward, away) {
    const C = e._scClerk; if (!C) { e.calm(); return; }
    C.t += dt;
    if (C.t < 0.9) { toward(Player.pos.x, Player.pos.z, 99, 0); return; }
    away(Player.pos.x, Player.pos.z, 3.7);
    const k = clamp((C.t - 0.9) / 3.2, 0, 1);
    if (!C.called) {
      if (e.sprite) { e.sprite.visible = true; e._slCall = true; const kk = Math.round(k * 40); if (kk !== e._spK) { e._spK = kk; e.sprite.draw(k, 'CALLING 911'); } }
      if (k >= 1) {
        C.called = true; if (e.sprite) e.sprite.visible = false;
        StreetLife.say(e, pick(SC_LINES.clerkCall), 'chat', 2.8);
        // one star for a smashed window (TH[0] is the one-star line)
        const heat = Wanted.stars >= 1 ? 4 : Math.max(4, (Wanted.TH ? Wanted.TH[0] : 10) - Wanted.heat + 1);
        Wanted.add(heat, '911 call · Smashed a shop window', { seen: false, pos: C.from.clone() });
      }
    }
    if (C.t > 10) { e._scClerk = null; if (e.sprite) e.sprite.visible = false; e.calm(); }
  },

  /* ================= street criminals ================= */
  director() {
    this.perps = this.perps.filter(e => e._sc && Enemies.list.includes(e) && !(e.dead && e.deadT > 6));
    for (const e of this.perps) this.watch(e);
    if (Wanted.stars >= 2 || OpenWorld.downing) return;
    this.nextT -= 0.5;
    const busy = this.perps.filter(e => !e.dead && e._sc.state !== 'over' && e._sc.state !== 'escort').length;
    if (this.nextT > 0 || busy >= 2) return;
    this.nextT = rand(35, 65);
    const P = Player.pos, r = Math.random(), type = r < 0.45 ? 'mug' : r < 0.72 ? 'robbery' : 'murder';
    const free = e => e.ow === 'ped' && !e.dead && !e.kd && !e.clerk && !e.shopper && !e._sc && !e._duo && e.ps === 'walk' && e.kindP !== 'jog' && !e.done;
    const peds = Enemies.list.filter(free);
    const dP = e => Math.hypot(e.pos.x - P.x, e.pos.z - P.z);
    if (type === 'robbery') {
      const W = OpenWorld.W, shops = (W.shops || []).filter(S => S.clerk && !S.clerk.dead && S.clerk.ps === 'clerk' && S.doorOut && dP({ pos: S.doorOut }) > 12 && dP({ pos: S.doorOut }) < 60 && !S._scRob);
      if (shops.length) {
        const S = pick(shops), cand = peds.filter(e => e.pos.distanceTo(S.doorOut) < 45 && dP(e) > 10).sort((a, b) => a.pos.distanceTo(S.doorOut) - b.pos.distanceTo(S.doorOut));
        if (cand.length) { this.startCrime(cand[0], 'robbery', { shop: S }); return; }
      }
    }
    const cand = peds.filter(e => dP(e) > 14 && dP(e) < 55);
    for (let k = 0; k < 6 && cand.length; k++) {
      const a = cand.splice(Math.floor(Math.random() * cand.length), 1)[0];
      const v = peds.find(o => o !== a && free(o) && o.pos.distanceTo(a.pos) > 4 && o.pos.distanceTo(a.pos) < 22);
      if (v) { this.startCrime(a, type === 'robbery' ? 'mug' : type, { victim: v }); return; }
    }
  },
  startCrime(e, type, o) {
    StreetLife.release(e);
    const X = e._sc = { type, state: 'go', t: 0, victim: o.victim || null, shop: o.shop || null, path: null, pi: 0, met: false, snitched: false, reported: false, seen: false, cop: null, weapon: type === 'mug' ? 'knife' : 'gun', scene: null };
    if (type === 'robbery') {
      const S = X.shop; S._scRob = true;
      const dIn = S.doorIn, toC = V3(S.clerkPos.x - dIn.x, 0, S.clerkPos.z - dIn.z), L = toC.length(); toC.normalize();
      X.path = [S.doorOut.clone(), S.doorIn.clone(), V3(S.clerkPos.x - toC.x * Math.min(2.1, L * 0.6), S.clerkPos.y, S.clerkPos.z - toC.z * Math.min(2.1, L * 0.6))];
    }
    this.weapon(e, X.weapon);
    e.set('scGo'); this.perps.push(e);
  },
  /* the knife or the pistol in their right hand */
  weapon(e, kind) {
    const hand = e.hum && e.hum.j.handR; if (!hand) return;
    if (e._scW) { if (e._scW.parent) e._scW.parent.remove(e._scW); }
    const M = this.mats(), G = this._wg || (this._wg = {
      kh: new THREE.BoxGeometry(0.026, 0.1, 0.034), kb: new THREE.BoxGeometry(0.007, 0.19, 0.036), kg: new THREE.BoxGeometry(0.05, 0.012, 0.04),
      pg: new THREE.BoxGeometry(0.03, 0.09, 0.05), ps: new THREE.BoxGeometry(0.034, 0.2, 0.042), pt: new THREE.TorusGeometry(0.018, 0.004, 4, 10, Math.PI)
    });
    const g = new THREE.Group(); hand.add(g);
    if (kind === 'knife') {
      mesh(G.kh, M.grip, g, 0, -0.04, 0.01); mesh(G.kg, M.dark, g, 0, -0.095, 0.01);
      mesh(G.kb, M.steel, g, 0, -0.195, 0.012);
    } else {
      mesh(G.pg, M.dark, g, 0, -0.03, -0.005);
      mesh(G.ps, M.dark, g, 0, -0.1, 0.045);
    }
    g.visible = false; e._scW = g;
  },
  armed(e, on) { if (e._scW) e._scW.visible = !!on; },
  muzzle(e) {
    const h = e.hum.j.handR, p = h ? h.getWorldPosition(V3()) : e.headPos();
    p.x += Math.sin(e.yaw) * 0.2; p.z += Math.cos(e.yaw) * 0.2; return p;
  },
  /* someone fires at someone: a tracer, the bang, and maybe a hit */
  npcShot(from, toPos, chance, hitFn) {
    const hit = Math.random() < chance, to = toPos.clone();
    if (!hit) { to.x += rand(-0.9, 0.9); to.y += rand(-0.4, 0.6); to.z += rand(-0.9, 0.9); }
    FX.tracer(from, to); Sfx.shot('pistol', from);
    if (hit) hitFn(); else if (Math.random() < 0.5) FX.impact(to, to.clone().sub(from).normalize());
  },
  hurtNpc(t, d, from) {
    if (!t || t.dead) return;
    const dir = V3(t.pos.x - from.x, 0, t.pos.z - from.z); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
    Enemy.prototype.hit.call(t, d, { dir, byMe: false });
    FX.blood(t.chestPos(), dir.clone().multiplyScalar(0.5)); Sfx.flesh(t.pos);
  },
  /* do you, or any cop, see this criminal? */
  watch(e) {
    const X = e._sc; if (!X || e.dead) return;
    if (X.state === 'act' || X.state === 'leave' || X.state === 'go') {
      if (!X.seen && (X.state !== 'go')) {
        const cam = R.camera.position, h = e.headPos(), v = h.clone().sub(cam), L = v.length();
        if (L < 50 && v.dot(Player.forward()) / L > 0.35 && losClear(cam, h)) {
          X.seen = true;
          if (X.state === 'act' && this.tips < 3) {
            this.tips++;
            const what = X.type === 'mug' ? 'Someone is getting mugged!' : X.type === 'robbery' ? 'The shop is being robbed!' : 'A man just pulled a gun on someone!';
            UI.toast(Wanted.stars < 2 ? `${what} Find a cop and press E to point him out.` : what, '', 3600);
          }
        }
      }
      // a patrol that sees it happen steps in
      if (X.state === 'act' && !X.cop) {
        for (const c of Enemies.list) {
          if (c.ow !== 'cop' || c.dead || c.kd || c.duty || Wanted.stars >= 2) continue;
          if (c.pos.distanceTo(e.pos) > 30 || !losClear(c.headPos(), e.headPos())) continue;
          this.collar(c, e); StreetLife.say(c, pick(SC_LINES.copSee), 'cop', 2.4); break;
        }
      }
    }
  },
  collar(cop, e) { const X = e._sc; X.cop = cop; X.reported = true; cop.duty = { kind: 'collar', perp: e, t: 0, shotT: 0.4 }; cop.ring = null; cop.goal = null; },
  leave(e) {
    const X = e._sc; X.state = 'leave'; X.lt = 0; X.scene = e.pos.clone(); X.hide = 1.6;
    e.set('scLeave');
    // somebody calls it in, eventually, and a patrol drives over
    if (!X.cop && Math.random() < 0.3) OpenWorld.later(rand(10, 16), () => {
      if (e.dead || !e._sc || e._sc.cop || e._sc.state !== 'leave' || Wanted.stars >= 2) return;
      let best = null, bd = 90; for (const c of Enemies.list) if (c.ow === 'cop' && !c.dead && !c.kd && !c.duty) { const d = c.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = c; } }
      if (best) this.collar(best, e);
    });
  },
  /* the cop yelled at them: obey, run, fight, or come for the rat */
  react(e, cop) {
    const X = e._sc; if (!X || X.reacted || e.dead) return; X.reacted = true; X.cop = cop;
    if (e.kd) return;
    if (X.met && X.snitched) { this.rat(e); return; }
    if (X.state === 'act' && X.victim && X.victim.ps === 'scVic') this.freeVictim(X.victim, e);
    const p = X.type === 'murder' ? [0.15, 0.45] : X.type === 'robbery' ? [0.3, 0.4] : [0.4, 0.35], q = Math.random();
    const r = q < p[0] ? 'obey' : q < p[0] + p[1] ? 'run' : 'fight';
    X.state = 'react';
    if (r === 'obey') { this.armed(e, false); StreetLife.say(e, pick(SC_LINES.obey), 'chat', 2.2); e.set('scObey'); }
    else if (r === 'run') { this.armed(e, false); StreetLife.say(e, pick(SC_LINES.run), 'argue', 1.8); e.set('scRun'); }
    else { this.armed(e, true); e._sd = true; StreetLife.say(e, pick(SC_LINES.fight), 'argue', 1.8); e.set('scFight'); e.punchCd = 0.6; X.fireT = 0.8; }
  },
  rat(e) {
    const X = e._sc; X.rat = true; X.state = 'react'; X.reacted = true; e._sd = true; X.ratT = 0; X.fireT = 1.0;
    this.armed(e, true); e.punchCd = 0.5;
    StreetLife.say(e, pick(SC_LINES.rat), 'shout', 2.8);
    e.set('scRat');
    UI.toast('He knows you snitched. He is coming for you. Fighting back counts as self-defense.', 'red', 3600);
  },
  freeVictim(v, by) {
    if (!v || v.dead) return;
    v._scBy = null;
    if (v.clerk) { v.calm(); return; }
    v.set('flee'); v.fleeFor = 7; v.fleeFrom = by.pos.clone();
  },
  perpTick(e, dt, toward, away, M) {
    const X = e._sc;
    if (!X) { e.set('walk'); return; }
    X.t += dt;
    switch (e.ps) {
      case 'scGo': {
        if (X.type === 'robbery') {
          const g = X.path[X.pi], d = toward(g.x, g.z, 0.3, X.pi === 0 ? 1.8 : 1.5);
          if (d < 0.55) { X.pi++; if (X.pi >= X.path.length) this.beginAct(e); }
        } else {
          const v = X.victim;
          if (!v || v.dead || v.kd || v.ps === 'flee' || v.shopper) { this.abort(e); break; }
          const d = toward(v.pos.x, v.pos.z, 1.1, d0(e, v) > 7 ? 1.9 : 2.5);
          if (d < 1.5) this.beginAct(e);
        }
        if (e.stateT > 32) this.abort(e);
        break;
      }
      case 'scAct': this.actTick(e, dt, toward); break;
      case 'scLeave': {
        X.lt += dt;
        if (X.hide > 0 && (X.hide -= dt) <= 0) this.armed(e, false);
        // a robber gets out through the door first
        if (X.type === 'robbery' && X.shop && (X.exitI || 0) < 2 && X.lt < 25) {
          const g = (X.exitI || 0) === 0 ? X.shop.doorIn : X.shop.doorOut, d = toward(g.x, g.z, 0.2, 3.2);
          if (d < 0.6) X.exitI = (X.exitI || 0) + 1;
          if (X.exitI === 2) X.scene = X.shop.doorIn.clone();
          break;
        }
        if (X.lt < (X.type === 'murder' ? 4 : 2.5) && X.scene) { away(X.scene.x, X.scene.z, X.type === 'murder' ? 3.8 : 2.8); M.face = null; break; }
        const [mx, mz, sp] = ringWalk(e, dt, 2.1); M.mx = mx; M.mz = mz; M.sp = sp;
        if (X.lt > 55 && !X.cop) this.over(e);
        break;
      }
      case 'scObey': {
        const c = X.cop;
        if (!c || c.dead) { if ((X.wait = (X.wait || 0) + dt) > 3) { X.reacted = false; this.leave(e); } break; }
        toward(c.pos.x, c.pos.z, 99, 0);
        break;
      }
      case 'scCuff': { const c = X.cop; if (c && !c.dead) toward(c.pos.x, c.pos.z, 99, 0); if (e.stateT > 4 && (!c || c.dead)) { X.reacted = false; this.leave(e); } break; }
      case 'scEscort': {
        const c = X.cop;
        if (!c || c.dead || c.duty) { X.reacted = false; StreetLife.say(e, 'Later, sucker!', 'argue', 1.8); this.leave(e); break; }
        const bx = c.pos.x - Math.sin(c.yaw) * 1.1, bz = c.pos.z - Math.cos(c.yaw) * 1.1;
        const d = toward(bx, bz, 0.3, 0); M.sp = clamp(d * 2.4, 0, 3.2);
        if (e.stateT > 45 && e.pos.distanceTo(Player.pos) > 25) { this.perps.splice(this.perps.indexOf(e), 1); Enemies.remove(e); }
        break;
      }
      case 'scRun': {
        if (X.tackled) { X.tackled = false; e.set('scCuff'); StreetLife.say(e, pick(SC_LINES.cuffed), 'chat', 2.2); break; }
        const c = X.cop;
        if (!c || c.dead || !c.duty) { if (e.stateT > 6) { X.reacted = false; this.leave(e); } else away(Player.pos.x, Player.pos.z, 4.2); break; }
        away(c.pos.x, c.pos.z, 4.25); M.face = null;
        break;
      }
      case 'scFight': {
        const c = X.cop;
        if (!c || c.dead) { StreetLife.say(e, 'Ha!', 'argue', 1.4); X.reacted = false; this.leave(e); break; }
        if (e.hp < e.maxHp * 0.3 && !X.gaveUp && Math.random() < 0.5) { X.gaveUp = true; this.armed(e, false); e._sd = false; StreetLife.say(e, 'Okay! Okay! I give up!', 'shout', 2); e.set('scObey'); break; }
        X.gaveUp = true;
        this.attack(e, dt, c, toward, away, M, false);
        break;
      }
      case 'scRat': {
        X.ratT += dt;
        const P = Player.pos, d = Math.hypot(P.x - e.pos.x, P.z - e.pos.z);
        if (OpenWorld.car || Player.downed || d > 70 || X.ratT > 70) { StreetLife.say(e, 'This not over, rat.', 'argue', 2); X.rat = false; e._sd = false; X.reacted = true; this.leave(e); break; }
        this.attack(e, dt, null, toward, away, M, true);
        break;
      }
    }
  },
  /* fight a cop, or the player */
  attack(e, dt, foe, toward, away, M, player) {
    const X = e._sc, P = player ? Player.pos : foe.pos, d = Math.hypot(P.x - e.pos.x, P.z - e.pos.z);
    const aim = player ? V3(P.x, P.y + 1.45, P.z) : foe.chestPos();
    if (X.weapon === 'knife') {
      toward(P.x, P.z, 1.0, player ? 4.6 : 3.6);
      e.punchCd -= dt;
      if (d < 1.4 && e.punchCd <= 0) { e.punchCd = rand(0.75, 1.1); e.punchT = 0.3; e.punchSide = 1; e.landed = false; }
      if (e.punchT > 0 && e.punchT < 0.15 && !e.landed) {
        e.landed = true;
        if (d < 1.6 && Math.random() < 0.8) {
          if (player) { Player.damage(rand(11, 17), e.pos); Sfx.flesh(Player.pos); Player.kick -= 0.035; }
          else this.hurtNpc(foe, rand(12, 18), e.pos);
        }
      }
      return;
    }
    // with a gun: keep some distance, circle, shoot
    const want = player ? 7 : 7.5;
    if (d > want + 3) toward(P.x, P.z, 0, 3.4);
    else if (d < want - 3) { away(P.x, P.z, 2.2); M.face = Math.atan2(P.x - e.pos.x, P.z - e.pos.z); }
    else { toward(P.x, P.z, 99, 0); const s = X.strafe || (X.strafe = Math.random() < 0.5 ? 1 : -1), dx = (P.x - e.pos.x) / (d || 1), dz = (P.z - e.pos.z) / (d || 1); M.mx = dz * s; M.mz = -dx * s; M.sp = 1.3; if (Math.random() < dt * 0.4) X.strafe = -s; }
    X.fireT -= dt;
    if (X.fireT <= 0 && d < 22) {
      X.fireT = rand(0.8, 1.15);
      const m = this.muzzle(e);
      if (losClear(m, aim)) {
        if (player) this.npcShot(m, aim, d < 10 ? 0.5 : 0.32, () => { Player.damage(rand(8, 13), e.pos); });
        else this.npcShot(m, aim, 0.45, () => this.hurtNpc(foe, rand(10, 15), e.pos));
      }
    }
  },
  beginAct(e) {
    const X = e._sc; X.state = 'act'; X.t = 0; X.step = 0; X.scene = e.pos.clone();
    e.set('scAct');
    const v = X.type === 'robbery' ? X.shop.clerk : X.victim;
    if (!v || v.dead) { this.abort(e); return; }
    X.victim = v;
    StreetLife.release(v); if (v._duo) this.endDuo(v, v._duo.other, false);
    if (v.ps === 'call') OpenWorld.callStopped(v, 'scare');
    v._scBy = e; v.set('scVic');
    this.armed(e, true);
    this.watch(e);
  },
  actTick(e, dt, toward) {
    const X = e._sc, v = X.victim, t = X.t;
    if (!v || v.dead || v.kd || (v.ps !== 'scVic' && X.type !== 'murder')) { this.leave(e); return; }
    toward(v.pos.x, v.pos.z, X.type === 'robbery' ? 99 : 1.25, 1.2);
    const step = (k, at, fn) => { if (X.step === k && t >= at) { X.step++; fn(); } };
    if (X.type === 'mug') {
      step(0, 0, () => StreetLife.say(e, pick(SC_LINES.mugDemand), 'argue', 2.4));
      step(1, 1.3, () => StreetLife.say(v, pick(SC_LINES.mugVictim), 'shout', 2.4));
      step(2, 3.2, () => { StreetLife.say(e, pick(SC_LINES.mugTake), 'chat', 2.2); X.loot = v.money || 0; v.money = 0; });
      step(3, 4.0, () => { this.leave(e); OpenWorld.later(0.4, () => { if (!v.dead && v.ps === 'scVic') { StreetLife.say(v, pick(SC_LINES.mugAfter), 'shout', 2.6); this.freeVictim(v, e); } }); });
    } else if (X.type === 'robbery') {
      step(0, 0, () => StreetLife.say(e, pick(SC_LINES.robDemand), 'argue', 2.4));
      step(1, 1.4, () => StreetLife.say(v, pick(SC_LINES.robVictim), 'shout', 2.4));
      step(2, 3.1, () => StreetLife.say(e, pick(SC_LINES.robHurry), 'argue', 1.8));
      step(3, 4.4, () => {
        // a shot into the ceiling on the way out
        const m = this.muzzle(e); FX.tracer(m, m.clone().add(V3(0, 3, 0))); Sfx.shot('pistol', m);
        for (const o of Enemies.list) if (o.ow === 'ped' && !o.dead && o !== e && o !== v && o.pos.distanceTo(e.pos) < 18) o.panic(e.pos);
      });
      step(4, 5.0, () => { this.leave(e); X.lt = 0; X.shop._scRob = false; OpenWorld.later(0.3, () => { if (!v.dead) StreetLife.say(v, pick(SC_LINES.robAfter), 'shout', 2.6); }); });
    } else {
      step(0, 0, () => StreetLife.say(e, pick(SC_LINES.killPre), 'argue', 2.4));
      step(1, 1.0, () => StreetLife.say(v, pick(SC_LINES.killVictim), 'shout', 2));
      const fire = () => { const m = this.muzzle(e); FX.tracer(m, v.chestPos()); Sfx.shot('pistol', m); };
      step(2, 2.0, () => { fire(); this.hurtNpc(v, 45, e.pos); });
      step(3, 2.35, () => { fire(); if (!v.dead) this.hurtNpc(v, 999, e.pos); for (const o of Enemies.list) if (o.ow === 'ped' && !o.dead && o !== e && o.pos.distanceTo(e.pos) < 26) o.panic(e.pos); });
      step(4, 2.9, () => this.leave(e));
    }
  },
  vicTick(e, dt, toward) {
    const by = e._scBy;
    if (!by || by.dead || !by._sc || by._sc.state !== 'act') { if ((e._vicT = (e._vicT || 0) + dt) > 0.6) { e._vicT = 0; this.freeVictim(e, by || { pos: e.pos }); } return; }
    e._vicT = 0; toward(by.pos.x, by.pos.z, 99, 0);
  },
  abort(e) {
    const X = e._sc; if (!X) return;
    if (X.victim && X.victim.ps === 'scVic') this.freeVictim(X.victim, e);
    if (X.shop) X.shop._scRob = false;
    this.armed(e, false); e._sc = null; e._sd = false; e.set('walk'); e.goal = null;
  },
  over(e) { const X = e._sc; X.state = 'over'; this.armed(e, false); e._sd = false; e._sc = null; e.set('walk'); e.goal = null; },
  talkTick(e, X) {
    const t = e.stateT;
    if (X.talk === 0 && t > 0.1) { X.talk = 1; StreetLife.say(e, pick(SC_LINES.hush1), 'argue', 2.2); }
    if (X.talk === 1 && t > 1.9) {
      X.talk = 2; X.met = true;
      const n = Math.round(rand(40, 95) / 5) * 5; OpenWorld.pay(n); Sfx.cash();
      StreetLife.say(e, pick(SC_LINES.hush2), 'chat', 2.4);
      UI.toast(`He slipped you ${fmtMoney(n)} to keep quiet.`, 'gold', 2600);
    }
    if (X.talk === 2 && t > 3.6) { X.talk = 3; e.set('scLeave'); }
  },
  talk(e) { const X = e._sc; if (!X) return; X.talk = 0; e.set('scTalk'); },
  snitchable(e) { const X = e._sc; return !!(X && !e.dead && X.seen && !X.reported && (X.state === 'act' || X.state === 'leave')); },

  /* ---------- cops on these jobs ---------- */
  copTick(e, dt) {
    const D = e.duty;
    if (D.kind === 'listen') {
      if (!this.pt || this.pt.cop !== e) { e.duty = null; return false; }
      owCommon(e, dt);
      const s = owSteer(e, 0, 0, 0, dt, Math.atan2(Player.pos.x - e.pos.x, Player.pos.z - e.pos.z)); e.state = 0; e.anim(dt, s); e.place();
      return true;
    }
    if (Wanted.stars >= 2) { StreetLife.endDuty(e); return false; }
    const p = D.perp, X = p && p._sc;
    if (!p || !X || !Enemies.list.includes(p) || p.dead) {
      if (p && p.dead && D.fought) StreetLife.say(e, pick(SC_LINES.down), 'cop', 2.2);
      StreetLife.endDuty(e); return false;
    }
    owCommon(e, dt); D.t += dt;
    let mx = 0, mz = 0, sp = 0, face = null;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    const run = (speed, near = 1) => { face = Math.atan2(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; sp = speed; } };
    let aiming = false;
    switch (p.ps) {
      case 'scObey': run(3.6, 1.15); if (d < 1.3) { p.set('scCuff'); StreetLife.say(e, pick(SC_LINES.arrest), 'cop', 2.6); OpenWorld.later(1.6, () => StreetLife.say(p, pick(SC_LINES.cuffed), 'chat', 2.2)); } break;
      case 'scCuff': run(1.4, 1.2); if (p.stateT > 3.6) { X.state = 'escort'; X.cop = e; p.set('scEscort'); StreetLife.endDuty(e); return false; } break;
      case 'scRun':
        run(4.75, 0.4);
        if (d < 1.15 && !p.kd) { X.tackled = true; StreetLife.say(e, 'Got you!', 'cop', 1.6); p.knockDown(V3(dx, 0, dz), 3.4, { dur: 1.3, flee: false, from: e.pos.clone() }); }
        if (D.t > 38 || d > 70) { StreetLife.say(e, pick(SC_LINES.lost), 'cop', 2); X.cop = null; X.reported = false; X.reacted = false; StreetLife.endDuty(e); return false; }
        break;
      case 'scFight': case 'scRat': {
        D.fought = true; aiming = true;
        if (d > 11) run(4.4, 0); else if (d < 4) { mx = -dx / d; mz = -dz / d; sp = 1.8; face = Math.atan2(dx, dz); } else face = Math.atan2(dx, dz);
        D.shotT -= dt;
        if (D.shotT <= 0 && d < 28) {
          D.shotT = rand(0.55, 0.85);
          const m = e.gun ? e.gun.group.getWorldPosition(V3()) : e.headPos(), aim = p.chestPos();
          if (losClear(m, aim)) this.npcShot(m, aim, 0.55, () => this.hurtNpc(p, rand(16, 24), e.pos));
        }
        if (D.t > 70) { StreetLife.endDuty(e); return false; }
        break;
      }
      case 'scEscort': StreetLife.endDuty(e); return false;
      default:
        run(4.6, 1.2);
        if (!D.called && (d < 7 || (d < 15 && losClear(e.headPos(), p.headPos())))) { D.called = true; StreetLife.say(e, pick(SC_LINES.copFreeze), 'cop', 2.2); this.react(p, e); }
        if (D.t > 60) { X.cop = null; X.reported = false; StreetLife.endDuty(e); return false; }
    }
    if (e.gun) { e.alert = aiming; e.gun.group.visible = aiming; e.target = aiming ? p : null; }
    const s = owSteer(e, mx, mz, sp, dt, face); e.state = sp > 2 ? 1 : 0; e.anim(dt, s); e.place();
    return true;
  },

  /* ================= pointing a criminal out ================= */
  pointStart(cop) {
    if (this.pt) return;
    this.pt = { cop, t: 0, tgt: null, poke: 0, vis: [] };
    cop.duty = { kind: 'listen' };
    StreetLife.say(cop, pick(SC_LINES.copAsk), 'cop', 2.4);
    Player.canMove = false; if (Player.endAds) Player.endAds();
    // your hand, index finger out, instead of whatever you were holding
    const hand = this._hand || (this._hand = buildPointHand());
    for (const c of R.vmCam.children) if (c !== hand.root) { this.pt.vis.push([c, c.visible]); c.visible = false; }
    if (!hand.root.parent) R.vmCam.add(hand.root);
    hand.root.visible = true; this.pt.vmOn = R.vmOn; R.vmOn = true;
    const mk = this._mark || (this._mark = new THREE.Sprite(this.mats().mark));
    mk.scale.set(0.42, 0.42, 1); mk.renderOrder = 9; mk.visible = false; OpenWorld.W.scene.add(mk);
    const h = this.hint(); h.textContent = 'Point at the criminal and click.   Right-click or E to cancel.'; h.hidden = false;
  },
  pointEnd(silent) {
    const T = this.pt; if (!T) return; this.pt = null;
    if (T.cop && T.cop.duty && T.cop.duty.kind === 'listen') T.cop.duty = null;
    Player.canMove = true;
    for (const [c, v] of T.vis) c.visible = v;
    if (this._hand) this._hand.root.visible = false;
    if (T.vmOn !== undefined) R.vmOn = T.vmOn;
    if (this._mark && this._mark.parent) this._mark.parent.remove(this._mark);
    if (this._hint) this._hint.hidden = true;
    if (!silent && T.cop && !T.cop.dead) StreetLife.say(T.cop, pick(SC_LINES.copNever), 'cop', 2);
  },
  pointTick(dt) {
    const T = this.pt, c = T.cop; T.t += dt;
    if (!c || c.dead || c.kd || c.pos.distanceTo(Player.pos) > 6 || Wanted.stars >= 2 || OpenWorld.car || Player.downed || Game.mode !== OpenWorld) { this.pointEnd(true); return; }
    if (T.t > 0.35 && (Input.mouse.r || Input.pressed('KeyE') || Input.pressed('Escape'))) { this.pointEnd(false); return; }
    if (T.t > 25) { this.pointEnd(false); return; }
    // what the finger is on
    const o = R.camera.position, d = Player.forward();
    let best = null, bt = 95;
    for (const e of Enemies.list) {
      if (e.ow !== 'ped' || e.dead) continue;
      const ex = e.pos.x - o.x, ez = e.pos.z - o.z; if (ex * ex + ez * ez > 95 * 95) continue;
      let t = rayCylY(o, d, e.pos.x, e.pos.z, 0.42, e.pos.y, e.pos.y + 1.8);
      if (!(t < bt)) { const ch = e.chestPos(), v = ch.sub(o), L = v.length(); if (L > 2 && v.dot(d) / L > 0.9992) t = L; else continue; }
      if (t < bt && losClear(o, e.headPos())) { bt = t; best = e; }
    }
    T.tgt = best;
    const mk = this._mark; if (mk) { mk.visible = !!best; if (best) { mk.position.copy(best.pos); mk.position.y += 2.3 + Math.sin(T.t * 6) * 0.05; } }
    // the hand follows your aim
    const H = this._hand; T.poke = Math.max(0, T.poke - dt * 4);
    if (H) {
      const sw = Player.sway || _scV.set(0, 0, 0), k = T.poke > 0 ? Math.sin(T.poke * Math.PI) : 0, rise = smooth(clamp(T.t / 0.25, 0, 1));
      H.root.position.set(0.15 + sw.x, -0.14 - (1 - rise) * 0.25 - sw.y + Math.sin(T.t * 1.7) * 0.004, -0.33 - k * 0.06);
    }
    if (T.t > 0.3 && Input.mouse.lDown) {
      T.poke = 1;
      if (!best) return;
      if (this.snitchable(best)) {
        const X = best._sc; X.snitched = true;
        StreetLife.say(c, pick(SC_LINES.copThanks), 'cop', 2.4);
        const n = Math.round(rand(60, 150) / 5) * 5; OpenWorld.pay(n); Sfx.cash();
        UI.toast(`The officer slid you ${fmtMoney(n)} for the tip.`, 'gold', 2800);
        this.pointEnd(true);
        this.collar(c, best);
        if (X.met) this.rat(best);
      } else if (best._sc && best._sc.reported) { StreetLife.say(c, 'We\'re already on him.', 'cop', 2); this.pointEnd(true); }
      else StreetLife.say(c, pick(SC_LINES.copNo), 'cop', 2.2);
    }
  },
  hint() {
    if (this._hint) return this._hint;
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:50%;bottom:20%;transform:translateX(-50%);padding:9px 18px;border-radius:12px;background:rgba(18,14,10,.82);color:#fff7e6;font:800 15px Nunito,sans-serif;letter-spacing:.02em;pointer-events:none;z-index:40;white-space:pre;box-shadow:0 4px 14px rgba(0,0,0,.35)';
    d.hidden = true; document.body.appendChild(d); this._hint = d; return d;
  },
  footOption() {
    if (this.pt) return null;
    const P = Player.pos;
    for (const e of this.perps) {
      const X = e._sc; if (!X || e.dead || e.kd || X.met || X.rat || X.cop) continue;
      if ((e.ps === 'scLeave' || e.ps === 'scGo') && e.pos.distanceTo(P) < 2.4) return { id: 'sctalk' + e.id, text: 'Talk to him', fn: () => this.talk(e) };
    }
    if (Wanted.stars >= 2 || !this.perps.some(e => this.snitchable(e))) return null;
    for (const c of Enemies.list) {
      if (c.ow !== 'cop' || c.dead || c.kd || c.duty || c.stun > 0) continue;
      if (c.pos.distanceTo(P) < 2.8) return { id: 'scsnitch' + c.id, text: 'Tell the officer what you saw', fn: () => this.pointStart(c) };
    }
    return null;
  },
  // someone is trying to kill you (or just was: the shot that drops them still counts)
  sdActive() { const P = Player.pos, t = OpenWorld.t; return this.perps.some(e => e._sd && (!e.dead || t - (e._sdDeadT || -99) < 4) && e.pos.distanceTo(P) < 70); },

  /* ---------- body language ---------- */
  pose(e, dt) {
    const hm = e.hum, j = hm.j, t = e.walkPh || 0;
    const handsUp = () => { j.shL.rotation.set(-2.9, 0, 0.35); j.elL.rotation.set(-0.5, 0, 0); j.shR.rotation.set(-2.9, 0, -0.35); j.elR.rotation.set(-0.5, 0, 0); };
    const aimGun = () => { j.shR.rotation.set(-1.5, 0, -0.05); j.elR.rotation.set(-0.05, 0, 0); j.shL.rotation.set(-1.3, 0, -0.5); j.elL.rotation.set(-0.5, 0, 0); };
    const knife = () => {
      j.shL.rotation.set(-1.0, 0, 0.3); j.elL.rotation.set(-1.6, 0, 0);
      if (e.punchT > 0) { const k = Math.sin((1 - clamp(e.punchT / 0.3, 0, 1)) * Math.PI); j.shR.rotation.set(lerp(-1.0, -1.6, k), 0, lerp(-0.4, -0.05, k)); j.elR.rotation.set(lerp(-1.6, -0.1, k), 0, 0); j.spine.rotation.y += 0.35 * k; }
      else { j.shR.rotation.set(-1.05, 0, -0.35); j.elR.rotation.set(-1.3, 0, 0); }
      j.spine.rotation.x += 0.15;
    };
    const X = e._sc;
    switch (e.ps) {
      case 'scVic': case 'scObey': handsUp(); break;
      case 'scAct': if (X && X.weapon === 'gun') aimGun(); else knife(); break;
      case 'scFight': case 'scRat': if (X && X.weapon === 'gun') aimGun(); else knife(); break;
      case 'scCuff':
        hm.resetPose(); hm.set(CIV_DOWN); j.hips.position.y = hm.rest.hips.y * 0.2;
        j.shL.rotation.set(-2.7, 0, 0.95); j.elL.rotation.set(-2.3, 0, 0); j.shR.rotation.set(-2.7, 0, -0.95); j.elR.rotation.set(-2.3, 0, 0);
        break;
      case 'scEscort': j.shL.rotation.set(0.5, 0, 0.22); j.elL.rotation.set(-1.25, 0, 0); j.shR.rotation.set(0.5, 0, -0.22); j.elR.rotation.set(-1.25, 0, 0); j.head.rotation.x += 0.3; break;
      case 'scRun': { const s = Math.sin(t * 1.3); j.shL.rotation.set(-0.9 + s * 0.6, 0, 0.2); j.elL.rotation.set(-1.4, 0, 0); j.shR.rotation.set(-0.9 - s * 0.6, 0, -0.2); j.elR.rotation.set(-1.4, 0, 0); j.spine.rotation.x += 0.22; break; }
      case 'scLeave': if (e._scW && e._scW.visible) { j.shR.rotation.set(-0.4, 0, -0.1); j.elR.rotation.set(-0.7, 0, 0); } break;
      case 'scClerk': {
        const C = e._scClerk;
        if (C && C.t < 0.9) { j.shR.rotation.set(-1.25 + Math.sin(t * 4) * 0.4, 0, -0.35); j.elR.rotation.set(-0.6, 0, 0); j.shL.rotation.set(-0.5, 0, 0.6); j.elL.rotation.set(-0.9, 0, 0); j.spine.rotation.x += 0.12; }
        else { if (hm.phone) hm.phone.visible = !(C && C.called); j.shR.rotation.set(-0.45, 0, -0.55); j.elR.rotation.set(-2.45, 0, 0); j.shL.rotation.set(-1.6 + Math.sin(t * 1.3) * 0.3, 0, 0.4); j.elL.rotation.set(-1.0, 0, 0); }
        break;
      }
      case 'scTalk': j.shR.rotation.set(-0.6 + Math.sin(t * 1.9) * 0.2, 0, -0.3); j.elR.rotation.set(-1.2, 0, 0); j.head.rotation.x -= 0.05; break;
      case 'scDuoL': case 'scDuoF':
        if (e.talking) { j.shR.rotation.x += -0.35 + Math.sin(t * 1.7) * 0.15; j.elR.rotation.x = -0.9 + Math.sin(t * 2.3) * 0.25; }
        j.head.rotation.y += (e.ps === 'scDuoF' ? -1 : 1) * 0.25 * (e._duo && e._duo.side ? e._duo.side : 1);
        break;
    }
  },

  /* ================= per frame ================= */
  tick(dt) {
    const W = OpenWorld.W; if (!W) return;
    if (this.W !== W) this.initWorld(W);
    if (this.pt) this.pointTick(dt);
    this.dirT -= dt; if (this.dirT <= 0) { this.dirT = 0.5; this.director(); }
    // broken shop windows get fixed while you're away
    this.repT -= dt;
    if (this.repT <= 0) {
      this.repT = 3;
      for (const p of this.panes) if (p.broken && OpenWorld.t - p.brokeT > 150 && p.c.distanceTo(Player.pos) > 45) this.repair(p);
    }
  }
};
const d0 = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
function insideShop(e, S) { const I = S.inside; return I && e.pos.x > I.x0 && e.pos.x < I.x1 && e.pos.z > I.z0 && e.pos.z < I.z1; }
function rlCanvasTexSC(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}

/* the hand you point with: index out, the rest curled */
function buildPointHand() {
  const ap = typeof resolveAp === 'function' && Save.data ? resolveAp(Save.data.ap) : { skin: '#d6a77a' };
  const skinHex = ap.skin || '#d6a77a', sleeveHex = (typeof PLAYER_OUTFIT !== 'undefined' && PLAYER_OUTFIT.shirt) || '#3a4a66';
  const skin = MAT.std(skinHex, 0.58), sleeve = MAT.std(sleeveHex, 0.9), cuffM = MAT.std(shade(sleeveHex, 0.72), 0.9);
  const nail = MAT.std(shade(skinHex, 1.18), 0.3), knuck = MAT.std(shade(skinHex, 0.92), 0.6);
  const root = new THREE.Group(), arm = grp(root);
  const wrist = V3(0, 0, 0), elbow = V3(0.1, -0.2, 0.32);
  limbBetween(arm, elbow, wrist.clone().add(V3(0, 0, 0.01)), 0.031, skin);
  const sa = elbow.clone().lerp(wrist, -0.7), sb = elbow.clone().lerp(wrist, 0.45);
  limbBetween(arm, sa, sb, 0.046, sleeve);
  const cuff = mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 18), cuffM, arm); cuff.position.copy(sb); cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), wrist.clone().sub(elbow).normalize());
  const hand = grp(arm, 0, 0, 0); hand.rotation.z = -1.2;              // thumb up, palm toward the middle of the screen
  mesh(roundedBox(0.084, 0.028, 0.094, 0.013), skin, hand, 0, 0, -0.045);
  mesh(new THREE.SphereGeometry(0.03, 10, 8), skin, hand, 0.022, -0.006, -0.012).scale.set(1.1, 0.55, 1.2);
  for (let i = 0; i < 4; i++) {
    const L1 = [0.034, 0.036, 0.034, 0.027][i], L2 = L1 * 0.85;
    const b = grp(hand, -0.03 + i * 0.02, 0.002, -0.088);
    mesh(capsule(0.0098, L1, 8), skin, b, 0, 0, -L1 / 2).rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.0108, 8, 6), knuck, b, 0, 0.003, 0);
    const k2 = grp(b, 0, 0, -L1);
    mesh(capsule(0.0088, L2, 8), skin, k2, 0, 0, -L2 / 2).rotation.x = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.012, 0.003, 0.012), nail, k2, 0, 0.0085, -L2 + 0.005);
    if (i === 0) { b.rotation.set(0.04, 0.05, 0); }                  // the pointer finger
    else { b.rotation.x = -1.5; k2.rotation.x = -1.7; }                // the rest curled into the palm
  }
  const th = grp(hand, -0.044, -0.004, -0.03); th.rotation.set(-0.35, 0.55, 0.2);
  mesh(capsule(0.011, 0.034, 8), skin, th, 0, 0, -0.02).rotation.x = Math.PI / 2;
  arm.rotation.set(0.1, 0.16, 0);
  root.visible = false;
  return { root, arm, hand };
}

/* ---------------- wiring ---------------- */
(function hookStreetCrime() {
  if (typeof StreetLife === 'undefined' || typeof OpenWorld === 'undefined') return;
  Object.assign(StreetLife.custom, SC_STATES);
  // a clerk on the phone, or a criminal mid-job or in cuffs, doesn't just bolt at the next loud noise
  const HOLD = { scAct: 1, scFight: 1, scRat: 1, scCuff: 1, scEscort: 1, scObey: 1, scRun: 1, scClerk: 1 };
  const pn0 = Ped.prototype.panic;
  Ped.prototype.panic = function (from, o) { if (HOLD[this.ps]) return; return pn0.call(this, from, o); };
  // people
  const pt0 = StreetLife.pedTick;
  StreetLife.pedTick = function (e, dt) { if (Game.mode === OpenWorld && SC.pedTick(e, dt)) return true; return pt0.call(this, e, dt); };
  const pose0 = StreetLife.pose;
  StreetLife.pose = function (e, dt, sp) { pose0.call(this, e, dt, sp); SC.pose(e, dt, sp); };
  // police
  const ct0 = StreetLife.copTick;
  StreetLife.copTick = function (e, dt) { if (e.duty && (e.duty.kind === 'collar' || e.duty.kind === 'listen')) return SC.copTick(e, dt); return ct0.call(this, e, dt); };
  // per frame
  const up0 = StreetLife.update;
  StreetLife.update = function (dt) { up0.call(this, dt); if (Game.mode === OpenWorld) SC.tick(dt); };
  const ex0 = OpenWorld.exit;
  OpenWorld.exit = function () { SC.reset(); return ex0.apply(this, arguments); };
  // E near a criminal or a cop
  const fo0 = OpenWorld.footOptions;
  OpenWorld.footOptions = function () { return SC.footOption() || fo0.apply(this, arguments); };
  // self-defence: no crime for fighting back against someone trying to kill you
  const cr0 = OpenWorld.crime;
  const SD_KINDS = { shot: 1, brandish: 1, aim: 1 };
  OpenWorld.crime = function (kind, o = {}) {
    if (o.victim && o.victim._sd) return;
    if (!o.victim && SD_KINDS[kind] && SC.sdActive()) return;
    return cr0.call(this, kind, o);
  };
  const dm0 = Combat.damageEnemy;
  Combat.damageEnemy = function (e, d, o = {}) {
    const was = e && e.dead;
    if (e && !was && e._sd && e.hp - d <= 0) e._sdDeadT = OpenWorld.t;   // before the base call: the crime hooks run inside it
    const r = dm0.call(this, e, d, o);
    if (e && !was && e.dead && e._sd) e._sdDeadT = OpenWorld.t;
    if (e && Game.mode === OpenWorld && o.byMe !== false) {
      if (e._sc) e._sc.met = true;
      if (!was && e.dead && e._sd) UI.toast('Self-defense. No stars.', 'gold', 2400);
    }
    return r;
  };
  // windows: bullets
  const ps0 = Combat.playerShot;
  Combat.playerShot = function (o, d, dmg, muzzle) {
    const r = ps0.apply(this, arguments);
    if (Game.mode === OpenWorld && SC.panes.length) { const L = Combat._lastRay; if (L && L.world && !L.enemy && L.point) { const p = SC.paneAt(L.point); if (p) SC.hitPane(p, 99, 'shot', L.point, d); } }
    return r;
  };
  // windows: fists
  const pu0 = Player.punch;
  Player.punch = function (mv) {
    const r = pu0.apply(this, arguments);
    if (Game.mode === OpenWorld && SC.panes.length) { const L = Combat._lastRay; if (L && L.world && !L.enemy && L.point) { const p = SC.paneAt(L.point); if (p) SC.hitPane(p, mv && mv.fin ? 2 : 1, 'punch', L.point, this.forward()); } }
    return r;
  };
  // windows: a Stand's punches
  if (typeof StandCtl !== 'undefined' && StandCtl.hitCone) {
    const hc0 = StandCtl.hitCone;
    StandCtl.hitCone = function (range) {
      const r = hc0.apply(this, arguments);
      if (Game.mode === OpenWorld && SC.panes.length) { const h = SC.paneRay(R.camera.position, Player.forward(), (range || 2.2) + 1.2); if (h) SC.hitPane(h.p, 1, 'punch', R.camera.position.clone().addScaledVector(Player.forward(), h.t), Player.forward()); }
      return r;
    };
  }
  // windows: cars, the moment before they'd hit it
  if (typeof Car !== 'undefined') {
    const cs0 = Car.prototype.collideStatic;
    Car.prototype.collideStatic = function () { if (Game.mode === OpenWorld && SC.panes.length) SC.carGlass(this); return cs0.apply(this, arguments); };
  }
  // windows: explosions
  if (OpenWorld.blast) {
    const bl0 = OpenWorld.blast;
    OpenWorld.blast = function (p, r, dmg, byPlayer) {
      const out = bl0.apply(this, arguments);
      for (const q of SC.panes) if (!q.broken && q.c.distanceTo(p) < (r || 4) * 1.4) SC.breakPane(q, byPlayer ? 'boom' : 'npc', q.c.clone().sub(p).normalize());
      return out;
    };
  }
  // fences: sprint into one and you're over it
  const pl0 = Player.update;
  Player.update = function (dt) {
    if (Game.mode === OpenWorld && this.enabled && this.canMove && !this.out) SC.tryVault();
    return pl0.apply(this, arguments);
  };
  if (typeof Realism !== 'undefined') {
    const ms0 = Realism.mantleStep;
    Realism.mantleStep = function (dt) {
      const m = this.mant; if (!m || !m.vault) return ms0.call(this, dt);
      const P = Player; m.t += dt;
      const k = clamp(m.t / m.dur, 0, 1), f = m.f, H = m.h + 0.3;
      const y = k < f ? H * Math.sin(k / f * Math.PI / 2) : H * Math.cos((k - f) / (1 - f) * Math.PI / 2);
      P.pos.set(lerp(m.from.x, m.to.x, k), m.from.y + y, lerp(m.from.z, m.to.z, k));
      P.vel.set(0, 0, 0);
      if (k >= 1) { this.mant = null; P.pos.copy(m.to); P.vel.set(m.v.x, 0, m.v.z); P.onGround = true; Sfx.land(); }
    };
  }
})();
