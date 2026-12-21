import { useCallback, useState } from 'react';
import { readReferenceEnabled, writeReferenceEnabled } from './readAloudPrefs.js';

// 「讀經文出處」 on/off as the listener set it in the player's 朗讀設定.
// Read from localStorage once at mount; written only when the listener chooses.
export function useReadReference() {
  const [on, setOn] = useState(() => readReferenceEnabled());
  const choose = useCallback((next) => {
    setOn(!!next);
    writeReferenceEnabled(!!next);
  }, []);
  return [on, choose];
}
