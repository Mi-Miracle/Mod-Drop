// ⚡ Живе з'єднання з Mod Drop: WebSocket (швидше й легше), а якщо він десь не працює — звичайний EventSource.
// Поводиться як EventSource: addEventListener(подія, fn), onopen, onerror, close().
(() => {
  let wsOff = false;
  try { wsOff = sessionStorage.getItem('md_ws') === 'off'; } catch {}
  window.MDLive = function (url) {
    if (wsOff || !window.WebSocket) return new EventSource(url);
    const L = new Map(), me = { onopen: null, onerror: null, readyState: 0, url };
    const fire = (type, data) => { const ev = { type, data }; (L.get(type) || []).forEach(f => { try { f(ev); } catch (e) { console.error(e); } }); };
    me.addEventListener = (t, f) => { if (!L.has(t)) L.set(t, []); L.get(t).push(f); };
    me.removeEventListener = (t, f) => { const a = L.get(t); if (a) L.set(t, a.filter(x => x !== f)); };
    let got = false, closedByMe = false;
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + url);
    const giveUp = () => { wsOff = true; try { sessionStorage.setItem('md_ws', 'off'); } catch {} };
    const t = setTimeout(() => { if (!got) { giveUp(); try { ws.close(); } catch {} } }, 6000);
    ws.onopen = () => { me.readyState = 1; };
    ws.onmessage = m => {
      let j; try { j = JSON.parse(m.data); } catch { return; }
      if (!got) { got = true; clearTimeout(t); if (me.onopen) me.onopen({ type: 'open' }); fire('open'); }
      fire(j.e, j.d);
    };
    ws.onclose = e => {
      clearTimeout(t); me.readyState = 2;
      if (closedByMe) return;
      if (!got) giveUp();   // так і не запрацював (проксі, відмова сервера) — далі SSE
      if (me.onerror) me.onerror({ type: 'error', code: e.code }); fire('error');
    };
    me.close = () => { closedByMe = true; me.readyState = 2; clearTimeout(t); try { ws.close(); } catch {} };
    return me;
  };
})();
