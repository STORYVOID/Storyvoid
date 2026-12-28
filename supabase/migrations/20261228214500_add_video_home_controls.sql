alter table public.video_settings
  add column if not exists featured_series_id text,
  add column if not exists featured_enabled boolean not null default true,
  add column if not exists promo_title text not null default '',
  add column if not exists promo_media_url text not null default '',
  add column if not exists promo_link text not null default '',
  add column if not exists promo_enabled boolean not null default false;
