// node --no-warnings scripts/verify_tra_north_yards.mjs [--sidings] --csv /tmp/north.csv
// 沿整座調車場每 2 m 查實畫的兩側鋼軌。扇形庫外緣橫距很大，直接在三維座標量，
// 不以最接近本車中心線的里程代替。另建月台場景，查月台是否穿軌。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {open, journey, trio, data, slice, REACH, value, dirIds} from './check_drive_platforms.mjs';
import {yards} from '../ride/tra/runtime/trip/north-data.mjs';

const rows=[], problems=[];
let hits=0, buffers=0, expected=0;
function field(list,posts) {
  const bins=new Map(), counts=new Map();
  const key=(x,z)=>Math.floor(x)*65536+Math.floor(z);
  for (const g of list) g.traverseVisible(m=>{
    if (!m.isMesh) return;
    const v=m.geometry.attributes.position, way=m.userData?.bufferWay;
    if (m.name==='line-end' && way && v.count>=180) counts.set(way,(counts.get(way)??0)+1);
    if (g.name!=='section'||m.name!=='rail') return;
    assert(m.matrixWorld.elements.every((x,k)=>x===+(k%5===0)));
    for (let j=0;j<v.count;j++) {
      const x=v.getX(j), y=v.getY(j), z=v.getZ(j), k=key(x,z);
      let a=bins.get(k);
      if (!a) bins.set(k,a=[]);
      a.push(x,y,z);
    }
  });
  for (const [way,n] of counts) posts.set(way,Math.max(n,posts.get(way)??0));
  return (h,d)=>{
    const x=h.x+h.cs*d, z=h.z-h.sn*d;
    for (let i=Math.floor(x-.08);i<=x+.08;i++) for (let j=Math.floor(z-.08);j<=z+.08;j++) {
      const a=bins.get(key(i,j));
      if (!a) continue;
      for (let k=0;k<a.length;k+=3)
        if ((x-a[k])**2+(h.y+.002-a[k+1])**2+(z-a[k+2])**2<.08**2) return true;
    }
    return false;
  };
}

// --sidings 僅驗站端。每筆列圖徵號和南下的車擋位元，北上首尾對換。
const stubs={
  '1040':[[1576463692,1],[1576463743,1],[1576463705,0],[1576463703,0],[1576463694,0]],
  '1120':[[1061049440,2],[1061049439,2]],
  '1170':[[1061049422,1],[1061049423,1],[1061049424,0],[1061049425,2]],
  '1180':[[392574730,1],[1175318570,2],[392574731,2]],
  '1210':[[92837358,2],[1061049183,2],[233788499,2],[966445991,0],[1061049180,1],[1061049144,0]],
  '1230':[[1061049410,1],[1061049413,2],[1061049412,1]],
};
const sidings=process.argv.includes('--sidings');
function target(id,code) {
  if(!sidings)return yards[id+'/'+code];
  if(!/^tra-west-north-[ab]$/.test(id)||code==='1210'&&id.endsWith('a'))return;
  return stubs[code]?.map(([w,b])=>[w,id.endsWith('b')&&b?3-b:b]);
}
for (const id of dirIds.filter(s=>sidings?/^tra-west-north-[ab]$/.test(s):Object.keys(yards).some(v=>v.startsWith(s+'/')))) {
  const last=data(id).legs.length-1;
  const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for (const game of [true,false]) {
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for (let i=0;i<=last;i++) {
      const t=p.trip(i);
      if (![t.a,t.b].some(z=>target(id,z.code))) continue;
      const {list,draw}=await p.build(t,{rails:true}), decks=await p.build(p.trip(i),{detail:true});
      for (const [end,st] of [t.a,t.b].entries()) {
        const source=target(id,st.code);
        if (!source) continue;
        const home=end*t.length, posts=new Map(), batches=new Map();
        const paths=sidings?[...t.surfaceRails,...(t.northStubs??[])].filter(q=>q.siding===st.code&&q.end===end):t.surfaceRails.filter(q=>q.yard===st.code && q.end===end);
        assert.equal(paths.length,source.length);
        if(sidings)assert.equal(new Set(paths.map(q=>q.way)).size,source.length);
        const platform=slice(decks[end],t,home,380,2).cuts;
        const edge=(end?t.style.to:t.style.from).h;
        const results=paths.map((path,j)=>{
          const [way,stop,points=path.map(([s,d])=>[s-home,d])]=sidings?source.find(([w])=>w===path.way):source[j];
          assert.equal(way,path.way);
          assert.equal(path.stop,stop);
          const r={way,total:0,missing:[],conflict:[],wanted:(stop&1)+(stop>>1),points};
          // 本車改走的正線跟線路檔那條分開很遠的地方，照本車實際的位置重新投影
          const line=t.restation?.(path)??path;
          for (let k=1;k<line.length;k++) {
            const [a,x,h0=0]=line[k-1],[b,y,h1=0]=line[k];
            assert(a<b && Number.isFinite(y));
            const start=2*Math.ceil(a/2);
            const sample=s=>{
              const key=512*Math.round((s-home)/512);
              if (!batches.has(key)) batches.set(key,[]);
              batches.get(key).push([s,x+(y-x)*(s-a)/(b-a)-(t.stationOffset?.(s)??0),r,h0+(h1-h0)*(s-a)/(b-a)]);
            };
            for (let s=start;s<b-1e-7;s+=2) sample(s);
          }
          return r;
        });
        for (const [shift,checks] of [...batches].sort((a,b)=>a[0]-b[0])) {
          draw(home+shift);
          const has=field(list,posts);
          for (const [s,d,r,rise] of checks) {
            const base=t.style.crossSection(s), h={...base,y:base.y+rise}, offset=Math.round(s-home);
            if (!has(h,d-.5675)||!has(h,d+.5675)) r.missing.push(offset);
            if (platform[Math.round((REACH+offset)/2)]?.some(([l,u,y])=>Math.abs(edge-y)<.09 && u-l>.16 && l<d+1.35 && u>d-1.35)) r.conflict.push(offset);
            r.total++;
          }
        }
        for (const r of results) {
          const count=posts.get(r.way)??0;
          hits+=r.total; buffers+=count; expected+=r.wanted;
          const row=[id,i,end,st.code,st.name,game?'開車遊戲':'列車模式',r.way,r.points[0][0],r.points.at(-1)[0],r.total,r.missing.join(' '),r.conflict.join(' '),r.wanted,count];
          rows.push(row);
          if (!r.total||r.missing.length||r.conflict.length||count!==r.wanted) problems.push(row);
        }
        console.log(id,i,end,game,st.name,paths.length,'異常累計',problems.length);
      }
    }
  }
}
console.log('折線',rows.length,'兩軌斷面',hits,'車擋',buffers,'應有',expected,'異常',problems.length);
if (value('--csv')) fs.writeFileSync(value('--csv'),'\ufeff路線,站間,到站,站碼,站名,模式,圖徵,起點,終點,兩軌斷面,軌頂待查里程,月台相交里程,車擋應有,實測車擋\n'+rows.map(row=>row.join(',')).join('\n')+'\n');
assert(rows.length);
if(sidings) {
  assert.equal(rows.length,160);
  assert.equal(expected,120);
} else if (['west-north','coast','mountain','neiwan'].every(route=>['a','b'].every(d=>dirIds.includes('tra-'+route+'-'+d)))) {
  assert.equal(Object.values(yards).flat().length,882,'各方向的車場折線清單有變');
  assert.equal(new Set(rows.map(r=>r[6])).size,435,'北段場線圖徵數有變');
  assert.equal(rows.length,3490,'兩模式到發場景的場線數有變');
  assert.equal(expected,1232,'止衝擋數有變');
}
if (problems.length) {
  for (const row of problems) console.error(row.join(','));
  process.exitCode=1;
}
