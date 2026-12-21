// 注音 / 拼音 annotation for Chinese text (創意華文 languages `cuv-bpmf`,
// `cuv-pinyin` and `cuvs-pinyin`). pinyin-pro (MIT) resolves readings — including most
// heteronyms from context — and is loaded lazily the first time an annotated
// language is active; until then text renders plain. Bopomofo is derived from
// the numbered pinyin syllable with the standard 37-symbol table below.
//
// Reading pipeline (see readingTokens):
//   1. Convert the text to simplified with opencc-js *for lookup only*.
//      pinyin-pro's word dictionary is simplified-centric; fed traditional
//      text it falls back to per-character defaults and mis-reads common
//      words (美麗 → "lí", 我們 → "mén", 喜歡 → "huān", 為 → "wéi", 亞 → "yā" …).
//      The simplified reading is mapped back 1:1 onto the original characters.
//   2. Undo the few trad→simp merges that lose a reading (髮/發 → 发, 隻/只 → 只,
//      乾/幹 → 干 …) — the traditional character only has one reading, so pin it.
//   3. For 注音 (Taiwan schooling) apply 教育部 readings where they differ from
//      the mainland standard pinyin-pro follows: no neutral tone in 喜歡 / 衣服 /
//      認識 …, 期 ㄑㄧˊ, 微 ㄨㄟˊ, 誰 ㄕㄟˊ, 垃圾 ㄌㄜˋ ㄙㄜˋ, 法國 ㄈㄚˋ, and 一 / 不
//      never neutralised. Pinyin modes keep the 漢語拼音 standard untouched.
//
// Tests: node --test src/lib/annotate.test.mjs
let mod = null;          // pinyin-pro module
let toSimplified = null; // opencc-js tw→cn converter (optional)
let loading = null;
const listeners = new Set();

// pinyin-pro mis-resolves a handful of extremely common function-word
// compounds by default — e.g. 什麼 comes back "shén mó" instead of "shén me",
// and 幾歲 comes back "jī suì" instead of "jǐ suì". These are frequent enough
// in children's textbook Chinese that getting them wrong actively teaches a
// mispronunciation, so they're registered as whole-word overrides (matched
// before pinyin-pro's own per-character heuristics) with probability 1 so
// they always win. Keys are listed in BOTH scripts because lookup runs on the
// simplified form when opencc-js is available and on the original otherwise.
// 幾乎 (jī hū) is deliberately left alone — 幾 there is a genuinely different,
// correct reading, not the same bug.
function registerHeteronymOverrides(m) {
  const HIGH = 1;
  const pairs = {
    '什麼': 'shén me', '甚麼': 'shén me', '怎麼': 'zěn me', '這麼': 'zhè me', '那麼': 'nà me', '多麼': 'duō me',
    '幾歲': 'jǐ suì', '幾點': 'jǐ diǎn', '幾天': 'jǐ tiān', '幾月': 'jǐ yuè', '幾號': 'jǐ hào', '幾次': 'jǐ cì', '幾年': 'jǐ nián', '幾個': 'jǐ ge',
    '什么': 'shén me', '怎么': 'zěn me', '这么': 'zhè me', '那么': 'nà me', '多么': 'duō me',
    '几岁': 'jǐ suì', '几点': 'jǐ diǎn', '几天': 'jǐ tiān', '几月': 'jǐ yuè', '几次': 'jǐ cì', '几号': 'jǐ hào', '几年': 'jǐ nián', '几个': 'jǐ ge',
    // 處理 came back "chù lǐ" inside 「親自處理許多事情」 (the 自處 bigram won).
    '處理': 'chǔ lǐ', '处理': 'chǔ lǐ',
  };
  const dict = {};
  for (const [k, v] of Object.entries(pairs)) dict[k] = [v, HIGH];
  m.addDict(dict, 'creativeChineseHeteronyms');
}

export function isAnnotatorReady() { return !!mod; }
export function loadAnnotator() {
  if (mod) return Promise.resolve(mod);
  if (!loading) {
    loading = Promise.all([
      import('pinyin-pro'),
      // The simplified converter is an accuracy upgrade, not a requirement —
      // if it fails to load we still annotate from the traditional text.
      import('opencc-js').then((occ) => occ.Converter({ from: 'tw', to: 'cn' })).catch(() => null),
    ]).then(([m, conv]) => {
      mod = m;
      toSimplified = typeof conv === 'function' ? conv : null;
      registerHeteronymOverrides(m);
      listeners.forEach((fn) => { try { fn(); } catch { /* noop */ } });
      return m;
    }).catch((e) => { loading = null; throw e; });
  }
  return loading;
}
export function onAnnotatorReady(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Test hook: run the pipeline with already-imported modules (node --test).
export function _setModulesForTest(m, conv) {
  mod = m;
  toSimplified = typeof conv === 'function' ? conv : null;
  if (m) registerHeteronymOverrides(m);
}

const INITIALS = { b: 'ㄅ', p: 'ㄆ', m: 'ㄇ', f: 'ㄈ', d: 'ㄉ', t: 'ㄊ', n: 'ㄋ', l: 'ㄌ', g: 'ㄍ', k: 'ㄎ', h: 'ㄏ', j: 'ㄐ', q: 'ㄑ', x: 'ㄒ', zh: 'ㄓ', ch: 'ㄔ', sh: 'ㄕ', r: 'ㄖ', z: 'ㄗ', c: 'ㄘ', s: 'ㄙ' };
const FINALS = {
  a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', ê: 'ㄝ', ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ', an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ', er: 'ㄦ', ong: 'ㄨㄥ',
  i: 'ㄧ', ia: 'ㄧㄚ', ie: 'ㄧㄝ', iai: 'ㄧㄞ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', iou: 'ㄧㄡ', ian: 'ㄧㄢ', in: 'ㄧㄣ', iang: 'ㄧㄤ', ing: 'ㄧㄥ', iong: 'ㄩㄥ',
  u: 'ㄨ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ', ui: 'ㄨㄟ', uei: 'ㄨㄟ', uan: 'ㄨㄢ', un: 'ㄨㄣ', uen: 'ㄨㄣ', uang: 'ㄨㄤ', ueng: 'ㄨㄥ',
  'ü': 'ㄩ', 'üe': 'ㄩㄝ', 'üan': 'ㄩㄢ', 'ün': 'ㄩㄣ',
};
const Y_MAP = { yi: 'i', ya: 'ia', ye: 'ie', yai: 'iai', yao: 'iao', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing', yong: 'iong', yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün' };
const W_MAP = { wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: 'ui', wan: 'uan', wen: 'un', wang: 'uang', weng: 'ueng' };
const TONES = ['', '', 'ˊ', 'ˇ', 'ˋ'];

// "chuang2" → "ㄔㄨㄤˊ"; "de0" → "˙ㄉㄜ"; returns '' for anything unparseable.
export function pinyinNumToZhuyin(syl) {
  const m = String(syl || '').toLowerCase().replace(/v/g, 'ü').match(/^([a-zü]+)([0-5])?$/);
  if (!m) return '';
  let body = m[1];
  const tone = Number(m[2] ?? 0);
  let initial = '';
  for (const cand of ['zh', 'ch', 'sh']) if (body.startsWith(cand)) { initial = cand; break; }
  if (!initial && INITIALS[body[0]] && body.length > 1) initial = body[0];
  let fin = body.slice(initial.length);
  if (!initial) {
    if (Y_MAP[fin]) fin = Y_MAP[fin];
    else if (W_MAP[fin]) fin = W_MAP[fin];
  } else if ('jqx'.includes(initial) && fin.startsWith('u')) {
    fin = 'ü' + fin.slice(1);
  }
  let out = INITIALS[initial] || '';
  if (['zh', 'ch', 'sh', 'r', 'z', 'c', 's'].includes(initial) && fin === 'i') {
    // zhi/chi/shi/ri/zi/ci/si: the initial alone carries the syllable.
  } else {
    const f = FINALS[fin];
    if (f === undefined) return '';
    out += f;
  }
  if (tone === 0 || tone === 5) return '˙' + out;
  return out + (TONES[tone] || '');
}

// ── Tone-marked pinyin helpers ──────────────────────────────────────────────
const TONE_MARKS = {
  'ā': ['a', 1], 'á': ['a', 2], 'ǎ': ['a', 3], 'à': ['a', 4],
  'ē': ['e', 1], 'é': ['e', 2], 'ě': ['e', 3], 'è': ['e', 4],
  'ī': ['i', 1], 'í': ['i', 2], 'ǐ': ['i', 3], 'ì': ['i', 4],
  'ō': ['o', 1], 'ó': ['o', 2], 'ǒ': ['o', 3], 'ò': ['o', 4],
  'ū': ['u', 1], 'ú': ['u', 2], 'ǔ': ['u', 3], 'ù': ['u', 4],
  'ǖ': ['ü', 1], 'ǘ': ['ü', 2], 'ǚ': ['ü', 3], 'ǜ': ['ü', 4],
};
// "lì" → ["li", 4]; "ma" → ["ma", 0]
export function splitTone(sym) {
  let tone = 0;
  let base = '';
  for (const ch of String(sym || '')) {
    const t = TONE_MARKS[ch];
    if (t) { base += t[0]; tone = t[1]; } else base += ch;
  }
  return [base, tone];
}
export function toneOf(sym) { return splitTone(sym)[1]; }
export function symToNum(sym) { const [b, t] = splitTone(sym); return b ? b + String(t) : ''; }

// ── Step 2: traditional characters whose simplified form merges readings ────
// Only characters where the *traditional* form is unambiguous are listed; a
// string forces that reading, an object forces it only when the simplified
// lookup landed on the listed toneless syllable (the other character's reading).
const TRAD_ONLY = {
  '髮': 'fà', '隻': 'zhī', '乾': { gan: 'gān' }, '幹': 'gàn', '鬥': 'dòu', '鬆': 'sōng', '麵': 'miàn', '週': 'zhōu', '錶': 'biǎo',
  '鐘': 'zhōng', '鍾': 'zhōng', '準': 'zhǔn', '穀': 'gǔ', '瞭': { liao: 'liǎo' }, '於': 'yú', '餘': 'yú', '捲': 'juǎn', '曬': 'shài',
};

// ── Step 3: 教育部 (Taiwan) readings, used for 注音 only ─────────────────────
// Whole words. Keys are simplified because lookup runs on the simplified
// text; characters shared by both scripts still match in the no-converter
// fallback, the rest simply fall through to the per-character rules.
const TW_WORDS_SRC = {
  '喜欢': 'xǐ huān', '耳朵': 'ěr duǒ', '衣服': 'yī fú', '头发': 'tóu fǎ', '认识': 'rèn shì', '知识': 'zhī shì', '聪明': 'cōng míng',
  '休息': 'xiū xí', '消息': 'xiāo xí', '在乎': 'zài hū', '要是': 'yào shì', '路上': 'lù shàng', '垃圾': 'lè sè', '法国': 'fà guó',
  '朋友': 'péng yǒu', '东西': 'dōng xī', '时候': 'shí hòu', '知道': 'zhī dào', '地方': 'dì fāng', '早上': 'zǎo shàng', '晚上': 'wǎn shàng',
  '名字': 'míng zì', '事情': 'shì qíng', '眼睛': 'yǎn jīng', '故事': 'gù shì', '意思': 'yì sī', '舒服': 'shū fú', '月亮': 'yuè liàng',
  '多少': 'duō shǎo', '漂亮': 'piào liàng', '告诉': 'gào sù', '明白': 'míng bái', '清楚': 'qīng chǔ', '关系': 'guān xì',
  '力气': 'lì qì', '脾气': 'pí qì', '客气': 'kè qì', '运气': 'yùn qì', '福气': 'fú qì', '学生': 'xué shēng', '先生': 'xiān shēng',
  '后面': 'hòu miàn', '前面': 'qián miàn', '上面': 'shàng miàn', '下面': 'xià miàn', '里面': 'lǐ miàn', '外面': 'wài miàn',
  '左边': 'zuǒ biān', '右边': 'yòu biān', '这边': 'zhè biān', '那边': 'nà biān', '旁边': 'páng biān',
  '出来': 'chū lái', '起来': 'qǐ lái', '进来': 'jìn lái', '回来': 'huí lái', '过来': 'guò lái', '下来': 'xià lái', '上来': 'shàng lái',
  '出去': 'chū qù', '进去': 'jìn qù', '回去': 'huí qù', '过去': 'guò qù', '下去': 'xià qù', '上去': 'shàng qù',
  '风筝': 'fēng zhēng', '叔叔': 'shú shu', '喉咙': 'hóu lóng', '照顾': 'zhào gù', '女儿': 'nǚ ér', '时间': 'shí jiān',
  '便宜': 'pián yí', '麻烦': 'má fán', '厉害': 'lì hài', '商量': 'shāng liáng', '打算': 'dǎ suàn', '招呼': 'zhāo hū',
  '苹果': 'píng guǒ', '葡萄': 'pú táo', '豆腐': 'dòu fǔ', '月饼': 'yuè bǐng', '棉花': 'mián huā', '点心': 'diǎn xīn',
  '热闹': 'rè nào', '好像': 'hǎo xiàng', '滑稽': 'gǔ jī', '玻璃': 'bō lí', '星期': 'xīng qí', '学期': 'xué qí',
  '因为': 'yīn wèi', '所以': 'suǒ yǐ', '记得': 'jì de', '觉得': 'jué de', '钥匙': 'yào shi', '萝卜': 'luó bo', '暖和': 'nuǎn huo',
};
// Single characters with one 教育部 reading that differs from the mainland one
// (listed in both scripts so the no-converter fallback matches too).
const TW_CHARS = {
  '微': 'wéi', '期': 'qí', '突': 'tú', '究': 'jiù', '息': 'xí', '質': 'zhí', '质': 'zhí', '誼': 'yí', '谊': 'yí', '蹟': 'jī', '跡': 'jī', '迹': 'jī',
  '誰': 'shéi', '谁': 'shéi', '跌': 'dié', '擁': 'yǒng', '拥': 'yǒng', '括': 'guā', '危': 'wéi', '崖': 'yái', '企': 'qì', '液': 'yì',
  '帆': 'fán', '俄': 'è', '蝸': 'guā', '蜗': 'guā', '檔': 'dǎng', '档': 'dǎng', '攜': 'xī', '携': 'xī', '頗': 'pǒ', '颇': 'pǒ',
  '諷': 'fèng', '讽': 'fèng', '儲': 'chú', '储': 'chú', '骰': 'tóu', '夕': 'xì', '菌': 'jùn', '癌': 'yán', '寂': 'jí', '剖': 'pǒu',
  '築': 'zhú', '筑': 'zhú', '堤': 'tí', '樸': 'pú', '朴': 'pú', '擊': 'jí', '击': 'jí', '姊': 'zǐ', '髮': 'fǎ', '淆': 'yáo',
};

const CJK = /[㐀-鿿豈-﫿]/;
const SIMPLIFY_CACHE = new Map();
function simplify(text) {
  if (!toSimplified) return text;
  let out = SIMPLIFY_CACHE.get(text);
  if (out === undefined) {
    try { out = toSimplified(text); } catch { out = text; }
    // opencc's phrase table is 1:1 for CJK in practice; if it ever isn't, the
    // mapping back would drift, so use the original instead.
    if ([...out].length !== [...text].length) out = text;
    if (SIMPLIFY_CACHE.size > 2000) SIMPLIFY_CACHE.clear();
    SIMPLIFY_CACHE.set(text, out);
  }
  return out;
}

// Per-character tone-marked pinyin ('' for non-CJK) for the lookup string.
function readingsFor(lookup) {
  const all = mod.pinyin(lookup, { type: 'all', toneType: 'symbol', nonZh: 'consecutive' });
  const out = [];
  for (const t of all) {
    const n = [...t.origin].length;
    if (t.isZh && n === 1) out.push(t.pinyin || '');
    else for (let k = 0; k < n; k++) out.push('');
  }
  return out;
}

const TW_WORDS = (() => {
  const map = {};
  for (const [k, v] of Object.entries(TW_WORDS_SRC)) map[k] = v.split(' ');
  return { map, keys: Object.keys(map).sort((a, b) => b.length - a.length) };
})();

// Overwrite readings at every occurrence of a table word (longest first, no
// overlaps). All keys are BMP characters, so string index == character index.
function applyWordOverrides(lookupChars, readings, table) {
  const s = lookupChars.join('');
  const taken = new Array(lookupChars.length).fill(false);
  for (const word of table.keys) {
    let from = 0;
    for (;;) {
      const at = s.indexOf(word, from);
      if (at < 0) break;
      const len = word.length;
      let free = true;
      for (let i = at; i < at + len; i++) if (taken[i] || !readings[i]) { free = false; break; }
      if (free) {
        const syls = table.map[word];
        for (let i = 0; i < len; i++) { readings[at + i] = syls[i]; taken[at + i] = true; }
      }
      from = at + 1;
    }
  }
}

// Core: per-character readings for `text` → [{ ch, rt }] with rt = tone-marked
// pinyin ('' for non-CJK). mode 'bpmf' applies the Taiwan readings.
export function readingTokens(text, mode) {
  const s = String(text || '');
  if (!mod || !mode || !s) return null;
  const chars = [...s];
  const lookup = simplify(s);
  const lookupChars = [...lookup];
  const readings = readingsFor(lookup);
  if (readings.length !== chars.length) return null;

  // Step 2 — pin readings of merged traditional characters.
  for (let i = 0; i < chars.length; i++) {
    const rule = TRAD_ONLY[chars[i]];
    if (!rule || !readings[i]) continue;
    if (typeof rule === 'string') readings[i] = rule;
    else { const [base] = splitTone(readings[i]); if (rule[base]) readings[i] = rule[base]; }
  }

  if (mode === 'bpmf') {
    // Step 3a — whole-word 教育部 readings.
    applyWordOverrides(lookupChars, readings, TW_WORDS);
    // Step 3b — single characters, and 一 / 不 never neutralised.
    for (let i = 0; i < chars.length; i++) {
      const r = readings[i];
      if (!r) continue;
      const ch = chars[i];
      if (TW_CHARS[ch]) { readings[i] = TW_CHARS[ch]; continue; }
      const [base, tone] = splitTone(r);
      if (tone === 0) {
        if (ch === '一' && base === 'yi') readings[i] = 'yī';
        else if (ch === '不' && base === 'bu') {
          const next = readings[i + 1] ? toneOf(readings[i + 1]) : 0;
          readings[i] = next === 4 ? 'bú' : 'bù';
        }
      }
    }
  }

  return chars.map((ch, i) => ({ ch, rt: CJK.test(ch) ? (readings[i] || '') : '' }));
}

// Split text into display tokens: { ch, rt } — rt is the pinyin (with tone
// marks) or zhuyin for CJK characters, '' for everything else.
export function annotateText(text, mode) {
  try {
    const toks = readingTokens(text, mode);
    if (!toks) return null;
    if (mode !== 'bpmf') return toks;
    return toks.map(({ ch, rt }) => ({ ch, rt: rt ? pinyinNumToZhuyin(symToNum(rt)) : '' }));
  } catch {
    return null;
  }
}
