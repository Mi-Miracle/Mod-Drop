// 🎬 Пошук постерів для анонсу в Telegram: гра, фільм, серіал, аніме.
// Джерела: Steam, Вікіпедія (uk/en), Apple TV, TMDB (з безкоштовним ключем) і українські сайти: anitube.in.ua, uakino.best, kino-teatr.ua.
// Якщо сайт закритий перевіркою «чи ти людина» — не обходимо її, а кажемо, і панель дає відкрити пошук на сайті самому.
const { safeHttpUrl, clamp } = require('./media');

// програма чесно називає себе (так просить Вікіпедія, і так не плутаємо сайти, що перевіряють браузери)
const UA = 'ModDrop/3 (+https://github.com/Mi-Miracle/Mod-Drop)';
const H = { 'User-Agent': UA, 'Accept-Language': 'uk-UA,uk;q=0.9,en;q=0.6' };
const WIKI_H = H;
const T = ms => AbortSignal.timeout(ms);
const enc = encodeURIComponent;

const TYPES = {
  game: { name: '🎮 Гра', emoji: '🎮', action: 'Граємо в' },
  movie: { name: '🎬 Фільм', emoji: '🎬', action: 'Дивимось фільм' },
  series: { name: '📺 Серіал', emoji: '📺', action: 'Дивимось серіал' },
  anime: { name: '🌸 Аніме', emoji: '🌸', action: 'Дивимось аніме' },
  other: { name: '✨ Інше', emoji: '✨', action: 'Стрім:' },
};

// Українські сайти. {q} — місце для назви
const SITES = [
  { id: 'anitube', name: 'AniTube', url: 'https://anitube.in.ua/index.php?do=search&subaction=search&story={q}', types: ['anime'], linkMatch: '^https://anitube\\.in\\.ua/\\d+' },
  { id: 'uakino', name: 'UAKino', url: 'https://uakino.best/index.php?do=search&subaction=search&story={q}', types: ['movie', 'series', 'anime'], linkMatch: '\\.html$' },
  { id: 'kinoteatr', name: 'Кіно-Театр', url: 'https://kino-teatr.ua/uk/main/search/keyword/{q}.phtml', types: ['movie', 'series'], linkMatch: '/(film|serial)/' },
];
const siteUrl = (s, q) => s.url.replace('{q}', enc(q));

// опис не українською (англійський зі Steam, TMDB чи Apple TV, російський із сайту) — такий перекладаємо
function foreign(s) {
  s = String(s || '');
  if (/[ыэъё]/i.test(s)) return true;
  const lat = (s.match(/[a-z]/gi) || []).length, cyr = (s.match(/[а-яіїєґ]/gi) || []).length;
  return lat >= 15 && lat > cyr;
}
const yearOf = s => (String(s || '').match(/\b(18|19|20)\d{2}\b/) || [''])[0];
const ABBR = /(?:^|[\s(])(?:англ|укр|рос|нім|франц|яп|лат|досл|букв|прибл|тис|млн|млрд|ст|р|рр|т|ч|ін|ім|св|напр|див|Mr|Dr|St|vs|etc)\.$/i;
function firstSentence(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  const re = /[.!?…](?=\s+[«"„A-ZА-ЯІЇЄҐ0-9]|$)/g;
  let m;
  while ((m = re.exec(s))) {
    const end = m.index + 1;
    if (end < 20 || ABBR.test(s.slice(Math.max(0, end - 12), end))) continue;
    if (end > 300) break;
    return s.slice(0, end);
  }
  return s.length > 300 ? s.slice(0, 297).replace(/\s+\S*$/, '') + '…' : s;
}
// опис для поста: цілими реченнями, до ~350 символів (з постером у підпису Telegram лише 1024)
function summary(s, max = 350) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  let out = '', rest = s;
  for (let i = 0; i < 12; i++) { const one = firstSentence(rest); if (!one || (out + ' ' + one).trim().length > max) break; out = (out + ' ' + one).trim(); rest = rest.slice(one.length).trim(); if (!rest) break; }
  return out || s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}
const abs = (x, base) => { try { return new URL(x, base).href; } catch { return ''; } };
const cleanTitle = t => String(t || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
const unesc = s => String(s || '').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const strip = s => unesc(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

async function getJSON(url, headers = H, ms = 9000) {
  const r = await fetch(url, { headers, signal: T(ms) });
  if (!r.ok) throw new Error(`${new URL(url).hostname}: ${r.status}`);
  return r.json();
}

// ── українська назва → англійська (Steam шукає тільки за своєю назвою), через українську Вікіпедію ──
const enCache = new Map();
async function enTitles(q) {
  if (!/[а-яіїєґ]/i.test(q)) return [];
  if (enCache.has(q)) return enCache.get(q);
  let out = [];
  try {
    const url = `https://uk.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${enc(q + ' відеогра')}&gsrlimit=6&prop=langlinks|extracts&lllang=en&lllimit=max&exintro=1&explaintext=1&exsentences=2&exlimit=max`;
    const pages = Object.values(((await getJSON(url, WIKI_H, 6000)).query || {}).pages || {}).sort((a, b) => a.index - b.index);
    out = [...new Set(pages.filter(p => /гр[аиіоу]/i.test(p.extract || '') && !/^список/i.test(p.title)).map(p => cleanTitle(((p.langlinks || [])[0] || {})['*'])).filter(Boolean))].slice(0, 2);
    enCache.set(q, out); if (enCache.size > 100) enCache.delete(enCache.keys().next().value);
  } catch {}
  return out;
}

// ── Steam ──
async function steam(q) {
  const lists = await Promise.allSettled([q, ...(await enTitles(q))].map(steamFind));
  if (lists.every(l => l.status === 'rejected')) throw lists[0].reason;
  const seen = new Set();
  return lists.flatMap(l => l.value || []).filter(x => !seen.has(x.info.steam) && seen.add(x.info.steam)).slice(0, 8);
}
async function steamFind(q) {
  const r = await getJSON(`https://store.steampowered.com/api/storesearch/?term=${enc(q)}&l=ukrainian&cc=UA`);
  return (r.items || []).filter(x => !/soundtrack|\bost\b|artbook|\bdlc\b|season pass/i.test(x.name)).slice(0, 6).map(x => {
    const base = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${x.id}`;
    return { src: 'Steam', title: x.name, img: `${base}/library_600x900_2x.jpg`, fallback: `${base}/header.jpg`, info: { steam: x.id } };
  });
}
async function steamInfo(id) {
  const d = ((await getJSON(`https://store.steampowered.com/api/appdetails?appids=${enc(id)}&l=ukrainian&filters=basic,release_date,screenshots`))[id] || {}).data || {};
  const shots = (d.screenshots || []).map(x => safeHttpUrl(x.path_full)).filter(Boolean).slice(0, 6);
  return { year: yearOf(d.release_date && d.release_date.date), about: summary(strip(d.short_description)), shots };
}

// ── Вікіпедія ──
async function wiki(q, lang, suffix) {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search`
    + `&gsrsearch=${enc((q + ' ' + suffix).trim())}&gsrlimit=8&prop=pageimages|extracts&exintro=1&explaintext=1`
    + '&exsentences=2&exlimit=max&piprop=thumbnail&pithumbsize=900&pilicense=any';
  const pages = Object.values(((await getJSON(url, WIKI_H)).query || {}).pages || {}).sort((a, b) => a.index - b.index);
  const ql = q.toLowerCase(), kw = suffix.split(' ')[0].toLowerCase();
  const score = p => {
    const t = cleanTitle(p.title).toLowerCase(), ex = (p.extract || '').toLowerCase();
    return (t === ql ? 4 : t.includes(ql) ? 2 : 0) + (kw && ex.includes(kw) ? 1 : 0) - (/^(список|list of|категорія|category)/i.test(t) ? 3 : 0);
  };
  return pages.filter(p => p.thumbnail && p.thumbnail.source && !/\.svg/i.test(p.thumbnail.source)).map(p => ({ p, sc: score(p) })).filter(x => x.sc > 0)
    .sort((a, b) => b.sc - a.sc || a.p.index - b.p.index).slice(0, 3)
    .map(({ p }) => ({ src: `Вікіпедія ${lang}`, title: cleanTitle(p.title), img: p.thumbnail.source, year: yearOf(p.extract), about: firstSentence(p.extract) }));
}

// ── Apple TV (серіали) ──
async function itunesTv(q) {
  const r = await getJSON(`https://itunes.apple.com/search?term=${enc(q)}&media=tvShow&entity=tvSeason&limit=10&country=us`);
  const seen = new Set();
  return (r.results || []).filter(x => x.artworkUrl100 && !seen.has(x.artistName) && seen.add(x.artistName)).slice(0, 4).map(x => ({
    src: 'Apple TV', title: x.artistName || x.collectionName, img: x.artworkUrl100.replace(/\d+x\d+bb/, '1000x1000bb'), square: true,
    year: yearOf(x.releaseDate), about: firstSentence(x.longDescription) }));
}

// ── TMDB (необовʼязковий безкоштовний ключ; описи українською) ──
async function tmdb(q, kind, key) {
  key = String(key || '').trim(); if (!key) return [];
  const v4 = key.length > 60;
  const url = `https://api.themoviedb.org/3/search/${kind}?query=${enc(q)}&language=uk-UA&include_adult=false${v4 ? '' : '&api_key=' + enc(key)}`;
  const r = await getJSON(url, v4 ? { ...H, Authorization: 'Bearer ' + key } : H);
  return (r.results || []).filter(x => x.poster_path).slice(0, 6).map(x => ({
    src: 'TMDB', title: x.title || x.name, img: `https://image.tmdb.org/t/p/w780${x.poster_path}`,
    year: yearOf(x.release_date || x.first_air_date), about: firstSentence(x.overview) }));
}

// ── сайти: беремо сторінку результатів і витягаємо картинки, що стоять у посиланнях ──
const SKIP = /logo|avatar|icon|sprite|banner|counter|pixel|placeholder|noimage|no-image|blank\.|spacer|\.svg(\?|$)|\.gif(\?|$)|88x31/i;
const PREFIX = /^(фільм|серіал|мультфільм|мультсеріал|аніме|гра|film|movie|series)\s*[:\-–]?\s*/i;
const attr = (tag, n) => { const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')); return m ? unesc(m[1] ?? m[2]) : ''; };
const isChallenge = html => /<title>\s*(Just a moment|Attention Required|DDoS-Guard)|cf_chl_opt|Checking your browser/i.test(html || '');
function parseSite(html, base, { max = 8, linkMatch = '' } = {}) {
  const abs = u => { try { return new URL(u, base).href; } catch { return ''; } };
  const re = linkMatch ? new RegExp(linkMatch, 'i') : null;
  // текст посилань: у багатьох сайтів назва стоїть в окремому <a> з тією самою адресою (напр. заголовок h2)
  const texts = new Map();
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]{0,400}?)<\/a>/gi)) {
    const href = abs(attr(m[1], 'href')), t = strip(m[2]);
    if (href && t.length >= 2 && !texts.has(href)) texts.set(href, t);
  }
  const out = [], seen = new Set();
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]{0,1500}?)<\/a>/gi)) {
    const href = abs(attr(m[1], 'href'));
    if (!href || /^javascript:/i.test(href) || (re && !re.test(href))) continue;
    for (const im of m[2].matchAll(/<img\b[^>]*>/gi)) {
      const tag = im[0];
      let src = attr(tag, 'data-src') || attr(tag, 'data-original') || attr(tag, 'data-lazy-src') || attr(tag, 'data-lazy');
      if (!src) { const ss = attr(tag, 'data-srcset') || attr(tag, 'srcset'); if (ss) src = ss.split(',').pop().trim().split(/\s+/)[0]; }
      if (!src) src = attr(tag, 'src');
      if (!src || src.startsWith('data:')) continue;
      src = safeHttpUrl(abs(src));
      if (!src || SKIP.test(src) || seen.has(src)) continue;
      const w = +attr(tag, 'width') || 0, h = +attr(tag, 'height') || 0;
      if ((w && w < 70) || (h && h < 90)) continue;
      let title = attr(tag, 'alt') || attr(tag, 'title') || attr(m[1], 'title') || texts.get(href) || strip(m[2]);
      title = title.replace(PREFIX, '').replace(/^[«"„“](.*)[»"“”]$/, '$1').trim();
      if (title.length < 2) continue;
      seen.add(src);
      out.push({ img: src, title: clamp(title, 120), href });
      break;
    }
    if (out.length >= max) break;
  }
  return out;
}
async function site(s, q) {
  const url = siteUrl(s, q);
  let r;
  try { r = await fetch(url, { headers: H, signal: T(10000) }); } catch { throw new Error(`${s.name}: не відповідає`); }
  const html = await r.text().catch(() => '');
  const found = r.ok ? parseSite(html, url, { linkMatch: s.linkMatch }) : [];
  // закрито перевіркою «чи ти людина» (Cloudflare тощо) — не обходимо, а пропонуємо відкрити сайт самому
  if (!found.length && (!r.ok || isChallenge(html))) { const e = new Error(`${s.name}: сайт закритий перевіркою`); e.blocked = { name: s.name, url }; throw e; }
  const ql = q.toLowerCase();
  return found
    .sort((a, b) => (b.title.toLowerCase().includes(ql) ? 1 : 0) - (a.title.toLowerCase().includes(ql) ? 1 : 0)).slice(0, 6)
    .map(x => ({ src: s.name, title: x.title, img: x.img, year: yearOf(x.title), info: { page: x.href } }));
}
// рік і опис зі сторінки фільму на сайті
async function pageInfo(href) {
  const u = safeHttpUrl(href); if (!u) return {};
  const r = await fetch(u, { headers: H, signal: T(9000) });
  const html = await r.text();
  if (!r.ok) return {};
  const meta = n => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, 'i')); return m ? attr(m[0], 'content') : ''; };
  // опис: спершу сам текст на сторінці (AniTube — .my-text), далі мета-описи. Посилання з опису прибираємо — сайти дописують туди адреси скріншотів
  const body = (html.match(/<div[^>]+class=["'][^"']*\b(?:my-text|full-text|fdesc|film-desc|description)\b[^"']*["'][^>]*>([\s\S]{0,4000}?)<\/div>/i) || [])[1] || '';
  const noUrls = t => String(t || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  const desc = [strip(body), meta('description'), meta('og:description')].map(noUrls).find(x => x.length >= 15) || '';
  const pic = /\.(jpe?g|png|webp)(\?|$)/i, poster = safeHttpUrl(abs(meta('og:image'), u));
  // скріншоти: блок скрінів (AniTube — .story_screens, посилання на повні кадри) і адреси картинок з og:description
  const shots = [];
  const add = x => { const v = safeHttpUrl(abs(x, u)); if (v && pic.test(v) && v !== poster && !shots.includes(v) && !/mini|thumb|logo|avatar|icon/i.test(v.split('/').slice(-2).join('/'))) shots.push(v); };
  const box = (html.match(/class=["'][^"']*\b(?:story_screens|screens|screenshots|scrins|frames)\b[^"']*["'][^>]*>([\s\S]{0,6000}?)<\/div>/i) || [])[1] || '';
  for (const m of box.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)) add(m[1]);
  for (const m of String(meta('og:description')).matchAll(/https?:\/\/\S+/g)) add(m[0]);
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '', title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const seo = /дивитис|смотреть|онлайн|online|трейлер|безкоштовно|бесплатно|в хорошій якості|\bHD\b/i.test(desc);
  const yr = (html.match(/(?:Рік|Year)[^<:\d]{0,40}:\s*(?:<[^>]+>\s*)*((?:18|19|20)\d{2})/i) || [])[1];
  return { year: yearOf(strip(h1)) || yr || yearOf(strip(title)), about: seo ? '' : summary(desc), shots: shots.slice(0, 6) };
}

// порядок = порядок показу: головне джерело, далі українські сайти, далі Вікіпедія
function providers(type, q, o = {}) {
  const ss = SITES.filter(s => s.types.includes(type)).map(s => site(s, q));
  return {
    game: () => [steam(q), wiki(q, 'uk', 'відеогра'), enTitles(q).then(t => wiki(t[0] || q, 'en', 'video game'))],
    movie: () => [tmdb(q, 'movie', o.tmdbKey), ...ss, wiki(q, 'uk', 'фільм'), wiki(q, 'en', 'film')],
    series: () => [tmdb(q, 'tv', o.tmdbKey), ...ss, wiki(q, 'uk', 'серіал'), itunesTv(q), wiki(q, 'en', 'TV series')],
    anime: () => [...ss, tmdb(q, 'tv', o.tmdbKey), wiki(q, 'uk', 'аніме'), wiki(q, 'en', 'anime')],
    other: () => [wiki(q, 'uk', ''), wiki(q, 'en', '')],
  }[type in TYPES ? type : 'other']();
}
async function search(type, q, o = {}) {
  q = String(q || '').trim().slice(0, 120);
  if (!q) return { results: [], failed: [], blocked: [] };
  const results = [], failed = [], blocked = [], seen = new Set();
  const all = await Promise.allSettled(providers(type, q, o));
  all.forEach((r, order) => {
    if (r.status === 'rejected') { if (r.reason && r.reason.blocked) blocked.push(r.reason.blocked); else failed.push(String(r.reason && r.reason.message || r.reason).slice(0, 120)); return; }
    for (const it of r.value) if (it.img && !seen.has(it.img)) { seen.add(it.img); results.push({ ...it, order }); }
  });
  // рік чи опис бракує — беремо з іншого джерела з тією самою назвою
  for (const it of results) {
    const k = cleanTitle(it.title).toLowerCase();
    for (const o2 of results) {
      if (o2 === it || cleanTitle(o2.title).toLowerCase() !== k) continue;
      if (!it.year && o2.year) it.year = o2.year;
      if (o2.about && (!it.about || (foreign(it.about) && !foreign(o2.about)))) it.about = o2.about;
    }
  }
  return { results: results.slice(0, 30), failed, blocked };
}
async function info(i) {
  if (!i || typeof i !== 'object') return {};
  if (i.steam && /^\d{1,10}$/.test(String(i.steam))) return steamInfo(String(i.steam));
  if (i.page) return pageInfo(i.page);
  return {};
}
// посилання «пошукати самому» для сайтів, що ховаються за перевіркою
const links = (type, q) => SITES.filter(s => s.types.includes(type)).map(s => ({ name: s.name, url: siteUrl(s, q) }))
  .concat([{ name: 'Google Картинки', url: `https://www.google.com/search?tbm=isch&q=${enc(q + ' ' + ({ game: 'гра постер', movie: 'фільм постер', series: 'серіал постер', anime: 'аніме постер', other: '' })[type] || '')}` }]);

// ── шаблони постів ──
const TEMPLATES = {
  game: '🎮 <b>Граємо в «{title}»</b> ({year})\n\n<i>{about}</i>\n\n🗓 {date} о {time}\n{note}\n\n🔴 Приєднуйтесь: {link}',
  movie: '🎬 <b>Кіновечір: «{title}»</b> ({year})\n\n<i>{about}</i>\n\n🍿 {date} о {time} дивимось разом\n{note}\n\n🔴 Приєднуйтесь: {link}',
  series: '📺 <b>Серіал «{title}»</b> ({year})\n\n<i>{about}</i>\n\n🗓 {date} о {time} — дивимось нову серію\n{note}\n\n🔴 Приєднуйтесь: {link}',
  anime: '🌸 <b>Аніме-вечір: «{title}»</b> ({year})\n\n<i>{about}</i>\n\n🍡 {date} о {time} дивимось разом\n{note}\n\n🔴 Приєднуйтесь: {link}',
  other: '✨ <b>{title}</b>\n\n🗓 {date} о {time}\n{note}\n\n🔴 Приєднуйтесь: {link}',
};
const WD = ['у неділю', 'у понеділок', 'у вівторок', 'у середу', 'у четвер', 'у пʼятницю', 'у суботу'];
const kyivDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' });   // YYYY-MM-DD за київським часом
function fmtDate(iso, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
  const d = new Date(iso + 'T12:00:00Z'), t0 = new Date(kyivDay(now) + 'T12:00:00Z');
  const diff = Math.round((d - t0) / 864e5);
  if (diff === 0) return 'сьогодні';
  if (diff === 1) return 'завтра';
  return `${WD[d.getUTCDay()]}, ${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`;
}
const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// підпис: рядки з порожніми змінними (примітка, опис, посилання) прибираються цілком
function caption(tpl, v) {
  const t = TYPES[v.type] || TYPES.other;
  const vars = { emoji: t.emoji, action: t.action, title: esc(v.title), year: esc(v.year || ''), date: fmtDate(v.date), time: esc(v.time || ''), note: esc(v.note || ''), about: esc(String(v.about || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim()), link: esc(v.link || '') };
  const lines = String(tpl || '').split('\n').map(line => {
    const had = /\{\w+\}/.test(line);
    let empty = false;
    const out = line.replace(/\s*\(\{(\w+)\}\)/g, (m, k) => ((k in vars && !vars[k]) ? ((empty = true), '') : m))
      .replace(/\{(\w+)\}/g, (m, k) => (!(k in vars) ? m : vars[k] || ((empty = true), '')));
    if (['note', 'about', 'link'].some(k => line.includes(`{${k}}`) && !vars[k])) return null;
    if (had && empty && !/[\p{L}\p{N}]/u.test(out.replace(/<[^>]*>/g, ''))) return null;
    return out;
  }).filter(x => x !== null);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
// лише теги, які розуміє Telegram; решту прибираємо (захист від поламаної розмітки у своєму шаблоні)
const TAGS = /^(b|strong|i|em|u|ins|s|strike|del|a|code|pre|blockquote|tg-spoiler|span)$/i;
function safeHtml(html) {
  return String(html || '').replace(/<\/?([a-z][\w-]*)([^>]*)>/gi, (m, tag, rest) => {
    if (!TAGS.test(tag)) return '';
    if (m.startsWith('</')) return `</${tag.toLowerCase()}>`;
    if (/^a$/i.test(tag)) { const href = attr(rest, 'href'); return safeHttpUrl(href) ? `<a href="${esc(href)}">` : '<a>'; }
    if (/^span$/i.test(tag)) return /tg-spoiler/.test(rest) ? '<span class="tg-spoiler">' : '<span>';
    return `<${tag.toLowerCase()}>`;
  });
}
const textLen = html => unesc(String(html || '').replace(/<[^>]*>/g, '')).length;

// 🎮 для «Вгадай гру»: пошук гри і всі її скріни зі Steam
const steamSearch = q => steam(q);
async function steamShots(id) {
  const d = ((await getJSON(`https://store.steampowered.com/api/appdetails?appids=${enc(id)}&filters=screenshots`))[id] || {}).data || {};
  return (d.screenshots || []).map(x => safeHttpUrl(x.path_full)).filter(Boolean).slice(0, 20);
}
module.exports = { foreign, summary, steamSearch, steamShots, TYPES, SITES, TEMPLATES, search, info, links, caption, safeHtml, textLen, fmtDate, parseSite, isChallenge, firstSentence, kyivDay };
