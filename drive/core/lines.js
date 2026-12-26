// 全部路線：選單與今日任務照同一個順序排，題目才會每個人都一樣。
const CATALOGS = ['ride/runtime', 'ride/tra/runtime', 'ride/all/runtime'];
const SYSTEMS = ['台鐵', '高鐵', '台北捷運', '新北捷運', '桃園捷運', '台中捷運', '高雄捷運', '高雄輕軌', '淡海輕軌', '安坑輕軌', '阿里山林鐵'];

// 目錄檔是 window.catalog=[…]，直接取中間的 JSON。
export async function loadLines() {
  const lists = await Promise.all(CATALOGS.map(async dir => {
    const res = await fetch(new URL(`../../${dir}/catalog.js`, import.meta.url));
    if (!res.ok) throw new Error(`catalog ${res.status}`);
    const text = await res.text();
    return JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1));
  }));
  const lines = new Map();
  for (const entry of lists.flat()) {
    const key = `${entry.system}|${entry.line}`;
    if (!lines.has(key)) lines.set(key, { key, system: entry.system, name: entry.line, color: entry.color, dirs: [] });
    lines.get(key).dirs.push(entry);
  }
  const rank = l => (SYSTEMS.indexOf(l.system) + 1) || 99;
  return [...lines.values()].sort((a, b) => rank(a) - rank(b));
}
