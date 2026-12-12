// 💛 «Подякувати автору» — маленька кнопка в лівому нижньому куті всіх сторінок (крім оверлею на стрімі).
// Натиск відкриває QR-код і посилання на сторінку донату автора Mod Drop (публічна сторінка, без жодних ключів).
// Адресу бере з /thanks.json (server.js → THANKS_URL); якщо адреси немає — кнопки теж немає.
(() => {
  if (window.__mdThanks) return; window.__mdThanks = true;
  let en = false; try { en = localStorage.getItem('md_lang') === 'en'; } catch {}
  const T = en
    ? { btn: 'Thank the author', title: 'Like Mod Drop?', text: 'Mod Drop is made by Mi_Miracle. If it helps your stream — you can say thanks here 💛', close: 'Close', scan: 'Scan the QR code or open the page' , open: 'Open the page ↗' }
    : { btn: 'Подякувати автору', title: 'Подобається Mod Drop?', text: 'Mod Drop робить Mi_Miracle. Якщо програма допомагає на стрімі — можна подякувати тут 💛', close: 'Закрити', scan: 'Скануй QR-код або відкрий сторінку', open: 'Відкрити сторінку ↗' };
  const CSS = `
  .md-thx { position: fixed; left: 12px; bottom: 12px; z-index: 60; font: 700 12.5px "Manrope", "Segoe UI", system-ui, sans-serif; }
  .md-thx-b { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px 7px 10px; border-radius: 999px; border: 1px solid rgba(255,197,49,.55); background: rgba(30,21,16,.82); color: #ffd56b; cursor: pointer; opacity: .78; box-shadow: 0 4px 14px rgba(0,0,0,.25); transition: opacity .2s, transform .2s; font: inherit; }
  .md-thx-b:hover, .md-thx-b:focus-visible { opacity: 1; transform: translateY(-1px); }
  .md-thx-p { position: absolute; left: 0; bottom: calc(100% + 8px); width: 280px; padding: 14px; border-radius: 16px; background: #f6efe2; color: #2b1d13; box-shadow: 0 0 0 3px #c8172b, 0 0 0 6px #f6efe2, 0 16px 40px rgba(0,0,0,.45); }
  .md-thx-p h4 { margin: 0 0 4px; font-size: 15px; }
  .md-thx-p p { margin: 0 0 10px; font-weight: 600; font-size: 12.5px; line-height: 1.4; color: #5a4636; }
  .md-thx-p img.qr { display: block; width: 220px; height: 220px; margin: 0 auto; border-radius: 12px; background: #fff; padding: 8px; }
  .md-thx-p .r { display: flex; gap: 8px; align-items: center; margin-top: 10px; }
  .md-thx-p a { color: #a3121f; font-weight: 800; text-decoration: none; }
  .md-thx-p button { margin-left: auto; border: 0; border-radius: 9px; padding: 6px 10px; background: rgba(43,29,19,.08); color: #2b1d13; font: inherit; cursor: pointer; }
  .md-thx-p small { display: block; margin-top: 6px; color: #8a7360; font-weight: 600; }
  @media (max-width: 640px) { .md-thx-b span { display: none; } .md-thx-b { padding: 8px 10px; } }
  .md-thx.flow { position: relative; left: auto; bottom: auto; display: table; margin: -14px auto 24px; }
  .md-thx.flow .md-thx-p { left: 50%; transform: translateX(-50%); }
  .md-thx.flow .md-thx-b span { display: inline; }
  @media print { .md-thx { display: none; } }`;
  let PAGE = '';
  async function start() {
    if (document.body.classList.contains('embed')) return;
    try { PAGE = (await (await fetch('/thanks.json')).json()).url || ''; } catch {}
    if (!/^https:\/\//.test(PAGE)) return;   // вікно «Тільки для тебе» всередині панелі — кнопка вже є в самій панелі
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const box = document.createElement('div'); box.className = 'md-thx';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'md-thx-b'; b.title = T.btn;
    b.innerHTML = '💛 <span></span>'; b.querySelector('span').textContent = T.btn;
    let pop = null;
    b.onclick = () => {
      if (pop) { pop.remove(); pop = null; return; }
      pop = document.createElement('div'); pop.className = 'md-thx-p'; pop.setAttribute('role', 'dialog');
      pop.innerHTML = '<h4></h4><p></p><img class="qr" alt="QR"><small></small><div class="r"><a target="_blank" rel="noopener noreferrer"></a><button type="button"></button></div>';
      pop.querySelector('h4').textContent = T.title; pop.querySelector('p').textContent = T.text; pop.querySelector('small').textContent = T.scan;
      pop.querySelector('img').src = '/thanks.svg';
      const a = pop.querySelector('a'); a.href = PAGE; a.textContent = T.open;
      const x = pop.querySelector('button'); x.textContent = T.close; x.onclick = () => { pop.remove(); pop = null; };
      box.appendChild(pop);
    };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { pop.remove(); pop = null; } });
    box.appendChild(b);
    // поруч із плашкою «створено Mi_Miracle», якщо вона є на сторінці
    const cr = document.querySelector('.credit');
    if (cr) {
      cr.after(box);
      const place = () => {
        if (getComputedStyle(cr).position === 'fixed') { const r = cr.getBoundingClientRect(); box.style.cssText = `left:${Math.round(r.right + 8)}px;bottom:${Math.round(innerHeight - r.bottom)}px`; box.classList.remove('flow'); }
        else { box.style.cssText = ''; box.classList.add('flow'); }
      };
      place(); addEventListener('resize', place); setTimeout(place, 800);
    } else document.body.appendChild(box);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
