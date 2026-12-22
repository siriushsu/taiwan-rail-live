// 寬螢幕的台面、窗台位置與外觀試裝。只改初次安裝位置，之後交還車廂座標系。
import {mountPoint} from './c15m-side.mjs'
export function selectCab(cam,line,s){
 if(!s||s.fail)return s
 if(/^mrt-Y-/.test(line))return mountPoint(cam,{side:-1,top:.59,span:.167,depth:.53,mode:'窗邊加大'})
 if(/^tymc-A-/.test(line)&&s.mode==='儀表板螢幕'){
  // 左緣留在原處，縮回原本跨入速表的右邊。用相同基向量避免斜角下又蓋過去。
  // 以左上角為錨點，另收回底部 8%，避免斜角下方碰到進度列。
  const w=s.w*.725,h=s.h*.92
  const pos=s.pos.map((x,i)=>x-s.b.x[i]*(s.w-w)/2+s.b.y[i]*(s.h-h)/2)
  return {...s,w,h,pos,ch:Math.min(416,Math.max(324,Math.round(512*h/w))),mode:'左儀表窄版'}
 }
 if(/^(thsr-main|tra-pingxi)-/.test(line)&&s.stand){
  const pos=s.pos.map((x,i)=>x-s.b.y[i]*.019)
  return {...s,pos,stand:s.stand-.019,case22:true,mode:'金屬外框與雙腳座'}
 }
 return s
}
// 對無窗柱的車，不在原玻璃上再加一片大板子。把短版螢幕掛在上緣或固定在窗下飾條。
export function selectRear(cam,line,v,base){
 const wide=cam.aspect>=1.3&&cam.aspect<=2.2
 // 第三案將同一種上緣支架套到所有寬版車尾，舊兩案維持原來的車型範圍。
 if(!wide||!v)return base
 if(v!==3&&!/^(thsr-main|tra-yilan|tmrt-TG|krtc-C|afr-|mrt-(BR|Y)-)/.test(line))return base
 if(v!==3&&/^mrt-BR-/.test(line))return mountPoint(cam,{side:v===1?-1:1,margin:.019,top:.329,span:.151,depth:.56,mode:v===1?'左門邊':'右門邊'})
 // 文湖的紅色 LED 在門楣上。短支架只接窗框，保留原 LED 的字。
 if(v===3&&/^mrt-BR-/.test(line)){
  const s=mountPoint(cam,{side:1,margin:.391,top:.171,span:.218,depth:.56,ch:198,support:1,level:true,mode:'後窗上緣'})
  return {...s,shortBracket:true}
 }
 const rail=/^afr-/.test(line),ring=/^mrt-Y-/.test(line)
 if(ring&&v===2)return mountPoint(cam,{side:-1,margin:.014,top:.545,span:.121,depth:.54,mode:'左側窄牆'})
 if(rail&&v===2)return mountPoint(cam,{side:1,margin:.091,top:.123,span:.159,depth:1.05,mode:'右行李架下',support:1})
 const top=v===1||v===3,span=top?.238:.215,ch=top?198:202
 const x=top?(rail?.50:.53):.688
 // 右下窗台為可選擺位。底緣及兩根短腳上移，在控制列打開時也保留間隙。
 const bottom=Math.min(.752,1-136/innerHeight)
 const y=top?(rail?.077:.027):(bottom-span*ch/512*cam.aspect)
 return mountPoint(cam,{side:1,margin:1-x-span/2,top:y,span,depth:rail?1.13:.57,ch,support:top?1:-1,level:true,
   mode:top?(rail?'走道上方':'後窗上緣'):'右下窗台'})
}
// 一件有厚度的折邊框，沿用舊支架那次送繪。依面方向分色，窗台反光不被車外燈光切換影響。
export function stand22(c,s){
 const p=[],rgb=[],idx=[],w=s.w/2,h=s.h/2,r=Math.min(.014,w*.083)
 function face(A,B,C,D,color,shade){
  const n=p.length/3;p.push(...A,...B,...C,...D)
  const col=[color>>16,(color>>8)&255,color&255].map(x=>Math.pow(x/255,2.2)*shade)
  for(let i=0;i<4;i++)rgb.push(...col)
  idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 function box(x,y,z,a,b,d,col){
  const v=(i,j,k)=>[x+i*a/2,y+j*b/2,z+k*d/2]
  const A=v(-1,-1,1),B=v(1,-1,1),C=v(1,1,1),D=v(-1,1,1),E=v(-1,-1,-1),F=v(1,-1,-1),G=v(1,1,-1),H=v(-1,1,-1)
  face(A,B,C,D,col,1);face(D,C,G,H,col,1.6);face(A,E,F,B,col,.31)
  face(B,F,G,C,col,.63);face(A,D,H,E,col,.48);face(F,E,H,G,col,.45)
 }
 const outer=0x414b55,lip=0x87949b,base=0x202931
 box(0,0,-.016,2*w+r*2,2*h+r*2,.028,base)
 for(const t of [-1,1]){
  box(t*(w+r*.52),0,.001,r*1.04,2*h+r,.012,outer)
  box(0,t*(h+r*.52),.002,2*w+2*r,r*1.04,.014,outer)
  box(0,t*(h+r*.13),.0091,2*w,r*.18,.0006,lip)
  for(const u of [-1,1]){
   box(t*(w+.5*r),u*(h+.44*r),.0096,r*.48,r*.48,.002,base)
   box(t*(w+.5*r),u*(h+.44*r),.0108,r*.26,r*.26,.001,lip)
  }
  box(t*w*.62,-h-s.stand*.48,-.013,w*.19,s.stand+.009,.043,base)
  box(t*w*.62,-h-s.stand*.48,.009,w*.128,s.stand*.78,.002,outer)
 }
 box(0,-h-s.stand,-.012,w*1.75,.012,.071,base)
 box(0,h+r*.97,.001,2*w+2*r,.003,.021,lip)
 const g=new c.Geo();g.setAttribute('position',new c.Attr(new Float32Array(p),3))
 g.setAttribute('color',new c.Attr(new Float32Array(rgb),3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere()
 return new c.Mesh(g,new c.Basic({vertexColors:true,toneMapped:false,fog:false}))
}
