import {turntableApproach,branchRails} from './neiwan-yard.mjs';
// 站間兩端各自投影。調車場最外側超過 70 m，不能用月台附近的寬度裁掉。
import {hasSidings,northSidings} from './north-sidings.mjs';
import { yards, former } from './north-data.mjs';
export function northYard(t,prior) {
  turntableApproach(t);
  t.hasNorthSidings=hasSidings(t);
  const result = [];
  for (const [end,station] of [t.a,t.b].entries()) {
    const lines = yards[t.id+'/'+station.code];
    if (!lines) continue;
    const home = end*t.length;
    for (const [way,stop,points] of lines) {
      const path = points.map(([s,...rest])=>[home+s,...rest]);
      result.push(Object.assign(path,{way,stop,end,yard:station.code}));
    }
  }
  if (!result.length) return prior;
  // 原先依 70 m 寬度切出的線段保留相同圖徵編號，改用完整折線。
  const covered = new Set(result.map(r=>r.end+'/'+r.way));
  return prior.filter(p=>!covered.has(p.end+'/'+p.way)).concat(result);
}

export function alignNorth(t,lines) {
  lines=branchRails(t,northSidings(t,lines));
  // 新竹南下到站與離站採同一股道端點。車包的原線只畫到車庫前。
  if (t.id==='tra-west-north-a' && t.i===31) return lines.map(p=>{
    if (p.at(-1)[0]===1400 && p.at(-1)[1]===-32.8304)
      return [...p.slice(0,-1),[t.length+24,-33.0343]];
    if (p.at(-1)[0]===1428 && p.at(-1)[1]===-33.8839)
      return [...p.slice(0,-1),[t.length+52,-33.9935]];
    return p;
  });
  // 富岡北上。舊側線在站心穿過第二月台，兩側已由 377084480、377084481 覆蓋。
  // 留下接續 194–196 m 的短段，貨場線由 7557634694 號岔接出。
  if (t.id==='tra-west-north-b' && t.i===11) return lines.map(p=>
    p[0][0]===-180 && p[0][1]===18.67 && p.at(-1)[0]===222 && p.at(-1)[1]===10.1
      ? [[194,14.33,.15],[196,14.12,.1]] : p);
  if (t.id==='tra-coast-b' && t.i===16) {
    // 竹南海線北上 1075246772 的鄰軌實際畫至 4412 m，查詢多回傳 0.94 m，會把接續段誤認為已繪。
    const m=4412, st=t.style, near=st.neighbors, f=st.crossSection(m);
    const rail=near(m,f).find(q=>+q.type.way===1075246772);
    const path=lines.find(v=>v[0][0]===4412 && v[0][1]===7.09 && v.at(-1)[0]===4772);
    if (!rail || !path) return lines;
    st.neighbors=(s,h)=>{
      const list=near(s,h);
      if (s>m+1e-7) return list.filter(q=>q.path!==rail.path);
      if (s<m-1e-7) return list;
      return list.map(q=>q.path===rail.path ?
        {...q,cs:f.cs,sn:f.sn,x:f.x+rail.delta*f.cs,z:f.z-rail.delta*f.sn} : q);
    };
    return lines.map(p=>p===path?[[m,rail.delta,rail.y-f.y],...p.slice(1)]:p);
  }
  const segments = former[t.id+'/'+t.i];
  if (!segments) return lines;
  return lines.filter(p=>!segments.some(([a,b,c,d])=>
    p[0][0]===a && p[0][1]===b && p.at(-1)[0]===c && p.at(-1)[1]===d));
}

// 南樹林北上車包內另有同一組舊入場線，先替換再計算 old 分界。
// 新線從 849808698 岔出經 573397156 接 1576463672，後者接 573397112、573397131。
export function northOriginal(t,lines) {
  if (t.id!=='tra-west-north-b') return lines;
  const segments = t.i===20 ? [[1360,-6.413,2116,-9.2347],[1376,-5.9152,2116,-4.5909]]
    : t.i===21 ? [[-180,-9.5081,272,-9.2341],[-180,-5.4799,350,-4.5008]] : [];
  return lines.filter(p=>!segments.some(([a,b,c,d])=>
    p[0][0]===a && p[0][1]===b && p.at(-1)[0]===c && p.at(-1)[1]===d));
}
