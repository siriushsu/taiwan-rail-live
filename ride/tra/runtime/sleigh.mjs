// 雪橇與地圖沿用同一趟次。只在車窗主場景繪製時換乘坐高度，沿用行程與轉頭控制。
import { buildSleigh } from './sleigh-model.mjs';
import * as T from './three.js';
import { lift } from './fleet/over.mjs';

export async function mount() {
  // 手機少一點雪
  const {group, update, seen, aim} = buildSleigh(T, {flakes: matchMedia('(pointer:fine)').matches ? 1800 : 1000});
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
  css.textContent = '#fleetLabel,#scope,#views19 button:not([data-v=front],[data-v=outside]){display:none!important} #sleighScope{min-width:0;white-space:normal;overflow-wrap:anywhere}';
  document.head.append(css);
  const info = document.createElement('span');
  info.id='sleighScope'; info.textContent=note;
  document.getElementById('scope')?.after(info);
  const label = document.getElementById('l90title');
  if (label) label.textContent=title(window.trip23.destination);
  const saved = new T.Quaternion(), core = window.core90;
  let prev=null, seconds=0, rest=0, at=null;
  group.name='sleighTeam';
  // 走完全程、停在終點。外層照班表時刻停，可能比這一段走完早零點幾秒
  const ended = () => !core.playing && !core.changing && !window.trip23.next && core.t>core.trip?.duration-1;
  // 雪橇擺在這一格的位置。t、st 要用鏡頭這一格拿到的，window.ride.state 是畫完才換的上一格，照它擺會落後鏡頭、忽遠忽近
  function place(t, st) {
    at=t.style.crossSection(st.s);
    const yaw=t.angle(st.s);
    // 同一股有車就飛起來越過去，車頭跟著坡度微微抬起、放下
    // 換到下一個站間的那一格，鄰車還是照前一段的里程，先維持剛才的高度
    const near=window.meet90, pace=t.clock(st.t).v/3.6, inside=r=>t.kind(r)===2, up=s=>lift(near.bodies,s,pace,inside);
    if (near?.trip===t) { view.fly=up(st.s); view.tilt=Math.max(-.12,Math.min(.12,(up(st.s+6)-view.fly)/6)); }
    group.position.set(at.x,at.y+view.fly,at.z);
    group.rotation.set(Math.atan2(t.at(st.s+6).y-at.y,6)+view.tilt,yaw,0,'YXZ');
    // 同一畫格重繪和暫停時不推進步態，跳站則從新位置起跑。到站後腳步一秒內停下
    const now=st.t, speed=Math.abs(st.v || 0)/3.6*Math.max(0,1-rest);
    if (Number.isFinite(now) && prev!=null && now>prev && now-prev<.5) seconds+=now-prev;
    prev=now;
    // k＝頭上有多開闊，進隧道就沒有雪。沿線在下雨時，這裡下大一點的雪
    const env=window.RideEnv?.state;
    update(seconds,view.fly>.5 ? Math.max(speed,4) : speed,{open:env?.k ?? 1, heavy:env?.wx?.rain>.02 ? 1 : .7, fly:view.fly});
  }
  const view = window.sleighRideView = {ready:true,title,status,distance,frames:0,fly:0,tilt:0,render(renderer, draw, scene, camera) {
    if (!at) return draw.call(renderer,scene,camera);
    if (group.parent!==scene) scene.add(group);
    view.frames++;
    if (window.RideOutside?.on) return draw.call(renderer,scene,camera); // 車外：鏡頭由 outside.js 決定
    const y=camera.position.y, fov=camera.fov;
    saved.copy(camera.quaternion);
    camera.position.y=at.y+2.72+view.fly;
    camera.rotation.x+=view.tilt-.085;
    camera.fov=camera.aspect<1 ? 70 : 61;
    camera.updateProjectionMatrix();
    try { return draw.call(renderer,scene,camera); }
    finally {
      camera.position.y=y;
      camera.quaternion.copy(saved);
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
  }};
  // 給車外視角（modules/outside）用的本車：位置每格已經擺好，這裡只管看得到哪些、雪繞著鏡頭下、車頭燈往哪照
  const beam={p:[0,0,0],d:[0,-.035,0]}, eye=new T.Vector3(), ahead=new T.Vector3();
  view.own={
    lift:()=>view.fly,
    place() { if (!view.outside) seen(view.outside=true); },
    draw(cam) { group.updateMatrixWorld(); cam.getWorldDirection(ahead); group.worldToLocal(eye.copy(cam.position).addScaledVector(ahead,12)); eye.y+=2; aim(eye); },
    lamp() { const a=group.rotation.y, x=-Math.sin(a), z=-Math.cos(a), p=group.position; beam.p=[p.x+x*2.4,p.y+1.7,p.z+z*2.4]; beam.d=[x,-.035,z]; return beam; },
    leave() { if (view.outside) seen(view.outside=false); }, dispose() { this.leave(); }
  };
  const orient=window.trip23.orient;
  window.trip23.orient=Object.assign((cam,n,st) => { place(n,st); orient(cam,n,st); },{outside:orient.outside});
  // 到終點後行車停了，畫面不再重畫，雪會定在半空中。停在終點時自己接著畫
  let last=0;
  (function idle(now) {
    const dt=Math.min(.1,(now-last)/1000||0); last=now;
    if (!ended()) rest=0;
    else if (!document.hidden && !window.frameElement?.inert) { rest+=dt; seconds+=dt; window.ride.paint23(); }
    requestAnimationFrame(idle);
  })();
  window.trip23.refresh?.();
  window.ride.paint23?.();
}
