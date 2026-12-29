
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
  reading_mode: 'comic' | 'scroll';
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
  initialBookId?: string | null;
  onBackToSearch?: () => void;
}

export const ReadsView: React.FC<Props> = ({
  userId,
  coins,
  onCoinsChanged,
  onOpenCoinStore,
  isAdmin,
  initialBookId = null,
  onBackToSearch
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [bookViewCounts, setBookViewCounts] = useState<Record<string, number>>({});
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
  const [followedBookIds, setFollowedBookIds] = useState<string[]>([]);

  const readerRef = useRef<HTMLElement | null>(null);
  const scrollStoryRef = useRef<HTMLDivElement | null>(null);
  const scrollSaveTimerRef = useRef<number | null>(null);

  const readFollowsKey = `storyvoid_reads_follows_${userId}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(readFollowsKey);
      const parsed = saved ? JSON.parse(saved) : [];
      setFollowedBookIds(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      console.error('Reads follows loading error:', error);
      setFollowedBookIds([]);
    }
  }, [readFollowsKey]);

  const toggleBookFollow = (bookId: string) => {
    setFollowedBookIds(previous => {
      const updated = previous.includes(bookId)
        ? previous.filter(id => id !== bookId)
        : [...previous, bookId];
      try {
        localStorage.setItem(readFollowsKey, JSON.stringify(updated));
      } catch (error) {
        console.error('Reads follows save error:', error);
      }
      return updated;
    });
  };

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
      const { data: viewRows, error: viewsError } = await supabase.rpc('get_book_view_counts');
      if (viewsError) {
        console.error('Book view counts loading error:', viewsError);
      } else {
        const counts = Object.fromEntries((viewRows || []).map((row: { book_id: string; view_count: number | string }) => [row.book_id, Number(row.view_count) || 0]));
        setBookViewCounts(counts);
      }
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

  useEffect(() => {
    const handleHardwareBack = (event: Event) => {
      if (isFullscreen) {
        event.preventDefault();
        void document.exitFullscreen().catch(() => setIsFullscreen(false));
        return;
      }
      if (selectedChapter) {
        event.preventDefault();
        setSelectedChapter(null);
        setMusicUrl('');
        setSelectedMusicId('');
        return;
      }
      if (selectedBook) {
        event.preventDefault();
        if (onBackToSearch) onBackToSearch();
        else setSelectedBook(null);
      }
    };
    window.addEventListener('storyvoid:back', handleHardwareBack);
    return () => window.removeEventListener('storyvoid:back', handleHardwareBack);
  }, [isFullscreen, selectedChapter, selectedBook, onBackToSearch]);

  const openBook = async (book: Book) => {
    setSelectedBook(book);
    setSelectedChapter(null);
    setMessage('');

    const { data: updatedViewCount, error: viewError } = await supabase.rpc('record_book_view', {
      p_book_id: book.id
    });
    if (viewError) {
      console.error('Book view tracking error:', viewError);
    } else if (updatedViewCount !== null && updatedViewCount !== undefined) {
      const count = Number(updatedViewCount);
      if (Number.isFinite(count)) {
        setBookViewCounts(previous => ({ ...previous, [book.id]: count }));
      }
    }

    let chapterResult = await supabase
      .from('book_chapters')
      .select('id,book_id,chapter_number,title,coin_price,reading_mode')
      .eq('book_id', book.id)
      .eq('is_published', true)
      .order('chapter_number');

    // Keep legacy Comic Pages readable if the new migration has not been applied yet.
    if (chapterResult.error && /reading_mode|column.*does not exist|schema cache/i.test(chapterResult.error.message)) {
      const legacyResult = await supabase
        .from('book_chapters')
        .select('id,book_id,chapter_number,title,coin_price')
        .eq('book_id', book.id)
        .eq('is_published', true)
        .order('chapter_number');
      chapterResult = { ...legacyResult, data: (legacyResult.data || []).map(chapter => ({ ...chapter, reading_mode: 'comic' as const })) };
    }

    const [unlockResult, musicResult] = await Promise.all([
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
  
  useEffect(() => {
    if (loading || !initialBookId || selectedBook?.id === initialBookId) return;
    const match = books.find(item => item.id === initialBookId);
    if (match) void openBook(match);
  }, [initialBookId, loading, books, selectedBook?.id]);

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

    const restoredIndex = savedIndex >= 0 ? savedIndex : 0;
    setPageIndex(restoredIndex);

    // Opening a chapter itself records the book in the latest-10 reading history.
    const { error: initialProgressError } = await supabase
      .from('book_reading_progress')
      .upsert({
        user_id: userId,
        book_id: chapter.book_id,
        chapter_id: chapter.id,
        page_number: data[restoredIndex]?.page_number || 1,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,book_id' });

    if (initialProgressError) {
      console.error('Initial reading history save error:', initialProgressError);
    } else {
      const { data: recentBooks, error: recentBooksError } = await supabase
        .from('book_reading_progress')
        .select('book_id')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });
      if (!recentBooksError) {
        const keepIds = (recentBooks || []).slice(0, 10).map((item: any) => item.book_id);
        if (keepIds.length) {
          const { error: cleanupError } = await supabase
            .from('book_reading_progress')
            .delete()
            .eq('user_id', userId)
            .not('book_id', 'in', `(${keepIds.join(',')})`);
          if (cleanupError) console.error('Old reading history cleanup error:', cleanupError);
        }
      }
    }

    if (chapter.reading_mode === 'scroll') {
      window.setTimeout(() => {
        const savedScene = scrollStoryRef.current?.children[restoredIndex] as HTMLElement | undefined;
        savedScene?.scrollIntoView({ block: 'start' });
      }, 80);
    }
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
      return;
    }

    // Keep only the 10 most recently read books for this user.
    const { data: recentProgress, error: historyError } = await supabase
      .from('book_reading_progress')
      .select('book_id')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (historyError) {
      console.error('Reading history limit error:', historyError);
      return;
    }

    const keepBookIds = (recentProgress || []).slice(0, 10).map((item: any) => item.book_id);
    if (keepBookIds.length) {
      const { error: cleanupError } = await supabase
        .from('book_reading_progress')
        .delete()
        .eq('user_id', userId)
        .not('book_id', 'in', `(${keepBookIds.join(',')})`);
      if (cleanupError) console.error('Old reading history cleanup error:', cleanupError);
    }
  };

  const handleScrollStory = (event: React.UIEvent<HTMLDivElement>) => {
    const container = event.currentTarget;
    const containerTop = container.getBoundingClientRect().top;
    const marker = container.clientHeight * 0.35;
    let activeIndex = 0;
    Array.from(container.children).forEach((child, index) => {
      if ((child as HTMLElement).getBoundingClientRect().top - containerTop <= marker) activeIndex = index;
    });
    if (scrollSaveTimerRef.current !== null) window.clearTimeout(scrollSaveTimerRef.current);
    if (activeIndex === pageIndex) return;
    setPageIndex(activeIndex);
    scrollSaveTimerRef.current = window.setTimeout(() => { void saveProgress(activeIndex); }, 650);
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
        <div className="sv-book-page-image-wrap">
          <img
            src={page.image_url}
            alt={`Page ${page.page_number}`}
            className="sv-book-page-image"
            draggable={false}
          />
        </div>
      ) : (
        <>
          <div className="sv-book-no-image">
            <span>STORYVOID READS</span>
          </div>
          {page?.content?.trim() && (
            <div className="sv-book-page-text">
              {page.content}
            </div>
          )}
        </>
      )}

      <div className="sv-book-page-number">
        {page?.page_number}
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
  if (selectedChapter?.reading_mode === 'scroll') {
    return (
      <section ref={readerRef} className={`sv-scroll-reader ${isFullscreen ? 'sv-scroll-reader-fullscreen' : ''}`}>
        <style>{`
          .sv-scroll-reader { width:100%; max-width:850px; margin:0 auto; color:#fff; }
          .sv-scroll-reader-fullscreen { position:fixed!important; inset:0; z-index:99999; width:100%; max-width:none; height:100dvh; background:#100e13; padding:10px 12px; box-sizing:border-box; display:flex; flex-direction:column; }
          .sv-scroll-toolbar { position:sticky; top:0; z-index:10; display:flex; align-items:center; gap:10px; padding:11px 12px; border:1px solid rgba(255,255,255,.1); border-radius:14px; background:#1b1820; }
          .sv-scroll-toolbar select { min-width:0; max-width:48%; padding:8px; border-radius:9px; color:#eee; background:#292332; font-size:11px; }
          .sv-scroll-toolbar button { flex-shrink:0; padding:8px 10px; border-radius:9px; color:#eee; background:rgba(255,255,255,.08); font-size:11px; }
          .sv-scroll-exit { margin-left:auto; width:36px; height:36px; display:flex; align-items:center; justify-content:center; padding:0!important; border-radius:50%!important; background:rgba(255,255,255,.08)!important; color:#eee; font-size:24px!important; line-height:1; }
          .sv-scroll-content { max-height:calc(100dvh - 120px); overflow-y:auto; overscroll-behavior:contain; padding:14px 2px 34px; scrollbar-width:thin; scrollbar-color:#514657 transparent; }
          .sv-scroll-reader-fullscreen .sv-scroll-content { flex:1; min-height:0; max-height:none; padding-top:10px; }
          .sv-scroll-scene { overflow:hidden; margin:0 auto 24px; max-width:760px; border:1px solid rgba(255,255,255,.08); border-radius:16px; background:#1b1820; scroll-margin-top:12px; }
          .sv-scroll-scene img { display:block; width:100%; max-height:460px; aspect-ratio:16/9; object-fit:contain; background:#121015; }
          .sv-scroll-scene-copy { padding:18px 18px 22px; color:#eee6dc; font-family:Georgia,'Times New Roman',serif; font-size:16px; line-height:1.8; white-space:pre-wrap; }
          .sv-scroll-scene-number { margin-bottom:9px; color:#ff9a58; font-family:Arial,sans-serif; font-size:10px; font-weight:800; letter-spacing:1.5px; text-transform:uppercase; }
          .sv-scroll-footer { position:sticky; bottom:0; display:flex; justify-content:center; padding:9px; color:#c9bfce; background:linear-gradient(transparent,#100e13 35%); font-size:10px; }
          @media(max-width:600px) { .sv-scroll-content { max-height:calc(100dvh - 112px); padding:10px 0 26px; } .sv-scroll-scene { margin-bottom:18px; border-radius:13px; } .sv-scroll-scene-copy { padding:15px 15px 19px; font-size:15px; line-height:1.75; } }
        `}</style>
        <div className="sv-scroll-toolbar">
          {isFullscreen ? (
            <>
              <select value={selectedMusicId} onChange={e => { const item = music.find(m => m.id === e.target.value); if (item) selectMusic(item); }} aria-label="Choose reading music">
                <option value="">Choose music</option>
                {music.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
              <button onClick={() => changeMusic(-1)} disabled={music.length < 2}>‹</button>
              <button onClick={() => changeMusic(1)} disabled={music.length < 2}>›</button>
              <button onClick={() => setRepeatMusic(v => !v)}>{repeatMusic ? '↻' : 'Repeat'}</button>
              <button onClick={stopMusic}>Stop</button>
              <button className="sv-scroll-exit" onClick={toggleFullscreen} aria-label="Exit fullscreen" title="Back">×</button>
            </>
          ) : (
            <>
              <button onClick={() => { setSelectedChapter(null); setMusicUrl(''); setSelectedMusicId(''); }}>← Chapters</button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">{selectedBook?.title}</div>
                <div className="mt-1 text-[9px] font-bold tracking-wider text-gray-400">CHAPTER {selectedChapter.chapter_number} · SCROLL STORY</div>
              </div>
              {music.length > 0 && <button onClick={() => setShowMusic(v => !v)} aria-label="Reading music">♫</button>}
              <button onClick={toggleFullscreen} aria-label="Fullscreen">⛶</button>
            </>
          )}
        </div>
        {!isFullscreen && showMusic && music.length > 0 && (
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-[#1b1820] p-3">
            <select className="min-w-0 flex-1 rounded-lg bg-[#292332] p-2 text-xs text-white" value={selectedMusicId} onChange={e => { const item = music.find(m => m.id === e.target.value); if (item) selectMusic(item); }}>
              <option value="">Choose music</option>
              {music.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
            <button onClick={() => changeMusic(-1)} className="rounded-lg bg-white/10 px-3 py-2">‹</button>
            <button onClick={() => changeMusic(1)} className="rounded-lg bg-white/10 px-3 py-2">›</button>
            <button onClick={stopMusic} className="rounded-lg bg-white/10 px-3 py-2">×</button>
          </div>
        )}
        {musicUrl && <audio key={musicUrl} src={musicUrl} autoPlay loop={repeatMusic} className="hidden" />}
        <div ref={scrollStoryRef} className="sv-scroll-content" onScroll={handleScrollStory}>
          {pages.map((scene, index) => (
            <article key={scene.id} className="sv-scroll-scene">
              {scene.image_url && <img src={scene.image_url} alt={`Scene ${index + 1}`} loading={index > 1 ? 'lazy' : 'eager'} />}
              <div className="sv-scroll-scene-copy">
                <div className="sv-scroll-scene-number">Scene {index + 1}</div>
                {scene.content}
              </div>
            </article>
          ))}
        </div>
        <div className="sv-scroll-footer">SCENE {Math.min(pageIndex + 1, pages.length)} OF {pages.length} · KEEP SCROLLING</div>
        {message && <p className="mt-2 text-center text-xs text-orange-300">{message}</p>}
      </section>
    );
  }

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
            display: flex;
            flex-direction: column;
            gap: 12px;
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
            padding: 10px 12px;
            margin: 0 !important;
            background: #100e13;
            gap: 9px;
          }

          .sv-reader-topbar {
            position: relative;
            z-index: 5;
            padding: 12px 14px;
            border: 1px solid rgba(255,255,255,.09);
            border-radius: 16px;
            background: #1b1820;
          }

          .sv-reader-fullscreen .sv-reader-topbar {
            flex-shrink: 0;
            padding: 7px 10px;
            border-radius: 12px;
          }

          .sv-reader-back {
            flex-shrink: 0;
            color: #ff8a3d;
            font-size: 12px;
            font-weight: 800;
            white-space: nowrap;
          }

          .sv-reader-heading {
            padding-left: 10px;
            border-left: 1px solid rgba(255,255,255,.12);
          }

          .sv-reader-book-title {
            overflow: hidden;
            color: #fff;
            font-size: 13px;
            font-weight: 900;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .sv-reader-chapter-title {
            margin-top: 3px;
            color: #9d96a5;
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 1px;
          }

          .sv-reader-music-toggle,
          .sv-reader-exit {
            display: flex;
            width: 36px;
            height: 36px;
            flex-shrink: 0;
            align-items: center;
            justify-content: center;
            border-radius: 11px;
            color: #ded6e8;
            background: rgba(255,255,255,.07);
            font-size: 19px;
          }

          .sv-reader-music-toggle.is-active {
            color: #e4c7ff;
            background: rgba(157,91,220,.22);
          }

          .sv-fullscreen-music select {
            min-width: 0;
            flex: 1;
            padding: 8px 9px;
            border-radius: 9px;
            color: #eee;
            background: #292332;
            border: 1px solid rgba(255,255,255,.1);
            font-size: 11px;
            outline: none;
          }

          .sv-fullscreen-music button {
            width: 32px;
            height: 32px;
            flex-shrink: 0;
            border-radius: 9px;
            color: #ddd;
            background: rgba(255,255,255,.07);
            font-size: 17px;
          }

          .sv-fullscreen-music button:disabled { opacity: .3; }
          .sv-fullscreen-music button.is-active { color: #ff8a3d; }

          .sv-reader-stage-wrap {
            position: relative;
            width: 100%;
            height: min(68vh, 760px);
            min-height: 420px;
            display: flex;
            align-items: stretch;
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
            border-radius: 18px;
            background: #f5efe4;
            border: 1px solid rgba(255,255,255,.14);
            box-shadow: 0 18px 48px rgba(0,0,0,.34);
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
            background: #f5efe4;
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
            display: flex;
            flex-direction: column;
            width: 100%;
            height: 100%;
            overflow: hidden;
            color: #30271f;
            background:
              radial-gradient(ellipse at 50% 0%, rgba(255,255,255,.9), transparent 58%),
              #f5efe4;
          }

          .sv-book-page-image-wrap {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            padding: 0;
            box-sizing: border-box;
            background: #f5efe4;
          }

          .sv-book-page-image {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: contain;
            object-position: center;
            user-select: none;
            border-radius: 0;
          }

          .sv-book-page-text {
            position: relative;
            z-index: 2;
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            color: #342a23;
            font-family: Georgia, 'Times New Roman', serif;
            font-size: clamp(16px, 2.1vw, 20px);
            line-height: 1.8;
            font-weight: 400;
            white-space: pre-wrap;
            padding: 20px clamp(20px, 5vw, 54px) 48px;
            box-sizing: border-box;
            scrollbar-width: thin;
            scrollbar-color: #c9b9a4 transparent;
          }

          .sv-book-page-text:only-child {
            padding-top: 34px;
          }

          .sv-book-page-text::-webkit-scrollbar { width: 4px; }
          .sv-book-page-text::-webkit-scrollbar-thumb {
            background: #c9b9a4;
            border-radius: 10px;
          }

          .sv-book-page-number {
            position: absolute;
            z-index: 3;
            right: 20px;
            bottom: 12px;
            color: #9a8874;
            font-family: Georgia, serif;
            font-size: 11px;
            letter-spacing: 1px;
          }

          .sv-book-no-image {
            flex: 0 0 20%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: rgba(92,69,48,.25);
            font-size: 12px;
            font-weight: 900;
            letter-spacing: 3px;
            background: linear-gradient(180deg,#eee4d5,#f5efe4);
          }

          .sv-reader-controls {
            position: relative;
            z-index: 5;
            width: min(100%, 480px);
            min-height: 58px;
            margin: 0 auto;
            padding: 7px 14px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 14px;
            border: 1px solid rgba(255,255,255,.1);
            border-radius: 16px;
            background: #1b1820;
          }

          .sv-reader-controls button {
            width: 42px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 12px;
            color: #fff;
            background: rgba(255,255,255,.07);
            font-size: 25px;
            line-height: 1;
          }

          .sv-reader-controls button:disabled {
            opacity: .25;
          }

          .sv-reader-page-meta {
            flex: 1;
            min-width: 0;
            text-align: center;
            color: #d7d0dc;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: .4px;
          }

          .sv-reader-progress-track {
            height: 3px;
            margin-top: 7px;
            overflow: hidden;
            border-radius: 10px;
            background: rgba(255,255,255,.12);
          }

          .sv-reader-progress {
            height: 100%;
            border-radius: inherit;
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

          .sv-reader-fullscreen .sv-music-panel { flex-shrink: 0; }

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
            height: auto;
            min-height: 0;
          }

          .sv-reader-fullscreen .sv-book-sheet { border-radius: 12px; }
          .sv-reader-fullscreen .sv-book-page-image-wrap {
            flex-basis: 38%;
            min-height: 90px;
          }
          .sv-reader-fullscreen .sv-book-page-text {
            font-size: clamp(16px, 2.5vw, 22px);
            line-height: 1.75;
          }
          .sv-reader-fullscreen .sv-reader-controls {
            flex-shrink: 0;
            min-height: 48px;
          }

          @media (max-width: 600px) {
            .sv-reader-shell { gap: 9px; }
            .sv-reader-stage-wrap {
              height: 66vh;
              min-height: 390px;
            }
            .sv-reader-topbar {
              padding: 10px 11px;
              border-radius: 13px;
            }
            .sv-book-sheet { border-radius: 14px; }
             .sv-book-page-text {
              font-size: 16px;
              line-height: 1.72;
              padding: 17px 20px 42px;
            }
            .sv-book-page-number { right: 15px; bottom: 9px; }
            .sv-reader-controls {
              min-height: 54px;
              border-radius: 14px;
            }
          }

          @media (orientation: landscape) {
            .sv-reader-fullscreen .sv-reader-page-image-wrap {
              flex-basis: 32%;
            }
            .sv-reader-fullscreen .sv-book-page-text {
              font-size: 15px;
              line-height: 1.55;
            }
          }
        `}</style>
        
        {/* READER TOOLBAR */}
        <div className="sv-reader-topbar">
          <div className="flex items-center gap-3 min-w-0">
            {isFullscreen ? (
              <div className="sv-fullscreen-music flex items-center gap-2 min-w-0 flex-1">
                {music.length > 0 ? (
                  <>
                    <select
                      value={selectedMusicId}
                      onChange={e => {
                        const item = music.find(m => m.id === e.target.value);
                        if (item) selectMusic(item);
                      }}
                      aria-label="Choose reading music"
                    >
                      <option value="">Choose music</option>
                      {music.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                    <button onClick={() => changeMusic(-1)} disabled={music.length < 2} aria-label="Previous music">‹</button>
                    <button onClick={() => changeMusic(1)} disabled={music.length < 2} aria-label="Next music">›</button>
                    <button
                      onClick={() => setRepeatMusic(v => !v)}
                      className={repeatMusic ? 'is-active' : ''}
                      aria-label="Toggle music repeat"
                    >↻</button>
                    <button onClick={stopMusic} aria-label="Stop music">Ⅱ</button>
                  </>
                ) : (
                  <span className="text-xs text-gray-400">No reading music available</span>
                )}
              </div>
            ) : (
              <>
                <button
                  onClick={() => {
                    setSelectedChapter(null);
                    setMusicUrl('');
                    setSelectedMusicId('');
                  }}
                  className="sv-reader-back"
                >
                  ← Chapters
                </button>

                <div className="sv-reader-heading min-w-0 flex-1">
                  <div className="sv-reader-book-title">{selectedBook?.title}</div>
                  <div className="sv-reader-chapter-title">CHAPTER {selectedChapter.chapter_number}</div>
                </div>

                {music.length > 0 && (
                  <button
                    onClick={() => setShowMusic(v => !v)}
                    className={`sv-reader-music-toggle ${showMusic ? 'is-active' : ''}`}
                    aria-label="Toggle reading music"
                  >
                    ♫
                  </button>
                )}
              </>
            )}

            <button
              onClick={toggleFullscreen}
              className="sv-reader-exit"
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {isFullscreen ? '✕' : '⛶'}
            </button>
          </div>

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

              <button onClick={() => changeMusic(-1)} disabled={music.length < 2}>‹</button>
              <button onClick={() => changeMusic(1)} disabled={music.length < 2}>›</button>
              <button
                onClick={() => setRepeatMusic(v => !v)}
                className={repeatMusic ? '!text-orange-400' : ''}
                title="Repeat"
              >↻</button>
              <button onClick={stopMusic} title="Stop music">×</button>
            </div>
          )}
        </div>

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

          <div className="sv-reader-page-meta">
            <div>PAGE {pageIndex + 1} OF {pages.length}</div>
            <div className="sv-reader-progress-track">
              <div
                className="sv-reader-progress"
                style={{
                  width: `${((pageIndex + 1) / pages.length) * 100}%`
                }}
              />
            </div>
          </div>

          <button
            disabled={pageIndex === pages.length - 1 || isFlipping}
            onClick={() => flipPage('next')}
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
      <section className="max-w-xl mx-auto space-y-4 text-white">
        <button
          onClick={() => {
            if (onBackToSearch) onBackToSearch();
            else setSelectedBook(null);
          }}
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

            <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-400"><span aria-hidden="true">◉</span>{(bookViewCounts[selectedBook.id] || 0).toLocaleString()} views</p>
            <p className="text-xs text-orange-400 mt-1">
              {selectedBook.genre}
            </p>

            <p className="text-xs text-gray-400 mt-3">
              {selectedBook.description}
            </p>

            <button
              type="button"
              onClick={() => toggleBookFollow(selectedBook.id)}
              className={`mt-3 w-full rounded-lg py-2 text-[11px] font-bold transition-colors ${followedBookIds.includes(selectedBook.id) ? 'bg-orange-950 text-orange-300 border border-orange-700' : 'bg-[#292331] text-white border border-gray-700'}`}
              aria-label={followedBookIds.includes(selectedBook.id) ? `Unfollow ${selectedBook.title}` : `Follow ${selectedBook.title}`}
            >
              {followedBookIds.includes(selectedBook.id) ? '✓ Following' : '+ Follow'}
            </button>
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
                <p className="mt-1 flex items-center gap-1 text-[9px] text-gray-400"><span aria-hidden="true">◉</span>{(bookViewCounts[book.id] || 0).toLocaleString()} views</p>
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
