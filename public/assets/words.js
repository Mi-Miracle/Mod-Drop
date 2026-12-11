// 🔤 «Слово дня» на оверлеї: колонка збоку стріму — останні спроби чату, абетка з підказками, таймер і переможець.
(() => {
  const CSS = `
  .wd { position: fixed; top: 50%; right: 26px; width: 340px; transform: translateY(-50%); z-index: 38; pointer-events: none; color: #fff;
    font-family: "Manrope", "Segoe UI", system-ui, sans-serif; animation: wdIn .5s cubic-bezier(.2,1.3,.5,1) both; }
  .wd.left { right: auto; left: 26px; animation-name: wdInL; }
  .wd.out { animation: wdOut .6s ease-in forwards; } .wd.left.out { animation-name: wdOutL; }
  @keyframes wdIn { from { transform: translate(120%, -50%); } to { transform: translate(0, -50%); } }
  @keyframes wdInL { from { transform: translate(-120%, -50%); } to { transform: translate(0, -50%); } }
  @keyframes wdOut { to { transform: translate(130%, -50%); opacity: 0; } } @keyframes wdOutL { to { transform: translate(-130%, -50%); opacity: 0; } }
  .wd-bg { padding: 16px 16px 14px; border-radius: 22px; background: linear-gradient(180deg, rgba(24,16,30,.88), rgba(14,10,20,.93)); box-shadow: 0 16px 50px rgba(0,0,0,.55); position: relative; overflow: hidden; }
  .wd-bg::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 7px; background: repeating-linear-gradient(90deg, #c8172b 0 8px, transparent 8px 11px, #1b1b1b 11px 19px, transparent 19px 22px); }
  .wd-h { display: flex; align-items: center; gap: 8px; margin-top: 4px; font-weight: 900; font-size: 20px; }
  .wd-h .t { margin-left: auto; font-size: 18px; color: #ffd23f; font-variant-numeric: tabular-nums; }
  .wd-tb { height: 5px; border-radius: 3px; background: rgba(255,255,255,.12); margin: 8px 0 10px; overflow: hidden; }
  .wd-tb i { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ffd23f, #ff8a1c); transition: width 1s linear; }
  .wd-hint { display: flex; justify-content: center; gap: 6px; margin: 0 0 8px; font-weight: 900; font-size: 15px; color: #9be36b; min-height: 0; }
  .wd-hint span { width: 26px; text-align: center; border-bottom: 2px solid rgba(255,255,255,.25); }
  .wd-rows { display: grid; gap: 6px; }
  .wd-row { display: grid; grid-template-columns: repeat(5, 46px) 1fr; gap: 5px; align-items: center; height: 46px; }
  .wd-row.new { animation: wdRow .35s ease-out; } @keyframes wdRow { from { opacity: 0; transform: translateY(10px); } }
  .wd-tile { width: 46px; height: 46px; border-radius: 9px; display: grid; place-items: center; font: 900 24px/1 "Manrope", sans-serif; text-transform: uppercase;
    background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 2px rgba(255,255,255,.12); }
  .wd-tile.s0 { background: #3a3542; box-shadow: none; } .wd-tile.s1 { background: #d9a400; box-shadow: none; color: #fff; } .wd-tile.s2 { background: #2f9e57; box-shadow: none; }
  .wd-row.new .wd-tile { animation: wdFlip .5s ease both; } .wd-row.new .wd-tile:nth-child(2) { animation-delay: .08s; } .wd-row.new .wd-tile:nth-child(3) { animation-delay: .16s; } .wd-row.new .wd-tile:nth-child(4) { animation-delay: .24s; } .wd-row.new .wd-tile:nth-child(5) { animation-delay: .32s; }
  @keyframes wdFlip { 0% { transform: rotateX(90deg); } 100% { transform: rotateX(0); } }
  .wd-nm { font-size: 12.5px; font-weight: 800; opacity: .9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-left: 4px; }
  .wd-row.empty .wd-tile { background: rgba(255,255,255,.03); box-shadow: inset 0 0 0 2px rgba(255,255,255,.07); }
  .wd-abc { display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; margin-top: 12px; }
  .wd-abc b { width: 24px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-size: 13px; font-weight: 900; text-transform: uppercase; background: rgba(255,255,255,.12); }
  .wd-abc b.s0 { opacity: .22; } .wd-abc b.s1 { background: #d9a400; } .wd-abc b.s2 { background: #2f9e57; }
  .wd-f { margin-top: 10px; font-size: 13px; font-weight: 700; color: #d8cfe8; text-align: center; }
  .wd-f b { color: #ffd23f; }
  .wd-win { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; background: rgba(14,10,20,.72); animation: wdFade .4s ease both; padding: 20px; }
  @keyframes wdFade { from { opacity: 0; } }
  .wd-win .w { font: 900 46px/1 "Manrope", sans-serif; letter-spacing: 6px; text-transform: uppercase; color: #9be36b; text-shadow: 0 0 24px rgba(155,227,107,.5); }
  .wd-win .w.lost { color: #ffd23f; }
  .wd-win .n { margin-top: 12px; font-size: 22px; font-weight: 900; } .wd-win .s { margin-top: 6px; font-size: 14px; color: #d8cfe8; font-weight: 700; }
  .wd-conf { position: absolute; top: 30%; width: 8px; height: 13px; border-radius: 2px; animation: wdConf 1.8s ease-out forwards; }
  @keyframes wdConf { to { transform: translate(var(--x), 260px) rotate(560deg); opacity: 0; } }
  .md-lite .wd-bg { box-shadow: none; } .md-lite .wd-conf { display: none; }`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };
  const ABC = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';
  const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let el = null, st = null, tick = 0, pos = 'right';

  function build() {
    style(); if (el) el.remove();
    el = document.createElement('div'); el.className = 'wd' + (pos === 'left' ? ' left' : '');
    el.innerHTML = `<div class="wd-bg"><div class="wd-h">🔤 Слово дня <span class="t"></span></div><div class="wd-tb"><i></i></div><div class="wd-hint"></div>
      <div class="wd-rows"></div><div class="wd-abc">${[...ABC].map(c => `<b data-c="${c}">${c}</b>`).join('')}</div>
      <div class="wd-f">Пиши в чат <b>слово з 5 літер</b></div></div>`;
    document.body.appendChild(el);
  }
  function rowHtml(g, isNew) {
    if (!g) return `<div class="wd-row empty">${'<div class="wd-tile"></div>'.repeat(5)}<div></div></div>`;
    return `<div class="wd-row${isNew ? ' new' : ''}">${[...g.w].map((c, i) => `<div class="wd-tile s${g.res[i]}">${esc(c)}</div>`).join('')}<div class="wd-nm" style="color:${esc(g.color) || '#fff'}">${esc(g.name)}</div></div>`;
  }
  function draw(newOne) {
    if (!el || !st) return;
    const rows = st.guesses.slice(-6), out = [];
    for (let i = 0; i < 6; i++) out.push(rowHtml(rows[i], newOne && rows[i] === newOne));
    el.querySelector('.wd-rows').innerHTML = out.join('');
    for (const b of el.querySelectorAll('.wd-abc b')) { const v = st.letters[b.dataset.c]; b.className = v == null ? '' : 's' + v; }
    const h = el.querySelector('.wd-hint');
    h.innerHTML = st.hints.length ? [...Array(5).keys()].map(i => { const x = st.hints.find(k => k.i === i); return `<span>${x ? esc(x.c.toUpperCase()) : ''}</span>`; }).join('') : '';
    el.querySelector('.wd-f').innerHTML = st.count ? `Спроб: <b>${st.count}</b> · гравців: <b>${new Set(st.guesses.map(g => g.login)).size || st.players || 0}</b> · пиши слово з 5 літер` : 'Пиши в чат <b>слово з 5 літер</b>';
  }
  function timer() {
    clearInterval(tick);
    const upd = () => {
      if (!el || !st) return clearInterval(tick);
      const left = Math.max(0, st.endsAt - Date.now()), tot = st.endsAt - st.startedAt;
      el.querySelector('.t').textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
      el.querySelector('.wd-tb i').style.width = (tot ? left / tot * 100 : 0) + '%';
    };
    upd(); tick = setInterval(upd, 1000);
  }
  function start(d) { st = { ...d, guesses: d.guesses || [], letters: d.letters || {}, hints: d.hints || [], count: d.count || 0 }; pos = d.pos || pos; build(); draw(); timer(); }
  function guess(d) { if (!st) return; st.guesses.push(d.guess); if (st.guesses.length > 6) st.guesses = st.guesses.slice(-6); st.letters = d.letters; st.count = d.count; draw(d.guess); }
  function hint(d) { if (!st) return; st.hints.push(d); draw(); }
  function end(d, onWin) {
    clearInterval(tick);
    if (!el) return;
    if (d.stopped) return hide();
    const w = document.createElement('div'); w.className = 'wd-win';
    w.innerHTML = d.winner
      ? `<div><div class="w">${esc(d.answer)}</div><div class="n">🏆 <span style="color:${esc(d.winner.color) || '#fff'}">${esc(d.winner.name)}</span> вгадав!</div><div class="s">спроб чату: ${d.tries} · за ${Math.floor(d.secs / 60)}:${String(d.secs % 60).padStart(2, '0')}</div></div>`
      : `<div><div class="s">⌛ Ніхто не вгадав. Слово було:</div><div class="w lost" style="margin-top:10px">${esc(d.answer)}</div></div>`;
    el.querySelector('.wd-bg').appendChild(w);
    if (d.winner) {
      const C = ['#ffc531', '#3d8bff', '#ff5a8a', '#38d39f', '#fff'];
      for (let i = 0; i < 24; i++) { const k = document.createElement('i'); k.className = 'wd-conf'; k.style.left = (20 + Math.random() * 300) + 'px'; k.style.background = C[i % C.length]; k.style.setProperty('--x', (Math.random() * 160 - 80) + 'px'); k.style.animationDelay = Math.random() * .4 + 's'; el.querySelector('.wd-bg').appendChild(k); }
      if (onWin) try { onWin(); } catch {}
    }
    setTimeout(hide, d.winner ? 8000 : 7000);
  }
  function hide() { clearInterval(tick); st = null; if (!el) return; const e = el; el = null; e.classList.add('out'); setTimeout(() => e.remove(), 700); }
  function setPos(p) { pos = p === 'left' ? 'left' : 'right'; if (el) el.classList.toggle('left', pos === 'left'); }
  window.MDWords = { start, guess, hint, end, hide, setPos };
})();
