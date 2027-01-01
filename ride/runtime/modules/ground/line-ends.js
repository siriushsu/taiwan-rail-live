// 路線頭尾外面的軌道。車包原本把最後一段直直畫一公里、高度不變，在山上會變成高牆或深溝。
// 這裡改成順著山坡彎的一小段，長度容得下停在站外的車身，盡頭放止衝擋。
(() => {
  if (window.lineEnds || new URLSearchParams(location.search).get('ends') === '0') return;
  // [長度 m, 往外走每公尺左轉多少（1/半徑）, 坡度, 只收自己這一股]。旁邊還有別的鐵路繼續走的，第四格填本線路基的半寬，
  // 盡頭外只拿掉這個寬度以內的東西。
  // 依原始高程挑軌面最貼地的一組。
  const END = {
    第一分道: [96, -1/300, .055], 第二分道: [96, 1/64, .055], 神木: [96, 1/64, .06],
    阿里山: [96, -1/300, -.025], 沼平: [96, -1/200, .015], 祝山: [96, 1/225, -.06],
    菁桐: [152, 1/300, -.025], 內灣: [154, 0, 0], 車埕: [189, 0, 0], 八斗子: [152, -1/900, -.025],
    雙城: [80, -1/150, .03],
    // 糖鐵橋頭線：花卉中心照航照往外約 36 公尺；捷運站那端圖資 22 公尺，留到放得下整列車
    花卉中心: [36, 0, 0], 捷運橋頭糖廠: [30, 0, 0, 2.4],
    // 烏樹林線兩端、新營線兩端依圖資順著留下的股道走；新營旁邊的台鐵、火燒店外的荒廢路段照航照收在樹叢前
    烏樹林: [80, [[185948.4,2580805.6,23.1],[185939.8,2580795.5,23.1],[185930.1,2580786.3,23.1],[185918.9,2580779.3,23.1],[185906.1,2580775.7,23.1],[185892.9,2580774.4,23.1],[185879.5,2580773.6,23.1]]],
    新頂埤: [60, [[184804.3,2582231.4,20.6],[184789.5,2582233.9,20.6],[184774.7,2582236.4,20.6],[184759.9,2582238.9,20.6],[184745.1,2582241.4,20.6]]],
    新營: [70, [[180650.6,2578256.6,15.1],[180658,2578268.6,15.1],[180665.8,2578280.1,15.1],[180674.2,2578291.4,15.1],[180682.4,2578302.7,15.1],[180690.3,2578314.3,15.1]], 0, 2.4],
    火燒店: [27, [[178602.4,2575884.1,10],[178593.3,2575874.1,10],[178584.2,2575864.1,10]]],
    // 蒜頭線：蒜頭站外是往高鐵嘉義站那一段的開頭（停駛中），順著繞過糖廠；故宮南院站外照圖資再過去一點就是盡頭
    蒜頭: [260, [[178607.3,2597564.3,9.7],[178620.6,2597567.5,9.7],[178633.9,2597570.7,9.7],[178647.2,2597573.9,9.7],[178660.5,2597577.1,9.7],[178673.8,2597580.2,9.7],[178687.2,2597582.8,9.7],[178700.8,2597583.9,9.7],[178714.4,2597584.3,9.7],[178728,2597583,9.7],[178740.8,2597578.3,9.7],[178752.1,2597570.6,9.7],[178763.2,2597562.6,9.7],[178774.2,2597554.5,9.7],[178785.1,2597546.3,9.7],[178795.8,2597537.8,9.7],[178806.5,2597529.3,9.7],[178817.2,2597520.8,9.7],[178827.9,2597512.3,9.7],[178838.5,2597503.7,9.7]]],
    故宮南院: [40, [[177703.1,2597225,9.6],[177703.1,2597211.7,9.6],[177703.1,2597198.4,9.6],[177703.1,2597185,9.6]]],
    // 虎尾運蔗線：糖廠那頭進到廠裡的卸蔗股道，十三號裝車場那頭是股道的盡頭
    虎尾糖廠: [245, [[193214.3,2622535.1,25.7],[193226.6,2622540.8,25.7],[193239,2622546.6,25.7],[193251.3,2622552.3,25.7],[193263.7,2622558.1,25.7],[193276,2622563.8,25.7],[193288.3,2622569.5,25.7],[193300.7,2622575.3,25.7],[193313,2622581,25.7],[193325.4,2622586.8,25.7],[193337.7,2622592.5,25.7],[193350,2622598.3,25.7],[193362.4,2622604,25.7],[193374.7,2622609.7,25.7],[193387.1,2622615.5,25.7],[193399.4,2622621.3,25.7],[193411.5,2622627.5,25.7],[193423.4,2622634.1,25.7],[193435.2,2622640.8,25.7]]],
    十三號裝車場: [190, [[177808.5,2625170.7,7.8],[177794.9,2625171,7.8],[177781.4,2625171.3,7.8],[177767.8,2625171.6,7.8],[177754.2,2625171.9,7.8],[177740.7,2625172.3,7.8],[177727.1,2625172.6,7.8],[177713.5,2625173.1,7.8],[177700,2625173.6,7.8],[177686.4,2625174.3,7.8],[177672.9,2625174.9,7.8],[177659.3,2625175.6,7.8],[177645.8,2625176.3,7.8],[177632.2,2625177.1,7.8],[177618.7,2625177.8,7.8]]],
    // 平溪線的車往猴硐開，接著宜蘭線的實際股道走
    三貂嶺: [1200, [[332963.3,2773360.9,115.1],[332952.4,2773400.7,115],[332929.1,2773481.1,112.9],[332916.4,2773548.9,111.4],[332915.5,2773592.7,110.3],[332921.8,2773648.4,108.9],[332941.8,2773699,109.3],[332961.1,2773737.9,110.3],[333015.3,2773812.9,112.7],[333036.4,2773846.4,112.7],[333063.8,2773909.5,111.2],[333075.1,2773978.2,109.5],[333080.5,2774025.9,108.3],[333085.9,2774073.6,107.1],[333092.9,2774142,105.4],[333091.1,2774182,104.4],[333089.3,2774222,103.3],[333082.4,2774287.2,101.7],[333080,2774329.3,101.8],[333077.6,2774371.4,101.9],[333083.9,2774432.1,101],[333097.8,2774494.7,100.9],[333117.7,2774552.3,99.6]]]
  };
  // 每條線 [起點外, 終點外]
  const LINE = {
    'afr-main-1': [, '第一分道'], 'afr-main-2': ['第一分道', '第二分道'], 'afr-main-3': ['第二分道', '神木'],
    'afr-shenmu': ['神木', '阿里山'], 'afr-zhaoping': ['阿里山', '沼平'], 'afr-zhushan': ['阿里山', '祝山'],
    'tra-pingxi': ['三貂嶺', '菁桐'], 'tra-neiwan': [, '內灣'], 'tra-jiji': [, '車埕'], 'tra-shenao': [, '八斗子'],
    'ntalrt-K': ['雙城'], 'tsc-qiaotou': ['花卉中心', '捷運橋頭糖廠'], 'tsc-wushulin': ['烏樹林', '新頂埤'], 'tsc-xinying': ['新營', '火燒店'], 'tsc-suantou': ['蒜頭', '故宮南院'], 'tsc-huwei': ['虎尾糖廠', '十三號裝車場']
  };
  const both = id => {
    const e = LINE[id.slice(0, -2)];
    return e && (id.endsWith('-b') ? [e[1], e[0]] : [e[0], e[1]]).map(k => END[k]);
  };
  const spans = new Map(), info = window.lineEnds = { version: 1, spans, chunks: 0, trimmed: 0 };

  function arc(at, s, way, [len, turn, grade]) {
    const p = at(s), q = at(s - way * 4), a = Math.atan2(p[1] - q[1], p[0] - q[0]), b = a + turn * len;
    const x = u => turn ? (Math.sin(a + turn * u) - Math.sin(a)) / turn : Math.cos(a) * u;
    const y = u => turn ? (Math.cos(a) - Math.cos(a + turn * u)) / turn : Math.sin(a) * u;
    return u => {
      const v = Math.min(u, len), w = u - v;
      return [p[0] + x(v) + Math.cos(b) * w, p[1] + y(v) + Math.sin(b) * w, p[2] + grade * (v < 20 ? v * v / 40 : v - 10), s + way * u, p[4]];
    };
  }
  // 接到別條線的股道：平滑通過各點，開頭的高低差在 120 公尺內接完
  function along(at, s, way, [, list]) {
    const p = at(s), q = at(s - way * Math.min(38, Math.hypot(list[0][0] - p[0], list[0][1] - p[1]))), P = [q, p, ...list], S = [0];
    for (let i = 2; i < P.length; i++) S.push(S.at(-1) + Math.hypot(P[i][0] - P[i-1][0], P[i][1] - P[i-1][1]));
    return u => {
      let i = 0;
      while (i < S.length - 3 && S[i+1] <= u) i++;
      const t = (u - S[i]) / (S[i+1] - S[i]), [a, b, c, d] = [P[i], P[i+1], P[i+2], P[i+3]];
      const f = k => t > 1 ? c[k] + (c[k] - b[k]) * (t - 1) : ((2*b[k]) + (c[k]-a[k])*t + (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t + (3*b[k]-a[k]-3*c[k]+d[k])*t*t*t) / 2;
      const h = b[2] + Math.min(1, t) * (c[2] - b[2]), m = Math.min(1, u / 120), near = p[2];
      return [f(0), f(1), near + (h - near) * m * m * (3 - 2 * m), s + way * u, p[4]];
    };
  }

  const C = window.curve90, B = window.b90;
  if (!C?.position || !B?.begin) return;
  const position = C.position, begin = B.begin, secs = B.secs;
  C.position = (path, route, from, flat) => {
    const at = position(path, route, from, flat), e = both(route.id);
    if (!e) return at;
    const s0 = path[0][3] - from.s, s1 = path.at(-1)[3] - from.s, make = (s, way, v) => v && (Array.isArray(v[1]) ? along : arc)(at, s, way, v);
    const head = make(s0, -1, e[0]), foot = make(s1, 1, e[1]);
    spans.set(route.id + '/' + from.s, { s0, s1, lo: head && !e[0][3] ? s0 - e[0][0] : -Infinity, hi: foot && !e[1][3] ? s1 + e[1][0] : Infinity,
      own: [head && e[0][3] && [s0 - e[0][0], -1, e[0][3]], foot && e[1][3] && [s1 + e[1][0], 1, e[1][3]]].filter(Boolean), headEnd: e[0], footEnd: e[1] });
    return s => head && s < s0 ? head(s0 - s) : foot && s > s1 ? foot(s - s1) : at(s);
  };

  // 地形、路堤、種樹都吃 points；股道、號誌吃 trackEnd。兩邊都只到盡頭為止。
  function limit(trip) {
    const e = spans.get(trip.id + '/' + trip.a.s);
    if (!e || trip.lineEnd) return e;
    trip.lineEnd = e;
    const points = trip.points;
    trip.points = (a, b) => {
      a = Math.max(a, e.lo); b = Math.min(b, e.hi);
      const x = e.lo > -1e9 ? Math.max(a, e.s0) : a, y = e.hi < 1e9 ? Math.min(b, e.s1) : b;
      if (x >= y) return points(a, b);
      const out = points(x, y);
      for (let s = x - 8, end = false; a < x && !end; s -= 8) { end = s <= a; out.unshift(trip.position(end ? a : s)); }
      for (let s = y + 8, end = false; b > y && !end; s += 8) { end = s >= b; out.push(trip.position(end ? b : s)); }
      return out;
    };
    trip.style.trackEnd = Math.min(trip.style.trackEnd, 2 * Math.floor(e.hi / 2));
    return e;
  }
  B.begin = (scene, trip) => { limit(trip); return begin(scene, trip); };

  // 僅列已核對為盡頭的股道；場景截斷處、轉轍岔尖與跨站延續的線不設車擋。
  // 站場與車包共用 2 m 斷面，支線按最末一段的切線定向，支撐落在鋼軌內。
  const stub = new Set([444296753,444296755,1216098256,1216098258,1216098260,789792696,1138466091,
    1227470394,1227470395,1227470396,1227470397,'shenmu-2']);
  function buffers(t) {
    const posts = [], st = t.style;
    function add(way, p, q, s) {
      if (!p || !q) return;
      const dx = p.x-q.x, dz = p.z-q.z, length = Math.hypot(dx,dz);
      if (!(length > .1)) return;
      const a = dx/length, b = dz/length, r = 1.32;
      posts.push({ way, s, a, b, center: { x:p.x-r*a, y:p.y-r*(p.y-q.y)/length, z:p.z-r*b } });
    }
    // 臺鐵場線的兩端不一定是盡頭，依個別圖徵的端點標記放置。
    if (t.id.startsWith('tra-')) {
      for (const {way,p,q,s} of t.southPosts || []) add(way,p,q,s);
      for (const {way,p,q,s} of t.centralPosts || []) add(way,p,q,s);
      for (const {way,p,q,s} of t.eastPosts || []) add(way,p,q,s);
      const lift = (s,d) => {
        const p = st.crossSection(s);
        return {x:p.x+p.cs*d, y:p.y, z:p.z-p.sn*d};
      };
      for (const path of [...(t.surfaceRails || []), ...(t.northStubs || [])]) {
        if (!path.stop) continue;
        const point = ([s,d]) => lift(s,d-(t.stationOffset?.(s)??0));
        if (path.stop & 1) add(path.way,point(path[0]),point(path[1]),path[0][0]+1);
        if (path.stop & 2) add(path.way,point(path.at(-1)),point(path.at(-2)),path.at(-1)[0]-1);
      }
      const k = t.undergroundYards?.['0900'];
      if (k) {
        const dir=t.id.endsWith('-a')?1:-1, s=dir>0?k.start:k.end;
        k.widths(s).forEach((d,i)=>add(k.ways[i],lift(s,d),lift(s+dir*2,d),s+dir));
      }
      return posts;
    }
    for (const [station,home,sign] of [[t.a,0,-1],[t.b,t.length,1]]) {
      const branch = {374:[1216098266,77.367],375:[746106061,95.215],377:[789792698,44]}[station.code];
      if (branch) {
        const s = home + sign * branch[1];
        add(branch[0], st.crossSection(s), st.crossSection(s-2*sign), s-sign);
      }
      const cy = station.code === '360';
      if (!cy && station.code !== '381') continue;
      const s = home + sign * (cy ? 65.541 : 55.736);
      add(cy ? 550543649 : 229516472, st.crossSection(s), st.crossSection(s-2*sign), s-sign);
      if (cy) {
        const at = x => st.neighbors(x,st.crossSection(x)).find(n => n.type.way === '840968352');
        const end = sign*2*Math.floor((sign*home+66.2357)/2);
        add(840968352, at(end), at(end-sign*2), end-sign);
      }
    }
    for (const [way,grid,from,to] of st.forestRails || []) {
      if (!stub.has(way) || Boolean(from) === Boolean(to)) continue;
      const lift = ([s,d]) => {
        const p = st.crossSection(s);
        return {x:p.x+p.cs*d,y:p.y,z:p.z-p.sn*d};
      };
      const tip = from ? grid.at(-1) : grid[0], next = from ? grid.at(-2) : grid[1];
      add(way, lift(tip), lift(next), tip[0]+(from ? -1 : 1));
    }
    for (const {way,path,firstStop,lastStop} of st.forestYards || []) {
      if (firstStop) add(way, path[0], path[1], path[0].s);
      if (lastStop) add(way, path.at(-1), path.at(-2), path.at(-2).s);
    }
    return posts;
  }

  const LONG = 128;
  B.secs = (map, scene, trip) => {
    const back = secs?.(map, scene, trip), e = trip.lineEnd;
    // 先掛載分塊，再設定車包的地下站配線。首次建立軌段時才能取得基隆各股端點。
    const rail = trip.id.startsWith('afr-') || trip.turntable1208 || trip.hasNorthSidings || trip.hasCentralPosts || trip.hasEastPosts || trip.hasSouthPosts || trip.southPosts?.length || trip.centralPosts?.length || trip.surfaceRails?.some(p=>p.stop) ||
      trip.a?.code==='0900' || trip.b?.code==='0900';
    if (!e && !rail) return back;
    let posts;
    const has = map.has, set = map.set;
    if (e) map.has = k => (k + 1) * LONG <= e.lo || k * LONG >= e.hi || has.call(map, k);
    map.set = (k, group) => {
      info.chunks++;
      if (e && k * LONG < e.lo + 2 && (k + 1) * LONG > e.lo) finish(group, trip, e.lo, -1, e.headEnd);
      if (e && k * LONG < e.hi && (k + 1) * LONG > e.hi - 2) finish(group, trip, e.hi, 1, e.footEnd);
      for (const [s, way, half] of e?.own || []) if (way > 0 ? (k + 1) * LONG > s : k * LONG < s) {
        finish(group, trip, s, way, Math.floor((s - way) / LONG) === k ? [0] : null, half);
      }
      posts ??= rail ? buffers(trip) : [];
      for (const post of posts) if (Math.floor(post.s / LONG) === k) {
        stop(group, post.center, post.a, post.b, trip.style, post.way);
      }
      const table=trip.fangliaoTable;
      if (table && Math.floor(table.s / LONG) === k) turntable(group,trip,table);
      return set.call(map, k, group);
    };
    return back;
  };

  // 盡頭所在的那一段：切掉外側，放止衝擋
  function finish(group, trip, s, way, end, half = Infinity) {
    const p = trip.at(s), q = trip.at(s - way * 4), m = Math.hypot(p.x - q.x, p.z - q.z) || 1, dx = (p.x - q.x) / m, dz = (p.z - q.z) / m;
    const out = (x, z) => (x - p.x) * dx + (z - p.z) * dz > .05 && Math.abs((z - p.z) * dx - (x - p.x) * dz) < half;
    for (const o of group.children) {
      if (o.isInstancedMesh) {
        const a = o.instanceMatrix.array;
        for (let i = 0; i < a.length; i += 16) if (out(a[i+12], a[i+14])) { a.fill(0, i, i + 12); info.trimmed++; }
        o.instanceMatrix.needsUpdate = true;
        continue;
      }
      const v = o.geometry?.attributes.position?.array, ix = o.geometry?.index?.array;
      if (!v || !ix) continue;
      const keep = [];
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i] * 3, ix[i+1] * 3, ix[i+2] * 3];
        if (out((v[a] + v[b] + v[c]) / 3, (v[a+2] + v[b+2] + v[c+2]) / 3)) info.trimmed++;
        else keep.push(ix[i], ix[i+1], ix[i+2]);
      }
      if (keep.length < ix.length) o.geometry.setIndex(keep);
    }
    if (!end) return;
    if (trip.turntable1208) return turntable(group,trip);
    // 祝山辦客股已依圖資在 55.736 m 收尾，不能再於推估的坡面末端擺一個車擋。
    if (!trip.id.startsWith('afr-') && !Array.isArray(end[1])) stop(group, q, dx, dz, trip.style);
  }

  // 內灣 1058775782。兩股在坑緣止住，只有岔出的短股放止衝擋。
  // 轉盤靜置對準 531230569，轉盤中心與接入角由同一個平面圖求得。
  function turntable(group,t,table) {
    const like=group.children.find(o=>!o.isInstancedMesh&&o.isMesh&&o.material?.vertexColors&&!o.material.map);
    if(!like)return;
    if (!table) {
      const s=t.turntable1208.home, origin=t.at(s), [E,N]=t.position(s);
      table={x:origin.x+268546.905-E,z:origin.z+N-2733002.776,y:origin.y,radius:12.28,dx:4.612/12.262,dz:11.362/12.262};
    }
    const {x,y,z,radius,dx,dz}=table, fangliao=table.way===1054705380;
    const pos=[],color=[],rim=[.32,.31,.27],steel=[.2,.24,.23],surface=[.105,.106,.09];
    const point=(a,b,h)=>[x+a*dx-b*dz,y+h,z+a*dz+b*dx];
    const ring=(i,r,h)=>point(r*Math.cos(i*Math.PI/40),r*Math.sin(i*Math.PI/40),h);
    function quad(a,b,c,d,tint) {
      for(const p of [a,b,c,a,c,d]){pos.push(...p);color.push(...tint)}
    }
    // 深色底盤、環形軌與混凝土坑緣。
    for(let i=0;i<80;i++){
      for(const [r,R,h,col] of [[0,radius,-.27,surface],[radius-.76,radius-.67,-.256,steel],[radius,radius+.4,-.08,rim]]){
        quad(ring(i,r,h),ring(i+1,r,h),ring(i+1,R,h),ring(i,R,h),col);
      }
      quad(ring(i,radius,-.27),ring(i,radius,-.08),ring(i+1,radius,-.08),ring(i+1,radius,-.27),rim);
    }
    function bar(a,b,h,l,w,k,col) {
      const corners=(Y)=>[point(a-l,b-w,Y),point(a-l,b+w,Y),point(a+l,b+w,Y),point(a+l,b-w,Y)];
      const bottom=corners(h-k),top=corners(h+k);
      quad(...top,col);
      for(let i=0;i<4;i++)quad(bottom[i],bottom[(i+1)%4],top[(i+1)%4],top[i],col);
    }
    const green=[.09,.23,.2],hand=[.79,.53,.1];
    bar(0,0,-.18,radius-.12,1.48,.095,green);
    const ties=Math.floor((radius-.42)/.61);
    for(let j=-ties;j<=ties;j++)bar(j*.61,0,-.073,.103,1.08,.023,[.22,.17,.115]);
    for(const d of [-1,1]) {
      bar(0,d*.5675,-.024,radius-.03,.034,.026,[.51,.5,.48]);
      // 枋寮為灰色側梁，內灣為開放式欄杆。枋寮盤口外的止衝擋只在月台側短股。
      if(fangliao){
        const grey=[.55,.54,.52],rib=[.35,.34,.33];
        const beam=(u,h)=>point(u,1.42*d,h);
        for(const sign of [-1,1]){
          const end=(radius-.2)*sign;
          const corners=[beam(0,-.16),beam(end,-.16),beam(end,.24),beam(0,1.48)];
          quad(...corners,grey);quad(...corners.reverse(),grey);
          for(let j=1;j<=4;j++){
            const height=1.48-j*1.24/5;
            bar(end*j/5,d*1.42,height/2,.035,.075,height/2,rib);
          }
        }
        continue;
      }
      bar(0,d*1.34,.92,11.6,.037,.035,hand);
      bar(0,d*1.34,.46,11.6,.026,.026,green);
      for(let j=-8;j<=8;j++)bar(j*1.45,d*1.34,.405,.032,.032,.52,green);
    }
    if(fangliao){
      bar(-radius+1.65,2.03,.81,.74,.66,1.0,[.64,.63,.6]);
      bar(-radius+1.65,2.03,1.32,.76,.68,.31,[.08,.13,.16]);
      bar(-radius+1.65,2.03,1.88,.83,.72,.08,[.32,.32,.3]);
    }
    const g=new like.geometry.constructor(),Attr=like.geometry.attributes.position.constructor;
    g.setAttribute('position',new Attr(new Float32Array(pos),3));
    g.setAttribute('color',new Attr(new Float32Array(color),3));
    g.computeVertexNormals();
    const mesh=new like.constructor(g,like.material);
    mesh.name=fangliao?'fangliao-turntable':'neiwan-turntable';
    mesh.userData.turntable={x,y,z,radius};
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }

  // 止衝擋：兩根立柱、一根橫木、兩根斜撐。林鐵用木頭，其他用漆紅白的鋼料。
  function stop(group, p, dx, dz, style, way) {
    const like = group.children.find(o => !o.isInstancedMesh && o.isMesh && o.material?.vertexColors && !o.material.map);
    if (!like) return;
    const forest = style.family === 'forest', half = forest ? .42 : .56, wide = forest ? .95 : 1.2;
    const wood = [.13, .075, .04], steel = [.09, .1, .11], red = [.5, .03, .025], pale = [.72, .7, .64], pos = [], col = [];
    // a 沿軌往外、c 橫向
    const at = ([c, y, a]) => [p.x + dx * a - dz * c, p.y + y, p.z + dz * a + dx * c];
    function bar(A, Z, w, h, color) {
      const d = Z.map((v, i) => v - A[i]), up = Math.abs(d[1]) > Math.abs(d[0]) ? [0, 0, 1] : [0, 1, 0], side = Math.abs(d[0]) > .1 ? [0, 0, 1] : [1, 0, 0];
      const K = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i, j]) => [0, 1, 2].map(k => side[k] * i * w / 2 + up[k] * j * h / 2));
      const c = [A, Z].map(e => K.map(k => at(e.map((v, i) => v + k[i]))));
      const quad = (a, b, d2, e, l) => { for (const v of [a, b, d2, a, d2, e]) { pos.push(...v); col.push(...color.map(x => x * l)); } };
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(c[0][i], c[0][j], c[1][j], c[1][i], [.7, 1, 1.15, .85][i]); }
      quad(...c[0], .9); quad(...c[1], .9);
    }
    for (const x of [-half, half]) {
      bar([x, -.3, 0], [x, .92, 0], .17, .17, forest ? wood : steel);
      bar([x, -.2, 1.15], [x, .74, .1], .14, .14, forest ? wood : steel);
    }
    if (forest) {
      bar([-wide, .72, -.13], [wide, .72, -.13], .2, .3, wood);
      for (const x of [-half, half]) bar([x-.11, .72, -.24], [x+.11, .72, -.24], .024, .19, pale);
    }
    else for (let i = 0; i < 6; i++) bar([-wide + i * wide / 3, .72, -.13], [-wide + (i + 1) * wide / 3, .72, -.13], .16, .3, i % 2 ? pale : red);
    const g = new like.geometry.constructor(), Attr = like.geometry.attributes.position.constructor;
    g.setAttribute('position', new Attr(new Float32Array(pos), 3));
    g.setAttribute('color', new Attr(new Float32Array(col), 3));
    g.computeVertexNormals();
    const mesh = new like.constructor(g, like.material);
    if (way) mesh.userData.bufferWay = way;
    mesh.name = 'line-end'; mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
})();
