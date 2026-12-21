// 「我參加的讀經比賽」 — the reading contests this account joined, each with its
// reading progress and a 「前往閱讀」 shortcut into the contest's verse set.
// Shown near the top of the 園子 tab and at the top of the 讀經比賽 page, so a
// joined contest stays one tap away even after it drops off the
// open-for-sign-up list (ended, or its host taken off the map).
// Newest contest first; past VISIBLE_ROWS rows the list scrolls in place.
// `collapsible` (園子) shows it as one title row that opens on tap.
import { useLayoutEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Button, Disclosure } from '../ui';
import { contestPhase } from '../lib/contestInvite.js';

const VISIBLE_ROWS = 3;
const timeOf = (iso) => { const n = new Date(iso).getTime(); return Number.isFinite(n) ? n : 0; };
// Latest start date first; same start → the one created later first.
function newestFirst(list) {
  return [...(list || [])].sort((a, b) => (timeOf(b.startsAt) - timeOf(a.startsAt)) || (timeOf(b.createdAt) - timeOf(a.createdAt)));
}

export default function MyContestsList({ t, joined, contestProgress, onRead, testId, footer = null, collapsible = false, storageKey = '' }) {
  const rows = newestFirst(joined);
  if (rows.length === 0) return null;
  const title = t('我參加的讀經比賽', 'My reading contests');
  const body = <><ContestRows t={t} rows={rows} joined={joined} contestProgress={contestProgress} onRead={onRead} />{footer}</>;
  if (collapsible) {
    return <Disclosure testId={testId} title={title} icon={<BookOpen size={20} />} count={rows.length} storageKey={storageKey}>{body}</Disclosure>;
  }
  return (
    <section data-testid={testId} style={{ marginBottom: 'var(--space-5)' }}>
      <h3 style={{ margin: '0 0 var(--space-2)', color: 'var(--color-text)', fontSize: 'var(--fs-title)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <BookOpen size={20} color="var(--color-primary)" aria-hidden="true" /> {title}
        {rows.length > VISIBLE_ROWS && <span style={{ color: 'var(--color-text-2)', fontSize: 'var(--fs-small)', fontWeight: 400 }}>（{rows.length}）</span>}
      </h3>
      {body}
    </section>
  );
}

function ContestRows({ t, rows, joined, contestProgress, onRead }) {
  const listRef = useRef(null);
  const [maxHeight, setMaxHeight] = useState(null);
  // Rows vary in height (names wrap on phones), so the cap is measured: the
  // bottom edge of the third row, re-measured whenever the list resizes.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return undefined;
    const measure = () => {
      const last = el.children[VISIBLE_ROWS - 1];
      setMaxHeight(el.children.length > VISIBLE_ROWS && last ? last.offsetTop + last.offsetHeight : null);
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [joined]);
  return (
    <div ref={listRef} data-testid="my-contests-scroll" style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', maxHeight: maxHeight ?? undefined, overflowY: maxHeight ? 'auto' : undefined, paddingRight: maxHeight ? 'var(--space-1)' : undefined }}>
      {rows.map(c => {
        const p = contestProgress(c);
        const pct = p.total > 0 ? Math.min(100, Math.round(p.passed / p.total * 100)) : 0;
        const ended = contestPhase(c).phase === 'ended';
        return (
          <div key={c.id} data-testid="my-contest-row" style={{ flexShrink: 0, background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderLeft: '4px solid var(--color-primary)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-2)', flexWrap: 'wrap', color: 'var(--color-text)', fontSize: 'var(--fs-body)' }}>
              <span style={{ fontWeight: 700 }}>📖 {c.name}</span>
              <span style={{ color: 'var(--color-primary-strong)', fontWeight: 700 }}>{p.passed} / {p.total} {t('節', 'verses')}{c.completedByMe ? ' ✅' : ''}</span>
            </div>
            <div style={{ background: 'var(--color-primary-soft)', borderRadius: 'var(--radius-pill)', height: 8, overflow: 'hidden', margin: 'var(--space-2) 0' }}>
              <div style={{ width: `${pct}%`, background: 'var(--color-primary)', height: '100%' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--color-text-2)', fontSize: 'var(--fs-small)' }}>
                {[
                  ended && t('已結束', 'Ended'),
                  c.accepted && `⚔️ ${t('分數 {s}（第 {r} 名）', 'Score {s} (rank #{r})').replace('{s}', String(c.myScore || 0)).replace('{r}', c.myRank ? String(c.myRank) : '—')}`,
                ].filter(Boolean).join(' · ')}
              </span>
              <Button variant="secondary" size="sm" icon={<BookOpen size={16} />} onClick={() => onRead(c)} data-testid="my-contest-read">
                {t('前往閱讀', 'Go read')}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
