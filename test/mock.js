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
  if (process.env.MOCK_REAL_WEB && /steampowered|steamstatic|anitube|wikipedia|wikimedia|kino-teatr|uakino|itunes|mzstatic/.test(u)) return realFetch(url, opt);   // для скріншотів зі справжніми постерами
  let body = null; try { body = opt.body && typeof opt.body === 'string' ? JSON.parse(opt.body) : null; } catch {}
  if (u.includes('id.twitch.tv/oauth2/token')) { const sf = require('path').join(require('os').tmpdir(), 'md-test-scopes.txt'); return J({ access_token: 'tok', expires_in: 3600, refresh_token: 'r1', ...(fs.existsSync(sf) ? { scope: fs.readFileSync(sf, 'utf8').trim().split(/\s+/) } : {}) }); }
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
    if (meth === 'sendMediaGroup') { const fd = opt.body, media = JSON.parse(fd.get('media')); log('TGALBUM', media.length, media.filter(m => fd.get(m.media.replace('attach://', ''))).length, media[0].caption); return J({ ok: true, result: media.map(() => ({ message_id: ++msgId, chat: { id: -100123, username: 'test_chan' } })) }); }
    if (meth === 'sendPhoto' || meth === 'sendMessage') { const fd = opt.body; if (fd && fd.get) log('TGPHOTO', fd.get('chat_id'), fd.get('caption'), fd.get('photo') && fd.get('photo').size); return J({ ok: true, result: { message_id: ++msgId, chat: { id: -100123, username: 'test_chan' } } }); }
    if (meth === 'getUpdates') return J({ ok: true, result: [{ update_id: 1, message: { chat: { id: 555111, type: 'private', first_name: 'Mi', username: 'mi_miracle' }, text: '/start' } }] });
    if (meth === 'sendDocument') { const fd = opt.body; const doc = fd && fd.get && fd.get('document'); log('TGDOC', fd && fd.get('chat_id'), doc && doc.name, doc && doc.size); return J({ ok: true, result: { message_id: ++msgId } }); }
    return J({ ok: true, result: true });
  }
  // 🎬 пошук постерів: Steam, AniTube (сторінка результатів як на справжньому сайті), Вікіпедія, сам постер
  if (u.includes('translate.googleapis.com') && decodeURIComponent(u).includes('Forge your own path')) return J([[['Прокладай власний шлях у підземному світі.', '']], null, 'en']);
  if (u.includes('store.steampowered.com/api/storesearch')) return J({ items: [{ id: 1145350, name: 'Hades II' }, { id: 1145360, name: 'Hades' }, { id: 9, name: 'Hades Soundtrack' }] });
  if (u.includes('store.steampowered.com/api/appdetails') && u.includes('filters=screenshots')) { const id = (u.match(/appids=(\d+)/) || [])[1]; return J({ [id]: { data: { screenshots: [1, 2, 3].map(i => ({ path_full: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/ss_${i}.jpg` })) } } }); }
  // 🎮 Discord-вебхук: тексти й файли пишемо в журнал викликів
  if (/discord\.com\/api\/webhooks\//.test(u)) {
    if (opt.body && typeof opt.body !== 'string' && opt.body.get) { const f = opt.body.get('files[0]'); log('DISCORD', 'file', f && f.name, f && f.size); }
    else log('DISCORD', m, body && (body.content || ''), body && body.username || '', body && body.embeds ? 'embed' : '');
    if (/\/0+\//.test(u)) return J({ message: 'Unknown Webhook' }, 404);
    return J({ id: '1234567890' });
  }
  // 💛 Monobank (особистий API)
  if (u.includes('api.monobank.ua/personal/client-info')) return J({ name: 'Мі Міракл', jars: [{ id: 'jarAbc123', sendId: 'jar/xyz', title: 'На дрон', balance: 1250000, goal: 5000000, currencyCode: 980 }] });
  if (u.includes('api.monobank.ua/personal/statement/')) return J([{ id: 'tx1', time: Math.floor(Date.now() / 1000) - 100, description: 'Від: Олена', comment: 'Тримайтесь!', amount: 20000, balance: 1250000 }]);
  if (u.includes('api.monobank.ua/personal/webhook')) return J({});
  if (u.includes('store.steampowered.com/api/appdetails')) return J({ 1145350: { data: { release_date: { date: '25 вер. 2025' }, short_description: 'Чарівливе продовження відомого rogue-like. Друге речення.' } } });
  if (u.includes('anitube.in.ua/index.php')) return new Response(`<html><title>Пошук</title><div class="story"><h2><a href="https://anitube.in.ua/14-nar-2-season.html">Наруто: Ураганні хроніки</a></h2><div class="story_c_l"><a href="https://anitube.in.ua/14-nar-2-season.html"><span class="story_post"><img data-src="/uploads/mini/full-news-poster/8/naruto.jpg"></a></span></div></div><a href="/"><img src="/templates/logo.png" alt="AniTube"></a><script src="/cdn-cgi/challenge-platform/x.js"></script></html>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
  if (u.includes('uk.wikipedia.org') && u.includes('lllang=en') && decodeURIComponent(u).includes('Гадес')) return J({ query: { pages: { 1: { index: 1, title: 'Hades II', extract: 'Відеогра.', langlinks: [{ lang: 'en', '*': 'Hades II' }] } } } });
  if (/wikipedia\.org|itunes\.apple\.com|uakino|kino-teatr/.test(u)) return u.includes('uakino') ? new Response('<html><title>Just a moment...</title></html>', { status: 403 }) : J({ query: { pages: {} }, results: [] });
  if (/steamstatic\.com|anitube\.in\.ua\/uploads/.test(u)) { log('IMG', u); return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'), { status: 200, headers: { 'Content-Type': 'image/png' } }); }
  if (u.includes('recent-messages.robotty.de')) { log('HISTORY', u.split('/').pop()); return J({ messages: ['@badges=;color=#33AAFF;display-name=OldTimer;id=hist-1;tmi-sent-ts=' + (Date.now() - 600000) + ' :oldtimer!oldtimer@oldtimer.tmi.twitch.tv PRIVMSG #test_channel :привіт з минулого'] }); }
  if (u.includes('/helix/moderation/channels')) return J({ data: [], pagination: {} });
  if (u.includes('/helix/users?id=')) { const id = (u.match(/id=(\d+)/) || [])[1]; return J({ data: [{ id, login: 'u' + id, created_at: new Date(Date.now() - 86400000).toISOString() }] }); }
  // 🎶 плейлист YouTube
  if (u.startsWith('https://www.youtube.com/playlist?list=')) {
    const P = (id, t, ch, len) => ({ playlistVideoRenderer: { videoId: id, title: { runs: [{ text: t }] }, shortBylineText: { runs: [{ text: ch }] }, lengthSeconds: String(len), isPlayable: true } });
    const data = { metadata: { playlistMetadataRenderer: { title: 'Українське для стріму' } }, contents: [P('fbfbfbfbfb1', 'Бумбокс — Хобі', 'Бумбокс', 200), P('fbfbfbfbfb2', 'Jamala — 1944', 'Jamala', 180), P('fbfbfbfbfb3', 'Это русский трек', 'Ру', 150), P('fbfbfbfbfb4', 'Go_A — Шум', 'Go_A', 190)] };
    return new Response(`<html><script>var ytInitialData = ${JSON.stringify(data)};</script></html>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
  }
  // 🎵 пошук YouTube (для замовлень музики)
  if (u.startsWith('https://www.youtube.com/results')) {
    const q = decodeURIComponent((u.match(/search_query=([^&]+)/) || [])[1] || '').replace(/\+/g, ' ');
    const V = (id, t, ch, len) => ({ videoRenderer: { videoId: id, title: { runs: [{ text: t }] }, ownerText: { runs: [{ text: ch }] }, lengthText: { simpleText: len } } });
    const all = [V('aaaaaaaaaa1', 'Kalush Orchestra — Stefania', 'Kalush', '3:15'), V('bbbbbbbbbb2', 'Океан Ельзи — Обійми', 'OE', '4:02'), V('ccccccccccc', 'Это русская песня', 'Ру', '3:00'), V('ddddddddddd', '10 годин дощу', 'Rain', '10:00:00')];
    const list = /^[\w-]{11}$/.test(q.trim()) && !/^(aaaaaaaaaa1|bbbbbbbbbb2)$/.test(q.trim()) ? [V(q.trim(), 'Трек ' + q.trim().slice(0, 4), 'Канал', '3:00')] : q.includes('aaaaaaaaaa1') ? [all[0]] : q.includes('bbbbbbbbbb2') ? [all[1]] : /русск/.test(q) ? [all[2]] : /дощ/.test(q) ? [all[3]] : all.slice(0, 2);
    return new Response(`<html><script>var ytInitialData = ${JSON.stringify({ contents: list })};</script></html>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
  }
  // 🍩 Donatello
  if (u.startsWith('https://donatello.to/api/v1/')) {
    if (opt.headers && opt.headers['X-Token'] === 'bad-token-0000000000') return J({ message: 'Unauthorized' }, 401);
    if (u.includes('/me')) return J({ nickname: 'Mi_Miracle', pubId: 'p1', page: 'https://donatello.to/Mi_Miracle', isActive: true, isPublic: true, donates: { totalAmount: 0, totalCount: 0 } });
    const f = require('path').join(require('os').tmpdir(), 'md-test-dnt.json');
    const content = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [{ pubId: 'd1', clientName: 'Старий', message: 'давно', amount: 10, currency: 'UAH', isPublished: true, createdAt: '2026-12-01 10:00:00' }];
    return J({ content, page: 0, size: 20, num: content.length, first: true, last: true, total: content.length });
  }
  // 🤖 бот пише в чат, оголошення, shoutout, глядачі й фоловери
  if (u.includes('/helix/moderation/bans') && m === 'POST') { log('BAN', body && body.data && body.data.user_id, body && body.data && body.data.duration || 0); return J({ data: [{}] }); }
  if (u.includes('/helix/moderation/chat') && m === 'DELETE') { log('DELMSG', (u.match(/message_id=([\w-]+)/) || [])[1]); return new Response(null, { status: 204 }); }
  if (u.includes('/helix/chat/messages')) { log('SAY', body && body.sender_id, body && body.message); return J({ data: [{ message_id: 'x' + (++msgId), is_sent: true }] }); }
  if (u.includes('/helix/chat/announcements')) { log('ANN', (u.match(/moderator_id=(\w+)/) || [])[1], body && body.message); return new Response(null, { status: 204 }); }
  if (u.includes('/helix/chat/shoutouts')) { log('SO', u.split('?')[1]); return new Response(null, { status: 204 }); }
  if (u.includes('/helix/chat/chatters')) return J({ data: [{ user_id: '901', user_login: 'quietguy', user_name: 'QuietGuy' }], pagination: {}, total: 1 });
  if (u.includes('/helix/channels/followers')) return J(u.includes('user_id=') ? { data: [{ user_id: '1', followed_at: new Date(Date.now() - 400 * 86400000).toISOString() }], total: 42 } : { data: [], total: 42 });
  if (u.includes('/helix/users')) {
    // test/security.js може «увійти» іншим акаунтом: логін лежить у тимчасовому файлі
    const lf = require('path').join(require('os').tmpdir(), 'md-test-twlogin.txt'), l = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8').trim() : '';
    if (l) return J({ data: [{ id: '456', login: l, display_name: l, profile_image_url: '' }] });
    return J({ data: [{ id: '123', login: 'mi_miracle', display_name: 'Mi_Miracle', profile_image_url: '' }] });
  }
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
