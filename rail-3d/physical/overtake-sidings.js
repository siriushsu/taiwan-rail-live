// 同向待避的待避線（台鐵）。待避是前端執行期排的（index.html planSameDirectionOvertakes），派車表的計畫裡
// 待避車在那一站是「通過」，綁到的就是通過用的正線，超越車也走同一股 ⇒ 立體畫面上超越車直接穿過停著的待避車
// （2026-10-03 預排 14 筆有 12 筆兩車停／過同一個節點；9/29～10/10 共 115 筆有 86 筆）。
// 這裡把待避車在待避站前後一小段換到另一股，條件：
//   ・只用出貨路網裡已打包的台鐵路徑（派車表現在或以前派過的實體股道，不憑空造股道）；每一段的終點要屬於
//     下一站（派車表在該站用過的節點、推估停車點，或 OSM 同名／300 m 內匿名的停車位置，與 topology.stopCandidates 同一套），
//     長度不超過派車表該站對最長的那條（含 scripts/extend_tra_overtake_sidings.mjs 補的待避側線路徑；
//     data/tra_track_sections.json 的 maxPathM 就是它，跑段剖面照它算，換股不會超速）；
//   ・不逆向走正線：沒有 service 標記的股道，派車表幾乎只單向使用（≥20 次、另一向 ≤2%）就不准反著走，僅開放已核對的站內待避進出段；
//   ・待避站換到停車位置（OSM railway=stop、推估停車點或派車表正式停過的節點）；
//   ・車身（取樣點是整列中心，前後各半列）不壓到待避期間同站其他列車（超越車在內，motion.js 從 _overtakePeers 取）
//     在這一站的進出路徑——待避線可能正停著別班，也可能不只一班從旁通過；
//   ・窗口兩端、窗口內的正式停靠站與其他待避站節點不變，每個接點道岔不倒車（route-runtime.joinable）；
//   ・不引入原本沒走的非電化股道（藍皮等柴聯車專用線）。
// 窗口從前後各一站開始，找不到再往外擴（五堵北上的第三股要到七堵才併回正線）。原本就不衝突
// （五堵 4022／472：超越車自己走第三股）就不動；找不到就照舊，由 scripts/verify_overtake_distinct_track.mjs 列出來。
const MAX_SPAN = 4;
const WRONG_WAY_MIN_USES = 20, WRONG_WAY_SHARE = 0.02;
// 進路聯鎖候選可容許的逆向公尺數：資料裡渡線頭一段約 26.5 m，整段逆向的最短約 183 m。
const WRONG_WAY_SHORT_M = 30;
const normalize = x => String(x || '').replaceAll('臺', '台').replace(/\s*[（(].*?[）)]/g, '').replace(/(火車站|車站)$/, '').replace(/-環島$/, '').trim();
const distanceM = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] + b[1]) / 2 * Math.PI / 180), a[1] - b[1]) * 111320;
export function createOvertakeSidings(pack, dispatch, geometry) {
  // 只允許配線圖已逐段核對的站內待避，且限指定方向的進出站段。
  const registered = new Map((pack.extensions || []).flatMap(e => Object.entries(e.yieldWrongWay || {})));
  let idx = null;
  const add = (map, k, v) => (map.get(k) || map.set(k, new Set()).get(k)).add(v);
  const index = () => {
    if (idx) return idx;
    const byFrom = new Map(), byPair = new Map(), atStation = new Map(), stopAt = new Set(), pairMax = new Map(), uses = new Map(), coord = new Map();
    for (const [id, p] of Object.entries(pack.paths)) if (p.system === 'tra_sched' && !p.terminalOnly) (byFrom.get(p.from) || byFrom.set(p.from, []).get(p.from)).push(Number(id));
    for (const [key, plan] of Object.entries(dispatch.plans)) {
      if (!key.startsWith('tra_sched:')) continue;
      let sig; try { sig = JSON.parse(plan.stopSignature); } catch { continue; }
      if (sig.length !== plan.pathIds.length + 1) continue;
      plan.pathIds.forEach((id, i) => {
        const p = pack.paths[id]; if (!p) return;
        add(byPair, sig[i][0] + '>' + sig[i + 1][0], id);
        const k = [sig[i][0], sig[i + 1][0]].sort().join('|');
        pairMax.set(k, Math.max(pairMax.get(k) || 0, p.lengthM));
        add(atStation, sig[i][0], p.from); add(atStation, sig[i + 1][0], p.to);
        for (const [wi, , n] of p.walk) { const u = uses.get(wi) || uses.set(wi, [0, 0]).get(wi); u[n > 0 ? 0 : 1]++; }
      });
      sig.forEach((s, i) => {
        if (i && i < sig.length - 1 && !(s[2] > s[1])) return;
        const node = i < plan.pathIds.length ? pack.paths[plan.pathIds[i]]?.from : pack.paths[plan.pathIds[i - 1]]?.to;
        if (node != null) stopAt.add(s[0] + '@' + node);
      });
    }
    // 派車表沒派過車的待避側線路徑（scripts/extend_tra_overtake_sidings.mjs），與股道表的 maxPathM 同樣算進最長路徑。
    for (const e of pack.extensions || []) for (const [id, pair] of Object.entries(e.overtakePaths || {})) {
      const k = pair.map(n => 'tra_sched:' + n).sort().join('|'), p = pack.paths[id];
      if (p) pairMax.set(k, Math.max(pairMax.get(k) || 0, p.lengthM));
    }
    for (const s of pack.inferredStops || []) add(atStation, s.station, String(s.id));
    for (const w of pack.ways) if (w.system === 'tra_sched') w.nodes.forEach((n, i) => { if (pack.nodeTags?.[n]?.railway === 'stop') coord.set(String(n), w.coordinates[i]); });
    for (const list of byFrom.values()) list.sort((a, b) => a - b);
    return idx = { byFrom, byPair, atStation, stopAt, pairMax, uses, coord };
  };
  // node 屬不屬於 name 這一站（at＝班表站點 [lon,lat]）。
  const member = (node, name, at) => {
    const { atStation, coord } = index();
    if (atStation.get(name)?.has(node)) return true;
    const tags = pack.nodeTags?.[node], c = coord.get(node);
    if (tags?.railway !== 'stop' || !c || !at) return false;
    const named = normalize(tags.name);
    return named ? named === name.slice(name.indexOf(':') + 1) && distanceM(c, at) < 500 : distanceM(c, at) < 300;
  };
  const stopPosition = (node, name) => pack.nodeTags?.[node]?.railway === 'stop' || String(node).startsWith('estimated:') || index().stopAt.has(name + '@' + node);
  const wrongWay = (id,originExit=false,changhua=false,platform=null,yuan=false) => (pack.paths[id]?.walk || []).some(([wi, start, n],j) => {
    // 通霄始發只替換站內第一段。苑裡端在分向後以北上居多，與原派車
    // 逐段相同的剩餘進路不應因方向統計被誤拒。接點及共用邊仍逐一檢查。
    if (id===platform && (id===21951 || id===21952) && j>=2) return false;
    // 二水 2702、2728 北上出站都沿此兩條邊接回正線，不開放站外逆向。
    if (originExit && id===3085 && pack.paths[id].from==='9168777182' &&
        pack.ways[wi]?.id==='746106060' && start===0 && n===2) return false;
    if (yuan && pack.ways[wi]?.id==='729710121' &&
        (id===20728 ? start===0 && n===5 : start===5 && n===1)) return false;
    if (id===platform && (id===21951 || id===21952) &&
        pack.ways[wi]?.id==='747411531' && start===0 && n===-1) return false;
    if (id===platform && (id===21961 || id===21962) && pack.ways[wi]?.id==='197231532' &&
        start+n===28 && start===(id===21961?23:21)) return false;
    if (id===platform && id===21954 && pack.ways[wi]?.id==='374524087' && start===3 && n===-3) return false;
    if (changhua && pack.ways[wi]?.id==='1553579166' && start===0 && n===-1) return false;
    if (pack.ways[wi]?.tags?.service) return false;
    const u = index().uses.get(wi); if (!u) return false;
    const total = u[0] + u[1];
    return total >= WRONG_WAY_MIN_USES && u[n > 0 ? 0 : 1] / total <= WRONG_WAY_SHARE;
  });
  // 逆向走的總公尺數（與 wrongWay 同一條方向判準、不含個別站的例外）。進路聯鎖用：短於 WRONG_WAY_SHORT_M 的
  // 只是渡線接到對向正線的頭一小段，放行後由逐邊時間占用擋對向車；整段沿對向正線跑的仍不採用。
  const wrongWayM = id => {
    const p = pack.paths[id]; if (!p) return 0;
    const edges = geometry.unfold(id).edges; let k = 0, m = 0;
    for (const [wi, , n] of p.walk) {
      let len = 0; for (let j = 0; j < Math.abs(n); j++) { const e = edges[k++]; len += Math.abs(e.b - e.a); }
      if (pack.ways[wi]?.tags?.service) continue;
      const u = index().uses.get(wi); if (!u) continue;
      const total = u[0] + u[1];
      if (total >= WRONG_WAY_MIN_USES && u[n > 0 ? 0 : 1] / total <= WRONG_WAY_SHARE) m += len;
    }
    return m;
  };
  const nonElectric = id => (pack.paths[id]?.walk || []).map(([wi]) => wi).filter(wi => pack.ways[wi]?.tags?.electrified === 'no');
  // 車身壓到的邊資源：進站段最後 half 公尺、出站段最前 half 公尺。
  const tail = (id, half) => { if (id == null) return []; const u = geometry.unfold(id), d = u.path.d, L = u.path.length; return u.edges.filter((e, i) => d[i + 1] > L - half).map(e => e.resource); };
  const head = (id, half) => { if (id == null) return []; const u = geometry.unfold(id), d = u.path.d; return u.edges.filter((e, i) => d[i] < half).map(e => e.resource); };
  const lengthOf = id => pack.paths[id]?.lengthM ?? Infinity;
  // 始發、終到車只借同向曾經指派的進出路徑。連車尾／車頭在月台外延伸的部分一起檢查。
  const isChanghua=id=>{
    if (!pack.paths[20184] || !pack.paths[id] || pack.paths[id].from!=='2087545876') return false;
    const ref=geometry.unfold(20184), u=geometry.unfold(id);
    return u.nodeIds[4]==='7899645072' && ref.nodeIds[4]===u.nodeIds[4] &&
      ['747411523:1','747411523:0','1553579166:0','796686557:0'].every((e,j)=>
        u.edges[j]?.edgeId===e && ref.edges[j]?.edgeId===e && u.nodeIds[j]===ref.nodeIds[j]);
  };
  function endpoint({ids,names,half,arr,avoidRes,avoidNodes,accept,guarded,clearExit,shulin=false,lateTerminal=false,firstOrigin=false},terminal) {
    const k=terminal?ids.length-1:0, base=pack.paths[ids[k]];
    const end=terminal?'to':'from', fixed=terminal?'from':'to';
    const first=shulin && arr<0 && guarded && !terminal && ids[0]===20958 && ids[1]===1354 &&
      names[0]==='tra_sched:樹林' && names[1]==='tra_sched:浮洲';
    if (!(arr>0 || first || arr===0 && (terminal ? lateTerminal : guarded && firstOrigin)) || !base || registered.has(String(ids[k]))) return null;
    const blocked=id=>{
      if (avoidNodes.has(pack.paths[id][end])) return true;
      const r=geometry.route([id],'tra_sched',null,terminal?{suffixM:250}:{prefixM:250});
      const s=r.offsets[terminal?1:0], {d,length}=r.path;
      if (id!==ids[k] && (terminal ? length-s : s)<half) return true;
      return r.edges.some((e,i)=>d[i]<s+half && d[i+1]>s-half && avoidRes.has(e.resource));
    };
    if (!blocked(ids[k])) return null;
    const direction=e=>e.edgeId+(e.b>e.a?'+':'-');
    const old=new Set(geometry.unfold(ids[k]).edges.map(direction));
    let best=null,cost=Infinity;
    // 彰化往成功、追分共用同一段北上進路。到 7899645072 接回原路以前，
    // 只借用與 2154、122 完全相同的四條有向邊，站外仍核對原方向。
    const alt=!terminal && names[0]==='tra_sched:彰化' && base.from==='5091246537' ?
      ids[0]===4826 && names[1]==='tra_sched:成功' ? 20184 :
      ids[0]===838 && names[1]==='tra_sched:追分' ? 20710 : null : null;
    const candidates=new Set(index().byPair.get(names[k]+'>'+names[k+1]));
    if (alt && isChanghua(alt)) candidates.add(alt);
    const tong=!terminal && names[0]==='tra_sched:通霄' && names[1]==='tra_sched:苑裡' &&
      base.from==='6993567586' ? ids[0]===72 ? 21951 : ids[0]===71 ? 21952 : null : null;
    if (tong && pack.paths[tong]?.from==='estimated:tra_sched:通霄:nlsc-1221-tongxiao-4:1' && guarded) {
      const walk=pack.paths[tong].walk, link=walk[1];
      if (walk.length===base.walk.length+1 && pack.ways[link?.[0]]?.id==='747411531' &&
          link[1]===0 && link[2]===-1 &&
          walk.slice(2).every((seg,j)=>seg.every((v,k)=>v===base.walk[j+1][k]))) candidates.add(tong);
    }
    if (!terminal && names[0]==='tra_sched:玉里' && names[1]==='tra_sched:東里' &&
        ids[0]===1955 && ids[1]===1981 && pack.paths[21953]?.from==='12183049780') candidates.add(21953);
    // 僅供已知南下始發方向。嘉義借 5664 的月台，永康沿用核對過的待避出站段。
    const south=!terminal && guarded && names[0]==='tra_sched:嘉義' && names[1]==='tra_sched:水上' &&
      ids[0]===4939 && ids[1]===4952 && half<179 && pack.paths[21954]?.from===pack.paths[5664]?.to ? 21954 :
      !terminal && guarded && names[0]==='tra_sched:永康' && names[1]==='tra_sched:大橋' &&
      ids[0]===5058 && ids[1]===5065 && registered.get('21927')?.station==='永康' ? 21927 : null;
    if (south && pack.paths[south]) candidates.add(south);
    // 新竹 3B 接內灣線，北新竹以後保留原有千甲方向。僅在始發前選股。
    if (!terminal && guarded && ids[0]===1562 && ids[1]===14211 &&
        names[0]==='tra_sched:新竹' && names[1]==='tra_sched:北新竹' && names[2]==='tra_sched:千甲' &&
        pack.paths[20428]?.from==='3306984108') candidates.add(20428);
    const taoyuan=guarded && !terminal && ids[0]===1289 && ids[1]===1296 &&
      names[0]==='tra_sched:桃園' && names[1]==='tra_sched:鳳鳴';
    if (taoyuan) for (const id of [21961,21962]) if (pack.paths[id]) candidates.add(id);
    const allowed=new Set(nonElectric(ids[k]));
    for (const id of candidates) {
      const p=pack.paths[id];
      if (first && id!==1344) continue;
      if (p[end]===base[end] || p[fixed]!==base[fixed] || !stopPosition(p[end],names[terminal?k+1:k])) continue;
      if ((registered.has(String(id)) && south!==id) ||
          (id!==21927 && wrongWay(id,!terminal && names[0]==='tra_sched:二水' && names[1]==='tra_sched:田中',id===alt && isChanghua(id),taoyuan?id:tong??south)) ||
          nonElectric(id).some(wi=>!allowed.has(wi))) continue;
      if (ids.length>1 && !(terminal?geometry.joinable(ids[k-1],id):geometry.joinable(id,ids[1]))) continue;
      // 二水北上 3085 的兩段渡線距起點 348m。站內車身不壓到渡線時，分股後
      // 仍由逐幀的共用段入口檢查守住車頭；未接上該檢查時拒絕借用。
      const u=geometry.unfold(id);
      // 通霄 4 股向南接回 3 股。只有車頭尚未抵達 14 號道岔，且已開啟共用段檢查才可選。
      if (id===tong && u.path.d[2]<=half+8) continue;
      if (first && ![2,1,0].every((n,i)=>u.edges[i+6]?.edgeId==='1322881958:'+n &&
          u.path.d[i+6]>half+35 && clearExit?.(u,i+6))) continue;
      const protectedExit=(e,j)=>id===alt && guarded && isChanghua(id) && e.edgeId==='1553579166:0' && u.path.d[j]>half+35 ||
        first && j>=6 && j<=8 ||
        taoyuan && (id===21961 || id===21962) && e.wayId==='197231532' &&
          u.path.d[j]>half+35 && clearExit?.(u,j) ||
        id===tong && e.edgeId==='747411531:0' ||
        id===south && u.path.d[j]>half+35 && (id===21927 || e.wayId==='374524087' || e.edgeId==='809478090:1' || e.edgeId==='809478090:0') || guarded && !terminal && id===3085 && p.from==='9168777182' &&
        names[0]==='tra_sched:二水' && names[1]==='tra_sched:田中' &&
        (e.edgeId==='746106060:0' || e.edgeId==='746106060:1') && u.path.d[j]>half+35;
      if (blocked(id) || u.edges.some((e,j)=>avoidRes.has(e.resource) && !old.has(direction(e)) && !protectedExit(e,j))) continue;
      if (accept && !accept(k,id)) continue;
      const diff=Math.abs(p.lengthM-base.lengthM);
      if (diff<cost || diff===cost && id<best) { best=id; cost=diff; }
    }
    if (best==null) return null;
    const next=ids.slice();
    next[k]=best;
    return {ids:next,changed:[terminal?k+1:k],node:pack.paths[best][end]};
  }
  const origin=options=>endpoint(options,false);
  const terminal=options=>endpoint(options,true);
  // ids：綁定站序之間的路徑；names：各站 stationKey；coords：各站班表座標 [lon,lat]；fixed[k]：第 k 站節點不得換
  // （正式停靠、別的待避站）；w：待避站；avoidNodes／avoidRes：待避期間同站其他列車在這一站進出路徑經過的節點與邊資源；
  // half：待避車半列長（公尺）。回傳 {ids, changed:[站序], node} 或 null（原本就不衝突，或找不到可換的股道）。
  function reroute({ jinlun = false, terminalPeer = false, dalinPlatform = false, ruifangDiesel = false, throughCenter = false, passLongStay = false, passGuishan = false, ids, names, coords = [], fixed, w, avoidNodes, avoidRes, half, maxSpan = MAX_SPAN, allowPath }) {
    const N = names.length, nodeAt = k => (k < ids.length ? pack.paths[ids[k]]?.from : pack.paths[ids[k - 1]]?.to);
    const hits = list => list.some(r => avoidRes.has(r));
    if (!throughCenter && !avoidNodes.has(nodeAt(w)) && !hits(tail(ids[w - 1], half)) && !hits(head(ids[w], half))) return null;
    const { byFrom, pairMax } = index(), allowed = new Set(ids.flatMap(nonElectric));
    const viaJinlun=w>=2 && ids[w-2]===21946 && ids[w-1]===21947 && ids[w]===6581 &&
      ['知本','太麻里','金崙','瀧溪'].every((x,i)=>names[w-2+i]==='tra_sched:'+x);
    const directionOK = (id, k) => {
      if (id===21979 && (!terminalPeer || !allowPath || k!==w-1 || ids[w-1]!==20225 || ids[w]!==11175 ||
          names[w-1]!=='tra_sched:佳冬' || names[w]!=='tra_sched:林邊' || names[w+1]!=='tra_sched:鎮安')) return false;
      if ((id===21977 || id===21978) && (!allowPath || !dalinPlatform || half!==80 ||
          ids[w-1]!==4791 || ids[w]!==4795 || k!==(id===21977?w-1:w) ||
          names[w-1]!=='tra_sched:石龜' || names[w]!=='tra_sched:大林' || names[w+1]!=='tra_sched:民雄')) return false;
      if (id===21976 && (!allowPath || !ruifangDiesel || k!==w-1 || ids[w-1]!==1677 || ids[w]!==1693 ||
          names[w-1]!=='tra_sched:四腳亭' || names[w]!=='tra_sched:瑞芳' || names[w+1]!=='tra_sched:猴硐')) return false;
      if (id===21970 && (!allowPath || ids[w-1]!==1744 || ids[w]!==1126)) return false;
      if (id>=21951 && id<=21954 || id>=21961 && id<=21963) return false;
      // 中壢兩個渡線中間借用北上股，限有實體占用窗檢查的即時選路。
      if (id>=21955 && id<=21960 && (!allowPath || ids[w-1]!==612 || ![620,621].includes(ids[w]))) return false;
      if ((id===21966 || id===21967) && (!allowPath || ids[w-1]!==4952 || ids[w]!==4953)) return false;
      // 外澳往大溪只開放同向通過車使用龜山 2A，停靠車沿原 2B。
      if ((id===21968 || id===21969) && (!allowPath || !passGuishan ||
          ids[w-1]!==8617 || ids[w]!==8619 || k!==(id===21968?w-1:w) ||
          names[w-1]!=='tra_sched:外澳' || names[w]!=='tra_sched:龜山' || names[w+1]!=='tra_sched:大溪')) return false;
      if (id===21948) return viaJinlun && k===w-1;
      if (id===21981 || id===21982) return jinlun && w===1 && (k===0 && id===21981 || k===1 && id===21982) &&
        ids[w-1]===6296 && ids[w]===6587 && names[w]==='tra_sched:金崙' && !wrongWay(id);
      if (id===21949) return passLongStay && k===w && ids[w-1]===1091 && ids[w]===1100 &&
        names[w-1]==='tra_sched:新埔' && names[w]==='tra_sched:白沙屯' && names[w+1]==='tra_sched:龍港';
      const leg = registered.get(String(id));
      // 花壇北上在彰化改停另一股，出站前四條邊與既有北上始發進路一致。
      // 限即時調度、花壇與成功端點不變的配對，站外方向仍照常檢查。
      if (allowPath && k===w && id===20184 && ids[w-1]===5305 && ids[w]===4826 &&
          names[w-1]==='tra_sched:花壇' && names[w]==='tra_sched:彰化' && names[w+1]==='tra_sched:成功' &&
          isChanghua(id)) return !wrongWay(id,false,true);
      if (!leg) return !wrongWay(id);
      if (leg.station==='苑裡' && wrongWay(id,false,false,null,true)) return false;
      return k === (leg.leg === 'in' ? w - 1 : w) && names[w] === 'tra_sched:' + leg.station
        && names[w - 1] === 'tra_sched:' + leg.before && names[w + 1] === 'tra_sched:' + leg.after;
    };
    // 1175179823 的兩個接頭是 179533237 的首尾短邊。後者整條標非電化，
    // 但新側線標有接觸網且只有這兩個出入口。依道岔與電聯車三車交會紀錄推定，
    // 僅這組進出路徑可沿短接頭進電化股，不開放中間非電化停點。
    // https://www.youtube.com/watch?v=kdFK--3Wpm0
    const connector=(k,id,wi)=>{
      // 瑞芳第三月台的非電化進出段，只給確認為柴油車的配對。
      if (ruifangDiesel && ((id===21976 && k===w-1 && ['nlsc-1221-ruifang-3','975957766'].includes(pack.ways[wi].id)) ||
          (id===1698 && k===w && pack.ways[wi].id==='975957769'))) return true;
      if (names[w]!=='tra_sched:太麻里' || names[w-1]!=='tra_sched:知本' ||
          names[w+1]!=='tra_sched:金崙' || pack.ways[wi].id!=='179533237') return false;
      const incoming=k===w-1 && id===21946;
      if (!incoming && !(k===w && id===21947)) return false;
      const p=pack.paths[id], walk=p.walk;
      const short=incoming?walk.at(-2):walk[1], link=incoming?walk.at(-1):walk[0];
      return (incoming?p.to:p.from)==='10920208649' && short[0]===wi && short[1]===(incoming?7:0) &&
        short[2]===-1 && walk.filter(x=>x[0]===wi).length===1 &&
        pack.ways[link[0]].id==='1175179823' && pack.ways[link[0]].tags.electrified==='contact_line' &&
        link[1]===(incoming?0:1) && link[2]===1;
    };
    const options = (k, node) => (byFrom.get(node) || []).filter(id => {
      if (id === ids[k]) return true;
      const p = pack.paths[id];
      return member(p.to, names[k + 1], coords[k + 1]) && p.lengthM <= (pairMax.get([names[k], names[k + 1]].sort().join('|')) ?? -Infinity) + 1e-3
        && directionOK(id, k) && !nonElectric(id).some(wi => !allowed.has(wi) && !connector(k,id,wi));
    });
    for (let span = 2; span <= maxSpan; span++) {
      let best = null;
      for (let s0 = w - 1; s0 >= Math.max(0, w + 1 - span); s0--) {
        const e0 = s0 + span;
        if (e0 > N - 1) continue;
        // 動態規劃：狀態＝剛走完的那段路徑（下一個接點的道岔接不接得上看它），值＝(換掉的站數, 站間長度差) 與走法。
        let states = new Map([[s0 > 0 ? ids[s0 - 1] : null, { node: nodeAt(s0), cost: 0, changed: 0, chain: [] }]]);
        for (let k = s0; k < e0 && states.size; k++) {
          const next = new Map();
          for (const [last, st] of states) for (const id of options(k, st.node)) {
            if ((last===21918)!==(id===21919) || (last===21968)!==(id===21969)) continue;
            if ((last===21977)!==(id===21978)) continue;
            if (last===21976 && id!==1698) continue;
            if (last===21970 && id!==20948) continue;
            if ((last===21966)!==(id===21967)) continue;
            if ((last===21958)!==(id===21959 || id===21960)) continue;
            if ((last===21955)!==(id===21956 || id===21957)) continue;
            if ((last===21946)!==(id===21947 || id===21948)) continue;
            if (last===21948 && id!==6587 || id===21949 && last!==1090) continue;
            if (id===20184 && k===w && ids[w-1]===5305 && ids[w]===4826 && last!==5303 && last!==20183) continue;
            if (last != null && !geometry.joinable(last, id)) continue;
            if (allowPath && !allowPath(k, id)) continue;
            if (k === w && hits(head(id, half))) continue;
            const to = pack.paths[id].to;
            if (k + 1 === e0) { if (to !== nodeAt(e0) || (e0 < ids.length && !geometry.joinable(id, ids[e0]))) continue; }
            else if (k + 1 === w) { if (avoidNodes.has(to) || !stopPosition(to, names[w]) || hits(tail(id, half))) continue; }
            else if (fixed[k + 1] && to !== nodeAt(k + 1)) continue;
            const changed = st.changed + (to !== nodeAt(k + 1) ? 1 : 0), cost = st.cost + Math.abs(lengthOf(id) - lengthOf(ids[k])), cur = next.get(id);
            if (!cur || changed < cur.changed || (changed === cur.changed && cost < cur.cost)) next.set(id, { node: to, cost, changed, chain: [...st.chain, id] });
          }
          states = next;
        }
        for (const st of states.values())
          if (!best || st.changed < best.changed || (st.changed === best.changed && st.cost < best.cost)) best = { ...st, s0, e0 };
      }
      if (best) {
        const out = [...ids.slice(0, best.s0), ...best.chain, ...ids.slice(best.e0)], changed = [];
        for (let k = best.s0 + 1; k < best.e0; k++) if (pack.paths[out[k - 1]].to !== nodeAt(k)) changed.push(k);
        return { ids: out, changed, node: pack.paths[out[w - 1]].to };
      }
    }
    return null;
  }
  // 第 w 站的同起訖進出路徑：前站出發節點與後站停車節點不變，只換本站停車節點（始發只換起點、終到只換終點）。
  // 每條路徑都走資料條件：派車表打包的台鐵路徑、終點屬本站且是停車位置、不超過該站對最長的派車路徑、
  // 不逆向走正線（已登記的待避進出段依登記的站序與方向）、不引入原本沒走的非電化股道、每個接點道岔不倒車。
  // 不以站名或路徑編號特判。原進路排第一，其餘依長度差排序。回傳 [{ids,node}]。
  let byTo = null;
  function stationRoutes({ids, names, coords = [], w, debug}) {
    const { byFrom, byPair, pairMax } = index();
    const allowed = new Set(ids.flatMap(nonElectric));
    const pairOK = (id, k) => {
      const p = pack.paths[id];
      if (!p || p.system !== 'tra_sched' || id === ids[k]) return !!p;
      const why = r => { debug?.push([id, r]); return false; };
      if (p.lengthM > (pairMax.get([names[k], names[k + 1]].sort().join('|')) ?? -Infinity) + 1e-3) return why('long');
      if (nonElectric(id).some(wi => !allowed.has(wi))) return why('diesel');
      const leg = registered.get(String(id));
      if (leg) return (k === (leg.leg === 'in' ? w - 1 : w) && names[w] === 'tra_sched:' + leg.station &&
        names[w - 1] === 'tra_sched:' + leg.before && names[w + 1] === 'tra_sched:' + leg.after) || why('registered');
      return wrongWayM(id) <= WRONG_WAY_SHORT_M || why('wrongWay');
    };
    const here = node => member(node, names[w], coords[w]) && stopPosition(node, names[w]);
    const out = [{ ids, node: w < ids.length ? pack.paths[ids[w]]?.from : pack.paths[ids[w - 1]]?.to }];
    const push = next => { if (next.some((id, k) => id !== ids[k])) out.push({ ids: next, node: w < ids.length ? pack.paths[next[w]].from : pack.paths[next[w - 1]].to }); };
    if (w > 0 && w < ids.length) {
      const before = pack.paths[ids[w - 1]], after = pack.paths[ids[w]];
      if (!before || !after) return out;
      for (const p1 of byFrom.get(before.from) || []) {
        const mid = pack.paths[p1].to;
        // 停車點相同、只換進站段或出站段的組合也列入（例：同一月台出站直走另一條正線），由進路聯鎖的逐邊占用決定。
        if (!here(mid) || !pairOK(p1, w - 1) || (w > 1 && !geometry.joinable(ids[w - 2], p1))) {
          debug?.push([p1, !here(mid) ? 'stop' : !pairOK(p1, w - 1) ? 'path' : 'join']); continue;
        }
        for (const p2 of byFrom.get(mid) || []) {
          // 出站段接到下一站另一個停車節點時，下一段要從那裡接回原派車的再下一站節點（三段一起換）。
          const end = pack.paths[p2].to, far = pack.paths[ids[w + 1]];
          const p3s = end === after.to ? [null] : w + 1 < ids.length && far && member(end, names[w + 1], coords[w + 1]) ?
            (byFrom.get(end) || []).filter(p3 => pack.paths[p3].to === far.to && pairOK(p3, w + 1) && geometry.joinable(p2, p3) &&
              (w + 2 >= ids.length || geometry.joinable(p3, ids[w + 2]))) : [];
          if (!p3s.length) continue;
          if (!pairOK(p2, w) || !geometry.joinable(p1, p2) || (end === after.to && w + 1 < ids.length && !geometry.joinable(p2, ids[w + 1]))) {
            debug?.push([p1, p2, !pairOK(p2, w) ? 'path' : 'join']); continue;
          }
          for (const p3 of p3s) { const next = ids.slice(); next[w - 1] = p1; next[w] = p2; if (p3 != null) next[w + 1] = p3; push(next); }
        }
      }
    } else if (w === ids.length && w > 0) {
      const before = pack.paths[ids[w - 1]];
      if (!before) return out;
      const list = new Set(byFrom.get(before.from) || []);
      for (const id of byPair.get(names[w - 1] + '>' + names[w]) || []) if (pack.paths[id]?.from === before.from) list.add(id);
      for (const id of list) {
        if (pack.paths[id].to === before.to || !here(pack.paths[id].to) || !pairOK(id, w - 1) ||
            (w > 1 && !geometry.joinable(ids[w - 2], id))) continue;
        const next = ids.slice(); next[w - 1] = id; push(next);
      }
    } else if (w === 0 && ids.length) {
      const after = pack.paths[ids[0]];
      if (!after) return out;
      if (!byTo) { byTo = new Map(); for (const [id, p] of Object.entries(pack.paths)) if (p.system === 'tra_sched' && !p.terminalOnly) (byTo.get(p.to) || byTo.set(p.to, []).get(p.to)).push(Number(id)); }
      for (const id of byTo.get(after.to) || []) {
        if (pack.paths[id].from === after.from || !here(pack.paths[id].from) || !pairOK(id, 0) ||
            (ids.length > 1 && !geometry.joinable(id, ids[1]))) continue;
        const next = ids.slice(); next[0] = id; push(next);
      }
    }
    const len = c => c.ids.reduce((n, id, k) => n + Math.abs(lengthOf(id) - lengthOf(ids[k])), 0);
    return [out[0], ...out.slice(1).sort((a, b) => len(a) - len(b) || a.ids[Math.max(0, w - 1)] - b.ids[Math.max(0, w - 1)])];
  }
  // body：停在進站段 inId 終點、之後走出站段 outId 的列車，車身壓到的邊資源（scripts/build_tra_overtake_tracks.mjs 共用）。
  const shulinTerminal=pack.paths[21971]?.terminalOnly===true;
  const ruifangDiesel=pack.paths[21976]?.to==='3195078997' && pack.paths[1698]?.from==='3195078997' &&
    pack.paths[21976].walk.some(([wi])=>pack.ways[wi]?.id==='nlsc-1221-ruifang-3');
  const dalin=pack.paths[21977]?.to==='estimated:tra_sched:大林:518370765:3' &&
    pack.paths[21978]?.from===pack.paths[21977].to;
  return { origin, terminal, reroute, stationRoutes, shulinTerminal, ruifangDiesel, dalin, body: (inId, outId, half) => [...tail(inId, half), ...head(outId, half)] };
}
