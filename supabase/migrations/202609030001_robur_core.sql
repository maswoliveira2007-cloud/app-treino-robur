create extension if not exists citext with schema extensions;

create type public.user_role as enum ('admin', 'member');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email extensions.citext not null unique,
  display_name text,
  role public.user_role not null default 'member',
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique,
  invited_by uuid not null references public.profiles(id),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invite_expiry_after_creation check (expires_at > created_at)
);

create table public.training_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_version integer not null default 1,
  current_week smallint not null default 1 check (current_week between 1 and 12),
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, program_version)
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  cycle_id uuid not null references public.training_cycles(id) on delete cascade,
  week smallint not null check (week between 1 and 12),
  workout_id text not null check (workout_id in ('A', 'B', 'C', 'D')),
  phase text not null check (phase in ('Domínio', 'Força', 'Recuperação')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, cycle_id, week, workout_id)
);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null,
  exercise_id text not null,
  set_number smallint not null check (set_number > 0),
  load numeric(6,1) check (load between 0 and 999.5),
  reps smallint check (reps between 1 and 100),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (session_id, exercise_id, set_number),
  foreign key (session_id, user_id)
    references public.workout_sessions(id, user_id) on delete cascade
);

create index workout_sessions_user_updated_idx
  on public.workout_sessions(user_id, updated_at desc);
create index set_logs_user_exercise_updated_idx
  on public.set_logs(user_id, exercise_id, updated_at desc);
create index invites_email_active_idx
  on public.invites(email, expires_at) where accepted_at is null;

create or replace function public.hook_restrict_signup(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate_email extensions.citext := lower(event->'user'->>'email')::extensions.citext;
begin
  if not exists (select 1 from public.profiles) then
    return '{}'::jsonb;
  end if;

  if exists (
    select 1
    from public.invites
    where email = candidate_email
      and accepted_at is null
      and expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'O acesso ao ROBUR depende de convite.'
    )
  );
end;
$$;

grant execute on function public.hook_restrict_signup(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_signup(jsonb) from anon, authenticated, public;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inviter uuid;
  assigned_role public.user_role;
begin
  perform pg_advisory_xact_lock(hashtext('robur-first-admin'));

  select invited_by
  into inviter
  from public.invites
  where email = lower(new.email)::extensions.citext
    and accepted_at is null
    and expires_at > now()
  order by created_at desc
  limit 1;

  assigned_role := case
    when not exists (select 1 from public.profiles) then 'admin'::public.user_role
    else 'member'::public.user_role
  end;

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

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create or replace function public.accept_my_invite()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invites
  set accepted_at = coalesce(accepted_at, now())
  where email = lower((select auth.jwt()->>'email'))::extensions.citext
    and expires_at > now();
$$;

grant execute on function public.accept_my_invite() to authenticated;
revoke execute on function public.accept_my_invite() from anon, public;

alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.training_cycles enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.set_logs enable row level security;

revoke all on public.profiles, public.invites, public.training_cycles,
  public.workout_sessions, public.set_logs from anon;

grant select on public.profiles to authenticated;
grant update(display_name) on public.profiles to authenticated;
grant select on public.invites to authenticated;
grant select, insert, update on public.training_cycles,
  public.workout_sessions, public.set_logs to authenticated;
grant delete on public.workout_sessions, public.set_logs to authenticated;

create policy profiles_self_select
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy profiles_self_update
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy invites_admin_select
on public.invites for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

create policy training_cycles_owner_select
on public.training_cycles for select to authenticated
using ((select auth.uid()) = user_id);
create policy training_cycles_owner_insert
on public.training_cycles for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy training_cycles_owner_update
on public.training_cycles for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy workout_sessions_owner_select
on public.workout_sessions for select to authenticated
using ((select auth.uid()) = user_id);
create policy workout_sessions_owner_insert
on public.workout_sessions for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy workout_sessions_owner_update
on public.workout_sessions for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy workout_sessions_owner_delete
on public.workout_sessions for delete to authenticated
using ((select auth.uid()) = user_id);

create policy set_logs_owner_select
on public.set_logs for select to authenticated
using ((select auth.uid()) = user_id);
create policy set_logs_owner_insert
on public.set_logs for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy set_logs_owner_update
on public.set_logs for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy set_logs_owner_delete
on public.set_logs for delete to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.upsert_cycle_if_newer(payload jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.training_cycles(
    id, user_id, program_version, current_week, config, created_at, updated_at
  ) values (
    (payload->>'id')::uuid,
    (payload->>'user_id')::uuid,
    (payload->>'program_version')::integer,
    (payload->>'current_week')::smallint,
    coalesce(payload->'config', '{}'::jsonb),
    (payload->>'created_at')::timestamptz,
    (payload->>'updated_at')::timestamptz
  )
  on conflict (user_id, program_version) do update set
    current_week = excluded.current_week,
    config = excluded.config,
    updated_at = excluded.updated_at
  where excluded.updated_at >= public.training_cycles.updated_at;
$$;

create or replace function public.upsert_session_if_newer(payload jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.workout_sessions(
    id, user_id, cycle_id, week, workout_id, phase,
    completed_at, created_at, updated_at
  ) values (
    (payload->>'id')::uuid,
    (payload->>'user_id')::uuid,
    (payload->>'cycle_id')::uuid,
    (payload->>'week')::smallint,
    payload->>'workout_id',
    payload->>'phase',
    (payload->>'completed_at')::timestamptz,
    (payload->>'created_at')::timestamptz,
    (payload->>'updated_at')::timestamptz
  )
  on conflict (user_id, cycle_id, week, workout_id) do update set
    completed_at = excluded.completed_at,
    phase = excluded.phase,
    updated_at = excluded.updated_at
  where excluded.updated_at >= public.workout_sessions.updated_at;
$$;

create or replace function public.upsert_set_if_newer(payload jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.set_logs(
    id, user_id, session_id, exercise_id, set_number,
    load, reps, completed, updated_at
  ) values (
    (payload->>'id')::uuid,
    (payload->>'user_id')::uuid,
    (payload->>'session_id')::uuid,
    payload->>'exercise_id',
    (payload->>'set_number')::smallint,
    (payload->>'load')::numeric,
    (payload->>'reps')::smallint,
    (payload->>'completed')::boolean,
    (payload->>'updated_at')::timestamptz
  )
  on conflict (session_id, exercise_id, set_number) do update set
    load = excluded.load,
    reps = excluded.reps,
    completed = excluded.completed,
    updated_at = excluded.updated_at
  where excluded.updated_at >= public.set_logs.updated_at;
$$;

grant execute on function public.upsert_cycle_if_newer(jsonb),
  public.upsert_session_if_newer(jsonb), public.upsert_set_if_newer(jsonb)
  to authenticated;
revoke execute on function public.upsert_cycle_if_newer(jsonb),
  public.upsert_session_if_newer(jsonb), public.upsert_set_if_newer(jsonb)
  from anon, public;
