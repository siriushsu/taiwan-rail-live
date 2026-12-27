// 時速與剩餘距離每格都會重寫一次。整段換掉會產生新的文字節點，瀏覽器就得重算樣式與版面；
// 這裡改成沿用原本的節點，字沒變就不動。
const own = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
for (const id of ["speed", "left"]) {
  const el = document.getElementById(id);
  if (el) Object.defineProperty(el, "textContent", {
    configurable: true,
    get() {
      return own.get.call(this);
    },
    set(value) {
      const text = value == null ? "" : String(value), node = this.firstChild;
      if (node?.nodeType !== 3 || node.nextSibling || !text) own.set.call(this, text);
      else if (node.data !== text) node.data = text;
    }
  });
}
