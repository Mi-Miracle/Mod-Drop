// 🤖 ШІ-Сонях: мозок маскота. Будь-який OpenAI-сумісний сервіс (NVIDIA Nemotron, OpenRouter, Groq, свій).
//   • «Мозок» вирішує, ЩО зробити (виклик функцій: кліп, трюк маскота, вікторина…). Назви функцій англійські — мова не важлива.
//   • Модель для відповідей (необов'язково) — окрема модель, що краще знає українську, пише відповідь для людей.
//   • Захист від русні: якщо у відповіді російське — пробуємо ще раз суворіше, а ні — мовчимо.
//   • Запасний сервіс: головний упав чи вичерпав ліміт — питаємо запасний.
const rufilter = require('./rufilter');

const PROVIDERS = {
  nvidia: { name: 'NVIDIA (build.nvidia.com)', base: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3-ultra-550b-a55b', keyUrl: 'https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b', limHint: 'NVIDIA рахує запити за хвилину (близько 40), денного ліміту зазвичай нема',
    models: ['nvidia/nemotron-3-ultra-550b-a55b', 'meta/llama-3.3-70b-instruct', 'qwen/qwen3-235b-a22b', 'mistralai/mistral-large-2-instruct', 'google/gemma-3-27b-it'] },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', model: 'nvidia/nemotron-3-ultra-550b-a55b:free', keyUrl: 'https://openrouter.ai/settings/keys', limHint: 'Безкоштовні моделі OpenRouter мають денний ліміт запитів — постав його тут, щоб бачити, скільки лишилось',
    models: ['nvidia/nemotron-3-ultra-550b-a55b:free', 'meta-llama/llama-3.3-70b-instruct:free', 'google/gemma-3-27b-it:free', 'deepseek/deepseek-chat-v3-0324:free'] },
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', keyUrl: 'https://console.groq.com/keys', limHint: 'У Groq свій денний ліміт для кожної моделі — подивись у console.groq.com → Limits',
    models: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'qwen/qwen3-32b', 'moonshotai/kimi-k2-instruct', 'llama-3.1-8b-instant'] },
  custom: { name: 'Свій (OpenAI-сумісний)', base: '', model: '', keyUrl: '' },
};

// 🏷 підпис моделі: безкоштовна чи платна. OpenRouter — за суфіксом :free (або ціною 0 зі списку), NVIDIA й Groq — безкоштовний рівень із лімітами
function modelTag(provider, id, priceZero) {
  id = String(id || '');
  if (provider === 'openrouter') return /:free$/i.test(id) || priceZero === true ? 'free' : 'paid';
  if (provider === 'nvidia' || provider === 'groq') return 'limit';
  return '';
}
// тест української: типові повідомлення чату зі сленгом і суржиком
const UA_TEST = [
  'шо по білду, який краще качати?', 'кек, ти знову здох 😂', 'сонях, розкажи анекдот', 'го дуель зі мною, якшо не зассав',
  'яку гру будеш грати наступною?', 'чат, хто з Києва?', 'ти бот чи живий?', 'зашквар, а не катка', 'дай пораду новачку в цій грі',
  'шо таке насінинки і як їх фармити?', 'стрімер топ, лайк', 'скільки ще будеш стрімити сьогодні?',
];

const stripThink = s => String(s || '').replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').replace(/^\s*<\/think>/i, '').trim();
// російське: літери, яких нема в українській, або російські слова
const isRu = s => /[ыэъё]/i.test(s) || rufilter.isRussianText(s);

// 🛡 заборонені на Twitch слова: групи з файлу + свої. skip — назви груп, які не перевіряти (напр. heavy, коли лайка «більше»)
function compileBanned(file, extra = '', skip = []) {
  const out = [];
  // inside — ловити й усередині слова (для мату: «нахуй», «відпиздив»)
  const add = (w, inside) => { w = String(w || '').trim(); if (!w) return; const pre = inside ? '' : '(?<![\\p{L}])'; try { out.push(new RegExp(pre + w, 'iu')); } catch { out.push(new RegExp(pre + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')); } };
  for (const [k, g] of Object.entries((file && file.groups) || {})) if (g && g.on !== false && !skip.includes(k)) (g.words || []).forEach(w => add(w, g.inside === true));
  String(extra || '').split(/[\n,;]+/).forEach(add);
  return out;
}
const bannedHit = (s, banned) => (banned || []).find(re => re.test(s)) || null;
const maskBanned = (s, banned) => (banned || []).reduce((t, re) => t.replace(new RegExp(re.source + '[\\p{L}]*', 'giu'), m => m[0] + '***'), s);
// що не так з відповіддю: 'ru' — російська, 'ban' — заборонене слово, null — усе ок
const badOf = (s, banned) => (isRu(s) ? 'ru' : bannedHit(s, banned) ? 'ban' : null);

class AI {
  constructor({ fetchImpl } = {}) {
    this.fetch = fetchImpl || ((...a) => fetch(...a));
    this.stats = { calls: 0, errors: 0, ruBlocked: 0, banBlocked: 0, lastError: '', lastAt: 0, lastMs: 0, lastVia: '' };
    this.minute = [];   // часи запитів за останню хвилину
    this.net = new Map();    // 📶 зв'язок із кожною моделлю: успіхи, збої, швидкість, остання помилка
    this.down = new Map();   // 🚧 модель, що впала: ключ → до якого часу її не чіпаємо
    this.day = { date: '', by: {} };   // 💸 скільки запитів сьогодні на кожну модель (для лічильника квоти)
  }

  // { base, model, key } з налаштувань: пресет + свої поправки
  static target(t) {
    if (!t) return null;
    const p = PROVIDERS[t.provider] || PROVIDERS.custom;
    const base = String(t.base || p.base || '').replace(/\/+$/, ''), model = String(t.model || p.model || '');
    if (!base || !model || !t.key) return null;
    return { base, model, key: t.key, provider: t.provider || 'custom', dayLimit: Math.max(0, +t.dayLimit || 0) };
  }
  // 💸 квота на сьогодні (за Києвом)
  today() { const d = new Date().toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' }); if (this.day.date !== d) this.day = { date: d, by: {} }; return this.day.by; }
  used(model) { return this.today()[model] || 0; }
  left(t) { return t && t.dayLimit ? Math.max(0, t.dayLimit - this.used(t.model)) : Infinity; }
  minuteUsed() { const now = Date.now(); this.minute = this.minute.filter(t => now - t < 60000); return this.minute.length; }

  // загальний ліміт запитів на хвилину (щоб не спалити безкоштовну квоту)
  allow(perMin) {
    const now = Date.now();
    this.minute = this.minute.filter(t => now - t < 60000);
    if (this.minute.length >= Math.max(1, perMin || 6)) return false;
    this.minute.push(now); return true;
  }

  async call(t, body, timeoutMs = 30000) {
    const t0 = Date.now();
    const r = await this.fetch(t.base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t.key, 'HTTP-Referer': 'https://github.com/Mi-Miracle/Mod-Drop', 'X-Title': 'Mod Drop' },
      body: JSON.stringify({ model: t.model, temperature: 0.7, max_tokens: 700, ...body }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (j.error && (j.error.message || j.error)) || j.detail || j.message || ('HTTP ' + r.status);
      const e = new Error(r.status === 429 ? 'ліміт сервісу вичерпано (429)' : r.status === 401 || r.status === 403 ? 'ключ не підходить (' + r.status + ')' : String(msg).slice(0, 200));
      e.status = r.status; throw e;
    }
    this.stats.lastMs = Date.now() - t0;
    const m = j.choices && j.choices[0] && j.choices[0].message;
    if (!m) throw new Error('порожня відповідь');
    return m;
  }

  // 📶 запис зв'язку: скільки вдалих і невдалих запитів, середня швидкість, остання помилка
  note(t, ok, ms, err) {
    const k = this.downKey(t), n = this.net.get(k) || { ok: 0, fail: 0, avgMs: 0, lastMs: 0, lastOkAt: 0, lastFailAt: 0, lastErr: '' };
    if (ok) { n.ok++; n.lastMs = ms; n.avgMs = n.avgMs ? Math.round(n.avgMs * 0.7 + ms * 0.3) : ms; n.lastOkAt = Date.now(); }
    else { n.fail++; n.lastFailAt = Date.now(); n.lastErr = String(err || '').slice(0, 160); }
    this.net.set(k, n); if (this.net.size > 60) this.net.delete(this.net.keys().next().value);
  }
  statOf(base, model) { const n = this.net.get(base + '|' + model); return n ? { ...n, state: n.lastOkAt >= n.lastFailAt ? 'ok' : 'fail' } : null; }
  // 📶 швидка перевірка зв'язку: 1 токен. Не рахується в денний ліміт
  async ping(t) {
    const t0 = Date.now();
    try { await this.call(t, { messages: [{ role: 'user', content: 'ok' }], max_tokens: 1, temperature: 0 }, 12000); const ms = Date.now() - t0; this.note(t, true, ms); this.down.delete(this.downKey(t)); return { ok: true, ms }; }
    catch (e) { this.note(t, false, 0, e.message); return { ok: false, ms: Date.now() - t0, error: e.message, status: e.status || 0 }; }
  }
  // головний → запасний → аварійні. Модель, що впала, відпочиває: 429 — 90 с, поганий ключ — 10 хв, збій чи таймаут — 45 с
  downKey(t) { return t.base + '|' + t.model; }
  isDown(t) { const u = this.down.get(this.downKey(t)); if (u && u <= Date.now()) { this.down.delete(this.downKey(t)); return false; } return !!u; }
  health() { const now = Date.now(), o = {}; for (const [k, u] of this.down) if (u > now) o[k] = Math.ceil((u - now) / 1000); return o; }
  async callAny(targets, body) {
    let last = null;
    const list = targets.filter(Boolean);
    const live = list.filter(t => !this.isDown(t));
    // якщо всі відпочивають — пробуємо всіх ще раз, краще повільна відповідь, ніж мовчання
    for (const t of (live.length ? live : list)) {
      if (!this.left(t)) { last = new Error(t.model + ': денний ліміт вичерпано'); continue; }
      const by = this.today(); by[t.model] = (by[t.model] || 0) + 1;
      try { this.stats.calls++; const m = await this.call(t, body); this.stats.lastVia = t.model; this.stats.lastAt = Date.now(); this.down.delete(this.downKey(t)); this.note(t, true, this.stats.lastMs); return m; }
      catch (e) {
        last = e; this.note(t, false, 0, e.message); this.stats.errors++; this.stats.lastError = t.model + ': ' + e.message;
        this.down.set(this.downKey(t), Date.now() + (e.status === 429 ? 90000 : e.status === 401 || e.status === 403 ? 600000 : 45000));
      }
    }
    throw last || new Error('ШІ не налаштований: додай ключ');
  }

  // відповідь без російського: ще одна спроба з суворим нагадуванням, далі — null
  async clean(targets, messages, banned, why = 'ru') {
    for (let i = 0; i < 2; i++) {
      const warn = why === 'ban' ? 'УВАГА: попередня відповідь містила слово, за яке Twitch банить (образа, мат, сексуальне чи погроза). Скажи те саме без нього, українською.'
        : 'УВАГА: попередня відповідь містила російську. Відповідай ВИКЛЮЧНО українською мовою, без жодного російського слова.';
      const msgs = i ? [...messages, { role: 'system', content: warn }] : messages;
      const m = await this.callAny(targets, { messages: msgs });
      const text = stripThink(m.content);
      const bad = text ? badOf(text, banned) : 'empty';
      if (!bad) return text;
      if (bad === 'ru') this.stats.ruBlocked++; else if (bad === 'ban') this.stats.banBlocked++;
      if (bad !== 'empty') why = bad;
      if (i === 1 && bad === 'ban') return maskBanned(text, banned);   // двічі заборонене — замазуємо
    }
    return null;
  }

  // Головне: питання → (функції) → відповідь.
  //   o.system — характер і правила; o.context — що відбувається (чат, гра); o.tools — [{name, description, parameters, run(args)}]
  //   o.brain / o.fallback / o.talker — цілі з AI.target()
  async ask(o) {
    const targets = [o.brain, o.fallback, ...(o.extra || [])];
    const messages = [{ role: 'system', content: o.system }];
    if (o.context) messages.push({ role: 'system', content: o.context });
    messages.push(...(o.history || []), { role: 'user', content: o.text });
    const done = [];
    const tools = (o.tools || []).length ? o.tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters || { type: 'object', properties: {} } } })) : null;
    let reply = '';
    for (let step = 0; step < 3; step++) {
      const m = await this.callAny(targets, { messages, ...(tools ? { tools, tool_choice: 'auto' } : {}) });
      const calls = (m.tool_calls || []).filter(c => c && c.function);
      if (!calls.length) { reply = stripThink(m.content); break; }
      messages.push({ role: 'assistant', content: m.content || '', tool_calls: calls });
      for (const c of calls.slice(0, 3)) {
        const tool = o.tools.find(t => t.name === c.function.name);
        let args = {}; try { args = JSON.parse(c.function.arguments || '{}'); } catch {}
        let out;
        try { out = tool ? await tool.run(args) : 'невідома дія'; done.push(tool ? (typeof out === 'string' && !tool.quiet ? out : (out && out.label) || tool.name) : ''); }
        catch (e) { out = 'не вийшло: ' + e.message; }
        if (out && typeof out === 'object' && out.data !== undefined) out = out.data;   // { label, data }: label — у список «зроблено», data — моделі
        messages.push({ role: 'tool', tool_call_id: c.id || c.function.name, content: String(typeof out === 'string' ? out : JSON.stringify(out)).slice(0, 1500) });
      }
    }
    // ✍️ модель для відповідей: окрема модель робить живу українську відповідь із того, що вирішив мозок
    if (o.talker) {
      const sys = o.system + '\n\nТи — голос маскота. Перепиши чернетку відповіді живою розмовною українською у своєму стилі, коротко (1–2 речення). Нічого не вигадуй понад чернетку.';
      const draft = 'Питання: ' + o.text + '\nЗроблено: ' + (done.filter(Boolean).join('; ') || 'нічого') + '\nЧернетка: ' + (reply || '(порожньо)');
      try { const t = await this.clean([o.talker, o.brain], [{ role: 'system', content: sys }, { role: 'user', content: draft }], o.banned); if (t) reply = t; }
      catch (e) { this.stats.lastError = 'модель відповідей: ' + e.message; }
    }
    const bad = reply ? badOf(reply, o.banned) : null;
    if (bad) {
      if (bad === 'ru') this.stats.ruBlocked++; else this.stats.banBlocked++;
      reply = await this.clean(targets, [...messages, { role: 'assistant', content: reply }], o.banned, bad).catch(() => null) || (bad === 'ban' ? maskBanned(reply, o.banned) : '');
    }
    if (reply && bannedHit(reply, o.banned)) reply = maskBanned(reply, o.banned);   // остання страховка
    reply = reply.replace(/\s+/g, ' ').trim().slice(0, o.maxLen || 400);
    return { reply, done: done.filter(Boolean) };
  }

  // 🇺🇦 тест: як модель розуміє й відповідає на сленг. Повертає по кожному повідомленню відповідь, час і чи була російська
  async uaTest(target, system, n = UA_TEST.length, banned = []) {
    const out = [];
    for (const q of UA_TEST.slice(0, n)) {
      const t0 = Date.now();
      try {
        const m = await this.call(target, { messages: [{ role: 'system', content: system }, { role: 'user', content: q }], max_tokens: 300 });
        const a = stripThink(m.content).replace(/\s+/g, ' ').trim();
        out.push({ q, a: a.slice(0, 300), ru: isRu(a), ban: !!bannedHit(a, banned), ms: Date.now() - t0 });
      } catch (e) { out.push({ q, error: e.message, ms: Date.now() - t0 }); }
    }
    const okN = out.filter(x => x.a && !x.ru && !x.ban).length;
    return { results: out, score: Math.round(okN / out.length * 100), avgMs: Math.round(out.reduce((s, x) => s + x.ms, 0) / out.length) };
  }

  // 📋 які моделі є в сервісу (GET /models) — щоб обрати зі списку, а не вгадувати назву
  async models(t, provider) {
    const r = await this.fetch(t.base + '/models', { headers: { Authorization: 'Bearer ' + t.key }, signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'ключ не підходить (' + r.status + ')' : 'HTTP ' + r.status);
    const list = (j.data || j.models || []).map(m => typeof m === 'string' ? { id: m } : m).filter(m => m && m.id);
    return list.map(m => ({ id: m.id, tag: modelTag(provider, m.id, m.pricing && String(m.pricing.prompt) === '0' && String(m.pricing.completion) === '0'), ctx: +m.context_length || 0 })).sort((a, b) => a.id < b.id ? -1 : 1);
  }
}

module.exports = { AI, PROVIDERS, modelTag, UA_TEST, stripThink, isRu, compileBanned, bannedHit, maskBanned, badOf };
