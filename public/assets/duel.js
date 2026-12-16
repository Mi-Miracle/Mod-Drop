// ⚔️ Дуелі на оверлеї: смужка внизу стріму, двоє бійців, смужки життя й бій за готовим сценарієм із сервера.
// MDDuel.call(d) — виклик («A викликає B, !так / !ні»), MDDuel.play(d, onEnd) — бій, MDDuel.stop() — прибрати.
(() => {
  const Z = .75;   // загальний масштаб дуелі
  const CSS = `
  .dl-wrap, .dl-call { --dlz: ${Z}; }
  .dl-wrap { position: fixed; left: 0; right: 0; bottom: 0; height: 210px; zoom: var(--dlz); z-index: 40; pointer-events: none;
    font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #fff; }
  .dl-wrap.out { animation: dlOut .6s ease-in forwards; }
  @keyframes dlIn { from { transform: translate(-50%, 120%); } to { transform: translate(-50%, 0); } }
  @keyframes dlOut { to { opacity: 0; } }
  .dl-u { position: absolute; bottom: 2px; width: 0; height: 96px; transition: left .3s linear; }
  .dl-u.go { transition-duration: var(--go); }
  .dl-hp { position: absolute; bottom: 100px; width: 150px; margin-left: -75px; text-align: center; transition: left .6s linear; }
  .dl-nm { font-weight: 800; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 3px #000, 0 0 6px #000; }
  .dl-bar { position: relative; width: 100px; height: 11px; margin: 3px auto 0; border-radius: 6px; background: rgba(0,0,0,.6); overflow: hidden; box-shadow: 0 0 0 1px rgba(255,255,255,.35); }
  .dl-bar i { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; background: linear-gradient(90deg, #38d39f, #9be36b); transition: width .35s ease, background .35s; }
  .dl-bar i.low { background: linear-gradient(90deg, #ff5a5a, #ffb21c); }
  .dl-bar b { position: absolute; inset: 0; font-size: 9px; line-height: 11px; font-weight: 800; text-shadow: 0 1px 2px #000; }
  .dl-f { position: absolute; bottom: 0; left: -36px; width: 72px; height: 96px; transition: transform .28s cubic-bezier(.3,1.4,.6,1), opacity .5s; }
  .dl-f svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 3px 4px rgba(0,0,0,.55)); }
  .dl-f.r svg { transform: scaleX(-1); }
  .dl-f.idle svg { animation: dlBob 1.4s ease-in-out infinite; }
  @keyframes dlBob { 50% { transform: translateY(-3px); } }
  .dl-f.r.idle svg { animation-name: dlBobR; } @keyframes dlBobR { 0%, 100% { transform: scaleX(-1); } 50% { transform: scaleX(-1) translateY(-3px); } }
  .dl-u.walk .dl-leg { animation: dlStep .36s ease-in-out infinite alternate; }
  .dl-u.walk .dl-leg.b { animation-direction: alternate-reverse; }
  .dl-leg.a { transform-origin: 48px 118px; } .dl-leg.b { transform-origin: 72px 118px; }
  @keyframes dlStep { from { transform: rotate(28deg); } to { transform: rotate(-28deg); } }
  .dl-f.hurt svg { animation: dlHurt .35s ease; } @keyframes dlHurt { 20% { filter: drop-shadow(0 0 0 #f00) brightness(1.8) saturate(.2); } 40% { transform: translateX(-5px); } 70% { transform: translateX(4px); } }
  .dl-f.r.hurt svg { animation-name: dlHurtR; } @keyframes dlHurtR { 20% { filter: brightness(1.8) saturate(.2); transform: scaleX(-1); } 40% { transform: scaleX(-1) translateX(-5px); } 70% { transform: scaleX(-1) translateX(4px); } 100% { transform: scaleX(-1); } }
  .dl-f.dead { transform: rotate(-82deg) translateX(-8px) !important; opacity: .55; }
  .dl-f.r.dead { transform: rotate(82deg) translateX(8px) !important; }
  .dl-f.win svg { animation: dlWin .6s ease-in-out 4; } @keyframes dlWin { 50% { transform: translateY(-16px); } }
  .dl-f.r.win svg { animation-name: dlWinR; } @keyframes dlWinR { 0%, 100% { transform: scaleX(-1); } 50% { transform: scaleX(-1) translateY(-16px); } }
  .dl-pop { position: absolute; bottom: 140px; z-index: 3; font-weight: 900; font-size: 18px; white-space: nowrap; transform: translateX(-50%); text-shadow: 0 2px 0 rgba(0,0,0,.6), 0 0 8px #000; animation: dlPop 1.1s ease-out forwards; }
  .dl-pop.crit { font-size: 23px; color: #ffd23f; } .dl-pop.dmg { color: #ff6b6b; } .dl-pop.blk { color: #9fd6ff; } .dl-pop.ddg { color: #c6f7d6; } .dl-pop.sp { color: #d7a6ff; }
  @keyframes dlPop { 0% { opacity: 0; transform: translate(-50%, 12px) scale(.6); } 15% { opacity: 1; transform: translate(-50%, 0) scale(1.15); } 30% { transform: translate(-50%, -4px) scale(1); } 100% { opacity: 0; transform: translate(-50%, -20px); } }
  .dl-proj { position: absolute; bottom: 48px; font-size: 22px; transition: left .42s linear; }
  .dl-ban { position: absolute; bottom: 142px; z-index: 4; transform: translateX(-50%); padding: 5px 14px; border-radius: 12px; background: linear-gradient(180deg, #ffd96a, #ffb21c); color: #2a1a00;
    font: 900 17px/1.15 "Manrope", sans-serif; white-space: nowrap; box-shadow: 0 6px 16px rgba(0,0,0,.4); animation: dlBan .6s cubic-bezier(.2,1.6,.5,1) both; }
  .dl-ban small { display: block; font-size: 11px; font-weight: 800; opacity: .8; text-align: center; }
  @keyframes dlBan { from { transform: translateX(-50%) scale(.2); opacity: 0; } }
  .dl-conf { position: absolute; bottom: 110px; width: 6px; height: 9px; border-radius: 2px; animation: dlConf 1.8s ease-out forwards; }
  @keyframes dlConf { to { transform: translate(var(--x), 100px) rotate(620deg); opacity: 0; } }
  .dl-call { position: fixed; left: 50%; bottom: 10px; transform: translateX(-50%); z-index: 39; padding: 8px 16px; border-radius: 12px; background: rgba(20,14,26,.9); color: #fff; pointer-events: none;
    font: 800 16px/1.3 "Manrope", sans-serif; box-shadow: 0 8px 22px rgba(0,0,0,.5); border-top: 4px solid #c8172b; animation: dlIn .45s cubic-bezier(.2,1.3,.5,1) both; white-space: nowrap; }
  .dl-call .hint { display: block; font-size: 12px; color: #ffd23f; margin-top: 2px; }
  .dl-call.out { animation: dlFade .5s ease-in forwards; } @keyframes dlFade { to { opacity: 0; } }
  .md-lite .dl-conf { display: none; }`;
  let styled = false;
  function style() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // бійці: проста фігурка в кольорі ніка + спорядження класу
  function fighterSvg(cls, color) {
    const c = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#3d8bff';
    const body = `<path class="dl-leg a" d="M44 150 L48 118" stroke="#2a1d14" stroke-width="9" stroke-linecap="round"/><path class="dl-leg b" d="M76 150 L72 118" stroke="#2a1d14" stroke-width="9" stroke-linecap="round"/>
      <rect x="36" y="70" width="48" height="54" rx="16" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width="3"/>
      <path d="M40 92 h40" stroke="rgba(255,255,255,.35)" stroke-width="3"/>
      <circle cx="60" cy="46" r="24" fill="#f3c9a0" stroke="rgba(0,0,0,.3)" stroke-width="3"/>
      <circle cx="68" cy="44" r="3.2" fill="#1b1b1b"/><circle cx="54" cy="44" r="3.2" fill="#1b1b1b"/><path d="M55 56 q6 4 12 0" stroke="#7a3b1c" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    const gear = {
      // козак: оселедець, вуса, шабля
      kozak: `<path d="M56 22 C 50 10, 66 4, 70 14 C 64 12, 60 16, 62 24 Z" fill="#2a1d14"/><path d="M50 53 q5 6 10 0 q5 6 10 0" stroke="#2a1d14" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M84 96 C 104 84, 112 62, 108 40" stroke="#dfe6ee" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="80" y="92" width="12" height="7" rx="2" fill="#c98a00"/>
        <rect x="36" y="104" width="48" height="7" fill="#c8172b"/>`,
      // лучник: каптур і лук
      archer: `<path d="M34 50 C 32 14, 88 14, 86 50 C 82 30, 38 30, 34 50 Z" fill="#2e7d3a"/><path d="M92 40 C 116 60, 116 100, 92 120" stroke="#8a5a2b" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M92 40 L92 120" stroke="#eee" stroke-width="1.5"/>`,
      // характерник: шапка-кучма й посох з вогником
      mage: `<path d="M38 30 C 40 6, 80 6, 82 30 Z" fill="#3b2a1a"/><circle cx="60" cy="14" r="4" fill="#ffd23f"/><path d="M96 130 L100 46" stroke="#6b4a2b" stroke-width="5" stroke-linecap="round"/>
        <circle cx="100" cy="40" r="9" fill="#b06bff"/><circle cx="100" cy="40" r="15" fill="#b06bff" opacity=".3"/>`,
      // монах: пов'язка й кастети
      monk: `<path d="M36 40 h48" stroke="#ffb21c" stroke-width="6"/><path d="M84 42 l10 -6" stroke="#ffb21c" stroke-width="4" stroke-linecap="round"/>
        <rect x="80" y="80" width="18" height="14" rx="4" fill="#c0c7cf" stroke="#6b737c" stroke-width="2"/><rect x="22" y="80" width="18" height="14" rx="4" fill="#c0c7cf" stroke="#6b737c" stroke-width="2"/>
        <path d="M80 84 h18 M22 84 h18" stroke="#6b737c" stroke-width="1.5"/>`,
      // богатир: шолом, щит і булава
      bogatyr: `<path d="M34 40 C 34 14, 86 14, 86 40 Z" fill="#9aa4ae" stroke="#5c646c" stroke-width="2.5"/><path d="M60 8 L60 20" stroke="#5c646c" stroke-width="4"/><path d="M58 36 v14" stroke="#5c646c" stroke-width="4"/>
        <path d="M14 78 C 14 70, 40 70, 40 78 L40 104 C 40 116, 27 124, 27 124 C 27 124, 14 116, 14 104 Z" fill="#c8172b" stroke="#7d0d18" stroke-width="3"/><path d="M27 82 v32 M18 96 h18" stroke="#ffd23f" stroke-width="3"/>
        <path d="M86 98 L104 66" stroke="#6b4a2b" stroke-width="5" stroke-linecap="round"/><circle cx="106" cy="62" r="9" fill="#8a9199" stroke="#4d545b" stroke-width="2"/>`,
    }[cls] || '';
    return `<svg viewBox="0 0 120 160">${body}${gear}</svg>`;
  }

  let root = null, callEl = null, callT = 0, run = 0;
  function stop() {
    run++;
    if (root) { const r = root; root = null; r.classList.add('out'); setTimeout(() => r.remove(), 700); }
    hideCall();
  }
  function hideCall() { clearTimeout(callT); if (callEl) { const c = callEl; callEl = null; c.classList.add('out'); setTimeout(() => c.remove(), 600); } }
  function call(d) {
    style(); hideCall(); if (root) return;
    callEl = document.createElement('div'); callEl.className = 'dl-call';
    callEl.innerHTML = `⚔️ <span style="color:${esc(d.ac) || '#ffd23f'}">${esc(d.a)}</span> викликає <span style="color:${esc(d.bc) || '#9fd6ff'}">${esc(d.b)}</span> на дуель!<span class="hint">${esc(d.b)}, пиши в чат !так або !ні · <b class="sec">${d.sec}</b> с</span>`;
    document.body.appendChild(callEl);
    let s = d.sec; const sec = callEl.querySelector('.sec');
    const tick = () => { s--; if (!callEl) return; if (s <= 0) return hideCall(); sec.textContent = s; callT = setTimeout(tick, 1000); };
    callT = setTimeout(tick, 1000);
  }
  function pop(x, text, cls) {
    if (!root) return;
    const p = document.createElement('div'); p.className = 'dl-pop ' + cls; p.textContent = text; p.style.left = x + 'px';
    root.appendChild(p); setTimeout(() => p.remove(), 1200);
  }
  async function play(d, onEnd) {
    style(); hideCall();
    if (root) root.remove();
    const my = ++run, T = d.timing || { intro: 2200, turn: 850, outro: 5200 };
    const C = d.classes || {}, F = d.fighters;
    root = document.createElement('div'); root.className = 'dl-wrap';
    const hp = f => `<div class="dl-hp"><div class="dl-nm" style="color:${esc(f.color) || '#fff'}">${esc((C[f.cls] || {}).icon || '')} ${esc(f.name)}</div><div class="dl-bar"><i></i><b>${f.max} / ${f.max}</b></div></div>`;
    root.innerHTML = `${hp(F[0])}${hp(F[1])}<div class="dl-u"><div class="dl-f l">${fighterSvg(F[0].cls, F[0].color)}</div></div><div class="dl-u"><div class="dl-f r">${fighterSvg(F[1].cls, F[1].color)}</div></div>`;
    document.body.appendChild(root);
    const unit = [...root.querySelectorAll('.dl-u')], fig = [root.querySelector('.dl-f.l'), root.querySelector('.dl-f.r')];
    const tags = [...root.querySelectorAll('.dl-hp')], bars = [...root.querySelectorAll('.dl-bar')];
    const W = window.innerWidth / Z, X = [W / 2 - 110, W / 2 + 110], walkT = [];   // X — де зараз стоїть кожен боєць
    // пройти до точки: ноги крокують, поки боєць іде
    const walk = (i, x, ms) => {
      const u = unit[i]; clearTimeout(walkT[i]);
      u.style.setProperty('--go', ms + 'ms'); u.classList.add('go', 'walk'); fig[i].classList.remove('idle'); u.style.left = x + 'px';
      walkT[i] = setTimeout(() => { u.classList.remove('walk'); fig[i].classList.add('idle'); }, ms);
    };
    const setHp = (i, v) => { const b = bars[i], w = Math.max(0, v / F[i].max * 100); b.firstElementChild.style.width = w + '%'; b.firstElementChild.classList.toggle('low', w < 35); b.lastElementChild.textContent = `${v} / ${F[i].max}`; };
    // виходять із країв екрана назустріч одне одному
    unit[0].style.left = '-60px'; unit[1].style.left = (W + 60) + 'px'; tags.forEach((t, i) => t.style.left = X[i] + 'px');
    tags.forEach(t => t.style.opacity = 0); void root.offsetWidth;
    walk(0, X[0], T.intro - 200); walk(1, X[1], T.intro - 200);
    await sleep(T.intro); if (my !== run) return;
    tags.forEach(t => { t.style.opacity = 1; });
    let n = 0;
    for (const t of d.turns) {
      if (my !== run) return;
      const a = t.by, b = 1 - a, cls = F[a].cls, dir = a === 0 ? 1 : -1;
      if (t.kind === 'stunned') { pop(X[a], '💫 приголомшений', 'sp'); await sleep(T.turn); continue; }
      const ranged = cls === 'archer' || cls === 'mage';
      // кожні три ходи бійка переходить в інше місце вздовж нижнього краю
      if (n++ % 3 === 2) { const c = W * (.2 + Math.random() * .6); X[0] = c - 110; X[1] = c + 110; tags.forEach((g, i) => g.style.left = X[i] + 'px'); walk(b, X[b], 600); }
      fig[a].classList.remove('idle');
      if (ranged) {
        walk(a, X[a], 300);
        fig[a].style.transform = `translateX(${-dir * 6}px)`;
        const pr = document.createElement('div'); pr.className = 'dl-proj'; pr.textContent = cls === 'archer' ? '➶' : '🔮';
        if (cls === 'archer' && dir < 0) pr.style.transform = 'scaleX(-1)';
        pr.style.left = (X[a] + dir * 24) + 'px'; root.appendChild(pr);
        await sleep(30); pr.style.left = (X[b] - dir * 20) + 'px';
        await sleep(420); pr.remove();
      } else {
        walk(a, X[b] - dir * 62, 300);
        await sleep(300);
      }
      if (my !== run) return;
      if (t.kind === 'dodge') { fig[b].style.transform = `translateX(${dir * 28}px) translateY(-10px)`; pop(X[b], 'УХИЛИВСЯ!', 'ddg'); }
      else if (t.kind === 'block') { pop(X[b], `🛡 БЛОК -${t.dmg}`, 'blk'); fig[b].style.transform = `translateX(${dir * 5}px)`; }
      else { fig[b].classList.remove('hurt'); void fig[b].offsetWidth; fig[b].classList.add('hurt'); pop(X[b], (t.kind === 'crit' ? 'КРИТ! ' : t.hit ? '+ ' : '') + '-' + t.dmg, t.kind === 'crit' ? 'crit' : 'dmg'); if (t.spell) setTimeout(() => pop(X[b], '✨ чари!', 'sp'), 300); }
      setHp(0, t.hp[0]); setHp(1, t.hp[1]);
      await sleep(Math.max(120, T.turn - (ranged ? 450 : 300) - 120));
      fig[a].style.transform = ''; fig[b].style.transform = '';
      if (!ranged) walk(a, X[a], 260);
      await sleep(120);
    }
    if (my !== run) return;
    const w = d.winner, l = 1 - w;
    fig[l].classList.add('dead'); fig[w].classList.remove('idle'); fig[w].classList.add('win');
    const ban = document.createElement('div'); ban.className = 'dl-ban';
    ban.innerHTML = `🏆 ${esc(F[w].name)} перемагає!<small>${esc((C[F[w].cls] || {}).icon || '')} ${esc((C[F[w].cls] || {}).name || '')} · лишилось ${d.turns.length ? d.turns[d.turns.length - 1].hp[w] : F[w].max} HP</small>`;
    ban.style.left = Math.min(W - 140, Math.max(140, X[w])) + 'px';
    root.appendChild(ban);
    const CC = ['#ffc531', '#3d8bff', '#ff5a8a', '#38d39f', '#fff'];
    for (let i = 0; i < 28; i++) { const k = document.createElement('i'); k.className = 'dl-conf'; k.style.left = (X[w] - 50 + Math.random() * 100) + 'px'; k.style.background = CC[i % CC.length]; k.style.setProperty('--x', (Math.random() * 160 - 80) + 'px'); k.style.animationDelay = (Math.random() * .4) + 's'; root.appendChild(k); }
    if (onEnd) try { onEnd(F[w]); } catch {}
    await sleep(T.outro - 600); if (my !== run) return;
    stop();
  }
  window.MDDuel = { play, call, stop, fighterSvg };
})();
