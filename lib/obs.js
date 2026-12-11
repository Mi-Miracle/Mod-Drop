// Мінімальний клієнт OBS WebSocket 5 (вбудований в OBS 28+: Інструменти → Налаштування сервера WebSocket).
// Підключаємось лише на час запиту: відкрили → авторизувались → запит → закрили.
const crypto = require('crypto');

const WS = globalThis.WebSocket || (() => { try { return require('ws'); } catch { return null; } })();

const sha = s => crypto.createHash('sha256').update(s).digest('base64');

// виконати кілька запитів одним з'єднанням: requests = [{ type, data }] або функція (call) => Promise
function session({ host = 'localhost', port = 4455, password = '' }, fn, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (!WS) return reject(new Error('немає WebSocket (потрібен Node.js 22+)'));
    let ws, done = false, nextId = 1;
    const pending = new Map();
    const finish = (err, val) => {
      if (done) return; done = true; clearTimeout(timer);
      try { ws && ws.close(); } catch {}
      err ? reject(err) : resolve(val);
    };
    const timer = setTimeout(() => finish(new Error('OBS не відповідає (перевір, що OBS запущено і WebSocket увімкнено)')), timeoutMs);
    try { ws = new WS(`ws://${host}:${port}`); } catch (e) { return finish(new Error('Не вдалося підключитися до OBS: ' + e.message)); }
    const send = o => ws.send(JSON.stringify(o));
    const call = (type, data = {}) => new Promise((ok, fail) => {
      const id = String(nextId++);
      pending.set(id, { ok, fail });
      send({ op: 6, d: { requestType: type, requestId: id, requestData: data } });
    });
    const onMsg = raw => {
      let m; try { m = JSON.parse(typeof raw === 'string' ? raw : raw.data !== undefined ? raw.data : raw.toString()); } catch { return; }
      if (m.op === 0) {          // Hello
        const ident = { rpcVersion: 1, eventSubscriptions: 0 };
        const a = m.d.authentication;
        if (a) {
          if (!password) return finish(new Error('OBS просить пароль WebSocket — впиши його в налаштуваннях'));
          ident.authentication = sha(sha(password + a.salt) + a.challenge);
        }
        send({ op: 1, d: ident });
      } else if (m.op === 2) {   // Identified
        Promise.resolve().then(() => fn(call)).then(v => finish(null, v), e => finish(e));
      } else if (m.op === 7) {   // RequestResponse
        const p = pending.get(m.d.requestId); if (!p) return;
        pending.delete(m.d.requestId);
        if (m.d.requestStatus && m.d.requestStatus.result) p.ok(m.d.responseData || {});
        else p.fail(new Error('OBS: ' + ((m.d.requestStatus && m.d.requestStatus.comment) || 'помилка запиту')));
      }
    };
    const onClose = ev => {
      const code = ev && (ev.code || ev);
      if (code === 4009) finish(new Error('Невірний пароль OBS WebSocket'));
      else finish(new Error('OBS закрив з\'єднання' + (code ? ` (${code})` : '')));
    };
    if (ws.addEventListener) {
      ws.addEventListener('message', onMsg);
      ws.addEventListener('close', onClose);
      ws.addEventListener('error', () => finish(new Error('Не вдалося підключитися до OBS (чи увімкнено WebSocket-сервер?)')));
    } else {
      ws.on('message', onMsg); ws.on('close', onClose);
      ws.on('error', () => finish(new Error('Не вдалося підключитися до OBS (чи увімкнено WebSocket-сервер?)')));
    }
  });
}

// що зараз в ефірі: назва сцени + знімок (jpg, base64 без префікса)
async function screenshot(opts, width = 1280) {
  return session(opts, async call => {
    const sc = await call('GetCurrentProgramScene');
    const sceneName = sc.sceneName || sc.currentProgramSceneName;
    const shot = await call('GetSourceScreenshot', { sourceName: sceneName, imageFormat: 'jpg', imageWidth: width, imageCompressionQuality: 82 });
    const b64 = String(shot.imageData || '').replace(/^data:image\/\w+;base64,/, '');
    return { scene: sceneName, jpg: Buffer.from(b64, 'base64') };
  });
}

async function test(opts) {
  return session(opts, async call => {
    const v = await call('GetVersion');
    const sc = await call('GetCurrentProgramScene');
    return { obs: v.obsVersion, ws: v.obsWebSocketVersion, scene: sc.sceneName || sc.currentProgramSceneName };
  });
}

// ⏪ повтор: зберегти Replay Buffer і дочекатися, поки OBS назве файл
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function saveReplay(opts) {
  return session(opts, async call => {
    const st = await call('GetReplayBufferStatus');
    if (!st.outputActive) { await call('StartReplayBuffer'); return { started: true }; }
    const last = async () => { try { return (await call('GetLastReplayBufferReplay')).savedReplayPath || ''; } catch { return ''; } };
    const prev = await last();
    await call('SaveReplayBuffer');
    for (let i = 0; i < 60; i++) {
      await sleep(250);
      const p = await last();
      if (p && p !== prev) return { path: p };
    }
    throw new Error('OBS не встиг зберегти повтор');
  }, 25000);
}

// 🔑 нове посилання: у всіх «Браузерах» OBS, де стояв старий ключ, підставляємо новий. Повертає назви змінених джерел.
async function replaceKeyInBrowserSources(opts, oldKey, newKey) {
  return session(opts, async call => {
    const { inputs = [] } = await call('GetInputList', { inputKind: 'browser_source' });
    const changed = [];
    for (const i of inputs) {
      const { inputSettings = {} } = await call('GetInputSettings', { inputName: i.inputName });
      const url = String(inputSettings.url || '');
      if (!oldKey || !url.includes(oldKey)) continue;
      await call('SetInputSettings', { inputName: i.inputName, inputSettings: { url: url.split(oldKey).join(newKey) }, overlay: true });
      changed.push(i.inputName);
    }
    return changed;
  }, 12000);
}

module.exports = { screenshot, test, saveReplay, replaceKeyInBrowserSources, available: () => !!WS };
