#!/usr/bin/env node
// 糖鐵股道給立體地圖用：產 rail-3d/physical/tsc-network.json（股道＋顯示高度）。
// 顯示高度走台鐵、林鐵同一支 build_physical_display_profiles.mjs，只是另外餵一份只有糖鐵的路網，不動 network.json。
// 糖鐵全線平面、沒有隧道，不必跑全路網的層位求解；橋面取兩端地面拉直，過溝過溪不跟著地形往下沉。
// 用法：node scripts/build_tsc.mjs && node scripts/build_tsc_network.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tscTracks, metres } from './lib/tsc_tracks.mjs';
import { openRailDem } from './lib/local_rail_dem.mjs';
import { makePath } from '../rail-3d/integration/train-path.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'rail-3d/physical/tsc-network.json');
const { ways: tracks, source, ortho } = tscTracks(), lines = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tsc.json'), 'utf8')).lines;
// 股道顏色：有固定班次的線用線色，停駛段與場內側線用灰色
const running = lines.filter(l => !l.suspended), onLine = p => running.some(l => l.shape.some((a, i) => {
  const b = l.shape[i + 1]; if (!b) return false;
  const k = Math.cos(p[0] * Math.PI / 180), x = (b[1] - a[1]) * k, y = b[0] - a[0], L = x * x + y * y, f = L ? Math.max(0, Math.min(1, ((p[1] - a[1]) * k * x + (p[0] - a[0]) * y) / L)) : 0;
  return metres(p, [a[0] + y * f, a[1] + (b[1] - a[1]) * f]) < .5; }));
const REST = lines.find(l => l.suspended).color;
const ways = tracks.map(w => {
  const mids = w.at.slice(1).map((p, i) => [(p[0] + w.at[i][0]) / 2, (p[1] + w.at[i][1]) / 2]), used = mids.filter(onLine).length / mids.length > .5;
  return { id: String(w.id), system: 'tsc_sched', ...(!used && { color: REST }), tags: { railway: 'narrow_gauge', gauge: '762', ...(w.service && { service: w.service }), ...(w.bridge && { bridge: 'yes' }) }, nodes: w.nodes.map(String), coordinates: w.at.map(p => [p[1], p[0]]) };
});
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tsc-net-')), url = f => 'file://' + path.join(tmp, f);
fs.writeFileSync(path.join(tmp, 'network.json'), JSON.stringify({ ways }));
execFileSync(process.execPath, [path.join(ROOT, 'scripts/build_physical_display_profiles.mjs')], { env: { ...process.env, NETWORK: url('network.json'), OUT: url('display.json') }, stdio: ['ignore', 'ignore', 'inherit'] });
const display = JSON.parse(fs.readFileSync(path.join(tmp, 'display.json'), 'utf8')).entries, r2 = v => Math.round(v * 100) / 100, profiles = {}, dem = openRailDem(new URL('../', import.meta.url));
for (const w of ways) {
  const e = display[w.id], entry = profiles[w.id] = { distances: e.distances.map(r2), values: e.values.map(r2), level: null };
  if (w.tags.bridge !== 'yes') continue;
  const p = makePath(w.coordinates), g = []; for (const s of e.distances) g.push(await dem.ground(p.at(Math.min(p.length, s)).coordinate));
  const offsets = g.map((h, i) => r2(Math.max(0, g[0] + (g.at(-1) - g[0]) * e.distances[i] / p.length - h)));
  entry.level = { kind: 'bridge', rank: 1, layer: null, source: 'OSM bridge 標籤', distances: e.distances.map(r2), offsets, flatOffsets: offsets.map(() => 0), values: g.map((h, i) => r2(h + offsets[i])) };
  console.log('橋', w.id, r2(p.length) + ' m', '最多拉高', Math.max(...offsets), 'm');
}
dem.close();
fs.writeFileSync(OUT, JSON.stringify({ version: 1, source: `${source}；${ortho}`, railElevationM: null, ways, profiles }) + '\n');
console.log(path.relative(ROOT, OUT), fs.statSync(OUT).size, '股道', ways.length, '灰色', ways.filter(w => w.color).length, '暫存夾', tmp);
