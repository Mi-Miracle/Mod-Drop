// 🗄 Сейф для завантажених файлів (uploads/): картинки, відео, голосові, скріни лежать на диску зашифрованими.
// Формат «.mdv»: заголовок + частини по 64 КБ, кожна зашифрована AES-256-GCM окремо (свій номер частини в nonce
// і в перевірці), тож відео можна перемотувати: розшифровуються тільки потрібні частини, а підміну чи обрізання видно одразу.
// Ключ — випадкові 32 байти в зашифрованих налаштуваннях (без майстер-пароля його не дістати).
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const MAGIC = Buffer.from('MDV1');
const CHUNK = 64 * 1024;
const TAG = 16;
const HEAD = 4 + 8 + 8;          // magic + nonce-префікс + розмір відкритого файлу
const EXT = '.mdv';

const sealedName = name => name + EXT;
const isSealed = f => f.endsWith(EXT);
const plainName = f => (isSealed(f) ? f.slice(0, -EXT.length) : f);

function nonce(prefix, i) { const n = Buffer.alloc(12); prefix.copy(n, 0); n.writeUInt32BE(i, 8); return n; }
function aad(head, i, last) { const b = Buffer.alloc(5); b.writeUInt32BE(i, 0); b[4] = last ? 1 : 0; return Buffer.concat([head, b]); }

// шифрує файл src → dst (потоком, без завантаження в пам'ять цілком)
async function sealFile(src, dst, key) {
  const st = await fsp.stat(src);
  const size = st.size, prefix = crypto.randomBytes(8);
  const head = Buffer.alloc(HEAD); MAGIC.copy(head, 0); prefix.copy(head, 4); head.writeBigUInt64BE(BigInt(size), 12);
  const tmp = dst + '.tmp';
  const fin = await fsp.open(src, 'r'), fout = await fsp.open(tmp, 'w', 0o600);
  try {
    await fout.write(head);
    const n = Math.max(1, Math.ceil(size / CHUNK)), buf = Buffer.alloc(CHUNK);
    for (let i = 0; i < n; i++) {
      const { bytesRead } = await fin.read(buf, 0, CHUNK, i * CHUNK);
      const c = crypto.createCipheriv('aes-256-gcm', key, nonce(prefix, i));
      c.setAAD(aad(head, i, i === n - 1));
      const enc = Buffer.concat([c.update(buf.subarray(0, bytesRead)), c.final(), c.getAuthTag()]);
      await fout.write(enc);
    }
  } finally { await fin.close(); await fout.close(); }
  await fsp.rename(tmp, dst);
}

async function readHead(fh) {
  const head = Buffer.alloc(HEAD);
  const { bytesRead } = await fh.read(head, 0, HEAD, 0);
  if (bytesRead !== HEAD || !head.subarray(0, 4).equals(MAGIC)) throw new Error('не сейф Mod Drop');
  return { head, prefix: head.subarray(4, 12), size: Number(head.readBigUInt64BE(12)) };
}
function chunks(size) { return Math.max(1, Math.ceil(size / CHUNK)); }

// розшифровує частину i (повертає відкриті байти)
async function readChunk(fh, h, key, i) {
  const n = chunks(h.size), plainLen = i === n - 1 ? h.size - i * CHUNK : CHUNK;
  const buf = Buffer.alloc(plainLen + TAG);
  const { bytesRead } = await fh.read(buf, 0, buf.length, HEAD + i * (CHUNK + TAG));
  if (bytesRead !== buf.length) throw new Error('файл обрізано');
  const d = crypto.createDecipheriv('aes-256-gcm', key, nonce(h.prefix, i));
  d.setAAD(aad(h.head, i, i === n - 1));
  d.setAuthTag(buf.subarray(plainLen));
  return Buffer.concat([d.update(buf.subarray(0, plainLen)), d.final()]);
}

async function info(file) {
  const fh = await fsp.open(file, 'r');
  try { return await readHead(fh); } finally { await fh.close(); }
}

// віддає байти [start, end] (включно) у потік res
async function pipeRange(file, key, start, end, res) {
  const fh = await fsp.open(file, 'r');
  try {
    const h = await readHead(fh);
    let i = Math.floor(start / CHUNK);
    const last = Math.floor(end / CHUNK);
    for (; i <= last; i++) {
      if (res.destroyed || res.writableEnded) break;
      const plain = await readChunk(fh, h, key, i);
      const from = i === Math.floor(start / CHUNK) ? start - i * CHUNK : 0;
      const to = i === last ? end - i * CHUNK + 1 : plain.length;
      if (!res.write(plain.subarray(from, to))) await new Promise(r => { res.once('drain', r); res.once('close', r); });
    }
  } finally { await fh.close(); }
}

// повністю розшифрований буфер (для невеликих файлів: перешифрування, пересилання)
async function readAll(file, key) {
  const fh = await fsp.open(file, 'r');
  try {
    const h = await readHead(fh), out = [];
    for (let i = 0; i < chunks(h.size); i++) out.push(await readChunk(fh, h, key, i));
    return Buffer.concat(out);
  } finally { await fh.close(); }
}

// розшифровує в інший файл (потоком) — для перешифрування новим ключем
async function unsealTo(file, key, dst) {
  const fh = await fsp.open(file, 'r'), out = await fsp.open(dst, 'w', 0o600);
  try { const h = await readHead(fh); for (let i = 0; i < chunks(h.size); i++) await out.write(await readChunk(fh, h, key, i)); }
  finally { await fh.close(); await out.close(); }
}

// HTTP: /media/<name> з підтримкою Range (перемотка відео)
async function serve(req, res, file, key, mime) {
  let h; try { h = await info(file); } catch { return res.status(404).end(); }
  const size = h.size;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mime || 'application/octet-stream');
  let start = 0, end = size - 1;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
  if (m && size > 0) {
    if (m[1] === '') { start = Math.max(0, size - Number(m[2])); }
    else { start = Number(m[1]); if (m[2] !== '') end = Math.min(Number(m[2]), size - 1); }
    if (!(start <= end) || start >= size) { res.setHeader('Content-Range', `bytes */${size}`); return res.status(416).end(); }
    res.status(206); res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  res.setHeader('Content-Length', size ? end - start + 1 : 0);
  if (req.method === 'HEAD' || !size) return res.end();
  try { await pipeRange(file, key, start, end, res); res.end(); }
  catch (e) { if (!res.headersSent) res.status(500); res.destroy(e); }
}

// зручна обгортка над папкою
class Vault {
  constructor(dir) { this.dir = dir; this.key = null; this.busy = new Set(); }
  setKey(b64) { this.key = b64 ? Buffer.from(b64, 'base64') : null; }
  get on() { return !!(this.key && this.key.length === 32); }
  p(name) { return path.join(this.dir, name); }
  // ім'я файлу (без .mdv) існує — відкритий або в сейфі
  exists(name) { return fs.existsSync(this.p(name)) || fs.existsSync(this.p(sealedName(name))); }
  remove(name) { for (const f of [name, sealedName(name)]) { try { fs.unlinkSync(this.p(f)); } catch {} } }
  // ховає в сейф відкритий файл (і стирає відкриту копію)
  async seal(name) {
    if (!this.on || isSealed(name) || this.busy.has(name)) return false;
    const src = this.p(name);
    if (!fs.existsSync(src)) return false;
    this.busy.add(name);
    try {
      await sealFile(src, this.p(sealedName(name)), this.key);
      // відкриту копію просто видаляємо (не затираємо): її ще може дочитувати оверлей, а відкритий файл ОС дочитає до кінця
      try { await fsp.unlink(src); } catch {}
      return true;
    } finally { this.busy.delete(name); }
  }
  // усі відкриті файли, яким уже кілька секунд (їх дописали) — у сейф
  async sweep(minAgeMs = 2500) {
    if (!this.on) return 0;
    let n = 0;
    for (const f of fs.readdirSync(this.dir)) {
      if (isSealed(f) || f.endsWith('.tmp') || f.startsWith('.')) continue;
      try { const st = fs.statSync(this.p(f)); if (!st.isFile() || Date.now() - st.mtimeMs < minAgeMs) continue; } catch { continue; }
      try { if (await this.seal(f)) n++; } catch (e) { console.warn('🗄 сейф:', f, e.message); }
    }
    return n;
  }
  async read(name) {
    if (fs.existsSync(this.p(name))) return fsp.readFile(this.p(name));
    return readAll(this.p(sealedName(name)), this.key);
  }
  async serve(req, res, name, mime) {
    const sealed = this.p(sealedName(name));
    if (this.on && fs.existsSync(sealed)) return serve(req, res, sealed, this.key, mime);
    return false;
  }
  // 🔁 новий ключ: перешифровує все
  async rekey(newB64) {
    const old = this.key, next = Buffer.from(newB64, 'base64');
    let n = 0;
    for (const f of fs.readdirSync(this.dir)) {
      if (!isSealed(f)) continue;
      const p = this.p(f), tmp = p + '.plain.tmp';
      try { await unsealTo(p, old, tmp); await sealFile(tmp, p, next); n++; }
      catch (e) { console.warn('🗄 перешифрування:', f, e.message); try { fs.unlinkSync(p); } catch {} }
      finally { await wipe(tmp); }
    }
    this.key = next;
    return n;
  }
}

// перед видаленням затираємо вміст нулями (на HDD це справді прибирає дані; на SSD — що можна)
async function wipe(file) {
  try {
    const st = await fsp.stat(file);
    if (st.size <= 50 * 1048576) { const fh = await fsp.open(file, 'r+'); try { const z = Buffer.alloc(Math.min(st.size, 1048576)); for (let o = 0; o < st.size; o += z.length) await fh.write(z, 0, Math.min(z.length, st.size - o), o); } finally { await fh.close(); } }
  } catch {}
  try { await fsp.unlink(file); } catch {}
}

module.exports = { Vault, sealFile, readAll, info, isSealed, plainName, sealedName, wipe, CHUNK };
