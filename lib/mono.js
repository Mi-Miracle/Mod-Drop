// 💛 Банка Monobank: шкала збору і донати на екрані.
// Працює з особистим токеном Monobank (api.monobank.ua → «Активувати» → токен). Токен лежить у зашифрованих налаштуваннях.
// Monobank дозволяє 1 запит на хвилину, тож перевіряємо виписку банки раз на 61 с; якщо є публічна адреса — ще й вебхук (миттєво).
const API = 'https://api.monobank.ua';
async function call(token, path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { 'X-Token': token, 'Content-Type': 'application/json', ...(opt.headers || {}) }, signal: AbortSignal.timeout(15000) });
  if (r.status === 429) throw Object.assign(new Error('Monobank просить зачекати хвилину'), { retry: true });
  if (r.status === 403 || r.status === 401) throw new Error('Monobank не прийняв токен — перевір його');
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : {}; } catch {}
  if (!r.ok) throw new Error('Monobank: ' + ((j && (j.errorDescription || j.errText)) || r.status));
  return j;
}
const jars = async token => {
  const j = await call(token, '/personal/client-info');
  return { name: j.name || '', jars: (j.jars || []).map(x => ({ id: x.id, title: String(x.title || 'Банка'), balance: Math.round((x.balance || 0) / 100), goal: Math.round((x.goal || 0) / 100), currency: x.currencyCode, sendId: x.sendId || '' })) };
};
// надходження на банку з певного часу (сек.)
async function statement(token, jarId, fromSec) {
  const list = await call(token, `/personal/statement/${encodeURIComponent(jarId)}/${Math.floor(fromSec)}`);
  return (Array.isArray(list) ? list : []).filter(x => x && x.amount > 0).map(x => ({ id: String(x.id), time: x.time, amount: Math.round(x.amount / 100), name: cleanName(x.description, x.counterName), comment: String(x.comment || '').slice(0, 300), balance: Math.round((x.balance || 0) / 100) }));
}
// «Від: Мі Міракл» → «Мі Міракл»
function cleanName(desc, counter) {
  const d = String(counter || desc || '').replace(/^(Від|From):\s*/i, '').replace(/\s+/g, ' ').trim();
  return d && !/^(поповнення|top-?up)/i.test(d) ? d.slice(0, 40) : 'Анонім';
}
const setWebhook = (token, url) => call(token, '/personal/webhook', { method: 'POST', body: JSON.stringify({ webHookUrl: url }) });
module.exports = { jars, statement, setWebhook, cleanName };
