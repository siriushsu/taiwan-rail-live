// 會亮會跑的燈串（聖誕燈光列車）。車模材質名 festoon0～festoon3 是四路跑馬燈，其餘 festoon＋一個字母（festoonS、festoonG）恆亮。
// 亮度只看「秒數＋時段」，是純函數：網頁每幀把它寫進 emissiveIntensity，App 把同一組五個數字當 uniform 傳進自己的 shader，兩邊同一秒亮同一顆。
// 不加光暈、不照亮周圍：兩個平台都只有「燈泡本身變亮」這一件事，畫出來才會一樣。
// 車模這邊的約定在 scripts/blender/xmas-emu3000-20261208/build_xmas.py；改公式要同時改 App 那份與 scripts/verify_garage_festoon.mjs 的對照值。

// 節目表（秒）：跑馬燈 → 兩兩交替 → 四色流水，一輪 20 秒。
export const FESTOON_LOOP=20,FESTOON_CHASE=.72,FESTOON_SWAP=.45,FESTOON_WAVE=2.4;
// 最暗也留一點亮（燈泡沒有全滅的那一拍，顏色才一直認得出來）。
const LOW=.10;
// 各時段的亮度倍率：[跑馬燈, 恆亮]。夜裡最亮；白天與攝影棚（近看、環形）燈還是開著，只是不搶車身。
export const FESTOON_POWER={night:[3.2,2.4],sunset:[2.6,2.0],sunrise:[2.0,1.6],day:[1.15,1.0],studio:[1.5,1.2]};

const frac=x=>x-Math.floor(x);
// 一路燈在 t 秒的相對亮度 0–1（還沒乘時段倍率）。
export function festoonShape(t,channel){
 const u=t-Math.floor(t/FESTOON_LOOP)*FESTOON_LOOP;
 if(u<10){const d=frac((u/FESTOON_CHASE*4-channel)/4)*4,k=Math.max(0,1-d/2.2);return k*k;} // 亮點往編號大的那頭跑，後面拖兩顆漸暗的尾巴
 if(u<14)return (Math.floor((u-10)/FESTOON_SWAP)+channel)%2===0?1:0;                        // 0、2 路與 1、3 路輪流亮
 return .5-.5*Math.cos(2*Math.PI*((u-14)/FESTOON_WAVE-channel/4));                           // 四色依序慢慢亮起來又暗下去
}
// 回傳 [第 0 路, 第 1 路, 第 2 路, 第 3 路, 恆亮] 的 emissiveIntensity。still＝減少動態效果：四路都停在同一個亮度、不閃。
export function festoonLevels(t,period,still=false){
 const [run,steady]=FESTOON_POWER[period]||FESTOON_POWER.day,out=[0,0,0,0,steady];
 for(let c=0;c<4;c++)out[c]=run*(still?.8:LOW+(1-LOW)*festoonShape(t,c));
 return out;
}
// 材質名 → 第幾路；不是燈串回 -1。車模載入時記在 material.userData.festoon（clone() 會帶著走，車門、車燈那幾份複本也認得）。
export function festoonChannel(name){const m=/^festoon([0-9A-Z])$/.exec(name);return !m?-1:m[1]<='3'?+m[1]:4;}

// 燈串自己的時鐘：跟列車開不開無關（停著也在閃）。量測與截圖用 setFestoonClock 釘住。
let clock=()=>performance.now()/1000,still=false;
export function setFestoonClock(fn){clock=fn||(()=>performance.now()/1000);}
export function setFestoonStill(v){still=!!v;}
// 把現在這一刻的亮度寫進這些車身上掛著的材質。沒入庫的車掛的是灰階材質，沒有燈串標記，自然不亮。回傳有沒有燈串（有就要一直重畫）。
export function lightFestoon(bodies,period,on=true){
 let levels=null,found=false;
 for(const body of bodies){const list=body.material;if(!Array.isArray(list))continue;
  for(const m of list){const c=m.userData.festoon;if(c===undefined)continue;found=true;levels??=festoonLevels(clock(),period,still);m.emissiveIntensity=on?levels[c]:0;}}
 return found;
}
