  // ═════ 🗗 Картинка в картинці: стрім у маленькому віконці поверх панелі ═════
  // Пересуваєш пальцем, віконце прилипає до краю. Лишається, коли гортаєш чат чи переходиш на інші вкладки.
  // На ПК з Chrome / Edge можна ще винести стрім в окреме системне вікно поверх усіх програм (⧉).
  const PIP = { on: false, auto: false, moved: false, spacer: null, drag: null };
  const PIP_W = { s: 170, m: 250, l: 360 };
  const pipLoad = () => { try { return JSON.parse(localStorage.getItem('md_pip') || '{}') || {}; } catch { return {}; } };
  const pipSave = o => { try { localStorage.setItem('md_pip', JSON.stringify({ ...pipLoad(), ...o })); } catch {} };
  const pipAutoOn = () => { const v = pipLoad().auto; return v == null ? matchMedia('(max-width: 860px)').matches : !!v; };
  const pipFrame = () => { const p = $('svPlayer'); return p && p.parentNode; };
  function pipBar(f) {
    if (f.querySelector('.pip-bar')) return;
    const bar = document.createElement('div'); bar.className = 'pip-bar';
    bar.innerHTML = `<span class="pip-grip">⠿</span><span class="pip-sp"></span>${'documentPictureInPicture' in window ? `<button type="button" data-p="win" title="${tr('Окреме вікно поверх усіх програм')}">⧉</button>` : ''}<button type="button" data-p="size" title="${tr('Розмір')}">⤢</button><button type="button" data-p="back" title="${tr('Повернути у вкладку «Стрім і чат»')}">↩</button><button type="button" data-p="x" title="${tr('Закрити міні-вікно')}">✕</button>`;
    bar.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.p === 'x') { pipOff(); if (view !== 'stream') pipKeepOff = true; }
      if (b.dataset.p === 'back') { pipOff(); if (view !== 'stream') setView('stream'); }
      if (b.dataset.p === 'size') { const o = pipLoad(), n = { s: 'm', m: 'l', l: 's' }[o.size || 'm']; pipSave({ size: n }); pipPlace(f); }
      if (b.dataset.p === 'win') pipWindow();
    };
    bar.addEventListener('pointerdown', pipDragStart);
    f.prepend(bar);
  }
  function pipPlace(f) {
    const o = pipLoad(), w = Math.min(PIP_W[o.size || 'm'] || 250, innerWidth * 0.92), h = w * 9 / 16 + 26;
    f.style.width = w + 'px'; f.style.height = h + 'px';
    const top = Math.min(Math.max(8, (o.y ?? 0.62) * innerHeight), innerHeight - h - 8);
    f.style.top = top + 'px';
    if (o.x === 'l') { f.style.left = '10px'; f.style.right = 'auto'; } else { f.style.right = '10px'; f.style.left = 'auto'; }
  }
  function pipDragStart(e) {
    if (e.target.closest('button')) return;
    const f = pipFrame(); if (!f) return;
    const r = f.getBoundingClientRect();
    PIP.drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    f.classList.add('pip-drag'); e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault();
    const move = ev => { if (!PIP.drag) return; f.style.left = Math.max(0, Math.min(innerWidth - r.width, ev.clientX - PIP.drag.dx)) + 'px'; f.style.right = 'auto'; f.style.top = Math.max(0, Math.min(innerHeight - r.height, ev.clientY - PIP.drag.dy)) + 'px'; };
    const up = ev => {
      e.currentTarget && e.currentTarget.removeEventListener && 0;
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      const fr = f.getBoundingClientRect(); PIP.drag = null; f.classList.remove('pip-drag');
      pipSave({ x: fr.left + fr.width / 2 < innerWidth / 2 ? 'l' : 'r', y: fr.top / innerHeight }); pipPlace(f);   // прилипає до ближчого краю
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }
  function pipOn(auto) {
    const f = pipFrame(); if (!f || PIP.on || $('streamView').classList.contains('sv-full')) return;
    PIP.on = true; PIP.auto = !!auto; pipKeepOff = false;
    if (!PIP.spacer) { PIP.spacer = document.createElement('div'); PIP.spacer.className = 'sv-pip-spacer'; PIP.spacer.innerHTML = `<button type="button" class="btn ghost">↩ ${tr('Стрім у міні-вікні — повернути сюди')}</button>`; PIP.spacer.querySelector('button').onclick = () => pipOff(); }
    PIP.spacer.style.height = f.offsetHeight + 'px'; f.parentNode.insertBefore(PIP.spacer, f);
    f.classList.add('sv-pip'); pipBar(f); pipPlace(f);
    $('svPip').classList.add('on');
  }
  function pipOff() {
    const f = pipFrame(); if (!f || !PIP.on) return;
    PIP.on = false; PIP.auto = false;
    f.classList.remove('sv-pip', 'pip-drag'); f.removeAttribute('style');
    const bar = f.querySelector('.pip-bar'); if (bar) bar.remove();
    if (PIP.moved && PIP.spacer.parentNode) { PIP.spacer.parentNode.insertBefore(f, PIP.spacer); PIP.moved = false; }   // плеєр перезавантажиться — інакше не можна
    PIP.spacer.remove();
    $('svPip').classList.remove('on');
  }
  // пішов з вкладки «Стрім і чат» — віконце переїжджає на рівень сторінки й лишається видимим
  let pipKeepOff = false;
  function pipLeaveView() {
    if (!svInit) return;
    if (!PIP.on && pipAutoOn() && !pipKeepOff) pipOn(true);
    if (PIP.on && !PIP.moved) { const f = pipFrame(); PIP.moved = true; document.body.appendChild(f); pipPlace(f); }
  }
  function pipEnterView() {
    pipKeepOff = false;
    if (PIP.on && PIP.auto && PIP.moved) pipOff();   // повернувся — автоматичне віконце саме сідає назад у картку
  }
  async function pipWindow() {
    try {
      const w = await window.documentPictureInPicture.requestWindow({ width: 480, height: 270 });
      w.document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
      const i = w.document.createElement('iframe'); i.src = svUrls().player; i.allow = 'autoplay; fullscreen'; i.style.cssText = 'border:0;width:100vw;height:100vh;display:block';
      w.document.body.appendChild(i); pipOff();
    } catch (e) { toast(tr('Не вдалося відкрити окреме вікно') + ': ' + e.message, true); }
  }
  function initPip() {
    if (!$('svPip') || initPip.done) return; initPip.done = true;
    $('svPip').onclick = () => (PIP.on ? pipOff() : pipOn(false));
    $('svPipAuto').checked = pipAutoOn();
    $('svPipAuto').onchange = e => pipSave({ auto: e.target.checked });
    // гортаєш чат униз і плеєр зникає з екрана — він сам згортається в міні-вікно
    if ('IntersectionObserver' in window) new IntersectionObserver(es => {
      for (const en of es) {
        if (view !== 'stream' || $('streamView').classList.contains('sv-full')) continue;
        if (!en.isIntersecting && !PIP.on && pipAutoOn() && en.boundingClientRect.bottom < 0) pipOn(true);
        else if (en.isIntersecting && PIP.on && PIP.auto && !PIP.moved) pipOff();
      }
    }, { threshold: 0 }).observe(document.querySelector('.sv-player'));
    addEventListener('resize', () => { const f = pipFrame(); if (PIP.on && f) pipPlace(f); });
  }
