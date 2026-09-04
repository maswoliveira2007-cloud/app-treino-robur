alter table public.training_cycles
  add constraint training_cycles_id_user_id_key unique (id, user_id);

alter table public.workout_sessions
  drop constraint workout_sessions_cycle_id_fkey;

alter table public.workout_sessions
  add constraint workout_sessions_cycle_owner_fkey
  foreign key (cycle_id, user_id)
  references public.training_cycles(id, user_id)
  on delete cascade;

create table public.signup_bootstrap_claim (
  id boolean primary key default true check (id),
  email extensions.citext not null,
  claimed_at timestamptz not null default now()
);

alter table public.signup_bootstrap_claim enable row level security;
revoke all on public.signup_bootstrap_claim from anon, authenticated, public;

create or replace function public.hook_restrict_signup(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate_email extensions.citext := lower(event #>> '{user,email}')::extensions.citext;
begin
  if exists (select 1 from public.profiles) then
    if exists (
      select 1
      from public.invites i
      where lower(i.email::text) = lower(candidate_email::text)
        and i.accepted_at is null
        and i.expires_at > now()
    ) then
      return '{}'::jsonb;
    end if;
  else
    insert into public.signup_bootstrap_claim as claim (id, email, claimed_at)
    values (true, candidate_email, now())
    on conflict (id) do update
      set email = excluded.email, claimed_at = excluded.claimed_at
      where claim.claimed_at < now() - interval '15 minutes';

    if exists (
      select 1 from public.signup_bootstrap_claim
      where id = true and email = candidate_email
    ) then
      return '{}'::jsonb;
    end if;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'O acesso ao ROBUR depende de convite.'
    )
  );
end;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inviter uuid;
  invited_role public.user_role;
  assigned_role public.user_role;
begin
  perform pg_advisory_xact_lock(hashtext('robur-first-admin'));

  select i.invited_by, i.role
  into inviter, invited_role
  from public.invites i
  where lower(i.email::text) = lower(new.email)
    and i.accepted_at is null
    and i.expires_at > now()
  order by i.created_at desc
  limit 1;

  if not exists (select 1 from public.profiles) then
    if not exists (
      select 1 from public.signup_bootstrap_claim
      where id = true and lower(email::text) = lower(new.email)
    ) then
      raise exception 'Cadastro inicial sem reserva válida.' using errcode = 'P0001';
    end if;
    assigned_role := 'admin'::public.user_role;
  elsif inviter is null then
    raise exception 'O acesso ao ROBUR depende de convite.' using errcode = 'P0001';
  else
    assigned_role := coalesce(invited_role, 'member'::public.user_role);
  end if;

  insert into public.profiles(id, email, display_name, role, invited_by)
  values (
    new.id,
    lower(new.email)::extensions.citext,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    assigned_role,
    inviter
  );
  return new;
end;
$$;
