  // ═════ ⌘ Командна палітра: Ctrl+K (на телефоні — кнопка 🔎 зверху). Набираєш «кліп», «паніка», «дуель @нік» — і дія виконується ═════
  const PAL = { open: false, items: [], sel: 0 };
  const visible = el => !!el && !el.hidden && !el.closest('[hidden]') && el.getClientRects().length > 0;
  const lbl = el => (el.title && el.textContent.trim().length < 3 ? el.title : el.textContent).replace(/\s+/g, ' ').trim();
  function palCollect() {
    const out = [], seen = new Set();
    const add = (icon, text, run, hint = '', kw = '') => { const k = text.toLowerCase(); if (!text || seen.has(k)) return; seen.add(k); out.push({ icon, text, run, hint, kw: (text + ' ' + hint + ' ' + kw).toLowerCase() }); };
    // швидкі кнопки
    for (const b of $$('#quickBar .qb, .topbar .btn.icon')) if (visible(b) && !b.disabled) add('⚡', lbl(b) || b.title, () => b.click(), b.title && lbl(b) !== b.title ? b.title : '');
    // типи дропу
    for (const b of $$('#tabs button')) add('📤', tr('Надіслати') + ': ' + lbl(b), () => { goView('drops'); b.click(); setTimeout(() => { const i = document.querySelector('.pane.on input, .pane.on textarea'); i && i.focus(); }, 80); }, '', 'дроп send');
    // вкладки й розділи налаштувань
    for (const b of $$('#viewTabs button')) if (!b.hidden) add('🗂', lbl(b), () => b.click(), tr('вкладка'));
    if ($('vtAnn') && !$('vtAnn').hidden) add('📣', tr('Анонси в Telegram'), () => goView('ann'), '', 'telegram tg анонси');
    for (const b of $$('#mTabs button')) if (!b.hidden) add('⚙️', lbl(b), () => { goView('manage'); b.click(); }, tr('Налаштування дропу'), 'settings');
    // дії з параметром
    if ($('duelBtn') && visible($('duelBtn'))) add('⚔️', tr('Дуель @нік'), q => { const m = /@?([a-z0-9_]{3,25})/i.exec(q.replace(/^.*?дуел\S*|^.*?duel\S*/i, '')); $('duelBtn').click(); if (m) setTimeout(() => { const i = document.querySelector('#duelBox input'); if (i) { i.value = m[1]; i.dispatchEvent(new Event('input')); } }, 60); }, tr('напиши «дуель @нік»'), 'duel');
    add('🧭', tr('Тур по панелі'), () => tourStart(), tr('показати, що де'), 'tour help допомога');
    add('🔎', tr('Тема: полотно / темна'), () => $('themeBtn').click(), '', 'theme dark light');
    return out;
  }
  function goView(v) { const b = document.querySelector(`#viewTabs [data-v="${v}"]`); if (b && !b.classList.contains('on')) b.click(); }
  function palScore(it, q) {
    if (!q) return 1;
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let sc = 0;
    for (const w of words) { const i = it.kw.indexOf(w); if (i < 0 && !/^@/.test(w)) return 0; sc += i === 0 ? 3 : i > 0 && it.kw[i - 1] === ' ' ? 2 : 1; }
    return sc;
  }
  function palDraw() {
    const q = $('palIn').value.trim();
    PAL.list = PAL.items.map(it => ({ it, s: palScore(it, q) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 12).map(x => x.it);
    PAL.sel = Math.min(PAL.sel, Math.max(0, PAL.list.length - 1));
    const ul = $('palList'); ul.innerHTML = '';
    PAL.list.forEach((it, i) => {
      const li = document.createElement('li'); li.className = i === PAL.sel ? 'on' : '';
      li.innerHTML = '<span class="i"></span><span class="t"></span><span class="h"></span>';
      li.querySelector('.i').textContent = it.icon; li.querySelector('.t').textContent = it.text; li.querySelector('.h').textContent = it.hint;
      li.onmousemove = () => { if (PAL.sel !== i) { PAL.sel = i; palDraw(); } };
      li.onclick = () => palRun(i);
      ul.appendChild(li);
    });
    if (!PAL.list.length) ul.innerHTML = `<li class="dim">${tr('Нічого не знайдено')}</li>`;
  }
  function palRun(i) { const it = PAL.list[i]; const q = $('palIn').value; palClose(); if (it) setTimeout(() => it.run(q), 30); }
  function palOpen() {
    if (!me || $('appView').hidden) return;
    PAL.items = palCollect(); PAL.sel = 0; PAL.open = true;
    $('pal').hidden = false; $('palIn').value = ''; palDraw(); setTimeout(() => $('palIn').focus(), 20);
  }
  function palClose() { PAL.open = false; $('pal').hidden = true; }
  function initPalette() {
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) { e.preventDefault(); PAL.open ? palClose() : palOpen(); }
    });
    $('palBtn').onclick = palOpen;
    $('pal').onclick = e => { if (e.target === $('pal')) palClose(); };
    $('palIn').oninput = () => { PAL.sel = 0; palDraw(); };
    $('palIn').onkeydown = e => {
      if (e.key === 'Escape') return palClose();
      if (e.key === 'ArrowDown') { e.preventDefault(); PAL.sel = Math.min(PAL.sel + 1, PAL.list.length - 1); palDraw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); PAL.sel = Math.max(PAL.sel - 1, 0); palDraw(); }
      if (e.key === 'Enter') { e.preventDefault(); palRun(PAL.sel); }
    };
  }

  // ═════ 📲 ярлики на іконці застосунку (довге натискання на іконку Mod Drop): /?act=clip | snap | ptt | mark ═════
  function runShortcut() {
    const act = new URLSearchParams(location.search).get('act'); if (!act) return;
    history.replaceState(null, '', location.pathname);
    const ids = { clip: 'clipBtn', snap: 'snapBtn', ptt: 'pttBtn', mark: 'markBtn', replay: 'replayBtn', panic: 'panicBtn' };
    const id = ids[act]; if (!id) return;
    let n = 0; const t = setInterval(() => {   // чекаємо, поки панель домалюється
      const b = $(id);
      if (b && visible(b) && !b.disabled) {
        clearInterval(t);
        if (act === 'ptt') { b.scrollIntoView({ block: 'center' }); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 2400); toast(tr('📻 Рація: затисни кнопку й говори')); }
        else b.click();
      }
      else if (++n > 40) { clearInterval(t); toast(tr('Ця дія зараз недоступна'), true); }
    }, 150);
  }
