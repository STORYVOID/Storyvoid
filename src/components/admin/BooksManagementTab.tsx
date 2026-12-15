
  const savePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChapter) return;

    const number = Number(pageNumber);

    if (!Number.isInteger(number) || number < 1) {
      return notify('Valid page number enter karo.');
    }

    if (!pageContent.trim() && !pageImageUrl.trim() && !pageImageFile) {
      return notify('Page par text ya image zaroor add karo.');
    }

    setLoading(true);

    try {
      let finalImageUrl = pageImageUrl.trim();

      if (pageImageFile) {
        if (!pageImageFile.type.startsWith('image/')) {
          throw new Error('Valid page image select karo.');
        }

        const extension =
          pageImageFile.name.split('.').pop()?.toLowerCase() || 'jpg';

        const path = `books/pages/${selectedChapter.id}/${number}-${Date.now()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from('Episode')
          .upload(path, pageImageFile, {
            contentType: pageImageFile.type,
            upsert: false
          });

        if (uploadError) throw uploadError;

        finalImageUrl = supabase.storage
          .from('Episode')
          .getPublicUrl(path).data.publicUrl;
      }

      const pageValues = {
        chapter_id: selectedChapter.id,
        page_number: number,
        content: pageContent.trim(),
        image_url: finalImageUrl || null
      };

      let pageResult;

      if (editingPageId) {
        pageResult = await supabase
          .from('book_pages')
          .update(pageValues)
          .eq('id', editingPageId)
          .eq('chapter_id', selectedChapter.id);
      } else {
        pageResult = await supabase
          .from('book_pages')
          .insert([pageValues]);
      }

      if (pageResult.error) throw pageResult.error;

      notify(editingPageId ? 'Page updated!' : 'New page added!');

      setPageFormOpen(false);
      resetPageForm();
      await openChapter(selectedChapter);

    } catch (err: any) {
      notify(err.message || 'Page save nahi hua.');
    } finally {
      setLoading(false);
    }
  };
