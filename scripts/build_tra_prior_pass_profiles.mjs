// 以同車次、同班表的舊日 TDX 補足整段缺資料的通過時刻。只產生測試用差異檔。
// node scripts/build_tra_prior_pass_profiles.mjs 設定.json 全新輸出目錄
// 設定格式見 tra_prior_pass_profiles.example.json。路徑皆相對於設定檔，歷史資料只從本機讀取。
// history 每日指定當天有效的密化班表 snapshot 或本機 Git revision、TDX LiveTrainDelay 的
// JSONL 或 JSONL.GZ 路徑。需至少三個相異舊服務日，沒有合格樣本就不建立目錄。
// 僅在重建該班表窗的 pass_obs、run_profiles 後執行。兩端測試使用輸出的 data/ 兩檔，
// 原始站名、班表、模型檔與網頁不變。來源摘要與每站取樣日另存於 audit.json。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectProfiles, computeProfiles, makeSandbox, readGpsRunsFile } from './build_run_profiles.mjs';

const self = fileURLToPath(import.meta.url), root = dirname(dirname(self));
const norm = s => s.replaceAll('台', '臺');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const median = values => {
  const a = [...values].sort((x, y) => x - y);
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
};
function midnight(day) {
  const utc = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 10) !== day) throw Error('日期須為 YYYY-MM-DD');
  return utc / 1000 - 8 * 3600;
}

// 歷史檔未依時間排序。先按服務日和車次收集，再檢查中斷後的首筆，與 build_pass_obs 一致。
export function stationReports(text, day) {
  const byTrain = new Map(), times = [], base = midnight(day);
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line.trim()), t = Date.parse(r.SrcUpdateTime) / 1000 - base;
    if (!(t >= 0 && t < 86400) || !r.StationName?.Zh_tw || !Number.isFinite(r.DelayTime)) continue;
    const n = String(r.TrainNo), name = norm(r.StationName.Zh_tw);
    if (!byTrain.has(n)) byTrain.set(n, new Map());
    const stations = byTrain.get(n);
    if (!stations.has(name)) stations.set(name, []);
    stations.get(name).push({ t, delay: r.DelayTime });
    times.push(t);
  }
  times.sort((x, y) => x - y);
  const holes = times.filter((x, i) => i && x - times[i - 1] >= 300);
  for (const stations of byTrain.values()) {
    for (const rows of stations.values()) {
      rows.sort((x, y) => x.t - y.t);
      rows.suspect = holes.some(h => rows[0].t >= h && rows[0].t < h + 120);
    }
  }
  return byTrain;
}

function roster(schedule, day) {
  const entries = new Map();
  for (const i of schedule.dates[day] || []) {
    const tr = schedule.trains[i], n = String(tr.train);
    entries.set(n, entries.has(n) ? null : tr);
  }
  return entries;
}

function loadDay(h, resolvePath) {
  const records = resolvePath(h.records);
  if (!existsSync(records) || (h.snapshot && !existsSync(resolvePath(h.snapshot)))) return null;
  if (!h.snapshot && !/^[a-f0-9]{7,40}$/i.test(h.revision || '')) throw Error('歷史班表需有 snapshot 或 Git 版本');
  const raw = h.snapshot ? readFileSync(resolvePath(h.snapshot)) :
    execFileSync('git', ['-C', root, 'show', h.revision + ':data/tra_schedule_dense.json'], { maxBuffer: 64 << 20 });
  const body = readFileSync(records);
  return {
    date: h.date, trains: roster(JSON.parse(raw), h.date),
    reports: stationReports((records.endsWith('.gz') ? gunzipSync(body) : body).toString('utf8'), h.date),
    source: { date: h.date, schedule: sha(raw), records: sha(body) },
  };
}

// 同車次可能有加停變體。快取以車次與起站索引共用，任一變體的邊界或停靠結構不同就不補。
function matches(a, b, i, j) {
  if (!b || a.carName !== b.carName) return false;
  for (let k = i; k <= j; k++) {
    const u = a.stops[k], v = b.stops[k];
    if (!v || norm(u.name) !== norm(v.name) || (u.stop === false) !== (v.stop === false)) return false;
    if (u.stop !== false && (u.arrSec !== v.arrSec || u.depSec !== v.depSec)) return false;
  }
  return true;
}

export function estimateRun({ tr, i, j, projected, variants, history, model, gps }) {
  const n = String(tr.train), s = tr.stops, start = s[i], end = s[j], T = end.arrSec - start.depSec;
  const from = norm(start.name), to = norm(end.name), gates = model.gates;
  if (T <= 45 || start.depSec < 0 || end.arrSec >= 86400 || j - i < 3 ||
      !variants.every(other => matches(tr, other, i, j))) return null;
  const direct = new Set(Object.keys(model.trains_layerA[n] || {}).map(norm));
  if (s.slice(i + 1, j).some(x => direct.has(norm(x.name)))) return null;
  if (Object.keys(gps?.runs || {}).some(key => norm(key).startsWith(from + '|' + to + '|'))) return null;
  const samples = new Map();
  for (const { date, trains, reports } of history) {
    if (!matches(tr, trains.get(n), i, j)) continue;
    const ev = reports.get(n);
    if (!ev) continue;
    // 此補法只處理歷史跑段終點整段缺報。終點有紀錄時保留原建置器的首尾誤點漂移檢查。
    if (ev.has(to)) return null;
    const dep = ev.get(from);
    if (!dep?.length || dep.suspect) continue;
    const t0 = start.depSec + dep.at(-1).delay * 60;
    if (Math.abs(t0 - dep.at(-1).t) > 1800) continue;
    const day = new Map();
    let prev = 0, reversed = false;
    for (let k = i + 1; k < j; k++) {
      const name = norm(s[k].name), rows = ev.get(name);
      if (!rows?.length || rows.suspect || rows.length >= gates.nMax ||
          rows.at(-1).t - rows[0].t > gates.winMax) continue;
      const t = rows[0].t - t0 - (model.calib_station[name] ?? model.calib.first);
      if (!(t > 0.005 * T && t < 0.995 * T)) continue;
      if (t <= prev) { reversed = true; break; }
      prev = t;
      day.set(k, t);
    }
    if (reversed) continue;
    for (const [k, t] of day) {
      if (!samples.has(k)) samples.set(k, []);
      samples.get(k).push({ date, t });
    }
  }
  // 缺站沿用原段內的相對時間比例，保留兩端正式停車時刻。
  const anchors = {}, values = new Map([[i, 0], [j, T]]);
  for (const [k, points] of samples) {
    if (points.length < Math.max(3, gates.minDays)) continue;
    const med = median(points.map(x => x.t)), mad = median(points.map(x => Math.abs(x.t - med)));
    if (mad > gates.madSec) continue;
    values.set(k, Math.round(med));
    anchors[s[k].name] = { median: med, mad, dates: points.map(x => x.date) };
  }
  if (values.size < 4) return null;
  const keys = [...values.keys()].sort((x, y) => x - y);
  const at = k => k === i ? 0 : k === j ? T : Math.round(projected[k].arrSec - start.depSec);
  for (let k = i; k < j; k++) if (!(at(k) < at(k + 1))) return null;
  for (let p = 1; p < keys.length; p++) {
    const a = keys[p - 1], b = keys[p];
    for (let k = a + 1; k < b; k++) {
      const f = (at(k) - at(a)) / (at(b) - at(a));
      values.set(k, Math.round(values.get(a) + f * (values.get(b) - values.get(a))));
    }
  }
  const bin = k => Math.round(1000 * values.get(k) / T), fractions = {};
  for (let k = i; k < j; k++) {
    const dt = (bin(k + 1) - bin(k)) * T / 1000;
    const speed = 3600 * projected[k].rpSegKm / dt;
    if (!(dt > 0 && speed >= gates.vLo && speed <= gates.vFinalHi)) return null;
    if (k > i) fractions[norm(s[k].name)] = bin(k);
  }
  return { train: n, start: i, end: j, from, to, duration: T, anchors, fractions };
}

export function build(configFile, output) {
  const config = read(configFile), rel = name => resolve(dirname(configFile), name);
  const day = config.serviceDay, src = rel(config.source), outputPath = resolve(output);
  if (existsSync(outputPath)) throw Error('只寫入全新目錄');
  if (!config.from || !(config.via || config.to)) throw Error('指定起站與通過站或終點站');
  const t0 = midnight(day), dates = new Set();
  for (const h of config.history || []) {
    if (midnight(h.date) >= t0 || dates.has(h.date)) throw Error('訓練日須早於驗證日且不可重複');
    dates.add(h.date);
  }
  if (dates.size < 3) return [];
  const file = name => join(src, 'tra_' + name + '.json');
  const sched = read(file('schedule_dense')), obs = read(file('pass_obs')), model = read(file('pass_obs_model'));
  if (!sched.dates[day] || !model.trains_layerA || !model.gates ||
      JSON.stringify(sched.dateRange) !== JSON.stringify(obs.sched_date_range) ||
      JSON.stringify(sched.dateRange) !== JSON.stringify(model.sched_date_range) ||
      !obs.dates?.length || obs.dates.some(d => midnight(d) >= t0) ||
      JSON.stringify(obs.dates) !== JSON.stringify(model.dates)) throw Error('班表或歷史模型與服務日不符');
  const history = config.history.map(h => loadDay(h, rel)).filter(Boolean);
  if (history.length < Math.max(3, model.gates.minDays)) return [];
  const indexPath = join(root, 'index.html'), gps = read(file('gps_runs'));
  const gpsRuns = readGpsRunsFile(makeSandbox(indexPath), file('gps_runs'));
  const project = () => {
    const schedule = structuredClone(sched), track = read(join(root, 'data/tra.json'));
    computeProfiles({ indexPath, schedule, track, passObs: obs.trains, gpsRuns });
    return schedule;
  };
  const geometry = project(), active = roster(sched, day), changes = [];
  for (const ix of sched.dates[day]) {
    const tr = sched.trains[ix], n = String(tr.train), s = tr.stops, projected = geometry.trains[ix].stops;
    if (!active.get(n) || !obs.trains[n] || projected.some(x => x._plannedDwell) ||
        new Set(s.map(x => norm(x.name))).size !== s.length) continue;
    const i = s.findIndex(x => x.stop !== false && norm(x.name) === norm(config.from));
    if (i < 0) continue;
    const j = s.findIndex((x, k) => k > i && x.stop !== false);
    if (j < 0 || (config.to && norm(s[j].name) !== norm(config.to)) ||
        (config.via && !s.slice(i + 1, j).some(x => norm(x.name) === norm(config.via)))) continue;
    const variants = sched.trains.filter(t => String(t.train) === n);
    const run = estimateRun({ tr, i, j, projected, variants, history, model, gps });
    if (!run || !Object.entries(run.fractions).some(([k, v]) => obs.trains[n][k] !== v)) continue;
    Object.assign(obs.trains[n], run.fractions);
    changes.push(run);
  }
  if (!changes.length) return [];
  const profiles = read(file('run_profiles')), after = project();
  if (profiles.built_from?.schedule_date !== sched.date || profiles.built_from?.trains !== sched.trains.length)
    throw Error('預算曲線與班表版本不同');
  const { table, dropped } = collectProfiles(after);
  for (const r of changes) {
    const profile = table[r.train]?.[r.start];
    if (!profile) {
      if (!dropped.includes(r.train)) throw Error('無法重建行駛曲線');
      if (profiles.trains[r.train]) delete profiles.trains[r.train][r.start];
      r.runtime = true;
      continue;
    }
    if (profile.T !== r.duration || !profile.xs.every((x, k) => Number.isFinite(x) &&
        Number.isFinite(profile.ys[k]) && Number.isFinite(profile.m[k]) &&
        (!k || (x > profile.xs[k - 1] && profile.ys[k] > profile.ys[k - 1])))) throw Error('曲線無效');
    (profiles.trains[r.train] ??= {})[r.start] = profile;
  }
  const serialized = JSON.stringify(profiles);
  if (Buffer.byteLength(serialized) > 3_000_000) throw Error('超過 App 行駛曲線資料大小上限');
  const audit = { serviceDay: day, history: history.map(h => h.source), changes,
    web: Object.fromEntries(['index.html', 'data/tra.json', 'data/tra_track_sections.json', 'data/tra_special_trains.json']
      .map(name => [name, sha(readFileSync(join(root, name)))])),
    inputs: Object.fromEntries(['schedule_dense', 'pass_obs', 'pass_obs_model', 'run_profiles', 'gps_runs'].map(k => [k, sha(readFileSync(file(k)))])) };
  mkdirSync(outputPath);
  const data = join(outputPath, 'data');
  mkdirSync(data);
  writeFileSync(join(data, 'tra_pass_obs.json'), JSON.stringify(obs), { flag: 'wx' });
  writeFileSync(join(data, 'tra_run_profiles.json'), serialized, { flag: 'wx' });
  writeFileSync(join(outputPath, 'audit.json'), JSON.stringify(audit, null, 2), { flag: 'wx' });
  return changes;
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  if (process.argv.length !== 4) throw Error('用法：node scripts/build_tra_prior_pass_profiles.mjs 設定.json 全新輸出目錄');
  const changes = build(process.argv[2], process.argv[3]);
  console.log(changes.length ? '已建立測試曲線，跑段數 ' + changes.length : '沒有合格的歷史資料，未建立輸出。');
}
