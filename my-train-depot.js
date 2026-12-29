// 機務段頁:十二股車隊的總覽、點車特寫、資訊畫框、開出車庫。3D 在 rail-3d/roundhouse-stage.js,設計與開出車庫兩頁的內容在 my-train-workshop.js,自己設計車體的那一頁在 my-train-designer.js。
// 資料與動作全走 host(index.html 的 ownTrainDepotHost),本檔不讀存檔、不碰地圖。
// 一格 row:{n,state:'home'|'out'|'empty',id,name,modelId,kind,from,to,line,time,first,firstToday,stats,earned,look,design,parked,base,demo,issue,block}。block 是不能親手發車的原因,parked 是只停著沒排班,design 是塗裝與編組,own 是車體也自己設計的,base 是原色車牌的顏色。
(function () {
  'use strict';
  const TRACKS = MyTrainYard.SLOTS;
  const { HONOR_GROUPS, FLEET_HONORS, HONOR_SHELF, PLATES, TWIN_MODELS } = MyTrainPlan;
  const HONORS = Object.fromEntries(HONOR_GROUPS.flatMap(g => g.list).map(h => [h.id, h]));
  const PERIODS = [['day', '白天'], ['dusk', '黃昏'], ['night', '夜晚']];
  const ICON = {
    l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };
  let host = null, dialog = null, stage = null, shop = null, shopping = null, designer = null, rows = [], cur = -1, page = 'info', opening = 0, timer = 0, observer = null, departing = false, shown = false, leaving = false;
  let chipsNow = '', frameNow = '', frameTrack = -1, panelNow = ''; // 上次畫的內容:每 20 秒重算一次,沒變就別動 DOM,手指點到一半的格子和捲到一半的畫框才不會被換掉
  let panelFor = null, news = null, hintAt = 0; // panelFor:成就頁看哪一股,-1 是車隊。news:剛開回來的那一趟 {id,km}
  const $ = s => dialog.querySelector(s);
  const tr = (key, values) => host.t(key, values);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = () => matchMedia('(max-width:759px),(orientation:portrait)').matches;
  const honorName = id => tr(HONORS[id].name);
  const markURL = id => MyTrainMarks.url(id, honorName(id));
  const gotCount = earned => Object.keys(HONORS).filter(id => earned[id]).length;
  // 車款短名:只取第一段,拿掉「電力機車」這類字尾。
  const short = id => host.kind(id).split(/\s*・|\s·\s/)[0].replace(/\s*(電力機車|蒸汽機車|柴電機車|柴油機車|電気機関車|蒸気機関車|ディーゼル機関車|(electric|steam|diesel) locomotive|전기기관차|증기기관차|디젤기관차)$/i, '');
  const nameOf = r => r.name || (r.own ? tr('自己設計的列車') : short(r.modelId));
  // 手機照車庫場景的規矩(不畫陰影、像素比 1)。
  const lite = () => matchMedia('(pointer:coarse) and (hover:none)').matches;

  // 鏡頭要避開的範圍:總覽避開頂列與底下的選車列,特寫避開畫框。
  function layout() {
    const frame = $('.md-frame');
    return {
      top: $('.md-ctl').getBoundingClientRect().bottom + 6, bottom: $('.md-dock').offsetHeight + 6,
      side: narrow() ? 0 : frame.offsetWidth + 16, under: narrow() ? frame.offsetHeight : 0, narrow: narrow(),
    };
  }
  function chipHTML(r, i) {
    const sub = r.state === 'out' ? tr('出勤中') : r.state === 'empty' ? tr('停一列車') : r.parked ? tr('停在機務段') : tr('{time} 開', { time: r.time }), name = r.modelId ? nameOf(r) : tr('空股');
    const cls = r.state === 'home' ? '' : r.state;
    return `<button class="md-chip ${cls}" type="button" data-i="${i}"><i>${r.n}</i><b class="${[...name].length > 4 ? 'long' : ''}" data-i18n-skip>${esc(name)}</b><small>${esc(sub)}</small></button>`;
  }
  function showChips() {
    const box = $('.md-chips'), html = rows.map(chipHTML).join('');
    if (html !== chipsNow) { box.innerHTML = chipsNow = html; }
    for (const c of box.children) c.setAttribute('aria-pressed', String(+c.dataset.i === cur));
    const own = rows.filter(r => r.id), km = own.reduce((n, r) => n + r.stats.km, 0);
    const f = host.fleet(), honors = own.reduce((n, r) => n + gotCount(r.earned), FLEET_HONORS.filter(h => f.earned[h.id]).length);
    // 窄手機放不下一行時只在段與段之間折，數字和單位不拆開。
    const line = own.length ? tr('{count} 列車 · {km} 公里', { count: own.length, km: fmt(km) }).split(' · ') : [];
    if (line.length && f.standby) line.push(tr('待命 {count} 列', { count: f.standby }));
    $('.md-fleet').innerHTML = line.map(s => `<span>${esc(s)}</span>`).join(' · ');
    $('.md-sum').hidden = !own.length;
    $('.md-sum span').textContent = tr('成就 {count} 枚', { count: honors });
  }
  const pageHead = (title, a) => `<div class="md-fh"><b>${esc(title)}</b><div class="md-nav"><button type="button" data-a="${a}" aria-label="${esc(tr('回列車資料'))}">${ICON.x}</button></div></div>`;
  const frameHead = r => `<div class="md-fh"><b>${esc(tr('第 {n} 股', { n: r.n }))}</b><div class="md-nav">
    <button type="button" data-a="prev" aria-label="${esc(tr('上一股'))}">${ICON.l}</button><button type="button" data-a="next" aria-label="${esc(tr('下一股'))}">${ICON.r}</button>
    <button type="button" data-a="back" aria-label="${esc(tr('回全景'))}">${ICON.x}</button></div></div>`;
  // 空股:自己設計一列,或停一列已收藏的車進來,不用先排班。
  function emptyHTML(r) {
    const own = `<button class="dd-go" type="button" data-a="${r.block === 'pass_required' ? 'pass' : 'parkOwn'}"><b>${esc(tr('自己設計一列'))}</b><span>${esc(tr('車頭、車身、塗裝、車廂一節一節自己挑，做好就能上路。'))}</span></button>`;
    const models = r.block === 'pass_required' ? [] : host.models();
    const body = r.block === 'pass_required' ? `<p class="md-lead">${esc(tr('挑一款車停進來。不用排班，之後想開再開。'))}</p>`
      : models.length ? `<p class="md-lead">${esc(tr('挑一款車停進來。不用排班，之後想開再開。'))}</p><div class="md-models">${models.map(m => `<button type="button" data-a="park" data-k="${esc(m.id)}">${esc(m.name)}</button>`).join('')}</div>`
      : `<p class="md-lead">${esc(tr('這裡還沒有可以停進來的車。先到我的車庫看看怎麼收集。'))}</p>`;
    return frameHead(r) + `<div class="md-fb"><div class="md-nm"><h2>${esc(tr('這股還空著'))}</h2></div>${own}${body}</div>${r.block === 'pass_required' ? `<div class="md-ff"><button class="md-btn" type="button" data-a="pass">${esc(tr('開通行證才能發車'))}</button></div>` : ''}`;
  }
  function statsHTML(r) {
    const x = r.stats, wait = r.meetsWait && !x.meets, stat = (label, value, unit = '', more = '') => `<div class="md-st"><span>${esc(label)}</span><b>${value}${unit ? `<small>${esc(unit)}${more}</small>` : ''}</b></div>`;
    return `<h3 class="md-sec">${esc(tr('這列車的紀錄'))}</h3><div class="md-grid">
      ${stat(tr('首航日'), esc(r.first || '—'))}${stat(tr('已行駛'), fmt(x.days), tr('天'))}${stat(tr('累計里程'), fmt(x.km), tr('公里'))}
      ${stat(tr('發車'), fmt(x.trips), tr('趟'), `<span class="md-hd">${esc(tr('・親手 {count}', { count: fmt(x.hand) }))}</span>`)}${stat(tr('停靠'), fmt(x.stops), tr('站次'))}${stat(tr('交會真車'), wait ? esc(tr('計算中')) : fmt(x.meets), wait ? '' : tr('次'))}</div>`;
  }
  const bar = pct => `<div class="md-bar"><i style="width:${Math.min(100, pct)}%"></i></div>`;
  // 畫框上那一排章,和往下一枚走到哪了。首航沒有進度,告訴他怎麼拿。
  function honorsHTML(r) {
    const next = HONOR_SHELF.map(id => HONORS[id]).find(h => !r.earned[h.id]);
    let goal = '';
    if (next) {
      const v = r.stats[next.stat], first = next.id === 'maiden';
      const hint = !first ? `${fmt(v)}／${fmt(next.goal)}` : r.parked && !r.issue && r.block !== 'pass_required' ? tr('開出車庫一趟就拿到。') : r.block || r.issue ? ''
        : tr(r.firstToday ? '開出車庫一趟就拿到，或等今天 {time} 的班次跑完。' : '開出車庫一趟就拿到，或等明天 {time} 的班次跑完。', { time: r.time });
      goal = `<div><p class="md-next">${esc(tr('下一個「{name}」：{desc}。', { name: tr(next.name), desc: tr(next.desc) }))}${esc(hint)}</p>${first ? '' : bar(v / next.goal * 100)}</div>`;
    }
    return `<h3 class="md-sec md-row">${esc(tr('成就 {got}／{total}', { got: gotCount(r.earned), total: Object.keys(HONORS).length }))}<button class="md-lnk sm" type="button" data-a="ach">${esc(tr('全部成就'))}</button></h3>
      <div class="md-stamps">${HONOR_SHELF.map(id => `<div class="md-stp ${r.earned[id] ? 'got' : ''}" title="${esc(tr(HONORS[id].desc))}">${MyTrainMarks.stamp(honorName(id), !!r.earned[id])}<span>${esc(honorName(id))}</span></div>`).join('')}</div>${goal}`;
  }
  // 地圖上的車牌:原色跟排班時選的顏色走,其他是成就給的框。
  function plateHTML(r, label, id) {
    const p = PLATES[id] || PLATES.base, c = p.bg ? p : r.base;
    return `<span class="md-plt ${p.dbl ? 'dbl' : ''}" data-i18n-skip style="--pb:${c.bg};--pl:${c.line};--pi:${c.ink}">${esc(label)}</span>`;
  }
  const lookHTMLBrief = r => `<h3 class="md-sec">${esc(tr('外觀'))}</h3><div class="md-lk">${r.look.mark
    ? `<img src="${markURL(r.look.mark)}" alt="${esc(tr('頭牌「{name}」', { name: honorName(r.look.mark) }))}">`
    : `<i class="md-nomk" role="img" aria-label="${esc(tr('沒掛頭牌'))}"></i>`}${plateHTML(r, nameOf(r), r.look.plate)}</div>`;
  // 主要動作一顆、設計一顆,其他動作用底線文字放在內文最後。
  function footHTML(r) {
    const main = (a, text, navy) => `<button class="md-btn ${navy ? 'navy' : ''}" type="button" data-a="${a}">${esc(tr(text))}</button>`;
    const go = r.block === 'pass_required' ? main('pass', '開通行證才能發車') : r.issue ? main('replan', '重新排', true) : r.state === 'out' ? main('take', '接過來開') : main('go', '開出車庫');
    return `<div class="md-ff">${go}${r.demo || !r.modelId ? '' : `<button class="md-btn line" type="button" data-a="look">${esc(tr('設計'))}</button>`}</div>`;
  }
  function linksHTML(r) {
    if (r.demo || r.block === 'pass_required') return '';
    const link = (a, text) => `<button class="md-lnk" type="button" data-a="${a}">${esc(tr(text))}</button>`;
    return `<div class="md-links">${r.state === 'out' ? link('watch', '去看它') : ''}${r.issue ? '' : r.parked ? link('plan', '排一班') : link('edit', '編輯班次')}${link('delete', '刪除')}</div>`;
  }
  function noteOf(r) {
    if (r.issue) return tr('路線資料有變動，這列車要重新排才能上路。');
    if (r.demo) return tr('這是示範車。開通行證後可以停滿 12 股，每一列都有自己的首航日與里程。');
    if (r.block === 'pass_required') return tr('通行證到期了。車隊都還在，開通行證後回到地圖上跑。');
    if (r.parked) return tr('沒有排班，只停在機務段，隨時可以開出去。');
    return '';
  }
  function frameHTML(i) {
    const r = rows[i];
    if (r.state === 'empty') return emptyHTML(r);
    if (page !== 'info') return shop ? shop.html(page, r) : pageHead(tr(page === 'design' ? '設計' : '開出車庫'), page === 'design' ? 'lookDone' : 'leaveDone') + `<div class="md-fb"><p class="md-note">${esc(tr('準備中…'))}</p></div>`;
    const out = r.state === 'out', note = noteOf(r);
    return frameHead(r) + `<div class="md-fb">${news && news.id === r.id ? `<p class="dd-news" role="status">${esc(tr('剛才開了 {km} 公里，記在它身上了。', { km: news.km.toFixed(1) }))}</p>` : ''}<div><div class="md-nm"><h2 data-i18n-skip>${esc(nameOf(r))}</h2><span class="md-tag">${esc(tr('自製'))}</span>
      <span class="md-pill ${out ? 'out' : ''}">${esc(out ? tr('出勤中') : tr('在庫'))}</span></div><p class="md-kind">${esc(r.kind)}</p></div>
      ${r.parked ? '' : `<div class="md-route"><b>${esc(r.from)}</b><span class="md-ln"></span><b>${esc(r.to)}</b><p>${esc(r.line)}</p></div>`}
      ${note ? `<p class="md-note">${esc(note)}</p>` : ''}${r.demo ? '' : statsHTML(r) + honorsHTML(r) + lookHTMLBrief(r)}${linksHTML(r)}</div>${footHTML(r)}`;
  }
  // 成就頁:這列車或車隊。獎勵那一行照成就給的東西寫。
  function rewardOf(h) {
    if (h.deco) return tr('車庫佈置：{name}', { name: tr(h.deco) });
    if (h.mark) return tr('頭牌「{name}」', { name: tr(h.name) });
    return h.plate ? tr('車牌框「{name}」', { name: tr(PLATES[h.plate].name) }) : '';
  }
  function honorItem(h, got, value, extra) {
    const reward = rewardOf(h), left = h.goal > 1 && !got ? `<div class="md-ap">${bar(value / h.goal * 100)}<small>${fmt(value)}／${fmt(h.goal)}</small></div>` : '';
    return `<li class="${got ? 'got' : ''}">${MyTrainMarks.stamp(tr(h.name), got)}<div><b>${esc(tr(h.name))}</b><p>${esc(tr(h.desc))}${extra ? ` ${esc(extra)}` : ''}</p>${reward ? `<em class="md-rw">${esc(reward)}</em>` : ''}${left}</div></li>`;
  }
  function panelHTML() {
    const fleet = panelFor < 0, r = rows[panelFor], f = host.fleet();
    const groups = fleet ? [{ name: '車隊', note: '整個車隊一起算', list: FLEET_HONORS }] : HONOR_GROUPS, earned = fleet ? f.earned : r.earned;
    const list = groups.flatMap(g => g.list), got = list.filter(h => earned[h.id]).length;
    const title = fleet ? tr('車隊成就') : tr('{name}的成就', { name: r.name });
    const sub = fleet ? tr('{count} 列車', { count: rows.filter(x => x.id).length }) : tr('首航 {date}', { date: r.first });
    const noTwin = !fleet && (r.own || !TWIN_MODELS.includes(r.modelId)) ? tr('這款車路上沒有同款真車，拿不到。') : '';
    const body = groups.map(g => `<section><h3 class="md-sec">${esc(tr(g.name))}<small>${esc(tr(g.note))}${g.source ? `・${esc(tr(g.source))}` : ''}</small></h3><ul class="md-al">${g.list.map(h =>
      honorItem(h, !!earned[h.id], (fleet ? f.totals : r.stats)[h.stat] || 0, h.id === 'twin' ? noTwin : '')).join('')}</ul></section>`).join('');
    return `<div class="md-fh"><b data-i18n-skip>${esc(title)}</b><div class="md-nav"><button type="button" data-a="achClose" aria-label="${esc(tr('關閉'))}">${ICON.x}</button></div></div>
      <div class="md-fb"><p class="md-next">${esc(sub)}　${esc(tr('已拿 {got}／{total}', { got, total: list.length }))}</p>${body}
      <p class="md-note">${esc(tr(fleet ? '獎勵都是外觀，不給點數。車庫佈置之後才開放，現在拿到的會留著。' : '獎勵都是外觀，不給點數。'))}</p></div>`;
  }
  function showPanel() {
    const el = $('.md-panel'), html = panelHTML();
    if (html !== panelNow) {
      const top = el.querySelector('.md-fb')?.scrollTop || 0, again = !!panelNow;
      el.innerHTML = panelNow = html;
      if (again) el.querySelector('.md-fb').scrollTop = top;
    }
    el.classList.add('on');
  }
  function openPanel(i) { panelFor = i; panelNow = ''; showPanel(); }
  function closePanel() { panelFor = null; $('.md-panel').classList.remove('on'); }
  function showFrame(i, { quiet = false, fresh = false } = {}) {
    const f = $('.md-frame'), html = frameHTML(i), at = `${i}|${page}|${rows[i].id || ''}`;
    // 正在打字或開著選色器:定時重算不重畫,打到一半的字才不會不見
    if (html !== frameNow && !(quiet && f.contains(document.activeElement) && document.activeElement.matches('input,select'))) {
      const on = document.activeElement, keep = f.contains(on) ? `[data-a="${on.dataset.a}"]${on.dataset.k === undefined ? '' : `[data-k="${on.dataset.k}"]`}` : null, same = !fresh && frameTrack === at, top = same ? f.querySelector('.md-fb')?.scrollTop : 0, side = same ? f.querySelector('.dd-sets')?.scrollLeft : 0;
      f.innerHTML = frameNow = html;
      frameTrack = at;
      if (page !== 'info') shop?.paint(f);
      if (top) f.querySelector('.md-fb').scrollTop = top;
      if (side) f.querySelector('.dd-sets').scrollLeft = side;
      // 重畫會把焦點掉回 body,Tab 就斷了。
      if (keep) (f.querySelector(keep) || $('.md-gl')).focus({ preventScroll: true });
    }
    f.classList.toggle('design', page === 'design');
    f.classList.add('on');
    $('.md-dock').classList.add('off');
    $('.md-ctl').classList.toggle('dim', narrow());
  }
  function hideFrame() {
    $('.md-frame').classList.remove('on');
    $('.md-dock').classList.remove('off');
    $('.md-ctl').classList.remove('dim');
  }
  function select(i) {
    if (departing || stage?.busy) return;
    if (panelFor !== null) closePanel();
    leavePage();
    cur = i;
    const id = rows[i].id, km = id && host.news(id);
    news = km ? { id, km } : null;
    showFrame(i, { fresh: true }); showChips();
    stage?.select(i);
  }
  // 試色、試掛的先還原再離開。
  function leavePage() {
    if (page === 'info') return;
    page = 'info';
    if (shop?.leave()) stage?.setTrain(cur, trainOf(rows[cur], cur));
  }
  // 設計頁與開出車庫頁的內容點到才載。
  const shopBase = () => ({ host, tr, esc, fmt, short, nameOf, markURL, plateHTML, head: pageHead, hint });
  function loadShop() {
    shopping ||= import('./my-train-workshop.js').then(m => { shop = m.createWorkshop({
      ...shopBase(), $,
      row: () => rows[cur], redraw: fresh => { if (cur >= 0 && page !== 'info') { frameNow = ''; showFrame(cur, { fresh }); } }, refresh: (o = {}) => refresh({ force: true, ...o }), restage: () => stage?.setTrain(cur, trainOf(rows[cur], cur)), look: kind => stage?.look(kind),
    }); }).catch(e => { shopping = null; throw e; });
    return shopping;
  }
  async function openPage(next) {
    if (departing || stage?.busy) return;
    leavePage();
    const i = cur; page = next; news = null;
    showFrame(i, { fresh: true });
    try { await loadShop(); } catch (e) { console.error('workshop', e); if (page === next) { page = 'info'; showFrame(i); hint(tr('載不到，請再試一次')); } return; }
    if (page !== next || cur !== i) return;
    const view = shop.enter(next);
    frameNow = ''; showFrame(i, { fresh: true });
    stage?.look(view);
  }
  // 自己設計的車:另開一個攝影棚,蓋在車庫上面。關掉時車庫那一股照新的設計重建。
  async function design() {
    if (departing || stage?.busy || designer) return;
    const i = cur, load = $('.md-load');
    load.textContent = tr('準備設計台…'); load.classList.remove('off');
    try {
      const [m, w] = await Promise.all([import('./my-train-designer.js'), import('./my-train-workshop.js')]);
      if (!shown || leaving || cur !== i) return;
      if (rows[i].state === 'empty') { const { design, modelId } = m.firstDesign(); if (!host.parkOwn(i, design, modelId)) return; rows = host.rows(); }
      designer = m.openDesigner({
        host, tr, esc, dialog, lite: lite(), closeIcon: ICON.x, row: () => rows[i], fresh: () => { rows = host.rows(); return rows[i]; },
        markImage: id => MyTrainMarks.canvas(id, 512, honorName(id)), makeSign: more => w.createWorkshop({ ...shopBase(), ...more }),
        onClose: () => { designer = null; if (!leaving) { refresh({ force: true }); stage?.refocus(); $('.md-gl').focus({ preventScroll: true }); } },
      });
    } catch (e) { console.error('designer', e); designer = null; hint(tr('載不到，請再試一次')); } finally { if (stage) load.classList.add('off'); }
  }
  function closePage() { leavePage(); showFrame(cur, { fresh: true }); stage?.look(null); }
  function hint(text) {
    const cap = $('.md-cap'); cap.hidden = false; cap.textContent = text;
    clearTimeout(hintAt); hintAt = setTimeout(() => { if (shown && !departing) cap.hidden = true; }, 2600);
  }
  // 手機一次看半圈:前六股或後六股。chips 跟著捲到那一半。
  function ringTo(side) {
    for (const b of dialog.querySelectorAll('[data-ring]')) b.setAttribute('aria-pressed', String(+b.dataset.ring === side));
    const box = $('.md-chips'), to = box.children[side < 0 ? 0 : TRACKS / 2];
    if (to) box.scrollTo({ left: to.offsetLeft - box.firstElementChild.offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
  }
  function back() {
    if (departing || stage?.busy) return;
    if (panelFor !== null) closePanel();
    leavePage();
    cur = -1; news = null;
    hideFrame(); showChips();
    stage?.back();
  }
  const step = d => select(((cur < 0 ? (d > 0 ? -1 : 0) : cur) + d + TRACKS) % TRACKS);

  // 親手發車:按下去就算一趟(車已經在地圖上跑),車開遠了就淡到地圖跟車。略過動畫或開不了 3D 就直接接過去。
  // trip 有值是自己開:一樣從轉車台開出去,接到開列車頁。
  async function depart(i, trip) {
    const r = rows[i], rec = trip ? null : r.id ? host.depart(r.id) : null;
    if (!trip && !rec) { closePage(); refresh(); return; }
    page = 'info';
    departing = true;
    hideFrame();
    $('.md-dock').classList.add('off');
    $('.md-ctl').classList.add('dim');
    $('.md-skip').hidden = false;
    const words = { signal: tr('出庫號誌轉綠'), onto: tr('開上轉車台'), align: tr('轉車台對準出庫線'), out: tr('{name}開出車庫', { name: nameOf(r) }) };
    const cap = $('.md-cap');
    let left = false;
    const leave = () => {
      if (left) return;
      left = true; departing = !!trip;
      cap.hidden = true; $('.md-skip').hidden = true;
      if (trip) { dialog.classList.add('leaving'); setTimeout(() => { if (!host.drive(r.id, trip)) comeBack(); }, reduced() ? 0 : 650); return; }
      host.follow(rec);
      close('fade');
    };
    if (stage) await stage.depart(i, k => { cap.hidden = false; cap.textContent = words[k]; }, leave);
    leave();
  }

  // 從駕駛座按上一頁回來(頁面還在記憶體裡),或沒開成:車開回股道。
  function comeBack() {
    if (!shown || leaving) return;
    departing = false;
    dialog.classList.remove('leaving');
    host.collect();
    const i = cur; cur = -1; page = 'info';
    $('.md-dock').classList.remove('off'); $('.md-ctl').classList.remove('dim');
    stage?.home();
    refresh();
    if (i >= 0) select(i);
  }
  const onShow = e => { if (e.persisted && departing) comeBack(); };

  function act(a, el) {
    const r = rows[cur];
    if (page !== 'info' && shop?.act(a, el.dataset.k)) return;
    if (a === 'prev') step(-1);
    else if (a === 'next') step(1);
    else if (a === 'back') back();
    else if (a === 'exit') exit();
    else if (a === 'park') { if (host.park(el.dataset.k, cur)) { refresh(); stage?.refocus(); } }
    else if (a === 'parkOwn') design();
    else if (a === 'plan') host.plan(r.id);
    else if (a === 'go') openPage('depart');
    else if (a === 'run') depart(cur);
    else if (a === 'drive') depart(cur, shop.trip);
    else if (a === 'take') host.drive(r.id, {});
    else if (a === 'watch') { const id = r.id; close(); host.watch(id); }
    else if (a === 'pass') { close(); host.pass(); }
    else if (a === 'now') { host.toNow(); refresh(); }
    else if (a === 'edit') host.edit(r.id);
    else if (a === 'replan') host.replan(r.id);
    else if (a === 'delete') { if (host.remove(r.id)) refresh(); }
    else if (a === 'look') { if (r.own) design(); else openPage('design'); }
    else if (a === 'lookDone' || a === 'leaveDone') closePage();
    else if (a === 'ach') openPanel(cur);
    else if (a === 'achFleet') openPanel(-1);
    else if (a === 'achClose') closePanel();
  }

  function build() {
    dialog.lang = host.lang();
    dialog.classList.toggle('dark', host.dark());
    dialog.setAttribute('aria-label', tr('機務段'));
    dialog.innerHTML = `<canvas class="md-gl" tabindex="0" role="img" aria-label="${esc(tr('扇形車庫 3D 場景，點股道上的列車看特寫'))}"></canvas>
      <header class="md-head"><b>${esc(tr('軌島機務段'))}</b><span class="md-fleet"></span><button class="md-exit" type="button" data-a="exit">${esc(tr(host.exit ? '回車庫' : '回地圖'))}</button></header>
      <div class="md-ctl"><div class="md-seg" role="group" aria-label="${esc(tr('時間'))}">${PERIODS.map(([id, text]) => `<button type="button" data-period="${id}" aria-pressed="false">${esc(tr(text))}</button>`).join('')}</div>
        <div class="md-seg dd-ring" role="group" aria-label="${esc(tr('看哪幾股'))}"><button type="button" data-ring="-1" aria-pressed="true">${esc(tr('{a}–{b} 股', { a: 1, b: TRACKS / 2 }))}</button><button type="button" data-ring="1" aria-pressed="false">${esc(tr('{a}–{b} 股', { a: TRACKS / 2 + 1, b: TRACKS }))}</button></div></div>
      <section class="md-dock" aria-label="${esc(tr('選一列車'))}"><div class="md-dock-top"><b>${esc(tr('點一列車看特寫'))}</b><div class="md-sum" hidden><button class="md-lnk sm" type="button" data-a="achFleet">${esc(tr('車隊成就'))}</button><span></span></div></div><div class="md-chips"></div></section>
      <aside class="md-frame" aria-label="${esc(tr('列車資訊'))}"></aside>
      <aside class="md-panel" aria-label="${esc(tr('成就'))}"></aside>
      <div class="md-cap" role="status" hidden></div>
      <button class="md-skip" type="button" hidden>${esc(tr('略過動畫'))}</button>
      <div class="md-load" role="status">${esc(tr('把車開進車庫…'))}</div>`;
    dialog.onclick = e => {
      const chip = e.target.closest('.md-chip');
      if (chip) { select(+chip.dataset.i); return; }
      const period = e.target.closest('[data-period]');
      if (period) { setPeriod(period.dataset.period); return; }
      const half = e.target.closest('[data-ring]');
      if (half) { stage?.turnRing(+half.dataset.ring); ringTo(+half.dataset.ring); return; }
      if (e.target.closest('.md-skip')) { stage?.skip(); return; }
      const b = e.target.closest('button[data-a]');
      if (b && !b.disabled) act(b.dataset.a, b);
    };
    // 注音還在組字時不動 3D,選好字才動。
    dialog.oninput = e => { if (e.target.dataset.a && !e.isComposing) shop?.field('input', e.target); };
    dialog.addEventListener('compositionend', onWord);
    dialog.onchange = e => { if (e.target.dataset.a) shop?.field('change', e.target); };
    dialog.addEventListener('focusin', onField);
  }
  const onWord = e => { if (e.target.dataset.a) shop?.field('input', e.target); };
  const onField = e => { if (e.target.matches('input[data-a]')) shop?.field('focus', e.target); };
  function setPeriod(id) {
    for (const b of dialog.querySelectorAll('[data-period]')) b.setAttribute('aria-pressed', String(b.dataset.period === id));
    stage?.setTheme(id);
  }
  async function start(ticket) {
    const load = $('.md-load');
    try {
      const { createRoundhouseStage } = await import('./rail-3d/roundhouse-stage.js');
      if (ticket !== opening) return;
      const next = await createRoundhouseStage({
        canvas: $('.md-gl'), lite: lite(), label: s => tr(s), layout, reduced: reduced(), onLost: () => close(),
        markImage: id => MyTrainMarks.canvas(id, 512, honorName(id)),
        onPick: i => { if (i >= 0 && i !== cur) select(i); else if (i < 0 && cur >= 0 && page === 'info') back(); },
        onRing: ringTo, onLoad: (n, all) => { load.textContent = tr('列車進庫 {n}／{all}', { n, all }); },
      });
      if (ticket !== opening) { next.dispose(); return; }
      stage = next;
      setPeriod(host.period());
      await stage.setFleet(fleetOf());
      if (ticket !== opening) return;
      stage.resize();
      if (cur >= 0) { stage.select(cur); if (page === 'design' && shop) stage.look(shop.view); }
      observer = new ResizeObserver(() => stage?.resize());
      observer.observe(dialog);
      load.classList.add('off');
    } catch (e) {
      if (ticket !== opening) return;
      console.error('roundhouse', e);
      load.textContent = tr('這台裝置開不了 3D');
      load.classList.add('flat');
    }
  }
  // 車庫裡那一列該長的樣子。正在設計的那一列加上試色、試掛。
  function trainOf(r, i) {
    if (!r.modelId) return { state: r.state, design: null };
    if (i === cur && page !== 'info' && shop) return { state: r.state, design: shop.now(r) };
    const d = r.design || {}, own = !!d.coach;
    return { state: r.state, design: { model: r.modelId, coach: d.coach || null, count: d.count || null, pushpull: own && r.modelId === 'e1000', paint: d.paint || {}, pattern: d.pattern || 0, name: r.name || '', no: d.no || '', bare: !!d.bare, mark: r.look?.mark || null, body: d.body || null } };
  }
  const fleetOf = () => rows.map(trainOf);
  // 存檔或時鐘變了:重算每一股,車庫的車跟著換,開著的畫框重畫。
  function refresh({ force = false, frame = true } = {}) {
    if (!shown || leaving || departing) return;
    if (designer) { rows = host.rows(); if (rows[cur].id !== designer.row) designer.close(); return; }
    const was = rows[cur]?.modelId, before = rows[cur]?.id;
    rows = host.rows();
    if (cur >= 0 && page !== 'info' && (rows[cur].id !== before || page === 'depart' && rows[cur].block === 'pass_required')) { page = 'info'; shop?.leave(); }
    showChips();
    if (cur >= 0 && frame) showFrame(cur, { quiet: !force });
    if (panelFor !== null) showPanel();
    const swapped = cur >= 0 && was !== rows[cur].modelId;
    stage?.setFleet(fleetOf()).then(() => { if (swapped) stage?.refocus(); });
  }
  // 地圖的快捷鍵(←→ 撥時鐘、數字換倍速)在這頁不算:時鐘撥走就不能親手發車。捕獲階段攔,焦點掉到 body 也攔得到。
  function onKey(e) {
    if (e.target.closest?.('input,select,textarea')) return;
    e.stopPropagation();
    if (departing || designer || page !== 'info' || panelFor !== null || document.querySelector('#mtForm[open]')) return;
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  }
  // opts.track:開頁就看這一股;opts.id:看這列車停的那一股;opts.model:再把這款車的排班表單打開。
  function open(nextHost, opts = {}) {
    if (shown) return;
    host = nextHost;
    dialog = document.getElementById('mtDepot');
    if (!dialog) { dialog = document.createElement('dialog'); dialog.id = 'mtDepot'; document.body.append(dialog); }
    build();
    cur = -1; page = 'info'; departing = false; shown = true; chipsNow = frameNow = panelNow = ''; frameTrack = -1; panelFor = null; news = null; shop = shopping = null;
    rows = host.rows();
    showChips();
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    dialog.oncancel = e => { e.preventDefault(); if (departing) return; if (designer) designer.close(); else if (panelFor !== null) closePanel(); else if (page !== 'info') closePage(); else if (cur >= 0) back(); else exit(); };
    document.addEventListener('keydown', onKey, true);
    start(++opening);
    timer = setInterval(refresh, 20000);
    addEventListener('pageshow', onShow);
    const at = opts.id ? rows.findIndex(r => r.id === opts.id) : opts.track ?? -1;
    if (at >= 0) select(at);
    if (opts.model) host.schedule(opts.model, opts.track);
  }
  // how==='fade':地圖從淡出那一刻就接回來,3D 等淡完才放掉。
  function close(how) {
    if (!shown || leaving) return;
    designer?.close();
    opening++;
    clearInterval(timer);
    document.removeEventListener('keydown', onKey, true);
    removeEventListener('pageshow', onShow);
    dialog.removeEventListener('compositionend', onWord); dialog.removeEventListener('focusin', onField);
    observer?.disconnect(); observer = null;
    leaving = true;
    const finish = () => {
      leaving = shown = false;
      stage?.dispose(); stage = null;
      dialog.classList.remove('leaving');
      if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
      dialog.innerHTML = '';
    };
    if (how === 'fade' && !reduced()) { dialog.classList.add('leaving'); setTimeout(finish, 700); } else finish();
    host.onClose();
  }
  // 從車庫進來的,離開回車庫。
  function exit() { const back = host.exit; close(); back?.(); }
  globalThis.MyTrainDepot = {
    open, close, refresh,
    get isOpen() { return shown && !leaving; },
    // 測試用:3D 舞台與車都就位了沒。
    get stage() { return stage; },
    get designer() { return designer; },
    get ready() { return !!stage && !!$('.md-load')?.classList.contains('off'); },
  };
})();
