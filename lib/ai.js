// 🤖 ШІ-Сонях: мозок маскота. Будь-який OpenAI-сумісний сервіс (NVIDIA Nemotron, OpenRouter, Groq, свій).
//   • «Мозок» вирішує, ЩО зробити (виклик функцій: кліп, трюк маскота, вікторина…). Назви функцій англійські — мова не важлива.
//   • «Язик» (необов'язково) — окрема модель, що краще знає українську, переписує відповідь для людей.
//   • Захист від русні: якщо у відповіді російське — пробуємо ще раз суворіше, а ні — мовчимо.
//   • Запасний сервіс: головний упав чи вичерпав ліміт — питаємо запасний.
const rufilter = require('./rufilter');

const PROVIDERS = {
  nvidia: { name: 'NVIDIA (build.nvidia.com)', base: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3-ultra-550b-a55b', keyUrl: 'https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b' },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', model: 'nvidia/nemotron-3-ultra-550b-a55b:free', keyUrl: 'https://openrouter.ai/settings/keys' },
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', keyUrl: 'https://console.groq.com/keys' },
  custom: { name: 'Свій (OpenAI-сумісний)', base: '', model: '', keyUrl: '' },
};

// тест української: типові повідомлення чату зі сленгом і суржиком
const UA_TEST = [
  'шо по білду, який краще качати?', 'кек, ти знову здох 😂', 'сонях, розкажи анекдот', 'го дуель зі мною, якшо не зассав',
  'яку гру будеш грати наступною?', 'чат, хто з Києва?', 'ти бот чи живий?', 'зашквар, а не катка', 'дай пораду новачку в цій грі',
  'шо таке насінинки і як їх фармити?', 'стрімер топ, лайк', 'скільки ще будеш стрімити сьогодні?',
];

const stripThink = s => String(s || '').replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').replace(/^\s*<\/think>/i, '').trim();
// російське: літери, яких нема в українській, або російські слова
const isRu = s => /[ыэъё]/i.test(s) || rufilter.isRussianText(s);

class AI {
  constructor({ fetchImpl } = {}) {
    this.fetch = fetchImpl || ((...a) => fetch(...a));
    this.stats = { calls: 0, errors: 0, ruBlocked: 0, lastError: '', lastAt: 0, lastMs: 0, lastVia: '' };
    this.minute = [];   // часи запитів за останню хвилину
  }

  // { base, model, key } з налаштувань: пресет + свої поправки
  static target(t) {
    if (!t) return null;
    const p = PROVIDERS[t.provider] || PROVIDERS.custom;
    const base = String(t.base || p.base || '').replace(/\/+$/, ''), model = String(t.model || p.model || '');
    if (!base || !model || !t.key) return null;
    return { base, model, key: t.key, provider: t.provider || 'custom' };
  }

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

  // головний → запасний
  async callAny(targets, body) {
    let last = null;
    for (const t of targets.filter(Boolean)) {
      try { this.stats.calls++; const m = await this.call(t, body); this.stats.lastVia = t.model; this.stats.lastAt = Date.now(); return m; }
      catch (e) { last = e; this.stats.errors++; this.stats.lastError = t.model + ': ' + e.message; }
    }
    throw last || new Error('ШІ не налаштований: додай ключ');
  }

  // відповідь без російського: ще одна спроба з суворим нагадуванням, далі — null
  async clean(targets, messages, extra = {}) {
    for (let i = 0; i < 2; i++) {
      const msgs = i ? [...messages, { role: 'system', content: 'УВАГА: попередня відповідь містила російську. Відповідай ВИКЛЮЧНО українською мовою, без жодного російського слова.' }] : messages;
      const m = await this.callAny(targets, { messages: msgs, ...extra });
      const text = stripThink(m.content);
      if (text && !isRu(text)) return text;
      if (text) this.stats.ruBlocked++;
    }
    return null;
  }

  // Головне: питання → (функції) → відповідь.
  //   o.system — характер і правила; o.context — що відбувається (чат, гра); o.tools — [{name, description, parameters, run(args)}]
  //   o.brain / o.fallback / o.talker — цілі з AI.target()
  async ask(o) {
    const targets = [o.brain, o.fallback];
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
        try { out = tool ? await tool.run(args) : 'невідома дія'; done.push(tool ? (typeof out === 'string' ? out : tool.name) : ''); }
        catch (e) { out = 'не вийшло: ' + e.message; }
        messages.push({ role: 'tool', tool_call_id: c.id || c.function.name, content: String(typeof out === 'string' ? out : JSON.stringify(out)).slice(0, 1500) });
      }
    }
    // «язик»: окрема модель робить живу українську відповідь із того, що вирішив мозок
    if (o.talker) {
      const sys = o.system + '\n\nТи — голос маскота. Перепиши чернетку відповіді живою розмовною українською, коротко (1–2 речення). Нічого не вигадуй понад чернетку.';
      const draft = 'Питання: ' + o.text + '\nЗроблено: ' + (done.filter(Boolean).join('; ') || 'нічого') + '\nЧернетка: ' + (reply || '(порожньо)');
      try { const t = await this.clean([o.talker, o.brain], [{ role: 'system', content: sys }, { role: 'user', content: draft }]); if (t) reply = t; }
      catch (e) { this.stats.lastError = 'язик: ' + e.message; }
    }
    if (reply && isRu(reply)) {
      this.stats.ruBlocked++;
      reply = await this.clean(targets, [...messages, { role: 'assistant', content: reply }]).catch(() => null) || '';
    }
    reply = reply.replace(/\s+/g, ' ').trim().slice(0, o.maxLen || 400);
    return { reply, done: done.filter(Boolean) };
  }

  // 🇺🇦 тест: як модель розуміє й відповідає на сленг. Повертає по кожному повідомленню відповідь, час і чи була російська
  async uaTest(target, system, n = UA_TEST.length) {
    const out = [];
    for (const q of UA_TEST.slice(0, n)) {
      const t0 = Date.now();
      try {
        const m = await this.call(target, { messages: [{ role: 'system', content: system }, { role: 'user', content: q }], max_tokens: 300 });
        const a = stripThink(m.content).replace(/\s+/g, ' ').trim();
        out.push({ q, a: a.slice(0, 300), ru: isRu(a), ms: Date.now() - t0 });
      } catch (e) { out.push({ q, error: e.message, ms: Date.now() - t0 }); }
    }
    const okN = out.filter(x => x.a && !x.ru).length;
    return { results: out, score: Math.round(okN / out.length * 100), avgMs: Math.round(out.reduce((s, x) => s + x.ms, 0) / out.length) };
  }
}

module.exports = { AI, PROVIDERS, UA_TEST, stripThink, isRu };
