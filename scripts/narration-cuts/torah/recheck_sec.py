"""Second listen for verses check_sec.py failed: the same clip, medium model,
beam 5 (the small/beam-1 check often drops half a clip). Updates
cuts/<id>.check.json in place: ok stays False unless this listen passes,
'heard2' keeps what was heard.
usage: /usr/bin/python3 recheck_sec.py <id> [...]"""
import json, sys
from difflib import SequenceMatcher
import check_sec as C
from faster_whisper import WhisperModel

model = WhisperModel('medium', device='cpu', compute_type='int8')
for sid in sys.argv[1:]:
    path = f'cuts/{sid}.check.json'
    res = json.load(open(path))
    bad = [r for r in res if not r['ok']]
    if not bad: continue
    cuts = json.load(open(f'cuts/{sid}.json'))['cuts']
    verses = C.section_verses(sid)
    audio = C.pcm(f'sec/{sid}.mp3')
    for r in bad:
        k = r['v'] - 1
        clip = audio[int(cuts[k] * 16000):int(cuts[k + 1] * 16000)]
        segs, _ = model.transcribe(clip, language='en', beam_size=5, condition_on_previous_text=False, vad_filter=False)
        text = ' '.join(s.text for s in segs)
        exp, got = C.toks(verses[k]['text']), C.toks(text)
        ratio = SequenceMatcher(None, exp, got, autojunk=False).ratio()
        r['ok'] = (C.edge_ok(exp, got) and ratio >= 0.7) or ratio >= 0.85
        r['ratio2'] = round(ratio, 2); r['heard2'] = text.strip()[:200]
    json.dump(res, open(path, 'w'), ensure_ascii=False)
    print(sid, 'still bad', [(r['v'], r.get('ratio2')) for r in res if not r['ok']], flush=True)
