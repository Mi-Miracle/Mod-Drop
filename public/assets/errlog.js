// 🐞 Ловить помилки JavaScript на сторінках Mod Drop і надсилає їх у «Діагностику» стрімера.
// Без особистих даних: лише текст помилки, де саме, назва сторінки, версія браузера й (для панелі) логін.
(() => {
  const el = document.currentScript;
  const page = (el && el.dataset.page) || location.pathname.replace(/^\//, '') || 'panel';
  const key = new URLSearchParams(location.search).get('key') || '';
  const seen = new Set(); let n = 0;
  const NOISE = /ResizeObserver loop|^Script error\.?$|chrome-extension:|moz-extension:|Non-Error promise rejection captured|AbortError|The play\(\) request was interrupted|NotAllowedError: play\(\)/i;
  function send(kind, msg, stack, src) {
    msg = String(msg || '').slice(0, 500); stack = String(stack || '').slice(0, 1500);
    if (!msg || NOISE.test(msg) || NOISE.test(stack) || n >= 15) return;
    const sig = kind + msg + stack.slice(0, 200); if (seen.has(sig)) return; seen.add(sig); n++;
    const body = JSON.stringify({ page, kind, msg, stack, src: String(src || '').slice(0, 300), ua: navigator.userAgent.slice(0, 200), w: innerWidth, h: innerHeight });
    try { fetch('/api/clienterr' + (key ? '?key=' + encodeURIComponent(key) : ''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'same-origin' }).catch(() => {}); } catch {}
  }
  addEventListener('error', e => {
    if (e.target && e.target !== window) return;   // картинка/відео не завантажились — це не помилка коду
    send('error', e.message, e.error && e.error.stack, (e.filename || '').replace(/[?#].*$/, '') + ':' + e.lineno + ':' + e.colno);
  });
  addEventListener('unhandledrejection', e => { const r = e.reason; send('promise', (r && r.message) || String(r), r && r.stack); });
  window.MDErr = { report: (msg, err) => send('caught', msg + (err && err.message ? ': ' + err.message : ''), err && err.stack) };
})();
