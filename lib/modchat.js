// Секретний чат модерів: повідомлення бачать тільки модери й стрімер у панелі (не глядачі й не стрім).
// Історія зберігається зашифровано тим самим майстер-паролем, data/modchat.enc.
const crypto = require('crypto');
const fs = require('fs');
const { Store } = require('./store');
const { Persisted } = require('./encdb');

const MAX = 300;

class ModChat {
  constructor(file, db) { this.store = new Store(file); this.messages = []; this.pw = null; this.t = null; this.db = db || null; this.tab = null; }

  async open(password) {
    this.pw = password; this.messages = [];

    // 🗄 база SQLite (якщо є в цій версії Node); старий файл .enc імпортується один раз — і щоразу після відновлення з копії
    if (this.db) {
      try {
        await this.db.open(password);
        this.tab = new Persisted(this.db, 'modchat', 'id');
        const encM = this.store.exists() ? require('fs').statSync(this.store.path).mtimeMs : 0;
        if (encM && encM > Number(this.db.meta('imported:modchat') || 0)) {
          let d = {}; try { d = await this.store.load(password); } catch (e) { console.warn('modchat: старий файл не прочитано:', e.code || e.message); }
          const list = Array.isArray(d.messages) ? d.messages.slice(-MAX) : [];
          this.tab.replace(list); this.db.setMeta('imported:modchat', encM);
          this.messages = list;
        } else this.messages = this.tab.load().sort((a, b) => a.at - b.at).slice(-MAX);
        return;
      } catch (e) { console.warn('🗄 база недоступна, пишу у файл як раніше:', e.code || e.message); this.tab = null; }
    }
    if (!this.store.exists()) return;
    try {
      const d = await this.store.load(password);
      if (Array.isArray(d.messages)) this.messages = d.messages.slice(-MAX);
    } catch (e) {
      console.warn('чат модерів не прочитано:', e.code || e.message);
      try { fs.renameSync(this.store.path, this.store.path + '.old'); } catch {}
    }
  }
  close() { clearTimeout(this.t); this.flush(); this.tab = null; this.pw = null; this.messages = []; }
  setPassword(pw) { this.pw = pw; if (this.tab) this.db.rekey(pw).catch(e => console.error('🗄 перешифрування:', e.message)); this.saveSoon(); }

  add(by, text) {
    const m = { id: crypto.randomBytes(6).toString('hex'), at: Date.now(), by, text };
    this.messages.push(m);
    if (this.messages.length > MAX) this.messages.splice(0, this.messages.length - MAX);
    this.saveSoon();
    return m;
  }
  remove(id) { const n = this.messages.length; this.messages = this.messages.filter(m => m.id !== id); if (n !== this.messages.length) this.saveSoon(); return n !== this.messages.length; }
  clear() { this.messages = []; this.saveSoon(); }
  recent(n = 150) { return this.messages.slice(-n); }

  // знімок у файл .enc — для резервної копії (база в копію не йде, а .enc читається будь-якою версією)
  async exportEnc() {
    if (!this.pw) return;
    if (!this.tab) return this.flush();
    this.flush();
    await this.store.save({ messages: this.messages }, this.pw);
    try { this.db.setMeta('imported:modchat', require('fs').statSync(this.store.path).mtimeMs); } catch {}
  }
  saveSoon() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 1500); }
  flush() {
    if (!this.pw) return Promise.resolve();
    if (this.tab) { try { this.tab.save(this.messages); } catch (e) { console.error('🗄 modchat:', e.message); } return Promise.resolve(); }
    return this.store.save({ messages: this.messages }, this.pw).catch(e => console.error('чат модерів:', e.message));
  }
}

module.exports = { ModChat };
