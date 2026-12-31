// 全線乘車共用。沿用各車包的 Grove 圖集、地形、樹種、布點、陰影、
// 視錐剔除與區塊回收。新枝葉直接加入原批次，不另外載入 Three.js。
;
(() => {
  "use strict";
  if (window.__islandTrees) return;
  const q = new URLSearchParams(location.search);
  const stats = {
    enabled: q.get("trees") !== "0",
    active: false,
    patched: 0,
    line: q.get("line"),
    trees: 0,
    cleared: 0,
    near: 0,
    middle: 0,
    far: 0,
    shrubs: 0,
    bushes: 0,
    conifers: 0,
    branches: 0,
    sprays: 0,
    batches: 0,
    triangles: 0,
    shaders: 0,
    error: null
  };
  const start = performance.now();
  const clock = { get value() {
    return (performance.now() - start) * 1e-3;
  } };
  const compact = window.matchMedia?.("(pointer: coarse)").matches;
  const TAU = Math.PI * 2;

  // 逐截收細，樹叉兩端分別接到主幹和葉簇。負 UV 沿用實體草葉的無貼圖材質。
  function wood(g, x, y, z, X, Y, Z, r, R, angle, n, light) {
    const base = g.position.length / 3;
    for (let i = 0; i < n; i++) {
      const a = angle + TAU * i / n, c = Math.cos(a), s = Math.sin(a);
      const j = base + 2 * i, k = base + 2 * ((i + 1) % n);
      const t = light * (0.87 + 0.14 * Math.cos(a * 3) + 0.08 * Math.sin(a));
      g.position.push(x + c * r, y, z + s * r, X + c * R, Y, Z + s * R);
      g.normal.push(c, 0.12, s, c, 0.19, s);
      g.color.push(0.081 * t, 0.059 * t, 0.051 * t, 0.16 * t, 0.114 * t, 0.092 * t);
      g.uv.push(-1, -1, -1, -1);
      g.indices.push(j, j + 1, k, k, j + 1, k + 1);
    }
    stats.branches++;
  }

  // 距離是路線布點時已算好的最近軌距。前進和換站時樹形不追著相機跳級。
  function plant(grove, x, y, z, r, h, d, kind, seed) {
    stats.trees++;
    const shrub = kind === 2, pine = kind === 3, low = grove.low || compact;
    if (shrub) stats.shrubs++;
    if (pine) stats.conifers++;
    const near = d < (low ? 16 : 29);
    const limit = shrub ? (low ? 23 : 39) : (low ? 45 : 78);
    if (!(r > 0.24 && h > 0.6 && d < limit)) {
      stats.far++;
      return false;
    }
    const g = grove.batch(x, z, d);
    if (typeof g?.crown !== "function" || !Array.isArray(g.indices)) {
      stats.error = "找不到植被幾何接點";
      return false;
    }
    if (near) stats.near++;
    else stats.middle++;
    const bits = seed >>> 0, angle = TAU * (Math.imul(bits, 1664525) + 1013904223 >>> 0) / 4294967296;
    const tone = 0.83 + 0.31 * (bits >>> 10 & 255) / 255;
    const warmth = 0.84 + 0.33 * (bits >>> 18 & 255) / 255;
    const c = Math.cos(angle), s = Math.sin(angle);
    const reach = r * (pine ? 0.8 : kind === 1 ? 0.92 : 1);
    if (shrub) {
      // 低矮灌叢由同一個落腳點向外伸展，沒有高幹。
      for (let j = 0; j < 3; j++) {
        const a = angle + 2.4 * j;
        g.crown(x, y - 0.13, z, r * (1.66 - 0.13 * j), h * (1 - 0.105 * j), a, 2, tone * (0.91 - 0.08 * j), warmth, r * (0.21 + 0.06 * j), !!(j & 1));
      }
      stats.sprays += 3;
    } else {
      const trunk = reach * (pine ? 0.044 : 0.053);
      const forkY = y + h * ((pine ? 0.21 : kind === 1 ? 0.34 : 0.24) + 0.075 * (bits % 37) / 37), foot = y - Math.min(0.61, 0.11 * h);
      const lean = 0.049 + 0.082 * (bits >>> 8 & 255) / 255;
      const X = x + reach * c * lean, Z = z + reach * s * lean;
      const lift = kind === 1 ? 0.08 : 0;
      if (near && !low) {
        const hubY = y + 0.112 * h;
        const hx = x - reach * s * 0.035, hz = z + reach * c * 0.035;
        wood(g, x, foot, z, hx, hubY, hz, trunk * 1.61, trunk * 1.06, angle, 5, 0.91);
        wood(g, hx, hubY, hz, X, forkY, Z, trunk * 1.07, trunk * 0.78, angle, 5, 1.06);
      } else {
        // 中距離的葉簇少，側對鏡頭的又會淡掉；幹頂要伸進最上面那簇，不然會看到樹冠跟樹幹分開。
        wood(g, x, foot, z, X, near ? forkY : y + h * (pine ? 0.59 : 0.84), Z, trunk * 1.35, trunk * (near ? 0.74 : pine ? 0.44 : 0.2), angle, near ? 4 : 3, 1);
      }
      // 高海拔的針葉保留原針葉樹梢，側枝由下往上收窄。
      if (pine) {
        for (let j = 0; j < 2; j++) g.crown(x, foot, z, 2 * r, h + 0.08 * r, angle + j * 1.57, 3, tone, warmth, r * 0.03, !!j);
        stats.sprays += 2;
      }
      if (near) {
        wood(g, X, forkY, Z, X + 0.038 * r * c, y + h * (low ? 0.84 : 0.71), Z + 0.038 * r * s, trunk * 0.79, trunk * 0.22, angle, 3, 0.92);
      }
      // 側枝按黃金角繞幹生長，上層葉叢以稍亮的色階透出日光。
      const count = near ? low ? 6 : 8 : pine ? 2 : 5;
      for (let j = 0; j < count; j++) {
        const u = j / (count - 1), noise = (bits >>> j * 3 % 25 & 127) / 127;
        const a = angle + 2.39996 * j + 0.35 * noise, dx = Math.cos(a), dz = Math.sin(a);
        const f = pine ? 0.29 + 0.52 * u : 0.37 + lift + (0.41 - lift) * u + 0.065 * noise;
        const spread = pine ? 0.55 - 0.4 * u : (0.4 + 0.17 * noise) * (1 - u * u);
        const px = X + reach * dx * spread, pz = Z + reach * dz * spread, py = y + h * f;
        const w = reach * (pine ? 0.88 - 0.47 * u : (near ? 0.93 : 1.13) + 0.15 * noise);
        const length = h * (pine ? 0.19 : 0.31 - 0.05 * noise);
        const light = tone * (0.79 + 0.43 * u + 0.22 * noise);
        if (near && j < (low ? 1 : 3)) {
          wood(g, X, forkY + h * (0.058 * j + 0.043 * noise), Z, px, py + 0.064 * h, pz, trunk * 0.51, trunk * 0.14, a, 3, 0.95);
        }
        g.crown(px, py - 0.05 * h, pz, w, length, a + 1.57, 2, light, warmth, reach * 0.114, !!(j & 1));
        stats.sprays++;
        if (near && !low && j % 2 === 0 || !near && !pine && j === 0) {
          g.crown(px, py - 0.04 * h, pz, w * 0.84, length * 0.87, a + 0.39, 2, light * 0.96, warmth, -reach * 0.12, !(j & 1));
          stats.sprays++;
        }
      }
    }
    if (grove.shade) grove.shade.stamp(x, -z, r, h);
    return true;
  }

  // 原植被圖集上四格為樹冠，下方另有草葉。樹梢在原模型座標微動，
  // 限制距離和振幅，根部與風影外的遠樹固定。
  const motion = `
    if(uv.y>.2){
      vec3 riPoint=(modelMatrix*vec4(position,1.)).xyz;
      vec2 riDelta=riPoint.xz-cameraPosition.xz;
      float riDist2=dot(riDelta,riDelta);
      if(riDist2<32400.){
        float riTip=fract((uv.y-.2)*2.5);
        float riWave=sin(dot(riPoint.xz,vec2(.39,.27))-riLeafTime*1.51)
                     +.33*sin(riPoint.z*1.15+riLeafTime*2.03);
        transformed.xz+=vec2(-.052,.027)*riTip*riWave*(1.-smoothstep(4900.,32400.,riDist2));
      }
    }`;

  const materials = new WeakSet();
  function wind(mat) {
    if (!mat || materials.has(mat)) return;
    materials.add(mat);
    if (typeof mat.onBeforeCompile !== "function" || typeof mat.customProgramCacheKey !== "function") {
      stats.error = "找不到植被材質";
      return;
    }
    const compile = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    mat.onBeforeCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      const hook = "isBlade=step(uv.x,-.5);";
      if (!shader.vertexShader.includes(hook)) {
        stats.error = "找不到植被材質的風動接點";
        return;
      }
      shader.uniforms.riLeafTime = clock;
      shader.vertexShader = "uniform float riLeafTime;\n" + shader.vertexShader.replace(hook, hook + motion);
      stats.shaders++;
    };
    mat.customProgramCacheKey = () => key + "|ride-leaves-v1";
    mat.needsUpdate = true;
  }

  // 第一塊地的房屋避讓會交出 Grove。只掛在此路線的類別上，
  // 因此其他區塊、沿軌加植與出隧道後重建的樹也共用同一套方法。
  const installed = new WeakSet();
  // 有官方林相的地方照林相決定針葉或闊葉，其餘維持車包依海拔的比例。
  // 地塊上的樹是地塊座標；沿軌加植沒有地塊，用同一段剛種完的地塊回推的場景原點。
  const tiles = new WeakMap();
  let origin = null;
  function species(grove, x, z, r, h, kind, seed) {
    const tile = tiles.get(grove), east = tile ? tile.east : origin?.[0], north = tile ? tile.north : origin?.[1];
    const share = kind === 2 || east === undefined ? null : globalThis.islandForest?.share(east + x, north - z, null);
    if (share == null) return [r, h, kind];
    const pine = (Math.imul(seed ^ seed >>> 15, 2246822519) >>> 0) / 4294967296 < share;
    // 車包的針葉樹比同一點的闊葉樹窄 0.78 倍、高 1.32 倍，換樹種時照同樣的比例。
    if (pine === (kind === 3)) return [r, h, kind];
    return pine ? [r * 0.78, h * 1.32, 3] : [r / 0.78, h / 1.32, seed & 1];
  }
  // 樹不長進道路與橋面：地塊附來的道路登記成 16 m 索引，每棵樹種下前先量到路緣的距離。
  // 樹幹在路上就不種，樹冠超過路緣就收窄；橋下的樹壓到梁底以下。
  const roads = new Map(), known = new Set();
  // 連續坐很多站時，最早那幾格的登記不留著。
  function forget(id) {
    known.delete(id);
    for (const [key, list] of roads) {
      const rest = list.filter((part) => part[7] !== id);
      if (!rest.length) roads.delete(key);
      else if (rest.length < list.length) roads.set(key, rest);
    }
  }
  function survey(tile) {
    if (!tile?.data?.[3] || known.has(tile.id)) return;
    known.add(tile.id);
    if (known.size > 48) forget(known.values().next().value);
    const ground = tile.data[0]; // 挖過路塹後的地面，台鐵的橋面跟它走
    const height = (x, y) => {
      if (ground.lookup) return ground.lookup(x, y); // 隧道口旁另有細格
      const a = Math.max(0, Math.min(63.99, x / 20)), b = Math.max(0, Math.min(63.99, y / 20)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = i + j * 65;
      return (ground[k] * (1 - u) + ground[k + 1] * u) * (1 - v) + (ground[k + 65] * (1 - u) + ground[k + 66] * u) * v;
    };
    for (const row of [...tile.data[3], ...tile.data[5] || []]) {
      const n = row[0] < 0 ? 3 : 2, half = Math.abs(row[0]) * 0.05, deck = n === 3 && row.some((v, i) => i > 0 && i % 3 === 0 && v >= 12);
      for (let i = 1; i + n < row.length; i += n) {
        const x = row[i] * 0.25, y = row[i + 1] * 0.25, X = row[i + n] * 0.25, Y = row[i + n + 1] * 0.25, pad = half + 5;
        const part = [tile.east + x, tile.north + y, X - x, Y - y, half, deck ? height(x, y) + row[i + 2] * 0.1 : null, deck ? height(X, Y) + row[i + 5] * 0.1 : null, tile.id];
        for (let a = Math.floor((tile.east + Math.min(x, X) - pad) / 16); a <= (tile.east + Math.max(x, X) + pad) / 16; a++)
          for (let b = Math.floor((tile.north + Math.min(y, Y) - pad) / 16); b <= (tile.north + Math.max(y, Y) + pad) / 16; b++) {
            const key = a + b * 65536, list = roads.get(key);
            list ? list.push(part) : roads.set(key, [part]);
          }
      }
    }
  }
  // 一棵樹旁邊常有好幾段路，要不要收窄都跟原本的樹冠比；拿收過的寬度再比會越縮越扁，最後剩一片。
  function fit(E, N, y, r, h, shrub) {
    const full = r;
    for (const [x, n, dx, dy, half, a, b] of roads.get(Math.floor(E / 16) + Math.floor(N / 16) * 65536) || []) {
      const t = Math.max(0, Math.min(1, ((E - x) * dx + (N - n) * dy) / (dx * dx + dy * dy || 1)));
      const edge = Math.hypot(E - x - dx * t, N - n - dy * t) - half;
      if (edge > r + 0.5) continue;
      if (a !== null) {
        const room = a + (b - a) * t - 1.8 - y;
        if (h <= room) continue;
        if (edge > full * 0.55) { r = Math.min(r, edge); continue; }
        if (room < (shrub ? 0.9 : 2.4)) return null;
        r *= Math.max(0.55, room / h);
        h = room;
        continue;
      }
      if (edge < 0.4) return null;
      const reach = edge + (shrub ? 0 : Math.min(0.9, 0.3 * r));
      if (r <= reach) continue;
      if (reach < 0.45 * full) return null;
      h *= 0.5 + 0.5 * reach / r;
      r = reach;
    }
    return [r, h];
  }
  function attach(grove, tile) {
    if (!stats.enabled || !grove) return;
    if (tile) tiles.set(grove, tile), survey(tile);
    const proto = Object.getPrototypeOf(grove);
    if (!proto || installed.has(proto)) return;
    if (!(grove.clumps instanceof Map) || typeof proto.batch !== "function" || typeof proto.plant !== "function" || typeof proto.add !== "function") {
      stats.error = "找不到共用植被批次";
      return;
    }
    const original = proto.plant, add = proto.add;
    proto.plant = function(x, y, z, r, h, d, kind, seed) {
      const own = tiles.get(this), east = own ? own.east : origin?.[0], north = own ? own.north : origin?.[1];
      if (east !== undefined && d < 420) {
        const size = fit(east + x, north - z, y, r, h, kind === 2);
        if (!size) {
          stats.cleared++;
          return;
        }
        [r, h] = size;
      }
      [r, h, kind] = species(this, x, z, r, h, kind, seed);
      if (!plant(this, x, y, z, r, h, d, kind, seed)) {
        return original.call(this, x, y, z, r, h, d, kind, seed);
      }
    };
    proto.add = function(parent) {
      const tile = tiles.get(this);
      if (tile) origin = [tile.east - parent.position.x, tile.north + parent.position.z];
      const first = parent.children.length;
      const result = add.call(this, parent);
      for (let i = first; i < parent.children.length; i++) {
        const mesh = parent.children[i];
        if (mesh.name !== "vegetation") continue;
        stats.batches++;
        stats.triangles += (mesh.geometry?.index?.count || 0) / 3;
        wind(mesh.material);
      }
      return result;
    };
    installed.add(proto);
    stats.patched++;
    stats.active = true;
  }
  // 台鐵、高鐵、林鐵的車包把坡地灌叢與果樹畫成五、六面的實心塊，近看很突兀。
  // 站間資料讀進來時就改列植栽，由上面的枝葉來種；石頭、檳榔與竹子照舊。
  function leafy(cell) {
    if (!cell?.rural129?.length || !Array.isArray(cell.grove)) return cell;
    const rest = [];
    for (const row of cell.rural129) {
      const [x, y, kind, seed] = row, u = seed / 43920;
      if (kind === 2) cell.grove.push([x, y, 2, 0.8 + 1.4 * u, 1.6 + 2.2 * u]);
      else if (kind === 1) cell.grove.push([x, y, 1, 1.4 + 0.8 * u, 2.6 + u]);
      else {
        rest.push(row);
        continue;
      }
      stats.bushes++;
    }
    cell.rural129 = rest;
    return cell;
  }
  if (stats.enabled && /^(tra|thsr|afr|tsc)-/.test(stats.line)) {
    const get = window.fetch;
    window.fetch = async (url, options) => {
      const response = await get(url, options);
      if (typeof url === "string" && /\/plots\/[^/]+\.json$/.test(url)) {
        const json = response.json.bind(response);
        response.json = async () => leafy(await json());
      }
      return response;
    };
  }
  window.__islandTrees = { stats, attach, get active() {
    return stats.active;
  }, enabled: stats.enabled };
})();
