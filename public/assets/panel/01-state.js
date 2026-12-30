// Панель Mod Drop — частина «01-state». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ мобільна нижня панель: дзеркало кнопок «Показати» / «Прибрати» ═════
  function initMobileBar() {
    const bar = $('mbar'); bar.hidden = false;
    const sync = () => {
      $('mSend').disabled = $('sendBtn').disabled;
      $('mSendTxt').textContent = $('sendTxt').textContent;
      $('mHide').disabled = $('hideBtn').disabled;
      $('mHide').classList.toggle('live-dot', !$('hideBtn').disabled);
      const p = $('prog');
      $('mProg').style.transform = `scaleX(${p.hidden ? 0 : (p.value || 0) / (p.max || 100)})`;
    };
    const mo = new MutationObserver(sync);
    mo.observe($('sendBtn'), { attributes: true, attributeFilter: ['disabled'] });
    mo.observe($('sendTxt'), { childList: true, characterData: true, subtree: true });
    mo.observe($('hideBtn'), { attributes: true, attributeFilter: ['disabled'] });
    mo.observe($('prog'), { attributes: true, attributeFilter: ['hidden', 'value'] });
    $('prog').addEventListener('progress', sync);
    setInterval(sync, 400); // value у <progress> змінюється як властивість, не атрибут
    $('mSend').onclick = () => $('sendBtn').click();
    $('mHide').onclick = () => $('hideBtn').click();
    $('mPv').onclick = () => {
      const scr = $('screen'), r = scr.getBoundingClientRect();
      const visible = r.top >= 0 && r.bottom <= innerHeight;
      if (visible) scrollTo({ top: 0, behavior: 'smooth' });
      else scr.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    sync();
  }

  function showApp() {
    $('appView').hidden = false;
    // користувач
    const ub = $('userBox');
    const ava = me.avatar ? Object.assign(document.createElement('img'), { src: me.avatar }) : Object.assign(document.createElement('div'), { className: 'ava', textContent: (me.name || '?')[0].toUpperCase() });
    const info = document.createElement('div');
    info.innerHTML = '<div class="nm"></div><div class="rl"></div>';
    info.querySelector('.nm').textContent = me.name;
    info.querySelector('.rl').textContent = tr(me.role === 'broadcaster' ? 'стрімер' : 'модератор');
    ub.append(ava, info);
    $('logoutBtn').onclick = async () => {
      // цей пристрій більше не отримує сповіщень для цього акаунта
      try { const reg = await navigator.serviceWorker?.getRegistration(); const sub = await reg?.pushManager?.getSubscription(); if (sub) { await api('/api/push/unsubscribe', { json: { endpoint: sub.endpoint } }); await sub.unsubscribe(); } localStorage.removeItem('md-push'); } catch {}
      await fetch('/auth/logout', { method: 'POST' }); location.href = '/';
    };

    if (me.role === 'broadcaster') {
      initViews();
      MDSecret.enhance($('manage'));
      $('obsUrl').value = cfg.urls.overlayLocal;
      $('modUrl').value = cfg.urls.panel;
      if (cfg.isLocal) { $('setupLink').hidden = false; $('setupTop').hidden = false; }
      if (cfg.updateAvailable) { $('setupTop').classList.add('primary', 'has-upd'); $('setupTop').innerHTML = '⚙️ <span class="upd-dot">⬆</span><span class="hide-sm">Є оновлення</span>'; $('setupTop').title = 'Доступна нова версія: відкрий налаштування'; }
      if (!cfg.twitchReady) $('syncBtn').hidden = true;
      initMods();
      initNotify();
      initQueueOwner();
      initExtras();
      initLog();
      initDiag();
      initZones();
      initLook();
      initAlerts();
      initScene();
      $('nowOpt').hidden = false;
      initPrivateView();
      initLink();
      initMascotCfg();
      initInboxCfg();
      initVoiceHelper(); initAi();
      initDuelCfg(); initWordsCfg(); initCrocCfg(); initGuessCfg(); initPetCfg(); initQuizCfg(); initGames2Cfg(); initBot();
      initCoopCfg();
      initRegenKey();
      initTg();
      initSec(); initMono(); initFf(); initDiscord(); initSecWatch(); initDnt(); initAppBox();
      $('undoSec').onchange = e => api('/api/settings/undo', { json: { sec: +e.target.value } }).then(() => toast('💾 Збережено')).catch(er => toast(er.message, true));
      $('enabled').onchange = e => api('/api/toggle', { json: { enabled: e.target.checked } }).catch(er => toast(er.message, true));
      $('clearHist').onclick = () => api('/api/history/clear', { method: 'POST' }).catch(er => toast(er.message, true));
    } else if (me.super) {
      initSuperMod();
    }
    $$('[data-copy]').forEach(b => b.onclick = () => copy($(b.dataset.copy).value));
    if (cfg.version) $('verTxt').textContent = 'v' + cfg.version;
    if (me.role !== 'broadcaster' && !me.super) initViews(true);
    initMyColor();
    initPrivOpt();
    initVoice();
    initModChat();
    initChapters(); initCheat(); initReminders(); initTcExtra(); initLayout(); initMusic(); initCollage(); initModVoice();
    initPalette(); runShortcut(); initTour();
    if (me.role === 'mod') applyDeny(cfg.deny);
    initMyTfa();
    initApp();
    initTemplates();
    initDraw();
    initTts();
    initQuick();
    initMascotSay();

    // вкладки
    $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" title="${tr(n)}">${svg(k)}<span>${tr(n)}</span></button>`).join('');
    $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) setType(b.dataset.t); };
    $$('[data-drop]').forEach(initDrop);
    $$('[data-url]').forEach(i => i.addEventListener('input', () => { const t = i.dataset.url; if (i.value.trim() && files[t]) setFile(t, null, true); schedule(); }));
    $$('[data-opt], #note, #duration').forEach(i => i.addEventListener('input', schedule));
    // ✂️ підказка до фрагмента: скільки триватиме або що не так
    const FRAG_DEF = { video: 'Щоб показати тільки потрібний шматок: напр. з 1:42 до 2:10. Порожньо — до кінця відео.', audio: 'Порожньо — грає до кінця.' };
    const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    for (const t of ['video', 'audio']) {
      const upd = () => {
        const h = document.querySelector(`[data-frag="${t}"]`); if (!h) return;
        const a = parseTime(opt(t + '.start')), rawE = String(opt(t + '.end') || '').trim(), e = parseTime(rawE);
        h.classList.remove('err');
        if (rawE && !e) { h.textContent = tr('Не розумію час. Пиши як 2:10 або 130'); h.classList.add('err'); }
        else if (e && e <= a) { h.textContent = tr('Кінець має бути пізніше за початок'); h.classList.add('err'); }
        else if (e) h.textContent = `✂️ ${tr('Покажеться тільки шматок')} ${mmss(a)}–${mmss(e)} (${e - a} ${tr('с')})`;
        else h.textContent = tr(FRAG_DEF[t]);
      };
      for (const k of ['start', 'end']) document.querySelector(`[data-opt="${t}.${k}"]`).addEventListener('input', upd);
    }
    $('fx').addEventListener('change', replay);
    $('replayBtn').onclick = replay;
    $('posGrid').onclick = e => { const b = e.target.closest('button'); if (b) setPos(b.dataset.v); };
    $('posAuto').onclick = () => setPos('auto');
    $('artSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; artMode = b.dataset.v; try { localStorage.md_artmode = artMode; } catch {} $$('#artSeg button').forEach(x => x.classList.toggle('on', x === b)); schedule(true); };
    $$('#artSeg button').forEach(x => x.classList.toggle('on', x.dataset.v === artMode));
    $('frameSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; setFrame(b.dataset.v, true); schedule(true); };
    $('sizeSeg').addEventListener('click', () => setTimeout(replay));
    if (cfg.limits) setLimits(cfg.limits);
    $$('[data-search]').forEach(initSearch);
    initGlobalSearch();
    $('favFilter').addEventListener('input', renderFavs);
    // браузер дозволяє звук лише після першого кліку
    document.addEventListener('pointerdown', () => MDRender.unlockAudio(), { once: true });
    setInterval(tickCooldown, 500);
    $$('input[type=range]').forEach(r => { const o = r.nextElementSibling; r.addEventListener('input', () => o.textContent = r.value); });
    $('sizeSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; size = b.dataset.v; $$('#sizeSeg button').forEach(x => x.classList.toggle('on', x === b)); schedule(); };
    const cnt = $$('[data-count]')[0]; const ta = document.querySelector('[data-opt="text.text"]');
    ta.addEventListener('input', () => cnt.textContent = ta.value.length);

    $('duration').value = String(cfg.defaultDuration);
    if (!$('duration').value) $('duration').value = '15';
    $('sendBtn').onclick = send;
    $('resetBtn').onclick = () => resetForm(type);
    $('hideBtn').onclick = () => api('/api/hide', { method: 'POST' }).catch(e => toast(e.message, true));
    initMobileBar();
    document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); });
    document.addEventListener('paste', e => {
      const f = [...(e.clipboardData?.files || [])][0];
      if (f) { e.preventDefault(); return pickAny(f); }
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      const t = (e.clipboardData?.getData('text') || '').trim();
      if (/^https?:\/\/\S+$/.test(t)) { e.preventDefault(); dropUrl(t); }
    });
    let dh = null, dc = 0;
    document.addEventListener('dragenter', () => { if (++dc === 1 && !dh) { dh = document.createElement('div'); dh.className = 'drop-hint'; dh.textContent = tr('Відпусти, щоб додати 🌻'); document.body.appendChild(dh); } });
    document.addEventListener('dragleave', () => { if (--dc <= 0) { dc = 0; dh && dh.remove(); dh = null; } });
    document.addEventListener('dragover', e => e.preventDefault());
    document.addEventListener('drop', e => {
      e.preventDefault(); dc = 0; dh && dh.remove(); dh = null;
      const f = e.dataTransfer.files[0];
      if (f) return pickAny(f);
      const u = urlFromDrop(e.dataTransfer);
      if (u) dropUrl(u);
    });

    new ResizeObserver(fitPreview).observe($('screen'));
    setType('image');
    i18nScan();
    initLangSwitch();
    i18nWatch();
    listen();
  }

  function copy(v) { navigator.clipboard.writeText(v).then(() => toast('📋 Скопійовано'), () => toast('Не вдалося скопіювати', true)); }

  // ═════ живий стан ═════
  function listen() {
    const es = MDLive('/api/events');
    es.addEventListener('state', e => render(JSON.parse(e.data)));
    es.addEventListener('me', e => setLimits(JSON.parse(e.data)));
    es.addEventListener('mods', e => renderMods(JSON.parse(e.data)));
    es.addEventListener('control', e => { const d = JSON.parse(e.data); if (d.src) toast(CONTROL_TXT[d.action] ? (d.src === 'hotkey' ? '⌨️ ' : '🎛 ') + CONTROL_TXT[d.action] : d.action); });
    es.addEventListener('chatdrop', e => {
      const d = JSON.parse(e.data);
      const who = d.login === me.login ? 'Твоя команда з чату' : `💬 ${d.name} з чату`;
      if (!d.ok) return toast(`${who}: ${d.error}`, true);
      toast(d.text ? `${who}: ${d.text}` : `${who}: ${d.label}${d.queued ? ` · у черзі №${d.queued}` : ''}`);
    });
    es.addEventListener('modchat', e => onModChat(JSON.parse(e.data)));
    es.addEventListener('notelog', e => onNoteLog(JSON.parse(e.data)));
    es.addEventListener('tchat', e => onTchat(JSON.parse(e.data)));
    es.addEventListener('open', () => { if (TC.loaded) tcLoad(); });   // після перезапуску програми — підтягнути пропущене
    es.addEventListener('tchatme', e => { TC.me = JSON.parse(e.data); if (TC.loaded) tcDrawMe(); });
    es.addEventListener('talk', e => onTalk(JSON.parse(e.data)));
    es.addEventListener('request', e => onRequest(JSON.parse(e.data)));
    es.addEventListener('inbox', e => onInbox(JSON.parse(e.data)));
    es.addEventListener('sub', e => onSub(JSON.parse(e.data)));
    es.addEventListener('voicecmd', e => onVoiceCmd(JSON.parse(e.data)));
    es.addEventListener('whisper', e => { const d = JSON.parse(e.data); toast('🎧 ' + d.text); });
    es.addEventListener('draw', e => { const d = JSON.parse(e.data); dSent.set(d.id, d); drawSentLayer(); });
    es.addEventListener('drawremove', e => { dSent.delete(JSON.parse(e.data).id); drawSentLayer(); });
    es.addEventListener('drawclear', e => { const l = JSON.parse(e.data).login; for (const [id, d] of dSent) if (!l || d.by.login === l) dSent.delete(id); drawSentLayer(); });
    es.addEventListener('drawsync', e => { dSent.clear(); for (const d of JSON.parse(e.data).list || []) dSent.set(d.id, d); drawSentLayer(); });
    es.addEventListener('reload', () => { toast('Права змінено, оновлюю панель…'); setTimeout(() => location.reload(), 900); });
    es.addEventListener('dropsent', e => { const d = JSON.parse(e.data); $('undoBar').hidden = true; d.error ? toast(d.error, true) : toast(sentMsg(d, '✅ Показано')); });
    es.addEventListener('perms', e => { applyDeny(JSON.parse(e.data).deny); toast(tr('🔑 Стрімер змінив твої права')); });
    es.addEventListener('secalert', e => { const d = JSON.parse(e.data); toast(d.text, true); if (d.regen) setTimeout(() => regenOverlay(), 400); });
    es.addEventListener('cheat', e => onCheatEvent(JSON.parse(e.data)));
    es.addEventListener('reminders', e => drawReminders(JSON.parse(e.data).list));
    es.addEventListener('remind', e => onRemind(JSON.parse(e.data)));
    es.addEventListener('sr', e => { const d = JSON.parse(e.data); if (st) st.sr = d; if (view === 'music') drawSr(d); });
    es.addEventListener('kicked', e => { let d = {}; try { d = JSON.parse(e.data); } catch {} location.href = '/?err=' + encodeURIComponent(d.why === 'device' ? 'Стрімер вилогінив цей пристрій' : d.why === 'sleep' ? 'Доступ призупинено: ти давно не заходив. Попроси стрімера повернути' : d.why ? '🔐 Вихід на всіх пристроях (' + d.why + '). Увійди знову' : 'Стрімер закрив тобі доступ'); });
    es.onerror = () => { es.close(); setTimeout(listen, 3000); };
  }
  function itemLabel(i) {
    if (i.type === 'text') return (i.title ? i.title + ' — ' : '') + i.text;
    if (i.type === 'audio') return '🎵 ' + (i.artist ? i.artist + ' — ' : '') + i.title;
    if (i.type === 'article') return i.title;
    if (i.embed) return i.embed.label || i.embed.kind;
    return i.local ? ({ image: 'Картинка (файл)', gif: 'GIF (файл)', video: 'Відео (файл)' }[i.type]) : i.src;
  }
  function render(s) {
    st = s;
    try { drawSunflower(s); } catch {}
    try { drawPanelSeason(s); } catch {}
    try { drawStreamView(); } catch {}
    try { if (me && (me.role === 'broadcaster' || me.realSuper)) { drawAlerts(s); drawScene(s); if (me.realSuper) drawAnn(s); } else if (me && me.super) { const A = cfg.sections || []; if (A.includes('scene')) drawScene(s); if (A.includes('tg')) drawAnn(s); } } catch {}
    try { if ($('credBtn')) $('credBtn').classList.toggle('on', !!(s.scene && s.scene.credits)); } catch {}
    renderFavs();
    // звук сповіщення в панелі стрімера
    const key = s.current ? s.current.id + ':' + s.current.shownAt : null;
    if (lastShownKey !== undefined && key && key !== lastShownKey && me.role === 'broadcaster' && s.notify && (s.notify.where === 'panel' || s.notify.where === 'both'))
      MDRender.chime(s.notify.sound, s.notify.volume);
    lastShownKey = key;
    if (canSet() && s.notify && !document.activeElement?.closest?.('#ownerBox')) {
      $('filterRu').checked = s.filterRu !== false;
      if (s.autoLive) { $('alAccept').checked = !!s.autoLive.accept; $('alNotify').checked = !!s.autoLive.notify; }
      $('predMods').checked = s.predictMods !== false;
      $('barOn').checked = s.countdownBar !== false;
      $('qrOn').checked = s.qrLinks !== false;
      $('nWhere').value = s.notify.where; $('nSound').value = s.notify.sound; $('nVol').value = s.notify.volume; $('nVolOut').textContent = s.notify.volume;
    }
    const live = !!s.current;
    $('nowBox').classList.toggle('live', live);
    $('nowTitle').innerHTML = '';
    if (live) $('nowTitle').append(`${tr(MDRender.TAGS[s.current.type])} ${tr('від')} `, whoEl(s.current.by));
    else $('nowTitle').textContent = tr(s.queuePaused ? 'На екрані нічого · черга на паузі' : 'На екрані нічого');
    $('nowSub').textContent = live ? itemLabel(s.current) : tr('Тут буде видно, що зараз показується');
    $('hideBtn').disabled = !live;
    const chip = $('liveChip');
    const ov = (s.overlay && s.overlay.status) || (s.overlays ? 'ok' : 'none');
    chip.className = 'chip ' + (!s.enabled ? 'err' : ov !== 'ok' ? 'warn' : 'ok');
    $('liveTxt').textContent = tr(!s.enabled ? 'Показ вимкнено' : ov === 'none' ? 'Оверлей офлайн' : ov === 'hidden' ? 'Оверлей не в сцені' : ov === 'browser' ? 'Оверлей не в OBS' : live ? 'Зараз на екрані' : 'Оверлей онлайн');
    chip.title = tr(OVL_TXT[ov] ? OVL_TXT[ov][me.role === 'broadcaster' ? 1 : 0] : 'Оверлей в OBS підключений — дропи з\'являться на стрімі');
    renderOvl(s, ov);
    $('offBanner').hidden = s.enabled || me.role === 'broadcaster';
    updateSend();
    renderQueue(s);
    renderTemplates();
    renderQuick(s);
    renderPanicNote(s);
    renderRequests(s);
    try { renderInbox(s); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    try { if (me && (me.role === 'broadcaster' || me.realSuper || (me.sections || []).includes('fans'))) drawInboxCfg(s); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    try { if (me && s.tg && 'own' in s.tg) drawTg(s); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    try { if (me && (me.role === 'broadcaster' || me.realSuper)) drawVoiceHelper(s); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    try { if (me && (me.role === 'broadcaster' || me.realSuper)) drawMono(s); } catch (e) { console.warn(e); }
    try { if (me && (me.role === 'broadcaster' || me.realSuper)) { drawDiscord(s); drawDnt(s); } } catch (e) { console.warn(e); }
    try { srRender(s); } catch (e) { console.warn(e); }
    try { if (me && (me.role === 'broadcaster' || me.realSuper)) drawCoopCfg(s); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    try { if (me && (me.role === 'broadcaster' || me.super)) drawDuelCfg(s); drawWordsCfg(s); drawCrocCfg(s); drawGuessCfg(s); drawPetCfg(s); drawQuizCfg(s); drawGames2Cfg(s); drawBot(s); drawCasino(s); } catch (e) { console.warn(e); window.MDErr && MDErr.report('render', e); }
    try { if (s.voice && !s.voice.subsLive) { $('subBar').hidden = true; $('subPill').hidden = true; } } catch {}
    $('mascotBtn').hidden = !s.mascotOn;
    // кнопка показати / сховати: стрімеру завжди, модерам — якщо дозволено
    const canTgl = me.role === 'broadcaster' || s.mascotModsToggle;
    $('mascotTgl').hidden = !canTgl;
    $('mascotTgl').classList.toggle('primary', !!s.mascotOn);
    $('mascotTgl').querySelector('span').textContent = s.mascotOn ? 'Сховати' : 'Маскот';
    $('mascotTgl').title = s.mascotOn ? 'Сховати маскота-соняшника зі стріму' : 'Показати маскота-соняшника на стрімі';
    if (canSet() && mCfg && mCfg.enabled !== !!s.mascotOn) { mCfg.enabled = !!s.mascotOn; drawMascotCfg(); }
    if (canSet()) {
      $('enabled').checked = s.enabled;
      if (document.activeElement !== $('undoSec')) $('undoSec').value = String(s.undoSec ?? 3);
      if (me.super && $('defCd').value !== String(s.defaultCooldown) && document.activeElement !== $('defCd')) $('defCd').value = String(s.defaultCooldown);
      if (!document.activeElement?.closest?.('#ownerBox')) $('chatCmd').checked = !!s.chatCommands;
      const top = (s.history[0] || {}).id + ':' + s.history.length;
      if (top !== lastHistTop) { lastHistTop = top; logSoon(); }
      { const o = s.overlay || {}; $('overlayState').textContent = o.status === 'ok' ? `✅ ${tr('Оверлей відкритий в OBS')} (${o.count})` : o.status === 'hidden' ? tr('⚠️ Оверлей є в OBS, але не в поточній сцені') : o.status === 'browser' ? tr('⚠️ Оверлей відкритий у браузері, не в OBS') : tr('⚠️ Оверлей зараз не відкритий в OBS'); }
    }
    const h = $('hist'); h.innerHTML = '';
    if (!s.history.length) { h.innerHTML = `<li class="empty-ill">${window.MDStitch ? MDStitch.sleepy() : ''}${tr('Поки порожньо')}</li>`; return; }
    for (const i of s.history) {
      const li = document.createElement('li');
      const saved = s.favorites.some(f => f.id === i.id);
      li.innerHTML = `<div class="ic">${svg(i.type === 'gif' ? 'gif' : i.type)}</div><div class="t"><div></div><div></div></div><button class="btn icon ghost star${saved ? ' on' : ''}" title="${saved ? 'Вже в улюбленому' : 'Зберегти в улюблене'}">${saved ? '★' : '☆'}</button><button class="btn icon re" title="Показати ще раз">↻</button>`;
      li.querySelector('.t div').textContent = itemLabel(i);
      li.querySelector('.t div:last-child').append(whoEl(i.by), ` · ${new Date(i.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`);
      li.querySelector('.re').onclick = () => api('/api/reshow/' + i.id, { json: nowBody() }).then(r => toast(sentMsg(r, '↻ Показано знову'))).catch(e => toast(e.message, true));
      li.querySelector('.star').onclick = () => saved ? setType('fav') : api('/api/favorites', { json: { id: i.id } }).then(() => toast('⭐ Додано в улюблене')).catch(e => toast(e.message, true));
      h.appendChild(li);
    }
  }

