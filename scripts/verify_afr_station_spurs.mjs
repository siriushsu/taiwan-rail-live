// node --no-warnings scripts/verify_afr_station_spurs.mjs
// 兩模式實際產生場景，再以 2 m 斷面應有的位置查找可見鋼軌。驗左右軌頂、共用岔尖與側股接點。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {open,journey,data,trio,put} from './check_drive_platforms.mjs';
import {vertices} from './lib/ride_rail_vertices.mjs';
import {branches} from './afr_station_spurs.mjs';
// 兩端直接檢查 Three.js 鋼軌末端。對照節點用平面座標，量完左右鋼軌頂邊後
// 再把各段幾何沿端點方向投影，防止只在正確的位置多了一個點，後面還繼續畫。
async function checkEnd(p,id,last,mode) {
  const cy=id.startsWith('afr-main-1-'), first=id.endsWith('1-a')||id.endsWith('shan-b');
  const label=mode+' '+id+' 盡頭';
  const [length,e,n]=cy?[65.541,192979.5668,2597554.8885]:[55.736,231940.589,2600735.759];
  const t=p.trip(first?0:last), station=first?0:t.length, sign=first?-1:1;
  if(!cy)testGround(t,mode);
  const s=station+sign*length, a=t.style.crossSection(s), [x,y]=t.position(s);
  assert(Math.hypot(x-e,y-n)<.001,label+' 末端偏離圖徵');
  const {list,draw}=await p.build(t,{rails:true});
  draw(station);
  const distance=vertices(list);
  for(const rail of [-.449,-.381,.381,.449]) {
    const d=distance(a.x+a.cs*rail,a.y+.002,a.z-a.sn*rail);
    assert(d<.001,label+' 鋼軌未接到末端 '+d);
  }
  let far=-Infinity;
  for(const group of list.filter(o=>o.name==='section'&&o.visible)) {
    group.traverseVisible(o=>{
      if(o.name!=='rail')return;
      const g=o.geometry.attributes.position;
      for(let k=0;k<g.count;k++) {
        const [x,,z]=put(o.matrixWorld.elements,g.getX(k),g.getY(k),g.getZ(k));
        const dx=x-a.x,dz=z-a.z, axial=sign*(-dx*a.sn-dz*a.cs);
        if(Math.abs(dx*a.cs-dz*a.sn)<1.8 && Math.abs(axial)<210)far=Math.max(far,axial);
      }
    });
  }
  assert(Math.abs(far)<.001,label+' 辦客股延伸越界 '+far);
}

// 人造平坦高地比軌面高 8 m，且沒有預先建立的本車路基。即使地形圖磚
// 比本車更早載入，祝山四條側股也要能各自切坡並保留遠方地形。
const hill={location:{search:''},URLSearchParams,performance};
hill.window=hill;
vm.runInNewContext(fs.readFileSync(new URL('../ride/all/runtime/modules/ground/hill.js',import.meta.url),'utf8'),hill);
function testGround(t,mode) {
  const style=t.style;
  const end=t.a.code==='381'?0:t.length, pos=style.crossSection(end);
  const east=640-pos.x,north=640+pos.z;
  const tile={east:0,north:0,id:'test',data:[new Float64Array(65*65).fill(pos.y+8)]};
  tile.uncut=tile.data[0].slice();
  hill.hill90.fit(tile,[],east,north,style,new Set(),new Set());
  const h=tile.data[0].lookup;
  assert.equal(typeof h,'function');
  assert.equal(h(640+2,640+150),pos.y+8);
  const yard=style.forestRails.filter(([way])=>way>=1227470394&&way<=1227470397);
  assert.equal(yard.length,4);
  for(const [way,grid] of yard) {
    for(let i=1;i<grid.length;i++) {
      const [s0,a]=grid[i-1],[s1,b]=grid[i];
      for(let m=s0;m<=s1;m+=.5) {
        const q=style.crossSection(m);
        for(const rail of [-.415,.415]) {
          const d=a+(b-a)*(m-s0)/(s1-s0)+rail;
          const ground=h(east+q.x+q.cs*d,north-q.z+q.sn*d);
          assert(ground<q.y-.15,mode+' '+t.id+' '+way+' 路基侵入側線 '+m);
        }
      }
    }
  }
}

const routes = fs.readFileSync(new URL('../ride/all/routes.js',import.meta.url),'utf8');
let views=0, sections=0, tips=0, count=0, yardEdges=0, yardCount=0, tailCount=0;
for (const [id,rows] of Object.entries(branches)) {
  const track = data(id), car = trio(id)[0].v;
  if(id.startsWith('afr-zhushan-'))assert.equal(track.stations.find(s=>s.code==='381').side,id.endsWith('-a')?'left':'right');
  const pack = routes.match(new RegExp('"'+id+'":\\{"pack":"([0-9a-f]+)"'))[1];
  const text = fs.readFileSync(new URL('../ride/all/packs/'+pack+'.js',import.meta.url),'utf8');
  const legacy = JSON.parse(text.match(/const spurs1221=(\{[^\n]+?\})\[/)?.[1] || '{}');
  assert(!JSON.stringify(legacy).includes('"813657042"'),id+' 重複的舊版梨園寮手畫股');
  const grid = (s,t) => 2*Math.round((s-t.a.s)/2);
  const offset = (points,s) => {
    const i = Math.max(1,points.findIndex(([a])=>a>=s));
    const [u,x]=points[i-1], [v,y]=points[i];
    return x+(s-u)/(v-u)*(y-x);
  };
  for(const mode of ['ride','drive']) {
    const p=mode==='ride'?open('?line='+id,null):(await journey([{dirId:id,first:0,last:track.legs.length-1}],car)).page;
    p.w.HTMLCanvasElement=class {};
    if (/^afr-(main-1|zhushan)-/.test(id)) await checkEnd(p,id,track.legs.length-1,mode);
    if (id.startsWith('afr-main-1-')) {
      // 第一月台東側上下山共用，回程不可駛入旁側的回送股。
      const up=id.endsWith('-a'), dir=up?1:-1;
      const t=p.trip(up?0:track.legs.length-1), station=track.stations.at(up?0:-1);
      const end=up?0:t.length, label=mode+' '+id+' 嘉義';
      assert.equal(station.side,up?'left':'right',label);
      assert.equal((up?t.style.from:t.style.to).side,-dir,label);
      assert.equal(t.style.at(end).way,'550543649',label);
      const [x,y]=t.position(end);
      assert(Math.hypot(x-193022.74,y-2597604.2)<.01,label);
      const {list,draw}=await p.build(t,{rails:true});
      draw(end);
      const visible=vertices(list);
      // 兩軌在北門端約 45 m 合流，站內側股遠離月台，岔尖以外不得再延伸。
      for (const offset of [-68,-64,-42,-22,-4,4,10,16,22,38,44,48]) {
        const m=end+dir*offset, s=offset>22?m:2*Math.round(m/2);
        const main=t.style.crossSection(s);
        const side=t.style.neighbors(s,main).find(n=>n.type.way==='840968352');
        if (offset===48 || offset===-68) { assert(!side,label); continue; }
        assert(side && side.delta*dir>0,label+' 側股方向');
        if (offset===44)assert(Math.abs(side.delta)<.3,label+' 接點偏差');
        if (offset>22)continue;
        for(const r of [main,side]) for(const rail of [-.381,.381]) {
          const dev=visible(r.x+rail*r.cs,r.y+.002,r.z-rail*r.sn);
          assert(dev<.012,label+' 側股或正線漏畫 '+offset+' '+dev);
        }
      }
      assert.equal(track.turnouts.filter(([m])=>Math.abs(m-station.m-45*dir)<2).length,1,label);
    }
    for(let i=0;i<track.legs.length;i++) {
      const t=p.trip(i);
      const parts=rows.filter(([,points]) => points.at(-1)[0]>=t.a.s-250 && points[0][0]<=t.b.s+250);
      // 三角線可在同一里程有多個不同位置，沿各自的平面折線量測。
      const yards=t.style.forestYards||[];
      for(const [stop,deck,m]of [[t.a,t.style.from,0],[t.b,t.style.to,t.length]]) {
        const expected={'361':28,'363':10,'370':3,'372':1,'376':2}[stop.code], label=[id,mode,i,stop.name].join(' ');
        if(expected)assert.equal(yards.length,expected,label+' 庫線或三角線短少');
        if(stop.code==='376') {
          assert.equal(t.style.at(m).way,'746106063',label+' 應停中股');
          assert.equal(deck.side,id.endsWith('-a')?-1:1,label+' 木月台側別');
        }
        if(stop.code==='377') {
          assert.equal(deck.side,m?-1:1,label+' 谷側開門');
          assert(t.style.forestRails.some(([way])=>way==='shenmu-2'),label+' 缺會車股');
        }
        if(stop.code==='379')assert(t.style.forestRails.some(([way])=>way===1137994871),label+' 缺第三股');
      }
      if(!parts.length&&!yards.length)continue;
      const {list,draw}=await p.build(t,{rails:true});
      // 辦客線是否真的落到盡頭，兩端皆為折返站的同一個站間也要分開檢查。
      for(const [stop,m,sign]of [[t.a,0,-1],[t.b,t.length,1]]) {
        const terminal={
          374:[77.367,229154.2082,2602063.9815],
          375:[95.215,228492.1476,2601194.248],
          377:[44],
          378:[115.309,229929.6122,2600710.2885]
        }[stop.code];
        if(!terminal)continue;
        const [length,E,N]=terminal, s=m+sign*length, label=[mode,id,i,stop.name].join(' ');
        const [e,n]=t.position(s), a=t.style.crossSection(s);
        if(E)assert(Math.hypot(e-E,n-N)<.001,label+' 站尾偏離接點');
        if(stop.code==='378') {
          const depot=yards.filter(row=>row.way===462911102||row.way===1138466095);
          assert.equal(depot.length,2,label+' 缺直股或側股');
          for(const {path}of depot)assert(Math.hypot(path[0].x-a.x,path[0].z-a.z)<.001,label+' 庫線未接合');
          assert.equal(yards.filter(row=>row.lastStop).length,5,label+' 車庫止衝擋數異常');
        }
        draw(m);
        const distance=vertices(list);
        for(const x of [-.449,-.381,.381,.449]){
          const dev=distance(a.x+a.cs*x,a.y+.002,a.z-a.sn*x);
          assert(dev<.012,label+' 辦客股軌端缺口 '+dev);
          tailCount++;
        }
      }
      const samples=new Map();
      for(const {way,path}of yards) {
        assert(path.length>1,id+' '+way+' 缺站場股道');
        for(const a of path) {
          const q=Math.min(t.length,Math.round(Math.max(0,Math.min(t.length,a.s))/200)*200);
          if(!samples.has(q)){draw(q);samples.set(q,vertices(list))}
          const distance=samples.get(q);
          for(const x of [-.449,-.381,.381,.449]) {
            const dev=distance(a.x+a.cs*x,a.y+.002,a.z-a.sn*x);
            assert(dev<.012,[id,mode,i,way,a.s,'庫線或三角線軌頂缺口',dev].join(' '));
            yardCount++;
          }
        }
        yardEdges++;
      }
      for(const [way,points,from,to] of parts) {
        const knots=points.map(([s,d])=>[grid(s,t),d]);
        const lo=knots[0][0],hi=knots.at(-1)[0];
        const label=[id,mode,i,way].join(' ');
        draw(Math.min(t.length,Math.max(0,(lo+hi)/2)));
        const distance=vertices(list);
        let last;
        for(let s=lo;s<=hi;s+=2) {
          const a=t.style.crossSection(s),target=s===lo?from:s===hi?to:'';
          let d=offset(knots,s), level=a.y, centerline;
          if(target) {
            tips++;
            if(target==='*') assert.equal(Math.abs(d),0,label+' 未接本車股');
            else if(target.startsWith('@')) {
              const row=legacy[id+'/'+i].find(([id])=>id===target.slice(1));
              assert(row,label+' 缺舊站場股');
              d=offset(row[3],s);
              level-=.006;
            } else {
              const neighbor=t.style.neighbors(s,a).find(n=>n.type.way===target);
              if(neighbor){d=neighbor.delta;level=neighbor.y;centerline=neighbor;}
              else {
                const other=rows.find(([code])=>String(code)===target);
                assert(other,label+' '+s+' → 找不到 '+target);
                const nodes=other[1].map(([x,y])=>[grid(x,t),y]);
                assert(s>=nodes[0][0]&&s<=nodes.at(-1)[0]);
                assert(Math.abs(d-offset(nodes,s))<1e-9,label+' '+s+' 兩股接軌橫距不符');
              }
            }
          }
          if(last!=null)assert(Math.abs(last-d)<3,label+' '+s+' 斷面突跳 '+last+'→'+d);
          last=d;
          for(const center of [-.415,.415]) for(const edge of [-.034,.034]) {
            const x=center+edge, rail=centerline ?? {...a,x:a.x+a.cs*d,z:a.z-a.sn*d};
            const dev=distance(rail.x+rail.cs*x,level+.002,rail.z-rail.sn*x);
            assert(dev<.012,label+' '+s+' 軌頂缺口 '+dev+' d='+d);
            count++;
          }
        }
        sections++;
      }
      views++;
    }
  }
}
console.log({views,sections,tips,count,yardEdges,yardCount,tailCount});
