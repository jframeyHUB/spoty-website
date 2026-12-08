-- SPOTY security fixes:
-- 1. Invites only count once the invited person confirms their email (stops fake sign-ups farming Founding Member status).
-- 2. Rate limits for the waitlist form and its emails.
-- 3. The admin flag is no longer publicly readable.
-- Run once in Supabase: SQL Editor -> New query -> paste this file -> Run.

-- ---------------------------------------------------------------- 1. confirmed invites
alter table public.waitlist add column confirmed boolean not null default false;
alter table public.waitlist add column confirmed_at timestamptz;
alter table public.waitlist add column confirm_token text unique default replace(gen_random_uuid()::text, '-', '');
-- Everyone already on the list before this change counts as confirmed.
update public.waitlist set confirmed = true, confirmed_at = coalesce(confirmed_at, created_at);
update public.waitlist set confirm_token = replace(gen_random_uuid()::text, '-', '') where confirm_token is null;
alter table public.waitlist alter column confirm_token set not null;

-- Confirmed invites only.
create or replace function public.confirmed_invites(p_code text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.waitlist where referred_by = p_code and confirmed
$$;

-- Makes someone a Founding Member if they're confirmed and have 3 confirmed invites. Returns their new number, or null.
create or replace function public.maybe_found(p_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare w public.waitlist; num int;
begin
  select * into w from public.waitlist where id = p_id;
  if w.id is null or w.founding or not w.confirmed or public.confirmed_invites(w.ref_code) < 3 then return null; end if;
  lock table public.waitlist in share row exclusive mode;  -- two people can't get the same number
  select coalesce(max(founding_number), 0) + 1 into num from public.waitlist;
  if num > 1000 then return null; end if;
  update public.waitlist set founding = true, founding_at = now(), founding_number = num where id = w.id;
  update public.profiles p set founding_member = true, founding_number = num
    from auth.users u where u.id = p.id and lower(u.email) = lower(w.email::text);
  return num;
end $$;
revoke execute on function public.maybe_found(bigint) from public, anon, authenticated;

-- Joining no longer credits the inviter; confirming does.
drop function public.join_waitlist(text, text, text);
create function public.join_waitlist(p_email text, p_first_name text default null, p_ref text default null)
returns table (ref_code text, first_name text, existing boolean, invites int, founding boolean, confirmed boolean, confirm_token text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare w public.waitlist; inv public.waitlist;
begin
  select * into w from public.waitlist where email = lower(trim(p_email))::citext;
  if found then
    return query select w.ref_code, w.first_name, true, public.confirmed_invites(w.ref_code), w.founding, w.confirmed, w.confirm_token;
    return;
  end if;
  if p_ref is not null and p_ref <> '' then
    select * into inv from public.waitlist where ref_code = lower(trim(p_ref));
  end if;
  insert into public.waitlist (email, first_name, ref_code, referred_by)
  values (lower(trim(p_email)), nullif(trim(p_first_name), ''), public.make_ref_code(p_first_name), inv.ref_code)
  returning * into w;
  return query select w.ref_code, w.first_name, false, 0, w.founding, w.confirmed, w.confirm_token;
end $$;
revoke execute on function public.join_waitlist(text, text, text) from public, anon, authenticated;
grant execute on function public.join_waitlist(text, text, text) to service_role;

-- Confirm an email (server only). Credits the inviter and checks Founding Member status for both people.
create or replace function public.confirm_waitlist(p_token text)
returns table (ref_code text, first_name text, already boolean, own_number int,
  inviter_email text, inviter_name text, inviter_code text, inviter_invites int, inviter_number int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare w public.waitlist; inv public.waitlist; own_num int; inv_num int;
begin
  select * into w from public.waitlist where confirm_token = p_token;
  if w.id is null then return; end if;
  if w.confirmed then
    return query select w.ref_code, w.first_name, true, null::int, null::text, null::text, null::text, null::int, null::int;
    return;
  end if;
  update public.waitlist set confirmed = true, confirmed_at = now() where id = w.id;
  own_num := public.maybe_found(w.id);  -- their own invitees may already have confirmed
  if w.referred_by is not null then
    select * into inv from public.waitlist where ref_code = w.referred_by;
    if inv.id is not null and inv.email <> w.email then inv_num := public.maybe_found(inv.id); end if;
  end if;
  return query select w.ref_code, w.first_name, false, own_num,
    inv.email::text, inv.first_name, inv.ref_code,
    case when inv.id is null then null else public.confirmed_invites(inv.ref_code) end, inv_num;
end $$;
revoke execute on function public.confirm_waitlist(text) from public, anon, authenticated;
grant execute on function public.confirm_waitlist(text) to service_role;

-- Public pages count confirmed invites only.
create or replace function public.invite_status(p_code text)
returns table (first_name text, invites int, founding boolean, founding_left int, founding_number int)
language sql stable security definer set search_path = public as $$
  select w.first_name, public.confirmed_invites(w.ref_code), w.founding,
         greatest(0, 1000 - (select count(*)::int from public.waitlist where founding)), w.founding_number
  from public.waitlist w where w.ref_code = lower(trim(p_code))
$$;

create or replace function public.top_recruiters(p_limit int default 10)
returns table (rank bigint, first_name text, invites int, founding boolean)
language sql stable security definer set search_path = public as $$
  select rank() over (order by c.n desc), coalesce(w.first_name, 'A salesperson'), c.n::int, w.founding
  from (select referred_by, count(*) n from public.waitlist where referred_by is not null and confirmed group by referred_by) c
  join public.waitlist w on w.ref_code = c.referred_by
  order by c.n desc, w.created_at asc
  limit least(greatest(p_limit, 1), 50)
$$;

-- ---------------------------------------------------------------- 2. rate limits
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 0
);
alter table public.rate_limits enable row level security;  -- server only

-- Returns true if the action is allowed (and records it), false if the limit is reached.
create or replace function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare r public.rate_limits;
begin
  insert into public.rate_limits as t (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when t.window_start < now() - make_interval(secs => p_window_seconds) then 1 else t.hits + 1 end,
    window_start = case when t.window_start < now() - make_interval(secs => p_window_seconds) then now() else t.window_start end
  returning * into r;
  delete from public.rate_limits where window_start < now() - interval '2 days' and random() < 0.01;  -- tidy up
  return r.hits <= p_limit;
end $$;
revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

-- ---------------------------------------------------------------- 3. hide the admin flag
revoke select on public.profiles from anon, authenticated;
grant select (id, handle, first_name, last_name, photo_url, country, area, job_title, profession, company, pronouns, bio,
  show_age, status, created_at, updated_at, founding_member, founding_number) on public.profiles to anon, authenticated;
