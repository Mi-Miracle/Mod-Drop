// Панель Mod Drop — частина «10-send». Усі частини склеюються по порядку в /assets/panel.js (одна спільна область видимості).
  // ═════ надсилання ═════
  async function send() {
    if ($('sendBtn').disabled) return;
    if (type === 'draw') return sendDraft();
    if (outbox) return toast('Спершу має піти дроп, що чекає мережі', true);
    const fd = new FormData();
    fd.append('cid', rid());
    fd.append('type', type);
    fd.append('note', $('note').value);
    fd.append('duration', $('duration').value);
    fd.append('size', size);
    fd.append('pos', pos);
    fd.append('scale', String(scale));
    fd.append('frame', frame);
    if (pos === 'custom') { fd.append('cx', String(cx)); fd.append('cy', String(cy)); }
    fd.append('fx', $('fx').value);
    if (nowBody().now) fd.append('now', '1');
    if ($('privChk').checked) fd.append('private', '1');
    if (coopWanted()) fd.append('coop', '1');
    if (rehearseOn) fd.append('rehearsal', '1');
    if (type === 'text' && tplSel && tplSelMatches()) fd.append('via', 'template');
    if (type === 'text' && $('ttsChk').checked) fd.append('tts', $('ttsVoice').value);
    if (type === 'fav') {
      if (!favSel) return;
      $('sendBtn').disabled = true;
      return api(`/api/favorites/${favSel}/send`, { json: nowBody() }).then(r => toast(sentMsg(r))).catch(e => toast(e.message, true)).finally(() => updateSend());
    }
    if (type === 'image' || type === 'gif' || type === 'video' || type === 'audio') {
      if (files[type]) {
        let f = files[type];
        if (type === 'image' && f.size > 1.5e6) { $('sendBtn').disabled = true; $('sendTxt').textContent = tr('🗜 Стискаю фото…'); f = await shrinkImage(f); updateSend(); }
        fd.append('file', f, f.name || `paste.${(f.type.split('/')[1] || 'bin')}`);
      }
      else fd.append('url', urlOf(type));
      if (type === 'video' || type === 'audio') {
        fd.append('start', parseTime(opt(type + '.start')));
        fd.append('end', parseTime(opt(type + '.end')));
        fd.append('volume', '100');
        if (type === 'video') fd.append('muted', opt('video.muted') ? '1' : '0');
        if (type === 'audio') { fd.append('title', opt('audio.title')); fd.append('artist', opt('audio.artist')); }
      }
    } else if (type === 'text') {
      fd.append('title', opt('text.title')); fd.append('text', opt('text.text'));
    } else if (type === 'article') {
      fd.append('url', urlOf('article')); fd.append('title', opt('article.title')); fd.append('description', opt('article.description')); fd.append('mode', artMode);
    }

    const btn = $('sendBtn'), prog = $('prog');
    btn.disabled = true; $('sendTxt').textContent = tr('Надсилаю…');
    prog.hidden = !files[type]; prog.value = 0;
    const sentType = type;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/show');
    xhr.timeout = 120000;
    xhr.upload.onprogress = e => { if (e.lengthComputable) prog.value = e.loaded / e.total * 100; };
    const done = () => { prog.hidden = true; updateSend(); };
    // обрив зв'язку: дроп іде в «скриньку» і відправиться сам, коли мережа повернеться
    const lost = () => {
      done();
      if (fd.get('rehearsal')) return toast('Немає зв\'язку з сервером', true);
      const draft = draftItem();
      outbox = { entries: [...fd.entries()], at: Date.now(), login: me.login, type: sentType, label: draft && draft !== 'loading' ? itemLabel(draft) : '', fresh: true };
      obTries = 0; obPut({ ...outbox, fresh: false }); obShow(); obSchedule();
      toast('📶 Немає зв\'язку — дроп відправиться сам, щойно мережа повернеться', true);
    };
    xhr.onload = () => {
      if (xhr.status === 0 || xhr.status === 502 || xhr.status === 503 || xhr.status === 504) return lost();
      done();
      let j = {}; try { j = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status === 401) return location.reload();
      if (xhr.status !== 200) return toast(j.error || 'Помилка', true);
      afterSent(j); if (!j.held) coopResultToast(j);
      flyFlower();
      setTimeout(loadRanks, 400);
      tplSel = null; renderTemplates();
      resetForm(sentType);
    };
    xhr.onerror = lost; xhr.ontimeout = lost;
    xhr.send(fd);
  }
})();
