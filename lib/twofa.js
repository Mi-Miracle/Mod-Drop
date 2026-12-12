// 🔐 Друге підтвердження для панелі стрімера: код з застосунку-автентифікатора (TOTP, RFC 6238)
// і ключі доступу (passkey / WebAuthn). Без сторонніх бібліотек: усе на вбудованому crypto Node.
const crypto = require('crypto');

// ═════ TOTP ═════
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32dec(s) {
  const clean = String(s).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, val = 0; const out = [];
  for (const ch of clean) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
const newSecret = () => b32enc(crypto.randomBytes(20));
function hotp(secret, counter) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', b32dec(secret)).update(c).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const stepNow = (t = Date.now()) => Math.floor(t / 30000);
// повертає крок, який підійшов (щоб той самий код не спрацював двічі), або -1
function totpCheck(secret, code, lastStep = -1, t = Date.now()) {
  const c = String(code || '').replace(/\D/g, '');
  if (c.length !== 6 || !secret) return -1;
  const now = stepNow(t);
  for (const d of [0, -1, 1]) {
    const s = now + d;
    if (s <= lastStep) continue;
    if (crypto.timingSafeEqual(Buffer.from(hotp(secret, s)), Buffer.from(c))) return s;
  }
  return -1;
}
const otpauth = (secret, account, issuer = 'Mod Drop') =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

// ═════ Резервні коди (на випадок, якщо телефон загубився) ═════
const hashCode = c => crypto.createHash('sha256').update(String(c).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
function newRecovery(n = 8) {
  const codes = Array.from({ length: n }, () => b32enc(crypto.randomBytes(5)).slice(0, 8).replace(/(.{4})/, '$1-'));
  return { codes, hashes: codes.map(hashCode) };
}
// повертає індекс використаного коду або -1
function useRecovery(hashes, code) { const h = hashCode(code); return (hashes || []).findIndex(x => x && x.length === h.length && crypto.timingSafeEqual(Buffer.from(x), Buffer.from(h))); }

// ═════ WebAuthn (passkey) ═════
const b64u = b => Buffer.from(b).toString('base64url');
const fromB64u = s => Buffer.from(String(s || ''), 'base64url');

// мінімальний CBOR-декодер (те, що буває в attestationObject і ключах COSE)
function cbor(buf) {
  let p = 0;
  const u = n => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + buf[p++]; return v; };
  function item() {
    const ib = buf[p++], mt = ib >> 5, ai = ib & 31;
    let len = ai < 24 ? ai : ai === 24 ? u(1) : ai === 25 ? u(2) : ai === 26 ? u(4) : ai === 27 ? u(8) : -1;
    if (mt === 7) { if (ai === 20) return false; if (ai === 21) return true; if (ai === 22) return null; if (ai === 23) return undefined; throw new Error('cbor: float'); }
    if (len < 0) throw new Error('cbor: невизначена довжина');
    switch (mt) {
      case 0: return len;
      case 1: return -1 - len;
      case 2: { const v = buf.subarray(p, p + len); p += len; return Buffer.from(v); }
      case 3: { const v = buf.subarray(p, p + len).toString('utf8'); p += len; return v; }
      case 4: { const a = []; for (let i = 0; i < len; i++) a.push(item()); return a; }
      case 5: { const m = new Map(); for (let i = 0; i < len; i++) { const k = item(); m.set(k, item()); } return m; }
      case 6: return item();
    }
    throw new Error('cbor: тип ' + mt);
  }
  const v = item();
  return { value: v, length: p };
}

function parseAuthData(a) {
  const ad = Buffer.from(a);
  const out = { rpIdHash: ad.subarray(0, 32), flags: ad[32], counter: ad.readUInt32BE(33) };
  out.up = !!(out.flags & 1); out.uv = !!(out.flags & 4);
  if (out.flags & 64) {
    const idLen = ad.readUInt16BE(53);
    out.credId = ad.subarray(55, 55 + idLen);
    const k = cbor(ad.subarray(55 + idLen));
    out.cose = k.value;
  }
  return out;
}

// COSE → JWK (ES256 / RS256 / EdDSA)
function coseToJwk(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2) return { alg: alg || -7, jwk: { kty: 'EC', crv: 'P-256', x: b64u(m.get(-2)), y: b64u(m.get(-3)) } };
  if (kty === 3) return { alg: alg || -257, jwk: { kty: 'RSA', n: b64u(m.get(-1)), e: b64u(m.get(-2)) } };
  if (kty === 1 && m.get(-1) === 6) return { alg: -8, jwk: { kty: 'OKP', crv: 'Ed25519', x: b64u(m.get(-2)) } };
  throw new Error('цей тип ключа не підтримується');
}

function checkClient(clientDataJSON, type, challenge, origins) {
  const cd = JSON.parse(fromB64u(clientDataJSON).toString('utf8'));
  if (cd.type !== type) throw new Error('не той тип запиту');
  if (cd.challenge !== challenge) throw new Error('застарілий запит — спробуй ще раз');
  if (!origins.includes(cd.origin)) throw new Error('інша адреса сайту (' + cd.origin + ')');
  return cd;
}
const rpHash = rpId => crypto.createHash('sha256').update(rpId).digest();

function registrationOptions({ rpId, user, challenge, exclude = [] }) {
  return {
    challenge, rp: { name: 'Mod Drop', id: rpId },
    user: { id: b64u(Buffer.from(String(user.id))), name: user.login, displayName: user.name || user.login },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -8 }, { type: 'public-key', alg: -257 }],
    timeout: 120000, attestation: 'none',
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    excludeCredentials: exclude.map(id => ({ type: 'public-key', id })),
  };
}
function verifyRegistration(resp, { challenge, origins, rpId }) {
  checkClient(resp.clientDataJSON, 'webauthn.create', challenge, origins);
  const att = cbor(fromB64u(resp.attestationObject)).value;
  const ad = parseAuthData(att.get('authData'));
  if (!ad.rpIdHash.equals(rpHash(rpId))) throw new Error('ключ створено для іншого сайту');
  if (!ad.up) throw new Error('потрібне підтвердження на пристрої');
  if (!ad.credId || !ad.cose) throw new Error('пристрій не передав ключ');
  const k = coseToJwk(ad.cose);
  crypto.createPublicKey({ key: k.jwk, format: 'jwk' });   // перевірка, що ключ читається
  return { id: b64u(ad.credId), jwk: k.jwk, alg: k.alg, counter: ad.counter, rpId };
}
function authOptions({ rpId, challenge, allow = [] }) {
  return { challenge, rpId, timeout: 120000, userVerification: 'preferred', allowCredentials: allow.map(id => ({ type: 'public-key', id })) };
}
function verifyAuth(resp, cred, { challenge, origins, rpId }) {
  checkClient(resp.clientDataJSON, 'webauthn.get', challenge, origins);
  const authData = fromB64u(resp.authenticatorData);
  const ad = parseAuthData(authData);
  if (!ad.rpIdHash.equals(rpHash(rpId))) throw new Error('ключ від іншого сайту');
  if (!ad.up) throw new Error('потрібне підтвердження на пристрої');
  const data = Buffer.concat([authData, crypto.createHash('sha256').update(fromB64u(resp.clientDataJSON)).digest()]);
  const key = crypto.createPublicKey({ key: cred.jwk, format: 'jwk' });
  const sig = fromB64u(resp.signature);
  const ok = cred.alg === -8 ? crypto.verify(null, data, key, sig) : crypto.verify('sha256', data, key, sig);
  if (!ok) throw new Error('підпис ключа не сходиться');
  if (ad.counter && cred.counter && ad.counter <= cred.counter) throw new Error('схоже на копію ключа (лічильник не зріс)');
  return { counter: ad.counter };
}

module.exports = { b32enc, b32dec, newSecret, hotp, totpCheck, otpauth, stepNow, newRecovery, useRecovery, registrationOptions, verifyRegistration, authOptions, verifyAuth, cbor, b64u };
