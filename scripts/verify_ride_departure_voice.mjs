// 列車視角的站名播報：離站念「下一站，○○」、到站前念「○○站，快到了」（soon/ 底下的錄音）。node scripts/verify_ride_departure_voice.mjs，約 5 秒，不開瀏覽器。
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
async function leg(script, { run = 90, from = -4, to = run + 5, rate = 1, voice = true, stops = true, depart, missing, story = false, at = {} } = {}) {
  let now = 0;
  const live = new Set(), said = [];
  const node = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: {}, connect: x => x, disconnect() {} });
  const ctx = { state: 'running', destination: node(), get currentTime() { return now; }, createGain: node, createOscillator: () => ({ ...node(), start() {}, stop() {} }),
    decodeAudioData: async b => ({ duration: b.sec, name: b.name }),
    createBufferSource() {
      const s = { ...node(), start(when, from = 0) { s.end = now + s.buffer.duration - from; live.add(s); said.push(s.line = [s.buffer.name, +t.toFixed(1)]); }, stop() { live.delete(s); s.line.push('中斷'); } };
      return s;
    } };
  const g = { console, setTimeout, AbortController, Uint8Array, performance: { now: () => now * 1000 }, location: { href: 'http://x/' }, URL,
    traAnnouncementGain: () => 1, rideRoutes: { arrival: { 'x/b.m4a': .9 } },
    fetch: async url => { const name = (url.includes('/announce/zh_pulcherrima/soon/x/') ? 'soon-' : '') + /([^/]+)\.m4a/.exec(url)[1]; return missing?.includes(name) ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => ({ name, sec: name.startsWith('m-') ? 20 : CLIP, slice: () => ({}) }) }; } };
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
    const { said: lines } = await leg(script, options), run = options.run ?? 90;
    // 北捷停妥後會再報一次站名，用的是「下一站，○○」的後半段
    const third = dir === 'packs/' ? ['b'] : [];
    assert(lines.every(x => x[2] === '念完') && lines.map(x => x[0]).join() === ['b', ...options.missing ? ['b'] : ['soon-b'], ...third].join(), `${why} ${label} ${JSON.stringify(lines)}`);
    if (third.length) near(lines[2][1], run + .1, run + .5, why + label + '停妥');
    near(lines[0][1], 2.4, 3.2, why + label + '離站'); near(lines[1][1], run - 12.4, run - 11.4, why + label + '到站');
  };
  await both({}, '一般');
  await both({ run: 47 }, '最短站間');
  await both({ rate: 2 }, '兩倍速');
  await both({ missing: ['soon-b'] }, '新錄音抓不到時念原本那句');
  // 下一站通過不停：念後面的停靠站，這一段不念到站
  assert.deepEqual((await leg(script, { stops: false, depart: 'x/far.m4a' })).said.map(x => [x[0], x[2]]), [['far', '念完']], why);
  // 從通過站開出：只念到站
  assert.deepEqual((await leg(script, { depart: null })).said.map(x => x[0]).slice(0, 1), ['soon-b'], why);
  near((await leg(script, { depart: null })).said[0][1], 77.6, 78.6, why);
  // 中途上車、關掉語音、抓不到錄音
  near((await leg(script, { from: 40 })).said[0][1], 77.6, 78.6, why);
  const quiet = await leg(script, { voice: false });
  assert.equal(quiet.said.length, 0, why); assert.equal(quiet.read.ringCount, 1, why + ' 關掉語音，到站鈴照響（開列車靠這個）');
  const lost = await leg(script, { depart: 'x/far.m4a', missing: ['far'] });
  near(lost.said[0][1], 77.6, 78.6, why); assert(lost.busy.at(-1) < 1, why + ' 抓不到錄音時不能一直擋著故事');
  // 往後跳會中斷；跳回發車前會重念
  const back = (await leg(script, { at: { 30: -3 } , to: 20 })).said;
  assert(back.length >= 1 && back[0][1] < 3.2, why);
  // 開場介紹還在念：等它念完
  near((await leg(script, { from: -1, at: { 0: g => { g.rideVoiceBusy = true; }, 8: g => { g.rideVoiceBusy = false; } } })).said[0][1], 7.9, 8.6, why);
  // 單獨試乘時車包自己念故事：離站那句念完才開始
  const tale = (await leg(script, { story: true })).said;
  assert.deepEqual(tale.slice(0, 3).map(x => x[0]), ['b', 'm-1', 'soon-b'], why + JSON.stringify(tale)); assert(tale[1][1] >= tale[0][1] + CLIP - .2 && tale[1][2] === '念完', why + JSON.stringify(tale));
  packs++;
}));
assert.equal(packs, 50);
// 網址要對到音檔站的新錄音，不能落到各版車包自己的 voice/
for (const dir of ['', 'all/', 'tra/']) {
  const got = [], window = { fetch: async url => { got.push(url); return {}; } }, at = 'https://railisland.tw/ride/view/';
  vm.runInNewContext(read(dir + 'assets.js'), { window, document: { baseURI: at, currentScript: { src: at + 'assets.js' } }, location: new URL(at), URL, URLSearchParams, Request: class {}, Response: class {}, Blob, console,
    HTMLImageElement: class { set src(v) {} get src() { return ''; } }, HTMLMediaElement: class {}, Map, Set });
  await window.fetch(at + 'voice/rail-follow/announce/zh_pulcherrima/soon/tra_sched/taipei.m4a');
  await window.fetch(at + 'voice/rail-follow/announce/zh_pulcherrima/tra_sched/taipei.m4a');
  assert.equal(got[0], 'https://tiles.railisland.tw/rail-follow/announce/zh_pulcherrima/soon/tra_sched/taipei.m4a', dir);
  assert.match(got[1], /^https:\/\/tiles\.railisland\.tw\/street\/1\/.*\/voice\/tra_sched\/taipei\.m4a$/, dir);
  if (dir === 'tra/') for (const prefix of ['', 'soon/']) {
    const key = 'rail-follow/announce/zh_pulcherrima/' + prefix + 'tra_sched/pingzhen.m4a';
    await window.fetch(at + 'voice/' + key);
    assert.equal(got.at(-1), 'https://tiles.railisland.tw/' + key, '平鎮和開列車共用錄音');
  }
}
// 沒有錄音的站（枋野、新馬）不能交給車包。平鎮則要驗兩個方向的離站與到站。
const trip = read('tra/runtime/trip/c15m-ride.mjs'), voice = trip.slice(trip.indexOf(' function voice('), closing(trip, trip.indexOf(' function voice(')));
const makeVoice = new Function('window', 'document', 'entry', 'skip', 'calling', voice + ';return voice');
const silent = [], pingzhen = [];
for (const name of readdirSync(new URL('tra/runtime/book/', root))) {
  const w = {}; w.window = w.globalThis = w; vm.runInNewContext(read('tra/runtime/book/' + name), w);
  for (const [id, book] of Object.entries(w.rideVoice50.rides)) for (const { leg: at, file, station } of book.announce) {
    const got = { rideVoice50: {} };
    const step = { line: id, leg: at, a: { stop: true }, b: { stop: true } };
    const play = makeVoice(got, { getElementById: () => null }, { line: id }, new Set(), () => step.b.stop ? step : { line: id, leg: at + 1 });
    play({ route: { id }, book, step });
    const { announce, depart } = got.rideVoice50.rides[id];
    assert.equal(announce.length, file ? 1 : 0, `${id} 第 ${at} 段`);
    if (!file) silent.push(station);
    if (station === '平鎮') {
      assert.equal(announce[0]?.file, 'tra_sched/pingzhen.m4a', id);
      assert.equal(depart[at]?.file, 'tra_sched/pingzhen.m4a', id);
      step.b.stop = false;
      play({ route: { id }, book, step });
      const through = got.rideVoice50.rides[id];
      assert.equal(through.announce.length, 0, id + ' 通過平鎮不播到站');
      assert.equal(through.depart[at]?.station, id.endsWith('-a') ? '埔心' : '中壢', id + ' 離站報下一個停靠站');
      pingzhen.push(id);
    }
  }
}
assert.deepEqual(pingzhen.sort(), ['tra-west-north-a', 'tra-west-north-b']);
assert.deepEqual(silent.sort(), ['新馬', '新馬', '枋野', '枋野']);
console.log(packs, '個車包：離站與到站播報通過；沒有錄音的', silent.length, '段不念');
