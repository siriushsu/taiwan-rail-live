// S22。用車廂相機的投影矩陣反算一次，固定在車體座標，轉頭時不跟著視線飄。
// 螢幕背板、兩段窗柱固定座和邊框合成一件，沿用同一張貼圖的深色邊緣與高光。
export function mountPoint(cam,{side=1,top=.21,span=.19,depth=.56,mode,short=false,margin=.035,ch=short?328:416,level=false,support=0}){
 const M=cam.matrixWorld.elements,P=cam.projectionMatrix.elements
 const axis=(i,k=1)=>[M[i]*k,M[i+1]*k,M[i+2]*k]
 const at=(x,y,z)=>[0,1,2].map(i=>M[12+i]+M[i]*x+M[i+4]*y+M[i+8]*z)
 const tilt=side*(level?0:short?.04:.16),co=Math.cos(tilt),si=Math.sin(tilt)
 const x=axis(0,co).map((v,i)=>v+M[8+i]*si),y=axis(4),z=axis(8,co).map((v,i)=>v-M[i]*si)
 const w=2*depth*span/P[0],h=w*ch/512
 // 外緣在畫幅內 3.5%，支架往外延伸到窗柱。留出透視後的邊距。
 const d=depth-Math.abs(si)*w/2
 const pos=at((side*(1-2*margin)+P[8])*d/P[0]-side*w*co/2,(1-2*top+P[9])*d/P[5]-h/2,-depth)
 return {mode,w,h,pos,b:{x,y,z},rail:side,ch,support}
}
export function housing(c,spot){
 const p=[],uv=[],ix=[],w=spot.w/2,h=spot.h/2,side=spot.rail
 function panel(a,b,l,t,z,u=.002,v=.95,face=false){
  const n=p.length/3
  p.push(a,b,z,l,b,z,l,t,z,a,t,z)
  if(face)uv.push(0,0,1,0,1,1,0,1)
  else for(let i=0;i<4;i++)uv.push(u,v)
  ix.push(n,n+1,n+2,n,n+2,n+3)
 }
 const band=(a,b,l,t,z,u)=>panel(side>0?a:-l,b,side>0?l:-a,t,z,u)
 const r=.035*h
 if(spot.support){
  const t=spot.support,r0=t===1?h*.8:-h*1.52,r1=t===1?h*(spot.shortBracket?1.24:3):-h*.8
  for(const dir of [-1,1]){
   const x=dir*w*.7
   panel(x-w*.05,r0,x+w*.05,r1,-.011)
   panel(x-w*.025,r0,x+w*.025,r1,-.01,.075)
  }
  panel(-w-r,-h-r*2,w+r,h+r*2,-.005)
 }else{
 band(w*.7,-h*.18,w*2.8,h*.18,-.024,.075)
 band(w*.72,h*.12,w*2.8,h*.16,-.023,.07)
 band(w*.95,-h*.32,w*1.09,h*.32,-.012,.055)
 }
 panel(-w-r,-h-r,w+r,h+r,-.004)
 panel(-w-r,h,w+r,h+r,-.003,.009)
 panel(-w,-h,w,h,0,0,0,true)
 const g=new c.Geo()
 g.setAttribute('position',new c.Attr(new Float32Array(p),3))
 g.setAttribute('uv',new c.Attr(new Float32Array(uv),2))
 g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere()
 return g
}
