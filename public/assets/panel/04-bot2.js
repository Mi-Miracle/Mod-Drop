  // ── 🤖 Бот чату, частина 2: змінні, скрипт-файли, шаблони, події, цитати, журнал, акаунт бота, нарахування насінинок ──

  // 🔣 усі змінні для відповіді (список під кнопкою «розгорнути» в кожній команді й у довідці)
  const BOT_VARS = [
    ['Хто й кому', [
      ['{user}', 'хто написав'], ['{login}', 'нік латиницею (для посилань twitch.tv/{login})'], ['{target}', 'перше слово після команди або сам автор: !обійми @нік'],
      ['{args}', 'увесь текст після команди'], ['{1}', 'перше слово після команди ({2}…{9} — наступні)'], ['{randomuser}', 'хтось із тих, хто писав останні 20 хв'], ['{color}', 'колір ніка автора'],
    ]],
    ['Випадковість і лічильники', [
      ['{random:1-100}', 'випадкове число в межах'], ['{pick:так|ні|можливо}', 'випадковий варіант'], ['{count}', 'скільки разів викликали цю команду'],
      ['{counter:смерті}', 'спільний лічильник (видно в кількох командах)'], ['{counter:смерті+1}', 'додати 1 і показати ({counter:смерті-1} — відняти)'], ['{counter:смерті=0}', 'обнулити чи задати число'],
      ['{math:2*(3+4)}', 'порахувати вираз'],
    ]],
    ['Глядач', [
      ['{msgs}', 'скільки повідомлень автор написав за цей стрім'], ['{followage}', 'скільки автор фоловить канал'], ['{followage:{target}}', 'скільки фоловить той, кого згадали'],
      ['{accountage}', 'вік акаунта автора'], ['{seeds}', 'насінинки автора'], ['{seeds:нік}', 'насінинки когось'], ['{targetseeds}', 'насінинки того, кого згадали'], ['{rank}', 'місце автора в топі насінинок'],
    ]],
    ['Канал і стрім', [
      ['{game}', 'гра / категорія'], ['{title}', 'назва стріму'], ['{uptime}', 'скільки йде стрім'], ['{viewers}', 'глядачів зараз'], ['{followers}', 'скільки фоловерів у каналу'], ['{channel}', 'назва каналу'],
      ['{top}', 'трійка багатіїв ({top:5} — п\'ятірка)'], ['{quote}', 'випадкова цитата'], ['{quote:5}', 'цитата №5'], ['{song}', 'пісня, що грає'], ['{queue}', 'скільки пісень у черзі'],
      ['{lastfollow}', 'останній фоловер'], ['{lastsub}', 'остання підписка'], ['{lastraid}', 'останній рейд'], ['{lastbits}', 'останні бітси'], ['{cmds}', 'список твоїх команд'],
    ]],
    ['Час і текст', [
      ['{time}', 'час у Києві'], ['{date}', 'дата'], ['{weekday}', 'день тижня'], ['{countdown:31.12 20:00}', 'скільки лишилось до дати й часу'],
      ['{upper:текст}', 'ВЕЛИКИМИ літерами'], ['{lower:ТЕКСТ}', 'малими літерами'], ['{urlfetch https://…}', 'текст із сайту (до 400 символів), лише в командах стрімера'],
    ]],
    ['Лише в подіях', [
      ['{amount}', 'сума: бітси, гривні, кількість подарованих підписок або глядачів рейду'], ['{months}', 'скільки місяців підписки'], ['{message}', 'текст, який людина додала'], ['{reward}', 'скільки насінинок за це нараховано'],
    ]],
  ];
  const escB = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function varsDetails() {
    return `<details class="vars"><summary>🔣 ${tr('Змінні — розгорнути список')}</summary><div class="var-list">${BOT_VARS.map(([g, L]) => `<div class="var-g">${tr(g)}</div>${L.map(([v, d]) => `<button type="button" class="var-i" data-v="${escB(v)}" title="${tr('Вставити в текст')}"><code>${escB(v)}</code><span>${escB(tr(d))}</span></button>`).join('')}`).join('')}</div></details>`;
  }
  // клік по змінній — вставити її туди, де курсор
  function initVarsDetails(root, field) {
    let last = field;
    root.addEventListener('focusin', e => { if (e.target.matches('textarea.b-text, textarea.ev-text')) last = e.target; });
    root.querySelectorAll('.var-i').forEach(b => b.onclick = () => {
      const f = last || field, v = b.dataset.v, a = f.selectionStart ?? f.value.length, z = f.selectionEnd ?? a;
      f.value = f.value.slice(0, a) + v + f.value.slice(z); f.focus(); f.selectionStart = f.selectionEnd = a + v.length;
      f.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  function drawVarsHelp() {
    const tb = $('bhVars') && $('bhVars').querySelector('tbody'); if (!tb || tb.children.length) return;
    for (const [g, L] of BOT_VARS) {
      const h = tb.insertRow(); const c = h.insertCell(); c.colSpan = 2; c.className = 'var-gh'; c.textContent = tr(g);
      for (const [v, d] of L) { const r = tb.insertRow(); r.insertCell().innerHTML = '<code></code>'; r.cells[0].firstChild.textContent = v; r.insertCell().textContent = tr(d); }
    }
  }

  // 📎 скрипт-файл команди
  function initScriptFile(r, c) {
    const q = s => r.querySelector(s), ta = q('.b-script');
    const show = (file, code, at) => {
      r.dataset.file = file || '';
      const fb = q('[data-a=file]'), un = q('[data-a=unfile]');
      q('.ce-fname').textContent = file ? `📂 scripts/${file}${at ? ' · ' + tr('змінено') + ' ' + new Date(at).toLocaleString() : ''}` : '';
      if (un) un.hidden = !file; if (fb) fb.textContent = file ? `📎 ${tr('Замінити файл')}` : `📎 ${tr('Скрипт з файлу')}`;
      if (file) { ta.value = code || ''; ta.readOnly = true; ta.title = tr('Скрипт береться з файлу — правиш файл, зміни підхоплюються самі'); }
      else { ta.readOnly = !canScript(); ta.title = ''; }
      r.dispatchEvent(new Event('change'));
    };
    r.dataset.inline = c.script || '';
    if (c.file) show(c.file, c.fileCode, c.fileAt);
    const inp = q('.b-filein');
    if (inp) {
      q('[data-a=file]').onclick = () => inp.click();
      inp.onchange = async () => {
        const f = inp.files[0]; inp.value = ''; if (!f) return;
        if (f.size > 64 * 1024) return toast(tr('Файл більший за 64 КБ'), true);
        try {
          const x = await api('/api/bot/script-file', { json: { file: f.name, content: await f.text() } });
          if (!r.dataset.file) r.dataset.inline = ta.value;
          show(x.file, x.code, Date.now()); $('cmdSave').classList.add('pulse'); toast(`📎 ${x.file} — ${tr('натисни «💾 Зберегти»')}`);
        } catch (e) { toast(e.message, true); }
      };
      q('[data-a=unfile]').onclick = () => { ta.value = r.dataset.inline || ''; show('', ''); $('cmdSave').classList.add('pulse'); };
    }
    q('[data-a=dl]').onclick = () => {
      const code = ta.value; if (!code.trim()) return toast(tr('Скрипт порожній'), true);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      a.download = r.dataset.file || ((readCmd(r).name || 'command') + '.js'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
  }

  // 🧩 шаблони команд одним кліком
  const BOT_TPL = [
    { ico: '🤗', t: 'Обійми', c: [{ name: 'пригорнути', aliases: ['cuddle'], desc: 'обійняти когось (!обійми — це тамагочі)', text: '{user} пригортає {target} 🤗\n{user} міцно-міцно обіймає {target} 🫂', cd: 3 }] },
    { ico: '💘', t: 'Кохання', c: [{ name: 'кохання', aliases: ['love'], desc: 'сумісність з кимось', text: '💘 {user} + {target} = {random:0-100}% кохання', cd: 3 }] },
    { ico: '🎁', t: 'Щоденний бонус', script: true, c: [{ name: 'бонус', aliases: ['daily'], desc: 'насінинки раз на добу', ucd: 86400, cd: 0, text: '',
      script: "// раз на добу (пауза для глядача — 86400 с)\nconst n = random(10, 30);\nseeds.add(user.login, n);\nstore.days = store.days || {};\nstore.days[user.login] = (store.days[user.login] || 0) + 1;\nreturn `🎁 ${user.name} отримує ${n} 🌻! Днів поспіль бонус узято: ${store.days[user.login]}`;" }] },
    { ico: '💀', t: 'Лічильник смертей', c: [
      { name: 'смерті', aliases: ['deaths'], desc: 'скільки разів помер стрімер', text: '💀 Смертей: {counter:смерті}', cd: 5 },
      { name: 'смерть', aliases: ['death'], desc: '+1 смерть (модери)', text: '💀 Ще одна! Смертей уже {counter:смерті+1}', who: 'mods', cd: 2 },
      { name: 'смертіскинути', desc: 'обнулити смерті (модери)', text: '♻️ Лічильник смертей обнулено ({counter:смерті=0})', who: 'mods', cd: 0 }] },
    { ico: '🏆', t: 'Лічильник перемог', c: [
      { name: 'перемоги', aliases: ['wins'], desc: 'перемоги за стрім', text: '🏆 Перемог: {counter:перемоги}', cd: 5 },
      { name: 'перемога', aliases: ['win'], desc: '+1 перемога (модери)', text: '🏆 Є! Перемог уже {counter:перемоги+1}', who: 'mods', cd: 2 }] },
    { ico: '💬', t: 'Discord', c: [{ name: 'дс', aliases: ['discord', 'діскорд'], desc: 'посилання на Discord', text: '💬 Наш Discord: https://discord.gg/… — заходь!', cd: 15 }] },
    { ico: '📅', t: 'Розклад', c: [{ name: 'розклад', aliases: ['schedule'], desc: 'коли стріми', text: '📅 Стріми: пн, ср, пт о 19:00 за Києвом', cd: 15 }] },
    { ico: '🖥', t: 'ПК', c: [{ name: 'пк', aliases: ['pc', 'залізо'], desc: 'на чому граю', text: '🖥 Процесор: … · Відеокарта: … · Пам\'ять: …', cd: 15 }] },
    { ico: '💛', t: 'Фоловінг', c: [{ name: 'фоловінг', aliases: ['followage'], desc: 'скільки ти з нами', text: '💛 {target} з нами вже {followage:{target}}', cd: 5 }] },
    { ico: '🪪', t: 'Вік акаунта', c: [{ name: 'акаунт', aliases: ['accountage'], desc: 'скільки акаунту', text: '🪪 Акаунту {user} — {accountage}', cd: 5 }] },
    { ico: '🎲', t: 'Кубик', c: [{ name: 'кубик', aliases: ['dice', 'roll'], desc: 'кинути кубик', text: '🎲 {user} кидає кубик: {random:1-6}', cd: 3 }] },
    { ico: '🎱', t: 'Куля передбачень', c: [{ name: 'куля', aliases: ['8ball'], desc: 'відповідь на питання', text: '🎱 {pick:Так|Ні|Можливо|Спитай пізніше|Однозначно так|Навряд чи|Зірки кажуть «так»|Краще не знати}', cd: 3 }] },
    { ico: '👀', t: 'Лурк', c: [{ name: 'лурк', aliases: ['lurk'], desc: 'тихо дивлюсь', text: '👀 {user} пішов у лурк. Дякую, що лишаєшся!', cd: 0 }] },
    { ico: '🧠', t: 'IQ', c: [{ name: 'iq', aliases: ['айкью'], desc: 'точний науковий тест', text: '🧠 IQ {target}: {random:1-200}', cd: 3 }] },
    { ico: '🔨', t: 'Жартівливий бан', c: [{ name: 'бонк', aliases: ['bonk'], desc: 'жартома «забанити»', text: '🔨 {target} забанений на {random:1-100} років (жартома 😄)', cd: 5 }] },
    { ico: '⏳', t: 'Відлік до події', c: [{ name: 'скільки', aliases: ['countdown'], desc: 'скільки до події', text: '⏳ До Нового року: {countdown:01.01 00:00}', cd: 10 }] },
    { ico: '🕐', t: 'Час у стрімера', c: [{ name: 'час', aliases: ['time'], desc: 'котра година в стрімера', text: '🕐 У стрімера зараз {time}, {weekday}', cd: 10 }] },
    { ico: '⏱', t: 'Аптайм', c: [{ name: 'аптайм', aliases: ['uptime'], desc: 'скільки йде стрім', text: '⏱ Стрім іде {uptime}. Глядачів: {viewers}', cd: 10 }] },
    { ico: '💛', t: 'Донат', c: [{ name: 'донат', aliases: ['donate'], desc: 'як підтримати', text: '💛 Підтримати стрім: https://send.monobank.ua/jar/… — дякую!', cd: 30 }] },
    { ico: '📊', t: 'Моя статистика', c: [{ name: 'профіль', aliases: ['profile'], desc: 'твоя статистика', text: '📊 {user}: повідомлень за стрім {msgs}, насінинок {seeds} (місце {rank})', cd: 3, ucd: 30 }] },
  ];
  function drawTpl() {
    const g = $('tplGrid'); if (!g || g.children.length) return;
    for (const T of BOT_TPL) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tpl-i';
      const names = T.c.map(c => '!' + c.name).join(' ');
      b.innerHTML = `<span class="ti">${T.ico}</span><b></b><code></code>`;
      b.querySelector('b').textContent = tr(T.t); b.querySelector('code').textContent = names;
      if (T.script && !canScript()) { b.disabled = true; b.title = tr('Цей шаблон зі скриптом — додати можна лише на ПК стрімера'); }
      b.onclick = () => {
        const have = new Set($$('#cmdList .cmd-ed').map(r => (readCmd(r).name || '').toLowerCase()));
        const fresh = T.c.filter(c => !have.has(c.name));
        if (!fresh.length) return toast(tr('Такі команди вже є'), true);
        const empty = $('cmdList').querySelector('.dim'); if (empty && !$('cmdList').querySelector('.cmd-ed')) empty.remove();
        for (const c of fresh.slice().reverse()) $('cmdList').prepend(cmdRow({ who: 'all', mode: c.text && c.text.includes('\n') ? 'random' : 'random', ...c, text: c.text ? c.text.replace(/\\n/g, '\n') : '' }, true));
        $('cmdSave').classList.add('pulse');
        toast(`🧩 ${fresh.map(c => '!' + c.name).join(' ')} — ${tr('поправ і натисни «💾 Зберегти»')}`);
      };
      g.appendChild(b);
    }
  }

  // 🎉 події
  const EV_INFO = [
    ['first', '👋 Перше повідомлення за стрім', 'Вітається з кожним, хто вперше пише на цьому стрімі (не частіше раз на 3 с)'],
    ['newbie', '🌱 Новачок на каналі', 'Перше повідомлення людини на твоєму каналі взагалі (позначка Twitch). Замість звичайного привітання'],
    ['follow', '💛 Фоловер', 'Потрібен «Підключити Twitch» (Налаштування дропу → OBS і посилання)'],
    ['sub', '💙 Підписка', '{months} — скільки місяців'],
    ['gift', '🎁 Подаровані підписки', '{amount} — скільки подаровано'],
    ['bits', '✨ Бітси', '{amount} — скільки бітсів'],
    ['raid', '🌻 Рейд', '{amount} — скільки глядачів привели'],
    ['donate', '💛 Донат', 'Monobank і Donatello (у гривнях)'],
  ];
  let evDraft = '';
  function drawEv(B) {
    const box = $('evList'); if (!box || !B.ev) return;
    const key = JSON.stringify(B.ev);
    if (evDraft !== key && !$('botEvBox').contains(document.activeElement)) {
      evDraft = key; box.innerHTML = '';
      for (const [k, t, h] of EV_INFO) {
        const E = B.ev[k]; if (!E) continue;
        const row = document.createElement('div'); row.className = 'ev-row'; row.dataset.k = k;
        row.innerHTML = `<div class="ev-h"><label class="switch"><input type="checkbox" class="ev-on"><span></span></label><b></b><span class="dim ev-hint"></span></div>
          <textarea class="input ev-text" rows="1" maxlength="3000"></textarea>
          <div class="ev-opt"><select class="input ev-out"><option value="chat">${tr('у чат')}</option><option value="announce">${tr('оголошенням (кольорове)')}</option></select>
          ${'min' in E ? `<label>${tr('від')} <input class="input ev-min" type="number" min="0" style="width:90px"></label>` : ''}
          ${'so' in E ? `<label class="ev-so"><input type="checkbox" class="ev-so-in"> ${tr('+ shoutout рейдеру (Twitch)')}</label>` : ''}</div>`;
        row.querySelector('b').textContent = tr(t); row.querySelector('.ev-hint').textContent = tr(h);
        row.querySelector('.ev-on').checked = E.on; row.querySelector('.ev-text').value = E.text; row.querySelector('.ev-out').value = E.out;
        if ('min' in E) row.querySelector('.ev-min').value = E.min;
        if ('so' in E) row.querySelector('.ev-so-in').checked = E.so;
        row.classList.toggle('off', !E.on);
        row.querySelector('.ev-on').onchange = e => row.classList.toggle('off', !e.target.checked);
        box.appendChild(row);
      }
      const det = document.createElement('div'); det.innerHTML = varsDetails(); box.appendChild(det.firstChild);
      initVarsDetails(box, box.querySelector('.ev-text'));
    }
    $('evSt').textContent = B.ev.follow.on && !B.evOn ? '⚠️ ' + tr('Фоловерів видно лише через події Twitch: натисни «Підключити Twitch» (Налаштування дропу → OBS і посилання)') : '';
  }
  // 🔢 лічильники
  function drawCounters(B) {
    const box = $('ctrList'); if (!box) return;
    const C = Object.entries(B.counters || {});
    box.hidden = !C.length; if (box.contains(document.activeElement)) return;
    box.innerHTML = `<span class="dim">🔢 ${tr('Лічильники')}:</span>`;
    for (const [k, v] of C) {
      const el = document.createElement('span'); el.className = 'ctr';
      el.innerHTML = `<b></b><button type="button" data-d="-1">−</button><input class="input" type="number"><button type="button" data-d="1">+</button><button type="button" data-x title="${tr('Прибрати лічильник')}">✕</button>`;
      el.querySelector('b').textContent = k; const inp = el.querySelector('input'); inp.value = v;
      const set = n => { const all = { ...B.counters }; if (n === null) delete all[k]; else all[k] = n; api('/api/bot', { json: { counters: all } }).catch(e => toast(e.message, true)); };
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => set((+inp.value || 0) + +b.dataset.d));
      inp.onchange = () => set(+inp.value || 0);
      el.querySelector('[data-x]').onclick = () => confirm(tr('Прибрати лічильник?') + ' ' + k) && set(null);
      box.appendChild(el);
    }
  }
  // 🤖 окремий акаунт бота
  function drawAcc(B) {
    const box = $('botAcc'); if (!box) return;
    const A = B.acc, isBc = me && me.role === 'broadcaster';
    const key = JSON.stringify([A, isBc]); if (box.dataset.k === key) return; box.dataset.k = key;
    box.innerHTML = '';
    const t = document.createElement('div'); t.className = 'ba-t';
    if (A) {
      t.innerHTML = `<b>🤖 ${tr('Бот пише від')} @<span></span></b><span class="dim"></span>`;
      t.querySelector('b span').textContent = A.name || A.login;
      t.querySelector('.dim').textContent = !A.ok ? '⚠️ ' + tr('дозвіл Twitch закінчився — перепідключи') : A.use ? tr('команди, таймери й події відповідають від нього') : tr('вимкнено — зараз пише твій акаунт');
    } else t.innerHTML = `<b>🤖 ${tr('Бот пише від твого акаунта')}</b><span class="dim">${tr('Хочеш, щоб відповідав окремий нік (напр. MiMiBot)? Створи акаунт Twitch і підключи його тут: у вікні Twitch натисни «Не ви?» й увійди акаунтом бота')}</span>`;
    box.appendChild(t);
    if (!isBc) return;
    const bs = document.createElement('div'); bs.className = 'ba-b';
    if (A) {
      const sw = document.createElement('label'); sw.className = 'switch'; sw.title = tr('Відповідати від бота'); sw.innerHTML = '<input type="checkbox"><span></span>';
      sw.querySelector('input').checked = A.use; sw.querySelector('input').onchange = e => api('/api/bot/acc', { json: { use: e.target.checked } }).then(() => toast(tr('Збережено'))).catch(er => toast(er.message, true));
      bs.appendChild(sw);
      bs.appendChild(btn('🔄 ' + tr('Перепідключити'), 'ghost', () => { location.href = '/auth/login?bot=1'; }));
      bs.appendChild(btn('✕ ' + tr('Відв\'язати'), 'ghost', () => confirm(tr('Відв\'язати акаунт бота? Відповідати знову буде твій акаунт')) && api('/api/bot/acc', { json: { forget: true } }).then(() => toast(tr('Відв\'язано'))).catch(e => toast(e.message, true))));
    } else bs.appendChild(btn('🔗 ' + tr('Підключити акаунт бота'), 'ghost', () => { location.href = '/auth/login?bot=1'; }));
    box.appendChild(bs);
  }
  // 💬 цитати
  let qtData = null;
  function drawQuotes(Q) {
    if (!$('quoteBox') || !Q) return;
    qtData = Q;
    $('qtOn').checked = Q.on; $('qtWho').value = Q.who; $('qtCount').textContent = Q.count ? `${Q.count} ${tr('шт.')}` : '';
    if (!$('qtList').contains(document.activeElement)) renderQuotes();
  }
  function renderQuotes() {
    const box = $('qtList'), f = ($('qtFind').value || '').toLowerCase().trim(); box.innerHTML = '';
    const L = (qtData ? qtData.list : []).filter(q => !f || q.text.toLowerCase().includes(f) || (q.game || '').toLowerCase().includes(f) || String(q.n) === f.replace('#', ''));
    for (const q of L.slice(0, box.dataset.all ? 300 : 30)) {
      const r = document.createElement('div'); r.className = 'qt-row';
      r.innerHTML = `<b>#${q.n}</b><input class="input qt-t" maxlength="300"><span class="dim"></span><button class="btn ghost" type="button" title="${tr('Видалити')}">✕</button>`;
      const inp = r.querySelector('input'); inp.value = q.text;
      r.querySelector('.dim').textContent = [q.game, new Date(q.at).toLocaleDateString(), q.by].filter(Boolean).join(' · ');
      inp.onchange = () => api('/api/quotes', { json: { edit: { n: q.n, text: inp.value } } }).then(() => toast(tr('Збережено'))).catch(e => toast(e.message, true));
      r.querySelector('button').onclick = () => confirm(tr('Видалити цитату') + ` #${q.n}?`) && api('/api/quotes', { json: { del: q.n } }).catch(e => toast(e.message, true));
      box.appendChild(r);
    }
    if (!L.length) box.innerHTML = `<div class="dim" style="padding:4px 2px">${f ? tr('Нічого не знайшов') : tr('Цитат ще немає — глядачі додають командою !цитата додати')}</div>`;
    else if (L.length > 30 && !box.dataset.all) box.appendChild(btn(`${tr('Показати всі')} (${L.length})`, 'ghost', () => { box.dataset.all = '1'; renderQuotes(); }));
  }
  // 📜 журнал
  const LOG_K = { cmd: '🤖', ev: '🎉', quote: '💬', timer: '⏰', err: '⚠️' };
  const EV_NAME = { first: '👋 привітання', newbie: '🌱 новачок', follow: '💛 фоловер', sub: '💙 підписка', gift: '🎁 подарунок', bits: '✨ бітси', raid: '🌻 рейд', donate: '💛 донат' };
  let blData = null, blF = 'all', blAt = 0;
  function loadBotLog(force) {
    if (!$('botLogBox') || !me || !(me.role === 'broadcaster' || me.super)) return;
    if (!force && Date.now() - blAt < 15000) return; blAt = Date.now();
    api('/api/bot/log').then(d => { blData = d; renderLog(); }).catch(() => {});
  }
  function renderLog() {
    const d = blData; if (!d) return;
    $('blSum').innerHTML = '';
    for (const [n, t] of [[d.day.calls, 'викликів за добу'], [d.day.ev, 'подій за добу'], [d.day.spent, '🌻 витрачено за добу'], [d.total.calls, 'викликів за весь час'], [d.total.spent, '🌻 за весь час']]) {
      const el = document.createElement('div'); el.className = 'bl-n'; el.innerHTML = '<b></b><span></span>'; el.querySelector('b').textContent = n; el.querySelector('span').textContent = tr(t); $('blSum').appendChild(el);
    }
    const tb = $('blTop').querySelector('tbody'); tb.innerHTML = '';
    for (const x of d.top) { const r = tb.insertRow(); r.insertCell().textContent = '!' + x.name + (x.has ? '' : ' ✕'); r.insertCell().textContent = x.uses; r.insertCell().textContent = x.spent || '—'; }
    if (!d.top.length) tb.innerHTML = `<tr><td colspan="3" class="dim">${tr('Ще ніхто нічого не викликав')}</td></tr>`;
    const tu = $('blUsers').querySelector('tbody'); tu.innerHTML = '';
    for (const x of d.users) { const r = tu.insertRow(); r.insertCell().textContent = x.user; r.insertCell().textContent = x.n; r.insertCell().textContent = x.spent || '—'; }
    if (!d.users.length) tu.innerHTML = `<tr><td colspan="3" class="dim">—</td></tr>`;
    const box = $('blRows'); box.innerHTML = '';
    const rows = d.rows.filter(x => blF === 'all' || x.k === blF).slice(0, 120);
    for (const x of rows) {
      const r = document.createElement('div'); r.className = 'bl-row' + (x.err ? ' err' : '');
      r.innerHTML = '<span class="bl-t"></span><span class="bl-k"></span><b></b><span class="bl-o"></span>';
      r.querySelector('.bl-t').textContent = new Date(x.at).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      r.querySelector('.bl-k').textContent = (LOG_K[x.k] || '') + ' ' + (x.k === 'cmd' ? '!' + x.name : x.k === 'ev' ? tr(EV_NAME[x.name] || x.name) : x.k === 'quote' ? tr(x.name) : '');
      r.querySelector('b').textContent = x.user ? x.user + (x.cost ? ` · −${x.cost} 🌻` : '') : '';
      r.querySelector('.bl-o').textContent = x.err ? '⚠️ ' + x.err : x.out;
      box.appendChild(r);
    }
    if (!rows.length) box.innerHTML = `<div class="dim" style="padding:6px 2px">${tr('Поки порожньо')}</div>`;
  }

  function initBot2() {
    if (!$('cmdBox')) return;
    $('biFind').oninput = () => drawBuiltin(lastBot || {});
    $('tplOpen').onclick = () => { drawTpl(); $('tplBox').hidden = !$('tplBox').hidden; };
    if (canScript()) { $('scrOpen').hidden = false; $('scrOpen').onclick = () => api('/api/bot/scripts-open', { json: {} }).then(r => toast('📂 ' + r.dir)).catch(e => toast(e.message, true)); }
    $('evSave').onclick = () => {
      const ev = {};
      for (const row of $$('#evList .ev-row')) {
        const q = s => row.querySelector(s);
        ev[row.dataset.k] = { on: q('.ev-on').checked, text: q('.ev-text').value, out: q('.ev-out').value, ...(q('.ev-min') ? { min: +q('.ev-min').value } : {}), ...(q('.ev-so-in') ? { so: q('.ev-so-in').checked } : {}) };
      }
      api('/api/bot', { json: { ev } }).then(r => { evDraft = ''; drawBot({ bot: r.bot }, true); toast('💾 ' + tr('Збережено')); }).catch(e => toast(e.message, true));
    };
    const qt = (b, ok) => api('/api/quotes', { json: b }).then(r => { drawQuotes(r.quotes); ok && toast(ok); return r; }).catch(e => toast(e.message, true));
    $('qtOn').onchange = e => qt({ on: e.target.checked }, tr('Збережено'));
    $('qtWho').onchange = e => qt({ who: e.target.value }, tr('Збережено'));
    $('qtAddF').onsubmit = e => { e.preventDefault(); const v = $('qtAdd').value.trim(); if (!v) return; qt({ add: v }, '💬 ' + tr('Додано')).then(r => { if (r) $('qtAdd').value = ''; }); };
    $('qtFind').oninput = () => renderQuotes();
    $('qtBulkGo').onclick = () => { const v = $('qtBulk').value; if (!v.trim()) return; qt({ bulk: v }, '📥 ' + tr('Додано')).then(r => { if (r) $('qtBulk').value = ''; }); };
    $$('#blFilt button').forEach(b => b.onclick = () => { blF = b.dataset.f; $$('#blFilt button').forEach(x => x.classList.toggle('on', x === b)); renderLog(); });
    $('blRefresh').onclick = () => loadBotLog(true);
    { const g = document.querySelector('#mTabs [data-g="bot"]'); if (g) g.addEventListener('click', () => setTimeout(() => loadBotLog(true), 50)); }
    $('blClear').onclick = () => confirm(tr('Очистити журнал бота? Підсумки команд лишаться')) && api('/api/bot/log/clear', { json: {} }).then(d => { blData = d; renderLog(); }).catch(e => toast(e.message, true));
  }
  // 📋 вбудовані команди в загальному списку
  const BI_WHO = { all: 'усі', mods: 'модери' };
  let lastBot = null;
  function drawBuiltin(B) {
    const box = $('biList'); if (!box || !B.builtin) return;
    const f = ($('biFind').value || '').toLowerCase().replace(/^!/, '').trim();
    const L = B.builtin.filter(b => !f || b.names.some(n => n.includes(f)) || tr(b.d).toLowerCase().includes(f) || b.d.toLowerCase().includes(f));
    $('biCount').textContent = `${B.builtin.filter(b => b.on).length} / ${B.builtin.length}`;
    const key = JSON.stringify([L.map(b => [b.k, b.on, b.live]), f]); if (box.dataset.k === key) return; box.dataset.k = key;
    box.innerHTML = ''; let g = '';
    for (const b of L) {
      if (b.g !== g) { g = b.g; const h = document.createElement('div'); h.className = 'bi-g'; h.textContent = tr(g); box.appendChild(h); }
      const r = document.createElement('div'); r.className = 'bi-row' + (b.on ? '' : ' off');
      r.innerHTML = `<div class="bi-t"><code class="bi-n"></code><span class="bi-a dim"></span><div class="bi-d"></div><div class="bi-al dim"></div></div><span class="bi-w"></span><label class="switch" title="${tr('Увімкнено')}"><input type="checkbox"><span></span></label>`;
      r.querySelector('.bi-n').textContent = '!' + b.names[0];
      r.querySelector('.bi-a').textContent = b.a;
      r.querySelector('.bi-d').textContent = tr(b.d) + (b.live ? '' : ' · ' + tr('вимкнено в налаштуваннях'));
      r.querySelector('.bi-al').textContent = b.names.length > 1 ? tr('ще') + ': ' + b.names.slice(1).map(n => '!' + n).join(' ') : '';
      r.querySelector('.bi-w').textContent = tr(BI_WHO[b.who] || b.who);
      const inp = r.querySelector('input'); inp.checked = b.on;
      inp.onchange = () => api('/api/bot', { json: { builtin: { k: b.k, on: inp.checked } } }).then(() => toast(inp.checked ? '✅ !' + b.names[0] : '⛔ !' + b.names[0] + ' — ' + tr('бот мовчатиме'))).catch(e => { inp.checked = !inp.checked; toast(e.message, true); });
      box.appendChild(r);
    }
    if (!L.length) box.innerHTML = `<div class="dim" style="padding:4px 2px">${tr('Нічого не знайшов')}</div>`;
  }
  function drawBot2(B) {
    lastBot = B; drawBuiltin(B);
    drawAcc(B); drawCounters(B); drawEv(B); drawQuotes(B.quotes);
    if ($('botLogBox') && $('botLogBox').offsetParent) loadBotLog();
  }

  // 🌻 нарахування насінинок
  const EARN_IDS = { every: 'seEvery', activeMins: 'seAct', perMsg: 'seMsg', msgGap: 'seGap', perFirst: 'seFirst', perFollow: 'seFol', perSub: 'seSub', perGift: 'seGift', perBits: 'seBits', perRaid: 'seRaid' };
  function initEarn(save) {
    if (!$('seSave')) return;
    $('seWhom').onchange = () => { $('seActRow').hidden = false; };
    $('seSave').onclick = () => {
      const earn = { whom: $('seWhom').value, subMult: +$('seMult').value };
      for (const [k, id] of Object.entries(EARN_IDS)) earn[k] = +$(id).value;
      save({ earn, perMin: +$('scPer').value }, '💾 ' + tr('Збережено')).then(r => { if (r) { $('seSave').classList.remove('pulse'); drawEarn(r.seeds, true); } });
    };
    $('seedCfgBox').querySelector('.earn').addEventListener('input', () => $('seSave').classList.add('pulse'));
  }
  function drawEarn(S, force) {
    if (!$('seSave') || !S.earn) return;
    const E = S.earn, box = $('seedCfgBox').querySelector('.earn');
    if (force || !box.contains(document.activeElement)) {
      if (!$('seSave').classList.contains('pulse') || force) {
        $('scPer').value = S.perMin; $('seWhom').value = E.whom; $('seMult').value = String(E.subMult);
        for (const [k, id] of Object.entries(EARN_IDS)) $(id).value = E[k];
      }
    }
    $('seWhoHint').textContent = E.whom === 'all'
      ? (S.whoErr ? '⚠️ ' + S.whoErr : S.chattersOk ? tr('Список глядачів бере з Twitch') : '⚠️ ' + tr('Щоб бачити тих, хто мовчить, потрібен «Підключити Twitch» або «🔗 Дати доступ до чату» стрімера. Поки — лише тим, хто писав'))
      : tr('Тільки ті, хто писав у чат');
    $('seFolHint').textContent = tr('Один раз на глядача') + (E.perFollow && !S.followOk ? ' · ⚠️ ' + tr('потрібен «Підключити Twitch»') : '');
    $('seSt').textContent = S.last && S.last.at ? `${tr('Останнє нарахування за перегляд')}: ${new Date(S.last.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — ${S.last.n} ${tr('глядачам')}` : '';
  }
