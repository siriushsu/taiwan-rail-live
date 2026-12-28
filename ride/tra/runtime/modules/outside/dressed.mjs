// 裝在 globalThis.train136 上的車身產生器：先做跟本車同一份的新車身（near.mjs），沒有或做不出來就用原本的 old。
// 新的那一份有一百多 KB，等真的有車要畫才載。
const near = () => import('./near.mjs');
export const dressed = old => ({ dimensions: old.dimensions,
  parts: async spec => (await near()).partsOf(spec).catch(() => null),
  make: async spec => { try { const r = await (await near()).make(spec); if (r) return r; } catch (e) { console.warn('[鄰車] 新車身做不出來，改用原本的', e); } return old.make(spec); } });
