// 列車視角的場景包認得糖鐵：路線代號 tsc- 走林鐵那一套（762 公釐軌距、窄軌道床、平面車站），車站、車廂各自有表。
// 場景包是打包產物，沒有原始碼可重建，直接改沼平線、祝山線那一包（糖鐵共用）。
// 用法：node scripts/patch_ride_sugar.mjs [--write]   不加 --write 只檢查：還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，先跑 scripts/ride-sugar/install.mjs，再跑本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

// 站序跟 catalog.js 相同。side：從哪一側上下車，順著行進方向右 1、左 -1。h：腳踩的地方比軌面高多少；d：那塊地的邊到軌道中心；w：寬，1.5 以下不排候車的人
// 車站長什麼樣子寫在 ride/all/runtime/modules/stations/sugar.js
const XIHU = { name:'溪湖', code:'XH1', en:'Xihu', h:-.03, d:1.18, w:4.2, layout:'side' }, CAOPU = { name:'草埔', code:'XH2', en:'Caopu', h:-.3, d:1.18, w:1.5, layout:'side', back:20, front:20 };
const FLOWER = { name:'花卉中心', code:'QT1', en:'Flower Center', h:.3, d:1.18, w:2.2, layout:'side' }, CIAOTOU = { name:'捷運橋頭糖廠', code:'QT2', en:'MRT Ciaotou Sugar Refinery', h:.28, d:1.18, w:2, layout:'side', back:18, front:18 };
const WUSHULIN = { name:'烏樹林', code:'WS1', en:'Wushulin', h:.26, d:1.18, w:1.84, layout:'side' }, XINDINGPI = { name:'新頂埤', code:'WS2', en:'Xindingpi', h:.28, d:1.18, w:2.5, layout:'side' };
const XINYING = { name:'新營', code:'XY1', en:'Xinying', h:.32, d:1.18, w:2.7, layout:'side', back:12, front:12 }, ZHONGXING = { name:'中興', code:'XY2', en:'Zhongxing', h:.32, d:1.18, w:2.4, layout:'side' }, HUOSHAODIAN = { name:'火燒店', code:'XY3', en:'Huoshaodian', h:.32, d:1.18, w:4, layout:'side' };
const SUANTOU = { name:'蒜頭', code:'ST1', en:'Suantou', h:.3, d:1.18, w:3.5, layout:'side' }, NANYUAN = { name:'故宮南院', code:'ST2', en:'Palace Museum Southern Branch', h:.3, d:1.18, w:3.3, layout:'side', back:25, front:25 };
// 虎尾線不載客，沒有月台也沒有人等車。順序：糖廠、北溪厝舊站、九號到十三號裝車場
const HUWEI = '虎尾糖廠=Huwei Sugar Factory|北溪厝=Beixicuo|九號裝車場=No. 9 Loading Yard|十號裝車場=No. 10 Loading Yard|十一號裝車場=No. 11 Loading Yard|十二號裝車場=No. 12 Loading Yard|十三號裝車場=No. 13 Loading Yard'.split('|').map((x, i) => { const [name, en] = x.split('='); return { name, code:`HW${i+1}`, en, h:-.3, d:1.18, w:1.5, layout:'side', back:95, front:95 }; });
export const STATIONS = {
  'tsc-xihu-a': [{ ...XIHU, side:1, back:40, front:34 }, { ...CAOPU, side:1 }],
  'tsc-xihu-b': [{ ...CAOPU, side:-1 }, { ...XIHU, side:-1, back:34, front:40 }],
  'tsc-qiaotou-a': [{ ...FLOWER, side:-1, back:26, front:16 }, { ...CIAOTOU, side:-1 }],
  'tsc-qiaotou-b': [{ ...CIAOTOU, side:1 }, { ...FLOWER, side:1, back:16, front:26 }],
  'tsc-wushulin-a': [{ ...WUSHULIN, side:1, back:20, front:25 }, { ...XINDINGPI, side:1, back:50, front:52 }],
  'tsc-wushulin-b': [{ ...XINDINGPI, side:-1, back:52, front:50 }, { ...WUSHULIN, side:-1, back:25, front:20 }],
  'tsc-xinying-a': [{ ...XINYING, side:1 }, { ...ZHONGXING, side:-1, back:10, front:12 }, { ...HUOSHAODIAN, side:-1, back:19, front:21 }],
  'tsc-xinying-b': [{ ...HUOSHAODIAN, side:1, back:21, front:19 }, { ...ZHONGXING, side:1, back:12, front:10 }, { ...XINYING, side:-1 }],
  'tsc-suantou-a': [{ ...SUANTOU, side:1, back:48, front:36 }, { ...NANYUAN, side:-1 }],
  'tsc-suantou-b': [{ ...NANYUAN, side:1 }, { ...SUANTOU, side:-1, back:36, front:48 }],
  'tsc-huwei-a': HUWEI.map(x => ({ ...x, side:1 })),
  'tsc-huwei-b': HUWEI.toReversed().map(x => ({ ...x, side:-1 })),
};
// 沿線的地景格（1280 公尺見方，編號同地圖），離軌道 1.1 公里內的都要列；車包只載名單上的
export const TILES = 'E152_N2068 E152_N2069 E152_N2070 E153_N2067 E153_N2068 E153_N2069 E153_N2070 E153_N2071 E154_N2068 E154_N2069 E154_N2070 E154_N2071 E155_N2069 E155_N2070 E139_N1965 E139_N1966 E139_N1967 E140_N1964 E140_N1965 E140_N1966 E140_N1967 E141_N1964 E141_N1965 E141_N1966 E141_N1967 E143_N2016 E143_N2017 E143_N2018 E144_N2015 E144_N2016 E144_N2017 E144_N2018 E145_N2015 E145_N2016 E145_N2017 E145_N2018 E146_N2015 E146_N2016 E146_N2017 E138_N2011 E138_N2012 E138_N2013 E139_N2011 E139_N2012 E139_N2013 E139_N2014 E140_N2011 E140_N2012 E140_N2013 E140_N2014 E140_N2015 E141_N2013 E141_N2014 E141_N2015 E137_N2028 E137_N2029 E138_N2028 E138_N2029 E138_N2030 E139_N2028 E139_N2029 E139_N2030 E140_N2028 E140_N2029 E140_N2030 E137_N2050 E137_N2051 E138_N2050 E138_N2051 E139_N2050 E139_N2051 E140_N2050 E140_N2051 E141_N2049 E141_N2050 E141_N2051 E142_N2049 E142_N2050 E142_N2051 E143_N2049 E143_N2050 E143_N2051 E144_N2049 E144_N2050 E144_N2051 E145_N2049 E145_N2050 E145_N2051 E146_N2049 E146_N2050 E146_N2051 E147_N2049 E147_N2050 E148_N2048 E148_N2049 E148_N2050 E149_N2047 E149_N2048 E149_N2049 E149_N2050 E150_N2047 E150_N2048 E150_N2049 E150_N2050 E151_N2047 E151_N2048 E151_N2049'.split(' ');
// 近景的街景格（352 公尺見方）：田區、巷道、路邊的樹與人車
const XIHU_PLOTS = 'd-299_-352 d-299_-353 d-299_-354 d-300_-352 d-300_-353 d-300_-354 d-300_-355 d-301_-353 d-301_-354 d-301_-355 d-301_-356 d-301_-357 d-302_-354 d-302_-355 d-302_-356 d-302_-357'.split(' ');
const CIAOTOU_PLOTS = 'd-346_-732 d-346_-733 d-347_-731 d-347_-732 d-347_-733 d-348_-730 d-348_-731 d-348_-732 d-348_-733 d-349_-729 d-349_-730 d-349_-731 d-349_-732 d-350_-729 d-350_-730 d-350_-731'.split(' ');
const WUSHULIN_PLOTS = 'd-331_-545 d-331_-546 d-331_-547 d-331_-548 d-331_-549 d-332_-544 d-332_-545 d-332_-546 d-332_-547 d-332_-548 d-332_-549 d-333_-544 d-333_-545 d-333_-546 d-334_-544 d-334_-545 d-335_-544 d-335_-545'.split(' ');
// 新營線分兩個站間，中興站附近的格兩邊都要
const ZHONGXING_PLOTS = 'd-348_-557 d-348_-558 d-349_-557 d-349_-558'.split(' '), XINYING_PLOTS = [...'d-346_-555 d-346_-556 d-346_-557 d-347_-555 d-347_-556 d-347_-557 d-347_-558'.split(' '), ...ZHONGXING_PLOTS], HUOSHAODIAN_PLOTS = [...ZHONGXING_PLOTS, ...'d-349_-559 d-350_-557 d-350_-558 d-350_-559 d-350_-560 d-350_-561 d-350_-562 d-351_-558 d-351_-559 d-351_-560 d-351_-561 d-351_-562 d-351_-563 d-352_-561 d-352_-562 d-352_-563 d-353_-562 d-353_-563'.split(' ')];
const SUANTOU_PLOTS = 'd-352_-500 d-352_-501 d-352_-502 d-353_-500 d-353_-501 d-353_-502 d-354_-500 d-354_-501 d-354_-502 d-354_-503 d-355_-501 d-355_-502 d-355_-503'.split(' ');
// 虎尾線六個站間各一份，前後多留 350 公尺
const HUWEI_PLOTS = [
  'd-311_-431 d-311_-430 d-310_-431 d-310_-430 d-312_-431 d-312_-430 d-313_-431 d-313_-430 d-313_-429 d-312_-429 d-314_-430 d-314_-429 d-315_-430 d-315_-429 d-315_-428 d-314_-428 d-316_-429 d-316_-428 d-317_-429 d-317_-428 d-317_-427 d-316_-427 d-318_-428 d-318_-427 d-319_-428 d-319_-427 d-319_-426 d-318_-426',
  'd-317_-428 d-317_-427 d-316_-428 d-316_-427 d-318_-428 d-318_-427 d-319_-428 d-319_-427 d-319_-426 d-318_-426 d-320_-427 d-320_-426 d-321_-427 d-321_-426 d-322_-427 d-322_-426 d-322_-425 d-321_-425 d-323_-426 d-323_-425 d-324_-426 d-324_-425 d-325_-426 d-325_-425 d-326_-426 d-326_-425 d-327_-426 d-327_-425 d-328_-426 d-328_-425 d-329_-426 d-329_-425 d-330_-426 d-330_-425 d-331_-426 d-331_-425 d-332_-426 d-332_-425 d-332_-424 d-331_-424 d-333_-425 d-333_-424 d-334_-425 d-334_-424',
  'd-332_-426 d-332_-425 d-331_-426 d-331_-425 d-332_-424 d-331_-424 d-333_-425 d-333_-424 d-334_-425 d-334_-424 d-335_-425 d-335_-424 d-336_-425 d-336_-424 d-337_-425 d-337_-424 d-338_-425 d-338_-424 d-339_-425 d-339_-424 d-339_-423 d-338_-423 d-340_-424 d-340_-423 d-340_-422 d-339_-422',
  'd-339_-425 d-339_-424 d-338_-425 d-338_-424 d-339_-423 d-338_-423 d-340_-424 d-340_-423 d-340_-422 d-339_-422 d-341_-423 d-341_-422 d-342_-423 d-342_-422 d-343_-423 d-343_-422 d-344_-423 d-344_-422',
  'd-342_-423 d-342_-422 d-341_-423 d-341_-422 d-343_-423 d-343_-422 d-344_-423 d-344_-422 d-345_-423 d-345_-422 d-346_-423 d-346_-422 d-347_-423 d-347_-422 d-348_-423 d-348_-422 d-349_-423 d-349_-422 d-350_-423 d-350_-422',
  'd-348_-423 d-348_-422 d-347_-423 d-347_-422 d-349_-423 d-349_-422 d-350_-423 d-350_-422 d-351_-423 d-351_-422 d-352_-423 d-352_-422 d-353_-423 d-353_-422 d-354_-423 d-354_-422 d-355_-423 d-355_-422',
].map(row => row.split(' '));
export const PLOTS = { 'tsc-xihu-a/0':XIHU_PLOTS, 'tsc-xihu-b/0':XIHU_PLOTS, 'tsc-qiaotou-a/0':CIAOTOU_PLOTS, 'tsc-qiaotou-b/0':CIAOTOU_PLOTS,
  'tsc-wushulin-a/0':WUSHULIN_PLOTS, 'tsc-wushulin-b/0':WUSHULIN_PLOTS, 'tsc-xinying-a/0':XINYING_PLOTS, 'tsc-xinying-a/1':HUOSHAODIAN_PLOTS, 'tsc-xinying-b/0':HUOSHAODIAN_PLOTS, 'tsc-xinying-b/1':XINYING_PLOTS,
  'tsc-suantou-a/0':SUANTOU_PLOTS, 'tsc-suantou-b/0':SUANTOU_PLOTS,
  ...Object.fromEntries(HUWEI_PLOTS.flatMap((row, i) => [['tsc-huwei-a/'+i, row], ['tsc-huwei-b/'+(HUWEI_PLOTS.length-1-i), row]])) };
// 沿線建物用途檔的大小（位元組），跟 scripts/ride-sugar/fronts.mjs 印出來的要一樣
export const FRONTS = { E153_N2068:176, E153_N2069:668, E153_N2070:820, E154_N2069:373, E154_N2070:838, E145_N2016:550, E145_N2017:134, E139_N2012:1204, E139_N2013:473, E140_N2012:241, E138_N2028:190, E138_N2029:175, E139_N2029:1713, E139_N2050:80, E141_N2050:120, E143_N2050:104, E144_N2050:769, E145_N2050:195, E146_N2049:255, E146_N2050:275, E147_N2050:165, E149_N2048:1050, E149_N2049:3586, E150_N2048:6924, E150_N2049:2620, E151_N2048:422, E151_N2049:163 };
// 橋頭跟台鐵、高捷，新營跟台鐵、虎尾跟高鐵共用地景格，外牆檔另存 -tsc，不蓋別條線的。同一格別條線也有大小，所以加在名單最後面
export const SHARED_FRONTS = { E140_N1965:266, E140_N1966:1166, E141_N1965:241, E140_N2013:5654, E140_N2014:2254, E141_N2013:362, E141_N2014:797, E147_N2049:96, E148_N2049:530, E148_N2050:320 };
// 外圍看得到、但糖鐵沒有自己算的格，用台鐵那一份
export const NEAR_FRONTS = 'E139_N1966 E139_N1967 E139_N1968 E140_N1964 E141_N1964 E143_N2017 E141_N2015'.split(' ');
export const UNITS = { 'tsc-xihu':'alishan-dl', 'tsc-qiaotou':'alishan-dl', 'tsc-wushulin':'alishan-dl', 'tsc-xinying':'alishan-dl', 'tsc-suantou':'alishan-dl', 'tsc-huwei':'alishan-dl' };

const list = o => JSON.stringify(o).slice(1, -1);
function once(src, what, find, to) {
  const n = src.split(find).length-1;
  if (n !== 1) throw Error(`${what}找到 ${n} 處，應該是 1 處`);
  return src.replace(find, () => to);
}
export function fix(src) {
  if (src.includes('/*tsc*/')) return src;
  src = once(src, '路線型別', 'e.startsWith("afr-")?"forest":"tra"', '/*tsc*//^(afr|tsc)-/.test(e)?"forest":"tra"');
  src = once(src, '型別名稱', 'forest:"\\u6797\\u9435"}[', 'forest:e.startsWith("tsc-")?"\\u7CD6\\u9435":"\\u6797\\u9435"}[');
  src = once(src, '代表車種', '"afr-main-1":"alishan-dl",', `"afr-main-1":"alishan-dl",${list(UNITS)},`);
  src = once(src, '車站表', '"afr-zhaoping-a":[{name:', `${list(STATIONS)},"afr-zhaoping-a":[{name:`);
  src = once(src, '地景格名單', '=["E235_N2166","E235_N2167",', `=[${list(TILES)},"E235_N2166","E235_N2167",`);
  src = once(src, '立柱離軌道多遠', 'l.id.startsWith("afr-")?1.54:2.28', '/^(afr|tsc)-/.test(l.id)?1.54:2.28');
  src = once(src, '街景格', '{"tra-west-north-a/0":["d', `{${list(PLOTS)},"tra-west-north-a/0":["d`);
  src = once(src, '建物用途', '={E253_N2172:1919,', `={${list(FRONTS)},E253_N2172:1919,`);
  src = once(src, '共用格的建物用途', 'E181_N2031:125}', `E181_N2031:125,${list(SHARED_FRONTS)}}`);
  src = once(src, '蓋車站', 'if(x)w=(function({trip:C,put:Q,', 'if(t.id.startsWith("tsc-"))window.sugarStation({put:L,solid:P,light:T,sheet:oA,lit:m=>new w2({map:m}),flat:m=>new V2({map:m}),trip:t,end:e,spec:d,near:[u[_-1]?.name,u[_+1]?.name],info:D});else if(x)w=(function({trip:C,put:Q,');
  src = once(src, '站體多遠還看得到', 'M.visible=Math.abs(v.s-r)<(l?1e3:600)', 'M.visible=Math.abs(v.s-r)<(l?1e3:t.id.startsWith("tsc-")?2e3:600)');
  // 地形原本只照本線壓低，併行又比較低的台鐵股道會被土堆蓋住；糖鐵把鄰軌底下也壓下去
  src = once(src, '鄰軌底下的地形', 'm.set(v,k)}}}o&&await d();let x=UI(a);', 'm.set(v,k)}}}if(globalThis.summary45.id.startsWith("tsc-"))for(let w=1;w<l.length;w++){let[M,D,S]=l[w-1],T=l[w],R=T[0]-M,L=T[1]-D,F=Math.hypot(R,L)||1,B=Math.max(1,Math.ceil(F/4));if(S!=null)for(let N=0;N<=B;N++)for(let v of s.neighbors(l[w-1][4]+(T[4]-l[w-1][4])*N/B,{cs:-L/F,sn:-R/F,y:S+((T[2]??S)-S)*N/B})){let I=(t+v.x)/20,E=(e-v.z)/20;for(let P=Math.floor(I-.46);P<=Math.ceil(I+.46);P++)for(let y=Math.floor(E-.46);y<=Math.ceil(E+.46);y++){let k=P+y*65536;(!m.has(k)||m.get(k)>v.y-.64)&&m.set(k,v.y-.64)}}}o&&await d();let x=UI(a);');
  src = once(src, '客室鏡頭離車頭多遠', '&&/^afr-(zhushan|zhaoping)-/.test(n.id))?29:32)', '&&/^afr-(zhushan|zhaoping)-/.test(n.id))?29:/^tsc-/.test(n.id)?(globalThis.stop90?.len?.(n.id)??29)<12?6.7:16:32)');
  src = once(src, '英文站名', '\\u6CBC\\u5E73:"Zhaoping"}};', '\\u6CBC\\u5E73:"Zhaoping"},tsc:{\\u6EAA\\u6E56:"Xihu",\\u8349\\u57D4:"Caopu",\\u82B1\\u5349\\u4E2D\\u5FC3:"Flower Center",\\u6377\\u904B\\u6A4B\\u982D\\u7CD6\\u5EE0:"MRT Ciaotou Sugar Refinery",\\u70CF\\u6A39\\u6797:"Wushulin",\\u65B0\\u9802\\u57E4:"Xindingpi",\\u65B0\\u71DF:"Xinying",\\u4E2D\\u8208:"Zhongxing",\\u706B\\u71D2\\u5E97:"Huoshaodian",\\u849C\\u982D:"Suantou",\\u6545\\u5BAE\\u5357\\u9662:"Palace Museum Southern Branch",\\u864E\\u5C3E\\u7CD6\\u5EE0:"Huwei Sugar Factory",\\u5317\\u6EAA\\u539D:"Beixicuo",\\u4E5D\\u865F\\u88DD\\u8ECA\\u5834:"No. 9 Loading Yard",\\u5341\\u865F\\u88DD\\u8ECA\\u5834:"No. 10 Loading Yard",\\u5341\\u4E00\\u865F\\u88DD\\u8ECA\\u5834:"No. 11 Loading Yard",\\u5341\\u4E8C\\u865F\\u88DD\\u8ECA\\u5834:"No. 12 Loading Yard",\\u5341\\u4E09\\u865F\\u88DD\\u8ECA\\u5834:"No. 13 Loading Yard"}};');
  src = once(src, '駕駛室說明', 'n.startsWith("afr-")?"\\u6A5F', '/^(afr|tsc)-/.test(n)?"\\u6A5F');
  return src;
}
export const patch = (root, write) => repack(root, [['ride/all/packs', /^afr-zhaoping-/]], fix, write);
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || args.length && !write) { console.error('用法：node scripts/patch_ride_sugar.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exitCode = 1;
}
