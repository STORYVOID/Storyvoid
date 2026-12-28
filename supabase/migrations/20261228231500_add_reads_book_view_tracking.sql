-- STORYVOID: Reads book view tracking
CREATE TABLE IF NOT EXISTS public.book_view_counts (
  book_id TEXT PRIMARY KEY,
  view_count BIGINT NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.book_view_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.book_view_counts FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_book_view_counts()
RETURNS TABLE(book_id TEXT, view_count BIGINT)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT counts.book_id, counts.view_count
  FROM public.book_view_counts AS counts;
$$;

CREATE OR REPLACE FUNCTION public.record_book_view(p_book_id TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count BIGINT;
BEGIN
  IF p_book_id IS NULL OR length(trim(p_book_id)) = 0 OR length(p_book_id) > 200 THEN
    RAISE EXCEPTION 'Invalid book view parameters';
  END IF;

  INSERT INTO public.book_view_counts (book_id, view_count, updated_at)
  VALUES (p_book_id, 1, now())
  ON CONFLICT (book_id) DO UPDATE
    SET view_count = public.book_view_counts.view_count + 1,
        updated_at = now()
  RETURNING view_count INTO v_count;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.get_book_view_counts() FROM public;
REVOKE ALL ON FUNCTION public.record_book_view(TEXT) FROM public;
GRANT EXECUTE ON FUNCTION public.get_book_view_counts() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_book_view(TEXT) TO anon, authenticated;
