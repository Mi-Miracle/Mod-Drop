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
      await this.run(silenceWav(1), { prompt: '' });   // програма запускається й не падає
      this.install = { state: 'done', progress: 100, error: '', step: '' };
    } catch (e) {
      this.install = { state: 'error', progress: 0, error: e.message, step: '' };
      console.error('Whisper install:', e.message);
    }
  }
  removeModel(k) { if (MODELS[k]) fs.rmSync(this.modelPath(k), { force: true }); }

  // WAV → текст. Запити йдуть по одному: whisper і так займає всі ядра
  transcribe(wav, { kind = 'cmd' } = {}) {
    if (!this.ready()) return Promise.reject(new Error('Офлайн-розпізнавання ще не встановлено'));
    if (this.busy > 3) return Promise.reject(new Error('Розпізнавання не встигає — спробуй ще раз'));
    this.busy++;
    const job = this.queue.then(() => this.run(wav, { prompt: kind === 'cmd' ? CMD_PROMPT : '' }));
    this.queue = job.catch(() => {}).finally(() => { this.busy--; });
    return job;
  }
  run(wav, { prompt }) {
    return new Promise((resolve, reject) => {
      const f = path.join(os.tmpdir(), `md-stt-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.wav`);
      fs.writeFileSync(f, wav);
      const threads = Math.max(1, Math.min(8, os.cpus().length - 1));
      const args = ['-m', this.modelPath(this.model()), '-f', f, '-l', 'uk', '-nt', '-np', '-t', String(threads)];
      if (prompt) args.push('--prompt', prompt);
      const env = { ...process.env }; if (process.platform !== 'win32') env.LD_LIBRARY_PATH = path.dirname(this.exe) + (env.LD_LIBRARY_PATH ? ':' + env.LD_LIBRARY_PATH : '');
      const p = spawn(this.exe, args, { cwd: path.dirname(this.exe), env, windowsHide: true });
      let out = '', err = '';
      p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
      const t = setTimeout(() => { try { p.kill(); } catch {} }, 45000);
      const done = () => { clearTimeout(t); fs.rm(f, { force: true }, () => {}); };
      p.on('error', e => { done(); reject(new Error('whisper не запустився: ' + e.message)); });
      p.on('close', code => {
        done();
        if (code !== 0) return reject(new Error('whisper: ' + (err.trim().split('\n').pop() || 'код ' + code).slice(0, 200)));
        // whisper на тиші іноді «чує» службові фрази — відкидаємо
        let text = out.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
        if (/^(дякую за перегляд|субтитри|продовження сліду|thank you)/i.test(text) && text.length < 40) text = '';
        resolve(text);
      });
    });
  }
}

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
