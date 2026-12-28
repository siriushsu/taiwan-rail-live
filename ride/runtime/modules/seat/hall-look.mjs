// 各系統站廳的長相。依據維基共享資源的站廳照片（清單在交接檔），一個系統一套；個別車站的牆面與平面配置仍是示意。
// wing：閘門翼片（tri 三角翼、bar 台鐵的橫擋板）；exit：出口牌的底色與字色；ceil：天花板樣式
import { pre, SKIN } from './plans.mjs';
const BASE = {
  wall: '#d9dcdc', dado: '#aeb1b0', foot: '#5c6468', floor: '#a5a6a3', cell: 4, speck: .16, ceiling: '#aeb3b5', ceil: 'slats', pillar: '#e4e6e5', dots: false,
  gate: '#b9bfc2', cap: '#1d262d', face: '#26323b', tag: null, wing: { shape: 'tri', color: 0xa3222e }, sign: '#15191d', exit: ['#15191d', '#f7c81e'], desk: '#e9ebea',
};
const LOOKS = {
  trtc: { floor: '#aaa69c', cell: 8, tag: '#f2c81f', ceil: 'grid', ceiling: '#a9aeb1' }, // 米灰小方磚、深紅翼片、閘門端面貼黃色標示
  ntmc: { floor: '#9da0a0', tag: '#f2c81f', wing: { shape: 'tri', color: 0xf0c019 } },
  tymc: { wall: '#cbdcd8', dado: '#9fb3b0', floor: '#8f9293', ceil: 'planks', ceiling: '#8d6a4b', cap: '#6d4fa0', wing: { shape: 'tri', color: 0x6b3fa0 }, sign: '#24211f', exit: ['#24211f', '#f7c81e'], desk: '#c3dedb', crown: 1 }, // 木色格柵、淡藍綠玻璃牆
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
  // 機場捷運：大園以南的大廳是灰色長條天花、淡藍綠烤漆玻璃牆、灰地磚
  A22: { over: ['paint', '#3d2a1b'], side: ['paint', '#3d2a1b'], motif: ['slat', 'j', '#a06a37', '#7d4f28'], wall: '#d3d9d6', ground: '#d6d3c9' }, A1: { over: WHITE, side: WHITE, motif: ['fin', 'j'], wall: '#b9bebf', ground: '#8f918a' }, A7: { over: LATTICE, side: LATTICE, motif: ['lane', 's'], wall: '#a9c6c4', ground: '#8f8c86' }, A12: { over: LATTICE, side: LATTICE, motif: ['lane', 'j'], wall: '#a9c3bf', ground: '#b0a794' }, A14a: { over: LATTICE, side: LATTICE, motif: ['lane', 's'], wall: '#b4c9c4', ground: '#c9c7c0' }, A21: { over: LATTICE, side: LATTICE, motif: ['lane', 's'], wall: '#b7ccc6', ground: '#d2d0c8' }, A13: { over: LATTICE, side: LATTICE, motif: ['lane', 'j'], wall: '#b9cfc8', ground: '#b7b2a8' },
  ...Object.fromEntries('TG5 TG6 TG7 TG8 TG8a TG9 TG10 TG10a TG11 TG12 TG13 TG14 TG15 TG16 TG17 TG0 TG3 TG4'.split(' ').map(c => [c, { over: ['strip', '#a4a9aa'], side: ['strip', '#a4a9aa'], wall: '#d3d4cf', ground: '#85867f' }])), // 台中捷運文心路段：灰金屬條天花、淺灰板牆、深灰花崗石地
  H1050: { over: ['panel', '#e4e4df'], side: ['panel', '#dcd6c6'], wall: '#dcd6c6', ground: '#b4b1a8', posts: ['#e3e1d6'] },
  H1047: { over: ['panel', '#5f686d'], side: ['panel', '#cfd2d2'], wall: '#d3d6d7', ground: '#8f9290', posts: ['#dfe2e2'] },
  H1030: { over: ['panel', '#d4d6d3'], side: ['panel', '#c9ccc8'], wall: '#cfd1cc', ground: '#b9b6ac', posts: ['#c4c2ba'] },
  H1035: { over: ['panel', '#cfd2d2'], side: ['panel', '#d6d8d8'], wall: '#d9dbdb', ground: '#9a9189', posts: ['#b3aea7'] },
  H1070: { over: ['panel', '#c4c6c2'], side: ['panel', '#e3e4e1'], wall: '#e3e4e1', ground: '#c9c6bd', posts: ['#eeeeea'] },
  H0990: { over: ['strip', '#cfcec6'], side: ['panel', '#d9dad5'], wall: '#d9dad5', ground: '#d8cbb0', posts: ['#eceeea'] },
  H1000: { over: ['strip', '#c9ccca'], side: ['panel', '#e2e4e1'], wall: '#e2e4e1', ground: '#b9b8b1', posts: ['#e6e8e5'] },
  H1020: { over: ['strip', '#d2d4ce'], side: ['panel', '#dedfd9'], wall: '#dedfd9', ground: '#cfc8b6', posts: ['#e4e5df'] },
  H1010: { over: ['strip', '#d2d4d1'], side: ['panel', '#e4e4df'], wall: '#e4e4df', ground: '#c3bfb4', posts: ['#ebebe6'] },
  H1040: { over: ['panel', '#c9cac6'], side: ['panel', '#b9bbb8'], wall: '#b9bbb8', ground: '#7d7974', posts: ['#5c5e60'] },
  H1043: { over: ['panel', '#dfe1de'], side: ['panel', '#d5d6d1'], wall: '#dcdcd7', ground: '#b9b6ae', posts: ['#e2e3df'] },
  H1060: { over: ['panel', '#e3e4e1'], side: ['panel', '#d8d5ca'], wall: '#d8d5ca', ground: '#adaaa0', posts: ['#e9e6da'] },
  A17: { over: ['panel', '#77787a'], side: ['panel', '#77787a'], wall: '#74746e', ground: '#aeaca5', clad: '#a3282f' }, A11: { over: ['panel', '#b3a99a'], side: ['panel', '#b3a99a'], wall: '#d8d9d6', ground: '#8f8e8a', posts: ['#dcdcd8'] }, A8: { over: ['panel', '#cbc3b4'], side: ['panel', '#c4bdb0'], wall: '#e3e4e1', ground: '#8f908e', posts: ['#e4e6e4'] }, A9: { over: ['strip', '#8b8983'], side: ['panel', '#8e8d88'], wall: '#dbd8cf', ground: '#7b7b79', posts: ['#6b6f76'] }, A3: { over: ['panel', '#777675'], side: ['panel', '#777675'], wall: '#cbcac4', ground: '#a19d93', posts: ['#ecece8'] }, A2: { over: ['panel', '#b9bdbd'], side: ['panel', '#b9bdbd'], wall: '#d3d6d5', ground: '#a9a8a3', posts: ['#e4e6e4'] }, A5: { over: ['panel', '#a9afae'], side: ['panel', '#a9afae'], wall: '#c9d9d5', ground: '#a19d95' }, A6: { over: ['panel', '#a9afae'], side: ['panel', '#a9afae'], wall: '#c9d9d5', ground: '#a19d95' }, A18: { over: ['strip', '#8f9496'], side: ['strip', '#8f9496'], wall: '#a9acab', band: '#a9acab', ground: '#a8a69d', clad: '#a3282f', posts: ['#a5164f'] }, A19: { over: ['strip', '#8f9496'], side: ['strip', '#8f9496'], wall: '#a9acab', band: '#a9acab', ground: '#a8a69d', clad: '#a3282f' }, A20: { over: ['strip', '#8f9496'], side: ['strip', '#8f9496'], wall: '#a9acab', band: '#a9acab', ground: '#a8a69d', clad: '#a3282f' }, A4: { over: ['panel', '#a9afae'], side: ['panel', '#a9afae'], wall: '#c9d9d5', ground: '#a19d95' }, A10: { over: ['strip', '#b9bdbc'], side: ['strip', '#b9bdbc'], wall: '#c3a98c', ground: '#a4a6a5' }, A15: { over: ['strip', '#a3a8a9'], side: ['strip', '#a3a8a9'], wall: '#c9d9d5', ground: '#a4a6a5' }, A16: { over: ['strip', '#a3a8a9'], side: ['strip', '#a3a8a9'], wall: '#c9d9d5', ground: '#a4a6a5' },
  BR24: { over: ['panel', '#c9cccb'], side: WHITE, wall: '#eceae4' },
  BL23: { over: ['egg', '#7d8482'], side: WHITE, wall: '#dfe0dc' },
  G08: { over: LATTICE, side: LATTICE }, G07: { over: LATTICE, side: LATTICE }, G06: { over: ['fins', '#1d5a45'], side: WHITE }, G05: { over: WHITE, side: WHITE },
  BL09: { over: ['coffer', '#1f4f94'], side: WHITE, wall: '#cfc4ab' }, BL13: { over: ['egg', '#2b2c2d'], side: WHITE, wall: '#c0a673' },
  BL10: { over: ['coffer', '#6b4c36'], side: ['strip', '#a89a84'], wall: '#cbbf9f', low: '#4a3a33' }, BL16: { over: ['fins', '#6f695c'], side: WHITE, wall: '#cfcdb8' }, BL17: { over: ['coffer', '#b9b7a8'], side: WHITE, wall: '#c9c9c3' }, G11: { over: ['fins', '#8f9592'], side: WHITE, wall: '#d6cba6' },
  BL02: { over: ['strip', '#b9bab4'], side: ['panel', '#c2c6c6'], wall: '#d3d0c6' }, BL03: { over: WHITE, side: WHITE, wall: '#d6d2c6' }, BL04: { over: WHITE, side: WHITE, wall: '#d6d3ca', tile: ['#3f6f9c', .09] }, BL05: { over: ['fins', '#2b3a3d'], side: ['fins', '#2b3a3d'], wall: '#d8c9a4', tile: ['#4f7fa6', .3] }, BL08: { over: ['fins', '#2a5788'], side: WHITE, wall: '#d5d0c2' },
  G17: { over: ['strip', '#3a3f41'], side: ['strip', '#3a3f41'], wall: '#d2d3cf' }, G18: { over: WHITE, side: WHITE, wall: '#cfd9b4' }, G19: { over: ['strip', '#33383b'], side: ['strip', '#4b5053'], wall: '#c3b193' },
  BL15: { over: ['fins', '#33423f'], side: WHITE, wall: '#dedacb', band: '#8ba0b6' }, G16: { over: ['strip', '#b0966f'], side: ['strip', '#a48b67'], wall: '#d9cb9c', band: '#c4b27e' },
  BL14: { over: ['egg', '#cfd3d2'], side: ['strip', '#d6d8d5'], wall: '#dcd8cc' }, O07: { over: ['egg', '#cfd3d2'], side: ['strip', '#d6d8d5'], wall: '#dcd8cc' }, BL07: { over: ['egg', '#cfd3d2'], side: ['strip', '#d6d8d5'], wall: '#d9d6cb' }, BL21: { over: ['coffer', '#cfd2cf'], side: ['coffer', '#cfd2cf'], wall: '#dcd8cc' }, BL22: { over: LATTICE, side: ['strip', '#bfd0c4'], wall: '#bcd0bd' }, R06: { over: ['fins', '#5a5650'], side: ['fins', '#6a655d'], wall: '#e9e6de' },
  G01: { over: ['strip', '#cfd2ce'], side: WHITE, wall: '#d9d3c4' },  BL01: { over: ['fins', '#50565a'], side: ['strip', '#c4c9c9'], wall: '#cfd8d5' }, O17: { over: ['strip', '#d2d4d0'], side: WHITE, wall: '#d8d2c2' }, G04: { over: LATTICE, side: WHITE, wall: '#dad5c8' },
  O12: { over: ['strip', '#d6d1c2'], side: WHITE, wall: '#d79a7c' }, O01: { over: ['strip', '#d3cdbd'], side: WHITE, wall: '#d9d2c0' }, O04: { over: LATTICE, side: WHITE, wall: '#dcd6c6' }, O08: { over: WHITE, side: ['strip', '#cfccc0'], wall: '#d9d3c0', band: '#c9c2ab' }, O09: { over: WHITE, side: ['strip', '#d6d1c2'], wall: '#ddd2b2' }, O15: { over: ['strip', '#cfd2d1'], side: WHITE, wall: '#ddd4bc' },
  O19: { over: ['strip', '#d8cfae'], side: WHITE, wall: '#ddd2b2' }, O21: { over: ['strip', '#c9ccca'], side: WHITE, wall: '#d9d3c4' }, O50: { over: ['strip', '#d6d1c2'], side: WHITE, wall: '#ded3b4' }, O51: { over: WHITE, side: WHITE, wall: '#dcd6c6' }, O52: { over: ['strip', '#cfd0cc'], side: WHITE, wall: '#d8cfb8' }, O53: { over: ['strip', '#d2cfc3'], side: WHITE, wall: '#ddd4bc' }, O54: { over: ['strip', '#cfd2d1'], side: WHITE, wall: '#ded3b4' },
  O10: { over: ['strip', '#d6d1c2'], side: WHITE, wall: '#ddd4bc' }, O14: { over: ['strip', '#cfd2d1'], side: WHITE, wall: '#d9d3c4' }, O16: { over: ['strip', '#d8cfae'], side: ['strip', '#d8cfae'], wall: '#ddd2b2' }, O18: { over: WHITE, side: WHITE, wall: '#e0d4b8' }, O20: { over: ['strip', '#d2cfc3'], side: WHITE, wall: '#ded3b4', tile: ['#6f7f8c', .12] },
  R13: { over: WHITE, side: WHITE, wall: '#dcdad2' }, O11: { over: ['strip', '#d3d0c4'], side: WHITE, wall: '#dcd4c0' }, G14: { over: WHITE, side: WHITE, wall: '#dbd9d0' }, R11: { over: WHITE, side: WHITE, wall: '#dbd9d0' },
  R01: { over: ['panel', '#d3d8dc'], side: ['panel', '#d3d8dc'], wall: '#dfe3e6', band: '#6f93bd', ground: '#c3c1ba', motif: ['stream', '#a9b7c4', '#8199b1', '#5377aa', '#2d519f', '#1d2c78'] }, // 橫向掛片的藍由淺到深，連起來像水流
  R02: { over: WHITE, side: WHITE, wall: '#dcdad2' }, R03: { over: WHITE, side: WHITE, wall: '#dfddd6' }, R04: { over: ['fins', '#55595b'], side: WHITE, wall: '#dcdad2' }, R05: { over: ['fins', '#2b2a2c'], side: ['fins', '#37363a'], wall: '#cdcfcd', band: '#b3b6b5' }, R12: { over: LATTICE, side: WHITE, wall: '#d9d8d2' },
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
// 高雄捷運：照每站的照片。欄位依序是挑空上方的天花、兩側天花、牆板、地磚、牆腳［石材, 色帶］
const KR = (over, side, wall, ground, dado, more) => ({ over, side, wall, ground, ...dado ? { dado } : {}, ...more }), st = c => ['strip', c], pa = c => ['panel', c], cof = c => ['coffer', c];
Object.assign(FINISH, {
  KR3: KR(cof('#c67a2a'), pa('#cfcabc'), '#e3dfd2', '#bdb9b0', ['#8d8479']), KR4: KR(pa('#d6d8d0'), pa('#cdcfc8'), '#dcdfd6', '#b4b6b4', ['#9aa0a0'], { motif: ['louver', '#dfe1d9', -76, 53, -11.7, 14.9, 0, 3.05] }), KR4A: KR(st('#d8d4c8'), st('#d8d4c8'), '#dddbd2', '#b5b1a8', ['#8f8c86']), KR5: KR(st('#cfd6d8'), st('#cfd6d8'), '#cfdcdd', '#a9adad', ['#7d8386']), KR6: KR(st('#d9cfb8'), pa('#cfc9bb'), '#dccabc', '#bdbdb9', ['#6f625b']), KR7: KR(st('#d3cfc6'), pa('#cdcac2'), '#dcd8cd', '#b5aba0', ['#8c847b']),
  KR8: KR(cof('#d6cfb6'), pa('#cfcab9'), '#e0dac8', '#c4ada0', ['#9b8f84']), KR9: KR(st('#c6cac9'), st('#c6cac9'), '#e2e4e3', '#a6a7a5', ['#8d9091']), KR10: KR(pa('#c9cccc'), pa('#c9cccc'), '#dcdedd', '#8f9190', ['#77797a']), KO5: KR(pa('#c9cccc'), pa('#c9cccc'), '#dcdedd', '#8f9190', ['#77797a']), KR11: KR(pa('#cfd1cf'), pa('#cfd1cf'), '#d0d2d0', '#8d8f8e', ['#5d6062']), KR12: KR(st('#c2c6c7'), st('#c2c6c7'), '#d8d9d6', '#989994', ['#6e7173']),
  KR13: KR(pa('#d0d2d0'), pa('#d0d2d0'), '#e0e1de', '#adaeab', ['#8f918f']), KR14: KR(st('#c4c8c9'), st('#c4c8c9'), '#d3d7d6', '#a3a6a5', ['#717577']), KR15: KR(st('#3d4142'), st('#3d4142'), '#a7bfae', '#adada8', ['#8f908c']), KR16: KR(st('#3f4446'), st('#3f4446'), '#dfe0de', '#a7a8a7', ['#85898b', '#c3272d']),
  KO1: KR(pa('#c6ac82'), pa('#c6ac82'), '#dfded9', '#c8c3b7', ['#8f8a86']), KO2: KR(pa('#d3cdc4'), pa('#d3cdc4'), '#e0d6cb', '#bda898', ['#8b6a5f']), KO4: KR(pa('#cdb27a'), pa('#cdb27a'), '#d4d2d4', '#b7b4b8', ['#8a878b']), KO6: KR(pa('#d3d3ce'), pa('#d3d3ce'), '#e4e1da', '#c0b3a5', ['#8b8683']), KO7: KR(pa('#cfcfca'), pa('#cfcfca'), '#e8e5dd', '#b9b3aa', ['#26282a']), KO8: KR(pa('#cfc8b5'), pa('#cfc8b5'), '#ddd5c0', '#c2b9a4', ['#8c8473']),
  KO9: KR(pa('#b9bfbb'), pa('#b9bfbb'), '#d6d2c6', '#b2a89f', ['#8d8f8c']), KO10: KR(st('#c9bfa8'), st('#c9bfa8'), '#dcd3bf', '#b9b1a2', ['#8d8678']), KO11: KR(st('#c3b08b'), st('#c3b08b'), '#dcd6c9', '#bcb5a6', ['#8a8277']), KO12: KR(pa('#a09682'), pa('#a09682'), '#d9cfae', '#8d8a85', ['#3b3734']), KO13: KR(cof('#5b6350'), pa('#d8cfb8'), '#d2b98f', '#d6cbb2', ['#b98a6c']), KO14: KR(pa('#cfc9b8'), pa('#cfc9b8'), '#ddd8c6', '#c6bfae', ['#8f897b']),
  KOT1: KR(st('#3e4244'), st('#3e4244'), '#9b9e9f', '#5f6163', ['#3f4143']), KR17: KR(st('#e3e4e1'), st('#e3e4e1'), '#dfe1df', '#9b9c9a', ['#2c2e30']), KR18: KR(pa('#dcdddb'), pa('#dcdddb'), '#e4e5e2', '#a5a6a5', ['#2a2c2e'], { pillar: '#e4e5e2' }), KR19: KR(cof('#8d9190'), st('#d9dad6'), '#dfe1df', '#9d9f9e', ['#8b8e8d'], { pillar: '#e2e4e2' }), KR20: KR(pa('#b7babb'), pa('#b7babb'), '#dfe1e0', '#a0a2a2', ['#33363a'], { pillar: '#34373a' }),
  KR21: KR(cof('#8d9190'), st('#dfe0dc'), '#e1e3e1', '#979a99', ['#8b8e8d'], { pillar: '#e4e6e4' }), KR22: KR(st('#dfe1df'), st('#dfe1df'), '#dde0de', '#a1a3a2', ['#8e9191'], { pillar: '#d9dcda' }), KR22A: KR(cof('#9a9b97'), st('#dcddd8'), '#dfe0dc', '#a7a49d', ['#6b4a3d'], { pillar: '#e3e4e0' }), KR23: KR(pa('#cdd0cf'), pa('#cdd0cf'), '#e2e4e2', '#a9a8a4', ['#7d8081'], { pillar: '#e6e8e6' }), KR24: KR(pa('#e1e2df'), pa('#e1e2df'), '#e6e7e4', '#a79a8b', null, { band: '#e6e7e4', pillar: '#e2e3e0' }), KRK1: KR(pa('#c9cccc'), pa('#c9cccc'), '#b7b0a4', '#b0b2b1', ['#2c2d2f']),
});
export const finish = (code, id) => ({ over: ['panel', '#c2c6c6'], side: ['panel', '#c2c6c6'], ...(SKIN[pre(id) + code] || FINISH[pre(id) + code]) });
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
