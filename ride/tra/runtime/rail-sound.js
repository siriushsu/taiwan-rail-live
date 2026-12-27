// 台鐵車聲：自錄的發車、行駛、進站各一段，依這班車的時刻換段；會車時另放一次列車通過聲。
// 換段規則同地圖跟車。音檔由 scripts/build_tra_sound.py 產，秒數改了要同步改 CLIP。
// 車包原本合成的馬達、煞車與輪軌聲都從 synth 進來，接管後整組拔掉；雨聲、門鈴與報站走別條線，不受影響。
(() => {
  const base = new URL('../../../audio/tra/', document.currentScript.src);
  const CLIP = { run: 48.8, depart: 38.1, arrive: 24.15 };   // 各段秒數
  const XF = 2;            // 換段交疊秒數
  const MAX_RATE = 1.5;    // 倍速再快，發車與進站就對不上畫面，只放行駛聲
  const DUCK = .53;        // 報站時壓低，跟車包其他聲音相同

  // 聖誕老人雪橇沒有馬達與輪軌，只有馴鹿身上的鈴：跑得快鈴就響，停下來就靜。
  // 音檔由 scripts/build_sleigh_sound.mjs 產，內容每 BELL 秒重複一次，從哪一點開始循環都接得起來
  const BELL = 12;
  function sleighBells(context, synth) {
    const out = context.createGain(); let source = null, level = 0;
    synth.disconnect(); out.gain.value = 0; out.connect(window.rideTrainDestination || context.destination);
    fetch(new URL('../sleigh/bells.mp3', base)).then(r => { if (!r.ok) throw Error('雪橇鈴 ' + r.status); return r.arrayBuffer(); })
      .then(b => context.decodeAudioData(b)).then(buffer => {
        source = context.createBufferSource();
        Object.assign(source, { buffer, loop: true, loopStart: .1, loopEnd: .1 + BELL }); source.connect(out); source.start(0, .1);
      }).catch(e => console.warn('[列車視角] 雪橇鈴讀不到', e));
    function set(to, now, slow) { if (Math.abs(to - level) > .01 || !to && level) out.gain.setTargetAtTime(level = to, now, slow); }
    window.addEventListener('pagehide', () => { try { source?.stop(); } catch {} });
    return {
      update(frame, now) {
        const run = Math.min(1, Math.abs(frame.v || 0) / 45);
        set(run > .03 ? .3 + .7 * run : 0, now, .25);
        if (source) source.playbackRate.value = .92 + .12 * run;
      },
      stop(now) { set(0, now, .02); },
      get now() { return source && level ? 'bells' : ''; }
    };
  }

  window.traWheelSound = function (context, synth) {
    if (window.sleighRide) return sleighBells(context, synth);
    const out = context.createGain(), clips = {}, live = new Set();   // live：還沒放完的聲音
    out.connect(context.destination);
    synth.disconnect();
    let cur = null, want = null, bad = false, rest = false, asked = -1, moved = null, gap = null, volume = 1;

    function load(clip) {
      return clips[clip] ??= fetch(new URL(clip + '.mp3', base)).then(r => {
        if (!r.ok) throw Error('車聲 ' + clip + ' ' + r.status);
        return r.arrayBuffer();
      }).then(b => context.decodeAudioData(b));
    }
    // 音檔抓不到就接回合成的聲音
    function fail(e) {
      if (bad) return;
      bad = true; quiet(context.currentTime, .3); synth.connect(out);
      console.warn('[列車視角] 自錄車聲讀不到，改用合成車聲', e);
    }
    for (const clip of ['run', 'depart', 'arrive', 'meet']) load(clip).catch(clip === 'meet' ? () => {} : fail);

    // 兩段直線湊近等功率曲線，交疊中間不會凹一塊
    function ramp(gain, to, now, sec) {
      const from = gain.value;
      gain.cancelScheduledValues(now); gain.setValueAtTime(from, now);
      gain.linearRampToValueAtTime(to ? .707 : from * .707, now + sec / 2);
      gain.linearRampToValueAtTime(to, now + sec);
    }
    function play(clip, buffer, at) {
      const source = context.createBufferSource(), gain = context.createGain(), now = context.currentTime;
      source.buffer = buffer; source.connect(gain); gain.connect(out);
      live.add(source); source.onended = () => { live.delete(source); gain.disconnect(); };
      if (clip === 'run') {   // mp3 前後的編碼空白不進循環：有些引擎解碼時已經去掉，有些留著
        source.loop = true;
        source.loopStart = buffer.duration - CLIP.run > .01 ? 1105 / buffer.sampleRate : 0;
        source.loopEnd = source.loopStart + CLIP.run;
        at += source.loopStart;
      }
      source.start(now, at);
      return { clip, source, gain: gain.gain, zero: now - at };
    }
    // 每一格都會叫到，值變了才排
    function level(to, now, slow) { if (to !== volume) out.gain.setTargetAtTime(volume = to, now, slow); }
    function quiet(now, sec) {
      want = null;
      if (!cur) return;
      ramp(cur.gain, 0, now, sec); cur.source.stop(now + sec + .05); cur = null;
    }

    // 此刻該放哪一段、從第幾秒放。進站段對齊停妥那一刻，通過不停的站不算；停在站上回 null
    function cue(sec, legs, rate) {
      let since = Infinity, left = Infinity;
      for (const { a, b } of legs) {
        if (a.stop) {
          if (sec < a.depSec) return null;
          since = (sec - a.depSec) / rate;
        }
        if (b.stop && sec < b.arrSec) { left = (b.arrSec - sec) / rate; break; }
      }
      if (sec >= legs.at(-1).b.arrSec) return null;
      if (rate > MAX_RATE) return { clip: 'run', at: 0 };
      if (left <= CLIP.arrive) return { clip: 'arrive', at: CLIP.arrive - left };
      // 1.5：留餘裕給交疊，發車段不會在交疊途中放完
      if (since < CLIP.depart - XF - 1.5) return { clip: 'depart', at: since };
      return { clip: 'run', at: 0, since };
    }
    function update(frame, now, reset, position) {
      level(frame.voiceActive ? DUCK : 1, now, frame.voiceActive ? .059 : .29);
      const trip = window.trip23;
      if (bad || rest || !trip?.where) return;
      const rate = trip.feed ? trip.feed.rate : parseFloat(document.getElementById('rate')?.textContent) || 1;
      // 對向車的車頭到窗邊時放一次。隔著隧道牆、看不到的那一班不放
      const other = window.meet90?.bodies?.find(c => c.front === frame.meet), apart = other && (!other.inside(position) || other.rock(position));
      const next = Number.isFinite(frame.meet) && !apart ? frame.dir * (frame.meet - position) : null;
      if (cur && !reset && rate <= MAX_RATE && gap > 0 && next <= 0 && next != null && gap - next < 60) {
        load('meet').then(b => { if (cur) play('meet', b, 0); }).catch(() => {});
      }
      gap = next;
      if (!reset && now - asked < .2) return;
      const w = trip.where(), to = cue(w.sec, trip.legs, rate || 1);
      // 半路停下來等候時，車沒有往前走。剛起步與快停妥那幾秒本來就慢，不算
      const was = moved; moved = { now, at: w.meters };
      asked = now;
      if (!to) { if (cur?.clip !== 'arrive') quiet(now, .8); want = null; return; }
      const crawl = to.clip === 'depart' && to.at < 4 || to.clip === 'arrive' && to.at > CLIP.arrive - 4;
      if (!reset && was && !crawl && w.meters - was.at < .3 * (now - was.now)) return quiet(now, 1);
      const off = to.clip !== 'run' && cur?.clip === to.clip && Math.abs(now - cur.zero - to.at) > 1;
      if (want === to.clip && !off) return;
      const clip = want = to.clip;
      load(clip).then(buffer => {
        if (want !== clip || cur?.clip === clip && !off) return;
        const t = context.currentTime, old = cur, sec = old ? off ? .4 : XF : .5;
        if (old) { ramp(old.gain, 0, t, sec); old.source.stop(t + sec + .05); }
        cur = play(clip, buffer, clip === 'run' ? 0 : Math.max(0, to.at + t - now));
        cur.gain.value = 0; ramp(cur.gain, 1, t, sec);
      }).catch(fail);
    }
    function stop(now) {
      quiet(now, .035); level(0, now, .012);   // 還在淡出的上一段與會車聲也一起收
      moved = gap = null; asked = -1;
    }
    // 這時外層已經把音訊暫停，排好的停止時間走不到；回呼不解掉，瀏覽器會一直留著整頁
    window.addEventListener('pagehide', () => { stop(context.currentTime); for (const source of live) source.onended = null; });
    // ride-sound.js 換上真車聲音後，這幾段解開的四十幾 MB 用不到，先放掉；換回來時再載
    window.traWheelRest = on => { rest = on; if (on) { quiet(context.currentTime, .4); for (const clip in clips) delete clips[clip]; } };
    // 驗收腳本看現在放哪一段
    return { update, stop, get now() { return bad ? 'synth' : cur?.clip || ''; } };
  };
})();

// 避免峰值偏高的站名和車聲相加後超出滿刻度。安靜片段維持原增益。
window.traAnnouncementGain = (() => {
  const gains = new WeakMap();
  return buffer => {
    if (gains.has(buffer)) return gains.get(buffer);
    let peak = 0;
    for (let c=0; c<buffer.numberOfChannels; c++) {
      const samples = buffer.getChannelData(c);
      for (let i=0; i<samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    }
    const gain = peak > 0 ? Math.min(.89, .81 / peak) : .89;
    gains.set(buffer, gain);
    return gain;
  };
})();
