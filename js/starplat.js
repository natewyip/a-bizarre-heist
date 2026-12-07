'use strict';
/* =========================================================
   starplat.js
     Star Platinum: the first Pinnacle Stand (model, first-person arms, kit, Star Finger)
     Josuke and Crazy Diamond in Darby's vault: Mysterious Arrows go in, Lucky / Bizarre Arrows come out
   ========================================================= */
if (typeof VAULT_STAND_TAB !== 'undefined') VAULT_STAND_TAB.sp = '#7262d2';
const P_SPB = 21, P_SPK = 22;   // Star Finger brawl · kneeling after Knee Surgery

/* ======================= the model ======================= */
const SPM = {
  mats(standId, skinId) {
    const M = standMats(standId, skinId), pal = M.pal;
    const std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.05 }, o || {}));
    // lavender-blue body, a bluer face, cream-gold pauldrons, dark green gauntlets
    const body = SF.mix(pal[0], '#a9b2ff', 0.2), face = SF.mix(pal[0], '#4f96e8', 0.42);
    return {
      M, pal, body, face,
      skin: std(body, { emissive: body, emissiveIntensity: 0.05, roughness: 0.44 }),
      faceM: std(face, { emissive: face, emissiveIntensity: 0.06, roughness: 0.44 }),
      cream: std(SF.mix(pal[2], '#fff3cf', 0.5), { metalness: 0.2, roughness: 0.3, emissive: pal[2], emissiveIntensity: 0.07 }),
      gold: std(pal[2], { metalness: 0.72, roughness: 0.27, emissive: pal[2], emissiveIntensity: 0.2 }),
      gold2: std(pal[2], { metalness: 0.72, roughness: 0.27, emissive: pal[2], emissiveIntensity: 0.2, side: THREE.DoubleSide }),
      scarf: std(SF.mix(pal[1], '#ff6a22', 0.32), { roughness: 0.72, side: THREE.DoubleSide, emissive: pal[1], emissiveIntensity: 0.1 }),
      hair: std('#15101f', { roughness: 0.48, metalness: 0.1, side: THREE.DoubleSide, emissive: '#1c1442', emissiveIntensity: 0.24 }),
      green: std('#223d2b', { roughness: 0.46, metalness: 0.12, emissive: '#0b1d11', emissiveIntensity: 0.32 }),
      white: std('#f5f1e7', { roughness: 0.8, side: THREE.DoubleSide, emissive: '#3c3c44', emissiveIntensity: 0.1 }),
      dark: std(SF.dark(pal[0], 0.36), { roughness: 0.55 }),
      ghost: new THREE.MeshBasicMaterial({ color: body, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }),
      ghostF: new THREE.MeshBasicMaterial({ color: '#4aa865', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })
    };
  },
  /* Star Platinum as drawn: a towering, heavily muscled body (broad chest, V-taper, six-pack, huge arms
     and thighs) built from sculpted muscle shapes on the usual skeleton, so every pose still works.
     Cream-gold layered pauldrons, gold lines running over the muscles, dark green gauntlets and fists with
     gold knuckle studs, a red scarf, a gold circlet and a wild black mane swept back. */
  model(standId, skinId) {
    const X = this.mats(standId, skinId);
    const hum = new Humanoid({
      skin: X.body, skinMat: X.skin, shirtMat: X.skin, pantsMat: X.skin, shoeMat: X.dark, gloveMat: X.green, body: 'm',
      height: 1.12, bulk: 1.5, chestW: 1.12, arm: 1.8, leg: 1.3, sleeves: 'none', hair: 'Bald', hiFace: true,
      face: { skin: X.face, eyes: 'Fierce', eyeColor: '#eafcff', mouth: 'Neutral', hairColor: '#15101f', browColor: '#120d1c', brow: 1.7, glow: true, lipLine: '#22305c' },
      headMat: tex => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.1, roughness: 0.45 })
    });
    const J = hum.j, d = hum.dim, r = hum.headR, A = hum.accGroup, L = d.torsoLen, W = d.tw;
    // the stock body goes; the head (and ears, in the face colour) stays
    hum.root.traverse(o => { if (!o.isMesh || o === hum.headMesh) return; if (o.parent === J.head) { o.material = X.faceM; return; } o.visible = false; });
    // his own face, drawn over the stock one, on a head a little longer and narrower than a round ball
    { const ft = hum.faceTex, fg = (ft.canvas || ft.image).getContext('2d'), k = ft.faceScale || 1; fg.setTransform(k, 0, 0, k, 0, 0); SPM.face(fg, X.face); fg.setTransform(1, 0, 0, 1, 0, 0); ft.needsUpdate = true; }
    hum.headMesh.scale.set(0.93, 1.06, 1);
    const U = new THREE.SphereGeometry(1, 26, 18);
    const E = (par, mat, x, y, z, sx, sy, sz, ax = 0, ay = 0, az = 0) => { const m = mesh(U, mat, par, x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(ax, ay, az); return m; };
    const ring = (par, mat, R0, tube, x, y, z, ax = Math.PI / 2, ay = 0, az = 0) => { const t = mesh(new THREE.TorusGeometry(R0, tube, 8, 36), mat, par, x, y, z); t.rotation.set(ax, ay, az); return t; };
    const parts = { torso: [], L: { arm: [], thigh: [], shin: [] }, R: { arm: [], thigh: [], shin: [] } };

    /* ---- torso (spine space: 0 at the waist, L at the shoulder line) ---- */
    const sp = J.spine, base = [];
    const T = (x, y, z, sx, sy, sz, ax, ay, az, keep) => { const m = E(sp, X.skin, x, y, z, sx, sy, sz, ax, ay, az); parts.torso.push(m); if (keep) base.push({ x, y, z, sx, sy, sz }); return m; };
    T(0, 0.7 * L, -0.01, 0.86 * W, 0.38 * L, 0.48 * W, 0, 0, 0, true);        // rib cage
    T(0, 0.9 * L, -0.012, 0.74 * W, 0.15 * L, 0.38 * W, 0, 0, 0, true);       // collar / upper chest
    T(0, 0.72 * L, -0.065, 0.8 * W, 0.34 * L, 0.36 * W);                       // upper back
    T(0, 0.24 * L, 0, 0.5 * W, 0.33 * L, 0.37 * W, 0, 0, 0, true);            // waist
    const fz = (x, y) => { let z = -1; for (const b of base) { const q = 1 - ((x - b.x) / b.sx) ** 2 - ((y - b.y) / b.sy) ** 2; if (q > 0) z = Math.max(z, b.z + b.sz * Math.sqrt(q)); } return z; };
    for (const s of [1, -1]) {
      T(s * 0.56 * W, 0.56 * L, -0.035, 0.32 * W, 0.4 * L, 0.36 * W, 0, 0, -s * 0.32);                 // lats (the V)
      T(s * 0.4 * W, 0.26 * L, 0.02, 0.17 * W, 0.24 * L, 0.24 * W, 0, 0, s * 0.15);                     // obliques
      const px = s * 0.36 * W, py = 0.76 * L;
      T(px, py, fz(px, py) - 0.03, 0.42 * W, 0.19 * L, 0.075, -0.12, 0, s * 0.15);                     // pecs
      T(s * 0.3 * W, L + 0.012, -0.03, 0.42 * W, 0.12 * L, 0.26 * W, 0, 0, -s * 0.42);                  // traps
      for (let i = 0; i < 3; i++) { const x = s * (0.6 - i * 0.03) * W, y = (0.6 - i * 0.075) * L; T(x, y, fz(x, y) - 0.022, 0.03, 0.021, 0.032, 0, 0, -s * 0.5); } // serratus
      for (const [i, y] of [0.5, 0.37, 0.24].entries()) { const x = s * 0.052; T(x, y * L, fz(x, y * L) - 0.016 + i * 0.002, 0.05, 0.037, 0.032); } // six-pack
    }
    T(0, 0.12 * L, fz(0, 0.12 * L) - 0.02, 0.085, 0.05, 0.03);                 // lower abs
    /* neck, thick, in the face colour (the scarf sits over its base) */
    mesh(new THREE.CylinderGeometry(0.078 * d.sq / 1.3, 0.1 * d.sq / 1.3, 0.15, 22), X.faceM, J.neck, 0, 0.035, 0);

    /* ---- pelvis: dark trunks, a gold belt with round plates, the white cloth ---- */
    const hp = J.hips;
    E(hp, X.skin, 0, -0.005, -0.01, 0.185, 0.12, 0.14);
    for (const s of [1, -1]) E(hp, X.skin, s * 0.08, -0.02, -0.065, 0.095, 0.095, 0.08);   // glutes
    const sash = mesh(new THREE.CylinderGeometry(0.168, 0.19, 0.075, 36, 1, true), X.white, hp, 0, 0.045, 0); sash.scale.z = 0.8;
    const belt = mesh(new THREE.TorusGeometry(1, 0.09, 10, 48), X.gold, hp, 0, 0.088, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(0.172, 0.138, 0.24);
    const belt2 = mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), X.gold, hp, 0, 0.062, 0); belt2.rotation.x = Math.PI / 2; belt2.scale.set(0.176, 0.142, 0.18);
    mesh(roundedBox(0.075, 0.058, 0.022, 0.01), X.gold, hp, 0, 0.082, 0.142);
    for (const s of [1, -1]) {
      const dk = grp(hp, s * 0.168, 0.07, 0.05); dk.rotation.y = s * 1.25;
      mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 28), X.gold, dk).rotation.x = Math.PI / 2;
      E(dk, X.gold, 0, 0, 0.01, 0.032, 0.032, 0.014);
      ring(dk, X.gold, 0.041, 0.004, 0, 0, 0.011, 0);
    }
    // cloth that hangs in soft vertical folds, flares toward a wavy hem and is swept a little to one side
    const clothGeo = (w0, w1, len, bow, folds, sweep) => {
      const g = new THREE.PlaneGeometry(1, 1, 14, 18), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), v = 0.5 - p.getY(i), w = lerp(w0, w1, Math.pow(v, 0.8));
        const fold = folds * Math.sin(u * 15 + 0.6) * (0.25 + v) + folds * 0.5 * Math.sin(u * 29 + 2) * v;
        const hem = v > 0.85 ? Math.sin(u * 19) * 0.03 * (v - 0.85) / 0.15 : 0;
        p.setXYZ(i, u * w + sweep * v * v, -v * len + hem, bow * Math.sin(v * Math.PI * 0.8) + fold - 0.05 * u * u * (1 - v));
      }
      g.computeVertexNormals(); return g;
    };
    const flaps = [];
    const front = grp(hp, 0, 0.07, 0.142); mesh(clothGeo(0.3, 0.5, 0.58, 0.045, 0.012, 0.06), X.white, front); flaps.push({ g: front, front: true });
    const back = grp(hp, 0, 0.07, -0.168); back.rotation.y = Math.PI; mesh(clothGeo(0.3, 0.46, 0.5, 0.035, 0.01, -0.04), X.white, back); flaps.push({ g: back, front: false });
    const side = grp(hp, 0.165, 0.075, 0.05); side.rotation.y = 1.15; mesh(clothGeo(0.12, 0.26, 0.5, 0.03, 0.01, 0.08), X.white, side); flaps.push({ g: side, front: true, side: true });

    /* ---- arms ---- */
    const ua = d.ua, fa = d.fa, pads = [];
    for (const s of [1, -1]) {
      const k = s === 1 ? 'L' : 'R', sh = J['sh' + k], el = J['el' + k], hand = J['hand' + k], P = parts[k];
      const AM = (par, x, y, z, sx, sy, sz, ax, ay, az) => { const m = E(par, X.skin, x, y, z, sx, sy, sz, ax, ay, az); P.arm.push(m); return m; };
      AM(sh, s * 0.012, -0.03, 0, 0.115, 0.128, 0.12);                               // deltoid
      P.arm.push(mesh(capsule(0.068, ua * 0.62), X.skin, sh, 0, -ua * 0.52, 0));
      AM(sh, 0, -ua * 0.5, 0.036, 0.071, 0.122, 0.074);                              // biceps
      AM(sh, s * 0.006, -ua * 0.44, -0.036, 0.075, 0.13, 0.069);                     // triceps
      AM(sh, s * 0.046, -ua * 0.26, 0, 0.056, 0.092, 0.07);                          // outer head
      ring(sh, X.gold, 0.083, 0.012, 0, -ua * 0.2, 0);                               // armband under the pauldron
      E(el, X.skin, 0, 0, -0.01, 0.063, 0.066, 0.063);                               // elbow
      E(el, X.skin, s * 0.008, -0.07, 0.008, 0.073, 0.092, 0.067);                   // forearm under the gauntlet
      // the gauntlet: dark green from mid-forearm to the wrist, gold rims, a flared cuff
      mesh(new THREE.CylinderGeometry(0.071, 0.057, fa * 0.68, 24), X.green, el, 0, -fa * 0.6, 0);
      mesh(new THREE.CylinderGeometry(0.081, 0.073, 0.032, 24), X.green, el, 0, -fa * 0.27, 0);
      ring(el, X.gold, 0.08, 0.011, 0, -fa * 0.25, 0); ring(el, X.gold, 0.06, 0.01, 0, -fa * 0.93, 0);
      // a big fist with gold studs across the knuckles
      const fs = k === 'R' ? 1 : -1, K = 1.45, fist = grp(hand, 0, 0.004, 0);
      mesh(fistGeo(K, fs), X.green, fist);
      for (const x of [-0.0275, -0.0092, 0.0092, 0.0265]) mesh(new THREE.SphereGeometry(0.0088 * K, 12, 8), X.gold, fist, fs * x * K, 0.0215 * K, -0.08 * K);
      aimFist(fist, V3(0, -1, 0), V3(s, 0, 0.25));
      // layered cream-gold pauldron: it rides the shoulder and only partly follows the arm
      const pg = grp(sp, s * (W * 1.04 + 0.03 * d.A + 0.004), L - 0.05, 0), tilt = grp(pg, s * 0.02, 0, 0);
      tilt.rotation.set(0, 0, -s * 0.58); tilt.scale.set(1.12, 0.8, 1.04);
      const R0 = 0.165;
      mesh(new THREE.SphereGeometry(R0, 32, 14, 0, TAU, 0, Math.PI * 0.46), X.cream, tilt);
      ring(tilt, X.gold, R0 * Math.sin(Math.PI * 0.46) + 0.002, 0.013, 0, R0 * Math.cos(Math.PI * 0.46), 0);
      mesh(new THREE.SphereGeometry(R0, 32, 10, 0, TAU, 0, Math.PI * 0.3), X.cream, tilt, 0, 0.034, 0);
      ring(tilt, X.gold, R0 * Math.sin(Math.PI * 0.3) + 0.002, 0.011, 0, 0.034 + R0 * Math.cos(Math.PI * 0.3), 0);
      E(tilt, X.gold, 0, R0 + 0.03, 0, 0.034, 0.016, 0.034);
      pads.push({ g: pg, sh, s });

      /* ---- legs ---- */
      const hip = J['hip' + k], kn = J['knee' + k], ft = J['foot' + k], th = d.thigh, shn = d.shin;
      const LM = (par, list, x, y, z, sx, sy, sz, ax, ay, az) => { const m = E(par, X.skin, x, y, z, sx, sy, sz, ax, ay, az); list.push(m); return m; };
      E(hip, X.skin, s * 0.004, -0.03, 0, 0.096, 0.07, 0.1);                          // top of the thigh
      P.thigh.push(mesh(capsule(0.09, th * 0.72), X.skin, hip, 0, -th * 0.5, 0));
      LM(hip, P.thigh, s * 0.008, -th * 0.45, 0.03, 0.106, 0.205, 0.098);             // quads
      LM(hip, P.thigh, s * 0.05, -th * 0.42, -0.004, 0.071, 0.2, 0.086);              // outer thigh
      LM(hip, P.thigh, -s * 0.035, -th * 0.78, 0.035, 0.058, 0.082, 0.06);            // teardrop above the knee
      LM(hip, P.thigh, 0, -th * 0.45, -0.04, 0.09, 0.19, 0.078);                      // hamstrings
      E(kn, X.skin, 0, 0, 0, 0.07, 0.07, 0.07);
      const kp = mesh(new THREE.SphereGeometry(0.07, 22, 10, 0, TAU, 0, Math.PI / 2), X.gold, kn, 0, 0.004, 0.044); kp.rotation.x = Math.PI / 2; kp.scale.set(1, 1.15, 0.62);
      ring(kn, X.gold, 0.07, 0.008, 0, 0.004, 0.044, 0).scale.set(1, 1.15, 1);
      P.shin.push(mesh(new THREE.CylinderGeometry(0.066, 0.05, shn * 0.9, 20), X.skin, kn, 0, -shn * 0.47, 0));
      LM(kn, P.shin, 0, -shn * 0.3, -0.036, 0.079, 0.15, 0.072);                      // calf
      LM(kn, P.shin, -s * 0.022, -shn * 0.34, -0.03, 0.062, 0.12, 0.066);
      LM(kn, P.shin, s * 0.018, -shn * 0.42, 0.028, 0.045, 0.16, 0.04);               // shin muscle
      ring(kn, X.gold, 0.059, 0.012, 0, -shn * 0.9, 0); ring(kn, X.gold, 0.072, 0.009, 0, -shn * 0.13, 0);
      mesh(roundedBox(0.112, 0.096, 0.275, 0.038), X.dark, ft, 0, -0.04, 0.056);
      mesh(roundedBox(0.118, 0.022, 0.12, 0.01), X.gold, ft, 0, 0.004, 0.005);
    }

    /* ---- gold lines laid over the muscles (cast onto the surface so they hug it) ---- */
    hum.root.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    const lineOn = (par, targets, rays, rad = 0.0062) => {
      const pts = [];
      for (const [o, dl] of rays) {
        const ow = par.localToWorld(o.clone()), dw = par.localToWorld(o.clone().add(dl)).sub(ow).normalize();
        rc.set(ow, dw); rc.far = 1.5;
        const hit = rc.intersectObjects(targets, false)[0];
        if (hit) pts.push(par.worldToLocal(hit.point.clone().addScaledVector(dw, -0.0035)));
      }
      if (pts.length > 2) mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, rad, 6, false), X.gold, par);
    };
    const path2 = (ctl, n) => { const c = new THREE.CatmullRomCurve3(ctl.map(([a, b]) => V3(a, b, 0))); return Array.from({ length: n }, (_, i) => c.getPointAt(i / (n - 1))); };
    for (const s of [1, -1]) {
      const k = s === 1 ? 'L' : 'R', P = parts[k];
      // chest: from the collarbone round the outside of the pec, down the ribs and along the edge of the abs to the belt
      lineOn(sp, parts.torso, path2([[0.035, 0.94], [0.13, 0.88], [0.215, 0.76], [0.225, 0.62], [0.185, 0.48], [0.13, 0.34], [0.108, 0.2], [0.112, 0.06]], 30).map(p => [V3(s * p.x, p.y * L, 0.6), V3(0, 0, -1)]));
      // outside of the upper arm
      lineOn(J['sh' + k], P.arm, path2([[0.0, -0.08], [0.25, -0.15], [0.05, -0.22], [0.3, -0.29]], 14).map(p => { const a = p.x; return [V3(s * Math.cos(a) * 0.4, p.y, Math.sin(a) * 0.4), V3(-s * Math.cos(a), 0, -Math.sin(a))]; }), 0.0055);
      // front of the thigh, an S down to the knee
      lineOn(J['hip' + k], P.thigh, path2([[0.75, -0.06], [0.45, -0.16], [0.25, -0.27], [0.4, -0.37], [0.15, -0.44]], 18).map(p => { const a = p.x; return [V3(s * Math.sin(a) * 0.4, p.y, Math.cos(a) * 0.4), V3(-s * Math.sin(a), 0, -Math.cos(a))]; }));
      // down the shin
      lineOn(J['knee' + k], P.shin, path2([[0.1, -0.07], [0.3, -0.17], [0.05, -0.28], [0.25, -0.38]], 14).map(p => { const a = p.x; return [V3(s * Math.sin(a) * 0.4, p.y, Math.cos(a) * 0.4), V3(-s * Math.sin(a), 0, -Math.cos(a))]; }), 0.0055);
    }

    /* ---- head: gold circlet, wild black mane swept back ---- */
    const yb = 0.4 * r, hb = 0.2 * r, rAt = y => r * Math.sqrt(Math.max(0, 1 - (y / r) ** 2)) * 1.04;
    mesh(new THREE.CylinderGeometry(rAt(yb + hb / 2), rAt(yb - hb / 2), hb, 44, 1, true), X.gold2, A, 0, yb, 0);
    ring(A, X.gold, rAt(yb + hb / 2), 0.022 * r, 0, yb + hb / 2, 0); ring(A, X.gold, rAt(yb - hb / 2), 0.026 * r, 0, yb - hb / 2, 0);
    const plate = mesh(roundedBox(0.3 * r, 0.24 * r, 0.06 * r, 0.03 * r), X.gold, A, 0, yb, rAt(yb) + 0.01 * r); plate.rotation.x = -0.25;
    mesh(hairCap(r * 1.07, hl(0.2, 0.44, 0.7), (a, th) => 0.09 * Math.max(0, Math.cos(th)) + 0.06 * (a / Math.PI)), X.hair, A);
    const locks = [];
    const lock = (th, phi, ctl, w) => {
      const b = onSphere(r * 0.96, th * Math.PI, phi), g = grp(A, b.x, b.y, b.z), n = b.clone().normalize();
      const pts = [V3(0, 0, 0)]; let p = n.clone().multiplyScalar(r * 0.32);
      pts.push(p.clone());
      for (const c of ctl) { p = p.clone().add(V3(c[0] * r, c[1] * r, c[2] * r)); pts.push(p); }
      mesh(taperTube(new THREE.CatmullRomCurve3(pts), 22, 7, u => lerp(r * w, r * 0.015, Math.pow(u, 0.9)), n, 0.55), X.hair, g);
      locks.push({ g, ph: rand(0, TAU) });
    };
    // the crown: big clumps rising off the circlet and streaming back like they're caught in a wind
    for (let i = 0; i < 17; i++) {
      const u = i / 16, phi = (u - 0.5) * 2.7, sx = Math.sin(phi) * 1.15, th = 0.08 + 0.3 * Math.abs(u - 0.5) * 2 + rand(-0.03, 0.03), len = rand(0.85, 1.2), up = rand(0.8, 1.25);
      lock(th, phi, [[sx * 0.25, 0.6 * up, -0.3], [sx * 0.55, 0.65 * up * len, -1.2 * len], [sx * 0.7, 0.25 * up, -1.3 * len], [sx * 0.5, -0.5, -0.95 * len]], rand(0.42, 0.52));
    }
    // a second layer just under it, sweeping straight back over the sides of the head
    for (let i = 0; i < 10; i++) {
      const u = i / 9, phi = (u < 0.5 ? -1 : 1) * (1.15 + 0.9 * Math.abs(u - 0.5) * 2), sx = Math.sin(phi), th = 0.34 + rand(-0.04, 0.04), len = rand(0.9, 1.15);
      lock(th, phi, [[sx * 0.35, 0.25, -0.45], [sx * 0.6, 0.35, -1.15 * len], [sx * 0.7, -0.1, -1.1 * len], [sx * 0.55, -0.55, -0.6]], rand(0.38, 0.46));
    }
    // the back: a heavy mane pouring down past the shoulders, tips flicking out
    for (let i = 0; i < 14; i++) {
      const u = i / 13, phi = Math.PI + (u - 0.5) * 3.0, sx = Math.sin(phi) * 1.3, th = 0.46 + 0.24 * Math.sin(u * Math.PI) + rand(-0.03, 0.03), len = rand(0.85, 1.2);
      lock(th, phi, [[sx * 0.4, -0.1, -0.6], [sx * 0.75, -0.85 * len, -0.85], [sx * 0.85, -1.3 * len, -0.6], [sx * 0.8, -0.5, 0.05]], rand(0.4, 0.5));
    }
    // the top of the back of the skull, so from behind it is all mane and no bare cap
    for (let i = 0; i < 9; i++) {
      const u = i / 8, phi = Math.PI + (u - 0.5) * 2.2, sx = Math.sin(phi) * 1.2, th = 0.2 + 0.12 * Math.abs(u - 0.5) * 2 + rand(-0.03, 0.03), len = rand(0.9, 1.15);
      lock(th, phi, [[sx * 0.3, 0.3, -0.55], [sx * 0.6, -0.2 * len, -1.0 * len], [sx * 0.75, -0.9 * len, -0.9], [sx * 0.7, -0.6, -0.2]], rand(0.42, 0.5));
    }

    /* ---- the red scarf: two thick wraps round the neck, a small knot, tails falling down the back ---- */
    const ch = J.chest;
    ring(ch, X.scarf, 0.118, 0.042, 0, 0.0, 0.0, Math.PI / 2 + 0.22).scale.set(1.12, 1.02, 1);
    ring(ch, X.scarf, 0.14, 0.046, 0, -0.04, 0.006, Math.PI / 2 + 0.36).scale.set(1.14, 1.04, 1);
    E(ch, X.scarf, 0.055, -0.06, 0.128, 0.036, 0.032, 0.03);
    const tails = [];
    for (const s of [-1, 1]) {
      const g = grp(ch, s * 0.06, -0.03, -0.14);
      const pts = [V3(0, 0, 0), V3(s * 0.04, -0.05, -0.1), V3(s * 0.09, -0.15, -0.19), V3(s * 0.12, -0.3, -0.24)];
      mesh(taperTube(new THREE.CatmullRomCurve3(pts), 16, 8, k => lerp(0.058, 0.045, k), V3(0, 0, 1), 0.26), X.scarf, g);
      tails.push({ g, s, ph: rand(0, TAU) });
    }

    /* the index finger for Star Finger (out of the right fist) */
    const finger = mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.12, 8), X.green, J.handR, 0, -0.17, 0.0); finger.visible = false;
    /* after-image arms for the barrage */
    const ghosts = [];
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, g = grp(J.chest, s * (W + 0.07), -0.08 - (i >> 1) * 0.06, 0.02);
      const a = mesh(capsule(0.07, 0.42, 8), X.ghost, g, 0, 0, 0.25); a.rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.075, 10, 8), X.ghostF, g, 0, 0, 0.52);
      g.visible = false; ghosts.push({ g, s, ph: rand(0, TAU), rz: rand(-0.25, 0.25) });
    }
    hum.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    return { root: hum.root, hum, j: J, M: X.M, kit: 'sp', kind: 'sp', locks, tails, flaps, ghosts, finger, pads, side: 1, aimPitch: 0, idle(t, dt) { SPM.pose(this, 0, t, dt || 1 / 60); } };
  },
  /* the face, drawn on the head texture (512 x 256, face centred at x 128): stern brows angled hard
     toward the nose, sharp pale eyes with small pupils and heavy upper lids, cheekbone and nose lines,
     a firm straight mouth. No blush. */
  face(g, skin) {
    const W = 512, H = 256, cx = 128, ey = 118, ex = 31, my = 163, TAU2 = Math.PI * 2;
    g.clearRect(0, 0, W, H); g.fillStyle = skin; g.fillRect(0, 0, W, H);
    let gr = g.createRadialGradient(cx, 124, 12, cx, 132, 150); gr.addColorStop(0, 'rgba(255,255,255,0.07)'); gr.addColorStop(1, 'rgba(8,16,60,0.28)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(12,20,70,0.2)'; g.beginPath(); g.ellipse(cx, ey - 10, 64, 11, 0, 0, TAU2); g.fill();          // brow ridge shadow
    gr = g.createLinearGradient(0, my + 10, 0, H); gr.addColorStop(0, 'rgba(8,16,60,0)'); gr.addColorStop(1, 'rgba(8,16,60,0.3)'); g.fillStyle = gr; g.fillRect(0, my + 10, W, H);
    for (const s of [-1, 1]) { gr = g.createRadialGradient(cx + s * 66, my + 4, 4, cx + s * 66, my + 4, 34); gr.addColorStop(0, 'rgba(8,16,60,0.26)'); gr.addColorStop(1, 'rgba(8,16,60,0)'); g.fillStyle = gr; g.fillRect(cx + s * 66 - 36, my - 32, 72, 72); } // hollow under the cheekbones
    g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (w, c, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 4) g.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); g.stroke(); };
    for (const s of [-1, 1]) {
      const x = cx + s * ex;
      line(1.5, 'rgba(14,18,60,0.3)', [cx + s * 47, ey + 16, cx + s * 45, ey + 26, cx + s * 38, ey + 34]);              // cheekbone
      line(1.3, 'rgba(14,18,60,0.26)', [cx + s * 13, ey + 34, cx + s * 20, my - 8, cx + s * 19, my - 1]);                // nose to mouth
      // the eye: almond, pale and lit, a small dark pupil, a heavy upper lid with a sharp outer flick
      g.beginPath(); g.moveTo(x - s * 13, ey + 1); g.quadraticCurveTo(x, ey - 8, x + s * 14, ey - 3); g.quadraticCurveTo(x + s * 2, ey + 7, x - s * 13, ey + 1); g.closePath();
      g.fillStyle = '#eefcff'; g.fill();
      g.save(); g.clip(); const ig = g.createRadialGradient(x + s * 0.5, ey - 0.5, 0.5, x + s * 0.5, ey - 0.5, 6); ig.addColorStop(0, '#d8f6ff'); ig.addColorStop(1, '#7fd2f0'); g.fillStyle = ig; g.beginPath(); g.arc(x + s * 0.5, ey - 0.5, 5.2, 0, TAU2); g.fill();
      g.fillStyle = '#13304f'; g.beginPath(); g.arc(x + s * 0.5, ey - 0.5, 2.3, 0, TAU2); g.fill(); g.restore();
      line(3.4, '#0d0a1a', [x - s * 13, ey + 1, x, ey - 8.5, x + s * 14, ey - 3]);
      g.fillStyle = '#0d0a1a'; g.beginPath(); g.moveTo(x + s * 11, ey - 4.5); g.lineTo(x + s * 19, ey - 7); g.lineTo(x + s * 13, ey - 1); g.closePath(); g.fill();
      line(1.2, 'rgba(13,10,26,0.7)', [x - s * 9, ey + 4, x + s * 2, ey + 7.5, x + s * 12, ey + 1]);
      // the brow: thick and angled hard down toward the nose
      g.fillStyle = '#100c1c'; g.beginPath(); g.moveTo(cx + s * 7, ey - 8); g.lineTo(cx + s * 50, ey - 23); g.lineTo(cx + s * 52, ey - 16); g.lineTo(cx + s * 9, ey - 2); g.closePath(); g.fill();
    }
    line(1.6, 'rgba(14,18,60,0.55)', [cx - 3, ey - 15, cx - 3.5, ey - 9, cx - 2.5, ey - 3]); line(1.6, 'rgba(14,18,60,0.55)', [cx + 3, ey - 15, cx + 3.5, ey - 9, cx + 2.5, ey - 3]); // frown crease
    line(1.9, 'rgba(14,18,60,0.55)', [cx + 4, ey + 2, cx + 8, ey + 17, cx + 7, ey + 27]);                                // nose bridge
    line(1.7, 'rgba(14,18,60,0.55)', [cx - 8, ey + 29, cx, ey + 33, cx + 8, ey + 29]);                                   // nostrils
    g.fillStyle = 'rgba(14,18,60,0.18)'; g.beginPath(); g.ellipse(cx + 9, ey + 18, 5, 11, 0, 0, TAU2); g.fill();        // shadow beside the nose
    line(2.8, '#161334', [cx - 17, my + 1, cx, my - 2, cx + 17, my + 1]);                                                // mouth
    line(1.6, '#161334', [cx - 17, my + 1, cx - 19, my + 3, cx - 20, my + 5]); line(1.6, '#161334', [cx + 17, my + 1, cx + 19, my + 3, cx + 20, my + 5]);
    g.fillStyle = 'rgba(14,18,60,0.22)'; g.beginPath(); g.ellipse(cx, my + 8, 11, 3, 0, 0, TAU2); g.fill();               // under the lower lip
    line(1.4, 'rgba(14,18,60,0.4)', [cx - 9, my + 22, cx, my + 25, cx + 9, my + 22]);                                    // chin
  },
  /* poses. act: 0 idle · 1 punch · 2 barrage · 3 finisher · 4 chokehold · 5 calf kick · 6 hammer · 7 inhale · 8 stomp · 9 point (Star Finger) · 10 dash */
  pose(m, act, t, dt) {
    const hum = m.hum; if (!hum) return;
    const s = m.side || 1, mir = P => { if (s > 0) return P; const o = {}; for (const k in P) { const v = P[k], k2 = k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k; o[k2] = [v[0] || 0, -(v[1] || 0), -(v[2] || 0)]; } return o; };
    let P, snap = false;
    const legsF = { hipL: [-0.28, 0, 0.06], kneeL: [0.55], hipR: [-0.06, 0, -0.06], kneeR: [0.28] };
    switch (act) {
      case 1: P = mir(Object.assign({ spine: [0.16, -0.34, 0], head: [-0.05, 0.25, 0], shR: [-1.62, 0, 0.14], elR: [-0.04], shL: [-0.85, 0, -0.32], elL: [-1.8], hipL: [-0.5, 0, 0.05], kneeL: [0.55], hipR: [0.18], kneeR: [0.3] })); break;
      case 2: case 4: {
        snap = true; const ph = t * 46;
        P = Object.assign({ spine: [0.2, Math.sin(ph * 0.5) * 0.12, 0], head: [-0.12, 0, 0], shL: [-1.5 + Math.sin(ph) * 0.25, 0, -0.18], elL: [-0.15 - Math.max(0, Math.cos(ph)) * 1.3], shR: [-1.5 - Math.sin(ph) * 0.25, 0, 0.18], elR: [-0.15 - Math.max(0, -Math.cos(ph)) * 1.3] }, { hipL: [-0.65], kneeL: [0.75], hipR: [0.2], kneeR: [0.3] });
        if (act === 4) { P.shL = [-1.72, 0, -0.06]; P.elL = [-0.12]; P.handL = [0.5, 0, 0]; P.spine = [0.1, 0.18, 0]; }
        break;
      }
      case 3: P = { spine: [0.28, -0.5, 0], head: [-0.1, 0.3, 0], shR: [-1.9, 0, 0.1], elR: [-0.02], shL: [-0.5, 0, -0.5], elL: [-1.6], hipL: [-0.75, 0, 0.05], kneeL: [0.4], hipR: [0.32], kneeR: [0.2] }; break;
      case 5: P = { spine: [-0.12, 0.45, 0.05], head: [0.1, -0.3, 0], hipR: [-1.25, 0, -0.25], kneeR: [0.15], footR: [0.4, 0, 0], hipL: [0.3, 0, 0.05], kneeL: [0.45], shL: [-0.6, 0, 0.55], elL: [-1.0], shR: [-0.35, 0, -0.7], elR: [-1.2] }; break;
      case 6: { const k = m.hk || 0, up = k < 0.55, u = up ? smooth(k / 0.55) : 1 - smooth((k - 0.55) / 0.45);
        P = { spine: [lerp(0.55, -0.2, u), 0, 0], head: [lerp(0.3, -0.25, u), 0, 0], shL: [lerp(-1.0, -2.95, u), 0, -0.28], elL: [lerp(-0.2, -0.35, u)], shR: [lerp(-1.0, -2.95, u), 0, 0.28], elR: [lerp(-0.2, -0.35, u)], hipL: [-0.9], kneeL: [1.0], hipR: [-0.2], kneeR: [0.6] }; snap = true; break; }
      case 7: P = { spine: [-0.38, 0, 0], neck: [-0.15, 0, 0], head: [-0.28, 0, 0], shL: [-0.45, 0, 1.05], elL: [-0.55], shR: [-0.45, 0, -1.05], elR: [-0.55], hipL: [-0.25, 0, 0.12], kneeL: [0.35], hipR: [-0.05, 0, -0.12], kneeR: [0.2] }; break;
      case 8: { snap = true; const ph = t * 36, a = Math.max(0, Math.sin(ph)), b = Math.max(0, -Math.sin(ph));
        P = { spine: [0.32, 0, 0], head: [0.25, 0, 0], shL: [0.15, 0, 0.42], elL: [-0.35], shR: [0.15, 0, -0.42], elR: [-0.35], hipL: [-0.45 - a * 0.75, 0, 0.12], kneeL: [0.45 + a * 0.95], hipR: [-0.45 - b * 0.75, 0, -0.12], kneeR: [0.45 + b * 0.95] }; break; }
      case 9: P = Object.assign({ spine: [0.04, -0.22, 0], head: [-0.05, 0.2, 0], shR: [-1.57 - (m.aimPitch || 0), 0, 0.06], elR: [-0.02], shL: [-0.3, 0, 0.3], elL: [-1.25] }, legsF); break;
      case 10: P = { spine: [0.55, 0, 0], head: [-0.3, 0, 0], shL: [0.6, 0, 0.25], elL: [-0.4], shR: [0.6, 0, -0.25], elR: [-0.4], hipL: [-0.85], kneeL: [1.25], hipR: [-0.2], kneeR: [0.65] }; break;
      default: P = Object.assign({ spine: [0.05, 0, 0], head: [0.06, 0, 0], shL: [-0.35, 0, 0.32], elL: [-1.25, -0.3, 0], shR: [-0.35, 0, -0.32], elR: [-1.25, 0.3, 0] }, legsF);
    }
    // ease from the last pose (snappy ones go straight there)
    const cur = m._pp || (m._pp = {}), k = snap ? 1 : 1 - Math.exp(-16 * (dt || 1 / 60));
    const keys = new Set([...Object.keys(cur), ...Object.keys(P)]);
    for (const key of keys) {
      const a = cur[key] || (cur[key] = [0, 0, 0]), b = P[key] || [0, 0, 0];
      for (let i = 0; i < 3; i++) a[i] = lerp(a[i], b[i] || 0, k);
    }
    hum.resetPose(); hum.set(cur);
    if (act === 0) hum.breathe(t);
    // the pauldrons ride the shoulders and only partly follow the arms
    if (m.pads) for (const P of m.pads) P.g.rotation.set(P.sh.rotation.x * 0.32, 0, P.sh.rotation.z * 0.45);
    // hair, scarf, flaps, after-images, finger
    const fast = act === 2 || act === 4 || act === 8 || act === 10;
    for (const L of m.locks) L.g.rotation.set(Math.sin(t * 1.6 + L.ph) * 0.05 + (fast ? Math.sin(t * 22 + L.ph) * 0.06 : 0) - (act === 10 ? 0.35 : 0), 0, Math.sin(t * 1.1 + L.ph) * 0.04);
    for (const T of m.tails) T.g.rotation.set(Math.sin(t * 3 + T.ph) * 0.18 - (fast ? 0.35 : 0), T.s * Math.sin(t * 2.2 + T.ph) * 0.15, 0);
    const hx = Math.min(cur.hipL ? cur.hipL[0] : 0, cur.hipR ? cur.hipR[0] : 0);
    for (const F of m.flaps) F.g.rotation.x = F.front ? Math.min(0, hx) * 0.75 + Math.sin(t * 2 + 1) * 0.03 : Math.max(0, -hx) * 0.25 + 0.05 + Math.sin(t * 2) * 0.04;
    const gOn = act === 2 || act === 4;
    for (const G of m.ghosts) {
      G.g.visible = gOn && !(act === 4 && G.s > 0);
      if (!G.g.visible) continue;
      const kk = Math.max(0, Math.sin(t * 50 + G.ph));
      G.g.scale.set(1, 1, 0.55 + kk * 0.8); G.g.rotation.set(Math.sin(t * 37 + G.ph) * 0.22, G.s * -0.15 + Math.sin(t * 29 + G.ph) * 0.12, G.rz);
    }
    m.finger.visible = act === 9;
  }
};

/* ======================= status ops for its moves ======================= */
const SPX = {
  /* Knee Surgery leaves the leg wrecked for good: bent the wrong way, swollen, foot splayed */
  distort(e) {
    const h = e.hum; if (!h || e._spLeg) return; e._spLeg = true;
    const k = Math.random() < 0.5 ? 'L' : 'R', s = k === 'L' ? 1 : -1, J = h.j;
    for (const c of J['knee' + k].children) if (c.isMesh) { c.rotation.z += s * 0.55; c.rotation.x += 0.38; c.scale.multiply(V3(1.45, 0.72, 0.85)); c.position.x += s * 0.045; }
    for (const c of J['hip' + k].children) if (c.isMesh) { c.rotation.z -= s * 0.2; c.scale.multiply(V3(1.2, 1.06, 1.28)); }
    J['foot' + k].scale.set(1.5, 0.55, 1.35);
    const km = J['knee' + k].children.find(c => c.isMesh);
    mesh(new THREE.SphereGeometry(h.dim.tr * 1.05, 10, 8), km ? km.material : h.skinMat, J['knee' + k], s * 0.035, -0.02, 0.05).scale.set(1.15, 0.8, 0.9);
    e.speedMul = (e.speedMul || 1) * 0.55;
  },
  nearestOther(e, r, pred) {
    let o = null, bd = r;
    for (const p of Enemies.list) { if (p === e || p.dead || p.remote || p.kd || (pred && !pred(p))) continue; const d = p.pos.distanceTo(e.pos); if (d < bd) { bd = d; o = p; } }
    return o;
  },
  /* someone who can't see Stands just got poked: they swing at whoever is next to them */
  brawlTick(e, x, dt) {
    const h = e.hum, J = h.j, o = x.spFoe;
    if (!o || o.dead || !Enemies.list.includes(o) || o.hp < o.maxHp * 0.3) { x.pt = Math.max(x.pt, x.pd); }
    else if (!e.remote) {
      const dx = o.pos.x - e.pos.x, dz = o.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1e-3;
      e.yaw = Math.atan2(dx, dz);
      if (d > 0.95) { e.pos.x += dx / d * 2.4 * dt; e.pos.z += dz / d * 2.4 * dt; Phys.resolve(e, Phys.boxes()); }
      x.spCd = (x.spCd || 0) - dt;
      if (d < 1.35 && x.spCd <= 0) {
        x.spCd = rand(0.55, 0.95); x.spPunch = 0.3; x.spSide = -(x.spSide || 1);
        ES.hurt(o, rand(6, 10), 'npc'); const k = Sfx.distGain ? Sfx.distGain(o.pos) : 1; if (k > 0.05) Sfx.punch(o.pos);
        o.stun = Math.max(o.stun || 0, 0.25);
      }
      e.place();
    }
    h.resetPose();
    J.shL.rotation.set(-1.25, 0, 0.35); J.elL.rotation.set(-1.95, 0, 0); J.shR.rotation.set(-1.2, 0, -0.35); J.elR.rotation.set(-2.0, 0, 0); J.spine.rotation.x = 0.18;
    if ((x.spPunch -= dt) > 0) { const k = Math.sin((1 - x.spPunch / 0.3) * Math.PI), R0 = x.spSide > 0; (R0 ? J.shR : J.shL).rotation.set(-1.62, 0, (R0 ? -1 : 1) * 0.05); (R0 ? J.elR : J.elL).rotation.set(lerp(-1.95, -0.12, k), 0, 0); J.spine.rotation.y = (R0 ? 1 : -1) * 0.38 * k; }
    h.walk && J.hipL.rotation.set(-0.25, 0, 0.05); J.kneeL.rotation.x = 0.3;
    e.bar.g.visible = true;
  }
};
{
  const _apply = SX.apply;
  SX.apply = function (e, op, g, by) {
    const x = ES.get(e);
    switch (op) {
      case 'spchoke': if (e.dead || x.rag) return; ES.setPose(e, x, P_GRAB, clamp(+g.d || 4, 1, 6)); x.grabBy = 'sp'; return;
      case 'splaunch': {
        if (e.dead || !e.hum) return;
        const v = Array.isArray(g.v) ? v3a(g.v, 40) : V3(0, 6, 0);
        x.dots = x.dots.filter(o => !o.choke);
        if (x.rag && x.pose === P_THROWN) { const R0 = x.rag; R0.sleep = false; for (const k of R0.keys) R0.prev[k] = R0.P[k].clone().addScaledVector(v, -1 / 120); x.pt = 0; }
        else { ES.clearPose(e, x); ES.startRag(e, x, v, P_THROWN); }
        x.thrownBy = by; x.hitSet = new Set([e.id]); x.grabBy = null;
        if (Heist.active && Heist.host && !Heist.solo) Net.pemit('fx', { k: 'erag', e: e.id, v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] });
        return;
      }
      case 'spkneel': if (e.dead || x.rag) return; ES.setPose(e, x, P_SPK, clamp(+g.d || 2.4, 0.5, 4)); return;
      case 'spknee': SPX.distort(e); return;
      case 'spbrawl': {
        const o = Enemies.byId && Enemies.byId.get(g.f | 0); if (!o || o.dead || e.dead || x.rag) return;
        ES.setPose(e, x, P_SPB, 7); x.spFoe = o; x.spCd = rand(0.2, 0.5);
        const ox = ES.get(o); if (!ox.pose && !ox.rag) { ES.setPose(o, ox, P_SPB, 7); ox.spFoe = e; ox.spCd = rand(0.4, 0.8); }
        return;
      }
    }
    return _apply.call(this, e, op, g, by);
  };
  const _after = ES.after;
  ES.after = function (e, x, dt) {
    if (!e.dead && x.pose === P_SPB) { SPX.brawlTick(e, x, dt); return; }
    if (!e.dead && x.pose === P_SPK) { Pose.kneel(e.hum, smooth(clamp(x.pt / 0.18, 0, 1))); e.bar.g.visible = false; return; }
    return _after.call(this, e, x, dt);
  };
}

/* ======================= the kit ======================= */
const SPK = {
  act: 0, actT: 0, side: 1, bar: null, choke: null, knee: null, inh: null, slam: null, ghost: null, finger: null, _mod: false, _lock: false,
  keys: [['M1', 'Punch'], ['1', 'ORA Barrage'], ['2', 'Knee Surgery'], ['3', 'Inhale'], ['4', 'Slam'], ['R', 'Return']],
  ckeys: [['3', 'Star Finger']],
  reset() {
    if (this.inh) this.endInhale(true);
    if (this.choke) this.endChoke();
    this.bar = null; this.knee = null; this.slam = null; this.act = 0; this.actT = 0;
    if (this.ghost) { if (this.ghost.m.root.parent) this.ghost.m.root.parent.remove(this.ghost.m.root); this.ghost = null; }
    if (this.finger) { if (this.finger.mesh.parent) this.finger.mesh.parent.remove(this.finger.mesh); this.finger = null; }
    if (this._lock) { Player.canMove = true; this._lock = false; }
  },
  rows(cd, mode) {
    if (mode === 'battle') return [
      ['M1', 'Punch', cd.spm, 0.45],
      ['1', this.choke ? 'Chokehold' : this.bar ? (this.bar.mode === 'rush' ? 'ORA RUSH' : 'Barrage (let go to finish)') : 'Barrage · hold / double-tap', this.bar || this.choke ? 0 : cd.spb, 12],
      ['2', 'Knee Surgery', cd.spk, 10],
      ['3', this.inh ? `Inhaling · ${Math.max(0, 5 - this.inh.t).toFixed(1)}s` : 'Inhale (hold)', this.inh ? 0 : cd.spi, 9],
      ['4', this.slam ? 'Slam · stomping' : 'Slam', this.slam ? 0 : cd.sps, 22]];
    return [['3', 'Star Finger', cd.spf, 4]];
  },
  busy() { return !!(this.bar || this.choke || this.knee || this.inh || this.slam); },
  battle(dt) {
    const cd = StandCtl.cd;
    if (Input.mouse.l && (cd.spm || 0) <= 0 && !this.busy()) this.punch();
    if (Input.pressed('Digit1')) {
      const B = this.bar;
      if (B && B.mode === 'hold' && B.up != null && B.t < 0.5) this.toRush();
      else if (!B && !this.busy() && (cd.spb || 0) <= 0) this.startBar();
      else if (!B) Sfx.deny();
    }
    if (Input.pressed('Digit2')) { if (!this.busy() && (cd.spk || 0) <= 0) this.startKnee(); else Sfx.deny(); }
    if (Input.pressed('Digit3')) { if (!this.busy() && (cd.spi || 0) <= 0) this.startInhale(); else Sfx.deny(); }
    if (Input.pressed('Digit4')) { if (!this.busy() && (cd.sps || 0) <= 0) this.startSlam(); else Sfx.deny(); }
  },
  tick(dt) {
    if (this.bar) this.tickBar(dt);
    if (this.choke) this.tickChoke(dt);
    if (this.knee) this.tickKnee(dt);
    if (this.inh) this.tickInhale(dt);
    if (this.slam) this.tickSlam(dt);
    StandCtl.act = this.choke ? (this.choke.thrown ? (this.choke.upper ? 3 : 10) : 4) : this.bar ? 2 : this.knee ? this.knee.act : this.inh ? 7 : this.slam ? 8 : this.actT > 0 ? this.act : 0;
  },
  always(dt) {
    if (this.actT > 0) { this.actT -= dt; if (this.actT <= 0) this.act = 0; }
    const sp = this.choke ? 0.0 : this.bar ? (this.bar.mode === 'rush' ? 0.35 : 0.55) : this.inh ? 0.3 : 1;
    if (sp !== 1 || this._mod) { Player.speedMul = sp; this._mod = sp !== 1; }
    if (this.ghost) this.tickGhost(dt);
    if (this.finger) this.tickFinger(dt);
    if (!StandCtl.summoned && (this.bar || this.choke || this.knee || this.inh || this.slam)) this.reset();
    // on the street there's no casing, but Star Finger still works with the Stand put away
    if (!StandCtl.summoned && !SK.casing() && SK.ctl() && typeof OpenWorld !== 'undefined' && Game.mode === OpenWorld && !OpenWorld.car && Input.pressed('Digit3')) {
      if ((StandCtl.cd.spf || 0) <= 0) this.starFinger(); else Sfx.deny();
    }
  },
  casing() { if (Input.pressed('Digit3')) { if ((StandCtl.cd.spf || 0) <= 0) this.starFinger(); else Sfx.deny(); } },
  onDamage(d) { return this.choke && !this.choke.upper ? 0 : d; },
  place(dt) {
    const S = StandCtl, m = S.model; if (!m) return;
    const f = S.fwd(), r = SK.right(f);
    let tp = null, yaw = Math.atan2(f.x, f.z), k = 1 - Math.exp(-16 * dt);
    if (this.slam) { tp = this.slam.p.clone(); yaw = this.slam.yaw; }
    else if (this.knee && this.knee.pos) { tp = this.knee.pos.clone(); yaw = this.knee.yaw; k = 1 - Math.exp(-28 * dt); }
    // fist moves: it floats out in front of you and does the punching itself
    else if (this.choke || this.bar || this.act === 1 || this.act === 3) { const FS = standFrontSpot(Player.pos, f); tp = FS.p; yaw = FS.yaw; k = 1 - Math.exp(-22 * dt); }
    else if (this.inh) { tp = Player.pos.clone().addScaledVector(f, 0.42).addScaledVector(r, 0.62); tp.y += 0.08; }
    if (!tp) { S.place(1 - Math.exp(-10 * dt)); return; }
    m.root.position.lerp(tp, k); m.root.rotation.y = yaw; m.root.scale.setScalar(Math.min(1, 0.01 + S.t * 6));
  },
  pose(m, act, t) {
    const dt = clamp(m._lt != null ? t - m._lt : 1 / 60, 0, 0.1) || 1 / 60; m._lt = t;
    m.side = this.side; if (this.knee) m.hk = this.knee.hk || 0;
    SPM.pose(m, act, t, dt);
  },
  ora(p, size = 0.3) { FX.text(p.clone().add(V3(rand(-0.6, 0.6), rand(0.1, 0.7), rand(-0.3, 0.3))), pick(['ORA', 'ORA', 'ORAORA']), '#ffd36b', size, 0.55); },
  sparks(p, n = 4) { FX.particles(p, n, FX.geo.spark, FX.mat('#ffe7a0', true), 3.5, 0.22, 4); },
  /* ---- M1 ---- */
  punch() {
    StandCtl.cd.spm = 0.42; this.act = 1; this.actT = 0.24; this.side = -this.side;
    Sfx.noise({ type: 'bandpass', freq: 650, sweep: 220, q: 1, gain: 0.32, dur: 0.12 });
    const hits = StandCtl.hitCone(3.3, 0.55, 28, { stun: 0.25, force: 5 });
    for (const e of hits) { Sfx.punch(e.pos); this.sparks(e.chestPos()); }
    if (hits.length) Player.kick -= 0.018;
    StandCtl.noise();
  },
  /* ---- 1: hold for the barrage, double-tap for the rush ---- */
  startBar() {
    this.bar = { mode: 'hold', t: 0, tick: 0, up: null, dur: 3.5 };
    const p = Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(StandCtl.fwd(), 1.8);
    FX.text(p, 'ORA ORA ORA', '#ffd36b', 0.4, 0.9); Sfx.whoosh(); StandCtl.noise();
  },
  toRush() {
    const B = this.bar; B.mode = 'rush'; B.dur = B.t + 2.3; B.up = null;
    FX.text(Player.pos.clone().add(V3(0, 2.2, 0)).addScaledVector(StandCtl.fwd(), 1.8), 'ORA ORA ORA ORA!', '#ffd36b', 0.5, 1.3);
    Sfx.standSummon(); Player.kick -= 0.02;
  },
  coneList(range, dot) {
    const eye = R.camera.position, f = StandCtl.fwd(), out = [];
    for (const e of Enemies.list) {
      if (e.dead || Math.abs(e.pos.y - Player.pos.y) > 1.8) continue;
      const d = e.pos.clone().sub(Player.pos); d.y = 0; const L = d.length();
      if (L > range || (L > 1.1 && d.normalize().dot(f) < dot)) continue;
      if (!losClear(eye, e.chestPos())) continue;
      out.push(e);
    }
    return out;
  },
  tickBar(dt) {
    const B = this.bar; B.t += dt;
    if (B.mode === 'hold' && B.up == null && !Input.held('Digit1')) B.up = B.t;
    if ((B.tick -= dt) <= 0) {
      B.tick = 0.055;
      const hits = StandCtl.hitCone(3.4, 0.42, B.mode === 'rush' ? 4.6 : 4, { stun: 0.4 });
      if (hits.length) { Sfx.punch(hits[0].pos); for (const e of hits) this.sparks(e.chestPos(), 2); Player.kick -= 0.004; }
      else if (Math.random() < 0.45) Sfx.noise({ type: 'bandpass', freq: 600, q: 1, gain: 0.12, dur: 0.06 });
      if (Math.random() < 0.32) this.ora(Player.pos.clone().addScaledVector(StandCtl.fwd(), 1.9).add(V3(0, 1.35, 0)));
    }
    const end = B.mode === 'rush' ? B.t >= B.dur : (B.t >= B.dur || (B.up != null && B.t - B.up > 0.22 && B.t > 0.34));
    if (end) this.finish(B);
  },
  launch(e, f, dmg, k, up = 4) {
    Combat.damageEnemy(e, dmg * Player.dmgMul, { dir: f.clone(), stun: 0.6 });
    if (e.dead || !e.hum) return;
    const v = f.clone().multiplyScalar(k); v.y = up;
    SX.run(e, 'splaunch', { v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] });
    this.sparks(e.chestPos(), 8); Sfx.punch(e.pos);
  },
  finish(B) {
    this.bar = null;
    const f = StandCtl.fwd(); let list = this.coneList(3.5, 0.42);
    StandCtl.cd.spb = B.mode === 'rush' ? 12 : 7;
    if (B.mode === 'rush' && list.length) {
      let best = null, bd = 1e9; for (const e of list) { if (!e.hum || e.remote) continue; const d = xzDist(e.pos, Player.pos); if (d < bd) { bd = d; best = e; } }
      if (best) { list = list.filter(e => e !== best); this.startChoke(best); }
    }
    for (const e of list) this.launch(e, f, 26, 12);
    if (!this.choke) { this.act = 3; this.actT = 0.4; }
    FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(f, 2), 'ORA!', '#ffd36b', 0.55, 0.8);
    Sfx.noise({ type: 'lowpass', freq: 300, gain: 0.4, dur: 0.15 }); Player.kick -= 0.035;
  },
  /* the rush landed: one of them gets held by the neck, punched in the face, tossed up and uppercut away */
  startChoke(e) {
    this.choke = { e, t: 0, punchT: 0, thrown: false, upper: false, throwT: 0 };
    SX.run(e, 'spchoke', { d: 4 });
    Player.canMove = false; this._lock = true; Player.vel.x = 0; Player.vel.z = 0;
    FX.text(e.headPos().add(V3(0, 0.45, 0)), 'GOT YOU', '#ffd36b', 0.36, 0.9); S9.creak();
  },
  endChoke() { this.choke = null; if (this._lock) { Player.canMove = true; this._lock = false; } StandCtl.cd.spb = 12; },
  tickChoke(dt) {
    const C = this.choke, e = C.e, f = StandCtl.fwd(); C.t += dt;
    if (!C.thrown) {
      if (e.dead) { this.endChoke(); return; }
      const x = ES.get(e), m = StandCtl.model, base = m ? m.root.position : Player.pos;
      x.hold = { p: V3(base.x + f.x * 0.9, Player.pos.y + 0.32, base.z + f.z * 0.9), yaw: Math.atan2(-f.x, -f.z), at: SK.t };
      if (C.t > 0.3 && (C.punchT -= dt) <= 0) {
        C.punchT = 0.05;
        Combat.damageEnemy(e, 2.2 * Player.dmgMul, { dir: f.clone() });
        const hp = e.headPos(); this.sparks(hp, 2); if (Math.random() < 0.5) Sfx.punch(e.pos);
        if (Math.random() < 0.3) this.ora(hp, 0.26);
        if (Math.random() < 0.2) FX.blood && FX.blood(hp, f.clone());
      }
      if (C.t >= 1.85 && !e.dead) {
        C.thrown = true; C.throwT = C.t;
        const v = f.clone().multiplyScalar(1.2); v.y = 8.5;
        SX.run(e, 'splaunch', { v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] });
        Sfx.whoosh(); FX.text(e.headPos().add(V3(0, 0.4, 0)), 'UP YOU GO', '#ffd36b', 0.3, 0.8);
      }
      return;
    }
    if (!C.upper && C.t >= C.throwT + 0.5) {
      C.upper = true;
      Combat.damageEnemy(e, 45 * Player.dmgMul, { dir: f.clone() });
      if (!e.dead) { const v = f.clone().multiplyScalar(17); v.y = 7.5; SX.run(e, 'splaunch', { v: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] }); }
      const p = e.chestPos ? e.chestPos() : e.pos.clone();
      FX.ring(p, '#ffd36b', 2.2, 0.4); this.sparks(p, 16); FX.text(p.clone().add(V3(0, 0.6, 0)), 'ORAAA!', '#ffd36b', 0.6, 1.0);
      Sfx.punch(e.pos); Sfx.noise({ type: 'lowpass', freq: 220, gain: 0.5, dur: 0.22 }); Player.kick -= 0.06;
    }
    if (C.upper && C.t > C.throwT + 0.95) this.endChoke();
  },
  /* ---- 2: Knee Surgery. Behind them for a calf kick, then in front for a double-fist hammer on the knee ---- */
  startKnee() {
    const e = SK.front(9, 0.55, o => !!o.hum);
    if (!e) { StandCtl.cd.spk = 1.5; this.act = 10; this.actT = 0.3; Sfx.whoosh(); return; }
    const m = StandCtl.model;
    this.knee = { e, t: 0, act: 10, hk: 0, from: m ? m.root.position.clone() : Player.pos.clone(), pos: null, yaw: 0, hit1: false, hit2: false };
    StandCtl.cd.spk = 10; Sfx.whoosh(); StandCtl.noise();
  },
  tickKnee(dt) {
    const K = this.knee, e = K.e; K.t += dt;
    if (e.dead && !K.hit2) { this.knee = null; return; }
    const ef = V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)), er = SK.right(ef);
    const behind = e.pos.clone().addScaledVector(ef, -0.78).addScaledVector(er, 0.18), front = e.pos.clone().addScaledVector(ef, 0.82);
    behind.y = front.y = e.pos.y + 0.05;
    const face = p => Math.atan2(e.pos.x - p.x, e.pos.z - p.z), t = K.t;
    if (t < 0.26) { const k = smooth(t / 0.26); K.pos = K.from.clone().lerp(behind, k); K.pos.y += Math.sin(k * Math.PI) * 0.3; K.yaw = face(K.pos); K.act = 10; }
    else if (t < 0.55) {
      K.pos = behind; K.yaw = face(behind); K.act = 5;
      if (!K.hit1 && t > 0.36) {
        K.hit1 = true; Combat.damageEnemy(e, 22 * Player.dmgMul, { dir: ef.clone() });
        if (!e.dead) SX.run(e, 'spkneel', { d: 2.6 });
        const p = e.pos.clone().add(V3(0, 0.4, 0)); this.sparks(p, 8); Sfx.punch(e.pos);
        FX.text(p.clone().add(V3(0, 0.5, 0)), 'CRACK', '#ffd36b', 0.36, 0.8); Player.kick -= 0.02;
      }
    }
    else if (t < 0.8) { const k = smooth((t - 0.55) / 0.25); K.pos = behind.clone().lerp(front, k).addScaledVector(er, Math.sin(k * Math.PI) * 0.7); K.yaw = face(K.pos); K.act = 10; }
    else if (t < 1.25) {
      K.pos = front; K.yaw = face(front); K.act = 6; K.hk = clamp((t - 0.8) / 0.4, 0, 1);
      if (!K.hit2 && t > 1.02) {
        K.hit2 = true; Combat.damageEnemy(e, 30 * Player.dmgMul, { dir: ef.clone().negate() });
        if (!e.dead) SX.run(e, 'spknee', {});
        const p = e.pos.clone().add(V3(0, 0.45, 0)); this.sparks(p, 12); FX.ring(e.pos, '#ffd36b', 1.2, 0.35); Sfx.punch(e.pos);
        Sfx.noise({ type: 'bandpass', freq: 1800, q: 3, gain: 0.25, dur: 0.12 });
        FX.text(p.clone().add(V3(0, 0.6, 0)), 'KNEE SURGERY', '#ffd36b', 0.4, 1.1); Player.kick -= 0.03;
      }
    }
    else if (t < 1.5) { const S = StandCtl, f = S.fwd(), back = Player.pos.clone().addScaledVector(SK.right(f), 0.62).addScaledVector(f, -0.45); back.y += 0.2; K.pos = front.clone().lerp(back, smooth((t - 1.25) / 0.25)); K.yaw = Math.atan2(f.x, f.z); K.act = 10; }
    else this.knee = null;
  },
  /* ---- 3: Inhale. A hollow cone of wind in front of it pulls everyone in (and tugs at cars) ---- */
  windTex() {
    if (this._wt) return this._wt;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const x = Math.random() * 128, y = Math.random() * 256, L = 30 + Math.random() * 70; const gr = g.createLinearGradient(x, y, x + 18, y + L); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr; g.lineWidth = 2 + Math.random() * 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + L * 0.5, x + 18, y + L); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return (this._wt = t);
  },
  startInhale() {
    const H = 9, g = new THREE.Group();
    const shell = new THREE.ConeGeometry(3.1, H, 36, 1, true); shell.translate(0, -H / 2, 0);
    const m1 = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    const tex = this.windTex().clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1);
    const m2 = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ map: tex, color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m2.scale.setScalar(0.92);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.05, 6, 48), new THREE.MeshBasicMaterial({ color: '#e8f2ff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); rim.position.y = -H; rim.rotation.x = Math.PI / 2;
    g.add(m1, m2, rim); R.scene.add(g);
    this.inh = { t: 0, g, m1, m2, tex, rim, dustT: 0, sndT: 0 };
    StandCtl.cd.spi = 0.5; Sfx.noise({ type: 'lowpass', freq: 500, sweep: 200, gain: 0.25, dur: 0.6 });
  },
  endInhale(silent) {
    const I = this.inh; if (!I) return; this.inh = null;
    if (I.g.parent) I.g.parent.remove(I.g);
    I.tex.dispose(); for (const o of [I.m1, I.m2, I.rim]) o.material.dispose(); I.m1.geometry.dispose(); I.rim.geometry.dispose();
    StandCtl.cd.spi = 9; if (!silent) S9.pop();
  },
  tickInhale(dt) {
    const I = this.inh; I.t += dt;
    if ((I.t > 0.25 && !Input.held('Digit3')) || I.t >= 5) { this.endInhale(); return; }
    const m = StandCtl.model; if (!m) { this.endInhale(true); return; }
    const f = StandCtl.fwd(), mouth = m.j.head.getWorldPosition(V3()).add(V3(0, 0.08, 0)).addScaledVector(f, 0.12);
    const grow = Math.min(1, I.t * 5);
    I.g.position.copy(mouth); I.g.rotation.set(0, Math.atan2(f.x, f.z), 0); I.g.rotateX(-Math.PI / 2 + 0.1); I.g.scale.set(grow, grow, grow);
    I.tex.offset.y -= dt * 2.4; I.tex.offset.x += dt * 0.5;
    I.m2.material.opacity = 0.45 + Math.sin(I.t * 20) * 0.1;
    const grnd = V3(mouth.x, Player.pos.y, mouth.z), tgt = grnd.clone().addScaledVector(f, 0.9);
    for (const e of Enemies.list) {
      if (e.dead || e.remote || e.kd || (e.sx && e.sx.rag)) continue;
      const v = e.pos.clone().sub(grnd); v.y = 0; const along = v.dot(f); if (along < 0.2 || along > 9.5) continue;
      const lat = Math.sqrt(Math.max(0, v.lengthSq() - along * along)); if (lat > along * 0.34 + 0.7) continue;
      if (Math.abs(e.pos.y - Player.pos.y) > 2.2) continue;
      const to = tgt.clone().sub(e.pos); to.y = 0; const d = to.length(); if (d < 0.25) { e.stun = Math.max(e.stun || 0, 0.35); continue; }
      const step = Math.min(d - 0.2, (9.5 - along * 0.5) * dt);
      e.pos.addScaledVector(to.normalize(), step); e.vel && e.vel.set(0, 0, 0); e.stun = Math.max(e.stun || 0, 0.35);
      e.yaw = Math.atan2(-f.x, -f.z);
      Phys.resolve(e, Phys.boxes()); e.place();
      if (Math.random() < dt * 6) FX.particles(e.chestPos(), 1, FX.geo.drop, FX.mat('#e4eeff', true), 1.2, 0.3, 0);
    }
    // cars feel it too (only a little)
    if (typeof Traffic !== 'undefined' && Traffic.cars) for (const c of Traffic.cars) {
      if (c.disposed || (typeof OpenWorld !== 'undefined' && OpenWorld.car === c)) continue;
      const v = c.pos.clone().sub(grnd); v.y = 0; const along = v.dot(f); if (along < 1 || along > 14) continue;
      const lat = Math.sqrt(Math.max(0, v.lengthSq() - along * along)); if (lat > along * 0.34 + 1.4) continue;
      const pull = V3(-v.x, 0, -v.z).normalize().multiplyScalar(0.9 * dt * (1 - along / 16));
      c.pos.add(pull); if (c.vel) c.vel.addScaledVector(pull, 3);
    }
    if ((I.dustT -= dt) <= 0) {
      I.dustT = 0.04;
      const a = rand(0, TAU), along = rand(3, 8.5), rr = along * 0.32 * Math.sqrt(Math.random()), r = SK.right(f);
      const p = grnd.clone().addScaledVector(f, along).addScaledVector(r, Math.cos(a) * rr).add(V3(0, 0.2 + Math.abs(Math.sin(a)) * rr * 0.6, 0));
      const dm = new THREE.Mesh(FX.geo.drop, FX.mat(Math.random() < 0.5 ? '#d9cfb8' : '#eef4ff', true)); dm.position.copy(p); dm.scale.setScalar(rand(0.8, 1.6));
      FX.add(dm, 0.7, (o, dt2) => { const to = mouth.clone().sub(dm.position), d = to.length(); if (d < 0.2) { o.t = o.life; return; } dm.position.addScaledVector(to.normalize(), Math.min(d, dt2 * (6 + o.t * 14))); });
    }
    if ((I.sndT -= dt) <= 0) { I.sndT = 0.32; Sfx.noise({ type: 'bandpass', freq: rand(300, 520), q: 0.8, gain: 0.14, dur: 0.38 }); }
  },
  /* ---- 4: Slam. It stays where it is and kicks the floor; the pressure goes off under people's feet ---- */
  startSlam() {
    const S = StandCtl, m = S.model, f = S.fwd();
    const p = m ? m.root.position.clone() : Player.pos.clone().addScaledVector(f, 1);
    p.y = floorUnder(p.clone().add(V3(0, 0.8, 0))) + 0.05;
    this.slam = { t: 0, p, yaw: Math.atan2(f.x, f.z), r: 0, hit: new Set(), stompT: 0, c: p.clone() };
    StandCtl.cd.sps = 22;
    FX.text(p.clone().add(V3(0, 2.3, 0)), 'ORA ORA ORA ORA', '#ffd36b', 0.36, 1.2); StandCtl.noise();
  },
  tickSlam(dt) {
    const S = this.slam; S.t += dt;
    if (S.t < 1.7 && (S.stompT -= dt) <= 0) {
      S.stompT = 0.06;
      const q = S.p.clone().add(V3(rand(-0.25, 0.25), 0.02, rand(-0.25, 0.25)));
      FX.particles(q, 2, FX.geo.chunk, FX.mat('#8a8276'), 2.2, 0.35, 9.8);
      if (Math.random() < 0.35) FX.ring(q, '#d8c8a8', 0.6, 0.25);
      const near = xzDist(Player.pos, S.p); if (near < 18 && Math.random() < 0.5) Sfx.noise({ type: 'lowpass', freq: 160, gain: 0.25 * clamp(1 - near / 18, 0.2, 1), dur: 0.07 });
      if (near < 12) Player.kick -= 0.002;
    }
    if (S.t > 0.45) {
      S.r = Math.min(15, (S.t - 0.45) * 12);
      for (const e of Enemies.list) {
        if (e.dead || S.hit.has(e.id) || Math.abs(e.pos.y - S.p.y) > 2) continue;
        if (xzDist(e.pos, S.p) > S.r) continue;
        S.hit.add(e.id);
        const fp = e.pos.clone(); fp.y = floorUnder(fp.clone().add(V3(0, 0.5, 0)));
        FX.particles(fp.clone().add(V3(0, 0.1, 0)), 16, FX.geo.chunk, FX.mat('#7d7468'), 6, 0.8, 9.8); FX.puff(fp.clone().add(V3(0, 0.3, 0)), '#a89c88', 1.3, 0.7); FX.ring(fp, '#ffd36b', 1.4, 0.4);
        if (typeof FX9 !== 'undefined' && FX9.crater) FX9.crater(fp);
        const dir = e.pos.clone().sub(Player.pos); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.copy(StandCtl.fwd()); dir.normalize();
        this.launch(e, dir, 30, 7, 6.5);
        FX.text(fp.clone().add(V3(0, 1.6, 0)), 'DOOM', '#ffd36b', 0.34, 0.8);
      }
    }
    if (S.t > 0.45 + 15 / 12) this.slam = null;
  },
  /* ---- Star Finger (casing, and on the street with the Stand away) ---- */
  showGhost() {
    if (this.ghost) { this.ghost.t = 0.12; return this.ghost; }
    const m = makeStand('sp', StandCtl.skin); m.root.scale.setScalar(0.01); R.scene.add(m.root);
    return (this.ghost = { m, t: 0, aim: null });
  },
  tickGhost(dt) {
    const G = this.ghost; G.t += dt;
    const f = StandCtl.fwd(), r = SK.right(f), m = G.m;
    const tp = Player.pos.clone().addScaledVector(r, 0.55).addScaledVector(f, 0.1); tp.y += 0.12;
    m.root.position.copy(tp);
    const aim = G.aim || tp.clone().addScaledVector(f, 5);
    m.root.rotation.y = Math.atan2(aim.x - tp.x, aim.z - tp.z);
    const sh = m.j.shR.getWorldPosition(V3()), dv = aim.clone().sub(sh); m.aimPitch = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
    m.root.scale.setScalar(G.t < 0.12 ? Math.max(0.01, G.t / 0.12) : G.t > 0.95 ? Math.max(0.01, 1 - (G.t - 0.95) / 0.2) : 1);
    SPM.pose(m, 9, SK.t, dt);
    if (G.t > 1.15) { if (m.root.parent) m.root.parent.remove(m.root); this.ghost = null; }
  },
  starFinger() {
    StandCtl.cd.spf = 4;
    const eye = R.camera.position.clone(), f = Player.forward(), maxD = 18;
    const r = Combat.raycast(eye, f, maxD);
    let best = { t: r.point ? Math.min(maxD, eye.distanceTo(r.point)) : maxD, kind: null };
    const W = World.cur;
    if (Heist.active && W && W.cams) for (const c of W.cams) {
      if (Stealth.camOff(c)) continue;
      const cp = c.head.getWorldPosition(V3()), v = cp.clone().sub(eye), t = v.dot(f);
      if (t < 0.3 || t > best.t + 0.4 || v.lengthSq() - t * t > 0.38 * 0.38) continue;
      best = { t, kind: 'cam', c, p: cp };
    }
    for (const g of r.glass || []) { const t = rayBox(eye, f, g.box, maxD); if (t < best.t) best = { t, kind: 'glass', g, p: eye.clone().addScaledVector(f, t) }; }
    if (!best.kind && r.enemy) best = { t: eye.distanceTo(r.point), kind: 'enemy', e: r.enemy, p: r.point.clone() };
    if (!best.kind && SK.civs().length) { const c = SK.civOnRay(eye, f, best.t); if (c) best = { kind: 'civ', c, p: c.headPos ? c.headPos() : c.pos.clone().add(V3(0, 1.5, 0)) }; }
    const end = best.p || eye.clone().addScaledVector(f, best.t);
    const G = this.showGhost(); G.aim = end.clone();
    const geo = new THREE.CylinderGeometry(0.018, 0.024, 1, 8); geo.translate(0, 0.5, 0);
    const fm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#7262d2', emissive: '#4a3aa8', emissiveIntensity: 0.5, roughness: 0.4 }));
    const nail = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), new THREE.MeshStandardMaterial({ color: '#2f5d3c', roughness: 0.4 })); nail.position.y = 1; fm.add(nail);
    fm.visible = false; R.scene.add(fm);
    this.finger = { t: 0, end, best, mesh: fm, nail, done: false };
    FX.text(Player.pos.clone().add(V3(0, 2.0, 0)).addScaledVector(StandCtl.fwd(), 1.5), 'STAR FINGER!', '#c9bfff', 0.34, 0.9);
    Sfx.whoosh(); Sfx.tone({ freq: 900, to: 2400, type: 'triangle', gain: 0.05, dur: 0.12, delay: 0.06 });
  },
  tickFinger(dt) {
    const F = this.finger; F.t += dt;
    const G = this.ghost, hand = G && F.t > 0.1 ? G.m.j.handR.getWorldPosition(V3()) : null;
    const ext = F.t < 0.14 ? 0 : F.t < 0.26 ? (F.t - 0.14) / 0.12 : F.t < 0.42 ? 1 : Math.max(0, 1 - (F.t - 0.42) / 0.16);
    if (hand && ext > 0.001) {
      const dir = F.end.clone().sub(hand), L = dir.length() * ext; dir.normalize();
      F.mesh.visible = true; F.mesh.position.copy(hand); F.mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); F.mesh.scale.set(1, Math.max(0.01, L), 1); F.nail.scale.set(1, 1 / Math.max(0.01, L), 1);
    } else F.mesh.visible = false;
    if (!F.done && F.t >= 0.26) { F.done = true; this.fingerHit(F.best, F.end); }
    if (F.t > 0.62) { if (F.mesh.parent) F.mesh.parent.remove(F.mesh); F.mesh.geometry.dispose(); this.finger = null; }
  },
  fingerHit(b, end) {
    if (b.kind === 'cam') {
      Stealth.killCam(b.c.i, true);
      FX.particles(b.p, 14, FX.geo.spark, FX.mat('#bfe8ff', true), 4, 0.4, 6); FX.puff(b.p, '#555', 0.4, 0.5);
      Sfx.noise({ type: 'highpass', freq: 3200, gain: 0.12, dur: 0.25 }); FX.text(b.p.clone().add(V3(0, 0.35, 0)), 'BZZT', '#bfe8ff', 0.26, 0.8);
      UI.toast('Star Finger went straight through the camera. It stays down.', 'gold', 2400);
    } else if (b.kind === 'glass') this.quietGlass(b.g.i);
    else if (b.kind === 'enemy') this.poke(b.e, end);
    else if (b.kind === 'civ') {
      const c = b.c; FX.text(b.p.clone().add(V3(0, 0.45, 0)), '!?', '#ff6b5c', 0.36, 1.1);
      SX.distract(c.pos.clone(), 10, 6); UI.toast("They yelp and look around. Nobody can see what poked them.", '', 2200);
    } else FX.particles(end, 5, FX.geo.chunk, FX.mat('#9a9a9a'), 2, 0.4, 9.8);
  },
  /* glass bursts; Star Platinum snatches every shard out of the air before it can hit the floor */
  quietGlass(i) {
    const W = World.cur, g = W && W.glass && W.glass[i]; if (!g || !g.alive) return;
    const c = g.center.clone(), _sh = FX.shards, _gl = Sfx.glass;
    FX.shards = () => { }; Sfx.glass = () => { };
    try {
      if (Heist.active) { Heist._quietGlass = true; try { Heist.breakGlass(i, true, false); } finally { Heist._quietGlass = false; } }
      else Game.breakGlass(i, true);
    } finally { FX.shards = _sh; Sfx.glass = _gl; }
    const hand = () => this.ghost ? this.ghost.m.j.handR.getWorldPosition(V3()) : Player.pos.clone().add(V3(0, 1.3, 0));
    const mat = new THREE.MeshStandardMaterial({ color: '#d6eeff', transparent: true, opacity: 0.85, roughness: 0.1, metalness: 0.2, emissive: '#2a4a66', emissiveIntensity: 0.6 });
    const geo = new THREE.TetrahedronGeometry(0.045);
    for (let k = 0; k < 22; k++) {
      const m = new THREE.Mesh(geo, mat); m.position.copy(c).add(V3(rand(-0.45, 0.45), rand(-0.3, 0.35), rand(-0.45, 0.45)));
      const v = V3(rand(-1.6, 1.6), rand(0.3, 1.8), rand(-1.6, 1.6)), hang = rand(0.06, 0.2);
      FX.add(m, 0.85, (o, dt) => {
        if (o.t < hang) m.position.addScaledVector(v, dt);
        else { if (!m.userData.from) m.userData.from = m.position.clone(); const k2 = smooth(clamp((o.t - hang) / 0.4, 0, 1)); m.position.lerpVectors(m.userData.from, hand(), k2); m.scale.setScalar(1 - k2 * 0.6); }
        m.rotation.x += dt * 14; m.rotation.y += dt * 9;
      });
    }
    Sfx.tone({ freq: 2600, to: 3400, type: 'triangle', gain: 0.03, dur: 0.12 }); setTimeout(() => Sfx.tone({ freq: 3100, to: 3600, type: 'sine', gain: 0.02, dur: 0.1 }), 380);
    FX.text(c.clone().add(V3(0, 0.45, 0)), 'CAUGHT', '#d6eeff', 0.26, 0.8);
    UI.toast('The glass gave way and Star Platinum caught every shard. Nobody heard a thing.', 'gold', 2600);
  },
  /* a light poke: they can't see Stands, so they blame whoever is standing next to them */
  poke(e, p) {
    // nobody saw anything: no crime, no witnesses, just a sore spot and someone to blame
    Combat.damageEnemy(e, 3, { dir: Player.forward(), stun: 0.3, byMe: false });
    FX.particles(p, 4, FX.geo.spark, FX.mat('#c9bfff', true), 2, 0.2, 4);
    if (e.dead) return;
    const SL = typeof StreetLife !== 'undefined' ? StreetLife : null;
    if (e.ow === 'ped' && SL) {
      const o = SPX.nearestOther(e, 7, q => q.ow === 'ped' && !q.clerk);
      SL.init && SL.init(e);
      if (!o) { SL.say(e, pick(['Ow! Who did that?!', 'Eh! Something wen poke me!', 'Ho, what was that?!']), 'argue', 2.2); return; }
      SL.init && SL.init(o); SL.release(e); SL.release(o); e.partner = o; o.partner = e;
      SL.say(e, pick(['You wen poke me?!', 'Eh! You like beef?!', 'Try do that again!']), 'argue', 2.2);
      OpenWorld.later(0.9, () => { if (!o.dead && !o.kd) SL.say(o, pick(["Wasn't me, brah!", 'I never touch you!', 'You crazy?!']), 'argue', 2); });
      SL.startFight(e, o);
      UI.toast("They can't see Stands. They're blaming the person next to them.", '', 2400);
      return;
    }
    const o = SPX.nearestOther(e, 9, q => !!q.hum && q.ow !== 'ped');
    if (SL && e.root) SL.say(e, o ? pick(['Hey! What was that for?!', 'You wanna go?!', 'Did you just hit me?!']) : 'Who did that?!', 'argue', 2.2);
    else FX.text(e.headPos().add(V3(0, 0.45, 0)), '!?', '#ff6b5c', 0.38, 1.1);
    if (o) { SX.run(e, 'spbrawl', { f: o.id }); SX.distract && SX.distract(e.pos.clone(), 12, 6); UI.toast("They can't see Stands. Now they're fighting each other.", '', 2400); }
  },
  /* ---- first person: your own hands. Star Platinum does the punching out in front of you ---- */
  vm(dt) { const S = StandCtl; standOwnHands(S.vm, S.act !== 0, S.act, S.t); }
};

/* plug Star Platinum in */
Object.assign(KITS, { sp: SPK });
{
  const _ms = makeStand;
  makeStand = function (standId, skinId) { const f = STANDS[standId] && STANDS[standId].feat; if (f === 'sp9') return SPM.model(standId, skinId); return _ms(standId, skinId); };
  const _clear = SK.clear;
  SK.clear = function () { SPK.reset(); return _clear.call(this); };
  const _des = StandCtl.desummon;
  StandCtl.desummon = function (silent) { if (this.summoned) { if (SPK.inh) SPK.endInhale(true); if (SPK.choke) SPK.endChoke(); SPK.bar = null; SPK.knee = null; SPK.slam = null; } return _des.call(this, silent); };
  const _tag = SK.tag;
  SK.tag = function () {
    let s = '';
    if (StandCtl.summoned && StandCtl.id === 'sp') {
      if (SPK.bar) s = SPK.bar.mode === 'rush' ? 'ORA RUSH · can\'t be cancelled' : 'ORA BARRAGE · let go of 1 to finish';
      else if (SPK.choke) s = SPK.choke.upper ? '' : 'CHOKEHOLD · you can\'t be hurt';
      else if (SPK.inh) s = `INHALE · ${Math.max(0, 5 - SPK.inh.t).toFixed(1)}s · let go of 3 to stop`;
      else if (SPK.slam) s = 'SLAM · it stays put, you can move';
    }
    if (!s) return _tag.call(this);
    const el = this.ui().tag;
    if ($('#hud').hidden) { el.style.display = 'none'; return; }
    el.style.display = 'block'; if (el.textContent !== s) el.textContent = s;
  };
}

/* =========================================================
   Josuke and Crazy Diamond (Darby's vault): arrow crafting
   ========================================================= */
HAIR_EXTRA.JosukePomp = (add, r) => {
  add(hairCap(r * 1.06, hl(0.3, 0.52, 0.66), (a, th) => 0.04 * Math.cos(th)));
  const q = add(capsule(r * 0.42, r * 0.95, 16), 0, r * 0.88, r * 0.72); q.rotation.set(-0.35, 0, Math.PI / 2); q.scale.set(1, 1, 1.35);
  const q2 = add(capsule(r * 0.38, r * 0.85, 14), 0, r * 1.02, r * 0.26); q2.rotation.set(-0.15, 0, Math.PI / 2);
  const q3 = add(capsule(r * 0.3, r * 0.72, 12), 0, r * 0.98, -r * 0.2); q3.rotation.set(0.1, 0, Math.PI / 2);
  const tip = add(new THREE.SphereGeometry(r * 0.42, 18, 12), 0, r * 0.8, r * 1.12); tip.scale.set(1.3, 0.95, 1.15);
  for (const s of [-1, 1]) { const sd = add(new THREE.SphereGeometry(r * 0.5, 14, 10), s * r * 0.72, r * 0.45, -r * 0.15); sd.scale.set(0.45, 0.9, 1.25); }
};
const JO = {
  yaw: Math.atan2(-1.45, 0.95),
  josuke() {
    const ct = CLOTH_T * 3.2;
    const hum = new Humanoid({
      skin: '#e5b994', body: 'm', hiFace: true, height: 1.07, bulk: 1.06, arm: 1.06, hair: 'JosukePomp', hairColor: '#1b1722',
      face: { eyes: 'Sharp', eyeColor: '#4a3a6a', mouth: 'Neutral', hairColor: '#1b1722', browColor: '#1b1722', brow: 1.4, facial: 'None' },
      outfit: [
        { type: 'top', color: '#f0c93a', sleeves: 'long', collar: 'crew' },
        { type: 'pants', color: '#1e2442', baggy: 0.035 },
        { type: 'shoes', style: 'dress', color: '#6a3f9a', sole: '#1a1220' },
        { type: 'top', color: '#1e2442', open: 0.42, sleeves: 'long', collar: 'turtle', t: ct, rough: 0.75 }
      ]
    });
    const J = hum.j, d = hum.dim, coat = MAT.std('#1e2442', 0.75, 0, { side: THREE.DoubleSide }), gold = MAT.std('#e8c050', 0.3, 0.85);
    // the long tail of the gakuran, open at the front
    const tail = mesh(new THREE.CylinderGeometry(d.pw * 0.6, d.pw * 0.8, 0.55, 28, 1, true, 0.5, TAU - 1.0), coat, J.hips, 0, -0.2, 0); tail.scale.z = 0.82;
    // gold badges on the collar: a heart on one side, a peace sign on the other
    const hp = onTorso(hum, 0.075, 0.9, 'top', 0.014, ct); heart(J.spine, gold, hp.x, hp.y, hp.z, 0.024);
    const pp = onTorso(hum, -0.075, 0.9, 'top', 0.012, ct), pg = grp(J.spine, pp.x, pp.y, pp.z);
    mesh(new THREE.TorusGeometry(0.019, 0.0035, 6, 18), gold, pg);
    mesh(new THREE.BoxGeometry(0.0035, 0.036, 0.004), gold, pg);
    for (const s of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(0.0035, 0.02, 0.004), gold, pg, s * 0.0065, -0.008, 0); l.rotation.z = s * 0.8; }
    // gold buttons down the coat edge
    for (let i = 0; i < 4; i++) { const b = onTorso(hum, 0.1, 0.78 - i * 0.14, 'top', 0.006, ct); mesh(new THREE.SphereGeometry(0.009, 8, 6), gold, J.spine, b.x, b.y, b.z); }
    const tag = makeSprite('Josuke', { size: 52, color: '#ffffff', stroke: '#000000', height: 0.06 });
    tag.position.set(0, hum.headR * 3.5, 0); J.head.add(tag); hum.tag = tag;
    hum.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return hum;
  },
  /* Crazy Diamond: pink, with light-blue armour plates, hearts, a helmet with a mouth guard and tubes down the back */
  cdModel() {
    const pink = MAT.std('#eba2b0', 0.42, 0.05, { emissive: '#eba2b0', emissiveIntensity: 0.12 });
    const teal = MAT.std('#80cbe8', 0.3, 0.35, { emissive: '#4fa3c8', emissiveIntensity: 0.12 }), tealD = MAT.std('#4f9cc0', 0.35, 0.35);
    const heartM = MAT.std('#ff5c8a', 0.35, 0.1, { emissive: '#ff3b7a', emissiveIntensity: 0.3 }), tube = MAT.std('#d07f98', 0.5, 0.1);
    const hum = new Humanoid({
      skin: '#eba2b0', skinMat: pink, shirtMat: pink, pantsMat: pink, shoeMat: teal, gloveMat: pink, body: 'm', height: 1.1, bulk: 1.25, arm: 1.4, leg: 1.1, muscle: true, sleeves: 'none', hair: 'Bald', chestW: 1.05,
      face: { skin: '#eba2b0', eyes: 'Fierce', eyeColor: '#58e1ff', mouth: 'Neutral', glow: true, lipLine: '#7a3a4a' },
      headMat: tex => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12, roughness: 0.42 })
    });
    const J = hum.j, d = hum.dim, r = hum.headR, A = hum.accGroup;
    mesh(hairCap(r * 1.08, hl(0.2, 0.5, 0.64)), teal, A);
    const crest = mesh(new THREE.TorusGeometry(r * 1.1, r * 0.1, 6, 26, Math.PI), tealD, A, 0, 0, -r * 0.05); crest.rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) { mesh(roundedBox(r * 0.26, r * 0.72, r * 0.62, r * 0.1), teal, A, s * r * 0.86, -r * 0.02, r * 0.12); mesh(new THREE.SphereGeometry(r * 0.12, 10, 8), heartM, A, s * r * 1.0, r * 0.05, r * 0.15); }
    mesh(roundedBox(r * 0.95, r * 0.34, r * 0.34, r * 0.13), teal, A, 0, -r * 0.38, r * 0.8);
    for (let i = -2; i <= 2; i++) mesh(new THREE.BoxGeometry(r * 0.04, r * 0.22, r * 0.05), tealD, A, i * r * 0.15, -r * 0.38, r * 0.98);
    const brow = mesh(new THREE.TorusGeometry(r * 1.06, r * 0.07, 6, 26, Math.PI * 0.8), teal, A, 0, r * 0.34, 0); brow.rotation.set(Math.PI / 2 + 0.15, 0, Math.PI * 0.1 + Math.PI);
    for (const s of [-1, 1]) cordThrough(J.chest, [V3(s * 0.04, 0.16, -0.12), V3(s * 0.07, 0.07, -0.2), V3(s * 0.1, -0.06, -0.17), V3(s * 0.11, -0.12, -0.14)], 0.016, tube);
    for (const k of ['L', 'R']) {
      const s = k === 'L' ? 1 : -1, sh = J['sh' + k], el = J['el' + k], kn = J['knee' + k];
      const pad = mesh(new THREE.SphereGeometry(d.ur * 1.85, 18, 10, 0, TAU, 0, Math.PI * 0.5), teal, sh, s * 0.01, d.ur * 0.25, 0); pad.scale.set(1.1, 0.7, 1.05);
      for (const [dx, dz] of [[0, 0], [0, 0.6], [0, -0.6]]) { const c = mesh(new THREE.ConeGeometry(d.ur * 0.3, d.ur * 1.1, 8), tealD, sh, s * (0.01 + d.ur * 0.6), d.ur * 1.45, dz * d.ur); c.rotation.z = -s * 0.5; c.position.x += dx; }
      mesh(new THREE.CylinderGeometry(d.fr * 1.45, d.fr * 1.25, d.fa * 0.55, 16), teal, el, 0, -d.fa * 0.6, 0);
      for (const y of [-d.fa * 0.34, -d.fa * 0.86]) { const t = mesh(new THREE.TorusGeometry(d.fr * 1.42, d.fr * 0.14, 6, 18), tealD, el, 0, y, 0); t.rotation.x = Math.PI / 2; }
      heart(el, heartM, 0, -d.fa * 0.6, d.fr * 1.5, 0.03);
      const kp = mesh(new THREE.SphereGeometry(d.sr * 1.55, 14, 8, 0, TAU, 0, Math.PI * 0.5), teal, kn, 0, 0, d.sr * 0.3); kp.rotation.x = Math.PI / 2; kp.scale.set(1, 1, 0.6);
      heart(kn, heartM, 0, 0.0, d.sr * 1.25, 0.032);
      mesh(new THREE.CylinderGeometry(d.sr * 1.35, d.sr * 1.15, d.shin * 0.5, 14), teal, kn, 0, -d.shin * 0.65, 0.004);
    }
    const bo = { prof: 'body', t: 0, lift: 0.004 };
    strapAcross(hum, [[-0.16, 0.9], [-0.08, 0.86], [0, 0.85], [0.08, 0.86], [0.16, 0.9]], 0.05, 0.012, teal, bo);
    for (const s of [-1, 1]) { const p = onTorso(hum, s * 0.075, 0.74, 'body', 0.012, 0); heart(J.spine, heartM, p.x, p.y, p.z, 0.04); }
    const belt = mesh(new THREE.TorusGeometry(1, 0.07, 8, 36), teal, J.hips, 0, 0.1, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(d.pw * 0.56, d.pd * 0.66, 0.45);
    heart(J.hips, heartM, 0, 0.1, d.pd * 0.68, 0.045);
    hum.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    return { root: hum.root, hum, j: J };
  },
  add(W) {
    const J = this.josuke(); J.root.position.set(1.85, 0, 0.55); J.root.rotation.y = this.yaw; W.scene.add(J.root); W.josuke = J;
    J.root.traverse(o => { o.userData.vnpc = 'josuke'; });
    const C = this.cdModel(); C.root.visible = false; W.scene.add(C.root); W.cdia = C;
  },
  fwd() { return V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); },
  poseJ(J, P, t) { J.resetPose(); J.set(P); J.breathe(t, 1); },
  idle(V) {
    const J = V.W.josuke, t = V.clock;
    this.poseJ(J, { shL: [0.12, 0, 0.14], elL: [-0.4, 0, 0], shR: [0.12, 0, -0.14], elR: [-0.4, 0, 0], spine: [-0.05, 0, 0], hipL: [0, 0, 0.06], hipR: [0.02, 0, -0.06], kneeR: [0.08] }, t);
    const mx = clamp((Input.mouse.x / innerWidth - 0.5) || 0, -0.5, 0.5);
    J.j.head.rotation.y += 0.35 + mx * 0.3 + Math.sin(t * 0.45) * 0.06;
    if (V.W.cdia) V.W.cdia.root.visible = false;
  },
  /* ---- the menu ---- */
  menu(V) {
    const s = Save.data, have = () => s.items.arrow4 || 0;
    let sel = null;
    UI.openMenu({
      who: 'Josuke', sub: 'Arrow crafting',
      quote: "Hand 'em over. Crazy Diamond fixes anything, and sometimes it fixes things into something better.",
      render: (b, tab, redraw) => {
        if (sel) {
          const it = ITEMS[sel], need = it.recipe.arrow4;
          b.append(h('div', { style: 'display:flex;gap:16px;align-items:center;flex-wrap:wrap' }, iconCanvas(sel, 120, 70),
            h('div', {}, h('div', { style: 'font-weight:900;font-size:18px' }, `Craft 1 ${it.name}?`), h('div', { class: 'muted' }, `Uses ${need} Mysterious Arrows. You have ${have()}.`))));
          b.append(h('div', { class: 'row', style: 'display:flex;gap:10px;margin-top:16px' },
            h('button', { class: 'btn', onclick: () => { Sfx.click(); sel = null; redraw(); } }, 'Back'),
            h('button', { class: 'btn gold', onclick: () => { if (have() < need) { Sfx.deny(); return; } Sfx.click(); const id = sel; UI.closeMenu(); this.pay(id); this.craftStart(V, id); } }, 'Confirm')));
          return;
        }
        b.append(h('div', { class: 'muted', style: 'margin-bottom:10px' }, `You have ${have()} Mysterious Arrow${have() === 1 ? '' : 's'}.`));
        const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px' });
        for (const id of ['arrowL', 'arrowB']) {
          const it = ITEMS[id], need = it.recipe.arrow4, full = owns(id) >= it.stack, ok = have() >= need && !full;
          grid.append(h('div', { class: 'card', style: 'padding:12px;display:flex;flex-direction:column;gap:8px' },
            h('div', { style: 'display:flex;gap:12px;align-items:center' }, iconCanvas(id, 96, 56), h('div', {}, h('div', { style: 'font-weight:900;font-size:16px' }, it.name), h('div', { class: 'muted', style: 'font-size:12px' }, `${need} Mysterious Arrows · you own ${owns(id)}`))),
            arrowOddsEl(it),
            h('button', { class: 'btn' + (ok ? ' gold' : ''), disabled: !ok, onclick: () => { if (!ok) { Sfx.deny(); return; } Sfx.click(); sel = id; redraw(); } }, full ? 'You can\'t carry more' : ok ? 'Craft' : `Need ${need - have()} more`)));
        }
        b.append(grid);
      }
    });
  },
  pay(id) {
    const s = Save.data, need = ITEMS[id].recipe.arrow4;
    s.items.arrow4 = (s.items.arrow4 || 0) - need; if (s.items.arrow4 <= 0) delete s.items.arrow4;
    grant(id, 1); Save.write();
  },
  /* ---- the crafting scene: toss them up, Crazy Diamond breaks them, then keeps punching until they come back as the new arrow ---- */
  craftStart(V, id) {
    const W = V.W, J = W.josuke, f = this.fwd(), n = Math.min(ITEMS[id].recipe.arrow4, 9);
    V.setHover(null); HoldE.hide(); V.view = 'jcraft'; if (V.ui) V.ui.hud.hidden = true;
    const A = J.root.position.clone().addScaledVector(f, 0.95).add(V3(0, 1.55, 0));
    const arrows = [];
    for (let i = 0; i < n; i++) { const g = makeRollArrow('arrow4'); g.scale.setScalar(0.55); g.visible = false; W.scene.add(g); arrows.push({ g, a0: i / n * TAU, sp: rand(2.2, 3.6), from: null }); }
    V.jc = { id, t: 0, A, f, arrows, frags: [], out: null, fired: {}, punchT: 0, cam0: R.camera.position.clone(), look0: W.cam.look.clone() };
    V.josukeSay(pick(["Alright, watch this!", "Stand back a sec.", "Toss 'em up... and..."]), 2.2);
  },
  cue(C, k, at) { if (C.t >= at && !C.fired[k]) { C.fired[k] = true; return true; } return false; },
  craftUpdate(V, dt) {
    const C = V.jc, W = V.W, J = W.josuke, CD = W.cdia; if (!C) { V.view = 'room'; return; }
    C.t += dt; const t = C.t, f = C.f, rt = SK.right(f);
    if (Input.pressed('Escape') && t > 0.4) { this.craftEnd(V, true); return; }
    // camera: off to the side so you see Josuke, Crazy Diamond and the arrows
    const mid = J.root.position.clone().lerp(C.A, 0.55);
    const camP = V3(mid.x, 1.62, mid.z).addScaledVector(f, 2.05).addScaledVector(rt, -0.6), look = V3(mid.x, 1.28, mid.z);
    const ck = smooth(clamp(t / 0.6, 0, 1));
    R.camera.position.lerpVectors(C.cam0, camP, ck); R.camera.lookAt(C.look0.clone().lerp(look, ck));
    // Josuke
    const P = t < 0.35 ? { shL: [-0.9, 0, 0.1], elL: [-0.6], shR: [-0.9, 0, -0.1], elR: [-0.6], spine: [0.1, 0, 0] }
      : t < 0.95 ? { shL: [-2.8, 0, 0.2], elL: [-0.2], shR: [-2.8, 0, -0.2], elR: [-0.2], spine: [-0.15, 0, 0], head: [-0.35, 0, 0] }
        : t < 5.6 ? { shR: [-1.45, 0.25, -0.15], elR: [-0.08], shL: [-0.25, 0, 0.55], elL: [-1.95], spine: [0, 0.35, 0.05], head: [-0.1, -0.25, 0], hipL: [-0.3, 0, 0.15], kneeL: [0.3] }
          : { shL: [0.1, 0, 0.14], elL: [-0.4], shR: [-0.2, 0, -0.5], elR: [-2.3], spine: [-0.05, 0, 0], head: [-0.05, 0.3, 0] };
    this.poseJ(J, P, V.clock);
    // the arrows: in his hands, thrown up, spinning in the air
    const hand = J.j.handR.getWorldPosition(V3());
    if (!C.fired.broke) C.arrows.forEach((a, i) => {
      a.g.visible = true;
      const orbit = C.A.clone().add(V3(Math.cos(a.a0 + t * a.sp) * 0.3, Math.sin(t * 3 + a.a0) * 0.08, Math.sin(a.a0 + t * a.sp) * 0.3));
      if (t > 1.25) orbit.add(V3(rand(-0.03, 0.03), rand(-0.03, 0.03), rand(-0.03, 0.03)));
      const k = smooth(clamp((t - 0.35) / 0.6, 0, 1));
      a.g.position.lerpVectors(hand.clone().add(V3(0, 0.1, 0)), orbit, k); a.g.position.y += Math.sin(k * Math.PI) * 0.35;
      a.g.rotation.set(t * (3 + i), t * 2 + i, t * 1.5);
    });
    // Crazy Diamond shows up behind him, then steps in and punches
    if (t > 0.85) {
      CD.root.visible = true;
      const back = J.root.position.clone().addScaledVector(f, -0.45).add(V3(0, 0.3, 0)), fight = J.root.position.clone().addScaledVector(f, 0.28).addScaledVector(rt, 0.42).add(V3(0, 0.12, 0));
      const out = t > 6.6 ? smooth(clamp((t - 6.6) / 0.4, 0, 1)) : 0;
      CD.root.position.lerpVectors(back, fight, smooth(clamp((t - 1.0) / 0.3, 0, 1)) * (1 - out));
      CD.root.rotation.y = Math.atan2(C.A.x - CD.root.position.x, C.A.z - CD.root.position.z);
      CD.root.scale.setScalar(Math.max(0.01, Math.min(1, (t - 0.85) / 0.25) * (1 - out)));
      const hm = CD.hum; hm.resetPose();
      if (t > 1.2 && t < 5.0) { const ph = t * 44; hm.set({ spine: [0.2, Math.sin(ph * 0.5) * 0.12, 0], shL: [-1.5 + Math.sin(ph) * 0.3, 0, -0.2], elL: [-0.2 - Math.max(0, Math.cos(ph)) * 1.3], shR: [-1.5 - Math.sin(ph) * 0.3, 0, 0.2], elR: [-0.2 - Math.max(0, -Math.cos(ph)) * 1.3], hipL: [-0.6], kneeL: [0.7], hipR: [0.2], kneeR: [0.3] }); }
      else hm.set({ shL: [-0.35, 0, 0.3], elL: [-1.3, -0.3, 0], shR: [-0.35, 0, -0.3], elR: [-1.3, 0.3, 0], hipL: [-0.3], kneeL: [0.5], hipR: [-0.05], kneeR: [0.25] });
      if (this.cue(C, 'cry', 1.05)) FX.text(CD.root.position.clone().add(V3(0, 2.1, 0)), 'CRAZY DIAMOND!', '#ff9ad5', 0.3, 1.1);
    }
    if (t > 1.2 && t < 5.0 && (C.punchT -= dt) <= 0) {
      C.punchT = 0.055;
      const p = C.A.clone().add(V3(rand(-0.28, 0.28), rand(-0.2, 0.2), rand(-0.28, 0.28)));
      FX.particles(p, 2, FX.geo.spark, FX.mat(Math.random() < 0.5 ? '#ffd3ea' : '#bdf0ff', true), 2.6, 0.2, 2);
      if (Math.random() < 0.6) Sfx.noise({ type: 'bandpass', freq: rand(500, 900), q: 1, gain: 0.12, dur: 0.05 });
      if (Math.random() < 0.18) FX.text(p.clone().add(V3(0, 0.35, 0)), pick(['DORA', 'DORARA', 'DORA']), '#ff9ad5', 0.16, 0.5);
    }
    // they break...
    if (this.cue(C, 'broke', 2.9)) {
      for (const a of C.arrows) {
        const p = a.g.position.clone(); W.scene.remove(a.g);
        for (let k = 0; k < 6; k++) {
          const gold = k % 3 === 0, m = new THREE.Mesh(gold ? new THREE.TetrahedronGeometry(0.03) : new THREE.BoxGeometry(0.012, 0.07, 0.012), MAT.std(gold ? '#e6b95f' : '#8a6a3a', 0.4, gold ? 0.9 : 0.1));
          m.position.copy(p); W.scene.add(m);
          C.frags.push({ m, v: V3(rand(-1.2, 1.2), rand(-0.4, 1.1), rand(-1.2, 1.2)), home: V3(rand(-0.45, 0.45), rand(-0.3, 0.35), rand(-0.45, 0.45)), spin: V3(rand(-9, 9), rand(-9, 9), rand(-9, 9)), from: null });
        }
      }
      C.arrows = []; FX.ring(C.A, '#ffd3ea', 0.9, 0.3); Sfx.noise({ type: 'highpass', freq: 2400, gain: 0.25, dur: 0.18 }); S9.pop();
      FX.text(C.A.clone().add(V3(0, 0.5, 0)), 'CRACK', '#ffffff', 0.26, 0.7);
    }
    // ...the pieces get knocked around, then pulled back together
    for (const F of C.frags) {
      if (t < 4.0) { F.v.multiplyScalar(Math.exp(-2.2 * dt)); const to = C.A.clone().add(F.home).sub(F.m.position); F.v.addScaledVector(to, dt * 6); if (Math.random() < dt * 4) F.v.add(V3(rand(-1.5, 1.5), rand(-1, 1.5), rand(-1.5, 1.5))); F.m.position.addScaledVector(F.v, dt); }
      else { if (!F.from) F.from = F.m.position.clone(); F.m.position.lerpVectors(F.from, C.A, smooth(clamp((t - 4.0) / 1.0, 0, 1))); }
      F.m.rotation.x += F.spin.x * dt; F.m.rotation.y += F.spin.y * dt; F.m.rotation.z += F.spin.z * dt;
    }
    // ...and it comes back as the new arrow
    if (this.cue(C, 'made', 5.0)) {
      for (const F of C.frags) { W.scene.remove(F.m); F.m.geometry.dispose(); }
      C.frags = [];
      const g = makeRollArrow(C.id); g.scale.setScalar(0.85); g.position.copy(C.A); W.scene.add(g); C.out = g;
      const col = C.id === 'arrowB' ? '#ff6fd0' : '#4fe36a';
      FX.ring(C.A, col, 1.3, 0.5); FX.particles(C.A, 26, FX.geo.spark, FX.mat(col, true), 3, 0.6, 0.5);
      for (const [fq, dl] of [[784, 0], [988, 0.08], [1175, 0.16], [1568, 0.26]]) Sfx.tone({ freq: fq, type: 'triangle', gain: 0.06, dur: 0.3, delay: dl });
      V.josukeSay(pick(['There. Better than new.', 'Fixed. Into something better, too.', 'Good as new. Actually, way better.']), 2.6);
    }
    if (C.out) {
      const o = C.out, k = smooth(clamp((t - 6.3) / 0.7, 0, 1));
      const pav = W.pav ? W.pav.j.head.getWorldPosition(V3()) : R.camera.position.clone();
      o.position.lerpVectors(C.A, pav, k); o.position.y += Math.sin(t * 3) * 0.04 * (1 - k) + Math.sin(k * Math.PI) * 0.3;
      o.rotation.set(0.25, t * 3.2, 0); o.scale.setScalar(0.85 * (1 - k * 0.8));
      if (this.cue(C, 'got', 7.0)) { o.visible = false; UI.toast(`You got a ${ITEMS[C.id].name}. It's in your locker.`, 'gold', 3000); Sfx.cash && Sfx.cash(); }
    }
    if (t > 7.5) this.craftEnd(V, false);
  },
  craftEnd(V, skipped) {
    const C = V.jc, W = V.W; V.jc = null;
    if (C) {
      for (const a of C.arrows) W.scene.remove(a.g);
      for (const F of C.frags) W.scene.remove(F.m);
      if (C.out) W.scene.remove(C.out);
      if (skipped && !C.fired.got) UI.toast(`You got a ${ITEMS[C.id].name}. It's in your locker.`, 'gold', 3000);
    }
    if (W.cdia) W.cdia.root.visible = false;
    V.view = 'room'; if (V.ui) V.ui.hud.hidden = false;
  }
};
/* hook Josuke into the vault */
{
  const _bvr = buildVaultRoom;
  buildVaultRoom = function () { const W = _bvr(); JO.add(W); return W; };
  const _io = Vault.ray.intersectObjects.bind(Vault.ray);
  Vault.ray.intersectObjects = function (list, rec, out) {
    const W = Vault.W;
    if (W && W.josuke && Vault.view === 'room' && Array.isArray(list) && W.darby && list.includes(W.darby.root)) list = list.concat([W.josuke.root]);
    return _io(list, rec, out);
  };
  const _tg = Vault.targets;
  Vault.targets = function () {
    const T = _tg.call(this), J = this.W && this.W.josuke;
    if (J && !T.josuke) T.josuke = { id: 'josuke', hold: true, text: 'Ask Josuke to craft arrows', at: () => J.j.head.getWorldPosition(V3()).add(V3(0, 0.42, 0)), glow: on => J.glow(on ? 0.06 : 0, on ? 0.05 : 0, on ? 0.09 : 0), act: () => JO.menu(this) };
    return T;
  };
  const _vu = Vault.update;
  Vault.update = function (dt) {
    _vu.call(this, dt);
    if (!this.active || !this.W || !this.W.josuke) return;
    if (this.view === 'jcraft') JO.craftUpdate(this, dt); else JO.idle(this);
  };
  const _ds = Vault.darbySay;
  Vault.darbySay = function (text, dur) { this._jsay = false; return _ds.call(this, text, dur); };
  Vault.josukeSay = function (text, dur = 2.2) { _ds.call(this, text, dur); this._jsay = true; };
  const _ov = Vault.overlays;
  Vault.overlays = function () {
    _ov.call(this);
    const ui = this.ui, J = this.W && this.W.josuke;
    if (!this._jsay || !ui || ui.bubble.hidden || !J) return;
    const hd = J.j.head.getWorldPosition(this._p).add(V3(0.1, 0.38, 0)), s = this.screen(hd);
    const bw = ui.bubble.offsetWidth || 240, bh = ui.bubble.offsetHeight || 50;
    ui.bubble.style.left = clamp(s.x, 10, innerWidth - bw - 10) + 'px'; ui.bubble.style.top = clamp(s.y, bh + 10, innerHeight - 20) + 'px';
  };
  const _ve = Vault.enter;
  Vault.enter = async function () {
    await _ve.call(this);
    const s = Save.data;
    if (this.active && !s.josukeMet) { s.josukeMet = true; Save.write(); this.anim(0.01, () => { if (this.view === 'room') this.josukeSay("Yo, I'm Josuke. Got Mysterious Arrows? Crazy Diamond can fix 'em into something better.", 4.5); }, 7.4); }
  };
  const _vx = Vault.exit;
  Vault.exit = function () { if (this.jc) JO.craftEnd(this, true); return _vx.call(this); };
}
