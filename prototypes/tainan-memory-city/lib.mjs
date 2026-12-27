// 台南重播街廓資料的共用函式。輸入：
//   WORK  <主樹 .cache>/tainan-memory-city/（TAINAN_CITY_DIR 可覆寫）：osm_cut.py 切出的 ways.json、masks.mjs 的中間檔、pack.mjs 的 out/
//   TRACE 描圖管線的輸出資料夾（TAINAN_TRACE_DIR，必填）：bld-raw.json、road.mask、photo.raw 與 mosaic／raster／layout.mjs。含圖磚副本，不進版控、不對外分享。
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT,cacheRoot} from '../../scripts/tainan_memory_config.mjs';
export {ROOT};
export const WORK=process.env.TAINAN_CITY_DIR||path.join(cacheRoot(),'tainan-memory-city');
export const TRACE=process.env.TAINAN_TRACE_DIR;if(!TRACE)throw Error('請用 TAINAN_TRACE_DIR 指定描圖管線的輸出資料夾');
export const tool=f=>import(pathToFileURL(path.join(TRACE,f)).href);
export const snap=d=>JSON.parse(fs.readFileSync(path.join(ROOT,`memories/tainan-${d}/snapshot.json`),'utf8'));
const O=[120.21295,22.99681],sx=111320*Math.cos(O[1]*Math.PI/180);
export const world=([lon,lat])=>[(lon-O[0])*sx,(lat-O[1])*111320];
export const unworld=([x,y])=>[x/sx+O[0],y/111320+O[1]];
// 描圖管線的 E,N → 頁面世界座標
const LAT0=22.99714,LON0=120.21332,R=6371008.8,cos0=Math.cos(LAT0*Math.PI/180);
export const enLL=([e,n])=>[LON0+e/R/cos0*180/Math.PI,LAT0+n/R*180/Math.PI];
export const enW=p=>world(enLL(p));
export const area=p=>{let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return a/2;};
export const inPoly=(pt,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){if((p[i][1]>pt[1])!==(p[j][1]>pt[1])&&pt[0]<(p[j][0]-p[i][0])*(pt[1]-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;}return c;};
export const dSeg=(p,a,b)=>{const vx=b[0]-a[0],vy=b[1]-a[1],l=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/l));return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy);};
export const osm=()=>JSON.parse(fs.readFileSync(WORK+'/ways.json','utf8')).map(w=>({...w,p:w.c.map(world)}));
