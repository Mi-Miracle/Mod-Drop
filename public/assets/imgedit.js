/* Mod Drop — ✂️ «Обрізати й замазати»: маленький редактор картинки перед відправкою.
   MDImgEdit.open(src, { name, type, tr }) → Promise<File | null>
   src — Blob/File або URL (того ж походження, напр. /api/imgfetch?url=…).
   Інструменти: обрізати рамкою, пікселі, розмиття, зафарбувати. Усе робиться в браузері. */
(() => {
  const CSS = `
  .mdie { position: fixed; inset: 0; z-index: 120; display: flex; flex-direction: column; background: rgba(8,6,14,.94); backdrop-filter: blur(6px); color: #f3f0fa; font: 600 14px "Manrope", "Segoe UI", sans-serif; }
  .mdie-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,.08); }
  .mdie-top .ttl { font: 800 15px "Unbounded", "Manrope", sans-serif; margin-right: 6px; }
  .mdie-top .sp { flex: 1; }
  .mdie button { font: 700 13px "Manrope", "Segoe UI", sans-serif; color: #f3f0fa; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); border-radius: 11px; padding: 9px 12px; cursor: pointer; white-space: nowrap; }
  .mdie button:hover { background: rgba(255,255,255,.13); }
  .mdie button:disabled { opacity: .4; cursor: default; }
  .mdie button.on { background: #ffc531; color: #231700; border-color: transparent; }
  .mdie button.ok { background: #ffc531; color: #231700; border-color: transparent; }
  .mdie-tools { display: flex; gap: 6px; flex-wrap: wrap; }
  .mdie-stage { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; padding: 14px; overflow: hidden; }
  .mdie-stage canvas { max-width: 100%; max-height: 100%; touch-action: none; cursor: crosshair; border-radius: 8px; box-shadow: 0 10px 40px rgba(0,0,0,.6); background: repeating-conic-gradient(#2a2535 0 25%, #1d1a26 0 50%) 0 0 / 20px 20px; }
  .mdie-sel { position: absolute; pointer-events: none; border: 2px dashed #ffc531; background: rgba(255,197,49,.12); box-shadow: 0 0 0 9999px rgba(0,0,0,.35); display: none; }
  .mdie-sel.blur, .mdie-sel.pix, .mdie-sel.fill { box-shadow: none; }
  .mdie-hint { padding: 0 14px 12px; color: #a8a2b8; font-size: 12.5px; text-align: center; }
  .mdie-load { color: #a8a2b8; }
  @media (max-width: 640px) { .mdie-top { padding: 10px; } .mdie-top .ttl { width: 100%; } .mdie button { padding: 9px 10px; } }`;
  const TOOLS = [
    ['crop', '✂️ Обрізати'],
    ['pix', '▦ Пікселі'],
    ['blur', '💧 Розмити'],
    ['fill', '⬛ Зафарбувати'],
  ];
  const HINTS = {
    crop: 'Обведи рамкою те, що треба лишити — решта обріжеться.',
    pix: 'Обведи рамкою нік, обличчя чи особисте — замажеться квадратиками.',
    blur: 'Обведи рамкою, що розмити (спойлер, текст, особисте).',
    fill: 'Обведи рамкою, що повністю зафарбувати чорним.',
  };
  const MAX_SIDE = 4096, MAX_UNDO = 20;

  function loadImage(src) {
    return new Promise((ok, fail) => {
      const url = src instanceof Blob ? URL.createObjectURL(src) : src;
      const im = new Image();
      im.onload = () => { if (src instanceof Blob) URL.revokeObjectURL(url); ok(im); };
      im.onerror = () => { if (src instanceof Blob) URL.revokeObjectURL(url); fail(new Error('load')); };
      im.src = url;
    });
  }

  function open(src, { name = 'image.png', type = '', tr = s => s } = {}) {
    if (!document.getElementById('mdie-css')) { const st = document.createElement('style'); st.id = 'mdie-css'; st.textContent = CSS; document.head.appendChild(st); }
    return new Promise(resolve => {
      const root = document.createElement('div'); root.className = 'mdie';
      root.innerHTML = `<div class="mdie-top"><span class="ttl"></span><div class="mdie-tools"></div><span class="sp"></span>
        <button type="button" data-a="undo"></button><button type="button" data-a="reset"></button><button type="button" data-a="cancel"></button><button type="button" class="ok" data-a="done"></button></div>
        <div class="mdie-stage"><span class="mdie-load"></span></div><div class="mdie-hint"></div>`;
      root.querySelector('.ttl').textContent = tr('✂️ Обрізати й замазати');
      root.querySelector('[data-a=undo]').textContent = tr('↶ Скасувати');
      root.querySelector('[data-a=reset]').textContent = tr('⟲ Як було');
      root.querySelector('[data-a=cancel]').textContent = tr('✕ Закрити');
      root.querySelector('[data-a=done]').textContent = tr('✓ Готово');
      root.querySelector('.mdie-load').textContent = tr('Завантажую картинку…');
      const tools = root.querySelector('.mdie-tools'), stage = root.querySelector('.mdie-stage'), hint = root.querySelector('.mdie-hint');
      let tool = 'pix';
      for (const [k, l] of TOOLS) {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.t = k; b.textContent = tr(l);
        b.onclick = () => setTool(k); tools.appendChild(b);
      }
      function setTool(k) { tool = k; for (const b of tools.children) b.classList.toggle('on', b.dataset.t === k); hint.textContent = tr(HINTS[k]); }
      setTool(tool);
      document.body.appendChild(root);
      const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';

      let canvas, ctx, original, undo = [], changed = false;
      const finish = file => { document.removeEventListener('keydown', onKey, true); document.body.style.overflow = prevOverflow; root.remove(); resolve(file); };
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); finish(null); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); } };
      document.addEventListener('keydown', onKey, true);
      root.querySelector('[data-a=cancel]').onclick = () => finish(null);

      loadImage(src).then(im => {
        const k = Math.min(1, MAX_SIDE / Math.max(im.naturalWidth, im.naturalHeight));
        canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(im.naturalWidth * k)); canvas.height = Math.max(1, Math.round(im.naturalHeight * k));
        ctx = canvas.getContext('2d');
        ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
        original = snap();
        stage.innerHTML = ''; stage.appendChild(canvas);
        const sel = document.createElement('div'); sel.className = 'mdie-sel'; stage.appendChild(sel);
        wire(sel); updBtns();
      }).catch(() => {
        stage.querySelector('.mdie-load').textContent = tr('Не вдалося відкрити картинку. Завантаж її файлом і спробуй ще раз.');
        root.querySelector('[data-a=done]').disabled = true;
      });

      function snap() { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; }
      function restore(c) { canvas.width = c.width; canvas.height = c.height; ctx.drawImage(c, 0, 0); }
      function push() { undo.push(snap()); if (undo.length > MAX_UNDO) undo.shift(); changed = true; updBtns(); }
      function doUndo() { if (!undo.length) return; restore(undo.pop()); changed = undo.length > 0; updBtns(); }
      function updBtns() { root.querySelector('[data-a=undo]').disabled = !undo.length; root.querySelector('[data-a=reset]').disabled = !undo.length; }
      root.querySelector('[data-a=undo]').onclick = doUndo;
      root.querySelector('[data-a=reset]').onclick = () => { if (!undo.length) return; restore(original); undo = []; changed = false; updBtns(); };

      // ── дії над прямокутником r = {x, y, w, h} у пікселях картинки ──
      function apply(r) {
        if (r.w < 4 || r.h < 4) return;
        push();
        if (tool === 'crop') {
          const c = document.createElement('canvas'); c.width = r.w; c.height = r.h;
          c.getContext('2d').drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
          restore(c);
        } else if (tool === 'fill') {
          ctx.fillStyle = '#000'; ctx.fillRect(r.x, r.y, r.w, r.h);
        } else {
          // пікселі: зменшити без згладжування й розтягнути назад; розмиття: те саме, але зі згладжуванням і двічі
          const side = Math.max(canvas.width, canvas.height);
          const blk = tool === 'pix' ? Math.max(6, Math.round(side / 70)) : Math.max(10, Math.round(Math.min(r.w, r.h) / 6));
          const sw = Math.max(1, Math.round(r.w / blk)), sh = Math.max(1, Math.round(r.h / blk));
          const t = document.createElement('canvas'); t.width = sw; t.height = sh;
          const tc = t.getContext('2d'); tc.imageSmoothingEnabled = tool !== 'pix'; tc.imageSmoothingQuality = 'high';
          tc.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, sw, sh);
          if (tool === 'blur') { const t2 = document.createElement('canvas'); t2.width = Math.max(1, sw >> 1); t2.height = Math.max(1, sh >> 1); const c2 = t2.getContext('2d'); c2.imageSmoothingEnabled = true; c2.drawImage(t, 0, 0, t2.width, t2.height); tc.clearRect(0, 0, sw, sh); tc.drawImage(t2, 0, 0, sw, sh); }
          ctx.save(); ctx.imageSmoothingEnabled = tool !== 'pix'; ctx.imageSmoothingQuality = 'high';
          ctx.clearRect(r.x, r.y, r.w, r.h);
          ctx.drawImage(t, 0, 0, sw, sh, r.x, r.y, r.w, r.h); ctx.restore();
        }
      }

      function wire(sel) {
        let start = null, cur = null;
        const pt = e => {
          const b = canvas.getBoundingClientRect();
          return { x: Math.max(0, Math.min(canvas.width, (e.clientX - b.left) / b.width * canvas.width)), y: Math.max(0, Math.min(canvas.height, (e.clientY - b.top) / b.height * canvas.height)), cx: Math.max(b.left, Math.min(b.right, e.clientX)), cy: Math.max(b.top, Math.min(b.bottom, e.clientY)) };
        };
        const draw = () => {
          const s = stage.getBoundingClientRect();
          const l = Math.min(start.cx, cur.cx), t = Math.min(start.cy, cur.cy);
          Object.assign(sel.style, { display: 'block', left: (l - s.left) + 'px', top: (t - s.top) + 'px', width: Math.abs(cur.cx - start.cx) + 'px', height: Math.abs(cur.cy - start.cy) + 'px' });
          sel.className = 'mdie-sel ' + tool;
        };
        canvas.addEventListener('pointerdown', e => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); start = cur = pt(e); draw(); });
        canvas.addEventListener('pointermove', e => { if (!start) return; cur = pt(e); draw(); });
        const up = e => {
          if (!start) return; cur = pt(e); sel.style.display = 'none';
          const x = Math.round(Math.min(start.x, cur.x)), y = Math.round(Math.min(start.y, cur.y));
          const r = { x, y, w: Math.round(Math.max(start.x, cur.x)) - x, h: Math.round(Math.max(start.y, cur.y)) - y };
          start = null; apply(r);
        };
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', () => { start = null; sel.style.display = 'none'; });
      }

      root.querySelector('[data-a=done]').onclick = () => {
        if (!canvas) return finish(null);
        if (!changed) return finish(null);
        // прозорість лишаємо (PNG), фото без прозорості — JPEG, щоб файл був легшим
        const keepPng = /png|webp|gif/i.test(type) || /\.(png|webp|gif)$/i.test(name);
        const mime = keepPng ? 'image/png' : 'image/jpeg';
        canvas.toBlob(b => {
          if (!b) return finish(null);
          const base = String(name || 'image').replace(/\.[^.]+$/, '') || 'image';
          finish(new File([b], `${base}-edit.${keepPng ? 'png' : 'jpg'}`, { type: mime }));
        }, mime, 0.92);
      };
    });
  }

  window.MDImgEdit = { open };
})();
