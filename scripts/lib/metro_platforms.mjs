// OSM 月台多邊形沿股道的頭尾與中點；量測與停車點修正共用。
import {distanceM} from '../../rail-3d/integration/train-path.js';
const NEAR_M=9,REACH_M=330;
const RAIL_ONLY=/臺灣鐵路|台灣鐵路|台鐵|高速鐵路|高鐵|THSR|台灣糖業|客運|公車/;
export function platformShapes(fixture){
 return fixture.elements.filter(e=>e.geometry?.length>1&&!RAIL_ONLY.test([e.tags?.operator,e.tags?.network].join(' '))&&e.tags?.train!=='yes'&&e.tags?.bus!=='yes').map(e=>{
  const ring=e.geometry.map(p=>[p.lon,p.lat]),points=[];
  for(let i=1;i<ring.length;i++){const n=Math.max(1,Math.ceil(distanceM(ring[i-1],ring[i])/2));for(let j=0;j<n;j++)points.push([ring[i-1][0]+(ring[i][0]-ring[i-1][0])*j/n,ring[i-1][1]+(ring[i][1]-ring[i-1][1])*j/n]);}
  points.push(ring.at(-1));
  let longM=0;for(const a of ring)for(const b of ring)longM=Math.max(longM,distanceM(a,b));
  const c=ring.reduce((s,p)=>[s[0]+p[0]/ring.length,s[1]+p[1]/ring.length],[0,0]);
  return {id:e.type+'/'+e.id,tags:e.tags||{},points,longM,center:c};
 }).filter(p=>p.longM>=20);
}
// 月台沿著這條股道的頭尾：只取離股道中心 9 m 內的月台邊，且這段要佔月台全長六成以上（排除從上下方橫越的別線月台）。
export function platformsBeside(path,stopM,platforms){
 const at=path.at(Math.max(0,Math.min(path.length,stopM))).coordinate,rows=[];
 for(const p of platforms){if(distanceM(at,p.center)>REACH_M)continue;let lo=Infinity,hi=-Infinity,side=Infinity;
  for(const q of p.points){const hit=path.locate(q,stopM);if(!hit||hit.error>NEAR_M)continue;lo=Math.min(lo,hit.s);hi=Math.max(hi,hit.s);side=Math.min(side,hit.error);}
  if(hi-lo<Math.max(20,p.longM*.6))continue;
  rows.push({id:p.id,name:p.tags.name||null,layer:p.tags.layer||p.tags.level||null,lengthM:hi-lo,centerM:(lo+hi)/2,fromM:lo,toM:hi,sideM:side});
 }
 return rows.sort((a,b)=>Math.abs(a.centerM-stopM)-Math.abs(b.centerM-stopM));
}
