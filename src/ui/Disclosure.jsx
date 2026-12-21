// Disclosure — a section that starts as one title row and opens on tap
// (園子: 我參加的讀經比賽 / 我的經文 / 我推薦的朋友).
//   title, icon, count: what the title row shows (count = a small badge)
//   storageKey: remembers open/closed on this device (verserain_open_<key>)
//   openSignal: truthy when it mounts, or changing to a new truthy value,
//               opens it (e.g. 「看我的樹」 after a game)
// Closed sections don't render their children, so a long list costs nothing
// until it is opened.
import { useState } from 'react';

const storeKey = (key) => `verserain_open_${key}`;
function readOpen(key, fallback) {
  if (!key) return fallback;
  try {
    const v = localStorage.getItem(storeKey(key));
    return v === null ? fallback : v === '1';
  } catch { return fallback; }
}

export default function Disclosure({ title, icon = null, count = null, storageKey = '', defaultOpen = false, openSignal = null, testId, className = '', children }) {
  const [open, setOpen] = useState(() => (openSignal ? true : readOpen(storageKey, defaultOpen)));
  const toggle = (next) => {
    setOpen(next);
    if (storageKey) { try { localStorage.setItem(storeKey(storageKey), next ? '1' : '0'); } catch { /* storage off */ } }
  };
  // A new openSignal opens it (adjusting state while rendering, not in an effect).
  const [seenSignal, setSeenSignal] = useState(openSignal);
  if (openSignal !== seenSignal) {
    setSeenSignal(openSignal);
    if (openSignal && !open) setOpen(true);
  }
  return (
    <section className={['ui-disclosure', open && 'is-open', className].filter(Boolean).join(' ')} data-testid={testId}>
      <button type="button" className="ui-disclosure__head" aria-expanded={open} onClick={() => toggle(!open)}>
        {icon && <span className="ui-disclosure__icon" aria-hidden="true">{icon}</span>}
        <span className="ui-disclosure__title">{title}</span>
        {count !== null && count !== undefined && <span className="ui-disclosure__count">{count}</span>}
        <span className="ui-disclosure__chevron" aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="ui-disclosure__body">{children}</div>}
    </section>
  );
}
