// 要做到條件才一直能開的 61 款，不在這裡的 16 款一開始就能開：每條路線都有一款能開的車，路線一條都不鎖。
// 每組只看一個只增不減的數字。count 是算法（core/unlock.js 的 COUNT），cars 是 [門檻, 車款, 只算哪些路線]，整組都看同樣的路線就寫在 on。
// min：數字加一大約要幾分鐘，用來挑「最接近的一款」。
const TRA = /^tra-/, EAST = /^tra-(yilan|north-link|taitung|south-link|pingtung)$/;
export const GROUPS = [
  { id: 'emu', count: 'runs', min: 6, cars: [[1, 'emu400'], [6, 'emu300'], [18, 'emu200'], [36, 'emu1200'], [60, 'emu100']] },
  { id: 'local', count: 'stops', min: 4, on: TRA, cars: [[10, 'emu800'], [22, 'emu900'], [40, 'emu600'], [60, 'emu700']] },
  { id: 'express', count: 'km', min: 0.9, cars: [[30, 'e200'], [90, 'temu2000'], [150, 'emu3000'], [250, 'e1000']] },
  { id: 'east', count: 'stops', min: 4.5, on: EAST, cars: [[5, 'dr3100'], [10, 'dr3000'], [16, 'temu1000'], [22, 'dr2800'], [28, 'dr2700']] },
  { id: 'tour', count: 'stops', min: 4.5, cars: [[6, 'blue', /^tra-south-link$/], [7, 'haifeng', /^tra-yilan$/], [7, 'shanlan', /^tra-taitung$/]] },
  { id: 'loco', count: 'loco', min: 1, cars: [[20, 'r200'], [45, 'e300'], [70, 'e400'], [95, 'r180'], [120, 'r150'], [145, 'e100'], [170, 'r100'], [195, 'r20'], [220, 'e500']] },
  { id: 'shunter', count: 'you', min: 5, cars: [[15, 's200'], [50, 's400'], [70, 'dhl100']] },
  { id: 'steam', count: 'greets', min: 5, cars: [[6, 'ck124'], [15, 'dt668'], [26, 'ct250'], [40, 'ck101'], [55, 'ct273']] },
  { id: 'loop', count: 'lines', min: 7, cars: [[4, 'shanhai', /^tra-(yilan|north-link|taitung|south-link)$/], [4, 'pingyuan', /^tra-(west-north|mountain|west-south|pingtung)$/],
    [12, 'mingri', TRA], [35, 'xmas-sleigh', /./]] },
  { id: 'forest', count: 'stops', min: 5, on: /^afr-/, cars: [[2, 'dl38'], [5, 'dl45'], [8, 'dl25'], [12, 'shay31']] },
  { id: 'sugar', count: 'stops', min: 16, on: /^tsc-/, cars: [[1, 'tscdiema'], [2, 'tsc346'], [3, 'tscvictory']] },
  { id: 'metro', count: 'stops', min: 3, cars: [[3, 'val256', /^mrt-BR$/], [3, 'c341', /^mrt-BL$/], [5, 'c301', /^mrt-R$/], [8, 'c381', /^mrt-[RG]$/], [24, 'cr381a', /^mrt-(?!Y)/],
    [4, 'airportexpress', /^tymc-/], [5, 'citadis', /^krtc-C$/], [4, 'shinkansen0', /^thsr-/]] },
  { id: 'daily', count: 'daily', min: 6, cars: [[1, 'emu800r'], [6, 'emu900-rescue'], [11, 'xmas-emu3000'], [15, 'tengyun']] },
];
