// issue #139 重現：12/20 22:58 跟 1331 次在左營附近（鏡頭 22.6946, 120.3153），雷達 ≥20 dBZ 但地面沒雨，畫面卻下雨。
// 讀正式站存下的歷史天氣（/api/weather?at=，唯讀，保留一年），用 my-train-plan.js 的 weatherAt 判定：
//   22:40／22:50／23:00 鏡頭位置不下雨（附近雨量站 0、高雄站「陰」）；22:30 高雄站「陰有雨」照樣下雨；
//   正向對照：22:30 雨量站 C0R590（10 分鐘 0.5 mm、回波 36 dBZ）下雨。
//   node scripts/verify_weather_ground_rain.mjs [--api https://railisland.tw]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ai = process.argv.indexOf('--api'), API = ai > 0 ? process.argv[ai + 1] : 'https://railisland.tw';
const ctx = vm.createContext({ console, atob });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'my-train-plan.js'), 'utf8'), ctx, { filename: 'my-train-plan.js' });
const P = ctx.MyTrainPlan;
let failures = 0;
const check = (pass, label) => { if (!pass) failures++; console.log(`${pass ? '✅' : '❌'} ${label}`); };
const frame = async hhmm => {
  const at = `2026-12-20T${hhmm}:00+08:00`;
  const r = await fetch(`${API}/api/weather?at=${encodeURIComponent(at)}`);
  if (!r.ok) throw new Error(`${at} HTTP ${r.status}`);
  return P.weatherFrame(await r.json());
};
const CAM = [120.3153, 22.6946];
for (const t of ['22:40', '22:50', '23:00']) {
  const out = P.weatherAt(await frame(t), ...CAM, true);
  check(!out.rain && out.amount === 0, `${t} 左營鏡頭不下雨：${JSON.stringify(out)}`);
}
const f2230 = await frame('22:30');
check(P.weatherAt(f2230, ...CAM).rain, '22:30 高雄站「陰有雨」照樣下雨');
const wet = P.weatherAt(f2230, 120.4946, 22.7792, true);
check(wet.rain && wet.amount > .3, `正向對照 22:30 C0R590 下雨：${JSON.stringify(wet)}`);
console.log(failures ? `\n❌ 紅 ${failures} 條` : '\n✅ 全綠');
process.exit(failures ? 1 : 0);
