// 字卡遊戲裡「外語牌」右下角那顆紅點（瑞爸 2026-12-07）：配對全部完成後，每一張希伯來文牌（或中文↔英文
// 遊戲裡的英文牌）都可以按紅點看這個詞的 Strong's 原文編號——不離開遊戲，直接跳一張卡片（src/game/StrongCard.jsx）
// 顯示 Strong's 字典那一筆：最上面是編號＋希伯來文單字，下面是原文詞形、詞性、發音、字源、釋義、KJV 譯法
// （資料是開放版權的 Strong's 字典，src/data/strongsLexicon.*.js；瑞爸選這個，不抓 BibleHub）。
// 卡片底下附 BibleHub 同一筆的網頁連結（想看完整頁面的人自己點）。
//
// 編號來自 src/data/bibleWords.strong.js（scripts/word-bank/strongs.mjs 從詞庫來源產生），
// 在 useBibleWords.js 載入詞庫時附在每個詞的 w.strong = { he, gr }。
//
// 規則：有希伯來文編號就用希伯來文那一筆；只有希臘文編號的詞（新約才有的詞：耶穌、基督、教會、信心…，
// 希伯來文牌面是 Delitzsch 的譯法，本來就沒有 Strong's 希伯來文編號）用希臘文那一筆（瑞爸 2026-12-07 拍板）；
// 兩個都沒有就不顯示紅點。

export const STRONG_HEBREW_URL = (n) => `https://biblehub.com/hebrew/${n}.htm`;
export const STRONG_GREEK_URL = (n) => `https://biblehub.com/greek/${n}.htm`;

// strong = { he?: number, gr?: number } | null | undefined → 網址，或 null（不顯示紅點）。
export function strongUrl(strong) {
  const ref = strongRef(strong);
  return ref ? ref.url : null;
}

// 這個詞要看哪一筆：{ lang: 'he' | 'gr', code: 'H' | 'G', n, id: 'H935', url }，或 null。
export function strongRef(strong) {
  const he = Number(strong?.he);
  if (Number.isInteger(he) && he > 0) return { lang: 'he', code: 'H', n: he, id: `H${he}`, url: STRONG_HEBREW_URL(he) };
  const gr = Number(strong?.gr);
  if (Number.isInteger(gr) && gr > 0) return { lang: 'gr', code: 'G', n: gr, id: `G${gr}`, url: STRONG_GREEK_URL(gr) };
  return null;
}

// 紅點上朗讀給讀屏／滑鼠移上去顯示的編號：「Strong's H1」「Strong's G2424」。
export function strongLabel(strong) {
  const ref = strongRef(strong);
  return ref ? `Strong's ${ref.id}` : '';
}

// 字源裡提到的別筆編號（「from H7592 (שָׁאַל)」「of Hebrew origin (H03091)」）：卡片上可以點。
// 回傳 [{ text }, { code, n, id, url, strong: { he|gr: n } }, …] 依出現順序；strong 給 StrongCard 切換到那一筆。
export function derivationRefs(text) {
  const out = [];
  const re = /\b([HG])(\d{1,5})\b/g; // 4 digits, or 5 with a leading zero in the Greek dictionary ("H03091")
  const s = String(text || '');
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    const code = m[1];
    const n = Number(m[2]);
    out.push({ code, n, id: `${code}${n}`, url: code === 'H' ? STRONG_HEBREW_URL(n) : STRONG_GREEK_URL(n), strong: code === 'H' ? { he: n } : { gr: n } });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}
