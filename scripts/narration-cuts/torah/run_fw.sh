#!/bin/bash
# transcribe every section not yet done, 3 at a time
cd "$(dirname "$0")"
ls sec/*.mp3 | while read f; do [ -s "${f%.mp3}.fw.json" ] || echo "$f"; done | xargs -P 3 -I{} sh -c '/usr/bin/python3 transcribe_chunked.py {} small 2>&1 | grep pieces'
echo ALL_DONE $(ls sec/*.fw.json | wc -l)
