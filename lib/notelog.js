// 🔔 Журнал сповіщень: усе, що сервер мав би надіслати пушем, лишається в панелі (і на ПК без пушів).
// Окремо для кожного логіна: кожен бачить лише свої. Зашифровано майстер-паролем, data/notelog.enc.
const crypto = require('crypto');
const fs = require('fs');
const { Store } = require('./store');

const PER_CAT = 150;            // на категорію (chat / other / alarm), щоб чат модерів не витіснив тривоги
const CATS = ['chat', 'other', 'alarm'];

class NoteLog {
  constructor(file) { this.store = new Store(file); this.data = {}; this.pw = null; this.t = null; }

  async open(password) {
    this.pw = password; this.data = {};
    if (!this.store.exists()) return;
    try {
      const d = await this.store.load(password);
      if (d && d.users && typeof d.users === 'object') {
        for (const [l, list] of Object.entries(d.users).slice(0, 500)) if (Array.isArray(list)) this.data[l] = list.slice(-PER_CAT * CATS.length);
      }
    } catch (e) {
      console.warn('журнал сповіщень не прочитано:', e.code || e.message);
      try { fs.renameSync(this.store.path, this.store.path + '.old'); } catch {}
    }
  }
  close() { clearTimeout(this.t); this.flush(); this.pw = null; this.data = {}; }
  setPassword(pw) { this.pw = pw; this.saveSoon(); }

  add(login, cat, payload) {
    if (!this.pw || !login || !CATS.includes(cat)) return null;
    const p = payload || {};
    const e = {
      id: crypto.randomBytes(6).toString('hex'), at: Date.now(), cat,
      title: String(p.title || 'Mod Drop').slice(0, 160), body: String(p.body || '').slice(0, 300),
      url: typeof p.url === 'string' && p.url.startsWith('/') ? p.url.slice(0, 100) : '',
    };
    const list = this.data[login] || (this.data[login] = []);
    list.push(e);
    const same = list.filter(x => x.cat === cat);
    if (same.length > PER_CAT) { const drop = new Set(same.slice(0, same.length - PER_CAT).map(x => x.id)); this.data[login] = list.filter(x => !drop.has(x.id)); }
    this.saveSoon();
    return e;
  }
  list(login) { return (this.data[login] || []).slice(); }
  clear(login) { if (this.data[login]) { delete this.data[login]; this.saveSoon(); } }

  saveSoon() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 3000); }
  flush() {
    clearTimeout(this.t);
    if (!this.pw) return Promise.resolve();
    return this.store.save({ users: this.data }, this.pw).catch(e => console.error('журнал сповіщень:', e.message));
  }
}

module.exports = { NoteLog };
