// 列車視角的站名播報：離站念下一個停靠站、到站前再念一次。node scripts/verify_ride_departure_voice.mjs，約 5 秒，不開瀏覽器。
// 把每個車包裡的播報函式抽出來，用假的時鐘和音效跑完整個站間；另外檢查過站不停、跨線時念的是哪一站。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../ride/', import.meta.url), read = rel => readFileSync(new URL(rel, root), 'utf8');
function closing(s, from) {              // 這段程式的字串裡沒有落單的大括號
  let depth = 0;
  for (let i = s.indexOf('{', s.indexOf(')', from)); i < s.length; i++) {
    if (s[i] === '{') depth++; else if (s[i] === '}' && !--depth) return i + 1;
  }
}
function extract(code) {
  const at = code.search(/var [\w$]+=[\w$]+=>[\w$]+\.audioSec\?\?[\w$]+\.sec/), k = code.indexOf('.announce?.find('), fn = code.lastIndexOf('function ', k);
  assert(at > 0 && fn > at);
  return code.slice(at, closing(code, fn)) + `;globalThis.make=${/function ([\w$]+)/.exec(code.slice(fn))[1]}`;
}
const settle = () => new Promise(ok => setImmediate(ok));
const CLIP = 2.6;
/** 跑一個站間，回傳各句開始與結束的秒數。at 是每一格要做的事。 */
async function leg(script, { run = 90, from = -4, to = run + 3, rate = 1, voice = true, stops = true, depart, missing, story = false, at = {} } = {}) {
  let now = 0;
  const live = new Set(), said = [];
  const node = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: {}, connect: x => x, disconnect() {} });
  const ctx = { state: 'running', destination: node(), get currentTime() { return now; }, createGain: node, createOscillator: () => ({ ...node(), start() {}, stop() {} }),
    decodeAudioData: async b => ({ duration: b.sec, name: b.name }),
    createBufferSource() {
      const s = { ...node(), start() { s.end = now + s.buffer.duration; live.add(s); said.push(s.line = [s.buffer.name, +t.toFixed(1)]); }, stop() { live.delete(s); s.line.push('中斷'); } };
      return s;
    } };
  const g = { console, setTimeout, AbortController, Uint8Array, performance: { now: () => now * 1000 }, location: { href: 'http://x/' }, URL,
    traAnnouncementGain: () => 1, rideRoutes: { arrival: {} },
    fetch: async url => { const name = /([^/]+)\.m4a/.exec(url)[1]; return name === missing ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => ({ name, sec: name.startsWith('m-') ? 20 : CLIP, slice: () => ({}) }) }; } };
  g.window = g; g.globalThis = g;
  const book = { announce: stops ? [{ leg: 3, station: '乙', file: 'x/b.m4a', sec: CLIP }] : [], stories: story ? [{ id: 'm-1', leg: 3, seen: 0, s: 1, file: 'm-1.m4a', sec: 20, pages: ['一'], cuts: [0] }] : [] };
  if (depart !== undefined) book.depart = { 3: depart && { leg: 5, file: depart } };
  g.rideVoice50 = { rides: { L: book } };
  vm.runInNewContext(script, g);
  const tick = g.make({ duration: run, id: 'L', i: 3, b: { name: '乙' } }, { enabled: story, voice, seen: new Set() }, { change() {}, jump() {} });
  let t = from, seek = false;
  const dt = .05, busy = [];
  for (; t < to; t += dt * rate) {
    now += dt;
    for (const s of [...live]) if (now >= s.end) { live.delete(s); s.line.push('念完'); s.onended?.(); }
    const act = Object.entries(at).find(([sec]) => t >= +sec && t < +sec + dt * rate)?.[1];
    if (typeof act === 'number') { t = act; seek = true; } else if (act) act(g, tick);
    tick(ctx, { t, rate, seek, muted: false, playing: true }); seek = false;
    if (tick.read().departing) busy.push(t);
    await settle();
    assert(live.size <= 1, '兩句疊在一起');
  }
  return { said, busy, read: tick.read() };
}
const near = (x, a, b, why) => assert(x >= a && x <= b, `${why} ${x}`);

let packs = 0;
for (const dir of ['packs/', 'all/packs/', 'tra/packs/']) await Promise.all(readdirSync(new URL(dir, root)).map(async name => {
  const script = extract(read(dir + name)), why = dir + name.slice(0, 12);
  const both = async (options, label) => {
    const { said } = await leg(script, options), lines = said.filter(x => x[0] === 'b');
    assert(lines.length >= 2 && lines.every(x => x[2] === '念完'), `${why} ${label} ${JSON.stringify(said)}`);
    near(lines[0][1], 2.4, 3.2, why + label + '離站'); near(lines[1][1], (options.run ?? 90) - 12.4, (options.run ?? 90) - 11.4, why + label + '到站');
  };
  await both({}, '一般');
  await both({ run: 47 }, '最短站間');
  await both({ rate: 2 }, '兩倍速');
  // 下一站通過不停：念後面的停靠站，這一段不念到站
  assert.deepEqual((await leg(script, { stops: false, depart: 'x/far.m4a' })).said.map(x => [x[0], x[2]]), [['far', '念完']], why);
  // 從通過站開出：只念到站
  assert.deepEqual((await leg(script, { depart: null })).said.map(x => x[0]).slice(0, 1), ['b'], why);
  near((await leg(script, { depart: null })).said[0][1], 77.6, 78.6, why);
  // 中途上車、關掉語音、抓不到錄音
  near((await leg(script, { from: 40 })).said[0][1], 77.6, 78.6, why);
  assert.equal((await leg(script, { voice: false })).said.length, 0, why);
  const lost = await leg(script, { depart: 'x/far.m4a', missing: 'far' });
  near(lost.said[0][1], 77.6, 78.6, why); assert(lost.busy.at(-1) < 1, why + ' 抓不到錄音時不能一直擋著故事');
  // 往後跳會中斷；跳回發車前會重念
  const back = (await leg(script, { at: { 30: -3 } , to: 20 })).said;
  assert(back.length >= 1 && back[0][1] < 3.2, why);
  // 開場介紹還在念：等它念完
  near((await leg(script, { from: -1, at: { 0: g => { g.rideVoiceBusy = true; }, 8: g => { g.rideVoiceBusy = false; } } })).said[0][1], 7.9, 8.6, why);
  // 單獨試乘時車包自己念故事：離站那句念完才開始
  const tale = (await leg(script, { story: true })).said;
  assert.deepEqual(tale.slice(0, 3).map(x => x[0]), ['b', 'm-1', 'b'], why + JSON.stringify(tale)); assert(tale[1][1] >= tale[0][1] + CLIP - .2 && tale[1][2] === '念完', why + JSON.stringify(tale));
  packs++;
}));
assert.equal(packs, 50);
console.log(packs, '個車包：離站與到站播報通過');
