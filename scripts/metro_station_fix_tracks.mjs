// node scripts/metro_station_fix_tracks.mjs [--write]，再執行
// node scripts/build_drive_track.mjs mrt-R mrt-BL mrt-G tymc-A ntalrt-K
// 分岔處使用 OpenStreetMap 的股道幾何（© OpenStreetMap contributors，ODbL）。
// 既有去回程里程、標高、站序及停車點不變。分出的兩股在兩方向都要能看見。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { find, tm2 } from './lib/ride-map-yards.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const write = process.argv.includes('--write'), ways = new Map(JSON.parse(fs.readFileSync(root + 'rail-3d/physical/metro-network.json')).ways.map(w => [w.id, w.coordinates]));
// 安坑全程班停 3 月台。原網路只收中股，補 2026-12-30 OSM way/1137755252。
ways.set('1137755252', [[121.5170752,24.9645597],[121.5171182,24.9646409],[121.5171577,24.9646993],
  [121.5172128,24.9647768],[121.517253,24.9648478],[121.517282,24.9649126],[121.5173601,24.9651443],
  [121.5174308,24.965354],[121.517447,24.9654304],[121.5174546,24.9655101],[121.5174571,24.9655875],
  [121.5174649,24.9656773],[121.5174875,24.9658154]]);
const cache = new Map(), files = [];
function line(id) {
  if (cache.has(id)) return cache.get(id);
  const read = folder => {
    const file = root + (id.startsWith('mrt-') ? 'ride/' : 'ride/all/') + 'runtime/' + folder + '/' + id + '.js';
    const src = fs.readFileSync(file, 'utf8'), i = folder === 'lines' ? src.indexOf('[') : folder === 'physical' ? src.indexOf('{') : src.indexOf('"]={') + 3;
    const data = JSON.parse(src.slice(i,-2));
    assert(i > 0 && src.endsWith(';\n'));
    files.push({ file, data, src, i });
    return data;
  };
  const result = { id, raw: read('lines'), t: read('physical'), d: read('modules/curves/data/js') };
  cache.set(id, result);
  return result;
}
const round = x => +x.toFixed(4), dist = (a,b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function at(path, s) {
  const i = Math.min(find(path, s, 3), path.length - 2), a = path[i], b = path[i+1], t = (s-a[3])/(b[3]-a[3]);
  return [0,1,2].map(k => a[k] + (b[k]-a[k])*t);
}
function projected(path, p) {
  let best = Infinity, s;
  for (let j = 1; j < path.length; j++) {
    const a = path[j-1], b = path[j], dx = b[0]-a[0], dy = b[1]-a[1];
    const f = Math.max(0, Math.min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));
    const gap = dist(p, [a[0]+f*dx,a[1]+f*dy]);
    if (gap < best) { best = gap; s = a[3]+f*(b[3]-a[3]); }
  }
  assert(best < 45);
  return round(s);
}
// 只取兩個共接點之間的部分；依新股道弧長把原先的停車里程分配回去。
function branch(raw, way, start, end) {
  const points = ways.get(way).map(p => tm2(...p));
  const [a,b] = [start,end].map(s => {
    const p = at(raw,s), ds = points.map(q => dist(p,q)), min = Math.min(...ds);
    assert(min < 1, way + ' 端點不同 ' + s);
    return ds.indexOf(min);
  });
  const ref = points.slice(Math.min(a,b),Math.max(a,b)+1);
  if (a > b) ref.reverse();
  const m = [0];
  for (let i = 1; i < ref.length; i++) m.push(m[i-1] + dist(ref[i],ref[i-1]));
  return ref.map(([x,y],i) => [x,y,0,start+(end-start)*m[i]/m.at(-1)]);
}
function type(t, way, like) {
  const k = t.types.findIndex(x => x.way === way);
  if (k >= 0) return k;
  return t.types.push({ ...like, way, service:'siding', usage:null }) - 1;
}
function add({t,d}, track) {
  assert(track.every((p,i) => !i || p[3] > track[i-1][3]));
  assert.equal(d.parallel.length,t.parallel.length);
  t.parallel.push(track);
  d.parallelSource.push(track.length);
  return d.parallel.push(track) - 1;
}
function switchTrack(id, start, end, original, way, wing, choose) {
  const l = line(id), {raw,d,t} = l, mid = (start + end)/2;
  const run = (s, rows = t.runs) => rows.find(r => r[0] <= s && r[1] > s)[2];
  const alt = line(id.slice(0,-1)+(id.endsWith('a')?'b':'a'));
  if (t.types[run(mid)].way === way || (choose === 'express' && d.stationRoute)) {
    if (choose && choose !== 'through') {
      const r = d.stationRoute;
      assert.equal(t.types[run(mid, r.runs)].way, choose === 'express' ? way : original);
      assert.equal(t.types[r.track.find(p => p[3] >= mid)[4]].way, choose === 'express' ? original : way);
    }
    assert(alt.d.parallel.some(a => a.some(p => alt.t.types[p[4]].way === way)));
    return;
  }
  assert.equal(t.types[run(mid)].way, original);
  const ref = branch(raw,way,start,end), k = type(t,way,t.types[run(mid)]);
  const runs = t.runs.flatMap(r => r[0] >= end || r[1] <= start ? [r] :
    [...r[0] < start ? [[r[0],start,r[2],r[3]]] : [], ...r[1] > end ? [[end,r[1],r[2],0]] : []]);
  runs.push([start,end,k,0]);
  runs.sort((a,b) => a[0]-b[0]);
  // 把轉轍器兩端的位置差用餘弦窗平順攤開，保留原有高程和軌道型式。
  const from = start-wing, to = end+wing;
  function shifted(p) {
    const s = p[3];
    if (s <= from || s >= to) return p;
    let dx = 0, dy = 0;
    for (let i = -wing; i <= wing; i++) {
      const m = s+i;
      if (m <= start || m >= end) continue;
      const a = at(raw,m), b = at(ref,m), w = (1+Math.cos(Math.PI*i/wing))/(2*wing);
      dx += (b[0]-a[0])*w; dy += (b[1]-a[1])*w;
    }
    return [round(p[0]+dx),round(p[1]+dy),p[2],s,p[4]];
  }
  const next = { p:d.p.map(shifted), c:d.c.map(shifted), runs }, old = { p:d.p, c:d.c, runs:t.runs };
  const track = (path, types) => {
    const points = [], n = Math.ceil((to-from)/3);
    for (let i=0; i<=n; i++) {
      const s = round(from + (to-from)*i/n), [x,y,z] = at(path,s);
      points.push([round(x),round(y),round(z),s,types(s)]);
    }
    return points;
  };
  const oldTrack = track(old.p,s => run(s,old.runs)), newTrack = track(next.p,() => k);
  // A8 往機場的預設普通車仍走原外股。反向預設改走外股，直達走原內股。
  const keep = choose === 'express', index = choose === 'through' ? null : add(l, keep ? newTrack : oldTrack);
  if (!keep) {
    t.runs = runs;
    d.p = next.p; d.c = next.c;
    for (const p of raw) if (p[3] > start && p[3] < end) [p[0],p[1]] = at(ref,p[3]).map(round);
    d.source = { n: raw.length, sum: raw.reduce((sum,[x,y,z,s]) => sum+(x+y+z+s),0) };
  }
  // 海山至亞東醫院由兩條正線和四條斜接另建袋狀軌，舊股不能再當作一整條鄰軌重畫。
  if (choose === 'through') return;
  if (choose) {
    const swap = keep ? next : old;
    const part = path => {
      const first = path.findIndex(p => p[3] > from), end = path.findIndex(p => p[3] >= to);
      return { first, end, points:path.slice(first,end) };
    };
    d.stationRoute = { index, track: keep ? oldTrack : newTrack, p:part(swap.p), c:part(swap.c), runs:swap.runs };
  }
  // 反方向原本只看得到舊股，保留原鄰軌索引，補另一股並轉回反方向里程。
  const opposite = type(alt.t,way,t.types[k]);
  add(alt,newTrack.map(([x,y,z]) => [x,y,z,projected(alt.d.c,[x,y]),opposite]).reverse());
}
// 北投往廣慈 2 面，全程不跨入區間發車的 3 面。A17 領航一般載客靠第 2 面。
switchTrack('mrt-R-b',9818.71,10321.24,'265150566','131588139',38,'beitou');
switchTrack('ntalrt-K-a',3772.54,3917.73,'1527799399','1137755252',17);
switchTrack('tymc-A-a',42793.86,43133.08,'497402819','479042997',43);
switchTrack('tymc-A-a',19884.76,20251.24,'447951019','111203717',34,'express');
switchTrack('tymc-A-b',31531.45,31898.61,'447950984','447950992',34,'local');
// 海山往亞東醫院的原線經由 818792052/051/054 串過中央停車股。
// 兩側岔尖同接 198281410。通過車沿該正線行駛，折返股由 crossovers.js 畫出。
switchTrack('mrt-BL-a',5479.58,5849.92,'818792051','198281410',42,'through');

// 跨過原車包截斷或循袋狀軌的部分。分段索引保留，兩向各從對向的實際線形取樣。
// 隧道高度原先各自推算，在同一組道岔兩邊曾相差 6 m，於兩端平順銜接到同一軌面。
function parallelMain(group, a0, a1, b0, b1, splits, wayA, wayB) {
  const a = line(group+'-a'), b = line(group+'-b');
  const pair = [[a,b,a0,a1,splits[0],wayB],[b,a,b0,b1,splits[1],wayA]];
  for (const [l,other,start,end,[first,...cuts],way] of pair) {
    const {d,t} = l, typeId = t.types.findIndex(x => x.way === way);
    assert(typeId >= 0);
    const last = first + cuts.length;
    const ends = [start,...cuts,end];
    const ref = other.d.p;
    const points = [];
    const s0 = projected(ref,at(d.p,start)), s1 = projected(ref,at(d.p,end));
    assert(s0 > s1);
    for(let j=0, n=Math.ceil((s0-s1)/4); j<=n; j++) {
      const [x,y,z] = at(ref,s0 + (s1-s0)*j/n), s = projected(d.p,[x,y]);
      points.push([x,y,z,s]);
    }
    for (let i=first; i<=last; i++) {
      const lo = ends[i-first], hi = ends[i-first+1], n = Math.ceil((hi-lo)/4);
      const seg = [];
      for(let j=0; j<=n; j++){
        const s = round(lo+(hi-lo)*j/n), [x,y,z] = at(points,s);
        const margin = Math.min(s-start,end-s);
        const u = Math.min(1,margin/(group === 'mrt-G' ? 60 : 90));
        const h = z + (at(d.p,s)[2]-z)*u*u*(3-2*u);
        seg.push([round(x),round(y),round(h),s,typeId]);
      }
      for(const paths of [t.parallel,d.parallel]){
        const left = i === first ? paths[i].filter(p=>p[3]<start) : [];
        const right = i === last ? paths[i].filter(p=>p[3]>end) : [];
        paths[i]=[...left,...seg,...right];
      }
      d.parallelSource[i]=t.parallel[i].length;
    }
  }
}
parallelMain('mrt-BL',5330,5970,20865,21505,[[1,5561,5759],[9,21160]],'198281410','198199185');
parallelMain('mrt-G',6900,7480,11385,11965,[[9,7390],[4,11480]],'197881284','197881287');
// 善導寺東側兩個隧道模型的高程獨立取樣，斜接中段差近 2 m。
parallelMain('mrt-BL',16814,17112,9738,10038,[[9],[2]],'198199190','198199171');
// 十四張、蘆洲沿原股折返。反向資料把來車走過的渡線延伸到月台，
// 站內生成相距二、三十公分的重複軌，反倒缺了島式月台另一側的直股。
function terminal(group, way, first, last, approach, code) {
  const a = line(group+'-a'), b = line(group+'-b');
  if (b.d.parallel[0][0][3] >= 0) {
    for (const {d,t} of [a,b]) assert(d.parallel.some(row => row.some(p => p[3] < (group === 'ntalrt-K' ? -20 : -100) && t.types[p[4]].way === way)
      || row.some(p => p[3] > approach+100 && t.types[p[4]].way === way)));
    return;
  }
  const { t,d } = b;
  for (const paths of [t.parallel,d.parallel]) paths[0] = paths[0].filter(p => p[3] >= 0);
  d.parallelSource[0] = t.parallel[0].length;
  if (group === 'ntalrt-K') {
    // 斜接自出站端才開始，站內同為 525679922。
    const track = t.types.findIndex(x => x.way === '525679922');
    assert(track >= 0 && t.types[t.runs[0][2]].way === '1137756551');
    t.runs[0][0] = 0; t.runs.unshift([first,0,track,0]);
  }
  const coords = ways.get(way);
  const ref = (code > 0 ? coords.slice(0,code) : coords.slice(code).reverse()).map(p => tm2(...p));
  const axis = ref.map(([x,y],i) => [x,y,0,i === 0 ? first : i === ref.length-1 ? last : projected(d.c,[x,y])]);
  const k = t.types.findIndex(x => x.way === way);
  const join = at(group === 'ntalrt-K' ? d.p : d.parallel[0],last);
  assert(k >= 0 && dist(axis.at(-1),join) < 1.5);
  [axis.at(-1)[0],axis.at(-1)[1]] = join;
  const n = Math.ceil((last-first)/3), rows = [];
  for (let j=0; j<=n; j++) {
    const s = round(first + (last-first)*j/n), [x,y] = at(axis,s);
    rows.push([round(x),round(y),round(at(d.p,s)[2]),s,k]);
  }
  add(b,rows);
  const fork = type(a.t,way,t.types[k]);
  add(a,rows.map(([x,y,h,s]) => [x,y,h,round(approach+last-s),fork]).reverse());
}
terminal('ntalrt-K','525679919',-65.37,61.08,6988.96,7);
terminal('mrt-O_LUZHOU','315886314',-183.95,89,18165.08,-6);

// 站內鄰股沿用各自的 OSM 線形，與本車每隔約 2 m 的橫斷面相交求里程。
// 第 4 股分岔與北投站南側銜接處不在 metro-network，以下為原始圖徵的 TM2 取樣。
const survey = {
  497405855: [[272424.982,2768365.978],[272381.442,2768416.88],[272321.129,2768473.558],[272271.117,2768520.573]],
  497405856: [[272271.117,2768520.573],[272197.228,2768573.342]],
  131588134: [[300413.133,2780297.073],[300387.026,2780340.807],[300359.095,2780381.377],[300344.619,2780402.192],[300331.699,2780419.236]]
};
function stationTracks(id, center, before, after, ids) {
  const l = line(id), { d,t } = l, path = d.c, tag = String(ids[0]);
  // 不更動原有鄰股順序，以免影響以索引指定的會車和折返。
  if (d.parallel.some(row => row.some(p => Math.abs(p[3]-center) < 5 && t.types[p[4]].way === tag))) return;
  const like = t.types[t.runs.find(r => r[0] <= center && r[1] >= center)[2]];
  const segments = ids.flatMap(num => {
    const way = String(num), k = type(t,way,like), row = survey[way] ?? ways.get(way).map(q => tm2(...q));
    return row.slice(1).map((b,i) => [row[i],b,k]);
  });
  const points = [];
  for(let u = -before; u <= after; u+=2) {
    const s = round(center+u), [x,y] = at(path,s), a = at(path,s-.5), b = at(path,s+.5);
    const project = p => (p[0]-x)*(b[0]-a[0])+(p[1]-y)*(b[1]-a[1]);
    let p, best = 46;
    for (const [q,r,k] of segments) {
      const m = project(q), n = project(r);
      if (m*n > 0 || m === n) continue;
      const f = m/(m-n), point = [q[0]+f*(r[0]-q[0]),q[1]+f*(r[1]-q[1])], gap = dist(point,[x,y]);
      if (gap >= best) continue;
      best = gap;
      const h = at(path,Math.min(path.at(-1)[3],Math.max(path[0][3],s)))[2];
      p = [...point.map(round),round(h),s,k];
    }
    if (p && best > .1) points.push(p);
  }
  assert(points.length > 65 && points.every((p,i) => !i || dist(p,points[i-1]) < 3.4), id+' 鄰股不連續 '+tag);
  add(l,points);
}
for (const [id,first,pilot] of [['tymc-A-a',0,42961.2],['tymc-A-b',51781.7,8852.71]]) {
  stationTracks(id,pilot,170,170,[497405855,497405856]);
  // A1 的 2、3 股，前方與 1、4 股相接，轉到正線時不再重複加軌。
  for (const way of [198163706,170432840]) stationTracks(id,first,first ? 202 : 80,first ? 80 : 202,[way]);
}
for (const [id,center] of [['mrt-R-a',19600.8],['mrt-R-b',10073.6]]) {
  stationTracks(id,center,196,196,[50893522,131588134]);
}
for (const [id,center] of [['mrt-R_XBT-a',1.5],['mrt-R_XBT-b',1053]]) {
  stationTracks(id,center,156,156,[1246426445,51903983,33072375]);
  stationTracks(id,center,156,156,[131588139]);
}

// 新北投支線回北投。出新北投站經 194608284 換到對向那一股，進第 4 月台，跟去程同一股來回。
// 換過去的股道本來就在鄰股資料裡，改成本股，原本的本股改當鄰股。
function beitouFour() {
  const l = line('mrt-R_XBT-b'), { raw,d,t } = l, start = 176.2, end = 217.3, change = 847.6;
  const way = s => t.types[t.runs.find(r => r[0] <= s && r[1] >= s)[2]].way;
  if (way(500) === '24836068') return;
  assert.equal(way(500),'198456582');
  const old = { c:d.c, p:d.p, runs:t.runs }, last = old.p.at(-1)[3], side = d.parallel[0];
  const ramp = u => { const v = Math.max(0,Math.min(1,u)); return v*v*(3-2*v); };
  const shifted = (p, u = ramp((p[3]-start)/(end-start))) => {
    if (!u) return p;
    const q = at(side,p[3]);
    return [round(p[0]+(q[0]-p[0])*u),round(p[1]+(q[1]-p[1])*u),round(p[2]+(q[2]-p[2])*u),...p.slice(3)];
  };
  // 渡線只有 41 m，原本約 7 m 一點不夠彎，這一段補到 3 m。
  const dense = path => {
    const extra = [];
    for (let s=start-9; s<end+12; s+=3) if (path.every(p => Math.abs(p[3]-s) > 1.2)) extra.push([...at(path,s).map(round),round(s),path[0][4]]);
    return [...path,...extra].sort((a,b) => a[3]-b[3]).map(p => shifted(p));
  };
  const like = t.types[t.runs[0][2]], cross = t.types.push({ ...like, way:'194608284' }) - 1;
  const kind = w => { const k = t.types.findIndex(v => v.way === w); assert(k >= 0); return k; };
  const beside = [], first = round(start-2);
  for (let j=0, n=Math.ceil((last-first)/4); j<=n; j++) {
    const s = round(first+(last-first)*j/n), k = old.runs.find(r => r[0] <= s && r[1] >= s)[2];
    beside.push([...at(old.p,s).map(round),s,k]);
  }
  for (const p of raw) if (p[3] > start) { const q = shifted(p); [p[0],p[1],p[2]] = q; }
  d.c = dense(old.c); d.p = dense(old.p);
  const [a,b] = d.c.slice(-2), len = dist(a,b);
  d.ends[1] = [(a[0]-b[0])/-len,(a[1]-b[1])/-len].map(x => +x.toFixed(6));
  d.source = { n: raw.length, sum: raw.reduce((sum,[x,y,z,s]) => sum+(x+y+z+s),0) };
  t.runs = [[0,start,old.runs[0][2],0],[start,end,cross,0],[end,change,kind('24836068'),0],[change,last,kind('50893522'),0]];
  const near = side.filter(p => p[3] < end), join = [...at(side,end).map(round),end,kind('198456583')];
  for (const paths of [t.parallel,d.parallel]) paths[0] = [...near.map(p => [...p.slice(0,4),join[4]]),join];
  d.parallelSource[0] = t.parallel[0].length;
  add(l,beside);
}
beitouFour();

// 開到北投為止的區間車停第 3 月台。出奇岩站後從 131588134 往右分出，進站前經 131588126、318835845 轉到 265150566。
// 停車點以北沿同一股往前，過了道岔區慢慢靠回淡水方向的正線，車不會開到那裡。
function beitouArrival() {
  const l = line('mrt-R-a'), { raw,d,t } = l, stop = 19600.8, back = [stop+310,stop+430], wing = 30;
  if (d.stationRoute) return;
  const like = t.types[t.runs.find(r => r[0] <= stop && r[1] >= stop)[2]], index = d.parallel.findIndex(p => p[0][3] < stop-500 && p.at(-1)[3] > stop+900), far = d.parallel[index];
  const nodes = (id,reverse) => { const row = ways.get(id).map(p => tm2(...p)); return reverse ? row.reverse() : row; };
  const four = nodes('131588134'), link = nodes('131588126'), three = nodes('265150566',true);
  const parts = [['131588134',four.slice(0,7)],['131588126',link.slice(1)],['318835845',[three[0]]],['265150566',three.slice(1)]];
  const ref = [], ends = [];
  for (const [,row] of parts) { for (const [x,y] of row) ref.push([x,y,0,ref.length ? ref.at(-1)[3]+dist([x,y],ref.at(-1)) : 0]); ends.push(ref.length-1); }
  const fork = projected(raw,ref[0]), halt = projected(ref,at(d.c,stop));
  for (const p of ref) p[3] = round(p[3] <= halt ? fork+(stop-fork)*p[3]/halt : projected(raw,p));
  const [split,join,platform,north] = ends.map(i => ref[i][3]);
  // 3 股北端以後沿用既有的鄰股，它從 131588125 接到往市區的正線
  ref.push(...far.filter(p => p[3] > north+2 && p[3] <= back[1]));
  const ease = u => { const v = Math.max(0,Math.min(1,u)); return v*v*(3-2*v); };
  const gap = s => {
    if (s <= fork || s >= back[1]) return [0,0];
    const a = at(raw,s), b = at(ref,s), w = 1-ease((s-back[0])/(back[1]-back[0]));
    return [(b[0]-a[0])*w,(b[1]-a[1])*w];
  };
  const old = { p:d.p, c:d.c }, from = fork-wing, to = back[1], before = s => t.runs.find(r => r[0] <= s && r[1] >= s)[2];
  const merge = far.find(p => p[3] > north && t.types[p[4]].way === '131588139')[3];
  const marks = [[fork,'131588134'],[split,'131588126'],[join,'318835845'],[platform,'265150566'],[round(north),'131588125'],[merge,'131588139']];
  const runs = [...t.runs.filter(r => r[1] <= fork),[t.runs.find(r => r[0] < fork && r[1] > fork)[0],fork,before(fork-1),0],
    ...marks.map(([s,way],i) => [s,marks[i+1]?.[0] ?? back[0],type(t,way,like),0]),[back[0],t.runs.find(r => r[0] <= to && r[1] > to)[1],before(to),0],...t.runs.filter(r => r[0] > to)];
  const way = s => runs.find(r => r[0] <= s && r[1] > s)[2];
  const shifted = s => {
    let x = 0, y = 0;
    for (let i = -wing; i <= wing; i++) { const g = gap(s+i), w = (1+Math.cos(Math.PI*i/wing))/(2*wing); x += g[0]*w; y += g[1]*w; }
    const p = at(old.c,s);
    return [round(p[0]+x),round(p[1]+y),round(p[2]),round(s),way(s)];
  };
  const part = path => {
    const first = path.findIndex(p => p[3] > from), end = path.findIndex(p => p[3] >= to), lo = path[first-1][3], hi = path[end][3], n = Math.round((hi-lo)/7.5);
    return { first, end, points:Array.from({ length:n-1 },(_,i) => shifted(lo+(hi-lo)*(i+1)/n)) };
  };
  const main = [], n = Math.ceil((to+20-from)/3);
  for (let i = 0; i <= n; i++) { const s = round(from+(to+20-from)*i/n), [x,y,z] = at(old.c,s); main.push([round(x),round(y),round(z),s,before(s)]); }
  const inner = d.parallel.find(p => p[0][3] < stop-200 && p.at(-1)[3] < stop+300 && p.some(q => Math.abs(q[3]-stop) < 3 && t.types[q[4]].way === '131588139'));
  const count = d.parallel.length;
  d.stationRoute = { when:'beitouEnd', p:part(old.p), c:part(old.c), runs,
    tracks:{ [index]:far.filter(p => p[3] < join+4), [count]:main, [count+1]:far.filter(p => p[3] > inner.at(-1)[3]-4) } };
  console.log('北投終到',{fork,split,join,platform,north,merge,halt});
}
beitouArrival();

// 紅樹林站。官方時刻表寫明 1 月台往崁頂、2 月台往淡水漁人碼頭，藍海線改從 2 月台出發，經 658152869 接回往外的正線。
// 原本站內這 102 m 只有從第一個里程往回直線延伸，兩股的真實線形取自綠山線同一段。
function hongshulinTwo() {
  const l = line('ntdlrt-VB-a'), green = line('ntdlrt-V-a'), { raw,d,t } = l, first = -102.14, start = -34.9, end = 0;
  const way = s => t.types[t.runs.find(r => r[0] <= s && r[1] >= s)[2]].way;
  if (d.c[0][3] < 0) return assert.equal(way(-75.7),'605457779');
  assert(green.d.c[0][3] <= first+.01 && dist(at(green.d.c,1),at(d.c,1)) < .02);
  const one = green.d.c, two = green.d.parallel[0], lo = start-5, hi = end+5, ease = .16, top = 1/(1-ease);
  // 起迄與漸變要跟 crossovers.js 剪式另一臂的 ramp() 相同，兩臂才會在岔尖接上。
  const ramp = s => {
    const u = Math.max(0,Math.min(1,(s-lo)/(hi-lo))), half = v => top*(v < ease ? v*v/2/ease : v-ease/2);
    return u <= .5 ? half(u) : 1-half(1-u);
  };
  const own = s => { const a = at(two,s), b = at(one,s), u = ramp(s); return [0,1].map(k => round(a[k]+(b[k]-a[k])*u)).concat(round(b[2])); };
  const front = [];
  for (let s=first; s<hi; s+=s < lo-6 ? 6 : 2.5) front.push([...own(s),round(s),1]);
  const z = d.c[0][2];
  assert(Math.abs(front[0][2]-z) < .02);
  for (const p of raw) if (p[3] < hi) { const q = own(p[3]); [p[0],p[1]] = q; }
  d.c = [...front,...d.c.filter(p => p[3] > hi+1)];
  d.p = [...front,...d.p.filter(p => p[3] > hi+1)];
  const [a,b] = d.c, len = dist(a,b);
  d.ends[0] = [(b[0]-a[0])/len,(b[1]-a[1])/len].map(x => +x.toFixed(6));
  d.source = { n: raw.length, sum: raw.reduce((sum,[x,y,h,s]) => sum+(x+y+h+s),0) };
  const like = t.types[t.runs[0][2]], kind = w => { const k = t.types.findIndex(v => v.way === w); return k >= 0 ? k : t.types.push({ ...like, way:w }) - 1; };
  t.runs.unshift([first,start,kind('605457779'),0],[start,end,kind('658152869'),0]);
  const inbound = kind('658152872'), stop1 = kind('370685167'), out = kind('658195688'), rows = [];
  for (const paths of [t.parallel,d.parallel]) {
    const near = [];
    for (let s=lo; s<0; s+=5) near.push([...at(two,s).map(round),round(s),inbound]);
    paths[0] = [...near,...paths[0].filter(p => p[3] > 0)];
  }
  d.parallelSource[0] = t.parallel[0].length;
  for (let s=first; s<hi; s+=4) rows.push([...at(one,s).map(round),round(s),s < start ? stop1 : out]);
  rows.push([...own(hi),hi,out]);
  add(l,rows);
}
hongshulinTwo();

// 台北車站。直達車使用北側島台，普通車使用南側島台。發車、到站各保留
// 一條既有交叉進路，另一班型從另一島內側直接進出，兩條正線在交叉渡線外接回。
function airportTerminal(id) {
  const l = line(id), {d,t} = l, out = id.endsWith('a'), center = out ? 0 : 51781.7;
  const way = out ? '170432840' : '198163706', opposite = out ? '198163706' : '170432840';
  const fork = out ? 307.99 : 51477.95, sign = out ? 1 : -1, s0 = center + sign * 374;
  const outside = (s, margin=0) => sign * (s-s0) > margin;
  const original = d.c, k = t.types.findIndex(v => v.way === way);
  const raw = ways.get(way).slice(0,20).map(p => tm2(...p)), forkPoint = at(original,fork);
  // 以站心的法向投影為起點、剪式渡線外端的共接點為終點。
  const m = [0];
  for(let j=1; j<raw.length; j++) m.push(m.at(-1)+dist(raw[j],raw[j-1]));
  const ref = raw.map(([x,y],j)=>[x,y,0,m[j]]);
  const start = projected(ref,at(original,center)), end = projected(ref,forkPoint);
  const limit = p => Math.max(original[0][3],Math.min(original.at(-1)[3],p));
  function point(s) {
    const [x,y,z] = at(original,s), t = Math.max(0,Math.min(1,sign*(s-fork)/65));
    if (t === 1) return [x,y,z,s,2];
    let E=0,N=0;
    for(let j=-20;j<=20;j++) {
      const q = at(ref,start+(s+j-center)*(end-start)/(fork-center)), f=(1+Math.cos(Math.PI*j/20))/40;
      E+=q[0]*f; N+=q[1]*f;
    }
    const u = t*t*(3-2*t);
    return [round(E+(x-E)*u),round(N+(y-N)*u),round(z),s,2];
  }
  const turn = [];
  for (let delta=0;delta<=374;delta+=2) turn.push(point(round(center+sign*delta)));
  if (!out) { turn.reverse(); turn.at(-1)[3]=original.at(-1)[3]; }
  const join = (p,q) => out ? [...q,...p.filter(r=>outside(r[3],.8))] : [...p.filter(r=>outside(r[3],.8)),...q];
  const route = join(original,turn);
  // 站內其餘三股依新中心線的橫斷面取樣。外股到與正線相接即止。
  function neighbor(w) {
    const ref = ways.get(w).slice(0,20).map(p=>tm2(...p)), i = t.types.findIndex(v=>v.way === w), row=[];
    assert(i>=0);
    for(let m=-80;m<=374;m+=2) {
      const s=round(center+sign*m), here=at(route,s), a=at(route,s-.5), b=at(route,s+.5);
      const dot=p=>(p[0]-here[0])*(b[0]-a[0])+(p[1]-here[1])*(b[1]-a[1]);
      for(let j=1;j<ref.length;j++) {
        const p=ref[j-1],q=ref[j],u=dot(p),v=dot(q);
        if(u*v>0||u===v) continue;
        const f=u/(u-v),x=p[0]+f*(q[0]-p[0]),y=p[1]+f*(q[1]-p[1]);
        row.push([round(x),round(y),round(at(original,limit(s))[2]),s,i]);
        break;
      }
    }
    if (!out) row.reverse();
    assert(row.length>120 && row.every((p,i)=>!i||dist(p,row[i-1])<3.4));
    return row;
  }
  const index = out ? 1 : 9, other = neighbor(opposite);
  assert(d.parallel.length === 18 && d.stationRoute.index < 16);
  const run = out ? d.stationRoute.runs : t.runs;
  const runs = out ? [[0,run[3][1],k,0],...run.slice(4)] : [...run.slice(0,-4),[run.at(-4)[0],t.runs.at(-1)[1],k,0]];
  assert.equal(t.types[(out ? run[3] : run.at(-4))[2]].way,way);
  const tracks = { [index]:other, [out?0:10]:neighbor('619251069'), [out?16:11]:neighbor('619251068') };
  // 第 17、18 列原先是從外股往內看的兩條正線，換向後分別改作外股或省去。
  d.terminalRoute = { express:out, s0, turn, runs, index, tracks, keep:out?17:16 };
}
airportTerminal('tymc-A-a');
airportTerminal('tymc-A-b');

let n = 0;
for (const { file,data,src,i } of files) {
  const next = src.slice(0,i) + JSON.stringify(data) + ';\n';
  if (next === src || JSON.stringify(data) === JSON.stringify(JSON.parse(src.slice(i,-2)))) continue;
  n++;
  if (write) fs.writeFileSync(file,next);
}
console.log('捷運進路' + (write ? '已更新 ' : '待更新 ') + n + ' 檔');
if (n && !write) process.exitCode = 1;
