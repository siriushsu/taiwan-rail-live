// 台鐵與高鐵站場共用。將畫面中各鋼軌網格的實際軌頂投影到里程 m 的法向切面。
// 回傳每條鋼軌中心相對本股的橫距與相對高度，單位為公尺。
import { put } from '../check_drive_platforms.mjs';

export function tops(t,m,list,limit=2) {
  const f = t.style.crossSection(m), spans=[];
  for (const root of list) {
    root.updateMatrixWorld(true);
    root.traverseVisible(o=>{
      if (!o.isMesh || !(o.name==='rail'||o.material?.name==='hsrYard')) return;
      const {index,attributes:{position:g}}=o.geometry;
      if (!index) throw Error('軌頂缺少頂點索引');
      const mat=o.matrixWorld.clone(), n=o.isInstancedMesh?o.count:1;
      for (let k=0;k<n;k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k,mat); mat.premultiply(o.matrixWorld); }
        // 站場另用同一份材質擺軌頂和月台。月台上緣有 10 cm 的警示帶，保留 7 cm 的鋼軌。
        if (o.material?.name==='hsrYard' && Math.abs(Math.hypot(...mat.elements.slice(0,3))-.07)>.002) continue;
        const dot=i=>{
          const [x,y,z]=put(mat.elements,g.getX(i),g.getY(i),g.getZ(i));
          return [(x-f.x)*f.sn+(z-f.z)*f.cs,(x-f.x)*f.cs-(z-f.z)*f.sn,y-f.y];
        };
        // 一個截面切過的頂面由兩個三角形組成，取兩者的交線後合併。
        for(let i=0;i<index.count;i+=3) {
          const a=dot(index.getX(i));
          if(Math.abs(a[0])>7||Math.abs(a[2])>limit) continue;
          const b=dot(index.getX(i+1)),c=dot(index.getX(i+2));
          if(Math.max(a[0],b[0],c[0])<0||Math.min(a[0],b[0],c[0])>=0)continue;
          const edges=[];
          for(const [u,v] of [[a,b],[b,c],[c,a]]) if((u[0]<0)!==(v[0]<0)) {
            const r=u[0]/(u[0]-v[0]);
            edges.push([u[1]+r*(v[1]-u[1]),u[2]+r*(v[2]-u[2])]);
          }
          const [u,v]=edges.sort((a,b)=>a[0]-b[0]);
          if(v[0]-u[0]>.00001 && Math.abs(v[1]-u[1])<.1*(v[0]-u[0])) spans.push([u[0],v[0],(u[1]+v[1])/2]);
        }
      }
    });
  }
  const flats=[];
  for (const [a,b,h] of spans.sort((a,b)=>a[0]-b[0])) {
    const last=flats.findLast(x=>Math.abs(h-x[2])<.008 && x[1]>=a-.003);
    if(last) last[1]=Math.max(b,last[1]);
    else flats.push([a,b,h]);
  }
  const rails=[];
  for(const [a,b,y] of flats.filter(([a,b])=>b-a>.048&&b-a<.108)) {
    const x=(a+b)/2;
    const same=rails.find(q=>Math.abs(x-q[0])<.08);
    if(!same)rails.push([x,y]); else same[1]=Math.max(same[1],y);
  }
  return rails;
}
