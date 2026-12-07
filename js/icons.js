'use strict';
/* =========================================================
   icons.js — the game's own icon set. Every icon is drawn
   from path data on a 24x24 grid, so the same shape works as
   inline SVG in the UI and as a Path2D on a canvas (map,
   sprites). No emoji or font symbols anywhere.
   ========================================================= */
const Icon = {
  /* each icon: a list of [path, mode] where mode is 'f' (fill), 's' (stroke) or 'fs' */
  P: {
    star: [['M12 2.6l2.85 5.95 6.55.82-4.8 4.55 1.22 6.5L12 17.25l-5.82 3.17 1.22-6.5-4.8-4.55 6.55-.82z', 'f']],
    starO: [['M12 2.6l2.85 5.95 6.55.82-4.8 4.55 1.22 6.5L12 17.25l-5.82 3.17 1.22-6.5-4.8-4.55 6.55-.82z', 's']],
    x: [['M6.5 6.5l11 11M17.5 6.5l-11 11', 's']],
    check: [['M5 12.8l4.4 4.4L19 7.4', 's']],
    next: [['M9 5.5l8 6.5-8 6.5z', 'f']],
    back: [['M19 12H6M11.5 6.2L5.7 12l5.8 5.8', 's']],
    fist: [
      ['M6.2 10.4c0-1.3 1-2.2 2.2-2.2.4-1 1.3-1.6 2.3-1.6.8 0 1.5.4 1.9 1 .4-.5 1.1-.8 1.8-.8 1 0 1.9.7 2.1 1.6 1.2.1 2.1 1.1 2.1 2.3v3.4c0 3.4-2.7 6.1-6.1 6.1h-1.4c-2.7 0-4.9-2.2-4.9-4.9z', 's'],
      ['M8.4 8.3v3.1M12.6 7.6v3.4M16.3 8.9v2.6M6.4 13.2h5.2c.9 0 1.5-.6 1.5-1.4', 's']
    ],
    pen: [['M12 2.8l5.2 7.2-3 8.2H9.8l-3-8.2z', 's'], ['M12 9.6v4.2M9.4 21.2h5.2', 's']],
    pencil: [['M4.5 19.5l1.1-4.2L16.3 4.6l3.1 3.1L8.7 18.4z', 's'], ['M14.2 6.7l3.1 3.1', 's']],
    marker: [['M7.4 16.6l-2.6 3.6h5.2l1.3-1.4', 's'], ['M7.4 16.6l3.6 3.6 8.8-8.8-6-6.1-8.4 8.5z', 's']],
    eraser: [['M3.8 15.6l8.4-8.4 7.4 7.4-5.2 5.2H8z', 's'], ['M8.2 11.2l7.4 7.4M9.4 20.4h11', 's']],
    rect: [['M4.5 6.5h15v11h-15z', 's']],
    ellipse: [['M12 4.6a7.6 7.4 0 1 0 .01 0z', 's']],
    bucket: [['M5.2 9.6l6.9-5.4 6.4 6.6-7.1 6.8z', 's'], ['M5.2 9.6h13.3', 's'], ['M19.4 14.2c.9 1.5 1.6 2.4 1.6 3.4a1.6 1.6 0 0 1-3.2 0c0-1 .7-1.9 1.6-3.4z', 'f']],
    drop: [['M12 3.2c3.2 4.4 6 7.6 6 10.9a6 6 0 0 1-12 0c0-3.3 2.8-6.5 6-10.9z', 'f']],
    wrench: [['M15.4 3.2a5 5 0 0 0-4.7 6.6l-6.9 6.9a1.9 1.9 0 0 0 2.7 2.7l6.9-6.9a5 5 0 0 0 6.6-4.7l-2.9 1.6-2.6-1-.9-2.6z', 'f']],
    plane: [['M21.2 15.4v-1.9l-7.9-4.9V3.9a1.4 1.4 0 0 0-2.8 0v4.7l-7.9 4.9v1.9l7.9-2.4v4.5l-2 1.5v1.5l3.4-1 3.4 1v-1.5l-2-1.5V13z', 'f']],
    home: [['M12 3.2l8.6 7.6H18v8.8h-4.4v-5.8h-3.2v5.8H6v-8.8H3.4z', 'f']],
    bag: [['M6 8.2h12l1.1 12.2H4.9z', 'f'], ['M9 8.2V6.8a3 3 0 0 1 6 0v1.4', 's']],
    note: [['M9.2 17.4V5.6l10-2.2v11.8', 's'], ['M6.9 19.6a2.3 1.9 0 1 0 0-3.8 2.3 1.9 0 0 0 0 3.8zM16.9 17.4a2.3 1.9 0 1 0 0-3.8 2.3 1.9 0 0 0 0 3.8z', 'f']],
    notes: [['M8.2 17.4V6.4l9-2v11', 's'], ['M8.2 9.4l9-2', 's'], ['M5.9 19.6a2.3 1.9 0 1 0 0-3.8 2.3 1.9 0 0 0 0 3.8zM14.9 17.4a2.3 1.9 0 1 0 0-3.8 2.3 1.9 0 0 0 0 3.8z', 'f']],
    dot: [['M12 8.5a3.5 3.5 0 1 0 .01 0z', 'f']],
    phone: [['M8 2.8h8a1.4 1.4 0 0 1 1.4 1.4v15.6A1.4 1.4 0 0 1 16 21.2H8a1.4 1.4 0 0 1-1.4-1.4V4.2A1.4 1.4 0 0 1 8 2.8z', 's'], ['M10.6 18.2h2.8', 's']],
    infinity: [['M12 12c-1.8-2.4-3.2-3.6-5-3.6a3.6 3.6 0 0 0 0 7.2c1.8 0 3.2-1.2 5-3.6s3.2-3.6 5-3.6a3.6 3.6 0 0 1 0 7.2c-1.8 0-3.2-1.2-5-3.6z', 's']]
  },
  _p2d: {},
  /* inline SVG markup */
  svg(name, size = 16, color = 'currentColor', o = {}) {
    const parts = this.P[name] || this.P.dot, sw = o.stroke || 2.2;
    let inner = '';
    for (const [d, m] of parts) {
      const f = m.includes('f') ? color : 'none', s = m.includes('s') ? color : 'none';
      inner += `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const st = o.style || 'vertical-align:-0.18em;display:inline-block';
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="${st}" aria-hidden="true">${inner}</svg>`;
  },
  /* an element you can drop into h(...) */
  el(name, size = 16, color = 'currentColor', o = {}) {
    const s = document.createElement('span'); s.className = 'ic' + (o.cls ? ' ' + o.cls : '');
    s.innerHTML = this.svg(name, size, color, o); return s;
  },
  /* draw on a canvas, centred on (x, y), s pixels wide */
  draw(g, name, x, y, s, color = '#fff', o = {}) {
    const parts = this.P[name] || this.P.dot;
    g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = o.stroke || 2.2;
    for (const [d, m] of parts) {
      const k = name + '|' + d, p = this._p2d[k] || (this._p2d[k] = new Path2D(d));
      if (o.outline) { g.strokeStyle = o.outline; g.lineWidth = (o.stroke || 2.2) + 2.6; g.stroke(p); if (m.includes('f')) { g.fillStyle = o.outline; } g.lineWidth = o.stroke || 2.2; }
      if (m.includes('f')) { g.fillStyle = color; g.fill(p); }
      if (m.includes('s')) { g.strokeStyle = color; g.stroke(p); }
    }
    g.restore();
  },
  /* a cached sprite texture of an icon (for floating world icons such as music notes) */
  tex(name, color = '#ffffff', outline = '#1a0826') {
    const key = 'ic_' + name + color + outline;
    return Tex._c[key] || (Tex._c[key] = Tex.make(96, 96, (g, w, h) => { g.clearRect(0, 0, w, h); this.draw(g, name, w / 2, h / 2, 78, color, { outline, stroke: 2.4 }); }, { repeat: false }));
  },
  /* a floating, fading world-space icon (replaces text glyph effects) */
  float(p, name, color = '#ffffff', size = 0.3, life = 1.1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex(name, color), transparent: true, depthWrite: false }));
    s.position.copy(p); s.scale.setScalar(size);
    const e = FX.add(s, life, (e, dt) => { e.obj.position.y += dt * 0.6; e.obj.material.opacity = 1 - Math.max(0, (e.t - life * 0.6) / (life * 0.4)); });
    return s;   // the icon texture is shared and cached, so this sprite is never "own" (FX would dispose the texture)
  }
};
