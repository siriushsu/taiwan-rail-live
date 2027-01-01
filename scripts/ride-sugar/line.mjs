// 糖鐵列車視角的路線資料：折線、實體股道與站點。用法：node scripts/ride-sugar/line.mjs <工作夾>
// 工作夾要有 tsc-ways.json（開放街圖股道，含站點插入）與 tiles/（這一帶的地景圖磚，取軌面高）。
// 寫出 <工作夾>/{lines,physical}/<路線>.js 與 catalog.js，格式跟列車視角其他路線相同。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

export const LINES = {
  // 站間秒數照地圖班表：官方只公布整點發車與來回約 35 分鐘
  'tsc-xihu': { line:'溪湖線', color:'#B07A2E', stations:[['溪湖','XH1'], ['草埔','XH2']], duration:[900],
    ways:['9000000001','1521591426','1521591427','25488903','1289052580','1289052579','1289052565','1469213558'] },
  // 官網：單程 1.5 公里、約 10 分鐘
  'tsc-qiaotou': { line:'橋頭線', color:'#B07A2E', stations:[['花卉中心','QT1'], ['捷運橋頭糖廠','QT2']], duration:[600], ways:['41389875'], reverse:true,
    beside:['tra-west-south-a', 'tra-west-south-b'] },   // 後段跟台鐵縱貫線併行
  // 單程約 20 分鐘。站場裡同一條股道繞成圈或連出好幾條側線，只取列車走的那一段：[股道, 起節點, 迄節點]
  'tsc-wushulin': { line:'烏樹林線', color:'#B07A2E', stations:[['烏樹林','WS1'], ['新頂埤','WS2']], duration:[1200],
    ways:[['151002559', '10687392408:12183049817:1', '1638543883'], ['532967414', '1638543883', '2125880180'], ['532967413', '2125880180', '1638543992'], '267615661'] },
  'tsc-xinying': { line:'新營線', color:'#B07A2E', stations:[['新營','XY1'], ['中興','XY2'], ['火燒店','XY3']], duration:[600, 1080],
    ways:['1465649417', '1465997516', '1465997534', '1465997517', '561210978', '1342599885', '1465997519', '1465997532', '1465997533', '349145458', '1465997520',
      '1345397130', '201216212', '102716504', '1133675745', '1133675746', '1133675747', '1466367364'],
    beside:['tra-west-south-a', 'tra-west-south-b'], reach:90 },   // 新營站隔著空地看得到台鐵縱貫線
  // 只到故宮南院：往高鐵站的那一段停駛中，軌道看得到，不能坐也不能開。官網：單程 15 分鐘
  'tsc-suantou': { line:'蒜頭線', color:'#B07A2E', stations:[['蒜頭','ST1'], ['故宮南院','ST2']], duration:[900],
    ways:['1493548400', '1493550798', '1493550797', '564171770', '1492121271', '1308726730'] },
  // 運蔗線，不載客，台糖沒有公布時刻：站點是糖廠、舊旗站與五座裝車場，秒數照限速 19 推估，只用來排頁面上的行程
  'tsc-huwei': { line:'虎尾線', color:'#B07A2E', stations:[['虎尾糖廠','HW1'], ['北溪厝','HW2'], ['九號裝車場','HW3'], ['十號裝車場','HW4'], ['十一號裝車場','HW5'], ['十二號裝車場','HW6'], ['十三號裝車場','HW7']],
    duration:[660, 1100, 530, 370, 440, 500],
    ways:['574929661', '32602597', '871805094', '871805093', '337588404', '1172494983', '1172494982', '1172494981', '1172494980', '48288771', '48288743', '48288738'] },
};
const SOURCE = '台糖公布的站名與時刻，© OpenStreetMap contributors (ODbL) 實體股道。高程取地形平滑後的地表，為推估。';

export function tm2([lon, lat]) {
  const a = 6378137, f = 1/298.257222101, e = f*(2-f), r = Math.PI/180, p = lat*r;
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), T = t*t, C = e*c*c/(1-e);
  const A = (lon-121)*r*c, n = a/Math.sqrt(1-e*s*s);
  const M = a*((1-e/4-3*e**2/64-5*e**3/256)*p - (3*e/8+3*e**2/32+45*e**3/1024)*Math.sin(2*p)
    + (15*e**2/256+45*e**3/1024)*Math.sin(4*p) - 35*e**3/3072*Math.sin(6*p));
  return [250000+0.9999*n*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*e/(1-e))*A**5/120),
    0.9999*(M+n*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*e/(1-e))*A**6/720))];
}
// 併行的台鐵股道：直接用台鐵列車視角那一份座標與軌面高，兩邊看到的位置才一樣。里程換算成投影到本線的位置
const RIDE = path.join(import.meta.dirname, '../../ride/tra/runtime');
function beside(id, p, types, reach = 60) {
  const w = {}, load = kind => new Function('window', fs.readFileSync(path.join(RIDE, kind, id+'.js'), 'utf8'))(w);
  load('lines'); load('physical');
  const { runs, types:kinds } = w.railPhysical, rows = [];
  const local = ([x, y]) => {
    let best = { d:Infinity };
    for (let i = 1; i < p.length; i++) {
      const a = p[i-1], b = p[i], L = gap(a, b) || 1, t = ((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/L**2;
      const u = Math.max(i > 1 ? 0 : -Infinity, Math.min(i < p.length-1 ? 1 : Infinity, t)), d = Math.hypot(x-a[0]-u*(b[0]-a[0]), y-a[1]-u*(b[1]-a[1]));
      if (d < best.d) best = { d, s:a[3]+u*(b[3]-a[3]) };
    }
    return best;
  };
  const end = p.at(-1)[3], line = w.railPath;
  for (let i = 1; i < line.length; i++) {
    const a = line[i-1], b = line[i], n = Math.max(1, Math.ceil(gap(a, b)/20));
    for (let k = 0; k < n; k++) {
      const q = [0, 1, 2, 3].map(j => a[j]+k/n*(b[j]-a[j])), at = local(q);
      if (at.d > reach || at.s < -500 || at.s > end+700) continue;
      const kind = kinds[runs.find(r => q[3] >= r[0] && q[3] <= r[1])[2]];
      let type = types.findIndex(t => t.way === kind.way);
      if (type < 0) type = types.push(kind)-1;
      rows.push([cm(q[0]), cm(q[1]), cm(q[2]), cm(at.s), type]);
    }
  }
  return rows.sort((a, b) => a[3]-b[3]).filter((q, i, all) => !i || q[3]-all[i-1][3] > 1);
}
const cm = x => Math.round(100*x)/100, gap = (p, q) => Math.hypot(q[0]-p[0], q[1]-p[1]);

// 圖磚裡的軌面高：[東, 北, 高] 點列，依股道編號
export function heights(dir) {
  const rows = new Map();
  for (const id of fs.readdirSync(dir)) {
    const m = /^E(\d+)_N(\d+)$/.exec(id), file = path.join(dir, id, 'rails.json');
    if (!m || !fs.existsSync(file)) continue;
    for (const { way, p } of JSON.parse(fs.readFileSync(file, 'utf8')).tracks) {
      const list = rows.get(way) ?? rows.set(way, []).get(way);
      for (let i = 0; i < p.length; i += 4) list.push([p[i]+1280*m[1], p[i+1]+1280*m[2], p[i+2]]);
    }
  }
  return (way, x, y) => {
    const near = [way].flat().flatMap(w => rows.get(w) ?? []).map(q => [Math.hypot(q[0]-x, q[1]-y), q[2]]).sort((a, b) => a[0]-b[0]).slice(0, 2);
    assert(near[0][0] < 40, `股道 ${way} 沒有軌面高`);
    const [[a, h], [b, k]] = near;
    return a < .01 ? h : (h/a+k/b)/(1/a+1/b);
  };
}

function build(root) {
  const { ways, stops } = JSON.parse(fs.readFileSync(path.join(root, 'tsc-ways.json'), 'utf8'));
  const byId = new Map(ways.map(w => [w.id, w])), height = heights(path.join(root, 'tiles')), catalog = [];
  for (const [id, line] of Object.entries(LINES)) {
    // 整條串成一列，相接的地方節點要相同
    const chain = [];
    for (const row of line.ways) {
      const [w, head, tail] = [row].flat(), way = byId.get(w);
      let at = way.coordinates.map((p, i) => ({ node:way.nodes[i], xy:tm2(p), way:w }));
      if (head) {
        const [i, j] = [head, tail].map(n => way.nodes.indexOf(n));
        assert(i >= 0 && j >= 0 && i !== j, `${id} 股道 ${w} 沒有這兩個節點`);
        at = i < j ? at.slice(i, j+1) : at.slice(j, i+1).reverse();
      }
      if (!chain.length) { if (!head && (line.reverse || line.ways.length > 1 && byId.get([line.ways[1]].flat()[0]).nodes.includes(at[0].node))) at.reverse(); }
      else {
        if (chain.at(-1).node !== at[0].node) at.reverse();
        assert.equal(chain.at(-1).node, at[0].node, `${id} 股道 ${w} 接不上`);
        at.shift();
      }
      chain.push(...at);
    }
    let s = 0;
    chain.forEach((q, i) => { q.s = i ? s += gap(chain[i-1].xy, q.xy) : 0; });
    const marks = line.stations.map(([name]) => {
      const { inserts:[{ way, lonLat }] } = stops.find(o => o.station === name), xy = tm2(lonLat);
      let best = { d:Infinity };
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i-1], b = chain[i], L = b.s-a.s || 1;
        const t = Math.min(1, Math.max(0, ((xy[0]-a.xy[0])*(b.xy[0]-a.xy[0])+(xy[1]-a.xy[1])*(b.xy[1]-a.xy[1]))/L**2));
        const p = [a.xy[0]+t*(b.xy[0]-a.xy[0]), a.xy[1]+t*(b.xy[1]-a.xy[1])], d = gap(p, xy);
        if (d < best.d) best = { d, i, s:a.s+t*L, xy:p, way:b.way };
      }
      assert(best.d < 1, `${name} 離股道 ${best.d} m`);
      return best;
    });
    assert(marks.every((m, i) => !i || m.s > marks[i-1].s), '站序與股道方向相反');
    const from = marks[0], to = marks.at(-1);
    for (const dir of ['a', 'b']) {
      let row = [{ ...from }, ...chain.filter(q => q.s > from.s+.05 && q.s < to.s-.05 && !marks.some(m => Math.abs(m.s-q.s) < .05)), ...marks.slice(1)]
        .sort((a, b) => a.s-b.s).map(q => ({ xy:q.xy, way:q.way, s:q.s-from.s }));
      const total = to.s-from.s, at = marks.map(m => m.s-from.s);
      if (dir === 'b') row = row.reverse().map((q, i, all) => ({ xy:q.xy, s:total-q.s, way:i ? all[i-1].way : q.way }));
      const p = [[...row[0].xy, height(row[0].way, ...row[0].xy), 0]], runs = [], types = [];
      for (let i = 1; i < row.length; i++) {
        const a = row[i-1], b = row[i], n = Math.ceil(gap(a.xy, b.xy)/20);
        for (let k = 1; k <= n; k++) {
          const x = a.xy[0]+k/n*(b.xy[0]-a.xy[0]), y = a.xy[1]+k/n*(b.xy[1]-a.xy[1]);
          p.push([x, y, height(b.way, x, y), a.s+k/n*(b.s-a.s)]);
        }
        let type = types.findIndex(t => t.way === b.way);
        if (type < 0) type = types.push({ way:b.way, gauge:762, power:'no', voltage:null, kind:+(byId.get(b.way).tags?.bridge === 'yes'), layer:null, service:null, usage:'tourism', frequency:null })-1;
        if (runs.at(-1)?.[2] === type) runs.at(-1)[1] = cm(b.s); else runs.push([cm(a.s), cm(b.s), type, 1]);
      }
      // 地形取樣有公寸級的階，沿線平滑成 60 m 的坡
      const z = p.map(q => { let sum = 0, w = 0; for (const r of p) { const k = Math.exp(-(((r[3]-q[3])/30)**2)); sum += k*r[2]; w += k; } return sum/w; });
      const parallel = (line.beside ?? []).map(b => beside(b, p, types, line.reach));
      const name = `${id}-${dir}`, order = dir === 'a' ? line.stations : line.stations.toReversed(), sec = dir === 'a' ? line.duration : line.duration.toReversed();
      const where = dir === 'a' ? at : at.map(v => total-v).reverse();
      fs.writeFileSync(path.join(root, 'lines', name+'.js'), 'window.railPath='+JSON.stringify(p.map(([x, y, , s], i) => [cm(x), cm(y), cm(z[i]), cm(s), 0]))+';\n');
      fs.writeFileSync(path.join(root, 'physical', name+'.js'), 'window.railPhysical='+JSON.stringify({ id:name, other:`${id}-${dir === 'a' ? 'b' : 'a'}`, types, runs, parallel, startPass:0 })+';\n');
      catalog.push({ id:name, system:'台糖五分車', line:line.line, color:line.color, source:SOURCE,
        stations:order.map(([n, code], i) => ({ name:n, code, s:cm(where[i]), ...(i < sec.length ? { duration:sec[i] } : {}) })) });
      console.log(name, p.length, '點', total.toFixed(1), 'm 軌面', Math.min(...z).toFixed(2), '～', Math.max(...z).toFixed(2));
    }
  }
  fs.writeFileSync(path.join(root, 'catalog.js'), 'window.catalog='+JSON.stringify(catalog)+';\n');
}
if (import.meta.filename === process.argv[1]) build(process.argv[2]);
