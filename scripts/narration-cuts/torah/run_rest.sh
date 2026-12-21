#!/bin/bash
# after transcription: align, check, recheck every section (2 checks at a time)
cd "$(dirname "$0")"
ids=$(python3 -c "import json;print(' '.join(s['id'] for s in json.load(open('inventory.json'))))")
python3 align_sec.py $ids > align.log 2>&1
echo $ids | tr ' ' '\n' | while read i; do [ -s "cuts/$i.check.json" ] || echo $i; done | xargs -P 3 -n 12 /usr/bin/python3 check_sec.py 2>/dev/null > check.log
bad=$(python3 -c "
import json,glob
print(' '.join(f[5:-11] for f in glob.glob('cuts/*.check.json') if any(not r['ok'] for r in json.load(open(f)))))")
echo $bad | tr ' ' '\n' | grep . | xargs -P 2 -n 10 /usr/bin/python3 recheck_sec.py 2>/dev/null > recheck.log
echo REST_DONE
