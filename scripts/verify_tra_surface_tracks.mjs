// node scripts/verify_tra_surface_tracks.mjs --out /tmp/tra-surface
// 十站各線的進站、出站分開取樣，範圍涵蓋西部幹線及海線、山線、成追線、內灣線和集集線。
import { tops } from './lib/rail_top_cuts.mjs';
import { slice, data, trio, journey, open, value } from './check_drive_platforms.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const out = value('--out');
assert(out,'請指定 --out 資料夾');
fs.mkdirSync(out,{recursive:true});
const round = m => +m.toFixed(3);
const stations = ['七堵','追分','濁水','水里','車埕','汐科','竹南','成功','白沙屯','北新竹'];
// 站心斷面的檢查下限。斜接及場線也可能被切到，額外的線不視作月台面。
// 車埕共用月台股，水里還有一條外側孤立線未計。追分朝海線及成追線需分開看。
const least = {七堵:8,追分:6,濁水:3,水里:3,車埕:4,汐科:3,竹南:6,成功:6,白沙屯:5,北新竹:4};
const platforms = {七堵:4,追分:2,濁水:1,水里:1,車埕:2,汐科:2,竹南:3,成功:2,白沙屯:2,北新竹:2};
const cases = [
  ['tra-west-north-a',[2,3,6,7,30,31,35]],['tra-west-north-b',[0,4,5,28,29,32,33]],
  ['tra-jiji-a',[1,2,4,5]],['tra-jiji-b',[0,1,3,4]],
  ['tra-coast-a',[0,4,5,15,16]],['tra-coast-b',[0,1,11,12,16]],
  ['tra-chengzhui-a',[0]],['tra-chengzhui-b',[0]],
  ['tra-mountain-a',[0,20,21]],['tra-mountain-b',[0,1,21]],
  ['tra-neiwan-a',[0]],['tra-neiwan-b',[10]]
];
const rows = ['路徑,模式,站間,場景,站名,相對站心m,實畫股數,各股橫距m,各股軌頂高差m,鋼軌數,軌頂中心橫距m,實畫月台座數,月台邊界m,最近股道中心至月台邊界m'];
const failures = [], seen = new Map();
const seamRows = ['路徑,模式,站間,場景,站名,相對站心mm,接頭股圖徵,目標橫距m,量測橫距m,實畫股數'];
const joints = {
  'tra-west-north-a/7/0': [194089096,13.123],
  'tra-chengzhui-b/0/0': [337350423,-8.593],
  'tra-coast-a/4/1': [747411530,9.66],
  'tra-coast-a/5/0': [747411530,9.66],
  'tra-neiwan-a/0/0': [141030694,8.78],
};
function inspect(t,x,list) {
  // 汐科西正線的軌面相對本線低約 3.78 m，避免只切到同一高程的兩股。
  const steel = tops(t,x,list,10), tracks = [], used = new Set();
  for (const p of steel) {
    if (used.has(p)) continue;
    const [a,y] = p;
    const mate = steel.find(q => !used.has(q) && Math.abs(q[0]-a-1.135)<.05 && Math.abs(q[1]-y)<.07);
    if (!mate) continue;
    used.add(p);
    used.add(mate);
    tracks.push([round((a+mate[0])/2),round(y)]);
  }
  return [tracks,steel];
}
// 只收月台面同一高度的水平鋪面。將分屬不同三角形的警示帶、鋪面、收邊接回同一座。
function deckBands(cut,h) {
  const bands=[];
  for (const [l,r] of cut.filter(c=>Math.abs(c[2]-h)<.04).sort((a,b)=>a[0]-b[0])) {
    const last=bands.at(-1);
    if (last && l<=last[1]+.08) last[1]=Math.max(last[1],r);
    else bands.push([l,r]);
  }
  return bands.filter(([a,b])=>b-a>.9).map(r=>r.map(round));
}
for (const [id,legs] of cases) {
  const last=data(id).legs.length-1,{url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for (const game of [true,false]) {
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'});
    for (const i of legs) {
      const t=p.trip(i),{list,draw}=await p.build(t,{rails:true});
      const ends=await p.build(t,{detail:true});
      for (const half of [0,1]) {
        const st=half?t.b:t.a;
        if (!stations.includes(st.name)) continue;
        const at=half*t.length;
        draw(at);
        const key=[id,game?'開車遊戲':'列車模式',i,half?'進站':'出站',st.name];
        const {cuts}=slice(ends[half],t,at,55,2,.7,1.4);
        const deck=half?t.style.to:t.style.from;
        for (let m=-140;m<=140;m+=20) {
          const [tracks,steel]=inspect(t,at+m,list);
          const bands=deckBands(cuts[(cuts.length-1+m)/2],deck.h);
          const distance=Math.min(...tracks.flatMap(([x])=>bands.map(([a,b])=>Math.max(a-x,x-b))));
          if (distance<1.2) failures.push([...key,m,'股道太靠近月台',distance]);
          if (!m && bands.length!==platforms[st.name]) failures.push([...key,m,'月台',bands.length]);
          rows.push([...key,m,tracks.length,tracks.map(r=>r[0]).join('/'),tracks.map(r=>r[1]).join('/'),
            steel.length,steel.map(r=>round(r[0])).join('/'),bands.length,
            bands.map(b=>b.join('~')).join('/'),Number.isFinite(distance)?round(distance):''].join(','));
          if (m!==0) continue;
          const k=st.name+'/'+game+'/'+id.slice(-1);
          seen.set(k,(seen.get(k)??0)+1);
          if (tracks.length<least[st.name]) failures.push([...key,m,tracks.length]);
        }
        const joint=joints[[id,i,half].join('/')];
        if (joint) {
          const [way,d]=joint;
          for (const mm of [-50,-10,-1,-.1,-.01,0,.01,.1,1,10,50]) {
            const [tracks]=inspect(t,at+mm/1000,list);
            const present=tracks.find(([x])=>Math.abs(x-d)<.03);
            seamRows.push([...key,mm,way,d,present?.[0]??'',tracks.length].join(','));
            if (!present) failures.push([...key,mm,way]);
          }
        }
      }
    }
  }
}
fs.writeFileSync(path.join(out,'surface-rails.csv'),'\uFEFF'+rows.join('\n')+'\n');
fs.writeFileSync(path.join(out,'surface-joints.csv'),'\uFEFF'+seamRows.join('\n')+'\n');
assert.equal(rows.length-1,1380);
assert.equal(seamRows.length-1,110);
assert.equal(seen.size,stations.length*4);
assert.deepEqual(failures,[]);
console.log('十站雙向兩模式 1,380 處斷面，另檢查五個接頭 110 處，站心與接頭達到檢查股數。');
