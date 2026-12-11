// 🗄 Зашифрована база SQLite для журналу дропів і чату модерів (data/moddrop.db).
// Кожен запис шифрується окремо (AES-256-GCM, ключ з майстер-пароля через scrypt),
// тож без пароля база не читається, а зміни дописуються одразу — не треба щоразу перезаписувати весь файл,
// і при раптовому вимкненні ПК губиться щонайбільше остання секунда.
// Якщо в цій версії Node немає node:sqlite — available() поверне false, і журнали працюють як раніше (файли .enc).
const crypto = require('crypto');
const fs = require('fs');

let sqlite = null;
try {
  // прибираємо попередження «SQLite is an experimental feature» з консолі
  const emit = process.emitWarning;
  process.emitWarning = function (w, ...a) { if (String(w && w.message || w).includes('SQLite')) return; return emit.call(this, w, ...a); };
  sqlite = require('node:sqlite');
} catch { sqlite = null; }

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (pw, salt) => new Promise((ok, no) => crypto.scrypt(String(pw).normalize('NFKC'), salt, 32, SCRYPT, (e, k) => (e ? no(e) : ok(k))));

class EncDB {
  constructor(file) { this.file = file; this.db = null; this.key = null; this.pw = null; this.opening = null; }
  static available() { return !!(sqlite && sqlite.DatabaseSync); }

  // відкриває базу й готує ключ; один раз на пароль
  async open(password) {
    if (this.db && this.pw === password) return;
    if (this.opening) { await this.opening; if (this.pw === password) return; }
    this.opening = (async () => {
      if (!this.db) {
        this.db = new sqlite.DatabaseSync(this.file);
        this.db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
          CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
          CREATE TABLE IF NOT EXISTS rows (tbl TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (tbl, id));
          CREATE INDEX IF NOT EXISTS rows_at ON rows (tbl, at);`);
        try { fs.chmodSync(this.file, 0o600); } catch {}
      }
      let salt = this.meta('salt'), check = this.meta('check');
      if (!salt) { salt = crypto.randomBytes(16).toString('base64'); this.setMeta('salt', salt); }
      const key = await derive(password, Buffer.from(salt, 'base64'));
      if (check) {
        try { this.dec(Buffer.from(check, 'base64'), key); }
        catch {
          // база від іншого пароля (відновлення з копії іншим паролем): відкладаємо її вбік і починаємо нову — дані повернуться з файлів .enc
          console.warn('🗄 база зашифрована іншим паролем — відкладаю її як', this.file + '.old');
          this.close(); try { fs.renameSync(this.file, this.file + '.old'); } catch {} for (const x of ['-wal', '-shm']) { try { fs.rmSync(this.file + x, { force: true }); } catch {} }
          this.opening = null; return this.open(password);
        }
      } else this.setMeta('check', this.enc({ ok: 1 }, key).toString('base64'));
      this.key = key; this.pw = password;
    })();
    try { await this.opening; } finally { this.opening = null; }
  }
  close() { try { this.db && this.db.close(); } catch {} this.db = null; this.key = null; this.pw = null; }

  meta(k) { const r = this.db.prepare('SELECT v FROM meta WHERE k = ?').get(k); return r ? r.v : null; }
  setMeta(k, v) { this.db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, String(v)); }

  enc(obj, key = this.key) {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const d = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), d]);
  }
  dec(buf, key = this.key) {
    const b = Buffer.from(buf), d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  }

  all(tbl) {
    const out = [];
    for (const r of this.db.prepare('SELECT id, data FROM rows WHERE tbl = ? ORDER BY at, id').all(tbl)) {
      try { out.push(this.dec(r.data)); } catch {}   // пошкоджений запис пропускаємо, решта читається
    }
    return out;
  }
  count(tbl) { return this.db.prepare('SELECT COUNT(*) AS n FROM rows WHERE tbl = ?').get(tbl).n; }
  // записує змінені й прибирає видалені — однією транзакцією
  write(tbl, upserts, deletes) {
    const up = this.db.prepare('INSERT INTO rows (tbl, id, at, data) VALUES (?, ?, ?, ?) ON CONFLICT(tbl, id) DO UPDATE SET at = excluded.at, data = excluded.data');
    const del = this.db.prepare('DELETE FROM rows WHERE tbl = ? AND id = ?');
    this.db.exec('BEGIN');
    try {
      for (const o of upserts) up.run(tbl, String(o.id), Number(o.at) || 0, this.enc(o));
      for (const id of deletes) del.run(tbl, String(id));
      this.db.exec('COMMIT');
    } catch (e) { try { this.db.exec('ROLLBACK'); } catch {} throw e; }
  }
  replace(tbl, list) {
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM rows WHERE tbl = ?').run(tbl);
      const up = this.db.prepare('INSERT OR REPLACE INTO rows (tbl, id, at, data) VALUES (?, ?, ?, ?)');
      for (const o of list) up.run(tbl, String(o.id), Number(o.at) || 0, this.enc(o));
      this.db.exec('COMMIT');
    } catch (e) { try { this.db.exec('ROLLBACK'); } catch {} throw e; }
  }
  // новий майстер-пароль: перешифровуємо все
  async rekey(password) {
    if (!this.db || password === this.pw) return;
    const tables = this.db.prepare('SELECT DISTINCT tbl FROM rows').all().map(r => r.tbl);
    const data = Object.fromEntries(tables.map(t => [t, this.all(t)]));
    const salt = crypto.randomBytes(16);
    const key = await derive(password, salt);
    this.key = key; this.pw = password;
    this.setMeta('salt', salt.toString('base64')); this.setMeta('check', this.enc({ ok: 1 }).toString('base64'));
    for (const t of tables) this.replace(t, data[t]);
  }
}

// Таблиця «список об'єктів з id»: тримає в пам'яті, а в базу пише лише те, що змінилося.
class Persisted {
  constructor(db, tbl, idKey) { this.db = db; this.tbl = tbl; this.idKey = idKey; this.hash = new Map(); }
  load() { const list = this.db.all(this.tbl).map(x => x.row); this.hash = new Map(list.map(o => [String(o[this.idKey]), JSON.stringify(o)])); return list; }
  save(list) {
    const seen = new Set(), up = [];
    for (const o of list) {
      const id = String(o[this.idKey]), j = JSON.stringify(o);
      seen.add(id);
      if (this.hash.get(id) !== j) { up.push({ id, at: o.at || 0, row: o }); this.hash.set(id, j); }
    }
    const del = [...this.hash.keys()].filter(id => !seen.has(id));
    for (const id of del) this.hash.delete(id);
    if (up.length || del.length) this.db.write(this.tbl, up, del);
  }
  replace(list) { this.db.replace(this.tbl, list.map(o => ({ id: String(o[this.idKey]), at: o.at || 0, row: o }))); this.hash = new Map(list.map(o => [String(o[this.idKey]), JSON.stringify(o)])); }
}

module.exports = { EncDB, Persisted };
