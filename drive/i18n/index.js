// 開列車各模組共用的取字。字典每個模組一檔：export default { 鍵: [繁中, 英, 日, 韓] }
import { home } from '../core/app.js';

const LANGS = ['zh-TW', 'en', 'ja', 'ko'];
const FILES = ['menu', 'main', 'controls', 'hud', 'safety', 'lessons', 'score', 'say', 'steps', 'greet', 'intro', 'unlock', 'rank', 'why', 'mirror', 'stopcue', 'arrive', 'desk', 'music', 'announce', 'duty', 'catchup', 'freight', 'tour', 'account', 'sideways', 'free', 'relief', 'offline', ...(home ? ['app'] : [])];

function detect() {
  const pick = value => {
    const v = String(value || '').toLowerCase();
    return v.startsWith('zh') ? 'zh-TW' : LANGS.find(l => l === v.slice(0, 2)) || '';
  };
  try {
    const chosen = pick(new URLSearchParams(location.search).get('lang')) || pick(localStorage.getItem('trainmap-language'));
    if (chosen) return chosen;
  } catch {}
  return (globalThis.navigator?.languages || []).map(pick).find(Boolean) || 'zh-TW';
}

export const lang = detect();
const at = LANGS.indexOf(lang);
const words = {};
export const register = dict => Object.assign(words, dict);
// 拉貨車的那一趟：有「鍵.freight」的字改用它（不講乘客與開門）
let freight = false;
export const cargo = on => { freight = !!on; };

// 放在 App 裡時，離開那顆鈕照從哪裡進來寫
const OUT = { map: 'app.map', ride: 'app.ride' }[home], AWAY = OUT ? { 'main.back': OUT, 'main.sure.back': `${OUT}.sure`, 'result.back': OUT, 'intro.back': OUT, 'menu.home': OUT, 'result.relief': 'result.relief.app' } : home ? { 'menu.home': 'app.more', 'result.relief': 'result.relief.app' } : {};   // App 裡下車是離開，不會走到月台
// 韓文助詞看前面那個字有沒有收音，填進「’」裡的字與數字每次不同
const PAIRS = [['은', '는'], ['이', '가'], ['을', '를']], ENDS = { L: 8, R: 8, 1: 8, 7: 8, 8: 8, M: 1, N: 1, 0: 1, 3: 1, 6: 1 };   // 8 是 ㄹ
const josa = (text) => text.replace(/([가-힣A-Z0-9]’|\d)(으로|로|은|는|이|가|을|를)(?![가-힣(])/g, (_, head, tail) => {
  const last = head[0], end = last < '가' ? ENDS[last] ?? 0 : (last.charCodeAt(0) - 0xac00) % 28;
  return `${head}${tail.endsWith('로') ? (end && end !== 8 ? '으로' : '로') : PAIRS.find((p) => p.includes(tail))[end ? 0 : 1]}`;
});

const stick = (text) => (lang === 'ko' ? text.replace(/’(?=[가-힣])/g, '’\u2060') : text);   // 助詞跟著引號裡的字，不另起一行

export function t(key, vars) {
  const id = AWAY[key] ?? key, row = (freight && words[`${id}.freight`]) || words[id];
  const text = row ? row[at] ?? row[0] : key;
  // {n} 填數字；{n|run|runs} 是英文單複數，n 是 1 用前面那個
  if (!vars) return stick(text);
  const full = text.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, k, one, many) => (one === undefined ? vars[k] ?? '' : +vars[k] === 1 ? one : many));
  return stick(lang === 'ko' ? josa(full) : full);
}

/** 四語陣列取目前語言；字串原樣回傳。 */
export const pickText = value => Array.isArray(value) ? value[at] ?? value[0] : value ?? '';

for (const loaded of await Promise.allSettled(FILES.map(name => import(`./${name}.js`)))) {
  if (loaded.status === 'fulfilled') register(loaded.value.default);
}

// 站名、路線名、系統名的譯名。中文介面原樣顯示。
let stations = {};
if (at) {
  try {
    const data = await (await fetch(new URL('../../i18n/stations.json', import.meta.url))).json();
    for (const table of Object.values(data.systems)) Object.assign(stations, table);
  } catch {}
}
const names = await import('./menu.js').then(m => m.NAMES, () => ({}));

function named(name, table, to) {
  const bare = name.replace(/\s*[（(][^（()）]*[)）]$/, '');
  for (const key of [name, bare, bare.replace(/站$/, ''), bare.replace(/臺/g, '台'), bare.replace(/台/g, '臺')]) {
    const found = table[key]?.[LANGS[to]] ?? names[key]?.[to - 1];
    if (found) return found;
  }
  return name;
}
export const stationName = name => at ? named(name, stations, at) : name;
/** 站名牌的第二行：中文、日文配英文，英文、韓文配中文 */
export async function stationAlias(name) {
  if (lang === 'en' || lang === 'ko') return name;
  const { systems } = await (await fetch(new URL('../../i18n/stations.json', import.meta.url))).json();
  return named(name, Object.assign({}, ...Object.values(systems)), 1);
}

/** 路線名與系統名。 */
export const lineName = name => at && names[name]?.[at - 1] || name;
