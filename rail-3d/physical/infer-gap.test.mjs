import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

// 站內待避／交會推定。同向間隔（W3）：班表上排在前面的車晚點、照自己誤點差不多同時要開時，本班留到前車開出滿兩分鐘。
// 後車追過（W1、W1s）：班表排了越行、或本來就在前面的車晚了才算；兩班都準點只因通過時刻是估計值而看似追上的不算。
// 單線交會（W2、W2s）：對向車已在單線上就等它到；班表排對向先過、兩班誤點又差不多時，照班表的先後等。
const source=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const block=source.match(/\n\/\/ ── 站內待避／交會推定（[^]+?\/\/ ── 站內待避／交會推定 結束 ──/)?.[0];
assert.ok(block);
const fn=name=>{const m=source.match(new RegExp(`\\n(?:function ${name}\\([^]+?\\n\\}|const ${name} *=[^\\n]+)`)); assert.ok(m,name); return m[0]};
const prep=['schedWrapT','blockKeyOf','overtakeStationKey','traSectionKey'].map(fn).join('\n')+block+`
for (const [no,rows] of Object.entries(hist)) _traInferHist.set(no,rows);`;
const code=prep+`
traInferStep();
({hold:_traInfer.get(blockKeyOf(train)),shift:traInferShift(train,delay*60)})`;
const day='2026-12-17', T=h=>{const [a,b,c=0]=h.split(':').map(Number); return a*3600+b*60+c}, ms=h=>Date.parse(day+'T00:00:00+08:00')+T(h)*1000;
const run=(no,...rows)=>({sys:'tra_sched',train:no,_rday:day,stops:rows.map(([name,arr,dep=arr])=>({name,arrSec:T(arr),depSec:T(dep)}))});
// reports：車次 → [來源時刻, 站序, 誤點分, 更早的幾筆（選填）]。
function infer(train,others,reports,clock,extra={},body=code) {
  const row=reports[train.train], obs=new Map(Object.entries(reports).map(([no,[,stopIndex,delay]])=>[no,{stopIndex,delay,day}]));
  return runInNewContext(body,{train,delay:row?.[2]||0,window:{},liveActive:()=>true,reportedPlatform:()=>null,
    preferTraLiveRow:()=>null,traLiveStationEvent:()=>null,
    hist:Object.fromEntries(Object.entries(reports).map(([no,[at,k,d,old=[]]])=>[no,[...old,[at,k,d]].map(([a,i,m])=>[ms(a),i,m,day])])),
    state:{simSec:T(clock),clockAtNow:true,wallDay:day,trains:[train,...others],trackSections:{},overtakeTracks:{},...extra,live:{obs,carry:new Map(),map:new Map()}}});
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
const L=run('2',['甲','10:05'],['乙','10:09','10:09:30'],['丙','10:14']);
const F=run('1',['己','09:55'],['甲','09:59','10:00'],['乙','10:04','10:04:30'],['丙','10:09']);

test('始發車等晚點的前車開出滿兩分鐘',()=>{
  // F 表定早 5 分、晚 5 分，照自己誤點 10:05 開，跟 L 同時。
  const at=clock=>infer(L,[F],{1:['10:00',0,5]},clock);
  assert.deepEqual([at('10:05:30').hold.why,at('10:05:30').hold.other],['W3','1']);
  near(at('10:05:30').hold.R,T('10:07'));
  assert.equal(at('10:05:30').shift,30);
  assert.equal(at('10:08').shift,120);
  // 到期 240 秒還沒有新的誤點＝其實已經開了，不再留。
  assert.equal(at('10:09').hold,undefined);
});
test('同一秒內沿用推定，剛要到期的班除外',()=>{
  // 表定 10:04:59.5 開：到期那一格就要留住，等到下一個整秒會先開出去再退回來。整秒的那一格結果相同。
  const l=run('2',['甲','10:04:59.5'],['乙','10:09','10:09:30'],['丙','10:14']);
  const at=(...clocks)=>[...infer(l,[F],{1:['10:00',0,5]},clocks[0],{clocks:clocks.map(T)},prep+`
state.clocks.map(t=>{state.simSec=t; traInferStep(); return _traInfer.get(blockKeyOf(train))?.why})`)];
  assert.deepEqual(at('10:04:59.2','10:04:59.4','10:04:59.6','10:04:59.9','10:05:00'),[undefined,undefined,'W3','W3','W3']);
  assert.deepEqual(at('10:04:58.9','10:04:59','10:04:59.5'),[undefined,undefined,'W3']);
});
test('放行之後，前車在後面的站增減誤點不回頭改本班的留站時間',()=>{
  // F 晚 5 分開出（本班留到 10:07），到下一站時趕回 2 分、或再多晚 2 分：本班已經上路，位移不變。
  const at=d=>infer(L,[F],{1:['10:08',2,d,[['10:00',0,5],['10:05:30',1,5]]]},'10:08:30');
  for (const d of [5,3,7]) { near(at(d).hold.R,T('10:07')); assert.equal(at(d).shift,120); }
});
test('前車開得太早或太晚都不等',()=>{
  assert.equal(infer(L,[F],{1:['10:00',0,3]},'10:05:30').hold,undefined);
  assert.equal(infer(L,[F],{1:['10:00',0,8]},'10:05:30').hold,undefined);
});
test('本班之後明顯比前車快就不等',()=>{
  const fast=run('2',['甲','10:05'],['乙','10:07','10:07:30'],['丙','10:09']), slow=run('1',['己','09:55'],['甲','09:59','10:00'],['乙','10:04','10:04:30'],['丙','10:12']);
  assert.equal(infer(fast,[slow],{1:['10:00',0,5]},'10:05:30').hold,undefined);
});
test('中途站要官方回報在站，前車最多只能晚一分鐘開',()=>{
  const mid=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:09','10:09:30'],['丙','10:14']);
  // F 晚 5 分 → 與 L 同時開：等；多晚 30 秒的班表 → 差 90 秒：不等。
  assert.equal(infer(mid,[F],{1:['10:00',0,5],2:['10:04:30',1,0]},'10:05:30').hold.why,'W3');
  const late=run('1',['己','09:55'],['甲','10:00:30','10:01:30'],['乙','10:05:30','10:06'],['丙','10:10:30']);
  assert.equal(infer(mid,[late],{1:['10:00',0,5],2:['10:04:30',1,0]},'10:05:30').hold,undefined);
  // 官方還沒報 L 到站：不推定。
  assert.equal(infer(mid,[F],{1:['10:00',0,5],2:['10:04:30',0,0]},'10:05:30').hold,undefined);
});
test('官方已報前車在本站：本班還沒報到也等，等到前車開出',()=>{
  const mid=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:09','10:09:30'],['丙','10:14']);
  const at=(front,clock)=>infer(mid,[F],{1:front,2:['10:03',0,0]},clock).hold;
  assert.equal(at(['10:04:30',1,5],'10:05:30').why,'W3s');
  // 前車逐分上調到晚 9 分：本班沒有新回報就不是已經開走，繼續等到前車開出滿兩分鐘。
  const late=['10:08:30',1,9,[['10:04:30',1,5]]];
  near(at(late,'10:10').R,T('10:11'));
  assert.equal(at(['10:04:30',0,5],'10:05:30'),undefined);
});
test('本班到站就晚三分以上：只等官方已報在本站的前車',()=>{
  const mid=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:09','10:09:30'],['丙','10:14']);
  const at=k=>infer(mid,[F],{1:['10:08:30',k,9],2:['10:08:40',1,4]},'10:09:30').hold;
  assert.equal(at(1).why,'W3s');
  assert.equal(at(0),undefined);
});
test('始發車跟前車表定差五分以上：只等官方已報在本站的前車',()=>{
  const f=run('1',['己','09:52'],['甲','09:56','09:57'],['乙','10:01','10:01:30'],['丙','10:06']);
  const at=k=>infer(L,[f],{1:['10:04:30',k,8]},'10:05:30').hold;
  assert.equal(at(1).why,'W3s');
  assert.equal(at(0),undefined);
});
test('前車自己也被留住時，從它放行起算',()=>{
  // G 表定早 F 四分鐘、晚 4 分，跟 F 同時要開：F 留到 10:07，L 接著留到 10:09。
  const G=run('0',['己','09:56'],['甲','10:00','10:01'],['乙','10:05','10:05:30'],['丙','10:10']);
  const f=run('1',['甲','10:05'],['乙','10:09','10:09:30'],['丙','10:14']), l=run('2',['甲','10:05:40'],['乙','10:09:40','10:10:10'],['丙','10:14:40']);
  const r=infer(l,[f,G],{0:['10:00',0,4]},'10:06');
  assert.equal(r.hold.why,'W3');
  near(r.hold.R,T('10:09'));
});

const two={'己>乙':[1,2],'甲>丙':[1,2]}, tracks={overtakeTracks:Object.fromEntries(['己','甲','乙','丙','丁'].map(n=>[n,{dirs:n==='甲'||n==='乙'?two:{}}]))};
const through=(no,...rows)=>{const t=run(no,...rows); t.stops.slice(1,-1).forEach(s=>s.stop=false); return t};
const slow=run('2',['己','10:00'],['甲','10:04','10:12'],['乙','10:16','10:16:30'],['丙','10:21'],['丁','10:26']);
test('班表排了越行：到下一站時後車落後不到一分鐘就等',()=>{
  // F 表定 10:08 通過甲、晚 4 分 → 10:12 到；乙站照各自誤點比本班晚 50 秒，本班先開就會擋在前面。
  const at=pass=>infer(slow,[through('1',['己','10:04'],['甲','10:08'],['乙',pass],['丙','10:16'],['丁','10:20'])],{1:['10:11',0,4],2:['10:04',1,0]},'10:12:10',tracks).hold;
  assert.deepEqual([at('10:12:50').why,at('10:12:50').other],['W1','1']);
  assert.equal(at('10:13:10'),undefined);
});
test('班表排了越行：後車晚到兩分鐘以上，只有本班還準點時才等',()=>{
  const L=run('2',['己','10:00'],['甲','10:04','10:12'],['乙','10:20','10:20:30'],['丙','10:25'],['丁','10:30']);
  const F=through('1',['己','10:04'],['甲','10:08'],['乙','10:11'],['丙','10:15'],['丁','10:19']);
  assert.equal(infer(L,[F],{1:['10:11',0,7],2:['10:04',1,0]},'10:12:10',tracks).hold.why,'W1s');
  assert.equal(infer(L,[F],{1:['10:13',0,9],2:['10:06',1,2]},'10:14:10',tracks).hold,undefined);
});
test('班表排了越行：本班到站就晚三分以上，快車也晚得差不多、馬上會到才等',()=>{
  // 本班晚 4 分 → 10:16 該開；快車表定 10:08 通過。
  const F=through('1',['己','10:04'],['甲','10:08'],['乙','10:10:30'],['丙','10:15'],['丁','10:19']);
  const at=(d,front=F)=>infer(slow,[front],{1:['10:15',0,d],2:['10:08',1,4]},'10:16:10',tracks).hold;
  assert.deepEqual([at(8).why,at(8).other],['W1s','1']);
  assert.equal(at(9),undefined);
  // 沒有比本班更晚：照自己誤點要已經過了一分鐘以上才算。
  assert.equal(at(4,through('1',['己','10:06'],['甲','10:10:30'],['乙','10:13'],['丙','10:17'],['丁','10:21'])).why,'W1s');
  assert.equal(at(4,through('1',['己','10:07'],['甲','10:11:30'],['乙','10:14'],['丙','10:18'],['丁','10:22'])),undefined);
  // 快車也停本站：先後不一定照班表。
  assert.equal(at(8,run('1',['己','10:04'],['甲','10:08'],['乙','10:11'],['丙','10:15'],['丁','10:19'])),undefined);
});
test('沒排越行：兩班都準點、只是看似追上，不等',()=>{
  const L=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:10','10:10:30'],['丙','10:15'],['丁','10:20']);
  const F=through('1',['己','10:03'],['甲','10:06'],['乙','10:09:50'],['丙','10:13'],['丁','10:16']);
  assert.equal(infer(L,[F],{1:['10:04',0,0],2:['10:04',1,0]},'10:05:10',tracks).hold,undefined);
});
test('沒排越行：本來在前面的車晚了，從本站通過才等；始發站不論停不停',()=>{
  const L=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:10','10:10:30'],['丙','10:15'],['丁','10:20']);
  const rows=[['己','09:56'],['甲','09:59'],['乙','10:03'],['丙','10:07'],['丁','10:11']], F=through('1',...rows), stop=run('1',...rows);
  assert.equal(infer(L,[F],{1:['10:04',0,6],2:['10:04',1,0]},'10:05:10',tracks).hold.why,'W1');
  assert.equal(infer(L,[stop],{1:['10:04',0,6],2:['10:04',1,0]},'10:05:10',tracks).hold,undefined);
  const first=run('2',['甲','10:04:30'],['乙','10:10','10:10:30'],['丙','10:15'],['丁','10:20']);
  assert.equal(infer(first,[stop],{1:['10:04',0,6]},'10:05:10',tracks).hold.why,'W1');
});

const single={trackSections:{'乙|甲':{tracks:1},'甲|乙':{tracks:1}}};
const meet=(train,opposing,reports,clock)=>infer(train,[opposing],reports,clock,single).hold;
const wait=run('2',['己','10:00'],['甲','10:04','10:12'],['乙','10:16','10:16:30'],['丙','10:21']);
const facing=run('1',['丙','10:01'],['乙','10:06','10:07:30'],['甲','10:11'],['己','10:15']);
test('單線上班表排對向先過：對向還沒離開對面站也等，本班要已報到',()=>{
  // 對向晚 5 分 → 10:12:30 才從乙開、10:16 到甲；本班 10:12 該開。
  const at=(k,d)=>meet(wait,facing,{1:['10:11',1,d],2:['10:04',k,0]},'10:12:10');
  assert.deepEqual([at(1,5).why,at(1,5).other],['W2s','1']);
  // 官方逐分上調本班誤點＝還在站上；對向 10:16 到站再 20 秒放行。
  near(meet(wait,facing,{1:['10:11',1,5],2:['10:14:30',1,2,[['10:04',1,0]]]},'10:16:10').R,T('10:16:20'));
  assert.equal(at(0,5),undefined);
  assert.equal(at(1,6),undefined); // 差六分以上先後就不一定照班表
  assert.equal(at(0,4).why,'W2s'); // 對向已在單線上，本班還沒報到也等
  assert.equal(at(1,4).why,'W2');
});
test('單線上對向多晚六到九分：四分鐘內會到，先後還是照班表',()=>{
  // 本班 10:12 該開；對向都還沒離開對面站。
  const at=(dep,arr,d)=>meet(wait,run('1',['丙','09:57'],['乙','10:02',dep],['甲',arr],['己','10:11']),{1:['10:11',1,d],2:['10:04',1,0]},'10:12:10');
  assert.equal(at('10:03:30','10:07',9)?.why,'W2s'); // 10:16 到，等四分
  assert.equal(at('10:04:30','10:08',9),undefined);  // 10:17 到，要等五分
  assert.equal(at('10:02:30','10:06',10),undefined); // 多晚十分，先後不一定照班表
});
test('單線上本班到站就晚三分以上：班表排對向先過才等',()=>{
  assert.equal(meet(wait,facing,{1:['10:15',1,6],2:['10:08',1,4]},'10:16:10').why,'W2s');
  // 班表排本班先過、本班晚了：先後不一定，不推定。
  const first=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:08:30','10:09'],['丙','10:13']), later=run('1',['丙','10:04'],['乙','10:08','10:09:30'],['甲','10:13'],['己','10:17']);
  assert.equal(meet(first,later,{1:['10:09',1,0],2:['10:09',1,5]},'10:10:10'),undefined);
});
test('單線上不停站的車：班表排了運轉停車才留',()=>{
  const at=arr=>{const t=run('2',['己','10:00'],['甲',arr,'10:12'],['乙','10:16','10:16:30'],['丙','10:21']); t.stops[1].stop=false; return meet(t,facing,{1:['10:11',1,4],2:['10:00',0,0]},'10:12:10')};
  assert.equal(at('10:09').why,'W2s');
  assert.equal(at('10:12'),undefined);
});
test('單線很短、兩班誤點差不多：班表排誰先過，就由另一班等',()=>{
  const first=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:06:30','10:07'],['丙','10:11']), second=run('1',['丙','10:01'],['乙','10:06','10:06:40'],['甲','10:08:10'],['己','10:12']);
  const reports={1:['10:06',1,0],2:['10:06',1,2]};
  assert.equal(meet(first,second,reports,'10:07:10'),undefined);
  assert.equal(meet(second,first,reports,'10:07:10').why,'W2s');
});
test('官方把同一站的誤點往下改＝到站誤點換成離站誤點，車已經開了，不再留',()=>{
  const F=through('1',['己','10:04'],['甲','10:08'],['乙','10:10:30'],['丙','10:15'],['丁','10:19']);
  const pass=d=>infer(slow,[F],{1:['10:15',0,8],2:['10:15',1,d,[['10:08',1,4]]]},'10:16:10',tracks).hold;
  assert.deepEqual([pass(4).why,pass(0)],['W1s',undefined]);
  const cross=d=>meet(wait,facing,{1:['10:15',1,6],2:['10:15',1,d,[['10:08',1,4]]]},'10:16:10');
  assert.deepEqual([cross(4).why,cross(1)],['W2s',undefined]);
  const mid=run('2',['己','10:00'],['甲','10:04','10:05'],['乙','10:09','10:09:30'],['丙','10:14']), ahead=run('1',['己','09:55'],['甲','09:59','10:00'],['乙','10:04','10:04:30'],['丙','10:09']);
  const gap=d=>infer(mid,[ahead],{1:['10:08:30',1,9],2:['10:09',1,d,[['10:08:40',1,4]]]},'10:09:30').hold;
  assert.deepEqual([gap(4).why,gap(1)],['W3s',undefined]);
});
