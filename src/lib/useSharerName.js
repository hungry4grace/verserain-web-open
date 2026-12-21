// The nickname behind a referral code (the person who shared a link), or null.
import { useEffect, useState } from 'react';

const CODE_RE = /^[A-HJ-NP-Za-km-z2-9]{10}$/;

export default function useSharerName(code) {
  const [found, setFound] = useState({ code: null, name: null });
  useEffect(() => {
    if (!code || !CODE_RE.test(code)) return undefined;
    let cancelled = false;
    fetch(`/api/get-name-by-code?code=${encodeURIComponent(code)}`)
      .then(r => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled) setFound({ code, name: d?.name || null }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [code]);
  return found.code === code ? found.name : null;
}
