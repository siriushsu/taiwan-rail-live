// 開列車：離站時畫面會卡一下，關門聲早就放出去了，畫面上的門要照真實時間關好。沒停車、暫停過的不補。
// 用法：node scripts/check_drive_doors.mjs
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../ride/runtime/modules/drive/drive.js', import.meta.url), 'utf8');
const SHUT = 2.4;                      // 假行程的門關 2.4 秒
let bad = 0;
const check = (ok, words) => { if (!ok) bad++; console.log(ok ? '✓' : '✗', words); };

// trip：台鐵、林鐵的車包自己算每格秒數（最多 0.23）；沒有的是捷運，由 drive.js 問時間
function ride(trip23) {
  const D = 60, clock = t => ({s:Math.max(0, Math.min(D, t))*10, v:0, door:t < 0 ? Math.max(0, Math.min(1, (-.4 - t)/SHUT)) : t > D ? Math.min(1, (t - D)/SHUT) : 0});
  const trip = {id:'x-a', i:0, a:{name:'甲', s:0}, b:{name:'乙', s:600}, length:600, duration:D, clock}, timeline = {currentTime:1000};
  const w = {document:{timeline, currentScript:{src:'http://x/drive.js'}, createElement:() => ({}), head:{append() {}}}, location:{search:'', pathname:'/', href:'http://x/'}, history:{replaceState() {}}, URL, URLSearchParams, console, setInterval:() => 0, clearInterval() {}, performance:{now:() => timeline.currentTime},
    dw90:() => 30, core90:{t:-20, playing:true, play(on) { this.playing = on; }, sync21() {}, trip, leg:0, line:{stations:[1, 2, 3]}}, ...(trip23 && {trip23:{ready:Promise.resolve(), group:'tra-x', next:true, canSwap:() => false, advance:t => t, commit:() => 0}})};
  w.window = w;
  vm.runInNewContext(code, w);
  if (trip23) w.RideDrive.pack('x.js');
  w.b90.begin(null, trip);
  let doors = 'open', v = 0;
  w.RideDrive.driver = {frame:dt => ({s:0, v, doors, go:false, dt:w.sum = (w.sum || 0) + dt})};
  trip.clock(w.core90.t);
  const tick = ms => { timeline.currentTime += ms; if (!w.core90.playing) return; if (trip23) w.trip23.advance(0, Math.min(.23, ms/1000)); else { w.dw90(); w.dw90(); } };
  return {w, tick, set:(d, speed = 0) => { doors = d; v = speed; }, get gate() { return trip.clock(w.core90.t).door; }};
}

for (const [name, trip23] of [['捷運', false], ['台鐵', true]]) {
  const r = ride(trip23);
  for (let i = 0; i < 90; i++) r.tick(33);
  check(r.gate > .99, `${name}：開著門等開車（${r.gate.toFixed(2)}）`);
  r.set('closing'); r.tick(33); r.tick(33);
  r.tick(1100);                        // 備下一段，卡 1.1 秒
  for (let i = 0; i < 38; i++) r.tick(33);
  check(r.gate < .01, `${name}：卡了 1.1 秒，關門 2.42 秒後門關好了（還開 ${r.gate.toFixed(2)}）`);
  const p = ride(trip23);
  for (let i = 0; i < 90; i++) p.tick(33);
  p.set('closing'); for (let i = 0; i < 38; i++) p.tick(33);
  const was = p.gate; p.w.RideDrive.play(false); for (let i = 0; i < 9; i++) p.tick(1000); p.w.RideDrive.play(true); p.tick(33);
  check(was < .7 && p.gate > was - .05, `${name}：關到一半暫停 9 秒，回來從原處接著關（${was.toFixed(2)} → ${p.gate.toFixed(2)}）`);
  const q = ride(trip23);
  q.set('closed', 14); for (let i = 0; i < 9; i++) q.tick(33);
  const sum = q.w.sum; q.tick(900);
  check(q.w.sum - sum < .24, `${name}：行駛中卡住不一次衝過去（補 ${(q.w.sum - sum).toFixed(2)} 秒）`);
}
console.log(bad ? `${bad} 項未過` : '全部通過');
process.exit(bad ? 1 : 0);
