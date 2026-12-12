  // ═════ v3.34: ❓ вікторина, 📒 шпаргалка, ⏰ нагадування, 🎮 Discord, 🚨 сигналізація, 💤 сплячі модери, 🌊 хвилі спаму, 🤝 чорний список партнерів ═════
  const canSetX = () => me && (me.role === 'broadcaster' || me.super);
  const hhmm = t => new Date(t).toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'uk-UA', { hour: '2-digit', minute: '2-digit' });
  const dayTime = t => new Date(t).toLocaleString(LANG === 'en' ? 'en-GB' : 'uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  // ── ❓ вікторина (кнопка в швидкій панелі) ──
  let quizOpen = false, quizShown = '';
  function initQuiz() {
    if (!$('quizBtn')) return;
    $('quizBtn').onclick = () => { quizOpen = !quizOpen; renderQuiz(st); };
    $('quizX').onclick = () => { quizOpen = false; renderQuiz(st); };
    const go = json => api('/api/quiz/start', { json }).then(() => { toast(tr('❓ Питання на стрімі — чат відповідає')); return true; }).catch(er => { toast(er.message, true); return false; });
    $('quizSaveL').hidden = !(me.role === 'broadcaster' || me.super);
    $('quizRand').onclick = () => go({});
    $('quizWho').onclick = () => go({ who: true });
    $('quizForm').onsubmit = e => {
      e.preventDefault();
      const a = $$('#quizForm .quiz-ans input').map(x => x.value.trim()).filter(Boolean), p = [$('quizOwn').value.trim(), ...a];
      if (!p[0]) return toast(tr('Напиши питання'), true);
      if (!a[0]) return toast(tr('Перше поле — правильна відповідь'), true);
      if (a.length < 2) return toast(tr('Потрібна хоча б одна хибна відповідь'), true);
      go({ q: p[0], a: a.slice(0, 4), save: $('quizSave').checked }).then(ok => { if (ok) { $('quizOwn').value = ''; $$('#quizForm .quiz-ans input').forEach(x => { x.value = ''; }); } });
    };
    $('quizShow').onclick = () => $('quizOpts').classList.toggle('reveal');
    $('quizStop').onclick = () => confirm(tr('Зупинити питання без результату?')) && api('/api/quiz/stop', { json: {} }).catch(er => toast(er.message, true));
  }
  function renderQuiz(s) {
    const Q = s && s.quiz; if (!Q || !$('quizBtn')) return;
    $('quizBtn').hidden = !Q.enabled || (cfg.deny || []).includes('games');
    $('quizBtn').classList.toggle('on', !!Q.live);
    $('quizBox').hidden = !(Q.enabled && quizOpen);
    if ($('quizBox').hidden) return;
    const L = Q.live;
    $('quizLive').hidden = !L; $('quizIdle').hidden = !!L;
    $('quizWho').hidden = !Q.who; $('quizWho').disabled = !Q.whoReady;
    $('quizWho').title = Q.whoReady ? tr('Справжнє повідомлення з чату, глядачі вгадують автора') : tr('Замало повідомлень у чаті: треба хоча б 4 різні люди за останні 45 хв');
    if (!L) { $('quizSub').textContent = Q.demo ? tr('своїх питань ще немає — беру приклади') : `${tr('питань')}: ${Q.count}`; quizShown = ''; return; }
    const key = L.startedAt + L.q;
    if (quizShown !== key) {
      quizShown = key; $('quizOpts').classList.remove('reveal');
      $('quizQ').textContent = L.kind === 'who' ? `🗨 «${L.quote}»` : L.q;
      $('quizOpts').innerHTML = '';
      L.opts.forEach((o, i) => { const li = document.createElement('li'); li.textContent = o; if (i === L.ok) li.className = 'ok'; $('quizOpts').appendChild(li); });
    }
    $('quizSub').textContent = `${tr('відповіли')}: ${L.n} · ${tr('лишилось')} ~${Math.max(0, Math.round((L.endsAt - Date.now()) / 1000))} ${tr('с')}`;
  }
  function initQuizCfg() {
    if (!$('quizCfgBox')) return;
    const save = (b, ok) => api('/api/quiz/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('qcOn').onchange = e => save({ enabled: e.target.checked }, e.target.checked ? tr('❓ Вікторину увімкнено') : tr('Вікторину вимкнено'));
    $('qcSec').onchange = e => save({ seconds: +e.target.value }, tr('Збережено'));
    $('qcChat').onchange = e => save({ chat: e.target.checked }, tr('Збережено'));
    $('qcWho').onchange = e => save({ who: e.target.checked }, tr('Збережено'));
    $('qcStart').onchange = e => save({ chatStart: e.target.value }, tr('Збережено'));
    $('qcGap').onchange = e => save({ chatGap: +e.target.value }, tr('Збережено'));
    $('qcList').oninput = () => { $('qcList').dataset.dirty = '1'; };
    $('qcAdd').onclick = () => { $('qcList').dataset.dirty = '1'; const r = qcRow({ q: '', a: [] }); $('qcList').prepend(r); r.querySelector('input').focus(); };
    $('qcImport').onclick = () => {
      const rows = $('qcText').value.split(/\r?\n/).map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && p.length >= 3);
      if (!rows.length) return toast(tr('Формат: Питання? | правильна | хибна | хибна'), true);
      rows.reverse().forEach(p => $('qcList').prepend(qcRow({ q: p[0], a: p.slice(1, 5) })));
      $('qcText').value = ''; $('qcList').dataset.dirty = '1'; toast(`${tr('Додано')}: ${rows.length} — ${tr('не забудь зберегти')}`);
    };
    $('qcSave').onclick = () => {
      const questions = $$('#qcList .qc-row').map(r => { const v = [...r.querySelectorAll('input')].map(x => x.value.trim()); return { q: v[0], a: v.slice(1).filter(Boolean) }; }).filter(x => x.q || x.a.length);
      const bad = questions.findIndex(x => !x.q || x.a.length < 2);
      if (bad >= 0) return toast(`${tr('Питання')} ${bad + 1}: ${tr('потрібні текст і хоча б 2 відповіді')}`, true);
      save({ questions }).then(r => { if (!r) return; $('qcList').dataset.dirty = ''; toast(`${tr('Збережено питань')}: ${r.quiz.count}`); drawQuizCfg({ quiz: r.quiz }, true); });
    };
    $('qcReset').onclick = () => confirm(tr('Обнулити таблицю знавців?')) && save({ resetTop: true }, tr('Обнулено'));
  }
  function qcRow(x) {
    const r = document.createElement('div'); r.className = 'qc-row';
    r.innerHTML = `<input class="input qc-q" maxlength="200" placeholder="${tr('Питання')}"><div class="quiz-ans">${[0, 1, 2, 3].map(i => `<label${i ? '' : ' class="ok"'}><span>${i + 1}${i ? '' : ' ✅'}</span><input class="input" maxlength="60" placeholder="${i ? tr('хибна') : tr('правильна')}"></label>`).join('')}</div><button class="btn ghost" type="button" title="${tr('Прибрати')}">✕</button>`;
    const ins = r.querySelectorAll('input'); ins[0].value = x.q || ''; (x.a || []).slice(0, 4).forEach((v, i) => { ins[i + 1].value = v; });
    r.querySelector('button').onclick = () => { r.remove(); $('qcList').dataset.dirty = '1'; };
    return r;
  }
  function drawQuizCfg(s) {
    const Q = s.quiz; if (!Q || !$('quizCfgBox')) return;
    $('qcOn').checked = Q.enabled; $('qcSec').value = String(Q.seconds); $('qcChat').checked = Q.chat; $('qcWho').checked = Q.who;
    $('qcStart').value = Q.chatStart; $('qcGap').value = String(Q.chatGap);
    $('qcCount').textContent = Q.count ? `${tr('Твоїх питань')}: ${Q.count}` : tr('Поки немає своїх питань — програма бере кілька прикладів');
    if ((!$('qcList').dataset.dirty || arguments[1]) && !$('qcList').contains(document.activeElement)) {
      const key = JSON.stringify(Q.questions || []);
      if (arguments[1] || $('qcList').dataset.key !== key) { $('qcList').dataset.key = key; $('qcList').innerHTML = ''; (Q.questions || []).forEach(x => $('qcList').appendChild(qcRow(x))); }
    }
    topRows($('qcTop'), Q.top, x => x.w);
  }

  // ── 📒 шпаргалка по грі ──
  let cheatCur = null, cheatTimer = 0;
  async function cheatLoad(game) {
    if (!$('cheatBox')) return;
    try {
      const r = await api('/api/cheat' + (game != null ? '?game=' + encodeURIComponent(game) : ''));
      cheatCur = r;
      const sel = $('cheatSel'), opts = new Map();
      opts.set(r.current || '', (r.current ? '🎮 ' + r.current : '📌 ' + tr('Загальне')) + ' · ' + tr('зараз'));
      for (const x of r.list) if (!opts.has(x.game)) opts.set(x.game, (x.game ? '🎮 ' + x.game : '📌 ' + tr('Загальне')));
      if (!opts.has('')) opts.set('', '📌 ' + tr('Загальне'));
      sel.innerHTML = ''; for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); }
      sel.value = r.game;
      if (document.activeElement !== $('cheatTxt') || !$('cheatTxt').dataset.dirty) { $('cheatTxt').value = r.text; $('cheatTxt').dataset.dirty = ''; }
      $('cheatHint').textContent = r.at ? `${tr('змінив')} ${r.by} · ${fmtAgo(r.at)}` : '';
    } catch {}
  }
  function initCheat() {
    if (!$('cheatBox')) return;
    $('cheatSel').onchange = () => cheatLoad($('cheatSel').value);
    $('cheatTxt').oninput = () => { $('cheatTxt').dataset.dirty = '1'; clearTimeout(cheatTimer); cheatTimer = setTimeout(cheatSave, 2500); };
    const cheatSave = () => api('/api/cheat', { json: { game: cheatCur ? cheatCur.game : '', text: $('cheatTxt').value } })
      .then(r => { $('cheatTxt').dataset.dirty = ''; $('cheatHint').textContent = `💾 ${tr('збережено')} · ${hhmm(Date.now())}`; cheatCur = { ...cheatCur, ...r }; }).catch(e => toast(e.message, true));
    $('cheatSave').onclick = () => { clearTimeout(cheatTimer); cheatSave(); };
    cheatLoad();
    setInterval(() => { if (!$('cheatTxt').dataset.dirty && document.activeElement !== $('cheatTxt')) cheatLoad($('cheatSel').value); }, 60000);
  }
  function onCheatEvent(d) { if (cheatCur && d.key === cheatCur.key && !$('cheatTxt').dataset.dirty) cheatLoad(cheatCur.game); }

  // ── ⏰ нагадування стрімеру ──
  function drawReminders(list) {
    const ul = $('remindList'); if (!ul) return; ul.innerHTML = '';
    if (!list.length) { ul.innerHTML = `<li class="dim">${tr('Нагадувань немає')}</li>`; return; }
    for (const x of list) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="t"><b></b><span class="dim"></span></span><button class="btn ghost" type="button">✕</button>';
      li.querySelector('b').textContent = '⏰ ' + x.text;
      li.querySelector('.dim').textContent = ` · ${hhmm(x.at)}${x.every ? ' · ' + tr('повторюється') : ''} · ${x.byName}`;
      const b = li.querySelector('button'); b.title = tr('Прибрати');
      b.hidden = !(me.role === 'broadcaster' || me.super || x.by === me.login);
      b.onclick = () => api('/api/reminders', { json: { del: x.id } }).then(r => drawReminders(r.list)).catch(e => toast(e.message, true));
      ul.appendChild(li);
    }
  }
  function initReminders() {
    if (!$('remindBox')) return;
    $('remindWhen').onchange = () => { $('remindTime').hidden = $('remindWhen').value !== 'time'; if (!$('remindTime').hidden) $('remindTime').focus(); };
    $('remindForm').onsubmit = e => {
      e.preventDefault();
      const w = $('remindWhen').value, body = { text: $('remindText').value, every: +$('remindEvery').value };
      if (w === 'time') { if (!$('remindTime').value) return toast(tr('Вибери час'), true); body.time = $('remindTime').value; } else body.mins = +w;
      api('/api/reminders', { json: body }).then(r => { $('remindText').value = ''; drawReminders(r.list); toast('⏰ ' + tr('Нагадування додано')); }).catch(er => toast(er.message, true));
    };
    api('/api/reminders').then(r => drawReminders(r.list)).catch(() => {});
  }
  function onRemind(d) {
    if (me.role !== 'broadcaster') return;
    toast(`⏰ ${d.text}${d.by ? ' — ' + d.by : ''}`);
    try { if (window.MDStitch) MDStitch.play('rustle'); } catch {}
  }

  // ── 🎮 Discord ──
  function initDiscord() {
    if (!$('discordBox')) return;
    const save = (b, ok) => api('/api/discord', { json: b }).then(r => { ok && toast(ok); drawDiscord({ discord: r.discord }); return r; }).catch(e => { toast(e.message, true); });
    $('dcSave').onclick = () => { if (!$('dcHook').value.trim()) return toast(tr('Встав посилання вебхука'), true); save({ hook: $('dcHook').value }, '🎮 ' + tr('Discord підключено')).then(r => { if (r) $('dcHook').value = ''; }); };
    $('dcOff').onclick = () => confirm(tr('Відключити Discord?')) && save({ hook: '' }, tr('Відключено'));
    $('dcTest').onclick = () => save({ test: true }, '🧪 ' + tr('Надіслано — глянь канал у Discord'));
    $('dcBakNow').onclick = () => save({ backupNow: true }, '🗄 ' + tr('Копію надіслано в Discord'));
    for (const [id, k] of [['dcAnn', 'ann'], ['dcBak', 'backup'], ['dcAlarm', 'alarms'], ['dcChat', 'modchat']]) $(id).onchange = e => save({ [k]: e.target.checked }, tr('Збережено'));
    $('dcText').onchange = () => save({ text: $('dcText').value }, tr('Збережено'));
  }
  function drawDiscord(s) {
    const D = s.discord; if (!D || !$('discordBox')) return;
    $('dcOpts').hidden = !D.on; $('dcOff').hidden = !D.on;
    $('dcHook').placeholder = D.on ? `${tr('підключено')} ${D.hookTail} · ${tr('встав нове, щоб замінити')}` : 'https://discord.com/api/webhooks/…';
    $('dcSt').textContent = D.error ? '⚠️ ' + D.error : D.on ? `✅ ${tr('підключено')}${D.bakLast ? ' · 🗄 ' + fmtAgo(D.bakLast) : ''}` : '';
    $('dcAnn').checked = D.ann; $('dcBak').checked = D.backup; $('dcAlarm').checked = D.alarms; $('dcChat').checked = D.modchat;
    if (document.activeElement !== $('dcText')) $('dcText').value = D.text || '';
  }

  // ── 🚨 сигналізація оверлею і 💤 сплячі модери (🔐 Безпека) ──
  function initSecWatch() {
    if (!$('secWatch')) return;
    const save = (b, ok) => api('/api/sec/settings', { json: b }).then(r => { ok && toast(ok); drawSecWatch(r.sec); return r; }).catch(e => toast(e.message, true));
    $('secOvWatch').onchange = e => save({ ovWatch: e.target.checked }, tr('Збережено'));
    $('secOvForget').onclick = () => save({ ovForget: 'all' }, tr('Список очищено'));
    $('secSleep').onchange = e => save({ sleepDays: +e.target.value }, tr('Збережено'));
    $('secRegen').onclick = () => regenOverlay();
  }
  function regenOverlay() {
    if (!confirm(tr('Зробити нове посилання оверлею? Старе перестане працювати — нове треба буде вставити в OBS (Налаштування дропу → OBS і посилання).'))) return;
    api('/api/regen-key', { method: 'POST' }).then(r => toast(r && r.obsChanged ? '🔄 ' + tr('Нове посилання вже в OBS') : '🔄 ' + tr('Готово: встав нове посилання в OBS'))).catch(e => toast(e.message, true));
  }
  function drawSecWatch(S) {
    if (!S || !$('secWatch')) return;
    $('secOvWatch').checked = S.ovWatch;
    const ul = $('secOvList'); ul.innerHTML = '';
    if (!S.ovSeen.length) ul.innerHTML = `<li class="dim">${tr('Посилання оверлею ще ніхто не відкривав з іншого місця')}</li>`;
    for (const e of S.ovSeen) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="t"><b></b><span class="dim"></span></span><button class="btn ghost" type="button">✕</button>';
      li.querySelector('b').textContent = `${e.where === 'private' ? '🔒' : '📺'} ${e.ua}`;
      li.querySelector('.dim').textContent = ` · ${e.place || e.ip || ''} · ${tr('уперше')} ${dayTime(e.first)} · ${tr('востаннє')} ${fmtAgo(e.last)}`;
      const b = li.querySelector('button'); b.title = tr('Це я — забути');
      b.onclick = () => api('/api/sec/settings', { json: { ovForget: e.id } }).then(r => drawSecWatch(r.sec)).catch(er => toast(er.message, true));
      ul.appendChild(li);
    }
    const sel = $('secSleep');
    if (!sel.options.length) sel.innerHTML = S.sleepList.map(d => `<option value="${d}">${d ? d + ' ' + tr('днів') : tr('ніколи')}</option>`).join('');
    sel.value = String(S.sleepDays);
    const sl = $('secSleepList'); sl.innerHTML = '';
    for (const u of S.sleeping || []) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="t"><b></b><span class="dim"></span></span><button class="btn sky" type="button"></button>';
      li.querySelector('b').textContent = '💤 ' + (u.name || u.login);
      li.querySelector('.dim').textContent = ` · ${tr('востаннє')} ${u.last ? dayTime(u.last) : '—'}`;
      const b = li.querySelector('button'); b.textContent = tr('Повернути доступ');
      b.onclick = () => api('/api/mods/' + encodeURIComponent(u.login), { json: { wake: true } }).then(() => { toast('✅ @' + u.login); api('/api/sec').then(drawSecWatch); }).catch(er => toast(er.message, true));
      sl.appendChild(li);
    }
  }

  // ── 📱 пристрої модера (у списку модерів) ──
  function toggleDevices(row, m) {
    const old = row.querySelector('.dev-box'); if (old) { old.remove(); return; }
    const box = document.createElement('div'); box.className = 'perm-box dev-box';
    const draw = d => {
      box.innerHTML = `<div class="dim">📱 ${tr('Пристрої')} @${esc(m.login)}:</div>`;
      if (!d.devs.length) box.insertAdjacentHTML('beforeend', `<div class="dim">${tr('Ще немає записаних пристроїв (зʼявляться після наступного входу)')}</div>`);
      for (const x of d.devs) {
        const r = document.createElement('div'); r.className = 'dev-row';
        r.innerHTML = '<span class="t"><b></b> <span class="dim"></span></span><button class="btn ghost" type="button"></button>';
        r.querySelector('b').textContent = (x.online ? '🟢 ' : '') + x.ua;
        r.querySelector('.dim').textContent = `${x.place ? x.place + ' · ' : ''}${tr('востаннє')} ${fmtAgo(x.last)}`;
        const b = r.querySelector('button'); b.textContent = tr('Вийти');
        b.onclick = () => confirm(`${tr('Вийти з цього пристрою')} (${x.ua})? ${tr('Увійти з нього знову модер зможе, лише коли ти повернеш доступ.')}`) && act({ action: 'out', id: x.id });
        box.appendChild(r);
      }
      const btns = document.createElement('div'); btns.className = 'btns';
      if (d.devs.length) btns.appendChild(btn(tr('🚫 Вийти з усіх'), 'danger', () => confirm(tr('Вийти з усіх пристроїв модера?')) && act({ action: 'outall' })));
      if (d.revoked) btns.appendChild(btn(`↩ ${tr('Дозволити вилогінені')} (${d.revoked})`, 'ghost', () => act({ action: 'unrevoke' })));
      box.appendChild(btns);
      box.insertAdjacentHTML('beforeend', `<div class="hint">${tr('Загубили телефон? Вийди з нього тут, а модер хай ще й вийде з Twitch на тому пристрої або змінить пароль Twitch.')}</div>`);
    };
    const act = body => api(`/api/mods/${encodeURIComponent(m.login)}/devices`, { json: body }).then(r => { m.devs = r.devs; m.revoked = r.revoked; draw(r); toast(tr('💾 Збережено')); }).catch(er => toast(er.message, true));
    draw({ devs: m.devs || [], revoked: m.revoked || 0 });
    row.appendChild(box);
  }

  // ── 🌊 хвилі спаму, 🤝 чорний список партнерів, 💬 пояснення покарань (чат каналу) ──
  const TCX = { waves: new Map(), shared: [], auto: false, peers: [], punish: null };
  function tcExtraLoad(r) {
    TCX.shared = r.sharedBans || []; TCX.auto = !!r.shareAuto; TCX.peers = r.sharePeers || []; TCX.punish = r.punish || null;
    TCX.waves.clear(); for (const w of r.waves || []) TCX.waves.set(w.id, w);
    drawWaves(); drawShared(); drawPunish();
  }
  function tcExtraEvent(d) {
    if (d.young) onYoung(d.young);
    if (d.wave) { TCX.waves.set(d.wave.id, d.wave); drawWaves(); }
    if (d.sharedBans) { TCX.shared = d.sharedBans; drawShared(); }
    if ('shareAuto' in d) { TCX.auto = d.shareAuto; drawShared(); }
    if (d.punish) { TCX.punish = d.punish; drawPunish(); }
    if (d.shared) { const r = $('tcList').querySelector(`.tcm[data-id="${CSS.escape(d.shared.id)}"]`); if (r && !r.querySelector('.tcm-shared')) { r.classList.add('flag'); const n = r.querySelector('.tcm-n'); if (n) n.after(tcSharedBadge(d.shared)); } }
  }
  function tcSharedBadge(s) {
    const i = document.createElement('span'); i.className = 'tcm-evade tcm-shared';
    i.textContent = '🤝⛔ ' + (s.from || []).join(', ');
    i.title = tr('Забанений у партнера') + (s.reason ? ': ' + s.reason : '');
    return i;
  }
  function drawWaves() {
    const box = $('tcWaves'); if (!box) return; box.innerHTML = '';
    for (const w of TCX.waves.values()) {
      if (w.done) continue;
      const el = document.createElement('div'); el.className = 'tc-wave';
      el.innerHTML = '<div class="tw-h">🌊 <b></b></div><div class="tw-s"></div><div class="tw-l dim"></div><div class="tw-b"></div>';
      el.querySelector('b').textContent = `${tr('Хвиля спаму')}: ${w.n} ${tr('акаунтів')}, ${w.msgs} ${tr('повідомлень')}`;
      el.querySelector('.tw-s').textContent = '«' + w.sample + '»';
      el.querySelector('.tw-l').textContent = w.logins.map(l => '@' + l).join(' ');
      const B = el.querySelector('.tw-b'), go = action => api('/api/tchat/wave', { json: { id: w.id, action } }).then(r => { if (action !== 'ignore') toast(`🌊 ${tr('Готово')}: ${r.done}${r.fail ? ` · ${tr('не вийшло')}: ${r.fail}` : ''}`); }).catch(e => toast(e.message, true));
      B.appendChild(btn('⛔ ' + tr('Забанити всіх'), 'danger', () => confirm(`${tr('Забанити')} ${w.n} ${tr('акаунтів')}?`) && go('ban')));
      B.appendChild(btn('🗑 ' + tr('Лише видалити'), 'ghost', () => go('delete')));
      B.appendChild(btn('✕ ' + tr('Це не спам'), 'ghost', () => go('ignore')));
      box.appendChild(el);
    }
  }
  function drawShared() {
    if (!$('tlShareSec')) return;
    $('tlShareSub').textContent = TCX.shared.length ? `${TCX.shared.length}` : '';
    $('tlShareHint').textContent = TCX.peers.length ? `${tr('Ділимося банами з')}: ${TCX.peers.join(', ')}. ${tr('Їхніх забанених тут підсвічує 🤝⛔.')}`
      : tr('Увімкни «Ділитися банами» у партнера: Налаштування дропу → 🤝 Спільний стрім. Обидва мають погодитись.');
    $('tlShareAutoRow').hidden = me.role !== 'broadcaster'; $('tlShareAuto').checked = TCX.auto;
    const box = $('tlShare'); box.innerHTML = '';
    for (const s of TCX.shared.slice(0, 60)) {
      const r = document.createElement('div'); r.className = 'dev-row';
      r.innerHTML = '<span class="t"><b></b> <span class="dim"></span></span><span class="tw-b"></span>';
      r.querySelector('b').textContent = '@' + s.login;
      r.querySelector('.dim').textContent = `${s.from.join(', ')}${s.reason ? ' · ' + s.reason : ''}`;
      const B = r.querySelector('.tw-b');
      B.appendChild(btn('⛔', 'ghost', () => confirm(`${tr('Забанити')} @${s.login}?`) && api('/api/tchat/shared', { json: { login: s.login } }).then(() => toast('⛔ @' + s.login)).catch(e => toast(e.message, true)), tr('Забанити й у себе')));
      B.appendChild(btn('✕', 'ghost', () => api('/api/tchat/shared', { json: { login: s.login, action: 'forget' } }).catch(e => toast(e.message, true)), tr('Прибрати зі списку')));
      box.appendChild(r);
    }
  }
  function drawPunish() {
    const P = TCX.punish; if (!P || !$('tlPunSec')) return;
    $('tlPunSec').hidden = !canSetX();
    $('tlPunOn').checked = P.on; $('tlPunHow').value = P.how;
    if (document.activeElement !== $('tlPunTpl')) $('tlPunTpl').value = P.tpl;
  }
  function initTcExtra() {
    if (!$('tlShareSec')) return;
    $('tlShareAuto').onchange = e => api('/api/tchat/shared', { json: { action: 'auto', on: e.target.checked } }).then(() => toast(tr('Збережено'))).catch(er => toast(er.message, true));
    const pun = b => api('/api/tchat/punish', { json: b }).then(() => toast(tr('Збережено'))).catch(er => toast(er.message, true));
    $('tlPunOn').onchange = e => pun({ on: e.target.checked });
    $('tlPunHow').onchange = e => pun({ how: e.target.value });
    $('tlPunSave').onclick = () => pun({ tpl: $('tlPunTpl').value });
  }
