// Панель Mod Drop — частина «04-tgann». 🎬 Анонс з постером у Telegram: назва → постер → передпоказ → публікація.
  const an = { type: 'game', results: [], picked: null, own: null, noImg: false, capEdited: false, run: 0, filled: false, shots: [], sel: new Set() };
  const anToday = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const anImgSrc = u => (/^data:|^blob:/.test(u) ? u : '/api/tg/poster-img?u=' + encodeURIComponent(u));
  const anYear = s => (String(s || '').match(/\b(18|19|20)\d{2}\b/) || [''])[0];
  const WD = ['у неділю', 'у понеділок', 'у вівторок', 'у середу', 'у четвер', 'у пʼятницю', 'у суботу'];
  function anDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T12:00:00Z'), diff = Math.round((d - new Date(anToday() + 'T12:00:00Z')) / 864e5);
    if (diff === 0) return tr('сьогодні'); if (diff === 1) return tr('завтра');
    return `${tr(WD[d.getUTCDay()])}, ${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`;
  }
  const anP = () => (st && st.tg && st.tg.poster) || null;
  // той самий підпис, що складе сервер (щоб передпоказ збігався з постом)
  function anCaption() {
    const P = anP(); if (!P) return '';
    const T = P.types[an.type] || P.types.other, p = an.picked || {};
    const e = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const v = { emoji: T.emoji, action: T.action, title: e($('anTitle').value.trim()), year: e(p.year || ''), date: anDate($('anDate').value), time: e($('anTime').value), note: e($('anNote').value.trim()), about: e(String(p.about || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim()), link: e($('anLink').value.trim()) };
    const lines = String(P.tpl[an.type] || '').split('\n').map(line => {
      const had = /\{\w+\}/.test(line); let empty = false;
      const out = line.replace(/\s*\(\{(\w+)\}\)/g, (m, k) => ((k in v && !v[k]) ? ((empty = true), '') : m)).replace(/\{(\w+)\}/g, (m, k) => (!(k in v) ? m : v[k] || ((empty = true), '')));
      if (['note', 'about', 'link'].some(k => line.includes(`{${k}}`) && !v[k])) return null;
      if (had && empty && !/[\p{L}\p{N}]/u.test(out.replace(/<[^>]*>/g, ''))) return null;
      return out;
    }).filter(x => x !== null);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  // безпечний показ: лише теги, які розуміє Telegram
  const AN_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'INS', 'S', 'STRIKE', 'DEL', 'A', 'CODE', 'PRE', 'BLOCKQUOTE', 'SPAN', 'TG-SPOILER']);
  function anNodes(html) {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const walk = n => [...n.childNodes].flatMap(c => {
      if (c.nodeType === 3) return [document.createTextNode(c.textContent)];
      if (c.nodeType !== 1) return [];
      if (!AN_TAGS.has(c.tagName)) return walk(c);
      const el = document.createElement(c.tagName === 'TG-SPOILER' ? 'span' : c.tagName);
      if (c.tagName === 'A' && /^https?:/i.test(c.getAttribute('href') || '')) { el.href = c.getAttribute('href'); el.target = '_blank'; el.rel = 'noopener'; }
      el.append(...walk(c)); return [el];
    });
    return walk(doc.body.firstChild);
  }
  function anImg() { return an.noImg ? '' : an.own ? an.own.src : an.picked ? an.picked.img : ''; }
  function anRender() {
    if (!$('anPv')) return;
    if (!an.capEdited) $('anCap').value = anCaption();
    const pv = $('anPv'); pv.innerHTML = '';
    const src = anImg(), shots = anShotsSel();
    if (src && shots.length) {
      // альбом: так Telegram покаже постер і скріншоти одним постом
      const al = document.createElement('div'); al.className = 'tg-album n' + Math.min(4, shots.length + 1);
      for (const u of [src, ...shots].slice(0, 4)) { const im = document.createElement('img'); im.src = anImgSrc(u); al.appendChild(im); }
      if (shots.length + 1 > 4) { const more = document.createElement('span'); more.textContent = '+' + (shots.length + 1 - 4); al.appendChild(more); }
      pv.appendChild(al);
    } else if (src) { const im = document.createElement('img'); im.className = 'tg-img'; im.src = anImgSrc(src); im.onerror = () => { if (an.picked && an.picked.fallback && an.picked.img !== an.picked.fallback) { an.picked.img = an.picked.fallback; anRender(); } }; pv.appendChild(im); }
    const tx = document.createElement('div'); tx.className = 'tg-tx'; tx.append(...anNodes($('anCap').value)); pv.appendChild(tx);
    const len = tx.textContent.length, max = src ? 1024 : 4096;
    $('anLen').textContent = `${len} / ${max} ${tr('символів')}` + (len > max ? ' — ' + tr('задовго, скороти текст') : '');
    $('anLen').style.color = len > max ? 'var(--red)' : '';
    for (const b of $('anRes').querySelectorAll('.r')) b.classList.toggle('on', !an.own && !an.noImg && an.picked && b.dataset.i === String(an.results.indexOf(an.picked)));
    $('anNoImg').classList.toggle('on', an.noImg);
    anShotsDraw();
  }
  // 📸 скріншоти з сайту: клік додає чи прибирає; підуть файлами одним альбомом із постером
  const anShotsSel = () => (an.noImg ? [] : an.shots.filter(u => an.sel.has(u)));
  function anShotsDraw() {
    const box = $('anShots'); if (!box) return;
    box.hidden = !an.shots.length || an.noImg;
    const row = box.querySelector('.th'); row.innerHTML = '';
    for (const u of an.shots) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sh' + (an.sel.has(u) ? ' on' : '');
      const im = document.createElement('img'); im.loading = 'lazy'; im.src = anImgSrc(u); im.onerror = () => { an.shots = an.shots.filter(x => x !== u); an.sel.delete(u); b.remove(); };
      b.appendChild(im); b.onclick = () => { if (an.sel.has(u)) an.sel.delete(u); else an.sel.add(u); anRender(); };
      row.appendChild(b);
    }
    box.querySelector('.n').textContent = `${anShotsSel().length} / ${an.shots.length}`;
  }
  function anSetShots(list) { an.shots = (list || []).slice(0, 9); an.sel = new Set(an.shots.slice(0, 3)); }
  // опис не українською (сервер перекладе)
  const anForeign = s => { s = String(s || ''); const lat = (s.match(/[a-z]/gi) || []).length; return /[ыэъё]/i.test(s) || (lat >= 15 && lat > (s.match(/[а-яіїєґ]/gi) || []).length); };
  async function anPick(it, auto) {
    an.picked = it; an.own = null; an.noImg = false; anSetShots(it.shots);
    if (!auto && it.title) $('anTitle').value = it.title.replace(/\s*\((?:\d+\s*сезон|season \d+)\)\s*$/i, '').trim() || it.title;
    anRender();
    if ((it.info || anForeign(it.about)) && !it.loaded) {
      it.loaded = true;
      try { const r = await api('/api/tg/poster-info', { json: { info: it.info, about: it.about } }); if (r.year && !it.year) it.year = r.year; if (r.about) it.about = r.about; if (r.shots && r.shots.length) it.shots = r.shots; } catch {}
      if (an.picked === it) { if (it.shots) anSetShots(it.shots); anRender(); }
    }
  }
  function anResults(msg, extra) {
    const box = $('anRes'); box.innerHTML = '';
    an.results.forEach((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'r' + (it.square ? ' sq' : ''); b.dataset.i = i;
      b.innerHTML = `<div class="im"><img loading="lazy" alt=""><span class="src"></span></div><div class="tt"></div>`;
      const im = b.querySelector('img'); im.src = anImgSrc(it.img);
      im.onerror = () => { if (it.fallback && it.img !== it.fallback) { it.img = it.fallback; im.src = anImgSrc(it.img); } else b.remove(); };
      b.querySelector('.src').textContent = it.src;
      const tt = b.querySelector('.tt'); tt.textContent = it.title; if (it.year) { const y = document.createElement('i'); y.textContent = ' · ' + it.year; tt.appendChild(y); }
      b.onclick = () => anPick(it);
      box.appendChild(b);
    });
    if (msg || extra) { const m = document.createElement('div'); m.className = 'msg'; if (msg) m.append(msg); if (extra) m.append(extra); box.appendChild(m); }
    anRender();
  }
  async function anFind() {
    const q = $('anTitle').value.trim(); if (!q) { toast(tr('Напиши назву'), true); $('anTitle').focus(); return; }
    const run = ++an.run; $('anFind').disabled = true;
    an.results = []; if (an.picked && !an.own) an.picked = null;
    $('anRes').innerHTML = `<div class="msg">🔎 ${tr('Шукаю постери…')}</div>`;
    try {
      const r = await api(`/api/tg/posters?type=${an.type}&q=${encodeURIComponent(q)}`);
      if (run !== an.run) return;
      an.results = r.results;
      // сайти за перевіркою «чи ти людина» і Google — відкрити самому й перетягнути постер сюди
      const ex = document.createElement('span');
      const bl = new Set(r.blocked.map(x => x.name));
      const ls = r.links.filter(l => bl.has(l.name) || /Google/.test(l.name));
      if (ls.length) {
        ex.append((r.blocked.length ? `⚠️ ${[...bl].join(', ')} ${tr('не пустили програму (перевірка «чи ти людина»). Відкрий сторінку фільму, натисни закладку «📌 В анонс» і встав сюди (Ctrl+V):')} ` : tr('Немає потрібного? Пошукай сам і перетягни постер сюди:') + ' '));
        ls.forEach((l, i) => { const a = document.createElement('a'); a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.name + ' ↗'; if (i) ex.append(' · '); ex.append(a); });
      }
      if (!an.picked && !an.own && an.results[0]) anPick(an.results[0], true);
      anResults(an.results.length ? '' : tr('Нічого не знайшлось. ') , ex);
    } catch (e) { if (run === an.run) { $('anRes').innerHTML = ''; toast(e.message, true); } }
    finally { if (run === an.run) $('anFind').disabled = false; }
  }
  // свій постер: файл, Ctrl+V, перетягування, посилання
  function anOwnFile(f) {
    if (!f || !/^image\/(png|jpe?g|webp)$/.test(f.type)) return toast(tr('Потрібна картинка PNG, JPG чи WEBP'), true);
    if (f.size > 10 * 1024 * 1024) return toast(tr('Картинка завелика — до 10 МБ'), true);
    const r = new FileReader(); r.onload = () => { an.own = { src: r.result, data: r.result }; an.noImg = false; anRender(); toast(tr('🖼 Постер поставлено')); }; r.readAsDataURL(f);
  }
  function anOwnUrl(u) {
    u = String(u || '').trim(); if (!/^https?:\/\//i.test(u)) return false;
    an.own = { src: u, url: u }; an.noImg = false; anRender(); toast(tr('🖼 Постер поставлено')); return true;
  }
  // 📌 кнопка-закладка: працює на відкритій сторінці фільму у твоєму браузері (перевірку «чи ти людина» проходиш сам),
  // забирає назву, опис, постер і кадри та дає скопіювати для вставки сюди. Функція самодостатня: її текст і є закладкою.
  async function anGrab() {
    const q = s => document.querySelector(s), meta = n => { const m = q('meta[property="' + n + '"],meta[name="' + n + '"]'); return m ? m.content : ''; };
    const clean = t => String(t || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#14213d;color:#fff;padding:14px 16px;border:2px solid #ffc300;border-radius:12px;font:14px sans-serif;max-width:300px';
    box.textContent = '🌻 Збираю для анонсу…'; document.body.appendChild(box);
    const pic = async (url, max) => {
      try {
        const r = await fetch(url); if (!r.ok) return '';
        const bm = await createImageBitmap(await r.blob()), k = Math.min(1, max / Math.max(bm.width, bm.height));
        const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
        c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85);
      } catch (e) { return ''; }
    };
    const h1 = q('h1'), title = clean((h1 && h1.textContent) || meta('og:title') || document.title).split(/\s+(?:дивитися|дивитись|онлайн|смотреть)/i)[0];
    const body = q('.my-text,.full-text,.fdesc,.film-desc,[itemprop="description"],.description');
    const about = clean((body && body.textContent) || meta('og:description') || meta('description')).slice(0, 1500);
    const yr = document.body.innerText.match(/(?:Рік|Year)[^\d\n]{0,40}\n?\s*((?:18|19|20)\d\d)/i);
    const im = q('.film-poster img,.fposter img,.fimg img,.story_c_left img,[itemprop="image"]');
    const posterUrl = (im && (im.getAttribute('data-src') || im.src)) || meta('og:image');
    const poster = posterUrl ? await pic(new URL(posterUrl, location.href).href, 1200) : '';
    const links = [...document.querySelectorAll('.story_screens a,.screens a,.screenshots a,.scrins a,.frames a')].map(a => a.href).filter(u => /\.(jpe?g|png|webp)(\?|$)/i.test(u)).slice(0, 6);
    const shots = (await Promise.all(links.map(u => pic(u, 1280)))).filter(Boolean);
    const data = 'MODDROP1:' + JSON.stringify({ title, about, year: yr ? yr[1] : '', poster, shots, site: location.hostname });
    box.textContent = (poster ? '✅ ' : '⚠️ без постера: ') + title + ' · кадрів: ' + shots.length;
    const btn = document.createElement('button');
    btn.textContent = '📋 Скопіювати'; btn.style.cssText = 'display:block;margin-top:10px;padding:8px 14px;cursor:pointer;background:#ffc300;color:#000;border:0;border-radius:8px';
    btn.onclick = async () => {
      try { await navigator.clipboard.writeText(data); }
      catch (e) { const t = document.createElement('textarea'); t.value = data; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
      box.textContent = '📋 Є! Тепер у Mod Drop: Анонси → Ctrl+V'; setTimeout(() => box.remove(), 4000);
    };
    box.appendChild(btn);
  }
  const anBookmark = () => 'javascript:' + encodeURIComponent('(' + anGrab.toString() + ')()');
  // вставлене з закладки — чужі дані: беремо лише текст і вбудовані картинки
  function anFromSite(text) {
    let d; try { d = JSON.parse(String(text).trim().slice(9)); } catch { d = null; }
    if (!d || typeof d !== 'object') return toast(tr('Не вдалося прочитати — натисни закладку ще раз'), true);
    const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    const img = v => (typeof v === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '');
    const poster = img(d.poster), about = str(d.about, 1500), cut = about.length > 350 ? about.slice(0, 349).replace(/\s+\S*$/, '') + '…' : about;
    an.run++; $('anFind').disabled = false;
    an.picked = { src: str(d.site, 60), title: str(d.title, 150), year: anYear(str(d.year, 4)), about: cut, img: '' };
    an.own = poster ? { src: poster, data: poster } : null; an.noImg = false; an.capEdited = false;
    anSetShots((Array.isArray(d.shots) ? d.shots : []).map(img).filter(Boolean));
    if (an.picked.title) $('anTitle').value = an.picked.title;
    an.results = []; anResults('');
    const it = an.picked;
    if (anForeign(it.about)) api('/api/tg/poster-info', { json: { about: it.about } }).then(r => { if (r.about && an.picked === it) { it.about = r.about; anRender(); } }).catch(() => {});
    toast(tr('📥 Забрав із сайту') + (poster ? '' : ' · ' + tr('постера немає, постав свій')), !poster);
  }
  function initAnn() {
    if (!$('tgAnnBox')) return;
    $('anBm').href = anBookmark();
    $('anBm').onclick = e => { e.preventDefault(); toast(tr('Не клацай тут — перетягни на панель закладок')); };
    $('anBmCopy').onclick = () => navigator.clipboard.writeText(anBookmark()).then(() => toast(tr('Код закладки скопійовано')), () => toast(tr('Не вдалося скопіювати — перетягни кнопку мишкою'), true));
    $('anDate').value = anToday();
    const P0 = { game: '🎮 Гра', movie: '🎬 Фільм', series: '📺 Серіал', anime: '🌸 Аніме', other: '✨ Інше' };
    $('anType').innerHTML = Object.entries(P0).map(([k, n]) => `<button type="button" data-v="${k}">${tr(n)}</button>`).join('');
    for (const b of $('anType').querySelectorAll('button')) b.onclick = () => {
      an.type = b.dataset.v; an.capEdited = false;
      for (const x of $('anType').querySelectorAll('button')) x.classList.toggle('on', x === b);
      anTplFill(); anRender();
      if ($('anTitle').value.trim() && !an.own) anFind();
    };
    $('anFind').onclick = anFind;
    $('anTitle').onkeydown = e => { if (e.key === 'Enter') anFind(); };
    for (const id of ['anTitle', 'anDate', 'anTime', 'anNote', 'anLink']) $(id).addEventListener('input', () => anRender());
    $('anCap').addEventListener('input', () => { an.capEdited = $('anCap').value !== anCaption(); anRender(); });
    $('anFile').onchange = e => { anOwnFile(e.target.files[0]); e.target.value = ''; };
    $('anUrl').onchange = e => { if (anOwnUrl(e.target.value)) e.target.value = ''; else if (e.target.value.trim()) toast(tr('Це не посилання на картинку'), true); };
    $('anNoImg').onclick = () => { an.noImg = !an.noImg; anRender(); };
    const box = $('tgAnnBox');
    box.addEventListener('paste', e => {
      const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
      if (f) { e.preventDefault(); return anOwnFile(f); }
      const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      if (t.startsWith('MODDROP1:')) { e.preventDefault(); anFromSite(t); }
    });
    box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('dropping'); });
    box.addEventListener('dragleave', () => box.classList.remove('dropping'));
    box.addEventListener('drop', e => {
      e.preventDefault(); box.classList.remove('dropping');
      const dt = e.dataTransfer, f = [...dt.files].find(x => /^image\//.test(x.type));
      if (f) return anOwnFile(f);
      let url = ''; const html = dt.getData('text/html');
      if (html) url = (new DOMParser().parseFromString(html, 'text/html').querySelector('img') || {}).src || '';
      if (!url) url = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split(/\r?\n/).map(x => x.trim()).find(x => /^https?:/i.test(x)) || '';
      if (!anOwnUrl(url)) toast(tr('Тут немає картинки — перетягни файл або саму картинку з сайту'), true);
    });
    $('anTplBtn').onclick = () => { $('anTplBox').hidden = !$('anTplBox').hidden; anTplFill(); };
    const save = (b, ok) => api('/api/tg/settings', { json: b }).then(() => ok && toast(ok)).catch(e => toast(e.message, true));
    $('anTplSave').onclick = () => { an.capEdited = false; save({ ptpl: { [an.type]: $('anTpl').value } }, tr('💾 Шаблон збережено')); };
    $('anTplReset').onclick = () => { const P = anP(); if (P) { $('anTpl').value = P.defTpl[an.type]; an.capEdited = false; save({ ptpl: { [an.type]: '' } }, tr('↺ Стандартний шаблон')); } };
    $('anTmdbSave').onclick = () => { save({ tmdbKey: $('anTmdb').value.trim() }, $('anTmdb').value.trim() ? tr('🔑 Ключ TMDB збережено') : tr('Ключ TMDB прибрано')).then(() => { $('anTmdb').value = ''; }); };
    $('anSend').onclick = anSend;
  }
  function anTplFill() { const P = anP(); if (P) { $('anTpl').value = P.tpl[an.type] || ''; $('anTplLbl').textContent = tr('Шаблон') + ': ' + tr((P.types[an.type] || {}).name || ''); } }
  async function anSend() {
    const t = st && st.tg; if (!t) return;
    if (!t.ready) { toast(t.mode === 'user' ? tr('Спершу увійди у свій акаунт Telegram і вибери канал (картка вище)') : tr('Спершу вкажи токен бота й канал (картка вище)'), true); $('tgBox').scrollIntoView({ behavior: 'smooth' }); return; }
    if (!$('anTitle').value.trim() && !$('anCap').value.trim()) return toast(tr('Напиши назву'), true);
    const where = t.mode === 'user' ? (t.user.target && t.user.target.title) || '' : t.chatTitle || t.chat;
    if (!confirm(tr('Опублікувати анонс у') + ` «${where}»?`)) return;
    const p = an.picked || {};
    const body = { type: an.type, title: $('anTitle').value.trim(), date: $('anDate').value, time: $('anTime').value, note: $('anNote').value.trim(), link: $('anLink').value.trim(),
      year: p.year || '', about: p.about || '', caption: $('anCap').value, pin: $('anPin').checked, silent: $('anSilent').checked };
    if (!an.noImg) { if (an.own && an.own.data) body.upload = an.own.data; else if (an.own) body.img = an.own.url; else if (an.picked) body.img = an.picked.img; }
    body.shots = anShotsSel();
    $('anSend').disabled = true; $('anSent').hidden = true;
    try {
      const r = await api('/api/tg/announce', { json: body });
      toast('🎉 ' + tr('Анонс опубліковано') + (r.shotsAsked && r.shots < r.shotsAsked ? ` · ⚠️ ${tr('не всі скріншоти вдалося завантажити')} (${r.shots}/${r.shotsAsked})` : '') + (r.pinErr ? ' · ⚠️ ' + r.pinErr : ''), !!r.pinErr);
      if (r.url) { $('anSent').href = r.url; $('anSent').hidden = false; }
    } catch (e) { toast(e.message, true); }
    finally { $('anSend').disabled = false; }
  }
  function drawAnn(s) {
    const t = s.tg; if (!t || !t.poster || !$('tgAnnBox')) return;
    if (!an.filled) {
      an.filled = true; an.type = t.poster.ann.type || 'game';
      $('anTime').value = t.poster.ann.time || '20:00';
      $('anLink').value = t.poster.ann.link || ('https://twitch.tv/' + ((cfg && cfg.channel) || ''));
      $('anPin').checked = !!t.pin; $('anSilent').checked = !!t.silent;
      for (const x of $('anType').querySelectorAll('button')) x.classList.toggle('on', x.dataset.v === an.type);
      anTplFill();
    }
    $('anTmdb').placeholder = t.poster.hasTmdb ? tr('збережено — встав новий, щоб замінити, або залиш порожнім і збережи, щоб прибрати') : tr('ключ API або Read Access Token');
    $('anSend').title = t.ready ? '' : tr('Спершу налаштуй публікацію в картці вище');
    if (document.activeElement !== $('anCap')) anRender();
  }
  Object.assign(I18N.en, {"бульбашка й голос на стрімі": "bubble and voice on stream", "Сонях пише від": "Sonyah posts as", "Акаунт Twitch для Соняха": "Twitch account for Sonyah", "Створи акаунт, натисни «Підключити» й у вікні Twitch увійди саме ним («Не ви?»)": "Create an account, press Connect and sign in with it in the Twitch window (\"Not you?\")", "його відповіді в чаті йдуть під цим ніком": "its chat replies use this name", "вимкнено — пише як раніше": "off: posts as before", "Підключити": "Connect", "Відв'язати акаунт Соняха?": "Disconnect Sonyah's account?"});
  Object.assign(I18N.en, {"📌 Забрати прямо з UAKino, AniTube чи Кіно-Театру": "📌 Grab straight from UAKino, AniTube or Kino-Teatr", "📌 В анонс": "📌 To announcement", "📋 Код закладки": "📋 Bookmarklet code", "Встав сюди (Ctrl+V)": "Paste here (Ctrl+V)", "Не клацай тут — перетягни на панель закладок": "Don't click here: drag it to your bookmarks bar", "Код закладки скопійовано": "Bookmarklet code copied", "Не вдалося скопіювати — перетягни кнопку мишкою": "Couldn't copy, drag the button instead", "Не вдалося прочитати — натисни закладку ще раз": "Couldn't read it, click the bookmark again", "📥 Забрав із сайту": "📥 Grabbed from the site", "постера немає, постав свій": "no poster, add your own", "сьогодні": "today", "завтра": "tomorrow", "у неділю": "on Sunday", "у понеділок": "on Monday", "у вівторок": "on Tuesday", "у середу": "on Wednesday", "у четвер": "on Thursday", "у пʼятницю": "on Friday", "у суботу": "on Saturday", "символів": "characters", "задовго, скороти текст": "too long, shorten the text", "Шукаю постери…": "Looking for posters…", "не пустили програму (перевірка «чи ти людина»). Відкрий і перетягни постер сюди:": "blocked the app (an “are you human” check). Open it and drag the poster here:", "Немає потрібного? Пошукай сам і перетягни постер сюди:": "Not what you need? Search yourself and drag the poster here:", "Нічого не знайшлось. ": "Nothing found. ", "Потрібна картинка PNG, JPG чи WEBP": "A PNG, JPG or WEBP image is needed", "Картинка завелика — до 10 МБ": "Image is too big — up to 10 MB", "🖼 Постер поставлено": "🖼 Poster set", "Це не посилання на картинку": "That's not an image link", "Тут немає картинки — перетягни файл або саму картинку з сайту": "There's no image here — drag a file or the image itself from a site", "💾 Шаблон збережено": "💾 Template saved", "↺ Стандартний шаблон": "↺ Default template", "🔑 Ключ TMDB збережено": "🔑 TMDB key saved", "Ключ TMDB прибрано": "TMDB key removed", "Шаблон": "Template", "Спершу увійди у свій акаунт Telegram і вибери канал (картка вище)": "First sign in to your Telegram account and pick a channel (card above)", "Спершу вкажи токен бота й канал (картка вище)": "First enter the bot token and channel (card above)", "Опублікувати анонс у": "Publish the announcement to", "Анонс опубліковано": "Announcement published", "збережено — встав новий, щоб замінити, або залиш порожнім і збережи, щоб прибрати": "saved — paste a new one to replace, or save empty to remove", "ключ API або Read Access Token": "API key or Read Access Token", "Спершу налаштуй публікацію в картці вище": "Set up publishing in the card above first", "🎮 Гра": "🎮 Game", "🎬 Фільм": "🎬 Movie", "📺 Серіал": "📺 Series", "🌸 Аніме": "🌸 Anime", "✨ Інше": "✨ Other",
    "👤 Публікуватиму від твого акаунту": "👤 I'll post from your account", "🤖 Публікуватиму через бота": "🤖 I'll post via the bot", "✉️ Код надіслано в Telegram (чат «Telegram»)": "✉️ Code sent in Telegram (the “Telegram” chat)", "✉️ Код надіслано SMS": "✉️ Code sent by SMS", "Увійшов як": "Signed in as", "🔐 Потрібен хмарний пароль": "🔐 Cloud password needed", "Вийти з акаунту Telegram у Mod Drop? Анонси від твого імені перестануть публікуватись.": "Sign out of Telegram in Mod Drop? Announcements from your name will stop.", "Вийшов з Telegram": "Signed out of Telegram", "Публікуватиму в": "I'll post to", "— вибери канал чи групу —": "— pick a channel or group —", "Знайдено": "Found", "Немає каналів, де ти можеш публікувати": "No channels where you can post", "Код з Telegram (прийшов у чат «Telegram» на": "Code from Telegram (sent to the “Telegram” chat on", "Код з SMS (на": "Code from SMS (to", "Хмарний пароль (двоетапна перевірка)": "Cloud password (two-step verification)", "підказка": "hint", "Твій акаунт": "Your account", "публікую в": "posting to", "вибери канал нижче": "pick a channel below", "Посилання під постом (текст)": "Link under the post (text)", "Кнопка під постом": "Button under the post", "Увійди у свій акаунт вище": "Sign in to your account above", "Вибери канал, куди публікувати": "Pick a channel to post to",
    "👤 Від мого акаунту": "👤 From my account", "🤖 Через бота": "🤖 Via bot", "Як увійти (один раз)": "How to sign in (once)", "Номер телефону": "Phone number", "✉️ Надіслати код": "✉️ Send code", "Код з Telegram": "Code from Telegram", "Увійти": "Sign in", "Скасувати": "Cancel", "Вийти": "Sign out", "Куди публікувати": "Where to post", "🎬 Анонс з постером": "🎬 Announcement with a poster", "не всі скріншоти вдалося завантажити": "not all screenshots could be downloaded", "📸 Скріншоти": "📸 Screenshots", "клацни, щоб додати чи прибрати — підуть картинками одним альбомом із постером": "click to add or remove — they go as images in one album with the poster", "гра, фільм, серіал чи аніме заздалегідь": "a game, movie, series or anime in advance", "Назва": "Title", "🔎 Знайти постер": "🔎 Find a poster", "Дата": "Date", "Час": "Time", "Примітка": "Note", "необовʼязково": "optional", "Посилання": "Link", "Свій постер:": "Own poster:", "📁 Файл": "📁 File", "🚫 Без картинки": "🚫 No image", "Як виглядатиме": "How it will look", "Текст поста": "Post text", "✏️ Шаблон": "✏️ Template", "💾 Зберегти шаблон": "💾 Save template", "↺ Стандартний": "↺ Default", "📌 Закріпити анонс": "📌 Pin the announcement", "Пост повисить угорі каналу": "The post will stay at the top of the channel", "✈️ Опублікувати анонс": "✈️ Publish announcement", "↗ Відкрити пост": "↗ Open post", "🔑 Ключ TMDB (необовʼязково)": "🔑 TMDB key (optional)"});
