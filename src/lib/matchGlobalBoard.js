// 「一起玩」頁的全站字卡排行榜：每一種語言配對一份榜（瑞爸 2026-12-03 裁示）。
// 這裡只放純資料的規則；讀資料在 src/lib/matchBoardApi.js（fetchMatchGlobal），
// 畫面在 src/pages/MatchGlobalBoard.jsx。

// 切換鈕的順序：中文當基準的先（中↔英、中↔希），再來希伯來文當基準，其他照字母。
// 希臘文（2026-12-13）排在中英希後面。
export const PAIR_ORDER = ['zh-en', 'zh-he', 'he-en', 'he-zh', 'en-zh', 'en-he', 'zh-el', 'el-zh', 'el-en', 'en-el', 'el-he', 'he-el'];

const PAIR_RE = /^[a-z]{2,8}-[a-z]{2,8}$/;

// 把伺服器給的配對代碼排好、去雜訊：認識的照 PAIR_ORDER，不認識的排後面照字母。
export function sortPairs(list) {
  const clean = [...new Set((Array.isArray(list) ? list : []).filter((p) => typeof p === 'string' && PAIR_RE.test(p)))];
  const rank = (p) => {
    const i = PAIR_ORDER.indexOf(p);
    return i === -1 ? PAIR_ORDER.length : i;
  };
  return clean.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

// 選中的配對不在清單裡（剛好被清掉、或還沒載入）→ 用清單的第一個；清單空的 → null。
export function pickPair(selected, pairs) {
  const list = sortPairs(pairs);
  if (selected && list.includes(selected)) return selected;
  return list[0] || null;
}

// 一頁 10 位，跟上面的個人累積點數排行榜一樣。
export const PAGE_SIZE = 10;
export function pageOf(rows, page) {
  const all = Array.isArray(rows) ? rows : [];
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const p = Math.min(pages, Math.max(1, Number(page) || 1));
  return { rows: all.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE), page: p, pages };
}
