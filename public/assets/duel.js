// ⚔️ Дуелі на оверлеї: смужка внизу стріму, двоє бійців, смужки життя й бій за готовим сценарієм із сервера.
// MDDuel.call(d) — виклик («A викликає B, !так / !ні»), MDDuel.play(d, onEnd) — бій, MDDuel.stop() — прибрати.
(() => {
  const CSS = `
  .dl-wrap { position: fixed; left: 50%; bottom: 16px; width: 1180px; height: 300px; transform: translateX(-50%); z-index: 40; pointer-events: none;
    font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #fff; animation: dlIn .5s cubic-bezier(.2,1.3,.5,1) both; }
  .dl-wrap.out { animation: dlOut .6s ease-in forwards; }
  @keyframes dlIn { from { transform: translate(-50%, 120%); } to { transform: translate(-50%, 0); } }
  @keyframes dlOut { to { transform: translate(-50%, 130%); opacity: 0; } }
  .dl-bg { position: absolute; inset: 0; border-radius: 22px; background: linear-gradient(180deg, rgba(24,16,30,.86), rgba(14,10,20,.92)); box-shadow: 0 16px 50px rgba(0,0,0,.55); overflow: hidden; }
  .dl-bg::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 8px;
    background: repeating-linear-gradient(90deg, #c8172b 0 8px, transparent 8px 11px, #1b1b1b 11px 19px, transparent 19px 22px); opacity: .95; }
  .dl-ground { position: absolute; left: 40px; right: 40px; bottom: 34px; height: 3px; border-radius: 2px; background: linear-gradient(90deg, transparent, rgba(255,197,49,.6), transparent); }
  .dl-hp { position: absolute; top: 20px; width: 430px; }
  .dl-hp.l { left: 26px; } .dl-hp.r { right: 26px; text-align: right; }
  .dl-nm { font-weight: 800; font-size: 22px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 2px 4px rgba(0,0,0,.6); }
  .dl-cl { font-size: 14px; color: #d8cfe8; font-weight: 700; margin-left: 6px; }
  .dl-bar { position: relative; height: 16px; margin-top: 6px; border-radius: 9px; background: rgba(255,255,255,.12); overflow: hidden; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); }
  .dl-bar i { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; border-radius: 9px; background: linear-gradient(90deg, #38d39f, #9be36b); transition: width .35s ease, background .35s; }
  .dl-hp.r .dl-bar i { left: auto; right: 0; }
  .dl-bar i.low { background: linear-gradient(90deg, #ff5a5a, #ffb21c); }
  .dl-bar b { position: absolute; inset: 0; font-size: 12px; line-height: 16px; text-align: center; font-weight: 800; text-shadow: 0 1px 2px rgba(0,0,0,.7); }
  .dl-f { position: absolute; bottom: 36px; width: 120px; height: 160px; transition: transform .28s cubic-bezier(.3,1.4,.6,1), opacity .5s; }
  .dl-f.l { left: 300px; } .dl-f.r { left: 760px; }
  .dl-f svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 6px 6px rgba(0,0,0,.45)); }
  .dl-f.r svg { transform: scaleX(-1); }
  .dl-f.idle svg { animation: dlBob 1.4s ease-in-out infinite; }
  @keyframes dlBob { 50% { transform: translateY(-4px); } }
  .dl-f.r.idle svg { animation-name: dlBobR; } @keyframes dlBobR { 0%, 100% { transform: scaleX(-1); } 50% { transform: scaleX(-1) translateY(-4px); } }
  .dl-f.hurt svg { animation: dlHurt .35s ease; } @keyframes dlHurt { 20% { filter: drop-shadow(0 0 0 #f00) brightness(1.8) saturate(.2); } 40% { transform: translateX(-8px); } 70% { transform: translateX(6px); } }
  .dl-f.r.hurt svg { animation-name: dlHurtR; } @keyframes dlHurtR { 20% { filter: brightness(1.8) saturate(.2); transform: scaleX(-1); } 40% { transform: scaleX(-1) translateX(-8px); } 70% { transform: scaleX(-1) translateX(6px); } 100% { transform: scaleX(-1); } }
  .dl-f.dead { transform: rotate(-78deg) translateY(20px) !important; opacity: .55; }
  .dl-f.r.dead { transform: rotate(78deg) translateY(20px) !important; }
  .dl-f.win svg { animation: dlWin .6s ease-in-out 4; } @keyframes dlWin { 50% { transform: translateY(-26px); } }
  .dl-f.r.win svg { animation-name: dlWinR; } @keyframes dlWinR { 0%, 100% { transform: scaleX(-1); } 50% { transform: scaleX(-1) translateY(-26px); } }
  .dl-pop { position: absolute; bottom: 186px; z-index: 3; font-weight: 900; font-size: 30px; white-space: nowrap; transform: translateX(-50%); text-shadow: 0 3px 0 rgba(0,0,0,.45), 0 0 14px rgba(0,0,0,.4); animation: dlPop 1.1s ease-out forwards; }
  .dl-pop.crit { font-size: 40px; color: #ffd23f; } .dl-pop.dmg { color: #ff6b6b; } .dl-pop.blk { color: #9fd6ff; } .dl-pop.ddg { color: #c6f7d6; } .dl-pop.sp { color: #d7a6ff; }
  @keyframes dlPop { 0% { opacity: 0; transform: translate(-50%, 20px) scale(.6); } 15% { opacity: 1; transform: translate(-50%, 0) scale(1.15); } 30% { transform: translate(-50%, -6px) scale(1); } 100% { opacity: 0; transform: translate(-50%, -26px); } }
  .dl-proj { position: absolute; bottom: 120px; font-size: 34px; transition: left .42s linear; }
  .dl-vs { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font: 900 74px/1 "Manrope", sans-serif; color: #ffc531; text-shadow: 0 4px 0 #8a5a00, 0 0 30px rgba(255,197,49,.6); animation: dlVs 1.8s ease-out forwards; }
  @keyframes dlVs { 0% { transform: translate(-50%, -50%) scale(3); opacity: 0; } 25% { transform: translate(-50%, -50%) scale(1); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(-50%, -50%) scale(.6); opacity: 0; } }
  .dl-ban { position: absolute; left: 50%; top: 118px; z-index: 4; transform: translateX(-50%); padding: 10px 26px; border-radius: 16px; background: linear-gradient(180deg, #ffd96a, #ffb21c); color: #2a1a00;
    font: 900 30px/1.1 "Manrope", sans-serif; white-space: nowrap; box-shadow: 0 8px 24px rgba(0,0,0,.4); animation: dlBan .6s cubic-bezier(.2,1.6,.5,1) both; max-width: 760px; overflow: hidden; text-overflow: ellipsis; }
  .dl-ban small { display: block; font-size: 15px; font-weight: 800; opacity: .8; text-align: center; }
  @keyframes dlBan { from { transform: translateX(-50%) scale(.2); opacity: 0; } }
  .dl-conf { position: absolute; top: 90px; width: 9px; height: 14px; border-radius: 2px; animation: dlConf 1.8s ease-out forwards; }
  @keyframes dlConf { to { transform: translate(var(--x), 190px) rotate(620deg); opacity: 0; } }
  .dl-call { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 39; padding: 14px 26px; border-radius: 18px; background: rgba(20,14,26,.9); color: #fff; pointer-events: none;
    font: 800 24px/1.3 "Manrope", sans-serif; box-shadow: 0 12px 34px rgba(0,0,0,.5); border-top: 6px solid #c8172b; animation: dlIn .45s cubic-bezier(.2,1.3,.5,1) both; white-space: nowrap; }
  .dl-call .hint { display: block; font-size: 16px; color: #ffd23f; margin-top: 3px; }
  .dl-call.out { animation: dlOut .5s ease-in forwards; }
  .md-lite .dl-bg { box-shadow: none; } .md-lite .dl-conf { display: none; }`;
  let styled = false;
  function style() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // бійці: проста фігурка в кольорі ніка + спорядження класу
  function fighterSvg(cls, color) {
    const c = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#3d8bff';
    const body = `<path d="M44 150 L48 118 M76 150 L72 118" stroke="#2a1d14" stroke-width="9" stroke-linecap="round"/>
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
    const hp = (f, side) => `<div class="dl-hp ${side}"><div class="dl-nm" style="color:${esc(f.color) || '#fff'}">${side === 'l' ? '' : `<span class="dl-cl">${esc((C[f.cls] || {}).icon || '')} ${esc((C[f.cls] || {}).name || '')}</span> `}${esc(f.name)}${side === 'l' ? ` <span class="dl-cl">${esc((C[f.cls] || {}).icon || '')} ${esc((C[f.cls] || {}).name || '')}</span>` : ''}</div>
      <div class="dl-bar"><i></i><b>${f.max} / ${f.max}</b></div></div>`;
    root.innerHTML = `<div class="dl-bg"><div class="dl-ground"></div></div>${hp(F[0], 'l')}${hp(F[1], 'r')}
      <div class="dl-f l idle">${fighterSvg(F[0].cls, F[0].color)}</div><div class="dl-f r idle">${fighterSvg(F[1].cls, F[1].color)}</div><div class="dl-vs">VS</div>`;
    document.body.appendChild(root);
    const fig = [root.querySelector('.dl-f.l'), root.querySelector('.dl-f.r')];
    const bars = [...root.querySelectorAll('.dl-bar')];
    const X = [360, 820];   // центри бійців
    const setHp = (i, v) => { const b = bars[i], w = Math.max(0, v / F[i].max * 100); b.firstElementChild.style.width = w + '%'; b.firstElementChild.classList.toggle('low', w < 35); b.lastElementChild.textContent = `${v} / ${F[i].max}`; };
    await sleep(T.intro); if (my !== run) return;
    for (const t of d.turns) {
      if (my !== run) return;
      const a = t.by, b = 1 - a, cls = F[a].cls, dir = a === 0 ? 1 : -1;
      if (t.kind === 'stunned') { pop(X[a], '💫 приголомшений', 'sp'); await sleep(T.turn); continue; }
      const ranged = cls === 'archer' || cls === 'mage';
      fig[a].classList.remove('idle');
      if (ranged) {
        fig[a].style.transform = `translateX(${-dir * 10}px)`;
        const pr = document.createElement('div'); pr.className = 'dl-proj'; pr.textContent = cls === 'archer' ? '➶' : '🔮';
        if (cls === 'archer' && dir < 0) pr.style.transform = 'scaleX(-1)';
        pr.style.left = (X[a] + dir * 50) + 'px'; root.appendChild(pr);
        await sleep(30); pr.style.left = (X[b] - dir * 30) + 'px';
        await sleep(420); pr.remove();
      } else {
        fig[a].style.transform = `translateX(${dir * (Math.abs(X[b] - X[a]) - 130)}px)`;
        await sleep(300);
      }
      if (my !== run) return;
      if (t.kind === 'dodge') { fig[b].style.transform = `translateX(${dir * 46}px) translateY(-14px)`; pop(X[b], 'УХИЛИВСЯ!', 'ddg'); }
      else if (t.kind === 'block') { pop(X[b], `🛡 БЛОК -${t.dmg}`, 'blk'); fig[b].style.transform = `translateX(${dir * 8}px)`; }
      else { fig[b].classList.remove('hurt'); void fig[b].offsetWidth; fig[b].classList.add('hurt'); pop(X[b], (t.kind === 'crit' ? 'КРИТ! ' : t.hit ? '+ ' : '') + '-' + t.dmg, t.kind === 'crit' ? 'crit' : 'dmg'); if (t.spell) setTimeout(() => pop(X[b], '✨ чари!', 'sp'), 300); }
      setHp(0, t.hp[0]); setHp(1, t.hp[1]);
      await sleep(Math.max(120, T.turn - (ranged ? 450 : 300) - 120));
      fig[a].style.transform = ''; fig[b].style.transform = '';
      await sleep(120);
    }
    if (my !== run) return;
    const w = d.winner, l = 1 - w;
    fig[l].classList.add('dead'); fig[w].classList.remove('idle'); fig[w].classList.add('win');
    const ban = document.createElement('div'); ban.className = 'dl-ban';
    ban.innerHTML = `🏆 ${esc(F[w].name)} перемагає!<small>${esc((C[F[w].cls] || {}).icon || '')} ${esc((C[F[w].cls] || {}).name || '')} · лишилось ${d.turns.length ? d.turns[d.turns.length - 1].hp[w] : F[w].max} HP</small>`;
    root.appendChild(ban);
    const CC = ['#ffc531', '#3d8bff', '#ff5a8a', '#38d39f', '#fff'];
    for (let i = 0; i < 28; i++) { const k = document.createElement('i'); k.className = 'dl-conf'; k.style.left = (440 + Math.random() * 300) + 'px'; k.style.background = CC[i % CC.length]; k.style.setProperty('--x', (Math.random() * 300 - 150) + 'px'); k.style.animationDelay = (Math.random() * .4) + 's'; root.appendChild(k); }
    if (onEnd) try { onEnd(F[w]); } catch {}
    await sleep(T.outro - 600); if (my !== run) return;
    stop();
  }
  window.MDDuel = { play, call, stop, fighterSvg };
})();
