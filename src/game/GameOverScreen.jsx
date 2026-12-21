// 經文雨／九宮格（還有遮字、語音）的結算頁。統一結算頁（瑞爸 2026-12-20）：和字卡遊戲同一套版面——
// ✕ 離開 → 慶祝 → 出處按鈕（點了才看經文）→ 分數卡 → 金色分享 → 藍色繼續玩 → 排行榜按鈕（寫名次，按了才看榜）。
// 「回到主頁」拿掉了，離開只用左上角 ✕（從朗讀進來的，✕ 一樣回到朗讀：quitGame 會處理）。
// 結算頁的暱稱表單拿掉了：沒登入的人在排行榜裡看到「登入後成績才會上榜」＋登入。
// onShare：回傳分享連結——經文雨／九宮格是挑戰連結（/vc，第二階段），其他模式是一般邀請連結；沒登入、學生模式不給＝沒有分享鈕。
// challenge：從別人的挑戰連結進來、這一局是同一節同一模式時 { name, best }——超越了是金色橫幅＋「回敬挑戰」，
// 沒超越是一行「還差 N 分」；challengeNote＝伺服器的回應（{ notified, … }）。
import { useState } from 'react';
import { Crown, RotateCcw, SkipForward, Star, TreePine, Trophy, TrendingUp } from 'lucide-react';
import { Button } from '../ui';
import { formatVerseReferenceForDisplay } from '../lib/verseDisplay.js';
import { rankOf, replayLabel, scoreMultiplier, verseModeName } from '../lib/resultScreen.js';
import { ResultBoardButton, ResultRef, ResultScore, ResultShareButton, ResultTop } from './ResultParts.jsx';
import ScoreBoardModal from './ScoreBoardModal.jsx';
import WordCardShareModal from './WordCardShareModal.jsx';

export default function GameOverScreen({ t, studentMode = false, openGardenTree, reviewStats = { missed: [], hinted: [], expired: [] }, chunkLevel = 0, chunkLevelOverride = null, chunkOutcome = null, isPractice = false, onReplaySame = null, onReplayHarder = null, onShare = null, onLogin = null, challenge = null, challengeNote = null, prevBest = 0, bestScore = 0, activePhrases, activeVerse, campaignQueue, isAutoPlay = false, isFailed, isFlawless, isNewHighScore, isSubmittingScore, leaderboard, nextVerse, playerName, playMode, playNextVerse, pureBaseScore, quitGame, readerReturnRef, score, setActiveVerse, setCampaignQueue, setGameState, setMainTab, startGame, timeBonus, version }) {
  const [boardOpen, setBoardOpen] = useState(false);
  const [share, setShare] = useState(null);
  const shownLevel = chunkLevelOverride ?? chunkLevel;
  const modeName = verseModeName(playMode, t);
  const reference = formatVerseReferenceForDisplay(activeVerse.reference, version);
  const beatChallenger = !!challenge && !isFailed && !isPractice && score > challenge.best;
  const challengeSub = challenge ? t('挑戰 {name} 的 {n} 分', 'Beat {name}’s {n} points').replace('{name}', challenge.name).replace('{n}', challenge.best) : '';
  const levelSub = playMode === 'mask_solo'
    ? (shownLevel > 0 ? t('遮字 {n}', 'Mask {n}').replace('{n}', String(shownLevel)) : '')
    : (shownLevel > 0 ? t('難度 {n}', 'Difficulty {n}').replace('{n}', String(shownLevel)) : '');
  const topSub = [levelSub, challengeSub].filter(Boolean).join(' · ');

  const missedSet = new Set(reviewStats?.missed || []);
  const hintedSet = new Set(reviewStats?.hinted || []);
  const hasReview = !isPractice && (missedSet.size > 0 || hintedSet.size > 0);
  const phrases = (activePhrases || []).map((phrase, idx) => (
    <span key={idx} className={idx % 2 === 0 ? 'rs-ph-a' : 'rs-ph-b'}>{phrase}{' '}</span>
  ));
  const reviewBlock = hasReview ? (
    <div className="rs-review" data-testid="verse-review">
      <div className="rs-review-title">{t('複習你錯過的部分', 'Review what you missed')}</div>
      <div className="rs-review-text">
        {activePhrases.map((phrase, idx) => (
          <span key={idx} className={missedSet.has(idx) ? 'missed' : hintedSet.has(idx) ? 'hinted' : idx % 2 === 0 ? 'rs-ph-a' : 'rs-ph-b'}>{phrase}{' '}</span>
        ))}
      </div>
      <div className="rs-review-key">
        <span className="missed">■ {t('答錯或錯過', 'Missed')}</span>
        <span className="hinted">■ {t('用過提示', 'Hinted')}</span>
      </div>
    </div>
  ) : null;
  const chunkNote = !isPractice && chunkOutcome ? (
    <p data-testid="chunk-outcome" className={`rs-msg${chunkOutcome.promoted ? ' up' : chunkOutcome.demoted ? ' down' : ''}`}>
      {chunkOutcome.promoted
        ? t('下次重玩這節會是難度{n}', 'Next repeat of this verse will be difficulty {n}').replace('{n}', String(chunkOutcome.nextLevel))
        : chunkOutcome.demoted
          ? t('下次重玩這節會回到難度{n}', 'Next repeat of this verse goes back to difficulty {n}').replace('{n}', String(chunkOutcome.nextLevel))
          : t('這節目前的難度是{n}', 'This verse is currently difficulty {n}').replace('{n}', String(chunkOutcome.level))}
    </p>
  ) : null;
  const practiceNote = isPractice ? (
    <p data-testid="practice-done" className="rs-msg">{t('錯句練習完成（不計分）', 'Missed-phrase practice done (no score)')}</p>
  ) : null;

  const inCampaign = campaignQueue !== null;
  const nextRound = () => {
    setActiveVerse(campaignQueue[0]);
    setCampaignQueue(campaignQueue.slice(1));
    setTimeout(() => startGame(false, campaignQueue[0]), 50);
  };
  // 「再玩」寫出下一局的目標（同難度重玩；難度在標題列）：再試一次／再戰 小明／挑戰更高分／挑戰最高分 N。
  const replayGoal = replayLabel(t, {
    failed: isFailed,
    challenger: challenge && !beatChallenger ? challenge.name : '',
    record: isNewHighScore,
    best: bestScore,
  });
  // 下一局的目標（黃色大按鈕，放最下面——瑞爸 2026-12-21：比排行榜明顯）：同難度再玩；連續挑戰時是下一回合／看成績。
  const goal = { size: 'lg', block: true, className: 'rs-share' };
  const goalButton = inCampaign ? (campaignQueue.length > 0 ? (
    <Button {...goal} data-testid="result-next-round" onClick={nextRound}>{isFailed ? t('跳過', 'Skip') : t('下一回合', 'Next Round')}</Button>
  ) : (
    <Button {...goal} data-testid="result-campaign-results" onClick={() => setGameState('campaign-results')}>{isFailed ? t('查看成績', 'View Results') : t('查看最終成績', 'View Final Results')}</Button>
  )) : isPractice || !onReplaySame ? (
    <Button {...goal} icon={<RotateCcw size={20} />} onClick={() => startGame()}>{t('再玩一次', 'Play Again')}</Button>
  ) : (
    <Button {...goal} icon={<RotateCcw size={20} />} data-testid="replay-same-level" onClick={onReplaySame}>{replayGoal}</Button>
  );
  // 藍色那一排：排行榜、增加難度、下一節或看我的樹。
  const harderButton = !inCampaign && !isPractice && onReplaySame && onReplayHarder && shownLevel < 3 ? (
    <Button icon={<TrendingUp size={18} />} data-testid="replay-harder" onClick={onReplayHarder}>{t('增加難度{n}', 'Harder difficulty {n}').replace('{n}', String(Math.min(3, shownLevel + 1)))}</Button>
  ) : null;
  const nextButton = !inCampaign && nextVerse ? (
    <Button icon={<SkipForward size={18} />} data-testid={isFailed ? 'result-failed-next-verse' : 'result-next-verse'} onClick={() => playNextVerse(nextVerse)}>{t('下一節', 'Next verse')}</Button>
  ) : null;
  // 這組的最後一節：看我的樹（剛玩的那節長成一棵樹，園子會對準它）。
  const treeButton = !inCampaign && !nextVerse && !studentMode && !isFailed ? (
    <Button icon={<TreePine size={18} />} data-testid="result-see-tree" onClick={() => {
      readerReturnRef.current = null;
      quitGame();
      if (openGardenTree) openGardenTree(); else setMainTab('garden');
    }}>{t('看我的樹', 'See my tree')}</Button>
  ) : null;

  const canShare = !!onShare && !isFailed && !isPractice && score > 0;
  const openShare = () => {
    const url = onShare && onShare();
    if (url) setShare({ kind: 'verse', url, title: reference, pairText: modeName, score, name: playerName });
  };
  const showBoard = !isFailed && !isAutoPlay && !studentMode;
  const board = leaderboard && Array.isArray(leaderboard.alltime) ? leaderboard : null;
  const rank = isSubmittingScore ? 0 : rankOf(board?.alltime, playerName);
  const multiplier = scoreMultiplier(score, pureBaseScore, timeBonus);
  const chips = [
    t('基礎 {n}', 'Base {n}').replace('{n}', pureBaseScore),
    ...(timeBonus > 0 ? [t('時間 +{n}', 'Time +{n}').replace('{n}', timeBonus)] : []),
    ...(multiplier ? [t('加成 ×{n}', 'Bonus ×{n}').replace('{n}', multiplier)] : []),
  ];

  const HeadIcon = isNewHighScore || beatChallenger ? Crown : isFlawless ? Star : Trophy;
  const title = isFailed
    ? (studentMode ? t('你很棒，再試一次！', 'Great effort — try again!') : t('再接再厲！', 'Try Again!'))
    : beatChallenger ? t('挑戰成功！', 'Challenge won!')
      : isNewHighScore ? t('新高分！', 'New High Score!') : isFlawless ? t('完美無瑕！', 'Flawless!') : t('過關！', 'Cleared!');

  return (
    <div className={`rs-screen${isFailed ? ' rs-failed' : ''}`}>
      <div className={`rs-panel${isFailed ? ' failed' : isNewHighScore || isFlawless ? ' flash' : ''}`} data-testid="game-over">
        <ResultTop t={t} name={modeName} sub={topSub} onClose={quitGame} />
        <div className="rs-head">
          {!isFailed && <HeadIcon size={44} className={`rs-head-icon${isNewHighScore || beatChallenger ? ' bounce' : isFlawless ? ' flawless' : ''}`} aria-hidden="true" />}
          <h2>{title}</h2>
          {isFlawless && !isNewHighScore && !isFailed && <div className="rs-head-sub">{t('完美的順序！', 'Perfect Sequence!')}</div>}
        </div>
        <ResultRef t={t} reference={reference}>{phrases}</ResultRef>
        {!isFailed && (
          <ResultScore t={t} score={score} record={isNewHighScore} prevBest={prevBest} best={bestScore} chips={chips} testId="result-final-score" />
        )}
        {challenge && !isFailed && !isPractice && (beatChallenger ? (
          <div className="rs-won" data-testid="result-challenge-won" role="status">
            <b>{t('你超越了 {name} 的 {n} 分！', 'You beat {name}’s {n} points!').replace('{name}', challenge.name).replace('{n}', challenge.best)}</b>
            {challengeNote?.notified && <span data-testid="result-challenge-notified">{t('已經通知 {name} 了', 'We let {name} know').replace('{name}', challenge.name)}</span>}
          </div>
        ) : (
          <p className="rs-msg" data-testid="result-challenge-short">
            {t('還差 {d} 分就超越 {name} 的 {n} 分，再試一次！', '{d} more points to beat {name}’s {n} — try again!')
              .replace('{d}', challenge.best - score + 1).replace('{name}', challenge.name).replace('{n}', challenge.best)}
          </p>
        ))}
        {reviewBlock}{chunkNote}{practiceNote}
        <div className="rs-actions">
          {canShare && <ResultShareButton t={t} kind={beatChallenger ? 'back' : isNewHighScore ? 'record' : 'plain'} onClick={openShare} />}
          {!canShare && !isFailed && onLogin && !studentMode && (
            <div className="rs-signup" data-testid="result-signup">
              <p>{t('登入後，你的樹和點數會保存在所有裝置。', 'Log in to keep your trees and points on all your devices.')}</p>
              <Button variant="secondary" size="sm" className="rs-ghost" onClick={onLogin}>{t('登入', 'Log in')}</Button>
            </div>
          )}
          {(showBoard || harderButton || nextButton || treeButton) && (
            <div className="rs-row">
              {showBoard && <ResultBoardButton t={t} rank={rank} onClick={() => setBoardOpen(true)} />}
              {harderButton}{nextButton}{treeButton}
            </div>
          )}
          {goalButton}
        </div>
      </div>
      {boardOpen && (
        <ScoreBoardModal
          t={t}
          subtitle={`${reference} · ${t('經文雨／九宮格', 'Verse Rain / Square')}`}
          data={isSubmittingScore ? null : board}
          myName={playerName}
          tagText={(e) => verseModeName(e.mode, t)}
          onLogin={onLogin}
          onShare={canShare ? () => { setBoardOpen(false); openShare(); } : null}
          onClose={() => setBoardOpen(false)}
          testId="verse-leaderboard"
          tabPrefix="verse-lb"
        />
      )}
      {share && <WordCardShareModal t={t} share={share} onClose={() => setShare(null)} />}
    </div>
  );
}
