// 跟車與列車共用 RailStoriesUI 的播放器。上下車只切換字幕位置，不重建音訊。
(() => {
  'use strict';
  const api = window.RailStoriesUI?.ride;
  if (!api) return;
  const R = window.RailStories, T = window.RideTransport;
  if (!T) return;
  const ui = (zh, en, ja, ko) => ({ en, ja, ko }[document.documentElement.lang] || zh);
  const text = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  const el = (tag, value) => {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    return node;
  };
  let frame = null, panel = null;
  function position(previous) {
    const s = T.snapshot();
    if (!s) return null;
    if (s.train) return s.ready && !s.seeking ? s : {};
    const core = s.frame?.contentWindow?.core90;
    const ln = s.hit?.ln || previous?.ln;
    if (!ln) return {};
    const dir = core?.line?.id?.at(-1);
    const routeDirection = dir === 'a' ? 1 : dir === 'b' ? -1 : previous?.routeDirection;
    const next = s.stops.length ? s.next : core?.line.stations[core.leg+1]?.name || s.next;
    return {metro:{ ln, next, routeDirection, at:Date.now(),
      dest:s.stops.at(-1)?.name || previous?.dest, done:s.seekable && s.sec >= s.end }};
  }
  function showList() {
    window.RideExplore?.open('settings');
    if (!panel?.root.isConnected) return;
    panel.list.open = true;
    const active = panel.list.querySelector('[aria-current=true]') || panel.list.querySelector('summary');
    active.focus({preventScroll:true});
    active.scrollIntoView({block:'nearest'});
  }
  function apply(s) {
    if (!s?.ready) {
      frame = panel = null;
      return;
    }
    const doc = s.frame.contentDocument;
    if (frame?.doc !== doc) {
      const get = id => doc.getElementById(id);
      frame = {doc, toggle:get('storyToggle'), list:get('storyList'), cap:get('storyCaption'),
        label:get('storyLabel'), page:get('storyPage'), body:get('storyText')};
      // 車包換段時仍會綁定自己的獨立試乘選單。嵌入頁只用主站選單。
      const w = s.frame.contentWindow;
      if (w.storyUI50) w.storyUI50.bind = () => {};
      frame.toggle.onclick = api.toggle;
      frame.list.onclick = showList;
      // 台鐵跨線車包隱藏的是單線試乘清單，此處改用整班車的地圖資料。
      frame.list.style.removeProperty('display');
      frame.list.removeAttribute('aria-controls');
      text(frame.toggle, ui('故事','Story','物語','이야기'));
      text(frame.list, ui('清單','List','一覧','목록'));
      frame.toggle.setAttribute('aria-label', t('沿線小故事'));
      frame.list.setAttribute('aria-label', t('沿途故事'));
    }
    if (!s.seeking) api.tick();
  }
  function paint(p) {
    if (!frame) return;
    const {auto, follow} = api.settings();
    frame.toggle.setAttribute('aria-pressed', String(auto));
    frame.cap.hidden = !p;
    if (p) {
      const {index, pages, cap, pass} = p;
      frame.cap.lang = cap.story.lang === 'zh' ? 'zh-TW' : cap.story.lang;
      frame.cap.dataset.id = pass.story.id;
      frame.cap.dataset.page = index;
      text(frame.label, index ? cap.story.name : cap.tag);
      text(frame.page, (index+1)+' / '+pages.length);
      api.fillCap(frame.body, pages[index] || '', cap.story.lang);
    } else {
      delete frame.cap.dataset.id;
      delete frame.cap.dataset.page;
      text(frame.body, '');
    }
    if (panel?.root.isConnected && document.getElementById('rxSheet')?.open) panel.sync(follow,p);
  }
  function mount(root, snapshot) {
    if (!snapshot?.ready) return;
    const style = el('style');
    style.textContent = `
      #rxStories{display:grid;gap:4px}
      #rxStories .rs-row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;font-size:14px;font-weight:700}
      #rxStories .rs-row>span{overflow-wrap:anywhere}
      #rxStories .rs-row input{width:46%;height:44px;accent-color:var(--rx-accent);margin:0}
      body.music-volume-unavailable #rxStories .rs-vol{display:none}
      #rxStories .rs-row select{width:46%;height:44px;padding:4px 24px 4px 8px;appearance:none;-webkit-appearance:none;font:inherit;border:1px solid var(--rx-edge);border-radius:11px;color:inherit;background:var(--paper,#fff)}
      #rxStories label:has(select){position:relative}
      #rxStories label:has(select)::after{content:'';pointer-events:none;position:absolute;right:12px;top:16px;width:7px;height:7px;border-right:2px solid;border-bottom:2px solid;transform:rotate(45deg)}
      #rxSheet #rxStories button{background:var(--rx-soft)}
      #rxSheet #rxStories button[aria-checked=true],#rxSheet #rxStories button.rs-voice{background:#146559;color:white}
      #rxStories details{border-top:1px solid var(--rx-edge)}
      #rxStories summary{min-height:44px;cursor:pointer;font-weight:700;line-height:1.4;padding:11px 2px;overflow-wrap:anywhere}
      #rxStories summary small{display:block;color:var(--rx-hint);font-weight:500;line-height:1.4;margin:3px 0 0 16px}
      #rxStories summary[aria-current=true]{color:var(--rx-accent)}
      #rxStories summary[aria-current=true] small{color:inherit}
      #rxStories article{padding:0 5px 12px 16px;line-height:1.65;overflow-wrap:anywhere}
      #rxStories article p{margin:0 0 9px;white-space:pre-line}
      #rxStories article button{width:100%}
    `;
    const main = el('button'), list = el('details'), title = el('summary');
    main.type = 'button';
    main.className = 'rs-row';
    main.setAttribute('role','switch');
    main.append(el('span',t('沿線小故事')),el('span'));
    main.onclick = api.toggle;
    root.replaceChildren(style,main);
    root.setAttribute('data-i18n-skip','');
    function row(name,input) {
      const label = el('label');
      label.className = 'rs-row';
      input.setAttribute('aria-label',name);
      label.append(el('span',name),input);
      root.append(label);
      return label;
    }
    const volume = el('input');
    volume.type='range'; volume.min='0'; volume.max='100';
    volume.oninput = () => api.setVolume(+volume.value/100);
    row(t('朗讀音量'),volume).classList.add('rs-vol');
    const language = { zh:'中文', en:'英文', ja:'日文', ko:'韓文' };
    function choose(label, values, name, change) {
      const picker = el('select');
      for (const v of values) picker.add(new Option(t(name(v)),v));
      picker.onchange = () => { change(picker.value); api.tick(); };
      row(t(label),picker);
      return picker;
    }
    const voice = choose('朗讀的語言',R.LANGS,v=>language[v],v=>api.language(false,v));
    const speaker = choose('朗讀聲音',R.VOICES,R.voiceLabel,api.pickVoice);
    const caption = choose('字幕的語言',R.LANGS,v=>language[v],v=>api.language(true,v));
    list.append(title);
    root.append(list);
    let passes, rows;
    function sync(follow,p) {
      const opt = api.settings();
      main.setAttribute('aria-checked',String(opt.auto));
      text(main.lastChild,opt.auto ? ui('開啟','On','オン','켬') : ui('關閉','Off','オフ','끔'));
      if (document.activeElement !== volume) volume.value = Math.round(opt.volume*100);
      voice.value = opt.voice; caption.value = opt.caption; speaker.value = opt.speaker;
      const paid = api.hasPass();
      for (const o of speaker.options) {
        o.disabled = !paid && o.value !== R.defaultVoice(opt.voice);
        text(o,t(R.voiceLabel(o.value)) + (o.disabled ? ' · '+t('通行證') : ''));
      }
      if (passes !== follow?.passes || !rows) {
        passes = follow?.passes;
        rows = [];
        list.replaceChildren(title);
        text(title,t('沿途故事')+' · '+t('{n} 則',{n:follow?.count||0}));
        if (!passes?.length) list.append(el('p',ui('這班車目前沒有沿途故事。','No stories on this route.','この列車の沿線の話はありません。','이 열차의 노선 이야기가 없습니다.')));
        for (const pass of passes || []) {
          const item=el('details'), head=el('summary',pass.story.name), note=el('small'), read=el('button');
          item.dataset.storyId=pass.story.id;
          read.type='button';
          read.className='rs-voice';
          read.onclick=()=>{
            if (frame?.cap.dataset.id===pass.story.id && api.settings().auto) api.close();
            else api.read(pass);
          };
          const article=el('article');
          article.append(el('p',pass.text),read);
          head.append(note); item.append(head,article); list.append(item);
          rows.push({pass,head,note,read});
        }
      }
      for(const {pass,head,note,read} of rows) {
        const state=follow.state(pass),active=p?.pass.story.id===pass.story.id;
        head.setAttribute('aria-current',String(active || state==='now'));
        text(note,t(state==='now'?'現在':state==='ahead'?'接下來':'經過了')+' · '+pass.tag);
        text(read,active && !p.trial ? ui('停止朗讀','Stop reading','読み上げを停止','읽기 중지') : ui('朗讀這則故事','Read aloud','読み上げる','읽어 주기'));
      }
    }
    panel={root,list,sync};
    sync(api.settings().follow, null);
    api.tick();
  }
  window.RideStories = { apply, mount, position, paint };
})();
