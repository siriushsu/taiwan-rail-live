#!/usr/bin/env node
// 正式庫 schema 守門人：schema/*.sql 宣告的每張表、每一欄，正式 D1（DELAY_DB＝railisland-delay-history）都要有。
//
// 為什麼要有這支：2026-09-24 00:1x 才發現正式庫從沒套過 0012_la_journey_handoff.sql——
// v0904d（09-04）起 laBind 的 INSERT 每一發都寫 journey_state ⇒ 每次綁定都 no such column ⇒ 503 bind_failed
// ⇒ App 靜默忽略 ⇒ iPhone 跟車卡的伺服器推播近三週全停，沒有任何錯誤訊息。本機驗收（verify_la_backend、
// verify_la_push_loop）自己套齊全部 schema，結構上照不到正式庫漏套；出貨鏈也從來不看正式庫長什麼樣子。
//
// 做法：唯讀查正式庫 sqlite_master 的建表語句（ALTER ADD COLUMN 之後的欄位也會出現在裡面），
// 逐支比對 schema/*.sql 的 CREATE TABLE（表名＋每一欄）與 ALTER TABLE … ADD COLUMN。
// D1 不准 pragma_table_info（SQLITE_AUTH），所以比對的是 DDL 文字裡的欄位名。
// 另比索引（2026-09-30 起）：worker.js 裡每一個 `INDEXED BY <名字>` 都要在 schema/*.sql 有 CREATE INDEX 宣告、
// 正式庫也要有、而且建在同一張表上。INDEXED BY 指名的索引不在時那一句直接報錯（no such index），
// 路段懸賞的認領、判定、合併整條壞掉——只比表與欄位照不到這一種漏套。
// 主鍵／UNIQUE 的自動索引（sqlite_autoindex_<表>_<n>）沒有 CREATE INDEX：建表那一支 migration 就是它的宣告，
// 正式庫的 sqlite_master 一樣列得出它（type='index'、sql 是 NULL）。編號寫錯的那一種本機驗收就會報錯（同一套 schema 建出同樣的名字），這裡不重算。
// 缺索引的補法：表在、只缺一般索引時，印出 schema 裡那一句 CREATE INDEX 單獨補——它可重複執行、只動這一個索引；
// 叫人重套整支 migration 的話，0014 這種檔尾有 ALTER 的會在 ALTER 報 duplicate column，前面的 CREATE INDEX 會不會跟著回滾沒有驗過。
// 主鍵／UNIQUE 的自動索引沒有 CREATE INDEX 可補（重套也不會：CREATE TABLE IF NOT EXISTS 不動既有的表），只能重建整張表——印出來叫人先停手。
// 整張表都不在的，照舊重套建表那一支（表與索引一起建；這時單獨的 CREATE INDEX 反而會因為沒有表而報錯）。
// 另比 CHECK 允許值（2026-12-08 起）：schema 裡每一欄 `CHECK (<欄> IN (…))` 的允許值，正式庫建表語句裡同一欄要一個不少。
// 起因是 0030 的 pass_redeems.state 在原檔加了 granting：已經套過舊版的庫不會跟著變（CREATE TABLE IF NOT EXISTS 不動既有的表），
// 程式寫 granting 那一句就 CHECK constraint failed（扣了點卡住、退不回來）。重套補不回來，只能重建整張表——印出來叫人先停手。
//
// 用法：node scripts/verify_remote_schema.mjs            # 查正式庫（要 wrangler 已登入）
//       node scripts/verify_remote_schema.mjs --ddl <檔>  # 讀存下來的 `d1 execute --json` 輸出（離線、給突變測試用）
// exit 0＝全對；1＝正式庫缺東西（訊息列出缺什麼、要套哪一支）；2＝查不到正式庫（驗不了，不准當成通過）。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ddlArg = args.includes('--ddl') ? args[args.indexOf('--ddl') + 1] : null;
const stripComments = sql => sql.replace(/--[^\n]*/g, '');

// CREATE TABLE 的欄位：括號配對取整段定義，在最外層逗號切開，排除表層約束。
function createdTables(sql) {
  const out = [];
  const re = /CREATE TABLE(?:\s+IF NOT EXISTS)?\s+(\w+)\s*\(/gi;
  let m;
  while ((m = re.exec(sql))) {
    let depth = 1, i = re.lastIndex, part = '', parts = [];
    for (; i < sql.length && depth > 0; i++) {
      const ch = sql[i];
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (depth === 0) break;
      if (ch === ',' && depth === 1) { parts.push(part); part = ''; } else part += ch;
    }
    parts.push(part);
    const cols = parts.map(p => p.trim()).filter(p => p && !/^(PRIMARY|UNIQUE|FOREIGN|CHECK|CONSTRAINT)\b/i.test(p))
      .map(p => p.split(/\s+/)[0].replace(/["`[\]]/g, ''));
    out.push({ table: m[1], cols, checks: parts.map(checkIn).filter(Boolean) });
    re.lastIndex = i;
  }
  return out;
}

// 一段欄位定義（或表層約束）裡的 `CHECK (<欄> IN (…))`：{ col, values }（值照原文，雙引號換成單引號）；沒有回 null。
function checkIn(def) {
  const m = /CHECK\s*\(\s*["`[]?(\w+)["`\]]?\s+IN\s*\(([^()]*)\)\s*\)/i.exec(def);
  return m ? { col: m[1], values: m[2].split(',').map(v => v.trim().replace(/^"(.*)"$/, "'$1'")).filter(Boolean) } : null;
}

function expected() {
  const dir = path.join(root, 'schema');
  const files = fs.readdirSync(dir).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort();
  const need = [], checks = [];   // need: {file, table, col|null}；checks: {file, table, col, values}
  for (const f of files) {
    const sql = stripComments(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const t of createdTables(sql)) {
      need.push({ file: f, table: t.table, col: null });
      for (const c of t.cols) need.push({ file: f, table: t.table, col: c });
      for (const c of t.checks) checks.push({ file: f, table: t.table, ...c });
    }
    for (const [, table, col] of sql.matchAll(/ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)/gi)) need.push({ file: f, table, col });
  }
  return { files, need, checks };
}

// worker.js 用 INDEXED BY 指名的索引（整行註解裡提到的不算），各自在哪一支 migration、建在哪張表上。
function indexedByNeeds() {
  const code = fs.readFileSync(path.join(root, 'worker.js'), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  const names = [...new Set([...code.matchAll(/INDEXED BY\s+(\w+)/g)].map(m => m[1]))];
  const declared = {}, tableFile = {};
  const dir = path.join(root, 'schema');
  for (const f of fs.readdirSync(dir).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    const sql = stripComments(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const [stmt, name, table] of sql.matchAll(/CREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+IF NOT EXISTS)?\s+(\w+)\s+ON\s+(\w+)[^;]*;/gi))
      declared[name] = { table, file: f, stmt: stmt.replace(/\s+/g, ' ') };
    for (const t of createdTables(sql)) if (!(t.table in tableFile)) tableFile[t.table] = f;
  }
  for (const index of names) {
    const auto = /^sqlite_autoindex_(\w+)_\d+$/.exec(index);
    if (auto && !declared[index] && tableFile[auto[1]]) declared[index] = { table: auto[1], file: tableFile[auto[1]] };
  }
  return names.map(index => ({ index, table: declared[index] ? declared[index].table : null, file: declared[index] ? declared[index].file : null,
    stmt: declared[index] ? declared[index].stmt || null : null }));
}

const hasCol = (ddlSql, col) => new RegExp(`(^|[\\s(,"\`\\[])${col}([\\s,)"\`\\]]|$)`).test(ddlSql);
function missing(need, ddl) {
  return need.filter(n => !(n.table in ddl) || (n.col && !hasCol(ddl[n.table], n.col)));
}
// CHECK 允許值：表在正式庫（表不在已經算在 missing 裡）、但同一欄的 CHECK IN 少了值（或沒有 CHECK）。回 [{…need, lack:[少的值]}]。
function missingChecks(checks, ddl) {
  const out = [];
  for (const n of checks) {
    if (!(n.table in ddl)) continue;
    const prod = createdTables(ddl[n.table]).flatMap(t => t.checks).find(c => c.col === n.col);
    const lack = n.values.filter(v => !(prod && prod.values.includes(v)));
    if (lack.length) out.push({ ...n, lack });
  }
  return out;
}
// idx：正式庫的 索引名→所在的表。schema 沒宣告（table＝null）也算缺：程式指名了一個誰都不會建的索引。
const missingIdx = (needs, idx) => needs.filter(n => !n.table || idx[n.index] !== n.table);

function parseD1Json(text) {
  const start = text.search(/^\s*[[{]/m);
  if (start < 0) return { error: '輸出裡找不到 JSON' };
  let data;
  try { data = JSON.parse(text.slice(start)); } catch (e) { return { error: `JSON 解析失敗：${e.message}` }; }
  if (!Array.isArray(data) || !data[0]?.results) return { error: `查詢失敗：${JSON.stringify(data).slice(0, 300)}` };
  const ddl = {}, idx = {};
  for (const r of data[0].results) {
    if (!r.name) continue;
    if (r.type === 'index') idx[r.name] = r.tbl_name;           // 舊的存檔沒有 type 欄：一律當表，行為同舊版
    else ddl[r.name] = stripComments(r.sql || '');
  }
  return { ddl, idx };
}

const { files, need, checks } = expected();
const ixNeeds = indexedByNeeds();

// 正向對照：同一套比對邏輯，餵「每張表都空白」的假 DDL，必須判出全部都缺。
// 這道沒過代表比對函式本身失明（恆綠），那時任何「正式庫全對」都是零資訊。
const blank = Object.fromEntries([...new Set(need.map(n => n.table))].map(t => [t, 'CREATE TABLE ' + t + ' ()']));
const control = missing(need.filter(n => n.col), blank).length;
if (control !== need.filter(n => n.col).length || need.filter(n => n.col).length === 0) {
  console.error(`❌ 正向對照失敗：空白 DDL 只判出 ${control}/${need.filter(n => n.col).length} 欄缺漏，比對邏輯失明`);
  process.exit(2);
}
// CHECK 的正向對照：每張表都在、但建表語句裡一個 CHECK 都沒有，必須判出每一欄都缺。
const ckControl = missingChecks(checks, blank).length;
if (ckControl !== checks.length || checks.length === 0) {
  console.error(`❌ CHECK 正向對照失敗：沒有 CHECK 的 DDL 只判出 ${ckControl}/${checks.length} 欄缺漏，比對邏輯失明`);
  process.exit(2);
}
// 索引的正向對照：同一套比對邏輯，餵「一個索引都沒有」，必須判出每一個 INDEXED BY 都缺。
const ixControl = missingIdx(ixNeeds, {}).length;
if (ixControl !== ixNeeds.length) {
  console.error(`❌ 索引正向對照失敗：空的索引表只判出 ${ixControl}/${ixNeeds.length} 個缺漏，比對邏輯失明`);
  process.exit(2);
}

let raw;
if (ddlArg) raw = fs.readFileSync(ddlArg, 'utf8');
else {
  const wrangler = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  // 沒有 wrangler 時 node 只印 MODULE_NOT_FOUND，下面那句「查不到正式庫」會讓人以為要對正式庫補 migration。
  if (!fs.existsSync(wrangler)) {
    console.error(`❌ 找不到 wrangler（${wrangler}）：這棵樹沒有 node_modules，不是正式庫的問題——先 ln -sn <主 repo>/node_modules 接上再跑`);
    process.exit(2);
  }
  const r = spawnSync('arch', ['-arm64', 'node', wrangler, 'd1', 'execute', 'DELAY_DB', '--remote', '--json',
    '--command', "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE type IN ('table','index')"], { cwd: root, encoding: 'utf8' });
  raw = r.stdout || '';
  if (r.status !== 0 && !raw.trim()) {
    console.error(`❌ 查不到正式庫（wrangler exit ${r.status}）：${(r.stderr || '').trim().split('\n').slice(-3).join(' / ')}`);
    process.exit(2);
  }
}
const parsed = parseD1Json(raw);
if (parsed.error) { console.error(`❌ 查不到正式庫：${parsed.error}`); process.exit(2); }

const gaps = missing(need, parsed.ddl);
const ixGaps = missingIdx(ixNeeds, parsed.idx);
const ckGaps = missingChecks(checks, parsed.ddl);
if (gaps.length || ixGaps.length || ckGaps.length) {
  console.error(`❌ 正式庫缺 ${gaps.length + ixGaps.length + ckGaps.length} 項 schema（程式碼會讀寫它們，缺了就是靜默失敗；INDEXED BY 指名的索引缺了那一句直接報錯；CHECK 少了允許值，寫那個值的那一句直接報錯）：`);
  for (const g of gaps) console.error(`   - ${g.col ? `${g.table}.${g.col}` : `整張表 ${g.table}`}（${g.file}）`);
  for (const g of ckGaps) console.error(`   - ${g.table}.${g.col} 的 CHECK 允許值少了 ${g.lack.join('、')}（${g.file}）`);
  for (const g of ixGaps) console.error(g.table
    ? `   - 索引 ${g.index}（ON ${g.table}；正式庫${parsed.idx[g.index] ? `建在 ${parsed.idx[g.index]} 上` : '沒有'}；${g.file}）`
    : `   - 索引 ${g.index}：worker.js 用 INDEXED BY 指名了它，但 schema/*.sql 沒有 CREATE INDEX 宣告（程式錯，不是正式庫的問題）`);
  const tableGone = new Set(gaps.filter(g => !g.col).map(g => g.table));
  const ixFix = ixGaps.filter(g => g.table && !tableGone.has(g.table));
  const ixCmds = ixFix.filter(g => g.stmt && !parsed.idx[g.index]);          // 表在、索引不在：單獨那一句
  const ixWrong = ixFix.filter(g => parsed.idx[g.index]);                    // 同名索引建在別張表上
  const ixRebuild = ixFix.filter(g => !g.stmt && !parsed.idx[g.index]);     // 主鍵／UNIQUE 的自動索引不在
  const toApply = [...new Set([...gaps, ...ixGaps.filter(g => g.table && tableGone.has(g.table))].map(g => g.file).filter(Boolean))];
  if (toApply.length || ixCmds.length) console.error('   補套（正式庫寫入，須先確認）：');
  for (const f of toApply) console.error(`   arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/${f}`);
  for (const g of ixCmds) console.error(`   arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --command "${g.stmt}"`);
  for (const g of ixWrong) console.error(`   ⚠️ 正式庫的 ${g.index} 建在 ${parsed.idx[g.index]} 上（應在 ${g.table}）：先查是哪一支 migration 建的，不要直接 DROP，先停手找使用者`);
  for (const g of ixRebuild) console.error(`   ⚠️ ${g.index} 是 ${g.table} 的主鍵／UNIQUE 自動索引：CREATE INDEX 補不回來，重套 ${g.file} 也不會（CREATE TABLE IF NOT EXISTS 不動既有的表）——` +
    `要照 ${g.file} 重建整張表並搬資料，先停手找使用者`);
  for (const g of ckGaps) console.error(`   ⚠️ ${g.table}.${g.col} 的 CHECK 是舊版：重套 ${g.file} 補不回來（CREATE TABLE IF NOT EXISTS 不動既有的表）——` +
    `表裡還沒有資料的話 DROP TABLE ${g.table} 後重套 ${g.file}；有資料要照新定義重建整張表並搬資料。都是正式庫寫入，先停手找使用者`);
  process.exit(1);
}
const tables = new Set(need.map(n => n.table)).size;
console.log(`正式庫 schema ✓ ${files.length} 支 migration、${tables} 張表、${need.filter(n => n.col).length} 欄全在（正向對照 ${control} 欄判缺 ✓）；` +
  `INDEXED BY 指名的索引 ${ixNeeds.length} 個都在（${ixNeeds.map(n => n.index).join('、') || '無'}；正向對照 ${ixControl} 個判缺 ✓）；` +
  `CHECK 允許值 ${checks.length} 欄都對（${checks.map(c => `${c.table}.${c.col}`).join('、')}；正向對照 ${ckControl} 欄判缺 ✓）`);
