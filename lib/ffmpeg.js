// 🎞 Стискання відео й великих картинок для стріму (ffmpeg).
// Відео з телефона часто важке або в HEVC/MOV, яке OBS не грає. Програма перекодовує його в легкий MP4 (H.264, до 1280 px)
// з «швидким стартом», а великі PNG/JPEG — у WebP. На Windows ffmpeg завантажується сам (≈90 МБ, один раз).
const fs = require('fs');
const path = require('path');
const { execFile, execFileSync, spawn } = require('child_process');

class FF {
  constructor(binDir) { this.binDir = binDir; this.install = { state: 'idle', progress: 0, error: '' }; this.bin = ''; this.probeBin = ''; this.find(); }
  find() {
    const exe = process.platform === 'win32' ? '.exe' : '';
    const local = path.join(this.binDir, 'ffmpeg' + exe), lp = path.join(this.binDir, 'ffprobe' + exe);
    if (fs.existsSync(local)) { this.bin = local; this.probeBin = fs.existsSync(lp) ? lp : ''; return true; }
    try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore', timeout: 5000 }); this.bin = 'ffmpeg'; } catch { this.bin = ''; }
    try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore', timeout: 5000 }); this.probeBin = 'ffprobe'; } catch { this.probeBin = ''; }
    return !!this.bin;
  }
  get ready() { return !!this.bin; }
  status() { return { ready: this.ready, local: this.bin && this.bin !== 'ffmpeg', install: this.install, canInstall: process.platform === 'win32' }; }
  async installWin() {
    if (process.platform !== 'win32' || this.install.state === 'running' || this.ready) return;
    this.install = { state: 'running', progress: 0, error: '' };
    const zip = path.join(this.binDir, 'ffmpeg.zip');
    try {
      fs.mkdirSync(this.binDir, { recursive: true });
      const r = await fetch('https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip', { headers: { 'User-Agent': 'ModDrop' }, redirect: 'follow' });
      if (!r.ok) throw new Error('не вдалося завантажити ffmpeg (' + r.status + ')');
      const total = Number(r.headers.get('content-length')) || 0, f = fs.createWriteStream(zip + '.part'); let got = 0;
      for await (const ch of r.body) { got += ch.length; if (!f.write(ch)) await new Promise(x => f.once('drain', x)); if (total) this.install.progress = Math.round(got / total * 90); }
      await new Promise((ok, no) => f.end(e => (e ? no(e) : ok())));
      fs.renameSync(zip + '.part', zip);
      const AdmZip = require('adm-zip'), z = new AdmZip(zip);
      for (const name of ['ffmpeg.exe', 'ffprobe.exe']) {
        const e = z.getEntries().find(x => x.entryName.endsWith('/bin/' + name));
        if (!e) throw new Error('в архіві немає ' + name);
        fs.writeFileSync(path.join(this.binDir, name), e.getData());
      }
      fs.rmSync(zip, { force: true });
      this.find();
      if (!this.ready) throw new Error('ffmpeg не запускається');
      this.install = { state: 'done', progress: 100, error: '' };
    } catch (e) { this.install = { state: 'error', progress: 0, error: e.message }; try { fs.rmSync(zip, { force: true }); fs.rmSync(zip + '.part', { force: true }); } catch {} }
  }
  probe(file) {
    return new Promise(res => {
      if (!this.probeBin) return res(null);
      execFile(this.probeBin, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], { timeout: 20000, maxBuffer: 4e6 }, (err, out) => {
        if (err) return res(null);
        try {
          const j = JSON.parse(out), v = (j.streams || []).find(s => s.codec_type === 'video'), a = (j.streams || []).find(s => s.codec_type === 'audio');
          res({ v: v ? { codec: v.codec_name, w: +v.width || 0, h: +v.height || 0, pix: v.pix_fmt } : null, a: a ? { codec: a.codec_name } : null, dur: +(j.format && j.format.duration) || 0, rate: +(j.format && j.format.bit_rate) || 0, fmt: (j.format && j.format.format_name) || '' });
        } catch { res(null); }
      });
    });
  }
  // чи варто перекодувати відео для OBS
  async videoPlan(file) {
    const st = fs.statSync(file), p = await this.probe(file);
    if (!p || !p.v) return st.size > 40e6 ? { why: 'великий файл' } : null;
    const okCodec = ['h264', 'vp8', 'vp9', 'av1'].includes(p.v.codec), okAudio = !p.a || ['aac', 'mp3', 'opus', 'vorbis'].includes(p.a.codec);
    if (!okCodec) return { why: `формат ${p.v.codec.toUpperCase()} не грається в OBS`, p };
    if (!okAudio) return { why: `звук ${p.a.codec}`, p };
    if (p.v.pix && !/yuv420p|yuvj420p/.test(p.v.pix)) return { why: '10-бітне відео', p };
    if (Math.max(p.v.w, p.v.h) > 1920) return { why: `${p.v.w}×${p.v.h}`, p };
    if (st.size > 40e6 && p.rate > 6e6) return { why: `${Math.round(st.size / 1e6)} МБ`, p };
    return null;
  }
  run(args, ms) {
    return new Promise((ok, no) => {
      const pr = spawn(this.bin, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { windowsHide: true });
      let err = ''; pr.stderr.on('data', d => { err = (err + d).slice(-2000); });
      const t = setTimeout(() => { pr.kill('SIGKILL'); no(new Error('стискання триває задовго')); }, ms);
      pr.on('close', code => { clearTimeout(t); code === 0 ? ok() : no(new Error(err.trim().split('\n').pop() || 'ffmpeg ' + code)); });
      pr.on('error', e => { clearTimeout(t); no(e); });
    });
  }
  async video(src, dst, ms = 100000) {
    const scale = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";
    await this.run(['-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-vf', scale, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '128k', '-ac', '2', dst], ms);
  }
  async image(src, dst) { await this.run(['-i', src, '-c:v', 'libwebp', '-quality', '82', '-vf', "scale='min(2560,iw)':-2", dst], 30000); }
}
module.exports = { FF };
