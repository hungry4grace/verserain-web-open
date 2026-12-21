"""Shared helpers for the Torah ESV recording check / re-cut scripts."""
import json, os, re, subprocess, time, urllib.parse
from difflib import SequenceMatcher
import numpy as np

BOOK = ['', 'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy']
NUMWORDS = {'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
            'twenty', 'thirty', 'forty', 'fifty', 'first', 'second', 'third'}
NUM = {'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10'}


# ── audio / transcription ──────────────────────────────────────────────────
def load(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def silences(audio, noise='-38dB', d=0.3):
    """[(start, end)] of the pauses in 16 kHz mono float audio."""
    p = subprocess.run(['ffmpeg', '-hide_banner', '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', '-',
                        '-af', f'silencedetect=noise={noise}:d={d}', '-f', 'null', '-'],
                       input=(audio * 32767).astype(np.int16).tobytes(), capture_output=True).stderr.decode()
    a = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', p)]
    b = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', p)]
    return list(zip(a, b + [len(audio) / 16000] * (len(a) - len(b))))


def get_model(name):
    from faster_whisper import WhisperModel
    return WhisperModel(name, device='cpu', compute_type='int8', cpu_threads=4)


def words(model, audio, offset=0.0):
    """Word times for audio. Whisper drops whole stretches after a spoken title
    ("Genesis, Chapter 1.") when fed long windows, so transcribe ≤14 s pieces
    cut in pauses (as scripts/narration-cuts/transcribe_chunked.py does)."""
    total = len(audio) / 16000
    mids = [(a + b) / 2 for a, b in silences(audio)]
    first = [m for m in mids if 1.0 <= m <= 4.0]
    cuts = [0.0] + first[:1]
    t = cuts[-1]
    while t + 14 < total:
        near = [m for m in mids if t + 6 <= m <= t + 14]
        t = near[-1] if near else t + 12
        cuts.append(t)
    cuts.append(total)
    out = []
    for a, b in zip(cuts, cuts[1:]):
        out += piece(model, audio, a, b, offset, mids)
    return out


def piece(model, audio, a, b, offset, mids, depth=0):
    segs, _ = model.transcribe(audio[int(a * 16000):int(b * 16000)], language='en', word_timestamps=True,
                               vad_filter=False, condition_on_previous_text=False, beam_size=5)
    ws = [{'w': w.word.strip(), 's': round(offset + a + w.start, 2), 'e': round(offset + a + w.end, 2)}
          for s in segs for w in s.words]
    # Whisper sometimes returns only the last few words of a piece. She reads
    # ~2.5 words a second: far fewer than 1 a second means words were dropped,
    # so try again in two halves split at the pause nearest the middle.
    if depth < 2 and b - a > 4 and len(ws) < (b - a) * 1.0:
        inner = [m for m in mids if a + 1.5 <= m <= b - 1.5]
        mid = min(inner, key=lambda m: abs(m - (a + b) / 2)) if inner else (a + b) / 2
        retry = piece(model, audio, a, mid, offset, mids, depth + 1) + piece(model, audio, mid, b, offset, mids, depth + 1)
        if len(retry) > len(ws): return retry
    return ws


def edges(model, path, edge=40.0):
    a = load(path)
    dur = len(a) / 16000
    t0 = max(0.0, dur - edge)
    return {'dur': round(dur, 2), 'head': words(model, a[:int(edge * 16000)], 0.0),
            'tail': words(model, a[int(t0 * 16000):], t0)}


# ── ESV text (lazy, slow: the ESV API answers 429 past ~60 requests/min) ──────
class Esv:
    def __init__(self, work):
        self.path = os.path.join(work, 'esv.json')
        self.cache = json.load(open(self.path)) if os.path.exists(self.path) else {}

    def __call__(self, book, ch, v):
        if v < 1: return None
        q = f'{BOOK[book]} {ch}:{v}'
        if q in self.cache: return self.cache[q]
        url = 'https://www.verserain.com/api/esv-passage?q=' + urllib.parse.quote(q)
        for i in range(6):
            time.sleep(1.5)
            r = subprocess.run(['curl', '-sS', '-w', '\\n%{http_code}', url], capture_output=True, text=True).stdout
            body, _, code = r.rpartition('\n')
            if code == '200': self.cache[q] = json.loads(body)['text']; break
            if code in ('400', '404'): self.cache[q] = None; break
            time.sleep(30 * (i + 1))
        else:
            raise SystemExit(f'ESV fetch failed: {q}')
        if os.path.exists(self.path):  # merge: another script may share this cache
            try: self.cache = {**json.load(open(self.path)), **self.cache}
            except ValueError: pass
        tmp = self.path + f'.{os.getpid()}'
        json.dump(self.cache, open(tmp, 'w'), indent=1); os.replace(tmp, self.path)
        return self.cache[q]


# ── comparing words with the text ─────────────────────────────────────────
def norm(w):
    w = re.sub(r"[^a-z0-9]", '', w.lower().replace('’', "'").replace("'s", ''))
    return NUM.get(w, w)


def toks(text):
    return [t for t in (norm(w) for w in re.split(r'[\s—–-]+', text or '')) if t]


def build(esv, book, ch, vs):
    ref, own, idx = [], [], []
    for v in vs:
        if v < 1: continue
        text = esv(book, ch, v)
        # Past the chapter's end the ESV API repeats the last verse: treat as no such verse.
        if v > 1 and text == esv(book, ch, v - 1): continue
        for i, w in enumerate(toks(text)):
            ref.append(w); own.append(v); idx.append(i)
    return ref, own, idx


def blocks(ref, hyp, minsize=3):
    return [b for b in SequenceMatcher(None, ref, hyp, autojunk=False).get_matching_blocks() if b.size >= minsize]


def strip_title(book, hyp):
    """Number of leading tokens that are a spoken title ("Genesis chapter 32")."""
    title = {'chapter', 'the', 'book', 'of'}
    name = norm(BOOK[book])
    n = 0
    while n < len(hyp) and n < 5 and (hyp[n] in title or hyp[n].isdigit() or hyp[n] in NUMWORDS
                                       or SequenceMatcher(None, hyp[n], name).ratio() >= 0.7):
        n += 1
    # Only a title if it names the book or says "chapter" ("The LORD said…" is not one).
    if not any(h == 'chapter' or SequenceMatcher(None, h, name).ratio() >= 0.7 for h in hyp[:n]):
        return 0
    return n


def head_check(esv, book, c, v, ws):
    ref, own, idx = build(esv, book, c, [v - 1, v, v + 1])
    keep = [i for i, w in enumerate(ws) if norm(w['w'])]
    hyp = [norm(ws[i]['w']) for i in keep]
    bl = blocks(ref, hyp)
    if not bl: return {'status': 'unknown', 'note': '開頭對不上前後經文'}
    first = bl[0]
    ov, oi = own[first.a], idx[first.a]
    title = strip_title(book, hyp)
    lead = first.b - title
    r = {'verse': ov, 'word': oi, 'lead': lead, 'title': title > 0, 'at': ws[keep[first.b]]['s']}
    if ov == v and oi <= 1: r['status'] = 'ok'
    elif ov == v: r['status'] = 'missing'; r['note'] = f'缺 {c}:{v} 開頭約 {oi} 個字'
    elif ov < v: r['status'] = 'extra'; r['note'] = f'多了 {c}:{ov}（從第 {oi + 1} 個字起）'
    else: r['status'] = 'missing'; r['note'] = f'缺整節 {c}:{v}' + (f'，從 {c}:{ov} 第 {oi + 1} 個字開始' if oi > 1 else f'，從 {c}:{ov} 開始')
    if r['status'] == 'missing' and ov == v and lead >= oi - 1:
        r['status'] = 'check'; r['note'] = f'{c}:{v} 開頭 {oi} 個字沒對上，但前面有 {lead} 個聽寫字（多半是人名/數字聽錯）'
    if r['status'] == 'ok' and lead > 2: r['status'] = 'check'; r['note'] = f'開頭前面多了 {lead} 個聽不出的字'
    if r['status'] == 'ok' and title and v > 1: r['status'] = 'check'; r['note'] = '段落從章中間開始，卻有章名'
    return r


def tail_check(esv, book, c, e, ws):
    ref, own, idx = build(esv, book, c, [e - 1, e, e + 1])
    keep = [i for i, w in enumerate(ws) if norm(w['w'])]
    hyp = [norm(ws[i]['w']) for i in keep]
    bl = blocks(ref, hyp)
    if not bl: return {'status': 'unknown', 'note': '結尾對不上前後經文'}
    last = bl[-1]
    ai = last.a + last.size - 1
    ov, oi = own[ai], idx[ai]
    trail = len(hyp) - (last.b + last.size)
    n = len(toks(esv(book, c, ov)))
    r = {'verse': ov, 'word': oi, 'of': n, 'trail': trail, 'at': ws[keep[last.b + last.size - 1]]['e']}
    if ov == e and oi >= n - 2: r['status'] = 'ok'
    elif ov == e: r['status'] = 'missing'; r['note'] = f'缺 {c}:{e} 結尾約 {n - 1 - oi} 個字'
    elif ov > e: r['status'] = 'extra'; r['note'] = f'多了 {c}:{ov} 的前 {oi + 1} 個字'
    else: r['status'] = 'missing'; r['note'] = f'缺整節 {c}:{e}' + (f'（停在 {c}:{ov} 第 {oi + 1}/{n} 個字）' if oi < n - 2 else '')
    if r['status'] == 'missing' and ov == e and trail >= n - 2 - oi:
        r['status'] = 'check'; r['note'] = f'{c}:{e} 結尾 {n - 1 - oi} 個字沒對上，但後面有 {trail} 個聽寫字（多半是人名/數字聽錯）'
    if r['status'] == 'ok' and trail > 2: r['status'] = 'check'; r['note'] = f'結尾後面多了 {trail} 個字'
    return r
