/* Mod Drop — малювання на екрані (указка модера).
   Спільний рендер фігур для оверлею і панелі. Координати — сцена 1920×1080.
   Фігури:
     { t:'pen',  c, w, p:[[x,y],…] }        олівець
     { t:'hl',   c, w, p:[[x,y],…] }        маркер (напівпрозорий, широкий)
     { t:'arrow',c, w, a:[x,y], b:[x,y] }   стрілка
     { t:'ell',  c, w, a:[x,y], b:[x,y] }   коло / еліпс (за рамкою a–b)
     { t:'rect', c, w, a:[x,y], b:[x,y] }   рамка
     { t:'text', c, s, a:[x,y], txt }       підпис                                         */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const SHADOW = 'rgba(0,0,0,.55)';

  // плавна крива через точки (середини відрізків як опорні)
  function smoothPath(p) {
    if (!p.length) return '';
    if (p.length < 3) return `M${p[0][0]},${p[0][1]} ` + p.slice(1).map(q => `L${q[0]},${q[1]}`).join(' ') + (p.length === 1 ? ` l0.1,0` : '');
    let d = `M${p[0][0]},${p[0][1]}`;
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
      d += ` Q${p[i][0]},${p[i][1]} ${mx},${my}`;
    }
    const l = p[p.length - 1];
    return d + ` L${l[0]},${l[1]}`;
  }

  function arrowHead(a, b, w) {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const len = Math.max(26, w * 4.2), spread = 0.46;
    const p1 = [b[0] - len * Math.cos(ang - spread), b[1] - len * Math.sin(ang - spread)];
    const p2 = [b[0] - len * Math.cos(ang + spread), b[1] - len * Math.sin(ang + spread)];
    return `M${p1[0]},${p1[1]} L${b[0]},${b[1]} L${p2[0]},${p2[1]}`;
  }

  // одна фігура → <g> (тінь + колір). animate: лінія «малюється» на очах
  function shapeEl(s, animate) {
    const g = mk('g', { class: 'mdd-shape' });
    const w = s.w || 8, c = s.c || '#ffc531';
    const strokeBoth = (d, width, extra = {}) => {
      const sh = mk('path', { d, fill: 'none', stroke: SHADOW, 'stroke-width': width + 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, ...extra.shadow });
      const fg = mk('path', { d, fill: 'none', stroke: c, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, ...extra.fg });
      if (animate) { sh.classList.add('mdd-anim'); fg.classList.add('mdd-anim'); }
      g.append(sh, fg);
    };
    if (s.t === 'pen') strokeBoth(smoothPath(s.p || []), w);
    else if (s.t === 'hl') {
      const d = smoothPath(s.p || []);
      const fg = mk('path', { d, fill: 'none', stroke: c, 'stroke-width': w * 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.38, pathLength: 1 });
      if (animate) fg.classList.add('mdd-anim');
      g.append(fg);
    } else if (s.t === 'arrow') {
      const d = `M${s.a[0]},${s.a[1]} L${s.b[0]},${s.b[1]}`;
      strokeBoth(d, w);
      const head = arrowHead(s.a, s.b, w);
      const sh = mk('path', { d: head, fill: 'none', stroke: SHADOW, 'stroke-width': w + 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      const fg = mk('path', { d: head, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      if (animate) { sh.classList.add('mdd-late'); fg.classList.add('mdd-late'); }
      g.append(sh, fg);
    } else if (s.t === 'ell') {
      const cx = (s.a[0] + s.b[0]) / 2, cy = (s.a[1] + s.b[1]) / 2, rx = Math.max(4, Math.abs(s.b[0] - s.a[0]) / 2), ry = Math.max(4, Math.abs(s.b[1] - s.a[1]) / 2);
      // еліпс як path, щоб працювала анімація «малювання»
      const d = `M${cx - rx},${cy} A${rx},${ry} 0 1,1 ${cx + rx},${cy} A${rx},${ry} 0 1,1 ${cx - rx},${cy}`;
      strokeBoth(d, w);
    } else if (s.t === 'rect') {
      const x1 = Math.min(s.a[0], s.b[0]), y1 = Math.min(s.a[1], s.b[1]), x2 = Math.max(s.a[0], s.b[0]), y2 = Math.max(s.a[1], s.b[1]);
      strokeBoth(`M${x1},${y1} L${x2},${y1} L${x2},${y2} L${x1},${y2} Z`, w);
    } else if (s.t === 'text') {
      const size = s.s || 56;
      const t = mk('text', { x: s.a[0], y: s.a[1], fill: c, 'font-size': size, 'font-weight': 800, 'font-family': 'Manrope, "Segoe UI", system-ui, sans-serif',
        stroke: SHADOW, 'stroke-width': Math.max(4, size / 9), 'paint-order': 'stroke', 'stroke-linejoin': 'round', 'dominant-baseline': 'middle' });
      t.textContent = s.txt || '';
      if (animate) t.classList.add('mdd-pop');
      g.append(t);
    }
    return g;
  }

  // група фігур (один «малюнок» одного модера)
  function groupEl(shapes, animate) {
    const g = mk('g', { class: 'mdd-group' });
    shapes.forEach((s, i) => { const e = shapeEl(s, animate); if (animate) e.style.setProperty('--d', Math.min(i * 0.12, 1.2) + 's'); g.appendChild(e); });
    return g;
  }

  // стилі анімації (один раз на сторінку)
  function injectCss() {
    if (document.getElementById('mdd-css')) return;
    const st = document.createElement('style'); st.id = 'mdd-css';
    st.textContent = `
      .mdd-layer { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: visible; pointer-events: none; z-index: 50; }
      .mdd-anim { stroke-dasharray: 1; stroke-dashoffset: 1; animation: mdd-draw .45s ease-out forwards; animation-delay: var(--d, 0s); }
      .mdd-late { opacity: 0; animation: mdd-fade .2s ease-out forwards; animation-delay: calc(var(--d, 0s) + .4s); }
      .mdd-pop { opacity: 0; transform-box: fill-box; transform-origin: center; animation: mdd-pop .35s cubic-bezier(.2,1.4,.4,1) forwards; animation-delay: var(--d, 0s); }
      .mdd-group.out { transition: opacity .6s ease; opacity: 0; }
      @keyframes mdd-draw { to { stroke-dashoffset: 0; } }
      @keyframes mdd-fade { to { opacity: 1; } }
      @keyframes mdd-pop { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }`;
    document.head.appendChild(st);
  }

  // шар малюнків для оверлею: add / remove / clear
  function layer(parent) {
    injectCss();
    const svg = mk('svg', { class: 'mdd-layer', viewBox: '0 0 1920 1080', width: 1920, height: 1080 });
    parent.appendChild(svg);
    const groups = new Map();
    return {
      svg,
      add(d, animate = true) {
        if (groups.has(d.id)) return;
        const g = groupEl(d.shapes || [], animate);
        g.dataset.by = (d.by && d.by.login) || '';
        svg.appendChild(g); groups.set(d.id, g);
      },
      remove(id) { const g = groups.get(id); if (!g) return; groups.delete(id); g.classList.add('out'); setTimeout(() => g.remove(), 650); },
      clear(login) { for (const [id, g] of [...groups]) if (!login || g.dataset.by === login) this.remove(id); },
      ids: () => [...groups.keys()],
    };
  }

  window.MDDraw = { shapeEl, groupEl, layer, injectCss, smoothPath };
})();
