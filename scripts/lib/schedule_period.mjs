// 定期班表換新表的日子（目前只有阿里山林鐵用）：班表檔頂層的 trains 是檔案產出當下的現行表，
// periods 是其他日期區間的整份班表 [{ from?, until?, date, source_notes, types, trains }]，兩端含當日（YYYY-MM-DD，台北）。
// 列車自己的 from＝那一班比整份表晚幾天開行。舊版 App 不認得 periods，照讀頂層的 trains。
// periods 這個鍵要一直留著（沒有別的區間就放空陣列）：App 的資料更新會拒收比打包版少頂層鍵的檔。
// index.html 的 schedulePeriodOn 是同一支的內嵌版，scripts/verify_afr_periods.mjs 比對兩份。
export function schedulePeriodOn(data, day) {
  const p = (data && Array.isArray(data.periods) ? data.periods : []).find(x => (!x.from || x.from <= day) && (!x.until || day <= x.until));
  const s = p ? { ...data, ...p } : data, late = t => t && t.from > day;
  return s && Array.isArray(s.trains) && s.trains.some(late) ? { ...s, trains: s.trains.filter(t => !late(t)) } : s;
}
