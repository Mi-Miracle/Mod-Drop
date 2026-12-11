// Журнал усіх показів: хто, що і коли надсилав. Зберігається зашифровано (тим самим майстер-паролем), data/log.enc.
const crypto = require('crypto');
const { Store } = require('./store');
const { Persisted } = require('./encdb');

const MAX = 3000;

class DropLog {
  constructor(file, db) { this.store = new Store(file); this.entries = []; this.pw = null; this.t = null; this.db = db || null; this.tab = null; }

  async open(password) {
    this.pw = password;
    this.entries = [];

    // 🗄 база SQLite (якщо є в цій версії Node); старий файл .enc імпортується один раз — і щоразу після відновлення з копії
    if (this.db) {
      try {
        await this.db.open(password);
        this.tab = new Persisted(this.db, 'log', 'lid');
        const encM = this.store.exists() ? require('fs').statSync(this.store.path).mtimeMs : 0;
        if (encM && encM > Number(this.db.meta('imported:log') || 0)) {
          let d = {}; try { d = await this.store.load(password); } catch (e) { console.warn('log: старий файл не прочитано:', e.code || e.message); }
          const list = Array.isArray(d.entries) ? d.entries.slice(0, MAX) : [];
          this.tab.replace(list); this.db.setMeta('imported:log', encM);
          this.entries = list;
        } else this.entries = this.tab.load().sort((a, b) => b.at - a.at).slice(0, MAX);
        return;
      } catch (e) { console.warn('🗄 база недоступна, пишу у файл як раніше:', e.code || e.message); this.tab = null; }
    }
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
  close() { clearTimeout(this.t); this.flush(); this.tab = null; this.pw = null; this.entries = []; }
  setPassword(pw) { this.pw = pw; if (this.tab) this.db.rekey(pw).catch(e => console.error('🗄 перешифрування:', e.message)); this.saveSoon(); }

  add(entry) {
    this.entries.unshift({ lid: crypto.randomBytes(6).toString('hex'), at: Date.now(), ...entry });
    if (this.entries.length > MAX) this.entries.length = MAX;
    this.saveSoon();
  }
  get(lid) { return this.entries.find(e => e.lid === lid) || null; }
  clear() { this.entries = []; this.saveSoon(); }

  // знімок у файл .enc — для резервної копії (база в копію не йде, а .enc читається будь-якою версією)
  async exportEnc() {
    if (!this.pw) return;
    if (!this.tab) return this.flush();
    this.flush();
    await this.store.save({ entries: this.entries }, this.pw);
    try { this.db.setMeta('imported:log', require('fs').statSync(this.store.path).mtimeMs); } catch {}
  }
  saveSoon() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 2500); }
  flush() {
    if (!this.pw) return Promise.resolve();
    if (this.tab) { try { this.tab.save(this.entries); } catch (e) { console.error('🗄 log:', e.message); } return Promise.resolve(); }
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
