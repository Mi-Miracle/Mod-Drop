  // ═════ 🎮 «Вгадай гру» (модери) і налаштування + 🌻 насінинки (стрімер) ═════
  let guessOpen = false, guessShown = '';
  function initGuess() {
    if (!$('guessBtn')) return;
    $('guessBtn').onclick = () => { guessOpen = !guessOpen; renderGuess(st); };
    $('guessX').onclick = () => { guessOpen = false; renderGuess(st); };
    $('guessAns').onclick = () => { const G = st && st.guess; if (G && G.live) $('guessAns').classList.toggle('word-hid') ? ($('guessAns').textContent = '•••') : ($('guessAns').textContent = G.live.answer); };
    const go = json => { $('guessRand').disabled = true; return api('/api/guess/start', { json }).then(() => toast(tr('🎮 Гра на стрімі — чат вгадує'))).catch(er => toast(er.message, true)).finally(() => { $('guessRand').disabled = false; }); };
    $('guessRand').onclick = () => go({});
    $('guessForm').onsubmit = e => { e.preventDefault(); if (!$('guessTitle').value.trim()) return toast(tr('Впиши назву гри'), true); go({ title: $('guessTitle').value, aliases: $('guessAl').value.replace(/,/g, '|') }).then(() => { $('guessTitle').value = ''; $('guessAl').value = ''; }); };
    $('guessHint').onclick = () => api('/api/guess/hint', { json: {} }).then(() => toast(tr('💡 Підказку відкрито'))).catch(er => toast(er.message, true));
    $('guessStop').onclick = () => confirm(tr('Зупинити гру без переможця?')) && api('/api/guess/stop', { json: {} }).catch(er => toast(er.message, true));
  }
  function renderGuess(s) {
    const G = s && s.guess; if (!G || !$('guessBtn')) return;
    $('guessBtn').hidden = !G.enabled || (cfg.deny || []).includes('games');
    $('guessBtn').classList.toggle('on', !!G.live);
    $('guessBox').hidden = !(G.enabled && guessOpen);
    if ($('guessBox').hidden) return;
    const L = G.live;
    $('guessLive').hidden = !L; $('guessIdle').hidden = !!L;
    if (!L) { $('guessSub').textContent = G.loading ? tr('шукаю скрін у Steam…') : `${tr('ігор у списку')}: ${G.dict + G.ownCount}`; guessShown = ''; return; }
    if (guessShown !== L.img) { guessShown = L.img; $('guessAns').classList.add('word-hid'); $('guessAns').textContent = '•••'; $('guessImg').src = L.img; }
    $('guessSub').textContent = `${tr('лишилось')} ~${Math.max(0, Math.round((L.endsAt - Date.now()) / 1000))} ${tr('с')}`;
    $('guessMask').textContent = L.mask;
  }
  function initGuessCfg() {
    if (!$('guessCfgBox')) return;
    const save = (b, ok) => api('/api/guess/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('gcOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('🎮 «Вгадай гру» увімкнено') : tr('Гру вимкнено'));
    $('gcSec').onchange = e => save({ seconds: +e.target.value }, tr('Збережено'));
    $('gcStart').onchange = e => save({ chatStart: e.target.value }, tr('Збережено'));
    $('gcGap').onchange = e => save({ chatGap: +e.target.value }, tr('Збережено'));
    $('gcChat').onchange = e => save({ chat: e.target.checked }, tr('Збережено'));
    $('gcOwnOnly').onchange = e => save({ ownOnly: e.target.checked }, tr('Збережено'));
    $('gcOwn').oninput = () => { $('gcOwn').dataset.dirty = '1'; };
    $('gcOwnSave').onclick = () => save({ own: $('gcOwn').value }).then(r => { if (!r) return; $('gcOwn').dataset.dirty = ''; toast(`${tr('Збережено ігор')}: ${r.guess.ownCount}`); });
    $('gcReset').onclick = () => confirm(tr('Обнулити таблицю знавців ігор?')) && save({ resetStats: true }, tr('Обнулено'));
    initSeedsCfg();
  }
  const topRows = (tb, list, val) => {
    tb.innerHTML = '';
    if (!list.length) { tb.innerHTML = `<tr><td class="dim" colspan="3">${tr('Поки порожньо')}</td></tr>`; return; }
    list.forEach((x, i) => { const r = document.createElement('tr'); for (const v of [['🥇', '🥈', '🥉'][i] || (i + 1) + '.', x.name, val(x)]) { const td = document.createElement('td'); td.textContent = v; r.appendChild(td); } tb.appendChild(r); });
  };
  function drawGuessCfg(s) {
    const G = s.guess; if (!G || !$('guessCfgBox')) return;
    $('gcOn').checked = G.enabled; $('gcSec').value = String(G.seconds); $('gcStart').value = G.chatStart; $('gcGap').value = String(G.chatGap);
    $('gcChat').checked = G.chat; $('gcOwnOnly').checked = G.ownOnly;
    $('gcDict').textContent = `${tr('У вбудованому списку')} ${G.dict} ${tr('ігор')}${G.ownCount ? `, ${tr('твоїх')}: ${G.ownCount}` : ''}`;
    if (!$('gcOwn').dataset.dirty) $('gcOwn').value = G.own || '';
    topRows($('gcTop'), G.top, x => x.w);
    drawSeedsCfg(s);
  }
  // 🌻 насінинки
  const WIN_LBL = { duel: '⚔️ Дуель', words: '🔤 Слово дня', croc: '🐊 Крокодил', guess: '🎮 Вгадай гру', pet: '🐣 Догляд за тамагочі' };
  let seedShop = null;
  function initSeedsCfg() {
    const save = (b, ok) => api('/api/seeds/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('scOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('🌻 Насінинки увімкнено') : tr('Насінинки вимкнено'));
    $('scLive').onchange = e => save({ liveOnly: e.target.checked }, tr('Збережено'));
    $('scChat').onchange = e => save({ chat: e.target.checked }, tr('Збережено'));
    for (const [id, k] of [['scName', 'name'], ['scIcon', 'icon'], ['scPer', 'perMin']]) $(id).onchange = e => save({ [k]: k === 'perMin' ? +e.target.value : e.target.value }, tr('Збережено'));
    $('scAdd').onclick = () => { seedShop = seedShop || []; seedShop.push({ title: '', cost: 100, kind: 'fx' }); drawShop(); };
    $('scSave').onclick = () => {
      const win = {}; $$('#scWin input').forEach(i => { win[i.dataset.k] = +i.value; });
      save({ win, shop: (seedShop || []).filter(x => x.cost > 0) }, tr('💾 Збережено')).then(r => { if (r) { seedShop = null; drawSeedsCfg({ seeds: r.seeds }); } });
    };
    $('scReset').onclick = () => confirm(tr('Обнулити насінинки ВСІМ глядачам?')) && save({ reset: true }, tr('Обнулено'));
    $('scGive').onsubmit = e => { e.preventDefault(); api('/api/seeds/give', { json: { login: $('scGLogin').value, n: +$('scGN').value } }).then(r => { toast(`🎁 ${tr('Тепер у глядача')}: ${r.n}`); $('scGN').value = ''; }).catch(er => toast(er.message, true)); };
  }
  let seedKinds = {};
  function drawShop() {
    const box = $('scShop'); box.innerHTML = '';
    (seedShop || []).forEach((x, i) => {
      const row = document.createElement('div'); row.className = 'seed-row';
      row.innerHTML = `<b>${i + 1}.</b><input class="input" maxlength="50" placeholder="${tr('Назва')}"><input class="input" type="number" min="1" style="width:90px"><select class="input"></select>`;
      const [t, c, k] = row.querySelectorAll('input,select');
      t.value = x.title; c.value = x.cost; k.innerHTML = Object.entries(seedKinds).map(([v, l]) => `<option value="${v}">${l}</option>`).join(''); k.value = x.kind;
      t.oninput = () => { x.title = t.value; }; c.oninput = () => { x.cost = +c.value; }; k.onchange = () => { x.kind = k.value; };
      row.appendChild(btn('✕', 'ghost', () => { seedShop.splice(i, 1); drawShop(); }, tr('Прибрати')));
      box.appendChild(row);
    });
  }
  function drawSeedsCfg(s) {
    const S = s.seeds; if (!S || !$('seedCfgBox')) return;
    seedKinds = S.kinds || seedKinds;
    $('scOn').checked = S.enabled; $('scLive').checked = S.liveOnly; $('scChat').checked = S.chat;
    if (document.activeElement !== $('scName')) $('scName').value = S.name;
    if (document.activeElement !== $('scIcon')) $('scIcon').value = S.icon;
    if (document.activeElement !== $('scPer')) $('scPer').value = S.perMin;
    $('scCol').textContent = S.icon;
    if (!$('scWin').contains(document.activeElement)) $('scWin').innerHTML = Object.entries(S.win).map(([k, v]) => `<label class="seed-w"><span>${WIN_LBL[k] || k}</span><input class="input" type="number" min="0" data-k="${k}" value="${v}" style="width:80px"></label>`).join('');
    if (!seedShop) { seedShop = S.shop.map(x => ({ ...x })); drawShop(); }
    topRows($('scTop'), S.top, x => x.n);
  }
