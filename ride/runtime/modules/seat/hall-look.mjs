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
// 照車站照片核對過的裝修：over 挑空上方的天花板、side 兩側的天花板、wall 牆板（rib 是直紋亮面板）。沒列的站照系統預設
const WHITE = ['panel', '#c9cccb'], LATTICE = ['egg', '#c4c7c3'];
const FINISH = {
  // 環狀線：主題色照捷運局公布的站體設計（方形、三角形、圓形三段），用在牆上的腰帶、閘門上方的天花、室內柱
  Y07: { over: ['panel', '#b9a764'], side: ['panel', '#b9a764'], wall: '#dcc873', band: '#8fbf7f', ground: '#bcbcae', mosaic: { c: ['#dcc873', '#5d9c55', '#86b469'], to: '松山新店線' }, motif: ['spine', '#2f8d68', '#8dffc9', '#b3c2ab'] }, // 捷運局刊物的完工照：黃底小方磚，往松山新店線那頭綠磚越來越多；天花中央一條綠玻璃，每隔一段一支發光橫條
  Y08: { over: ['strip', '#d9cdb8'], side: ['strip', '#d9cdb8'], wall: '#cbccc6', band: '#7fbf6d', ground: '#b3ab9c' },
  Y09: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#719949', ground: '#a8aaa9', motif: ['bars', '#719949', '#8db169'] },
  Y10: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#7bafd4', ground: '#a8aaa9', motif: ['bars', '#3f8dc4', '#62a6d4'] },
  Y11: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#ea7600', ground: '#a8aaa9', motif: ['bars', '#ea7600', '#f09a3e'] },
  Y12: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#719949', ground: '#a8aaa9', motif: ['bars', '#719949', '#8db169'] },
  Y13: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#a45a2a', ground: '#a8aaa9', motif: ['bars', '#a45a2a', '#bd7a4c'] },
  Y14: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#7bafd4', ground: '#a8aaa9', motif: ['bars', '#3f8dc4', '#62a6d4'] },
  Y15: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1df', band: '#ea7600', ground: '#a8aaa9', motif: ['bars', '#ea7600', '#f09a3e'] },
  Y16: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#eceeed', band: '#2a2d2f', ground: '#b0b2b1', stripe: 1, motif: ['buren', '#f2c21a', '#ee7a1c', '#d8322e', '#e3569b', '#7b4fa3', '#2f6fc4', '#28a5b8', '#3fa35a'], posts: ['#d8322e', '#ee7a1c', '#f2c21a', '#3fa35a', '#2f6fc4', '#7b4fa3'] },
  Y17: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#e2e4e0', band: '#b9d77c', ground: '#a8aaa9', motif: ['spots'], cap: 1, posts: ['#b9d77c', '#e9eee0'] },
  Y18: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#e0e4e5', band: '#6cc3e6', ground: '#a8aaa9', motif: ['halo'], cap: 1, posts: ['#8fd0ec', '#e6eef1'] },
  Y19: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#e4e2e5', band: '#cdb0d6', ground: '#a8a9aa', motif: ['halo'], cap: 1, posts: ['#d3b8dc', '#eee8ef'] },
  Y20: { over: ['strip', '#e4e7e7'], side: ['strip', '#e4e7e7'], wall: '#dfe1e2', band: '#a7a8a9', ground: '#a3a5a6', motif: ['halo'], cap: 1, posts: ['#e6e8e7'] },
  BR24: { over: ['panel', '#c9cccb'], side: WHITE, wall: '#eceae4' },
  BL23: { over: ['egg', '#7d8482'], side: WHITE, wall: '#dfe0dc' },
  G08: { over: LATTICE, side: LATTICE }, G07: { over: LATTICE, side: LATTICE }, G06: { over: ['fins', '#1d5a45'], side: WHITE }, G05: { over: WHITE, side: WHITE },
  BL09: { over: ['coffer', '#1f4f94'], side: WHITE, wall: '#cfc4ab' }, BL13: { over: ['egg', '#2b2c2d'], side: WHITE, wall: '#c0a673' },
  BL10: { over: ['coffer', '#6b4c36'], side: ['strip', '#a89a84'], wall: '#cbbf9f', low: '#4a3a33' }, BL16: { over: ['fins', '#6f695c'], side: WHITE, wall: '#cfcdb8' }, BL17: { over: ['coffer', '#b9b7a8'], side: WHITE, wall: '#c9c9c3' }, G11: { over: ['fins', '#8f9592'], side: WHITE, wall: '#d6cba6' },
  BL02: { over: ['strip', '#b9bab4'], side: ['panel', '#c2c6c6'], wall: '#d3d0c6' }, BL03: { over: WHITE, side: WHITE, wall: '#d6d2c6' }, BL04: { over: WHITE, side: WHITE, wall: '#d6d3ca', tile: ['#3f6f9c', .09] }, BL05: { over: ['fins', '#2b3a3d'], side: ['fins', '#2b3a3d'], wall: '#d8c9a4', tile: ['#4f7fa6', .3] }, BL08: { over: ['fins', '#2a5788'], side: WHITE, wall: '#d5d0c2' },
  G17: { over: ['strip', '#3a3f41'], side: ['strip', '#3a3f41'], wall: '#d2d3cf' }, G18: { over: WHITE, side: WHITE, wall: '#cfd9b4' }, G19: { over: ['strip', '#33383b'], side: ['strip', '#4b5053'], wall: '#c3b193' },
  BL14: { over: ['egg', '#cfd3d2'], side: ['strip', '#d6d8d5'], wall: '#dcd8cc' }, O07: { over: ['egg', '#cfd3d2'], side: ['strip', '#d6d8d5'], wall: '#dcd8cc' }, BL07: { over: ['egg', '#cfd3d2'], side: ['strip', '#d6d8d5'], wall: '#d9d6cb' }, BL21: { over: ['coffer', '#cfd2cf'], side: ['coffer', '#cfd2cf'], wall: '#dcd8cc' }, BL22: { over: LATTICE, side: ['strip', '#bfd0c4'], wall: '#bcd0bd' }, R06: { over: ['fins', '#5a5650'], side: ['fins', '#6a655d'], wall: '#e9e6de' },
  G01: { over: ['strip', '#cfd2ce'], side: WHITE, wall: '#d9d3c4' },  BL01: { over: ['fins', '#50565a'], side: ['strip', '#c4c9c9'], wall: '#cfd8d5' }, O17: { over: ['strip', '#d2d4d0'], side: WHITE, wall: '#d8d2c2' }, G04: { over: LATTICE, side: WHITE, wall: '#dad5c8' },
  O12: { over: ['strip', '#d6d1c2'], side: WHITE, wall: '#d79a7c' }, O01: { over: ['strip', '#d3cdbd'], side: WHITE, wall: '#d9d2c0' }, O04: { over: LATTICE, side: WHITE, wall: '#dcd6c6' }, O09: { over: WHITE, side: ['strip', '#d6d1c2'], wall: '#ddd2b2' }, O15: { over: ['strip', '#cfd2d1'], side: WHITE, wall: '#ddd4bc' },
  O19: { over: ['strip', '#d8cfae'], side: WHITE, wall: '#ddd2b2' }, O21: { over: ['strip', '#c9ccca'], side: WHITE, wall: '#d9d3c4' }, O50: { over: ['strip', '#d6d1c2'], side: WHITE, wall: '#ded3b4' }, O51: { over: WHITE, side: WHITE, wall: '#dcd6c6' }, O52: { over: ['strip', '#cfd0cc'], side: WHITE, wall: '#d8cfb8' }, O53: { over: ['strip', '#d2cfc3'], side: WHITE, wall: '#ddd4bc' }, O54: { over: ['strip', '#cfd2d1'], side: WHITE, wall: '#ded3b4' },
  O10: { over: ['strip', '#d6d1c2'], side: WHITE, wall: '#ddd4bc' }, O14: { over: ['strip', '#cfd2d1'], side: WHITE, wall: '#d9d3c4' }, O16: { over: ['strip', '#d8cfae'], side: ['strip', '#d8cfae'], wall: '#ddd2b2' }, O18: { over: WHITE, side: WHITE, wall: '#e0d4b8' }, O20: { over: ['strip', '#d2cfc3'], side: WHITE, wall: '#ded3b4', tile: ['#6f7f8c', .12] },
  R13: { over: WHITE, side: WHITE, wall: '#dcdad2' }, O11: { over: ['strip', '#d3d0c4'], side: WHITE, wall: '#dcd4c0' }, G14: { over: WHITE, side: WHITE, wall: '#dbd9d0' }, R11: { over: WHITE, side: WHITE, wall: '#dbd9d0' },
  R02: { over: WHITE, side: WHITE, wall: '#dcdad2' }, R03: { over: WHITE, side: WHITE, wall: '#dfddd6' }, R04: { over: ['fins', '#55595b'], side: WHITE, wall: '#dcdad2' }, R12: { over: LATTICE, side: WHITE, wall: '#d9d8d2' },
  O06: { over: ['strip', '#cfd0cc'], side: WHITE, wall: '#d8cfbc' }, R07: { over: ['strip', '#cfd0cc'], side: WHITE, wall: '#d8cfbc' }, G09: { over: LATTICE, side: WHITE, wall: '#d3cdbf' }, O05: { over: LATTICE, side: WHITE, wall: '#d3cdbf' }, G10: { over: ['fins', '#6f7678'], side: WHITE, wall: '#cfcabd' }, R08: { over: ['fins', '#6f7678'], side: WHITE, wall: '#cfcabd' }, BL11: { over: ['strip', '#8f979a'], side: WHITE, wall: '#cdcfca' }, G12: { over: ['strip', '#8f979a'], side: WHITE, wall: '#cdcfca' },
  G02: { over: ['panel', '#c3c5c2'], side: ['panel', '#c3c5c2'], wall: '#e2e0d9', band: '#0f6e4a' }, G03: { over: ['panel', '#c3c5c2'], side: ['panel', '#c3c5c2'], wall: '#e2e0d9', band: '#0f6e4a' },
  BR13: { over: ['strip', '#e8e9e7'], side: ['strip', '#e8e9e7'], wall: '#a9adb0', band: '#26384e', ground: '#c3bcaa' },
  BR14: { over: WHITE, side: WHITE, wall: '#d8dada', tile: ['#7f9fcb', .1] },
  BR16: { over: ['egg', '#dfd98f'], side: ['egg', '#dfd98f'], wall: '#d9dcdc', band: '#d8cf78', ground: '#a5a39a' },
  BR19: { over: ['strip', '#eef0ee'], side: ['strip', '#eef0ee'], wall: '#e4e1d8', band: '#8e3a3d', ground: '#a9a59b' },
  BR20: { over: ['strip', '#f4f5f4'], side: ['strip', '#f4f5f4'], wall: '#e6e5e0', band: '#5a9fd6', ground: '#aaa69d' }, BR21: { over: ['strip', '#f4f6f5'], side: ['strip', '#f4f6f5'], wall: '#e2e3e0', band: '#2b63b4', ground: '#98a1a6' },
  R24: { over: ['strip', '#e4ddd0'], side: ['strip', '#e4ddd0'], wall: '#cbb5a1', band: '#b98a62', ground: '#a9a396' },
  R26: { over: ['strip', '#e4ddd0'], side: ['strip', '#e4ddd0'], wall: '#cbb5a1', band: '#b98a62', ground: '#a9a396' },
  R27: { over: ['strip', '#e4ddd0'], side: ['strip', '#e4ddd0'], wall: '#cbb5a1', band: '#b98a62', ground: '#a9a396' },
  R25: { over: ['strip', '#e4ddd0'], side: ['strip', '#e4ddd0'], wall: '#cbb5a1', band: '#b98a62', ground: '#a9a396' },
  R23: { over: ['strip', '#e4ddd0'], side: ['strip', '#e4ddd0'], wall: '#cbb5a1', band: '#b98a62', ground: '#a9a396' },
  R14: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'] }, R16: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'] }, R18: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'] }, R20: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'] }, R21: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'] },
  R19: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'], wall: '#bdb7ac', pillar: '#bcb9b1', band: '#d8262b', ground: '#a7a9a8' },
  R22: { over: ['strip', '#c9c9c3'], side: ['strip', '#c9c9c3'], wall: '#b3b0a6', pillar: '#8d8b84', band: '#d8262b', ground: '#7f8482' },
  R15: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'], wall: '#c3b8a7', pillar: '#bcb9b1', band: '#d8262b', ground: '#adaca6' },
  R17: { over: ['strip', '#cfcfc9'], side: ['strip', '#cfcfc9'], wall: '#c6b7a8', pillar: '#bcb9b1', band: '#d8262b', ground: '#a7a9a8' },
  R22A: { over: ['strip', '#d0d0ca'], side: ['strip', '#d0d0ca'], wall: '#c7b2a1', band: '#c3262e', ground: '#a9aca9' },
  R28: { over: ['coffer', '#d29a45'], side: ['coffer', '#d29a45'], wall: '#b4634c', brick: 1, pillar: '#8f998f', band: '#9c4f3b', ground: '#a9a59c' },
  R09: { over: ['strip', '#565a5d'], side: WHITE, wall: '#cdc8bb' },
  BL18: { over: ['strip', '#9ba1a4'], side: ['strip', '#9ba1a4'], wall: '#a98238' }, BL19: { over: ['strip', '#8d9497'], side: ['strip', '#8d9497'], rib: true }, BL20: { over: ['strip', '#6d7477'], side: ['strip', '#6d7477'], rib: true },
};
export const finish = code => ({ over: ['panel', '#c2c6c6'], side: ['panel', '#c2c6c6'], ...FINISH[code] });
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
