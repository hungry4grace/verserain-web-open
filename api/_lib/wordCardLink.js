// Link card (LINE / Facebook preview) for a shared Word Cards game — see
// api/word-card-link.js. The wording matches the app's own translations
// (src/i18nFillins.js), in the language the link was sent in.
import { cardBaseForVersion, WORD_LANGS } from '../../src/lib/passageWords.js';

export const STRINGS = {
  zh: { htmlLang: 'zh-Hant', game: "字卡遊戲", score: "我拿了 {n} 分，換你挑戰！", invite: "一起來玩字卡遊戲！", byScore: "{name} 拿了 {n} 分，換你挑戰！", byInvite: "{name} 邀你一起來玩字卡遊戲！" },
  en: { htmlLang: 'en', game: "Word Cards", score: "I scored {n} — your turn!", invite: "Come and play Word Cards!", byScore: "{name} scored {n} — your turn!", byInvite: "{name} invites you to play Word Cards!" },
  he: { htmlLang: 'he', game: "קלפי מילים", score: "צברתי {n} נקודות — עכשיו תורך!", invite: "בואו לשחק בקלפי מילים!", byScore: "{name} צבר/ה {n} נקודות — עכשיו תורך!", byInvite: "{name} מזמין/ה אותך לשחק בקלפי מילים!" },
  fa: { htmlLang: 'fa', game: "کارت‌های واژه", score: "من {n} امتیاز گرفتم — حالا نوبت توست!", invite: "بیا کارت‌های واژه بازی کنیم!", byScore: "{name} {n} امتیاز گرفت — حالا نوبت توست!", byInvite: "{name} تو را به بازی کارت‌های واژه دعوت می‌کند!" },
  ar: { htmlLang: 'ar', game: "بطاقات الكلمات", score: "أحرزتُ {n} نقطة — حان دورك!", invite: "تعال والعب بطاقات الكلمات!", byScore: "أحرز {name} {n} نقطة — حان دورك!", byInvite: "يدعوك {name} للعب بطاقات الكلمات!" },
  ja: { htmlLang: 'ja', game: "単語カード", score: "{n}点取りました。次はあなたの番！", invite: "一緒に単語カードで遊ぼう！", byScore: "{name} さんが {n} 点を取りました。次はあなたの番！", byInvite: "{name} さんが単語カードに誘っています！" },
  ko: { htmlLang: 'ko', game: "낱말 카드", score: "{n}점을 받았어요. 이제 당신 차례예요!", invite: "함께 낱말 카드를 해요!", byScore: "{name}님이 {n}점을 받았어요. 이제 당신 차례예요!", byInvite: "{name}님이 함께 낱말 카드를 하자고 해요!" },
  es: { htmlLang: 'es', game: "Tarjetas de palabras", score: "Conseguí {n} puntos. ¡Ahora te toca a ti!", invite: "¡Ven a jugar a Tarjetas de palabras!", byScore: "{name} consiguió {n} puntos. ¡Ahora te toca a ti!", byInvite: "¡{name} te invita a jugar a Tarjetas de palabras!" },
  tr: { htmlLang: 'tr', game: "Kelime Kartları", score: "{n} puan aldım — sıra sende!", invite: "Gel, Kelime Kartları oynayalım!", byScore: "{name} {n} puan aldı — sıra sende!", byInvite: "{name} seni Kelime Kartları oynamaya davet ediyor!" },
  de: { htmlLang: 'de', game: "Wortkarten", score: "Ich habe {n} Punkte – jetzt bist du dran!", invite: "Spiel mit bei Wortkarten!", byScore: "{name} hat {n} Punkte – jetzt bist du dran!", byInvite: "{name} lädt dich zu Wortkarten ein!" },
  my: { htmlLang: 'my', game: "စကားလုံးကတ်များ", score: "ကျွန်ုပ် {n} မှတ် ရခဲ့တယ်။ အခု သင့်အလှည့်!", invite: "စကားလုံးကတ် အတူကစားကြစို့!", byScore: "{name} {n} မှတ် ရခဲ့တယ်။ အခု သင့်အလှည့်!", byInvite: "{name} က စကားလုံးကတ် အတူကစားရန် ဖိတ်ခေါ်နေသည်!" },
  vi: { htmlLang: 'vi', game: "Thẻ từ", score: "Mình được {n} điểm — đến lượt bạn!", invite: "Cùng chơi Thẻ từ nhé!", byScore: "{name} được {n} điểm — đến lượt bạn!", byInvite: "{name} mời bạn cùng chơi Thẻ từ!" },
  id: { htmlLang: 'id', game: "Kartu Kata", score: "Saya dapat {n} poin — sekarang giliranmu!", invite: "Ayo main Kartu Kata!", byScore: "{name} dapat {n} poin — sekarang giliranmu!", byInvite: "{name} mengajakmu main Kartu Kata!" },
  ms: { htmlLang: 'ms', game: "Kad Perkataan", score: "Saya dapat {n} mata — giliran anda pula!", invite: "Jom main Kad Perkataan!", byScore: "{name} dapat {n} mata — giliran anda pula!", byInvite: "{name} mengajak anda bermain Kad Perkataan!" },
  cuvs: { htmlLang: 'zh-Hans', game: "字卡游戏", score: "我拿了 {n} 分，换你挑战！", invite: "一起来玩字卡游戏！", byScore: "{name} 拿了 {n} 分，换你挑战！", byInvite: "{name} 邀你一起来玩字卡游戏！" },
  pt: { htmlLang: 'pt', game: "Cartões de palavras", score: "Fiz {n} pontos — agora é a sua vez!", invite: "Venha jogar Cartões de palavras!", byScore: "{name} fez {n} pontos — agora é a sua vez!", byInvite: "{name} convida você para jogar Cartões de palavras!" },
  fr: { htmlLang: 'fr', game: "Cartes de mots", score: "J'ai obtenu {n} points — à toi de jouer !", invite: "Viens jouer aux Cartes de mots !", byScore: "{name} a obtenu {n} points — à toi de jouer !", byInvite: "{name} t'invite à jouer aux Cartes de mots !" },
  ru: { htmlLang: 'ru', game: "Карточки слов", score: "Мой результат: {n}. Теперь твоя очередь!", invite: "Давай играть в карточки слов!", byScore: "{name}: результат {n}. Теперь твоя очередь!", byInvite: "{name} зовёт тебя играть в карточки слов!" },
  hi: { htmlLang: 'hi', game: "शब्द कार्ड", score: "मुझे {n} अंक मिले — अब आपकी बारी!", invite: "आइए, शब्द कार्ड खेलें!", byScore: "{name} को {n} अंक मिले — अब आपकी बारी!", byInvite: "{name} आपको शब्द कार्ड खेलने के लिए बुला रहे हैं!" },
  km: { htmlLang: 'km', game: "កាតពាក្យ", score: "ខ្ញុំបាន {n} ពិន្ទុ — ដល់វេនអ្នកហើយ!", invite: "មកលេងកាតពាក្យជាមួយគ្នា!", byScore: "{name} បាន {n} ពិន្ទុ — ដល់វេនអ្នកហើយ!", byInvite: "{name} អញ្ជើញអ្នកមកលេងកាតពាក្យ!" },
};
const RTL = ['he', 'ar', 'fa'];

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Query → checked values. Anything unknown is dropped; the link still opens.
export function readWordCardQuery(q = {}) {
  const set = String(q.set || '');
  const version = String(q.version || '');
  const lang = String(q.lang || '');
  return {
    set: /^[^\s/?#&]{1,120}$/.test(set) ? set : '',
    pair: WORD_LANGS.includes(String(q.pair || '')) ? String(q.pair) : '',
    version: cardBaseForVersion(version) ? version : '',
    score: /^[1-9]\d{0,4}$/.test(String(q.score || '')) ? Number(q.score) : 0,
    lang: Object.hasOwn(STRINGS, lang) ? lang : '',
    ref: /^[A-HJ-NP-Za-km-z2-9]{10}$/.test(String(q.ref || '')) ? String(q.ref) : '',
  };
}

export function wordCardAppUrl(link, origin) {
  const dest = new URL(`${origin}/`);
  if (link.set) dest.searchParams.set('cards', link.set);
  for (const k of ['pair', 'version', 'lang', 'ref']) if (link[k]) dest.searchParams.set(k, link[k]);
  return dest.toString();
}

// sender：分享的人的玩家名字（api/word-card-link.js 用 ref 從 player_mapping 查，不信網址上的名字）；
// 有名字就寫「大衛 拿了 4300 分」「大衛 邀你一起來玩」，查不到就用原本的「我拿了…」「一起來玩…」。
export function wordCardPreview(link, title = '', sender = '') {
  const L = STRINGS[link.lang || 'zh'];
  const name = (code) => {
    try { return new Intl.DisplayNames([L.htmlLang], { type: 'language' }).of(code); } catch { return code; }
  };
  const base = cardBaseForVersion(link.version);
  const pair = base && link.pair ? `${name(base)} ↔ ${name(link.pair)}` : '';
  const who = String(sender || '').trim().slice(0, 20);
  const line = link.score
    ? (who ? L.byScore.replace('{name}', who) : L.score).replace('{n}', String(link.score))
    : (who ? L.byInvite.replace('{name}', who) : L.invite);
  return {
    htmlLang: L.htmlLang,
    dir: RTL.includes(link.lang) ? 'rtl' : 'ltr',
    title: `🃏 ${L.game}${title ? ` · ${title}` : ''}`,
    desc: [pair, line].filter(Boolean).join('｜'),
  };
}

export function wordCardHtml({ preview, destUrl, pageUrl, image }) {
  const js = JSON.stringify(destUrl).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${esc(preview.htmlLang)}" dir="${preview.dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(preview.title)}</title>
<meta property="og:type" content="website" />
<meta property="og:site_name" content="VerseRain" />
<meta property="og:title" content="${esc(preview.title)}" />
<meta property="og:description" content="${esc(preview.desc)}" />
<meta property="og:image" content="${esc(image)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="${esc(pageUrl)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(preview.title)}" />
<meta name="twitter:description" content="${esc(preview.desc)}" />
<meta name="twitter:image" content="${esc(image)}" />
<meta http-equiv="refresh" content="0; url=${esc(destUrl)}" />
<script>location.replace(${js});</script>
<style>
  body{margin:0;background:#1e3a8a;color:#f8fafc;font-family:system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif;
       display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}
  a{color:#fbbf24;text-decoration:none}
</style>
</head>
<body>
  <a href="${esc(destUrl)}"><h1>${esc(preview.title)}</h1><p>${esc(preview.desc)}</p></a>
</body>
</html>`;
}
