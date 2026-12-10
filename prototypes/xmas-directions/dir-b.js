// 方向 B「站前廣場的聖誕島」：台面是一座台灣地面車站的站前廣場；廣場中央的圓台座上放一座會點燈的微縮台灣島（同一座島整組縮小）。
// 列車照實際比例繞廣場一圈，島只是一件擺設：換季時換廣場與佈置，島照用。站房是「台灣老站房」的感覺，不是哪一座真實車站。
import {THEMES as BASE,createKit,clayIsland,decorate,makePath,poly} from './xmas-proto-kit.js';
export const THEMES = BASE;
function station(k,P) {
 const {G,mat,lit} = k,brick = mat('#b65a40'),trim = mat('#efe6d2'),roof = mat('#5f666b'),win = lit('#e9e2c8','#ffd88a',1.2),door = mat('#6b4a33'),lantern = lit('#e23b2e','#ff5236',1.6);
 P(G.box,brick,[0,2.8,0],[21,5,3.3]);P(G.box,trim,[0,2.8,3.3],[21.3,5.3,.18]);P(G.prism,roof,[0,2.8,3.48],[5.8,21.6,1.8],[0,0,Math.PI / 2]);        // 兩翼
 P(G.box,brick,[0,2.3,0],[7,6,5]);P(G.box,trim,[0,2.3,5],[7.3,6.3,.2]);P(G.prism,roof,[0,2.3,5.2],[7.6,6.4,2.3]);                                   // 中央大廳，山牆朝前
 P(G.cyl,trim,[0,-.9,6.1],[.75,.75,.1],[Math.PI / 2,0,0]);P(G.cyl,mat('#2f3538'),[0,-1.0,6.1],[.6,.6,.05],[Math.PI / 2,0,0]);                        // 鐘
 for (const s of [-1,1]) for (let i = 0;i < 4;i++) {const x = s * (4.9 + i * 1.75);P(G.box,trim,[x,.28,.9],[1.0,.1,1.7]);P(G.box,win,[x,.24,1.0],[.76,.1,1.4]);}
 for (const x of [-2.1,0,2.1]) {P(G.box,trim,[x,-.72,0],[1.5,.1,2.6]);P(G.box,door,[x,-.76,0],[1.1,.1,2.2]);P(G.box,win,[x,-.74,3.3],[.9,.1,1.2]);}
 P(G.box,trim,[0,-1.7,2.75],[7.6,2.0,.16]);for (const x of [-3.5,-1.15,1.15,3.5]) P(G.cyl,trim,[x,-2.5,0],[.14,.14,2.75]);                           // 門廊
 for (let x = -10;x <= 10;x += 1.25) if (Math.abs(x) > 3.9) {P(G.ball,lantern,[x,.02,2.95],[.17,.17,.21]);P.bulb(x,.02,2.95,'#ff5a40',.1);}        // 屋簷下一排紅燈籠
 for (const x of [-2.7,-.9,.9,2.7]) {P(G.ball,lantern,[x,-2.6,2.45],[.2,.2,.25]);P.bulb(x,-2.6,2.45,'#ff5a40',.12);}
 for (let i = 0;i <= 10;i++) {const u = i / 10;P.bulb(-3.7 + 7.4 * u,-1.0,5.35 + (1 - Math.abs(2 * u - 1)) * 2.15,['#ffd9a0','#ff6b5a','#8fe0a0'][i % 3],.14);}  // 山牆的燈串
}
function house(k,P,{w = 2.9,h = 4.6,c = '#e7d3b1',top = 0,sign = '#d9534a'} = {}) {
 const {G,mat,lit} = k,body = mat(c),win = lit('#9db4c4','#ffd88a',1);
 P(G.box,body,[0,2.9,0],[w,4.2,1.35]);P(G.box,lit('#fff1cf','#ffd08a',1.5),[0,.78,.15],[w - .7,.06,1.0]);P(G.box,body,[0,2.5,1.35],[w,5,h - 1.35]);   // 一樓退縮成騎樓，店面亮著
 for (const s of [-1,1]) P(G.box,body,[s * (w / 2 - .16),.16,0],[.3,.3,1.35]);
 const floors = Math.round((h - 1.35) / 1.15);for (let f = 0;f < floors;f++) for (const s of [-1,1]) P(G.box,win,[s * w * .23,-.02,1.65 + f * 1.15],[w * .3,.06,.62]);
 P(G.box,mat(sign),[w / 2 - .2,-.25,1.6],[.3,.36,1.5]);P(G.box,mat('#f1ede2'),[0,.06,h],[w,.12,.3]);                                                   // 直式招牌（不寫字）、女兒牆
 if (top === 0) {P(G.cyl,mat('#c9d0d2',{metalness:.6,roughness:.35}),[w * .2,3.6,h + .25],[.42,.42,.7]);for (const [x,y] of [[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]]) P(G.box,mat('#4a4f52'),[w * .2 + x,3.6 + y,h],[.06,.06,.25]);} // 水塔
 else {P(G.box,mat(top === 1 ? '#5f9a86' : '#6f8fb5'),[0,3.0,h],[w * .9,3.4,.9]);P(G.prism,mat('#7c8a8f'),[0,3.0,h + .9],[w * .95,3.6,.35]);}        // 鐵皮加蓋
}
function stall(k,P,c = '#d9534a') {
 const {G,mat,lit} = k;P(G.box,mat('#c9ccc9',{metalness:.4,roughness:.5}),[0,0,.25],[1.5,.8,.55]);for (const [x,y] of [[-.7,-.36],[.7,-.36],[-.7,.36],[.7,.36]]) P(G.box,mat('#6b6f70'),[x,y,0],[.05,.05,1.75]);
 for (let i = 0;i < 5;i++) P(G.box,mat(i % 2 ? '#fff6e0' : c),[-.72 + i * .36,0,1.75],[.36,1.25,.08]);
 P(G.box,lit('#fff1cf','#ffd08a',1.6),[0,-.42,1.3],[1.3,.05,.3]);P.bulb(0,0,1.5,'#ffd28a',.17);
}
function scooter(k,P,c) {
 const {G,mat} = k,blk = mat('#2c2f31'),body = mat(c);P(G.box,body,[0,0,.16],[.72,.24,.22]);P(G.box,blk,[-.12,0,.38],[.42,.22,.08]);P(G.box,body,[.3,0,.2],[.1,.26,.5]);P(G.box,blk,[.3,0,.7],[.06,.4,.05]);
 for (const x of [-.3,.34]) P(G.cyl,blk,[x,.05,.14],[.14,.14,.1],[Math.PI / 2,0,0]);
}
export function createScene() {
 const kit = createKit(),{G,mat,lit,put} = kit,soft = {flatShading:false};
 kit.extrude(poly.roundRect(92,76,9,0,2),-2.5,1.3,mat('#b48a5c',soft),{bevel:.25});                                  // 木頭台座
 kit.extrude(poly.roundRect(88,72,7,0,2),-1.2,1.2,mat('#8f9396',soft),{bevel:.15});                                  // 路面
 kit.extrude(poly.roundRect(58,38,12),0,.07,mat('#ddd3bf',soft));put(G.cyl,mat('#cbbfa6',soft),[0,0,.07],[16.5,16.5,.02]); // 廣場鋪面
 const path = makePath(poly.resample(poly.roundRect(62,42,13,0,0,24),420),.40);kit.track(path);                       // 軌道繞廣場一圈
 // 中央：兩階圓台座、一圈海、整組縮小的島
 put(G.cyl,mat('#cfc8b8',soft),[0,0,.07],[14.8,14.8,.55]);put(G.cyl,mat('#b5694a',soft),[0,0,.62],[14.0,14.0,.75]);put(G.cyl,mat('#dfd9cb',soft),[0,0,1.37],[14.3,14.3,.18]);put(G.cyl,mat('#4a9cc6',{...soft,roughness:.4}),[0,0,1.55],[13.4,13.4,.06]);
 for (let i = 0;i < 56;i++) {const a = i / 56 * 6.2832;kit.bulb(Math.cos(a) * 14.05,Math.sin(a) * 14.05,1.0,i % 2 ? '#ffd9a0' : '#ff6b5a',.17);}
 const ik = createKit({bulb:1.7}),isl = clayIsland(ik,{ring:true});decorate(ik,isl,{trees:40});ik.commit();ik.group.scale.setScalar(.33);ik.group.position.set(-.3,0,1.6);kit.group.add(ik.group);
 // 站房與月台（軌道夾在站房和廣場中間）
 station(kit,kit.local(0,27.6,0));put(G.box,mat('#c9c5b8'),[0,23.3,0],[32,2.9,.5]);put(G.box,mat('#e8c64a'),[0,22.15,.5],[32,.14,.02]);
 // 騎樓街屋：兩側各一排，站房左右再各幾間
 const tones = ['#e7d3b1','#d9c7b8','#cfd8d2','#e6c9a8','#d6dbe0','#e9dcc0','#c9b7a2'],signs = ['#d9534a','#3f7fbf','#e8b04a','#3f9f7f','#b05fa8'];let n = 0;
 const row = (x,y,dx,dy,count,rz) => {for (let i = 0;i < count;i++,n++) {const w = 2.7 + (n * 7 % 5) * .15;house(kit,kit.local(x + dx * i * 3.25,y + dy * i * 3.25,0,1,rz),{w,h:3.9 + (n * 5 % 4) * .75,c:tones[n % 7],top:n % 3,sign:signs[n % 5]});}};
 row(-36,-24,0,1,14,Math.PI / 2);row(36,-24,0,1,14,-Math.PI / 2);row(-33.5,28,1,0,6,0);row(17.2,28,1,0,6,0);
 // 一圈燈柱拉燈串
 const posts = [];for (let i = 0;i < 8;i++) {const a = (i + .5) / 8 * 6.2832,x = Math.cos(a) * 24.5,y = Math.sin(a) * 17.6;posts.push([x,y]);put(G.cyl,mat('#4d5658'),[x,y,0],[.09,.09,3.6]);put(G.ball,lit('#fff1cf','#ffd9a0',1.5),[x,y,3.7],[.22,.22,.22]);kit.bulb(x,y,3.7,'#ffe2b0',.2);}
 posts.forEach(([x1,y1],i) => {const [x2,y2] = posts[(i + 1) % 8];for (let j = 1;j < 10;j++) {const u = j / 10;kit.bulb(x1 + (x2 - x1) * u,y1 + (y2 - y1) * u,3.55 - Math.sin(u * Math.PI) * .9,['#ffd9a0','#ff6b5a','#8fe0a0','#ffd9a0','#7fc8ff'][j % 5],.12);}});
 // 攤販、機車、行道樹
 [[-17,-16.6,'#d9534a'],[-12,-17.2,'#3f7fbf'],[12,-17.2,'#e8b04a'],[17,-16.6,'#3f9f7f'],[-23,-9,'#b05fa8'],[23,-9,'#d9534a']].forEach(([x,y,c]) => stall(kit,kit.local(x,y,.07,1.15,Math.atan2(-y,-x) + Math.PI / 2),c));
 const paint = ['#d9534a','#3f7fbf','#f1ede2','#e8b04a','#5a5f63','#3f9f7f'];
 for (let i = 0;i < 12;i++) {scooter(kit,kit.local(-33.6,-20 + i * .62,0,1,.25),paint[i % 6]);scooter(kit,kit.local(33.6,-6 + i * .62,0,1,Math.PI - .25),paint[(i + 2) % 6]);}
 for (const [x,y] of [[-24.5,13.5],[24.5,13.5],[-25.5,-13],[25.5,-13],[-20,-4],[20,-4]]) {put(G.taper,mat('#8b5e3f'),[x,y,.07],[.2,.2,1.5]);put(G.ball,mat('#4f9a62'),[x,y,2.3],[1.25,1.25,1.1]);
  for (let j = 0;j < 9;j++) {const a = j * 2.4,z = 1.7 + j * .14;kit.bulb(x + Math.cos(a) * 1.15,y + Math.sin(a) * 1.15,z,['#ffd9a0','#ff6b5a','#ffffff'][j % 3],.1);}}
 kit.commit();
 return {group:kit.group,path,focus:[0,2,1.5],camera:{yaw:-1.12,elevation:.62},marks:{overview:28.4,follow:path.length - 8},update(time,period) {kit.update(time,period);ik.update(time,period);},dispose() {kit.dispose();ik.dispose();}};
}
