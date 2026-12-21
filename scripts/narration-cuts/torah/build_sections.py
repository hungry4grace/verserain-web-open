"""Write public/narration/torah-esv.json from cuts/<id>.json + inventory.json.

Every section whose times exist goes in; verses whose clip failed both
listens are listed in `x` (the app reads those with the computer voice).
usage: python3 build_sections.py <repo>/public/narration/torah-esv.json"""
import json, os, sys
inv = json.load(open('inventory.json'))
try:
    reviewed = json.load(open('reviewed.json'))
except FileNotFoundError:
    reviewed = {}
sections, skipped, nbad, nall = [], [], 0, 0
for s in inv:
    sid = s['id']
    if not os.path.exists(f'cuts/{sid}.json') or not os.path.exists(f'cuts/{sid}.check.json'):
        skipped.append(sid); continue
    cuts = json.load(open(f'cuts/{sid}.json'))['cuts']
    check = json.load(open(f'cuts/{sid}.check.json'))
    if len(cuts) != s['to'] - s['from'] + 2 or len(check) != len(cuts) - 1:
        skipped.append((sid, 'count')); continue
    bad = [s['from'] + r['v'] - 1 for r in check if not r['ok'] and (s['from'] + r['v'] - 1) not in reviewed.get(sid, [])]
    nbad += len(bad); nall += len(check)
    e = {'bk': s['book'], 'c': s['chapter'], 'f': s['from'], 't': s['to'], 'b': s['bucket'], 'r': s['reference'], 'voiceId': s['voiceId'], 'cuts': cuts}
    if bad: e['x'] = bad
    sections.append(e)
sections.sort(key=lambda e: (e['bk'], e['c'], e['f']))
json.dump({'v': 1, 'narrator': 'Melody Hwang', 'sections': sections}, open(sys.argv[1], 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(sections), 'sections,', nall, 'verses,', nbad, 'left to the computer voice; skipped', skipped)
