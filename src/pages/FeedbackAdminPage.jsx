// 「我的 → 管理 → 回饋列表」（瑞爸 2026-11-27）：看使用者從「回報問題／許願」送來的
// 回饋（文字＋截圖），標記看過了沒。管理員 email ＋ 管理員密鑰（ADMIN_TOKEN，跟獎勵管理
// 同一個）才讀得到；每天的 AI 評估（.claude/skills/feedback-triage）也會把評估過的標成已看過。
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bug, Check, ExternalLink, RotateCcw, Sparkles } from 'lucide-react';
import { Button, toast } from '../ui';
import { newestFirst, shortDevice, taipeiTime } from '../lib/feedbackAdmin.js';
import './feedbackAdmin.css';

const ISSUE_BASE = 'https://github.com/hungry4grace/verserain-web/issues/';

// 截圖要帶 header 才讀得到 → 用 fetch 抓成 blob 再顯示。
function Shot({ t, id, i, headers, query }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let alive = true;
    let made = '';
    fetch(`/api/feedback?id=${encodeURIComponent(id)}&shot=${i}&${query}`, { headers })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (b && alive) { made = URL.createObjectURL(b); setUrl(made); } })
      .catch(() => {});
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [id, i, headers, query]);
  if (!url) return <span className="fba-shot fba-shot--empty" aria-hidden="true" />;
  return (
    <a className="fba-shot" href={url} target="_blank" rel="noreferrer" title={t('看大圖', 'Open full size')}>
      <img src={url} alt={t('截圖 {n}', 'Screenshot {n}').replace('{n}', String(i + 1))} />
    </a>
  );
}

export default function FeedbackAdminPage({ t, adminToken, saveAdminToken, userEmail, isSuperAdmin, setMainTab }) {
  const [filter, setFilter] = useState('new'); // 'new' | 'all'
  const [state, setState] = useState({ loading: false, items: [], error: '' });
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState('');

  const query = `adminEmail=${encodeURIComponent(userEmail || '')}`;
  const headers = useMemo(() => (adminToken ? { 'X-Admin-Token': adminToken } : {}), [adminToken]);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const r = await fetch(`/api/feedback?${filter === 'new' ? 'status=new&' : ''}limit=100&${query}`, { headers });
      if (r.status === 401 || r.status === 403) { setState({ loading: false, items: [], error: 'token' }); return; }
      if (r.status === 503) { setState({ loading: false, items: [], error: 'setup' }); return; }
      const data = await r.json();
      setState({ loading: false, items: newestFirst(data.items || []), error: '' });
    } catch {
      setState({ loading: false, items: [], error: 'network' });
    }
  }, [filter, query, headers]);

  useEffect(() => { if (isSuperAdmin) load(); }, [isSuperAdmin, load, reload]);

  const mark = async (item, status) => {
    setBusy(item.id);
    try {
      const r = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'mark', adminEmail: userEmail, ids: [item.id], status }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setState((s) => ({
        ...s,
        items: filter === 'new' && status !== 'new'
          ? s.items.filter((x) => x.id !== item.id)
          : s.items.map((x) => (x.id === item.id ? { ...x, status } : x)),
      }));
    } catch {
      toast.error(t('更新失敗，請再試一次', 'Could not update — please try again'));
    } finally {
      setBusy('');
    }
  };

  const errorText = {
    token: t('管理員密鑰錯誤或未填', 'Admin token missing or wrong'),
    setup: t('伺服器還沒設定好（ADMIN_TOKEN／FEEDBACK_TOKEN）', 'The server is not set up yet (ADMIN_TOKEN / FEEDBACK_TOKEN)'),
    network: t('讀取失敗，請再試一次', 'Could not load — please try again'),
  }[state.error];

  return (
    <div className="fba-page" data-testid="feedback-admin">
      <div className="fba-head">
        <h1><Bug size={26} aria-hidden="true" /> {t('回饋列表', 'Feedback list')}</h1>
        <Button variant="text" size="sm" icon={<ArrowLeft size={16} />} onClick={() => setMainTab('advanced')}>{t('返回', 'Back')}</Button>
      </div>

      {!isSuperAdmin ? (
        <p className="fba-empty">{t('僅限管理員', 'Admins only')}</p>
      ) : (
        <>
          <div className={`fba-token${state.error === 'token' ? ' is-error' : ''}`}>
            <label htmlFor="fba-token">🔑 {t('管理員密鑰', 'Admin token')}</label>
            <input id="fba-token" type="password" value={adminToken} onChange={(e) => saveAdminToken(e.target.value)} placeholder="ADMIN_TOKEN" autoComplete="off" />
            <Button variant="secondary" size="sm" icon={<RotateCcw size={16} />} onClick={() => setReload((n) => n + 1)} loading={state.loading}>{t('重新載入', 'Reload')}</Button>
          </div>

          <div className="fba-filters" role="tablist">
            <button type="button" role="tab" aria-selected={filter === 'new'} className={filter === 'new' ? 'on' : ''} onClick={() => setFilter('new')} data-testid="fba-filter-new">{t('未看過', 'Unread')}</button>
            <button type="button" role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')} data-testid="fba-filter-all">{t('全部', 'All')}</button>
          </div>

          {errorText && <p className="fba-error" role="alert">{errorText}</p>}
          {!state.error && !state.loading && state.items.length === 0 && (
            <p className="fba-empty">{filter === 'new' ? t('沒有未看過的回饋 🎉', 'No unread feedback 🎉') : t('還沒有回饋', 'No feedback yet')}</p>
          )}

          <ul className="fba-list">
            {state.items.map((it) => (
              <li key={it.id} className="fba-card" data-testid="fba-card">
                <div className="fba-card-head">
                  <span className={`fba-kind fba-kind--${it.kind}`}>
                    {it.kind === 'wish' ? <Sparkles size={14} aria-hidden="true" /> : <Bug size={14} aria-hidden="true" />}
                    {it.kind === 'wish' ? t('許願', 'Wish') : t('問題', 'Problem')}
                  </span>
                  <time dateTime={it.createdAt}>{taipeiTime(it.createdAt)}</time>
                  {it.status === 'triaged' && <span className="fba-done">✓ {t('已看過', 'Read')}</span>}
                </div>
                <p className="fba-text">{it.text}</p>
                {it.shots > 0 && (
                  <div className="fba-shots">
                    {Array.from({ length: it.shots }, (_, i) => <Shot key={i} t={t} id={it.id} i={i} headers={headers} query={query} />)}
                  </div>
                )}
                <dl className="fba-meta">
                  <dt>{t('送出者', 'From')}</dt><dd>{it.playerName || t('訪客', 'Guest')}{it.contact ? ` · ${it.contact}` : ''}</dd>
                  <dt>{t('畫面', 'Screen')}</dt><dd>{it.page || '—'}</dd>
                  <dt>{t('裝置', 'Device')}</dt><dd>{shortDevice(it.userAgent)}{it.viewport ? ` · ${it.viewport}` : ''}</dd>
                  <dt>{t('版本', 'Version')}</dt><dd>v{it.appVersion || '?'} · {it.version || '—'} · {it.uiLang || '—'}</dd>
                </dl>
                <div className="fba-actions">
                  {it.issue ? (
                    <a href={`${ISSUE_BASE}${it.issue}`} target="_blank" rel="noreferrer" className="fba-issue">
                      <ExternalLink size={14} aria-hidden="true" /> {t('AI 評估 #{n}', 'AI review #{n}').replace('{n}', String(it.issue))}
                    </a>
                  ) : <span />}
                  {it.status === 'triaged'
                    ? <Button variant="text" size="sm" loading={busy === it.id} onClick={() => mark(it, 'new')}>{t('改回未看過', 'Mark unread')}</Button>
                    : <Button variant="secondary" size="sm" icon={<Check size={16} />} loading={busy === it.id} onClick={() => mark(it, 'triaged')} data-testid="fba-mark">{t('標為已看過', 'Mark as read')}</Button>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
