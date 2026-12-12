// ✍️ Підпис версії на GitHub (запускає автотест після успішної перевірки).
//   node build/sign.js code <папка з git archive> <sha> <вихідний .json>
//   node build/sign.js sums <SHA256SUMS.txt>            → поруч SHA256SUMS.txt.sig
// Закритий ключ — у секреті GitHub MODDROP_SIGN_KEY. Якщо секрету немає — нічого не підписує і не падає.
const fs = require('fs');
const path = require('path');
const cs = require('../lib/codesign');

const key = String(process.env.MODDROP_SIGN_KEY || '').trim();
if (!key) { console.log('::notice::Секрет MODDROP_SIGN_KEY не задано — версію не підписано'); process.exit(0); }
let pub;
try { pub = cs.publicFromPrivate(key); } catch (e) { console.error('::error::MODDROP_SIGN_KEY не схожий на ключ Mod Drop: ' + e.message); process.exit(1); }
console.log('Відбиток ключа: ' + cs.fingerprint(pub));

const [mode, a, b, c] = process.argv.slice(2);
if (mode === 'code') {
  const root = path.resolve(a), sha = String(b || '');
  if (!/^[0-9a-f]{40}$/.test(sha)) { console.error('::error::потрібен повний sha коміту'); process.exit(1); }
  const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version || '';
  const m = { sha, version, files: cs.treeHashes(root) };
  const sig = cs.sign(m, key);
  if (!cs.verify(m, sig, pub)) { console.error('::error::самоперевірка підпису не пройшла'); process.exit(1); }
  fs.mkdirSync(path.dirname(c), { recursive: true });
  fs.writeFileSync(c, JSON.stringify({ ...m, at: new Date().toISOString(), key: cs.fingerprint(pub), sig }, null, 1));
  fs.writeFileSync(path.join(path.dirname(path.dirname(c)), 'pubkey.txt'), pub + '\n');   // відкритий ключ — для програм інших стрімерів
  console.log(`Підписано ${Object.keys(m.files).length} файлів версії ${version} (${sha.slice(0, 7)})`);
} else if (mode === 'sums') {
  const text = fs.readFileSync(a, 'utf8');
  fs.writeFileSync(a + '.sig', cs.signSums(text, key) + '\n');
  console.log('Підписано ' + path.basename(a));
} else { console.error('режим: code | sums'); process.exit(1); }
