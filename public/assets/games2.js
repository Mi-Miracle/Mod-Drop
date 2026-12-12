// 🏁 Перегони соняшників, 🗺 мапа глядачів, ❌⭕ хрестики-нулики — на оверлеї.
(() => {
  const CSS = `
  .rc { position: fixed; z-index: 38; left: 50%; bottom: 40px; transform: translateX(-50%); width: 1320px; pointer-events: none; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #2b1d13; animation: rcIn .6s cubic-bezier(.2,1.3,.5,1) both; }
  @keyframes rcIn { from { transform: translate(-50%, 140%); } } .rc.out { animation: rcOut .5s ease-in forwards; } @keyframes rcOut { to { transform: translate(-50%, 140%); opacity: 0; } }
  .rc-b { padding: 14px 18px 16px; border-radius: 22px; background: #f4ecdb; box-shadow: 0 0 0 5px #c8172b, 0 0 0 9px #f4ecdb, 0 18px 46px rgba(0,0,0,.5); }
  .rc-h { display: flex; align-items: center; gap: 10px; font-weight: 900; font-size: 20px; color: #a3121f; margin-bottom: 8px; }
  .rc-h .t { margin-left: auto; color: #2b1d13; font-variant-numeric: tabular-nums; font-size: 18px; }
  .rc-l { position: relative; height: 58px; margin: 6px 0; border-radius: 14px; background: repeating-linear-gradient(90deg, rgba(120,150,60,.20) 0 40px, rgba(120,150,60,.12) 40px 80px); box-shadow: inset 0 0 0 2px rgba(110,80,40,.18); overflow: hidden; }
  .rc-l::after { content: ''; position: absolute; right: 54px; top: 0; bottom: 0; width: 10px; background: repeating-linear-gradient(0deg, #2b1d13 0 8px, #fff 8px 16px); opacity: .7; }
  .rc-f { position: absolute; left: 10px; top: 4px; font-size: 44px; line-height: 50px; transition: left .55s linear; filter: drop-shadow(0 3px 3px rgba(0,0,0,.3)); }
  .rc-f.win { animation: rcJump .5s ease 3; } @keyframes rcJump { 50% { transform: translateY(-14px) scale(1.2); } }
  .rc-n { position: absolute; left: 70px; top: 0; bottom: 0; display: flex; align-items: center; gap: 10px; font-weight: 900; font-size: 18px; z-index: 1; }
  .rc-n b { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: #c8172b; color: #fff; font-size: 16px; }
  .rc-n em { font-style: normal; color: #6a5544; font-size: 16px; }
  .rc-ev { position: absolute; top: -2px; font-size: 26px; animation: rcEv 1.2s ease forwards; } @keyframes rcEv { from { transform: scale(0); } 30% { transform: scale(1.3); } to { opacity: 0; transform: translateY(-20px); } }
  .rc-w { margin-top: 10px; text-align: center; font-weight: 900; font-size: 24px; color: #1f8a4c; animation: rcPop .5s cubic-bezier(.2,1.6,.5,1) both; } .rc-w small { display: block; font-size: 16px; color: #2b1d13; }
  @keyframes rcPop { from { transform: scale(0); } }
  .geo { position: fixed; z-index: 37; right: 40px; top: 40px; width: 640px; pointer-events: none; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #2b1d13; transition: opacity .5s, transform .5s; }
  .geo.off { opacity: 0; transform: translateX(40px); }
  .geo-b { padding: 12px 14px 12px; border-radius: 20px; background: #f4ecdb; box-shadow: 0 0 0 4px #0057b7, 0 0 0 8px #f4ecdb, 0 16px 40px rgba(0,0,0,.45); }
  .geo-h { display: flex; gap: 8px; align-items: baseline; font-weight: 900; font-size: 18px; color: #0b3f8a; } .geo-h .s { margin-left: auto; font-size: 15px; color: #6a5544; }
  .geo svg { display: block; width: 100%; height: auto; margin-top: 4px; }
  .geo .land { fill: #ffd500; fill-opacity: .55; stroke: #0057b7; stroke-width: 2.2; stroke-linejoin: round; }
  .geo .pt { fill: #c8172b; stroke: #fff; stroke-width: 1.5; }
  .geo .pt.hl { animation: geoPulse 1s ease 4; } @keyframes geoPulse { 50% { r: 14; fill: #ff3048; } }
  .geo .lbl { font: 800 13px "Manrope", sans-serif; fill: #2b1d13; paint-order: stroke; stroke: #fff8e6; stroke-width: 3px; }
  .geo-a { margin-top: 6px; font-weight: 800; font-size: 14px; color: #3d2d1f; min-height: 18px; }
  .geo-new { margin-top: 6px; text-align: center; font-weight: 900; font-size: 18px; color: #a3121f; animation: rcPop .5s cubic-bezier(.2,1.6,.5,1) both; }
  .ttt { position: fixed; z-index: 38; left: 60px; top: 50%; transform: translateY(-50%); pointer-events: none; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #2b1d13; animation: tIn .5s cubic-bezier(.2,1.3,.5,1) both; }
  @keyframes tIn { from { transform: translate(140%, -50%); } }
  .ttt-b { padding: 12px 14px 14px; border-radius: 20px; background: #f4ecdb; box-shadow: 0 0 0 5px #c8172b, 0 0 0 9px #f4ecdb, 0 18px 46px rgba(0,0,0,.5); width: 380px; }
  .ttt-h { display: flex; align-items: center; font-weight: 900; font-size: 17px; color: #a3121f; margin-bottom: 8px; } .ttt-h .t { margin-left: auto; color: #2b1d13; font-variant-numeric: tabular-nums; }
  .ttt-g { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .ttt-g div { position: relative; aspect-ratio: 1; border-radius: 14px; background: #fffaf0; box-shadow: inset 0 0 0 2px rgba(163,18,31,.22); display: grid; place-items: center; font-size: 64px; font-weight: 900; }
  .ttt-g div i { position: absolute; left: 7px; top: 4px; font-style: normal; font-size: 16px; color: #8a7360; }
  .ttt-g div em { position: absolute; right: 8px; bottom: 6px; font-style: normal; font-size: 15px; font-weight: 900; color: #fff; background: #c8172b; border-radius: 10px; padding: 0 7px; }
  .ttt-g div.x { color: #c8172b; } .ttt-g div.o { color: #0057b7; } .ttt-g div.ln { background: #fff3c4; box-shadow: inset 0 0 0 3px #ffc531; }
  .ttt-f { margin-top: 8px; text-align: center; font-weight: 800; font-size: 14px; color: #6a5544; } .ttt-f.r { font-size: 20px; color: #1f8a4c; font-weight: 900; }`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EV = { bee: '🐝', rain: '🌧', wind: '💨' };

  window.MDRace = {
    create(parent) {
      let el = null, tick = null, runT = [], outT = null;
      const hide = now => { clearInterval(tick); runT.forEach(clearTimeout); runT = []; clearTimeout(outT); if (!el) return; const e = el; el = null; if (now) e.remove(); else { e.classList.add('out'); setTimeout(() => e.remove(), 520); } };
      function draw(d) {
        if (!el) { el = document.createElement('div'); el.className = 'rc'; parent.appendChild(el); }
        el.innerHTML = `<div class="rc-b"><div class="rc-h">🏁 Перегони соняшників<span class="t"></span></div>${d.racers.map((r, i) => `<div class="rc-l" data-i="${i}"><div class="rc-f">${r.e}</div><div class="rc-n"><b>${i + 1}</b>${esc(r.n)} <em>${d.pots[i] ? '🌻 ' + d.pots[i] : ''}</em></div></div>`).join('')}<div class="rc-ft"></div></div>`;
      }
      const timer = () => { const t = el && el.querySelector('.rc-h .t'); if (t && el._ends) t.textContent = Math.max(0, Math.ceil((el._ends - Date.now()) / 1000)) + ' с'; };
      return {
        set(d) {
          if (!d || d.phase === 'cancel') return hide();
          if (d.phase === 'bet') {
            draw(d); el._ends = d.endsAt; timer(); clearInterval(tick); tick = setInterval(timer, 500);
            el.querySelector('.rc-ft').innerHTML = `<div style="text-align:center;font-weight:800;margin-top:6px">Ставки: <b>!ставка номер сума</b> · поставили: ${d.bettors}</div>`;
            return;
          }
          if (d.phase === 'run' && d.plan && !(el && el._run)) {
            draw(d); el._run = true; clearInterval(tick); el.querySelector('.rc-h .t').textContent = '';
            const P = d.plan, lanes = el.querySelectorAll('.rc-l'), W = 1284 - 80;
            for (let t = 1; t <= P.steps; t++) runT.push(setTimeout(() => {
              lanes.forEach((ln, i) => { ln.querySelector('.rc-f').style.left = (10 + W * P.pos[i][t] / 100) + 'px'; });
              for (const e of P.ev.filter(x => x.t === t)) { const s = document.createElement('div'); s.className = 'rc-ev'; s.textContent = EV[e.k] || '✨'; s.style.left = (40 + W * P.pos[e.r][t] / 100) + 'px'; lanes[e.r].appendChild(s); setTimeout(() => s.remove(), 1300); }
            }, t * P.ms));
            return;
          }
          if (d.phase === 'done' && d.result && el) {
            const w = d.winner, f = el.querySelectorAll('.rc-f')[w]; if (f) f.classList.add('win');
            const r = d.result, box = document.createElement('div'); box.className = 'rc-w';
            box.innerHTML = `🏆 ${d.racers[w].e} ${esc(d.racers[w].n)}!<small>${r.winners ? 'Виграли: ' + r.pays.slice(0, 3).map(p => esc(p.name) + ' +' + p.won).join(', ') : 'На переможця ніхто не ставив — банк ' + r.pool + ' 🌻 забрав вітер'}</small>`;
            el.querySelector('.rc-ft').appendChild(box); outT = setTimeout(() => hide(), 8500);
          }
        },
        hide: () => hide(),
      };
    },
  };

  // 🗺 мапа: рівнокутна проєкція з поправкою на широту України
  window.MDGeo = {
    create(parent) {
      let el = null, hideT = null;
      const LON0 = 22, LON1 = 40.4, LAT0 = 44.2, LAT1 = 52.5, K = Math.cos(48.4 * Math.PI / 180), Wd = 600, Hd = Math.round(Wd * (LAT1 - LAT0) / ((LON1 - LON0) * K));
      const xy = (lon, lat) => [((lon - LON0) / (LON1 - LON0)) * Wd, ((LAT1 - lat) / (LAT1 - LAT0)) * Hd];
      return {
        set(d) {
          clearTimeout(hideT);
          if (!d || !d.show) { if (el) el.classList.add('off'); return; }
          if (!el) { el = document.createElement('div'); el.className = 'geo off'; parent.appendChild(el); }
          const path = d.border.map(([lon, lat], i) => (i ? 'L' : 'M') + xy(lon, lat).map(v => v.toFixed(1)).join(' ')).join('') + 'Z';
          const max = Math.max(1, ...d.cities.map(c => c.n));
          const pts = d.cities.map(c => { const [x, y] = xy(c.lon, c.lat), r = 5 + 6 * Math.sqrt(c.n / max); return `<circle class="pt${d.hl && d.hl.city === c.city ? ' hl' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`; }).join('');
          const lbls = d.cities.slice(0, 8).map(c => { const [x, y] = xy(c.lon, c.lat); return `<text class="lbl" x="${(x + 9).toFixed(1)}" y="${(y + 4).toFixed(1)}">${esc(c.city)}${c.n > 1 ? ' ' + c.n : ''}</text>`; }).join('');
          const ab = d.abroad.slice(0, 8).map(a => `${a.flag} ${a.n}`).join('  ');
          el.innerHTML = `<div class="geo-b"><div class="geo-h">🗺 Звідки дивляться<span class="s">${d.people} · міст: ${d.cities.length}</span></div>
            <svg viewBox="-6 -6 ${Wd + 12} ${Hd + 12}" aria-label="Мапа України"><path class="land" d="${path}"/>${pts}${lbls}</svg>
            <div class="geo-a">${ab ? '🌍 З-за кордону: ' + ab : 'Пиши в чат <b>!місто Назва</b>'}</div>${d.hl ? `<div class="geo-new">${d.hl.flag || '📍'} ${esc(d.hl.name)} — ${esc(d.hl.city)}</div>` : ''}</div>`;
          requestAnimationFrame(() => el.classList.remove('off'));
          hideT = setTimeout(() => el && el.classList.add('off'), (d.secs || 10) * 1000);
        },
        hide() { clearTimeout(hideT); if (el) el.classList.add('off'); },
      };
    },
  };

  window.MDTtt = {
    create(parent) {
      let el = null, tick = null;
      return {
        set(d) {
          clearInterval(tick);
          if (!d || d.gone) { if (el) { el.remove(); el = null; } return; }
          if (!el) { el = document.createElement('div'); el.className = 'ttt'; parent.appendChild(el); }
          const ln = d.result && d.result.line ? d.result.line : [], total = Math.max(1, d.voters);
          el.innerHTML = `<div class="ttt-b"><div class="ttt-h">❌ Чат проти стрімера ⭕<span class="t"></span></div><div class="ttt-g">${d.board.map((c, i) => `<div class="${c}${ln.includes(i) ? ' ln' : ''}"><i>${i + 1}</i>${c === 'x' ? '❌' : c === 'o' ? '⭕' : ''}${!c && d.turn === 'chat' && d.votes[i] ? `<em>${Math.round(d.votes[i] / total * 100)}%</em>` : ''}</div>`).join('')}</div>
            <div class="ttt-f${d.result ? ' r' : ''}">${d.result ? (d.result.who === 'x' ? '❌ Чат переміг!' : d.result.who === 'o' ? '⭕ Стрімер переміг!' : '🤝 Нічия') : d.turn === 'chat' ? `Хід чату: пиши цифру 1–9 · голосів ${d.voters}` : 'Хід стрімера ⭕…'}</div></div>`;
          const t = el.querySelector('.ttt-h .t');
          if (d.turn === 'chat' && d.endsAt) { const f = () => { t.textContent = Math.max(0, Math.ceil((d.endsAt - Date.now()) / 1000)) + ' с'; }; f(); tick = setInterval(f, 500); }
        },
        hide() { clearInterval(tick); if (el) { el.remove(); el = null; } },
      };
    },
  };
})();
