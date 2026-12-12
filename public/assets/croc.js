// 🐊 «Крокодил» на оверлеї: соняшник тримає табличку з емодзі-загадкою, під нею — підказка «р _ _ _ _ _ а» і таймер.
// MDCroc.create(parent, { mascot: () => mascot|null, cfg: () => mascotCfg }) → { start, hint, end, hide }
(() => {
  const CSS = `
  .cr { position: fixed; z-index: 39; pointer-events: none; color: #fff; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; }
  .cr.top { top: 40px; left: 50%; transform: translateX(-50%); animation: crDrop .55s cubic-bezier(.2,1.4,.5,1) both; }
  .cr.bl { left: 40px; bottom: var(--crb, 300px); animation: crUp .55s cubic-bezier(.2,1.4,.5,1) both; }
  .cr.br { right: 40px; bottom: var(--crb, 300px); animation: crUp .55s cubic-bezier(.2,1.4,.5,1) both; }
  @keyframes crDrop { from { transform: translate(-50%, -160%); } }
  @keyframes crUp { from { transform: translateY(60px) scale(.6); opacity: 0; } }
  .cr.out { animation: crOut .5s ease-in forwards; } @keyframes crOut { to { opacity: 0; transform: translateY(30px) scale(.8); } }
  .cr.top.out { animation-name: crOutT; } @keyframes crOutT { to { opacity: 0; transform: translate(-50%, -140%); } }
  .cr-b { position: relative; min-width: 300px; max-width: 560px; padding: 14px 22px 14px; border-radius: 22px; text-align: center;
    background: linear-gradient(180deg, #2f6b3a, #1f4b29); box-shadow: 0 0 0 5px #8a5a2b, 0 16px 44px rgba(0,0,0,.5); }
  .cr-b::after { content: ''; position: absolute; left: 50%; bottom: -46px; width: 12px; height: 46px; margin-left: -6px; background: linear-gradient(90deg, #6d4520, #9b6a37, #6d4520); border-radius: 0 0 5px 5px; }
  .cr.top .cr-b::after { display: none; }
  .cr-h { display: flex; align-items: center; gap: 8px; font-weight: 900; font-size: 16px; color: #d9f5c9; letter-spacing: .3px; }
  .cr-h .r { opacity: .75; font-size: 13px; } .cr-h .t { margin-left: auto; font-size: 17px; color: #ffd23f; font-variant-numeric: tabular-nums; }
  .cr-e { margin: 6px 0 4px; font-size: 62px; line-height: 1.15; letter-spacing: 6px; filter: drop-shadow(0 4px 6px rgba(0,0,0,.35)); }
  .cr-e span { display: inline-block; animation: crPop .45s cubic-bezier(.2,1.6,.5,1) both; }
  @keyframes crPop { from { transform: scale(0) rotate(-30deg); } }
  .cr-m { font: 900 22px/1.3 "Manrope", monospace; letter-spacing: 2px; color: #fff; white-space: pre; min-height: 28px; }
  .cr-m.new { animation: crHint .6s ease; } @keyframes crHint { 0% { color: #ffd23f; transform: scale(1.25); } }
  .cr-tb { height: 6px; border-radius: 3px; background: rgba(0,0,0,.3); margin-top: 10px; overflow: hidden; }
  .cr-tb i { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ffd23f, #ff8a1c); transition: width 1s linear; }
  .cr-f { margin-top: 7px; font-size: 13px; font-weight: 800; color: #cfe8c3; }
  .cr-win { margin-top: 8px; font-size: 26px; font-weight: 900; color: #ffd23f; text-shadow: 0 2px 10px rgba(0,0,0,.4); animation: crPop .5s cubic-bezier(.2,1.6,.5,1) both; }
  .cr-win small { display: block; font-size: 15px; color: #fff; margin-top: 2px; }
  .cr-conf { position: absolute; top: 40%; left: 50%; width: 9px; height: 14px; border-radius: 2px; animation: crConf 1.8s ease-out forwards; }
  @keyframes crConf { to { transform: translate(var(--x), var(--y)) rotate(620deg); opacity: 0; } }`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const emojis = s => { try { return [...new Intl.Segmenter('uk', { granularity: 'grapheme' }).segment(s)].map(x => x.segment).filter(x => x.trim()); } catch { return [...s]; } };

  window.MDCroc = {
    create(parent, opt = {}) {
      let el = null, tick = null, endsAt = 0, total = 1, outT = null;
      const mas = () => (opt.mascot && opt.mascot()) || null;
      function place() {
        const c = (opt.cfg && opt.cfg()) || {}, m = mas();
        el.classList.remove('top', 'bl', 'br');
        if (m) { el.classList.add(c.corner === 'br' ? 'br' : 'bl'); el.style.setProperty('--crb', ({ s: 210, m: 270, l: 340 }[c.size] || 270) + 'px'); }
        else el.classList.add('top');
      }
      function timer() {
        if (!el) return;
        const left = Math.max(0, endsAt - Date.now()), t = el.querySelector('.cr-h .t'), b = el.querySelector('.cr-tb i');
        if (t) t.textContent = Math.ceil(left / 1000) + ' с';
        if (b) b.style.width = (left / total * 100).toFixed(1) + '%';
      }
      function hide(now) {
        clearInterval(tick); clearTimeout(outT);
        if (!el) return;
        const e = el; el = null;
        if (now) { e.remove(); return; }
        e.classList.add('out'); setTimeout(() => e.remove(), 520);
      }
      return {
        start(d) {
          if (!d) return;
          hide(true);
          el = document.createElement('div'); el.className = 'cr';
          el.innerHTML = `<div class="cr-b"><div class="cr-h">🐊 Крокодил ${d.rounds > 1 ? `<span class="r">${d.round}/${d.rounds}</span>` : ''}<span class="t"></span></div>
            <div class="cr-e">${emojis(d.emoji).map((x, i) => `<span style="animation-delay:${0.15 + i * 0.18}s">${esc(x)}</span>`).join('')}</div>
            <div class="cr-m">${esc(d.mask)}</div><div class="cr-tb"><i></i></div><div class="cr-f">Що це? Пиши відповідь у чат 💬</div></div>`;
          parent.appendChild(el);
          if (d.mascot === false) { el.classList.add('top'); } else place();
          endsAt = d.endsAt; total = Math.max(1000, d.endsAt - (d.startedAt || Date.now()));
          timer(); clearInterval(tick); tick = setInterval(timer, 500);
          const m = d.mascot !== false && mas();
          if (m) { try { m.react('point', 2200); } catch {} }
        },
        hint(d) {
          const m = el && el.querySelector('.cr-m'); if (!m) return;
          m.textContent = d.mask; m.classList.remove('new'); void m.offsetWidth; m.classList.add('new');
          const ms = mas(); if (ms) { try { ms.say('💡 Підказка!', { ms: 2200 }); } catch {} }
        },
        end(d, onWin) {
          if (!el) return;
          clearInterval(tick);
          const b = el.querySelector('.cr-b'), m = el.querySelector('.cr-m'), f = el.querySelector('.cr-f'), tb = el.querySelector('.cr-tb');
          if (d.stopped) return hide();
          if (m) m.textContent = String(d.answer || '').toUpperCase();
          if (tb) tb.remove();
          const tt = el.querySelector('.cr-h .t'); if (tt) tt.remove();
          if (f) f.outerHTML = d.winner
            ? `<div class="cr-win">🏆 ${esc(d.winner.name)}<small>вгадав${d.secs ? ` за ${d.secs} с` : ''}!</small></div>`
            : `<div class="cr-win" style="color:#ffb3a8">⌛ Ніхто не вгадав</div>`;
          if (d.winner) {
            for (let i = 0; i < 26; i++) {
              const c = document.createElement('i'); c.className = 'cr-conf';
              c.style.background = ['#ffd23f', '#9be36b', '#ff6b8a', '#6bc8ff', '#fff'][i % 5];
              c.style.setProperty('--x', (Math.random() * 360 - 180) + 'px'); c.style.setProperty('--y', (Math.random() * 220 - 40) + 'px'); c.style.animationDelay = Math.random() * .3 + 's';
              b.appendChild(c);
            }
            if (onWin) onWin();
          }
          outT = setTimeout(() => hide(), 6000);
        },
        hide: () => hide(true),
      };
    },
  };
})();
