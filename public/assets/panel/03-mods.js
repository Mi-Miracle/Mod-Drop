// Панель Mod Drop — частина «03-mods». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ обмеження модера (пауза / кулдаун) ═════
  function setLimits(l) {
    limits = l;
    if (me.role === 'broadcaster') return;
    cdUntil = l.cooldownLeft > 0 ? Date.now() + l.cooldownLeft * 1000 : 0;
    $('cdChip').hidden = !l.cooldown;
    $('cdTxt').textContent = `${tr('кулдаун')} ${fmtCd(l.cooldown)}`;
    const pb = $('pauseBanner');
    pb.hidden = !(l.pausedUntil > Date.now());
    if (!pb.hidden) pb.textContent = `⏸ ${tr('Стрімер призупинив тобі надсилання до')} ${new Date(l.pausedUntil).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}.`;
    updateSend();
  }
  function tickCooldown() {
    if (!me || me.role === 'broadcaster') return;
    if (limits && limits.pausedUntil && limits.pausedUntil <= Date.now()) { limits.pausedUntil = 0; $('pauseBanner').hidden = true; }
    updateSend();
  }
  const fmtCd = s => s >= 60 ? (s % 60 ? `${Math.floor(s / 60)} ${tr('хв')} ${s % 60} ${tr('с')}` : `${s / 60} ${tr('хв')}`) : `${s} ${tr('с')}`;

  // ═════ 📤 Дропи / 🎛 Керування — окремі вкладки, щоб не гортати налаштування під дропами ═════
  let view = 'drops';
  function setView(v, save = true) {
    if ($('viewTabs').hidden) v = 'drops';
    view = v === 'manage' && !$('viewTabs').querySelector('[data-v=manage]').hidden ? 'manage' : v === 'stream' ? 'stream' : v === 'ann' && !$('vtAnn').hidden ? 'ann' : v === 'music' && !$('vtMusic').hidden ? 'music' : 'drops';
    document.querySelector('.main').hidden = view !== 'drops';
    $('musicView').hidden = view !== 'music'; if (view === 'music') srOpen();
    $('streamView').hidden = view !== 'stream';
    if (view === 'stream') openStreamView(); else closeStreamView();
    $('manage').hidden = view !== 'manage' && view !== 'ann';
    $('manage').classList.toggle('ann', view === 'ann');
    $('mTabs').hidden = view !== 'manage';
    if (view === 'manage' || view === 'ann') setGroup(group, false);
    setTimeout(refreshFrame);
    document.body.classList.toggle('view-manage', view === 'manage' || view === 'ann');
    document.body.classList.toggle('view-stream', view === 'stream');
    document.body.classList.toggle('view-music', view === 'music');
    for (const b of $$('#viewTabs button')) b.classList.toggle('on', b.dataset.v === view);
    if (save) { try { localStorage.setItem('md_view', view); } catch {} }
  }
  function initViews(modOnly) {
    if (initViews.done) return; initViews.done = true;
    $('viewTabs').hidden = false;
    $('viewTabs').querySelector('[data-v=manage]').hidden = !!modOnly;
    for (const b of $$('#viewTabs button')) b.onclick = () => { setView(b.dataset.v); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    let v = 'drops'; try { v = localStorage.getItem('md_view') || 'drops'; } catch {}
    initViews.want = v;
    setView(v, false);
  }
  const toDrops = () => { if (view !== 'drops') setView('drops'); };
  // підвкладки керування: кожна картка має data-group; порожні (напр. у супер-модератора) ховаються
  let group = 'main';
  try { group = localStorage.getItem('md_group') || 'main'; } catch {}
  function setGroup(g, save = true) {
    const cards = $$('#manage > .card[data-group]');
    const avail = new Set(cards.filter(c => !c.hidden && !c.dataset.off).map(c => c.dataset.group));
    // 📣 анонси (група tg) живуть в окремій верхній вкладці, а не в налаштуваннях
    const ann = avail.delete('tg');
    $('vtAnn').hidden = !ann || $('viewTabs').hidden;
    if (ann && initViews.want === 'ann') { initViews.want = ''; setView('ann', false); return; }
    if (view === 'ann') {
      if (!ann) return setView('drops', false);
      for (const c of cards) c.classList.toggle('g-off', c.dataset.group !== 'tg');
      $('manage').classList.toggle('one', cards.filter(c => c.dataset.group === 'tg' && !c.hidden).length < 2);
      return;
    }
    for (const b of $$('#mTabs button')) b.hidden = !avail.has(b.dataset.g);
    if (!avail.has(g)) g = [...$$('#mTabs button')].map(b => b.dataset.g).find(x => avail.has(x)) || 'main';
    group = g;
    for (const c of cards) c.classList.toggle('g-off', c.dataset.group !== g);
    for (const b of $$('#mTabs button')) b.classList.toggle('on', b.dataset.g === g);
    const shown = cards.filter(c => c.dataset.group === g && !c.hidden);
    $('manage').classList.toggle('one', shown.length < 2 || g === 'log' || g === 'diag');
    if (g === 'diag' && view === 'manage' && me && (me.role === 'broadcaster' || me.super)) runDiag();
    if (g === 'zones' && view === 'manage' && me && (me.role === 'broadcaster' || me.realSuper)) { znList = (st && st.avoidZones) || []; drawZones(); loadZnFrame(false); drawLook(); loadRanks(); }
    else if (g === 'zones' && view === 'manage' && me && (me.sections || []).includes('look')) { drawLook(); loadRanks(); }
    if (save) { try { localStorage.setItem('md_group', g); } catch {} }
  }
  for (const b of $$('#mTabs button')) b.onclick = () => setGroup(b.dataset.g);

  // ═════ модератори (стрімер) ═════
  const CD_OPTS = [0, 3, 5, 10, 15, 30, 60, 120, 300, 600];
  let modsData = { mods: [], defaultCooldown: 5 };
  // супер-модератор: ті самі налаштування, що в стрімера, але без ключів, людей і особистого вікна
  function initSuperMod() {
    initViews();
    try { initDuelCfg(); initWordsCfg(); initCrocCfg(); initGuessCfg(); initPetCfg(); initQuizCfg(); initGames2Cfg(); initBot(); } catch (e) { console.warn(e); }
    MDSecret.enhance($('manage'));
    const full = !!me.realSuper;   // ⭐ справжній супер-модер: усе, крім ключів
    document.body.classList.add('not-owner');
    // супер-модеру ховаємо лише ключі: посилання оверлею з ключем, особисте вікно стрімера й безпеку його акаунта
    const HIDE = full ? ['linkBox', 'ownerLinks', 'privBox', 'secWatch']
      : ['modsBox', 'sdBox', 'hkBox', 'linkBox', 'ownerLinks', 'privBox', 'diagBox', 'zonesBox', 'lookBox', 'alertsBox', 'fieldBox', 'goalBox', 'moodBox', 'inboxBox', 'tgBox', 'voiceBox', 'coopBox', 'discordBox', 'secWatch', 'dntBox', 'appRunBox'];
    for (const id of HIDE) { const el = $(id); if (el) el.hidden = true; }
    if (full) for (const c of $$('#manage > .card[data-group="sec"]')) c.hidden = true;
    setGroup(group, false);
    $('setupLink').hidden = true; $('setupTop').hidden = true;
    const rl = $('userBox').querySelector('.rl'); if (rl) rl.textContent = me.sections ? '🔑 модератор' : '⭐ супер-модератор';
    const note = document.createElement('div'); note.className = 'hint'; note.style.margin = '0 0 10px';
    note.textContent = me.sections ? tr('Стрімер відкрив тобі розділи налаштувань') + ': ' + me.sections.map(k => tr((cfg.sectionsAll || {})[k] || k)).join(', ') + '.' : 'Тобі видали права супер-модератора: доступні налаштування стріму. Ключі, список модерів і особисте вікно стрімера сховані.';
    $('ownerBox').insertBefore(note, $('ownerBox').firstChild.nextSibling);
    $('defCd').innerHTML = CD_OPTS.map(v => `<option value="${v}">${v ? fmtCd(v) : 'без кулдауну'}</option>`).join('');
    $('defCd').onchange = e => api('/api/settings', { json: { defaultCooldown: +e.target.value } }).then(() => toast('Збережено')).catch(er => toast(er.message, true));
    initNotify();
    initQueueOwner();
    initExtras();
    initLog();
    initMascotCfg();
    $('enabled').onchange = e => api('/api/toggle', { json: { enabled: e.target.checked } }).catch(er => toast(er.message, true));
    $('clearHist').onclick = () => api('/api/history/clear', { method: 'POST' }).catch(er => toast(er.message, true));
    if (full) {
      for (const f of [initMods, initZones, initLook, initAlerts, initScene, initInboxCfg, initTg, initCoopCfg, initDiag, initMono, initDiscord, initDnt, initAppBox, initVoiceHelper, initAi, initFf, initMyKeys]) { try { f(); } catch (e) { console.warn(e); } }
      setGroup(group, false);
    } else if (me.sections) applySections(me.sections);
  }
  function initMods() {
    $('defCd').innerHTML = CD_OPTS.map(v => `<option value="${v}">${v ? fmtCd(v) : 'без кулдауну'}</option>`).join('');
    $('defCd').onchange = e => api('/api/settings', { json: { defaultCooldown: +e.target.value } }).then(() => toast('Збережено')).catch(er => toast(er.message, true));
    $('addMod').onsubmit = async e => {
      e.preventDefault();
      const login = $('addLogin').value.trim(); if (!login) return;
      try { await api('/api/mods/add', { json: { login } }); $('addLogin').value = ''; toast(`✅ @${login.replace(/^@/, '')} отримав доступ`); }
      catch (er) { toast(er.message, true); }
    };
  }
  function renderMods(d) {
    modsData = d;
    $('defCd').value = String(d.defaultCooldown);
    const box = $('mods');
    const active = d.mods.filter(m => hasAccess(m)).length;
    $('modsCount').textContent = `${tr('з доступом:')} ${active} · ${tr('онлайн:')} ${d.mods.filter(m => m.online).length}`;
    if (!d.mods.length) { box.innerHTML = '<div class="dim" style="padding:14px 4px">Поки нікого. Модери з\'являться тут, щойно увійдуть. Ще можна натиснути «Підтягнути з Twitch» або додати людину вручну.</div>'; return; }
    box.innerHTML = '';
    const now = Date.now();
    for (const m of d.mods) {
      const ok = hasAccess(m), paused = m.pausedUntil > now;
      const row = document.createElement('div');
      row.className = 'mod' + (ok ? '' : ' blocked');
      const av = m.avatar ? `<img class="av${m.online ? ' on' : ''}" src="${encodeURI(m.avatar)}" alt="">` : `<div class="av${m.online ? ' on' : ''}">${esc((m.name || '?')[0].toUpperCase())}</div>`;
      const badges = [
        m.twitchMod ? '<span class="badge2 tw">Twitch-мод</span>' : '',
        m.status === 'allow' ? '<span class="badge2 ok">доступ дано вручну</span>' : '',
        m.status === 'block' ? '<span class="badge2 bad">⛔ доступ забрано</span>' : '',
        m.sleep ? `<span class="badge2 bad" title="${tr('Доступ призупинено автоматично: давно не заходив у панель')}">💤 ${tr('давно не заходив')}</span>` : '',
        !ok && m.status !== 'block' && !m.sleep ? '<span class="badge2 bad">не модер</span>' : '',
        paused ? `<span class="badge2 pz">⏸ до ${new Date(m.pausedUntil).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</span>` : '',
        m.cooldown != null ? `<span class="badge2">⏱ ${m.cooldown ? fmtCd(m.cooldown) : 'без кулдауну'}</span>` : '',
        m.sent ? `<span class="badge2">📤 ${m.sent}</span>` : '',
        m.online ? '<span class="badge2 ok">онлайн</span>' : '',
      ].join('');
      row.innerHTML = `${av}<div class="info"><div class="nm"></div><div class="badges">${badges}</div></div><div class="ctl"></div>`;
      row.querySelector('.nm').textContent = m.name || m.login;
      if (m.color || m.twitchColor) row.querySelector('.nm').style.color = m.color || m.twitchColor;
      const ctl = row.querySelector('.ctl');
      // ⭐ супер-модер керує звичайними модерами, але не собою й не іншими супер-модерами
      if (me.role !== 'broadcaster' && (m.super || m.login === me.login)) { ctl.className = 'ctl dim'; ctl.textContent = m.super ? '⭐ ' + tr('супер-модер') : tr('це ти'); box.appendChild(row); continue; }

      const cd = document.createElement('select'); cd.className = 'input'; cd.title = 'Кулдаун цього модера';
      cd.innerHTML = `<option value="">⏱ ${tr('за замовч.')} (${fmtCd(d.defaultCooldown)})</option>` + CD_OPTS.map(v => `<option value="${v}">⏱ ${v ? fmtCd(v) : 'без кулдауну'}</option>`).join('');
      cd.value = m.cooldown == null ? '' : String(m.cooldown);
      cd.onchange = () => modAct(m.login, { cooldown: cd.value === '' ? null : +cd.value });
      ctl.appendChild(cd);

      // колір плашки «від кого»: свій або з ніка в чаті Twitch
      const cw = document.createElement('span'); cw.className = 'colr';
      const ci = document.createElement('input'); ci.type = 'color'; ci.value = m.color || m.twitchColor || '#ffc531';
      ci.title = m.color ? 'Колір плашки (вибраний вручну — модер може змінити його й сам)' : m.twitchColor ? 'Колір плашки (з ніка в чаті Twitch). Натисни, щоб змінити' : 'Колір плашки: стандартний жовтий. Натисни, щоб вибрати';
      ci.onchange = () => modAct(m.login, { color: ci.value });
      cw.appendChild(ci);
      if (m.color) cw.appendChild(btn('↺', 'ghost', () => modAct(m.login, { color: '' }), m.twitchColor ? 'Повернути колір з Twitch' : 'Повернути стандартний'));
      ctl.appendChild(cw);

      if (ok) {
        if (paused) ctl.appendChild(btn('▶ Зняти паузу', '', () => modAct(m.login, { pauseMinutes: 0 })));
        else {
          const pz = document.createElement('select'); pz.className = 'input'; pz.title = 'Призупинити';
          pz.innerHTML = '<option value="">⏸ Пауза…</option>' + [[5, '5 хв'], [15, '15 хв'], [30, '30 хв'], [60, '1 год'], [180, '3 год'], [720, '12 год']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
          pz.onchange = () => pz.value && modAct(m.login, { pauseMinutes: +pz.value });
          ctl.appendChild(pz);
        }
        if (me.role === 'broadcaster') ctl.appendChild(btn(m.super ? '⭐ Супер ✓' : '☆ Супер', m.super ? 'sky' : 'ghost', () => modAct(m.login, { super: !m.super }).then(() => toast(m.super ? 'Права супер-модератора знято' : `⭐ @${m.login} — супер-модератор`)), m.super ? 'Супер-модератор: має доступ до налаштувань. Натисни, щоб зняти' : 'Дати доступ до налаштувань стріму (без ключів і керування людьми)'));
        const P = cfg.perms || {}, nP = Object.keys(P).length, nD = (m.deny || []).length, nS = (m.sections || []).length;
        ctl.appendChild(btn((nD ? `🔑 ${nP - nD}/${nP}` : '🔑 Права') + (nS ? ` · ⚙️${nS}` : ''), nD || nS ? 'sky' : 'ghost', () => togglePerms(row, m), tr('Що цьому модеру можна')));
        ctl.appendChild(btn(`📱 ${(m.devs || []).length}`, 'ghost', () => toggleDevices(row, m), tr('Пристрої модера: з чого він заходить, вийти з будь-якого')));
        ctl.appendChild(btn('Забрати доступ', 'danger', () => confirm(`Забрати доступ у @${m.login}? Його одразу викине з панелі.`) && modAct(m.login, { status: 'block' })));
      } else if (m.sleep && m.status !== 'block') {
        ctl.appendChild(btn('💤 ' + tr('Повернути доступ'), 'sky', () => modAct(m.login, { wake: true })));
      } else {
        ctl.appendChild(btn('Дати доступ', 'sky', () => modAct(m.login, { status: 'allow' })));
      }
      if (!m.twitchMod) ctl.appendChild(btn('🗑', 'ghost', () => confirm(`Прибрати @${m.login} зі списку?`) && api('/api/mods/' + m.login, { method: 'DELETE' }).catch(er => toast(er.message, true)), 'Прибрати зі списку'));
      box.appendChild(row);
    }
  }
  // 🔑 галочки прав модера
  function togglePerms(row, m) {
    const old = row.querySelector('.perm-box'); if (old) { old.remove(); return; }
    const box = document.createElement('div'); box.className = 'perm-box';
    box.innerHTML = `<div class="dim">${tr('Що можна')} @${esc(m.login)}:</div>`;
    const deny = new Set(m.deny || []);
    for (const [k, label] of Object.entries(cfg.perms || {})) {
      const l = document.createElement('label'); l.className = 'perm-ck';
      l.innerHTML = '<input type="checkbox"><span></span>'; l.querySelector('span').textContent = tr(label);
      const c = l.querySelector('input'); c.checked = !deny.has(k);
      c.onchange = () => { c.checked ? deny.delete(k) : deny.add(k); api(`/api/mods/${encodeURIComponent(m.login)}/perms`, { json: { deny: [...deny] } }).then(r => { m.deny = r.deny; toast(tr('💾 Збережено')); }).catch(er => toast(er.message, true)); };
      box.appendChild(l);
    }
    // 🔑 розділи «Налаштувань дропу»: за замовчуванням відкриті всі, стрімер знімає галочки
    const sec = new Set(m.sections || []);
    const all = Object.entries(cfg.sectionsAll || {});
    if (all.length) { const h = document.createElement('div'); h.className = 'dim perm-h'; h.textContent = m.super ? tr('Розділи налаштувань (супер-модер має всі):') : tr('Розділи «Налаштувань дропу», які він бачить і змінює:'); box.appendChild(h); }
    for (const [k, label] of all) {
      const l = document.createElement('label'); l.className = 'perm-ck';
      l.innerHTML = '<input type="checkbox"><span></span>'; l.querySelector('span').textContent = tr(label);
      const auto = m.super;   // супер-модер має всі розділи
      const c = l.querySelector('input'); c.checked = sec.has(k) || auto; c.disabled = auto;
      c.onchange = () => { c.checked ? sec.add(k) : sec.delete(k); api(`/api/mods/${encodeURIComponent(m.login)}/perms`, { json: { sections: [...sec] } }).then(r => { m.sections = r.sections; toast(tr('💾 Збережено') + ' — ' + tr('панель модера оновиться')); }).catch(e => { c.checked = !c.checked; toast(e.message, true); }); };
      box.appendChild(l);
    }
    row.appendChild(box);
  }
  // модер, якому стрімер відкрив окремі розділи: ховаємо все інше
  const SEC_CARDS = { scene: ['fieldBox', 'goalBox', 'moodBox'], tg: ['tgAnnBox', 'tgBox'], look: ['lookBox'], fans: ['inboxBox'], keys: ['hkBox', 'sdBox'], diag: ['diagBox'] };
  function applySections(sec) {
    for (const c of $$('#manage > .card[data-group]')) if (!sec.includes(c.dataset.group)) c.hidden = true;
    for (const g of sec) for (const id of SEC_CARDS[g] || []) if ($(id)) $(id).hidden = false;
    if (sec.includes('scene')) { try { initScene(); } catch (e) { console.warn(e); } }
    if (sec.includes('tg')) { try { initTg(); } catch (e) { console.warn(e); } }
    if (sec.includes('fans')) { try { initInboxCfg(); } catch (e) { console.warn(e); } }
    if (sec.includes('keys')) { try { initMyKeys(); } catch (e) { console.warn(e); } }
    if (sec.includes('diag')) { try { initDiag(); } catch (e) { console.warn(e); } }
    if (sec.includes('ai')) { try { initAi(); } catch (e) { console.warn(e); } }
    setGroup(group, false);
  }
  // модер: ховаємо кнопки того, що стрімер йому вимкнув (сервер однаково не дасть)
  function applyDeny(deny) {
    cfg.deny = deny || [];
    for (const k of Object.keys(cfg.perms || {})) document.body.classList.toggle('deny-' + k, cfg.deny.includes(k));
  }
  const hasAccess = m => !m.sleep && (m.status === 'allow' || (m.status !== 'block' && m.twitchMod));
  function btn(txt, cls, fn, title) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = txt; b.onclick = fn; if (title) b.title = title; return b; }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function modAct(login, body) { return api('/api/mods/' + login, { json: body }).catch(er => toast(er.message, true)); }

  // ═════ спільне: колір модера, повідомлення після надсилання ═════
  const CONTROL_TXT = { voice: '🎙 Слухаю…', aitalk: '🌻 Сонях слухає…', replay: '⏪ Повтор зберігається…', request: '🙋 Модерів покликано', skip: '⏭ Прибрано з екрана', hide: '🙈 Сховано, черга на паузі', pause: '⏯ Пауза черги перемкнута', pauseon: '⏸ Черга на паузі', resume: '▶ Черга продовжується', clear: '🧹 Чергу очищено', toggle: '🔀 Прийом від модерів перемкнуто', on: '✅ Прийом увімкнено', off: '⛔ Прийом вимкнено', drawclear: '🧹 Малюнки стерто' };
  function whoEl(by) {
    const s = document.createElement('span');
    const dot = document.createElement('i'); dot.className = 'who-dot';
    if (by && by.color) { dot.style.background = by.color; s.append(dot); }
    s.append((by && (by.name || by.login)) || 'модер');
    return s;
  }
  let rehearseOn = false;
  const rehF = () => (rehearseOn ? { rehearsal: 1 } : {});
  const nowBody = () => ({ ...(me.role === 'broadcaster' && $('nowChk').checked ? { now: 1 } : {}), ...($('privChk').checked ? { private: 1 } : {}), ...rehF() });
  // ↩ після «Показати»: смужка з відліком і кнопкою «Відкликати»; або звичайне повідомлення
  let undoT = null;
  function afterSent(r, def) {
    if (!r || !r.held) return toast(sentMsg(r, def));
    const bar = $('undoBar'), id = r.item.id, end = Date.now() + r.held * 1000;
    clearInterval(undoT); bar.hidden = false; bar.classList.remove('gone');
    $('undoLine').style.animation = 'none'; void $('undoLine').offsetWidth; $('undoLine').style.animation = `undoLine ${r.held}s linear forwards`;
    const tick = () => { const left = Math.ceil((end - Date.now()) / 1000); $('undoTxt').textContent = left > 0 ? `${tr(r.private ? '🔒 Тільки стрімеру' : '📤 На екран')} ${tr('через')} ${left} ${tr('с')}` : tr('📤 Надсилаю…'); if (left <= 0) { clearInterval(undoT); setTimeout(() => { bar.hidden = true; }, 600); } };
    tick(); undoT = setInterval(tick, 250);
    $('undoBtn').onclick = () => { clearInterval(undoT); bar.hidden = true; api('/api/undo', { json: { id } }).then(() => toast('↩ Відкликано — нікуди не пішло')).catch(er => toast(er.message, true)); };
  }
  const sentMsg = (r, def) => r && r.private ? '🔒 Надіслано тільки стрімеру, на стрім не пішло' : r && r.queued ? `📋 У черзі: №${r.queued}. Покажеться, щойно звільниться екран` : (def || '✅ Вже на стрімі!');

  // ═════ свій колір плашки ═════
  function initMyColor() {
    initBuddy(); initCredBtn();
    const box = $('myColorBox'), inp = $('myColor'), rst = $('myColorReset');
    if (!cfg.myColor) return;
    box.hidden = false;
    const draw = c => {
      inp.value = c.color || c.twitchColor || '#ffc531';
      rst.hidden = !c.color;
      rst.title = c.twitchColor ? 'Повернути колір з Twitch' : 'Повернути стандартний жовтий';
      box.title = c.color ? 'Твій колір на плашці «від кого» (вибраний тобою)' : c.twitchColor ? 'Твій колір на плашці: з ніка в чаті Twitch. Натисни, щоб змінити' : 'Твій колір на плашці: стандартний жовтий. Натисни, щоб вибрати';
    };
    draw(cfg.myColor);
    const save = color => api('/api/me/color', { json: { color } }).then(r => { cfg.myColor = r; draw(r); toast(color ? '🎨 Колір збережено: так тебе буде видно на стрімі' : '🎨 Колір скинуто'); schedule(true); }).catch(e => toast(e.message, true));
    inp.onchange = () => save(inp.value);
    rst.onclick = e => { e.preventDefault(); save(''); };
  }

