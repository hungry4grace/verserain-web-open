"""Phase 2: rebuild the new section clips from recut-plan.json and verify them.

usage: python3 -I cut_verify.py <workdir> [model] [--plan recut-plan.json] [name ...]
  --plan deut13-plan.json: the whole-chapter Deuteronomy 13 reading for Re'eh's
  申命記 13:1-18 (start/end only trim the silence before and after her voice).
For each plan entry (the cut times recut.py found in phase 1, see report.md):
  1. download the original whole-chapter WAV from Google Drive → orig/<book>-<ch>.wav
  2. cut [start, end] with ffmpeg to mono 64 kbps MP3 → new/<name>.mp3
  3. transcribe the clip's head and tail (faster-whisper) and check them against
     the ESV first and last verse (common.head_check / tail_check). A clip
     whose transcription error was checked by hand in phase 1 passes through
     review-notes.json ("recut:<name>").
Writes <workdir>/verify.json ({name: {dur, verified, ...}}). Uploads nothing:
upload.mjs only sends clips that verify.json marks verified.
"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Esv, edges, get_model, head_check, tail_check

HERE = os.path.dirname(os.path.abspath(__file__))
work = sys.argv[1]
args = sys.argv[2:]
plan_file = 'recut-plan.json'
if '--plan' in args:
    i = args.index('--plan'); plan_file = args[i + 1]; del args[i:i + 2]
model = get_model(args[0] if args else 'small.en')
only = set(args[1:])
esv = Esv(work)
plan = json.load(open(os.path.join(HERE, plan_file)))
notes = json.load(open(os.path.join(HERE, 'review-notes.json')))
for d in ('orig', 'new'): os.makedirs(os.path.join(work, d), exist_ok=True)
out_path = os.path.join(work, 'verify.json')
OUT = json.load(open(out_path)) if os.path.exists(out_path) else {}


def wav_for(p):
    wav = os.path.join(work, 'orig', f"{p['book']}-{p['chapter']:02d}.wav")
    if os.path.exists(wav): return wav
    url = f"https://drive.usercontent.google.com/download?id={p['driveId']}&export=download&confirm=t"
    subprocess.run(['curl', '-sS', '-L', '--retry', '3', '-o', wav + '.part', url], check=True)
    if open(wav + '.part', 'rb').read(4) != b'RIFF':
        os.remove(wav + '.part'); raise SystemExit(f"Drive did not return a WAV for {p['driveId']}")
    os.rename(wav + '.part', wav)
    return wav


def probe_dur(f):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


for p in plan:
    name = p['name']
    if only and name not in only: continue
    wav = wav_for(p)
    mp3 = os.path.join(work, 'new', name + '.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(p['start']), '-to', str(p['end']), '-i', wav,
                    '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', mp3], check=True)
    b, ch, sv, ev = p['book'], p['chapter'], p['startV'], p['endV']
    E = edges(model, mp3)
    h = head_check(esv, b, ch, sv, E['head'])
    t = tail_check(esv, b, ch, ev, E['tail'])
    rec = {'reference': p['reference'], 'en': p['en'], 'file': mp3, 'dur': round(probe_dur(mp3), 2),
           'planDur': round(p['end'] - p['start'], 2), 'head': h, 'tail': t,
           'headText': ' '.join(w['w'] for w in E['head'][:14]),
           'tailText': ' '.join(w['w'] for w in E['tail'][-14:])}
    auto = h['status'] == 'ok' and t['status'] == 'ok'
    note = notes.get('recut:' + name)
    rec['verified'] = auto or bool(note and 'OK' in note)
    rec['how'] = 'auto' if auto else (note if rec['verified'] else 'FAILED')
    OUT[name] = rec
    json.dump(OUT, open(out_path, 'w'), ensure_ascii=False, indent=1, default=float)
    print(name, p['en'], rec['dur'], 'OK' if rec['verified'] else 'CHECK', h['status'], t['status'],
          '|', rec['headText'][:60], '…', rec['tailText'][-60:], file=sys.stderr, flush=True)
