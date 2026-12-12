  // ═════ 🧭 Навчальний тур: підсвічує частини панелі й пояснює їх. Сам пропонується при першому вході; знову — Ctrl+K → «Тур» ═════
  const TOUR_KEY = 'md_tour_v1';
  const tourSteps = () => {
    const B = me && me.role === 'broadcaster';
    const goV = v => () => { const b = document.querySelector(`#viewTabs [data-v="${v}"]`); if (b && !b.classList.contains('on')) b.click(); };
    const goG = g => () => { goV('manage')(); const b = document.querySelector(`#mTabs [data-g="${g}"]`); if (b) b.click(); };
    const s = [
      { sel: '#viewTabs', pre: goV('drops'), t: 'Вкладки', d: B ? '«Дропи» — надсилати на стрім. «Стрім і чат» — трансляція, свій чат Twitch і інструменти модерів. «Налаштування дропу» — усе про програму.' : '«Дропи» — надсилати стрімеру на екран. «Стрім і чат» — трансляція, чат Twitch і інструменти модератора.' },
      { sel: '#tabs', pre: goV('drops'), t: 'Що надіслати', d: 'Картинка, GIF, відео, музика, текст чи стаття. Можна просто вставити посилання — тип визначиться сам. «Малювати» — намалювати поверх стріму.' },
      { sel: '#sendBtn', t: 'Показати', d: 'Після натискання кілька секунд можна «↩ Відкликати», якщо промахнувся. Унизу є перемикач «Тільки стрімеру»: тоді на стрім не піде.' },
      { sel: '#quickBar', t: 'Швидкі кнопки', d: 'Кліп, мітка в записі, скрін стріму, рація голосом, ігри для чату, маскот. Які саме кнопки видно, залежить від того, що ввімкнено.' },
      { sel: '#chatBox', t: 'Чат модерів', d: 'Глядачі його не бачать. Можна ввімкнути наскрізне шифрування — тоді навіть на ПК стрімера лежить лише шифр.' },
    ];
    if (B) s.push(
      { sel: '#mTabs', pre: goV('manage'), t: 'Налаштування дропу', d: 'Усе згруповано тут: вигляд, модери, ігри, Telegram, банка Monobank, безпека, діагностика.' },
      { sel: '#ownerLinks', pre: goG('links'), t: 'Посилання для OBS', d: 'Скопіюй посилання оверлею й додай у OBS як «Браузер» (1920×1080). Звідси ж — посилання для модерів.' },
      { sel: '#mods', pre: goG('mods'), t: 'Модери', d: 'Модери Twitch зʼявляться самі після входу. Можна дати доступ будь-кому вручну, поставити кулдаун і зняти окремі права (🔑).' },
      { sel: '#secTfa', pre: goG('sec'), t: 'Безпека', d: 'Увімкни друге підтвердження: тоді навіть з твоїм Twitch ніхто не зайде в налаштування з чужого пристрою.' },
    );
    else s.push({ sel: '#myTfaBox', t: 'Мій вхід', d: 'Тут можна підключити автентифікатор на телефоні — тоді з твоїм Twitch ніхто чужий не зайде в панель.' });
    s.push({ sel: '#palBtn', pre: goV('drops'), t: 'Швидкий пошук дій', d: 'Ctrl+K (або 🔎): набери «кліп», «паніка», «дуель @нік» — і дія виконається без пошуку кнопок.' });
    return s;
  };
  let tourI = 0, tourList = [];
  function tourShow() {
    const box = $('tour'), hole = $('tourHole'), tip = $('tourTip');
    while (tourI < tourList.length) {
      const st = tourList[tourI]; if (st.pre) try { st.pre(); } catch {}
      const el = document.querySelector(st.sel);
      if (el && !el.hidden && !el.closest('[hidden]') && el.getClientRects().length) break;
      tourI++;
    }
    if (tourI >= tourList.length) return tourEnd(true);
    const st = tourList[tourI], el = document.querySelector(st.sel);
    el.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
    box.hidden = false;
    requestAnimationFrame(() => {
      const r = el.getBoundingClientRect(), pad = 6;
      Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      $('tourT').textContent = tr(st.t); $('tourD').textContent = tr(st.d);
      $('tourN').textContent = `${tourI + 1} / ${tourList.length}`;
      $('tourBack').hidden = tourI === 0; $('tourNext').textContent = tr(tourI === tourList.length - 1 ? 'Готово 🌻' : 'Далі →');
      const below = r.bottom + 220 < innerHeight;
      tip.style.top = (below ? r.bottom + 14 : Math.max(10, r.top - tip.offsetHeight - 14)) + 'px';
      tip.style.left = Math.max(10, Math.min(innerWidth - tip.offsetWidth - 10, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    });
  }
  function tourEnd(done) {
    $('tour').hidden = true;
    try { localStorage.setItem(TOUR_KEY, done ? 'done' : 'skip'); } catch {}
    if (done) toast(tr('🌻 Готово! Тур можна пройти знову: Ctrl+K → «Тур»'));
  }
  function tourStart() { tourList = tourSteps(); tourI = 0; $('tourAsk').hidden = true; tourShow(); }
  function initTour() {
    $('tourNext').onclick = () => { tourI++; tourShow(); };
    $('tourBack').onclick = () => { tourI = Math.max(0, tourI - 1); tourShow(); };
    $('tourSkip').onclick = () => tourEnd(false);
    $('tourGo').onclick = tourStart;
    $('tourLater').onclick = () => { $('tourAsk').hidden = true; try { localStorage.setItem(TOUR_KEY, 'skip'); } catch {} };
    addEventListener('resize', () => { if (!$('tour').hidden) tourShow(); });
    document.addEventListener('keydown', e => { if ($('tour').hidden) return; if (e.key === 'Escape') tourEnd(false); if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); $('tourNext').click(); } if (e.key === 'ArrowLeft') $('tourBack').click(); });
    let seen = ''; try { seen = localStorage.getItem(TOUR_KEY) || ''; } catch {}
    if (!seen && !cfg.needTfa) setTimeout(() => { $('tourAsk').hidden = false; $('tourHi').textContent = tr(me.role === 'broadcaster' ? 'Привіт! Показати за хвилину, що де в панелі?' : `Привіт, @${me.login}! Показати за хвилину, як тут усе влаштовано?`); }, 1500);
  }
