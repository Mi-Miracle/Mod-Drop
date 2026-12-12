// Спільний рендер картки: оверлей OBS + передпоказ у панелі.
(function () {
  const TAGS = { image: 'картинка', gif: 'гіфка', video: 'відео', audio: 'аудіо', text: 'повідомлення', article: 'стаття' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const host = () => location.hostname || 'localhost';

  // ── чи є в картинці прозорі пікселі ──
  const alphaCache = new Map();
  function scanAlpha(im) {
    try {
      const w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) return false;
      const k = Math.min(1, 160 / Math.max(w, h));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 245) return true;
      return false;
    } catch { return null; }   // чужий сайт без CORS — пікселі прочитати не можна
  }
  function detectAlpha(img, src) {
    if (!src) return Promise.resolve(false);
    if (/\.jpe?g(\?|$)/i.test(src)) { alphaCache.set(src, false); return Promise.resolve(false); }
    const finish = v => { alphaCache.set(src, !!v); return !!v; };
    const own = new Promise(res => {
      if (img.complete && img.naturalWidth) return res(scanAlpha(img));
      img.addEventListener('load', () => res(scanAlpha(img)), { once: true });
      img.addEventListener('error', () => res(false), { once: true });
    });
    return own.then(v => {
      if (v !== null) return finish(v);
      // інший сайт: пробуємо окрему копію з CORS (якщо сайт дозволяє)
      return new Promise(res => {
        const p = new Image(); p.crossOrigin = 'anonymous'; p.decoding = 'async';
        p.onload = () => res(finish(scanAlpha(p)));
        p.onerror = () => res(finish(false));
        p.src = src;
      });
    });
  }

  // ⚡ наступне з черги вантажимо заздалегідь: картинки (разом із перевіркою прозорості), знімки сторінок, відеофайли
  const pre = new Map();   // url → вже завантажений вузол
  function prefetch(list) {
    const want = new Set();
    const img = (u, alpha) => {
      want.add(u); if (pre.has(u)) return;
      const im = new Image(); im.decoding = 'async'; im.src = u; pre.set(u, im);
      if (alpha && !alphaCache.has(u)) detectAlpha(im, u);
      if (im.decode) im.decode().catch(() => {});
    };
    for (const it of Array.isArray(list) ? list : []) {
      if (!it) continue;
      if ((it.type === 'image' || it.type === 'gif') && it.src) img(it.src, true);
      else if (it.type === 'article') { if (it.shot) img(it.shot); else if (it.image) img(it.image); }
      else if ((it.type === 'video' || it.type === 'audio') && it.src && (!it.embed || it.direct)) {
        want.add(it.src); if (pre.has(it.src)) continue;
        const m = document.createElement(it.type === 'audio' ? 'audio' : 'video');
        m.preload = 'auto'; m.muted = true; m.playsInline = true; m.src = it.src; m.load(); pre.set(it.src, m);
      } else if (it.embed && it.embed.kind === 'youtube') loadYT().catch(() => {});
    }
    for (const [u, n] of pre) if (!want.has(u)) { pre.delete(u); if (n.tagName === 'VIDEO' || n.tagName === 'AUDIO') { n.removeAttribute('src'); n.load(); } }
  }
  // взяти вже завантажений відео/аудіо-елемент, щоб не качати файл удруге
  function adopt(src, tag) {
    const n = pre.get(src);
    if (!n || n.tagName !== tag) return null;
    pre.delete(src); n.muted = false; n.currentTime = 0;
    return n;
  }

  let ytPromise = null;
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytPromise) return ytPromise;
    ytPromise = new Promise(resolve => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); resolve(window.YT); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
    });
    return ytPromise;
  }

  function hms(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + 'h' : '') + (m ? m + 'm' : '') + s + 's';
  }

  // ✂️ фрагмент: грати від start до end і зупинитись (end = 0 — до кінця)
  function fragStop(m, item, preview, done) {
    if (!(item.end > (item.start || 0))) return;
    let stopped = false;
    m.addEventListener('timeupdate', () => {
      if (m.currentTime < item.end) { stopped = false; return; }
      if (preview) { m.currentTime = item.start || 0; return; }   // у передпоказі — по колу
      if (stopped) return; stopped = true;
      m.pause(); done();
    });
  }
  function fragFrac(t, d, start, end) {
    const a = end > (start || 0) ? start || 0 : 0, b = end > (start || 0) ? end : d;
    return Math.max(0, Math.min(1, (t - a) / Math.max(1, b - a)));
  }
  // YouTube не завжди шле ENDED на end — підстрахуємось: доходимо до кінця фрагмента — зупиняємо
  function ytEndWatch(pl, end, done) {
    if (!end) return;
    const iv = setInterval(() => {
      try {
        if (!pl.getIframe || !pl.getIframe() || !pl.getIframe().isConnected) return clearInterval(iv);
        if (pl.getCurrentTime() >= end - 0.15) { clearInterval(iv); pl.pauseVideo(); done && done(); }
      } catch { clearInterval(iv); }
    }, 300);
  }

  // 🧱 вбудований плеєр з дропу — в «пісочниці»: може грати відео, але не може перейти зі сторінки оверлею кудись,
  // відкривати вікна без кліку, слати форми чи показувати діалоги. Посилання з дропу ніколи не виконується на нашому сайті.
  const SANDBOX = 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox';
  const EMBED_HOSTS = /^https:\/\/(www\.youtube\.com|clips\.twitch\.tv|player\.twitch\.tv|player\.vimeo\.com|streamable\.com|www\.tiktok\.com)\//;
  function sandbox(f) {
    f.setAttribute('sandbox', SANDBOX);
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    const set = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src').set;
    Object.defineProperty(f, 'src', { configurable: true, get: () => f.getAttribute('src') || '', set: v => { if (EMBED_HOSTS.test(String(v)) || v === 'about:blank') set.call(f, v); else console.warn('Mod Drop: заблоковано вбудовування', v); } });
  }
  // URL iframe для сервісів без JS API
  function embedSrc(e, item, preview) {
    const muted = preview || item.muted;
    const p = encodeURIComponent(host());
    switch (e.kind) {
      case 'youtube': return `https://www.youtube.com/embed/${e.id}?autoplay=1&mute=${muted ? 1 : 0}&start=${e.start || 0}${e.end ? '&end=' + e.end : ''}&controls=${preview ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`;
      case 'twitchclip': return `https://clips.twitch.tv/embed?clip=${encodeURIComponent(e.id)}&parent=${p}&autoplay=true&muted=${muted}`;
      case 'twitchvod': return `https://player.twitch.tv/?video=${e.id}&parent=${p}&autoplay=true&muted=${muted}&time=${hms(e.start)}`;
      case 'vimeo': return `https://player.vimeo.com/video/${e.id}?autoplay=1&muted=${muted ? 1 : 0}&title=0&byline=0&portrait=0#t=${e.start || 0}s`;
      case 'streamable': return `https://streamable.com/e/${e.id}?autoplay=1&muted=${muted ? 1 : 0}&nocontrols=1`;
      case 'tiktok': return `https://www.tiktok.com/player/v1/${e.id}?autoplay=1&mute=${muted ? 1 : 0}&controls=0&description=0&music_info=0&rel=0`;
    }
    return 'about:blank';
  }

  // напрямок і точка старту ефекту залежать від позиції картки
  const DIR = {
    left: ['-115%', '0'], tl: ['-115%', '0'], bl: ['-115%', '0'],
    right: ['115%', '0'], tr: ['115%', '0'], br: ['115%', '0'],
    top: ['0', '-115%'], bottom: ['0', '115%'], center: ['0', '80px'],
  };
  const ORIGIN = { tl: ['0%', '0%'], tr: ['100%', '0%'], bl: ['0%', '100%'], br: ['100%', '100%'], left: ['0%', '50%'], right: ['100%', '50%'], top: ['50%', '0%'], bottom: ['50%', '100%'], center: ['50%', '50%'] };
  const FX = ['slide', 'pop', 'flip', 'zoom', 'reveal', 'glitch', 'bloom', 'none'];
  // своє місце (перетягнуте мишкою): ефект іде від найближчого краю
  function customSide(cx, cy) {
    const m = Math.min(cx, 1 - cx, cy, 1 - cy);
    if (m > .3) return 'center';
    return m === cx ? 'left' : m === 1 - cx ? 'right' : m === cy ? 'top' : 'bottom';
  }
  function applyFx(card, fx, pos, side) {
    let f = FX.includes(fx) ? fx : 'auto';
    const p = pos === 'custom' ? side : pos;
    const vysh = card.classList.contains('st-vysh');
    if (f === 'auto') f = vysh ? 'bloom' : p === 'center' ? 'pop' : 'slide';
    if (f === 'bloom' && !vysh) f = 'pop';
    card.classList.remove(...FX.map(x => 'fx-' + x));
    card.classList.add('fx-' + f);
    const d = DIR[p] || DIR.center, o = pos === 'custom' ? ORIGIN.center : (ORIGIN[p] || ORIGIN.center);
    card.style.setProperty('--fx-x', d[0]); card.style.setProperty('--fx-y', d[1]);
    card.style.setProperty('--fx-ox', o[0]); card.style.setProperty('--fx-oy', o[1]);
  }

  // 🚫 заборонені зони (вебка, HUD): якщо плашка їх зачіпає — переносимо в найближче вільне місце
  const POS_AT = (p, W, H) => ({ tl: [0, 0], tr: [1920 - W, 0], bl: [0, 1080 - H], br: [1920 - W, 1080 - H], top: [960 - W / 2, 0], bottom: [960 - W / 2, 1080 - H], left: [0, 540 - H / 2], right: [1920 - W, 540 - H / 2], center: [960 - W / 2, 540 - H / 2] })[p];
  function avoider(stage, card, anchor, item, pos, zones) {
    const M = 14;
    const Z = zones.map(z => ({ x: z.x * 1920 - M, y: z.y * 1080 - M, w: z.w * 1920 + 2 * M, h: z.h * 1080 + 2 * M }));
    const over = r => Z.reduce((a, z) => a + Math.max(0, Math.min(r.x + r.w, z.x + z.w) - Math.max(r.x, z.x)) * Math.max(0, Math.min(r.y + r.h, z.y + z.h) - Math.max(r.y, z.y)), 0);
    let cur = pos;
    return () => {
      const s = parseFloat(card.style.getPropertyValue('--card-scale')) || 1;
      const W = card.offsetWidth * s, H = card.offsetHeight * s;
      if (!W || !H || !card.isConnected) return;
      if (pos === 'custom') {
        const ox = (item.cx ?? .5) * 1920 - W / 2, oy = (item.cy ?? .5) * 1080 - H / 2;
        const cl = (x, y) => ({ x: Math.min(1920 - W, Math.max(0, x)), y: Math.min(1080 - H, Math.max(0, y)), w: W, h: H });
        const cands = [cl(ox, oy)];
        for (const z of Z) cands.push(cl(z.x - W, oy), cl(z.x + z.w, oy), cl(ox, z.y - H), cl(ox, z.y + z.h), cl(z.x - W, z.y - H), cl(z.x + z.w, z.y + z.h));
        let best = cands[0], bs = Infinity;
        for (const c of cands) { const sc = over(c) * 1e6 + Math.hypot(c.x - ox, c.y - oy); if (sc < bs) { bs = sc; best = c; } }
        anchor.style.left = (best.x + W / 2) + 'px'; anchor.style.top = (best.y + H / 2) + 'px';
        return;
      }
      const rect = p => { const a = POS_AT(p, W, H); return { x: a[0], y: a[1], w: W, h: H }; };
      let next = pos;
      if (over(rect(pos)) > 0) {
        if (cur !== pos && over(rect(cur)) === 0) next = cur;   // уже стоїть у вільному місці — не смикаємо
        else {
          const o = rect(pos); let bs = Infinity;
          for (const p of ['tl', 'tr', 'bl', 'br', 'top', 'bottom', 'left', 'right', 'center']) {
            const r = rect(p), sc = over(r) * 1e6 + Math.hypot(r.x - o.x, r.y - o.y);
            if (sc < bs) { bs = sc; next = p; }
          }
        }
      }
      if (next !== cur) { cur = next; stage.className = 'md-stage pos-' + next; applyFx(card, item.fx, next, 'center'); }
    };
  }
  // 🔤 свій шрифт стрімера (завантажений файл) — підключаємо один раз на версію
  let fontV = null;
  function ensureFont(v) {
    if (!v || v === fontV) return; fontV = v;
    let st = document.getElementById('md-font-custom');
    if (!st) { st = document.createElement('style'); st.id = 'md-font-custom'; document.head.appendChild(st); }
    st.textContent = `@font-face { font-family: "MDCustom"; font-display: swap; src: url(/font/custom?v=${encodeURIComponent(v)}); }`;
  }
  // 🌻 пелюстки на появі й насінинки на зникненні — розлітаються навколо картки
  function burst(stage, card, kind, n) {
    if (!card.isConnected) return;
    const sr = stage.getBoundingClientRect(), k = sr.width / 1920 || 1, r = card.getBoundingClientRect();
    const cx = (r.left + r.width / 2 - sr.left) / k, cy = (r.top + r.height / 2 - sr.top) / k, rw = r.width / k / 2, rh = r.height / k / 2;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n + Math.random() * .5, b = el('i', 'md-bit ' + kind);
      const ex = Math.cos(a) * rw * .9, ey = Math.sin(a) * rh * .9, far = 140 + Math.random() * 220;
      b.style.setProperty('--x0', (cx + ex * .5) + 'px'); b.style.setProperty('--y0', (cy + ey * .5) + 'px');
      b.style.setProperty('--x1', (cx + ex + Math.cos(a) * far) + 'px');
      b.style.setProperty('--y1', (cy + ey + Math.sin(a) * far + (kind === 'seed' ? 160 : 0)) + 'px');
      b.style.setProperty('--r0', (a * 57.3 + 90) + 'deg'); b.style.setProperty('--r1', (a * 57.3 + 90 + (Math.random() * 360 - 180)) + 'deg');
      b.style.setProperty('--t', (kind === 'seed' ? .7 : .95) + Math.random() * .35 + 's');
      stage.appendChild(b);
      setTimeout(() => b.remove(), 1500);
    }
  }
  // ❄️ сезонний шар: що літає по картці в кожну пору року / свято
  //   k — вид частинок, n — скільки, up — летять угору, c — кольори
  const SEASON_FX = {
    winter: { k: 'snow', n: 22 },
    xmas: { k: 'snow', n: 20, garland: true },
    bday: { k: 'conf', n: 26, c: ['#ffc531', '#3d8bff', '#ff5a8a', '#38d39f', '#fff'] },
    ind: { k: 'conf', n: 16, c: ['#0057b7', '#ffd500'] },
    spring: { k: 'petal', n: 16, c: ['#ffd1e0', '#fff0f5', '#ffb7cf', '#fde2ff'] },
    summer: { k: 'spark', n: 18, up: true },
    autumn: { k: 'leaf', n: 14, c: ['#e8742a', '#c8462b', '#f2b31b', '#a8541c'] },
    halloween: { k: 'leaf', n: 9, c: ['#ff7b1c', '#6a2c91', '#3b2a1a'], bats: 4 },
    valentine: { k: 'heart', n: 14, up: true, c: ['#ff3d6e', '#ff7aa2', '#ffb3c8'] },
    easter: { k: 'egg', n: 12, c: ['#e1262f', '#ffd23f', '#3d8bff', '#38b36a', '#8e44ad'] },
    vysh: { k: 'cross', n: 18, c: ['#c8172b', '#1b1b1b'] },
  };
  function seasonLayer(season) {
    const fx = SEASON_FX[season]; if (!fx) return null;
    const L = el('div', 'md-season k-' + fx.k + (fx.up ? ' up' : ''));
    const R = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < fx.n; i++) {
      const f = el('i');
      const big = { conf: [10, 18], petal: [12, 20], leaf: [18, 30], heart: [16, 28], egg: [14, 22], cross: [9, 15], spark: [5, 11], snow: [5, 14] }[fx.k];
      f.style.setProperty('--l', R(0, 100) + '%'); f.style.setProperty('--z', R(big[0], big[1]) + 'px');
      f.style.setProperty('--d', (fx.k === 'snow' ? R(7, 13) : fx.k === 'conf' ? R(4, 10) : fx.k === 'spark' ? R(5, 9) : R(7, 14)) + 's');
      f.style.setProperty('--dl', -R(0, 12) + 's'); f.style.setProperty('--sw', R(-40, 40) + 'px'); f.style.setProperty('--rt', R(-1, 1) * 540 + 'deg');
      if (fx.c) f.style.setProperty('--c', fx.c[i % fx.c.length]);
      L.appendChild(f);
    }
    for (let i = 0; i < (fx.bats || 0); i++) {
      const b = el('b', 'bat', '🦇');
      b.style.setProperty('--y', R(8, 60) + '%'); b.style.setProperty('--d', R(6, 11) + 's'); b.style.setProperty('--dl', -R(0, 10) + 's'); b.style.setProperty('--z', R(18, 30) + 'px');
      L.appendChild(b);
    }
    if (fx.garland) {
      const g = el('div', 'md-garland'), C = ['#ff4d4d', '#ffd23f', '#3dd6ff', '#5cff7a', '#ff7ae0'];
      for (let i = 0; i < 14; i++) { const x = el('i'); x.style.setProperty('--c', C[i % C.length]); x.style.setProperty('--dl', (i % 3) * .5 + 's'); g.appendChild(x); }
      L.appendChild(g);
    }
    return L;
  }

  // 🔳 посилання, для якого на картці малюємо QR-код
  function qrLink(item) {
    const u = item.type === 'article' ? item.url : (item.type === 'video' && item.embed && !item.direct ? item.src : '');
    return /^https?:\/\//i.test(u || '') ? u : '';
  }

  function render(item, stage, opts = {}) {
    const preview = !!opts.preview;
    const cleanups = [];
    let ended = false;
    const fireEnded = () => { if (!ended && !preview) { ended = true; opts.onEnded && opts.onEnded(item); } };

    const pos = item.pos && item.pos !== 'auto' ? item.pos : (item.type === 'audio' ? 'br' : (opts.defaultPos || 'center'));
    stage.className = 'md-stage pos-' + pos;
    const olds = [...stage.children];
    // передпоказ: якщо змінився лише текст/оформлення — переносимо вже завантажений плеєр, а не створюємо новий
    const mk = mediaKeyOf(item);
    const reuse = preview && opts.reuse && mk && opts.reuse.mediaKey === mk && opts.reuse.mediaNode ? opts.reuse : null;
    let mediaNode = null, placeholder = null;
    const slot = parent => { placeholder = el('div'); parent.appendChild(placeholder); };

    const card = el('div', `md-card size-${item.size || 'm'} t-${item.type}`);
    // 🎨 вигляд від стрімера: стиль, шрифт, сезон (в оверлеї — з дропа, у передпоказі — з налаштувань)
    const look = { style: item.style || opts.style || 'classic', font: item.font || opts.font || 'classic', fontV: item.fontV || opts.fontV, season: item.season != null ? item.season : (opts.season || '') };
    const frame0 = ['full', 'noname', 'none'].includes(item.frame) ? item.frame : 'full';
    if (look.style === 'vysh' && frame0 !== 'none') card.classList.add('st-vysh');
    if (look.font !== 'classic') { card.classList.add('font-' + look.font); if (look.font === 'custom') ensureFont(look.fontV); }
    if (look.season && frame0 !== 'none') card.classList.add('season-' + look.season);
    // ⏳ смужка: для дропу з часом — відлік, для відео «до кінця» — скільки ще лишилось
    const bar = !item.noBar && opts.bar !== false ? el('div', 'md-bar') : null;
    const setBar = f => { if (!bar || item.duration > 0) return; bar.style.transform = `scaleX(${Math.max(0, 1 - f)})`; };
    const sc = (opts.cardScale || 1) * (item.scale > 0 ? item.scale : 1);
    if (sc !== 1) card.style.setProperty('--card-scale', sc);
    // своє місце: «якір» стоїть у точці (cx, cy) — це центр картки; масштаб і анімації рахуються від центру
    let anchor = null;
    if (pos === 'custom') {
      anchor = el('div', 'md-anchor');
      anchor.style.left = ((item.cx ?? .5) * 1920) + 'px';
      anchor.style.top = ((item.cy ?? .5) * 1080) + 'px';
      anchor.appendChild(card);
    }
    applyFx(card, item.fx, pos, customSide(item.cx ?? .5, item.cy ?? .5));

    // рамка: full — рамка + «від …»; noname — рамка без шапки; none — тільки сам контент
    const frame = ['full', 'noname', 'none'].includes(item.frame) ? item.frame : 'full';
    card.classList.add('frame-' + frame);
    // колір модера: плашка «від кого» і рамка його кольором, текст — темний чи світлий залежно від яскравості
    const who = item.by && /^#[0-9a-f]{6}$/i.test(item.by.color || '') ? item.by.color : '';
    if (who) {
      const n = parseInt(who.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      card.classList.add('has-who');
      card.style.setProperty('--who', who);
      card.style.setProperty('--who-ink', lum > 0.6 ? '#1c1300' : '#fff');
      card.style.setProperty('--who-glow', `rgba(${r},${g},${b},.35)`);
      card.style.setProperty('--who2', `rgb(${Math.round(r * .7)},${Math.round(g * .7)},${Math.round(b * .7)})`);
    }
    if (frame === 'full') {
      const head = el('div', 'md-head');
      if (item.by && item.by.avatar) { const a = el('img'); a.src = item.by.avatar; a.onerror = () => a.remove(); head.appendChild(a); }
      if (card.classList.contains('st-vysh')) head.appendChild(el('span', 'sf'));
      const SS = { winter: '❄️', xmas: '⭐', bday: '🎂', ind: '💙💛', spring: '🌸', summer: '☀️', autumn: '🍂', halloween: '🎃', valentine: '💘', easter: '🥚', vysh: '🪡' }[look.season];
      if (SS) head.appendChild(el('span', 'ss', SS));
      head.appendChild(el('span', null, 'від'));
      head.appendChild(el('span', 'who', (item.by && (item.by.name || item.by.login)) || 'модер'));
      const rk = item.by && item.by.rank;
      if (rk && rk.i) { const b = el('span', 'md-rank', rk.i); b.title = rk.n || ''; if (rk.c) b.style.setProperty('--rk', rk.c); head.appendChild(b); }
      head.appendChild(el('span', 'tag', TAGS[item.type] || ''));
      card.appendChild(head);
    }

    const body = el('div', 'md-body');
    card.appendChild(body);
    const vol = item.volume == null ? 1 : item.volume / 100;

    // ── картинка ──
    if (item.type === 'image' || item.type === 'gif') {
      const img = el('img', 'md-media'); img.alt = ''; body.appendChild(img);
      // PNG/WebP/GIF з прозорістю — без темної підкладки й рамки, щоб прозорий фон так і лишався прозорим.
      // Поки не з'ясували, картку не показуємо (щоб не блимала темна рамка), але не довше 2,5 с.
      const known = alphaCache.get(item.src);
      if (known === true) card.classList.add('alpha');
      else if (known === undefined) {
        card.classList.add('md-wait');
        const done = a => { if (a) card.classList.add('alpha'); card.classList.remove('md-wait'); };
        const t = setTimeout(() => done(false), 2500);
        detectAlpha(img, item.src).then(a => { clearTimeout(t); done(a); });
      }
      img.src = item.src;
    }

    // ── відео ──
    // embed-плеєр лише коли немає прямого файлу (Twitch-кліп з direct грає як звичайне відео)
    else if (item.type === 'video' && item.embed && !item.direct && reuse) slot(body);
    else if (item.type === 'video' && item.embed && !item.direct) {
      const e = item.embed;
      const box = el('div', 'md-embed' + (e.kind === 'tiktok' ? ' vertical' : ''));
      body.appendChild(box); mediaNode = box;
      if (e.kind === 'youtube' && !preview) {
        const inner = el('div'); box.appendChild(inner);
        loadYT().then(YT => {
          if (!inner.isConnected) return;
          const pl = new YT.Player(inner, {
            width: '100%', height: '100%', videoId: e.id,
            playerVars: { autoplay: 1, start: e.start || 0, ...(e.end ? { end: e.end } : {}), controls: 0, rel: 0, modestbranding: 1, playsinline: 1 },
            events: {
              onReady: ev => {
                if (item.muted) ev.target.mute(); else ev.target.setVolume(Math.round(vol * 100)); ev.target.playVideo(); ytEndWatch(ev.target, e.end, fireEnded);
                if (bar && !(item.duration > 0)) {
                  const iv = setInterval(() => { try { const d = ev.target.getDuration(); if (d) setBar(fragFrac(ev.target.getCurrentTime(), d, e.start, e.end)); } catch {} }, 250);
                  cleanups.push(() => clearInterval(iv));
                }
              },
              onStateChange: ev => { if (ev.data === YT.PlayerState.ENDED) fireEnded(); },
              onError: () => fireEnded(),
            },
          });
          cleanups.push(() => { try { pl.destroy(); } catch {} });
        });
      } else {
        const f = el('iframe'); f.allow = 'autoplay; encrypted-media; fullscreen'; sandbox(f); f.src = embedSrc(e, item, preview);
        box.appendChild(f);
      }
    }
    else if (item.type === 'video' && reuse) slot(body);
    else if (item.type === 'video') {
      const v = (!preview && adopt(item.src, 'VIDEO')) || el('video'); v.className = 'md-media'; mediaNode = v;
      v.playsInline = true; v.autoplay = true; if (v.getAttribute('src') !== item.src) v.src = item.src; applySink(v);
      v.volume = vol; v.muted = preview || !!item.muted;
      if (preview) { v.loop = true; v.controls = true; }
      v.addEventListener('loadedmetadata', () => { if (item.start) v.currentTime = Math.min(item.start, v.duration || item.start); });
      fragStop(v, item, preview, fireEnded);
      v.addEventListener('timeupdate', () => { if (v.duration) setBar(fragFrac(v.currentTime, v.duration, item.start, item.end)); });
      v.addEventListener('ended', fireEnded);
      v.addEventListener('error', fireEnded);
      body.appendChild(v);
      v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
      cleanups.push(() => { v.pause(); v.removeAttribute('src'); v.load(); });
    }

    // ── аудіо ──
    else if (item.type === 'audio') {
      const wrap = el('div', 'md-audio' + (preview ? ' paused' : ''));
      const disc = el('div', 'disc');
      if (item.embed && item.embed.kind === 'youtube') disc.style.backgroundImage = `url(https://i.ytimg.com/vi/${item.embed.id}/hqdefault.jpg)`;
      wrap.appendChild(disc);
      const meta = el('div', 'meta');
      meta.appendChild(el('div', 'eyebrow', 'Зараз грає'));
      meta.appendChild(el('div', 'atitle', item.title || 'Аудіо'));
      if (item.artist) meta.appendChild(el('div', 'artist', item.artist));
      const eq = el('div', 'eq'); for (let i = 0; i < 14; i++) { const b = el('i'); b.style.animationDelay = (-i * 0.13) + 's'; eq.appendChild(b); } meta.appendChild(eq);
      const tbar = el('div', 'time'); const tfill = el('b'); tbar.appendChild(tfill); meta.appendChild(tbar);
      wrap.appendChild(meta);
      body.appendChild(wrap);
      const setPlaying = on => wrap.classList.toggle('paused', !on);

      if (item.embed && item.embed.kind === 'youtube') {
        if (preview && reuse) slot(meta);
        else if (preview) {
          const f = el('iframe'); f.allow = 'autoplay'; sandbox(f); mediaNode = f; f.style.cssText = 'width:100%;height:120px;border:0;margin-top:14px;border-radius:10px';
          f.src = `https://www.youtube.com/embed/${item.embed.id}?start=${item.embed.start || 0}${item.embed.end ? '&end=' + item.embed.end : ''}&controls=1&rel=0`;
          meta.appendChild(f);
        } else {
          const hidden = el('div', 'md-hidden-player'); const inner = el('div'); hidden.appendChild(inner); card.appendChild(hidden);
          loadYT().then(YT => {
            if (!inner.isConnected) return;
            let iv;
            const pl = new YT.Player(inner, {
              width: 200, height: 200, videoId: item.embed.id,
              playerVars: { autoplay: 1, start: item.embed.start || 0, ...(item.embed.end ? { end: item.embed.end } : {}), controls: 0 },
              events: {
                onReady: ev => { if (item.muted) ev.target.mute(); else ev.target.setVolume(Math.round(vol * 100)); ev.target.playVideo(); ytEndWatch(ev.target, item.embed.end, () => { setPlaying(false); fireEnded(); }); },
                onStateChange: ev => {
                  setPlaying(ev.data === YT.PlayerState.PLAYING);
                  if (ev.data === YT.PlayerState.ENDED) fireEnded();
                },
                onError: () => fireEnded(),
              },
            });
            iv = setInterval(() => { try { const d = pl.getDuration(); if (d) tfill.style.transform = `scaleX(${fragFrac(pl.getCurrentTime(), d, item.embed.start, item.embed.end)})`; } catch {} }, 500);
            cleanups.push(() => { clearInterval(iv); try { pl.destroy(); } catch {} });
          });
        }
      } else if (preview && reuse) slot(meta);
      else {
        const a = (!preview && adopt(item.src, 'AUDIO')) || el('audio'); if (a.getAttribute('src') !== item.src) a.src = item.src; applySink(a); if (preview) mediaNode = a; a.volume = vol; a.muted = !!item.muted && !preview;
        a.addEventListener('loadedmetadata', () => { if (item.start) a.currentTime = Math.min(item.start, a.duration || item.start); });
        a.addEventListener('timeupdate', () => { if (a.duration) tfill.style.transform = `scaleX(${fragFrac(a.currentTime, a.duration, item.start, item.end)})`; });
        fragStop(a, item, preview, () => { setPlaying(false); fireEnded(); });
        a.addEventListener('play', () => setPlaying(true));
        a.addEventListener('pause', () => setPlaying(false));
        a.addEventListener('ended', () => { setPlaying(false); fireEnded(); });
        a.addEventListener('error', fireEnded);
        if (preview) { a.controls = true; meta.appendChild(a); }
        else { a.autoplay = true; card.appendChild(a); a.play().catch(() => {}); }
        cleanups.push(() => { a.pause(); a.removeAttribute('src'); a.load(); });
      }
    }

    // ── текст ──
    else if (item.type === 'text') {
      const t = el('div', 'md-text');
      if (item.title) t.appendChild(el('h2', null, item.title));
      t.appendChild(document.createTextNode(item.text || ''));
      body.appendChild(t);
      requestAnimationFrame(() => {
        if (!t.isConnected) return;
        const cs = getComputedStyle(card);
        let fs = parseFloat(cs.getPropertyValue('--fs')) || 38;
        const limit = parseFloat(cs.maxHeight) - 140;
        let guard = 12;
        while (t.scrollHeight > limit && fs > 16 && guard--) { fs = Math.max(16, Math.floor(fs * .85)); t.style.fontSize = fs + 'px'; }
      });
    }

    // ── стаття ──
    else if (item.type === 'article' && item.shot) {
      // сторінка «як є»: знімок у рамці браузера, що плавно гортається вниз
      const a = el('div', 'md-page');
      const bar = el('div', 'md-page-bar');
      bar.appendChild(el('span', 'dots'));
      let host = item.site || ''; try { host = new URL(item.url).hostname.replace(/^www\./, ''); } catch {}
      bar.appendChild(el('span', 'addr', '🔒 ' + host));
      if (item.title) bar.appendChild(el('span', 'ttl', item.title));
      const view = el('div', 'md-page-view');
      const img = el('img'); img.alt = ''; img.decoding = 'async';
      if (item.shotW && item.shotH) view.style.setProperty('--ratio', item.shotH / item.shotW);
      view.appendChild(img); a.append(bar, view); body.appendChild(a);
      let anim = null;
      const start = () => {
        const dist = img.offsetHeight - view.clientHeight;
        if (dist <= 4) return;
        // спокійно, як людина гортає: ~90 px/с; довгі сторінки просто не догортаються до кінця
        const hold = 2000, scroll = Math.max(1500, dist / 90 * 1000), total = hold * 2 + scroll;
        const kf = [{ transform: 'translateY(0)', offset: 0 }, { transform: 'translateY(0)', offset: hold / total, easing: 'cubic-bezier(.3,0,.7,1)' },
          { transform: `translateY(${-dist}px)`, offset: (hold + scroll) / total }, { transform: `translateY(${-dist}px)`, offset: 1 }];
        anim = img.animate(kf, { duration: total, easing: 'linear', fill: 'forwards', iterations: preview ? Infinity : 1, direction: preview ? 'alternate' : 'normal' });
        if (!preview && item.shownAt) anim.currentTime = Math.min(total, Math.max(0, Date.now() - item.shownAt));
      };
      img.onload = () => requestAnimationFrame(() => requestAnimationFrame(start));
      img.src = item.shot;
      cleanups.push(() => { if (anim) anim.cancel(); });
    }

    else if (item.type === 'article') {
      const a = el('div', 'md-article');
      if (item.image) { const c = el('img', 'cover'); c.src = item.image; c.onerror = () => c.remove(); a.appendChild(c); }
      const info = el('div', 'info');
      info.appendChild(el('div', 'site', '🔗 ' + (item.site || '')));
      info.appendChild(el('div', 'title', item.title || item.url || ''));
      if (item.description) info.appendChild(el('div', 'desc', item.description));
      a.appendChild(info);
      body.appendChild(a);
    }

    if (card.classList.contains('st-vysh')) card.appendChild(el('div', 'md-sew'));
    if (look.season && frame0 !== 'none') { const sl = seasonLayer(look.season); if (sl) card.appendChild(sl); }
    const qu = !item.noQr && opts.qr !== false ? qrLink(item) : '';
    if (qu) {
      const q = el('div', 'md-qr'), im = el('img'); im.alt = ''; im.src = '/qr.svg?u=' + encodeURIComponent(qu);
      q.append(im, el('span', '', '📱 відкрити'));
      body.appendChild(q);
    }
    if (item.note) card.appendChild(el('div', 'md-note', item.note));

    if (bar && item.duration > 0) {
      const total = item.duration * 1000;
      const left = preview ? total : Math.max(0, total - (Date.now() - (item.shownAt || Date.now())));
      bar.animate([{ transform: `scaleX(${left / total})` }, { transform: 'scaleX(0)' }],
        { duration: left, easing: 'linear', fill: 'forwards', iterations: preview ? Infinity : 1 });
      card.appendChild(bar);
    } else if (bar && item.type === 'video' && (!item.embed || item.direct || (item.embed.kind === 'youtube' && !preview))) {
      // прогрес з'являється, щойно плеєр скаже, скільки триває відео
      bar.classList.add('prog'); bar.style.transform = 'scaleX(1)';
      card.appendChild(bar);
    }

    stage.appendChild(anchor || card);
    if (reuse && placeholder) {
      const node = reuse.mediaNode;
      // moveBefore зберігає стан iframe/відео (Chrome 133+); інакше — звичайне перенесення
      if (placeholder.parentNode.moveBefore) { try { placeholder.parentNode.moveBefore(node, placeholder); } catch { placeholder.parentNode.insertBefore(node, placeholder); } }
      else placeholder.parentNode.insertBefore(node, placeholder);
      placeholder.remove();
      mediaNode = node;
      if (node.tagName === 'VIDEO' && node.paused) node.play().catch(() => {});
      cleanups.push(...reuse._cleanups); reuse._cleanups.length = 0;
    } else if (opts.reuse && opts.reuse !== reuse) opts.reuse.destroy();
    olds.forEach(o => o.remove());
    if (card.classList.contains('fx-bloom')) {
      card.addEventListener('animationend', e => { if (e.animationName === 'mdBloom') card.classList.add('bloomed'); });
      if (!preview) setTimeout(() => burst(stage, card, 'petal', 16), 140);
    }
    const zones = item.zones || opts.zones;
    if (zones && zones.length) {
      const fit = avoider(stage, card, anchor, item, pos, zones);
      fit();
      if (window.ResizeObserver) { const ro = new ResizeObserver(() => fit()); ro.observe(card); cleanups.push(() => ro.disconnect()); }
    }
    // 🗣 озвучка тексту: грає трохи після появи картки (після звуку сповіщення)
    if (item.tts && item.tts.src && !preview && !item.muted) {
      const voice = new Audio(item.tts.src); applySink(voice);
      const t = setTimeout(() => voice.play().catch(() => {}), item.notify ? 650 : 250);
      cleanups.push(() => { clearTimeout(t); try { voice.pause(); voice.src = ''; } catch {} });
    }
    return {
      el: card, root: anchor || card, mediaKey: mk, mediaNode, _cleanups: cleanups,
      destroy(animated) {
        cleanups.forEach(f => { try { f(); } catch {} });
        const root = anchor || card;
        if (animated && card.classList.contains('st-vysh')) { card.classList.remove('bloomed'); if (!preview) burst(stage, card, 'seed', 18); }
        if (animated) { card.classList.add('out'); setTimeout(() => root.remove(), 500); }
        else root.remove();
      },
    };
  }

  function mediaKeyOf(item) {
    if (item.type === 'video') return JSON.stringify(['v', item.src || '', item.embed || '', item.start || 0, !!item.muted]);
    if (item.type === 'audio') return JSON.stringify(['a', item.src || '', item.embed || '', item.start || 0]);
    return '';
  }

  // ═════ Пристрій виводу звуку (для вікна «тільки для стрімера»: навушники замість того, що йде на стрім) ═════
  let sinkId = '';
  function applySink(m) { if (sinkId && m.setSinkId) m.setSinkId(sinkId).catch(() => {}); }
  function setSink(id) {
    sinkId = id || '';
    if (actx && actx.setSinkId) actx.setSinkId(sinkId).catch(() => {});
    document.querySelectorAll('audio, video').forEach(applySink);
  }

  // ═════ Звук сповіщення (синтез WebAudio — без файлів) ═════
  let actx = null;
  function ctx() {
    if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); if (sinkId && actx.setSinkId) actx.setSinkId(sinkId).catch(() => {}); }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  function tone(c, out, { f, t = 0, d = .6, type = 'sine', g = .5, slide = 0 }) {
    const o = c.createOscillator(), a = c.createGain(), now = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), now + d);
    a.gain.setValueAtTime(0, now); a.gain.linearRampToValueAtTime(g, now + .008); a.gain.exponentialRampToValueAtTime(.0001, now + d);
    o.connect(a); a.connect(out); o.start(now); o.stop(now + d + .05);
  }
  // 🪕 щипок струни (Карплус — Стронг): справжній «бандурний» тембр, синтезований на льоту
  function pluck(c, out, { f, t = 0, d = 1.6, g = .5, bright = .5 }) {
    const sr = c.sampleRate, n = Math.floor(sr * d), N = Math.max(2, Math.round(sr / f));
    const buf = c.createBuffer(1, n, sr), y = buf.getChannelData(0);
    for (let i = 0; i < N; i++) y[i] = (Math.random() * 2 - 1) * (i < N * bright ? 1 : .35);
    const decay = .996 - Math.min(.01, f / 120000);
    for (let i = N; i < n; i++) y[i] = decay * .5 * (y[i - N] + y[i - N + 1 < i ? i - N + 1 : i - N]);
    const src = c.createBufferSource(), a = c.createGain(), lp = c.createBiquadFilter(), now = c.currentTime + t;
    lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 9);
    a.gain.setValueAtTime(g, now); a.gain.exponentialRampToValueAtTime(.0001, now + d);
    src.buffer = buf; src.connect(lp); lp.connect(a); a.connect(out); src.start(now);
  }
  // 🎶 сопілка: м'який тон з диханням і вібрато
  function flute(c, out, { f, t = 0, d = .5, g = .3 }) {
    const now = c.currentTime + t, o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), v = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2;
    v.frequency.value = 5.6; vg.gain.value = f * .012; v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    const g2 = c.createGain(); g2.gain.value = .12; o2.connect(g2); g2.connect(a); o.connect(a);
    a.gain.setValueAtTime(0, now); a.gain.linearRampToValueAtTime(g, now + .05); a.gain.setValueAtTime(g * .85, now + d * .7); a.gain.exponentialRampToValueAtTime(.0001, now + d);
    // подих на початку ноти
    const nb = c.createBuffer(1, Math.floor(c.sampleRate * .12), c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
    const ns = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
    ns.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2; ng.gain.value = g * .35;
    ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(now);
    a.connect(out); [o, o2, v].forEach(x => { x.start(now); x.stop(now + d + .05); });
  }
  const SOUNDS = {
    // ре мінор, як перебір на бандурі: D — F — A — D
    bandura: (c, o) => { [[293.7, 0], [349.2, .09], [440, .18], [587.3, .3]].forEach(([f, t], i) => pluck(c, o, { f, t, d: 1.8, g: i === 3 ? .55 : .42 })); pluck(c, o, { f: 146.8, t: 0, d: 2.2, g: .3, bright: .3 }); },
    // коротка трель сопілки
    sopilka: (c, o) => { [[880, 0, .13], [987.8, .12, .11], [880, .22, .11], [1174.7, .33, .5]].forEach(([f, t, d]) => flute(c, o, { f, t, d, g: .32 })); },
    chime: (c, o) => { tone(c, o, { f: 1318.5, d: .9, g: .45 }); tone(c, o, { f: 1975.5, t: .12, d: 1.1, g: .35 }); tone(c, o, { f: 2637, t: .12, d: .6, g: .08 }); },
    ping:  (c, o) => { tone(c, o, { f: 1760, d: .5, type: 'triangle', g: .55 }); tone(c, o, { f: 3520, d: .25, g: .08 }); },
    pop:   (c, o) => { tone(c, o, { f: 900, d: .18, g: .6, slide: .35 }); tone(c, o, { f: 1400, t: .1, d: .16, g: .45, slide: .4 }); },
    harp:  (c, o) => { [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone(c, o, { f, t: i * .07, d: 1.2, type: 'triangle', g: .3 })); },
    bell:  (c, o) => { [[880, .5], [1760 * 1.003, .22], [2640 * .997, .12], [3520, .06]].forEach(([f, g]) => tone(c, o, { f, d: 1.8, g })); },
    alert: (c, o) => { [0, .16, .32].forEach(t => tone(c, o, { f: 1046.5, t, d: .14, type: 'square', g: .12 })); tone(c, o, { f: 1568, t: .48, d: .5, type: 'triangle', g: .35 }); },
  };
  function chime(name, volume) {
    const c = ctx(); if (!c || !SOUNDS[name]) return false;
    const out = c.createGain(); out.gain.value = Math.max(0, Math.min(1, (volume == null ? 70 : volume) / 100));
    out.connect(c.destination);
    SOUNDS[name](c, out);
    return c.state === 'running';
  }

  window.MDRender = { render, seasonLayer, prefetch, TAGS, chime, setSink, unlockAudio: ctx, SOUND_NAMES: Object.keys(SOUNDS) };
})();
