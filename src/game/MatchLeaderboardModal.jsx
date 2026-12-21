// 字卡遊戲排行榜（瑞爸 2026-11-27 裁示）：這段經文（或經文組）的字卡成績，今天／30 天／歷史三個榜，
// 標籤是語言對。畫面是共用的 ScoreBoardModal（2026-12-20 統一結算頁）。
// data：結算頁已經載好的榜（字卡結算頁先載好，按鈕上才寫得出名次）；沒給就自己載（對戰還是這樣）。
import { useEffect, useState } from 'react';
import { fetchMatchBoard } from '../lib/matchBoardApi.js';
import ScoreBoardModal from './ScoreBoardModal.jsx';

export default function MatchLeaderboardModal({ t, title, scope, myName, pending, pairText, posted, data = null, onLogin = null, onShare = null, onClose }) {
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (data) return undefined;
    let alive = true;
    // 先等這一局的成績送出，榜上才看得到自己剛剛的分數。
    Promise.resolve(pending).catch(() => {}).then(() => fetchMatchBoard(scope)).then((d) => { if (alive) setLoaded(d); });
    return () => { alive = false; };
  }, [scope, pending, data]);

  const note = posted || onLogin ? '' : t('設定玩家名字後，字卡成績才會上排行榜', 'Set a player name to put your word-card scores on the leaderboard');
  return (
    <ScoreBoardModal
      t={t}
      subtitle={`${title} · ${t('字卡遊戲', 'Word cards')}`}
      data={data || loaded}
      myName={myName}
      tagText={(e) => (e.mode ? pairText(e.mode) : '')}
      onLogin={posted ? null : onLogin}
      note={note}
      onShare={onShare}
      onClose={onClose}
      testId="fc-leaderboard"
      tabPrefix="fc-lb"
    />
  );
}
