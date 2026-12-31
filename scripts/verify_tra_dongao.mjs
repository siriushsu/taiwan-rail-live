// 東澳廠線分別按本身法向及行車方向檢查，不能只數站心。
import {open,journey,trio,data,slice,REACH} from './check_drive_platforms.mjs';
import {vertices} from './lib/ride_rail_vertices.mjs';
const bad=[],samples=new Map();
for(const id of ['tra-north-link-a','tra-north-link-b']){
  const {url,plan}=await journey([{dirId:id,first:0,last:data(id).legs.length-1}],trio(id)[0].v);
  for(const game of [false,true]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    // 地圖 feed.steer 超過 60 公尺才寫入 seat。兩端皆以正、負偏移重建，
    // 逐一走過 around、lay、dress 與車包實際的 alignSurface 及原始股道查找。
    for(const move of game?[0]:[0,-84,84])for(const i of id.endsWith('a')?[9,10]:[1,2]){
      const dep=i===10||i===2;
      p.legs[i].seat=dep?[move,0]:[0,move];
      const t=p.trip(i),s=t.a.code==='7100'?0:t.length,{list,draw}=await p.build(t,{rails:true});
      draw(s);
      const hit=vertices(list),rails=[],terrain=[],posts=[],tag=[id,i,game?'開車':'列車',move];
      const shifted=(dep?t.style.from:t.style.to).s-s;
      if(move&&!(shifted*move>0))bad.push([...tag,'月台未位移',shifted]);
      const geometry=JSON.stringify(t.dongaoLines);
      if(!samples.has(i))samples.set(i,geometry);
      if(geometry!==samples.get(i))bad.push([...tag,'偏移後廠線不同']);
      // 另外查既有車包的四處延續及渡線兩頭，舊車包北上有兩段無 way，按其原始 2 m 格定位。
      let seams=0,maxGap=0;
      const up=id.endsWith('a');
      const check=(v,o)=>{
        const h=t.style.crossSection(v);
        const gap=Math.min(...t.yardRails1221(v,h).map(({delta,rise})=>
          Math.hypot(h.x+h.cs*delta-o.x,h.z-h.sn*delta-o.z,h.y+rise-o.y)));
        seams++;
        maxGap=Math.max(gap,maxGap);
        if(!(gap<.02))bad.push([...tag,'接點',v,gap]);
      };
      for(const path of t.dongaoLines){
        if(path.way===1263202669){
          check(up?2*Math.floor((s+232)/2):s-166.72,path[0]);
          check(s+(up?263.31:-256.38),path.at(-1));
        }else if(path.way===1263202665&&up)check(2*Math.floor((s+174)/2),path[0]);
        else if(path.way===348693009||path.way>=1263202662)
          check(t.surfaceRails.find(r=>r.way===path.way).at(up?-1:0)[0],path[0]);
      }
      if(seams!==6)bad.push([...tag,'新舊接點數',seams]);
      let miss=0,cuts=0,maxSlope=0;
      for(const path of t.dongaoLines){
        for(const [j,o] of path.entries()){
          if(j)maxSlope=Math.max(maxSlope,Math.abs(o.y-path[j-1].y)/(o.s-path[j-1].s));
          for(const d of [-.5675,.5675]){
            const err=hit(o.x+d*o.cs,o.y+.002,o.z-d*o.sn);
            if(err>.09)miss++;
            cuts++;
          }
        }
      }
      for(const group of list.filter(o=>o.name==='section'))group.traverseVisible(m=>{
        if(m.name==='rail')rails.push(m);
        else if(m.isMesh&&!m.isInstancedMesh&&m.material?.vertexColors)terrain.push(m);
        if(m.name==='line-end'&&t.eastPosts.some(r=>r.way===m.userData.bufferWay))posts.push(m.userData.bufferWay);
      });
      const center=slice(rails,t,s,360,2,-6,6).cuts[REACH/2];
      // 站心兩側皆沿東澳站的原有法線量測。相同一根鋼軌的兩個三角形先合併。
      const bands=[];
      for(const [l,r,h]of center.sort((a,b)=>a[0]-b[0])){
        const prev=bands.at(-1);
        if(prev&&l-prev[1]<.004&&Math.abs(h-prev[2])<.006)prev[1]=Math.max(prev[1],r);
        else bands.push([l,r,h]);
      }
      const bars=bands.filter(([l,r])=>r-l>.048&&r-l<.095);
      const tracks=bars.filter(([l,r,h])=>bars.some(([a,b,y])=>Math.abs((a+b-l-r)/2-1.135)<.055&&Math.abs(h-y)<.06));
      const far=bars.filter(([l])=>Math.abs(l)>300);
      if(tracks.length!==11||far.length!==2)bad.push([...tag,'站心股數',tracks.length,far]);
      const offset=far.reduce((v,[l,r])=>v+(l+r)/4,0);
      const level=far[0]?.[2];
      const land=slice(terrain,t,s,360,2,-9,9).cuts[REACH/2].filter(([l,r])=>l<=offset&&r>=offset);
      const top=Math.max(...land.map(r=>r[2]));
      if(!Number.isFinite(level)||!Number.isFinite(top)||level-top<.14||level-top>.35)bad.push([...tag,'路基',level,top]);
      // 廠內各共用節點必須連續，包含兩條交叉渡線中央的 11736652865。
      const common=new Map();
      for(const path of t.dongaoLines)for(const {x,y,z}of path){
        const key=[x,y,z].map(v=>v.toFixed(3)).join('/');
        if(!common.has(key))common.set(key,new Set());
        common.get(key).add(path.way);
      }
      const joins=[...common.values()].filter(s=>s.size>1);
      if(joins.length!==12||!joins.some(s=>s.has(1263202659)&&s.has(1263202660)))bad.push([...tag,'共用節點',joins.length]);
      console.log(...tag,'月台偏移',shifted.toFixed(2),'支線',t.dongaoLines.length,'車擋',posts.length,'鋼軌',cuts,'未對上',miss,
        '接點最大誤差',maxGap.toFixed(4),'最大坡度',maxSlope.toFixed(4),'共用岔點',joins.length,'站心股數',tracks.length,
        '遠端軌心',offset.toFixed(3),'相對軌高',level?.toFixed(3),'軌面至基床或枕木',(level-top).toFixed(3));
      if(miss||maxSlope>.03||t.dongaoLines.length!==12||new Set(posts).size!==7||posts.length!==7)bad.push(tag);
    }
  }
}
if(bad.length)throw Error(JSON.stringify(bad));
