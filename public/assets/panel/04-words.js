// Панель Mod Drop — частина «04-words». 🔤 Слово дня: запуск раунду (модери) і налаштування (стрімер).
  let wordOpen = false;
  function initWords() {
    $('wordBtn').onclick = () => { wordOpen = !wordOpen; renderWords(st); };
    $('wordX').onclick = () => { wordOpen = false; renderWords(st); };
    $('wordAns').onclick = () => { const W = st && st.words; if (W && W.live) $('wordAns').classList.toggle('word-hid') ? ($('wordAns').textContent = '•••••') : ($('wordAns').textContent = W.live.answer); };
    $('wordForm').onsubmit = e => {
      e.preventDefault();
      const b = $('wordForm').querySelector('[type=submit]'); b.disabled = true;
      api('/api/words/start', { json: { word: $('wordOwn').value } })
        .then(() => { toast(tr('🔤 Раунд почався — чат вгадує')); $('wordOwn').value = ''; })
        .catch(er => toast(er.message, true)).finally(() => { b.disabled = false; });
    };
    $('wordHint').onclick = () => api('/api/words/hint', { json: {} }).then(() => toast(tr('💡 Літеру відкрито'))).catch(er => toast(er.message, true));
    $('wordStop').onclick = () => confirm(tr('Зупинити раунд без переможця?')) && api('/api/words/stop', { json: {} }).catch(er => toast(er.message, true));
  }
  let wordShown = '';
  function renderWords(s) {
    const W = s && s.words; if (!W) return;
    $('wordBtn').hidden = !W.enabled;
    $('wordBtn').classList.toggle('on', !!W.live);
    $('wordBox').hidden = !(W.enabled && wordOpen);
    if ($('wordBox').hidden) return;
    const L = W.live;
    $('wordLive').hidden = !L; $('wordForm').hidden = !!L;
    if (!L) { $('wordSub').textContent = tr('без слова — випадкове зі словника'); wordShown = ''; return; }
    if (wordShown !== L.answer) { wordShown = L.answer; $('wordAns').classList.add('word-hid'); $('wordAns').textContent = '•••••'; }
    const left = Math.max(0, Math.round((L.endsAt - Date.now()) / 1000));
    $('wordSub').textContent = `${tr('спроб')}: ${L.count} · ${tr('гравців')}: ${L.players} · ${tr('лишилось')} ~${Math.ceil(left / 60)} ${tr('хв')}`;
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    $('wordRows').innerHTML = L.guesses.slice(-4).map(g => `<div class="word-row">${[...g.w].map((c, i) => `<i class="s${g.res[i]}">${esc(c)}</i>`).join('')}<span>${esc(g.name)}</span></div>`).join('') || `<div class="dim">${tr('Чекаємо перших слів з чату…')}</div>`;
  }
  function initWordsCfg() {
    if (!$('wordCfgBox')) return;
    $('wcMin').innerHTML = [2, 3, 5, 7, 10, 15].map(v => `<option value="${v}">${v} ${tr('хв')}</option>`).join('');
    $('wcCd').innerHTML = [[0, 'без паузи'], [5, '5 с'], [10, '10 с'], [15, '15 с'], [30, '30 с'], [60, '1 хв']].map(([v, n]) => `<option value="${v}">${tr(n)}</option>`).join('');
    const save = (b, ok) => api('/api/words/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('wcOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('🔤 Слово дня увімкнено') : tr('Гру вимкнено'));
    $('wcMin').onchange = e => save({ minutes: +e.target.value }, tr('Збережено'));
    $('wcCd').onchange = e => save({ cooldown: +e.target.value }, tr('Збережено'));
    $('wcPos').onchange = e => save({ pos: e.target.value }, tr('Збережено'));
    $('wcAuto').onchange = e => save({ autoHint: e.target.checked }, tr('Збережено'));
    $('wcStart').onchange = e => save({ chatStart: e.target.value }, tr('Збережено'));
    $('wcGap').onchange = e => save({ chatGap: +e.target.value }, tr('Збережено'));
    $('wcChat').onchange = e => save({ chat: e.target.checked }, tr('Збережено'));
    $('wcExtraSave').onclick = () => save({ extra: $('wcExtra').value }).then(r => { if (!r) return; $('wcExtra').dataset.dirty = ''; toast(`${tr('Збережено слів')}: ${r.words.extra}`); });
    $('wcExtra').oninput = () => { $('wcExtra').dataset.dirty = '1'; };
    $('wcReset').onclick = () => confirm(tr('Обнулити таблицю відгадувачів?')) && save({ reset: true }, tr('Обнулено'));
  }
  function drawWordsCfg(s) {
    const W = s.words; if (!W || !$('wordCfgBox')) return;
    $('wcOn').checked = W.enabled; $('wcMin').value = String(W.minutes); $('wcCd').value = String(W.cooldown); $('wcPos').value = W.pos; $('wcAuto').checked = W.autoHint; $('wcStart').value = W.chatStart || 'all'; $('wcGap').value = String(W.chatGap ?? 2); $('wcChat').checked = W.chat;
    $('wcDict').textContent = `${tr('У вбудованому словнику')} ${W.dict} ${tr('слів')}${W.extra ? `, ${tr('твоїх')}: ${W.extra}` : ''}`;
    if (!$('wcExtra').dataset.dirty && W.extraList) $('wcExtra').value = W.extraList.join(' ');
    const tb = $('wcTop'); tb.innerHTML = '';
    if (!W.top.length) { tb.innerHTML = `<tr><td class="dim" colspan="4">${tr('Ще ніхто не вгадував')}</td></tr>`; return; }
    W.top.forEach((x, i) => { const r = document.createElement('tr'); for (const v of [['🥇', '🥈', '🥉'][i] || (i + 1) + '.', x.name, x.w, x.g]) { const td = document.createElement('td'); td.textContent = v; r.appendChild(td); } tb.appendChild(r); });
  }
  Object.assign(I18N.en, {"у чаті": "in chat", "Хто може сам запустити раунд з випадковим словом": "Who can start a round with a random word", "усі глядачі": "all viewers", "лише модери": "mods only", "ніхто": "nobody", "⏳ Пауза між раундами": "⏳ Pause between rounds", "Для глядачів після кінця раунду (модерам не діє)": "For viewers after a round ends (not for mods)", "без паузи": "no pause"});
