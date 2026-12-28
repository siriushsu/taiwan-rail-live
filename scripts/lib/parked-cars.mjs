// 側線上停的車有哪幾款、模型從哪裡來。兩支產生器與檢查共用。
import fs from 'node:fs';
import zlib from 'node:zlib';
// 直接用列車視角那一份 Blender 車身：車款 → [車身檔, 哪一種車廂]
export const FORM = {e200: ['e200', 'cab'], e1000: ['pp', 'cab'], dr1000: ['dr1000', 'cab'], dr3100: ['dr3100', 'cab'], 'dr3100-m': ['dr3100', 'mid'], ...Object.fromEntries(['emu500', 'emu800', 'emu900'].flatMap(id => [[id, [id, 'cab']], [id + '-m', [id, 'mid']], [id + '-p', [id, 'pan']]]))};
// 另外做的，放在 ride/runtime/modules/parked/：程式畫的機車與電聯車、貨車
export const DRAWN = {r20: ['r20', 0], r100: ['r100', 0], r150: ['r150', 0], r180: ['r180', 0], r200: ['r200', 0], dhl100: ['dhl100', 0], e500: ['e500', 0], emu400: ['emu400', 0], 'emu400-m': ['emu400', 1], 'emu400-p': ['emu400', 2]};
export const WAGONS = ['ch35', 'bh35', 'c35', 'f35', 'ck3'];
export const plain = c => c.replace(/[*<]|#.*/g, '');
// 每一款的車長
export function lengths(ROOT) {
  const head = f => { const s = zlib.gunzipSync(fs.readFileSync(f)); return JSON.parse(s.subarray(4, 4 + s.readUInt32LE(0))); }, seen = {}, out = {};
  for (const [id, [file, kind]] of Object.entries(FORM)) out[id] = (seen[file] ||= head(`${ROOT}/ride/tra/runtime/modules/outside/forms/${file}.bin`)).kinds[kind].L * 2;
  for (const id of [...Object.keys(DRAWN), ...WAGONS]) out[id] = head(`${ROOT}/ride/runtime/modules/parked/${id}.bin`).L;
  return out;
}
