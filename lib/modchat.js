// Секретний чат модерів: повідомлення бачать тільки модери й стрімер у панелі (не глядачі й не стрім).
// Історія зберігається зашифровано тим самим майстер-паролем, data/modchat.enc.
const crypto = require('crypto');
const fs = require('fs');
const { Store } = require('./store');

const MAX = 300;

class ModChat {
  constructor(file) { this.store = new Store(file); this.messages = []; this.pw = null; this.t = null; }

  async open(password) {
    this.pw = password; this.messages = [];
    if (!this.store.exists()) return;
    try {
      const d = await this.store.load(password);
      if (Array.isArray(d.messages)) this.messages = d.messages.slice(-MAX);
    } catch (e) {
      console.warn('чат модерів не прочитано:', e.code || e.message);
      try { fs.renameSync(this.store.path, this.store.path + '.old'); } catch {}
    }
  }
  close() { clearTimeout(this.t); this.flush(); this.pw = null; this.messages = []; }
  setPassword(pw) { this.pw = pw; this.saveSoon(); }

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

  saveSoon() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 1500); }
  flush() {
    if (!this.pw) return Promise.resolve();
    return this.store.save({ messages: this.messages }, this.pw).catch(e => console.error('чат модерів:', e.message));
  }
}

module.exports = { ModChat };
