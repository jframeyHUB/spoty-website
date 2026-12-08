-- SPOTY: waitlist with personal invite links and Founding Members.
-- Run once in Supabase: SQL Editor -> New query -> paste this file -> Run.

-- Everyone on the waitlist, with their own invite code and who invited them.
create table public.waitlist (
  id bigint generated always as identity primary key,
  email citext not null unique,
  first_name text check (char_length(first_name) <= 40),
  ref_code text not null unique,
  referred_by text references public.waitlist (ref_code) on delete set null,
  founding boolean not null default false,
  founding_at timestamptz,
  created_at timestamptz not null default now()
);
create index waitlist_referred_by on public.waitlist (referred_by);
-- No policies: only the server (secret key) and the functions below can touch it. Emails stay private.
alter table public.waitlist enable row level security;

-- Founding Member flag shown on app profiles.
alter table public.profiles add column founding_member boolean not null default false;

-- Short, readable invite codes, e.g. "sarah-k7x2".
create or replace function public.make_ref_code(p_name text) returns text
language plpgsql as $$
declare
  base text := coalesce(nullif(left(regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '', 'g'), 12), ''), 'spoty');
  code text;
begin
  loop
    code := base || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 4);
    exit when not exists (select 1 from public.waitlist w where w.ref_code = code);
  end loop;
  return code;
end $$;

-- Join the waitlist (server only). Credits the inviter and makes them a Founding Member at 3 invites (first 1,000 only).
create or replace function public.join_waitlist(p_email text, p_first_name text default null, p_ref text default null)
returns table (
  ref_code text, first_name text, existing boolean, invites int, founding boolean,
  inviter_email text, inviter_name text, inviter_code text, inviter_invites int, inviter_became_founding boolean
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  w public.waitlist;
  inv public.waitlist;
  n int := 0;
  became boolean := false;
begin
  select * into w from public.waitlist where email = lower(trim(p_email))::citext;
  if found then
    return query select w.ref_code, w.first_name, true,
      (select count(*)::int from public.waitlist x where x.referred_by = w.ref_code), w.founding,
      null::text, null::text, null::text, null::int, false;
    return;
  end if;

  if p_ref is not null and p_ref <> '' then
    select * into inv from public.waitlist where ref_code = lower(trim(p_ref));
  end if;

  insert into public.waitlist (email, first_name, ref_code, referred_by)
  values (lower(trim(p_email)), nullif(trim(p_first_name), ''), public.make_ref_code(p_first_name), inv.ref_code)
  returning * into w;

  if inv.id is not null then
    select count(*) into n from public.waitlist x where x.referred_by = inv.ref_code;
    if not inv.founding and n >= 3 and (select count(*) from public.waitlist where founding) < 1000 then
      update public.waitlist set founding = true, founding_at = now() where id = inv.id;
      update public.profiles p set founding_member = true from auth.users u where u.id = p.id and lower(u.email) = lower(inv.email::text);
      became := true;
    end if;
  end if;

  return query select w.ref_code, w.first_name, false, 0, w.founding,
    inv.email::text, inv.first_name, inv.ref_code, n, became;
end $$;
revoke execute on function public.join_waitlist(text, text, text) from public, anon, authenticated;
grant execute on function public.join_waitlist(text, text, text) to service_role;

-- Public: progress for an invite page (first name and counts only, never emails).
create or replace function public.invite_status(p_code text)
returns table (first_name text, invites int, founding boolean, founding_left int)
language sql stable security definer set search_path = public as $$
  select w.first_name,
         (select count(*)::int from public.waitlist x where x.referred_by = w.ref_code),
         w.founding,
         greatest(0, 1000 - (select count(*)::int from public.waitlist where founding))
  from public.waitlist w where w.ref_code = lower(trim(p_code))
$$;

-- Public: the top recruiters board (first names only).
create or replace function public.top_recruiters(p_limit int default 10)
returns table (rank bigint, first_name text, invites int, founding boolean)
language sql stable security definer set search_path = public as $$
  select rank() over (order by c.n desc), coalesce(w.first_name, 'A salesperson'), c.n::int, w.founding
  from (select referred_by, count(*) n from public.waitlist where referred_by is not null group by referred_by) c
  join public.waitlist w on w.ref_code = c.referred_by
  order by c.n desc, w.created_at asc
  limit least(greatest(p_limit, 1), 50)
$$;

-- Public: how many Founding Member places are left.
create or replace function public.founding_left() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 1000 - count(*)::int) from public.waitlist where founding
$$;

-- When a Founding Member creates their app profile, the badge comes with them. Members can't give it to themselves.
create or replace function public.profiles_insert_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.is_admin := false; new.status := 'active'; end if;
  new.founding_member := exists (
    select 1 from public.waitlist w join auth.users u on lower(u.email) = lower(w.email::text)
    where u.id = new.id and w.founding
  );
  return new;
end $$;

create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is empty in the Supabase SQL editor, where you (the owner) can change anything.
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.status := old.status;
    new.founding_member := old.founding_member;
    if new.country <> old.country and exists (select 1 from votes where candidate_id = old.id) then
      raise exception 'country_locked' using hint = 'Your country is locked once you have votes.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
