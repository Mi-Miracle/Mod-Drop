// 🔐 Автотест безпеки: друге підтвердження, «вийти скрізь», сповіщення про новий пристрій, сейф файлів,
// зашифрований чат модерів, захист сторінок (CSP), зміна майстер-пароля з перешифруванням, підпис оновлень.
// Запуск у чистій копії: TEST_FRESH=1 node test/security.js   (TEST_FRESH стирає data/ і uploads/ цієї копії!)
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data'), UP = path.join(ROOT, 'uploads');
const PORT = +process.env.TEST_PORT || 3398, BASE = `http://localhost:${PORT}`;
const PW = 'test-pass-123', PW2 = 'new-pass-456';
const CALLS = path.join(os.tmpdir(), 'md-test-calls.log');
const twofa = require(path.join(ROOT, 'lib', 'twofa.js'));
const cs = require(path.join(ROOT, 'lib', 'codesign.js'));
let bad = 0, srv = null;
const fail = m => { bad++; console.log('❌ ' + m); };
const ok = m => console.log('✅ ' + m);
const check = (cond, m, extra = '') => (cond ? ok(m) : fail(m + (extra ? ' — ' + extra : '')));
const sleep = ms => new Promise(r => setTimeout(r, ms));

function start(env = {}) {
  srv = spawn(process.execPath, ['-r', path.join(__dirname, 'mock.js'), 'server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), NO_OPEN: '1', MODDROP_NO_AUTOUPDATE: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.out = ''; srv.stdout.on('data', d => { srv.out += d; }); srv.stderr.on('data', d => { srv.out += d; });
  return (async () => { for (let i = 0; i < 80; i++) { try { const r = await fetch(BASE + '/api/ping'); if (r.status < 500 || r.status === 503) return; } catch {} await sleep(250); } throw new Error('сервер не запустився:\n' + srv.out); })();
}
async function stop() { if (!srv) return; const p = srv; srv = null; p.kill('SIGINT'); await new Promise(r => { p.on('exit', r); setTimeout(r, 4000); }); }

// простий «браузер»: тримає cookie, може вдавати запит через тунель (не з цього ПК)
function client(remote) {
  const jar = new Map();
  const hdr = () => ({ ...(jar.size ? { Cookie: [...jar].map(([k, v]) => k + '=' + v).join('; ') } : {}), ...(remote ? { 'X-Forwarded-For': '203.0.113.7', 'X-Forwarded-Proto': 'https', 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile' } : {}) });
  const take = r => { for (const c of (r.headers.getSetCookie ? r.headers.getSetCookie() : [])) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (/Max-Age=0|expires=Thu, 01 Jan 1970/i.test(c) || v === '') jar.delete(k); else jar.set(k, v); } return r; };
  return {
    jar,
    get: (u, h = {}) => fetch(BASE + u, { redirect: 'manual', headers: { ...hdr(), ...h } }).then(take),
    post: (u, body, h = {}) => fetch(BASE + u, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json', Origin: BASE, ...hdr(), ...h }, body: JSON.stringify(body || {}) }).then(take),
    form: (u, body) => fetch(BASE + u, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...hdr() }, body: new URLSearchParams(body).toString() }).then(take),
  };
}
const totpNow = (secret, d = 0) => twofa.hotp(secret, twofa.stepNow() + d);

(async () => {
  // ═════ 0) підпис оновлень (без сервера) ═════
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-sign-'));
    fs.mkdirSync(path.join(dir, 'lib')); fs.writeFileSync(path.join(dir, 'server.js'), 'ok'); fs.writeFileSync(path.join(dir, 'lib', 'a.js'), 'a');
    const k = cs.generate(), m = { sha: 'a'.repeat(40), version: '9.9.9', files: cs.treeHashes(dir) };
    const sig = cs.sign(m, k.privateKey), other = cs.generate();
    check(cs.verify(m, sig, k.publicKey) && !cs.verify(m, sig, other.publicKey), 'підпис: свій ключ підходить, чужий — ні');
    check(!cs.verify({ ...m, files: { ...m.files, 'server.js': '0'.repeat(64) } }, sig, k.publicKey), 'підпис: змінений список файлів не проходить');
    fs.writeFileSync(path.join(dir, 'lib', 'a.js'), 'evil'); fs.writeFileSync(path.join(dir, 'extra.js'), 'x');
    const diff = cs.compareTree(dir, m.files);
    check(diff.some(x => /змінено lib\/a\.js/.test(x)) && diff.some(x => /зайвий extra\.js/.test(x)), 'підпис: підмінений і зайвий файл в архіві видно');
    const sums = 'abc  ModDrop-exe.zip\n', ss = cs.signSums(sums, k.privateKey);
    check(cs.verifySums(sums, ss, k.publicKey) && !cs.verifySums(sums.replace('abc', 'abd'), ss, k.publicKey), 'підпис контрольних сум релізу');
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (fs.existsSync(path.join(DATA, 'config.enc'))) {
    if (process.env.TEST_FRESH !== '1') { console.log('⚠️  У data/ вже є налаштування — запусти з TEST_FRESH=1 у копії проєкту'); process.exit(2); }
    fs.rmSync(DATA, { recursive: true, force: true }); fs.rmSync(UP, { recursive: true, force: true });
  }
  try { fs.unlinkSync(CALLS); } catch {}

  // ═════ 1) запуск ═════
  await start();
  const ir = await fetch(BASE + '/setup/api/init', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify({ password: PW, config: { channel: 'mi_miracle', twitchClientId: 'cid12345', twitchClientSecret: 'secret12345', devLogin: true, ngrokEnabled: false } }) });
  if (!ir.ok) throw new Error('init ' + ir.status);
  await stop();
  const { Store } = require(path.join(ROOT, 'lib', 'store.js'));
  const st = new Store(path.join(DATA, 'config.enc')); const c0 = await st.load(PW);
  c0.tg = { ...(c0.tg || {}), token: '123:abc', backup: { ...((c0.tg || {}).backup || {}), chat: '555111' } };
  await st.save(c0, PW);
  await start({ MASTER_PASSWORD: PW }); await sleep(800);

  // ═════ 2) захист сторінок ═════
  {
    const r = await fetch(BASE + '/');
    const h = r.headers.get('content-security-policy') || '', html = await r.text();
    const nonce = (/'nonce-([^']+)'/.exec(h) || [])[1];
    const scripts = html.match(/<script\b[^>]*>/g) || [];
    check(nonce && scripts.length > 3 && scripts.every(s => s.includes(`nonce="${nonce}"`)), 'CSP: кожен скрипт панелі з одноразовим ключем', h.slice(0, 80));
    check(/object-src 'none'/.test(h) && /frame-ancestors 'self'/.test(h) && !/unsafe-eval/.test(h) && !/script-src[^;]*unsafe-inline/.test(h), 'CSP: без unsafe-inline/eval для скриптів, без плагінів');
    check(!/\son[a-z]+="/i.test(html.replace(/<meta[^>]*>/g, '')), 'панель: жодних вбудованих onclick');
    const ov = await fetch(BASE + '/overlay?key=x'); check(/'nonce-/.test(ov.headers.get('content-security-policy') || ''), 'CSP: оверлей теж');
    const js = fs.readFileSync(path.join(ROOT, 'public', 'assets', 'render.js'), 'utf8');
    check(/sandbox\(f\)/.test(js) && /allow-scripts allow-same-origin/.test(js) && !/allow-top-navigation/.test(js), 'плеєри з дропів у пісочниці без переходу зі сторінки');
  }

  // ═════ 3) друге підтвердження ═════
  const pc = client(false);
  await pc.get('/auth/local');
  const other = client(false); await other.get('/auth/local');
  check((await other.get('/api/state')).status === 200, 'стрімер з ПК входить без коду');
  const b = await (await pc.post('/api/sec/totp/begin')).json();
  const secret = b.secret.replace(/\s/g, '');
  check(/^otpauth:\/\/totp\//.test(b.uri) && /<svg/.test(b.svg), 'автентифікатор: QR і ключ');
  check((await pc.post('/api/sec/totp/confirm', { code: '000000' })).status === 400, 'неправильний перший код не вмикає');
  const cf = await (await pc.post('/api/sec/totp/confirm', { code: totpNow(secret) })).json();
  const codes = cf.codes || [];
  check(cf.ok && codes.length === 8 && cf.sec.totp, 'автентифікатор увімкнено, 8 резервних кодів');
  check((await pc.get('/api/state')).status === 200, 'поточний вхід лишається');
  check((await other.get('/api/state')).status === 401, 'інші входи стрімера (без підтвердження) завершено');

  async function remoteLogin(rc) {
    const l = await rc.get('/auth/login');
    const state = new URL(l.headers.get('location')).searchParams.get('state');
    return rc.get(`/auth/callback?code=abc&state=${encodeURIComponent(state)}`);
  }
  const ph = client(true);
  const cb = await remoteLogin(ph);
  check(/twofa=1/.test(cb.headers.get('location') || ''), 'Twitch-вхід з телефона → просить друге підтвердження', cb.headers.get('location'));
  const me1 = await (await ph.get('/api/me')).json();
  check(!me1.user && me1.twofa, 'до підтвердження — не в панелі');
  check((await ph.get('/api/state')).status === 401 && (await ph.get('/api/sec')).status === 401, 'до підтвердження ключі й налаштування недоступні');
  const tf = await (await ph.get('/auth/2fa')).json();
  check(tf.pending && tf.totp && tf.recovery, 'екран підтвердження знає способи');
  check((await ph.post('/auth/2fa/code', { code: '111111' })).status === 401, 'неправильний код відхилено');
  const okc = await ph.post('/auth/2fa/code', { code: totpNow(secret, 1) });
  check(okc.status === 200 && (await ph.get('/api/state')).status === 200, 'правильний код — вхід у панель стрімера');
  check((await ph.post('/auth/2fa/code', { code: totpNow(secret, 1) })).status === 401, 'той самий код удруге не спрацьовує');

  // ═════ 4) сповіщення про новий пристрій + «Це не я → вийти скрізь» ═════
  await sleep(1500);
  const calls = fs.existsSync(CALLS) ? fs.readFileSync(CALLS, 'utf8') : '';
  const tgMsg = calls.split('\n').find(l => l.startsWith('TG sendMessage') && /нового пристрою/.test(l)) || '';
  const killUrl = (/"url":"([^"]*\/auth\/kill\?t=[^"]+)"/.exec(tgMsg) || [])[1] || '';
  check(tgMsg && /Android/.test(tgMsg) && killUrl, 'Telegram: «новий пристрій» з браузером і кнопкою «Це не я»', tgMsg.slice(0, 120));
  const t = new URL(killUrl || BASE + '/auth/kill?t=').searchParams.get('t');
  const kg = await fetch(BASE + '/auth/kill?t=' + t);
  check(kg.ok && /<form/.test(await kg.text()) && (await ph.get('/api/state')).status === 200, '«вийти скрізь» за посиланням: відкриття лише показує кнопку');
  const kp = await client(true).form('/auth/kill', { t });
  check(kp.ok && /вийшло/.test(await kp.text()), '«вийти скрізь» виконано');
  check((await ph.get('/api/state')).status === 401 && (await pc.get('/api/state')).status === 401, 'усі сесії стрімера завершено');
  check((await client(true).form('/auth/kill', { t })).status === 400, 'посилання одноразове');

  // ═════ 5) резервний код ═════
  const ph2 = client(true);
  await remoteLogin(ph2);
  check((await ph2.post('/auth/2fa/code', { code: codes[0].toLowerCase() })).status === 200, 'резервний код входить');
  const ph3 = client(true); await remoteLogin(ph3);
  check((await ph3.post('/auth/2fa/code', { code: codes[0] })).status === 401, 'резервний код одноразовий');
  const mod = client(true); await mod.get('/auth/dev?login=test_mod');
  check((await mod.get('/api/state')).status === 200, 'модерів друге підтвердження не зачіпає');
  check((await mod.get('/api/sec')).status === 403, 'модер не бачить налаштувань безпеки');

  // ═════ 6) шифрування чату модерів ═════
  const pc2 = client(false); await pc2.get('/auth/local');
  const kid = crypto.randomBytes(8).toString('hex');
  check((await pc2.post('/api/sec/e2e', { on: true, kid })).ok, 'стрімер вмикає шифрування чату (сервер отримує лише відбиток)');
  check((await mod.post('/api/modchat', { text: 'таємниця' })).status === 400, 'відкритий текст у зашифрований чат не приймається');
  const enc = { kid, iv: crypto.randomBytes(12).toString('base64url'), ct: crypto.randomBytes(40).toString('base64url') };
  check((await mod.post('/api/modchat', { enc })).ok, 'зашифроване повідомлення приймається');
  check((await mod.post('/api/modchat', { enc: { ...enc, kid: 'ffffffffffffffff' } })).status === 400, 'повідомлення старим ключем відхилено');
  check(((await (await mod.get('/api/me')).json()).e2e || {}).kid === kid, 'модер дізнається відбиток поточного ключа');

  // ═════ 7) сейф файлів ═════
  const plain = crypto.randomBytes(300000);
  const marker = Buffer.from('MODDROP-PLAINTEXT-MARKER-' + crypto.randomBytes(6).toString('hex'));
  marker.copy(plain, 1000);
  const name = crypto.randomBytes(12).toString('hex') + '.png';
  fs.writeFileSync(path.join(UP, name), plain);
  for (let i = 0; i < 20 && fs.existsSync(path.join(UP, name)); i++) await sleep(500);
  const sealed = path.join(UP, name + '.mdv');
  check(!fs.existsSync(path.join(UP, name)) && fs.existsSync(sealed), 'файл модера сам ховається в сейф за кілька секунд');
  check(!fs.readFileSync(sealed).includes(marker), 'на диску вмісту файлу не видно');
  const got = Buffer.from(await (await fetch(BASE + '/media/' + name)).arrayBuffer());
  check(got.equals(plain), 'оверлей отримує файл як був');
  const rr = await fetch(BASE + '/media/' + name, { headers: { Range: 'bytes=70000-140000' } });
  check(rr.status === 206 && Buffer.from(await rr.arrayBuffer()).equals(plain.subarray(70000, 140001)), 'перемотка (Range) працює з сейфа');
  const sec = await (await pc2.get('/api/sec')).json();
  check(sec.vault && sec.fileHours === 24, 'вкладка «Безпека»: сейф увімкнено, зберігати 24 год');

  // ═════ 7½) автентифікатор модерів ═════
  {
    const LF = path.join(os.tmpdir(), 'md-test-twlogin.txt');
    const g1 = client(true); await g1.get('/auth/dev?login=good_mod');
    const g2 = client(true); await g2.get('/auth/dev?login=good_mod');
    await pc2.post('/api/mods/good_mod', { status: 'allow' });
    check((await (await g1.get('/api/my2fa')).json()).policy === 'off', 'за замовчуванням код для модерів вимкнено (лише Twitch)');
    await pc2.post('/api/sec/settings', { modTfa: 'optional' });
    const my = await (await g1.get('/api/my2fa')).json();
    check(my.policy === 'optional' && !my.on, 'модер: автентифікатор за бажанням');
    const mb = await (await g1.post('/api/my2fa/begin')).json(), msec = mb.secret.replace(/\s/g, '');
    const mc = await (await g1.post('/api/my2fa/confirm', { code: totpNow(msec) })).json();
    check(mc.ok && mc.codes.length === 8 && mc.me.on, 'модер підключив свій автентифікатор, 8 резервних кодів');
    check((await g1.get('/api/state')).status === 200 && (await g2.get('/api/state')).status === 401, 'його інші входи без коду завершено');
    const ml = await (await pc2.get('/api/sec')).json();
    check(ml.mods.some(m => m.login === 'good_mod' && m.tfa === true) && !JSON.stringify(ml).includes(msec), 'стрімер бачить «🔐», але не секрет модера');
    fs.writeFileSync(LF, 'good_mod');
    const gr = client(true), cbm = await remoteLogin(gr);
    check(/twofa=1/.test(cbm.headers.get('location') || ''), 'Twitch-вхід модера з кодом → просить код');
    check((await gr.get('/api/state')).status === 401 && (await (await gr.get('/auth/2fa')).json()).mod, 'до коду модер не в панелі');
    check((await gr.post('/auth/2fa/code', { code: '222222' })).status === 401, 'неправильний код модера відхилено');
    check((await gr.post('/auth/2fa/code', { code: totpNow(msec, 1) })).status === 200 && (await gr.get('/api/state')).status === 200, 'правильний код — модер у панелі');
    // обов'язково для всіх
    await pc2.post('/api/sec/settings', { modTfa: 'required' });
    const lz = client(true); await lz.get('/auth/dev?login=lazy_mod');
    const lzme = await (await lz.get('/api/me')).json();
    const lzs = await lz.get('/api/state');
    check(lzme.needTfa && lzs.status === 403 && (await lz.get('/api/my2fa')).status === 200, '«обовʼязково»: модер без автентифікатора бачить лише його підключення');
    check((await lz.post('/api/modchat', { text: 'x' })).status === 403, '…і нічого не може надіслати');
    check((await gr.post('/api/my2fa/off', { code: totpNow(msec, 2) })).status === 400, '«обовʼязково»: вимкнути собі не можна');
    // загубив телефон → стрімер скидає
    check((await pc2.post('/api/mods/good_mod/reset2fa')).ok && (await gr.get('/api/state')).status === 401, 'стрімер скидає автентифікатор модера — модера виходить');
    await pc2.post('/api/sec/settings', { modTfa: 'optional' });
    fs.rmSync(LF, { force: true });
  }

  // ═════ 8) зміна майстер-пароля з перешифруванням ═════
  const adm = client(false);
  await adm.post('/setup/api/unlock', { password: PW });
  check((await adm.post('/setup/api/rekey', { current: 'wrong-pass', next: PW2 })).status === 400, 'без правильного поточного пароля не міняється');
  const rk = await (await adm.post('/setup/api/rekey', { current: PW, next: PW2, logoutAll: true })).json();
  check(rk.ok && rk.files >= 1, 'пароль змінено, файли перешифровано', JSON.stringify(rk));
  check(Buffer.from(await (await fetch(BASE + '/media/' + name)).arrayBuffer()).equals(plain), 'файл читається новим ключем');
  check((await mod.get('/api/state')).status === 401, '«вийти всім»: модери теж вийшли');
  await stop();
  let oldOk = true; try { await new Store(path.join(DATA, 'config.enc')).load(PW); } catch { oldOk = false; }
  check(!oldOk, 'старий пароль більше не відкриває налаштування');
  check(!fs.readdirSync(DATA).some(f => /\.old$/.test(f)), 'копій під старим паролем не лишилось');
  const encFiles = fs.readdirSync(DATA).filter(f => /\.enc$/.test(f) && f !== 'config.enc');
  let encOk = true; for (const f of encFiles) { try { await new Store(path.join(DATA, f)).load(PW); encOk = false; } catch {} }
  check(encOk, 'журнал і чат (знімки .enc) — тільки новим паролем');
  await start({ MASTER_PASSWORD: PW2 }); await sleep(800);
  check(Buffer.from(await (await fetch(BASE + '/media/' + name)).arrayBuffer()).equals(plain), 'після перезапуску з новим паролем усе на місці');
  await stop();

  console.log(bad ? `\n❌ Помилок: ${bad}` : '\nУсе безпечно');
  process.exit(bad ? 1 : 0);
})().catch(async e => { console.error(e); if (srv) console.error(srv.out.slice(-3000)); await stop(); process.exit(1); });
