create or replace function public.hook_restrict_signup(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles) then
    return '{}'::jsonb;
  end if;

  if exists (
    select 1
    from public.invites
    where lower(public.invites.email::text) = lower(event #>> '{user,email}')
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
