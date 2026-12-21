// 統一結算頁（瑞爸 2026-12-20）：經文雨、九宮格、字卡遊戲共用的小算式。

// 排行榜名次：在榜上（伺服器只回前 50 名）找自己的名字，回傳 1 起算的名次；
// 沒名字、榜還沒載好或不在榜上回傳 0（按鈕就不寫名次）。
export function rankOf(list, name) {
  const me = String(name || '').trim();
  if (!me || !Array.isArray(list)) return 0;
  const i = list.findIndex((e) => e && e.name === me);
  return i < 0 ? 0 : i + 1;
}

// 經文雨／九宮格的加成倍數（難度、干擾字），給結算頁的「加成 ×1.5」小標籤：
// 總分 ÷（基礎分＋時間加成），取到小數一位；沒有加成（或算不出來）回傳 0。
export function scoreMultiplier(total, base, bonus = 0) {
  const raw = Number(base) + Number(bonus);
  if (!(raw > 0) || !(total > 0)) return 0;
  const m = Math.round((total / raw) * 10) / 10;
  return m > 1 ? m : 0;
}

// 經文雨這一類遊戲的模式名稱（結算頁標題、排行榜標籤）：mode 是 playMode 或排行榜上記的模式字串
// （square_solo-dx2-f3、rain、mask_solo-m2、voice_solo…）。
export function verseModeName(mode, t) {
  const m = String(mode || '');
  if (m.startsWith('square')) return t('九宮格', 'Square');
  if (m.startsWith('mask')) return t('遮字背誦', 'Mask');
  if (m.startsWith('voice') || m.startsWith('blind')) return t('語音模式', 'Voice Mode');
  return t('經文雨', 'Verse Rain');
}

// 「再玩一次」按鈕寫出下一局的目標（瑞爸 2026-12-20）：由上往下，符合哪一條就用哪一條。
//   失敗 → 再試一次；從挑戰連結來、還沒超越 → 再戰 小明；再全對一局就升級 → 再一局升困難；
//   剛破紀錄 → 挑戰更高分；有最高分 → 挑戰最高分 4200；都沒有 → 再玩一次。
// levelUpTo：再一局就升到的程度名稱（字卡遊戲），沒有就給 ''。
export function replayLabel(t, { failed = false, challenger = '', levelUpTo = '', record = false, best = 0 } = {}) {
  if (failed) return t('再試一次', 'Try again');
  if (challenger) return t('再戰 {name}', 'Rematch {name}').replace('{name}', challenger);
  if (levelUpTo) return t('再一局升{lv}', 'One more for {lv}').replace('{lv}', levelUpTo);
  if (record) return t('挑戰更高分', 'Go for a higher score');
  if (best > 0) return t('挑戰最高分 {n}', 'Beat your best {n}').replace('{n}', best);
  return t('再玩一次', 'Play Again');
}
