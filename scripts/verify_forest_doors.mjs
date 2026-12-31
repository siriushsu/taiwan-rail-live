// node scripts/verify_forest_doors.mjs --drive --out 資料夾 [--part 1/4]
// node scripts/verify_forest_doors.mjs --out 資料夾
// 第一步實際開車。第二步重建兩種模式的實景，在每扇門的中心與兩邊門框檢查踏面。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { SHUT } from '../drive/core/stopping.js';
import { vehiclesForLine, lineStatus, consistsFor, withConsist } from '../drive/data/vehicles.js';

const args = process.argv.slice(2);
const val = key => args.includes(key) ? args[args.indexOf(key) + 1] : null;
const [part, count] = (val('--part') || '1/1').split('/').map(Number);
const out = val('--out');
assert(out && part >= 1 && part <= count && Number.isInteger(part) && Number.isInteger(count), '請指定 --out 資料夾和有效的分段');
fs.mkdirSync(out, { recursive: true });
const dir = new URL('../drive/data/track/', import.meta.url);
const ids = fs.readdirSync(dir).filter(s => /^(afr-|mrt-Y-|sanying-LB-).*\.json$/.test(s)).map(s => s.slice(0, -5));
const forest = id => id.startsWith('afr-');
const fleet = id => vehiclesForLine(id).flatMap(v => consistsFor(v, id)?.map(c => withConsist(v,c.id)) || [v]);
const key = (id,v) => [id,v.id,v.consistId].filter(Boolean).join('_');
const file = (id,v) => path.join(out, key(id,v)+'.json');
const sideOf = x => ({left:-1,right:1}[x] ?? 0);
const chosen = id => !val('--line') || val('--line').split(',').some(prefix => id.startsWith(prefix));
const jobs = ids.filter(chosen).flatMap(id => fleet(id).map(v=>[id, v]));
assert(jobs.length, '沒有符合的方向或編組');
if (!val('--line')) assert(jobs.length >= 328, '編組或路線缺漏');
if (args.includes('--drive')) {
  const { ride } = await import('./check_drive_trips.mjs');
  for (const [id,v] of jobs.filter((_,i) => i % count === part - 1)) {
    const { stations, legs } = JSON.parse(fs.readFileSync(new URL(id + '.json',dir)));
    const rows = stations.map(({ name, code, side }, k) => ({ k, name, code, side, shut: SHUT.test(name), frames:0, top:0, doors:[] }));
    const { bad, miss } = await ride(id,v,{ from:0, to:legs.length, watch(s) {
      const k = s.leg.index, r = rows[k+1];
      r.frames++;
      r.top = Math.max(r.top, s.v);
      if (Math.abs(s.v) < .001 && Math.abs(s.toStop) <= s.tolerance) r.error = -s.toStop;
      if (s.doors !== 'open') return;
      const at = rows[k + (Math.abs(s.toStop) < Math.abs(s.leg.span)/2 ? 1 : 0)];
      const dir = sideOf(s.doorSide)*(s.leg.reverse ? -1 : 1);
      if (!at.doors.includes(dir)) at.doors.push(dir);
      at.speed = Math.max(at.speed ?? 0, Math.abs(s.v));
      if (at === r) at.actual = -s.toStop;
    } });
    for (const r of rows) {
      if (r.k && (!r.top || r.error == null || !r.shut && r.actual == null)) bad.push(r.name+' 未停妥');
      if (r.shut ? r.doors.length : r.doors.length !== 1 || r.doors[0] !== sideOf(r.side) || r.speed > .001) bad.push(r.name+' 開門側');
    }
    fs.writeFileSync(file(id,v),JSON.stringify({id,car:v.id,consist:v.consistId,bad,miss,rows}));
    console.log(key(id,v), miss.toFixed(3), bad.length ? bad.join('、') : '通過');
    if (bad.length) process.exitCode = 1;
  }
} else await verify();

async function verify() {
  const { open, journey, data, slice, CUT, REACH, measure } = await import('./check_drive_platforms.mjs');
  const { CARS, bogiesOf } = await import('../ride/tra/runtime/modules/outside/cars.mjs');
  const { cars136 } = await import('../ride/tra/runtime/fleet/c137/sizes.mjs');
  const { gatesOf, berthDoors, wide, table } = await import('../ride/runtime/modules/drive/own-doors.js');
  const { loadForm, tintOf } = await import('../ride/tra/runtime/modules/outside/form-data.mjs');
  const local = globalThis.fetch;
  globalThis.fetch = async url => String(url).endsWith('.bin') ? new Response(fs.readFileSync(url)) : local(url);
  const head = '模式,路徑,車種,編組,本線車,站間,起迄,站碼,站名,車頭標m,實停誤差m,車序含機車,門序,行車側,狀態,門寬m,門心m,踏階中心或月台門m,中心差m,前框間隙m,門中間隙m,後框間隙m,前框高差m,門中高差m,後框高差m,備註';
  // --step-offset 只用於額外的容許範圍測試，另存且不覆寫實跑表。
  const probe = val('--step-offset');
  if (probe !== null) assert(val('--line') === 'afr-main-1' && Math.abs(Number(probe))<=1.8);
  const dest = probe === null ? out : path.join(out,'offset-'+Number(probe));
  fs.mkdirSync(dest,{recursive:true});
  const save = fs.createWriteStream(path.join(dest,'doors.csv'));
  const detail = fs.createWriteStream(path.join(dest,'steps.csv'));
  const summary = fs.createWriteStream(path.join(dest,'runs.csv'));
  summary.write('\uFEFF路徑,車種,編組,起點,終點,站間,開門站次,運轉停車,更新次數,最大停車誤差m,異常\n');
  for (const output of [save,detail]) output.write('\uFEFF'+head+'\n');
  const num = x => Number.isFinite(x) ? +x.toFixed(4) : '';
  const totals = {trips:0, scenes:0, sampled:0, opened:0, closed:0, steps:0,bad:0};
  for (const id of ids.filter(chosen)) {
    const track = data(id), last = track.legs.length-1, decks = new Map();
    // 原車實際載入列車模式的月台門，不因借車而移動。
    const ordinary = !forest(id) && open('?line=' + id + '&stop=0');
    const reference = ordinary && track.legs.map((leg,i) => {
      const t = ordinary.trip(i);
      assert(!ordinary.w.stop90.guest && Math.abs(t.stopA-leg.stopA)<.01 && Math.abs(t.stopB-leg.stopB)<.01);
      return [0,1].map(h => gatesOf(t,h).map(g => ordinary.w.stop90.at(id,i+h)-g));
    });
    for (const v of fleet(id)) {
      const result = JSON.parse(fs.readFileSync(file(id,v)));
      const {rows, bad} = result;
      assert.equal(rows.length,last+2);
      summary.write([id,v.id,v.consistId,rows[0].name,rows.at(-1).name,rows.length-1,
        rows.filter(r=>!r.shut).length,rows.filter(r=>r.shut).length,rows.reduce((a,r)=>a+r.frames,0),
        num(result.miss),bad.join('、')].join(',')+'\n');
      assert.deepEqual(bad,[],key(id,v));
      const {page,game,plan,url} = await journey([{dirId:id,first:0,last}],v);
      const real = lineStatus(v,id) === 'real', kit = CARS[v.id] || CARS[v.rideUnit];
      const q = new URL(url,'https://example.test').searchParams;
      const parts = cars136(kit.model,forest(id) ? +q.get('forestCars') : kit.n);
      const tint = kit.form ? tintOf(await loadForm(kit.form),kit.tint) : kit.tint;
      let length = 0;
      const cars = parts.map(p => {
        if (tint) Object.assign(p,typeof tint === 'function' ? tint(p) : tint);
        const bogie = bogiesOf(p), mid = length + p.lengthM/2;
        length += p.lengthM;
        return {mid,half:p.bodyLengthM/2,base:p.base,w:p.width/2,doors:[],
          chord:bogie.chord || Math.max(2,Math.abs(bogie.z[0]-bogie.z.at(-1))/2)};
      });
      if (forest(id)) assert.equal(cars.length,v.cars);
      totals.trips++;
      // 開車的實停位置，另在列車模式上套用同一編組的停車標，沒有跨線借車選單。
      for (const mode of probe === null ? ['開車遊戲','列車模式'] : ['踏階容許範圍試算']) {
        const driving = mode !== '列車模式';
        q.delete('drive');
        const p = driving ? page : forest(id) ? open('?'+q,{...plan,train:'forest-test'}) : real ? ordinary : page;
        for (const [i,g] of game.entries()) {
          const t = p.trip(i);
          let previous = t.stopA;
          if (!driving) for (let sec=0; sec<=t.duration;sec+=.25) {
            const s = t.clock(sec).s, a = t.at(s);
            assert(Number.isFinite(s+a.x+a.y+a.z) && s >= previous-.01 && s <= t.stopB+.01, id+' 站間里程 '+i);
            previous = s;
            totals.sampled++;
          }
          const deckKey = [mode,i].join('/');
          if (!decks.has(deckKey)) {
            const ends = await p.build(t,{detail:true});
            decks.set(deckKey,ends.map((os,half)=>{
              const name = g.stations[half].name, at = half*t.length;
              const steps = ['獨立山','多林','十字路'].includes(name);
              const pitch = steps ? .025 : CUT;
              const d = slice(os,t,at,8,pitch), side = (half ? t.style.to : t.style.from).side;
              const level = steps ? .5175 : SHUT.test(name) ? null :
                measure({t,at,cut:d.cuts,R:d.R,head:0,way:1,car:{cars:[],length:1},door:side}).h;
              return {...d,steps,level,pitch,side};
            }));
          }
          for (const half of [0,1]) {
            const row = result.rows[i+half], at = half*t.length, way = t.reverse23 ? -1 : 1;
            const goal = (half ? t.stopB : t.stopA)-at;
            assert(Math.abs(goal-(half ? g.stopB-g.length : g.stopA))<.01);

            const { name, code, shut } = row;
            const {R,cuts,pitch,steps,level,side} = decks.get(deckKey)[half];
            if (probe !== null && !steps) continue;
            const err = probe !== null ? Number(probe) : driving ? row.actual ?? row.error ?? 0 : 0;
            if (!shut) assert.equal(side,sideOf(row.side));
            const gates = gatesOf(t,half), layout = berthDoors(t,parts,cars.map(c=>c.mid),gates,half);
            if (reference) {
              const ref = reference[i][half];
              assert(gates?.length === ref.length && gates.every((x,j)=>Math.abs(goal-x-ref[j]) < .01));
            }
            const tex = table(parts,layout);
            if (!shut) assert(layout.flat().some(d=>d.open));
            if (forest(id)) {
              assert.equal(layout.flat().length,cars.length-1);
              if (!shut) assert(layout.flat().every(d=>d.open), '林鐵客車缺門 '+key(id,v)+' '+name);
            }
            totals.scenes++;
            for (const [j,set] of layout.entries()) for (const [k,d] of set.entries()) {
              const c = cars[j], part = parts[j], width = wide(part), sign = part.flip ? -1 : 1;
              const slot = 4*(j*1024 + Math.floor((d.own+16)*32));
              assert.equal(tex[slot+2]<0,d.open);
              const z = d.own + tex[slot], center = goal+err-way*(c.mid-sign*z);
              if (d.open) assert(Math.abs(z-d.z)<.02);
              const pos = at+goal+err-way*c.mid, a = t.at(pos+way*c.chord), b = t.at(pos-way*c.chord);
              // 與 own.mjs 相同，以前後轉向架的連線定車身俯仰角，再投到鋼軌的局部座標。
              const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z, flat=Math.hypot(dx,dz), len=Math.hypot(flat,dy);
              for (const dir of [-1,1]) {
                const active = !shut && dir===side && d.open;
                const on = dir===side && !shut;
                const xs = on ? steps ? [-22.6,-11.3,0,11.3,22.6] : gates?.map(gate=>goal-gate) : null;
                const station = xs?.length ? xs.reduce((u,v)=>Math.abs(u-center)<Math.abs(v-center)?u:v) : null;
                const gaps=[],rises=[],bad=[];
                // 連未開門的那一側也保留門框位置，若外面沒有踏面，數值欄留空。
                for (const x of [1,0,-1]) {
                  const along = sign*z+way*x*width/2, right = dir*way*c.w, floor=c.base;
                  const forward = along/len - floor*dy/(flat*len);
                  const [m,l,y] = R.to([(a.x+b.x)/2+dx*forward-dz*right/flat,
                    (a.y+b.y)/2+dy*along/len+floor*flat/len,(a.z+b.z)/2+dz*forward+dx*right/flat]);
                  const cut = cuts[Math.round((REACH+m)/pitch)] || [];
                  const all = cut.map(([a,b,h])=>dir>0?[a,b,h]:[-b,-a,h])
                    .filter(([a,b,h])=>b>1 && a<3.6 && Math.abs(h-level)<(steps ? .02 : .15));
                  const face = all.filter(([a,b])=>b-a>(steps ? .06 : .5)).sort((a,b)=>b[2]-a[2])[0];
                  if (!face) {
                    gaps.push(null);rises.push(null);
                    if (active) bad.push('門框下無踏面');
                    continue;
                  }
                  const edge = Math.min(...all.filter(f=>Math.abs(f[2]-face[2])<.04).map(f=>f[0]));
                  const gap=edge-l*dir, rise=face[2]-y;
                  gaps.push(gap);rises.push(rise);
                  if (active) {
                    if (gap<0 || gap>.45) bad.push('門縫');
                    if (rise<(forest(id)?-.55:-.2) || rise>(forest(id)?-.25:.05)) bad.push('高差');
                    if (steps && Math.abs(m-station)>2.4) bad.push('超出踏板');
                  }
                }
                if (active && steps) {
                  totals.steps++;
                  if (Math.abs(err)>1.8 || Math.abs(center-err-station)>.02) bad.push('停標');
                }
                if (active && gates && Math.abs(center-err-station)>.27) bad.push('門位');
                if (active) totals.opened++; else totals.closed++;
                if (bad.length) totals.bad++;
                const note = bad.length ? [...new Set(bad)].join('、') : shut ? '運轉停車' : dir!==side ? '非開門側' : !active ? '原本未配對月台門' : steps ? '踏階' : '鋪面';
                const values = [mode,id,v.id,v.consistId,real?'是':'否',i,half?'進站':'出站',code,name,num(goal),num(err),j+1,k+1,
                  dir>0?'右':'左',active?'開':'關',num(width),num(center),num(station),station==null?'':num(center-station),
                  ...gaps.map(num),...rises.map(num),note];
                if (steps) detail.write(values.join(',')+'\n');
                if (!save.write(values.join(',')+'\n')) await new Promise(resolve=>save.once('drain',resolve));
              }
            }
          }
        }
      }
    }
    console.log(id,JSON.stringify(totals));
  }
  save.end(); detail.end(); summary.end();
  assert.equal(totals.trips,jobs.length);
  if (!val('--line')) {
    assert(totals.steps >= 2160);
    assert(totals.opened >= 29082);
  }
  if (probe !== null) assert(totals.steps >= 1080);
  if (totals.bad) process.exitCode=1;
}
