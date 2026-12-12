-- RSG Karachi 2026 session feedback: run this once in Supabase → SQL Editor → New query → Run.
--
-- Security model:
--   * The public (anon key in the web page) can only INSERT rows. It cannot read, update or delete,
--     so attendees never see each other's feedback and nobody can edit feedback after submitting.
--   * Organizers read results in the Supabase dashboard (Table Editor, or the session_results view below).

create table if not exists public.feedback (
  id            bigint generated always as identity primary key,
  session_id    text        not null check (char_length(session_id) between 1 and 64),
  rating        smallint    not null check (rating between 1 and 5),
  comment       text        not null default '' check (char_length(comment) <= 280),
  device_id     text        not null check (char_length(device_id) between 8 and 64),
  submitted_at  timestamptz not null default now(),
  -- One rating per session per browser/device (no login, so this is the best available guard).
  unique (device_id, session_id)
);

alter table public.feedback enable row level security;

-- Anyone may submit feedback; no select/update/delete policy exists, so those are denied.
drop policy if exists "public can submit feedback" on public.feedback;
create policy "public can submit feedback"
  on public.feedback for insert
  to anon
  with check (true);

-- Make sure the anon role only has INSERT on the table.
revoke all on public.feedback from anon, authenticated;
grant insert (session_id, rating, comment, device_id) on public.feedback to anon;

-- Organizer summary: average rating, count and comments per session, best first.
-- Not granted to anon, so only visible in the dashboard / to the service role.
create or replace view public.session_results
with (security_invoker = true) as
select
  session_id,
  round(avg(rating)::numeric, 2)                                   as avg_rating,
  count(*)                                                         as ratings,
  array_remove(array_agg(nullif(comment, '') order by submitted_at), null) as comments
from public.feedback
group by session_id
order by avg_rating desc, ratings desc;

revoke all on public.session_results from anon, authenticated;
