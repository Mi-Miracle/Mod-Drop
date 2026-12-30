// 🧪 Автотест нових можливостей: права модерів, захист від підбору, перевірка посилань, «відкликати дроп»,
// насінинки, «Вгадай гру», ловець обходу бану, розділи YouTube, банка Monobank, стискання відео, швидке завантаження, WebSocket.
// Запуск у чистій копії: TEST_FRESH=1 node test/features.js   (TEST_FRESH стирає data/ і uploads/ цієї копії!)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), tls = require('tls');
const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data'), UP = path.join(ROOT, 'uploads');
const PORT = +process.env.TEST_PORT || 3395, BASE = `http://localhost:${PORT}`, PW = 'test-pass-123', IRC_PORT = PORT + 1000;
let bad = 0, srv = null;
const fail = m => { bad++; console.log('❌ ' + m); }, ok = m => console.log('✅ ' + m);
const check = (c, m, x = '') => (c ? ok(m) : fail(m + (x ? ' — ' + x : '')));
const ALLSEC = ['main', 'voice', 'ai', 'scene', 'tg', 'duels', 'bot', 'log', 'look', 'predict', 'srOwn', 'fans', 'keys', 'diag'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const has = b => { try { execFileSync(b, ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } };

// ── фейковий чат Twitch (IRC по TLS) ──
let ircSock = null;
function fakeIrc() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-irc-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  const s = tls.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, sock => {
    ircSock = sock; sock.setEncoding('utf8');
    sock.on('data', d => { if (/JOIN #/.test(d)) sock.write(':tmi.twitch.tv 366 justinfan #mi_miracle :End of /NAMES list\r\n'); });
    sock.on('error', () => {});
  });
  return new Promise(r => s.listen(IRC_PORT, () => r(s)));
}
let msgN = 0;
const say = (login, text, extra = '') => ircSock && ircSock.write(`@badges=${extra};color=#33AAFF;display-name=${login};id=m${++msgN};tmi-sent-ts=${Date.now()};user-id=${1000 + msgN} :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #mi_miracle :${text}\r\n`);
// ↩️ відповідь на повідомлення (теги reply-parent, як шле Twitch; пробіли в тегах — \s)
const sayReply = (login, text, parent, extra = '') => ircSock && ircSock.write(`@badges=${extra};color=#33AAFF;display-name=${login};id=m${++msgN};reply-parent-msg-id=${parent.id};reply-parent-user-login=${parent.login};reply-parent-display-name=${parent.login};reply-parent-msg-body=${parent.text.replace(/ /g, '\\s')};tmi-sent-ts=${Date.now()};user-id=${1000 + msgN} :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #mi_miracle :@${parent.login} ${text}\r\n`);
const sayId = (login, text, id) => ircSock && ircSock.write(`@badges=;color=#33AAFF;display-name=${login};id=${id};tmi-sent-ts=${Date.now()};user-id=${1000 + (++msgN)} :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #mi_miracle :${text}\r\n`);
const ban = login => ircSock && ircSock.write(`@room-id=1;target-user-id=77;tmi-sent-ts=${Date.now()} :tmi.twitch.tv CLEARCHAT #mi_miracle :${login}\r\n`);

function start(env = {}) {
  srv = spawn(process.execPath, ['-r', path.join(__dirname, 'mock.js'), 'server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), NO_OPEN: '1', MODDROP_NO_AUTOUPDATE: '1', MODDROP_IRC_HOST: 'localhost', MODDROP_IRC_PORT: String(IRC_PORT), MODDROP_IRC_INSECURE: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.out = ''; srv.stdout.on('data', d => { srv.out += d; }); srv.stderr.on('data', d => { srv.out += d; });
  return (async () => { for (let i = 0; i < 80; i++) { try { const r = await fetch(BASE + '/api/ping'); if (r.status < 500 || r.status === 503) return; } catch {} await sleep(250); } throw new Error('сервер не запустився:\n' + srv.out); })();
}
async function stop() { if (!srv) return; const p = srv; srv = null; p.kill('SIGINT'); await new Promise(r => { p.on('exit', r); setTimeout(r, 4000); }); }
function client(ip) {
  const jar = new Map();
  const hdr = () => ({ ...(jar.size ? { Cookie: [...jar].map(([k, v]) => k + '=' + v).join('; ') } : {}), ...(ip ? { 'X-Forwarded-For': ip, 'X-Forwarded-Proto': 'https' } : {}) });
  const take = r => { for (const c of (r.headers.getSetCookie ? r.headers.getSetCookie() : [])) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar.set(kv.slice(0, i), kv.slice(i + 1)); } return r; };
  return {
    jar, cookie: () => [...jar].map(([k, v]) => k + '=' + v).join('; '),
    get: (u, h = {}) => fetch(BASE + u, { redirect: 'manual', headers: { ...hdr(), ...h } }).then(take),
    post: (u, body) => fetch(BASE + u, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json', Origin: BASE, ...hdr() }, body: JSON.stringify(body || {}) }).then(take),
    form: (u, fd) => fetch(BASE + u, { method: 'POST', headers: { Origin: BASE, ...hdr() }, body: fd }).then(take),
  };
}
// живі події через WebSocket (як у браузері) — збираємо все, що прийшло
function live(url, headers = {}) {
  const evs = [];
  const ws = new WebSocket(BASE.replace('http', 'ws') + url, { headers });
  const o = { ws, evs, closed: null, opened: false };
  ws.onopen = () => { o.opened = true; };
  ws.onmessage = m => { try { const j = JSON.parse(m.data); evs.push({ e: j.e, d: j.d ? JSON.parse(j.d) : null }); } catch {} };
  ws.onclose = e => { o.closed = e.code; };
  o.wait = async (e, ms = 6000, pred = () => true) => { const t = Date.now(); while (Date.now() - t < ms) { const x = evs.find(v => v.e === e && pred(v.d)); if (x) return x.d; await sleep(100); } return null; };
  return o;
}

(async () => {
  if (fs.existsSync(path.join(DATA, 'config.enc'))) {
    if (process.env.TEST_FRESH !== '1') { console.log('⚠️  У data/ вже є налаштування — запусти з TEST_FRESH=1 у копії проєкту'); process.exit(2); }
    fs.rmSync(DATA, { recursive: true, force: true }); fs.rmSync(UP, { recursive: true, force: true });
  }
  const irc = await fakeIrc();
  await start();
  await fetch(BASE + '/setup/api/init', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify({ password: PW, config: { channel: 'mi_miracle', twitchClientId: 'cid12345', twitchClientSecret: 'secret12345', devLogin: true, ngrokEnabled: false } }) });
  await stop();
  const { Store } = require(path.join(ROOT, 'lib', 'store.js'));
  const c0 = await new Store(path.join(DATA, 'config.enc')).load(PW);
  const KEY = c0.overlayKey;
  // підключений Twitch стрімера з дозволом на нагороди за бали (для замовлення музики за бали)
  c0.bcAuth = { id: '123', login: 'mi_miracle', refresh: 'r1', scopes: ['channel:manage:redemptions'] };
  // бот може писати в чат від імені стрімера (відповіді видно в журналі заглушки як SAY)
  c0.chatAuth = { mi_miracle: { id: '123', refresh: 'r1', scopes: ['user:write:chat', 'moderator:read:chatters', 'moderator:read:followers', 'moderator:manage:shoutouts', 'moderator:manage:announcements'] } };
  await new Store(path.join(DATA, 'config.enc')).save(c0, PW);
  await start({ MASTER_PASSWORD: PW, MODDROP_COURT_PLEA: '2500', MODDROP_COURT_VOTE: '3000' });
  for (let i = 0; i < 40 && !ircSock; i++) await sleep(200);
  await sleep(500);
  check(!!ircSock, 'фейковий чат Twitch підключився');

  const st = client(); await st.get('/auth/local');
  const mod = client(); await mod.get('/auth/dev?login=test_mod');

  // ═════ ⚡ швидке завантаження ═════
  {
    const r = await fetch(BASE + '/', { headers: { 'Accept-Encoding': 'br, gzip' } });
    const html = await r.text();
    check(r.headers.get('content-encoding') === 'br', 'сторінка панелі стискається (brotli)');
    const pj = (/\/assets\/panel\.js\?v=([\w]+)/.exec(html) || [])[1], css = (/\/assets\/theme\.css\?v=([\w]+)/.exec(html) || [])[1];
    check(pj && css, 'кожен файл у сторінці з відбитком версії (?v=…)');
    const a = await fetch(`${BASE}/assets/panel.js?v=${pj}`, { headers: { 'Accept-Encoding': 'gzip' } });
    const body = await a.text();
    check(a.headers.get('content-encoding') === 'gzip' && /immutable/.test(a.headers.get('cache-control') || '') && body.includes('initPalette'), 'panel.js: gzip + довгий кеш, вміст правильний');
    const raw = await fetch(`${BASE}/assets/panel.js?v=${pj}`, { headers: { 'Accept-Encoding': 'identity' } });
    check(+raw.headers.get('content-length') > 3 * +(a.headers.get('content-length') || 1e9) || (await raw.text()).length > body.length * 0.99, 'без стиснення — той самий файл (старі браузери)');
  }

  // ═════ ⚡ WebSocket ═════
  const ov = live('/overlay/events?key=' + KEY);
  check(!!(await ov.wait('state', 5000)) || !!(await ov.wait('lite', 1000)), 'оверлей отримує події через WebSocket');
  const bad1 = live('/overlay/events?key=wrong'); await sleep(1500);
  check(!bad1.opened || bad1.closed != null, 'WebSocket з чужим ключем не пускає');
  const evil = live('/overlay/events?key=' + KEY, { Origin: 'https://evil.example' }); await sleep(1500);
  check(!evil.opened, 'WebSocket з чужого сайту (Origin) відхилено');
  const pl = live('/api/events', { Cookie: st.cookie() });
  check(!!(await pl.wait('state', 5000)), 'панель стрімера отримує стан через WebSocket (з cookie входу)');
  const anon = live('/api/events'); await sleep(1500);
  check(!anon.opened, 'без входу WebSocket панелі не відкривається');

  // ═════ ↩ відкликати дроп ═════
  {
    const r = await (await mod.post('/api/quickdrop', { text: 'Тест відкликання' })).json();
    check(r.held === 3 && r.item && r.item.id, 'дроп чекає 3 с з кнопкою «Відкликати»');
    check((await (await mod.post('/api/undo', { id: r.item.id })).json()).ok, 'відкликано');
    const r2 = await (await mod.post('/api/quickdrop', { text: 'Тест показу' })).json();
    await sleep(3600);
    const s = await (await st.get('/api/state')).json();
    check(s.history.some(h => h.id === r2.item.id) && !s.history.some(h => h.id === r.item.id), 'невідкликаний показано через 3 с, відкликаний — ні');
    check((await mod.post('/api/undo', { id: r2.item.id })).status === 400, 'пізно відкликати вже показаний');
    await st.post('/api/settings/undo', { sec: 0 });
    const r3 = await (await mod.post('/api/quickdrop', { text: 'Одразу' })).json();
    check(!r3.held, '«одразу» — без затримки');
  }

  // ═════ 🛡 перевірка посилань ═════
  await st.post('/api/mods/test_mod', { cooldown: 0 });
  {
    const r = await mod.post('/api/quickdrop', { text: 'дивись https://steamcommunlty.com/gift/free' });
    const j = await r.json();
    check(r.status === 400 && /🛡/.test(j.error || ''), 'підробку під Steam не показано', j.error);
    const r2 = await mod.post('/api/quickdrop', { text: 'https://www.twitch.tv/mi_miracle' });
    check(r2.ok, 'справжнє посилання Twitch проходить');
  }

  // ═════ 🔑 права модерів ═════
  {
    await st.post('/api/mods/test_mod/perms', { deny: ['clip', 'video', 'games'] });
    const me = await (await mod.get('/api/me')).json();
    check(me.deny.includes('clip') && me.perms && me.perms.panic, 'модер знає свої заборони');
    const c = await mod.post('/api/clip', {}); const cj = await c.json();
    check(c.status === 403 && /🔑/.test(cj.error), 'без права «Кліп» — 403');
    const v = await mod.post('/api/quickdrop', { text: 'https://example.com/clip.mp4' });
    check(v.status === 400 && /відео/.test((await v.json()).error || ''), 'без права «Відео» відео не надсилається');
    check((await mod.post('/api/guess/start', {})).status === 403, 'без права «Ігри» гру не запустити');
    await st.post('/api/mods/test_mod/perms', { deny: [] });
    check((await (await mod.get('/api/me')).json()).deny.length === 0, 'права повернуто');
  }

  // ═════ 🧱 захист від підбору ═════
  {
    const ip = '198.51.100.50';
    for (let i = 0; i < 15; i++) await fetch(`${BASE}/overlay/events?key=bad${i}`, { headers: { 'X-Forwarded-For': ip } }).then(r => r.body && r.body.cancel());
    const b = await fetch(`${BASE}/`, { headers: { 'X-Forwarded-For': ip } });
    check(b.status === 429, 'після 15 невдалих ключів адресу заблоковано на годину');
    check((await fetch(`${BASE}/`, { headers: { 'X-Forwarded-For': '198.51.100.51' } })).status === 200, 'інших не зачіпає');
    check((await fetch(`${BASE}/`, { headers: { 'X-Forwarded-For': '203.0.113.9, ' + ip } })).status === 429, 'підставлена «перша» адреса не допомагає обійти блок');
    const sec = await (await st.get('/api/sec')).json();
    check(sec.blocked.some(x => x.ip === ip), 'стрімер бачить заблоковану адресу');
    await st.post('/api/sec/unblock', { ip });
    check((await fetch(`${BASE}/`, { headers: { 'X-Forwarded-For': ip } })).status === 200, 'розблокування працює');
  }

  // ═════ 🌻 насінинки ═════
  {
    const s0 = await (await st.get('/api/state')).json();
    check(s0.seeds && s0.seeds.enabled && s0.seeds.shop.length === 4, 'насінинки увімкнено, магазин з 4 товарів');
    await st.post('/api/seeds/give', { login: 'viewer1', n: 100 });
    say('viewer1', '!купити 4');
    const fx = await ov.wait('fx', 4000);
    check(fx && fx.kind === 'hearts' && fx.by === 'viewer1', 'покупка «Серця» — ефект на оверлеї');
    await sleep(300);
    const s1 = await (await st.get('/api/state')).json();
    check((s1.seeds.top.find(x => x.login === 'viewer1') || {}).n === 40, 'списано 60 насінинок (лишилось 40)');
    say('viewer1', '!купити 1');   // дощ коштує 100 — бракує
    await sleep(600);
    check(!ov.evs.some(v => v.e === 'fx' && v.d.kind === 'sunflowers'), 'на дорожчий товар не вистачило — нічого не сталося');
  }

  // ═════ 🎮 Вгадай гру ═════
  {
    await st.post('/api/guess/settings', { enabled: true, chat: false });
    const r = await (await st.post('/api/guess/start', { title: 'Hades' })).json();
    check(r.ok && /steamstatic\.com\/.+ss_\d\.jpg/.test(r.live.img), 'раунд: скрін зі Steam', JSON.stringify(r).slice(0, 200));
    check(!!(await ov.wait('guessstart', 3000)), 'на оверлеї розмитий скрін');
    say('viewer2', 'hollow knight'); await sleep(1700);
    check(!ov.evs.some(v => v.e === 'guessend'), 'неправильна відповідь не закінчує раунд');
    say('viewer2', 'хадес'); 
    const end = await ov.wait('guessend', 3000);
    check(end && end.winner && end.winner.name === 'viewer2' && /Hades/.test(end.answer), 'чат вгадав — переможець на екрані', JSON.stringify(end));
    await sleep(300);
    const s = await (await st.get('/api/state')).json();
    check((s.seeds.top.find(x => x.login === 'viewer2') || {}).n === 25 && s.guess.top[0].login === 'viewer2', 'переможцю +25 насінинок і місце в таблиці');
  }

  // ═════ 🕵️ ловець обходу бану ═════
  {
    ban('troll_123'); await sleep(300);
    say('troll_1234', 'я повернувся');
    say('nice_viewer', 'привіт');
    await sleep(800);
    const t = await (await st.get('/api/tchat')).json();
    const ev = t.msgs.find(m => m.login === 'troll_1234'), okm = t.msgs.find(m => m.login === 'nice_viewer');
    check(ev && ev.evade === 'troll_123', 'новий нік, схожий на забанений, позначено', JSON.stringify(ev || {}).slice(0, 160));
    check(okm && !okm.evade, 'звичайних глядачів не позначає');
  }

  // ═════ 📑 розділи YouTube ═════
  check(Array.isArray((await (await mod.get('/api/streams')).json()).list), 'розділи для YouTube доступні модерам');

  // ═════════ v3.34 ═════════
  const CALLS = path.join(os.tmpdir(), 'md-test-calls.log'); try { fs.writeFileSync(CALLS, ''); } catch {}
  const calls = () => { try { return fs.readFileSync(CALLS, 'utf8'); } catch { return ''; } };
  // 💛 подяка на всіх сторінках, крім оверлею
  {
    const html = await (await st.get('/')).text(), setupHtml = await (await fetch(BASE + '/setup')).text(), ovl = await (await fetch(BASE + '/overlay')).text();
    check(html.includes('/assets/thanks.js') && setupHtml.includes('/assets/thanks.js') && !ovl.includes('thanks.js'), '💛 кнопка подяки на панелі й налаштуваннях, але не на стрімі');
    check(!/token\//.test(await (await fetch(BASE + '/assets/thanks.js')).text()), 'у коді подяки немає жодного токена Donatello');
  }
  // ❓ вікторина
  {
    await st.post('/api/quiz/settings', { enabled: true, chat: false, seconds: 15 });
    const r = await (await mod.post('/api/quiz/start', { q: 'Найвища гора України?', a: ['Говерла', 'Петрос', 'Піп Іван'] })).json();
    const L = r.quiz && r.quiz.live;
    check(L && L.opts.length === 3 && L.opts[L.ok] === 'Говерла', 'вікторина: питання з перемішаними варіантами', JSON.stringify(r).slice(0, 200));
    const qs = await ov.wait('quizstart', 3000);
    check(qs && qs.q && !('ok' in qs), 'на оверлеї питання, але без правильної відповіді');
    const wrong = (L.ok + 1) % 3;
    say('quizfan', String(L.ok + 1)); say('quizfan', String(wrong + 1)); say('slowpoke', String(wrong + 1)); say('chatty', 'просто балачка');
    await sleep(1200);
    check(((await ov.wait('quizcount', 2000)) || {}).n === 2, 'зараховано 2 відповіді (друга від того самого — ні, балачка — ні)');
    check((await mod.post('/api/quiz/start', {})).status === 400, 'другий раунд поверх першого не запускається');
    const end = await ov.wait('quizend', 17000);
    check(end && end.right === 1 && end.n === 2 && end.fastest.name === 'quizfan' && end.counts[L.ok] === 1, 'результат: 1 з 2 вгадав, найшвидший — quizfan', JSON.stringify(end));
    await sleep(300);
    const s = await (await st.get('/api/state')).json();
    check((s.seeds.top.find(x => x.login === 'quizfan') || {}).n === 10 && s.quiz.top[0].login === 'quizfan', 'правильна відповідь: +10 насінинок і таблиця знавців');
    // 🗨 «Хто це сказав?»
    for (const [l, t] of [['alpha_v', 'сьогодні гра просто вогонь, дякую'], ['beta_v', 'а коли буде наступний бос?'], ['gamma_v', 'я вчора теж це проходив годину'], ['delta_v', 'музика на фоні дуже класна']]) say(l, t);
    await sleep(800);
    const w = await (await mod.post('/api/quiz/start', { who: true })).json();
    const W = w.quiz && w.quiz.live;
    check(W && W.kind === 'who' && W.quote.length >= 15 && W.opts.length === 4, '«Хто це сказав?»: цитата з чату й 4 ніки', JSON.stringify(w).slice(0, 220));
    await mod.post('/api/quiz/stop', {});
    check(!!(await ov.wait('quizend', 2000, d => d.stopped)), 'зупинка ховає питання з екрана');
  }
  // 🌊 хвиля спаму
  {
    for (let i = 0; i < 5; i++) say('spam_bot' + i, 'Дешеві фоловери тут: bestfollows точка ком, поспішай!!!');
    say('legit_sub', 'Дешеві фоловери тут: bestfollows точка ком, поспішай!!!', 'subscriber/12');
    await sleep(800);
    const t = await (await st.get('/api/tchat')).json();
    const wv = (t.waves || [])[0];
    check(wv && wv.n === 5 && !wv.logins.includes('legit_sub'), '🌊 хвиля: 5 акаунтів в одному рядку (підписника не чіпає)', JSON.stringify(t.waves || []).slice(0, 200));
    const ig = await (await st.post('/api/tchat/wave', { id: wv && wv.id, action: 'ignore' })).json();
    check(ig.ok && !((await (await st.get('/api/tchat')).json()).waves || []).length, '«Це не спам» прибирає хвилю');
  }
  // 🚨 сигналізація посилання оверлею
  {
    const leak = await fetch(`${BASE}/overlay/events?key=${KEY}`, { headers: { 'X-Forwarded-For': '198.51.100.77', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120' } }); leak.body && leak.body.cancel();
    const al = await pl.wait('secalert', 4000, d => d.regen);
    check(al && /не з твого ПК/.test(al.text), '🚨 чужий вхід в оверлей — тривога стрімеру', JSON.stringify(al));
    const sec = await (await st.get('/api/sec')).json();
    check(sec.ovSeen.some(e => e.ip === '198.51.100.77'), 'адреса є в списку «хто відкривав»');
    const again = await fetch(`${BASE}/overlay/events?key=${KEY}`, { headers: { 'X-Forwarded-For': '198.51.100.77', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120' } }); again.body && again.body.cancel();
    await sleep(800);
    check(pl.evs.filter(v => v.e === 'secalert' && v.d.regen).length === 1, 'той самий пристрій вдруге — без повторної тривоги');
    check((await st.post('/api/sec/settings', { ovForget: 'all', sleepDays: 30 })).ok && (await (await st.get('/api/sec')).json()).sleepDays === 30, 'налаштування сигналізації й сплячих модерів зберігаються');
  }
  // 📱 пристрої модера
  {
    const m2 = client(); await m2.get('/auth/dev?login=dev_mod');
    check((await m2.get('/api/state')).ok, 'модер увійшов');
    const ml = await pl.wait('mods', 4000, d => d.mods.some(x => x.login === 'dev_mod' && x.devs && x.devs.length));
    const dv = ml && ml.mods.find(x => x.login === 'dev_mod').devs[0];
    check(dv && dv.id && dv.ua, 'стрімер бачить пристрій модера', JSON.stringify(dv || {}));
    check((await (await st.post('/api/mods/dev_mod/devices', { action: 'out', id: dv && dv.id })).json()).ok, 'вийти з пристрою');
    check((await m2.get('/api/state')).status === 401, 'вилогінений пристрій більше не пускає');
    const back = await m2.get('/auth/dev?login=dev_mod');
    check(/вилогінив/.test(decodeURIComponent(back.headers.get('location') || '')), 'знову увійти з нього не можна', back.headers.get('location'));
    await st.post('/api/mods/dev_mod/devices', { action: 'unrevoke' });
    await m2.get('/auth/dev?login=dev_mod');
    check((await m2.get('/api/state')).ok, 'після «Дозволити» вхід знову працює');
  }
  // 📒 шпаргалка й ⏰ нагадування
  {
    const pv = live('/private/events?key=' + KEY);
    await pv.wait('feed', 4000);
    await mod.post('/api/cheat', { game: '', text: 'Бос 3: бити у спину' });
    const ch = await pv.wait('cheat', 3000, d => d.text);
    check(ch && /у спину/.test(ch.text) && ch.by === 'test_mod', '📒 шпаргалка модерів — у вікні «Тільки для тебе»', JSON.stringify(ch));
    const r = await (await mod.post('/api/reminders', { text: 'Попий води', mins: 30, every: 60 })).json();
    check(r.ok && r.list.length === 1 && r.list[0].every === 60, '⏰ нагадування додано');
    const t = await (await mod.post('/api/reminders', { text: 'Розіграш', time: '21:00' })).json();
    const at = new Date(t.list.find(x => x.text === 'Розіграш').at);
    check(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hour12: false }).format(at) === '21:00' && at > Date.now(), '«о 21:00» рахується за Києвом');
    const m3 = client(); await m3.get('/auth/dev?login=other_mod');
    await st.post('/api/mods/other_mod/perms', { sections: ['voice'] });
    check((await m3.post('/api/reminders', { del: r.list[0].id })).status === 403, 'чуже нагадування модер без «Основного» не прибере');
    check((await (await st.post('/api/reminders', { del: r.list[0].id })).json()).list.length === 1, 'стрімер може прибрати будь-яке');
    pv.ws.close();
  }
  // 🗒 журнал сповіщень: пише й без підписки на пуші, кожен бачить лише свої
  {
    await mod.post('/api/modchat', { text: 'журнал перевірка' }); await sleep(300);
    const sl = (await (await st.get('/api/notelog')).json()).items || [];
    const ml = (await (await mod.get('/api/notelog')).json()).items || [];
    check(sl.some(x => x.cat === 'chat' && x.body === 'журнал перевірка'), '🗒 стрімер бачить у журналі повідомлення модера без підписки на пуші', JSON.stringify(sl).slice(0, 300));
    check(!ml.some(x => x.body === 'журнал перевірка'), '🗒 автору своє повідомлення в журнал не пишеться');
    await st.post('/api/notelog/clear', {});
    check(!((await (await st.get('/api/notelog')).json()).items || []).length, '🗒 «Очистити» стирає журнал');
    await sleep(700);   // чат модерів: не частіше ніж раз на 0,6 с
  }
  // 🎮 Discord
  {
    check((await st.post('/api/discord', { hook: 'https://example.com/hook' })).status === 400, 'не-Discord посилання не приймається');
    const H = 'https://discord.com/api/webhooks/123456789012/abcdefghijklmnopqrstuvwxyzABCDEF';
    const r = await (await st.post('/api/discord', { hook: H, modchat: true, alarms: true })).json();
    check(r.ok && r.discord.on && !JSON.stringify(r).includes('abcdefghijklmnop'), '🎮 Discord підключено, вебхук у відповідь не віддається');
    const s = await (await mod.get('/api/state')).json();
    check(!JSON.stringify(s).includes('abcdefghijklmnop'), 'модери не бачать вебхук');
    await mod.post('/api/modchat', { text: 'привіт у діскорд' }); await sleep(500);
    check(/DISCORD POST привіт у діскорд test_mod/.test(calls()), 'чат модерів дублюється в Discord');
    await st.post('/api/discord', { backupNow: true }); await sleep(300);
    check(/DISCORD file ModDrop-backup-/.test(calls()), 'резервна копія йде в Discord файлом');
    const bad = await st.post('/api/discord', { hook: 'https://discord.com/api/webhooks/000000000000/abcdefghijklmnopqrstuvwxyzABCDEF' });
    check(bad.status === 400 && /видалено/.test((await bad.json()).error), 'видалений вебхук — зрозуміла помилка');
  }
  // 🧩 свій вигляд панелі
  {
    await mod.post('/api/me/layout', { layout: { qb: { order: ['clipBtn', 'panicBtn'], hide: ['rpBtn', '<script>'] }, tabs: { order: [], hide: ['article'] } } });
    const me = await (await mod.get('/api/me')).json();
    check(me.layout && me.layout.qb.order[0] === 'clipBtn' && me.layout.qb.hide.includes('rpBtn') && !me.layout.qb.hide.some(x => /</.test(x)) && me.layout.tabs.hide[0] === 'article', '🧩 вигляд панелі модера зберігається (і чиститься)');
    const sme = await (await st.get('/api/me')).json();
    check(!sme.layout, 'у стрімера свій, окремий вигляд');
  }
  // 💬 пояснення покарання, 🤝 чорний список (налаштування)
  {
    await st.post('/api/mods/test_mod/perms', { sections: ['voice', 'scene', 'tg', 'duels', 'bot', 'log'] });
    check((await mod.post('/api/tchat/punish', { on: true })).status === 403, 'пояснення покарання вмикає лише той, кому відкрито «Основне»');
    await st.post('/api/mods/test_mod/perms', { sections: ALLSEC });
    const r = await (await st.post('/api/tchat/punish', { on: true, how: 'chat', tpl: 'Тобі {act}: {reason}' })).json();
    check(r.ok && r.punish.on && r.punish.how === 'chat', '💬 пояснення покарання увімкнено');
    const t = await (await mod.get('/api/tchat')).json();
    check(Array.isArray(t.sharedBans) && t.punish && t.punish.tpl === 'Тобі {act}: {reason}', 'чат отримує чорний список партнерів і налаштування');
    check((await fetch(BASE + '/coop/bans', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Coop-Token': 'x'.repeat(30) }, body: '{"bans":[{"login":"evil"}]}' })).status === 401, '🤝 чужий бан-лист без ключа партнера не приймається');
  }

  // ═════ 💛 Monobank ═════
  {
    const c = await (await st.post('/api/mono/connect', { token: 'uTestTokenAbcdef1234567890xyz' })).json();
    check(c.ok && c.jars[0].title === 'На дрон' && c.jars[0].balance === 12500, 'банку знайдено за токеном');
    const s = await (await st.post('/api/mono/settings', { jar: c.jars[0], label: 'На дрон для 47-ї' })).json();
    check(s.mono.enabled && s.mono.goal === 50000 && !JSON.stringify(s).includes('uTestToken'), 'банку підключено; токен у панель не віддається');
    const bar = await ov.wait('monobar', 3000, d => d && d.title === 'На дрон для 47-ї');
    check(bar && bar.goal === 50000, 'шкала збору на оверлеї');
    await st.post('/api/mono/test', {});
    const al = await ov.wait('alert', 3000, d => d.kind === 'mono');
    check(al && al.amount === 100 && al.name, 'тестовий донат — рушник на оверлеї');
    const st2 = await (await st.get('/api/state')).json();
    check(!JSON.stringify(st2).includes('uTestToken') && !JSON.stringify(await (await mod.get('/api/state')).json()).includes('uTestToken'), 'токен Monobank ніде не світиться');
  }

  // ═════ 🛡 перевірка вмісту файлу ═════
  {
    const fd = new FormData(); fd.append('type', 'image'); fd.append('file', new Blob([Buffer.concat([Buffer.from('MZ\x90\x00'), Buffer.alloc(200)])], { type: 'image/png' }), 'cat.png');
    const r = await st.form('/api/show', fd), j = await r.json();
    check(r.status === 400 && /програма/.test(j.error || ''), '.exe, перейменований на .png, не пропускається', JSON.stringify(j));
    const fd2 = new FormData(); fd2.append('type', 'image'); fd2.append('file', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')], { type: 'image/png' }), 'ok.png');
    check((await (await st.form('/api/show', fd2)).json()).ok, 'справжня картинка проходить');
  }

  // ═════ 🤖 свої команди й таймери ═════
  {
    const bad = await st.post('/api/bot', { cmds: [{ name: '!sr', text: 'x' }] });
    check(bad.status === 400, 'назву службової команди (!sr) зайняти не можна');
    const r = await (await st.post('/api/bot', { cmds: [{ name: '!пк', aliases: ['pc'], text: 'Мій ПК: RTX ({count})', who: 'all', cd: 0 }], timers: [{ text: 'Підписуйтесь на Telegram', every: 15, lines: 3 }] })).json();
    check(r.ok && r.bot.cmds[0].name === 'пк' && r.bot.cmds[0].aliases[0] === 'pc' && r.bot.timers.length === 1 && r.bot.timers[0].every === 15, 'команду й таймер збережено');
    say('cmdfan', '!pc'); await sleep(700);
    const s = await (await st.get('/api/state')).json();
    check(s.bot.cmds[0].uses === 1, 'команда спрацювала з чату (через синонім)');
    say('test_mod', '!команда додати !дс Наш Discord', 'moderator/1'); await sleep(700);
    const s2 = await (await st.get('/api/state')).json();
    check(s2.bot.cmds.some(c => c.name === 'дс' && c.text === 'Наш Discord'), 'модер додав команду просто з чату');
    say('randomguy', '!команда видалити !дс'); await sleep(500);
    check((await (await st.get('/api/state')).json()).bot.cmds.some(c => c.name === 'дс'), 'глядач команди не видаляє');
  }

  // ═════ 🔗 посилання від нового акаунта ═════
  {
    await st.post('/api/bot', { young: { on: true, days: 7 } });
    say('freshspam', 'заходь за скінами http://free-skins.xyz/x');
    const y = await pl.wait('tchat', 4000, d => d && d.young && d.young.login === 'freshspam');
    check(y && y.young.days <= 1, 'посилання від акаунта віком 1 день — тривога модерам');
    say('freshspam2', 'мій канал twitch.tv/freshspam2'); await sleep(1200);
    check(!pl.evs.some(e => e.e === 'tchat' && e.d && e.d.young && e.d.young.login === 'freshspam2'), 'посилання на Twitch не чіпаємо');
    const a = await (await st.post('/api/tchat/young', { login: 'freshspam', action: 'allow' })).json();
    check(a.allowed, '«свій» — більше не перевіряємо');
  }

  // ═════ 🏁 перегони соняшників ═════
  {
    for (const l of ['racer1', 'racer2', 'racer3']) await st.post('/api/seeds/give', { login: l, n: 100 });
    const r = await (await st.post('/api/race', { action: 'start' })).json();
    check(r.ok && r.race.live && r.race.live.phase === 'bet', 'ставки відкрито');
    check(!!(await ov.wait('race', 3000, d => d && d.phase === 'bet')), 'перегони на оверлеї');
    say('racer1', '!ставка 1 50'); say('racer2', '!ставка 2 50'); say('racer3', '!ставка 3 все'); say('racer9x', '!ставка 2 10');
    await sleep(900);
    const s = await (await st.get('/api/state')).json();
    check(s.race.live.bettors === 3 && s.race.live.pots[0] === 50 && s.race.live.pots[2] === 100, 'ставки прийнято («все» — усе, що є; без насінинок — ні)');
    await st.post('/api/race', { action: 'go' });
    const done = await ov.wait('race', 20000, d => d && d.phase === 'done' && d.result);
    check(done && done.result.pool === 200, 'забіг відбувся, банк 200');
    const s2 = await (await st.get('/api/state')).json(), bal = l => (s2.seeds.top.find(x => x.login === l) || { n: 0 }).n;
    const total = bal('racer1') + bal('racer2') + bal('racer3');
    check(total === 300 - 200 + (done.result.winners ? 200 : 0) || Math.abs(total - (done.result.winners ? 300 : 100)) <= 2, 'переможці забрали весь банк', JSON.stringify(done.result));
    await sleep(9500);
    await st.post('/api/seeds/give', { login: 'racer9', n: 30 });
    await st.post('/api/race', { action: 'start' }); say('racer9', '!ставка 4 30'); await sleep(700);
    await st.post('/api/race', { action: 'stop' }); await sleep(300);
    const s3 = await (await st.get('/api/state')).json();
    check((s3.seeds.top.find(x => x.login === 'racer9') || {}).n === 30 && !s3.race.live, 'скасування повертає ставки');
  }

  // ═════ 🗺 мапа глядачів ═════
  {
    say('lviv_guy', '!місто Львів');
    const g = await ov.wait('geo', 3000, d => d && d.show && d.hl && d.hl.city === 'Львів');
    check(g && g.cities.some(c => c.city === 'Львів' && c.n === 1), 'Львів на мапі');
    say('kyiv_girl', '!місто киев'); say('abroad1', '!місто Варшава'); await sleep(800);
    const s = await (await st.get('/api/state')).json();
    check(s.geo.people === 3 && s.geo.cities.some(c => c.city === 'Київ') && s.geo.abroad.some(a => a.flag), 'Київ (навіть написаний «киев») і закордон з прапорцем');
    const r = await (await st.post('/api/geo', { action: 'reset' })).json();
    check(r.geo.people === 0, 'мапу обнулено');
  }

  // ═════ ❌⭕ хрестики-нулики ═════
  {
    await st.post('/api/ttt', { action: 'settings', secs: 10 });
    const r = await (await st.post('/api/ttt', { action: 'start' })).json();
    check(r.ok && r.ttt.live.turn === 'chat', 'гра почалась, хід чату');
    say('tttA', '5'); say('tttB', '5'); say('tttC', '1');
    const v = await ov.wait('ttt', 3000, d => d && d.votes && d.votes[4] === 2);
    check(!!v, 'голоси чату видно на оверлеї');
    const m = await ov.wait('ttt', 14000, d => d && d.turn === 'streamer');
    check(m && m.board[4] === 'x', 'чат сходив у центр (більшість голосів)');
    await st.post('/api/mods/test_mod/perms', { sections: ['main'] });
    check((await mod.post('/api/ttt', { action: 'move', cell: 0 })).status === 400, 'за стрімера модер без «Ігор» не ходить');
    await st.post('/api/mods/test_mod/perms', { sections: ALLSEC });
    const mv = await (await st.post('/api/ttt', { action: 'move', cell: 0 })).json();
    check(mv.ok && mv.ttt.live.board[0] === 'o' && mv.ttt.live.turn === 'chat', 'стрімер сходив кнопкою');
    await st.post('/api/ttt', { action: 'stop' });
  }

  // ═════ 🎙 голосові в чаті модерів ═════
  {
    const fd = new FormData();
    fd.append('audio', new Blob([Buffer.concat([Buffer.from('1a45dfa39f4286810142f7810142f2810442f381084282847765626d', 'hex'), Buffer.alloc(800)])], { type: 'audio/webm' }), 'voice'); fd.append('dur', '4');
    const r = await (await mod.form('/api/modchat/voice', fd)).json();
    check(r.ok, 'голосове надіслано', JSON.stringify(r));
    await sleep(500);
    check(pl.evs.some(e => /\/media\/vm-/.test(JSON.stringify(e.d || ''))), 'голосове прийшло в чат модерів');
    const fd2 = new FormData(); fd2.append('audio', new Blob([Buffer.from('MZ' + 'x'.repeat(300))], { type: 'audio/webm' }), 'voice');
    await sleep(1600);
    check((await mod.form('/api/modchat/voice', fd2)).status === 400, 'програма під виглядом голосового — ні');
  }

  // ═════ 🍩 Donatello ═════
  {
    const DF = path.join(os.tmpdir(), 'md-test-dnt.json'); try { fs.unlinkSync(DF); } catch {}
    check((await st.post('/api/dnt', { token: 'bad-token-0000000000' })).status === 400, 'чужий токен — зрозуміла помилка');
    const r = await (await st.post('/api/dnt', { token: 'https://donatello.to/widget/abc/token/goodToken1234567890abcd' })).json();
    check(r.ok && r.dnt.hasToken && r.dnt.nick === 'Mi_Miracle' && !JSON.stringify(r).includes('goodToken'), 'Donatello підключено (токен узято з посилання віджета й не показано)');
    fs.writeFileSync(DF, JSON.stringify([{ pubId: 'd2', clientName: 'Олена', message: 'На каву!', amount: 75, currency: 'UAH', isPublished: true }, { pubId: 'd1', clientName: 'Старий', message: 'давно', amount: 10, currency: 'UAH' }]));
    await st.post('/api/dnt', { poll: true, label: 'На пончики', goal: 1000 });
    const al = await ov.wait('alert', 4000, d => d.kind === 'dnt');
    check(al && al.amount === 75 && al.name === 'Олена', 'новий донат — алерт на оверлеї (старий не повторюється)');
    const s = await (await st.get('/api/state')).json(), ms = await (await mod.get('/api/state')).json();
    check(s.dnt.raised === 75 && !JSON.stringify(s).includes('goodToken') && ms.dnt === null, 'шкала збору росте; токен і донати не видно модерам');
    await st.post('/api/dnt', { forget: true }); try { fs.unlinkSync(DF); } catch {}
  }

  // ═════ 🎵 замовлення музики ═════
  {
    check((await st.post('/api/sr', { action: 'add', q: 'Stefania' })).status === 400, 'поки вимкнено — не додається');
    await st.post('/api/sr', { action: 'settings', enabled: true, cost: 0, voteSkip: 2 });
    const a = await (await st.post('/api/sr', { action: 'add', q: 'Stefania' })).json();
    check(a.ok && a.sr.cur && a.sr.cur.vid === 'aaaaaaaaaa1' && a.sr.cur.dur === 195, 'знайдено на YouTube і одразу грає');
    say('songfan', '!sr https://youtu.be/bbbbbbbbbb2'); await sleep(1000);
    let s = await (await st.get('/api/sr')).json();
    check(s.queue.length === 1 && s.queue[0].by.login === 'songfan', 'замовлення з чату за посиланням стало в чергу');
    say('rufan', '!sr русская песня'); say('rainfan', '!sr дощ'); await sleep(1000);
    s = await (await st.get('/api/sr')).json();
    check(s.queue.length === 1, 'російське й задовге (10 год) не беремо');
    const srch = await (await st.get('/api/sr/search?q=' + encodeURIComponent('океан'))).json();
    check(srch.results.length === 2 && srch.results[0].dur > 0, 'пошук у панелі');
    const player = live('/music/events?key=' + KEY);
    const p0 = await player.wait('sr', 4000, d => d && d.cur);
    check(p0 && p0.cur.vid === 'aaaaaaaaaa1', 'плеєр для OBS отримав трек');
    check((await fetch(BASE + '/music/progress?key=wrong', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status >= 400, 'плеєр без ключа нічого не змінює');
    await fetch(BASE + '/music/progress?key=' + KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p0.cur.id, state: 'ended', t: 195, d: 195 }) });
    const p1 = await player.wait('sr', 4000, d => d && d.cur && d.cur.vid === 'bbbbbbbbbb2');
    check(!!p1, 'трек скінчився — плеєр перейшов до наступного');
    say('v1', '!skip'); say('v2', '!skip'); await sleep(800);
    s = await (await st.get('/api/sr')).json();
    check(!s.cur && s.history[0].vid === 'bbbbbbbbbb2' && s.history[0].skipped, 'чат проголосував за пропуск (2 голоси)');
    await st.post('/api/sr', { action: 'add', q: 'aaaaaaaaaa1' });
    s = await (await st.get('/api/sr')).json();
    const b = await (await st.post('/api/sr', { action: 'block', id: s.cur.id, ban: true })).json();
    check(b.ok && b.sr.block.includes('aaaaaaaaaa1') && !b.sr.cur, 'трек заборонено й пропущено');
    say('songfan2', '!sr aaaaaaaaaa1'); await sleep(900);
    check(!(await (await st.get('/api/sr')).json()).queue.length, 'заборонений трек з чату не береться');
    check((await (await mod.get('/api/state')).json()).sr.enabled, 'модер бачить вкладку музики');
    try { player.ws.close(); } catch {}
  }

  // ═════ 🖥 запуск програми ═════
  {
    const a = await (await st.get('/api/app')).json();
    check(typeof a.win === 'boolean' && typeof a.appWindow === 'boolean', 'налаштування запуску читаються');
    check((await mod.get('/api/app')).status === 403, 'модерам — ні');
    const t = await (await fetch(BASE + '/thanks.json')).json();
    check(t.url === 'https://donatello.to/Mi_Miracle', 'кнопка «Подякувати» веде на сторінку Donatello');
  }

  // ═════ 🤖 бот v2: налаштування команд, скрипти, тригери ═════
  {
    const r = await (await st.post('/api/bot', { cmds: [
      { name: 'обійми', text: '{user} обіймає {target}', who: 'all', cd: 0 },
      { name: 'бонус', text: '', script: 'const n = 7; seeds.add(user.login, n); store.n = (store.n || 0) + 1; return `🎁 ${user.name} +${n} (${store.n})`;', cd: 0, ucd: 3600 },
      { name: 'кава', text: 'Кава для {user} ☕', cost: 15, cd: 0 },
      { name: 'привітання', text: 'Привіт, {user}!', kw: ['добрий вечір'], cd: 0 },
      { name: 'вибір', text: '{pick:так|ні} {args}', cd: 0 },
    ] })).json();
    check(r.ok && r.canScript && r.bot.cmds.length === 5 && r.bot.cmds[1].script.includes('seeds.add'), 'команди з налаштуваннями й скриптом збережено (стрімер на своєму ПК)');
    const t1 = await (await st.post('/api/bot/test', { name: 'обійми', arg: '@Олена' })).json();
    check(t1.out[0] === 'mi_miracle обіймає Олена', '🧪 перевірка в панелі: {user} і {target}', JSON.stringify(t1));
    const t2 = await (await st.post('/api/bot/test', { name: 'вибір', arg: 'йти спати?' })).json();
    check(/^(так|ні) йти спати\?$/.test(t2.out[0]), '{pick:…} і {args}');
    check((await st.post('/api/bot', { cmds: [{ name: 'зламана', script: 'return (' }] })).status === 400, 'скрипт з помилкою не зберігається');
    const loop = await (await st.post('/api/bot', { cmds: [...r.bot.cmds, { name: 'цикл', script: 'while (true) {}' }] })).json();
    const t3 = await (await st.post('/api/bot/test', { name: 'цикл' })).json();
    check(t3.err && /timed out|час/i.test(t3.err), 'нескінченний цикл у скрипті зупиняється (0,15 с)', JSON.stringify(t3));
    const t4 = await (await st.post('/api/bot/test', { name: 'бонус' })).json();
    check(/\+7 \(1\)/.test(t4.out[0]), 'скрипт: сховище й насінинки (у перевірці — без нарахування)');
    say('bonusguy', '!бонус'); await sleep(700); say('bonusguy', '!бонус'); await sleep(700);
    let s1 = await (await st.get('/api/state')).json();
    check((s1.seeds.top.find(x => x.login === 'bonusguy') || {}).n === 7, 'скрипт з чату нарахував насінинки; пауза для глядача не дала вдруге');
    await st.post('/api/seeds/give', { login: 'coffee', n: 20 });
    say('coffee', '!кава'); await sleep(700); say('coffee2', '!кава'); await sleep(700);
    s1 = await (await st.get('/api/state')).json();
    check((s1.seeds.top.find(x => x.login === 'coffee') || {}).n === 5 && s1.bot.cmds.find(c => c.name === 'кава').uses === 1, 'платна команда: списала 15, без насінинок не спрацювала');
    say('greeter', 'усім добрий вечір!'); await sleep(700);
    check((await (await st.get('/api/state')).json()).bot.cmds.find(c => c.name === 'привітання').uses === 1, 'слово-тригер без «!»');
    // модер з панелі не може змінити скрипт
    const cmdsNow = (await (await st.get('/api/state')).json()).bot.cmds;
    const m1 = await (await mod.post('/api/bot', { cmds: cmdsNow.map(c => (c.name === 'бонус' ? { ...c, script: 'return 1' } : c)) })).json();
    check(m1.error || (m1.bot && m1.bot.cmds.find(c => c.name === 'бонус').script.includes('seeds.add')), 'модер не змінює скрипт');
    say('test_mod', '!команда кулдаун !обійми 42', 'moderator/1'); await sleep(600);
    check((await (await st.get('/api/state')).json()).bot.cmds.find(c => c.name === 'обійми').cd === 42, '!команда кулдаун з чату');
  }

  // ═════ 🤖 бот v3: змінні, скрипт-файли, лічильники, цитати, події, насінинки, журнал, окремий акаунт ═════
  {
    const said = () => calls().split('\n').filter(l => l.startsWith('SAY ')).join('\n');
    const bal = async l => +(await (await st.post('/api/bot/test', { name: 'бал', arg: l })).json()).out[0];
    const prev = (await (await st.get('/api/state')).json()).bot.cmds;
    // змінні: лічильник у перевірці не змінюється, математика, великі літери; глядач не може «вставити» змінну
    let r = await (await st.post('/api/bot', { cmds: [...prev, { name: 'змінні', text: '{counter:тест+2} {counter:тест} {math:2*(3+4)} {upper:ок} {weekday}', cd: 0 }, { name: 'смерть', text: 'Смертей {counter:смерті+1}', who: 'mods', cd: 0 }, { name: 'фол', text: '{target}: {followage:{target}} · {followers}', cd: 0 }, { name: 'бал', text: '{seeds:{1}}', who: 'owner', cd: 0 }] })).json();
    check(r.ok, 'команди зі змінними збережено', JSON.stringify(r).slice(0, 200));
    const v1 = await (await st.post('/api/bot/test', { name: 'змінні' })).json();
    check(/^2 0 14 ОК \S+/.test(v1.out[0]), '{counter:…+2} у перевірці не зберігається, {math}, {upper}, {weekday}', JSON.stringify(v1));
    const v2 = await (await st.post('/api/bot/test', { name: 'обійми', arg: '{counter:тест=99}' })).json();
    check(v2.out[0].includes('(counter:тест=99)') && !(await (await st.get('/api/state')).json()).bot.counters['тест'], 'змінна від глядача не спрацьовує (лише текст)', JSON.stringify(v2));
    const v3 = await (await st.post('/api/bot/test', { name: 'фол', arg: '@Olena' })).json();
    check(/^Olena: 1 р\. 1 міс\. · 42$/.test(v3.out[0]), '{followage:{target}} і {followers}', JSON.stringify(v3));
    say('test_mod', '!смерть', 'moderator/1'); await sleep(500); say('test_mod', '!смерть', 'moderator/1'); await sleep(600);
    say('viewer1', '!смерть'); await sleep(500);
    check((await (await st.get('/api/state')).json()).bot.counters['смерті'] === 2, '{counter:смерті+1} з чату рахує (і лише модерам)');
    check(/SAY 123 Смертей 2/.test(said()), 'бот написав у чат від стрімера', said().slice(-300));

    // 📎 скрипт-файл: завантаження, підхоплення змін у файлі, помилка в синтаксисі
    const up = await (await st.post('/api/bot/script-file', { file: 'кубик.js', content: 'return "🎲 " + random(7, 7);' })).json();
    check(up.ok && up.file === 'кубик.js' && fs.existsSync(path.join(DATA, 'scripts', 'кубик.js')), '📎 скрипт-файл лягає в data/scripts');
    check((await st.post('/api/bot/script-file', { file: 'зле.js', content: 'return (' })).status === 400, 'файл з помилкою не приймається');
    check((await mod.post('/api/bot/script-file', { file: 'x.js', content: 'return 1' })).status === 403, 'модер скрипт-файл не додає');
    const cur = (await (await st.get('/api/state')).json()).bot.cmds;
    r = await (await st.post('/api/bot', { cmds: [...cur, { name: 'кубик2', file: 'кубик.js', cd: 0 }] })).json();
    const k2 = r.bot.cmds.find(c => c.name === 'кубик2');
    check(k2 && k2.file === 'кубик.js' && k2.fileCode.includes('random(7, 7)'), 'команда з файлом збережена, код видно в панелі');
    check((await (await st.post('/api/bot/test', { name: 'кубик2' })).json()).out[0] === '🎲 7', 'команда відповідає зі скрипт-файлу');
    await sleep(30); fs.writeFileSync(path.join(DATA, 'scripts', 'кубик.js'), 'return "змінено у файлі, " + user.name;');
    check((await (await st.post('/api/bot/test', { name: 'кубик2' })).json()).out[0] === 'змінено у файлі, mi_miracle', 'зміни у файлі підхоплюються без перезапуску');

    // 💬 цитати
    say('viewer2', '!цитата додати Глядач не може'); await sleep(500);
    check(!(await (await st.get('/api/state')).json()).bot.quotes.count, 'глядач не додає цитату (за замовчуванням — модери)');
    say('test_mod', '!цитата додати Я не помру від цього боса', 'moderator/1'); await sleep(600);
    const q1 = (await (await st.get('/api/state')).json()).bot.quotes;
    check(q1.count === 1 && q1.list[0].n === 1 && q1.list[0].text === 'Я не помру від цього боса', 'модер додав цитату з чату');
    await st.post('/api/quotes', { add: 'Друга цитата' });
    say('test_mod', '!цитата 1', 'moderator/1'); await sleep(600);
    check(/SAY 123 💬 #1: «Я не помру від цього боса»/.test(said()), '!цитата 1 — бот пише цитату');
    say('test_mod', '!цитата знайти друга', 'moderator/1'); await sleep(600);
    check(/«Друга цитата»/.test(said()), '!цитата знайти');
    // 📋 вбудовані команди: у списку всі, кожну можна вимкнути
    const bi = (await (await st.get('/api/state')).json()).bot.builtin;
    check(bi.length >= 25 && bi.some(b => b.k === 'pet' && b.names.includes('обійми')) && bi.some(b => b.k === 'drop'), '📋 усі вбудовані команди в списку');
    await st.post('/api/bot', { builtin: { k: 'quote', on: false } });
    const sb = (said().match(/SAY/g) || []).length;
    say('test_mod', '!цитата 1', 'moderator/1'); await sleep(600);
    check((said().match(/SAY/g) || []).length === sb && !(await (await st.get('/api/state')).json()).bot.builtin.find(b => b.k === 'quote').on, 'вимкнена вбудована команда мовчить');
    await st.post('/api/bot', { builtin: { k: 'quote', on: true } });
    say('test_mod', '!команди', 'moderator/1'); await sleep(600);
    check(/SAY 123 🤖 Команди: .*!цитата/.test(said()), '!команди показує й вбудовані', said().split('\n').filter(l => l.includes('Команди:')).pop());

    // 🎉 події й 🌻 нарахування
    await st.post('/dev/live', { live: true, viewers: 17, game: 'Hades' });
    r = await (await st.post('/api/bot', { ev: { first: { on: true, text: 'Привіт, {user}! +{reward}' }, newbie: { on: true, text: 'Вперше тут, {user}!' }, sub: { on: true, text: 'Дякую {user} за {months} міс. (+{reward})' }, bits: { on: true, text: '{user}: {amount} бітсів', min: 50 }, raid: { on: true, text: 'Рейд {user} на {amount}', so: true }, gift: { on: true } } })).json();
    check(r.bot.ev.first.on && r.bot.ev.raid.so && r.bot.ev.bits.min === 50, 'події бота збережено');
    const sv = await (await st.post('/api/seeds/settings', { enabled: true, earn: { perMsg: 1, msgGap: 5, perFirst: 3, perSub: 50, perGift: 10, perBits: 10, perRaid: 20, every: 1, whom: 'all', subMult: 2 }, perMin: 2 })).json();
    check(sv.seeds.earn.perSub === 50 && sv.seeds.earn.whom === 'all' && sv.seeds.earn.subMult === 2, 'налаштування нарахувань збережено');
    say('newface', 'всім привіт'); await sleep(700);
    check(/SAY 123 Привіт, newface! \+3/.test(said()) && await bal('newface') >= 4, 'перше повідомлення за стрім: привітання й бонус (+3, +1 за повідомлення)', said().slice(-200));
    say('newface', 'ще раз'); await sleep(500);
    check(await bal('newface') === 4, 'за повідомлення — не частіше, ніж раз на 5 с');
    const n0 = (said().match(/SAY/g) || []).length;
    ircSock.write(`@badges=;display-name=Newbie;first-msg=1;id=fm1;tmi-sent-ts=${Date.now()};user-id=777 :newbie!newbie@newbie.tmi.twitch.tv PRIVMSG #mi_miracle :я вперше\r\n`); await sleep(3300);
    check(/SAY 123 Вперше тут, Newbie!/.test(said()), 'новачок на каналі — окреме привітання');
    ircSock.write(`@badges=subscriber/1;display-name=SubFan;login=subfan;msg-id=resub;msg-param-cumulative-months=7;user-id=301;system-msg=SubFan\\ssubscribed;tmi-sent-ts=${Date.now()} :tmi.twitch.tv USERNOTICE #mi_miracle :люблю\r\n`); await sleep(700);
    check(/SAY 123 Дякую SubFan за 7 міс\. \(\+50\)/.test(said()) && await bal('subfan') === 50, 'підписка (USERNOTICE): подяка й +50', said().slice(-200));
    ircSock.write(`@badges=;display-name=Gifter;login=gifter;msg-id=submysterygift;msg-param-mass-gift-count=3;user-id=302;tmi-sent-ts=${Date.now()} :tmi.twitch.tv USERNOTICE #mi_miracle\r\n`);
    for (let i = 0; i < 3; i++) ircSock.write(`@badges=;display-name=Gifter;login=gifter;msg-id=subgift;msg-param-community-gift-id=777;msg-param-recipient-user-name=r${i};user-id=302;tmi-sent-ts=${Date.now()} :tmi.twitch.tv USERNOTICE #mi_miracle\r\n`);
    await sleep(800);
    check(await bal('gifter') === 30 && (said().match(/Gifter дарує 3 підп/g) || []).length === 1, 'подарунок на 3 підписки: одна подяка, +10 за кожну');
    ircSock.write(`@badges=;bits=100;display-name=Cheery;id=b1;tmi-sent-ts=${Date.now()};user-id=303 :cheery!cheery@cheery.tmi.twitch.tv PRIVMSG #mi_miracle :cheer100 тримай\r\n`); await sleep(700);
    ircSock.write(`@badges=;bits=10;display-name=Tiny;id=b2;tmi-sent-ts=${Date.now()};user-id=304 :tiny!tiny@tiny.tmi.twitch.tv PRIVMSG #mi_miracle :cheer10\r\n`); await sleep(700);
    check(/SAY 123 Cheery: 100 бітсів/.test(said()) && !/Tiny: 10 бітсів/.test(said()) && await bal('cheery') >= 10, 'бітси: подяка від 50, +10 за 100 бітсів');
    ircSock.write(`@badges=;display-name=Raider;login=raider;msg-id=raid;msg-param-login=raider;msg-param-displayName=Raider;msg-param-viewerCount=25;user-id=305;tmi-sent-ts=${Date.now()} :tmi.twitch.tv USERNOTICE #mi_miracle\r\n`); await sleep(900);
    check(/SAY 123 Рейд Raider на 25/.test(said()) && /SO .*to_broadcaster_id=305/.test(calls()) && await bal('raider') === 20, 'рейд: подяка, shoutout і +20 рейдеру');
    // за перегляд: глядачі зі списку Twitch теж отримують (quietguy нічого не писав), підписнику — ×2
    say('subfan', 'я тут', 'subscriber/7'); await sleep(600);
    const q0 = await bal('quietguy'), sf0 = await bal('subfan');
    await st.post('/api/seeds/settings', { earn: { every: 1, perFollow: 5 } });
    for (let i = 0; i < 80 && (await bal('quietguy')) === q0; i++) await sleep(500);
    const qd = (await bal('quietguy')) - q0, sd = (await bal('subfan')) - sf0;
    check(qd >= 2 && qd % 2 === 0, 'за перегляд: +2 навіть тим, хто мовчить (список глядачів Twitch)', `${qd}`);
    check(sd === 2 * qd, 'підписнику за перегляд — ×2', `${sd} / ${qd}`);
    // фоловер через події Twitch: +5 один раз
    check((await (await st.get('/api/state')).json()).bot.evNeed === true, 'насінинки за фоловінг вмикають події Twitch');
    await sleep(1200);
    for (let i = 0; i < 2; i++) { await fetch('http://127.0.0.1:' + (process.env.MOCK_EVS_PORT || 9911), { method: 'POST', body: JSON.stringify({ type: 'channel.follow', event: { user_login: 'folfan', user_name: 'FolFan', user_id: '306' } }) }).catch(() => {}); await sleep(500); }
    check(await bal('folfan') === 5, 'фоловер: +5 і лише один раз', String(await bal('folfan')) + ' evOn=' + (await (await st.get('/api/state')).json()).bot.evOn + ' ' + calls().split('\n').filter(l => /^EVS/.test(l)).slice(-3).join(' | '));

    // 📜 журнал
    const lg = await (await st.get('/api/bot/log')).json();
    check(lg.rows.some(x => x.k === 'cmd' && x.name === 'смерть') && lg.rows.some(x => x.k === 'ev' && x.name === 'sub') && lg.rows.some(x => x.k === 'quote') && lg.top.some(x => x.name === 'смерть' && x.uses === 2), '📜 журнал: команди, події, цитати й підсумки');
    await st.post('/api/mods/test_mod/perms', { sections: ['main'] });
    check((await mod.get('/api/bot/log')).status === 403, 'модер без розділу «Бот» журнал бота не бачить');
    await st.post('/api/mods/test_mod/perms', { sections: ALLSEC });

    // 🤖 окремий акаунт бота (вхід через Twitch іншим акаунтом)
    const TW = path.join(os.tmpdir(), 'md-test-twlogin.txt');
    const a1 = await st.get('/auth/login?bot=1'), loc = a1.headers.get('location') || '';
    check(/scope=user%3Awrite%3Achat/.test(loc) && /force_verify=true/.test(loc), 'підключення бота просить лише дозволи для чату');
    const SCF = path.join(os.tmpdir(), 'md-test-scopes.txt');
    fs.writeFileSync(TW, 'mimibot'); fs.writeFileSync(SCF, 'user:write:chat user:manage:whispers moderator:manage:announcements');
    const cb = await st.get('/auth/callback?code=c1&state=' + new URL(loc).searchParams.get('state'));
    fs.unlinkSync(TW); fs.unlinkSync(SCF);
    const s3 = (await (await st.get('/api/state')).json());
    check(/msg=/.test(cb.headers.get('location') || '') && s3.bot.acc && s3.bot.acc.login === 'mimibot' && s3.bot.acc.on && (await st.get('/api/bot/log')).status === 200, '🤖 акаунт бота підключено, стрімер лишився в панелі', (cb.headers.get('location') || '') + ' ' + JSON.stringify(s3.bot.acc));
    say('test_mod', '!цитата 2', 'moderator/1'); await sleep(700);
    check(/SAY 456 💬 #2/.test(said()), 'тепер відповідає акаунт бота (інший sender_id)', said().slice(-200));
    ircSock.write(`@badges=;display-name=mimibot;id=bb1;tmi-sent-ts=${Date.now()};user-id=456 :mimibot!mimibot@mimibot.tmi.twitch.tv PRIVMSG #mi_miracle :!смерть\r\n`); await sleep(500);
    check((await (await st.get('/api/state')).json()).bot.counters['смерті'] === 2, 'повідомлення самого бота не запускають команд');
    await st.post('/api/bot/acc', { use: false });
    say('test_mod', '!цитата 1', 'moderator/1'); await sleep(700);
    check(/SAY 123 💬 #1[^\n]*$/.test(said()), 'вимкнув бота — знову пише стрімер');
    await st.post('/api/bot/acc', { forget: true });
    check(!(await (await st.get('/api/state')).json()).bot.acc, 'акаунт бота відв\'язано');
    await st.post('/dev/live', { live: false });
    await st.post('/api/seeds/settings', { earn: { perFollow: 0, perMsg: 0, perFirst: 0, perSub: 0, perGift: 0, perBits: 0, perRaid: 0, whom: 'active', subMult: 1 }, perMin: 1 });
    await st.post('/api/bot', { ev: { first: { on: false }, newbie: { on: false }, sub: { on: false }, bits: { on: false }, raid: { on: false }, gift: { on: false } } });
  }

  // ═════ 🔑 розділи налаштувань для звичайного модера ═════
  {
    const me0 = await (await mod.get('/api/me')).json();
    check(me0.sections && me0.sections.length === Object.keys(me0.sectionsAll).length, 'за замовчуванням модеру відкриті всі розділи');
    const ml = (await (await st.get('/api/mods')).json()).mods.find(x => x.login === 'test_mod');
    check(ml && ml.sections && ml.sections.length === Object.keys(me0.sectionsAll).length, 'у списку модерів стрімер бачить усі галочки розділів увімкненими');
    await st.post('/api/mods/test_mod/perms', { sections: [] });
    check((await mod.post('/api/field', { field: { enabled: true } })).status === 403, 'без розділу модер поле не вмикає');
    check((await mod.post('/api/tg/poster-info', { info: {} })).status === 403, 'без розділу модер анонси не робить');
    check((await mod.post('/api/bot/test', { name: 'бал', arg: 'x' })).status === 403, 'без розділу модер бота не чіпає');
    const r = await (await st.post('/api/mods/test_mod/perms', { sections: ['scene', 'tg', 'bot', 'зайве'] })).json();
    check(r.ok && r.sections.join() === 'scene,tg,bot', 'стрімер відкрив модеру розділи «Сцена», «Анонси», «Бот»');
    const me = await (await mod.get('/api/me')).json();
    check(me.sections && me.sections.includes('tg') && me.sectionsAll && me.sectionsAll.duels, 'модер бачить свої розділи');
    const f = await mod.post('/api/field', { field: { enabled: true, size: 'l' } });
    const sc = (await (await mod.get('/api/state')).json());
    check(f.status === 200 && sc.scene.field.enabled && sc.scene.field.size === 'l', '🌾 модер з розділом вмикає поле стріму');
    check((await mod.post('/api/settings', { goal: { enabled: false } })).status === 200, 'і змінює решту «Сцени» через загальні налаштування');
    check((await mod.post('/api/tg/poster-info', { info: {} })).status === 200 && sc.tg && sc.tg.poster && !sc.tg.hasToken, '📣 модер бачить анонси (без токенів Telegram)');
    check((await mod.post('/api/bot/test', { name: 'бал', arg: 'x' })).status === 200, '🤖 модер з розділом керує ботом');
    const tgs = await mod.post('/api/tg/settings', { silent: true, token: '123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' });
    check(tgs.status === 200 && !(await tgs.json()).tg.hasToken, '✈️ модер з розділом змінює налаштування Telegram, але не токен бота');
    check((await mod.post('/api/tg/backup', { on: true })).status === 403, 'автобекап у Telegram — лише стрімер');
    check((await mod.post('/api/settings', { cardStyle: 'classic' })).status === 403 && (await mod.post('/api/settings', { defaultCooldown: 9 })).status === 403 && (await mod.post('/api/seeds/settings', { perMin: 3 })).status === 403, 'закриті розділи лишаються закритими');
    await st.post('/api/mods/test_mod/perms', { sections: [] });
    check((await mod.post('/api/field', { field: { enabled: false } })).status === 403, 'розділи закрито — знову не можна');
    await st.post('/api/field', { field: { enabled: false, size: 'm' } });
    await st.post('/api/mods/test_mod/perms', { sections: ALLSEC });
  }

  // ═════ ⌨️ свої клавіші й кнопки модера, 🩺 діагностика, 📥 скринька, ⭐ супер-модер ═════
  {
    const k = await (await mod.get('/api/my/keys')).json();
    check(k.controlUrls && /\/control\/skip\?u=test_mod&key=/.test(k.controlUrls.skip), '🎛 модер отримує свої посилання для Stream Deck');
    const hk = await (await mod.post('/api/my/keys', { hotkeys: { skip: 'Ctrl+Alt+K' } })).json();
    check(hk.hotkeys && hk.hotkeys.skip === 'Ctrl+Alt+K', '⌨️ модер зберігає свою гарячу клавішу');
    const key = new URL(k.controlUrls.pause).searchParams.get('key');
    const was = (await (await st.get('/api/state')).json()).queuePaused;
    const r1 = await (await client().get('/control/pause?u=test_mod&key=' + encodeURIComponent(key))).json();
    check(r1.ok && (await (await st.get('/api/state')).json()).queuePaused === !was, '🎛 кнопка модера ставить чергу на паузу від його імені');
    await client().get('/control/pause?u=test_mod&key=' + encodeURIComponent(key));
    check((await client().get('/control/pause?u=test_mod&key=wrongwrongwrongwrong')).status === 403, 'чужий ключ не спрацює');
    await st.post('/api/mods/test_mod/perms', { sections: ALLSEC.filter(x => x !== 'keys') });
    check((await client().get('/control/pause?u=test_mod&key=' + encodeURIComponent(key))).status === 403 && (await mod.get('/api/my/keys')).status === 403, 'без розділу кнопки модера вимкнені');
    await st.post('/api/mods/test_mod/perms', { sections: ALLSEC });
    const ac = await (await mod.post('/api/my/act', { action: 'credits' })).json();
    check(ac.ok, '⌨️ клавіша в панелі модера спрацьовує');
    check((await mod.get('/api/diag')).status === 200, '🩺 модер бачить діагностику');
    check((await mod.post('/api/inbox/settings', { cooldown: 60 })).status !== 403, '📥 модер налаштовує скриньку глядачів');
    check((await mod.post('/api/coop/invite', {})).status === 403, 'звичайний модер не керує спільним стрімом');
    check((await mod.get('/api/mods')).status === 403, 'звичайний модер не бачить список модерів');
    await st.post('/api/mods/test_mod', { super: true });
    check((await mod.get('/api/mods')).status === 200, '⭐ супер-модер бачить і керує модерами');
    check((await mod.post('/api/mods/test_mod', { super: false })).status === 403, 'супер-модер не змінює сам себе');
    const om = await (await mod.post('/api/mods/other_mod', { super: true, cooldown: 30 })).json();
    const omu = (await (await st.get('/api/mods')).json()).mods.find(x => x.login === 'other_mod');
    check(om.ok && omu && !omu.super && omu.cooldown === 30, 'супер-модер змінює звичайного модера, але ⭐ видати не може');
    check((await mod.post('/api/obs', { host: 'x' })).status === 403 && (await mod.post('/api/regen-key', {})).status === 403 && (await mod.get('/api/sec')).status === 403, '🔑 ключі (OBS, ключ оверлею, безпека) — лише стрімер');
    const sst = await (await mod.get('/api/state')).json();
    check(sst.tg && sst.tg.own && sst.dnt !== undefined && !('token' in (sst.dnt || {})), '⭐ супер-модер отримує повний стан без ключів');
    await st.post('/api/mods/test_mod', { super: false });
  }

  // ═════ ❓ вікторина: 4 поля замість «|» ═════
  {
    await st.post('/api/quiz/settings', { enabled: true });
    const q = await (await st.post('/api/quiz/settings', { questions: [{ q: 'Столиця України?', a: ['Київ', 'Львів', '', 'Харків'] }, { q: 'Без відповідей', a: ['x'] }] })).json();
    check(q.quiz.count === 1 && q.quiz.questions[0].a.length === 3, 'питання збережено списком (порожні поля й неповні питання відкинуто)');
    const r = await (await st.post('/api/quiz/start', { q: 'Скільки ніг у павука?', a: ['8', '6', '10'], save: true })).json();
    check(r.ok && r.quiz.count === 2, 'своє питання на стрім і в мої питання');
    await st.post('/api/quiz/stop', {});
  }

  // баланс будь-кого (у стані лише топ-10): через скрипт тестової команди
  const cmdsNow = (await (await st.get('/api/state')).json()).bot.cmds;
  await st.post('/api/bot', { cmds: [...cmdsNow.map(c => ({ ...c, was: c.name })), { name: 'скільки', script: 'return seeds.get(args[0])', cd: 0 }] });
  const bal = async l => +((await (await st.post('/api/bot/test', { name: 'скільки', arg: l })).json()).out[0] || 0);
  // ═════ 🎰 казино ═════
  {
    await st.post('/api/casino', { action: 'settings', roulette: { on: true, chance: 50, min: 10, max: 100, cd: 0 }, slots: { on: true, min: 5, max: 100, cd: 0, overlay: true }, bingo: { on: true, price: 10, bonus: 50, join: 30, every: 3 } });
    await st.post('/api/seeds/give', { login: 'gambler', n: 100 });
    say('gambler', '!рулетка 40'); await sleep(700);
    let b = ((await (await st.get('/api/state')).json()).seeds.top.find(x => x.login === 'gambler') || { n: 0 }).n;
    check(b === 60 || b === 140, 'рулетка: або −40, або +40', String(b));
    say('gambler', '!рулетка 5000'); await sleep(500);
    check(((await (await st.get('/api/state')).json()).seeds.top.find(x => x.login === 'gambler') || { n: 0 }).n === b, 'ставка понад ліміт — не приймається');
    say('gambler', '!слоти 10');
    const sl = await ov.wait('slots', 3000, d => d && d.name === 'gambler');
    check(sl && sl.reels.length === 3 && sl.bet === 10, 'слоти на оверлеї');
    await sleep(2200);
    const b2 = ((await (await st.get('/api/state')).json()).seeds.top.find(x => x.login === 'gambler') || { n: 0 }).n;
    check(b2 === b - 10 + sl.win, 'слоти: баланс збігається з барабанами', `${b} → ${b2}, win ${sl.win}`);
    for (const l of ['bngA', 'bngB', 'bngC']) await st.post('/api/seeds/give', { login: l, n: 10 });
    const bs = await (await st.post('/api/casino', { action: 'bingo' })).json();
    check(bs.ok && bs.casino.bingo.live.phase === 'join', 'бінго: вхід відкрито');
    say('bngA', '!бінго'); say('bngB', '!бінго'); say('bngC', '!бінго'); say('nomoney', '!бінго');
    await sleep(1200);
    const bv = await ov.wait('bingo', 3000, d => d && d.players === 3);
    check(bv && bv.pot === 80, 'три картки по 10 + бонус 50 = банк 80');
    await st.post('/api/casino', { action: 'bingoGo' });
    const done = await ov.wait('bingo', 120000, d => d && d.winners);
    check(done && done.winners.length >= 1, `бінго: переможець після ${done ? done.drawn.length : '?'} куль`);
    let total = 0; for (const l of ['bnga', 'bngb', 'bngc']) total += await bal(l);
    check(Math.abs(total - 80) <= 2, 'банк роздано переможцям', String(total));
  }

  // ═════ 🎵 музика: оплата, модерам безкоштовно, бали каналу, фоновий плейлист ═════
  {
    await st.post('/api/sr', { action: 'clear' }); await st.post('/api/sr', { action: 'skip' });
    await st.post('/api/sr', { action: 'settings', enabled: true, pay: 'seeds', cost: 25, perUser: 5, block: '' });
    await st.post('/api/seeds/give', { login: 'payfan', n: 30 });
    say('payfan', '!sr eeeeeeeeee5'); await sleep(1000);
    let s = await (await st.get('/api/sr')).json();
    const fan = await bal('payfan');
    check((s.cur && s.cur.by.login === 'payfan' || s.queue.some(x => x.by.login === 'payfan')) && fan === 5, 'замовлення за насінинки (−25)');
    say('test_mod', '!sr gggggggggg7', 'moderator/1'); await sleep(1000);
    s = await (await st.get('/api/sr')).json();
    check(s.queue.some(x => x.by.login === 'test_mod') || (s.cur && s.cur.by.login === 'test_mod'), 'модерам безкоштовно (у модера 0 насінинок)');
    await st.post('/api/sr', { action: 'clear' }); await st.post('/api/sr', { action: 'skip' });
    await st.post('/api/sr', { action: 'settings', pay: 'points', pts: 400 });
    await sleep(800);
    const calls = fs.readFileSync(path.join(os.tmpdir(), 'md-test-calls.log'), 'utf8');
    check(/REWARD POST .*"title":"🎵 Замовити пісню".*"cost":400/.test(calls), 'нагороду «🎵 Замовити пісню» за 400 балів створено на Twitch');
    say('pointsfan', '!sr Stefania'); await sleep(800);
    s = await (await st.get('/api/sr')).json();
    check(!s.queue.some(x => x.by.login === 'pointsfan'), 'лише за бали: !sr без балів не приймається');
    s = await (await st.get('/api/sr')).json();
    check(s.hasReward && s.pay === 'points', 'статус нагороди в панелі');
    const emitR = await fetch('http://127.0.0.1:' + (process.env.MOCK_EVS_PORT || 9911), { method: 'POST', body: JSON.stringify({ type: 'channel.channel_points_custom_reward_redemption.add', event: { id: 'red1', user_login: 'pointsfan', user_name: 'PointsFan', user_input: 'https://youtu.be/ffffffffff6', reward: { id: 'rw1' } } }) }).then(r => r.text()).catch(e => e.message);
    await sleep(1500);
    s = await (await st.get('/api/sr')).json();
    const got = (s.cur && s.cur.by.login === 'pointsfan') || s.queue.some(x => x.by.login === 'pointsfan' && x.via === 'points');
    check(got, 'нагорода за бали → трек у черзі', emitR + ' ' + JSON.stringify(s).slice(0, 400) + '\n' + fs.readFileSync(path.join(os.tmpdir(), 'md-test-calls.log'), 'utf8').split('\n').filter(l => /EVS|REWARD|REDEMP/.test(l)).slice(-8).join('\n') + '\n' + srv.out.slice(-1500));
    await fetch('http://127.0.0.1:' + (process.env.MOCK_EVS_PORT || 9911), { method: 'POST', body: JSON.stringify({ type: 'channel.channel_points_custom_reward_redemption.add', event: { id: 'red2', user_login: 'rufan2', user_name: 'RuFan2', user_input: 'русская песня', reward: { id: 'rw1' } } }) }).catch(() => {});
    await sleep(1500);
    const c2 = fs.readFileSync(path.join(os.tmpdir(), 'md-test-calls.log'), 'utf8');
    check(/REDEMPTIONS PATCH id=red2.*"status":"CANCELED"/.test(c2), 'не підійшов трек — бали повернуто (CANCELED)');
    check(/REDEMPTIONS PATCH id=red1.*"status":"FULFILLED"/.test(c2), 'заграв трек за бали — нагороду виконано (FULFILLED)');
    // 🎶 фоновий плейлист
    await st.post('/api/sr', { action: 'clear' }); await st.post('/api/sr', { action: 'skip' });
    const fb = await (await st.post('/api/sr', { action: 'fbImport', url: 'https://www.youtube.com/playlist?list=PLtest1234567' })).json();
    check(fb.ok && fb.sr.fb.count === 3 && fb.sr.fb.on && fb.sr.fb.name === 'Українське для стріму', 'плейлист YouTube завантажено (російське відфільтровано)', JSON.stringify(fb.sr && fb.sr.fb).slice(0, 300));
    const player = live('/music/events?key=' + KEY);
    const p0 = await player.wait('sr', 4000, d => d && d.cur && d.cur.fb);
    check(!!p0, 'черга порожня — грає фоновий плейлист');
    const addR = await (await st.post('/api/sr', { action: 'add', q: 'hhhhhhhhhh8' })).json();
    s = await (await st.get('/api/sr')).json();
    const cur = s.cur;
    check(cur && !cur.fb, 'замовлення перериває фоновий трек', JSON.stringify(addR).slice(0, 300));
    // 🎵 гарячі клавіші / Stream Deck
    const ex = await (await st.get('/api/extras')).json();
    const vol0 = (await (await st.get('/api/sr')).json()).volume;
    await fetch(ex.controlUrls.srvolup.replace(/^https?:\/\/[^/]+/, BASE));
    check((await (await st.get('/api/sr')).json()).volume === Math.min(100, vol0 + 10), 'Stream Deck / клавіша: гучніше');
    await fetch(ex.controlUrls.srpause.replace(/^https?:\/\/[^/]+/, BASE));
    check((await (await st.get('/api/sr')).json()).paused, 'Stream Deck / клавіша: пауза');
    await fetch(ex.controlUrls.srpause.replace(/^https?:\/\/[^/]+/, BASE));
    try { player.ws.close(); } catch {}
    await st.post('/api/sr', { action: 'settings', enabled: false });
  }

  // ═════ 🤖 ШІ-Сонях ═════
  {
    const http = require('http'); const asked = [];
    const fake = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => { try { asked.push(JSON.parse(b)); } catch {} res.setHeader('Content-Type', 'application/json'); let j = {}; try { j = JSON.parse(b); } catch {}
      const last = (j.messages || [])[j.messages ? j.messages.length - 1 : 0] || {}, toolDone = (j.messages || []).some(m => m.role === 'tool');
      const out = req.url.endsWith('/models') ? { data: [{ id: 'fake' }, { id: 'fake-2' }] }
        : String(last.content || '').includes('написав !хтоя') ? { choices: [{ message: { content: '«Легенда тестів» — бо ганяєш мене без кінця 😂' } }] }
        : !toolDone && (j.tools || []).some(t => t.function.name === 'punish_replied_user') && String(last.content || '').includes('тайм-аут') ? { choices: [{ message: { content: '', tool_calls: [{ id: 'p1', function: { name: 'punish_replied_user', arguments: '{"action":"timeout","seconds":600}' } }] } }] }
        : !toolDone && (j.tools || []).some(t => t.function.name === 'missed_questions') && String(last.content || '').includes('пропустив') ? { choices: [{ message: { content: '', tool_calls: [{ id: 'q1', function: { name: 'missed_questions', arguments: '{}' } }] } }] }
        : !toolDone && (j.tools || []).some(t => t.function.name === 'delete_replied_message') && String(last.content || '').includes('видали') ? { choices: [{ message: { content: '', tool_calls: [{ id: 'd1', function: { name: 'delete_replied_message', arguments: '{}' } }] } }] }
        : !toolDone && j.tools && String(last.content || '').includes('запам') ? { choices: [{ message: { content: '', tool_calls: [{ id: 't1', function: { name: 'remember', arguments: JSON.stringify({ note: 'фанат Hades' }) } }] } }] }
        : { choices: [{ message: { content: 'Йоу, я Сонях 🌻' } }] };
      res.end(JSON.stringify(out)); }); });
    await new Promise(r => fake.listen(PORT + 2000, r));
    let r = await (await st.post('/api/ai/settings', { on: true, cd: 5, perMin: 10, brain: { provider: 'custom', base: `http://localhost:${PORT + 2000}/v1`, model: 'fake', key: 'sk-secret-1234' } })).json();
    check(r.ok && r.ai.ready && r.ai.brain.hasKey && !JSON.stringify(r.ai).includes('sk-secret'), 'ШІ: збережено, ключ не віддається назад');
    { const m = await (await mod.get('/api/ai')).json(); check(m.ready && m.brain.hasKey && !JSON.stringify(m).includes('sk-secret') && !('keyTail' in m.brain), 'ШІ: модер бачить налаштування, але не ключ'); }
    await st.post('/api/ai/settings', { modKeys: false });
    await mod.post('/api/ai/settings', { brain: { key: 'sk-hack' }, humor: 1, modsAct: false });
    { const m = await (await st.get('/api/ai')).json(); check(m.brain.keyTail === '…1234' && m.humor === 1 && m.modsAct === true, 'ШІ: модер міняє характер, але не ключ і не дозволи'); }
    { // 🔑 модер ставить свій ключ, а стрімера не напружує
      let mj = await (await mod.get('/api/ai')).json(); check(mj.canKeys === false && mj.modKeys === false, 'ШІ: стрімер заборонив — модер не може вписати ключ');
      await st.post('/api/ai/settings', { modKeys: true });
      mj = await (await mod.get('/api/ai')).json(); check(mj.canKeys === true && !('keyTail' in mj.brain), 'ШІ: модеру дозволено ключі, але ключ він не бачить');
      const fb = `http://localhost:${PORT + 2000}/v1`;
      let r2 = await (await mod.post('/api/ai/settings', { brain: { key: 'sk-from-mod-9999' }, on: true })).json();
      check(r2.ok && r2.ai.ready && !JSON.stringify(r2.ai).includes('sk-from-mod') && (await (await st.get('/api/ai')).json()).brain.keyTail === '…9999', 'ШІ: модер вписав ключ, стрімер бачить хвіст, модер ні');
      await mod.post('/api/ai/settings', { brain: { provider: 'custom', base: 'http://evil.example/v1' } });
      check((await (await st.get('/api/ai')).json()).brain.hasKey === false, 'ШІ: модер змінив адресу без ключа — старий ключ скинуто');
      await st.post('/api/ai/settings', { brain: { provider: 'custom', base: fb, model: 'fake', key: 'sk-secret-1234' } });
      const lg = (await (await st.get('/api/tchat')).json().catch(() => ({}))).log;
      check(Array.isArray(lg) && lg.some(e => e.action === 'ai-key'), 'ШІ: зміну ключа модером записано в журнал');
      const bad = await mod.post('/api/ai/settings', { modKeys: false }); await bad.json().catch(() => 0);
      check((await (await st.get('/api/ai')).json()).modKeys === true, 'ШІ: модер не може сам собі заборонити/дозволити ключі');
      const pg = await (await st.post('/api/ai/ping', { which: 'brain' })).json();
      check(pg.ok && pg.results[0].ok && pg.results[0].ms >= 0, 'ШІ: пінг моделі працює');
      const pn = await (await st.post('/api/ai/ping', { which: 'fb' })).json(); check(pn.results[0].skip === true, 'ШІ: пінг без ключа — пропуск, а не помилка');
      const dg = await (await mod.get('/api/ai/diag?live=1')).json();
      check(dg.ok && dg.checks.some(c => c.id === 'm-brain' && c.st === 'ok') && dg.checks.some(c => c.id === 'tools') && dg.how.length >= 3 && !JSON.stringify(dg).includes('sk-'), 'ШІ: діагностика (модер): моделі, інструменти, як працює, без ключів');
      { await st.post('/api/mods/test_mod/perms', { sections: ['main', 'voice', 'scene', 'fans', 'keys', 'diag'] });
        let o = await (await st.get('/api/ai')).json(); check(o.modsClosed.includes('test_mod'), 'ШІ: видно, у яких модерів закритий розділ «ШІ»');
        check((await mod.get('/api/ai')).status === 403, 'ШІ: модер із закритим розділом не бачить налаштувань');
        const dd = await (await st.get('/api/ai/diag')).json(); check(dd.checks.find(c => c.id === 'modsec').st === 'warn', 'ШІ: діагностика попереджає про закритий розділ');
        const op = await (await mod.post('/api/ai/open-mods', {})).json().catch(() => ({})); check(!op.ok, 'ШІ: модер не відкриє розділ сам собі');
        const ok = await (await st.post('/api/ai/open-mods', {})).json(); check(ok.ok && ok.opened >= 1 && !ok.ai.modsClosed.length && (await mod.get('/api/ai')).status === 200, 'ШІ: кнопка відкриває розділ усім модерам'); }
      check((await (await st.get('/api/ai')).json()).brain.net.ok >= 1, 'ШІ: статистика зв\'язку з моделлю накопичується'); asked.length = 0; }
    check((await (await st.post('/api/ai/models', { which: 'brain' })).json()).models.join() === 'fake,fake-2', 'ШІ: список моделей із сервісу');
    { const mi = await (await st.post('/api/ai/models', { which: 'brain' })).json(); check(Array.isArray(mi.info) && mi.info.length === 2 && mi.info[0].id === 'fake', 'ШІ: список моделей несе підписи');
      const fb = `http://localhost:${PORT + 2000}/v1`;
      let x = await (await st.post('/api/ai/settings', { extra: [{ idx: -1, provider: 'custom', base: fb, model: 'fake', key: 'sk-extra-aaaa' }, { idx: -1, provider: 'openrouter', model: 'x/y:free', key: 'sk-extra-bbbb' }] })).json();
      check(x.ok && x.ai.extra.length === 2 && x.ai.extra[0].hasKey && x.ai.extra[1].tag === 'free' && !JSON.stringify(x.ai).includes('sk-extra'), 'ШІ: аварійні моделі зберігаються, ключ не віддається назад');
      x = await (await st.post('/api/ai/settings', { extra: [{ idx: 1, model: 'x/z:free' }] })).json();
      check(x.ai.extra.length === 1 && x.ai.extra[0].model === 'x/z:free' && x.ai.extra[0].keyTail === '…bbbb', 'ШІ: порядок аварійних міняється, ключ лишається');
      await st.post('/api/ai/settings', { modKeys: false });
      await mod.post('/api/ai/settings', { extra: [{ idx: 0, key: 'sk-hack' }] });
      check((await (await st.get('/api/ai')).json()).extra[0].keyTail === '…bbbb', 'ШІ: модер не міняє ключ аварійної');
      x = await (await st.post('/api/ai/settings', { extra: [] })).json(); check(x.ai.extra.length === 0, 'ШІ: аварійні можна прибрати');
      await st.post('/api/ai/settings', { modKeys: true }); asked.length = 0; }
    const a = await (await st.post('/api/ai/ask', { text: 'привіт' })).json();
    check(a.ok && a.reply === 'Йоу, я Сонях 🌻' && asked.length === 1 && Array.isArray(asked[0].tools), 'ШІ: стрімер питає з панелі — є відповідь і дії');
    check(asked[0].messages[0].content.includes('ТІЛЬКИ українською'), 'ШІ: промпт вимагає українську');
    say('viewer3', '!сонях шо по білду?'); await sleep(1500);
    check(asked.length === 2 && (asked[1].tools || []).every(t => ['remember', 'wiki', 'viewer_command'].includes(t.function.name)) && asked[1].messages.some(m => m.content.includes('шо по білду')), 'ШІ: !сонях у чаті — глядачу лише пам\'ять, Вікіпедія й чат-команди глядачів, жодних дій на стрімі');
    say('viewer3', '!сонях ще раз'); await sleep(800);
    check(asked.length === 2, 'ШІ: кулдаун глядача');
    const v = await (await st.post('/api/voice/try', { text: 'Сонях, розкажи анекдот' })).json();
    check(v.ok && v.ai && asked.length === 3, 'ШІ: «Сонях, …» голосом іде до ШІ');
    say('viewer4', 'Сонях, яка столиця Японії?'); await sleep(1500);
    check(asked.length === 4 && asked[3].messages.some(m => m.content.includes('яка столиця Японії')), 'ШІ: «Сонях, …» у чаті без ! — відповідає');
    say('viewer5', 'гарний соняшник на оверлеї'); say('viewer6', 'мені подобається сонях'); await sleep(1000);
    check(asked.length === 4, 'ШІ: «соняшник» і просто згадка без питання — не реагує');
    say('viewer7', 'а ти шо думаєш, сонях?'); await sleep(1500);
    check(asked.length === 5, 'ШІ: питання з «сонях» посеред фрази — відповідає');
    check(asked[4].messages[0].content.includes('легкої лайки') && asked[4].messages[0].content.includes('Правила Twitch'), 'ШІ: характер — лайка й правила Twitch у промпті');
    { const mt = await (await mod.get('/api/ai')).json(); check(mt.tools.includes('make_clip') && mt.tools.includes('twitch_poll'), 'ШІ: модер із правами отримує дії'); }
    await st.post('/api/ai/settings', { modsAct: false });
    const mq = await (await mod.post('/api/ai/ask', { text: 'зроби кліп' })).json();
    check(mq.ok && asked.length === 6 && asked[5].tools.map(t => t.function.name).join() === 'read_chat', 'ШІ: модер без дозволу на дії — лише читає чат');
    await st.post('/api/ai/settings', { cd: 5 });
    say('viewer8', '!сонях запам\'ятай, я фанат Hades'); await sleep(1800);
    { const mm = await (await st.get('/api/ai/memory')).json(); const v8 = mm.list.find(x => x.login === 'viewer8'); check(v8 && v8.n === 1 && v8.notes.includes('фанат Hades'), 'ШІ: пам\'ятає глядача (нотатка через remember)'); }
    say('viewer8', 'привіт усім'); await sleep(300);
    const ex = await (await mod.post('/api/ai/explain', { login: 'viewer8' })).json();
    check(ex.ok && ex.text.includes('Сонях') && asked[asked.length - 1].messages[1].content.includes('фанат Hades'), 'ШІ: «Поясни» для модера з пам\'яттю про глядача');
    { const n0 = asked.length; const tv = await (await st.post('/api/ai/talk', {})).json(); check(tv.ok && tv.action === 'aitalk', 'ШІ: розмова голосом запускається');
      const vr = await (await fetch(`${BASE}/voice/cmd?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'пауза', ai: true }) })).json();
      check(vr.ok && vr.ai && asked.length === n0 + 1, 'ШІ: у розмові навіть «пауза» йде до Соняха, а не в команди'); }
    { const n0 = asked.length; await st.post('/api/ai/settings', { evCd: 5, ev: { death: true } }); say('test_channel', '!смерть'); await sleep(200);
      const a2 = await (await st.get('/api/ai')).json(); check(a2.ev.death === true && a2.brain.today >= 1, 'ШІ: лічильник квоти видно в налаштуваннях'); }
    // ═════ 🌻 Сонях 3.46: ролі, права, теми, пресети, челендж, досьє, глядач тижня ═════
    {
      await st.post('/api/ai/settings', { modsAct: true });
      const bt = (await (await st.get('/api/ai')).json()).tools, mt = (await (await mod.get('/api/ai')).json()).tools;
      check(['panel_call', 'chat_punish', 'dossier', 'challenge', 'death_replay', 'set_character'].every(x => bt.includes(x)), 'Сонях 3.46: стрімер отримує всю панель, бан, досьє, челендж, повтор смерті, пресети');
      check(mt.includes('panel_call') && mt.includes('chat_punish') && !mt.includes('set_character'), 'Сонях 3.46: модер отримує панель і бан, але не міняє характер');
      await st.post('/api/mods/test_mod/perms', { deny: ['ban', 'games'] });
      { const mt2 = (await (await mod.get('/api/ai')).json()).tools; check(!mt2.includes('chat_punish') && !mt2.includes('challenge') && !mt2.includes('dossier') && mt2.includes('panel_call'), 'Сонях 3.46: модеру без права бану/ігор ці дії зникають'); }
      const dn = await mod.post('/api/challenge', { action: 'start', title: 'тест', minutes: 5 });
      check(dn.status === 403, 'Сонях 3.46: модеру без права на ігри челендж не запустити');
      const dd = await mod.get('/api/ai/dossier?login=viewer8'); check(dd.status === 403, 'Сонях 3.46: досьє на порушника — лише з правом бану');
      await st.post('/api/mods/test_mod/perms', { deny: [] });
    }
    {
      const n0 = asked.length;
      let t = await (await mod.post('/api/ai/topics', { add: 'політика' })).json(); check(t.ok && t.list.length === 1, 'Сонях 3.46: модер додає заборонену тему');
      say('viewer9', '!сонях розкажи про політику'); await sleep(1500);
      check(asked.length === n0, 'Сонях 3.46: питання на заборонену тему не доходить до ШІ');
      say('viewer10', '!сонях шо по білду?'); await sleep(1500);
      check(asked.length === n0 + 1 && asked[asked.length - 1].messages[0].content.includes('ЗАБОРОНЕНІ ТЕМИ') && asked[asked.length - 1].messages[0].content.includes('політика'), 'Сонях 3.46: заборонені теми додаються в промпт');
      t = await (await mod.post('/api/ai/topics', { del: 'політика' })).json(); check(t.ok && t.list.length === 0, 'Сонях 3.46: тему можна зняти');
    }
    {
      let p = await (await st.post('/api/ai/preset', { id: 'troll' })).json(); check(p.ok && p.ai.preset === 'troll' && p.ai.swear === 2 && p.ai.humor === 2, 'Сонях 3.46: пресет «Добрий троль» ставить жарти й лайку');
      const n0 = asked.length; say('viewer11', '!сонях привіт'); await sleep(1500);
      check(asked.length === n0 + 1 && asked[asked.length - 1].messages[0].content.includes('Добрий троль'), 'Сонях 3.46: характер пресета в промпті');
      check(asked[asked.length - 1].messages[0].content.includes('«Кек» — лише коли справді смішно'), 'Сонях 3.46: промпт просить казати «кек» і «пофікси» до місця');
      p = await (await st.post('/api/ai/preset', { id: 'нема' })); check(p.status === 400, 'Сонях 3.46: нема такого пресету');
      await st.post('/api/ai/preset', { id: '' });
    }
    {
      const c = await (await st.post('/api/challenge', { action: 'start', title: 'пройти рівень без смертей', minutes: 7 })).json();
      let g = await (await st.get('/api/challenge')).json(); check(c.ok && g.challenge && g.challenge.state === 'run' && g.challenge.title.includes('без смертей'), 'Сонях 3.46: челендж запущено');
      const d = await (await mod.post('/api/challenge', { action: 'done' })).json(); g = await (await st.get('/api/challenge')).json();
      check(d.ok && g.challenge.state === 'done', 'Сонях 3.46: модер позначає челендж виконаним');
      check((await st.post('/api/challenge', { action: 'start', title: '', minutes: 3 })).status === 400, 'Сонях 3.46: челендж без назви не стартує');
      await st.post('/api/challenge', { action: 'stop' });
    }
    {
      const nt = await st.post('/api/tchat/note', { login: 'viewer8', text: 'часто спамить смайлами' });
      const vv = await (await st.get('/api/ai/viewer?login=viewer8')).json(); check(nt.ok !== false && vv.ok && vv.note && vv.note.text.includes('спамить'), 'Сонях 3.46: нотатка на глядача видна в його картці');
      const n0 = asked.length; await sleep(5200); say('viewer8', '!сонях шо за гра?'); await sleep(1500);
      check(asked.length === n0 + 1 && asked[asked.length - 1].messages.some(m => m.role === 'system' && m.content.includes('часто спамить') && m.content.includes('не розкривай')), 'Сонях 3.46: нотатку модерів Сонях бачить, але не розкриває');
    { // 🌻 власний акаунт Соняха і голос без маскота
      await sleep(5200); const n1 = asked.length;
      const TW = path.join(os.tmpdir(), 'md-test-twlogin.txt'), SCF = path.join(os.tmpdir(), 'md-test-scopes.txt');
      const loc = (await st.get('/auth/login?bot=sonyah')).headers.get('location') || '';
      fs.writeFileSync(TW, 'mimibot'); fs.writeFileSync(SCF, 'user:write:chat user:manage:whispers moderator:manage:announcements');
      await st.get('/auth/callback?code=c2&state=' + new URL(loc).searchParams.get('state'));
      fs.unlinkSync(TW); fs.unlinkSync(SCF);
      const g = await (await st.get('/api/ai')).json(), s4 = await (await st.get('/api/state')).json();
      check(g.acc && g.acc.login === 'mimibot' && !s4.bot.acc, 'ШІ: власний акаунт Соняха підключено окремо від бота', JSON.stringify(g.acc));
      await st.post('/api/mascot/toggle', { enabled: false }); await st.post('/api/ai/settings', { speak: true, perMin: 60 });
      const ov = live('/overlay/events?key=' + KEY); await sleep(800);
      say('viewer9', 'Сонях, ти тут?'); await sleep(2500);
      const d = await ov.wait('mascotsay', 8000);
      check(/SAY 456 @viewer9 /.test(calls()), 'ШІ: відповідає з акаунта Соняха', calls().slice(-300));
      check(d && d.solo === true && /Сонях/.test(d.text), 'ШІ: говорить і з вимкненим маскотом', JSON.stringify(d));
      ov.ws.close();
      await st.post('/api/mascot/toggle', { enabled: true });
      await st.post('/api/ai/acc', { forget: true });
      check(!(await (await st.get('/api/ai')).json()).acc, 'ШІ: акаунт Соняха відв\'язано');
      { // модер із доступом до «ШІ» підключає акаунт сам
        const hop = async (who, code) => {
          const loc = (await mod.get('/auth/login?bot=sonyah')).headers.get('location') || '';
          fs.writeFileSync(TW, who); fs.writeFileSync(SCF, 'user:write:chat');
          const cb = await mod.get(`/auth/callback?code=${code}&state=` + new URL(loc).searchParams.get('state'));
          fs.unlinkSync(TW); fs.unlinkSync(SCF);
          return { scope: new URL(loc).searchParams.get('scope'), to: cb.headers.get('location') || '' };
        };
        const own = await hop('test_mod', 'c3');
        check(/err=/.test(own.to) && !(await (await st.get('/api/ai')).json()).acc, 'ШІ: модер не зробить ботом модерський акаунт');
        const m1 = await hop('sonyahbot', 'c4'), g1 = await (await mod.get('/api/ai')).json();
        check(m1.scope === 'user:write:chat' && /msg=/.test(m1.to) && g1.acc && g1.acc.login === 'sonyahbot', 'ШІ: модер підключив акаунт Соняха лише з дозволом писати', JSON.stringify([m1, g1.acc]));
        check((await mod.post('/api/ai/acc', { forget: true })).status === 200, 'ШІ: модер відв\'язує акаунт Соняха');
        await st.post('/api/mods/test_mod/perms', { sections: ALLSEC.filter(x => x !== 'ai') });
        check((await mod.get('/auth/login?bot=sonyah')).status === 403 && (await mod.post('/api/ai/acc', { use: true })).status === 403, 'ШІ: без доступу до розділу модер акаунт не чіпає');
        await st.post('/api/mods/test_mod/perms', { sections: ALLSEC });
      }
      asked.length = n1; await st.post('/api/ai/settings', { perMin: 10 });
    }
      const ds = await (await st.get('/api/ai/dossier?login=viewer8')).json(); check(ds.ok && ds.text.length > 5 && ds.facts.note.includes('спамить') && ds.facts.mem.includes('фанат Hades') && ds.facts.session.count >= 1, 'Сонях 3.46: досьє збирає нотатку й факти');
      const wk = await (await st.get('/api/ai/week')).json(); check(/^\d{4}-W\d+$/.test(wk.wk) && Array.isArray(wk.now), 'Сонях 3.46: глядач тижня відповідає');
      const dr = await (await st.post('/api/ai/death', {})).json(); check(dr.ok && dr.n >= 1, 'Сонях 3.46: ручний повтор смерті збільшує лічильник');
      const sb = await (await st.get('/api/ai/story')).json(); check(sb.beats.some(b => /Смерть №/.test(b.t) || /Челендж/.test(b.t)), 'Сонях 3.46: сюжет стріму записує події');
      check((await mod.post('/api/ai/settings', { offline: false })).ok, 'Сонях 3.46: модер міняє перемикач офлайн-режиму');
      await st.post('/api/ai/settings', { offline: true });
    }
    await st.post('/api/ai/settings', { on: false });
    // ═════ 🤫 🎧 👎 ⚖️ манери Соняха ═════
    {
      const said = () => calls().split('\n').filter(l => l.startsWith('SAY ')).join('\n');
      await st.post('/api/ai/settings', { on: true, offline: false, warm: 0, ev: { death: false }, brain: { provider: 'custom', base: `http://localhost:${PORT + 2000}/v1`, model: 'fake', key: 'sk-secret-1234' } });
      let o = await (await st.get('/api/ai')).json();
      check(o.ready && o.polite && o.whisper && o.court && o.guests, 'Сонях: нові манери ввімкнені за замовчуванням');
      const pv = live('/private/events?key=' + KEY); await sleep(700);
      let r = await st.post('/api/ai/whisper', { text: 'тільки тобі' });
      const w = await pv.wait('whisper', 6000);
      check(r.ok && w && w.text === 'тільки тобі', 'шепіт: доходить до вікна стрімера');
      await st.post('/api/ai/settings', { whisper: false });
      check((await st.post('/api/ai/whisper', { text: 'x' })).status === 400, 'шепіт: вимкнений не шле');
      await st.post('/api/ai/settings', { whisper: true }); pv.ws.close();
      await st.post('/api/ai/ask', { text: 'скажи щось' });
      let l = await (await st.get('/api/ai/replies')).json();
      check(l.list.length && l.list[0].q === 'скажи щось', '👎: остання відповідь є в списку');
      r = await (await st.post('/api/ai/fix', { id: l.list[0].id, good: 'кажи коротше' })).json();
      l = await (await st.get('/api/ai/replies')).json();
      check(r.ok && l.fixes[0].good === 'кажи коротше', '👎: виправлення збережено');
      asked.length = 0; await st.post('/api/ai/ask', { text: 'ще раз' });
      check(asked[0].messages[0].content.includes('кажи коротше'), '👎: виправлення потрапляє в промпт');
      await st.post('/api/ai/fix', { del: l.fixes[0].at });
      check((await (await st.get('/api/ai/replies')).json()).fixes.length === 0, '👎: можна забути');
      r = await (await st.post('/api/ai/court', { a: 'viewer3', b: 'viewer3' })).json();
      check(!!r.error, 'суд: однакові ніки не приймає');
      say('viewer7', '!суд @viewer3 @viewer4 піца'); await sleep(600);
      check(!(await (await st.get('/api/ai/replies')).json()).court, 'суд: глядач не може його почати');
      r = await (await st.post('/api/ai/court', { a: 'viewer3', b: 'viewer4', topic: 'ананас на піці' })).json();
      check(r.ok && r.court.phase === 'plea', 'суд: почався');
      await sleep(300); say('viewer3', 'ананас це база'); await sleep(2800);
      say('viewer8', '2'); say('viewer9', '2'); say('viewer3', '1'); await sleep(600);
      const c = (await (await st.get('/api/ai/replies')).json()).court;
      check(c && c.phase === 'vote' && c.votes[2] === 2 && c.votes[1] === 0, 'суд: голосують присяжні, а не сторони', JSON.stringify(c));
      await sleep(3200);
      check(!(await (await st.get('/api/ai/replies')).json()).court && /Суд Соняха/.test(said()) && /Голосуємо/.test(said()) && /\(0:2\)/.test(said()), 'суд: вирок у чаті', said().slice(-400));
      check((await fetch(BASE + '/voice/talking?key=nope', { method: 'POST', headers: { Origin: BASE } })).status >= 400 && (await fetch(BASE + '/voice/talking?key=' + KEY, { method: 'POST', headers: { Origin: BASE } })).ok, 'не перебиває: сигнал мови лише з ключем');
    }
    { await st.post('/api/ai/settings', { on: true, perMin: 60 }); const t = await (await st.post('/api/tg/poster-info', { about: 'Forge your own path beyond the Underworld.' })).json();
      check(t.about === 'Йоу, я Сонях 🌻' && !asked[asked.length - 1].tools && asked[asked.length - 1].messages[0].content.includes('перекладач'), 'ШІ: опис в анонсі перекладає модель, без дій', JSON.stringify(t));
      await st.post('/api/ai/settings', { perMin: 10 }); }
    { // 🏷 інше ім'я й слова-тригери
      await st.post('/api/ai/settings', { perMin: 60 }); await sleep(5200);
      const n0 = asked.length;
      const rn = await (await st.post('/api/ai/settings', { nick: 'Бобер!!', triggers: 'Бобер, бобрик' })).json();
      check(rn.ok && rn.ai.nick === 'Бобер' && rn.ai.triggers === 'бобер, бобрик', 'ШІ: ім\'я й слова-тригери зберігаються (почищено)');
      say('viewer12', 'Бобрику, розкажи анекдот'); await sleep(1500);
      check(asked.length === n0 + 1 && asked[n0].messages[0].content.includes('Тебе звуть Бобер') && !asked[n0].messages[0].content.includes('Ти — Сонях'), 'ШІ: нове слово-тригер працює, нове ім\'я в промпті');
      say('viewer13', 'Сонях, привіт'); await sleep(1000);
      check(asked.length === n0 + 1, 'ШІ: старе «Сонях» більше не тригер');
      const vb = await (await st.post('/api/voice/try', { text: 'Бобер, розкажи анекдот' })).json();
      check(vb.ok && vb.ai && asked.length === n0 + 2, 'ШІ: нове ім\'я працює й голосом');
      const back = await (await st.post('/api/ai/settings', { nick: '', triggers: '' })).json();
      check(back.ai.nick === 'Сонях' && back.ai.triggers === 'сонях', 'ШІ: порожні поля — знову Сонях');
      const sp = await (await st.post('/api/ai/settings', { fast: false, hedge: 99, timeout: 1, watch: false })).json();
      check(sp.ai.fast === false && sp.ai.hedge === 30 && sp.ai.timeout === 5 && sp.ai.watch === false, 'ШІ: налаштування швидкості й перевірки зберігаються в межах');
      await st.post('/api/ai/settings', { fast: true, hedge: 6, timeout: 20, watch: true, perMin: 10 });
    }
    { // 😂 анекдот, що випадково зачепив заборонену тему: Сонях просить іншу відповідь, а не каже «тема заборонена»
      await st.post('/api/ai/settings', { perMin: 60 }); await mod.post('/api/ai/topics', { add: 'йоу' });
      const n0 = asked.length; say('viewer14', '!сонях розкажи анекдот'); await sleep(2500);
      const rp = (await (await st.get('/api/ai/replies')).json()).list[0] || {};
      check(asked.length === n0 + 2 && !/забороною|не говоримо|обходжу/.test(rp.a) && /анекдот|жарт|RGB|фіча|лампочк|бос|бар|соняшник|катку|суддя/i.test(rp.a + '') && /йоу/.test(rp.why || ''), 'ШІ: анекдот зачепив тему — друга спроба, далі заготовка, а не «тема заборонена»', JSON.stringify(rp));
      const t0 = await (await mod.post('/api/ai/topics', { add: 'ро' })).json();
      const n1 = asked.length; say('viewer15', '!сонях розкажи щось'); await sleep(1500);
      check(asked.length > n1, 'ШІ: коротка тема «ро» не ловить слово «розкажи»', JSON.stringify(t0.list));
      await mod.post('/api/ai/topics', { del: 'йоу' }); await mod.post('/api/ai/topics', { del: 'ро' }); await st.post('/api/ai/settings', { perMin: 10 });
    }
    { // ↩️ відповідь на повідомлення: Сонях бачить, на що відповідають, і видаляє саме те повідомлення на прохання стрімера
      await st.post('/api/ai/settings', { perMin: 60, modsAct: true });
      const logF = path.join(os.tmpdir(), 'md-test-calls.log'), callsBefore = fs.existsSync(logF) ? fs.readFileSync(logF, 'utf8').length : 0;
      sayId('spammer1', 'купуй фоловерів дешево', 'aaaa-spam-0001'); await sleep(300);
      let n0 = asked.length; sayReply('mi_miracle', 'сонях видали це', { id: 'aaaa-spam-0001', login: 'spammer1', text: 'купуй фоловерів дешево' }, 'broadcaster/1'); await sleep(2000);
      const req = asked[n0] || { messages: [] }, calls = fs.readFileSync(logF, 'utf8').slice(callsBefore);
      check(asked.length >= n0 + 1 && req.messages.some(m => String(m.content).includes('відповідає на повідомлення @spammer1') && String(m.content).includes('купуй фоловерів')) && !req.messages.some(m => String(m.content).includes('питає: @spammer1')), 'ШІ: бачить текст повідомлення, на яке відповідають (і без «@нік» на початку)');
      check((req.tools || []).some(t => t.function.name === 'delete_replied_message') && /DELMSG aaaa-spam-0001/.test(calls), 'ШІ: стрімер відповів «видали це» — видалено саме те повідомлення', calls.slice(-300));
      const sp2 = 'aaaa-spam-0002'; n0 = asked.length; sayId('spammer2', 'привіт', sp2); await sleep(200);
      sayReply('viewer17', 'сонях видали це', { id: sp2, login: 'spammer2', text: 'привіт' }); await sleep(1800);
      check(asked.length === n0 + 1 && !(asked[n0].tools || []).some(t => t.function.name === 'delete_replied_message') && !fs.readFileSync(logF, 'utf8').slice(callsBefore).includes('DELMSG ' + sp2), 'ШІ: глядач так видалити не може');
      n0 = asked.length; sayReply('viewer18', 'а чому?', { id: 'xbot1', login: 'mi_miracle', text: '@viewer3 Йоу, я Сонях 🌻' }); await sleep(1800);
      check(asked.length === n0 + 1 && asked[n0].messages.some(m => String(m.content).includes('відповідає на твоє повідомлення')), 'ШІ: відповідь на повідомлення Соняха — звертання до нього навіть без імені');
      // ⛔ тайм-аут відповіддю — саме автору того повідомлення
      sayId('spammer3', 'реклама реклама', 'aaaa-spam-0003'); await sleep(300);
      n0 = asked.length; sayReply('mi_miracle', 'сонях дай йому тайм-аут', { id: 'aaaa-spam-0003', login: 'spammer3', text: 'реклама реклама' }, 'broadcaster/1'); await sleep(2000);
      { const tl = (await (await st.get('/api/tchat')).json()).log || [];
        check((asked[n0].tools || []).some(t => t.function.name === 'punish_replied_user') && tl.some(e => e.action === 'timeout' && e.login === 'spammer3' && e.dur === 600), 'ШІ: «тайм-аут» відповіддю — саме автору того повідомлення', JSON.stringify(tl.slice(-2))); }
      // 💬 пам'ять розмови: друге питання бачить першу відповідь
      say('viewer19', '!сонях розкажи анекдот'); await sleep(1500);
      say('mi_miracle', '@viewer19 Йоу, я Сонях 🌻', 'broadcaster/1');   // так Twitch повертає в чат відповідь Соняха, що пішла від акаунта стрімера
      await sleep(5200); n0 = asked.length; say('viewer19', '!сонях а ще один?'); await sleep(1500);
      check(asked.length === n0 + 1 && asked[n0].messages.some(m => m.role === 'assistant' && m.content === 'Йоу, я Сонях 🌻') && asked[n0].messages.some(m => m.role === 'user' && String(m.content).includes('розкажи анекдот')), 'ШІ: пам\'ятає попередню репліку з цим глядачем');
      // 🌻 свої відповіді в історії чату позначені як його
      check(asked[n0].messages.some(m => m.role === 'system' && String(m.content).includes('Сонях (ти): @viewer19 Йоу, я Сонях')), 'ШІ: свої старі відповіді в чаті бачить як свої, а не стрімера');
      // ❓ пропущені питання
      say('viewer20', 'а яка в тебе відеокарта?'); say('viewer21', 'привіт усім'); await sleep(400);
      n0 = asked.length; const mq = await (await st.post('/api/ai/ask', { text: 'що я пропустив у чаті?' })).json();
      check(mq.ok && asked.slice(n0).some(r => r.messages.some(m => m.role === 'tool' && String(m.content).includes('viewer20') && String(m.content).includes('відеокарта') && !String(m.content).includes('привіт усім'))), 'ШІ: «що я пропустив?» — питання без відповіді з чату');
      // 🧠 у журналі видно модель і час
      { const rp = (await (await st.get('/api/ai/replies')).json()).list[0] || {}; check(rp.via === 'fake' && rp.ms >= 0, 'ШІ: у «Останніх відповідях» видно модель і час', JSON.stringify(rp)); }
      // ⏳ черга: ліміт 1 на хвилину — друге питання не губиться, а чекає
      await st.post('/api/ai/settings', { perMin: 1 }); await sleep(61000);
      n0 = asked.length; say('viewer22', '!сонях яка погода в грі'); await sleep(300); say('viewer23', '!сонях хто переможе'); await sleep(1500);
      check(asked.length === n0 + 1, 'ШІ: ліміт за хвилину — друге питання стало в чергу');
      await st.post('/api/ai/settings', { perMin: 60 }); await sleep(3500);
      check(asked.length === n0 + 2 && asked[n0 + 1].messages.some(m => String(m.content).includes('хто переможе')), 'ШІ: черга — питання з черги отримало відповідь');
      // 🏷 !хтоя: звання з того, що Сонях пам'ятає; повтор — те саме звання без нового запиту
      n0 = asked.length; say('viewer8', '!хтоя'); await sleep(1500);
      { const rq = asked[n0] || { messages: [] }, rp = (await (await st.get('/api/ai/replies')).json()).list[0] || {};
        check(asked.length === n0 + 1 && rq.messages.some(m => String(m.content).includes('написав !хтоя') && String(m.content).includes('фанат Hades')) && rp.a === '«Легенда тестів» — бо ганяєш мене без кінця 😂', '!хтоя: смішне звання з того, що Сонях пам\'ятає', JSON.stringify(rp)); }
      say('viewer8', '!хтоя'); await sleep(800);
      check(asked.length === n0 + 1, '!хтоя: кулдаун — другий раз мовчки, без запиту до ШІ');
      { const mm = await (await st.get('/api/ai/memory')).json(); const v8 = mm.list.find(x => x.login === 'viewer8'); check(v8 && (v8.title === 'Легенда тестів' || JSON.stringify(v8).includes('Легенда тестів')), '!хтоя: звання запам\'ятовується', JSON.stringify(v8)); }
      await st.post('/api/ai/settings', { perMin: 10 });
    }
    fake.close();
  }

  // ═════ 🎞 стискання відео ═════
  if (has('ffmpeg') && has('ffprobe')) {
    const f = path.join(os.tmpdir(), 'md-hevc.mov');
    let hevc = true;
    try { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=1280x720:rate=25', '-t', '2', '-c:v', 'libx265', '-tag:v', 'hvc1', f], { stdio: 'ignore' }); } catch { hevc = false; }
    if (hevc) {
      const fd = new FormData(); fd.append('type', 'video'); fd.append('file', new Blob([fs.readFileSync(f)], { type: 'video/quicktime' }), 'clip.mov');
      const r = await (await st.form('/api/show', fd)).json();
      check(r.ok && /-s\.mp4$/.test(r.item.src) && r.item.shrunk, 'HEVC з телефона → легкий MP4', JSON.stringify(r).slice(0, 200));
      const v = await fetch(BASE + r.item.src, { headers: { Range: 'bytes=0-11' } });
      check(v.status === 206 && (await v.arrayBuffer()).byteLength === 12, 'стиснене відео віддається з сейфа з перемоткою');
    } else console.log('⏭  libx265 немає — пропускаю стискання');
  } else console.log('⏭  ffmpeg немає — пропускаю стискання');

  for (const x of [ov, pl]) try { x.ws.close(); } catch {}
  irc.close(); if (ircSock) ircSock.destroy();
  await stop();
  console.log(bad ? `\n❌ Помилок: ${bad}` : '\nУсе працює');
  process.exit(bad ? 1 : 0);
})().catch(async e => { console.error(e); if (srv) console.error(srv.out.slice(-3000)); await stop(); process.exit(1); });
