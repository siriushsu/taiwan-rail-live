// 實建南勢角中和機廠及衛武營止衝線，檢查每 2 m 軌頂、六個分岔及兩向九座車擋。
import assert from 'node:assert/strict';
import {open, journey, trio, data, put} from './check_drive_platforms.mjs';
import {vertices} from './lib/ride_rail_vertices.mjs';

for (const line of ['mrt-O_XINZHUANG','mrt-O_LUZHOU','krtc-KO']) for (const dir of ['a','b']) {
  const id = line + '-' + dir, last = data(id).legs.length - 1, v = trio(id)[0].v;
  const depot = line !== 'krtc-KO', ways = depot ? [818786407,818786408,818786409,818786410,818786411,818786412] : [1063814138];
  const sign = dir === 'a' ? 1 : -1;
  for (const mode of ['drive','ride']) {
    const p = mode === 'ride' ? open('?line=' + id + '&stop=0&unit=' + v.rideUnit, null)
      : (await journey([{dirId:id, first:0, last}],v)).page;
    const st = p.w.catalog.find(q => q.id === id).stations;
    const i = st.findIndex((s,k) => [s.name,st[k+1]?.name].includes(depot ? '南勢角' : '衛武營')
      && [s.name,st[k+1]?.name].includes(depot ? '景安' : '鳳山西站'));
    const t = p.trip(i), rows = new Map(), api = p.w.RideCrossovers, original = api.draw;
    api.draw = (trip,section) => { original(trip,section); for (const r of section) rows.set(r.s,r); };
    const {list,draw} = await p.build(t,{rails:true});
    draw(t.length / 2);
    draw(t.length / 2);
    const dist = vertices(list), stops = new Map();
    for (const q of list.filter(o => o.name === 'section' && o.visible)) q.traverseVisible(o => {
      if (!o.userData.bufferWay) return;
      const way = o.userData.bufferWay;
      assert(!stops.has(way), '車擋重複 ' + way);
      stops.set(way,o);
    });
    const terminal = depot ? [197881974,24836707] : [];
    assert.deepEqual([...stops.keys()].sort(),[...terminal,...ways].sort());
    let count = 0, clearance = Infinity, peak = 0;
    if (depot) {
      const zero = sign === 1 ? 0 : Math.round(t.length/2)*2;
      assert(!rows.has(zero - sign*82), '軌道越過車擋');
      for (let s = -80; s <= 72; s+=2) {
        const r = rows.get(zero + s*sign);
        for (const way of terminal) {
          const own = Number(t.style.at(r.s).way) === way;
          const n = own ? r : r.next.find(x => Number(x.type.way) === way);
          assert(n,way + '缺站內股 ' + s);
          for (const d of [-.7175,.7175]) {
            const err = dist(n.x + d*n.cs,n.y+.002,n.z - d*n.sn);
            assert(err < .012, id + ' ' + way + ' ' + s + ' 缺站內軌頂 ' + err);
            count++;
            peak = Math.max(peak,err);
          }
          if (s !== -80) continue;
          const mesh = stops.get(way), xyz = mesh.geometry.attributes.position;
          const next = t.at(r.s + sign), now = t.at(r.s), dx = next.x - now.x, dz = next.z - now.z;
          for (let k=0;k<xyz.count;k++) {
            const [x,y,z] = put(mesh.matrixWorld.elements, xyz.getX(k), xyz.getY(k), xyz.getZ(k));
            const towardStation = ((x-n.x)*dx + (z-n.z)*dz)/Math.hypot(dx,dz);
            assert(Math.abs((x-n.x)*n.cs-(z-n.z)*n.sn)<1.28 && Math.abs(y-n.y)<1.05, '車擋偏離月台股');
            assert(towardStation>0 && towardStation<2,'車擋侵入停車容許範圍');
          }
        }
      }
    }
    for (const way of ways) {
      const path = [];
      for (const r of rows.values()) {
        const n = r.next.find(n => Number(n.type.way) === way);
        if (!n) continue;
        path.push({r,n});
        for (const d of [-.7175,.7175]) {
          const error = dist(n.x + d*n.cs, n.y+.002, n.z - d*n.sn);
          assert(error < .012, id + ' ' + way + ' ' + n.s + ' 缺軌 ' + error);
          peak = Math.max(peak,error);
          count++;
        }
      }
      path.sort((a,b) => sign * (a.r.s - b.r.s));
      assert(path.length > 35);
      for (let k = 1; k < path.length; k++) assert.equal((path[k].r.s-path[k-1].r.s)*sign,2);
      const end = path[0], toe = path.at(-1);
      if (depot) {
        assert.equal(path.length, ([364,234,206,182,138,254][way-818786407]+68)/2+1);
        const target = way === 818786407 ? 24836707 : way === 818786412 ? 818786407 : 818786412;
        const origin = target === 24836707 && sign === 1 ? toe.r : toe.r.next.find(n => Number(n.type.way) === target);
        assert(origin && Math.hypot(toe.n.x-origin.x,toe.n.y-origin.y,toe.n.z-origin.z)<.005,'機廠岔尖脫離股道');
      }
      const mesh = stops.get(way), xyz = mesh.geometry.attributes.position;
      assert.equal(xyz.count,360);
      for (let k=0;k<xyz.count;k++) {
        const [x,y,z] = put(mesh.matrixWorld.elements, xyz.getX(k), xyz.getY(k), xyz.getZ(k));
        const lateral = (x-end.n.x)*end.n.cs - (z-end.n.z)*end.n.sn;
        assert(Math.abs(lateral)<1.28 && Math.abs(y-end.n.y)<1.05, '車擋偏離股道');
        for (const n of [end.r,...end.r.next.filter(n=>!ways.includes(Number(n.type.way)))]) {
          const gap = Math.abs((x-n.x)*n.cs - (z-n.z)*n.sn);
          assert(gap>2,'車擋侵入正線');
          clearance = Math.min(clearance,gap);
        }
      }
    }
    console.log(id,mode,count,'個軌頂，最大誤差',peak.toFixed(5),'m，',stops.size,'座車擋，側線車擋距正線中心至少',clearance.toFixed(2),'m');
  }
}
