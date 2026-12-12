// ⚡ WebSocket замість SSE — без нових бібліотек і без переписування сервера.
// Запит на WebSocket проходить ті самі маршрути Express (вхід, ключі, права), що й звичайні /events,
// а все, що маршрут «пише» у потік подій (event: …\ndata: …), летить у сокет короткими кадрами.
// Якщо WebSocket десь не працює (старий проксі, антивірус) — браузер сам повертається до SSE.
const crypto = require('crypto');
const { EventEmitter } = require('events');
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(op, payload) {
  const p = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload || ''), 'utf8');
  let h;
  if (p.length < 126) { h = Buffer.alloc(2); h[1] = p.length; }
  else if (p.length < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(p.length, 2); }
  else { h = Buffer.alloc(10); h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
  h[0] = 0x80 | op;
  return Buffer.concat([h, p]);
}

function handleUpgrade(app, req, socket, head, opt = {}) {
  const url = String(req.url || '');
  const pathOnly = url.split('?')[0];
  if (!opt.paths.includes(pathOnly) || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return; }
  // захист від чужих сайтів: Origin має збігатися з адресою, на яку прийшов запит
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  const origin = String(req.headers.origin || '');
  if (origin) { let oh = ''; try { oh = new URL(origin).host.toLowerCase(); } catch {} if (oh !== host) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; } }
  const key = String(req.headers['sec-websocket-key'] || '');
  if (!/^[A-Za-z0-9+/=]{20,40}$/.test(key)) { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.setNoDelay(true); socket.setKeepAlive(true, 20000);

  let open = false, closed = false, buf = '', inBuf = Buffer.alloc(0);
  const res = new EventEmitter();
  const send = (op, data) => { if (!closed && open) try { socket.write(frame(op, data)); } catch {} };
  const close = (code = 1000, why = '') => {
    if (closed) return;
    if (!open) { socket.end(`HTTP/1.1 ${code >= 4000 ? code - 4000 : 400} WS\r\n\r\n`); }
    else { const b = Buffer.alloc(2); b.writeUInt16BE(code); try { socket.write(frame(0x8, Buffer.concat([b, Buffer.from(String(why).slice(0, 100))]))); } catch {} socket.end(); }
    finish();
  };
  const finish = () => { if (closed) return; closed = true; res.writableEnded = true; res.destroyed = true; res.emit('close'); if (!req._mdClosed) { req._mdClosed = true; req.emit('close'); } };
  Object.assign(res, {
    statusCode: 200, headersSent: false, writableEnded: false, destroyed: false, _hdr: {},
    setHeader(k, v) { this._hdr[String(k).toLowerCase()] = v; return this; }, getHeader(k) { return this._hdr[String(k).toLowerCase()]; },
    getHeaders() { return { ...this._hdr }; }, hasHeader(k) { return String(k).toLowerCase() in this._hdr; }, removeHeader(k) { delete this._hdr[String(k).toLowerCase()]; },
    writeHead(code, h) {
      this.statusCode = code;
      if (code !== 200) return this;
      if (h && typeof h === 'object') for (const [k, v] of Object.entries(h)) this.setHeader(k, v);
      const ct = String(this.getHeader('content-type') || '');
      if (!/event-stream/.test(ct)) return this;   // маршрут відповідає не потоком подій — розберемося в end()
      if (!open) {
        const cookies = this.getHeader('set-cookie');
        const extra = (Array.isArray(cookies) ? cookies : cookies ? [cookies] : []).map(c => `Set-Cookie: ${c}\r\n`).join('');
        socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n${extra}\r\n`);
        open = true; this.headersSent = true;
      }
      return this;
    },
    flushHeaders() {}, status(c) { this.statusCode = c; return this; },
    write(chunk) {
      if (closed) return false;
      if (!open) this.writeHead(this.statusCode || 200, { 'Content-Type': this.getHeader('content-type') || 'text/event-stream' });
      buf += String(chunk);
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        if (block.startsWith(':')) { send(0x9, ''); continue; }   // «: ping» → ping-кадр (тримає з'єднання через тунель)
        let ev = 'message', data = [];
        for (const line of block.split('\n')) { if (line.startsWith('event: ')) ev = line.slice(7); else if (line.startsWith('data: ')) data.push(line.slice(6)); }
        send(0x1, '{"e":' + JSON.stringify(ev) + ',"d":' + JSON.stringify(data.join('\n')) + '}');
      }
      return true;
    },
    end(body) {
      if (closed) return this;
      if (open) { if (body) this.write(body); close(1000); return this; }
      // маршрут відмовив (401, 403, 503…) ще до потоку — закриваємо з кодом 4000+статус, браузер перейде на SSE
      close(4000 + (this.statusCode && this.statusCode !== 200 ? this.statusCode : 500));
      return this;
    },
    send(b) { return this.end(b); }, json(o) { return this.end(JSON.stringify(o)); },
  });
  socket.on('data', d => {   // кадри від браузера: лише ping/pong/close
    inBuf = Buffer.concat([inBuf, d]);
    while (inBuf.length >= 2) {
      const op = inBuf[0] & 0x0f, masked = inBuf[1] & 0x80; let len = inBuf[1] & 0x7f, off = 2;
      if (len === 126) { if (inBuf.length < 4) return; len = inBuf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (inBuf.length < 10) return; len = Number(inBuf.readBigUInt64BE(2)); off = 10; }
      if (len > 65536) { close(1009); return; }
      const need = off + (masked ? 4 : 0) + len; if (inBuf.length < need) return;
      let p = inBuf.subarray(off + (masked ? 4 : 0), need);
      if (masked) { const m = inBuf.subarray(off, off + 4); p = Buffer.from(p.map((b, i) => b ^ m[i & 3])); }
      inBuf = inBuf.subarray(need);
      if (op === 0x8) { close(1000); return; }
      if (op === 0x9) send(0xA, p);
    }
  });
  socket.on('close', finish); socket.on('error', finish);
  req.once('close', () => { req._mdClosed = true; });
  req.method = 'GET';
  app.handle(req, res, err => { if (err) close(4500); else close(4404); });
}
module.exports = { handleUpgrade };
