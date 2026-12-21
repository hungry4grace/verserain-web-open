// Shared loaders for the 聖經常見詞庫 build. The raw texts are NOT in the repo:
// fetch them once with scripts/word-bank/fetch-sources.sh into a data folder
// and pass it as WORD_BANK_DATA (default: ./.word-bank-data).
//
// Sources (all open):
//   wlc/*.xml          openscriptures/morphhb — Hebrew OT (WLC) with Strong's lemmas
//   sblgnt/*.txt       morphgnt/sblgnt — Greek NT with lemmas
//   strongs-*.js       openscriptures/strongs — Hebrew/Greek Strong's dictionaries
//   ChiUn.json KJV.json  scrollmapper/bible_databases — 和合本 (繁) and KJV
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

export const DATA = process.env.WORD_BANK_DATA || path.resolve('.word-bank-data');
const read = (f) => fs.readFileSync(path.join(DATA, f), 'utf8');

// Hebrew points/cantillation (and maqaf → space) for consonant-only comparison.
export const stripHebrew = (s) => String(s || '').normalize('NFD').replace(/[֑-ׇ]/g, (c) => (c === '־' ? ' ' : '')).replace(/[׳״]/g, '');
export const stripGreek = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function loadStrongs(file) {
  const src = read(file);
  const json = src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1);
  return JSON.parse(json);
}
export const hebrewDict = () => loadStrongs('strongs-hebrew.js');
export const greekDict = () => loadStrongs('strongs-greek.js');

// Every Hebrew word in WLC: { ref, strongs: 'H430', surface (pointed, prefixes removed), morph }
export function hebrewWords() {
  const out = [];
  for (const f of fs.readdirSync(path.join(DATA, 'wlc')).filter((x) => x.endsWith('.xml')).sort()) {
    const xml = fs.readFileSync(path.join(DATA, 'wlc', f), 'utf8');
    const verseRe = /<verse osisID="([^"]+)"[^>]*>([\s\S]*?)<\/verse>/g;
    let vm;
    while ((vm = verseRe.exec(xml))) {
      const ref = vm[1];
      const wRe = /<w ([^>]*)>([^<]*)<\/w>/g;
      let wm;
      while ((wm = wRe.exec(vm[2]))) {
        const attrs = wm[1];
        const lemma = (attrs.match(/lemma="([^"]*)"/) || [])[1] || '';
        const morph = (attrs.match(/morph="([^"]*)"/) || [])[1] || '';
        const lemParts = lemma.split('/');
        const surfParts = wm[2].split('/');
        const morphParts = morph.replace(/^H/, '').split('/');
        // The content word is the part whose lemma has digits (prefixes are letters like b, c, l, m, k, d).
        lemParts.forEach((lp, i) => {
          const num = (lp.match(/^(\d+)/) || [])[1];
          if (!num) return;
          // surface = the word as written after its prefixes, pronoun endings included (בנ/ו → בנו).
          out.push({ ref, strongs: 'H' + Number(num), surface: surfParts.slice(i).join(''), morph: morphParts[i] || '', prefixed: i > 0 });
        });
      }
    }
  }
  return out;
}

// Every Greek word in SBLGNT: { ref (BBCCVV), pos, lemma }
export function greekWords() {
  const out = [];
  for (const f of fs.readdirSync(path.join(DATA, 'sblgnt')).filter((x) => x.endsWith('.txt')).sort()) {
    for (const line of fs.readFileSync(path.join(DATA, 'sblgnt', f), 'utf8').split('\n')) {
      const c = line.trim().split(' ');
      if (c.length < 7) continue;
      out.push({ ref: c[0], pos: c[1], lemma: c[6] });
    }
  }
  return out;
}

// { 'Genesis 1:1': text } for ChiUn / KJV. Chinese text keeps no spaces.
function loadScroll(file, joinChinese) {
  const j = JSON.parse(read(file));
  const verses = [];
  j.books.forEach((b, bi) => b.chapters.forEach((c) => c.verses.forEach((v) => {
    const text = joinChinese ? v.text.replace(/\s+/g, '') : v.text;
    verses.push({ book: bi + 1, chapter: c.chapter, verse: v.verse, text, raw: v.text });
  })));
  return verses;
}
export const cuvVerses = () => loadScroll('ChiUn.json', true);
export const kjvVerses = () => loadScroll('KJV.json', false);
