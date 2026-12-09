// 🧵 Вишиті хрестиком іконки, монограма «МіМі», живі ілюстрації порожніх станів і тихі звуки інтерфейсу.
// Іконки — маленькі «схеми вишивки»: 1 — основна нитка (колір тексту), 2 — червона нитка.
(() => {
  const B = {
    image: ['11111111111', '1.........1', '1......22.1', '1......22.1', '1.........1', '1...1.....1', '1..111..1.1', '1.111111111', '11111111111'],
    gif: ['1111111111111', '1...........1', '1.222.2.222.1', '1.2...2.2...1', '1.2.2.2.22..1', '1.2.2.2.2...1', '1.222.2.2...1', '1...........1', '1111111111111'],
    video: ['11111111....', '1......1...2', '1......1..22', '1......1.222', '1......1..22', '1......1...2', '11111111....'],
    audio: ['....111....', '....1.11...', '....1..11..', '....1...1..', '....1......', '....1......', '..2221.....', '.22221.....', '.2222......', '..22.......'],
    text: ['11111111111', '11111111111', '1...111...1', '....111....', '....111....', '....111....', '....111....', '....111....', '...11111...'],
    article: ['111111111', '1.......1', '1.22222.1', '1.......1', '1.11111.1', '1.......1', '1.11111.1', '1.......1', '1.111...1', '111111111'],
    draw: ['........222', '.......2.22', '......1.2..', '.....1.1...', '....1.1....', '...1.1.....', '..1.1......', '.111.......', '.11........', '1..........'],
    fav: ['.....2.....', '....222....', '....222....', '22222222222', '.222222222.', '..2222222..', '..222.222..', '.222...222.', '.22.....22.'],
    upload: ['.....1.....', '....111....', '...11111...', '.....1.....', '.....1.....', '.....1.....', '1....1....1', '1.........1', '11111111111'],
    drops: ['.....2.....', '....222....', '...22222...', '..2.222.2..', '.....2.....', '.....2.....', '1....2....1', '1.........1', '11111111111'],
    sliders: ['..2........', '12221111111', '..2........', '...........', '........2..', '11111112221', '........2..', '...........', '....2......', '11112221111', '....2......'],
    gear: ['....111....', '.1.11111.1.', '..1111111..', '.111...111.', '1111.2.1111', '.111...111.', '..1111111..', '.1.11111.1.', '....111....'],
    people: ['..111......', '.11111..22.', '.11111.2222', '..111..2222', '........22.', '.11111.....', '1111111.22.', '1111111222.', '1111111222.'],
    chain: ['......111..', '.....1...1.', '....1.....1', '.....1...1.', '...2..1.1..', '..2.2..1...', '.2...2.....', '2.....2....', '.2...2.....', '..222......'],
    sunflower: ['...2.2.2...', '..2222222..', '.221111122.', '..2111112..', '.221111122.', '..2111112..', '.221111122.', '..2222222..', '...2.2.2...'],
    diamond: ['.....2.....', '....212....', '...21.12...', '..21...12..', '.21..2..12.', '21..222..12', '.21..2..12.', '..21...12..', '...21.12...', '....212....', '.....2.....'],
    keyboard: ['11111111111', '1.1.1.1.1.1', '11111111111', '1.1.1.1.1.1', '11111111111', '1..22222..1', '11111111111'],
    bars: ['........22.', '........22.', '....11..22.', '....11..22.', '11..11..22.', '11..11..22.', '11111111111'],
    heart: ['.222...222.', '22222.22222', '22222222222', '22222222222', '.222222222.', '..2222222..', '...22222...', '....222....', '.....2.....'],
    hand: ['...1.1.1...', '...1.1.1.1.', '...1.1.1.1.', '1..1111111.', '.1.1111111.', '..11111111.', '...111111..', '...111111..', '....1111...'],
    bookmark: ['111111111', '122222221', '122222221', '122222221', '122222221', '122222221', '1222.2221', '122...221', '12.....21', '1.......1'],
    scissors: ['1.......1', '.1.....1.', '..1...1..', '...1.1...', '....1....', '...1.1...', '.222.222.', '2..2.2..2', '2..2.2..2', '.22...22.'],
    camera: ['...111.....', '11111111111', '1....222..1', '1...2...2.1', '1...2...2.1', '1...2...2.1', '1....222..1', '11111111111'],
    rewind: ['....1....1.', '...11...11.', '..111..111.', '.1111.1111.', '..111..111.', '...11...11.', '....1....1.'],
    die: ['11111111111', '12.......21', '1.........1', '1....2....1', '1.........1', '12.......21', '11111111111'],
    bubble: ['11111111111', '1.........1', '1..2.2.2..1', '1.........1', '11111111111', '..11.......', '.1.........'],
    radio: ['........1..', '.......1...', '11111111111', '1.2.2..11.1', '1..2...11.1', '1.2.2.....1', '11111111111'],
    masks: ['.111...222.', '11111.22222', '1.1.1.2.2.2', '11111.22222', '1...1.22.22', '.1.1..2...2', '..1....222.'],
    field: ['..2.....2..', '.222...222.', '..2.....2..', '..1..2..1..', '..1.222.1..', '.11..2..11.', '..1..1..1..', '1.1.11.11.1', '11111111111'],
    scroll: ['11111111111', '.1.......1.', '.1.22222.1.', '.1.......1.', '.1.11111.1.', '.1.......1.', '.1.111...1.', '11111111111'],
    tv: ['.1.....1...', '..1...1....', '...1.1.....', '11111111111', '1.........1', '1..22.....1', '1..222....1', '1..22.....1', '1.........1', '11111111111'],
    siren: ['....111....', '...11111...', '..1111111..', '..1111111..', '..1111111..', '11111111111', '11111111111'],
  };
  const X = (x, y, s) => `M${x + .9} ${y + .9}l${s - 1.8} ${s - 1.8}M${x + s - .9} ${y + .9}l${-(s - 1.8)} ${s - 1.8}`;
  // схема → SVG: кожна клітинка — хрестик
  function icon(name, cls) {
    const rows = B[name]; if (!rows) return '';
    const w = Math.max(...rows.map(r => r.length)), h = rows.length, S = 4;
    let a = '', b = '';
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') a += X(x * S, y * S, S); else if (c === '2') b += X(x * S, y * S, S); }));
    return `<svg class="xi${cls ? ' ' + cls : ''}" viewBox="-1 -1 ${w * S + 2} ${h * S + 2}" fill="none" stroke-linecap="round" stroke-width="1.35" aria-hidden="true">` +
      (a ? `<path d="${a}" stroke="currentColor"/>` : '') + (b ? `<path d="${b}" stroke="var(--x2, #d8263a)"/>` : '') + '</svg>';
  }

  // «МіМі» — вишита монограма: червоні М, чорні і з золотими крапками
  const M = ['1...1', '11.11', '1.1.1', '1...1', '1...1', '1...1', '1...1'];
  const I = ['.', '2', '.', '1', '1', '1', '1'];
  function monogram(opts = {}) {
    const S = 4, cols = [];
    const put = (g, col) => { for (let x = 0; x < g[0].length; x++) cols.push(g.map(r => r[x] === '1' ? col : r[x] === '2' ? 'g' : '')); cols.push(Array(7).fill('')); };
    put(M, 'r'); put(I, 'k'); put(M, 'r'); put(I, 'k'); cols.pop();
    const C = { r: opts.red || '#d8263a', k: opts.ink || 'currentColor', g: '#e8a800' };
    const p = { r: '', k: '', g: '' };
    cols.forEach((col, x) => col.forEach((c, y) => { if (c) p[c] += X(x * S, y * S, S); }));
    return `<svg class="mimi" viewBox="-1 -1 ${cols.length * S + 2} ${7 * S + 2}" fill="none" stroke-linecap="round" stroke-width="1.5" aria-label="МіМі">` +
      Object.entries(p).map(([k, d]) => d ? `<path d="${d}" stroke="${C[k]}"/>` : '').join('') + '</svg>';
  }

  // 😴 соняшник спить (порожня черга/передпоказ) і 🧺 соняшник з порожнім кошиком (порожній журнал)
  const petals = (cx, cy, r, n, rx, ry) => Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${cy - r}" rx="${rx}" ry="${ry}" transform="rotate(${i * 360 / n} ${cx} ${cy})"/>`).join('');
  function sleepy() {
    return `<svg class="ill sleepy" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M58 118 C58 96 60 84 66 70" stroke="#3f8d3a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M60 100 C48 92 40 94 34 100 C44 104 52 104 60 100Z" fill="#4ea845"/>
      <g class="head" transform="rotate(28 66 58)"><g fill="#ffc531" stroke="#d99400" stroke-width="1">${petals(66, 58, 20, 16, 5, 11)}</g>
      <circle cx="66" cy="58" r="15" fill="#6b3f14"/><path d="M58 57 q3 3 6 0 M68 57 q3 3 6 0" stroke="#2a1708" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M63 64 q3 2 6 0" stroke="#2a1708" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle cx="58" cy="62" r="2.2" fill="#ff8a8a" opacity=".6"/><circle cx="76" cy="62" r="2.2" fill="#ff8a8a" opacity=".6"/></g>
      <g class="zz" fill="currentColor" font-family="Unbounded, sans-serif" font-weight="800"><text x="88" y="34" font-size="12">z</text><text x="98" y="22" font-size="9">z</text><text x="106" y="12" font-size="7">z</text></g></svg>`;
  }
  function basket() {
    return `<svg class="ill basket" viewBox="0 0 140 120" aria-hidden="true">
      <path d="M40 118 C40 96 42 84 46 72" stroke="#3f8d3a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <g class="head"><g fill="#ffc531" stroke="#d99400" stroke-width="1">${petals(46, 52, 20, 16, 5, 11)}</g>
      <circle cx="46" cy="52" r="15" fill="#6b3f14"/><circle cx="41" cy="50" r="2" fill="#2a1708"/><circle cx="51" cy="50" r="2" fill="#2a1708"/>
      <path d="M41 58 q5 -3 10 0" stroke="#2a1708" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
      <path d="M58 82 C66 80 70 84 76 86" stroke="#3f8d3a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M80 80 Q100 50 120 80" stroke="#9a6a32" stroke-width="3.5" fill="none"/>
      <path d="M74 80 H126 L118 112 H82 Z" fill="#c8924d" stroke="#8a5a26" stroke-width="2"/>
      <path d="M78 90 H122 M80 100 H120 M90 80 L92 112 M100 80 V112 M110 80 L108 112" stroke="#8a5a26" stroke-width="1.4" opacity=".7"/></svg>`;
  }

  // 🔈 тихі звуки інтерфейсу: дерев'яне клацання й шелест нитки (синтез, без файлів)
  let ac = null, on = true;
  try { on = localStorage.getItem('md_uisnd') !== '0'; } catch {}
  const ctx = () => { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); } if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; };
  function noise(c, dur) { const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; }
  const SND = {
    // дерев'яна кнопка: короткий «тук» + клац
    click(c, v = 1) {
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(180, t + .05);
      g.gain.setValueAtTime(.18 * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .07); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .08);
      const n = noise(c, .03), f = c.createBiquadFilter(), ng = c.createGain(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.5;
      ng.gain.setValueAtTime(.12 * v, t); ng.gain.exponentialRampToValueAtTime(.0001, t + .03); n.connect(f); f.connect(ng); ng.connect(c.destination); n.start(t);
    },
    tick(c) { SND.click(c, .55); },
    // шелест нитки, коли щось збережено
    rustle(c) {
      const t = c.currentTime, n = noise(c, .32), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(5200, t + .28);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + .3);
      n.connect(f); f.connect(g); g.connect(c.destination); n.start(t);
    },
  };
  function play(name) { if (!on) return; const c = ctx(); if (c && SND[name]) { try { SND[name](c); } catch {} } }
  function setSound(v) { on = !!v; try { localStorage.setItem('md_uisnd', on ? '1' : '0'); } catch {} }

  window.MDStitch = { icon, monogram, sleepy, basket, play, setSound, get sound() { return on; }, names: Object.keys(B) };
})();
