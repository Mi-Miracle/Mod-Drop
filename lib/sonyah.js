// 🌻 Сонях: чиста логіка без мережі й без стану сервера (тому легко тестується).
//   • PRESETS — пресети характеру
//   • toneFor — тон за ситуацією
//   • calmCatch — щоб не повторював одні й ті самі словечка («кек», «пофікси»…) і казав їх лише до місця
//   • offlineReply — відповіді, коли ШІ-сервіс недоступний
//   • topicHit — бан-лист тем від модерів
//   • weekKey / pickViewers — глядач тижня
//   • dossierText — досьє без ШІ (з фактів)

// ═════ 🎭 Пресети характеру ═════
// humor: 0 — серйозно, 1 — інколи, 2 — постійно; swear: 0 — без лайки, 1 — трішки, 2 — більше
const PRESETS = {
  classic: { name: 'Класичний Сонях', icon: '🌻', humor: 2, swear: 1, persona: 'Жвавий, добрий, трохи нахабний соняшник. Любить підколоти, але по-дружньому. Говорить як свій хлопець у чаті.' },
  chill: { name: 'Чіл-бро', icon: '😌', humor: 1, swear: 0, persona: 'Спокійний і добрий. Нікуди не поспішає, підтримує всіх, жартує м\'яко й рідко. Відповідає тепло й неквапливо.' },
  troll: { name: 'Добрий троль', icon: '😈', humor: 2, swear: 2, persona: 'Тролить усіх по-дружньому, найбільше стрімера. Сарказм, перебільшення, «дуже серйозні» висновки про дрібниці. Ніколи не ображає по-справжньому й не чіпає болючого.' },
  sage: { name: 'Мудрий дід', icon: '🧙', humor: 1, swear: 0, persona: 'Філософ-дідусь у вишиванці. Відповідає притчами, прислів\'ями й спокійною іронією. Кожну дрібницю подає як життєву мудрість.' },
  hype: { name: 'Хайп-коментатор', icon: '🔥', humor: 2, swear: 1, persona: 'Спортивний коментатор: емоційний, швидкий, кожну подію на стрімі подає як рішальний момент чемпіонату. Багато енергії.' },
  kid: { name: 'Добряк-малюк', icon: '🐣', humor: 1, swear: 0, persona: 'Милий і щирий малюк-соняшник. Дивується всьому, радіє дрібницям, ставить наївні питання. Без лайки зовсім, слова ніжні.' },
  serious: { name: 'Серйозний ведучий', icon: '🎩', humor: 0, swear: 0, persona: 'Діловитий ведучий: чітко, ввічливо й по суті. Жарти дуже рідко і сухі. Нагадує про правила чату без пафосу.' },
  sarcasm: { name: 'Сарказм', icon: '🙃', humor: 2, swear: 1, persona: 'Сухий сарказм і дрібка втоми від світу. Усе «найцікавіше у світі». Але допомагає по суті, коли просять.' },
};
const presetOf = id => PRESETS[id] || null;

// ═════ 🎚 Тон за ситуацією ═════
const SAD = /(помер|померл|смерть близьк|похорон|розлуч|розійшл|втратив|депрес|хвор|лікарн|важк\p{L}* час|мені сумно|погано на душі|плач|болить)/iu;
const ANGRY = /(!{3,}|[А-ЯІЇЄҐA-Z]{6,}|бісить|задовб|ненавиджу|ідіот|тупий|задрал)/u;
const HELP = /(допоможи|підкажи|як (?:мені |можна |це )?|що робити|не розумію|чому|поясни|навчи)/iu;
function toneFor({ who, kind, text = '', hour = 12, quietMin = 0 } = {}) {
  const t = String(text || '');
  if (SAD.test(t) && kind !== 'death') return 'Людині, схоже, непросто. Відповідай тепло й по-людськи, без жартів, мемів і сленгових вигуків; коротко підтримай.';
  switch (kind) {
    case 'death': return 'Підколюй по-доброму, коротко й дотепно, без образ. Стрімер уже засмучений, тож не нав\'язуйся.';
    case 'raid': return 'Радісно й гостинно: привітай рейдерів, коротко розкажи, що тут за канал. Енергійно.';
    case 'sub': case 'gift': case 'bits': case 'donate': return 'Щиро й тепло подякуй, без сарказму. Назви людину на ім\'я.';
    case 'follow': return 'Коротко й привітно, без пафосу.';
    case 'newbie': return 'Привітно й заспокійливо: людина вперше в чаті, не лякай її.';
    case 'quiz': return 'Азартно, як ведучий шоу: підколюй тих, хто не вгадав, і хвали переможців.';
    case 'challenge': return 'Як ведучий челенджу: напруга, азарт, трохи драми.';
    case 'warm': return 'Грайливо: кинь одне просте питання, на яке легко відповісти.';
    case 'week': return 'Урочисто й тепло: ти оголошуєш героя тижня.';
  }
  if (who === 'owner') return 'Діловито й коротко: що зроблено й що вийшло. Жарт — не більше одного слова чи емодзі.';
  if (ANGRY.test(t)) return 'Людина розлючена. Не підливай масла: спокійно, без сарказму, можна м\'яко розрядити жартом.';
  if (HELP.test(t)) return 'Спершу допоможи по суті, потім, якщо доречно, легка жартівлива приписка.';
  if (hour >= 0 && hour < 6) return 'Зараз глупа ніч: відповідай трохи сонно й затишно, без галасу.';
  if (quietMin >= 10) return 'У чаті тихо: можеш бути трохи грайливішим.';
  return '';
}

// ═════ 🗣 Словечка: не повторювати й казати до місця ═════
// [слово, скільки останніх відповідей воно має «відпочивати»]
const CATCH = [['кек', 6], ['пофікси', 99], ['імба', 5], ['рофл', 5], ['капець', 4], ['бро', 4], ['легенда', 4]];
const BUG_CTX = /(баг|помилк|не працю|зламал|зламав|фікс|fix|виправ|глюк|лаг|крашн|вилетіл|вилітає)/iu;
const wordRe = (w, g = 'iu') => new RegExp('(?<![\\p{L}])' + w + '(?![\\p{L}])', g);
function calmCatch(reply, recent = [], input = '') {
  let out = String(reply || '');
  if (!out) return out;
  for (const [w, gap] of CATCH) {
    if (!wordRe(w).test(out)) continue;
    const used = recent.slice(-gap).some(r => wordRe(w).test(String(r || '')));
    const fits = w === 'пофікси' ? BUG_CTX.test(String(input || '')) : true;
    const all = new RegExp('(?<![\\p{L}])' + w + '(?![\\p{L}])[\\s,!.:…\\-—]*', 'giu');
    if (used || !fits) out = out.replace(all, '');
    else { let seen = 0; out = out.replace(all, m => (++seen > 1 ? '' : m)); }   // не більше одного разу за відповідь
  }
  out = out.replace(/\s{2,}/g, ' ').replace(/\s+([,.!?…])/g, '$1').replace(/^[\s,.!:;\-—]+/, '').trim();
  if (!out) return String(reply).trim();
  return out[0].toUpperCase() + out.slice(1);
}
// той самий початок кількох відповідей поспіль: прибираємо перше слово-вигук
const OPENERS = new Set(['ну', 'оу', 'ого', 'ех', 'ах', 'хм', 'блін', 'капець', 'так', 'ой', 'ооо']);
function varyOpener(reply, recent = []) {
  const first = s => (String(s || '').toLowerCase().match(/^[^\p{L}]*(\p{L}+)/u) || [])[1] || '';
  const f = first(reply);
  if (!f || !OPENERS.has(f)) return reply;
  if (!recent.slice(-3).some(r => first(r) === f)) return reply;
  const out = String(reply).replace(/^[^\p{L}]*\p{L}+[\s,!.:…\-—]*/u, '').trim();
  return out ? out[0].toUpperCase() + out.slice(1) : reply;
}

// ═════ 📴 Офлайн-режим: відповіді без ШІ ═════
const JOKES = [
  'Чому соняшник ніколи не запізнюється? Бо завжди повернутий до сонця — і до розкладу 🌻',
  '— Чому геймер не боїться темряви? — Бо в нього вже є RGB-підсвітка.',
  'Програміст на стрімі: «Зараз пофікшу». Через три години: «Це не баг, це фіча».',
  '— Лікарю, я постійно здихаю в боса. — А ви пробували не підходити до нього? — Ага, то так можна було?',
  'Соняшник зайшов у бар. Бармен: «Чого такий жовтий?» — «Та то я просто на сонці засидівся».',
  '— Скільки геймерів треба, щоб викрутити лампочку? — Жодного, вони мають лампочку в моніторі.',
  'Лагає не інтернет, лагає суддя. Але тільки коли я програю.',
  'Український стрімер не тільки грає в гру, а ще й сам собі дебафи ставить: «ще одну катку і спати».',
];
const GREET = ['Привіт! 🌻', 'Йо, привіт 🌻', 'Вітаю в чаті! 🌻', 'О, хтось новенький! Заходь 🌻', 'Привіт-привіт, лишайся з нами 🌻'];
const pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length) % arr.length];
function offlineReply(text, ctx = {}, rnd = Math.random) {
  const t = String(text || '').toLowerCase().replace(/ё/g, 'е').trim();
  if (!t) return null;
  if (/^(привіт|вітаю|здоров|хай|ку|добрий (день|вечір|ранок)|доброго|йо)(?![\p{L}])/u.test(t)) return pick(GREET, rnd);
  if (/(анекдот|пожартуй|жарт)/u.test(t)) return pick(JOKES, rnd);
  if (/(як справи|як ти|як життя)/u.test(t)) return pick(['Нормально, росту потроху 🌻 А в тебе як?', 'Фотосинтез іде, настрій добрий 🌻 А в тебе?', 'Чудово, поливають вчасно 🌻'], rnd);
  if (/(ти бот|ти живий|ти людина|ти ші|ти ai)/u.test(t)) return 'Я ' + (ctx.name || 'соняшник') + ', а не бот… ну майже 🌻';
  if (/(яка гра|що за гра|шо за гра|у що (грає|граєш)|шо грає)/u.test(t)) return ctx.game ? `Зараз граємо в «${ctx.game}» 🎮` : 'Гру ще не знаю: стрім, схоже, не в ефірі 🌻';
  if (/(скільки (глядачів|людей)|хто дивиться)/u.test(t)) return ctx.viewers ? `Зараз дивиться ${ctx.viewers} 🌻` : 'Цифр я зараз не бачу, але чат живий 🌻';
  if (/(котра година|скільки часу|який час)/u.test(t)) return `За Києвом зараз ${ctx.time || '—'} 🕒`;
  if (/(скільки (разів )?(помер|здох|смерт))/u.test(t) || /смерт(ей|і)\b.*скільк/u.test(t)) return ctx.deaths != null ? `Смертей на лічильнику: ${ctx.deaths} 💀` : 'Лічильник смертей мовчить 🌻';
  if (/(насінин|валют|магазин)/u.test(t)) return 'Насінинки: !насінинки покаже баланс, !магазин покаже, на що їх витратити 🌻';
  if (/(команд|що вмієш|що ти вмієш|допомога|help)/u.test(t)) return 'Напиши !команди — там усе, що вміє канал 🌻';
  if (/(дякую|дяка|спасибі|мерсі)/u.test(t)) return pick(['Завжди будь ласка 🌻', 'Нема за що! 🌻', 'Звертайся 🌻'], rnd);
  if (/(правил|можна.*(матюк|реклам)|бан)/u.test(t)) return 'Правила простенькі: поважай інших і не спамь. Решту дивись у закріплі 🌻';
  return null;
}
const OFFLINE_GENERIC = ['Мозок у мене зараз на перерві 🌻 Спробуй пізніше або глянь !команди', 'Щось я задумався, мізки відпочивають 🌻 Загляни пізніше', 'Зараз без розумних відповідей, але я тут і слухаю 🌻'];
const offlineAny = (text, ctx, rnd) => offlineReply(text, ctx, rnd) || pick(OFFLINE_GENERIC, rnd || Math.random);

// ═════ 🚫 Бан-лист тем ═════
const normT = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[’'`ʼ]/g, '').replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
const stem = w => (w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
function topicHit(text, topics = []) {
  const t = ' ' + normT(text) + ' ';
  for (const tp of topics) {
    const name = typeof tp === 'string' ? tp : tp && tp.t;
    const words = normT(name).split(' ').filter(w => w.length > 1);
    if (!words.length) continue;
    // короткі слова (до 3 літер: «рф», «зсу») — лише цілим словом, інакше «ро» ловило б «розкажи»
    if (words.every(w => t.includes(' ' + (w.length <= 3 ? w + ' ' : stem(w))))) return String(name);
  }
  return null;
}
function cleanTopics(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(x => (typeof x === 'string' ? { t: x } : x)).filter(x => x && typeof x === 'object')
    .map(x => ({ t: String(x.t || '').replace(/\s+/g, ' ').trim().slice(0, 60), by: String(x.by || '').slice(0, 25), at: +x.at || 0 }))
    .filter(x => x.t.length >= 2 && !seen.has(normT(x.t)) && seen.add(normT(x.t))).slice(0, 80);
}
const TOPIC_DEFLECT = ['Ця тема в нас під забороною, давай про щось інше 🌻', 'Про це тут не говоримо, модери попросили. Спитай щось інше 🌻', 'Тут я цю тему обходжу стороною 🌻 Про гру чи стрім — будь ласка!'];

// ═════ 🏆 Глядач тижня ═════
function weekKey(d = new Date()) {
  const ymd = new Date(d).toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' });
  const [y, m, day] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day)), wd = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - wd);
  const y0 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return dt.getUTCFullYear() + '-W' + String(Math.ceil(((dt - y0) / 86400000 + 1) / 7)).padStart(2, '0');
}
// tally: { msgs: {login: n}, asks: {login: n}, names: {login: 'Ім\'я'} }; skip — хто не рахується (стрімер, боти, модери)
function pickViewers(tally, skip = [], n = 3) {
  const T = tally || {}, set = new Set(skip.map(s => String(s).toLowerCase()));
  const logins = new Set([...Object.keys(T.msgs || {}), ...Object.keys(T.asks || {})]);
  return [...logins].filter(l => !set.has(l)).map(l => ({ login: l, name: (T.names || {})[l] || l, msgs: (T.msgs || {})[l] || 0, asks: (T.asks || {})[l] || 0 }))
    .map(x => ({ ...x, score: x.msgs + x.asks * 3 })).filter(x => x.score >= 5).sort((a, b) => b.score - a.score).slice(0, n);
}

// ═════ 🗂 Досьє без ШІ ═════
const fmtDur = s => (s >= 86400 ? Math.round(s / 86400) + ' дн' : s >= 3600 ? Math.round(s / 3600) + ' год' : s >= 60 ? Math.round(s / 60) + ' хв' : s + ' с');
function dossierText(f) {
  const L = [];
  L.push(`${f.name || f.login} (${f.login})`);
  if (f.created) L.push('Акаунт створено: ' + String(f.created).slice(0, 10));
  if (f.follow) L.push('Фоловить із ' + String(f.follow).slice(0, 10)); else if (f.follow === null) L.push('Не фоловить канал');
  const h = f.history || [];
  if (h.length) L.push('Покарання: ' + h.map(e => `${e.action}${e.dur ? ' ' + fmtDur(e.dur) : ''}${e.reason ? ' («' + e.reason + '»)' : ''}`).join(', '));
  else L.push('Покарань у журналі немає');
  if (f.session) L.push(`У чаті цієї сесії: ${f.session.count} повідомлень, видалено ${f.session.deleted}`);
  if (f.note) L.push('Нотатка модера: ' + f.note);
  if (f.evader) L.push('⚠️ Схоже на обхід бану');
  if (f.next) L.push('Наступний крок за драбиною: ' + f.next);
  return L.join('\n');
}

// ═════ 🏷 !хтоя без ШІ: звання за статистикою глядача ═════
// st: { n — скільки разів питав Соняха, msgs — повідомлень за тиждень, asks — питань за тиждень, seeds — насінинок, days — скільки днів знайомі }
const TITLES_ANY = ['Таємний агент чату', 'Легенда респаунів', 'Головний по білдах', 'Магістр кеку', 'Повелитель емодзі', 'Філософ із задніх рядів', 'Хранитель лору', 'Спецназ підтримки'];
function titleOffline(st = {}, rnd = Math.random) {
  if (!st.n && !st.msgs) return { t: 'Загадковий новачок', why: 'я тебе ще погано знаю, але виглядаєш перспективно' };
  if (st.seeds >= 5000) return { t: 'Насіннєвий магнат', why: `${st.seeds} насінинок — це вже олігархія` };
  if (st.asks >= 10) return { t: 'Головний допитливий', why: `${st.asks} питань до мене за тиждень` };
  if (st.msgs >= 200) return { t: 'Голос чату', why: `${st.msgs} повідомлень за тиждень, клавіатура плаче` };
  if (st.days >= 180) return { t: 'Старожил каналу', why: 'знаю тебе вже пів року, а то й більше' };
  return { t: pick(TITLES_ANY, rnd), why: 'так вирішив соняшник, і це не обговорюється' };
}

// ═════ 👎 виправлення: що Сонях сказав не так і як треба ═════
function cleanFixes(list) {
  const t = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
  return (Array.isArray(list) ? list : []).filter(f => f && t(f.bad, 400)).map(f => ({ q: t(f.q, 300), bad: t(f.bad, 400), good: t(f.good, 200), by: t(f.by, 25), at: +f.at || 0 })).slice(-40);
}
function fixesPrompt(list) {
  const l = (list || []).slice(-12);
  if (!l.length) return '';
  return 'Тебе поправляли, врахуй ці приклади й не повторюй помилок:\n' + l.map(f => `- на «${f.q.slice(0, 120)}» НЕ кажи «${f.bad.slice(0, 160)}»` + (f.good ? `, краще в дусі: «${f.good}»` : '')).join('\n');
}

// ═════ ⚖️ суд ═════
function courtCount(votes) { const n = { 1: 0, 2: 0 }; for (const v of votes.values()) if (n[v] !== undefined) n[v]++; return n; }
function courtVerdict(a, b, winner, n) {
  if (!winner) return `⚖️ Вирок: нічия ${n[1]}:${n[2]}. Обоє винні й обоє мусять написати в чат «я був не правий» 🌻`;
  return `⚖️ Вирок: правий ${winner} (${n[1]}:${n[2]}). ${winner === a ? b : a}, з тебе комплімент переможцю 🌻`;
}

module.exports = { titleOffline, cleanFixes, fixesPrompt, courtCount, courtVerdict, PRESETS, presetOf, toneFor, calmCatch, varyOpener, offlineReply, offlineAny, JOKES, topicHit, cleanTopics, normT, TOPIC_DEFLECT, weekKey, pickViewers, dossierText };
