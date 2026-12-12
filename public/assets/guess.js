// 🎮 «Вгадай гру» на оверлеї: вишита рамка зі скріном гри, що поступово проясняється, підказка «_ _ _», таймер.
// + 🌻 ефекти з магазину насінинок: соняшниковий дощ і серця.
(() => {
  const CSS = `
  .gg { position: fixed; z-index: 39; top: 40px; left: 50%; transform: translateX(-50%); pointer-events: none; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #2b1d13; animation: ggIn .6s cubic-bezier(.2,1.3,.5,1) both; }
  @keyframes ggIn { from { transform: translate(-50%, -130%); } }
  .gg.out { animation: ggOut .5s ease-in forwards; } @keyframes ggOut { to { transform: translate(-50%, -130%); opacity: 0; } }
  .gg-b { width: 640px; padding: 12px 12px 12px; border-radius: 20px; background: #f4ecdb; box-shadow: 0 0 0 5px #c8172b, 0 0 0 9px #f4ecdb, 0 18px 46px rgba(0,0,0,.5);
    background-image: repeating-linear-gradient(0deg, rgba(110,80,40,.04) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(110,80,40,.035) 0 1px, transparent 1px 3px); }
  .gg-h { display: flex; align-items: center; gap: 8px; padding: 0 4px 8px; font-weight: 900; font-size: 17px; color: #a3121f; }
  .gg-h .t { margin-left: auto; color: #2b1d13; font-variant-numeric: tabular-nums; }
  .gg-p { position: relative; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: #1b140e; }
  .gg-p img { position: absolute; inset: -6%; width: 112%; height: 112%; object-fit: cover; filter: blur(var(--bl, 36px)) saturate(1.2); transition: filter 1s linear; }
  .gg-m { margin-top: 10px; text-align: center; font: 900 24px/1.25 "Manrope", monospace; letter-spacing: 2px; white-space: pre-wrap; min-height: 30px; }
  .gg-m.new { animation: ggHint .6s ease; } @keyframes ggHint { 0% { color: #c8172b; transform: scale(1.2); } }
  .gg-tb { height: 6px; border-radius: 3px; background: rgba(110,72,30,.18); margin-top: 8px; overflow: hidden; }
  .gg-tb i { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ffc531, #c8172b); transition: width 1s linear; }
  .gg-f { margin-top: 6px; text-align: center; font-size: 13px; font-weight: 800; color: #6a5544; }
  .gg-win { margin-top: 8px; text-align: center; font-size: 26px; font-weight: 900; color: #a3121f; animation: ggPop .5s cubic-bezier(.2,1.6,.5,1) both; }
  .gg-win small { display: block; font-size: 15px; color: #2b1d13; margin-top: 2px; }
  @keyframes ggPop { from { transform: scale(0); } }
  .mbar { position: fixed; z-index: 30; width: 420px; padding: 10px 14px 12px; border-radius: 16px; background: rgba(244,236,219,.96); color: #2b1d13; font-family: "Manrope", system-ui, sans-serif; box-shadow: 0 0 0 3px #ffc531, 0 10px 30px rgba(0,0,0,.4); pointer-events: none; transition: opacity .4s; }
  .mbar.tl { top: 30px; left: 30px; } .mbar.tr { top: 30px; right: 30px; } .mbar.bl { bottom: 30px; left: 30px; } .mbar.br { bottom: 30px; right: 30px; } .mbar.top { top: 20px; left: 50%; transform: translateX(-50%); }
  .mbar-h { display: flex; gap: 8px; align-items: baseline; font-weight: 900; font-size: 16px; } .mbar-h .s { margin-left: auto; font-size: 15px; font-variant-numeric: tabular-nums; color: #0057b7; }
  .mbar-t { height: 14px; margin-top: 7px; border-radius: 8px; background: rgba(0,87,183,.14); overflow: hidden; }
  .mbar-t i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #0057b7 0 50%, #ffd500 50%) 0 0 / 28px 100%, #ffd500; background: repeating-linear-gradient(135deg, #0057b7 0 14px, #ffd500 14px 28px); transition: width 1.4s cubic-bezier(.2,.8,.3,1); }
  .mbar.pulse { animation: mbP .9s ease 2; } @keyframes mbP { 50% { box-shadow: 0 0 0 6px #ffd500, 0 10px 30px rgba(0,0,0,.4); } }
  .fxr { position: fixed; inset: 0; z-index: 45; pointer-events: none; overflow: hidden; }
  .fxr i { position: absolute; top: -60px; left: var(--x); font-size: var(--s); font-style: normal; animation: fxFall var(--d) linear var(--dl) forwards; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  @keyframes fxFall { to { transform: translate(var(--dx), 115vh) rotate(var(--r)); } }
  .fxr.up i { top: auto; bottom: -60px; animation-name: fxUp; } @keyframes fxUp { to { transform: translate(var(--dx), -115vh) scale(1.2); opacity: .2; } }
  .fxr b { position: absolute; left: 50%; top: 18%; transform: translateX(-50%); padding: 10px 20px; border-radius: 16px; background: rgba(20,14,8,.78); color: #ffd23f; font: 900 26px "Manrope", sans-serif; white-space: nowrap; animation: ggPop .5s cubic-bezier(.2,1.6,.5,1) both; }`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BLUR = [36, 18, 8];   // розмиття: старт → після 1-ї підказки → після 2-ї; у кінці — 0

  window.MDGuess = {
    create(parent) {
      let el = null, tick = null, endsAt = 0, total = 1, startedAt = 0, outT = null;
      function timer() {
        if (!el) return;
        const left = Math.max(0, endsAt - Date.now()), t = el.querySelector('.gg-h .t'), b = el.querySelector('.gg-tb i');
        if (t) t.textContent = Math.ceil(left / 1000) + ' с';
        if (b) b.style.width = (left / total * 100).toFixed(1) + '%';
        // плавно проясняємо між підказками
        const pr = Math.min(1, (Date.now() - startedAt) / total), img = el.querySelector('.gg-p img');
        if (img && !el.dataset.done) img.style.setProperty('--bl', Math.max(4, Math.round(36 * (1 - pr * 0.9) - (+el.dataset.hint || 0) * 6)) + 'px');
      }
      function hide(now) {
        clearInterval(tick); clearTimeout(outT);
        if (!el) return; const e = el; el = null;
        if (now) e.remove(); else { e.classList.add('out'); setTimeout(() => e.remove(), 520); }
      }
      return {
        start(d) {
          if (!d) return; hide(true);
          el = document.createElement('div'); el.className = 'gg'; el.dataset.hint = d.hint || 0;
          el.innerHTML = `<div class="gg-b"><div class="gg-h">🎮 Вгадай гру<span class="t"></span></div>
            <div class="gg-p"><img alt="" referrerpolicy="no-referrer"></div>
            <div class="gg-m">${esc(d.mask || '')}</div><div class="gg-tb"><i></i></div><div class="gg-f">Що за гра? Пиши назву в чат 💬</div></div>`;
          const img = el.querySelector('img'); img.style.setProperty('--bl', BLUR[0] + 'px'); img.src = d.img;
          parent.appendChild(el);
          endsAt = d.endsAt; startedAt = d.startedAt || Date.now(); total = Math.max(1000, endsAt - startedAt);
          timer(); clearInterval(tick); tick = setInterval(timer, 500);
        },
        hint(d) {
          if (!el) return; el.dataset.hint = d.hint || 0;
          const m = el.querySelector('.gg-m'); m.textContent = d.mask || ''; m.classList.remove('new'); void m.offsetWidth; m.classList.add('new');
          timer();
        },
        end(d, onWin) {
          if (!el) { if (!d || d.stopped) return; this.start({ img: d.img, mask: '', endsAt: Date.now(), startedAt: Date.now() - 1000 }); }
          clearInterval(tick); el.dataset.done = '1';
          const img = el.querySelector('.gg-p img'); if (img) img.style.setProperty('--bl', '0px');
          const f = el.querySelector('.gg-f'), m = el.querySelector('.gg-m');
          if (m) m.textContent = d.answer || '';
          if (d.stopped) { hide(); return; }
          const w = document.createElement('div'); w.className = 'gg-win';
          w.innerHTML = d.winner ? `🏆 <span></span><small>вгадав за ${d.secs} с</small>` : `⌛ Ніхто не вгадав`;
          if (d.winner) { const n = w.querySelector('span'); n.textContent = d.winner.name; if (d.winner.color) n.style.color = d.winner.color; if (onWin) onWin(); }
          f.replaceWith(w);
          outT = setTimeout(() => hide(), 8000);
        },
        hide: () => hide(),
      };
    },
    // 💛 шкала збору Monobank
    monoBar(d, id = 'monoBar') {
      let b = document.getElementById(id);
      if (!d) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('div'); b.id = id; b.innerHTML = '<div class="mbar-h"><span class="ic"></span> <span class="n"></span><span class="s"></span></div><div class="mbar-t"><i></i></div>'; document.body.appendChild(b); }
      b.querySelector('.ic').textContent = d.icon || '💛';
      const old = +b.dataset.bal || 0;
      b.className = 'mbar ' + (d.pos || 'tl');
      b.querySelector('.n').textContent = d.title || 'Збір';
      const fmt = n => Math.round(n).toLocaleString('uk-UA');
      b.querySelector('.s').textContent = d.goal ? `${fmt(d.balance)} / ${fmt(d.goal)} ₴` : `${fmt(d.balance)} ₴`;
      b.querySelector('i').style.width = (d.goal ? Math.min(100, d.balance / d.goal * 100) : 100).toFixed(1) + '%';
      if (old && d.balance > old) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
      b.dataset.bal = d.balance;
    },
    // 🌻 соняшниковий дощ / 💛 серця знизу вгору
    fx(d) {
      const up = d && d.kind === 'hearts';
      const box = document.createElement('div'); box.className = 'fxr' + (up ? ' up' : '');
      const set = up ? ['💛', '💙', '💛', '❤️', '💛'] : ['🌻', '🌻', '🌼', '🌻', '🌾'];
      for (let i = 0; i < 46; i++) {
        const x = document.createElement('i'); x.textContent = set[i % set.length];
        x.style.cssText = `--x:${Math.random() * 100}%;--s:${26 + Math.random() * 34}px;--d:${3 + Math.random() * 2.5}s;--dl:${Math.random() * 1.8}s;--dx:${(Math.random() - .5) * 200}px;--r:${(Math.random() - .5) * 720}deg`;
        box.appendChild(x);
      }
      if (d && d.by) { const b = document.createElement('b'); b.textContent = (up ? '💛 ' : '🌻 ') + 'від ' + d.by; if (d.color) b.style.color = d.color; box.appendChild(b); }
      document.body.appendChild(box); setTimeout(() => box.remove(), 7500);
    },
  };
})();
