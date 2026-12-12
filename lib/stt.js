// 🎙 Розпізнавання мови без Google: whisper.cpp на цьому ПК (офлайн).
// Потрібне там, де браузерне розпізнавання не працює: OBS-док, Vivaldi, Opera, Brave — вони не мають доступу до сервісу Google
// і одразу пишуть «network». Сторінка помічника записує звук сама й надсилає сюди WAV 16 кГц.
// Встановлюється однією кнопкою: програма whisper.cpp (~10 МБ) + модель (60 або 190 МБ) у data/whisper.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFile } = require('child_process');

const MODELS = {
  fast: { file: 'ggml-base-q5_1.bin', mb: 60, name: 'швидка' },
  accurate: { file: 'ggml-small-q5_1.bin', mb: 190, name: 'точна' },
};
const MODEL_URL = f => 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/' + f;
const PKG = process.platform === 'win32' ? 'whisper-bin-x64.zip' : process.platform === 'linux' ? 'whisper-bin-ubuntu-x64.tar.gz' : '';
// підказка-словник: whisper тоді пише «маскота», а не «москота», і «дроп», а не «дроб»
const CMD_PROMPT = 'Команди: кліп, мітка, повтор, скрін, титри, паніка, пауза, продовжити, наступний дроп, сховай усе, стерти малюнки, очистити чергу, увімкни прийом, вимкни прийом, модери, чат модерів, соняшник скажи.';

class STT {
  constructor({ dataDir }) {
    this.dir = path.join(dataDir, 'whisper');
    this.install = { state: 'idle', progress: 0, error: '', step: '' };
    this.queue = Promise.resolve();
    this.busy = 0;
  }
  get exe() {
    const name = process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli';
    const find = d => { try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isFile() && e.name.toLowerCase() === name) return p; if (e.isDirectory()) { const r = find(p); if (r) return r; } } } catch {} return ''; };
    return this._exe && fs.existsSync(this._exe) ? this._exe : (this._exe = find(path.join(this.dir, 'bin')));
  }
  modelPath(k) { return path.join(this.dir, MODELS[k].file); }
  model() { for (const k of ['accurate', 'fast']) if (fs.existsSync(this.modelPath(k))) return k; return ''; }
  ready() { return !!PKG && !!this.exe && !!this.model(); }
  status() { return { supported: !!PKG, ready: this.ready(), model: this.model(), install: this.install, models: Object.fromEntries(Object.entries(MODELS).map(([k, m]) => [k, { mb: m.mb, name: m.name, has: fs.existsSync(this.modelPath(k)) }])) }; }

  async installAll(which = 'fast') {
    if (this.install.state === 'running') return;
    if (!PKG) { this.install = { state: 'error', progress: 0, error: 'на цій системі офлайн-розпізнавання не підтримується', step: '' }; return; }
    const M = MODELS[which] || MODELS.fast;
    this.install = { state: 'running', progress: 0, error: '', step: 'програма' };
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      if (!this.exe) {
        const url = await latestAsset(PKG);
        const pkg = path.join(this.dir, PKG), bin = path.join(this.dir, 'bin');
        await download(url, pkg, p => { this.install.progress = Math.round(p * 10); });
        this.install.step = 'розпаковую';
        fs.rmSync(bin, { recursive: true, force: true }); fs.mkdirSync(bin, { recursive: true });
        await unpack(pkg, bin);
        fs.rmSync(pkg, { force: true }); this._exe = '';
        if (!this.exe) throw new Error('в архіві немає whisper-cli');
        if (process.platform !== 'win32') try { fs.chmodSync(this.exe, 0o755); } catch {}
      }
      this.install.step = `модель (${M.mb} МБ)`;
      const mp = this.modelPath(which in MODELS ? which : 'fast');
      if (!fs.existsSync(mp)) await download(MODEL_URL(M.file), mp, p => { this.install.progress = 10 + Math.round(p * 85); });
      this.install.step = 'перевірка'; this.install.progress = 97;
      this.stopServer(); await this.run(silenceWav(1), { prompt: '' });   // сервер запускається, модель вантажиться
      this.install = { state: 'done', progress: 100, error: '', step: '' };
    } catch (e) {
      this.install = { state: 'error', progress: 0, error: e.message, step: '' };
      console.error('Whisper install:', e.message);
    }
  }
  removeModel(k) { if (MODELS[k]) { this.stopServer(); fs.rmSync(this.modelPath(k), { force: true }); } }

  // WAV → текст. Запити йдуть по одному: whisper і так займає всі ядра
  transcribe(wav, { kind = 'cmd' } = {}) {
    if (!this.ready()) return Promise.reject(new Error('Офлайн-розпізнавання ще не встановлено'));
    if (this.busy > 3) return Promise.reject(new Error('Розпізнавання не встигає — спробуй ще раз'));
    this.busy++;
    const job = this.queue.then(() => this.run(wav, { prompt: kind === 'cmd' ? CMD_PROMPT : '' }));
    this.queue = job.catch(() => {}).finally(() => { this.busy--; });
    return job;
  }
  // whisper-server: модель вантажиться один раз і тримається в памʼяті — відповідь за пів секунди.
  // Підказку й мову передаємо через HTTP (UTF-8): у рядку запуску на Windows кирилиця псується, і whisper «чує» символи на кшталт «◕».
  serverExe() { const e = this.exe; return e ? path.join(path.dirname(e), process.platform === 'win32' ? 'whisper-server.exe' : 'whisper-server') : ''; }
  async server() {
    const m = this.model();
    if (this.srv && this.srv.model === m && this.srv.proc.exitCode === null) return this.srv.ready;
    this.stopServer();
    const exe = this.serverExe(); if (!exe || !fs.existsSync(exe)) throw new Error('немає whisper-server — встанови офлайн-розпізнавання ще раз');
    const port = await freePort();
    const threads = Math.max(1, Math.min(8, os.cpus().length - 1));
    const env = { ...process.env }; if (process.platform !== 'win32') env.LD_LIBRARY_PATH = path.dirname(exe) + (env.LD_LIBRARY_PATH ? ':' + env.LD_LIBRARY_PATH : '');
    // модель — відносним шляхом від папки whisper (шлях до профілю Windows може містити кирилицю)
    const proc = spawn(exe, ['-m', MODELS[m].file, '-l', 'uk', '-t', String(threads), '--host', '127.0.0.1', '--port', String(port)], { cwd: this.dir, env, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let err = ''; proc.stderr.on('data', d => { err = (err + d).slice(-2000); });
    const srv = { proc, port, model: m };
    srv.ready = (async () => {
      const t0 = Date.now();
      while (Date.now() - t0 < 90000) {
        if (proc.exitCode !== null) throw new Error('whisper-server зупинився: ' + (err.trim().split('\n').pop() || 'код ' + proc.exitCode).slice(0, 200));
        try { const r = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1500) }); if (r.status < 500) return srv; } catch {}
        await new Promise(r => setTimeout(r, 400));
      }
      throw new Error('whisper-server не запустився за 90 с');
    })();
    proc.on('exit', () => { if (this.srv === srv) this.srv = null; });
    this.srv = srv;
    try { return await srv.ready; } catch (e) { this.stopServer(); throw e; }
  }
  stopServer() { if (this.srv) { try { this.srv.proc.kill(); } catch {} this.srv = null; } }
  async run(wav, { prompt }) {
    const srv = await this.server();
    const fd = new FormData();
    fd.append('file', new Blob([wav], { type: 'audio/wav' }), 'audio.wav');
    fd.append('language', 'uk'); fd.append('response_format', 'json'); fd.append('temperature', '0');
    if (prompt) fd.append('prompt', prompt);
    let r;
    try { r = await fetch(`http://127.0.0.1:${srv.port}/inference`, { method: 'POST', body: fd, signal: AbortSignal.timeout(45000) }); }
    catch (e) { this.stopServer(); throw new Error('whisper не відповів: ' + e.message); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || typeof j.text !== 'string') throw new Error('whisper: ' + String(j.error || r.status).slice(0, 200));
    let text = j.text.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ').replace(/\s+/g, ' ').trim();
    // тиша чи шум: whisper іноді «чує» службові фрази або самі символи — відкидаємо
    if (!/\p{L}{2,}/u.test(text)) text = '';
    if (/^(дякую за перегляд|субтитр|продовження сліду|thank you|підписуйтесь)/i.test(text) && text.length < 50) text = '';
    return text;
  }
}
const freePort = () => new Promise((res, rej) => { const s = require('net').createServer(); s.unref(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

// останній реліз whisper.cpp, у якому є потрібний архів (частина релізів — без файлів)
async function latestAsset(name) {
  const r = await fetch('https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=15', { headers: { 'User-Agent': 'ModDrop', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('GitHub не відповів (' + r.status + ')');
  for (const rel of await r.json()) { const a = (rel.assets || []).find(x => x.name === name); if (a) return a.browser_download_url; }
  throw new Error('не знайшов ' + name + ' у релізах whisper.cpp');
}
async function download(url, dest, onProgress) {
  const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'ModDrop' } });
  if (!r.ok) throw new Error(`не вдалося завантажити (${r.status})`);
  const total = Number(r.headers.get('content-length')) || 0, tmp = dest + '.part', f = fs.createWriteStream(tmp);
  let got = 0;
  for await (const chunk of r.body) { got += chunk.length; if (!f.write(chunk)) await new Promise(res => f.once('drain', res)); if (total) onProgress(got / total); }
  await new Promise((res, rej) => f.end(e => (e ? rej(e) : res())));
  fs.renameSync(tmp, dest);
}
function unpack(file, dir) {
  return new Promise((ok, fail) => {
    const cb = (e, so, se) => (e ? fail(new Error('розпакування: ' + (se || e.message).toString().slice(0, 200))) : ok());
    if (file.endsWith('.zip')) execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${file.replace(/'/g, "''")}' -DestinationPath '${dir.replace(/'/g, "''")}' -Force`], { windowsHide: true }, cb);
    else execFile('tar', ['-xzf', file, '-C', dir], cb);
  });
}
// секунда тиші — для самоперевірки після встановлення
function silenceWav(sec) {
  const n = 16000 * sec, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}
// мінімальна перевірка, що прийшов саме WAV 16 кГц моно 16 біт
function isWav16k(buf) {
  return Buffer.isBuffer(buf) && buf.length > 44 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE' && buf.readUInt16LE(22) === 1 && buf.readUInt32LE(24) === 16000 && buf.readUInt16LE(34) === 16;
}

module.exports = { STT, MODELS, isWav16k, silenceWav, CMD_PROMPT };
