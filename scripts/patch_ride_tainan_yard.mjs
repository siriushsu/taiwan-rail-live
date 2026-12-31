// 讓含地下站的車包依站內的實體軌道撐開隧道斷面。
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';
import assert from 'node:assert/strict';
const write = process.argv.includes('--write');
function update(src) {
  // 基隆原先只有洞口的短補線。四股已由站場連續繪製時避免重疊，並在站房端收軌。
  const keelung='n1(f1,A1,s.at(j),s.thirdSide(j),!1,h1,e1,r1);rightKeelung29(t,l1,Y,n1,J);';
  if(src.includes(keelung))src=src.replace(keelung,
    'if(l1.s>=(t.terminalStart1221??-Infinity)&&Y.s<=(t.terminalEnd1221??Infinity))n1(f1,A1,s.at(j),s.thirdSide(j),!1,h1,e1,r1);if(!t.undergroundYards?.["0900"])rightKeelung29(t,l1,Y,n1,J);');
  const anchor = 'return portals.length?trip.open134:original';
  if (src.includes('trip.shade4220')) return src.replaceAll('trip.shade4220','trip.stationSpan');
  if (src.includes('trip.stationSpan') || src.includes('t.stationSpan')) return src;
  if(!src.includes(anchor)){
    const pattern = /t\.open134=([a-zA-Z$\d_]+\(window\.rideRoutes\?\.rail1221\?\.\(t\)\|\|t\))/g;
    assert.equal([...src.matchAll(pattern)].length,1);
    return src.replace(pattern,'t.open134=(base=>t.stationSpan?s=>t.stationSpan(s,base(s)):base)($1)');
  }
  assert.equal(src.split(anchor).length,2);
  return src.replace(anchor, 'const span=portals.length?trip.open134:original\n return trip.stationSpan ? s => trip.stationSpan(s,span(s)) : span');
}
const {changed,total}=repack(fileURLToPath(new URL('../',import.meta.url)),[['ride/tra/packs',/^tra-(west-south|west-north|pingtung|taitung)-[ab]/]],update,write);
assert.equal(total,8);
console.log('臺鐵地下站場斷面',write?'已更新':'待更新',changed);
if (!write && changed) process.exitCode=1;
