// Пуш-сповіщення на телефон / комп'ютер (Web Push). Підписки зберігаються в зашифрованих налаштуваннях.
// Категорії: chat — чат модерів; other — усе інше (дропи, черга, стан показу); alarm — тривоги чату.
let webpush = null;
try { webpush = require('web-push'); } catch { /* пакет ще не встановлено (npm install) */ }

const CATS = ['chat', 'other', 'alarm'];   // alarm — 🚨 тривоги чату для модерів (підозріле, вибух чату, рейд, AutoMod)

function ensureKeys(cfg) {
  if (!webpush) return false;
  if (!cfg.vapidPublic || !cfg.vapidPrivate) {
    const k = webpush.generateVAPIDKeys();
    cfg.vapidPublic = k.publicKey; cfg.vapidPrivate = k.privateKey;
    return 'new';
  }
  return true;
}

function sanitizeSubs(v) {
  const out = {};
  if (!v || typeof v !== 'object') return out;
  for (const [login, list] of Object.entries(v).slice(0, 500)) {
    const l = String(login).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 25);
    if (!l || !Array.isArray(list)) continue;
    out[l] = list.filter(s => s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.keys && s.keys.p256dh && s.keys.auth).slice(0, 10).map(s => ({
      endpoint: s.endpoint.slice(0, 600),
      keys: { p256dh: String(s.keys.p256dh).slice(0, 200), auth: String(s.keys.auth).slice(0, 100) },
      prefs: Object.fromEntries(CATS.map(c => [c, !s.prefs || s.prefs[c] !== false])),
      ua: String(s.ua || '').slice(0, 80), at: Number(s.at) || Date.now(),
    }));
    if (!out[l].length) delete out[l];
  }
  return out;
}

// payload: { title, body, tag?, url?, image? }
async function send(cfg, logins, cat, payload, onChange) {
  if (!webpush || !cfg || !cfg.vapidPublic) return;
  const subject = 'https://github.com/Mi-Miracle/Mod-Drop';
  const opts = { vapidDetails: { subject, publicKey: cfg.vapidPublic, privateKey: cfg.vapidPrivate }, TTL: cat === 'chat' ? 3600 : 300, urgency: 'high' };
  const body = JSON.stringify(payload);
  let changed = false, ok = 0, failed = 0, lastError = '';
  const jobs = [];
  for (const login of logins) {
    for (const s of cfg.pushSubs[login] || []) {
      if (!s.prefs[cat]) continue;
      jobs.push(webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, opts).then(() => { ok++; }, e => {
        failed++; lastError = String(e.statusCode || e.message || e).slice(0, 120);
        // підписка більше не діє (видалили застосунок, заборонили сповіщення) — прибираємо
        // 403 з VAPID — підписку зроблено зі старим ключем; панель на тому пристрої сама перепідпишеться
        if (e.statusCode === 404 || e.statusCode === 410 || (e.statusCode === 403 && /vapid|jwt|credential/i.test(String(e.body || '')))) {
          cfg.pushSubs[login] = (cfg.pushSubs[login] || []).filter(x => x.endpoint !== s.endpoint);
          if (!cfg.pushSubs[login].length) delete cfg.pushSubs[login];
          changed = true;
        } else console.warn('push:', e.statusCode || '', (e.body || e.message || '').toString().slice(0, 160));
      }));
    }
  }
  await Promise.all(jobs);
  if (changed && onChange) onChange();
  return { ok, failed, error: lastError };
}

module.exports = { available: () => !!webpush, ensureKeys, sanitizeSubs, send, CATS };
