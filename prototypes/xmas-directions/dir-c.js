// 方向 C「分層木雕島」：構圖同 A，島是一層層照等高線切的木片疊起來，看得到每層的切邊；海是一片半透明的藍；小燈泡掛在各層邊緣。
import {THEMES as BASE,createKit,woodIsland,decorate,smallIsland,beside,makePath,poly,boat,tatala} from './xmas-proto-kit.js';
export const THEMES = BASE;
const SEA = .35,WALL = .9,MARGIN = 12;
export function createScene() {
 const kit = createKit(),{G,mat} = kit,edge = mat('#8b5a36',{flatShading:false});
 let layers = 0;
 const S = smallIsland(ik => {const isl = woodIsland(ik,{z0:0});layers = isl.layers;decorate(ik,isl,{trees:20,fields:false});return isl;},{z:SEA - .1});
 kit.group.add(S.ik.group);
 const [x0,y0,x1,y1] = S.box,[cx,cy] = S.center,W = x1 - x0 + MARGIN * 2,H = y1 - y0 + MARGIN * 2;
 kit.extrude(poly.roundRect(W + 4,H + 4,13,cx,cy),-2.5,2.5,[mat('#e6cfa6',{flatShading:false}),edge]);                                                           // 木板台座
 kit.extrude(poly.roundRect(W,H,11,cx,cy),0,SEA,mat('#3f97c9',{flatShading:false,transparent:true,opacity:.6,roughness:.1}),{name:'sea'}).castShadow = false;      // 半透明的海
 const path = makePath(S.loop,SEA + WALL + .4),near = (lon,lat) => path.nearest(...S.ll(lon,lat)),L = path.length;
 const bridges = [[121.95,24.84],[121.45,22.45],[120.10,23.55]].map(([a,b]) => {const s = near(a,b);return [s - 3.5,s + 3.5];}).filter(([a,b]) => a > 0 && b < L);
 kit.track(path,{wall:{h:WALL,color:'#cfa978',bridge:'#7a5236',lights:['#ffd9a0']},bridges});
 // 外島也是疊木片
 const stack = ([x,y],rx,ry,n,rz = 0) => {const P = kit.local(x,y,SEA,.85,rz);for (let k = 0;k < n;k++) {const s = 1 - k * .26;P(G.cyl,mat(k % 2 ? '#e9d3ac' : '#dcc092',{flatShading:false}),[k * .15,0,k * .45],[rx * s,ry * s,.45]);P.bulb(rx * s,0,k * .45 + .5,'#ffd9a0',.13);P.bulb(-rx * s,0,k * .45 + .5,'#ffd9a0',.13);}return P;};
 stack(beside(path,near(121.95,24.84),4.6),2.2,1.5,3,.5);stack(beside(path,near(121.49,22.66),4.6),2.0,1.6,2);
 {const [x,y] = beside(path,near(121.55,22.05),5.6);stack([x,y],2.4,2.0,3);tatala(kit,kit.local(x - 2.4,y - 2.4,SEA,1.2,.4));}
 for (const [f,d,r,c] of [[.12,7,.4,'#3f7fbf'],[.36,6,-.3,'#d9534a'],[.47,8,.9,'#3f9f7f'],[.86,6.5,.2,'#e8b04a']]) boat(kit,kit.local(...beside(path,f * L,d),SEA,1.5,r),c);
 kit.commit();
 return {group:kit.group,path,focus:[cx,cy,1.5],camera:{yaw:-1.5708,elevation:.8},marks:{overview:near(120.25,23.75),follow:near(120.95,21.78)},layers,size:{island:46,table:[W + 4,H + 4]},
  update(time,period) {kit.update(time,period);S.ik.update(time,period);},dispose() {kit.dispose();S.ik.dispose();}};
}
