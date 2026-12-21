#!/usr/bin/env python3
"""舊約希臘文（七十士譯本）靜態檔：public/greek-ot/<書卷編號 01-39>.json

資料來源（CC0 1.0 公共領域，不必取得許可、不必署名）：Greek Source Bible
https://openlxx.org/data — Swete《The Old Testament in Greek according to the
Septuagint》(1909–1930) 的逐字轉錄（gsb.sqlite）。瑞爸 2026-12-13 選「新約＋舊約一起」；
Rahlfs 的電子檔（CCAT）只限非商業散布、要向 CCAT 登記，所以不用。

每個檔案：{ "章:節": "經文", … }，章節用英文（＝和合本）編號，取自 gsb.sqlite 的
verses.english_ref（詩篇 23:1、約珥 2:28／3:1、瑪拉基 4:1 都已對好）。
- 詩篇標題（「Ψαλμὸς τῷ Δαυείδ.」）是 verse_lines.kind = 'T' 的那幾個詞：和合本不編
  節號，所以從第 1 節拿掉。
- Swete 印成未標重音大寫的詞（創 1:1「ΕΝ ΑΡΧΗ」等 3 節）換成 spoken_capitals 的標音寫法，
  朗讀才念得出來。

用法：GSB_SQLITE=/path/gsb.sqlite python3 scripts/greek-ot/build.py
（gsb.sqlite 不進 repo；測試 src/lib/greekBible.test.mjs 只讀產出來的 json。）
"""
import json
import os
import re
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'greek-ot')
DB = os.environ.get('GSB_SQLITE') or os.path.expanduser('~/.hermes/profiles/verserain-helper/cache/scratch/lxx/gsb.sqlite')

# 英文書卷代號（gsb.sqlite english_ref 的前綴）→ 和合本／英文聖經的書卷編號 1–39
SLUGS = [
    'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'joshua', 'judges', 'ruth',
    '1-samuel', '2-samuel', '1-kings', '2-kings', '1-chronicles', '2-chronicles', 'ezra', 'nehemiah',
    'esther', 'job', 'psalm', 'proverbs', 'ecclesiastes', 'song-of-solomon', 'isaiah', 'jeremiah', 'lamentations',
    'ezekiel', 'daniel', 'hosea', 'joel', 'amos', 'obadiah', 'jonah', 'micah', 'nahum', 'habakkuk',
    'zephaniah', 'haggai', 'zechariah', 'malachi',
]
REF_RE = re.compile(r'^(?P<slug>[a-z0-9-]+)\.(?P<chapter>\d+)\.(?P<verse>\S+)$')


def word_text(row):
    return f"{row[0] or ''}{row[1]}{row[2] or ''}"


def main():
    if not os.path.exists(DB):
        sys.exit(f'gsb.sqlite not found: {DB}')
    con = sqlite3.connect(DB)
    spoken = {(ref, n): form for ref, n, form in con.execute('SELECT ref, n, spoken FROM spoken_capitals')}
    books = {}
    stats = {'verses': 0, 'titles_stripped': 0, 'caps_fixed': 0, 'odd': []}
    rows = con.execute(
        'SELECT v.ref, v.english_ref, vt.greek FROM verses v JOIN verse_text vt ON vt.ref = v.ref'
        ' WHERE v.english_ref IS NOT NULL ORDER BY v.id').fetchall()
    for ref, english_ref, greek in rows:
        m = REF_RE.match(english_ref)
        if not m or m.group('slug') not in SLUGS:
            continue
        text = ' '.join((greek or '').split())
        # 標題：verse_lines.kind='T' 的那一行，到下一行（S／S1）之前
        lines = con.execute('SELECT n, kind FROM verse_lines WHERE ref = ? ORDER BY n', (ref,)).fetchall()
        title_n = [n for n, kind in lines if kind == 'T']
        if title_n:
            words = con.execute('SELECT pre, word, post FROM words WHERE ref = ? ORDER BY n', (ref,)).fetchall()
            start = title_n[0]
            nxt = next((n for n, kind in lines if n > start), len(words) + 1)
            title = ' '.join(' '.join(word_text(w).split()) for w in words[start - 1:nxt - 1]).strip()
            if title and text.startswith(title):
                text = text[len(title):].lstrip(' ,;·')
                stats['titles_stripped'] += 1
            else:
                stats['odd'].append(f'title-mismatch {ref}')
        # 未標音大寫 → 標音寫法
        for n, w in con.execute('SELECT n, word FROM words WHERE ref = ? ORDER BY n', (ref,)):
            form = spoken.get((ref, n))
            if form and re.search(r'[Α-Ω]{2,}', w) and w in text:
                text = text.replace(w, form, 1)
                stats['caps_fixed'] += 1
        text = text.strip()
        if not text:
            stats['odd'].append(f'empty {ref}')
            continue
        if not re.search(r'[α-ωά-ώ]', text):
            stats['odd'].append(f'no-lowercase-greek {ref}')
        key = f"{m.group('chapter')}:{m.group('verse')}"
        books.setdefault(m.group('slug'), {})[key] = text
        stats['verses'] += 1
    # 節號不是純數字的：Swete 把一節拆成兩半（31:48a、31:48b，沒有 31:48）→ 併回 31:48；
    # 一節對到英文兩節（37:4-5）→ 放在第一節；英文本那一節本身就有（2:35 跟 2:35a…）→ 只留 2:35。
    for data in books.values():
        original = set(data)
        for k in sorted(k for k in list(data) if not re.fullmatch(r'\d+:\d+', k)):
            text = data.pop(k)
            chapter, rest = k.split(':', 1)
            first = re.match(r'\d+', rest)
            if not first:
                stats['odd'].append(f'bad-key {k}')
                continue
            base = f'{chapter}:{first.group(0)}'
            if base in original:
                continue
            data[base] = f'{data[base]} {text}' if base in data else text
    missing = [s for s in SLUGS if s not in books]
    if missing:
        sys.exit(f'books without data: {missing}')
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.endswith('.json'):
            os.remove(os.path.join(OUT, old))
    total = 0
    for i, slug in enumerate(SLUGS, start=1):
        data = books[slug]
        path = os.path.join(OUT, f'{i:02d}.json')
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        total += os.path.getsize(path)
        print(f'{i:02d} {slug:16s} {len(data):5d} verses {os.path.getsize(path) / 1024:7.1f} KB')
    print('total', total, 'bytes |', json.dumps(stats, ensure_ascii=False))


if __name__ == '__main__':
    main()
