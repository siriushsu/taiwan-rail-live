// 車站周邊照照片核對過的大樓：款式、牆色、屋頂照現場照片定。id 是 OpenStreetMap 編號；同一地點拆成好幾塊、或要指定位置的用 at 給經緯度。
// st 款式見 landscape-web/engine/shared/tw-towers.mjs 檔頭；crown 0 平頂 1 構架 5 斜頂 7 圓盤餐廳；round 是圓柱形塔樓的半徑（公尺）。
export const STATION_TOWERS = [
  // 臺北
  { id: 160703408, name: '台北凱撒', st: 8, wall: '#e2e0da', crown: 0 },
  { id: 244386582, name: '台北天成', st: 4, wall: '#aaa59d', crown: 0 },
  { id: 204711207, name: '亞洲廣場', st: 7, wall: '#a1857c', crown: 0 },
  // 基隆
  { id: 533176627, name: '華冠大樓', st: 6, wall: '#4b707c', crown: 0 },
  // 松山
  { id: 298601637, name: '松山車站B棟', st: 6, wall: '#5a6266', crown: 0 },
  // 板橋
  { id: 233076404, name: '東方富域', st: 2, wall: '#cfc8b8', crown: 5 },
  { id: 626898411, name: '百揚', st: 4, wall: '#c6cacd', crown: 5 },
  { id: 220082958, name: '大遠百', st: 6, wall: '#4b5d6c', crown: 0 },
  // 桃園
  { id: 540106162, name: '桃園水利', st: 7, wall: '#cdc2b1', crown: 0 },
  { id: 1431642545, name: '統領廣場', st: 6, wall: '#8d99a1', crown: 0 },
  // 臺中
  { id: 253356949, name: '李方艾美', st: 6, wall: '#44525c', crown: 7 },
  { id: 11523334, name: '大魯閣新時代', st: 11, wall: '#aaa8a3', crown: 0 },
  // 臺南
  { id: 255990927, name: '香格里拉', at: [120.21416, 22.99647], st: 6, wall: '#73a19e', crown: 0, round: 17 },
  { id: 160314789, name: '國賓大樓', st: 8, wall: '#eceae4', crown: 0 },
  { id: 160314786, name: '中華電信', st: 8, wall: '#bca99e', crown: 0 },
  { id: 203984821, name: 'FOCUS', st: 6, wall: '#8c9ba3', crown: 0 },
  // 高雄
  { id: 5663920, name: '漢神巨蛋', st: 11, wall: '#a5a19b', crown: 0 },
  // 竹北高鐵站前：深色玻璃的弧形大樓，旁邊兩棟藍玻璃
  { id: 1349560153, name: '暐順經貿大樓', st: 6, wall: '#3a4852', round: 21 },
  { id: 320137530, name: '馥邑雙星A', st: 6, wall: '#54768f' },
  { id: 1002978636, name: '馥邑雙星B', st: 6, wall: '#54768f' },
]
