// 🧪 ШІ-Сонях без мережі: фейковий сервіс перевіряє виклик функцій, запасний сервіс, відсів російської, прибирання <think>
const { AI, stripThink, isRu, modelTag } = require('../lib/ai');
let bad = 0; const check = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) bad++; };
const res = (status, body) => ({ ok: status < 400, status, json: async () => body });
const msg = m => res(200, { choices: [{ message: m }] });

(async () => {
  check(stripThink('<think>хм</think>Привіт') === 'Привіт', 'прибирає <think>');
  check(isRu('Привет, как дела?') && isRu('это ещё что'), 'бачить російську');
  check(!isRu('Привіт, шо по білду?') && !isRu('кек, знову здох 😂'), 'не чіпає українську');

  // виклик функції → результат → відповідь
  let n = 0, ran = null;
  const ai = new AI({ fetchImpl: async (url, o) => { n++; const b = JSON.parse(o.body); if (n === 1) { check(Array.isArray(b.tools) && b.tools[0].function.name === 'make_clip', 'передає функції'); return msg({ content: '', tool_calls: [{ id: 'c1', function: { name: 'make_clip', arguments: '{}' } }] }); } check(b.messages.some(m => m.role === 'tool'), 'повертає результат функції'); return msg({ content: 'Кліп готовий, легенда 🌻' }); } });
  const T = AI.target({ provider: 'nvidia', key: 'k' });
  check(T && T.base === 'https://integrate.api.nvidia.com/v1' && T.model.includes('nemotron'), 'пресет NVIDIA');
  const r = await ai.ask({ brain: T, system: 's', text: 'зроби кліп', tools: [{ name: 'make_clip', description: 'кліп', run: async () => { ran = true; return '✂️ кліп'; } }] });
  check(ran && r.reply === 'Кліп готовий, легенда 🌻' && r.done[0] === '✂️ кліп', 'виконує дію й відповідає');

  // запасний сервіс, коли головний дав 429
  const ai2 = new AI({ fetchImpl: async url => url.includes('nvidia') ? res(429, { error: { message: 'rate' } }) : msg({ content: 'Я з запасного' }) });
  const r2 = await ai2.ask({ brain: T, fallback: AI.target({ provider: 'groq', key: 'g' }), system: 's', text: 'привіт' });
  check(r2.reply === 'Я з запасного' && ai2.stats.errors === 1, 'перемикається на запасний');

  // російська → повтор → якщо знову російська, мовчить
  let k = 0;
  const ai3 = new AI({ fetchImpl: async () => { k++; return msg({ content: k === 1 ? 'Привет, это я' : 'Привіт, це я 🌻' }); } });
  const r3 = await ai3.ask({ brain: T, system: 's', text: 'хто ти?' });
  check(r3.reply === 'Привіт, це я 🌻' && ai3.stats.ruBlocked >= 1, 'переробляє російську відповідь');
  const ai4 = new AI({ fetchImpl: async () => msg({ content: 'Что это такое' }) });
  const r4 = await ai4.ask({ brain: T, system: 's', text: 'хто ти?' });
  check(r4.reply === '', 'вперто російське — мовчить');

  // «язик» переписує відповідь
  const ai5 = new AI({ fetchImpl: async (url, o) => msg({ content: JSON.parse(o.body).model === 'talk' ? 'Йоу, чат 🌻' : 'Hello chat' }) });
  const r5 = await ai5.ask({ brain: T, talker: { base: 'http://x', model: 'talk', key: 'x' }, system: 's', text: 'привітайся' });
  check(r5.reply === 'Йоу, чат 🌻', '«язик» пише українською');

  // ліміт на хвилину
  const ai6 = new AI(); check(ai6.allow(2) && ai6.allow(2) && !ai6.allow(2), 'ліміт запитів на хвилину');

  // тест української рахує бал
  const ai7 = new AI({ fetchImpl: async (url, o) => msg({ content: JSON.parse(o.body).messages[1].content.includes('білд') ? 'Ну это сложно' : 'Норм питання 🌻' }) });
  const t7 = await ai7.uaTest(T, 's', 4);
  check(t7.results.length === 4 && t7.results[0].ru === true && t7.score === 75, 'тест української рахує бал');

  // 🛡 заборонені на Twitch слова
  const { compileBanned, badOf, maskBanned } = require('../lib/ai');
  const B = compileBanned(require('../lib/ai-twitch-safe.json'), 'ананас');
  check(badOf('ти підор', B) === 'ban' && badOf('іди нахуй', B) === 'ban' && badOf('вбий себе', B) === 'ban', 'ловить образи, важкий мат і заклики');
  check(!badOf('капець, бля, знову респ 😂', B) && !badOf('членство в клубі', B), 'легка лайка й звичайні слова проходять');
  check(badOf('люблю ананаси', B) === 'ban', 'свої заборонені слова');
  check(!badOf('сука', compileBanned(require('../lib/ai-twitch-safe.json'), '', ['heavy'])), 'лайка «більше» вимикає групу важкого мату');
  check(maskBanned('ну ти підор', B) === 'ну ти п***', 'замазує зірочками');
  let z = 0;
  const ai8 = new AI({ fetchImpl: async () => { z++; return msg({ content: z === 1 ? 'Ти підор 😂' : 'Ти легенда 😂' }); } });
  const r8 = await ai8.ask({ brain: T, system: 's', text: 'хто я?', banned: B });
  check(r8.reply === 'Ти легенда 😂' && ai8.stats.banBlocked === 1, 'переписує відповідь із забороненим словом');
  const ai9 = new AI({ fetchImpl: async () => msg({ content: 'Ти підор 😂' }) });
  const r9 = await ai9.ask({ brain: T, system: 's', text: 'хто я?', banned: B });
  check(r9.reply === 'Ти п*** 😂', 'вперто заборонене — замазує');

  // 💸 денний ліміт: вичерпано — іде на запасний
  const ai10 = new AI({ fetchImpl: async url => msg({ content: url.includes('nvidia') ? 'головний' : 'запасний' }) });
  const T1 = AI.target({ provider: 'nvidia', key: 'k', dayLimit: 1 }), F1 = AI.target({ provider: 'groq', key: 'g' });
  const q1 = await ai10.ask({ brain: T1, fallback: F1, system: 's', text: 'а' }), q2 = await ai10.ask({ brain: T1, fallback: F1, system: 's', text: 'б' });
  check(q1.reply === 'головний' && q2.reply === 'запасний' && ai10.used(T1.model) === 1 && ai10.left(T1) === 0, 'денний ліміт: рахує й перемикає на запасний');

  // 🚑 аварійні моделі: мозок і запасна лежать → відповідає перша аварійна; впала модель відпочиває й не чекається знову
  { let hits = [];
    const ai11 = new AI({ fetchImpl: async (url, o) => { const m = JSON.parse(o.body).model; hits.push(m); return /llama-3.3-70b-versatile|nemotron-3-ultra-550b-a55b$/.test(m) && !url.includes('openrouter') ? res(429, { error: { message: 'rate' } }) : msg({ content: 'аварійна ' + m }); } });
    const A1 = AI.target({ provider: 'nvidia', key: 'k' }), A2 = AI.target({ provider: 'groq', key: 'g' }), A3 = AI.target({ provider: 'custom', base: 'http://x/v1', model: 'e1', key: 'e' }), A4 = AI.target({ provider: 'custom', base: 'http://x/v1', model: 'e2', key: 'e' });
    const r = await ai11.ask({ brain: A1, fallback: A2, extra: [A3, A4], system: 's', text: 'а' });
    check(r.reply === 'аварійна e1' && hits.length === 3, 'аварійна: мозок і запасна впали — відповідає перша аварійна');
    hits = []; const r2b = await ai11.ask({ brain: A1, fallback: A2, extra: [A3, A4], system: 's', text: 'б' });
    check(r2b.reply === 'аварійна e1' && hits.length === 1 && ai11.isDown(A1) && ai11.health()[A1.base + '|' + A1.model] > 0, 'впала модель відпочиває: другий запит іде одразу на аварійну');
    check(modelTag('openrouter', 'x/y:free') === 'free' && modelTag('openrouter', 'x/y') === 'paid' && modelTag('openrouter', 'x/y', true) === 'free' && modelTag('groq', 'a') === 'limit' && modelTag('custom', 'a') === '', 'підписи моделей: free / платна / ліміт');
    const ai12 = new AI({ fetchImpl: async () => res(500, {}) }); let thrown = false;
    try { await ai12.ask({ brain: A1, fallback: A2, system: 's', text: 'в' }); } catch { thrown = true; }
    try { await ai12.ask({ brain: A1, fallback: A2, system: 's', text: 'в' }); } catch {}
    check(thrown && ai12.stats.calls === 4, 'усі впали: помилка, а наступна спроба знову пробує всіх');
  }

  console.log(bad ? `\n❌ ШІ: ${bad} помилок` : '\n✅ ШІ-Сонях: усе гаразд');
  process.exit(bad ? 1 : 0);
})();
