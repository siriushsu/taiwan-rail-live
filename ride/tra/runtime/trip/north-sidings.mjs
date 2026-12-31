// 臺鐵北段站端短軌。圖徵及共用節點來自 © OpenStreetMap contributors（ODbL）。
// 縱距從每個站間自己的站心算，右正左負。舊車包有些支線只在一個方向出現，
// 有些在相鄰站間截為兩段。先找出舊折線，在實際鋼軌上取道岔的接點。
const sites = new Set(['1040','1120','1170','1180','1210','1230']);
export function hasSidings(t) {
  return /^tra-west-north-[ab]$/.test(t.id) && [t.a,t.b].some(s=>sites.has(s.code));
}
function sample(path,x) {
  const j=path.findIndex(p=>p[0]>=x);
  if(j<=0)return path[j===0?0:path.length-1][1];
  const [u,a]=path[j-1],[v,b]=path[j];
  return a+(b-a)*(x-u)/(v-u);
}
export function northSidings(t,lines) {
  if(!t.hasNorthSidings)return lines;
  const up=t.id.endsWith('-b'), changes=new Map();
  t.northStubs=[];
  t.surfaceRails=t.surfaceRails.filter(p=>!p.siding);
  for (const [end,station] of [t.a,t.b].entries()) {
    const code=station.code, home=end*t.length;
    if(!sites.has(code))continue;
    // stationOffset 只在本線改股時存在。所有端點存原車包橫距，繪製時才扣除改股量。
    const track=(x,d)=>lines.find(p=>p[0][0]<=home+x&&p.at(-1)[0]>=home+x&&Math.abs(sample(p,home+x)-d)<1);
    const at=(path,x)=>[x,sample(path,home+x)];
    // 高差也在接點插值，避免岔線在庫線旁懸空。
    const join=(path,x)=>[...at(path,x),sample(path.map(([s,,h])=>[s,h||0]),home+x)];
    function put(way,stop,points,previous) {
      const path=points.map(([x,...rest])=>[home+x,...rest]);
      Object.assign(path,{way,stop,end,siding:code});
      if(previous) {
        changes.set(previous,path);
        t.northStubs.push(path);
      } else t.surfaceRails.push(path);
      return path;
    }
    if(code==='1040') {
      // 樹林東側兩條盡頭線，內外股間有兩條連接線，從 1576463694 接 235772070。
      // 南端兩處圖資開口沒有車擋標記，不能把它們當作盡頭。
      const parent=up?track(-100,27.3):track(100,-11.9);
      if(!parent)continue;
      if(up) {
        put(1576463692,2,[[-279,14.26],[-255,17.5],[-210,28.59],[-148,35.47],[-130,33.84],[-93,34.79],[-53,34.72]]);
        put(1576463743,2,[[-282,9.92],[-221,14.37],[-203,16.94],[-191,18.99],[-179,21.29],[-160,25.19],[-135,28.69],[-122,30.38],[-51,31]]);
        put(1576463705,0,[[-122,30.38],[-93,34.79]]);
        put(1576463703,0,[[-255,17.5],[-208,22.14],[-160,25.19]]);
        put(1576463694,0,[at(parent,-212),[-179,21.29]]);
      } else {
        put(1576463692,1,[[56,-19.06],[95,-19.27],[132,-19.34],[149,-21.94],[210,-20.52],[256,-12.91],[281,-10.47]]);
        put(1576463743,1,[[54,-15.34],[124,-15.56],[136,-14.41],[161,-12.45],[180,-10.21],[192,-9.05],[203,-8.19],[222,-7.43],[284,-6.17]]);
        put(1576463705,0,[[95,-19.27],[124,-15.56]]);
        put(1576463703,0,[[161,-12.45],[208,-13.97],[256,-12.91]]);
        put(1576463694,0,[[180,-10.21],at(parent,213)]);
      }
    }
    if(code==='1120') {
      // 1061049451 已在車包裡。兩支盡頭軌從它的不同岔尖引出，
      // 不再額外畫一條平行約 36 m 的聯絡線。車擋沿各自的方向投影。
      const lead=up?track(100,24.63):track(-100,-3.88);
      if(!lead)continue;
      if(up) {
        put(1061049440,1,[[46.67,32.42],[78,32.1],[104,30.22],join(lead,126.06)]);
        put(1061049439,1,[[-24.38,27.92],[12,28.03],[51.2,27.09],join(lead,96.51)]);
      } else {
        put(1061049440,2,[join(lead,-126.59),[-104,-8.28],[-78,-10.12],[-47.19,-11.59]]);
        put(1061049439,2,[join(lead,-97.04),[-52,-6.62],[23.69,-6.64]]);
      }
    }
    if(code==='1170') {
      // 新豐外股在兩端各岔出一段安全側線。原北上車包只連到其中一端，
      // 返回 1061049426 後還和它重畫約 80 m。保留通往正線的末段。
      if(up) {
        const lead=t.surfaceRails.find(p=>p.end===end&&p.way===1061049426);
        const old=track(-120,20.15);
        if(!lead||!old)continue;
        const last=old.at(-1);
        changes.set(old,[lead.at(-1),last]);
        put(1061049424,0,[at(lead,-119),[-81,20.2],[-6,20.1],[62,20.29],at(lead,93)]);
        put(1061049425,1,[[-148,20.15],[-81,20.2]]);
        put(1061049423,2,[[62,20.29],[156,20.41]]);
        put(1061049422,2,[at(lead,132),[185,16.5],[222,14.26]]);
      } else {
        const lead=track(0,-3.85),side=track(0,-7.6);
        if(!lead||!side)continue;
        put(1061049424,0,[at(lead,-93),[-62,-7.61],[10,-7.6],[81,-7.51],at(lead,119)],side);
        put(1061049423,1,[[-156,-7.43],[-62,-7.61]],track(-120,-7.5));
        put(1061049425,2,[[81,-7.51],[120,-7.44],[148,-7.63]],track(126,-7.45));
        put(1061049422,1,[[-221,-4.49],[-184,-3.58],at(lead,-132)],track(-152,-3.75));
      }
    }
    if(code==='1180') {
      // 竹北三條短軌的岔尖都在 392574729，北端兩股不可併成一條。
      const lead=up?track(0,-3.36):track(0,13.83);
      if(!lead)continue;
      if(up) {
        put(392574730,2,[at(lead,-148.26),[-120,-5.6],[-82,-8],[-40.34,-8.48]],track(-60,-8.23));
        put(1175318570,1,[[88.78,-8.25],[194,-7.1],[222,-4.7],at(lead,232.16)],track(150,-7.58));
        put(392574731,1,[[92.31,-11.61],[222,-10.8],[254,-11.6],at(lead,382.87)],track(150,-11.25));
      } else {
        put(392574730,1,[[38.70,17.7],[82,17.01],at(lead,146.55)]);
        put(1175318570,2,[at(lead,-233.86),[-196,18.33],[-90.38,18.7]]);
        put(392574731,2,[at(lead,-384.57),[-255,22.4],[-93.89,22.1]]);
      }
    }
    if(code==='1210' && up) {
      // 新竹北上。庫外第 92837358 股繼續向南，並在 92837356 分出 1061049183。
      const lead=track(0,43.62), inner=t.surfaceRails.find(p=>p.way===92837356);
      if(!lead||!inner)continue;
      put(92837358,1,[[-260,42.84],at(lead,-2)]);
      put(1061049183,1,[[-262,52.33],[-82,52.62],[-64,51.78],at(inner,-34)]);
      put(233788499,1,[[64,49.99],[172,47.32],[201,45.06],[239,44.34],[268,44.49]]);
      put(966445991,0,[[268,44.49],[342,43.15]]);
      put(1061049180,2,[[342,43.15],[410,42.03]]);
      put(1061049144,0,[at(lead,136),[172,47.32]]);
    }
    if(code==='1230') {
      // 香山。北上進站的車包已帶南側引入段，從該段末端接續。
      if(up) {
        const south=track(-200,-7.82),main=track(-220,-3.6),north=track(0,-8.3);
        if(!main||!north)continue;
        const start=south?[[south.at(-1)[0]-home,south.at(-1)[1]]]:[at(main,-269),[-217,-7.95],[-177,-7.7]];
        put(1061049410,2,[...start,[-158,-7.57],[-67,-11.76],[-17,-13.47]]);
        put(1061049413,1,[[65,-13.72],[153,-14.08],[194,-13.26],[217,-10.18],at(north,241)],track(105,-13.86));
        put(1061049412,2,[[194,-13.26],[245,-11.6]],track(220,-12.4));
      } else {
        const lead=track(0,13.36);
        if(!lead)continue;
        put(1061049410,1,[[18,18.48],[70,16.5],[152,12.52],[158,12.25],[177,12.3],[218,12.5],at(lead,269)],track(60,16.88));
        put(1061049413,2,[at(lead,-241),[-217,15.08],[-194,18.07],[-152,18.54],[-64,18.38]],track(-108,18.45));
        put(1061049412,1,[[-245,16.66],[-194,18.07]],track(-220,17.4));
      }
    }
  }
  return changes.size?lines.map(p=>changes.get(p)??p):lines;
}
