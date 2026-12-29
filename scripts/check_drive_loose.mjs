// 開列車：把速限關掉之後對不對。不開瀏覽器，讓一個只看停車與紅燈、不管速限的人開一段，每段開兩次：速限開著、速限關掉。
// 用法：node scripts/check_drive_loose.mjs [路線方向,車種,起,迄,難度 …] [--log]
// 開著：保安照樣管（不強制的林鐵、彎道要自己煞的上手除外），乘客不會站不穩。關掉：衝得過速限、車子不自己煞、有警告、左彎右彎都量得到，紅燈與停車點照樣停得住，超速不扣規章、改扣平穩。
const args = process.argv.slice(2), LOG = args.includes('--log'), only = args.filter((x) => /,/.test(x));
const { ride } = await import('./check_drive_trips.mjs'), { byId } = await import('../drive/data/vehicles.js');
const CASES = only.length ? only : ['tra-yilan-a,emu500,13,17,standard', 'tra-yilan-b,emu3000,3,8,real', 'tra-yilan-a,emu3000,3,6,standard', 'tra-mountain-a,emu800,5,9,own', 'mrt-BL-a,c321,2,7,easy', 'mrt-BR-a,val256,2,8,own', 'tymc-A-a,airportlocal,2,6,standard',
  'krtc-C-a,citadis,0,6,easy', 'ntdlrt-V-a,danhai,5,10,standard', 'tmrt-TG-a,taichung,2,6,real', 'afr-main-1-a,dl38,0,2,own'];

/** 不管速限的人：一路加速，只為停車點、紅燈、前車煞車 */
function racer(vehicle, loose) {
  const seen = { top: 0, over: 0, level: [0, 0], braked: [], warned: 0, said: new Set(), legs: new Map() }, service = vehicle.brake.serviceKmhs / 3.6;
  return { seen, watch(snap, input, { lines }) {
    for (const x of lines) x.safety.loose(loose);
    const { safety, leg, toStop, ride: folk } = snap, v = Math.abs(snap.v), kmh = v * 3.6;
    const slope = Math.min(-snap.forces.grade / vehicle.massT, 9.81 * snap.grade / 1000), firm = 0.55 * Math.max(0.12, service + slope), late = v * (0.6 * vehicle.brake.buildS + 0.5);
    const red = Math.min(snap.signal?.kmh === 0 ? snap.signal.dist : Infinity, safety.targetKind === 'train' ? safety.targetDist : Infinity), wall = red < Infinity && !(leg.stops && red > toStop + 5) ? red - 25 : Infinity;
    const left = Math.min(leg.stops ? toStop : Infinity, wall) - late, goal = Math.sqrt(2 * firm * Math.max(0, left));
    if (safety.lamps.ack) for (const x of lines) x.safety.ack();
    if (snap.phase === 'running' && !snap.act && !snap.guard && !safety.penalty && v > 1 && left < Infinity && left > 30 && !snap.red) {
      input.brake = v > goal ? Math.min(1, 0.6 + (v - goal) / 3) : 0;
      input.power = v < goal - 1 && !(safety.duty?.kind === 'neutral' && (safety.duty.dist < 80 || safety.duty.state === 'now')) ? 1 : 0;
    }
    seen.top = Math.max(seen.top, kmh);
    seen.over = Math.max(seen.over, kmh - snap.limit.now); seen.low = Math.min(seen.low ?? Infinity, snap.limit.now);
    if (folk) { const k = folk.lean > 0 ? 0 : 1; if (folk.kind === 'curve') seen.level[k] = Math.max(seen.level[k], folk.level); seen.fast = Math.max(seen.fast ?? 0, folk.kind === 'fast' ? folk.level : 0); }
    if (safety.penalty && !/^(signal|train|end|spad|mode|vigilance)$/.test(safety.reason)) seen.braked.push(`${leg.from}→${leg.to} ${Math.round(kmh)}/${snap.limit.now} ${safety.reason}`);
    if (kmh > snap.limit.now + 6 && !safety.warn && !safety.penalty) seen.quiet = `${leg.from}→${leg.to} ${Math.round(kmh)}/${snap.limit.now}`;
    const fast = safety.warn === 'overspeed';
    if (fast && !seen.fastWas && snap.t - (seen.fastEnd ?? -Infinity) < 3) seen.flick = (seen.flick ?? 0) + 1;   // 剛收掉又跳出來
    if (!fast && seen.fastWas) seen.fastEnd = snap.t;
    seen.fastWas = fast;
    if (LOG && folk && folk.level !== seen.was) { seen.was = folk.level; console.log(`   ${loose ? '關' : '開'} ${leg.from}→${leg.to} ${Math.round(kmh)}/${snap.limit.now} 第${folk.level}級 ${folk.kind ?? ''} ${folk.lean.toFixed(2)} ${safety.warn ?? ''}`); }
  } };
}

let failed = 0;
for (const [dirId, car, a, b, assist] of CASES.map((x) => x.split(','))) {
  const vehicle = byId(car), run = async (loose) => { const p = racer(vehicle, loose), out = await ride(dirId, vehicle, { from: +a, to: +b, assist, watch: p.watch }); return { ...p.seen, out, bad: out.bad.filter((x) => !/^(停偏|扣掉|早)/.test(x)) }; };
  // flat：這段的速限不比車子的最高速低，本來就超不過，只看警告會不會亂跳
  const on = await run(false), off = await run(true), wrong = [], must = (ok, text) => ok || wrong.push(text), forest = /^afr/.test(dirId), flat = off.low >= vehicle.vmaxKmh, cut = off.out.mark.deductions.map((d) => d.code);
  must(Math.max(...on.level) < 2 || forest || assist === 'own', `速限開著，乘客也站不穩（${on.level}）`);   // 上手的彎道本來就要自己煞
  must(!on.out.mark.loose && !on.out.mark.deductions.some((d) => /^(stagger|tumble)$/.test(d.code)), '速限開著，卻算成關掉的');
  must(off.bad.length === 0, `關掉速限開不完：${off.bad}`);
  must(flat || off.over > (forest || assist === 'own' ? 6 : on.over + 8), `關掉速限沒有比較快（${on.over.toFixed(0)} → ${off.over.toFixed(0)}）`);
  must(!off.braked.length, `關掉速限還是被自動煞車：${off.braked[0]}`);
  must(!off.quiet, `超速沒有警告：${off.quiet}`);
  must(!((off.flick ?? 0) > 2), `超速警告一直閃：${off.flick} 次`);
  must(off.out.mark.loose && !cut.includes('overspeed'), '關掉速限還扣超速');
  must(flat || Math.max(...off.level, off.fast ?? 0) >= 1, '超速了乘客沒反應');
  failed += wrong.length > 0;
  console.log(`${wrong.length ? '✗' : '✓'} ${dirId} ${car} ${assist}　開著：最多超過 ${on.over.toFixed(0)}、左右彎 ${on.level}　關掉：最快 ${off.top.toFixed(0)}、超過 ${off.over.toFixed(0)}、左右彎 ${off.level}、直線 ${off.fast ?? 0}、扣 ${off.out.mark.deductions.map((d) => `${d.code}${d.points}`).join(' ')}${wrong.length ? `\n   ${wrong.join('\n   ')}` : ''}`);
}
console.log(failed ? `\n${failed} 段不對` : '\n速限關得掉，警告與乘客的反應都對');
process.exit(failed ? 1 : 0);
