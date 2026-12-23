// 雪橇與地圖沿用同一趟次。只在車窗主場景繪製時換乘坐高度，沿用行程與轉頭控制。
import { buildSleigh } from './sleigh-model.mjs';
import * as T from './three.js';
import { lift } from './fleet/over.mjs';

export async function mount() {
  // 手機少一點雪
  const {group, update} = buildSleigh(T, {flakes: matchMedia('(pointer:fine)').matches ? 1800 : 1000});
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
  const view = window.sleighRideView = {ready:true,title,status,distance,frames:0,fly:0,tilt:0,render(renderer, draw, scene, camera) {
    const ride=window.ride, t=ride?.trip, st=ride?.state;
    if (!t || !st || !Number.isFinite(st.s)) return draw.call(renderer,scene,camera);
    if (group.parent!==scene) scene.add(group);
    const at=t.style.crossSection(st.s);
    const yaw=t.angle(st.s), speed=Math.abs(st.v || 0);
    // 同一股有車就飛起來越過去，車頭跟著坡度微微抬起、放下
    // 換到下一個站間的那一格，鄰車還是照前一段的里程，先維持剛才的高度
    const near=window.meet90, pace=t.clock(st.t).v/3.6, inside=r=>t.kind(r)===2, up=s=>lift(near.bodies,s,pace,inside);
    if (near?.trip===t) { view.fly=up(st.s); view.tilt=view.fly ? Math.max(-.12,Math.min(.12,(up(st.s+6)-view.fly)/6)) : 0; }
    const {fly,tilt}=view;
    group.position.set(at.x,at.y+fly,at.z);
    group.rotation.set(Math.atan2(t.at(st.s+6).y-at.y,6)+tilt,yaw,0,'YXZ');
    // 同一畫格重繪和暫停時不推進步態，跳站則從新位置起跑。
    const now=st.t;
    if (Number.isFinite(now) && prev!=null && now>prev && now-prev<.5) seconds+=now-prev;
    prev=now;
    // k＝頭上有多開闊，進隧道就沒有雪。沿線在下雨時，這裡下大一點的雪
    const env=window.RideEnv?.state;
    update(seconds,fly>.5 ? Math.max(speed,4) : speed,{open:env?.k ?? 1, heavy:env?.wx?.rain>.02 ? 1 : .7});
    const y=camera.position.y, fov=camera.fov;
    saved.copy(camera.quaternion);
    camera.position.y=at.y+2.72+fly;
    camera.rotation.x+=tilt-.085;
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
