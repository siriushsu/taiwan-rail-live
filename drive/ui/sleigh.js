// 開聖誕老人的雪橇才有的：只用最簡單的開法，鈕與指示牌換成韁繩、拋禮物的說法，配聖誕歌。別的車不經過這裡
import { register } from '../i18n/index.js';
import { SIGNS } from './controls.js';
import * as music from '../audio/music.js';
import arrive from '../i18n/arrive.js';
import greet from '../i18n/greet.js';
import hud from '../i18n/hud.js';
import intro from '../i18n/intro.js';
import main from '../i18n/main.js';
import idle from '../i18n/music.js';
import steps from '../i18n/steps.js';
import stopcue from '../i18n/stopcue.js';
import tour from '../i18n/tour.js';
import why from '../i18n/why.js';
import own, { LABELS } from '../i18n/sleigh.js';

export const isSleigh = (id) => id === 'xmas-sleigh';
/** 雪橇不分難度：按著就跑、拉著就停，沒有速限，拉過韁繩就自己停準 */
export const simplest = (config) => (isSleigh(config.vehicleId) ? { ...config, assist: 'easy', simple: true } : config);

const icon = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// car 是開場頁第一張卡片上的車
const MINE = { car: '<path d="M4 5q3 11 9 11h17q6 0 7-9-7-1-8 4H15Q12 5 4 5z"/><path d="M4 22h31q8 0 7-7M14 16v6M29 16v6"/>', brake: icon('M7 5.5l9 9.5 9-9.5M7 15.5l9 9.5 9-9.5'), horn: icon('M5 16h22v12H5zM3.5 10.5h25V16h-25zM16 10.5V28M16 10.5q-9 0-7-5 4-3 7 5 3-8 7-5 2 5-7 5') };
const ALL = { 'cue.horn': main['cue.horn'], ...steps, ...hud, ...greet, ...intro, ...tour, ...why, ...idle, ...stopcue, ...arrive };

// 引號裡的「前進」「煞車」「鳴笛」換成雪橇上寫的。英文沒有引號，認大寫開頭的那個字；韓文的助詞跟著新的字換
const PARTS = Object.keys(LABELS), QUOTE = ['「」', null, '「」', '‘’'];
const rename = (text, at) => {
  let out = text;
  for (const k of PARTS) {
    const from = steps[`pedal.${k}`][at], to = LABELS[k][at], q = QUOTE[at];
    out = q ? out.replaceAll(q[0] + from + q[1], q[0] + to + q[1]) : out.replace(new RegExp(`\\b${from}\\b`, 'g'), to);
  }
  if (at !== 3 || out === text) return out;
  return out.replace(/(달리기|멈추기)’(으로|은|이|을)(?![가-힣])/g, (_, w, j) => `${w}’${{ 으로: '로', 은: '는', 이: '가', 을: '를' }[j]}`).replace(/방울’으로/g, '방울’로');
};
const said = () => {
  const out = Object.fromEntries(PARTS.map((k) => [`pedal.${k}`, LABELS[k]]));
  for (const [key, row] of Object.entries(ALL)) {
    if (own[key]) { out[key] = own[key]; continue; }
    if (out[key]) continue;
    if (rename(row[0], 0) !== row[0]) out[key] = row.map(rename);   // 中文引號裡有那三顆才換，不然英文會把一般的 stop、go 也換掉
  }
  return out;
};

/** 禮物往哪邊拋：在等的人優先，停在月台旁就拋上月台，其他時候左右輪流 */
let turn = 1;
export function aim({ toStop, v, doorSide, roof }, folk) {
  const who = folk.find((f) => f.kind !== 'train' && f.dist > 15 && f.dist < 60 + Math.abs(v) * 8);
  if (who) return { id: who.id, side: who.side, dist: who.dist };
  turn = -turn;
  const deck = doorSide && Math.abs(toStop) < 60;
  return { side: deck ? (doorSide === 'left' ? -1 : 1) : turn, deck: !!deck, tight: roof > 0.3 };
}

/** 上車時叫，回傳下車要做的事 */
export function dress() {
  const words = said(), signs = { car: SIGNS.car, brake: SIGNS.brake, horn: SIGNS.horn };
  register(words);
  Object.assign(SIGNS, MINE);
  music.carols(true);
  return () => {
    register(Object.fromEntries(Object.keys(words).map((k) => [k, ALL[k]])));
    Object.assign(SIGNS, signs);
    music.carols(false);
  };
}
