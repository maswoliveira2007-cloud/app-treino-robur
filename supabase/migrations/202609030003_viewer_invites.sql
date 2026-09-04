alter table public.invites add column role public.user_role not null default 'member';

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  inviter uuid;
  invited_role public.user_role;
  assigned_role public.user_role;
begin
  perform pg_advisory_xact_lock(hashtext('robur-first-admin'));
  select invited_by, role into inviter, invited_role
  from public.invites
  where email = lower(new.email)::extensions.citext and accepted_at is null and expires_at > now()
  order by created_at desc limit 1;
  assigned_role := case when not exists (select 1 from public.profiles)
    then 'admin'::public.user_role else coalesce(invited_role, 'member'::public.user_role) end;
  insert into public.profiles(id, email, display_name, role, invited_by)
  values (new.id, lower(new.email)::extensions.citext,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), assigned_role, inviter);
  return new;
end;
$$;

drop policy training_cycles_owner_insert on public.training_cycles;
drop policy training_cycles_owner_update on public.training_cycles;
drop policy workout_sessions_owner_insert on public.workout_sessions;
drop policy workout_sessions_owner_update on public.workout_sessions;
drop policy workout_sessions_owner_delete on public.workout_sessions;
drop policy set_logs_owner_insert on public.set_logs;
drop policy set_logs_owner_update on public.set_logs;
drop policy set_logs_owner_delete on public.set_logs;

create policy training_cycles_owner_insert on public.training_cycles for insert to authenticated
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy training_cycles_owner_update on public.training_cycles for update to authenticated
using ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'))
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy workout_sessions_owner_insert on public.workout_sessions for insert to authenticated
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy workout_sessions_owner_update on public.workout_sessions for update to authenticated
using ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'))
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy workout_sessions_owner_delete on public.workout_sessions for delete to authenticated
using ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy set_logs_owner_insert on public.set_logs for insert to authenticated
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy set_logs_owner_update on public.set_logs for update to authenticated
using ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'))
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
create policy set_logs_owner_delete on public.set_logs for delete to authenticated
using ((select auth.uid()) = user_id and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role <> 'viewer'));
