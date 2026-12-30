// Панель Mod Drop — частина «07-settings». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ гарячі клавіші, Stream Deck, команди в чаті ═════
  const HK = [
    ['skip', 'Прибрати з екрана', 'Поточне зникає, далі йде черга'],
    ['hide', 'Сховати все', 'Прибрати з екрана й поставити чергу на паузу'],
    ['pause', 'Пауза / продовжити чергу', 'Нове чекає, поки не продовжиш'],
    ['toggle', 'Прийом від модерів', 'Увімкнути або вимкнути'],
    ['clear', 'Очистити чергу', 'Прибрати все, що чекає'],
    ['drawclear', 'Стерти малюнки', 'Прибрати всі малюнки модерів з екрана'],
    ['request', '🙋 Покликати модерів', 'Запит «зазирни в чат» усім модерам зі сповіщенням'],
    ['replay', '⏪ Повтор моменту', 'Останні секунди ефіру з буфера повтору OBS — одразу на стрім'],
    ['clip', '✂️ Кліп', 'Кліп останніх секунд ефіру на Twitch, посилання — у чат модерів'],
    ['credits', '📜 Титри', 'Показати / сховати вишиті титри стріму'],
    ['voice', '🎙 Голосова команда', 'Помічник слухає одну фразу: «кліп», «мітка», «модери, …» (вкладка помічника має бути відкрита)'],
    ['aitalk', '🌻 Розмова з Соняхом', 'Скажи будь-що — ШІ-Сонях відповість голосом маскота й зробить, що попросиш (вкладка помічника має бути відкрита)'],
    ['srpause', '🎵 Музика: пауза / грати', 'Замовлення музики (плеєр в OBS)'],
    ['srskip', '🎵 Музика: наступний трек', 'Пропустити те, що грає'],
    ['srvolup', '🎵 Музика: гучніше', '+10% гучності плеєра'],
    ['srvoldown', '🎵 Музика: тихіше', '−10% гучності плеєра'],
    ['srblock', '🎵 Музика: заборонити трек', 'Пропустити й більше ніколи не грати цей трек'],
  ];
  const SD = [['skip', 'Прибрати з екрана'], ['hide', 'Сховати все'], ['pause', 'Пауза / продовжити'], ['pauseon', 'Пауза'], ['resume', 'Продовжити'], ['clear', 'Очистити чергу'], ['toggle', 'Прийом увімк./вимк.'], ['on', 'Прийом увімкнути'], ['off', 'Прийом вимкнути'], ['drawclear', 'Стерти малюнки'], ['request', '🙋 Покликати модерів'], ['replay', '⏪ Повтор моменту'], ['clip', '✂️ Кліп'], ['credits', '📜 Титри'], ['voice', '🎙 Голосова команда'], ['aitalk', '🌻 Розмова з Соняхом'], ['srpause', '🎵 Пауза / грати'], ['srskip', '🎵 Наступний трек'], ['srvolup', '🎵 Гучніше'], ['srvoldown', '🎵 Тихіше'], ['srblock', '🎵 Заборонити трек']];
  let extras = null;
  const KEYNAME = c => {
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    if (/^F\d{1,2}$/.test(c)) return c;
    if (/^Numpad\d$/.test(c)) return 'Num' + c.slice(6);
    return ({ Space: 'Space', Enter: 'Enter', Tab: 'Tab', Escape: 'Esc', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Pause: 'Pause', ScrollLock: 'ScrollLock', NumpadMultiply: 'Num*', NumpadAdd: 'Num+', NumpadSubtract: 'Num-', NumpadDecimal: 'Num.', NumpadDivide: 'Num/',
      Semicolon: ';', Equal: '=', Comma: ',', Minus: '-', Period: '.', Slash: '/', Backquote: '`', BracketLeft: '[', Backslash: '\\', BracketRight: ']', Quote: "'" })[c] || '';
  };
  async function loadExtras() {
    try { extras = await api('/api/extras'); renderExtras(); } catch (e) { $('hkSt').className = 'hk-st err'; $('hkSt').textContent = '⚠️ ' + e.message; }
  }
  function initExtras() {
    $('chatCmd').onchange = e => saveExtras({ chatCommands: e.target.checked }, e.target.checked ? '💬 Команди в чаті увімкнено' : 'Команди в чаті вимкнено');
    if ($('sdRegen')) $('sdRegen').onclick = () => confirm('Зробити новий ключ? Старі посилання в Stream Deck перестануть працювати, їх треба буде вставити знову.') && saveExtras({ regenControlKey: true }, '🔑 Новий ключ готовий');
    loadExtras();
    setInterval(() => { if (!document.hidden && extras && (extras.chatStatus.status !== 'on' || extras.hotkeyStatus.state === 'starting')) loadExtras(); }, 8000);
  }
  async function saveExtras(body, okMsg) {
    try { await api('/api/extras', { json: body }); if (okMsg) toast(okMsg); }
    catch (e) { toast(e.message, true); }
    loadExtras();
  }
  function renderExtras() {
    const x = extras;
    // статус чату
    const cs = x.chatStatus;
    $('chatSt').textContent = !x.chatCommands ? 'вимкнено' : cs.status === 'on' ? `✅ ${tr('слухаю')} #${cs.channel}` : cs.status === 'connecting' ? '⏳ підключаюсь до чату…' : cs.status === 'error' ? `⚠️ ${tr("немає зв'язку з чатом")} (${cs.error}), ${tr('пробую ще')}` : '—';
    if (me.role !== 'broadcaster') return;   // модер: свої клавіші й кнопки — у renderMyKeys
    // гарячі клавіші
    const box = $('hkList'); box.innerHTML = '';
    for (const [a, name, desc] of HK) {
      const t = document.createElement('div'); t.className = 't'; t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = name; t.querySelector('span').textContent = desc;
      const k = document.createElement('div'); k.className = 'hk-key';
      const rec = document.createElement('button'); rec.type = 'button'; rec.className = 'rec' + (x.hotkeys[a] ? '' : ' empty');
      rec.textContent = x.hotkeys[a] || 'не задано';
      rec.disabled = !x.hotkeysSupported;
      rec.onclick = () => listenKey(rec, a);
      const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'clr'; clr.textContent = '✕'; clr.title = 'Вимкнути';
      clr.disabled = !x.hotkeysSupported || !x.hotkeys[a];
      clr.onclick = () => saveExtras({ hotkeys: { [a]: '' } });
      k.append(rec, clr);
      box.append(t, k);
    }
    const hs = x.hotkeyStatus, st2 = $('hkSt');
    const failed = (hs.failed || []).map(a => (HK.find(h => h[0] === a) || [, a])[1]);
    if (!x.hotkeysSupported) { st2.className = 'hk-st warn'; st2.textContent = 'Глобальні гарячі клавіші працюють лише на Windows. Посилання для Stream Deck нижче працюють усюди.'; }
    else if (hs.state === 'on' && !failed.length) { st2.className = 'hk-st ok'; st2.textContent = '✅ Гарячі клавіші працюють'; }
    else if (hs.state === 'on') { st2.className = 'hk-st err'; st2.textContent = `⚠️ Зайняті іншою програмою, вибери іншу комбінацію: ${failed.join(', ')}`; }
    else if (hs.state === 'starting') { st2.className = 'hk-st warn'; st2.textContent = '⏳ Вмикаю…'; }
    else if (hs.state === 'error') { st2.className = 'hk-st err'; st2.textContent = '⚠️ Не вдалося ввімкнути: ' + hs.error; }
    else { st2.className = 'hk-st'; st2.textContent = 'Жодної комбінації не задано'; }
    // Stream Deck (ключ бачить лише стрімер)
    if (!x.controlUrls) { const b = $('sdBox'); if (b) b.hidden = true; return; }
    const sd = $('sdList'); sd.innerHTML = '';
    for (const [a, name] of SD) {
      const l = document.createElement('div'); l.className = 'lbl2'; l.textContent = name;
      const c = document.createElement('div'); c.className = 'copyline';
      const i = document.createElement('input'); i.className = 'input'; i.readOnly = true; i.value = x.controlUrls[a]; i.setAttribute('data-secret', '');
      c.append(i); sd.append(l, c);
    }
    MDSecret.enhance(sd);
  }
  let listening = null;
  function listenKey(rec, action, onCombo) {
    if (listening) listening.stop();
    rec.classList.add('listening'); rec.textContent = 'натисни комбінацію…';
    const onKey = e => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) return stop(true);
      if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) {
        rec.textContent = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Win'].filter(Boolean).join('+') + '+…';
        return;
      }
      const k = KEYNAME(e.code);
      if (!k) { toast('Цю клавішу не можна використати', true); return stop(true); }
      const combo = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Win', k].filter(Boolean).join('+');
      stop(false);
      if (onCombo) onCombo(action, combo); else saveExtras({ hotkeys: { [action]: combo } }, `⌨️ ${combo} збережено`);
    };
    const stop = redraw => {
      document.removeEventListener('keydown', onKey, true); rec.removeEventListener('blur', blur);
      rec.classList.remove('listening'); listening = null;
      if (redraw) (onCombo ? renderMyKeys : renderExtras)();
    };
    const blur = () => stop(true);
    document.addEventListener('keydown', onKey, true);
    rec.addEventListener('blur', blur);
    listening = { stop: () => stop(true) };
  }

  // ═════ ⌨️ свої клавіші й кнопки модера: діють від його імені й у межах його прав ═════
  let myKeys = null;
  const MY_LBL = a => { const h = HK.find(x => x[0] === a), d = SD.find(x => x[0] === a); return h ? [h[1], h[2]] : [d ? d[1] : a, '']; };
  function initMyKeys() {
    if (initMyKeys.done || me.role === 'broadcaster') return; initMyKeys.done = true;
    const sub = $('hkBox').querySelector('.card-title .sub'); if (sub) sub.textContent = tr('свої, працюють у твоїй панелі');
    const hint = $('hkBox').querySelector('.hint'); if (hint) hint.textContent = tr('Натисни на поле й затисни комбінацію: Ctrl, Alt, Shift або Win + клавіша. ✕ вимикає. Твої клавіші ловить твоя панель Mod Drop (браузер чи встановлена програма), поки вона відкрита й активна. Щоб працювало просто в грі — використай кнопки Stream Deck нижче або будь-яку програму, що вміє відкрити посилання за клавішею.');
    const sdh = $('sdBox').querySelector('.hint'); if (sdh) sdh.innerHTML = tr('Твої особисті посилання: дія піде від твого імені й лише в межах твоїх прав. У Stream Deck: дія <b>System → Website</b> з <b>«GET request in background»</b>. Працюють з будь-якого ПК.') + ' <button class="link-reset" id="myKeyRegen" type="button">🔑 ' + tr('Новий ключ') + '</button>';
    $('myKeyRegen').onclick = () => confirm(tr('Зробити новий ключ? Старі посилання в Stream Deck перестануть працювати.')) && saveMyKeys({ regen: true }, tr('🔑 Новий ключ готовий'));
    api('/api/my/keys').then(r => { myKeys = r; renderMyKeys(); }).catch(e => { $('hkSt').className = 'hk-st err'; $('hkSt').textContent = '⚠️ ' + e.message; });
    // клавіші ловимо в самій панелі
    document.addEventListener('keydown', e => {
      if (!myKeys || listening || e.repeat || !(e.ctrlKey || e.altKey || e.metaKey || /^F(1[3-9]|2[0-4])$/.test(e.code))) return;
      const k = KEYNAME(e.code); if (!k) return;
      const combo = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Win', k].filter(Boolean).join('+').toLowerCase();
      const a = Object.keys(myKeys.hotkeys || {}).find(x => String(myKeys.hotkeys[x]).toLowerCase() === combo); if (!a) return;
      e.preventDefault();
      api('/api/my/act', { json: { action: a } }).then(r => toast('⌨️ ' + MY_LBL(a)[0] + (r && r.url ? ' — ' + r.url : ''))).catch(er => toast(er.message, true));
    }, true);
  }
  function saveMyKeys(body, okMsg) {
    return api('/api/my/keys', { json: body }).then(r => { myKeys = r; renderMyKeys(); if (okMsg) toast(okMsg); }).catch(e => { toast(e.message, true); renderMyKeys(); });
  }
  function renderMyKeys() {
    const x = myKeys; if (!x) return;
    const box = $('hkList'); box.innerHTML = '';
    for (const a of x.actions.filter(a => HK.some(h => h[0] === a))) {
      const [name, desc] = MY_LBL(a);
      const t = document.createElement('div'); t.className = 't'; t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = tr(name); t.querySelector('span').textContent = tr(desc);
      const k = document.createElement('div'); k.className = 'hk-key';
      const rec = document.createElement('button'); rec.type = 'button'; rec.className = 'rec' + (x.hotkeys[a] ? '' : ' empty');
      rec.textContent = x.hotkeys[a] || tr('не задано');
      rec.onclick = () => listenKey(rec, a, (act, combo) => saveMyKeys({ hotkeys: { [act]: combo } }, `⌨️ ${combo} ${tr('збережено')}`));
      const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'clr'; clr.textContent = '✕'; clr.title = tr('Вимкнути');
      clr.disabled = !x.hotkeys[a];
      clr.onclick = () => saveMyKeys({ hotkeys: { [a]: '' } });
      k.append(rec, clr);
      box.append(t, k);
    }
    const n = Object.keys(x.hotkeys || {}).length;
    $('hkSt').className = 'hk-st' + (n ? ' ok' : ''); $('hkSt').textContent = n ? '✅ ' + tr('Твої клавіші працюють у цій панелі') : tr('Жодної комбінації не задано');
    const sd = $('sdList'); sd.innerHTML = '';
    if (!x.controlUrls) return;
    for (const a of x.actions) {
      const l = document.createElement('div'); l.className = 'lbl2'; l.textContent = tr(MY_LBL(a)[0]);
      const c = document.createElement('div'); c.className = 'copyline';
      const i = document.createElement('input'); i.className = 'input'; i.readOnly = true; i.value = x.controlUrls[a]; i.setAttribute('data-secret', '');
      c.append(i); sd.append(l, c);
    }
    MDSecret.enhance(sd);
  }

  // ═════ журнал і статистика ═════
  const VIA = { panel: '', chat: 'чат', fav: '⭐', reshow: '↻', log: 'журнал', template: 'шаблон' };
  let logT = null, logSeq = 0, lastHistTop = null;
  const logSoon = () => { clearTimeout(logT); logT = setTimeout(loadLog, 700); };
  // ═════ 🧵 вигляд самої панелі: полотно, живий соняшник, монограма, вишиті іконки, час доби, звуки ═════
  const ICON_BY_ID = { credBtn: 'scroll', reqBtn: 'hand', markBtn: 'bookmark', clipBtn: 'scissors', snapBtn: 'camera', rpBtn: 'rewind', predBtn: 'die', mascotTgl: 'sunflower', mascotBtn: 'bubble', pttBtn: 'radio', rehearseBtn: 'masks', panicBtn: 'siren' };
  const ICON_BY_G = { main: 'gear', mods: 'people', links: 'chain', voice: 'sunflower', scene: 'field', zones: 'diamond', keys: 'keyboard', log: 'bars', diag: 'heart' };
  const ICON_BY_V = { drops: 'drops', stream: 'tv', manage: 'sliders' };
  function stitchButton(b, name) {
    if (!b || !name || b.querySelector('svg.xi')) return;
    const tn = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    const t = document.createElement('template'); t.innerHTML = MDStitch.icon(name);
    if (tn) { tn.textContent = tn.textContent.replace(/^\s*\S+\s*/u, ' '); b.insertBefore(t.content.firstChild, tn); }
    else b.insertBefore(t.content.firstChild, b.firstChild);
  }
  function brandLogos() {
    for (const l of $$('.logo')) {
      if (l.querySelector('.live-sf')) continue;
      const f = l.querySelector('.flower'); if (f) { f.className = 'flower live-sf'; f.innerHTML = '<i class="stem"></i><i class="hd"></i>'; }
      const sm = l.querySelector('small');
      const b = document.createElement('div'); b.className = 'brand';
      b.innerHTML = MDStitch.monogram();
      const s2 = document.createElement('small'); s2.textContent = 'Mod Drop' + (sm ? ' · ' + sm.textContent : ''); s2.dataset.base = sm ? sm.textContent : '';
      b.appendChild(s2);
      [...l.childNodes].forEach(n => { if (n !== f) n.remove(); });
      l.appendChild(b);
    }
  }
  function initStitch() {
    if (!window.MDStitch) return;
    brandLogos();
    for (const [id, n] of Object.entries(ICON_BY_ID)) stitchButton($(id), n);
    $$('#mTabs button').forEach(b => stitchButton(b, ICON_BY_G[b.dataset.g]));
    $$('#viewTabs button').forEach(b => stitchButton(b, ICON_BY_V[b.dataset.v]));
    $$('.ill-slot').forEach(i => { i.outerHTML = MDStitch[i.dataset.ill] ? MDStitch[i.dataset.ill]() : ''; });
    const thB = $('themeBtn'), sB = $('uiSndBtn');
    const drawBtns = () => {
      const lin = document.body.classList.contains('th-linen');
      thB.textContent = lin ? '🌙' : '🧵'; thB.title = tr(lin ? 'Темна тема' : 'Тема «полотно»');
      sB.textContent = MDStitch.sound ? '🔈' : '🔇'; sB.title = tr(MDStitch.sound ? 'Вимкнути звуки інтерфейсу' : 'Увімкнути звуки інтерфейсу');
      const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = lin ? '#f1e7d1' : '#0b0a10';
    };
    thB.onclick = () => { const lin = !document.body.classList.contains('th-linen'); document.body.classList.toggle('th-linen', lin); try { localStorage.setItem('md_theme', lin ? 'linen' : 'dark'); } catch {} MDStitch.play('click'); drawBtns(); };
    sB.onclick = () => { MDStitch.setSound(!MDStitch.sound); MDStitch.play('click'); drawBtns(); };
    drawBtns();
    // тихе клацання на перемикачах і вкладках
    document.addEventListener('change', e => { if (e.target.closest && e.target.closest('.switch')) MDStitch.play('click'); }, true);
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.seg button, #tabs button, #viewTabs button, #mTabs button, .lk-fonts button, .posgrid button')) MDStitch.play('tick'); }, true);
    // 🌅 час доби
    const tod = () => { const h = new Date().getHours(), k = h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'evening' : 'night'; ['morning', 'day', 'evening', 'night'].forEach(x => document.body.classList.toggle('tod-' + x, x === k)); };
    tod(); setInterval(tod, 5 * 60 * 1000);
  }
  // 🌻 соняшник у шапці: в ефірі — тягнеться до сонця, офлайн — похилився, пауза — зовсім сумний; кивне, коли твій дроп на екрані
  let sfLastCur = '';
  function drawSunflower(s) {
    const live = s.live && s.live.known ? s.live.live : null;
    const pause = !s.enabled || s.queuePaused || s.panic;
    for (const sf of $$('.live-sf')) {
      sf.classList.toggle('s-live', !pause && live === true);
      sf.classList.toggle('s-off', !pause && live === false);
      sf.classList.toggle('s-pause', !!pause);
    }
    const c = s.current;
    if (c && c.id !== sfLastCur) {
      sfLastCur = c.id;
      if (me && c.by && c.by.login === me.login) for (const sf of $$('.live-sf')) { sf.classList.remove('nod'); void sf.offsetWidth; sf.classList.add('nod'); setTimeout(() => sf.classList.remove('nod'), 2000); }
    } else if (!c) sfLastCur = '';
  }
  function flyFlower() {
    const b = [$('sendBtn'), $('mSend')].find(x => x && x.offsetParent);
    if (!b) return;
    const r = b.getBoundingClientRect(), f = document.createElement('i');
    f.className = 'flyflower'; f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height / 2) + 'px';
    f.style.setProperty('--fx', (Math.random() * 140 - 70) + 'px');
    document.body.appendChild(f); setTimeout(() => f.remove(), 1300);
    if (window.MDStitch) MDStitch.play('rustle');
  }
  initStitch();

  // ═════ 🌾 сцена: поле, титри, ціль, ніч, погода, друзі ═════
  function initScene() {
    const set = b => api('/api/settings', { json: b }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    const setF = b => api('/api/field', { json: b }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('fdOn').onchange = e => setF({ field: { enabled: e.target.checked } });
    $('fdDrops').onchange = e => setF({ field: { drops: e.target.checked } });
    $('fdSize').onclick = e => { const b = e.target.closest('button'); if (b) setF({ field: { size: b.dataset.v } }); };
    $('fdReset').onclick = () => confirm(tr('Почати нове поле? Квіти й список для титрів обнуляться.')) && setF({ resetField: true });
    $('crShow').onclick = () => api('/api/credits', { json: { on: true } }).then(() => toast(tr('📜 Титри на стрімі'))).catch(e => toast(e.message, true));
    $('crHide').onclick = () => api('/api/credits', { json: { on: false } }).catch(e => toast(e.message, true));
    $('glOn').onchange = e => set({ goal: { enabled: e.target.checked } });
    $('glType').onchange = e => set({ goal: { type: e.target.value } });
    $('glTarget').onchange = e => set({ goal: { target: +e.target.value } });
    $('glTitle').onchange = e => set({ goal: { title: e.target.value } });
    $('glCount').onchange = e => set({ goal: { count: +e.target.value } });
    $('glPlus').onclick = () => set({ goal: { add: 1 } }); $('glMinus').onclick = () => set({ goal: { add: -1 } }); $('glZero').onclick = () => set({ goal: { count: 0 } });
    $('glPos').onclick = e => { const b = e.target.closest('button'); if (b) set({ goal: { pos: b.dataset.v } }); };
    $('glReset').onchange = e => set({ goal: { resetOnLive: e.target.checked } });
    const hrs = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');
    $('ntFrom').innerHTML = hrs; $('ntTo').innerHTML = hrs;
    $('ntOn').onchange = e => set({ night: { enabled: e.target.checked } });
    $('ntFrom').onchange = e => set({ night: { from: +e.target.value } }); $('ntTo').onchange = e => set({ night: { to: +e.target.value } });
    $('wxOn').onchange = e => set({ weather: { enabled: e.target.checked } });
    $('wxSave').onclick = () => api('/api/weather', { json: { city: $('wxCity').value } }).then(r => toast(`🌦 ${r.name}${r.temp != null ? ' · ' + Math.round(r.temp) + '°' : ''}`)).catch(e => toast(e.message, true));
    $('bdOn').onchange = e => set({ buddiesOn: e.target.checked });
    $('bdGrid').innerHTML = MDBuddies.list.map(([k, n]) => `<div>${MDBuddies.svg(k)}${tr(n)}</div>`).join('');
  }
  const WXN = { clear: '☀️ ясно', clouds: '☁️ хмарно', rain: '🌧 дощ', snow: '❄️ сніг', storm: '⛈ гроза', fog: '🌫 туман' };
  function drawScene(s) {
    const c = s.scene; if (!c || !$('fieldBox')) return;
    const act = document.activeElement;
    $('fdOn').checked = c.field.enabled; $('fdDrops').checked = c.field.drops;
    $('fdSize').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === c.field.size));
    $('fdSt').textContent = `🌼 ${c.flowers} · ${tr('фоловерів')} ${c.session.follows} · ${tr('дропів')} ${c.session.drops}`;
    $('crShow').hidden = c.credits; $('crHide').hidden = !c.credits;
    const g = c.goal;
    $('glOn').checked = g.enabled; $('glType').value = g.type; $('glReset').checked = g.resetOnLive;
    if (act !== $('glTarget')) $('glTarget').value = g.target; if (act !== $('glTitle')) $('glTitle').value = g.title; if (act !== $('glCount')) $('glCount').value = g.count;
    $('glPos').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === g.pos));
    $('ntOn').checked = c.night.enabled; $('ntFrom').value = c.night.from; $('ntTo').value = c.night.to;
    const w = c.weather; $('wxOn').checked = w.enabled; if (act !== $('wxCity') && !$('wxCity').value) $('wxCity').value = w.city || '';
    $('wxSt').textContent = w.name ? `${w.name}: ${WXN[w.kind] ? tr(WXN[w.kind]) : '…'}${w.temp != null ? ' · ' + Math.round(w.temp) + '°' : ''}${w.error ? ' · ⚠️ ' + w.error : ''}` : tr('Дощ, сніг, гроза чи туман над маскотом — як надворі у твоєму місті');
    $('bdOn').checked = c.buddiesOn;
  }
  // 🌺 моя квіточка (для модерів)
  async function initBuddy() {
    if (!me || me.role === 'broadcaster') return;
    const sel = $('myBuddy'), ic = $('buddyIc');
    sel.innerHTML = MDBuddies.list.map(([k, n, e]) => `<option value="${k}">${e} ${tr(n)}</option>`).join('');
    const draw = k => { sel.value = k; ic.innerHTML = MDBuddies.svg(k); };
    try { const r = await api('/api/buddy'); if (!r.on) return; draw(r.kind); $('buddyBox').hidden = false; } catch { return; }
    sel.onchange = () => api('/api/buddy', { json: { kind: sel.value } }).then(r => { draw(r.kind); toast('🌺 ' + tr('Твоя квіточка') + ': ' + sel.selectedOptions[0].textContent); }).catch(e => toast(e.message, true));
  }
  // ═════ 🎙 Голосовий помічник ═════
  function initRegenKey() {
    $('regenKey').onclick = async () => {
      if (!confirm(tr('Створити нове посилання оверлею? Старе одразу перестане працювати. Якщо OBS підключено, програма сама замінить посилання в джерелах-«Браузерах».'))) return;
      $('regenKey').disabled = true;
      try {
        const r = await api('/api/regen-key', { json: {} });
        toast(r.obsChanged && r.obsChanged.length ? tr('🔑 Нове посилання. В OBS оновлено') + ': ' + r.obsChanged.join(', ') : tr('🔑 Нове посилання — встав його в OBS вручну') + (r.obsError ? ' (' + r.obsError + ')' : ''), !(r.obsChanged && r.obsChanged.length));
        setTimeout(() => location.reload(), 2500);
      } catch (e) { toast(e.message, true); $('regenKey').disabled = false; }
    };
  }
  function initVoiceHelper() {
    if (!$('voiceBox')) return;
    const key = new URL(cfg.urls.overlayLocal).searchParams.get('key');
    if (cfg.urls) $('vcUrl').value = cfg.urls.overlayLocal.replace(/\/overlay\?.*$/, '/voice?key=' + encodeURIComponent(key));
    $('vcOpen').onclick = () => window.open('/voice?key=' + encodeURIComponent(key), 'md_voice');
    const save = b => api('/api/voice/settings', { json: b }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('vcSubs').onchange = e => save({ subs: e.target.checked });
    $('vcBeep').onchange = e => save({ beep: e.target.checked });
    const tryIt = () => { const t = $('vcTry').value.trim(); if (!t) return; api('/api/voice/try', { json: { text: t } }).then(r => toast(r.ok ? '🎙 ' + r.did : r.error, !r.ok)).catch(e => toast(e.message, true)); };
    $('vcTryBtn').onclick = tryIt; $('vcTry').onkeydown = e => { if (e.key === 'Enter') tryIt(); };
    $('vcBtn').hidden = false;
    $('vcBtn').onclick = () => api('/api/voice/listen', { json: {} }).catch(e => toast(e.message, true));
    $('vcEngine').onchange = e => save({ engine: e.target.value });
    const inst = m => api('/api/stt/install', { json: { model: m } }).then(() => { toast(tr('⬇ Завантажую офлайн-розпізнавання…')); sttPoll(); }).catch(e => toast(e.message, true));
    $('sttFast').onclick = () => inst('fast'); $('sttAcc').onclick = () => inst('accurate');
  }
  // ═════ 🤖 ШІ-Сонях ═════
  let aiCfg = null;
  const AI_TOOL_NAMES = { self_diag: '🩺 самоперевірка', mascot_trick: '🎭 трюки маскота', pet_mascot: '🌱 тамагочі', make_clip: '✂️ кліп', add_marker: '🔖 мітка', screenshot: '📸 скрін', instant_replay: '⏪ повтор', start_game: '🎮 ігри чату', guess_game: '🎮 вгадай гру', twitch_poll: '🗳 голосування', chat_mode: '⚙️ режими чату', shoutout: '📣 шаутаут', announce: '📢 оголошення', chat_say: '💬 написати в чат', call_mods: '🙋 покликати модерів', show_text: '🪧 текст на екрані', drop_queue: '⏯ черга дропів', reminder: '⏰ нагадування', set_weather: '🌦 погода на сцені', quiz_custom: '❓ своя вікторина', remember_viewer: '🧠 запам\'ятати глядача', wiki: '🌍 Вікіпедія', read_chat: '👀 підсумок чату', panel_call: '🛠 уся панель', chat_punish: '⛔ бан і тайм-аут', dossier: '🗂 досьє', viewer_note: '📝 нотатки', ban_topic: '🚫 заборонені теми', challenge: '⏱ челендж', death_replay: '⏪ повтор смерті', story_beat: '📖 сюжет', viewer_of_week: '🏆 глядач тижня', set_character: '🎭 характер' };
  // рядок зв'язку з моделлю: з пінгу (r) чи зі статистики справжніх запитів (T.net)
  function aiNetDraw(el, T, r) {
    const n = T.net, ms = x => (x / 1000).toFixed(1) + ' ' + tr('с');
    if (r) { el.textContent = r.skip ? '⚪ ' + tr(r.error) : r.ok ? (r.ms > 6000 ? '🟡 ' : '🟢 ') + tr('відповіла за') + ' ' + ms(r.ms) : '🔴 ' + r.error; return; }
    if (T.down) { el.textContent = '🚧 ' + tr('відпочиває ще') + ' ' + T.down + ' ' + tr('с') + (n && n.lastErr ? ' · ' + n.lastErr : ''); return; }
    if (!n) { el.textContent = '⚪ ' + tr('зв\'язок ще не перевіряли'); return; }
    el.textContent = (n.state === 'ok' ? (n.avgMs > 6000 ? '🟡' : '🟢') : '🔴') + ' ' + (n.state === 'ok' ? tr('працює') + ' · ' + ms(n.avgMs) + ' ' + tr('в середньому') : tr('збій') + (n.lastErr ? ': ' + n.lastErr : '')) + ' · ' + tr('вдалих') + ' ' + n.ok + ', ' + tr('збоїв') + ' ' + n.fail;
  }
  function aiTgtDraw(w, T, canKeys, providers) {
    const box = document.querySelector('.ai-tgt[data-ai="' + w + '"]'); if (!box) return;
    box.innerHTML = '';
    const sel = document.createElement('select'); sel.className = 'input'; sel.dataset.k = 'provider';
    for (const [k, p] of Object.entries(providers)) { const o = document.createElement('option'); o.value = k; o.textContent = p.name; sel.appendChild(o); }
    sel.value = T.provider;
    const mrow = document.createElement('div'); mrow.className = 'copyline'; mrow.style.margin = '0';
    const model = document.createElement('input'); model.className = 'input'; model.dataset.k = 'model'; model.value = T.model || ''; model.maxLength = 120;
    const badge = document.createElement('span'); badge.className = 'ai-badge';
    const load = document.createElement('button'); load.type = 'button'; load.className = 'btn ghost'; load.textContent = '📋'; load.title = tr('Список моделей: безкоштовні й платні');
    mrow.append(model, badge, load);
    if (T._key !== undefined) model.dataset.keep = '1';
    const base = document.createElement('input'); base.className = 'input wide'; base.dataset.k = 'base'; base.value = T.base || '';
    const key = document.createElement('input'); key.className = 'input wide'; key.dataset.k = 'key'; key.type = 'password'; key.autocomplete = 'off';
    key.placeholder = T.hasKey ? '🔒 ' + tr('ключ збережено') + ' ' + (T.keyTail || '') + ' — ' + tr('встав новий, щоб замінити') : tr('API-ключ');
    key.disabled = !canKeys; if (!canKeys) key.placeholder = T.hasKey ? '🔒 ' + tr('ключ є (стрімер заборонив модерам його міняти)') : '⚠️ ' + tr('ключ додає стрімер');
    else if (T.hasKey && !T.keyTail) key.placeholder = '🔒 ' + tr('ключ збережено') + ' — ' + tr('встав новий, щоб замінити (старий ти не бачиш)');
    const lim = document.createElement('label'); lim.className = 'ai-lim dim';
    const limIn = document.createElement('input'); limIn.className = 'input'; limIn.type = 'number'; limIn.min = 0; limIn.dataset.k = 'dayLimit'; limIn.value = T.dayLimit || ''; limIn.placeholder = '0'; limIn.style.maxWidth = '110px';
    lim.append('💸 ' + tr('Ліміт запитів на день (0 — без ліміту)') + ' ', limIn);
    const hint = document.createElement('div'); hint.className = 'dim wide';
    // 🏷 список моделей з підписами: 🆓 безкоштовна · ⚡ безкоштовна з лімітами · 💳 платна
    const BADGE = { free: ['🆓 ' + tr('безкоштовна'), 'free'], limit: ['⚡ ' + tr('free з лімітами'), 'limit'], paid: ['💳 ' + tr('платна'), 'paid'] };
    const known = new Map();
    const setBadge = (el, tag) => { const b = BADGE[tag]; el.textContent = b ? b[0] : ''; el.className = 'ai-badge' + (b ? ' ' + b[1] : ''); };
    const showTag = () => { const m = known.get(model.value.trim()); setBadge(badge, m ? m.tag : (/:free$/i.test(model.value) ? 'free' : '')); };
    const pick = document.createElement('div'); pick.className = 'ai-pick wide'; pick.hidden = true;
    const psearch = document.createElement('input'); psearch.className = 'input'; psearch.placeholder = '🔎 ' + tr('знайти модель');
    const plist = document.createElement('div'); plist.className = 'ai-plist';
    const pmore = document.createElement('button'); pmore.type = 'button'; pmore.className = 'btn ghost'; pmore.textContent = '⬇ ' + tr('Підтягнути всі моделі сервісу (потрібен ключ)');
    pick.append(psearch, plist, pmore);
    const drawPick = () => {
      const q = psearch.value.trim().toLowerCase(), rank = { free: 0, limit: 1, '': 2, paid: 3 };
      const items = [...known.values()].filter(m => !q || m.id.toLowerCase().includes(q)).sort((a, b) => (rank[a.tag] - rank[b.tag]) || (a.id < b.id ? -1 : 1)).slice(0, 250);
      plist.innerHTML = '';
      for (const m of items) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ai-pi' + (m.id === model.value ? ' on' : '');
        const n = document.createElement('span'); n.textContent = m.id; const t = document.createElement('span'); setBadge(t, m.tag);
        b.append(n, t); b.onclick = () => { model.value = m.id; pick.hidden = true; showTag(); }; plist.appendChild(b);
      }
      if (!items.length) { const d = document.createElement('div'); d.className = 'dim'; d.textContent = tr('Нічого не знайдено — впиши назву вручну'); plist.appendChild(d); }
    };
    const fillDl = list => { for (const m of list) { const o = typeof m === 'string' ? { id: m, tag: '' } : m; if (o && o.id) known.set(o.id, o); } showTag(); drawPick(); };
    psearch.oninput = drawPick; model.oninput = showTag;
    const drawHint = () => {
      const p = providers[sel.value] || {}; hint.innerHTML = '';
      if (p.keyUrl) { const a = document.createElement('a'); a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = '🔑 ' + tr('Отримати безкоштовний ключ') + ' — ' + p.name; hint.appendChild(a); }
      model.placeholder = p.model || tr('назва моделі'); base.placeholder = p.base || 'https://…/v1'; base.hidden = sel.value !== 'custom' && !base.value;
      limIn.placeholder = { openrouter: '50', groq: '1000' }[sel.value] || '0';
      if (p.limHint) { const d = document.createElement('div'); d.textContent = 'ℹ️ ' + tr(p.limHint); hint.appendChild(d); }
      known.clear(); fillDl(p.models || []);
    };
    sel.onchange = drawHint; drawHint();
    load.onclick = async () => {
      pick.hidden = !pick.hidden; if (!pick.hidden) { drawPick(); psearch.focus(); }
    };
    pmore.onclick = async () => {
      pmore.disabled = true;
      try { const r = await api('/api/ai/models', { json: { which: w } }); fillDl(r.info || r.models); toast(tr('Моделей') + ': ' + r.models.length); }
      catch (e) { toast(e.message, true); }
      pmore.disabled = false;
    };
    if (T._key) key.value = T._key;
    // 📶 зв'язок: 🟢 працює · 🟡 повільно чи відпочиває · 🔴 помилка · ⚪ ще не пробували
    const net = document.createElement('div'); net.className = 'ai-net wide';
    const pingBtn = document.createElement('button'); pingBtn.type = 'button'; pingBtn.className = 'btn ghost'; pingBtn.textContent = '📶 ' + tr('Перевірити зв\'язок'); pingBtn.disabled = !T.hasKey && !T._key;
    const netTxt = document.createElement('span');
    netTxt.textContent = '';
    net.append(netTxt, pingBtn);
    aiNetDraw(netTxt, T);
    pingBtn.onclick = async () => {
      pingBtn.disabled = true; netTxt.textContent = '⏳ ' + tr('пінгую…');
      try { const r = (await api('/api/ai/ping', { json: { which: w } })).results[0]; aiNetDraw(netTxt, { ...T, net: null }, r); }
      catch (e) { netTxt.textContent = '🔴 ' + e.message; }
      pingBtn.disabled = false;
    };
    box.append(sel, mrow, pick, base, key, lim, net, hint);
  }
  function aiTgtRead(w) {
    const box = document.querySelector('.ai-tgt[data-ai="' + w + '"]'); if (!box) return null;
    const o = {}; for (const el of box.querySelectorAll('[data-k]')) { if (el.dataset.k === 'key') { if (el.value.trim()) o.key = el.value.trim(); } else if (el.dataset.k === 'dayLimit') o.dayLimit = +el.value || 0; else o[el.dataset.k] = el.value.trim(); }
    return o;
  }
  // 🌐 рядки діагностики з числами й назвами приходять з сервера готовими: англійською їх переписують шаблони
  const AI_DX = [[/^🧠 Мозок: /, '🧠 Brain: '], [/^🛟 Запасна: /, '🛟 Backup: '], [/^🚑 Аварійна №(\d+): /, '🚑 Emergency #$1: '], [/відповів за ([\d.]+) с/, 'replied in $1 s'], [/не відповів: /, 'no reply: '],
    [/відпочиває ще (\d+) с/, 'resting for another $1 s'], [/успіхів (\d+), збоїв (\d+)/, 'successes $1, failures $2'], [/, остання помилка: /, ', last error: '], [/^Живих моделей: (\d+)$/, 'Working models: $1'],
    [/^Знає (\d+) глядачів$/, 'Knows $1 viewers'], [/^(\d+) дій: /, '$1 actions: '], [/^Онлайн, гра: /, 'Online, game: '], [/^Онлайн$/, 'Online'], [/^Може писати в чат \(бот @(.+)\)$/, 'Can write to chat (bot @$1)'], [/^Може писати в чат від імені стрімера$/, 'Can write to chat as the streamer'],
    [/^Бачить (\d+) дій панелі; виконується лише те, що дозволено тому, хто просить\. Ключів і токенів не бачить$/, 'Sees $1 panel actions; only what the requester is allowed to do gets run. Never sees keys or tokens'],
    [/^Заборонених слів Twitch: (\d+); заборонених тем: (\d+); російське відсівається$/, 'Twitch-banned words: $1; banned topics: $2; Russian is filtered out'], [/^Бульбашка без голосу$/, 'Bubble without voice'], [/^Закритий у: (.+)\. Вони його не бачать і ключ поставити не можуть$/, 'Closed for: $1. They can\'t see it and can\'t set a key']];
  const aiDx = x => { let v = tr(x); if (LANG === 'uk' || v !== x) return v; for (const [re, to] of AI_DX) v = v.replace(re, to); return v; };
  // 🚑 аварійні моделі: до 4, пробуються по черзі після запасної
  let aiExtraDraft = null;
  function aiExtraRead() { return [...document.querySelectorAll('#aiExtraList .ai-extra')].map(d => ({ idx: +d.dataset.idx, ...aiTgtRead(d.dataset.w) })); }
  function aiExtraDraw(A, draft) {
    const list = $('aiExtraList'); if (!list) return; list.innerHTML = '';
    const items = draft || (A.extra || []).map((T, i) => ({ idx: i, T }));
    items.forEach((it, i) => {
      const w = 'x' + i, d = document.createElement('div'); d.className = 'ai-extra'; d.dataset.idx = it.idx; d.dataset.w = w;
      const h = document.createElement('div'); h.className = 'ai-xh';
      const t = document.createElement('b'); t.textContent = '🚑 ' + tr('Аварійна') + ' №' + (i + 1);
      const st = document.createElement('span'); st.className = 'dim'; st.textContent = it.T.down ? '🚧 ' + tr('відпочиває') + ' ' + it.T.down + ' ' + tr('с') : '';
      const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ghost'; x.textContent = '✕'; x.title = tr('Прибрати');
      x.onclick = () => { const cur = aiExtraRead(); cur.splice(i, 1); aiExtraDraw(A, cur.map(c => ({ idx: c.idx, T: { ...c, hasKey: c.idx >= 0 && !!((A.extra || [])[c.idx] || {}).hasKey, keyTail: c.idx >= 0 ? ((A.extra || [])[c.idx] || {}).keyTail : '', _key: c.key } }))); };
      h.append(t, st, x);
      const box = document.createElement('div'); box.className = 'ai-tgt'; box.dataset.ai = w;
      d.append(h, box); list.appendChild(d);
      aiTgtDraw(w, { provider: 'openrouter', ...it.T }, A.canKeys, A.providers);
    });
    $('aiExtraAdd').hidden = items.length >= 4;
    $('aiExtraAdd').onclick = () => { const cur = aiExtraRead(); cur.push({ idx: -1, provider: 'openrouter', model: '' }); aiExtraDraw(A, cur.map(c => ({ idx: c.idx, T: { ...c, hasKey: c.idx >= 0 && !!((A.extra || [])[c.idx] || {}).hasKey, keyTail: c.idx >= 0 ? ((A.extra || [])[c.idx] || {}).keyTail : '', _key: c.key } }))); };
  }
  function aiDraw(A) {
    aiCfg = A;
    $('aiOn').checked = A.on; $('aiChat').checked = A.chat; $('aiSpeak').checked = A.speak; $('aiVoice').checked = A.voice;
    $('aiTalkOn').checked = A.talkOn; $('aiTalkBox').hidden = !A.talkOn;
    $('aiCmd').value = A.cmd; $('aiCd').value = A.cd; $('aiPerMin').value = A.perMin; $('aiReads').checked = A.reads; $('aiName').checked = A.name;
    $('aiNick').value = A.nick || 'Сонях'; $('aiTriggers').value = A.triggers || 'сонях';
    { const w = String(A.triggers || 'сонях').split(/,\s*/)[0]; $('aiNameT').textContent = tr('На ім\'я') + `: «${w[0].toUpperCase() + w.slice(1)}, …» ${tr('чи')} «…, ${w}?»`; }
    $('aiFast').checked = A.fast !== false; $('aiHedge').value = String(A.hedge ?? 6); if (!$('aiHedge').value) $('aiHedge').value = '6'; $('aiTimeout').value = A.timeout || 20; $('aiWatch').checked = A.watch !== false;
    $('aiHumor').value = String(A.humor); $('aiSwear').value = String(A.swear);
    $('aiPersona').value = A.persona; $('aiSlang').value = A.slang; $('aiBanExtra').value = A.banExtra;
    $('aiModsAct').checked = A.modsAct; $('aiModsAct').disabled = !A.isOwner;
    $('aiModKeys').checked = A.modKeys !== false; $('aiModKeys').disabled = !A.isOwner;
    { const mc = A.modsClosed || []; $('aiModsClosed').hidden = !mc.length; $('aiModsClosedTxt').textContent = '🔒 ' + tr('Розділ «ШІ» закритий у модерів') + ': ' + mc.map(x => '@' + x).join(', ') + '. ' + tr('Вони його не бачать і ключ поставити не можуть.'); }
    for (const w of ['brain', 'fb', 'talk']) aiTgtDraw(w, A[w], A.canKeys, A.providers);
    aiExtraDraw(A);
    $('aiSt').textContent = A.ready ? '🟢 ' + tr('працює') : A.on ? '🟡 ' + tr('потрібен ключ мозку') : '⚪ ' + tr('вимкнено');
    $('aiOnSt').textContent = A.on ? (A.ready ? tr('працює') : tr('потрібен ключ')) : tr('вимкнено');
    $('aiChatSt').textContent = !A.canChat ? '⚠️ ' + tr('нема доступу до чату') : A.chat ? '!' + A.cmd + (A.name ? ' · «' + (A.nick || tr('Сонях')) + ', …»' : '') : tr('мовчить у чаті');
    $('aiSpeakSt').textContent = A.speak ? tr('бульбашка й голос на стрімі') : tr('без голосу');
    syAccDraw(A);
    $('aiNameSt').textContent = tr('Без знаку оклику. Посеред фрази — лише коли це питання') + (A.bot ? '. ' + tr('Також на') + ' @' + A.bot : '');
    const S = A.stats || {};
    $('aiStats').textContent = S.calls ? `${tr('Запитів')}: ${S.calls} · ${tr('помилок')}: ${S.errors} · ${tr('відсіяно русні')}: ${S.ruBlocked} · ${tr('заборонених слів')}: ${S.banBlocked || 0}${S.lastMs ? ' · ' + (S.lastMs / 1000).toFixed(1) + ' ' + tr('с') : ''}${S.lastError ? ' · ⚠️ ' + S.lastError : ''}` : tr('Ще не питали');
    // 💸 квота: скільки запитів сьогодні на кожну модель і за останню хвилину
    const qb = $('aiQuota'); qb.innerHTML = '';
    const qrow = (label, used, lim) => { const d = document.createElement('div'); d.textContent = `${label}: ${used}${lim ? ' / ' + lim : ''} ${tr('сьогодні')}${lim ? ' · ' + tr('лишилось') + ' ' + Math.max(0, lim - used) : ''}`; if (lim) { const b = document.createElement('div'); b.className = 'bar'; const i = document.createElement('i'); const pc = Math.min(100, Math.round(used / lim * 100)); i.style.width = pc + '%'; if (pc >= 85) i.className = 'hot'; b.appendChild(i); d.appendChild(b); } qb.appendChild(d); };
    for (const [T, l, on] of [[A.brain, '🧠', 1], [A.fb, '🛟', 1], [A.talk, '✍️', A.talkOn], ...(A.extra || []).map(x => [x, '🚑', 1])]) { if (!T.hasKey || !on) continue; qrow(l + ' ' + (T.model || A.providers[T.provider].model) + (T.down ? ' 🚧 ' + tr('відпочиває') + ' ' + T.down + ' ' + tr('с') : ''), T.today, T.dayLimit); }
    if (A.ready) { const d = document.createElement('div'); d.textContent = `⏱ ${tr('За останню хвилину')}: ${A.minute} / ${A.perMin}`; qb.appendChild(d); }
    // 🎉 події
    const EVN = { follow: '💛 Фолови', sub: '💙 Підписки', gift: '🎁 Подарунки', raid: '🚀 Рейди', bits: '💎 Бітси', donate: '🍩 Донати', death: '💀 Смерті (лічильник «смерті»)', newbie: '👋 Новачки в чаті' };
    const evb = $('aiEvs'); evb.innerHTML = '';
    for (const [k, l] of Object.entries(EVN)) { const lb = document.createElement('label'); const c = document.createElement('input'); c.type = 'checkbox'; c.dataset.ev = k; c.checked = !!A.ev[k]; lb.append(c, tr(l)); evb.appendChild(lb); }
    $('aiEvCd').value = A.evCd; $('aiWarm').value = String(A.warm); if (!$('aiWarm').value) $('aiWarm').value = '0'; $('aiHost').checked = A.host;
    $('aiMem').checked = A.mem; $('aiWiki').checked = A.wiki; $('aiTox').checked = A.tox;
    const tb = $('aiTools'); tb.innerHTML = '';
    for (const [k, label] of Object.entries(AI_TOOL_NAMES)) { const s = document.createElement('span'); s.textContent = tr(label); if (!A.tools.includes(k)) { s.className = 'off'; s.title = tr('Тобі ця дія недоступна'); } tb.appendChild(s); }
    $('aiBanFile').textContent = A.banFile;
    const gb = $('aiBanGroups'); gb.innerHTML = '';
    for (const g of A.banGroups) {
      const l = document.createElement('label'); l.className = 'ai-ban';
      const c = document.createElement('input'); c.type = 'checkbox'; c.dataset.g = g.k; c.checked = !A.banOff.includes(g.k) && !g.fileOff; c.disabled = !A.isOwner || g.fileOff;
      const t = document.createElement('span'); t.textContent = tr(g.label) + ' · ' + g.n + (g.fileOff ? ' — ' + tr('вимкнено у файлі') : g.k === 'heavy' && A.swear >= 2 ? ' — ' + tr('зараз пропускається: лайка «більше»') : '');
      l.append(c, t); gb.appendChild(l);
    }
    try { sonyahDraw(A); } catch (e) { console.warn(e); }
  }
  function initAi() {
    if (!$('aiBox') || initAi.done) return; initAi.done = true;
    const cards = ['aiBox', 'aiModelBox', 'aiDiagBox', 'aiCharBox', 'aiSafeBox', 'aiWizBox', 'aiPresetBox', 'aiTopicBox', 'aiViewerBox', 'aiShowBox'];
    api('/api/ai').then(aiDraw).catch(() => cards.forEach(id => { $(id).hidden = true; }));
    const save = b => api('/api/ai/settings', { json: b }).then(r => { aiDraw(r.ai); toast(tr('💾 Збережено')); }).catch(e => toast(e.message, true));
    for (const [id, k] of [['aiOn', 'on'], ['aiChat', 'chat'], ['aiSpeak', 'speak'], ['aiVoice', 'voice'], ['aiReads', 'reads'], ['aiName', 'name'], ['aiModsAct', 'modsAct'], ['aiModKeys', 'modKeys'], ['aiHost', 'host'], ['aiMem', 'mem'], ['aiWiki', 'wiki'], ['aiTox', 'tox']]) $(id).onchange = e => save({ [k]: e.target.checked });
    $('aiWarm').onchange = e => save({ warm: +e.target.value });
    $('aiSaveLive').onclick = () => save({ evCd: +$('aiEvCd').value, ev: Object.fromEntries([...document.querySelectorAll('#aiEvs input')].map(c => [c.dataset.ev, c.checked])) });
    $('aiTalkBtn').onclick = () => api('/api/ai/talk', { method: 'POST' }).then(() => toast('🌻 ' + tr('Сонях слухає — говори'))).catch(e => toast(e.message, true));
    // 🧠 пам'ять
    let memAll = [];
    const memDraw = () => {
      const q = $('aiMemFind').value.trim().toLowerCase(), box = $('aiMemList'); box.innerHTML = '';
      const list = memAll.filter(m => !q || m.login.includes(q) || m.name.toLowerCase().includes(q)).slice(0, 100);
      if (!list.length) { box.textContent = memAll.length ? tr('Нікого не знайшов') : tr('Поки нікого не пам\'ятає'); return; }
      for (const m of list) {
        const r = document.createElement('div'); r.className = 'row';
        const b = document.createElement('b'); b.textContent = m.name;
        const nt = document.createElement('span'); nt.className = 'nt'; nt.textContent = `${m.n}× · ${m.notes.length ? m.notes.join(' · ') : tr('без нотаток')}`;
        const x = document.createElement('button'); x.type = 'button'; x.textContent = '🗑'; x.title = tr('Забути');
        x.onclick = () => api('/api/ai/memory', { json: { del: m.login } }).then(memLoad).catch(e => toast(e.message, true));
        r.append(b, nt, x); box.appendChild(r);
      }
    };
    const memLoad = () => api('/api/ai/memory').then(r => { memAll = r.list; memDraw(); }).catch(() => {});
    $('aiMemFind').oninput = memDraw;
    $('aiMemClear').onclick = () => confirm(tr('Сонях забуде всіх глядачів. Точно?')) && api('/api/ai/memory', { json: { clear: true } }).then(memLoad).catch(e => toast(e.message, true));
    { const g = document.querySelector('#mTabs [data-g="ai"]'); if (g) g.addEventListener('click', () => { memLoad(); api('/api/ai').then(aiDraw).catch(() => {}); }); }
    memLoad();
    for (const [id, k] of [['aiHumor', 'humor'], ['aiSwear', 'swear']]) $(id).onchange = e => save({ [k]: +e.target.value });
    $('aiOpenMods').onclick = () => api('/api/ai/open-mods', { method: 'POST' }).then(r => { aiDraw(r.ai); toast('🔓 ' + tr('Відкрито модерам') + ': ' + r.opened); }).catch(e => toast(e.message, true));
    $('aiDiagRun').onclick = async () => {
      const box = $('aiDiag'), b = $('aiDiagRun'); b.disabled = true; box.hidden = false; box.textContent = '⏳ ' + tr('Перевіряю моделі й усе решту…');
      try {
        const d = await api('/api/ai/diag?live=1'); box.innerHTML = '';
        const sum = document.createElement('div'); sum.className = 'ai-dsum'; sum.textContent = d.bad ? '❌ ' + tr('Проблем') + ': ' + d.bad + (d.warn ? ' · ⚠️ ' + d.warn : '') : d.warn ? '⚠️ ' + tr('Працює, але є зауваження') + ': ' + d.warn : '✅ ' + tr('Усе гаразд'); box.appendChild(sum);
        for (const c of d.checks) {
          const r = document.createElement('div'); r.className = 'ai-dr ' + c.st;
          const h = document.createElement('b'); h.textContent = { ok: '✅ ', warn: '⚠️ ', fail: '❌ ' }[c.st] + aiDx(c.title); r.appendChild(h);
          if (c.detail) { const x = document.createElement('div'); x.className = 'dim'; x.textContent = c.detail.split(' · ').map(aiDx).join(' · '); r.appendChild(x); }
          if (c.fix) { const x = document.createElement('div'); x.textContent = '→ ' + aiDx(c.fix); r.appendChild(x); }
          box.appendChild(r);
        }
        const hw = document.createElement('div'); hw.className = 'hint'; hw.style.whiteSpace = 'pre-line'; hw.textContent = '🧭 ' + tr('Як це працює') + ':\n' + d.how.map(x => '• ' + tr(x)).join('\n'); box.appendChild(hw);
        api('/api/ai').then(aiDraw).catch(() => {});
      } catch (e) { box.textContent = '❌ ' + e.message; }
      b.disabled = false;
    };
    $('aiModKeys').checked = aiCfg ? aiCfg.modKeys !== false : true;
    $('aiTalkOn').onchange = e => { $('aiTalkBox').hidden = !e.target.checked; save({ talkOn: e.target.checked }); };
    $('aiSaveModels').onclick = () => save({ brain: aiTgtRead('brain'), fb: aiTgtRead('fb'), talk: aiTgtRead('talk'), extra: aiExtraRead(), fast: $('aiFast').checked, hedge: +$('aiHedge').value, timeout: +$('aiTimeout').value, watch: $('aiWatch').checked });
    $('aiSave').onclick = () => save({ nick: $('aiNick').value, triggers: $('aiTriggers').value, cmd: $('aiCmd').value, cd: +$('aiCd').value, perMin: +$('aiPerMin').value, persona: $('aiPersona').value, slang: $('aiSlang').value });
    $('aiSaveBan').onclick = () => save({ banExtra: $('aiBanExtra').value, ...(aiCfg && aiCfg.isOwner ? { banOff: [...document.querySelectorAll('#aiBanGroups input')].filter(c => !c.checked && !c.disabled).map(c => c.dataset.g) } : {}) });
    for (const b of document.querySelectorAll('[data-aitest]')) b.onclick = async () => {
      const box = $('aiTest'); box.hidden = false; box.textContent = '⏳ ' + tr('Ганяю 12 повідомлень… це до хвилини');
      document.querySelectorAll('[data-aitest]').forEach(x => x.disabled = true);
      try {
        const r = await api('/api/ai/test', { json: { which: b.dataset.aitest } });
        box.innerHTML = '';
        const sc = document.createElement('div'); sc.className = 'sc';
        sc.textContent = `${r.score >= 85 ? '🟢' : r.score >= 60 ? '🟡' : '🔴'} ${r.model}: ${r.score}% ${tr('норм відповідей')} · ${tr('в середньому')} ${(r.avgMs / 1000).toFixed(1)} ${tr('с')}` + (r.score < 85 ? ' — ' + tr('спробуй окрему модель для відповідей') : '');
        box.appendChild(sc);
        for (const x of r.results) {
          const q = document.createElement('div'); q.className = 'q'; q.textContent = '💬 ' + x.q;
          const a = document.createElement('div'); a.className = 'a' + (x.error || x.ru || x.ban ? ' bad' : '');
          a.textContent = x.error ? '⚠️ ' + x.error : (x.ru ? '🚫 ' + tr('російське') + ': ' : x.ban ? '🛡 ' + tr('заборонене слово') + ': ' : '🌻 ') + x.a;
          box.append(q, a);
        }
      } catch (e) { box.textContent = '⚠️ ' + e.message; }
      document.querySelectorAll('[data-aitest]').forEach(x => x.disabled = false);
    };
    const ask = async () => {
      const t = $('aiAsk').value.trim(); if (!t) return;
      $('aiAskBtn').disabled = true; $('aiAnswer').textContent = '⏳ ' + tr('Сонях думає…');
      try { const r = await api('/api/ai/ask', { json: { text: t, speak: $('aiAskSpeak').checked } }); $('aiAnswer').textContent = (r.done.length ? '⚡ ' + r.done.join(' · ') + '\n' : '') + '🌻 ' + (r.reply || '…'); api('/api/ai').then(aiDraw).catch(() => {}); }
      catch (e) { $('aiAnswer').textContent = '⚠️ ' + e.message; }
      $('aiAskBtn').disabled = false;
    };
    $('aiAskBtn').onclick = ask; $('aiAsk').onkeydown = e => { if (e.key === 'Enter') ask(); };
    try { initSonyah(); } catch (e) { console.warn(e); }
  }
  // хід встановлення whisper: опитуємо, поки йде
  let sttT = 0;
  function sttPoll() {
    clearTimeout(sttT);
    api('/api/stt').then(st => { sttDraw(st); if (st.install.state === 'running') sttT = setTimeout(sttPoll, 1500); else if (st.install.state === 'done') toast(tr('✅ Офлайн-розпізнавання готове')); else if (st.install.state === 'error') toast('⚠️ ' + st.install.error, true); }).catch(() => {});
  }
  function sttDraw(st) {
    if (!st || !$('sttSt')) return;
    const I = st.install, run = I.state === 'running';
    $('sttBar').hidden = !run; $('sttBar').querySelector('i').style.width = (I.progress || 0) + '%';
    $('sttSt').textContent = !st.supported ? tr('На цій системі офлайн-розпізнавання не підтримується') : run ? `⏳ ${tr('Завантажую')}: ${I.step} · ${I.progress}%`
      : st.ready ? `✅ ${tr('Встановлено')} · ${tr('модель')}: ${st.model === 'accurate' ? tr('точна') : tr('швидка')}` : I.state === 'error' ? '⚠️ ' + I.error : tr('Не встановлено');
    $('sttFast').hidden = !st.supported || st.models.fast.has; $('sttAcc').hidden = !st.supported || st.models.accurate.has;
    $('sttFast').disabled = $('sttAcc').disabled = run;
  }
  function drawVoiceHelper(s) {
    const v = s.voice; if (!v || !$('voiceBox')) return;
    $('vcSubs').checked = v.subs; $('vcBeep').checked = v.beep;
    $('vcEngine').value = v.engine || 'auto';
    $('vcEngSt').textContent = v.engine === 'browser' ? tr('Розпізнає браузер (Chrome — Google, Edge — Microsoft)') : v.engine === 'whisper' ? tr('Завжди офлайн на цьому ПК') : tr('Браузер, а де він не вміє — офлайн на цьому ПК');
    if (v.stt && !(v.stt.install && v.stt.install.state === 'running' && sttT)) sttDraw(v.stt);
    if (v.stt && v.stt.install && v.stt.install.state === 'running' && !sttT) sttPoll();
    $('vcSt').textContent = v.page ? '🟢 ' + tr('помічник відкритий') : '⚪ ' + tr('помічник не відкритий');
    $('vcBtn').classList.toggle('dim', !v.page); $('vcBtn').title = v.page ? tr('Голосова команда: натисни й скажи, напр. «кліп» або «модери, знайдіть гайд»') : tr('Спершу відкрий голосового помічника (Маскот і голос → 🎙)');
  }
  function onVoiceCmd(d) { toast((d.ok ? '🎙 ' + (d.text ? '«' + d.text + '» → ' : '') + d.did : '🎙 ' + d.error), !d.ok); }
  // 💬 субтитри стрімера — у всіх, хто має доступ до панелі
  let subT = 0, subHide = (() => { try { return localStorage.getItem('md_subs_hide') === '1'; } catch { return false; } })();
  function onSub(d) {
    const bar = $('subBar'); if (!bar) return;
    if (d.off || !d.text) { bar.hidden = true; $('subPill').hidden = true; return; }
    if (subHide) { $('subPill').hidden = false; return; }
    $('subTxt').textContent = d.text; $('subTxt').classList.toggle('interim', !d.final);
    bar.hidden = false; clearTimeout(subT); subT = setTimeout(() => { bar.hidden = true; }, d.final ? 7000 : 9000);
  }
  function initSubs() {
    $('subX').onclick = () => { subHide = true; try { localStorage.setItem('md_subs_hide', '1'); } catch {} $('subBar').hidden = true; $('subPill').hidden = false; };
    $('subPill').onclick = () => { subHide = false; try { localStorage.removeItem('md_subs_hide'); } catch {} $('subPill').hidden = true; toast(tr('💬 Субтитри стрімера знову показуються')); };
  }
  // 📜 кнопка титрів у рядку швидких дій
  function initCredBtn() {
    const can = me && (me.role === 'broadcaster' || me.super);
    $('credBtn').hidden = !can; if (!can) return;
    $('credBtn').onclick = () => api('/api/credits', { json: {} }).then(r => toast(r.on ? tr('📜 Титри на стрімі') : tr('Титри сховано'))).catch(e => toast(e.message, true));
  }

  // ═════ 📺 Стрім і чат ═════
  let svInit = false, svChatTab = 'our', chatHome = null, svSize = 'm';
  const svHost = () => location.hostname;
  function svUrls() {
    const ch = encodeURIComponent((cfg && cfg.channel) || ''), h = encodeURIComponent(svHost()), dark = !document.body.classList.contains('th-linen');
    return { player: `https://player.twitch.tv/?channel=${ch}&parent=${h}&muted=true&autoplay=true`, chat: `https://www.twitch.tv/embed/${ch}/chat?parent=${h}${dark ? '&darkpopout' : ''}` };
  }
  function openStreamView() {
    if (!svInit) {
      svInit = true;
      const u = svUrls();
      $('svPlayer').src = u.player; $('svChat').dataset.src = u.chat;   // Twitch-чат вантажимо лише, коли відкриють його вкладку
      $('svFull').onclick = () => svFull();
      initPip();
      tcInit();
      $('svPlayer').onload = () => { $('svPh').hidden = true; };
      $('svReload').onclick = () => { $('svPh').hidden = false; $('svPlayer').src = svUrls().player; };
      $('svTabs').onclick = e => { const b = e.target.closest('button'); if (b) svTab(b.dataset.c); };
      $('svSize').onclick = e => { const b = e.target.closest('button'); if (!b) return; svSize = b.dataset.v; $$('#svSize button').forEach(x => x.classList.toggle('on', x === b)); };
      const send = async () => {
        const t = $('svText').value.trim(); if (!t) return;
        $('svSend').disabled = true;
        try {
          const r = await api('/api/quickdrop', { json: { text: t, size: svSize, private: $('svPriv').checked } });
          afterSent(r); $('svText').value = ''; flyFlower();
        } catch (e) { toast(e.message, true); } finally { $('svSend').disabled = false; }
      };
      $('svSend').onclick = send;
      $('svText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      $('svTpl').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { $('svText').value = b.dataset.t; $('svText').focus(); } };
    }
    svTab(svChatTab); drawStreamView(); pipEnterView();
  }
  function svTab(c) {
    svChatTab = c;
    $$('#svTabs button').forEach(b => b.classList.toggle('on', b.dataset.c === c));
    $('svChatWrap').hidden = c !== 'tw'; $('svModSlot').hidden = c !== 'mod'; $('svOur').hidden = c !== 'our'; $('svTools').hidden = c !== 'tools'; $('svPeople').hidden = c !== 'people'; $('svHint').hidden = c !== 'tw';
    clearInterval(TC.unbanT); clearInterval(TC.pplT);
    if (c === 'tools' && TC.loaded) { tcUnbans(); TC.unbanT = setInterval(tcUnbans, 45000); tcDrawPoll(); }
    if (c === 'people' && TC.loaded) { tcPeople(); TC.pplT = setInterval(tcPeople, 60000); }
    if (c === 'tw' && !$('svChat').src && $('svChat').dataset.src) $('svChat').src = $('svChat').dataset.src;
    if (c === 'our' && TC.loaded) setTimeout(() => { if (!TC.newN) tcScroll(); }, 30);
    const box = $('chatBox');
    if (c === 'mod' && box && box.parentNode !== $('svModSlot')) { if (!chatHome) { chatHome = document.createComment('chat'); box.parentNode.insertBefore(chatHome, box); } $('svModSlot').appendChild(box); }
    if (c !== 'mod') putChatBack();
  }
  function putChatBack() { const box = $('chatBox'); if (chatHome && box && box.parentNode === $('svModSlot')) chatHome.parentNode.insertBefore(box, chatHome); }
  function closeStreamView() { putChatBack(); if (svInit) { svFull(false); pipLeaveView(); } }
  function drawStreamView() {
    if (view !== 'stream' || !st) return;
    const l = st.live || {};
    $('svLive').textContent = l.known ? (l.live ? '🔴 ' + tr('В ефірі') + (l.game ? ' · ' + l.game : '') : '⚫ ' + tr('Офлайн')) : '';
    const tk = JSON.stringify((st.templates || []).map(t => t.id));
    if ($('svTpl')._k !== tk) { $('svTpl')._k = tk; $('svTpl').innerHTML = ''; for (const t of (st.templates || []).slice(0, 12)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.t = t.text || ''; b.textContent = t.title || (t.text || '').slice(0, 28); $('svTpl').appendChild(b); } }
    const n = $('svNow'); n.innerHTML = '';
    const cur = st.current;
    const a = document.createElement('span'); a.innerHTML = cur ? '🖼 <b></b>' : '🌙 ' + tr('На екрані нічого'); if (cur) a.querySelector('b').textContent = `${cur.by ? cur.by.name + ': ' : ''}${(cur.title || cur.text || cur.type || '').slice(0, 60)}`; n.appendChild(a);
    if (st.queue && st.queue.length) { const q = document.createElement('span'); q.textContent = `📋 ${tr('у черзі')}: ${st.queue.length}`; n.appendChild(q); }
    if (cur) { const b = document.createElement('button'); b.className = 'btn ghost'; b.type = 'button'; b.textContent = '✕ ' + tr('Прибрати'); b.onclick = () => api('/api/hide', { method: 'POST' }).catch(e => toast(e.message, true)); n.appendChild(b); }
  }

  Object.assign(I18N.en, {"⬇ Завантажую офлайн-розпізнавання…": "⬇ Downloading offline recognition…", "✅ Офлайн-розпізнавання готове": "✅ Offline recognition is ready", "На цій системі офлайн-розпізнавання не підтримується": "Offline recognition isn't supported on this system", "Завантажую": "Downloading", "Встановлено": "Installed", "модель": "model", "точна": "accurate", "швидка": "fast", "Не встановлено": "Not installed", "Розпізнає браузер (Chrome — Google, Edge — Microsoft)": "The browser recognises (Chrome — Google, Edge — Microsoft)", "Завжди офлайн на цьому ПК": "Always offline on this PC", "Браузер, а де він не вміє — офлайн на цьому ПК": "The browser, and offline on this PC where it can't", "🖥 Офлайн-розпізнавання (whisper)": "🖥 Offline recognition (whisper)", "Чим розпізнавати": "What recognises speech", "автоматично": "automatically", "завжди офлайн": "always offline", "лише браузер": "browser only", "⬇ Встановити (60 МБ, швидко)": "⬇ Install (60 MB, fast)", "⬇ Точніша модель (190 МБ)": "⬇ More accurate model (190 MB)"});
