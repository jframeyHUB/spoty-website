-- SPOTY: free public voting. Anyone with a vote link (or QR code) can vote, no profile needed:
-- they give their first name and email, we email a "Confirm your vote" link, and the vote counts when they click.
-- One vote per email per salesperson per season. A member's own email counts as the same person as their member vote.
-- Only the website server (secret key) can call these functions.
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.

-- Public voters' first name, shown to the salesperson ("Sarah voted for you").
alter table public.votes add column if not exists voter_name text check (char_length(voter_name) <= 40);

-- Votes waiting for their email to be confirmed. Server-only: row-level security on, no policies.
create table if not exists public.pending_votes (
  token text primary key,
  season int not null,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  voter_email citext not null,
  voter_name text check (char_length(voter_name) <= 40),
  message text check (char_length(message) <= 300),
  created_at timestamptz not null default now(),
  unique (season, candidate_id, voter_email)
);
alter table public.pending_votes enable row level security;
create index if not exists pending_votes_created on public.pending_votes (created_at);

-- Is this email already a vote for this salesperson this season (as a public voter or as a member)?
create or replace function public.email_has_voted(p_candidate uuid, p_email citext, p_season int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from votes where season = p_season and candidate_id = p_candidate and voter_email = p_email)
      or exists (select 1 from votes v join auth.users u on u.id = v.voter_id
                 where v.season = p_season and v.candidate_id = p_candidate and lower(u.email) = lower(p_email::text))
$$;

-- Step 1: someone asks to vote. Returns a status and, when 'ok', the token for the confirm link.
-- status: ok | already_voted | self_vote | not_found | voting_closed
create or replace function public.request_public_vote(p_handle text, p_email text, p_name text, p_message text default null)
returns table (status text, token text, candidate_first_name text, candidate_last_name text, candidate_handle text, resend boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  s int := current_season();
  c record;
  em citext := lower(trim(p_email));
  tok text;
  old_created timestamptz;
begin
  select id, first_name, last_name, handle::text as handle into c from profiles where handle = p_handle::citext and status = 'active';
  if c.id is null then return query select 'not_found', null::text, null::text, null::text, null::text, false; return; end if;
  if not voting_open() then return query select 'voting_closed', null::text, c.first_name, c.last_name, c.handle, false; return; end if;
  if exists (select 1 from auth.users where id = c.id and lower(email) = em::text) then
    return query select 'self_vote', null::text, c.first_name, c.last_name, c.handle, false; return;
  end if;
  if email_has_voted(c.id, em, s) then
    return query select 'already_voted', null::text, c.first_name, c.last_name, c.handle, false; return;
  end if;

  select pv.token, pv.created_at into tok, old_created from pending_votes pv where pv.season = s and pv.candidate_id = c.id and pv.voter_email = em;
  if tok is not null then
    -- Asked before: keep the same link, update their name/message. resend = true tells the server to rate-limit the email.
    update pending_votes set voter_name = nullif(trim(p_name), ''), message = nullif(trim(p_message), '') where pending_votes.token = tok;
    return query select 'ok', tok, c.first_name, c.last_name, c.handle, true; return;
  end if;

  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into pending_votes (token, season, candidate_id, voter_email, voter_name, message)
  values (tok, s, c.id, em, nullif(left(trim(p_name), 40), ''), nullif(left(trim(p_message), 300), ''));
  return query select 'ok', tok, c.first_name, c.last_name, c.handle, false;
end $$;

-- Step 2: they click the link in the email. Counts the vote.
-- status: ok | already_voted | expired | invalid | voting_closed
create or replace function public.confirm_public_vote(p_token text)
returns table (status text, candidate_handle text, candidate_first_name text, voter_name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  pv pending_votes%rowtype;
  h text; fn text;
begin
  select * into pv from pending_votes where token = p_token;
  if pv.token is null then return query select 'invalid', null::text, null::text, null::text; return; end if;
  select handle::text, first_name into h, fn from profiles where id = pv.candidate_id and status = 'active';
  if h is null then delete from pending_votes where token = p_token; return query select 'invalid', null::text, null::text, null::text; return; end if;
  if pv.created_at < now() - interval '14 days' then
    delete from pending_votes where token = p_token;
    return query select 'expired', h, fn, pv.voter_name; return;
  end if;
  if not voting_open() then return query select 'voting_closed', h, fn, pv.voter_name; return; end if;
  if email_has_voted(pv.candidate_id, pv.voter_email, pv.season) then
    delete from pending_votes where token = p_token;
    return query select 'already_voted', h, fn, pv.voter_name; return;
  end if;

  insert into votes (season, candidate_id, voter_email, voter_name, kind, message)
  values (pv.season, pv.candidate_id, pv.voter_email, pv.voter_name, 'public_free', pv.message);
  insert into notifications (user_id, type, data)
  values (pv.candidate_id, 'vote', jsonb_build_object('name', pv.voter_name, 'message', pv.message, 'public', true));
  delete from pending_votes where token = p_token;
  return query select 'ok', h, fn, pv.voter_name;
end $$;

-- Members: also block a member vote if the same person already voted by email.
create or replace function public.cast_member_vote(p_candidate uuid, p_message text default null)
returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  s int := current_season();
  my_email citext;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if not voting_open() then raise exception 'voting_closed'; end if;
  if not exists (select 1 from profiles where id = me and status = 'active') then raise exception 'no_profile'; end if;
  if not exists (select 1 from profiles where id = p_candidate and status = 'active') then raise exception 'not_found'; end if;
  if p_candidate = me then raise exception 'self_vote'; end if;
  select lower(email) into my_email from auth.users where id = me;
  if exists (select 1 from votes where season = s and candidate_id = p_candidate and (voter_id = me or voter_email = my_email)) then
    raise exception 'already_voted';
  end if;
  if p_message is not null and char_length(p_message) > 300 then raise exception 'message_too_long'; end if;

  insert into votes (season, candidate_id, voter_id, kind, message)
  values (s, p_candidate, me, 'member_free', nullif(trim(p_message), ''));

  insert into notifications (user_id, type, actor_id, data)
  values (p_candidate, 'vote', me, jsonb_build_object('message', nullif(trim(p_message), '')));
  return 'ok';
end $$;

-- Lock the public-vote functions to the server.
revoke all on function public.email_has_voted(uuid, citext, int) from public, anon, authenticated;
revoke all on function public.request_public_vote(text, text, text, text) from public, anon, authenticated;
revoke all on function public.confirm_public_vote(text) from public, anon, authenticated;
grant execute on function public.email_has_voted(uuid, citext, int) to service_role;
grant execute on function public.request_public_vote(text, text, text, text) to service_role;
grant execute on function public.confirm_public_vote(text) to service_role;
