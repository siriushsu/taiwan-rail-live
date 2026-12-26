// 對向開過來的列車：看得到車頭到兩車錯開之前鳴笛就算打到招呼，它會鳴一聲回你。沒按到不算漏掉。
import { t } from '../i18n/index.js';
import { stockOf } from './services.js';

const FRESH = 2;                                           // 按住超過幾秒的笛不算，跟路邊的人一樣
const ENOUGH = 3;                                          // 錯開前剩不到幾秒，來不及看完字再按，不提示
const CLEAR = 260, READ = 7;                               // 離幾公尺以內、或再幾秒就錯開才提示，不然車還只是遠遠一點
const QUIET = 5;                                           // 剛鳴過笛幾秒內不再請他按
const SOON = 4;                                            // 再幾秒就輪到路邊的人，等他一起，一聲都算
const PARK = 9, BRAKE = 6;                                 // 離該煞車剩幾秒就不開始提示、已經在提示的收回；6 秒是煞車縮圈開始
const LOST = 1.5;                                          // 被擋住幾秒就收回提示
const BESIDE = 60;                                         // 這麼近的車頭會跑出畫面邊邊，不算被擋住
const REPLY = 0.8;                                         // 打完招呼幾秒後它回一聲
const KEEP = 200;                                          // 過了幾公尺就不再列

const real = (x) => x.sys !== 'metro' && /^\d{1,4}$/.test(x.id);   // 捷運與輕軌的是內部編號，不能唸

/**
 * run 同 createTrip。guided：現在會一步一步說該按什麼，看到車就請他鳴笛。
 * update(snap, facing, folk, dt)：facing 是車窗看到的對向列車，folk 是路邊的人；回傳看到過的車，格式跟路邊的人一樣，
 * state 是 near（按了會算）、now（請他按）、done、gone。
 */
export function createHail({ run, guided = false, emit = () => {} }) {
  const known = new Map();
  let was = false, held = 0, rest = Infinity;

  function meet(x, dirId) {
    if (!known.has(x.id)) known.set(x.id, { id: `train ${x.id}`, kind: 'train', no: real(x) ? Number(x.id) : null, name: real(x) ? t('greet.train', { n: Number(x.id) }) : t('greet.trainPlain'), state: 'far', gap: null, v: null, lost: 0, due: 0, vehicle: stockOf(x.sys, x.car, dirId) });
    return known.get(x.id);
  }

  // 路邊的人幾秒後會開始等你按；跟 greet.js 開始的距離同一條算式
  const wait = (f, v) => (f.state === 'now' ? 0 : f.state === 'ahead' ? (f.dist - 40 - Math.max(30, v * Math.max(6, 9 - v / 10))) / Math.max(v, 1) : Infinity);

  function update(snap, facing = [], folk = [], dt = snap.dt ?? 0) {
    const horn = !!snap.input?.horn, v = Math.abs(snap.v || 0), { leg, safety } = snap;
    held = horn ? (was ? held + dt : 0) : 0;
    was = horn;
    rest = horn ? 0 : rest + dt;
    const cue = leg.stops && safety?.park ? safety.park.brakeIn : Infinity;
    const free = guided && snap.phase === 'running' && !snap.backing && !snap.taking && !snap.tunnel && !snap.input?.park && v > 4;
    const people = Math.min(Infinity, ...folk.map((f) => wait(f, v)).filter((s) => s > 0));
    const here = new Set();
    for (const x of facing) {
      const f = meet(x, run.legs[leg.index].dirId);
      here.add(f);
      // 兩車接近的速度；一格跳太多是換了一段站間，那一格不算
      const pace = dt > 0 && f.gap !== null ? (f.gap - x.gap) / dt : NaN;
      if (Math.abs(pace) < 200) f.v = f.v === null ? pace : f.v + (pace - f.v) * Math.min(1, dt * 4);
      Object.assign(f, { gap: x.gap, side: x.side, far: x.far });
      f.lost = x.seen || x.gap < BESIDE ? 0 : f.lost + dt;
      if (f.state === 'done') continue;
      if (x.gap <= 0) { f.state = f.state === 'far' ? 'far' : 'gone'; continue; }
      const comes = f.v !== null && f.v - v > 2;           // 它自己也在往這邊開，不是停在站裡
      if (f.state === 'gone') f.state = 'near';
      if (f.state === 'far' && x.seen && comes && snap.phase === 'running') f.state = 'near';
      if (f.state === 'far') continue;
      if (horn && held < FRESH) {
        f.state = 'done';
        f.due = REPLY;
        emit('greet', { id: f.id, kind: f.kind, name: f.name, no: f.no });
        continue;
      }
      const left = f.v > 0 ? x.gap / f.v : Infinity;
      if (f.state === 'now') { if (!free || cue < BRAKE || f.lost > LOST || !comes) f.state = 'near'; }
      else if (free && comes && x.seen && left >= ENOUGH && (x.gap < CLEAR || left < READ) && cue > PARK && rest > QUIET && people > SOON) f.state = 'now';
    }
    const out = [];
    for (const [id, f] of known) {
      if (f.due > 0 && (f.due -= dt) <= 0) emit('hail', { id, name: f.name, gap: f.gap, v: f.v ?? 0, side: f.side, far: f.far, vehicle: f.vehicle });
      if (!here.has(f) && f.gap !== null) {                // 車窗不再報它：過完了，或換了一段還沒接上
        f.gap -= (f.v ?? v) * dt;
        if (f.gap <= 0 && f.state !== 'done' && f.state !== 'far') f.state = 'gone';
      }
      if (f.gap < -KEEP && f.due <= 0) known.delete(id);
      else if (/near|now|done/.test(f.state)) out.push(f);
    }
    return out;
  }

  return { update };
}
