// 台鐵離站觀測。只收 /api/tra-live 已公開的欄位。沒有 D1、TDX 憑證或排程。
// node scripts/tra_live_observations.mjs --live --samples 10
// node scripts/tra_live_observations.mjs --input 快照.json [--input 下一輪.json]
// node scripts/tra_live_observations.mjs --replay .cache/tra-live/某次.jsonl
//
// 一輪一行，at 是代理提供的資料時間，srv 是可能被快取的回應時間，receivedAt 為收到整包時刻。
// 同一來源時間且列集合相同的連續輪次用 repeat 延用列資料，仍保留接收時刻。
// readFrames() 會逐輪展開為 {at,receivedAt,srv,trains}，可按 receivedAt 重播 applyTraLivePayload。
// 離站事件時間均指「看到官方狀態的時間」，不能當成實際發車秒數。
import { mkdirSync, createReadStream, openSync, closeSync, writeFileSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

// 與 Worker 的內部輪詢相同，不計入前景使用量。
const endpoint = 'https://railisland.tw/api/tra-live?_src=cron';

function iso(s) {
  if (typeof s !== 'string' || !/(?:Z|[+-]\d\d:\d\d)$/.test(s) || !Number.isFinite(Date.parse(s)))
    throw Error('來源及接收時刻都須提供含時區的時間');
  return new Date(s).toISOString();
}
function code(s) {
  if ((typeof s !== 'string' && !Number.isSafeInteger(s)) || !/^[0-9A-Za-z-]{1,16}$/.test(s))
    throw Error('缺少有效車次或站號');
  return String(s);
}

export function normalizeFrame(payload, receivedAt = payload?.receivedAt ?? payload?._capturedAt) {
  if (!Array.isArray(payload?.trains)) throw Error('快照缺少 trains');
  const srv = payload.srv ?? null;
  if (srv !== null && !Number.isSafeInteger(srv)) throw Error('無效的代理回應時刻');
  const rows = new Map();
  for (const row of payload.trains) {
    const no = code(row?.no), sta = code(row.sta), delay = row.delay;
    const status = row.status == null ? null
      : [0, 1, 2, '0', '1', '2'].includes(row.status) ? Number(row.status) : NaN;
    if (!Number.isSafeInteger(delay) || (status !== null && !Number.isInteger(status)))
      throw Error('無效的誤點或進離站狀態');
    // 完全重複的列只留一份。同號不同站、不同狀態、不同誤點要保留給網站原本的選列規則。
    rows.set(JSON.stringify([no, sta, status, delay]), { no, sta, status, delay });
  }
  const trains = [...rows.keys()].sort().map(k => rows.get(k));
  return { at: iso(payload.at), receivedAt: iso(receivedAt), srv, trains };
}

export async function* readFrames(paths) {
  let last = null;
  for (const path of paths) {
    if (path.endsWith('.json')) {
      let doc;
      try { doc = JSON.parse(readFileSync(path, 'utf8')); } catch (e) {
        if (e instanceof SyntaxError) throw Error('快照不是完整 JSON');
        throw e;
      }
      const frame = normalizeFrame(doc);
      if (last && frame.receivedAt < last) throw Error('接收時刻倒退，請按接收先後輸入檔案');
      last = frame.receivedAt;
      yield frame;
      continue;
    }
    const input = createReadStream(path, { encoding: 'utf8' });
    const lines = createInterface({ input, crlfDelay: Infinity });
    let prev = null, i = 0;
    try {
      for await (const line of lines) {
        i++;
        if (!line.trim()) continue;
        let doc;
        try { doc = JSON.parse(line); } catch { throw Error('第 ' + i + ' 行不是完整 JSON'); }
        if (doc?.repeat === true) {
          if (!prev || doc.trains || iso(doc.at) !== prev.at) throw Error('重複輪次缺少相符前一輪');
          doc.trains = prev.trains;
        }
        const frame = normalizeFrame(doc);
        if (last && frame.receivedAt < last) throw Error('接收時刻倒退，請按接收先後輸入檔案');
        last = frame.receivedAt;
        prev = frame;
        yield frame;
      }
    } finally { lines.close(); input.destroy(); }
  }
}

// 只對連續、無歧義的觀測列出站間轉換。第一包、漏列、重播舊快取與未知狀態不猜。
function unambiguous(rows) {
  const m = new Map();
  for (const r of rows) m.set(r.no, m.has(r.no) ? null : r);
  return m;
}
export async function* departureReports(frames) {
  let prev = null, newest = -Infinity;
  for await (const f of frames) {
    const source = Date.parse(f.at), received = Date.parse(f.receivedAt);
    if (received < source || received - source > 300000 || source < newest) {
      prev = null;
      continue;
    }
    if (source === newest) {
      if (prev && JSON.stringify(prev.trains) !== JSON.stringify(f.trains)) prev = null;
      continue;
    }
    newest = source;
    if (prev && source - Date.parse(prev.at) <= 120000 && received - Date.parse(prev.receivedAt) <= 120000) {
      const old = unambiguous(prev.trains);
      for (const row of unambiguous(f.trains).values()) {
        if (row?.status !== 2) continue;
        const p = old.get(row.no);
        if (!p || p.status == null) continue;
        const kind = p.sta !== row.sta ? 'stationChanged'
          : p.status === 1 ? 'stoppedToDeparted' : p.status === 0 ? 'approachingToDeparted' : null;
        if (!kind) continue;
        yield { ...row, kind, previousSta: p.sta, previousAt: prev.at, at: f.at, receivedAt: f.receivedAt };
      }
    }
    prev = f;
  }
}

async function* observe(samples) {
  let previousStart;
  for (let i = 0; i < samples; i++) {
    if (i) await sleep(Math.max(0, previousStart + 60000 - Date.now()));
    previousStart = Date.now();
    try {
      const res = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw Error('HTTP ' + res.status);
      const payload = await res.json();
      yield normalizeFrame(payload, new Date().toISOString());
    } catch (err) {
      // 失敗一律不寫假空名單，也不以重試增加請求次數。
      console.error('第 ' + (i + 1) + ' 輪未取得台鐵快照', err instanceof SyntaxError ? '格式異常' : err.message);
      process.exitCode = 1;
    }
  }
}

export async function collect(frames, directory) {
  let fd, path, previous, previousTime, count = 0, repeats = 0;
  try {
    for await (const frame of frames) {
      const { at, receivedAt, srv, trains } = normalizeFrame(frame);
      if (fd === undefined) {
        mkdirSync(directory, { recursive: true, mode: 0o700 });
        path = join(directory, receivedAt.replaceAll(':', '-') + '.jsonl');
        fd = openSync(path, 'wx', 0o600);
      }
      const key = JSON.stringify([at, trains]);
      if (previousTime && receivedAt < previousTime) throw Error('接收時刻倒退');
      if (receivedAt === previousTime && key === previous) continue;
      const repeat = key === previous;
      const entry = repeat ? { at, receivedAt, srv, repeat: true } : { at, receivedAt, srv, trains };
      writeFileSync(fd, JSON.stringify(entry) + '\n');
      count++;
      if (repeat) repeats++;
      previous = key;
      previousTime = receivedAt;
    }
  } finally { if (fd !== undefined) closeSync(fd); }
  if (!count) throw Error('沒有可寫入的台鐵快照');
  return { path, count, repeats };
}

async function main() {
  const { values: v } = parseArgs({ options: {
    live: { type: 'boolean' }, samples: { type: 'string' },
    input: { type: 'string', multiple: true }, replay: { type: 'string', multiple: true }
  } });
  if ([v.live, v.input, v.replay].filter(Boolean).length !== 1 || (v.samples != null && !v.live))
    throw Error('請擇一指定 --live [--samples 次數]、--input 快照.jsonl 或 --replay 紀錄.jsonl');
  if (v.replay) {
    for await (const event of departureReports(readFrames(v.replay))) console.log(JSON.stringify(event));
    return;
  }
  const n = Number(v.samples ?? '1');
  if (!Number.isSafeInteger(n) || n < 1) throw Error('輪數須為正整數');
  const dir = fileURLToPath(new URL('../.cache/tra-live/', import.meta.url));
  console.log(JSON.stringify(await collect(v.live ? observe(n) : readFrames(v.input), dir)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => { console.error(err.message); process.exitCode = 1; });
}
