// 兩向兩模式查驗側線。環狀線分進站與離站，機場捷運分普通車與直達車。
import assert from 'node:assert/strict';
import {open, journey, trio, data, put, vehiclesForLine} from './check_drive_platforms.mjs';
import {vertices} from './lib/ride_rail_vertices.mjs';
const pairs = [
  ['mrt-BR','BR12','BR13',502829429],
  ['mrt-R','R10','R11',1226066664],
  ['krtc-C','C23',null,1102559189],
  ['krtc-C','C32',null,894570520],
  ['tymc-A','A1',null,748971523]
];
for (const [line,code,next,way] of pairs) for (const dir of ['a','b']) {
  const id=line+'-'+dir, route=data(id), last=route.legs.length-1, k=route.stations.findIndex(s=>s.code===code);
  const cars=line==='tymc-A'?vehiclesForLine(id).filter(x=>/^airport(local|express)$/.test(x.id)):[trio(id)[0].v];
  const legs=[k-1,k].filter(i=>i>=0&&i<=last&&(!next||[route.stations[i].code,route.stations[i+1].code].includes(next)));
  assert(legs.length>0 && cars.length>0);
  for (const v of cars) for (const mode of ['ride','drive']) {
    const page=mode==='ride'?open('?line='+id+'&stop=0&unit='+v.rideUnit,null):(await journey([{dirId:id,first:0,last}],v)).page;
    for (const i of legs) {
      const trip=page.trip(i), rows=new Map(), api=page.w.RideCrossovers, original=api.draw;
      api.draw=(t,section)=>{original(t,section);for (const r of section) rows.set(r.s,r);};
      const {list,draw}=await page.build(trip,{rails:true});
      const center=next?trip.length/2:i===k?0:trip.length;
      draw(center);
      draw(center);
      api.draw=original;
      const stops=[], distance=vertices(list), rubber=line==='mrt-BR', path=[];
      for (const q of list.filter(o=>o.name==='section'&&o.visible)) q.traverseVisible(o=>{if (Number(o.userData.bufferWay)===way) stops.push(o);});
      let gap=Infinity, err=0;
      for (const r of rows.values()) {
        const n=r.next.find(q=>Number(q.type.way)===way);
        if (!n) continue;
        path.push({r,n});
        for (const sign of [-1,1]) {
          const d=sign*(rubber?1.4:.7175);
          err=Math.max(err,distance(n.x+d*n.cs,n.y+(rubber?.2:.002),n.z-d*n.sn));
        }
      }
      path.sort((a,b)=>a.r.s-b.r.s);
      assert(path.length>10,id+' '+code+' 沒有側線');
      const stop=stops[0];
      if (stop) {
        const pos=stop.geometry.attributes.position;
        for(let j=0;j<pos.count;j++) {
          const [x,y,z]=put(stop.matrixWorld.elements,pos.getX(j),pos.getY(j),pos.getZ(j));
          const {r,n}=path.reduce((u,v)=>Math.hypot(u.n.x-x,u.n.z-z)<Math.hypot(v.n.x-x,v.n.z-z)?u:v);
          assert(Math.hypot(n.x-x,n.z-z)<3 && Math.abs(n.y-y)<1.2,'車擋脫離軌頂');
          for (const a of [r,...r.next.filter(a=>a!==n)]) gap=Math.min(gap,Math.abs((x-a.x)*a.cs-(z-a.z)*a.sn));
        }
      }
      const log=[id,mode,v.id,code,i,way,path.length*2,err.toFixed(5),stops.length,gap.toFixed(2)].join(' ');
      console.log(log);
      if (!(stops.length===1 && err<.012 && gap>1.9 && path.every(({r},j)=>!j||r.s-path[j-1].r.s===2))) process.exitCode=1;
    }
  }
}
