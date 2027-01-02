// 直通車跨線時沿用起站那條線的場景包，包裡只有自己那條線的隧道洞口、洞頂山體；開進別條線，隧道就變成一根浮著的管子。
//   一、把各包的表集合成一份 ride/tra/runtime/modules/tunnel/ports.js（進別條線時才下載，見 ride/tra/runtime/trip/ports.mjs）。
//   二、場景包查不到自己的表時改查那一份（場景包是打包產物，沒有原始碼可重建，直接改 ride/tra/packs）。
//   三、六家、成追、沙崙三包原本沒有畫洞口的程式，從縱貫線南段那一包搬過去（見 graft）；洞口表只留臺南四段（patch_ride_tainan.mjs 要求每包都有），其餘查一那份。
// 用法：node scripts/patch_ride_ports.mjs [--write]   不加 --write 只檢查：表不齊、或有包還沒接就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';
import { LEGS } from './patch_ride_tainan.mjs';

const OUT = 'ride/tra/runtime/modules/tunnel/ports.js', HEAD = 'globalThis.ports134=';
const GET = '(!(globalThis.b7?.applied?.length>0))return schedules134[k];const m=t.sched134g90??={};return m[k]??=schedules134[k]?.map(';
const SHARED = '(schedules134[k]??globalThis.ports134?.rows[k])';
const EDITS = [
  [GET, GET.replaceAll('schedules134[k]', SHARED)],
  ['new Map(twin134[key]||[])', 'new Map(twin134[key]||globalThis.ports134?.twins[key]||[])'],
  ["schedules134[trip.id+'/'+trip.i]", "(schedules134[trip.id+'/'+trip.i]??globalThis.ports134?.plain(trip.id+'/'+trip.i))"],
];
const RAILS = 'globalThis.curve90.physical(t,n):t;', OPEN = 't=globalThis.ports134?.open(n,t)??t;';
const count = (s, x) => s.split(x).length - 1;

function table(src, name) {
  const at = src.indexOf(name + '={');
  if (at < 0) return {};
  const from = at + name.length + 1; let i = from + 1, depth = 1;
  while (depth) { const c = src[i++]; if (c === '{') depth++; else if (c === '}') depth--; }
  return JSON.parse(src.slice(from, i));
}
// 同一段在上下行兩包裡偶爾不同，取跑那個方向的那一包
const routes = root => { const w = {}; new Function('window', 'globalThis', fs.readFileSync(path.join(root, 'ride/tra/routes.js'), 'utf8'))(w, w); return w.rideRoutes.routes; };
export function collect(root) {
  const rows = {}, twins = {}, open = {};
  for (const [id, { pack }] of Object.entries(routes(root)).sort(([a], [b]) => a < b ? -1 : 1)) {
    const src = fs.readFileSync(path.join(root, 'ride/tra/packs', pack + '.js'), 'utf8'), mine = ([k]) => k.split('/')[0] === id;
    for (const [k, list] of Object.entries(table(src, 'const schedules134')).filter(mine)) rows[k] = list.map(j => j.ports ? j : portals(j));
    Object.assign(twins, Object.fromEntries(Object.entries(table(src, 'twin134')).filter(mine)));
    Object.assign(open, Object.fromEntries(Object.entries(table(src, 'open134Table')).filter(mine).map(([k, v]) => [k, v.map(x => x.slice(0, 2))])));
  }
  return { rows, twins, open };
}
// 平溪線的表只有起迄，補成跟別條線一樣有兩個洞口的寫法
const portals = j => ({ ...j, n: j.n + 9000, tunnel: j.n + 9000, flat: null, full: true,
  ports: [[1, j.start], [-1, j.end]].map(([sign, s], k) => ({ num: 18000 + j.n * 2 + k, s, sign, dist: j.end - j.start, span: 0, method: 'D', lid: 'green' })) });


// 三包的主程式跟縱貫線南段同一份原始碼，只差打包後的變數名與畫洞口的那些接點。[原文, 改成, 該有幾處]；
// «x» 代表一個變數名，同一條裡同名要相同；大寫的從 NAMES 那幾句找。
const NAMES = [
  'function «MEADOW»(){if(«q»)return «q»;let n=256,t=n*n,e=',
  '.span(«PAIR»,[«t»(«p»,«LEFT»),«P»,«Z»],[«t»(«V»,«LEFT»),«j»,«i»],«z»,[«t»(«p»,«RIGHT»),«t»(«V»,«RIGHT»)])};',
  'function k(«FROM»){let «TO»=«FROM»+«M»,«Q»=new «G»;«Q».name="section",n.add(«Q»);',
  'globalThis.pave90=Promise.all([«f»(«q»,«EAST»,«NORTH»,«t»,',
  ',height:«HEIGHT»},«l»]=await «z»;n.roofGround?.(«HEIGHT»)',
];
const RIM = 'rim134(t,«p».s,«j»)??(«j»%4?"#aaa697":"#beb8a5")', POINTS = ['n.points(Math.max(-140-window.tail90.back,«d»*2e3-1200),Math.min(r+230,(«d»+1)*2e3+1200))', 'n.points(Math.max(-140,«d»*2e3-1200),Math.min(r+230,(«d»+1)*2e3+1200))'];
const PARTS = [
  // 遠近裁切、鏡頭圖層
  ['(!«o».frustumCulled||«Q».intersectsObject(«o»))){let «a»=«s».update(«o»),', '(!«o».frustumCulled||«Q».intersectsObject(«o»)&&(!«o».daliNear134||«o».daliNear134(«Q».planes[5])))){let «a»=«s».update(«o»),', 1],
  ['.visible=!1,«k»(null),«t».shadowMap.autoUpdate=!1,«t».setRenderTarget(«r»),«t».clear(),«t».render(«n»,«f»)', '.visible=!1,«k»(null),(«f».layers.mask&1)&&«f».layers.enable(29),«t».shadowMap.autoUpdate=!1,«t».setRenderTarget(«r»),«t».clear(),«t».render(«n»,«f»)', 1],
  ['.fog.color.lerp(«b»,«h».deep)),window.trip23.orient(«g»,', '.fog.color.lerp(«b»,«h».deep)),«g».layers.enable(28),window.trip23.orient(«g»,', 1],
  // 地景：洞頂的路抬高、地面讓出洞口、洞頂山體
  [',«w»=[],R=new Map;for(let «k» of u){let', ',«w»=[],R=new Map;m.userData.decks134=«w»;for(let «k» of u){let', 2],
  ['globalThis.b90?.cross?.(«o»,«G»,«O»,«H»))}', 'globalThis.b90?.cross?.(«o»,«G»,«O»,«H»)),(«G»!=null&&«o».kind134?.()===2&&Math.max(«O».top,«H».top)>=«G»-1.4&&(«O».top=Math.max(«O».top,«G»+8.4),«H».top=Math.max(«H».top,«G»+8.4)))}', 2],
  ['«A».p90=()=>«u»,«A».conflicts=', '«A».p90=()=>«u»,«A».kind134=()=>«u»?.[3],«A».conflicts=', 2],
  ['?[«R»-10,«R»,(«R»+«U»)/2,«U»,«U»+10].map(«r».boreOffset):[0]', '?(«r».span29?«r».span29([«R»-10,«R»,(«R»+«U»)/2,«U»,«U»+10].map(«r».boreOffset),«R»,«U»):[«R»-10,«R»,(«R»+«U»)/2,«U»,«U»+10].map(«r».boreOffset)):[0]', 2],
  ['(n,t,e,«I»,«N»,«A»,«g»,r.low),delete «I».fronts45', '(n,t,e,«I»,«N»,«A»,(r.slot134?r.slot134(«g»,t,e,_):«g»),r.low),delete «I».fronts45', 1],
  [`«t»=${POINTS[0]},r$13=window.tail90.back?${POINTS[1]}:«t»;`, `«t»=spine134(n,${POINTS[0]},«EAST»,«NORTH»),r$13=window.tail90.back?spine134(n,${POINTS[1]},«EAST»,«NORTH»):«t»;`, 1],
  ['n.tiles=«n»,«h».add(«q»),«L»=«q»,«C»=«d»,«z»=null', 'n.tiles=«n»,apply134(n,«q»,«EAST»,«NORTH»,«HEIGHT»,«d»),«h».add(«q»),«L»=«q»,«C»=«d»,«z»=null', 1],
  // 洞身：左右開多寬、鄰股補接
  ['(n,t,e,a,i){let o=[null,null],r=[],{runs:s,types:d}=t.physical;', '(n,t,e,a,i){t.kit134={T:n,Grove:Rt,meadow:«MEADOW»};let o=[null,null],r=[],{runs:s,types:d}=t.physical;', 1],
  ['{let n=[],t=[],e=[],a=[],i=new «K»;return{span(', '{let n=[],t=[],e=[],a=[],i=new «K»;return{face134(q134,c134){const base134=n.length/3;i.set(c134);for(const v134 of q134){n.push(v134[0],v134[1],v134[2]);t.push(v134[3]/7.68,-134);a.push(i.r,i.g,i.b)}e.push(base134,base134+1,base134+2,base134+2,base134+1,base134+3)},span(', 1],
  ['R=«g»(window.rideRoutes?.rail1221?.(t)||t),', 'R=bindOpening134(t,«g»(window.rideRoutes?.rail1221?.(t)||t)),', 1],
  ['«j».next=s.neighbors(«c»,«j»),t.rail1221', '«j».next=t.pair134(«c»,«j»,s.neighbors(«c»,«j»)),t.rail1221', 1],
  ['.next.find(«i»=>«i».rail1221||Math.abs(', '.next.find(«i»=>«i».rail1221||«i».twin134||Math.abs(', 1],
  ['(«s».rail1221||Math.abs(«s».delta)<(_==="box"?6.25:5.85))&&', '(«s».twin134||(«s».rail1221||Math.abs(«s».delta)<(_==="box"?6.25:5.85)))&&', 1],
  ['=>(«i».path===«s».path||«i».splice1221&&«i».splice1221===«s».splice1221))', '=>(«i».path===«s».path||«i».splice1221&&«i».splice1221===«s».splice1221)||«i».twin134&&«s».twin134)', 2],
  ['«u»=«i»?2.8:_==="mountain_rail"?3:«b»?2.75:_==="narrow"?2.1:2.5,«S»=«i»?1.8:A?4:l?2.4:2.6,', '«u»=«i»?2.8:_==="mountain_rail"?3:«b»?2.75:_==="narrow"?2.1:2.5,«S»=«i»?1.8:A?4:l?2.4:2.6,__s134=t.lining134??=({flat:«b»,r:«u»,spring:«b»?6.5:«S»}),', 1],
  ['(«g»,«p»)=>«p».shift+(«u»+«p».extra)*(«g»/«u»),', '(«g»,«p»)=>arch134(«g»,«p»,«u»),', 1],
  // 洞門圈、分隔柱
  ['«d».add(«p»,«P»,«V».shift+(«u»+«V».extra+.25)*Math.cos(«z»),«S»+(«u»+.25)*Math.sin(«z»),0,.54,(«u»+«V».extra+.54)*Math.PI/24,.68,«j»%4?"#aaa697":"#beb8a5",«z»)}',
    `«d».add(«p»,«P»,(«V».mix?(«z»<Math.PI/2?«V».hi:«V».lo)+(«u»+.25)*Math.cos(«z»):«V».shift+(«u»+«V».extra+.25)*Math.cos(«z»)),«S»+(«u»+.25)*Math.sin(«z»),0,.54,(«u»+(«V».mix?0:«V».extra)+.54)*Math.PI/24,.68,(${RIM}),«z»);if(«V».door)«d».add(«p»,«P»,(«z»<Math.PI/2?«V».lo:«V».hi)+(«u»+.25)*Math.cos(«z»),«S»+(«u»+.25)*Math.sin(«z»),0,.54,(«u»+(«V».mix?0:«V».extra)+.54)*Math.PI/24,.68,(${RIM}),«z»);if(«V».mix&&«z»>Math.PI*11/24&&«z»<Math.PI/2)ring134(«d»,«p»,«P»,«V»,«u»,«S»,(${RIM}))}`, 1],
  ['«d».add(«p»,«P»,«V».shift+«j»*(«u»+«V».extra+.26),«S»/2-.2,0,.54,«S»+.4,.68,"#a09d91")}', '«d».add(«p»,«P»,«V».shift+«j»*(«u»+«V».extra+.26),«S»/2-.2,0,.54,«S»+.4,.68,(rim134(t,«p».s,-1)??"#a09d91"))}', 1],
  ['let «p»=Math.PI*«g»/18;«v»(«K»,...«D»(«p»),...«D»(«p»+Math.PI/18),"#e2e3e5",1152-768*«g»/18,1152-768*(«g»+1)/18)}',
    'let «p»=Math.PI*«g»/18;if(«g»===9&&(«LEFT».mix||«RIGHT».mix)){«v»(«K»,1e-12,«D»(Math.PI/2)[1],-1e-12,«D»(Math.PI/2)[1],"#e2e3e5",790,746);«v»(«K»,-1e-12,«D»(Math.PI/2)[1],...«D»(«p»+Math.PI/18),"#e2e3e5",1152-768*«g»/18,1152-768*(«g»+1)/18);pier134(J,«PAIR»,«LEFT»,«RIGHT»)}else «v»(«K»,...«D»(«p»),...«D»(«p»+Math.PI/18),"#e2e3e5",1152-768*«g»/18,1152-768*(«g»+1)/18)}', 1],
  ['.done(«Q»,«l»),«Y»);return «Q»}', '.done(«Q»,«l»),«Y»);return daliSection134(t,«Q»,«FROM»,«TO»),«Q»}', 1],
];
const HOLE = /«(\w+)»/, TABLES = ['const schedules134', 'twin134', 'open134Table'];
// 樣板變成正規式：名字第一次出現時抓下來，之後要一模一樣
function pattern(text) {
  const names = [];
  const body = text.split(HOLE).map((x, i) => i % 2 ? (names.includes(x) ? `\\${names.indexOf(x) + 1}(?![\\w$])` : (names.push(x), '(?<![\\w$])([\\w$]+)')) : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
  return { re: new RegExp(body, 'g'), names };
}
const found = (src, text) => { const { re, names } = pattern(text); return [...src.matchAll(re)].map(m => [m, Object.fromEntries(names.map((n, i) => [n, m[i + 1]]))]); };
export function graft(src, donor) {
  const known = {};
  for (const text of NAMES) { const hit = found(src, text); if (hit.length !== 1) throw Error(`變數名有 ${hit.length} 處：${text.slice(0, 60)}`); Object.assign(known, hit[0][1]); }
  for (const [from, to, n] of PARTS) {
    const hit = found(src, from); if (hit.length !== n) throw Error(`應該有 ${n} 處，找到 ${hit.length} 處：${from.slice(0, 60)}`);
    for (const [m, own] of hit.reverse()) src = src.slice(0, m.index) + to.split(HOLE).map((x, i) => i % 2 ? own[x] ?? known[x] : x).join('') + src.slice(m.index + m[0].length);
  }
  const main = '\n(()=>{var ', at = src.indexOf(main), top = donor.indexOf('(()=>{const schedules134={'), end = src.lastIndexOf('*/') + 2;
  if (at < 0 || top < 0 || end < 2 || src.split(main).length !== 2) throw Error('主程式的頭尾跟預期不同，先看過再改');
  let head = donor.slice(top, donor.indexOf(main));
  for (const name of TABLES) { const i = head.indexOf(name + '={'); if (i < 0) continue; const all = table(head, name), keep = Object.fromEntries(LEGS.filter(k => all[k]).map(k => [k, all[k]])); head = head.slice(0, i) + name + '=' + JSON.stringify(keep) + head.slice(i + name.length + 1 + JSON.stringify(all).length); }
  return src.slice(0, at + 1) + head + src.slice(at, end) + '\n})();' + src.slice(end);
}

export const fix = (src, donor) => {
  if (!src.includes('const schedules134={')) src = graft(src, donor);
  let n = 0;
  for (const [from, to] of EDITS) { src = src.replaceAll(to, () => from); n += count(src, from); src = src.replaceAll(from, () => to); }
  if (!n) throw Error('找不到讀洞口表的地方，先看過再改');
  if (count(src, RAILS) !== 1) throw Error('股道資料的接點不是剛好一處，先看過再改');
  return src.includes(RAILS + OPEN) ? src : src.replace(RAILS, () => RAILS + OPEN);
};

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_ports.mjs [--write]'); process.exit(2); }
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), file = path.join(root, OUT);
  const donor = fs.readFileSync(path.join(root, 'ride/tra/packs', routes(root)['tra-west-south-a'].pack + '.js'), 'utf8');
  const data = collect(root), text = HEAD + JSON.stringify(data) + ';\n', stale = !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text;
  if (write && stale) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
  const { changed, total } = repack(root, [['ride/tra/packs', /./]], src => fix(src, donor), write);
  console.log(`洞口表 ${Object.keys(data.rows).length} 段${stale ? (write ? '（已重寫）' : '（跟場景包不一致）') : ''}；${write ? '已改' : '還沒接'} ${changed} 包，共 ${total} 包`);
  if (!write && (changed || stale)) process.exitCode = 1;
}
