// 列車視角的真車聲音：把車窗每一格的狀態換成 train-sound.js 要的數字。由 entry.js 在乘客坐上車之後載入。
import { loadTrackData } from '../drive/core/track.js';
import { lineSystem } from '../drive/core/signals.js';
import { listenerAt } from '../drive/core/track-sound.js';
import { hasSound, trainSound } from './train-sound.js';

// 坐的位置：[低通 Hz, 音量]。錄音本來就是在客室裡錄的，客室只比車頭略悶、略小
const CAB = [14000, .97], SEAT = { salon: [8600, .83], cab: CAB, outside: [18000, .88] };

// 車外鏡頭底下的車包仍停在「前方」，靠窗時仍顯示「車內」。車尾窗朝後，聲道也要反過來。
export function listeningView(w, st) {
  const choice = w.views19?.choice || st.view;
  const outside = w.RideOutside;
  // 隧道內會自動收回車外鏡頭，選單仍記著使用者選過車外。
  if (outside?.on || choice === 'outside' && !outside?.ready) return 'outside';
  if (st.rear90) return (w.tail90?.as ?? st.view) === 'salon' ? 'salon' : 'cab';
  return ['salon', 'left', 'right'].includes(choice) ? 'salon' : 'cab';
}
const SHUT = -3.42;   // 發車前幾秒開始關門。3 秒後鎖上，剛好是門關好的時候

// 與開列車共用方向別站表。車窗 s 是站間里程，停點已含車長偏移，不再加一次。
// 只保留最新一條線的結果。跳站或轉線時不補響，線路暫時抓不到仍能聽車聲。
export function routeSound(unit, query, load = loadTrackData) {
  let id, route, failedAt;
  return (trip, s, ear, last) => {
    if (trip.id !== id || failedAt != null && trip.i !== failedAt) {
      route = null; failedAt = null;
      id = trip.id;
      if (/^[a-zA-Z0-9_-]+-[ab]$/.test(id)) {
        const key = id;
        load(key, query.get('tainan') === 'ground').then(data => {
          if (key !== id || data.id !== key) return;
          const points = unit === 'tymc-express' && data.expressTurnouts || ['beitouStart', 'beitouEnd'].some(k => query.get(k) === '1') && data.beitouTurnouts || data.turnouts;
          route = { id, stations: data.stations, crossings: data.crossings, system: lineSystem(key), turnouts: points.map(([m]) => ({ m })) };
        }).catch(() => { if (key === id) failedAt = trip.i; });
      }
    }
    const base = route?.stations[trip.i]?.m;
    if (base == null) return {};
    return listenerAt(route, route.system, base + s, s - ear, last);
  };
}

// f：車窗的 iframe；ctx：整頁共用的 AudioContext。這款車不換就回 null
export function listen(f, ctx) {
  // EMU600 借 EMU500 的內裝、藍皮借莒光號的車包，聲音照這一班實際配的車。
  const w = f.contentWindow, stock = w.trip23?.stock, actual = stock?.body || stock?.salon;
  const unit = hasSound(actual, true) ? actual : w.core90?.trip?.fleet39?.id;
  if (w.sleighRide || !hasSound(unit, true)) return null;   // 雪橇的車窗也掛著某一款電車的代號，不能換成電車的聲音
  const route = routeSound(unit, new URLSearchParams(w.location.search));
  const tone = ctx.createBiquadFilter(), loud = ctx.createGain();
  tone.type = 'lowpass'; tone.Q.value = .47; tone.connect(loud); loud.connect(f.__train);
  let train, was = null, moved = 0, seat = '', wanted = false, gone = false;

  // 車包的車聲只關音量、不拔線：拔掉的話它一路排的短音永遠不會放完，越積越多
  function cover(on, sec) {
    const { gain } = f.__pack, { value } = gain, now = ctx.currentTime, at = now + (gone ? .08 : 0);   // 離車時等外殼拔了線才放回來，不會漏出半聲
    gain.cancelScheduledValues(now); gain.setValueAtTime(value, now); gain.setValueAtTime(value, at); gain.linearRampToValueAtTime(on ? 0 : 1, at + sec);
    w.traWheelRest?.(on);
  }
  // 下車後車窗會留兩分鐘再用。上次放回來的那一下，拔了線就停在一半，真車聲音又讀不到時會太小聲。
  // 直接設回原本大小：用漸變補的話，剛接上又拔一次線會再停在半路
  const { gain: whole } = f.__pack;
  if (whole.value < 1) { whole.cancelScheduledValues(0); whole.value = 1; }

  // 對向車走的那條軌道：lat 在左邊幾公尺（右邊是負的，朝里程增加的方向看），len 是那班車多長。隔著隧道牆、看不到的聽不到，回 null
  function beside({ meet }, trip, ear, car) {
    const { bodies, apart, lat } = w.meet90 || {}, len = car.lengthM;
    if (bodies) { const c = bodies.find(c => c.front === meet); return c?.inside(ear) && !c.rock(ear) ? { lat: -c.lat(ear), len: c.b - c.a } : null; }   // 台鐵
    if (apart !== undefined) return apart ? null : { lat, len };   // 北捷
    // 其他線的會車沒有記，自己看：高鐵與林鐵的對向車在右邊，捷運與輕軌在左邊
    const { style } = trip, right = /^(thsr|afr)/.test(trip.id) ? 1 : -1;
    const near = Math.min(...(style.neighbors?.(ear, style.crossSection(ear)) || []).map(n => n.delta * right).filter(d => d > 2.6 && d < 14));
    const wall = trip.kind(ear) === 2 && (near > 14 || style.tunnel === 'shield' && ear > style.from.cap + 6 && ear < trip.length - style.to.cap - 6);
    return wall || near > 14 && car.kind === 'forest' ? null : { lat: -right * (near > 14 ? 4 : near), len };
  }

  function tick() {
    const core = w.core90, st = w.ride?.state, now = performance.now() / 1000;
    if (!st || was && now - was.now < .03) return;
    if (!wanted || !core.playing || st.voice?.muted || f.__train.mixLevel === 0) { was = null; train?.feed(null); return; }
    train ??= trainSound({ unit, ctx, out: tone, cover, ride: true });
    const { car } = train;
    if (!car) return;
    const { trip } = core, { t, s, door = 0 } = st, view = listeningView(w, st), feed = w.trip23?.feed, way = trip.reverse23 ? -1 : 1;   // way：有的站間是往里程減少的方向開
    const rate = (feed ? feed.rate : parseFloat(w.document.getElementById('rate')?.textContent)) || 1;
    if (t !== was?.t) moved = now;
    const v = now - moved > .6 ? 0 : st.v / 3.6;   // 半路停下來等候時時刻不走，時速的數字還留著
    const run = was ? t - was.t : 0, a = run > .001 ? (v - was.v) / run : was?.a || 0;
    // 這一段的時刻只到 duration 為止；過站不停的車，再往後問會變成 0
    const soon = t + 1.3 < trip.duration ? (trip.clock(t + 1.3).v - trip.clock(t + .9).v) / 1.44 : a;
    const doors = door <= .02 ? 'closed' : t > SHUT && t < 0 ? 'closing' : door < .98 && t > 0 ? 'opening' : 'open';
    const near = s - (trip.s90a ?? 0) < car.lengthM + 20 ? 'from' : (trip.s90b ?? trip.length) - s < 160 ? 'to' : '', side = way * trip.style?.[near]?.side || 0;
    // 對向車頭離耳朵幾公尺。耳朵就是車窗鏡頭的位置
    const offset = view === 'outside' ? w.RideOutside?.state?.along ?? 0 : st.rear90 ? w.tail90.len
      : view === 'salon' ? w.rideDoors?.offset ?? Math.min(32, trip.length * .08) : 0;
    const ear = s - way * offset;
    // 路線是一段段折線，轉折點附近看起來會特別彎；前後 12 公尺與 40 公尺都彎才算
    const bend = Math.min(...[12, 40].map(r => { const turn = trip.angle(ear + r) - trip.angle(ear - r); return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / r / 2; }));
    const gap = Number.isFinite(st.meet) ? way * (st.meet - ear) : Infinity, closing = run > .001 ? (was.gap - gap) / run * rate : was?.closing || 0;
    const other = gap < 400 && gap > -400 && Math.abs(closing) < 200 * rate && beside(st, trip, ear, car);   // 接近得太快是換了一班車或換了站間
    const track = route(trip, s, ear, run > 0 && run < .5 && seat === view ? was?.track : null);
    train.feed({
      m: track.head, crossAtEar: track.crossing, behind: s - ear, turnout: track.turnout, v, a, soon, rate, view, doors, doorSide: !side ? null : (side > 0) !== !!st.rear90 ? 'right' : 'left', platform: !!side, voice: st.voice?.active,
      radius: bend > 1e-4 ? 1 / bend : 0, grade: car.kind === 'forest' ? way * (trip.at(s + 20).y - trip.at(s - 20).y) / 40 : 0,   // 坡度只有林鐵大到聽得出來
      tunnel: st.cover47 ?? +(st.kind === 2), bridge: +(st.kind === 1), rain: st.rain || 0,
      meet: other ? { gap, v: closing, len: other.len, side: way * other.lat > 0 === !st.rear90 ? 'left' : 'right', far: Math.abs(other.lat) } : null,
    });
    if (seat !== view) { const [hz, gain] = SEAT[seat = view]; tone.frequency.setTargetAtTime(hz, ctx.currentTime, .1); loud.gain.setTargetAtTime(gain, ctx.currentTime, .086); }
    was = { now, t, v, a, gap, closing, track };
  }
  (function frame() {
    if (gone) return;
    requestAnimationFrame(frame);
    try { tick(); } catch (e) { train?.fail(e); gone = true; }
  })();

  return {
    on() { wanted = true; },
    // 回 true：真車聲音正在響，等它淡出再拔線才不會爆音。end：離車，整組收掉
    off(end) {
      const soft = !!train?.now;
      wanted = false; was = null; train?.feed(null);
      if (end) { gone = true; train?.stop(); }
      return soft;
    },
    get car() { return train?.car; },
    get now() { return train?.now ?? null; },   // 驗收腳本看現在送什麼給引擎
  };
}
