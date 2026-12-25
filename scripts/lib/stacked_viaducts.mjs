// 高架上下疊的雙軌。平面上幾乎同一條線，collectLevelCrossings 只在兩股真的相交的那幾點拉開，其餘落在同一個高度，
// 對向列車就畫在同一個位置。OSM layer 只是相交上下序（見 build_rail_levels.mjs 的 tierOf），不能看到 layer 不同就拉開，所以具名列出。
//
// 環狀線中和—橋和—中原：三站都是高架側式疊式月台，上層（五樓）往大坪林、下層（三樓）往新北產業園區。
// 出處：中文維基〈中和站 (新北市)〉〈橋和站〉〈中原站 (新北市)〉車站結構（2026-12-25 查）；來源股道的 layer 也是往大坪林那股較高。
// 名單包含站外兩股還沒在平面上分開的那一小段。
export const STACKED_VIADUCTS=[{system:'mrt',name:'環狀線中和—中原',
 upper:['741259906','198159369','741259909','767908307','492239307'],
 lower:['665151385','741259907','741259908','492239306','767908306']}];
// 平面距離小於這個值，同高度的兩列車（車寬 2.65m）就會碰在一起。
export const STACK_LATERAL_M=3;
const STEP=20;
// 沿上層每 20m（與每個來源節點）取一點，對到下層最近的位置，回傳跟 collectLevelCrossings 同形狀的 [上, 下]。
// collectLevelCrossings 會清空 pins，要在它之後叫。
export function collectStackedPairs(records){
 const pairs=[],byId=new Map(records.map(r=>[r.w.system+':'+r.w.id,r]));
 for(const stack of STACKED_VIADUCTS){
  const pick=ids=>ids.map(id=>{const r=byId.get(stack.system+':'+id);if(!r)throw Error('疊式高架名單的股道不在路網 '+id);return r;});
  const lowers=pick(stack.lower);
  for(const u of pick(stack.upper)){
   const len=u.path.d.at(-1),marks=[...new Set([...u.path.d,...Array.from({length:Math.floor(len/STEP)},(_,i)=>(i+1)*STEP)])].filter(s=>s<=len).sort((a,b)=>a-b);
   for(const s of marks){
    let best=null;for(const l of lowers){const p=l.path.locate(u.path.at(s).coordinate);if(p&&(!best||p.error<best.p.error))best={l,p};}
    if(best&&best.p.error<STACK_LATERAL_M){const pair=[{r:u,s},{r:best.l,s:best.p.s}];for(const pin of pair)(pin.r.pins??=[]).push(pin);pairs.push(pair);}
   }
  }
 }
 return pairs;
}
