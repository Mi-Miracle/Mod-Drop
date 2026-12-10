// Читання чату Twitch (анонімно, тільки читання) для команд модерів: !drop …
// Підключаємось до IRC Twitch по TLS як «justinfan…» — ключі й вхід не потрібні.
const tls = require('tls');

const HOST = process.env.MODDROP_IRC_HOST || 'irc.chat.twitch.tv';
const PORT = Number(process.env.MODDROP_IRC_PORT) || 6697;

function parseTags(raw) {
  const t = {};
  for (const kv of raw.split(';')) {
    const i = kv.indexOf('=');
    const k = i < 0 ? kv : kv.slice(0, i);
    const v = i < 0 ? '' : kv.slice(i + 1).replace(/\\s/g, ' ').replace(/\\:/g, ';').replace(/\\\\/g, '\\').replace(/\\r|\\n/g, '');
    t[k] = v;
  }
  return t;
}

// Будь-який рядок IRC з тегами → { tags, prefix, command, channel, text } (для CLEARMSG, CLEARCHAT, ROOMSTATE, USERNOTICE…)
function parseLine(line) {
  let rest = line, tags = {};
  if (rest.startsWith('@')) { const sp = rest.indexOf(' '); tags = parseTags(rest.slice(1, sp)); rest = rest.slice(sp + 1); }
  const m = rest.match(/^(?::(\S+) )?(\S+)(?: #(\S+))?(?: :([\s\S]*))?$/);
  if (!m) return null;
  return { tags, prefix: m[1] || '', command: m[2], channel: (m[3] || '').toLowerCase(), text: m[4] || '' };
}

// «@tags :nick!nick@nick.tmi.twitch.tv PRIVMSG #chan :text» → { tags, login, channel, text } або null
function parsePrivmsg(line) {
  let rest = line, tags = {};
  if (rest.startsWith('@')) { const sp = rest.indexOf(' '); tags = parseTags(rest.slice(1, sp)); rest = rest.slice(sp + 1); }
  const m = rest.match(/^:([^!\s]+)![^\s]+ PRIVMSG #(\S+) :([\s\S]*)$/);
  if (!m) return null;
  return { tags, login: m[1].toLowerCase(), channel: m[2].toLowerCase(), text: m[3] };
}

class TwitchChat {
  constructor(onMessage, onEvent) {
    this.onMessage = onMessage;
    this.onEvent = onEvent || (() => {});
    this.channel = '';
    this.sock = null;
    this.status = 'off';      // off | connecting | on | error
    this.error = '';
    this.retry = 0;
    this.timer = null;
    this.wantOn = false;
  }

  start(channel) {
    channel = String(channel || '').toLowerCase();
    if (this.wantOn && this.channel === channel && this.sock) return;
    this.stop();
    if (!channel) return;
    this.channel = channel; this.wantOn = true;
    this.connect();
  }

  stop() {
    this.wantOn = false;
    clearTimeout(this.timer);
    if (this.sock) { const s = this.sock; this.sock = null; try { s.destroy(); } catch {} }
    this.status = 'off'; this.error = '';
  }

  connect() {
    if (!this.wantOn) return;
    this.status = 'connecting';
    const sock = tls.connect({ host: HOST, port: PORT, servername: HOST, rejectUnauthorized: !process.env.MODDROP_IRC_INSECURE });
    this.sock = sock;
    sock.setEncoding('utf8');
    sock.setKeepAlive(true, 60000);
    let buf = '', lastData = Date.now();
    const send = l => { try { sock.write(l + '\r\n'); } catch {} };
    sock.on('secureConnect', () => {
      send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      send('PASS SCHMOOPIIE');
      send('NICK justinfan' + (10000 + Math.floor(Math.random() * 80000)));
      send('JOIN #' + this.channel);
    });
    // якщо 6 хв тиші — з'єднання, найімовірніше, мертве
    const watchdog = setInterval(() => {
      if (Date.now() - lastData > 6 * 60 * 1000) { try { sock.destroy(); } catch {} }
      else send('PING :moddrop');
    }, 120000);
    sock.on('data', d => {
      lastData = Date.now();
      buf += d;
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (line.startsWith('PING')) { send('PONG' + line.slice(4)); continue; }
        if (/ 001 /.test(line)) { /* привітання сервера */ }
        if (/ JOIN #/.test(line) || / 366 /.test(line)) { this.status = 'on'; this.error = ''; this.retry = 0; }
        if (/ RECONNECT/.test(line)) { try { sock.destroy(); } catch {} return; }
        const msg = parsePrivmsg(line);
        if (msg && msg.channel === this.channel) { try { this.onMessage(msg); } catch (e) { console.error('chat cmd:', e.message); } }
        // решта подій чату — для власного чату в панелі (видалення, бани, режими, підписки)
        const ev = msg ? { tags: msg.tags, command: 'PRIVMSG', channel: msg.channel, login: msg.login, text: msg.text } : /^(@\S+ )?:\S+ (CLEARMSG|CLEARCHAT|ROOMSTATE|USERNOTICE|NOTICE) /.test(line) ? parseLine(line) : null;
        if (ev && ev.channel === this.channel) { try { this.onEvent(ev); } catch (e) { console.error('chat ev:', e.message); } }
      }
    });
    const down = err => {
      clearInterval(watchdog);
      if (this.sock !== sock) return;
      this.sock = null;
      if (!this.wantOn) return;
      this.status = 'error'; this.error = err ? err.message : 'з\'єднання закрито';
      const wait = Math.min(60000, 2000 * 2 ** this.retry++);
      this.timer = setTimeout(() => this.connect(), wait);
    };
    sock.on('error', down);
    sock.on('close', () => down(null));
  }
}

module.exports = { TwitchChat, parsePrivmsg, parseLine };
