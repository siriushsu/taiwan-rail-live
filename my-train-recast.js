// 空想地圖：地圖上的車換成自己收藏或設計的車（單班、整條線、整個系統）。
// 只換外觀。位置、時刻、股道、誤點、收集都還是原本那班車：rail-3d.js 收車時問 castFor，把結果放在 vehicle.cast，其他欄位不動。
// 存在這台裝置，按帳號分區（規則同 my-train-yard.js），不同步。車的塗裝不抄進來，只記是機務段的哪一台，之後改了設計地圖跟著變。
// 一筆規則：{ scope: 'train'|'line'|'sys', sys, key, line, day, modelId, own }
//   key：台鐵、高鐵、林鐵是車次（每天同一班都換）；捷運的單班沒有固定車次，記當天那台的 id，day 隔天就作廢。
(() => {
  'use strict';
  const KEY = 'trainmap-my-recast-v1', OWNER_KEY = 'trainmap-my-fleet-owner', LAST_UID_KEY = 'trainmap-account-last-uid';
  const RULE_MAX = 80, SCOPES = ['train', 'line', 'sys'];
  const SCHED = new Set(['tra_sched', 'thsr_sched', 'afr_sched', 'tsc_sched']);
  const SYS_RE = /^[a-z_]{2,16}$/, MODEL_RE = /^[0-9a-z-]{2,20}$/, OWN_RE = /^my:[0-9A-Za-z-]{8,}$/, DAY_RE = /^\d{4}-\d\d-\d\d$/;

  // ── 存檔 ──
  const text = (v, max) => (typeof v === 'string' && v.length <= max ? v : '');
  function rule(r) {
    if (!r || typeof r !== 'object' || !SCOPES.includes(r.scope) || !SYS_RE.test(r.sys) || !MODEL_RE.test(r.modelId)) return null;
    const key = r.scope === 'sys' ? '' : text(r.key, 120);
    if (r.scope !== 'sys' && !key) return null;
    return { scope: r.scope, sys: r.sys, key, line: text(r.line, 40), day: DAY_RE.test(r.day) ? r.day : null, modelId: r.modelId, own: OWN_RE.test(r.own) ? r.own : null };
  }
  const idOf = r => [r.scope, r.sys, r.key].join('|');
  const defaults = () => ({ v: 1, on: false, rules: [] });
  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return defaults();
    const by = new Map();
    for (const x of Array.isArray(raw.rules) ? raw.rules : []) { const r = rule(x); if (r) { by.delete(idOf(r)); by.set(idOf(r), r); } }
    return { v: 1, on: raw.on === true, rules: [...by.values()].slice(-RULE_MAX) };
  }
  const uidNow = () => { try { return typeof userDataActiveUid === 'function' ? userDataActiveUid() : null; } catch (e) { return null; } };
  const keyOf = uid => (uid ? KEY + ':uid:' + uid : KEY);
  function load(uid = uidNow()) {
    let raw = null;
    try { raw = localStorage.getItem(keyOf(uid)); } catch (e) { return defaults(); }
    if (raw != null) { try { return sanitize(JSON.parse(raw)); } catch (e) { return defaults(); } }
    if (!uid) return defaults();
    let owner = null;
    try { owner = localStorage.getItem(OWNER_KEY) || localStorage.getItem(LAST_UID_KEY); } catch (e) {}
    const moved = !owner || owner === uid ? load(null) : defaults();
    save(moved, uid);
    return moved;
  }
  function save(data, uid = uidNow()) { try { localStorage.setItem(keyOf(uid), JSON.stringify(sanitize(data))); return true; } catch (e) { return false; } }
  function forget(uid) {
    let owner = null;
    try { owner = localStorage.getItem(OWNER_KEY); } catch (e) {}
    for (const k of !owner || owner === uid ? [keyOf(uid), KEY] : [keyOf(uid)]) { try { localStorage.removeItem(k); } catch (e) {} }
    sync();
  }

  // ── 哪班車換成什麼 ──
  // 後來換的蓋過先換的：先換整條線、再單獨換其中一班，或反過來一口氣換整個系統，看到的都是最後按的那一次。
  // 中和新蘆線在資料裡是蘆洲、迴龍兩條，這裡當同一條。
  const lineKey = id => (/^O_/.test(id) ? 'O' : String(id));
  function compile(data, { day, carOf }) {
    const out = { any: false, by: new Map(), trips: new WeakMap(), ids: new Map() }, casts = new Map();
    for (const r of data.on ? data.rules : []) {
      if (r.day && r.day !== day) continue;
      const key = r.modelId + '|' + (r.own || '');
      if (!casts.has(key)) { const car = carOf(r); casts.set(key, car && { modelId: car.modelId, design: car.design || null, name: car.name }); }
      const cast = casts.get(key);
      if (!cast) continue; // 設計過的那台已經從機務段拿走，或車款不在目錄
      out.any = true;
      out.by.set(r.sys, [[r, cast], ...(out.by.get(r.sys) || [])]);
    }
    return out;
  }
  /** 台鐵一班車會走過好幾條線，走過就算那條線的車：整趟同一個樣子，不會開到一半變身。 */
  function linesOf(tr) { const ids = new Set(); for (const s of (tr && tr.stops) || []) if (s.segLn) ids.add(String(s.segLn.id)); return ids; }
  const covers = (r, key, lines) => r.scope === 'sys' || (r.scope === 'train' ? r.key === key : lines.has(r.key));
  function pick(c, id, meta, tr) {
    const list = c.by.get(meta.systemId);
    if (!list) return null;
    const sched = SCHED.has(meta.systemId), memo = sched && tr ? c.trips : c.ids, at = sched && tr ? tr : id; // 每一幀每一班車都會問，算過就記著
    let hit = memo.get(at);
    if (hit === undefined) {
      const key = sched ? String(meta.trainNo) : id, lines = sched ? linesOf(tr) : new Set([lineKey(meta.routeId)]);
      hit = list.find(([r]) => covers(r, key, lines))?.[1] || null;
      memo.set(at, hit);
    }
    return hit;
  }

  let host = null, compiled = null, compiledDay = '', today = '', todayAt = 0;
  function current() {
    const now = Date.now(); // 每一幀每一班車都會走到這裡，日期幾秒看一次就好
    if (Math.abs(now - todayAt) > 5000) { today = host.day(); todayAt = now; }
    const day = today;
    if (!compiled || compiledDay !== day) { compiled = compile(host.allowed() ? load() : defaults(), { day, carOf: host.carOf }); compiledDay = day; }
    return compiled;
  }
  /** rail-3d.js 每一幀每一班車都會問，沒有換過就立刻回 null */
  function castFor(id, meta, tr) {
    if (!host || meta.ownTrain || meta.xmasSleigh) return null;
    const c = current();
    return c.any ? pick(c, id, meta, tr) : null;
  }
  /** 存檔、通行證、機務段的設計、帳號變了都叫這支 */
  function sync() {
    compiled = null;
    if (!host) return;
    const live = current().any;
    host.mark(live);
    if (dialog && dialog.open) render();
  }
  function change(patch) {
    const ok = save({ ...load(), ...patch });
    sync(); host.redraw();
    return ok;
  }

  // ── 畫面 ──
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tr = (key, values) => host.t(key, values);
  let dialog = null, target = null, cars = [], choice = null, scope = 'train';
  const pic = car => (car.colors ? `<span class="mr-own" style="--a:${esc(car.colors[0])};--b:${esc(car.colors[1])};--c:${esc(car.colors[2])}"></span>` : `<img src="${esc(car.thumb)}" alt="" width="96" height="60" loading="lazy">`);
  const carKey = r => r.modelId + '|' + (r.own || '');
  const scopeName = r => (r.scope === 'sys' ? tr('整個{name}', { name: host.sysName(r.sys) }) : r.scope === 'line' ? host.lineName(r.sys, r.key)
    : r.sys === 'tsc_sched' ? host.sugarName(r.key) : SCHED.has(r.sys) ? tr('{sys} {no} 次', { sys: host.sysName(r.sys), no: r.key }) : tr('{line}的一班車（只到今天）', { line: host.lineName(r.sys, r.line) }));
  const ruleFor = () => load().rules.reverse().find(r => r.sys === target.sys && (!r.day || r.day === host.day()) && covers(r, target.key, new Set(target.lines)) && host.carOf(r)) || null;

  function build() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'mrDialog'; dialog.tabIndex = -1; dialog.setAttribute('aria-labelledby', 'mrTitle');
    document.body.appendChild(dialog);
    dialog.addEventListener('click', e => {
      if (e.target === dialog) { dialog.close(); return; }
      const b = e.target.closest('[data-mr]');
      if (b) act(b.dataset.mr, b.dataset.v);
    });
    dialog.addEventListener('close', () => { target = null; });
  }
  function act(name, v) {
    if (name === 'close') dialog.close();
    else if (name === 'car') { choice = v; mark('car', v); }
    else if (name === 'scope') { scope = v; mark('scope', v); }
    else if (name === 'garage') { dialog.close(); host.garage(); }
    else if (name === 'on') change({ on: !load().on });
    else if (name === 'drop') change({ rules: load().rules.filter(r => idOf(r) !== v) });
    else if (name === 'clear') change({ on: false, rules: [] });
    else if (name === 'undo') { const r = ruleFor(); if (r) change({ rules: load().rules.filter(x => idOf(x) !== idOf(r)) }); const under = ruleFor(); dialog.close(); host.toast(under ? tr('現在換成「{car}」', { car: host.carOf(under).name }) : tr('已經換回原本的車')); }
    else if (name === 'apply') apply();
  }
  function mark(name, v) {
    for (const b of dialog.querySelectorAll(`[data-mr="${name}"]`)) b.setAttribute('aria-checked', String(b.dataset.v === v));
    const go = dialog.querySelector('[data-mr="apply"]'); if (go) go.disabled = !choice;
  }
  function apply() {
    const car = cars.find(c => carKey(c) === choice);
    if (!car) return;
    const base = { sys: target.sys, modelId: car.modelId, own: car.own || null, line: target.line || '', day: null };
    const r = scope === 'sys' ? { ...base, scope, key: '' } : scope === 'line' ? { ...base, scope, key: target.line } : { ...base, scope: 'train', key: target.key, day: SCHED.has(target.sys) ? null : host.day() };
    const ok = change({ on: true, rules: [...load().rules.filter(x => idOf(x) !== idOf(r) && !(scope === 'sys' && x.sys === r.sys)), r] }); // 整個系統一次換掉，之前零星換的就不用留了
    dialog.close();
    if (ok) host.show3d();
    host.toast(ok ? tr('換上「{car}」了，拉近地圖就看得到', { car: car.name }) : tr('存檔失敗，請再試一次'));
  }
  const head = title => `<div class="mr-head"><b id="mrTitle">${esc(title)}</b><button type="button" class="mr-x" data-mr="close" aria-label="${esc(tr('關閉'))}">×</button></div>`;
  const radio = (name, v, on, html, cls) => `<button type="button" role="radio" class="${cls}" data-mr="${name}" data-v="${esc(v)}" aria-checked="${on}">${html}</button>`;
  function renderPick() {
    const now = ruleFor(), hit = now && host.carOf(now), group = (title, list) => (list.length ? `<p class="mr-sec">${esc(title)}</p><div class="mr-cars">${list.map(c => radio('car', carKey(c), carKey(c) === choice, `${pic(c)}<span>${esc(c.name)}</span>`, 'mr-car')).join('')}</div>` : '');
    const scopes = [['train', tr('只有這班')], ...(target.lineName ? [['line', target.lineName]] : []), ['sys', tr('整個{name}', { name: host.sysName(target.sys) })]];
    dialog.innerHTML = head(tr('換成我的車')) + `<div class="mr-body">
      <p class="mr-now"><b>${esc(target.title)}</b><span>${esc(hit ? tr('現在換成「{car}」', { car: hit.name }) + '・' + scopeName(now) : tr('現在是原本的車'))}</span></p>
      ${cars.length ? `<div class="mr-scope" role="radiogroup" aria-label="${esc(tr('換哪些車'))}">${scopes.map(([v, n]) => radio('scope', v, v === scope, esc(n), 'mr-sc')).join('')}</div>
      <div role="radiogroup" aria-label="${esc(tr('換成哪一款'))}">${group(tr('我設計的車'), cars.filter(c => c.own))}${group(tr('已入庫的車'), cars.filter(c => !c.own))}</div>`
      : `<p class="mr-empty">${esc(tr('車庫裡還沒有車。跟車收進車庫，或在機務段設計一列，就能換上去。'))}</p>`}
      </div><div class="mr-foot"><p>${esc(tr('只換地圖上立體列車的樣子。位置、時刻、誤點和收集，都照真的那班車。'))}${host.off3d() ? esc(tr('立體列車現在關著，換上去會一起打開。')) : ''}</p>
      <div class="mr-btns">${hit ? `<button type="button" class="mr-btn" data-mr="undo">${esc(tr('換回原本的車'))}</button>` : ''}${cars.length ? `<button type="button" class="mr-btn main" data-mr="apply"${choice ? '' : ' disabled'}>${esc(tr('換上去'))}</button>`
      : `<button type="button" class="mr-btn main" data-mr="garage">${esc(tr('我的車庫'))}</button>`}</div></div>`;
  }
  function renderList() {
    const { on, rules } = load(), day = host.day(), live = rules.filter(r => !r.day || r.day === day).reverse();
    dialog.innerHTML = head(tr('空想地圖')) + `<div class="mr-body">
      <button type="button" class="mr-switch" role="switch" data-mr="on" aria-checked="${on}"><span><b>${esc(tr('把地圖上的車換成我的車'))}</b><small>${esc(tr('關掉就變回真的車，換過的會留著。'))}</small></span><i class="toggle${on ? ' on' : ''}"></i></button>
      ${live.length ? `<ul class="mr-list">${live.map(r => { const car = host.carOf(r); return `<li>${car ? pic(car) : '<span class="mr-own none"></span>'}<span><b>${esc(scopeName(r))}</b><small>${esc(car ? car.name : tr('這台車已經不在機務段'))}</small></span><button type="button" class="mr-btn" data-mr="drop" data-v="${esc(idOf(r))}">${esc(tr('換回'))}</button></li>`; }).join('')}</ul>`
      : `<p class="mr-empty">${esc(tr('還沒換過車。點地圖上的一班車，在資訊卡按「換成我的車」。'))}</p>`}</div>
      ${live.length ? `<div class="mr-foot"><div class="mr-btns"><button type="button" class="mr-btn" data-mr="clear">${esc(tr('全部換回原本的車'))}</button></div></div>` : ''}`;
  }
  function render() {
    const top = dialog.querySelector('.mr-body')?.scrollTop || 0, focus = document.activeElement?.closest?.('#mrDialog [data-mr]')?.dataset;
    (target ? renderPick : renderList)();
    dialog.querySelector('.mr-body').scrollTop = top;
    if (focus) [...dialog.querySelectorAll('[data-mr]')].find(b => b.dataset.mr === focus.mr && b.dataset.v === focus.v)?.focus({ preventScroll: true });
  }
  function show() { render(); if (!dialog.open) { dialog.showModal(); dialog.focus({ preventScroll: true }); } } // 焦點停在視窗本身，關閉鈕才不會一打開就框起來
  /** 跟車卡的「換成我的車」 */
  function open() {
    if (!host.allowed()) { host.require(open); return; }
    const t = host.target();
    if (!t) { host.toast(tr('這班車現在沒辦法換，請先點一班地圖上的車')); return; }
    build(); target = t; cars = host.cars();
    const now = ruleFor();
    choice = now && cars.some(c => carKey(c) === carKey(now)) ? carKey(now) : null;
    scope = now && (now.scope !== 'line' || now.key === t.line && t.lineName) ? now.scope : 'train';
    show();
  }
  /** 觀看 → 列車 →「空想地圖」、地圖上的「空想」鈕 */
  function manage() {
    if (!host.allowed()) { host.require(manage); return; }
    build(); target = null; show();
  }

  globalThis.MyTrainRecast = { init(h) { host = h; sync(); }, load, save, forget, sync, castFor, open, manage, compile, pick, lineKey, linesOf, rule, get live() { return !!host && current().any; } };
})();
