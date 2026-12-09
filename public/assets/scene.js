/* Mod Drop — 🌾 сцена стріму: поле, що росте за стрім; 🧶 ціль-вишивка; 📜 вишиті титри.
   MDScene.create(root) → { field(state), fieldAdd(f), goal(state), credits(data), creditsOff() } */
(() => {
  const CSS = `
  .mds-field { position: absolute; left: 0; right: 0; bottom: 0; height: var(--fh, 110px); pointer-events: none; z-index: 55; transition: opacity .6s; }
  .mds-field.off { opacity: 0; }
  .mds-grass { position: absolute; left: 0; right: 0; bottom: 0; height: 26px;
    background: radial-gradient(ellipse 14px 26px at 7px 100%, #3f9c3a 60%, transparent 62%) 0 100% / 14px 26px repeat-x, radial-gradient(ellipse 12px 20px at 6px 100%, #4cb944 60%, transparent 62%) 5px 100% / 17px 20px repeat-x;
    -webkit-mask: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent); mask: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent); opacity: .9; }
  .mds-f { position: absolute; bottom: 4px; width: var(--w); margin-left: calc(var(--w) / -2); transform-origin: 50% 100%;
    animation: mdsGrow 1.1s cubic-bezier(.3,1.4,.5,1) both, mdsSway var(--sw) ease-in-out var(--sd) infinite; }
  .mds-f.old { animation: mdsSway var(--sw) ease-in-out var(--sd) infinite; }
  .mds-f svg { display: block; width: 100%; height: auto; overflow: visible; filter: drop-shadow(0 3px 4px rgba(0,0,0,.3)); }
  .mds-lbl { position: absolute; left: 50%; bottom: 102%; transform: translateX(-50%); white-space: nowrap; padding: 3px 10px; border-radius: 99px; background: #fffdf5; color: #2a1d00;
    font: 800 15px "Manrope", "Segoe UI", sans-serif; box-shadow: 0 4px 12px rgba(0,0,0,.3); animation: mdsLbl 4s ease both; }
  @keyframes mdsGrow { from { transform: scaleY(0) scaleX(.4); } to { transform: none; } }
  @keyframes mdsSway { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
  @keyframes mdsLbl { 0% { opacity: 0; transform: translateX(-50%) translateY(8px); } 12%, 80% { opacity: 1; transform: translateX(-50%); } 100% { opacity: 0; } }

  /* 🧶 ціль-вишивка */
  .mds-goal { position: absolute; top: 26px; z-index: 56; min-width: 360px; max-width: 760px; padding: 10px 18px 12px; color: #2b1d13; pointer-events: none;
    background-color: #f2e8d3; background-image: repeating-linear-gradient(0deg, rgba(120,88,48,.07) 0 1px, transparent 1px 3px);
    border: 14px solid transparent; border-left-width: 0; border-right-width: 0; border-image: url(/assets/vyshyvanka.svg) 48 0 round;
    box-shadow: 0 12px 30px rgba(0,0,0,.4); transition: opacity .5s, transform .5s; font-family: "Philosopher", "Manrope", sans-serif; }
  .mds-goal.tl { left: 30px; } .mds-goal.tr { right: 30px; } .mds-goal.tc { left: 50%; transform: translateX(-50%); }
  .mds-goal.off { opacity: 0; }
  .mds-goal .h { display: flex; align-items: baseline; gap: 14px; }
  .mds-goal .t { font: 400 22px "Ruslan Display", "Philosopher", sans-serif; color: #c8172b; flex: 1; letter-spacing: .03em; }
  .mds-goal .c { font-weight: 700; font-size: 26px; }
  .mds-goal svg { display: block; width: 100%; height: auto; margin-top: 6px; }
  .mds-goal .new { stroke-dasharray: 12; stroke-dashoffset: 12; animation: mdsStitch .5s ease-out var(--d) forwards; }
  @keyframes mdsStitch { to { stroke-dashoffset: 0; } }
  .mds-goal.done { animation: mdsDone 1.2s ease-in-out 3; }
  @keyframes mdsDone { 50% { box-shadow: 0 12px 30px rgba(0,0,0,.4), 0 0 46px rgba(255,210,63,.95); } }

  /* 📜 титри: сувій-рушник розгортається, імена пливуть угору */
  .mds-cred { position: absolute; left: 50%; top: 40px; width: 980px; margin-left: -490px; z-index: 80; pointer-events: none; }
  .mds-rod { position: relative; height: 26px; margin: 0 -26px; border-radius: 13px; background: linear-gradient(180deg, #a9743a, #6e4419 60%, #4e2f10); box-shadow: 0 6px 14px rgba(0,0,0,.45); z-index: 2; }
  .mds-rod::before, .mds-rod::after { content: ""; position: absolute; top: -6px; width: 38px; height: 38px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #f0c27a, #8a5a26 70%); }
  .mds-rod::before { left: -14px; } .mds-rod::after { right: -14px; }
  .mds-sheet { position: relative; height: 0; overflow: hidden; background-color: #f2e8d3; color: #2b1d13; transition: height 1.4s cubic-bezier(.3,.9,.3,1);
    background-image: repeating-linear-gradient(0deg, rgba(120,88,48,.07) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(120,88,48,.05) 0 1px, transparent 1px 3px);
    border: 30px solid transparent; border-top-width: 0; border-bottom-width: 0; border-image: url(/assets/vyshyvanka.svg) 0 48 round; box-shadow: 0 20px 50px rgba(0,0,0,.5);
    -webkit-mask: linear-gradient(transparent, #000 60px, #000 calc(100% - 60px), transparent); mask: linear-gradient(transparent, #000 60px, #000 calc(100% - 60px), transparent); }
  .mds-cred.open .mds-sheet { height: 860px; }
  .mds-roll { padding: 120px 40px 140px; text-align: center; font-family: "Philosopher", "Manrope", sans-serif; will-change: transform; }
  .mds-roll h1 { font: 400 56px/1.1 "Ruslan Display", "Philosopher", sans-serif; color: #c8172b; margin: 0 0 6px; }
  .mds-roll .sub { font-size: 26px; color: #6a5544; margin-bottom: 40px; }
  .mds-roll h2 { font: 400 32px "Ruslan Display", "Philosopher", sans-serif; color: #c8172b; margin: 44px 0 14px; letter-spacing: .03em; }
  .mds-roll h2::before, .mds-roll h2::after { content: " ✖ "; color: #2b1d13; font-size: .6em; vertical-align: middle; }
  .mds-roll .names { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 26px; font-size: 32px; font-weight: 700; }
  .mds-roll .names span small { font-size: .6em; color: #8b7763; font-weight: 400; margin-left: 6px; }
  .mds-roll .end { margin-top: 60px; font-size: 30px; }
  .mds-roll .end img { width: 120px; display: block; margin: 0 auto 10px; animation: mdsSpin 10s linear infinite; }
  @keyframes mdsSpin { to { transform: rotate(360deg); } }
  .mds-cred.close .mds-sheet { height: 0; }`;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function injectCss() { if (document.getElementById('mds-css')) return; const s = el('style'); s.id = 'mds-css'; s.textContent = CSS; document.head.appendChild(s); }

  // квіти поля: колір пелюсток, серединка, кількість пелюсток
  const FLOWER = {
    follow: { p: '#ffc531', s: '#e59a00', c: '#6b3f14', n: 14, r: 1 },        // соняшник
    sub: { p: '#ffc531', s: '#e59a00', c: '#6b3f14', n: 18, r: 1.4 },          // великий соняшник
    gift: { p: '#3b6fe0', s: '#1f47a8', c: '#4a2f7a', n: 12, r: 1.1 },         // волошка
    raid: { p: '#e1262f', s: '#a5141b', c: '#2a1a1a', n: 6, r: 1.5, round: true }, // мак
    bits: { p: '#ffd23f', s: '#b07a00', c: '#c98a00', n: 16, r: 1.2, gold: true }, // золотий
    drop: { p: '#ffffff', s: '#d5d5d5', c: '#ffc531', n: 12, r: .8 },          // ромашка
  };
  function flowerSvg(kind, h) {
    const f = FLOWER[kind] || FLOWER.drop;
    const petals = Array.from({ length: f.n }, (_, i) => f.round
      ? `<ellipse cx="30" cy="12" rx="11" ry="12" fill="${f.p}" stroke="${f.s}" stroke-width="1.5" transform="rotate(${i * 360 / f.n} 30 26)"/>`
      : `<ellipse cx="30" cy="12" rx="4.2" ry="11" fill="${f.p}" stroke="${f.s}" stroke-width="1.2" transform="rotate(${i * 360 / f.n} 30 26)"/>`).join('');
    const stem = h;
    return `<svg viewBox="0 0 60 ${52 + stem}" xmlns="http://www.w3.org/2000/svg">
      <path d="M30 40 C 28 ${40 + stem * .4}, 32 ${40 + stem * .7}, 30 ${52 + stem}" stroke="#3f9c3a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M30 ${42 + stem * .6} C 22 ${36 + stem * .6}, 14 ${40 + stem * .6}, 8 ${34 + stem * .6} C 16 ${30 + stem * .6}, 24 ${34 + stem * .6}, 30 ${40 + stem * .6} Z" fill="#4cb944"/>
      ${petals}<circle cx="30" cy="26" r="${f.round ? 8 : 9}" fill="${f.c}"/>${f.gold ? '<circle cx="30" cy="26" r="20" fill="none" stroke="#fff2b0" stroke-width="1.5" opacity=".7"/>' : ''}</svg>`;
  }
  const H = { s: 70, m: 110, l: 150 };

  function create(root) {
    injectCss();
    const field = el('div', 'mds-field off'); field.appendChild(el('div', 'mds-grass')); root.appendChild(field);
    const goalEl = el('div', 'mds-goal off'); root.appendChild(goalEl);
    let fState = { enabled: false, flowers: [] }, shown = 0, gState = null, lastCount = -1, credEl = null, credT = [];

    function flowerEl(f, i, fresh) {
      const big = (FLOWER[f.k] || FLOWER.drop).r, fh = H[fState.size] || H.m;
      const rnd = n => { let x = Math.sin((i + 1) * 9301 + n * 49297) * 233280; return x - Math.floor(x); };
      const w = Math.round(fh * .42 * big), stem = Math.round(fh * (.35 + rnd(1) * .55) / big * 1.2);
      const d = el('div', 'mds-f' + (fresh ? '' : ' old'));
      d.style.left = (20 + ((i * .6180339887) % 1) * 1880) + 'px';
      d.style.setProperty('--w', w + 'px'); d.style.setProperty('--sw', (3 + rnd(2) * 2) + 's'); d.style.setProperty('--sd', -(rnd(3) * 4) + 's');
      d.style.zIndex = Math.round(rnd(4) * 10);
      d.innerHTML = flowerSvg(f.k, stem);
      if (fresh && f.n) d.appendChild(el('div', 'mds-lbl', f.n));
      return d;
    }
    function drawField(s) {
      fState = s || fState;
      field.style.setProperty('--fh', (H[fState.size] || H.m) + 'px');
      field.classList.toggle('off', !fState.enabled);
      field.querySelectorAll('.mds-f').forEach(x => x.remove());
      (fState.flowers || []).forEach((f, i) => field.appendChild(flowerEl(f, i, false)));
      shown = (fState.flowers || []).length;
    }
    function addFlower(f) {
      if (!fState.flowers) fState.flowers = [];
      fState.flowers.push(f);
      if (fState.flowers.length > 160) { fState.flowers = fState.flowers.slice(-160); return drawField(); }
      if (fState.enabled) field.appendChild(flowerEl(f, fState.flowers.length - 1, true));
    }

    function drawGoal(g) {
      gState = g;
      if (!g || !g.enabled) { goalEl.classList.add('off'); lastCount = -1; return; }
      goalEl.className = 'mds-goal ' + (['tl', 'tc', 'tr'].includes(g.pos) ? g.pos : 'tc');
      const target = Math.max(1, g.target | 0), count = Math.max(0, g.count | 0);
      const unit = Math.max(1, Math.ceil(target / 90)), cells = Math.ceil(target / unit), filled = Math.min(cells, Math.floor(count / unit));
      const cols = Math.min(cells, 30), rows = Math.ceil(cells / cols), S = 12;
      const prevFilled = lastCount < 0 ? filled : Math.min(cells, Math.floor(lastCount / unit));
      let paths = '';
      for (let i = 0; i < cells; i++) {
        const x = (i % cols) * S, y = Math.floor(i / cols) * S;
        if (i < filled) {
          const col = (Math.floor(i / 3) % 3 === 1) ? '#1c1418' : '#c8172b';
          const fresh = i >= prevFilled;
          paths += `<path class="${fresh ? 'new' : ''}" style="--d:${fresh ? (i - prevFilled) * .12 : 0}s" d="M${x + 2} ${y + 2}l8 8M${x + 10} ${y + 2}l-8 8" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`;
        } else paths += `<circle cx="${x + 6}" cy="${y + 6}" r="1.3" fill="rgba(110,72,30,.35)"/>`;
      }
      const done = count >= target;
      goalEl.innerHTML = '';
      const h = el('div', 'h'); h.append(el('span', 't', done ? '✨ ' + (g.title || 'Ціль') + ' — є!' : (g.title || 'Ціль')), el('span', 'c', `${count} / ${target}`)); goalEl.appendChild(h);
      goalEl.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${cols * S} ${rows * S}" style="max-width:${cols * 20}px">${paths}</svg>`);
      if (done && lastCount >= 0 && lastCount < target) goalEl.classList.add('done');
      lastCount = count;
    }

    function credits(d) {
      creditsOff(true);
      const c = el('div', 'mds-cred'), sheet = el('div', 'mds-sheet'), roll = el('div', 'mds-roll');
      roll.appendChild(el('h1', '', d.title || 'Дякую, що були поруч!'));
      roll.appendChild(el('div', 'sub', d.sub || ''));
      const sec = (title, list, fmt) => { if (!list || !list.length) return; roll.appendChild(el('h2', '', title)); const n = el('div', 'names'); list.forEach(x => { const s = el('span', '', x.name || x); if (fmt) { const m = fmt(x); if (m) s.appendChild(el('small', '', m)); } n.appendChild(s); }); roll.appendChild(n); };
      sec('Рейдери', d.raids, x => x.amount ? `${x.amount} глядачів` : '');
      sec('Підписники', d.subs, x => x.months > 1 ? `${x.months} міс.` : '');
      sec('Щедрі душі', d.gifts, x => x.amount ? `🎁 ${x.amount}` : '');
      sec('Золоте насіння', d.bits, x => x.amount ? `✨ ${x.amount}` : '');
      sec('Нові друзі поля', d.follows);
      sec('Модератори', d.mods, x => x.count ? `${x.count} дропів` : '');
      const end = el('div', 'end'); end.innerHTML = '<img src="/assets/sunflower.svg" alt="">'; end.appendChild(document.createTextNode(d.end || 'До зустрічі на наступному стрімі! 🌻')); roll.appendChild(end);
      sheet.appendChild(roll); c.append(el('div', 'mds-rod'), sheet, el('div', 'mds-rod')); root.appendChild(c); credEl = c;
      requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('open')));
      credT.push(setTimeout(() => {
        const dist = Math.max(0, roll.scrollHeight - 860), dur = Math.max(6000, dist / 60 * 1000);
        roll.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-dist}px)` }], { duration: dur, easing: 'linear', fill: 'forwards' });
        credT.push(setTimeout(() => creditsOff(), dur + 4000));
      }, 2200));
    }
    function creditsOff(now) {
      credT.forEach(clearTimeout); credT = [];
      const c = credEl; credEl = null; if (!c) return;
      if (now) return c.remove();
      c.classList.add('close'); setTimeout(() => c.remove(), 1500);
    }
    return { field: drawField, fieldAdd: addFlower, goal: drawGoal, credits, creditsOff };
  }
  window.MDScene = { create, flowerSvg };
})();
