  // ═════ 🔐 Безпека: друге підтвердження, пристрої, наскрізне шифрування чату модерів, сейф файлів ═════
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ub64u = s => { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)); };

  // 🔒 ключі модерів живуть лише в цьому браузері (localStorage), на сервер іде тільки відбиток (kid)
  const E2E = (() => {
    const LS = 'md_e2e_keys', te = new TextEncoder(), cache = new Map();
    const load = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { return {}; } };
    const save = o => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch {} };
    const ok = !!(window.crypto && crypto.subtle);
    async function kidOf(raw) { const h = await crypto.subtle.digest('SHA-256', te.encode('md-e2e-kid:' + raw)); return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join(''); }
    async function keyFor(kid) {
      if (cache.has(kid)) return cache.get(kid);
      const raw = load()[kid]; if (!raw) return null;
      const k = await crypto.subtle.importKey('raw', ub64u(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
      cache.set(kid, k); return k;
    }
    async function add(input) {
      if (!ok) throw new Error('Цей браузер не вміє шифрувати (потрібна адреса https)');
      const raw = String(input || '').trim().replace(/^.*#mk=/, '').replace(/[^A-Za-z0-9_-]/g, '');
      let bytes; try { bytes = ub64u(raw); } catch { bytes = []; }
      if (bytes.length !== 32) throw new Error('Це не ключ модерів');
      const kid = await kidOf(raw); const o = load(); o[kid] = raw; save(o);
      return kid;
    }
    const newKey = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
    async function enc(kid, text) {
      const k = await keyFor(kid); if (!k) throw new Error('🔒 Немає ключа модерів — встав його в чаті');
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('md-chat:' + kid) }, k, te.encode(JSON.stringify({ t: text })));
      return { kid, iv: b64u(iv), ct: b64u(ct) };
    }
    // null — немає ключа; undefined — ключ є, але шифр пошкоджено
    async function dec(e) {
      if (!ok || !e) return null;
      const k = await keyFor(e.kid); if (!k) return null;
      try {
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64u(e.iv), additionalData: te.encode('md-chat:' + e.kid) }, k, ub64u(e.ct));
        return String(JSON.parse(new TextDecoder().decode(pt)).t || '');
      } catch { return undefined; }
    }
    return { ok, add, newKey, kidOf, enc, dec, has: kid => !!load()[kid], raw: kid => load()[kid] || '' };
  })();
  // посилання з #mk=… — ключ зберігаємо й одразу прибираємо з адреси
  const mkFromHash = /#mk=([A-Za-z0-9_-]{40,50})/.exec(location.hash);
  if (mkFromHash) {
    history.replaceState(null, '', location.pathname + location.search);
    E2E.add(mkFromHash[1]).then(() => setTimeout(() => toast('🔒 Ключ модерів збережено в цьому браузері'), 600)).catch(e => setTimeout(() => toast(e.message, true), 600));
  }
  const e2eOn = () => !!(cfg && cfg.e2e && cfg.e2e.on);
  const e2eReady = () => e2eOn() && E2E.ok && E2E.has(cfg.e2e.kid);
  const decTxt = new Map();   // id повідомлення → розшифрований текст
  function e2eDraw() {
    const on = e2eOn();
    $('e2eBar').hidden = !on || e2eReady();
    $('chatSub').textContent = tr(on ? (e2eReady() ? '🔒 наскрізне шифрування' : '🔒 зашифровано') : 'глядачі не бачать');
    $('mtext').disabled = on && !e2eReady();
    $('mtext').placeholder = tr(on && !e2eReady() ? 'Спершу додай ключ модерів ↑' : 'Напиши модерам…');
  }
  async function e2eDecryptAll(list) {
    let changed = false;
    for (const m of list) {
      if (!m.enc || decTxt.has(m.id)) continue;
      const t = await E2E.dec(m.enc);
      if (t === null) continue;
      decTxt.set(m.id, t === undefined ? '⚠️ не вдалося розшифрувати' : t); changed = true;
    }
    return changed;
  }
  const msgText = m => (m.enc ? (decTxt.has(m.id) ? decTxt.get(m.id) : '🔒 ' + tr('зашифроване повідомлення (потрібен ключ модерів)')) : m.audio && !m.text ? '🎙 ' + tr('голосове') : m.text);
  function initE2eBar() {
    $('e2eForm').onsubmit = async e => {
      e.preventDefault();
      try {
        const kid = await E2E.add($('e2eKey').value);
        $('e2eKey').value = '';
        if (cfg.e2e && cfg.e2e.on && kid !== cfg.e2e.kid) toast('Ключ додано, але це не поточний ключ модерів — попроси в стрімера новий', true);
        else toast('🔒 Ключ додано — чат розшифровано');
        await e2eDecryptAll(chatMsgs); drawChat(); e2eDraw();
      } catch (er) { toast(er.message, true); }
    };
    e2eDraw();
  }

  // ═════ 🔐 екран другого підтвердження ═════
  const pkGet = o => ({ ...o, challenge: ub64u(o.challenge), allowCredentials: (o.allowCredentials || []).map(c => ({ ...c, id: ub64u(c.id) })) });
  const pkCreate = o => ({ ...o, challenge: ub64u(o.challenge), user: { ...o.user, id: ub64u(o.user.id) }, excludeCredentials: (o.excludeCredentials || []).map(c => ({ ...c, id: ub64u(c.id) })) });
  async function showTwofa() {
    const st = await (await fetch('/auth/2fa')).json().catch(() => ({}));
    if (!st.pending) return showLogin('Вхід застарів — увійди через Twitch ще раз');
    $('twofaView').hidden = false;
    $('tfName').textContent = '@' + st.name;
    if (st.mod) $('twofaView').querySelector('p').innerHTML = tr('Twitch упізнав') + ' <b>@' + String(st.name).replace(/[<>&]/g, '') + '</b>. ' + tr('Ти підключив(ла) автентифікатор, тож введи код з нього.');
    const err = m => { $('tfErr').hidden = !m; $('tfErr').textContent = tr(m || ''); };
    const done = () => location.replace('/');
    const restart = j => { if (j && j.restart) setTimeout(() => location.replace('/?err=' + encodeURIComponent(j.error)), 1200); };
    $('tfForm').hidden = !(st.totp || st.recovery);
    const pk = !!(st.passkey && window.PublicKeyCredential);
    $('tfPasskey').hidden = !pk;
    if (!pk && !st.totp && !st.recovery) err('Немає способу підтвердити вхід з цього пристрою — відкрий панель на своєму ПК');
    if (!$('tfForm').hidden) setTimeout(() => $('tfCode').focus(), 50);
    $('tfForm').onsubmit = async e => {
      e.preventDefault(); err('');
      const r = await fetch('/auth/2fa/code', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: $('tfCode').value }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { if (j.left != null && j.left < 3) alert(tr(`Резервний код використано. Лишилось: ${j.left}. Створи нові в «🔐 Безпека».`)); return done(); }
      $('tfCode').value = ''; err(j.error || 'Не вдалося'); restart(j);
    };
    $('tfPasskey').onclick = async () => {
      err('');
      try {
        const o = await (await fetch('/auth/2fa/passkey')).json();
        if (o.error) { err(o.error); return restart(o); }
        const c = await navigator.credentials.get({ publicKey: pkGet(o) });
        const body = { id: c.id, clientDataJSON: b64u(c.response.clientDataJSON), authenticatorData: b64u(c.response.authenticatorData), signature: b64u(c.response.signature) };
        const r = await fetch('/auth/2fa/passkey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) return done();
        err(j.error || 'Не вдалося'); restart(j);
      } catch (e) { err(e.name === 'NotAllowedError' ? 'Скасовано або час вийшов — спробуй ще раз' : e.message); }
    };
    $('tfCancel').onclick = async () => { await fetch('/auth/2fa/cancel', { method: 'POST' }); location.replace('/'); };
  }

  // ═════ ⚙️ вкладка «🔐 Безпека» ═════
  let secS = null;
  const fmtWhen = t => t ? new Date(t).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  function askCode(why) {
    if (!secS || secS.isLocal || (!secS.totp && !secS.passkeys.length)) return '';
    return prompt(tr(why + '\n\nВведи код з автентифікатора або резервний код:')) || null;
  }
  function showCodes(codes) {
    if (!codes || !codes.length) return;
    $('secCodes').hidden = false; $('secCodesTxt').textContent = codes.join('\n');
    $('secCodes').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function drawSec() {
    const S = secS; if (!S) return;
    const on = S.totp || S.passkeys.length;
    $('secTfaSub').textContent = tr(on ? '✅ увімкнено' : '⚠️ вимкнено — вистачає одного Twitch');
    $('secTotpSt').textContent = S.totp ? tr('✅ підключено ') + fmtWhen(S.totpAt) : '';
    $('secTotpOn').hidden = S.totp; $('secTotpOff').hidden = !S.totp;
    $('secRp').textContent = S.rpId || '—';
    $('secPkAdd').disabled = !S.passkeyHere || !window.PublicKeyCredential;
    $('secPkAdd').title = S.passkeyHere ? '' : tr('Відкрий панель через https-адресу тунелю або на цьому ПК');
    const pl = $('secPkList'); pl.innerHTML = '';
    for (const k of S.passkeys) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="n"></span><span class="m"></span>';
      li.querySelector('.n').textContent = '🔑 ' + k.name;
      li.querySelector('.m').textContent = `${k.rpId} · ${tr('додано')} ${fmtWhen(k.at)}${k.used ? ' · ' + tr('вхід') + ' ' + fmtWhen(k.used) : ''}${k.here ? '' : ' · ' + tr('для іншої адреси')}`;
      li.appendChild(btn('✕', 'ghost', async () => {
        if (!confirm(tr('Прибрати ключ «' + k.name + '»?'))) return;
        const code = askCode('Прибрати ключ доступу'); if (code === null) return;
        try { secS = (await api('/api/sec/passkey/remove', { json: { id: k.id, code } })).sec; drawSec(); } catch (e) { toast(e.message, true); }
      }, 'Прибрати'));
      pl.appendChild(li);
    }
    $('secRecTxt').textContent = on ? tr(`Лишилось кодів: ${S.recoveryLeft}`) + (S.recoveryLeft < 3 ? ' ⚠️' : '') : tr('Зʼявляться, коли увімкнеш друге підтвердження');
    $('secRecNew').disabled = !on;
    // пристрої
    $('secNotify').checked = S.notifyNew;
    $('secNotifyHint').textContent = tr(S.tgReady ? 'Місто, браузер і кнопка «Це не я → вийти скрізь». Приходить у твій чат з ботом (той, що для автобекапу)' : '⚠️ Спершу підключи бота в «✈️ Telegram» → «Автобекап» і натисни «Знайти мій чат»: сповіщення приходять туди');
    const dl = $('secDevList'); dl.innerHTML = '';
    for (const d of S.devices) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="n"></span><span class="m"></span>';
      li.querySelector('.n').textContent = (d.me ? '👉 ' : '') + d.ua + (d.me ? ' · ' + tr('цей пристрій') : '');
      li.querySelector('.m').textContent = [d.place, d.how, tr('перший вхід') + ' ' + fmtWhen(d.first), tr('останній') + ' ' + fmtWhen(d.last)].filter(Boolean).join(' · ');
      if (!d.me) li.appendChild(btn('✕', 'ghost', async () => { try { secS = (await api('/api/sec/devices/forget', { json: { id: d.id } })).sec; drawSec(); } catch (e) { toast(e.message, true); } }, 'Забути (наступного разу знову прийде сповіщення)'));
      dl.appendChild(li);
    }
    if (!S.devices.length) dl.innerHTML = '<li class="dim">' + tr('Ще нікого не запамʼятано') + '</li>';
    // шифрування чату
    const E = S.e2e;
    $('secE2eSub').textContent = tr(E.on ? '✅ увімкнено' : 'вимкнено');
    $('secE2eOff').hidden = E.on; $('secE2eKeyBox').hidden = !E.on;
    const raw = E.on ? E2E.raw(E.kid) : '';
    $('secE2eLink').value = raw ? `${cfg.urls ? cfg.urls.panel.replace(/\/$/, '') : location.origin}/#mk=${raw}` : '';
    $('secE2eNoKey').hidden = !E.on || !!raw; $('secE2eCopy').disabled = !raw;
    // файли
    $('secHours').innerHTML = S.fileHoursList.map(h => `<option value="${h}">${h < 24 ? h + ' год' : h / 24 + ' ' + (h === 24 ? 'доба' : 'доби/діб')}</option>`).join('');
    $('secHours').value = String(S.fileHours);
    $('secVaultSt').textContent = tr(S.vault ? '🗄 сейф увімкнено: файли на диску зашифровані' : 'сейф ще не готовий');
    drawModTfa(); drawSecExtra(); drawSecWatch(S);
    $('secSetupLink').innerHTML = S.isLocal ? ': <a href="/setup" target="_blank">відкрити</a>' : '';
  }
  async function loadSec() { try { secS = await api('/api/sec'); drawSec(); } catch (e) { toast(e.message, true); } }
  async function setE2e(on, rotate) {
    if (on) {
      if (!E2E.ok) return toast('Шифрування працює лише на https-адресі або на цьому ПК', true);
      const raw = E2E.newKey(), kid = await E2E.add(raw);
      const clearPlain = !secS.e2e.on && chatMsgs.some(m => !m.enc && !m.kind) && confirm(tr('Прибрати старі незашифровані повідомлення з чату модерів?'));
      secS = (await api('/api/sec/e2e', { json: { on: true, kid, clearPlain } })).sec;
      cfg.e2e = { on: true, kid };
      toast(rotate ? '🔄 Новий ключ модерів створено — надішли модерам нове посилання' : '🔒 Шифрування увімкнено — надішли модерам посилання з ключем');
    } else {
      secS = (await api('/api/sec/e2e', { json: { on: false } })).sec; cfg.e2e = { on: false, kid: secS.e2e.kid };
      toast('Шифрування чату вимкнено: нові повідомлення йдуть без шифру');
    }
    drawSec(); e2eDraw();
  }
  function initSec() {
    loadSec(); initModTfaCfg(); initSecExtra();
    $('secTotpOn').onclick = async () => {
      try {
        const r = await api('/api/sec/totp/begin', { method: 'POST' });
        $('secTotpSetup').hidden = false; $('secQr').innerHTML = r.svg; $('secTotpKey').textContent = r.secret; $('secTotpLink').href = r.uri;
        $('secTotpCopy').onclick = () => copy(r.secret.replace(/\s/g, ''));
        $('secTotpCode').value = ''; setTimeout(() => $('secTotpCode').focus(), 100);
      } catch (e) { toast(e.message, true); }
    };
    $('secTotpCancel').onclick = () => { $('secTotpSetup').hidden = true; $('secQr').innerHTML = ''; };
    $('secTotpForm').onsubmit = async e => {
      e.preventDefault();
      try {
        const r = await api('/api/sec/totp/confirm', { json: { code: $('secTotpCode').value } });
        $('secTotpSetup').hidden = true; $('secQr').innerHTML = '';
        secS = r.sec; drawSec(); showCodes(r.codes);
        toast('🔐 Автентифікатор підключено. Інші входи стрімера завершено');
      } catch (er) { toast(er.message, true); }
    };
    $('secTotpOff').onclick = async () => {
      if (!confirm(tr('Вимкнути вхід з кодом автентифікатора?'))) return;
      const code = askCode('Вимкнути автентифікатор'); if (code === null) return;
      try { secS = (await api('/api/sec/totp/off', { json: { code } })).sec; drawSec(); toast('Автентифікатор вимкнено'); } catch (er) { toast(er.message, true); }
    };
    $('secPkAdd').onclick = async () => {
      try {
        const o = await api('/api/sec/passkey/options');
        const c = await navigator.credentials.create({ publicKey: pkCreate(o) });
        const name = prompt(tr('Як назвати цей ключ?'), (/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : /Windows/.test(navigator.userAgent) ? 'Windows Hello' : 'Ключ')) || '';
        const r = await api('/api/sec/passkey/add', { json: { id: c.id, clientDataJSON: b64u(c.response.clientDataJSON), attestationObject: b64u(c.response.attestationObject), name } });
        secS = r.sec; drawSec(); showCodes(r.codes);
        toast('🔑 Ключ доступу додано');
      } catch (e) { toast(e.name === 'NotAllowedError' ? 'Скасовано' : e.name === 'InvalidStateError' ? 'Цей пристрій уже доданий' : e.message, true); }
    };
    $('secRecNew').onclick = async () => {
      if (!confirm(tr('Створити нові резервні коди? Старі перестануть працювати.'))) return;
      const code = askCode('Нові резервні коди'); if (code === null) return;
      try { const r = await api('/api/sec/recovery/new', { json: { code } }); secS = r.sec; drawSec(); showCodes(r.codes); } catch (e) { toast(e.message, true); }
    };
    $('secCodesCopy').onclick = () => copy($('secCodesTxt').textContent);
    $('secCodesHide').onclick = () => { $('secCodes').hidden = true; $('secCodesTxt').textContent = ''; };
    $('secNotify').onchange = async e => { try { secS = (await api('/api/sec/settings', { json: { notifyNew: e.target.checked } })).sec; drawSec(); } catch (er) { toast(er.message, true); } };
    $('secHours').onchange = async e => { try { secS = (await api('/api/sec/settings', { json: { fileHours: +e.target.value } })).sec; drawSec(); toast('💾 Збережено'); } catch (er) { toast(er.message, true); } };
    $('secKillAll').onclick = async () => {
      if (!confirm(tr('Вийти з панелі стрімера на ВСІХ пристроях? Цей теж доведеться відкрити заново.'))) return;
      try { await api('/api/sec/logout-all', { json: {} }); location.href = '/?msg=' + encodeURIComponent('🚫 Усі входи стрімера завершено'); } catch (e) { toast(e.message, true); }
    };
    $('secE2eOn').onclick = () => setE2e(true).catch(e => toast(e.message, true));
    $('secE2eRotate').onclick = () => confirm(tr('Створити новий ключ модерів? Модерам доведеться відкрити нове посилання. Старі повідомлення лишаться читабельними там, де є старий ключ.')) && setE2e(true, true).catch(e => toast(e.message, true));
    $('secE2eDisable').onclick = () => confirm(tr('Вимкнути шифрування чату модерів?')) && setE2e(false).catch(e => toast(e.message, true));
    $('secE2eCopy').onclick = () => copy($('secE2eLink').value);
    document.querySelector('#mTabs [data-g=sec]').addEventListener('click', loadSec);
    // підказка, якщо друге підтвердження ще не ввімкнено
    if (cfg.secAlert && !cfg.isLocal) setTimeout(() => toast('🔐 Порада: увімкни друге підтвердження в «Налаштування дропу» → «Безпека»'), 4000);
  }

  // ═════ 🔐 автентифікатор модера (картка «Мій вхід» і обовʼязкове підключення) ═════
  function tfaSetupUI(box, { forced, onDone }) {
    box.innerHTML = `<div class="sec-row"><div class="t"><b>📱 Застосунок-автентифікатор</b><span>Google Authenticator, Microsoft Authenticator, 2FAS, Aegis…</span></div><span class="sec-st" data-st></span>
        <button class="btn primary" type="button" data-on>Підключити</button><button class="btn ghost" type="button" data-off hidden>Вимкнути</button><button class="btn ghost" type="button" data-rec hidden>🔄 Нові резервні коди</button></div>
      <div class="sec-setup" data-setup hidden><div class="sec-qr" data-qr></div>
        <div class="sec-steps"><ol><li>Відкрий застосунок і <b>скануй QR-код</b>.</li>
          <li>Панель на цьому ж телефоні? Додай вручну ключ <code data-key></code> <button class="btn ghost" type="button" data-copy>📋</button> або <a class="btn ghost" data-link href="#">відкрий у застосунку</a></li>
          <li>Введи 6 цифр із застосунку:</li></ol>
          <form class="copyline" data-form autocomplete="off"><input class="input" data-code inputmode="numeric" maxlength="7" placeholder="123456" autocomplete="one-time-code"><button class="btn primary" type="submit">✅ Увімкнути</button></form></div></div>
      <div class="sec-codes" data-codes hidden><b>Збережи резервні коди</b> (кожен спрацьовує один раз — якщо загубиш телефон):<pre data-codestxt></pre>
        <div class="btns"><button class="btn" type="button" data-codescopy>📋 Копіювати</button><button class="btn primary" type="button" data-codeshide>Я зберіг(ла)</button></div></div>`;
    const q = k => box.querySelector(`[data-${k}]`);
    let st = null;
    const draw = () => {
      if (!st) return;
      q('st').textContent = st.on ? tr('✅ увімкнено') + (st.recoveryLeft != null ? ' · ' + tr('резервних кодів') + ': ' + st.recoveryLeft : '') : '';
      q('on').hidden = st.on; q('off').hidden = !st.on || st.policy === 'required'; q('rec').hidden = !st.on;
      if (!forced) { $('myTfaSub').textContent = tr(st.on ? '✅ з кодом' : st.policy === 'required' ? '⚠️ стрімер вимагає' : 'лише Twitch'); }
    };
    const showCodes = codes => { q('codes').hidden = false; q('codestxt').textContent = codes.join('\n'); };
    q('codescopy').onclick = () => copy(q('codestxt').textContent);
    q('codeshide').onclick = () => { q('codes').hidden = true; q('codestxt').textContent = ''; if (onDone) onDone(); };
    q('on').onclick = async () => {
      try {
        const r = await api('/api/my2fa/begin', { method: 'POST' });
        q('setup').hidden = false; q('qr').innerHTML = r.svg; q('key').textContent = r.secret; q('link').href = r.uri;
        q('copy').onclick = () => copy(r.secret.replace(/\s/g, ''));
        setTimeout(() => q('code').focus(), 100);
      } catch (e) { toast(e.message, true); }
    };
    q('form').onsubmit = async e => {
      e.preventDefault();
      try {
        const r = await api('/api/my2fa/confirm', { json: { code: q('code').value } });
        q('setup').hidden = true; q('qr').innerHTML = ''; st = r.me; draw(); showCodes(r.codes);
        toast('🔐 Автентифікатор підключено');
      } catch (er) { toast(er.message, true); }
    };
    q('off').onclick = async () => {
      const code = prompt(tr('Вимкнути вхід з кодом? Введи код з автентифікатора або резервний код:')); if (!code) return;
      try { st = (await api('/api/my2fa/off', { json: { code } })).me; draw(); toast('Автентифікатор вимкнено'); } catch (er) { toast(er.message, true); }
    };
    q('rec').onclick = async () => {
      const code = prompt(tr('Нові резервні коди (старі перестануть працювати). Введи поточний код з автентифікатора:')); if (!code) return;
      try { const r = await api('/api/my2fa/recovery', { json: { code } }); st = r.me; draw(); showCodes(r.codes); } catch (er) { toast(er.message, true); }
    };
    (async () => { try { st = await api('/api/my2fa'); draw(); } catch {} })();
  }
  function showMyTfaForced() {
    $('myTfaView').hidden = false;
    $('myTfaLogout').onclick = async () => { await fetch('/auth/logout', { method: 'POST' }); location.href = '/'; };
    tfaSetupUI($('myTfaForced'), { forced: true, onDone: () => location.replace('/') });
  }
  function initMyTfa() {
    if (!me || me.role !== 'mod' || !cfg.modTfa || cfg.modTfa.policy === 'off') return;
    $('myTfaBox').hidden = false;
    tfaSetupUI($('myTfaInline'), { forced: false });
  }
  // стрімер: політика й список модерів
  function drawModTfa() {
    const S = secS; if (!S || !S.mods) return;
    for (const b of $$('#secModTfa button')) b.classList.toggle('on', b.dataset.v === S.modTfa);
    const ul = $('secModList'); ul.innerHTML = '';
    for (const m of S.mods) {
      const li = document.createElement('li'); li.innerHTML = '<span class="n"></span><span class="m"></span>';
      li.querySelector('.n').textContent = (m.tfa ? '🔐 ' : '▫️ ') + (m.name || m.login);
      li.querySelector('.m').textContent = tr(m.tfa ? 'вхід з кодом' : 'лише Twitch');
      if (m.tfa) li.appendChild(btn('Скинути', 'ghost', async () => {
        if (!confirm(tr(`Скинути автентифікатор @${m.login}? Його вийде з панелі, і він підключить новий (напр. загубив телефон).`))) return;
        try { await api(`/api/mods/${encodeURIComponent(m.login)}/reset2fa`, { method: 'POST' }); loadSec(); toast('Скинуто'); } catch (e) { toast(e.message, true); }
      }, 'Модер загубив телефон'));
      ul.appendChild(li);
    }
    if (!S.mods.length) ul.innerHTML = '<li class="dim">' + tr('Модерів ще немає') + '</li>';
  }
  function initModTfaCfg() {
    for (const b of $$('#secModTfa button')) b.onclick = async () => {
      if (b.dataset.v === 'required' && !confirm(tr('Вимагати код від усіх модерів? Хто ще не підключив автентифікатор, побачить екран підключення й не зможе нічого надіслати, поки не підключить.'))) return;
      try { secS = (await api('/api/sec/settings', { json: { modTfa: b.dataset.v } })).sec; drawSec(); toast('💾 Збережено'); } catch (e) { toast(e.message, true); }
    };
  }

  // ═════ 🧱 заблоковані адреси + 🛡 перевірка посилань (вкладка «Безпека») ═════
  function drawSecExtra() {
    const S = secS; if (!S) return;
    $('secLink').checked = S.linkCheck !== false;
    const L = S.linkList || {};
    $('secLinkHint').textContent = tr('Посилання з дропів і QR-коди: відомі фішингові сайти й підробки під Twitch, Steam, Discord…') + (L.count ? ` · ${tr('у списках')}: ${L.count.toLocaleString('uk-UA')}` : '');
    const bl = S.blocked || [];
    $('secBlkBox').hidden = !bl.length;
    const ul = $('secBlk'); ul.innerHTML = '';
    for (const b of bl) {
      const li = document.createElement('li'); li.innerHTML = '<span class="n"></span><span class="m"></span>';
      li.querySelector('.n').textContent = b.ip; li.querySelector('.m').textContent = `${b.kind} · ${b.n} ${tr('спроб')} · ${tr('до')} ${new Date(b.until).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`;
      li.appendChild(btn(tr('Розблокувати'), 'ghost', async () => { try { secS = (await api('/api/sec/unblock', { json: { ip: b.ip } })).sec; drawSec(); } catch (e) { toast(e.message, true); } }));
      ul.appendChild(li);
    }
  }
  function initSecExtra() {
    $('secLink').onchange = async e => { try { secS = (await api('/api/sec/settings', { json: { linkCheck: e.target.checked } })).sec; drawSec(); } catch (er) { toast(er.message, true); } };
  }

  // ═════ 📑 розділи для YouTube (усім: стрімер і модери) ═════
  let chapList = [];
  async function loadChapters() {
    try {
      chapList = (await api('/api/streams')).list || [];
      const sel = $('chapSel'), keep = sel.value;
      sel.innerHTML = chapList.length ? chapList.map((x, i) => `<option value="${i}">${x.live ? '🔴 ' : ''}${new Date(x.start).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })} · ${esc(x.game || x.title || tr('стрім'))} · ${x.marks} ${tr('міт.')}</option>`).join('') : `<option>${tr('Ще не було стрімів з мітками')}</option>`;
      if (keep && chapList[keep]) sel.value = keep;
      drawChapters();
    } catch {}
  }
  function drawChapters() {
    const x = chapList[+$('chapSel').value];
    $('chapTxt').value = x && x.marks ? x.text : '';
    $('chapHint').textContent = !x ? '' : !x.marks ? tr('Міток ще немає') : x.ok ? tr('✅ Готово для YouTube') : tr('YouTube показує розділи, коли їх щонайменше три');
  }
  function initChapters() {
    $('chapSel').onchange = drawChapters;
    $('chapRe').onclick = loadChapters;
    $('chapCopy').onclick = () => $('chapTxt').value ? copy($('chapTxt').value) : toast(tr('Поки нічого копіювати'), true);
    const vt = document.querySelector('#viewTabs [data-v=stream]'); if (vt) vt.addEventListener('click', loadChapters);
    loadChapters();
  }
