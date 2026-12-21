"""Write report.md (Chinese) from results.json and recut.json.

usage: python3 -I make_report.py <workdir> > report.md
"""
import json, os, sys
from collections import Counter, defaultdict

work = sys.argv[1]
R = json.load(open(os.path.join(work, 'results.json')))
C = json.load(open(os.path.join(work, 'recut.json'))) if os.path.exists(os.path.join(work, 'recut.json')) else {}
# Manual review of the 'check' sections (kept in the repo next to this script).
NOTES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'review-notes.json')
notes = json.load(open(NOTES)) if os.path.exists(NOTES) else {}
LABEL = {'ok': 'OK', 'check': '待人工確認', 'wrong': '切錯', 'no-recording': '沒有錄音', 'not-checked': '未檢查'}
cnt = Counter(r['result'] for r in R)
wrong = [r for r in R if r['result'] == 'wrong']


def md(s):
    return str(s or '').replace('|', '／').replace('\n', ' ')


def res(r):
    if r['result'] in ('no-recording', 'not-checked'): return LABEL[r['result']]
    parts = [x['note'] for x in (r['head'], r['tail']) if x.get('note')]
    lab = LABEL[r['result']]
    if r.get('name') in notes:
        parts.append(notes[r['name']])
        if r['result'] == 'check': lab = 'OK（人工確認）'
    return lab + ('：' + '；'.join(parts) if parts else '')


p = print
p('# 每週妥拉 ESV 錄音切點檢查（第一階段：只檢查、不上傳）\n')
p(f"檢查了 54 個妥拉段落、{len(R)} 段的 ESV 錄音（bucket `parasha-<key>-full@esv`，作者層和 latest 是同一個錄音，全部是 Melody Hwang 錄的）。"
  f"每段錄音下載下來，用 faster-whisper（small.en）聽寫頭尾各約 40 秒，和 ESV 該段第一節、最後一節（以及前後一節）比對。\n")
p(f"- OK：{cnt['ok']} 段")
p(f"- **切錯：{cnt['wrong']} 段**")
if cnt['check']:
    seen = sum(1 for r in R if r['result'] == 'check' and r.get('name') in notes)
    p(f"- 聽寫有疑點、經人工看過確認沒切錯：{seen} 段（多半是人名、數字或章名被聽成別的字）")
    if cnt['check'] - seen: p(f"- **還待人工確認：{cnt['check'] - seen} 段**")
if cnt['no-recording']: p(f"- 沒有錄音：{cnt['no-recording']} 段")
if cnt['not-checked']: p(f"- 未檢查：{cnt['not-checked']} 段")
p()
p('## 切錯的段落和重切方案\n')
p('原始整章 WAV 從 Google Drive 下載（五卷書的檔案都能下載）。每章先聽寫整章、確認開頭是 ESV 第 1 節、結尾是最後一節；'
  '切點的找法和 `scripts/narration-cuts` 一樣：找到起始節的第一個字，切在它前面的停頓裡、聲音出現前 0.25 秒。'
  '因為「The LORD said to Moses」這種開頭在同一章會重複出現，程式同時對上「前一節的最後幾個字」和「起始節的頭幾個字」來定位；'
  '如果 whisper 漏聽了起始節的頭幾個字（出埃及記 30:11 就是這樣），就切在前一節結束後的第一個停頓；'
  '段落的結尾就是下一節的起始切點（章末的段落切到檔案結尾）。用 ffmpeg 切成 mono 64 kbps MP3，再把新片段的頭尾重新聽寫驗證。\n')
p('| 段落 | 段 | 舊 voiceId | 問題 | 原始檔 (Drive id) | 新切點（秒） | 新長度 | 驗證 | 新片段開頭 … 結尾 |')
p('|---|---|---|---|---|---|---|---|---|')
for r in wrong:
    c = C.get(r['name'], {})
    if 'error' in c:
        cut = f"— {md(c['error'])}"; dur = ver = '—'; txt = ''
    elif c:
        cut = f"{c['start']:.2f} → {c['end']:.2f}"
        dur = f"{c['newDur']:.1f} 秒（舊 {r['dur']:.1f}）"
        if c.get('verified'): ver = '✅ 頭尾都對'
        elif 'recut:' + r['name'] in notes: ver = '✅ ' + notes['recut:' + r['name']]
        else: ver = '⚠️ ' + '；'.join(x.get('note', x['status']) for x in (c['verifyHead'], c['verifyTail']) if x['status'] != 'ok')
        txt = f"{md(c['headText'])} … {md(c['tailText'])}"
    else:
        cut = '未處理'; dur = ver = '—'; txt = ''
    p(f"| {r['order']} {r['translit']} | {r['reference']} | `{r['voiceId']}` | {md(res(r).split('：', 1)[-1])} | `{c.get('driveFileId', '')}` | {cut} | {dur} | {ver} | {txt} |")
p()
p('新片段只在暫存資料夾裡（不進 git）。換錄音是第二階段：要等你明確同意後，才會用新片段取代上面這些 voiceId。\n')

p('## 規律和其他發現\n')
p('- 22 個「一章拆成兩段」的章節裡，有 10 章切錯，而且錯法都一樣：切點偏了一節（或幾個字），'
  '後一段的第一節（或開頭幾個字）跑到前一段的結尾。前一段「多出來的」和後一段「缺掉的」剛好是同一段聲音，所以兩段都要換。')
p('- 整章一段的錄音（切點在檔案頭尾）沒有發現切錯。')
p('- 申命記 13:1-17（Re\'eh）沒有錄音。另外 ESV 申命記 13 章有 18 節，13:18 不在任何一段裡，可能要把這段改成 13:1-18。')
p('- 利未記 6 章：ESV 6:1-7 是希伯來文 5:20-26。Drive 原始檔是照 ESV 編號（開頭就是 ESV 6:1），所以照 ESV 切。')
p()
p('## 每一段的檢查結果\n')
p('「開頭」「結尾」是聽寫到的頭尾幾個字（章名「Genesis, Chapter 1」之類也會被聽到）。\n')
p('| 段落 | 段（ESV） | voiceId | 結果 | 開頭聽到 | 結尾聽到 |')
p('|---|---|---|---|---|---|')
for r in R:
    p(f"| {r['order']} {r['translit']} | {r['reference']} | `{r.get('voiceId') or '—'}` | {md(res(r))} | {md(r.get('headText'))} | {md(r.get('tailText'))} |")
p()
p('## 怎麼重跑\n')
p('工作資料夾放在 repo 外（音檔不進 git）。需要 ffmpeg、`pip install faster-whisper`，以及能連 huggingface.co / us.aws.cdn.hf.co（下載模型）、'
  'verserain-party.verserain.workers.dev、www.verserain.com（ESV 經文，有速率限制，腳本會放慢）、drive.usercontent.google.com。\n')
p('```')
p('W=<工作資料夾>; cd scripts/torah-recut')
p('node inventory.mjs $W                          # 列出 54 個段落的每一段和錄音 → inventory.json')
p('node fetch.mjs $W                              # 下載每段正在播的錄音 → sec/')
p('python3 -I transcribe_edges.py $W small.en     # 每段頭尾 40 秒聽寫 → edges/')
p('python3 -I analyze.py $W                       # 和 ESV 比對 → results.json')
p('python3 -I recut.py $W small.en                # 切錯的段：從 Drive 原始 WAV 找切點、切 MP3、驗證 → new/, recut.json')
p('python3 -I make_report.py $W > report.md')
p('```')
