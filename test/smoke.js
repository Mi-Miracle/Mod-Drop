// 🧪 Автотест «все відкривається»: запускає програму на заглушках (без інтернету), заходить стрімером і модером,
// відкриває панель, усі вкладки налаштувань, оверлей, «Тільки для тебе», голосового помічника й сторінку налаштувань,
// і падає, якщо в браузері сталася хоч одна помилка JavaScript. Плюс кілька перевірок API.
// Запуск: npm i --no-save playwright && npx playwright install chromium && node test/smoke.js
// (свій Chrome: CHROME_PATH=/шлях/до/chrome node test/smoke.js)
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const CALLS = path.join(os.tmpdir(), 'md-test-calls.log');
try { fs.unlinkSync(CALLS); } catch {}
const ROOT = path.join(__dirname, '..');
const PORT = +process.env.TEST_PORT || 3399, BASE = `http://localhost:${PORT}`, PW = 'test-pass-123';
const DATA = path.join(ROOT, 'data');
let bad = 0, srv = null;
const fail = m => { bad++; console.log('❌ ' + m); };
const ok = m => console.log('✅ ' + m);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function start(env = {}) {
  srv = spawn(process.execPath, ['-r', path.join(__dirname, 'mock.js'), 'server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), NO_OPEN: '1', MODDROP_NO_AUTOUPDATE: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.out = '';
  srv.stdout.on('data', d => { srv.out += d; }); srv.stderr.on('data', d => { srv.out += d; });
  return waitUp();
}
async function waitUp() {
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/ping'); if (r.status < 500 || r.status === 503) return; } catch {} await sleep(250); }
  throw new Error('сервер не запустився:\n' + (srv && srv.out));
}
async function stop() { if (!srv) return; const p = srv; srv = null; p.kill('SIGINT'); await new Promise(r => { p.on('exit', r); setTimeout(r, 4000); }); }
const post = (url, body, cookie) => fetch(BASE + url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body || {}) });

(async () => {
  if (fs.existsSync(path.join(DATA, 'config.enc')) && !process.env.TEST_KEEP_DATA) { console.log('⚠️  У data/ вже є налаштування — тест запускай у чистій копії проєкту'); process.exit(2); }
  // 1) перший запуск і налаштування
  await start();
  const r = await post('/setup/api/init', { password: PW, config: { channel: 'test_channel', twitchClientId: 'cid12345', twitchClientSecret: 'secret12345', devLogin: true } });
  if (!r.ok) throw new Error('init: ' + r.status + ' ' + await r.text());
  ok('перший запуск і налаштування');
  await stop();
  // підключений Twitch стрімера (як після «Підключити Twitch») + модер
  const { Store } = require(path.join(ROOT, 'lib', 'store.js'));
  const st = new Store(path.join(DATA, 'config.enc')); const c = await st.load(PW);
  c.bcAuth = { id: '123', login: 'test_channel', refresh: 'r1', scopes: ['channel:manage:broadcast', 'channel:manage:predictions', 'clips:edit', 'moderator:read:followers', 'channel:read:subscriptions', 'bits:read', 'moderator:manage:automod', 'moderator:manage:unban_requests', 'moderator:read:chatters', 'channel:manage:polls', 'channel:manage:redemptions'] };
  c.extraUsers = 'test_mod'; await st.save(c, PW);
  const KEY = c.overlayKey;
  await start({ MASTER_PASSWORD: PW });
  await sleep(1500);

  // 2) API
  const login = async who => { const r = await fetch(`${BASE}/auth/dev?login=${who}`, { redirect: 'manual' }); return (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie')]).map(x => String(x).split(';')[0]).join('; '); };
  const ck = await login('test_channel');
  const vt = await (await post('/api/voice/try', { text: 'Модери, знайдіть гайд на боса' }, ck)).json();
  vt.ok && /гайд/.test(vt.did) ? ok('голосова команда розбирається') : fail('голосова команда: ' + JSON.stringify(vt));
  // 🖥 офлайн-розпізнавання: рушій зберігається, без встановленого whisper сторінка отримує зрозумілу відповідь, а не помилку
  const ve = await (await post('/api/voice/settings', { engine: 'whisper' }, ck)).json();
  const { silenceWav } = require(path.join(ROOT, 'lib', 'stt.js'));
  const sr = await (await fetch(`${BASE}/voice/stt?kind=cmd&key=${encodeURIComponent(KEY)}`, { method: 'POST', headers: { 'Content-Type': 'audio/wav', Origin: BASE }, body: silenceWav(1) })).json();
  const bw = await fetch(`${BASE}/voice/stt?kind=cmd&key=nope`, { method: 'POST', headers: { 'Content-Type': 'audio/wav', Origin: BASE }, body: silenceWav(1) });
  ve.voice && ve.voice.engine === 'whisper' && sr.notReady && bw.status >= 400 ? ok('офлайн-розпізнавання: налаштування, «не встановлено», ключ перевіряється') : fail('stt: ' + JSON.stringify(ve.voice) + JSON.stringify(sr) + bw.status);
  await post('/api/voice/settings', { engine: 'auto' }, ck);
  const ib = await (await post('/api/inbox/settings', { enabled: true, cost: 300 }, ck)).json();
  ib.ok ? ok('скринька глядачів вмикається') : fail('скринька: ' + JSON.stringify(ib));
  const tg = await (await post('/api/tg/settings', { token: '123456789:AAHfakefakefakefakefakefakefake12345', chat: '@test_chan', check: true }, ck)).json();
  tg.tg && tg.tg.bot ? ok('Telegram-бот перевіряється') : fail('Telegram: ' + JSON.stringify(tg));
  // 🎬 анонс з постером: пошук (Steam, AniTube; закритий перевіркою сайт — посиланням), публікація з постером через бота
  const get = u => fetch(BASE + u, { headers: { Cookie: ck } }).then(r => r.json());
  const ps = await get('/api/tg/posters?type=game&q=' + encodeURIComponent('Hades'));
  ps.results && ps.results.length === 2 && ps.results[0].src === 'Steam' && !ps.results.some(x => /Soundtrack/.test(x.title)) ? ok('постери ігор шукаються в Steam') : fail('постери Steam: ' + JSON.stringify(ps).slice(0, 300));
  const pa = await get('/api/tg/posters?type=anime&q=' + encodeURIComponent('Наруто'));
  const an1 = (pa.results || []).find(x => x.src === 'AniTube');
  an1 && an1.title === 'Наруто: Ураганні хроніки' && /naruto\.jpg$/.test(an1.img) && pa.blocked.some(b => b.name === 'UAKino') && pa.links.some(l => /uakino/.test(l.url))
    ? ok('аніме-постери з AniTube; сайт за перевіркою — посиланням, без обходу') : fail('постери аніме: ' + JSON.stringify(pa).slice(0, 400));
  const uaq = await get(`/api/tg/posters?type=game&q=${encodeURIComponent('Гадес')}`);
  uaq.results.some(x => x.src === 'Steam' && x.title === 'Hades II') ? ok('гра знаходиться за українською назвою') : fail('пошук українською: ' + JSON.stringify(uaq).slice(0, 300));
  const tr1 = await (await post('/api/tg/poster-info', { about: 'Forge your own path beyond the Underworld.' }, ck)).json();
  tr1.about === 'Прокладай власний шлях у підземному світі.' ? ok('англійський опис перекладається українською') : fail('переклад опису: ' + JSON.stringify(tr1));
  const pinf = await (await post('/api/tg/poster-info', { info: { steam: 1145350 } }, ck)).json();
  pinf.year === '2025' && /rogue-like\. Друге речення\.$/.test(pinf.about) ? ok('рік і опис гри підтягуються') : fail('інфо постера: ' + JSON.stringify(pinf));
  const ann = await (await post('/api/tg/announce', { type: 'game', title: 'Hades II', year: '2025', date: new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' }), time: '20:00', link: 'https://twitch.tv/test_channel', img: ps.results[0].img }, ck)).json();
  const tgCalls = fs.existsSync(CALLS) ? fs.readFileSync(CALLS, 'utf8') : '';
  ann.ok && /TGPHOTO @test_chan 🎮 <b>Граємо в «Hades II»<\/b> \(2025\)\n\n🗓 сьогодні о 20:00\n\n🔴 Приєднуйтесь: https:\/\/twitch\.tv\/test_channel \d+/.test(tgCalls) ? ok('анонс з постером публікується (картинка файлом, підпис за шаблоном)') : fail('анонс: ' + JSON.stringify(ann) + ' ' + tgCalls.split('\n').filter(l => /TGPHOTO/.test(l)).join(' | '));
  const shotsU = ['https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1/ss_a.jpg', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1/ss_b.jpg'];
  const al = await (await post('/api/tg/announce', { type: 'anime', title: 'Наруто', about: 'Опис. https://x.example/a.jpg', date: '2030-01-01', time: '20:00', img: ps.results[0].img, shots: shotsU }, ck)).json();
  const alLog = (fs.existsSync(CALLS) ? fs.readFileSync(CALLS, 'utf8') : '').split('TGALBUM').pop();
  al.ok && al.shots === 2 && /^ 3 3 🌸 <b>Аніме-вечір: «Наруто»<\/b>/.test(alLog) && /<i>Опис\.<\/i>/.test(alLog) && !/x\.example/.test(alLog) ? ok('анонс зі скріншотами: альбом картинками, посилання з опису прибрано') : fail('альбом: ' + JSON.stringify(al) + ' ' + alLog.slice(0, 200));
  const bad = await (await post('/api/tg/announce', { type: 'game', title: 'x', caption: 'я'.repeat(1100), img: ps.results[0].img }, ck)).json();
  /задовгий/.test(bad.error || '') ? ok('задовгий підпис під картинкою не відправляється') : fail('задовгий підпис: ' + JSON.stringify(bad));
  // ✈️ від свого акаунту: без входу публікувати не можна, неправильні ключі відсіюються до звернення в Telegram
  await post('/api/tg/settings', { mode: 'user' }, ck);
  const nu = await (await post('/api/tg/announce', { type: 'game', title: 'Hades' }, ck)).json();
  const uc = await (await post('/api/tg/user/code', { apiId: '12', apiHash: 'nothex', phone: '+380501234567' }, ck)).json();
  /увійди/.test(nu.error || '') && /api_hash/.test(uc.error || '') ? ok('режим «від мого акаунту»: без входу не публікує, ключі перевіряються') : fail('акаунт: ' + JSON.stringify(nu) + JSON.stringify(uc));
  const sm = await get('/api/state');
  sm.tg.mode === 'user' && !JSON.stringify(sm.tg).includes('session') ? ok('сесія акаунту не потрапляє в панель') : fail('стан tg: ' + JSON.stringify(sm.tg.user));
  await post('/api/tg/settings', { mode: 'bot' }, ck);
  const bk = await (await post('/api/tg/backup', { find: true, now: true }, ck)).json();
  bk.ok ? ok('автобекап у Telegram надсилається') : fail('автобекап: ' + JSON.stringify(bk));
  await post('/api/duels/settings', { enabled: true }, ck);
  const du = await (await post('/api/duels/start', { a: 'test_kozak', b: 'test_monah', ca: 'kozak', cb: 'monk' }, ck)).json();
  du.ok && du.started ? ok('дуель запускається') : fail('дуель: ' + JSON.stringify(du));
  const D = require(path.join(ROOT, 'lib', 'duel.js'));
  const cls = Object.keys(D.CLASSES); let wins = Object.fromEntries(cls.map(k => [k, 0]));
  for (const a of cls) for (const b of cls) for (let i = 0; i < 400; i++) if (D.fight({ login: 'a', cls: a }, { login: 'b', cls: b }, i * 7919 + 1).winner === 0) wins[a]++;
  const pct = cls.map(k => wins[k] / (400 * cls.length));
  pct.every(x => x > .4 && x < .6) ? ok('класи дуелей врівноважені (' + cls.map((k, i) => k + ' ' + Math.round(pct[i] * 100) + '%').join(', ') + ')') : fail('дисбаланс класів: ' + cls.map((k, i) => k + ' ' + Math.round(pct[i] * 100) + '%').join(', '));
  // 🔤 слово дня: раунд, спроби з чату, кулдаун, переможець
  const W = require(path.join(ROOT, 'lib', 'words.js'));
  W.WORDS.every(W.isWord) && W.score('кішка', 'книга').join('') === '20002' && W.score('аааав', 'вабва').join('') === '12001' ? ok(`словник «Слова дня»: ${W.WORDS.length} слів, підрахунок кольорів правильний`) : fail('словник / підрахунок слів');
  await post('/api/words/settings', { enabled: true, cooldown: 15 }, ck);
  const ws = await (await post('/api/words/start', { word: 'КНИГА' }, ck)).json();
  ws.ok ? ok('раунд «Слова дня» запускається') : fail('слово дня: ' + JSON.stringify(ws));
  const say = (login, text) => post('/dev/chat', { login, text });
  await say('v1', 'привіт усім, як справи'); await say('v1', 'кішка'); await say('v1', 'лампа'); await say('v2', 'кішка'); await say('v3', '!с ГРУША');
  const ws1 = (await (await fetch(BASE + '/api/state', { headers: { Cookie: ck } })).json()).words.live;
  ws1 && ws1.count === 2 && ws1.guesses[0].res.join('') === '20002' ? ok('спроби з чату рахуються (звичайні фрази, кулдаун і повтори відсіюються)') : fail('спроби: ' + JSON.stringify(ws1 && ws1.guesses));
  await say('v2', 'книга'); await sleep(2000);
  const ws2 = (await (await fetch(BASE + '/api/state', { headers: { Cookie: ck } })).json()).words;
  !ws2.live && ws2.top[0] && ws2.top[0].login === 'v2' && ws2.top[0].w === 1 ? ok('переможець визначається і потрапляє в таблицю') : fail('переможець: ' + JSON.stringify(ws2.top));
  // 🔤 !слово у чаті сам запускає раунд з випадковим словом
  await post('/api/words/settings', { chatGap: 0 }, ck);
  await say('v4', '!слово'); await sleep(200);
  const ws3 = (await (await fetch(BASE + '/api/state', { headers: { Cookie: ck } })).json()).words;
  ws3.live && ws3.live.by === 'v4' ? ok('!слово в чаті запускає раунд') : fail('!слово: ' + JSON.stringify(ws3.live));
  await post('/api/words/stop', {}, ck);
  // 🐊 крокодил: база загадок, перевірка відповіді, запуск з чату, переможець
  const CR = require(path.join(ROOT, 'lib', 'croc.js'));
  CR.DB.length >= 150 && CR.DB.every(q => q.emoji && q.answers.length) && CR.check('Рибалка', ['рибалка']) && CR.check('мабуть це рибалко', ['рибалка']) && !CR.check('риба', ['рибалка']) && CR.check('Король-Лев', ['король лев'])
    ? ok(`крокодил: ${CR.DB.length} загадок, відповіді прощають регістр, дефіс і одруківку`) : fail('крокодил: логіка');
  await post('/api/croc/settings', { enabled: true, own: '🌻🎮 = мі міракл | стрім\nбез емодзі' }, ck);
  const crs = async () => (await (await fetch(BASE + '/api/state', { headers: { Cookie: ck } })).json()).croc;
  (await crs()).ownCount === 1 ? ok('свої загадки зберігаються (некоректні рядки відкидаються)') : fail('свої загадки');
  await say('c1', '!крокодил'); await sleep(200);
  const cr1 = await crs();
  cr1.live && cr1.live.emoji ? ok('!крокодил у чаті показує загадку') : fail('!крокодил: ' + JSON.stringify(cr1.live));
  await say('c2', 'щось зовсім не те'); await say('c3', cr1.live.answers[cr1.live.answers.length - 1].toUpperCase()); await sleep(200);
  const cr2 = await crs();
  !cr2.live && cr2.top[0] && cr2.top[0].login === 'c3' ? ok('крокодил: переможець визначається') : fail('крокодил переможець: ' + JSON.stringify(cr2));
  await post('/api/croc/start', { emoji: '🌻🎮', answer: 'мі міракл' }, ck);
  const cr3 = await crs(); cr3.live && cr3.live.answer === 'мі міракл' ? ok('модер загадує свою загадку з панелі') : fail('своя загадка з панелі');
  await post('/api/croc/stop', {}, ck);
  // 🐣 тамагочі: шкали тануть, команди з чату доглядають, кулдаун, образа й повернення
  const PT = require(path.join(ROOT, 'lib', 'pet.js'));
  { const p = PT.fresh(); PT.decay(p, 60, 'normal'); const p2 = PT.fresh(); PT.decay(p2, 60, 'fast');
    PT.parse('!нагодувати') === 'feed' && PT.parse('!Погратись') === 'play' && PT.parse('!колискова') === 'sleep' && PT.parse('!маскот') === 'status' && PT.parse('нагодувати') === '' && p.food < 80 && p2.food < p.food
      ? ok('логіка тамагочі: команди розпізнаються, шкали тануть зі швидкістю') : fail('логіка тамагочі');
    const q = PT.fresh(); q.fun = 50; q.food = 50; q.poop = 2;
    const rc = PT.care(q, 'clean'), rp = PT.care(q, 'pet'), rw = PT.care(q, 'water'), rw2 = PT.care(q, 'water'), q2 = PT.fresh();
    PT.parse('!прибрати') === 'clean' && PT.parse('!погладь') === 'pet' && PT.parse('!полити') === 'water' && rc.ok && q.poop === 1 && rp.ok && rw.ok && !rw2.ok && !PT.care(q2, 'clean').ok
      ? ok('тамагочі: прибирання, погладжування й полив (поливати не частіше ніж раз на 4 хв)') : fail('тамагочі нові дії: ' + JSON.stringify({ rc, rp, rw, rw2, q })); }
  await post('/api/pet/settings', { enabled: true, cooldown: 60, liveOnly: false }, ck);
  const pst = async () => (await (await fetch(BASE + '/api/state', { headers: { Cookie: ck } })).json()).pet;
  const p0 = await pst();
  await say('g1', '!нагодувати'); await say('g1', '!нагодувати'); await say('g2', '!погратись');
  const pc = await (await post('/api/pet/care', { kind: 'feed' }, ck)).json();
  pc.ok === false && pc.why === 'full' ? ok('догляд з панелі відповідає, коли шкала повна') : fail('догляд з панелі: ' + JSON.stringify(pc));
  await say('g3', '!колискова');
  const p1 = await pst(), g = l => p1.top.find(x => x.login === l) || {};
  p0.enabled && p1.top.length === 3 && g('g1').f === 1 && g('g2').p === 1 && g('g3').s === 1 && p1.nap ? ok('догляд з чату: кулдаун працює, колискова присипляє, садівники рахуються') : fail('догляд: ' + JSON.stringify(p1));
  // перезапуск: налаштування ігор, скриньки й Telegram мають зберегтися
  await sleep(800); await stop(); await start({ MASTER_PASSWORD: PW }); await sleep(1000);
  const ck2 = await login('test_channel');
  const rs = await (await fetch(BASE + '/api/state', { headers: { Cookie: ck2 } })).json();
  rs.words.enabled && rs.words.top.length && rs.duels.enabled && rs.pet.enabled && rs.pet.top.length ? ok('після перезапуску налаштування ігор на місці') : fail('після перезапуску загубилось: words ' + rs.words.enabled + ', duels ' + rs.duels.enabled + ', pet ' + (rs.pet && rs.pet.enabled));
  const th = await (await fetch(BASE + '/api/tchat', { headers: { Cookie: ck2 } })).json();
  th.msgs && th.msgs.some(m => m.login === 'oldtimer' && m.hist) ? ok('«Стрім і чат»: підтягується історія чату до запуску') : fail('історія чату: ' + JSON.stringify((th.msgs || []).slice(0, 3)));
  await post('/api/words/start', {}, ck2);   // лишаємо раунд — оверлей і панелі мають його показати
  const ce = await fetch(`${BASE}/api/clienterr?key=${encodeURIComponent(KEY)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify({ page: 'test', kind: 'error', msg: 'перевірка' }) });
  const cl = await (await fetch(BASE + '/api/clienterr', { headers: { Cookie: ck } })).json();
  ce.status === 204 && cl.list.some(x => x.msg === 'перевірка') ? ok('помилки з браузерів доходять у діагностику') : fail('clienterr');
  await fetch(BASE + '/api/clienterr', { method: 'DELETE', headers: { Cookie: ck, Origin: BASE } });

  // 3) сторінки в справжньому браузері
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { fail('немає playwright: npm i --no-save playwright && npx playwright install chromium'); return finish(); }
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const errs = [];
  const watch = (pg, name) => {
    pg.on('pageerror', e => errs.push(`${name}: ${e.message}\n      ${String(e.stack || '').split('\n').slice(1, 3).join(' | ')}`));
    pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|status of 4\d\d|status of 5\d\d|favicon|fonts\.g/i.test(m.text())) errs.push(`${name} (console): ${m.text()}`); });
  };
  const open = async (name, url, ctxOpts = {}) => { const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, ...ctxOpts });
    // лише наша програма: сторонні сайти (плеєр Twitch, шрифти) не відкриваємо — їхні помилки не наші й залежать від інтернету
    await ctx.route('**/*', r => (r.request().url().startsWith(BASE) || r.request().url().startsWith('data:') || r.request().url().startsWith('blob:') ? r.continue() : r.abort()));
    const pg = await ctx.newPage(); watch(pg, name); await pg.goto(BASE + url); await pg.waitForTimeout(2500); return pg; };

  const bc = await open('панель стрімера', '/auth/dev?login=test_channel');
  await bc.evaluate(() => document.querySelector('#viewTabs [data-v=manage]') && document.querySelector('#viewTabs [data-v=manage]').click());
  const groups = await bc.evaluate(() => [...document.querySelectorAll('#mTabs button')].map(b => b.dataset.g));
  for (const g of groups) { await bc.evaluate(g => document.querySelector(`#mTabs [data-g="${g}"]`).click(), g); await bc.waitForTimeout(400); }
  ok(`панель стрімера: ${groups.length} вкладок налаштувань`);
  await bc.evaluate(() => document.querySelector('#viewTabs [data-v=stream]') && document.querySelector('#viewTabs [data-v=stream]').click()); await bc.waitForTimeout(800);
  await bc.evaluate(() => document.querySelector('#viewTabs [data-v=drops]') && document.querySelector('#viewTabs [data-v=drops]').click()); await bc.waitForTimeout(300);
  const types = await bc.evaluate(() => [...document.querySelectorAll('#tabs [data-t]')].map(b => b.dataset.t));
  for (const t of types) { await bc.evaluate(t => { const b = document.querySelector(`#tabs [data-t="${t}"]`); b && b.click(); }, t); await bc.waitForTimeout(150); }
  ok(`форма дропу: ${types.length} типів`);
  await bc.setViewportSize({ width: 390, height: 844 }); await bc.waitForTimeout(800);
  ok('панель на телефоні');
  // модер і супер-модер: відкриваються всі їхні вкладки налаштувань
  const allTabs = async pg => {
    await pg.evaluate(() => document.querySelector('#viewTabs [data-v=manage]') && document.querySelector('#viewTabs [data-v=manage]').click());
    const gs = await pg.evaluate(() => [...document.querySelectorAll('#mTabs button')].filter(b => !b.hidden).map(b => b.dataset.g));
    for (const g of gs) { await pg.evaluate(g => document.querySelector(`#mTabs [data-g="${g}"]`).click(), g); await pg.waitForTimeout(400); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/${pg.md}-${g}.png`, fullPage: true }); }
    return gs;
  };
  // 📣 анонси в Telegram — окрема верхня вкладка
  const annTab = async pg => {
    const r = await pg.evaluate(() => { const b = document.getElementById('vtAnn'); if (!b || b.hidden) return false; b.click(); const vis = id => document.getElementById(id).offsetParent !== null; return vis('tgBox') && vis('tgAnnBox') && !vis('mTabs'); });
    await pg.waitForTimeout(400); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/${pg.md}-ann.png` });
    return r;
  };
  // 📌 закладка: забирає зі сторінки фільму назву, опис, постер і кадри, панель приймає вставку
  const grabOk = async pg => {
    const href = await pg.evaluate(() => document.getElementById('anBm').getAttribute('href'));
    const film = await pg.context().newPage();
    const png = fs.readFileSync(path.join(__dirname, '..', 'public/assets/icons/apple-touch-icon.png'));
    await film.route('https://uakino.best/**', r => (/png$/.test(r.request().url()) ? r.fulfill({ contentType: 'image/png', body: png })
      : r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<h1>Дюна дивитися онлайн</h1><div class="fposter"><img src="/p.png"></div><div>Рік виходу: <a>2021</a></div><div class="full-text">Пустельна планета. https://x.example/a.jpg</div><div class="screens"><a href="/s1.png">1</a></div>' })));
    await film.goto('https://uakino.best/1-diuna.html');
    await film.evaluate(() => { navigator.clipboard.writeText = async t => { window.__copied = t; }; });
    await film.evaluate(decodeURIComponent(href.slice('javascript:'.length)));
    await film.locator('button', { hasText: 'Скопіювати' }).click();
    const data = await film.evaluate(() => window.__copied); await film.close();
    const r = await pg.evaluate(t => {
      const dt = new DataTransfer(); dt.setData('text/plain', t);
      document.getElementById('anPaste').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      return { title: document.getElementById('anTitle').value, cap: document.getElementById('anCap').value, imgs: document.querySelectorAll('#anPv img').length, shots: document.querySelectorAll('#anShots .sh').length };
    }, data);
    r.title === 'Дюна' && r.shots === 1 && r.imgs === 2 && /2021/.test(r.cap) && /Пустельна планета\./.test(r.cap) && !/x\.example/.test(r.cap)
      ? ok('закладка «В анонс» забирає фільм, панель показує постер і кадр') : fail('закладка: ' + JSON.stringify(r) + ' ' + String(data).slice(0, 200));
  };
  const sonyahOk = async pg => {
    await pg.evaluate(() => document.querySelector('#mTabs [data-g=ai]').click()); await pg.waitForTimeout(1200);
    const r = await pg.evaluate(() => ({ pre: document.querySelectorAll('#aiPresets button').length, polite: document.getElementById('aiPolite').checked }));
    if (process.env.SHOTS) await pg.locator('#aiExtraBox').screenshot({ path: `${process.env.SHOTS}/extra.png` });
    r.pre >= 8 && r.polite ? ok('картки Соняха намальовані') : fail('картки Соняха порожні: ' + JSON.stringify(r));
  };
  const md = await open('панель модера', '/auth/dev?login=test_mod'); md.md = 'mod';
  const mg = await allTabs(md);
  await sonyahOk(md);
  ['fans', 'keys', 'diag'].every(g => mg.includes(g)) && !mg.includes('mods') && !mg.includes('tg') && await annTab(md) ? ok('модер бачить свої вкладки: ' + mg.join(', ')) : fail('вкладки модера: ' + mg.join(', '));
  await post('/api/mods/test_mod', { super: true }, ck);
  const spg = await open('панель супер-модера', '/auth/dev?login=test_mod'); spg.md = 'super';
  const sg = await allTabs(spg);
  ['mods', 'zones', 'voice', 'coop', 'mono', 'keys', 'diag'].every(g => sg.includes(g)) && await annTab(spg) && !sg.includes('sec') && !sg.includes('links') ? ok('супер-модер бачить усе, крім ключів: ' + sg.join(', ')) : fail('вкладки супер-модера: ' + sg.join(', '));
  await grabOk(spg);
  await post('/api/mods/test_mod', { super: false }, ck);
  await open('оверлей', `/overlay?key=${encodeURIComponent(KEY)}`, { viewport: { width: 1920, height: 1080 } });
  await open('Тільки для тебе', `/private?key=${encodeURIComponent(KEY)}`);
  await open('голосовий помічник', `/voice?key=${encodeURIComponent(KEY)}`);
  await open('сторінка налаштувань', '/setup');
  await browser.close();
  if (errs.length) for (const e of errs) fail('помилка в браузері — ' + e); else ok('у браузері жодної помилки JavaScript');
  finish();
})().catch(e => { fail(e.stack || e.message); finish(); });

async function finish() {
  const out = srv ? srv.out : '';
  await stop();
  if (/TypeError|ReferenceError|SyntaxError/.test(out)) fail('у журналі сервера є помилки коду:\n' + out.split('\n').filter(l => /Error/.test(l)).slice(0, 10).join('\n'));
  if (bad) { console.log(`\n${bad} проблем(и)`); process.exit(1); }
  console.log('\nВсе працює');
  process.exit(0);
}
