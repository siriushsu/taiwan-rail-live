// 開列車的接點。車包不改：段內秒由玩家的位置反推，位置、車速與車門換成玩家的，何時換下一段也由玩家決定。
// 外殼把 RideDrive.driver 設成 {frame(dt, leg)}；沒設就照原本行駛。
(() => {
  'use strict';
  const w = window, query = new URLSearchParams(location.search), unit = query.get('unit');
  const BACK = 140, BEYOND = 230;      // 公尺：起站後方與停車點前方有地景的範圍
  const STEP = .25;                    // 段內秒一格最多走這麼多，廣播才不會當成跳播
  const CATCH = 3;                     // 門在動的時候畫面卡住，一次最多補幾秒
  const HOLD = 3600, LEAVE = -1e9;     // 車包到站後等幾秒換段：不換、立刻換
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  const runs = new WeakMap();          // 車包的一段站間 → 原本的行程與給外殼的資料；不留住換掉的場景
  const ears = new Map();
  const me = {run:null, s:0, v:0, a:0, t:0, gate:0, go:false, next:false, swing:false};
  let driver = null, ahead = null, stay, count = 0, stamp = 0, ready = false, broken = false;

  // 沿線故事不念，免得蓋過行車廣播；報站由遊戲自己播（drive/audio/announce.js），車包只留到站鈴。車包晚一點才讀網址。
  query.set('story50', '0');
  query.set('voice50', '0');
  history.replaceState(null, '', location.pathname + '?' + query);

  function emit(type, data) {
    for (const fn of ears.get(type) || []) try { fn(data); } catch (e) { console.error('[drive]', e); }
  }

  // 每種車開關門的秒數不同，從原本的行程量。通過站沒有開門，用一般的秒數。
  function doors(clock, D) {
    const find = (from, ok) => {
      for (let t = from; t < from + 8; t += .02) if (ok(clock(t).door)) return t;
      return from;
    };
    const m = {open:find(-8, d => d < .999), shut:find(-8, d => d < .001), start:find(D, d => d > .001), full:find(D, d => d > .999)};
    if (m.shut - m.open < .3) { m.open = -2.8; m.shut = -.4; }
    if (m.full - m.start < .3) { m.start = D + .4; m.full = D + 2.8; }
    return m;
  }
  function wrap(trip) {
    if (!trip || runs.has(trip)) return;
    const clock = trip.clock, D = trip.duration;
    const hut = [trip.a, trip.b].map(x => /^第[一二]分道$/.test(x.name));   // 林鐵分道只折返，門不開
    const run = {clock, D, ...doors(clock, D), leg:{
      id:++count, route:trip.id, dir:trip.id.slice(-1), index:trip.i, from:trip.a.name, to:trip.b.name,
      length:trip.length, stopA:clock(0).s, stopB:clock(D).s, duration:D, reverse:!!trip.reverse23, start:null, last:false,
    }};
    runs.set(trip, run);
    // 備料、會車、號誌要的是原本的行程，只有「這一段的現在」換成玩家的；前後一秒內用車速推。
    trip.clock = u => {
      const core = w.core90;
      if (!driver || core?.trip !== trip) return clock(u);
      const d = u - core.t;
      if (Math.abs(d) > 1) return clock(u);
      if (me.run !== run) enter(run);
      if (!w.trip23 && core.t !== me.t) core.sync21(me.t);
      return {...clock(me.t), s:me.s + me.v*d + me.a*d*d/2, v:Math.abs(me.v + me.a*d)*3.6, door:hut[+(me.t > 0)] ? 0 : me.gate*me.gate*(3 - 2*me.gate)};
    };
  }

  // 玩家在 s 的時候，原本的行程是第幾秒。
  function timeAt(run, s, from, to) {
    if (run.clock(to).s <= s) return to;
    for (let i = 0; i < 24; i++) {
      const mid = (from + to)/2;
      if (run.clock(mid).s < s) from = mid; else to = mid;
    }
    return from;
  }
  const closing = run => run.open + (1 - me.gate)*(run.shut - run.open);

  // 上車，或剛換到下一段：里程換成新的一段的，車門接著原本的開度。折返後里程反過來算。
  function enter(run) {
    const old = me.run, {leg} = run;
    me.run = run;
    me.go = me.next = false;
    if (old) {
      me.s = (old.leg.reverse === leg.reverse ? 1 : -1)*(me.s - old.leg.length);
      me.t = me.gate > 0 ? closing(run) : timeAt(run, Math.max(me.s, leg.stopA), 0, run.D - .02);
    } else {
      const at = run.clock(me.t = w.core90.t);
      Object.assign(me, {s:at.s, v:at.v/3.6, a:0, gate:at.door});
    }
    leg.start = me.s;
    leg.last = isLast();
    emit('leg', leg);
  }

  function isLast() {
    if (w.trip23) return !w.trip23.next;
    const {leg, line} = w.core90;
    return leg + 1 >= (w.rideStops?.last ?? line.stations.length - 1);
  }
  function canGo() {
    const slot = w.N90;
    return !!(slot?.ready && !slot.dead && (w.trip23 ? w.trip23.canSwap() : slot.leg === w.core90.leg + 1) && !isLast());
  }

  function step(dt) {
    const run = me.run;
    if (!run) return;
    const {leg, D} = run;
    let out;
    try { out = driver.frame(dt, leg); } catch (e) {
      if (!broken) { broken = true; console.error('[drive]', e); emit('error', {message:String(e?.message || e)}); }
      out = {s:me.s, v:0};
    }
    const s = clamp(Number.isFinite(out?.s) ? out.s : me.s, -BACK, leg.stopB + BEYOND), v = Number(out?.v) || 0;
    if (dt > 0) me.a += ((v - me.v)/dt - me.a)*Math.min(1, dt*8);
    me.s = s; me.v = v;

    const open = out?.doors === 'open' || out?.doors === 'opening';
    me.swing = out?.doors === 'opening' || out?.doors === 'closing';
    const arrived = me.t >= D || open && me.t > 0 && s > (leg.stopA + leg.stopB)/2;
    if (!open) me.gate = Math.max(0, me.gate - dt/(run.shut - run.open));
    else if (!arrived || me.t >= run.start) me.gate = Math.min(1, me.gate + dt/(run.full - run.start));

    if (arrived) {
      // 先補到停妥那一刻，再照真實時間走完原本的停站，乘客上下車才會走完。
      const end = D + Math.max(stay(), run.full - D + .2);
      me.t = me.t < D ? Math.min(D, me.t + STEP) : Math.max(me.t, Math.min(me.t + Math.min(dt, STEP), end));
    } else if (me.t < 0 && (me.gate > 0 || !v)) {
      me.t = Math.max(me.t, Math.min(me.t + Math.min(dt, STEP), me.gate > 0 ? closing(run) : 0));
    } else {
      me.t = timeAt(run, Math.max(s, leg.stopA), me.t, Math.min(me.t + STEP, D - .02));
    }

    const next = canGo();
    me.go = next && !!out?.go;
    if (next && !me.next) emit('next', api.next);
    me.next = next;
  }

  // 這一格算幾秒。畫面卡住時，行駛中最多算 0.23 秒，車才不會一次衝過去；門在動就照真的過了多久，
  // 因為開關門的聲音早就放出去了。暫停過（stamp 是 0）的那一段不算。
  function lapse(now) {
    const gap = stamp ? (now - stamp)/1000 : 0;
    stamp = now;
    return me.swing ? Math.min(gap, CATCH) : gap > 1 ? 0 : Math.min(gap, .23);
  }

  // 自走的車包每格先問停站幾秒：同一格的第一次拿來推進，第二次才回答要不要換段。
  function dwell() {
    if (!driver || !w.core90?.playing) return stay();
    if (!w.trip23) {
      const now = document.timeline.currentTime;
      if (now !== stamp) {
        step(lapse(now));
        return HOLD;
      }
    }
    return me.go ? LEAVE : HOLD;
  }
  stay = w.dw90;
  Object.defineProperty(w, 'dw90', {configurable:true, get:() => stay && dwell, set(fn) { stay = fn; }});

  const near = w.b90 ??= {}, begin = near.begin;
  near.begin = function(scene, trip) {
    wrap(trip);
    ahead = new WeakRef(trip);
    return begin?.apply(this, arguments);
  };

  // 台鐵與林鐵的行程由 trip23 推進，行程備好了才有這些可以接。
  const trip23 = w.trip23;
  function join() {
    const {advance, commit} = trip23;
    trip23.advance = (time, dt) => {
      if (!driver || !me.run) return advance(time, dt);
      const real = lapse(document.timeline.currentTime);
      step(me.swing ? Math.max(dt, real) : dt);
      return me.t;
    };
    trip23.commit = (slot, data) => {
      const time = commit(slot, data);
      if (!driver) return time;
      enter(runs.get(ahead.deref())); // core90.trip 這時還是上一段
      return me.t;
    };
    // 車包只讓登記在這條線的車款上路，照車款換成它登記的那一條。
    const home = {emu900:'tra-yilan', emu800:'tra-west-south', emu700:'tra-west-north', emu500:'tra-liujia', emu3000:'tra-mountain',
      temu2000:'tra-taitung', temu1000:'tra-taitung', 'pp-e1000':'tra-mountain', dr1000:'tra-neiwan', dr3100:'tra-north-link',
      'e200-chukuang':'tra-coast', 'alishan-dl':'afr-main-1', 'alishan-fusen':'afr-main-1', 'alishan-xuyue':'afr-main-1'
    }[unit];
    if (home?.slice(0, 4) === trip23.group.slice(0, 4)) trip23.group = home;
  }

  const api = w.RideDrive = {
    version:1,
    get ready() { return ready; },
    get leg() { return me.run?.leg ?? runs.get(w.core90?.trip)?.leg ?? null; },
    get next() {
      if (!w.core90?.trip || isLast()) return null;
      const ok = canGo();
      return {ready:ok, leg:ok ? runs.get(ahead?.deref())?.leg ?? null : null};
    },
    bounds:{back:BACK, beyond:BEYOND},
    get driver() { return driver; },
    set driver(d) {
      driver = d || null;
      me.run = null;
      broken = false;
    },
    on(type, fn) {
      if (!ears.has(type)) ears.set(type, new Set());
      ears.get(type).add(fn);
      if (type === 'ready' && ready) fn(api.leg);
    },
    off(type, fn) { ears.get(type)?.delete(fn); },
    play(on = true) { stamp = 0; w.core90?.play(on); },
    view(name) { if (name) w.views19?.select(name); return w.views19?.choice; },
    weather({snap = true, pos, ...weather} = {}) { w.RideEnv?.set({weather, pos, snap}); },
    clock(sec, {date, rate} = {}) { w.RideEnv?.set({clock:{sec, date, jump:true}, rate}); },
  };

  function load(src) {
    return new Promise((done, bad) => {
      const tag = document.createElement('script');
      Object.assign(tag, {src, async:false, onload:done, onerror:() => bad(Error('載入失敗 ' + src))});
      document.head.append(tag);
    });
  }
  // 同資料夾的場景與駕駛室要趕在車包之前。
  const here = document.currentScript.src;
  const parts = ['scene.js', 'crossing.js', 'cue.js', 'hail.js', 'gate.js', 'stopmark.js', 'signalmark.js', 'folk.js', 'motion.js', 'mirror.js', 'cabin.js', 'cab-parts.js', 'cab-kit.js', 'berth.js', 'snow.js', 'gift.js'].map(name => load(new URL(name, here).href).catch(e => console.warn(e)));

  // 啟動程式用這個載車包。其他系統的車款登記寫死在車包裡，不是這條線的車款就換掉那一格再執行，檔案不動。
  api.pack = async src => {
    if (trip23) join();
    if (trip23 || !/^[\w-]+$/.test(unit ?? '')) return load(src);
    const text = await (await fetch(src)).text(), group = query.get('line').slice(0, -2);
    const mine = text.replace(/\{c381:"mrt-R",[^}]*\}/, table => table.replace(new RegExp(`([{,]"?${unit}"?:)("[^"]*"|null)`), `$1"${group}"`));
    await Promise.all(parts);
    if (mine === text || text.includes(`"${group}":"${unit}"`)) return load(src); // 本來就能開，或就是這條線的代表車
    const tag = document.createElement('script');
    tag.text = mine;
    document.head.append(tag);
  };

  let boarded = !trip23;
  const fail = e => { clearInterval(wait); emit('error', {message:String(e?.message || e)}); };
  const wait = setInterval(() => {
    if (w.rideFailed) fail('列車視角載入失敗');
    else if (boarded && w.ride?.state && !w.core90.changing) {
      clearInterval(wait);
      ready = true;
      emit('ready', api.leg);
    }
  }, 50);
  trip23?.ready.then(() => { boarded = true; }, fail);
  w.frameElement?.dispatchEvent(new CustomEvent('ridedrive', {detail:api}));
})();
