// ✈️ Публікація в Telegram від свого акаунту (як із Telegram Desktop), а не від бота.
// Використовує GramJS (MTProto). Вхід: api_id + api_hash з my.telegram.org, номер телефону, код, за потреби пароль 2FA.
// Сесія — це повний доступ до акаунту, тож вона живе лише в зашифрованому конфігу Mod Drop.
let TG = null;
const lib = () => TG || (TG = {
  ...require('telegram'), StringSession: require('telegram/sessions').StringSession,
  CustomFile: require('telegram/client/uploads').CustomFile, computeCheck: require('telegram/Password').computeCheck, bigInt: require('big-integer'),
});

// без звʼязку GramJS може чекати вічно — кожен виклик обмежуємо в часі
const within = (p, ms = 30000) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('Not connected')), ms); })]).finally(() => clearTimeout(t)); };

const ERRS = [
  [/API_ID_INVALID|API_ID_PUBLISHED/, 'Невірні api_id / api_hash — скопіюй їх ще раз з my.telegram.org'],
  [/PHONE_NUMBER_INVALID/, 'Невірний номер. Пиши у форматі +380…'],
  [/PHONE_NUMBER_BANNED/, 'Цей номер заблокований у Telegram'],
  [/PHONE_NUMBER_FLOOD|FLOOD_WAIT_(\d+)|FLOOD/, 'Telegram просить зачекати перед новою спробою'],
  [/PHONE_CODE_INVALID/, 'Невірний код — спробуй ще раз'],
  [/PHONE_CODE_EXPIRED/, 'Код застарів — надішли новий'],
  [/PASSWORD_HASH_INVALID/, 'Невірний пароль двоетапної перевірки'],
  [/AUTH_KEY_UNREGISTERED|SESSION_REVOKED|USER_DEACTIVATED|AUTH_KEY_DUPLICATED/, 'Сесію Telegram завершено (вихід з пристрою) — увійди ще раз'],
  [/CHAT_WRITE_FORBIDDEN|CHAT_ADMIN_REQUIRED|CHANNEL_PRIVATE|CHAT_SEND_PHOTOS_FORBIDDEN/, 'Немає права публікувати в цьому каналі'],
  [/MESSAGE_ID_INVALID|MESSAGE_EDIT_TIME_EXPIRED/, 'Цей пост уже не можна змінити'],
  [/MEDIA_CAPTION_TOO_LONG/, 'Підпис задовгий (до 1024 символів)'],
  [/IMAGE_PROCESS_FAILED|PHOTO_INVALID/, 'Telegram не зміг обробити цю картинку — вибери інший постер'],
  [/ENTITY_BOUNDS_INVALID|ENTITY_TEXTURL_INVALID/, 'Помилка в розмітці тексту'],
  [/Not connected|connection failed|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|Cannot connect/i, 'Немає звʼязку з Telegram — перевір інтернет'],
];
function nice(e) {
  const m = String((e && (e.errorMessage || e.message)) || e);
  for (const [re, t] of ERRS) if (re.test(m)) return t;
  return 'Telegram: ' + m;
}
const err = e => { const x = new Error(nice(e)); x.tg = true; return x; };

// окремий екземпляр на кожен акаунт: стрімер і кожен модер входять у свій Telegram незалежно
function create() {
let client = null, key = '', pending = null;   // pending: вхід посередині (чекаємо код чи пароль)
async function connect({ apiId, apiHash, session = '' }) {
  const k = `${apiId}:${apiHash}:${session.slice(0, 24)}`;
  if (client && key === k && client.connected) return client;
  if (client) { try { await client.disconnect(); } catch {} }
  const { TelegramClient, StringSession } = lib();
  key = k;
  client = new TelegramClient(new StringSession(session), Number(apiId), String(apiHash),
    { connectionRetries: 2, deviceModel: 'Mod Drop', appVersion: 'Mod Drop', systemVersion: process.platform, langCode: 'uk', systemLangCode: 'uk',
      baseLogger: new (require('telegram/extensions/Logger').Logger)('none') });
  const c = client;
  try {
    await within(c.connect());
  } catch (e) {
    if (client === c) { client = null; key = ''; }
    setTimeout(() => { try { c.disconnect().catch(() => {}); } catch {} }, 0);   // не чекаємо: на обірваному зʼєднанні може висіти
    throw err(e);
  }
  return client;
}

// крок 1: надіслати код. Повертає, куди прийшов код (у застосунок Telegram чи SMS)
async function sendCode({ apiId, apiHash, phone }) {
  const c = await connect({ apiId, apiHash, session: '' });
  try {
    const r = await within(c.sendCode({ apiId: Number(apiId), apiHash: String(apiHash) }, phone));
    pending = { apiId, apiHash, phone, hash: r.phoneCodeHash, at: Date.now(), needPassword: false };
    return { viaApp: !!r.isCodeViaApp };
  } catch (e) { throw err(e); }
}
// крок 2: код. Якщо стоїть пароль 2FA — скаже, що потрібен пароль
async function signIn(code) {
  if (!pending || Date.now() - pending.at > 15 * 60000) throw new Error('Почни вхід заново: надішли код ще раз');
  const { Api } = lib();
  try {
    await within(client.invoke(new Api.auth.SignIn({ phoneNumber: pending.phone, phoneCodeHash: pending.hash, phoneCode: String(code).replace(/\D/g, '') })));
  } catch (e) {
    if (/SESSION_PASSWORD_NEEDED/.test(e.errorMessage || e.message)) {
      pending.needPassword = true;
      let hint = ''; try { hint = (await within(client.invoke(new Api.account.GetPassword()))).hint || ''; } catch {}
      return { password: true, hint };
    }
    if (/SIGN_UP_REQUIRED|PHONE_NUMBER_UNOCCUPIED/.test(e.errorMessage || '')) throw new Error('На цей номер немає акаунту Telegram');
    throw err(e);
  }
  return finish();
}
// крок 3 (якщо треба): пароль двоетапної перевірки
async function password(pw) {
  if (!pending || !pending.needPassword) throw new Error('Почни вхід заново');
  const { Api, computeCheck } = lib();
  try {
    const p = await within(client.invoke(new Api.account.GetPassword()));
    await within(client.invoke(new Api.auth.CheckPassword({ password: await computeCheck(p, String(pw)) })));
  } catch (e) { throw err(e); }
  return finish();
}
async function finish() {
  const session = client.session.save();
  key = `${pending.apiId}:${pending.apiHash}:${session.slice(0, 24)}`;
  pending = null;
  return { session, me: await whoami() };
}
const cancel = () => { pending = null; };

async function whoami() {
  const me = await within(client.getMe());
  return { id: String(me.id), name: [me.firstName, me.lastName].filter(Boolean).join(' '), username: me.username || '' };
}

// канали й групи, де можна публікувати
async function targets(opts) {
  const c = await connect(opts), { Api } = lib(), out = [];
  try {
    for (const d of await within(c.getDialogs({ limit: 300 }), 45000)) {
      const e = d.entity;
      if (!e || !(e instanceof Api.Channel) || e.left) continue;
      const can = e.creator || (e.broadcast ? e.adminRights && e.adminRights.postMessages : !(e.defaultBannedRights && e.defaultBannedRights.sendMessages) || e.adminRights);
      if (!can) continue;
      out.push({ id: String(e.id), hash: String(e.accessHash), title: e.title, username: e.username || '', broadcast: !!e.broadcast });
    }
  } catch (e) { throw err(e); }
  return out;
}

const peer = t => { const { Api, bigInt } = lib(); return new Api.InputPeerChannel({ channelId: bigInt(t.id), accessHash: bigInt(t.hash) }); };
const urlOf = (t, id) => (t.username ? `https://t.me/${t.username}/${id}` : `https://t.me/c/${t.id}/${id}`);

// html — підпис у HTML-розмітці Telegram; image — Buffer або null
async function post(opts, target, { html, image, images, name = 'poster.jpg', silent = false }) {
  const c = await connect(opts), { CustomFile } = lib();
  try {
    let m;
    if (images && images.length > 1) {
      // альбом: постер і скріншоти одним постом, підпис — під першою картинкою
      const files = images.map((im, i) => new CustomFile(im.name || `photo${i}.jpg`, im.buf.length, '', im.buf));
      const r = await within(c.sendFile(peer(target), { file: files, caption: images.map((_, i) => (i ? '' : html)), parseMode: 'html', silent, forceDocument: false }), 180000);
      m = Array.isArray(r) ? r.filter(Boolean)[0] : r;
      return { id: m.id, url: urlOf(target, m.id), kind: 'album' };
    }
    if (images && images.length === 1) { image = images[0].buf; name = images[0].name || name; }
    if (image) m = await within(c.sendFile(peer(target), { file: new CustomFile(name, image.length, '', image), caption: html, parseMode: 'html', silent, forceDocument: false }), 90000);
    else m = await within(c.sendMessage(peer(target), { message: html, parseMode: 'html', silent, linkPreview: false }));
    return { id: m.id, url: urlOf(target, m.id), kind: image ? 'photo' : 'text' };
  } catch (e) { throw err(e); }
}
async function edit(opts, target, id, html) {
  const c = await connect(opts);
  try { await within(c.editMessage(peer(target), { message: id, text: html, parseMode: 'html', linkPreview: false })); } catch (e) { if (!/MESSAGE_NOT_MODIFIED/.test(e.errorMessage || '')) throw err(e); }
}
async function pin(opts, target, id, on = true) {
  const c = await connect(opts);
  try { if (on) await within(c.pinMessage(peer(target), id, { notify: false })); else await within(c.unpinMessage(peer(target), id)); } catch (e) { throw err(e); }
}
async function logout(opts) {
  try { const c = await connect(opts), { Api } = lib(); await within(c.invoke(new Api.auth.LogOut()), 10000); } catch {}
  try { if (client) await within(client.disconnect(), 5000); } catch {}
  client = null; key = ''; pending = null;
}

return { sendCode, signIn, password, cancel, targets, post, edit, pin, logout, connect, whoami: async opts => { await connect(opts); return whoami(); } };
}

module.exports = { ...create(), create, nice };
