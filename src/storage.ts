import type { SetEntry, WorkoutId } from './domain.ts';
import type { SyncOperation } from './sync/types.ts';

export interface ExerciseLog { sets: SetEntry[]; completedAt?: string }
export interface WorkoutLog {
  id: string;
  exercises: Record<string, ExerciseLog>;
  completedAt?: string;
  updatedAt: string;
}
export interface RoburState {
  version: 3;
  cycleId: string;
  currentWeek: number;
  workouts: Record<string, WorkoutLog>;
  pending: SyncOperation[];
  createdAt: string;
  updatedAt: string;
  migrationOwner?: string;
}
interface LegacyState {
  version: 2;
  currentWeek: number;
  workouts: Record<string, { exercises: Record<string, ExerciseLog>; completedAt?: string }>;
}
interface StoredStateShape {
  version?: number;
  cycleId?: string;
  currentWeek?: number;
  workouts?: LegacyState['workouts'] | RoburState['workouts'];
  pending?: SyncOperation[];
  createdAt?: string;
  updatedAt?: string;
  migrationOwner?: string;
}

export type IdFactory = () => string;
export const STORAGE_KEY = 'robur:v3:training';
export const LEGACY_STORAGE_KEY = 'robur:v2:training';
export const THEME_KEY = 'robur:theme';

export function storageKeyForUser(userId: string): string {
  return `${STORAGE_KEY}:${userId}`;
}

function scopedTrainingKeys(storage: Storage): string[] {
  const prefix = `${STORAGE_KEY}:`;
  return Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => Boolean(key?.startsWith(prefix)));
}

const defaultIdFactory: IdFactory = () => globalThis.crypto.randomUUID();
const isoNow = () => new Date().toISOString();

export function createInitialState(now = isoNow(), idFactory: IdFactory = defaultIdFactory): RoburState {
  return { version: 3, cycleId: idFactory(), currentWeek: 1, workouts: {}, pending: [], createdAt: now, updatedAt: now };
}

function normalizeSets(sets: SetEntry[], now: string, idFactory: IdFactory): SetEntry[] {
  return sets.map(set => ({ ...set, id: set.id ?? idFactory(), updatedAt: set.updatedAt ?? now }));
}

function normalizeWorkouts(
  workouts: LegacyState['workouts'] | RoburState['workouts'], now: string, idFactory: IdFactory,
): Record<string, WorkoutLog> {
  return Object.fromEntries(Object.entries(workouts).map(([key, workout]) => {
    const updatedAt = 'updatedAt' in workout && typeof workout.updatedAt === 'string' ? workout.updatedAt : workout.completedAt ?? now;
    return [key, {
      ...workout,
      id: 'id' in workout && typeof workout.id === 'string' ? workout.id : idFactory(),
      updatedAt,
      exercises: Object.fromEntries(Object.entries(workout.exercises).map(([exerciseId, log]) => [
        exerciseId, { ...log, sets: normalizeSets(log.sets, updatedAt, idFactory) },
      ])),
    }];
  }));
}

export function parseStoredState(raw: string | null, now = isoNow(), idFactory: IdFactory = defaultIdFactory): RoburState {
  if (!raw) return createInitialState(now, idFactory);
  try {
    const value = JSON.parse(raw) as StoredStateShape;
    if ((value.version !== 2 && value.version !== 3) || typeof value.currentWeek !== 'number' || !value.workouts) {
      return createInitialState(now, idFactory);
    }
    const isV3 = value.version === 3;
    return {
      version: 3,
      cycleId: isV3 && typeof value.cycleId === 'string' ? value.cycleId : idFactory(),
      currentWeek: Math.min(12, Math.max(1, value.currentWeek)),
      workouts: normalizeWorkouts(value.workouts, now, idFactory),
      pending: isV3 && Array.isArray(value.pending) ? value.pending : [],
      createdAt: isV3 && typeof value.createdAt === 'string' ? value.createdAt : now,
      updatedAt: isV3 && typeof value.updatedAt === 'string' ? value.updatedAt : now,
      ...(isV3 && typeof value.migrationOwner === 'string' ? { migrationOwner: value.migrationOwner } : {}),
    };
  } catch { return createInitialState(now, idFactory); }
}

export function workoutKey(week: number, workoutId: WorkoutId): string { return `${week}-${workoutId}`; }
export function loadTrainingState(userId?: string): RoburState {
  if (typeof localStorage === 'undefined') return createInitialState();
  if (!userId) {
    const localRaw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (localRaw) return parseStoredState(localRaw);

    const candidates = scopedTrainingKeys(localStorage);
    if (candidates.length !== 1) return createInitialState();
    const migrated = parseStoredState(localStorage.getItem(candidates[0]));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* O estado segue utilizável nesta sessão. */ }
    return migrated;
  }

  const scoped = localStorage.getItem(storageKeyForUser(userId));
  if (scoped) return parseStoredState(scoped);

  const legacyKey = localStorage.getItem(STORAGE_KEY) ? STORAGE_KEY : LEGACY_STORAGE_KEY;
  const legacyRaw = localStorage.getItem(legacyKey);
  if (!legacyRaw) return createInitialState();
  const legacy = parseStoredState(legacyRaw);
  if (legacy.migrationOwner && legacy.migrationOwner !== userId) return createInitialState();

  const migrated = { ...legacy };
  try {
    localStorage.setItem(storageKeyForUser(userId), JSON.stringify(migrated));
    localStorage.removeItem(legacyKey);
  } catch { /* Mantém a cópia antiga se a migração local falhar. */ }
  return migrated;
}
export function saveTrainingState(state: RoburState, userId?: string): boolean {
  try {
    localStorage.setItem(userId ? storageKeyForUser(userId) : STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch { return false; }
}
