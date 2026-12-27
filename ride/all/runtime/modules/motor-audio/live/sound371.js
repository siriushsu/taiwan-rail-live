const here = import.meta.url;
const CLIPS = [["sc", 150.9, 41.7], ["gt", 1124, 31.4]];
const LEVEL = 1.07;
const sat = (x) => Math.max(0, Math.min(1, x)), ease = (t) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
const STEP = 0.1;
export async function start(ctx) {
  const report = window.trtc371.audio = { ready: false, on: false, files: 0, bytes: 0, worker: 0, errors: [], frames: 0, peak: 0 };
  const gain = (to, v = 1) => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  };
  const filter = (type, hz, Q, to) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = Q;
    f.connect(to);
    return f;
  };
  const output = gain(ctx.destination, 0), all = gain(output), car = gain(all, LEVEL), outside = filter("lowpass", 8600, 0.47, all);
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 4.97), ctx.sampleRate), pcm = noise.getChannelData(0), sources = [];
  for (let i = 0, s = 12921; i < pcm.length; i++) {
    s = Math.imul(1664525, s) + 1013904223 >>> 0;
    pcm[i] = s / 2147483648 - 1;
  }
  const band = (hz, Q, side, to) => {
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    pan.connect(to);
    const amp = gain(pan, 0), eq = filter("bandpass", hz, Q, amp), b = ctx.createBufferSource();
    b.buffer = noise;
    b.loop = true;
    b.connect(eq);
    b.start(0, (hz * 0.117 + side + 1) % 4.8);
    sources.push(b);
    return (f, v, rise = 0.065) => {
      eq.frequency.setTargetAtTime(f, ctx.currentTime, 0.055);
      amp.gain.setTargetAtTime(v, ctx.currentTime, rise);
    };
  };
  const wetL = band(1615, 0.76, -0.81, all), wetR = band(2088, 0.74, 0.85, all);
  const pass = band(671, 0.64, -0.8, outside), passLow = band(147, 0.82, -0.45, outside), passAir = band(1648, 0.58, -0.86, outside);
  let node, done = false;
  const fail = (e) => {
    report.errors.push(e.message || String(e));
    console.error("北捷 371 型車聲", report.errors.at(-1));
  };
  async function load() {
    await ctx.audioWorklet.addModule(new URL("motor371.js", here).href);
    if (done) return;
    node = new AudioWorkletNode(ctx, "rail-island-trtc371", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    node.onprocessorerror = () => fail(Error("音訊執行緒失敗"));
    node.port.onmessage = ({ data }) => {
      Object.assign(report, data);
      if (data.ready) sent = 0;
    };
    node.connect(car);
    report.worker++;
    await Promise.all(CLIPS.map(async ([name, t0, sec]) => {
      const res = await fetch(new URL("audio/" + name + ".mp3", here));
      if (!res.ok) throw Error("素材未載入 " + name);
      const a = await res.arrayBuffer(), size = a.byteLength, b = await ctx.decodeAudioData(a);
      const late = Math.round(1105 * b.sampleRate / 48e3), skip = b.length - Math.round(sec * b.sampleRate) >= late - 1 ? late : 0;
      const int = (c) => {
        const x = b.getChannelData(Math.min(c, b.numberOfChannels - 1)), y = new Int16Array(x.length - skip);
        for (let i = 0; i < y.length; i++) {
          const v = x[i + skip] * 32767;
          y[i] = v < -32768 ? -32768 : v > 32767 ? 32767 : v;
        }
        return y;
      };
      const l = int(0), r = int(1);
      (report.decoded ||= {})[name] = [b.length, b.sampleRate, skip];
      if (done) return;
      node.port.postMessage({ t0, l, r }, [l.buffer, r.buffer]);
      report.files++;
      report.bytes += size;
    }));
  }
  let last = null, post = -9, sent = 0, clock = null, key = 0, duck, view;
  const next = (D) => {
    const c = window.core90;
    return window.dw90 && c?.through && c.leg + 2 < c.line.stations.length ? D + window.dw90() + 4 : void 0;
  };
  function tick(st, on) {
    const now = ctx.currentTime;
    if (!on) {
      if (report.on) {
        report.on = false;
        node?.port.postMessage({ off: true });
        output.gain.setTargetAtTime(0, now, 0.012);
      }
      last = null;
      post = -9;
      return;
    }
    const { t, D, rate } = st.ride371, fresh = st.clock371 !== clock;
    if (fresh) {
      clock = st.clock371;
      key++;
    }
    const seek = tick.seek371 || !last || last.rate !== rate || !fresh && t < last.t - 1e-3;
    tick.seek371 = false;
    last = { t, rate };
    if (!report.on) {
      output.gain.setTargetAtTime(1, now, 0.024);
      report.on = true;
    }
    if (!seek && !fresh && sent === key && now - post < 0.04) return;
    post = now;
    if (duck !== st.voiceActive) {
      duck = st.voiceActive;
      all.gain.setTargetAtTime(report.duck = duck ? 0.53 : 1, now, duck ? 0.059 : 0.29);
    }
    const salon = st.view === "salon";
    if (view !== st.view) {
      view = st.view;
      outside.frequency.setTargetAtTime(salon ? 4370 : 8600, now, 0.105);
    }
    const gap = Number.isFinite(st.meet) && !window.meet90?.apart ? st.meet - (st.s - (salon ? 70.5 : 0)) : 1e4;
    const swish = ease((66 - gap) / 68) * ease((gap + 184) / 44), nose = Math.exp(-Math.abs(gap) / 9), tail = Math.exp(-Math.abs(gap + 141) / 11), rain = (st.rain || 0) * (1 - (st.cover47 || 0));
    pass(592 + 190 * swish, 0.392 * swish, 0.039);
    passLow(131 + 46 * swish, 0.698 * swish, 0.043);
    passAir(1300 + 452 * nose, 0.24 * (nose + 0.76 * tail), 0.023);
    wetL(1564 + Math.sin(t * 0.843) * 68, 0.112 * rain);
    wetR(2003 + Math.cos(t * 0.491) * 101, 0.081 * rain);
    if (!report.ready) return;
    const m = { key, D, t, at: now, rate, seek: seek && !fresh, dep: next(D) };
    if (sent !== key) {
      m.step = STEP;
      m.prof = Float32Array.from({ length: Math.ceil(D / STEP) + 2 }, (_, i) => clock(Math.min(i * STEP, D)).v / 3.6);
      sent = key;
    }
    node.port.postMessage(m);
  }
  window.addEventListener("pagehide", (ev) => {
    tick(null, false);
    if (ev.persisted) return;
    done = true;
    node?.port.postMessage({ end: true });
    node?.disconnect();
    // 回呼不解、訊息埠不關，瀏覽器會一直留著整頁
    if (node) {
      node.onprocessorerror = node.port.onmessage = null;
      node.port.close();
    }
    report.worker = 0;
    for (const b of sources) {
      b.stop();
      b.disconnect();
    }
  });
  load().catch(fail);
  return tick;
}
