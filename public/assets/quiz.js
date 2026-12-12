// ❓ Вікторина й 🗨 «Хто це сказав?» на оверлеї: вишита картка з питанням і 4 варіантами, таймер, після — правильна відповідь і відсотки.
(() => {
  const CSS = `
  .qz { position: fixed; z-index: 39; top: 40px; left: 50%; transform: translateX(-50%); pointer-events: none; font-family: "Manrope", "Segoe UI", system-ui, sans-serif; color: #2b1d13; animation: qzIn .6s cubic-bezier(.2,1.3,.5,1) both; }
  @keyframes qzIn { from { transform: translate(-50%, -130%); } }
  .qz.out { animation: qzOut .5s ease-in forwards; } @keyframes qzOut { to { transform: translate(-50%, -130%); opacity: 0; } }
  .qz-b { width: 720px; padding: 14px 16px 14px; border-radius: 20px; background: #f4ecdb; box-shadow: 0 0 0 5px #c8172b, 0 0 0 9px #f4ecdb, 0 18px 46px rgba(0,0,0,.5);
    background-image: repeating-linear-gradient(0deg, rgba(110,80,40,.04) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(110,80,40,.035) 0 1px, transparent 1px 3px); }
  .qz-h { display: flex; align-items: center; gap: 8px; font-weight: 900; font-size: 17px; color: #a3121f; }
  .qz-h .t { margin-left: auto; color: #2b1d13; font-variant-numeric: tabular-nums; }
  .qz-q { margin: 10px 2px 12px; font-weight: 900; font-size: 27px; line-height: 1.2; text-align: center; }
  .qz-q.quote { font-style: italic; font-weight: 800; font-size: 25px; }
  .qz-q.quote::before { content: '«'; color: #c8172b; } .qz-q.quote::after { content: '»'; color: #c8172b; }
  .qz-o { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .qz-o div { position: relative; overflow: hidden; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; background: #fffaf0; box-shadow: inset 0 0 0 2px rgba(163,18,31,.25); font-weight: 800; font-size: 20px; min-height: 52px; transition: opacity .4s, box-shadow .4s; }
  .qz-o b { flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: #c8172b; color: #fff; font-size: 19px; }
  .qz-o span { position: relative; z-index: 1; word-break: break-word; }
  .qz-o i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: rgba(163,18,31,.12); transition: width 1s cubic-bezier(.2,.8,.3,1); }
  .qz-o em { position: relative; z-index: 1; margin-left: auto; font-style: normal; font-size: 16px; color: #6a5544; }
  .qz.done .qz-o div { opacity: .45; }
  .qz.done .qz-o div.ok { opacity: 1; box-shadow: inset 0 0 0 3px #1f8a4c; background: #eafbef; }
  .qz.done .qz-o div.ok b { background: #1f8a4c; }
  .qz.done .qz-o div.ok i { background: rgba(31,138,76,.18); }
  .qz-tb { height: 6px; border-radius: 3px; background: rgba(110,72,30,.18); margin-top: 12px; overflow: hidden; }
  .qz-tb i { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ffc531, #c8172b); transition: width 1s linear; }
  .qz-f { margin-top: 6px; text-align: center; font-size: 14px; font-weight: 800; color: #6a5544; }
  .qz-win { margin-top: 8px; text-align: center; font-size: 22px; font-weight: 900; color: #1f8a4c; animation: qzPop .5s cubic-bezier(.2,1.6,.5,1) both; }
  .qz-win small { display: block; font-size: 15px; color: #2b1d13; margin-top: 2px; }
  @keyframes qzPop { from { transform: scale(0); } }`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  window.MDQuiz = {
    create(parent) {
      let el = null, tick = null, endsAt = 0, total = 1, outT = null;
      function timer() {
        if (!el) return;
        const left = Math.max(0, endsAt - Date.now()), t = el.querySelector('.qz-h .t'), b = el.querySelector('.qz-tb i');
        if (t) t.textContent = Math.ceil(left / 1000) + ' с';
        if (b) b.style.width = (left / total * 100).toFixed(1) + '%';
      }
      function hide(now) {
        clearInterval(tick); clearTimeout(outT);
        if (!el) return; const e = el; el = null;
        if (now) e.remove(); else { e.classList.add('out'); setTimeout(() => e.remove(), 520); }
      }
      return {
        start(d) {
          if (!d) return; hide(true);
          el = document.createElement('div'); el.className = 'qz';
          const who = d.kind === 'who';
          el.innerHTML = `<div class="qz-b"><div class="qz-h">${who ? '🗨 Хто це написав?' : '❓ Вікторина'}<span class="t"></span></div>
            <div class="qz-q${who ? ' quote' : ''}">${esc(who ? d.quote : d.q)}</div>
            <div class="qz-o">${d.opts.map((o, i) => `<div><i></i><b>${i + 1}</b><span>${esc(o)}</span><em></em></div>`).join('')}</div>
            <div class="qz-tb"><i></i></div><div class="qz-f">Пиши в чат цифру 1–${d.opts.length} · <span class="n">відповіли: ${d.n || 0}</span></div></div>`;
          parent.appendChild(el);
          endsAt = d.endsAt; total = Math.max(1000, endsAt - (d.startedAt || Date.now()));
          timer(); clearInterval(tick); tick = setInterval(timer, 500);
        },
        count(d) { const n = el && el.querySelector('.qz-f .n'); if (n) n.textContent = 'відповіли: ' + (d.n || 0); },
        end(d, onWin) {
          if (!el) return;
          if (d.stopped) { hide(); return; }
          clearInterval(tick); el.classList.add('done');
          const t = el.querySelector('.qz-h .t'); if (t) t.textContent = '';
          const sum = (d.counts || []).reduce((a, b) => a + b, 0) || 1;
          el.querySelectorAll('.qz-o > div').forEach((o, i) => {
            if (i === d.ok) o.classList.add('ok');
            const c = (d.counts || [])[i] || 0, pct = Math.round(c / sum * 100);
            o.querySelector('em').textContent = d.n ? pct + '%' : '';
            requestAnimationFrame(() => { o.querySelector('i').style.width = (d.n ? pct : 0) + '%'; });
          });
          const f = el.querySelector('.qz-f'); if (f) f.textContent = d.n ? `відповіли: ${d.n}` : 'ніхто не відповів';
          const w = document.createElement('div'); w.className = 'qz-win';
          if (d.right) {
            w.innerHTML = `✅ Вгадали: ${d.right}<small>найшвидший — <span></span> за ${d.fastest.secs} с</small>`;
            const n = w.querySelector('small span'); n.textContent = d.fastest.name; if (d.fastest.color) n.style.color = d.fastest.color;
            if (onWin) onWin();
          } else w.innerHTML = d.n ? '⌛ Ніхто не вгадав' : '';
          el.querySelector('.qz-b').appendChild(w);
          outT = setTimeout(() => hide(), 9000);
        },
        hide: () => hide(),
      };
    },
  };
})();
