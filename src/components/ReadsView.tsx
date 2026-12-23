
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
  const [showMusic, setShowMusic] = useState(false);

  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [touchStart, setTouchStart] = useState<number | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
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
        } catch {}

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
    setShowMusic(false);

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
      {page?.image_url ? (
        <img
          src={page.image_url}
          alt={`Page ${page.page_number}`}
          className="sv-book-page-image"
          draggable={false}
        />
      ) : (
        <div className="sv-book-no-image">
          <span>STORYVOID READS</span>
        </div>
      )}

      {page?.content?.trim() && (
        <div className="sv-book-page-text">
          {page.content}
        </div>
      )}

      <div className="sv-book-page-number">
        PAGE {page?.page_number}
      </div>
    </div>
  );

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

  // READER
  if (selectedChapter) {
    const page = pages[pageIndex];

    const behindIndex = flipDirection === 'next'
      ? pageIndex + 1
      : pageIndex - 1;

    const behindPage = pages[behindIndex];

    return (
      <section
        ref={readerRef}
        className={`sv-reader-shell ${
          isFullscreen ? 'sv-reader-fullscreen' : ''
        }`}
      >
        <style>{`
          .sv-reader-shell {
            position: relative;
            width: 100%;
            max-width: 850px;
            margin: 0 auto;
            color: #fff;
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
            padding: 8px 10px;
            margin: 0 !important;
            background: #0e0c12;
            display: flex;
            flex-direction: column;
            gap: 6px;
          }

          .sv-reader-topbar {
            position: relative;
            z-index: 5;
            min-height: 66px;
            padding: 10px 12px;
            border: 1px solid rgba(255,255,255,.12);
            border-radius: 18px;
            background: linear-gradient(135deg,#201c25,#151319);
            box-shadow: 0 8px 24px rgba(0,0,0,.22);
          }

          .sv-reader-fullscreen .sv-reader-topbar {
            flex-shrink: 0;
            min-height: 36px;
            padding: 3px 7px;
            border-radius: 10px;
          }

          .sv-reader-stage-wrap {
            position: relative;
            width: 100%;
            flex: 1;
            min-height: 0;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .sv-book-stage {
            position: relative;
            width: 100%;
            height: 100%;
            min-height: 0;
            perspective: 1600px;
            transform-style: preserve-3d;
            touch-action: pan-y;
          }

          .sv-book-sheet {
            position: relative;
            width: 100%;
            height: 100%;
            min-height: 0;
            overflow: hidden;
            border-radius: 15px;
            background: #17131d;
            border: 1px solid rgba(255,255,255,.10);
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
            position: relative;
            width: 100%;
            height: 100%;
            overflow: hidden;
            background: #17131d;
          }

          .sv-book-page-image {
            position: absolute;
            inset: 0;
            display: block;
            width: 100%;
            height: 100%;
            object-fit: contain;
            object-position: center;
            user-select: none;
            background: #17131d;
          }

          .sv-book-page-content::after {
            content: "";
            position: absolute;
            inset: 45% 0 0;
            z-index: 1;
            pointer-events: none;
            background: linear-gradient(
              to bottom,
              transparent 0%,
              rgba(0,0,0,.18) 20%,
              rgba(0,0,0,.78) 70%,
              rgba(0,0,0,.94) 100%
            );
          }

          .sv-book-page-text {
            position: absolute;
            z-index: 2;
            left: 0;
            right: 0;
            bottom: 0;
            max-height: 46%;
            overflow-y: auto;
            color: #fff;
            font-size: clamp(14px, 2.2vw, 19px);
            line-height: 1.55;
            font-weight: 500;
            white-space: pre-wrap;
            padding: 38px 20px 34px;
            box-sizing: border-box;
            text-shadow: 0 2px 5px rgba(0,0,0,.8);
            scrollbar-width: none;
          }

          .sv-book-page-text::-webkit-scrollbar {
            display: none;
          }

          .sv-book-page-number {
            position: absolute;
            z-index: 3;
            top: 14px;
            left: 14px;
            color: #fff;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: .7px;
            background: rgba(20,18,24,.72);
            border: 1px solid rgba(255,255,255,.22);
            border-radius: 9px;
            padding: 7px 11px;
            backdrop-filter: blur(8px);
          }

          .sv-book-no-image {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            color: rgba(255,255,255,.18);
            font-size: 20px;
            font-weight: 900;
            letter-spacing: 3px;
            background: radial-gradient(circle at center,#302638,#111015);
          }

          .sv-reader-controls {
            position: relative;
            z-index: 5;
            width: min(100%, 450px);
            min-height: 52px;
            margin: 0 auto;
            padding: 5px 14px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            border: 1px solid rgba(255,255,255,.13);
            border-radius: 30px;
            background: rgba(30,27,32,.94);
            box-shadow: 0 8px 22px rgba(0,0,0,.28);
          }

          .sv-reader-controls button {
            width: 42px;
            height: 38px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            color: #ddd;
            font-size: 28px;
            line-height: 1;
          }

          .sv-reader-controls button:disabled {
            opacity: .2;
          }

          .sv-reader-progress {
            position: absolute;
            left: 0;
            bottom: 0;
            height: 3px;
            border-radius: 0 3px 3px 20px;
            background: #ff741c;
            transition: width .25s ease;
          }

          .sv-music-panel {
            position: relative;
            z-index: 6;
            display: flex;
            align-items: center;
            gap: 7px;
            padding: 9px;
            border-radius: 14px;
            background: #1a1720;
            border: 1px solid rgba(255,255,255,.10);
          }

          .sv-reader-fullscreen .sv-music-panel {
            flex-shrink: 0;
          }

          .sv-music-panel select {
            min-width: 0;
            flex: 1;
            padding: 9px;
            border-radius: 9px;
            color: #eee;
            background: #292332;
            border: 1px solid rgba(255,255,255,.1);
            font-size: 11px;
            outline: none;
          }

          .sv-music-panel button {
            flex-shrink: 0;
            width: 32px;
            height: 32px;
            border-radius: 9px;
            color: #ddd;
            background: rgba(255,255,255,.06);
          }

          .sv-reader-fullscreen .sv-reader-stage-wrap {
            flex: 1;
            min-height: 0;
          }

          .sv-reader-fullscreen .sv-book-sheet {
            border-radius: 8px;
          }

          .sv-reader-fullscreen .sv-book-page-text {
            font-size: clamp(15px, 2.5vw, 21px);
            max-height: 48%;
          }

          .sv-reader-fullscreen .sv-reader-controls {
            flex-shrink: 0;
            min-height: 42px;
          }

          @media (max-width: 480px) {
            .sv-reader-topbar {
              min-height: 62px;
              padding: 9px 10px;
            }

            .sv-book-page-text {
              font-size: 15px;
              line-height: 1.5;
              padding: 32px 15px 27px;
            }

            .sv-book-page-number {
              top: 10px;
              left: 10px;
              font-size: 10px;
            }

            .sv-reader-controls {
              min-height: 48px;
            }
          }

          @media (orientation: landscape) {
            .sv-reader-fullscreen .sv-reader-stage-wrap {
              flex: 1;
              min-height: 0;
            }

            .sv-reader-fullscreen .sv-book-sheet {
              width: 100%;
              height: 100%;
            }

            .sv-reader-fullscreen .sv-book-page-image {
              object-fit: contain;
            }

            .sv-reader-fullscreen .sv-book-page-text {
              max-height: 42%;
              font-size: 15px;
              line-height: 1.4;
            }
          }
        `}</style>
        
        {/* HEADER */}
        <div className="sv-reader-topbar">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              {isFullscreen ? (
                <span className="text-[10px] tracking-[2px] text-orange-400 font-black">
                  STORYVOID READS
                </span>
              ) : (
                <button
                  onClick={() => {
                    setSelectedChapter(null);
                    setMusicUrl('');
                    setSelectedMusicId('');
                  }}
                  className="text-orange-400 text-sm font-bold"
                >
                  ← Chapters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isFullscreen && music.length > 0 && (
                <button
                  onClick={() => setShowMusic(v => !v)}
                  className="px-3 py-2 rounded-full text-xs font-bold text-purple-200 border border-purple-400/20 bg-purple-500/15"
                >
                  ♫ Reading Music
                </button>
              )}

              <button
                onClick={onOpenCoinStore}
                className="px-3 py-2 rounded-full text-xs font-bold text-yellow-200 border border-yellow-500/20 bg-yellow-500/10 whitespace-nowrap"
              >
                🪙 {coins} Coins
              </button>

              {isFullscreen && (
                <button
                  onClick={toggleOrientation}
                  className="w-8 h-8 rounded-lg text-gray-300 text-lg"
                  aria-label="Rotate screen"
                >
                  ↻
                </button>
              )}

              <button
                onClick={toggleFullscreen}
                className="w-8 h-8 rounded-lg text-gray-300 text-lg"
                aria-label="Toggle fullscreen"
              >
                {isFullscreen ? '✕' : '⛶'}
              </button>
            </div>
          </div>

          {!isFullscreen && (
            <div className="mt-2 flex items-center gap-2 min-w-0">
              <span className="text-white text-sm font-black truncate">
                {selectedBook?.title}
              </span>
              <span className="text-gray-500">·</span>
              <span className="text-gray-400 text-sm whitespace-nowrap">
                Chapter {selectedChapter.chapter_number}
              </span>
            </div>
          )}
        </div>

        {/* MUSIC */}
        {showMusic && !isFullscreen && music.length > 0 && (
          <div className="sv-music-panel">
            <select
              value={selectedMusicId}
              onChange={e => {
                const item = music.find(m => m.id === e.target.value);
                if (item) selectMusic(item);
              }}
            >
              <option value="">Select Reading Music</option>
              {music.map(item => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>

            <button onClick={() => changeMusic(-1)} disabled={music.length < 2}>
              ‹
            </button>

            <button onClick={() => changeMusic(1)} disabled={music.length < 2}>
              ›
            </button>

            <button
              onClick={() => setRepeatMusic(v => !v)}
              className={repeatMusic ? '!text-orange-400' : ''}
              title="Repeat"
            >
              ↻
            </button>

            <button onClick={stopMusic} title="Stop music">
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

        {/* PAGE */}
        <div className="sv-reader-stage-wrap">
          <div
            className="sv-book-stage"
            onTouchStart={e => {
              setTouchStart(e.touches[0].clientX);
            }}
            onTouchEnd={e => {
              if (touchStart === null) return;

              const delta = e.changedTouches[0].clientX - touchStart;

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

        {/* PAGE CONTROLS */}
        <div className="sv-reader-controls">
          <button
            disabled={pageIndex === 0 || isFlipping}
            onClick={() => flipPage('prev')}
            aria-label="Previous page"
          >
            ‹
          </button>

          <span className="text-xs text-gray-300 font-semibold tabular-nums">
            {pageIndex + 1} / {pages.length}
          </span>

          <button
            disabled={pageIndex === pages.length - 1 || isFlipping}
            onClick={() => flipPage('next')}
            aria-label="Next page"
          >
            ›
          </button>

          <div
            className="sv-reader-progress"
            style={{
              width: `${((pageIndex + 1) / pages.length) * 100}%`
            }}
          />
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
      <section className="max-w-xl mx-auto space-y-4 text-white">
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
    <section className="max-w-3xl mx-auto space-y-4 text-white">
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
