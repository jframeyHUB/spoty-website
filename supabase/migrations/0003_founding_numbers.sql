-- SPOTY: numbered Founding Members (#1, #2, ...) and the public Wall of Founding Members.
-- Run once in Supabase: SQL Editor -> New query -> paste this file -> Run.

alter table public.waitlist add column founding_number int unique;
alter table public.profiles add column founding_number int;

-- Number anyone who is already a Founding Member, in the order they earned it.
update public.waitlist w set founding_number = n.rn
from (select id, row_number() over (order by founding_at, id) rn from public.waitlist where founding) n
where w.id = n.id;

-- join_waitlist now also returns the inviter's Founding Member number.
drop function public.join_waitlist(text, text, text);
create function public.join_waitlist(p_email text, p_first_name text default null, p_ref text default null)
returns table (
  ref_code text, first_name text, existing boolean, invites int, founding boolean,
  inviter_email text, inviter_name text, inviter_code text, inviter_invites int, inviter_became_founding boolean, inviter_number int
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  w public.waitlist;
  inv public.waitlist;
  n int := 0;
  became boolean := false;
  num int;
begin
  select * into w from public.waitlist where email = lower(trim(p_email))::citext;
  if found then
    return query select w.ref_code, w.first_name, true,
      (select count(*)::int from public.waitlist x where x.referred_by = w.ref_code), w.founding,
      null::text, null::text, null::text, null::int, false, null::int;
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
    if not inv.founding and n >= 3 then
      lock table public.waitlist in share row exclusive mode;  -- two people can't get the same number
      select coalesce(max(founding_number), 0) + 1 into num from public.waitlist;
      if num <= 1000 then
        update public.waitlist set founding = true, founding_at = now(), founding_number = num where id = inv.id;
        update public.profiles p set founding_member = true, founding_number = num
          from auth.users u where u.id = p.id and lower(u.email) = lower(inv.email::text);
        became := true;
      end if;
    end if;
  end if;

  return query select w.ref_code, w.first_name, false, 0, w.founding,
    inv.email::text, inv.first_name, inv.ref_code, n, became, num;
end $$;
revoke execute on function public.join_waitlist(text, text, text) from public, anon, authenticated;
grant execute on function public.join_waitlist(text, text, text) to service_role;

-- invite_status now includes the member's number.
drop function public.invite_status(text);
create function public.invite_status(p_code text)
returns table (first_name text, invites int, founding boolean, founding_left int, founding_number int)
language sql stable security definer set search_path = public as $$
  select w.first_name,
         (select count(*)::int from public.waitlist x where x.referred_by = w.ref_code),
         w.founding,
         greatest(0, 1000 - (select count(*)::int from public.waitlist where founding)),
         w.founding_number
  from public.waitlist w where w.ref_code = lower(trim(p_code))
$$;

-- Public: the Wall of Founding Members (number and first name only).
create or replace function public.founding_wall(p_limit int default 1000)
returns table (founding_number int, first_name text)
language sql stable security definer set search_path = public as $$
  select w.founding_number, coalesce(w.first_name, 'Salesperson')
  from public.waitlist w where w.founding and w.founding_number is not null
  order by w.founding_number
  limit least(greatest(p_limit, 1), 1000)
$$;

-- App profiles pick up the number too.
create or replace function public.profiles_insert_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare num int;
begin
  if auth.uid() is not null then new.is_admin := false; new.status := 'active'; end if;
  select w.founding_number into num from public.waitlist w join auth.users u on lower(u.email) = lower(w.email::text)
  where u.id = new.id and w.founding;
  new.founding_member := num is not null;
  new.founding_number := num;
  return new;
end $$;

create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.status := old.status;
    new.founding_member := old.founding_member;
    new.founding_number := old.founding_number;
    if new.country <> old.country and exists (select 1 from votes where candidate_id = old.id) then
      raise exception 'country_locked' using hint = 'Your country is locked once you have votes.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Existing app profiles of Founding Members get their number.
update public.profiles p set founding_number = w.founding_number
from public.waitlist w join auth.users u on lower(u.email) = lower(w.email::text)
where u.id = p.id and w.founding;
