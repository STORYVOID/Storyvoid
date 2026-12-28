import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../supabaseClient';

interface Book {
  id: string;
  title: string;
  genre: string;
  description: string | null;
  cover_url: string | null;
  is_published: boolean;
}

interface Chapter {
  id: string;
  book_id: string;
  chapter_number: number;
  title: string;
  coin_price: number;
  is_published: boolean;
  reading_mode: 'comic' | 'scroll';
}

interface Page {
  id: string;
  chapter_id: string;
  page_number: number;
  content: string;
  image_url: string | null;
}

const inputClass =
  'w-full bg-[#0f0d13] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500';

const musicSlots = [
  'Rain Ambience',
  'Fantasy / Magical Ambience',
  'Calm Piano'
];

interface BooksManagementTabProps { onBack: () => void; }

export const BooksManagementTab: React.FC<BooksManagementTabProps> = ({ onBack }) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [pages, setPages] = useState<Page[]>([]);

  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [workflowMode, setWorkflowMode] = useState<'new' | 'upload' | 'manage'>('manage');
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [section, setSection] = useState<'chapters' | 'music'>('chapters');

  const [booksEnabled, setBooksEnabled] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(false);

  const [bookId, setBookId] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [chapterId, setChapterId] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterNumber, setChapterNumber] = useState('1');
  const [coinPrice, setCoinPrice] = useState('40');
  const [chapterReadingMode, setChapterReadingMode] = useState<'comic' | 'scroll'>('comic');

  const [pageNumber, setPageNumber] = useState('1');
  const [pageContent, setPageContent] = useState('');
  const [pageImageUrl, setPageImageUrl] = useState('');
  const [pageImageFile, setPageImageFile] = useState<File | null>(null);
  const [pageImageFiles, setPageImageFiles] = useState<File[]>([]);
  const pageImageInputRef = useRef<HTMLInputElement>(null);
  const [pageFormOpen, setPageFormOpen] = useState(false);
  const [editingPageId, setEditingPageId] = useState('');

  const [musicUrls, setMusicUrls] = useState<string[]>(['', '', '']);
  const [musicFiles, setMusicFiles] = useState<(File | null)[]>([null, null, null]);
  const [musicActive, setMusicActive] = useState<boolean[]>([false, false, false]);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const notify = (value: string) => {
    setMessage(value);
    window.setTimeout(() => setMessage(''), 4000);
  };

  useEffect(() => {
    loadBooks();
    loadBooksSettings();
  }, []);

  const loadBooksSettings = async () => {
    const { data, error } = await supabase
      .from('books_settings')
      .select('is_enabled')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      notify(error.message);
      return;
    }

    if (data) setBooksEnabled(data.is_enabled);
  };

  const toggleBooksEnabled = async () => {
    const nextValue = !booksEnabled;
    setSettingsLoading(true);

    const { error } = await supabase
      .from('books_settings')
      .update({
        is_enabled: nextValue,
        updated_at: new Date().toISOString()
      })
      .eq('id', 1);

    if (error) {
      notify(error.message);
    } else {
      setBooksEnabled(nextValue);
      notify(nextValue ? 'Books system ON ho gaya.' : 'Books system OFF ho gaya.');
    }

    setSettingsLoading(false);
  };

  const loadBooks = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from('books')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) notify(error.message);
    else setBooks(data || []);

    setLoading(false);
  };

  const resetBookForm = () => {
    setBookId('');
    setBookTitle('');
    setGenre('Fantasy');
    setDescription('');
    setCoverUrl('');
    setCoverFile(null);

    if (coverInputRef.current) {
      coverInputRef.current.value = '';
    }
  };

  const saveBook = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!bookTitle.trim()) {
      return notify('Book title zaroori hai.');
    }

    setLoading(true);

    try {
      let finalCoverUrl = coverUrl.trim();

      if (coverFile) {
        if (!coverFile.type.startsWith('image/')) {
          throw new Error('Valid cover image select karo.');
        }

        const extension =
          coverFile.name.split('.').pop()?.toLowerCase() || 'jpg';

        const path = `books/covers/${Date.now()}.${extension}`;

        const { error } = await supabase.storage
          .from('Episode')
          .upload(path, coverFile, {
            contentType: coverFile.type,
            upsert: false
          });

        if (error) throw error;

        finalCoverUrl = supabase.storage
          .from('Episode')
          .getPublicUrl(path).data.publicUrl;
      }

      const values = {
        title: bookTitle.trim(),
        genre,
        description: description.trim(),
        cover_url: finalCoverUrl || null
      };

      if (bookId) {
        const { error } = await supabase
          .from('books')
          .update(values)
          .eq('id', bookId);

        if (error) throw error;
        notify('Book updated!');
      } else {
        const { error } = await supabase
          .from('books')
          .insert([values]);

        if (error) throw error;
        notify('New book created!');
      }

      resetBookForm();
      await loadBooks();
    } catch (err: any) {
      notify(err.message || 'Book save nahi hui.');
    } finally {
      setLoading(false);
    }
  };

  const editBook = (book: Book) => {
    setBookId(book.id);
    setBookTitle(book.title);
    setGenre(book.genre || 'Fantasy');
    setDescription(book.description || '');
    setCoverUrl(book.cover_url || '');
    setCoverFile(null);
  };

  const deleteBook = async (book: Book) => {
    if (!window.confirm(`Delete "${book.title}" aur uske saare chapters?`)) {
      return;
    }

    setLoading(true);

    const { error } = await supabase
      .from('books')
      .delete()
      .eq('id', book.id);

    if (error) {
      notify(error.message);
    } else {
      setSelectedBook(null);
      setSelectedChapter(null);
      notify('Book deleted.');
      await loadBooks();
    }

    setLoading(false);
  };

  const toggleBookPublish = async (book: Book) => {
    const { error } = await supabase
      .from('books')
      .update({ is_published: !book.is_published })
      .eq('id', book.id);

    if (error) {
      notify(error.message);
    } else {
      await loadBooks();
      notify('Book publish status updated.');
    }
  };

  const openBook = async (book: Book) => {
    setSelectedBook(book);
    setSelectedChapter(null);
    setSection('chapters');
    setChapterId('');
    setChapterTitle('');
    setCoinPrice('40');
    setChapterReadingMode('comic');

    const { data, error } = await supabase
      .from('book_chapters')
      .select('*')
      .eq('book_id', book.id)
      .order('chapter_number');

    if (error) return notify(error.message);

    setChapters(data || []);
    setChapterNumber(String((data || []).length + 1));

    const result = await supabase
      .from('book_music')
      .select('*')
      .eq('book_id', book.id)
      .order('slot_number');

    if (result.error) return notify(result.error.message);

    const urls = ['', '', ''];
    const active = [false, false, false];

    (result.data || []).forEach((item: any) => {
      const index = item.slot_number - 1;

      if (index >= 0 && index < 3) {
        urls[index] = item.audio_url || '';
        active[index] = item.is_active;
      }
    });

    setMusicUrls(urls);
    setMusicActive(active);
    setMusicFiles([null, null, null]);
  };

  const saveChapter = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBook) return;

    const number = Number(chapterNumber);
    const price = Number(coinPrice);

    if (!Number.isInteger(number) || number < 1) {
      return notify('Valid chapter number enter karo.');
    }

    if (!Number.isFinite(price) || price < 0) {
      return notify('Valid coin price enter karo.');
    }

    if (!chapterTitle.trim()) {
      return notify('Chapter title zaroori hai.');
    }

    setLoading(true);

    try {
      const values = {
        book_id: selectedBook.id,
        chapter_number: number,
        title: chapterTitle.trim(),
        coin_price: price,
        reading_mode: chapterReadingMode
      };

      if (chapterId) {
        const { error } = await supabase
          .from('book_chapters')
          .update(values)
          .eq('id', chapterId);

        if (error) throw error;
        notify('Chapter updated!');
      } else {
        const { error } = await supabase
          .from('book_chapters')
          .insert([values]);

        if (error) throw error;
        notify('Chapter added!');
      }

      setChapterId('');
      setChapterTitle('');
      setChapterNumber(String(number + 1));
      setCoinPrice('40');
      setChapterReadingMode('comic');

      await openBook(selectedBook);
    } catch (err: any) {
      notify(err.message || 'Chapter save nahi hua.');
    } finally {
      setLoading(false);
    }
  };

  const editChapter = (chapter: Chapter) => {
    setChapterId(chapter.id);
    setChapterTitle(chapter.title);
    setChapterNumber(String(chapter.chapter_number));
    setCoinPrice(String(chapter.coin_price));
    setChapterReadingMode(chapter.reading_mode || 'comic');
  };

  const deleteChapter = async (chapter: Chapter) => {
    if (!window.confirm(`Delete Chapter ${chapter.chapter_number} and its pages?`)) {
      return;
    }

    const { error } = await supabase
      .from('book_chapters')
      .delete()
      .eq('id', chapter.id);

    if (error) return notify(error.message);

    setSelectedChapter(null);
    await openBook(selectedBook!);
    notify('Chapter deleted.');
  };

  const toggleChapterPublish = async (chapter: Chapter) => {
    const { error } = await supabase
      .from('book_chapters')
      .update({ is_published: !chapter.is_published })
      .eq('id', chapter.id);

    if (error) {
      notify(error.message);
    } else {
      await openBook(selectedBook!);
      notify('Chapter publish status updated.');
    }
  };

  const openChapter = async (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setPageFormOpen(false);
    setEditingPageId('');

    const { data, error } = await supabase
      .from('book_pages')
      .select('*')
      .eq('chapter_id', chapter.id)
      .order('page_number');

    if (error) return notify(error.message);

    setPages((data || []) as Page[]);
    setPageNumber(String((data || []).length + 1));
    setPageContent('');
    setPageImageUrl('');
    setPageImageFile(null);
    setPageImageFiles([]);
  };

  const resetPageForm = () => {
    setEditingPageId('');
    setPageNumber(String(pages.length + 1));
    setPageContent('');
    setPageImageUrl('');
    setPageImageFile(null);
    setPageImageFiles([]);

    if (pageImageInputRef.current) {
      pageImageInputRef.current.value = '';
    }
  };

  const startNewPage = () => {
    resetPageForm();
    setPageFormOpen(true);
  };
    const savePage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedChapter) return;

    const number = Number(pageNumber);

    if (!Number.isInteger(number) || number < 1) {
      return notify('Valid page number enter karo.');
    }

    const selectedImages = pageImageFiles.length > 0
      ? pageImageFiles
      : pageImageFile ? [pageImageFile] : [];

    if (selectedChapter.reading_mode === 'scroll') {
      if (!editingPageId && pages.length >= 6) return notify('Scroll Story mein ek chapter ke maximum 6 scenes ho sakte hain.');
      if (selectedImages.length > 1) return notify('Scroll Story mein har scene ki image aur text alag save karo.');
      if (!pageContent.trim() || (!pageImageUrl.trim() && selectedImages.length === 0)) return notify('Scroll Story ke har scene mein landscape image aur uska text dono add karo.');
    } else if (!pageContent.trim() && !pageImageUrl.trim() && selectedImages.length === 0) {
      return notify('Page par text ya image zaroor add karo.');
    }
    if (editingPageId && selectedImages.length > 1) {
      return notify('Edit ke liye ek image select karo. Multiple images sirf new pages ke liye hain.');
    }
    if (selectedImages.some(file => !file.type.startsWith('image/'))) {
      return notify('Sirf valid image files select karo.');
    }

    setLoading(true);
    const uploadedPaths: string[] = [];
    try {
      const uploadedImageUrls: string[] = [];
      for (let index = 0; index < selectedImages.length; index++) {
        const file = selectedImages[index];
        const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `books/pages/${selectedChapter.id}/${number + index}-${Date.now()}-${index}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from('Episode')
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        uploadedImageUrls.push(supabase.storage.from('Episode').getPublicUrl(path).data.publicUrl);
      }

      if (editingPageId) {
        const { error } = await supabase.from('book_pages').update({
          chapter_id: selectedChapter.id,
          page_number: number,
          content: pageContent.trim(),
          image_url: uploadedImageUrls[0] || pageImageUrl.trim() || null
        }).eq('id', editingPageId).eq('chapter_id', selectedChapter.id);
        if (error) throw error;
      } else {
        const pageValues = selectedImages.length > 0
          ? uploadedImageUrls.map((imageUrl, index) => ({
              chapter_id: selectedChapter.id,
              page_number: number + index,
              content: index === 0 ? pageContent.trim() : '',
              image_url: imageUrl
            }))
          : [{
              chapter_id: selectedChapter.id,
              page_number: number,
              content: pageContent.trim(),
              image_url: pageImageUrl.trim() || null
            }];
        const { error } = await supabase.from('book_pages').insert(pageValues);
        if (error) throw error;
      }

      notify(editingPageId ? 'Page updated!' : selectedImages.length > 1
        ? `${selectedImages.length} pages added successfully!`
        : 'New page added!');
      setPageFormOpen(false);
      resetPageForm();
      await openChapter(selectedChapter);
    } catch (err: any) {
      if (uploadedPaths.length > 0) {
        const { error: cleanupError } = await supabase.storage.from('Episode').remove(uploadedPaths);
        if (cleanupError) console.error('Page image cleanup error:', cleanupError);
      }
      notify(err.message || 'Page save nahi hua.');
    } finally {
      setLoading(false);
    }
  };

  const editPage = (page: Page) => {
    setEditingPageId(page.id);
    setPageNumber(String(page.page_number));
    setPageContent(page.content || '');
    setPageImageUrl(page.image_url || '');
    setPageImageFile(null);
    setPageImageFiles([]);

    if (pageImageInputRef.current) {
      pageImageInputRef.current.value = '';
    }

    setPageFormOpen(true);
  };

  const deletePage = async (page: Page) => {
    if (!window.confirm(`Delete page ${page.page_number}?`)) {
      return;
    }

    const { error } = await supabase
      .from('book_pages')
      .delete()
      .eq('id', page.id);

    if (error) {
      notify(error.message);
    } else {
      await openChapter(selectedChapter!);
      notify('Page deleted.');
    }
  };

  const saveMusic = async () => {
    if (!selectedBook) return;

    setLoading(true);

    try {
      for (let i = 0; i < 3; i++) {
        let finalUrl = musicUrls[i].trim();

        if (musicFiles[i]) {
          const file = musicFiles[i]!;

          if (!file.type.startsWith('audio/')) {
            throw new Error(`${musicSlots[i]}: audio file select karo.`);
          }

          const extension =
            file.name.split('.').pop()?.toLowerCase() || 'mp3';

          const path =
            `books/music/${selectedBook.id}/${i + 1}-${Date.now()}.${extension}`;

          const { error } = await supabase.storage
            .from('Episode')
            .upload(path, file, {
              contentType: file.type,
              upsert: false
            });

          if (error) throw error;

          finalUrl = supabase.storage
            .from('Episode')
            .getPublicUrl(path).data.publicUrl;
        }

        const { error } = await supabase
          .from('book_music')
          .upsert({
            book_id: selectedBook.id,
            slot_number: i + 1,
            title: musicSlots[i],
            audio_url: finalUrl,
            is_active: musicActive[i] && Boolean(finalUrl)
          }, {
            onConflict: 'book_id,slot_number'
          });

        if (error) throw error;
      }

      notify('All 3 music slots saved!');
      setMusicFiles([null, null, null]);
    } catch (err: any) {
      notify(err.message || 'Music save nahi hua.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminBack = () => {
    if (bookId) {
      resetBookForm();
      return;
    }
    if (workflowMode !== 'manage') {
      setWorkflowMode('manage');
      resetBookForm();
      return;
    }
    onBack();
  };

  return (
    <div className="space-y-4">
      {!selectedBook && (
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-400">Reads workspace</p>
            <h3 className="mt-1 text-lg font-bold text-white">{workflowMode === 'manage' ? 'Books management' : workflowMode === 'new' ? 'Create a book' : 'Upload a chapter'}</h3>
          </div>
          <button type="button" onClick={handleAdminBack} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-gray-300 hover:border-orange-400/40">← Back</button>
        </div>
      )}
      {message && (
        <div className="bg-[#201a25] border border-orange-500/40 text-orange-400 p-3 rounded-xl text-xs">
          {message}
        </div>
      )}

      {!selectedBook && (
        <>
          <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">📖 Books System</h3>
              <p className="text-[11px] text-gray-400 mt-1">
                {booksEnabled ? 'Users app mein books dekh aur padh sakte hain.' : 'Books users ke liye filhaal band hain.'}
              </p>
            </div>
            <button type="button" disabled={settingsLoading} onClick={toggleBooksEnabled}
              className={`shrink-0 px-5 py-2.5 rounded-xl text-xs font-bold ${booksEnabled ? 'bg-green-600 text-white' : 'bg-red-600 text-white'} disabled:opacity-50`}>
              {settingsLoading ? 'Saving...' : booksEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
            <h3 className="text-sm font-bold text-orange-400">📚 READS MANAGEMENT</h3>
            <p className="text-xs text-gray-400 mt-1">Books, chapters aur pages</p>
          </div>

          {workflowMode === 'manage' && !bookId && (
          <div className="grid grid-cols-1 gap-2">
            {([
              { id: 'new', icon: '＋', label: 'New Book', hint: 'Create a new book' },
              { id: 'upload', icon: '↥', label: 'Upload Chapter', hint: 'Add chapters and pages to a book' },
              { id: 'manage', icon: '✎', label: 'Manage Books', hint: 'Edit, publish or remove books' }
            ] as const).map(item => (
              <button key={item.id} type="button" onClick={() => { setWorkflowMode(item.id); resetBookForm(); }}
                className="min-h-[68px] rounded-xl border border-white/8 bg-[#19161f] px-4 py-3 flex items-center gap-3 text-left transition-all hover:border-orange-500/50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-xl text-orange-400">{item.icon}</span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-white">{item.label}</span><span className="mt-1 block text-[10px] font-normal text-gray-500">{item.hint}</span></span>
                <span className="text-gray-600">›</span>
              </button>
            ))}
          </div>
          )}

          {workflowMode === 'new' && (
            <form onSubmit={saveBook} className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
              <h3 className="text-sm font-bold text-orange-400">➕ CREATE NEW BOOK</h3>
              <input className={inputClass} value={bookTitle} onChange={e => setBookTitle(e.target.value)} placeholder="Book title" required />
              <select className={inputClass} value={genre} onChange={e => setGenre(e.target.value)}>
                {['Fantasy','Romance','Crime','Thriller','Horror','Mystery','Action','Drama','Sci-Fi','Comedy'].map(item => <option key={item}>{item}</option>)}
              </select>
              <textarea className={inputClass} value={description} onChange={e => setDescription(e.target.value)} placeholder="Book description" rows={4} />
              <input className={inputClass} value={coverUrl} onChange={e => setCoverUrl(e.target.value)} placeholder="Cover image URL (optional)" />
              <label className="block text-xs text-gray-400">Select Book Cover
                <input ref={coverInputRef} type="file" accept="image/*" onChange={e => setCoverFile(e.target.files?.[0] || null)} className="block w-full mt-2 text-xs" />
              </label>
              {coverFile && <p className="text-xs text-orange-400">{coverFile.name}</p>}
              <button disabled={loading} className="w-full bg-orange-500 text-white rounded-xl p-3 text-xs font-bold">
                {loading ? 'Saving...' : '✨ Create Book'}
              </button>
            </form>
          )}

          {workflowMode === 'upload' && (
            <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
              <h3 className="text-sm font-bold text-orange-400">🎵 UPLOAD CHAPTER</h3>
              <p className="text-xs text-gray-400">Pehle book select karo, phir usmein chapter aur pages add karo.</p>
              {books.map(book => (
                <div key={book.id} className="bg-[#0f0d13] border border-gray-800 rounded-xl p-3 flex items-center gap-3">
                  {book.cover_url && <img src={book.cover_url} alt={book.title} className="w-12 h-16 object-cover rounded-lg" />}
                  <div className="flex-1 min-w-0"><p className="text-sm text-white font-bold truncate">{book.title}</p><p className="text-xs text-gray-400">{book.genre}</p></div>
                  <button type="button" onClick={() => openBook(book)} className="bg-orange-500 text-white rounded-lg px-3 py-2 text-xs font-bold">Upload</button>
                </div>
              ))}
              {!books.length && !loading && <p className="text-xs text-gray-500">Pehle New Book mein book create karo.</p>}
            </div>
          )}

          {workflowMode === 'manage' && (
            <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
              <h3 className="text-sm font-bold text-orange-400">✏️ EDIT / MANAGE BOOKS</h3>
              {!bookId && <>
              {loading && <p className="text-xs text-gray-400">Loading...</p>}
              {books.map(book => (
                <div key={book.id} className="bg-[#0f0d13] border border-gray-800 rounded-xl p-3 space-y-2">
                  <div className="flex gap-3 items-center">
                    {book.cover_url && <img src={book.cover_url} alt={book.title} className="w-12 h-16 object-cover rounded-lg" />}
                    <div className="flex-1 min-w-0"><p className="text-sm text-white font-bold truncate">{book.title}</p><p className="text-xs text-gray-400">{book.genre} · {book.is_published ? 'Published' : 'Draft'}</p></div>
                    <button type="button" onClick={() => openBook(book)} className="bg-orange-500 text-white rounded-lg px-3 py-2 text-xs font-bold">Manage</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => editBook(book)} className="bg-gray-700 text-white rounded-lg p-2 text-xs">Edit</button>
                    <button type="button" onClick={() => toggleBookPublish(book)} className="bg-gray-700 text-white rounded-lg p-2 text-xs">{book.is_published ? 'Unpublish' : 'Publish'}</button>
                    <button type="button" onClick={() => deleteBook(book)} className="bg-red-900 text-white rounded-lg p-2 text-xs">Delete</button>
                  </div>
                </div>
              ))}
              {!books.length && !loading && <p className="text-xs text-gray-500">Abhi koi book nahi hai.</p>}
              </>}
              {bookId && (
                <form onSubmit={saveBook} className="bg-[#0f0d13] p-3 rounded-xl border border-orange-500/40 space-y-3">
                  <h4 className="text-sm text-orange-400 font-bold">✏️ Edit Book</h4>
                  <input className={inputClass} value={bookTitle} onChange={e => setBookTitle(e.target.value)} placeholder="Book title" required />
                  <select className={inputClass} value={genre} onChange={e => setGenre(e.target.value)}>{['Fantasy','Romance','Crime','Thriller','Horror','Mystery','Action','Drama','Sci-Fi','Comedy'].map(item => <option key={item}>{item}</option>)}</select>
                  <textarea className={inputClass} value={description} onChange={e => setDescription(e.target.value)} placeholder="Book description" rows={4} />
                  <input className={inputClass} value={coverUrl} onChange={e => setCoverUrl(e.target.value)} placeholder="Cover image URL (optional)" />
                  <input ref={coverInputRef} type="file" accept="image/*" onChange={e => setCoverFile(e.target.files?.[0] || null)} className="w-full text-xs" />
                  <button disabled={loading} className="w-full bg-orange-500 text-white rounded-xl p-3 text-xs font-bold">{loading ? 'Saving...' : 'Save Changes'}</button>
                  <button type="button" onClick={resetBookForm} className="w-full bg-gray-700 text-white rounded-xl p-3 text-xs">Cancel</button>
                </form>
              )}
            </div>
          )}
        </>
      )}
            {selectedBook && (
        <>
          <button
            onClick={() => {
              setSelectedBook(null);
              setSelectedChapter(null);
              setSection('chapters');
            }}
            className="text-orange-400 text-xs font-bold"
          >
            ← Back to Books
          </button>

          <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
            <h3 className="text-sm font-bold text-orange-400">
              📖 {selectedBook.title}
            </h3>
            <p className="text-xs text-gray-400 mt-1">
              Book Management
            </p>
          </div>

          {!selectedChapter && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSection('chapters')}
                  className={`rounded-xl p-3 text-xs font-bold ${
                    section === 'chapters'
                      ? 'bg-orange-500 text-white'
                      : 'bg-[#16131c] text-gray-400 border border-gray-800'
                  }`}
                >
                  📚 Chapters
                </button>

                <button
                  onClick={() => setSection('music')}
                  className={`rounded-xl p-3 text-xs font-bold ${
                    section === 'music'
                      ? 'bg-orange-500 text-white'
                      : 'bg-[#16131c] text-gray-400 border border-gray-800'
                  }`}
                >
                  🎵 Background Music
                </button>
              </div>

              {section === 'chapters' && (
                <>
                  <form
                    onSubmit={saveChapter}
                    className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-orange-400">
                      {chapterId ? '✏️ Edit Chapter' : '➕ Add New Chapter'}
                    </h3>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Reading Format</label>
                      <select className={inputClass} value={chapterReadingMode} onChange={e => setChapterReadingMode(e.target.value as 'comic' | 'scroll')}>
                        <option value="comic">Comic Pages · Image is the full story page</option>
                        <option value="scroll">Scroll Story · Landscape image + text below</option>
                      </select>
                      <p className="text-[10px] text-gray-500">Chapter ka format alag set hoga. Existing chapters Comic Pages hi rahenge.</p>
                    </div>

                    <input
                      className={inputClass}
                      type="number"
                      min="1"
                      value={chapterNumber}
                      onChange={e => setChapterNumber(e.target.value)}
                      placeholder="Chapter number"
                      required
                    />

                    <input
                      className={inputClass}
                      value={chapterTitle}
                      onChange={e => setChapterTitle(e.target.value)}
                      placeholder="Chapter title"
                      required
                    />

                    <input
                      className={inputClass}
                      type="number"
                      min="0"
                      value={coinPrice}
                      onChange={e => setCoinPrice(e.target.value)}
                      placeholder="Coin price"
                      required
                    />

                    <button
                      disabled={loading}
                      className="w-full bg-orange-500 text-white rounded-xl p-3 text-xs font-bold"
                    >
                      {loading
                        ? 'Saving...'
                        : chapterId
                          ? 'Update Chapter'
                          : '+ Add Chapter'}
                    </button>

                    {chapterId && (
                      <button
                        type="button"
                        onClick={() => {
                          setChapterId('');
                          setChapterTitle('');
                          setChapterNumber(String(chapters.length + 1));
                          setCoinPrice('40');
                          setChapterReadingMode('comic');
                        }}
                        className="w-full bg-gray-700 text-white rounded-xl p-2 text-xs"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </form>

                  <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
                    <h3 className="text-sm font-bold text-orange-400">
                      📖 Chapter List ({chapters.length})
                    </h3>

                    {chapters.map(chapter => (
                      <div
                        key={chapter.id}
                        className="bg-[#0f0d13] rounded-xl p-3 space-y-2"
                      >
                        <div>
                          <p className="text-xs text-white font-bold">
                            Chapter {chapter.chapter_number}: {chapter.title}
                          </p>

                          <p className="text-xs text-orange-400 mt-1">
                            {chapter.coin_price} coins · {chapter.reading_mode === 'scroll' ? 'Scroll Story' : 'Comic Pages'}
                          </p>

                          <p
                            className={`text-[10px] mt-1 ${
                              chapter.is_published
                                ? 'text-green-400'
                                : 'text-yellow-400'
                            }`}
                          >
                            {chapter.is_published ? 'Published' : 'Draft'}
                          </p>
                        </div>

                        <button
                          onClick={() => openChapter(chapter)}
                          className="w-full bg-orange-500/15 border border-orange-500/40 text-orange-400 rounded-lg p-2.5 text-xs font-bold"
                        >
                          📝 Manage Pages
                        </button>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => editChapter(chapter)}
                            className="bg-gray-700 text-white rounded-lg p-2 text-xs"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => toggleChapterPublish(chapter)}
                            className="bg-gray-700 text-white rounded-lg p-2 text-xs"
                          >
                            {chapter.is_published ? 'Unpublish' : 'Publish'}
                          </button>

                          <button
                            onClick={() => deleteChapter(chapter)}
                            className="bg-red-900 text-white rounded-lg p-2 text-xs"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}

                    {!chapters.length && (
                      <p className="text-xs text-gray-500">
                        Abhi koi chapter nahi hai.
                      </p>
                    )}
                  </div>
                </>
              )}

              {section === 'music' && (
                <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
                  <h3 className="text-sm font-bold text-orange-400">
                    🎵 Book Background Music
                  </h3>

                  <p className="text-xs text-gray-500">
                    Exactly 3 music slots. URL paste karo ya audio file upload karo.
                  </p>

                  {musicSlots.map((slot, index) => (
                    <div
                      key={slot}
                      className="bg-[#0f0d13] border border-gray-800 rounded-xl p-3 space-y-2"
                    >
                      <p className="text-xs text-white font-bold">
                        {index + 1}. {slot}
                      </p>

                      <input
                        className={inputClass}
                        value={musicUrls[index]}
                        onChange={e => {
                          const next = [...musicUrls];
                          next[index] = e.target.value;
                          setMusicUrls(next);
                        }}
                        placeholder="Audio URL"
                      />

                      <input
                        type="file"
                        accept="audio/*"
                        onChange={e => {
                          const next = [...musicFiles];
                          next[index] = e.target.files?.[0] || null;
                          setMusicFiles(next);
                        }}
                        className="w-full text-xs text-gray-400"
                      />

                      {musicFiles[index] && (
                        <p className="text-xs text-orange-400">
                          {musicFiles[index]?.name}
                        </p>
                      )}

                      <label className="flex items-center gap-2 text-xs text-gray-300">
                        <input
                          type="checkbox"
                          checked={musicActive[index]}
                          onChange={e => {
                            const next = [...musicActive];
                            next[index] = e.target.checked;
                            setMusicActive(next);
                          }}
                          className="accent-orange-500"
                        />
                        Enable this music
                      </label>
                    </div>
                  ))}

                  <button
                    onClick={saveMusic}
                    disabled={loading}
                    className="w-full bg-orange-500 text-white rounded-xl p-3 text-xs font-bold"
                  >
                    {loading ? 'Saving...' : 'Save Music Settings'}
                  </button>
                </div>
              )}
            </>
          )}

          {selectedChapter && (
            <>
              <button
                onClick={() => {
                  setSelectedChapter(null);
                  setPageFormOpen(false);
                }}
                className="text-orange-400 text-xs font-bold"
              >
                ← Back to Chapters
              </button>

              <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
                <h3 className="text-sm font-bold text-orange-400">
                  📝 Chapter {selectedChapter.chapter_number}: {selectedChapter.title}
                </h3>

                <p className="text-xs text-gray-400 mt-1">
                  {selectedChapter.reading_mode === 'scroll' ? `Scenes: ${pages.length}/6` : `Total pages: ${pages.length}`}
                </p>
              </div>

              {!pageFormOpen && (selectedChapter.reading_mode !== 'scroll' || pages.length < 6) && (
                <button
                  onClick={startNewPage}
                  className="w-full bg-orange-500 text-white rounded-xl p-4 text-sm font-bold shadow-lg"
                >
                  {selectedChapter.reading_mode === 'scroll' ? '+ Add Scene' : '+ Add New Page'}
                </button>
              )}

              {pageFormOpen && (
                <form
                  onSubmit={savePage}
                  className="bg-[#16131c] p-4 rounded-2xl border border-orange-500/40 space-y-3"
                >
                  <h3 className="text-sm font-bold text-orange-400">
                    {selectedChapter.reading_mode === 'scroll' ? (editingPageId ? '✏️ Edit Scene' : `➕ Add Scene ${pages.length + 1} of 6`) : (editingPageId ? '✏️ Edit Page' : '➕ Add New Page')}
                  </h3>

                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    value={pageNumber}
                    onChange={e => setPageNumber(e.target.value)}
                    placeholder="Page number"
                    required
                  />

                  <textarea
                    className={inputClass}
                    rows={10}
                    value={pageContent}
                    onChange={e => setPageContent(e.target.value)}
                    placeholder={selectedChapter.reading_mode === 'scroll' ? 'Is landscape image ke neeche dikhne wali story likho...' : 'Is page ka text yahan likho (optional agar image hai)...'}
                    required={selectedChapter.reading_mode === 'scroll'}
                  />

                  <div className="border border-orange-500/30 rounded-xl p-3 space-y-2">
                    <p className="text-xs text-orange-400 font-bold">
                      {selectedChapter.reading_mode === 'scroll' ? '🖼️ Landscape Scene Image' : '🖼️ Page Image'}
                    </p>

                    <input
                      className={inputClass}
                      value={pageImageUrl}
                      onChange={e => setPageImageUrl(e.target.value)}
                      placeholder="Image URL (optional)"
                    />

                    <label className="block text-xs text-gray-400">
                      {selectedChapter.reading_mode === 'scroll' ? 'Landscape photo upload karo (one image per scene)' : 'Ya phone se image upload karo'}
                      <input
                        ref={pageImageInputRef}
                        type="file"
                        accept="image/*"
                        multiple={!editingPageId && selectedChapter.reading_mode !== 'scroll'}
                        onChange={e => {
                          const files = Array.from(e.target.files || []);
                          setPageImageFiles(files);
                          setPageImageFile(files[0] || null);
                        }}
                        className="block w-full mt-2 text-xs"
                      />
                    </label>

                    {(pageImageFiles.length > 0 || pageImageFile) && (
                      <div className="text-xs text-orange-400 space-y-1">
                        {(pageImageFiles.length > 0 ? pageImageFiles : [pageImageFile!]).map((file, index) => (
                          <p key={`${file.name}-${index}`} className="break-all">{file.name}</p>
                        ))}
                        {pageImageFiles.length > 1 && (
                          <p className="text-gray-400">{pageImageFiles.length} images selected · each image becomes a separate page in order.</p>
                        )}
                      </div>
                    )}

                    {pageImageUrl && (
                      <img
                        src={pageImageUrl}
                        alt="Page preview"
                        className="w-full max-h-64 object-contain rounded-lg bg-black/30"
                      />
                    )}
                  </div>

                  <button
                    disabled={loading}
                    className="w-full bg-orange-500 text-white rounded-xl p-3 text-xs font-bold"
                  >
                    {loading
                      ? 'Saving...'
                      : editingPageId
                        ? 'Update Page'
                        : 'Save New Page'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPageFormOpen(false);
                      resetPageForm();
                    }}
                    className="w-full bg-gray-700 text-white rounded-xl p-3 text-xs"
                  >
                    Cancel
                  </button>
                </form>
              )}

              <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-2">
                <h3 className="text-sm font-bold text-orange-400">
                  {selectedChapter.reading_mode === 'scroll' ? `Saved Scenes (${pages.length}/6)` : `Saved Pages (${pages.length})`}
                </h3>

                {pages.map(page => (
                  <div
                    key={page.id}
                    className="bg-[#0f0d13] rounded-xl p-3 flex gap-3 justify-between"
                  >
                    {page.image_url && (
                      <img
                        src={page.image_url}
                        alt={`Page ${page.page_number}`}
                        className="w-14 h-16 object-cover rounded-lg"
                      />
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-white font-bold">
                        {selectedChapter.reading_mode === 'scroll' ? 'Scene' : 'Page'} {page.page_number}
                      </p>

                      <p className="text-xs text-gray-500 line-clamp-2">
                        {page.content}
                      </p>
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => editPage(page)}
                        className="text-orange-400 text-xs"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deletePage(page)}
                        className="text-red-400 text-xs"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}

                {!pages.length && (
                  <p className="text-xs text-gray-500">
                    Abhi koi page add nahi hua. Upar Add New Page dabao.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default BooksManagementTab;
