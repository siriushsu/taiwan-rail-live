// 內灣、竹中。圖徵與接點 © OpenStreetMap contributors（ODbL）。
// 以 268480 E, 2733000 N 為原點。第一列是 531230569，第二列是 91846586。
// 兩股在月台外接到同一座轉車盤的不同入口。1004639075 才是有車擋的短軌。
const approaches=[
  [[0,4.938,154.957],[68.35,33.098,92.682],[87.54,41.823,75.582],[108.71,50.004,56.055],[130.16,57.225,35.862],[142.73,60.398,23.694],[152.48,62.293,14.138]],
  [[0,1.782,153.989],[71.23,31.1,89.069],[92.43,35.144,68.263],[108.5,39.698,52.851],[125.33,45.537,37.065],[143.52,53.532,20.728],[153.68,59.017,12.174]],
];
function curve(path,s) {
  let i=1;
  while(i<path.length-1 && s>path[i][0])i++;
  const a=path[i-1],b=path[i],p=path[i-2]??a,q=path[i+1]??b;
  const d=b[0]-a[0],x=Math.min(1,(s-a[0])/d);
  return [1,2].map(k=>{
    const u=(b[k]-p[k])/(b[0]-p[0]),v=(q[k]-a[k])/(q[0]-a[0]);
    if(s>b[0])return b[k]+(s-b[0])*v;
    return a[k]+(b[k]-a[k])*x*x*(3-2*x)+d*x*(1-x)*(u*(1-x)-v*x);
  });
}

export function turntableApproach(t) {
  if(t.a.code!=='1208'&&t.b.code!=='1208')return;
  const up=t.a.code==='1208', sign=up?-1:1, home=up?0:t.length;
  const base=t.position,points=t.points,path=approaches[+up];
  // 保留月台和營運停點。站端用同一個局部平面，車包延伸的切線不能穿越轉盤。
  const replace=p=>{
    const s=(p[3]-home)*sign;
    if(s<=52)return p;
    const [e,n]=curve(path,s),u=Math.min(1,(s-52)/16),k=u*u*(3-2*u);
    return [p[0]+k*(268480+e-p[0]),p[1]+k*(2733000+n-p[1]),p[2],...p.slice(3)];
  };
  t.position=s=>replace(base(s));
  t.points=(a,b)=>points(a,b).map(replace);
  t.turntable1208={home,sign};
}

function neiwan(t,lines) {
  const {home,sign}=t.turntable1208, up=sign<0;
  function project([e,n],lo,hi) {
    for(let i=0;i<22;i++) {
      const x=(lo+hi)/2,s=home+sign*x;
      const [a,b]=t.position(s), c=t.style.crossSection(s);
      if(sign*((268480+e-a)*c.sn-(2733000+n-b)*c.cs)<0)lo=x;
      else hi=x;
    }
    const s=home+sign*(lo+hi)/2,[a,b]=t.position(s),c=t.style.crossSection(s);
    return [s,(268480+e-a)*c.cs+(2733000+n-b)*c.sn];
  }
  const other=approaches[up?0:1];
  const near=x=>project(curve(other,x),Math.max(0,x-15),x+15);
  const paths=[];
  const branch=other.flatMap(([s],j)=>j?[...Array.from({length:Math.max(0,Math.ceil((s-other[j-1][0])/6)-1)},(_,i)=>near(other[j-1][0]+6*(i+1))),near(s)]:[]);
  const h=t.style.crossSection(home);
  const rail=t.style.neighbors(home,h).find(q=>q.delta>2&&q.delta<5);
  branch.unshift([home,rail?.delta??3.4]);
  const tip=up?[home-71.23,0]:branch[Math.ceil(other[1][0]/6)];
  paths.push(Object.assign(up?branch.reverse():branch,{way:up?531230569:91846586,stop:0}));
  // 保留同一個岔尖。以實際投影求出短軌的端點，起點不能移去旁邊的進盤股。
  const side=[tip];
  for(let i=1;i<=13;i++)side.push(project([31.1+23.17*i/13,89.069-60.443*i/13],65,145));
  paths.push(Object.assign(up?side.reverse():side,{way:1004639075,stop:up?1:2}));
  for(const p of paths)t.surfaceRails.push(Object.assign(p,{end:+!up,branch:'1208'}));
  // 只替換站心外原來的三段（反向一段），保留富貴端的渡線。
  return lines.filter(p=>{
    const a=(p[0][0]-home)*sign,b=(p.at(-1)[0]-home)*sign;
    return !(Math.min(a,b)>-2 && Math.max(a,b)>120 && Math.max(a,b)<155);
  });
}

// 竹中兩座高架橋在月台外逐漸分開。原車包只畫到約 80 m。
// 沿圖徵接到下一段橋梁，並保留分開的兩股，不把六家與內灣套在同一條曲線上。
function zhuzhong(t,lines) {
  const end=+(t.b.code==='1193'),home=end*t.length,sign=t.id.endsWith('a')?1:-1;
  const spur=t.id.includes('liujia');
  const choices=spur?
    [[160221158,sign===1?19.88:-15.57,sign===1?
      [[85,20.42],[94,21.91],[118,28.8],[137,35.1],[155,43.11],[184,60.07],[206,76.03]]:
      [[85,-16.19],[95,-17.62],[119,-24.5],[138,-30.8],[156,-38.65],[186,-55.59],[209,-71.54]]]]:
    [[1474495698,-15.77,[[92,-17.07],[113,-21.94],[127,-26.1],[142,-31.96],[157,-37.95],[172,-43.97],[187,-51.21],[204,-60.6],[222,-72.44],[237,-82.62],[251,-94.94]]],
     [1474495699,-19.96,[[90,-21.36],[112,-26.67],[126,-30.39],[140,-35.56],[155,-41.6],[169,-47.51],[184,-55.06],[200,-63.54],[210,-69.44],[220,-76.43],[234,-86.4],[247,-98.78]]]];
  for(const [way,d,points] of choices) {
    const edge=lines.map(p=>sign===1?p.at(-1):p[0]).find(([s,z])=>Math.abs((s-home)*sign-80)<2&&Math.abs(z-(spur?d:d*sign))<.6);
    if(!edge)continue;
    const path=[edge,...points.map(([x,y])=>[home+x*sign,spur?y:y*sign])];
    t.surfaceRails.push(Object.assign(sign===1?path:path.reverse(),{end,way,stop:0,branch:'1193'}));
  }
}
export function branchRails(t,lines) {
  if(!t.turntable1208&&t.a.code!=='1193'&&t.b.code!=='1193')return lines;
  t.surfaceRails=t.surfaceRails.filter(p=>!p.branch);
  if(t.turntable1208)return neiwan(t,lines);
  zhuzhong(t,lines);
  return lines;
}
