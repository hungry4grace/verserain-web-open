"""Transcribe the first and last ~40 s of each section recording.

usage: python3 -I transcribe_edges.py <workdir> [model] [name ...]
reads <workdir>/inventory.json, writes <workdir>/edges/<name>.json:
  {"dur": seconds, "head": [{w,s,e}], "tail": [{w,s,e}]}  (times in the clip)
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import get_model, edges

work = sys.argv[1]
model = get_model(sys.argv[2] if len(sys.argv) > 2 else 'small.en')
only = set(sys.argv[3:])
os.makedirs(os.path.join(work, 'edges'), exist_ok=True)
inv = json.load(open(os.path.join(work, 'inventory.json')))
for s in inv:
    f = s.get('file')
    if not f: continue
    name = os.path.splitext(os.path.basename(f))[0]
    if only and name not in only: continue
    out = os.path.join(work, 'edges', name + '.json')
    if os.path.exists(out): continue
    json.dump(edges(model, os.path.join(work, f)), open(out, 'w'))
    print('done', name, file=sys.stderr, flush=True)
