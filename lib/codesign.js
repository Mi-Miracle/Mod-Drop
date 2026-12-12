// ✍️ Підписані оновлення.
// Збірка на GitHub (з ключем, який лежить тільки в секретах GitHub) підписує список файлів кожної версії: шлях → SHA-256.
// Програма знає лише відкритий ключ (data/launcher.json → signKey) і ставить код, тільки якщо підпис сходиться
// і кожен файл в архіві збігається зі списком байт у байт. Підробити підпис без закритого ключа неможливо.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CONTEXT = 'moddrop-code-v1';
const SUMS_CONTEXT = 'moddrop-sums-v1';

// усі файли дерева (відносні шляхи через /) → sha256
function treeHashes(root, skipTop = new Set()) {
  const out = {};
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!rel && skipTop.has(e.name)) continue;
      const p = path.join(dir, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(p, r);
      else if (e.isFile()) out[r] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
    }
  };
  walk(root, '');
  return Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]]));
}

// що саме підписується: контекст + стабільний JSON (ключі відсортовані)
function payload(m) {
  const files = Object.fromEntries(Object.keys(m.files || {}).sort().map(k => [k, m.files[k]]));
  return Buffer.from(CONTEXT + '\n' + JSON.stringify({ sha: String(m.sha || ''), version: String(m.version || ''), files }), 'utf8');
}
const sumsPayload = text => Buffer.from(SUMS_CONTEXT + '\n' + String(text).replace(/\r\n/g, '\n').trim() + '\n', 'utf8');

// ключі: закритий — PKCS8 DER у base64 (одним рядком, зручно вставити в секрет GitHub), відкритий — SPKI DER у base64
function generate() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    privateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
  };
}
const privKey = b64 => crypto.createPrivateKey({ key: Buffer.from(String(b64).trim(), 'base64'), format: 'der', type: 'pkcs8' });
const pubKey = b64 => crypto.createPublicKey({ key: Buffer.from(String(b64).trim(), 'base64'), format: 'der', type: 'spki' });
function publicFromPrivate(b64) { return crypto.createPublicKey(privKey(b64)).export({ type: 'spki', format: 'der' }).toString('base64'); }
const fingerprint = pub => crypto.createHash('sha256').update(Buffer.from(String(pub), 'base64')).digest('hex').slice(0, 16).replace(/(.{4})(?!$)/g, '$1-');

function sign(manifest, privB64) { return crypto.sign(null, payload(manifest), privKey(privB64)).toString('base64'); }
function signSums(text, privB64) { return crypto.sign(null, sumsPayload(text), privKey(privB64)).toString('base64'); }
function verify(manifest, sigB64, pubB64) {
  try { return crypto.verify(null, payload(manifest), pubKey(pubB64), Buffer.from(String(sigB64 || ''), 'base64')); } catch { return false; }
}
function verifySums(text, sigB64, pubB64) {
  try { return crypto.verify(null, sumsPayload(text), pubKey(pubB64), Buffer.from(String(sigB64 || '').trim(), 'base64')); } catch { return false; }
}

// архів має містити рівно ті файли, що в підписаному списку, з тими самими хешами
function compareTree(root, files) {
  const have = treeHashes(root);
  const bad = [];
  for (const [f, h] of Object.entries(files)) { if (!have[f]) bad.push('немає ' + f); else if (have[f] !== h) bad.push('змінено ' + f); }
  for (const f of Object.keys(have)) if (!(f in files)) bad.push('зайвий ' + f);
  return bad;
}

module.exports = { treeHashes, payload, generate, publicFromPrivate, fingerprint, sign, verify, signSums, verifySums, compareTree };
