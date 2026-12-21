// 「回報問題／許願」視窗的送出內容（後端見 api/_lib/feedback.js）。

export const FEEDBACK_MAX_SHOTS = 3;
export const FEEDBACK_MIN_TEXT = 5;
export const FEEDBACK_MAX_TEXT = 2000;
const DEVICE_KEY = 'verseRain_feedbackDevice';

// 每台裝置一個隨機 id（只用來算每天的次數，不含任何個人資料）。
export function feedbackDeviceId(storage = globalThis.localStorage, rnd = Math.random) {
  try {
    const old = storage?.getItem(DEVICE_KEY);
    if (old && /^[A-Za-z0-9_-]{8,64}$/.test(old)) return old;
    const id = `dev_${Date.now().toString(36)}${rnd().toString(36).slice(2, 10)}`;
    storage?.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return '';
  }
}

export function buildFeedbackPayload({ kind, text, contact, shots = [], meta = {} }) {
  // meta：appVersion、目前畫面、裝置等（由視窗帶入）。
  return {
    action: 'submit',
    kind: kind === 'wish' ? 'wish' : 'bug',
    text: String(text || '').trim(),
    contact: String(contact || '').trim(),
    shots: shots.slice(0, FEEDBACK_MAX_SHOTS),
    meta: { ...meta },
  };
}

// 後端錯誤碼 → 給使用者看的話。
export function feedbackErrorText(code, t) {
  switch (code) {
    case 'rate_limited': return t('今天送出的回報已經很多了，請明天再試，或改用 email 告訴我們。', 'You have sent a lot today — please try again tomorrow, or email us.');
    case 'text_too_short': return t('請多寫幾個字，說明發生了什麼。', 'Please write a few more words about what happened.');
    case 'text_too_long': return t('文字太長了，請精簡一點。', 'That is too long — please shorten it.');
    case 'shot_too_large':
    case 'shot_invalid':
    case 'too_many_shots': return t('截圖有問題，請換一張或拿掉再試。', 'There is a problem with a screenshot — try another one or remove it.');
    default: return t('送出失敗，請稍後再試。', 'Could not send — please try again later.');
  }
}
