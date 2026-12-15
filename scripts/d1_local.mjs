// D1 形狀的 node:sqlite 轉接器——懸賞後端所有離線測試的底座。
//
// 為什麼不是 wrangler dev / miniflare：這台機器的 node_modules/workerd 裝成了別的平台的二進位，
// `wrangler d1 execute --local` 與 `wrangler dev` 都直接爆掉（見計畫 B 的〈這個環境的兩個已知事實〉）。
// node:sqlite 是 Node 22+ 內建，零依賴、真的跑 SQL，實測支援 WITHOUT ROWID、ON CONFLICT upsert、
// 視窗函式——本 repo 用到的 D1 特性都涵蓋。
//
// 只實作 worker.js 真正用到的 D1 表面：prepare().bind().all()/first()/run()、batch()、exec()。
// 沒用到的（dump、withSession）刻意不實作：假裝支援反而會讓測試在錯誤的地方通過。
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));       // CJS/tsx 環境不用 import.meta.dirname
const SCHEMA_DIR = join(HERE, '..', 'schema');

// D1 只吃固定的型別對照表：null／Number／String／Boolean／ArrayBuffer，undefined 不在其中。
// boolean→0/1 是 D1 文件明列的既定行為，這裡照做，node:sqlite 收到 boolean 會直接丟例外所以必須轉。
// undefined 則刻意比照 D1 的嚴格：拋錯，不要靜默轉成 null——「忘記給值」這種呼叫端 bug 若被吞成
// null，會在本機全綠、只在正式站才炸（真 D1 對 undefined 丟 D1_TYPE_ERROR）。
// 誠實揭露：這台機器的 wrangler/workerd 壞掉（見檔頭），「D1 真的對 undefined 丟 D1_TYPE_ERROR」
// 這件事本身沒有在本機被獨立驗證過，是採信 Cloudflare D1 型別對照表文件的推論，不是實測結果；
// 選擇拋錯而不是靜默轉換，是因為兩種可能後果不對稱——比真 D1 嚴格的代價是本機提早報錯，
// 比真 D1 寬鬆的代價是本機全綠、正式站才炸，前者便宜很多。
function coerce(v) {
  if (v === undefined) {
    throw new TypeError('d1_local: bind() 收到 undefined——D1 沒有這個型別，呼叫端請顯式傳 null');
  }
  if (v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

class D1Stmt {
  constructor(db, sql, params) { this._db = db; this._sql = sql; this._p = params || []; }
  bind(...p) { return new D1Stmt(this._db, this._sql, p.map(coerce)); }
  async all() { return { success: true, results: this._db.prepare(this._sql).all(...this._p) }; }
  async first(col) {
    const row = this._db.prepare(this._sql).get(...this._p);
    if (row === undefined || row === null) return null;    // D1 查無列回 null，不是 undefined
    return col === undefined ? row : (row[col] === undefined ? null : row[col]);
  }
  async run() {
    const r = this._db.prepare(this._sql).run(...this._p);
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}

function wrap(db) {
  let batchQueue = Promise.resolve();   // 見下面 batch() 的說明：交易之間必須排隊，不可交錯
  return {
    prepare: sql => new D1Stmt(db, sql, []),
    // D1 的 batch 是單一交易；照做，否則「寫一半失敗」的行為會與正式環境不同。
    //
    // 🔴 序列化不是裝飾（2026-07-29 補）：`for (…) await s.run()` 的每個 await 都會把控制權交回
    // microtask queue，所以兩個同時進行中的 batch() 會交錯 → 第二個 BEGIN 撞上第一個未結束的交易
    // （SQLite 直接丟「cannot start a transaction within a transaction」）。真 D1／SQLite 是單寫者、
    // 交易之間互相排隊，沒有這種交錯。用一條 promise 鏈把 batch() 排成隊列，替身才對得上真實行為
    // ——也才測得出「兩個併發請求交錯時會不會重複計點」這種只在交錯下現形的缺陷。
    batch(stmts) {
      const run = async () => {
        db.exec('BEGIN');
        try {
          const out = [];
          // 真 D1 的 batch 每一句回一個 D1Result：讀取句（SELECT／WITH 開頭）帶 results；寫入句照 run() 的形狀（meta.changes）。
          // 以前一律 run()，讀取句拿不到列（2026-12-10 判定把逐站誤點讀數跟前次線組併成一個 batch 才用到，見 bountyVerifyTrain）。
          for (const s of stmts) out.push(/^\s*(SELECT|WITH)\b/i.test(s._sql) ? { ...(await s.all()), meta: { changes: 0, last_row_id: 0 } } : await s.run());
          db.exec('COMMIT');
          return out;
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      };
      const next = batchQueue.then(run, run);      // 前一筆失敗也要接著跑，不然整個佇列被一次錯誤卡死
      batchQueue = next.then(() => {}, () => {});  // 佇列本身永遠 resolve，錯誤只交給呼叫端那一份
      return next;
    },
    async exec(sql) { db.exec(sql); return { count: 0, duration: 0 }; },
  };
}

// 依檔名排序套用 schema/*.sql。排序是刻意的：0001 先於 0002，日後新增 0003 自動接在後面。
export function applySchemaFiles(db) {
  for (const f of readdirSync(SCHEMA_DIR).filter(n => n.endsWith('.sql')).sort()) {
    try {
      db.exec(readFileSync(join(SCHEMA_DIR, f), 'utf8'));
    } catch (e) {
      // SQLite 沒有 ADD COLUMN IF NOT EXISTS(0004 的註解自己就寫了這件事)。0003 後來
      // 就地補上 fail_streak/last_obs_idx/last_notice 三欄 ⇒ 全新庫依序套到 0004/0005/0006
      // 一定撞「duplicate column name」,整套 openTestDb 驗收就此開不了庫。那是「這一欄
      // 已經在了」的正常結果,不是 schema 壞掉;只吞這一種訊息,其餘照拋(真寫錯 SQL 不掩蓋)。
      if (!/duplicate column name/i.test(String((e && e.message) || e))) throw e;
    }
  }
}

// extraSql：測試想額外塞的種子資料。回傳 db（原生，測試自己查用）與 DELAY_DB（D1 形狀，塞進 env 用）。
export function openTestDb(extraSql) {
  const db = new DatabaseSync(':memory:');
  applySchemaFiles(db);
  if (extraSql) db.exec(extraSql);
  return { db, DELAY_DB: wrap(db) };
}
