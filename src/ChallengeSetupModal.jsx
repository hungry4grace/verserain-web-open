// Pick game mode + difficulty at the moment you start a challenge.
//
// This used to live inline in VerseSetContinuousRainPlayer while every other
// surface carried its own pair of <select>s in a toolbar. Two problems with
// that: the toolbar settings were invisible at the moment they mattered (you
// set them once, then forgot what they were three verses later), and each
// surface drifted — different option labels, different difficulty wording.
// One component, opened by every challenge button, fixes both.
//
// Built on the shared Modal / Button (src/ui) — Esc, the scrim and ✕ cancel.
//
// Props:
//   t        — i18n helper (zh, en) => string
//   subtitle — what is being challenged (a formatted verse reference, a set
//              title…). Shown under the header; optional.
//   value    — { mode, difficulty, debug, noReadback, pair }
//   wordCards — optional { base, langs: ['en','he'], filled: ['he'], langName(l) }: the 字卡遊戲
//              (mode 'match_solo') is playable with these second languages (a short
//              passage is topped up with common Bible words for the languages in
//              `filled`, see fillerWords). Until it
//              arrives (the word bank loads on first use) the 字卡 option is not offered,
//              and a remembered 'match_solo' shows as 九宮格.
//
// 語音模式 and 遮字背誦 are no longer offered here (they did not work well
// enough); a remembered 'voice_solo' / 'mask_solo' falls back to 九宮格.
//   onChange — (next) => void
//   onStart  — (value) => void. Persistence already happened.
//   onCancel — () => void

import { Zap } from 'lucide-react';
import { Button, Modal } from './ui';
import { chunkLevelMultiplier } from './lib/chunkSplitter.js';

const MODE_KEY = 'verserain_reader_challenge_mode';
const DIFF_KEY = 'verserain_reader_challenge_diff';
const DEBUG_KEY = 'verseRain_debugMode';
const READBACK_KEY = 'verseRain_noReadback';
const PAIR_KEY = 'verserain_wordcards_pair';

export const CHALLENGE_MODES = ['square_solo', 'rain_solo', 'match_solo'];

// Last-used settings, so opening the modal never starts from a blank slate.
export function loadChallengeSetup() {
  const out = { mode: 'square_solo', difficulty: 0, debug: false, noReadback: false, pair: '' };
  try {
    const m = localStorage.getItem(MODE_KEY);
    if (CHALLENGE_MODES.includes(m)) out.mode = m;
    const d = parseInt(localStorage.getItem(DIFF_KEY) || '0', 10);
    if (d >= 0 && d <= 3) out.difficulty = d;
    out.debug = localStorage.getItem(DEBUG_KEY) === 'true';
    out.noReadback = localStorage.getItem(READBACK_KEY) === 'true';
    out.pair = localStorage.getItem(PAIR_KEY) || '';
  } catch { /* defaults stand */ }
  return out;
}

export function saveChallengeSetup({ mode, difficulty, debug, noReadback, pair }) {
  try {
    if (pair) localStorage.setItem(PAIR_KEY, pair);
    localStorage.setItem(MODE_KEY, mode);
    localStorage.setItem(DIFF_KEY, String(difficulty));
    localStorage.setItem(DEBUG_KEY, debug ? 'true' : 'false');
    localStorage.setItem(READBACK_KEY, noReadback ? 'true' : 'false');
  } catch { /* remember-me is best-effort */ }
}

export default function ChallengeSetupModal({ t, subtitle, value, onChange, onStart, onCancel, wordCards = null }) {
  if (!value) return null;
  const set = (patch) => onChange({ ...value, ...patch });
  const cardLangs = wordCards?.langs || [];
  // 字卡遊戲等詞庫載好才出現；記住的 match_solo 還用不了、或已經拿掉的模式（語音、遮字背誦）→ 九宮格。
  const mode = !CHALLENGE_MODES.includes(value.mode) || (value.mode === 'match_solo' && !cardLangs.length) ? 'square_solo' : value.mode;
  const isCards = mode === 'match_solo';
  const pair = cardLangs.includes(value.pair) ? value.pair : cardLangs[0];

  // Difficulty 0–3 = the chunk fragmentation level: 入門 is difficulty 0,
  // 一般 1, 進階 2, 高手 3. The square board is always 2x2 and neither
  // square nor rain uses decoy blocks.
  const difficultyName = (d) => [t('入門', 'Easy'), t('一般', 'Normal'), t('進階', 'Hard'), t('高手', 'Expert')][d] || String(d);
  const difficultyDesc = (mode, d) => {
    if (mode === 'rain_solo') {
      return [
        t('完整的句子片段落下。', 'Whole verse phrases fall.'),
        t('句子切成較小的詞組落下。', 'Phrases fall in smaller word groups.'),
        t('句子切得更細。', 'Phrases fall in finer pieces.'),
        t('句子切到最細（以詞為單位）。', 'Phrases fall word by word, the finest.'),
      ][d];
    }
    return [
      t('4 格，完整的句子片段。', '4 tiles, whole verse phrases.'),
      t('4 格，句子切成較小的詞組。', '4 tiles, phrases in smaller word groups.'),
      t('4 格，句子切得更細。', '4 tiles, phrases in finer pieces.'),
      t('4 格，句子切到最細（以詞為單位）。', '4 tiles, phrases word by word, the finest.'),
    ][d];
  };
  const sectionLabel = { fontSize: 'var(--fs-small)', fontWeight: 700, color: 'var(--color-text-2)', margin: '0 0 var(--space-2)' };

  return (
    <Modal
      open
      title={`⚡ ${t('挑戰', 'Challenge')}`}
      closeLabel={t('關閉', 'Close')}
      onClose={onCancel}
      testId="challenge-setup"
      footer={
        <>
          <Button variant="text" onClick={onCancel}>{t('取消', 'Cancel')}</Button>
          <Button size="lg" icon={<Zap size={20} />} data-testid="challenge-start" onClick={() => { const v = { ...value, mode, pair: isCards ? pair : value.pair }; saveChallengeSetup(v); onStart(v); }}>
            {t('開始挑戰', 'Start Challenge')}
          </Button>
        </>
      }
    >
      {subtitle && <p style={{ margin: '0 0 var(--space-4)', color: 'var(--color-text-2)', fontSize: 'var(--fs-small)' }}>{subtitle}</p>}

      <h3 style={sectionLabel}>{t('遊戲模式', 'Game Mode')}</h3>
      <div role="group" aria-label={t('遊戲模式', 'Game Mode')} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
        {[
          { value: 'square_solo', icon: '🔢', label: t('九宮格', 'Square') },
          { value: 'rain_solo', icon: '🌧️', label: t('經文雨', 'Verse Rain') },
          ...(cardLangs.length ? [{ value: 'match_solo', icon: '🃏', label: t('字卡遊戲', 'Word Cards') }] : []),
        ].map((opt) => (
          <button key={opt.value} type="button" className="ui-choice" data-testid={`challenge-mode-${opt.value}`} aria-pressed={mode === opt.value} onClick={() => set({ mode: opt.value })}>
            <span aria-hidden="true">{opt.icon}</span><span style={{ flex: 1 }}>{opt.label}</span>
          </button>
        ))}
      </div>

      {isCards && (
        <>
          <h3 style={sectionLabel}>{t('第二語言', 'Second language')}</h3>
          <div role="group" aria-label={t('第二語言', 'Second language')} style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
            {cardLangs.map((l) => (
              <button key={l} type="button" className="ui-choice ui-choice--center" aria-pressed={pair === l} data-testid={`challenge-pair-${l}`} onClick={() => set({ pair: l })}>
                {wordCards.langName(wordCards.base)} ↔ {wordCards.langName(l)}
              </button>
            ))}
          </div>
          <p style={{ margin: 0, color: 'var(--color-text-2)', fontSize: 'var(--fs-small)', lineHeight: 1.5 }}>
            {wordCards.filled?.includes(pair)
              ? t('這段經文的常見詞，加上其他常見的聖經詞，湊成 6 組；先看第二語言的牌，再限時配對。', 'Common words from this passage, topped up with other common Bible words to make six pairs: preview the second-language cards, then match against the clock.')
              : t('從這段經文挑出 6 個常見的詞，先看第二語言的牌，再限時配對。', 'Six common words from this passage: preview the second-language cards, then match against the clock.')}
          </p>
          {/* 字卡遊戲從這裡開始時直接發牌、不再出選語言頁（瑞爸 2026-12-03），升級規則改在這裡說 */}
          <p style={{ margin: 'var(--space-1) 0 0', color: 'var(--color-text-2)', fontSize: 'var(--fs-small)', lineHeight: 1.5 }}>
            {t('連續兩局全對（沒點錯、沒用提示）就升一級；有錯就留在原級，重新算起。升上去就不會再降級。', 'Two perfect rounds in a row (no misses, no hints) move you up a level; any miss keeps you at this level and starts the count again. Once you move up, you never drop back.')}
          </p>
        </>
      )}

      {!isCards && <>
      <h3 style={sectionLabel}>{t('難度', 'Difficulty')}</h3>
      <div role="group" aria-label={t('難度', 'Difficulty')} style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
        {[0, 1, 2, 3].map((d) => (
          <button key={d} type="button" className="ui-choice ui-choice--center" aria-pressed={value.difficulty === d} data-testid={`challenge-difficulty-${d}`} onClick={() => set({ difficulty: d })}>
            {difficultyName(d)}
          </button>
        ))}
      </div>
      <p data-testid="challenge-difficulty-desc" style={{ margin: 0, color: 'var(--color-text-2)', fontSize: 'var(--fs-small)', lineHeight: 1.5 }}>
        {difficultyDesc(mode, value.difficulty)}
        {value.difficulty > 0 && <span style={{ color: 'var(--color-success)', fontWeight: 700 }}> · {t('分數 ×{n}', 'Score ×{n}').replace('{n}', chunkLevelMultiplier(value.difficulty).toFixed(2).replace(/0$/, ''))}</span>}
      </p>
      </>}
    </Modal>
  );
}
