// 分享連結帶上聲音（瑞爸 2026-11-27）：在經文組或每週妥拉選好某人的錄音（例如 Wei、
// Melody）後按分享，對方點開就聽同一個聲音，不會掉回電腦語音。
//
// 播放器每換一節就回報「現在聽的是誰」（currentTargetVoice），App 依經文組記下來；
// 經文組頁、妥拉頁的分享按鈕再用 voiceShareParams() 把它放進連結：
//   vo = 錄音者（16 碼 hex 的 ownerId），vv = 那一段錄音的 voiceId（不公開的錄音
//   要靠它才聽得到）。收連結那一端已經會處理 vo / vv（App.jsx 的 listenSet）。

const OWNER_RE = /^[a-f0-9]{16}$/;
const VOICE_RE = /^v_[A-Za-z0-9]{6,20}$/;

// 記下 setId 最後聽到的聲音；電腦語音或不明的就清掉。回傳新的物件（沒變就回傳原本的）。
export function rememberSetVoice(store, setId, voice) {
  const cur = store || {};
  if (!setId) return cur;
  const ownerId = String(voice?.ownerId || '');
  if (!OWNER_RE.test(ownerId)) {
    if (!(setId in cur)) return cur;
    const next = { ...cur };
    delete next[setId];
    return next;
  }
  const voiceId = voice?.personal && VOICE_RE.test(String(voice?.voiceId || '')) ? voice.voiceId : null;
  const prev = cur[setId];
  if (prev && prev.ownerId === ownerId && (prev.voiceId || null) === voiceId) return cur;
  return { ...cur, [setId]: { ownerId, voiceId } };
}

// 連結參數 { vo, vv }；沒有記下的聲音就是 {}。
export function voiceShareParams(voice) {
  const ownerId = String(voice?.ownerId || '');
  if (!OWNER_RE.test(ownerId)) return {};
  const voiceId = String(voice?.voiceId || '');
  return VOICE_RE.test(voiceId) ? { vo: ownerId, vv: voiceId } : { vo: ownerId };
}
