// 車埕。© OpenStreetMap contributors（ODbL），2026-12-29。
// 依靠站前展望，列車由隧道外的 9272397352 號岔沿直股進兩座月台之間。
// 站場座標 x 往盡頭為正，d 往外側月台為正。北上時里程和左右都要反轉。
// x=0 在入口岔往前 121 m，讓南北兩方向三節車的門都在 323236427 範圍內。
const axis = [0.65633534483, 0.75446929369];
const east = 236293.77, north = 2636403.63;
const blend = t => (t <= 0 ? 0 : t >= 1 ? 1 : t*t*(3-2*t));

// 軌道里程以 9272397352 往盡頭的距離記錄。第一條為營運側線，兩端都回到正線。
// 後面七段是保存區。交叉道岔 1004987863 僅連接兩條保存線，與營運線分開。
const tracks = [
  [1004987866,0,[[0,0],[13.88,-1.42],[24.41,-2.66],[32.68,-4.53],[41.61,-6.49],[52.18,-7.65],[70.32,-7.58],[147.04,-7.32],[201.91,-7.13],[215.7,-6.03],[225.19,-4.77],[238.31,-2.6],[251.8,-1.32],[269.63,0]]],
  [1004987862,0,[[57.84,-12.08],[70.6,-14.62],[123.8,-25.16],[198.31,-41.56],[204.24,-42.87]]],
  [1004987863,0,[[123.8,-25.16],[200.82,-32.78],[213.39,-34.02]]],
  [1004987864,0,[[136.52,-17.96],[162.52,-19.76],[187.34,-20.9],[202.31,-20.65],[250.97,-19.82]]],
  [1004987865,2,[[120.4,-15.84],[136.52,-17.96],[201.19,-31.48],[213.39,-34.02],[251.21,-41.22]]],
  [1559038155,0,[[57.84,-12.08],[70.66,-16.02],[76.36,-17.76],[89.37,-23.02],[105.03,-31.3],[114.37,-37.08],[229.08,-128.03]]],
  [1559038156,2,[[204.24,-42.87],[220.03,-46.09]]],
  [1559038158,2,[[162.52,-19.76],[181.07,-18.52],[193.01,-16.76],[202.1,-13.94],[207.36,-12.31]]],
];
export function chechengEnd(t) {
  if(t.id==='tra-jiji-a' && t.i===5) return 1;
  if(t.id==='tra-jiji-b' && t.i===0) return 0;
  return null;
}
export function chechengRails(t) {
  const end=chechengEnd(t);
  if(end===null) return [];
  const sign=end?1:-1;
  return tracks.map(([way,stop,points])=>{
    const path=points.map(([x,d])=>[end*t.length+sign*(x-121),sign*d,0]);
    if(!end)path.reverse();
    return Object.assign(path,{way,stop:end?stop:stop>>1,end});
  });
}

// 舊車包在最後一個岔尖轉進展示區，兩向的站心相距約 22 m。以同一組端點重建
// 到發正線、平行軌及兩旁場線。水里端位置、總行車里程與停車點里程維持原值。
export function chechengApproach(t) {
  const end=chechengEnd(t);
  if(end===null)return;
  const sign=end?1:-1, home=t.length*end, base=t.position, points=t.points;
  const change=p=>{
    const s=p[3], x=(s-home)*sign;
    if(x<=-700)return p;
    const y=x+121, at=base(s+sign*14*blend((x+700)/420));
    const v=blend((x+330)/209), rail=322.58;
    return [
      at[0]+(east+y*axis[0]-at[0])*v,
      at[1]+(north+y*axis[1]-at[1])*v,
      p[2]+(rail-p[2])*blend((x+160)/160),
      ...p.slice(3)
    ];
  };
  t.position=s=>change(base(s));
  t.points=(a,b)=>points(a,b).map(change);
  const old=Object.getOwnPropertyDescriptor(t,'physical');
  let physical;
  Object.defineProperty(t,'physical',{configurable:true,enumerable:true,get:()=>physical,set(data){
    old?.set?.(data);
    const origin=t.a.s+home,types=data.types.slice(),runs=[];
    const point=x=>origin+sign*x;
    const branches=[[-129.25,1559258110],[-121,1559258111],[11.07,1236718085]];
    // 僅替換同一站的兩條過時投影。營運側線與原有的保存區聯絡線都由 tracks 重建。
    const parallel=data.parallel.filter(line=>!line.every(p=>Math.abs(p[3]-origin)<165&&
      ['1004987863','1236718085'].includes(types[p[4]].way)));
    const type=types.find(q=>q.way==='1236718085');
    for(const r of data.runs){
      const [a,b]=r,edge=point(branches[0][0]);
      if(end ? a>=edge : b<=edge)continue;
      runs.push(end ? [a,Math.min(b,edge),...r.slice(2)] : [Math.max(a,edge),b,...r.slice(2)]);
    }
    for(let i=0;i<branches.length;i++){
      const [x,way]=branches[i],a=point(x),b=point(branches[i+1]?.[0]??189);
      runs.push([Math.min(a,b),Math.max(a,b),types.push({...type,way:String(way)})-1,i===0?1:0]);
    }
    physical=Object.assign(data,{types,parallel,runs:runs.sort((a,b)=>a[0]-b[0])});
  }});
}

export function chechengPlatform(t) {
  const end=chechengEnd(t);
  if(end===null)return;
  const e=end?t.style.to:t.style.from;
  const p={d:1.78,w:3.65};
  Object.assign(e,p);
  if(e.spec)e.spec={...e.spec,...p};
}
