-- Per-chapter reading format. Existing chapters remain on the legacy comic reader.
alter table public.book_chapters
  add column if not exists reading_mode text not null default 'comic';

alter table public.book_chapters
  drop constraint if exists book_chapters_reading_mode_check;

alter table public.book_chapters
  add constraint book_chapters_reading_mode_check
  check (reading_mode in ('comic', 'scroll'));
