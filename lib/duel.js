// ⚔️ Дуелі глядачів: класи бійців і сам бій. Бій рахується тут (на сервері), а оверлей лише програє готовий сценарій,
// тож у всіх однаковий результат і його не підробити з браузера.

const CLASSES = {
  kozak:   { name: 'Козак',       icon: '⚔️', weapon: 'шабля',          hp: 100, dmg: [15, 22], crit: .15, block: .18, dodge: .10 },
  archer:  { name: 'Лучник',      icon: '🏹', weapon: 'лук',            hp: 90,  dmg: [15, 22], crit: .28, block: .05, dodge: .22 },
  mage:    { name: 'Характерник', icon: '🔮', weapon: 'чари',           hp: 85,  dmg: [17, 25], crit: .12, block: .05, dodge: .15, spell: .16 },
  monk:    { name: 'Монах',       icon: '🥊', weapon: 'кастети',        hp: 92,  dmg: [11, 14], crit: .15, block: .12, dodge: .17, double: .55 },
  bogatyr: { name: 'Богатир',     icon: '🛡', weapon: 'булава й щит',   hp: 115, dmg: [13, 18], crit: .10, block: .30, dodge: .05 },
};
// що люди пишуть у чаті → клас
const ALIASES = {
  kozak: ['козак', 'kozak', 'cossack', 'шабля', 'меч', 'лицар', 'воїн', 'warrior', 'knight'],
  archer: ['лучник', 'лук', 'archer', 'bow', 'стрілець'],
  mage: ['характерник', 'маг', 'чаклун', 'чари', 'mage', 'wizard', 'відьмак'],
  monk: ['монах', 'кастети', 'кулаки', 'monk', 'fist'],
  bogatyr: ['богатир', 'щит', 'танк', 'булава', 'tank', 'paladin'],
};
function classOf(word) {
  const w = String(word || '').toLowerCase().trim();
  if (!w) return '';
  for (const [k, list] of Object.entries(ALIASES)) if (list.some(a => w === a || (w.length >= 4 && a.startsWith(w)))) return k;
  return '';
}
const randomClass = rnd => Object.keys(CLASSES)[Math.floor(rnd() * Object.keys(CLASSES).length)];

// простий детермінований генератор (щоб бій можна було відтворити за seed)
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// a, b: { login, name, color, cls }. Повертає { fighters, turns: [...], winner: 0|1 }
function fight(a, b, seed = Date.now()) {
  const rnd = mulberry(seed);
  const F = [a, b].map(p => { const c = CLASSES[p.cls] || CLASSES.kozak; return { ...p, cls: CLASSES[p.cls] ? p.cls : 'kozak', hp: c.hp, max: c.hp }; });
  const turns = [];
  let who = rnd() < .5 ? 0 : 1, stun = [0, 0];
  for (let n = 0; n < 24 && F[0].hp > 0 && F[1].hp > 0; n++) {
    const at = F[who], df = F[1 - who], C = CLASSES[at.cls], D = CLASSES[df.cls];
    if (stun[who]) { stun[who] = 0; turns.push({ by: who, kind: 'stunned', hp: [F[0].hp, F[1].hp] }); who = 1 - who; continue; }
    const hits = C.double && rnd() < C.double ? 2 : 1;
    for (let h = 0; h < hits && df.hp > 0; h++) {
      const ev = { by: who, hit: h };
      if (rnd() < D.dodge) ev.kind = 'dodge';
      else if (rnd() < D.block) { ev.kind = 'block'; ev.dmg = Math.max(1, Math.round(rollDmg(C, rnd) * .25)); }
      else {
        let d = rollDmg(C, rnd); ev.kind = 'hit';
        if (rnd() < C.crit) { d = Math.round(d * 1.8); ev.kind = 'crit'; }
        if (C.spell && rnd() < C.spell) { ev.spell = true; stun[1 - who] = 1; }
        ev.dmg = d;
      }
      if (ev.dmg) df.hp = Math.max(0, df.hp - ev.dmg);
      ev.hp = [F[0].hp, F[1].hp];
      turns.push(ev);
    }
    who = 1 - who;
  }
  // нічия за ходами — перемагає той, у кого більше відсотків життя
  const winner = F[0].hp <= 0 ? 1 : F[1].hp <= 0 ? 0 : (F[0].hp / F[0].max >= F[1].hp / F[1].max ? 0 : 1);
  return { seed, fighters: F.map(f => ({ login: f.login, name: f.name, color: f.color || '', cls: f.cls, max: f.max })), turns, winner };
}
function rollDmg(C, rnd) { return C.dmg[0] + Math.floor(rnd() * (C.dmg[1] - C.dmg[0] + 1)); }

// скільки триває показ на оверлеї (мс) — щоб сервер знав, коли оголосити переможця
const INTRO_MS = 2200, TURN_MS = 850, OUTRO_MS = 5200;
const showMs = r => INTRO_MS + r.turns.length * TURN_MS + OUTRO_MS;

// рейтинг Ело
function elo(ra, rb, aWon, k = 32) {
  const ea = 1 / (1 + 10 ** ((rb - ra) / 400));
  const d = Math.round(k * ((aWon ? 1 : 0) - ea));
  return [ra + d, rb - d, d];
}

module.exports = { CLASSES, classOf, randomClass, fight, showMs, elo, mulberry, INTRO_MS, TURN_MS, OUTRO_MS };
