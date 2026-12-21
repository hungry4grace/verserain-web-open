// Streak milestones — the garden celebrates a run of consecutive days:
// day 3 the trees bloom, day 7 they bear fruit, day 14 a new tree joins,
// day 30 the rainbow tree. The streak number itself already shows on the
// today page and in the garden; this module decides which badge a streak
// has earned, what comes next, and which milestone still needs its
// once-per-run celebration.
export const STREAK_MILESTONES = [
  { days: 3, emoji: '🌸', zh: '開花', en: 'burst into bloom' },
  { days: 7, emoji: '🍎', zh: '結出果子', en: 'bear fruit' },
  { days: 14, emoji: '🌲', zh: '長新樹', en: 'grow a new tree' },
  { days: 30, emoji: '🌈', zh: '彩虹樹', en: 'the rainbow tree' },
];
// The badge the streak has earned right now (highest milestone ≤ streak).
export function reachedMilestone(streak) {
  let reached = null;
  for (const ms of STREAK_MILESTONES) {
    if (streak >= ms.days) reached = ms;
  }
  return reached;
}
// The next milestone ahead, or null once the rainbow tree is earned.
export function nextMilestone(streak) {
  return STREAK_MILESTONES.find((ms) => ms.days > streak) || null;
}
// Celebrate each milestone once per run — and only ONE card at a time: a
// veteran who is already past several milestones (a 74-day streak meeting
// this feature for the first time) is greeted ONCE with the highest badge
// they have earned, not four times on four consecutive visits. The caller
// stores the returned milestone's day count, which marks every lower one
// celebrated too. When a run breaks (streak drops below it), the counter
// resets so the next run celebrates again.
// A streak can never shrink within one calendar day (it is derived from the
// activity history, which only grows), so a lower number seen on the day of
// the celebration is partial data still syncing — not a broken run. Without
// this guard a page load that briefly shows streak=1 before the cloud garden
// arrives would reset the counter and re-celebrate on every visit.
const KEY = 'verserain_streak_celebrated';
const DAY_KEY = 'verserain_streak_celebrated_day';
export function loadCelebrated(storage) {
  try { return Number(storage.getItem(KEY) || 0) || 0; } catch { return 0; }
}
export function saveCelebrated(storage, days, today = '') {
  try {
    storage.setItem(KEY, String(days));
    if (today) storage.setItem(DAY_KEY, today);
  } catch { /* storage off */ }
}
export function resetCelebrationIfBroken(storage, streak, today = '') {
  if (streak >= loadCelebrated(storage)) return;
  let day = '';
  try { day = storage.getItem(DAY_KEY) || ''; } catch { /* storage off */ }
  if (today && day === today) return; // same day: still loading, not a break
  saveCelebrated(storage, 0);
}
// The highest milestone this streak has reached that has not been
// celebrated yet, or null when there is nothing new to celebrate.
export function pendingCelebration(streak, celebrated) {
  let highest = null;
  for (const ms of STREAK_MILESTONES) {
    if (ms.days <= streak) highest = ms;
  }
  return highest && highest.days > celebrated ? highest : null;
}
