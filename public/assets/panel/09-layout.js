  // ═════ 🧩 Свій вигляд панелі: сховати зайві кнопки й переставити їх (зберігається в програмі — однаково на всіх пристроях) ═════
  const LAY = { qb: { box: () => $('quickBar'), items: () => $$('#quickBar > .qb').filter(b => b.id && b.id !== 'layBtn'), key: b => b.id },
    tabs: { box: () => $('tabs'), items: () => $$('#tabs > button[data-t]'), key: b => b.dataset.t } };
  let layout = { qb: { order: [], hide: [] }, tabs: { order: [], hide: [] } }, layEditing = false, layBefore = null;
  function applyLayout() {
    for (const [part, P] of Object.entries(LAY)) {
      const L = layout[part] || { order: [], hide: [] };
      P.items().forEach((b, i) => {
        const k = P.key(b), at = L.order.indexOf(k);
        b.style.order = at >= 0 ? String(10 + at) : String(500 + i);
        b.classList.toggle('lay-hide', L.hide.includes(k));
      });
    }
  }
  function initLayout() {
    if (!$('quickBar')) return;
    if (cfg.layout) layout = { qb: { order: [], hide: [], ...(cfg.layout.qb || {}) }, tabs: { order: [], hide: [], ...(cfg.layout.tabs || {}) } };
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn qb lay-btn'; b.id = 'layBtn'; b.textContent = '✏️'; b.style.order = '9999';
    b.title = tr('Налаштувати панель: сховати чи переставити кнопки (тільки для тебе)');
    b.onclick = () => (layEditing ? layDone(true) : layEdit());
    $('quickBar').appendChild(b);
    applyLayout();
    // кнопки, що зʼявляються пізніше (ігри, маскот), теж отримують своє місце
    new MutationObserver(() => { if (!layEditing) applyLayout(); }).observe($('quickBar'), { attributes: true, attributeFilter: ['hidden'], subtree: true });
  }
  function layEdit() {
    layEditing = true; layBefore = JSON.stringify(layout);
    document.body.classList.add('lay-edit'); $('layBtn').textContent = '✅';
    let bar = $('layBar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'layBar'; bar.className = 'glass lay-bar';
      bar.innerHTML = `<span>✏️ ${tr('Натисни кнопку — сховати або показати. Тягни — переставити. Сховане лишається в пошуку Ctrl+K.')}</span><span class="sp"></span>`;
      bar.appendChild(btn(tr('Скинути'), 'ghost', () => { layout = { qb: { order: [], hide: [] }, tabs: { order: [], hide: [] } }; applyLayout(); }));
      bar.appendChild(btn(tr('Скасувати'), 'ghost', () => { layout = JSON.parse(layBefore); applyLayout(); layDone(false); }));
      bar.appendChild(btn('✅ ' + tr('Готово'), 'primary', () => layDone(true)));
      document.body.appendChild(bar);
    }
    bar.hidden = false;
    for (const [part, P] of Object.entries(LAY)) P.box().addEventListener('pointerdown', layDown, true), P.box().addEventListener('click', layClick, true);
  }
  function layDone(save) {
    layEditing = false; document.body.classList.remove('lay-edit'); $('layBtn').textContent = '✏️';
    if ($('layBar')) $('layBar').hidden = true;
    for (const P of Object.values(LAY)) { P.box().removeEventListener('pointerdown', layDown, true); P.box().removeEventListener('click', layClick, true); }
    applyLayout();
    if (save && JSON.stringify(layout) !== layBefore) api('/api/me/layout', { json: { layout } }).then(() => toast(tr('💾 Вигляд панелі збережено'))).catch(e => toast(e.message, true));
  }
  const layPart = el => (el.closest('#quickBar') ? 'qb' : el.closest('#tabs') ? 'tabs' : '');
  // у режимі налаштування клік не виконує дію кнопки, а ховає/показує її
  let layDrag = null, layMoved = false;
  function layClick(e) {
    const part = layPart(e.target), P = LAY[part]; if (!P) return;
    const b = P.items().find(x => x.contains(e.target)); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (layMoved) { layMoved = false; return; }
    const L = layout[part], k = P.key(b);
    L.hide = L.hide.includes(k) ? L.hide.filter(x => x !== k) : [...L.hide, k];
    applyLayout();
  }
  function layDown(e) {
    const part = layPart(e.target), P = LAY[part]; if (!P) return;
    const b = P.items().find(x => x.contains(e.target)); if (!b) return;
    layMoved = false;
    const sx = e.clientX, sy = e.clientY;
    const move = ev => {
      if (!layDrag && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
      if (!layDrag) { layDrag = b; b.classList.add('lay-drag'); }
      ev.preventDefault();
      const over = document.elementFromPoint(ev.clientX, ev.clientY), t = over && P.items().find(x => x !== b && x.contains(over));
      if (!t) return;
      const list = P.items().sort((x, y) => (+x.style.order || 0) - (+y.style.order || 0)).map(P.key);
      const from = list.indexOf(P.key(b)), to = list.indexOf(P.key(t));
      list.splice(from, 1); list.splice(to, 0, P.key(b));
      layout[part].order = list; applyLayout();
    };
    const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); if (layDrag) { layDrag.classList.remove('lay-drag'); layDrag = null; layMoved = true; setTimeout(() => { layMoved = false; }, 300); } };
    document.addEventListener('pointermove', move, { passive: false }); document.addEventListener('pointerup', up);
  }
