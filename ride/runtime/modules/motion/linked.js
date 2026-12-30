// 等新的著色器編好再用。手機的瀏覽器多半沒有「編好了」的通知，three 就當作好了；一去問，整頁要停下來，
// 等顯示卡把排在前面的整格畫面和這支著色器都做完。這裡改成每格畫完放一個記號，趁兩格之間顯示卡做完、閒著的時候才問。
// 一直等不到空檔就不等了，照原本的問。fresh＝這一支是剛送出去編的。
const TRIES = 24;
export function* linked(renderer, program, fresh) {
  if (!fresh || renderer.extensions.has("KHR_parallel_shader_compile")) {
    // 等到一半用它的東西先被收掉，程式就刪了，再問永遠是還沒好
    while (program.program && !program.isReady()) yield "wait";
    return;
  }
  const gl = renderer.getContext();
  for (let i = 0, done = false; i < TRIES && !done && !gl.isContextLost(); i++) {
    let mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!mark) return;
    gl.flush();
    const ask = () => {
      if (!mark) return;
      if (gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) return void setTimeout(ask, 1);
      if (!program.program) return void (done = true); // 同上，先被收掉了
      program.getUniforms();
      program.getAttributes();
      done = true;
    };
    setTimeout(ask, 1);
    yield "wait";
    gl.deleteSync(mark);
    mark = null;
  }
}
