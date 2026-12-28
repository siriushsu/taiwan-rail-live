// 支線與小站照實站畫：雨棚的型式、長度、位置、頂色，欄杆、鋪面、路燈、站名牌、椅子，還有對面那座月台。
// 造型看實站照片，雨棚起訖與頂色量自國土測繪中心正射影像（2023–2024 年版）。
// 由 ride-st6.js 蓋台鐵月台時呼叫；表裡沒有的站照原本的樣子。
(() => {
  "use strict";
  // at：[東, 北, 往終點方位]（TWD97 公尺）。其餘數字都是「從 at 往終點方向幾公尺」，
  // 所以往返兩個方向、共用同一座車站的別條線都對得上。
  // I＝島式或只有一側的月台；L／R＝兩側都有月台時，往終點方向的左邊、右邊。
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
    }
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
    plank: { base: [96, 80, 66], edge: "#a5a299", line: "#d2a94a", board: .2 }
  };
  const pave = (F, dice) => (x, w, h) => {
    const r = dice("halt-floor" + F.base), m = h * .75 / 3.2, e = h / 5, [R, G, B] = F.base, shade = k => `rgb(${R * k},${G * k},${B * k})`;
    x.translate(0, h); x.scale(1, -1); x.fillStyle = shade(1); x.fillRect(0, 0, w, h);
    const size = F.tile || 0;
    if (size) for (let j = 0; j * size < 3.2; j++) for (let i = 0; i * size < 3; i++) { x.fillStyle = shade(.94 + r() * .1); x.fillRect(i * size * w / 3 + 1, j * size * m + 1, size * w / 3 - 1.6, size * m - 1.6); }
    if (F.board) for (let i = 0; i * F.board < 3; i++) { x.fillStyle = shade(.86 + r() * .26); x.fillRect(i * F.board * w / 3 + 1, 0, F.board * w / 3 - 2, h * .8); }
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
  const BOARDS = [[0, 0, 500, 330], [512, 0, 500, 330]], PLATE = [0, 340, 110, 172], NAME = [130, 340, 500, 100];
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
    const a = line.at(base - 8), b = line.at(base + 8); return best > 60 ** 2 ? null : { base, way: Math.sign((b.x - a.x) * Math.sin(rad) - (b.z - a.z) * Math.cos(rad)) || 1 };
  }

  // ───────────────────────── 組起來 ─────────────────────────
  // o：ride-st6.js 蓋到一半的月台（rows、寬度、鋪面）與它的零件
  function build(job, S, o) {
    const { T, Kit, rgb, LOW, FINE, sheet, deckMap, lambert, plain, basic, nearest, dice } = o, { t, e, line } = job, h = e.h, spec = e.spec, LIT = [.86, .7, 1, .5, .78];
    const spot = place(job, S.at); if (!spot) return null; const { base, way } = spot, at = m => base + way * m, sort = (p, q) => p < q ? [p, q] : [q, p];
    const mine = S.I || S.both || (way * line.side < 0 ? S.L : S.R), other = S.both || (S.I ? null : way * line.side < 0 ? S.R : S.L);
    const kit = new Kit(line), deck = new Kit(line), light = new Kit(line), board = new Kit(line), glass = new Kit(line), floor = new Kit(line, true);

    // 一座月台：edge 是靠軌道那條邊離軌道中心多遠，dir 是往後緣的方向
    const own = { rows: o.rows, edge: () => e.d, dir: 1, w: s => o.width(s), island: o.island };
    const faces = [[own, mine]];
    if (other) { const D = opposite(other); if (D) faces.push([D, other]); }
    for (const [D, P] of faces) dress(D, P);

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
      const D = { rows: long, edge: s => nearest(long, s).edge, dir: -1, w: s => nearest(long, s).w }, A = r => r.edge, B = r => r.edge - r.w, K = h + .01, low = r => t.kind(r.s) === 1 ? -.95 : -4.4;   // 地面站的牆腳埋進土裡，路堤外比軌道低的地方才不會懸空
      const C = r => A(r) - .8; floor.band(long, r => [A(r), K], r => [C(r), K], rgb(0xffffff), rgb(0xffffff), (r, i) => [r.s / 3, 1 - i * .2]); floor.band(long, r => [C(r), K], r => [B(r), K], rgb(0xffffff), rgb(0xffffff), (r, i) => [r.s / 3, i ? 0 : .75]);
      kit.band(long, r => [A(r), h - .18], r => [A(r), K], rgb(0xd8d2c4)); kit.band(long, r => [A(r), h - .31], r => [A(r), h - .18], rgb(0x464f55)); kit.band(long, r => [A(r), -.6], r => [A(r), h - .31], rgb(0x837e76, .74), rgb(0x837e76)); kit.band(long, r => [B(r), low(r)], r => [B(r), K], rgb(0x837e76, .7), rgb(0x90897c));
      for (const r of [long[0], long.at(-1)]) kit.face(line.P(r, A(r), low(r)), line.P(r, B(r), low(r)), line.P(r, B(r), K), line.P(r, A(r), K), rgb(0x837e76, .86));
      o.uproot?.(long, [Math.min(...long.map(B)) - .4, Math.max(...long.map(A)) + .2]); return D;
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
        for (const k of [0, K.roof.length - 1]) kit.band(R, pt(k, -.07), pt(k, thick + .02), rim, cap);
        // 沿線的檁條與桁架弦桿
        if (!K.conc && !LOW) for (let k = 0; k + 1 < K.roof.length; k++) for (const z of K.roof.length > 2 ? [.5] : [.25, .5, .75]) { const mid = d => r => { const A = pt(k)(r), B = pt(k + 1)(r); return [A[0] + (B[0] - A[0]) * z, A[1] + (B[1] - A[1]) * z + d]; }; kit.band(R, mid(-.13), mid(-.01), rgb(K.steel, .72), rgb(K.steel, .8)); }
        const S1 = every(p + Math.min(1.2, (q - p) * .1), q - Math.min(1.2, (q - p) * .1), K.every);
        for (const c of K.chords || []) {
          for (const [k0, k1] of [[2.72, 2.8], [3.2, 3.3]]) { const Q = d => r => [J(r.s, c), h + d]; kit.band(R, Q(k0), Q(k1), rgb(K.steel, .8), rgb(K.steel)); }
          for (let i = 0; i + 1 < S1.length; i++) { const L = S1[i + 1] - S1[i]; for (let m = 0; m < 4; m++) { const u = S1[i] + L * m / 4, v = L / 8; for (const [x, y] of [[0, v], [2 * v, v]]) kit.pipe(u, [[-x, J(u, c), h + 2.76, .03], [-y, J(u, c), h + 3.25, .03]], 3, K.steel); } }
          for (const s of S1) { const G = line.at(s); if (F) { const j = R.reduce((A, r) => Math.abs(r.s - s) < Math.abs(A.s - s) ? r : A); if (idx.get(j) % 2) kit.box(G.s, J(s, c), h + 3.75, [.09, .95, .09], K.steel, LIT); } }
        }
        for (const s of S1) {
          for (const path of K.posts?.() || []) tube(s, path, K.base && path[0][2] === 0 ? K.base : K.steel, path[0][3] > .2 ? n * 2 : n);
          for (const [f, dj, w] of K.square || []) box(s, f, dj, (K.roof[0][2]) / 2, [w, K.roof[0][2], w], K.steel);
          const foot = K.posts?.()[0]?.[0] || [...(K.square[0]), 0]; for (const path of K.posts?.() || []) if (path[0][2] <= .75 && path[0][2] >= 0) stand(s, path[0][0], path[0][1], .22);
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
      if (P.bench) for (const m of P.bench[1]) {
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
    return { opp: faces.length > 1, base: +(base - e.s).toFixed(1), way };
  }
  const kind0 = K => (K.posts?.()[0]?.[0]?.[2] ?? 1) === 0;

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
    const way = dir(base), P = S.I || S.both || (way * data.side < 0 ? S.L : S.R);
    for (const c of cases) {
      const m = way * (c.s - base), roof = (P.roofs || []).find(([p, q]) => m > p + 1 && m < q - 1), K = roof && KINDS[roof[2]];
      if (!K) { c.supports = true; continue; }
      const [p, q] = roof, L = q - p, a = p + Math.min(1.2, L * .1), n = Math.max(1, Math.round((L - 2 * (a - p)) / K.every)), bay = (L - 2 * (a - p)) / n, to = a + (Math.min(n - 1, Math.max(0, Math.floor((m - a) / bay))) + .3) * bay, move = way * (to - m); c.s += move; c.ds += move;
      const f = (c.heads[0].x - data.d) / c.span, k = Math.max(1, K.roof.findIndex(q => q[0] >= f)), [A, B] = [K.roof[k - 1], K.roof[k]]; c.H = Math.max(c.y + c.h / 2 + .12, A[2] + (B[2] - A[2]) * Math.min(1, Math.max(0, (f - A[0]) / (B[0] - A[0] || 1))) - .04);
    }
    return cases;
  }

  window.RideBranch = { v: 1, SITES, KINDS, site, floors: FLOORS, pave, build, vault, hang };
})();
