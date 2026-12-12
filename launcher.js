// Запускає server.js:
//  1) перед стартом перевіряє GitHub і сам ставить нову версію (автооновлення);
//  2) перезапускає сервер після оновлення з налаштувань (код виходу 42).
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const DATA = path.join(__dirname, 'data');
const SETTINGS = path.join(DATA, 'launcher.json');   // не секретні налаштування запуску (без шифрування)
const readSettings = () => { try { return JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch { return {}; } };
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what + ': час вийшов')), ms))]);

async function autoUpdate() {
  if (process.env.MODDROP_NO_AUTOUPDATE === '1' || readSettings().autoUpdate === false) {
    console.log('⏭  Автооновлення вимкнено в налаштуваннях');
    return;
  }
  let updater;
  try { updater = require('./lib/updater'); } catch { return; }
  try {
    console.log('🔄 Перевіряю оновлення на GitHub…');
    const local = updater.readLocal(__dirname);
    const remote = await withTimeout(updater.fetchRemote(), 12000, 'GitHub');
    if (!updater.isNewer(remote, local)) { console.log('✅ У тебе остання версія'); return; }
    const failed = updater.readFailed(__dirname);
    if (failed && failed.sha && failed.sha === remote.sha) { console.log(`⏭  Версія ${remote.sha.slice(0, 7)} уже не запустилась у тебе — чекаю на наступну`); return; }
    const chk = await withTimeout(updater.fetchChecks(remote.sha), 12000, 'GitHub').catch(() => ({ state: 'none' }));
    if (chk.state === 'failed') { console.log(`⏭  Нова версія ${remote.sha.slice(0, 7)} не пройшла автотест на GitHub — не ставлю, чекаю на виправлену`); return; }
    if (chk.state === 'pending') { console.log(`⏳ Нова версія ${remote.sha.slice(0, 7)} ще проходить автотест — поставлю наступного разу`); return; }
    const when = remote.date ? new Date(remote.date).toLocaleString('uk-UA') : '';
    console.log(`⬇️  Знайдено нову версію ${remote.sha.slice(0, 7)} (${when}): ${remote.message || ''}`);
    fs.mkdirSync(DATA, { recursive: true });
    // ✍️ підпис версії (коли стрімер створив ключ): без правильного підпису не ставимо
    const gate = updater.signGate ? await withTimeout(updater.signGate(remote.sha, __dirname), 15000, 'Підпис') : { ok: true };
    if (!gate.ok) { console.log('⏭  ' + gate.reason); return; }
    const zip = path.join(DATA, 'update.zip');
    await withTimeout(updater.download(remote.sha, zip), 120000, 'Завантаження');
    console.log('📦 Встановлюю…' + (gate.signed ? ' (підпис ✅)' : ''));
    const { depsChanged } = updater.installFromZip(zip, __dirname, m => console.log('   ', m), gate.manifest || null);
    fs.rmSync(zip, { force: true });
    if (depsChanged) { console.log('📚 Оновлюю залежності (npm install)…'); await updater.npmInstall(__dirname); }
    fs.writeFileSync(path.join(__dirname, 'version.json'), JSON.stringify({ date: remote.date, sha: remote.sha, branch: remote.branch }, null, 2));
    try { const p = updater.readPending(__dirname); if (p) updater.markPending(__dirname, { ...p, to: remote.sha }); } catch {}
    console.log('✅ Оновлено до нової версії!\n');
  } catch (e) {
    // без інтернету чи при збої просто запускаємо поточну версію
    console.log(`⚠️  Автооновлення не вдалося (${e.message}) — запускаю поточну версію\n`);
  }
}

// 🛡 Автоперезапуск: якщо програма впала посеред стріму, запускаємо її знову.
// Майстер-пароль сервер передає сюди через IPC і він живе лише в пам'яті цього процесу,
// тож після перезапуску (збій чи оновлення) вводити його знову не треба. На диск він не пишеться.
let restarted = false, child = null, pw = null, crashes = [], restarts = 0, stopping = false;
const CRASH_LOG = path.join(DATA, 'crash.log');
function logCrash(msg) {
  try {
    fs.mkdirSync(DATA, { recursive: true });
    let old = []; try { old = fs.readFileSync(CRASH_LOG, 'utf8').split('\n').filter(Boolean); } catch {}
    fs.writeFileSync(CRASH_LOG, [...old.slice(-49), JSON.stringify({ at: Date.now(), kind: 'launcher', msg })].join('\n') + '\n');
  } catch {}
}
// ↩️ перша хвилина нової версії: якщо впаде — відкат
const HEALTHY_MS = 90 * 1000;
let probation = null;
function startProbation() {
  let up; try { up = require('./lib/updater'); } catch { return; }
  const p = up.readPending(__dirname);
  if (!p) return;
  probation = { started: Date.now(), timer: setTimeout(() => { try { up.clearPending(__dirname); up.clearFailed(__dirname); } catch {} probation = null; console.log('✅ Нова версія працює стабільно'); }, HEALTHY_MS) };
}
async function tryRollback(reason) {
  if (!probation || Date.now() - probation.started > HEALTHY_MS) return false;
  clearTimeout(probation.timer); probation = null;
  let up; try { up = require('./lib/updater'); } catch { return false; }
  try {
    const r = up.rollback(__dirname, reason);
    if (!r) return false;
    console.log('\n↩️  Нова версія впала одразу після оновлення — повертаю попередню…');
    logCrash('нова версія не запустилась, повернуто попередню: ' + reason);
    if (r.depsChanged) { console.log('📚 Повертаю залежності (npm install)…'); await up.npmInstall(__dirname).catch(e => console.log('   npm:', e.message)); }
    console.log('✅ Попередню версію повернуто. Ця нова версія більше не ставитиметься сама — дочекайся наступної.\n');
    return true;
  } catch (e) { console.log('⚠️  Відкат не вдався:', e.message); return false; }
}
function run() {
  startProbation();
  child = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env, MODDROP_LAUNCHER: '1', MODDROP_RESTARTS: String(restarts), ...(restarted ? { NO_OPEN: '1' } : {}), ...(pw ? { MODDROP_RESUME: '1' } : {}) },
  });
  child.on('message', m => {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'unlock' && typeof m.pw === 'string') pw = m.pw;
    else if (m.type === 'lock') pw = null;
    else if (m.type === 'ready' && pw) { try { child.send({ type: 'unlock', pw }); } catch {} }
    else if (m.type === 'status') { if (typeof m.url === 'string' && /^http:\/\/localhost:\d+$/.test(m.url)) appUrl = m.url; if (typeof m.tip === 'string') { try { fs.writeFileSync(TIP, m.tip.slice(0, 63)); } catch {} } }
    else if (m.type === 'tray') { if (m.on) trayOn(); else trayOff(); }
  });
  child.on('exit', (code, signal) => {
    child = null;
    if (stopping) return process.exit(0);
    if (code === 42) { console.log('\n♻️  Оновлення встановлено — перезапускаю…\n'); restarted = true; if (probation) { clearTimeout(probation.timer); probation = null; } return setTimeout(run, 800); }
    if (code === 0) return process.exit(0);   // звичайне закриття
    if (code === 3) return process.exit(3);   // порт зайнятий — перезапуск не допоможе
    // збій одразу після оновлення — повертаємо попередню версію й запускаємо її
    if (probation && Date.now() - probation.started < HEALTHY_MS) {
      const why = signal ? 'сигнал ' + signal : 'код ' + code;
      return tryRollback(why).then(ok => { if (ok) { restarted = true; setTimeout(run, 800); } else onCrash(code, signal); });
    }
    onCrash(code, signal);
  });
}
function onCrash(code, signal) {
  {
    // збій: перезапускаємо, але якщо падає знову й знову — зупиняємось, щоб не крутитися безкінечно
    const now = Date.now();
    crashes = crashes.filter(t => now - t < 120000); crashes.push(now);
    logCrash(`server.js завершився з помилкою (${signal ? 'сигнал ' + signal : 'код ' + code})`);
    if (crashes.length > 4) {
      console.log('\n⛔ Програма падає знову й знову — зупиняюсь. Причина в data/crash.log або вище в цьому вікні.');
      logCrash('забагато збоїв поспіль — автоперезапуск зупинено');
      return process.exit(code || 1);
    }
    restarts++; restarted = true;
    const wait = 1000 * crashes.length;
    console.log(`\n🛡  Програма впала (${signal || 'код ' + code}) — перезапускаю через ${wait / 1000} с…\n`);
    setTimeout(run, wait);
  }
}
const stop = () => { stopping = true; if (child) child.kill('SIGINT'); else process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// 📦 ModDrop.exe: у фоні, щоб не затримувати запуск. Перехід зі start.bat і нові версії самого exe
function exeSoon() {
  // 🧹 прибрати зайве з папки (файли для розробки, а з ModDrop.exe — старі start.bat)
  try { const gone = require('./lib/updater').tidy(__dirname); if (gone.length) console.log('🧹 Прибрав зайве з папки програми: ' + gone.join(', ')); } catch {}
  if (process.platform !== 'win32' || process.env.MODDROP_NO_AUTOUPDATE === '1' || readSettings().autoUpdate === false) return;
  setTimeout(async () => {
    let up; try { up = require('./lib/updater'); } catch { return; }
    try { const msg = await withTimeout(up.ensureExe(__dirname, m => console.log(m)), 15 * 60000, 'ModDrop.exe'); if (msg) console.log('\n📦 ' + msg + '\n'); }
    catch (e) { console.log('⚠️  ModDrop.exe:', e.message); }
  }, 20000);
}
// 🌻 значок у треї Windows: відкрити панель, налаштування, сховати консоль, перезапустити, вийти
let tray = null, appUrl = 'http://localhost:' + (process.env.PORT || 3000);
const TIP = path.join(DATA, 'tray.txt');
function trayOn() {
  if (tray || process.platform !== 'win32' || readSettings().tray === false) return;
  try {
    const { startTray } = require('./lib/tray'), { openApp } = require('./lib/appwin');
    fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(TIP, 'Mod Drop');
    const exe = path.join(__dirname, 'ModDrop.exe');
    tray = startTray({ exe: fs.existsSync(exe) ? exe : '', ico: path.join(__dirname, 'public', 'assets', 'app.ico'), tipFile: TIP, onCmd: c => {
      const asApp = readSettings().appWindow !== false;
      if (c === 'open') openApp(appUrl + '/', asApp);
      else if (c === 'setup') openApp(appUrl + '/setup', asApp);
      else if (c === 'restart') { if (child) { try { child.send({ type: 'restart' }); } catch {} } }
      else if (c === 'quit') { console.log('👋 Вихід з Mod Drop (з трею)'); trayOff(); stop(); }
    } });
  } catch (e) { console.log('⚠️  Значок у треї:', e.message); }
}
function trayOff() { if (tray) { tray.stop(); tray = null; } }
process.on('exit', trayOff);
autoUpdate().finally(() => { run(); exeSoon(); trayOn(); });
