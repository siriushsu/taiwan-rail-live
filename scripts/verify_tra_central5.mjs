// node scripts/verify_tra_central5.mjs
// 從兩種模式的繪製網格反求站心股道，另檢查實際車輛中心位置和車埕前後連續性。
import assert from 'node:assert/strict';
import {open, journey, trio, data, slice, REACH} from './check_drive_platforms.mjs';
import {tops} from './lib/rail_top_cuts.mjs';
import {chechengRails} from '../ride/tra/runtime/trip/checheng.mjs';

const near=(x,y,d,name)=>assert(Math.abs(x-y)<=d,name+' '+x+' ≠ '+y);
let scenes=0, steps=0, cuts=0, decks=0, delta=0;
const check=(t,draw,list,s,expected)=>{
  draw(s);
  const bars=tops(t,s,list.filter(g=>g.name==='section')).map(x=>x[0]).sort((a,b)=>a-b);
  const want=expected.flatMap(d=>[d-.5675,d+.5675]).sort((a,b)=>a-b);
  const id=t.id+'/'+t.i+' @ '+s;
  assert.equal(bars.length,want.length,id+' 實畫軌頂 '+bars.join(' '));
  bars.forEach((d,i)=>near(d,want[i],.06,id));
  cuts++;
};
const stations=new Map();
for (const id of ['tra-jiji-a','tra-jiji-b','tra-coast-a','tra-coast-b']) {
  const last=data(id).legs.length-1, forward=id.endsWith('-a'), sign=forward?1:-1;
  const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for (const game of [true,false]) {
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for (const i of (id.startsWith('tra-coast')?(forward?[6,7,13,14]:[2,3,9,10]):[forward?5:0])) {
      const t=p.trip(i), {draw,list}=await p.build(t,{rails:true});
      scenes++;
      if([t.a.code,t.b.code].includes('2170')) {
        const home=t.a.code==='2170'?0:t.length;
        check(t,draw,list,home,forward?[-3.82,0,8.65,12.53]:[-3.90,0,8.64,12.46]);
        const rail=t.surfaceRails.find(l=>l.way==='photo2-tongxiao-east');
        for(const [s,d,h]of [rail[0],rail.at(-1)]){
          const main=forward?[0,0]:[s<home?3.183:8.309,s<home?0:.176];
          near(d,main[0],.001,id+' 通霄接點');
          near(h,main[1],.001,id+' 通霄軌高');
          draw(s);
          const b=tops(t,s,list.filter(g=>g.name==='section'));
          for(const k of [-.5675,.5675])assert(b.some(x=>Math.abs(x[0]-d-k)<.06),id+' '+i+' 通霄鋼軌銜接 '+s);
          cuts++;
        }
        continue;
      }
      if(id.startsWith('tra-coast')) {
        assert([t.a.code,t.b.code].includes('2240'));
        const home=t.a.code==='2240'?0:t.length;
        check(t,draw,list,home,forward?[-5.07,0,8.36,12.72]:[-4.36,0,8.36,13.43]);
        // 原有外股從月台北端一直通到南端。重複的半截股道以前由 -34 m 岔出。
        for(const x of [-38,-20,24,68,105,132,139,145,157,170]){
          const s=home+sign*x;
          draw(s);
          const bars=tops(t,s,list.filter(g=>g.name==='section'));
          // +139 m 兩股各有一根鋼軌在轍叉重合，過 +164 m 已併成一股。
          assert.equal(bars.length,x===139?7:x===170?6:8,id+'/'+i+' @ '+x+' 實畫軌頂 '+bars.map(r=>r[0]));
          cuts++;
        }
        continue;
      }
      assert.equal((forward?t.b:t.a).code,'3436');
      const e=forward?t.style.to:t.style.from, home=forward?t.length:0, at=x=>home+sign*x;
      assert.equal(e.side,-sign);
      assert.equal(e.back,forward?37:79);
      assert.equal(e.front,forward?79:37);
      for(const [x,way]of [[-125,1559258110],[-120,1559258111],[0,1559258111],[40,1236718085]]){
        assert.equal(t.style.at(at(x)).way,String(way));
      }
      check(t,draw,list,home,[0,-7.41,-15.92,-24.61,-42.34].map(x=>x*sign));
      const detail=await p.build(t,{detail:true});
      const paving=slice(detail[forward?1:0],t,home,240,2).cuts;
      for (const x of [-80,-70,-50,-36,0,40,76,80]) {
        const faces=paving[(REACH+x*sign)/2].filter(([l,r,h])=>Math.abs(h-e.h)<.09&&r-l>.16);
        const has=d=>faces.some(([l,r])=>l<d&&d<r);
        assert.equal(has(-sign*2.1),x>=-36&&x<=76,id+' 島式月台 '+x);
        assert.equal(has(sign*2.1),x>=-70&&x<=76,id+' 外側月台 '+x);
        assert(!faces.some(([l,r])=>l<1.7&&r> -1.7),id+' 月台侵入本線 '+x);
        decks++;
      }
      const coords=[], paths=chechengRails(t);
      const loop=paths.find(l=>l.way===1004987866);
      for(const x of [-121,148.63])assert(loop.some(([s,d])=>Math.abs(at(x)-s)<.001&&d===0));
      for (const [u,v] of [[1004987862,1004987863],[1004987863,1004987865],[1004987864,1004987865],
        [1004987862,1559038155],[1004987862,1559038156],[1004987864,1559038158]]) {
        const a=paths.find(l=>l.way===u),b=paths.find(l=>l.way===v);
        assert(a.some(([s,d])=>b.some(([m,y])=>s===m&&d===y)),u+' 和 '+v+' 未相接');
      }
      let prev;
      for(let x=-701;x<=189;x+=.5){
        const s=at(x), [a,b]=t.position(s);
        if(prev){
          const len=Math.hypot(a-prev[0],b-prev[1]);
          near(len,.5,.04,id+' '+x);
          delta=Math.max(delta,Math.abs(len-.5));
          steps++;
        }
        prev=[a,b];
        if(x < -121)continue;
        coords.push(prev);
        const pos=t.at(s), f=t.style.crossSection(s);
        near(Math.hypot(pos.x-f.x,pos.z-f.z),0,.02,id+' 車輛與軌道中心 '+x);
        if(!forward){
          const [c,d]=stations.get(game)[coords.length-1];
          near(Math.hypot(a-c,b-d),0,.02,id+' 到發對齊 '+x);
        }
      }
      if(forward)stations.set(game,coords);
      near(Math.hypot(prev[0]-236497.09,prev[1]-2636637.35),0,.3,id+' 盡頭軌');
    }
  }
}
console.log('車埕、通霄與龍井雙向雙模式',scenes,'個場景、',cuts,'個軌頂切面、',decks,'個月台切面、',steps,'個半公尺位移，最大誤差',delta.toFixed(4),'m');
