// 每格都會叫到的兩種寫法。這一頁有很多 :root:has(…) 規則，整段文字換掉、或把 hidden 重設成同一個值，
// 都會讓瀏覽器把整頁樣式重算一次；所以沒變就不碰，變了也只改原本那個文字節點。
export const hide = (el, off) => { if (el.hidden !== off) el.hidden = off; };
export function write(el, text) {
  const node = el.firstChild;
  if (text !== '' && node?.nodeType === 3 && !node.nextSibling) { if (node.data !== text) node.data = text; }
  else if (el.textContent !== text) el.textContent = text;
}
// 句子裡只有數字變的時候，沿用原本那幾塊，只換字
const same = (a, b) => a.nodeName === b.nodeName && a.childNodes.length === b.childNodes.length && [...a.childNodes].every((x, i) => same(x, b.childNodes[i]));
const copy = (a, b) => (a.nodeType === 3 ? a.data !== b.data && (a.data = b.data) : a.childNodes.forEach((x, i) => copy(x, b.childNodes[i])));
export function refill(el, kids) {
  if (kids.length && el.childNodes.length === kids.length && kids.every((k, i) => same(el.childNodes[i], k))) kids.forEach((k, i) => copy(el.childNodes[i], k));
  else el.replaceChildren(...kids);
}
