// 把列車視角的人物（h1…k2.bin）與動作（clips.bin）無損壓小，直接改寫原檔。重產人物或動作之後要再跑一次；已壓過的會跳過。
// 用法：node scripts/pack_ride_people.mjs        只檢查：node scripts/pack_ride_people.mjs --check
import fs from 'node:fs'; import path from 'node:path'; import { gzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ride/runtime/modules/people/real'), check = process.argv.includes('--check');
if (process.argv.slice(2).some(a => a !== '--check')) throw Error('只認得 --check');
const { unpack } = await import('../ride/runtime/modules/people/real/unpack.mjs');
const packed = b => b[0] === 31 && b[1] === 139;
function pack(b) {
  const n = b.readUInt32LE(0), head = JSON.parse(b.toString('utf8', 4, 4 + n)), at = 4 + n, runs = [];
  if (head.list) { runs.push([0, at, 1, 1, 1]); for (const c of head.list) { const add = (o, rows, cols) => runs.push([at + o, rows, cols * 2, 2, cols]); add(c.body, c.n, 95); add(c.hand, c.m, 120); if (c.yaw != null) add(c.yaw, c.n, 1); } }
  else { const v = at + 53 * 28, i = v + head.n * 24; runs.push([0, v, 1, 1, 1], [v, head.n, 24, 2, 3], [v + 6, head.n, 24, 1, 6], [v + 12, head.n, 24, 2, 2], [v + 16, head.n, 24, 1, 8], [i, (b.length - i) / 2, 2, 2, 1]); }
  const out = []; for (const [o, rows, step, wide, cols] of runs) for (let c = 0; c < cols; c++) {
    const lo = Buffer.alloc(rows), hi = Buffer.alloc(rows); let was = 0;
    for (let i = 0; i < rows; i++) { const p = o + c * wide + i * step; if (wide === 1) { lo[i] = b[p] - was; was = b[p]; } else { const x = b.readUInt16LE(p), d = (x - was) << 16 >> 16, z = (d << 1 ^ d >> 15) & 65535; was = x; lo[i] = z; hi[i] = z >> 8; } }
    out.push(lo); if (wide === 2) out.push(hi);
  }
  const spec = Buffer.from(JSON.stringify({ size: b.length, runs })), len = Buffer.alloc(4); len.writeUInt32LE(spec.length); return gzipSync(Buffer.concat([len, spec, ...out]), { level: 9 });
}
const files = fs.readdirSync(dir).filter(f => /^([hwk]\d|clips)\.bin$/.test(f)), raw = []; let was = 0, now = 0; if (files.length !== 21) throw Error(`應有 21 檔，找到 ${files.length}`);
for (const f of files) {
  const b = fs.readFileSync(path.join(dir, f)); if (packed(b)) { now += b.length; was += (await unpack(b)).byteLength; continue; }
  if (check) { raw.push(f); continue; }
  const z = pack(b), back = Buffer.from(await unpack(z)); if (!back.equals(b)) throw Error(`${f} 還原後不同，沒有寫入`);
  fs.writeFileSync(path.join(dir, f), z); was += b.length; now += z.length;
}
if (raw.length) { console.error('還沒壓：', raw.join('、'), '→ 跑 node scripts/pack_ride_people.mjs'); process.exit(1); }
console.log(`✓ ${files.length} 檔　${(was / 1e6).toFixed(2)} → ${(now / 1e6).toFixed(2)} MB`);
