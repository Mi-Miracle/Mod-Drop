// Панель Mod Drop — частина «08-channel-chat». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ 🌻 Власний чат каналу: фон, свайпи модератора, інструменти ═════
  const TC = { loaded: false, me: { can: false }, room: {}, shield: null, newN: 0, reply: null, swiping: false, stick: true, hover: false, notes: {}, quick: [], flags: [], filter: 'all', find: '', recent: [], chatters: new Map(), reasons: [], held: 0, poll: null, pollTpl: [], canPoll: false, tr: true, people: null, pplF: 'all', unbanT: null, pplT: null };
  const TC_TO = [[1, '1 с'], [10, '10 с'], [60, '1 хв'], [300, '5 хв'], [600, '10 хв'], [1800, '30 хв'], [3600, '1 год'], [21600, '6 год'], [86400, '24 год']];
  const BADGE_IC = { broadcaster: '📺', moderator: '🗡', vip: '💎', founder: '🥇', subscriber: '⭐', partner: '✔', staff: '🔧', 'artist-badge': '🎨', turbo: '⚡', premium: '👑' };
  const myLogin = () => (me && me.login) || '';
  const tcTime = ts => new Date(ts).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  const fmtDur = s => s >= 86400 ? Math.round(s / 86400) + ' дн' : s >= 3600 ? Math.round(s / 3600) + ' год' : s >= 60 ? Math.round(s / 60) + ' хв' : s + ' с';
  function tcText(el, str) {
    // посилання й @згадки
    for (const part of String(str).split(/(https?:\/\/\S+|@\w+)/)) {
      if (!part) continue;
      if (/^https?:\/\//.test(part)) { const a = document.createElement('a'); a.href = part; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = part.length > 48 ? part.slice(0, 46) + '…' : part; el.appendChild(a); }
      else if (/^@\w+$/.test(part)) { const b = document.createElement('span'); b.className = 'at'; b.textContent = part; el.appendChild(b); }
      else el.appendChild(document.createTextNode(part));
    }
  }
  function tcBody(el, m) {
    const chars = Array.from(m.text || ''), ranges = [];
    for (const part of String(m.emotes || '').split('/')) {
      const [id, pos] = part.split(':'); if (!id || !pos || !/^[\w-]+$/.test(id)) continue;
      for (const r of pos.split(',')) { const [a, b] = r.split('-').map(Number); if (b >= a) ranges.push([a, b, id]); }
    }
    ranges.sort((x, y) => x[0] - y[0]);
    let i = 0;
    for (const [a, b, id] of ranges) {
      if (a < i) continue;
      tcText(el, chars.slice(i, a).join(''));
      const img = document.createElement('img'); img.src = `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/1.0`; img.alt = img.title = chars.slice(a, b + 1).join(''); img.onload = () => { if (TC.stick && !TC.swiping && !TC.hover) tcScroll(); };
      el.appendChild(img); i = b + 1;
    }
    tcText(el, chars.slice(i).join(''));
  }
  function tcRow(m) {
    const row = document.createElement('div'); row.className = 'tcm'; row.dataset.id = m.id;
    const body = document.createElement('div'); body.className = 'tcm-body';
    if (m.sys) {
      row.classList.add('sys');
      if (m.sys === 'notice') { row.classList.add('notice'); body.textContent = '🎉 ' + (m.text || '') + (m.sub ? ' — ' + m.sub : ''); }
      else if (m.sys === 'clear') body.textContent = '🧹 ' + tr('Чат очищено модератором');
      else if (m.sys === 'ban') body.textContent = `⛔ @${m.login} ${tr('отримав бан')}`;
      else if (m.sys === 'timeout') body.textContent = `⏱ @${m.login} ${tr('у тайм-ауті на')} ${fmtDur(m.dur)}`;
      else if (m.sys === 'local') body.textContent = m.text;
      row.appendChild(body); return row;
    }
    row.dataset.uid = m.uid || ''; row.dataset.login = m.login; row.dataset.name = m.name;
    if (m.del) row.classList.add('del');
    if (m.action) row.classList.add('act');
    if (m.first) row.classList.add('first');
    const ml = myLogin();
    if (ml && m.login !== ml && new RegExp('@' + ml + '\\b', 'i').test(m.text || '')) row.classList.add('ment');
    if (m.reply) { const r = document.createElement('div'); r.className = 'tcm-rep'; r.textContent = `↩ @${m.reply.login}: ${m.reply.text}`; body.appendChild(r); }
    const t = document.createElement('span'); t.className = 'tcm-t'; t.textContent = tcTime(m.ts); body.appendChild(t);
    const bd = (m.badges || []).map(b => BADGE_IC[b]).filter(Boolean).join('');
    if (bd) { const b = document.createElement('span'); b.className = 'tcm-bd'; b.textContent = bd; body.appendChild(b); }
    const n = document.createElement('b'); n.className = 'tcm-n'; n.textContent = m.name; n.title = tr('Картка глядача'); n.style.color = tcNickColor(m.color, m.login); body.appendChild(n);
    if (m.evade) body.appendChild(tcEvadeBadge(m.evade));
    if (m.shared) body.appendChild(tcSharedBadge(m.shared));
    const nt = TC.notes[m.login];
    if (nt) { const i = document.createElement('span'); i.className = 'tcm-note'; i.textContent = '📝'; i.title = nt.text + ' — ' + nt.by; body.appendChild(i); }
    row.dataset.text = (m.text || '').toLowerCase();
    if (/https?:\/\//i.test(m.text || '')) row.classList.add('link');
    if (tcIsFlag(m)) row.classList.add('flag');
    body.appendChild(document.createTextNode(m.action ? ' ' : ': '));
    const x = document.createElement('span'); x.className = 'tcm-x'; tcBody(x, m); body.appendChild(x);
    row.appendChild(body);
    const hov = document.createElement('div'); hov.className = 'tcm-hov';
    for (const [k, ic, ti] of [['screen', '📺', 'Показати це повідомлення на стрімі'], ['ladder', '⚖️', 'Наступне покарання за сходинками: ⚠️ → 10 хв → 1 год → 24 год → бан'], ['reply', '↩', 'Відповісти'], ['delete', '🗑', 'Видалити повідомлення'], ['timeout', '⏱', 'Тайм-аут 10 хв'], ['ban', '⛔', 'Бан']]) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.a = k; b.textContent = ic; b.title = tr(ti); hov.appendChild(b);
    }
    row.appendChild(hov);
    return row;
  }
  // ніки, що зливаються з фоном, трошки висвітлюємо / затемнюємо
  function tcNickColor(c, login) {
    let col = c || ['#e05b5b', '#3d7bd9', '#2e9e5b', '#c77a12', '#9146ff', '#d6457a', '#1f8f8f'][[...login].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7];
    const light = ['linen', 'sun'].includes(TC.bg);
    const rgb = col.match(/\w\w/g).map(h => parseInt(h, 16)), lum = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000;
    if (light && lum > 165) col = `rgb(${rgb.map(v => Math.round(v * .55)).join(',')})`;
    if (!light && lum < 150) col = `rgb(${rgb.map(v => Math.round(v + (255 - v) * (lum < 70 ? .5 : .3))).join(',')})`;
    return col;
  }
  // 🌍 іноземні повідомлення: переважно латиниця або російські літери
  function tcForeign(t) {
    const clean = String(t || '').replace(/https?:\/\/\S+|@\w+/g, ' ');
    if (/[ыэъё]/i.test(clean)) return true;
    const lat = (clean.match(/[a-z]/gi) || []).length, cyr = (clean.match(/[а-яіїєґ]/gi) || []).length;
    const words = clean.split(/\s+/).filter(w => /[a-zа-яіїєґ]{2,}/i.test(w));
    // смайли Twitch (Kappa, LUL…) — одне слово, не перекладаємо
    return lat >= 8 && lat > cyr * 2 && words.length >= 2;
  }
  const trQ = []; let trBusy = 0;
  function tcTrQueue(row) { trQ.push(row); tcTrPump(); }
  function tcTrPump() {
    while (trBusy < 2 && trQ.length) {
      const row = trQ.shift(); if (!row.isConnected || row.querySelector('.tcm-tr')) continue;
      trBusy++;
      api('/api/tchat/tr?id=' + encodeURIComponent(row.dataset.id)).then(r => {
        if (!r.text || r.from === 'uk' || r.text.trim().toLowerCase() === row.querySelector('.tcm-x').textContent.trim().toLowerCase()) return;
        const stick = TC.stick && !TC.hover && !TC.swiping;
        const d = document.createElement('span'); d.className = 'tcm-tr'; d.innerHTML = '<b></b>'; d.querySelector('b').textContent = '🌍 ' + (r.from || '?'); d.appendChild(document.createTextNode(r.text));
        row.querySelector('.tcm-body').appendChild(d);
        if (stick) tcScroll();
      }).catch(() => {}).finally(() => { trBusy--; tcTrPump(); });
    }
  }
  // 🤖 затримане AutoMod
  function tcAmRow(m) {
    const row = document.createElement('div'); row.className = 'tcm am'; row.dataset.id = 'am-' + m.id; row.dataset.am = m.id; row.dataset.login = m.login; row.dataset.name = m.name; row.dataset.uid = m.uid; row.dataset.text = (m.text || '').toLowerCase();
    const body = document.createElement('div'); body.className = 'tcm-body';
    const t = document.createElement('span'); t.className = 'tcm-t'; t.textContent = tcTime(m.at); body.appendChild(t);
    const n = document.createElement('b'); n.className = 'tcm-n'; n.textContent = m.name; n.style.color = tcNickColor('', m.login); body.appendChild(n);
    body.appendChild(document.createTextNode(': '));
    const x = document.createElement('span'); x.className = 'tcm-x'; x.textContent = m.text; body.appendChild(x);
    const b = document.createElement('div'); b.className = 'tcm-amb';
    b.innerHTML = '<span></span><button type="button" class="ok">✅ ' + tr('Пропустити') + '</button><button type="button" class="no">❌ ' + tr('Відхилити') + '</button>';
    b.querySelector('span').textContent = '🤖 ' + tr('AutoMod затримав') + (m.category ? ' · ' + m.category : m.reason ? ' · ' + m.reason : '');
    b.querySelector('.ok').onclick = () => tcAmDecide(m.id, true); b.querySelector('.no').onclick = () => tcAmDecide(m.id, false);
    body.appendChild(b); row.appendChild(body); return row;
  }
  function tcAmCount() { const n = $$('#tcList .tcm.am .tcm-amb button').length / 2; $('tcAmN').textContent = n; $('tcAmBtn').hidden = !n && TC.filter !== 'am'; }
  async function tcAmDecide(id, allow) {
    try { await api('/api/tchat/automod', { json: { id, allow } }); } catch (e) { toast(e.message, true); }
  }
  function tcAmDone(d) {
    const row = $('tcList').querySelector(`.tcm[data-am="${CSS.escape(d.id)}"]`); if (!row) return;
    const b = row.querySelector('.tcm-amb'); b.textContent = (d.status === 'approved' ? '✅ ' + tr('пропущено') : d.status === 'denied' ? '❌ ' + tr('відхилено') : '⌛ ' + tr('минув час')) + (d.by ? ' · ' + d.by : '');
    if (d.status !== 'approved') row.classList.add('del');
    tcAmCount();
  }
  const tcIsFlag = m => { const t = (m.text || '').toLowerCase(); return TC.flags.some(w => t.includes(w)) || (!!m.first && /https?:\/\//i.test(t)); };
  const tcMatch = row => !TC.find || (row.dataset.login || '').includes(TC.find) || (row.dataset.text || '').includes(TC.find);
  function tcFlagCount() { $('tcFlagN').textContent = $$('#tcList .tcm.flag:not(.del)').length; }
  function tcRecheck() {   // змінились підозрілі слова або нотатки — оновлюємо позначки на вже показаних рядках
    $$('#tcList .tcm:not(.sys)').forEach(r => {
      const t = r.dataset.text || '', first = r.classList.contains('first');
      r.classList.toggle('flag', TC.flags.some(w => t.includes(w)) || (first && /https?:\/\//.test(t)));
      const b = r.querySelector('.tcm-body'), old = b.querySelector('.tcm-note'), nt = TC.notes[r.dataset.login];
      if (old) old.remove();
      if (nt) { const i = document.createElement('span'); i.className = 'tcm-note'; i.textContent = '📝'; i.title = nt.text + ' — ' + nt.by; b.querySelector('.tcm-n').after(i); }
    });
    tcFlagCount();
  }
  const tcAtBottom = () => { const l = $('tcList'); return l.scrollHeight - l.scrollTop - l.clientHeight < 40; };
  function tcScroll() { const l = $('tcList'); l.scrollTop = l.scrollHeight; TC.newN = 0; TC.stick = true; $('tcMore').hidden = true; }
  function tcAppend(m, quiet) {
    const l = $('tcList'), stick = TC.stick;
    const e0 = l.querySelector('.tc-empty'); if (e0) e0.remove();
    const row = tcRow(m); l.appendChild(row);
    if (!m.sys) { const t = m.ts || Date.now(); TC.recent.push(t); TC.chatters.set(m.login, t); if (!tcMatch(row)) row.classList.add('nf'); }
    while (l.children.length > 300) l.firstChild.remove();
    if (row.classList.contains('flag')) tcFlagCount();
    if (!m.sys && TC.tr && tcForeign(m.text)) tcTrQueue(row);
    if (quiet) return;
    if (stick && !TC.swiping && !TC.hover) tcScroll();
    else { TC.newN++; $('tcMore').hidden = false; $('tcMore').textContent = (stick && TC.hover ? '⏸ ' : '') + `↓ ${TC.newN} ${tr('нових')}`; }
    if (row.classList.contains('ment') && window.MDStitch) MDStitch.play('rustle');
  }
  function tcDrawRoom() {
    const r = TC.room, box = $('tcRoom'); box.innerHTML = '';
    const add = t => { const s = document.createElement('span'); s.textContent = t; box.appendChild(s); };
    if (r.slow > 0) add('🐢 ' + r.slow + ' с');
    if (r.followers >= 0 && r.followers != null) add('👥 ' + tr('фоловери') + (r.followers > 0 ? ' ' + fmtDur(r.followers * 60) : ''));
    if (r.subs) add('⭐ ' + tr('саби'));
    if (r.emote) add('😀 ' + tr('смайли'));
    if (r.unique) add('🔂 ' + tr('унікальні'));
    if (TC.shield) add('🛡 ' + tr('щит'));
    if (!box.children.length) box.textContent = '💬 ' + tr('звичайний режим');
    // перемикачі в «Інструментах»
    const set = (k, on) => { const i = document.querySelector(`#svTools [data-mode=${k}]`); if (i && document.activeElement !== i) i.checked = !!on; };
    set('slow', r.slow > 0); set('followers', r.followers >= 0 && r.followers != null); set('subs', r.subs); set('emote', r.emote); set('unique', r.unique);
    if (r.slow > 0 && [...$('tlSlow').options].some(o => +o.value === r.slow)) $('tlSlow').value = r.slow;
    if (r.followers >= 0 && [...$('tlFol').options].some(o => +o.value === r.followers)) $('tlFol').value = r.followers;
    if (TC.shield != null) $('tlShield').checked = TC.shield;
  }
  function tcDrawMe() {
    const can = !!TC.me.can, part = can && TC.me.missing && TC.me.missing.length;
    $('svOur').classList.toggle('can', can);
    $('tcNeed').hidden = can && !part; $('tlNeed').hidden = can && !part;
    if (part) { $('tcNeed').firstChild.textContent = tr('Після оновлення потрібен ще один дозвіл — '); }
    $('tcText').disabled = $('tcSend').disabled = !can;
    $('tcText').placeholder = tr(can ? 'Написати в чат…' : 'Спершу дай доступ до чату ↑');
    $('tlOff').hidden = !can;
    $('pplNeed').hidden = !!TC.me.chatters;
    $('tlPollNeed').hidden = !!TC.me.polls; $('tlPollForm').hidden = !TC.me.polls || !TC.canPoll;
    $('tlUnbanSec').hidden = !TC.me.unban;
  }
  // 🕵️ схожий на забаненого
  function tcEvadeBadge(like) { const i = document.createElement('span'); i.className = 'tcm-evade'; i.textContent = '🕵️ ≈ @' + like; i.title = tr('Нік дуже схожий на забаненого — можливо, обхід бану'); return i; }
  function onTchat(d) {
    if (!TC.loaded) return;
    tcExtraEvent(d);
    if (d.aitox) { const r = $('tcList').querySelector(`.tcm[data-id="${CSS.escape(d.aitox.id)}"]`); if (r && !r.querySelector('.tcm-aitox')) { r.classList.add('flag'); const b = document.createElement('span'); b.className = 'tcm-evade tcm-aitox'; b.textContent = '🕵️ ' + d.aitox.why; b.title = tr('ШІ-Сонях вважає це прихованою токсичністю — глянь сам'); const n = r.querySelector('.tcm-n'); if (n) n.after(b); tcFlagCount(); } }
    if (d.evade) { const r = $('tcList').querySelector(`.tcm[data-id="${CSS.escape(d.evade.id)}"]`); if (r && !r.querySelector('.tcm-evade')) { r.classList.add('flag'); const n = r.querySelector('.tcm-n'); if (n) n.after(tcEvadeBadge(d.evade.like)); } }
    if (d.clear) $$('#tcList .tcm').forEach(r => r.classList.add('del'));
    if (d.del) { const r = $('tcList').querySelector(`.tcm[data-id="${CSS.escape(d.del)}"]`); if (r) r.classList.add('del'); }
    if (d.ban) $$('#tcList .tcm').forEach(r => { if (r.dataset.login === d.ban.login) r.classList.add('del'); });
    if (d.add) tcAppend(d.add);
    if (d.room) { TC.room = d.room; tcDrawRoom(); }
    if (d.note) { if (d.note.note) TC.notes[d.note.login] = d.note.note; else delete TC.notes[d.note.login]; tcRecheck(); }
    if (d.quick) { TC.quick = d.quick; tcDrawQuick(); }
    if (d.flags) { TC.flags = d.flags; tcRecheck(); if (document.activeElement !== $('tlFlags')) $('tlFlags').value = TC.flags.join(', '); }
    if (d.log) tcLogAdd(d.log, true);
    if (d.am) { const l = $('tcList'), row = tcAmRow(d.am); l.appendChild(row); tcAmCount(); if (TC.stick && !TC.hover && !TC.swiping) tcScroll(); }
    if (d.amDone) tcAmDone(d.amDone);
    if (d.reasons) { TC.reasons = d.reasons; if (document.activeElement !== $('tlReasons')) $('tlReasons').value = TC.reasons.join(', '); }
    if ('poll' in d) { TC.poll = d.poll; tcDrawPoll(); }
    if (d.pollTemplates) { TC.pollTpl = d.pollTemplates; tcDrawPoll(); }
    if (d.unbanDone) { const x = $('tlUnbans').querySelector(`[data-id="${CSS.escape(d.unbanDone)}"]`); if (x) x.remove(); tcUnbanCount(); }
    if (d.alarm) { toast(`${d.alarm.title}: ${d.alarm.body}`, d.alarm.kind !== 'raid'); if (window.MDStitch) MDStitch.play('rustle'); }
    if ('shield' in d) { TC.shield = d.shield; tcDrawRoom(); }
    if (d.history && TC.loaded) tcLoad();   // підтягнулась історія чату до запуску програми
  }
  async function tcLoad() {
    try {
      const r = await api('/api/tchat');
      TC.loaded = true; TC.me = r.me; TC.room = r.room || {}; TC.shield = r.shield;
      TC.notes = r.notes || {}; TC.quick = r.quick || []; TC.flags = r.flags || [];
      TC.reasons = r.reasons || []; TC.poll = r.poll; TC.pollTpl = r.pollTemplates || []; TC.canPoll = !!r.canPoll;
      $('tlReasons').value = TC.reasons.join(', '); tcDrawPoll(); tcExtraLoad(r);
      tcDrawQuick(); $('tlQuick').value = TC.quick.join('\n'); $('tlFlags').value = TC.flags.join(', ');
      $('tlLog').innerHTML = ''; for (const e of (r.log || [])) tcLogAdd(e);
      const l = $('tcList'); l.innerHTML = '';
      if (!r.msgs.length) l.innerHTML = `<div class="tc-empty">${tr(r.status === 'on' ? 'Тут з’являтимуться повідомлення з чату' : 'Підключаюсь до чату Twitch…')}</div>`;
      for (const m of r.msgs) tcAppend(m, true);
      for (const h of (r.held || [])) l.appendChild(tcAmRow(h));
      tcDrawRoom(); tcDrawMe(); tcScroll(); tcFlagCount(); tcAmCount();
      $('tlModView').href = `https://www.twitch.tv/moderator/${encodeURIComponent(r.channel || '')}`;
    } catch (e) { $('tcList').innerHTML = `<div class="tc-empty">⚠️ ${e.message}</div>`; }
  }
  function tcDrawQuick() {
    const q = $('tcQuick'); q.innerHTML = '';
    for (const t of TC.quick) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = t; q.appendChild(b); }
  }
  async function tcSay(text) {
    if (!TC.me.can) return toast('Спершу натисни «🔗 Дати доступ до чату»', true);
    try { await api('/api/tchat/send', { json: { text, reply: TC.reply && TC.reply.id } }); tcSetReply(null); tcScroll(); }
    catch (e) { toast(e.message, true); }
  }
  const LOG_TXT = { 'ai-key': '🔑 змінив ключ чи адресу ШІ', field: '🌾 змінив поле стріму', 'tg-ann': '📣 опублікував анонс у Telegram', 'ai-acc': '🌻 змінив акаунт Соняха', 'am-allow': '🤖 пропустив з AutoMod', 'am-deny': '🤖 відхилив з AutoMod', 'ur-approve': '📨 схвалив запит на розбан', 'ur-deny': '📨 відхилив запит на розбан', poll: '🗳 запустив голосування', delete: '🗑 видалив повідомлення', timeout: '⏱ тайм-аут', ban: '⛔ бан', unban: '✅ розбан', warn: '⚠️ попередження', mode: '💬 змінив режим чату', clear: '🧹 очистив чат', shoutout: '📢 шаут-аут', 'shield-on': '🛡 увімкнув щит', 'shield-off': '🛡 вимкнув щит', 'raid-on': '🚨 захистив чат від рейду', 'raid-off': '🌤 зняв захист від рейду' };
  function tcLogAdd(e, live) {
    const box = $('tlLog'), d = document.createElement('div');
    const t = document.createElement('time'); t.textContent = tcTime(e.at);
    const w = document.createElement('span'); w.className = 'w';
    w.textContent = `${e.byName || e.by}: ${tr(LOG_TXT[e.action] || e.action)}${e.login ? ' @' + e.login : ''}${e.dur ? ' ' + fmtDur(e.dur) : ''}`;
    if (e.reason || e.text) { const i = document.createElement('i'); i.textContent = ' — ' + (e.reason || '«' + e.text.slice(0, 60) + '»'); w.appendChild(i); }
    d.append(t, w);
    if ((e.action === 'ban' || e.action === 'timeout') && e.login) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = tr('↩ Розбанити'); b.onclick = () => tcAct('unban', null, { login: e.login, uid: e.uid }); d.appendChild(b);
    }
    box.prepend(d);
    while (box.children.length > 80) box.lastChild.remove();
  }
  const STEP_TXT = st => !st ? '' : st.action === 'warn' ? '⚠️ ' + tr('попередження') : st.action === 'ban' ? '⛔ ' + tr('бан') : '⏱ ' + tr('тайм-аут') + ' ' + fmtDur(st.dur);
  async function tcLadder(login, msgId, reason) {
    if (!TC.me.can) return toast('Спершу натисни «🔗 Дати доступ до чату»', true);
    try {
      const r = await api('/api/tchat/escalate', { json: { login, msgId, reason } });
      if (r.done === 'ban' || r.done === 'timeout') tcUndo(`⚖️ @${login} — ${r.done === 'ban' ? tr('бан') : tr('тайм-аут') + ' ' + fmtDur(r.dur)}`, { uid: r.uid, login });
      else toast(`⚖️ @${login}: ${tr(r.done === 'warn' ? 'попередження' : r.done)}`);
      if (window.MDStitch) MDStitch.play('click');
      return true;
    } catch (e) { toast(e.message, true); }
  }
  // 📨 запити на розбан
  function tcUnbanCount() { const n = $('tlUnbans').children.length; $('svUnbanN').hidden = !n; $('svUnbanN').textContent = n; $('tlUnbanSub').textContent = n ? '' : tr('нових немає'); }
  async function tcUnbans() {
    if (!TC.me.unban) return;
    let r; try { r = await api('/api/tchat/unbans'); } catch (e) { $('tlUnbanSub').textContent = '⚠️ ' + e.message; return; }
    const box = $('tlUnbans'); box.innerHTML = '';
    for (const u of r.list) {
      const d = document.createElement('div'); d.dataset.id = u.id;
      d.innerHTML = '<b></b> <span class="h"></span><p></p><div class="h hist"></div><div class="tl-row"><input class="input" maxlength="300" placeholder="Відповідь (необов\'язково)"></div><div class="tl-btns"><button class="btn ghost tl-green" type="button">✅ Розбанити</button><button class="btn ghost tl-red" type="button">❌ Відмовити</button></div>';
      d.querySelector('b').textContent = '@' + u.login; d.querySelector('.h').textContent = new Date(u.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      d.querySelector('p').textContent = u.text || '—';
      d.querySelector('.hist').textContent = u.history.length ? '📜 ' + u.history.map(e => `${e.byName || e.by}: ${tr(LOG_TXT[e.action] || e.action)}${e.reason ? ' (' + e.reason + ')' : ''}`).join(' · ') : '';
      const [ok, no] = d.querySelectorAll('button');
      const go = approve => api('/api/tchat/unbans/resolve', { json: { id: u.id, login: u.login, approve, text: d.querySelector('input').value } }).then(() => { d.remove(); tcUnbanCount(); toast(approve ? `✅ @${u.login} ${tr('розбанено')}` : tr('Запит відхилено')); }).catch(e => toast(e.message, true));
      ok.onclick = () => go(true); no.onclick = () => go(false);
      box.appendChild(d);
    }
    tcUnbanCount();
  }
  // 👥 хто в чаті
  async function tcPeople() {
    if (!TC.me.chatters) { $('pplList').innerHTML = ''; return; }
    $('pplN').textContent = '👥 ' + tr('Завантажую…');
    try { TC.people = await api('/api/tchat/chatters'); } catch (e) { $('pplN').textContent = '⚠️ ' + e.message; return; }
    tcDrawPeople();
  }
  function tcDrawPeople() {
    const P = TC.people; if (!P) return;
    const q = ($('pplFind').value || '').trim().toLowerCase().replace(/^@/, ''), now = Date.now();
    const isNew = c => c.created && (now - Date.parse(c.created)) / 864e5 < 30;
    let list = P.list.filter(c => (!q || c.login.includes(q)) && (TC.pplF === 'all' || (TC.pplF === 'new' && isNew(c)) || (TC.pplF === 'bot' && c.bot) || (TC.pplF === 'note' && (c.note || TC.notes[c.login]))));
    list.sort((a, b) => (isNew(b) - isNew(a)) || a.login.localeCompare(b.login));
    $('pplN').textContent = `👥 ${P.total} ${tr('у чаті')} · 🆕 ${P.list.filter(isNew).length} · 🤖 ${P.list.filter(c => c.bot).length}`;
    const box = $('pplList'); box.innerHTML = '';
    for (const c of list.slice(0, 400)) {
      const d = document.createElement('div'); d.dataset.login = c.login;
      const b = document.createElement('b'); b.textContent = (c.bot ? '🤖 ' : '') + c.name + (TC.notes[c.login] ? ' 📝' : '');
      const sm = document.createElement('small'); sm.textContent = c.created ? tcAgo(c.created) : ''; if (isNew(c)) sm.className = 'new';
      d.append(b, sm); box.appendChild(d);
    }
    if (list.length > 400) { const d = document.createElement('div'); d.className = 'more'; d.textContent = `… ${tr('і ще')} ${list.length - 400}`; box.appendChild(d); }
  }
  // 🗳 голосування
  function tcDrawPoll() {
    const p = TC.poll, now = $('tlPollNow');
    const active = p && p.status === 'ACTIVE', recent = p && !active && Date.now() - Date.parse(p.ends || 0) < 10 * 60000;
    now.hidden = !(active || recent);
    if (!now.hidden) {
      const total = p.choices.reduce((a, c) => a + c.votes, 0) || 0, max = Math.max(...p.choices.map(c => c.votes));
      now.innerHTML = '';
      const h = document.createElement('div'); h.style.cssText = 'display:flex;justify-content:space-between;gap:8px;font-weight:800;margin-bottom:4px';
      const tt = document.createElement('span'); tt.textContent = (active ? '🗳 ' : '🏁 ') + p.title;
      const meta = document.createElement('span'); meta.style.cssText = 'font-weight:600;color:var(--dim);font-size:12px;white-space:nowrap';
      meta.textContent = active ? `⏳ ${Math.max(0, Math.round((Date.parse(p.ends) - Date.now()) / 1000))} с · ${total}` : `${tr('завершено')} · ${total} ${tr('голосів')}`;
      h.append(tt, meta); now.appendChild(h);
      for (const c of p.choices) {
        const bar = document.createElement('div'); bar.className = 'bar';
        const i = document.createElement('i'); i.style.width = (total ? c.votes / total * 100 : 0) + '%';
        const sp = document.createElement('span'); sp.innerHTML = '<em></em><em></em>'; sp.children[0].textContent = (!active && c.votes === max && max > 0 ? '🏆 ' : '') + c.title; sp.children[1].textContent = `${c.votes} · ${total ? Math.round(c.votes / total * 100) : 0}%`;
        bar.append(i, sp); now.appendChild(bar);
      }
      if (active && TC.canPoll) { const b = document.createElement('button'); b.className = 'btn ghost'; b.type = 'button'; b.textContent = '🏁 ' + tr('Завершити зараз'); b.onclick = () => api('/api/tchat/poll/end', { json: {} }).catch(e => toast(e.message, true)); now.appendChild(b); }
    }
    $('tlPollForm').style.display = active ? 'none' : '';
    const tp = $('tlPollTpl'); tp.innerHTML = '';
    for (const t of TC.pollTpl) {
      const sp = document.createElement('span'); sp.textContent = t.title; sp.title = t.choices.join(' / ');
      sp.onclick = () => { $('tlPollQ').value = t.title; $$('#tlPollCh input').forEach((i, k) => { i.value = t.choices[k] || ''; }); };
      const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.title = tr('Видалити шаблон');
      x.onclick = e => { e.stopPropagation(); api('/api/tchat/polltpl/delete', { json: { title: t.title } }).catch(er => toast(er.message, true)); };
      sp.appendChild(x); tp.appendChild(sp);
    }
  }
  setInterval(() => { if (TC.poll && TC.poll.status === 'ACTIVE' && svChatTab === 'tools') tcDrawPoll(); }, 1000);
  // 📺 повідомлення глядача — на стрім (як дроп)
  async function tcToScreen(name, text) {
    try { const r = await api('/api/quickdrop', { json: { text: `💬 ${name}: ${text}`, size: 'm' } }); afterSent(r); if (typeof flyFlower === 'function') flyFlower(); }
    catch (e) { toast(e.message, true); }
  }
  // 👤 картка глядача
  const tcAgo = iso => { if (!iso) return '—'; const d = (Date.now() - new Date(iso)) / 864e5; return d < 1 ? tr('сьогодні') : d < 31 ? Math.floor(d) + ' ' + tr('дн') : d < 365 ? Math.floor(d / 30.4) + ' ' + tr('міс') : (d / 365).toFixed(1).replace('.0', '') + ' ' + tr('р'); };
  async function tcCard(login) {
    const c = $('tcCard'); c.hidden = false; c.innerHTML = `<div class="tc-empty">⏳ ${tr('Завантажую')} @${login}…</div>`;
    let u; try { u = await api('/api/tchat/user?login=' + encodeURIComponent(login)); } catch (e) { c.innerHTML = `<div class="tc-empty">⚠️ ${e.message}</div>`; return; }
    if (c.hidden) return;
    c.innerHTML = '';
    const top = document.createElement('div'); top.className = 'tcc-top';
    const img = document.createElement('img'); if (u.avatar) img.src = u.avatar; img.alt = '';
    const nm = document.createElement('div'); nm.innerHTML = '<b></b><small></small>'; nm.querySelector('b').textContent = u.name; nm.querySelector('b').style.color = tcNickColor(u.color, u.login);
    nm.querySelector('small').textContent = '@' + u.login + ' ' + (u.badges || []).map(b => BADGE_IC[b] || '').join('');
    const x = document.createElement('button'); x.className = 'tcc-x'; x.type = 'button'; x.textContent = '✕'; x.title = tr('Закрити'); x.onclick = () => { c.hidden = true; };
    top.append(img, nm, x); c.appendChild(top);
    const f = document.createElement('div'); f.className = 'tcc-facts';
    const fact = (k, v, warn) => { const a = document.createElement('span'); a.textContent = tr(k); const b = document.createElement('span'); b.textContent = v; if (warn) b.className = 'warn'; f.append(a, b); };
    const ageD = u.created ? (Date.now() - new Date(u.created)) / 864e5 : null;
    fact('Акаунт', u.created ? tcAgo(u.created) + (ageD < 7 ? ' ⚠️ ' + tr('новий') : '') : (TC.me.can ? '—' : tr('дай доступ до чату, щоб бачити')), ageD != null && ageD < 7);
    fact('Фоловер', u.follow === undefined ? (TC.me.can ? tr('натисни «Дати доступ до чату» ще раз, щоб бачити') : '—') : u.follow ? tcAgo(u.follow) : tr('не фоловить'), u.follow === null);
    fact('У цьому стрімі', `${u.session.count} ${tr('повід.')}${u.session.deleted ? ' · 🗑 ' + u.session.deleted : ''}${u.session.punish ? ' · ⛔/⏱ ' + u.session.punish : ''}`, u.session.punish > 0);
    c.appendChild(f);
    // ⚖️ причина й наступна сходинка
    let reason = '';
    if (TC.reasons.length) {
      const rs = document.createElement('div'); rs.className = 'tcc-reasons';
      for (const t of TC.reasons) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { reason = reason === t ? '' : t; [...rs.children].forEach(x => x.classList.toggle('on', x.textContent === reason)); }; rs.appendChild(b); }
      c.appendChild(rs);
    }
    if (u.next) {
      const nx = document.createElement('div'); nx.className = 'tcc-next';
      const sp = document.createElement('span'); sp.textContent = '⚖️ ' + tr('Далі за сходинками:') + ' ';
      const bb = document.createElement('button'); bb.type = 'button'; bb.textContent = STEP_TXT(u.next);
      bb.onclick = async () => { if (await tcLadder(u.login, null, reason)) tcCard(u.login); };
      nx.append(sp, bb); c.appendChild(nx);
    }
    const btns = document.createElement('div'); btns.className = 'tcc-btns';
    const B = (t, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (cls) b.className = cls; b.onclick = fn; btns.appendChild(b); return b; };
    const last = u.session.last[u.session.last.length - 1];
    B('@ ' + tr('Згадати'), '', () => { const t = $('tcText'); t.value = (t.value ? t.value.replace(/\s*$/, ' ') : '') + '@' + u.login + ' '; c.hidden = true; t.focus(); });
    if (last) B('📺 ' + tr('Останнє на стрім'), '', () => tcToScreen(u.name, last.text));
    B('⚠️', '', () => tcAct('warn', null, { login: u.login, uid: u.id, reason })).title = tr('Попередити');
    for (const [d, l] of [[60, '1 хв'], [600, '10 хв'], [3600, '1 год'], [86400, '24 год']]) B('⏱ ' + l, '', () => tcAct('timeout', null, { login: u.login, uid: u.id, dur: d, reason }));
    B('⛔ ' + tr('Бан'), 'r', () => confirm(`${tr('Забанити')} @${u.login}?`) && tcAct('ban', null, { login: u.login, uid: u.id, reason }));
    B('✅ ' + tr('Розбан'), 'g', () => tcAct('unban', null, { login: u.login, uid: u.id }));
    B('📢', '', () => api('/api/tchat/shoutout', { json: { login: u.login } }).then(() => toast('📢 ' + tr('Шаут-аут для') + ' @' + u.login)).catch(e => toast(e.message, true))).title = tr('Шаут-аут');
    if (last) {   // 🤖 Сонях пояснює модеру, що мав на увазі глядач (у чат нічого не йде)
      const exp = document.createElement('div'); exp.className = 'tcc-ai'; exp.hidden = true;
      const eb = B('🤖 ' + tr('Поясни'), '', async () => {
        eb.disabled = true; exp.hidden = false; exp.textContent = '⏳ ' + tr('Сонях думає…');
        try { exp.textContent = '🌻 ' + (await api('/api/ai/explain', { json: { login: u.login } })).text; } catch (e) { exp.textContent = '⚠️ ' + e.message; }
        eb.disabled = false;
      });
      eb.title = tr('ШІ-Сонях пояснить сленг, сарказм чи приховану образу і порадить, що робити');
      queueMicrotask(() => btns.after(exp));
    }
    const tw = document.createElement('a'); tw.href = 'https://www.twitch.tv/' + u.login; tw.target = '_blank'; tw.rel = 'noopener'; tw.textContent = 'Twitch ↗'; btns.appendChild(tw);
    c.appendChild(btns);
    const h1 = document.createElement('div'); h1.className = 'tcc-h'; h1.textContent = '📝 ' + tr('Нотатка для модерів'); c.appendChild(h1);
    const ta = document.createElement('textarea'); ta.className = 'tcc-note'; ta.maxLength = 400; ta.placeholder = tr('Напр.: вже попереджали за спойлери 2 рази'); ta.value = u.note ? u.note.text : ''; c.appendChild(ta);
    const nb = document.createElement('div'); nb.className = 'tcc-btns';
    const sv = document.createElement('button'); sv.type = 'button'; sv.textContent = '💾 ' + tr('Зберегти нотатку'); sv.onclick = () => api('/api/tchat/note', { json: { login: u.login, text: ta.value } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    nb.appendChild(sv);
    if (u.note) { const s2 = document.createElement('span'); s2.style.cssText = 'font-size:11px;color:var(--tc-mute);align-self:center'; s2.textContent = `${u.note.by}, ${new Date(u.note.at).toLocaleDateString('uk-UA')}`; nb.appendChild(s2); }
    c.appendChild(nb);
    if (u.session.last.length) {
      const h2 = document.createElement('div'); h2.className = 'tcc-h'; h2.textContent = '💬 ' + tr('Останні повідомлення'); c.appendChild(h2);
      const ms = document.createElement('div'); ms.className = 'tcc-msgs';
      for (const m of u.session.last) { const d = document.createElement('div'); d.textContent = `${tcTime(m.ts)} ${m.text}`; if (m.del) d.className = 'del'; ms.appendChild(d); }
      c.appendChild(ms);
    }
    if (u.history.length) {
      const h3 = document.createElement('div'); h3.className = 'tcc-h'; h3.textContent = '📜 ' + tr('Що з ним робили'); c.appendChild(h3);
      const hs = document.createElement('div'); hs.className = 'tcc-hist';
      for (const e of u.history.slice().reverse()) { const d = document.createElement('div'); d.textContent = `${new Date(e.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${e.byName || e.by}: ${tr(LOG_TXT[e.action] || e.action)}${e.dur ? ' ' + fmtDur(e.dur) : ''}${e.reason ? ' — ' + e.reason : ''}`; hs.appendChild(d); }
      c.appendChild(hs);
    }
  }
  function tcSetBg(v) {
    TC.bg = v; $('tcBg').value = v;
    $('svOur').className = $('svOur').className.replace(/\bbg-\w+/g, '').trim() + ' bg-' + v;
    try { localStorage.setItem('md-tcbg', v); } catch {}
    $$('#tcList .tcm-n').forEach(n => { const row = n.closest('.tcm'); n.style.color = tcNickColor('', row.dataset.login); });
  }
  // дія модератора; повертає true, якщо вдалось
  async function tcAct(action, row, extra = {}) {
    if (!TC.me.can) { toast('Спершу натисни «🔗 Дати доступ до чату»', true); return false; }
    const login = row ? row.dataset.login : extra.login, name = row ? row.dataset.name : extra.login;
    try {
      const r = await api('/api/tchat/act', { json: { action, msgId: row && row.dataset.id, uid: row && row.dataset.uid, login, dur: extra.dur, reason: extra.reason } });
      const TXT = { delete: '🗑 Повідомлення видалено', unban: `✅ @${name}: бан / тайм-аут знято`, warn: `⚠️ @${name} отримав попередження` };
      if (action === 'ban' || action === 'timeout') tcUndo(`${action === 'ban' ? '⛔' : '⏱'} @${name} — ${action === 'ban' ? tr('бан') : tr('тайм-аут') + ' ' + fmtDur(r.dur)}`, { uid: r.uid, login });
      else toast(TXT[action] || '✅');
      if (window.MDStitch) MDStitch.play('click');
      return true;
    } catch (e) { toast(e.message, true); return false; }
  }
  function tcUndo(text, who) {
    const u = $('tcUndo'); u.hidden = false; u.querySelector('span').textContent = text;
    u.querySelector('button').onclick = async () => { u.hidden = true; await tcAct('unban', null, { login: who.login, uid: who.uid }); };
    clearTimeout(u._t); u._t = setTimeout(() => { u.hidden = true; }, 7000);
  }
  function tcSetReply(row) {
    TC.reply = row ? { id: row.dataset.id, name: row.dataset.name } : null;
    $('tcReply').hidden = !row;
    if (row) { $('tcReply').querySelector('span').textContent = `↩ ${tr('Відповідь')} @${row.dataset.name}: ${row.querySelector('.tcm-x').textContent.slice(0, 80)}`; $('tcText').focus(); }
  }
  // 👉👈 свайпи: чим далі тягнеш, тим сильніша дія
  function tcZone(dx) {
    const d = Math.abs(dx);
    if (d < 48) return null;
    if (dx > 0) {
      if (d < 105) return { a: 'delete', t: '🗑 ' + tr('Видалити'), c: '#d97706' };
      if (d < 250) { const i = Math.min(TC_TO.length - 1, Math.floor((d - 105) / (145 / TC_TO.length))); return { a: 'timeout', dur: TC_TO[i][0], t: '⏱ ' + tr('Тайм-аут') + ' ' + TC_TO[i][1], c: i < 3 ? '#ea580c' : i < 6 ? '#dc2626' : '#b91c1c' }; }
      return { a: 'ban', t: '⛔ ' + tr('БАН'), c: '#7f1d1d' };
    }
    if (d < 115) return { a: 'unban', t: '✅ ' + tr('Розбан / зняти тайм-аут'), c: '#16a34a' };
    if (d < 185) return { a: 'reply', t: '↩ ' + tr('Відповісти'), c: '#2563eb' };
    return { a: 'warn', t: '⚠️ ' + tr('Попередити'), c: '#7c3aed' };
  }
  function tcSwipeInit() {
    const l = $('tcList'); let sw = null;
    l.addEventListener('pointerdown', e => {
      const row = e.target.closest('.tcm'); if (!row || row.classList.contains('sys') || e.button > 0) return;
      if (e.target.closest('a, button, img')) return;
      sw = { x: e.clientX, y: e.clientY, row, id: e.pointerId, dx: 0, lock: null, z: null };
    });
    l.addEventListener('pointermove', e => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.lock) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
        if (Math.abs(dx) < 10) return;
        if (!TC.me.can) { toast('Щоб модерувати свайпом — натисни «🔗 Дати доступ до чату»', true); sw = null; return; }
        sw.lock = true; TC.swiping = true; try { sw.row.setPointerCapture(e.pointerId); } catch {}
        sw.row.classList.add('swiping'); window.getSelection && window.getSelection().removeAllRanges();
        sw.under = document.createElement('div'); sw.under.className = 'tcm-under'; sw.row.prepend(sw.under);
      }
      e.preventDefault();
      sw.dx = Math.max(-300, Math.min(300, dx));
      sw.row.querySelector('.tcm-body').style.transform = `translateX(${sw.dx}px)`;
      const z = tcZone(sw.dx);
      if ((z && z.t) !== (sw.z && sw.z.t) && z && window.MDStitch) MDStitch.play('tick');
      sw.z = z;
      sw.under.className = 'tcm-under ' + (sw.dx > 0 ? 'r' : 'l'); sw.under.textContent = z ? z.t : '';
      sw.under.style.background = z ? z.c : 'rgba(127,127,127,.25)';
    });
    const end = e => {
      if (!sw || (e && e.pointerId !== sw.id)) return;
      const s = sw; sw = null;
      if (!s.lock) return;
      const body = s.row.querySelector('.tcm-body');
      body.style.transition = 'transform .22s cubic-bezier(.3,1.3,.5,1)'; body.style.transform = '';
      setTimeout(() => { body.style.transition = ''; s.row.classList.remove('swiping'); if (s.under) s.under.remove(); TC.swiping = false; }, 230);
      const z = s.z; if (!z) return;
      if (z.a === 'reply') return tcSetReply(s.row);
      tcAct(z.a, s.row, { dur: z.dur });
    };
    l.addEventListener('pointerup', end); l.addEventListener('pointercancel', end);
    l.addEventListener('click', e => {
      const hb = e.target.closest('.tcm-hov button');
      if (hb) { const row = hb.closest('.tcm'); if (hb.dataset.a === 'reply') tcSetReply(row); else if (hb.dataset.a === 'screen') tcToScreen(row.dataset.name, row.querySelector('.tcm-x').textContent); else if (hb.dataset.a === 'ladder') tcLadder(row.dataset.login, row.dataset.id); else tcAct(hb.dataset.a, row, { dur: 600 }); return; }
      const n = e.target.closest('.tcm-n');
      if (n) tcCard(n.closest('.tcm').dataset.login);
    });
    // «приклеєність» до низу міняє лише сам користувач (колесо, палець, смуга прокрутки), а не зміна розмірів
    let userAt = 0; const mark = () => { userAt = Date.now(); };
    ['wheel', 'touchmove', 'keydown'].forEach(ev => l.addEventListener(ev, mark, { passive: true }));
    l.addEventListener('pointerdown', e => { if (e.offsetX > l.clientWidth) mark(); });
    l.addEventListener('scroll', () => { if (Date.now() - userAt > 1200) { if (TC.stick && !tcAtBottom() && !TC.swiping) l.scrollTop = l.scrollHeight; return; } TC.stick = tcAtBottom(); if (TC.stick) { TC.newN = 0; $('tcMore').hidden = true; } });
    if (window.ResizeObserver) new ResizeObserver(() => { if (TC.stick && !TC.swiping) l.scrollTop = l.scrollHeight; }).observe(l);
  }
  function tcInit() {
    let bg = 'linen'; try { bg = localStorage.getItem('md-tcbg') || (document.body.classList.contains('th-linen') ? 'linen' : 'night'); } catch {}
    tcSetBg(bg);
    $('tcBg').onchange = e => tcSetBg(e.target.value);
    $('tcMore').onclick = tcScroll;
    $('tcRoom').onclick = () => svTab('tools');
    $('tcReply').querySelector('button').onclick = () => tcSetReply(null);
    const send = async () => {
      const t = $('tcText').value.trim(); if (!t) return;
      $('tcSend').disabled = true;
      try { await api('/api/tchat/send', { json: { text: t, reply: TC.reply && TC.reply.id } }); $('tcText').value = ''; tcSetReply(null); tcScroll(); }
      catch (e) { toast(e.message, true); } finally { $('tcSend').disabled = !TC.me.can; $('tcText').focus(); }
    };
    $('tcSend').onclick = send;
    $('tcText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } if (e.key === 'Escape') tcSetReply(null); });
    tcSwipeInit();
    // фільтри й пошук
    $('tcFilt').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; TC.filter = b.dataset.f; $$('#tcFilt [data-f]').forEach(x => x.classList.toggle('on', x === b)); $('tcList').className = 'tc-list' + (TC.filter !== 'all' ? ' f-' + TC.filter : ''); tcScroll(); };
    $('tcFind').oninput = e => { TC.find = e.target.value.trim().toLowerCase().replace(/^@/, ''); $$('#tcList .tcm:not(.sys)').forEach(r => r.classList.toggle('nf', !tcMatch(r))); tcScroll(); };
    // ⏸ поки мишка над чатом — він не їде (зручно влучати), відвела — догоняє
    const l = $('tcList');
    l.addEventListener('mouseenter', () => { TC.hover = true; });
    l.addEventListener('mouseleave', () => { TC.hover = false; if (TC.stick && !TC.swiping) tcScroll(); });
    $('tcQuick').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (e.shiftKey) { $('tcText').value = b.textContent; $('tcText').focus(); } else tcSay(b.textContent); };
    // 💬 швидкість чату
    setInterval(() => {
      const now = Date.now(); TC.recent = TC.recent.filter(t => now - t < 60000);
      for (const [k, t] of TC.chatters) if (now - t > 600000) TC.chatters.delete(k);
      $('tcStat').textContent = TC.loaded ? `💬 ${TC.recent.length}/${tr('хв')} · 👥 ${TC.chatters.size}` : '';
    }, 3000);
    // 🛡 інструменти
    const mode = b => api('/api/tchat/mode', { json: b }).then(() => toast('✅ ' + tr('Режим чату змінено'))).catch(e => { toast(e.message, true); tcDrawRoom(); });
    $$('#svTools [data-mode]').forEach(i => { i.onchange = () => {
      const k = i.dataset.mode;
      mode(k === 'slow' ? { slow: i.checked ? +$('tlSlow').value : 0 } : k === 'followers' ? { followers: i.checked ? +$('tlFol').value : -1 } : { [k]: i.checked });
    }; });
    $('tlSlow').onchange = () => { if (document.querySelector('#svTools [data-mode=slow]').checked) mode({ slow: +$('tlSlow').value }); };
    $('tlFol').onchange = () => { if (document.querySelector('#svTools [data-mode=followers]').checked) mode({ followers: +$('tlFol').value }); };
    $('tlShield').onchange = e => api('/api/tchat/shield', { json: { on: e.target.checked } }).then(r => toast(r.shield ? '🛡 ' + tr('Режим щита увімкнено') : tr('Режим щита вимкнено'))).catch(er => { toast(er.message, true); e.target.checked = !e.target.checked; });
    $('tlUserBtns').onclick = async e => {
      const b = e.target.closest('[data-u]'); if (!b) return;
      const login = $('tlUser').value.trim().replace(/^@/, ''); if (!login) { toast('Впиши нік глядача', true); return $('tlUser').focus(); }
      if (b.dataset.u === 'shoutout') return api('/api/tchat/shoutout', { json: { login } }).then(() => toast(`📢 ${tr('Шаут-аут для')} @${login}`)).catch(er => toast(er.message, true));
      if (b.dataset.u === 'ban' && !confirm(`${tr('Забанити')} @${login}?`)) return;
      if (await tcAct(b.dataset.u, null, { login, dur: +b.dataset.d || 0, reason: $('tlReason').value })) $('tlReason').value = '';
    };
    let annColor = 'primary';
    $('tlAnnColor').onclick = e => { const b = e.target.closest('button'); if (!b) return; annColor = b.dataset.c; $$('#tlAnnColor button').forEach(x => x.classList.toggle('on', x === b)); };
    const ann = () => api('/api/tchat/announce', { json: { text: $('tlAnn').value, color: annColor } }).then(() => { $('tlAnn').value = ''; toast('📣 ' + tr('Оголошено')); }).catch(e => toast(e.message, true));
    $('tlAnnSend').onclick = ann; $('tlAnn').addEventListener('keydown', e => { if (e.key === 'Enter') ann(); });
    $('tlClear').onclick = () => confirm(tr('Очистити ВЕСЬ чат для всіх глядачів?')) && api('/api/tchat/clear', { method: 'POST' }).then(() => toast('🧹 ' + tr('Чат очищено'))).catch(e => toast(e.message, true));
    $('tlReasonsSave').onclick = () => api('/api/tchat/reasons', { json: { list: $('tlReasons').value.split(/[,\n]/) } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('tlPollGo').onclick = () => {
      const choices = $$('#tlPollCh input').map(i => i.value.trim()).filter(Boolean);
      api('/api/tchat/poll', { json: { title: $('tlPollQ').value, choices, duration: +$('tlPollDur').value, save: $('tlPollSave').checked } })
        .then(() => { toast('🗳 ' + tr('Голосування почалось')); $('tlPollQ').value = ''; $$('#tlPollCh input').forEach(i => { i.value = ''; }); }).catch(e => toast(e.message, true));
    };
    $('pplRef').onclick = tcPeople;
    $('pplFind').oninput = tcDrawPeople;
    $('pplFilt').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; TC.pplF = b.dataset.f; $$('#pplFilt [data-f]').forEach(x => x.classList.toggle('on', x === b)); tcDrawPeople(); };
    $('pplList').onclick = e => { const d = e.target.closest('[data-login]'); if (!d) return; svTab('our'); tcCard(d.dataset.login); };
    try { TC.tr = localStorage.getItem('md-tc-tr') !== '0'; } catch {}
    $('tcTrBtn').classList.toggle('on', TC.tr);
    $('tcTrBtn').onclick = () => { TC.tr = !TC.tr; $('tcTrBtn').classList.toggle('on', TC.tr); try { localStorage.setItem('md-tc-tr', TC.tr ? '1' : '0'); } catch {} toast(TC.tr ? '🌍 ' + tr('Переклад іноземних повідомлень увімкнено') : tr('Переклад вимкнено')); if (TC.tr) $$('#tcList .tcm:not(.sys):not(.am)').slice(-40).forEach(r => { if (tcForeign(r.querySelector('.tcm-x').textContent)) tcTrQueue(r); }); };
    $('tlQuickSave').onclick = () => api('/api/tchat/quick', { json: { list: $('tlQuick').value.split('\n') } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $('tlFlagsSave').onclick = () => api('/api/tchat/flags', { json: { list: $('tlFlags').value.split(/[,\n]/) } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    const raid = on => api('/api/tchat/raidguard', { json: { on } }).then(() => toast(on ? '🚨 ' + tr('Чат захищено: щит, тільки фоловери, повільний режим') : '🌤 ' + tr('Захист знято'))).catch(e => toast(e.message, true));
    $('tlRaidOn').onclick = () => raid(true); $('tlRaidOff').onclick = () => raid(false);
    $('tlOff').onclick = () => confirm(tr('Відключити твій доступ до чату з панелі?')) && api('/api/tchat/disconnect', { method: 'POST' }).then(r => { TC.me = r.me; tcDrawMe(); }).catch(e => toast(e.message, true));
    tcLoad();
  }
  // ⛶ стрім на весь екран разом із чатом
  function svFull(on = !$('streamView').classList.contains('sv-full')) {
    const v = $('streamView');
    if (on === v.classList.contains('sv-full')) return;
    if (on && PIP.on) pipOff();
    v.classList.toggle('sv-full', on); document.body.classList.toggle('sv-fullbody', on);
    $('svFull').textContent = on ? '✕' : '⛶'; $('svFull').title = tr(on ? 'Вийти з повноекранного режиму (Esc)' : 'Стрім на весь екран разом із чатом (Esc — вийти)');
    const t = $('toast');
    if (on) { v.appendChild(t); if (v.requestFullscreen) v.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }
    else { document.body.appendChild(t); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    if (svChatTab === 'our' && TC.loaded) setTimeout(tcScroll, 60);
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && $('streamView').classList.contains('sv-full')) svFull(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('streamView').classList.contains('sv-full')) svFull(false); });

  // ═════ 🎉 реакції на події каналу ═════
  function initAlerts() {
    const save = b => api('/api/settings', { json: { alerts: b } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
    $$('[data-al]').forEach(i => { i.onchange = () => save({ [i.dataset.al]: i.checked }); });
    $('alVol').onchange = e => save({ volume: +e.target.value });
    $$('[data-alt]').forEach(b => { b.onclick = () => api('/api/alerts/test', { json: { kind: b.dataset.alt } }).then(() => toast(tr('🎉 Дивись на стрім (оверлей)'))).catch(e => toast(e.message, true)); });
  }
  function drawAlerts(s) {
    const a = s.alerts; if (!a || !$('alertsBox')) return;
    $$('[data-al]').forEach(i => { i.checked = a[i.dataset.al] !== false; });
    if (document.activeElement !== $('alVol')) $('alVol').value = a.volume;
    $('alNeed').hidden = !a.needReconnect && a.connected;
    $('alNeed').querySelector('span').textContent = tr(!a.connected ? 'Щоб бачити події каналу, підключи Twitch стрімера' : 'Щоб бачити фоловерів, підписки й бітси, натисни ще раз');
    const ST = { on: '🟢 слухаю події', connecting: '⏳ підключаюсь…', off: '⚪ вимкнено', error: '⚠️ ' + (a.error || 'помилка') };
    $('alSt').textContent = tr(ST[a.status] || '');
  }

  // ❄️ панель теж вбирається під сезон: тихі частинки у верхній смузі
  let panelSeason = null;
  function drawPanelSeason(s) {
    const k = (s && s.look && s.look.season) || '';
    if (k === panelSeason) return; panelSeason = k;
    document.body.dataset.season = k;
    try { if (mPrev) drawMascotCfg(); } catch {}
    const top = document.querySelector('.topbar'); if (!top) return;
    const old = top.querySelector('.md-season'); if (old) old.remove();
    if (!k || !window.MDRender || !MDRender.seasonLayer) return;
    const L = MDRender.seasonLayer(k); if (!L) return;
    L.classList.add('pn-season'); [...L.querySelectorAll(':scope > i')].slice(10).forEach(x => x.remove());
    top.insertBefore(L, top.firstChild);
  }
