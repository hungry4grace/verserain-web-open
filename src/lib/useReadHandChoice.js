import { useCallback, useState } from 'react';
import { readReadHandChoice } from './bible.js';

// 小小手 on/off as the listener set it in 播放方式: '1' | '0' | null (never
// chose — it is on by default, see readHandOn). Written to localStorage only
// when the listener actually chooses.
export function useReadHandChoice() {
  const [choice, setChoice] = useState(readReadHandChoice);
  const choose = useCallback((on) => {
    const v = on ? '1' : '0';
    setChoice(v);
    try { localStorage.setItem('verseRainReadHand', v); } catch { /* the in-memory choice still works */ }
  }, []);
  return [choice, choose];
}
