"""Transcribe a recording in ~20 s pieces cut at pauses, with word times.

Whisper sometimes drops a whole 30 s window right after a psalm's title
("Psalm 72 of Solomon." … then nothing until 0:30). Feeding it short pieces
that start and end in a pause leaves nothing to drop.
usage: /usr/bin/python3 transcribe_chunked.py psNNN.mp3 [model]  → psNNN.fw.json
"""
import json, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

path = sys.argv[1]
model = WhisperModel(sys.argv[2] if len(sys.argv) > 2 else 'small', device='cpu', compute_type='int8')
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
total = len(audio) / 16000
err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'silencedetect=noise=-38dB:d=0.3', '-f', 'null', '-'], capture_output=True, text=True).stderr
gaps = list(zip([float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]))
mids = [(a + b) / 2 for a, b in gaps]
# The spoken title ("Psalm 106.") gets a piece of its own: right after it is
# where whisper likes to drop the rest of the window.
first = [m for m in mids if 1.0 <= m <= 6.0]
cuts = [0.0] + first[:1]
t = cuts[-1]
while t + 24 < total:
    near = [m for m in mids if t + 12 <= m <= t + 24]
    t = near[-1] if near else t + 20
    cuts.append(t)
cuts.append(total)
words = []
for a, b in zip(cuts, cuts[1:]):
    segs, _ = model.transcribe(audio[int(a * 16000):int(b * 16000)], language='en', word_timestamps=True,
                               vad_filter=False, condition_on_previous_text=False, beam_size=5)
    for s in segs:
        for w in s.words:
            words.append({'w': w.word, 's': round(a + w.start, 2), 'e': round(a + w.end, 2), 'p': round(w.probability, 2)})
json.dump(words, open(path.rsplit('.', 1)[0] + '.fw.json', 'w'))
print(path, len(cuts) - 1, 'pieces', len(words), 'words', file=sys.stderr)
