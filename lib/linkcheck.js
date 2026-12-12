// 🛡 Перевірка посилань перед показом на стрімі (і перед QR-кодом): відомі фішингові адреси + підробки під популярні сайти.
// Списки беруться з відкритих джерел (OpenPhish, URLhaus, Phishing Army) раз на добу й лежать у data/linkcheck.json.
const fs = require('fs');
const path = require('path');

const FEEDS = [
  { name: 'OpenPhish', url: 'https://openphish.com/feed.txt', kind: 'urls' },
  { name: 'URLhaus', url: 'https://urlhaus.abuse.ch/downloads/hostfile/', kind: 'hosts' },
  { name: 'Phishing Army', url: 'https://phishing.army/download/phishing_army_blocklist.txt', kind: 'domains' },
];
// справжні домени, під які найчастіше підробляють посилання в чатах стрімерів
const BRANDS = {
  twitch: ['twitch.tv', 'twitch.com', 'twitchcdn.net', 'twitchapps.com'],
  steam: ['steampowered.com', 'steamcommunity.com', 'steamstatic.com', 'steam.tv', 's.team'],
  steamcommunity: ['steamcommunity.com'], steampowered: ['steampowered.com'],
  discord: ['discord.com', 'discord.gg', 'discordapp.com', 'discord.media'],
  youtube: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'],
  google: ['google.com', 'google.com.ua', 'goo.gl', 'googleusercontent.com'],
  telegram: ['telegram.org', 't.me', 'telegram.me'],
  monobank: ['monobank.ua', 'monobank.com.ua'], privat24: ['privat24.ua', 'privatbank.ua'],
  paypal: ['paypal.com', 'paypal.me'], epicgames: ['epicgames.com'], instagram: ['instagram.com'],
  tiktok: ['tiktok.com'], facebook: ['facebook.com', 'fb.com', 'fb.me'], roblox: ['roblox.com'],
  faceit: ['faceit.com'], csgo: [], dota: [], valorant: ['playvalorant.com'], riotgames: ['riotgames.com'],
  donatello: ['donatello.to'], diaka: ['diaka.ua'], streamelements: ['streamelements.com'], streamlabs: ['streamlabs.com'],
};
const ALL_OFFICIAL = new Set(Object.values(BRANDS).flat());
const BAIT = /gift|nitro|drop|free|promo|login|verif|giveaway|skin|trade|bonus|airdrop|claim|reward|auth|secure|support|wallet/i;

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const norm = s => s.toLowerCase().replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/[1!|]/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/7/g, 't').replace(/4/g, 'a').replace(/[^a-z]/g, '');
const officialHost = h => [...ALL_OFFICIAL].some(d => h === d || h.endsWith('.' + d));

class LinkCheck {
  constructor(dataDir) { this.file = path.join(dataDir, 'linkcheck.json'); this.hosts = new Set(); this.urls = new Set(); this.at = 0; this.count = 0; this.sources = []; this.load(); }
  load() {
    try { const j = JSON.parse(fs.readFileSync(this.file, 'utf8')); this.hosts = new Set(j.hosts || []); this.urls = new Set(j.urls || []); this.at = j.at || 0; this.sources = j.sources || []; this.count = this.hosts.size + this.urls.size; } catch {}
  }
  async refresh(force) {
    if (!force && Date.now() - this.at < 20 * 3600 * 1000) return false;
    const hosts = new Set(), urls = new Set(), sources = [];
    for (const f of FEEDS) {
      try {
        const r = await fetch(f.url, { headers: { 'User-Agent': 'ModDrop-LinkCheck' }, signal: AbortSignal.timeout(20000) });
        if (!r.ok) continue;
        const text = await r.text(); let n = 0;
        for (let line of text.split(/\r?\n/)) {
          line = line.trim(); if (!line || line.startsWith('#')) continue;
          if (f.kind === 'urls') { const u = canon(line); if (u) { urls.add(u.full); n++; } }
          else { const h = (f.kind === 'hosts' ? line.split(/\s+/)[1] : line) || ''; if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(h) && !officialHost(h.toLowerCase())) { hosts.add(h.toLowerCase()); n++; } }
        }
        sources.push({ name: f.name, n });
      } catch {}
    }
    if (!sources.length) return false;
    this.hosts = hosts; this.urls = urls; this.at = Date.now(); this.sources = sources; this.count = hosts.size + urls.size;
    try { fs.writeFileSync(this.file, JSON.stringify({ at: this.at, sources, hosts: [...hosts], urls: [...urls] })); } catch {}
    return true;
  }
  // { ok: true } або { ok: false, why }
  check(raw) {
    const u = canon(raw); if (!u) return { ok: true };
    const h = u.host;
    if (this.urls.has(u.full) || this.hosts.has(h) || [...parents(h)].some(p => this.hosts.has(p))) return { ok: false, why: `${h} — у списку фішингових і шкідливих сайтів` };
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':')) return { ok: false, why: `посилання на голу IP-адресу (${h}) — так часто маскують шкідливі сайти` };
    if (u.userinfo) return { ok: false, why: 'у посиланні сховано іншу адресу (символ @) — класичний фішинговий трюк' };
    if (officialHost(h)) return { ok: true };
    if (h.split('.').some(p => p.startsWith('xn--'))) return { ok: false, why: `${h} написано схожими літерами іншої абетки — схоже на підробку` };
    const labels = h.split('.').slice(0, -1);
    for (const lab of labels) {
      const n = norm(lab); if (n.length < 4) continue;
      for (const b of Object.keys(BRANDS)) {
        if (b.length < 5 && n !== b) continue;
        // точна копія назви на чужому домені, одна-дві зміни в літерах, або «бренд + приманка» (twitch-drops, discord-nitro, steam-gift)
        const close = n === b || (lev(n, b) <= (b.length >= 8 ? 2 : 1)) || (n.includes(b) && n !== b && BRANDS[b].length && BAIT.test(lab));
        if (close) return { ok: false, why: `${h} схожий на ${BRANDS[b][0] || b}, але це не він — схоже на підробку` };
      }
    }
    return { ok: true };
  }
  status() { return { at: this.at, count: this.count, sources: this.sources }; }
}
function canon(raw) {
  try {
    const x = new URL(String(raw).trim());
    if (!/^https?:$/.test(x.protocol)) return null;
    const host = x.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '').replace(/^\[|\]$/g, '');
    return { host, userinfo: !!(x.username || x.password), full: (x.protocol + '//' + x.hostname.toLowerCase() + x.pathname.replace(/\/+$/, '') + x.search).replace(/^https?:\/\/(www\.)?/, '') };
  } catch { return null; }
}
function* parents(h) { const p = h.split('.'); for (let i = 1; i < p.length - 1; i++) yield p.slice(i).join('.'); }
const URL_RE = /https?:\/\/[^\s<>"'«»]+/gi;
const findUrls = text => String(text || '').match(URL_RE) || [];

module.exports = { LinkCheck, findUrls, canon };
