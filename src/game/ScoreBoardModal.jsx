// 結算頁的排行榜（瑞爸 2026-12-20）：結算頁只放一顆「排行榜 第 N 名」按鈕，按了才打開這個。
// 經文雨／九宮格和字卡遊戲共用：今天／30 天／歷史三個榜，自己那一列標出來，標籤是模式或語言對。
// data＝{ daily, monthly, alltime }（null＝還在載）。onLogin：沒登入時最上面一句「登入後成績才會上榜」＋登入
// （取代以前結算頁的暱稱表單）。onShare：底下再放一顆分享。
import { useState } from 'react';
import { Share2, Trophy } from 'lucide-react';
import { Button, Modal } from '../ui/index.js';
import './resultScreen.css';

const TABS = [
  ['daily', '今天', 'Today'],
  ['monthly', '30天 (本月)', '30 days (Month)'],
  ['alltime', '歷史', 'All-Time'],
];

export default function ScoreBoardModal({ t, subtitle, data, myName, tagText = () => '', onLogin = null, note = '', onShare = null, onClose, testId = 'score-board', tabPrefix = 'score-board' }) {
  const [tab, setTab] = useState('alltime');
  const list = data && Array.isArray(data[tab]) ? data[tab] : [];
  return (
    <Modal
      open
      onClose={onClose}
      closeLabel={t('關閉', 'Close')}
      testId={testId}
      title={<span className="mg-lb-title"><Trophy size={20} /> {t('排行榜', 'Leaderboard')}</span>}
    >
      <p className="mg-lb-sub">{subtitle}</p>
      {onLogin && (
        <div className="mg-lb-login" data-testid={`${tabPrefix}-login`}>
          <span>{t('登入後成績才會上榜', 'Log in to put your scores on the leaderboard')}</span>
          <Button size="sm" onClick={onLogin}>{t('登入', 'Log in')}</Button>
        </div>
      )}
      <div className="mg-lb-tabs" role="tablist">
        {TABS.map(([id, zh, en]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`mg-lb-tab${tab === id ? ' on' : ''}`} data-testid={`${tabPrefix}-tab-${id}`} onClick={() => setTab(id)}>
            {t(zh, en)}
          </button>
        ))}
      </div>
      {!data ? (
        <p className="mg-lb-empty">{t('載入排行榜中...', 'Loading Leaderboard...')}</p>
      ) : list.length ? (
        <ol className="mg-lb-list" data-testid={`${tabPrefix}-list`}>
          {list.map((e, i) => {
            const tag = tagText(e);
            return (
              <li key={e.name} className={`mg-lb-row${myName && e.name === myName ? ' me' : ''}`}>
                <span className={`mg-lb-rank r${i + 1}`}>{i + 1}</span>
                <span className="mg-lb-name">{e.name}</span>
                {tag && <span className="mg-lb-tag">{tag}</span>}
                <b className="mg-lb-score">{e.score}</b>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mg-lb-empty">{t('尚無排行紀錄，趕緊成為第一位吧！', 'No records yet. Be the first!')}</p>
      )}
      {note && <p className="mg-lb-note">{note}</p>}
      {onShare && (
        <Button block className="mg-lb-share" icon={<Share2 size={18} />} data-testid={`${tabPrefix}-share`} onClick={onShare}>
          {t('分享成績，找人來追你', 'Share your score — see who can catch you')}
        </Button>
      )}
    </Modal>
  );
}
