// 機務段的兩頁：設計（塗裝、編組、標誌）與開出車庫（自己開、看它跑）。點到車才載入。
// 畫面上的字、存檔與動作全走 ctx（my-train-depot.js 給的），本檔只管這兩頁的內容。塗裝公式在 rail-3d/livery-paint.js，編組的數字用開列車的行駛物理算。
import { AREAS, PATTERNS, areasOf, colorAt, drawTrain, stockOf, swatch } from './rail-3d/livery-paint.js';
import { COLORS, NAVY, SETS, STYLES, thirdOf } from './rail-3d/livery-styles.js';
import { carsOf, coachesFor, figures, isHauled, maxCoaches, stockConsist } from './drive/core/consist.js';
import { byId, lineStatus, BRAKE_VAN, COACHES, STEEP } from './drive/data/vehicles.js';
import { NAMES } from './drive/i18n/menu.js';
import { loadLines } from './drive/core/lines.js';
import { legsOf, reachOf } from './drive/core/mine.js';
import { isOwn } from './rail-3d/train-spec.js';

const same = (paint, pattern, d) => pattern === (d?.pattern || 0) && AREAS.every(([a]) => (paint[a] ?? null) === (d?.paint?.[a] ?? null));
const TABS = [['color', '塗裝'], ['consist', '編組'], ['sign', '標誌']];
const LOOK = { color: 'side', consist: null, sign: 'mark' };   // 每一頁鏡頭看哪裡
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z"/></svg>';
const { HONOR_GROUPS, MARK_IDS, PLATES } = MyTrainPlan;
const HONORS = Object.fromEntries(HONOR_GROUPS.flatMap(g => g.list).map(h => [h.id, h]));

/** 車模與側面小圖要的整套設計。沒掛自己選的客車就照型錄的編組 */
export function modelOf(r) {
  const d = r.design || {}, own = isHauled(r.modelId) && d.coach ? { coach: d.coach, count: d.count } : null;
  return { model: r.modelId, coach: own?.coach ?? null, count: own?.count ?? null, pushpull: !!own && r.modelId === 'e1000', paint: d.paint || {}, pattern: d.pattern || 0, name: r.name || '', no: d.no || '', bare: !!d.bare, mark: r.look?.mark || null, body: d.body || null };
}

export function createWorkshop(ctx) {
  const { host, tr, esc, fmt, short, nameOf } = ctx, at = Math.max(0, ['zh', 'en', 'ja', 'ko'].findIndex(l => host.lang().startsWith(l)));
  let tab = 'color', group = 0, area = 'body', trial = null, draft = null, past = [], trip = null, lines = null;
  const row = () => ctx.row(), honor = id => tr(HONORS[id].name), locked = by => !!by && !row().earned[by];
  const lockNote = ([, color, by]) => tr('「{color}」試色中。拿到「{name}」才能留著：{desc}。', { color: tr(color), name: honor(by), desc: tr(HONORS[by].desc) });
  const lineName = n => (at && NAMES[n]?.[at - 1]) || n, coachName = id => COACHES.find(c => c.id === id).name[at].replace(/ ?(客車|coaches|객차)$/, '');
  const inked = (d = row().design) => ({ ...d, ...draft?.design, ...(trial?.paint && { paint: { ...d?.paint, [trial.paint.area]: trial.paint.hex } }) });
  /** 現在 3D 上該長的樣子：存檔加上試色、試掛與打到一半的字 */
  const now = r => ({ ...modelOf({ ...r, name: draft?.name ?? r.name, design: inked(r.design) }), ...(trial?.mark && { mark: trial.mark }) });
  const btn = (a, k, inner, more = '') => `<button type="button" data-a="${a}" data-k="${esc(k)}" ${more}>${inner}</button>`;
  const stat = (label, value, unit) => `<div class="md-st"><span>${esc(label)}</span><b>${value}<small>${esc(unit)}</small></b></div>`;
  const sec = (title, body, small = '') => `<div class="dd-sec"><h3 class="md-sec">${esc(title)}${small ? `<small>${esc(small)}</small>` : ''}</h3>${body}</div>`;

  // ── 塗裝 ──
  function colorHTML(r) {
    const d = now(r), have = areasOf(d); if (!have.some(([a]) => a === area)) area = 'body';
    const cur = d.paint[area] ?? '', own = cur && cur !== 'body' && !COLORS.some(([c]) => c === cur), hex = trial?.paint?.hex, why = hex && COLORS.find(c => c[0] === hex), part = tr(AREAS.find(([a]) => a === area)[1]);
    const from = STYLES.slice(0, group).reduce((n, [, list]) => n + list.length, 0);
    return sec(tr('整套配色'), `<div class="dd-groups">${STYLES.map(([n], i) => btn('group', i, esc(tr(n)), `aria-pressed="${i === group}"`)).join('')}</div>
      <div class="dd-pats">${STYLES[group][1].map(([n, paint, pattern], i) => btn('set', from + i, `<canvas data-set="${from + i}"></canvas>${esc(tr(n))}`, `aria-pressed="${same(paint, pattern, r.design)}"`)).join('')}</div>`)
      + sec(tr('分區上色'), `<div class="dd-areas">${have.map(([a, n]) => btn('area', a, `<i ${a === 'line' && !d.paint.line ? 'class="no"' : `style="background:${colorAt(d, d.model, a)}"`}></i>${esc(tr(n))}`, `aria-pressed="${a === area}"`)).join('')}</div>
      <div class="dd-pal" role="group" aria-label="${esc(tr('{part}的顏色', { part }))}">
        ${area === 'line' ? btn('paint', '', `<i class="no"></i><small>${esc(tr('不畫'))}</small>`, `class="txt" aria-pressed="${!cur}"`) : area === 'second' ? '' : btn('paint', '', `<i style="background:${stockOf(d.model, area)}"></i><small>${esc(tr('原廠'))}</small>`, `class="txt" aria-pressed="${!cur}"`)}
        ${area === 'band' ? btn('paint', 'body', `<i style="background:${colorAt(d, d.model, 'body')}"></i><small>${esc(tr('同車身'))}</small>`, `class="txt" aria-pressed="${cur === 'body'}"`) : ''}
        ${COLORS.map(([c, n, by]) => btn('paint', c, `<i style="background:${c}"></i>${locked(by) ? LOCK : ''}`, `class="${locked(by) ? 'lock' : ''} ${hex === c ? 'try' : ''}" aria-pressed="${cur === c && !hex}" aria-label="${esc(tr(n))}" title="${esc(tr(n))}"`)).join('')}
        <label class="own" aria-pressed="${!!own}" title="${esc(tr('自己調'))}"><i ${own ? `style="background:${cur}"` : ''}></i><input type="color" data-a="own" value="${/^#/.test(cur) ? cur.toLowerCase() : '#7fb4dc'}" aria-label="${esc(tr('自己調一個顏色'))}"></label></div>
      ${why ? `<p class="md-note">${esc(lockNote(why))}</p>` : ''}`)
      + sec(tr('車身圖案'), `<div class="dd-pats">${PATTERNS.map((n, i) => btn('pattern', i, `<canvas data-pat="${i}"></canvas>${esc(tr(n))}`, `aria-pressed="${d.pattern === i}"`)).join('')}</div>`)
      + (r.state === 'out' ? `<canvas class="dd-strip"></canvas><p class="md-note">${esc(tr('這列車在外面，回庫才看得到整列的樣子。'))}</p>` : '');
  }

  // ── 編組 ──
  const setOf = (id, design) => (isOwn(design) ? design : isHauled(id) ? (design?.coach ? { coach: design.coach, count: design.count } : stockConsist(id)) : null);
  /** 掛太重，在哪幾條線最陡的坡上停下來會起不了步 */
  const stuckOn = f => (f.grade === null ? [] : Object.entries(STEEP).filter(([, g]) => g > f.grade).map(([id]) => id));
  const lineLabel = id => lineName(lines?.find(l => l.dirs.some(d => d.id.startsWith(id + '-')))?.name ?? '');
  const figuresHTML = (f, more, stuck) => sec(tr('開起來會怎樣'), `<div class="md-grid">${stat(tr('加速到 {kmh} 公里', { kmh: f.to }), Math.round(f.sec), tr('秒'))}${stat(tr('從 {kmh} 公里煞停', { kmh: f.to }), fmt(f.stopM), tr('公尺'))}${stat(tr('全重'), fmt(f.massT), tr('噸'))}${stat(tr('最高速度'), f.vmax, 'km/h')}</div>
      ${more ? `<p class="md-note">${esc(tr(more > 0 ? '比原本的編組慢 {sec} 秒。' : '比原本的編組快 {sec} 秒。', { sec: Math.abs(more) }))}</p>` : ''}${stuck.length ? `<p class="dd-warn">${esc(tr('太重了，停在{lines}最陡的坡上會起不了步。', { lines: stuck.join(at ? ', ' : '、') }))}</p>` : ''}`);
  function consistHTML(r) {
    const set = setOf(r.modelId, r.design), stock = set && stockConsist(r.modelId), own = { modelId: r.modelId, design: r.design }, f = figures(set ? { modelId: r.modelId, design: set } : own), before = set && figures({ modelId: r.modelId, design: stock }), forest = byId(r.modelId).system === 'afr';
    const heads = host.models().map(m => m.id).filter(id => isHauled(id) && byId(id).system === byId(r.modelId).system); if (set && !heads.includes(r.modelId)) heads.unshift(r.modelId);
    const list = coachesFor(r.modelId), isCargo = id => !!COACHES.find(c => c.id === id)?.freight, coachPick = ids => `<div class="dd-pick">${ids.map(c => btn('coach', c, esc(coachName(c)), `aria-pressed="${c === set.coach}"`)).join('')}</div>`;
    const more = before ? Math.round(f.sec - before.sec) : 0, stuck = forest ? [] : stuckOn(f).map(lineLabel).filter(Boolean);
    return sec(tr('整列 {count} 節，{m} 公尺', { count: f.cars, m: fmt(f.lengthM) }), `<canvas class="dd-strip"></canvas>${f.cars > 3 && r.state !== 'out' ? `<p class="md-note">${esc(tr('車庫裡停得下前三節，其餘的在站場掛上。'))}</p>` : ''}`)
      + (set ? (r.block === 'pass_required' || heads.length < 2 ? '' : sec(tr('車頭'), `<div class="dd-pick">${heads.map(h => btn('head', h, esc(short(h)), `aria-pressed="${h === r.modelId}"`)).join('')}</div>`))
        + sec(tr('客車'), coachPick(list.filter(c => !isCargo(c)))) + (list.some(isCargo) ? sec(tr('貨車'), coachPick(list.filter(isCargo)) + (isCargo(set.coach) && set.coach !== BRAKE_VAN ? `<p class="md-note">${esc(tr('最後面會自動多掛一節篷守車。'))}</p>` : '')) : '') + sec(tr('掛幾節'), `
        <div class="dd-count">${btn('count', -1, '−', `aria-label="${esc(tr('少一節'))}" ${set.count <= 1 ? 'disabled' : ''}`)}<b>${esc(tr('{count} 節', { count: set.count }))}</b>${btn('count', 1, '＋', `aria-label="${esc(tr('多一節'))}" ${set.count >= maxCoaches(r.modelId) ? 'disabled' : ''}`)}</div>`)
        : `<p class="md-lead">${esc(tr('這款是固定編組，車頭和車廂不拆開。想自己掛車廂，停一列機車頭進來。'))}</p>`)
      + figuresHTML(f, more, stuck);
  }

  // ── 標誌：車身名字、車號、頭牌、地圖車牌 ──
  function signHTML(r) {
    const d = r.design || {}, look = { ...r.look, ...(trial?.mark && { mark: trial.mark }), ...(trial?.plate && { plate: trial.plate }) }, plateNow = look.plate || 'base', plateSaved = r.look.plate || 'base', name = nameOf(r);
    const cls = (id, cur, saved, ok) => `${ok ? '' : 'lock'} ${id === cur ? (id === saved ? 'on' : 'try') : ''}`, gotMark = id => !!r.earned[id], gotPlate = id => !PLATES[id].by || !!r.earned[PLATES[id].by], ids = Object.keys(PLATES);
    const by = trial?.plate ? PLATES[trial.plate].by : trial?.mark;
    const hint = by ? tr('試掛中。拿到「{name}」才能留著：{desc}。', { name: honor(by), desc: tr(HONORS[by].desc) }) : r.state === 'out' ? tr('這列車在外面，回庫才看得到車頭的頭牌。') : tr('點一個就掛上。沒拿到的可以試掛看看。');
    const tag = id => (!PLATES[id].by ? tr('預設') : gotPlate(id) ? tr('已拿到') : tr('要「{name}」', { name: honor(PLATES[id].by) }));
    const passed = r.block !== 'pass_required';
    return sec(tr('車身兩側'), `${passed ? `<label class="dd-field">${esc(tr('名字'))}<input type="text" data-a="name" maxlength="10" value="${esc(r.name)}" placeholder="${esc(tr('五個字以內'))}" autocomplete="off"></label>` : ''}
      <label class="dd-field">${esc(tr('車號'))}<input type="text" data-a="no" maxlength="6" value="${esc(d.no || '')}" placeholder="1021" autocapitalize="characters" autocomplete="off"></label>
      <label class="dd-check"><input type="checkbox" data-a="bare" ${d.bare ? '' : 'checked'}>${esc(tr('把名字和車號寫在車身上'))}</label>`)
      + `<p class="md-next">${esc(hint)}</p>`
      + `<section><h3 class="md-sec">${esc(tr('頭牌'))}<small>${esc(tr('掛在車頭 {got}／{total}', { got: MARK_IDS.filter(gotMark).length, total: MARK_IDS.length }))}</small></h3>
      <div class="md-mkg"><button class="md-mki ${cls(null, look.mark, r.look.mark, true)}" type="button" data-a="mk" data-k=""><i></i>${esc(tr('不掛'))}</button>${MARK_IDS.map(id => `<button class="md-mki ${cls(id, look.mark, r.look.mark, gotMark(id))}" type="button" data-a="mk" data-k="${id}"><img src="${ctx.markURL(id)}" alt="">${esc(honor(id))}</button>`).join('')}</div></section>
      <section><h3 class="md-sec">${esc(tr('車牌框'))}<small>${esc(tr('地圖上看得到 {got}／{total}', { got: ids.filter(gotPlate).length, total: ids.length }))}</small></h3>
      <div class="md-lkp">${ctx.plateHTML(r, name, plateNow)}<small>${esc(tr('地圖上的車牌'))}</small></div>
      <div class="md-plg">${ids.map(id => `<button class="md-pli ${cls(id, plateNow, plateSaved, gotPlate(id))}" type="button" data-a="pl" data-k="${id}">${ctx.plateHTML(r, tr(PLATES[id].name), id)}<small>${esc(tag(id))}</small></button>`).join('')}</div></section>`;
  }
  const designHTML = r => ctx.head(tr('設計'), 'lookDone') + `<div class="dd-tabs" role="tablist">${TABS.map(([k, n]) => btn('tab', k, esc(tr(n)), `role="tab" aria-selected="${k === tab}"`)).join('')}</div>
    <div class="md-fb">${{ color: colorHTML, consist: consistHTML, sign: signHTML }[tab](r)}</div>
    <div class="md-ff"><button class="md-btn navy" type="button" data-a="lookDone">${esc(tr('完成'))}</button><button class="md-btn line" type="button" data-a="undo" ${past.length ? '' : 'disabled'}>${esc(tr('復原'))}</button></div>`;

  // ── 開出車庫 ──
  // 排好班的照班表，選開到哪一站；只停著的當場選路線。
  const dirOf = id => lines.flatMap(l => l.dirs).find(d => d.id === id), sysOf = id => ({ tra: 'tra_sched', thsr: 'thsr_sched', afr: 'afr_sched' })[id.split('-')[0]], station = (name, id) => host.station(name, sysOf(id));
  async function prepare() {
    const r = row(), id = r.id; trip = { id, state: 'wait' };
    try {
      lines ||= await loadLines();
      if (r.parked) {
        const v = byId(r.modelId), all = lines.flatMap(l => l.dirs.map(d => ({ l, d, how: lineStatus(v, d.id) }))).filter(x => x.how).sort((a, b) => (b.how === 'real') - (a.how === 'real'));
        trip = { id, state: 'pick', all, line: all[0].d.id, from: 0, to: Math.min(3, all[0].d.stations.length - 1) };
      } else {
        const plan = host.trip(id), legs = plan && await legsOf(plan);
        trip = legs ? { id, state: 'plan', stops: plan.stops, sys: plan.sys, to: reachOf(legs) + 1 } : { id, state: 'none' };
      }
    } catch (e) { console.warn('depot trip', e); trip = { id, state: 'none' }; }
    if (row()?.id === id) ctx.redraw();
  }
  const option = (v, text, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(text)}</option>`;
  const pick = (label, a, options) => `<label class="dd-trip">${esc(label)}<select data-a="${a}">${options}</select></label>`;
  function departHTML(r) {
    if (trip?.id !== r.id) prepare();
    const parked = r.parked, ready = trip.state === 'plan' || trip.state === 'pick'; let where = '', from = r.from, to = '';
    if (trip.state === 'plan') { const end = trip.stops[trip.to]; from = host.station(trip.stops[0].name, trip.sys); to = host.station(end.name, trip.sys); where = pick(tr('開到'), 'to', trip.stops.map((s, i) => (i && s.stop ? option(i, host.station(s.name, trip.sys), i === trip.to) : '')).join('')); }
    if (trip.state === 'pick') {
      const st = dirOf(trip.line).stations; from = station(st[trip.from].name, trip.line); to = station(st[trip.to].name, trip.line);
      where = sec(tr('今天開哪裡'), pick(tr('路線'), 'line', trip.all.map(({ l, d }) => option(d.id, tr('{line}（往{dest}）', { line: lineName(l.name), dest: station(d.stations.at(-1).name, d.id) }), d.id === trip.line)).join(''))
        + pick(tr('起站'), 'from', st.slice(0, -1).map((s, i) => option(i, station(s.name, trip.line), i === trip.from)).join('')) + pick(tr('訖站'), 'to', st.map((s, i) => (i > trip.from ? option(i, station(s.name, trip.line), i === trip.to) : '')).join('')));
    }
    const f = figures({ modelId: r.modelId, design: setOf(r.modelId, r.design) }), heavy = trip.state === 'pick' ? stuckOn(f).some(id => trip.line.startsWith(id + '-')) : false;
    const card = (a, main, title, text, off) => `<button class="dd-go ${main ? 'main' : ''}" type="button" data-a="${a}" ${off ? 'disabled' : ''}><b>${esc(title)}</b><span>${esc(text)}</span></button>`;
    const watch = parked ? card('plan', false, tr('看它跑'), tr('要先排一班。排好路線和時間，它就每天在地圖上跑。'))
      : r.block === 'not_now' ? card('now', false, tr('回到現在'), tr('地圖時鐘不在現在，回到現在才能親手發車。')) : card('run', false, tr('看它跑'), tr('回到地圖，跟著它走'));
    return ctx.head(tr('開出車庫'), 'leaveDone') + `<div class="md-fb">${parked ? '' : `<div class="md-route"><b>${esc(r.from)}</b><span class="md-ln"></span><b>${esc(r.to)}</b><p>${esc(tr('照它的班表，{time} 開', { time: r.time }))}</p></div>`}${where}
      ${card('drive', true, tr('自己開'), trip.state === 'none' ? tr('路線資料載不到，等一下再試。') : ready ? tr('坐進駕駛座，從{from}開到{to}', { from, to }) : tr('準備路線…'), !ready)}
      ${heavy ? `<p class="dd-warn">${esc(tr('這列太重了，停在這條線最陡的坡上會起不了步。'))}</p>` : ''}${watch}<p class="md-note">${esc(tr('兩種都算這列車的里程。'))}</p></div>`;
  }

  // ── 改東西 ──
  const save = design => host.setDesign(row().id, { ...row().design, ...design });
  function remember() { const r = row(); past.push({ design: r.design, modelId: r.modelId, name: r.name, look: r.look }); if (past.length > 60) past.shift(); }
  function change(fn) { remember(); trial = draft = null; const ok = fn(); if (!ok) past.pop(); ctx.refresh(); if (!ok) ctx.redraw(); }
  // 打完字存起來，但不重畫這一頁：存的時機是手指按下別顆按鈕的那一刻，這時把按鈕換掉，那一下就點空了。
  function typed(fn) {
    remember(); trial = draft = null;
    if (!fn()) { past.pop(); ctx.refresh(); ctx.redraw(); return; }
    ctx.refresh({ frame: false });
    ctx.$('.md-ff [data-a="undo"]').disabled = false;
    const r = row(), plate = ctx.$('.md-lkp .md-plt'); if (plate) plate.textContent = nameOf(r);
  }
  function undo() {
    const r = row(), was = past.pop(); if (!was) return; trial = draft = null;
    if (was.modelId !== r.modelId) host.setModel(r.id, was.modelId);
    if (was.name !== r.name) host.setName(r.id, was.name);
    if (was.look !== r.look) host.setLook(r.id, was.look);
    host.setDesign(r.id, was.design); ctx.refresh();
  }
  const drop = () => { if (!trial) return; trial = null; ctx.restage(); };
  const ACT = {
    tab(k) { tab = k; drop(); ctx.redraw(true); ctx.look(LOOK[k]); },
    area(a) { area = a; drop(); ctx.redraw(); },
    group(i) { group = +i; ctx.redraw(); },
    set(i) { const [, paint, pattern] = SETS[i]; change(() => save({ paint: { ...paint }, pattern })); },
    paint(hex) {
      if (locked(COLORS.find(c => c[0] === hex)?.[2])) { trial = { paint: { area, hex } }; ctx.restage(); ctx.redraw(); return; }
      const paint = { ...row().design?.paint }; if (hex) paint[area] = hex; else delete paint[area]; change(() => save({ paint }));
    },
    pattern(k) {
      const d = modelOf(row()), paint = { ...d.paint }, i = +k;
      if (i && !paint.second) { const b = colorAt(d, d.model, 'band'); paint.second = b && b !== colorAt(d, d.model, 'body') ? b : NAVY; }
      if (i === 10 && !paint.line) paint.line = thirdOf(paint.second);
      if (i) { paint.band = 'body'; area = 'second'; } else if (paint.band === 'body') delete paint.band;   // 有圖案時腰帶跟車身同色，圖案才不會被切斷
      change(() => save({ pattern: i, paint }));
    },
    head(m) { const r = row(), set = setOf(r.modelId, r.design), keep = coachesFor(m).includes(set.coach); change(() => host.setModel(r.id, m) && save(keep && r.design?.coach ? { count: Math.min(set.count, maxCoaches(m)) } : { coach: null, count: null })); },
    coach(c) { const r = row(); change(() => save({ coach: c, count: setOf(r.modelId, r.design).count })); },
    count(k) { const r = row(), set = setOf(r.modelId, r.design); change(() => save({ coach: set.coach, count: Math.min(maxCoaches(r.modelId), Math.max(1, set.count + +k)) })); },
    mk(id) { const r = row(); if (id && !r.earned[id]) { trial = { mark: id }; ctx.refresh(); } else change(() => host.setLook(r.id, { ...r.look, mark: id || null })); ctx.look('mark'); },
    pl(id) { const r = row(), by = PLATES[id].by; if (by && !r.earned[by]) { trial = { plate: id }; ctx.refresh(); } else change(() => host.setLook(r.id, { ...r.look, plate: id })); },
    undo,
  };
  // 打字、調色的當下只動 3D，不重畫這一頁：選色器會被關掉，注音打到一半的字會不見。選定才存。
  const FIELD = {
    own: { live(v, el) { trial = null; draft = { design: { paint: { ...row().design?.paint, [area]: v.toUpperCase() } } }; for (const i of [el.previousElementSibling, ctx.$(`.dd-areas [data-k="${area}"] i`)]) if (i) i.style.background = v; }, set: v => change(() => save({ paint: { ...row().design?.paint, [area]: v.toUpperCase() } })) },
    name: { live(v) { draft = { name: v.trim() }; }, set: v => { const name = v.trim(); if (name === row().name) { draft = null; ctx.restage(); return; } typed(() => { const ok = host.setName(row().id, name); if (!ok) ctx.hint(tr('名字要一到五個字')); return ok; }); } },
    no: { live(v) { draft = { design: { no: v.trim() } }; }, set: v => { const no = v.trim(); if (no !== (row().design?.no || '')) typed(() => save({ no })); } },
    bare: { set: (v, el) => change(() => save({ bare: !el.checked })) },
    line: { set: v => { trip = { ...trip, line: v, from: 0, to: Math.min(3, dirOf(v).stations.length - 1) }; ctx.redraw(); } },
    from: { set: v => { trip.from = +v; if (trip.to <= trip.from) trip.to = Math.min(trip.from + 3, dirOf(trip.line).stations.length - 1); ctx.redraw(); } },
    to: { set: v => { trip.to = +v; ctx.redraw(); } },
  };
  function put(canvas, mode, a, b, { band, line, roof, face } = {}) {
    const s = swatch(mode, a, b, 228, 90, line), g = canvas.getContext('2d'); canvas.width = 228; canvas.height = 90; g.drawImage(s, 0, 0);
    if (band) { g.fillStyle = band; g.fillRect(0, 54, 228, 14); }
    if (face) { g.fillStyle = face; g.beginPath(); g.roundRect(196, 10, 44, 48, 10); g.fill(); }
    if (roof) { g.fillStyle = roof; g.fillRect(0, 0, 228, 11); }
  }
  return {
    now,
    get view() { return LOOK[tab]; },
    get trip() { return trip.state === 'pick' ? { line: trip.line, from: trip.from, to: trip.to } : { to: trip.to }; },
    html: (page, r) => (page === 'design' ? designHTML(r) : departHTML(r)),
    // 自己設計的車（my-train-designer.js）另有一套頁面，標誌跟性能這兩塊借這裡的
    sign: signHTML, lockIcon: LOCK, lockNote,
    figures(design, modelId) { const f = figures({ modelId, design }); return figuresHTML(f, 0, stuckOn(f).map(lineLabel).filter(Boolean)); },
    /** 這一頁的小圖：配色、圖案、整列側面 */
    paint(frame) {
      const r = row(), d = now(r);
      for (const c of frame.querySelectorAll('canvas[data-set]')) { const [, paint, pattern] = SETS[c.dataset.set], s = { ...d, paint, pattern }; const of = a => (areasOf(s).some(([x]) => x === a) ? colorAt(s, s.model, a) : null); put(c, pattern, colorAt(s, s.model, 'body'), colorAt(s, s.model, 'second'), { band: paint.band === 'body' ? null : of('band'), line: of('line'), roof: of('roof'), face: of('face') }); }
      for (const c of frame.querySelectorAll('canvas[data-pat]')) { const body = colorAt(d, d.model, 'body'), band = colorAt(d, d.model, 'band'); const second = d.paint.second || (band === body ? NAVY : band); put(c, +c.dataset.pat, body, second, { line: d.paint.line || (c.dataset.pat === '10' ? thirdOf(second) : null) }); }
      const strip = frame.querySelector('.dd-strip'); if (strip && isOwn(r.design)) Promise.all([import('./rail-3d/own-side.js'), import('./rail-3d/vendor/three.module.js')]).then(([x, T]) => { if (strip.isConnected) x.drawSide(T, strip, r.design); }).catch(console.warn);
      else if (strip) drawTrain(strip, d, carsOf({ modelId: r.modelId, design: setOf(r.modelId, r.design) }));
    },
    act(a, k) { if (!ACT[a]) return false; ACT[a](k); return true; },
    field(kind, el) { const f = FIELD[el.dataset.a]; if (!f) return; if (kind === 'input') { if (f.live) { f.live(el.value, el); ctx.restage(); } } else if (kind === 'change') f.set(el.value, el); else if (kind === 'focus' && (el.dataset.a === 'name' || el.dataset.a === 'no')) ctx.look('side'); },
    enter(page) { trial = draft = null; if (page === 'design') { past = []; lines || loadLines().then(l => { lines = l; }, () => {}); return LOOK[tab]; } trip = null; return null; },
    /** 離開這一頁：試色、試掛的還原。回傳 3D 要不要重畫 */
    leave() { const dirty = !!(trial || draft); trial = draft = null; return dirty; },
  };
}
