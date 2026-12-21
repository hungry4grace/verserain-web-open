// 經文雨／九宮格的挑戰連結（統一結算頁第二階段，瑞爸 2026-12-20）。和字卡的 /wc 同一套做法：
//   分享出去  /vc?set=<id>&mode=square|rain&level=0-3&version=cuv[&score=2674]&lang=…&ref=…&t=…
//             （api/verse-challenge-link.js：LINE 預覽卡寫「大衛 拿了 2674 分，換你挑戰！」）
//   App 裡    /?vchal=<id>&mode=…&level=…&version=…&lang=…&ref=…
// <id> 是那一節存成的小經文組（cards-<雜湊>，src/lib/wordCardShare.js 的 wordCardShareSet）。
// 對方打開：先登入，再直接進同一節、同一模式、同一難度。
import { STRINGS } from './wordCardLink.js';

// 遊戲名稱、難度、邀請句（和 App 的翻譯 src/i18nFillins.js 同一個說法）。
const VERSE_STRINGS = {
  zh: { rain: '經文雨', square: '九宮格', level: '難度 {n}', invite: '一起來背經文！', byInvite: '{name} 邀你一起來背經文！' },
  en: { rain: 'Verse Rain', square: 'Square', level: 'Difficulty {n}', invite: 'Come and learn Bible verses!', byInvite: '{name} invites you to learn Bible verses!' },
  he: { rain: 'גשם בכתובים', square: 'Jiugongge', level: 'קושי {n}', invite: 'בואו ללמוד פסוקים יחד!', byInvite: '{name} מזמין/ה אותך ללמוד פסוקים יחד!' },
  fa: { rain: 'باران کتاب مقدس', square: 'جیوگونگگه', level: 'سختی {n}', invite: 'بیایید با هم آیه حفظ کنیم!', byInvite: '{name} شما را دعوت می‌کند با هم آیه حفظ کنید!' },
  ar: { rain: 'مطر الآيات', square: 'شبكة 3×3', level: 'الصعوبة {n}', invite: 'تعال نحفظ الآيات معًا!', byInvite: '{name} يدعوك لنحفظ الآيات معًا!' },
  ja: { rain: '経典の雨', square: '九公閣', level: '難易度 {n}', invite: '一緒に聖句を覚えよう！', byInvite: '{name} さんが一緒に聖句を覚えようと誘っています！' },
  ko: { rain: '말씀비', square: '성경비', level: '난이도 {n}', invite: '함께 말씀을 외워요!', byInvite: '{name} 님이 함께 말씀을 외우자고 초대했어요!' },
  es: { rain: 'Lluvia de escrituras', square: 'Jiugongge', level: 'Dificultad {n}', invite: '¡Memoricemos versículos juntos!', byInvite: '¡{name} te invita a memorizar versículos juntos!' },
  tr: { rain: 'Kutsal yağmur', square: 'Jiugongge', level: 'Zorluk {n}', invite: 'Gel birlikte ayet ezberleyelim!', byInvite: '{name} seni birlikte ayet ezberlemeye davet ediyor!' },
  de: { rain: 'Schriftregen', square: 'Jiugongge', level: 'Schwierigkeit {n}', invite: 'Lass uns gemeinsam Bibelverse lernen!', byInvite: '{name} lädt dich ein, gemeinsam Bibelverse zu lernen!' },
  my: { rain: 'ကျမ်းချက်မိုး', square: 'Jiugongge', level: 'ခက်ခဲမှု {n}', invite: 'ကျမ်းချက်များကို အတူ အလွတ်ကျက်ကြစို့!', byInvite: '{name} က ကျမ်းချက်များကို အတူ အလွတ်ကျက်ရန် ဖိတ်ခေါ်နေပါသည်!' },
  vi: { rain: 'Mưa Kinh Thánh', square: 'Cửu Công Ca', level: 'Độ khó {n}', invite: 'Cùng học thuộc Kinh Thánh nhé!', byInvite: '{name} mời bạn cùng học thuộc Kinh Thánh!' },
  id: { rain: 'Hujan Ayat', square: '9 Kotak', level: 'Kesulitan {n}', invite: 'Ayo menghafal ayat bersama!', byInvite: '{name} mengajakmu menghafal ayat bersama!' },
  ms: { rain: 'VerseRain', square: 'Petak', level: 'Kesukaran {n}', invite: 'Mari menghafal ayat bersama!', byInvite: '{name} mengajak anda menghafal ayat bersama!' },
  cuvs: { rain: '经文雨', square: '九宫格', level: '难度 {n}', invite: '一起来背经文！', byInvite: '{name} 邀你一起来背经文！' },
  pt: { rain: 'Chuva de versículos', square: 'Grade 3x3', level: 'Dificuldade {n}', invite: 'Vamos memorizar versículos juntos!', byInvite: '{name} convida você para memorizar versículos juntos!' },
  fr: { rain: 'Pluie de versets', square: 'Grille 3×3', level: 'Difficulté {n}', invite: 'Mémorisons des versets ensemble !', byInvite: '{name} t’invite à mémoriser des versets ensemble !' },
  ru: { rain: 'Дождь стихов', square: 'Сетка 3×3', level: 'Сложность {n}', invite: 'Давайте вместе учить стихи!', byInvite: '{name} приглашает вас вместе учить стихи!' },
  hi: { rain: 'वचन वर्षा', square: '3×3 ग्रिड', level: 'कठिनाई {n}', invite: 'आइए साथ मिलकर वचन याद करें!', byInvite: '{name} आपको साथ मिलकर वचन याद करने के लिए बुला रहे हैं!' },
  km: { rain: 'ភ្លៀងខគម្ពីរ', square: 'ប្លុកតារាង', level: 'កម្រិតលំបាក {n}', invite: 'មកទន្ទេញខគម្ពីរជាមួយគ្នា!', byInvite: '{name} អញ្ជើញអ្នកមកទន្ទេញខគម្ពីរជាមួយគ្នា!' },
};
const RTL = ['he', 'ar', 'fa'];
export const VERSE_MODES = ['square', 'rain'];
const SET_RE = /^[^\s/?#&]{1,120}$/;
const VERSION_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/i;

// Query → checked values. Anything unknown is dropped; the link still opens.
export function readVerseChallengeQuery(q = {}) {
  const set = String(q.set || q.vchal || '');
  const mode = String(q.mode || '');
  const level = String(q.level || '');
  const version = String(q.version || '');
  const lang = String(q.lang || '');
  return {
    set: SET_RE.test(set) ? set : '',
    mode: VERSE_MODES.includes(mode) ? mode : '',
    level: /^[0-3]$/.test(level) ? Number(level) : 0,
    version: VERSION_RE.test(version) ? version : '',
    score: /^[1-9]\d{0,5}$/.test(String(q.score || '')) ? Number(q.score) : 0,
    lang: Object.hasOwn(VERSE_STRINGS, lang) ? lang : '',
    ref: /^[A-HJ-NP-Za-km-z2-9]{10}$/.test(String(q.ref || '')) ? String(q.ref) : '',
  };
}

// App 裡打開的網址（/?vchal=…）；「再戰一次」也用這個（不帶 score）。
export function verseChallengePath(link) {
  const p = new URLSearchParams();
  if (link.set) p.set('vchal', link.set);
  for (const k of ['mode', 'level', 'version', 'lang', 'ref']) if (link[k] || link[k] === 0) p.set(k, String(link[k]));
  return `/?${p.toString()}`;
}

// sender：分享的人的名字（用 ref 從 player_mapping 查，不信網址）；沒有名字就用「我拿了…」「一起來背經文！」。
export function verseChallengePreview(link, title = '', sender = '') {
  const lang = link.lang || 'zh';
  const W = STRINGS[lang] || STRINGS.zh;
  const V = VERSE_STRINGS[lang] || VERSE_STRINGS.zh;
  const game = V[link.mode] || V.rain;
  const who = String(sender || '').trim().slice(0, 20);
  const line = link.score
    ? (who ? W.byScore.replace('{name}', who) : W.score).replace('{n}', String(link.score))
    : (who ? V.byInvite.replace('{name}', who) : V.invite);
  const level = link.level > 0 ? V.level.replace('{n}', String(link.level)) : '';
  return {
    htmlLang: W.htmlLang,
    dir: RTL.includes(lang) ? 'rtl' : 'ltr',
    title: `🌧 ${game}${title ? ` · ${title}` : ''}`,
    desc: [level, line].filter(Boolean).join('｜'),
  };
}
