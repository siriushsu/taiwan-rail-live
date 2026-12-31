// node scripts/verify_metro_station_tracks.mjs [方向前綴] [--part 1/5] --out 資料夾
// 兩種模式分開建站，實測站心、兩側 8 m、靠月台兩端的兩條軌頂。接軌點不可重算一股。
import fs from 'node:fs';
import path from 'node:path';
import {open,journey,trio,data,dirIds,vehiclesForLine,value} from './check_drive_platforms.mjs';
import {vertices} from './lib/ride_rail_vertices.mjs';

// 僅計同一層站區。異層與鄰近機廠另列。南勢角計入緊鄰營運股的六條庫線。
function expected(id,code,ds,edge) {
  if (code==='O01') return ds===(id.endsWith('-a')?-edge:edge) ? 2 : 8;
  if (code==='A1') return ds===(id.endsWith('-a')?-edge:edge) ? 4 : 5;
  if (['A3','A8','A9','A11','A17'].includes(code) || (code==='R22'&&id.startsWith('mrt-'))) return 4;
  if (['C23','C32','K06'].includes(code)) return 3;
  if (['BL06','O02','O03','O13','G03A'].includes(code)) return 1;
  return 2;
}
function check({id,mode,code,name,i,cuts}) {
  const edge=cuts.at(-1).ds;
  for(const {ds,seen} of cuts) {
    if (!seen.some(n=>n[1]===0)||seen.length!==expected(id,code,ds,edge)) {
      console.error(id,mode,i,name,ds,'預期',expected(id,code,ds,edge),'實有',seen);
      process.exitCode=1;
    }
  }
}
const out = value('--out');
if (out) fs.mkdirSync(out,{recursive:true});
for (const id of dirIds.filter(id => /^(mrt|krtc|ntalrt|ntdlrt|tymc|tmrt|sanying)-/.test(id))) {
  if (process.argv.includes('--recheck')) {
    const records = JSON.parse(fs.readFileSync(path.join(out,id+'.json')));
    const n = data(id).legs.length * (id.startsWith('tymc-')?8:4);
    if (records.length !== n) throw Error(id+' 場景數量不符');
    records.forEach(check);
    continue;
  }
  const route = data(id), last = route.legs.length - 1, result = [];
  const cars = id.startsWith('tymc-') ? vehiclesForLine(id).filter(x=>/^airport(local|express)$/.test(x.id)) : [trio(id)[0].v];
  for (const v of cars) for (const mode of ['ride','drive']) {
    const page = mode === 'ride' ? open('?line=' + id + '&stop=0&unit=' + v.rideUnit,null)
      : (await journey([{dirId:id,first:0,last}],v)).page;
    const api = page.w.RideCrossovers, original = api.draw;
    for (let i = 0; i <= last; i++) {
      const trip = page.trip(i), sections = new Map();
      api.draw = (t,rs) => { original(t,rs); for (const r of rs) sections.set(r.s,r); };
      const {list,draw} = await page.build(trip,{rails:true});
      for (const half of [0,1]) {
        const k = i + half, {code,name} = route.stations[k];
        const s0 = half ? trip.length : 0, stop = 2*Math.round(s0/2);
        draw(s0);
        const measure = vertices(list);
        const end = half ? trip.style.to : trip.style.from;
        const edge = Math.max(12,2*Math.floor((end.cap-8)/2));
        const cuts = [];
        for (const ds of [-edge,-8,0,8,edge]) {
          const r = sections.get(stop+ds), seen = [], missing = [];
          if (!r) throw Error(id + ' ' + name + ' 無 ' + ds + ' m 斷面');
          for (const n of [r,...r.next]) {
            const type = n===r ? trip.style.at(r.s) : n.type;
            const rubber = id.startsWith('mrt-BR-');
            const err = Math.max(...[-1,1].map(sign => {
              const d = sign * (rubber ? 1.4 : (type.gauge || 1435)/2000);
              return measure(n.x+d*n.cs,n.y+(rubber?.2:.002),n.z-d*n.sn);
            }));
            const item = [type.way,+(n.delta??0).toFixed(2),+(n.y-r.y).toFixed(2)];
            if (err >= .012) missing.push(item);
            else if (!seen.some(x=>Math.abs(x[1]-item[1]) < .25 && Math.abs(x[2]-item[2]) < .25)) seen.push(item);
          }
          cuts.push({ds,seen,missing});
        }
        result.push({id,mode,car:v.id,i,k,half,code,name,cuts});
        check(result.at(-1));
      }
      api.draw = original;
      if (out) fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(result));
    }
  }
  console.log(id,result.length,'個進出站場景');
}
