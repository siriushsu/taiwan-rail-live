// node scripts/verify_afr_station_loops.mjs
// 實際執行兩個入口的車包。進出站各建一次實軌與 b90 岔軌，量測兩條鋼軌的軌頂。
import assert from 'node:assert/strict';
import {open, journey, data, trio} from './check_drive_platforms.mjs';
import {vertices} from './lib/ride_rail_vertices.mjs';

const loops = [
  ['梨園寮','1216098262','813657042', 1,-66.54,126.87],
  ['多林','229548214','1216098263',-1,-75.61,82.65],
  ['十字路','1549623059','1216098264',-1,-89.47,34.36],
];

let sections = 0, tips = 0, rails = 0;
for (const direction of [1,-1]) {
  const id = 'afr-main-1-' + (direction > 0 ? 'a' : 'b');
  const track = data(id), car = trio(id)[0].v;
  for (const mode of ['ride','drive']) {
    const p = mode === 'ride' ? open('?line='+id,null)
      : (await journey([{dirId:id, first:0, last:track.legs.length-1}], car)).page;
    p.w.HTMLCanvasElement = class {}; // b90 只用此型別辨別橋面貼圖。
    for (const [name, own, other, side, lo, hi] of loops) {
      const index = track.stations.findIndex(s => s.name === name);
      assert(index > 0);
      for (const i of [index-1,index]) {
        const label = [mode,id,name,i].join(' '), t = p.trip(i);
        const e = index === i ? t.style.from : t.style.to, at = index === i ? 0 : t.length;
        assert.equal(t.style.at(at).way,own,label);
        assert.equal(e.side,-direction,label);
        assert.equal(track.stations[index].side,direction === 1 ? 'left' : 'right',label);
        const next = s => t.style.neighbors(s,t.style.crossSection(s)).filter(n => n.type.way === other);
        assert.equal(next(at).length,1,label);
        const [mid] = next(at);
        assert(mid.delta * direction * side > 2.5,label);
        const {list,draw} = await p.build(t,{rails:true});
        const scene = list[0].parent;
        p.w.b90.mount(scene,t);
        draw(at);
        scene.onBeforeRender();
        const dist = vertices(list);
        const forks = list.filter(o => o.name === 'railTurnouts' && o.visible);
        assert.equal(forks.length,1,label);
        const g = forks[0].geometry.attributes.position;
        const near = (x,y,z) => {
          let d = Infinity;
          for (let k=0; k<g.count; k++) d = Math.min(d, Math.hypot(g.getX(k)-x,g.getY(k)-y,g.getZ(k)-z));
          return d;
        };
        const measure = (rail,lookup,h) => {
          for (const x of [-.381,.381]) {
            const d = lookup(rail.x+rail.cs*x,rail.y+h,rail.z-rail.sn*x);
            assert(d < .012,label+' 軌頂偏差 '+d);
            rails++;
          }
        };
        const [start,end] = [mid.path[0][3]-t.a.s,mid.path.at(-1)[3]-t.a.s];
        const expected = direction > 0 ? [lo,hi] : [-hi,-lo];
        const ends = [];
        for (const [tip,sign,k] of [[start,1,0],[end,-1,1]]) {
          assert(Math.abs(tip-at-expected[k])<.03,label);
          const marks = track.turnouts.filter(([m]) => Math.abs(m-track.stations[index].m-(tip-at))<2.61);
          assert.equal(marks.length,1,label);
          const s0 = 2*Math.round(tip/2);
          let m = s0;
          while (Math.abs(m-s0)<40 && !(Math.abs(next(m)[0]?.delta)>=1.45)) m+=2*sign;
          assert(Math.abs(m-s0)<40,label);
          // 岔軌收束到正線的首格容許取整及共軌格，外端須貼到已畫側線。
          let hit = false;
          for (let j=-1; j<=2; j++) {
            const r = t.style.crossSection(s0+2*j*sign);
            if (near(r.x+.381*r.cs,r.y+.001,r.z-.381*r.sn)<.012) {
              measure(r,near,.001);
              hit = true;
              break;
            }
          }
          assert(hit,label+' 道岔未接本線 '+tip);
          measure(next(m)[0],near,.001);
          ends.push(m);
          tips++;
        }
        for (let s=ends[0];s<=ends[1];s+=2) {
          const [n] = next(s);
          assert(n && n.delta*side*direction >= 1.45,label+' 會車線中斷 '+s);
          measure(n,dist,.002);
          measure(t.style.crossSection(s),dist,.002);
        }
        sections++;
      }
    }
  }
}
assert.equal(sections,24);
assert.equal(tips,48);
console.log(sections,'個進出站場景，',tips,'個道岔，',rails,'個軌頂測點通過');
