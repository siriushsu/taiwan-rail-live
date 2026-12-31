// node --no-warnings scripts/verify_tra_neiwan_yard.mjs [--csv /tmp/branch.csv]
// 量實際站端鋼軌，內灣另量兩入口至轉盤圓心距離，車擋只能出現在短股。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {open,journey,trio,data,slice,REACH} from './check_drive_platforms.mjs';

const rows=[];
let total=0,posts=0,tables=0;
for(const id of ['tra-neiwan-a','tra-neiwan-b','tra-liujia-a','tra-liujia-b']) {
  const last=data(id).legs.length-1;
  const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for(const game of [true,false]) {
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(let i=0;i<=last;i++) {
      const t=p.trip(i),ends=[t.a,t.b];
      if(!ends.some(z=>['1208','1193'].includes(z.code)))continue;
      const {list,draw}=await p.build(t,{rails:true});
      for(const [end,b] of ends.entries()) {
        if(!['1208','1193'].includes(b.code))continue;
        const s=end*t.length,beams=[],markers=[],rail=[];
        draw(s);
        for(const group of list)group.traverseVisible(m=>{
          if(!m.isMesh)return;
          if(m.name==='neiwan-turntable')beams.push(m.userData.turntable);
          if(m.name==='line-end'&&m.geometry.attributes.position.count>=180)markers.push(m.userData.bufferWay);
          if(m.name==='rail'&&group.name==='section')rail.push(m);
        });
        const paths=t.surfaceRails.filter(q=>q.branch===b.code);
        const shift=id.endsWith('a')?100:-100;
        const cuts=slice(rail,t,s+shift,170,2,-.12,.12).cuts;
        const expected=b.code==='1208'?[end?91846586:531230569,1004639075]:
          id.includes('liujia')?[160221158]:[1474495698,1474495699];
        assert.deepEqual(paths.map(q=>q.way),expected);
        let radii=[];
        if(b.code==='1208') {
          assert.deepEqual(markers,[1004639075]);
          assert.equal(beams.length,1);
          const {x,z,radius}=beams[0];
          assert.equal(radius,12.28);
          const joint=end?paths[0].at(-1):paths[0][0];
          for(const [u,d] of [[s+(end?152.48:-153.68),0],joint]) {
            const h=t.style.crossSection(u),r=Math.hypot(h.x+h.cs*d-x,h.z-h.sn*d-z);
            assert(Math.abs(r-radius)<.18,id+' 轉盤接入半徑 '+r);
            radii.push(r.toFixed(3));
          }
        } else {
          assert.equal(beams.length,0);
          assert.equal(markers.length,0);
        }
        posts+=markers.length;
        tables+=beams.length;
        let n=0;
        for(const q of paths)for(let j=1;j<q.length;j++) {
          const [a,d]=q[j-1],[z,g]=q[j];
          assert(a<z);
          for(let x=Math.ceil((a-s)/2)*2;x+s<z;x+=2) {
            if(s+x-q[0][0]<2||q.at(-1)[0]-s-x<2)continue;
            const bars=cuts[(REACH+x-shift)/2],lat=d+(g-d)*(s+x-a)/(z-a);
            for(const h of [-.5675,.5675])assert(bars.some(([l,r,y])=>
              Math.abs(y)<.08&&lat+h>l-.07&&lat+h<r+.07),[id,i,game,b.code,q.way,x,h].join('/'));
            n++;
          }
        }
        assert(n>=60);
        total+=n;
        rows.push([id,i,game?'開車遊戲':'列車模式',b.code,b.name,expected.join(' / '),n,markers.join(''),beams.length,...radii]);
      }
    }
  }
}
assert.equal(rows.length,16);
assert.equal(posts,4);
assert.equal(tables,4);
const flag=process.argv.indexOf('--csv');
if(flag>=0)fs.writeFileSync(process.argv[flag+1],'\ufeff路線,站間,模式,站碼,站名,支線圖徵,雙軌斷面,車擋圖徵,轉盤,主股端半徑,鄰股端半徑\n'+rows.map(row=>row.concat(Array(11-row.length).fill('')).join(',')).join('\n')+'\n');
console.log('竹中及內灣',rows.length,'場景',total,'雙軌斷面',posts,'車擋',tables,'轉盤');
