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
