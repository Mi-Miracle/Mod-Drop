// Озвучка тексту українською.
//   • Edge (основний): нейроголоси Microsoft Остап і Поліна, через ту саму службу, що «Читати вголос» в Edge.
//     Браузер не потрібен — програма звертається до служби сама. Потрібен інтернет.
//   • Piper (запасний, офлайн): завантажується однією кнопкою (~100 МБ), голоси Тетяна, Микита, Лада.
// Готове аудіо кладеться в uploads/ і показується як звичайний файл /media/…
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

let Edge = null;
try { Edge = require('msedge-tts'); } catch { /* пакет ще не встановлено */ }

const VOICES = [
  { id: 'edge:ostap', name: 'Остап', engine: 'edge', voice: 'uk-UA-OstapNeural' },
  { id: 'edge:polina', name: 'Поліна', engine: 'edge', voice: 'uk-UA-PolinaNeural' },
  { id: 'piper:tetiana', name: 'Тетяна (офлайн)', engine: 'piper', speaker: 2 },
  { id: 'piper:mykyta', name: 'Микита (офлайн)', engine: 'piper', speaker: 1 },
  { id: 'piper:lada', name: 'Лада (офлайн)', engine: 'piper', speaker: 0 },
];
const RATES = { slow: '-15%', normal: '+0%', fast: '+20%' };

const PIPER_REL = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/';
const PIPER_PKG = process.platform === 'win32' ? 'piper_windows_amd64.zip' : process.platform === 'darwin' ? 'piper_macos_x64.tar.gz' : 'piper_linux_x86_64.tar.gz';
const MODEL_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/uk/uk_UA/ukrainian_tts/medium/uk_UA-ukrainian_tts-medium.onnx';

// емодзі не озвучуємо: голос читає 🌻 як «соняшник», і виходить двічі
const EMOJI_RE = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|[\u200D\uFE0E\uFE0F\u20E3])+/gu;
const stripEmoji = s => s.replace(EMOJI_RE, ' ');

class TTS {
  constructor({ dataDir, outDir }) {
    this.outDir = outDir;
    this.piperDir = path.join(dataDir, 'piper');
    this.edgeFails = 0; this.edgeDownUntil = 0;
    this.install = { state: 'idle', progress: 0, error: '' };
    this.edgeChain = Promise.resolve();
    this.cache = new Map();   // ключ → шлях (у межах сесії; файли прибирає загальне прибирання uploads)
  }

  get piperExe() { return path.join(this.piperDir, 'piper', process.platform === 'win32' ? 'piper.exe' : 'piper'); }
  get modelPath() { return path.join(this.piperDir, 'uk_UA-ukrainian_tts-medium.onnx'); }
  piperReady() { return fs.existsSync(this.piperExe) && fs.existsSync(this.modelPath) && fs.existsSync(this.modelPath + '.json'); }
  status() {
    return {
      edge: !!Edge, edgeOk: Date.now() > this.edgeDownUntil,
      piper: this.piperReady(), install: this.install,
      voices: VOICES.filter(v => v.engine === 'edge' ? !!Edge : this.piperReady()).map(({ id, name, engine }) => ({ id, name, engine })),
    };
  }

  // текст → { src: '/media/tts-….mp3|wav', voice, engine }
  async speak(text, voiceId = 'edge:ostap', rate = 'normal') {
    text = stripEmoji(String(text || '')).replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!text) throw new Error('Порожній текст');
    let v = VOICES.find(x => x.id === voiceId) || VOICES[0];
    const key = crypto.createHash('sha1').update(v.id + '|' + rate + '|' + text).digest('hex').slice(0, 20);
    const cached = this.cache.get(key);
    if (cached && (fs.existsSync(path.join(this.outDir, cached.file)) || fs.existsSync(path.join(this.outDir, cached.file + '.mdv')))) return cached.res;

    let out;
    if (v.engine === 'edge' && Edge && Date.now() > this.edgeDownUntil) {
      try { out = await this.edge(text, v, rate, key); this.edgeFails = 0; }
      catch (e) {
        // Edge не відповів: кілька невдач поспіль — 5 хвилин не чіпаємо, одразу йдемо на Piper
        if (++this.edgeFails >= 2) this.edgeDownUntil = Date.now() + 5 * 60 * 1000;
        console.warn('🗣 Edge TTS:', e.message);
        if (!this.piperReady()) throw new Error('Голос Edge зараз недоступний. Встанови запасний голос Piper у «Керуванні стрімом»');
      }
    }
    if (!out) {
      if (!this.piperReady()) throw new Error(v.engine === 'piper' ? 'Запасний голос Piper ще не встановлено' : 'Голос Edge недоступний');
      if (v.engine !== 'piper') v = VOICES.find(x => x.id === 'piper:tetiana');
      out = await this.piper(text, v, rate, key);
    }
    const res = { src: '/media/' + out, voice: v.id, engine: v.engine };
    this.cache.set(key, { file: out, res });
    if (this.cache.size > 300) this.cache.delete(this.cache.keys().next().value);
    return res;
  }

  edge(text, v, rate, key) {
    // одне з'єднання на голос, запити по черзі — так служба не плутає голоси
    const job = this.edgeChain.then(async () => {
      const tts = new Edge.MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 15000 });
      try {
        await tts.setMetadata(v.voice, Edge.OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(text, { rate: RATES[rate] || RATES.normal });
        const chunks = [];
        await new Promise((ok, fail) => {
          const t = setTimeout(() => fail(new Error('timeout')), 20000);
          audioStream.on('data', c => chunks.push(c));
          audioStream.on('end', () => { clearTimeout(t); ok(); });
          audioStream.on('close', () => { clearTimeout(t); ok(); });
          audioStream.on('error', e => { clearTimeout(t); fail(e); });
        });
        const buf = Buffer.concat(chunks);
        if (buf.length < 800) throw new Error('порожня відповідь');
        const name = `tts-${key}.mp3`;
        fs.writeFileSync(path.join(this.outDir, name), buf);
        return name;
      } finally { try { tts.close(); } catch {} }
    });
    this.edgeChain = job.catch(() => {});
    return job;
  }

  piper(text, v, rate, key) {
    return new Promise((ok, fail) => {
      const name = `tts-${key}.wav`;
      const out = path.join(this.outDir, name);
      const len = rate === 'slow' ? '1.15' : rate === 'fast' ? '0.85' : '1';
      const p = spawn(this.piperExe, ['--model', this.modelPath, '--speaker', String(v.speaker), '--length_scale', len, '--output_file', out],
        { cwd: path.dirname(this.piperExe), windowsHide: true });
      let err = '';
      const t = setTimeout(() => { try { p.kill(); } catch {} fail(new Error('Piper не встиг')); }, 30000);
      p.stderr.on('data', d => { err += d; });
      p.on('error', e => { clearTimeout(t); fail(e); });
      p.on('exit', code => {
        clearTimeout(t);
        if (code === 0 && fs.existsSync(out) && fs.statSync(out).size > 1000) ok(name);
        else fail(new Error('Piper: ' + (err.trim().split('\n').pop() || 'код ' + code)));
      });
      // українська модель Piper знає тільки малі літери
      p.stdin.end(text.toLowerCase() + '\n', 'utf8');
    });
  }

  // ── встановлення Piper: програма + українська модель (~100 МБ) ──
  async installPiper() {
    if (this.install.state === 'running') return;
    this.install = { state: 'running', progress: 0, error: '', step: 'програма' };
    try {
      fs.mkdirSync(this.piperDir, { recursive: true });
      const pkg = path.join(this.piperDir, PIPER_PKG);
      if (!fs.existsSync(this.piperExe)) {
        await download(PIPER_REL + PIPER_PKG, pkg, p => { this.install.progress = Math.round(p * 25); });
        this.install.step = 'розпаковую';
        await unpack(pkg, this.piperDir);
        fs.rmSync(pkg, { force: true });
        if (process.platform !== 'win32') try { fs.chmodSync(this.piperExe, 0o755); } catch {}
        if (!fs.existsSync(this.piperExe)) throw new Error('у завантаженому архіві немає piper');
      }
      this.install.step = 'голоси';
      if (!fs.existsSync(this.modelPath + '.json')) await download(MODEL_URL + '.json', this.modelPath + '.json', () => {});
      if (!fs.existsSync(this.modelPath)) await download(MODEL_URL, this.modelPath, p => { this.install.progress = 25 + Math.round(p * 70); });
      this.install.step = 'перевірка';
      this.install.progress = 97;
      await this.piper('перевірка голосу', VOICES.find(x => x.id === 'piper:tetiana'), 'normal', 'selftest');
      fs.rmSync(path.join(this.outDir, 'tts-selftest.wav'), { force: true });
      this.install = { state: 'done', progress: 100, error: '' };
    } catch (e) {
      this.install = { state: 'error', progress: 0, error: e.message };
      console.error('Piper install:', e.message);
    }
  }
}

async function download(url, dest, onProgress) {
  const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'ModDrop' } });
  if (!r.ok) throw new Error(`не вдалося завантажити (${r.status})`);
  const total = Number(r.headers.get('content-length')) || 0;
  const tmp = dest + '.part';
  const f = fs.createWriteStream(tmp);
  let got = 0;
  for await (const chunk of r.body) {
    got += chunk.length;
    if (!f.write(chunk)) await new Promise(res => f.once('drain', res));
    if (total) onProgress(got / total);
  }
  await new Promise((res, rej) => f.end(err => (err ? rej(err) : res())));
  fs.renameSync(tmp, dest);
}

function unpack(file, dir) {
  return new Promise((ok, fail) => {
    const cb = (e, so, se) => (e ? fail(new Error('розпакування: ' + (se || e.message).toString().slice(0, 200))) : ok());
    if (file.endsWith('.zip')) {
      // на Windows вбудований PowerShell уміє розпаковувати zip
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${file.replace(/'/g, "''")}' -DestinationPath '${dir.replace(/'/g, "''")}' -Force`], { windowsHide: true }, cb);
    } else execFile('tar', ['-xzf', file, '-C', dir], cb);
  });
}

module.exports = { TTS, VOICES };
