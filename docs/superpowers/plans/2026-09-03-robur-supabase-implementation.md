# ROBUR Supabase Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add invite-only Google and magic-link authentication, durable multiuser workout history, offline synchronization, last-performance recall, and conservative load suggestions to ROBUR.

**Architecture:** Keep React and the existing domain rules responsive through a versioned local cache, then synchronize idempotent cycle, session, and set records to Supabase. Supabase Auth owns sessions; a Before User Created hook enforces invitations; Postgres RLS isolates every user's rows; a protected Edge Function sends invitations. UI code consumes focused auth, sync, and progression modules rather than calling Supabase from workout components.

**Tech Stack:** React 19, TypeScript 5.8, Vite 6, `@supabase/supabase-js`, Supabase Postgres/Auth/Edge Functions, node:test through `tsx`, Supabase CLI, Vercel.

## Global Constraints

- Preserve the four approved workouts, 12-week periodization, completion gates, GIFs, MuscleMap, load chart, timer, and light/dark themes.
- Only an invited email may become a user; the first account created during private setup becomes the administrator.
- A consumed invitation is not required again when an authorized user returns.
- Each user may access only their own training data; administrative secrets never enter browser code or Git.
- Writes update the local cache first and remain usable offline; retrying must not duplicate sessions or sets.
- `Usar novamente` may prefill weight and repetitions but may not complete a set.
- Load suggestions are conservative, based on completed repetitions and phase, and never apply automatically.
- Production URL: `https://app-treino-robur-p2yzlbjli-maswoliveira2007-3362s-projects.vercel.app`.

## File Map

- `supabase/config.toml`: local Supabase project and Auth hook configuration.
- `supabase/migrations/202609030001_robur_core.sql`: tables, constraints, triggers, RLS, and invite gate.
- `supabase/tests/robur_core_test.sql`: pgTAP coverage for schema and authorization contracts.
- `supabase/functions/invite-user/index.ts`: authenticated admin-only invitation delivery.
- `src/config/supabase.ts`: validates public client configuration and creates the browser client.
- `src/auth/AuthProvider.tsx`: session/profile lifecycle, authorized-profile cache, and sign-in/sign-out commands.
- `src/auth/AuthScreen.tsx`: minimal Google and magic-link entry screen.
- `src/auth/ProfileMenu.tsx`: profile, sync status, admin entry, and sign-out.
- `src/admin/AdminPanel.tsx`: create and list invitations.
- `src/sync/types.ts`: remote row and queue contracts.
- `src/sync/mapping.ts`: deterministic conversion between local state and database rows.
- `src/sync/queue.ts`: persistent idempotent offline operation queue.
- `src/sync/repository.ts`: Supabase reads/upserts and last-performance query.
- `src/sync/useTrainingSync.ts`: hydration, online retry, and visible sync status.
- `src/progression.ts`: last-performance model and conservative load suggestion.
- `src/storage.ts`: migrate cache from version 2 to version 3 with timestamps and queue metadata.
- `src/App.tsx`: compose Auth gate, synchronization, last performance, profile, and admin surfaces.
- `src/index.css`: focused styles for auth, status, previous performance, profile, and admin UI.
- `.env.example`: document `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- `docs/supabase-operations.md`: owner-facing setup, invite, revoke, key rotation, and recovery guide.

---

### Task 1: Add validated Supabase client configuration

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `.env.example`
- Create: `src/config/supabase.ts`
- Create: `src/config/supabase.test.ts`

**Interfaces:**
- Produces: `readSupabaseConfig(env): SupabaseConfig | null`, `supabase: SupabaseClient | null`, and `isSupabaseConfigured: boolean`.

- [ ] **Step 1: Write the failing configuration test**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { readSupabaseConfig } from './supabase.ts';

test('requires both public Supabase variables', () => {
  assert.equal(readSupabaseConfig({}), null);
  assert.equal(readSupabaseConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co' }), null);
  assert.deepEqual(readSupabaseConfig({
    VITE_SUPABASE_URL: 'https://abc.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
  }), {
    url: 'https://abc.supabase.co',
    publishableKey: 'sb_publishable_example',
  });
});
```

- [ ] **Step 2: Run the test and verify the missing module failure**

Run: `npx tsx --test src/config/supabase.test.ts`

Expected: FAIL because `src/config/supabase.ts` does not exist.

- [ ] **Step 3: Install the client and implement environment validation**

Run: `npm install @supabase/supabase-js`

```ts
// src/config/supabase.ts
import { createClient } from '@supabase/supabase-js';

export interface SupabaseConfig { url: string; publishableKey: string }

export function readSupabaseConfig(env: Record<string, string | undefined>): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

const config = readSupabaseConfig(import.meta.env);
export const isSupabaseConfigured = Boolean(config);
export const supabase = config ? createClient(config.url, config.publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;
```

Append to `.env.example`:

```dotenv
VITE_SUPABASE_URL="https://project-ref.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_replace_with_project_key"
```

- [ ] **Step 4: Run focused and existing tests**

Run: `npx tsx --test src/config/supabase.test.ts && npm test`

Expected: configuration test PASS and the complete suite reports zero failures.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example src/config/supabase.ts src/config/supabase.test.ts
git commit -m "feat: add Supabase client configuration"
```

### Task 2: Create the invite-only database and RLS boundary

**Files:**
- Create: `supabase/config.toml`
- Create: `supabase/migrations/202609030001_robur_core.sql`
- Create: `supabase/tests/robur_core_test.sql`

**Interfaces:**
- Produces: tables `profiles`, `invites`, `training_cycles`, `workout_sessions`, `set_logs`; hook `public.hook_restrict_signup(jsonb)`; trigger `public.handle_new_auth_user()`.

- [ ] **Step 1: Initialize Supabase locally and create the failing pgTAP contract**

Run: `npx supabase init`

```sql
-- supabase/tests/robur_core_test.sql
begin;
select plan(16);
select has_table('public', 'profiles');
select has_table('public', 'invites');
select has_table('public', 'training_cycles');
select has_table('public', 'workout_sessions');
select has_table('public', 'set_logs');
select has_function('public', 'hook_restrict_signup', array['jsonb']);
select has_function('public', 'handle_new_auth_user', array[]::text[]);
select has_function('public', 'upsert_cycle_if_newer', array['jsonb']);
select has_function('public', 'upsert_session_if_newer', array['jsonb']);
select has_function('public', 'upsert_set_if_newer', array['jsonb']);
select has_function('public', 'accept_my_invite', array[]::text[]);
select col_is_pk('public', 'profiles', 'id');
select col_is_unique('public', 'profiles', 'email');
select col_is_unique('public', 'workout_sessions', array['user_id','cycle_id','week','workout_id']);
select col_is_unique('public', 'set_logs', array['session_id','exercise_id','set_number']);
select policies_are('public', 'set_logs', array['set_logs_owner_select','set_logs_owner_insert','set_logs_owner_update','set_logs_owner_delete']);
select * from finish();
rollback;
```

- [ ] **Step 2: Run the database test and verify it fails**

Run: `npx supabase start && npx supabase test db`

Expected: FAIL because the five tables and hook functions are absent.

- [ ] **Step 3: Implement schema, invite hook, trigger, grants, and policies**

Create the migration with these exact contracts:

```sql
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
  workout_id text not null check (workout_id in ('A','B','C','D')),
  phase text not null check (phase in ('Domínio','Força','Recuperação')),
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
  foreign key (session_id, user_id) references public.workout_sessions(id, user_id) on delete cascade
);

create index workout_sessions_user_updated_idx on public.workout_sessions(user_id, updated_at desc);
create index set_logs_user_exercise_updated_idx on public.set_logs(user_id, exercise_id, updated_at desc);
create index invites_email_active_idx on public.invites(email, expires_at) where accepted_at is null;

create or replace function public.hook_restrict_signup(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare candidate_email extensions.citext := lower(event->'user'->>'email')::extensions.citext;
begin
  if not exists (select 1 from public.profiles) then return '{}'::jsonb; end if;
  if exists (
    select 1 from public.invites
    where email = candidate_email and accepted_at is null and expires_at > now()
  ) then return '{}'::jsonb; end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'O acesso ao ROBUR depende de convite.'
  ));
end;
$$;

grant execute on function public.hook_restrict_signup(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_signup(jsonb) from anon, authenticated, public;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inviter uuid;
declare assigned_role public.user_role;
begin
  perform pg_advisory_xact_lock(hashtext('robur-first-admin'));
  select invited_by into inviter from public.invites
    where email = lower(new.email)::extensions.citext and accepted_at is null and expires_at > now()
    order by created_at desc limit 1;
  assigned_role := case when not exists (select 1 from public.profiles) then 'admin' else 'member' end;
  insert into public.profiles(id, email, display_name, role, invited_by)
  values (new.id, lower(new.email)::extensions.citext,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), assigned_role, inviter);
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create or replace function public.accept_my_invite()
returns void language sql security definer set search_path = '' as $$
  update public.invites set accepted_at = coalesce(accepted_at, now())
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

revoke all on public.profiles, public.invites, public.training_cycles, public.workout_sessions, public.set_logs from anon;
grant select on public.profiles to authenticated;
grant update(display_name) on public.profiles to authenticated;
grant select on public.invites to authenticated;
grant select, insert, update on public.training_cycles, public.workout_sessions, public.set_logs to authenticated;
grant delete on public.workout_sessions, public.set_logs to authenticated;

create policy profiles_self_select on public.profiles for select to authenticated
using ((select auth.uid()) = id);
create policy profiles_self_update on public.profiles for update to authenticated
using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy invites_admin_select on public.invites for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy training_cycles_owner_select on public.training_cycles for select to authenticated using ((select auth.uid()) = user_id);
create policy training_cycles_owner_insert on public.training_cycles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy training_cycles_owner_update on public.training_cycles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy workout_sessions_owner_select on public.workout_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy workout_sessions_owner_insert on public.workout_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy workout_sessions_owner_update on public.workout_sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy workout_sessions_owner_delete on public.workout_sessions for delete to authenticated using ((select auth.uid()) = user_id);

create policy set_logs_owner_select on public.set_logs for select to authenticated using ((select auth.uid()) = user_id);
create policy set_logs_owner_insert on public.set_logs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy set_logs_owner_update on public.set_logs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy set_logs_owner_delete on public.set_logs for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.upsert_cycle_if_newer(payload jsonb)
returns void language sql security invoker set search_path = '' as $$
  insert into public.training_cycles(id, user_id, program_version, current_week, config, created_at, updated_at)
  values ((payload->>'id')::uuid, (payload->>'user_id')::uuid, (payload->>'program_version')::integer,
    (payload->>'current_week')::smallint, coalesce(payload->'config', '{}'::jsonb),
    (payload->>'created_at')::timestamptz, (payload->>'updated_at')::timestamptz)
  on conflict (user_id, program_version) do update set
    current_week = excluded.current_week, config = excluded.config, updated_at = excluded.updated_at
  where excluded.updated_at >= public.training_cycles.updated_at;
$$;

create or replace function public.upsert_session_if_newer(payload jsonb)
returns void language sql security invoker set search_path = '' as $$
  insert into public.workout_sessions(id, user_id, cycle_id, week, workout_id, phase, completed_at, created_at, updated_at)
  values ((payload->>'id')::uuid, (payload->>'user_id')::uuid, (payload->>'cycle_id')::uuid,
    (payload->>'week')::smallint, payload->>'workout_id', payload->>'phase',
    (payload->>'completed_at')::timestamptz, (payload->>'created_at')::timestamptz,
    (payload->>'updated_at')::timestamptz)
  on conflict (user_id, cycle_id, week, workout_id) do update set
    completed_at = excluded.completed_at, phase = excluded.phase, updated_at = excluded.updated_at
  where excluded.updated_at >= public.workout_sessions.updated_at;
$$;

create or replace function public.upsert_set_if_newer(payload jsonb)
returns void language sql security invoker set search_path = '' as $$
  insert into public.set_logs(id, user_id, session_id, exercise_id, set_number, load, reps, completed, updated_at)
  values ((payload->>'id')::uuid, (payload->>'user_id')::uuid, (payload->>'session_id')::uuid,
    payload->>'exercise_id', (payload->>'set_number')::smallint, (payload->>'load')::numeric,
    (payload->>'reps')::smallint, (payload->>'completed')::boolean, (payload->>'updated_at')::timestamptz)
  on conflict (session_id, exercise_id, set_number) do update set
    load = excluded.load, reps = excluded.reps, completed = excluded.completed, updated_at = excluded.updated_at
  where excluded.updated_at >= public.set_logs.updated_at;
$$;

grant execute on function public.upsert_cycle_if_newer(jsonb), public.upsert_session_if_newer(jsonb), public.upsert_set_if_newer(jsonb) to authenticated;
revoke execute on function public.upsert_cycle_if_newer(jsonb), public.upsert_session_if_newer(jsonb), public.upsert_set_if_newer(jsonb) from anon, public;
```

Set `[auth.hook.before_user_created]` in `supabase/config.toml` to `pg-functions://postgres/public/hook_restrict_signup`.

- [ ] **Step 4: Verify schema and policies**

Run: `npx supabase db reset && npx supabase test db`

Expected: all 16 pgTAP assertions PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/config.toml supabase/migrations/202609030001_robur_core.sql supabase/tests/robur_core_test.sql
git commit -m "feat: add invite-only Supabase schema"
```

### Task 3: Version the local cache and model deterministic synchronization

**Files:**
- Modify: `src/domain.ts`
- Modify: `src/storage.ts`
- Modify: `src/storage.test.ts`
- Create: `src/sync/types.ts`
- Create: `src/sync/mapping.ts`
- Create: `src/sync/mapping.test.ts`

**Interfaces:**
- Produces: `RoburStateV3`, `SyncOperation`, `RemoteTrainingSnapshot`, `stateToRows(userId, state)`, and `rowsToState(snapshot, fallback)`.
- Consumes: existing `WorkoutId`, `Phase`, `SetEntry`, and `workoutKey`.

- [ ] **Step 1: Add failing migration and round-trip tests**

```ts
test('migrates an empty v2 cache to v3 without losing the week', () => {
  const state = parseStoredState(JSON.stringify({ version: 2, currentWeek: 3, workouts: {} }));
  assert.equal(state.version, 3);
  assert.equal(state.currentWeek, 3);
  assert.deepEqual(state.pending, []);
});

test('round trips deterministic session and set rows', () => {
  const state = stateWithCompletedSet('1-A', 'barra-fixa', 0, 20, 8, '2026-09-03T10:00:00.000Z');
  const rows = stateToRows('user-1', state);
  assert.equal(rows.sessions[0].workout_id, 'A');
  assert.equal(rows.sets[0].set_number, 1);
  assert.equal(rowsToState(rows, createInitialState()).workouts['1-A'].exercises['barra-fixa'].sets[0].load, 20);
});
```

- [ ] **Step 2: Run the tests and verify version/type failures**

Run: `npx tsx --test src/storage.test.ts src/sync/mapping.test.ts`

Expected: FAIL because version 3, `pending`, and mapping functions are absent.

- [ ] **Step 3: Add timestamped state and exact remote contracts**

```ts
export interface SetEntry {
  load: number | null;
  reps: number | null;
  completed: boolean;
  updatedAt?: string;
}

export interface SyncOperation {
  key: string;
  kind: 'cycle' | 'session' | 'set';
  payload: Record<string, unknown>;
  updatedAt: string;
  attempts: number;
}

export interface RoburState {
  version: 3;
  cycleId: string;
  currentWeek: number;
  workouts: Record<string, WorkoutLog>;
  pending: SyncOperation[];
  migrationOwner?: string;
}
```

Add `id: string` and `updatedAt: string` to each `WorkoutLog`. Generate and persist UUIDs when a v2 cache is migrated or a workout is first touched. Implement `stateToRows` with queue keys `${userId}:${week}:${workoutId}` and `${sessionId}:${exerciseId}:${index + 1}`, while row payloads use the persisted `cycleId` and workout `id` UUIDs. Implement `rowsToState` so a row replaces a local entry only when its `updated_at` is newer than `updatedAt`; retain unmatched local pending data.

- [ ] **Step 4: Pass migration, mapping, and domain suites**

Run: `npx tsx --test src/storage.test.ts src/sync/mapping.test.ts src/domain.test.ts`

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain.ts src/storage.ts src/storage.test.ts src/sync/types.ts src/sync/mapping.ts src/sync/mapping.test.ts
git commit -m "feat: model durable workout synchronization"
```

### Task 4: Build the idempotent offline queue and Supabase repository

**Files:**
- Create: `src/sync/queue.ts`
- Create: `src/sync/queue.test.ts`
- Create: `src/sync/repository.ts`
- Create: `src/sync/repository.test.ts`

**Interfaces:**
- Produces: `enqueue(current, operation)`, `markAttempt(current, key)`, `acknowledge(current, key)`, `createTrainingRepository(client)`, `pullTraining(userId)`, `pushOperation(operation)`, and `getLastPerformance(userId, exerciseId, beforeWeek)`.
- Consumes: `SyncOperation`, remote row contracts, and Supabase client.

- [ ] **Step 1: Write failing queue tests**

```ts
test('replaces an older operation with the same deterministic key', () => {
  const oldOp = operation('set:u:1:A:barra-fixa:1', '2026-09-03T10:00:00.000Z', 20);
  const newOp = operation('set:u:1:A:barra-fixa:1', '2026-09-03T10:01:00.000Z', 22.5);
  assert.deepEqual(enqueue(enqueue([], oldOp), newOp), [newOp]);
});

test('acknowledges only the confirmed operation', () => {
  const first = operation('first', '2026-09-03T10:00:00.000Z', 20);
  const second = operation('second', '2026-09-03T10:01:00.000Z', 30);
  assert.deepEqual(acknowledge([first, second], 'first'), [second]);
});
```

- [ ] **Step 2: Verify the missing queue failure**

Run: `npx tsx --test src/sync/queue.test.ts`

Expected: FAIL because queue functions do not exist.

- [ ] **Step 3: Implement immutable queue operations**

```ts
export function enqueue(queue: SyncOperation[], next: SyncOperation): SyncOperation[] {
  const existing = queue.find(item => item.key === next.key);
  if (existing && existing.updatedAt > next.updatedAt) return queue;
  return [...queue.filter(item => item.key !== next.key), next];
}

export const acknowledge = (queue: SyncOperation[], key: string) => queue.filter(item => item.key !== key);
export const markAttempt = (queue: SyncOperation[], key: string) => queue.map(item =>
  item.key === key ? { ...item, attempts: item.attempts + 1 } : item,
);
```

- [ ] **Step 4: Write a repository contract test using a scripted client double**

Assert that two calls to `pushOperation` for one set call `rpc('upsert_set_if_newer', { payload })` with the same UUID and natural key, and that `getLastPerformance` filters `completed = true`, orders by session completion descending, and returns one session.

- [ ] **Step 5: Implement repository operations**

`pushOperation` must route by operation kind through the conditional database functions:

```ts
const procedure = {
  cycle: 'upsert_cycle_if_newer',
  session: 'upsert_session_if_newer',
  set: 'upsert_set_if_newer',
}[operation.kind];
await client.rpc(procedure, { payload: operation.payload });
```

`pullTraining` selects the current cycle with nested sessions and set logs. `getLastPerformance` queries completed set logs for the exercise, joins `workout_sessions!inner(completed_at, week)`, excludes the current week, orders by `workout_sessions.completed_at desc`, and groups the first session's ordered sets.

- [ ] **Step 6: Run all sync tests**

Run: `npx tsx --test src/sync/*.test.ts`

Expected: all mapping, queue, and repository tests PASS.

- [ ] **Step 7: Commit**

```bash
git add src/sync/queue.ts src/sync/queue.test.ts src/sync/repository.ts src/sync/repository.test.ts
git commit -m "feat: add offline-first training repository"
```

### Task 5: Add invite-only authentication and session restoration

**Files:**
- Create: `src/auth/auth-model.ts`
- Create: `src/auth/auth-model.test.ts`
- Create: `src/auth/AuthProvider.tsx`
- Create: `src/auth/AuthScreen.tsx`
- Create: `src/auth/ProfileMenu.tsx`
- Modify: `src/main.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Produces: `useAuth(): AuthContextValue`, `AuthScreen`, and `ProfileMenu`.
- `AuthContextValue`: `{ status, session, profile, signInWithGoogle, sendMagicLink, signOut, refreshProfile }`.

- [ ] **Step 1: Write failing auth-state tests**

```ts
test('requires login without a session and denies a session without a profile', () => {
  assert.equal(resolveAuthStatus(null, null, false), 'signed-out');
  assert.equal(resolveAuthStatus(session, null, false), 'checking-access');
  assert.equal(resolveAuthStatus(session, null, true), 'denied');
  assert.equal(resolveAuthStatus(session, profile, true), 'ready');
});
```

- [ ] **Step 2: Run the auth test and verify failure**

Run: `npx tsx --test src/auth/auth-model.test.ts`

Expected: FAIL because `resolveAuthStatus` is absent.

- [ ] **Step 3: Implement the auth model and provider**

Use `supabase.auth.getSession()` once, subscribe with `onAuthStateChange`, then fetch exactly `id,email,display_name,role` from `profiles`. After the first successful profile fetch, call `supabase.rpc('accept_my_invite')` so the invitation changes from pending to accepted only when the user actually enters the app. Cache only that authorized profile under `robur:profile:<userId>`. When offline, a valid persisted Auth session plus the matching cached profile may enter the local app; remote RLS remains the authority for every synchronized operation. Remove the profile cache on sign-out. `signInWithGoogle` calls:

```ts
await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: { redirectTo: window.location.origin },
});
```

`sendMagicLink(email)` calls:

```ts
await supabase.auth.signInWithOtp({
  email: email.trim().toLowerCase(),
  options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
});
```

Map hook rejection to “O acesso ao ROBUR depende de convite.” Do not expose database details.

- [ ] **Step 4: Build the minimal auth and profile UI**

Render the auth screen for `signed-out`, a restrained loading state for session/profile checks, the access message for `denied`, and application children only for `ready`. The profile menu displays name, email, role, sync status, admin action when `role === 'admin'`, and sign-out.

- [ ] **Step 5: Run tests, TypeScript, and build**

Run: `npm test && npm run lint && npm run build`

Expected: zero test failures, no TypeScript errors, and a successful Vite build.

- [ ] **Step 6: Commit**

```bash
git add src/auth src/main.tsx src/index.css
git commit -m "feat: add invite-only ROBUR authentication"
```

### Task 6: Integrate cache-first synchronization with the workout lifecycle

**Files:**
- Create: `src/sync/sync-model.ts`
- Create: `src/sync/sync-model.test.ts`
- Create: `src/sync/useTrainingSync.ts`
- Modify: `src/App.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Produces: `useTrainingSync({ userId, training, setTraining }): { status, enqueueStateChange, retry }`.
- Consumes: repository, queue, mapping, `RoburState`, and Auth profile.

- [ ] **Step 1: Write failing retry-state tests**

```ts
test('keeps failed work locally and retries with bounded backoff', () => {
  assert.equal(nextRetryDelay(0), 1_000);
  assert.equal(nextRetryDelay(3), 8_000);
  assert.equal(nextRetryDelay(10), 30_000);
  assert.equal(syncLabel('offline'), 'Salvo neste aparelho');
});
```

- [ ] **Step 2: Verify the sync-model test fails**

Run: `npx tsx --test src/sync/sync-model.test.ts`

Expected: FAIL because retry and label functions do not exist.

- [ ] **Step 3: Implement hydration and online retry**

On `userId` change: load cache, pull remote, merge, then set status `saved`. On each local mutation: stamp `updatedAt`, persist immediately, enqueue deterministic operations, and flush in order. Listen for `window.online`; cap exponential delay with `Math.min(30_000, 1_000 * 2 ** attempts)`. Cleanup timers and listeners on unmount.

- [ ] **Step 4: Route all workout mutations through synchronization**

Update `updateSet`, `concludeWorkout`, and week changes in `src/App.tsx` so each creates timestamped state, writes cache, and queues corresponding cycle/session/set upserts. Preserve current completion guards exactly.

- [ ] **Step 5: Add the compact status to `ProfileMenu`**

Show `Salvando` while flushing, `Salvo` after acknowledgment, and `Salvo neste aparelho` while offline or after a recoverable failure. Do not show transient success toasts after every set.

- [ ] **Step 6: Run sync and regression suites**

Run: `npm test && npm run lint && npm run build`

Expected: all tests PASS and production build succeeds.

- [ ] **Step 7: Commit**

```bash
git add src/sync/sync-model.ts src/sync/sync-model.test.ts src/sync/useTrainingSync.ts src/App.tsx src/index.css
git commit -m "feat: synchronize workouts without blocking training"
```

### Task 7: Add last-performance recall and conservative progression

**Files:**
- Create: `src/progression.ts`
- Create: `src/progression.test.ts`
- Create: `src/components/LastPerformance.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Produces: `suggestNextLoad(input): LoadSuggestion`, `LastPerformance`, and `onReuse(sets)`.
- Consumes: `getLastPerformance`, exercise muscles/compound metadata, phase prescription, and set update commands.

- [ ] **Step 1: Write failing progression tests**

```ts
test('suggests an increase only at the top of the range outside recovery', () => {
  assert.deepEqual(suggestNextLoad({ phase: 'Domínio', repMax: 10, sets: [{ load: 50, reps: 10 }], increment: 2.5 }), {
    kind: 'increase', load: 52.5, message: 'Se manteve o RIR-alvo, experimente 52,5 kg.',
  });
  assert.equal(suggestNextLoad({ phase: 'Recuperação', repMax: 12, sets: [{ load: 50, reps: 12 }], increment: 2.5 }).kind, 'hold');
});

test('keeps or reduces after performance below the range', () => {
  assert.equal(suggestNextLoad({ phase: 'Força', repMin: 4, repMax: 6, sets: [{ load: 100, reps: 3 }], increment: 5 }).kind, 'review');
});
```

- [ ] **Step 2: Run and verify the missing progression failure**

Run: `npx tsx --test src/progression.test.ts`

Expected: FAIL because `suggestNextLoad` is absent.

- [ ] **Step 3: Implement pure suggestion rules**

Return `increase` only when every completed previous set reached `repMax` and phase is not Recuperação; round to the supplied 2.5 kg or 5 kg increment. Return `hold` inside the range or during Recuperação and `review` below `repMin`. Never mutate input sets.

- [ ] **Step 4: Implement the previous-performance component**

Above the current set table, show the most recent completed date, each previous set as `carga × repetições`, the suggestion copy, and **Usar novamente**. Reuse copies at most the prescribed number of sets, sets `completed: false`, and stamps a new `updatedAt`.

- [ ] **Step 5: Run progression and full verification**

Run: `npm test && npm run lint && npm run build`

Expected: all tests PASS and production build succeeds.

- [ ] **Step 6: Commit**

```bash
git add src/progression.ts src/progression.test.ts src/components/LastPerformance.tsx src/App.tsx src/index.css
git commit -m "feat: recall and suggest previous training loads"
```

### Task 8: Send invitations from a protected admin surface

**Files:**
- Create: `supabase/functions/invite-user/index.ts`
- Create: `src/admin/invite-model.ts`
- Create: `src/admin/invite-model.test.ts`
- Create: `src/admin/AdminPanel.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Produces: Edge Function `invite-user`, `normalizeInviteEmail`, `inviteStatus`, and `AdminPanel`.
- Consumes: authenticated access token, `profiles.role`, `invites`, and production origin.

- [ ] **Step 1: Write failing invitation-model tests**

```ts
test('normalizes an invitation and derives visible status', () => {
  assert.equal(normalizeInviteEmail(' Pessoa@Example.COM '), 'pessoa@example.com');
  assert.equal(inviteStatus({ accepted_at: '2026-09-03T12:00:00Z', expires_at: '2026-09-10T12:00:00Z' }, Date.now()), 'aceito');
  assert.equal(inviteStatus({ accepted_at: null, expires_at: '2020-01-01T00:00:00Z' }, Date.now()), 'expirado');
});
```

- [ ] **Step 2: Verify the model test fails**

Run: `npx tsx --test src/admin/invite-model.test.ts`

Expected: FAIL because invitation helpers do not exist.

- [ ] **Step 3: Implement the protected Edge Function**

The function must accept only `POST { email, redirectTo }`, read the bearer token, resolve the caller with `auth.getUser(token)`, verify `profiles.role === 'admin'` using the service-role client, upsert a seven-day invitation, then call:

```ts
await adminClient.auth.admin.inviteUserByEmail(email, {
  redirectTo,
  data: { invited_by: caller.id },
});
```

Return 401 without a valid session, 403 for a non-admin, 400 for invalid e-mail, and 200 with the invitation summary. Allow CORS only for `http://localhost:3000` and the production URL.

- [ ] **Step 4: Implement admin UI and visibility gate**

Render the panel only when `profile.role === 'admin'`. Submit through `supabase.functions.invoke('invite-user')`, show pending/accepted/expired invitations from the admin-only select policy, and provide resend only for expired or pending records. Do not expose raw function errors.

- [ ] **Step 5: Verify tests and Edge Function type checking**

Run: `npm test && npm run lint && npx supabase functions serve invite-user --no-verify-jwt`

Expected: tests and TypeScript PASS; the local function starts and rejects an unauthenticated request with 401.

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/invite-user/index.ts src/admin src/App.tsx src/index.css
git commit -m "feat: add protected ROBUR invitations"
```

### Task 9: Provision Supabase and configure Auth providers

**Files:**
- Modify: `.env.local` (ignored, never commit)
- Modify: Supabase hosted project settings
- Modify: Vercel environment variables

**Interfaces:**
- Consumes: migration, hook, Edge Function, local public variables, production origin.
- Produces: linked hosted project, first admin account, working Google and magic-link redirects.

- [ ] **Step 1: Create the hosted project in the owner's Supabase account**

Create a project named `robur`, choose the South America region nearest the users, generate a unique database password, and store it only in the owner's password manager. Capture the Project URL and publishable key; never copy the service-role key into the app.

- [ ] **Step 2: Link and apply the reviewed schema**

Run `npx supabase login`, complete the owner's browser authorization, then run:

```bash
robur_project_ref="$(sed -n 's#^VITE_SUPABASE_URL="https://\([^.]*\)\.supabase\.co"$#\1#p' .env.local)"
test -n "$robur_project_ref"
npx supabase link --project-ref "$robur_project_ref"
npx supabase db push
npx supabase functions deploy invite-user
```

- [ ] **Step 3: Activate the Before User Created hook**

In Supabase Dashboard → Authentication → Hooks, select `public.hook_restrict_signup` for **Before User Created**. Confirm that no production link has been shared yet; the first private sign-in is the bootstrap administrator.

- [ ] **Step 4: Configure Google Auth**

In Google Auth Platform, create a Web OAuth client named `ROBUR Web`. Add `http://localhost:3000` and the production origin as Authorized JavaScript origins. Add the exact Supabase callback shown in Dashboard → Authentication → Providers → Google as the authorized redirect URI. Store the Client ID and Client Secret only in Supabase's Google provider settings.

- [ ] **Step 5: Configure redirect URLs and magic link**

Set the Supabase Site URL to the production origin and add `http://localhost:3000/**` to Redirect URLs. Keep the default magic-link template, translated to concise ROBUR copy, and verify that links expire after the configured Auth lifetime.

- [ ] **Step 6: Bootstrap the owner as administrator**

With the project not yet public, sign in once using the owner's Google account. Verify in Table Editor that `profiles.role` is `admin`. Immediately test a different, non-invited email and verify the hook rejects user creation.

- [ ] **Step 7: Configure local and Vercel public variables**

Write `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. In Vercel Project Settings → Environment Variables, add the same two public values to Production, Preview, and Development. Do not add `SUPABASE_SERVICE_ROLE_KEY` to Vercel.

### Task 10: End-to-end validation, operating guide, and production release

**Files:**
- Create: `docs/supabase-operations.md`
- Modify: `README.md` if present; otherwise create `README.md`

**Interfaces:**
- Produces: verified production release and owner operating instructions.

- [ ] **Step 1: Write the operating guide**

Document these exact owner workflows: invite a user; resend or expire an invitation; revoke a profile; restore access; inspect a user's sessions without changing them; rotate the publishable key; redeploy the Edge Function; recognize the three sync states; recover unsynchronized local data.

- [ ] **Step 2: Run the complete automated verification**

Run:

```bash
npm test
npm run lint
npm run build
npx supabase test db
git diff --check
```

Expected: all JavaScript and pgTAP tests PASS, TypeScript reports no errors, Vite builds successfully, and Git reports no whitespace errors.

- [ ] **Step 3: Validate administrator flow locally**

At 390 × 844: sign in as owner; confirm direct return to Hoje; open/close Profile; create an invitation; register a set; confirm `Salvo`; reload and confirm the set remains; verify light and dark modes.

- [ ] **Step 4: Validate invited and uninvited flows**

Use one invited test address to accept the e-mail, sign in, register a set offline, reconnect, and verify one remote row. Use one uninvited address and verify no Auth user/profile is created. Confirm the invited user cannot read the owner's cycle through a direct Supabase query with that user's token.

- [ ] **Step 5: Validate last performance and idempotency**

Complete the same exercise in two sessions, confirm the newer session is shown as **Última vez**, use **Usar novamente**, verify copied sets remain incomplete, and trigger two retries for the same operation. Confirm only one set row exists for the unique key.

- [ ] **Step 6: Commit documentation and final integration changes**

```bash
git add docs/supabase-operations.md README.md
git commit -m "docs: explain ROBUR account operations"
```

- [ ] **Step 7: Push and verify deployment status**

Run:

```bash
git push origin main
git ls-remote --heads origin main
```

Confirm the returned `main` SHA equals local `git rev-parse HEAD`. Then query the GitHub commit status and require Vercel context `state: success` with description `Deployment has completed` before reporting completion.

- [ ] **Step 8: Production smoke test**

Open the production URL in a clean signed-out session. Verify invite-only login, owner return session, Hoje/Semanas/Evolução navigation, a remote set write, offline fallback, MuscleMap, load history, GIF visibility, theme switching, and sign-out. Remove all test records and expire the test invitation after verification.

## Execution Checkpoints

- Checkpoint A after Tasks 1–4: schema and persistence primitives reviewed before UI integration.
- Checkpoint B after Tasks 5–8: local authenticated experience reviewed before hosted configuration.
- Checkpoint C after Task 9: owner and invitation security proven before production push.
- Checkpoint D after Task 10: production status and smoke test recorded in the handoff.

## Authoritative References

- Supabase Before User Created Hook: https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
- Supabase passwordless e-mail: https://supabase.com/docs/guides/auth/auth-email-passwordless
- Supabase Google login: https://supabase.com/docs/guides/auth/social-login/auth-google
- Supabase redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
