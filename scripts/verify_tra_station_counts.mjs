// node scripts/measure_tra_station_rails.mjs --out /tmp/tra-rails
// node scripts/verify_tra_station_counts.mjs /tmp/tra-rails
// 這是可見軌頂回歸基準，僅代表驗過的版本。配線修改後須獨立比對現場資料，勿無條件更新基準。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const folder = process.argv[2];
assert(folder,'請指定實際量測結果資料夾');
const reference = new URL('fixtures/tra-station-counts-1230.csv',import.meta.url);
const [header,...lines] = fs.readFileSync(reference,'utf8').trim().split(/\r?\n/);
const offsets = header.split(',').slice(5).map(Number);
assert.deepEqual(offsets,Array.from({length:21},(_,i)=>i*10-100));
const checks = new Map();
// 場線、車庫的外側股道超出原 70 m。兩種寬度均由相同未裁切的場景量測。
const wide = fs.readFileSync(new URL('fixtures/tra-station-wide-1230.csv',import.meta.url),'utf8').trim().split(/\r?\n/);
assert.equal(wide.shift(),header);
assert.equal(wide.length,lines.length);
let pos=0;
for (const line of lines) {
  const [id,i,end,code,name,...m] = line.split(',');
  assert.equal(m.length,offsets.length);
  const row=wide[pos++].split(',');
  assert.deepEqual(row.slice(0,5),[id,i,end,code,name]);
  assert.equal(row.length,5+offsets.length);
  for (const game of [false,true]) checks.set([id,i,end,game].join('/'),{code,name,counts:m.map(Number),wide:row.slice(5).map(Number)});
}
assert.equal(checks.size,1952);
const coverage = new Set(), failures = [];
let total=0;
for (const file of fs.readdirSync(folder).filter(f=>/^tra-.*\.json$/.test(f))) {
  for (const r of JSON.parse(fs.readFileSync(path.join(folder,file),'utf8'))) {
    const key = [r.id,r.i,r.end,r.game].join('/');
    const ref = checks.get(key);
    assert(ref,'未列入基準或重複的場景 '+key);
    assert.equal(r.id+'.json',file);
    assert.equal(typeof r.game,'boolean');
    assert.equal(ref.code,r.code);
    assert.equal(ref.name,r.name);
    coverage.add([r.code,r.id.at(-1),r.game].join('/'));
    assert.equal(r.sampled.length,offsets.length);
    r.sampled.forEach(([x,,,,,centers],index)=>{
      assert.equal(x,offsets[index]);
      const measured=centers.filter(([d])=>Math.abs(d)<=70).length;
      total++;
      if(measured!==ref.counts[index])failures.push([key,r.name,x,'70m',ref.counts[index],measured]);
      const yard=centers.filter(([d])=>Math.abs(d)<=360).length;
      if(yard!==ref.wide[index])failures.push([key,r.name,x,'360m',ref.wide[index],yard]);
    });
    checks.delete(key);
  }
}
assert.equal(checks.size,0,'缺少 '+Array.from(checks.keys()).slice(0,6).join('、'));
assert.equal(coverage.size,242*4);
console.log('台鐵 242 站雙向、兩模式',total,'個斷面（±70 m 和 ±360 m），與回歸基準相異',failures.length);
for (const row of failures) console.error(...row);
if(failures.length)process.exitCode=1;
