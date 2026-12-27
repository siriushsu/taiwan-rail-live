// 車包用前後 5 m 的切線轉頭、10 m 的坡度抬頭。車身跨過好幾個取樣點，
// 用兩段不同長度的弦平均方向，避免過單一折點時突然甩頭。不修改鋼軌或車頭座標。
const grade = d => Math.max(-.092, Math.min(.092, Math.atan2(d.y, Math.hypot(d.x, d.z))))
const heading = d => Math.atan2(-d.x, -d.z)

// 一個站間一份。每 8 m 看前後兩條 60 m 長弦，兩個方位跨過正負 π 時仍取短弧。
const bends = new WeakMap()
function curvature(track, i) {
 let cache = bends.get(track)
 if (!cache) { cache = new Map(); bends.set(track, cache) }
 if (cache.has(i)) return cache.get(i)
 const s = i*8, mid = track.at(s-10).add(track.at(s+10)).multiplyScalar(.5)
 const turn = heading(track.at(s+60).sub(mid)) - heading(mid.sub(track.at(s-60)))
 const k = Math.atan2(Math.sin(turn), Math.cos(turn))/60
 // 非常緩的左右擺動多半來自線位誤差，減少跟著歪的幅度。
 const curve = k*k*k/(k*k + 0.0003**2)
 cache.set(i, curve)
 return curve
}

// 沒有逐彎實測超高，以向心加速度估算視覺上的內傾。傾斜式列車容許較大的角度。
// 先限制各點的角度，再用 64 m 移動平均讓連續反向彎平順換邊。兩端依里程
// 補間，快轉、暫停或直接跳到同一位置都有相同的姿態。
function bank(track, s, kmh, unit) {
 const limit = (unit === 'temu1000' ? 7 : unit === 'temu2000' ? 5 : 3.5)*Math.PI/180
 const scale = .7*(Math.min(kmh,130)/3.6)**2/(9.81*limit)
 const i = Math.floor(s/8), f = s/8-i
 let sum = 0
 for (let j=-4; j<=4; ++j) {
  const weight = j===-4 ? 1-f : j===4 ? f : 1
  sum += weight*Math.tanh(scale*curvature(track,i+j))
 }
 return limit*sum/8
}

export function cabAngles(track, s, kmh, unit, calm) {
 const near = track.at(s+10).sub(track.at(s-10))
 const body = track.at(s+22).sub(track.at(s-22)).multiplyScalar(.5).add(near)
 const roll = !calm && kmh>0 ? bank(track,s,kmh,unit) : 0
 return { yaw:heading(body), pitch:grade(body), roll, originalPitch:grade(near) }
}

// 只替換車身姿態，保留車包的俯角、手動環視與駕駛室的座位校正。
export function cabMotion() {
 const calm = matchMedia('(prefers-reduced-motion: reduce)')
 let euler, old, body
 return (cam, n, state) => {
  if (state.rear90 || (state.view !== 'front' && state.view !== 'pano') ||
      window.RideOutside?.on || window.RideOutside?.lent) return
  const {s,v} = state
  const {yaw,pitch,roll,originalPitch} = cabAngles(n,s,v,n.fleet39?.id,calm.matches)
  euler ??= cam.rotation.clone()
  old ??= cam.quaternion.clone()
  body ??= cam.quaternion.clone()
  old.setFromEuler(euler.set(originalPitch,n.angle(s),0,'YXZ')).invert()
  body.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'))
  cam.quaternion.premultiply(body.multiply(old))
 }
}
