// ⏱ Таймер челенджу на оверлеї: назва, зворотний відлік і смужка. По завершенні — «виконано / провалено / час вийшов».
// MDChallenge.create(parent, { mascot: () => mascot|null }) → { start(view), end({ title, state }), hide() }
(() => {
  const CSS = `
  .ch { position: relative; zoom: .6; pointer-events: none; color: #fff; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; animation: chIn .5s cubic-bezier(.2,1.4,.5,1) both; }
  @keyframes chIn { from { transform: translateX(130%); } }
  .ch.out { animation: chOut .5s ease-in forwards; } @keyframes chOut { to { opacity: 0; transform: translateX(130%); } }
  .ch-b { min-width: 300px; max-width: 520px; padding: 14px 22px; border-radius: 22px; text-align: center;
    background: linear-gradient(180deg, #7a3e12, #4d2508); box-shadow: 0 0 0 5px #d99a2b, 0 16px 44px rgba(0,0,0,.5); }
  .ch-h { font-weight: 900; font-size: 15px; color: #ffe9b8; letter-spacing: .4px; text-transform: uppercase; }
  .ch-t { margin: 6px 0 2px; font-weight: 900; font-size: 26px; line-height: 1.2; text-shadow: 0 2px 8px rgba(0,0,0,.4); word-break: break-word; }
  .ch-c { font: 900 54px/1.1 "Manrope", monospace; color: #ffd23f; font-variant-numeric: tabular-nums; letter-spacing: 2px; }
  .ch-c.low { color: #ff6b4a; animation: chPulse .8s ease-in-out infinite; } @keyframes chPulse { 50% { transform: scale(1.08); } }
  .ch-bar { height: 7px; border-radius: 4px; background: rgba(0,0,0,.35); margin-top: 8px; overflow: hidden; }
  .ch-bar i { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ffd23f, #ff8a1c); transition: width 1s linear; }
  .ch-r { font-weight: 900; font-size: 30px; margin-top: 4px; text-shadow: 0 2px 10px rgba(0,0,0,.4); animation: chPop .5s cubic-bezier(.2,1.6,.5,1) both; } @keyframes chPop { from { transform: scale(.3); } }
  .ch.done .ch-b { background: linear-gradient(180deg, #2f6b3a, #1f4b29); box-shadow: 0 0 0 5px #7bd88f, 0 16px 44px rgba(0,0,0,.5); }
  .ch.fail .ch-b, .ch.time .ch-b { background: linear-gradient(180deg, #6b2f2f, #4b1f1f); box-shadow: 0 0 0 5px #d97b7b, 0 16px 44px rgba(0,0,0,.5); }`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  window.MDChallenge = { create(parent, opt = {}) {
    let el = null, tick = null, v = null, off = 0;
    const clear = () => { clearInterval(tick); tick = null; };
    const drop = () => { if (!el) return; const e = el; el = null; e.classList.add('out'); setTimeout(() => e.remove(), 600); };
    const draw = () => {
      if (!el || !v) return;
      const left = v.endAt - (Date.now() + off), total = v.endAt - v.startAt;
      el.querySelector('.ch-c').textContent = fmt(left); el.querySelector('.ch-c').classList.toggle('low', left < 30000);
      el.querySelector('.ch-bar i').style.width = Math.max(0, Math.min(100, left / total * 100)) + '%';
      if (left <= 0) clear();
    };
    return {
      start(view) {
        clear(); if (el) { el.remove(); el = null; }
        v = view; if (!v) return;
        off = 0;
        el = document.createElement('div'); el.className = 'ch';
        el.innerHTML = '<div class="ch-b"><div class="ch-h">⏱ Челендж</div><div class="ch-t">' + esc(v.title) + '</div><div class="ch-c"></div><div class="ch-bar"><i></i></div></div>';
        parent.appendChild(el); draw(); tick = setInterval(draw, 1000);
      },
      end(d) {
        clear(); if (!el) return;
        const state = d && d.state, txt = { done: '✅ Виконано!', fail: '❌ Провалено', time: '⏰ Час вийшов!', stop: '' }[state] || '';
        if (!txt) return drop();
        el.className = 'ch ' + state; el.querySelector('.ch-b').innerHTML = '<div class="ch-h">⏱ Челендж</div><div class="ch-t">' + esc(d.title || '') + '</div><div class="ch-r">' + txt + '</div>';
        const m = opt.mascot && opt.mascot(); if (m && state === 'done') m.react('cheer', 2500);
        setTimeout(drop, state === 'time' ? 12000 : 7000);
      },
      hide: () => { clear(); drop(); },
    };
  } };
})();
