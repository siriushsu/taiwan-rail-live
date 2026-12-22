import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrackClearance} from './track-clearance.js';

// 嘉義首開。沿用 12/14 的時刻、編組及 08:37:10 的唯一整包。
// 路徑改成線性片段，位置可直接驗算。08:46 以前前車仍在進站，後車不應先搶到月台。
const day='2026-12-14', source=31030, end=31560;
const stop=(name,arrSec,depSec=arrSec,serves=true)=>({name,arrSec,depSec,stop:serves});
function run(reverse,now=end,mode='') {
  const f={sys:'tra_sched',train:'191',_rday:day,stops:[stop('大林',30924.886,30924.886,false),
    stop('民雄',31087,31087,false),stop('嘉北',31308,31308,false),stop('嘉義',31410,31500),stop('水上',31813)]};
  const l={sys:'tra_sched',train:'2103',_rday:day,stops:[stop('大林',29910,29940),
    stop('民雄',30210,30270),stop('嘉北',30570,30600),stop('嘉義',30840)]};
  const c={sys:'tra_sched',train:'第三車',_rday:day,stops:[]};
  const row=(t,sta,delay,i)=>({day,sta,delay,status:2,stopIndex:i,eventSec:t.stops[i].depSec,
    elapsedSec:source-t.stops[i].depSec-delay*60});
  const p=row(f,'4050',1,0),q=row(l,'4060',12,1);
  if (mode==='加一站') {
    f.stops.splice(2,0,stop('途中',31200,31200,false));
    l.stops.splice(2,0,stop('途中',30330,30360));
  }
  if (mode==='前車多報一站') {
    l.stops[2]=stop('嘉北',30280,30300);
    Object.assign(q,row(l,'4070',12,2));
  }
  if (mode==='後車也報到民雄') Object.assign(p,row(f,'4060',1,1));
  if (mode==='誤點錯包') q.elapsedSec++;
  if (mode==='站內實報') q.status=1;
  if (mode==='既有換站') p.advance=true;
  if (mode==='同站重送') q.repeated=true;
  if (mode==='驗證過的停靠') f.stops[2]._plannedDwell=true;
  if (mode==='非末站') l.stops.push(stop('水上',31050));
  if (mode==='中途岔出') f.stops[2].name='他站';
  if (mode==='中間車序顛倒') l.stops[2].depSec=30660;
  if (mode==='到發不同秒') l.stops.at(-1).depSec=l.stops.at(-1).arrSec=30841;
  if (mode==='乘客定位') f._crowdV=1;
  if (mode==='跨日') p.day='前一天';
  if (mode==='跨午夜') l.stops._prevNight=true;
  const reports=new Map([[f.train,p],[l.train,q]]);
  if (mode==='缺前車') reports.delete(l.train);
  const route=(rev,side=false)=>({path:{d:[0,2000,3600]},
    edges:[side?'側線':'上游','進站'].map(edgeId=>({edgeId,a:rev?1:0,b:rev?0:1}))});
  const path=route(reverse), wrong=route(!reverse), branch=route(reverse,true);
  const delay=t=>t===f?60:t===l?720:0, length=t=>t===f?245.7:160;
  const sample=(t,time)=>{
    const isF=t===f, target=isF?31410:30840, k=t.stops.findLastIndex(s=>s.arrSec<=time);
    const s=t.stops[k], dwell=!!s && time<=s.depSec;
    const d=t===c?(mode==='跨第三車'?2630:2789.15):time>=target?3000:s?.name==='民雄'?1000:
      s?.name==='途中'?1500:2000+1000*(time-t.stops.at(isF?-3:-2).depSec)/(target-t.stops.at(isF?-3:-2).depSec);
    return {physical:true,lat:23,lon:120,chainageM:d,dwell,stopIndex:k,
      route:isF && mode==='反向'?wrong:isF && mode==='上游不同股' && time<31308?branch:path};
  };
  const roster=reverse?[f,l]:[l,f];
  if (['有第三車','跨第三車'].includes(mode)) roster.push(c);
  const key=t=>t.train,guard=createTrackClearance(),holds=new Map(),prev=new Map();
  const groups=new Map([['線',roster.map(tr=>({tr,key:key(tr),h:0,pinned:mode==='月台鎖定' && tr===l}))]]);
  guard(groups,now,0,delay,sample,length,holds,prev,new Set(),120,true,null,null);
  const links=[];
  const raw=JSON.stringify([[...reports],f.stops,l.stops]);
  guard.resolveFirstReport(roster,now,delay,sample,(t,at)=>sample(t,at-delay(t)),length,reports,holds,prev,key,
    {outage:source,
      openingGapM:mode==='連播投影' || mode==='有第三車' ? (a,b)=>Math.min(400,a.h+b.h+40) : null,
      linkFollower(a,b) { links.push([a.key,b.key]); },
      infer(){assert.fail('不能改報站誤點');}});
  assert.equal(JSON.stringify([[...reports],f.stops,l.stops]),raw);
  assert.equal(holds.has(l.train),false);
  return {links,wait:holds.get(f.train),owner:guard.active.get(f.train),pos:prev.get(f.train),lead:sample(l,now-720)};
}
for(const reverse of [true,false]) {
  for(const mode of ['','加一站','前車多報一站']) test('同股終到前保留前車先後與編組淨距 '+reverse+' '+mode,()=>{
    for(let s=end-59;s<=end;s++){
      const {wait,owner,pos,lead}=run(reverse,s,mode);
      assert.equal(owner,'2103');
      assert.ok(wait>0 && wait<s-source);
      assert.equal(pos.dwell,false);
      const gap=lead.chainageM-pos.chainageM;
      assert.ok(gap>=210.85-1e-6 && gap<210.86);
    }
  });
  test('進站沿用行進跟車間距，前車終到才改用車身淨距 '+reverse,()=>{
    for(let s=end-59;s<=end;s++) {
      const r=run(reverse,s,'連播投影');
      assert.deepEqual(r.links,s<end?[['191','2103']]:[]);
      const gap=r.lead.chainageM-r.pos.chainageM, minimum=s<end?242.85:210.85;
      assert.ok(gap>=minimum-1e-6 && gap<minimum+.01);
    }
    assert.deepEqual(run(reverse,end-1,'有第三車').links,[]);
  });
  for(const mode of ['後車也報到民雄','誤點錯包','站內實報','既有換站','同站重送','驗證過的停靠','非末站',
    '中途岔出','中間車序顛倒','到發不同秒','乘客定位','跨日','跨午夜','缺前車','反向','上游不同股',
    '有第三車','跨第三車','月台鎖定'])
    test('停更時拒絕無佐證的改序 '+reverse+' '+mode,()=>{
      const r=run(reverse,mode==='跨第三車'?end-59:end,mode);
      assert.equal(r.wait,undefined);
    });
}
