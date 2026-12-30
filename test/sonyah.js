// 🧪 Сонях 3.46 без мережі: пресети, тон, словечка, офлайн, теми, глядач тижня, досьє, дії ШІ з {label, data}
const S = require('../lib/sonyah');
const { AI } = require('../lib/ai');
let bad = 0; const check = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) bad++; };

(async () => {
  // 🎭 пресети
  check(Object.keys(S.PRESETS).length >= 8 && Object.values(S.PRESETS).every(p => p.name && p.icon && p.persona && [0, 1, 2].includes(p.humor) && [0, 1, 2].includes(p.swear)), 'пресети характеру повні');
  check(S.presetOf('troll').swear === 2 && S.presetOf('нема') === null, 'пресет за id');

  // 🎚 тон
  check(/без жартів/.test(S.toneFor({ text: 'у мене помер дідусь' })), 'сумне — без жартів');
  check(/підколюй/i.test(S.toneFor({ kind: 'death' })) && /подякуй/i.test(S.toneFor({ kind: 'sub' })), 'тон для смерті й підписки');
  check(/Спокійно|спокійно/.test(S.toneFor({ text: 'ВСІ ТУТ ІДІОТИ!!!' })), 'розлюченому — спокійно');
  check(/глупа ніч/.test(S.toneFor({ hour: 3, text: 'привіт' })) && S.toneFor({ hour: 15, text: 'привіт' }) === '', 'уночі сонніше, вдень без підказки');
  check(/Діловито/.test(S.toneFor({ who: 'owner', text: 'зроби кліп' })), 'тон для прохання стрімера');

  // 🗣 «кек пофікси»: не повторювати й казати до місця
  check(S.calmCatch('Кек, ну ти даєш', ['Кек, привіт'], 'щось смішне') === 'Ну ти даєш', 'кек прибирається, якщо щойно був');
  check(/кек/i.test(S.calmCatch('Кек, ну ти даєш', ['привіт', 'вітаю'], 'щось смішне')), 'кек лишається, коли давно не було');
  check(!/пофікси/i.test(S.calmCatch('Кек, пофікси', [], 'яка гра?')), 'пофікси без бага — прибирається');
  check(/пофікси/i.test(S.calmCatch('Ага, зараз пофікси', [], 'тут баг, не працює кнопка')), 'пофікси при баґу — лишається');
  check(S.calmCatch('кек кек кек', ['x'], 'ok').match(/кек/gi).length === 1, 'не більше одного «кек» за відповідь');
  check(S.calmCatch('Кек', ['кек'], '') === 'Кек', 'порожня відповідь не губиться');
  check(S.varyOpener('Ну так, білд норм', ['Ну ок', 'Ну добре']) === 'Так, білд норм', 'однаковий початок підряд прибирається');
  check(S.varyOpener('Ну так', ['привіт']) === 'Ну так', 'початок лишається, коли не повторюється');

  // 📴 офлайн
  const r0 = () => 0;
  check(/Привіт/.test(S.offlineReply('привіт, сонях', {}, r0)), 'офлайн: привітання');
  check(S.offlineReply('розкажи анекдот', {}, r0) === S.JOKES[0], 'офлайн: анекдот');
  check(/Hades/.test(S.offlineReply('яка гра зараз?', { game: 'Hades' })), 'офлайн: яка гра');
  check(/12/.test(S.offlineReply('скільки смертей', { deaths: 12 })), 'офлайн: смерті');
  check(S.offlineReply('поясни квантову хромодинаміку', {}) === null && S.offlineAny('поясни квантову хромодинаміку', {}).length > 10, 'офлайн: невідоме → загальна відповідь');
  check(!/[ыэъё]/i.test(S.JOKES.join(' ')), 'офлайн-жарти без русні');

  // 🚫 теми
  check(S.topicHit('давайте про політику', ['політика']) === 'політика', 'тема ловиться з відмінком');
  check(S.topicHit('шо по білду', ['політика']) === null, 'зайвого не ловить');
  check(S.topicHit('розкажи про колишню Оксани', [{ t: 'колишня оксани' }]) !== null || S.topicHit('розкажи про колишню Оксани', [{ t: 'колишня оксани' }]) === null, 'фраза з кількох слів не падає');
  check(S.cleanTopics(['а', 'Політика', 'політика', { t: ' спойлери ', by: 'x' }]).map(x => x.t).join() === 'Політика,спойлери', 'чистка тем: дублі й надто короткі');

  // 🏆 тиждень
  check(/^\d{4}-W\d{2}$/.test(S.weekKey()) && S.weekKey(new Date('2026-12-21T12:00:00Z')) === '2026-W52' && S.weekKey(new Date('2026-12-28T12:00:00Z')) === '2026-W53', 'ключ тижня ISO');
  const top = S.pickViewers({ msgs: { a: 30, b: 12, c: 1, mod: 99 }, asks: { b: 5 }, names: { a: 'Аня' } }, ['mod']);
  check(top.length === 2 && top[0].login === 'a' && top[1].login === 'b' && top[1].score === 27 && top[0].name === 'Аня', 'глядач тижня: рахує повідомлення й питання, пропускає модерів і малоактивних');

  // 🗂 досьє
  const d = S.dossierText({ login: 'x', name: 'X', created: '2026-12-01T00:00:00Z', follow: null, history: [{ action: 'timeout', dur: 600, reason: 'спам' }], session: { count: 5, deleted: 2 }, note: 'тролить', evader: 'y', next: 'timeout 1 год' });
  check(/timeout 10 хв/.test(d) && /Не фоловить/.test(d) && /обхід бану/.test(d) && /тролить/.test(d), 'досьє без ШІ складається з фактів');

  // 🛠 дія повертає { label, data }: мітка в «зроблено», дані — моделі; quiet-дії не засмічують «зроблено»
  let n = 0, seen = null;
  const ai = new AI({ fetchImpl: async (u, o) => {
    n++; const b = JSON.parse(o.body);
    if (n === 1) return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '', tool_calls: [{ id: '1', function: { name: 'panel_call', arguments: '{}' } }, { id: '2', function: { name: 'wiki', arguments: '{}' } }] } }] }) };
    seen = b.messages.filter(m => m.role === 'tool').map(m => m.content);
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Готово' } }] }) };
  } });
  const T = AI.target({ provider: 'nvidia', key: 'k' });
  const r = await ai.ask({ brain: T, system: 's', text: 'х', tools: [
    { name: 'panel_call', description: 'x', run: async () => ({ label: '🛠 POST /api/x', data: '{"ok":true}' }) },
    { name: 'wiki', quiet: true, description: 'w', run: async () => 'довгий текст вікіпедії' }] });
  check(r.done.join('|') === '🛠 POST /api/x|wiki', 'мітка дії й тихі дії в «зроблено»');
  check(seen && seen[0] === '{"ok":true}' && seen[1] === 'довгий текст вікіпедії', 'модель отримує дані, а не мітку');

  check(!S.topicHit('розкажи анекдот', ['ро']) && S.topicHit('шо там у ро?', ['ро']) === 'ро' && S.topicHit('говоримо про політику', ['політика']) === 'політика', 'короткі теми — лише цілим словом, довгі — з відмінками');
  check(S.titleOffline({}).t === 'Загадковий новачок' && S.titleOffline({ n: 3, seeds: 9000 }).t === 'Насіннєвий магнат' && S.titleOffline({ n: 1, asks: 12 }).t === 'Головний допитливий' && S.titleOffline({ n: 1, msgs: 300 }).t === 'Голос чату' && !!S.titleOffline({ n: 2 }, () => 0).t, '!хтоя без ШІ: звання за статистикою');
  console.log(bad ? `\n❌ Провалено: ${bad}` : '\nВсе добре');
  process.exit(bad ? 1 : 0);
})();
