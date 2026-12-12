// 🌐 Переклад сторінок поза панеллю (налаштування, «Тільки для тебе», помічник) — ті самі ключі, що й у панелі.
// Мова спільна з панеллю (localStorage md_lang). Кнопка «EN / UA» додається у правий верхній кут.
(() => {
  let lang = 'uk'; try { lang = localStorage.getItem('md_lang') || 'uk'; } catch {}
  const D = window.MD_EN || {};
  const tr = s => { if (lang !== 'en' || s == null) return s; const k = String(s).trim(); return D[k] ? String(s).replace(k, D[k]) : s; };
  function scan(root) {
    if (lang !== 'en') return;
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT); let n; const list = [];
    while ((n = w.nextNode())) list.push(n);
    for (const node of list) { const k = node.nodeValue.trim(); if (k && D[k]) node.nodeValue = node.nodeValue.replace(k, D[k]); }
    (root || document.body).querySelectorAll('[placeholder],[title]').forEach(el => { for (const a of ['placeholder', 'title']) { const v = el.getAttribute(a); if (v && D[v.trim()]) el.setAttribute(a, D[v.trim()]); } });
  }
  function start() {
    document.documentElement.lang = lang;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'md-lang'; b.textContent = lang === 'en' ? 'UA' : 'EN'; b.title = 'Мова / Language';
    b.onclick = () => { try { localStorage.setItem('md_lang', lang === 'en' ? 'uk' : 'en'); } catch {} location.reload(); };
    const st = document.createElement('style'); st.textContent = '.md-lang{position:fixed;top:10px;right:10px;z-index:200;font:800 12px system-ui,sans-serif;padding:6px 10px;border-radius:10px;border:1px solid rgba(0,0,0,.15);background:rgba(255,250,240,.9);color:#2b1d13;cursor:pointer}';
    document.head.appendChild(st); if (!document.body.dataset.noLang) document.body.appendChild(b);
    if (lang !== 'en') return;
    scan();
    let q = false;
    new MutationObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; scan(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  window.MDI18N = { tr, scan, lang };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
