import React from 'react';

// 字卡遊戲「找人一起比賽」的即時比分板。
// 顯示房間裡每個人的累積分數與這一版配了幾組；資料來自房間狀態（每 100ms 更新）。
// 顏色都在 flashcardMatch.css（CLEAN_FILES：JSX 不寫色碼）。
export default function MatchDuelScoreboard({ t, players = [], pairs, myClientId }) {
  const rows = (Array.isArray(players) ? players : []).filter(Boolean);
  if (!rows.length) return null;
  return (
    <div className="mg-duel" data-testid="fc-duel-board" aria-label={t('即時比分', 'Live score')}>
      {rows.map((p) => {
        const me = p.id === myClientId;
        const matched = Math.min(pairs, Number(p.seqIndex) || 0);
        const off = p.connected === false;
        // 已離開的人一律標「已離開」：棄權（中途按離開）也會送出「完成」訊息，但對手看到的應該是離開，不是完成。
        return (
          <div key={p.id} className={`mg-duel-row${me ? ' me' : ''}`} data-testid="fc-duel-row" data-score={Math.max(0, Number(p.score) || 0)}>
            <span className="mg-duel-name">
              {p.name}
              {me ? <i className="mg-duel-you">{t('(你)', '(You)')}</i> : null}
              {off ? <i className="mg-duel-off">{t('已離開', 'Left')}</i> : null}
            </span>
            <span className="mg-duel-state">
              {off ? '' : p.isFinished ? t('完成！', 'Done!') : `${matched}/${pairs} ${t('組', 'pairs')}`}
            </span>
            <b className="mg-duel-score">{String(Math.max(0, Number(p.score) || 0)).padStart(6, '0')}</b>
          </div>
        );
      })}
    </div>
  );
}
