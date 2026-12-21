// 「一起玩」頁的全站字卡排行榜（瑞爸 2026-12-03 裁示）：放在「個人累積點數排行榜」底下，
// 每一種語言配對一份榜（切換鈕），時間跟著上面的本日／本月／歷史總榜。
// 欄位：名次、玩家名稱、累積點數（各段經文最高分加總，只有破紀錄才加）、玩過幾段。
// 資料：src/lib/matchBoardApi.js（fetchMatchGlobal）→ api/match-global.js；
// 排序／分頁規則：src/lib/matchGlobalBoard.js。顏色都在 matchGlobalBoard.css。
import { useEffect, useState } from 'react';
import { Crown, Hourglass, Trophy } from 'lucide-react';
import { fetchMatchGlobal } from '../lib/matchBoardApi.js';
import { pickPair, pageOf } from '../lib/matchGlobalBoard.js';
import { langName } from '../lib/matchDuel.js';
import './matchGlobalBoard.css';

const RANK_CLASS = ['mgb-rank-0', 'mgb-rank-1', 'mgb-rank-2'];
const EMPTY_ROWS = [];

export default function MatchGlobalBoard({ t, tab, playerName, onViewGarden }) {
  const [pairs, setPairs] = useState([]);
  const [pairsLoading, setPairsLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [boards, setBoards] = useState({});
  const [pages, setPages] = useState({});

  useEffect(() => {
    let alive = true;
    fetchMatchGlobal().then((d) => { if (!alive) return; setPairs(d.pairs); setPairsLoading(false); });
    return () => { alive = false; };
  }, []);

  const pair = pickPair(selected, pairs);
  useEffect(() => {
    if (!pair || boards[pair]) return;
    let alive = true;
    fetchMatchGlobal(pair).then((d) => { if (alive) setBoards((b) => ({ ...b, [pair]: d })); });
    return () => { alive = false; };
  }, [pair, boards]);

  const pairTitle = (code) => code.split('-').map((l) => langName(l, t)).join(' ↔ ');
  const pageKey = `${tab}|${pair}`;
  const page = pages[pageKey] || 1;
  const rows = (pair && boards[pair] && boards[pair][tab]) || EMPTY_ROWS;
  const loading = pairsLoading || (!!pair && !boards[pair]);
  const { rows: shown, pages: totalPages } = pageOf(rows, page);
  const turn = (next) => setPages((p) => ({ ...p, [pageKey]: next }));

  let body;
  if (loading) {
    body = <tr><td colSpan="4" className="mgb-cell"><span className="mgb-loading"><Hourglass size={16} /> {t('載入中...', 'Loading...')}</span></td></tr>;
  } else if (!pairs.length) {
    body = <tr><td colSpan="4" className="mgb-cell">{t('尚無字卡排行紀錄，玩一局字卡遊戲就會出現', 'No word-card records yet. Play a round of word cards and it will show up here.')}</td></tr>;
  } else if (!shown.length) {
    body = <tr><td colSpan="4" className="mgb-cell">{t('目前尚無紀錄', 'No records yet')}</td></tr>;
  } else {
    body = shown.map((row, i) => {
      const idx = (page - 1) * 10 + i;
      return (
        <tr key={row.name} className="leaderboard-row">
          <td className={`mgb-rank ${idx < 3 ? RANK_CLASS[idx] : ''}`}>#{idx + 1}</td>
          <td className="mgb-name">
            <button type="button" className="leaderboard-name" title={t('點擊查看此玩家的園地', "Click to view this player's garden")} onClick={() => onViewGarden(row.name)}>{row.name}</button>
            {row.name === playerName && <Crown size={14} className="mgb-crown" />}
          </td>
          <td className="leaderboard-num mgb-total">{(row.total || 0).toLocaleString()}</td>
          <td className="leaderboard-num mgb-scopes">{row.scopes || 0}</td>
        </tr>
      );
    });
  }

  return (
    <div className="leaderboard-card mgb" data-testid="match-global-board">
      <h2 className="mgb-title">
        <Trophy className="mgb-trophy" /> {t('字卡遊戲排行榜', 'Word Cards Leaderboard')}
      </h2>
      {pairs.length > 0 && (
        <div className="mgb-pairs" role="group" aria-label={t('字卡遊戲排行榜', 'Word Cards Leaderboard')}>
          {pairs.map((p) => (
            <button key={p} type="button" className={`mgb-chip${p === pair ? ' is-on' : ''}`} aria-pressed={p === pair} data-testid="mgb-chip" data-pair={p} onClick={() => setSelected(p)}>{pairTitle(p)}</button>
          ))}
        </div>
      )}
      <table className="leaderboard-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr className="mgb-head">
            <th style={{ width: '50px' }}><Trophy size={18} /></th>
            <th>{t('玩家名稱', 'Player Name')}</th>
            <th className="leaderboard-num">{t('累積點數', 'Total Points')}</th>
            <th className="leaderboard-num">{t('玩過幾段', 'Passages Played')}</th>
          </tr>
        </thead>
        <tbody>
          {body}
        </tbody>
      </table>
      {totalPages > 1 && (
        <div className="mgb-pager">
          <button type="button" className="mgb-page" disabled={page <= 1} onClick={() => turn(Math.max(1, page - 1))}>{t('上一頁', 'Prev')}</button>
          <span className="mgb-pageinfo">{page} / {totalPages}</span>
          <button type="button" className="mgb-page" disabled={page >= totalPages} onClick={() => turn(Math.min(totalPages, page + 1))}>{t('下一頁', 'Next')}</button>
        </div>
      )}
    </div>
  );
}
