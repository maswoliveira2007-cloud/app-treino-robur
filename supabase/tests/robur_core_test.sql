create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

begin;

select plan(18);
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'invites', 'invites table exists');
select has_table('public', 'training_cycles', 'training_cycles table exists');
select has_table('public', 'workout_sessions', 'workout_sessions table exists');
select has_table('public', 'set_logs', 'set_logs table exists');
select has_table('public', 'signup_bootstrap_claim', 'signup bootstrap claim table exists');
select has_function('public', 'hook_restrict_signup', array['jsonb']);
select has_function('public', 'handle_new_auth_user', array[]::text[]);
select has_function('public', 'upsert_cycle_if_newer', array['jsonb']);
select has_function('public', 'upsert_session_if_newer', array['jsonb']);
select has_function('public', 'upsert_set_if_newer', array['jsonb']);
select has_function('public', 'accept_my_invite', array[]::text[]);
select col_is_pk('public', 'profiles', 'id', 'profiles.id is primary key');
select col_is_unique('public', 'profiles', 'email', 'profiles.email is unique');
select col_is_unique('public', 'workout_sessions', array['user_id', 'cycle_id', 'week', 'workout_id'], 'workout session natural key is unique');
select col_is_unique('public', 'set_logs', array['session_id', 'exercise_id', 'set_number'], 'set natural key is unique');
select ok(exists (
  select 1
  from pg_constraint
  where conname = 'workout_sessions_cycle_owner_fkey'
    and contype = 'f'
), 'workout session enforces cycle ownership');
select policies_are('public', 'set_logs', array[
  'set_logs_owner_delete',
  'set_logs_owner_insert',
  'set_logs_owner_select',
  'set_logs_owner_update'
], 'set log owner policies exist');

select * from finish();
rollback;
