// 量測用：離線跑一天的台鐵班表階段（貼軌→resolveTraTraffic），印出同股同向間隔的統計。
// 用法：node scripts/measure_tra_sched_follow.mjs <資料目錄（含 tra_schedule_dense 等）> <YYYY-MM-DD> [--dump 檔]
// --dump 寫出每班各站最終時刻，供前後比對。
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInContext } from 'node:vm';
import { makeSandbox, readPassObs, readTrackSections, readGpsRunsFile } from './build_run_profiles.mjs';

const [dir, day] = process.argv.slice(2);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = f => JSON.parse(readFileSync(f, 'utf8'));
const ctx = makeSandbox(join(root, 'index.html'));
const sched = J(join(dir, 'tra_schedule_dense.json'));
ctx.state.passObs = readPassObs(join(dir, 'tra_pass_obs.json'));
ctx.state.gpsRuns = readGpsRunsFile(ctx, join(dir, 'tra_gps_runs.json'));
ctx.state.trackSections = readTrackSections(join(dir, 'tra_track_sections.json'));
ctx.state.overtakeTracks = J(join(dir, 'tra_overtake_tracks.json')).stations || null;
ctx.state.runProfiles = null;
ctx.union = { trains: sched.trains, dates: sched.dates };
const idx = sched.dates[day]; if (!idx) throw new Error('班表沒有 ' + day);
ctx.roster = idx.map(i => sched.trains[i]);
ctx.lines = J(join(root, 'data/tra.json')).lines;
for (const tr of sched.trains) tr.sys = 'tra_sched';
if (process.argv.includes('--nofollow')) runInContext('planSameTrackFollowing = () => ({})', ctx);
const t0 = Date.now();
runInContext('canonicalizeAliasTrains(union.trains); clearPlannedOvertakes(roster); assignSchedShapePathsFor(roster, lines);', ctx);
const t1 = Date.now();
const out = runInContext('resolveTraTraffic(roster, union, state.trackSections, state.overtakeTracks)', ctx);
const t2 = Date.now();
const f = out.follow || {};
console.log(JSON.stringify({ day, roster: ctx.roster.length, profileMs: t1 - t0, trafficMs: t2 - t1,
  follow: { pairs: f.pairs, fixed: f.fixed, partial: f.partial, stuck: f.stuck, cost0: f.cost0, cost1: f.cost1 },
  meet: out.meet.map(m => ({ snapped: m.snapped, unbuildable: m.unbuildable })), planned: out.planned }));
const k = process.argv.indexOf('--dump');
if (k > 0) writeFileSync(process.argv[k + 1], JSON.stringify({ log: f.log,
  pass: Object.fromEntries(ctx.roster.map(tr => [tr.train + '@' + tr.stops[0].depSec, tr.stops.map(s => [s.name, +s.arrSec.toFixed(1), +s.depSec.toFixed(1), s.stop !== false ? 1 : 0])])) }));
