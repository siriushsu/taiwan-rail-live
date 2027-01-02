// 開列車的場景接點：月台門的容許誤差，停車時照樣走的天氣與人車，沿線號誌機的燈號，報站與車聲。
// 車包不改，執行時包一層。要排在 drive.js 之後、車包之前。
(() => {
  'use strict';
  const w = window, ride = w.RideDrive, tail = w.tail90, crowd = w.RailCrowd135, plan = w.trip23;
  const seen = new WeakSet();          // 已經接好的東西
  let dt = 0, stamp = 0;               // 這一格過了幾秒，暫停是 0
  let sky = 0;                         // 天氣的時鐘，列車停著也走
  let hour = 0, told = false;          // 遊戲時刻，鄰車照它走
  let walk = null;                     // 乘客這一格用的秒數
  let reach = 0, signals = [], head = 0, base = 0;

  // 每格畫面最先問到的接點
  const {light, meet} = tail;
  tail.light = function(lamp, eye, tangent, exposure, state) {
    const {trip, playing} = w.core90, now = performance.now();
    dt = playing ? Math.min(.25, (now - stamp)/1000) : 0;
    stamp = now;
    sky += dt;
    if (!told) hour += dt;
    head = state.s;
    base = trip.a.s;
    dress(lamp.parent);
    pair();
    junctions(trip);
    return light.apply(this, arguments) || shine(lamp, eye, tangent, exposure, state);
  };

  // 車頭燈：0 關、1 近光、2 遠光。近光就是車包原本的亮度；回 true 表示已經排好，車包不用再算
  let beam = 1, dim = 0, far = null;
  function shine(lamp, eye, tangent, {exposure}, {night}) {
    far ??= lamp.distance;
    dim = 29*exposure + 15*night*(1 - exposure);
    lamp.distance = beam === 2 ? far*3 : far;
    if (beam === 1) return false;
    lamp.position.copy(eye.position).addScaledVector(tangent, beam ? 15 : 6);
    lamp.intensity = beam ? dim*3.2 : 0;
    return true;
  }

  // 雨、水面、雲與玻璃上的水共用天空材質的 clock；路上的車另外傳秒數
  function dress(scene) {
    for (const o of scene.children) {
      if (seen.has(o)) continue;
      seen.add(o);
      const {solar, clock} = o.material?.uniforms ?? {}, drive = o.userData.drawStreet48;
      if (solar && clock) Object.defineProperty(clock, 'value', {get:() => sky, set() {}});
      if (drive) o.userData.drawStreet48 = (t, at) => drive(sky, at);
    }
  }

  // 實景月台的門跟著車門開。實景載不到時換回車包自帶的月台，它要車頭正對月台中心才開，容許範圍內就當作對到
  const {stn91} = w;
  if (stn91) w.stn91 = (three, scene, trip, at, make) => stn91(three, scene, trip, at, () => {
    const draw = make();
    return (state, eye) => {
      const stop = at.s ? ride.leg.stopB : ride.leg.stopA;
      draw(state.door > 0 && Math.abs(state.s - stop) <= reach ? {...state, s:at.s} : state, eye);
    };
  });

  // 拿天氣、鄰車或乘客的秒數來問里程的，回答列車現在的
  const near = w.b90, {begin} = near;
  near.begin = function(scene, trip) {
    const out = begin.apply(this, arguments), {clock} = trip;
    if (seen.has(trip)) return out;
    seen.add(trip);
    trip.clock = u => {
      const {trip:now, t} = w.core90 ?? {};
      if (now !== trip) return clock(u);
      if (u === sky || u === hour) return clock(t);
      return clock(walk !== null && Math.abs(u - walk) <= 1 ? t + u - walk : u);
    };
    return out;
  };

  // ── 乘客 ────────────────────────────────────────────
  // 列車停在半路時自己往下演，演到到站前半分鐘等列車跟上，下車的人才不會提早走
  w.RailCrowd135 = Object.create(crowd, {install:{enumerable:true, configurable:true, writable:true, value(three, trip, ...rest) {
    const draw = crowd.install(three, trip, ...rest), end = trip.duration - 30;
    let at = -Infinity;
    return state => {
      at = state.t < 0 || state.t > end ? state.t : Math.max(state.t, Math.min(at + dt, end));
      walk = at;
      // 乘客使用另一個時鐘，鏡頭卻是同一台。把靠窗標記交還原本的這一格，
      // 否則外層會再轉一次頭，左右窗都變成朝車尾看。
      const frame = {...state, t:at};
      try {
        draw?.(frame);
        if (frame.byWindow) state.byWindow = true;
      } finally { walk = null; }
    };
  }}});

  // ── 鄰車 ────────────────────────────────────────────
  // 車窗頁從班表挑一班當本車，照那班的時刻找會遇到誰。改成直接照遊戲時刻：
  // 接下來一小時會出現在這兩站之間的對向車都算，停站等會車才等得到；同向的只算在這兩站待避的
  const setHour = ride.clock, others = w.meet90 ??= {}, query = new URLSearchParams(location.search);
  const [date, time = '0:0'] = (query.get('tw1at') ?? '').split('T'), [hh, mm] = time.split(':');
  hour = hh*3600 + mm*60;
  ride.clock = (sec, more) => { hour = sec; setHour(sec, more); };
  tail.meet = function(state) { return {...meet.call(this, state), t:hour}; };
  query.set('date90', date);
  query.set('time90', time);

  // 每個站間的對向車與鄰軌。下一個站間會提早蓋好，所以照站間分開記；鄰軌在另一條隧道裡，旁邊有車也看不到、聽不到
  const beside = {};
  // 開過的站間要放手，不然整個場景會一直留在記憶體。載入線路檔的標籤還在頁面上，它的回呼也牽著當時那個場景
  let left = null;
  ride.on('leg', () => {
    const {id, i} = w.core90.trip, now = id + i;
    if (left !== now) delete beside[left];
    left = now;
    for (const tag of document.scripts) if (tag.src.endsWith(`/${id}.js`)) tag.onload = tag.onerror = null;
  });
  Object.defineProperty(others, 'railAt', {configurable:true, enumerable:true, set(at) { beside[others.routeId + others.i] = {at, root:others.root, G:others.G, dir:others.pick?.seg.dir}; }});

  let list = null;
  Object.defineProperty(others, 'encounters', {configurable:true, enumerable:true, get:() => list, set(found) {
    const {G, pick, routeId, i} = others, {from, to, dir} = pick.seg, leg = plan?.legs.find(l => l.line === routeId && l.leg === i);
    const lo = Math.min(from, to), hi = Math.max(from, to), spans = (k, next) => next && Math.min(k, next[0]) < hi && Math.max(k, next[0]) > lo;
    // 這兩站的時刻；跳站沒列的，拿前後停的那兩站
    const here = ({st}) => st.filter(([k], n) => k === from || k === to || spans(k, st[n - 1]) || spans(k, st[n + 1]));
    const real = leg && w.driveReplay?.legs[plan.legs.indexOf(leg)];
    // 高鐵：hsr.mjs 已經挑好本車（網址帶了車次就是那一班）、算好哪班車在哪一站超過誰，這裡照用
    const hsr = G.sys === 'thsr' && query.has('train90') && pick.times, twin = t => found.find(e => e.same && e.train === t.n);
    const mine = hsr || (real ? [[from, ...real[0]], [to, ...real[1]]] : leg ? [[from, leg.a.arrSec, leg.a.depSec], [to, leg.b.arrSec, leg.b.depSec]] : here(pick.t));
    const near = G.trains.map(t => ({t, at:here(t)})).filter(({at}) => at.length);
    const where = (at, test) => at.filter(([k, arr, dep]) => mine.some(([j, a, d]) => j === k && test(arr, dep, a, d))).map(([k]) => k), both = (arr, dep, a, d) => arr <= d && dep >= a, first = (arr, dep, a) => arr < a;
    if (guest.train) {                 // 遊戲自己開的快車：從後面來，在讓得了車的那幾站開過去
      const at = [from, to].filter(k => guest.yards.includes(G.stations[k].name));
      if (at.length) found.guest = {train:guest.train.n, s:(G.stations[from].s + G.stations[to].s)/2, passes:{at, first:[]}};
    }
    // 知道車次就照車次；不知道的，開車時刻差不到 100 秒的就是它，但到得晚又走得早的是在旁邊超過去的另一班（跟 drive/core/passing.js 同一個條件）
    const inside = (arr, dep, a, d) => arr - a > 60 && d - dep > 20, no = String(leg?.serviceNo);
    const twins = (t) => { const by = due.get(t)?.by ?? 0; return (arr, dep, a, d) => Math.abs(dep - by - d) < 100 && !inside(arr - by, dep - by, a, d) && !inside(a, d, arr - by, dep - by); };
    const own = hsr ? [pick.t.n] : w.driveReplay ? [w.driveReplay.no] : no !== 'drive' && near.some(({t}) => String(t.n) === no) ? [no] : near.filter(({t, at}) => t.dir === dir && where(at, twins(t)).length).map(({t}) => t.n);
    const met = near.filter(({t, at}) => t.dir === dir ? !own.includes(t.n) && !w.driveOwn?.(routeId, plain(t.n)) && (hsr ? twin(t) : where(at, both).length)
      : at[0][1] < hour + 3600 && at.at(-1)[2] > hour - 60);
    met.sort((p, q) => p.at[0][1] - q.at[0][1]);
    found.splice(0, found.length, ...(found.guest ? [found.guest] : []), ...met.map(({t, at}) => ({train:t.n, s:(G.stations[from].s + G.stations[to].s)/2, ...(t.dir === dir && {passes:{at:where(at, both), first:where(at, first)}})}))); // 同向的在哪幾站並排、哪幾站是它先到
    Object.assign(pick, {dep:0, run:0}); // 之後就直接用遊戲時刻問各車的位置
    list = found;
  }});
  // 後面有自強號：同方向的班次全部拿掉，換成遊戲自己開的那一班。times 是它經過每一站的秒數，late 整張一起往後挪
  const guest = {train:null, st:null, yards:[], late:null};
  function chase(G) {
    const {times, yards} = w.driveGuest, dir = others.routeId === G.routes.b ? -1 : 1, base = G.trains.find(t => /^自強\(3000/.test(t.k)) ?? G.trains.find(t => t.ty === '自強');
    const stops = [...G.stations.keys()].filter(k => times[G.stations[k].name] !== undefined).sort((a, b) => times[G.stations[a].name] - times[G.stations[b].name]);
    guest.st = stops.map(k => [k, times[G.stations[k].name], times[G.stations[k].name], 0]);
    guest.yards = yards;
    guest.train = {...base, n:'guest', dir, m:-1, st:guest.st.map(([k, t]) => [k, t - 1e7, t - 1e7, 0])};
    G.trains.splice(0, G.trains.length, ...G.trains.filter(t => t.dir !== dir), guest.train);
  }
  // 班表讀進來先整理
  let book = null;
  if (plan) query.set('train90', 'drive');
  Object.defineProperty(others, 'G', {configurable:true, enumerable:true, get:() => book, set(G) {
    if (G === book) return;
    book = G;
    const {stations, trains} = G, order = [...stations.keys()], end = order.at(-1);
    if (stations[0].name === stations[end].name) {
      // 環狀的輕軌：繞完一圈的終點寫成了起點那一站，反向的班次大半標成正向
      G.bStations = [];
      for (const t of trains) {
        const up = t.st[2][0] > t.st[1][0], turn = up ? t.st.at(-1) : t.st[0];
        t.dir = up ? 1 : -1;
        if (turn[0] === 0) turn[0] = end;
      }
    }
    // 重播某一天：每班車改照那天實際的時刻
    if (w.driveReplay) for (const t of [...trains]) {
      const real = w.driveReplay.times(t.n, t.st.map(([k, arr, dep]) => [stations[k].name, arr, dep]));
      if (real === false) trains.splice(trains.indexOf(t), 1);   // 那天沒開
      if (real) t.st = t.st.map(([k, , , how], n) => [k, ...real[n], how]);
    }
    if (w.driveLate) for (const t of trains) shift(t, w.driveLate(others.routeId, plain(t.n)));   // 台鐵的即時誤點
    if (w.driveGuest) chase(G);
    if (plan) {
      // 沒有車停的站挑不到本車，整段就沒有鄰車：墊一班每站都停的給它挑，時間在很久以前，不會被畫出來
      const back = others.routeId === G.routes.b;
      if (back) order.reverse();
      trains.push({n:'drive', dir:back ? -1 : 1, m:-1, d:'', st:order.map((k, n) => [k, n*1e4 - 1e7, n*1e4 - 1e7, 1])});
      G.resolvedDate = date; // 車窗頁會自己錯開單線上的班次，那就跟遊戲的時刻對不起來了
    }
  }});
  history.replaceState(null, '', location.pathname + '?' + query);

  // 遊戲裡會等本車的、照即時資料誤點的列車，畫面上晚一樣久
  const due = new WeakMap();
  const plain = no => String(no).replace(/^0+(?=\d)/, ''); // 高鐵的班表寫 0809，遊戲寫 809
  function shift(t, late) {
    const {st, by} = due.get(t) ?? {st:t.st, by:0};
    if (late === by) return;
    due.set(t, {st, by:late});
    t.st = st.map(([k, arr, dep, ...how]) => [k, arr + late, dep + late, ...how]);
  }
  function delay({no, late}) {
    for (const t of others.G?.trains ?? []) if (plain(t.n) === plain(no)) shift(t, late);
  }

  // 停靠的車關門了沒：true 在關門、false 還不能走、null 不開門、沒有就照班表（passing/doors.mjs）
  let shuts = new Map();
  others.gate = t => shuts.get(plain(t.n));

  // ── 沿線號誌機 ──────────────────────────────────────
  // 遊戲只給車頭前方的，由近到遠。本車過了的照車窗頁原本的，車身還在後面就是紅的
  const LAMP = {green:'G', yellow:'Y', double:'Y', red:'R'}, board = w.RideSignals?.state;
  const ruled = x => signals.length > 0 && x.way > 0 && x.kind !== 'go' && x.s > head;
  function aspect(x) {
    const it = signals.find(p => p.wayside && Math.abs(p.m - base - x.s) < 60);
    if (it) return it.aspect;
    return signals.find(p => p.m - base > x.s)?.aspect === 'red' ? 'yellow' : 'green'; // 遊戲沒有這一架，照前面那架推
  }
  let job = null, second = null;
  if (board) Object.defineProperty(board, 'job', {configurable:true, enumerable:true, get:() => job, set(next) {
    job = next;
    if (!job) return;
    job.halts = [];                    // 停得偏一點不必整組重擺
    for (const x of job.plan.list) {
      let own = x.show;
      Object.defineProperty(x, 'show', {get:() => ruled(x) ? LAMP[aspect(x)] : own, set(v) { own = v; }});
    }
    // 燈頭一次只亮一顆，雙黃的第二顆借同一片光往下挪
    const {glow, root} = job, {attributes, index} = glow.geometry;
    const shape = Object.assign(new glow.geometry.constructor(), {attributes, index});
    glow.geometry.addEventListener('dispose', () => shape.dispose());
    second = new glow.constructor(shape, glow.material);
    second.frustumCulled = second.visible = false;
    second.renderOrder = glow.renderOrder;
    root.add(second);
  }});
  function pair() {
    if (!job) return;
    const i = job.plan.list.findIndex(x => ruled(x) && x.twin && aspect(x) === 'double');
    second.visible = i >= 0;
    if (i < 0) return;
    second.geometry.setDrawRange(6*i, 6);
    second.position.y = -job.plan.list[i].twin; // 四燈式的第二、第四顆；三燈式只有一顆黃燈
  }

  // 輕軌路口的列車號誌：停止亮橫槓、通行亮直槓。燈記的是遊戲線路資料的里程，淡海的車窗里程起點跟它差幾十公尺
  function junctions(trip) {
    for (const x of w.RideWayside?.state.trams ?? []) {
      if (x.trip !== trip) continue;
      const stop = signals.find(p => p.kind === 'junction' && Math.abs(p.m - x.m) < 2)?.aspect === 'stop';
      x.stop.visible = stop;
      x.go.visible = !stop;
    }
  }

  // ── 聲音 ────────────────────────────────────────────
  // 車包把車聲直接接到喇叭，報站與到站鈴先問 rideVoiceDestination。分成車聲、離站報站、到站報站三條各自開關；
  // 車聲一開始就關著，上車那一下才不會漏出來
  const {connect} = AudioNode.prototype, open = {cars:false, voice:true, arrive:true};
  let lanes = null, stops = true;
  function set(name, on) {
    open[name] = on;
    lanes?.[name].gain.setTargetAtTime(+on, lanes.cars.context.currentTime, .03);
  }
  AudioNode.prototype.connect = function(to, ...rest) {
    if (!(to instanceof AudioDestinationNode)) return connect.call(this, to, ...rest);
    if (lanes?.cars.context !== this.context) {
      const [cars, voice, arrive] = ['cars', 'voice', 'arrive'].map(name => new GainNode(this.context, {gain:+open[name]}));
      lanes = {cars, voice, arrive};
      connect.call(cars, to);
      connect.call(voice, to);
      connect.call(arrive, voice);
    }
    return connect.call(this, lanes.cars, ...rest);
  };
  Object.defineProperty(w, 'rideVoiceDestination', {configurable:true, get:() => lanes?.[w.core90.t > w.core90.trip.duration/2 ? 'arrive' : 'voice']});
  ride.on('leg', () => set('arrive', stops));
  // 被系統停掉就叫醒；狀態寫著在跑、時鐘卻不動，是喇叭那頭斷了，停一下再走會重新接上
  let clock = 0, checked = 0;
  function wake() {
    const at = lanes?.cars.context, now = performance.now();
    w.parent.RailSpeaker?.yield(at);
    w.sound90?.unlock?.();
    if (!at) return;
    if (at.state !== 'running') at.resume().catch(() => {});
    else if (now - checked > 900) {
      if (at.currentTime === clock) { at.suspend().catch(() => {}); at.resume().catch(() => {}); }
      clock = at.currentTime;
      checked = now;
    }
  }

  w.DriveScene = {
    // 換車燈。回傳現在外面看不看得出來：白天在地面上燈開著也照不出東西
    lights(level) { beam = level; return dim > 4; },
    get beam() { return beam; },
    /** 整列幾公尺，由遊戲給。平交道等整列過完才放行（modules/street） */
    long: 0,
    /** 離停車點幾公尺以內月台門照開 */
    tolerance(m) { reach = m; },
    /** 照時刻表播的車聲關掉；報站與到站鈴不受影響 */
    muteRecorded(on) { set('cars', !on); },
    /** 選單的靜音，連報站一起 */
    mute(on) { set('voice', !on); },
    /** 玩家碰畫面的那一下、還有每一秒叫一次，報站的聲音才不會停了就不回來 */
    wake,
    /** 遊戲進到下一個站間時呼叫，on：前面那一站停不停。畫面上還沒停妥就離開代表過站，正在報的也收掉 */
    announce(on) {
      stops = on;
      if (w.core90.t < w.core90.trip.duration) set('arrive', false);
    },
    /** 耳朵在車頭後面幾公尺：坐在車廂裡是那個座位，車外是鏡頭對著的那一段車身，其他都在車頭 */
    get behind() {
      if (w.RideOutside?.on) return w.RideOutside.state.along ?? 0;
      return w.ride?.state?.view === 'salon' ? w.rideDoors?.offset ?? Math.min(32, w.core90.trip.length*.08) : 0; // 跟車窗頁擺鏡頭同一個算法
    },
    /** 正在接近或正在旁邊經過的對向列車：車頭離耳朵幾公尺（過了是負的）、在左邊還是右邊、兩條軌道隔幾公尺。附近沒有、或隔著隧道壁就是 null */
    get oncoming() {
      const {meet} = w.ride?.state ?? {}, {id, i} = w.core90.trip, left = others.G?.sys === 'metro';
      const {behind} = this, near = beside[id + i];
      if (!Number.isFinite(meet) || !near?.root.children.some(t => t.visible && t.children.some(car => car.visible && car.count !== 0))) return null;
      const track = near.at(head - behind, left ? -1 : 1, {set() {}, lerpVectors() {}});
      return track.hidden ? null : {gap:meet - head + behind, side:left ? 'left' : 'right', far:Math.abs(track.lat) || 4};
    },
    /** 這一段的對向車：root 放車的群組、G 班表、dir 本車在班表裡是哪個方向 */
    get beside() { const {id, i} = w.core90.trip; return beside[id + i]; },
    /** 遊戲自己開的快車：時刻整張往後挪幾秒 */
    guest(late) {
      if (!guest.train || late === null || Math.abs(late - guest.late) < .02) return;
      guest.late = late;
      guest.train.st = guest.st.map(([k, t]) => [k, t + late, t + late, 0]);
    },
    /** 每格一次。list：遊戲的號誌；sec：遊戲時刻，沒給就從上次對時自己走；trains：線上其他列車與各晚幾秒 */
    signal(list, sec, trains = []) {
      shuts = new Map(trains.map(x => [plain(x.no), x.shut]));
      signals = list;
      if (sec !== undefined) { hour = sec; told = true; }
      for (const x of trains) if (x.late) delay(x);
    },
  };
})();
