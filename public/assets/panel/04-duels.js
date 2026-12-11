// Панель Mod Drop — частина «04-duels». ⚔️ Дуелі глядачів: запуск з панелі (модери) і налаштування (стрімер).
  let duelOpen = false, duelChatters = null, duelCls = null;
  async function loadDuelChatters() {
    try {
      const r = await api('/api/duels/chatters');
      duelChatters = r.list; duelCls = r.classes;
      $('duelDl').innerHTML = r.list.map(c => `<option value="${c.login}">${c.name !== c.login ? c.name : ''}</option>`).join('');
      for (const id of ['duelCa', 'duelCb']) { const cur = $(id).value; $(id).innerHTML = `<option value="">🎲 ${tr('випадковий')}</option>` + Object.entries(r.classes).map(([k, n]) => `<option value="${k}">${n}</option>`).join(''); $(id).value = cur; }
    } catch {}
  }
  function initDuels() {
    $('duelBtn').onclick = () => { duelOpen = !duelOpen; renderDuels(st); if (duelOpen) { loadDuelChatters(); setTimeout(() => $('duelA').focus(), 50); } };
    $('duelX').onclick = () => { duelOpen = false; renderDuels(st); };
    $('duelRand').onclick = () => {
      const l = (duelChatters || []).map(c => c.login).filter(x => x !== $('duelA').value);
      if (l.length < 2) return toast(tr('У чаті поки замало людей — впиши ніки вручну'), true);
      const a = l[Math.floor(Math.random() * l.length)], rest = l.filter(x => x !== a);
      $('duelA').value = a; $('duelB').value = rest[Math.floor(Math.random() * rest.length)];
    };
    $('duelForm').onsubmit = e => {
      e.preventDefault();
      const b = $('duelForm').querySelector('[type=submit]'); b.disabled = true;
      api('/api/duels/start', { json: { a: $('duelA').value, b: $('duelB').value, ca: $('duelCa').value, cb: $('duelCb').value } })
        .then(r => { toast(r.queued ? tr('⏳ Дуель у черзі') : tr('⚔️ Дуель почалась — дивись унизу стріму')); $('duelA').value = $('duelB').value = ''; })
        .catch(er => toast(er.message, true)).finally(() => { b.disabled = false; });
    };
    $('duelStop').onclick = () => confirm(tr('Зупинити дуель і очистити чергу?')) && api('/api/duels/stop', { json: {} }).then(() => toast(tr('⏹ Дуелі зупинено'))).catch(er => toast(er.message, true));
  }
  function renderDuels(s) {
    const D = s && s.duels; if (!D) return;
    $('duelBtn').hidden = !D.enabled;
    $('duelBtn').classList.toggle('on', !!D.live);
    $('duelBox').hidden = !(D.enabled && duelOpen);
    if ($('duelBox').hidden) return;
    const parts = [];
    if (D.live) parts.push(`⚔️ ${tr('зараз')}: ${D.live.a} — ${D.live.b}`);
    for (const p of D.pending) parts.push(`⏳ ${p.from} → ${p.to}`);
    if (D.queue.length) parts.push(`📋 ${tr('у черзі')}: ${D.queue.length}`);
    $('duelSub').textContent = parts.join(' · ') || tr('глядачі пишуть у чаті !дуель @нік, а звідси можна звести будь-кого');
    $('duelStop').hidden = !(D.live || D.pending.length || D.queue.length);
  }
  // налаштування (стрімер і супер-модер)
  function initDuelCfg() {
    if (!$('duelCfgBox')) return;
    $('dcCd').innerHTML = [[0, 'без паузи'], [30, '30 с'], [60, '1 хв'], [120, '2 хв'], [300, '5 хв'], [600, '10 хв']].map(([v, n]) => `<option value="${v}">${tr(n)}</option>`).join('');
    $('dcAcc').innerHTML = [30, 45, 60, 90, 120].map(v => `<option value="${v}">${v} ${tr('с')}</option>`).join('');
    const save = (b, ok) => api('/api/duels/settings', { json: b }).then(() => ok && toast(ok)).catch(e => toast(e.message, true));
    $('dcOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('⚔️ Дуелі увімкнено') : tr('Дуелі вимкнено'));
    $('dcCd').onchange = e => save({ cooldown: +e.target.value }, tr('Збережено'));
    $('dcAcc').onchange = e => save({ accept: +e.target.value }, tr('Збережено'));
    $('dcChat').onchange = e => save({ chat: e.target.checked }, tr('Збережено'));
    $('dcReset').onclick = () => confirm(tr('Обнулити рейтинг усіх бійців?')) && save({ reset: true }, tr('Рейтинг обнулено'));
    $('dcTest').onclick = () => {
      const l = (duelChatters || []).map(c => c.login);
      api('/api/duels/start', { json: { a: l[0] || 'test_kozak', b: l[1] || 'test_monah' } }).then(() => toast(tr('⚔️ Тестова дуель — дивись на оверлеї'))).catch(e => toast(e.message, true));
    };
    loadDuelChatters();
  }
  function drawDuelCfg(s) {
    const D = s.duels; if (!D || !$('duelCfgBox')) return;
    $('dcOn').checked = D.enabled; $('dcCd').value = String(D.cooldown); $('dcAcc').value = String(D.accept); $('dcChat').checked = D.chat;
    $('dcChatSt').textContent = D.canChat ? tr('Бот пише від твого імені: виклики, результати, !рейтинг') : tr('Щоб відповіді йшли в чат: «📺 Стрім і чат» → «🔗 Дати доступ до чату» зі свого акаунта. Без цього дуелі однаково працюють — просто мовчки');
    $('dcTest').disabled = !D.enabled;
    const tb = $('dcTop'); tb.innerHTML = '';
    if (!D.top.length) { tb.innerHTML = `<tr><td class="dim" colspan="5">${tr('Ще ніхто не бився')}</td></tr>`; return; }
    D.top.forEach((x, i) => {
      const tr0 = document.createElement('tr');
      for (const v of [['🥇', '🥈', '🥉'][i] || (i + 1) + '.', x.name, x.r, `${x.w} / ${x.l}`, x.best >= 3 ? '🔥 ' + x.best : x.best || '']) { const td = document.createElement('td'); td.textContent = v; tr0.appendChild(td); }
      tb.appendChild(tr0);
    });
    $('dcTotal').textContent = D.total ? `${tr('усього бійців')}: ${D.total}` : '';
  }
