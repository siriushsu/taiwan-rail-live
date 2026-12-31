import {centralPosts} from './central-yard.mjs';
// 站內有影像、配線或兩端接點可核的補線。來源 © OpenStreetMap contributors (ODbL)。
// 里程為距站心公尺，橫距向行車右方為正。第三欄是接回車包原線時的相對軌頂高差。
// 七堵、追分兩端直接取前後場景已有的斷頭位置。進站和出站各自以實際站間里程投影。
const gaps = {
  // 七堵 395582818、395582866。四座島台中間兩股在南下場景漏了一段，北上已有。
  'tra-west-north-a/2': [
    [[-78.5,26.59],[-36,26.84],[0,27.05],[58,26.96],[118,26.71],[167.2,26.66]],
    [[-78.5,31.09],[-36,31.4],[0,31.65],[58,31.57],[118,31.32],[169.1,31.72]],
  ],
  'tra-west-north-a/3': [
    [[-78.1,26.59],[-36,26.84],[0,27.05],[58,26.96],[118,26.71],[165.6,26.66]],
    [[-78.1,31.09],[-36,31.4],[0,31.65],[58,31.57],[118,31.32],[169.5,31.72]],
  ],
  // 追分，海線北上看第一月台外側的成追線 773909570 及相鄰場線 337350418。
  'tra-coast-b/0': [
    [[-96.25,27.93,.65],[-46,28.08,.57],[0,28.21,.43],[28,28.46,.31],[57.75,28.85,.2]],
    [[-96.25,31.53,.9],[-46,31.33,.7],[0,31.15,.48],[28,31.38,.29],[55.75,31.78,.15]],
  ],
  'tra-coast-b/1': [
    [[-96,28.5,.7],[-46,28.28,.58],[0,28.21,.43],[28,28.46,.31],[58,28.85,.2]],
    [[-96,31.53,.9],[-46,31.33,.7],[0,31.15,.48],[28,31.38,.29],[56,31.78,.15]],
  ],
  // 成追線發車端 337350416 的原側線畫到 -2 m，鄰軌由 0 m 起。
  'tra-chengzhui-a/0': [[[-2,3.87],[0,3.8832]]],
};
// 水里。既有行車線沿離站房較遠的 B 側。用更新後的 1558905218 為基準，
// 527099806 在 1918480800、13968082900 合流，1558905220 在 14181251215、14181251235 合流。
// 站內橫距取兩股相對距離，靠站房的一股往外順接，保留原本島台的兩側淨空。
const shuili = [
  [[-139.56,0],[-115,-1.86],[-91.8,-2.96],[-67.1,-4.78],[-49,-7.61],[-35,-9.29],[-22,-9.5],[0,-9.61],[22,-9.6],[70.5,-9.51],[88,-9.29],[105,-6.96],[126,-4.31],[158.7,-2.36],[192.23,0]],
  [[-117.84,0],[-99.47,1.6],[-83.48,2.71],[-67.79,3.3],[0,4.55],[58,5.05],[112.38,4.95],[161.51,0]],
];

// 汐科為同一座高架站。沿線取到的地面高程差最多 3.78 m，會把西正線排除，
// 七堵同一排島式月台的兩側也有超過 2 m 的模型高差。月台區依本股軌頂拉平，站外逐漸回到原高度。
// 僅校正相對高度，本車軌跡、停點與里程均照舊。
const xikeWays = new Set([194089096,194089092,194492532,395582819]);
const qiduWays = new Set([194095477,194095468,395582822,395582846,395582858,194095489]);
function levelStation(lines) {
  const {style} = this, near = style.neighbors;
  const xike = this.a.code === '0970' || this.b.code === '0970';
  const at = this.a.code === (xike?'0970':'0930') ? 0 : this.length;
  const ways = xike ? xikeWays : qiduWays;
  const scale = s => {
    const u = Math.min(1,Math.max(0,(Math.abs(s-at)-205)/205));
    return u*u*(3-2*u);
  };
  // 南下西正線在出站場景 0 m 接頭。軌頂端點原本各差 5.45、9.33 mm，
  // 令進站鄰股的末端與出站折線共用同一個斷面。
  const seam = this.id === 'tra-west-north-a' && this.i === 7;
  const end = seam && near(0,style.crossSection(0)).find(q=>+q.type.way===194089096);
  style.neighbors = (s,h) => {
    const adjacent = near(s,h), k = scale(s);
    if (k === 1) return adjacent;
    const f = h ?? style.crossSection(s);
    return adjacent.map(q => {
      if (!ways.has(+q.type.way)) return q;
      const y = f.y + (q.y-f.y)*k;
      if (s===0 && end && q.path===end.path) {
        return {...q, y, sn:f.sn, cs:f.cs, x:f.x+q.delta*f.cs, z:f.z-q.delta*f.sn};
      }
      return {...q,y};
    });
  };
  return lines.map(path => path.map(point => {
    const [s,d,h] = point;
    if (end && s===0 && Math.abs(d-end.delta)<.01) return [s,end.delta,0];
    return h && scale(s)<1 ? [s,d,h*scale(s)] : point;
  }));
}

// 兩段接頭同樣在出站 0 m 由場內折線轉入平行股。成功 337350423、北新竹 141030694。
// 共用橫距還不夠，兩條軌頂端面的切線也要一致。只調整接縫上的那一個斷面。
function joinParallel(lines) {
  const way = this.a.code === '3350' ? 337350423 : 141030694;
  const {style} = this, near = style.neighbors, f = style.crossSection(0);
  const end = near(0,f).find(q => +q.type.way === way);
  if (!end) return lines;
  const at = end.delta+(this.stationOffset?.(0)??0);   // 場線存原車包橫距，本線換股後要加回改股量
  const path = lines.find(line => line.at(-1)[0] === 0 && Math.abs(line.at(-1)[1]-at)<.01);
  if (!path) return lines;
  style.neighbors = (s,h) => {
    const adjacent = near(s,h);
    if (s!==0) return adjacent;
    const a = h ?? f;
    return adjacent.map(q => q.path === end.path
      ? {...q, sn:a.sn, cs:a.cs, x:a.x+q.delta*a.cs, z:a.z-q.delta*a.sn, y:a.y} : q);
  };
  return lines.map(line => line===path ? [...line.slice(0,-1),[0,at]] : line);
}

// 二水出發、彰化海線抵達。鄰股以兩公尺一段繪製，和場內折線要共用同一端面。
// 彰化的鄰股只定義到站心，但站心位於兩個完整端面之間，延伸至下一斷面，接上場內股道。
function alignCentralSeam(lines) {
  const arrival=this.id==='tra-coast-a', m=arrival?this.length:0, way=arrival?198649668:628285542;
  const st=this.style, near=st.neighbors, f=st.crossSection(m);
  const rail=near(m,f).find(q=>+q.type.way===way);
  if (!rail) return lines;
  const path=arrival ? lines.find(v=>Math.abs(v[0][0]-m+.83)<.01 && Math.abs(v[0][1]-rail.delta)<.01)
    : this.surfaceRails.find(v=>v.way===way);
  if (!path) return lines;
  const point=arrival?path[1]:[0,rail.delta,rail.y-f.y];
  const [s1,d,h1]=point;
  st.neighbors=(s,h)=>{
    const adjacent=near(s,h);
    if (Math.abs(s-s1)>1e-7) return adjacent;
    const p=arrival?st.crossSection(s):f;
    const tip={...rail,s,cs:p.cs,sn:p.sn,x:p.x+d*p.cs,y:p.y+h1,z:p.z-d*p.sn,delta:d};
    return arrival ? adjacent.concat(tip) : adjacent.map(q=>q.path===rail.path?tip:q);
  };
  if (arrival) return lines.map(v=>v===path?path.slice(1):v);
  path[path.length-1]=point;
  return lines;
}

// 白沙屯南下，747411530 站心節點 8418122756。原本短折線端點與長股相差
// 1.2 至 1.8 mm，裁除重疊處後在接縫少了半條軌頂。共用同一個實際節點。
function baishatun(lines) {
  const at = this.a.code === '2150' ? 0 : this.length;
  const tip = lines.find(p=>Math.abs(p.at(-1)[0]-at)<.01 && Math.abs(p.at(-1)[1]-9.66)<.01)?.at(-1);
  if (!tip) return lines;
  return lines.map(line => {
    const i = line.findIndex(([s,d])=>s>at && s<=at+3 && Math.abs(d-tip[1])<.01);
    if (i<1 || line[i-1][0]>=at) return line;
    return [...line.slice(0,i),tip,...line.slice(i)];
  });
}

export function surfaceRails(t) {
  const at = code => t.a?.code === code ? 0 : t.b?.code === code ? t.length : null;
  if (t.id.startsWith('tra-west-north-') && (at('0970') !== null || at('0930') !== null)) t.alignSurface = levelStation;
  if (t.i===0 && ((t.id==='tra-chengzhui-b' && t.a.code==='3350') ||
      (t.id==='tra-neiwan-a' && t.a.code==='1190'))) t.alignSurface = joinParallel;
  if ((t.id==='tra-jiji-a' && t.a.code==='3430') ||
      (t.id==='tra-coast-a' && t.b.code==='3360')) t.alignSurface = alignCentralSeam;
  if (at('2150') !== null && t.id==='tra-coast-a') t.alignSurface = baishatun;
  if (['2200','2220','2260','3180','3350','3410','3430','3450','3470','3480'].some(code=>at(code)!==null)) {
    t.hasCentralPosts=true;
    const align=t.alignSurface;
    t.alignSurface=function(lines) {
      const resolved=align ? align.call(this,lines) : lines;
      this.centralPosts=centralPosts(this,resolved);
      return resolved;
    };
  }
  const water = at('3435');
  if (water !== null && t.id.startsWith('tra-jiji-')) {
    const sign = t.id.endsWith('-a') ? 1 : -1;
    return shuili.map(line => line.map(([s,d])=>[water + sign*s,sign*d]).sort((a,b)=>a[0]-b[0]));
  }
  const parts = gaps[t.id+'/'+t.i];
  if (!parts) return [];
  const origin = at(t.id.startsWith('tra-west-') ? '0930' : '2260');
  return origin === null ? [] : parts.map(line => line.map(([s,...rest])=>[origin+s,...rest]));
}
