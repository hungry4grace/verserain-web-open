// 介面語言跟著帳號（瑞爸 2026-12-21：iPhone App 是英文介面、網頁是中文，想要一致）。
// App（WebView）和瀏覽器各存各的 localStorage，所以把「介面語言」也存在帳號上：
// 在任何一台裝置改語言就寫上來，其他裝置登入或打開時讀回去（src/lib/useUiLangSync.js）。
// 帳號用 PartyKit /session-check 確認；資料放 Redis ui_prefs:<email> { uiLang, at }。
const LANG_RE = /^[a-z]{2,5}$/;
const key = (email) => `ui_prefs:${email}`;

async function account(input, sessionCheck) {
  const email = String(input?.email || '').trim().toLowerCase();
  const sessionKey = String(input?.sessionKey || '').trim();
  if (!email || !sessionKey) return { error: 'login_required' };
  let check;
  try { check = await sessionCheck({ email, sessionKey }); } catch { return { error: 'verify_unavailable' }; }
  if (!check || !check.valid) return { error: 'session_invalid' };
  return { email };
}

// → { uiLang, at }（沒存過是 { uiLang: '', at: 0 }）或 { error }
export async function readUiPrefs(redis, input, { sessionCheck }) {
  const a = await account(input, sessionCheck);
  if (a.error) return a;
  const v = await redis.hgetall(key(a.email));
  const uiLang = v && LANG_RE.test(String(v.uiLang || '')) ? String(v.uiLang) : '';
  return { uiLang, at: uiLang ? Math.max(0, Number(v.at) || 0) : 0 };
}

// input.uiLang：剛選的語言。時間用伺服器的（各裝置的時鐘不一定準）。→ { uiLang, at } 或 { error }
export async function saveUiPrefs(redis, input, { sessionCheck, now = Date.now() }) {
  const uiLang = String(input?.uiLang || '');
  if (!LANG_RE.test(uiLang)) return { error: 'bad_request' };
  const a = await account(input, sessionCheck);
  if (a.error) return a;
  await redis.hset(key(a.email), { uiLang, at: now });
  return { uiLang, at: now };
}
