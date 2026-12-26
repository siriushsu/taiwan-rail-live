// 列車視角四公里外的山：把站上的 20 公尺高程磚縮成兩種粗細的小檔（200 公尺格看 14 公里內，600 公尺格看到 45 公里）。
// 用法：NODE_PATH=<有 sharp 的 node_modules> node scripts/build_ride_far.mjs
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';import {deflateRawSync,gunzipSync} from 'node:zlib';import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('../',import.meta.url)),OUT=ROOT+'ride/runtime/modules/far/data/',sharp=createRequire(import.meta.url)('sharp');
const man=JSON.parse(fs.readFileSync(ROOT+'rail-3d/terrain/manifest.json')),all=Buffer.concat(man.chunks.map(c=>fs.readFileSync(ROOT+'rail-3d/terrain/'+c.file)));
const scope={TextDecoder,TextEncoder,Uint8Array,ArrayBuffer,DataView,Map,Promise,console,fetch};vm.runInNewContext(fs.readFileSync(ROOT+'rail-3d/vendor/pmtiles.js','utf8'),scope);
const ar=new scope.pmtiles.PMTiles({getKey:()=>'x',getBytes:async(o,l)=>{const b=all.subarray(o,o+l);return{data:b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}}},undefined,async(d,c)=>c===2?gunzipSync(Buffer.from(d)):d);
const n=4096,X=lon=>(lon+180)/360*n,Y=lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n;
const x0=Math.floor(X(119.95)),x1=Math.floor(X(122.1)),y0=Math.floor(Y(25.4)),y1=Math.floor(Y(21.8)),W=(x1-x0+1)*512,H=(y1-y0+1)*512,px=new Int16Array(W*H),jobs=[];
for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++)jobs.push([tx,ty]);
await Promise.all(Array.from({length:8},async()=>{for(let j;j=jobs.pop();){const [tx,ty]=j,t=await ar.getZxy(12,tx,ty);if(!t)continue;const d=await sharp(Buffer.from(t.data)).removeAlpha().raw().toBuffer();for(let y=0;y<512;y++){let o=((ty-y0)*512+y)*W+(tx-x0)*512,i=y*1536;for(let x=0;x<512;x++,i+=3)px[o+x]=Math.max(0,Math.round(2*(d[i]*256+d[i+1]+d[i+2]/256-32768)))}}}));
// TWD97 二度分帶轉經緯度
function ll(E,N){const a=6378137,f=1/298.257222101,k0=.9999,e2=f*(2-f),ep=e2/(1-e2),x=E-250000,mu=N/k0/(a*(1-e2/4-3*e2*e2/64)),q=Math.sqrt(1-e2),e1=(1-q)/(1+q),p=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16)*Math.sin(4*mu)+151*e1**3/96*Math.sin(6*mu),s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),C=ep*c*c,T=t*t,v=a/Math.sqrt(1-e2*s*s),R=a*(1-e2)/(1-e2*s*s)**1.5,D=x/(v*k0);
 return[121+(D-(1+2*T+C)*D**3/6+(5-2*C+28*T)*D**5/120)/c*180/Math.PI,(p-v*t/R*(D*D/2-(5+3*T+10*C-4*C*C-9*ep)*D**4/24+(61+90*T+298*C+45*T*T)*D**6/720))*180/Math.PI]}
function at(E,N){const [lo,la]=ll(E,N),x=(X(lo)-x0)*512,y=(Y(la)-y0)*512,i=Math.floor(x),j=Math.floor(y);if(i<0||j<0||i+1>=W||j+1>=H)return 0;const u=x-i,v=y-j,k=j*W+i;return .5*(px[k]*(1-u)*(1-v)+px[k+1]*u*(1-v)+px[k+W]*(1-u)*v+px[k+W+1]*u*v)}
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
const index={},report=[];
for(const [key,step,cells,unit]of [['a',200,128,2],['b',600,128,4]]){
 const span=step*cells,list=[];let bytes=0;
 for(let ty=Math.floor(2420000/span);ty*span<2800000;ty++)for(let tx=Math.floor(140000/span);tx*span<356000;tx++){
  const m=cells+1,z=new Int16Array(m*m);let top=0;
  // 稜線不能被取樣削掉：格內平均再往最高點靠三成半
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){let s=0,h=0;const r=2,q=step/5;for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){const v=at(tx*span+i*step+a*q,ty*span+j*step+b*q);s+=v;h=Math.max(h,v)}s/=25;const v=Math.round((s+.35*(h-s))/unit);z[j*m+i]=v;top=Math.max(top,v)}
  if(top*unit<30)continue;
  const d=new Int16Array(m*m);for(let j=0;j<m;j++)for(let i=0;i<m;i++){const k=j*m+i,l=i?z[k-1]:0,u=j?z[k-m]:0,c=i&&j?z[k-m-1]:0;d[k]=z[k]-(i&&j?l+u-c:l||u)}
  // 高低位元組分開放，壓得比較小
  const o=Buffer.alloc(d.length*2);d.forEach((v,i)=>{const g=(v<<1)^(v>>31);o[i]=g&255;o[d.length+i]=g>>8&255});
  const f=deflateRawSync(o,{level:9});fs.writeFileSync(`${OUT}${key}${tx}_${ty}.bin`,f);list.push(tx+'_'+ty);bytes+=f.length}
 index[key]={step,cells,unit,list};report.push(`${key} ${list.length} 檔 ${(bytes/1024).toFixed(0)} KB，平均 ${(bytes/list.length/1024).toFixed(1)} KB`)}
fs.writeFileSync(OUT+'index.json',JSON.stringify(index));console.log(report.join('\n'));
