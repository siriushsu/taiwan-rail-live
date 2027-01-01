import * as T from "../../../three.js";
import * as S from "../../../fleet/service.mjs";
import { facing, REACH } from "../facing.mjs";
import { doorsOf } from "../doors.mjs";
import { formationFor, assembleFormation } from "../../../fleet/models/formations.js";
import { stockFor, carGeometry } from "../../../fleet/stock90.js";
const BASE = new URL("../../../fleet/", import.meta.url);
const q = new URLSearchParams(location.search);
const DRIVE = q.get("drive") === "1"; // 開列車：停在月台的車會開門
if (q.get("train136") !== "0" && !globalThis.train136) {
  try {
    const [m, { dressed }] = await Promise.all([import("../../../fleet/c137/train136.mjs"), import("../../../../tra/runtime/modules/outside/dressed.mjs")]);
    globalThis.train136 = dressed(m);
  } catch (e) {
    console.warn("A9 載入正式車身失敗，改用內建車模", e);
  }
}
const state = globalThis.meet90 || (globalThis.meet90 = {});
const json = async (u) => {
  const r = await fetch(new URL(u, BASE));
  if (!r.ok) throw Error("A9 載入失敗 " + u + " " + r.status);
  return r.json();
};
let manifestP = null;
const geoCache = /* @__PURE__ */ new Map();
async function meshGeometry(id, Lt, sy, groundZ) {
  const key = id + "|" + Lt.toFixed(3) + "|" + sy.toFixed(4);
  if (geoCache.has(key)) {
    const e2 = geoCache.get(key);
    geoCache.delete(key);
    geoCache.set(key, e2);
    return e2;
  }
  const man = await manifestP, meta = man.meshes[id];
  const r = await fetch(new URL("models/" + meta.file, BASE));
  if (!r.ok) throw Error("車模 " + id + " " + r.status);
  const buf = await r.arrayBuffer();
  if (buf.byteLength !== meta.byteLength) throw Error("車模長度不符 " + id);
  const f = new Float32Array(buf), n = f.length / 10;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), win = new Float32Array(n);
  const x0 = meta.min[0], Lm = meta.max[0] - x0, H = meta.max[2] - groundZ, k = sy;
  let E = 0.14 * Lm;
  if (Lt - 2 * E * k <= 0) E = 0;
  const mid = E ? (Lt - 2 * E * k) / (Lm - 2 * E) : Lt / Lm;
  const mapX = (u) => E && u < E ? u * k : E && u > Lm - E ? Lt - (Lm - u) * k : E * k + (u - E) * mid;
  const bog = new Uint8Array(n / 3), acc = [[0, 0], [0, 0]];
  for (let t = 0; t < n / 3; t++) {
    let lo = true, mn = 1e9, mx = -1e9, cx = 0;
    for (let j = 0; j < 3; j++) {
      const o = (t * 3 + j) * 10;
      if (f[o + 2] - groundZ > 0.27 * H) lo = false;
      const u = f[o] - x0;
      mn = Math.min(mn, u);
      mx = Math.max(mx, u);
      cx += u / 3;
    }
    if (!lo || mx - mn > 0.2 * Lm || cx < 0.08 * Lm || cx > 0.92 * Lm) continue;
    const side = cx < Lm / 2 ? 0 : 1;
    bog[t] = side + 1;
    acc[side][0] += cx;
    acc[side][1]++;
  }
  const bc = acc.map((a) => a[1] ? a[0] / a[1] : null), bt = [0.155 * Lt, Lt - 0.155 * Lt];
  const srgb = (v) => Math.pow(v, 2.2);
  let lampZ = -1e9, signZ = -1e9;
  for (let i = 0; i < n; i++) {
    const o = i * 10, u = f[o] - x0, b = bog[i / 3 | 0];
    let z, yk = k, nzk = E && u >= E && u <= Lm - E ? mid : k;
    if (b && bc[b - 1] != null) {
      z = bt[b - 1] + (u - bc[b - 1]) * k;
      yk = k * 0.86;
      nzk = k;
    } else z = mapX(u);
    pos[i * 3] = f[o + 1] * yk;
    pos[i * 3 + 1] = (f[o + 2] - groundZ) * k;
    pos[i * 3 + 2] = z - Lt / 2;
    const nx = f[o + 4] / yk, ny = f[o + 5] / k, nz = f[o + 3] / nzk, l = Math.hypot(nx, ny, nz) || 1;
    nor[i * 3] = nx / l;
    nor[i * 3 + 1] = ny / l;
    nor[i * 3 + 2] = nz / l;
    col[i * 3] = srgb(f[o + 6]);
    col[i * 3 + 1] = srgb(f[o + 7]);
    col[i * 3 + 2] = srgb(f[o + 8]);
    const h = (f[o + 2] - groundZ) / H;
    if (h > 0.26 && h < 0.4) lampZ = Math.max(lampZ, pos[i * 3 + 2]);
    if (h > 0.66 && h < 0.78) signZ = Math.max(signZ, pos[i * 3 + 2]);
  }
  for (let i = 0; i < n; i += 3) {
    let ok = true;
    for (let j = i; j < i + 3; j++) {
      const o2 = j * 10;
      if (!(f[o2 + 9] > 0.78 && f[o2 + 6] < 0.2 && f[o2 + 7] < 0.35 && f[o2 + 8] < 0.4) && !(f[o2 + 6] > 0.95 && f[o2 + 7] > 0.9 && f[o2 + 8] > 0.7 && f[o2 + 8] < 0.85)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const o = i * 10, ax = f[o + 10] - f[o], ay = f[o + 11] - f[o + 1], az = f[o + 12] - f[o + 2], bx = f[o + 20] - f[o], by = f[o + 21] - f[o + 1], bz = f[o + 22] - f[o + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (Math.abs(ny) < Math.hypot(nx, ny, nz) * 0.75) continue;
    win[i] = win[i + 1] = win[i + 2] = 1;
    for (let j = i; j < i + 3; j++) {
      col[j * 3] = 0.012;
      col[j * 3 + 1] = 0.02;
      col[j * 3 + 2] = 0.026;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.BufferAttribute(nor, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setAttribute("win", new T.BufferAttribute(win, 1));
  g.computeBoundingSphere();
  const e = { g, tris: n / 3, lampZ: lampZ > -1e8 ? lampZ : Lt / 2, signZ: signZ > -1e8 ? signZ : Lt / 2, height: H * k };
  geoCache.set(key, e);
  while (geoCache.size > 8) {
    const [kk, v] = geoCache.entries().next().value;
    v.g.dispose();
    geoCache.delete(kk);
  }
  return e;
}
const night = { value: 0 }, wet = { value: 0 }, shade = { value: 1 }, lit = { value: 0 };
let bodyMat = null;
function material() {
  if (bodyMat) return bodyMat;
  bodyMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  bodyMat.onBeforeCompile = (sh) => {
    sh.uniforms.night90 = night;
    sh.uniforms.wet90 = wet;
    sh.uniforms.shade90 = shade;
    sh.uniforms.lit90 = lit;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float win;varying float vWin90;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWin90=win;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float night90;uniform float wet90;uniform float shade90;uniform float lit90;varying float vWin90;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=(1.-.18*wet90)*shade90;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vWin90*max(night90,lit90)*vec3(1.,.84,.6)*.42;");
  };
  return bodyMat;
}
let boxGeo = null;
const boxMat = new T.MeshLambertMaterial({ color: 12107460 });
function box() {
  if (!boxGeo) {
    boxGeo = new T.BoxGeometry(1, 1, 1);
    boxGeo.translate(0, 0.5, 0);
  }
  return boxGeo;
}
function signTexture(text, express) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#060a0e";
  x.fillRect(0, 0, 256, 64);
  x.fillStyle = express ? "#ff9a3c" : "#ffd36b";
  x.font = '600 34px "PingFang TC","Noto Sans TC",system-ui,sans-serif';
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, 128, 34);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const x = c.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.45, "#fff");
  g.addColorStop(1, "#fff0");
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  dotTex = new T.CanvasTexture(c);
  return dotTex;
}
const lampMat = new T.PointsMaterial({ vertexColors: true, size: 0.34, sizeAttenuation: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
const gangMat = new T.MeshLambertMaterial({ color: 2764337 });
const NAMES = {
  emu3000: "EMU3000",
  temu1000: "TEMU1000 太魯閣",
  temu2000: "TEMU2000 普悠瑪",
  e1000: "E1000 推拉式",
  dr3100: "DR3100",
  e200: "E200＋莒光客車",
  dr1000: "DR1000",
  emu800: "EMU800 代表",
  "700t": "700T",
  dl25: "柴油機車＋阿里山號客車"
};
const KIND = { tra_sched: 1 };
const EXPRESS_PAIRS = /* @__PURE__ */ new Set(["0-2", "2-7", "7-11"]);
function airportExpress(G, t) {
  if (G.group !== "tymc-A") return false;
  for (let k = 1; k < t.st.length; k++) {
    const a = t.st[k - 1][0], b = t.st[k][0];
    if (EXPRESS_PAIRS.has(Math.min(a, b) + "-" + Math.max(a, b))) return true;
  }
  return false;
}
function vehicleFor(G, t) {
  if (G.sys === "metro") {
    const stock = stockFor(String(state.routeId || "").replace(/-[ab]$/, ""), t.color);
    return stock ? { metro: true, spec: { id: "metro", stock, color: t.color } } : {};
  }
  const sys = G.sys === "tra" ? "tra_sched" : G.sys === "thsr" ? "thsr_sched" : "afr_sched";
  const v = { systemId: sys, carName: t.k, trainNo: t.n, branchId: G.group.replace(/^tra-/, "") };
  return { v, spec: formationFor(v, "actual") };
}
let hud = null;
function hudLine() {
  if (hud?.isConnected) return hud;
  if (q.get("hud90") === "0") return null;
  hud = document.createElement("div");
  hud.id = "meet90";
  hud.setAttribute("role", "status");
  const top = document.getElementById("rideTop50");
  hud.style.cssText = "font-size:12px;line-height:1.4;padding:4px 8px;border-radius:6px;border:1.5px solid var(--gold);background:var(--paper);color:var(--ink-strong);font-weight:700;box-shadow:0 1px 0 var(--line);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:fit-content;max-width:100%;min-width:0;pointer-events:none;opacity:0;transition:opacity .35s";
  if (top) {
    hud.style.gridColumn = "1 / -1";
    hud.style.gridRow = "3";
    hud.style.justifySelf = "start";
    top.appendChild(hud);
  } else {
    hud.style.position = "fixed";
    hud.style.zIndex = "2";
    hud.style.left = "var(--pad,16px)";
    hud.style.top = "calc(var(--pad,16px) + 96px)";
    hud.style.maxWidth = "min(310px,44vw)";
    document.body.appendChild(hud);
  }
  return hud;
}
function hudWindow(tr, off) {
  const e = tr.e, vc = Math.max(+e.vRel || 0, 0) / 3.6, len = tr.model.lengthM;
  if (vc > 3) {
    const a = e.T + off / vc;
    return [a - 15, a + len / vc + 3];
  }
  return [e.T - 15, e.T + Math.min(60, (len + off) / Math.max(vc, 0.5)) + 3];
}
const M137 = { krtc: "高捷電聯車", br: "APM 256", yellow: "環狀線電聯車", danhai: "行武者號", caf: "Urbos 3", citadis: "Citadis X05", airport: "1000 型普通車", express: "2000 型直達車", tmrt: "中捷電聯車", c371: "C371", c321: "C321", c341: "C341", c301: "C301", c381: "C381" };
const REP137 = /* @__PURE__ */ new Set(["c321", "c381", "br", "caf"]);
function hudFor(tr, Tn, off = 0) {
  const e = tr.e, [a, b] = hudWindow(tr, off);
  if (!(Tn >= a && Tn <= b)) return null;
  if (tr.model.stock) {
    const r = tr.t.st[0], dep = r ? S.hhmm(r[2] ?? r[1]) : "", org = String(tr.t.o || "").replace(/(?<!車)站$/, ""), m = tr.custom?.meta?.model;
    const body = m ? (M137[m] || m) + (REP137.has(m) ? " 代表" : "") : "通用車身";
    return [`${e.kind}　${dep} ${org}發　往${tr.t.d}　${body}（班表推算）`, `${e.kind}　${dep} 發　往${tr.t.d}　${body}`, `${e.kind}　${dep} 發　往${tr.t.d}`];
  }
  const head = `${e.kind}${e.est ? "（推估）" : ""}　${tr.t.n} 次　往${tr.t.d}`, model = (NAMES[tr.model.id] || tr.model.id) + (tr.model.countBasis === "estimated" ? "（推估）" : "");
  return [`${head}　${tr.t.ty.replace("區間快", "區間快車")}　${model}`, `${head}　${model}`, head];
}
function fitHud(h, list) {
  h.style.maxWidth = "none";
  h.textContent = list[0];
  const r = h.getBoundingClientRect(), t = document.getElementById("tools")?.getBoundingClientRect();
  const right = t && t.width && t.top < r.bottom && t.bottom > r.top ? t.left - 8 : innerWidth - 8;
  h.style.maxWidth = Math.max(120, right - r.left) + "px";
  for (const x of list) {
    h.textContent = x;
    if (h.scrollWidth <= h.clientWidth + 1) break;
  }
  h.title = list[0];
}
export async function prepare(routeId, i) {
  const g = routeId.slice(0, -2);
  manifestP ??= json("models/manifest.json");
  state.G = state.G?.group === g ? state.G : await json("data/" + g + ".json");
  S.alignStations(state.G, routeId, window.catalog);
  const date = q.get("date90") || void 0, time = q.get("time90");
  const sec = time ? time.split(":").reduce((a, x, k) => a + +x * [3600, 60, 1][k], 0) : void 0;
  const train = q.get("train90") || state.train || void 0;
  let pick = S.pickTrain(state.G, routeId, i, { date, sec, train });
  if (!pick && train) pick = S.pickTrain(state.G, routeId, i, { date, sec });
  state.pick = pick;
  if (pick) state.train = pick.t.n;
  return pick;
}
export async function mount90(scene, trip, old) {
  if (q.get("meet90") !== "1" || globalThis.seatTrip?.(trip)) return old;
  const pick = state.pick && state.pick.seg && state.routeId === trip.id && state.i === trip.i ? state.pick : (state.routeId = trip.id, state.i = trip.i, await prepare(trip.id, trip.i));
  if (!pick) {
    console.info("A9：本站間在選定日期查無班次，不排會車");
    return () => null;
  }
  const G = state.G, seg = pick.seg, s0 = G.stations[seg.from].s, s1 = G.stations[seg.to].s;
  if (G.sys === "metro" && q.get("metro90") === "0") return old;
  const list = S.encounters(G, pick, { pad: 25 });
  state.encounters = list;
  const others = [...new Set(list.map((e) => e.train))].map((n) => G.trains.find((t) => t.n === n && S.runsOn(G, t, pick.date)));
  const own = (s) => (s - s0) / (s1 - s0) * trip.length;
  // 環狀線有上下疊軌。直接使用軌床繪製時的兩米切面，不在缺軌處生成平行線。
  const circular = G.group === "mrt-Y";
  const singleSeg = S.singleTrack(G, seg.from, seg.to) === true || G.sys === "afr";
  const root = new T.Group();
  root.name = "A9 班表會車";
  scene.add(root);
  state.root = root;
  const trains = [];
  for (const t of others) {
    if (!t) continue;
    const e = list.find((x) => x.train === t.n);
    const { spec } = vehicleFor(G, t);
    if (!spec) continue;
    const man = await manifestP;
    const express = spec.id === "metro" && airportExpress(G, t);
    const st = express ? { ...spec.stock, lengths: Array(5).fill(spec.stock.lengths[0]), length: 5 * spec.stock.lengths[0] } : spec.stock;
    const assembled = spec.id === "metro" ? { id: express ? "airportexpress" : "metro", reverse: express && t.dir < 0, stock: st, widthM: st.width, lengthM: st.length, countBasis: "timetable", color: spec.color, parts: st.lengths.map((L, k, a) => ({ mesh: null, kind: k === 0 ? "front" : k === a.length - 1 ? "rear" : st.tram && k % 2 ? "articulation" : "car", lengthM: L, bodyLengthM: L, flip: k === a.length - 1 })) } : assembleFormation(spec, man);
    const model = globalThis.train136?.dimensions?.(assembled, G.group) ?? assembled;
    const cars = model.parts.map((p) => ({ p, meta: man.meshes[p.mesh] }));
    trains.push({ t, e, model, cars, built: false, group: null, dir: t.dir * seg.dir });
  }
  const stopCache = /* @__PURE__ */ new Map();
  function stopOff(tr, j, len) {
    const S9 = globalThis.stop90;
    if (!S9 || j == null) return 0;
    const key = tr.t.n + "|" + j;
    if (!stopCache.has(key)) {
      let v = 0;
      try {
        const dirId = tr.t.dir > 0 ? G.routes.a : G.routes.b, k = S9.index(dirId, G.stations[j].name);
        v = k == null || k < 0 ? 0 : +S9.stopFor(dirId, k, len) || 0;
      } catch (e) {
        v = 0;
      }
      ;
      stopCache.set(key, v);
    }
    return stopCache.get(key);
  }
  function stopShift(tr, p, len) {
    if (!globalThis.stop90) return 0;
    let off;
    if (p.dwell) off = stopOff(tr, p.at, len);
    else {
      const a = G.stations[p.from]?.s, b = G.stations[p.to]?.s, u = a === b ? 0 : Math.max(0, Math.min(1, (p.s - a) / (b - a)));
      off = stopOff(tr, p.from, len) * (1 - u) + stopOff(tr, p.to, len) * u;
    }
    return (tr.dir > 0 ? 1 : -1) * off * (trip.length / Math.abs(s1 - s0 || 1));
  }
  async function build(tr) {
    if (tr.built || tr.building) return;
    tr.building = true;
    const g = new T.Group();
    g.name = "A9 " + tr.t.n;
    const maker = q.get("train136") !== "0" && globalThis.train136?.make;
    if (maker) {
      const spec = {
        model: tr.model.id,
        line: G.group,
        name: NAMES[tr.model.id] || tr.model.id,
        trainNo: tr.t.n,
        type: tr.t.ty,
        destination: tr.t.d.replace(/^臺/, "台"),
        reverse: !!tr.model.reverse,
        doors: DRIVE,
        express: /自強|莒光|高鐵/.test(tr.t.ty),
        widthM: tr.model.widthM,
        lengthM: tr.model.lengthM,
        countBasis: tr.model.countBasis,
        cars: tr.cars.map((c) => ({ mesh: c.p.mesh, lengthM: c.p.lengthM, bodyLengthM: c.p.bodyLengthM, flip: !!c.p.flip }))
      };
      try {
        const r = await maker(spec);
        if (r && r.cars?.length === tr.cars.length) {
          tr.custom = r;
          r.size?.(tr.model, tr.cars.map((c) => c.p));
          r.cars.forEach((c) => {
            c.object.matrixAutoUpdate = false;
            g.add(c.object);
          });
          // 車體要到第一次更新位置才掛進場景，下一段路預先準備時就漏了它，換過去那一格才第一次畫。先掛上並藏好，輪到它出場才顯示
          r.update?.();
          g.visible = false;
          root.add(g);
          tr.group = g;
          tr.built = true;
          return;
        }
      } catch (e) {
        console.warn("A9 train136 換模失敗，改用內建車模", e);
      }
    }
    const mat = material();
    const kinds = /* @__PURE__ */ new Map();
    for (const [k, c] of tr.cars.entries()) {
      if (tr.model.stock) {
        const key2 = c.p.kind;
        if (!kinds.has(key2)) kinds.set(key2, { stock: tr.model.stock, kind: key2, Lt: c.p.lengthM, cars: [] });
        kinds.get(key2).cars.push(k);
        continue;
      }
      if (!c.meta) continue;
      const sy = tr.model.widthM / (c.meta.max[1] - c.meta.min[1]);
      const key = c.p.mesh + "|" + c.p.bodyLengthM.toFixed(3);
      if (!kinds.has(key)) kinds.set(key, { mesh: c.p.mesh, Lt: c.p.bodyLengthM, sy, ground: c.p.groundAnchorZ, cars: [] });
      kinds.get(key).cars.push(k);
    }
    tr.inst = [];
    for (const K of kinds.values()) {
      const e = K.stock ? carGeometry(K.stock, K.kind, K.Lt) : await meshGeometry(K.mesh, K.Lt, K.sy, K.ground), { g: geo, tris } = e;
      const m = new T.InstancedMesh(geo, mat, K.cars.length);
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < K.cars.length; i++) m.setColorAt(i, white);
      g.add(m);
      tr.inst.push({ m, cars: K.cars, tris, e });
    }
    lampMat.map ??= dot();
    tr.gang = new T.InstancedMesh(box(), gangMat, Math.max(1, tr.cars.length - 1));
    tr.gang.name = "貫通道";
    tr.gang.frustumCulled = false;
    tr.gang.count = 0;
    g.add(tr.gang);
    const far = new T.InstancedMesh(box(), tr.model.color ? new T.MeshLambertMaterial({ color: new T.Color(tr.model.color).lerp(new T.Color(14212576), 0.55) }) : boxMat, tr.cars.length);
    far.frustumCulled = false;
    far.count = 0;
    for (let i = 0; i < tr.cars.length; i++) far.setColorAt(i, white);
    g.add(far);
    tr.far = far;
    {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(12), 3));
      geo.setAttribute("color", new T.BufferAttribute(new Float32Array([1, 0.96, 0.86, 1, 0.96, 0.86, 1, 0.16, 0.1, 1, 0.16, 0.1]), 3));
      tr.lamps = new T.Points(geo, lampMat);
      tr.lamps.frustumCulled = false;
      g.add(tr.lamps);
    }
    const express = /自強|莒光|高鐵/.test(tr.t.ty);
    tr.signTex = signTexture(tr.t.d.replace(/^臺/, "台"), express);
    tr.sign = new T.Mesh(new T.PlaneGeometry(1.1, 0.28), new T.MeshBasicMaterial({ map: tr.signTex, toneMapped: false }));
    g.add(tr.sign);
    root.add(g);
    tr.group = g;
    tr.built = true;
  }
  const white = new T.Color(1, 1, 1), tint = new T.Color(1, 1, 1);
  const c0 = new T.Vector3(), c1 = new T.Vector3(), fwd = new T.Vector3(), left = new T.Vector3(), up = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(), tmp = new T.Vector3();
  state.noSiding = /* @__PURE__ */ new Set();
  const noSiding = (j) => {
    const n = G.stations[j]?.name;
    if (n) state.noSiding.add(n);
  };
  const LANE_STEP = 2, LANE_A = -1400, lanes = /* @__PURE__ */ new Map();
  const bore139 = /^mrt-/.test(trip.id || "") && trip.style.tunnel === "shield";
  function adjacent(s, side) {
    const c = trip.style.crossSection(s);
    const current = trip.style.at(s);
    for (const n of trip.style.neighbors(s, c) || []) {
      if (n.stackedY && side === -1) return n;
      if (Math.sign(n.delta) !== side || Math.abs(n.delta) < 2.65 || Math.abs(n.delta) > 14) continue;
      if (current.kind !== n.type.kind || current.kind === 2) continue;
      if (current.layer != null && n.type.layer != null && current.layer !== n.type.layer) continue;
      return n;
    }
    return null;
  }
  const railCache = new Map();
  function railPoint(s, side) {
    const key = s + (side === 1 ? 1 : 0);
    if (!railCache.has(key)) railCache.set(key, adjacent(s, side));
    return railCache.get(key);
  }
  function supported(from, to, side) {
    let prev = null;
    for (let s = Math.floor(Math.min(from,to)/2)*2; s <= Math.max(from,to)+2; s+=2) {
      const p = railPoint(s,side);
      if (!p || prev && (prev.path !== p.path || Math.hypot(prev.x-p.x,prev.z-p.z)>7 || Math.abs(prev.y-p.y)>.4)) return false;
      prev=p;
    }
    return true;
  }
  // 有兩股上下交叉（fly）的站間：對向那一股會從頭上或底下換到另一側，來車跟著同一股過去，到換回來為止
  const over = !!trip.physical?.types.some((t) => t.fly);
  function laneRaw(s, side) {
    const c = trip.style.crossSection(s), d = trip.style.crossSection(s + 1);
    fwd.set(d.x - c.x, d.y - c.y, d.z - c.z).normalize();
    left.crossVectors(up, fwd).normalize();
    const list2 = [];
    for (const n of trip.style.neighbors(s, c) || []) {
      const dx = n.x - c.x, dz = n.z - c.z, right = fwd.x * dz - fwd.z * dx > 0 ? 1 : -1, dist = Math.hypot(dx, dz);
      const on = right === side && dist > 2.6;
      if ((on || over && side === -1) && dist < 40) list2.push({ path: n.path, dist, lat: dx * left.x + dz * left.z, dy: n.y - c.y, on, fly: n.type.fly });
    }
    return list2;
  }
  function lane(side) {
    if (lanes.has(side)) return lanes.get(side);
    const n = Math.ceil((trip.length + 400 - LANE_A) / LANE_STEP) + 1, lat = new Float32Array(n), dy = new Float32Array(n), real = new Uint8Array(n), hidden = new Uint8Array(n), path = new Array(n).fill(null);
    const S0 = (k) => LANE_A + k * LANE_STEP, K = (x) => Math.round((x - LANE_A) / LANE_STEP);
    // 換邊的地方橫距本來就變得快，前後 100 m 內同一股不再磨平
    const steep = new Uint8Array(n);
    // 盾構隧道的站間看不到另一孔；其餘照畫出來的鋼軌走，那一側沒有股道的地方不畫：平移出去會開在月台或草地上
    const shut = (k) => bore139 && S0(k) > (trip.style.from.cap || 0) + 6 && S0(k) < trip.length - (trip.style.to.cap || 0) - 6 && trip.kind(S0(k)) === 2;
    const id = (i) => [trip.id, i, side].join("/"), lead = state.lead?.key === id(trip.i) ? state.lead.lat : null;
    // 上下交叉的那一段兩側都看，跟著同一條折線換邊
    let away = null;
    const cells = Array.from({ length: n }, (_, k) => {
      const list2 = laneRaw(S0(k), side).filter((x) => x.on || x.fly || x.path === away);
      away = list2.find((x) => !x.on)?.path ?? null;
      return list2;
    });
    // 島式月台另一側的股道沒有跟月台平行，停妥的車會壓在月台上（忠孝新生）：那一站不走這一股
    for (const e of [trip.style.from, trip.style.to]) if (e.spec?.layout === "island" && e.cap && e.w) {
      const near = (r) => cells.slice(Math.max(0, K(e.s - r)), K(e.s + r) + 1), inside = (x) => { const u = -x.lat * e.side; return Math.min(e.d + e.w, u + 1.45) - Math.max(e.d, u - 1.45) > 1; };
      const cut = new Set(near(e.cap).flat().filter(inside).map((x) => x.path));
      if (cut.size) for (const list2 of near(e.cap + 8)) for (let j = list2.length; j--; ) if (cut.has(list2[j].path)) list2.splice(j, 1);
    }
    const run = facing(cells, { dark: (k) => trip.kind(S0(k)) === 2, pin: lead == null ? null : [K(0), lead] });
    const end = run[K(trip.length)];
    if (end) state.lead = { key: id(trip.i + 1), lat: end.lat };
    for (let k = 0, cross = -Infinity; k < n; k++) {
      const pick2 = run[k];
      if (pick2?.fly) cross = k, steep.fill(1, Math.max(0, k - 50), k + 1);
      else if (k - cross <= 50) steep[k] = 1;
      if (!pick2 || shut(k)) {
        hidden[k] = 1;
        continue;
      }
      lat[k] = pick2.lat;
      dy[k] = pick2.dy;
      real[k] = 1;
      path[k] = pick2.path;
    }
    // 兩條折線之間斷開不到 30 m、橫向又接得起來：前後兩端線性補上
    for (let k = 1; k < n; k++) {
      if (real[k] || shut(k) || !real[k - 1]) continue;
      let e = k;
      while (e < n && !real[e] && !shut(e) && e - k < 15) e++;
      if (e < n && real[e] && Math.hypot(lat[e] - lat[k - 1], dy[e] - dy[k - 1]) <= REACH) {
        for (let j = k; j < e; j++) {
          const u = (j - k + 1) / (e - k + 1);
          lat[j] = lat[k - 1] * (1 - u) + lat[e] * u;
          dy[j] = dy[k - 1] * (1 - u) + dy[e] * u;
          real[j] = 1;
          hidden[j] = 0;
        }
      }
      k = e - 1;
    }
    const raw = lat.slice(), rawY = dy.slice();
    for (let k = 0; k + 1 < n; k++) {
      if (hidden[k] || hidden[k + 1]) continue;
      const D = raw[k + 1] - raw[k], DY = rawY[k + 1] - rawY[k];
      if (Math.abs(D) <= 0.15 && Math.abs(DY) <= 0.15 || steep[k] && path[k] && path[k] === path[k + 1]) continue;
      const Lm = Math.min(600, Math.max(60, 43 * Math.abs(D))), h = Math.round(Lm / 2 / LANE_STEP);
      const a = Math.max(0, k - h), b = Math.min(n - 1, k + 1 + h);
      for (let j = a; j <= b; j++) {
        if (hidden[j]) continue;
        const u = (j - a) / Math.max(1, b - a), w = u * u * (3 - 2 * u);
        if (j <= k) {
          lat[j] += D * w;
          dy[j] += DY * w;
        } else {
          lat[j] -= D * (1 - w);
          dy[j] -= DY * (1 - w);
        }
      }
    }
    const L = { lat, dy, real, hidden, n };
    lanes.set(side, L);
    return L;
  }
  function railAt(s, side, out) {
    if (circular) {
      const m = Math.floor(s/2)*2, a = railPoint(m,side), b = railPoint(m+2,side);
      out.real = !!(a && b && a.path === b.path);
      out.hidden = !out.real;
      if (out.real) out.lerpVectors(a,b,(s-m)/2);
      return out;
    }
    const L = lane(side), x = (s - LANE_A) / LANE_STEP, k = Math.max(0, Math.min(L.n - 2, Math.floor(x))), u = Math.max(0, Math.min(1, x - k));
    const c = trip.style.crossSection(s), d = trip.style.crossSection(s + 1);
    fwd.set(d.x - c.x, d.y - c.y, d.z - c.z).normalize();
    left.crossVectors(up, fwd).normalize();
    if (L.hidden[k] || L.hidden[k + 1]) {
      out.real = false;
      out.hidden = true;
      return out;
    }
    const lat = L.lat[k] * (1 - u) + L.lat[k + 1] * u, dy = L.dy[k] * (1 - u) + L.dy[k + 1] * u;
    out.set(c.x + left.x * lat, c.y + dy, c.z + left.z * lat);
    out.real = !!(L.real[k] && L.real[k + 1]);
    out.hidden = false;
    out.lat = lat;
    out.dy = dy;
    return out;
  }
  state.railAt = railAt;
  let budget = { tris: 0, calls: 0 };
  const update = (st) => {
    const t = st.t, Tn = pick.dep + t * (pick.run > 0 && trip.duration > 0 ? pick.run / trip.duration : 1);
    night.value = st.night ? 1 : 0;
    wet.value = Math.min(1, st.rain || 0);
    shade.value = 0.38 + 0.62 * Math.max(0, Math.min(1, st.cover47 ?? 1));
    boxMat.color.setRGB(0.72 * shade.value, 0.75 * shade.value, 0.77 * shade.value);
    lit.value = 0;
    const eye = st.s ?? trip.clock(t).s;
    lit.value = trip.light47 ?? +(trip.kind(eye) === 2); // 進出洞口時跟窗外一起漸變
    const rear = !!st.rear90, back0 = rear ? -1200 : -160, backMid = rear ? -1200 : -120;
    let nose = null, best = Infinity, hudText = null;
    const camOff = Math.max(0, trip.clock(t).s - eye);
    const live = [];
    for (const tr of trains) {
      const p = S.position(G, tr.t, Tn);
      if (!p) {
        if (tr.group) tr.group.visible = false;
        continue;
      }
      const len = tr.model.lengthM, sNose = own(p.s) + stopShift(tr, p, len);
      const back = tr.dir > 0 ? -1 : 1;
      const sTail = sNose + back * len;
      // 交會點和整列所在範圍都要有連續的對向軌道，避免零散車廂或穿越上下層。
      if (circular) {
        const side = tr.dir < 0 ? -1 : 1;
        const center = own(tr.e.s);
        if (!(tr.visibleTrack ??= supported(center-len/2,center+len/2,side)) || !supported(sNose,sTail,side)) {
          if (tr.group) tr.group.visible=false;
          continue;
        }
      }
      const lo = Math.min(sNose, sTail), hi = Math.max(sNose, sTail);
      if (hi < back0 || lo > trip.length + 160 || (rear ? hi < eye - 900 || lo > eye + 420 : hi < eye - 420 || lo > eye + 900)) {
        if (tr.group) tr.group.visible = false;
        continue;
      }
      const d = Math.max(0, lo - eye, eye - hi) + ((rear ? lo > eye + 30 : hi < eye - 30) ? 300 : 0), now = Math.abs(Tn - tr.e.T) < 25 ? 0 : 1;
      live.push({ tr, p, sNose, back, d, key: now * 1e6 + d });
    }
    live.sort((a, b) => a.key - b.key);
    budget = { tris: 0, calls: 0 };
    let detailLeft = 7;
    for (const [k, L] of live.entries()) {
      const tr = L.tr;
      if (k >= 2) {
        if (tr.group) tr.group.visible = false;
        continue;
      }
      if (!tr.built) {
        build(tr);
        continue;
      }
      tr.group.visible = true;
      const side = (tr.dir < 0 ? 1 : -1) * (G.sys === "metro" ? -1 : 1);
      if (tr.custom) {
        const half = tr.model.lengthM / 2 + 7;
        let off = 0;
        for (const [ci, c] of tr.cars.entries()) {
          const len = c.p.lengthM, mid = L.sNose + L.back * (off + len / 2);
          off += len;
          const o = tr.custom.cars[ci].object, pv = 0.35 * len;
          const a = railAt(mid + pv, side, new T.Vector3()), b = railAt(mid - pv, side, new T.Vector3());
          if (singleSeg && !(a.real && b.real) && rear && mid < eye - 5) {
            const c2 = trip.style.crossSection(mid + pv), d2 = trip.style.crossSection(mid - pv);
            a.set(c2.x, c2.y, c2.z);
            b.set(d2.x, d2.y, d2.z);
            a.real = b.real = true;
          }
          if (singleSeg && L.p.dwell && !(a.real && b.real) && mid >= backMid) noSiding(L.p.at);
          if (mid < backMid || mid > trip.length + 200 || a.hidden || b.hidden || singleSeg && !(a.real && b.real)) {
            o.visible = false;
            continue;
          }
          const z = new T.Vector3().subVectors(a, b).normalize().multiplyScalar(L.back > 0 ? -1 : 1);
          if (c.p.flip) z.multiplyScalar(-1);
          const x = new T.Vector3().crossVectors(up, z).normalize(), y = new T.Vector3().crossVectors(z, x);
          o.matrix.makeBasis(x, y, z).setPosition(new T.Vector3().lerpVectors(a, b, 0.5));
          o.matrixWorldNeedsUpdate = true;
          o.visible = true;
          o.userData.rail = [mid, (L.back > 0 ? -1 : 1) * (c.p.flip ? -1 : 1)];
        }
        tr.custom.update?.({ night: night.value, rain: wet.value, tunnel: lit.value, shade: shade.value, eye, halt: [-half, half, trip.length - half, trip.length + half], ...DRIVE && { gate: doorsOf(trip, tr, L.p, Tn, tr.custom.cars, state.gate?.(tr.t)) } });
        if (tr.dir < 0 && !L.p.dwell) {
          const d = Math.abs(L.sNose - eye);
          if (d < best && d < 400) {
            best = d;
            nose = L.sNose;
          }
        }
        continue;
      }
      let offset = 0, detailed = 0, shown = 0;
      tr.inst.forEach((x) => x.m.count = 0);
      tr.far.count = 0;
      tr.gang.count = 0;
      let prevEnd = null;
      const counts = /* @__PURE__ */ new Map();
      for (const [ci, c] of tr.cars.entries()) {
        const len = c.p.lengthM, mid = L.sNose + L.back * (offset + len / 2);
        offset += len;
        const piv = 0.35 * len;
        if (mid < backMid || mid > trip.length + 200) continue;
        const a = railAt(mid + piv, side, new T.Vector3()), b = railAt(mid - piv, side, new T.Vector3());
        if (a.hidden || b.hidden) continue;
        if (singleSeg && !(a.real && b.real) && rear && mid < eye - 5) {
          const c2 = trip.style.crossSection(mid + piv), d2 = trip.style.crossSection(mid - piv);
          a.set(c2.x, c2.y, c2.z);
          b.set(d2.x, d2.y, d2.z);
          a.real = b.real = true;
        }
        if (singleSeg && !(a.real && b.real)) {
          if (L.p.dwell && mid >= backMid) noSiding(L.p.at);
          continue;
        }
        c0.lerpVectors(a, b, 0.5);
        fwd.subVectors(a, b).normalize();
        const z = tmp.copy(fwd).multiplyScalar(L.back > 0 ? -1 : 1);
        if (c.p.flip) z.multiplyScalar(-1);
        const x = new T.Vector3().crossVectors(up, z).normalize(), y = new T.Vector3().crossVectors(z, x);
        m4.makeBasis(x, y, z).setPosition(c0);
        const dist = Math.abs(mid - eye);
        tint.setScalar(trip.kind(mid) === 2 ? 0.3 : 1);
        const inst = tr.inst.find((I) => I.cars.includes(ci));
        const near = inst && (tr.model.stock ? dist < 1500 : dist < 260 && detailed < 5 && detailLeft > 0);
        if (near && prevEnd === ci - 1) {
          const gs = L.sNose + L.back * (offset - len), gp = railAt(gs, side, new T.Vector3());
          if (!gp.hidden) {
            const gm = new T.Matrix4().makeBasis(x, y, z).setPosition(gp).multiply(new T.Matrix4().makeScale(1.25, 2.15, 1.1).setPosition(0, 0.95, 0));
            tr.gang.setMatrixAt(tr.gang.count++, new T.Matrix4().copy(gm));
          }
        }
        if (near) prevEnd = ci;
        if (near) {
          if (!tr.model.stock) detailLeft--;
          const n = counts.get(inst) || 0;
          inst.m.setMatrixAt(n, m4);
          inst.m.setColorAt(n, tint);
          counts.set(inst, n + 1);
          detailed++;
          budget.tris += inst.tris;
        } else {
          const s = new T.Matrix4().makeScale(tr.model.widthM * 0.97, 3.55, len - 0.4);
          tr.far.setColorAt(tr.far.count, tint);
          tr.far.setMatrixAt(tr.far.count++, m4.clone().multiply(s));
          budget.tris += 12;
        }
        shown++;
        if (ci === 0 || ci === tr.cars.length - 1) {
          const lead = ci === 0, ge = inst?.e, lz = ge ? ge.lampZ : len * 0.5, sz = ge ? ge.signZ : len * 0.5, hh = ge ? ge.height : 3.5;
          const end = c0.clone().addScaledVector(z, lz + 0.03);
          const lat = x.clone().multiplyScalar(0.62);
          const arr = tr.lamps.geometry.attributes.position, o = lead ? 0 : 2;
          const h = hh * 0.33;
          arr.setXYZ(o, end.x + lat.x, end.y + h, end.z + lat.z);
          arr.setXYZ(o + 1, end.x - lat.x, end.y + h, end.z - lat.z);
          arr.needsUpdate = true;
          if (lead) {
            tr.sign.position.copy(c0).addScaledVector(z, sz + 0.05).addScaledVector(y, hh * 0.72);
            tr.sign.lookAt(tr.sign.position.clone().add(z));
          }
        }
      }
      for (const [I, n] of counts) {
        I.m.count = n;
        I.m.instanceMatrix.needsUpdate = true;
        I.m.instanceColor.needsUpdate = true;
      }
      tr.far.instanceMatrix.needsUpdate = true;
      tr.far.instanceColor.needsUpdate = true;
      tr.gang.instanceMatrix.needsUpdate = true;
      tr.lamps.visible = shown > 0;
      tr.sign.visible = shown > 0;
      budget.calls += counts.size + (tr.far.count ? 1 : 0) + (tr.gang.count ? 1 : 0) + (shown ? 2 : 0);
      budget.tris += tr.gang.count * 12;
      if (tr.dir < 0 && !L.p.dwell) {
        const d = Math.abs(L.sNose - eye);
        if (d < best && d < 400) {
          best = d;
          nose = L.sNose;
        }
      }
    }
    for (const tr of trains) {
      if (singleSeg && tr.e.station == null) continue;
      const x = hudFor(tr, Tn, camOff);
      if (x) {
        hudText = x;
        break;
      }
    }
    state.budget = budget;
    {
      const h = hudLine();
      if (h) {
        h.style.opacity = hudText ? "1" : "0";
        h.style.display = hudText ? "" : "none";
        const key = hudText ? hudText[0] + "|" + innerWidth + "x" + innerHeight : null;
        if (key && h.dataset.key !== key) {
          h.dataset.key = key;
          fitHud(h, hudText);
        }
      }
    }
    // 給放會車聲的看：耳朵旁邊那條對向軌道。apart 是隔著隧道牆或那裡沒有軌道，聽不到；lat 是隔幾公尺，左邊是正的
    if (nose != null) {
      const ear = eye - (st.view === "salon" ? window.rideDoors?.offset ?? 70.5 : 0), side = G.sys === "metro" ? -1 : 1, c = trip.style.crossSection(ear), beside = railAt(ear, side, tmp);
      state.apart = beside.hidden;
      state.lat = beside.hidden ? 0 : -side * Math.hypot(beside.x - c.x, beside.z - c.z);
    }
    return nose;
  };
  update.plan = { destination: old?.plan?.destination || null, a9: true, train: pick.t.n, encounters: list };
  update.dispose = () => {
    scene.remove(root);
    trains.forEach((tr) => tr.custom?.dispose?.());
    trains.forEach((tr) => {
      tr.signTex?.dispose();
      tr.sign?.geometry.dispose();
      tr.sign?.material.dispose();
      tr.lamps?.geometry.dispose();
    });
  };
  trains.slice(0, 2).forEach(build);
  return update;
}
export function modelId(t) {
  const G = state.G;
  return G ? vehicleFor(G, t).spec?.id : null;
}
export { rideLayer90 } from "../../../fleet/hook90.mjs";
import { rideLayer90 as rideLayer902 } from "../../../fleet/hook90.mjs";
export function resources90(s, base, strict = true) {
  const B = JSON.stringify(base);
  const rules = [
    [/new URL\("plots\/"\+([\w$]+),location\.href\)/g, (m, a) => 'new URL("plots/"+' + a + "," + B + ")"],
    [/(zh_pulcherrima\/"\+[\w$]+\.file),location\.href\)/g, (m, a) => a + "," + B + ")"],
    [/new URL\("fronts\/"\+([\w$.]+)\+"\.dat",location\.href\)/g, (m, a) => 'new URL("fronts/"+' + a + '+".dat",' + B + ")"]
  ];
  for (const [re, f] of rules) {
    let n = 0;
    s = s.replace(re, (...x) => {
      n++;
      return f(...x);
    });
    if (n > 1 || strict && n !== 1) throw Error("資源路徑比對 " + n + " " + re);
  }
  return s;
}
export async function trial(script, line, stop, home) {
  const pick = state.pick || await prepare(line, stop);
  if (pick) {
    const G = state.G, route = window.catalog.find((r2) => r2.id === line);
    const runs = route.stations.map((_, k) => {
      const p = S.pickTrain(G, line, k, { date: pick.date, train: pick.t.n });
      return p ? p.run : null;
    });
    window.catalog = window.catalog.map((r2) => r2.id !== line ? r2 : { ...r2, stations: r2.stations.map((st, k) => runs[k] ? { ...st, duration: runs[k] } : st) });
    state.runs = runs;
  }
  const url = new URL(script.src);
  if (url.origin !== location.origin) throw Error("只可用本機試乘頁");
  const r = await fetch(url);
  if (!r.ok) throw Error("試乘主程式 " + r.status);
  let text = rideLayer902(await r.text(), new URL("meet90.js", BASE).href);
  text = home ? resources90(text, new URL(home, location.href).href, false) : resources90(text, new URL("../../../illuminated/scenery/rural/", location.href).href);
  const src = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
  script.dataset.file = url.href;
  script.src = src;
  script.onload = script.onerror = () => URL.revokeObjectURL(src);
  document.body.appendChild(script);
}
