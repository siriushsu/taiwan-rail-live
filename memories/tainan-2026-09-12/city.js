// 沿線的城市：街廓、路面、標線、建物、樹、路燈與車。資料是 city/city.bin（分塊的整數流），這支解開後在瀏覽器裡長成網格。
// 座標同頁面世界：x 東、y 北、z 上，單位公尺。每塊 320 m，分近、遠兩級：近景才有女兒牆、屋頂加蓋、標線、車與路燈。
export const Z={road:0,rail:.03,mark:.018,block:.14,over:.155,walk:.15,skirt:-16};
const FLOOR=3.3,BAY=3.6;
export function decodeCity(buffer,model){
 const n=buffer.byteLength/2,b=new Uint8Array(buffer),v=new Int16Array(n);
 for(let i=0;i<n;i++){const z=b[i]|b[n+i]<<8;v[i]=(z>>>1)^-(z&1);}
 return model.tiles.map(([x,y,at,length,buildings])=>({x,y,at,length,buildings,data:v.subarray(at,at+length)}));
}
// 一塊的內容：全部是塊中心為原點的公尺座標。
export function readTile(t,unit=.05){
 const d=t.data;let i=0,px=0,py=0;const u=()=>d[i++]&0xffff,s=()=>d[i++],m=()=>d[i++]*unit,pt=()=>{px+=d[i++];py+=d[i++];return[px*unit,py*unit];};
 const list=f=>{const n=u(),r=[];for(let k=0;k<n;k++)r.push(f());return r;},ring=()=>list(pt),rings=()=>list(ring);
 const flagged=()=>{const n=u(),r=[];for(let k=0;k<n;k++)r.push(pt());for(let k=0;k<n;k+=5){const v=u();for(let j=0;j<5&&k+j<n;j++)r[k+j].push(v>>j*3&7);}return r;};
 const ground=list(rings),rail=list(rings);
 const blocks=list(()=>{const a=u(),b=u();return{c:[a>>8,a&255,b&255],r:list(flagged)};});
 const over=list(()=>({k:u(),r:rings()}));
 const buildings=list(()=>{const h=u()/10,b=u()/10,a=u(),c=u(),n=u(),p=[],kinds=[];for(let k=0;k<n;k++)p.push(pt());for(let k=0;k<n;k+=8){const v=u();for(let j=0;j<8&&k+j<n;j++)kinds.push(v>>j*2&3);}return{h,b,rgb:[a>>8,a&255,c&255],style:c>>8,p,kinds};});
 const trees=list(()=>[...pt(),m()]),lines=list(()=>({k:u(),p:ring()}));
 const bar=()=>{const p=pt(),a=s()/1000,l=m(),r=m();return{x:p[0],y:p[1],a,l,r};},post=()=>{const p=pt();return{x:p[0],y:p[1],a:s()/1000};};
 const zebra=list(bar),stop=list(bar),lamps=list(post),poles=list(post),signals=list(post);
 const cars=list(()=>({...post(),k:u()}));
 if(i!==d.length)throw Error('城市資料長度不符');
 return{ground,rail,blocks,over,buildings,trees,lines,zebra,stop,lamps,poles,signals,cars};
}
// ── 三角形收集器：位置、法向量、顏色（sRGB 0–255）＋第四欄。第四欄對實體是光澤（0–.8）或自發光（1），對外牆是這棟的亂數。
export function soup(facade=false){
 const P=[],N=[],C=[],U=[];
 const S={P,N,C,U,facade,get count(){return P.length/9;},
  tri(a,b,c,col,g=0){const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],p=c[0]-a[0],q=c[1]-a[1],r=c[2]-a[2];let nx=y*r-z*q,ny=z*p-x*r,nz=x*q-y*p;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
   P.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);N.push(nx,ny,nz,nx,ny,nz,nx,ny,nz);for(let i=0;i<3;i++){C.push(col[0],col[1],col[2],g*255);if(facade)U.push(0,0,-1);}},
  quad(a,b,c,d,col,g=0){S.tri(a,b,c,col,g);S.tri(a,c,d,col,g);},
  // 立面：a→b 由左到右（從外面看），z0→z1；c0 牆腳色、c1 牆頂色；t＝[u0,u1,v0,v1]；layer＝用哪一種外牆貼圖
  panel(a,b,z0,z1,c0,c1,t,rand,layer=0){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=dy/l,ny=-dx/l;
   P.push(a[0],a[1],z0,b[0],b[1],z0,b[0],b[1],z1,a[0],a[1],z0,b[0],b[1],z1,a[0],a[1],z1);for(let i=0;i<6;i++)N.push(nx,ny,0);
   for(const c of [c0,c0,c1,c0,c1,c1])C.push(c[0],c[1],c[2],rand*255);U.push(t[0],t[2],layer,t[1],t[2],layer,t[1],t[3],layer,t[0],t[2],layer,t[1],t[3],layer,t[0],t[3],layer);},
  box(x,y,z0,z1,hx,hy,yaw,col,g=0,bottom=false){const c=Math.cos(yaw),s=Math.sin(yaw),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*hx*c-v*hy*s,y+u*hx*s+v*hy*c]),D=col.map(v=>v*.86);
   for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];S.quad([a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1],D,g);}S.quad([q[0][0],q[0][1],z1],[q[1][0],q[1][1],z1],[q[2][0],q[2][1],z1],[q[3][0],q[3][1],z1],col,g);
   if(bottom)S.quad([q[3][0],q[3][1],z0],[q[2][0],q[2][1],z0],[q[1][0],q[1][1],z0],[q[0][0],q[0][1],z0],D,g);},
  tube(x,y,z0,z1,r,col,g=0,n=6,r1=r){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,p=[Math.cos(a),Math.sin(a)],q=[Math.cos(b),Math.sin(b)];S.quad([x+p[0]*r,y+p[1]*r,z0],[x+q[0]*r,y+q[1]*r,z0],[x+q[0]*r1,y+q[1]*r1,z1],[x+p[0]*r1,y+p[1]*r1,z1],col,g);if(r1>.03)S.tri([x,y,z1],[x+p[0]*r1,y+p[1]*r1,z1],[x+q[0]*r1,y+q[1]*r1,z1],col,g);}},
  // 四邊形的兩個三角形共用頂點（6 個變 4 個）；quant＝整數座標的一格幾公尺（0＝照浮點存），網格要配同樣的 scale。
  geometry(THREE,quant=0){if(!P.length)return null;const total=P.length/3,keep=[],index=[],same=(a,b)=>P[a*3]===P[b*3]&&P[a*3+1]===P[b*3+1]&&P[a*3+2]===P[b*3+2]&&C[a*4]===C[b*4]&&C[a*4+3]===C[b*4+3]&&Math.abs(N[a*3]-N[b*3])<.01&&Math.abs(N[a*3+1]-N[b*3+1])<.01&&Math.abs(N[a*3+2]-N[b*3+2])<.01&&(!facade||U[a*3]===U[b*3]&&U[a*3+1]===U[b*3+1]);
   for(let i=0;i<total;i+=3){const n=keep.length;keep.push(i,i+1,i+2);index.push(n,n+1,n+2);if(i+5<total&&same(i,i+3)&&same(i+2,i+4)){keep.push(i+5);index.push(n,n+2,n+3);i+=3;}}
   const n=keep.length,g=new THREE.BufferGeometry(),pos=quant?new Int16Array(n*4):new Float32Array(n*3),nrm=new Int8Array(n*4),tint=new Uint8Array(n*4),uv=facade?new Int16Array(n*4):null,w=quant?4:3,k=quant?1/quant:1;
   for(let j=0;j<n;j++){const i=keep[j];for(let c=0;c<3;c++){pos[j*w+c]=quant?Math.round(P[i*3+c]*k):P[i*3+c];nrm[j*4+c]=Math.round(N[i*3+c]*127);tint[j*4+c]=Math.max(0,Math.min(255,C[i*4+c]));}tint[j*4+3]=Math.max(0,Math.min(255,C[i*4+3]));if(uv){uv[j*4]=Math.round(U[i*3]*2048);uv[j*4+1]=Math.round(U[i*3+1]*2048);uv[j*4+2]=U[i*3+2];}}
   g.setAttribute('position',new THREE.BufferAttribute(pos,w));g.setAttribute('normal',new THREE.BufferAttribute(nrm,4,true));g.setAttribute('tint',new THREE.BufferAttribute(tint,4,true));if(uv)g.setAttribute('facade',new THREE.BufferAttribute(uv,4));g.setIndex(n>65535?new THREE.BufferAttribute(new Uint32Array(index),1):new THREE.BufferAttribute(new Uint16Array(index),1));g.computeBoundingSphere();return g;}};
 return S;}
const rng=(x,y)=>{let s=(Math.abs(Math.floor(x*131+y*977))%2147483646)+1;for(let i=0;i<3;i++)s=s*16807%2147483647;return()=>(s=s*16807%2147483647)/2147483647;};
const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k],mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c;};
export function triangulate(THREE,rings,put){const v=rings.map(r=>r.map(p=>new THREE.Vector2(p[0],p[1]))),all=v.flat();for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(v[0],v.slice(1))){const p=all[a],q=all[b],r=all[c];((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x))>0?put(p,q,r):put(p,r,q);}}
// ── 調色
const ROAD=[116,118,121],DIRT=[146,139,124],KERB=[196,192,180],PAVE=[186,176,160],SOIL=[150,121,90],CONCRETE=[168,164,152];
const OVER={1:[124,143,92],2:[84,121,128],3:[178,128,92],4:[160,166,112],5:[132,133,134],6:[182,171,150]};
const WALLS=[[214,206,190],[200,192,174],[184,178,166],[222,213,196],[176,174,166],[208,192,176],[186,174,162],[226,222,212],[162,168,168],[206,210,202],[204,176,158],[216,196,172]];
const TOWERS=[[196,190,178],[178,182,184],[206,198,184],[168,160,150],[186,176,162]];
const SHED=[[92,126,152],[160,98,74],[150,152,148],[104,138,116],[182,182,174],[126,104,92],[74,104,128]],STEEL=[[214,218,217],[198,203,201],[170,188,198]];
const SHOP=[[58,64,68],[72,69,64],[48,56,62],[84,78,70],[66,72,76],[92,82,70]],SIGN=[[188,70,56],[214,172,72],[58,110,158],[222,218,206],[62,132,96],[204,112,58],[235,232,222],[158,74,110],[46,68,96],[222,218,206],[228,190,60],[240,238,230]];
const PAINT=[[226,228,226],[236,236,231],[48,52,57],[142,147,153],[166,58,46],[46,78,112],[206,198,180],[112,116,120]],MOTO=[[198,72,58],[52,98,142],[228,225,216],[48,52,57],[214,166,58],[96,142,110],[142,146,152]];
const DARK=[44,49,54],GLASS=[52,68,78],LEAF=[[120,146,98],[132,156,106],[110,136,92],[142,162,114],[116,144,90],[126,148,112]],TRUNK=[112,94,76],WHITE=[222,220,210],YELLOW=[214,172,66];
// ── 建物外牆貼圖：四種各一層，每層 4 開間 × 4 層樓。albedo 是白底（乘牆色），lit 的 RGB 是燈色、A 是這扇窗的亮燈順位。
export function facades(THREE,anisotropy=8,size=512){
 const B=size/4,sheet=()=>{const c=document.createElement('canvas');c.width=c.height=size;return c.getContext('2d',{willReadFrequently:true});};
 const colour=new Uint8Array(size*size*16),light=new Uint8Array(size*size*16);[0,1,2,3].forEach(style=>{let seed=20261227+style*7919;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,pick=x=>x[Math.floor(rnd()*x.length)];
  const a=sheet(),lit=light.subarray(style*size*size*4,(style+1)*size*size*4),R=(c,x,y,w,h)=>{a.fillStyle=c;a.fillRect(x,y,w,h);},k=B/128;
  const lamp=(x,y,w,h,rank,c=pick([[255,214,140],[255,229,186],[255,241,214],[255,200,118],[226,238,255]]))=>{for(let j=Math.floor(y);j<y+h;j++)for(let i=Math.floor(x);i<x+w;i++){const o=((size-1-j)*size+i)*4;lit[o]=c[0];lit[o+1]=c[1];lit[o+2]=c[2];lit[o+3]=rank;}};
  const glass=()=>pick(['#3c4850','#323e46','#4a5860','#5a6a72','#414c52']);
  R('#fff',0,0,size,size);
  // 面磚的細縫與雨漬
  if(style<2){a.fillStyle='rgba(120,112,100,.10)';for(let y=0;y<size;y+=6*k)a.fillRect(0,y,size,1);for(let x=0;x<size;x+=14*k)a.fillRect(x,0,1,size);for(let i=0;i<26;i++){const x=rnd()*size,y=rnd()*size,g=a.createLinearGradient(0,y,0,y+B*.7);g.addColorStop(0,'rgba(96,88,76,.16)');g.addColorStop(1,'rgba(96,88,76,0)');a.fillStyle=g;a.fillRect(x,y,(3+rnd()*9)*k,B*.7);}}
  if(style===3){for(let x=0;x<size;x+=8*k){R('rgba(90,92,92,.20)',x,0,2*k,size);R('rgba(255,255,255,.35)',x+3*k,0,2*k,size);}}
  for(let fy=0;fy<4;fy++)for(let bx=0;bx<4;bx++){const x=bx*B,y=fy*B,r=rnd();
   if(style===3){if(r<.45){R('#59646a',x+16*k,y+22*k,96*k,26*k);for(let i=1;i<5;i++)R('#b9bdb9',x+(16+i*19)*k,y+22*k,2*k,26*k);lamp(x+16*k,y+22*k,96*k,26*k,150+rnd()*100);}continue;}
   if(style===2){R('#c9c6be',x,y,B,5*k);const h=74*k,yy=y+30*k;R(glass(),x+3*k,yy,B-6*k,h);const g=a.createLinearGradient(0,yy,0,yy+h);g.addColorStop(0,'rgba(190,214,226,.42)');g.addColorStop(.6,'rgba(190,214,226,.06)');a.fillStyle=g;a.fillRect(x+3*k,yy,B-6*k,h);for(let i=0;i<=3;i++)R('#aeb3b3',x+3*k+i*(B-9*k)/3,yy,3*k,h);R('#aeb3b3',x,yy+h*.62,B,2*k);R('rgba(60,56,48,.25)',x,yy+h,B,4*k);
    for(let i=0;i<3;i++)lamp(x+4*k+i*(B-8*k)/3,yy+2*k,(B-14*k)/3,h-3*k,20+rnd()*235);continue;}
   R('#d2cdc1',x,y,B,4*k);R('rgba(70,64,54,.28)',x,y+4*k,B,2*k);
   if(style===1){ // 陽台：退縮的暗面、女兒牆、部分加窗
    const w=100*k,x0=x+14*k,y0=y+16*k,h=106*k;R('#6f6a61',x0,y0,w,h);const rank=20+rnd()*235;R(glass(),x0+8*k,y0+10*k,52*k,60*k);R('#c5c8c5',x0+33*k,y0+10*k,2*k,60*k);R(glass(),x0+68*k,y0+10*k,24*k,h-34*k);lamp(x0+9*k,y0+11*k,50*k,58*k,rank);lamp(x0+69*k,y0+11*k,22*k,h-38*k,rank);
    if(r<.42){R('rgba(120,146,158,.72)',x0,y0,w,62*k);for(let i=0;i<=5;i++)R('#d3d6d3',x0+i*(w-3*k)/5,y0,3*k,62*k);R('#d3d6d3',x0,y0,w,3*k);R('#d3d6d3',x0,y0+30*k,w,2*k);}
    else if(r<.7)for(let i=0;i<5;i++)R(pick(['#b7514a','#e4dfd2','#4f7396','#d9b35c','#7f8f78','#d6d9da']),x0+(12+i*15)*k,y0+26*k,10*k,(16+rnd()*12)*k);
    R('#ece8dd',x0-3*k,y0+68*k,w+6*k,34*k);R('rgba(60,54,46,.30)',x0-3*k,y0+102*k,w+6*k,4*k);R('rgba(255,255,255,.7)',x0-3*k,y0+66*k,w+6*k,3*k);continue;}
   if(r<.10)continue;
   const wide=r<.66,w=(wide?84:50)*k,h=(wide?56:66)*k,x0=x+(B-w)/2,y0=y+30*k;R('#efece4',x0-4*k,y0-4*k,w+8*k,h+8*k);R(glass(),x0,y0,w,h);const g=a.createLinearGradient(x0,y0,x0+w,y0+h);g.addColorStop(0,'rgba(200,220,228,.34)');g.addColorStop(.5,'rgba(200,220,228,0)');a.fillStyle=g;a.fillRect(x0,y0,w,h);lamp(x0+1,y0+1,w-2,h-2,20+rnd()*235);
   for(let i=1;i<(wide?4:2);i++)R('#ced1ce',x0+i*w/(wide?4:2)-k,y0,2*k,h);R('#b5b1a6',x0-6*k,y0+h+4*k,w+12*k,5*k);
   const q=rnd();if(q<.34){R('rgba(60,54,46,.22)',x0-5*k,y0+h+9*k,w+14*k,8*k);a.strokeStyle='rgba(224,226,222,.95)';a.lineWidth=1.6*k;a.beginPath();for(let i=0;i<=10;i++){a.moveTo(x0-5*k+i*(w+10*k)/10,y0-6*k);a.lineTo(x0-5*k+i*(w+10*k)/10,y0+h+10*k);}for(let i=0;i<=3;i++){a.moveTo(x0-5*k,y0-6*k+i*(h+16*k)/3);a.lineTo(x0+w+5*k,y0-6*k+i*(h+16*k)/3);}a.stroke();}
   else if(q<.52){R(pick(['#7f9db0','#b6775a','#86a08b','#c9c6bb']),x0-7*k,y0-13*k,w+14*k,11*k);R('rgba(50,46,40,.34)',x0-7*k,y0-2*k,w+14*k,6*k);}
   if(rnd()<.42){const ax=rnd()<.5?x+5*k:x+B-29*k;R('#e5e5df',ax,y+100*k,24*k,17*k);R('#9a9d9a',ax+4*k,y+103*k,12*k,11*k);R('rgba(60,54,46,.3)',ax,y+117*k,24*k,4*k);}}
  // 左上角兩小塊：沒開窗的牆（白、不亮）、店面與招牌（白、會亮）
  R('#fff',0,0,12,24);for(let j=0;j<24;j++)for(let i=0;i<12;i++){const o=((size-1-j)*size+i)*4;const on=j>=12;lit[o]=lit[o+1]=lit[o+2]=on?255:0;lit[o+3]=on?128:255;}
  const px=a.getImageData(0,0,size,size).data;for(let y=0;y<size;y++)colour.set(px.subarray(y*size*4,(y+1)*size*4),(style*size+size-1-y)*size*4);});
 const [map,glow]=[colour,light].map((d,i)=>{const t=new THREE.DataArrayTexture(d,size,size,4);t.format=THREE.RGBAFormat;t.colorSpace=i?THREE.NoColorSpace:THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anisotropy;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;});
 return{map,glow,plain:[6/size,1-6/size],shine:[6/size,1-18/size]};}
// ── 一塊的網格。near＝近景級；cuts＝地下道路塹（路塹邊的側牆畫成混凝土）。回傳 {solid, glow}。
export function buildTile(THREE,t,near,{unit=.05,tileM=320,plain,shine,inCut=()=>false,open=()=>false}={}){
 const D=t.read||(t.read=readTile(t,unit)),solid=soup(true),glow=[],H=tileM/2;
 const edge=(a,b)=>(Math.abs(Math.abs(a[0])-H)<.03&&Math.abs(a[0]-b[0])<.03)||(Math.abs(Math.abs(a[1])-H)<.03&&Math.abs(a[1]-b[1])<.03);
 const flat=(rings,z,c,g=0)=>triangulate(THREE,rings,(p,q,r)=>solid.tri([p.x,p.y,z],[q.x,q.y,z],[r.x,r.y,z],c,g));
 for(const g of D.ground){flat(g,Z.road,ROAD);for(const r of g)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if(edge(a,b))continue;const cut=inCut(t.x+(a[0]+b[0])/2,t.y+(a[1]+b[1])/2);const z=cut?-6:Z.skirt;solid.quad([...a,z],[...b,z],[...b,Z.block],[...a,Z.block],cut?CONCRETE:SOIL);}}
 for(const r of D.rail)flat(r,Z.rail,DIRT);
 for(const b of D.blocks){const top=mul(b.c,.92);flat(b.r,Z.block,top);
  for(const r of b.r){const n=r.length,off=[];for(let i=0;i<n;i++){const a=r[(i+n-1)%n],p=r[i],q=r[(i+1)%n],la=Math.hypot(p[0]-a[0],p[1]-a[1])||1,lb=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=-(p[1]-a[1])/la-(q[1]-p[1])/lb,ny=(p[0]-a[0])/la+(q[0]-p[0])/lb,l=Math.hypot(nx,ny)||1,k=1/Math.max(.5,(-(q[1]-p[1])/lb*nx+(q[0]-p[0])/lb*ny)/l);off.push([nx/l*k,ny/l*k]);}
   for(let i=0;i<n;i++){const a=r[i],f=a[2],b=r[(i+1)%n];if(!f||f===4)continue;solid.quad([a[0],a[1],Z.road],[b[0],b[1],Z.road],[b[0],b[1],Z.block],[a[0],a[1],Z.block],f===3?DIRT:KERB);
    if(near&&f===3&&!open(t.x+(a[0]+b[0])/2,t.y+(a[1]+b[1])/2)){const h=Z.block+1.15;solid.quad([a[0],a[1],Z.block],[b[0],b[1],Z.block],[b[0],b[1],h],[a[0],a[1],h],[186,182,170]);solid.quad([b[0],b[1],Z.block],[a[0],a[1],Z.block],[a[0],a[1],h],[b[0],b[1],h],[172,168,156]);}
    if(!near||f>2)continue;const oa=off[i],ob=off[(i+1)%n],strip=(w0,w1,z,c)=>solid.quad([a[0]+oa[0]*w0,a[1]+oa[1]*w0,z],[b[0]+ob[0]*w0,b[1]+ob[1]*w0,z],[b[0]+ob[0]*w1,b[1]+ob[1]*w1,z],[a[0]+oa[0]*w1,a[1]+oa[1]*w1,z],c);
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(f===2&&L>1.2)strip(.2,2.5,Z.walk,PAVE);strip(0,.22,Z.walk+.012,KERB);
    // 路口與公車停靠區的紅線
    if(f===2&&L>5&&rng(t.x+a[0],t.y+a[1])()<.55)strip(-.38,-.24,Z.mark,[178,62,50]);}}}
 for(const o of D.over)flat(o.r,o.k===2?Z.over-.004:Z.over,OVER[o.k],o.k===2?.8:0);
 if(near)for(const o of D.over){if(o.k!==6&&o.k!==5)continue;const r=o.r[0],k=rng(t.x+r[0][0],t.y+r[0][1]);let A=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,best=0,yaw=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);A+=(a[0]*b[1]-b[0]*a[1])/2;x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);y0=Math.min(y0,a[1]);y1=Math.max(y1,a[1]);if(l>best){best=l;yaw=Math.atan2(b[1]-a[1],b[0]-a[0]);}}
  const c=Math.cos(yaw),s=Math.sin(yaw),free=(x,y,hx,hy,a=yaw)=>{const c=Math.cos(a),s=Math.sin(a);return[[1,1],[-1,1],[-1,-1],[1,-1],[0,0]].every(([u,v])=>{const p=x+u*hx*c-v*hy*s,q=y+u*hx*s+v*hy*c;return inside(p,q,r)&&!o.r.slice(1).some(h=>inside(p,q,h))&&!D.buildings.some(b=>inside(p,q,b.p))&&!D.trees.some(t=>Math.hypot(t[0]-p,t[1]-q)<t[2]*.6);});};
  if(o.k===5){let n=0;const L=Math.hypot(x1-x0,y1-y0)/2,cx=(x0+x1)/2,cy=(y0+y1)/2;if(A<150)continue;for(let v=-L,row=0;v<L&&n<90;v+=row++%2?11:5.4)for(let u=-L;u<L&&n<90;u+=2.7){const x=cx+u*c-v*s,y=cy+u*s+v*c;if(k()>.62||!free(x,y,1,2.4))continue;car(solid,x,y,Z.over+.01,yaw+(k()<.5?1:-1)*Math.PI/2,Math.floor(k()*77)*13+1);n++;}continue;}
  if(A<260)continue;
  // 工區：圍籬沿邊界、貨櫃、土堆、料件與挖土機
  for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(edge(a,b)||l<2)continue;const m=Math.max(1,Math.round(l/3.2));for(let j=0;j<m;j++){if(k()<.1)continue;const p=[a[0]+(b[0]-a[0])*j/m,a[1]+(b[1]-a[1])*j/m],q=[a[0]+(b[0]-a[0])*(j+1)/m,a[1]+(b[1]-a[1])*(j+1)/m],w=(i+j)%4===3?[134,164,138]:[224,226,220],z=Z.over+2;solid.quad([...p,Z.block],[...q,Z.block],[...q,z],[...p,z],w);solid.quad([...q,Z.block],[...p,Z.block],[...p,z],[...q,z],mul(w,.9));}}
  for(let i=0,n=Math.min(26,Math.floor(A/240));i<n;i++){const x=x0+k()*(x1-x0),y=y0+k()*(y1-y0),q=k(),z=Z.over;if(q<.34){if(!free(x,y,3.4,1.6))continue;const w=[[88,122,150],[216,214,206],[182,96,66],[104,132,112]][Math.floor(k()*4)];solid.box(x,y,z,z+2.6,3.03,1.22,yaw,w);if(k()<.4)solid.box(x,y,z+2.6,z+5.2,3.03,1.22,yaw,[222,220,212]);}
   else if(q<.6){if(!free(x,y,3,3))continue;puff(solid,x,y,z-.5,2+k()*1.8,[166,144,114],k,true);}
   else if(q<.86){if(!free(x,y,3,1))continue;for(let j=0;j<3;j++)solid.box(x-s*(j-1)*.7,y+c*(j-1)*.7,z,z+.3+k()*.5,2.8,.28,yaw,j%2?[150,118,96]:[158,160,156]);}
   else{if(!free(x,y,3,3))continue;const h=k()*6.28,C=Math.cos(h),S=Math.sin(h),Y=[228,172,56],at=(u,v)=>[x+u*C-v*S,y+u*S+v*C];for(const v of [-1.05,1.05])solid.box(...at(0,v),z,z+.8,1.9,.28,h,DARK);solid.box(...at(-.2,0),z+.9,z+2,1.6,1.15,h,Y,.3);solid.box(...at(.5,.62),z+2,z+3,.75,.5,h,[70,84,92],.7);const arm=(u0,z0,u1,z1)=>{const a=at(u0,-.35),b=at(u1,-.35);for(const e of [-.17,.17]){const f=[-S*e,C*e];solid.quad([a[0]+f[0],a[1]+f[1],z+z0-.22],[b[0]+f[0],b[1]+f[1],z+z1-.18],[b[0]+f[0],b[1]+f[1],z+z1+.18],[a[0]+f[0],a[1]+f[1],z+z0+.22],Y);solid.quad([b[0]+f[0],b[1]+f[1],z+z1-.18],[a[0]+f[0],a[1]+f[1],z+z0-.22],[a[0]+f[0],a[1]+f[1],z+z0+.22],[b[0]+f[0],b[1]+f[1],z+z1+.18],Y);}solid.quad([a[0]+S*.17,a[1]-C*.17,z+z0+.22],[b[0]+S*.17,b[1]-C*.17,z+z1+.18],[b[0]-S*.17,b[1]+C*.17,z+z1+.18],[a[0]-S*.17,a[1]+C*.17,z+z0+.22],Y);};arm(1.2,1.5,3.6,4.3);arm(3.5,4.4,5.2,1.6);solid.box(...at(5.1,-.35),z+.7,z+1.6,.45,.5,h,DARK);}}}
 // ── 建物
 for(const q of D.buildings){const p=q.p,n=p.length;let cx=0,cy=0,area=0,longest=0,yaw=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];cx+=a[0];cy+=a[1];area+=a[0]*b[1]-b[0]*a[1];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>longest){longest=l;yaw=Math.atan2(b[1]-a[1],b[0]-a[0]);}}cx/=n;cy/=n;area/=2;
  const rnd=rng(t.x+cx,t.y+cy),pick=a=>a[Math.floor(rnd()*a.length)],rand=rnd(),st=q.style,wall=(...v)=>solid.panel(...v,st),z0=q.b||Z.block-.04,z1=q.h+Z.block,par=near&&area>18&&st!==3?Math.min(.95,(z1-z0)*.2):0,zr=z1,zt=z1+par;
  const top=st===2?pick(TOWERS):st===3?mix(pick(SHED),[200,200,196],.5):pick(WALLS),low=mul(top,.8),at=z=>mix(low,top,Math.min(1,(z-z0)/Math.min(14,z1-z0))),vOff=Math.floor(rnd()*4)/4,PL=[plain[0],plain[0],plain[1],plain[1]],SH=[shine[0],shine[0],shine[1],shine[1]];
  for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),kind=q.kinds[i];if(len<.05)continue;
   if(kind===0&&z1-z0<20){wall(a,b,z0,zt,low,top,PL,rand);}
   else{const bays=Math.min(60,Math.max(1,Math.round(len/BAY))),u0=Math.floor(rnd()*4)/4,win=(za,zb)=>len<1.6?PL:[u0,u0+bays/4,vOff+(za-z0)/(4*FLOOR),vOff+(zb-z0)/(4*FLOOR)];
    if(kind===2&&st!==3&&z1-z0>4.6){const zs=z0+2.75,zg=z0+3.7;
     if(near){const m=Math.max(1,Math.round(len/4.8));for(let k=0;k<m;k++){const A=[a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m],E=[a[0]+(b[0]-a[0])*(k+1)/m,a[1]+(b[1]-a[1])*(k+1)/m],r=rnd(),sc=pick(SHOP),gc=pick(SIGN),nx=(b[1]-a[1])/len,ny=-(b[0]-a[0])/len;
       // 騎樓：店面退 1.6 m 的陰影用深色帶表現，柱子在前
       wall(A,E,z0,zs,r<.3?mul(sc,.75):mix(sc,[255,236,200],.18),sc,r<.62?SH:PL,r);wall(A,E,zs,zg,gc,gc,r<.7?SH:PL,r*.8);
       solid.box(A[0]+nx*.1,A[1]+ny*.1,z0,zs,.2,.2,Math.atan2(b[1]-a[1],b[0]-a[0]),at(z0+1));
       if(r<.5&&len/m>2.6){const s0=[A[0]+nx*.02,A[1]+ny*.02],s1=[E[0]+nx*.02,E[1]+ny*.02],w=1.15;solid.quad([s0[0],s0[1],zs+.05],[s0[0]+nx*w,s0[1]+ny*w,zs-.28],[s1[0]+nx*w,s1[1]+ny*w,zs-.28],[s1[0],s1[1],zs+.05],pick(SHED));solid.quad([s1[0],s1[1],zs+.05],[s1[0]+nx*w,s1[1]+ny*w,zs-.28],[s0[0]+nx*w,s0[1]+ny*w,zs-.28],[s0[0],s0[1],zs+.05],DARK);}
       // 直式招牌
       if(rnd()<.24&&z1-z0>8){const c=pick(SIGN),x=E[0]+nx*.62,y=E[1]+ny*.62,h=2.2+rnd()*2.4;wall([x-nx*.5,y-ny*.5],[x+nx*.5,y+ny*.5],zg+.5,zg+.5+h,c,c,SH,.2+rnd()*.6);wall([x+nx*.5,y+ny*.5],[x-nx*.5,y-ny*.5],zg+.5,zg+.5+h,c,c,SH,.2+rnd()*.6);}
       if(r<.62)glow.push([(A[0]+E[0])/2+nx*1.7,(A[1]+E[1])/2+ny*1.7,len/m*.75,2.6,Math.atan2(b[1]-a[1],b[0]-a[0]),.5+r*.3,r]);}}
     else wall(a,b,z0,zg,mix(low,SHOP[0],.55),mix(top,SHOP[0],.3),SH,rand);
     wall(a,b,zg,z1,at(zg),top,win(zg,z1),rand);}
    else wall(a,b,z0,z1,low,top,win(z0,z1),rand);
    if(par)wall(a,b,z1,zt,top,mul(top,1.04),PL,rand);}
   if(par)wall(b,a,zr-.02,zt,mul(top,.72),mul(top,.86),PL,rand);}
  const m=(q.rgb[0]+q.rgb[1]+q.rgb[2])/3,roof=q.rgb.map(v=>Math.max(40,Math.min(232,(m+(v-m)*1.2)*.96+10)));
  triangulate(THREE,[p],(a,b,c)=>solid.tri([a.x,a.y,zr],[b.x,b.y,zr],[c.x,c.y,zr],roof));
  if(q.b||area<14||z1-z0<4)continue;
  // ── 屋頂：鐵皮加蓋、樓梯間、水塔、冷氣。放得進輪廓才放。
  const c=Math.cos(yaw),s=Math.sin(yaw),fits=(x,y,hx,hy)=>[[1,1],[-1,1],[-1,-1],[1,-1]].every(([u,v])=>inside(x+u*hx*c-v*hy*s,y+u*hx*s+v*hy*c,p)),sz=Math.sqrt(area),r=rnd();
  if(st===3){continue;}
  let hx=0,hy=0;for(const a of p){const x=a[0]-cx,y=a[1]-cy;hx=Math.max(hx,Math.abs(x*c+y*s));hy=Math.max(hy,Math.abs(-x*s+y*c));}
  const gable=(x,y,hx,hy,zb,hw,rise,col)=>{const P=(u,v,z)=>[x+u*c-v*s,y+u*s+v*c,z],w=mix(col,[214,214,208],.55),e=.25,za=zb+hw,zp=za+rise;for(const [u0,v0,u1,v1] of [[-hx,-hy,hx,-hy],[hx,-hy,hx,hy],[hx,hy,-hx,hy],[-hx,hy,-hx,-hy]])solid.quad(P(u0,v0,zb),P(u1,v1,zb),P(u1,v1,za),P(u0,v0,za),w);
   solid.tri(P(hx,-hy,za),P(hx,hy,za),P(hx,0,zp),w);solid.tri(P(-hx,hy,za),P(-hx,-hy,za),P(-hx,0,zp),w);const ze=za-e*rise/hy;solid.quad(P(-hx-e,-hy-e,ze),P(hx+e,-hy-e,ze),P(hx+e,0,zp),P(-hx-e,0,zp),col,.25);solid.quad(P(hx+e,hy+e,ze),P(-hx-e,hy+e,ze),P(-hx-e,0,zp),P(hx+e,0,zp),mul(col,.93),.25);};
  if(st===0&&n<=6&&r<.4&&area<260){const k=r<.22?.96:.7,ox=(1-k)*hx*(rnd()<.5?1:-1)*.8;if(fits(cx+ox*c,cy+ox*s,hx*k*.9,hy*.86)){gable(cx+ox*c,cy+ox*s,hx*k*.92,hy*.9,zr,2.3+rnd()*.5,.5+hy*.12,pick(SHED));continue;}}
  if(!near)continue;
  if(st===2||area>500){for(let i=0;i<4;i++){const x=cx+(rnd()-.5)*sz*.8,y=cy+(rnd()-.5)*sz*.8,a=1.4+rnd()*2.4,b=1.2+rnd()*1.6;if(fits(x,y,a,b))solid.box(x,y,zr,zr+1.2+rnd()*2,a,b,yaw,i%2?[176,176,170]:[150,154,154]);}if(fits(cx,cy,3,2.6))solid.box(cx,cy,zr,zr+4,3,2.6,yaw,mul(top,.97));}
  else{const x=cx+(rnd()-.5)*sz*.5,y=cy+(rnd()-.5)*sz*.5;if(fits(x,y,1.7,1.4))solid.box(x,y,zr,zr+2.6,1.7,1.4,yaw,mul(top,.96));
   if(rnd()<.3){const a=Math.min(3,hx*.5),b=Math.min(2.4,hy*.7),x=cx-(rnd()-.5)*hx*c,y=cy-(rnd()-.5)*hx*s;if(a>1&&b>1&&fits(x,y,a,b))gable(x,y,a,b,zr,2.1,.5,pick(SHED));}}
  for(let i=0;i<(area>160?3:2);i++){const x=cx+(rnd()-.5)*sz*.75,y=cy+(rnd()-.5)*sz*.75;if(rnd()<.72&&fits(x,y,.7,.7)){const k=pick(STEEL);for(const [u,v] of [[1,1],[-1,1],[1,-1],[-1,-1]])solid.box(x+u*.45,y+v*.45,zr,zr+.9,.05,.05,0,[150,152,150]);solid.tube(x,y,zr+.9,zr+2.1,.62,k,.62,8);solid.tube(x,y,zr+2.1,zr+2.35,.62,k,.62,8,.2);}}}
 // ── 樹：近景三團樹冠（球面法向量，光影才柔）、遠景一團。
 for(const [x,y,r] of D.trees){const k=rng(t.x+x,t.y+y),c=LEAF[Math.floor(k()*LEAF.length)],ht=r*(1.15+k()*.45);
  if(near)solid.tube(x,y,Z.block,Z.block+ht+r*.3,.09+r*.045,TRUNK,0,5,.05+r*.03);
  const a0=k()*6.28,puffs=near?[[0,0,ht+r*.55,r*.86],[Math.cos(a0)*r*.5,Math.sin(a0)*r*.5,ht+r*.22,r*.66],[Math.cos(a0+2.3)*r*.52,Math.sin(a0+2.3)*r*.52,ht+r*.3,r*.6]]:[[0,0,ht+r*.35,r]];for(const [u,v,z,q] of puffs)puff(solid,x+u,y+v,Z.block+z,q,c,k,near);}
 if(!near)return{solid,glow};
 // ── 標線：0 雙黃、1 黃虛線、2 白虛線；斑馬線、停止線、機車停等區
 const bar=(ax,ay,bx,by,o,w,c)=>{const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy);if(l<.05)return;const nx=-dy/l,ny=dx/l,p=(x,y,s)=>[x+nx*(o+s*w/2),y+ny*(o+s*w/2),Z.mark];solid.quad(p(ax,ay,-1),p(bx,by,-1),p(bx,by,1),p(ax,ay,1),c);};
 for(const l of D.lines){let on=true,left=4;for(let i=1;i<l.p.length;i++){const a=l.p[i-1],b=l.p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;if(l.k===0){bar(...a,...b,.13,.12,YELLOW);bar(...a,...b,-.13,.12,YELLOW);continue;}
   let s=0;while(s<L){const e=Math.min(L,s+left);if(on)bar(a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L,a[0]+(b[0]-a[0])*e/L,a[1]+(b[1]-a[1])*e/L,0,l.k===1?.12:.13,l.k===1?YELLOW:WHITE);left-=e-s;s=e;if(left<1e-6){on=!on;left=on?4:6;}}}}
 for(const z of D.zebra){const c=Math.cos(z.a),s=Math.sin(z.a);for(let o=-z.r+.2;o<z.l-.2;o+=.9)bar(z.x-s*o-c*1.5,z.y+c*o-s*1.5,z.x-s*o+c*1.5,z.y+c*o+s*1.5,0,.45,WHITE);}
 for(const z of D.stop){const c=Math.cos(z.a),s=Math.sin(z.a),P=(u,v)=>[z.x+c*u-s*v,z.y+s*u+c*v],lo=z.r,hi=z.l;if(hi-lo<1.6)continue;bar(...P(0,lo),...P(0,hi),0,.4,WHITE);if(hi-lo>3){bar(...P(3.6,lo),...P(3.6,hi),0,.18,WHITE);bar(...P(0,lo+.1),...P(3.6,lo+.1),0,.15,WHITE);bar(...P(0,hi-.1),...P(3.6,hi-.1),0,.15,WHITE);}}
 // ── 路燈（鐵灰彎臂）、水泥電桿、號誌
 for(const l of D.lamps){const c=Math.cos(l.a),s=Math.sin(l.a),z=Z.block;solid.tube(l.x,l.y,z,z+8.2,.09,[132,138,138],.3,5,.06);solid.box(l.x+c*.95,l.y+s*.95,z+8.15,z+8.27,1,.05,l.a,[132,138,138]);solid.box(l.x+c*2.1,l.y+s*2.1,z+8.1,z+8.24,.42,.16,l.a,[232,234,230],1,true);glow.push([l.x+c*3.2,l.y+s*3.2,8.5,7.5,l.a,1,-1]);}
 for(const l of D.poles){const z=Z.block;solid.tube(l.x,l.y,z,z+8.8,.15,[158,154,144],0,6,.1);solid.box(l.x,l.y,z+8.05,z+8.17,.85,.05,l.a+Math.PI/2,[140,138,130]);solid.box(l.x,l.y,z+7.35,z+7.45,.6,.05,l.a+Math.PI/2,[140,138,130]);if(rng(l.x,l.y)()<.34)solid.tube(l.x+Math.cos(l.a)*.42,l.y+Math.sin(l.a)*.42,z+5.9,z+6.9,.27,[176,180,178],.2,8);const c=Math.cos(l.a),s=Math.sin(l.a);solid.box(l.x+c*.7,l.y+s*.7,z+5.55,z+5.62,.62,.03,l.a,[150,152,150]);solid.box(l.x+c*1.3,l.y+s*1.3,z+5.46,z+5.58,.24,.1,l.a,[236,238,232],1,true);glow.push([l.x+c*1.7,l.y+s*1.7,5.6,5.2,l.a,.62,-1]);}
 for(const l of D.signals){const c=Math.cos(l.a),s=Math.sin(l.a),z=Z.block,lx=-s,ly=c,yaw=l.a+Math.PI/2,grey=[120,126,126];solid.tube(l.x,l.y,z,z+5.9,.1,grey,.3,6);solid.box(l.x+lx*2,l.y+ly*2,z+5.68,z+5.8,2,.06,yaw,grey);
  solid.box(l.x+lx*3.4,l.y+ly*3.4,z+5.3,z+5.72,.64,.11,yaw,[38,42,44],0,true);[[196,60,46],[208,160,60],[70,196,116]].forEach((q,i)=>solid.box(l.x+lx*(3+i*.4)-c*.12,l.y+ly*(3+i*.4)-s*.12,z+5.39,z+5.63,.12,.03,yaw,i===2?q:mul(q,.45),i===2?1:0));}
 // ── 車與機車
 for(const v of D.cars)car(solid,v.x,v.y,Z.road+.01,v.a,v.k);
 for(const q of D.buildings){const p=q.p;for(let i=0;i<p.length;i++){if(q.kinds[i]!==2)continue;const a=p[i],b=p[(i+1)%p.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<3.4)continue;const r=rng(t.x+a[0]*3,t.y+b[1]*3);if(r()>.42)continue;const nx=(b[1]-a[1])/L,ny=-(b[0]-a[0])/L,m=1+Math.floor(r()*Math.min(5,L/.9)),s0=.6+r()*Math.max(0,L-m*.72-1);for(let k=0;k<m;k++){const s=(s0+k*.72)/L,x=a[0]+(b[0]-a[0])*s+nx*1.55,y=a[1]+(b[1]-a[1])*s+ny*1.55;scooter(solid,x,y,Z.block,Math.atan2(ny,nx)+(r()-.5)*.24,MOTO[Math.floor(r()*MOTO.length)]);}}}
 return{solid,glow};}
// 樹冠：20 面體，頂點往外抖動，法向量取球面方向。
const PHI=1.618,ICO=[[-1,PHI,0],[1,PHI,0],[-1,-PHI,0],[1,-PHI,0],[0,-1,PHI],[0,1,PHI],[0,-1,-PHI],[0,1,-PHI],[PHI,0,-1],[PHI,0,1],[-PHI,0,-1],[-PHI,0,1]].map(v=>v.map(x=>x/1.902)),FACE=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
const OCT=[[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1]],OF=[[0,1,4],[1,2,4],[2,3,4],[3,0,4]];
export function puff(S,x,y,z,r,c,rnd,near=true){const V=near?ICO:OCT,F=near?FACE:OF,q=V.map(v=>{const k=near?.86+rnd()*.3:1.05;return[x+v[0]*r*k,y+v[1]*r*k,z+v[2]*r*k*.82];});
 for(const f of F){for(const i of f){const v=V[i],s=.70+.36*(v[2]*.5+.5);S.P.push(...q[i]);const nz=v[2]*.9+.35,l=Math.hypot(v[0],v[1],nz);S.N.push(v[0]/l,v[1]/l,nz/l);S.C.push(c[0]*s,c[1]*s,c[2]*s,0);if(S.facade)S.U.push(0,0,-1);}}}
export function car(S,x,y,z,yaw,k){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v,h)=>[x+u*c-v*s,y+u*s+v*c,z+h],col=k%11===0?[232,190,52]:PAINT[k%PAINT.length],van=k%7===3,L=van?2.35:2.2,W=.88,prism=(b0,b1,w0,t0,t1,w1,h0,h1,side,top,g,gt=g)=>{const A=[P(b0,-w0,h0),P(b1,-w0,h0),P(b1,w0,h0),P(b0,w0,h0)],B=[P(t0,-w1,h1),P(t1,-w1,h1),P(t1,w1,h1),P(t0,w1,h1)];for(let i=0;i<4;i++)S.quad(A[i],A[(i+1)%4],B[(i+1)%4],B[i],side,g);S.quad(B[0],B[1],B[2],B[3],top,gt);};
 for(const u of [-L*.6,L*.6])for(const v of [-1,1])S.box(P(u,v*(W-.08),0)[0],P(u,v*(W-.08),0)[1],z,z+.6,.31,.11,yaw,[30,32,34]);
 prism(-L,L,W,-L*.98,L*.97,W*.98,.28,.80,col,col,.5);prism(-L*.95,van?L*.8:L*.5,W*.94,van?-L*.88:-L*.66,van?L*.42:L*.16,W*.78,.80,van?1.72:1.42,GLASS,col,.75,.5);
 S.quad(P(L*.985,-W*.8,.58),P(L*.985,-W*.45,.58),P(L*.975,-W*.45,.74),P(L*.975,-W*.8,.74),[240,238,226],.6);S.quad(P(L*.985,W*.45,.58),P(L*.985,W*.8,.58),P(L*.975,W*.8,.74),P(L*.975,W*.45,.74),[240,238,226],.6);S.quad(P(-L*.995,W*.8,.58),P(-L*.995,-W*.8,.58),P(-L*.985,-W*.8,.72),P(-L*.985,W*.8,.72),[150,40,36],.4);}
export function scooter(S,x,y,z,yaw,col){const c=Math.cos(yaw),s=Math.sin(yaw),at=(u,h0,h1,hx,hy,k,g=0)=>S.box(x+u*c,y+u*s,z+h0,z+h1,hx,hy,yaw,k,g);at(-.62,0,.44,.22,.05,DARK);at(.62,0,.44,.22,.05,DARK);at(-.38,.28,.66,.42,.15,col,.4);at(-.34,.66,.78,.40,.13,DARK);at(.5,.2,.95,.09,.16,col,.4);at(.44,.95,1.04,.05,.3,DARK);at(.08,.2,.3,.3,.13,DARK);}
