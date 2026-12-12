/* Mod Drop — 🎉 реакції на події каналу: фоловер, підписка, дарунок, рейд, бітси.
   Тематично: вишитий рушник з іменем, соняшники проростають, пелюстки сиплються, лелеки летять, насіння падає в кошик.
   MDAlerts.layer(root, { mascot }) → { show(alert) }.  alert = { kind, name, amount?, months?, message?, volume? } */
(() => {
  const CSS = `
  .mda { position: absolute; inset: 0; pointer-events: none; z-index: 70; overflow: hidden; font-family: "Philosopher", "Manrope", system-ui, sans-serif; }
  /* рушник з іменем */
  .mda-towel { position: absolute; left: 50%; top: 36px; transform: translateX(-50%); min-width: 380px; max-width: 860px; padding: 22px 46px 20px; text-align: center; color: #2b1d13;
    background-color: #f2e8d3; background-image: repeating-linear-gradient(0deg, rgba(120,88,48,.07) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(120,88,48,.05) 0 1px, transparent 1px 3px);
    border: 22px solid transparent; border-left-width: 0; border-right-width: 0; border-image: url(/assets/vyshyvanka.svg) 48 0 round;
    box-shadow: 0 16px 40px rgba(0,0,0,.45); animation: mdaUnroll .8s cubic-bezier(.2,.9,.3,1) both; }
  .mda-towel::before, .mda-towel::after { content: ""; position: absolute; top: -22px; bottom: -22px; width: 16px;
    background: repeating-linear-gradient(90deg, #c8172b 0 3px, transparent 3px 6px) top / 100% 18px repeat-y; opacity: .85; }
  .mda-towel::before { left: -16px; } .mda-towel::after { right: -16px; }
  .mda-towel.out { animation: mdaRoll .6s cubic-bezier(.6,0,.9,.4) both; }
  .mda-t { font: 400 20px/1.1 "Ruslan Display", "Philosopher", sans-serif; letter-spacing: .04em; color: #c8172b; }
  .mda-n { font-weight: 700; font-size: 40px; line-height: 1.1; margin-top: 4px; word-break: break-word; }
  .mda-s { font-size: 21px; margin-top: 4px; color: #6a5544; }
  .mda-m { font-size: 19px; margin-top: 6px; color: #3a2414; font-style: italic; max-width: 1000px; margin-left: auto; margin-right: auto; }
  .mda-num { display: inline-block; color: #c98a00; font-weight: 700; }
  .mda.big .mda-n { font-size: 50px; } .mda.big .mda-t { font-size: 26px; }
  @keyframes mdaUnroll { from { clip-path: inset(0 50% 0 50%); transform: translateX(-50%) translateY(-30px) rotate(-1deg); } to { clip-path: inset(0 0 0 0); transform: translateX(-50%); } }
  @keyframes mdaRoll { to { clip-path: inset(0 50% 0 50%); transform: translateX(-50%) translateY(-20px); opacity: .3; } }
  /* соняшник, що проростає */
  .mda-sf { position: absolute; bottom: -10px; width: var(--w, 90px); height: var(--h, 220px); margin-left: calc(var(--w, 90px) / -2); transform-origin: 50% 100%;
    animation: mdaGrow var(--g, 1s) cubic-bezier(.25,1.3,.4,1) var(--d, 0s) both, mdaSway var(--sw, 3.4s) ease-in-out calc(var(--d, 0s) + 1s) infinite; }
  .mda-sf i { position: absolute; left: 50%; bottom: 0; width: 7px; height: calc(100% - var(--w, 90px) * .45); margin-left: -3.5px; border-radius: 4px; background: linear-gradient(90deg, #2f7d2b, #4cb944, #2f7d2b); }
  .mda-sf i::before, .mda-sf i::after { content: ""; position: absolute; width: 34px; height: 18px; border-radius: 0 30px 0 30px; background: #4cb944; top: 40%; left: 5px; }
  .mda-sf i::after { left: auto; right: 5px; top: 60%; border-radius: 30px 0 30px 0; }
  .mda-sf b { position: absolute; left: 0; top: 0; width: var(--w, 90px); height: var(--w, 90px); background: url(/assets/sunflower.svg) center / contain no-repeat;
    animation: mdaBloom .7s cubic-bezier(.3,1.6,.5,1) calc(var(--d, 0s) + var(--g, 1s) * .7) both; filter: drop-shadow(0 6px 10px rgba(0,0,0,.35)); }
  @keyframes mdaGrow { from { transform: translateY(100%) scaleY(.2); } to { transform: none; } }
  @keyframes mdaBloom { from { transform: scale(0) rotate(-90deg); } to { transform: none; } }
  @keyframes mdaSway { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
  .mda-sf.out { animation: mdaSink .7s ease-in both; }
  @keyframes mdaSink { to { transform: translateY(110%); } }
  /* пелюстки й насіння, що сиплються */
  .mda-p { position: absolute; top: -60px; width: 22px; height: 46px; border-radius: 50%; background: radial-gradient(ellipse at 50% 30%, #ffe27a, #ffc531 55%, #e79a00);
    animation: mdaFall var(--t, 4s) linear var(--d, 0s) both; }
  .mda-p.seed { width: 14px; height: 22px; border-radius: 50% 50% 46% 46%; background: linear-gradient(90deg, #2a1708 0 30%, #f1e6cf 30% 40%, #2a1708 40% 60%, #f1e6cf 60% 70%, #2a1708 70%); }
  .mda-p.gold { width: 16px; height: 24px; border-radius: 50% 50% 46% 46%; background: linear-gradient(90deg, #a86f00, #ffd23f 45%, #fff2b0 55%, #c98a00); box-shadow: 0 0 10px rgba(255,210,63,.8); }
  @keyframes mdaFall { 0% { transform: translate(0, 0) rotate(0); opacity: 0; } 8% { opacity: 1; } 100% { transform: translate(var(--x, 60px), 1200px) rotate(var(--r, 540deg)); opacity: .9; } }
  .mda-p.into { animation-name: mdaInto; }
  @keyframes mdaInto { 0% { transform: translate(0, 0) rotate(0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate(var(--x), var(--y)) rotate(var(--r)); opacity: 0; } }
  /* кошик для бітсів */
  .mda-basket { position: absolute; left: 50%; top: 300px; width: 150px; margin-left: -75px; animation: mdaPop .6s cubic-bezier(.3,1.6,.5,1) .3s both; }
  .mda-basket.jig { animation: mdaJig .25s ease-in-out 6; }
  @keyframes mdaPop { from { transform: scale(0); } to { transform: none; } }
  @keyframes mdaJig { 0%,100% { transform: rotate(0); } 50% { transform: rotate(4deg) translateY(4px); } }
  /* лелеки */
  .mda-stork { position: absolute; width: 230px; animation: mdaFly var(--t, 7s) linear var(--d, 0s) both; }
  .mda-stork .wu { transform-box: fill-box; transform-origin: 50% 100%; animation: mdaFlap .5s ease-in-out infinite alternate; }
  .mda-stork .wd { transform-box: fill-box; transform-origin: 50% 0; animation: mdaFlap2 .5s ease-in-out infinite alternate; }
  @keyframes mdaFly { from { transform: translate(-300px, 0); } to { transform: translate(2250px, -120px); } }
  @keyframes mdaFlap { from { transform: scaleY(1); } to { transform: scaleY(-.35); } }
  @keyframes mdaFlap2 { from { transform: scaleY(.35); } to { transform: scaleY(-1); } }
  /* спалах світла для рейду */
  .mda-sun { position: absolute; left: 50%; top: 110px; width: 1100px; height: 1100px; margin: -550px 0 0 -550px; border-radius: 50%;
    background: repeating-conic-gradient(from 0deg, rgba(255,210,63,.22) 0 8deg, transparent 8deg 16deg); -webkit-mask: radial-gradient(circle, #000 20%, transparent 65%); mask: radial-gradient(circle, #000 20%, transparent 65%);
    animation: mdaRays 12s linear infinite, mdaFade .8s ease both; }
  @keyframes mdaRays { to { transform: rotate(360deg); } }
  @keyframes mdaFade { from { opacity: 0; } }
  .mda-fadeout { transition: opacity .7s; opacity: 0 !important; }`;

  const STORK = `<svg viewBox="0 0 230 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M60 70 L18 74" stroke="#d9262b" stroke-width="4" stroke-linecap="round"/>
    <path d="M150 74 L214 98 M150 74 L216 90" stroke="#d9262b" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="110" cy="70" rx="48" ry="16" fill="#fff" stroke="#c9c2b6" stroke-width="2"/>
    <path d="M70 66 C 64 60, 64 54, 60 52" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/>
    <circle cx="60" cy="54" r="9" fill="#fff" stroke="#c9c2b6" stroke-width="2"/><circle cx="57" cy="52" r="1.8" fill="#111"/>
    <path d="M52 56 L14 70" stroke="#d9262b" stroke-width="5" stroke-linecap="round"/>
    <g class="wu"><path d="M95 62 C 100 20, 140 6, 170 10 C 150 26, 140 46, 130 62 Z" fill="#fff" stroke="#c9c2b6" stroke-width="2"/><path d="M150 14 C 160 12, 168 10, 170 10 C 160 20, 152 30, 146 40 Z" fill="#161616"/></g>
    <g class="wd"><path d="M100 76 C 112 96, 140 108, 160 106 C 146 96, 136 88, 128 76 Z" fill="#f1ede6" stroke="#c9c2b6" stroke-width="2"/></g>
    <path d="M152 70 L170 72 L156 78 Z" fill="#161616"/></svg>`;
  const BASKET = `<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg"><path d="M40 60 Q100 -10 160 60" stroke="#9a6a32" stroke-width="7" fill="none"/>
    <path d="M20 60 H180 L162 140 H38 Z" fill="#c8924d" stroke="#8a5a26" stroke-width="3"/>
    <path d="M26 80 H174 M30 100 H170 M34 120 H166 M60 60 L66 140 M100 60 V140 M140 60 L134 140" stroke="#8a5a26" stroke-width="2.4" opacity=".7"/>
    <path d="M20 60 H180" stroke="#c8172b" stroke-width="6" stroke-dasharray="6 6"/></svg>`;

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const R = (a, b) => a + Math.random() * (b - a);
  function injectCss() { if (document.getElementById('mda-css')) return; const s = el('style'); s.id = 'mda-css'; s.textContent = CSS; document.head.appendChild(s); }

  function plural(n, one, few, many) { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; }
  function countUp(node, to, ms) { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / ms); node.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('uk-UA'); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

  function sound(kind, vol) {
    const C = window.MDRender && MDRender.chime; if (!C) return;
    const v = vol == null ? 70 : vol;
    if (kind === 'follow') C('sopilka', v * .8);
    else if (kind === 'sub') { C('bandura', v); setTimeout(() => C('harp', v * .5), 500); }
    else if (kind === 'gift') { C('harp', v * .7); setTimeout(() => C('bandura', v), 300); setTimeout(() => C('bandura', v * .7), 900); }
    else if (kind === 'raid') { C('sopilka', v); setTimeout(() => C('bandura', v), 450); setTimeout(() => C('sopilka', v * .8), 1100); setTimeout(() => C('bandura', v), 1500); }
    else if (kind === 'bits') { C('bell', v * .6); setTimeout(() => C('harp', v * .6), 350); }
    else if (kind === 'mono' || kind === 'dnt') { C('bell', v * .7); setTimeout(() => C('bandura', v), 300); setTimeout(() => C('harp', v * .6), 700); }
  }

  function layer(root, opts = {}) {
    injectCss();
    const L = el('div', 'mda'); root.appendChild(L);
    const q = []; let running = false;
    const done = () => { running = false; next(); };
    function next() {
      if (running || !q.length) return;
      running = true;
      const a = q.shift();
      try { (KIND[a.kind] || KIND.follow)(a, done); } catch (e) { console.error(e); done(); }
      if (opts.mascot) try { opts.mascot(a); } catch {}
      sound(a.kind, a.volume);
    }
    // спільне: рушник з текстом
    function towel(t, n, s, m, big) {
      const w = el('div', 'mda-towel'); L.classList.toggle('big', !!big);
      w.appendChild(el('div', 'mda-t', t)); w.appendChild(el('div', 'mda-n', n));
      if (s) { const sd = el('div', 'mda-s'); if (s.nodeType) sd.appendChild(s); else sd.textContent = s; w.appendChild(sd); }
      if (m) w.appendChild(el('div', 'mda-m', '«' + String(m).slice(0, 160) + '»'));
      L.appendChild(w); return w;
    }
    function sunflower(x, h, w, d, g) {
      const s = el('div', 'mda-sf'); s.style.left = x + 'px';
      s.style.setProperty('--h', h + 'px'); s.style.setProperty('--w', w + 'px'); s.style.setProperty('--d', d + 's'); s.style.setProperty('--g', (g || 1) + 's'); s.style.setProperty('--sw', R(2.8, 4.2) + 's');
      s.append(el('i'), el('b')); L.appendChild(s); return s;
    }
    function rain(n, cls, ms) {
      for (let i = 0; i < n; i++) {
        const p = el('i', 'mda-p ' + cls); p.style.left = R(0, 1920) + 'px';
        p.style.setProperty('--t', R(3, 5.5) + 's'); p.style.setProperty('--d', R(0, ms / 1000) + 's'); p.style.setProperty('--x', R(-160, 160) + 'px'); p.style.setProperty('--r', R(-720, 720) + 'deg');
        L.appendChild(p); setTimeout(() => p.remove(), ms + 6500);
      }
    }
    function finish(nodes, after, cb) {
      setTimeout(() => {
        nodes.forEach(n => { if (n.classList.contains('mda-towel') || n.classList.contains('mda-sf')) n.classList.add('out'); else n.classList.add('mda-fadeout'); });
        setTimeout(() => { nodes.forEach(n => n.remove()); cb(); }, 800);
      }, after);
    }
    const KIND = {
      // 🌱 фоловер: поруч із рушником проростає соняшник
      follow(a, cb) {
        const w = towel('Новий друг поля', a.name, 'дякуємо, що з нами 💛');
        const s1 = sunflower(560, 300, 110, .3, 1.1), s2 = sunflower(1360, 260, 96, .55, 1.1);
        finish([w, s1, s2], 5200, cb);
      },
      // 💙 підписка: рушник + пелюстковий дощ
      sub(a, cb) {
        const m = a.months > 1 ? `уже ${a.months} ${plural(a.months, 'місяць', 'місяці', 'місяців')} разом` : 'нова підписка — дякую!';
        const w = towel(a.tier && a.tier !== '1000' ? `Підписка · рівень ${a.tier / 1000}` : 'Підписка', a.name, m, a.message, true);
        rain(46, '', 2600);
        finish([w], 7000, cb);
      },
      // 🎁 дарунок: стільки соняшників виростає внизу, скільки подаровано
      gift(a, cb) {
        const n = Math.max(1, a.amount || 1), span = document.createElement('span');
        span.append('дарує ', Object.assign(el('span', 'mda-num'), { textContent: n }), ' ' + plural(n, 'підписку', 'підписки', 'підписок') + ' 🎁');
        const w = towel('Щедра душа', a.anonymous ? 'Анонім' : a.name, span, '', true);
        const k = Math.min(24, n), nodes = [w];
        for (let i = 0; i < k; i++) nodes.push(sunflower(k === 1 ? 960 : 90 + i * (1740 / (k - 1)), R(170, 320), R(80, 120), .4 + i * .12, R(.9, 1.3)));
        rain(30, 'seed', 1600);
        finish(nodes, 8000 + Math.min(2000, k * 80), cb);
      },
      // 🌻 рейд: ціле поле соняшників піднімається, летять лелеки, сонячні промені
      raid(a, cb) {
        const span = document.createElement('span'), n = Math.max(0, a.amount || 0);
        span.append('привів ', Object.assign(el('span', 'mda-num'), { textContent: '0' }), ' ' + plural(n, 'глядача', 'глядачів', 'глядачів') + ' 🎉');
        const sun = el('div', 'mda-sun'); L.appendChild(sun);
        const w = towel('Рейд!', a.name, span, '', true);
        countUp(span.querySelector('.mda-num'), n, 1800);
        const nodes = [sun, w];
        for (let i = 0; i < 34; i++) nodes.push(sunflower(i * 58 + R(-14, 14), R(160, 360), R(70, 120), Math.abs(i - 17) * .06 + R(0, .2), R(.8, 1.2)));
        for (let i = 0; i < 3; i++) { const s = el('div', 'mda-stork'); s.innerHTML = STORK; s.style.top = (500 + i * 64) + 'px'; s.style.setProperty('--t', R(6.5, 8.5) + 's'); s.style.setProperty('--d', (.6 + i * .9) + 's'); s.style.width = R(250, 320) + 'px'; L.appendChild(s); nodes.push(s); }
        rain(36, '', 3000);
        finish(nodes, 10500, cb);
      },
      // 💛 донат на банку Monobank: рушник, сума рахується, синьо-жовті пелюстки
      mono(a, cb) {
        const span = document.createElement('span'), n = Math.max(1, a.amount || 1);
        span.append('кидає в банку ', Object.assign(el('span', 'mda-num'), { textContent: '0' }), ' ₴ 💛💙');
        const w = towel(a.title ? 'На збір · ' + String(a.title).slice(0, 40) : 'Донат на збір', a.name || 'Анонім', span, a.message, n >= 500);
        countUp(span.querySelector('.mda-num'), n, 1600);
        rain(Math.min(60, 16 + Math.round(Math.sqrt(n) * 2)), n >= 200 ? 'gold' : '', 2400);
        finish([w], 6500 + Math.min(3000, (a.message || '').length * 25), cb);
      },
      // 🍩 донат через Donatello
      dnt(a, cb) {
        const span = document.createElement('span'), n = Math.max(1, a.amount || 1);
        span.append('донатить ', Object.assign(el('span', 'mda-num'), { textContent: '0' }), ' ' + (a.cur || '₴') + ' 🍩');
        const w = towel(a.title ? 'Donatello · ' + String(a.title).slice(0, 40) : 'Донат через Donatello', a.name || 'Анонім', span, a.message, n >= 500);
        countUp(span.querySelector('.mda-num'), n, 1600);
        rain(Math.min(60, 16 + Math.round(Math.sqrt(n) * 2)), n >= 200 ? 'gold' : '', 2400);
        finish([w], 6500 + Math.min(3000, (a.message || '').length * 25), cb);
      },
      // 🪙 бітси: золоте насіння падає в кошик
      bits(a, cb) {
        const span = document.createElement('span'), n = Math.max(1, a.amount || 1);
        span.append('кидає ', Object.assign(el('span', 'mda-num'), { textContent: '0' }), ' ' + plural(n, 'біт', 'біти', 'бітсів') + ' ✨');
        const w = towel('Золоте насіння', a.anonymous ? 'Анонім' : a.name, span, a.message);
        countUp(span.querySelector('.mda-num'), n, 1600);
        const b = el('div', 'mda-basket'); b.innerHTML = BASKET; L.appendChild(b);
        const k = Math.min(40, 8 + Math.round(Math.sqrt(n)));
        for (let i = 0; i < k; i++) {
          const p = el('i', 'mda-p gold into'); const sx = R(200, 1720);
          p.style.left = sx + 'px'; p.style.setProperty('--x', (960 - sx + R(-50, 50)) + 'px'); p.style.setProperty('--y', R(370, 400) + 'px');
          p.style.setProperty('--t', R(1.2, 2) + 's'); p.style.setProperty('--d', (.5 + i * .06) + 's'); p.style.setProperty('--r', R(-360, 360) + 'deg');
          L.appendChild(p); setTimeout(() => p.remove(), 6000);
        }
        setTimeout(() => b.classList.add('jig'), 1600);
        finish([w, b], 6500, cb);
      },
    };
    return { show(a) { if (a && a.kind) { q.push(a); next(); } }, el: L };
  }
  window.MDAlerts = { layer };
})();
