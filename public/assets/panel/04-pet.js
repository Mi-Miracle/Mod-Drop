// Панель Mod Drop — частина «04-pet». 🐣 Тамагочі каналу: живі шкали, догляд з панелі й налаштування.
  function initPetCfg() {
    if (!$('petCfgBox')) return;
    $('pcCd').innerHTML = [[0, 'без паузи'], [30, '30 с'], [60, '1 хв'], [120, '2 хв'], [300, '5 хв'], [600, '10 хв']].map(([v, n]) => `<option value="${v}">${tr(n)}</option>`).join('');
    const save = (b, ok) => api('/api/pet/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('pcOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('🐣 Тамагочі увімкнено') : tr('Тамагочі вимкнено'));
    $('pcSpeed').onchange = e => save({ speed: e.target.value }, tr('Збережено'));
    $('pcCd').onchange = e => save({ cooldown: +e.target.value }, tr('Збережено'));
    $('pcShow').onchange = e => save({ show: e.target.value }, tr('Збережено'));
    for (const [id, k] of [['pcLiveOnly', 'liveOnly'], ['pcChat', 'chat'], ['pcChatFun', 'chatFun']]) $(id).onchange = e => save({ [k]: e.target.checked }, tr('Збережено'));
    $('pcRefill').onclick = () => save({ refill: true }, tr('✨ Соняшник ситий, веселий і виспаний'));
    $('pcTest').onclick = () => save({ test: true }, tr('👁 Дивись на оверлей'));
    $('pcReset').onclick = () => confirm(tr('Обнулити таблицю садівників?')) && save({ reset: true }, tr('Обнулено'));
    for (const b of $('petCfgBox').querySelectorAll('[data-pet]')) b.onclick = () => api('/api/pet/care', { json: { kind: b.dataset.pet } })
      .then(r => toast(r.ok ? `${r.icon} ${tr('Готово')}` : ({ full: tr('Шкала й так майже повна'), awake: tr('Соняшник не хоче спати'), tired: tr('Він надто втомлений — спершу вклади спати'), nap: tr('Ш-ш, соняшник дрімає'), clean: tr('Тут і так чисто ✨'), wet: tr('Його вже недавно полили') }[r.why] || tr('Не вийшло')), !r.ok))
      .catch(e => toast(e.message, true));
  }
  function drawPetCfg(s) {
    const P = s.pet; if (!P || !$('petCfgBox')) return;
    $('pcOn').checked = P.enabled; $('pcSpeed').value = P.speed; $('pcCd').value = String(P.cooldown); $('pcShow').value = P.show;
    $('pcLiveOnly').checked = P.liveOnly; $('pcChat').checked = P.chat; $('pcChatFun').checked = P.chatFun;
    $('pcLive').hidden = !P.enabled;
    if (P.enabled) {
      $('pcFace').textContent = P.nap ? '😴' : P.mood.face;
      for (const r of $('pcLive').querySelectorAll('.pet-bar')) { const v = P[r.dataset.k]; r.querySelector('i').style.width = v + '%'; r.querySelector('b').textContent = v + '%'; r.classList.toggle('low', v < 25); }
      const need = { food: tr('голодний'), fun: tr('нудьгує'), rest: tr('хоче спати') }[P.need];
      $('pcSt').textContent = [P.poop ? '💩×' + P.poop + ' — ' + tr('треба прибрати') : '', P.sulk ? tr('🥺 образився й сховався — доглянь, щоб повернувся') : P.nap ? tr('😴 дрімає') : need ? '⚠️ ' + need : tr('усе добре'),
        P.ticking ? '' : tr('⏸ шкали зараз не тануть (поза ефіром)'), !P.mascot ? tr('маскот вимкнено — на стрімі буде тільки картка') : ''].filter(Boolean).join(' · ');
    }
    const tb = $('pcTop'); tb.innerHTML = '';
    if (!P.top.length) { tb.innerHTML = `<tr><td class="dim" colspan="4">${tr('Ще ніхто не доглядав')}</td></tr>`; return; }
    P.top.forEach((x, i) => { const r = document.createElement('tr'); for (const v of [['🥇', '🥈', '🥉'][i] || (i + 1) + '.', x.name, x.n, `${x.f} / ${x.p} / ${x.s} / ${x.c || 0} / ${x.h || 0} / ${x.w || 0}`]) { const td = document.createElement('td'); td.textContent = v; r.appendChild(td); } tb.appendChild(r); });
  }
  Object.assign(I18N.en, {"🐣 Тамагочі увімкнено": "🐣 Tamagotchi on", "Тамагочі вимкнено": "Tamagotchi off", "✨ Соняшник ситий, веселий і виспаний": "✨ The sunflower is fed, happy and rested", "👁 Дивись на оверлей": "👁 Look at the overlay", "Обнулити таблицю садівників?": "Reset the gardeners table?", "Шкала й так майже повна": "That bar is almost full already", "Соняшник не хоче спати": "The sunflower doesn't want to sleep", "Він надто втомлений — спершу вклади спати": "He's too tired — put him to sleep first", "Ш-ш, соняшник дрімає": "Shh, the sunflower is napping", "Не вийшло": "Didn't work", "голодний": "hungry", "нудьгує": "bored", "хоче спати": "sleepy", "🥺 образився й сховався — доглянь, щоб повернувся": "🥺 sulking and hiding — care for him to bring him back", "😴 дрімає": "😴 napping", "усе добре": "all good", "⏸ шкали зараз не тануть (поза ефіром)": "⏸ bars aren't dropping now (offline)", "маскот вимкнено — на стрімі буде тільки картка": "mascot is off — only the card shows on stream", "Ще ніхто не доглядав": "Nobody has cared for him yet", "🐣 Тамагочі каналу": "🐣 Channel tamagotchi", "чат доглядає за соняшником": "chat looks after the sunflower", "Увімкнути тамагочі": "Turn on the tamagotchi", "Команди в чаті й картка зі шкалами на оверлеї": "Chat commands and a card with bars on the overlay", "🍯 Нагодувати": "🍯 Feed", "⚽ Погратись": "⚽ Play", "🌙 Вкласти спати": "🌙 Put to sleep", "✨ Усе на 100 %": "✨ All to 100 %", "👁 Показати на стрімі": "👁 Show on stream", "⏳ Як швидко голодніє": "⏳ How fast he gets hungry", "На «звичайно» без догляду повна шкала спорожніє за 2–4 години": "On “normal” a full bar empties in 2–4 hours without care", "повільно": "slow", "звичайно": "normal", "швидко": "fast", "📺 Тільки під час стріму": "📺 Only while live", "Поза ефіром шкали завмирають, і соняшник не голодує вночі": "Offline the bars freeze, so the sunflower doesn't starve overnight", "🙋 Пауза для глядача": "🙋 Per-viewer cooldown", "Як часто один глядач може доглядати": "How often one viewer can care for him", "👁 Картка зі шкалами": "👁 Card with bars", "Поруч із маскотом": "Next to the mascot", "коли доглядають": "when cared for", "завжди": "always", "не показувати": "don't show", "💬 Живий чат тішить": "💬 A lively chat cheers him up", "Звичайні повідомлення в чаті трохи піднімають настрій": "Regular chat messages lift his mood a little", "✉️ Писати в чат": "✉️ Post to chat", "🌻 Найкращі садівники": "🌻 Best gardeners", "Глядач": "Viewer", "Разів": "Times", "треба прибрати": "needs cleaning", "Тут і так чисто ✨": "Already clean ✨", "Його вже недавно полили": "He was watered recently", "🧹 Прибрати": "🧹 Clean up", "💖 Погладити": "💖 Pet", "💧 Полити": "💧 Water"});
