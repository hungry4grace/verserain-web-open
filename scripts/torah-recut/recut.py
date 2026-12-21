"""Plan (and make, locally) new cuts for the wrongly cut section recordings.

usage: python3 -I recut.py <workdir> [model] [name ...]
  default: every section that analyze.py marked 'wrong'.
For each one:
  1. download that chapter's original whole-chapter WAV from Google Drive
     (drive-ids.json) → orig/<book>-<ch>.wav; an HTML / 403 answer means the
     file is not shared yet: the section is skipped and noted.
  2. transcribe the whole chapter (orig/<book>-<ch>.fw.json) and check it
     really starts at ESV verse 1 and ends at the chapter's last verse.
  3. find the section's cut points like scripts/narration-cuts: the start
     verse's first word, cut in the longest pause just before it, 0.25 s before
     the voice; the end is the next verse's start cut (or the end of the file).
  4. cut with ffmpeg to mono 64 kbps MP3 → new/<name>.mp3, transcribe its head
     and tail again and check them against the ESV text.
Writes <workdir>/recut.json. Nothing is uploaded (that is phase 2).
"""
from difflib import SequenceMatcher
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Esv, build, blocks, toks, edges, get_model, head_check, load, norm, silences, tail_check, words

HERE = os.path.dirname(os.path.abspath(__file__))
work = sys.argv[1]
model = get_model(sys.argv[2] if len(sys.argv) > 2 else 'small.en')
only = set(sys.argv[3:])
esv = Esv(work)
DRIVE = json.load(open(os.path.join(HERE, 'drive-ids.json')))
inv = json.load(open(os.path.join(work, 'inventory.json')))
results = {r.get('name'): r for r in json.load(open(os.path.join(work, 'results.json')))}
for d in ('orig', 'new'): os.makedirs(os.path.join(work, d), exist_ok=True)
out_path = os.path.join(work, 'recut.json')
OUT = json.load(open(out_path)) if os.path.exists(out_path) else {}


def last_verse(book, ch):
    return max(s['endV'] for s in inv if s['book'] == book and s['chapter'] == ch)


chapters = {}


def chapter(book, ch):
    key = (book, ch)
    if key in chapters: return chapters[key]
    fid = DRIVE[str(book)].get(str(ch))
    wav = os.path.join(work, 'orig', f'{book}-{ch:02d}.wav')
    info = {'fileId': fid, 'wav': wav}
    if not os.path.exists(wav):
        url = f'https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t'
        r = subprocess.run(['curl', '-sS', '-L', '-o', wav + '.part', '-w', '%{http_code} %{content_type}', url],
                           capture_output=True, text=True)
        head = open(wav + '.part', 'rb').read(4) if os.path.exists(wav + '.part') else b''
        if head != b'RIFF':
            info['error'] = f'Drive 沒有給音檔（{r.stdout.strip() or r.stderr.strip()}）：檔案可能還沒開放連結分享'
            if os.path.exists(wav + '.part'): os.remove(wav + '.part')
            chapters[key] = info; return info
        os.rename(wav + '.part', wav)
    audio = load(wav)
    info['audio'] = audio
    info['dur'] = round(len(audio) / 16000, 2)
    fw = wav[:-4] + '.fw.json'
    if not os.path.exists(fw):
        json.dump(words(model, audio), open(fw, 'w'))
    info['words'] = json.load(open(fw))
    info['sil'] = silences(audio, d=0.15)
    lv = last_verse(book, ch)
    info['startCheck'] = head_check(esv, book, ch, 1, [w for w in info['words'] if w['s'] < 60])
    info['endCheck'] = tail_check(esv, book, ch, lv, [w for w in info['words'] if w['s'] > info['dur'] - 60])
    chapters[key] = info
    return info


def boundary(info, book, ch, v):
    """Cut time just before verse v starts in the whole-chapter recording."""
    ws = [w for w in info['words'] if norm(w['w'])]
    hyp = [norm(w['w']) for w in ws]
    # Anchor on BOTH sides: the end of verse v-1 just before, and the start of
    # verse v just after.  Opening words like "The LORD said to Moses" repeat
    # inside a chapter, so matching the start alone can pick the wrong verse.
    prev = toks(esv(book, ch, v - 1))[-8:]
    nxt = toks(esv(book, ch, v))[:8]

    def hits(a, b):
        return sum(m.size for m in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks())

    best = None
    for j in range(1, len(hyp)):
        sc = hits(prev, hyp[max(0, j - len(prev) - 2):j]) + hits(nxt, hyp[j:j + len(nxt) + 2])
        sc += 1 if hyp[j] == nxt[0] else 0
        sc += 1 if hyp[j - 1] == prev[-1] else 0                         # v-1 ends right here
        sc += 1 if re.search(r'[.!?;:"”’]$', ws[j - 1]['w']) else 0       # … at a sentence end
        if best is None or sc > best[0]:
            best = (sc, j)
    if best is None or best[0] < (len(prev) + len(nxt)) * 0.6:
        return None, f'找不到 {ch}:{v} 的開頭'
    j = best[1]
    # Last matched word of verse v-1 and first matched word of verse v.
    w0 = max(0, j - len(prev) - 2)
    pb = [m for m in SequenceMatcher(None, prev, hyp[w0:j], autojunk=False).get_matching_blocks() if m.size >= 2]
    nb = [m for m in SequenceMatcher(None, nxt, hyp[j:j + len(nxt) + 2], autojunk=False).get_matching_blocks() if m.size >= 2]
    pe = w0 + pb[-1].b + pb[-1].size - 1 if pb else j - 1
    ns = j + nb[0].b if nb else j
    lo = ws[pe]['e'] if pe >= 0 else 0.0
    hi = ws[ns]['s']
    gaps = [(x, y) for x, y in info['sil'] if y > lo - 0.05 and x < hi and y - x >= 0.15]
    lost_start = not nb or nb[0].a > 0                                  # whisper dropped v's first words
    lost_end = not pb or pb[-1].a + pb[-1].size < len(prev)             # … or v-1's last words
    if gaps:
        if lost_start and not lost_end: x, y = gaps[0]        # cut right after v-1 ends
        elif lost_end and not lost_start: x, y = gaps[-1]     # cut right before v's first heard word
        else: x, y = max(gaps, key=lambda g: g[1] - g[0])
        cut = max(x, min(y, hi) - 0.25)
    else:
        cut = hi - 0.25
    first = ws[ns]
    return round(max(0.0, cut), 2), first['w']


targets = [s for s in inv if s.get('file')]
for s in targets:
    name = os.path.splitext(os.path.basename(s['file']))[0]
    if only and name not in only: continue
    if not only and (results.get(name) or {}).get('result') != 'wrong': continue
    b, ch, sv, ev = s['book'], s['chapter'], s['startV'], s['endV']
    rec = {'reference': s['reference'], 'en': s['en'], 'voiceId': s['latest']['voiceId']}
    info = chapter(b, ch)
    rec['driveFileId'] = info['fileId']
    if 'error' in info:
        rec['error'] = info['error']; OUT[name] = rec; continue
    rec['chapterDur'] = info['dur']
    rec['chapterStart'] = info['startCheck']; rec['chapterEnd'] = info['endCheck']
    if info['startCheck']['status'] not in ('ok',):
        rec['error'] = f'原始檔開頭不是 ESV {ch}:1：' + info['startCheck'].get('note', '')
        OUT[name] = rec; continue
    lv = last_verse(b, ch)
    if sv == 1: start, sw = 0.0, '(檔案開頭)'
    else: start, sw = boundary(info, b, ch, sv)
    if ev == lv: end, ew = info['dur'], '(檔案結尾)'
    else: end, ew = boundary(info, b, ch, ev + 1)
    if start is None or end is None:
        rec['error'] = sw if start is None else ew; OUT[name] = rec; continue
    rec.update(start=start, end=end, startWord=sw, nextWord=ew, newDur=round(end - start, 2))
    mp3 = os.path.join(work, 'new', name + '.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(start), '-to', str(end), '-i', info['wav'],
                    '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', mp3], check=True)
    E = edges(model, mp3)
    rec['verifyHead'] = head_check(esv, b, ch, sv, E['head'])
    rec['verifyTail'] = tail_check(esv, b, ch, ev, E['tail'])
    rec['headText'] = ' '.join(w['w'] for w in E['head'][:14])
    rec['tailText'] = ' '.join(w['w'] for w in E['tail'][-14:])
    rec['verified'] = rec['verifyHead']['status'] == 'ok' and rec['verifyTail']['status'] == 'ok'
    OUT[name] = rec
    json.dump(OUT, open(out_path, 'w'), ensure_ascii=False, indent=1, default=float)
    print(name, s['en'], start, end, 'OK' if rec['verified'] else 'CHECK', file=sys.stderr, flush=True)
json.dump(OUT, open(out_path, 'w'), ensure_ascii=False, indent=1, default=float)
