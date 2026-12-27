// 離線重建高鐵車窗的一個站間：線形、鄰股、停站位置都直接執行 ride/all 的車包與模組，不另外抄一份。
import fs from 'node:fs';
import vm from 'node:vm';

export function hsrScene(root) {
  const base = root + '/ride/all/', read = f => fs.readFileSync(base + f, 'utf8');
  const {routes, shared, settings} = JSON.parse(read('routes.js').split(' = ')[1].replace(/;\s*$/, '')), contexts = new Map();
  const fn = (s, name) => {
    const i = s.indexOf('function ' + name + '('); if (i < 0) throw Error('車包裡找不到函式 ' + name);
    let e = s.indexOf('{', s.indexOf(')', i)) + 1, d = 1;
    while (d) { const c = s[e++]; if (c === undefined) throw Error('函式沒有結尾 ' + name); if (c === '{') d++; else if (c === '}') d--; else if (c === '"' || c === "'" || c === '`') { while (s[e] !== c) e += s[e] === '\\' ? 2 : 1; e++; } else if (c === '/' && s[e] === '/') e = s.indexOf('\n', e); }
    return s.slice(i, e);
  };
  function context(id) {
    if (contexts.has(id)) return contexts.get(id);
    const src = read('packs/' + routes[id].pack + '.js'), q = new URLSearchParams({...shared, ...settings[id], line:id});
    const c = vm.createContext({URL, URLSearchParams, location:{search:'?' + q}, document:{currentScript:{src:'file:///curve90.js'}}, console}), run = s => vm.runInContext(s, c);
    run('globalThis.window=globalThis');
    for (const f of ['catalog.js', 'modules/curves/data/js/index.js', 'modules/curves/curve90.js', 'modules/curves/data/js/' + id + '.js', 'modules/stopping/plat91-data.js', 'modules/stopping/stops91-data.js', 'modules/stopping/stops90-data.js', 'modules/stopping/stop90.js', 'lines/' + id + '.js', 'physical/' + id + '.js']) run(read('runtime/' + f));
    run('var Dp={};class N1{constructor(x,y,z){Object.assign(this,{x,y,z})}sub(p){this.x-=p.x;this.y-=p.y;this.z-=p.z;return this}normalize(){const l=Math.hypot(this.x,this.y,this.z)||1;this.x/=l;this.y/=l;this.z/=l;return this}}');
    run(src.slice(src.indexOf('var Sp={'), src.indexOf('function Tp(')));
    run('const open134Table=' + (src.match(/const open134Table=(\{.*?\});/)?.[1] ?? '{}') + ';' + ['tt', 'Lp', 'Up', 'Tp', 'NC', 'Pp', 'open134'].map(n => fn(src, n)).join('\n'));
    const line = structuredClone(c.window.catalog.find(l => l.id === id)); line.p = c.railPath;
    contexts.set(id, {c, line}); return contexts.get(id);
  }
  return {
    line:id => context(id).line,
    catalog:id => context(id).c.window.catalog,
    /** 蓋一個站間。omit：這一趟不停的是哪幾段的終點，跟網址的 s21skip 一樣 */
    open(id, i, omit = []) {
      const {c, line} = context(id), t = c.Lp(line, i); c.Pp(t, {...c.railPhysical}); c.Up(t, ...t.position(0));
      t.s21 = {passed:omit.includes(i - 1), skip:omit.includes(i)};
      return {trip:t, stop90:c.window.stop90};
    },
  };
}
