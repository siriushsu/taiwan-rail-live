// 雪橇與地圖沿用同一趟次。只在車窗主場景繪製時換乘坐高度，沿用行程與轉頭控制。
import { buildSleigh } from './sleigh-model.mjs';
import * as T from './three.js';

export async function mount() {
  const {group, update} = await buildSleigh(T);
  const nav = window.views19;
  if (!nav?.select('front')) throw Error('無法開啟雪橇視角');
  const lang = window.parent.document.documentElement.lang.split('-')[0];
  const [name,where,note] = ({
    en:['Santa’s sleigh','to','Sleigh, stations and scenery are illustrative.'],
    ja:['サンタのそり','行き','そり・駅・車窓はイメージです。'],
    ko:['산타의 썰매','행','썰매와 역, 풍경은 실제와 다를 수 있습니다.']
  })[lang] || ['聖誕老人雪橇','往','雪橇、站體與沿途景物'];
  const station = dest => window.parent.stationName?.(dest,'tra_sched') || dest;
  const title = dest => lang==='ja'||lang==='ko' ? name+' · '+station(dest)+where : name+' '+where+' '+station(dest);
  const status = (stop,at,finish) => {
    const labels=({en:['Next','At','Terminus'],ja:['次は','停車中','終点'],ko:['다음 역','정차 중','종착역']})[lang] || ['下一站','停靠','終點'];
    return labels[finish?2:at?1:0]+' '+station(stop);
  };
  const [badge,dwell] = ({en:['Note','Stopped'],ja:['参考','停車中'],ko:['안내','정차 중']})[lang] || ['示意','停站中'];
  const next = window.parent.t('下一站');
  const arrived = window.parent.t('已抵達終點');
  const lead = ({en:next+' · ',ja:next+'まで ',ko:next+'까지 '})[lang] || '距下一站 ';
  const distance = (meters,at,finish) => finish ? arrived : at ? dwell : lead+meters+' m';
  const hint = document.querySelector('#hint b');
  if (hint) hint.textContent=badge;
  const css = document.createElement('style');
  css.textContent = '#views19,#fleetLabel,#scope{display:none!important} #sleighScope{min-width:0;white-space:normal;overflow-wrap:anywhere}';
  document.head.append(css);
  const info = document.createElement('span');
  info.id='sleighScope'; info.textContent=note;
  document.getElementById('scope')?.after(info);
  const label = document.getElementById('l90title');
  if (label) label.textContent=title(window.trip23.destination);
  const saved = new T.Quaternion();
  let prev=null, seconds=0;
  group.name='sleighTeam';
  const view = window.sleighRideView = {ready:true,title,status,distance,frames:0,render(renderer, draw, scene, camera) {
    const ride=window.ride, t=ride?.trip, st=ride?.state;
    if (!t || !st || !Number.isFinite(st.s)) return draw.call(renderer,scene,camera);
    if (group.parent!==scene) scene.add(group);
    const at=t.style.crossSection(st.s);
    const yaw=t.angle(st.s), speed=Math.abs(st.v || 0);
    group.position.set(at.x,at.y,at.z);
    group.rotation.set(Math.atan2(t.at(st.s+6).y-at.y,6),yaw,0,'YXZ');
    // 同一畫格重繪和暫停時不推進步態，跳站則從新位置起跑。
    const now=st.t;
    if (Number.isFinite(now) && prev!=null && now>prev && now-prev<.5) seconds+=now-prev;
    prev=now;
    update(seconds,speed);
    const y=camera.position.y, fov=camera.fov;
    saved.copy(camera.quaternion);
    camera.position.y=at.y+2.72;
    camera.rotation.x-=.085;
    camera.fov=camera.aspect<1 ? 70 : 61;
    camera.updateProjectionMatrix();
    view.frames++;
    try { return draw.call(renderer,scene,camera); }
    finally {
      camera.position.y=y;
      camera.quaternion.copy(saved);
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
  }};
  window.trip23.refresh?.();
  window.ride.paint23?.();
}
