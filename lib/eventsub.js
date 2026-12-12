// Twitch EventSub через WebSocket: фоловери, підписки, дарунки, бітси, рейди — без публічного вебхука.
// Потрібен токен стрімера з дозволами moderator:read:followers, channel:read:subscriptions, bits:read.
const EventEmitter = require('events');

const WS_URL = 'wss://eventsub.wss.twitch.tv/ws';
const SUBS = [
  { type: 'channel.follow', version: '2', cond: id => ({ broadcaster_user_id: id, moderator_user_id: id }), scope: 'moderator:read:followers' },
  { type: 'channel.subscribe', version: '1', cond: id => ({ broadcaster_user_id: id }), scope: 'channel:read:subscriptions' },
  { type: 'channel.subscription.message', version: '1', cond: id => ({ broadcaster_user_id: id }), scope: 'channel:read:subscriptions' },
  { type: 'channel.subscription.gift', version: '1', cond: id => ({ broadcaster_user_id: id }), scope: 'channel:read:subscriptions' },
  { type: 'channel.cheer', version: '1', cond: id => ({ broadcaster_user_id: id }), scope: 'bits:read' },
  { type: 'channel.raid', version: '1', cond: id => ({ to_broadcaster_user_id: id }), scope: null },
  // 🤖 AutoMod: затримані повідомлення й рішення по них (для вкладки «Стрім і чат»)
  { type: 'automod.message.hold', version: '2', cond: id => ({ broadcaster_user_id: id, moderator_user_id: id }), scope: 'moderator:manage:automod' },
  // 📥 скринька глядачів: хтось узяв нагороду за бали каналу
  { type: 'channel.channel_points_custom_reward_redemption.add', version: '1', cond: id => ({ broadcaster_user_id: id }), scope: 'channel:manage:redemptions' },
  { type: 'automod.message.update', version: '2', cond: id => ({ broadcaster_user_id: id, moderator_user_id: id }), scope: 'moderator:manage:automod' },
];

class EventSub extends EventEmitter {
  constructor() {
    super();
    this.ws = null; this.status = 'off'; this.error = ''; this.active = []; this.missing = [];
    this.getAuth = null; this.retry = 0; this.timer = null; this.kaTimer = null; this.kaSec = 30; this.seen = new Map(); this.want = false;
  }
  // getAuth() → { id, scopes, headers: async () => ({ Client-Id, Authorization }) } або null
  start(getAuth) { this.getAuth = getAuth; this.want = true; this.connect(WS_URL); }
  stop() {
    this.want = false; clearTimeout(this.timer); clearTimeout(this.kaTimer);
    if (this.ws) { try { this.ws.onclose = null; this.ws.close(); } catch {} }
    this.ws = null; this.status = 'off'; this.active = []; this.emit('status');
  }
  restart() { if (!this.getAuth) return; this.stop(); this.start(this.getAuth); }
  setStatus(s, err = '') { this.status = s; this.error = err; this.emit('status'); }

  connect(url, isReconnect = false) {
    if (!this.want) return;
    const auth = this.getAuth && this.getAuth();
    if (!auth) return this.setStatus('off', 'Twitch стрімера не підключено');
    if (typeof WebSocket === 'undefined') return this.setStatus('error', 'Потрібен Node.js 22 або новіший');
    clearTimeout(this.timer);
    if (!isReconnect) this.setStatus('connecting');
    let ws;
    try { ws = new WebSocket(url); } catch (e) { return this.fail(e.message); }
    const old = isReconnect ? this.ws : null;
    this.ws = ws;
    ws.onmessage = ev => this.onMessage(ws, ev.data, old);
    ws.onerror = () => {};
    ws.onclose = () => { if (this.ws === ws) this.fail('з\'єднання закрилось'); };
  }
  fail(msg) {
    clearTimeout(this.kaTimer);
    this.ws = null; this.active = [];
    if (!this.want) return;
    this.setStatus('error', msg);
    const wait = Math.min(60000, 2000 * 2 ** Math.min(this.retry++, 5));
    this.timer = setTimeout(() => this.connect(WS_URL), wait);
  }
  keepalive() {
    clearTimeout(this.kaTimer);
    this.kaTimer = setTimeout(() => { if (this.ws) { try { this.ws.close(); } catch {} } }, (this.kaSec + 10) * 1000);
  }

  async onMessage(ws, raw, old) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const t = m.metadata && m.metadata.message_type, p = m.payload || {};
    this.keepalive();
    if (t === 'session_welcome') {
      this.kaSec = (p.session && p.session.keepalive_timeout_seconds) || 30;
      this.keepalive();   // таймер — уже з інтервалом, який назвав Twitch
      if (old) { try { old.onclose = null; old.close(); } catch {} this.setStatus('on'); return; }   // після reconnect підписки зберігаються
      try { await this.subscribe(p.session.id); this.retry = 0; this.setStatus('on'); }
      catch (e) { this.setStatus('error', e.message); try { ws.close(); } catch {} }
    } else if (t === 'session_reconnect') {
      this.connect(p.session.reconnect_url, true);
    } else if (t === 'notification') {
      const id = m.metadata.message_id;
      if (this.seen.has(id)) return;   // Twitch може надіслати те саме двічі
      this.seen.set(id, Date.now()); if (this.seen.size > 300) this.seen.delete(this.seen.keys().next().value);
      this.emit('event', p.subscription.type, p.event || {});
    } else if (t === 'revocation') {
      this.active = this.active.filter(x => x !== p.subscription.type); this.emit('status');
    }
  }

  async subscribe(sessionId) {
    const auth = this.getAuth(); if (!auth) throw new Error('Twitch стрімера не підключено');
    const H = { ...(await auth.headers()), 'Content-Type': 'application/json' };
    const scopes = auth.scopes || [];
    this.active = []; this.missing = [];
    for (const s of SUBS) {
      if (s.scope && !scopes.includes(s.scope)) { this.missing.push(s.type); continue; }
      const r = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
        method: 'POST', headers: H, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ type: s.type, version: s.version, condition: s.cond(auth.id), transport: { method: 'websocket', session_id: sessionId } }),
      });
      if (r.ok || r.status === 409) this.active.push(s.type);
      else { const j = await r.json().catch(() => ({})); console.warn('EventSub', s.type, r.status, j.message || ''); if (r.status === 401) throw new Error('Twitch відхилив токен — підключи Twitch ще раз'); this.missing.push(s.type); }
    }
    if (!this.active.length) throw new Error('жодної підписки на події не вдалося створити');
  }
}
module.exports = { EventSub, SUBS };
