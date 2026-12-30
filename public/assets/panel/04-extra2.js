  // ═════ v3.35: 🏁 перегони, ❌⭕ хрестики, 🗺 мапа, 🤖 бот чату, 🔗 молоді акаунти, 🖥 запуск, 🍩 Donatello, 🎵 музика, 🧩 колаж, 🎙 голосові ═════
  const fmtMS = s => { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const owner2 = () => me && (me.role === 'broadcaster' || me.super);

  // ── 🏁 перегони ──
  let raceOpen = false;
  function initRace() {
    if (!$('raceBtn')) return;
    $('raceBtn').onclick = () => { raceOpen = !raceOpen; renderGames2(st); };
    $('raceX').onclick = () => { raceOpen = false; renderGames2(st); };
    const go = action => api('/api/race', { json: { action } }).catch(er => toast(er.message, true));
    $('raceStart').onclick = () => go('start').then(r => r && toast('🏁 ' + tr('Ставки відкрито')));
    $('raceGo').onclick = () => go('go');
    $('raceStop').onclick = () => confirm(tr('Скасувати перегони й повернути всі ставки?')) && go('stop');
  }
  // ── ❌⭕ ──
  let tttOpen = false;
  function initTtt() {
    if (!$('tttBtn')) return;
    $('tttBtn').onclick = () => { tttOpen = !tttOpen; renderGames2(st); };
    $('tttX').onclick = () => { tttOpen = false; renderGames2(st); };
    $('tttStart').onclick = () => api('/api/ttt', { json: { action: 'start' } }).catch(er => toast(er.message, true));
    $('tttStop').onclick = () => api('/api/ttt', { json: { action: 'stop' } }).catch(er => toast(er.message, true));
    $('tttGrid').onclick = e => { const c = e.target.closest('[data-c]'); if (c) api('/api/ttt', { json: { action: 'move', cell: +c.dataset.c } }).catch(er => toast(er.message, true)); };
    $('geoBtn').onclick = () => api('/api/geo', { json: { action: 'show' } }).then(r => toast(`🗺 ${tr('Мапа на стрімі')} · ${r.geo.people} ${tr('глядачів')}`)).catch(er => toast(er.message, true));
  }
  function renderGames2(s) {
    if (!s || !$('raceBtn')) return;
    const games = !(cfg.deny || []).includes('games');
    const R = s.race, T = s.ttt, G = s.geo;
    if (R) {
      $('raceBtn').hidden = !R.enabled || !games || !R.seeds; $('raceBtn').classList.toggle('on', !!R.live);
      $('raceBox').hidden = !(raceOpen && R.enabled);
      if (!$('raceBox').hidden) {
        const L = R.live;
        $('raceStart').hidden = !!L; $('raceGo').hidden = !(L && L.phase === 'bet'); $('raceStop').hidden = !(L && (L.phase === 'bet' || L.phase === 'run'));
        $('raceSub').textContent = !L ? '' : L.phase === 'bet' ? `${tr('ставки')} · ${tr('лишилось')} ~${Math.max(0, Math.round((L.endsAt - Date.now()) / 1000))} ${tr('с')} · ${L.bettors} ${tr('гравців')}` : L.phase === 'run' ? tr('забіг!') : tr('фініш');
        $('racePots').innerHTML = L ? L.racers.map((r, i) => `<span class="race-pot">${i + 1}. ${r.e} ${esc(r.n)} <b>${L.pots[i] || 0} ${R.icon}</b></span>`).join('') : '';
      }
    }
    if (T) {
      $('tttBtn').hidden = !T.enabled || !games; $('tttBtn').classList.toggle('on', !!T.live && !T.live.result);
      $('tttBox').hidden = !(tttOpen && T.enabled);
      if (!$('tttBox').hidden) {
        const L = T.live, b = L ? L.board : Array(9).fill('');
        $('tttGrid').innerHTML = b.map((c, i) => `<button type="button" data-c="${i}" class="${c}" ${c || !L || L.turn !== 'streamer' || !owner2() ? 'disabled' : ''}>${c === 'x' ? '❌' : c === 'o' ? '⭕' : L && L.turn === 'chat' && L.votes[i] ? `<small>${L.votes[i]}</small>` : i + 1}</button>`).join('');
        $('tttSub').textContent = !L ? '' : L.result ? (L.result.who === 'x' ? tr('чат переміг') : L.result.who === 'o' ? tr('стрімер переміг') : tr('нічия')) : L.turn === 'chat' ? `${tr('хід чату')} · ${L.voters} ${tr('голосів')}` : (owner2() ? tr('твій хід — клікни клітинку') : tr('хід стрімера'));
      }
    }
    if (G) $('geoBtn').hidden = !G.enabled || !games;
  }
  function initGames2Cfg() {
    if (!$('g2CfgBox')) return;
    const rc = b => api('/api/race', { json: { action: 'settings', ...b } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('rcOn').onchange = e => rc({ enabled: e.target.checked }); $('rcBet').onchange = e => rc({ bet: +e.target.value }); $('rcMax').onchange = e => rc({ max: +e.target.value });
    $('rcStart').onchange = e => rc({ chatStart: e.target.value }); $('rcChat').onchange = e => rc({ chat: e.target.checked });
    const gm = b => api('/api/geo', { json: { action: 'settings', ...b } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('gmOn').onchange = e => gm({ enabled: e.target.checked }); $('gmSecs').onchange = e => gm({ secs: +e.target.value }); $('gmChat').onchange = e => gm({ chat: e.target.checked });
    $('gmReset').onclick = () => confirm(tr('Обнулити мапу глядачів?')) && api('/api/geo', { json: { action: 'reset' } }).then(() => toast(tr('Обнулено'))).catch(e => toast(e.message, true));
    const tt = b => api('/api/ttt', { json: { action: 'settings', ...b } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('ttOn').onchange = e => tt({ enabled: e.target.checked }); $('ttSecs').onchange = e => tt({ secs: +e.target.value }); $('ttChat').onchange = e => tt({ chat: e.target.checked });
  }
  function drawGames2Cfg(s) {
    if (!$('g2CfgBox') || !s.race) return;
    const R = s.race, G = s.geo, T = s.ttt;
    $('rcOn').checked = R.enabled; $('rcBet').value = String(R.bet); if (document.activeElement !== $('rcMax')) $('rcMax').value = R.max; $('rcStart').value = R.chatStart; $('rcChat').checked = R.chat;
    $('gmOn').checked = G.enabled; $('gmSecs').value = String(G.secs); $('gmChat').checked = G.chat;
    $('gmStat').textContent = G.people ? `${tr('Відмітилось')}: ${G.people} · ${G.cities.slice(0, 6).map(c => c.city + ' ' + c.n).join(', ')}${G.abroad.length ? ' · 🌍 ' + G.abroad.map(a => a.flag + a.n).join(' ') : ''}` : tr('Ще ніхто не відмітився');
    $('ttOn').checked = T.enabled; $('ttSecs').value = String(T.secs); $('ttChat').checked = T.chat;
  }

  // ── 🤖 свої команди й таймери ──
  let botDraft = null;
  const WHO_OPTS = [['all', 'усі'], ['subs', 'підписники'], ['vip', 'VIP'], ['mods', 'модери'], ['owner', 'лише стрімер']];
  const WHO_TXT = { all: 'усі', subs: 'підписники', vip: 'VIP', mods: 'модери', owner: 'стрімер' };
  const OUT_OPTS = [['chat', 'у чат'], ['reply', 'відповіддю на повідомлення'], ['whisper', 'шепотом (якщо дозволено)'], ['announce', 'оголошенням (кольорове)']];
  const MODE_OPTS = [['random', 'випадковий рядок'], ['cycle', 'по черзі'], ['all', 'усі рядки (до 3)']];
  const WHEN_OPTS = [['always', 'завжди'], ['live', 'лише під час стріму'], ['offline', 'лише офлайн']];
  const ACT_OPTS = [['none', 'нічого'], ['tts', '🗣 озвучити на стрімі'], ['show', '📝 показати на стрімі'], ['timeout', '⏳ тайм-аут автору']];
  const canScript = () => me && me.role === 'broadcaster' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const opts = (L, v) => L.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${tr(t)}</option>`).join('');
  // вбудовані команди для довідки
  const BUILTIN = [
    ['!drop посилання / текст', 'показати картинку, відео, аудіо чи текст на стрімі', 'модери'], ['!dropskip', 'прибрати те, що зараз на екрані', 'модери'],
    ['!команди', 'список твоїх команд', 'усі'], ['!команда додати|змінити|видалити !назва …', 'керувати командами з чату', 'модери'],
    ['!команда кулдаун|хто|увімкнути|вимкнути|синонім !назва …', 'пауза в секундах, хто може (усі/підписники/vip/модери), синонім', 'модери'],
    ['!насінинки · !топ · !магазин · !купити N', 'баланс, багатії, магазин нагород', 'усі'],
    ['!рулетка сума|все', 'подвоїти або програти насінинки', 'усі'], ['!слоти сума', 'три барабани: дві однакові ×1,5, три — до ×25', 'усі'],
    ['!бінго · !картка · !бінго старт', 'узяти картку бінго, подивитись свою, запустити (модери)', 'усі'],
    ['!sr назва|посилання', 'замовити пісню', 'усі'], ['!song · !черга · !моя · !нете', 'що грає, черга, моя пісня, прибрати свою', 'усі'], ['!skip', 'голос за пропуск (модер — одразу)', 'усі'],
    ['!перегони · !ставка N сума', 'перегони соняшників і ставка', 'усі'], ['!місто Назва · !мапа', 'точка на мапі глядачів / показати мапу (модери)', 'усі'],
    ['!вікторина · !хтосказав · !знавці', 'вікторина, «Хто це сказав?», таблиця', 'усі'], ['1–4 / 1–9', 'відповідь у вікторині / хід у хрестиках-нуликах', 'усі'],
    ['!дуель @нік · !так · !ні · !рейтинг · !мій', 'дуелі', 'усі'], ['!слово · !с слово', '«Слово дня»', 'усі'], ['!крокодил · !гра', '«Крокодил» і «Вгадай гру»', 'усі'],
    ['!нагодувати · !погратись · !колискова · !маскот', 'турбота про маскота', 'усі'],
    ['!цитата · !цитата 5 · !цитата знайти слово', 'випадкова цитата, цитата №5, пошук', 'усі'], ['!цитата додати текст · !цитата видалити 5', 'додати (хто може — у «💬 Цитати») / видалити (модери)', 'модери'],
  ];
  function drawHelp(B) {
    const tb = $('bhBuiltin') && $('bhBuiltin').querySelector('tbody'); if (!tb) return;
    drawVarsHelp();
    const L = B.builtin || [];
    if (tb.dataset.n !== String(L.length)) { tb.dataset.n = String(L.length); tb.innerHTML = ''; for (const b of L) { const r = tb.insertRow(); r.insertCell().innerHTML = `<code></code>`; r.cells[0].firstChild.textContent = b.names.slice(0, 4).map(n => '!' + n).join(' · ') + (b.a ? ' ' + b.a : ''); r.insertCell().textContent = tr(b.d); r.insertCell().textContent = tr(b.who === 'mods' ? 'модери' : 'усі'); } }
    const to = $('bhOwn').querySelector('tbody'); to.innerHTML = '';
    for (const c of B.cmds) { const r = to.insertRow(); r.insertCell().innerHTML = '<code></code>'; r.cells[0].firstChild.textContent = ['!' + c.name, ...c.aliases.map(a => '!' + a)].join(' · ') + (c.on ? '' : ' (вимк.)'); r.insertCell().textContent = c.desc || c.text.split('\n')[0] || (c.script ? '🧩 скрипт' : ''); r.insertCell().textContent = tr(WHO_TXT[c.who] || c.who) + (c.cost ? ` · ${c.cost} 🌻` : ''); }
    if (!B.cmds.length) to.innerHTML = `<tr><td colspan="3" class="dim">${tr('Поки немає — натисни «➕ Команда»')}</td></tr>`;
  }
  function cmdRow(c, open) {
    const r = document.createElement('details'); r.className = 'cmd-ed'; r.open = !!open; r.dataset.was = c.name || '';
    const sc = canScript();
    r.innerHTML = `<summary><b class="ce-n"></b><span class="ce-d dim"></span><span class="ce-tags"></span><label class="switch" title="${tr('Увімкнено')}"><input type="checkbox" class="b-on"><span></span></label></summary>
      <div class="ce-body">
        <div class="ce-g2"><label>${tr('Назва й синоніми')}<input class="input b-name" maxlength="160" placeholder="!пк !pc"></label><label>${tr('Опис для довідки й !команди')}<input class="input b-desc" maxlength="120" placeholder="${tr('що робить команда')}"></label></div>
        <label>${tr('Відповідь — кожен рядок окремий варіант')}<textarea class="input b-text" rows="2" maxlength="3000" placeholder="${tr('Мій ПК: {random:1-100}% готовності')}"></textarea></label>
        ${varsDetails()}
        <div class="ce-g3">
          <label>${tr('Рядки')}<select class="input b-mode">${opts(MODE_OPTS, c.mode || 'random')}</select></label>
          <label>${tr('Хто може')}<select class="input b-who">${opts(WHO_OPTS, c.who || 'all')}</select></label>
          <label>${tr('Коли')}<select class="input b-when">${opts(WHEN_OPTS, c.when || 'always')}</select></label>
          <label>${tr('Пауза, с')}<input class="input b-cd" type="number" min="0" max="3600"></label>
          <label>${tr('Пауза для глядача, с')}<input class="input b-ucd" type="number" min="0" max="86400"></label>
          <label>${tr('Ціна, 🌻')}<input class="input b-cost" type="number" min="0"></label>
          <label>${tr('Куди писати')}<select class="input b-out">${opts(OUT_OPTS, c.out || 'chat')}</select></label>
          <label>${tr('Ще')}<select class="input b-act">${opts(ACT_OPTS, c.act || 'none')}</select></label>
          <label class="b-actN-l">${tr('Тайм-аут, с')}<input class="input b-actN" type="number" min="1" max="1209600"></label>
        </div>
        <label>${tr('Слова-тригери (через кому) — відповідати й без «!»')}<input class="input b-kw" maxlength="300" placeholder="${tr('привіт, добрий вечір')}"></label>
        <label>🧩 ${tr('Скрипт (JavaScript)')} <span class="dim">${sc ? tr('необов\'язково — див. довідку') : tr('змінити можна лише на ПК стрімера')}</span><textarea class="input b-script mono" rows="3" spellcheck="false" ${sc ? '' : 'readonly'} placeholder="return 'Привіт, ' + user.name;"></textarea></label>
        <div class="ce-file">${sc ? `<button class="btn ghost" type="button" data-a="file">📎 ${tr('Скрипт з файлу')}</button><input type="file" accept=".js,text/javascript" class="b-filein" hidden>` : ''}<button class="btn ghost" type="button" data-a="dl" title="${tr('Зберегти скрипт як .js файл')}">⬇️ .js</button><span class="ce-fname dim"></span>${sc ? `<button class="btn ghost" type="button" data-a="unfile" hidden>✕ ${tr('Відв\'язати файл')}</button>` : ''}</div>
        <div class="ce-err" hidden></div>
        <div class="ce-test"><input class="input b-targ" placeholder="${tr('аргументи для перевірки, напр. @нік')}"><button class="btn ghost" type="button" data-a="test">🧪 ${tr('Перевірити')}</button><button class="btn ghost" type="button" data-a="reset" title="${tr('Обнулити лічильник і сховище скрипта')}">↺ ${tr('Лічильник')}</button><button class="btn ghost danger" type="button" data-a="del">🗑 ${tr('Видалити')}</button></div>
        <div class="ce-out" hidden></div>
      </div>`;
    const q = s => r.querySelector(s);
    q('.b-name').value = c.name ? '!' + c.name + (c.aliases && c.aliases.length ? ' ' + c.aliases.map(a => '!' + a).join(' ') : '') : '';
    q('.b-desc').value = c.desc || ''; q('.b-text').value = c.text || ''; q('.b-cd').value = c.cd ?? 10; q('.b-ucd').value = c.ucd || 0; q('.b-cost').value = c.cost || 0; q('.b-actN').value = c.actN || 60;
    q('.b-kw').value = (c.kw || []).join(', '); q('.b-script').value = c.script || ''; q('.b-on').checked = c.on !== false;
    initVarsDetails(r, q('.b-text'));
    initScriptFile(r, c);
    if (c.err) { q('.ce-err').hidden = false; q('.ce-err').textContent = '⚠️ ' + tr('Помилка скрипта') + ': ' + c.err; }
    const head = () => {
      const names = q('.b-name').value.trim() || tr('нова команда');
      q('.ce-n').textContent = names; q('.ce-d').textContent = q('.b-desc').value || q('.b-text').value.split('\n')[0] || '';
      const tags = [];
      const w = q('.b-who').value; if (w !== 'all') tags.push(WHO_TXT[w]);
      if (+q('.b-cost').value) tags.push(q('.b-cost').value + ' 🌻');
      if (r.dataset.file) tags.push('📎'); else if (q('.b-script').value.trim()) tags.push('🧩');
      if (q('.b-kw').value.trim()) tags.push('💬');
      if (c.uses) tags.push('× ' + c.uses);
      q('.ce-tags').textContent = tags.join(' · ');
      q('.b-actN-l').hidden = q('.b-act').value !== 'timeout';
    };
    r.addEventListener('input', head); r.addEventListener('change', head); head();
    q('.b-on').onclick = e => e.stopPropagation();
    r.querySelector('[data-a=del]').onclick = () => { if (confirm(tr('Видалити команду?'))) { r.remove(); $('cmdSave').classList.add('pulse'); } };
    r.querySelector('[data-a=reset]').onclick = () => c.name && confirm(tr('Обнулити лічильник і сховище скрипта?')) && api('/api/bot', { json: { resetStore: c.name } }).then(() => toast(tr('Обнулено'))).catch(e => toast(e.message, true));
    r.querySelector('[data-a=test]').onclick = () => {
      if (!c.name) return toast(tr('Спершу збережи команду'), true);
      api('/api/bot/test', { json: { name: c.name, arg: q('.b-targ').value } }).then(x => { const o = q('.ce-out'); o.hidden = false; o.textContent = (x.out.length ? x.out.map(l => '🤖 ' + l).join('\n') : tr('(порожня відповідь)')) + (x.err ? '\n⚠️ ' + x.err : ''); }).catch(e => toast(e.message, true));
    };
    return r;
  }
  function readCmd(r) {
    const q = s => r.querySelector(s);
    const names = q('.b-name').value.split(/[\s,]+/).map(x => x.replace(/^!+/, '')).filter(Boolean);
    return { was: r.dataset.was, name: names[0], aliases: names.slice(1), desc: q('.b-desc').value, text: q('.b-text').value, mode: q('.b-mode').value, who: q('.b-who').value, when: q('.b-when').value,
      cd: +q('.b-cd').value, ucd: +q('.b-ucd').value, cost: +q('.b-cost').value, out: q('.b-out').value, act: q('.b-act').value, actN: +q('.b-actN').value, kw: q('.b-kw').value.split(','), script: r.dataset.file ? (r.dataset.inline || '') : q('.b-script').value, file: r.dataset.file || '', on: q('.b-on').checked };
  }
  function timerRow(t) {
    const r = document.createElement('div'); r.className = 'bot-row tm';
    r.innerHTML = `<span class="dim">${tr('кожні')}</span><input class="input b-every" type="number" min="5" max="180" title="${tr('хвилин')}"><span class="dim">${tr('хв, якщо в чаті')} ≥</span><input class="input b-lines" type="number" min="0" max="200" title="${tr('повідомлень з минулого разу')}"><input class="input b-game" maxlength="60" placeholder="${tr('лише в грі… (необов\'язково)')}" title="${tr('Писати лише коли категорія стріму містить ці слова')}"><label class="tm-ann" title="${tr('Кольорове оголошення замість звичайного повідомлення')}"><input type="checkbox" class="b-ann"> 📢</label><label class="switch"><input type="checkbox" class="b-on"><span></span></label><button class="btn ghost" type="button">✕</button><textarea class="input b-text" rows="1" maxlength="3000" placeholder="${tr('Підписуйтесь на Telegram: t.me/…  (кілька рядків — по черзі)')}"></textarea>`;
    r.dataset.id = t.id || ''; r.querySelector('.b-text').value = t.text || ''; r.querySelector('.b-every').value = t.every || 20; r.querySelector('.b-lines').value = t.lines ?? 5;
    r.querySelector('.b-on').checked = t.on !== false; r.querySelector('.b-ann').checked = !!t.ann; r.querySelector('.b-game').value = t.game || '';
    r.querySelector('button').onclick = () => r.remove();
    return r;
  }
  function initBot() {
    if (!$('cmdBox')) return;
    $('cmdAdd').onclick = () => { const r = cmdRow({ who: 'all', cd: 10 }, true); $('cmdList').prepend(r); r.querySelector('.b-name').focus(); };
    $('timerAdd').onclick = () => $('timerList').appendChild(timerRow({ every: 20, lines: 5 }));
    $('cmdSave').onclick = () => {
      const cmds = $$('#cmdList .cmd-ed').map(readCmd).filter(c => c.name && (c.text.trim() || c.script.trim() || c.file));
      api('/api/bot', { json: { cmds } }).then(r => { $('cmdSave').classList.remove('pulse'); toast(`💾 ${tr('Команд')}: ${r.bot.cmds.length}`); drawBot({ bot: r.bot }, true); }).catch(e => toast(e.message, true));
    };
    $('timerSave').onclick = () => {
      const timers = $$('#timerList .bot-row').map(r => ({ id: r.dataset.id, text: r.querySelector('.b-text').value, every: +r.querySelector('.b-every').value, lines: +r.querySelector('.b-lines').value, game: r.querySelector('.b-game').value, ann: r.querySelector('.b-ann').checked, on: r.querySelector('.b-on').checked })).filter(t => t.text.trim());
      api('/api/bot', { json: { timers } }).then(r => { toast(`💾 ${tr('Повідомлень')}: ${r.bot.timers.length}`); drawBot({ bot: r.bot }, true); }).catch(e => toast(e.message, true));
    };
    initBot2();
    const yg = b => api('/api/bot', { json: { young: b } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('ygOn').onchange = e => yg({ on: e.target.checked }); $('ygDays').onchange = e => yg({ days: +e.target.value }); $('ygAct').onchange = e => yg({ act: e.target.value });
  }
  function drawBot(s, force) {
    const B = s.bot; if (!B || !$('cmdBox')) return;
    const key = JSON.stringify([B.cmds.map(c => [c.name, c.text, c.who, c.cd, c.on, c.aliases, c.script, c.err, c.cost, c.kw, c.desc, c.file, c.fileAt]), B.timers.map(t => [t.id, t.text, t.every, t.lines, t.on, t.ann, t.game])]);
    const editing = $('cmdBox').contains(document.activeElement) || $('timerBox').contains(document.activeElement);
    if (force || (botDraft !== key && !editing)) {
      botDraft = key;
      const opened = new Set($$('#cmdList .cmd-ed[open]').map(r => r.dataset.was));
      $('cmdList').innerHTML = ''; B.cmds.forEach(c => $('cmdList').appendChild(cmdRow(c, opened.has(c.name))));
      if (!B.cmds.length) $('cmdList').innerHTML = `<div class="dim" style="padding:6px 2px">${tr('Поки немає своїх команд. Додай першу — напр. !пк, !розклад, !дс')}</div>`;
      $('timerList').innerHTML = ''; B.timers.forEach(t => $('timerList').appendChild(timerRow(t)));
    }
    drawHelp(B);
    drawBot2(B);
    $('cmdSt').textContent = B.canChat ? '' : '⚠️ ' + tr('бот не може писати: натисни «🔗 Дати доступ до чату» від свого акаунта стрімера');
    $('ygOn').checked = B.young.on; $('ygDays').value = String(B.young.days); $('ygAct').value = B.young.act;
  }
  // 🔗 картка в чаті: посилання від нового акаунта
  function onYoung(y) {
    const box = $('tcWaves'); if (!box) return;
    const el = document.createElement('div'); el.className = 'tc-wave young';
    el.innerHTML = '<div class="tw-h">🔗 <b></b></div><div class="tw-s"></div><div class="tw-b"></div>';
    el.querySelector('b').textContent = `@${y.login} · ${tr('акаунту')} ${y.days} ${tr('дн')} · ${y.done === 'delete' ? tr('повідомлення видалено') : y.done === 'timeout' ? tr('тайм-аут 10 хв') : tr('не вдалося видалити — глянь сам')}`;
    el.querySelector('.tw-s').textContent = '«' + y.text + '»';
    const B = el.querySelector('.tw-b'), go = action => api('/api/tchat/young', { json: { login: y.login, uid: y.uid, action } }).then(() => { el.remove(); toast(action === 'ban' ? '⛔ @' + y.login : '✅ ' + tr('Дозволено')); }).catch(e => toast(e.message, true));
    B.appendChild(btn('⛔ ' + tr('Забанити'), 'danger', () => go('ban')));
    B.appendChild(btn('✅ ' + tr('Свій, дозволити посилання'), 'ghost', () => go('allow')));
    B.appendChild(btn('✕', 'ghost', () => el.remove()));
    box.prepend(el); setTimeout(() => el.remove(), 10 * 60000);
  }

  // ── 🖥 запуск програми ──
  async function initAppBox() {
    if (!$('appRunBox')) return;
    let a; try { a = await api('/api/app'); } catch { return; }
    if (!a.win) return;
    $('appRunBox').hidden = false;
    const draw = x => { $('appAuto').checked = x.autostart; $('appWin').checked = x.appWindow; $('appTray').checked = x.tray; };
    draw(a);
    for (const id of ['appAuto', 'appWin', 'appTray']) $(id).disabled = !a.local;
    $('appHint').textContent = a.local ? '' : tr('Змінити можна лише на ПК, де працює програма');
    const set = b => api('/api/app', { json: b }).then(r => { draw(r); toast(tr('Збережено')); }).catch(e => { toast(e.message, true); api('/api/app').then(draw); });
    $('appAuto').onchange = e => set({ autostart: e.target.checked });
    $('appWin').onchange = e => set({ appWindow: e.target.checked });
    $('appTray').onchange = e => set({ tray: e.target.checked });
  }

  // ── 🍩 Donatello ──
  function initDnt() {
    if (!$('dntBox')) return;
    const save = (b, ok) => api('/api/dnt', { json: b }).then(r => { ok && toast(ok); drawDnt({ dnt: r.dnt }); return r; }).catch(e => toast(e.message, true));
    $('dntConnect').onclick = () => { if (!$('dntToken').value.trim()) return toast(tr('Встав токен API з профілю Donatello'), true); save({ token: $('dntToken').value }, '🍩 ' + tr('Donatello підключено')).then(r => { if (r) $('dntToken').value = ''; }); };
    for (const [id, k] of [['dntOn', 'enabled'], ['dntAlerts', 'alerts'], ['dntTts', 'tts'], ['dntBar', 'bar']]) $(id).onchange = e => save({ [k]: e.target.checked }, tr('Збережено'));
    $('dntPos').onchange = e => save({ pos: e.target.value }, tr('Збережено'));
    $('dntSave').onclick = () => save({ label: $('dntLabel').value, goal: +$('dntGoal').value, raised: +$('dntRaised').value, min: +$('dntMin').value }, tr('Збережено'));
    $('dntTest').onclick = () => save({ test: true }, '🧪 ' + tr('Тестовий донат — глянь оверлей'));
    $('dntForget').onclick = () => confirm(tr('Відключити Donatello і стерти токен?')) && save({ forget: true }, tr('Відключено'));
  }
  function drawDnt(s) {
    const D = s.dnt; if (!D || !$('dntBox')) return;
    $('dntOpts').hidden = !D.hasToken;
    $('dntSt').textContent = D.error ? '⚠️ ' + D.error : D.hasToken ? `✅ ${tr('підключено')}${D.nick ? ' · ' + D.nick : ''}` : '';
    $('dntToken').placeholder = D.hasToken ? tr('встав новий токен, щоб замінити') : tr('токен API Donatello');
    $('dntOn').checked = D.enabled; $('dntAlerts').checked = D.alerts; $('dntTts').checked = D.tts; $('dntBar').checked = D.bar; $('dntPos').value = D.pos;
    for (const [id, v] of [['dntLabel', D.label], ['dntGoal', D.goal || ''], ['dntRaised', D.raised || ''], ['dntMin', D.min]]) if (document.activeElement !== $(id)) $(id).value = v;
    const ul = $('dntRecent'); ul.innerHTML = '';
    for (const x of D.recent.slice(0, 8)) { const li = document.createElement('li'); li.textContent = `🍩 ${x.name} — ${x.amount} ${x.cur === 'UAH' ? '₴' : x.cur}${x.comment ? ' · ' + x.comment : ''}`; ul.appendChild(li); }
  }

  // ── 🎵 замовлення музики ──
  let SR = null, srHere = false;
  function srOpen() { api('/api/sr').then(drawSr).catch(() => {}); }
  function srAct(b, ok) { return api('/api/sr', { json: b }).then(r => { drawSr(r.sr); if (ok) toast(ok); return r; }).catch(e => toast(e.message, true)); }
  function srRender(s) {
    const show = me.role === 'broadcaster' || me.super || (s.sr && s.sr.enabled);
    $('vtMusic').hidden = !show || (cfg.deny || []).includes('music');
    if (s.sr && view === 'music') drawSr(s.sr);
  }
  function srLine(x, i, queue) {
    const li = document.createElement('li');
    li.innerHTML = `<img alt="" loading="lazy"><div class="t"><b></b><span></span></div><div class="a"></div>`;
    li.querySelector('img').src = `https://i.ytimg.com/vi/${x.vid}/default.jpg`;
    li.querySelector('b').textContent = x.title;
    li.querySelector('span').textContent = `${x.dur ? fmtMS(x.dur) + ' · ' : ''}${x.via === 'points' ? '💜 ' : ''}🙋 ${x.by.name}${x.playedAt ? ' · ' + hhmm(x.playedAt) + (x.skipped ? ' · ⏭' : '') : ''}`;
    const a = li.querySelector('.a');
    if (queue) {
      if (i > 0) a.appendChild(btn('⤒', 'ghost', () => srAct({ action: 'top', id: x.id }), tr('Наступним')));
      a.appendChild(btn('🚫', 'ghost', () => confirm(tr('Прибрати й заборонити цей трек? Глядачу закрити замовлення?')) ? srAct({ action: 'block', id: x.id, ban: true }) : srAct({ action: 'block', id: x.id }), tr('Заборонити трек')));
      a.appendChild(btn('✕', 'ghost', () => srAct({ action: 'remove', id: x.id }), tr('Прибрати з черги')));
    } else a.appendChild(btn('↺', 'ghost', () => srAct({ action: 'add', vid: x.vid }, '🎵 ' + tr('Додано в чергу')), tr('Ще раз у чергу')));
    return li;
  }
  function drawSr(S) {
    if (!S || !$('musicView')) return;
    SR = S;
    const o = owner2();
    $('srState').textContent = !S.enabled ? tr('замовлення вимкнено') : S.paused ? '⏸ ' + tr('пауза') : S.players ? '' : '';
    $('srNoPlayer').hidden = !(S.enabled && !S.players && (S.cur || S.queue.length));
    const c = S.cur;
    $('srNow').innerHTML = c ? `<img alt="" src="https://i.ytimg.com/vi/${encodeURIComponent(c.vid)}/mqdefault.jpg"><div class="t"><b></b><span></span><div class="bar"><i style="width:${c.dur ? Math.min(100, (c.pos || 0) / c.dur * 100).toFixed(1) : 0}%"></i></div></div>` : `<div class="dim">${tr('Зараз нічого не грає. Додай трек або чекай замовлень з чату.')}</div>`;
    if (c) { $('srNow').querySelector('b').textContent = c.title; $('srNow').querySelector('span').textContent = `🙋 ${c.by.name} · ${fmtMS(c.pos || 0)}${c.dur ? ' / ' + fmtMS(c.dur) : ''}${S.need && S.votes ? ` · ⏭ ${S.votes}/${S.need}` : ''}`; }
    $('srPause').textContent = S.paused ? '▶ ' + tr('Грати') : '⏸ ' + tr('Пауза');
    $('srSkip').disabled = $('srBlock').disabled = !c;
    $('srVolRow').hidden = !o; if (document.activeElement !== $('srVol')) $('srVol').value = S.volume;
    $('srQn').textContent = S.queue.length ? String(S.queue.length) : '';
    const q = $('srQueue'); q.innerHTML = ''; if (!S.queue.length) q.innerHTML = `<li class="dim">${tr('Черга порожня')}</li>`; S.queue.forEach((x, i) => q.appendChild(srLine(x, i, true)));
    $('srClear').hidden = !o || !S.queue.length;
    const h = $('srHist'); h.innerHTML = ''; (S.history || []).slice(0, 15).forEach((x, i) => h.appendChild(srLine(x, i, false)));
    $('srHistBox').hidden = !(S.history || []).length;
    $('srObsBox').hidden = me.role !== 'broadcaster'; if (me.role === 'broadcaster' && cfg.urls) $('srObsLink').value = cfg.urls.music || '';
    $('srCfgBox').hidden = !o;
    drawFb(S, o);
    if (o) { $('srCostRow').hidden = !(S.pay === 'seeds' || S.pay === 'both'); $('srPtsRow').hidden = !(S.pay === 'points' || S.pay === 'both');
      $('srPtsSt').textContent = S.rewardErr ? '⚠️ ' + S.rewardErr : S.needReconnect ? '⚠️ ' + tr('Натисни ще раз «Підключити Twitch», щоб дозволити нагороди за бали') : S.hasReward ? '✅ ' + tr('Нагорода «🎵 Замовити пісню» є на каналі') : tr('Програма сама створить нагороду «🎵 Замовити пісню»'); }
    if (o && !$('srCfgBox').contains(document.activeElement)) {
      $('srPay').value = S.pay; $('srPts').value = S.pts; $('srSkipFb').checked = S.skipFb;
      $('srOn').checked = S.enabled; $('srWho').value = S.who; $('srCost').value = S.cost; $('srMax').value = Math.round((S.maxSec || 0) / 60); $('srPer').value = S.perUser; $('srQmax').value = S.queueMax;
      $('srVote').value = S.voteSkip; $('srChat').checked = S.chat; $('srVideo').checked = S.video; $('srBlockList').value = S.block || '';
      $('srCost').disabled = !S.seeds; $('srCost').title = S.seeds ? '' : tr('Увімкни насінинки (Ігри чату), щоб брати плату');
      const bn = $('srBanned'); bn.innerHTML = '';
      if ((S.banned || []).length) { bn.innerHTML = `<div class="section-h" style="margin-top:10px">${tr('Закрито замовлення')}</div>`; for (const l of S.banned) bn.appendChild(btn('@' + l + ' ✕', 'ghost', () => srAct({ action: 'unban', login: l }), tr('Повернути'))); }
    }
  }
  function drawFb(S, o) {
    const F = S.fb; if (!F || !$('srFbBox')) return;
    $('srFbBox').hidden = !o;
    if (!o) return;
    $('srFbOn').checked = F.on; $('srFbShuf').checked = F.shuffle;
    $('srFbSub').textContent = F.count ? `${F.name ? '«' + F.name + '» · ' : ''}${F.count} ${tr('треків')}` : tr('грає, коли ніхто нічого не замовив');
    const key = F.list.map(x => x.vid).join(','); if ($('srFbList').dataset.key === key) return; $('srFbList').dataset.key = key;
    const ul = $('srFbList'); ul.innerHTML = '';
    for (const x of F.list.slice(0, 200)) {
      const li = document.createElement('li'); li.innerHTML = '<img alt="" loading="lazy"><div class="t"><b></b><span></span></div><div class="a"></div>';
      li.querySelector('img').src = `https://i.ytimg.com/vi/${encodeURIComponent(x.vid)}/default.jpg`; li.querySelector('b').textContent = x.title; li.querySelector('span').textContent = (x.dur ? fmtMS(x.dur) + ' · ' : '') + x.channel;
      li.querySelector('.a').appendChild(btn('▶', 'ghost', () => srAct({ action: 'add', vid: x.vid }, '🎵 ' + tr('Додано в чергу')), tr('У чергу')));
      li.querySelector('.a').appendChild(btn('✕', 'ghost', () => srAct({ action: 'fbRemove', vid: x.vid }), tr('Прибрати')));
      ul.appendChild(li);
    }
    if (F.count > 200) { const li = document.createElement('li'); li.className = 'dim'; li.textContent = `… ${tr('і ще')} ${F.count - 200}`; ul.appendChild(li); }
  }
  function initMusic() {
    if (!$('musicView')) return;
    $('srPause').onclick = () => srAct({ action: 'pause' });
    $('srSkip').onclick = () => srAct({ action: 'skip' });
    $('srBlock').onclick = () => SR && SR.cur && confirm(tr('Пропустити й заборонити цей трек?')) && srAct({ action: 'block', id: SR.cur.id });
    $('srVol').onchange = e => srAct({ action: 'volume', v: +e.target.value });
    $('srClear').onclick = () => confirm(tr('Очистити всю чергу? Насінинки за неї повернуться')) && srAct({ action: 'clear' });
    $('srForm').onsubmit = async e => {
      e.preventDefault(); const q = $('srQ').value.trim(); if (!q) return;
      if (/youtu\.?be|^[\w-]{11}$/.test(q)) return srAct({ action: 'add', q }, '🎵 ' + tr('Додано в чергу')).then(r => { if (r) $('srQ').value = ''; });
      $('srRes').innerHTML = `<div class="dim">${tr('Шукаю…')}</div>`;
      try {
        const r = await api('/api/sr/search?q=' + encodeURIComponent(q));
        $('srRes').innerHTML = ''; if (!r.results.length) $('srRes').innerHTML = `<div class="dim">${tr('Нічого не знайшов')}</div>`;
        for (const x of r.results) {
          const d = document.createElement('div'); d.className = 'sr-hit';
          d.innerHTML = `<img alt="" loading="lazy"><div class="t"><b></b><span></span></div>`;
          d.querySelector('img').src = `https://i.ytimg.com/vi/${encodeURIComponent(x.vid)}/default.jpg`; d.querySelector('b').textContent = x.title; d.querySelector('span').textContent = `${fmtMS(x.dur)} · ${x.channel}`;
          if (owner2()) d.appendChild(btn('🎶', 'ghost', () => srAct({ action: 'fbAdd', vid: x.vid }, '🎶 ' + tr('Додано у фоновий плейлист')), tr('У фоновий плейлист')));
          d.appendChild(btn('➕', 'sky', () => srAct({ action: 'add', vid: x.vid }, '🎵 ' + tr('Додано в чергу')).then(rr => { if (rr) { $('srRes').innerHTML = ''; $('srQ').value = ''; } }), tr('У чергу')));
          $('srRes').appendChild(d);
        }
      } catch (er) { $('srRes').innerHTML = ''; toast(er.message, true); }
    };
    $('srHere').onclick = () => {
      srHere = !srHere; $('srHere').textContent = srHere ? '⏹ ' + tr('Не слухати тут') : '▶ ' + tr('Слухати тут');
      $('srHereBox').innerHTML = srHere && cfg.urls ? `<iframe class="sr-frame" src="${cfg.urls.music.replace(/^https?:\/\/[^/]+/, '')}" allow="autoplay"></iframe>` : '';
    };
    $('srPay').onchange = () => { $('srCostRow').hidden = !/seeds|both/.test($('srPay').value); $('srPtsRow').hidden = !/points|both/.test($('srPay').value); };
    $('srFbOn').onchange = e => srAct({ action: 'fbSettings', on: e.target.checked });
    $('srFbShuf').onchange = e => srAct({ action: 'fbSettings', shuffle: e.target.checked });
    const imp = replace => { const url = $('srFbUrl').value.trim(); if (!url) return toast(tr('Встав посилання на плейлист YouTube'), true); toast('⏳ ' + tr('Завантажую плейлист…')); srAct({ action: 'fbImport', url, replace }).then(r => { if (r) { $('srFbUrl').value = ''; toast(`🎶 ${tr('Треків')}: ${r.sr.fb.count}`); } }); };
    $('srFbImp').onclick = () => imp(true); $('srFbAddPl').onclick = () => imp(false);
    $('srFbClear').onclick = () => confirm(tr('Очистити фоновий плейлист?')) && srAct({ action: 'fbClear' });
    $('srSave').onclick = () => srAct({ action: 'settings', pay: $('srPay').value, pts: +$('srPts').value, skipFb: $('srSkipFb').checked, enabled: $('srOn').checked, who: $('srWho').value, cost: +$('srCost').value, maxSec: +$('srMax').value * 60, perUser: +$('srPer').value, queueMax: +$('srQmax').value, voteSkip: +$('srVote').value, chat: $('srChat').checked, video: $('srVideo').checked, block: $('srBlockList').value }, '💾 ' + tr('Збережено'));
    $('srOn').onchange = () => $('srSave').click();
    setInterval(() => { if (view === 'music' && SR && SR.cur && !SR.paused) { SR.cur.pos = (SR.cur.pos || 0) + 1; const sp = $('srNow').querySelector('span'), bar = $('srNow').querySelector('.bar i'); if (sp) sp.textContent = `🙋 ${SR.cur.by.name} · ${fmtMS(SR.cur.pos)}${SR.cur.dur ? ' / ' + fmtMS(SR.cur.dur) : ''}`; if (bar && SR.cur.dur) bar.style.width = Math.min(100, SR.cur.pos / SR.cur.dur * 100).toFixed(1) + '%'; } }, 1000);
  }

  // ── 🧩 колаж: 2–4 картинки в одну, з номерами ──
  function initCollage() {
    if (!$('collageBtn')) return;
    $('collageBtn').onclick = () => $('collageIn').click();
    $('collageIn').onchange = async () => {
      const files = [...$('collageIn').files].filter(f => f.type.startsWith('image/')).slice(0, 4); $('collageIn').value = '';
      if (files.length < 2) return toast(tr('Вибери 2–4 картинки'), true);
      try {
        const imgs = await Promise.all(files.map(f => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(f); })));
        const W = 1920, H = 1080, G = 16, n = imgs.length, cols = n === 4 ? 2 : n, rows = n === 4 ? 2 : 1;
        const cw = (W - G * (cols + 1)) / cols, ch = (H - G * (rows + 1)) / rows;
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
        x.fillStyle = '#1b140e'; x.fillRect(0, 0, W, H);
        imgs.forEach((im, k) => {
          const cx = G + (k % cols) * (cw + G), cy = G + Math.floor(k / cols) * (ch + G), s = Math.min(cw / im.width, ch / im.height), w = im.width * s, h = im.height * s;
          x.fillStyle = '#2a1e16'; x.fillRect(cx, cy, cw, ch);
          x.drawImage(im, cx + (cw - w) / 2, cy + (ch - h) / 2, w, h);
          x.fillStyle = '#c8172b'; x.beginPath(); x.arc(cx + 34, cy + 34, 24, 0, Math.PI * 2); x.fill();
          x.fillStyle = '#fff'; x.font = '900 28px Manrope, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(k + 1), cx + 34, cy + 35);
          URL.revokeObjectURL(im.src);
        });
        const blob = await new Promise(r => c.toBlob(r, 'image/webp', .9));
        setType('image'); setFile('image', new File([blob], 'collage.webp', { type: 'image/webp' }));
        toast('🧩 ' + tr('Колаж готовий — глянь передпоказ'));
      } catch { toast(tr('Не вдалося зібрати колаж'), true); }
    };
  }

  // ── 🎙 голосові в чаті модерів: затисни кнопку й говори ──
  function initModVoice() {
    const b = $('mvoice'); if (!b) return;
    let rec = null, chunks = [], t0 = 0, stream = null, maxT = null;
    const stop = send => { clearTimeout(maxT); b.classList.remove('rec'); if (rec && rec.state !== 'inactive') { rec._send = send; rec.stop(); } };
    const start = async e => {
      e.preventDefault();
      if (e2eOn && e2eOn()) return toast('🔒 ' + tr('Чат модерів зашифровано — голосові там поки недоступні'), true);
      if (!navigator.mediaDevices || !window.MediaRecorder) return toast(tr('Мікрофон працює лише через https-посилання панелі або на цьому ПК'), true);
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { return toast(tr('Немає доступу до мікрофона'), true); }
      chunks = []; t0 = Date.now();
      const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m)) || '';
      rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
      rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const dur = (Date.now() - t0) / 1000;
        if (!rec._send || dur < 0.8) { if (rec._send) toast(tr('Затисни довше: запис закороткий'), true); return; }
        const blob = new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] });
        const fd = new FormData(); fd.append('audio', blob, 'voice'); fd.append('dur', String(Math.round(dur)));
        try { const wav = await toWav16k(blob); if (wav) fd.append('wav', wav, 'voice.wav'); } catch {}
        api('/api/modchat/voice', { method: 'POST', body: fd }).catch(er => toast(er.message, true));
      };
      rec.start(); b.classList.add('rec'); maxT = setTimeout(() => stop(true), 90000);
    };
    b.addEventListener('pointerdown', start);
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => stop(ev === 'pointerup'));
    b.addEventListener('click', e => e.preventDefault());
  }
  // запис → WAV 16 кГц моно для офлайн-розпізнавання (whisper)
  async function toWav16k(blob) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.OfflineAudioContext) return null;
    const ctx = new AC(); const buf = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close();
    const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000), src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
    const pcm = (await off.startRendering()).getChannelData(0), out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, 16000, true); out.setUint32(28, 32000, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
    return new Blob([out], { type: 'audio/wav' });
  }

  // ── 🎰 казино й 🎱 бінго ──
  let bingoOpen = false;
  function initCasino() {
    if ($('bingoBtn')) {
      $('bingoBtn').onclick = () => { bingoOpen = !bingoOpen; renderBingo(st); };
      $('bingoX').onclick = () => { bingoOpen = false; renderBingo(st); };
      const go = action => api('/api/casino', { json: { action } }).catch(er => toast(er.message, true));
      $('bingoStart').onclick = () => go('bingo'); $('bingoGo').onclick = () => go('bingoGo');
      $('bingoStop').onclick = () => confirm(tr('Скасувати бінго й повернути насінинки за картки?')) && go('bingoStop');
    }
    if (!$('casinoBox')) return;
    $('csSave').onclick = () => api('/api/casino', { json: { action: 'settings', chat: $('csChat').checked,
      roulette: { on: $('csROn').checked, chance: +$('csRCh').value, min: +$('csRMin').value, max: +$('csRMax').value, cd: +$('csRCd').value },
      slots: { on: $('csSOn').checked, min: +$('csSMin').value, max: +$('csSMax').value, cd: +$('csSCd').value, overlay: $('csSOv').checked },
      bingo: { on: $('csBOn').checked, price: +$('csBPrice').value, bonus: +$('csBBonus').value, join: +$('csBJoin').value, every: +$('csBEvery').value, chatStart: $('csBStart').value } } })
      .then(() => toast('💾 ' + tr('Збережено'))).catch(e => toast(e.message, true));
  }
  function drawCasino(s) {
    const C = s.casino; if (!C || !$('casinoBox') || $('casinoBox').contains(document.activeElement)) return;
    $('csROn').checked = C.roulette.on; $('csRCh').value = C.roulette.chance; $('csRMin').value = C.roulette.min; $('csRMax').value = C.roulette.max; $('csRCd').value = C.roulette.cd;
    $('csSOn').checked = C.slots.on; $('csSMin').value = C.slots.min; $('csSMax').value = C.slots.max; $('csSCd').value = C.slots.cd; $('csSOv').checked = C.slots.overlay;
    const B = C.bingo; $('csBOn').checked = B.on; $('csBPrice').value = B.price; $('csBBonus').value = B.bonus; $('csBJoin').value = String(B.join); $('csBEvery').value = String(B.every); $('csBStart').value = B.chatStart;
    $('csChat').checked = C.chat;
    $('csStats').textContent = C.seeds ? `${tr('Казино забрало')}: ${C.stats.won} ${C.icon} · ${tr('віддало понад ставки')}: ${C.stats.lost} ${C.icon}` : '⚠️ ' + tr('Насінинки вимкнено — увімкни їх у «🎮 Ігри чату»');
  }
  function renderBingo(s) {
    if (!s || !s.casino || !$('bingoBtn')) return;
    const B = s.casino.bingo, L = B.live, games = !(cfg.deny || []).includes('games');
    $('bingoBtn').hidden = !B.on || !games || !s.casino.seeds; $('bingoBtn').classList.toggle('on', !!L);
    $('bingoBox').hidden = !(bingoOpen && B.on);
    if ($('bingoBox').hidden) return;
    $('bingoStart').hidden = !!L && L.phase !== 'done'; $('bingoGo').hidden = !(L && L.phase === 'join'); $('bingoStop').hidden = !(L && L.phase !== 'done');
    $('bingoSub').textContent = !L ? '' : L.phase === 'join' ? `${tr('вхід')} · ${L.players} ${tr('гравців')} · ${tr('банк')} ${L.pot} ${L.icon}` : L.phase === 'draw' ? `${tr('кулька')} №${L.drawn.length} · ${L.players} ${tr('гравців')} · ${tr('банк')} ${L.pot} ${L.icon}` : '🎉 ' + (L.winners || []).map(w => `${w.name} +${w.won}`).join(', ');
    const set = new Set(L ? L.drawn : []), last = L && L.drawn[L.drawn.length - 1];
    $('bingoGrid').innerHTML = [...Array(30)].map((_, i) => `<b class="${set.has(i + 1) ? (i + 1 === last ? 'last' : 'on') : ''}">${i + 1}</b>`).join('');
  }
