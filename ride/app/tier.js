// App 開頁時說這支手機從哪一級畫質開始（tier）、上次是不是在前景被系統收掉（crashed）。quality.js 讀這個鍵；自己量過的還算數就不動，當掉過的從輕量開始。
// standard 是 App 沒有特別指定，由 quality.js 照晶片決定；以前記下來的（記三十天，量出來的只記七天）也清掉。
(() => {
  const key = 'trainmap-ride-quality-auto', q = new URLSearchParams(location.search);
  try {
    const old = JSON.parse(localStorage.getItem(key));
    const kept = old && Date.now() < old.until && !(old.level === 'standard' && old.until > Date.now() + 8 * 864e5);
    const level = q.get('crashed') === '1' ? 'light' : kept ? '' : q.get('tier');
    if (level === 'standard') localStorage.removeItem(key);
    else if (level) localStorage.setItem(key, JSON.stringify({ level, until: Date.now() + 30 * 864e5 }));
  } catch {}
})();
