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

const fresh = () => ({ food: 80, fun: 80, rest: 80 });

// шкали тануть з часом
function decay(p, minutes, speed) {
  const k = (SPEED[speed] || 1) * Math.max(0, minutes);
  for (const x of KEYS) p[x] = clamp(p[x] - BASE[x] * k);
  return p;
}

// загальний настрій: найнижча шкала важить найбільше
function mood(p) {
  const lo = Math.min(p.food, p.fun, p.rest), avg = (p.food + p.fun + p.rest) / 3;
  const v = Math.round(lo * 0.6 + avg * 0.4);
  const face = v >= 75 ? '😄' : v >= 50 ? '🙂' : v >= 30 ? '😕' : v >= 12 ? '😢' : '😭';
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
  return { ok: false, why: 'unknown' };
}

// команди чату → вид догляду
const CMDS = {
  feed: /^!(?:нагодувати|погодувати|годувати|їсти|feed)(?:\s|$)/i,
  play: /^!(?:погратись|погратися|гратись|грати|пограти|play)(?:\s|$)/i,
  sleep: /^!(?:колискова|спати|спатки|sleep)(?:\s|$)/i,
  status: /^!(?:маскот|соняшник|тамагочі|pet)\s*$/i,
};
function parse(text) {
  const t = String(text || '').trim();
  for (const [k, re] of Object.entries(CMDS)) if (re.test(t)) return k;
  return '';
}

module.exports = { KEYS, SPEED, FOODS, GAMES, fresh, decay, mood, need, shouldSulk, canReturn, care, parse, clamp };
