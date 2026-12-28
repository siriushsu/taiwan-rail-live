// 開車時下一站是邊開邊蓋的，一口氣蓋完，手機的畫面會停半秒。每做滿幾毫秒就讓出一格，剩下的下一格再做。
// 分頁在背景時沒有下一格可等，改成時間到就繼續。hurry 是進場時：畫面還沒露出來，不用讓。
export function pace(hurry, ms = 5) {
  let since = performance.now();
  const rest = async () => {
    await new Promise((go) => {
      const late = setTimeout(go, 120);
      requestAnimationFrame(() => {
        clearTimeout(late);
        go();
      });
    });
    since = performance.now();
  };
  rest.due = () => !hurry && performance.now() - since > ms;
  return rest;
}
