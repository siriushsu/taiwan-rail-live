// 車內燈光照到窗外的那一串參數有四百多位元組，three 每換一種材質就整串重傳，一格要傳四十次，內容多半跟上次一字不差。
// 這裡記住每個位置上次傳了什麼，一樣就不傳；顯示卡裡的值本來就留著。短的 three 自己會比，不用管。
const LONG = 16;
export function same(renderer) {
  const gl = renderer.getContext(), send = gl.uniform4fv, kept = new WeakMap();
  if (gl.same90) return;
  gl.same90 = true;
  gl.uniform4fv = function(at, v) {
    if (at && v.length >= LONG && arguments.length === 2) {
      const old = kept.get(at);
      if (old?.length === v.length) {
        let i = 0;
        while (i < v.length && Object.is(old[i], v[i])) i++;
        if (i === v.length) return;
        old.set(v);
      } else kept.set(at, Float32Array.from(v));
    }
    return send.apply(gl, arguments);
  };
}
