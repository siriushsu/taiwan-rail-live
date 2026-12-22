import assert from 'node:assert/strict';
import {auditAlternatives,auditCurrentPlans} from './audit_tra_route_alternatives.mjs';

for (const reverse of [false,true]) {
  // 除了正線 abc、可用的 adc，還有同邊別名、接不回原路、繞回及錯站序。
  const seq=s=>reverse ? [...s].reverse() : [...s];
  const data=['xa','ab','bc','cy','ad','dc','ab','az','zc','ae','ec','aqad','ar','rc','af','fg','ah','hc'];
  const paths=data.map(seq);
  const pack={ways:[{id:'original',nodes:['a','b','c'],system:'tra_sched'}]};
  const runtime={unfold:id=>({nodeIds:paths[id]}),joinable:(a,b)=>{
    if (reverse) [a,b]=[b,a];
    return data[a].at(-1)===data[b][0] && !['0:7','10:3','16:17'].includes(a+':'+b);
  }};
  const plans={};
  function add(n,names,ids) {
    plans['tra_sched:'+n+':0:0']={stopSignature:JSON.stringify(seq(names).map(x=>['tra_sched:'+x])),
      pathIds:reverse ? ids.reverse() : ids};
  }
  add(1,'上甲乙丙下',[0,1,2,3]);
  add(2,'甲乙丙',[4,5]);
  add(3,'甲乙丙',[6,2]);
  add(4,'甲乙丙',[7,8]);
  add(5,'甲乙丙',[9,10]);
  add(6,'甲乙丙',[11,5]);
  add(7,'甲丁丙',[12,13]);
  add(8,'甲乙丙',[14,15]);
  add(9,'甲乙丙',[16,17]);
  const audit=index=>auditAlternatives(index,pack,plans,runtime);
  const r=audit({old:'original:0',split:'original:0|original:1'});
  for (const q of Object.values(r)) {
    assert.deepEqual(q.paths.filter(id=>id===1||id===6).sort(),[1,6]);
    const one=q.options.filter(x=>x.referenceA==='1');
    assert.equal(one.length,1);
    assert.equal(one[0].referenceB,'2');
    assert.equal(one[0].after,reverse?'5→4':'4→5');
    assert.equal(one[0].prev,reverse?3:0);
    assert.equal(one[0].next,reverse?0:3);
  }
  assert.throws(()=>audit({missing:'original:3'}),/無法對回/);
}
// 啟動時海線改走 72→84 與 72→86，舊路徑不能充當可行的範例車次。
const {coast,qidu}=auditCurrentPlans({coast:'211886390:11',qidu:'194095489:6'});
assert(coast.paths.length && !coast.paths.includes(79) && !coast.paths.includes(20734));
assert(qidu.paths.length && qidu.options.some(x=>x.names==='八堵→七堵→百福' && x.prev!=null && x.next!=null));
console.log('兩方向的進路接續、同股別名、分段、站序、岔口、折返及海線派車檢查通過');
