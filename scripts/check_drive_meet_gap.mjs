// 開列車：對向車一班接一班，眼前不能兩班黏在一起，也不能跳、不能憑空冒出來（ride/runtime/modules/passing/queue.mjs）。
// 本車照班表開，離線每半秒看一次眼前的對向車。用法：node scripts/check_drive_meet_gap.mjs [tra-yilan …] [--log]
import fs from 'node:fs';
import { queue } from '../ride/runtime/modules/passing/queue.mjs';
import * as S from '../ride/tra/runtime/fleet/service.mjs';
const DIR = new URL('../ride/tra/runtime/fleet/data/', import.meta.url), args = process.argv.slice(2), log = args.includes('--log'), only = args.filter((x) => !x.startsWith('--'));
const STEP = .5, LEN = 180, VIEW = [-420, 900], CLOSE = 120, clock = (t) => new Date(t * 1e3).toISOString().slice(11, 19);
const sum = { before: 0, after: 0, jump: 0, pop: 0, met: 0, most: 0 }, bad = [];
for (const f of fs.readdirSync(DIR).filter((x) => !only.length || only.some((o) => x === o + '.json'))) {
  const G = JSON.parse(fs.readFileSync(new URL(f, DIR))), date = G.dates[G.dates.length - 3], day = G.trains.filter((t) => S.runsOn(G, t, date));
  const single = (a, b) => G.stations[a] && G.stations[b] && S.singleTrack(G, a, b) === true, lone = (p) => (p.dwell ? single(p.at, p.at - 1) || single(p.at, p.at + 1) : single(p.from, p.to) || single(p.to, 2 * p.to - p.from));
  for (const dir of [1, -1]) {
    const mine = day.filter((t) => t.dir === dir), them = day.filter((t) => t.dir !== dir).map((t) => ({ t }));
    const at = (tr, u) => { const p = S.position(G, tr.t, u); return p && { lo: p.s * dir, hi: p.s * dir + LEN, v: Math.abs(p.v), lone: lone(p), p }; };
    for (const me of mine.filter((_, i) => i % 5 === 0)) {
      let was = new Map(), first = true; const near = new Set(), touch = { before: new Set(), after: new Set() };
      for (let t = me.st[0][1]; t < me.st.at(-1)[2]; t += STEP) {
        const own = S.position(G, me, t); if (!own) continue;
        const eye = own.s * dir, run = them.filter((x) => x.t.st[0][1] < t + 60 && x.t.st.at(-1)[2] > t - 1800), lags = queue(run, t, eye, at), is = new Map(), raw = [];
        for (const tr of run) {
          const now = at(tr, t), by = lags.get(tr) ?? 0, q = at(tr, t - by);
          if (now && now.lo < eye + VIEW[1] && now.hi > eye + VIEW[0]) raw.push({ no: tr.t.n, ...now });
          if (q) is.set(tr.t.n, { ...q, by, in: q.lo < eye + VIEW[1] && q.hi > eye + VIEW[0], start: t - by < tr.t.st[0][1] + 5 });
          if (by < Infinity) sum.most = Math.max(sum.most, by);
        }
        const pairs = (list, kind) => { list.sort((a, b) => a.lo - b.lo); for (let i = 1; i < list.length; i++) if (!list[i].lone && !list[i - 1].lone && list[i].lo - list[i - 1].hi < CLOSE) touch[kind].add([list[i - 1].no, list[i].no].sort().join('／')); };
        pairs(raw, 'before'); pairs([...is].filter(([, q]) => q.in).map(([no, q]) => ({ no, ...q })), 'after');
        for (const [no, q] of is) if (q.in) {
          near.add(no); const p = was.get(no);
          if (!first && !p?.in && !q.start && !(q.lo > eye + VIEW[1] - 80 * STEP - 5) && !(q.hi < eye + VIEW[0] + 80 * STEP + 5)) { sum.pop++; bad.push(`${f} ${me.n} ${clock(t)} ${no} 冒出來，離車頭 ${Math.round(q.lo - eye)} m`); }
          if (p?.in && Math.abs(p.lo - q.lo) > Math.max(p.v, q.v) * STEP + 2) { sum.jump++; bad.push(`${f} ${me.n} ${clock(t)} ${no} 一格走了 ${Math.round(p.lo - q.lo)} m`); }
        }
        was = is; first = false;
      }
      sum.met += near.size; sum.before += touch.before.size; sum.after += touch.after.size;
      if (touch.after.size) bad.push(`${f} ${me.n} 黏在一起 ${[...touch.after].join('、')}`);
    }
  }
}
console.log(`遇到對向車 ${sum.met} 班次；黏在一起（隔不到 ${CLOSE} m）照班表擺 ${sum.before} 次，隔開後 ${sum.after} 次；跳 ${sum.jump}、冒出來 ${sum.pop}；最多晚 ${Math.round(sum.most)} 秒`);
for (const x of log ? bad : bad.slice(0, 20)) console.log('✗ ' + x);
process.exit(bad.length ? 1 : 0);
