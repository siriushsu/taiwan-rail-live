// 高鐵與林鐵專用車包的站場配件。由 hsr_station_fix.mjs 呼叫。
// 站心用原列車場景里程，橫距一律以行車方向右正、左負，單位為公尺。
import assert from 'node:assert/strict';

// 嘉義第一月台北端東側為上下山共用的辦客股，外側股在北門端合流。
// 上山 https://www.youtube.com/watch?v=HJr5UA_mAfs&t=23s
// 下山 https://www.youtube.com/watch?v=GfT4lAoBXgs&t=14943s
function chiayi({asset,mix,round,smooth},physical,line,d) {
  const {types,runs,parallel}=physical, last=runs.at(-1), [from,to,idx]=last;
  assert.deepEqual([from,to],[63160.96,63205.49]);
  const main='550543649', side='840968352';
  const up='afr-main-1-a', other=asset('physical',up);
  const curve=asset('modules/curves/data/js',up), a=curve.data;
  const sideType=types.findIndex(t=>t.way===side), own=runs.at(-2)[2];
  assert.equal(types[own].way,main);
  assert.equal(other.data.types[other.data.parallel[0][0][4]].way,side);
  assert.equal(types[parallel[9][0][4]].way,idx===own?side:main);
  const reverse = p => p.map(([x,y,h,s])=>[x,y,h,round(to-(s<0?s:(to-from)*s/44.5)),sideType]).reverse();
  // 站心南側仍有 66 m 至 7846946897，舊車包在月台中央即截斷這一股。
  for(const path of [other.data.parallel[0],a.parallel[0]]) {
    if (path[0][3]>=0)path.unshift([192982.5667,2597551.3995,31.21,-66.2357,path[0][4]]);
  }
  a.parallelSource[0]=other.data.parallel[0].length;
  // 保留原始站距與坡度，兩向共用同一岔尖與同一條調車線。
  last[2]=own;
  last[3]=other.data.runs[0][3]=1;
  other.save();
  curve.save();
  parallel[9]=reverse(other.data.parallel[0]);
  d.parallel[9]=reverse(a.parallel[0]);
  d.parallelSource[9]=parallel[9].length;
  if (idx===own)return;
  assert.equal(types[idx].way,side);
  for (const [rows,src] of [[d.p,a.p],[d.c,a.c],[line,asset('lines',up).data]]) {
    for (const p of rows) {
      const s=p[3], w=smooth(1-(from-s)/32);
      if (!w)continue;
      const q=mix(src,s<from?44.5+from-s:(to-s)*44.5/(to-from));
      for(const k of [0,1])p[k]=round(p[k]*(1-w)+q[k]*w);
    }
  }
  d.ends[1]=a.ends[0].map(v=>-v);
}

// 獨立山靠山壁一股有旅客列車停靠，另一股通往小站棚前。
// https://www.youtube.com/watch?v=KqthALXnZms&t=1s
// https://www.youtube.com/watch?v=AtQYl4Aku5w&t=15s
// https://www.youtube.com/watch?v=tN0Bz2QwnHU&t=9s
export function dulishan({asset,mix,round,smooth,read}) {
  const id='afr-main-1-b', physical=asset('physical',id), raw=asset('lines',id), curves=asset('modules/curves/data/js',id);
  const {types, runs, parallel}=physical.data, line=raw.data, d=curves.data;
  // 林鐵車包先按點位覆蓋高程，曲線版本檢查要用相同剖面。
  const pack=read('ride/all/routes.js').match(/"afr-main-1-a":\{"pack":"([a-f0-9]{64})"/)?.[1];
  assert(pack);
  const heights=JSON.parse(read('ride/all/packs/'+pack+'.js').match(/\{"afr-main-1-a":\[[^}]+\}/)[0])[id];
  assert.equal(line.length,heights.length);
  const saveCurve=()=>{
    d.source={n:line.length,sum:line.reduce((v,[x,y,,s],i)=>v+(x+y+heights[i]*.01+s),0)};
    curves.save();
  };
  chiayi({asset,mix,round,smooth},physical.data,line,d);
  const run=runs.find(([a,b])=>a<=35895.82 && 35895.82<b);
  const [start,end,idx]=run;
  assert.deepEqual([start,end],[35844.97,35946.78]);
  if (types[idx].way==='229143356') {
    assert.equal(types[parallel[4][0][4]].way,'1216098261');
    physical.save(); raw.save(); saveCurve();
    return;
  }
  assert.equal(types[idx].way,'1216098261');
  const a=asset('modules/curves/data/js','afr-main-1-a').data, center=35895.82;
  run[2]=parallel[4][0][4];
  assert.equal(types[run[2]].way,'229143356');
  // 原本下山的軌跡改為鄰股，保留跨過站心的單段，避免接縫。
  for(const [i,lo,hi] of [[4,start,35881.05],[5,35881.05,end]]) {
    const rows=line.filter(q=>q[3]>=lo && q[3]<=hi).map(([x,y,h,s])=>[x,y,h,s,idx]);
    assert.equal(rows[0][3],lo); assert.equal(rows.at(-1)[3],hi);
    parallel[i]=rows;
    d.parallel[i]=[lo,...d.p.map(v=>v[3]).filter(s=>s>lo && s<hi),hi].map(s=>{
      const [x,y]=mix(d.p,s);
      return [round(x),round(y),round(mix(line,s)[2]),s,idx];
    });
    d.parallelSource[i]=rows.length;
  }
  // 對向同一股反向取樣，兩端線岔與停車點固定，保留原時刻表和坡度參照里程。
  const along=s=>s<start ? 27358.59+start-s : s>end ? 27260.72+end-s :
     27309.92-(s-center)*(s<center?48.67/50.85:49.2/50.96);
  for (const [rows,src] of [[d.p,a.p],[d.c,a.c],[line,asset('lines','afr-main-1-a').data]]) {
    for(const q of rows) {
      const s=q[3],w=smooth(1-Math.max(start-s,s-end,0)/17);
      if(!w)continue;
      const p=mix(src,along(s));
      for(const k of [0,1])q[k]=round(q[k]*(1-w)+p[k]*w);
    }
  }
  physical.save(); raw.save(); saveCurve();
}

// 踏台按車包的五節車廂門位配置。實拍只用來確認股間、雙階、低台等特徵。
function forestSteps1230(put,solid,trip,s,h,model) {
  // 兩向都在同股行駛。固定在站心與前後各兩個客車節距，避免下山一端伸入岔口。
  // 每座依軌向分段，4.8 m 含停車誤差兩端各 1.8 m、車門 0.78 m 與曲線餘量。
  const offsets=[22.6,11.3,0,-11.3,-22.6];
  model.stepOffsets=offsets;
  for(const ds of offsets) for(let i=-2;i<=2;i++) {
    const m=s+ds+i*.96;
    const room=Math.min(...[-.48,0,.48].map(dx=>{
      const q=m+dx,near=trip.style.neighbors(q,trip.style.crossSection(q)).find(n=>n.delta*model.side>1.5);
      return Math.abs(near?.delta??2.4)-.48;
    }));
    // 獨立山彎道的車廂端部向股間甩出，內緣需留給門框，外緣止於鄰軌前。
    const edge=1.27;
    const width=Math.min(.32,room-edge-.13);
    const slope=Math.atan2(trip.at(m+.5).y-trip.at(m-.5).y,1);
    const span=Math.abs(i)===2 ? .98 : 1.08; // 曲線外側的相鄰踏板在內段多搭接幾公分
    for(const [x,y,w] of [[edge+width/2,.49,width],[edge+width+.065,.25,.13]]) {
      put(solid,m,x,y-h,w,.055,span,0x647174,0,0,slope);
      put(solid,m,x-w/2+.02,y+.032-h,.04,.01,span,0xc6b894,0,0,slope);
      if(i%2===0) put(solid,m,x,y/2-h,.065,y,.07,0x8b979a);
    }
  }
}

function forestYard1230(t,e,put,p,d) {
  if(e.spec.code!=='370')return;
  const up=t.id.endsWith('-a');
  d.extraPlatforms=1;
  for(let i=-37;i<37;i++) {
    const m=e.s+i+.5, section=t.style.crossSection(m);
    const other=t.style.neighbors(m,section).find(x=>x.delta>4 && x.delta<8);
    if(!other)continue;
    const slope=Math.atan2(t.at(m+.5).y-t.at(m-.5).y,1);
    const box=(x,y,w,h,c)=>put(p,m,x*e.side,y,w,h,1.07,c,0,0,slope);
    // 320332839 股間島台，444714191 站房側。對向車使用的月台也要看得到。
    const l=up?other.delta+1.23:1.23, r=up?l+2.7:other.delta-1.23;
    box((l+r)/2,-e.h*.5-.23,r-l,e.h+.34,0x857b69);
    box((l+r)/2,-.035,r-l,.07,0xc7bba4);
    for(const x of up?[l+.23]:[l+.23,r-.23])box(x,.005,.08,.01,0xe4bd59);
    // 留置股、道岔與斜接由 afr_station_spurs.mjs 連到現有鋼軌。
  }
}

export function forestPacks(src) {
  if (!src.includes('A&&oA(M,t,e,S,m,O);'))return src;
  for(const dir of ['a','b']) {
    const section='"afr-main-1-'+dir+'":[{name:', i=src.indexOf(section), j=src.indexOf(']',i);
    assert(i>=0 && j>i);
    let part=src.slice(i,j);
    for(const [code,en,side,params] of [
      ['360','Chiayi',dir==='a'?-1:1,'w:3,back:37,front:37,layout:"side"'],
      ['366','Dulishan',dir==='a'?-1:1,'w:2.76,back:9,front:9,layout:"side"'],
      ['370','Fenqihu',dir==='a'?1:-1,'w:3,back:37,front:37,layout:"'+(dir==='a'?'island':'side')+'"']
    ]) {
      const key='code:"'+code+'",en:"'+en+'"';
      const row=key+',side:'+side+',h:.52,d:1.18,'+params+'}';
      part=part.replace(key+'}',row); assert(part.includes(row));
    }
    // 兩向均走同一股。上山靠右股，停靠側在兩股中間。
    // https://www.youtube.com/watch?v=HJr5UA_mAfs&t=11340s
    // https://www.youtube.com/watch?v=HJr5UA_mAfs&t=12210s
    for(const code of ['371','372']) {
      const match=new RegExp('(code:"'+code+'",en:"[^"]+",side:)-?1,h:[^}]+}');
      assert(match.test(part));
      part=part.replace(match,(_,anchor)=>anchor+(dir==='a'?-1:1)+',h:.52,d:1.18,w:2.76,back:9,front:9,layout:"side"}');
    }
    src=src.slice(0,i)+part+src.slice(j);
  }
  const start='acrossTrack:!O,panels:1});',yard='A&&oA(M,t,e,S,m,O);';
  if(!src.includes('function forestSteps1230(')) {
    assert.equal(src.split(start).length,2);
    src=src.replace('new URLSearchParams(globalThis.location?.search).get("fill")==="2"&&(/^afr-main-1-', '(d.code==="366"||new URLSearchParams(globalThis.location?.search).get("fill")==="2")&&(/^afr-main-1-');
    src=src.replace('_1=X.side;X.source=c1','_1=X.side;if(!O)c1="獨立山股間踏階及站棚示意";X.source=c1');
    src=src.replace(start,start+'if(!O)('+forestSteps1230+')(Q,W,S,U,z,G);');
    src=src.replace(yard,yard+'('+forestYard1230+')(t,e,L,P,D);');
  }
  const stepStart=src.indexOf('function forestSteps1230('), stepEnd=src.indexOf(')(Q,W,S,U,z,G);',stepStart);
  assert(stepStart>0 && stepEnd>stepStart);
  src=src.slice(0,stepStart)+forestSteps1230+src.slice(stepEnd);
  const yardStart=src.indexOf('function forestYard1230('), yardEnd=src.indexOf(')(t,e,L,P,D);',yardStart);
  assert(yardStart>0 && yardEnd>yardStart);
  src=src.slice(0,yardStart)+forestYard1230+src.slice(yardEnd);
  const cases='["366","371","372"].includes(d.code)';
  if(!src.includes(cases)) {
    const first='(d.code==="366"||new URLSearchParams';
    const key='d.code==="366"&&d.name==="\\u7368\\u7ACB\\u5C71"';
    assert(src.includes(first)&&src.includes(key));
    src=src.replace(first,'('+cases+'||new URLSearchParams').replace(key,cases)
      .replace('c1="獨立山股間踏階及站棚示意"', 'c1=X.spec.name+"股間踏階及站棚示意"');
  }
  return src;
}

// 依 network.json 站場各股在 -150、-75、0、75、150 m 的橫斷取樣。
// 車包已繪製的本車、鄰車軌道與本車月台不重畫。地下站擴到最外側股以外才封牆。
// 對照 https://www.thsrc.com.tw/event/map/ 的各站圖。此為站內模型，非指派逐班股道。
function hsrYard1230(t,e,put,p,d,near,far,under) {
  const id=e.spec.code, south=t.id.endsWith('-a');
  const at=e===t.style.to?t.length:0;
  const table={
    '0990': south ? {
      rails:[[12.48,12.38,12.29,12.23,11.58],[20.95,21.05,21.15,21.28,20.89],[29.75,30.4,31.04,31.6,31.65],[37.06,37.3,37.71,38.14,38.09],[48.38,49.27,50.16,50.22,49.23]],
      islands:[[1,2],[3,4]], room:[54,4]
    } : {
      rails:[[-17.54,-18.62,-19.12,-18.76,-18.4],[-6.45,-6.55,-6.67,-6.79,-7.08],[10.76,10.32,9.89,9.46,9.03],[20.08,19.37,18.75,18.13,17.51],[32,31.58,31.04,30.5,29.96]],
      islands:[[0,1],[3,4]], room:[36,23]
    },
    '1000': south ? {
      rails:[[10.22,12.25,12.18,11.03,6.78],[16.2,17.8,17.9,16.7,11.6],[27.13,30.06,30.71,29.23,20.53]],
      islands:[[1,2]], neighbor:1, room:[35,4]
    } : {
      rails:[[-8.32,-12.44,-12.86,-12.31,-10.98],[4.68,5.7,5.7,5.54,6.04],[10.9,16.4,17.9,17.8,16.4]],
      islands:[[1,2]], neighbor:2, room:[17,23]
    },
    '1010':{rails:[],islands:[],room:[16,4]},
    '1020':{rails:[],islands:[],room:[9,35]},
    '1070': south ? {
      rails:[[13.95,12.93,11.7,11.63,11.57],[19.13,18.29,17.25,16.92,16.6],[31.29,30.37,29.26,27.8,26.33],[35.58,34.59,33.4,32.43,31.17],[48.65,47.54,46.22,44.3,42.36]],
      islands:[[1,2],[3,4]],neighbor:2
    } : {
      rails:[[-15.25,-16.1,-16.95,-17.17,-17.57],[-4.07,-4.25,-4.13,-4.23,-4.51],[10.48,11.25,12.01,12.06,11.94],[15.51,16.53,17.55,17.43,17.12],[30.01,29.64,29.26,30.3,31.19]],
      islands:[[0,1],[3,4]],neighbor:4
    }
  }[id];
  if(!table)return [near,far];
  const {room=[near,far],islands,rails,neighbor}=table;
  p.name='hsrYard';
  d.yardRoom=room;
  d.islandGap=s=>{
    if(!['0990','1000','1070'].includes(id))return null;
    const u=Math.max(0,Math.min(4,(s-at)/75+2)),k=Math.min(3,Math.floor(u));
    const row=rails[south?0:id==='1000'?0:2];
    return Math.abs(row[k]+(u-k)*(row[k+1]-row[k]));
  };
  d.extraPlatforms=id==='1020'?1:islands.length;
  const count=Math.ceil(e.cap/3), ds=e.cap/count;
  for(let i=-count;i<count;i++) {
    const m=e.s+(i+.5)*ds, slope=Math.atan2(t.at(m+ds/2).y-t.at(m-ds/2).y,ds);
    const u=Math.max(0,Math.min(4,(m-at)/75+2)),k=Math.min(3,Math.floor(u));
    const transverse=rails.map(row=>row[k]+(u-k)*(row[k+1]-row[k]));
    const adj=neighbor!==undefined||id==='1020'?t.style.neighbors(m,t.style.crossSection(m)):null;
    const rail=adj?.reduce((q,n)=>n.delta>q?n.delta:q,0);
    if(neighbor!==undefined && rail>1.5)transverse[neighbor]=rail;
    const bend=Math.abs(t.angle(m-ds/2)-t.angle(m+ds/2));
    const box=(x,y,w,h,color,yaw=0,len=ds+.025+Math.abs(x*Math.sin(bend)))=>
      put(p,m,x*e.side,y,w,h,len,color,0,yaw,slope);
    const slab=(left,right,two=true)=>{
      const mid=(left+right)/2, width=right-left;
      if(width<.9)return;
      box(mid,-.28-e.h*.5,width-.04,e.h+.35,0x777e82);
      box(mid,-.055,width,.11,0xc8c9c6);
      for(const sign of two?[-1,1]:[-1]) {
        const edge=mid+sign*(width*.5-.29);
        box(edge,.007,.1,.014,0xe5bb49);
        box(edge-.28*sign,.009,.23,.018,0xc2aa78);
      }
      if(!under)box(mid,5.42,width+.1,.21,0xbcc5ca);
      if(i%5===0)box(mid,(under?7.36:5.4)/2,.52,under?7.36:5.4,0x969e9f,0,.52);
    };
    if(id==='1020' && rail>15)slab(rail+1.8,rail+7.6,false);
    for(const [lo,hi] of islands)slab(transverse[lo]+1.83,transverse[hi]-1.83);
    for(const [j,x] of transverse.entries()) {
      if(j===neighbor&&rail>1.5)continue;
      const row=rails[j],yaw=-Math.atan2((row[k+1]-row[k]),75);
      box(x,-e.h-.326,3.3,.28,0xa5a6a2,yaw);
      for(const b of [-.7515,.7515]) {
        box(x+b,-e.h-.087,.07,.178,0x938c82,yaw);
      }
    }
  }
  return [Math.max(near,room[0]),Math.max(far,room[1])];
}

export function hsrPacks(src) {
  if(!src.includes('function approachHSR('))return src;
  if(!src.includes('function hsrYard1230(')){
    const anchor='A&&fA(y,t,e,C,m,O);';
    assert.equal(src.split(anchor).length,2);
    src=src.replace(anchor,'const room1230=('+hsrYard1230+')(t,e,U,P,D,C,m,A);A&&fA(y,t,e,room1230[0],room1230[1],O);');
    src=src.replace('l1((C-m)/2,O,C+m+.32,.3,','l1((room1230[0]-room1230[1])/2,O,room1230[0]+room1230[1]+.32,.3,');
    src=src.replace('for(let Y of[C,-m])l1(','for(let Y of[room1230[0],-room1230[1]])l1(');
    // 台北南下和板橋同層鄰線在本車月台背後，同樣保留。
    const before='-L.delta*z.side>3.2&&Math.abs(L.delta)<32';
    assert.equal(src.split(before).length,2);
    src=src.replace(before,'(-L.delta*z.side>3.2||(["1000","1010"].includes(z.spec?.code)&&L.delta>3.2))&&Math.abs(L.delta)<32');
  }
  // ST6 更新本車月台時仍保留獨立材質的站場，先以本車月台辨識車站。
  const i=src.indexOf('const room1230=('),j=src.indexOf('A&&fA(y,t,e,room1230[0]',i);
  assert(i>0&&j>i);
  src=src.slice(0,i)+'const room1230=('+hsrYard1230+')(t,e,U,new M2({emissive:A?3290681:1052687}),D,C,m,A);'+src.slice(j);
  src=src.replace('L.name="platform",y.add(L),b===P&&I&&I(L)}return b=>','L.name="platform",y.add(L),b===P&&I&&I(L)}if(y.children[0]?.material?.name==="hsrYard")y.children.push(y.children.shift());return b=>');
  // 南港地下站兩端各內縮 1.1 m，留 700T 編組及兩米端牆格的裕度。
  const door='o.code==="1010"&&(i.d=1.84)';
  if (!src.includes('o.code==="0990"&&(i.cap='))src=src.replace(door,door+',o.code==="0990"&&(i.cap=Math.max(155,i.cap))');
  // 南港正線渡線 593868463 在原本的分隔牆內，分洞端點退到最早共用軌面之前。
  src=src.replace('[0,442,642,10.7]','[0,316,642,11.6]').replace('trip.i===0?s=>s-442:null','trip.i===0?s=>s-316:null')
    .replace('[10,8500,8708,10.7]','[10,8500,8836,11.6]').replace('trip.i===10?s=>8708-s:null','trip.i===10?s=>8836-s:null')
    .replace('-fork134(s)/38','-fork134(s)/164');
  return src;
}

// © OpenStreetMap contributors，ODbL。各渡線按兩端共節點投影到相鄰的實體股，
// 取最近的 2 m 場景斷面，兩方向分別量。593871135 在中間接回鄰軌，分兩段。
// [way，南下站間、起、迄，北上站間、起、迄，起端是否在鄰軌]。
// 501139164 在左營終點外 460 m 以上，兩條路徑都不到該處。
export const crossovers=[
  [593871105,1,372,412,9,6798,6838,1],
  [593871117,1,274,306,9,6904,6938,0],
  [593876979,2,28736,28790,8,352,406,1],
  [501134072,10,30578,30694,0,618,734,0],
  [501132942,10,30328,30436,0,876,984,1],
  [593886864,4,31648,31778,6,898,1028,1],
  [500544357,6,1862,1994,4,26162,26296,1],
  [500544356,6,1662,1796,4,26360,26496,0],
  [500432907,5,59116,59254,5,1598,1734,0],
  [500544355,5,58858,58984,5,1868,1994,1],
  // 鐵道局 1120209 高鐵道岔故障異常事件圖 3-4、國土測繪中心 PHOTO2。
  // 板橋往桃園出隧道後兩組反向渡線。東組按航照約 121.45158°E 至 121.45065°E。
  ['1573-1572',2,1756,1850,8,27296,27390,1],
  [1061049434,2,2010,2104,8,27042,27136,0], // 1571–1570
  // 圖 3-4 的其餘站外渡線。按 PHOTO2 沿線逐段找兩股之間的斜軌，兩向各自投影。
  ['3551-3550',5,25452,25548,5,35304,35400,1], // 苑裡北側
  ['3571-3570',5,25632,25730,5,35122,35220,0], // 苑裡南側
  ['4571-4570',7,968,1066,3,23548,23646,0], // 彰化南端
  ['5051-5050',7,23476,23574,3,1036,1134,1], // 雲林北端
  ['5071-5070',8,802,900,2,32076,32174,0], // 雲林南端
  ['5571-5570',9,852,950,1,61378,61476,1], // 嘉義南端
  ['6051-6050',9,26474,26572,1,35756,35854,1], // 官田北側
  ['6551-6550',9,61382,61480,1,848,946,1], // 台南北端
  ['6571-6570',10,768,866,0,30440,30538,0], // 台南南端
  ['7051-7050',10,20166,20266,0,11040,11140,1], // 燕巢分歧前
  [706691358,7,722,790,3,23824,23894,1],
  [593892012,8,32136,32266,2,710,840,0],
  [1061049431,9,26750,26858,1,35300,35410,0],
  [593876978,3,374,428,7,29456,29508,0],
  [593871135,0,8746,8772,10,382,410,0],
  [593871135,0,8772,8826,10,330,382,1],
  [871108522,0,8666,8722,10,432,488,0],
  [593871144,0,8622,8660,10,494,534,1],
  [593868462,0,414,488,10,8664,8740,0],
  [593868463,0,322,384,10,8770,8830,1],
  [1474724620,3,28562,28676,7,1204,1318,1],
  [1474724622,4,922,1044,6,31626,31750,0],
  [706691360,5,892,990,5,59868,59966,0],
];

// 只補鋼軌、軌腰及軌道板。接頭貼到車包原有兩股的取樣點，既有正線行車路徑不變。
function crossover1230(rows,section,rail,base) {
  if(!rows)return;
  for(const [start,end,flip,way] of rows) {
    if(section[0].s<start || section[1].s>end)continue;
    const pair=section.map(a=>{
      // 桃園站前有兩股共線的片段，取標明的正線，避開同位置側線。
      const next=a.next.filter(b=>b.delta>2 && b.delta<14 && Math.abs(a.y-b.y)<1.5);
      const b=way===593876979?next.find(n=>n.type.way!=='706622448')??next[0]:next[0];
      if(!b)return null;
      const f=(a.s-start)/(end-start),k=flip?1-f:f;
      // 曲線上本股與鄰股方位不同，岔尖兩側的鋼軌也要貼合各自的斷面。
      const sn=a.sn+k*(b.sn-a.sn),cs=a.cs+k*(b.cs-a.cs),length=Math.hypot(sn,cs);
      return {s:a.s,x:a.x+k*(b.x-a.x),y:a.y+k*(b.y-a.y),z:a.z+k*(b.z-a.z),sn:sn/length,cs:cs/length};
    });
    if(pair.some(q=>!q))continue;
    base.span(pair,[-1.22,-.19],[1.22,-.19],'#d6d4ce');
    for(const v of [-.7515,.7515]){
      rail.span(pair,[v-.034,.002],[v+.034,.002],'#e7e3d6');
      for(const side of [-1,1]) {
        rail.span(pair,[v+side*.038,-.17],[v+side*.038,-.032],'#6d4937');
        rail.span(pair,[v+side*.038,-.032],[v+side*.034,.002],'#a09482');
      }
    }
  }
}

export function addCrossovers(src) {
  if(!src.includes('function approachHSR('))return src;
  const table={};
  for(const [way,a,b,c,d,e,f,flip] of crossovers){
    (table['thsr-main-a/'+a]??=[]).push([b,c,flip,way]);
    (table['thsr-main-b/'+d]??=[]).push([e,f,flip,way]);
  }
  const anchor='const spurs1221=', after='n1(f1,A1,s.at(j),s.thirdSide(j),!1,h1,e1,r1);';
  assert.equal(src.split(anchor).length,2);
  assert.equal(src.split(after).length,2);
  const block='const turnouts1230='+JSON.stringify(table)+'[t.id+"/"+t.i];\n'+crossover1230+'\n';
  const first=src.indexOf('const turnouts1230='), end=src.indexOf(anchor);
  if(first!==-1) {
    assert(first<end && src.slice(first,end).includes('function crossover1230('));
    assert(src.includes(after+'crossover1230(turnouts1230,f1,V,W);'));
    return src.slice(0,first)+block+src.slice(end);
  }
  src=src.replace(anchor,block+anchor);
  return src.replace(after,after+'crossover1230(turnouts1230,f1,V,W);');
}

// 只取有接到本車股的那一端。原節點先以 5 m 格投影，另有場景取整 1 m 誤差。
export function hsrSwitches(id, legs, old) {
  const own = [];
  const south = id === 'thsr-main-a';
  for(const [,a,b,c,d,e,f,flip] of crossovers) {
    const m = legs[south?a:d].m0 + (south ? flip ? c : b : flip ? f : e);
    own.push([m,flip?-1:1]);
  }
  // 593874817、593874818 的四個節點曾把板橋南端兩組正線道岔投到地下分層處。
  // 此處以車站相對里程比對個別舊投影，改由上面的兩條實際渡線各取本車一端。
  const station=legs[south ? 2 : 9].m0;
  const oldBanqiao=south ? [442,462] : [-497,-417];
  return old.filter(([s])=>!own.some(([m])=>Math.abs(m-s)<4)
    && !oldBanqiao.some(ds=>Math.abs(station+ds-s)<4)).concat(own).sort((a,b)=>a[0]-b[0]);
}
