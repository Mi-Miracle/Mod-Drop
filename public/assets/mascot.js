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
        <g class="mdm-eye"><ellipse cx="86" cy="86" rx="6.5" ry="8.5" fill="#1b0f05"/><circle cx="88.5" cy="83" r="2.4" fill="#fff"/></g>
        <g class="mdm-eye"><ellipse cx="114" cy="86" rx="6.5" ry="8.5" fill="#1b0f05"/><circle cx="116.5" cy="83" r="2.4" fill="#fff"/></g>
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
    el.innerHTML = svg() + '<div class="mdm-bubble"></div>';
    parent.appendChild(el);
    const bubble = el.querySelector('.mdm-bubble');
    let bubbleT = null, reactT = null, talkAudio = null, sleeping = false;

    function set(o) {
      opts = { ...opts, ...o };
      el.classList.remove('bl', 'br'); el.classList.add(opts.corner === 'br' ? 'br' : 'bl');
      el.style.width = (SIZES[opts.size] || SIZES.m) + 'px';
      el.classList.toggle('off', !opts.enabled);
    }
    function react(kind, ms = 1900) {
      if (sleeping && kind !== 'wake') return;
      clearTimeout(reactT);
      el.classList.remove('jump', 'wave', 'cheer', 'point');
      void el.offsetWidth;   // перезапуск анімації
      const map = { drop: ['jump', 'wave'], cheer: ['jump', 'cheer'], wave: ['wave'], point: ['point'] };
      (map[kind] || ['wave']).forEach(c => el.classList.add(c));
      reactT = setTimeout(() => el.classList.remove('jump', 'wave', 'cheer', 'point'), ms);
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
    return { el, set, say, react, sleep, destroy: () => { clearTimeout(bubbleT); clearTimeout(reactT); el.remove(); } };
  }

  window.MDMascot = { create };
})();
