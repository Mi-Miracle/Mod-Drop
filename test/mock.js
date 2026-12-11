// 🧪 Заглушки для автотесту: Twitch Helix, Telegram Bot API, EventSub WebSocket — без справжнього інтернету.
const fs = require('fs'), http = require('http');
const LOG = require('path').join(require('os').tmpdir(), 'md-test-calls.log');
const log = (...a) => fs.appendFileSync(LOG, a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n');
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
let msgId = 100;
const liveFile = require('path').join(require('os').tmpdir(), 'md-test-live.json');
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url), m = (opt.method || 'GET').toUpperCase();
  if (/^https?:\/\/(localhost|127\.\d+\.\d+\.\d+)(:\d+)?\//.test(u)) return realFetch(url, opt);   // інші копії програми (спільний стрім) і сама програма
  let body = null; try { body = opt.body && typeof opt.body === 'string' ? JSON.parse(opt.body) : null; } catch {}
  if (u.includes('id.twitch.tv/oauth2/token')) return J({ access_token: 'tok', expires_in: 3600, refresh_token: 'r1' });
  if (u.includes('/helix/streams')) { const l = fs.existsSync(liveFile) ? JSON.parse(fs.readFileSync(liveFile, 'utf8')) : null; return J({ data: l ? [l] : [] }); }
  if (u.includes('/helix/eventsub/subscriptions')) { log('EVS', body.type); return J({ data: [{}] }, 202); }
  if (u.includes('/channel_points/custom_rewards/redemptions')) { log('REDEMPTIONS', m, u.split('?')[1], body); return m === 'GET' ? J({ data: [{ id: 'old1', user_login: 'sleepy', user_name: 'Sleepy', user_input: 'https://i.imgur.com/abc.png поки вас не було', redeemed_at: new Date(Date.now() - 600000).toISOString() }] }) : J({ data: [{}] }); }
  if (u.includes('/channel_points/custom_rewards')) { log('REWARD', m, u.split('?')[1], body); if (process.env.MOCK_REWARD_403) return J({ message: 'The broadcaster must have partner or affiliate status.' }, 403); return J({ data: [{ id: 'rw1', ...body }] }); }
  if (u.includes('api.telegram.org')) {
    const meth = u.split('/').pop(); log('TG', meth, body);
    if (process.env.MOCK_TG_BAD && meth === 'getMe') return J({ ok: false, description: 'Unauthorized' }, 401);
    if (meth === 'getMe') return J({ ok: true, result: { id: 777, username: 'mimi_announce_bot' } });
    if (meth === 'getChat') return J({ ok: true, result: { id: -100123, type: 'channel', title: 'МіМі — анонси' } });
    if (meth === 'getChatMember') return J({ ok: true, result: { status: 'administrator', can_post_messages: true } });
    if (meth === 'sendPhoto' || meth === 'sendMessage') return J({ ok: true, result: { message_id: ++msgId } });
    if (meth === 'getUpdates') return J({ ok: true, result: [{ update_id: 1, message: { chat: { id: 555111, type: 'private', first_name: 'Mi', username: 'mi_miracle' }, text: '/start' } }] });
    if (meth === 'sendDocument') { const fd = opt.body; const doc = fd && fd.get && fd.get('document'); log('TGDOC', fd && fd.get('chat_id'), doc && doc.name, doc && doc.size); return J({ ok: true, result: { message_id: ++msgId } }); }
    return J({ ok: true, result: true });
  }
  if (u.includes('/helix/users')) return J({ data: [{ id: '123', login: 'mi_miracle', display_name: 'Mi_Miracle', profile_image_url: '' }] });
  log('OTHER', m, u.slice(0, 120));
  throw new Error('offline (mock)');
};
// EventSub: фейковий WebSocket + бокова ручка, щоб «надіслати» подію
const sockets = new Set();
globalThis.WebSocket = class {
  constructor(url) { if (!/eventsub/i.test(String(url))) throw new Error('offline (mock)'); this.url = url; sockets.add(this); setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ metadata: { message_type: 'session_welcome' }, payload: { session: { id: 's1', keepalive_timeout_seconds: 3000 } } }) }), 50); }
  close() { sockets.delete(this); }
};
let n = 0;
http.createServer((req, res) => {
  let b = ''; req.on('data', d => b += d); req.on('end', () => {
    const { type, event } = JSON.parse(b || '{}');
    for (const s of sockets) s.onmessage && s.onmessage({ data: JSON.stringify({ metadata: { message_type: 'notification', message_id: 'm' + (++n) }, payload: { subscription: { type }, event } }) });
    res.end('ok ' + sockets.size);
  });
}).listen(+process.env.MOCK_EVS_PORT || 9911);
