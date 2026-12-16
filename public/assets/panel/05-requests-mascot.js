// Панель Mod Drop — частина «05-requests-mascot». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ 🙋 Запити від стрімера ═════
  const REQ_PRESETS = ['🔎 Знайдіть гайд / підказку', '👀 Що пишуть у чаті?', '🔊 Перевірте звук', '🎮 Порадьте білд / що робити', '⏰ Скільки я вже граю?'];
  function initRequests() {
    if (me.role !== 'broadcaster') return;
    $('reqBtn').hidden = false;
    const close = () => { $('reqAsk').hidden = true; $('reqBtn').classList.remove('on'); };
    const send = text => {
      api('/api/request', { json: { text } }).then(() => { toast(tr('🙋 Запит надіслано модерам')); $('reqText').value = ''; close(); }).catch(e => toast(e.message, true));
    };
    $('reqBtn').onclick = () => {
      const open = $('reqAsk').hidden;
      $('reqAsk').hidden = !open; $('reqBtn').classList.toggle('on', open);
      if (open) setTimeout(() => $('reqText').focus(), 50);
    };
    $('reqClose').onclick = close;
    $('reqForm').onsubmit = e => { e.preventDefault(); send($('reqText').value); };
    const ch = $('reqChips'); ch.innerHTML = '';
    for (const p of REQ_PRESETS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(p); b.onclick = () => send(b.textContent.replace(/^\S+\s/, '')); ch.appendChild(b); }
  }
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? tr('щойно') : m < 60 ? `${m} ${tr('хв тому')}` : `${Math.round(m / 60)} ${tr('год тому')}`; };
  function renderRequests(s) {
    const list = (s.requests || []).filter(r => r.status !== 'cancelled');
    const box = $('reqList');
    box.hidden = !list.length;
    box.innerHTML = '';
    for (const r of list) {
      const row = document.createElement('div'); row.className = 'req-row ' + r.status;
      const mine = r.claimedBy && r.claimedBy.login === me.login, bc = me.role === 'broadcaster';
      row.innerHTML = `<div class="ic">${r.status === 'done' ? '✅' : r.status === 'claimed' ? '✋' : '🙋'}</div><div class="t"><b></b><span></span></div><div class="acts"></div>`;
      row.querySelector('b').textContent = r.text;
      row.querySelector('.t span').textContent = (r.status === 'open' ? tr('Стрімер просить') + ' · ' + ago(r.at) + ' · ' + tr('ще ніхто не взяв')
        : r.status === 'claimed' ? `${tr('Взяв')} ${r.claimedBy.name}${mine ? ' (' + tr('ти') + ')' : ''} · ${ago(r.claimedAt)}`
        : `${tr('Готово')}${r.claimedBy ? ' · ' + r.claimedBy.name : ''}${r.doneVia === 'drop' ? ' · ' + tr('відповів дропом') : ''}`);
      const acts = row.querySelector('.acts');
      const btn = (txt, cls, act, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = tr(txt); if (title) b.title = tr(title);
        b.onclick = () => { b.disabled = true; api(`/api/request/${r.id}/${act}`, { method: 'POST' }).then(() => { if (act === 'claim') toast(tr('✋ Запит твій. Коли надішлеш дроп — він закриється сам')); }).catch(e => { toast(e.message, true); b.disabled = false; }); };
        acts.appendChild(b); };
      if (r.status === 'open' && !bc) btn('✋ Беру', 'primary', 'claim', 'Взяти запит на себе — інші модери побачать, що ним уже займаються');
      if (r.status === 'claimed' && mine) { btn('✅ Готово', 'primary', 'done'); btn('↩ Відмовитись', 'ghost', 'release'); }
      if (r.status !== 'done' && bc) { btn('✅ Готово', '', 'done', 'Позначити виконаним'); btn('✕', 'ghost', 'cancel', 'Скасувати запит'); }
      box.appendChild(row);
    }
  }
  function onRequest(d) {
    toast('🙋 ' + tr('Стрімер просить') + ': ' + d.text);
    try { MDRender.chime('alert', 70); } catch {}
    try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch {}
    toDrops(); $('reqList').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  let noteEditing = false;
  function initNote() {
    $('noteEdit').onclick = () => { noteEditing = true; $('noteText').value = (st && st.shiftNote && st.shiftNote.text) || ''; $('noteView').hidden = true; $('noteEditBox').hidden = false; $('noteText').focus(); };
    $('noteCancel').onclick = () => { noteEditing = false; $('noteEditBox').hidden = true; $('noteView').hidden = false; renderPanicNote(st || {}); };
    $('noteSave').onclick = () => { noteEditing = false; api('/api/note', { json: { text: $('noteText').value } }).then(() => { toast('🔄 Нотатку збережено'); $('noteEditBox').hidden = true; $('noteView').hidden = false; }).catch(e => toast(e.message, true)); };
    $('noteClear').onclick = () => { noteEditing = false; api('/api/note', { json: { text: '' } }).then(() => { toast('Нотатку очищено'); $('noteEditBox').hidden = true; $('noteView').hidden = false; }).catch(e => toast(e.message, true)); };
  }
  function renderPanicNote(s) {
    $('panicBan').hidden = !s.panic;
    $('panicOff').hidden = !canSet();
    $('panicBtn').disabled = !!s.panic;
    const n = s.shiftNote || {};
    $('noteBox').hidden = false;
    $('noteBox').classList.toggle('has', !!n.text);
    const v = $('noteView');
    v.classList.toggle('empty', !n.text);
    v.textContent = n.text || 'Нотатки немає. Натисни «Змінити», щоб лишити повідомлення наступній зміні.';
    $('noteBy').textContent = n.text && n.name ? `${n.name} · ${new Date(n.at).toLocaleString(LANG === 'en' ? 'en-GB' : 'uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : '';
    if (noteEditing) { $('noteView').hidden = true; $('noteEditBox').hidden = false; }
  }
  // хтось говорить у рацію — видно всім у панелі
  const talking = new Map();
  function onTalk(d) {
    if (d.on) talking.set(d.sid, d.by); else talking.delete(d.sid);
    const names = [...talking.values()].map(b => b.name);
    $('talkBox').hidden = !names.length;
    $('talkBox').textContent = names.length ? `📻 ${names.join(', ')} говор${names.length > 1 ? 'ять' : 'ить'}…` : '';
  }
  // 📻 рація: затисни — говори, відпусти — кінець. Аудіо йде шматочками по ~0,25 с
  function initPtt() {
    const b = $('pttBtn');
    if (!navigator.mediaDevices || !window.MediaRecorder) { b.hidden = true; return; }
    let stream = null, rec = null, sid = null, chain = Promise.resolve(), idle = null, active = false, startedAt = 0;
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m)) || '';
    const releaseMic = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    async function start(e) {
      e.preventDefault();
      if (active) return;
      // палець «прив'язаний» до кнопки, поки не відпустиш — навіть якщо вона зсунеться
      if (e.pointerId != null) { try { b.setPointerCapture(e.pointerId); } catch {} }
      active = true; startedAt = Date.now();
      b.classList.add('on'); b.querySelector('span').textContent = 'Говори…';
      clearTimeout(idle);
      try {
        if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        if (!active) return;   // вже відпустили, поки браузер питав мікрофон
        const r = await api('/api/ptt/start', { json: { mime: mime || 'audio/webm' } });
        sid = r.sid;
        if (!r.listeners) toast('📻 Стрімер зараз не слухає: у нього закрите вікно «Тільки для тебе»', true);
        rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
        const mySid = sid;
        rec.ondataavailable = ev => {
          if (!ev.data.size) return;
          chain = chain.then(() => fetch(`/api/ptt/${mySid}/chunk`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: ev.data }).catch(() => {}));
        };
        rec.onstop = () => { chain = chain.then(() => fetch(`/api/ptt/${mySid}/end`, { method: 'POST' }).catch(() => {})); };
        rec.start(250);
        if (!active) stop();
      } catch (err) {
        active = false; b.classList.remove('on'); b.querySelector('span').textContent = 'Рація';
        toast(err && err.name === 'NotAllowedError' ? 'Дозволь браузеру доступ до мікрофона' : (err.message || 'Мікрофон недоступний'), true);
      }
    }
    function stop() {
      if (!active && !(rec && rec.state === 'recording')) return;
      active = false;
      b.classList.remove('on'); b.querySelector('span').textContent = 'Рація';
      if (rec && rec.state === 'recording') rec.stop();
      rec = null; sid = null;
      // мікрофон тримаємо ще 20 с, щоб наступне натискання було миттєвим
      clearTimeout(idle); idle = setTimeout(releaseMic, 20000);
      if (Date.now() - startedAt < 400) toast('📻 Затисни кнопку й говори, поки тримаєш');
    }
    b.addEventListener('pointerdown', start);
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointercancel', stop);
    b.addEventListener('lostpointercapture', () => { if (active) stop(); });
    b.addEventListener('contextmenu', e => e.preventDefault());
    // з клавіатури: затиснути пробіл на кнопці
    b.addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) start(e); });
    b.addEventListener('keyup', e => { if (e.code === 'Space') stop(); });
    // ⌨️ гаряча клавіша рації: затисни будь-де на сторінці — говори, відпусти — кінець (поки пишеш у полі, не спрацьовує)
    let pKey = 'Backquote', pLbl = '`';
    try { const v = JSON.parse(localStorage.getItem('md-ptt-key') || 'null'); if (v) { pKey = v.code; pLbl = v.label; } } catch {}
    const kb = document.createElement('kbd'); b.appendChild(kb);
    const drawK = () => { kb.textContent = pKey ? pLbl : '⌨'; kb.title = tr(pKey ? 'Гаряча клавіша рації: затисни й говори. Натисни тут, щоб змінити' : 'Призначити гарячу клавішу рації'); };
    drawK();
    let capture = false;
    kb.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); });
    kb.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); capture = true; kb.textContent = '…'; toast('⌨️ Натисни клавішу для рації · Esc — без клавіші'); });
    document.addEventListener('keydown', e => {
      if (capture) {
        e.preventDefault(); e.stopPropagation(); capture = false;
        if (e.code === 'Escape') { pKey = ''; pLbl = ''; toast('⌨️ Клавішу рації вимкнено'); }
        else if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'Tab', 'Enter'].includes(e.code)) { toast('Ця клавіша не підійде — вибери іншу', true); }
        else { pKey = e.code; pLbl = e.key && e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : e.code.replace(/^(Key|Digit)/, '').replace('Backquote', '`').replace('Space', '␣'); toast(`📻 ${tr('Рація')}: ${tr('затисни')} ${pLbl}`); }
        try { localStorage.setItem('md-ptt-key', JSON.stringify(pKey ? { code: pKey, label: pLbl } : { code: '', label: '' })); } catch {}
        drawK(); return;
      }
      if (!pKey || e.code !== pKey || e.repeat || e.ctrlKey || e.metaKey || e.altKey || b.hidden) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      start(e);
    }, true);
    document.addEventListener('keyup', e => { if (pKey && e.code === pKey && active) stop(); }, true);
    window.addEventListener('blur', () => { if (active) stop(); });
  }
  // 🔗 стрімер: Twitch для міток і OBS для скрінів
  function initLink() {
    $('markOff').onclick = () => confirm('Відключити мітки? Модери не зможуть їх ставити, поки не підключиш знову.') && api('/api/marker/disconnect', { method: 'POST' }).catch(e => toast(e.message, true));
    api('/api/obs').then(o => { $('obsHost').value = o.host; $('obsPort').value = o.port; $('obsPass').placeholder = o.hasPassword ? '•••••••• (збережено)' : 'Пароль WebSocket'; }).catch(() => {});
    $('obsSave').onclick = () => {
      const body = { host: $('obsHost').value.trim() || 'localhost', port: +$('obsPort').value || 4455 };
      if ($('obsPass').value) body.password = $('obsPass').value;
      $('obsSt').textContent = '⏳ Підключаюсь до OBS…';
      api('/api/obs', { json: body }).then(r => { $('obsSt').textContent = `✅ OBS ${r.obs} підключено, зараз сцена «${r.scene}»`; $('obsPass').value = ''; $('obsPass').placeholder = '•••••••• (збережено)'; })
        .catch(e => { $('obsSt').textContent = '⚠️ ' + e.message; });
    };
  }
  function drawLinkState(s) {
    $('markSt').textContent = s.canMark ? '✅ Підключено: модери ставлять мітки кнопкою 🔖, а ти знаходиш їх у менеджері відео Twitch (Highlighter / Stream Markers)' : 'Модери зможуть одним кліком позначати класні моменти для нарізок. Потрібен одноразовий дозвіл Twitch «керування трансляцією».';
    $('markConnect').textContent = s.canMark ? '🔄 Підключити знову' : '🔗 Підключити Twitch';
    $('markOff').hidden = !s.canMark;
    if (!$('obsSt').textContent) $('obsSt').textContent = s.canSnap ? '✅ OBS підключено' : '';
  }
  // ✏️ скрін як фон для малювання
  let dBgBlob = '';
  function setDrawBg(src) {
    const img = $('drawBg');
    if (dBgBlob && dBgBlob !== src) { URL.revokeObjectURL(dBgBlob); dBgBlob = ''; }
    if (src) { img.src = src; img.hidden = false; } else { img.hidden = true; img.removeAttribute('src'); }
    $('dBgOff').hidden = !src;
    const b = $('dbShot'); if (b) { b.textContent = src ? '▶' : '📸'; b.title = src ? 'Назад до живої трансляції' : 'Зробити скрін і малювати на ньому'; }
    setPlayer();
  }
  // 📸 заморозити поточний кадр з OBS як фон для малювання
  async function drawShot() {
    if (!(st && st.canSnap)) return toast('📸 Скрін потребує підключеного OBS (Налаштування дропу → OBS і посилання)', true);
    try {
      const r = await fetch('/api/frame?live=1&t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('OBS не дав кадр');
      const u = URL.createObjectURL(await r.blob());
      setDrawBg(u); dBgBlob = u; toast('📸 Кадр заморожено — малюй. ▶ поверне трансляцію');
    } catch (e) { toast(e.message, true); }
  }
  // 📺 жива трансляція з OBS під малюванням (кадри ~2 на секунду, без затримки Twitch)
  let feedOn = false, feedUrl = '', feedLoop = false;
  async function runFeed() {
    if (feedLoop) return; feedLoop = true;
    const img = $('dFeed');
    try {
      while (feedOn) {
        if (document.hidden) { await new Promise(r => setTimeout(r, 800)); continue; }
        const t0 = Date.now();
        try {
          const r = await fetch('/api/frame?live=1&t=' + t0, { cache: 'no-store' });
          if (r.ok && feedOn) {
            const u = URL.createObjectURL(await r.blob());
            await new Promise(res => { img.onload = img.onerror = res; img.src = u; });
            if (feedUrl) URL.revokeObjectURL(feedUrl); feedUrl = u;
          } else await new Promise(r2 => setTimeout(r2, 2000));
        } catch { await new Promise(r2 => setTimeout(r2, 2000)); }
        await new Promise(r => setTimeout(r, Math.max(0, 500 - (Date.now() - t0))));
      }
    } finally { feedLoop = false; }
  }

  // ═════ 🌻 маскот ═════
  function initMascotSay() {
    $('mascotTgl').onclick = () => {
      const on = !(st && st.mascotOn);
      $('mascotTgl').disabled = true;
      api('/api/mascot/toggle', { json: { enabled: on } }).then(() => toast(on ? '🌻 Маскот на стрімі' : '🌻 Маскот сховався')).catch(e => toast(e.message, true)).finally(() => { $('mascotTgl').disabled = false; });
    };
    $('mascotBtn').onclick = () => {
      const text = (prompt('Що скаже соняшник на стрімі? (до 200 символів)', '') || '').trim();
      if (!text) return;
      $('mascotBtn').disabled = true;
      api('/api/mascot/say', { json: { text, ...rehF() } }).then(r => toast(r.voiced ? '🌻 Говорить!' : '🌻 Сказав (без голосу)')).catch(e => toast(e.message, true)).finally(() => { $('mascotBtn').disabled = false; });
    };
  }
  let mPrev = null, mCfg = null;
  function initMascotCfg() {
    // передпоказ у картці: той самий маскот, зменшений
    mPrev = MDMascot.create($('mPrev'), { enabled: true, size: 's', sounds: false });   // передпоказ німий: інакше свистить з панелі й при вимкненому маскоті
    const set = body => api('/api/mascot', { json: body }).then(r => { mCfg = r.mascot; drawMascotCfg(); }).catch(e => toast(e.message, true));
    $('mEnabled').onchange = e => set({ enabled: e.target.checked }).then(() => toast(e.target.checked ? '🌻 Маскот на стрімі' : 'Маскот сховався'));
    $('mCorner').onclick = e => { const b = e.target.closest('button'); if (b) set({ corner: b.dataset.v }); };
    $('mSize').onclick = e => { const b = e.target.closest('button'); if (b) set({ size: b.dataset.v }); };
    $('mDrops').onchange = e => set({ drops: e.target.checked });
    $('mVoice').onchange = e => set({ voice: e.target.checked });
    $('mModsTgl').onchange = e => set({ modsToggle: e.target.checked });
    $('mHello').onclick = () => api('/api/mascot/say', { json: { text: 'Привіт усім! Я соняшник цього стріму 🌻' } }).then(() => toast('🌻 Привітався')).catch(e => toast(e.message, true));
    $('mPrev').onclick = () => { mPrev.react('cheer'); };
    const ACTS = [['girl', '😍 Дівчинка-соняшник'], ['headphones', '🎧 Музика'], ['bubbles', '🫧 Бульбашки'], ['ladybug', '🐞 Сонечко'], ['kite', '🪁 Змій'], ['hello', '👋 Привіт чату'], ['drink', '🍵 П\'є'], ['eat', '🥟 Їсть'], ['burp', '😮‍💨 Відригує'], ['puke', '🤢 Ригає'], ['spit', '💦 Плює'], ['hiccup', '😵 Гикає'], ['sneeze', '🤧 Чхає'], ['selfie', '🤳 Селфі'], ['whistle', '😗 Свистить'],
      ['sopilka', '🎶 Сопілка'], ['water', '🚿 Поливається'], ['juggle', '🤹 Жонглює'], ['dance', '💃 Танцює'], ['butterfly', '🦋 Метелик'], ['bee', '🐝 Бджілка'], ['yawn', '🥱 Позіхає'], ['peek', '🙈 Ховається'], ['walk', '🚶 Гуляє']];
    $('mActs').innerHTML = ACTS.map(([k, n]) => `<button class="btn ghost" type="button" data-act="${k}">${n}</button>`).join('');
    $('mActs').onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; mPrev.act && mPrev.act(b.dataset.act); api('/api/mascot/act', { json: { act: b.dataset.act } }).catch(er => toast(er.message, true)); };
    $('mActsS').onclick = $('mActs').onclick;
    $('mPrev').title = 'Клацни — і він порадіє';
    api('/api/mascot').then(r => { mCfg = r.mascot; drawMascotCfg(); }).catch(() => {});
  }
  function drawMascotCfg() {
    if (!mCfg) return;
    $('mEnabled').checked = mCfg.enabled; $('mDrops').checked = mCfg.drops; $('mVoice').checked = mCfg.voice; $('mModsTgl').checked = mCfg.modsToggle !== false;
    $$('#mCorner button').forEach(b => b.classList.toggle('on', b.dataset.v === mCfg.corner));
    $$('#mSize button').forEach(b => b.classList.toggle('on', b.dataset.v === mCfg.size));
    $('mHello').disabled = !mCfg.enabled;
    // у передпоказі розмір умовний (картка мала): S/M/L → 120/150/180
    const sea = (st && st.look && st.look.season) || '';
    mPrev.set({ enabled: true, corner: mCfg.corner, size: 's', season: sea });
    const SN2 = { snowball: '❄️ Сніжка', snowflake: '❄️ Ловить сніжинку', koliada: '⭐ Колядує', gift: '🎁 Подарунок', birdie: '🐦 Пташка', rainbow: '🌈 Веселка', icecream: '🍦 Морозиво', fan: '🪭 Віяло',
      leafcatch: '🍂 Листочок', umbrella: '☂️ Парасолька', boo: '🎃 Бу!', valentine: '💘 Валентинка', pysanka: '🥚 Навбитки', flag: '💙💛 Прапор', vyshyvanka: '🪡 Вишиванка', cake: '🎂 Торт' };
    const sl = (mPrev.SEASONAL && mPrev.SEASONAL[sea]) || [];
    $('mActsS').hidden = !sl.length;
    $('mActsS').innerHTML = sl.length ? `<b class="dim" style="width:100%;font-size:12px">${SEASON_NAMES[sea] || ''}</b>` + sl.map(([k]) => `<button class="btn ghost" type="button" data-act="${k}">${tr(SN2[k] || k)}</button>`).join('') : '';
    mPrev.el.style.width = ({ s: 120, m: 150, l: 180 }[mCfg.size]) + 'px';
    mPrev.el.style.opacity = mCfg.enabled ? '1' : '.35';
    mPrev.sleep(!!(st && (!st.enabled || st.queuePaused)));
  }

  // ═════ 🗣 озвучка ═════
  let ttsInfo = null, ttsAudio = null;
  async function loadTts() { try { ttsInfo = await api('/api/tts'); } catch { ttsInfo = null; } drawTts(); return ttsInfo; }
  function playUrl(src) { if (ttsAudio) ttsAudio.pause(); ttsAudio = new Audio(src); ttsAudio.play().catch(() => toast('Натисни ще раз, щоб браузер дозволив звук', true)); }
  async function previewTts(text, voice, btn) {
    text = (text || '').trim();
    if (!text) return toast('Спершу напиши текст', true);
    const old = btn.textContent; btn.disabled = true; btn.textContent = '⏳';
    try { const r = await api('/api/tts/preview', { json: { text, voice } }); playUrl(r.src); }
    catch (e) { toast(e.message, true); }
    btn.disabled = false; btn.textContent = old;
  }
  function voiceOptions(sel, cur) {
    const vs = (ttsInfo && ttsInfo.voices) || [];
    sel.innerHTML = vs.map(v => `<option value="${v.id}">${v.engine === 'edge' ? '🎙' : '💾'} ${esc(v.name)}</option>`).join('');
    if (vs.some(v => v.id === cur)) sel.value = cur;
  }
  function initTts() {
    let sv = {}; try { sv = JSON.parse(localStorage.md_tts || '{}'); } catch {}
    $('ttsChk').checked = !!sv.on;
    const save = () => { try { localStorage.md_tts = JSON.stringify({ on: $('ttsChk').checked, v: $('ttsVoice').value }); } catch {} };
    $('ttsChk').onchange = save; $('ttsVoice').onchange = save;
    $('ttsPlay').onclick = () => previewTts([opt('text.title').trim(), opt('text.text').trim()].filter(Boolean).join('. '), $('ttsVoice').value, $('ttsPlay'));
    if (canSet()) {
      const set = body => api('/api/tts/settings', { json: body }).then(loadTts).catch(e => toast(e.message, true));
      $('ttsDefVoice').onchange = () => set({ voice: $('ttsDefVoice').value });
      $('ttsDefPlay').onclick = () => previewTts('Привіт! Так звучатиме озвучка на стрімі.', $('ttsDefVoice').value, $('ttsDefPlay'));
      $('ttsRate').onclick = e => { const b = e.target.closest('button'); if (b) set({ rate: b.dataset.v }); };
      $('ttsChatDrop').onchange = e => set({ chatDrop: e.target.checked });
      $('ttsModChat').onchange = e => set({ modChat: e.target.checked });
    }
    loadTts().then(() => { voiceOptions($('ttsVoice'), sv.v || (ttsInfo && ttsInfo.settings.voice)); });
  }
  let ttsPoll = null;
  function drawTts() {
    const ok = ttsInfo && ttsInfo.voices && ttsInfo.voices.length;
    $('ttsRow').hidden = !ok;
    if (!ttsInfo || !canSet()) return;
    const S = ttsInfo.settings;
    voiceOptions($('ttsDefVoice'), S.voice);
    $$('#ttsRate button').forEach(b => b.classList.toggle('on', b.dataset.v === S.rate));
    $('ttsChatDrop').checked = S.chatDrop; $('ttsModChat').checked = S.modChat;
    const I = ttsInfo.install, box = $('ttsEng');
    const edge = !ttsInfo.edge ? '⚠️ модуль Edge ще не встановлено (онови програму)' : ttsInfo.edgeOk ? '✅ працюють (потрібен інтернет)' : '⚠️ зараз не відповідають, тимчасово говорить Piper';
    let piper;
    if (ttsInfo.piper) piper = '✅ встановлено: Тетяна, Микита, Лада. Підхоплюють самі, якщо Edge не відповідає';
    else if (I.state === 'running') piper = `⏳ встановлюю (${I.step || ''})… <progress max="100" value="${I.progress}"></progress>`;
    else piper = (I.state === 'error' ? `⚠️ Не вдалося: ${esc(I.error)}<br>` : '') + 'не встановлено. Голос гірший, зате працює без інтернету й не залежить від Microsoft<br><button class="btn" type="button" id="piperInst">⬇️ Встановити запасний голос (~100 МБ)</button>';
    box.innerHTML = `<div><b>🎙 Остап і Поліна (Edge)</b> — ${edge}</div><div style="margin-top:6px"><b>💾 Запасний Piper (офлайн)</b> — ${piper}</div>`;
    const ib = $('piperInst');
    if (ib) ib.onclick = () => api('/api/tts/install-piper', { method: 'POST' }).then(() => { toast('⬇️ Завантажую Piper…'); loadTts(); }).catch(e => toast(e.message, true));
    clearTimeout(ttsPoll);
    if (I.state === 'running') ttsPoll = setTimeout(loadTts, 1500);
  }

  // ═════ ✏️ малювання на екрані ═════
  const dSent = new Map();          // малюнки, що зараз на стрімі (від усіх)
  let dDraft = [];                  // чернетка (режим «не наживо»)
  const dMine = [];                 // id моїх надісланих — для «Скасувати» в режимі наживо
  let dTool = 'pen', dColor = '', dW = 9, dCur = null, dRaf = 0, drawOn = false;
  const DCOLORS = ['#ffc531', '#ff3b5c', '#22c55e', '#38bdf8', '#a78bfa', '#ffffff', '#111111'];
  const dSave = () => { try { localStorage.md_draw = JSON.stringify({ t: dTool, c: dColor, w: dW, ttl: $('dTtl').value, live: $('dLive').checked, pl: $('dPlayer').checked }); } catch {} };
  function initDraw() {
    let sv = {}; try { sv = JSON.parse(localStorage.md_draw || '{}'); } catch {}
    const myCol = () => (cfg.myColor && (cfg.myColor.color || cfg.myColor.twitchColor)) || '#ffc531';
    dTool = sv.t || 'pen'; dColor = sv.c || myCol(); dW = +sv.w || 9;
    $('dTtl').value = sv.ttl != null ? String(sv.ttl) : '10';
    $('dLive').checked = sv.live !== false; $('dPlayer').checked = sv.pl !== false;
    const cols = $('dColors');
    cols.innerHTML = [...new Set([myCol(), ...DCOLORS])].map(c => `<button type="button" data-c="${c}" style="background:${c}" title="${c}"></button>`).join('') + '<input type="color" id="dColCustom" title="Свій колір">';
    $('dColCustom').value = dColor;
    const markColor = () => $$('#dColors button').forEach(b => b.classList.toggle('on', b.dataset.c === dColor));
    cols.onclick = e => { const b = e.target.closest('button'); if (!b) return; dColor = b.dataset.c; $('dColCustom').value = dColor; markColor(); dSave(); };
    $('dColCustom').oninput = e => { dColor = e.target.value; markColor(); dSave(); };
    markColor();
    const setTool = t => { dTool = t; $$('#dTools button').forEach(b => b.classList.toggle('on', b.dataset.v === t)); $$('#dBar [data-dt]').forEach(b => b.classList.toggle('on', b.dataset.dt === t)); dSave(); };
    $('dTools').onclick = e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.v); };
    $('dBar').addEventListener('click', e => { const b = e.target.closest('[data-dt]'); if (b) setTool(b.dataset.dt); });
    setTool(dTool);
    $$('#dWidth button').forEach(b => b.classList.toggle('on', +b.dataset.v === dW));
    $('dWidth').onclick = e => { const b = e.target.closest('button'); if (!b) return; dW = +b.dataset.v; $$('#dWidth button').forEach(x => x.classList.toggle('on', x === b)); dSave(); };
    $('dTtl').onchange = dSave;
    $('dLive').onchange = () => { dSave(); if ($('dLive').checked && dDraft.length) sendDraft(); updatePreview(); dHint(); };
    $('dPlayer').onchange = () => { dSave(); setPlayer(); };
    $('dUndo').onclick = $('dbUndo').onclick = undoDraw;
    $('dWipeMine').onclick = () => { dDraft = []; drawDraft(); api('/api/draw/clear', { json: { ...rehF() } }).then(r => toast(r.removed ? `🧽 Стерто: ${r.removed}` : 'Твоїх малюнків немає')).catch(e => toast(e.message, true)); updatePreview(); };
    if (canSet()) { $('dWipeAll').hidden = false; $('dWipeAll').onclick = () => api('/api/draw/clear', { json: { all: true } }).then(r => toast(`🧹 Стерто всі малюнки (${r.removed})`)).catch(e => toast(e.message, true)); }
    $('dFull').onclick = $('dbFull').onclick = () => toggleFull();
    $('dbSend').onclick = () => sendDraft();
    $('dWatch').onclick = () => setTap(!$('screen').classList.contains('tap'));
    $('dBgOff').onclick = () => setDrawBg('');
    $('dShot').onclick = drawShot;
    $('dbShot').onclick = () => ($('drawBg').hidden ? drawShot() : setDrawBg(''));
    document.addEventListener('keydown', e => {
      if (!drawOn) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea')) { e.preventDefault(); undoDraw(); }
      if (e.key === 'Escape' && $('screen').classList.contains('dfull')) toggleFull(false);
    });
    const surf = $('drawSurf');
    surf.addEventListener('pointerdown', dDown);
    surf.addEventListener('pointermove', dMove);
    surf.addEventListener('pointerup', dUp);
    surf.addEventListener('pointercancel', () => { dCur = null; $('dTemp').innerHTML = ''; });
  }
  function setDrawMode(on) {
    drawOn = on;
    const scr = $('screen');
    scr.classList.toggle('drawing', on);
    $('drawSurf').toggleAttribute('hidden', !on); $('dBar').hidden = !on;   // у <svg> немає властивості hidden — тільки атрибут
    $('pvStage').hidden = on;
    if (on) { $('pvEmpty').hidden = true; if (pvHandle) { pvHandle.destroy(); pvHandle = null; pvKey = ''; } placeEditor(); }
    $('privOpt').hidden = on;
    if (me.role === 'broadcaster') $('nowOpt').hidden = on;
    scr.querySelector('.lbl-live').textContent = on ? 'МАЛЮВАННЯ' : ($('privChk').checked ? 'ТІЛЬКИ СТРІМЕРУ' : 'LIVE');
    if (!on && scr.classList.contains('dfull')) toggleFull(false);
    setPlayer(); drawSentLayer(); drawDraft(); dHint();
  }
  function setPlayer() {
    const bg = !$('drawBg').hidden && !!$('drawBg').getAttribute('src');
    $('drawBg').style.display = drawOn ? '' : 'none';
    const live = drawOn && !bg && $('dPlayer').checked, useFeed = live && !!(st && st.canSnap);
    feedOn = useFeed; $('dFeed').hidden = !useFeed;
    if (useFeed) runFeed(); else if (feedUrl) { URL.revokeObjectURL(feedUrl); feedUrl = ''; $('dFeed').removeAttribute('src'); }
    const f = $('twPlayer'), want = live && !useFeed && cfg.channel;
    f.hidden = !want;
    const src = want ? `https://player.twitch.tv/?channel=${encodeURIComponent(cfg.channel)}&parent=${encodeURIComponent(location.hostname)}&muted=true&autoplay=true&controls=false` : '';
    if (want && f.getAttribute('src') !== src) f.src = src;
    if (!want && f.getAttribute('src')) f.removeAttribute('src');
    $('dWatch').hidden = !want; if (!want) setTap(false);
  }
  // ▶ телефон не запускає плеєр Twitch сам: на час пускаємо дотик крізь шар малювання в плеєр
  function setTap(on) {
    $('screen').classList.toggle('tap', on);
    $('dWatch').textContent = tr(on ? '✏️ Назад до малювання' : '▶ Увімкнути трансляцію');
  }
  function dHint() {
    const h = $('dHint');
    h.hidden = !drawOn;
    h.textContent = $('dLive').checked ? `⚡ ${tr('Наживо: зникне через')} ${$('dTtl').value === '0' ? tr('— (поки не зітруть)') : $('dTtl').value + ' ' + tr('с')}` : tr('📝 Чернетка: натисни «Показати малюнок»');
    $('dbSend').hidden = $('dLive').checked;
  }
  function toggleFull(force) {
    const scr = $('screen'), on = force != null ? force : !scr.classList.contains('dfull');
    scr.classList.toggle('dfull', on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
    $('dbFull').textContent = on ? '✕' : '⛶';
    // на телефоні — повернути горизонтально, якщо браузер дозволяє
    if (on && screen.orientation && screen.orientation.lock && matchMedia('(pointer: coarse)').matches) screen.orientation.lock('landscape').catch(() => {});
    if (!on && screen.orientation && screen.orientation.unlock) try { screen.orientation.unlock(); } catch {}
  }
  function dPt(e) {
    const svg = $('drawSurf'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return [Math.round(Math.min(1920, Math.max(0, q.x))), Math.round(Math.min(1080, Math.max(0, q.y)))];
  }
  function dDown(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    const p = dPt(e);
    if (dTool === 'text') {
      const txt = (prompt('Текст підпису (до 80 символів):') || '').trim().slice(0, 80);
      if (txt) dCommit({ t: 'text', c: dColor, s: Math.round(dW * 4.5 + 22), a: p, txt });
      return;
    }
    $('drawSurf').setPointerCapture(e.pointerId);
    dCur = dTool === 'pen' || dTool === 'hl' ? { t: dTool, c: dColor, w: dW, p: [p] } : { t: dTool, c: dColor, w: dW, a: p, b: p };
    dTempDraw();
  }
  function dMove(e) {
    if (!dCur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) {
      const p = dPt(ev);
      if (dCur.p) { const l = dCur.p[dCur.p.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 4) dCur.p.push(p); }
      else dCur.b = p;
    }
    if (!dRaf) dRaf = requestAnimationFrame(() => { dRaf = 0; dTempDraw(); });
  }
  function dUp() {
    if (!dCur) return;
    const s = dCur; dCur = null; $('dTemp').innerHTML = '';
    if (s.p) { if (s.p.length > 700) s.p = s.p.filter((_, i) => i % Math.ceil(s.p.length / 700) === 0 || i === s.p.length - 1); }
    else if (Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 12) return;   // випадковий клік
    dCommit(s);
  }
  function dTempDraw() { const g = $('dTemp'); g.innerHTML = ''; if (dCur) g.appendChild(MDDraw.shapeEl(dCur, false)); }
  function dCommit(s) {
    if ($('dLive').checked) {
      // показуємо одразу локально (напівпрозоро), поки сервер не підтвердить
      const tmp = MDDraw.shapeEl(s, false); tmp.setAttribute('opacity', '.55'); $('dDraft').appendChild(tmp);
      api('/api/draw', { json: { shapes: [s], ttl: +$('dTtl').value, ...rehF() } })
        .then(r => { dMine.push(r.id); })
        .catch(e => toast(e.message, true))
        .finally(() => tmp.remove());
    } else { dDraft.push(s); drawDraft(); updatePreview(); }
  }
  function sendDraft() {
    if (!dDraft.length) return;
    const shapes = dDraft.slice();
    $('sendBtn').disabled = true;
    api('/api/draw', { json: { shapes, ttl: +$('dTtl').value, ...rehF() } })
      .then(r => { dMine.push(r.id); dDraft = []; drawDraft(); toast('✏️ Малюнок на стрімі!'); })
      .catch(e => toast(e.message, true))
      .finally(() => updatePreview());
  }
  function undoDraw() {
    if (!$('dLive').checked && dDraft.length) { dDraft.pop(); drawDraft(); updatePreview(); return; }
    // наживо: прибрати з екрана мій останній малюнок, що ще висить
    while (dMine.length && !dSent.has(dMine[dMine.length - 1])) dMine.pop();
    const id = dMine.pop();
    if (!id) return toast('Нічого скасовувати');
    api(`/api/draw/${id}/delete`, { method: 'POST' }).catch(e => toast(e.message, true));
  }
  function drawDraft() { const g = $('dDraft'); g.innerHTML = ''; for (const s of dDraft) g.appendChild(MDDraw.shapeEl(s, false)); }
  function drawSentLayer() {
    const g = $('dSent'); if (!g) return; g.innerHTML = '';
    for (const d of dSent.values()) { const el = MDDraw.groupEl(d.shapes, false); el.setAttribute('opacity', d.by.login === me.login ? '1' : '.85'); g.appendChild(el); }
  }

