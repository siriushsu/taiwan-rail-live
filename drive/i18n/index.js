// 開列車各模組共用的取字。字典每個模組一檔：export default { 鍵: [繁中, 英, 日, 韓] }
const LANGS = ['zh-TW', 'en', 'ja', 'ko'];
const FILES = ['menu', 'main', 'controls', 'hud', 'safety', 'lessons', 'score', 'steps', 'greet', 'intro', 'unlock', 'rank', 'why', 'mirror', 'stopcue', 'arrive', 'desk', 'music', 'announce'];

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

export function t(key, vars) {
  const row = words[key];
  const text = row ? row[at] ?? row[0] : key;
  // {n} 填數字；{n|run|runs} 是英文單複數，n 是 1 用前面那個
  return vars ? text.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, k, one, many) => (one === undefined ? vars[k] ?? '' : +vars[k] === 1 ? one : many)) : text;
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

export function stationName(name) {
  if (!at) return name;
  const bare = name.replace(/\s*[（(][^（()）]*[)）]$/, '');
  for (const key of [name, bare, bare.replace(/站$/, ''), bare.replace(/臺/g, '台'), bare.replace(/台/g, '臺')]) {
    const found = stations[key]?.[lang] ?? names[key]?.[at - 1];
    if (found) return found;
  }
  return name;
}

/** 路線名與系統名。 */
export const lineName = name => at && names[name]?.[at - 1] || name;
