"""Compare each section recording's first/last words with the ESV text.

usage: python3 -I analyze.py <workdir>   → <workdir>/results.json
needs inventory.json and edges/<name>.json (transcribe_edges.py). ESV verse
text is fetched only when needed and cached in esv.json.
"""
import json, os, sys
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Esv, head_check, tail_check

work = sys.argv[1]
esv = Esv(work)
inv = json.load(open(os.path.join(work, 'inventory.json')))
out = []
for s in inv:
    rec = {k: s[k] for k in ('order', 'key', 'translit', 'reference', 'en', 'book', 'chapter', 'startV', 'endV')}
    rec['voiceId'] = (s.get('latest') or {}).get('voiceId')
    rec['recordedBy'] = (s.get('latest') or {}).get('recordedBy')
    f = s.get('file')
    if not f:
        rec['result'] = 'no-recording'; out.append(rec); continue
    name = os.path.splitext(os.path.basename(f))[0]
    ep = os.path.join(work, 'edges', name + '.json')
    if not os.path.exists(ep):
        rec['result'] = 'not-checked'; out.append(rec); continue
    E = json.load(open(ep))
    rec['name'] = name; rec['dur'] = E['dur']
    rec['headText'] = ' '.join(w['w'] for w in E['head'][:14])
    rec['tailText'] = ' '.join(w['w'] for w in E['tail'][-14:])
    rec['head'] = head_check(esv, s['book'], s['chapter'], s['startV'], E['head'])
    rec['tail'] = tail_check(esv, s['book'], s['chapter'], s['endV'], E['tail'])
    st = {rec['head']['status'], rec['tail']['status']}
    rec['result'] = 'ok' if st == {'ok'} else 'check' if st <= {'ok', 'check'} else 'wrong'
    out.append(rec)
json.dump(out, open(os.path.join(work, 'results.json'), 'w'), ensure_ascii=False, indent=1)
print(Counter(r['result'] for r in out))
for r in out:
    if r['result'] not in ('ok', 'not-checked'):
        print(r['en'], r['result'], r.get('head', {}).get('note', ''), '|', r.get('tail', {}).get('note', ''))
