// 林鐵的山坡。地形圖磚沿軌壓平了左右各約 45 公尺，兩側都比路基低，軌道像架在長堤上，平交道的路也跟著掉下去。
// land：每塊地形讀進來時，把壓平的格子換回原本的山坡（hill-data.js，由 scripts/build_ride_hills.mjs 產生）。
// fit：軌道兩側補 2 公尺細格，讓上坡側的山貼著軌道、下坡側從路肩往下落；20 公尺一格做不到這件事。
//      軌道附近的路照 hillRoads 算好的高度修出平的路基，兩側填土或切坡接回山坡；跨過軌道的路才不會懸在半空。
// 細格放在車包原有的 fine／lookup 接點，路、樹、房子、人問到的都是同一個地面。
// 車包由 scripts/patch_ride_hills.mjs 接上這兩個函式。?hill=0 可以整個關掉。
(() => {
  if (window.hill90 || new URLSearchParams(location.search).get('hill') === '0') return;
  const DATA = window.hillData || {}, stats = {tiles: 0, skipped: 0, cells: 0, ms: 0};
  // BED：路基面在軌面下多少；FLAT、EDGE：切坡與路肩從離軌中心幾公尺開始；CUT、FILL：每公尺升降多少；INNER、OUTER：細格往外淡回 20 公尺地形的範圍
  const BED = .72, FLAT = 4.2, EDGE = 3.2, CUT = 1.2, FILL = .75, INNER = 19, OUTER = 28, BLOCK = 65536;
  const ease = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  // 跟車包同一種三角形內插，不走細格
  const plain = (h, u, v) => { const a = Math.min(63, u | 0), b = Math.min(63, v | 0), k = a + b * 65, s = u - a, t = v - b; return s + t <= 1 ? h[k] * (1 - s - t) + h[k + 1] * s + h[k + 65] * t : h[k + 66] * (s + t - 1) + h[k + 65] * (1 - s) + h[k + 1] * (1 - t); };

  function land(tile) {
    const code = DATA[tile.id], high = tile.data[0];
    if (!code) return;
    const row = Uint8Array.from(atob(code), c => c.charCodeAt(0)), list = [];
    let sum = 0;
    for (let i = 3, k = 0; i < row.length; i += 3) {
      const change = row[i + 1] << 24 >> 16 | row[i + 2];
      k += row[i];
      if (change) { list.push([k, change * .1]); sum = sum * 31 + Math.round(high[k] * 10) & 0xffffff; }
    }
    if (sum !== (row[0] << 16 | row[1] << 8 | row[2])) return void stats.skipped++; // 圖磚換版了，不改
    for (const [k, change] of list) high[k] += change;
    const gone = window.hillGone?.[tile.id]; // 地面接回來之後會憑空冒出來的短橋
    if (gone) tile.data[3] = tile.data[3].filter((_, k) => !gone.includes(k));
    stats.tiles++;
  }

  // 軌道附近的路，照這塊地形的格子分好。每一小段：起點東、北、高，到終點差多少，半寬（多出一格，路邊才不會跟著格子起伏），兩端修到幾成
  const ways = new Map();
  function road(id) {
    if (ways.has(id)) return ways.get(id);
    const code = window.hillRoads?.[id], out = new Map();
    ways.set(id, out);
    if (!code) return out;
    const b = Uint8Array.from(atob(code), c => c.charCodeAt(0)), d = new DataView(b.buffer), base = d.getUint16(0, true);
    for (let i = 2; i < b.length; i += 20) {
      const [x, y, z, X, Y, Z, w, far, k0, k1] = Array.from({length: 10}, (_, k) => k === 2 || k === 5 ? d.getUint16(i + k * 2, true) / 100 : d.getInt16(i + k * 2, true) / 10), reach = far + 10, part = [x, y, z + base, X - x, Y - y, Z - z, w + 3, k0 / 10, (k1 - k0) / 10, reach];
      for (let a = Math.max(0, Math.floor((Math.min(x, X) - reach) / 20)); a <= Math.min(63, (Math.max(x, X) + reach) / 20); a++) for (let c = Math.max(0, Math.floor((Math.min(y, Y) - reach) / 20)); c <= Math.min(63, (Math.max(y, Y) + reach) / 20); c++) { const k = a + c * 65; out.get(k)?.push(part) ?? out.set(k, [part]); }
    }
    return out;
  }
  const beside = (p, x, y) => { const f = Math.max(0, Math.min(1, ((x - p[0]) * p[3] + (y - p[1]) * p[4]) / (p[3] * p[3] + p[4] * p[4] || 1))); return [Math.hypot(x - p[0] - p[3] * f, y - p[1] - p[4] * f), p[2] + p[5] * f, p[7] + p[8] * f]; };
  // 街道問：這個平交道的路基修過了嗎
  const graded = (E, N) => { const e = Math.floor(E / 1280), n = Math.floor(N / 1280), x = E - e * 1280, y = N - n * 1280; return !!road(`E${e}_N${n}`).get((x / 20 | 0) + (y / 20 | 0) * 65)?.some(p => p[7] === 1 && beside(p, x, y)[0] < 2.5); };

  // 這一段看得到的平面與橋上股道（本線與旁邊的股道），照 20 公尺格分好
  let last, rails;
  function lay(rows, style) {
    if (last === rows) return rails;
    last = rows; rails = new Map();
    const add = (x, z, y, X, Z, Y, bridge, own) => {
      const part = [x, z, y, X - x, Z - z, Y - y, bridge, own];
      for (let a = Math.floor((Math.min(x, X) - 32) / 20); a <= (Math.max(x, X) + 32) / 20; a++) for (let b = Math.floor((Math.min(z, Z) - 32) / 20); b <= (Math.max(z, Z) + 32) / 20; b++) { const k = a + b * BLOCK; rails.get(k)?.push(part) ?? rails.set(k, [part]); }
    };
    let beside = new Map();
    for (let i = 1; i < rows.length; i++) {
      const [x, z, y, kind, s] = rows[i - 1], [X, Z, Y, , S] = rows[i];
      if (y == null || Y == null) { beside = new Map(); continue; }
      if (kind !== 2) add(x, z, y, X, Z, Y, kind === 1, true);
      const l = Math.hypot(X - x, Z - z) || 1, n = Math.ceil(l / 6), way = {cs: (z - Z) / l, sn: (x - X) / l, y};
      for (let u = i === 1 ? 0 : 1; style?.neighbors && u <= n; u++) {
        const now = new Map();
        for (const q of style.neighbors(s + (S - s) * u / n, way)) {
          const p = beside.get(q.path);
          now.set(q.path, q);
          if (p && q.type.kind !== 2 && Math.hypot(q.x - p.x, q.z - p.z) < 14) add(p.x, p.z, p.y, q.x, q.z, q.y, q.type.kind === 1, false);
        }
        beside = now;
      }
    }
    // 站內側線不在本車的鄰車路徑表裡。和車包共用實際畫出的斷面及軌面高，
    // 讓切坡也包住最外股。短站場之外仍由原本的地形與列車路徑決定。
    // 站外圖磚也可能在本車的路基載入前先建立，標出側線左右地形需要的格子。
    const yards = rails.yards = new Set();
    // 三角線返回河岸時與正線接近垂直。取實際站場的世界座標細分格位。
    const paths = (style?.forestYards || []).map(o => o.path);
    // 折返站外的軌端可能超過車包路基取樣範圍，連同最後一個非整數斷面一起修坡。
    for (const [platform, sign] of [[style?.from, -1], [style?.to, 1]]) {
      const n = {374:77.367, 375:95.215, 377:44, 378:115.309}[platform?.spec?.code];
      if (!n || !style.crossSection) continue;
      const path = [];
      for (let m = 0; m < n; m += 2) path.push(style.crossSection(platform.s + sign * m));
      path.push(style.crossSection(platform.s + sign * n));
      paths.push(path);
    }
    for (const path of paths) {
      for(let i=1;i<path.length;i++){
        const a=path[i-1], b=path[i];
        add(a.x,a.z,a.y,b.x,b.z,b.y,false,true);
        for(let x=Math.floor((a.x-30)/20);x<=(a.x+30)/20;x++)
          for(let z=Math.floor((a.z-30)/20);z<=(a.z+30)/20;z++)yards.add(x+z*BLOCK);
      }
    }
    for (const [way, grid] of style?.forestRails || []) {
      let prev;
      for (let i = 1; i < grid.length; i++) {
        const [start, left] = grid[i - 1], [end, right] = grid[i];
        for (let s = start + (i === 1 ? 0 : 2); s <= end; s += 2) {
          const q = style.crossSection(s), d = left + (right - left) * (s - start) / (end - start);
          const point = [q.x + q.cs * d, q.z - q.sn * d, q.y];
          // 樟腦寮 1216098260 是短側線。同里程的本線 1216098259 已在橋上。
          if (prev && (q.kind === 0 || way === 1216098260)) {
            add(...prev, ...point, false, true);
            for (let a = Math.floor((point[0] - 30) / 20); a <= (point[0] + 30) / 20; a++)
              for (let b = Math.floor((point[1] - 30) / 20); b <= (point[1] + 30) / 20; b++) yards.add(a + b * BLOCK);
          }
          prev = point;
        }
      }
    }
    return rails;
  }

  // tile：車包的一塊地形；rows：本線取樣點 [x, z, 軌面高, 種類, 里程]；east、north：畫面原點；bed：車包壓到軌面下的格；cuts：有隧道穿過、會被挖洞的格
  function fit(tile, rows, east, north, style, bed, cuts) {
    const t0 = performance.now(), high = tile.data[0], raw = tile.uncut, I = tile.east / 20, J = tile.north / 20, was = high.fine, look = high.lookup, lanes = road(tile.id);
    const held = (a, b) => cuts.has(I + a + (J + b) * BLOCK) || was?.has(a + b * 65), low = (a, b) => bed.has(I + a + (J + b) * BLOCK);
    const n = style?.low ? 5 : 10, step = 20 / n, cells = new Map(), parts = lay(rows, style);
    for (let b = 0; b < 64; b++) for (let a = 0; a < 64; a++) {
      const lane = lanes.get(a + b * 65);
      const i = Math.floor((tile.east - east) / 20) + a, j = Math.floor((north - tile.north) / 20) - b;
      const key = i + j * BLOCK, ys = parts.yards;
      const yard = ys.size && (ys.has(key) || ys.has(key + 1) || ys.has(key - BLOCK) || ys.has(key + 1 - BLOCK));
      if (!lane && !yard && !(low(a, b) || low(a + 1, b) || low(a, b + 1) || low(a + 1, b + 1)) || held(a, b)) continue;
      const near = [], x0 = tile.east + a * 20 - east, z0 = north - tile.north - b * 20, seen = new Set();
      for (const x of [x0 + .1, x0 + 19.9]) for (const z of [z0 - .1, z0 - 19.9]) for (const p of parts.get(Math.floor(x / 20) + Math.floor(z / 20) * BLOCK) || []) if (!seen.has(p)) { seen.add(p); near.push(p); }
      if (!near.length && !lane) continue;
      const stop = []; // 這一格附近照車包原樣的格
      for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) if (held(a + p, b + q)) stop.push([p * 20, q * 20]);
      const cell = [];
      for (let q = 0; q <= n; q++) for (let p = 0; p <= n; p++) {
        const u = a + p / n, v = b + q / n, x = x0 + p * step, z = z0 - q * step, hill = plain(raw, u, v);
        let top = 1e9, foot = -1e9, best = 1e9, own = 1e9, at = 0, over = false;
        for (const [X, Z, Y, dx, dz, dy, bridge, mine] of near) {
          const f = Math.max(0, Math.min(1, ((x - X) * dx + (z - Z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - X - dx * f, z - Z - dz * f), y = Y + dy * f - BED;
          if (d >= 32) continue; // 同上：lay 只保證 32 公尺內的軌道每一格都看得到
          if (mine && d < own) own = d;
          if (d < best) { best = d; at = y; over = bridge; }
          top = Math.min(top, y + CUT * Math.max(0, d - FLAT));
          if (!bridge) foot = Math.max(foot, y - FILL * Math.max(0, d - EDGE));
        }
        let h = near.length ? Math.max(foot, Math.min(hill, Math.max(top, at))) : hill;
        if (best < FLAT - .4) h = over ? Math.min(h, at) : best < EDGE ? at : h;
        h = hill + (h - hill) * (1 - ease((own - INNER) / (OUTER - INNER)));
        if (lane && best > 2.4 && !(over && best < FLAT)) {
          let fill = 0, cut = 0, side = 1e9, level = 0, much = 0;
          for (const p of lane) {
            const [d, y, k] = beside(p, u * 20, v * 20), off = Math.max(0, d - p[6]), fade = 1 - ease((d - p[9] + 12) / 12);
            if (d >= p[9]) continue; // 只看這一點離路多遠，相鄰兩格才會算出同一個高度
            fill = Math.max(fill, (y - FILL * off - h) * fade); cut = Math.max(cut, (h - y - CUT * off) * fade);
            if (d - p[6] < side) { side = d - p[6]; level = y; much = k; }
          }
          h += (side < 0 ? level - h : fill || -cut) * much;
          if (best < 1e8) h = Math.min(h, at + BED - .05 + 2.2 * Math.max(0, best - EDGE)); // 不壓到鐵軌
        }
        let free = 1;
        for (const [e, g] of stop) free = Math.min(free, ease(Math.hypot(Math.max(0, e - p * step, p * step - e - 20), Math.max(0, g - q * step, q * step - g - 20)) / 16));
        if (free < 1) { const base = plain(high, u, v); h = base + (h - base) * free; }
        cell.push(h);
      }
      cells.set(a + b * 65, cell);
    }
    if (!cells.size) return;
    high.fine = was ? new Map([...was, ...cells]) : cells;
    high.lookup = (x, y) => {
      const u = Math.max(0, Math.min(63.99999, x / 20)), v = Math.max(0, Math.min(63.99999, y / 20)), cell = cells.get((u | 0) + (v | 0) * 65);
      if (!cell) return look ? look(x, y) : plain(high, u, v);
      const p = u % 1 * n, q = v % 1 * n, k = (p | 0) + (q | 0) * (n + 1), s = p % 1, t = q % 1;
      return s + t <= 1 ? cell[k] * (1 - s - t) + cell[k + 1] * s + cell[k + n + 1] * t : cell[k + n + 2] * (s + t - 1) + cell[k + n + 1] * (1 - s) + cell[k + 1] * (1 - t);
    };
    stats.cells += cells.size;
    stats.ms += performance.now() - t0;
  }
  // 街道問：這條路過軌道的地方是不是官方平交道
  const crossing = (E, N) => !!window.hillGates?.some(([x, y]) => Math.abs(x - E) < 6 && Math.abs(y - N) < 6);
  window.hill90 = {land, fit, graded, crossing, stats};
})();
