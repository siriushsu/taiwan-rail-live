// 人物與動作檔下載時是壓過的（scripts/pack_ride_people.mjs 產生）：同一欄的數字排在一起、只存跟前一個的差，再 gzip。
// 還原後跟原檔逐位元組相同。沒壓過的檔直接照用。
async function gunzip(b) {
  if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch {}
  const { gunzipSync } = await import('../../../../../rail-3d/vendor/fflate-gunzip.js'); return gunzipSync(new Uint8Array(b)).slice();
}
export async function unpack(b) {
  const z = new Uint8Array(b); if (z[0] !== 31 || z[1] !== 139) return b;
  const s = await gunzip(b), n = new DataView(s.buffer).getUint32(0, true), { size, runs } = JSON.parse(new TextDecoder().decode(s.subarray(4, 4 + n))), out = new Uint8Array(size); let p = 4 + n, t = performance.now();
  // 每段：起點, 幾列, 一列幾位元組, 一個數字幾位元組, 幾欄
  for (const [at, rows, step, wide, cols] of runs) for (let c = 0; c < cols; c++) {
    if (performance.now() - t > 6) { await new Promise(r => setTimeout(r)); t = performance.now(); } // 手機上分幾格解，不擋畫面
    let v = 0, o = at + c * wide;
    if (wide === 1) for (let i = 0; i < rows; i++, o += step) out[o] = v = v + s[p++] & 255;
    else { for (let i = 0; i < rows; i++, o += step) { const d = s[p + i] | s[p + rows + i] << 8; v = v + (d >> 1 ^ -(d & 1)) & 65535; out[o] = v; out[o + 1] = v >> 8; } p += rows * 2; }
  }
  return out.buffer;
}
