"""Write public/narration/psalms-esv.json from cuts/psNNN.json + index.json.

Only chapters whose every verse passed check.py (or reviewed.json) go in (others keep playing
the computer voice verse by verse; their 整篇朗讀 is unaffected).
usage (in the work dir): python3 build_times.py <repo>/public/narration/psalms-esv.json
"""
import glob, json, os, sys
FILE = os.environ.get('FILE', 'ps')

idx = json.load(open('index.json'))
# Verses whose clip failed only because the check mis-heard a word ("almost
# high" for "O Most High"): read the heard text against the verse and list
# them here as {"<chapter>": [verse, ...]} once the cut itself is right.
try:
    reviewed = json.load(open('reviewed.json'))
except FileNotFoundError:
    reviewed = {}
chapters, skipped = {}, []
for f in sorted(glob.glob(f'cuts/{FILE}[0-9][0-9][0-9].json')):
    c = json.load(open(f))
    n = c['chapter']
    try:
        check = json.load(open(f.replace('.json', '.check.json')))
    except FileNotFoundError:
        skipped.append((n, 'unchecked')); continue
    bad = [r['v'] for r in check if not r['ok'] and r['v'] not in reviewed.get(str(n), [])]
    if bad:
        skipped.append((n, bad)); continue
    chapters[str(n)] = {'voiceId': idx[str(n)]['voiceId'], 'cuts': c['cuts']}
json.dump({'v': 1, 'narrator': 'Melody Hwang', 'chapters': chapters}, open(sys.argv[1], 'w'), separators=(',', ':'))
print(len(chapters), 'chapters written; skipped', skipped)
