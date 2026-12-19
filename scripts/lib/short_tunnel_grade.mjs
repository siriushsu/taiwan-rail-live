import {COVER, gradeOf} from './tunnel_rail_grade.mjs';
import {PORTAL_DEPTH} from '../../rail-3d/integration/tunnel-portals.js';
import {distanceM} from '../../rail-3d/integration/train-path.js';

// 國土測繪中心正射影像比對現有兩端洞口，洞身上方是連續林坡。淺丘與人工
// 加蓋在 DEM 上無法靠高差區分，只認已核對且能在露天段接回原坡的股道。
// 每列為同一洞的股道，不指定各洞的高度、坡度或接坡距離。
export const SHORT_TUNNEL_BASIS='林坡短隧道與引道聯合估高，橋台漸收淨空，露天地表與縱坡限制優先於洞身覆土';
const hills = [
  ['207560618', '207560622'], // 新城
  ['188615644', '199778763'], // 寶山四甲
  ['199779605', '199779606'], // 頭份四號
  ['408637657', '408637662'], // 員林三號
  ['408637675', '408637644'], // 員林四號
  ['194072833', '194073509'], // 更新
  ['146741711'],              // 富山
];

// 上界沿里程往外傳到接回舊坡。下界從露天地面、固定點反向傳入洞身。
// 高程限制只會收緊，每次更新才把鄰點入列。
function propagate(seeds, update) {
  const queue = [...seeds];
  for (const k of queue) for (const {to,rise} of k.links) {
    if (update(k,to,rise)) queue.push(to);
  }
}

// 洞口貼地不能再降時，單靠鄰點平均會把折角擠到門邊。把縱坡、
// 相鄰坡差、洞口前後各一個剖面間隔的平均坡差，一起當成線性限制。
const height=k=>k.h??k.old;
const along=k=>k.links.filter(l=>l.edge);
const span=20; // build_rail_levels 的取樣間隔
function bend(k) {
  const [a,b]=along(k);
  const x=1/a.edge.ds, y=1/b.edge.ds;
  return [[a.to,x],[k,-x-y],[b.to,y]];
}
const turn=(k,h)=>Math.abs(bend(k).reduce((v,[p,w])=>v+w*h(p),0));

// 沿股道取距洞口 span 的線性內插係數，短間隔可能跨過多個節點。
function sample(k,link) {
  let s=span;
  while (link.edge.ds<s) {
    s-=link.edge.ds;
    const prev=k;
    k=link.to;
    const next=along(k).filter(l=>l.to!==prev);
    if (next.length!==1) throw Error('洞口量坡範圍超出單一股道');
    link=next[0];
  }
  const t=s/link.edge.ds;
  return [[k,1-t],[link.to,t]];
}

// 依序投影到各條不等式。固定點移到右側，只在全部滿足後採用試算值。
function fitGrade(free,tunnel,mouths,peak) {
  const z=new Map([...free].map(k=>[k,height(k)])), rows=[];
  function bound(terms,b) {
    const weights=new Map();
    for (const [k,w] of terms) {
      if (free.has(k)) weights.set(k,(weights.get(k)??0)+w);
      else b-=w*height(k);
    }
    const norm2=[...weights.values()].reduce((sum,w)=>sum+w*w,0);
    rows.push({weights:[...weights],norm2,b});
  }
  function symmetric(terms,b) {
    bound(terms,b);
    bound(terms.map(([k,w])=>[k,-w]),b);
  }
  const centers=new Set(free);
  for (const k of free) {
    // 既有露天地表下界不放寬，保留六位小數輸出的升幅餘裕。
    if (along(k).some(l=>!l.edge.tunnel)) bound([[k,-1]],-height(k));
    for (const {to,rise,edge} of along(k)) {
      centers.add(to);
      if (!free.has(to)||edge.a===k) symmetric([[k,1],[to,-1]],rise-1e-6);
    }
  }
  const original=k=>turn(k,p=>p.old);
  const inner=Math.max(...tunnel.map(original));
  const outer=Math.max(inner,...[...centers].map(original));
  for (const k of centers) {
    // 分開看洞內和引道，不拿露天急彎放寬洞身。留一個原剖面量化單位。
    const cap=Math.max(0,(tunnel.includes(k)?inner:outer)-.01/span);
    symmetric(bend(k),cap);
    if (mouths.includes(k)) {
      const [a,b]=along(k);
      symmetric([...sample(k,a),[k,-2],...sample(k,b)],span*cap);
    }
  }
  if (peak.cover>=COVER)
    bound([[peak.a,1-peak.t],[peak.b,peak.t]],peak.ground-COVER-.01);
  for (let i=0; i<5000; i++) {
    let satisfied=true;
    for (const {weights,norm2,b} of rows) {
      let excess=-b;
      for (const [k,w] of weights) excess+=w*z.get(k);
      if (excess<=1e-9) continue;
      if (!norm2) return null;
      satisfied=false;
      for (const [k,w] of weights) z.set(k,z.get(k)-w*excess/norm2);
    }
    if (satisfied) return z;
  }
  return null;
}

async function easeFixedPortals(r,tunnel,active,groundAt) {
  const mouths=[tunnel[0],tunnel.at(-1)];
  if (!mouths.some(k=>k.fixed)) return;
  if (tunnel.some(k=>along(k).length!==2)) throw Error('短隧道股道分岔 '+r.w.id);
  const free=new Set(tunnel.filter(k=>active.has(k)&&!k.fixed));
  // 已達覆土目標的洞，保住逐米檢查的最厚點，另留一公分餘裕。
  let peak={cover:-Infinity};
  for (let s=PORTAL_DEPTH; s<=r.path.length-PORTAL_DEPTH; s++) {
    const i=r.distances.findIndex(x=>x>=s), a=tunnel[i-1], b=tunnel[i];
    const t=(s-r.distances[i-1])/(r.distances[i]-r.distances[i-1]);
    const ground=await groundAt(r.path.at(s).coordinate);
    const cover=ground-height(a)*(1-t)-height(b)*t;
    if (cover>peak.cover) peak={cover,ground,a,b,t};
  }
  // 先只用已改的引道。無解才從最陡洞口向外多取一點重試，
  // 保留首個可接回的原高，不越過相鄰地面段、站點或交會。
  const steep=turn(mouths[0],height)>=turn(mouths[1],height)?mouths[0]:mouths[1];
  const extend=[];
  for (let k of mouths) {
    let link=along(k).find(l=>!l.edge.tunnel);
    const approach=link?.edge.r, expand=k===steep;
    if (approach?.c.kind!=='surface') continue;
    const seen=new Set([k]);
    while (link?.edge.r===approach && !link.to.fixed && link.to.links.length===2 && !seen.has(link.to)) {
      const prev=k;
      k=link.to;
      seen.add(k);
      if (height(k)!==k.old) {
        if (expand && extend.length) break;
        free.add(k);
      } else if (expand) extend.push(k);
      else break;
      link=along(k).find(l=>l.to!==prev);
    }
  }
  for (;;) {
    const fit=fitGrade(free,tunnel,mouths,peak);
    if (fit) {
      for (const [k,h] of fit) { k.h=h; active.add(k); }
      return;
    }
    if (extend.length<2) throw Error('短隧道坡折無法接回 '+r.w.id);
    free.add(extend.shift());
  }
}

// 橋台進山時不能用橋跨的淨空釘死洞口。只改 terrainValues，洞內保留
// 逐點縱坡，洞外僅接坡所及範圍容許橋面逐漸收至地表。
export async function applyShortTunnelGrade(records, entries, groundAt, stops) {
  const targets = new Map(hills.flat().map(id=>[id,null]));
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, {links:[], hi:Infinity, lo:-Infinity});
    return nodes.get(id);
  };
  const rail=records.filter(r=>['tra_sched','thsr_sched'].includes(r.w.system));
  for (const r of rail) {
    const e = entries[r.w.id], tunnel = e.kind === 'tunnel';
    const target = tunnel && targets.has(String(r.w.id));
    if (target) targets.set(String(r.w.id),r);
    for (const pin of r.pins) node(pin.id).fixed = true;
    for (let i=0; i<r.w.nodes.length; i++) {
      if (stops.has(r.w.nodes[i])) node(r.ids[r.distances.indexOf(r.path.d[i])]).fixed = true;
    }
    for (let i=0; i<r.ids.length; i++) {
      const k = node(r.ids[i]);
      k.old = e.terrainValues[i];
      if (tunnel && !target) k.fixed = true;
      if (!i) continue;
      const prev = node(r.ids[i-1]), ds = e.distances[i]-e.distances[i-1];
      const rise = gradeOf(r.w.system)*ds;
      const edge = {r,i,ds,a:prev,b:k,tunnel};
      k.links.push({to:prev,rise,edge});
      prev.links.push({to:k,rise,edge});
    }
  }

  // 交會、站點、其他隧道及分岔點固定，不把單一路線的修正帶去別條線。
  const active = new Set();
  function lower(k,h) {
    if (k.fixed || k.links.length !== 2 || h >= Math.min(k.hi,k.old)-1e-8) return false;
    k.hi = h;
    active.add(k);
    return true;
  }
  for (const [id,r] of targets) {
    if (!r) throw Error('短隧道股道變更，請複核 '+id);
    for (let i=0; i<r.ids.length; i++) {
      const s = r.distances[i], inward = Math.min(s,r.path.length-s);
      const ground = await groundAt(r.path.at(s).coordinate);
      const k=node(r.ids[i]); k.ground=ground;
      // 露天解以公分輸出，已貼地的洞口保留原值。
      if (inward===0 && k.old<=ground+.005) k.fixed=true;
      else lower(k,ground-COVER*Math.min(1,inward/PORTAL_DEPTH));
    }
  }
  propagate(active,(k,to,rise)=>lower(to,k.hi+rise));

  // 同一座雙股洞的洞口不可分成兩個相撞的拱圈。沿用 groupTunnelPortals
  // 的 2 m 配對門檻，預留一段洞門深度內的坡差。此限制不跨股道改里程。
  for (const [x,y] of hills) {
    if (!y) continue;
    const a=targets.get(x), b=targets.get(y);
    for (const i of [0,-1]) {
      const coord = a.w.coordinates.at(i);
      const j = distanceM(coord,b.w.coordinates[0]) < distanceM(coord,b.w.coordinates.at(-1)) ? 0 : -1;
      const ka=node(a.ids.at(i)), kb=node(b.ids.at(j));
      const rise = 2-PORTAL_DEPTH*gradeOf(a.w.system);
      ka.links.push({to:kb,rise});
      kb.links.push({to:ka,rise});
    }
  }
  const edges = new Set(), boundary = new Set();
  for (const k of active) for (const {to,edge} of k.links) {
    if (edge) edges.add(edge);
    if (!active.has(to)) { to.lo = to.old; boundary.add(to); }
  }

  // 線性內插的兩端都在地上，當中仍可能被 DEM 突起蓋住。每米取下界，
  // 若原段已低於地表則不得比原段更低。
  const floors = [];
  for (const {a,b,r,i,ds,tunnel} of edges) {
    if (tunnel) continue;
    const n = Math.ceil(ds), start = r.distances[i-1];
    for (let j=0; j<=n; j++) {
      const t=j/n, s=j===n ? r.distances[i] : start+t*ds;
      const g=await groundAt(r.path.at(s).coordinate);
      // 原露天軌面量化至公分，取一個量化單位作插值餘裕。
      const h=Math.min(g+.01,a.old*(1-t)+b.old*t);
      if (!j) a.lo=Math.max(a.lo,h);
      else if (j===n) b.lo=Math.max(b.lo,h);
      else floors.push({a,b,t,h});
    }
  }
  function spreadFloor(k,to,rise) {
    if (!active.has(to) || k.lo-rise<=to.lo+1e-8) return false;
    to.lo=k.lo-rise;
    return true;
  }
  propagate([...active,...boundary],spreadFloor);
  for (const {a,b,t,h} of floors) {
    const need=h-a.lo*(1-t)-b.lo*t;
    if (need<=0) continue;
    // 兩端一起抬，任一端抵達原坡時由另一端補足餘差。
    const da=Math.min(a.old-a.lo,need), db=Math.min(b.old-b.lo,need);
    a.lo+=Math.max(da,(need-db*t)/(1-t));
    b.lo+=Math.max(db,(need-da*(1-t))/t);
  }
  propagate(active,spreadFloor);

  // 先解受限的洞身，再用實際能降到的高度向外接回。未能取得足額覆土時
  // 不把露天軌道壓入土中，也不因原本較低的試算上界而多動鄰橋。
  const slope = [];
  for (const k of active) {
    k.h=k.old;
    if (k.links.some(l=>l.edge?.tunnel)) {
      k.h=Math.max(k.lo,k.hi);
      slope.push(k);
    }
  }
  propagate(slope,(k,to,rise)=>{
    if (!active.has(to) || k.h+rise>=to.h-1e-8) return false;
    to.h=k.h+rise;
    return true;
  });
  const moving = new Set([...active].filter(k=>k.h!==k.old));
  // 接回點也參與平滑，免得在原坡與新坡相交處留下尖角。沿用露天解的
  // 16 趟半步平均，緩衝取其擴散尺度（√16 個取樣點），最遠不越過上界所及。
  const passes=16;
  for (let pass=0; pass<Math.sqrt(passes); pass++) {
    for (const k of [...moving]) for (const {to} of k.links) {
      if (active.has(to) && to.lo<=to.old) moving.add(to);
    }
  }
  const get=link=>link.to.h??link.to.old;
  for (const k of moving) {
    k.rail=k.links.filter(l=>l.edge);
    const [a,b]=k.rail, room=(a.rise+b.rise)/2;
    // 受限處留至多一個取樣間隔的升幅給平滑，洞身能順接時仍保留覆土。
    k.ceiling=Math.max(k.h,k.old);
    if (a.edge.tunnel && b.edge.tunnel)
      k.ceiling=Math.min(k.ceiling,Math.max(k.h+room,k.ground-COVER));
    else if (a.edge.tunnel || b.edge.tunnel)
      k.ceiling=Math.min(k.ceiling,k.lo+room);
  }
  for (let pass=0; pass<passes; pass++) {
    for (const k of moving) {
      const [a,b]=k.rail;
      const chord=(get(a)*b.rise+get(b)*a.rise)/(a.rise+b.rise);
      let lo=k.lo, hi=k.ceiling;
      for (const link of k.links) {
        lo=Math.max(lo,get(link)-link.rise);
        hi=Math.min(hi,get(link)+link.rise);
      }
      if (lo<=hi) k.h=Math.min(hi,Math.max(lo,(k.h+chord)/2));
    }
  }
  for (const r of targets.values()) await easeFixedPortals(r,r.ids.map(node),active,groundAt);
  for (const k of active) {
    for (const {to,rise,edge} of k.links) {
      if (k.h===k.old && (to.h??to.old)===to.old) continue;
      if (Math.abs(k.h-(to.h??to.old))>rise+1e-6)
        throw Error(edge ? '短隧道無法在坡限內接回 '+edge.r.w.id : '雙股洞口高差超限');
    }
  }
  const changed = [];
  for (const r of rail) {
    const e=entries[r.w.id];
    const z=r.ids.map((id,i)=>active.has(node(id)) ? +node(id).h.toFixed(6) : e.terrainValues[i]);
    if (!z.some((h,i)=>h!==e.terrainValues[i])) continue;
    e.terrainValues=z;
    e.terrainBasis=SHORT_TUNNEL_BASIS;
    changed.push(String(r.w.id));
  }
  return changed;
}
