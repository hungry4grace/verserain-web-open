"""Check cuts: transcribe every verse clip on its own and compare with the verse.

usage: /usr/bin/python3 check.py <chapter> [...]  → cuts/psNNN.check.json
A verse passes when its clip's transcript starts with the verse's opening
words and ends with its closing words (spoken headers like "Beth" allowed).
"""
import json, os, re, subprocess, sys
FILE = os.environ.get('FILE', 'ps'); SETP = os.environ.get('SETP', 'psalm')
import numpy as np
from difflib import SequenceMatcher
from faster_whisper import WhisperModel

INV = {s['id']: s for s in json.load(open('inventory.json'))}


def section_verses(sid):
    s = INV[sid]
    rows = json.load(open(f"esv/{s['book']}-{s['chapter']}.json"))
    return [{'text': r['text']} for r in rows if s['from'] <= r['v'] <= s['to']]
model = WhisperModel('small', device='cpu', compute_type='int8')
norm = lambda w: re.sub(r"[^a-z0-9]", '', w.lower())
toks = lambda t: [x for x in (norm(w) for w in t.split()) if x]


def pcm(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def edge_ok(expect, got, n=3):
    # the verse's first/last n words appear within the clip's first/last n+3 words
    if not expect or not got: return False
    e = expect[:n]; g = got[:n + 3]
    head = SequenceMatcher(None, e, g, autojunk=False).find_longest_match(0, len(e), 0, len(g)).size >= min(2, len(e))
    e = expect[-n:]; g = got[-(n + 3):]
    tail = SequenceMatcher(None, e, g, autojunk=False).find_longest_match(0, len(e), 0, len(g)).size >= min(2, len(e))
    return head and tail


if __name__ == '__main__':
    for a in sys.argv[1:]:
        n = a
        cuts = json.load(open(f'cuts/{n}.json'))['cuts']
        verses = section_verses(n)
        audio = pcm(f'sec/{n}.mp3')
        res = []
        for k, v in enumerate(verses):
            clip = audio[int(cuts[k] * 16000):int(cuts[k + 1] * 16000)]
            segs, _ = model.transcribe(clip, language='en', beam_size=1, condition_on_previous_text=False, vad_filter=False)
            text = ' '.join(s.text for s in segs)
            exp, got = toks(v['text']), toks(text)
            ratio = SequenceMatcher(None, exp, got, autojunk=False).ratio()
            ok = (edge_ok(exp, got) and ratio >= 0.7) or ratio >= 0.85
            res.append({'v': k + 1, 'ok': ok, 'ratio': round(ratio, 2), 'heard': text.strip()[:160]})
        bad = [r for r in res if not r['ok']]
        json.dump(res, open(f'cuts/{n}.check.json', 'w'), ensure_ascii=False)
        print(n, f'{len(res) - len(bad)}/{len(res)} ok', [(r['v'], r['ratio']) for r in bad][:10], flush=True)
    