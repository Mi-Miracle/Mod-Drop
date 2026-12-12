// 📦 ModDrop.exe — Node.js і цей маленький запускач в одному файлі (Node SEA).
// Сам код програми лежить поруч у папці й оновлюється звичайною кнопкою оновлення, тож exe міняється рідко.
//   ModDrop.exe                 → запускає launcher.js з папки поруч (як раніше start.bat)
//   ModDrop.exe якийсь.js ...   → працює як node: так launcher запускає server.js, а оновлення — npm
// Новий exe (ModDrop.new.exe) підміняється тут при запуску: працюючий файл Windows дає перейменувати, але не перезаписати.
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const Module = require('module');

const RUNTIME = 1;   // номер «оболонки»; у package.json → moddrop.runtime. Більший там — програма докачає новий exe
const exe = process.execPath, dir = path.dirname(exe);
process.env.MODDROP_EXE = '1';
process.env.MODDROP_EXE_RUNTIME = String(RUNTIME);

let args = process.argv.slice(1);
if (args[0] && path.resolve(args[0]) === exe) args = args.slice(1);   // у SEA argv[1] — сам exe

// режим «як node»: виконати скрипт з диска
if (args[0] && /\.(c?js)$/i.test(args[0]) && fs.existsSync(args[0])) {
  const file = path.resolve(args[0]);
  process.argv = [exe, file, ...args.slice(1)];
  Module._load(file, null, true);
  return;
}
// node --check файл: лише перевірити синтаксис (так робить автотест)
if (args[0] === '--check' && args[1]) {
  const file = path.resolve(args[1]);
  try { new (require('vm').Script)(Module.wrap(fs.readFileSync(file, 'utf8').replace(/^#!.*/, '')), { filename: file }); process.exit(0); }
  catch (e) { console.error(file + '\n' + (e.stack || e.message)); process.exit(1); }
}
if (args[0] === '--moddrop-info') { console.log(JSON.stringify({ runtime: RUNTIME, node: process.version, exe })); return; }

// невідомий прапорець node — не запускаємо програму навмання
if (args[0] && args[0].startsWith('-')) { console.error(`ModDrop.exe: невідомий параметр ${args[0]}`); process.exit(9); }

// звичайний запуск подвійним кліком
process.title = 'Mod Drop';
const waitKey = msg => new Promise(res => {
  console.log('\n' + msg);
  try { process.stdin.setRawMode && process.stdin.setRawMode(false); } catch {}
  process.stdin.resume(); process.stdin.once('data', () => res());
});
(async () => {
  const name = path.basename(exe).toLowerCase();
  const fresh = path.join(dir, 'ModDrop.new.exe'), old = path.join(dir, 'ModDrop.old.exe');
  try { fs.rmSync(old, { force: true }); } catch {}
  // 🔁 підміна exe на нову версію
  if (name === 'moddrop.exe' && fs.existsSync(fresh)) {
    try {
      fs.renameSync(exe, old); fs.renameSync(fresh, exe);
      console.log('📦 Оновлено ModDrop.exe — перезапускаю…');
      const c = spawn(exe, args, { stdio: 'inherit', cwd: dir });
      process.on('SIGINT', () => {});
      c.on('exit', code => process.exit(code || 0));
      return;
    } catch (e) {
      try { if (!fs.existsSync(exe) && fs.existsSync(old)) fs.renameSync(old, exe); } catch {}
      console.log('⚠️  Не вдалося замінити ModDrop.exe:', e.message);
    }
  }
  const launcher = path.join(dir, 'launcher.js');
  if (!fs.existsSync(launcher)) {
    await waitKey(`⛔ Поруч з ModDrop.exe немає файлів програми (launcher.js).\n   Розпакуй увесь архів ModDrop-win-x64.zip в одну папку і запусти ModDrop.exe звідти.\n   Натисни Enter, щоб закрити.`);
    return process.exit(1);
  }
  process.on('SIGINT', () => {});   // Ctrl+C отримає й launcher — він сам акуратно зупинить програму
  const c = spawn(exe, [launcher], { stdio: 'inherit', cwd: dir, env: process.env });
  c.on('exit', async code => {
    if (code && code !== 0) await waitKey('Програма завершилась з помилкою. Натисни Enter, щоб закрити це вікно.');
    process.exit(code || 0);
  });
})();
