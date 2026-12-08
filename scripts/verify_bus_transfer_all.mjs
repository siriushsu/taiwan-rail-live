#!/usr/bin/env node

import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE = process.execPath;
const scripts = [
  'verify_bus_transfer_core.mjs',
  'verify_bus_transfer_index.mjs',
  'verify_bus_transfer_ui.mjs',
  'verify_bus_transfer_worker.mjs',
  // 2026-11-18：行程規劃式連發撞到 TDX 每秒上限時，N1／StopOfRoute 要延後重打，不得回 502。
  'verify_bus_tdx_429_retry.mjs',
  // 2026-12-08：公車對 TDX 的請求有全站每日總量，用完只回快取。
  'verify_bus_tdx_budget.mjs',
  'verify_journey_share_worker.mjs',
  // 2026-11-23：景點最後一段（native AI 排行程）——哪個車站有客運到得了景點附近。
  'verify_bus_spot.mjs',
  'verify_bus_transfer_gate.mjs',
  // 2026-09-19：英日文三階段＋展開掃中文殘留（自起 fixture server，PORT=0）。
  'verify_bus_transfer_i18n.mjs',
];

function run(script, env = process.env) {
  const result = spawnSync(NODE, [path.join(ROOT, 'scripts', script)], {
    cwd: ROOT,
    env,
    encoding: 'utf8',
  });
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  if (result.status !== 0) process.exit(result.status || 1);
}

for (const script of scripts) run(script);

const server = spawn(NODE, [path.join(ROOT, 'scripts', 'verify_bus_transfer_ui_server.mjs')], {
  cwd: ROOT,
  env: { ...process.env, PORT: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
// 任何離開路徑都收掉 fixture server：run() 失敗時在 try 裡直接 process.exit()，finally 不會執行；
// 等待就緒逾時的 reject 也在 try 外面。原本這兩條路都會留下孤兒。
process.on('exit', () => server.kill('SIGTERM'));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(1)); // 單打 pid 的 kill／pkill -f 不會觸發 'exit'，轉成 process.exit 讓上一行收得到

let serverOutput = '';
let serverError = '';
server.stdout.setEncoding('utf8');
server.stderr.setEncoding('utf8');
server.stdout.on('data', chunk => { serverOutput += chunk; });
server.stderr.on('data', chunk => { serverError += chunk; });

const base = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`fixture server 啟動逾時\n${serverOutput}\n${serverError}`)), 10_000);
  const inspect = () => {
    const match = serverOutput.match(/http:\/\/127\.0\.0\.1:\d+/);
    if (!match) return;
    clearTimeout(timer);
    resolve(match[0]);
  };
  server.stdout.on('data', inspect);
  server.once('exit', code => {
    clearTimeout(timer);
    reject(new Error(`fixture server 提前結束（${code}）\n${serverOutput}\n${serverError}`));
  });
});

try {
  run('verify_bus_transfer_ui_browser.mjs', { ...process.env, BUS_UI_BASE: base });
} finally {
  server.kill('SIGTERM');
}

console.log('公車轉乘完整出貨守門全部通過。');
