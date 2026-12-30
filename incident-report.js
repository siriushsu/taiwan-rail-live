/* 旅客事故回報：回報表單、地圖標記、回報卡（現場回覆、檢舉、撤下），並把進行中的回報交給公告橫幅。
 * 伺服器規則在 scripts/incident_report.mjs，距離規則在 incident-near.mjs；該找誰的內容在 data/incident_help.json（App 也用同一份）。
 * 文字一律標明是旅客回報；只在送出或回覆的那一刻取定位，座標不存。 */
(function (global) {
  'use strict';
  const POLL_MS = 60e3, POS_FRESH_MS = 20e3, SECOND_FIX_MS = 4000;
  // 系統與路線 → i18n/stations.json 與 state.*Sel 用的系統鍵
  const CATALOG = { tra: 'tra_sched', thsr: 'thsr_sched', afr: 'afr_sched', trtc: 'mrt', tymc: 'tymc', tmrt: 'tmrt', krtc: 'krtc', klrt: 'krtc' };
  const NTMETRO = { Y: 'mrt', V: 'ntdlrt', VB: 'ntdlrt', K: 'ntalrt', LB: 'sanying' };
  const SYS_LABEL = { tra: '台鐵', thsr: '高鐵', afr: '林鐵', trtc: '台北捷運', ntmetro: '新北捷運', tymc: '桃園機捷', tmrt: '台中捷運', krtc: '高雄捷運', klrt: '高雄輕軌' };
  const KINDS = [
    ['accident', '列車或平交道事故', '有列車或平交道事故'], ['person', '軌道上有人', '軌道上有人'],
    ['injury', '有人受傷或不適', '有人受傷或身體不適'], ['conflict', '旅客衝突', '有旅客衝突'],
    ['smoke', '煙霧或火警', '有煙霧或火警'], ['suspicious', '可疑物品', '有可疑物品'],
    ['obstacle', '軌道有異物', '軌道有異物'], ['equipment', '車門或設備故障', '有車門或設備故障'],
  ];
  let host, tr, esc, lib, places, help, items = [], markers = new Map(), pos = null, admin = false;
  let view = null, form = null, busy = false, note = '', waiting = false, opener = null, modal, body, head;

  const catalogOf = e => e.sys === 'ntmetro' ? NTMETRO[e.line] : CATALOG[e.sys];
  const zh = () => host.lang() === 'zh-TW';
  const gap = () => zh() ? '' : ' '; // 句子之間：中文不空格
  const station = e => { const n = host.stationName(e.station, catalogOf(e)); return zh() && !/站$/.test(n) ? n + '站' : n; };
  const what = e => tr((KINDS.find(k => k[0] === e.kind) || KINDS[0])[2]);
  const title = e => tr('{station}{what}', { station: station(e), what: what(e) });
  const hm = ms => new Date(ms + 8 * 3600e3).toISOString().slice(11, 16);
  const said = e => {
    const v = { n: e.reports, time: hm(e.at) };
    if (e.over) return e.reports > 1 ? tr('{n} 位旅客回報，最早 {time}，當時已經結束。', v) : tr('1 位旅客在 {time} 回報，當時已經結束。', v);
    return e.reports > 1 ? tr('{n} 位旅客回報，最早 {time}，還在發生。', v) : tr('1 位旅客在 {time} 回報，還在發生。', v);
  };
  const aboard = e => e.trainNo ? tr('在 {train} 次車上。', { train: e.trainNo }) : e.toward ? tr('在往{station}的車上。', { station: host.stationName(e.toward, catalogOf(e)) }) : '';
  const tag = e => e.official ? tr('官方已公告') : e.news ? tr('旅客回報，已有新聞報導') : tr('旅客回報，尚未證實');
  const keyOf = e => e.sys + '|' + e.station;

  // ── 資料 ───────────────────────────────────────────────────────────────────────────────
  async function refresh() {
    if (document.hidden) return;
    try {
      const r = await fetch(host.url('api/incident'));
      if (r.ok) setItems((await r.json()).items || []);
    } catch (e) {}
  }
  function setItems(list) {
    if (JSON.stringify(list) === JSON.stringify(items)) return;
    items = list; drawMarkers(); host.changed();
    if (view) render();
  }
  function merge(id, item) { setItems(items.filter(e => e.id !== id && !(item && e.id === item.id)).concat(item || []).sort((a, b) => b.updatedAt - a.updatedAt)); }
  // 給公告橫幅與公告面板：vis 是目前看得到的系統鍵
  const alerts = vis => items.filter(e => vis.has(catalogOf(e))).map(e => ({
    incident: e.id, sig: `incident-${e.id}-${e.reports}-${e.official ? 1 : 0}`, sysLabel: SYS_LABEL[e.sys], title: tr('旅客回報：{title}', { title: title(e) }), desc: [tag(e) + (zh() || host.lang() === 'ja' ? '。' : '.'), said(e), aboard(e)].filter(Boolean).join(gap()),
  }));

  // ── 看板、跟車卡上的提示：接下來一小時會開到那一站的車才標 ─────────────────────────────────
  // run：{ cat, line 捷運才有, no 國鐵車次, stops: [[站名, 幾秒後到]] }，只含還沒開過的站
  const AHEAD_SEC = 3600, plain = n => String(n).replace(/臺/g, '台');
  const trunk = id => id.startsWith('O_') ? 'O' : id === 'VB' ? 'V' : id; // 兩條線共用同一段軌道：中和新蘆線的兩支、淡海輕軌的兩線
  const sameLine = (e, cat, line) => !e.over && catalogOf(e) === cat && (!line || trunk(e.line) === trunk(line));
  const lateText = list => !list.length ? '' : tr('台鐵即時：{list}', { list: list.every(x => !(x.min > 0)) ? tr('附近的車目前都準點')
    : list.map(x => x.min > 0 ? tr('{train} 次晚 {n} 分', { train: x.no, n: x.min }) : tr('{train} 次準點', { train: x.no })).join(zh() || host.lang() === 'ja' ? '、' : ', ') });
  const who = e => {
    const v = { n: e.reports, time: hm(e.at) }, one = !(e.reports > 1);
    if (!e.official && !e.news) return one ? tr('1 位旅客在 {time} 回報，尚未證實。', v) : tr('{n} 位旅客回報，最早 {time}，尚未證實。', v);
    return (one ? tr('1 位旅客在 {time} 回報。', v) : tr('{n} 位旅客回報，最早 {time}。', v)) + gap() + (e.official ? tr('官方已公告。') : tr('已有新聞報導。'));
  };
  function noteHtml(list, ahead, late, toward = '') {
    const e = list[0]; if (!e) return '';
    const more = list.length > 1 ? tr('另有 {n} 件', { n: list.length - 1 }) : '', live = late && e.sys === 'tra' ? lateText(late(e.station, e.trainNo)) : '';
    return `<button type="button" class="inc-ahead" data-incident="${e.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 21 19.500H3z"/><path d="M12 10v4M12 17v.1"/></svg>`
      + `<span><b>${esc(ahead ? tr('前方{title}', { title: title(e) }) : title(e))}</b><small>${esc([who(e), toward, aboard(e), more].filter(Boolean).join(gap()))}</small>${live ? `<small class="live">${esc(live)}</small>` : ''}</span><i aria-hidden="true">›</i></button>`;
  }
  // 這幾班車前方最近的一件。shown：同一張看板已經標過的，不重複標；at：這張看板的站，另外標在最上面（hereNote）
  // toward：[{ name, run }] 同一條線標題下的每一組。有的車不會經過時，寫明往哪裡的會
  function aheadNote(runs, { shown, at, late, toward = [] } = {}) {
    if (!items.length) return '';
    const best = new Map();
    for (const r of runs) for (const e of items) {
      if (shown && shown.has(e.id) || plain(e.station) === plain(at) || !sameLine(e, r.cat, r.line)) continue;
      const own = !!r.no && e.trainNo === String(r.no), s = r.stops.find(x => plain(x[0]) === plain(e.station) && x[1] <= AHEAD_SEC);
      if (!own && !s) continue;
      const sec = own ? -1 : s[1], old = best.get(e);
      if (!old || sec < old.sec) best.set(e, { sec, ahead: !!s });
    }
    const list = [...best].sort((a, b) => a[1].sec - b[1].sec || b[0].updatedAt - a[0].updatedAt);
    if (shown) list.forEach(x => shown.add(x[0].id));
    if (!list.length) return '';
    const e = list[0][0], same = toward.filter(x => sameLine(e, x.run.cat, x.run.line)), pass = same.filter(x => x.run.stops.some(s => plain(s[0]) === plain(e.station) && s[1] <= AHEAD_SEC));
    const which = pass.length < same.length ? tr('往{list}的車會經過。', { list: [...new Set(pass.map(x => x.name))].join(zh() || host.lang() === 'ja' ? '、' : ', ') }) : '';
    return noteHtml(list.map(x => x[0]), list[0][1].ahead, late, which);
  }
  // 看板這一站自己的回報。lines：[{ cat, line }]
  const hereNote = (lines, name, late) => noteHtml(items.filter(e => plain(e.station) === plain(name) && lines.some(l => sameLine(e, l.cat, l.line))), false, late);

  // ── 地圖標記：一站一個，永遠在車站的位置 ─────────────────────────────────────────────────
  function drawMarkers() {
    const map = host.map(), want = new Map();
    if (!map) return;
    for (const e of items) want.set(keyOf(e), [...(want.get(keyOf(e)) || []), e]);
    for (const [k, m] of markers) if (!want.has(k)) { m.remove(); markers.delete(k); }
    for (const [k, list] of want) {
      let m = markers.get(k);
      if (!m) {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'incident-pin'; el.style.zIndex = '592'; // 釘的高度規則見 index.html pinIcon()
        el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500 22 20.500H2z"/><path d="M12 10v5M12 17.800v.1"/></svg><i></i>';
        el.addEventListener('click', ev => { ev.stopPropagation(); openCards(k); });
        m = new global.maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([list[0].lon, list[0].lat]).addTo(map);
        markers.set(k, m);
      }
      const el = m.getElement();
      el.querySelector('i').textContent = list.length > 1 ? list.length : '';
      el.setAttribute('aria-label', list.map(title).join('、')); el.title = list.map(title).join('、');
      el.classList.toggle('over', list.every(e => e.over));
    }
  }

  // ── 對話框 ─────────────────────────────────────────────────────────────────────────────
  function show() {
    if (modal.hidden) opener = document.activeElement;
    modal.hidden = false; render(); body.scrollTop = 0;
    requestAnimationFrame(() => modal.querySelector('.takeout-head button').focus());
  }
  function close() {
    if (modal.hidden) return;
    modal.hidden = true; view = null; note = ''; waiting = false;
    if (opener && document.contains(opener)) opener.focus();
    opener = null;
  }
  function openCards(key) { view = { key }; note = ''; show(); askAdmin(); }
  function openItem(id) { const e = items.find(x => x.id === id); if (e) openCards(keyOf(e)); }
  function openForm() { form = { kind: null, over: false, pick: null, options: [], others: [], geo: 'asking' }; view = { form: true }; note = ''; show(); locate(); }

  async function load() {
    if (!lib) lib = await import('./incident-near.mjs');
    if (!help) help = await fetch('./data/incident_help.json').then(r => r.ok ? r.json() : null).catch(() => null);
    if (!places) { const r = await fetch('./data/incident_places.json'); if (!r.ok) throw new Error('places'); places = (await r.json()).lines.map(l => ({ ...l, cat: catalogOf({ sys: l.sys, line: l.id }) })); }
  }
  // 取定位；失敗時 form.geo 或 note 寫原因
  const geoReason = e => e && e.code === 1 ? 'denied' : 'failed';
  async function position(maximumAge = 5000) {
    if (pos && Date.now() - pos.at < POS_FRESH_MS) return pos;
    const c = await host.geo({ maximumAge }), ok = v => Number.isFinite(v) && v >= 0 ? v : null; // iOS 沒有速度時給 -1
    return pos = { lat: c.latitude, lon: c.longitude, acc: c.accuracy || 0, speed: ok(c.speed), head: ok(c.heading), at: Date.now() };
  }
  const placeKey = x => x.train ? ['t', x.line.sys, x.line.id, x.train.no || x.train.id].join('|') : ['s', x.line.sys, x.line.id, x.s[0]].join('|');
  // 按下回報就定位，對照地圖上此刻的車，把在哪班車或哪一站先填好
  function guess(f, p) {
    f.geo = 'rough'; f.options = []; f.others = [];
    if (p.acc > lib.ACC_MAX_M) return;
    const near = lib.nearLines(p, places);
    f.geo = near.length ? 'ok' : 'far';
    if (!near.length) return;
    f.options = lib.placeOptions(p, near, host.trains());
    const shown = new Set(f.options.map(placeKey));
    f.others = near.flatMap(x => x.near.map(n => ({ line: x.line, s: n.s }))).filter(x => !shown.has(placeKey(x)));
    f.pick = placeKey(f.options[0]);
  }
  async function locate() {
    const f = form, live = () => form === f && view && view.form; f.geo = 'asking'; render();
    try {
      await load(); const p = await position(); guess(f, p); if (live()) render();
      if (f.geo !== 'ok' || p.speed != null) return;
      // 手機沒給速度：隔幾秒再量一次，分得出是在車上還是在月台。他已經自己選了就不改
      await new Promise(r => setTimeout(r, SECOND_FIX_MS));
      if (!live() || f.touched || busy) return;
      pos = null; const q = await position(0).catch(() => pos = p), d = lib.metres(p.lat, p.lon, q.lat, q.lon);
      if (q !== p && q.speed == null && d > Math.max(30, Math.min(p.acc, 150))) { q.speed = d / ((q.at - p.at) / 1000); q.head = lib.bearing(p, q); }
      if (live() && !f.touched) guess(f, q);
    } catch (e) { f.geo = geoReason(e); }
    if (live()) render();
  }

  const GEO_TEXT = {
    asking: () => tr('正在用定位找你在哪班車或哪一站…'),
    ok: () => tr('依你現在的位置和時間填好了，不對可以改。座標不會存下來。'),
    far: () => tr('你現在不在車站或軌道附近，不能回報。'),
    rough: () => tr('定位誤差太大，請到訊號好一點的地方再試。'),
    denied: () => tr('沒有定位權限，不能回報。請到瀏覽器或系統設定允許這個網站使用位置；從主畫面圖示開啟的，請改用瀏覽器開 railisland.tw。'),
    failed: () => tr('現在抓不到定位，請再試一次。'),
  };
  const ERROR_TEXT = {
    cooldown: j => tr('你剛剛回報過另一件，{n} 分鐘後才能再回報。', { n: Math.ceil((j.waitSec || 60) / 60) }),
    suspended: j => tr('這個帳號有回報被判定沒有這回事，{date} 以後才能再回報。', { date: new Date((j.until || Date.now()) + 8 * 3600e3).toISOString().slice(0, 10).replaceAll('-', '/') }),
    too_far: () => tr('你現在離這一站太遠，不能回報或回覆。'),
    low_accuracy: () => tr('定位誤差太大，請到訊號好一點的地方再試。'),
    gone: () => tr('這則回報已經撤下了。'),
  };

  const lineLabel = l => tr(SYS_LABEL[l.sys]) + (l.sys === 'thsr' ? '' : ' ' + host.routeName(l.name, l.cat));
  const stopName = x => station({ sys: x.line.sys, line: x.line.id, station: x.s[0] });
  function placeRow(x) {
    const t = x.train, to = t && t.to && host.stationName(t.to, x.line.cat);
    const name = !t ? stopName(x) : t.no ? tr('{system} {train} 次', { system: tr(SYS_LABEL[x.line.sys]), train: t.no }) : lineLabel(x.line);
    const more = !t ? lineLabel(x.line) : [to && tr('往{station}', { station: to }), tr('在{station}附近', { station: stopName(x) })].filter(Boolean).join(' · ');
    const key = placeKey(x);
    return `<button type="button" role="radio" class="inc-place" data-set="pick" data-v="${esc(key)}" aria-checked="${key === form.pick}"><i>${esc(t ? tr('車上') : tr('車站'))}</i><b>${esc(name)}</b><span>${esc(more)}</span></button>`;
  }
  const placeRows = () => `<div role="radiogroup" aria-label="${esc(tr('在哪裡'))}">${form.options.map(placeRow).join('')}</div>${form.others.length ? `<select id="incidentPlace" aria-label="${esc(tr('選其他車站'))}"><option value="">${esc(tr('選其他車站'))}</option>${form.others.map(x => {
    const v = placeKey(x); return `<option value="${esc(v)}"${v === form.pick ? ' selected' : ''}>${esc(stopName(x) + (zh() ? `（${lineLabel(x.line)}）` : ` (${lineLabel(x.line)})`))}</option>`;
  }).join('')}</select>` : ''}`;
  const radio = (name, value, on, label) => `<button type="button" role="radio" data-set="${name}" data-v="${value}" aria-checked="${on}">${esc(label)}</button>`;
  const picked = () => [...form.options, ...form.others].find(o => placeKey(o) === form.pick);
  const sayIn = text => text[Math.max(0, ['zh-TW', 'en', 'ja', 'ko'].indexOf(host.lang()))];
  // 簡訊是寄給警察局的，一律寫中文；第幾車留給他自己填
  function smsHref(x) {
    const num = help && x && help.sms[x.s[5]], train = x && x.train;
    if (!num) return '';
    const at = `${SYS_LABEL[x.line.sys]}${train && train.no ? ` ${train.no} 次` : x.line.sys === 'thsr' || x.line.sys === 'klrt' ? '' : ` ${x.line.name}`}`, stop = x.s[0].replace(/站$/, '') + '站';
    return `sms:${num}?&body=${encodeURIComponent(`${at}${train ? `${train.to ? `（往${train.to}）` : ''}，車上，${stop}附近，第＿車。` : `${stop}。`}${KINDS.find(k => k[0] === form.kind)[2]}。`)}`;
  }
  // 先教他找到人，再問要不要告訴別人：照選到的系統、車型、位置與狀況換內容
  function helpHtml() {
    const x = form.geo === 'ok' ? picked() : null, hot = lib ? lib.urgentCall(form.kind) : null;
    const card = x && help && lib.helpFor(help, { sys: x.line.sys, line: x.line.id, at: x.train ? 'car' : 'station', kind: form.kind, stock: x.train && x.train.stock });
    const phone = card && help.phones[card.phone || x.line.sys], sms = hot === '110' ? smsHref(x) : '';
    return `<div class="inc-sos"><b>${esc(card ? sayIn(card.head) : tr('先找列車人員或站務人員'))}</b>${card ? `<ol>${card.steps.map(([a, b]) => `<li><div><b>${esc(sayIn(a))}</b>${b ? `<small>${esc(sayIn(b))}</small>` : ''}</div></li>`).join('')}</ol>` : ''}
      <p>${esc(tr('有立即危險，先打 110 或 119。'))}${gap()}${esc(tr('這裡不會幫你報警。'))}</p>
      <div class="inc-tel"><a href="tel:110"${hot === '110' ? ' class="on"' : ''}>${esc(tr('撥 110'))}</a><a href="tel:119"${hot === '119' ? ' class="on"' : ''}>${esc(tr('撥 119'))}</a>${phone ? `<a class="co" href="tel:${phone[0].replaceAll('-', '')}">${esc(sayIn(phone[1]))}</a>` : ''}</div>
      ${sms ? `<p class="inc-sms">${esc(tr('不方便出聲：'))}<a href="${esc(sms)}">${esc(tr('改用簡訊報警'))}</a></p>` : ''}</div>`;
  }
  function formHtml() {
    const retry = ['denied', 'failed', 'rough', 'far'].includes(form.geo);
    return `${helpHtml()}
      <h3>${esc(tr('也告訴同一條線的人'))}<small>${esc(tr('可以不報'))}</small></h3>
      <div class="inc-kinds" role="radiogroup" aria-label="${esc(tr('發生什麼事'))}">${KINDS.map(k => radio('kind', k[0], form.kind === k[0], tr(k[1]))).join('')}</div>
      <h3>${esc(tr('在哪裡'))}<small>${esc(tr('時間 {time}', { time: hm(Date.now()) }))}</small></h3>
      ${form.geo === 'ok' ? placeRows() : ''}
      <p class="inc-geo ${form.geo}" role="status">${esc(GEO_TEXT[form.geo]())}</p>
      ${retry ? `<button type="button" class="inc-line" data-act="locate">${esc(tr('再試一次定位'))}</button>` : ''}
      <h3>${esc(tr('現在的狀況'))}</h3>
      <div class="inc-kinds" role="radiogroup" aria-label="${esc(tr('現在的狀況'))}">${radio('over', '', !form.over, tr('還在發生'))}${radio('over', '1', form.over, tr('剛結束'))}</div>
      <p class="inc-fine">${esc(form.over ? tr('剛結束的只會標在地圖上，不發通知。') : tr('用 App 跟車或等同一條線的人會收到通知，並標明是旅客回報。'))}${gap()}${esc(tr('其他人看不到是你回報的。故意回報假消息可能違法，帳號也會停用。'))}</p>`;
  }
  function cardHtml(e) {
    const link = (label, x) => `<p class="inc-src">${esc(label)}<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)} ↗</a></p>`;
    const checked = e.official ? link(tr('官方公告：'), e.official) : e.news ? link(tr('{source}：', { source: e.news.source }), e.news)
      : e.checkedAt ? `<p class="inc-src">${esc(tr('{time} 查過官方公告與新聞，還沒有相關消息。', { time: hm(e.checkedAt) }))}</p>` : '';
    return `<article class="inc-card"><span class="inc-tag${e.official ? ' off' : ''}">${esc(tag(e))}</span>
      <h3>${esc(title(e))}</h3><p>${esc(said(e))}${gap() + esc(aboard(e))}</p>${checked}
      <p class="inc-ask">${esc(tr('你在現場嗎？'))}</p>
      <div class="inc-vote"><button type="button" data-act="vote" data-id="${e.id}" data-v="yes">${esc(tr('還在發生'))}</button>${e.over ? '' : `<button type="button" data-act="vote" data-id="${e.id}" data-v="done">${esc(tr('已結束'))}</button>`}<button type="button" data-act="vote" data-id="${e.id}" data-v="no">${esc(tr('沒看到'))}</button></div>
      <div class="inc-more"><button type="button" data-act="flag" data-id="${e.id}">${esc(tr('檢舉這則回報'))}</button>${admin ? `<button type="button" data-act="remove" data-id="${e.id}">${esc(tr('撤下這則回報'))}</button><button type="button" data-act="remove" data-ban="1" data-id="${e.id}">${esc(tr('撤下並停用帳號'))}</button>` : ''}</div></article>`;
  }
  const signedIn = () => !!(host.account() && host.account().user);
  function render() {
    if (!view) return;
    const list = view.form ? [] : items.filter(e => keyOf(e) === view.key), foot = modal.querySelector('.takeout-actions');
    const at = view.form && picked(); // 標題同 App：還沒有地點用長名字，選了車或站再換
    head.textContent = !view.form ? tr('旅客回報') : !at ? tr('車上或車站有狀況') : at.train ? tr('車上有狀況') : tr('車站有狀況');
    const keep = body.scrollTop, focus = modal.contains(document.activeElement) && document.activeElement.dataset ? { ...document.activeElement.dataset } : null;
    body.innerHTML = (view.form ? formHtml() : list.map(cardHtml).join('') || `<p>${esc(tr('這一站的旅客回報已經撤下了。'))}</p>`)
      + (note ? `<p class="inc-note" role="alert">${esc(note)}</p>` : '');
    body.scrollTop = keep;
    if (focus && (focus.set || focus.act)) { const b = [...body.querySelectorAll('button')].find(x => Object.keys(focus).every(k => x.dataset[k] === focus[k])); if (b) b.focus(); }
    foot.hidden = !view.form;
    const go = foot.querySelector('.confirm'), ready = form && form.kind && form.geo === 'ok';
    go.disabled = busy || !view.form || !ready;
    go.textContent = busy ? tr('正在送出…') : !form || !form.kind ? tr('先選發生什麼事') : form.geo !== 'ok' ? tr('需要定位才能送出') : signedIn() ? tr('送出回報') : tr('登入後送出');
    foot.querySelector('.cancel').textContent = tr('取消');
    modal.querySelector('.takeout-head button').setAttribute('aria-label', tr('關閉'));
    for (const b of body.querySelectorAll('[data-act]')) b.disabled = busy;
  }

  // ── 送出 ───────────────────────────────────────────────────────────────────────────────
  // 登入要用帳號對話框（同一層），先把這裡收起來，登入完或關掉後由 resume() 接回原畫面
  function login() { waiting = true; modal.hidden = true; host.login(); }
  function resume() { if (waiting) { waiting = false; modal.hidden = false; render(); } }
  async function post(data) {
    const r = await fetch(host.url('api/incident'), { method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + await host.token() }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error), { reply: j });
    return j;
  }
  async function send(data, needPos, done) {
    if (busy) return;
    if (!signedIn()) return login();
    busy = true; note = ''; render();
    try {
      const p = needPos ? await position().catch(e => { throw Object.assign(e, { geo: geoReason(e) }); }) : null;
      done(await post({ ...(typeof data === 'function' ? data(p) : data), ...(p ? { lat: p.lat, lon: p.lon, acc: p.acc } : {}) }));
    } catch (e) {
      const j = e.reply || {};
      note = e.geo ? GEO_TEXT[e.geo]() : ERROR_TEXT[j.error] ? ERROR_TEXT[j.error](j) : tr('現在送不出去，請稍後再試。');
      if (j.error === 'gone' && data.id) merge(data.id, null);
      if (j.error === 'too_far' || j.error === 'low_accuracy') pos = null;
    } finally { busy = false; render(); }
  }
  function submit() {
    const x = picked(), { kind, over } = form;
    if (!x) return;
    // 在車上的話車會跑：送出那一刻再看最近的是哪條線的哪一站。開過竹南、彰化這種站，線就換了
    const at = p => (x.train && lib.lineOf(lib.nearLines(p, places), x.train)) || { line: x.line, near: [x] };
    send(p => { const { line, near } = at(p); return { act: 'report', kind, over, sys: line.sys, line: line.id, station: near[0].s[0],
      ...(x.train ? { trainNo: x.train.no, toward: x.train.no ? undefined : x.train.to } : {}) }; }, true, j => {
      host.toast(over || (j.item && !j.item.notified) ? tr('已送出，標在地圖上了。') : tr('已送出。用 App 跟車或等同一條線的人會收到通知。'));
      if (j.item) { merge(j.item.id, j.item); view = { key: keyOf(j.item) }; } else close();
    });
  }
  async function askAdmin() {
    if (!signedIn() || admin) return;
    try { admin = (await post({ act: 'me' })).admin === true; if (admin) render(); } catch (e) {}
  }
  function onClick(ev) {
    if (ev.target === modal || ev.target.closest('.takeout-head button, .cancel')) return close();
    if (ev.target.closest('.confirm')) return submit();
    const s = ev.target.closest('[data-set]'), a = ev.target.closest('[data-act]');
    if (s) { if (s.dataset.set === 'pick') form.touched = true; form[s.dataset.set] = s.dataset.set === 'over' ? !!s.dataset.v : s.dataset.v; return render(); }
    if (!a) return;
    const id = +a.dataset.id, act = a.dataset.act;
    if (act === 'locate') { pos = null; return locate(); }
    if (act === 'vote') return send({ act, id, vote: a.dataset.v }, true, j => { host.toast(tr('謝謝，已更新。')); merge(id, j.item); });
    if (act === 'flag') return send({ act, id }, false, () => host.toast(tr('已收到檢舉，我會看。')));
    if (act === 'remove') return send({ act, id, ban: !!a.dataset.ban }, false, () => { host.toast(tr('已撤下。')); merge(id, null); });
  }

  function setup(h) {
    host = h; tr = h.t; esc = h.esc;
    modal = document.createElement('div');
    modal.className = 'takeout-modal incident-modal'; modal.id = 'incidentModal'; modal.hidden = true;
    modal.innerHTML = '<section class="takeout-dialog" role="dialog" aria-modal="true" aria-labelledby="incidentTitle"><div class="takeout-head"><h2 id="incidentTitle"></h2><button type="button">×</button></div><div class="takeout-body"></div><div class="takeout-actions"><button type="button" class="cancel"></button><button type="button" class="confirm"></button></div></section>';
    document.body.appendChild(modal);
    head = modal.querySelector('h2'); body = modal.querySelector('.takeout-body');
    modal.addEventListener('click', onClick);
    modal.addEventListener('change', ev => {
      if (ev.target.id === 'incidentPlace') { form.touched = true; form.pick = ev.target.value || placeKey(form.options[0]); render(); }
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !modal.hidden) { ev.stopPropagation(); close(); } });
    document.addEventListener('click', ev => {
      const b = ev.target.closest('[data-incident]'); if (!b) return;
      if (b.dataset.incident === 'new') openForm(); else openItem(+b.dataset.incident);
    });
    new MutationObserver(() => { drawMarkers(); render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    document.addEventListener('visibilitychange', refresh);
    setInterval(refresh, POLL_MS); refresh();
  }
  global.RailIncident = { setup, openForm, openItem, alerts, aheadNote, hereNote, resume, get any() { return items.length > 0; }, get waiting() { return waiting; } };
})(window);
