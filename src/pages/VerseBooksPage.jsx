// 經文書 Bible Books — a book of the Bible chapter by chapter (src/data/verseBooks.js):
// pick a book, then a chapter; each chapter is its own published verse set
// (one verse per card) with its own picture. 和合本 readers get the cuv sets,
// English readers the ESV ones; other languages read 和合本 for now.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, SetThumb } from '../ui';
import { BookOpen, Home } from 'lucide-react';
import { BIBLE_BOOKS } from '../bibleDictionary.js';
import { VERSE_BOOKS, bookName, bookSetId, bookVersionFor } from '../data/verseBooks.js';
import { fetchPublishedSets } from '../lib/partyApi.js';

export default function VerseBooksPage({ t, uiLang = 'zh', version = 'cuv', publishedVerseSets = [], mergePublishedSets, setSelectedSetId, setMainTab }) {
  const [bookKey, setBookKey] = useState(VERSE_BOOKS[0].key);
  const book = VERSE_BOOKS.find(b => b.key === bookKey) || VERSE_BOOKS[0];
  const bookVersion = bookVersionFor(version);
  const setById = useMemo(() => new Map((publishedVerseSets || []).map(s => [s.id, s])), [publishedVerseSets]);
  const [opening, setOpening] = useState('');
  const openingRef = useRef('');

  // Open a chapter's set page. When the full published list hasn't arrived
  // yet, fetch just that set first so the page never falls back to another set.
  const openChapter = async (id) => {
    if (openingRef.current) return;
    if (!setById.has(id)) {
      openingRef.current = id; setOpening(id);
      const sets = await fetchPublishedSets([id]);
      openingRef.current = ''; setOpening('');
      if (!sets?.length) return;
      mergePublishedSets?.(sets);
    }
    setSelectedSetId(id);
    setMainTab('versesets');
  };

  useEffect(() => { window.scrollTo?.(0, 0); }, [bookKey]);

  return (
    <div className="verse-books" data-testid="verse-books">
      <div className="verse-books__head">
        <Button variant="secondary" size="sm" icon={<Home size={18} />} onClick={() => { setSelectedSetId(null); setMainTab('versesets'); }}>{t('返回目錄', 'Back to Menu')}</Button>
        <h2 className="verse-books__title"><BookOpen size={26} aria-hidden="true" /> {t('經文書', 'Bible Books')}</h2>
        <p className="verse-books__lead">{t('每一章一個經文組，有自己的圖片和音樂。', 'Each chapter is its own verse set, with its own picture and music.')}</p>
        {bookVersion === 'cuv' && !['cuv', 'cuvs', 'zh'].includes(String(version)) && (
          <p className="verse-books__note">{t('目前提供和合本和 ESV，其他語言先看和合本。', 'Available in the Chinese Union Version and the ESV for now.')}</p>
        )}
      </div>

      <div className="verse-books__shelf" role="tablist">
        {VERSE_BOOKS.map(b => (
          <button
            key={b.key}
            type="button"
            role="tab"
            aria-selected={b.key === book.key}
            className={`verse-books__book${b.key === book.key ? ' is-active' : ''}`}
            onClick={() => setBookKey(b.key)}
            data-testid={`verse-book-${b.key}`}
          >
            <SetThumb set={{ background: b.cover }} size={72} lazy={false} />
            <span className="verse-books__book-name">{bookName(b, BIBLE_BOOKS, uiLang)}</span>
            <span className="verse-books__book-count">1–{b.chapters}</span>
          </button>
        ))}
      </div>

      {(book.sections || [{ n: 0, from: 1, to: book.chapters }]).map(sec => (
        <section key={sec.n} className="verse-books__section">
          {sec.n > 0 && (
            <h3 className="verse-books__section-title">
              {t('第 {n} 卷', 'Book {n}').replace('{n}', String(sec.n))}
              <span className="verse-books__section-range">{sec.from}–{sec.to}</span>
            </h3>
          )}
          <div className="verse-books__grid">
            {Array.from({ length: sec.to - sec.from + 1 }, (_, i) => sec.from + i).map(ch => {
              const id = bookSetId(book, ch, bookVersion);
              const set = setById.get(id);
              // A chapter still on the book's cover shows just its number; one
              // with its own picture shows that picture.
              const ownPicture = set?.background && set.background !== book.cover;
              return (
                <button key={id} type="button" className={`verse-books__chapter${ownPicture ? ' has-picture' : ''}`} onClick={() => openChapter(id)} disabled={opening === id} data-testid="verse-book-chapter" aria-label={`${bookName(book, BIBLE_BOOKS, uiLang)} ${ch}`}>
                  {ownPicture && <SetThumb set={set} size={56} />}
                  <span className="verse-books__chapter-num">{ch}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
