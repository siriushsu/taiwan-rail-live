// 機場捷運行車時間。
// 機場捷運普通車：行駛秒照官方 TDX 站間行駛時間（TrainType 1），跑不到或超過常態 90 公里的 3 段沿用 speed59；
// 停站秒照正式站同一班型（平日普通車最常見班型）的表定發車減試乘到站，至少 8 秒。接在 run90.js 之後、試乘腳本之前。
;(()=>{
 if(new URLSearchParams(location.search).get('run92')!=='1')return
 const run={"tymc-A-a":[300,180,82,63,138,300,240,180,540,120,180,120,180,180,180,180,240,120,240,240,120],"tymc-A-b":[120,180,240,120,240,180,180,180,180,120,180,120,480,180,240,360,180,120,120,180,300]}
 const legs={"tymc-A-a":[{"run":300,"dwell":60},{"run":180,"dwell":60},{"run":82,"dwell":38},{"run":63,"dwell":57},{"run":138,"dwell":42},{"run":300,"dwell":8},{"run":240,"dwell":232},{"run":180,"dwell":8},{"run":540,"dwell":8},{"run":120,"dwell":44},{"run":180,"dwell":60},{"run":120,"dwell":60},{"run":180,"dwell":8},{"run":180,"dwell":8},{"run":180,"dwell":8},{"run":180,"dwell":8},{"run":240,"dwell":28},{"run":120,"dwell":60},{"run":240,"dwell":60},{"run":240,"dwell":8},{"run":120,"dwell":8}],"tymc-A-b":[{"run":120,"dwell":8},{"run":180,"dwell":52},{"run":240,"dwell":60},{"run":120,"dwell":60},{"run":240,"dwell":8},{"run":180,"dwell":8},{"run":180,"dwell":8},{"run":180,"dwell":8},{"run":180,"dwell":28},{"run":120,"dwell":60},{"run":180,"dwell":60},{"run":120,"dwell":8},{"run":480,"dwell":8},{"run":180,"dwell":224},{"run":240,"dwell":8},{"run":360,"dwell":52},{"run":180,"dwell":8},{"run":120,"dwell":8},{"run":120,"dwell":44},{"run":180,"dwell":60},{"run":300,"dwell":8}]}
 window.catalog=window.catalog.map(line=>{
  const r=run[line.id]
  return r?{...line,stations:line.stations.map((stop,i)=>i<r.length?{...stop,duration:r[i]}:stop)}:line
 })
 // A7 line90 的時間軸來源：source(line) 回 {train,legs:[{run,dwell}]}；不是機捷就回 null，交回原本的來源。
 const source=line=>legs[line?.id]?{train:null,legs:legs[line.id].map(x=>({...x}))}:null
 window.run92=Object.freeze({run,legs,source})
})()
