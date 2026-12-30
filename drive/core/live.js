// 現在真的在線上跑的其他列車。開的是「現在」這班車才用；開別的日期時刻、任務、教學、挑戰都照班表。
// 台鐵用跟地圖同一份即時誤點，套進號誌（signals.js）：小地圖、窗外、紅燈講的是同一班車。
// 北捷、高捷、高雄輕軌用跟地圖同一份即時位置，只畫在小地圖的別條線上。其他系統沒有逐班的即時資料，照當天的班表。
import { network, pathOf } from './services.js';
import { loadTrack } from './track.js';
import { createBlocks } from './signals.js';
import { current } from './notices.js';
import { roster } from './journey.js';

const ROOT = new URL('../../', import.meta.url);
const CORE = 'https://railisland-metro-core.sirius1984.workers.dev/v1/metro/snapshot';
const WAIT = 2500, EVERY = 60, CORE_EVERY = 20;             // 開車前最多等幾毫秒；每幾秒更新一次
const STALE = 1800;                                        // 上游斷線時會一直給舊的，超過幾秒就不用，跟地圖同一個數字
const LINES = { trtc: 'mrt-', krtc: 'krtc-', klrt: 'krtc-' }, systemOf = (id) => (id === 'krtc-C' ? 'klrt' : id.startsWith('krtc-') ? 'krtc' : id.startsWith('mrt-') ? 'trtc' : null);

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(WAIT) });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return res.json();
}

// 軌跡是 [{ epoch 幾點, progress 第幾站（有小數）}]：前後兩點之間照時間內插，超出頭尾就停在頭尾
function along(path, now) {
  const k = path.findIndex((p) => p.epoch > now);
  if (k <= 0) return path.at(k).progress;
  const [a, b] = [path[k - 1], path[k]];
  return a.progress + (b.progress - a.progress) * (now - a.epoch) / (b.epoch - a.epoch);
}

/** late 是台鐵的即時誤點 { base, by: 車次 → 晚幾秒 }，每次更新換成新的一份；開的不是現在的車、抓不到，都是 null */
export async function createLive({ config, run }) {
  const on = current({ config, run }), set = !!run.duty;   // 追回誤點（catchup.js）：班次與時鐘本來就照現在的誤點，不再套一次
  const behind = on && !set ? config.behind ?? 0 : 0;      // 從地圖接手誤點的車：遊戲時鐘比現在慢這麼多，別班車也要跟著算
  const next = { late: 0, metro: 0 };
  let late = null, metro = null, wants = false, dead = false;

  async function delays() {
    const { at, trains } = await get(new URL('api/tra-live', ROOT));
    if (Date.now() - Date.parse(at) > STALE * 1000) return;
    late = { base: -behind, by: new Map([...late?.by ?? [], ...trains.map((x) => [String(x.no), x.delay * 60])]) };   // 名單上突然不見的，照最後知道的
  }
  async function snapshot() {
    const data = await get(CORE), lines = new Map();
    if (data.schema !== 'metro-snapshot/v1') return;
    for (const { systemId, trains } of data.systems) for (const x of trains) {
      const id = LINES[systemId] + x.lineId;
      lines.set(id, [...lines.get(id) ?? [], x]);
    }
    metro = { until: data.validUntil, lines, systems: new Set(data.systems.map((s) => s.systemId)) };
  }
  const look = () => {
    if (document.hidden) return;
    const now = performance.now() / 1000;
    if (!set && now >= next.late) { next.late = now + EVERY; delays().catch(console.warn); }
    if (wants && now >= next.metro) { next.metro = now + CORE_EVERY; snapshot().catch(console.warn); }
  };
  if (on && !set) {
    next.late = performance.now() / 1000 + EVERY;
    await delays().catch(console.warn);
  }
  const timer = on && globalThis.document && setInterval(look, 2000);

  return {
    behind, get late() { return late; }, get dead() { return dead; },
    /** 這條線現在的車：[{ at 第幾站（有小數）, way }]；沒有即時資料回 null */
    positions(id) {
      const system = systemOf(id), now = Date.now() / 1000;
      if (!on || !system) return null;
      wants = true;
      if (!metro?.systems.has(system) || now > metro.until) return null;
      return (metro.lines.get(id) ?? []).filter((x) => x.retireAt === null || now < x.retireAt).map((x) => ({ at: along(x.trajectory, now), way: x.direction === 2 ? 1 : -1 }));
    },
    stop() { dead = true; clearInterval(timer); },
  };
}

/** 小地圖上別條線的車。add(ids) 一條一條載，at(t) 回傳 [{ id 班次, line, s 里程, way }]，paths 是載好的線形 [東, 北, 里程] */
export function createTraffic({ run, live }) {
  const lines = new Map(), paths = new Map(), book = roster(run);
  let queue = Promise.resolve();
  async function load(id) {
    const a = `${id}-a`, services = await book, [{ dirs }, path, track, mine, opposite] = await Promise.all([network(), pathOf(a), loadTrack(a), services(a), services(`${id}-b`)]);
    if (live.dead) return;
    paths.set(id, path.map((p) => [p[0], p[1], p[3]]));
    lines.set(id, { at: dirs.get(a).stations.map((s) => s.s), tra: id.startsWith('tra-'), blocks: createBlocks(track, mine, { opposite }) });
  }
  return {
    paths,
    add(ids) { for (const id of ids) if (!lines.has(id)) { lines.set(id, null); queue = queue.then(() => !live.dead && load(id)).catch(console.warn); } },
    at(t) {
      return [...lines].flatMap(([line, it]) => {
        if (!it) return [];
        const { at, tra, blocks } = it, now = live.positions(line);
        if (now) return now.map(({ at: x, way }) => { const k = Math.min(at.length - 2, Math.floor(x)); return { line, way, s: at[k] + (at[k + 1] - at[k]) * (x - k) }; });
        if (tra) blocks.sync(live.late);
        return blocks.elsewhere(tra ? t : t + live.behind).map(({ id, head, way, standing }) => ({ id, line, way, s: at[0] + head, standing }));
      });
    },
  };
}
