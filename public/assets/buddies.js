/* 🌺 Друзі маскота — квіточки модерів. Кожен модер має свою (можна вибрати в панелі).
   MDBuddies.svg(kind) → SVG-рядок;  MDBuddies.list → [[kind, назва, емодзі]];  MDBuddies.auto(login) → kind */
(() => {
  const LIST = [
    ['mak', 'Мак', '🌺'], ['voloshka', 'Волошка', '💠'], ['kalyna', 'Калина', '🍒'], ['romashka', 'Ромашка', '🌼'],
    ['tulip', 'Тюльпан', '🌷'], ['chornobryvtsi', 'Чорнобривці', '🏵'], ['barvinok', 'Барвінок', '🪻'], ['konvalia', 'Конвалія', '🤍'],
  ];
  const face = (cx, cy, s = 1) => `<g><ellipse cx="${cx - 7 * s}" cy="${cy - 2 * s}" rx="${3 * s}" ry="${4 * s}" fill="#1b0f05"/><ellipse cx="${cx + 7 * s}" cy="${cy - 2 * s}" rx="${3 * s}" ry="${4 * s}" fill="#1b0f05"/>
    <circle cx="${cx - 6 * s}" cy="${cy - 3.5 * s}" r="${1.1 * s}" fill="#fff"/><circle cx="${cx + 8 * s}" cy="${cy - 3.5 * s}" r="${1.1 * s}" fill="#fff"/>
    <path d="M${cx - 5 * s} ${cy + 4 * s} Q${cx} ${cy + 9 * s} ${cx + 5 * s} ${cy + 4 * s}" stroke="#1b0f05" stroke-width="${2 * s}" fill="none" stroke-linecap="round"/>
    <ellipse cx="${cx - 11 * s}" cy="${cy + 4 * s}" rx="${3.2 * s}" ry="${2 * s}" fill="#ff7a7a" opacity=".5"/><ellipse cx="${cx + 11 * s}" cy="${cy + 4 * s}" rx="${3.2 * s}" ry="${2 * s}" fill="#ff7a7a" opacity=".5"/></g>`;
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n, i)).join('');
  const HEAD = {
    mak: () => ring(5, a => `<ellipse cx="60" cy="26" rx="20" ry="22" fill="#e1262f" stroke="#a5141b" stroke-width="2" transform="rotate(${a} 60 52)"/>`) + `<circle cx="60" cy="52" r="17" fill="#2a1a1a"/>${ring(8, a => `<path d="M60 52 L60 38" stroke="#555" stroke-width="2" transform="rotate(${a} 60 52)"/>`)}<circle cx="60" cy="52" r="14" fill="#3a2424"/>` + face(60, 53, .9),
    voloshka: () => ring(12, a => `<path d="M60 52 L52 22 L56 26 L60 16 L64 26 L68 22 Z" fill="#3b6fe0" stroke="#1f47a8" stroke-width="1.5" transform="rotate(${a} 60 52)"/>`) + `<circle cx="60" cy="52" r="15" fill="#4a2f7a"/>` + face(60, 53, .85),
    kalyna: () => `<path d="M30 30 C 20 18, 30 8, 42 14 M90 30 C 100 18, 90 8, 78 14" stroke="#2f7d2b" stroke-width="3" fill="none"/><ellipse cx="28" cy="22" rx="12" ry="7" fill="#4cb944" transform="rotate(-30 28 22)"/><ellipse cx="92" cy="22" rx="12" ry="7" fill="#4cb944" transform="rotate(30 92 22)"/>` +
      [[38, 40], [60, 32], [82, 40], [44, 62], [76, 62], [60, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#d7192a" stroke="#9c0f1b" stroke-width="2"/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#ff8a95"/>`).join('') + `<circle cx="60" cy="52" r="19" fill="#e52435" stroke="#9c0f1b" stroke-width="2"/>` + face(60, 53, .9),
    romashka: () => ring(16, a => `<ellipse cx="60" cy="24" rx="6.5" ry="20" fill="#fff" stroke="#d5d5d5" stroke-width="1.5" transform="rotate(${a} 60 52)"/>`) + `<circle cx="60" cy="52" r="15" fill="#ffc531" stroke="#e59a00" stroke-width="2"/>` + face(60, 53, .85),
    tulip: () => `<path d="M34 60 C 30 30, 40 16, 48 22 C 52 10, 68 10, 72 22 C 80 16, 90 30, 86 60 C 80 78, 40 78, 34 60 Z" fill="#ff5fa2" stroke="#c22f72" stroke-width="2.5"/><path d="M48 22 C 52 40, 56 50, 60 54 M72 22 C 68 40, 64 50, 60 54" stroke="#c22f72" stroke-width="2" fill="none"/>` + face(60, 56, .9),
    chornobryvtsi: () => ring(14, a => `<circle cx="60" cy="27" r="13" fill="#ff8a00" stroke="#c85a00" stroke-width="2" transform="rotate(${a} 60 52)"/>`) + ring(10, a => `<circle cx="60" cy="36" r="10" fill="#ffb000" stroke="#d07a00" stroke-width="1.5" transform="rotate(${a + 18} 60 52)"/>`) + `<circle cx="60" cy="52" r="15" fill="#ffc531"/>` + face(60, 53, .85),
    barvinok: () => ring(5, a => `<path d="M60 52 C 48 40, 50 20, 64 22 C 74 28, 70 44, 60 52 Z" fill="#7d5ce0" stroke="#5137a8" stroke-width="2" transform="rotate(${a} 60 52)"/>`) + `<circle cx="60" cy="52" r="13" fill="#e9e2ff"/>` + face(60, 53, .8),
    konvalia: () => `<path d="M60 76 C 60 40, 70 22, 96 20" stroke="#3f9c3a" stroke-width="4" fill="none"/>` + [[74, 28], [86, 24], [96, 26]].map(([x, y]) => `<path d="M${x - 7} ${y + 6} C ${x - 8} ${y - 6}, ${x + 8} ${y - 6}, ${x + 7} ${y + 6} L ${x + 4} ${y + 4} L ${x} ${y + 8} L ${x - 4} ${y + 4} Z" fill="#fff" stroke="#cfd8cf" stroke-width="1.5"/>`).join('') +
      `<path d="M40 60 C 36 40, 46 30, 60 30 C 74 30, 84 40, 80 60 L 72 56 L 66 64 L 60 58 L 54 64 L 48 56 Z" fill="#fff" stroke="#cfd8cf" stroke-width="2"/>` + face(60, 46, .8),
  };
  function svg(kind) {
    const h = (HEAD[kind] || HEAD.romashka)();
    return `<svg viewBox="0 0 120 170" xmlns="http://www.w3.org/2000/svg"><g class="bb">
      <path d="M60 80 C 57 110, 63 140, 60 168" stroke="#3f9c3a" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M58 132 C 44 124, 30 130, 20 120 C 34 112, 50 116, 59 126 Z" fill="#4cb944" stroke="#2f7d2b" stroke-width="2"/>
      <g class="arm"><path d="M62 118 C 78 110, 94 116, 106 104 C 92 96, 74 100, 61 112 Z" fill="#4cb944" stroke="#2f7d2b" stroke-width="2"/></g>
      <ellipse cx="50" cy="167" rx="13" ry="5" fill="#2f7d2b"/><ellipse cx="70" cy="167" rx="13" ry="5" fill="#2f7d2b"/>
      <g transform="translate(0,14)">${h}</g></g></svg>`;
  }
  function auto(login) { let h = 0; for (const c of String(login || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return LIST[h % LIST.length][0]; }
  window.MDBuddies = { svg, auto, list: LIST, kinds: LIST.map(x => x[0]) };
})();
