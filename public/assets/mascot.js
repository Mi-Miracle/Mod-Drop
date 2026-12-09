/* Mod Drop — маскот-соняшник 🌻
   Живе в кутку оверлею: гойдається, кліпає, радіє новим дропам, засинає, коли прийом вимкнено,
   і може щось сказати (бульбашка + голос). Один і той самий код — на оверлеї і в передпоказі панелі.
   MDMascot.create(parent, { corner: 'bl'|'br', size: 's'|'m'|'l' }) → { set, say, react, sleep, destroy } */
(() => {
  const SIZES = { s: 150, m: 210, l: 290 };
  const CSS = `
  .mdm { position: absolute; bottom: 0; z-index: 60; pointer-events: none; transition: transform .6s cubic-bezier(.3,1.4,.5,1), opacity .4s; }
  .mdm.bl { left: 34px; } .mdm.br { right: 34px; }
  .mdm.br .mdm-flip { transform: scaleX(-1); }
  .mdm.off { transform: translateY(115%); opacity: 0; }
  .mdm svg { display: block; width: 100%; height: auto; overflow: visible; filter: drop-shadow(0 10px 18px rgba(0,0,0,.45)); }
  .mdm-body { transform-origin: 50% 100%; animation: mdm-sway 4.5s ease-in-out infinite; }
  .mdm-head { transform-box: view-box; transform-origin: 100px 92px; animation: mdm-nod 3.2s ease-in-out infinite; }
  .mdm-petals { transform-box: view-box; transform-origin: 100px 92px; animation: mdm-spin 24s linear infinite; }
  .mdm-eye { transform-box: fill-box; transform-origin: 50% 50%; animation: mdm-blink 5s infinite; }
  .mdm-armL { transform-box: view-box; transform-origin: 97px 202px; animation: mdm-armL 3.5s ease-in-out infinite; }
  .mdm-armR { transform-box: view-box; transform-origin: 102px 192px; animation: mdm-armR 3.8s ease-in-out infinite; }
  .mdm-mouthO { opacity: 0; }
  .mdm.talk .mdm-mouth { opacity: 0; } .mdm.talk .mdm-mouthO { opacity: 1; animation: mdm-talk .22s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 0; }
  .mdm.jump .mdm-body { animation: mdm-jump .9s cubic-bezier(.3,1.6,.5,1) 2, mdm-sway 4.5s ease-in-out infinite; }
  .mdm.wave .mdm-armR { animation: mdm-wave .35s ease-in-out 6 alternate; }
  .mdm.cheer .mdm-armL { animation: mdm-cheerL .3s ease-in-out 6 alternate; } .mdm.cheer .mdm-armR { animation: mdm-cheerR .3s ease-in-out 6 alternate; }
  .mdm.point .mdm-armR { transform: rotate(-40deg); animation: none; }
  .mdm-zzz, .mdm-closed { opacity: 0; transition: opacity .4s; }
  .mdm.sleep .mdm-eye { opacity: 0; animation: none; } .mdm.sleep .mdm-closed { opacity: 1; }
  .mdm.sleep .mdm-zzz { opacity: 1; } .mdm.sleep .mdm-body { animation: mdm-breathe 3s ease-in-out infinite; } .mdm.sleep .mdm-head { animation: none; transform: rotate(14deg); }
  .mdm.sleep .mdm-mouth { opacity: .6; }
  .mdm-zzz text { animation: mdm-z 2.4s ease-in-out infinite; } .mdm-zzz text:nth-child(2) { animation-delay: .8s; } .mdm-zzz text:nth-child(3) { animation-delay: 1.6s; }
  .mdm-bubble { position: absolute; bottom: 92%; width: max-content; min-width: 120px; max-width: 460px; padding: 14px 20px; border-radius: 22px; background: #fffdf5; color: #2a1d00;
    font: 800 26px/1.25 "Manrope", "Segoe UI", system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,.35); opacity: 0; transform: translateY(10px) scale(.85); transition: .25s cubic-bezier(.3,1.5,.5,1); white-space: pre-wrap; word-break: break-word; }
  .mdm.bl .mdm-bubble { left: 55%; border-bottom-left-radius: 6px; } .mdm.br .mdm-bubble { right: 55%; border-bottom-right-radius: 6px; }
  .mdm-bubble.on { opacity: 1; transform: none; }
  .mdm-bubble small { display: block; font-size: 17px; font-weight: 700; color: #8a6a12; margin-bottom: 2px; }
  /* ── живі дрібниці: ходить, роззирається, потягується, танцює, ловить метелика ── */
  .mdm-walk { position: relative; transition: transform var(--wt, 2s) linear; }
  .mdm.walking .mdm-body { animation: mdm-hop .42s ease-in-out infinite; }
  .mdm.face-other .mdm-flip { transform: scaleX(-1); } .mdm.br.face-other .mdm-flip { transform: none; }
  .mdm-eyes { transition: transform .35s ease; }
  .mdm.look-l .mdm-eyes { transform: translateX(-5px); } .mdm.look-r .mdm-eyes { transform: translateX(5px); } .mdm.look-u .mdm-eyes { transform: translate(2px, -5px); }
  .mdm.look-l .mdm-head { animation: none; transform: rotate(-9deg); transition: transform .5s; } .mdm.look-r .mdm-head { animation: none; transform: rotate(9deg); transition: transform .5s; }
  .mdm-happy { opacity: 0; transition: opacity .2s; }
  .mdm.happy .mdm-eye { opacity: 0; } .mdm.happy .mdm-happy { opacity: 1; }
  .mdm.stretch .mdm-armL { animation: mdm-cheerL 1s ease-in-out 2 alternate; } .mdm.stretch .mdm-armR { animation: mdm-cheerR 1s ease-in-out 2 alternate; }
  .mdm.stretch .mdm-body { animation: mdm-stretch 2s ease-in-out; }
  .mdm.dance .mdm-body { animation: mdm-dance .5s ease-in-out 8; } .mdm.dance .mdm-armL { animation: mdm-cheerL .25s ease-in-out 16 alternate; } .mdm.dance .mdm-armR { animation: mdm-cheerR .25s ease-in-out 16 alternate .12s; }
  .mdm.spin .mdm-petals { animation-duration: .9s; }
  .mdm.yawn .mdm-mouth { opacity: 0; } .mdm.yawn .mdm-mouthO { opacity: 1; animation: mdm-yawn 2.2s ease-in-out; transform-box: fill-box; transform-origin: 50% 0; }
  .mdm.bask .mdm-head { animation: none; transform: rotate(-8deg) translateY(-4px); transition: transform 1.2s; } .mdm.bask .mdm-petals { filter: brightness(1.25) drop-shadow(0 0 14px #ffd23f); }
  .mdm.peek .mdm-walk { transform: translateX(var(--mx, 0)) translateY(78%) !important; transition: transform .5s ease-in; }
  .mdm.dizzy .mdm-head { animation: mdm-dizzy .6s ease-in-out 5; }
  .mdm.hug .mdm-armL { animation: none; transform: rotate(-38deg); transition: transform .4s; } .mdm.hug .mdm-armR { animation: none; transform: rotate(42deg); transition: transform .4s; }
  .mdm.glow svg { filter: drop-shadow(0 10px 18px rgba(0,0,0,.45)) drop-shadow(0 0 26px rgba(255,210,63,.9)); }
  .mdm-fx { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .mdm-bug { position: absolute; width: 64px; height: 64px; left: 50%; top: 10%; margin: -32px 0 0 -32px; }
  .mdm-bug svg { width: 100%; height: 100%; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  .mdm-bug .wing { transform-box: fill-box; transform-origin: 100% 50%; animation: mdm-flap .14s ease-in-out infinite alternate; }
  .mdm-bug .wing.r { transform-origin: 0 50%; }
  .mdm-heart { position: absolute; left: 50%; top: 8%; font-size: 34px; animation: mdm-heart 1.6s ease-out forwards; }
  @keyframes mdm-hop { 0%,100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-14px) rotate(3deg); } }
  @keyframes mdm-stretch { 0%,100% { transform: scaleY(1); } 40%,60% { transform: scaleY(1.09) scaleX(.96); } }
  @keyframes mdm-dance { 0%,100% { transform: rotate(-9deg) translateY(0); } 25% { transform: rotate(0) translateY(-18px); } 50% { transform: rotate(9deg) translateY(0); } 75% { transform: rotate(0) translateY(-10px); } }
  @keyframes mdm-yawn { 0%,100% { transform: scale(.4); } 30%,70% { transform: scale(1.6, 1.9); } }
  @keyframes mdm-dizzy { 0%,100% { transform: rotate(-10deg); } 50% { transform: rotate(10deg); } }
  @keyframes mdm-flap { from { transform: scaleX(1); } to { transform: scaleX(.25); } }
  @keyframes mdm-heart { 0% { opacity: 0; transform: translate(-50%, 0) scale(.3); } 25% { opacity: 1; transform: translate(-50%, -20px) scale(1.15); } 100% { opacity: 0; transform: translate(-50%, -110px) scale(.9); } }
  @keyframes mdm-sway { 0%,100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }
  @keyframes mdm-nod { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(4deg); } }
  @keyframes mdm-spin { to { transform: rotate(360deg); } }
  @keyframes mdm-blink { 0%,92%,100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
  @keyframes mdm-armL { 0%,100% { transform: rotate(6deg); } 50% { transform: rotate(-6deg); } }
  @keyframes mdm-armR { 0%,100% { transform: rotate(-6deg); } 50% { transform: rotate(8deg); } }
  @keyframes mdm-wave { from { transform: rotate(-10deg); } to { transform: rotate(-55deg); } }
  @keyframes mdm-cheerL { from { transform: rotate(10deg); } to { transform: rotate(45deg); } }
  @keyframes mdm-cheerR { from { transform: rotate(-10deg); } to { transform: rotate(-50deg); } }
  @keyframes mdm-jump { 0% { transform: translateY(0) scaleY(1); } 15% { transform: translateY(0) scaleY(.88); } 45% { transform: translateY(-46px) scaleY(1.05); } 75% { transform: translateY(0) scaleY(.94); } 100% { transform: none; } }
  @keyframes mdm-talk { from { transform: scaleY(.45); } to { transform: scaleY(1); } }
  @keyframes mdm-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(.97); } }
  @keyframes mdm-z { 0% { opacity: 0; transform: translate(0,0); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(22px,-40px); } }`;

  // власний малюнок соняшника: пелюстки, усміхнене личко, стебло з руками-листочками
  function svg() {
    let petals = '';
    for (let i = 0; i < 18; i++) {
      const a = i * 20;
      petals += `<ellipse cx="100" cy="44" rx="13" ry="30" fill="${i % 2 ? '#ffb81c' : '#ffd23f'}" stroke="#e59a00" stroke-width="2" transform="rotate(${a} 100 92)"/>`;
    }
    let seeds = '';
    for (let i = 0; i < 26; i++) { const r = 30 * Math.sqrt(i / 26), t = i * 2.4; seeds += `<circle cx="${(100 + r * Math.cos(t)).toFixed(1)}" cy="${(92 + r * Math.sin(t)).toFixed(1)}" r="2.2" fill="#5a3110" opacity=".55"/>`; }
    return `<svg viewBox="0 0 200 270" xmlns="http://www.w3.org/2000/svg"><g class="mdm-flip" style="transform-origin:100px 135px"><g class="mdm-body">
      <path d="M100 128 C 96 170, 104 210, 99 262" stroke="#3f9c3a" stroke-width="12" fill="none" stroke-linecap="round"/>
      <g class="mdm-armL"><path d="M96 206 C 70 200, 46 210, 26 192 C 50 178, 78 182, 97 198 Z" fill="#4cb944" stroke="#2f7d2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M95 201 C 75 194, 55 194, 36 192" stroke="#2f7d2b" stroke-width="1.6" fill="none"/></g>
      <g class="mdm-armR"><path d="M103 196 C 128 188, 152 196, 174 178 C 150 166, 122 170, 102 188 Z" fill="#4cb944" stroke="#2f7d2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M104 191 C 124 184, 145 182, 164 179" stroke="#2f7d2b" stroke-width="1.6" fill="none"/></g>
      <ellipse cx="86" cy="262" rx="20" ry="8" fill="#2f7d2b"/><ellipse cx="114" cy="262" rx="20" ry="8" fill="#2f7d2b"/>
      <g class="mdm-head">
        <g class="mdm-petals">${petals}</g>
        <circle cx="100" cy="92" r="40" fill="#8a4b1c" stroke="#5a3110" stroke-width="3"/>${seeds}
        <ellipse cx="80" cy="102" rx="8" ry="5" fill="#ff7a7a" opacity=".55"/><ellipse cx="120" cy="102" rx="8" ry="5" fill="#ff7a7a" opacity=".55"/>
        <g class="mdm-eyes"><g class="mdm-eye"><ellipse cx="86" cy="86" rx="6.5" ry="8.5" fill="#1b0f05"/><circle cx="88.5" cy="83" r="2.4" fill="#fff"/></g>
        <g class="mdm-eye"><ellipse cx="114" cy="86" rx="6.5" ry="8.5" fill="#1b0f05"/><circle cx="116.5" cy="83" r="2.4" fill="#fff"/></g></g>
        <path class="mdm-happy" d="M79 89 Q86 81 93 89 M107 89 Q114 81 121 89" stroke="#1b0f05" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path class="mdm-closed" d="M79 88 Q86 93 93 88 M107 88 Q114 93 121 88" stroke="#1b0f05" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path class="mdm-mouth" d="M88 104 Q100 116 112 104" stroke="#1b0f05" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <ellipse class="mdm-mouthO" cx="100" cy="108" rx="9" ry="8" fill="#3a1606"/>
      </g>
      <g class="mdm-zzz" font-family="Manrope, sans-serif" font-weight="800" fill="#cfe7ff"><text x="140" y="50" font-size="22">z</text><text x="152" y="34" font-size="28">z</text><text x="166" y="16" font-size="34">Z</text></g>
    </g></g></svg>`;
  }

  function injectCss() {
    if (document.getElementById('mdm-css')) return;
    const st = document.createElement('style'); st.id = 'mdm-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  function create(parent, opts = {}) {
    injectCss();
    const el = document.createElement('div');
    el.className = 'mdm off';
    el.innerHTML = '<div class="mdm-walk">' + svg() + '<div class="mdm-fx"></div><div class="mdm-bubble"></div></div>';
    parent.appendChild(el);
    const bubble = el.querySelector('.mdm-bubble');
    let bubbleT = null, reactT = null, talkAudio = null, sleeping = false;
    const walk = el.querySelector('.mdm-walk'), fx = el.querySelector('.mdm-fx');
    let mx = 0, busy = 0, idleT = null, alive = true;
    const W = () => (parent.clientWidth || 1920);
    const tmp = (cls, ms) => { el.classList.add(...cls); setTimeout(() => el.classList.remove(...cls), ms); };
    const isBusy = () => sleeping || el.classList.contains('talk') || bubble.classList.contains('on') || Date.now() < busy;
    // 🚶 ходить уздовж низу екрана, у своїй третині (щоб не заступати середину)
    function walkTo(x) {
      const max = Math.max(0, Math.min(640, W() * .33)), nx = Math.max(0, Math.min(max, x));
      const d = Math.abs(nx - mx); if (d < 30) return 0;
      const goingOut = nx > mx, ms = Math.round(d / 130 * 1000);
      // обличчям у бік руху: від свого кута — «назовні», назад — «додому»
      el.classList.toggle('face-other', !goingOut);
      walk.style.setProperty('--wt', ms + 'ms'); el.classList.add('walking');
      mx = nx; el.style.setProperty('--mx', (opts.corner === 'br' ? -mx : mx) + 'px');
      walk.style.transform = `translateX(${opts.corner === 'br' ? -mx : mx}px)`;
      setTimeout(() => { el.classList.remove('walking'); el.classList.remove('face-other'); }, ms);
      return ms;
    }
    // 🦋 метелик чи бджілка прилітають до голови
    function bug(kind) {
      const b = document.createElement('div'); b.className = 'mdm-bug';
      b.innerHTML = kind === 'bee'
        ? '<svg viewBox="0 0 40 40"><ellipse class="wing" cx="14" cy="12" rx="8" ry="6" fill="#e9f6ff" opacity=".85"/><ellipse class="wing r" cx="26" cy="12" rx="8" ry="6" fill="#e9f6ff" opacity=".85"/><ellipse cx="20" cy="22" rx="11" ry="8" fill="#ffc531"/><path d="M15 15v14M21 14v16M27 16v12" stroke="#2a1708" stroke-width="3"/><circle cx="30" cy="20" r="1.6" fill="#2a1708"/></svg>'
        : '<svg viewBox="0 0 40 40"><path class="wing" d="M20 20 C 8 4, 0 10, 4 20 C 0 30, 10 34, 20 22Z" fill="#3d8bff" stroke="#1d4f9a" stroke-width="1.2"/><path class="wing r" d="M20 20 C 32 4, 40 10, 36 20 C 40 30, 30 34, 20 22Z" fill="#ffc531" stroke="#c98a00" stroke-width="1.2"/><path d="M20 12v18" stroke="#2a1708" stroke-width="2.5" stroke-linecap="round"/></svg>';
      fx.appendChild(b);
      const t0 = performance.now(), dur = kind === 'bee' ? 4200 : 6200;
      el.classList.add('look-u');
      const step = now => {
        const t = (now - t0) / dur; if (t >= 1 || !b.isConnected) { b.remove(); el.classList.remove('look-u', 'dizzy'); return; }
        let x, y;
        if (kind === 'bee') { const a = t * Math.PI * 8; x = Math.cos(a) * 70; y = -40 + Math.sin(a) * 24; if (t > .3) el.classList.add('dizzy'); }
        else if (t < .35) { const k = t / .35; x = (1 - k) * 260 * Math.cos(k * 5); y = -160 * (1 - k) + Math.sin(k * 9) * 26 - 18; }
        else if (t < .7) { x = 0; y = -18 + Math.sin(t * 40) * 2; }   // сів на голову
        else { const k = (t - .7) / .3; x = k * -280; y = -18 - k * 220 + Math.sin(k * 10) * 20; }
        b.style.transform = `translate(${x}px, ${y}px)`;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      return dur;
    }
    // ⏳ сам собою щось робить кожні 7–16 с
    const ACTS = {
      walk: () => walkTo(Math.random() * W() * .33) + 400,
      home: () => walkTo(0) + 400,
      look: () => { const s = Math.random() < .5 ? 'look-l' : 'look-r'; tmp([s], 1600); setTimeout(() => tmp([s === 'look-l' ? 'look-r' : 'look-l'], 1500), 1700); return 3300; },
      stretch: () => { tmp(['stretch'], 2100); return 2200; },
      dance: () => { tmp(['dance', 'happy'], 4000); return 4100; },
      spin: () => { tmp(['spin', 'happy'], 2600); return 2700; },
      yawn: () => { tmp(['yawn'], 2300); return 2400; },
      bask: () => { tmp(['bask', 'happy'], 4500); return 4600; },
      peek: () => { tmp(['peek'], 1400); setTimeout(() => react('drop'), 1450); return 3200; },
      butterfly: () => bug('butterfly'),
      bee: () => bug('bee'),
    };
    // ходить частіше за інше, щоб не стояв на місці
    const IDLE = ['walk', 'walk', 'walk', 'home', 'look', 'stretch', 'dance', 'spin', 'yawn', 'bask', 'peek', 'butterfly', 'bee'].map(k => ACTS[k]);
    function idle() {
      clearTimeout(idleT);
      if (!alive) return;
      if (opts.enabled && opts.idle !== false && !isBusy()) { busy = Date.now() + IDLE[Math.floor(Math.random() * IDLE.length)](); }
      idleT = setTimeout(idle, 5000 + Math.random() * 7000);
    }
    idleT = setTimeout(idle, 6000);

    function set(o) {
      opts = { ...opts, ...o };
      el.classList.remove('bl', 'br'); el.classList.add(opts.corner === 'br' ? 'br' : 'bl');
      el.style.width = (SIZES[opts.size] || SIZES.m) + 'px';
      el.classList.toggle('off', !opts.enabled);
    }
    function heart(ch) {
      for (let i = 0; i < 3; i++) setTimeout(() => {
        const h = document.createElement('div'); h.className = 'mdm-heart'; h.textContent = ch;
        h.style.marginLeft = (i - 1) * 34 + 'px'; fx.appendChild(h); setTimeout(() => h.remove(), 1700);
      }, i * 220);
    }
    function react(kind, ms = 1900) {
      if (sleeping && kind !== 'wake') return;
      clearTimeout(reactT);
      el.classList.remove('jump', 'wave', 'cheer', 'point', 'happy', 'hug', 'glow', 'dance', 'spin');
      void el.offsetWidth;   // перезапуск анімації
      const map = { drop: ['jump', 'wave'], cheer: ['jump', 'cheer'], wave: ['wave'], point: ['point'],
        follow: ['wave', 'happy'], sub: ['jump', 'hug', 'glow', 'happy'], gift: ['jump', 'cheer', 'glow', 'happy', 'spin'], raid: ['dance', 'happy', 'glow', 'spin'], bits: ['cheer', 'jump', 'happy'] };
      if (kind === 'follow' || kind === 'sub' || kind === 'gift') heart(kind === 'follow' ? '💛' : kind === 'gift' ? '🎁' : '💙');
      if (kind === 'raid') { walkTo(Math.random() * 200); ms = Math.max(ms, 4200); }
      busy = Date.now() + ms;
      (map[kind] || ['wave']).forEach(c => el.classList.add(c));
      reactT = setTimeout(() => el.classList.remove('jump', 'wave', 'cheer', 'point', 'happy', 'hug', 'glow', 'dance', 'spin'), ms);
    }
    // сказати: бульбашка (і голос, якщо є аудіо). Рот рухається, поки триває мова
    function say(text, { from = '', audio = '', ms = 0, sink = '' } = {}) {
      if (!opts.enabled) return;
      clearTimeout(bubbleT);
      if (talkAudio) { try { talkAudio.pause(); } catch {} talkAudio = null; }
      bubble.innerHTML = '';
      if (from) { const s = document.createElement('small'); s.textContent = from; bubble.appendChild(s); }
      bubble.appendChild(document.createTextNode(String(text || '').slice(0, 220)));
      bubble.classList.add('on');
      const wasSleep = sleeping; if (wasSleep) el.classList.remove('sleep');
      react('wave', 2200);
      const dur = ms || Math.min(12000, 2500 + String(text || '').length * 70);
      const done = () => { el.classList.remove('talk'); bubbleT = setTimeout(() => { bubble.classList.remove('on'); if (sleeping) el.classList.add('sleep'); }, 900); };
      if (audio) {
        talkAudio = new Audio(audio);
        if (sink && talkAudio.setSinkId) talkAudio.setSinkId(sink).catch(() => {});
        talkAudio.onplay = () => el.classList.add('talk');
        talkAudio.onended = talkAudio.onerror = done;
        talkAudio.play().catch(() => { el.classList.add('talk'); bubbleT = setTimeout(done, dur); });
        bubbleT = setTimeout(done, 30000);
      } else {
        el.classList.add('talk');
        setTimeout(() => el.classList.remove('talk'), Math.min(dur - 600, 4000));
        bubbleT = setTimeout(() => { bubble.classList.remove('on'); if (sleeping) el.classList.add('sleep'); }, dur);
      }
    }
    function sleep(on) {
      sleeping = !!on;
      if (!bubble.classList.contains('on')) el.classList.toggle('sleep', sleeping);
    }
    set(opts);
    const act = k => { if (ACTS[k] && opts.enabled && !sleeping) busy = Date.now() + ACTS[k](); };
    return { el, set, say, react, sleep, walkTo, act, destroy: () => { alive = false; clearTimeout(idleT); clearTimeout(bubbleT); clearTimeout(reactT); el.remove(); } };
  }

  window.MDMascot = { create };
})();
