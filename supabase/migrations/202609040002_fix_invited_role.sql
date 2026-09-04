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

  assigned_role := case
    when not exists (select 1 from public.profiles) then 'admin'::public.user_role
    else coalesce(invited_role, 'member'::public.user_role)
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

update public.profiles p
set role = i.role, invited_by = i.invited_by, updated_at = now()
from public.invites i
where lower(p.email::text) = lower(i.email::text)
  and p.role <> 'admin'
  and i.accepted_at is null
  and i.expires_at > now();
