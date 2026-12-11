// Панель Mod Drop — частина «09-look-diag». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ 🎨 вигляд дропів ═════
  const SEASON_NAMES = { winter: '❄️ Зима', xmas: '🎄 Різдво й Новий рік', valentine: '💘 День закоханих', spring: '🌸 Весна', easter: '🥚 Великдень', vysh: '🪡 День вишиванки',
    summer: '☀️ Літо', ind: '💙💛 День Незалежності', autumn: '🍂 Осінь', halloween: '🎃 Хелловін', bday: '🎂 День народження каналу' };
  function initLook() {
    const set = b => api('/api/settings', { json: b }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('lkStyle').onclick = e => { const b = e.target.closest('button'); if (b) set({ cardStyle: b.dataset.v }); };
    $('lkFonts').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) set({ cardFont: b.dataset.v }); };
    $('lkSeasonal').onchange = e => set({ seasonal: e.target.checked });
    $('lkSeasons').innerHTML = ['', ...Object.keys(SEASON_NAMES)].map(k => `<button type="button" data-v="${k}">${k ? SEASON_NAMES[k] : '🗓 ' + tr('Авто')}</button>`).join('');
    $('lkLite').onclick = e => { const b = e.target.closest('button'); if (b) set({ liteMode: b.dataset.v }); };
    $('lkSeasons').onclick = e => { const b = e.target.closest('button'); if (b) set({ seasonPick: b.dataset.v }); };
    $('lkRanks').onchange = e => set({ ranks: e.target.checked });
    $('lkBday').onchange = e => { const v = e.target.value; set({ channelBirthday: v ? v.slice(5) : '' }); };
    $('lkBdayX').onclick = () => { $('lkBday').value = ''; set({ channelBirthday: '' }); };
    $('lkFontFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const fd = new FormData(); fd.append('file', f);
      try { const r = await fetch('/api/font', { method: 'POST', body: fd }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Помилка'); toast('🔤 ' + tr('Шрифт збережено') + ': ' + j.font.name); }
      catch (err) { toast(err.message, true); }
    };
    $('lkFontDel').onclick = () => confirm(tr('Прибрати свій шрифт?')) && api('/api/font', { method: 'DELETE' }).catch(e => toast(e.message, true));
  }
  function drawLook() {
    const l = st && st.look; if (!l || !$('lkStyle')) return;
    $('lkStyle').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === l.style));
    $('lkFonts').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === l.font));
    $('lkCustom').disabled = !l.fontV; $('lkFontDel').hidden = !l.fontV;
    $('lkCustomName').textContent = l.fontV ? (l.fontName || tr('Свій файл')) : tr('Свій файл — завантаж нижче');
    if (l.fontV) ensureCustomFont(l.fontV);
    $('lkSeasonal').checked = l.seasonal !== false; $('lkRanks').checked = l.ranks !== false;
    $('lkBday').value = l.birthday ? `2026-${l.birthday}` : '';
    const nm = k => SEASON_NAMES[k] ? tr(SEASON_NAMES[k]) : '';
    $('lkSeasonNow').textContent = l.seasonal === false ? tr('Вимкнено') : (l.season ? tr('Зараз') + ': ' + nm(l.season) + (l.seasonPick ? ' (' + tr('вручну') + ')' : '') : tr('Зараз без сезонної теми'));
    $('lkSeasons').classList.toggle('off', l.seasonal === false);
    $$('#lkLite button').forEach(b => b.classList.toggle('on', b.dataset.v === (l.liteMode || 'auto')));
    { const os = st && st.overlay; $('lkLiteH').textContent = os && os.lite ? '⚡ ' + tr('Зараз оверлей у легкому режимі') + (os.liteWhy ? ' (' + os.liteWhy + ')' : '') + '. ' + tr('Сезонні частинки, великі тіні й розмиття вимкнено, щоб не гальмувати гру.') : tr('Якщо гра навантажила ПК і OBS почав пропускати кадри, оверлей сам вимкне сезонні частинки, великі тіні й розмиття. Дропи, маскот і малюнки лишаються.'); }
    $$('#lkSeasons button').forEach(b => { b.classList.toggle('on', b.dataset.v === (l.seasonPick || '')); b.classList.toggle('today', !!b.dataset.v && b.dataset.v === l.seasonAuto); b.title = b.dataset.v === l.seasonAuto ? tr('за календарем зараз цей') : ''; });
  }
  let fontLoaded = '';
  function ensureCustomFont(v) {
    if (!v || v === fontLoaded) return; fontLoaded = v;
    let el = document.getElementById('lk-font'); if (!el) { el = document.createElement('style'); el.id = 'lk-font'; document.head.appendChild(el); }
    el.textContent = `@font-face { font-family: "MDCustom"; font-display: swap; src: url(/font/custom?v=${encodeURIComponent(v)}); }`;
  }
  // 🧵 шеврони
  let ranksBusy = false;
  async function loadRanks() {
    if (ranksBusy || !me) return; ranksBusy = true;
    try {
      const r = await api('/api/ranks');
      const chip = $('rankChip');
      if (r.enabled && r.me) {
        const m = r.me, from = r.ranks[m.lvl].at, to = m.next ? m.next.at : m.count, pc = m.next ? Math.round((m.count - from) / (to - from) * 100) : 100;
        chip.innerHTML = '<span class="md-rank p"></span><span class="t"></span><span class="pb"><i></i></span>';
        chip.children[0].textContent = m.i; chip.children[0].style.setProperty('--rk', m.c);
        chip.children[1].textContent = m.next ? `${m.n} · ${m.count}/${m.next.at}` : `${m.n} · ${m.count}`;
        chip.children[2].firstChild.style.width = pc + '%';
        chip.title = m.next ? `${tr('До')} ${m.next.i} ${m.next.n}: ${m.next.at - m.count} ${tr('дропів')}` : tr('Найвищий шеврон!');
        chip.hidden = false;
      } else chip.hidden = true;
      const box = $('lkRankList');
      if (box && me.role === 'broadcaster') {
        box.innerHTML = '';
        for (const x of r.all.slice(0, 12)) {
          const d = document.createElement('div'); d.className = 'r';
          d.innerHTML = '<span class="md-rank p"></span><b></b><span class="dim"></span>';
          d.children[0].textContent = x.i; d.children[0].style.setProperty('--rk', x.c);
          d.children[1].textContent = x.login; d.children[2].textContent = `${x.n} · ${x.count}`;
          box.appendChild(d);
        }
      }
    } catch {} finally { ranksBusy = false; }
  }
  setTimeout(loadRanks, 2500);

  // ═════ 🚫 заборонені зони ═════
  function drawPvZones(s) {
    const box = $('pvZones'); if (!box) return;
    box.innerHTML = '';
    for (const z of (s && s.avoidZones) || []) {
      const i = document.createElement('i');
      Object.assign(i.style, { left: z.x * 100 + '%', top: z.y * 100 + '%', width: z.w * 100 + '%', height: z.h * 100 + '%' });
      box.appendChild(i);
    }
  }
  let znList = null;
  function initZones() {
    const ed = $('znEd');
    const save = list => {
      znList = list; drawZones();
      $('znSt').textContent = '⏳';
      api('/api/settings', { json: { avoidZones: list } }).then(() => { $('znSt').textContent = tr('✅ Збережено'); }).catch(e => { $('znSt').textContent = ''; toast(e.message, true); });
    };
    const pt = e => { const r = ed.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
    let a = null, draft = null;
    ed.addEventListener('pointerdown', e => {
      if (e.target.tagName === 'B') return;
      if ((znList || []).length >= 8) return toast(tr('Максимум 8 зон'), true);
      ed.setPointerCapture(e.pointerId); a = pt(e);
      draft = document.createElement('i'); draft.className = 'draft'; $('znBoxes').appendChild(draft);
    });
    ed.addEventListener('pointermove', e => {
      if (!a) return; const b = pt(e);
      Object.assign(draft.style, { left: Math.min(a.x, b.x) * 100 + '%', top: Math.min(a.y, b.y) * 100 + '%', width: Math.abs(b.x - a.x) * 100 + '%', height: Math.abs(b.y - a.y) * 100 + '%' });
    });
    const end = e => {
      if (!a) return; const b = pt(e), z = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
      a = null; draft.remove(); draft = null;
      if (z.w < .02 || z.h < .02) return;
      save([...(znList || []), z]);
    };
    ed.addEventListener('pointerup', end); ed.addEventListener('pointercancel', () => { a = null; if (draft) draft.remove(); draft = null; });
    $('znBoxes').addEventListener('click', e => { const b = e.target.closest('b'); if (b) save(znList.filter((_, i) => i !== +b.dataset.i)); });
    $('znClear').onclick = () => { if (znList && znList.length && confirm(tr('Прибрати всі заборонені зони?'))) save([]); };
    $('znFrame').onclick = () => loadZnFrame(true);
  }
  async function loadZnFrame(manual) {
    if (!(st && st.canSnap)) { if (manual) toast(tr('Кадр зі стріму доступний, коли підключено OBS (OBS і посилання)'), true); return; }
    try {
      const r = await fetch('/api/frame', { cache: 'no-store' }); if (!r.ok) throw new Error('frame');
      const img = $('znBg'), old = img.src; img.src = URL.createObjectURL(await r.blob());
      if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
    } catch { if (manual) toast(tr('Не вдалося взяти кадр з OBS'), true); }
  }
  function drawZones() {
    const box = $('znBoxes'); if (!box) return;
    box.innerHTML = '';
    (znList || []).forEach((z, i) => {
      const el = document.createElement('i');
      Object.assign(el.style, { left: z.x * 100 + '%', top: z.y * 100 + '%', width: z.w * 100 + '%', height: z.h * 100 + '%' });
      const b = document.createElement('b'); b.textContent = '✕'; b.dataset.i = i; b.title = tr('Прибрати зону'); el.appendChild(b);
      box.appendChild(el);
    });
    $('znCount').textContent = znList && znList.length ? `${znList.length} / 8` : '';
  }

  // ═════ 🩺 діагностика ═════
  let diagAt = 0, diagBusy = false, diagReport = '';
  function initDiag() {
    $('ceClear').onclick = () => api('/api/clienterr', { method: 'DELETE' }).then(loadClientErrs).catch(e => toast(e.message, true));
    $('diagRun').onclick = () => runDiag(true);
    $('diagCopy').onclick = () => diagReport && copy(diagReport);
  }
  async function loadClientErrs() {
    try {
      const { list } = await api('/api/clienterr');
      $('ceBox').hidden = !list.length; $('ceN').textContent = list.length ? '· ' + list.length : '';
      const box = $('ceList'); box.innerHTML = '';
      for (const x of list.slice(0, 20)) {
        const d = document.createElement('details'); d.className = 'ce-row';
        const sm = document.createElement('summary');
        sm.textContent = `${new Date(x.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${x.page} · ${x.who}${x.n > 1 ? ' ×' + x.n : ''} — ${x.msg}`;
        const pre = document.createElement('pre'); pre.textContent = [x.src && 'де: ' + x.src, x.stack, 'браузер: ' + x.ua + ' · екран ' + x.screen + ' · v' + x.ver].filter(Boolean).join('\n');
        d.append(sm, pre); box.appendChild(d);
      }
    } catch {}
  }
  async function runDiag(force) {
    if (diagBusy || (!force && Date.now() - diagAt < 20000)) return;
    diagBusy = true; $('diagRun').disabled = true; $('diagRun').textContent = tr('⏳ Перевіряю…');
    try {
      const d = await api('/api/diag');
      diagAt = Date.now(); diagReport = d.report; $('diagCopy').disabled = false;
      const ICON = { ok: '✅', warn: '⚠️', bad: '❌', info: 'ℹ️' };
      const box = $('diagList'); box.innerHTML = '';
      let g = '';
      for (const c of d.checks) {
        if (c.group !== g) { g = c.group; const h = document.createElement('div'); h.className = 'diag-g'; h.textContent = d.groups[g] || g; box.appendChild(h); }
        const r = document.createElement('div'); r.className = 'diag-row ' + c.status;
        r.innerHTML = '<span></span><b></b><span class="d"></span>';
        r.children[0].textContent = ICON[c.status] || '•'; r.children[1].textContent = c.label; r.children[2].textContent = c.detail;
        if (c.hint) { const h = document.createElement('span'); h.className = 'h'; h.textContent = c.hint; r.appendChild(h); }
        box.appendChild(r);
      }
      loadClientErrs();
      const bad = d.checks.filter(c => c.status === 'bad').length, warn = d.checks.filter(c => c.status === 'warn').length;
      $('diagWhen').textContent = (bad ? `❌ ${bad} · ` : '') + (warn ? `⚠️ ${warn} · ` : '') + new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (e) { $('diagList').innerHTML = ''; const x = document.createElement('div'); x.className = 'dim'; x.textContent = '❌ ' + e.message; $('diagList').appendChild(x); }
    finally { diagBusy = false; $('diagRun').disabled = false; $('diagRun').textContent = tr('↻ Перевірити ще раз'); }
  }

  // ═════ 🎬 кадр зі стріму під передпоказом (з OBS, оновлюється кожні 10 с) ═════
  let frameOn = true; try { frameOn = localStorage.getItem('md_pvframe') !== '0'; } catch {}
  let frameUrl = '', frameBusy = false;
  function frameWanted() { return frameOn && st && st.canSnap && type !== 'draw' && view !== 'manage' && !document.hidden; }
  async function refreshFrame() {
    const img = $('pvFrame'), btn = $('pvFrameBtn');
    if (!img) return;
    btn.hidden = !(st && st.canSnap); btn.classList.toggle('on', frameOn);
    if (!frameWanted()) { img.hidden = true; $('pvFrameLbl').hidden = true; return; }
    if (frameBusy) return; frameBusy = true;
    try {
      const r = await fetch('/api/frame', { cache: 'no-store' });
      if (!r.ok) throw new Error('frame');
      const u = URL.createObjectURL(await r.blob());
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = u; });
      if (frameUrl) URL.revokeObjectURL(frameUrl); frameUrl = u;
      img.hidden = !frameWanted(); $('pvFrameLbl').hidden = img.hidden;
    } catch { img.hidden = true; $('pvFrameLbl').hidden = true; }
    finally { frameBusy = false; }
  }
  setInterval(refreshFrame, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshFrame(); });
  $('pvFrameBtn').onclick = () => {
    frameOn = !frameOn; try { localStorage.setItem('md_pvframe', frameOn ? '1' : '0'); } catch {}
    toast(frameOn ? '🎬 Під передпоказом — кадр зі стріму' : 'Під передпоказом — звичайний фон');
    refreshFrame();
  };

  // ═════ 🗜 стиснення фото перед відправкою (з телефона летить у рази швидше) ═════
  async function shrinkImage(f) {
    try {
      if (!f || !/^image\/(jpeg|png|webp)$/.test(f.type) || !window.createImageBitmap) return f;
      const MAX = 2560;
      const bm = await createImageBitmap(f);
      const k = Math.min(1, MAX / Math.max(bm.width, bm.height));
      if (k === 1 && f.size < 1.5e6) { bm.close && bm.close(); return f; }
      const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
      const x = c.getContext('2d'); x.drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close();
      // прозорість зберігаємо (WebP); якщо браузер WebP не вміє — лишаємо оригінал
      let alpha = false;
      if (f.type !== 'image/jpeg') {
        const t = document.createElement('canvas'), tk = Math.min(1, 200 / Math.max(c.width, c.height));
        t.width = Math.max(1, Math.round(c.width * tk)); t.height = Math.max(1, Math.round(c.height * tk));
        const tx = t.getContext('2d'); tx.drawImage(c, 0, 0, t.width, t.height);
        const d = tx.getImageData(0, 0, t.width, t.height).data;
        for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
      }
      const want = alpha ? 'image/webp' : 'image/jpeg';
      const b = await new Promise(r => c.toBlob(r, want, alpha ? 0.9 : 0.86));
      if (!b || b.type !== want || b.size >= f.size) return f;
      const name = String(f.name || 'photo').replace(/\.[^.]+$/, '') + (alpha ? '.webp' : '.jpg');
      return new File([b], name, { type: want, lastModified: Date.now() });
    } catch { return f; }
  }

  // ═════ 🔁 дроп не губиться при обриві: чекає мережі й відправляється сам (переживає навіть перезавантаження сторінки) ═════
  const OUTBOX_DB = 'md-outbox';
  function obDb() {
    return new Promise((ok, no) => {
      if (!window.indexedDB) return no(new Error('no idb'));
      const r = indexedDB.open(OUTBOX_DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('o');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  }
  async function obPut(v) { try { const db = await obDb(); await new Promise(r => { const t = db.transaction('o', 'readwrite'); v ? t.objectStore('o').put(v, 'p') : t.objectStore('o').delete('p'); t.oncomplete = t.onerror = r; }); db.close(); } catch {} }
  async function obGet() { try { const db = await obDb(); const v = await new Promise(r => { const q = db.transaction('o').objectStore('o').get('p'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); db.close(); return v; } catch { return null; } }
  let obTimer = null, obTries = 0;
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, '').slice(0, 40);
  function obShow() {
    let b = $('obBar');
    if (!outbox) { if (b) b.remove(); updateSend(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'obBar'; b.className = 'obbar';
      b.innerHTML = '<span class="t"></span><button class="btn sky" type="button">↻ Зараз</button><button class="btn ghost" type="button">✕</button>';
      b.children[1].onclick = () => obFlush(true);
      b.children[2].onclick = () => { if (confirm(tr('Скасувати дроп, що чекає відправки?'))) obDrop(); };
      $('prog').after(b);
    }
    b.querySelector('.t').textContent = `📶 ${tr('Немає зв\'язку — дроп чекає і відправиться сам')}${outbox.label ? ': ' + outbox.label.slice(0, 60) : ''}`;
    updateSend();
  }
  function obDrop() { outbox = null; clearTimeout(obTimer); obPut(null); obShow(); }
  function obSchedule() { clearTimeout(obTimer); obTimer = setTimeout(() => obFlush(), Math.min(30000, 3000 * 2 ** Math.min(obTries, 4))); }
  function obFlush(manual) {
    if (!outbox || obFlush.busy) return;
    if (!manual && navigator.onLine === false) return obSchedule();
    obFlush.busy = true; clearTimeout(obTimer);
    const fd = new FormData();
    for (const [k, v] of outbox.entries) fd.append(k, v);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/show');
    xhr.timeout = 120000;
    const prog = $('prog'); prog.hidden = false; prog.value = 0;
    xhr.upload.onprogress = e => { if (e.lengthComputable) prog.value = e.loaded / e.total * 100; };
    const net = () => { obFlush.busy = false; prog.hidden = true; obTries++; obShow(); obSchedule(); };
    xhr.onload = () => {
      obFlush.busy = false; prog.hidden = true;
      if (xhr.status === 0 || xhr.status === 502 || xhr.status === 503 || xhr.status === 504) return net();
      let j = {}; try { j = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status === 401) return location.reload();
      const ob = outbox; outbox = null; obTries = 0; obPut(null); obShow();
      if (xhr.status !== 200) return toast((j.error || 'Помилка') + (ob.label ? ' · ' + ob.label.slice(0, 40) : ''), true);
      toast('📶 ' + tr('Зв\'язок є — дроп надіслано') + (j.queued ? ` · ${tr('у черзі')} №${j.queued}` : ''));
      if (ob.fresh) { tplSel = null; renderTemplates(); resetForm(ob.type); }
    };
    xhr.onerror = net; xhr.ontimeout = net; xhr.onabort = net;
    xhr.send(fd);
  }
  addEventListener('online', () => obFlush());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && outbox) obFlush(); });
  // дроп, що не встиг відправитись до перезавантаження сторінки (живе до 30 хв)
  setTimeout(async () => {
    const v = await obGet();
    if (!v || !me || v.login !== me.login || Date.now() - v.at > 30 * 60 * 1000) { if (v) obPut(null); return; }
    outbox = { ...v, fresh: false }; obShow(); obFlush();
  }, 1500);

  function initLog() {
    $('logRefresh').onclick = loadLog;
    $('logClear').onclick = () => confirm('Очистити весь журнал і статистику? Це не можна скасувати.') && api('/api/log/clear', { method: 'POST' }).then(loadLog).catch(e => toast(e.message, true));
    let qT = null;
    $('logQ').oninput = () => { clearTimeout(qT); qT = setTimeout(loadLog, 300); };
    $('logType').onchange = loadLog; $('logMod').onchange = loadLog;
  }
  async function loadLog() {
    const my = ++logSeq;
    const qs = new URLSearchParams({ q: $('logQ').value.trim(), type: $('logType').value, mod: $('logMod').value, limit: 200 });
    let d; try { d = await api('/api/log?' + qs); } catch (e) { return; }
    if (my !== logSeq) return;
    const S = d.stats;
    $('logSince').textContent = S.since ? `${tr('з')} ${new Date(S.since).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'uk-UA', { day: 'numeric', month: 'long' })}` : '';
    const chat = S.byVia.chat || 0;
    $('logStats').innerHTML = [[S.total, 'усього показів'], [S.today, 'сьогодні'], [S.byMod.length, 'модерів надсилали'], [chat, 'через чат']]
      .map(([v, k]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
    // хто скільки
    const ul = $('logMods'); ul.innerHTML = '';
    const max = Math.max(1, ...S.byMod.map(m => m.count));
    const sel = $('logMod').value;
    for (const m of S.byMod.slice(0, 15)) {
      const li = document.createElement('li'); if (m.login === sel) li.className = 'on';
      li.innerHTML = `<div class="nm"></div><div class="c">${m.count}</div><div class="bar"><i style="width:${m.count / max * 100}%"></i></div><div class="sub2"></div>`;
      li.querySelector('.nm').appendChild(whoEl(m));
      if (m.color) li.querySelector('.bar i').style.background = m.color;
      li.querySelector('.sub2').textContent = `${tr('сьогодні')} ${m.today} · ${tr('востаннє')} ${fmtAgo(m.last)}`;
      li.title = 'Показати тільки цього модера';
      li.onclick = () => { $('logMod').value = $('logMod').value === m.login ? '' : m.login; loadLog(); };
      ul.appendChild(li);
    }
    if (!S.byMod.length) ul.innerHTML = '<li class="dim" style="cursor:default">Поки нічого</li>';
    const TN = { image: '🖼', gif: '🎞', video: '🎬', audio: '🎵', text: '📝', article: '📰' };
    $('logTypes').innerHTML = Object.entries(S.byType).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<span class="badge2">${TN[t] || ''} ${esc(tr(MDRender.TAGS[t] || t))}: ${n}</span>`).join('');
    // фільтр модерів
    const ms = $('logMod'), cur = ms.value;
    ms.innerHTML = '<option value="">Усі модери</option>' + S.byMod.map(m => `<option value="${esc(m.login)}">${esc(m.name)} (${m.count})</option>`).join('');
    ms.value = cur;
    // список
    const list = $('logList'); list.innerHTML = '';
    if (!d.entries.length) list.innerHTML = `<li class="empty-ill">${window.MDStitch ? MDStitch.basket() : ''}${tr('Кошик порожній — ще ніхто нічого не надсилав')}</li>`;
    let day = '';
    for (const e of d.entries) {
      const dd = new Date(e.at).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'uk-UA', { weekday: 'long', day: 'numeric', month: 'long' });
      if (dd !== day) { day = dd; const h = document.createElement('li'); h.className = 'day'; h.textContent = dd; list.appendChild(h); }
      const li = document.createElement('li');
      li.innerHTML = `<div class="ic">${svg(e.type === 'gif' ? 'gif' : e.type)}</div><div class="t"><div></div><div></div></div>`;
      li.querySelector('.t div').textContent = e.label;
      const sub = li.querySelector('.t div:last-child');
      sub.append(whoEl(e.by), ' · ' + new Date(e.at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }));
      if (VIA[e.via]) { const v = document.createElement('span'); v.className = 'via'; v.textContent = VIA[e.via]; sub.appendChild(v); }
      if (e.note) sub.append(' · 💬 ' + e.note.slice(0, 80));
      if (e.canReshow) li.appendChild(btn('↻', 'icon', () => api(`/api/log/${e.lid}/reshow`, { json: nowBody() }).then(r => toast(sentMsg(r, '↻ Показано знову'))).catch(er => toast(er.message, true)), 'Показати ще раз'));
      list.appendChild(li);
    }
    if (!d.entries.length) list.innerHTML = '<li class="dim">Нічого не знайдено</li>';
    $('logFound').textContent = d.found > d.entries.length ? `Показано ${d.entries.length} з ${d.found}. Уточни пошук, щоб побачити старіші.` : '';
  }
  function fmtAgo(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return tr('щойно'); if (m < 60) return `${m} ${tr('хв тому')}`;
    const h = Math.round(m / 60); if (h < 24) return `${h} ${tr('год тому')}`;
    return new Date(t).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'uk-UA', { day: 'numeric', month: 'short' });
  }

