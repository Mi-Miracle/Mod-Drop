// 🐣 Тамагочі каналу: соняшник має три шкали — ситість, настрій і сон. Чат доглядає за ним командами.
// Тут лише чиста логіка (без сервера), щоб її легко перевіряти тестом.

const KEYS = ['food', 'fun', 'rest'];
// скільки відсотків шкали зникає за хвилину на швидкості «звичайно»
const BASE = { food: 0.45, fun: 0.6, rest: 0.3 };
const SPEED = { slow: 0.5, normal: 1, fast: 2 };
const clamp = v => Math.max(0, Math.min(100, v));

const FOODS = [
  ['🌰', 'насіннячко'], ['🍯', 'мед'], ['💧', 'водичка'], ['🍪', 'печиво'], ['🥟', 'вареник'], ['🍉', 'кавун'],
  ['🥕', 'морквинка'], ['🍎', 'яблучко'], ['🥞', 'млинчик'], ['🍓', 'полуниця'],
];
const GAMES = [
  ['⚽', 'м\'ячик', 'dance'], ['🪁', 'повітряний змій', 'spin'], ['🫣', 'хованки', 'peek'], ['🎶', 'танці', 'dance'],
  ['🦋', 'метелик', 'butterfly'], ['🎈', 'кулька', 'spin'], ['🧩', 'пазл', 'look'],
];
const THANKS = ['Смачно! Дякую', 'Ням-ням! Дякую', 'Ох, як добре! Дякую', 'Ммм! Дякую'];
const FUNS = ['Ура! Ще!', 'Як весело!', 'Хі-хі!', 'Ще разок?'];
const CLEANS = ['Чистота — то краса! ✨', 'Дякую, тепер так свіжо!', 'Ой, як соромно… дякую 🙈'];
const PETS = ['Мур-р… ой, я ж соняшник 🌻', 'Обіймашки! 💛', 'Як приємно!', 'Ще погладь!'];
const WATERS = ['Буль-буль! Смачна водичка', 'Ох, як освіжає!', 'Я росту! 🌱'];

const fresh = () => ({ food: 80, fun: 80, rest: 80, poop: 0, poopAt: 0, wetAt: 0 });

// шкали тануть з часом
function decay(p, minutes, speed) {
  const k = (SPEED[speed] || 1) * Math.max(0, minutes);
  for (const x of KEYS) p[x] = clamp(p[x] - BASE[x] * k);
  if (p.poop > 0) p.fun = clamp(p.fun - .25 * p.poop * k);   // у бруді сумно
  return p;
}

// загальний настрій: найнижча шкала важить найбільше
function mood(p) {
  const lo = Math.min(p.food, p.fun, p.rest), avg = (p.food + p.fun + p.rest) / 3;
  const v = Math.round(lo * 0.6 + avg * 0.4);
  const face = (p.poop || 0) >= 2 && v >= 30 ? '🤢' : v >= 75 ? '😄' : v >= 50 ? '🙂' : v >= 30 ? '😕' : v >= 12 ? '😢' : '😭';
  return { v, face };
}

// найнагальніше бажання — для скарг і підказок
function need(p) {
  const lo = KEYS.reduce((a, b) => (p[b] < p[a] ? b : a));
  return p[lo] < 30 ? lo : '';
}

// образився: якась шкала впала до нуля. Повертається, коли всі шкали вище 35
const shouldSulk = p => KEYS.some(k => p[k] <= 0);
const canReturn = p => KEYS.every(k => p[k] >= 35);

const pick = (list, rnd = Math.random) => list[Math.floor(rnd() * list.length)];

// догляд: повертає, що змінилось. kind: feed | play | sleep
function care(p, kind, rnd = Math.random) {
  if (kind === 'feed') {
    if (p.food >= 96) return { ok: false, why: 'full' };
    const [icon, name] = pick(FOODS, rnd), gain = 22 + Math.round(rnd() * 8);
    p.food = clamp(p.food + gain);
    return { ok: true, kind, icon, item: name, gain, line: pick(THANKS, rnd) };
  }
  if (kind === 'play') {
    if (p.fun >= 96) return { ok: false, why: 'full' };
    if (p.rest < 8) return { ok: false, why: 'tired' };
    const [icon, name, act] = pick(GAMES, rnd), gain = 20 + Math.round(rnd() * 8);
    p.fun = clamp(p.fun + gain); p.rest = clamp(p.rest - 4); p.food = clamp(p.food - 2);
    return { ok: true, kind, icon, item: name, act, gain, line: pick(FUNS, rnd) };
  }
  if (kind === 'sleep') {
    if (p.rest >= 90) return { ok: false, why: 'awake' };
    const gain = 40;
    p.rest = clamp(p.rest + gain);
    return { ok: true, kind, icon: '🌙', item: 'колискова', gain, line: 'Добраніч… хр-р' };
  }
  if (kind === 'clean') {
    if (!(p.poop > 0)) return { ok: false, why: 'clean' };
    p.poop--; p.fun = clamp(p.fun + 4);
    return { ok: true, kind, icon: '🧹', item: 'прибирання', gain: 4, line: p.poop ? 'Дякую! Ще трошки лишилось…' : pick(CLEANS, rnd) };
  }
  if (kind === 'pet') {
    if (p.fun >= 98) return { ok: false, why: 'full' };
    p.fun = clamp(p.fun + 8);
    return { ok: true, kind, icon: '💖', item: 'обіймашки', gain: 8, line: pick(PETS, rnd) };
  }
  if (kind === 'water') {
    if (p.wetAt && Date.now() - p.wetAt < 4 * 60000) return { ok: false, why: 'wet' };
    p.wetAt = Date.now(); p.food = clamp(p.food + 10); p.fun = clamp(p.fun + 3);
    return { ok: true, kind, icon: '💧', item: 'водичка', gain: 10, line: pick(WATERS, rnd) };
  }
  return { ok: false, why: 'unknown' };
}
// 💩 після їжі соняшник рано чи пізно «прибирає за собою» сам не вміє — чат має прибрати. До 3 купок
const POOP_MAX = 3;
function poopTick(p, now, rnd = Math.random) {
  if ((p.poop || 0) >= POOP_MAX) return false;
  if (p.poopAt && now >= p.poopAt) { p.poop = (p.poop || 0) + 1; p.poopAt = 0; return true; }
  return false;
}
// після годування — через 3–7 хвилин
const afterFeed = (p, now, rnd = Math.random) => { if (!p.poopAt && (p.poop || 0) < POOP_MAX && rnd() < .7) p.poopAt = now + (3 + rnd() * 4) * 60000; };

// команди чату → вид догляду
const CMDS = {
  feed: /^!(?:нагодувати|погодувати|годувати|їсти|feed)(?:\s|$)/i,
  play: /^!(?:погратись|погратися|гратись|грати|пограти|play)(?:\s|$)/i,
  sleep: /^!(?:колискова|спати|спатки|sleep)(?:\s|$)/i,
  clean: /^!(?:прибрати|прибери|прибирання|почистити|clean)(?:\s|$)/i,
  pet: /^!(?:погладити|погладь|обійняти|обійми|обіймашки|hug)(?:\s|$)/i,
  water: /^!(?:полити|полий|водичка|water)(?:\s|$)/i,
  status: /^!(?:маскот|соняшник|тамагочі|pet)\s*$/i,
};
function parse(text) {
  const t = String(text || '').trim();
  for (const [k, re] of Object.entries(CMDS)) if (re.test(t)) return k;
  return '';
}

module.exports = { KEYS, SPEED, FOODS, GAMES, POOP_MAX, fresh, decay, mood, need, shouldSulk, canReturn, care, parse, clamp, poopTick, afterFeed };
