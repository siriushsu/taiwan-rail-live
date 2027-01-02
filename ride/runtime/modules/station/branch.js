// 支線與主線小站照實站畫：雨棚的型式、長度、位置、頂色，欄杆、鋪面、路燈、站名牌、椅子，還有對面那座月台。
// 造型看實站照片，雨棚起訖與頂色量自國土測繪中心正射影像（2023–2024 年版）。
// 由 ride-st6.js 蓋台鐵月台時呼叫；表裡沒有的站照原本的樣子。
(() => {
  "use strict";
  // at：[東, 北, 往終點方位]（TWD97 公尺）。其餘數字都是「從 at 往終點方向幾公尺」，
  // 所以往返兩個方向、共用同一座車站的別條線都對得上。
  // I＝島式或只有一側的月台；L／R＝兩側都有月台時，往終點方向的左邊、右邊。
  // P＝逐座月台列出來：r 是月台兩邊離 at 那股軌道幾公尺（往終點方向的右邊為正）。清單上沒有的月台不畫。
  // bridge＝天橋 [沿線位置, 從右幾公尺, 到右幾公尺, 顏色, { w 寬, roof 頂色, lift 電梯塔在右幾公尺, stairs [[右幾公尺, 往終點 1／往起點 -1]] }]；towers＝單獨的電梯塔。
  // over＝蓋在軌道上方的跨站站房 [起, 迄, 從右幾公尺, 到右幾公尺, 牆色, {…}]；hood＝蓋過軌道的整片大頂（pts 是斷面 [右幾公尺, 高]）；fins＝太原的白色折板柱。hall＝站房模型整棟往右挪幾公尺，或 [往右, 往終點, 1 轉半圈]，讓牆不壓進月台與軌道（station-halls.js 用）。
  // drop＝站房模型裡不要的塊 [起, 迄, 從右幾公尺, 到右幾公尺, 從多高, 到多高（離軌面）]，整個落在裡面的面才拿掉（station-halls.js 用）；flights＝站房是模型時另外補的樓梯 [從哪裡下來, 右幾公尺, 往終點 1／往起點 -1, 鋼梁色, 上端多高]，欄板是透明的、有踏階。
  const two = (a, b, o) => [{ r: a, ...o }, { r: b, ...o }];
  const MOSAIC = { steel: 0x5d92b0, under: 0xd3c8ac, rim: 0x8d6a4e }, ROUND = () => [[[.5, 0, 0, .24], [.5, 0, 3.05, .24], [.5, 0, 3.3, .42]]];
  const LED = { lamps: ["led", 24, 0xb9bfc0], sign: "green" }, LAMP = { lamps: ["lantern", 22], sign: "green" }, ELEV = { sign: "green", bench: ["black", [-60, -40, -20, 0, 20, 40, 60]], fence: ["glass", 0x9aa3a5] };
  const ARC = [[0, -.05, 3.45], [.25, 0, 3.85], [.5, 0, 4], [.75, 0, 3.85], [1, .05, 3.45]];
  const DRUM = { round: 1, square: null, tall: 3.8, steel: 0xd9d8d0, under: 0x5a5f60, roof: ARC }, CURVE = { steel: 0x8f9798, under: 0xb9bcb8, roof: ARC }, LEAF = { every: 9, steel: 0xe6e4da, under: 0xdfe6dc };
  const INNER = { steel: 0xd07a3a, under: 0xcfd6cf, rim: 0x5f8f74 }, FLARE = { bow: 1, steel: 0xe6e5df, under: 0xe0dfd8, skirt: [1, 0xc7a05a] }, CREAM = { steel: 0xd8caa4, under: 0xd6ceb4 }, BRICKY = { steel: 0xd9d0bb, skirt: [1, 0x9b5a48] }, PALE = { steel: 0xc3c8ca, under: 0xd3d6d4 };
  // 彰化：桁架托著往外翹的頂；第二月台白色方柱、綠色柱腳，第三月台藍色圓柱
  const TRUSS = { steel: 0xe6e2d3, under: 0xc8cac3, square: [[.5, 0, .56, 3.02]], skirt: [1, 0x3f6f4d] }, INDIGO = { steel: 0x2f5fb5, under: 0xc8cac3 };
  // 柳營：兩端往上翹的紅瓦頂
  const SWEEP = { steel: 0xe0d8c6, under: 0xcfc6b2, roof: [[0, -.3, 3.62], [.2, 0, 3.42], [.5, 0, 4.15], [.8, 0, 3.42], [1, .3, 3.62]] };
  // 林邊：一格白板、一格深灰板輪流
  const bars = (a, b) => Array.from({ length: Math.round((b - a) / 6) }, (_, i) => [a + i * 6, a + i * 6 + 6, "wye", i % 2 ? 0x7f8688 : 0xe6e8e4, PALE]);
  // 栗林到大慶的高架站：兩側各一片弧形鋼棚，中間是一排圓環天窗。c 開口中線、g 開口一半寬、L／R 兩側外緣（都是往終點方向的右邊幾公尺）
  const rings = (c, g, L, R, span, ring, legs, o) => ({ span, ring, gap: 3, every: ring, steel: 0x7d8589, under: 0x99a0a2, top: 0xc3c8c8, pts: [[L, 4], [L + 2.4, 5.8], [c - g - 2, 7.5], [c - g, 7.9], [c + g, 7.9], [c + g + 2, 7.5], [R - 2.4, 5.8], [R, 4]], legs: legs || [[L + 1.7, 0, L + 1.5, 5, ring / 2 - .4], [L + 1.7, 2.7, c - g - .8, 7.6, 0], [R - 1.7, 0, R - 1.5, 5, ring / 2 - .4], [R - 1.7, 2.7, c + g + .8, 7.6, 0]], ...o });
  const SITES = {
    7330: { at: [332969, 2773352, 164], seq: ["", "大華"], floor: "cement", I: { lamps: ["lantern", 24], sign: "green", bench: ["wood", [-60, -30]] } },
    7331: { at: [330457, 2771543, 272], seq: ["三貂嶺", "十分"], floor: "cement", I: { roofs: [[-26, -18.5, "arc", 0x74534b]], fence: ["bar", 0x7f888b], lamps: ["led", 17, 0xe2e5e4], sign: "penta", bench: ["wood", [-24, -21]] } },
    7332: { at: [328234, 2770545, 226], seq: ["大華", "望古"], floor: "cement", I: { roofs: [[-22, 43, "tree", 0xd0644e]], lamps: ["lantern", 14], hedge: [[-50, -27]], sign: "green", bench: ["wood", [-14, 2, 18, 34]] } },
    7333: { at: [327057, 2769817, 249], seq: ["十分", "嶺腳"], floor: "asphalt", I: { roofs: [[-26, -14, "arc", 0x7a5c4f]], fence: ["log", 0x7d6554], lamps: ["lantern", 22], sign: "penta", bench: ["wood", [-22, -17]], boxes: [-34.4, -32.8, -31] } },
    7334: { at: [325473, 2769326, 292], seq: ["望古", "平溪"], floor: "cement", I: { roofs: [[-57, -44, "arc", 0x7a5c4f]], fence: ["log", 0x7d6554], gate: [[-15, 9]], lamps: ["lantern", 21, 0xe6e7e4], sign: "penta", bench: ["wood", [-54, -49]] } },
    7335: {
      at: [324707, 2768825, 258], seq: ["嶺腳", "菁桐"], floor: "cement",
      L: { span: [-87, 33], w: 3.9, roofs: [[-4, 17, "arc", 0x6d3f45]], fence: ["log", 0x7d6554], gate: [[26, 10]], lamps: ["lantern", 18], sign: "penta", bench: ["wood", [0, 6, 12]] },
      R: { span: [-87, 35], w: 3.6, roofs: [[-20, 17, "arc", 0xcfc6a6]], fence: ["log", 0x55735c], lamps: ["lantern", 18], sign: "penta", bench: ["wood", [-15, -6, 3, 12]] }
    },
    7336: { at: [323051, 2768626, 261], seq: ["平溪", ""], floor: "cement", I: { lamps: ["iron", 16], sign: "penta", bench: ["wood", [-30, 8, 16, 24]], posts: [-35, 0xe0b32c] } },
    7361: { at: [330664, 2781237, 127], seq: ["瑞芳", "八斗子"], floor: "paver", I: { fence: ["bar", 0xdfe3e3], lamps: ["led", 16, 0x9aa2a4], sign: "sea", bench: ["stone", [-22, 22]] } },
    7362: { keep: true },
    3431: { at: [213532, 2632755, 86], seq: ["二水", "濁水"], floor: "asphalt", I: { roofs: [[-33, -20, "truss", 0x44554c]], fence: ["bar", 0x35503f], gate: [[-10, 7]], lamps: ["twin", 22, 0x7f95a3], sign: "green", bench: ["wood", [-30, -24]] } },
    3432: { at: [219953, 2636735, 73], seq: ["源泉", "龍泉"], floor: "cement", I: { roofs: [[-46, 1, "slab", 0x9b968b]], lamps: ["twin", 10, 0x8fa9b4], bushes: [3, 8, 19, 25, 31], sign: "green", bench: ["stone", [-40, -28, -16, -5]] } },
    3433: {
      at: [224521, 2636807, 110], seq: ["濁水", "集集"], floor: "asphalt",
      L: { span: [-57, 35], w: 3.7, roofs: [[14, 35, "wing", 0x93a89f]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["wood", [18, 25, 32]] },
      R: { span: [-47, 35], w: 4.4, roofs: [[-3, 35, "wing", 0x8f9ea8]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["wood", [2, 11, 20, 29]] }
    },
    3434: { at: [228084, 2635805, 87], seq: ["龍泉", "水里"], floor: "cement", I: { roofs: [[-20, 0, "gable", 0x6fae7f], [20, 40, "gable", 0x6fae7f]], lamps: ["plate", 13, 0xe6e7e4], sign: "green", bench: ["wood", [-15, -5, 25, 35]] } },
    3435: { at: [235043, 2634940, 55], seq: ["集集", "車埕"], floor: "cement", I: { roofs: [[-13, 8, "butterfly", 0xb56e52], [8, 21, "butterfly", 0xe9e9e4], [21, 30, "butterfly", 0xb56e52]], lamps: ["plate", 15, 0x9fc3cf], sign: "green", bench: ["wood", [-8, 2, 14, 25]], bushes: [-24, -30, 40, 52] } },
    3436: { at: [236343, 2636499, 27], seq: ["水里", ""], floor: "cement", I: { roofs: [[-19, 22, "row", 0xcf7a68]], fence: ["bar", 0xd6dadb], gate: [[-28, 6]], lamps: ["led", 15, 0xe6e7e4], sign: "green", bench: ["wood", [-14, -4, 8, 17]] } },
    1190: {
      at: [248305, 2744538, 60], seq: ["", "千甲"], floor: "stone",
      L: { span: [-186, 65], w: 7, roofs: [[-182, 40, "city", 0xe6e4d8]], lamps: ["led", 20, 0xb9bfc0], sign: "green" },
      R: { span: [-189, 73], w: 7, roofs: [[-182, 0, "city", 0xe6e4d8], [0, 60, "cityslim", 0xe6e4d8]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["blue", [-150, -120, -90, -60, -30, 0]] }
    },
    1191: { at: [250346, 2744361, 114], seq: ["北新竹", "新莊"], floor: "stone", both: { span: [-45, 50], w: 4.2, roofs: [[-43, 50, "brace", 0xdfe2e0, { steel: 0x5b5347 }]], fence: ["wall", 0xb9bab5], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["blue", [-30, -12, 8, 26]] } },
    1192: { at: [252226, 2742298, 166], seq: ["千甲", "竹中"], floor: "stone", both: { span: [-66, 31], w: 4.6, roofs: [[-60, 31, "brace", 0xdfe2e0, { steel: 0xe2d9bd }]], fence: ["wall", 0xb9bab5], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["black", [-45, -25, -5, 15]] } },
    1193: { at: [253159, 2741577, 101], seq: ["新莊", "上員"], floor: "stone", both: { span: [-73, 25], w: 5.4, roofs: [[-73, 17, "cream", 0xe4e6e3]], fence: ["wall", 0xb9bab5], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["black", [-55, -35, -15, 5]] } },
    1194: { at: [253978, 2744415, 356], seq: ["竹中", ""], floor: "band", I: { roofs: [[-68, 43, "round", 0xeceeec]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["black", [-45, -25, 5, 25]] } },
    1201: { at: [255651, 2741161, 126], seq: ["竹中", "榮華"], floor: "cement", I: { roofs: [[-38.5, 30, "bow", 0xd2584a]], fence: ["bar", 0xc3c8c8, 1.75], lamps: ["led", 22, 0xb9bfc0], sign: "brown", bench: ["stone", [-28, -12, 4, 20]] } },
    1202: { at: [258425, 2737908, 126], seq: ["上員", "竹東"], floor: "asphalt", I: { roofs: [[-36, 41.5, "arm", 0xd06a5c]], fence: ["slat"], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["iron", [-27, -9, 9, 27]] } },
    1203: {
      at: [259601, 2736799, 137], seq: ["榮華", "橫山"], floor: "cement",
      L: { span: [-105, 39], w: 6.6, roofs: [[-44, 37, "fold", 0x8f8f8a]], lamps: ["led", 18, 0xe6e7e4], bushes: [-94, -67, -54], sign: "green", bench: ["mix", [-26, -10, 8, 26]] },
      R: { span: [-54, 52], w: 4.6, roofs: [[-44, 15, "fold", 0xb9b29c]], lamps: ["led", 18, 0xe6e7e4], sign: "green", bench: ["mix", [-26, -10, 6]] }
    },
    1204: { at: [261912, 2734815, 101], seq: ["竹東", "九讚頭"], floor: "cement", I: { roofs: [[-39.5, 38, "arm", 0xcf5a4e]], fence: ["picket", 0x9b9588], gate: [[0, 4]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["green", [-30, -14, 14, 30]], boxes: [-6, -5] } },
    1205: { at: [263783, 2734805, 122], seq: ["橫山", "合興"], floor: "asphalt", I: { roofs: [[-51, 1, "vee", 0xc9b68c]], lamps: ["led", 24, 0xb9bfc0], bushes: [-54], sign: "green", bench: ["wood", [-42, -30, -18, -6]] } },
    1206: { at: [265756, 2734470, 56], seq: ["九讚頭", "富貴"], floor: "plank", I: { roofs: [[18, 37, "wood", 0x43403d]], fence: ["log", 0x42362d], gate: [[8, 6]], lamps: ["lantern", 24], sign: "green", bench: ["wood", [46, 56, 66]] } },
    1207: { at: [266966, 2734249, 134], seq: ["合興", "內灣"], floor: "cement", I: { roofs: [[-49, -31, "teal", 0xa8323c]], fence: ["picket", 0x9b9588], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["orange", [-44, -36]] } },
    1208: {
      at: [268485, 2733155, 156], seq: ["富貴", ""], floor: "cement",
      L: { span: [-69, 67], w: 3.6, fence: ["log", 0x8c8577], lamps: ["lantern", 24], sign: "green" },
      R: { span: [-69, 68], w: 5.4, roofs: [[-33, 55, "amber", 0x3a3d40]], gate: [[-5, 13]], fence: ["log", 0x8c8577], lamps: ["lantern", 20], sign: "green", bench: ["wood", [-22, 14, 30, 46]] }
    },
    4271: { at: [175355, 2534193, 65], seq: ["中洲", "沙崙"], floor: "paver", both: { span: [-67, 30], w: 6, roofs: [[-67, 26, "tilt", 0xf0e7d4]], fence: ["glass", 0x9aa3a5], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["blue", [-50, -30, -10, 10]] } },
    4272: { at: [176813, 2535990, 335], seq: ["長榮大學", ""], floor: "paver", I: { roofs: [[-76, 60, "flat", 0xa99b8d]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["black", [-50, -30, -10, 10, 30]] } },
    7140: { at: [333329, 2723455, 288], seq: ["蘇澳新", "冬山"], floor: "cement", I: { roofs: [[5, 16, "gable", 0x9c3b49, { steel: 0x8d9698 }]], lamps: ["lantern", 24], sign: "green", bench: ["stone", [8, 13]] } },
    7170: { at: [328443, 2732226, 2], seq: ["羅東", "二結"], floor: "cement", I: { roofs: [[-108, -60, "flat", 0x8fa5b0]], lamps: ["led", 20, 0xb9bfc0], sign: "green", bench: ["stone", [-96, -80, -66]] } },
    6200: {
      at: [297071, 2633236, 22], seq: ["南平", "豐田"], floor: "paver", both: { span: [-137, 114], w: 4.6, sign: "green", bench: ["black", [-100, -60, -20, 20, 60]] },
      hall: { span: [-137, 114], sky: [[-130, -108], [-104, -83], [-79, -58], [-20, -8], [-3, 9], [17, 28], [65, 79], [83, 104]], top: 0xd6d5cc, wall: 0xcfc6b2 }
    },
    // ── 宜蘭線 ──
    7180: { at: [328325.8, 2733484.7, 348.0], seq: ["中里", "宜蘭"], floor: "cement", P: [{ r: [1.7, 6.2], roofs: [[-83, -55, "tee", 0x8d8a82]], lamps: ["lantern", 22], sign: "green", bench: ["stone", 12] }], bridge: [[-110, -15, 4, 0x3f7f62, { roof: 0x4f9576, stairs: [[4, 1]] }]] },
    7200: { at: [327148.1, 2742383.1, 12.1], seq: ["宜蘭", "礁溪"], floor: "cement", P: two([-6.4, -1.8], [5.5, 9.6], { roofs: [[-43, 25, "tee", 0x8f8c84, { steel: 0xd3c7a2, cap: 1 }]], lamps: ["lantern", 22], sign: "green", bench: ["stone", 14] }), bridge: [[8, -16, 8, 0xc4cac6, { stairs: [[-4, 1], [7.5, -1]] }]] },
    7210: { at: [328401.0, 2746847.6, 37.1], seq: ["四城", "頂埔"], floor: "cement", P: two([-6.2, -1.8], [5.4, 10.1], { roofs: [[-85, 80, "tee", 0x85837d, { steel: 0x9a9790, ring: 0xc88f93, cap: 1 }]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 16] }), bridge: [[0, -14, 11, 0xd5d4cc, { w: 4, roof: 0x8f9292, lift: [-4, 7.8], stairs: [[-4, -1], [7.8, -1]] }]] },
    7220: { at: [331761.3, 2748738.2, 51.3], hall: 4.5, seq: ["礁溪", "頭城"], floor: "cement", P: two([-6.4, -1.8], [6.5, 11.1], { span: [-200, 23], roofs: [[-20, 22, "tee", 0x8d8a82, { steel: 0xb5cbb4 }]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 12] }), bridge: [[-22, -6, 14, 0xc4cac6, { stairs: [[-4.4, 1], [9, 1]] }]] },
    7230: { at: [333101.6, 2750415.8, 22.0], seq: ["頂埔", "外澳"], floor: "cement", P: two([1.8, 6.6], [10.4, 14.6], { roofs: [[-68, 52, "tee", 0x8f8c84, { steel: 0x5f8f78, cap: 1 }]], lamps: ["lantern", 22], sign: "green", bench: ["stone", 16] }), bridge: [[21, 1, 18, 0xd0d2cd, { roof: 0xb9bbb7, lift: [4.2], stairs: [[4.2, -1], [12.4, -1]] }]] },
    7240: { at: [335422.4, 2753165.6, 43.2], seq: ["頭城", "龜山"], floor: "cement", P: [{ r: [1.6, 6], roofs: [[-16, 12, "tee", 0x6f6d67, { steel: 0xa7a498 }]], lamps: ["lantern", 22], sign: "penta", bench: ["stone", 10] }], bridge: [[30, -11, 17, 0xa9c9b2, { roof: 0x7fb59a, stairs: [[3.8, -1]] }]] },
    7250: { at: [337756.7, 2755550.9, 63.6], seq: ["外澳", "大溪"], floor: "cement", P: two([1.8, 5.6], [14.7, 19.3], { roofs: [[-15, 10, "tee", 0x7b7972]], lamps: ["lantern", 22], sign: "penta", bench: ["stone", 10] }), bridge: [[-40, 3, 20, 0xc9ceca, { roof: 0xb7bbb6, stairs: [[3.7, 1], [16.8, 1]] }]] },
    7260: { at: [339857.6, 2759257.1, 49.7], hall: 1.1, seq: ["龜山", "大里"], floor: "cement", P: two([-6.4, -1.8], [5.4, 10], { roofs: [[-16, 19, "tee", 0x7f7d76, { steel: 0xd6ccb2, cap: 2 }]], fence: ["picket", 0x9b9588], lamps: ["lantern", 20], sign: "penta", bench: ["stone", 10] }), bridge: [[38, -5, 14, 0x3f8f6c, { roof: 0x4c9b78, stairs: [[-4.2, -1], [7.8, -1]] }]] },
    7270: { at: [343154.7, 2762397.1, 39.5], seq: ["大溪", "石城"], floor: "cement", P: [{ r: [1.8, 4.6], roofs: [[0, 22, "tee", 0x85837c, { steel: 0x8f9492, cap: 1 }]], lamps: ["lantern", 20], sign: "green", bench: ["stone", 8] }, { r: [12, 16.6], roofs: [[-60, 20, "wye", 0x5b7488, { steel: 0x9fb0b8 }]], fence: ["bar", 0x7f8d86], lamps: ["lantern", 22], sign: "green", bench: ["stone", 16] }], bridge: [[38, -16, 20, 0x6fa58b, { roof: 0xa9b3ad, stairs: [[3.2, -1], [14.3, -1]] }]] },
    7280: { at: [345448.0, 2763713.7, 65.8], seq: ["大里", "福隆"], floor: "cement", P: [{ r: [1.8, 5.4], roofs: [[-8, 11, "pitch", 0x8e3a35, { steel: 0xd9d4c6, under: 0xd6d0c0 }]], lamps: ["lantern", 20], sign: "penta", bench: ["stone", 6] }], bridge: [[-24, -8, 6, 0x4f9d92, { roof: 0x5cab9f, stairs: [[3.6, 1]] }]] },
    7290: { at: [345334.5, 2767850.2, 289.7], seq: ["石城", "貢寮"], floor: "cement", P: two([-10.3, -5.3], [1.8, 6.9], { roofs: [[-66, 53, "tee", 0x7d7b75, { every: 7.5, fat: .34, cap: 1 }]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 16] }), towers: [[-8.5, -7.8, 0x9fc0cf], [-8.5, 4.3, 0x9fc0cf]] },
    7300: { at: [341722.1, 2768497.7, 286.8], seq: ["福隆", "雙溪"], floor: "cement", P: [{ r: [1.8, 5.9], roofs: [[-40, 41, "tee", 0x5f6a73, { steel: 0x8fa3b0, under: 0xa3b2ba, bow: 1 }], [41, 56, "tee", 0xb9bbb6, { steel: 0x8fa3b0 }]], lamps: ["lantern", 22], sign: "green", bench: ["blue", 14] }], bridge: [[57, 0, 16, 0xcfd3d0, { roof: 0xc4c8c4, stairs: [[3.8, 1]] }]] },
    7320: { at: [335962.4, 2772531.0, 304.6], seq: ["雙溪", "三貂嶺"], floor: "cement", P: [{ r: [-6.4, -1.8], roofs: [[-14, 30, "tee", 0x7a7870, { steel: 0xb4cbb0, rim: 0x4f8a63 }]], fence: ["bar", 0x5f5c3f], lamps: ["lantern", 22], sign: "green", bench: ["stone", 12] }, { r: [6.8, 11.4], roofs: [[-65, 47, "tee", 0x7a7870, { steel: 0xb4cbb0, rim: 0x4f8a63 }]], fence: ["bar", 0x5f5c3f], lamps: ["lantern", 22], sign: "green", bench: ["stone", 16] }] },
    7350: { at: [333422.1, 2775644.9, 32.0], seq: ["三貂嶺", "瑞芳"], floor: "paver", P: [{ r: [1.8, 5.4], roofs: [[-80, 25, "pitch", 0xb9b390, MOSAIC], [50, 152, "pitch", 0xb9b390, MOSAIC]], lamps: ["lantern", 22], sign: "green", bench: ["wood", 14] }, { r: [-12.1, -6.5], roofs: [[-80, 25, "pitch", 0xb9b390, MOSAIC], [50, 92, "pitch", 0xb9b390, MOSAIC]], lamps: ["lantern", 22], sign: "green", bench: ["wood", 14] }], bridge: [[37, -21, 21, 0xe0dcc4, { stairs: [[3.6, -1], [-9.3, -1]] }], [29.5, -21, 24, 0xa9a08f, { w: 5, roof: 0xb7ab97 }]] },
    7380: { at: [326834.8, 2777355.6, 275.8], seq: ["瑞芳", "暖暖"], floor: "asphalt", P: two([-6.5, -1.8], [5.3, 10.1], { roofs: [[-55, 62, "tee", 0x85807a, { steel: 0xb4cbb0 }]], lamps: ["twin", 22, 0xb9bfc0], sign: "green", bench: ["stone", 16] }) },
    7390: { at: [324708.2, 2777302.7, 272.0], seq: ["四腳亭", "八堵"], floor: "cement", P: two([-6.4, -1.8], [4.8, 9.4], { roofs: [[-12, 32, "tee", 0x8f8a80, { steel: 0xaebb68 }]], fence: ["bar", 0x4f7f5f], lamps: ["lantern", 20], sign: "green", bench: ["stone", 12] }), bridge: [[34, -6, 9, 0xe3e5e1, { stairs: [[-4.2, -1], [7.2, 1]] }]] },
    // ── 北迴線 ──
    7010: { at: [311160.0, 2658766.0, 356.0], seq: ["花蓮", "景美"], floor: "cement", P: [{ r: [1.7, 6.3], roofs: [[-15, 25, "tee", 0x6f6e69], [25, 75, "tee", 0xa3bcae]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 14] }] },
    7020: { at: [312075.8, 2665171.5, 16.4], seq: ["北埔", "新城"], floor: "cement", P: [{ r: [1.8, 12], roofs: [[-44, 34, "twin", 0x6b6a65, { steel: 0xe6e7e2, under: 0xdcdcd4, skirt: [.95, 0x3f6a52], roof: [[.42, 0, 3.4], [1, -.3, 3.4]], square: [[.55, 0, .34], [.87, 0, .34]], rail: 0x4f8a6a }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 14] }] },
    7040: { at: [316625.2, 2674197.7, 10.1], seq: ["新城", "和仁"], floor: "cement", P: [{ r: [-5.9, -1.7], roofs: [[-91, -64, "post", 0x86837b, { steel: 0xd8d2c0 }], [-52, 27, "post", 0xaaa69b, { steel: 0xd8d2c0 }]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 14] }, { r: [5.7, 12.2], roofs: [[-53, 26, "post", 0xaaa69b, { steel: 0xd8d2c0 }]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 14] }] },
    7050: { at: [322378.1, 2681994.8, 33.4], seq: ["崇德", "和平"], floor: "cement", P: [{ r: [-6.4, -1.8], roofs: [[-40, 0, "post", 0x73726d, { steel: 0xe4e5e1 }]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 12] }, { r: [6.8, 16.5], roofs: [[-63, 0, "post", 0x8b8981, { steel: 0xe4e5e1 }]], lamps: ["led", 22, 0xb9bfc0], sign: "green", bench: ["stone", 12] }] },
    7070: { at: [327946.7, 2692215.3, 18.2], seq: ["和平", "武塔"], floor: "cement", P: [{ r: [1.7, 6.4], span: [-150, 225], roofs: [[137, 205, "post", 0x7f7f7b, { steel: 0xcdbf9f, under: 0xc2b79d, cap: 1 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 14] }] },
    7080: { at: [328649.6, 2705000.9, 352.4], seq: ["漢本", "南澳"], floor: "cement", P: two([-6.3, -1.8], [5.5, 10], { span: [-130, 80], roofs: [[-22, 0, "tee", 0xc9c8c1, { steel: 0xd9d8d0 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 8] }), bridge: [[-37, -8, 21, 0x2f5f42, { roof: 0x3b7050, stairs: [[-4.3, 1], [7.6, 1]] }]] },
    7090: { at: [331236.3, 2706538.1, 99.8], seq: ["武塔", "東澳"], floor: "asphalt", P: two([-6.9, -1.8], [5.9, 10.4], { roofs: [[-63, -28, "tee", 0x55585a], [-14, 12, "tee", 0x55585a]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 12] }), towers: [[-21, -4.4, 0xb9b8b0], [-21, 8.2, 0xb9b8b0]] },
    7110: { at: [335538.5, 2718280.4, 24.7], seq: ["東澳", "蘇澳新"], floor: "cement", P: [{ r: [1.8, 5.5], roofs: [[-105, -30, "tee", 0x8e9090]], lamps: ["led", 22, 0xb9bfc0], sign: "penta", bench: ["stone", 14] }, { r: [13.6, 18.2], roofs: [[-80, -35, "round", 0xb7b8b4, { steel: 0xc5c4bc, under: 0xc5c4bc }]], lamps: ["led", 22, 0xb9bfc0], sign: "penta", bench: ["stone", 14] }] },
    // ── 台東線 ──
    6010: { at: [264156.7, 2528990.9, 51.5], seq: ["臺東", "鹿野"], floor: "crazy", P: [{ r: [1.8, 5], roofs: [[-3, 7, "tee", 0x8b8982, { every: 6, steel: 0xb3b0a5 }]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 4] }] },
    6020: { at: [264065.4, 2534589.1, 355.9], hall: -4.4, seq: ["山里", "瑞源"], floor: "brick", P: [{ r: [1.8, 6.3], roofs: [[-45, 97, "timber", 0xbdb9ae]], lamps: ["iron", 22], sign: "green", bench: ["wood", 14] }, { r: [-10, -5.5], span: [-70, 90], roofs: [[-38, 77, "timber", 0xbdb9ae]], lamps: ["iron", 22], sign: "green", bench: ["wood", 14] }] },
    6030: { at: [266325.0, 2539428.9, 6.7], seq: ["鹿野", "瑞和"], floor: "cement", P: [{ r: [5.4, 9.3], roofs: [[-44, -17, "tee", 0x5f605c]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 10] }] },
    6040: { at: [266005.6, 2542070.0, 336.3], seq: ["瑞源", "關山"], floor: "cement", P: [{ r: [-4.4, -1.8], roofs: [[-18, 0, "tee", 0x9a968c]], lamps: ["lantern", 24], hedge: [[70, 88]], sign: "green", bench: ["stone", 8] }] },
    6050: { at: [266859.8, 2549341.7, 16.7], seq: ["瑞和", "海端"], floor: "asphalt", P: [{ r: [1.8, 7.5], roofs: [[-112, 66, "tee", 0x5d625f, { steel: 0xcdcdc6, under: 0xc7c7c0 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["black", 16] }] },
    6060: { at: [268163.7, 2555607.8, 356.4], seq: ["關山", "池上"], floor: "cement", P: [{ r: [-4.6, -1.8], lamps: ["lantern", 24], sign: "green", bench: ["stone", [-20, 10]] }] },
    6070: { at: [272481.3, 2558299.6, 53.2], seq: ["海端", "富里"], floor: "brick", P: [{ r: [6, 11.2], roofs: [[-49, 42, "tee", 0x8f8d86, { steel: 0x8a6f5c }], [42, 82, "tee", 0x4f5552, { steel: 0x8a6f5c }], [82, 130, "tee", 0x8f8d86, { steel: 0x8a6f5c }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["wood", 16] }, { r: [19, 22.1], span: [-36, 190], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["wood", [-20, 0, 20, 44, 68]] }] },
    6080: { at: [275433.7, 2564144.1, 27.9], seq: ["池上", "東竹"], floor: "paver", P: [{ r: [-6.8, -1.8], roofs: [[-95, 50, "twin", 0x7c8080, { steel: 0x585d60, under: 0xd9d0b4, round: 1, square: null }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["wood", 12] }, { r: [4.9, 9.5], roofs: [[-24, 27, "twin", 0x8a8d8c, { steel: 0x585d60, under: 0xd9d0b4, round: 1, square: null }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["wood", 12] }] },
    6090: { at: [278471.5, 2569333.3, 21.0], seq: ["富里", "東里"], floor: "cement", P: [{ r: [1.8, 6.3], roofs: [[-49, 26, "tee", 0x555a5a]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 14] }] },
    6100: { at: [281098.5, 2574484.7, 23.7], seq: ["東竹", "玉里"], floor: "cement", P: two([-6.4, -1.8], [4.9, 10.2], { span: [-155, 148], roofs: [[-37, 29, "wye", 0xd9d2b4, { steel: 0x8b9397 }]], fence: ["bar", 0xb9bfc0], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["black", 14] }) },
    6120: { at: [285271.4, 2591353.8, 21.1], seq: ["玉里", "瑞穗"], floor: "cement", P: [{ r: [1.8, 8.8], roofs: [[-49, 13, "tee", 0x9aa0ad, { fat: .17, every: 5, steel: 0xb9b6ab }]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 14] }] },
    6130: { at: [288454.9, 2599437.5, 355.3], seq: ["三民", "富源"], floor: "cement", P: two([1.8, 7], [14.6, 19.2], { roofs: [[-75, -66, "tee", 0xb9b7ae], [-66, -26, "tee", 0x7f8584], [-26, 54, "tee", 0xb9b7ae], [54, 94, "tee", 0x7f8584], [94, 103, "tee", 0xb9b7ae]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["black", 16] }) },
    6140: { at: [288811.5, 2608598.2, 10.0], seq: ["瑞穗", "大富"], floor: "cement", P: [{ r: [1.8, 6.7], roofs: [[-55, 82, "pitch", 0x74433c, { steel: 0xd8d2c4, under: 0xcfc7b6 }]], lamps: ["iron", 24], sign: "green", bench: ["wood", 16] }] },
    6150: { at: [289745.4, 2611449.5, 3.6], seq: ["富源", "光復"], floor: "gravel", P: [{ r: [1.8, 7.1], roofs: [[10, 32, "tee", 0x8d9893]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 8] }] },
    6160: { at: [292929.3, 2618141.8, 14.4], seq: ["大富", "萬榮"], floor: "cement", P: two([5, 9.6], [16.7, 21], { roofs: [[-130, -50, "wye", 0xa8aaa4, { steel: 0x6f7779 }], [-50, 24, "tee", 0x55585a, { steel: 0x8f8374 }], [24, 57, "wye", 0xa8aaa4, { steel: 0x6f7779 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["black", 16] }) },
    6170: { at: [292703.6, 2623194.5, 37.1], hall: 4.1, seq: ["光復", "鳳林"], floor: "crazy", P: [{ r: [1.8, 6.7], roofs: [[-50, 82, "tee", 0x8f8d80, { steel: 0x9d9a90 }]], lamps: ["lantern", 24], sign: "green", bench: ["stone", 16] }, { r: [13.3, 17.9], roofs: [[-50, 10, "tee", 0x8f8d80, { steel: 0x9d9a90 }]], fence: ["bar", 0x8f9798], lamps: ["lantern", 24], sign: "green", bench: ["stone", 16] }], bridge: [[-63, 2, 17, 0xe0e2dd, { stairs: [[4.2, -1], [15.4, -1]] }]] },
    6180: { at: [295532.7, 2627000.0, 25.1], seq: ["萬榮", "南平"], floor: "cement", P: [{ r: [1.8, 4.9], roofs: [[-80, -70, "tee", 0xb3afa2, { steel: 0xdcd8c9 }], [-70, 110, "tee", 0xa3a194, { steel: 0xdcd8c9, skirt: [1.3, 0xb99c90] }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["wood", 16] }, { r: [13.9, 19], roofs: [[-70, 110, "tee", 0x6f7471, { steel: 0xdcd8c9, skirt: [1.3, 0xb99c90] }]], fence: ["bar", 0x6f7779], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["wood", 16] }] },
    6190: { at: [296675.9, 2631003.7, 8.3], hall: [27, -26, 1], seq: ["鳳林", "林榮新光"], floor: "cement", P: [{ r: [1.7, 7.8], roofs: [[-40, 45, "tee", 0xb1aea3]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 14] }] },
    6210: { at: [300528.2, 2638333.9, 33.2], seq: ["林榮新光", "壽豐"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-70, 139], roofs: [[-34, 10, "tee", 0x6b6f6d], [10, 36, "tee", 0xa9aca8]], fence: ["bar", 0xb9bfc0], lamps: ["iron", 24], sign: "green", bench: ["stone", 14] }, { r: [6, 10.6], span: [-70, 117], roofs: [[-20, 46, "tee", 0xa9aca8]], fence: ["bar", 0xb9bfc0], lamps: ["iron", 24], sign: "green", bench: ["stone", 14] }] },
    6220: { at: [302022.1, 2640607.1, 33.3], seq: ["豐田", "平和"], floor: "paver", P: two([-7.6, -1.8], [7.1, 13.5], { roofs: [[-73, 96, "wye", 0xa3a59c, { steel: 0x5f4a40, under: 0x9ea19c }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["black", 16] }) },
    6230: { at: [303020.2, 2642121.6, 33.4], seq: ["壽豐", "志學"], floor: "cement", P: [{ r: [-5.6, -1.8], span: [-45, 45], roofs: [[8, 18, "tee", 0x55585a, { every: 9, steel: 0x9f7f68, cap: 2 }]], fence: ["bar", 0xb9bfc0], lamps: ["lantern", 22], sign: "green", bench: ["stone", [10, 16]] }] },
    6240: { at: [303890.1, 2644917.9, 15.3], seq: ["平和", "吉安"], floor: "cement", P: [{ r: [1.8, 7.6], roofs: [[-24, 28, "wye", 0xb7bab6, { steel: 0xe4e6e3 }], [48, 54, "tee", 0xc7c4b6, { cap: 2 }], [57, 63, "tee", 0xc7c4b6, { cap: 2 }], [70, 76, "tee", 0xc7c4b6, { cap: 2 }]], lamps: ["lantern", 22], sign: "green", bench: ["mix", 12] }, { r: [-5.6, -1.8], span: [-27, 83], lamps: ["lantern", 24], sign: "green" }] },
    6250: { at: [309283.2, 2651565.0, 53.4], seq: ["志學", "花蓮"], floor: "cement", P: [{ r: [1.8, 6.5], roofs: [[-125, 14, "wye", 0x97a8a2, { steel: 0x8fc7ae, under: 0xa9bdb4 }], [14, 43, "wye", 0x7f9791, { steel: 0x8fc7ae, under: 0xa9bdb4 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 16] }, { r: [-12, -7.7], span: [-153, 30], fence: ["bar", 0xb9bfc0], lamps: ["led", 24, 0xb9bfc0], sign: "green" }] },
    // ── 南迴線 ──
    5130: { at: [211383.1, 2470257.3, 145.9], seq: ["枋寮", "內獅"], floor: "cement", P: two([8.1, 13.9], [21.3, 26.5], { roofs: [[-57, 35, "wye", 0x4f7a78, { steel: 0x7f97a8, under: 0xa4b4ba, cap: 1 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["black", 14] }) },
    5140: { at: [213282.4, 2467508.3, 154.4], seq: ["加祿", "枋山"], floor: "cement", P: [{ r: [-6.4, -1.8], roofs: [[36, 80, "pitch", 0x8d8474, { posts: ROUND, square: null, steel: 0xa3c4b0, under: 0xcfc9b8, rim: 0xb5653c }]], lamps: ["led", 24, 0xb9bfc0], sign: "brown", bench: ["stone", 12] }, { r: [1.8, 6.4], roofs: [[16, 106, "pitch", 0x5f8478, { posts: ROUND, square: null, steel: 0xa3c4b0, under: 0xcfc9b8, rim: 0xb5653c }]], lamps: ["led", 24, 0xb9bfc0], sign: "brown", bench: ["stone", 14] }] },
    5160: { at: [214915.6, 2463185.3, 111.0], hall: 0.9, seq: ["內獅", "大武"], floor: "cement", P: [{ r: [-7.2, -1.8], roofs: [[-16, 75, "twin", 0x77756c, { steel: 0xe3e4de, under: 0xd9d9cf, skirt: [1.1, 0x86a894], rail: 0xd9dad3 }]], lamps: ["led", 24, 0xb9bfc0], sign: "brown", bench: ["stone", 14] }, { r: [6.7, 11.3], span: [-90, 130], roofs: [[-7, 85, "twin", 0x5f8478, { steel: 0xe3e4de, under: 0xd9d9cf, skirt: [1.1, 0x86a894], rail: 0xd9dad3 }]], lamps: ["led", 24, 0xb9bfc0], sign: "brown", bench: ["stone", 14] }] },
    // 枋野是號誌站，沒有月台
    5170: { at: [220833.9, 2464682.4, 47.5], seq: ["枋山", "大武"], none: true },
    5190: { at: [239767.1, 2474030.6, 46.0], seq: ["枋山", "瀧溪"], floor: "tan", P: [0x2470b4, 0x2c3338].map((steel, i) => ({ r: [[-6.4, -1.8], [5.9, 11.3]][i], roofs: [[-98, 81, "wye", 0xd6d7d0, { steel, under: 0xd9d4c6 }]], lamps: ["led", 24, 0xe3e6e6], sign: "green", bench: ["black", 16] })) },
    5200: { at: [244026.5, 2484594.5, 28.0], seq: ["大武", "金崙"], floor: "brick", P: [{ r: [1.8, 6.7], roofs: [[-59, 32, "gable", 0xc4c8c9, { steel: 0x6f4d36, under: 0xb08f6c }]], lamps: ["iron", 24], sign: "green", bench: ["wood", 14] }] },
    5210: { at: [246656.7, 2492388.3, 15.5], seq: ["瀧溪", "太麻里"], floor: "cement", P: two([-7.5, -1.8], [5.7, 12.5], { roofs: [[-34, 57, "twin", 0xd6d8d6, { steel: 0xb5d0bd, under: 0xd3d8d0 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 14] }) },
    5220: { at: [250477.7, 2502092.3, 38.1], seq: ["金崙", "知本"], floor: "tan", P: [0x27488a, 0xe2a31f].map((steel, i) => ({ r: [[-6.8, -1.8], [6.2, 12]][i], roofs: [[-92, 97, "sail", 0xeceae2, { steel }]], lamps: ["led", 24, 0xe3e6e6], sign: "green", bench: ["black", 16] })) },
    5240: { at: [259592.9, 2518222.4, 52.5], seq: ["知本", "臺東"], floor: "tan", P: [{ r: [1.8, 8.4], roofs: [[-104, -38, "post", 0x8f959a, { steel: 0x9d9b95 }], [-37, -25, "post", 0xb0403c, { steel: 0x9d9b95 }], [-24, 42, "post", 0x8f959a, { steel: 0x9d9b95 }]], lamps: ["led", 24, 0xb9bfc0], sign: "green", bench: ["stone", 16] }], bridge: [[-36, 4, 22, 0xb0353f, { roof: 0xb8414a, stairs: [[5.2, 1]] }]] },
    5230: { at: [256260.9, 2512179.3, 27.3], seq: ["太麻里", "康樂"], floor: "cement", P: two([1.8, 7.9], [14.9, 20.4], { roofs: [[-83, 97, "post", 0xb9bcb8, { steel: 0xdfe2dc, under: 0xc3c5c0, skirt: [1.4, 0x9fbca6] }]], lamps: ["led", 24, 0xe3e6e6], sign: "green", bench: ["black", 16] }) },
    // ── 縱貫線北段 ──
    "0910": { at: [324840.0, 2779520.6, 173.2], seq: ["基隆", "八堵"], P: [{ r: [1.8, 8.8], roofs: [[-150, -124, "twin", 0x8fa39a, DRUM], [-75, 59, "twin", 0x8fa39a, DRUM], [59, 150, "twin", 0xe2e4e0, DRUM]], ...LED, bench: ["blue", 18] }], floor: "paver" },
    "0940": { at: [320153.8, 2774634.2, 251.6], seq: ["七堵", "五堵"], floor: "cement", P: [{ r: [1.8, 6], roofs: [[-62, 134, "wye", 0xc9c7bd, { steel: 0x4f8a6c, under: 0xcfccc0, rim: 0xd9cfae }]], ...LED, bench: ["stone", 16] }, { r: [14, 18.6], roofs: [[-65, 125, "wye", 0x9a9d99, { steel: 0x4f8a6c, under: 0xcfccc0, rim: 0xd9cfae }]], ...LED, bench: ["stone", 16] }] },
    "0950": { at: [317371.8, 2774585.5, 232.9], seq: ["百福", "汐止"], floor: "cement", P: [{ r: [1.8, 7.8], roofs: [[-61, 104, "twin", 0xd9d5c6, { steel: 0x9cc3d4, under: 0xc9c8bf }]], ...LED, bench: ["blue", 16] }, { r: [16.5, 21.1], roofs: [[-62, 104, "twin", 0x8f9492, { steel: 0x9cc3d4, under: 0xc9c8bf }]], ...LED, bench: ["blue", 16] }] },
    "0970": { at: [315785.0, 2772993.6, 248.2], seq: ["汐止", "南港"], floor: "paver", P: [{ r: [1.8, 7.2], sign: "green", bench: ["blue", [-70, -40, -10, 20, 50, 80]] }, { r: [14.9, 19.5], sign: "green", bench: ["blue", [-70, -40, -10, 20, 50, 80]] }], hood: { span: [-86, 110], pts: [[-3.3, 5.3], [-1.6, 6.4], [3, 7.9], [9, 8.4], [15.2, 7.4], [20.4, 4.3]], every: 8, steel: 0x9cc4cf, under: 0xc3cbcb, top: 0xa9afad, legs: [[4.5, 0, 4.5, 8], [20, 0, 15.6, 7.3]], walls: [[20.3, 0, 4.4, 0xa3c7d2, 0xdfe8ea]] } },
    1030: { at: [294892.8, 2766312.6, 272.9], seq: ["板橋", "樹林"], floor: "paver", P: [{ r: [1.8, 7.2], roofs: [[-55, 57, "gable", 0xa9cbd9, { steel: 0x2f4f7d, under: 0xb9c4c8 }]], ...LED, bench: ["blue", 16] }] },
    1050: { at: [291240.4, 2763655.9, 241.4], seq: ["樹林", "山佳"], floor: "cement", P: [{ r: [1.7, 6.5], roofs: [[-15, 100, "wye", 0xe4e5e1, { steel: 0x5a463b, under: 0xc9c8c0 }], [100, 142, "wye", 0x9db0a2, { steel: 0x5a463b, under: 0xc9c8c0 }]], ...LED, bench: ["black", 16] }], over: [[-45, -16, -5, 14, 0xd3d5d2, { stairs: [[4.1, 1]] }]] },
    1060: { at: [289636.0, 2762802.5, 248.0], seq: ["南樹林", "鶯歌"], floor: "cement", P: [{ r: [1.7, 6], roofs: [[-100, -12, "wye", 0xc4c6c2, { steel: 0x4c5356 }], [12, 134, "wye", 0xc4c6c2, { steel: 0x4c5356 }]], ...LED, bench: ["black", 18] }, { r: [13.8, 19.7], roofs: [[-90, -12, "wye", 0xc4c6c2, { steel: 0x4c5356 }], [12, 136, "wye", 0xc4c6c2, { steel: 0x4c5356 }]], ...LED, bench: ["black", 18] }], over: [[-11, 11, -7, 25, 0x8fa0ab, { top: 0x5c6468 }]] },
    1075: { at: [283982.3, 2762791.8, 315.3], seq: ["鶯歌", "桃園"], floor: "cement", P: two([-5.9, -1.8], [6.6, 10.7], { roofs: [[25, 150, "wye", 0xd3d6d3, { steel: 0xb9bfc0, under: 0xd3d6d4 }]], ...LED, bench: ["blue", 18] }), over: [[-21, 15, -9, 14, 0xc9cdcb, { top: 0xb0b5b3 }]] },
    1090: { at: [276033.4, 2762730.4, 250.6], seq: ["桃園", "中壢"], floor: "cement", P: [{ r: [1.8, 7], roofs: [[-69, -60, "wye", 0xb9cbb9, INNER], [-34, -4, "wye", 0xb9cbb9, INNER], [19, 131, "wye", 0xb9cbb9, INNER]], ...LED, bench: ["blue", 16] }], bridge: [[1, -10, 14, 0x5f6568, { w: 4, roof: 0x5a5f60, stairs: [[4.4, 1]] }], [-57, -10, 14, 0x8f9798, {}]] },
    1105: { at: [271689.1, 2759485.0, 217.5], hall: -2, seq: ["中壢", "埔心"], floor: "cement", P: two([-6.4, -1.8], [5.7, 10.3], { roofs: [[-90, -17, "wye", 0xd3d6d3, { steel: 0xb9bfc0, under: 0xd3d6d4 }], [17, 90, "wye", 0xd3d6d3, { steel: 0xb9bfc0, under: 0xd3d6d4 }]], ...LED, bench: ["blue", 18] }), over: [[-16, 16, -9, 13, 0xd3d6d4, { top: 0xb0b5b3 }]] },
    1110: { at: [268542.2, 2756888.1, 221.1], seq: ["平鎮", "楊梅"], floor: "cement", P: two([-7.3, -1.8], [5, 10.5], { roofs: [[-86, 0, "tee", 0x9a9a95, { steel: 0xd8ccae, under: 0xcdc6b4 }], [16, 150, "tee", 0x9a9a95, { steel: 0xd8ccae, under: 0xcdc6b4 }]], ...LED, bench: ["stone", 16] }), over: [[1, 15, -10, 14, 0xe3e4e0, {}]] },
    1120: { at: [264793.8, 2756282.4, 273.4], seq: ["埔心", "富岡"], floor: "cement", P: two([1.8, 7.2], [14.5, 19.1], { roofs: [[-96, -12, "tee", 0xd3b5ac, FLARE], [13, 21, "tee", 0xd3b5ac, FLARE], [21, 41, "tee", 0xb0584e, FLARE], [41, 78, "tee", 0xd3b5ac, FLARE]], ...LED, bench: ["stone", 16] }), over: [[-10, 11, -3, 23, 0xe3e4e0, {}]] },
    1130: { at: [258366.0, 2758473.7, 257.5], seq: ["楊梅", "新富"], floor: "cement", P: two([-7.2, -1.8], [5.8, 11.1], { roofs: [[-48, 0, "wye", 0x8d9092, { steel: 0x7f95a6, under: 0xc9c3ac, rim: 0xd9cfae }], [1, 81, "wye", 0xb5835a, { steel: 0x7f95a6, under: 0xc9c3ac, rim: 0xd9cfae }], [81, 150, "wye", 0x8d9092, { steel: 0x7f95a6, under: 0xc9c3ac, rim: 0xd9cfae }]], ...LED, bench: ["blue", 16] }), bridge: [[-10, -12, 15, 0x8b857c, { w: 4, roof: 0x8d8a84 }]] },
    1140: { at: [256825.4, 2758145.2, 257.9], seq: ["富岡", "北湖"], floor: "cement", P: two([-4.2, -1.8], [6.4, 11.5], { roofs: [[-86, -50, "arm", 0x8d9092, { steel: 0x4f5d69, under: 0xb5bdbb, rim: 0x4d5356 }], [-50, 30, "arm", 0xc3d3da, { steel: 0x4f5d69, under: 0xb5bdbb, rim: 0x4d5356 }], [30, 115, "arm", 0x8d9092, { steel: 0x4f5d69, under: 0xb5bdbb, rim: 0x4d5356 }]], fence: ["bar", 0x8a6a4c], ...LED, bench: ["wood", 18] }) },
    1150: { at: [255650.5, 2757193.6, 212.0], seq: ["新富", "湖口"], floor: "cement", P: two([-7.3, -1.8], [6.1, 11.5], { roofs: [[-150, -119, "tee", 0x5d6163, { steel: 0xe9eae6, fat: .2, under: 0x6a6e6f }], [-119, 14, "tee", 0x9c9286, { steel: 0xe9eae6, fat: .2, under: 0x6a6e6f }]], ...LED, bench: ["blue", 16] }), over: [[15, 46, -10, 14, 0xb5aca0, { arch: 2.4, top: 0x9c9286 }]] },
    1160: { at: [254421.4, 2755012.2, 208.7], seq: ["北湖", "新豐"], floor: "cement", P: [{ r: [-7.5, -1.8], roofs: [[-78, -34, "tee", 0xdcdcd6, { steel: 0xcfccc2 }], [12, 103, "tee", 0xc9b8b0, { steel: 0xcfccc2 }]], ...LED, bench: ["stone", 16] }, { r: [5.9, 12.2], roofs: [[-85, -34, "tee", 0xdcdcd6, { steel: 0xcfccc2 }], [12, 103, "tee", 0xc9b8b0, { steel: 0xcfccc2 }]], ...LED, bench: ["stone", 16] }], over: [[-33, 2, -10, 15, 0xd9bfb2, { top: 0xdcdcd6 }]] },
    1170: { at: [249659.9, 2751288.9, 228.3], seq: ["湖口", "竹北"], floor: "cement", P: two([1.8, 6.4], [14, 18.2], { roofs: [[-76, -2, "tee", 0xd9cfb0, { steel: 0xd3ccb8 }], [29, 131, "tee", 0xd9cfb0, { steel: 0xd3ccb8 }]], ...LED, bench: ["stone", 16] }), over: [[0, 26, -10, 22, 0xc3c6c4, { top: 0x8f9492 }]] },
    1180: { at: [250936.2, 2747962.5, 214.4], seq: ["新豐", "北新竹"], floor: "cement", P: [{ r: [-7, -1.8], roofs: [[-150, -34, "post", 0xd9cfb0, { steel: 0x9aa89e }], [-34, -15, "post", 0x8fa096, { steel: 0x9aa89e }], [24, 55, "post", 0xa9d3c0, { steel: 0x9aa89e }]], ...LED, bench: ["stone", 16] }, { r: [5.1, 8.8], roofs: [[-150, -34, "gable", 0xd9cfb0, { steel: 0x8fa096 }], [-34, -15, "gable", 0x8fa096, { steel: 0x8fa096 }], [24, 55, "gable", 0xa9d3c0, { steel: 0x8fa096 }]], ...LED, bench: ["stone", 16] }], over: [[6, 23, -10, 13, 0xc3c6c3, { top: 0x4c545c, stairs: [[-4.4, -1], [7, -1]] }]] },
    1190: { at: [248310.1, 2744530.4, 240.4], hall: -.9, seq: ["竹北", "新竹"], floor: "cement", P: [{ r: [1.7, 7.5], roofs: [[-50, 1, "wye", 0xb5b9b7, { steel: 0x8f9798, under: 0x6b7173 }], [1, 124, "wye", 0xc9ccca, { steel: 0x8f9798, under: 0x6b7173 }]], ...LED, bench: ["blue", 18] }, { r: [15.1, 20.7], roofs: [[-39, 81, "wye", 0xc9ccca, { steel: 0x8f9798, under: 0x6b7173 }], [81, 150, "wye", 0xe0dcc9, { steel: 0x8f9798, under: 0x6b7173 }]], ...LED, bench: ["blue", 18] }], over: [[-80, -62, -7, 25, 0xc3c6c4, {}]] },
    1220: { at: [242742.9, 2742218.8, 248.1], seq: ["新竹", "香山"], floor: "cement", P: two([-7.3, -1.8], [6.7, 11.3], { roofs: [[-34, -5, "pitch", 0x9b5f4c, { steel: 0x8d7157, under: 0xcfc8b6 }], [-5, 83, "pitch", 0xb98b7c, { steel: 0x8d7157, under: 0xcfc8b6 }]], fence: ["wall", 0xb9a98c], ...LED, bench: ["stone", 16] }) },
    1230: { at: [241311.7, 2739520.9, 203.2], seq: ["三姓橋", "崎頂"], floor: "cement", P: two([-5.9, -1.8], [6.8, 11.6], { roofs: [[-143, -125, "gable", 0x6d6f6c, { steel: 0xdcd6c3, under: 0xcfcabb }], [-125, -46, "gable", 0xb5b2a6, { steel: 0xdcd6c3, under: 0xcfcabb }], [-20, 57, "gable", 0x6d6f6c, { steel: 0xdcd6c3, under: 0xcfcabb }]], ...LED, bench: ["stone", 16] }), bridge: [[-27, -4, 22, 0x5f9a78, { roof: 0xdfe0da, stairs: [[-3.9, -1], [9.2, -1]] }]], towers: [[-23, -4, 0xa4503f], [-23, 9.4, 0xa4503f]] },
    1240: { at: [237024.4, 2735111.7, 215.1], seq: ["香山", "竹南"], floor: "cement", P: [{ r: [-5.3, -1.8], span: [-20, 131], roofs: [[2, 20, "tee", 0xe4e5e0, { steel: 0x5f8f6c }]], ...LAMP, bench: ["blue", 8] }, { r: [9.1, 13.4], span: [-45, 160], roofs: [[-14, 9, "gable", 0x7a5c4f, { steel: 0xdfe3e6 }]], ...LAMP, bench: ["blue", 10] }], bridge: [[24, -6, 12, 0xc3c5bf, { roof: 0x5f9a78, stairs: [[-3.5, 1], [11, 1]] }]] },
    // ── 海岸線 ──
    2110: { at: [235648.4, 2727746.7, 248.0], seq: ["竹南", "大山"], floor: "cement", P: [{ r: [1.8, 6.3], span: [-50, 142], roofs: [[-3, 9, "tee", 0x6b6d69]], ...LAMP, bench: ["stone", 6] }], bridge: [[31, -16, 14, 0xb9bcb4, { roof: 0x5f9a78, stairs: [[4, -1]] }]] },
    2120: { at: [230118.5, 2726553.0, 210.0], seq: ["談文", "後龍"], floor: "cement", P: [{ r: [1.8, 8.4], span: [-76, 110], roofs: [[-10, 7, "tee", 0x6b6d69]], ...LAMP, bench: ["stone", 8] }, { r: [16.1, 20.7], span: [-76, 104], ...LAMP, bench: ["stone", [-40, 40]] }], bridge: [[25, -12, 20, 0xdfe2da, { roof: 0x5f9a78, stairs: [[5.1, -1], [18.4, -1]] }]] },
    2130: { at: [228457.8, 2723288.4, 214.9], seq: ["大山", "龍港"], floor: "paver", P: two([-8.7, -1.8], [7.8, 14.7], { sign: "green", bench: ["blue", [-60, -35, -10, 15, 40, 65]] }), hood: { span: [-78, 97], pts: [[-9.4, 4.3], [-3, 6.2], [3, 7.4], [9, 6.2], [14.5, 4.7]], every: 7, steel: 0xe6e8e6, under: 0xc9cecc, top: 0x9fb4b0, legs: [[-4.4, 0, -4.4, 5.7], [10.4, 0, 10.4, 5.7]], walls: [[-9, 0, 4.2, 0xc3cbcd, 0xa9c3d3], [14.2, 0, 4.6, 0xc3cbcd, 0xa9c3d3]] } },
    2140: { at: [225504.2, 2722814.6, 276.0], seq: ["後龍", "白沙屯"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-65, 155], roofs: [[0, 12, "post", 0xcfc8b4, { steel: 0xdcd6c3 }]], ...LAMP, bench: ["stone", 6] }, { r: [5.3, 9.9], span: [-150, 36], roofs: [[-34, -22, "post", 0xcfc8b4, { steel: 0xdcd6c3 }]], ...LAMP, bench: ["stone", 6] }], bridge: [[-2, -19, 10, 0x9b9184, { stairs: [[7.6, -1]] }]] },
    2150: { at: [220426.8, 2717615.6, 210.1], seq: ["龍港", "新埔"], floor: "cement", P: [{ r: [1.7, 7.6], span: [-100, 135], roofs: [[-14, 11, "tee", 0x5f6365], [31, 55, "tee", 0x7f8381]], lamps: ["lantern", 22], sign: "green", bench: ["stone", 10] }, { r: [16, 20], span: [-100, 130], roofs: [[1, 11, "tee", 0x5f6365]], lamps: ["lantern", 22], sign: "green", bench: ["stone", 8] }], bridge: [[13, -12, 21, 0xc9ccc4, { roof: 0x5f9a78, stairs: [[4.6, 1], [18, 1]] }]], towers: [[10, 4.6, 0x8d979c], [10, 18, 0x8d979c]] },
    2160: { at: [219146.9, 2714893.6, 192.9], seq: ["白沙屯", "通霄"], floor: "cement", P: [{ r: [1.8, 6.7], span: [-160, 37], roofs: [[-32, -17, "tee", 0x6b6d69]], ...LAMP, bench: ["stone", 8] }, { r: [-8.8, -5.2], span: [-160, 35], ...LAMP, bench: ["stone", [-60, 0]] }], bridge: [[2, -12, 15, 0xc9ccc4, { roof: 0x5f9a78, stairs: [[4.2, -1]] }]] },
    2170: { at: [217400.6, 2709525.5, 220.6], seq: ["新埔", "苑裡"], floor: "cement", P: [{ r: [1.8, 6.8], span: [-160, 60], roofs: [[-148, -50, "twin", 0xe0d6bb, CREAM], [-50, 17, "twin", 0x5f6365, CREAM], [17, 30, "twin", 0xe0d6bb, CREAM]], ...LAMP, bench: ["stone", 16] }, { r: [14.5, 19.1], span: [-160, 60], roofs: [[3, 30, "twin", 0xe0d6bb, CREAM]], ...LAMP, bench: ["stone", 14] }], bridge: [[32, -10, 21, 0xe3e5e1, { roof: 0xe3e5e1, stairs: [[4.3, 1], [16.7, 1]] }]] },
    2180: { at: [214629.6, 2704169.1, 202.9], seq: ["通霄", "日南"], floor: "cement", P: two([1.8, 5.7], [13.8, 18.4], { roofs: [[-127, 17, "post", 0x6b6d69, CREAM], [24, 68, "post", 0x6b6d69, CREAM]], ...LED, bench: ["stone", 16] }), bridge: [[19, -10, 19, 0xe3e5e1, { roof: 0xe3e5e1 }]], towers: [[21.6, 3.8, 0xb9c4c8], [21.6, 16, 0xb9c4c8]] },
    2190: { at: [214939.6, 2696912.4, 219.8], seq: ["苑裡", "大甲"], floor: "cement", P: two([-11.8, -5.5], [1.8, 7], { span: [-90, 125], roofs: [[-14, 40, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 14] }) },
    2220: { at: [206229.8, 2684274.1, 201.8], seq: ["臺中港", "沙鹿"], floor: "cement", P: [{ r: [1.7, 7], roofs: [[-114, -55, "pitch", 0xd4d3cb, { steel: 0xd9d4c4 }], [-49, -10, "pitch", 0xd4d3cb, { steel: 0xd9d4c4 }], [9, 57, "pitch", 0xd4d3cb, { steel: 0xd9d4c4 }]], ...LED, bench: ["stone", 16] }, { r: [14.3, 19.3], ...LED, bench: ["stone", [-60, -30, 30, 60]] }], bridge: [[-52, -9, 20, 0xc9ccc4, { w: 3.6, roof: 0x7fae92 }], [4, -20, 21, 0xc9ccc4, { w: 4, roof: 0xd6d8d4, stairs: [[4.3, -1], [16.8, -1]] }]], towers: [[-48.5, 16.8, 0xb9c4c8]] },
    2240: { at: [203593.3, 2676975.6, 195.4], seq: ["沙鹿", "大肚"], floor: "cement", P: [{ r: [1.8, 6.7], span: [-147, 102], roofs: [[-84, -17, "gable", 0xc4c7c3, { steel: 0x5f9a78 }], [-17, -4, "gable", 0x5f9a78, { steel: 0x5f9a78 }], [-4, 15, "gable", 0xc4c7c3, { steel: 0x5f9a78 }]], ...LED, bench: ["stone", 14] }], bridge: [[29, -13, 7, 0xc9ccc4, { w: 3.4, roof: 0xc4c7c3, stairs: [[4.2, -1]] }]] },
    2250: { at: [203483.9, 2672191.7, 171.0], seq: ["龍井", "追分"], floor: "cement", P: [{ r: [1.8, 11.6], roofs: [[-103, -42, "twin", 0xdcdcd4, { steel: 0xc9c5b8 }], [-42, 150, "twin", 0xb9bbb6, { steel: 0xc9c5b8 }]], ...LED, bench: ["stone", 18] }] },
    2260: { at: [206304.3, 2668407.6, 106.1], seq: ["大肚", "彰化"], floor: "cement", P: [{ r: [-6.6, -1.8], roofs: [[-113, 110, "tee", 0xc9cbc7, { steel: 0xc3c2ba }]], ...LED, bench: ["stone", 18] }, { r: [9.8, 15.7], roofs: [[-83, 141, "tee", 0xc9cbc7, { steel: 0xc3c2ba }]], ...LED, bench: ["stone", 18] }] },
    // ── 臺中線 ──
    3140: { at: [236581.8, 2726102.2, 222.7], seq: ["竹南", "豐富"], floor: "cement", P: two([-6.4, -1.8], [5.8, 10.4], { span: [-125, 103], roofs: [[-53, -3, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 14] }), bridge: [[18, -6, 11, 0xe6e8e6, { w: 3.2, roof: 0xdfe2e1, stairs: [[-4.1, -1], [8, -1]] }]], towers: [[21, -4.1, 0xa9bcc6], [21, 8, 0xa9bcc6]] },
    3150: { at: [232413.4, 2721969.2, 220.0], seq: ["造橋", "苗栗"], floor: "cement", P: [{ r: [-6.2, -1.8], span: [-160, 60], roofs: [[-133, -11, "wye", 0xe9eae6, { steel: 0xc3c8ca, under: 0xd9dcda }], [19, 42, "wye", 0xe9eae6, { steel: 0xc3c8ca, under: 0xd9dcda }]], fence: ["wall", 0x8fa0ab], ...LED, bench: ["blue", 18] }, { r: [5.9, 10.4], span: [-52, 160], roofs: [[-42, -11, "wye", 0xe9eae6, { steel: 0xc3c8ca, under: 0xd9dcda }], [19, 118, "wye", 0xe9eae6, { steel: 0xc3c8ca, under: 0xd9dcda }]], fence: ["wall", 0x8fa0ab], ...LED, bench: ["blue", 18] }], over: [[-10, 18, -13, 18, 0xd6d9d8, { H: 6.4, top: 0xa9afb0 }]] },
    3170: { at: [228869.9, 2712923.8, 215.1], seq: ["苗栗", "銅鑼"], floor: "cement", P: two([-6.4, -1.8], [5.9, 10.5], { span: [-155, 68], roofs: [[-65, -13, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 14] }), bridge: [[-9, -10, 14, 0xc3c5bf, { roof: 0xd6d8d4 }]] },
    // 苗栗：跨站大廳往北各一道樓梯下到月台，欄板是玻璃；第一月台雨棚已換成白色鐵皮，第二月台還是黃綠色瓦
    3160: {
      at: [232002.1, 2718083.4, 172.2], seq: ["豐富", "南勢"], floor: "cement",
      P: [{ r: [-6.6, -1.8], span: [-238, 54], roofs: [[-173, -61, "gable", 0xdfe3e5, { steel: 0x7d868b, under: 0xc9cdce }], [-18, 26, "gable", 0xdfe3e5, { steel: 0x7d868b, under: 0xc9cdce }]], ...LED, bushes: [-220, -206, -193, -180], bench: ["black", 14] },
        { r: [9.5, 15.1], span: [-232, 63], roofs: [[-171, -58, "gable", 0xcdcb9b, { steel: 0x7d868b, under: 0xb9bdbb, skirt: [1.1, 0x3f97a3], fat: .11 }], [-18, 29, "gable", 0xcdcb9b, { steel: 0x7d868b, under: 0xb9bdbb, skirt: [1.1, 0x3f97a3], fat: .11 }]], ...LED, bench: ["blue", 14] }],
      drop: [[-34, -19, -8, -3, 1, 7.3], [-34, -19, 10.8, 15.4, 1, 7.3]], over: [[-42, -18, -9, 34, 0x8f989c, { k: 6.5, H: 5, top: 0xe4e6e5, pane: 0x6f8f96 }]], flights: [[-42, -4.2, -1, 0xe6e8e6, 6.7], [-42, 12.3, -1, 0xe6e8e6, 6.7]], towers: [[-38, -4.2, 0xa9b0b2], [-38, 12.3, 0xa9b0b2]]
    },
    3180: { at: [228312.3, 2708903.7, 184.4], seq: ["南勢", "三義"], floor: "cement", P: [{ r: [-13, -7.3], span: [-135, 110], roofs: [[-47, 50, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 16] }, { r: [5.4, 10.2], span: [-137, 114], roofs: [[-47, 50, "tee", 0x5f6365]], ...LAMP, bushes: [-105, -78, 62, 100], bench: ["stone", 16] }], bridge: [[-51, -17, 11, 0xd6d8d4, { w: 3.4, roof: 0xb5b9b7, stairs: [[7.8, -1]] }]] },
    3190: { at: [227111.3, 2701623.4, 180.8], seq: ["銅鑼", "泰安"], floor: "cement", P: [...two([1.7, 6], [13.8, 19.7], { roofs: [[-55, -39, "post", 0x5f6365, { steel: 0xc9c7bf }], [-19, 45, "post", 0x5f6365, { steel: 0xc9c7bf }]], ...LED, bench: ["stone", 14] }), { r: [-14, -9], free: 1, span: [-47, 84], roofs: [[-21, 44, "wye", 0xe3e0d2, { steel: 0xe8e8e4, under: 0x9ea6a8 }]], fence: ["wall", 0xa5a49c], ...LED, bench: ["stone", 14] }], bridge: [[-27, -15, 23, 0xdfe1dd, { w: 3.4, roof: 0xcfd2ce, lift: [3.9, 16.8], stairs: [[3.9, -1], [16.8, -1]] }]] },
    3210: { at: [223802.9, 2691729.7, 199.8], seq: ["三義", "后里"], floor: "cement", P: [{ r: [1.8, 8], span: [-139, 120], roofs: [[-28, 34, "gable", 0xcfd0a6, { steel: 0x5f9a78, under: 0xd3d8c9 }]], ...LED, bench: ["blue", 14] }] },
    3220: { at: [222923.7, 2689288.5, 199.4], seq: ["泰安", "豐原"], floor: "cement", P: [{ r: [-6.3, -1.8], roofs: [[-93, 30, "post", 0xd9d9d3, BRICKY]], ...LED, bench: ["stone", 16] }, { r: [1.8, 9.4], roofs: [[-150, -92, "post", 0xc4c7c5, BRICKY], [-92, 18, "post", 0x5f6365, BRICKY]], ...LED, bench: ["stone", 16] }, { r: [16.6, 22.6], roofs: [[-97, 28, "post", 0x5f6365, BRICKY]], ...LED, bench: ["stone", 16] }], over: [[33, 41, -14, 24, 0xb9bdbd, { arch: 1.6, stairs: [[5.6, -1]] }]] },
    3240: { at: [220613.1, 2681034.0, 200.3], seq: ["豐原", "潭子"], floor: "cement", P: two([-7.9, -1.8], [6.2, 13.2], ELEV), hood: rings(2.2, 2.4, -8.6, 13, [-91, 92], 7) },
    3250: { at: [220127.4, 2678596.6, 184.7], seq: ["栗林", "頭家厝"], floor: "cement", P: two([-8.3, -1.8], [5.8, 12.2], { ...ELEV, roofs: [[-128, -84, "wye", 0xc3c8c8, { steel: 0x7d8589 }], [61, 122, "wye", 0xc3c8c8, { steel: 0x7d8589 }]] }), hood: rings(2, 2.2, -14.5, 18.5, [-83, 60], 10.5, [[-6.4, 0, -11, 6.6, 1.6], [-4, 0, -.9, 7.6, -1.6], [10.6, 0, 15, 6.6, 1.6], [8.2, 0, 4.9, 7.6, -1.6]]) },
    3260: { at: [219930.0, 2676688.4, 187.3], seq: ["潭子", "松竹"], floor: "cement", P: two([-6.6, -1.8], [6, 11.7], ELEV), hood: rings(2.1, 2.4, -7.4, 11.6, [-95, 87], 7) },
    3270: { at: [219727.5, 2675010.7, 187.2], seq: ["頭家厝", "太原"], floor: "cement", P: two([-6.4, -1.8], [7.1, 11.7], ELEV), hood: rings(2.65, 2.6, -7.2, 12.5, [-68, 116], 7) },
    3280: { at: [219503.5, 2673262.8, 187.2], seq: ["松竹", "精武"], floor: "cement", P: two([-10.9, -1.8], [5.5, 11.6], { ...ELEV, roofs: [[-70, -22, "wye", 0xc3c8c8, { steel: 0x7d8589 }], [88, 112, "wye", 0xc3c8c8, { steel: 0x7d8589 }]] }), hood: rings(1.85, 2.2, -17.2, 18.5, [-20, 86], 10, [[-7.4, 0, -12, 6.5, 1.6], [-5, 0, -.9, 7.6, -1.6], [9.7, 0, 15, 6.5, 1.6], [7.3, 0, 4.7, 7.6, -1.6]]), fins: [[-72, -6.4], [-72, 8.6], [114, -6.4], [114, 8.6]] },
    3290: { at: [219289.0, 2671588.6, 187.2], seq: ["太原", "臺中"], floor: "cement", P: two([-8, -1.8], [5.8, 11.8], ELEV), hood: rings(2, 2.4, -8.6, 12.6, [-90, 94], 7, null, { top: 0x8f9698 }) },
    3310: { at: [216120.2, 2669325.2, 245.6], seq: ["臺中", "大慶"], floor: "cement", P: two([-8.8, -1.8], [8.1, 14.6], ELEV), hood: rings(3.15, 2.8, -9.2, 15.4, [-68, 115], 6.8, null, { steel: 0xcfd4d6, under: 0xd9dddd, top: 0xd3d8d9 }) },
    3320: { at: [214304.4, 2668296.7, 236.6], seq: ["五權", "烏日"], floor: "cement", P: two([-7.7, -1.8], [6, 12.5], ELEV), hood: rings(2.1, 2.4, -8.4, 12.6, [-92, 92], 6.8) },
    3330: { at: [211610.6, 2667133.1, 277.1], seq: ["大慶", "新烏日"], floor: "cement", P: [{ r: [1.8, 6.7], roofs: [[-44, 21, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 14] }] },
    3350: { at: [208410.5, 2667729.5, 291.3], seq: ["新烏日", "彰化"], floor: "cement", P: [{ r: [1.6, 5.8], roofs: [[-117, 55, "tee", 0xe0e1dc, { steel: 0xcfcdc4 }], [75, 91, "tee", 0xa9ada9, { steel: 0xcfcdc4 }]], ...LED, bench: ["stone", 18] }, { r: [13.5, 18.6], roofs: [[-117, 55, "tee", 0xe0e1dc, { steel: 0xcfcdc4 }]], ...LED, bench: ["stone", 18] }], bridge: [[95, -18, 20, 0xd9dbd6, { w: 4, roof: 0xc9ccc8, lift: [3.7, 16] }]] },
    // 彰化：第一月台貼著站房，兩座島式月台；由北往南是藍色拱形桁架的人行天橋、月台樓梯天橋、電梯天橋，再過去一座窄的舊天橋
    3360: {
      at: [203039.3, 2664124.3, 210.4], seq: ["成功", "花壇"], floor: "cement",
      P: [{ r: [-6.3, -1.8], span: [-170, 90], roofs: [[-161, -108, "vee", 0x9a5f45, TRUSS], [-108, -23, "vee", 0x62393b, TRUSS], [5.5, 14, "vee", 0xd9cfae, TRUSS], [21, 62, "vee", 0x8a5341, TRUSS]], ...LED, bench: ["wood", 14] },
        { r: [1.8, 7.4], free: 1, span: [-180, 100], roofs: [[-142, -23, "vee", 0x62393b, TRUSS], [5.5, 14, "vee", 0x62393b, TRUSS], [21, 31, "vee", 0x62393b, TRUSS], [31, 47, "vee", 0x7c7f7b, TRUSS]], ...LED, bench: ["wood", 14] },
        { r: [13.6, 19.6], span: [-180, 100], roofs: [[-175, -142, "vee", 0xc6ca9c, INDIGO], [-142, -23, "vee", 0x62393b, INDIGO], [5.5, 14, "vee", 0x62393b, INDIGO], [21, 38, "vee", 0x8a5341, INDIGO], [38, 60, "vee", 0xc6ca9c, INDIGO]], ...LED, bench: ["wood", 14] }],
      bridge: [[-66.4, -21, 111, 0x6f97c4, { w: 6.4, roof: 0xc9ccbd, bow: [-21, 22, 72, 111] }], [-9, -6, 19, 0xb9b7a8, { w: 5.4, roof: 0x7d8060, stairs: [[-4, 1], [-4, -1], [4.6, 1], [4.6, -1], [16.9, 1], [16.9, -1]] }], [17.4, -5, 18, 0xd9cfae, { w: 3, roof: 0x9b9d9d }], [25, -8, 98, 0x6f574b, { w: 1.9, roof: 0x5f4c44, legs: [30, 52, 75] }]],
      towers: [[-66.4, -23.6, 0xdfe0dc, 10.6, 3.4], [-66.4, 113.2, 0xdfe0dc, 10.6, 3.4], [17.4, -4, 0xd9cfae, 10.6, 3.2], [17.4, 4.8, 0xd9cfae, 10.6, 3.2], [17.4, 17, 0xd9cfae, 10.6, 3.2]], flights: [[-64.6, -23.6, 1, 0x6f97c4, 6.7]]
    },
    // ── 縱貫線南段 ──
    3370: { at: [202928.7, 2657865.9, 158.9], seq: ["彰化", "大村"], floor: "cement", P: [{ r: [1.8, 7.8], span: [-125, 130], roofs: [[-7, 6, "gable", 0x7fae8c, { steel: 0x6f9a7c }], [6, 27, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 12] }, { r: [15.1, 19.7], span: [-142, 115], roofs: [[-7, 18, "gable", 0x7fae8c, { steel: 0x6f9a7c }]], ...LAMP, bench: ["stone", 12] }], bridge: [[-19, -10, 21, 0x6b6f70, { w: 3, roof: 0x5f6365, stairs: [[4.7, 1], [17.4, 1]] }]] },
    3380: { at: [205293.8, 2653992.9, 160.7], hall: -1.6, seq: ["花壇", "員林"], floor: "cement", P: two([-6.4, -1.8], [5.5, 10.1], { span: [-131, 92], roofs: [[-131, -28, "post", 0xdfe0da, { steel: 0xb5b7b3 }], [-28, -12, "post", 0xe6dfc6, { steel: 0xb5b7b3 }], [21, 33, "post", 0xe6dfc6, { steel: 0xb5b7b3 }], [33, 90, "post", 0xdfe0da, { steel: 0xb5b7b3 }]], ...LED, bench: ["blue", 18] }), over: [[-10, 19, -14, 16, 0xe9eae7, { H: 6, top: 0xb9b5a8 }]] },
    3400: { at: [206400.1, 2647144.7, 163.1], seq: ["員林", "社頭"], floor: "cement", P: [{ r: [-5, -1.8], span: [-155, 65], roofs: [[5, 19, "tee", 0xd9a49c, { steel: 0xcfccc2 }]], ...LED, bench: ["stone", 8] }, { r: [5.9, 9.7], span: [-95, 126], roofs: [[-47, -36, "tee", 0x5f6365], [5, 19, "tee", 0xd9a49c, { steel: 0xcfccc2 }], [19, 41, "gable", 0x8a6a4c, { steel: 0x6a4c38, under: 0xa9825f }]], ...LED, bench: ["wood", 10] }], bridge: [[1, -8, 12, 0xe6e8e6, { roof: 0xdfe6dc, stairs: [[-3.4, -1], [7.8, -1]] }]], towers: [[3.7, -3.4, 0xb9d3bf], [3.7, 7.8, 0xb9d3bf]] },
    3410: { at: [207292.7, 2643551.6, 167.6], seq: ["永靖", "田中"], floor: "cement", P: [{ r: [-5.7, -1.8], span: [-108, 150], roofs: [[-42, 32, "tee", 0xd9cf9f, { steel: 0xcfccc2 }], [42, 117, "tee", 0xa9a488, { steel: 0xcfccc2 }]], ...LED, bench: ["stone", 16] }, { r: [5.7, 10.7], span: [-108, 150], roofs: [[-42, 10, "tee", 0xd9cf9f, { steel: 0xcfccc2 }], [46, 117, "tee", 0xa9a488, { steel: 0xcfccc2 }]], ...LED, bench: ["stone", 16] }], bridge: [[38, -11, 11, 0xe3e5e1, { roof: 0xe3e5e1, stairs: [[8.2, -1]] }]] },
    3450: { at: [210720.6, 2628464.5, 230.7], seq: ["二水", "石榴"], floor: "cement", P: [{ r: [1.8, 7.6], span: [-150, 100], roofs: [[-91, -22, "post", 0x8a4a42, { steel: 0xcfcabb, skirt: [1.2, 0xb0584e] }], [-22, -9.5, "post", 0xcfcabb, { steel: 0xcfcabb, skirt: [1.2, 0xb0584e] }]], hedge: [[42, 96]], ...LAMP, bench: ["stone", 14] }], bridge: [[-7, -16, 7, 0xcfcabb, { roof: 0xb9b5a8, stairs: [[4.7, 1]] }]] },
    3460: { at: [207158.4, 2625380.0, 223.1], seq: ["林內", "斗六"], floor: "cement", P: two([-6.4, -1.8], [5, 9.6], { span: [-130, 110], roofs: [[-29, 3, "arm", 0x55595c, { steel: 0x8a7a68, under: 0xa9a196 }]], ...LAMP, bench: ["stone", 10] }), bridge: [[6, -10, 11, 0xe3e5e1, { w: 3.6, roof: 0x55595c }]] },
    3490: { at: [196024.7, 2615206.7, 189.0], seq: ["斗南", "大林"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-150, 70], roofs: [[-7, 10, "post", 0xe6e7e2, { steel: 0xd3d3cc }]], bushes: [-100, -85, -70, -55, -40, 40, 55], ...LAMP, bench: ["stone", 8] }, { r: [5.6, 10.2], span: [-150, 70], roofs: [[-10, 22, "tee", 0x7a3a34, { steel: 0xd3d3cc }]], bushes: [-100, -85, -70, -55, -40, 45, 60], ...LAMP, bench: ["stone", 10] }], bridge: [[26, -7, 12, 0xe9eae7, { roof: 0xa4503f, stairs: [[-4.1, 1], [7.9, 1]] }]] },
    4050: { at: [194480.6, 2610920.2, 222.4], hall: -3.5, seq: ["石龜", "民雄"], floor: "cement", P: [{ r: [1.8, 8], roofs: [[-34, 5, "gable", 0xa59d92, CURVE], [27, 93, "gable", 0xa59d92, CURVE]], ...LED, bench: ["stone", 14] }, { r: [-9.8, -5.4], span: [-60, 150], roofs: [[-33, 0, "tee", 0x8a5248], [46, 93, "tee", 0x8a5248]], ...LED, bench: ["stone", 14] }, { r: [16.8, 21.4], roofs: [[-34, 5, "gable", 0x9a9d99, { steel: 0xa87f58, under: 0xb08a62 }], [27, 93, "gable", 0x9a9d99, { steel: 0xa87f58, under: 0xb08a62 }]], fence: ["picket", 0xa87f58], ...LED, bench: ["wood", 14] }], over: [[6, 26, -14, 26, 0xb5beb6, { top: 0x9fb0a6 }]] },
    4060: { at: [191980.9, 2605883.2, 194.4], seq: ["大林", "嘉北"], floor: "cement", P: two([-7.2, -1.8], [5.3, 11.3], { roofs: [[-102, -9, "gable", 0xe6e1cf, { steel: 0xe6e8e6, under: 0xb08a62 }], [12, 75, "gable", 0x9a9d99, { steel: 0xe6e8e6, under: 0xb08a62 }], [75, 150, "gable", 0xe6e1cf, { steel: 0xe6e8e6, under: 0xb08a62 }]], ...LED, bench: ["wood", 18] }), over: [[-5, 11, -22, 22, 0xc3c6c3, { top: 0xb5b9b7 }]] },
    4070: { at: [193668.4, 2599742.4, 167.6], seq: ["民雄", "嘉義"], floor: "cement", P: two([-5.5, -1.8], [6.3, 10.7], { roofs: [[-33, -21, "wing", 0x5f6365, { steel: 0xe6e8e6 }], [21, 28, "wing", 0x5f6365, { steel: 0xe6e8e6 }]], ...LED, bench: ["blue", 8] }), over: [[-19, 20, -9, 13, 0xcfd1cd, { top: 0xc3c6c3, stairs: [[-3.6, -1], [8.5, -1]] }]] },
    4090: { at: [188651.1, 2592439.8, 220.2], seq: ["嘉義", "南靖"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-36, 140], roofs: [[-33, -24, "tee", 0xd6d4ca, { steel: 0xd8caa4 }]], fence: ["bar", 0xe6e8e6], ...LAMP, bench: ["stone", 8] }, { r: [5.7, 10.3], span: [-137, 24], roofs: [[-45, -31, "tee", 0xd6d4ca, { steel: 0xd8caa4 }], [-28, -14, "tee", 0x8f9492, { steel: 0xd8caa4 }]], fence: ["bar", 0xe6e8e6], ...LAMP, bench: ["stone", 8] }], bridge: [[1, -8, 12, 0xd8cfae, { w: 3, roof: 0xa4503f, stairs: [[-4.1, -1], [8, -1]] }]] },
    4100: { at: [187334.9, 2590171.2, 191.5], seq: ["水上", "後壁"], floor: "cement", P: two([-6.4, -1.8], [5.2, 10.2], { span: [-142, 53], roofs: [[-31, -21, "pitch", 0x8e3a35, { steel: 0xcfcabb }]], ...LAMP, bench: ["stone", 6] }), bridge: [[-5, -8, 21, 0xd8cfae, { stairs: [[-4.1, -1], [7.7, -1]] }]] },
    4110: { at: [184610.3, 2584971.3, 210.1], hall: -2.3, seq: ["南靖", "新營"], floor: "cement", P: two([-6.4, -1.8], [5.2, 9.8], { span: [-150, 100], roofs: [[-26, -1, "post", 0x5f6365, { steel: 0xe6e5df, skirt: [1, 0x8f9798] }]], bushes: [10, 20, 30, 40, 50, 60], ...LAMP, bench: ["stone", 8] }), bridge: [[-39, -8, 17, 0xcdd6bb, { w: 3, roof: 0xcdd6bb, stairs: [[-4.1, 1], [7.5, 1]] }]] },
    4130: { at: [180705.7, 2575151.2, 180.8], seq: ["新營", "林鳳營"], floor: "cement", P: [{ r: [-5.2, -1.8], span: [-120, 120], roofs: [[-39, -14, "pitch", 0xa4473c, SWEEP]], ...LAMP, bench: ["stone", 8] }, { r: [5.7, 9.6], span: [-120, 120], roofs: [[-39, -14, "pitch", 0xa4473c, SWEEP]], bushes: [18, 32, 46, 60, 74, 88, 102], ...LAMP, bench: ["stone", 8] }], bridge: [[0, -9, 11, 0xe9eae7, { stairs: [[-3.5, -1], [7.6, -1], [-3.5, 1]] }]] },
    4140: { at: [180544.1, 2571307.6, 184.3], seq: ["柳營", "隆田"], floor: "cement", P: two([1.8, 7.3], [14.4, 19], { roofs: [[-29, 9, "pitch", 0x9b4a42, { steel: 0xe6e5df, under: 0xd6d3c8, skirt: [1.3, 0xa85a48] }]], bushes: [40, 55, 72], ...LAMP, bench: ["stone", 12] }), bridge: [[22, 1, 20, 0xc9ccc4, { roof: 0x9b4a42, stairs: [[4.5, -1], [16.7, -1]] }]] },
    4160: { at: [180509.7, 2563569.0, 182.2], seq: ["隆田", "善化"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-65, 120], roofs: [[-39, -20, "gable", 0x8a4a42, { steel: 0x4c5356 }], [3, 22, "gable", 0x8a4a42, { steel: 0x4c5356 }]], fence: ["bar", 0x8f9798], ...LAMP, sign: "brown", bench: ["wood", 8] }, { r: [5.7, 10.3], span: [-65, 150], roofs: [[-2, 16, "gable", 0x8a4a42, { steel: 0x4c5356 }], [25, 45, "gable", 0x8a4a42, { steel: 0x4c5356 }]], fence: ["bar", 0x8f9798], ...LAMP, sign: "brown", bench: ["wood", 8] }] },
    4180: { at: [178500.2, 2556329.4, 189.9], seq: ["善化", "新市"], floor: "cement", P: two([-5.9, -1.8], [5.6, 8.8], { span: [-62, 75], roofs: [[-62, -20, "wing", 0x6f767a, { steel: 0xb09a80, under: 0xc3b8a6 }], [6, 30, "wing", 0x6f767a, { steel: 0xb09a80, under: 0xc3b8a6 }]], fence: ["bar", 0x7f9a80], ...LED, bench: ["blue", 14] }), over: [[-19, 5, -13, 15, 0xe3e7df, { top: 0x55606c }]] },
    4190: { at: [177226.2, 2552009.9, 229.1], hall: -3.9, seq: ["南科", "永康"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-100, 160], roofs: [[-78, -31, "post", 0xe3e4df, { steel: 0xa9cdb9 }], [43, 155, "post", 0xe0d9c3, { steel: 0xa9cdb9 }]], ...LED, bench: ["stone", 16] }, { r: [10.5, 14.7], span: [-100, 160], roofs: [[-82, -24, "post", 0xe3e4df, { steel: 0xa9cdb9 }], [44, 155, "post", 0xe0d9c3, { steel: 0xa9cdb9 }]], ...LED, bench: ["stone", 16] }], bridge: [[39, -9, 15, 0xc9ccc4, { w: 3.2, roof: 0xd6d8d4, stairs: [[-4.1, -1], [12.6, -1]] }]] },
    4200: { at: [173534.5, 2548785.7, 228.8], seq: ["新市", "大橋"], floor: "cement", P: [{ r: [-6.2, -1.8], span: [-185, 121], roofs: [[-135, -24, "gable", 0xddd8bb, { steel: 0x8e979b }], [84, 102, "gable", 0xddd8bb, { steel: 0x8e979b }]], ...LED, bench: ["stone", 16] }, { r: [5.9, 11.9], span: [-184, 127], roofs: [[-136, -15, "gable", 0xddd8bb, { steel: 0x8e979b }], [88, 111, "gable", 0xddd8bb, { steel: 0x8e979b }]], ...LED, bench: ["stone", 16] }], bridge: [[80, -7.5, 11.5, 0xd3d5d0, { w: 3.4, roof: 0xd6d9d6, stairs: [[-4.2, -1], [9.2, -1]] }]] },
    4210: { at: [170494.2, 2546641.6, 213.8], hall: -1.6, seq: ["永康", "臺南"], floor: "cement", P: two([-6.4, -1.8], [5.7, 10.3], { span: [-20, 122], roofs: [[-18, 47, "tee", 0x9fa19d], [55, 100, "tee", 0x9fa19d]], ...LED, bench: ["stone", 14] }), bridge: [[51, -10, 14, 0xc9ccc4, { w: 3.4, roof: 0xb5b9b7 }]] },
    4250: { at: [171206.5, 2537078.5, 154.2], seq: ["臺南", "仁德"], floor: "cement", P: [{ r: [1.8, 6.4], span: [-60, 160], roofs: [[-58, -23, "wye", 0xd9d4bd], [-23, 28, "wye", 0x8d9092], [48, 130, "wye", 0x8d9092]], ...LED, bench: ["wood", 16] }, { r: [-10, -5.8], span: [-62, 160], roofs: [[-60, 20, "wye", 0xa9aca8], [48, 86, "wye", 0xa9aca8]], ...LED, bench: ["wood", 16] }], bridge: [[44, -12, 22, 0xc9ccc4, { w: 3.4, roof: 0xb5b9b7, stairs: [[4.1, -1]] }]] },
    4260: { at: [172099.5, 2536003.1, 131.5], seq: ["保安", "中洲"], floor: "cement", P: two([-6.4, -1.8], [5.5, 10.1], { span: [-83, 117], roofs: [[-57, -18, "arm", 0xd9cf9f, { steel: 0x2c3f5f, under: 0x5a463b }], [6, 28, "arm", 0xd9cf9f, { steel: 0x2c3f5f, under: 0x5a463b }]], ...LED, bench: ["blue", 14] }), bridge: [[0, -15, 13, 0x5f8fb0, { w: 6, roof: 0xd9cf9f, stairs: [[-4.1, -1], [7.8, -1]] }]], towers: [[5, -4.6, 0xb9d3bf], [5, 8.4, 0xb9d3bf]] },
    4290: { at: [173483.4, 2531005.6, 169.2], seq: ["中洲", "路竹"], floor: "cement", P: [{ r: [6.1, 10.7], span: [-150, 90], roofs: [[-150, -48, "twin", 0xe0ddd0], [-48, -13, "twin", 0x5f6365], [10, 53, "twin", 0x5f6365], [53, 88, "twin", 0xe0ddd0]], ...LED, bench: ["stone", 18] }, { r: [18.2, 22.8], span: [-142, 95], roofs: [[-142, 90, "post", 0xe0ddd0, { steel: 0xc0a678 }]], ...LED, bench: ["stone", 18] }], bridge: [[1, 6, 26, 0xe3e5e1, { w: 3.4, roof: 0xe3e5e1, stairs: [[8.4, -1]] }]] },
    4300: { at: [174742.4, 2528291.9, 146.9], seq: ["大湖", "岡山"], floor: "cement", P: [{ r: [1.8, 6.4], span: [-160, 46], roofs: [[-55, -13, "tee", 0x5f6365], [7, 18, "tee", 0x5f6365]], ...LAMP, bench: ["stone", 14] }, { r: [-11, -6.2], span: [-160, 20], roofs: [[-53, -13, "tee", 0xe6dfc6]], ...LAMP, bench: ["stone", 14] }], bridge: [[1, -13, 21, 0xe6dfc6, { w: 3.6, roof: 0xe6dfc6, stairs: [[4.1, -1], [-8.6, -1]] }]] },
    4320: { at: [179179.7, 2518001.1, 154.2], hall: 1.7, seq: ["岡山", "楠梓"], floor: "cement", P: [{ r: [1.6, 11.3], roofs: [[-40, -20, "twin", 0xe3e4df, { steel: 0xd3d5d2 }], [14, 75, "twin", 0xe3e4df, { steel: 0xd3d5d2 }]], ...LED, bench: ["stone", 16] }, { r: [19.8, 24.4], roofs: [[-40, -20, "twin", 0xe3e4df, { steel: 0xd3d5d2 }], [14, 75, "twin", 0xe3e4df, { steel: 0xd3d5d2 }]], ...LED, bench: ["stone", 16] }], over: [[-19, 13, -1, 28, 0xc3cbbd, { top: 0x9fb59a }]] },
    // ── 屏東線 ──
    4450: { at: [187408.9, 2504602.0, 77.8], hall: 4.2, seq: ["鳳山", "九曲堂"], floor: "cement", P: [{ r: [1.8, 5.9], span: [-150, 45], roofs: [[-34, 27, "post", 0x5f6365, { steel: 0x9b938a }]], ...LAMP, bench: ["stone", 12] }, { r: [9.5, 14], span: [-150, 45], roofs: [[-33, 24, "post", 0x5f6365, { steel: 0x9b938a }]], ...LAMP, bench: ["stone", 12] }] },
    4460: { at: [190514.6, 2506303.2, 12.1], seq: ["後庄", "六塊厝"], floor: "cement", P: two([-6.8, -1.8], [7.7, 13], { roofs: [[-25, 42, "twin", 0x5f6365, { steel: 0xd8caa4, round: 1, square: null }]], ...LED, bench: ["stone", 14] }), bridge: [[58, -18, 24, 0x9fb0b8, { w: 3.4, roof: 0xd6d8d4, stairs: [[-4.4, -1], [10, -1]] }]], towers: [[61.6, -4.3, 0x9fb0b8], [61.6, 10.2, 0x9fb0b8]] },
    4470: { at: [195005.0, 2507366.3, 74.8], seq: ["九曲堂", "屏東"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-150, 20], roofs: [[-36, -8, "tee", 0xe3e4df, { steel: 0xd3d3cc }]], fence: ["bar", 0xe6e8e6], ...LAMP, bench: ["stone", 10] }, { r: [6.2, 10.8], span: [-44, 20], roofs: [[-28, -1, "tee", 0xe3e4df, { steel: 0xd3d3cc }]], fence: ["bar", 0xe6e8e6], ...LAMP, bench: ["stone", 10] }], bridge: [[1, -10, 12, 0xc3c5bf, { stairs: [[-4.1, 1], [8.5, 1]] }]] },
    5010: { at: [198902.5, 2505865.5, 148.6], seq: ["屏東", "麟洛"], floor: "cement", P: [{ r: [-5.9, -1.8], span: [-160, 20], roofs: [[-23, 4, "round", 0xd9dfd3, LEAF]], fence: ["wall", 0xb9bcb8], ...LED, bench: ["stone", 12] }, { r: [5.8, 10.7], span: [-160, 20], roofs: [[-40, 4, "round", 0xe6e4da, LEAF]], fence: ["wall", 0xb9bcb8], ...LED, bench: ["stone", 12] }] },
    5020: { at: [200084.0, 2503919.2, 149.3], seq: ["歸來", "西勢"], floor: "cement", P: [{ r: [-6.4, -1.8], span: [-160, 18], roofs: [[-50, -37, "gable", 0xe0e2de]], fence: ["wall", 0xb9bcb8], ...LED, bench: ["blue", 8] }, { r: [6.6, 11.2], span: [-160, 18], roofs: [[-46, -12, "gable", 0xe0e2de]], fence: ["wall", 0xb9bcb8], ...LED, bench: ["blue", 12] }] },
    5030: { at: [201332.5, 2501871.9, 149.4], seq: ["麟洛", "竹田"], floor: "cement", P: two([-9.9, -1.8], [7.3, 14.8], { span: [-75, 107], roofs: [[-63, 97, "flat", 0xd6d8d4, { steel: 0xc3c6c3, under: 0xcfd2cf }]], ...LED, bench: ["blue", 18] }) },
    5040: { at: [202677.8, 2498579.4, 185.4], seq: ["西勢", "潮州"], floor: "cement", P: two([-7.3, -1.8], [5.9, 11.6], { span: [-76, 104], roofs: [[-47, 33, "twin", 0xd6d8d4, { steel: 0xb5b7b3 }]], fence: ["wall", 0xb9bcb8], ...LED, bench: ["blue", 16] }) },
    5060: { at: [200096.2, 2490448.1, 220.3], seq: ["潮州", "南州"], floor: "cement", P: [{ r: [1.8, 9.6], span: [-43, 160], roofs: [[18, 155, "wye", 0xd6d8d4, PALE]], fence: ["bar", 0x5f9a78], ...LAMP, bench: ["blue", 18] }] },
    5070: { at: [199791.4, 2488093.7, 182.0], seq: ["崁頂", "鎮安"], floor: "cement", P: two([-9.8, -1.8], [7.1, 14], { roofs: [[-97, 90, "wye", 0xd6d8d4, PALE]], ...LAMP, bench: ["blue", 18] }) },
    5080: { at: [199690.7, 2484347.3, 181.4], seq: ["南州", "林邊"], floor: "cement", P: two([-7.3, -1.8], [6.7, 11], { span: [-147, 97], roofs: [[-60, 27, "wye", 0xd6d8d4, PALE]], ...LAMP, bench: ["blue", 16] }), bridge: [[31, -11, 14, 0xcfd1cd, { w: 3.6, roof: 0xd6d8d4, stairs: [[-4.5, 1], [8.7, 1]] }]] },
    5090: { at: [200080.0, 2481414.7, 120.8], seq: ["鎮安", "佳冬"], floor: "cement", P: [{ r: [-7.9, -1.8], span: [-105, 155], roofs: bars(-26, 52), fence: ["wall", 0xb9bcb8], ...LED, bench: ["blue", 18] }, { r: [6.5, 11.5], span: [-105, 155], roofs: bars(-47, 31), ...LED, bench: ["blue", 18] }] },
    5100: { at: [203404.6, 2479455.1, 120.5], seq: ["林邊", "東海"], floor: "brick", P: [{ r: [1.8, 9.9], roofs: [[-150, 42, "wye", 0xd6d8d4, PALE]], ...LAMP, bench: ["blue", 18] }, { r: [-11.8, -7], roofs: [[-150, 43, "wye", 0xd6d8d4, PALE], [46, 57, "wye", 0xd6d8d4, PALE]], ...LAMP, bench: ["blue", 18] }] },
    5110: { at: [205964.9, 2477791.1, 145.0], hall: -2.2, seq: ["佳冬", "枋寮"], floor: "brick", P: [{ r: [-6.4, -1.8], span: [-90, 147], roofs: [[-18, 67, "wye", 0xd6d8d4, PALE]], ...LAMP, bench: ["blue", 16] }] }
  };
  const site = spec => SITES[spec?.code] || null;

  // ───────────────────────── 雨棚 ─────────────────────────
  // 斷面用 [f, 偏移, 高]：f 是月台橫向的位置（0＝靠軌道的邊、1＝後緣），高從月台面算起。
  // roof 從靠軌道那邊往後緣排；posts 是每根柱子的管子，每點再多一個半徑，第五個數是沿線偏移。
  const KINDS = {
    // 平溪線的弧形鋼棚：柱子貼後緣，往軌道彎過去托住斜頂
    arc: { every: 3, steel: 0x4d5854, under: 0xb09c8a, roof: [[0, .25, 3.12], [1, -.02, 2.42]], posts: () => [[[1, -.3, 0, .075], [1, -.3, 1.45, .075], [1, -.4, 1.95, .07], [1, -.72, 2.35, .065], [0, 1.5, 2.72, .055], [0, .75, 2.9, .05]], [[1, -.3, 1.9, .045], [1, -.1, 2.4, .04]]] },
    // 十分、內灣：月台中間一排樹枝狀鋼柱
    tree: { every: 6, steel: 0x40494c, under: 0x8b9294, roof: [[0, .15, 3.45], [.5, 0, 3.95], [1, -.15, 3.45]], posts: () => tree(2.05, 3.35) },
    amber: { every: 7, steel: 0x43494d, under: 0xc9a27a, roof: [[0, .1, 3.75], [1, -.1, 3.75]], posts: () => tree(2.35, 3.68) },
    // 水里：Y 形柱托蝶形頂
    butterfly: { every: 5, steel: 0xe4e6e1, under: 0xe6e7e3, roof: [[0, -.1, 3.5], [.62, 0, 2.95], [1, .1, 3.22]], posts: () => [[[.62, 0, 0, .1], [.62, 0, 1.9, .1], [.3, 0, 3.1, .08]], [[.62, 0, 1.9, .09], [.92, 0, 3.05, .07]]] },
    // 龍泉：後緣一排柱子，前長後短的翼形頂
    wing: { every: 5.2, steel: 0xc9cdcc, under: 0xd3d6d4, roof: [[0, -.15, 3.65], [.7, 0, 2.95], [1, .25, 3.25]], posts: () => [[[.7, 0, 0, .085], [.7, 0, 2.9, .085]], [[.7, 0, 2.35, .05], [.3, 0, 3.22, .045]]] },
    // 濁水：水泥柱平頂
    slab: { every: 5, steel: 0x9d988c, under: 0xb7b2a5, thick: .32, conc: true, roof: [[0, .3, 3.2], [1, -.3, 3.2]], square: [[.3, 0, .36], [.72, 0, .36]] },
    // 源泉：深綠鋼架、白浪板；月台窄，棚子往後伸
    truss: { every: 4.2, steel: 0x33483d, under: 0xe4e6e2, roof: [[0, .5, 3.05], [1, .9, 3.5], [1, 2.6, 3.05]], posts: () => [[[1, -.12, 0, .07], [1, -.12, 3.05, .07]], [[1, 2.2, -.9, .07], [1, 2.2, 3.05, .07]], [[1, -.12, 2.5, .04], [0, .8, 3, .04]], [[1, -.12, 2.86, .04], [1, 2.2, 2.86, .04]]] },
    gable: { every: 5, steel: 0xdfe3df, under: 0xd9ded9, roof: [[0, .35, 3.2], [.5, 0, 3.75], [1, -.35, 3.2]], posts: () => [[[.5, 0, 0, .1], [.5, 0, 3.6, .09]], [[.5, 0, 2.5, .05], [.12, 0, 3.22, .045]], [[.5, 0, 2.5, .05], [.88, 0, 3.22, .045]]] },
    // 車埕：一根根水泥墩上立深咖啡鋼柱
    row: { every: 3.6, steel: 0x4a3a33, under: 0x8a776b, foot: 0xaaa79d, roof: [[0, .3, 3.15], [.55, 0, 3.6], [1, -.2, 3.2]], posts: () => [[[.55, 0, .7, .075], [.55, 0, 3.5, .075]], [[.55, 0, 2.5, .045], [.15, 0, 3.2, .04]], [[.55, 0, 2.5, .045], [.92, 0, 3.2, .04]]] },
    city: { every: 8, steel: 0x474d50, under: 0x9a9d9c, round: .3, roof: [[0, -.1, 3.75], [.5, 0, 4.15], [1, .1, 3.75]], posts: () => [[[.5, 0, 0, .28], [.5, 0, 3.3, .28]], [[.5, 0, 3.05, .11], [.06, 0, 3.7, .09]], [[.5, 0, 3.05, .11], [.94, 0, 3.7, .09]]] },
    cityslim: { every: 7, steel: 0x474d50, under: 0x9a9d9c, roof: [[.22, 0, 3.6], [.78, 0, 3.6]], posts: () => [[[.5, 0, 0, .16], [.5, 0, 3.5, .16]]] },
    // 千甲、新莊：後緣斜撐鋼管排成連續的 W
    brace: { every: 5.8, steel: 0xe2d9bd, under: 0xe9e8e0, roof: [[0, -.15, 3.95], [.5, 0, 4.2], [1, .15, 3.55]], posts: () => [[[1, -.22, .9, .09, -2.9], [1, -.22, 3.45, .09, 0]], [[1, -.22, 3.45, .09, 0], [1, -.22, .9, .09, 2.9]], [[1, -.25, 2.55, .07], [.35, 0, 4.05, .06]]] },
    cream: { every: 6.5, steel: 0xe5d8b4, under: 0xe9dfc3, roof: [[0, -.1, 3.95], [.6, 0, 4.2], [1, .1, 3.75]], posts: () => [[[.78, 0, 0, .15], [.78, 0, 3.95, .15]], [[.78, 0, 2.6, .07], [.25, 0, 3.98, .06]]] },
    round: { every: 11, steel: 0xd6d9d8, under: 0x9ba3a5, roof: [[0, -.05, 4.05], [.5, 0, 4.6], [1, .05, 4.05]], posts: () => [[[.5, 0, 0, .46], [.5, 0, 3.1, .46], [.5, 0, 3.4, .62], [.5, 0, 3.75, .62]], [[.5, 0, 3.6, .14], [.08, 0, 4, .1]], [[.5, 0, 3.6, .14], [.92, 0, 4, .1]]] },
    // 上員：橘色弧形鋼架
    bow: { every: 5, steel: 0xcf7a34, under: 0xc9ccc6, roof: [[0, -.08, 3.42], [.35, 0, 3.4], [.72, 0, 3.12], [1, .25, 2.7]], posts: () => [[[1, -.28, 0, .08], [1, -.28, 1.9, .08], [1, -.45, 2.5, .075], [.7, 0, 2.95, .07], [.35, 0, 3.24, .06], [0, .1, 3.3, .055]]] },
    // 榮華、橫山：後緣白柱彎出托架
    arm: { every: 6, steel: 0xe6e8e4, under: 0xd5d6cf, roof: [[0, -.08, 3.72], [1, .3, 2.95]], posts: () => [[[1, -.38, 0, .11], [1, -.38, 2.05, .11], [1, -.55, 2.55, .1], [1, -1.05, 2.95, .09], [0, 1.2, 3.38, .07]], [[1, -.38, 2.1, .08], [1, .1, 2.86, .06]]] },
    vee: { every: 6.5, steel: 0xe2e3de, under: 0xd9d8cf, roof: [[0, -.05, 3.7], [.5, 0, 3.05], [1, .05, 3.7]], posts: () => [[[.5, 0, 0, .13], [.5, 0, 3, .13]], [[.5, 0, 2.2, .07], [.14, 0, 3.42, .055]], [[.5, 0, 2.2, .07], [.86, 0, 3.42, .055]]] },
    wood: { every: 3.1, steel: 0x4a3c31, under: 0x6a5747, roof: [[0, .55, 3.02], [.6, 0, 3.22], [1, .1, 2.8]], posts: () => [[[.92, 0, 0, .09], [.92, 0, 2.82, .09]], [[.92, 0, 1.9, .06], [.4, 0, 3.06, .06]], [[.92, 0, 2, .055, 0], [.92, 0, 2.8, .055, .95]], [[.92, 0, 2, .055, 0], [.92, 0, 2.8, .055, -.95]]] },
    teal: { every: 4.4, steel: 0x3f8189, under: 0x9fb3a8, roof: [[0, .1, 3.02], [.62, 0, 2.95], [1, .3, 2.55]], posts: () => [[[1, -.3, 0, .085], [1, -.3, 2.72, .085]], [[1, -.3, 2.1, .05], [.35, 0, 2.92, .045]]] },
    // 竹東：米黃鋼桁架，屋頂沿線一折一折
    fold: { every: 6, steel: 0xdcd2b0, under: 0xd9d6cb, fold: [12, .95], roof: [[0, .2, 3.3], [1, -.2, 3.3]], posts: () => [[[.16, 0, 0, .1], [.16, 0, 3.25, .1]], [[.84, 0, 0, .1], [.84, 0, 3.25, .1]]], chords: [.16, .84] },
    // 長榮大學：斜柱下藍上灰，撐起往軌道上方揚起的大屋頂
    tilt: { every: 7, steel: 0xa9b0b1, under: 0xc9cbc7, roof: [[0, -1.05, 6.1], [.45, 0, 5.05], [1, .3, 3.75]], posts: () => [[[.62, 0, 0, .2], [.5, 0, 2.5, .19]], [[.5, 0, 2.5, .18], [.4, 0, 5, .15]], [[.52, 0, 3.4, .07], [0, -.5, 5.75, .06]]], base: 0x2f67a0 },
    // 主線小站最多的一型：一排柱子撐一片厚水泥板，兩緣往上翹。fat 柱子半徑、bow 改成弧托
    tee: { every: 6, steel: 0xb3afa3, under: 0xbab5a8, thick: .24, conc: true, rib: .5, roof: [[0, -.02, 3.62], [.34, 0, 3.36], [.66, 0, 3.36], [1, .02, 3.62]], posts: K => [[[.5, 0, 0, K.fat || .24], [.5, 0, 3.3, K.fat || .24]]] },
    post: { every: 6, steel: 0xb3afa3, under: 0xc3bfb2, thick: .28, conc: true, rib: .5, roof: [[0, -.02, 3.55], [.34, 0, 3.38], [.66, 0, 3.38], [1, .02, 3.55]], square: [[.5, 0, .56]] },
    // 兩排柱子的水泥平頂；rail 是柱子之間的矮欄
    twin: { every: 6, steel: 0xc3bfb3, under: 0xc3bfb2, thick: .3, conc: true, roof: [[0, -.05, 3.45], [1, .05, 3.45]], square: [[.28, 0, .34], [.72, 0, .34]], posts: K => K.round ? [.28, .72].map(f => [[f, 0, 0, .21], [f, 0, K.tall || 3.4, .21]]) : [] },
    // 斜屋頂：水泥柱、瓦頂
    pitch: { every: 6, steel: 0xc9c4b6, under: 0xcfc8b8, thick: .2, conc: true, rib: .34, roof: [[0, -.05, 3.3], [.5, 0, 3.95], [1, .05, 3.3]], square: [[.5, 0, .52]] },
    // 鋼柱往兩邊伸手臂托住薄頂
    wye: { every: 6.5, steel: 0x8b9397, under: 0xb9bdb9, roof: [[0, -.05, 3.75], [.5, 0, 3.5], [1, .05, 3.75]], posts: () => [[[.5, 0, 0, .15], [.5, 0, 3.45, .14]], [[.5, 0, 2.45, .08], [.12, 0, 3.55, .06]], [[.5, 0, 2.45, .08], [.88, 0, 3.55, .06]]] },
    // 鹿野：深色木構架，淺色頂一折一折
    timber: { every: 5, steel: 0x4b392c, under: 0x7d6049, fold: [5, .55], roof: [[0, -.05, 3.35], [1, .05, 3.35]], posts: () => [[[.5, 0, 0, .13], [.5, 0, 3.3, .13]], [[.5, 0, 2.2, .07], [.1, 0, 3.25, .06]], [[.5, 0, 2.2, .07], [.9, 0, 3.25, .06]], [[.5, 0, 2.2, .06, 0], [.5, 0, 3.25, .05, 1.4]], [[.5, 0, 2.2, .06, 0], [.5, 0, 3.25, .05, -1.4]]] },
    // 太麻里：鋼管柱往兩邊彎出手臂，撐一頂一頂的白色張力膜
    sail: { every: 6, steel: 0xe6e8e6, under: 0xf1efe6, fold: [6, .8], roof: [[0, -.1, 3.5], [.5, 0, 3.75], [1, .1, 3.5]], posts: () => [[[.5, 0, 0, .17], [.5, 0, 4.05, .15]], ...[-1, 1].map(q => [[.5, 0, 2.1, .1], [.5 + q * .26, 0, 2.6, .1], [.5 + q * .42, 0, 3.15, .1], [.5 + q * .49, 0, 3.85, .09]])] },
    flat: { every: 9, steel: 0x9fb2ba, under: 0x6b7377, roof: [[0, -.05, 4], [.5, 0, 4.3], [1, .05, 4]], square: [[.5, 0, .62]], posts: () => [[[.5, 0, 3.3, .1], [.1, 0, 3.96, .08]], [[.5, 0, 3.3, .1], [.9, 0, 3.96, .08]]] }
  };
  function tree(K, top) {
    const out = [[[.5, 0, 0, .14], [.5, 0, K, .13]]];
    for (const f of [.12, .88]) for (const q of [-1.7, 1.7]) out.push([[.5, 0, K - .1, .075, 0], [.5 + (f - .5) * .3, 0, K + (top - K) * .55, .07, q * .3], [f, 0, top, .055, q]]);
    return out;
  }

  // ───────────────────────── 鋪面 ─────────────────────────
  // 沿用原本鋪面的貼圖位置：圖的上緣兩成是靠軌道的 80 公分，下面四分之三是裡面、每 3.2 公尺一循環；沿線 3 公尺一循環。
  const FLOORS = {
    cement: { base: [176, 173, 165], edge: "#a5a299", line: "#d2a94a", joint: 3 },
    asphalt: { base: [112, 111, 108], edge: "#9c998f", line: "#d99a3a", rough: .09 },
    stone: { base: [122, 125, 126], edge: "#b3b4b0", line: "#c98a3c", tile: .6 },
    band: { base: [118, 121, 122], edge: "#a96a55", line: "#d8a83c", tile: .6 },
    paver: { base: [186, 187, 184], edge: "#a9aaa6", line: "#cf8a4a", tile: .4 },
    tan: { base: [168, 154, 140], edge: "#bd9168", line: "#a8714e", tile: .4 },
    plank: { base: [96, 80, 66], edge: "#a5a299", line: "#d2a94a", board: .2 },
    brick: { base: [158, 112, 98], edge: "#b0aba0", line: "#d2a94a", tile: .3 },
    gravel: { base: [140, 137, 130], edge: "#a5a299", line: "#d2a94a", rough: .16 },
    crazy: { base: [150, 149, 142], edge: "#a5a299", line: "#d2a94a", flag: .5 }
  };
  const pave = (F, dice) => (x, w, h) => {
    const r = dice("halt-floor" + F.base), m = h * .75 / 3.2, e = h / 5, [R, G, B] = F.base, shade = k => `rgb(${R * k},${G * k},${B * k})`;
    x.translate(0, h); x.scale(1, -1); x.fillStyle = shade(1); x.fillRect(0, 0, w, h);
    const size = F.tile || 0;
    if (size) for (let j = 0; j * size < 3.2; j++) for (let i = 0; i * size < 3; i++) { x.fillStyle = shade(.94 + r() * .1); x.fillRect(i * size * w / 3 + 1, j * size * m + 1, size * w / 3 - 1.6, size * m - 1.6); }
    if (F.board) for (let i = 0; i * F.board < 3; i++) { x.fillStyle = shade(.86 + r() * .26); x.fillRect(i * F.board * w / 3 + 1, 0, F.board * w / 3 - 2, h * .8); }
    // 碎拼石：大小不一的石片，縫是深色
    if (F.flag) { const nx = Math.round(3 / F.flag), ny = 6, at = {}, q = (i, j) => at[(i + nx) % nx + "," + j] ||= [(r() - .5) * .62, (r() - .5) * .62]; x.fillStyle = shade(.62); x.fillRect(0, 0, w, h * .8); for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) { const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const o = q(i + a, j + b); return [(i + a + o[0]) * w / nx, (j + b + o[1]) * 3.2 / ny * m]; }), X = c.reduce((a, p) => a + p[0] / 4, 0), Y = c.reduce((a, p) => a + p[1] / 4, 0); x.fillStyle = shade(.86 + r() * .3); x.beginPath(); c.forEach(([a, b], k) => x[k ? "lineTo" : "moveTo"](X + (a - X) * .93, Y + (b - Y) * .93)); x.fill(); } }
    for (let i = 0; i < 26; i++) { const X = r() * w, Y = r() * h * .78, q = w * (.06 + r() * .2), g = x.createRadialGradient(X, Y, 0, X, Y, q), c = r() < .6 ? "0,0,0" : "255,252,240"; g.addColorStop(0, `rgba(${c},${.03 + r() * .05})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(X - q, Y - q, 2 * q, 2 * q); }
    const a = F.rough || .045; for (let i = 0; i < 4200; i++) { x.fillStyle = r() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    if (F.joint) { x.fillStyle = "#00000030"; x.fillRect(0, 0, 1.6, h); x.fillRect(0, 0, w, 1.4); }
    // 靠軌道的收邊：水泥條、兩道防滑槽、導盲線
    x.fillStyle = F.edge; x.fillRect(0, h - .62 * e, w, .62 * e); x.fillStyle = "#e4e1d7"; x.fillRect(0, h - .09 * e, w, .09 * e);
    x.fillStyle = "#0000002e"; for (const q of [.2, .28, .36, .44]) x.fillRect(0, h - q * e, w, .035 * e);
    x.fillStyle = F.line; x.fillRect(0, h - .96 * e, w, .16 * e); x.fillStyle = "#ffffff38"; for (let i = 0; i < 30; i++) x.fillRect(i * w / 30 + 1.4, h - .93 * e, w / 30 - 3, .1 * e);
  };

  // ───────────────────────── 站名牌 ─────────────────────────
  const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  // 兩塊牌子差在左右鄰站對調：月台在哪一側、車往哪開，看到的左右就不一樣
  const BOARDS = [[0, 0, 500, 330], [512, 0, 500, 330]], PLATE = [0, 340, 110, 172], NAME = [130, 340, 500, 100], CAP = [640, 340, 350, 100];
  const uv = ([x, y, w, h]) => [(x + 1) / 1024, 1 - (y + h - 1) / 512, (x + w - 1) / 1024, 1 - (y + 1) / 512];
  function lettering(x, spec, seq, kind) {
    const text = (s, X, Y, size, color, max, weight = 600, align = "center") => { x.font = `${weight} ${size}px ${FONT}`; x.textAlign = align; x.textBaseline = "middle"; x.fillStyle = color; x.fillText(s, X, Y, max); };
    x.fillStyle = "#fff"; x.fillRect(0, 0, 1024, 512); const name = spec.name.replace(/ .*/, "");
    BOARDS.forEach(([a, b, w, h], i) => {
      const [l, r] = i ? [seq[1], seq[0]] : seq;
      if (kind === "sea") { x.fillStyle = "#7fae52"; x.fillRect(a, b, w, h); x.fillStyle = "#d9a02e"; x.fillRect(a, b + h * .8, w, h * .2); text(name + "站", a + w * .62, b + h * .3, 62, "#f6f7f0", w * .7, 700); text(spec.en, a + w * .62, b + h * .5, 26, "#f6f7f0", w * .7); x.fillStyle = "#e6ebe4"; x.fillRect(a + 14, b + 16, w * .22, h * .58); return; }
      x.fillStyle = "#f7f8f5"; x.fillRect(a, b, w, h); text(name, a + w / 2, b + h * .27, name.length > 3 ? 78 : 96, "#16181a", w * .84, 700); text(spec.en, a + w / 2, b + h * .52, 40, "#16181a", w * .8, 500);
      x.fillStyle = "#1f8a4f"; x.fillRect(a, b + h * .63, w, h * .14); x.fillStyle = "#10241a";
      if (l) { x.beginPath(); x.moveTo(a + 14, b + h * .7); x.lineTo(a + 44, b + h * .65); x.lineTo(a + 44, b + h * .75); x.fill(); text(l, a + 22, b + h * .885, 40, "#16181a", w * .42, 600, "left"); }
      if (r) { x.beginPath(); x.moveTo(a + w - 14, b + h * .7); x.lineTo(a + w - 44, b + h * .65); x.lineTo(a + w - 44, b + h * .75); x.fill(); text(r, a + w - 22, b + h * .885, 40, "#16181a", w * .42, 600, "right"); }
    });
    { const [a, b, w, h] = PLATE; x.fillStyle = "#f4f5f1"; x.fillRect(a, b, w, h); [...name].slice(0, 4).forEach((c, i, q) => text(c, a + w / 2, b + h * (i + .5) / q.length, Math.min(58, h / q.length * .86), "#1d3f86", w, 700)); }
    { const [a, b, w, h] = NAME; x.fillStyle = "#f4f5f1"; x.fillRect(a, b, w, h); text(name + "車站", a + w / 2, b + h * .52, 72, "#1d3f86", w * .9, 700); }
    { const [a, b, w, h] = CAP; x.fillStyle = "#1f4f9c"; x.fillRect(a, b, w, h); text([...name].join(" "), a + w / 2, b + h * .53, 74, "#f6f7f2", w * .9, 700); }
    x.fillStyle = "#fff"; x.fillRect(1004, 492, 20, 20);
  }

  // 這一站的站名牌圖
  function names(job, S, kind, T, LOW) {
    const c = document.createElement("canvas"), k = LOW ? .5 : 1; c.width = 1024 * k; c.height = 512 * k; const x = c.getContext("2d"); x.scale(k, k); lettering(x, job.e.spec, S.seq, kind);
    const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = LOW ? 2 : 8; job.undo.push(() => m.dispose()); return m;
  }
  // 實地座標換成這一趟的里程，順便知道車是往終點還是往起點開
  function place({ t, e, line }, [E, N, deg]) {
    const [E0, N0] = t.position(e.s), r0 = line.at(e.s), X = r0.x + E - E0, Z = r0.z - (N - N0), rad = deg * Math.PI / 180;
    let base = e.s, best = 1 / 0; for (let s = e.s - 320; s <= e.s + 320; s += 1) { const r = line.at(s), l = (r.x - X) ** 2 + (r.z - Z) ** 2; if (l < best) { best = l; base = s; } }
    const a = line.at(base - 8), b = line.at(base + 8), m = line.at(base); return best > 60 ** 2 ? null : { base, way: Math.sign((b.x - a.x) * Math.sin(rad) - (b.z - a.z) * Math.cos(rad)) || 1, off: (m.x - X) * Math.cos(rad) + (m.z - Z) * Math.sin(rad) };
  }
  // 這一趟停的是哪一座：turn＝正的 J 朝哪邊（1 往終點方向的右邊），R＝自己這座月台中間的位置
  const middle = P => (P.r[0] + P.r[1]) / 2, mineOf = (S, turn, R) => S.P ? S.P.reduce((a, b) => Math.abs(middle(b) - R) < Math.abs(middle(a) - R) ? b : a) : S.I || S.both || (turn < 0 ? S.L : S.R);

  // ───────────────────────── 組起來 ─────────────────────────
  // o：ride-st6.js 蓋到一半的月台（rows、寬度、鋪面）與它的零件
  function build(job, S, o) {
    const { T, Kit, rgb, LOW, FINE, sheet, deckMap, lambert, plain, basic, nearest, dice } = o, { t, e, line } = job, h = e.h, spec = e.spec, LIT = [.86, .7, 1, .5, .78];
    const spot = place(job, S.at); if (!spot) return null; const { base, way, off } = spot, at = m => base + way * m, sort = (p, q) => p < q ? [p, q] : [q, p], turn = way * line.side;
    if (S.none) return { none: true };
    const mine = mineOf(S, turn, off + turn * (e.d + o.width(e.s) / 2)), other = S.both || (S.I || S.P ? null : turn < 0 ? S.R : S.L);
    const kit = new Kit(line), deck = new Kit(line), light = new Kit(line), board = new Kit(line), glass = new Kit(line), floor = new Kit(line, true);

    // 一座月台：edge 是靠軌道那條邊離軌道中心多遠，dir 是往後緣的方向
    const own = { rows: o.rows, edge: () => e.d, dir: 1, w: s => o.width(s), island: o.island };
    const faces = [[own, mine]];
    if (other) { const D = opposite(other); if (D) faces.push([D, other]); }
    for (const P of S.P || []) if (P !== mine) { const D = listed(P); if (D) faces.push([D, P]); }
    for (const [D, P] of faces) dress(D, P);
    for (const B of S.bridge || []) bridge(...B); for (const B of S.over || []) over(...B); if (S.hood) hood(S.hood); for (const [m, R] of S.fins || []) fin(at(m), turn * (R - off)); for (const [m, R, hex, H, w] of S.towers || []) tower(at(m), turn * (R - off), hex, H, w); for (const [m, R, d, hex, T0] of S.flights || []) flight(at(m), 0, T0, R, d, hex, 0, true);

    function opposite(P) {
      const [s0, s1] = sort(at(P.span[0]), at(P.span[1])), rows = []; let near = 0, clear = 0;
      for (let s = s0; s <= s1 + .01; s += (s1 - s0) / Math.ceil((s1 - s0) / 3)) {
        const c = t.style.crossSection(s), J = [...t.style.neighbors(s, c).filter(n => Math.abs(n.y - c.y) < 3).map(n => n.delta), ...(t.yardSpans1221?.(s, c) || [])].map(x => x * line.side).filter(x => x < -1.2).sort((p, q) => q - p), r = { ...line.at(s), J };
        if (J[0] > -6.4) near++; else clear++; rows.push(r);
      }
      // 中間隔一股軌道，或月台直接貼著這一股；兩種混在一起的那幾列不畫
      const gap = near > clear, keep = rows.filter(r => { const i = r.J.findIndex(x => x <= -2.8); if (gap !== (r.J[0] > -6.4)) return false; if (gap && (i !== 0)) return false; r.edge = (gap ? r.J[0] : 0) - 1.78; const next = r.J[gap ? 1 : 0] ?? -99; r.w = Math.min(P.w, r.edge - next - 1.8); return r.w > 1.5; });
      let run = [], long = []; for (const r of keep) { if (run.length && (r.s - run.at(-1).s > 4 || Math.abs(r.edge - run.at(-1).edge) > .6)) { if (run.length > long.length) long = run; run = []; } run.push(r); } if (run.length > long.length) long = run;
      if (long.length < 8) return null; for (let k = 0; k < 2; k++) for (let i = 1; i < long.length - 1; i++) { long[i].edge = Math.min(long[i].edge, (long[i - 1].edge + long[i].edge * 2 + long[i + 1].edge) / 4); long[i].w = Math.min(long[i].w, (long[i - 1].w + long[i].w * 2 + long[i + 1].w) / 4); }
      return raise(long, -1);
    }
    // 清單上的另一座月台：夾在哪兩股中間，就貼著靠這邊的那一股；free＝旁邊那股沒畫，照 r 直接擺
    function listed(P) {
      const span = P.span || [-130, 130], [s0, s1] = sort(at(span[0]), at(span[1])), c = turn * (middle(P) - off), dir = Math.sign(c), full = P.w || P.r[1] - P.r[0], rows = [], n = Math.ceil((s1 - s0) / 3);
      for (let i = 0; i <= n; i++) {
        const s = s0 + (s1 - s0) * i / n, m = t.style.crossSection(s), J = [0, ...t.style.neighbors(s, m).filter(n => Math.abs(n.y - m.y) < 3).map(n => n.delta * line.side), ...(t.yardSpans1221?.(s, m) || []).map(x => x * line.side)].map(x => x * dir).sort((p, q) => p - q), u = c * dir;
        const near = J.filter(x => x < u).at(-1), next = J.find(x => x >= u) ?? 99, r = { ...line.at(s), far: next < 99 }, k = P.free ? u - full / 2 : near + 1.78;
        if (Math.abs(k - (u - full / 2)) > 2.6) continue; r.edge = k * dir; r.w = Math.min(full, next - 1.78 - k); if (r.w > 1.5) rows.push(r);
      }
      let run = [], long = []; for (const r of rows) { if (run.length && (r.s - run.at(-1).s > 4 || Math.abs(r.edge - run.at(-1).edge) > .6)) { if (run.length > long.length) long = run; run = []; } run.push(r); } if (run.length > long.length) long = run;
      if (long.length < 8) return null; for (let k = 0; k < 2; k++) for (let i = 1; i < long.length - 1; i++) { long[i].edge = dir * Math.max(long[i].edge * dir, (long[i - 1].edge + long[i].edge * 2 + long[i + 1].edge) * dir / 4); long[i].w = Math.min(long[i].w, (long[i - 1].w + long[i].w * 2 + long[i + 1].w) / 4); }
      return raise(long, dir, long.filter(r => r.far).length > long.length / 2);
    }
    // 把一座月台砌起來：dir 是往後緣的方向，isl＝後面那邊也是軌道
    function raise(long, dir, isl) {
      const D = { rows: long, edge: s => nearest(long, s).edge, dir, w: s => nearest(long, s).w, island: isl }, A = r => r.edge, B = r => r.edge + dir * r.w, K = h + .01, low = r => isl ? -.6 : t.kind(r.s) === 1 ? -.95 : -4.4;   // 地面站的牆腳埋進土裡，路堤外比軌道低的地方才不會懸空
      const C = r => A(r) + dir * .8, E = r => isl ? B(r) - dir * .8 : B(r), ink = rgb(0xffffff); floor.band(long, r => [A(r), K], r => [C(r), K], ink, ink, (r, i) => [r.s / 3, 1 - i * .2]); floor.band(long, r => [C(r), K], r => [E(r), K], ink, ink, (r, i) => [r.s / 3, i ? 0 : .75]); if (isl) floor.band(long, r => [B(r), K], r => [E(r), K], ink, ink, (r, i) => [r.s / 3, 1 - i * .2]);
      kit.band(long, r => [A(r), h - .18], r => [A(r), K], rgb(0xd8d2c4)); kit.band(long, r => [A(r), h - .31], r => [A(r), h - .18], rgb(0x464f55)); kit.band(long, r => [A(r), -.6], r => [A(r), h - .31], rgb(0x837e76, .74), rgb(0x837e76)); kit.band(long, r => [B(r), low(r)], r => [B(r), K], rgb(0x837e76, .7), rgb(0x90897c));
      for (const r of [long[0], long.at(-1)]) kit.face(line.P(r, A(r), low(r)), line.P(r, B(r), low(r)), line.P(r, B(r), K), line.P(r, A(r), K), rgb(0x837e76, .86));
      const J = long.flatMap(r => [A(r), B(r)]); o.uproot?.(long, [Math.min(...J) - (dir < 0 ? .4 : .2), Math.max(...J) + (dir < 0 ? .2 : .4)]); return D;
    }

    // ── 天橋與電梯塔 ──
    // 柱腳要站在軌道之間：離每一股 2.1 公尺以上，站不下就往旁邊挪，挪不出來就不立
    function footing(s, j) {
      const m = t.style.crossSection(s), J = [0, ...t.style.neighbors(s, m).filter(n => Math.abs(n.y - m.y) < 3).map(n => n.delta), ...(t.yardSpans1221?.(s, m) || [])].map(x => x * line.side), ok = x => J.every(q => Math.abs(q - x) > 2.1);
      for (let d = 0; d < 3.4; d += .2) for (const k of [d, -d]) if (ok(j + k)) return j + k; return null;
    }
    function tower(s, J, hex, top = 7.2, w = 2.3) { for (const [K, H, q] of [[top / 2, top, w], [top + .15, .3, w + .4]]) kit.box(s, J, h + K, [q, H, q], K > top ? 0x8f9494 : hex, LIT); for (const d of [-1, 1]) kit.box(s + d * (w / 2 + .02), J, h + 1.1, [.04, 2.2, 1.1], 0x565e62, LIT); }
    function bridge(m, R0, R1, hex, { w = 2.6, roof, lift = [], stairs = [], bow = [], legs = bow.slice(1, -1) } = {}) {
      const s = at(m), [a, b] = sort(turn * (R0 - off), turn * (R1 - off)), J0 = (a + b) / 2, L = b - a, K = 6.5, r = line.at(s), Z = w / 2, deep = 0x8f918c;
      kit.box(s, J0, K, [w + .1, .36, L], deep, LIT); for (const x of [-Z, Z]) { kit.box(s + x, J0, K + .8, [.09, 1.24, L], hex, LIT); kit.box(s + x, J0, K - .22, [.24, .5, L], hex, [.8, .7, 1, .5, .72]); }
      for (const j of [a + .4, b - .4, ...legs.map(R => turn * (R - off))].map(j => footing(s, j)).filter(j => j != null)) for (const x of [-Z + .2, Z - .2]) kit.box(s + x, j, K / 2 - .6, [.36, K + 1.2, .4], 0xa3a49d, LIT);
      // 兩側的拱：一跨一道，用直桿與斜桿吊著橋面
      for (let i = 0; i + 1 < bow.length; i++) for (const x of [-Z - .2, Z + .2]) {
        const p = turn * (bow[i] - off), q = turn * (bow[i + 1] - off), n = 12, A = Array.from({ length: n + 1 }, (_, k) => [x, p + (q - p) * k / n, K + .6 + 4.2 * Math.sin(Math.PI * k / n), .24]);
        kit.pipe(s, A, 6, hex); for (let k = 1; k < n; k++) { const c = A[k], d = A[k < n / 2 ? k + 1 : k - 1]; kit.pipe(s, [[x, c[1], K, .09], [x, c[1], c[2], .09]], 4, hex); if (k !== n / 2) kit.pipe(s, [[x, d[1], K, .09], [x, c[1], c[2], .09]], 4, hex); }
      }
      // 弧形的頂，兩側一根根細柱
      const arch = [-1, -.6, 0, .6, 1].map(q => [q * (Z + .25), K + 3.05 + .42 * (1 - q * q)]);
      if (roof) { for (let i = 0; i < 4; i++) kit.face(line.Q(r, arch[i][0], a, arch[i][1]), line.Q(r, arch[i][0], b, arch[i][1]), line.Q(r, arch[i + 1][0], b, arch[i + 1][1]), line.Q(r, arch[i + 1][0], a, arch[i + 1][1]), rgb(roof, .84 + .08 * Math.min(i, 3 - i))); for (let j = a + .1; j < b; j += LOW ? 4 : 2) for (const x of [-Z, Z]) kit.box(s + x, j, K + 2.25, [.07, 1.66, .07], hex, LIT); }
      for (const R of lift) tower(s + way * (Z + 1.3), turn * (R - off), 0xb9c4c8);
      for (const [R, d] of stairs) flight(s, Z, K + .18, R, d, hex, roof);
    }
    // 一道樓梯：從 s0 旁邊 Z 公尺、高 T0 的地方，往終點（d＝1）或往起點（d＝-1）走 10 公尺下到月台
    function flight(s0, Z, T0, R, d, hex, roof, clear) {
      const bar = rgb(hex, .92), j9 = turn * (R - off), p = line.at(s0 + way * d * Z), q = line.at(s0 + way * d * (Z + 10.4)), mid = D => D.edge(q.s) + D.dir * D.w(q.s) / 2, on = faces.map(f => f[0]).find(D => q.s > D.rows[0].s && q.s < D.rows.at(-1).s && Math.abs(mid(D) - j9) < 2.6), j = on ? mid(on) : j9, k = on ? h : -.3, half = Math.min(.95, on ? on.w(q.s) / 2 - .5 : .95);
      if (!on && [p.s, q.s].some(v => footing(v, j) !== j)) return;
      const quad = (x0, y0, x1, y1, c) => kit.face(line.P(p, j + x0, T0 + y0), line.P(q, j + x0, k + y0), line.P(q, j + x1, k + y1), line.P(p, j + x1, T0 + y1), c);
      quad(-half, 0, half, 0, rgb(0xa9aaa4)); quad(-half, -.34, half, -.34, rgb(0x8b8c86, .6)); if (clear) for (let i = 0, n = LOW ? 9 : 18; i < n; i++) { const v = z => line.at(p.s + (q.s - p.s) * z / n), A = v(i), B = v(i + 1), a = T0 + (k - T0) * i / n + .02, b = T0 + (k - T0) * (i + 1) / n + .02; kit.face(line.P(A, j - half, a), line.P(B, j - half, a), line.P(B, j + half, a), line.P(A, j + half, a), rgb(0xb7b8b2)); kit.face(line.P(B, j - half, b), line.P(B, j + half, b), line.P(B, j + half, a), line.P(B, j - half, a), rgb(0x7f817b)); }
      for (const x of [-half, half]) { if (clear) { quad(x, -.42, x, .2, bar); quad(x, 1.02, x, 1.1, bar); glass.face(line.P(p, j + x, T0 + .2), line.P(q, j + x, k + .2), line.P(q, j + x, k + 1.02), line.P(p, j + x, T0 + 1.02), rgb(0xa9c8c4)); for (let z = 0; z <= 1; z += .125) kit.box(p.s + (q.s - p.s) * z, j + x, T0 + (k - T0) * z + .6, [.06, .9, .05], hex, LIT); } else quad(x, -.4, x, 1.05, bar); if (roof) { quad(x, 2.42, x, 2.56, rgb(roof, .8)); } }
      if (roof) quad(-half - .2, 2.56, half + .2, 2.56, rgb(roof, .92)); for (const z of [.3, .62]) { const v = line.at(p.s + (q.s - p.s) * z), H = T0 + (k - T0) * z; kit.box(v.s, j, H / 2 - .4, [.34, H + .3, .5], 0xa3a49d, LIT); }
      for (const z of roof ? [.02, .26, .5, .74, .98] : []) { const v = p.s + (q.s - p.s) * z, H = T0 + (k - T0) * z; for (const x of [-half, half]) kit.box(v, j + x, H + 1.7, [.07, 1.6, .07], hex, LIT); }
      if (on) line.solids.push([(p.s + q.s) / 2 + way * d * 2.2, j, 3.2, 1.1]);
    }
    // 蓋在軌道上方的站房：k 底高、H 牆高、arch 圓頂多高
    function over(m0, m1, R0, R1, hex, { k = 6.3, H = 5, top = 0xa9adaa, pane = 0x5f7079, arch = 0, stairs = [] } = {}) {
      const [p, q] = sort(at(m0), at(m1)), [a, b] = sort(turn * (R0 - off), turn * (R1 - off)), n = Math.ceil((q - p) / 5), R = Array.from({ length: n + 1 }, (_, i) => line.at(p + (q - p) * i / n)), ends = [R[0], R.at(-1)], c = (x, z = 1) => rgb(x, z);
      const wall = [[k, k + 1.1, hex, .8, .9], [k + 1.1, k + H - 1.5, pane, .7, 1], [k + H - 1.5, k + H + .3, hex, .95, 1]];
      for (const [y0, y1, x, z0, z1] of wall) {
        for (const J of [a, b]) kit.band(R, () => [J, y0], () => [J, y1], c(x, z0), c(x, z1));
        for (const r of ends) kit.face(line.P(r, a, y0), line.P(r, b, y0), line.P(r, b, y1), line.P(r, a, y1), null, null, [c(x, z0 * .92), c(x, z0 * .92), c(x, z1 * .92), c(x, z1 * .92)]);
      }
      const m = Math.max(2, Math.round((b - a) / 2.4)); for (const [i, r] of ends.entries()) for (let j = 1; j < m; j++) kit.box(r.s + (i ? .05 : -.05), a + (b - a) * j / m, k + H / 2 - .2, [.14, H - 2.5, .14], hex, LIT);
      for (let s = p + 2.5; s < q - 1; s += 2.5) for (const J of [a - .05, b + .05]) kit.box(s, J, k + H / 2 - .2, [.14, H - 2.5, .14], hex, LIT);
      kit.band(R, () => [a, k], () => [b, k], c(0x8b8d88, .62)); for (let i = 0; i < R.length; i++) kit.box(Math.min(q - .3, Math.max(p + .3, R[i].s)), (a + b) / 2, k - .28, [.5, .56, b - a], 0x9a9b95, [.8, .7, 1, .5, .72]);
      const f = arch ? Array.from({ length: 9 }, (_, i) => i / 8) : [0, 1], y = z => k + H + .3 + arch * Math.sin(Math.PI * z), x = z => a - .4 + (b - a + .8) * z;
      for (let i = 0; i + 1 < f.length; i++) { kit.band(R, () => [x(f[i]), y(f[i])], () => [x(f[i + 1]), y(f[i + 1])], c(top)); if (arch) for (const r of ends) kit.face(line.P(r, x(f[i]), y(0)), line.P(r, x(f[i + 1]), y(0)), line.P(r, x(f[i + 1]), y(f[i + 1])), line.P(r, x(f[i]), y(f[i])), c(hex, .9)); }
      // 柱子落在月台中線上，月台外的兩側再各一排
      for (const D of faces.map(v => v[0])) for (let i = 0, w = Math.max(1, Math.round((q - p) / 9)); i <= w; i++) { const s = p + .8 + (q - p - 1.6) * i / w; if (s < D.rows[0].s + 1 || s > D.rows.at(-1).s - 1) continue; const J = D.edge(s) + D.dir * D.w(s) / 2; if (J < a || J > b) continue; kit.box(s, J, (h + k) / 2, [.6, k - h, .6], 0xb5b6b0, LIT); light.face(...[[-1, -.09], [1, -.09], [1, .09], [-1, .09]].map(([u, v]) => line.Q(line.at(Math.min(q - 1.4, s + 2.4)), u, J + v, k - .6)), rgb(0xfffdf2, 1.1)); }
      for (const J of [a + .5, b - .5].map(j => footing((p + q) / 2, j)).filter(j => j != null && j >= a - 1 && j <= b + 1)) for (const s of [p + .8, q - .8]) if (footing(s, J) === J && !faces.some(([D]) => Math.abs(D.edge(s) + D.dir * D.w(s) / 2 - J) < D.w(s) / 2 + .3)) kit.box(s, J, k / 2 - .6, [.6, k + 1.2, .6], 0xa3a49d, LIT);
      for (const [R, d] of stairs) flight(at(d > 0 ? Math.max(m0, m1) : Math.min(m0, m1)), 0, k + .2, R, d, hex, top);
    }
    // 蓋過軌道的整片大頂：pts 是斷面，gap 是開口那一段，ring 是開口裡圓環的間距
    function hood({ span, pts, gap = -1, ring, every = 7, legs = [], walls = [], steel, under, top }) {
      const [p, q] = sort(at(span[0]), at(span[1])), n = Math.ceil((q - p) / 5), R = Array.from({ length: n + 1 }, (_, i) => line.at(p + (q - p) * i / n)), V = pts.map(([x, K]) => [turn * (x - off), K]), c = rgb(top), u = rgb(under), N = LOW ? 4 : FINE ? 8 : 6, up = (v, d) => () => [v[0], v[1] + d];
      for (let i = 0; i + 1 < V.length; i++) if (i !== gap) {
        const A = V[i], B = V[i + 1]; deck.band(R, up(A, 0), up(B, 0), u, u, (r, i, j) => [r.s / 3.2, j / 3.2]); kit.band(R, up(A, .16), up(B, .16), c);
        for (const r of [R[0], R.at(-1)]) kit.face(line.P(r, A[0], A[1]), line.P(r, B[0], B[1]), line.P(r, B[0], B[1] + .16), line.P(r, A[0], A[1] + .16), rgb(top, .8));
        if (!LOW) kit.band(R, () => [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - .16], () => [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - .01], rgb(steel, .74), rgb(steel, .82));
      }
      for (const i of [0, V.length - 1, ...gap < 0 ? [] : [gap, gap + 1]]) kit.band(R, up(V[i], -.2), up(V[i], .2), rgb(steel, .8), rgb(steel, .95));
      const m = Math.max(1, Math.round((q - p - 1) / every)), bay = (q - p - 1) / m;
      for (let i = 0; i <= m; i++) {
        const s = p + .5 + bay * i; for (let k = 0; k + 1 < V.length; k++) if (k !== gap) kit.beam(s, [V[k][0], V[k][1] - .02], [V[k + 1][0], V[k + 1][1] - .02], .14, .34, steel);
        for (const [r0, k0, r1, k1, dm = 0] of legs) { const J0 = turn * (r0 - off), J1 = turn * (r1 - off), y0 = k0 ? h + k0 : h; for (const d of dm ? [-dm, dm] : [0]) if (s + d > p && s + d < q) kit.pipe(s, [[0, J0, y0, .17], [-d, J1, k1, .14]], N, steel); if (!k0) line.solids.push([s, J0, .3, .3]); }
        if (gap >= 0 && i < m) { const [A, B] = [V[gap], V[gap + 1]], z = s + bay / 2, J = (A[0] + B[0]) / 2, K = (A[1] + B[1]) / 2, w = LOW ? 12 : 20, rx = bay / 2 - .25, ry = Math.abs(B[0] - A[0]) / 2 - .1; kit.pipe(z, Array.from({ length: w + 1 }, (_, i) => { const t = i / w * Math.PI * 2; return [Math.cos(t) * rx, J + Math.sin(t) * ry, K, .13]; }), 4, steel); kit.beam(s, A, B, .12, .22, steel); }
        if (i < m) for (const [D] of faces) { const z = s + bay / 2; if (z < D.rows[0].s + 1 || z > D.rows.at(-1).s - 1) continue; const J = D.edge(z) + D.dir * D.w(z) * .45, k = V.findIndex((v, i) => i + 1 < V.length && i !== gap && (v[0] - J) * (V[i + 1][0] - J) <= 0); if (k < 0) continue; const y = V[k][1] + (V[k + 1][1] - V[k][1]) * (J - V[k][0]) / (V[k + 1][0] - V[k][0]) - .35, r = line.at(z); kit.box(z, J, y + .05, [1.5, .07, .16], 0xc9cdcc, LIT); light.face(line.Q(r, -.7, J - .07, y), line.Q(r, .7, J - .07, y), line.Q(r, .7, J + .07, y), line.Q(r, -.7, J + .07, y), rgb(0xfffdf2, 1.1)); }
      }
      // 後牆：下半實牆、上半窗
      for (const [r, , K1, hex, pane] of walls) { const J = turn * (r - off), mid = h + 1.1; kit.band(R, () => [J, h - .3], () => [J, mid], rgb(hex, .8), rgb(hex)); kit.band(R, () => [J, mid], () => [J, K1], rgb(pane, .92), rgb(pane)); for (let s = p + 1.2; s < q; s += LOW ? 4.8 : 2.4) kit.box(s, J, (mid + K1) / 2, [.1, K1 - mid, .12], hex, LIT); }
    }
    // 太原月台兩端的白色折板柱：下半是一整根、中線內凹，上半往兩邊張開成兩片翼
    function fin(s, J) {
      const r = line.at(s), W = 0xfbfbf9;
      for (const d of [-1, 1]) {
        const V = [[0, 0, .1], [.52, 0, .32], [.8, 3, .34], [1.72, 5, .1], [.86, 4.2, .11], [0, 3.4, .12]], P = (i, x) => line.Q(r, x * V[i][2], J + d * V[i][0], h + V[i][1]);
        for (const x of [-1, 1]) { const c = rgb(W, x > 0 ? 1 : .88); kit.face(P(0, x), P(1, x), P(2, x), P(5, x), c); kit.face(P(5, x), P(2, x), P(3, x), P(4, x), c); }
        for (const [a, b, k] of [[1, 2, .78], [2, 3, .66], [3, 4, .95], [4, 5, .95]]) kit.face(P(a, -1), P(b, -1), P(b, 1), P(a, 1), rgb(W, k));
      }
      line.solids.push([s, J, .4, .55]);
    }

    function dress(D, P) {
      const s0 = D.rows[0].s, s1 = D.rows.at(-1).s, J = (s, f, dj = 0) => D.edge(s) + D.dir * (f * D.w(s) + dj), under = [], inside = (s, m = 0) => under.some(([p, q]) => s > p - m && s < q + m);
      const box = (s, f, dj, K, size, hex, lit = LIT) => kit.box(s, J(s, f, dj), h + K, size, hex, lit), n = LOW ? 4 : FINE ? 8 : 6;
      const tube = (s, pts, hex, k = n, to = kit) => to.pipe(s, pts.map(([f, dj, K, R, q = 0]) => [q * way, J(s, f, dj), h + K, R]), k, hex);
      const stand = (s, f, dj, m = .2) => line.solids.push([s, J(s, f, dj), m, m]);
      const every = (p, q, step) => { const c = Math.max(1, Math.round((q - p) / step)); return Array.from({ length: c + 1 }, (_, i) => p + (q - p) * i / c); };
      const clip = ([p, q]) => { const [u, v] = sort(at(p), at(q)); return [Math.max(u, s0 + .4), Math.min(v, s1 - .4)]; };

      for (const [p, q, kind, top, more] of P.roofs || []) { const z = clip([p, q]); if (z[1] - z[0] > 4) { under.push(z); canopy(z, { ...KINDS[kind], ...more }, top); } }

      function canopy([p, q], K, top) {
        const thick = K.thick || .12, R = every(p, q, K.fold ? K.fold[0] / 2 : 3).map(s => line.at(s)), F = K.fold, up = (r, i) => F && i % 2 ? F[1] : 0, idx = new Map(R.map((r, i) => [r, i]));
        const pt = (k, dK = 0) => r => [J(r.s, K.roof[k][0], K.roof[k][1]), h + K.roof[k][2] + dK + up(r, idx.get(r))], tint = rgb(K.under), cap = rgb(top), rim = rgb(top, .82);
        for (let k = 0; k + 1 < K.roof.length; k++) {
          deck.band(R, pt(k), pt(k + 1), tint, tint, (r, i, j) => K.conc ? [0, .3] : [r.s / 3.2, j / 3.2]); kit.band(R, pt(k, thick), pt(k + 1, thick), cap);
          for (const r of [R[0], R.at(-1)]) kit.face(line.P(r, ...pt(k)(r)), line.P(r, ...pt(k + 1)(r)), line.P(r, ...pt(k + 1, thick)(r)), line.P(r, ...pt(k, thick)(r)), rim);
        }
        for (const k of [0, K.roof.length - 1]) kit.band(R, pt(k, -.07), pt(k, thick + .02), K.rim ? rgb(K.rim, .84) : rim, K.rim ? rgb(K.rim) : cap);
        // 棚端橫樑掛的站名：1 白底藍字、2 藍底白字
        if (K.cap) for (const [r, g] of [[R[0], -1], [R.at(-1), 1]]) { const lo = Math.min(...K.roof.map(q => q[2])), w = Math.min(3.2, D.w(r.s) * .8), [cell, H] = K.cap === 2 ? [CAP, w / 3.5] : [NAME, w / 5], j = J(r.s, .5), y = h + lo - H / 2 + .16; kit.box(r.s + g * .06, j, y, [.1, H + .1, w + .1], K.cap === 2 ? 0x1f4f9c : 0xd9dad5, LIT); board.card(r.s + g * .13, j, y, w, H, uv(cell), g > 0 ? "+" : "-", 1); }
        // 沿線的檁條與桁架弦桿
        if (!K.conc && !LOW) for (let k = 0; k + 1 < K.roof.length; k++) for (const z of K.roof.length > 2 ? [.5] : [.25, .5, .75]) { const mid = d => r => { const A = pt(k)(r), B = pt(k + 1)(r); return [A[0] + (B[0] - A[0]) * z, A[1] + (B[1] - A[1]) * z + d]; }; kit.band(R, mid(-.13), mid(-.01), rgb(K.steel, .72), rgb(K.steel, .8)); }
        const S1 = every(p + Math.min(1.2, (q - p) * .1), q - Math.min(1.2, (q - p) * .1), K.every);
        for (const c of K.chords || []) {
          for (const [k0, k1] of [[2.72, 2.8], [3.2, 3.3]]) { const Q = d => r => [J(r.s, c), h + d]; kit.band(R, Q(k0), Q(k1), rgb(K.steel, .8), rgb(K.steel)); }
          for (let i = 0; i + 1 < S1.length; i++) { const L = S1[i + 1] - S1[i]; for (let m = 0; m < 4; m++) { const u = S1[i] + L * m / 4, v = L / 8; for (const [x, y] of [[0, v], [2 * v, v]]) kit.pipe(u, [[-x, J(u, c), h + 2.76, .03], [-y, J(u, c), h + 3.25, .03]], 3, K.steel); } }
          for (const s of S1) { const G = line.at(s); if (F) { const j = R.reduce((A, r) => Math.abs(r.s - s) < Math.abs(A.s - s) ? r : A); if (idx.get(j) % 2) kit.box(G.s, J(s, c), h + 3.75, [.09, .95, .09], K.steel, LIT); } }
        }
        for (const s of S1) {
          for (const path of K.posts?.(K) || []) tube(s, path, K.base && path[0][2] === 0 ? K.base : K.steel, path[0][3] > .2 ? n * 2 : n);
          for (const [f, dj, w, H = K.roof[0][2]] of K.square || []) { box(s, f, dj, H / 2, [w, H, w], K.steel); if (K.skirt) box(s, f, dj, K.skirt[0] / 2, [w + .03, K.skirt[0], w + .03], K.skirt[1]); }
          if (!K.square && K.skirt) tube(s, [[.5, 0, 0, (K.fat || .24) + .015], [.5, 0, K.skirt[0], (K.fat || .24) + .015]], K.skirt[1], n * 2);
          if (K.ring) tube(s, [[.5, 0, 1.35, (K.fat || .24) + .015], [.5, 0, 1.6, (K.fat || .24) + .015]], K.ring, n * 2);
          // 柱頂往兩緣伸的托樑；bow 是弧形的
          if (K.rib) for (const f of [.1, .9]) { const z = f0 => { const k = Math.max(1, K.roof.findIndex(q => q[0] >= f0)), [A, B] = [K.roof[k - 1], K.roof[k]]; return A[2] + (B[2] - A[2]) * (f0 - A[0]) / (B[0] - A[0]); }; if (K.bow) tube(s, [[.5, 0, 2.1, .2], [.5 + (f - .5) * .3, 0, 2.75, .17], [.5 + (f - .5) * .7, 0, 3.18, .14], [f, 0, z(f) - .06, .1]], K.steel); else kit.beam(s, [J(s, .5), h + z(.5) - .02], [J(s, f), h + z(f) - .02], K.rib, .3, K.under); }
          if (K.rail && s !== S1.at(-1)) for (const [f, dj] of (K.square || []).slice(0, 1)) { const L = S1[1] - S1[0]; box(s + L / 2, f, dj, .82, [L - .4, .07, .07], K.rail); box(s + L / 2, f, dj, .45, [L - .4, .05, .05], K.rail); }
          const foot = K.posts?.(K)[0]?.[0] || [...(K.square[0]), 0]; for (const path of K.posts?.(K) || []) if (path[0][2] <= .75 && path[0][2] >= 0) stand(s, path[0][0], path[0][1], .22);
          if (K.foot) box(s, foot[0], foot[1], .36, [.42, .72, .42], K.foot); else if (!K.conc && !K.base && kind0(K)) box(s, foot[0], foot[1], .05, [.34, .1, .34], 0x8f8d86);
          if (!K.conc) for (let k = 0; k + 1 < K.roof.length; k++) { const r = line.at(s), A = K.roof[k], B = K.roof[k + 1]; if (!F) kit.beam(s, [J(s, A[0], A[1]), h + A[2] - .02], [J(s, B[0], B[1]), h + B[2] - .02], .07, .14, K.steel); }
        }
        // 棚下的日光燈
        for (let i = 0; i + 1 < S1.length; i++) { const s = (S1[i] + S1[i + 1]) / 2, k = K.roof[0], m = K.roof[1], f = .45, j = J(s, k[0] + (m[0] - k[0]) * f, k[1] + (m[1] - k[1]) * f), y = h + k[2] + (m[2] - k[2]) * f - .2, r = line.at(s); kit.box(s, j, y + .05, [1.3, .07, .16], 0xc9cdcc, LIT); light.face(line.Q(r, -.6, j - .06, y), line.Q(r, .6, j - .06, y), line.Q(r, .6, j + .06, y), line.Q(r, -.6, j + .06, y), rgb(0xfffdf2, 1.1)); }
      }

      const gates = (P.gate || []).map(([m, w]) => [at(m) - w, at(m) + w]), shut = s => !gates.some(([p, q]) => s > p && s < q);
      if (P.fence && !D.island) {
        const runs = []; let q = []; for (const r of D.rows) { if (r.s > s0 + .3 && r.s < s1 - .3 && shut(r.s)) q.push(r); else { if (q.length > 1) runs.push(q); q = []; } } if (q.length > 1) runs.push(q);
        for (const Q of runs) fence(Q, ...P.fence);
      }
      function fence(Q, kind, hex = 0x8a8a84, tall = 1.12) {
        const back = (r, dj = -.12) => J(r.s, 1, dj), a = Q[0].s, b = Q.at(-1).s;
        const rail = (K, H, W, c, dj = -.12) => { for (const x of [-W / 2, W / 2]) kit.band(Q, r => [back(r, dj) + x, h + K - H / 2], r => [back(r, dj) + x, h + K + H / 2], rgb(c, .82), rgb(c, .92)); kit.band(Q, r => [back(r, dj) - W / 2, h + K + H / 2], r => [back(r, dj) + W / 2, h + K + H / 2], rgb(c)); };
        const slats = (step, w, K0, K1, color) => { let i = 0; for (let s = a; s <= b; s += LOW ? step * 2 : step) { const r = nearest(Q, s), g = s - r.s, j = back(r), w1 = (LOW ? w * 1.5 : w) / 2, c = color(i++); kit.face(line.Q(r, g - w1, j, h + K0), line.Q(r, g + w1, j, h + K0), line.Q(r, g + w1, j, h + K1), line.Q(r, g - w1, j, h + K1), null, null, [rgb(c, .78), rgb(c, .78), rgb(c, .95), rgb(c, .95)]); } };
        const poles = (step, w, H, c) => { for (const s of every(a, b, step)) box(s, 1, -.12, H / 2, [w, H, w], c); };
        if (kind === "log") { poles(2, .16, 1.2, hex); rail(1.06, .13, .13, hex); rail(.72, .1, .1, hex); rail(.38, .1, .1, hex); }
        else if (kind === "bar") { poles(2.6, .07, tall, hex); rail(tall - .03, .06, .06, hex); rail(.12, .05, .05, hex); slats(.15, .028, .12, tall - .05, () => hex); }
        else if (kind === "picket") { rail(.34, .1, .05, hex); rail(.86, .1, .05, hex); slats(.2, .13, .04, 1.08, i => i % 3 ? hex : 0x8d8779); poles(3, .16, 1.16, hex); }
        else if (kind === "slat") { rail(.4, .1, .06, 0x3a2f28, -.06); rail(1.02, .1, .06, 0x3a2f28, -.06); slats(.19, .17, .04, 1.3, i => i % 2 ? 0xc56a2c : 0x2c2724); }
        else if (kind === "wall") { kit.band(Q, r => [back(r, -.22), h], r => [back(r, -.22), h + 1.02], rgb(hex, .8), rgb(hex)); kit.band(Q, r => [back(r, -.02), h - .3], r => [back(r, -.02), h + 1.02], rgb(hex, .8), rgb(hex)); kit.band(Q, r => [back(r, -.26), h + 1.02], r => [back(r, .02), h + 1.02], rgb(hex, 1.06)); rail(1.22, .06, .06, 0xb9bfc0); poles(2.9, .05, 1.2, 0xb9bfc0); }
        else if (kind === "glass") { poles(1.6, .06, 1.2, hex); rail(1.2, .06, .06, hex); glass.band(Q, r => [back(r), h + .1], r => [back(r), h + 1.14], rgb(0x9fc9b8)); }
      }

      const F = D.island ? .5 : 1, L = D.island ? 0 : -.5;
      const lit = []; if (P.lamps) { const [kind, step, hex = 0x8f9798] = P.lamps; for (let m = -400; m <= 400; m += step) { const s = at(m); if (s < s0 + 2 || s > s1 - 2 || inside(s, 1.2) || !shut(s)) continue; lit.push(s); lamp(s, kind, hex); } }
      function lamp(s, kind, c) {
        const y = kind === "lantern" ? 3.3 : kind === "iron" ? 3.1 : 4.3; stand(s, F, L, .16);
        tube(s, kind === "iron" ? [[F, L, 0, .16], [F, L, .3, .15], [F, L, .42, .08], [F, L, y, .055]] : [[F, L, 0, .1], [F, L, .25, .06], [F, L, y, .048]], kind === "iron" ? 0x3b4042 : c);
        if (kind === "lantern" || kind === "iron") { tube(s, [[F, L, y, .07], [F, L, y + .1, .17], [F, L, y + .42, .23]], 0xf3f1e6, n, light); tube(s, [[F, L, y + .42, .36], [F, L, y + .62, .05]], kind === "iron" ? 0x2f3436 : 0x7d8586); }
        else if (kind === "led") { tube(s, [[F, L, y - .05, .035], [F, L - .75, y + .12, .03]], c, 4); box(s, F, L - .9, y + .13, [.22, .07, .55], 0xd9dcdb); }
        else { for (const q of [-1, 1]) { kit.pipe(s, [[0, J(s, F, L), h + y - .15, .03], [q * .55, J(s, F, L), h + y, .03]], 4, c); kit.box(s + q * .72, J(s, F, L), h + y + .02, [.42, .1, .22], 0xe4e6e2, LIT); } }
        if (kind === "plate") for (const q of [1, -1]) board.card(s, J(s, F, L) + q * .07, h + 2.35, .36, .62, uv(PLATE), q, 1);
      }

      // 站名牌：靠兩端各一塊，面向軌道；島式月台兩面都看得到
      if (P.sign) for (const f of s1 - s0 > 90 ? [.2, .52, .84] : [.25, .78]) {
        let s = s0 + (s1 - s0) * f; for (let k = 0; k < 40 && (inside(s, 1.4) || !shut(s - 1) || !shut(s + 1) || lit.some(q => Math.abs(q - s) < 1.7)) && s < s1 - 2; k++) s += .9; if (s > s1 - 1.5) continue;
        const kind = P.sign, w = kind === "sea" ? 2.4 : 1.55, H = kind === "sea" ? 1.25 : 1.02, y = kind === "sea" ? 1.3 : 1.72, dirs = D.island ? [1, -1] : [-D.dir], legs = kind === "brown" ? 0x4a2f28 : kind === "sea" ? 0x3f3129 : 0xb4b9b8;
        for (const q of [-w / 2 - .05, w / 2 + .05]) box(s + q, F, L, (y + H / 2) / 2, [.08, y + H / 2, .08], legs);
        box(s, F, L, y, [w + .12, H + .08, .07], legs);
        for (const d of dirs) { const ahead = d * line.side < 0, next = ahead === way > 0, j = J(s, F, L) + d * .042; board.card(s, j, h + y, w, H, uv(BOARDS[next ? 1 : 0]), d, 1); if (kind === "penta") { const r = line.at(s), u = d * line.side, q = x => line.Q(r, x * u, j, h + y + H / 2), top = line.Q(r, 0, j, h + y + H / 2 + .32); board.face(q(-w / 2), q(w / 2), top, top, rgb(0xf7f8f5)); } }
        if (kind === "penta") for (const q of [-1, 1]) kit.pipe(s, [[q * (w / 2 + .05), J(s, F, L), h + y + H / 2, .04], [0, J(s, F, L), h + y + H / 2 + .36, .04]], 4, legs);
        if (kind === "sea") box(s, F, L - .3, .42, [2.6, .1, .5], 0xc9cac5);
      }

      const seat = { wood: [0x8a6547, 0x9c9a92], stone: [0xa9a69c, 0x8f8d85], iron: [0x2f3335, 0x2f3335], blue: [0x3b6fb0, 0x8f9798], black: [0x2c2f31, 0x8f9798], green: [0x4d9a7c, 0x8f9798], orange: [0xd9743a, 0x8f9798], mix: [0xd9743a, 0x8f9798] };
      const seats = P.bench && (Array.isArray(P.bench[1]) ? P.bench[1] : (P.roofs || []).flatMap(([p, q]) => q - p < 8 ? [(p + q) / 2] : every(p + 4.2, q - 4.2, P.bench[1])));
      for (const m of seats || []) {
        const s = at(m), [c, leg] = seat[P.bench[0]], f = D.island ? .5 : 1, dj = D.island ? .55 : -.62; if (s < s0 + 2 || s > s1 - 2 || !shut(s)) continue;
        if (["wood", "stone", "iron"].includes(P.bench[0])) { box(s, f, dj, .43, [2, .07, .42], c); for (const q of [-.75, .75]) box(s + q, f, dj, .2, [.22, .4, .34], leg); if (P.bench[0] === "iron") box(s, f, dj + .2, .72, [2, .42, .05], c); }
        else { for (let i = 0; i < 4; i++) { const k = P.bench[0] === "mix" ? [0xd9743a, 0x4f9a5c, 0xe0b23c, 0x4f9a5c][i] : c, x = (i - 1.5) * .54; box(s + x, f, dj, .43, [.46, .06, .42], k); box(s + x, f, dj + .2, .67, [.46, .42, .05], k); } box(s, f, dj, .34, [2.1, .06, .1], leg); for (const q of [-.8, .8]) box(s + q, f, dj, .17, [.08, .34, .4], leg); }
      }
      for (const m of P.boxes || []) { const s = at(m); if (s > s0 + 1 && s < s1 - 1) { box(s, 1, -.55, .74, [.92, 1.48, .5], 0xd4d6d1); box(s, 1, -.55, .06, [.98, .12, .56], 0x9a988f); } }
      // 灌木：暗色的心，外面疊一層大小不一的葉叢，頂上亮、底下暗
      const bush = (s, f, dj, k) => {
        const r = dice(spec.code + "bush" + s.toFixed(1)), base = line.at(s), j0 = J(s, f, dj), hex = [0x5d8a45, 0x6b9449, 0x527f3c, 0x7a9450][Math.floor(r() * 4)], R = .5 * k, H = .84 * k;
        tube(s, [[f, dj, 0, R * .7], [f, dj, H * .45, R * .86], [f, dj, H * .8, R * .55], [f, dj, H * .92, .02]], 0x2f4a26, LOW ? 5 : 7);
        for (let i = 0, n = LOW ? 26 : 74; i < n; i++) {
          const y = (i + .5) / n, w = i * 2.39996 + r() * .5, q = R * Math.sqrt(1 - (y * 1.02 - .3) ** 2 * 1.6) * (.86 + r() * .3), u = Math.cos(w), v = Math.sin(w), K = h + H * (.06 + y * .98), z = (LOW ? .2 : .125) * (.8 + r() * .5) * Math.sqrt(k), t0 = r() * 6.3, tilt = .35 + r() * .5;
          const p = c => { const a = t0 + c * Math.PI / 2, x = Math.cos(a) * z, g = Math.sin(a) * z; return line.Q(base, u * q - v * x - u * g * tilt, j0 + v * q + u * x - v * g * tilt, K + g); }, C = rgb(hex, (.6 + y * .55) * (.8 + r() * .4)), n0 = line.Q(base, u, j0 + v, h + .5 + y * .6), o0 = line.Q(base, 0, j0, h), N = [n0[0] - o0[0], n0[1] - o0[1], n0[2] - o0[2]].map(x => x / 1.4), id = [0, 1, 2, 3].map(c => kit.put(p(c), N, C, .995, .005));
          kit.I.push(id[0], id[1], id[2], id[0], id[2], id[3]);
        }
        stand(s, f, dj, .5);
      };
      for (const m of P.bushes || []) { const s = at(m); if (s > s0 + 1 && s < s1 - 1) { bush(s, D.island ? .5 : .82, 0, .85); box(s, D.island ? .5 : .82, 0, .1, [.9, .2, .9], 0xa39f94); } }
      for (const z of P.hedge || []) { const [p, q] = clip(z); for (let s = p, i = 0; s < q; s += .62, i++) bush(s, .5, (i % 3 - 1) * .24, .74 + (i * 7 % 5) * .06); }
      if (P.posts) for (let i = 0; i < 5; i++) box(at(P.posts[0]), .12 + i * .17, 0, .45, [.12, .9, .12], P.posts[1]);
    }

    const map = names(job, S, mine.sign, T, LOW);
    const put = (k, mat, name, cast) => { const m = k.I.length && k.mesh(mat, "platform-st6-" + name); if (m) { m.castShadow = !!cast; m.receiveShadow = !mat.isMeshBasicMaterial; job.add(m); } };
    put(kit, lambert(map), "parts", true); put(deck, lambert(deckMap()), "deck"); put(light, basic(map), "light"); put(board, plain(map), "names"); put(floor, lambert(o.floorMap), "floor");
    if (glass.I.length) put(glass, new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .42, depthWrite: false }), "glass");
    return { opp: faces.length > 1, miss: S.P ? S.P.filter(P => !faces.some(f => f[1] === P)).map(P => P.r.join()) : [], base: +(base - e.s).toFixed(1), way };
  }
  const kind0 = K => (K.posts?.(K)[0]?.[0]?.[2] ?? 1) === 0;

  // ───────────────────────── 半地下的拱頂站 ─────────────────────────
  // 林榮新光：兩側月台、中間沒有柱子，牆往上彎成混凝土拱頂，一段一段開天窗。
  // q 是 ride-st6.js 地下站算好的斷面（rows 的 wall／back 是兩邊月台的後牆）與零件。
  function vault(job, S, q, { T, Kit, rgb, LOW, basic, nearest }) {
    const { line, e } = job, { rows, h, F, d, kit, light, floor, bed } = q, spot = place(job, S.at); if (!spot) return false;
    const { sky, wall } = S.hall, { base, way } = spot, at = m => base + way * m, s0 = rows[0].s, s1 = rows.at(-1).s, foot = h + 2.7, glow = new Kit(line), board = new Kit(line), LIT = [.86, .7, 1, .5, .78];
    for (const r of rows) r.back = r.opp - 1.78 - 4.6;
    const f0 = LOW ? [0, .03, .1, .28, .5, .72, .9, .97, 1] : [0, .01, .04, .09, .17, .28, .39, .5, .61, .72, .83, .91, .96, .99, 1], rise = f => foot + (F + .02 - foot) * (1 - Math.abs(2 * f - 1) ** 3.2) ** (1 / 2.4), pt = f => r => [r.wall + (r.back - r.wall) * f, rise(f)];
    const bright = f => .52 + .4 * (rise(f) - foot) / (F - foot), n = Math.ceil((s1 - s0) / (LOW ? 4 : 2)), R = Array.from({ length: n + 1 }, (_, i) => { const s = s0 + (s1 - s0) * i / n, r = line.at(s), k = Math.min(rows.length - 2, Math.max(0, rows.findIndex(v => v.s > s) - 1)), a = rows[k], b = rows[k + 1], z = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))); for (const v of ["wall", "back", "opp"]) r[v] = a[v] + (b[v] - a[v]) * z; return r; });
    const open = r => sky.some(([p, v]) => { const [a, b] = [at(p), at(v)].sort((x, y) => x - y); return r.s >= a && r.s <= b; }), runs = [];
    for (const r of R) { const k = open(r), last = runs.at(-1); if (last?.k === k) last.R.push(r); else { if (last) last.R.push(r); runs.push({ k, R: [r] }); } }
    for (const f of [0, 1]) kit.band(R, r => [pt(f)(r)[0], h], r => [pt(f)(r)[0], foot], rgb(wall, .56), rgb(wall, bright(f)));
    for (let i = 0; i + 1 < f0.length; i++) { const a = f0[i], b = f0[i + 1], mid = a > .25 && b < .75; for (const v of runs) if (v.R.length > 1) { const on = mid && v.k; (on ? glow : kit).band(v.R, pt(a), pt(b), on ? rgb(0xf2f7f8) : rgb(wall, bright(a)), on ? rgb(0xf2f7f8) : rgb(wall, bright(b))); } }
    for (const v of runs) if (v.k) for (const r of v.R.filter((_, i) => i % 2 === 0)) for (let i = 0; i + 1 < f0.length; i++) if (f0[i] > .25 && f0[i + 1] < .75) kit.beam(r.s, pt(f0[i])(r).map((x, k) => x - k * .06), pt(f0[i + 1])(r).map((x, k) => x - k * .06), .1, .14, 0x77796f);
    // 兩座月台的地面，中間兩股道床
    floor.band(rows, r => [d, h], r => [r.wall, h], rgb(0xf3ead6, .96), rgb(0xf3ead6, .8), (r, i, J) => [r.s / 3.2, 1 - (J - d) / 8]); floor.band(rows, r => [r.opp - 1.78, h], r => [r.back, h], rgb(0xf3ead6, .96), rgb(0xf3ead6, .8), (r, i, J) => [r.s / 3.2, 1 - Math.abs(J - r.opp + 1.78) / 8]);
    for (const V of [rows, ...q.beyond()]) { const own = V === rows, k = r => r.dim ?? 1, X = r => r.opp, at16 = (r, i, J) => [r.s / 1.6, J / 1.6]; bed.band(V, r => [own ? -3.08 : X(r) + 2.1, -.45], r => [own ? X(r) - 1.78 : X(r) - 2.1, -.45], r => rgb(0xffffff, .86 * k(r)), r => rgb(0xffffff, .74 * k(r)), at16);
      for (const x of [-.57, .57]) { kit.band(V, r => [X(r) + x - .036, -.22], r => [X(r) + x + .036, -.22], r => rgb(0xc9ccce, .84 * k(r))); kit.band(V, r => [X(r) + x + .036, -.22], r => [X(r) + x + .036, -.4], r => rgb(0x4c3d34, .6 * k(r))); }
      if (!own) { const c = [r => rgb(0x6d6b66, .62 * r.dim), r => rgb(0x6d6b66, .4 * r.dim)]; for (const x of [-2.1, 2.1]) kit.band(V, r => [X(r) + x, -.45], r => [X(r) + x, 4.9], ...c); kit.band(V, r => [X(r) - 2.1, 4.9], r => [X(r) + 2.1, 4.9], c[1]); } }
    kit.band(rows, r => [r.opp - 1.78, -.45], r => [r.opp - 1.78, h - .2], rgb(0x837e76, .5), rgb(0x837e76, .7)); kit.band(rows, r => [r.opp - 1.78, h - .2], r => [r.opp - 1.78, h], rgb(0xb8b5ab, .8), rgb(0xe9e6da, .95));
    // 兩端的牆，留兩個隧道口
    for (const r of [R[0], R.at(-1)]) {
      const X = [...new Set([...f0.map(f => pt(f)(r)[0]), d, -3.08, r.opp + 2.1, r.opp - 2.1])].filter(x => x <= r.wall && x >= r.back).sort((a, b) => a - b), top = x => rise((x - r.wall) / (r.back - r.wall)), P = (j, k) => line.Q(r, r === R[0] ? -.06 : .06, j, k);
      for (let i = 0; i + 1 < X.length; i++) { const a = X[i], b = X[i + 1], m = (a + b) / 2, k = m > -3.08 && m < d ? F - .05 : Math.abs(m - r.opp) < 2.1 ? 4.9 : -.45; if (top(m) > k) kit.face(P(a, k), P(b, k), P(b, Math.max(k, top(b))), P(a, Math.max(k, top(a))), rgb(wall, .56)); }
      const z = line.at(r.s + (r === R[0] ? -2.1 : 2.1)); kit.face(line.P(z, -3.4, F - .05), line.P(z, 3.4, F - .05), line.P(z, 3.4, F + 1.6), line.P(z, -3.4, F + 1.6), rgb(0x17181a, .7));
    }
    // 牆上的燈帶、發亮的站名牌、長椅
    const side = [[r => r.wall, -1], [r => r.back, 1]];
    for (const [J, v] of side) for (let s = s0 + 4; s < s1 - 4; s += 6) { const r = line.at(s), j = J(nearest(rows, s)); light.face(line.Q(r, -1, j + v * .05, foot - .16), line.Q(r, 1, j + v * .05, foot - .16), line.Q(r, 1, j + v * .24, foot - .1), line.Q(r, -1, j + v * .24, foot - .1), rgb(0xfff6df, 1.25)); }
    for (const [J, v] of side) for (let m = -120, i = 0; m <= 110; m += 23, i++) { const s = at(m); if (s < s0 + 4 || s > s1 - 4) continue; const j = J(nearest(rows, s)); if (i % 2) { kit.box(s, j + v * .3, h + .43, [2.1, .07, .42], 0x2c2f31, LIT); kit.box(s, j + v * .1, h + .72, [2.1, .42, .05], 0x2c2f31, LIT); for (const x of [-.8, .8]) kit.box(s + x, j + v * .3, h + .2, [.08, .4, .36], 0x8f9798, LIT); }
      else { kit.box(s, j + v * .06, h + 1.75, [1.66, 1.12, .1], 0x4f5557, LIT); const next = v * line.side < 0 === way > 0; board.card(s, j + v * .115, h + 1.75, 1.55, 1.02, uv(BOARDS[next ? 1 : 0]), v, 1); } }
    const put = (k, mat, name) => { const m = k.mesh(mat, "platform-st6-" + name); if (m) job.add(m); return m; };
    put(board, basic(names(job, S, "green", T, LOW)), "names");
    // 天窗跟著外面的天色
    const pane = put(glow, basic(null, { fog: false }), "skylight"); if (pane) pane.onBeforeRender = () => pane.material.color.setScalar(.05 + .95 * (1 - (window.RideEnv2?.look?.F?.N || 0)));
    return true;
  }

  // 到站看板：有棚的地方掛在棚下，露天的地方自己立柱
  function hang(trip, data, cases) {
    const S = site(data.spec); if (!S?.at || !cases.length) return cases;
    const [E, N, deg] = S.at, rad = deg * Math.PI / 180, dir = s => { const p = trip.position(s - 8), q = trip.position(s + 8); return Math.sign((q[0] - p[0]) * Math.sin(rad) + (q[1] - p[1]) * Math.cos(rad)) || 1; };
    let base = data.s, best = 1 / 0; for (let s = data.s - 320; s <= data.s + 320; s += 2) { const p = trip.position(s), l = (p[0] - E) ** 2 + (p[1] - N) ** 2; if (l < best) { best = l; base = s; } }
    if (S.none) return [];
    const way = dir(base), p0 = trip.position(base), turn = way * data.side, P = mineOf(S, turn, (p0[0] - E) * Math.cos(rad) - (p0[1] - N) * Math.sin(rad) + turn * (data.d + (data.w ?? 4) / 2));
    for (const c of cases) {
      const m = way * (c.s - base), roof = (P.roofs || []).find(([p, q]) => m > p + 1 && m < q - 1), K = roof && { ...KINDS[roof[2]], ...roof[4] };
      if (!K) { c.supports = true; continue; }
      const [p, q] = roof, L = q - p, a = p + Math.min(1.2, L * .1), n = Math.max(1, Math.round((L - 2 * (a - p)) / K.every)), bay = (L - 2 * (a - p)) / n, to = a + (Math.min(n - 1, Math.max(0, Math.floor((m - a) / bay))) + .3) * bay, move = way * (to - m); c.s += move; c.ds += move;
      const f = (c.heads[0].x - data.d) / c.span, k = Math.max(1, K.roof.findIndex(q => q[0] >= f)), [A, B] = [K.roof[k - 1], K.roof[k]]; c.H = Math.max(c.y + c.h / 2 + .12, A[2] + (B[2] - A[2]) * Math.min(1, Math.max(0, (f - A[0]) / (B[0] - A[0] || 1))) - .04);
    }
    return cases;
  }

  window.RideBranch = { v: 1, SITES, KINDS, site, floors: FLOORS, pave, build, vault, hang };
})();
