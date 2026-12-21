"""Cut a whole-chapter narration into per-verse time ranges.

usage: python3 align.py <chapter> [<chapter> ...]
needs psNNN.mp3 (the served recording), psNNN.fw.json (faster-whisper words),
books.json (the 經文書 sets) in the cwd. Writes cuts/psNNN.json.
"""
import json, re, subprocess, sys, os
# Which book: FILE (audio/cut file prefix, ps|pr|ss) and SETP (set id prefix).
FILE = os.environ.get('FILE', 'ps'); SETP = os.environ.get('SETP', 'psalm')
from difflib import SequenceMatcher

INV = {s['id']: s for s in json.load(open('inventory.json'))}


def section_verses(sid):
    s = INV[sid]
    rows = json.load(open(f"esv/{s['book']}-{s['chapter']}.json"))
    return [{'text': r['text']} for r in rows if s['from'] <= r['v'] <= s['to']]


def norm(w):
    return re.sub(r"[^a-z0-9]", '', w.lower().replace('’', "'"))


def silences(path, noise='-38dB', d=0.18):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=noise={noise}:d={d}', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
    dur = re.search(r'Duration: (\d+):(\d+):([\d.]+)', out)
    total = int(dur[1]) * 3600 + int(dur[2]) * 60 + float(dur[3])
    return list(zip(starts, ends + [total] * (len(starts) - len(ends)))), total


def align(n):
    tag = f'sec/{n}'
    verses = section_verses(n)
    words = [w for w in json.load(open(f'{tag}.fw.json')) if norm(w['w'])]
    sil, total = silences(f'{tag}.mp3')
    vt, owner = [], []
    for k, v in enumerate(verses):
        for w in v['text'].split():
            if norm(w):
                vt.append(norm(w)); owner.append(k)
    wt = [norm(w['w']) for w in words]
    m = {}
    for a, b, size in SequenceMatcher(None, vt, wt, autojunk=False).get_matching_blocks():
        for i in range(size):
            m[a + i] = b + i
    N = len(verses)
    fi = [None] * N; li = [None] * N; cover = [0] * N; ntok = [0] * N
    for i, k in enumerate(owner):
        ntok[k] += 1
        if i in m:
            cover[k] += 1
            j = m[i]
            if fi[k] is None: fi[k] = j
            li[k] = j
    nxt = lambda j: words[min(j + 1, len(words) - 1)]['s']
    # A verse break is a pause between the previous verse's last word and the
    # next verse's SECOND word (whisper's own word times drift into pauses):
    # the longest such pause, cut just before the voice resumes.
    def cut_in(lo, hi, longest=True):
        gaps = [(a, b) for a, b in sil if b > lo and a < hi and b - a >= 0.15]
        if not gaps: return None
        a, b = max(gaps, key=lambda g: g[1] - g[0]) if longest else gaps[-1]
        return round(max(a, b - 0.25), 2)
    starts = [None] * N
    if fi[0] is not None:
        starts[0] = cut_in(0, nxt(fi[0]), longest=False)
        if starts[0] is None: starts[0] = max(0.0, round(words[fi[0]]['s'] - 0.2, 2))
    for k in range(1, N):
        if fi[k] is not None and li[k - 1] is not None:
            lo, hi = words[li[k - 1]]['s'], nxt(fi[k])
            c = cut_in(lo, hi)
            starts[k] = c if c is not None else round(words[fi[k]]['s'] - 0.05, 2)
    last = [words[j]['e'] if j is not None else None for j in li]
    end = round(min(total, (max(x for x in last if x is not None) + 0.5)), 2)
    # Fill verses no word matched, in proportion to their length.
    known = [(k, starts[k]) for k in range(N) if starts[k] is not None] + [(N, end)]
    if starts[0] is None: known = [(0, 0.0)] + known; starts[0] = 0.0
    for (ka, ta), (kb, tb) in zip(known, known[1:]):
        if kb - ka > 1:
            lens = [len(verses[k]['text']) for k in range(ka, kb)]
            acc = ta
            for k in range(ka + 1, kb):
                acc += (tb - ta) * lens[k - 1 - ka] / sum(lens)
                starts[k] = round(acc, 2)
    cuts = starts + [end]
    flags = []
    for k in range(N):
        d = cuts[k + 1] - cuts[k]
        rate = len(verses[k]['text']) / max(d, 0.1)
        if ntok[k] and cover[k] / ntok[k] < 0.6: flags.append((k + 1, 'low-match', round(cover[k] / ntok[k], 2)))
        if not (6 <= rate <= 30): flags.append((k + 1, 'odd-rate', round(rate, 1)))
    os.makedirs('cuts', exist_ok=True)
    out = {'chapter': n, 'cuts': cuts, 'total': round(total, 2), 'cover': round(sum(cover) / max(1, sum(ntok)), 3), 'flags': flags}
    json.dump(out, open(f'cuts/{n}.json', 'w'))
    return out


if __name__ == '__main__':
    for a in sys.argv[1:]:
        r = align(a)
        print(a, 'verses', len(r['cuts']) - 1, 'cover', r['cover'], 'flags', r['flags'][:6])
