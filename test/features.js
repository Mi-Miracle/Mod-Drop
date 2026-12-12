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
  await start({ MASTER_PASSWORD: PW });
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
    check((await m3.post('/api/reminders', { del: r.list[0].id })).status === 403, 'чуже нагадування інший модер не прибере');
    check((await (await st.post('/api/reminders', { del: r.list[0].id })).json()).list.length === 1, 'стрімер може прибрати будь-яке');
    pv.ws.close();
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
    check((await mod.post('/api/tchat/punish', { on: true })).status === 403, 'пояснення покарання вмикає лише стрімер / супер-модер');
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
    check((await mod.post('/api/ttt', { action: 'move', cell: 0 })).status === 400, 'за стрімера модер не ходить');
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
