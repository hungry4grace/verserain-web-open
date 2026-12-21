import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, RotateCcw, ChevronLeft, ChevronRight, Crown, Heart, Lightbulb, Play, Share2, Star, Swords, Users } from 'lucide-react';
import createConfetti from 'canvas-confetti';
import Annotated from '../Annotated.jsx';
import { annotationOf } from '../lib/lang.js';
import {
  cardLangTag, nowMs, playMatchSound, playMissSound, playWinSound, cheerBurst, fireworks,
  reviewId, reviewPair,
} from '../lib/flashcardMatch.js';
import {
  buildSeqBoard, seqScore, heartsLeft, awaitingAnswer, seqBoardScope, formatClock,
  loadSeqBestFor, saveSeqBestFor, SCORE_PER_SEC, MISS_COST, HEARTS,
  HINT_PENALTY_MS, NEXT_OPEN_MS, WRONG_SHAKE_MS,
  pickRoundForLevel, nextLevel, startScoreFor, loadLevelAdoptingFor, levelScopeFor, saveLevelFor, LEVELS,
  startLevelFor, shouldSaveLevel,
  loadRetryFor, saveRetryFor, addRetryFor, roundWithRetry,
} from '../lib/flashcardSeq.js';
import { MATCH_PAIRS, baseLangForVersion, isExtraCardLang, isRtlCardLang, playablePairLangs } from '../lib/passageWords.js';
import { getSpeechLangForVersion } from '../lib/speechLang.js';
import { cardSpeaker } from '../lib/cardSpeech.js';
import { playFireworksSound } from '../lib/audio.js';
import { cardLangName, duelRoundLabel } from '../lib/matchDuel.js';
import { strongRef, strongLabel } from '../lib/wordStrong.js';
import MatchDuelScoreboard from './MatchDuelScoreboard.jsx';
import MatchLeaderboardModal from './MatchLeaderboardModal.jsx';
import StrongCard from './StrongCard.jsx';
import usePairReview from './usePairReview.js';
import WordCardShareModal from './WordCardShareModal.jsx';
import { Button } from '../ui/index.js';
import { fetchMatchBoard, hasMatchBoard } from '../lib/matchBoardApi.js';
import { rankOf, replayLabel } from '../lib/resultScreen.js';
import { ResultBoardButton, ResultRef, ResultScore, ResultShareButton } from './ResultParts.jsx';
import './flashcardMatch.css';
import './flashcardSeq.css';

// 字卡遊戲（自己玩）——「先看牌、再限時配對」（瑞爸 2026-12-03 定案的新玩法）。
// 一局 6 組、12 張牌。畫面分上下兩半（各 3 欄 × 2 列）：
//   1. 選語言 → 發牌：下面那半的第二語言牌全部攤開，讓玩家先全部看到（不計時）；
//      最底下是「開始」。
//   2. 按「開始」才計時：上面的主語言牌一張一張翻開，每翻開一張，玩家從攤開的牌裡
//      點出它的配對。點對＝配對成功（每對一色）；點錯＝扣一顆心（右上方三顆心，
//      只是顯示，扣完照樣玩）並扣分，可以繼續點到對為止。
//   3. 分數：起始 5000，每過 1 秒 −100，每點錯 1 次 −1000，最低 0 分（src/lib/flashcardSeq.js）。
//   4. 程度（瑞爸 2026-12-03）：簡易／中等／困難，難易照詞的常見度排名分三級，分數起點 5000／6000／7000。
//      同一級連續兩局全對（沒點錯、沒用提示；時間不算）才升一級；有錯留級、重算；不會降級。
//      每個經文組、每種語言配對各記一個程度（本機）；選語言、發牌前、遊戲中、結算都看得到。
// 沿用的設計：每對一色、白底彩字＋黑影、收據式結算、回味時刻（配完先停在彩色字卡、
// 計時定格，點一下才看結果）、破紀錄放煙火；上面的牌翻開時朗讀，點下面的牌只唸點下去的那張
// （不論對錯，瑞爸 2026-12-03），
// 點翻開的牌可以重聽；提示＝直接配對這一張、時間 +10 秒（瑞爸 2026-11-27）。
// 回味時刻的複習（瑞爸 2026-12-13）：全部配完後點任何一張牌，先唸這張，配對的那張跳一下、
// 接著唸（usePairReview.js）；點其他地方才看結果。
// 「找人比賽」（對戰，瑞爸 2026-12-21 改成新玩法）：duel = { round（matchDuel.duelRoundFromEntry：同一個種子
// 發的牌 { title, base, pair, zhScript, board }）、roundIndex、totalRounds、players、myClientId、onProgress、
// onRoundDone、onNextRound、onSeeResults }。大家同時開始：一掛載就計時、上面第一張翻開（不先看牌）；
// 一律從簡易（5000 分）起算；每配好一組回報分數，配完當下回報這一回合的分數。不記本機最高分、程度、錯的詞。
//
// game = { title, scope, words（這段經文找到的詞）, fill（詞不夠 6 組時拿來補的常見詞，可省略）,
//          base, pair, zhScript, verses, dealNow（挑戰視窗已經選好第二語言：跳過選語言、直接發牌） }
// onScore({ scope, pair, score })：配完時把分數送上字卡排行榜（排行榜從新玩法重新起算）；
// 回傳 Promise，不能上榜時回傳 null。myName：排行榜上標出自己那一列。
// onShare({ pair, score })：回傳這一局的分享連結（瑞爸 2026-12-09）；沒給就沒有分享按鈕。
// onLogin：沒登入時給——排行榜裡顯示「登入後成績才會上榜」＋登入。
// 結算頁是統一結算頁（瑞爸 2026-12-20，和經文雨共用 ResultParts.jsx）：出處按鈕（點了才看經文）→ 分數卡（不補零）
// → 金色分享 → 再玩／換語言 → 排行榜按鈕（寫名次，按了才看榜）。
// game.challenge（瑞爸 2026-12-20）：從別人的挑戰連結進來時 { name, best, … }——開局前後顯示「挑戰 X 的 N 分」，
// 結算時超越了就大大慶祝、說「已經通知 X」（onScore 的 Promise 帶回 challenge.notified），並給「回敬挑戰」
// （分享自己的成績回去）；沒超越就說還差幾分。

const NO_FILL = [];
const EMPTY_BOARD = { top: [], bottom: [] };

// 英文牌自動縮字：量最長的單一單字，算出「這個字剛好放進一行」的字級（以牌寬 cqi 表示），
// CSS 再取 min(欄數預設字級, 這個值)。（舊的翻牌版 FlashcardMatchGame.jsx 已經拿掉，對戰也用這裡。）
const fitCtx = typeof document !== 'undefined' && document.createElement ? document.createElement('canvas').getContext('2d') : null;
const FIT_FONT_PX = 16;
const FIT_LINE_SHARE = 0.76; // 牌寬扣掉左右 10% 留白、邊框，再留一點餘裕
function fitEnStyle(text) {
  if (!fitCtx || !text) return undefined;
  try {
    const fam = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    fitCtx.font = `800 ${FIT_FONT_PX}px ${fam}`;
  } catch { fitCtx.font = `800 ${FIT_FONT_PX}px system-ui, sans-serif`; }
  const maxWord = Math.max(...String(text).split(/\s+/).map((w) => fitCtx.measureText(w).width), 1);
  return { '--fit': `${((FIT_LINE_SHARE * FIT_FONT_PX * 100) / maxWord).toFixed(2)}cqi` };
}
// 字和字之間有空白的語言：和英文一樣依最長的單字縮字，版面用 .latin 那一組。
// 希臘文（2026-12-13）也用這一組：字典形式最長 14 個字母（ἀντιλαμβάνομαι），跟英文一樣「最長的詞放進一行」。
const LATIN_EXTRA = ['es', 'id', 'ms', 'de', 'fr', 'pt', 'tr', 'vi', 'ru', 'fa', 'ar', 'hi', 'el'];
// 緬甸文的字之間沒有空白：整個詞量一次，算出「兩行放得下」的字級，太長的才縮。
function fitNoSpaceStyle(text) {
  if (!fitCtx || !text) return undefined;
  try {
    const fam = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    fitCtx.font = `800 ${FIT_FONT_PX}px "Noto Sans Myanmar", ${fam}`;
  } catch { fitCtx.font = `800 ${FIT_FONT_PX}px system-ui, sans-serif`; }
  const w = Math.max(fitCtx.measureText(String(text)).width, 1);
  return { '--fit': `${((2 * FIT_LINE_SHARE * FIT_FONT_PX * 100) / w).toFixed(2)}cqi` };
}
// 希伯來文（瑞爸 2026-12-03 試玩 v6.0.24 後）：太長的詞（יֵשׁוּעַ הַמָּשִׁיחַ 這種帶母音的）在牌上折成三行、
// 上下被裁掉——改成「最多兩行、字體縮到剛好放得下」。做法：每個詞在 16px 量一次寬度，用貪婪斷行模擬
// 「字級＝牌寬的 k%」時要幾行，找最大的 k 讓行數 ≤ 2（單一個太長的詞允許從中間斷）。
// 量到的寬度乘 1.08、可用行寬用牌寬的 66%（比英文的 76% 保守）：canvas 量出來的比瀏覽器實際排版的窄一點，
// 「אִישׁ אֶת רֵעֵהוּ」這種三個詞的用 76% 會排成三行。CSS 再取 min(預設 1.7rem, 這個值)，下限 0.8rem。
const HE_LINE_SHARE = 0.66;
const HE_WIDTH_SAFETY = 1.08;
function fitHebrewStyle(text) {
  if (!fitCtx || !text) return undefined;
  try {
    const fam = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    fitCtx.font = `800 ${FIT_FONT_PX}px "Noto Sans Hebrew", ${fam}`;
  } catch { fitCtx.font = `800 ${FIT_FONT_PX}px system-ui, sans-serif`; }
  const ws = String(text).split(/\s+/).filter(Boolean).map((w) => Math.max(fitCtx.measureText(w).width, 1) * HE_WIDTH_SAFETY);
  if (!ws.length) return undefined;
  const gap = Math.max(fitCtx.measureText(' ').width, 1) * HE_WIDTH_SAFETY;
  // cap＝一行放得下的寬度（16px 的單位）；字級 k% 越大、一行放得下的越少
  const linesFor = (cap) => {
    let lines = 0;
    let used = 0;
    for (const w of ws) {
      if (used > 0 && used + gap + w <= cap) { used += gap + w; continue; }
      if (w <= cap) { lines += 1; used = w; continue; }
      const need = Math.ceil(w / cap); // 這個詞自己要佔的行數（從中間斷）
      lines += need;
      used = w - (need - 1) * cap; // 它的最後一行剩多少，後面的詞可以接
    }
    return lines;
  };
  let lo = 8;
  let hi = 120;
  let k = lo;
  while (hi - lo > 0.25) {
    const mid = (lo + hi) / 2;
    if (linesFor((HE_LINE_SHARE * FIT_FONT_PX * 100) / mid) <= 2) { k = mid; lo = mid; } else hi = mid;
  }
  return { '--fit': `${k.toFixed(2)}cqi` };
}
const cardFitStyle = (lang, text) => {
  if (lang === 'en' || LATIN_EXTRA.includes(lang)) return fitEnStyle(text);
  if (lang === 'my') return fitNoSpaceStyle(text);
  if (lang === 'he') return fitHebrewStyle(text);
  return undefined;
};

// 專用的綵紙畫布：每次發射都指定 zIndex，疊在遊戲面板（z-index 1900）上方。
const fcConfetti = typeof document !== 'undefined' && typeof createConfetti?.create === 'function'
  ? createConfetti.create(undefined, { resize: true })
  : null;
function sparkColors() {
  try {
    const el = document.querySelector('[data-testid="sq-game"]');
    if (!el) return [];
    const cs = getComputedStyle(el);
    return ['--fc-spark-1', '--fc-spark-2', '--fc-spark-3', '--fc-spark-4']
      .map((n) => cs.getPropertyValue(n).trim()).filter(Boolean);
  } catch { return []; }
}

// strong：{ label, onClick }——牌右下角那顆紅點（只有配對全部完成時的外語牌有，見 strongDot）。
// press／hop：回味時刻複習的動畫編號（usePairReview.js）——0＝沒有；大於 0 時外框加上
// mg-press-／mg-hop-（編號單雙數交替 a／b，連點會重新播放）。
function SeqCard({ c, up, matched, colorIdx, wrong, open, testid, zhScript, annotation, faceDownLabel, onClick, strong = null, press = 0, hop = 0 }) {
  const langAttr = c.lang === 'zh' ? (zhScript === 'hans' ? 'zh-Hans' : 'zh-Hant') : c.lang;
  const cls = `mg-card${up ? ' flipped' : ''}${matched ? ' gone' : ''}${wrong ? ' wrong' : ''}${open ? ' sq-card-open' : ''}${colorIdx >= 0 ? ` mg-p${colorIdx % 24}` : ''}`;
  const cellCls = `sq-cell${hop ? ` mg-hop-${hop % 2 ? 'a' : 'b'}` : ''}${press ? ` mg-press-${press % 2 ? 'a' : 'b'}` : ''}`;
  return (
    // .sq-cell：牌的外框。牌本身是 <button>，按鈕裡不能再放按鈕（HTML 不允許、iPhone Safari 也不會把
    // 點擊交給裡面的元素），所以紅點是 <button> 旁邊的兄弟、絕對定位在 .sq-cell 的右下角。
    <div className={cellCls}>
      <button
        type="button"
        className={cls}
        data-testid={testid}
        data-key={c.key}
        data-side={c.side}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        aria-label={up ? undefined : faceDownLabel}
      >
        <span className="mg-inner">
          <span className={`mg-face mg-back ${c.lang}`} lang={langAttr} dir={isRtlCardLang(c.lang) ? 'rtl' : undefined}>
            {cardLangTag(c.lang)}
          </span>
          <span
            className={`mg-face mg-front ${c.lang}${LATIN_EXTRA.includes(c.lang) ? ' latin' : ''}`}
            lang={langAttr}
            dir={isRtlCardLang(c.lang) ? 'rtl' : undefined}
            style={cardFitStyle(c.lang, c.text)}
          >
            {/* 注音／拼音的每個字是一個小方塊；牌面是 flex 盒，要包一層 .ls-chars 才會照常折行
              （見 flashcardMatch.css）。 */}
            {c.lang === 'zh' && annotation ? <span className="ls-chars"><Annotated text={c.text} mode={annotation} /></span> : c.text}
          </span>
        </span>
      </button>
      {strong && (
        // 紅點（瑞爸 2026-12-07）：按下去在遊戲裡跳出 Strong's 卡片（StrongCard.jsx），不離開這一頁。
        // stopPropagation：這一下不算「點其他地方看結果」，玩家看完關掉還停在牌桌上。
        <button
          type="button"
          className="sq-strong"
          data-testid={`${testid}-strong`}
          aria-label={strong.label}
          title={strong.label}
          onClick={(e) => { e.stopPropagation(); strong.onClick(); }}
        />
      )}
    </div>
  );
}

export default function FlashcardSeqGame({ t, version, game, onExit, duel = null, onDuel = null, onScore = null, onShare = null, onLogin = null, myName = '', uiLang = '' }) {
  const { title, scope, words, base, zhScript } = game;
  const fill = game.fill || NO_FILL;
  const langName = (l) => cardLangName(l, t);
  const langs = useMemo(() => (duel ? [game.pair] : playablePairLangs(words, base, zhScript, fill)), [duel, game.pair, words, base, zhScript, fill]);
  const [pair, setPair] = useState(langs.includes(game.pair) ? game.pair : langs[0]);
  const pairLabel = (l) => `${langName(base)} ↔ ${langName(l)}`;
  // 排行榜從新玩法重新起算：範圍後面加一代的標記（瑞爸 2026-12-03 裁示）。
  const boardScope = seqBoardScope(scope);
  // 程度記在哪個範圍：從園子的樹玩（帶 levelScope＝所屬經文組）就記在經文組，樹的顏色才會跟著變（瑞爸 2026-12-03）；
  // 其他時候跟排行榜同一個範圍。
  const levelScope = levelScopeFor(game);
  // 從分享連結進來（瑞爸 2026-12-10）：這一場從簡易開始，不接本機記的程度（lib/flashcardSeq.js startLevelFor）。
  const startLevel = (l) => startLevelFor(!!game.startEasy, loadLevelAdoptingFor(scope, levelScope, base, l));

  // 從挑戰視窗來（瑞爸 2026-12-03：「挑戰」視窗和選語言頁很重複）：視窗裡已經選了字卡遊戲和第二語言，
  // 這裡不再出選語言頁，一打開就照目前程度發好牌（先看牌）。「換語言」還是回得到選語言頁。
  // 發一局的詞（瑞爸 2026-12-03）：上一局錯的詞（點錯、用提示）先上桌，剩下照程度補滿 6 組；
  // 按「開始」時才清掉（只發牌沒開始玩，下次還會再出現），這一局又錯再記（lib/flashcardSeq.js 的 retry）。
  // 多要幾個候選，免得撞字湊不滿。
  const roundFor = (p, lv) => {
    const again = loadRetryFor(scope, base, p);
    const round = pickRoundForLevel(words, fill, base, p, Math.random, zhScript, MATCH_PAIRS + again.length, lv);
    return roundWithRetry(round, again, words, fill, base, p, zhScript, MATCH_PAIRS);
  };
  const [firstDeal] = useState(() => {
    if (duel) return { lv: 0, board: duel.round.board };
    if (!game.dealNow || !langs.includes(pair)) return null;
    const lv = startLevel(pair).level || 0;
    return { lv, board: buildSeqBoard(roundFor(pair, lv), base, pair, Math.random, zhScript) };
  });
  const [phase, setPhase] = useState(duel ? 'play' : firstDeal ? 'preview' : 'pick'); // pick（選語言）| preview（先看牌）| play | done
  const [board, setBoard] = useState(firstDeal ? firstDeal.board : EMPTY_BOARD); // { top: 主語言（依翻開順序）, bottom: 攤開的第二語言 }
  const [openN, setOpenN] = useState(duel ? 1 : 0); // 上面已經翻開幾張（含已配對的）
  const [matched, setMatched] = useState([]); // 配對成功的詞 key，依配對順序（決定顏色）
  const [misses, setMisses] = useState(0); // 點錯幾次
  const [hints, setHints] = useState(0); // 用了幾次提示（每次時間 +10 秒）
  const [wrongAt, setWrongAt] = useState(-1); // 正在搖的那張下面的牌
  const [deduct, setDeduct] = useState(0); // 分數旁「−1000」閃一下的記號
  const [elapsed, setElapsed] = useState(0); // 從按「開始」到現在的時間（含提示的罰秒）
  const startedAtRef = useRef(null);
  const [started, setStarted] = useState(Boolean(duel)); // 比賽：一掛載就計時
  const [duelStartedAt] = useState(() => (duel ? nowMs() : null));
  const [allDone, setAllDone] = useState(false); // 回味時刻：全部配完、計時定格
  const lockRef = useRef(false); // 配對成功到下一張翻開之間、不接點擊
  const nextRef = useRef(null); // 下一張主語言牌的計時器
  const wrongRef = useRef(null); // 點錯搖晃的計時器
  const [bests, setBests] = useState(() => Object.fromEntries(langs.map((l) => [l, loadSeqBestFor(scope, base, l)])));
  // 程度（瑞爸 2026-12-03）：每種語言配對各一個 { level, perfect }（本機）。本局打的等級另記，結算要用。
  const [prog, setProg] = useState(() => Object.fromEntries(langs.map((l) => [l, startLevel(l)])));
  const [roundLevel, setRoundLevel] = useState(firstDeal ? firstDeal.lv : 0);
  const [levelChange, setLevelChange] = useState(null); // 這一局結束後的程度變化：up | half | top | stay
  const level = prog[pair]?.level || 0;
  const lvName = (lv) => (lv === 2 ? t('困難', 'Hard') : lv === 1 ? t('中等', 'Medium') : t('簡易', 'Easy'));
  const renderLevelDots = (current) => LEVELS.map((l) => (
    <span key={l.tier} className={`sq-level lv${l.tier}${l.tier === current ? ' on' : ''}`}>{lvName(l.tier)}</span>
  ));
  const [newRecord, setNewRecord] = useState(false);
  const [prevBest, setPrevBest] = useState(0); // 破紀錄前的最高分：「新紀錄 · 上次 N」
  const [sayOn, setSayOn] = useState(true);
  const [finalScore, setFinalScore] = useState(null);
  // 字卡排行榜：這一局的成績送出中的 Promise、排行榜開著沒
  const [scorePost, setScorePost] = useState(null);
  const [boardOpen, setBoardOpen] = useState(false);
  // Strong's 卡片（瑞爸 2026-12-07）：回味時刻按外語牌的紅點跳出來，{ strong, word, lang }；null＝沒開。
  const [strongCard, setStrongCard] = useState(null);
  // 分享視窗 { url, title, pairText, score }；null＝沒開。
  const [share, setShare] = useState(null);
  const openShare = (score = 0) => {
    const url = onShare({ pair, score });
    if (url) setShare({ url, title, pairText: pairLabel(pair), score, name: myName });
  };
  const canBoard = !!onScore && hasMatchBoard(scope);
  // 結算頁先載好排行榜（等這一局的成績送出），排行榜按鈕上才寫得出名次；打開排行榜直接用這一份。
  const [boardData, setBoardData] = useState(null);
  useEffect(() => {
    setBoardData(null);
    if (phase !== 'done' || !canBoard) return undefined;
    let alive = true;
    Promise.resolve(scorePost).catch(() => {}).then(() => fetchMatchBoard(boardScope)).then((d) => { if (alive) setBoardData(d); });
    return () => { alive = false; };
  }, [phase, canBoard, scorePost, boardScope]);
  // 字卡挑戰：挑戰者有分數才算數；challengeNote＝伺服器對這一局的回應（{ notified, … }）。
  const challenge = game.challenge?.name && game.challenge.best > 0 ? game.challenge : null;
  const [challengeNote, setChallengeNote] = useState(null);
  useEffect(() => {
    setChallengeNote(null);
    if (!scorePost || !challenge) return undefined;
    let alive = true;
    Promise.resolve(scorePost).then((d) => { if (alive) setChallengeNote(d?.challenge || null); }, () => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one answer per posted round
  }, [scorePost]);
  const annotation = base === 'zh' ? annotationOf(version) : null;

  const clearTimers = () => {
    if (nextRef.current !== null) { clearTimeout(nextRef.current); nextRef.current = null; }
    if (wrongRef.current !== null) { clearTimeout(wrongRef.current); wrongRef.current = null; }
  };

  useEffect(() => {
    if (phase !== 'play' || !started || allDone) return undefined;
    const iv = setInterval(() => { if (startedAtRef.current !== null) setElapsed(nowMs() - startedAtRef.current); }, 100);
    return () => clearInterval(iv);
  }, [phase, started, allDone]);

  // 朗讀和「聆聽聖經」用同一套選聲音、發音修正，走 cardSpeaker()：翻牌很快時不去 cancel()
  // 還沒開始唸的那句（見 lib/cardSpeech.js）。
  const zhSpeech = base === 'zh' ? getSpeechLangForVersion(version) : (zhScript === 'hans' ? 'zh-CN' : 'zh-TW');
  const speechLangFor = (card) => (card.lang === 'zh' ? zhSpeech : card.lang === 'he' ? 'he-IL' : card.lang === 'el' ? 'el-GR' : isExtraCardLang(card.lang) ? getSpeechLangForVersion(version) : 'en-US');
  const tokenRef = useRef(0);
  const canSpeak = () => sayOn && !!cardSpeaker();
  const speak = (text, lang) => {
    if (!canSpeak()) return Promise.resolve();
    try { return cardSpeaker().say(text, lang, 0.85); } catch { return Promise.resolve(); }
  };
  const stopSpeaking = () => { try { cardSpeaker()?.stop(); } catch { /* noop */ } };
  // 依序朗讀幾張牌；又點牌或關朗讀就作廢沒唸完的。
  // onStep(k, card)：每一張牌開口前先呼叫（回味時刻的複習用它讓配對的牌在換它唸的那一刻跳一下）。
  const speakCards = (cards, onStep) => {
    if (!canSpeak()) return;
    tokenRef.current += 1;
    const token = tokenRef.current;
    const step = (k) => {
      if (k >= cards.length || tokenRef.current !== token) return Promise.resolve();
      onStep?.(k, cards[k]);
      return speak(cards[k].text, speechLangFor(cards[k])).then(() => step(k + 1), () => step(k + 1));
    };
    step(0);
  };
  useEffect(() => () => { clearTimers(); tokenRef.current += 1; stopSpeaking(); }, []);
  // 比賽：大家同時開始——一掛載就計時、唸第一張。
  useEffect(() => {
    if (duelStartedAt === null) return;
    startedAtRef.current = duelStartedAt;
    speakCards([board.top[0]]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per round
  }, [duelStartedAt]);
  // 回味時刻的複習（瑞爸 2026-12-13）：點一張牌＝這一對再聽一次——先唸點的這張，
  // 配對的那張跳一下、接著唸。整副牌＝上半（主語言）接下半（第二語言）。
  const reviewCards = board.top.concat(board.bottom);
  const { review, tap, hop } = usePairReview({ speakCards });

  const deal = () => {
    clearTimers();
    tokenRef.current += 1;
    stopSpeaking();
    // 照這個經文組、這種語言配對「目前的程度」選詞（簡易／中等／困難）
    const lv = prog[pair]?.level || 0;
    setBoard(buildSeqBoard(roundFor(pair, lv), base, pair, Math.random, zhScript));
    setRoundLevel(lv); setLevelChange(null);
    setOpenN(0); setMatched([]); setMisses(0); setHints(0); setWrongAt(-1); setDeduct(0); setElapsed(0);
    startedAtRef.current = null;
    setStarted(false);
    setAllDone(false);
    lockRef.current = false;
    setFinalScore(null); setNewRecord(false);
    setScorePost(null); setBoardOpen(false); setStrongCard(null);
    setPhase('preview');
  };

  const backToPick = () => {
    clearTimers();
    tokenRef.current += 1;
    stopSpeaking();
    lockRef.current = false;
    setStrongCard(null);
    setPhase('pick');
  };

  // 按「開始」：從這一下才計時，第一張主語言的牌跟著翻開。
  const start = () => {
    if (phase !== 'preview' || !board.top.length) return;
    saveRetryFor(scope, base, pair, []); // 上一局錯的詞已經在這一局了
    startedAtRef.current = nowMs();
    setStarted(true);
    setElapsed(0);
    setOpenN(1);
    setPhase('play');
    speakCards([board.top[0]]);
  };

  // 配對成功：cur 是翻開等著配對的主語言牌、n 是它排在第幾張（1 起算）。
  const doMatch = (cur, n) => {
    lockRef.current = true;
    playMatchSound();
    // 朗讀（瑞爸 2026-12-03）：上面的牌翻開時已經唸過了，配對成功只唸點下去的這張（第二語言），
    // 不再重唸上面那張——省時間、更清楚。點錯也是只唸點下去的那張（見 tapBottom）。
    speakCards([board.bottom.find((c) => c.key === cur.key)]);
    const nm = [...matched, cur.key];
    setMatched(nm);
    if (duel) {
      const ms = nowMs() - startedAtRef.current;
      const sc = seqScore({ ms, misses, hints, level: 0 }).total;
      if (n >= board.top.length) duel.onRoundDone?.({ score: sc, ms, mistakes: misses, pairs: board.top.length });
      else duel.onProgress?.({ score: sc, matched: nm.length });
    }
    if (n >= board.top.length) {
      // 最後一組：回味時刻——停在彩色字卡、計時定格，點一下才看結果。
      const ms = nowMs() - startedAtRef.current;
      setElapsed(ms);
      setAllDone(true);
      lockRef.current = false;
      playWinSound();
      cheerBurst(fcConfetti, sparkColors());
      return;
    }
    nextRef.current = setTimeout(() => {
      nextRef.current = null;
      setOpenN(n + 1);
      lockRef.current = false;
      speakCards([board.top[n]]);
    }, NEXT_OPEN_MS);
  };

  // 點攤開的第二語言牌。i 是攤開順序的第幾張。
  const tapBottom = (i) => {
    const c = board.bottom[i];
    if (!c) return;
    if (phase === 'preview') { speakCards([c]); return; } // 先看牌：點了朗讀
    if (phase !== 'play') return;
    if (allDone) { if (!lockRef.current) review(reviewPair(reviewCards, board.top.length + i, canSpeak())); return; } // 回味時刻：複習這一對
    if (lockRef.current) return;
    if (matched.includes(c.key)) { speakCards([c]); return; } // 已配對的牌：重聽
    if (!awaitingAnswer(openN, matched.length)) return;
    const cur = board.top[openN - 1];
    if (c.key === cur.key) { doMatch(cur, openN); return; }
    // 點錯（瑞爸 2026-12-03）：扣一顆心、扣 1000 分，繼續點到對為止。
    // 正在搖的那一張連點不算再錯一次（手滑連點）。
    if (wrongAt === i) return;
    playMissSound();
    speakCards([c]);
    if (!duel) addRetryFor(scope, base, pair, cur.key); // 這個詞下一局再出現
    setMisses((m) => m + 1);
    setDeduct((d) => d + 1);
    setWrongAt(i);
    if (wrongRef.current !== null) clearTimeout(wrongRef.current);
    wrongRef.current = setTimeout(() => { wrongRef.current = null; setWrongAt(-1); }, WRONG_SHAKE_MS);
  };

  // 提示（瑞爸 2026-11-27）：直接把這一張配好，時間 +10 秒（＝−1000 分）。
  const hintReady = phase === 'play' && !allDone && awaitingAnswer(openN, matched.length);
  const takeHint = () => {
    if (!hintReady || lockRef.current || startedAtRef.current === null) return;
    startedAtRef.current -= HINT_PENALTY_MS;
    setElapsed(nowMs() - startedAtRef.current);
    setHints((h) => h + 1);
    setDeduct((d) => d + 1);
    if (!duel) addRetryFor(scope, base, pair, board.top[openN - 1].key); // 用提示的詞下一局也再出現
    doMatch(board.top[openN - 1], openN);
  };

  const finish = () => {
    if (phase !== 'play' || !allDone) return;
    const r = seqScore({ ms: elapsed, misses, hints, level: roundLevel });
    setFinalScore(r);
    if (duel) { setPhase('done'); return; } // 比賽：分數在配完當下已回報，這裡只換頁
    // 程度（瑞爸 2026-12-03）：同一級連續兩局全對（沒點錯、沒用提示；時間不算）才升一級；
    // 有錯就留在原級、全對次數重算；不會降級。
    const before = prog[pair] || { level: roundLevel, perfect: 0 };
    const after = nextLevel(before.level, before.perfect, misses === 0 && hints === 0);
    setProg((p) => ({ ...p, [pair]: { level: after.level, perfect: after.perfect } }));
    if (shouldSaveLevel(loadLevelAdoptingFor(scope, levelScope, base, pair), after)) saveLevelFor(levelScope, base, pair, after);
    setLevelChange(after.change);
    if (canBoard && r.total > 0) {
      const post = onScore({ scope: boardScope, pair: `${base}-${pair}`, score: r.total });
      setScorePost(post || null);
    }
    const prev = loadSeqBestFor(scope, base, pair);
    setPrevBest(prev?.score || 0);
    if (r.total > 0 && (!prev || r.total > (prev.score || 0))) {
      const rec = { ms: elapsed, mistakes: misses, score: r.total };
      saveSeqBestFor(scope, base, pair, rec);
      setBests((b) => ({ ...b, [pair]: rec }));
      setNewRecord(true);
    }
    setPhase('done');
  };

  // 破紀錄或升級都放煙火（升級是這一局最值得慶祝的事）。
  const leveledUp = levelChange === 'up';
  const beatChallenger = !!challenge && !!finalScore && finalScore.total > challenge.best;
  useEffect(() => {
    if (phase !== 'done' || (!newRecord && !leveledUp && !beatChallenger)) return undefined;
    return fireworks(fcConfetti, playFireworksSound, sparkColors());
  }, [phase, newRecord, leveledUp, beatChallenger]);

  const live = seqScore({ ms: elapsed, misses, hints, level: roundLevel });
  const hearts = heartsLeft(misses);
  // 結算時的程度訊息（level＝這一局結束後的程度）
  // 升級（'up'）另外用大大的慶祝橫幅（sq-levelup），這裡是其他情況的一行字。
  const levelMsg = levelChange === 'half' ? t('全對！再全對一局就升到{lv}', 'Perfect! One more perfect round to move up to {lv}').replace('{lv}', lvName(level + 1))
    : levelChange === 'top' ? t('全對！已經是最高難度', 'Perfect! You are at the top level')
      : t('這一局還有錯，繼續在{lv}練習；連續兩局全對就升級', 'Not perfect this round — keep practising at {lv}; two perfect rounds in a row move you up').replace('{lv}', lvName(level));
  const waiting = phase === 'play' && !allDone && awaitingAnswer(openN, matched.length);
  const colorOf = (key) => matched.indexOf(key);
  // 紅點（瑞爸 2026-12-07）：全部配對完成（回味時刻）時，「外語那一側」的牌右下角一顆小紅點，按下去跳出
  // Strong's 卡片（StrongCard.jsx）看這個詞的原文編號——不離開遊戲。外語那一側＝第二語言是希伯來文或英文時
  // 是下面兩排（中↔希、中↔英、英↔希）；第二語言是中文、主語言是希伯來文或英文時是上面兩排（希↔中、英↔中）。
  // 英文牌也看同一個詞的希伯來文編號（瑞爸 2026-12-07）。玩的中途、先看牌時都不出現；詞沒有編號也沒有紅點。
  // 希臘文（2026-12-13）：希臘文牌只看希臘文那一筆（同一個詞多半也有希伯來文編號，預設會先顯示希伯來文）。
  const strongSide = ['he', 'en', 'el'].includes(pair) ? 'pair' : ['he', 'en', 'el'].includes(base) ? 'base' : null;
  const strongFor = (c) => (c.lang === 'el' ? { gr: c.strong?.gr } : c.strong);
  const strongDot = (c) => {
    if (!allDone || phase !== 'play' || !strongSide || c.side !== strongSide) return null;
    if (!strongRef(strongFor(c))) return null;
    return { label: strongLabel(strongFor(c)), onClick: () => setStrongCard({ strong: strongFor(c), word: c.text, lang: c.lang }) };
  };
  const faceDownLabel = `${t('蓋著的牌', 'A face-down card')} · ${langName(base)}`;
  const leave = () => { stopSpeaking(); onExit(); };

  if (!langs.length) {
    return (
      <div className="mg-overlay" data-testid="sq-game">
        <div className="mg-card-panel">
          <p>{t('這段經文裡的常見詞不到 6 個，換一段多一點的經文試試看。', 'This passage has fewer than 6 common Bible words. Try a longer passage.')}</p>
          <button type="button" className="mg-btn" onClick={onExit}>{t('關閉', 'Close')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mg-overlay" data-testid="sq-game" onClick={() => { if (allDone && phase === 'play') finish(); }}>
      <div className="mg-header">
        <button type="button" className="mg-icon-btn" aria-label={t('離開遊戲', 'Leave game')} onClick={(e) => { e.stopPropagation(); leave(); }}>
          <X size={20} />
        </button>
        <div className="mg-title">
          <b>{t('字卡遊戲', 'Word Cards')}</b>
          <small>{duel ? `${title} · ${duelRoundLabel(duel.roundIndex, duel.totalRounds, t)}` : phase === 'done' ? pairLabel(pair) : title}</small>
        </div>
        {phase !== 'pick' && (
          // 三顆心（右上方）：點錯一次少一顆，扣完變暗、照樣玩到底。
          <div className="sq-hearts" data-testid="sq-hearts" aria-label={t('{n} 顆心', '{n} hearts').replace('{n}', hearts)}>
            {Array.from({ length: HEARTS }, (_, i) => (
              <Heart
                key={i}
                size={22}
                className={i < hearts ? 'sq-heart on' : 'sq-heart off'}
                fill={i < hearts ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            ))}
          </div>
        )}
        <button
          type="button"
          className="mg-icon-btn"
          data-testid="sq-say-toggle"
          aria-label={sayOn ? t('關掉朗讀', 'Mute reading') : t('打開朗讀', 'Unmute reading')}
          title={sayOn ? t('關掉朗讀', 'Mute reading') : t('打開朗讀', 'Unmute reading')}
          onClick={(e) => { e.stopPropagation(); tokenRef.current += 1; setSayOn((v) => !v); stopSpeaking(); }}
        >
          {sayOn ? '🔊' : '🔇'}
        </button>
      </div>

      {phase !== 'pick' && phase !== 'done' && (
        // 分數列：目前程度、時間、即時分數（每秒 −100、點錯 −1000）、點錯幾次。
        <div className="sq-hud">
          {!duel && <span className={`sq-level lv${roundLevel} on`} data-testid="sq-level" title={t('程度', 'Level')}>{lvName(roundLevel)}</span>}
          <span className="sq-time" data-testid="sq-timer"><b>{formatClock(elapsed)}</b></span>
          <span className="mg-scoreval sq-score" data-testid="sq-score"><b>{String(live.total).padStart(6, '0')}</b></span>
          <span className="sq-missnote">{t('翻錯 {n} 次', 'Misses: {n}').replace('{n}', misses)}</span>
          {deduct > 0 && <span key={deduct} className="mg-penalty" aria-hidden="true">−{MISS_COST}</span>}
        </div>
      )}

      {duel && phase === 'play' && (
        <MatchDuelScoreboard t={t} players={duel.players} pairs={board.top.length} myClientId={duel.myClientId} />
      )}

      {challenge && phase !== 'done' && (
        <p className="sq-challenge" data-testid="sq-challenge">
          <Swords size={16} aria-hidden="true" />
          {t('挑戰 {name} 的 {n} 分', 'Beat {name}’s {n} points').replace('{name}', challenge.name).replace('{n}', challenge.best)}
        </p>
      )}

      {phase === 'pick' && (
        <div className="mg-card-panel" data-testid="sq-pick">
          <p className="mg-hint">{t('先看第二語言的牌，再限時把同一個詞的兩種語言配成一對！', 'Look over the second-language cards first, then match each word in two languages against the clock!')}</p>
          <div className="mg-langs">
            {langs.map((l) => (
              <button type="button" key={l} className={`mg-lang${pair === l ? ' on' : ''}`} data-testid={`sq-lang-${l}`} onClick={() => setPair(l)}>
                {pairLabel(l)}
                <span className={`sq-level lv${prog[l]?.level || 0} on`}>{lvName(prog[l]?.level || 0)}</span>
                {bests[l]?.score ? <small> 🏆 {bests[l].score}</small> : null}
              </button>
            ))}
          </div>
          <p className="mg-note">
            {t('起始 {s} 分：每秒 −{a}、按錯 −{b}。', 'Start with {s} points: −{a} per second, −{b} per wrong tap.').replace('{s}', startScoreFor(level)).replace('{a}', SCORE_PER_SEC).replace('{b}', MISS_COST)}
          </p>
          <p className="mg-note">
            {t('連續兩局全對（沒點錯、沒用提示）就升一級；有錯就留在原級，重新算起。升上去就不會再降級。', 'Two perfect rounds in a row (no misses, no hints) move you up a level; any miss keeps you at this level and starts the count again. Once you move up, you never drop back.')}
          </p>
          <p className="mg-note">
            {t('{n} 組、{c} 張牌', '{n} pairs, {c} cards').replace('{n}', MATCH_PAIRS).replace('{c}', MATCH_PAIRS * 2)}
          </p>
          <button type="button" className="mg-btn big" data-testid="sq-deal" onClick={deal}>
            {t('發牌', 'Deal')}
          </button>
          {onDuel && baseLangForVersion(version) && (
            <button type="button" className="mg-btn" data-testid="sq-duel" onClick={() => onDuel(game)}>
              <Users size={16} /> {t('找人比賽', 'Play with others')}
            </button>
          )}
          {onShare && (
            <button type="button" className="mg-btn ghost" data-testid="sq-share-pick" onClick={() => openShare()}>
              <Share2 size={16} /> {t('分享連結', 'Share link')}
            </button>
          )}
        </div>
      )}

      {(phase === 'preview' || phase === 'play') && (
        <div className="sq-board" data-testid="sq-board">
          <div className="mg-grid c3 sq-half">
            {board.top.map((c, i) => (
              <SeqCard
                key={c.key}
                c={c}
                up={i < openN}
                matched={matched.includes(c.key)}
                colorIdx={colorOf(c.key)}
                open={waiting && i === openN - 1}
                testid={`sq-top-${i}`}
                zhScript={zhScript}
                annotation={annotation}
                faceDownLabel={faceDownLabel}
                strong={strongDot(c)}
                press={tap?.id === reviewId(c) ? tap.n : 0}
                hop={hop?.id === reviewId(c) ? hop.n : 0}
                onClick={() => {
                  // 翻開的牌：重聽（回味時刻＝複習這一對）；蓋著的：沒反應（不能先聽到答案）。
                  if (i < openN) {
                    if (allDone) review(reviewPair(reviewCards, i, canSpeak()));
                    else speakCards([c]);
                  }
                }}
              />
            ))}
          </div>
          <div className="mg-grid c3 sq-half">
            {board.bottom.map((c, i) => (
              <SeqCard
                key={c.key}
                c={c}
                up
                matched={matched.includes(c.key)}
                colorIdx={colorOf(c.key)}
                wrong={wrongAt === i}
                testid={`sq-bottom-${i}`}
                zhScript={zhScript}
                annotation={annotation}
                faceDownLabel={faceDownLabel}
                strong={strongDot(c)}
                press={tap?.id === reviewId(c) ? tap.n : 0}
                hop={hop?.id === reviewId(c) ? hop.n : 0}
                onClick={() => tapBottom(i)}
              />
            ))}
          </div>
        </div>
      )}

      {phase === 'preview' && (
        <div className="sq-foot" data-testid="sq-preview">
          <p className="mg-note sq-note">{t('按「開始」後，上面的牌會一張一張翻開，點出正確的配對。', 'After you tap Start, the top cards open one at a time — tap the matching card.')}</p>
          <div className="sq-foot-row">
            <button type="button" className="mg-btn big sq-start" data-testid="sq-start" onClick={(e) => { e.stopPropagation(); start(); }}>
              <Play size={18} /> {t('開始', 'Start')}
            </button>
            <button type="button" className="mg-btn ghost sq-change" data-testid="sq-change" onClick={(e) => { e.stopPropagation(); backToPick(); }}>
              <ChevronLeft size={16} /> {t('換語言', 'Change language')}
            </button>
          </div>
        </div>
      )}

      {phase === 'play' && !allDone && (
        <div className="sq-foot">
          <button
            type="button"
            className={`mg-hint-btn sq-hint${hintReady ? ' on' : ''}`}
            data-testid="sq-hint"
            disabled={!hintReady}
            title={hintReady ? t('提示：幫我配對這一張（−1000 分）', 'Hint: match this card for me (−1000 points)') : undefined}
            onClick={(e) => { e.stopPropagation(); takeHint(); }}
          >
            <Lightbulb size={16} aria-hidden="true" /> {t('提示', 'Hint')} <small>−{MISS_COST}</small>
          </button>
        </div>
      )}

      {phase === 'play' && allDone && (
        <button type="button" className="mg-tap-hint" data-testid="sq-tap-hint" onClick={(e) => { e.stopPropagation(); finish(); }}>
          {t('配對完成！點卡片聽這一對，點其他地方看結果', 'All matched! Tap a card to hear the pair, or anywhere else for your result')}
        </button>
      )}

      {phase === 'done' && duel && finalScore && (
        <div className="mg-card-panel rs-card" data-testid="sq-done">
          <div className="rs-head">
            <Star size={40} className="rs-head-icon" fill="currentColor" aria-hidden="true" />
            <h3>{t('全部配對完成！', 'All matched!')}</h3>
            <div className="rs-head-sub">{duelRoundLabel(duel.roundIndex, duel.totalRounds, t)}</div>
          </div>
          <ResultScore
            t={t}
            score={finalScore.total}
            testId="sq-final-score"
            chips={[
              t('起始 {n}', 'Start {n}').replace('{n}', finalScore.start),
              t('時間 −{n}', 'Time −{n}').replace('{n}', finalScore.timeCost),
              t('按錯 {n}', 'Misses {n}').replace('{n}', finalScore.missCost > 0 ? `−${finalScore.missCost}` : 0),
              ...(hints > 0 ? [t('提示 −{n}', 'Hints −{n}').replace('{n}', finalScore.hintCost)] : []),
            ]}
            note={`${formatClock(elapsed)} · ${t('剩 {n} 顆心', '{n} hearts left').replace('{n}', hearts)}`}
          />
          <MatchDuelScoreboard t={t} players={duel.players} pairs={board.top.length} myClientId={duel.myClientId} />
          <div className="rs-actions">
            {duel.roundIndex + 1 < duel.totalRounds
              ? <Button size="lg" block data-testid="fc-next-board" icon={<ChevronRight size={20} />} onClick={() => duel.onNextRound?.()}>{t('下一回合', 'Next round')}</Button>
              : <Button size="lg" block className="rs-share" data-testid="fc-see-results" icon={<Crown size={20} />} onClick={() => duel.onSeeResults?.()}>{t('看排名', 'See standings')}</Button>}
          </div>
        </div>
      )}

      {phase === 'done' && !duel && (
        <div className="mg-card-panel rs-card" data-testid="sq-done">
          <div className="rs-head">
            {newRecord
              ? <Crown size={44} className="rs-head-icon bounce" aria-hidden="true" />
              : <Star size={40} className="rs-head-icon" fill="currentColor" aria-hidden="true" />}
            <h3>{beatChallenger ? t('挑戰成功！', 'Challenge won!') : t('全部配對完成！', 'All matched!')}</h3>
            {levelChange && !leveledUp && <div className="rs-head-sub" data-testid="sq-level-msg">{levelMsg}</div>}
          </div>
          {leveledUp && (
            <div className="sq-levelup" data-testid="sq-levelup" role="status">
              <div className="sq-levelup-title">{t('🎊 升級了！🎊', '🎊 Level up! 🎊')}</div>
              <div className="sq-levelup-body">
                {t('連續兩局全對，太棒了！現在是', 'Two perfect rounds in a row — well done! You are now at')}
                {' '}<span className={`sq-level lv${level} on`}>{lvName(level)}</span>
              </div>
            </div>
          )}
          <ResultRef t={t} reference={title}>
            {(game.verses || []).map((v, i) => (
              <p key={v.reference || i}>
                {(game.verses || []).length > 1 && <small>{v.reference}</small>}
                <span className={i % 2 === 0 ? 'rs-ph-a' : 'rs-ph-b'}>{v.text}</span>
              </p>
            ))}
          </ResultRef>
          {finalScore && (
            <ResultScore
              t={t}
              score={finalScore.total}
              record={newRecord}
              prevBest={prevBest}
              best={bests[pair]?.score || 0}
              testId="sq-final-score"
              chips={[
                t('起始 {n}', 'Start {n}').replace('{n}', finalScore.start),
                t('時間 −{n}', 'Time −{n}').replace('{n}', finalScore.timeCost),
                t('按錯 {n}', 'Misses {n}').replace('{n}', finalScore.missCost > 0 ? `−${finalScore.missCost}` : 0),
                ...(hints > 0 ? [t('提示 −{n}', 'Hints −{n}').replace('{n}', finalScore.hintCost)] : []),
              ]}
              note={(
                <span data-testid="sq-final-time">
                  {formatClock(elapsed)}
                  {hints > 0 && ` ${t('（含提示 +{n} 秒）', '(incl. hints +{n}s)').replace('{n}', hints * (HINT_PENALTY_MS / 1000))}`}
                  {' · '}{t('剩 {n} 顆心', '{n} hearts left').replace('{n}', hearts)}
                  {finalScore.floored && ` · ${t('分數最低 0 分', 'Score stops at 0')}`}
                </span>
              )}
            />
          )}
          <div className="sq-levels" data-testid="sq-levels" aria-label={`${t('程度', 'Level')}: ${lvName(level)}`}>{renderLevelDots(level)}</div>
          {challenge && finalScore && (beatChallenger ? (
            <div className="sq-challenge-won" data-testid="sq-challenge-won" role="status">
              <div className="sq-challenge-title">
                {t('你超越了 {name} 的 {n} 分！', 'You beat {name}’s {n} points!').replace('{name}', challenge.name).replace('{n}', challenge.best)}
              </div>
              {challengeNote?.notified && (
                <div className="sq-challenge-body" data-testid="sq-challenge-notified">{t('已經通知 {name} 了', 'We let {name} know').replace('{name}', challenge.name)}</div>
              )}
            </div>
          ) : (
            <p className="sq-lvmsg" data-testid="sq-challenge-short">
              {t('還差 {d} 分就超越 {name} 的 {n} 分，再試一次！', '{d} more points to beat {name}’s {n} — try again!')
                .replace('{d}', challenge.best - finalScore.total + 1).replace('{name}', challenge.name).replace('{n}', challenge.best)}
            </p>
          ))}
          <div className="rs-actions">
            {onShare && (
              <ResultShareButton
                t={t}
                kind={beatChallenger ? 'back' : newRecord ? 'record' : 'plain'}
                testId={beatChallenger ? 'sq-challenge-back' : 'sq-share-done'}
                onClick={() => openShare(finalScore?.total || 0)}
              />
            )}
            <div className="rs-row">
              {canBoard && <ResultBoardButton t={t} rank={rankOf(boardData?.alltime, myName)} testId="sq-board" onClick={() => setBoardOpen(true)} />}
              <Button icon={<ChevronLeft size={18} />} data-testid="sq-to-pick" onClick={backToPick}>{t('換語言', 'Change language')}</Button>
            </div>
            {/* 下一局的目標：黃色大按鈕放最下面（瑞爸 2026-12-21：比排行榜明顯） */}
            <Button size="lg" block className="rs-share" icon={<RotateCcw size={20} />} data-testid="sq-again" onClick={deal}>
              {replayLabel(t, {
                challenger: challenge && !beatChallenger ? challenge.name : '',
                levelUpTo: levelChange === 'half' ? lvName(level + 1) : '',
                record: newRecord,
                best: bests[pair]?.score || 0,
              })}
            </Button>
          </div>
          {boardOpen && (
            <MatchLeaderboardModal
              t={t} title={title} scope={boardScope} myName={myName} posted={!!scorePost}
              pending={scorePost}
              data={boardData}
              onLogin={onLogin}
              onShare={onShare ? () => { setBoardOpen(false); openShare(finalScore?.total || 0); } : null}
              pairText={(code) => code.split('-').map(langName).join(' ↔ ')}
              onClose={() => setBoardOpen(false)}
            />
          )}
        </div>
      )}

      {share && <WordCardShareModal t={t} share={share} onClose={() => setShare(null)} />}

      {strongCard && (
        // Strong's 卡片開著：Modal 本體 portal 到頁面根，但 React 事件仍沿這棵樹往上冒——這一層把它擋住，
        // 點卡片外面（關掉卡片）才不會被 .mg-overlay 當成「點其他地方看結果」。
        <div className="sq-strong-wrap" onClick={(e) => e.stopPropagation()}>
          <StrongCard
            t={t}
            strong={strongCard.strong}
            word={strongCard.word}
            cardLang={strongCard.lang}
            uiLang={uiLang}
            onClose={() => setStrongCard(null)}
            onOpen={(s) => setStrongCard({ strong: s, word: '', lang: '' })}
          />
        </div>
      )}
    </div>
  );
}
