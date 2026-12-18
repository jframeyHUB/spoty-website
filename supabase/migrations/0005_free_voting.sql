-- SPOTY: voting is free.
-- Members can vote for as many salespeople as they like, once each per season, at no cost.
-- (Public voting by confirmed email will use kind 'public_free'.)
-- Run once in Supabase: SQL Editor -> New query -> paste this file -> Run.

-- 1. Drop the "one free vote per member per season" limit.
drop index if exists public.votes_one_free;

-- 2. Allow a free public vote kind (paid kinds kept so old rows stay valid).
alter table public.votes drop constraint if exists votes_kind_check;
alter table public.votes add constraint votes_kind_check
  check (kind in ('member_free', 'public_free', 'member_paid', 'public_paid'));

-- 3. Member voting: one vote per salesperson per season, no other limit.
create or replace function public.cast_member_vote(p_candidate uuid, p_message text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s int := current_season();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if not voting_open() then raise exception 'voting_closed'; end if;
  if not exists (select 1 from profiles where id = me and status = 'active') then raise exception 'no_profile'; end if;
  if not exists (select 1 from profiles where id = p_candidate and status = 'active') then raise exception 'not_found'; end if;
  if p_candidate = me then raise exception 'self_vote'; end if;
  if exists (select 1 from votes where season = s and candidate_id = p_candidate and voter_id = me) then raise exception 'already_voted'; end if;
  if p_message is not null and char_length(p_message) > 300 then raise exception 'message_too_long'; end if;

  insert into votes (season, candidate_id, voter_id, kind, message)
  values (s, p_candidate, me, 'member_free', nullif(trim(p_message), ''));

  insert into notifications (user_id, type, actor_id, data)
  values (p_candidate, 'vote', me, jsonb_build_object('message', nullif(trim(p_message), '')));
  return 'ok';
end $$;
