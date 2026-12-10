// 方向 A「海上小島」：台面是海，黏土手作感的島坐在中間（島長約台面長的一半、列車的 3～4 倍）；
// 軌道在島外圍的海上繞一圈（海堤＋小鐵橋），順路經過龜山島、綠島、蘭嶼。
import {THEMES as BASE,createKit,clayIsland,decorate,smallIsland,beside,makePath,poly,boat,tatala,islet} from './xmas-proto-kit.js';
export const THEMES = BASE;
const WALL = .9,MARGIN = 12;   // 海堤高出海面多少；軌道外面留多少海
export function createScene() {
 const kit = createKit(),{G,mat} = kit;
 const S = smallIsland(ik => {const isl = clayIsland(ik,{shallow:true});decorate(ik,isl,{trees:34});return isl;});
 kit.group.add(S.ik.group);
 const [x0,y0,x1,y1] = S.box,[cx,cy] = S.center,W = x1 - x0 + MARGIN * 2,H = y1 - y0 + MARGIN * 2;
 kit.extrude(poly.roundRect(W + 4,H + 4,13,cx,cy),-2.5,1.3,mat('#b48a5c',{flatShading:false}),{bevel:.25});                    // 木頭台座
 kit.extrude(poly.roundRect(W,H,11,cx,cy),-1.2,1.2,mat('#4a9cc6',{flatShading:false,roughness:.42}),{bevel:.2,name:'sea'});      // 海
 const path = makePath(S.loop,WALL + .4),near = (lon,lat) => path.nearest(...S.ll(lon,lat)),L = path.length;
 const bridges = [[121.95,24.84],[121.45,22.45],[120.10,23.55]].map(([a,b]) => {const s = near(a,b);return [s - 3.5,s + 3.5];}).filter(([a,b]) => a > 0 && b < L);
 kit.track(path,{wall:{h:WALL,lights:['#ffd9a0','#ff6b5a','#ffd9a0','#8fe0a0']},bridges});
 {const [x,y] = beside(path,near(121.95,24.84),4.6),P = kit.local(x,y,0,.85,.5);islet(kit,P,[2.1,1.4,1.3]);P(G.dome,mat('#7fae72'),[2.3,0,.1],[.9,.7,.6]);}               // 龜山島：龜身＋龜頭
 {const [x,y] = beside(path,near(121.49,22.66),4.6),P = kit.local(x,y,0,.85);islet(kit,P,[1.9,1.5,.9],'#86b97c');P(G.taper,mat('#f6f3ea'),[.4,-.3,.9],[.16,.16,.9]);P.bulb(.4,-.3,1.95,'#fff2c0',.15);} // 綠島＋小燈塔
 {const [x,y] = beside(path,near(121.55,22.05),5.6),P = kit.local(x,y,0,.9);islet(kit,P,[2.3,1.9,1.3],'#79a873');tatala(kit,kit.local(x - 2.4,y - 2.4,.05,1.2,.4));tatala(kit,kit.local(x + .4,y - 3.1,.05,1.0,-.3));} // 蘭嶼＋拼板舟
 for (const [f,d,r,c] of [[.12,7,.4,'#3f7fbf'],[.36,6,-.3,'#d9534a'],[.47,8,.9,'#3f9f7f'],[.62,7,1.2,'#e8b04a'],[.86,6.5,.2,'#3f7fbf']]) boat(kit,kit.local(...beside(path,f * L,d),0,1.5,r),c);   // 漁船漁火
 kit.commit();
 return {group:kit.group,path,focus:[cx,cy,1.5],camera:{yaw:-1.5708,elevation:.8},marks:{overview:near(120.25,23.75),follow:near(120.95,21.78)},size:{island:46,table:[W + 4,H + 4]},
  update(time,period) {kit.update(time,period);S.ik.update(time,period);},dispose() {kit.dispose();S.ik.dispose();}};
}
