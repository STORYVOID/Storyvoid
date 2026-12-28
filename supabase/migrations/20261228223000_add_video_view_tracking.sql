-- Real video series views. One counted view per browser key, per series, per day.
create table if not exists public.video_series_view_events (
  series_id text not null,
  viewer_key text not null,
  viewed_on date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (series_id, viewer_key, viewed_on)
);

create table if not exists public.video_series_view_counts (
  series_id text primary key,
  view_count bigint not null default 0 check (view_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.video_series_view_events enable row level security;
alter table public.video_series_view_counts enable row level security;

revoke all on public.video_series_view_events from anon, authenticated;
revoke all on public.video_series_view_counts from anon, authenticated;

create or replace function public.record_video_series_view(
  p_series_id text,
  p_viewer_key text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer;
  v_count bigint;
begin
  if p_series_id is null or length(trim(p_series_id)) = 0
     or p_viewer_key is null or length(trim(p_viewer_key)) = 0
     or length(p_viewer_key) > 200 then
    raise exception 'Invalid video view parameters';
  end if;

  insert into public.video_series_view_events (series_id, viewer_key)
  values (p_series_id, p_viewer_key)
  on conflict (series_id, viewer_key, viewed_on) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    insert into public.video_series_view_counts (series_id, view_count, updated_at)
    values (p_series_id, 1, now())
    on conflict (series_id) do update
      set view_count = public.video_series_view_counts.view_count + 1,
          updated_at = now()
    returning view_count into v_count;
  else
    select view_count into v_count
    from public.video_series_view_counts
    where series_id = p_series_id;
  end if;

  return coalesce(v_count, 0);
end;
$$;

create or replace function public.get_video_series_view_counts()
returns table (series_id text, view_count bigint)
language sql
security definer
set search_path = public
as $$
  select counts.series_id, counts.view_count
  from public.video_series_view_counts as counts;
$$;

revoke all on function public.record_video_series_view(text, text) from public;
revoke all on function public.get_video_series_view_counts() from public;
grant execute on function public.record_video_series_view(text, text) to anon, authenticated;
grant execute on function public.get_video_series_view_counts() to anon, authenticated;
