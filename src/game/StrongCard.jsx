// Strong's 卡片（瑞爸 2026-12-07）：字卡遊戲配對全部完成以後，按外語牌（希伯來文／英文）右下角的紅點就跳出
// 這張卡片，不離開遊戲。最上面（Modal 的標題列）是 Strong's 編號＋希伯來文（或希臘文）單字＋音譯，右上角 ✕ 關掉；
// 內文是 Strong's 字典那一筆：詞性、發音、字源、釋義、KJV 譯法——資料是開放版權的 Strong's 字典
// （src/data/strongsLexicon.*.js，scripts/word-bank/strongs-lexicon.mjs 從 Open Scriptures 的 Strong's 字典產生，
// CC-BY-SA；瑞爸選這個，不抓 BibleHub——BibleHub 的 Lexical Summary 多一行 NASB 譯法，這裡沒有）。
// 字源裡提到的別筆編號（from H7592）可以點，卡片切換到那一筆。最下面：資料來源＋「在 BibleHub 看完整頁面」。
// 中文介面（瑞爸 2026-12-10）：釋義、KJV 譯法底下加中文（AI 翻譯，src/data/strongsZh.*.js），簡體介面轉簡體。
import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Modal } from '../ui/index.js';
import { derivationRefs, strongRef } from '../lib/wordStrong.js';
import { loadEntry, loadZhEntry, zhScriptForUi } from '../lib/strongLexicon.js';

// 一列＝欄名＋內容，直接放在 .sq-str-fields 的兩欄 grid 裡（所有欄名共用一行欄寬，長的 "Pronunciation" 不會壓到內容）。
function Row({ label, testId, children }) {
  return (
    <>
      <span className="sq-str-label">{label}</span>
      <div className="sq-str-value" data-testid={testId}>{children}</div>
    </>
  );
}

// 字源：「or שְׁאֹל; from H7592 (שָׁאַל)」裡的 H7592 變成可以點的按鈕。
function Derivation({ text, onOpen }) {
  const parts = derivationRefs(text);
  if (parts.every((p) => p.text !== undefined)) return text;
  return parts.map((p, i) => (p.text !== undefined
    ? <span key={`t${i}`}>{p.text}</span>
    : (
      <button
        key={p.id}
        type="button"
        className="sq-str-ref"
        data-testid={`sq-str-ref-${p.id}`}
        title={`Strong's ${p.id}`}
        onClick={(e) => { e.stopPropagation(); onOpen(p.strong); }}
      >
        {p.id}
      </button>
    )));
}

// strong = { he?, gr? }（詞的編號）；word／cardLang＝按下去那張牌的字和語言，字典還沒載入時先用牌上的字。
// 中文：英文底下一行（lang 讓瀏覽器用中文字型）。
function Zh({ text, script, testId }) {
  if (!text) return null;
  return <div className="sq-str-zh" lang={script === 'hans' ? 'zh-Hans' : 'zh-Hant'} data-testid={testId}>{text}</div>;
}

export default function StrongCard({ t, strong, word = '', cardLang = '', uiLang = '', onClose, onOpen }) {
  const ref = strongRef(strong);
  const lang = ref ? ref.lang : '';
  const n = ref ? ref.n : 0;
  // 已經載入的那一筆：{ key: 'he-935', entry }。要看的那一筆（key）和已載入的不同 → 還在載入；
  // 這樣不必在 effect 裡同步 setState（react-hooks/set-state-in-effect）。
  const wantKey = lang ? `${lang}-${n}` : '';
  const [loaded, setLoaded] = useState({ key: '', entry: null });
  const loading = !!lang && loaded.key !== wantKey;
  const entry = loaded.key === wantKey ? loaded.entry : null;
  useEffect(() => {
    if (!lang) return undefined;
    let alive = true;
    const key = `${lang}-${n}`;
    loadEntry(lang === 'he' ? { he: n } : { gr: n }).then(({ entry: e }) => { if (alive) setLoaded({ key, entry: e }); });
    return () => { alive = false; };
  }, [lang, n]);
  // 中文那一份另外載（中文介面才載）；同樣用 key 對得上才顯示。
  const zhScript = zhScriptForUi(uiLang);
  const zhKey = lang && zhScript ? `${lang}-${n}-${zhScript}` : '';
  const [zhLoaded, setZhLoaded] = useState({ key: '', zh: null });
  const zh = zhKey && zhLoaded.key === zhKey ? zhLoaded.zh : null;
  useEffect(() => {
    if (!lang || !zhScript) return undefined;
    let alive = true;
    const key = `${lang}-${n}-${zhScript}`;
    loadZhEntry(lang === 'he' ? { he: n } : { gr: n }, { script: zhScript }).then((z) => { if (alive) setZhLoaded({ key, zh: z }); });
    return () => { alive = false; };
  }, [lang, n, zhScript]);

  if (!ref) return null;
  const langAttr = ref.lang === 'he' ? 'he' : 'el';
  const showWord = entry?.lemma || (cardLang === ref.lang ? word : '');
  const title = (
    <span className="sq-str-title">
      <span className={`sq-str-code ${ref.lang}`} data-testid="sq-str-code">{ref.id}</span>
      <b className={`sq-str-word ${ref.lang}`} lang={langAttr} dir={ref.lang === 'he' ? 'rtl' : undefined} data-testid="sq-str-word">{showWord || '…'}</b>
      {entry?.xlit && <i className="sq-str-xlit" data-testid="sq-str-xlit">{entry.xlit}</i>}
    </span>
  );
  const footer = (
    <div className="sq-str-foot">
      <small>{t('資料來源', 'Source')}: Strong&apos;s Dictionary (1890/1894) · Open Scriptures · CC-BY-SA</small>
      {zh && <small data-testid="sq-str-zh-note">{t('中文為 AI 翻譯，僅供參考', 'Chinese is an AI translation, for reference only')}</small>}
      <a className="sq-str-link" href={ref.url} target="_blank" rel="noopener noreferrer" data-testid="sq-str-link" onClick={(e) => e.stopPropagation()}>
        <ExternalLink size={14} aria-hidden="true" /> {t('在 BibleHub 看完整頁面', 'Full page on BibleHub')}
      </a>
    </div>
  );
  return (
    <Modal open title={title} onClose={onClose} closeLabel={t('關閉', 'Close')} footer={footer} className="sq-str-modal" testId="sq-strong-card">
      {loading && <p className="sq-str-empty" data-testid="sq-str-loading">{t('載入中…', 'Loading…')}</p>}
      {!loading && !entry && <p className="sq-str-empty" data-testid="sq-str-missing">{t('找不到這個詞的資料', 'No data for this word')}</p>}
      {entry && (
        <div className="sq-str-fields" data-testid="sq-str-fields">
          {entry.pos && <Row label={t('詞性', 'Part of speech')} testId="sq-str-pos">{entry.pos}</Row>}
          {entry.pron && <Row label={t('發音', 'Pronunciation')} testId="sq-str-pron">{entry.pron}</Row>}
          {entry.derivation && <Row label={t('字源', 'Word origin')} testId="sq-str-deriv"><Derivation text={entry.derivation} onOpen={onOpen} /></Row>}
          {entry.def && <Row label={t('釋義', 'Definition')} testId="sq-str-def">{entry.def}<Zh text={zh?.def} script={zhScript} testId="sq-str-def-zh" /></Row>}
          {entry.kjv && <Row label={t('KJV 譯法', 'KJV renderings')} testId="sq-str-kjv">{entry.kjv}<Zh text={zh?.kjv} script={zhScript} testId="sq-str-kjv-zh" /></Row>}
        </div>
      )}
    </Modal>
  );
}
