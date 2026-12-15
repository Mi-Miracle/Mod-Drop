// Панель Mod Drop — частина «04-quick». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ ⚡ швидкі дії: хто онлайн, мітка, скрін, рація ═════
  function renderQuick(s) {
    const box = $('onlineBox'), on = s.online || [];
    const key = JSON.stringify(on);
    if (box._key !== key) {
      box._key = key; box.innerHTML = '';
      for (const u of on.slice(0, 7)) {
        const a = u.avatar ? Object.assign(document.createElement('img'), { className: 'av', src: u.avatar, alt: '' }) : Object.assign(document.createElement('span'), { className: 'av', textContent: (u.name || '?')[0].toUpperCase() });
        a.title = u.name + (u.role === 'broadcaster' ? ' 👑 ' + tr('стрімер') : '') + (u.login === me.login ? ' (' + tr('ти') + ')' : '');
        if (u.color) a.style.setProperty('--c', u.color);
        box.appendChild(a);
      }
      if (on.length > 7) box.insertAdjacentHTML('beforeend', `<span class="more">+${on.length - 7}</span>`);
      const others = on.filter(u => u.login !== me.login).length;
      box.insertAdjacentHTML('beforeend', `<span class="lbl3">${others ? `${tr('онлайн:')} ${on.length}` : tr('ти тут сам(а)')}</span>`);
    }
    $('markBtn').disabled = !s.canMark;
    $('clipBtn').disabled = !s.canClip;
    $('clipBtn').title = tr(s.canClip ? 'Кліп останніх секунд ефіру на Twitch — посилання прийде в чат модерів' : s.clipNeedsReconnect ? 'Для кліпів стрімеру треба ще раз натиснути «Підключити Twitch» (Налаштування дропу → OBS і посилання)' : 'Кліпи вимкнені: стрімер ще не підключив Twitch (Налаштування дропу → OBS і посилання)');
    $('markBtn').title = s.canMark ? 'Поставити мітку в записі стріму (для нарізок)' : 'Мітки вимкнені: стрімер ще не підключив Twitch (Налаштування дропу → Twitch і OBS)';
    $('snapBtn').disabled = !s.canSnap;
    const fk = JSON.stringify(pvFlags(s));
    if (fk !== lastPvFlags) { lastPvFlags = fk; drawPvZones(s); drawLook(); if (s.look && s.look.fontV) ensureCustomFont(s.look.fontV); if (pvKey && type !== 'draw') setTimeout(updatePreview); }
    if (!!s.canSnap !== lastCanSnap) { lastCanSnap = !!s.canSnap; setTimeout(refreshFrame); if (drawOn) setTimeout(setPlayer); }
    $('rpBtn').disabled = !s.canSnap;
    $('rpBtn').title = tr(s.canSnap ? 'Показати повтор останніх секунд ефіру' : 'Повтор вимкнено: OBS не підключено (Налаштування дропу → OBS і посилання)');
    renderLive(s); renderPred(s); renderDuels(s); renderWords(s); renderCroc(s); renderGuess(s); renderQuiz(s); renderGames2(s); renderBingo(s); renderCoopOpt(s);
    $('snapBtn').title = s.canSnap ? 'Скрін того, що зараз на стрімі → у чат модерів' : 'Скріни вимкнені: OBS не підключено (Налаштування дропу → Twitch і OBS)';
    if (me.role === 'broadcaster') drawLinkState(s);
  }
  function initQuick() {
    $('clipBtn').onclick = () => {
      $('clipBtn').disabled = true;
      api('/api/clip', { method: 'POST' }).then(() => toast(tr('✂️ Кліп зроблено — посилання в чаті модерів'))).catch(e => toast(e.message, true))
        .finally(() => setTimeout(() => { $('clipBtn').disabled = !(st && st.canClip); }, 3000));
    };
    $('markBtn').onclick = () => {
      const desc = prompt('Що за момент? (необов\'язково, напр. «епічний фейл»)', '');
      if (desc === null) return;
      $('markBtn').disabled = true;
      api('/api/marker', { json: { desc } }).then(r => toast(`🔖 Мітку поставлено на ${r.at}`)).catch(e => toast(e.message, true)).finally(() => { $('markBtn').disabled = !(st && st.canMark); });
    };
    $('snapBtn').onclick = () => {
      $('snapBtn').disabled = true;
      api('/api/snap', { method: 'POST' }).then(() => toast('📸 Скрін у чаті модерів')).catch(e => toast(e.message, true)).finally(() => { $('snapBtn').disabled = !(st && st.canSnap); });
    };
    $('panicBtn').onclick = () => { $('panicBtn').disabled = true; api('/api/panic', { method: 'POST' }).then(() => toast('🚨 Екран очищено')).catch(e => { toast(e.message, true); $('panicBtn').disabled = false; }); };
    $('panicOff').onclick = () => api('/api/panic/off', { method: 'POST' }).then(() => toast('✅ Показ відновлено')).catch(e => toast(e.message, true));
    initRehearse();
    initRequests();
    try { initSubs(); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    initReplay();
    initPred();
    initDuels(); initWords(); initCroc(); initGuess(); initQuiz(); initRace(); initTtt(); initCasino();
    initCoopOpt();
    initNote();
    initPtt();
  }
  function initRehearse() {
    const setReh = on => {
      rehearseOn = on;
      $('rehearseBtn').classList.toggle('on', on);
      $('rehearseBan').hidden = !on;
      $('rehearseBox').hidden = !on;
      $('rehearseBtn').querySelector('span').textContent = on ? 'Вийти' : 'Репетиція';
      if (on) {
        if (!$('rehearseFrame').getAttribute('src')) $('rehearseFrame').src = '/rehearsal?rehearsal=1&embed=1';
        toDrops(); $('rehearseBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    $('rehearseBtn').onclick = () => setReh(!rehearseOn);
    $('rehExit').onclick = () => setReh(false);
  }
  // ═════ 📺 Чи дійде дроп на стрім: стан оверлею в OBS ═════
  const OVL_TXT = {
    none: ['📺 Оверлей в OBS зараз не відкритий — дроп на стрімі не з\'явиться. Можна надіслати «🔒 Тільки для стрімера».',
      '📺 Оверлей не відкритий в OBS — дропи не з\'являться на стрімі. Додай Browser Source з посиланням з «Налаштування дропу» або онови джерело в OBS.'],
    hidden: ['📺 Оверлей є в OBS, але не в поточній сцені — дроп зараз не видно на стрімі.',
      '📺 Оверлей є в OBS, але не в поточній сцені (або вимкнене 👁). Додай джерело в цю сцену, щоб бачити дропи.'],
    browser: ['📺 Оверлей відкритий лише в браузері, не в OBS — на стрімі дроп не з\'явиться.',
      '📺 Оверлей відкритий у звичайному браузері, а не в OBS. Додай посилання як Browser Source в OBS.'],
  };
  let ovlHidden = '';
  function renderOvl(s, ov) {
    const show = s.enabled && ov !== 'ok' && ovlHidden !== ov;
    $('ovlBan').hidden = !show;
    if (show) $('ovlTxt').textContent = tr(OVL_TXT[ov][me.role === 'broadcaster' ? 1 : 0]);
    if (ov === 'ok') ovlHidden = '';
    $('ovlX').onclick = () => { ovlHidden = ov; $('ovlBan').hidden = true; };
  }

  // ═════ 🔴 Статус стріму ═════
  let liveT = 0;
  function renderLive(s) {
    const l = s.live || {}, p = $('livePill');
    clearInterval(liveT);
    if (!l.known) { p.hidden = true; return; }
    p.hidden = false; p.classList.toggle('off', !l.live);
    const draw = () => {
      if (!l.live) { p.innerHTML = `<i></i>${tr('Офлайн')}`; p.title = ''; return; }
      const t = Math.max(0, Math.floor((Date.now() - l.since) / 1000));
      p.innerHTML = `<i></i>${tr('В ефірі')} ${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}`;
      p.title = [l.title, l.game].filter(Boolean).join(' · ');
    };
    draw(); if (l.live) liveT = setInterval(draw, 30000);
  }

  // ═════ ⏪ Повтор ═════
  function initReplay() {
    $('rpBtn').onclick = () => { $('rpMenu').hidden = !$('rpMenu').hidden; };
    for (const b of $$('#rpMenu [data-rp]')) b.onclick = () => {
      const k = b.dataset.rp;
      if (k === 'x') { $('rpMenu').hidden = true; return; }
      $$('#rpMenu .btn').forEach(x => { x.disabled = true; });
      toast(tr('⏪ Зберігаю повтор…'));
      api('/api/replay', { json: { private: k === 'private' } })
        .then(r => { $('rpMenu').hidden = true; toast(r.started ? tr('⏪ Буфер повтору запущено — натисни ще раз за 10–20 с, коли він набереться') : r.queued ? `⏪ ${tr('Повтор у черзі')} №${r.queued}` : k === 'private' ? tr('⏪ Повтор надіслано тільки стрімеру') : tr('⏪ Повтор на стрімі')); })
        .catch(e => toast(e.message, true))
        .finally(() => $$('#rpMenu .btn').forEach(x => { x.disabled = false; }));
    };
  }

  // ═════ 🎲 Прогнози Twitch ═════
  const PRED_TPL = [
    ['Пройде з першої спроби?', ['Так', 'Ні']],
    ['Скільки смертей до боса?', ['0–2', '3–5', '6+']],
    ['Виграємо цю катку?', ['Перемога', 'Поразка']],
    ['Знайде секрет?', ['Знайде', 'Пройде повз']],
  ];
  let predOpen = false, predHide = '';
  function predCanAct(s) { return s.canPredict && (me.role === 'broadcaster' || canSettingsMe() || s.predictMods !== false); }
  function canSettingsMe() { return !$('viewTabs').hidden; }
  function predOutInputs(vals) {
    const box = $('predOuts'); box.innerHTML = '';
    vals.forEach((v, i) => {
      const d = document.createElement('div'); d.className = 'o';
      d.innerHTML = `<input class="input" maxlength="25" placeholder="${tr('Варіант')} ${i + 1}">${i > 1 ? '<button class="btn ghost icon" type="button">✕</button>' : ''}`;
      d.querySelector('input').value = v;
      const x = d.querySelector('button'); if (x) x.onclick = () => predOutInputs(predVals().filter((_, j) => j !== i));
      box.appendChild(d);
    });
    $('predAdd').disabled = vals.length >= 10;
  }
  const predVals = () => $$('#predOuts input').map(i => i.value);
  function initPred() {
    predOutInputs(['', '']);
    const tpl = $('predTpl'); tpl.innerHTML = '';
    for (const [q, o] of PRED_TPL) { const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(q); b.onclick = () => { $('predQ').value = tr(q); predOutInputs(o.map(tr)); }; tpl.appendChild(b); }
    $('predAdd').onclick = () => predOutInputs([...predVals(), '']);
    $('predBtn').onclick = () => { predOpen = !predOpen; renderPred(st); if (predOpen) setTimeout(() => $('predQ').focus(), 50); };
    $('predX').onclick = () => { predOpen = false; if (st && st.prediction && !['ACTIVE', 'LOCKED'].includes(st.prediction.status)) predHide = st.prediction.id; renderPred(st); };
    $('predForm').onsubmit = e => {
      e.preventDefault();
      const b = $('predForm').querySelector('[type=submit]'); b.disabled = true;
      api('/api/prediction', { json: { title: $('predQ').value, outcomes: predVals().filter(v => v.trim()), window: +$('predWin').value } })
        .then(() => { toast(tr('🎲 Прогноз запущено')); $('predQ').value = ''; predOutInputs(['', '']); })
        .catch(er => toast(er.message, true)).finally(() => { b.disabled = false; });
    };
  }
  let predT = 0;
  function renderPred(s) {
    if (!s) return;
    let p = s.prediction; if (p && p.id === predHide && !['ACTIVE', 'LOCKED'].includes(p.status)) p = null;
    const act = p && ['ACTIVE', 'LOCKED'].includes(p.status), can = predCanAct(s);
    $('predBtn').hidden = !(can || (me.role === 'broadcaster' && s.predictNeedsReconnect));
    $('predBtn').classList.toggle('on', !!act);
    const show = !!p || predOpen;
    $('predBox').hidden = !show;
    clearInterval(predT);
    if (!show) return;
    $('predForm').hidden = !!p || !can;
    $('predHint').textContent = s.predictNeedsReconnect ? tr('Щоб запускати прогнози, стрімеру треба ще раз натиснути «Підключити Twitch» (Налаштування дропу → OBS і посилання)') : tr('Питання до 45 символів, варіанти до 25. Прогнози є лише в компаньйонів і партнерів Twitch.');
    const live = $('predLive'); live.innerHTML = '';
    if (!p) { $('predTitle').textContent = tr('Новий прогноз'); $('predSub').textContent = ''; return; }
    $('predTitle').textContent = p.title;
    const sub = () => {
      if (p.status === 'ACTIVE') { const left = Math.max(0, Math.round((p.createdAt + p.window * 1000 - Date.now()) / 1000)); $('predSub').textContent = `${tr('ставки ще')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
      else $('predSub').textContent = tr(p.status === 'LOCKED' ? 'ставки закрито — чекаємо результат' : p.status === 'RESOLVED' ? 'завершено' : 'скасовано, бали повернуто');
    };
    sub(); if (p.status === 'ACTIVE') predT = setInterval(sub, 1000);
    const total = p.outcomes.reduce((a, o) => a + o.points, 0) || 1;
    p.outcomes.forEach((o, i) => {
      const d = document.createElement('div'); d.className = 'po' + (i % 2 ? ' c1' : '') + (p.winning === o.id ? ' win' : '');
      d.innerHTML = `<span class="bar"></span><span class="ot"></span><span class="os"></span>`;
      d.querySelector('.bar').style.width = Math.round(o.points / total * 100) + '%';
      d.querySelector('.ot').textContent = (p.winning === o.id ? '🏆 ' : '') + o.title;
      d.querySelector('.os').textContent = `${Math.round(o.points / total * 100)}% · ${o.points.toLocaleString('uk-UA')} ${tr('балів')} · 👤 ${o.users}`;
      live.appendChild(d);
    });
    if (act && can) {
      const acts = document.createElement('div'); acts.className = 'pred-acts';
      const mk = (txt, cls, path, body, confirmTxt) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = txt;
        b.onclick = () => { if (confirmTxt && !confirm(confirmTxt)) return; b.disabled = true; api('/api/prediction/' + path, { json: body || {} }).catch(e => { toast(e.message, true); b.disabled = false; }); }; acts.appendChild(b); };
      if (p.status === 'ACTIVE') mk(tr('🔒 Закрити ставки'), '', 'lock');
      for (const o of p.outcomes) mk(`✅ ${tr('Переміг')}: ${o.title}`, 'primary', 'resolve', { outcome: o.id }, `${tr('Переміг варіант')} «${o.title}»? ${tr('Бали буде роздано, це не скасувати.')}`);
      mk(tr('✕ Скасувати'), 'ghost', 'cancel', null, tr('Скасувати прогноз і повернути бали всім?'));
      live.appendChild(acts);
    }
  }

  // ═════ 📥 Скринька глядачів ═════
  const firstUrl = t => (String(t || '').match(/https?:\/\/[^\s<>"']+/i) || [])[0] || '';
  const isImgUrl = u => /\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i.test(u) || /i\.imgur\.com|media\.giphy\.com|media\.tenor\.com|pbs\.twimg\.com/i.test(u);
  let inboxSeen = '';
  function renderInbox(s) {
    const I = s.inbox, list = I && I.enabled ? (I.items || []) : [];
    const box = $('inboxList'); if (!box) return;
    const key = JSON.stringify(list.map(x => x.id));
    box.hidden = !list.length;
    if (key === inboxSeen) { box.querySelectorAll('[data-ago]').forEach(x => x.textContent = ago(+x.dataset.ago)); return; }
    inboxSeen = key; box.innerHTML = '';
    const h = document.createElement('div'); h.className = 'ib-h'; h.innerHTML = `📥 <b>${tr('Пропозиції глядачів')}</b> <span class="n">${list.length}</span><span class="dim">${tr('за бали каналу · відхилені повертають бали')}</span>`; box.appendChild(h);
    for (const it of list) {
      const row = document.createElement('div'); row.className = 'req-row ib-row';
      const url = firstUrl(it.text);
      row.innerHTML = `<div class="ic">${url ? (isImgUrl(url) ? '' : '🔗') : '💬'}</div><div class="t"><b></b><span></span></div><div class="acts"></div>`;
      if (url && isImgUrl(url)) { const im = document.createElement('img'); im.className = 'ib-thumb'; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = url; im.onerror = () => { im.replaceWith(document.createTextNode('🖼')); }; row.querySelector('.ic').appendChild(im); }
      const b = row.querySelector('b');
      if (url) { const rest = it.text.replace(url, '').trim(); const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70); b.appendChild(a); if (rest) b.appendChild(document.createTextNode(' — ' + rest)); }
      else b.textContent = it.text || tr('(порожньо)');
      const sp = row.querySelector('.t span'); sp.textContent = it.name + ' · '; const ag = document.createElement('i'); ag.dataset.ago = it.at; ag.textContent = ago(it.at); ag.style.fontStyle = 'normal'; sp.appendChild(ag);
      const acts = row.querySelector('.acts');
      const btn = (txt, cls, act, title) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + cls; x.textContent = tr(txt); if (title) x.title = tr(title);
        x.onclick = () => {
          if (act === 'reject' && !confirm(tr('Відхилити пропозицію й повернути глядачу бали?'))) return;
          x.disabled = true;
          api('/api/inbox/' + encodeURIComponent(it.id), { json: { act } }).then(() => {
            if (act === 'use') {
              if (url) { setType('article'); dropUrl(url); const rest = it.text.replace(url, '').trim(); if (rest) toast('📥 ' + it.name + ': ' + rest); }
              else { toDrops(); setType('text'); const tt = document.querySelector('[data-opt="text.title"]'), ta = document.querySelector('[data-opt="text.text"]'); tt.value = tr('Від глядача') + ' ' + it.name; ta.value = it.text.slice(0, 2000); tt.dispatchEvent(new Event('input')); ta.dispatchEvent(new Event('input')); toast(tr('📥 Вставлено — глянь передпоказ і надсилай')); }
            } else toast(act === 'reject' ? tr('✕ Відхилено, бали повернуто') : tr('✓ Позначено переглянутим'));
          }).catch(e => { toast(e.message, true); x.disabled = false; });
        };
        acts.appendChild(x); };
      btn('▶ В дроп', 'primary', 'use', 'Вставити в дроп — далі передпоказ і надсилання як завжди');
      btn('✓', 'ghost', 'done', 'Переглянуто, без дропу (бали не повертаються)');
      btn('✕', 'ghost', 'reject', 'Відхилити й повернути глядачу бали');
      box.appendChild(row);
    }
  }
  function onInbox(d) {
    toast('📥 ' + d.name + ': ' + String(d.text || '').slice(0, 90));
    try { MDRender.chime('alert', 45); } catch {}
  }
  // налаштування скриньки (стрімер)
  function initInboxCfg() {
    if (!$('inboxBox')) return;
    $('ibCd').innerHTML = [[0, 'Без паузи'], [30, '30 с'], [60, '1 хв'], [120, '2 хв'], [300, '5 хв'], [600, '10 хв'], [1800, '30 хв']].map(([v, n]) => `<option value="${v}">${tr(n)}</option>`).join('');
    const save = body => api('/api/inbox/settings', { json: body }).then(r => { if (r.error) toast(r.error, true); else toast(tr('Збережено')); }).catch(e => toast(e.message, true));
    $('ibOn').onchange = e => save({ enabled: e.target.checked });
    $('ibSave').onclick = () => save({ title: $('ibTitle').value, cost: +$('ibCost').value, prompt: $('ibPrompt').value, cooldown: +$('ibCd').value });
  }
  let ibFilled = false;
  function drawInboxCfg(s) {
    const I = s.inbox; if (!I || !$('inboxBox')) return;
    $('ibOn').checked = I.enabled;
    if (!ibFilled || document.activeElement === document.body) { if (!['ibTitle', 'ibCost', 'ibPrompt'].includes(document.activeElement && document.activeElement.id)) { $('ibTitle').value = I.title; $('ibCost').value = I.cost; $('ibPrompt').value = I.prompt; $('ibCd').value = String(I.cooldown); } ibFilled = true; }
    const st0 = !I.connected ? tr('Спершу підключи Twitch у «OBS і посилання»') : I.needReconnect ? tr('Натисни ще раз «Підключити Twitch» в «OBS і посилання» — додався дозвіл на нагороди за бали')
      : !I.enabled ? tr('Вимкнено — нагорода на Twitch схована') : I.hasReward ? tr('Працює: глядачі бачать нагороду в балах каналу') + (I.items.length ? ' · ' + tr('чекають') + ': ' + I.items.length : '') : tr('Створюю нагороду…');
    $('ibSt').textContent = st0;
    $('ibErr').hidden = !I.error; $('ibErr').textContent = I.error ? '⚠️ ' + I.error : '';
  }
  // ═════ 📣 Анонси в Telegram (стрімер) ═════
  function initTg() {
    if (!$('tgBox')) return;
    $('tgDelay').innerHTML = [0, 1, 2, 3, 5, 10, 15].map(v => `<option value="${v}">${v ? v + ' ' + tr('хв') : tr('одразу')}</option>`).join('');
    const save = (body, ok) => api('/api/tg/settings', { json: body }).then(r => { if (ok) toast(r.tg && r.tg.error ? '⚠️ ' + r.tg.error : ok, !!(r.tg && r.tg.error)); return r; }).catch(e => { toast(e.message, true); throw e; });
    $('tgOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('📣 Анонси увімкнено') : tr('Анонси вимкнено'));
    $('tgLive').onchange = e => save({ onLive: e.target.checked }, tr('Збережено'));
    $('tgEnd').onchange = e => save({ onEnd: e.target.checked }, tr('Збережено'));
    $('tgPhoto').onchange = e => save({ photo: e.target.checked }, tr('Збережено'));
    $('tgPin').onchange = e => save({ pin: e.target.checked }, tr('Збережено'));
    $('tgSilent').onchange = e => save({ silent: e.target.checked }, tr('Збережено'));
    $('tgDelay').onchange = e => save({ delay: +e.target.value }, tr('Збережено'));
    $('tgSave').onclick = () => {
      const body = { chat: $('tgChat').value, check: true };
      if ($('tgToken').value.trim()) body.token = $('tgToken').value.trim();
      $('tgSave').disabled = true;
      save(body).then(r => { $('tgToken').value = ''; const t = r.tg; toast(t.error ? '⚠️ ' + t.error : '✅ ' + tr('Бот') + ' @' + t.bot + (t.chatTitle ? ' → ' + t.chatTitle : ''), !!t.error); }).catch(() => {}).finally(() => { $('tgSave').disabled = false; });
    };
    const post = (kind, extra = {}, okMsg) => api('/api/tg/post', { json: { kind, ...extra } }).then(() => toast(okMsg)).catch(e => toast(e.message, true));
    $('tgTest').onclick = () => post('test', {}, tr('✉️ Тестове повідомлення надіслано'));
    $('tgNow').onclick = () => confirm(tr('Опублікувати анонс стріму в Telegram зараз?')) && post('live', {}, tr('📣 Анонс опубліковано'));
    $('tgCustomSend').onclick = () => { const text = $('tgCustom').value.trim(); if (!text) return toast(tr('Напиши текст анонсу'), true); confirm(tr('Опублікувати цей пост у Telegram?')) && post('custom', { text }, tr('✈️ Пост опубліковано')).then(() => { $('tgCustom').value = ''; }); };
    $('tgSaveText').onclick = () => save({ liveText: $('tgLiveText').value, endText: $('tgEndText').value, button: $('tgBtn').value }, tr('Збережено'));
    $('tgReset').onclick = () => { const t = st && st.tg; if (!t) return; $('tgLiveText').value = t.defLive; $('tgEndText').value = t.defEnd; tgPreview(); };
    ['tgLiveText', 'tgBtn'].forEach(id => $(id).addEventListener('input', tgPreview));
    const bak = (body, ok) => api('/api/tg/backup', { json: body }).then(r => { if (ok) toast(ok); return r; }).catch(e => toast(e.message, true));
    $('tgBakFind').onclick = () => { $('tgBakFind').disabled = true; bak({ find: true, on: true }, tr('✅ Чат знайдено — бот надіслав тобі повідомлення')).finally(() => { $('tgBakFind').disabled = false; }); };
    $('tgBakForget').onclick = () => confirm(tr('Більше не надсилати копії в цей чат?')) && bak({ forget: true }, tr('Відв\'язано'));
    $('tgBakOn').onchange = e => bak({ on: e.target.checked }, e.target.checked ? tr('🗄 Щоденні копії увімкнено') : tr('Щоденні копії вимкнено'));
    $('tgBakNow').onclick = () => { $('tgBakNow').disabled = true; bak({ now: true }, tr('🗄 Копію надіслано в Telegram')).finally(() => { $('tgBakNow').disabled = false; }); };
    // ✈️ режим: від свого акаунту чи через бота
    for (const b of $('tgMode').querySelectorAll('button')) b.onclick = () => save({ mode: b.dataset.v }, b.dataset.v === 'user' ? tr('👤 Публікуватиму від твого акаунту') : tr('🤖 Публікуватиму через бота'));
    const busy = (id, p) => { $(id).disabled = true; return p.finally(() => { $(id).disabled = false; }); };
    $('tgSendCode').onclick = () => busy('tgSendCode', api('/api/tg/user/code', { json: { apiId: $('tgApiId').value.trim(), apiHash: $('tgApiHash').value.trim(), phone: $('tgPhone').value.trim() } })
      .then(r => { toast(r.viaApp ? tr('✉️ Код надіслано в Telegram (чат «Telegram»)') : tr('✉️ Код надіслано SMS')); $('tgApiHash').value = ''; $('tgPhone').value = ''; setTimeout(() => $('tgCode').focus(), 100); })
      .catch(e => toast(e.message, true)));
    const signed = r => { toast('✅ ' + tr('Увійшов як') + ' ' + ((r.me && r.me.name) || '')); $('tgCode').value = ''; $('tgPass').value = ''; tgTargets(); };
    $('tgSignIn').onclick = () => busy('tgSignIn', api('/api/tg/user/signin', { json: { code: $('tgCode').value } })
      .then(r => { if (r.password) { toast(tr('🔐 Потрібен хмарний пароль')); setTimeout(() => $('tgPass').focus(), 100); } else signed(r); }).catch(e => toast(e.message, true)));
    $('tgCode').onkeydown = e => { if (e.key === 'Enter') $('tgSignIn').click(); };
    $('tgPassOk').onclick = () => busy('tgPassOk', api('/api/tg/user/password', { json: { password: $('tgPass').value } }).then(signed).catch(e => toast(e.message, true)));
    $('tgPass').onkeydown = e => { if (e.key === 'Enter') $('tgPassOk').click(); };
    $('tgUCancel').onclick = $('tgUCancel2').onclick = () => api('/api/tg/user/cancel', { json: {} }).catch(() => {});
    $('tgLogout').onclick = () => confirm(tr('Вийти з акаунту Telegram у Mod Drop? Анонси від твого імені перестануть публікуватись.')) && api('/api/tg/user/logout', { json: {} }).then(() => toast(tr('Вийшов з Telegram'))).catch(e => toast(e.message, true));
    $('tgTargetsLoad').onclick = () => tgTargets(true);
    $('tgTarget').onchange = e => e.target.value && api('/api/tg/user/target', { json: { id: e.target.value } }).then(r => toast('✅ ' + tr('Публікуватиму в') + ' ' + r.tg.user.target.title)).catch(er => toast(er.message, true));
    $('tgTestU').onclick = () => post('test', {}, tr('✉️ Тестове повідомлення надіслано'));
    initAnn();
  }
  // список каналів і груп, де акаунт може публікувати
  let tgTargetsGot = false;
  function tgTargets(loud) {
    const sel = $('tgTarget'); if (!sel) return;
    return api('/api/tg/user/targets').then(r => {
      tgTargetsGot = true;
      const cur = st && st.tg && st.tg.user && st.tg.user.target;
      sel.innerHTML = `<option value="">${tr('— вибери канал чи групу —')}</option>` + r.list.map(x => `<option value="${x.id}">${x.broadcast ? '📢' : '👥'} ${esc(x.title)}${x.username ? ' · @' + esc(x.username) : ''}</option>`).join('');
      if (cur) sel.value = cur.id;
      if (loud) toast(r.list.length ? tr('Знайдено') + ': ' + r.list.length : tr('Немає каналів, де ти можеш публікувати'), !r.list.length);
    }).catch(e => loud && toast(e.message, true));
  }
  // як виглядатиме пост (приблизно, з поточною назвою стріму)
  function tgPreview() {
    const t = st && st.tg; if (!t) return;
    const live = st.live || {}, ch = (cfg && cfg.channel) || '', v = { channel: ch, title: live.title || tr('Назва стріму'), game: live.game || tr('Гра'), link: 'https://twitch.tv/' + ch, time: '20:00', duration: '3:12:45' };
    const txt = $('tgLiveText').value.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)).trim();
    const [a, ...b] = txt.split('\n');
    const pv = $('tgPv'); pv.innerHTML = '';
    const bub = document.createElement('div'); bub.className = 'tg-bub';
    if (t.photo) { const ph = document.createElement('div'); ph.className = 'tg-ph'; ph.textContent = '🖼 ' + tr('превʼю стріму'); bub.appendChild(ph); }
    const tx = document.createElement('div'); tx.className = 'tg-tx'; const bb = document.createElement('b'); bb.textContent = a || ''; tx.appendChild(bb); if (b.length) tx.appendChild(document.createTextNode('\n' + b.join('\n'))); bub.appendChild(tx);
    if ($('tgBtn').value.trim()) {
      if (t.mode === 'user') { if (txt.includes(v.link)) { pv.appendChild(bub); return; } const a = document.createElement('a'); a.textContent = $('tgBtn').value.trim(); a.style.color = '#6ab3f3'; tx.appendChild(document.createTextNode('\n\n👉 ')); tx.appendChild(a); }
      else { const k = document.createElement('div'); k.className = 'tg-kb'; k.textContent = $('tgBtn').value.trim(); bub.appendChild(k); }
    }
    pv.appendChild(bub);
  }
  let tgFilled = false;
  function drawTg(s) {
    const t = s.tg; if (!t || !$('tgBox')) return;
    const own = !!t.own, user = t.mode === 'user', U = t.user || {}, acc = own || user;   // own — модер: свій акаунт завжди, бот спільний
    for (const b of $('tgMode').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === t.mode);
    $('tgUserBox').hidden = !acc; $('tgBotBox').hidden = own || user; $('tgOwnHint').hidden = !own;
    $('tgUStart').hidden = !acc || U.logged || !!U.step; $('tgUCode').hidden = U.step !== 'code'; $('tgUPass').hidden = U.step !== 'password'; $('tgUIn').hidden = !U.logged;
    $('tgUHow').open = acc && !U.logged && !U.hasApp;
    if (document.activeElement !== $('tgApiId')) $('tgApiId').value = U.apiId || '';
    $('tgApiHash').placeholder = U.hasApp ? tr('збережено — встав новий, щоб замінити') : '0123456789abcdef…';
    $('tgCodeLbl').textContent = (U.viaApp ? tr('Код з Telegram (прийшов у чат «Telegram» на') : tr('Код з SMS (на')) + ' ' + (U.phone || '') + ')';
    $('tgPassLbl').textContent = tr('Хмарний пароль (двоетапна перевірка)') + (U.hint ? ` · ${tr('підказка')}: ${U.hint}` : '');
    if (U.logged) {
      $('tgMeName').textContent = (U.me && U.me.name) || tr('Твій акаунт');
      $('tgMeUser').textContent = (U.me && U.me.username ? '@' + U.me.username + ' · ' : '') + (U.target ? tr('публікую в') + ' ' + U.target.title : tr('вибери канал нижче'));
      if (!tgTargetsGot) tgTargets();
      else if (U.target && $('tgTarget').value !== U.target.id) $('tgTarget').value = U.target.id;
    } else tgTargetsGot = false;
    $('tgBtnLbl').textContent = user ? tr('Посилання під постом (текст)') : tr('Кнопка під постом');
    $('tgBakBotNote').hidden = !user || t.hasToken;
    $('tgOn').checked = t.enabled; $('tgLive').checked = t.onLive; $('tgEnd').checked = t.onEnd; $('tgPhoto').checked = t.photo; $('tgPin').checked = t.pin; $('tgSilent').checked = t.silent;
    $('tgDelay').value = String(t.delay);
    const ae = document.activeElement && document.activeElement.id;
    if (!tgFilled) { $('tgLiveText').value = t.liveText; $('tgEndText').value = t.endText; $('tgBtn').value = t.button; tgFilled = true; }
    if (ae !== 'tgChat') $('tgChat').value = t.chat || '';
    $('tgToken').placeholder = t.hasToken ? tr('збережено — встав новий, щоб замінити') : '123456789:AAH…';
    $('tgSub').textContent = own ? (U.logged ? '👤 ' + ((U.me && U.me.name) || '') + (U.target ? ' → ' + U.target.title : '') : t.hasBot ? '🤖 ' + tr('через бота стрімера') : '') : user ? (U.logged ? '👤 ' + ((U.me && U.me.name) || '') + (U.target ? ' → ' + U.target.title : '') : '') : t.bot ? '@' + t.bot + (t.chatTitle ? ' → ' + t.chatTitle : '') : '';
    $('tgSt').textContent = user && !U.logged ? tr('Увійди у свій акаунт вище') : user && !U.target ? tr('Вибери канал, куди публікувати') : !user && !t.hasToken ? tr('Додай токен бота й канал нижче') : !user && !t.chat ? tr('Вкажи канал чи групу') : !t.enabled ? tr('Вимкнено') :
      t.last && s.live && s.live.live && t.last.since === (s.live.since || 0) ? tr('📣 Анонс цього стріму вже опубліковано') : t.onLive ? tr('Чекаю на старт стріму') + (t.delay ? ` (+${t.delay} ${tr('хв')})` : '') : tr('Автоматичний пост вимкнено — можна публікувати вручну');
    $('tgErr').hidden = !t.error; $('tgErr').textContent = t.error ? '⚠️ ' + t.error : '';
    tgPreview(); drawAnn(s);
    const B = t.backup || {};
    $('tgBakSteps').hidden = !!B.has; $('tgBakRow').hidden = $('tgBakNowRow').hidden = $('tgBakForget').hidden = !B.has;
    $('tgBakFind').textContent = B.has ? tr('🔎 Знайти чат ще раз') : tr('🔎 Знайти мій чат');
    $('tgBakOn').checked = !!B.on;
    $('tgBakSt').textContent = (B.chatName ? tr('Чат') + ': ' + B.chatName + ' · ' : '') + (B.last ? tr('остання копія') + ' ' + new Date(B.last).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : tr('копій ще не було'));
    $('tgBakErr').hidden = !B.error; $('tgBakErr').textContent = B.error ? '⚠️ ' + B.error : '';
  }
