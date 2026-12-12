// Панель Mod Drop — частина «04-croc». 🐊 Крокодил: загадка з емодзі на стрімі (модери) і налаштування (стрімер).
  let crocOpen = false;
  function initCroc() {
    if (!$('crocBtn')) return;
    $('crocBtn').onclick = () => { crocOpen = !crocOpen; renderCroc(st); };
    $('crocX').onclick = () => { crocOpen = false; renderCroc(st); };
    $('crocAns').onclick = () => { const K = st && st.croc; if (K && K.live) $('crocAns').classList.toggle('word-hid') ? ($('crocAns').textContent = '•••') : ($('crocAns').textContent = K.live.answers.join(' / ')); };
    const go = json => api('/api/croc/start', { json }).then(() => toast(tr('🐊 Загадка на стрімі — чат вгадує'))).catch(er => toast(er.message, true));
    $('crocRand').onclick = () => go({});
    $('crocSeries').onclick = () => go({ rounds: 5 });
    $('crocForm').onsubmit = e => {
      e.preventDefault();
      if (!$('crocEm').value.trim() || !$('crocAn').value.trim()) return toast(tr('Впиши емодзі й відповідь'), true);
      go({ emoji: $('crocEm').value, answer: $('crocAn').value }).then(() => { $('crocEm').value = ''; $('crocAn').value = ''; });
    };
    $('crocHint').onclick = () => api('/api/croc/hint', { json: {} }).then(() => toast(tr('💡 Підказку відкрито'))).catch(er => toast(er.message, true));
    $('crocSkip').onclick = () => api('/api/croc/skip', { json: {} }).catch(er => toast(er.message, true));
    $('crocStop').onclick = () => confirm(tr('Зупинити гру без переможця?')) && api('/api/croc/stop', { json: {} }).catch(er => toast(er.message, true));
  }
  let crocShown = '';
  function renderCroc(s) {
    const K = s && s.croc; if (!K || !$('crocBtn')) return;
    $('crocBtn').hidden = !K.enabled;
    $('crocBtn').classList.toggle('on', !!K.live);
    $('crocBox').hidden = !(K.enabled && crocOpen);
    if ($('crocBox').hidden) return;
    const L = K.live;
    $('crocLive').hidden = !L; $('crocIdle').hidden = !!L;
    if (!L) { $('crocSub').textContent = `${tr('загадок у базі')}: ${K.dict + K.ownCount}`; crocShown = ''; return; }
    if (crocShown !== L.emoji) { crocShown = L.emoji; $('crocAns').classList.add('word-hid'); $('crocAns').textContent = '•••'; }
    const left = Math.max(0, Math.round((L.endsAt - Date.now()) / 1000));
    $('crocSub').textContent = `${L.rounds > 1 ? `${L.round}/${L.rounds} · ` : ''}${tr('лишилось')} ~${left} ${tr('с')}`;
    $('crocEmo').textContent = L.emoji;
    $('crocMask').textContent = L.mask;
  }
  function initCrocCfg() {
    if (!$('crocCfgBox')) return;
    const save = (b, ok) => api('/api/croc/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('ccOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('🐊 Крокодил увімкнено') : tr('Гру вимкнено'));
    $('ccSec').onchange = e => save({ seconds: +e.target.value }, tr('Збережено'));
    $('ccStart').onchange = e => save({ chatStart: e.target.value }, tr('Збережено'));
    $('ccGap').onchange = e => save({ chatGap: +e.target.value }, tr('Збережено'));
    $('ccChat').onchange = e => save({ chat: e.target.checked }, tr('Збережено'));
    $('ccMascot').onchange = e => save({ mascot: e.target.checked }, tr('Збережено'));
    $('ccOwnOnly').onchange = e => save({ ownOnly: e.target.checked }, tr('Збережено'));
    $('ccOwnSave').onclick = () => save({ own: $('ccOwn').value }).then(r => { if (!r) return; $('ccOwn').dataset.dirty = ''; toast(`${tr('Збережено загадок')}: ${r.croc.ownCount}`); });
    $('ccOwn').oninput = () => { $('ccOwn').dataset.dirty = '1'; };
    $('ccReset').onclick = () => confirm(tr('Обнулити таблицю відгадувачів?')) && save({ resetStats: true }, tr('Обнулено'));
  }
  function drawCrocCfg(s) {
    const K = s.croc; if (!K || !$('crocCfgBox')) return;
    $('ccOn').checked = K.enabled; $('ccSec').value = String(K.seconds); $('ccStart').value = K.chatStart; $('ccGap').value = String(K.chatGap);
    $('ccChat').checked = K.chat; $('ccMascot').checked = K.mascot; $('ccOwnOnly').checked = K.ownOnly;
    $('ccDict').textContent = `${tr('У вбудованій базі')} ${K.dict} ${tr('загадок')}${K.ownCount ? `, ${tr('твоїх')}: ${K.ownCount}` : ''}`;
    if (!$('ccOwn').dataset.dirty) $('ccOwn').value = K.own || '';
    const tb = $('ccTop'); tb.innerHTML = '';
    if (!K.top.length) { tb.innerHTML = `<tr><td class="dim" colspan="3">${tr('Ще ніхто не вгадував')}</td></tr>`; return; }
    K.top.forEach((x, i) => { const r = document.createElement('tr'); for (const v of [['🥇', '🥈', '🥉'][i] || (i + 1) + '.', x.name, x.w]) { const td = document.createElement('td'); td.textContent = v; r.appendChild(td); } tb.appendChild(r); });
  }
  Object.assign(I18N.en, {"🐊 Загадка на стрімі — чат вгадує": "🐊 Riddle is on stream — chat is guessing", "Впиши емодзі й відповідь": "Enter emoji and the answer", "💡 Підказку відкрито": "💡 Hint revealed",
    "Зупинити гру без переможця?": "Stop the game without a winner?", "загадок у базі": "riddles in the base", "🐊 Крокодил увімкнено": "🐊 Crocodile enabled", "Збережено загадок": "Riddles saved",
    "У вбудованій базі": "Built-in base has", "загадок": "riddles", "с": "s"});
