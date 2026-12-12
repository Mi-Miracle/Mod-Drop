// 🐣 Тамагочі каналу на оверлеї: картка зі шкалами ситості, настрою й сну поруч із маскотом-соняшником.
// MDPet.create(parent, { mascot: () => обʼєкт маскота або null }) → { set, event, hide }
(() => {
  const CSS = `
  .pt { position: absolute; bottom: 30px; width: 268px; z-index: 59; pointer-events: none; color: #fff;
    font-family: "Manrope", "Segoe UI", system-ui, sans-serif; transition: transform .55s cubic-bezier(.25,1.3,.5,1), opacity .4s; }
  .pt.hid { opacity: 0; transform: translateY(40px) scale(.92); }
  .pt-bg { position: relative; overflow: hidden; padding: 16px 16px 12px; border-radius: 20px;
    background: linear-gradient(180deg, rgba(30,20,12,.9), rgba(18,12,8,.94)); box-shadow: 0 14px 40px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,197,49,.18); }
  .pt-bg::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 6px;
    background: repeating-linear-gradient(90deg, #c8172b 0 7px, transparent 7px 10px, #ffc531 10px 17px, transparent 17px 20px); }
  .pt-h { display: flex; align-items: center; gap: 7px; font-weight: 900; font-size: 18px; margin: 2px 0 9px; }
  .pt-h .f { margin-left: auto; font-size: 26px; line-height: 1; transition: transform .3s; }
  .pt-h .f.pop { animation: ptPop .5s ease; } @keyframes ptPop { 40% { transform: scale(1.45) rotate(-8deg); } }
  .pt-r { display: grid; grid-template-columns: 26px 1fr 40px; align-items: center; gap: 7px; margin: 5px 0; font-size: 18px; }
  .pt-r b { font-size: 13px; font-weight: 900; text-align: right; font-variant-numeric: tabular-nums; opacity: .92; }
  .pt-bar { position: relative; height: 14px; border-radius: 8px; background: rgba(255,255,255,.1); overflow: hidden;
    box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.08); }
  .pt-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 8px; transition: width 1.1s cubic-bezier(.3,1.2,.5,1); }
  .pt-bar i::after { content: ''; position: absolute; inset: 3px 6px auto 6px; height: 3px; border-radius: 2px; background: repeating-linear-gradient(90deg, rgba(255,255,255,.55) 0 5px, transparent 5px 9px); }
  .pt-food i { background: linear-gradient(90deg, #e98d12, #ffc531); } .pt-fun i { background: linear-gradient(90deg, #e2456b, #ff8fb0); } .pt-rest i { background: linear-gradient(90deg, #3d6fe0, #8ab8ff); }
  .pt-r.low .pt-bar { animation: ptLow 1.1s ease-in-out infinite; } @keyframes ptLow { 50% { box-shadow: inset 0 0 0 2px #ff4b4b, 0 0 12px rgba(255,75,75,.6); } }
  .pt-r.up .pt-bar { animation: ptUp .9s ease; } @keyframes ptUp { 40% { box-shadow: inset 0 0 0 2px #9be36b, 0 0 14px rgba(155,227,107,.7); } }
  .pt-say { margin-top: 8px; min-height: 0; font-size: 14.5px; font-weight: 800; line-height: 1.3; color: #ffe9a8; overflow: hidden; max-height: 0; opacity: 0; transition: max-height .35s, opacity .35s; }
  .pt-say.on { max-height: 80px; opacity: 1; }
  .pt-say small { display: block; font-size: 12px; font-weight: 800; opacity: .8; }
  .pt-cmd { margin-top: 8px; display: flex; flex-wrap: wrap; justify-content: center; gap: 3px 8px; font-size: 12px; font-weight: 800; color: #d8c9a8; }
  .pt-cmd code { font: inherit; color: #ffc531; white-space: nowrap; }
  .pt.sulk .pt-bg { box-shadow: 0 14px 40px rgba(0,0,0,.5), inset 0 0 0 2px rgba(120,160,255,.35); }
  .pt-sad { display: none; text-align: center; font-size: 15px; font-weight: 900; margin: 2px 0 6px; color: #bcd0ff; }
  .pt.sulk .pt-sad { display: block; } .pt.sulk .pt-h .f { animation: ptCry 1.6s ease-in-out infinite; } @keyframes ptCry { 50% { transform: translateY(3px); } }
  .pt-fly { position: absolute; font-size: 34px; z-index: 61; pointer-events: none; animation: ptFly 1.5s cubic-bezier(.3,.7,.4,1) forwards; }
  @keyframes ptFly { 0% { transform: translate(0, 0) scale(.6); opacity: 0; } 15% { opacity: 1; transform: translate(0, -20px) scale(1.2); } 100% { transform: translate(var(--dx), var(--dy)) scale(.5); opacity: 0; } }
  .pt-zz { position: absolute; right: 18px; top: 14px; font-size: 18px; font-weight: 900; color: #8ab8ff; opacity: 0; }
  .pt.nap .pt-zz { opacity: 1; animation: ptZ 2s ease-in-out infinite; } @keyframes ptZ { 50% { transform: translate(4px, -6px); opacity: .5; } }
  .pt.nap .pt-h .f { opacity: 0; }
  .pt-poops { position: absolute; bottom: 22px; z-index: 58; pointer-events: none; display: flex; gap: 6px; font-size: 34px; }
  .pt-poops span { animation: ptPoop .6s cubic-bezier(.3,1.6,.5,1); filter: drop-shadow(0 3px 4px rgba(0,0,0,.4)); }
  .pt-poops span.flies::after { content: '〰'; position: absolute; margin: -18px 0 0 -26px; font-size: 16px; color: #7a5a2a; opacity: .7; animation: ptStink 1.4s ease-in-out infinite; }
  @keyframes ptPoop { 0% { transform: translateY(-60px) scale(.4); opacity: 0; } 100% { transform: none; opacity: 1; } }
  @keyframes ptStink { 50% { transform: translate(4px, -8px); opacity: .2; } }
  .pt-puff { position: absolute; z-index: 61; pointer-events: none; font-size: 30px; animation: ptPuff .9s ease-out forwards; }
  @keyframes ptPuff { 0% { transform: scale(.4); opacity: 1; } 100% { transform: translateY(-50px) scale(1.6); opacity: 0; } }
  .pt-fx { position: absolute; z-index: 61; pointer-events: none; font-size: 30px; animation: ptRise 1.6s ease-out forwards; }
  @keyframes ptRise { 0% { transform: translate(0, 0) scale(.5); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(var(--dx), -140px) scale(1.2); opacity: 0; } }
  .pt-drop { position: absolute; z-index: 61; pointer-events: none; font-size: 22px; animation: ptDrop 1.1s ease-in forwards; }
  @keyframes ptDrop { 0% { transform: translateY(-120px); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(40px); opacity: 0; } }
  .pt-dirt { margin-top: 6px; font-size: 13px; font-weight: 800; color: #e9c79a; display: none; } .pt.dirty .pt-dirt { display: block; }
  .md-lite .pt-bg { box-shadow: inset 0 0 0 2px rgba(255,197,49,.18); } .md-lite .pt-fly { display: none; }`;
  const SIZES = { s: 150, m: 210, l: 290 };
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };

  function create(parent, opts = {}) {
    style();
    const el = document.createElement('div'); el.className = 'pt hid';
    el.innerHTML = `<div class="pt-bg"><div class="pt-zz">z z</div>
      <div class="pt-h">🌻 Соняшник <span class="f">🙂</span></div>
      <div class="pt-sad">🥺 Образився й сховався…</div>
      <div class="pt-r pt-food" title="Ситість"><span>🍯</span><div class="pt-bar"><i></i></div><b></b></div>
      <div class="pt-r pt-fun" title="Настрій"><span>⚽</span><div class="pt-bar"><i></i></div><b></b></div>
      <div class="pt-r pt-rest" title="Сон"><span>🌙</span><div class="pt-bar"><i></i></div><b></b></div>
      <div class="pt-dirt"></div>
      <div class="pt-say"></div>
      <div class="pt-cmd"><code>🍯 !нагодувати</code><code>⚽ !погратись</code><code>🌙 !колискова</code><code>🧹 !прибрати</code><code>💖 !погладити</code><code>💧 !полити</code></div></div>`;
    parent.appendChild(el);
    const poops = document.createElement('div'); poops.className = 'pt-poops'; parent.appendChild(poops);
    let st = null, showT = 0, sayT = 0, peekUntil = 0;
    const mascot = () => (opts.mascot ? opts.mascot() : null);

    function place() {
      if (!st) return;
      const w = SIZES[st.size] || SIZES.m, side = st.corner === 'br' ? 'right' : 'left';
      // поруч із маскотом; якщо маскота не видно (вимкнено чи образився) — у самому кутку
      const off = st.mascot && !st.sulk ? 34 + w + 6 : 34;
      el.style.left = el.style.right = '';
      el.style[side] = off + 'px';
      // купки — біля ніг маскота (або в кутку, якщо маскота не видно)
      poops.style.left = poops.style.right = '';
      poops.style[side] = (st.mascot && !st.sulk ? 34 + w * .62 : 40) + 'px';
    }
    function drawPoops() {
      const n = st && st.enabled && st.show !== 'off' ? (st.poop || 0) : 0;
      while (poops.children.length > n) poops.lastChild.remove();
      while (poops.children.length < n) { const sp = document.createElement('span'); sp.textContent = '💩'; poops.appendChild(sp); }
      [...poops.children].forEach((c, i) => c.classList.toggle('flies', i === 0 && n >= 2));
      el.classList.toggle('dirty', n > 0);
      el.querySelector('.pt-dirt').textContent = n ? `💩×${n} — ${n >= 2 ? 'фу-у, приберіть!' : 'треба прибрати'}` : '';
    }
    // ефекти над маскотом: серця, краплі, іскри
    function fx(kind) {
      if (!st) return;
      const w = SIZES[st.size] || SIZES.m, right = st.corner === 'br', base = st.mascot && !st.sulk ? 34 + w * .3 : 90;
      const put = (cls, txt, x, y, extra = {}) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; d.style.bottom = y + 'px'; d.style[right ? 'right' : 'left'] = x + 'px'; for (const [k, v] of Object.entries(extra)) d.style.setProperty(k, v); parent.appendChild(d); setTimeout(() => d.remove(), 1800); };
      if (kind === 'pet') for (let i = 0; i < 6; i++) setTimeout(() => put('pt-fx', ['💖', '💛', '💕'][i % 3], base + Math.random() * w * .6, w * .7, { '--dx': (Math.random() * 60 - 30) + 'px' }), i * 120);
      if (kind === 'water') for (let i = 0; i < 9; i++) setTimeout(() => put('pt-drop', '💧', base + Math.random() * w * .7, w * .9), i * 90);
      if (kind === 'clean') { const p = poops.lastChild; const x = p ? p.getBoundingClientRect() : null; put('pt-puff', '✨', base + w * .4, 30); put('pt-fx', '🧹', base + w * .45, 40, { '--dx': '0px' }); }
    }
    function bars(prev) {
      for (const k of ['food', 'fun', 'rest']) {
        const r = el.querySelector('.pt-' + k), v = Math.max(0, Math.min(100, st[k]));
        r.querySelector('i').style.width = v + '%';
        r.querySelector('b').textContent = Math.round(v) + '%';
        r.classList.toggle('low', v < 25);
        if (prev && st[k] > prev[k] + 3) { r.classList.remove('up'); void r.offsetWidth; r.classList.add('up'); }
      }
      el.querySelector('.f').textContent = st.mood ? st.mood.face : '🙂';
      el.classList.toggle('sulk', !!st.sulk);
      el.classList.toggle('nap', !!st.nap);
    }
    function visible() {
      if (!st || !st.enabled || st.show === 'off') return false;
      if (st.show === 'always' || st.sulk) return true;
      return Date.now() < peekUntil;
    }
    function refresh() { el.classList.toggle('hid', !visible()); }
    function peek(ms = 9000) {
      peekUntil = Math.max(peekUntil, Date.now() + ms);
      refresh(); clearTimeout(showT); showT = setTimeout(refresh, ms + 50);
    }
    function set(d) {
      const prev = st; st = d; if (!st) return refresh();
      place(); bars(prev); refresh(); drawPoops();
    }
    function line(text, from, color) {
      const s = el.querySelector('.pt-say');
      s.innerHTML = ''; if (from) { const sm = document.createElement('small'); sm.textContent = from; if (color) sm.style.color = color; s.appendChild(sm); }
      s.appendChild(document.createTextNode(text));
      s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), 5500);
    }
    // іконка летить від картки до маскота
    function fly(icon) {
      if (!icon || !st) return;
      const f = document.createElement('div'); f.className = 'pt-fly'; f.textContent = icon;
      const right = st.corner === 'br', w = SIZES[st.size] || SIZES.m, toMascot = st.mascot && !st.sulk;
      f.style.bottom = '150px';
      f.style[right ? 'right' : 'left'] = (toMascot ? 34 + w + 40 : 140) + 'px';
      f.style.setProperty('--dx', (toMascot ? (right ? 1 : -1) * (w * .55 + 30) : 0) + 'px');
      f.style.setProperty('--dy', (toMascot ? -w * .55 : -120) + 'px');
      parent.appendChild(f); setTimeout(() => f.remove(), 1600);
    }
    function event(e) {
      if (!st || !st.enabled) return;
      const m = mascot(), mOn = m && st.mascot && !st.sulk;
      if (e.kind === 'clean' || e.kind === 'pet' || e.kind === 'water') {
        fx(e.kind);
        if (typeof e.poop === 'number' && st) { st.poop = e.poop; drawPoops(); }
        if (mOn) { setTimeout(() => m.react('cheer', 1600), 400); setTimeout(() => m.say(`${e.icon} ${e.line}`, { ms: 3000 }), 700); }
        line(`${e.icon} ${e.line}`, e.name || '', e.color);
        peek();
      } else if (e.kind === 'poop') {
        if (st) { st.poop = Math.min(3, (st.poop || 0) + 1); drawPoops(); }
        if (mOn) m.say(e.line, { ms: 3500 });
        line(e.line); peek(12000);
      } else if (e.kind === 'feed' || e.kind === 'play' || e.kind === 'sleep') {
        fly(e.icon);
        const fx = el.querySelector('.f'); fx.classList.remove('pop'); void fx.offsetWidth; fx.classList.add('pop');
        if (mOn) {
          if (e.kind === 'play' && e.act) setTimeout(() => m.act(e.act), 700);
          else if (e.kind === 'feed') setTimeout(() => m.react('cheer', 1800), 900);
          if (e.kind !== 'sleep') setTimeout(() => m.say(`${e.icon} ${e.line}`, { ms: 3200 }), 900);
        }
        line(`${e.icon} ${e.kind === 'sleep' ? 'Колискова… ' + e.line : e.item ? e.item[0].toUpperCase() + e.item.slice(1) + '! ' + e.line : e.line}`, e.name ? e.name : '', e.color);
        peek();
      } else if (e.kind === 'need' || e.kind === 'no' || e.kind === 'wake' || e.kind === 'show') {
        if (mOn && e.kind !== 'show') m.say(e.line, { ms: 3500 }); else if (mOn) m.react('wave');
        line(e.line, e.kind === 'no' ? e.name : '', e.color);
        peek(e.kind === 'need' ? 12000 : 8000);
      } else if (e.kind === 'sulk') { line(e.line); peek(); }
      else if (e.kind === 'back') { line(e.line); peek(10000); setTimeout(() => { const mm = mascot(); if (mm) { mm.react('cheer', 2600); mm.say('Я повернувся! 💛', { ms: 3000 }); } }, 900); }
    }
    function hide() { peekUntil = 0; el.classList.add('hid'); poops.innerHTML = ''; }
    return { set, event, hide, el };
  }
  window.MDPet = { create };
})();
