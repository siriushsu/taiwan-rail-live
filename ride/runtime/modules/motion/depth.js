// three 讓所有會投影的東西共用一份影子材質。大量複製的那種跟一般的混著畫，每換一次就重找一次著色器，
// 每格都要重組一長串字當鑰匙。大量複製的另外用一份同樣的，畫出來沒有差別。
const twins = new WeakMap();
function twin(mesh, depth) {
  if (!mesh.isInstancedMesh || mesh.customDepthMaterial || depth.map || depth.alphaMap || depth.alphaTest) return; // 樹葉那種照圖鏤空的，three 本來就各用各的
  if (!twins.has(depth)) twins.set(depth, []);
  mesh.customDepthMaterial = twins.get(depth)[+!!mesh.instanceColor] ??= depth.clone();
}
export function apart(mesh) {
  if (mesh.castShadow) mesh.onBeforeShadow = (r, o, c, s, g, depth) => {
    delete mesh.onBeforeShadow;
    twin(mesh, depth);
  };
  return mesh;
}
globalThis.shadowTwin90 = twin;
