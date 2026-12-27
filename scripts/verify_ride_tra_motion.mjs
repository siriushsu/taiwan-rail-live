// node scripts/verify_ride_tra_motion.mjs [90|130]
// 固定 EMU900 車速逐公尺比較新舊姿態。只量軌道幾何，過站接景與切換視角另見 verify_ride_tra_cab.mjs。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { Vector3 } from '../ride/tra/runtime/three.js';
import { cabAngles } from '../ride/tra/runtime/trip/cab-motion.mjs';

const kmh = Number(process.argv[2] || 90);
assert(kmh > 0 && kmh <= 130);
const root = new URL('../ride/tra/runtime/', import.meta.url);
const load = file => eval(fs.readFileSync(new URL(file, root), 'utf8'));
globalThis.window = globalThis;
globalThis.document = {baseURI:'https://test/'};
globalThis.location = {search:''};
load('catalog.js');
load('modules/curves/curve90.js');
const routes = catalog.filter(l => /^tra-(west-north|west-south|mountain|coast|pingtung|south-link|taitung|north-link|yilan)-[ab]$/.test(l.id));
assert.equal(routes.length,18);
const deg = 180 / Math.PI;
const delta = (a,b) => Math.atan2(Math.sin(a-b), Math.cos(a-b))*deg;
const peaks = [0,0,0,0,0];
let samples = 0, quiet = 0, opposite = 0, maxBank = 0;
for (const line of routes) {
  const {id, stations} = line;
  load('lines/'+id+'.js');
  load('modules/curves/data/js/'+id+'.js');
  const points = curve90.path(railPath,line), p = curve90.position(points,line,{s:0},null);
  assert(p, id);
  let prev;
  for (let i=1; i<stations.length; ++i) {
    const left = stations[i-1].s, right = stations[i].s;
    // 沿用車包前後 6 m 加權取樣，接近站中心時權重降至零。各站間分別建快取。
    const track = {at(s) {
      const x = left+s, a = p(x-6), b = p(x), c = p(x+6);
      const w = .25*Math.min(1, Math.abs(s)/10, Math.abs(x-right)/10);
      const pick = j => b[j]+w*(a[j]+c[j]-2*b[j]);
      return new Vector3(pick(0), pick(2), -pick(1));
    }};
    for (let x=Math.ceil(left); x<right; ++x) {
      const s = x-left, d = track.at(s+5).sub(track.at(s-5));
      const {yaw,pitch,roll,originalPitch} = cabAngles(track,s,kmh,'emu900',false);
      const pose = [Math.atan2(-d.x,-d.z),originalPitch,yaw,pitch,roll];
      assert(pose.every(Number.isFinite), id+' '+x);
      maxBank = Math.max(maxBank, Math.abs(roll)*deg);
      if (x%10===0) {
        assert.equal(cabAngles(track,s,130,'temu1000',true).roll,0);
        assert.equal(cabAngles(track,s,0,'temu2000',false).roll,0);
        quiet++;
      }
      if (prev) {
        const turn = delta(yaw,prev[2]);
        if (Math.abs(roll)*deg>1 && Math.abs(turn)>.05 && roll*turn<0) opposite++;
        for (let j=0; j<pose.length; ++j) peaks[j] = Math.max(peaks[j], Math.abs(delta(pose[j],prev[j])));
      }
      prev = pose;
      samples++;
    }
  }
}
const [oldYaw,oldPitch,newYaw,newPitch,roll] = peaks.map(n => n*kmh/3.6);
console.log({kmh,samples,quiet,opposite,maxBank,degPerSec:{oldYaw,oldPitch,newYaw,newPitch,roll}});
assert(maxBank>0 && maxBank<=3.5 && newYaw<oldYaw && newPitch<oldPitch);
