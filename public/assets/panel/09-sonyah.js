// Панель Mod Drop — частина «09-sonyah» (має йти перед 10-send, який закриває спільну область). Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ 🌻 Сонях 3.46: майстер, пресети, заборонені теми, досьє й нотатки, челендж, сюжет, глядач тижня ═════
  let syCfg = null;
  const SY_EXTRA = [['aiPolite', 'polite'], ['aiWhisper', 'whisper'], ['aiWhisperVoice', 'whisperVoice'], ['aiGuests', 'guests'], ['aiCourt', 'court']];
  function syEl(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function syHm(t) { return new Date(t).toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'uk-UA', { hour: '2-digit', minute: '2-digit' }); }
  function sonyahDraw(A) {
    syCfg = A;
    $('aiTone').checked = A.tone; $('aiOffline').checked = A.offline; $('aiStory').checked = A.story; $('aiDeathRep').checked = A.deathReplay; $('aiWeekAuto').checked = A.weekAuto;
    for (const [id, k] of SY_EXTRA) $(id).checked = A[k];
    $('aiPoliteSt').textContent = !A.polite ? '' : A.voiceOpen ? '✅ ' + tr('Помічник відкритий') : '⚠️ ' + tr('Голосовий помічник не відкритий');
    $('aiOfflineN').textContent = A.offlineN ? `${tr('Відповідав без ШІ')}: ${A.offlineN}` : '';
    const box = $('aiPresets'); box.innerHTML = '';
    for (const p of A.presets || []) {
      const b = syEl('button', 'sy-preset' + (A.preset === p.k ? ' on' : '')); b.type = 'button'; b.title = p.persona;
      b.append(syEl('b', '', p.icon + ' ' + tr(p.name)), syEl('small', '', `${tr('жарти')}: ${[tr('серйозно'), tr('інколи'), tr('постійно')][p.humor]} · ${tr('лайка')}: ${[tr('нема'), tr('трішки'), tr('більше')][p.swear]}`));
      b.onclick = () => api('/api/ai/preset', { json: { id: A.preset === p.k ? '' : p.k } }).then(r => { aiDraw(r.ai); toast('🎭 ' + tr('Характер змінено')); }).catch(e => toast(e.message, true));
      box.appendChild(b);
    }
    $('aiWizBox').hidden = !!A.wizard;
    if (!A.wizard && !sonyahDraw.wiz) { sonyahDraw.wiz = 1; syWiz(0); }
  }
  // 🧙 майстер першого запуску
  const SY_STEPS = ['Сервіс', 'Ключ', 'Перевірка', 'Характер', 'Відповіді'];
  function syWiz(n) {
    const A = syCfg || {}, body = $('aiWizBody'); body.innerHTML = '';
    $('aiWizStep').textContent = `${n + 1} / ${SY_STEPS.length} · ${tr(SY_STEPS[n])}`;
    const dots = syEl('div', 'sy-wiz-dots'); SY_STEPS.forEach((_, i) => dots.appendChild(syEl('i', i <= n ? 'on' : ''))); body.appendChild(dots);
    const nav = syEl('div', 'sy-wiz-nav'), next = syEl('button', 'btn primary', n === SY_STEPS.length - 1 ? '✅ ' + tr('Готово') : tr('Далі') + ' →'), back = syEl('button', 'btn ghost', '←'); next.type = back.type = 'button';
    back.onclick = () => syWiz(Math.max(0, n - 1)); if (n) nav.appendChild(back);
    const done = () => api('/api/ai/wizard', { json: { done: true } }).then(r => { aiDraw(r.ai); toast('🌻 ' + tr('Сонях готовий')); }).catch(e => toast(e.message, true));
    const go = () => (n === SY_STEPS.length - 1 ? done() : syWiz(n + 1));
    next.onclick = go; nav.appendChild(next);
    if (n === 0) {
      body.appendChild(syEl('div', 'hint', tr('Сонях думає через безкоштовний ШІ-сервіс. Оберемо сервіс, вставимо ключ, перевіримо й оберемо характер. Усе це можна змінити пізніше.')));
      const sel = syEl('select', 'input'); sel.id = 'syProv';
      for (const [k, p] of Object.entries(A.providers || {})) { const o = syEl('option', '', p.name); o.value = k; sel.appendChild(o); }
      sel.value = (A.brain && A.brain.provider) || 'nvidia'; body.appendChild(sel);
      const info = syEl('div', 'hint'); info.style.marginTop = '8px'; body.appendChild(info);
      const show = () => { const p = (A.providers || {})[sel.value] || {}; info.textContent = p.limHint || ''; if (p.keyUrl) { info.append(' '); const a = syEl('a', '', tr('Де взяти ключ') + ' ↗'); a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener'; info.appendChild(a); } };
      sel.onchange = show; show();
      next.onclick = () => api('/api/ai/settings', { json: { brain: { provider: sel.value } } }).then(r => { aiDraw(r.ai); syWiz(1); }).catch(e => toast(e.message, true));
    } else if (n === 1) {
      if (!A.canKeys) body.appendChild(syEl('div', 'hint', '🔑 ' + tr('Ключ вводить стрімер. Ти можеш пропустити цей крок.')));
      else {
        body.appendChild(syEl('div', 'hint', A.brain && A.brain.hasKey ? '✅ ' + tr('Ключ уже збережено, можна йти далі або вставити новий.') : tr('Вставте ключ API сервісу (він зберігається зашифрованим і нікому не показується).')));
        const k = syEl('input', 'input'); k.type = 'password'; k.placeholder = 'nvapi-…'; k.autocomplete = 'off'; k.style.marginTop = '8px'; body.appendChild(k);
        next.onclick = () => (k.value.trim() ? api('/api/ai/settings', { json: { on: true, brain: { key: k.value.trim() } } }).then(r => { aiDraw(r.ai); syWiz(2); }).catch(e => toast(e.message, true)) : syWiz(2));
      }
    } else if (n === 2) {
      const out = syEl('div', 'hint'); out.style.whiteSpace = 'pre-line'; body.appendChild(out);
      const t = syEl('button', 'btn', '🧪 ' + tr('Спитати Соняха «привіт»')); t.type = 'button'; body.insertBefore(t, out);
      t.onclick = async () => {
        t.disabled = true; out.textContent = '⏳ ' + tr('Сонях думає…');
        try { const r = await api('/api/ai/ask', { json: { text: 'Привіт! Представся одним реченням.', speak: false } }); out.textContent = '🌻 ' + (r.reply || tr('(порожньо)')) + (r.offline ? '\n⚠️ ' + tr('Це відповідь без ШІ: ключ не працює або вимкнено') : ''); }
        catch (e) { out.textContent = '⚠️ ' + e.message; }
        t.disabled = false;
      };
    } else if (n === 3) {
      const g = syEl('div', 'sy-presets');
      for (const p of A.presets || []) {
        const b = syEl('button', 'sy-preset' + (A.preset === p.k ? ' on' : '')); b.type = 'button'; b.append(syEl('b', '', p.icon + ' ' + tr(p.name)), syEl('small', '', p.persona));
        b.onclick = () => api('/api/ai/preset', { json: { id: p.k } }).then(r => { aiDraw(r.ai); syWiz(3); }).catch(e => toast(e.message, true));
        g.appendChild(b);
      }
      body.appendChild(g);
    } else {
      for (const [k, t, d] of [['chat', '💬 ' + tr('Відповідає в чаті'), tr('!сонях питання і «Сонях, …»')], ['speak', '🗣 ' + tr('Говорить голосом на стрімі'), tr('бульбашка й голос на стрімі')], ['offline', '📴 ' + tr('Офлайн-режим'), tr('якщо ШІ недоступний — прості готові відповіді')]]) {
        const row = syEl('div', 'row-switch'), tt = syEl('div', 't'), lab = syEl('label', 'switch'), inp = syEl('input'); inp.type = 'checkbox'; inp.checked = !!A[k];
        tt.append(syEl('b', '', t), syEl('span', '', d)); lab.append(inp, syEl('span')); row.append(tt, lab); body.appendChild(row);
        inp.onchange = () => api('/api/ai/settings', { json: { [k]: inp.checked } }).then(r => { aiDraw(r.ai); }).catch(e => toast(e.message, true));
      }
    }
    body.appendChild(nav);
  }
  // 🌻 власний акаунт Twitch: Сонях пише в чат під своїм ніком
  function syAccDraw(A) {
    const box = $('aiAcc'); if (!box) return;
    const C = A.acc;
    const t = syEl('div', 't');
    t.append(syEl('b', '', C ? '🌻 ' + tr('Сонях пише від') + ' @' + (C.name || C.login) : '🌻 ' + tr('Акаунт Twitch для Соняха')),
      syEl('span', '', !C ? tr('Створи акаунт, натисни «Підключити» й у вікні Twitch увійди саме ним («Не ви?»)') : !C.ok ? '⚠️ ' + tr('дозвіл Twitch закінчився — перепідключи') : C.use ? tr('його відповіді в чаті йдуть під цим ніком') : tr('вимкнено — пише як раніше')));
    box.replaceChildren(t);
    const send = (b, ok) => api('/api/ai/acc', { json: b }).then(r => { aiDraw(r.ai); toast(tr(ok)); }).catch(e => toast(e.message, true));
    const btn = (text, fn) => { const b = syEl('button', 'btn ghost sm', text); b.type = 'button'; b.onclick = fn; box.appendChild(b); };
    if (C) {
      const sw = syEl('label', 'switch'), inp = syEl('input'); inp.type = 'checkbox'; inp.checked = C.use; inp.onchange = () => send({ use: inp.checked }, 'Збережено'); sw.append(inp, syEl('span')); box.appendChild(sw);
      btn('🔄', () => { location.href = '/auth/login?bot=sonyah'; });
      btn('✕ ' + tr('Відв\'язати'), () => confirm(tr('Відв\'язати акаунт Соняха?')) && send({ forget: true }, 'Відв\'язано'));
    } else btn('🔗 ' + tr('Підключити'), () => { location.href = '/auth/login?bot=sonyah'; });
  }
  function initSonyah() {
    if (!$('aiPresetBox') || initSonyah.done) return; initSonyah.done = true;
    const save = b => api('/api/ai/settings', { json: b }).then(r => { aiDraw(r.ai); toast(tr('💾 Збережено')); }).catch(e => toast(e.message, true));
    for (const [id, k] of [['aiTone', 'tone'], ['aiOffline', 'offline'], ['aiStory', 'story'], ['aiDeathRep', 'deathReplay'], ['aiWeekAuto', 'weekAuto']]) $(id).onchange = e => save({ [k]: e.target.checked });
    $('aiWizAgain').onclick = () => api('/api/ai/wizard', { json: { done: false } }).then(r => { sonyahDraw.wiz = 0; aiDraw(r.ai); syWiz(0); }).catch(e => toast(e.message, true));
    // 🚫 теми
    const topicsLoad = () => api('/api/ai/topics').then(r => {
      const box = $('aiTopicList'); box.innerHTML = '';
      if (!r.list.length) box.appendChild(syEl('span', 'dim', tr('Заборонених тем нема')));
      for (const t of r.list) { const c = syEl('span', 'sy-chip', t.t), x = syEl('button', '', '✕'); x.type = 'button'; x.title = t.by ? tr('Додав') + ': ' + t.by : ''; x.onclick = () => api('/api/ai/topics', { json: { del: t.t } }).then(topicsLoad).catch(e => toast(e.message, true)); c.appendChild(x); box.appendChild(c); }
    }).catch(() => {});
    const topicAdd = () => { const v = $('aiTopicNew').value.trim(); if (!v) return; api('/api/ai/topics', { json: { add: v } }).then(() => { $('aiTopicNew').value = ''; topicsLoad(); }).catch(e => toast(e.message, true)); };
    $('aiTopicAdd').onclick = topicAdd; $('aiTopicNew').onkeydown = e => { if (e.key === 'Enter') topicAdd(); };
    // 🗂 досьє й нотатки
    const login = () => $('aiVwLogin').value.trim().replace(/^@/, '').toLowerCase();
    $('aiVwDossier').onclick = async () => {
      const l = login(); if (!l) return; $('aiVwOut').textContent = '⏳ ' + tr('Збираю досьє…'); $('aiVwNoteBox').hidden = true;
      try { const r = await api('/api/ai/dossier?login=' + encodeURIComponent(l)); $('aiVwOut').textContent = r.text + (r.viaAi ? '' : '\n(' + tr('без ШІ, лише факти') + ')'); }
      catch (e) { $('aiVwOut').textContent = '⚠️ ' + e.message; }
    };
    $('aiVwNote').onclick = async () => {
      const l = login(); if (!l) return;
      try {
        const r = await api('/api/ai/viewer?login=' + encodeURIComponent(l));
        $('aiVwOut').textContent = [`${r.login}`, r.mem ? `🧠 ${tr('Сонях пам\'ятає')}: ${r.mem.n}× · ${r.mem.notes.join(' · ') || tr('без нотаток')}` : '', `📅 ${tr('За тиждень')}: ${r.week.msgs} ${tr('повідомлень')}, ${r.week.asks} ${tr('питань до Соняха')}`, `🌻 ${tr('Насінинок')}: ${r.seeds}`, r.punished ? `⚖️ ${tr('Записів у журналі модерів')}: ${r.punished}` : ''].filter(Boolean).join('\n');
        $('aiVwNoteText').value = r.note ? r.note.text : ''; $('aiVwNoteBox').hidden = false;
      } catch (e) { $('aiVwOut').textContent = '⚠️ ' + e.message; }
    };
    $('aiVwNoteSave').onclick = () => api('/api/tchat/note', { json: { login: login(), text: $('aiVwNoteText').value } }).then(() => toast('📝 ' + tr('Нотатку збережено'))).catch(e => toast(e.message, true));
    // ⏱ челендж
    const chDraw = c => {
      const run = c && c.state === 'run';
      $('aiChBtns').hidden = !run;
      $('aiChSt').textContent = !c ? '' : run ? `⏱ «${c.title}» ${tr('до')} ${syHm(c.endAt)}` : `«${c.title}»: ${{ done: '✅ ' + tr('виконано'), fail: '❌ ' + tr('провалено'), time: '⏰ ' + tr('час вийшов') }[c.state] || ''}`;
    };
    const chLoad = () => api('/api/challenge').then(r => chDraw(r.challenge)).catch(() => {});
    $('aiChStart').onclick = () => api('/api/challenge', { json: { action: 'start', title: $('aiChTitle').value, minutes: +$('aiChMin').value || 10 } }).then(chLoad).catch(e => toast(e.message, true));
    for (const b of document.querySelectorAll('[data-ch]')) b.onclick = () => api('/api/challenge', { json: { action: b.dataset.ch } }).then(chLoad).catch(e => toast(e.message, true));
    $('aiDeathBtn').onclick = () => api('/api/ai/death', { method: 'POST' }).then(r => toast('💀 ' + tr('Смерть') + ' №' + r.n)).catch(e => toast(e.message, true));
    // 🏆 глядач тижня
    const weekLoad = () => api('/api/ai/week').then(r => {
      const now = r.now.length ? r.now.map((x, i) => `${i + 1}. ${x.name} (${x.msgs} + ${x.asks}×3)`).join('\n') : tr('Поки замало повідомлень');
      $('aiWeekInfo').textContent = `${tr('Цього тижня')}:\n${now}` + (r.last ? `\n\n${tr('Минулого тижня')}: ${r.last.top.map(x => x.name).join(', ')}${r.last.said ? '' : ' (' + tr('ще не оголошено') + ')'}` : '');
    }).catch(() => {});
    $('aiWeekBtn').onclick = () => api('/api/ai/week', { json: { mode: 'last' } }).then(() => { toast('🏆 ' + tr('Оголошую')); weekLoad(); }).catch(e => toast(e.message, true));
    // 📖 сюжет
    const storyLoad = () => api('/api/ai/story').then(r => {
      const box = $('aiStoryList'); box.innerHTML = '';
      if (!r.beats.length) { box.textContent = tr('Сюжет поки порожній'); return; }
      for (const b of r.beats.slice().reverse()) { const row = syEl('div', 'row'), x = syEl('button', '', '🗑'); x.type = 'button'; x.onclick = () => api('/api/ai/story', { json: { del: b.i } }).then(storyLoad).catch(e => toast(e.message, true)); row.append(syEl('b', '', syHm(b.at)), syEl('span', 'nt', b.t), x); box.appendChild(row); }
    }).catch(() => {});
    const storyAdd = () => { const v = $('aiStoryNew').value.trim(); if (v) api('/api/ai/story', { json: { add: v } }).then(() => { $('aiStoryNew').value = ''; storyLoad(); }).catch(e => toast(e.message, true)); };
    $('aiStoryAdd').onclick = storyAdd; $('aiStoryNew').onkeydown = e => { if (e.key === 'Enter') storyAdd(); };
    $('aiStoryClear').onclick = () => confirm(tr('Очистити сюжет стріму?')) && api('/api/ai/story', { json: { clear: true } }).then(storyLoad).catch(e => toast(e.message, true));
    for (const [id, k] of SY_EXTRA) $(id).onchange = e => save({ [k]: e.target.checked });
    $('aiWhisperSend').onclick = () => api('/api/ai/whisper', { json: { text: $('aiWhisperText').value } }).then(() => { $('aiWhisperText').value = ''; toast('🎧 ' + tr('Шепнув')); }).catch(e => toast(e.message, true));
    // 👎 і ⚖️
    const fixLoad = () => api('/api/ai/replies').then(r => {
      $('aiCourtSt').textContent = r.court ? `${r.court.a} vs ${r.court.b}` : '';
      const fill = (box, list, empty, make) => { box.innerHTML = ''; if (!list.length) box.textContent = tr(empty); for (const x of list) box.appendChild(make(x)); };
      const row = (title, text, btn, hint, on) => { const d = syEl('div', 'row'), b = syEl('button', '', btn); b.type = 'button'; b.title = tr(hint); b.onclick = on; d.append(syEl('b', '', title), syEl('span', 'nt', text), b); return d; };
      fill($('aiReplies'), r.list, 'Сонях ще нічого не казав', x => row(syHm(x.at), `«${x.q}» → ${x.a}` + (x.why ? ` (🚫 ${x.why})` : '') + (x.via ? ` · 🧠 ${x.via}${x.ms ? ' ' + (x.ms / 1000).toFixed(1) + ' ' + tr('с') : ''}` : ''), '👎', 'Так не кажи', () => {
        const good = prompt(tr('Як треба було відповісти? Можна лишити порожнім'), '');
        if (good !== null) api('/api/ai/fix', { json: { id: x.id, good } }).then(() => { toast('👎 ' + tr('Запамʼятав')); fixLoad(); }).catch(e => toast(e.message, true));
      }));
      fill($('aiFixList'), r.fixes, 'Поки нічого', f => row('✕ ' + f.bad.slice(0, 80), f.good ? '✓ ' + f.good : '', '🗑', 'Забути', () => api('/api/ai/fix', { json: { del: f.at } }).then(fixLoad).catch(e => toast(e.message, true))));
    }).catch(() => {});
    $('aiFixReload').onclick = fixLoad;
    $('aiCourtGo').onclick = () => api('/api/ai/court', { json: { a: $('aiCourtA').value, b: $('aiCourtB').value, topic: $('aiCourtTopic').value } }).then(() => { toast('⚖️ ' + tr('Суд іде')); fixLoad(); }).catch(e => toast(e.message, true));
    $('aiCourtStop').onclick = () => api('/api/ai/court', { json: { stop: true } }).then(fixLoad).catch(e => toast(e.message, true));
    const all = () => { topicsLoad(); chLoad(); weekLoad(); storyLoad(); fixLoad(); };
    { const g = document.querySelector('#mTabs [data-g="ai"]'); if (g) g.addEventListener('click', all); }
    all();
  }
