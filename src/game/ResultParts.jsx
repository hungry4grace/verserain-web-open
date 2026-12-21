// 統一結算頁的零件（瑞爸 2026-12-20）：經文雨、九宮格（GameOverScreen.jsx）和字卡遊戲
// （FlashcardSeqGame.jsx）打完都用同一套——出處按鈕、分數卡、金色分享、排行榜按鈕。
// 版面與按鈕顏色的規則見 resultScreen.css 開頭。
import { useState } from 'react';
import { ChevronDown, ChevronUp, Share2, Swords, Trophy, X } from 'lucide-react';
import { Button, IconButton } from '../ui/index.js';
import './resultScreen.css';

// 標題列：左上角 ✕ 離開（取代以前的「回到主頁」），旁邊是遊戲名稱和一行小字。
export function ResultTop({ t, name, sub = '', onClose }) {
  return (
    <div className="rs-top">
      <IconButton label={t('離開', 'Exit')} data-testid="result-close" onClick={onClose}><X size={18} /></IconButton>
      <div>
        <b>{name}</b>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

// 出處按鈕：只顯示「詩篇 65:10 看經文 ▾」，點了才在下面展開經文（children）。
export function ResultRef({ t, reference, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <button type="button" className="rs-ref" aria-expanded={open} data-testid="result-ref" onClick={() => setOpen(!open)}>
        {reference}
        <small>
          {open ? t('收起', 'Hide') : t('看經文', 'Show verse')}
          {open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        </small>
      </button>
      {open && <div className="rs-verse" data-testid="result-verse">{children}</div>}
    </>
  );
}

// 分數卡：大數字（不補零），新紀錄時金色並標「新紀錄 · 上次 N」，否則標「最高分 N」；
// chips＝一排計分小標籤（字串），note＝下面一行小字。
export function ResultScore({ t, score, record = false, prevBest = 0, best = 0, chips = [], note = null, testId = 'result-score' }) {
  const recordText = prevBest > 0
    ? t('新紀錄 · 上次 {n}', 'New record · was {n}').replace('{n}', prevBest)
    : t('新紀錄！', 'New record!');
  return (
    <div className={`rs-score${record ? ' record' : ''}`}>
      <div className="rs-score-label">{t('本局得分', 'Score')}</div>
      <div className="rs-score-n" data-testid={testId}>{score}</div>
      {(record || best > 0) && (
        <div className="rs-chips">
          {record
            ? <span className="rs-chip rec" data-testid="result-record">{recordText}</span>
            : <span className="rs-chip" data-testid="result-best">{t('最高分 {n}', 'Best {n}').replace('{n}', best)}</span>}
        </div>
      )}
      {chips.length > 0 && (
        <div className="rs-chips" data-testid="result-chips">
          {chips.map((c) => <span key={c} className="rs-chip">{c}</span>)}
        </div>
      )}
      {note && <div className="rs-score-note">{note}</div>}
    </div>
  );
}

// 金色分享（一頁只有一顆）：kind＝'back'（挑戰成功：回敬挑戰）｜'record'（破紀錄，會發光）｜'plain'。
export function ResultShareButton({ t, kind = 'plain', onClick, testId = 'result-share' }) {
  const label = kind === 'back' ? t('回敬挑戰', 'Challenge back')
    : kind === 'record' ? t('分享新紀錄，挑戰朋友', 'Share your record — challenge a friend')
      : t('分享成績，挑戰朋友', 'Share your score — challenge a friend');
  return (
    <Button
      size="lg"
      block
      className={`rs-share${kind === 'plain' ? '' : ' glow'}`}
      icon={kind === 'back' ? <Swords size={20} /> : <Share2 size={20} />}
      data-testid={testId}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

// 排行榜按鈕：藍色，和「換語言／下一節」同一排（瑞爸 2026-12-21）；直接寫名次（rank 0＝不寫），想看全部才按。
export function ResultBoardButton({ t, rank = 0, onClick, testId = 'result-board' }) {
  return (
    <Button icon={<Trophy size={18} />} data-testid={testId} onClick={onClick}>
      {t('排行榜', 'Leaderboard')}
      {rank > 0 && <span className="rs-rank" data-testid="result-rank">{t('第 {n} 名', '#{n}').replace('{n}', rank)}</span>}
    </Button>
  );
}
