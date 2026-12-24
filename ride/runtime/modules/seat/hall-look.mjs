// 各系統站廳的長相。依據維基共享資源的站廳照片（清單在交接檔），一個系統一套；個別車站的牆面與平面配置仍是示意。
// wing：閘門翼片（tri 三角翼、bar 台鐵的橫擋板）；exit：出口牌的底色與字色；ceil：天花板樣式
const BASE = {
  wall: '#d9dcdc', dado: '#aeb1b0', foot: '#5c6468', floor: '#a5a6a3', cell: 4, speck: .16, ceiling: '#aeb3b5', ceil: 'slats', pillar: '#e4e6e5', dots: false,
  gate: '#b9bfc2', cap: '#1d262d', face: '#26323b', tag: null, wing: { shape: 'tri', color: 0xa3222e }, sign: '#15191d', exit: ['#15191d', '#f7c81e'], desk: '#e9ebea',
};
const LOOKS = {
  trtc: { floor: '#aaa69c', cell: 8, tag: '#f2c81f', ceil: 'grid', ceiling: '#a9aeb1' }, // 米灰小方磚、深紅翼片、閘門端面貼黃色標示
  ntmc: { floor: '#9da0a0', tag: '#f2c81f', wing: { shape: 'tri', color: 0xf0c019 } },
  tymc: { wall: '#cbdcd8', dado: '#9fb3b0', floor: '#8f9293', ceil: 'planks', ceiling: '#8d6a4b', cap: '#6d4fa0', wing: { shape: 'tri', color: 0x6b3fa0 }, sign: '#24211f', exit: ['#24211f', '#f7c81e'], desk: '#d6e6e3' }, // 木色格柵、淡藍綠玻璃牆
  tmrt: { wall: '#c9cac8', dado: '#6e4a44', floor: '#7d8183', ceil: 'planks', ceiling: '#9a9fa1', wing: { shape: 'tri', color: 0xcf3126 }, sign: '#1d2023' }, // 深灰石板
  krtc: { floor: '#b3b4b2', ceil: 'panels', ceiling: '#bcc1c3', dots: true, wing: { shape: 'tri', color: 0xc21a4b }, sign: '#f2f3f2', rim: '#3a4146', exit: ['#f2f3f2', '#1c2329'], gate: '#c3c8ca' }, // 銀色天花板嵌筒燈、白底牌、桃紅翼片
  thsr: { wall: '#c4c3bf', dado: '#77787a', foot: '#3e4347', floor: '#87847e', cell: 3, ceil: 'planks', ceiling: '#a3a8aa', pillar: '#8d9295', wing: { shape: 'tri', color: 0x7e1f2c }, sign: '#17181a', exit: ['#17181a', '#f3f4f4'], desk: '#8f9598' },
  tra: { wall: '#dcd8cd', dado: '#a89f92', floor: '#a08f82', cell: 5, speck: .42, ceil: 'panels', ceiling: '#c3c6c5', gate: '#aeb4b7', cap: '#1f63c0', face: '#1f63c0', wing: { shape: 'bar', color: 0xf0b90f }, sign: '#1b3f86', exit: ['#f4c51d', '#14202b'], desk: '#cfd8db' }, // 磨石子地、藍色機身配黃擋板
};
export const system = id => /^tymc/.test(id) ? 'tymc' : /^krtc/.test(id) ? 'krtc' : /^tmrt/.test(id) || /-TG-/.test(id) ? 'tmrt' : /^thsr/.test(id) ? 'thsr' : /^(tra|afr)/.test(id) ? 'tra' : /-(Y|LB)-/.test(id) ? 'ntmc' : 'trtc';
export const look = id => { const s = system(id || ''); return { ...BASE, ...LOOKS[s], system: s }; };
// 天花板：都是淺色圖，顏色由 ceiling 決定
export const CEIL = {
  slats: (x, w) => { x.fillStyle = 'rgba(40,46,50,.34)'; for (let i = 0; i < 8; i++) x.fillRect(0, i * w / 8, w, 3); x.fillStyle = 'rgba(30,36,40,.5)'; x.fillRect(0, 0, 3, w); },
  planks: (x, w) => { for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(0,0,0,${[.02, .1, .05, .13, 0, .08][i]})`; x.fillRect(0, i * w / 6, w, w / 6); x.fillStyle = 'rgba(12,12,14,.72)'; x.fillRect(0, i * w / 6, w, w * .045); } },
  grid: (x, w) => { x.fillStyle = 'rgba(30,36,40,.42)'; for (let i = 0; i < 2; i++) { x.fillRect(i * w / 2, 0, 3, w); x.fillRect(0, i * w / 2, w, 3); } x.fillStyle = 'rgba(40,46,50,.2)'; for (let i = 0; i < 16; i++) for (let k = 0; k < 16; k++) if (i % 8 && k % 8) x.fillRect(i * w / 16 - 1, k * w / 16 - 1, 2.6, 2.6); },
  panels: (x, w) => { x.fillStyle = 'rgba(30,36,40,.3)'; x.fillRect(0, 0, 2, w); x.fillRect(0, 0, w, 2); },
};
// 翼片：原點在閘門側，z 往通道中間伸到 1，高度在 ±.5
export function wingGeometry(T, shape) {
  if (shape !== 'tri') return new T.PlaneGeometry(1, .5).rotateY(Math.PI / 2).translate(0, .12, .5);
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([0, .5, 0, 0, .3, 1, 0, .16, 1, 0, -.5, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.computeVertexNormals(); return G;
}
