import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';

type Book = {
  id: string;
  title: string;
  genre: string;
  description: string;
  cover_url: string;
};

type Chapter = {
  id: string;
  book_id: string;
  chapter_number: number;
  title: string;
  coin_price: number;
};

type Page = {
  id: string;
  page_number: number;
  content: string;
  image_url?: string | null;
};

type Music = {
  id: string;
  slot_number: number;
  title: string;
  audio_url: string;
};

interface Props {
  userId: string;
  coins: number;
  onCoinsChanged: (balance: number) => void;
  onOpenCoinStore: () => void;
  isAdmin: boolean;
}

export const ReadsView: React.FC<Props> = ({
  userId,
  coins,
  onCoinsChanged,
  onOpenCoinStore,
  isAdmin
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [music, setMusic] = useState<Music[]>([]);

  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);

  const [pageIndex, setPageIndex] = useState(0);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev'>('next');
  const [isFlipping, setIsFlipping] = useState(false);

  const [musicUrl, setMusicUrl] = useState('');
  const [selectedMusicId, setSelectedMusicId] = useState('');
  const [repeatMusic, setRepeatMusic] = useState(true);

  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [touchStart, setTouchStart] = useState<number | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);

  // Admin Panel se Books ON/OFF control
  const [booksEnabled, setBooksEnabled] = useState(true);

  const readerRef = useRef<HTMLElement | null>(null);

  const loadBooks = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from('books')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setBooks((data || []) as Book[]);
    }

    setLoading(false);
  };

  useEffect(() => {
    const initializeBooks = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('books_settings')
        .select('is_enabled')
        .eq('id', 1)
        .maybeSingle();

      if (error) {
        setMessage(error.message);
        setLoading(false);
        return;
      }

      const enabled = data?.is_enabled ?? true;
      setBooksEnabled(enabled);

      if (enabled) {
        await loadBooks();
      } else {
        setBooks([]);
        setLoading(false);
      }
    };

    initializeBooks();
  }, []);

  useEffect(() => {
    const updateFullscreen = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);

      if (!active) {
        try {
          (screen as any).orientation?.unlock?.();
        } catch {
          // Device orientation unlock is optional.
        }

        setIsLandscape(false);
      }
    };

    document.addEventListener('fullscreenchange', updateFullscreen);

    return () => {
      document.removeEventListener('fullscreenchange', updateFullscreen);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (!readerRef.current?.requestFullscreen) {
          setMessage('Is device/browser mein fullscreen supported nahi hai.');
          return;
        }

        await readerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setMessage('Fullscreen start nahi hua. Device/browser support check karo.');
    }
  };

  const toggleOrientation = async () => {
    if (!isFullscreen) {
      setMessage('Pehle fullscreen ON karo, phir rotation try karo.');
      return;
    }

    try {
      const orientation = (screen as any).orientation;

      if (!orientation?.lock) {
        setMessage('Rotation lock supported nahi hai. Phone ka Auto-rotate ON karo.');
        return;
      }

      const nextOrientation = isLandscape ? 'portrait' : 'landscape';

      await orientation.lock(nextOrientation);
      setIsLandscape(!isLandscape);
    } catch {
      setMessage('Rotation lock nahi hua. Phone ka Auto-rotate ON karke dekho.');
    }
  };

  const openBook = async (book: Book) => {
    setSelectedBook(book);
    setSelectedChapter(null);
    setMessage('');

    const [chapterResult, unlockResult, musicResult] = await Promise.all([
      supabase
        .from('book_chapters')
        .select('id,book_id,chapter_number,title,coin_price')
        .eq('book_id', book.id)
        .eq('is_published', true)
        .order('chapter_number'),

      supabase
        .from('book_unlocks')
        .select('chapter_id')
        .eq('user_id', userId),

      supabase
        .from('book_music')
        .select('id,slot_number,title,audio_url')
        .eq('book_id', book.id)
        .eq('is_active', true)
        .order('slot_number')
    ]);

    if (chapterResult.error) {
      setMessage(chapterResult.error.message);
      return;
    }

    setChapters((chapterResult.data || []) as Chapter[]);

    const unlockMap: Record<string, boolean> = {};

    (unlockResult.data || []).forEach((item: any) => {
      unlockMap[item.chapter_id] = true;
    });

    setUnlocked(unlockMap);
    setMusic((musicResult.data || []) as Music[]);
  };

  const openChapter = async (chapter: Chapter) => {
    setMessage('');

    if (chapter.coin_price > 0 && !unlocked[chapter.id]) {
      const { data, error } = await supabase.rpc(
        'unlock_book_chapter',
        { p_chapter_id: chapter.id }
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      const result = Array.isArray(data) ? data[0] : data;

      if (result?.message === 'insufficient_coins') {
        setMessage('Coins kam hain. Coin Store se coins le lo.');
        return;
      }

      if (
        result?.message !== 'unlocked' &&
        result?.message !== 'already_unlocked'
      ) {
        setMessage(result?.message || 'Chapter unlock nahi ho paya.');
        return;
      }

      if (typeof result.balance === 'number') {
        onCoinsChanged(result.balance);
      }

      setUnlocked(prev => ({
        ...prev,
        [chapter.id]: true
      }));
    }

    const { data, error } = await supabase
      .from('book_pages')
      .select('id,page_number,content,image_url')
      .eq('chapter_id', chapter.id)
      .order('page_number');

    if (error) {
      setMessage(error.message);
      return;
    }

    if (!data || data.length === 0) {
      setMessage('Is chapter ke pages abhi add nahi hue hain.');
      return;
    }

    setSelectedChapter(chapter);
    setPages(data as Page[]);
    setIsFlipping(false);

    const { data: progress } = await supabase
      .from('book_reading_progress')
      .select('chapter_id,page_number')
      .eq('user_id', userId)
      .eq('book_id', chapter.book_id)
      .maybeSingle();

    const savedPage =
      progress?.chapter_id === chapter.id
        ? progress.page_number
        : 1;

    const savedIndex = data.findIndex(
      (item: any) => item.page_number === savedPage
    );

    setPageIndex(savedIndex >= 0 ? savedIndex : 0);
  };

  const saveProgress = async (index: number) => {
    if (!selectedBook || !selectedChapter || !pages[index]) return;

    const { error } = await supabase
      .from('book_reading_progress')
      .upsert({
        user_id: userId,
        book_id: selectedBook.id,
        chapter_id: selectedChapter.id,
        page_number: pages[index].page_number,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,book_id'
      });

    if (error) {
      console.error('Reading progress error:', error);
    }
  };

  const flipPage = (direction: 'next' | 'prev') => {
    if (isFlipping) return;

    const nextIndex = direction === 'next'
      ? pageIndex + 1
      : pageIndex - 1;

    if (nextIndex < 0 || nextIndex >= pages.length) return;

    setFlipDirection(direction);
    setIsFlipping(true);

    window.setTimeout(() => {
      setPageIndex(nextIndex);
      saveProgress(nextIndex);
      setIsFlipping(false);
    }, 520);
  };

  const selectMusic = (item: Music) => {
    setSelectedMusicId(item.id);
    setMusicUrl(item.audio_url);
  };

  const changeMusic = (direction: number) => {
    if (music.length === 0) return;

    const currentIndex = music.findIndex(
      item => item.id === selectedMusicId
    );

    const startIndex = currentIndex < 0 ? 0 : currentIndex;

    const nextIndex =
      (startIndex + direction + music.length) % music.length;

    selectMusic(music[nextIndex]);
  };

  const stopMusic = () => {
    setMusicUrl('');
    setSelectedMusicId('');
  };

  const renderPageContent = (page?: Page) => (
    <div className="sv-book-page-content">
      {page?.image_url && (
        <img
          src={page.image_url}
          alt={`Page ${page.page_number}`}
          className="sv-book-page-image"
          draggable={false}
        />
      )}

      {page?.content?.trim() && (
        <div className="sv-book-page-text">
          {page.content}
        </div>
      )}

      <div className="sv-book-page-number">
        {page?.page_number}
      </div>
    </div>
  );
    // Books system OFF hone par user ko reader/catalog nahi dikhega
  if (!booksEnabled) {
    return (
      <section className="max-w-3xl mx-auto text-center py-16">
        <div className="text-5xl mb-4">📚</div>
        <h2 className="text-xl font-bold text-white">
          Books Temporarily Unavailable
        </h2>
        <p className="text-sm text-gray-400 mt-2">
          Books section is currently unavailable. Please check back later.
        </p>
      </section>
    );
  }

  // PAGE READER
  if (selectedChapter) {
    const page = pages[pageIndex];

    const behindIndex = flipDirection === 'next'
      ? pageIndex + 1
      : pageIndex - 1;

    const behindPage = pages[behindIndex];

    return (
      <section
        ref={readerRef}
        className={`sv-reader-shell max-w-2xl mx-auto space-y-2 ${
          isFullscreen ? 'sv-reader-fullscreen' : ''
        }`}
      >
        <style>{`
          .sv-reader-shell {
            position: relative;
          }

          .sv-reader-fullscreen {
            position: fixed !important;
            inset: 0;
            z-index: 99999;
            width: 100%;
            max-width: none !important;
            height: 100dvh;
            min-height: 100dvh;
            overflow: hidden;
            box-sizing: border-box;
            padding: 6px 8px;
            margin: 0 !important;
            background: #0e0c12;
            display: flex;
            flex-direction: column;
            gap: 3px;
          }

          .sv-book-stage {
            position: relative;
            width: 100%;
            perspective: 1600px;
            transform-style: preserve-3d;
            touch-action: pan-y;
          }

          .sv-book-sheet {
            position: relative;
            width: 100%;
            aspect-ratio: 3 / 4;
            max-height: 76vh;
            min-height: 420px;
            overflow: hidden;
            border-radius: 5px 14px 14px 5px;
            background: #17131d;
            border: 1px solid rgba(255,255,255,.12);
            box-shadow: 0 12px 35px rgba(0,0,0,.35);
          }

          .sv-book-under {
            position: absolute;
            inset: 0;
            z-index: 1;
          }

          .sv-book-front {
            position: absolute;
            inset: 0;
            z-index: 2;
            background: #17131d;
            transform-style: preserve-3d;
            backface-visibility: hidden;
            -webkit-backface-visibility: hidden;
          }

          .sv-book-front.sv-flip-next {
            transform-origin: left center;
            animation: svFlipNext .52s ease-in forwards;
          }

          .sv-book-front.sv-flip-prev {
            transform-origin: right center;
            animation: svFlipPrev .52s ease-in forwards;
          }

          @keyframes svFlipNext {
            0% { transform: rotateY(0deg); }
            100% { transform: rotateY(-180deg); }
          }

          @keyframes svFlipPrev {
            0% { transform: rotateY(0deg); }
            100% { transform: rotateY(180deg); }
          }

          .sv-book-page-content {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            overflow: auto;
            padding: 10px;
            background: #17131d;
            box-sizing: border-box;
          }

          .sv-book-page-image {
            display: block;
            width: 100%;
            height: 100%;
            min-height: 0;
            flex: 1;
            object-fit: contain;
            object-position: center;
            user-select: none;
          }

          .sv-book-page-text {
            width: 100%;
            color: #f3f0f6;
            font-size: 16px;
            line-height: 1.8;
            white-space: pre-wrap;
            padding: 12px 8px;
            box-sizing: border-box;
          }

          .sv-book-page-number {
            flex-shrink: 0;
            color: #8b8295;
            font-size: 10px;
            padding: 5px;
          }

          .sv-reader-fullscreen .sv-reader-stage-wrap {
            flex: 0 1 auto;
            min-height: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 0;
          }

          .sv-reader-fullscreen .sv-book-stage {
            height: auto;
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .sv-reader-fullscreen .sv-book-sheet {
            width: min(88vw, 62dvh);
            height: 78dvh;
            max-height: 78dvh;
            min-height: 0;
            aspect-ratio: 3 / 4;
          }

          .sv-reader-fullscreen .sv-book-page-content {
            padding: 4px;
          }

          .sv-reader-fullscreen .sv-reader-topbar {
            flex-shrink: 0;
            min-height: 22px;
            padding-top: 0;
            padding-bottom: 0;
          }

          .sv-reader-fullscreen .sv-reader-controls {
            flex-shrink: 0;
            min-height: 30px;
            padding: 0;
            margin-top: -2px;
          }

          .sv-reader-fullscreen .sv-book-page-text {
            font-size: 17px;
          }

          .sv-reader-fullscreen .sv-book-page-image {
            width: 100%;
            height: 100%;
            object-fit: contain;
            object-position: center;
            flex: 1;
          }

          @media (max-width: 480px) {
            .sv-book-sheet {
              min-height: 0;
              max-height: 74vh;
              aspect-ratio: 3 / 4;
            }

            .sv-book-page-content {
              padding: 6px;
            }
          }

          @media (orientation: landscape) {
            .sv-reader-fullscreen .sv-reader-stage-wrap {
              flex: 0 1 auto;
              min-height: 0;
            }

            .sv-reader-fullscreen .sv-book-stage {
              height: auto;
              width: 100%;
            }

            .sv-reader-fullscreen .sv-book-sheet {
              width: min(62dvh, 88vw);
              height: 78dvh;
              max-height: 78dvh;
              min-height: 0;
              aspect-ratio: 3 / 4;
            }

            .sv-reader-fullscreen .sv-book-page-image {
              width: 100%;
              height: 100%;
              max-height: 100%;
              object-fit: contain;
            }
          }

          @media (orientation: portrait) {
            .sv-reader-fullscreen .sv-book-sheet {
              width: min(88vw, 55dvh);
              height: 76dvh;
              max-height: 76dvh;
            }
          }
        `}</style>

        <div className="sv-reader-topbar flex items-center justify-between px-1 py-1">
          {isFullscreen ? (
            <span className="text-[9px] tracking-[2px] text-orange-400 font-bold">
              STORYVOID READS
            </span>
          ) : (
            <>
              <button
                onClick={() => setSelectedChapter(null)}
                className="text-orange-400 text-sm font-bold"
              >
                ← Chapters
              </button>

              <span className="text-xs text-gray-400 truncate mx-2">
                {selectedChapter.title}
              </span>
            </>
          )}

          <div className="flex items-center gap-1 shrink-0">
            {isFullscreen && (
              <button
                onClick={toggleOrientation}
                className="w-8 h-8 rounded-lg text-gray-300 text-lg"
                aria-label="Rotate screen"
                title="Rotate screen"
              >
                ↻
              </button>
            )}

            <button
              onClick={toggleFullscreen}
              className="w-8 h-8 rounded-lg text-gray-300 text-lg"
              aria-label="Toggle fullscreen"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? '✕' : '⛶'}
            </button>
          </div>
        </div>

        {!isFullscreen && music.length > 0 && (
          <div className="flex items-center gap-1.5 px-2 py-2 rounded-xl bg-[#17131d]/80 border border-white/10">
            <span className="text-[11px] text-orange-400 font-semibold whitespace-nowrap">
              🎵 Reading Music
            </span>

            <select
              value={selectedMusicId}
              onChange={e => {
                const item = music.find(m => m.id === e.target.value);
                if (item) selectMusic(item);
              }}
              className="min-w-0 flex-1 text-[10px] px-2 py-2 rounded-lg bg-[#292332] text-gray-200 border border-white/10 outline-none"
            >
              <option value="">Select</option>
              {music.map(item => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>

            <button
              onClick={() => changeMusic(-1)}
              disabled={music.length < 2}
              className="w-7 h-7 shrink-0 rounded-lg bg-white/5 text-gray-300 disabled:opacity-30"
            >
              ‹
            </button>

            <button
              onClick={() => changeMusic(1)}
              disabled={music.length < 2}
              className="w-7 h-7 shrink-0 rounded-lg bg-white/5 text-gray-300 disabled:opacity-30"
            >
              ›
            </button>

            <button
              onClick={() => setRepeatMusic(v => !v)}
              className={`w-7 h-7 shrink-0 rounded-lg text-xs ${
                repeatMusic
                  ? 'bg-orange-500/20 text-orange-400'
                  : 'bg-white/5 text-gray-400'
              }`}
              title="Repeat"
            >
              ↻
            </button>

            <button
              onClick={stopMusic}
              className="w-7 h-7 shrink-0 rounded-lg bg-white/5 text-gray-400"
              title="Stop music"
            >
              ×
            </button>
          </div>
        )}

        {musicUrl && (
          <audio
            key={musicUrl}
            src={musicUrl}
            autoPlay
            loop={repeatMusic}
            className="hidden"
          />
        )}

        <div className="sv-reader-stage-wrap">
          <div
            className="sv-book-stage"
            onTouchStart={e => {
              setTouchStart(e.touches[0].clientX);
            }}
            onTouchEnd={e => {
              if (touchStart === null) return;

              const delta =
                e.changedTouches[0].clientX - touchStart;

              if (Math.abs(delta) > 45) {
                flipPage(delta < 0 ? 'next' : 'prev');
              }

              setTouchStart(null);
            }}
          >
            <div className="sv-book-sheet">
              <div className="sv-book-under">
                {renderPageContent(isFlipping ? behindPage : page)}
              </div>

              <div
                key={`${page?.id}-${isFlipping ? 'turning' : 'static'}`}
                className={`sv-book-front ${
                  isFlipping
                    ? flipDirection === 'next'
                      ? 'sv-flip-next'
                      : 'sv-flip-prev'
                    : ''
                }`}
              >
                {renderPageContent(page)}
              </div>
            </div>
          </div>
        </div>

        <div className="sv-reader-controls flex items-center justify-center gap-5 py-1">
          <button
            disabled={pageIndex === 0 || isFlipping}
            onClick={() => flipPage('prev')}
            className="w-9 h-8 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xl flex items-center justify-center disabled:opacity-20"
            aria-label="Previous page"
          >
            ‹
          </button>

          <span className="text-[10px] text-gray-500">
            {pageIndex + 1} / {pages.length}
          </span>

          <button
            disabled={pageIndex === pages.length - 1 || isFlipping}
            onClick={() => flipPage('next')}
            className="w-9 h-8 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xl flex items-center justify-center disabled:opacity-20"
            aria-label="Next page"
          >
            ›
          </button>
        </div>

        {message && (
          <p className="text-xs text-orange-300 text-center px-2">
            {message}
          </p>
        )}
      </section>
    );
}
    // BOOK DETAILS
  if (selectedBook) {
    return (
      <section className="max-w-xl mx-auto space-y-4">
        <button
          onClick={() => setSelectedBook(null)}
          className="text-orange-400 text-sm font-bold"
        >
          ← All Books
        </button>

        <div className="flex gap-4 bg-[#17131d] border border-[#302b39] rounded-2xl p-3">
          {selectedBook.cover_url && (
            <img
              src={selectedBook.cover_url}
              alt=""
              className="w-28 h-40 object-cover rounded-xl"
            />
          )}

          <div className="min-w-0">
            <h2 className="font-black text-lg">
              {selectedBook.title}
            </h2>

            <p className="text-xs text-orange-400 mt-1">
              {selectedBook.genre}
            </p>

            <p className="text-xs text-gray-400 mt-3">
              {selectedBook.description}
            </p>
          </div>
        </div>

        <h3 className="font-bold">Chapters</h3>

        {chapters.map(ch => (
          <button
            key={ch.id}
            onClick={() => openChapter(ch)}
            className="w-full flex items-center justify-between p-4 rounded-xl bg-[#17131d] border border-[#302b39] text-left"
          >
            <span>
              <b>Chapter {ch.chapter_number}</b>
              <span className="block text-xs text-gray-400">
                {ch.title}
              </span>
            </span>

            <span className="text-orange-400 text-sm font-bold">
              {unlocked[ch.id] || ch.coin_price === 0
                ? 'Read →'
                : `🔒 ${ch.coin_price} Coins`}
            </span>
          </button>
        ))}

        {message && (
          <div className="text-sm text-orange-300">
            {message}

            {message.includes('Coins kam') && (
              <button
                onClick={onOpenCoinStore}
                className="underline ml-2"
              >
                Open Coin Store
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  // BOOK CATALOG
  return (
    <section className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black">
            STORYVOID <span className="text-orange-500">READS</span>
          </h1>

          <p className="text-xs text-gray-400">
            Stories you can read, one page at a time.
          </p>
        </div>

        <span className="text-orange-400 text-sm font-bold">
          🪙 {coins}
        </span>
      </div>

      {loading ? (
        <p className="text-center text-gray-400 py-12">
          Loading books...
        </p>
      ) : books.length === 0 ? (
        <div className="text-center py-16 bg-[#17131d] rounded-2xl border border-[#302b39]">
          <div className="text-4xl mb-3">📖</div>

          <p className="font-bold">Books coming soon</p>

          <p className="text-xs text-gray-500 mt-1">
            {isAdmin
              ? 'Publish your first book from Admin → Books.'
              : 'New books will appear here soon.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {books.map(book => (
            <button
              key={book.id}
              onClick={() => openBook(book)}
              className="text-left bg-[#17131d] rounded-2xl overflow-hidden border border-[#302b39]"
            >
              {book.cover_url ? (
                <img
                  src={book.cover_url}
                  alt=""
                  className="w-full aspect-[3/4] object-cover"
                />
              ) : (
                <div className="w-full aspect-[3/4] bg-[#241c2d] flex items-center justify-center text-5xl">
                  📕
                </div>
              )}

              <div className="p-3">
                <p className="font-bold text-sm line-clamp-2">
                  {book.title}
                </p>

                <p className="text-[10px] text-orange-400 mt-1">
                  {book.genre}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {message && (
        <p className="text-sm text-red-400">{message}</p>
      )}
    </section>
  );
};

export default ReadsView;
