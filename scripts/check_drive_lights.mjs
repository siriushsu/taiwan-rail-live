// 車燈鈕：關、近光、遠光在車窗外要真的不一樣，近光照車包原本的亮度，地面上的白天說得出為什麼看不出來。
// 拿 scene.js 裡排車頭燈的那一段來跑，不開瀏覽器。用法：node scripts/check_drive_lights.mjs
import fs from 'node:fs';
import words from '../drive/i18n/main.js';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
let bad = 0;
const check = (name, ok, note = '') => { if (!ok) bad++; console.log(`${ok ? '過' : '沒過'}　${name}${note && `　${note}`}`); };

const scene = read('ride/runtime/modules/drive/scene.js'), main = read('drive/main.js');
const body = scene.match(/\n  let beam = [\s\S]*?\n  function shine\([\s\S]*?\n  }\n/)?.[0], api = scene.match(/\n    lights\(level\) \{[^\n]*\}/)?.[0];
check('車窗頁收得到車燈', !!body && !!api && /light\.apply\(this, arguments\) \|\| shine\(/.test(scene));
check('按車燈鈕有傳給車窗頁', /on\('lights'[^]{0,160}scene\?\.lights\?\.\(level\)/.test(main));
for (const at of ['ride/runtime', 'ride/tra/runtime', 'ride/all/runtime']) check(`${at} 夜間的光束跟著變`, /\[0, 1, [\d.]+\]\[beam\]/.test(read(`${at}/modules/night/ride-tw3-tw29.js`)));
// 車外的車身有兩種做法，光暈、燈罩都要跟著開關
for (const at of ['own', 'own-body']) check(`車外看得到車頭燈跟著變：${at}`, /DriveScene\?\.beam[^]{0,200}white\.opacity = |white\.opacity = [^;]*DriveScene\?\.beam/.test(read(`ride/tra/runtime/modules/outside/${at}.mjs`)));
check('關燈後燈罩也暗', /more\.beam9\.value = \[0, 1, [\d.]+\]\[level\]/.test(read('ride/tra/runtime/modules/outside/own.mjs')) && /lens\*=beam9/.test(read('ride/tra/runtime/modules/outside/form.mjs')) && /mode==7\?beam9/.test(read('ride/tra/runtime/modules/outside/skin-all.mjs')));
// 雨刷鈕：駕駛室有把檔位交給玻璃，玻璃真的拿它來刷
const glass = read('ride/runtime/modules/glass/ride-tw5.js');
check('雨刷鈕刷得動', /RideGlass\.wiper = \[0, [\d.]+, 1\]/.test(read('ride/runtime/modules/drive/cab-kit.js')) && /gear = window\.RideGlass\.wiper, sweep = /.test(glass) && /wipers\(rig, d, sweep/.test(glass));
// 車外視角自己會開關門，不只月台鏡頭
check('車外看得到開關門', /createDoors\(\{[^]{0,400}leaf\?\.set\(st\.door/.test(read('ride/tra/runtime/modules/outside/outside.js')));
for (const key of ['main.lights.0', 'main.lights.1', 'main.lights.2', 'main.lights.day']) check(`${key} 四種語言`, words[key]?.length === 4 && words[key].every(Boolean));

if (body && api) {
  const { shine, lights } = new Function(`${body}; return { shine, ${api.trim()} };`)();
  const at = (level, exposure, night) => {
    const lamp = { distance: lamp26.distance, intensity: 0, position: { copy() { return this; }, addScaledVector(_, m) { lamp.ahead = m; } } };
    lights(level);
    const done = shine(lamp, { position: {} }, {}, { exposure }, { night });
    if (!done) { lamp.ahead = 6; lamp.intensity = 29 * exposure + (night ? 15 : 0) * (1 - exposure); }   // 車包自己排的
    return { lit: lamp.intensity, far: lamp.distance, ahead: lamp.ahead, seen: lights(level) };
  };
  const lamp26 = { distance: 26 };
  for (const [where, exposure, night] of [['隧道', 1, 0], ['夜間', 0, 1], ['夜間隧道', 1, 1]]) {
    const [off, low, high] = [0, 1, 2].map((level) => at(level, exposure, night));
    check(`${where}：關了不亮`, off.lit === 0);
    check(`${where}：近光照原本的亮度`, low.lit >= 15 && low.far === 26 && low.ahead === 6, `${low.lit}`);
    check(`${where}：遠光照得比近光遠`, high.far > low.far * 2 && high.ahead > low.ahead && high.lit > low.lit, `${high.lit}、${high.far} 公尺`);
    check(`${where}：說的是現在的燈`, off.seen && low.seen && high.seen);
  }
  check('白天在地面上：說明燈開著但看不出來', !at(1, 0, 0).seen && !at(2, 0, 0).seen);
}
console.log(bad ? `${bad} 項沒過` : '全部都過');
process.exitCode = bad ? 1 : 0;
