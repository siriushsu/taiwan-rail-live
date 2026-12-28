// 機務段的存檔：每列車停第幾股、塗裝與編組，還有沒排班、只停著的車。這裡只有規則與讀寫，畫面在 my-train-depot.js。
// 跟車隊（my-train-plan.js 的 fleet）分開存：App 那邊只有 6 股，讀寫車隊時會把不認得的欄位丟掉。
// 一筆 item：{ id, u 最後改動的毫秒, slot 第幾股（0～11）或 null, design 塗裝與編組或 null, park 沒排班的車或 null }。
// id 跟車隊同一套（my:…）。排了班的車，名字、車款、里程、成就都在車隊那邊，這裡的 park 是 null；只停著的車在 park 裡。
(() => {
  'use strict';
  const SLOTS = 12, ITEM_MAX = 24, GONE_MAX = 100;
  const KEY = 'trainmap-my-yard-v1', OWNER_KEY = 'trainmap-my-fleet-owner', LAST_UID_KEY = 'trainmap-account-last-uid'; // 分區規則同 my-train-ui.js 的 storeLoad
  const ID_RE = /^my:[0-9A-Za-z-]{8,}$/, HEX_RE = /^#[0-9A-F]{6}$/, MODEL_RE = /^[0-9a-z-]{2,20}$/;
  const AREAS = ['body', 'second', 'line', 'band', 'roof', 'face', 'door', 'skirt', 'seat'], SAME = ['band', 'face', 'door'], PATTERN_MAX = 16, NO_MAX = 6, CARS_MAX = 12, BODY_MAX = 40;
  const P = () => MyTrainPlan;

  // ── 形狀 ──
  // 自己設計的車體。有哪些樣子、範圍多大由 rail-3d/train-spec.js 認，這裡只看格式：舊分頁不認得新樣子，丟掉的話同步會把別台設計好的車清掉。
  function body(b) {
    if (!b || typeof b !== 'object' || typeof b.nose !== 'string') return null;
    const out = {}, word = v => typeof v === 'string' && /^[a-zA-Z0-9]{1,12}$/.test(v);
    for (const [k, v] of Object.entries(b).slice(0, BODY_MAX)) {
      if (!/^[a-zA-Z]{1,12}$/.test(k)) continue;
      if (k === 'cars') { if (Array.isArray(v)) out.cars = v.filter(word).slice(0, CARS_MAX - 1); } else if (typeof v === 'boolean' || Number.isFinite(v) || word(v)) out[k] = v;
    }
    return out.nose ? out : null;
  }
  // paint：{ 部位: 色碼 }，band、face、door 可以是 'body'（跟車身同色）。coach、count 是機車頭後面掛哪種客車、幾節；bare 是車身不寫名字。
  function design(d) {
    if (!d || typeof d !== 'object') return null;
    const paint = {}, src = d.paint && typeof d.paint === 'object' ? d.paint : {};
    for (const a of AREAS) { const c = String(src[a] || '').toUpperCase(); if (HEX_RE.test(c)) paint[a] = c; else if (SAME.includes(a) && src[a] === 'body') paint[a] = 'body'; }
    const out = {
      paint, pattern: Number.isInteger(d.pattern) && d.pattern > 0 && d.pattern <= PATTERN_MAX ? d.pattern : 0,
      coach: typeof d.coach === 'string' && MODEL_RE.test(d.coach) ? d.coach : null,
      count: Number.isInteger(d.count) && d.count >= 1 && d.count <= CARS_MAX ? d.count : null,
      no: [...String(d.no == null ? '' : d.no).trim()].slice(0, NO_MAX).join(''), bare: d.bare === true,
    };
    if (!out.coach || !out.count) out.coach = out.count = null;
    const own = body(d.body); if (own) out.body = own;
    return own || Object.keys(paint).length || out.pattern || out.coach || out.no || out.bare ? out : null;
  }
  // 車款只看格式：還開著舊分頁的裝置不認得新車款，在這裡丟掉的話，同步會把別台停好的車清掉。不認得的留在存檔裡，不排股、不畫。
  function park(p) {
    if (!p || typeof p !== 'object' || !MODEL_RE.test(p.modelId)) return null;
    const nm = P().validateName(p.name || ''), f = P().fleetFields(p);
    return { name: nm.ok ? nm.name : '', modelId: p.modelId, firstDay: f.firstDay, hand: f.hand, earned: f.earned, look: f.look };
  }
  function item(v) {
    if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !ID_RE.test(v.id)) return null;
    return { id: v.id, u: Number.isFinite(v.u) && v.u >= 0 ? v.u : 0, slot: Number.isInteger(v.slot) && v.slot >= 0 && v.slot < SLOTS ? v.slot : null, design: design(v.design), park: park(v.park) };
  }
  const byId = (a, b) => a.id.localeCompare(b.id);
  // 只停著的車先留，其他照最後改動的時間：車隊那邊已經刪掉的車，留下來的塗裝會最先被擠掉。
  const trim = list => (list.length <= ITEM_MAX ? list : [...list].sort((a, b) => !!b.park - !!a.park || b.u - a.u || byId(a, b)).slice(0, ITEM_MAX));
  const defaults = () => ({ v: 1, items: [], gone: [] });
  function sanitize(raw) {
    const out = defaults();
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return out;
    const seen = new Set();
    for (const v of Array.isArray(raw.items) ? raw.items : []) { const it = item(v); if (it && !seen.has(it.id)) { seen.add(it.id); out.items.push(it); } }
    out.items = trim(out.items).sort(byId);
    out.gone = P().goneOf(raw.gone).slice(0, GONE_MAX);
    return out;
  }

  // ── 讀寫 ──
  const uidNow = () => { try { return typeof userDataActiveUid === 'function' ? userDataActiveUid() : null; } catch (e) { return null; } };
  const keyOf = uid => (uid ? KEY + ':uid:' + uid : KEY);
  function load(uid = uidNow()) {
    let text = null;
    try { text = localStorage.getItem(keyOf(uid)); } catch (e) { return defaults(); }
    if (text != null) { try { return sanitize(JSON.parse(text)); } catch (e) { return defaults(); } }
    if (!uid) return defaults();
    // 分區第一次讀：共用那份是本人的才接手。主人由 my-train-ui.js 記，要先讀過車隊。
    let owner = null, moved = defaults();
    try { owner = localStorage.getItem(OWNER_KEY) || localStorage.getItem(LAST_UID_KEY); } catch (e) {}
    if (!owner || owner === uid) moved = load(null);
    try { localStorage.setItem(keyOf(uid), JSON.stringify(moved)); } catch (e) {}
    return moved;
  }
  function save(data, uid = uidNow()) {
    if (!data || !Array.isArray(data.items)) return false;
    try { localStorage.setItem(keyOf(uid), JSON.stringify(sanitize({ ...data, v: 1 }))); } catch (e) { return false; }
    return true;
  }
  function forget(uid) {
    let owner = null;
    try { owner = localStorage.getItem(OWNER_KEY); } catch (e) {}
    for (const key of !owner || owner === uid ? [keyOf(uid), KEY] : [keyOf(uid)]) { try { localStorage.removeItem(key); } catch (e) {} }
  }

  // ── 改動：都回傳新的存檔 ──
  const find = (yard, id) => yard.items.find(x => x.id === id) || null;
  function put(yard, id, patch, now = Date.now()) {
    const old = find(yard, id), next = { id, slot: null, design: null, park: null, ...old, ...patch, u: now };
    return { ...yard, items: [...yard.items.filter(x => x !== old), next].sort(byId) };
  }
  const drop = (yard, id, now = Date.now()) => ({ ...yard, items: yard.items.filter(x => x.id !== id), gone: [...yard.gone.filter(g => g.id !== id), { id, deletedAt: now }] });
  /** 開了一趟：次數與公里照車隊的 hand 記（各裝置分開，合併時取多的） */
  function addRun(p, device, { n = 1, km, stops }, today) {
    const h = p.hand[device] || { n: 0, km: 0, stops: 0, meets: 0 };
    return {
      ...p, firstDay: p.firstDay && p.firstDay <= today ? p.firstDay : today, earned: { maiden: today, ...p.earned },
      hand: { ...p.hand, [device]: { ...h, n: h.n + n, km: Math.round((h.km + km) * 10) / 10, stops: h.stops + stops } },
    };
  }

  // ── 每一股停誰 ──
  const shown = x => !!x.park && !!P().MODELS[x.park.modelId];
  // 車隊的車一定有位子（上限剛好 12 列），只停著的車補剩下的股。想停的股被佔走就往下找空股；停不下的算待命。
  function layout(trains, yard) {
    const rows = Array(SLOTS).fill(null), mine = new Map(yard.items.map(x => [x.id, x])), sched = new Set(trains.map(t => t.id));
    const all = [...[...trains].sort(byId).map(train => ({ id: train.id, train, item: mine.get(train.id) || null })), ...yard.items.filter(x => shown(x) && !sched.has(x.id)).map(it => ({ id: it.id, train: null, item: it }))];
    const wait = all.filter(e => {
      const want = e.item?.slot ?? e.train?.track ?? null;
      if (want === null || rows[want]) return true;
      rows[want] = e; return false;
    });
    const standby = wait.filter(e => { const i = rows.indexOf(null); if (i < 0) return true; rows[i] = e; return false; });
    return { rows, standby };
  }
  /** 已經排班的車還帶著停車時的紀錄：併進車隊那筆。late 是 merge 帶出來的。沒有這種車回 null */
  function absorb(trains, yard, late = []) {
    const parks = [...late, ...yard.items].filter(x => x.park && trains.some(t => t.id === x.id));
    if (!parks.length) return null;
    return {
      trains: trains.map(t => parks.filter(x => x.id === t.id).reduce((a, x) => {
        const m = mergeItem({ park: a }, { park: x.park }).park;
        return { ...a, hand: m.hand, earned: m.earned, firstDay: m.firstDay };
      }, t)),
      yard: { ...yard, items: yard.items.map(x => (parks.includes(x) ? { ...x, park: null, u: Date.now() } : x)) },
    };
  }
  const freeSlot = (trains, yard) => layout(trains, yard).rows.indexOf(null);
  /** 給車隊的統計與成就用：排了班的車帶股號，只停著的車當成沒有路線的一列（只算里程與趟數） */
  function asFleet(trains, yard) {
    const { rows } = layout(trains, yard), at = new Map(rows.flatMap((e, i) => (e ? [[e.id, i]] : [])));
    return [...trains.map(t => ({ ...t, track: at.get(t.id) ?? null })), ...yard.items.filter(x => shown(x) && !trains.some(t => t.id === x.id)).map(asTrain)];
  }
  const asTrain = it => (!shown(it) ? null : { id: it.id, u: it.u, name: it.park.name, modelId: it.park.modelId, sys: P().MODELS[it.park.modelId].sys, track: null, legs: [], outRun: null, judged: null, parked: true, firstDay: it.park.firstDay, hand: it.park.hand, earned: it.park.earned, look: it.park.look });

  // ── 帳號同步：users/{uid}/data/depot，一列車一筆 ──
  const cloudValue = v => { const it = item(v); if (!it) return null; const { u, ...value } = it; return value; };
  const toCloud = yard => ({ items: yard.items.map(({ u, ...value }) => ({ id: value.id, value, updatedAt: u })).sort(byId), tombstones: [...yard.gone].sort(byId) });
  function mergeItem(newer, older) {
    if (!newer.park || !older.park) return newer;
    const hand = P().mergeHand(newer.park.hand, older.park.hand), earned = { ...older.park.earned };
    for (const [k, d] of Object.entries(newer.park.earned)) if (!earned[k] || d < earned[k]) earned[k] = d;
    return { ...newer, park: { ...newer.park, hand, earned, firstDay: [newer.park.firstDay, older.park.firstDay].filter(Boolean).sort()[0] || null } };
  }
  // 規則同 MyTrainPlan.fleetMerge：updatedAt 新的贏，平手算雲端的；刪除不早於最後一次修改就算刪了。
  // late：一邊已經排班、另一邊還當它停著的那份紀錄，存檔裡不留，交給 absorb 併進車隊。
  function merge(local, cloud) {
    const gone = new Map(), mine = new Map(local.items.map(i => [i.id, i])), theirs = new Map(cloud.items.map(i => [i.id, i]));
    for (const t of [...local.tombstones, ...cloud.tombstones]) gone.set(t.id, Math.max(gone.get(t.id) || 0, t.deletedAt));
    const items = [], late = [];
    for (const id of new Set([...mine.keys(), ...theirs.keys()])) {
      const l = mine.get(id), c = theirs.get(id), top = !c || (l && l.updatedAt > c.updatedAt) ? l : c, low = top === l ? c : l;
      if (gone.has(id) && gone.get(id) >= top.updatedAt) continue;
      if (!top.value.park && low?.value.park) late.push({ id, park: low.value.park });
      items.push({ id, value: low ? mergeItem(top.value, low.value) : top.value, updatedAt: top.updatedAt });
    }
    const kept = new Set(trim(items.map(i => ({ id: i.id, u: i.updatedAt, park: i.value.park }))).map(i => i.id));
    return { items: items.filter(i => kept.has(i.id)).sort(byId), tombstones: P().goneOf([...gone].map(([id, deletedAt]) => ({ id, deletedAt }))).sort(byId), late };
  }
  const fromCloud = col => ({ v: 1, items: col.items.map(i => ({ ...i.value, u: i.updatedAt })), gone: col.tombstones });

  globalThis.MyTrainYard = { SLOTS, NO_MAX, CARS_MAX, design, load, save, forget, find, put, drop, addRun, layout, freeSlot, absorb, asFleet, asTrain, cloudValue, toCloud, merge, fromCloud };
})();
