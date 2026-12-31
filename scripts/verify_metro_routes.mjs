// 兩個方向使用相同的 A9 班表開關。行車中途重開時仍須和原班次使用相同正線。
import assert from 'node:assert/strict';
import {open, data, vehiclesForLine, journey, trio} from './check_drive_platforms.mjs';
import {rideUrl, openLines} from '../drive/core/journey.js';
import {vertices} from './lib/ride_rail_vertices.mjs';
for (const dir of ['a','b']) {
  const id='tymc-A-'+dir, route=data(id), k=route.stations.findIndex(s=>s.code==='A9'), a=dir==='a';
  for (const through of [true,false]) for (const mode of ['ride','drive']) {
    const v=vehiclesForLine(id).find(v=>v.id==='airportexpress');
    const run={date:'2026-12-24',dep:36000,legs:[k-1,k].map((i,j)=>({dirId:id,legIndex:i,from:route.stations[i].name,to:route.stations[i+1].name,dep:36000+180*j,arr:36150+180*j,stops:!!j||!through}))};
    const url=mode==='drive'?rideUrl(run,await openLines(run,v),v).url:'?line='+id+'&stop='+(k-1)+'&unit='+v.rideUnit+(through?'&s21skip='+(k-1):'');
    const page=open(url,null);
    for (const i of [k-1,k]) {
      const t=page.trip(i), end=i===k?t.style.from:t.style.to, api=page.w.RideCrossovers, orig=api.draw;
      const way=t.style.at(end.s).way;
      assert.equal(way,through?(a?'111203717':'447950984'):(a?'447950990':'447950991'));
      const center=2*Math.round(end.s/2);
      let row;
      api.draw=(trip,rows)=>{orig(trip,rows);row=rows.find(r=>r.s===center)||row;};
      const {list,draw}=await page.build(t,{rails:true});
      draw(center);
      api.draw=orig;
      const dist=vertices(list), tracks=[row,...row.next];
      assert.equal(tracks.length,4);
      for(const n of tracks) for(const d of [-.7175,.7175]) assert(dist(n.x+n.cs*d,n.y+.002,n.z-n.sn*d)<.012);
      assert.equal(end.d,1.75+(through?(a?4.9:4.08):0));
      assert.equal(end.side,1);
      console.log(id,mode,i,through?'通過':'停靠',way,end.d);
    }
  }
  const vId='ntdlrt-V-'+dir, last=data(vId).legs.length-1;
  for(const mode of ['ride','drive']){
    const page=mode==='ride'?open('?line='+vId,null):(await journey([{dirId:vId,first:0,last}],trio(vId)[0].v)).page;
    const t=page.trip(a?last:0), e=a?t.style.to:t.style.from;
    assert.equal(e.spec.code,'V11');
    assert.equal(e.side,a?-1:1);
    assert.equal(t.style.at(e.s).way,'658195690');
    if (!a) {
      assert.equal(t.style.at(65).way,'605463608');
      assert.equal(t.style.at(110).way,'658195693');
      const [x,y]=t.position(0);
      assert(Math.hypot(x-293803.20,y-2788104.56)<.05);
    }
    console.log(vId,mode,e.spec.code,t.style.at(e.s).way,e.side);
  }
}
