// Панель Mod Drop — частина «02-composer». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ вкладки й форма ═════
  function setType(t) {
    type = t;
    setTimeout(refreshFrame);
    if ($('frameSeg')) setFrame(loadFrame(t));
    if ($('posGrid')) setTimeout(() => setPos(pos));
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    $$('.pane').forEach(p => p.hidden = p.dataset.pane !== t);
    $('designBox').hidden = t === 'fav' || t === 'draw';
    setDrawMode(t === 'draw');
    if (t === 'gif') { const b = document.querySelector('[data-search="gif"]'); if (b && !b._loaded) { b._loaded = true; b._run(''); } }
    if (t === 'video' && cfg.twitchReady) { const b = document.querySelector('[data-search="video"]'); if (b && !b._loaded) { b._loaded = true; b._run(''); } }
    $$('.gwatch').forEach(x => x.hidden = !(gWatch > Date.now() && (t === 'image' || t === 'gif')));
    const media = t === 'video' || t === 'audio';
    $('durZero').textContent = media ? 'До кінця ролика' : 'Поки не приберуть';
    if (media && !$('duration')._touched) $('duration').value = '0';
    if (!media && $('duration').value === '0' && !$('duration')._touched) $('duration').value = String(cfg.defaultDuration);
    schedule(true);
  }
  $('duration') && $('duration').addEventListener('change', e => e.target._touched = true);

  function initDrop(d) {
    const t = d.dataset.drop;
    const inp = Object.assign(document.createElement('input'), { type: 'file', accept: ACCEPT[t], hidden: true });
    inp.onchange = () => { if (inp.files[0]) setFile(t, inp.files[0]); inp.value = ''; };
    d.after(inp);
    d._input = inp;
    d.onclick = e => { if (e.target.closest('[data-clear]')) return setFile(t, null); if (e.target.closest('[data-edit]')) return editImage(); inp.click(); };
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); };
    d.ondragleave = () => d.classList.remove('over');
    d.ondrop = e => {
      e.preventDefault(); e.stopPropagation(); d.classList.remove('over');
      document.querySelector('.drop-hint')?.remove();
      const f = e.dataTransfer.files[0]; if (f) return pickAny(f);
      const u = urlFromDrop(e.dataTransfer); if (u) dropUrl(u);
    };
    drawDrop(t);
  }
  function drawDrop(t) {
    const d = document.querySelector(`[data-drop="${t}"]`); const f = files[t];
    d.classList.toggle('has', !!f);
    if (!f) {
      d.innerHTML = `${svg('upload')}<div><b class="kb-only">Перетягни ${DROP_TXT[t]}</b><span class="kb-only"> або натисни, щоб вибрати</span><b class="touch-only">Натисни, щоб вибрати ${DROP_TXT[t]}</b></div><div class="dim" style="margin-top:4px"><span class="kb-only">або <span class="kbd">Ctrl</span>+<span class="kbd">V</span> · </span>${tr('до')} ${cfg.maxUploadMb} ${tr('МБ')}</div>`;
    } else {
      d.innerHTML = `<div class="fi">${svg(t)}</div><div class="fn"><div></div><div class="dim"></div></div>${t === 'image' ? `<button class="btn ghost edit-btn" type="button" data-edit title="${tr('Обрізати або замазати частину перед відправкою')}">✂️ <span>${tr('Обрізати / замазати')}</span></button>` : ''}<button class="btn icon ghost" data-clear title="Прибрати">✕</button>`;
      d.querySelector('.fn div').textContent = f.name || 'вставлено з буфера';
      d.querySelector('.fn .dim').textContent = (f.size / 1048576).toFixed(1) + ' МБ';
    }
  }
  // ═════ ✂️ Обрізати й замазати (картинка) ═════
  async function editImage() {
    let src = files.image, name = files.image ? files.image.name : '', type = files.image ? files.image.type : '';
    if (!src) {
      const u = urlOf('image'); if (!u) return;
      $('imgEditUrl').disabled = true;
      try {
        const r = await fetch('/api/imgfetch?url=' + encodeURIComponent(u), { credentials: 'same-origin' });
        if (!r.ok) { let m = ''; try { m = (await r.json()).error; } catch {} throw new Error(m || tr('Не вдалося завантажити картинку')); }
        src = await r.blob(); type = src.type;
        name = decodeURIComponent(new URL(u).pathname.split('/').pop() || 'image') || 'image';
      } catch (e) { toast(e.message + ' — ' + tr('завантаж її файлом'), true); return; }
      finally { $('imgEditUrl').disabled = false; }
    }
    const f = await MDImgEdit.open(src, { name, type, tr });
    if (f) { setFile('image', f); toast(tr('✂️ Готово — дивись передпоказ')); }
  }
  function updImgEditUrl() { const b = $('imgEditUrl'); if (b) b.hidden = !!files.image || !/^https?:\/\//i.test(urlOf('image')); }
  $('imgEditUrl').onclick = editImage;
  document.querySelector('[data-url="image"]').addEventListener('input', updImgEditUrl);

  function pickAny(f) {
    try { toDrops(); } catch {}
    const t = f.type === 'image/gif' ? 'gif' : f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : null;
    if (!t) return toast('Підтримуються картинки, відео та аудіо', true);
    setType(t); setFile(t, f);
  }
  function setFile(t, f, silent) {
    if (f && f.size > cfg.maxUploadMb * 1048576) return toast(`Файл завеликий (макс. ${cfg.maxUploadMb} МБ)`, true);
    if (blobUrls[t]) { URL.revokeObjectURL(blobUrls[t]); blobUrls[t] = null; }
    files[t] = f || null;
    if (f) { blobUrls[t] = URL.createObjectURL(f); document.querySelector(`[data-url="${t}"]`).value = ''; }
    if (f && t === 'audio' && !f._voice) readTags(f).then(tg => { if (files.audio === f) autoFill(tg.title, tg.artist, f); });
    drawDrop(t);
    if (t === 'image') updImgEditUrl();
    if (!silent) schedule();
  }
  const opt = k => { const e = document.querySelector(`[data-opt="${k}"]`); return e.type === 'checkbox' ? e.checked : e.value; };
  const urlOf = t => (document.querySelector(`[data-url="${t}"]`) || {}).value?.trim() || '';

  function resetForm(t) {
    if (files[t]) setFile(t, null, true);
    $$(`[data-pane="${t}"] input:not([type=range]):not([type=checkbox]), [data-pane="${t}"] textarea`).forEach(i => i.value = '');
    $('note').value = '';
    $$('[data-count]').forEach(c => c.textContent = '0');
    schedule(true);
  }

  // ═════ розпізнавання посилань (на сервері) ═════
  let artMode = (() => { try { return localStorage.md_artmode === 'card' ? 'card' : 'page'; } catch { return 'page'; } })();
  function resolveUrl(t, url) {
    const key = t + '|' + url + (t === 'article' ? '|' + artMode : '');
    if (resolved[key] || pending.has(key)) return resolved[key];
    pending.add(key);
    api('/api/resolve', { json: { type: t, url, mode: t === 'article' ? artMode : undefined } })
      .then(r => resolved[key] = r).catch(e => resolved[key] = { error: e.message })
      .finally(() => { pending.delete(key); schedule(true); });
    return null;
  }
  function setDetect(t, html, bad) {
    const box = document.querySelector(`[data-detect="${t}"]`); if (!box) return;
    box.innerHTML = html ? `<span class="detect${bad ? ' bad' : ''}">${html}</span>` : '';
  }

  // ═════ передпоказ ═════
  let pvTimer = null, pvKey = '', pvHandle = null;
  function schedule(now) { clearTimeout(pvTimer); pvTimer = setTimeout(updatePreview, now ? 0 : 350); }

  function draftItem() {
    const myCol = cfg.myColor ? (cfg.myColor.color || cfg.myColor.twitchColor || '') : '';
    const base = { id: 'preview', type, by: { name: me.name, login: me.login, avatar: me.avatar, color: myCol }, note: $('note').value.trim(), size, pos, scale, frame, ...(pos === 'custom' ? { cx, cy } : {}), fx: $('fx').value, duration: +$('duration').value };
    const t = type;
    if (t === 'image' || t === 'gif') {
      if (files[t]) return { ...base, src: blobUrls[t] };
      const u = urlOf(t); if (!/^https?:\/\//i.test(u)) return null;
      return { ...base, src: u };
    }
    if (t === 'fav') {
      const f = st && st.favorites.find(x => x.fid === favSel);
      if (!f) return null;
      return { ...f, id: 'preview', by: base.by };
    }
    if (t === 'video' || t === 'audio') {
      const o = { start: parseTime(opt(t + '.start')), volume: 100, muted: t === 'video' ? opt('video.muted') : false };
      { const e = parseTime(opt(t + '.end')); if (e > o.start) o.end = e; }
      const extra = t === 'audio' ? { title: opt('audio.title').trim() || (files.audio ? files.audio.name.replace(/\.[^.]+$/, '') : ''), artist: opt('audio.artist').trim() } : {};
      if (files[t]) { setDetect(t, ''); return { ...base, ...o, ...extra, src: blobUrls[t] }; }
      const u = urlOf(t);
      if (!u) { setDetect(t, ''); return null; }
      if (!/^https?:\/\//i.test(u)) { setDetect(t, 'Посилання має починатися з https://', true); return null; }
      const r = resolveUrl(t, u);
      if (!r) { setDetect(t, '⏳ Розпізнаю…'); return 'loading'; }
      if (r.error) { setDetect(t, r.error, true); return null; }
      if (r.embed) {
        const inf = r.info || {};
        setDetect(t, '✓ ' + r.embed.label + (inf.title ? ' · ' + inf.title : '') + (inf.duration ? ` · ${Math.round(inf.duration)} с` : '') + (t === 'video' && !r.embed.endEvent && !inf.duration ? ' · тривалість ставиться вручну (за замовч. 1 хв)' : ''));
        if (t === 'audio' && inf.title) autoFill(inf.title, inf.author, u);
        const embed = { ...r.embed }; if (o.start) embed.start = o.start; if (o.end) embed.end = o.end;
        return { ...base, ...o, ...extra, title: extra.title || (t === 'audio' ? inf.title || 'YouTube' : undefined), artist: extra.artist || (t === 'audio' ? inf.author || '' : undefined), embed };
      }
      setDetect(t, '✓ Пряме посилання на файл');
      return { ...base, ...o, ...extra, title: extra.title || decodeURIComponent(u.split('/').pop().split('?')[0] || 'Аудіо'), src: u };
    }
    if (t === 'text') {
      const text = opt('text.text').trim(); if (!text) return null;
      return { ...base, title: opt('text.title').trim(), text };
    }
    if (t === 'article') {
      const u = urlOf('article');
      if (!u) { setDetect('article', ''); return null; }
      if (!/^https?:\/\//i.test(u)) { setDetect('article', 'Посилання має починатися з https://', true); return null; }
      const r = resolveUrl('article', u);
      if (!r) { setDetect('article', artMode === 'page' ? '📸 Знімаю сторінку… (кілька секунд)' : '⏳ Завантажую прев\'ю сторінки…'); return 'loading'; }
      const m = r.meta || {};
      setDetect('article', r.warn ? r.warn : r.shot ? '✓ Сторінку знято' : '✓ Прев\'ю отримано', !!r.warn);
      let host = u; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch {}
      return { ...base, url: u, title: opt('article.title').trim() || m.title || host, description: opt('article.description').trim() || m.description || '', image: m.image || '', site: m.site || host, mode: artMode, ...(r.shot && artMode === 'page' ? { shot: r.shot, shotW: r.shotW, shotH: r.shotH } : {}) };
    }
    return null;
  }

  function updatePreview() {
    if (type === 'draw') { updateSend(!$('dLive').checked && dDraft.length > 0); return; }
    const item = draftItem();
    const empty = $('pvEmpty');
    if (!item || item === 'loading') {
      if (pvHandle) { pvHandle.destroy(); pvHandle = null; } pvKey = '';
      empty.hidden = false;
      empty.textContent = item === 'loading' ? '⏳ Готую передпоказ…' : 'Додай щось ліворуч, і тут з\'явиться передпоказ';
      $('pvStage').innerHTML = '';
      placeEditor();
      updateSend(false); return;
    }
    empty.hidden = true;
    const pf = pvFlags(st);
    const key = JSON.stringify(item) + JSON.stringify(pf);
    if (key !== pvKey) {
      pvKey = key;
      pvHandle = MDRender.render(item, $('pvStage'), { preview: true, reuse: pvHandle, ...pf });
      fitPreview();
      watchCard();
    }
    placeEditor();
    updateSend(true);
  }
  let canSend = false;
  function updateSend(ok) {
    if (ok !== undefined) canSend = ok;
    const mod = me.role !== 'broadcaster';
    const paused = mod && limits && limits.pausedUntil > Date.now();
    const cd = mod && cdUntil > Date.now();
    $('sendBtn').disabled = !canSend || (st && !st.enabled && mod) || paused || cd || !!outbox;
    $('sendTxt').textContent = outbox ? tr('📶 Чекає мережі…') : cd ? `⏱ ${tr('Зачекай')} ${Math.ceil((cdUntil - Date.now()) / 1000)} ${tr('с')}` : paused ? tr('⏸ Призупинено')
      : type === 'draw' ? ($('dLive').checked ? tr('⚡ Малюй — одразу на стрімі') : `${tr('Показати малюнок')}${dDraft.length ? ` (${dDraft.length})` : ''}`)
      : $('privChk') && $('privChk').checked ? tr('🔒 Надіслати стрімеру') : tr('Показати на стрімі');
    if (type === 'draw') $('sendBtn').disabled = !canSend || (st && !st.enabled && mod) || paused;
  }
  function fitPreview() {
    const s = $('screen').clientWidth / 1920;
    $('pvStage').style.transform = `scale(${s})`;
    placeEditor();
  }

  // ═════ редактор у передпоказі: перетягування і розтягування ═════
  let edEl = null, gV = null, gH = null, cardRO = null, dragging = false;
  const SNAP = 22; // «магніт» у пікселях екрана 1920×1080
  function ensureEditor() {
    if (edEl) return;
    const scr = $('screen');
    edEl = document.createElement('div'); edEl.className = 'pv-edit'; edEl.hidden = true;
    edEl.innerHTML = '<span class="pv-tag"></span><span class="pv-rs" title="Тягни, щоб змінити розмір"></span>';
    gV = document.createElement('div'); gV.className = 'pv-guide v'; gV.hidden = true;
    gH = document.createElement('div'); gH.className = 'pv-guide h'; gH.hidden = true;
    scr.append(gV, gH, edEl);
    edEl.addEventListener('pointerdown', onEdDown);
    edEl.addEventListener('dblclick', () => { scale = 1; setPos('center'); toast('↺ Скинуто: центр, 100%'); });
  }
  function watchCard() {
    if (cardRO) cardRO.disconnect();
    if (!pvHandle) return;
    cardRO = new ResizeObserver(() => placeEditor());
    cardRO.observe(pvHandle.el);
    // картка може ще анімуватися — підлаштовуємо рамку після завершення
    setTimeout(placeEditor, 700); setTimeout(placeEditor, 2300);
  }
  function placeEditor() {
    ensureEditor();
    const on = !!pvHandle && pvHandle.el.isConnected && type !== 'fav' && type !== 'draw' && $('pvEmpty').hidden;
    edEl.hidden = !on; $('pvHelp').hidden = !on;
    if (!on || dragging) return;
    syncEditorBox();
  }
  function syncEditorBox() {
    const r = pvHandle.el.getBoundingClientRect(), sr = $('screen').getBoundingClientRect();
    Object.assign(edEl.style, { left: (r.left - sr.left) + 'px', top: (r.top - sr.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
    edEl.querySelector('.pv-tag').textContent = Math.round(scale * 100) + '%';
  }
  function onEdDown(e) {
    if (!pvHandle || e.button !== 0) return;
    e.preventDefault();
    const resize = e.target.classList.contains('pv-rs');
    const sr = $('screen').getBoundingClientRect(), k = sr.width / 1920;
    let r = pvHandle.el.getBoundingClientRect();
    const center = { x: (r.left + r.width / 2 - sr.left) / k, y: (r.top + r.height / 2 - sr.top) / k };
    if (!resize && pos !== 'custom') {
      // переходимо на «своє місце» з поточної точки, щоб картка не стрибнула
      cx = center.x / 1920; cy = center.y / 1080;
      setPos('custom', true);
      pvKey = ''; updatePreview();
      r = pvHandle.el.getBoundingClientRect();
    }
    const start = { x: e.clientX, y: e.clientY, scale, w: r.width / k, h: r.height / k, cx: center.x, cy: center.y };
    start.left = start.cx - start.w / 2; start.top = start.cy - start.h / 2;
    const grow = pos === 'center' ? 2 : 1;   // по центру росте в обидва боки; у «своєму місці» лівий верхній кут стоїть на місці
    // тримаємо картку в межах екрана (якщо вона менша за екран)
    const clampC = (c, size, max) => size >= max ? max / 2 : Math.min(max - size / 2, Math.max(size / 2, c));
    const moveRoot = (x, y) => {
      cx = Math.min(1, Math.max(0, x / 1920)); cy = Math.min(1, Math.max(0, y / 1080));
      const root = pvHandle.root || pvHandle.el;
      root.style.left = (cx * 1920) + 'px'; root.style.top = (cy * 1080) + 'px';
    };
    dragging = true; edEl.classList.add('active');
    edEl.setPointerCapture(e.pointerId);
    const move = ev => {
      const dx = (ev.clientX - start.x) / k, dy = (ev.clientY - start.y) / k;
      if (resize) {
        let f = Math.max((start.w + dx * grow) / start.w, (start.h + dy * grow) / start.h);
        if (pos === 'custom') f = Math.min(f, (1920 - start.left) / start.w, (1080 - start.top) / start.h); // не за край
        scale = Math.min(4, Math.max(.2, Math.round(start.scale * f * 100) / 100));
        pvHandle.el.style.setProperty('--card-scale', scale);
        if (pos === 'custom') {
          const nw = start.w * scale / start.scale, nh = start.h * scale / start.scale;
          moveRoot(start.left + nw / 2, start.top + nh / 2);
        }
      } else {
        const w = start.w, h = start.h;
        let nx = clampC(start.cx + dx, w, 1920), ny = clampC(start.cy + dy, h, 1080), sx = null, sy = null;
        // магніт до країв і центру
        for (const [t, g] of [[w / 2, 0], [960, 960], [1920 - w / 2, 1920]]) if (Math.abs(nx - t) < SNAP) { nx = t; sx = g; }
        for (const [t, g] of [[h / 2, 0], [540, 540], [1080 - h / 2, 1080]]) if (Math.abs(ny - t) < SNAP) { ny = t; sy = g; }
        gV.hidden = sx === null; gH.hidden = sy === null;
        if (sx !== null) gV.style.left = (sx * k) + 'px';
        if (sy !== null) gH.style.top = (sy * k) + 'px';
        moveRoot(nx, ny);
      }
      syncEditorBox();
    };
    const up = () => {
      dragging = false; edEl.classList.remove('active'); gV.hidden = gH.hidden = true;
      edEl.removeEventListener('pointermove', move); edEl.removeEventListener('pointerup', up); edEl.removeEventListener('pointercancel', up);
      setPos(pos, true);   // оновити підказку
      schedule(true);      // зберегти в передпоказ (без анімації)
    };
    edEl.addEventListener('pointermove', move); edEl.addEventListener('pointerup', up); edEl.addEventListener('pointercancel', up);
  }

  // ═════ пошук ═════
  // які джерела шукає кожна вкладка
  const SRC = {
    image: [['image', 'Картинки (Bing + DuckDuckGo)']],
    gif: [['gif', 'GIF']],
    video: [['clips', '✂️ Кліпи каналу'], ['youtube', '▶ YouTube']],
    audio: [['music', '🎵 YouTube Music']],
  };
  const PH = { image: '🔎 Пошук картинок…', gif: '🔎 Пошук GIF… (порожньо — популярні)', youtube: '🔎 Пошук на YouTube…', music: '🔎 Пошук пісні на YouTube Music…', clips: '🔎 Фільтр кліпів за назвою чи автором…' };
  const KIND_TARGET = { image: 'image', gif: 'gif', youtube: 'video', music: 'audio', clips: 'video' };
  const wide = k => k === 'youtube' || k === 'clips' || k === 'music';

  // ── GIF у пошуку: спершу статична мініатюра (вона завжди є на CDN пошуковика),
  //    а анімація підвантажується у фоні, коли плитку видно, і підміняється лише після успішного завантаження.
  //    Раніше бралася одразу повна гіфка зі стороннього сайту: якщо сайт її не віддавав, плитка зникала.
  let gifActive = 0; const gifWait = [];
  const gifIO = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { gifIO.unobserve(e.target); gifWait.push(e.target); gifPump(); } }), { rootMargin: '150px' })
    : null;
  function gifPump() {
    while (gifActive < 4 && gifWait.length) {
      const b = gifWait.shift();
      if (!b.isConnected || !b._anim) continue;
      gifActive++;
      const pre = new Image(); pre.referrerPolicy = 'no-referrer'; pre.decoding = 'async';
      let done = false;
      const fin = ok => {
        if (done) return; done = true; clearTimeout(to); gifActive--;
        if (ok && b.isConnected) { const img = b.querySelector('img'); img._fellBack = true; img.src = pre.src; b.classList.remove('noimg'); }
        gifPump();
      };
      const to = setTimeout(() => { pre.removeAttribute('src'); fin(false); }, 12000);
      pre.onload = () => fin(true); pre.onerror = () => fin(false);
      pre.src = b._anim;
    }
  }
  function tile(it, kind, onPick) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'r'; b.title = it.title || '';
    const img = document.createElement('img'); img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.decoding = 'async';
    const anim = kind === 'gif' && it.still && it.still !== it.thumb ? it.thumb : '';
    img.src = anim ? it.still : it.thumb;
    img.onerror = () => {
      // один запасний варіант — статична мініатюра (без зациклення)
      if (!img._fellBack && it.still && img.getAttribute('src') !== it.still) { img._fellBack = true; img.src = it.still; return; }
      if (wide(kind) || kind === 'gif') { img.removeAttribute('src'); b.classList.add('noimg'); img.alt = ''; }
      else b.remove();   // картинка без превʼю — немає сенсу показувати
    };
    if (anim) { b._anim = anim; if (gifIO) gifIO.observe(b); else { gifWait.push(b); setTimeout(gifPump); } }
    b.appendChild(img);
    if (wide(kind)) {
      if (it.duration) { const d = document.createElement('span'); d.className = 'd'; d.textContent = it.duration; b.appendChild(d); }
      const tt = document.createElement('div'); tt.className = 'tt'; tt.textContent = it.title; b.appendChild(tt);
      const ch = document.createElement('div'); ch.className = 'ch'; ch.textContent = it.channel || ''; b.appendChild(ch);
    } else if (kind === 'gif') { const d = document.createElement('span'); d.className = 'd'; d.textContent = 'GIF'; b.appendChild(d); }
    b.onclick = () => onPick(b);
    return b;
  }
  function pickResult(it, kind, tgt) {
    const target = tgt || KIND_TARGET[kind];
    if (type !== target) setType(target);
    const u = document.querySelector(`[data-url="${target}"]`);
    if (files[target]) setFile(target, null, true);
    u.value = it.url; u.dispatchEvent(new Event('input'));
    if (target === 'audio') {
      const ti = document.querySelector('[data-opt="audio.title"]'), ar = document.querySelector('[data-opt="audio.artist"]');
      ti.value = filled.title = it.title || ''; ar.value = filled.artist = it.artist || '';
      schedule();
    }
    toast(target === 'audio' ? '🎵 Вибрано — грає лише звук, без відео' : '✓ Вибрано — дивись передпоказ');
  }
  const fetchSearch = (kind, q, p = 0) => api(`/api/search?kind=${kind}&q=${encodeURIComponent(q)}&p=${p}`);
  const googleUrl = (q, kind) => 'https://www.google.com/search?tbm=isch&hl=uk&q=' + encodeURIComponent(q || '') + (kind === 'gif' ? '&tbs=itp:animated' : '');

  function initSearch(box) {
    const target = box.dataset.target, srcs = SRC[box.dataset.search];
    let kind = srcs[0][0], q = '', page = 0, seq = 0;
    box.innerHTML = `<form><input class="input"><button class="btn sky" type="submit">Знайти</button></form>
      <div class="src-seg"></div><div class="sres"></div><button class="btn more" type="button" hidden>Показати ще</button><div class="src"></div>`;
    const inp = box.querySelector('input'), res = box.querySelector('.sres'), src = box.querySelector('.src'), more = box.querySelector('.more'), seg = box.querySelector('.src-seg');
    const setKind = k => {
      kind = k; inp.placeholder = PH[k];
      res.className = 'sres' + (wide(k) ? ' yt' : '');
      seg.querySelectorAll('.chipb').forEach(c => c.classList.toggle('on', c.dataset.k === k));
    };
    if (srcs.length > 1) srcs.forEach(([k, n]) => { const c = document.createElement('button'); c.type = 'button'; c.className = 'chipb'; c.dataset.k = k; c.textContent = n; c.onclick = () => { setKind(k); if (q || k === 'clips') run(q); }; seg.appendChild(c); });
    if (target === 'video' && !cfg.twitchReady) { seg.querySelector('[data-k="clips"]')?.remove(); kind = 'youtube'; }
    if (target === 'image' || target === 'gif') {
      const g = document.createElement('button'); g.type = 'button'; g.className = 'google';
      g.innerHTML = '<b style="color:#4285f4">G</b><b style="color:#ea4335">o</b><b style="color:#fbbc05">o</b><b style="color:#4285f4">g</b><b style="color:#34a853">l</b><b style="color:#ea4335">e</b> ⧉';
      g.title = 'Відкрити Google у вікні поруч — скопійована там картинка сама потрапить сюди';
      g.onclick = () => openGoogle(inp.value.trim(), target);
      seg.appendChild(g);
    }
    if (!seg.children.length) seg.remove();
    if (target === 'image' || target === 'gif') box.prepend(gwatchBox());
    setKind(kind);

    async function run(query, append) {
      const my = ++seq;
      q = query; if (!append) page = 0;
      if (!append) res.innerHTML = '<div class="msg">⏳ Шукаю…</div>';
      more.hidden = true; src.textContent = '';
      try {
        const r = await fetchSearch(kind, q, page);
        if (my !== seq) return;
        if (!append) res.innerHTML = '';
        if (!r.results.length && !append) { res.innerHTML = `<div class="msg">Нічого не знайдено 🤷${r.hidden ? ` (приховано російських: ${r.hidden})` : ''}</div>`; return; }
        for (const it of r.results) res.appendChild(tile(it, kind, b => { $$('.r.sel', res).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); pickResult(it, kind, target); }));
        src.textContent = (kind === 'clips' ? `Кліпів: ${r.total} · спочатку новіші · ` : '') + (r.translated ? `шукаю ще й англійською: «${r.translated}» · ` : '') + 'Джерела: ' + r.source + (r.failed && r.failed.length && !r.results.length ? ` · не відповіли: ${r.failed.join(', ')}` : '') + (r.hidden ? ` · 🚫 приховано російських: ${r.hidden}` : '');
        more.hidden = !r.more;
      } catch (e) { if (my === seq) { if (!append) res.innerHTML = ''; res.insertAdjacentHTML('beforeend', `<div class="msg">⚠️ ${esc(e.message)}</div>`); } }
    }
    more.onclick = () => { page++; more.disabled = true; run(q, true).finally(() => more.disabled = false); };
    box.querySelector('form').onsubmit = e => { e.preventDefault(); box._loaded = true; run(inp.value.trim()); };
    box._run = qq => run(qq);
    box._setQuery = (qq, k) => { inp.value = qq; if (k && srcs.some(x => x[0] === k)) setKind(k); box._loaded = true; run(qq); };
  }

  // ── пошук усюди одразу ──
  function initGlobalSearch() {
    const kinds = [['image', 'Картинки', 'image'], ['gif', 'GIF', 'gif'], ['youtube', 'Відео YouTube', 'video'], ['music', 'Музика (YouTube Music)', 'audio']];
    if (cfg.twitchReady) kinds.push(['clips', 'Кліпи каналу', 'video']);
    $('gSearch').onsubmit = async e => {
      e.preventDefault();
      const q = $('gQ').value.trim(); if (!q) return;
      const box = $('gRes'); box.hidden = false;
      box.innerHTML = '<button class="btn icon ghost close" type="button" title="Закрити">✕</button>';
      box.querySelector('.close').onclick = () => box.hidden = true;
      for (const [k, name, tab] of kinds) {
        const sec = document.createElement('div');
        sec.innerHTML = `<div class="gh"><b></b><span class="dim">⏳</span><button class="btn ghost" type="button">Більше →</button></div><div class="row${wide(k) ? ' yt' : ''}"></div>`;
        sec.querySelector('b').textContent = name;
        sec.querySelector('.btn').onclick = () => { setType(tab); const sb = document.querySelector(`.search[data-target="${tab}"]`); sb && sb._setQuery(q, k); sb && sb.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
        box.appendChild(sec);
        fetchSearch(k, q).then(r => {
          const row = sec.querySelector('.row');
          sec.querySelector('.dim').textContent = r.results.length ? r.source + (r.hidden ? ` · 🚫 ${r.hidden}` : '') : 'нічого';
          if (!r.results.length) { row.outerHTML = '<div class="msg">Нічого не знайдено</div>'; return; }
          for (const it of r.results.slice(0, 14)) row.appendChild(tile(it, k, () => pickResult(it, k, tab)));
        }).catch(er => { sec.querySelector('.dim').textContent = '⚠️ ' + er.message; sec.querySelector('.row').remove(); });
      }
    };
  }

  // ── Google у вікні поруч + автопідхоплення з буфера обміну ──
  // Google не дозволяє вбудовувати себе в інші сайти, тому відкриваємо його окремим вікном збоку,
  // а коли повертаєшся в панель — беремо з буфера скопійовану картинку чи її адресу.
  let gWatch = 0, lastClip = '';
  function openGoogle(q, kind) {
    const w = Math.round(screen.availWidth * .5), h = screen.availHeight;
    const left = (window.screenX || 0) > screen.availWidth / 3 ? 0 : screen.availWidth - w;
    const win = window.open(googleUrl(q, kind), 'mdGoogle', `popup=yes,width=${w},height=${h},left=${left},top=0`);
    if (!win) { toast('Браузер заблокував вікно — дозволь спливаючі вікна для цієї сторінки', true); return; }
    gWatch = Date.now() + 20 * 60 * 1000;
    // одразу запитуємо дозвіл на читання буфера (браузер спитає один раз)
    navigator.clipboard?.readText?.().then(t => { lastClip = t || ''; }).catch(() => {});
    $$('.gwatch').forEach(x => x.hidden = false);
  }
  async function grabClipboard(force) {
    if (!force && gWatch < Date.now()) return;
    if (!navigator.clipboard) return force && toast('Буфер обміну недоступний у цьому браузері', true);
    try {
      let txt = '';
      try { txt = (await navigator.clipboard.readText()).trim(); } catch {}
      if (txt && txt !== lastClip) {
        if (/^data:image\//.test(txt)) {
          lastClip = txt;
          const blob = await (await fetch(txt)).blob();
          return pickAny(new File([blob], 'google.' + (blob.type.split('/')[1] || 'png'), { type: blob.type }));
        }
        let u = txt;
        try { const x = new URL(u); if (x.hostname.includes('google.') && x.searchParams.get('imgurl')) u = x.searchParams.get('imgurl'); } catch {}
        if (/^https?:\/\/\S+$/.test(u)) { lastClip = txt; dropUrl(u); return; }
      }
      if (navigator.clipboard.read) {
        for (const item of await navigator.clipboard.read()) {
          const t = item.types.find(x => x.startsWith('image/'));
          if (!t) continue;
          const blob = await item.getType(t);
          const sig = t + ':' + blob.size;
          if (sig === lastClip && !force) return;
          lastClip = sig;
          return pickAny(new File([blob], 'google.' + (t.split('/')[1] || 'png'), { type: t }));
        }
      }
      if (force) toast('У буфері немає картинки чи посилання', true);
    } catch (e) { if (force) toast('Дозволь сторінці читати буфер обміну (значок 🔒 в адресному рядку)', true); }
  }
  window.addEventListener('focus', () => setTimeout(() => grabClipboard(false), 150));
  function gwatchBox() {
    const d = document.createElement('div'); d.className = 'gwatch'; d.hidden = true;
    d.innerHTML = `<b>🔗 Google відкрито у вікні поруч.</b> Клацни правою кнопкою по картинці → <b>«Копіювати адресу зображення»</b> (для GIF) або <b>«Копіювати зображення»</b>, потім повернись сюди — вставлю сам. Можна й просто перетягнути картинку сюди.
      <div class="gw-act"><button type="button" class="btn sky">📋 Вставити з буфера</button><button type="button" class="btn ghost">✕</button></div>`;
    const [b1, b2] = d.querySelectorAll('button');
    b1.onclick = () => grabClipboard(true);
    b2.onclick = () => { gWatch = 0; $$('.gwatch').forEach(x => x.hidden = true); };
    return d;
  }

  // ── перетягування картинок/посилань з інших вкладок (Google, сайти) ──
  function urlFromDrop(dt) {
    const list = (dt.getData('text/uri-list') || '').split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('#'));
    const html = dt.getData('text/html');
    const imgSrc = html && (html.match(/<img[^>]+src="([^"]+)"/i) || [])[1];
    let u = (imgSrc && /^https?:/.test(imgSrc)) ? imgSrc.replace(/&amp;/g, '&') : (list[0] || dt.getData('text/plain') || '').trim();
    // посилання Google «imgres» → справжня картинка
    try { const x = new URL(u); if (x.hostname.includes('google.') && x.searchParams.get('imgurl')) u = x.searchParams.get('imgurl'); } catch {}
    return /^https?:\/\//i.test(u) ? u : '';
  }
  function dropUrl(u) {
    try { toDrops(); } catch {}
    let target = /youtu\.?be|twitch\.tv|vimeo\.com|tiktok\.com|streamable\.com|\.(mp4|webm|mov)(\?|$)/i.test(u) ? 'video'
      : /\.(mp3|ogg|wav|m4a|flac)(\?|$)/i.test(u) ? 'audio'
      : /\.gif(\?|$)|giphy\.com|tenor\.com/i.test(u) ? 'gif'
      : /\.(png|jpe?g|webp|avif|bmp)(\?|$)|encrypted-tbn|googleusercontent|bing\.net\/th/i.test(u) ? 'image'
      : ['image', 'gif', 'video', 'audio', 'article'].includes(type) ? type : 'article';
    setType(target);
    if (files[target]) setFile(target, null, true);
    const inp = document.querySelector(`[data-url="${target}"]`);
    inp.value = u; inp.dispatchEvent(new Event('input'));
    toast('✓ Посилання вставлено');
  }

  // ═════ улюблене ═════
  function favThumb(f) {
    if ((f.type === 'image' || f.type === 'gif') && f.src) return `<img loading="lazy" src="${encodeURI(f.src)}" alt="">`;
    if (f.embed && f.embed.kind === 'youtube') return `<img loading="lazy" src="https://i.ytimg.com/vi/${encodeURIComponent(f.embed.id)}/mqdefault.jpg" alt="">`;
    if (f.type === 'article' && f.image) return `<img loading="lazy" src="${encodeURI(f.image)}" alt="">`;
    if (f.type === 'text') return `<div class="txt">${esc(f.text || '')}</div>`;
    return svg(f.type);
  }
  function renderFavs() {
    if (!st) return;
    const box = $('favs'), q = $('favFilter').value.trim().toLowerCase();
    const list = st.favorites.filter(f => !q || itemLabel(f).toLowerCase().includes(q));
    if (favSel && !st.favorites.some(f => f.fid === favSel)) favSel = null;
    if (!list.length) { box.innerHTML = `<div class="dim" style="grid-column:1/-1;padding:16px 4px">${st.favorites.length ? 'Нічого не знайдено' : 'Поки порожньо. Збережи щось через ☆ в «Нещодавніх».'}</div>`; return; }
    box.innerHTML = '';
    for (const f of list) {
      const d = document.createElement('div');
      d.className = 'fav' + (f.fid === favSel ? ' sel' : '');
      d.innerHTML = `<div class="th">${favThumb(f)}</div><div class="lb"><div></div><div></div></div>`;
      d.querySelector('.lb div').textContent = itemLabel(f);
      d.querySelector('.lb div:last-child').textContent = `${MDRender.TAGS[f.type]} · зберіг ${f.savedBy}`;
      if (me.role === 'broadcaster' || f.savedBy === me.login) {
        const x = document.createElement('button'); x.className = 'del'; x.textContent = '✕'; x.title = 'Видалити з улюбленого';
        x.onclick = e => { e.stopPropagation(); api('/api/favorites/' + f.fid, { method: 'DELETE' }).catch(er => toast(er.message, true)); };
        d.appendChild(x);
      }
      d.onclick = () => { favSel = f.fid; renderFavs(); replay(); };
      d.ondblclick = () => { favSel = f.fid; send(); };
      box.appendChild(d);
    }
  }

  // ═════ звук сповіщення ═════
  function initNotify() {
    const setS = (body, msg) => api('/api/settings', { json: body }).then(() => toast(msg)).catch(er => toast(er.message, true));
    $('alAccept').onchange = e => setS({ autoLive: { accept: e.target.checked } }, e.target.checked ? tr('🟢 Прийом вмикатиметься сам, коли ти в ефірі') : tr('Прийом за статусом стріму вимкнено'));
    $('alNotify').onchange = e => setS({ autoLive: { notify: e.target.checked } }, tr('Збережено'));
    $('predMods').onchange = e => setS({ predictMods: e.target.checked }, tr('Збережено'));
    $('barOn').onchange = e => setS({ countdownBar: e.target.checked }, tr('Збережено'));
    $('qrOn').onchange = e => setS({ qrLinks: e.target.checked }, tr('Збережено'));
    $('filterRu').onchange = e => api('/api/settings', { json: { filterRu: e.target.checked } }).then(() => toast(e.target.checked ? '🚫 Російський контент приховано' : 'Фільтр вимкнено')).catch(er => toast(er.message, true));
    const save = () => api('/api/settings', { json: { notify: { where: $('nWhere').value, sound: $('nSound').value, volume: +$('nVol').value } } }).catch(er => toast(er.message, true));
    $('nWhere').onchange = save; $('nSound').onchange = () => { save(); MDRender.chime($('nSound').value, +$('nVol').value); };
    $('nVol').oninput = () => $('nVolOut').textContent = $('nVol').value;
    $('nVol').onchange = save;
    $('nTest').onclick = () => { if (!MDRender.chime($('nSound').value, +$('nVol').value)) toast('Клацни ще раз: браузер блокує звук до першої взаємодії', true); };
  }

  // ═════ позиція, ефект ═════
  function setPos(v, quiet) {
    pos = v;
    $$('#posGrid button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.classList.toggle('auto', v === 'auto' && b.dataset.v === autoPos()); });
    $('posAuto').classList.toggle('on', v === 'auto');
    const sc = scale !== 1 ? ` · масштаб ${Math.round(scale * 100)}%` : '';
    const h = $('posHint');
    h.textContent = (v === 'custom' ? `📍 Своє місце (${Math.round(cx * 100)}%, ${Math.round(cy * 100)}%)`
      : v === 'auto' ? (type === 'audio' ? 'Авто: правий нижній кут, впритул' : 'Авто: як задано в OBS (зазвичай центр)')
      : ['tl', 'tr', 'bl', 'br', 'top', 'bottom', 'left', 'right'].includes(v) ? 'Впритул до краю екрана' : '') + sc;
    if (v === 'custom' || scale !== 1) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'link-reset'; b.textContent = '↺ скинути';
      b.onclick = () => { scale = 1; setPos('auto'); };
      h.append(' ', b);
    }
    if (!quiet) replay();
  }
  const autoPos = () => type === 'audio' ? 'br' : 'center';
  let replayT = null;
  function replay() {
    const sc = $('screen');
    sc.classList.remove('no-anim');
    pvKey = '';
    clearTimeout(pvTimer); updatePreview();
    clearTimeout(replayT); replayT = setTimeout(() => sc.classList.add('no-anim'), 2200);
  }

  // ═════ назва треку: теги MP3 (ID3) / YouTube ═════
  const filled = { title: '', artist: '' };
  function autoFill(title, artist, src) {
    const ti = document.querySelector('[data-opt="audio.title"]'), ar = document.querySelector('[data-opt="audio.artist"]');
    if (title && (!ti.value || ti.value === filled.title)) ti.value = filled.title = title;
    if (artist && (!ar.value || ar.value === filled.artist)) ar.value = filled.artist = artist;
    schedule();
  }
  async function readTags(file) {
    const out = { title: '', artist: '' };
    // запасний варіант: «Виконавець - Назва.mp3»
    const base = (file.name || '').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
    const m = base.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (m) { out.artist = m[1].trim(); out.title = m[2].trim(); } else out.title = base;
    try {
      const buf = new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer());
      if (buf[0] !== 0x49 || buf[1] !== 0x44 || buf[2] !== 0x33) return out; // "ID3"
      const ver = buf[3];
      const ss = i => (buf[i] << 21) | (buf[i + 1] << 14) | (buf[i + 2] << 7) | buf[i + 3];
      const end = Math.min(buf.length, 10 + ss(6));
      let i = 10;
      if (buf[5] & 0x40) i += ver === 4 ? ss(10) : ((buf[10] << 24) | (buf[11] << 16) | (buf[12] << 8) | buf[13]) + 4;
      const dec = (b) => {
        const enc = b[0], d = b.subarray(1);
        let txt;
        if (enc === 1 || enc === 2) {
          let le = enc === 1, start = 0;
          if (enc === 1 && d[0] === 0xFE && d[1] === 0xFF) { le = false; start = 2; } else if (enc === 1 && d[0] === 0xFF && d[1] === 0xFE) start = 2;
          txt = new TextDecoder(le ? 'utf-16le' : 'utf-16be').decode(d.subarray(start));
        } else txt = new TextDecoder(enc === 3 ? 'utf-8' : 'windows-1251').decode(d);
        return txt.replace(/\0[\s\S]*$/, '').trim();
      };
      const want = ver === 2 ? { TT2: 'title', TP1: 'artist' } : { TIT2: 'title', TPE1: 'artist' };
      const got = {};
      while (i < end - 10) {
        const idLen = ver === 2 ? 3 : 4;
        const id = String.fromCharCode(...buf.subarray(i, i + idLen));
        if (!/^[A-Z0-9]+$/.test(id)) break;
        let size, hdr;
        if (ver === 2) { size = (buf[i + 3] << 16) | (buf[i + 4] << 8) | buf[i + 5]; hdr = 6; }
        else { size = ver === 4 ? ss(i + 4) : ((buf[i + 4] << 24) | (buf[i + 5] << 16) | (buf[i + 6] << 8) | buf[i + 7]); hdr = 10; }
        if (size <= 0 || i + hdr + size > buf.length) break;
        if (want[id]) got[want[id]] = dec(buf.subarray(i + hdr, i + hdr + size));
        i += hdr + size;
      }
      if (got.title) out.title = got.title;
      if (got.artist) out.artist = got.artist;
    } catch {}
    return out;
  }

