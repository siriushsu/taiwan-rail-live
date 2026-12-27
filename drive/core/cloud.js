// 開車紀錄存進帳號時的格式與合併，純計算；連線在 core/account.js。
// 雲端那份是一列一列的 { id, value: JSON 字串, updatedAt }：路段、任務、車、招呼簿各一列，再加每台裝置自己開的里程與次數。
// 里程與次數要相加，所以分裝置記，同一台重傳幾次加起來都一樣。
import { halted, topped } from './unlock.js';

const DEVICES = 40;                                        // 最多記幾台裝置，再多就把最久沒開的併成一列
const zero = () => ({ m: 0, runs: 0, cars: {}, greets: {} });
const map = (from, to) => Object.fromEntries(Object.entries(from).flatMap(([k, e]) => { const x = to(e, k); return x === null ? [] : [[k, x]]; }));

// 兩邊都有的那一筆留哪個。a 是雲端的，沒有更好就原樣回傳，才看得出不必重寫
const PICK = {
  legs(a, b) {
    const best = b.points > (a.points ?? 0) ? b : a, halt = halted(a) || halted(b), you = topped(a) || topped(b);
    return best === a && a.halt === halt && a.you === you ? a : { ...best, halt, you };
  },
  tasks(a, b) {
    const best = b.won > a.won || (b.won === a.won && b.points > a.points) ? b : a, near = b.gap === undefined || a.gap <= b.gap ? a : b;
    return best === a && near === a ? a : { ...best, ...(near.gap !== undefined && { gap: near.gap, n: near.n }) };
  },
  cars: Math.min,
  greets: (a, b) => (b.first < a.first ? { ...a, first: b.first } : a),
};
function join(theirs, mine, pick) {
  const out = { ...theirs };
  for (const [k, e] of Object.entries(mine)) out[k] = Object.hasOwn(out, k) ? pick(out[k], e) : e;
  return out;
}
const add = (all, one) => ({
  m: all.m + one.m, runs: all.runs + one.runs, greets: join(all.greets, one.greets, (a, b) => a + b),
  cars: join(all.cars, one.cars, (a, b) => ({ runs: a.runs + b.runs, m: a.m + b.m })),
});

/** 這台裝置自己開的：存檔裡的數字扣掉上次從別台加進來的 */
function own(data) {
  const from = { ...zero(), ...data.cloud?.others }, less = (a, b = 0) => Math.max(0, Math.round(a - b));
  return {
    m: less(data.totalM, from.m), runs: less(data.runs, from.runs), greets: map(data.greets, (e, id) => less(e.n, from.greets[id]) || null),
    cars: map(data.vehicles, (e, id) => { const runs = less(e.runs, from.cars[id]?.runs), m = less(e.m, from.cars[id]?.m); return runs || m ? { runs, m } : null; }),
  };
}

function read(items, id, blank) {
  try { const x = JSON.parse(items.find((e) => e.id === id).value); return x && typeof x === 'object' ? { ...blank, ...x } : blank; } catch { return blank; }
}

/** 本機的存檔跟雲端的 items 併在一起：data 是新的存檔，items 是該寫回雲端的，same 表示雲端不必動 */
export function blend(data, items, now = Date.now()) {
  const me = `d:${data.cloud.device}`, shared = {}, next = [];
  const put = (id, x) => { const value = JSON.stringify(x), old = items.find((e) => e.id === id); next.push(old?.value === value ? old : { id, value, updatedAt: now }); };
  for (const id of Object.keys(PICK)) {
    const mine = id === 'greets' ? map(data.greets, ({ n, ...e }) => e) : data[id];
    put(id, shared[id] = join(read(items, id, {}), mine, PICK[id]));
  }
  const rest = items.filter((e) => e.id.startsWith('d:') && e.id !== me).sort((a, b) => (a.id === 'd:old') - (b.id === 'd:old') || b.updatedAt - a.updatedAt);
  if (rest.length >= DEVICES) {
    const old = rest.splice(DEVICES - 2);
    rest.push({ id: 'd:old', value: JSON.stringify(old.map((e) => read(old, e.id, zero())).reduce(add)), updatedAt: old[0].updatedAt });
  }
  const others = rest.map((e) => read(rest, e.id, zero())).reduce(add, zero()), mine = own(data), all = add(others, mine);
  next.push(...rest);
  put(me, mine);
  return {
    data: {
      ...data, ...shared, totalM: all.m, runs: all.runs, vehicles: all.cars,
      greets: map(shared.greets, (e, id) => ({ ...e, n: all.greets[id] ?? 1 })), cloud: { ...data.cloud, others },
    },
    items: next, same: next.length === items.length && next.every((e) => items.includes(e)),
  };
}
