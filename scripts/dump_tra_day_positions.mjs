// 把地圖一整天每一秒、每一班台鐵車的位置倒成檔案，供車窗驗收離線重算。
// 位置只呼叫畫面用的 trainPos()，輪詢、誤點、派股都走產品自己的程式，不另寫一套。
//
//   node scripts/dump_tra_day_positions.mjs --date 2026-12-16 --input <封包.jsonl> --static <靜態輸入目錄> --out <輸出目錄> [--hours 8-9]
//
// 輸出 <日期>.json（班次、編組長、實體路線清單）與 <日期>.bin（逐筆位置，依班次再依秒數排列）。
// 每筆 16 bytes：秒 u32、里程 f32、班表時刻 f32、路線序 u16、旗標 u16（站序×4＋停站×1＋編組反向×2）。
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {parseArgs} from 'node:util';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {values:A}=parseArgs({options:{date:{type:'string'},input:{type:'string'},static:{type:'string'},out:{type:'string'},hours:{type:'string',default:'0-24'},playwright:{type:'string'}}});
if (!/^\d{4}-\d\d-\d\d$/.test(A.date||'') || !A.input || !A.out) throw Error('需要 --date、--input、--out');
const [H0,H1]=A.hours.split('-').map(Number);
const load=createRequire(A.playwright || import.meta.url);
let chromium;
try { ({chromium}=load('playwright')); } catch { ({chromium}=load('playwright-core')); }

const midnight=Date.parse(A.date+'T00:00:00+08:00');
const rows=readFileSync(A.input,'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));
if (rows.length!==1440 || rows.some((r,i)=>r.t*1000!==midnight+i*60000 || !Array.isArray(r.body?.trains))) throw Error('封包需涵蓋整天 1,440 分鐘');

const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp'};
const server=createServer((q,r)=>{
  const u=new URL(q.url,'http://x');
  if (u.pathname.startsWith('/api/')) {
    r.setHeader('content-type','application/json');
    return r.end(u.pathname==='/api/thsr-schedule' ? readFileSync(path.join(ROOT,'data/thsr_schedule_dense.json')) : '{}');
  }
  let f=path.join(ROOT,decodeURIComponent(u.pathname));
  // 只換回測服務日的班表與跑段，路網與程式都用受測版本。
  if (A.static && /^\/data\/tra_(schedule_dense|run_profiles|pass_obs|pass_obs_model|gps_runs|track_sections|overtake_tracks)\.json$/.test(u.pathname)) {
    const s=path.join(A.static,u.pathname);
    if (existsSync(s)) f=s;
  }
  if (existsSync(f) && statSync(f).isDirectory()) f=path.join(f,'index.html');
  if (!path.resolve(f).startsWith(ROOT) && !f.startsWith(A.static||'\0') || !existsSync(f)) { r.statusCode=404; return r.end('nf'); }
  r.setHeader('content-type',MIME[path.extname(f)]||'application/octet-stream');
  r.end(readFileSync(f));
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port;

const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1280,height:900},locale:'zh-TW'});
await context.addInitScript(()=>localStorage.setItem('trainmap-howto-seen','1'));
const page=await context.newPage(), errors=[], start=new Date(A.date+'T12:00:00+08:00');
page.on('pageerror',e=>errors.push(e.message));
await page.clock.install({time:start});
await page.route('**/*',r=>r.request().url().startsWith(base) ? r.fallback() : r.abort());
await page.route('**/api/delay-stats*',r=>r.abort());
await page.route('**/*tra-live*',r=>r.abort());
await page.goto(base+'/?g=all&scene=3d&lang=zh-TW&at=24.6,121.8&z=13&t=09:56');
await page.waitForFunction(()=>state.ready && state.trains?.length>0 && window.railIslandPhysical,null,{timeout:180000});
await page.clock.pauseAt(new Date(start.getTime()+60000));

const info=await page.evaluate(midnight=>{
  const roster=state.trains.filter(t=>t.sys==='tra_sched' && !t.loop);
  state.playing=state.clockAtNow=true;
  state.simSec=0; state.live=null;
  _blockHold.clear(); _blockGap.clear(); _blockPrevD.clear(); _blockCapped.clear(); _blockSim=null;
  _easedShift.clear(); _traLiveStationObs.clear(); _traGateEp.on=false;
  Date.now=()=>midnight+state.simSec*1000;
  Object.defineProperty(performance,'now',{configurable:true,value:()=>state.simSec*1000});
  const routes=new Map(), list=[];
  window.__hour=(from,inputs)=>{
    const out=[], fresh=[];
    for (let s=from;s<from+inputs.length*60;s++) {
      state.simSec=s;
      if (!(s%60)) { applyTraLivePayload(inputs[(s-from)/60]); noteClockSkew(Date.now()); }
      if (!liveActive()) throw Error('即時模式未生效 '+s);
      updateBlockHolds();
      for (let i=0;i<roster.length;i++) {
        const p=trainPos(roster[i],s);
        if (!p) continue;
        if (!p.physical) throw Error('沒有實體股道 '+roster[i].train);
        let r=routes.get(p.route.id);
        if (r==null) { routes.set(p.route.id,r=list.length); list.push(p.route.id); fresh.push(p.route.id); }
        out.push(i,s,p.chainageM,p.rawTime,r,p.stopIndex*4+(p.dwell?1:0)+(p.formationFacing<0?2:0));
      }
    }
    // 走二進位送回，避免一小時幾十萬筆逐一序列化。
    const n=out.length/6, bytes=new Uint8Array(n*18), v=new DataView(bytes.buffer);
    for (let k=0,o=0;k<n;k++,o+=18) {
      const j=k*6;
      v.setUint16(o,out[j],true); v.setUint32(o+2,out[j+1],true); v.setFloat32(o+6,out[j+2],true);
      v.setFloat32(o+10,out[j+3],true); v.setUint16(o+14,out[j+4],true); v.setUint16(o+16,out[j+5],true);
    }
    let text='';
    for (let k=0;k<bytes.length;k+=32768) text+=String.fromCharCode.apply(null,bytes.subarray(k,k+32768));
    return {n,fresh,data:btoa(text)};
  };
  return roster.map(t=>({no:String(t.train),day:t._rday||'',prev:!!t.stops._prevNight,type:t.typeName||'',car:t.carName||'',
    len:railIslandPhysical.formationLengthM(t),dir:t.dir??null,
    stops:t.stops.map(s=>[s.name,s.arrSec,s.depSec,s.stop===false?0:1,s._plannedDwell?1:0])}));
},midnight);

const per=info.map(()=>[]), routes=[];
let total=0;
for (let h=H0;h<H1;h++) {
  const b=await page.evaluate(([s,x])=>__hour(s,x),[h*3600,rows.slice(h*60,h*60+60).map(r=>r.body)]);
  routes.push(...b.fresh);
  const buf=Buffer.from(b.data,'base64');
  if (buf.length!==b.n*18) throw Error('位置資料長度不符');
  for (let o=0;o<buf.length;o+=18) per[buf.readUInt16LE(o)].push(buf.subarray(o+2,o+18));
  total+=b.n;
  if (h%6===5) console.log(A.date,h+1,'小時',total,'筆');
}
if (errors.length) throw Error('網頁錯誤 '+errors.join(' | '));
mkdirSync(A.out,{recursive:true});
let at=0;
const trains=info.map((t,i)=>{ const row={...t,from:at,count:per[i].length}; at+=per[i].length; return row; });
writeFileSync(path.join(A.out,A.date+'.bin'),Buffer.concat(per.flat()));
writeFileSync(path.join(A.out,A.date+'.json'),JSON.stringify({date:A.date,positions:total,routes,trains}));
console.log(A.date,'完成',trains.length,'班',total,'筆',routes.length,'條路線');
server.close();
await Promise.race([browser.close(),new Promise(done=>setTimeout(done,15000))]);
process.exit(0);
