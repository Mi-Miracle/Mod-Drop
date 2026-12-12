  // ═════ 💛 Банка Monobank (стрімер) ═════
  let monoS = null;
  function drawMono(s) {
    const M = s && s.mono; if (!M || !$('monoCard')) return;
    monoS = M;
    const on = !!(M.hasToken && M.jarId);
    $('monoConnect').hidden = on && !$('monoConnect').dataset.pick; $('monoOn').hidden = !on;
    $('monoSub').textContent = tr(on ? (M.enabled ? '✅ працює' : 'вимкнено') : 'не підключено');
    if (!on) return;
    const fmt = n => Math.round(n || 0).toLocaleString('uk-UA');
    $('monoTitle').textContent = M.label || M.title;
    $('monoSum').textContent = M.goal ? `${fmt(M.balance)} / ${fmt(M.goal)} ₴` : `${fmt(M.balance)} ₴`;
    $('monoFill').style.width = (M.goal ? Math.min(100, M.balance / M.goal * 100) : 100) + '%';
    $('monoEn').checked = M.enabled; $('monoBarOn').checked = M.bar; $('monoAl').checked = M.alerts; $('monoTts').checked = M.tts;
    $('monoState').textContent = M.error ? '⚠️ ' + M.error : tr(M.hook ? 'Донати приходять миттєво' : 'Донати перевіряються раз на хвилину');
    for (const b of $$('#monoPos button')) b.classList.toggle('on', b.dataset.v === M.pos);
    if (document.activeElement !== $('monoLabel')) $('monoLabel').value = M.label || '';
    if (document.activeElement !== $('monoGoal')) $('monoGoal').value = M.goal || '';
    if (document.activeElement !== $('monoMin')) $('monoMin').value = M.min || 0;
    const ul = $('monoRecent'); ul.innerHTML = '';
    for (const d of M.recent.slice(0, 8)) { const li = document.createElement('li'); li.innerHTML = '<span class="n"></span><span class="m"></span>'; li.querySelector('.n').textContent = `💛 ${d.name} — ${fmt(d.amount)} ₴`; li.querySelector('.m').textContent = [d.comment, new Date(d.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' · '); ul.appendChild(li); }
    if (!M.recent.length) ul.innerHTML = `<li class="dim">${tr('Поки донатів не було')}</li>`;
  }
  function initMono() {
    if (!$('monoCard')) return;
    const save = (b, ok) => api('/api/mono/settings', { json: b }).then(r => { ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    const pickJars = r => {
      const box = $('monoJars'); box.hidden = false; box.innerHTML = '';
      if (!r.jars.length) { box.innerHTML = `<div class="dim">${tr('У цьому акаунті немає банок. Створи банку в застосунку Monobank і натисни «Підключити» ще раз.')}</div>`; return; }
      box.insertAdjacentHTML('beforeend', `<div class="dim">${tr('Вибери банку')}${r.name ? ' (' + esc(r.name) + ')' : ''}:</div>`);
      for (const j of r.jars) box.appendChild(btn(`🫙 ${j.title} · ${j.balance.toLocaleString('uk-UA')}${j.goal ? ' / ' + j.goal.toLocaleString('uk-UA') : ''} ₴`, 'ghost', () => save({ jar: j }, '💛 Банку підключено').then(() => { box.hidden = true; delete $('monoConnect').dataset.pick; })));
    };
    $('monoForm').onsubmit = e => { e.preventDefault(); api('/api/mono/connect', { json: { token: $('monoTok').value } }).then(r => { $('monoTok').value = ''; $('monoConnect').dataset.pick = '1'; pickJars(r); }).catch(er => toast(er.message, true)); };
    $('monoJar').onclick = () => api('/api/mono/connect', { json: {} }).then(r => { $('monoConnect').dataset.pick = '1'; $('monoConnect').hidden = false; pickJars(r); }).catch(er => toast(er.message, true));
    $('monoEn').onchange = e => save({ enabled: e.target.checked }, tr('💾 Збережено'));
    $('monoBarOn').onchange = e => save({ bar: e.target.checked }, tr('💾 Збережено'));
    $('monoAl').onchange = e => save({ alerts: e.target.checked }, tr('💾 Збережено'));
    $('monoTts').onchange = e => save({ tts: e.target.checked }, tr('💾 Збережено'));
    for (const b of $$('#monoPos button')) b.onclick = () => save({ pos: b.dataset.v });
    $('monoLabel').onchange = e => save({ label: e.target.value }, tr('💾 Збережено'));
    $('monoGoal').onchange = e => save({ goal: +e.target.value }, tr('💾 Збережено'));
    $('monoMin').onchange = e => save({ min: +e.target.value }, tr('💾 Збережено'));
    $('monoTest').onclick = () => api('/api/mono/test', { json: {} }).then(() => toast(tr('🧪 Тестовий донат — дивись на оверлей'))).catch(er => toast(er.message, true));
    $('monoForget').onclick = () => confirm(tr('Відʼєднати банку і стерти токен?')) && save({ forget: true }, tr('Відʼєднано'));
  }

  // ═════ 🎞 стискання відео (налаштування дропу) ═════
  function drawFf(r) {
    if (!r || !$('ffOn')) return;
    $('ffOn').checked = r.on;
    const I = r.install || {};
    $('ffInst').hidden = r.ready || !r.canInstall || I.state === 'running';
    $('ffSt').textContent = tr(r.ready ? '✅ ffmpeg готовий. HEVC, MOV і великі файли перекодовуються в легкий MP4, великі PNG — у WebP'
      : I.state === 'running' ? `⬇ Завантажую ffmpeg… ${I.progress}%` : I.state === 'error' ? '⚠️ ' + I.error : r.canInstall ? 'Потрібен ffmpeg (≈90 МБ, один раз)' : 'Встанови ffmpeg на цей ПК (Mac: brew install ffmpeg)');
    if (I.state === 'running') setTimeout(() => api('/api/ffmpeg').then(drawFf).catch(() => {}), 2000);
  }
  function initFf() {
    if (!$('ffOn')) return;
    api('/api/ffmpeg').then(drawFf).catch(() => {});
    $('ffOn').onchange = e => api('/api/ffmpeg', { json: { on: e.target.checked } }).then(r => { drawFf(r); toast('💾 Збережено'); }).catch(er => toast(er.message, true));
    $('ffInst').onclick = () => api('/api/ffmpeg', { json: { install: true } }).then(drawFf).catch(er => toast(er.message, true));
  }
