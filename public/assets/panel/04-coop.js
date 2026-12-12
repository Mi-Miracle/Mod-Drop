// Панель Mod Drop — частина «04-coop». 🤝 Спільний стрім: галочка «також на стрім партнера» і налаштування для стрімера.
  let coopOn = (() => { try { return localStorage.getItem('md_coop') !== '0'; } catch { return true; } })();
  function renderCoopOpt(s) {
    const C = s && s.coop, peers = C ? C.peers.filter(p => p.accept !== undefined) : [];
    $('coopOpt').hidden = !peers.length;
    if (!peers.length) return;
    $('coopChk').checked = coopOn;
    $('coopTxt').textContent = '🤝 ' + tr('Також на стрім') + ': ' + peers.map(p => p.name + (p.ok ? '' : ' ⚠️')).join(', ');
    $('coopOpt').title = peers.some(p => !p.ok) ? tr('З програмою партнера зараз немає зв\'язку — дроп до нього може не дійти') : tr('Дроп покажеться і на твоєму стрімі, і в партнера');
  }
  function coopWanted() { return !$('coopOpt').hidden && $('coopChk').checked && !$('privChk').checked; }
  function coopResultToast(r) {
    if (!r || !r.coop) return;
    const bad = r.coop.filter(x => !x.ok);
    if (bad.length) toast('🤝 ' + bad.map(x => x.name + ': ' + x.error).join(' · '), true);
    else toast('🤝 ' + tr('Пішло й партнеру') + ': ' + r.coop.map(x => x.name).join(', '));
  }
  function initCoopOpt() { $('coopChk').onchange = e => { coopOn = e.target.checked; try { localStorage.setItem('md_coop', coopOn ? '1' : '0'); } catch {} }; }
  // налаштування (стрімер)
  function initCoopCfg() {
    if (!$('coopBox')) return;
    $('coopInvite').onclick = async () => {
      try {
        const r = await api('/api/coop/invite', { json: {} });
        $('coopLink').value = r.link; $('coopInvRow').hidden = false;
        $('coopInvExp').textContent = tr('Діє до') + ' ' + new Date(r.exp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }) + ' · ' + tr('спрацьовує один раз');
        copy(r.link);
      } catch (e) { toast(e.message, true); }
    };
    $('coopJoin').onsubmit = async e => {
      e.preventDefault();
      const b = $('coopJoin').querySelector('[type=submit]'); b.disabled = true;
      try { const r = await api('/api/coop/join', { json: { link: $('coopJoinLink').value } }); toast('🤝 ' + tr('Спільний стрім з') + ' ' + r.name); $('coopJoinLink').value = ''; }
      catch (er) { toast(er.message, true); } finally { b.disabled = false; }
    };
  }
  function drawCoopCfg(s) {
    const C = s.coop; if (!C || !$('coopBox')) return;
    $('coopNoHost').hidden = C.canHost;
    const box = $('coopPeers'); box.innerHTML = '';
    if (!C.peers.length) { box.innerHTML = `<div class="dim" style="padding:6px 2px">${tr('Зараз спільного стріму немає')}</div>`; return; }
    for (const p of C.peers) {
      const row = document.createElement('div'); row.className = 'row-switch';
      row.innerHTML = `<div class="t"><b></b><span></span></div><label class="switch" title=""><input type="checkbox"><span></span></label><button class="btn ghost" type="button">${tr('Завершити')}</button>`;
      row.querySelector('b').textContent = (p.ok ? '🟢 ' : '🟠 ') + p.name;
      row.querySelector('.t span').textContent = (p.ok ? tr('на зв\'язку') : (p.error || tr('немає зв\'язку'))) + ' · ' + tr('з') + ' ' + new Date(p.since).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' · ' + (p.accept ? tr('їхні дропи приймаються') : tr('їхні дропи зараз не приймаються'));
      const cb = row.querySelector('input'); cb.checked = p.accept; row.querySelector('label').title = tr('Приймати дропи від модерів партнера');
      cb.onchange = () => api('/api/coop/peer', { json: { id: p.id, accept: cb.checked } }).catch(e => toast(e.message, true));
      const sw = document.createElement('label'); sw.className = 'switch'; sw.title = tr('Ділитися банами: глядачів, яких забанив один, підсвічуватиме в чаті іншого (обидва мають увімкнути)');
      sw.innerHTML = '<input type="checkbox"><span></span>'; const bc = sw.querySelector('input'); bc.checked = !!p.bans;
      bc.onchange = () => api('/api/coop/peer', { json: { id: p.id, bans: bc.checked } }).then(() => toast(bc.checked ? '🤝 ' + tr('Ділимося банами з') + ' ' + p.name : tr('Бани більше не передаються'))).catch(e => toast(e.message, true));
      const bl = document.createElement('span'); bl.className = 'dim'; bl.textContent = '⛔'; bl.title = sw.title;
      row.querySelector('label.switch').after(bl, sw);
      row.querySelector('button').onclick = () => confirm(tr('Завершити спільний стрім з') + ' ' + p.name + '?') && api('/api/coop/peer', { json: { id: p.id, leave: true } }).then(() => toast(tr('Спільний стрім завершено'))).catch(e => toast(e.message, true));
      box.appendChild(row);
    }
  }
