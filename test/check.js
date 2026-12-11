// 🧪 Швидка перевірка без запуску: синтаксис усіх скриптів і однакові назви функцій у панелі
// (саме так колись нова функція тихо «перекрила» стару з тим самим ім'ям).
// Запуск: node test/check.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), os = require('os');
const ROOT = path.join(__dirname, '..');
let bad = 0;
const fail = m => { bad++; console.log('❌ ' + m); };
const ok = m => console.log('✅ ' + m);

// 1) node --check для серверних і клієнтських файлів
const js = ['server.js', 'launcher.js', ...fs.readdirSync(path.join(ROOT, 'lib')).filter(f => f.endsWith('.js')).map(f => 'lib/' + f),
  ...fs.readdirSync(path.join(ROOT, 'public', 'assets')).filter(f => f.endsWith('.js')).map(f => 'public/assets/' + f), 'public/sw.js'];
for (const f of js) { try { execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' }); } catch (e) { fail(`${f}: ${String(e.stderr).split('\n').slice(0, 5).join(' ')}`); } }
ok(`синтаксис: ${js.length} файлів`);

// 2) панель: склеюємо частини так само, як сервер, і перевіряємо цілим
const PD = path.join(ROOT, 'public', 'assets', 'panel');
const parts = fs.readdirSync(PD).filter(f => /^\d\d-[\w-]+\.js$/.test(f)).sort();
const panel = parts.map(f => fs.readFileSync(path.join(PD, f), 'utf8')).join('\n');
const tmp = path.join(os.tmpdir(), 'md-panel-check.js'); fs.writeFileSync(tmp, panel);
try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); ok(`панель: ${parts.length} частин склеюються без помилок`); }
catch (e) { fail('панель (склеєна): ' + String(e.stderr).split('\n').slice(0, 6).join(' ')); }

// 3) однакові імена на верхньому рівні панелі (function x / const x / let x)
const seen = new Map();
parts.forEach(f => fs.readFileSync(path.join(PD, f), 'utf8').split('\n').forEach((l, i) => {
  const m = l.match(/^  (?:async\s+)?function\s+([\w$]+)\s*\(|^  (?:const|let|var)\s+([\w$]+)\s*=/);
  if (!m) return;
  const name = m[1] || m[2], where = `${f}:${i + 1}`;
  if (seen.has(name)) fail(`у панелі двічі оголошено «${name}»: ${seen.get(name)} і ${where}`); else seen.set(name, where);
}));
ok(`панель: ${seen.size} імен верхнього рівня`);

// 4) вбудовані скрипти інших сторінок
for (const f of fs.readdirSync(path.join(ROOT, 'public')).filter(f => f.endsWith('.html'))) {
  const s = fs.readFileSync(path.join(ROOT, 'public', f), 'utf8');
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m, n = 0;
  while ((m = re.exec(s))) { n++; try { new Function(m[1]); } catch (e) { fail(`${f}: вбудований скрипт №${n}: ${e.message}`); } }
}
ok('вбудовані скрипти сторінок');

// 5) версія в package.json і version.json однакова
const pv = require(path.join(ROOT, 'package.json')).version, vv = (JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version) || pv;
if (pv !== vv) fail(`версія: package.json ${pv} ≠ version.json ${vv}`); else ok('версія ' + pv);

// 6) кожен розділ, який нормалізує sanitizeConfig, має ключ у DEFAULTS — інакше він губиться після перезапуску
{ const s = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  const fn = s.slice(s.indexOf('function sanitizeConfig'), s.indexOf('\nfunction sanitizeUsers'));
  const def = s.slice(s.indexOf('const DEFAULTS'), s.indexOf('const SAFE_FIELDS'));
  const keys = [...new Set([...fn.matchAll(/\bc\.([a-zA-Z]+)\s*=[^=]/g)].map(m => m[1]))];
  const miss = keys.filter(k => !new RegExp('[{,\\s]' + k + '\\s*:').test(def));
  if (miss.length) fail('налаштування не переживуть перезапуск (немає в DEFAULTS): ' + miss.join(', ')); else ok(`налаштування: ${keys.length} розділів зберігаються між запусками`); }

if (bad) { console.log(`\n${bad} проблем(и)`); process.exit(1); }
console.log('\nВсе добре');
