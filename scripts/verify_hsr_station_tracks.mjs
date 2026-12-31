// node scripts/verify_hsr_station_tracks.mjs --out /tmp/hsr-tracks
// 高鐵站區的正線、側線與島式月台外股。實際切已繪的網格，避免只核對站場設定或鄰軌清單。
import { tops } from './lib/rail_top_cuts.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { open, journey, data, trio, value } from './check_drive_platforms.mjs';

// 站圖 https://www.thsrc.com.tw/event/map/ 。板橋分層，每層兩股。其餘站比對同高站場的股道。
const table = [
  ['0990','Nangang',6],['1000','Taipei2',4],['1010','Banqiao',2],['1020','Taoyuan',4],
  ['1030','Hsinchu',4],['1035','Miaoli',4],['1040','Taichung',6],['1043','Changhua',4],
  ['1047','Yunlin',4],['1050','Chiayi',4],['1060','Tainan',4],['1070','Zuoying',6]
];
const out = value('--out');
assert(out,'請指定 --out 資料夾');
fs.mkdirSync(out,{recursive:true});
const round = m => +m.toFixed(3);
const h = '模式,方向,站碼,站名,站間序,場景,樓層,月台中心相對站心m,相對月台中心m,全站股數,本層應有股數,本層實畫股數,實畫鋼軌數,各股橫距m,同股軌頂中心距m,軌頂高程差m,本車股,開門側,結果,站圖';
const rows = [h], bad = [];
for (const [id,dir] of [['thsr-main-a','南下'],['thsr-main-b','北上']]) {
  const track = data(id);
  for (const mode of ['列車模式','開車遊戲']) {
    const p = mode==='列車模式'?open('?line='+id+'&stop=0'):(await journey([{dirId:id,first:0,last:10}],trio(id)[0].v)).page;
    for(let i=0;i<11;i++) {
      const t=p.trip(i), {list,draw}=await p.build(t,{rails:true});
      for(const half of [0,1]) {
        const {name,code}=track.stations[i+half], [ref,pdf,n]=table[dir==='南下'?i+half:11-i-half];
        assert.equal(code,ref);
        // 台北兩方向的月台中心不在站間零點。依站模中心檢查至兩端，另輸出該中心的偏移量。
        const at=(half?t.style.to:t.style.from).s, level=ref==='1010'?(dir==='南下'?'B2':'B3'):'同層';
        draw(at);
        for(const delta of [-150,-120,-90,-60,-30,0,30,60,90,120,150]) {
          const m=at+delta, rails=tops(t,m,list);
          const centers=[],spacing=[],heights=[];
          for(let j=1;j<rails.length;j+=2) {
            const [[a,u],[b,v]]=rails.slice(j-1,j+1);
            centers.push(round((a+b)/2));spacing.push(round(b-a));heights.push(round((u+v)/2));
          }
          const ok=rails.length===2*n && spacing.every(x=>Math.abs(x-1.503)<.06) && centers.some(c=>Math.abs(c)<.1);
          const fields=[mode,dir,code,name,i,half?'進站':'出站',level,round(at-half*t.length),delta,ref==='1010'?4:n,n,centers.length,rails.length,
            centers.join(' / '),spacing.join(' / '),heights.join(' / '),t.style.at(m).way,(half?t.style.to:t.style.from).side>0?'右':'左',
            ok?'通過':'待查','https://www.thsrc.com.tw/event/map/'+pdf+'.pdf'];
          rows.push(fields.join(','));
          if (!ok) bad.push([fields.slice(0,13).join(','),rails.map(q=>round(q[0])).join('/')]);
        }
      }
      fs.writeFileSync(path.join(out,'hsr-tracks.csv'),'\uFEFF'+rows.join('\n')+'\n');
      console.log(id,mode,i,'已驗',rows.length-1,'待查',bad.length);
    }
  }
}
assert.equal(rows.length-1,968);
if (bad.length) { console.error(bad.slice(0,8)); process.exitCode=1; }
