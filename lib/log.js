// Журнал усіх показів: хто, що і коли надсилав. Зберігається зашифровано (тим самим майстер-паролем), data/log.enc.
const crypto = require('crypto');
const { Store } = require('./store');

const MAX = 3000;

class DropLog {
  constructor(file) { this.store = new Store(file); this.entries = []; this.pw = null; this.t = null; }

  async open(password) {
    this.pw = password;
    this.entries = [];
    if (!this.store.exists()) return;
    try {
      const d = await this.store.load(password);
      if (Array.isArray(d.entries)) this.entries = d.entries.slice(0, MAX);
    } catch (e) {
      // інший пароль (змінили) або пошкоджений файл: починаємо новий журнал, старий лишаємо поруч
      console.warn('журнал не прочитано:', e.code || e.message);
      try { require('fs').renameSync(this.store.path, this.store.path + '.old'); } catch {}
    }
  }
  close() { clearTimeout(this.t); this.flush(); this.pw = null; this.entries = []; }
  setPassword(pw) { this.pw = pw; this.saveSoon(); }

  add(entry) {
    this.entries.unshift({ lid: crypto.randomBytes(6).toString('hex'), at: Date.now(), ...entry });
    if (this.entries.length > MAX) this.entries.length = MAX;
    this.saveSoon();
  }
  get(lid) { return this.entries.find(e => e.lid === lid) || null; }
  clear() { this.entries = []; this.saveSoon(); }

  saveSoon() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 2500); }
  flush() {
    if (!this.pw) return Promise.resolve();
    const pw = this.pw, data = { entries: this.entries };
    return this.store.save(data, pw).catch(e => console.error('журнал:', e.message));
  }

  // список з фільтрами + статистика за весь журнал
  query({ q = '', mod = '', type = '', limit = 150 } = {}) {
    q = String(q).toLowerCase().trim();
    const list = this.entries.filter(e =>
      (!mod || e.by.login === mod) && (!type || e.type === type) &&
      (!q || (e.label + ' ' + e.by.name + ' ' + (e.note || '')).toLowerCase().includes(q)));
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
    const byMod = new Map(), byType = {}, byVia = {};
    let today = 0;
    for (const e of this.entries) {
      if (e.at >= dayStart.getTime()) today++;
      byType[e.type] = (byType[e.type] || 0) + 1;
      byVia[e.via] = (byVia[e.via] || 0) + 1;
      const m = byMod.get(e.by.login) || { login: e.by.login, name: e.by.name, color: e.by.color || '', count: 0, today: 0, last: 0 };
      m.count++; if (e.at >= dayStart.getTime()) m.today++;
      if (e.at > m.last) { m.last = e.at; m.name = e.by.name; m.color = e.by.color || m.color; }
      byMod.set(e.by.login, m);
    }
    return {
      entries: list.slice(0, Math.min(500, limit)).map(({ item, ...e }) => ({ ...e, canReshow: !!item })),
      found: list.length,
      stats: { total: this.entries.length, today, since: this.entries.length ? this.entries[this.entries.length - 1].at : 0,
        byMod: [...byMod.values()].sort((a, b) => b.count - a.count), byType, byVia },
    };
  }
}

module.exports = { DropLog };
