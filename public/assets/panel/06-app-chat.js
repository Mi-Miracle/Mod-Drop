// Панель Mod Drop — частина «06-app-chat». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ 📱 застосунок (PWA): встановлення, сповіщення, «Поділитися» ═════
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let installEvt = null, swReg = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; drawInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; toast('📲 Mod Drop встановлено'); drawInstall(); });
  function drawInstall() {
    const t = $('instTxt'), b = $('instBtn');
    b.hidden = !installEvt;
    if (isStandalone()) t.innerHTML = '<b>Встановлено ✓</b>Ти в застосунку Mod Drop';
    else if (installEvt) t.innerHTML = '<b>Встанови Mod Drop</b>Іконка на екрані, повний екран, сповіщення';
    else if (isIOS) t.innerHTML = '<b>Встанови на iPhone</b>У Safari: <span class="ios-share">⬆︎ Поділитися</span> → «На початковий екран». Сповіщення на iPhone працюють лише зі встановленого.';
    else t.innerHTML = '<b>Встанови Mod Drop</b>Меню браузера ⋮ → «Встановити застосунок» або «Додати на головний екран»';
  }
  async function initApp() {
    drawInstall();
    $('instBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; drawInstall(); };
    if (me.role === 'broadcaster') $('pOtherDesc').textContent = 'Нові дропи від модерів (і «тільки тобі»), дропи з чату';
    else $('pOtherDesc').textContent = 'Твій дроп на екрані, пауза, стрімер вимкнув / увімкнув прийом';
    navigator.serviceWorker?.addEventListener('message', e => { if (e.data && e.data.md === 'goto' && e.data.hash === '#chat') $('chatTop').click(); });
    if (location.hash === '#chat') setTimeout(() => $('chatTop').click(), 600);
    if ('serviceWorker' in navigator && isSecureContext) {
      try { swReg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); } catch (e) { console.warn('sw', e); }
    }
    consumeShare();
    initNoteLog();
    await drawPush();
    $('pChat').onchange = () => setPush();
    $('pOther').onchange = () => setPush();
    $('pAlarm').onchange = () => setPush();
    $('pTest').onclick = async () => {
      const sub = await currentSub();
      if (!sub) return toast('Спершу увімкни сповіщення', true);
      api('/api/push/test', { json: { endpoint: sub.endpoint } }).then(() => toast('🔔 Надіслано. Якщо панель відкрита на цьому пристрої, згорни її, щоб побачити')).catch(e => toast(e.message, true));
    };
  }
  // ═════ 🗒 журнал сповіщень: усе, що летить пушем, видно й тут (і на ПК без пушів) ═════
  const NL = { items: [], f: '', seen: 0, loaded: false };
  try { NL.seen = Number(localStorage.getItem('md-nlog-seen')) || 0; } catch {}
  const nlTime = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return new Date().toDateString() === d.toDateString() ? `${z(d.getHours())}:${z(d.getMinutes())}` : `${z(d.getDate())}.${z(d.getMonth() + 1)}`; };
  function initNoteLog() {
    if (!$('nlog')) return;
    for (const b of $('nlogF').querySelectorAll('button')) b.onclick = () => { NL.f = b.dataset.v; for (const x of $('nlogF').querySelectorAll('button')) x.classList.toggle('on', x === b); drawNoteLog(); };
    $('nlogClear').onclick = () => { if (confirm(tr('Очистити журнал сповіщень?'))) api('/api/notelog/clear', { json: {} }).catch(e => toast(e.message, true)); };
    // прочитане: коли журнал реально перед очима
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { NL.inView = es.some(x => x.isIntersecting); nlSeenSoon(); }, { threshold: 0.4 }).observe($('nlogList'));
    document.addEventListener('visibilitychange', nlSeenSoon);
    api('/api/notelog').then(r => { NL.items = r.items || []; NL.loaded = true; drawNoteLog(); }).catch(() => {});
  }
  let nlSeenT = null;
  function nlSeenSoon() {
    clearTimeout(nlSeenT);
    if (!NL.inView || document.visibilityState !== 'visible' || !NL.items.length) return;
    nlSeenT = setTimeout(() => { const last = NL.items[NL.items.length - 1].at; if (last <= NL.seen) return; NL.seen = last; try { localStorage.setItem('md-nlog-seen', String(last)); } catch {} drawNoteLog(); }, 2500);
  }
  function onNoteLog(d) {
    if (d.clear) NL.items = [];
    if (d.add) { NL.items.push(d.add); if (NL.items.length > 500) NL.items.splice(0, NL.items.length - 500); }
    drawNoteLog(); nlSeenSoon();
  }
  function drawNoteLog() {
    const L = $('nlogList'); if (!L) return;
    const unread = NL.items.filter(x => x.at > NL.seen).length;
    $('nlogNew').hidden = !unread; $('nlogNew').textContent = unread > 99 ? '99+' : unread + ' ' + tr('нових');
    $('nlogClear').hidden = !NL.items.length;
    const list = NL.items.filter(x => !NL.f || x.cat === NL.f).slice(-200).reverse();
    $('nlogEmpty').hidden = list.length > 0;
    L.textContent = '';
    for (const x of list) {
      const li = document.createElement('li');
      li.className = x.cat + (x.at > NL.seen ? ' unread' : '') + (x.url && x.url.includes('#chat') ? ' go' : '');
      const tm = document.createElement('div'); tm.className = 'tm'; tm.textContent = nlTime(x.at); tm.title = new Date(x.at).toLocaleString();
      const tx = document.createElement('div'); tx.className = 'tx';
      const b = document.createElement('b'); b.textContent = x.title; tx.appendChild(b);
      if (x.body) { const s = document.createElement('span'); s.textContent = x.body; tx.appendChild(s); }
      li.append(tm, tx);
      if (x.url && x.url.includes('#chat')) li.onclick = () => $('chatTop').click();
      L.appendChild(li);
    }
  }
  const pushSupported = () => !!(swReg && 'PushManager' in window && 'Notification' in window);
  const currentSub = async () => (swReg ? swReg.pushManager.getSubscription() : null);
  function pStat(txt, cls) { $('pStat').textContent = txt; $('pStat').className = 'pstat' + (cls ? ' ' + cls : ''); }
  async function drawPush() {
    const off = why => { $('pChat').checked = $('pOther').checked = $('pAlarm').checked = false; $('pChat').disabled = $('pOther').disabled = $('pAlarm').disabled = true; $('pTest').hidden = true; pStat(why, 'err'); };
    if (!isSecureContext) return off('Сповіщення працюють лише через https-посилання панелі');
    if (!pushSupported()) return off(isIOS && !isStandalone() ? 'На iPhone спершу встанови Mod Drop на початковий екран (див. вище) і відкрий звідти' : 'Цей браузер не підтримує сповіщення');
    if (Notification.permission === 'denied') return off('Сповіщення заборонені для цього сайту. Дозволь їх у налаштуваннях браузера / телефону');
    await healPush();
    const sub = await currentSub();
    let info = { available: false };
    try { info = await api('/api/push' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : '')); } catch {}
    if (!info.available) return off('Сповіщення ще не готові: онови програму на ПК стрімера');
    $('pChat').disabled = $('pOther').disabled = $('pAlarm').disabled = false;
    const prefs = sub && info.prefs ? info.prefs : null;
    $('pChat').checked = !!(prefs && prefs.chat); $('pOther').checked = !!(prefs && prefs.other); $('pAlarm').checked = !!(prefs && prefs.alarm);
    $('pTest').hidden = !prefs;
    if (prefs) { try { localStorage.setItem('md-push', JSON.stringify(prefs)); } catch {} }
    pStat(prefs ? '✅ Цей пристрій отримує сповіщення' : 'Увімкни, що хочеш отримувати на цей пристрій', prefs ? 'ok' : '');
    $('appBox')._key = info.publicKey;
  }
  // 🔁 самовідновлення: якщо браузер «загубив» підписку, сервер її викинув або змінився ключ — тихо підписуємось знову з тими ж галочками
  const bytesToB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let healing = null;
  function healPush() {
    if (healing) return healing;
    healing = (async () => {
      let wanted = null; try { wanted = JSON.parse(localStorage.getItem('md-push') || 'null'); } catch {}
      if (!wanted || !(wanted.chat || wanted.other || wanted.alarm) || !pushSupported() || Notification.permission !== 'granted') return;
      let sub = await currentSub();
      const info = await api('/api/push' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : ''));
      if (!info.available || !info.publicKey) return;
      const key = sub && sub.options && sub.options.applicationServerKey;
      if (sub && key && bytesToB64(key) !== info.publicKey) { await sub.unsubscribe().catch(() => {}); sub = null; }
      if (sub && info.prefs) return;   // усе гаразд
      if (!sub) sub = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(info.publicKey) });
      await api('/api/push/subscribe', { json: { sub: sub.toJSON(), prefs: wanted, ua: navigator.userAgent.slice(0, 80) } });
      console.info('🔔 підписку на сповіщення відновлено');
    })().catch(() => {}).finally(() => { setTimeout(() => { healing = null; }, 30000); });
    return healing;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && swReg) healPush(); });
  function b64ToBytes(s) { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); }
  async function setPush() {
    const prefs = { chat: $('pChat').checked, other: $('pOther').checked, alarm: $('pAlarm').checked };
    $('pChat').disabled = $('pOther').disabled = $('pAlarm').disabled = true;
    try {
      let sub = await currentSub();
      if (!prefs.chat && !prefs.other && !prefs.alarm) {
        if (sub) { await api('/api/push/unsubscribe', { json: { endpoint: sub.endpoint } }); await sub.unsubscribe().catch(() => {}); }
        try { localStorage.removeItem('md-push'); } catch {}
        toast('🔕 Сповіщення на цьому пристрої вимкнено');
      } else {
        if (Notification.permission !== 'granted') {
          const p = await Notification.requestPermission();
          if (p !== 'granted') throw new Error('Без дозволу на сповіщення нічого не вийде');
        }
        if (!sub) sub = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes($('appBox')._key) });
        await api('/api/push/subscribe', { json: { sub: sub.toJSON(), prefs, ua: navigator.userAgent.slice(0, 80) } });
        try { localStorage.setItem('md-push', JSON.stringify(prefs)); } catch {}
        toast('🔔 Збережено');
      }
    } catch (e) { toast(e.message || 'Не вдалося', true); }
    $('pChat').disabled = $('pOther').disabled = $('pAlarm').disabled = false;
    drawPush();
  }
  // «Поділитися → Mod Drop» з інших застосунків (Android): service worker поклав це в кеш
  async function consumeShare() {
    if (!('caches' in window)) return;
    try {
      const c = await caches.open('md-share');
      const mr = await c.match('/__share/meta'); if (!mr) return;
      const meta = await mr.json();
      await c.delete('/__share/meta');
      if (location.search.includes('share=1')) history.replaceState(null, '', '/');
      if (Date.now() - meta.at > 30 * 60 * 1000) return;   // старе — ігноруємо
      if (meta.file) {
        const fr = await c.match('/__share/file'); await c.delete('/__share/file');
        if (fr) { const blob = await fr.blob(); pickAny(new File([blob], meta.file.name, { type: meta.file.type || blob.type })); toast('📥 Отримано з «Поділитися» — дивись передпоказ'); return; }
      }
      const url = (String(meta.url || '').match(/https?:\/\/\S+/) || String(meta.text || '').match(/https?:\/\/\S+/) || [])[0];
      if (url) { dropUrl(url); return; }
      const txt = [meta.title, meta.text].filter(Boolean).join('\n').trim();
      if (txt) { setType('text'); const ta = document.querySelector('[data-opt="text.text"]'); ta.value = txt.slice(0, 2000); ta.dispatchEvent(new Event('input')); toast('📥 Текст вставлено'); }
    } catch (e) { console.warn('share', e); }
  }

  // ═════ 🔒 тільки для стрімера ═════
  function initPrivOpt() {
    const chk = $('privChk');
    chk.onchange = () => {
      $('privOpt').classList.toggle('on', chk.checked);
      $('screen').classList.toggle('priv', chk.checked);
      $('screen').querySelector('.lbl-live').textContent = chk.checked ? 'ТІЛЬКИ СТРІМЕРУ' : 'LIVE';
      updateSend();
    };
  }
  function initPrivateView() {
    const key = new URL(cfg.urls.overlayLocal).searchParams.get('key');
    $('privUrl').value = cfg.urls.overlayLocal.replace('/overlay?', '/private?');
    $('privFrame').src = '/private?embed=1&key=' + encodeURIComponent(key);
    window.addEventListener('message', e => {
      if (e.origin !== location.origin || !e.data || !e.data.md) return;
      if (e.data.md === 'height') $('privFrame').style.height = Math.min(900, Math.max(160, e.data.h)) + 'px';
      if (e.data.md === 'privfeed') $('privBox').hidden = false;
      if (e.data.md === 'private') { $('privBox').hidden = false; if (e.data.id !== 'ptt') toast('🔒 Модер надіслав щось тільки тобі'); }
    });
  }

  // ═════ 🎙 голосове повідомлення ═════
  function initVoice() {
    const btn = $('recBtn');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { $('recRow').hidden = true; return; }
    let rec = null, stream = null, t0 = 0, tick = null, actx = null, raf = 0;
    const MAX = 120;   // секунд
    const stopAll = () => { clearInterval(tick); cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (actx) actx.close().catch(() => {}); actx = null;
      btn.classList.remove('on'); btn.innerHTML = '🎙 Записати голосове'; $('recMeter').hidden = true; };
    btn.onclick = async () => {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { return toast(location.protocol === 'https:' || location.hostname === 'localhost' ? 'Дозволь браузеру доступ до мікрофона (значок 🔒 в адресному рядку)' : 'Мікрофон працює лише через https-посилання панелі', true); }
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m)) || '';
      const chunks = [];
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 96000 } : undefined);
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        const secs = Math.round((Date.now() - t0) / 1000);
        stopAll();
        if (secs < 1) return toast('Затримай довше: запис занадто короткий', true);
        const type = (rec.mimeType || mime || 'audio/webm').split(';')[0];
        const ext = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : 'webm';
        const file = new File(chunks, `Голосове.${ext}`, { type }); file._voice = true;
        setFile('audio', file);
        const ti = document.querySelector('[data-opt="audio.title"]');
        ti.value = filled.title = `🎙 Голосове від ${me.name}`;
        document.querySelector('[data-opt="audio.artist"]').value = filled.artist = '';
        $('recTime').textContent = `записано ${secs} с · послухай у передпоказі`;
        schedule(true);
        toast('🎙 Записано! Перевір у передпоказі й надсилай');
      };
      // рівень гучності, щоб було видно, що мікрофон чує
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        const an = actx.createAnalyser(); an.fftSize = 512; actx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const draw = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); $('recMeter').firstChild.style.width = Math.min(100, m / 128 * 180) + '%'; raf = requestAnimationFrame(draw); };
        $('recMeter').hidden = false; draw();
      } catch {}
      rec.start(250); t0 = Date.now();
      btn.classList.add('on'); btn.innerHTML = '<span class="rec-dot"></span> ⏹ Зупинити запис';
      tick = setInterval(() => {
        const s = Math.round((Date.now() - t0) / 1000);
        $('recTime').textContent = `🔴 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} / 2:00`;
        if (s >= MAX && rec.state === 'recording') rec.stop();
      }, 250);
    };
  }

  // ═════ 🤫 чат модерів ═════
  let chatMsgs = [], chatUnread = 0;
  function initModChat() {
    const ta = $('mtext');
    $('mform').onsubmit = e => {
      e.preventDefault();
      const text = ta.value.trim(); if (!text) return;
      if (e2eOn() && !e2eReady()) { e2eDraw(); return toast('🔒 Спершу додай ключ модерів', true); }
      ta.disabled = true;
      (e2eOn() ? E2E.enc(cfg.e2e.kid, text).then(enc => api('/api/modchat', { json: { enc } })) : api('/api/modchat', { json: { text } })).then(() => { ta.value = ''; ta.style.height = ''; }).catch(er => toast(er.message, true)).finally(() => { ta.disabled = false; ta.focus(); });
    };
    initE2eBar();
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.stopPropagation(); $('mform').requestSubmit(); } });
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight + 2) + 'px'; });
    $('chatTop').onclick = () => { toDrops(); $('chatBox').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => ta.focus(), 400); };
    if (canSet()) { $('chatClear').hidden = false; $('chatClear').onclick = () => confirm('Очистити весь чат модерів?') && api('/api/modchat/clear', { method: 'POST' }).catch(er => toast(er.message, true)); }
    // непрочитане скидається, коли чат видно
    new IntersectionObserver(es => { if (es[0].isIntersecting && !document.hidden) setUnread(0); }, { threshold: .4 }).observe($('mchat'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && chatVisible()) setUnread(0); });
  }
  const chatVisible = () => { const r = $('mchat').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  function setUnread(n) {
    chatUnread = n;
    $('chatUnread').innerHTML = n ? `<span class="unread">${n > 99 ? '99+' : n}</span>` : '';
    $('chatTopN').innerHTML = n ? `<span class="unread">${n > 99 ? '99+' : n}</span>` : '';
  }
  async function onModChat(d) {
    if (d.e2e) { cfg.e2e = d.e2e; e2eDraw(); if (typeof secS !== 'undefined' && secS) loadSec(); }
    if (d.messages || d.add) await e2eDecryptAll(d.messages || [d.add]);
    const box = $('mchat');
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    if (d.messages) chatMsgs = d.messages;
    if (d.add) {
      chatMsgs.push(d.add);
      if (d.add.by.login !== me.login) {
        if (document.hidden || !chatVisible()) setUnread(chatUnread + 1);
        if (document.hidden || !chatVisible()) toast(`💬 ${d.add.by.name}: ${msgText(d.add).slice(0, 80)}`);
      }
    }
    if (d.remove) chatMsgs = chatMsgs.filter(m => m.id !== d.remove);
    if (d.upd) chatMsgs = chatMsgs.map(m => (m.id === d.upd.id ? d.upd : m));
    drawChat();
    if (atBottom || (d.add && d.add.by.login === me.login) || d.messages) box.scrollTop = box.scrollHeight;
  }
  function linkify(el, text) {
    const re = /https?:\/\/[^\s<]+/g; let last = 0, m;
    while ((m = re.exec(text))) {
      el.append(text.slice(last, m.index));
      const a = document.createElement('a'); a.href = m[0]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = m[0]; el.appendChild(a);
      last = m.index + m[0].length;
    }
    el.append(text.slice(last));
  }
  function drawChat() {
    const box = $('mchat'); box.innerHTML = '';
    if (!chatMsgs.length) { box.innerHTML = '<div class="dim" style="padding:10px 4px;font-size:13px">Поки тихо. Тут можна домовитися між собою, глядачі цього не бачать.</div>'; return; }
    let prev = null;
    for (const m of chatMsgs) {
      const cont = prev && prev.by.login === m.by.login && m.at - prev.at < 3 * 60 * 1000;
      const d = document.createElement('div'); d.className = 'mmsg' + (cont ? ' cont' : '');
      const av = m.by.avatar ? Object.assign(document.createElement('img'), { className: 'mav', src: m.by.avatar, alt: '' }) : Object.assign(document.createElement('div'), { className: 'mav', textContent: (m.by.name || '?')[0].toUpperCase() });
      if (!m.by.avatar && m.by.color) av.style.background = m.by.color;
      const h = document.createElement('div'); h.className = 'mh';
      const nm = document.createElement('b'); nm.textContent = m.by.name + (m.by.role === 'broadcaster' ? ' 👑' : ''); if (m.by.color) nm.style.color = m.by.color;
      const tm = document.createElement('span'); tm.textContent = new Date(m.at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
      h.append(nm, tm);
      if (m.kind) d.classList.add('sys');
      const t = document.createElement('div'); t.className = 'mt'; linkify(t, msgText(m));
      if (m.enc) { d.classList.add('enc'); if (!decTxt.has(m.id)) t.classList.add('locked'); }
      if (m.audio) {   // 🎙 голосове: плеєр і (якщо розпізнано) текст під ним
        const au = document.createElement('audio'); au.className = 'maudio'; au.controls = true; au.preload = 'none'; au.src = m.audio;
        t.appendChild(au);
        const tr2 = document.createElement('div'); tr2.className = 'mtrans'; tr2.textContent = m.trans ? '📝 ' + m.trans : (m.dur ? `🎙 ${m.dur} с` : '');
        t.appendChild(tr2);
      }
      if (m.img) {
        const im = document.createElement('img'); im.className = 'mimg'; im.src = m.img; im.alt = 'скрін'; im.loading = 'lazy';
        im.onclick = () => window.open(m.img, '_blank');
        const act = document.createElement('div'); act.className = 'mimg-act';
        act.appendChild(btn('✏️ Малювати поверх', '', () => { toDrops(); setDrawBg(m.img); setType('draw'); $('screen').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 'Відкрити «Малювати» з цим кадром замість плеєра'));
        t.append(im, act);
      }
      if (me.role === 'broadcaster' || m.by.login === me.login) {
        const x = document.createElement('button'); x.className = 'mdel'; x.textContent = '✕'; x.title = 'Видалити';
        x.onclick = () => api('/api/modchat/' + m.id, { method: 'DELETE' }).catch(er => toast(er.message, true));
        t.appendChild(x);
      }
      d.append(av, h, t); box.appendChild(d);
      prev = m;
    }
  }

  // ═════ черга ═════
  function initQueueOwner() {
    $('qPause').hidden = false; $('qClear').hidden = false;
    $('qPause').onclick = () => api('/api/control/pause', { method: 'POST' }).catch(e => toast(e.message, true));
    $('qClear').onclick = () => st && st.queue.length && confirm(`Прибрати з черги все (${st.queue.length})?`) && api('/api/control/clear', { method: 'POST' }).catch(e => toast(e.message, true));
  }
  function renderQueue(s) {
    const q = s.queue || [], owner = canSet();
    $('qCount').textContent = q.length ? `чекає: ${q.length}` : '';
    $('qPaused').hidden = !s.queuePaused;
    $('qEmpty').hidden = !!q.length;
    if (owner) {
      $('qPause').textContent = s.queuePaused ? '▶ Продовжити' : '⏸ Пауза';
      $('qPause').classList.toggle('primary', s.queuePaused);
      $('qClear').disabled = !q.length;
    }
    const ul = $('qList'); ul.innerHTML = '';
    q.forEach((it, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="n">${i + 1}</span><div class="t"><div></div><div></div></div>`;
      li.querySelector('.t div').textContent = it.label;
      li.querySelector('.t div:last-child').append(whoEl(it.by), ` · ${tr(MDRender.TAGS[it.type])} · ${new Date(it.queuedAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`);
      const act = (txt, title, fn, cls) => { const b = btn(txt, 'icon ' + (cls || 'ghost'), fn, title); li.appendChild(b); return b; };
      if (owner) {
        act('▶', 'Показати зараз (замінить те, що на екрані)', () => api(`/api/queue/${it.qid}/now`, { method: 'POST' }).catch(e => toast(e.message, true)), 'sky');
        if (i > 0) act('↑', 'Вище в черзі', () => api(`/api/queue/${it.qid}/move`, { json: { delta: -1 } }).catch(e => toast(e.message, true)));
        if (i < q.length - 1) act('↓', 'Нижче в черзі', () => api(`/api/queue/${it.qid}/move`, { json: { delta: 1 } }).catch(e => toast(e.message, true)));
      }
      if (owner || it.by.login === me.login) act('✕', 'Прибрати з черги', () => api(`/api/queue/${it.qid}`, { method: 'DELETE' }).catch(e => toast(e.message, true)));
      ul.appendChild(li);
    });
  }

  // ═════ шаблони тексту ═════
  let tplSel = null;
  const tplOf = id => st && st.templates.find(t => t.id === id);
  const tplSelMatches = () => { const t = tplOf(tplSel); return t && opt('text.title').trim() === t.title && opt('text.text').trim() === (t.text || t.title); };
  function initTemplates() {
    $('tplSave').onclick = () => {
      const title = opt('text.title').trim().slice(0, 40), text = opt('text.text').trim();
      if (!title && !text) return toast('Спершу напиши заголовок або текст', true);
      api('/api/templates', { json: { title, text } }).then(r => toast(r.already ? 'Такий шаблон уже є' : '💾 Шаблон збережено')).catch(e => toast(e.message, true));
    };
  }
  function fillTemplate(t) {
    tplSel = t.id;
    document.querySelector('[data-opt="text.title"]').value = t.title;
    const ta = document.querySelector('[data-opt="text.text"]'); ta.value = t.text || t.title;
    $$('[data-count]')[0].textContent = ta.value.length;
    $$('#tpls .tpl').forEach(b => b.classList.toggle('sel', b.dataset.id === t.id));
    schedule(true);
  }
  function renderTemplates() {
    const box = $('tpls'); if (!box || !st) return;
    const key = JSON.stringify(st.templates) + tplSel;
    if (box._key === key) return; box._key = key;
    box.innerHTML = '';
    if (!st.templates.length) { box.innerHTML = '<span class="dim" style="font-size:12.5px">Поки немає. Напиши текст нижче й натисни «Зберегти як шаблон».</span>'; return; }
    for (const t of st.templates) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tpl' + (t.id === tplSel ? ' sel' : ''); b.dataset.id = t.id;
      b.title = (t.text || '') + (t.by ? `\n— додав ${t.by}` : '');
      b.append(t.title || (t.text || '').slice(0, 30));
      if (me.role === 'broadcaster' || (t.by && t.by === me.login)) {
        const x = document.createElement('span'); x.className = 'x'; x.textContent = '✕'; x.title = 'Видалити шаблон';
        x.onclick = e => { e.stopPropagation(); confirm(`Видалити шаблон «${t.title || t.text}»?`) && api('/api/templates/' + t.id, { method: 'DELETE' }).catch(er => toast(er.message, true)); };
        b.appendChild(x);
      }
      let clickT = null;
      b.onclick = () => { clearTimeout(clickT); clickT = setTimeout(() => fillTemplate(t), 220); };
      b.ondblclick = () => { clearTimeout(clickT); fillTemplate(t); updatePreview(); setTimeout(send, 30); };
      box.appendChild(b);
    }
  }

