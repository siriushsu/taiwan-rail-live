// 依車輪行經距離觸發，不以影格或固定秒數循環播放。混入同一個車內濾波和播報降音量通道。
window.traWheelSound = function (context, destination) {
  const rate = context.sampleRate;
  const limit = x => Math.max(0, Math.min(1, x));
  let seed = 3456842;
  const noise = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648) - 1;
  // 將瞬間鋼軌接觸、輪對低鳴和車體餘振預先合成，過接縫時只啟動短音源。
  function strike(variant) {
    const b = context.createBuffer(1, Math.ceil(rate * .26), rate);
    const y = b.getChannelData(0);
    const modes = [[82,.082,.068],[149,.098,.039],[253,.070,.046],[436,.059,.027],
      [692,.066,.022],[958,.039,.025],[1540,.055,.024],[2330,.032,.017],[3290,.015,.016]];
    for (const [hz,volume,decay] of modes) {
      const step = (1 + .021 * noise()) * 2*Math.PI*hz/rate;
      const amp = volume * (1 + .25 * noise());
      const damp = Math.exp(-1 / (rate*decay));
      let strength = amp;
      for (let k=0;k<y.length;k++) {
        y[k] += Math.sin(step*k) * strength;
        strength *= damp;
      }
    }
    let lo=0,hi=0,body=0;
    for (let k=0;k<y.length;k++) {
      const t = k/rate;
      lo += (noise()-lo) * (1-Math.exp(-24500/rate));
      hi += (lo-hi) * (1-Math.exp(-4200/rate));
      body += (hi-body) * (1-Math.exp(-1650/rate));
      y[k] += (lo-hi) * .44 * Math.exp(-t/.013) + (hi-body) * .48 * Math.exp(-t/.035);
      y[k] *= Math.min(1,t*750) * Math.min(1,(.26-t)*45);
    }
    // 鋼輪衝擊後極短的車體回響。
    const lag = Math.round((.012 + .0013*variant)*rate);
    for (let i=y.length-1;i>=lag;i--) y[i]+=y[i-lag]*.21;
    return b;
  }
  const impacts = [0,1,2,3].map(strike);
  const active = new Set();
  const rolling = context.createGain();
  rolling.gain.value = 0;
  rolling.connect(destination);
  // 路面粗糙度以車速取樣，保留粗糙的輪軌摩擦與較輕的扣件振動。
  const bed = context.createBuffer(1, Math.round(rate * 3.6),rate);
  const y = bed.getChannelData(0);
  let low=0,mid=0,high=0;
  for (let k=0;k<y.length;k++) {
    const t=k/rate;
    high += (noise()-high) * (1-Math.exp(-14400/rate));
    mid += (high-mid) * (1-Math.exp(-3550/rate));
    low += (mid-low) * (1-Math.exp(-860/rate));
    const rhythm = 1 + .24*Math.cos(2*Math.PI*30*t) + .11*Math.sin(2*Math.PI*6.67*t);
    y[k] = ((mid-low)*.76+(high-mid)*.155)*rhythm*Math.min(1,t*220,(y.length-1-k)/rate*220);
  }
  let roll = null;
  function start(now) {
    roll = context.createBufferSource();
    roll.buffer = bed;
    roll.loop = true;
    roll.connect(rolling);
    roll.start(now);
  }
  let last = null;
  const axles=[0,2.14,14.7,16.84];
  function hit(index, axle, gain, when) {
    const source=context.createBufferSource(), level=context.createGain();
    source.buffer=impacts[(index*3+axle)&3];
    level.gain.value=gain;
    source.connect(level);
    level.connect(destination);
    const note={source,level};
    active.add(note);
    source.onended=()=>{active.delete(note);level.disconnect();source.disconnect();};
    source.start(when);
  }
  function stop(now) {
    if (!last) return;
    last=null;
    if (roll) { roll.stop(now+.035); roll=null; }
    rolling.gain.setTargetAtTime(0,now,.012);
    for (const {source,level} of active) {
      level.gain.setTargetAtTime(0,now,.005);
      source.stop(now+.025);
    }
    active.clear();
  }
  function update(frame,now,reset,position) {
    const speed = frame.v / 3.6;
    const pace = Math.sqrt(limit(speed/25));
    const inside = frame.view==='salon';
    const tail = !!frame.rear90;
    const tunnel = limit(1 - (frame.cover47 ?? 1));
    const body = (inside ? 1.1 : 1) * (1+tunnel*.14);
    const run = limit(speed/2.8);
    if (reset && last && (now-last.now>.24 || Math.abs(position-last.position)>12)) stop(now);
    if (!roll) start(now);
    roll.playbackRate.setTargetAtTime(Math.max(.24,Math.min(1.75,speed/18)),now,.049);
    rolling.gain.setTargetAtTime(body*run*(.051+.078*pace),now,.035);
    // 用連續兩幀跨過的輪距判定。暫停、跳站、換段及切鏡頭都不補播越過的接縫。
    const older = last;
    last = {position,view:frame.view,tail,now};
    if (reset || !older || older.view!==frame.view || tail!==older.tail || speed<.48) return;
    const delta = position - older.position;
    if (!(delta>0 && delta<5.4 && now-older.now<.24)) return;
    for(let i=0;i<axles.length;i++) {
      const at = position + 7.7 - axles[i];
      const joint = Math.floor(at / 26.4);
      const past = at - joint*26.4;
      if (past >= delta) continue;
      const weight = (.86+.14*Math.cos(1.83*joint)) * (i%2 ? .83 : 1);
      const near = i<2 ? 1 : inside ? .69 : .43;
      const power = (.255+.43*pace) * limit(speed/1.7) * body * weight * near;
      hit(joint,i,power,now+Math.min(.035,now-older.now)*(1-past/delta));
    }
  }
  window.addEventListener('pagehide', () => stop(context.currentTime));
  return {update, stop};
};

// 避免峰值偏高的站名和輪軌聲相加後超出滿刻度。安靜片段維持原增益。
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
