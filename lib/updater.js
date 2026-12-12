// Автооновлення з GitHub: порівнює дату останнього коміту з датою встановленої версії.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const AdmZip = require('adm-zip');
const codesign = require('./codesign');

const OWNER = 'Mi-Miracle';
const REPO = 'Mod-Drop';
const REPO_URL = `https://github.com/${OWNER}/${REPO}`;
// не чіпаємо дані користувача і запущений start.bat (cmd читає .bat з диска під час роботи)
// і 📦 ModDrop.exe з його npm (вони оновлюються окремо, з релізу на GitHub)
const SKIP = new Set(['data', 'uploads', 'node_modules', '.git', 'start.bat', 'runtime', 'ModDrop.exe', 'ModDrop.new.exe', 'ModDrop.old.exe']);
const isExe = () => process.env.MODDROP_EXE === '1';
// файли для розробки (автотест, збірка exe, налаштування GitHub) — програмі не потрібні, не ставимо їх
const DEV = new Set(['.github', 'test', 'build', '.gitignore', '.gitattributes']);
// старі запускачі, коли вже є ModDrop.exe
const OLD_BAT = ['start.bat', 'start.bat.new', 'start.bat.new.bat'];
// прибирання папки програми: зайве для розробки, а з ModDrop.exe — ще й старі start.bat. Дані, ключі й копії не чіпає
function tidy(appDir) {
  const gone = [];
  const rm = n => { const p = path.join(appDir, n); if (!fs.existsSync(p)) return; try { fs.rmSync(p, { recursive: true, force: true }); gone.push(n); } catch {} };
  for (const n of DEV) rm(n);
  if (isExe() && fs.existsSync(path.join(appDir, 'ModDrop.exe'))) for (const n of OLD_BAT) rm(n);
  return gone;
}

function readLocal(appDir) {
  try { return JSON.parse(fs.readFileSync(path.join(appDir, 'version.json'), 'utf8')); }
  catch { return { date: null, sha: null }; }
}

const GH_HEADERS = { 'User-Agent': 'ModDrop-Updater', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };

async function fetchRemote() {
  const r1 = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}`, { headers: GH_HEADERS, signal: AbortSignal.timeout(10000) });
  if (r1.status === 404) throw new Error('Репозиторій не знайдено або він приватний');
  if (r1.status === 403 || r1.status === 429) throw new Error(`GitHub відхилив запит (${r1.status}) — можливо, ліміт запитів, спробуй пізніше`);
  if (!r1.ok) throw new Error('GitHub: ' + r1.status);
  const repo = await r1.json();
  const branch = repo.default_branch || 'main';
  const r2 = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/commits/${encodeURIComponent(branch)}`, { headers: GH_HEADERS, signal: AbortSignal.timeout(10000) });
  if (r2.status === 409) throw new Error('Репозиторій порожній — ще немає жодного коміту');
  if (!r2.ok) throw new Error('GitHub: ' + r2.status);
  const c = await r2.json();
  return {
    sha: c.sha, branch,
    date: (c.commit && (c.commit.committer || c.commit.author) || {}).date || null,
    message: String((c.commit && c.commit.message) || '').split('\n')[0].slice(0, 200),
    url: c.html_url || REPO_URL,
  };
}

// версія з package.json потрібного коміту
async function fetchVersion(sha) {
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${sha}/package.json`, { headers: { 'User-Agent': 'ModDrop-Updater' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return '';
    return String((await r.json()).version || '');
  } catch { return ''; }
}

// що змінилося між встановленою версією і новою (перші рядки описів комітів, новіші зверху)
async function fetchChanges(baseSha, headSha, branch) {
  try {
    const url = baseSha
      ? `https://api.github.com/repos/${OWNER}/${REPO}/compare/${baseSha}...${headSha}`
      : `https://api.github.com/repos/${OWNER}/${REPO}/commits?sha=${encodeURIComponent(branch || 'main')}&per_page=10`;
    const r = await fetch(url, { headers: GH_HEADERS, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return [];
    const j = await r.json();
    const list = Array.isArray(j) ? j : (j.commits || []).slice().reverse();
    return list.slice(0, 30).map(c => ({
      sha: c.sha.slice(0, 7),
      date: ((c.commit && (c.commit.committer || c.commit.author)) || {}).date || null,
      title: String((c.commit && c.commit.message) || '').split('\n')[0].slice(0, 200),
    })).filter(c => c.title && !/^(Merge|Delete|Create|Add files via upload)/.test(c.title));
  } catch { return []; }
}

// ✅ чи пройшла версія автотест на GitHub (GitHub Actions). 'ok' | 'failed' | 'pending' | 'none'
async function fetchChecks(sha) {
  try {
    const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/commits/${sha}/check-runs?per_page=30`, { headers: GH_HEADERS, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return { state: 'none' };
    const runs = (await r.json()).check_runs || [];
    if (!runs.length) return { state: 'none' };
    // збірка ModDrop.exe (📦) не впливає на те, чи ставити оновлення коду
    // ✍️ підпис перевіряє signGate окремо (він може чекати на підтвердження власника)
    for (let i = runs.length - 1; i >= 0; i--) if (/^📦|ModDrop\.exe|^✍️|Підпис|Вразлив/.test(runs[i].name || '')) runs.splice(i, 1);
    if (!runs.length) return { state: 'none' };
    const bad = runs.find(x => x.status === 'completed' && ['failure', 'timed_out', 'cancelled', 'action_required'].includes(x.conclusion));
    if (bad) return { state: 'failed', name: bad.name, url: bad.html_url || '' };
    if (runs.some(x => x.status !== 'completed')) return { state: 'pending' };
    return { state: 'ok' };
  } catch { return { state: 'none' }; }
}

// ↩️ Відкат: після встановлення лишаємо позначку; якщо нова версія впаде в першу хвилину — launcher поверне попередню
const pendingFile = appDir => path.join(appDir, 'data', 'update-pending.json');
const failedFile = appDir => path.join(appDir, 'data', 'update-failed.json');
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
function readPending(appDir) { return readJson(pendingFile(appDir)); }
function readFailed(appDir) { return readJson(failedFile(appDir)); }
function markPending(appDir, info) { fs.writeFileSync(pendingFile(appDir), JSON.stringify(info, null, 1)); }
function clearPending(appDir) { fs.rmSync(pendingFile(appDir), { force: true }); }
function clearFailed(appDir) { fs.rmSync(failedFile(appDir), { force: true }); }
// повертає попередню версію з резервної копії, яку зробив installFromZip
function rollback(appDir, reason) {
  const p = readPending(appDir);
  if (!p || !p.backup || !fs.existsSync(p.backup)) { clearPending(appDir); return null; }
  const newVer = readLocal(appDir);
  const depsChanged = deps(path.join(p.backup, 'package.json')) !== deps(path.join(appDir, 'package.json'));
  copyTree(p.backup, appDir, true);
  const failed = { sha: newVer.sha || p.to || '', version: p.toVersion || '', from: p.from || null, at: Date.now(), reason: String(reason || '').slice(0, 500) };
  fs.writeFileSync(failedFile(appDir), JSON.stringify(failed, null, 1));
  clearPending(appDir);
  return { failed, depsChanged };
}

function isNewer(remote, local) {
  if (!remote || !remote.date) return false;
  if (local.sha && remote.sha === local.sha) return false;
  if (!local.date) return true;
  return new Date(remote.date).getTime() > new Date(local.date).getTime();
}

// ═════ ✍️ Підпис: відкритий ключ і стан лежать у data/launcher.json (його читає і launcher до розблокування) ═════
// signKey — відкритий ключ; signConfirmed — уже бачили хоч одну правильно підписану версію: відтоді непідписане не ставимо
const LS = appDir => path.join(appDir, 'data', 'launcher.json');
function signState(appDir) {
  let j = {}; try { j = JSON.parse(fs.readFileSync(LS(appDir), 'utf8')); } catch {}
  return { key: typeof j.signKey === 'string' && j.signKey.length > 40 ? j.signKey : '', confirmed: j.signConfirmed === true, at: Number(j.signKeyAt) || 0, from: j.signKeyFrom === 'github' ? 'github' : 'own' };
}
function setSignState(appDir, patch) {
  let j = {}; try { j = JSON.parse(fs.readFileSync(LS(appDir), 'utf8')); } catch {}
  Object.assign(j, patch);
  fs.mkdirSync(path.dirname(LS(appDir)), { recursive: true });
  fs.writeFileSync(LS(appDir), JSON.stringify(j, null, 2));
}
const SIG_BRANCH = 'signatures';
// 📌 У кого ключа ще нема (усі, крім власника репозиторію): один раз беремо відкритий ключ автора з гілки signatures
// і закріплюємо його на ПК. Якщо колись хтось підмінить файл на GitHub — уже встановлені програми цього не приймуть.
async function autoPin(appDir) {
  if (signState(appDir).key) return false;
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${SIG_BRANCH}/pubkey.txt`, { headers: { 'User-Agent': 'ModDrop-Updater' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!r.ok) return false;
    const pub = (await r.text()).trim();
    if (!/^[A-Za-z0-9+/=]{40,120}$/.test(pub)) return false;
    codesign.fingerprint(pub); require('crypto').createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' });
    setSignState(appDir, { signKey: pub, signKeyFrom: 'github', signConfirmed: false, signKeyAt: Date.now() });
    console.log('✍️ Закріплено ключ підпису автора: ' + codesign.fingerprint(pub));
    return true;
  } catch { return false; }
}
// 'ok' | 'none' (підпису немає) | 'bad' (є, але не сходиться) | 'nokey' (ключ ще не створено) | 'error' (GitHub недоступний)
async function signatureFor(sha, appDir) {
  const st = signState(appDir);
  if (!st.key) return { state: 'nokey' };
  let r;
  try { r = await fetch(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${SIG_BRANCH}/sigs/${sha}.json`, { headers: { 'User-Agent': 'ModDrop-Updater' }, signal: AbortSignal.timeout(10000), cache: 'no-store' }); }
  catch (e) { return { state: 'error', error: e.message }; }
  if (r.status === 404) return { state: 'none' };
  if (!r.ok) return { state: 'error', error: 'GitHub: ' + r.status };
  let j; try { j = await r.json(); } catch { return { state: 'bad', error: 'підпис пошкоджено' }; }
  if (!j || j.sha !== sha || !j.files || typeof j.files !== 'object') return { state: 'bad', error: 'підпис не від цієї версії' };
  const m = { sha: j.sha, version: String(j.version || ''), files: j.files };
  if (!codesign.verify(m, j.sig, st.key)) return { state: 'bad', error: 'підпис не збігається з твоїм ключем' };
  return { state: 'ok', manifest: m };
}
// що робити з версією: { ok: true, manifest? } або { ok: false, reason }
async function signGate(sha, appDir) {
  await autoPin(appDir);
  const st = signState(appDir);
  const s = await signatureFor(sha, appDir);
  if (s.state === 'ok') { if (!st.confirmed) setSignState(appDir, { signConfirmed: true }); return { ok: true, manifest: s.manifest, signed: true }; }
  if (s.state === 'nokey') return { ok: true, signed: false };
  if (s.state === 'bad') return { ok: false, reason: '⛔ Підпис нової версії не сходиться (' + s.error + ') — не ставлю. Можливо, хтось підмінив код на GitHub.' };
  if (!st.confirmed) return { ok: true, signed: false };   // ключ створено, але GitHub ще не підписав жодної версії — працюємо як раніше
  if (s.state === 'error') return { ok: false, reason: '✍️ Не вдалося перевірити підпис (' + s.error + ') — спробую пізніше.' };
  return { ok: false, reason: '✍️ Нова версія ще не підписана. Якщо в GitHub увімкнено підтвердження — натисни Approve у вкладці Actions; інакше підпис з\'явиться за кілька хвилин.' };
}

async function download(sha, dest) {
  const r = await fetch(`https://codeload.github.com/${OWNER}/${REPO}/zip/${sha}`, { headers: { 'User-Agent': 'ModDrop-Updater' }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('Не вдалося завантажити архів: ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 200 * 1024 * 1024) throw new Error('Архів завеликий');
  fs.writeFileSync(dest, buf);
}

// шукає папку з проєктом усередині архіву (server.js + package.json)
function findRoot(dir, depth = 0) {
  if (fs.existsSync(path.join(dir, 'server.js')) && fs.existsSync(path.join(dir, 'package.json'))) return dir;
  if (depth >= 3) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory() && !SKIP.has(e.name)) { const r = findRoot(path.join(dir, e.name), depth + 1); if (r) return r; }
  }
  return null;
}

function copyTree(src, dst, skipTop) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipTop && (SKIP.has(e.name) || (skipTop === 'install' && DEV.has(e.name)))) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyTree(s, d, false); }
    else if (e.isFile()) fs.copyFileSync(s, d);
  }
}

const deps = p => { try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); return JSON.stringify(j.dependencies || {}); } catch { return ''; } };

// Встановлює оновлення з zip-файлу. Повертає { depsChanged }.
function installFromZip(zipPath, appDir, log = () => {}, manifest = null) {
  const work = path.join(appDir, 'data', 'update_tmp');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const zip = new AdmZip(zipPath);
  // захист від «zip slip»: усі шляхи мають лишатися всередині work
  for (const entry of zip.getEntries()) {
    const target = path.resolve(work, entry.entryName);
    if (!target.startsWith(path.resolve(work) + path.sep)) throw new Error('Небезпечний шлях в архіві: ' + entry.entryName);
  }
  zip.extractAllTo(work, true);
  const root = findRoot(work);
  if (!root) throw new Error('В архіві з GitHub не знайдено server.js — перевір, що файли проєкту лежать у репозиторії');
  if (!fs.existsSync(path.join(root, 'public', 'panel.html'))) throw new Error('Архів не схожий на Mod Drop (нема public/panel.html)');
  // ✍️ кожен файл має збігтися з підписаним списком
  const st = signState(appDir);
  if (manifest) {
    const bad = codesign.compareTree(root, manifest.files);
    if (bad.length) { fs.rmSync(work, { recursive: true, force: true }); throw new Error('архів не збігається з підписом (' + bad.slice(0, 3).join(', ') + (bad.length > 3 ? '…' : '') + ') — не ставлю'); }
    log('✍️ підпис перевірено: ' + Object.keys(manifest.files).length + ' файлів');
  } else if (st.key && st.confirmed) { fs.rmSync(work, { recursive: true, force: true }); throw new Error('версія без підпису — не ставлю'); }

  // резервна копія поточної версії
  const backup = path.join(appDir, 'data', 'backup-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(backup, { recursive: true });
  copyTree(appDir, backup, true);
  log('backup → ' + backup);
  // лишаємо дві останні копії
  const backups = fs.readdirSync(path.join(appDir, 'data')).filter(n => n.startsWith('backup-')).sort();
  for (const old of backups.slice(0, -2)) fs.rmSync(path.join(appDir, 'data', old), { recursive: true, force: true });

  const depsChanged = deps(path.join(root, 'package.json')) !== deps(path.join(appDir, 'package.json'));
  let toVersion = ''; try { toVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version || ''; } catch {}
  const fromV = readLocal(appDir); let fromVersion = ''; try { fromVersion = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8')).version || ''; } catch {}
  copyTree(root, appDir, 'install');
  markPending(appDir, { backup, at: Date.now(), from: { sha: fromV.sha || '', date: fromV.date || '', version: fromVersion }, toVersion });
  // якщо в новій версії змінився start.bat — кладемо поруч, щоб не зламати запущений
  const newBat = path.join(root, 'start.bat');
  if (fs.existsSync(newBat) && !isExe()) {
    const cur = path.join(appDir, 'start.bat');
    if (!fs.existsSync(cur) || fs.readFileSync(newBat, 'utf8') !== fs.readFileSync(cur, 'utf8')) fs.copyFileSync(newBat, path.join(appDir, 'start.bat.new'));
  }
  fs.rmSync(work, { recursive: true, force: true });
  return { depsChanged };
}

function npmInstall(appDir) {
  return new Promise((resolve, reject) => {
    let p;
    if (isExe()) {
      // ModDrop.exe сам працює як node, а npm лежить поруч у runtime/npm. Скрипти встановлення пропускаємо:
      // окремого node на ПК може не бути, а нашим залежностям вони не потрібні (готові збірки вже в пакетах)
      const cli = path.join(appDir, 'runtime', 'npm', 'bin', 'npm-cli.js');
      if (!fs.existsSync(cli)) return reject(new Error('немає runtime/npm поруч з ModDrop.exe — завантаж архів ModDrop-win-x64.zip ще раз'));
      p = spawn(process.execPath, [cli, 'install', '--no-audit', '--no-fund', '--omit=dev', '--ignore-scripts'], { cwd: appDir, stdio: 'inherit' });
    } else {
      const cmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      p = spawn(cmd, ['install', '--no-audit', '--no-fund', '--omit=dev'], { cwd: appDir, shell: process.platform === 'win32', stdio: 'inherit' });
    }
    const t = setTimeout(() => { p.kill(); reject(new Error('npm install завис')); }, 5 * 60 * 1000);
    p.on('exit', code => { clearTimeout(t); code === 0 ? resolve() : reject(new Error('npm install завершився з кодом ' + code)); });
    p.on('error', e => { clearTimeout(t); reject(e); });
  });
}

// ═════ 📦 ModDrop.exe: перехід з start.bat і оновлення самого exe з релізу GitHub ═════
const crypto = require('crypto');
const APP_DIR = path.join(__dirname, '..');
async function latestRelease() {
  const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`, { headers: GH_HEADERS, signal: AbortSignal.timeout(10000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub: ' + r.status);
  const j = await r.json();
  return { tag: j.tag_name, assets: Object.fromEntries((j.assets || []).map(a => [a.name, a.browser_download_url])) };
}
async function getBuf(url, max) {
  const r = await fetch(url, { headers: { 'User-Agent': 'ModDrop-Updater' }, redirect: 'follow', signal: AbortSignal.timeout(10 * 60000) });
  if (!r.ok) throw new Error('завантаження: ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > max) throw new Error('файл завеликий');
  return buf;
}
// контрольні суми з релізу: файл має збігтися байт у байт з тим, що зібрав GitHub
async function verified(rel, name, max) {
  if (!rel.assets[name] || !rel.assets['SHA256SUMS.txt']) throw new Error('у релізі немає ' + name);
  const sums = (await getBuf(rel.assets['SHA256SUMS.txt'], 64 * 1024)).toString('utf8');
  // ✍️ контрольні суми мають бути підписані ключем стрімера (коли підпис уже працює)
  const st = signState(APP_DIR);
  if (st.key) {
    const sigUrl = rel.assets['SHA256SUMS.txt.sig'];
    const sig = sigUrl ? (await getBuf(sigUrl, 4096)).toString('utf8') : '';
    if (sig && !codesign.verifySums(sums, sig, st.key)) throw new Error('підпис контрольних сум не сходиться — не ставлю ' + name);
    if (!sig && st.confirmed) throw new Error('реліз без підпису — не ставлю ' + name);
  }
  const want = (sums.split(/\r?\n/).map(l => l.trim().split(/\s+\*?/)).find(x => x[1] === name) || [])[0];
  if (!/^[a-f0-9]{64}$/i.test(want || '')) throw new Error('немає контрольної суми для ' + name);
  const buf = await getBuf(rel.assets[name], max);
  if (crypto.createHash('sha256').update(buf).digest('hex') !== want.toLowerCase()) throw new Error(name + ': контрольна сума не збіглась — файл пошкоджено, не ставлю');
  return buf;
}
function unzipTo(buf, dest, only) {
  const z = new AdmZip(buf);
  for (const e of z.getEntries()) {
    if (e.isDirectory) continue;
    const t = path.resolve(dest, e.entryName);
    if (!t.startsWith(path.resolve(dest) + path.sep)) throw new Error('небезпечний шлях в архіві');
    if (only && !only(e.entryName)) continue;
    const out = only ? path.join(dest, path.basename(e.entryName)) : t;   // вибрані файли кладемо без підпапок
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, e.getData());
  }
}
function shortcut(appDir) {
  return new Promise(res => {
    const ps = "$d=[Environment]::GetFolderPath('Desktop'); $s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $d 'Mod Drop.lnk')); $s.TargetPath=$env:MD_EXE; $s.WorkingDirectory=$env:MD_DIR; $s.IconLocation=$env:MD_EXE+',0'; $s.Description='Mod Drop'; $s.Save()";
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps], { env: { ...process.env, MD_EXE: path.join(appDir, 'ModDrop.exe'), MD_DIR: appDir }, stdio: 'ignore', windowsHide: true });
    p.on('exit', code => res(code === 0)); p.on('error', () => res(false));
  });
}
// викликає launcher після старту, у фоні. Повертає короткий підсумок або ''
async function ensureExe(appDir, log = () => {}) {
  if (process.platform !== 'win32' || process.env.MODDROP_NO_EXE === '1') return '';
  let want = 0; try { want = Number((JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8')).moddrop || {}).runtime) || 0; } catch {}
  const exePath = path.join(appDir, 'ModDrop.exe'), npmDir = path.join(appDir, 'runtime', 'npm');
  if (isExe()) {
    const have = Number(process.env.MODDROP_EXE_RUNTIME) || 0;
    const needExe = want > have && !fs.existsSync(path.join(appDir, 'ModDrop.new.exe')), needNpm = !fs.existsSync(path.join(npmDir, 'bin', 'npm-cli.js'));
    if (!needExe && !needNpm) return '';
    const rel = await latestRelease(); if (!rel) return '';
    if (needNpm) { log('📦 Докачую npm для оновлень…'); unzipTo(await verified(rel, 'ModDrop-npm.zip', 100 * 1024 * 1024), path.join(appDir, 'runtime')); }
    if (needExe) {
      log('📦 Є новий ModDrop.exe — завантажую…');
      const tmp = path.join(appDir, 'data', 'exe_tmp'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
      unzipTo(await verified(rel, 'ModDrop-exe.zip', 200 * 1024 * 1024), tmp, n => /(^|\/)ModDrop\.exe$/i.test(n));
      if (!fs.existsSync(path.join(tmp, 'ModDrop.exe'))) throw new Error('в архіві немає ModDrop.exe');
      fs.renameSync(path.join(tmp, 'ModDrop.exe'), path.join(appDir, 'ModDrop.new.exe')); fs.rmSync(tmp, { recursive: true, force: true });
      return 'новий ModDrop.exe стане до роботи після перезапуску програми';
    }
    return '';
  }
  // перехід зі start.bat: один раз докачуємо exe й npm і робимо ярлик на робочому столі
  if (fs.existsSync(exePath)) return '';
  const rel = await latestRelease(); if (!rel || !rel.assets['ModDrop-exe.zip']) return '';
  log('📦 Завантажую ModDrop.exe (Node.js тепер всередині програми)…');
  const tmp = path.join(appDir, 'data', 'exe_tmp'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  unzipTo(await verified(rel, 'ModDrop-exe.zip', 200 * 1024 * 1024), tmp, n => /(^|\/)ModDrop\.exe$/i.test(n));
  if (!fs.existsSync(path.join(tmp, 'ModDrop.exe'))) throw new Error('в архіві немає ModDrop.exe');
  unzipTo(await verified(rel, 'ModDrop-npm.zip', 100 * 1024 * 1024), path.join(appDir, 'runtime'));
  fs.renameSync(path.join(tmp, 'ModDrop.exe'), exePath); fs.rmSync(tmp, { recursive: true, force: true });
  const sc = await shortcut(appDir);
  return sc ? 'на робочому столі є ярлик «Mod Drop» — далі запускай програму ним (Node.js більше не потрібен)' : 'поруч з програмою є ModDrop.exe — далі запускай його (Node.js більше не потрібен)';
}

module.exports = { autoPin, signState, setSignState, signatureFor, signGate, OWNER, isExe, tidy, latestRelease, ensureExe, REPO, REPO_URL, readLocal, fetchRemote, fetchVersion, fetchChanges, fetchChecks, isNewer, download, installFromZip, npmInstall, readPending, readFailed, clearPending, clearFailed, markPending, rollback };
