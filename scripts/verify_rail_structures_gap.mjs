// 平交道鋪板讓道床：線段帶 gap（參數區間）時，道床與枕木在區間內不畫、區間外照畫，鋼軌整段照畫。
import assert from 'node:assert/strict';
import * as THREE from '../rail-3d/vendor/three.module.js';
import {createRailStructures} from '../rail-3d/integration/rail-structures.js';
const seg=extra=>({a:[0,0,3.65],b:[40,0,3.65],groundA:0,groundB:0,bridge:false,...extra});
function build(segment,detail=2){const scene=new THREE.Scene(),r=createRailStructures(scene);r.set([segment],[],detail);
  const pos=scene.children[0].geometry.getAttribute('position'),o=scene.children[0].position.x;let xs=[];for(let i=0;i<pos.count;i++)xs.push(pos.getX(i)+o);
  return {stats:{...r.stats},xs};}
const plain=build(seg()),cut=build(seg({gap:[[.4,.6]]})),two=build(seg({gap:[[.1,.2],[.5,.6]]})),bridge=build(seg({bridge:true,gap:[[.4,.6]]}));
assert.equal(plain.stats.beds,1);assert.equal(cut.stats.beds,2,'中間讓開：前後各剩一段道床');assert.equal(two.stats.beds,3,'兩段鋪板：道床剩三段');
assert.equal(cut.stats.rails,plain.stats.rails,'鋼軌整段照畫');assert.ok(cut.stats.ties<plain.stats.ties&&cut.stats.ties>0,'枕木只在讓開區間內少');
assert.equal(bridge.stats.decks,1);assert.equal(bridge.stats.rails,plain.stats.rails,'橋面段不套 gap');
// 道床／枕木的頂點不得落在區間內（x 16～24）；鋼軌是唯一能跨過的東西，所以頂點數要比整段少、但仍有鋼軌頂點跨過區間
const inGap=xs=>xs.filter(x=>x>16.01&&x<23.99).length;
assert.ok(inGap(cut.xs)>0&&inGap(cut.xs)<inGap(plain.xs)/4,'區間內只剩鋼軌的頂點');
console.log('平交道 gap：道床／枕木讓開、鋼軌留著、橋面不套用 通過');
