// 用自動駕駛貼著速限跑，刻意把各站的預定抵達往後排一分多鐘，反覆出現「太早」的條件。排得更鬆的不說早（check_drive_roomy.mjs），這裡略過。
// 站間以真正停靠的站劃分；途中通過站、前車與紅燈都不能另算一次。
import assert from 'node:assert/strict';
const stub = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : k === 'matches' ? false : stub(), apply: () => stub(), set: () => true });
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, document: { documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: stub, addEventListener() {} } });
const { ride } = await import('./check_drive_trips.mjs');
const { byId } = await import('../drive/data/vehicles.js');
const { createSteps } = await import('../drive/core/steps.js');
const { createAdvice } = await import('../drive/ui/prompt.js');
const { createWhy } = await import('../drive/core/why.js');
const { listServices } = await import('../drive/core/services.js');
const { pacing } = await import('../drive/core/pace.js');
const errors = [], totals = { own: 0, standard: 0 };
for (const [id, car] of [['tra-yilan-a', 'emu500'], ['tra-yilan-b', 'emu500'], ['thsr-main-a', '700t']]) {
  const svc = car === '700t' && (await listServices({ dirId: id, date: '2026-12-24' })).find(s => s.legs.some(l => !l.stops));
  const vehicle = byId(svc?.vehicleId ?? car);
  for (const assist of Object.keys(totals)) {
    const advice = createAdvice({ simple: false, push: 'down', opens: 'guard' }), steps = createSteps();
    let track, target = -1, was = '', last = '', times = 0, chances = 0, seen = false, ample = false;
    const why = createWhy({ track: () => track, vmaxKmh: vehicle.vmaxKmh });
    const done = () => {
      if (target < 0 || ample) return;
      console.log(id, assist, last, '早到條件', chances, '格，提醒', times, '次');
      if (chances > 1200 ? times !== 1 : times > 1) errors.push({ id, assist, last, chances, times });
      totals[assist] += times;
    };
    const r = await ride(id, vehicle, { ...(svc ? { service: svc, from: svc.fromStop, to: svc.toStop } : { to: 4 }), assist,
      watch(snap, input, { run, lines }) {
        const k = snap.leg.index;
        if (k > target) {
          done();
          target = run.legs.findIndex((l, i) => i >= k && l.stops);
          assert.ok(target >= k);
          last = run.legs[k].from + '→' + run.legs[target].to;
          for (let i = k; i <= target; i++) run.legs[i].arr += 70;
          times = chances = 0; was = ''; seen = false;
        }
        track = lines.find(l => l.last >= k).track;
        ample = !!snap.aim?.room.ample;
        if (snap.phase === 'running' && pacing(snap).early) chances++;
        const key = assist === 'own' ? (snap.step = steps.next(snap))?.id : advice(snap)?.[0];
        const reason = why(snap, key)?.[0];
        const note = /^(early(Pass)?|tip\.early)$/.test(key) ? key : /^why\.(early|ample|glideEarly)$/.test(reason) ? reason : '';
        if (note && was !== note) times++;
        was = note;
        // 紅燈把提示打斷後，這段仍只算一次。
        if (note && !seen && assist === 'own') {
          seen = true;
          const wait = steps.next({ ...snap, phase: 'stopped', v: 0, red: { why: 'train' }, toStop: 500 });
          assert.equal(wait.id, 'red');
          was = '';
        }
      },
    });
    done();
    assert.deepEqual(r.bad, []);
  }
}
assert.ok(totals.own && totals.standard, '兩種操作都要真的出現過早到提示');
assert.deepEqual(errors, [], '刻意提早到的站間應恰好提醒一次');
