// 列車視角最下面的路程條，樣子照車門上方的路線圖：一站一格等距排，圓圈裡是還要幾分，下面是站名和到站時刻。
// 畫在車窗頁的 #l90bar 裡。網站由 explore.js 每 0.3 秒叫一次 sync，可以點站跳過去、拖列車調時間；App 的車窗頁自己跑，只看不跳。
window.RideStrip = (() => {
  'use strict';
  const tx = (zh, en, ja, ko) => ({ en, ja, ko })[I18N_LANG] || zh, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const STEP = { en: 84, ko: 70 }, IDLE = 6000; // 滑去看別站，放著 6 秒就捲回列車這裡
  const hm = sec => [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60].map(x => String(x).padStart(2, '0')).join(':');
  const CSS = `
  body #controls.rs-in{align-items:center}
  #controls.rs-in #l90bar.rs-on{align-self:stretch;flex:1 1 0;height:auto;min-height:66px;min-width:0;pointer-events:auto!important;touch-action:pan-x;cursor:default}
  #l90bar.rs-on>:not(.rs){display:none!important}
  .rs{position:absolute;inset:0;--rs-paper:var(--rx-paper,var(--paper,#fffdf6));--rs-ink:var(--rx-ink-strong,var(--ink-strong,#3a3226));--rs-line:var(--rx-line,var(--line,#c9b98f));--rs-dim:var(--rx-muted,var(--muted,#6b5f4a));--rs-red:var(--rx-red,var(--red,#c8372d));color:var(--rs-ink)}
  .rs *{box-sizing:border-box}
  .rs-view{position:absolute;inset:0;overflow:auto hidden;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-x;-webkit-user-select:none;user-select:none}
  .rs-view::-webkit-scrollbar{display:none}
  .rs-row{position:relative;height:100%}
  .rs-band{position:absolute;top:13px;height:8px;border-radius:4px;background:var(--rs-c)}
  .rs-band.went{background:var(--rs-line)}
  .rs .rs-stop{position:absolute;top:0;height:100%;min-width:0;min-height:0;margin:0;padding:4px 2px 0;display:flex;flex-direction:column;align-items:center;border:0;border-radius:8px;background:none!important;color:inherit;font:inherit;box-shadow:none;text-align:center}
  .rs button.rs-stop{cursor:pointer}
  .rs button.rs-stop:focus-visible{outline:2px solid currentColor;outline-offset:-3px}
  .rs-stop i{flex:none;display:grid;place-items:center;height:26px;min-width:26px;padding:0 3px;border:3px solid var(--rs-c);border-radius:13px;background:var(--rs-paper);color:var(--rs-ink);font-style:normal;font-size:12px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}
  .rs-stop i:empty:not(.far){width:18px;min-width:18px;height:18px;margin:4px 0;padding:0}
  .rs-stop b{width:100%;margin-top:1px;font-size:13px;font-weight:700;line-height:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rs-stop time{font-size:11px;font-weight:600;line-height:14px;color:var(--rs-dim);font-variant-numeric:tabular-nums;white-space:nowrap}
  .rs-stop.last i{box-shadow:0 0 0 2px var(--rs-paper),0 0 0 4px var(--rs-c)}
  .rs-stop.went{color:var(--rs-dim)}
  .rs-stop.went i{border-color:var(--rs-line)}
  .rs-stop.next i{padding:0 7px;border-color:var(--rs-red);background:var(--rs-red);color:#fffdf6}
  .rs-stop.next i:empty:not(.far){padding:0}
  .rs-stop.next b,.rs-stop.next time,.rs-stop.here b,.rs-stop.here time{color:var(--rs-red)}
  .rs-stop.here i{visibility:hidden}
  .rs-car{position:absolute;top:-5px;left:-22px;width:44px;height:44px;z-index:2;transition:transform .32s linear;pointer-events:none;touch-action:none}
  .rs-car.grab{pointer-events:auto;cursor:grab}
  .rs-car.held{transition:none;cursor:grabbing}
  .rs-car::before{content:"";position:absolute;left:9px;top:13px;width:28px;height:18px;background:var(--rs-paper);clip-path:polygon(0 0,66% 0,100% 50%,66% 100%,0 100%)}
  .rs-car::after{content:"";position:absolute;left:11px;top:15px;width:23px;height:14px;background:var(--rs-red);clip-path:polygon(0 0,66% 0,100% 50%,66% 100%,0 100%)}
  .rs-end{position:absolute;right:0;top:0;bottom:0;background:var(--rs-paper);transition:opacity .2s}
  .rs-end[hidden]{display:block!important;opacity:0;pointer-events:none;visibility:hidden}
  .rs-end::before{content:"";position:absolute;right:100%;top:0;bottom:0;width:22px;background:linear-gradient(90deg,transparent,var(--rs-paper))}
  .rs-end::after{content:"";position:absolute;left:0;top:14px;width:calc(50% - 12px);height:6px;background:radial-gradient(circle,var(--rs-c) 2.4px,transparent 2.9px) 0 0/8px 6px repeat-x}
  .rs-end .rs-stop{left:0;right:0;width:100%}
  .rs-key{position:absolute!important;inset:0;width:100%;height:100%;margin:0;opacity:0;pointer-events:none;z-index:3}
  .rs.rs-focus{outline:2px solid var(--rx-navy,var(--navy,#2a4a73));outline-offset:-2px;border-radius:10px}
  .rs-ask{position:absolute;bottom:calc(100% + 12px);left:0;z-index:6;display:flex;gap:6px;padding:6px;border-radius:14px;background:var(--rs-paper);box-shadow:0 4px 18px rgba(0,0,0,.3);white-space:nowrap}
  .rs-ask[hidden]{display:none!important}
  .rs .rs-ask button{min-height:44px;min-width:0;margin:0;padding:0 14px!important;border:1px solid var(--rs-line);border-radius:22px!important;background:transparent;color:var(--rs-ink);font:inherit;font-size:14px;font-weight:700;box-shadow:none;cursor:pointer}
  .rs .rs-ask button.off{border-color:var(--rs-red);background:var(--rs-red)!important;color:#fffdf6!important}
  .rs .rs-ask button:focus-visible{outline:2px solid var(--rs-ink);outline-offset:1px}
  .rs-ask p{margin:0;padding:7px 10px;font-size:14px;font-weight:700;line-height:1.4;white-space:normal}
  .rs-stop.get b{text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px}
  @media(min-width:661px) and (min-height:481px){body #controls.rs-in{width:min(940px,calc(100vw - 260px));max-width:none;flex-wrap:nowrap}}
  @media(max-width:560px) and (orientation:portrait){
    body.s22ride #controls.rs-in #speed.rs-speed{flex:0 0 40px;width:40px;padding:0;text-align:center;font-size:11px;line-height:1.25;white-space:normal}
    body.s22ride #controls.rs-in #l90bar.rs-on{flex:1 0 calc(100% - 48px);margin:0 0 2px}}
  @media(max-height:480px){#controls.rs-in #l90bar.rs-on{min-height:48px}.rs-stop time{display:none}}
  @media(prefers-reduced-motion:reduce){.rs-car,.rs-end{transition:none}}`;

  const el = (d, tag, name = '') => { const e = d.createElement(tag); if (name) e.className = name; return e; };
  const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  const place = (s, name) => typeof stationName === 'function' ? stationName(name, s.hit?.ln?._sys || s.sys) : name;

  // 這班車停哪些站、車在哪兩站之間。有時刻就照時刻，官方即時的捷運沒有整班時刻，只照位置
  function read(s) {
    if (s.stops?.length > 1) {
      let own = seen.get(s.stops); if (!own) seen.set(s.stops, own = s.stops.filter(x => x.stop));
      if (own.length > 1) return { key: s.stops, stops: own, timed: true, ...spot(own, s.sec) };
    }
    const w = s.frame.contentWindow, at = w.line90?.where?.(), trip = w.trip23; if (!at) return null;
    const legs = trip?.legs, line = w.core90?.line, all = legs?.length ? [legs[0].a, ...legs.map(l => l.b)] : line?.stations, key = legs || line; if (!(all?.length > 1)) return null;
    let own = seen.get(key); if (!own) seen.set(key, own = all.map((x, n) => ({ name: x.name, n, stop: legs ? x.stop : true })).filter((x, i) => x.stop || !i || i === all.length - 1));
    const leg = legs ? trip.step.index : at.leg, c = at.c, run = c.r, f = at.t <= 0 ? 0 : at.t >= run ? 1 : clamp((c.s(at.t) - (c.A || 0)) / Math.max(1, c.L - (c.A || 0)), 0, 1), x = leg + f;
    let i = own.findLastIndex(o => o.n <= x + 1e-6); i = clamp(i, 0, own.length - 1); const a = own[i], b = own[i + 1];
    return { key, stops: own, timed: false, i, f: b ? clamp((x - a.n) / (b.n - a.n), 0, 1) : 0, here: Math.abs(x - a.n) < 1e-6 };
  }
  const seen = new WeakMap();
  function spot(stops, sec) {
    let i = stops.findLastIndex(x => x.arr <= sec); if (i < 0) return { i: 0, f: 0, here: true };
    const a = stops[i], b = stops[i + 1]; if (!b || sec <= a.dep) return { i, f: 0, here: true };
    return { i, f: clamp((sec - a.dep) / Math.max(1, b.arr - a.dep), 0, 1), here: false };
  }
  // 條上的位置（第幾格，可帶小數）換回這班車的時刻
  const secAt = (stops, x) => { const i = clamp(Math.floor(x), 0, stops.length - 1), a = stops[i], b = stops[i + 1]; return b ? a.dep + (b.arr - a.dep) * clamp(x - i, 0, 1) : a.arr; };

  let ui = null;
  function build(host, s, t, act) {
    const d = host.ownerDocument; if (!d.getElementById('rsStyle')) { const css = el(d, 'style'); css.id = 'rsStyle'; css.textContent = CSS; d.head.append(css); }
    host.querySelector(':scope>.rs')?.remove(); host.classList.add('rs-on'); host.parentElement.classList.add('rs-in'); d.getElementById('speed')?.classList.add('rs-speed');
    host.setAttribute('role', 'group'); host.setAttribute('aria-label', tx('本班行程', 'This trip', '行程', '여정')); for (const k of ['aria-valuenow', 'aria-valuemin', 'aria-valuemax']) host.removeAttribute(k);
    const root = el(d, 'div', 'rs'), view = el(d, 'div', 'rs-view'), row = el(d, 'div', 'rs-row'), went = el(d, 'div', 'rs-band went'), band = el(d, 'div', 'rs-band'), car = el(d, 'div', 'rs-car'), end = el(d, 'div', 'rs-end');
    const jump = act?.seek && t.timed, tap = jump || !!act?.alight, tag = tap ? 'button' : 'div';
    const cell = (x, last) => { const e = el(d, tag, 'rs-stop' + (last ? ' last' : '')), n = el(d, 'i'), b = el(d, 'b'), time = el(d, 'time'); b.textContent = b.title = place(s, x.name); e.append(n, b, time); const c = { e, n, b, time, x, last }; if (tap) { e.type = 'button'; e.onclick = () => { if (!ui.moved) choose(c); }; } return c; };
    const cells = t.stops.map((x, i) => cell(x, i === t.stops.length - 1)), tail = cell(t.stops.at(-1), true); if (tap) tail.e.tabIndex = -1; else tail.e.setAttribute('aria-hidden', 'true');
    const ask = el(d, 'div', 'rs-ask'); ask.hidden = true;
    row.append(band, went, ...cells.map(c => c.e), car); view.append(row); end.append(tail.e); end.hidden = true; root.append(view, end, ask); host.append(root);
    ui = { host, root, view, row, went, band, car, end, cells, tail, ask, at: t, key: t.key, lang: I18N_LANG, act, jump, used: -IDLE, from: -1, w: 0, hold: null };
    // 頁面自己有拖曳看風景的手勢，條上的操作不傳過去
    const stop = e => e.stopPropagation(); for (const k of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'keydown', 'keyup', 'dblclick']) root.addEventListener(k, stop);
    const touch = () => { ui.used = performance.now(); ask.hidden = true; act?.wake?.(); };
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && !ask.hidden) { ask.hidden = true; ui.asked?.focus(); } });
    d.addEventListener('pointerdown', () => { if (ui.ask === ask && !ask.hidden) ask.hidden = true; }); // 條上的操作不會傳到這裡，點風景才收
    view.addEventListener('touchmove', touch, { passive: true });
    view.addEventListener('wheel', e => { e.stopPropagation(); if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); view.scrollLeft += e.deltaY; } touch(); }, { passive: false });
    let drag = null; // 滑鼠按住左右拖
    view.addEventListener('pointerdown', e => { ui.moved = false; if (e.pointerType === 'mouse' && e.button === 0 && e.target !== car) drag = { x: e.clientX, left: view.scrollLeft, id: e.pointerId }; });
    view.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const m = e.clientX - drag.x; if (!ui.moved && Math.abs(m) > 5) { ui.moved = true; view.setPointerCapture(drag.id); } if (ui.moved) { view.scrollLeft = drag.left - m; touch(); } });
    for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, () => { drag = null; });
    view.addEventListener('scroll', tails, { passive: true });
    if (jump && act.key) { // 鍵盤與報讀軟體用同一條時間滑桿
      act.key.classList.add('rs-key'); root.append(act.key); car.classList.add('grab');
      for (const k of ['focus', 'blur']) act.key.addEventListener(k, () => root.classList.toggle('rs-focus', k === 'focus' && act.key.matches(':focus-visible')));
      let id = null; const at = e => { const r = row.getBoundingClientRect(); ui.hold = clamp((e.clientX - r.left) / ui.step - .5, 0, cells.length - 1); act.key.value = secAt(t.stops, ui.hold); act.key.oninput(); touch(); car.style.transform = `translateX(${(ui.hold + .5) * ui.step}px)`; };
      car.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; e.preventDefault(); id = e.pointerId; car.setPointerCapture(id); car.classList.add('held'); at(e); });
      car.addEventListener('pointermove', e => { if (e.pointerId === id) at(e); });
      car.addEventListener('pointerup', e => { if (e.pointerId !== id) return; at(e); id = null; car.classList.remove('held'); ui.hold = null; act.key.onchange(e); });
      car.addEventListener('lostpointercapture', () => { if (id == null) return; id = null; car.classList.remove('held'); ui.hold = null; act.key.dispatchEvent(new (d.defaultView.Event)('blur')); });
    }
  }
  // 點還沒到的站：直接到，或坐到那裡下車。只有一種做得到就不問
  function choose(c) {
    const { act, jump, ask, cells, at } = ui, x = c.x, i = cells.findIndex(q => q.x === x), name = place(ui.s, x.name), off = i > at.i && !!act.alight?.(x.name, true);
    if (!off) { ask.hidden = true; if (jump) act.seek(x.arr); return; }
    const button = (text, fn, cls = '') => { const b = el(ask.ownerDocument, 'button', cls); b.type = 'button'; b.textContent = text; b.onclick = () => { ask.hidden = true; fn(); }; return b; };
    float(c, ...jump ? [button(tx(`直接到${name}`, `Skip to ${name}`, `${name}へ移動`, `${name}(으)로 바로 가기`), () => act.seek(x.arr))] : [], button(tx(`坐到${name}下車`, `Get off at ${name}`, `${name}で降りる`, `${name}에서 내리기`), () => act.alight(x.name), 'off'));
    ui.asked = c.e; ask.firstChild.focus({ preventScroll: true });
  }
  // 浮在那一站上面，不超出畫面
  function float(c, ...inside) {
    const { ask, root } = ui; ask.replaceChildren(...inside); ask.hidden = false; ask.style.maxWidth = ''; ask.style.left = '0';
    const W = ask.ownerDocument.documentElement.clientWidth, r = root.getBoundingClientRect(), e = c.e.getBoundingClientRect(); ask.style.maxWidth = W - 16 + 'px'; ask.style.flexWrap = ask.offsetWidth > W - 20 ? 'wrap' : '';
    ask.style.left = clamp(e.left + e.width / 2 - ask.offsetWidth / 2, 8, W - 8 - ask.offsetWidth) - r.left + 'px';
    // 手機的放空、分享與左右窗就在路程條上面，有的還在地圖那一頁：會碰到的先讓開，選單關了再回來
    uncover(); const d = ask.ownerDocument, o = d.defaultView.frameElement?.getBoundingClientRect(), m = ask.getBoundingClientRect();
    for (const [b, x, y] of [[d.querySelector('#views19 .side'), 0, 0], ...['rxZen', 'rxShare'].map(id => [document.getElementById(id), o?.left || 0, o?.top || 0])]) {
      const q = b?.getBoundingClientRect(); if (q?.width && q.left - x < m.right && q.right - x > m.left && q.top - y < m.bottom && q.bottom - y > m.top) { b.style.visibility = 'hidden'; covered.push(b); }
    }
  }
  let covered = []; const uncover = () => { for (const b of covered) b.style.visibility = ''; covered = []; };
  // 第一次坐車提示一次：這排站名可以點
  const TOLD = 'railisland:ride-stop-tip';
  function tell() {
    const c = ui.cells[Math.min(ui.at.i + 2, ui.cells.length - 1)], u = ui; if (!ui.jump || !c || !ui.ask.hidden) return; told = true;
    try { if (localStorage.getItem(TOLD)) return; localStorage.setItem(TOLD, '1'); } catch { return; }
    const p = el(ui.root.ownerDocument, 'p'); p.textContent = tx('點站名，可以直接到那一站', 'Tap a stop to skip straight to it', '駅名をタップすると、その駅まで移動できます', '역 이름을 누르면 그 역으로 바로 갈 수 있어요'); float(c, p);
    setTimeout(() => { if (u.ask.contains(p)) u.ask.hidden = true; }, 7000);
  }
  let told = false;
  // 終點站釘在右邊，捲得到它的時候收掉
  function tails() { const { view, end, cells, step } = ui, off = (cells.length - .5) * step - view.scrollLeft > view.clientWidth - step * .45; if (end.hidden === off) { end.hidden = !off; } }
  function measure() {
    const W = ui.view.clientWidth; if (!W || W === ui.w) return !!W; ui.w = W; const n = ui.cells.length, base = STEP[I18N_LANG] || 64;
    ui.step = n * base <= W ? Math.min(W / n, 150) : W / (Math.floor(W / base - .5) + .5); // 放不下時最後一格露一半，看得出後面還有
    if (n * base <= W && n * ui.step < W) ui.view.style.inset = `0 ${(W - n * ui.step) / 2}px`; else ui.view.style.inset = '';
    ui.row.style.width = n * ui.step + 'px'; ui.end.style.width = ui.step + 'px'; ui.cells.forEach((c, i) => { c.e.style.left = i * ui.step + 'px'; c.e.style.width = ui.step + 'px'; });
    ui.band.style.left = ui.step / 2 + 'px'; ui.band.style.width = (n - 1) * ui.step + 'px'; ui.went.style.left = ui.step / 2 + 'px'; ui.from = -1; return true;
  }
  function label(c, state, mins, dep) {
    if (c.state !== state) { c.state = state; c.e.className = 'rs-stop' + (c.e.classList.contains('last') ? ' last' : '') + (ui.goal && c.x.name === ui.goal ? ' get' : '') + (state ? ' ' + state : ''); if (state === 'next' || state === 'here') c.e.setAttribute('aria-current', 'true'); else c.e.removeAttribute('aria-current'); }
    const m = mins == null ? '' : state === 'next' ? tx(`${mins} 分`, `${mins} min`, `${mins} 分`, `${mins}분`) : mins < 100 ? String(mins) : c.last ? tx('終', 'End', '終', '종') : ''; put(c.n, m); // 一百分鐘以上看下面的時刻就好
    c.n.classList.toggle('far', mins >= 100 && !m);
    if (c.x.arr != null) put(c.time, dep ? tx(`${hm(c.x.dep)} 開`, `dep ${hm(c.x.dep)}`, `${hm(c.x.dep)} 発`, `${hm(c.x.dep)} 출발`) : hm(c.x.arr));
  }
  // act：{ seek(sec), key: 時間滑桿 }。沒給就只看不跳
  function sync(s, act) {
    const host = s?.frame?.contentDocument?.getElementById('l90bar'); if (!host) return;
    const t = read(s); if (!t) return;
    if (ui?.host !== host || ui.key !== t.key || ui.lang !== I18N_LANG || !ui.root.isConnected || !!ui.jump !== !!(act?.seek && t.timed)) build(host, s, t, act);
    ui.s = s; ui.at = t; if (ui.ask.hidden) uncover(); if (!measure()) return;
    const { cells, step, view } = ui, last = cells.length - 1, next = t.here ? t.i : Math.min(last, t.i + 1);
    const color = s.color || s.hit?.ln?.color || s.frame.contentWindow.core90?.line?.color || 'var(--rx-navy,var(--navy,#2a4a73))'; if (ui.color !== color) ui.root.style.setProperty('--rs-c', ui.color = color);
    cells.forEach((c, i) => { const mins = t.timed && i > t.i ? Math.max(1, Math.ceil((c.x.arr - s.sec) / 60)) : null; label(c, i < next ? 'went' : i === next ? (t.here ? 'here' : 'next') : '', mins, t.here && i === t.i && i < last); if (i === last) label(ui.tail, i === next && !t.here ? 'next' : '', mins); });
    // 開到下一站的圈圈前面為止，到站才停進去，不蓋住還有幾分鐘
    const pill = cells[next].n; if (ui.pill?.[0] !== next + pill.textContent) ui.pill = [next + pill.textContent, pill.offsetWidth];
    if (ui.hold == null) { const p = (t.i + .5) * step + t.f * (step - (t.here || next === t.i ? 0 : Math.min(step * .7, ui.pill[1] / 2 + 15))); if (ui.x !== p) { ui.x = p; ui.car.style.transform = `translateX(${p}px)`; ui.went.style.width = p - step / 2 + 'px'; } }
    // 列車留在左邊第一格，前面留給還沒到的站；使用者正在滑就先不動
    const from = t.here ? t.i : t.i; if (ui.hold == null && performance.now() - ui.used > IDLE && (ui.from !== from || ui.astray)) { const first = ui.from < 0; ui.from = from; ui.astray = false; view.scrollTo({ left: from * step, behavior: first || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    if (performance.now() - ui.used < IDLE) ui.astray = true;
    const goal = act?.goal?.() || ''; if (ui.goal !== goal) { ui.goal = goal; for (const c of [...cells, ui.tail]) c.e.classList.toggle('get', !!goal && c.x.name === goal); }
    if (act?.tell && !told) { ui.since ||= performance.now(); if (performance.now() - ui.since > 3000) tell(); }
    tails();
  }
  // App 的車窗頁沒有 explore.js，自己定時畫
  function run() { setInterval(() => { const s = window.RideTransport?.snapshot(); if (s?.ready && !document.hidden) sync(s); }, 300); }
  return Object.freeze({ sync, run, secAt, spot, get ui() { return ui; } });
})();
