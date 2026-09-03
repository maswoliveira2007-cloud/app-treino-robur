import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { supabase } from '../config/supabase.ts';
import { createInitialState, loadTrainingState, saveTrainingState, type RoburState } from '../storage.ts';
import { stateToRows, rowsToState } from './mapping.ts';
import { acknowledge, enqueue, markAttempt } from './queue.ts';
import { createTrainingRepository } from './repository.ts';
import { nextRetryDelay, type SyncStatus } from './sync-model.ts';
import type { SyncOperation } from './types.ts';

function operationsFor(userId: string, state: RoburState): SyncOperation[] {
  const rows = stateToRows(userId, state);
  const cycle: SyncOperation = {
    key: `cycle:${userId}:1`, kind: 'cycle', payload: rows.cycle as unknown as Record<string, unknown>,
    updatedAt: state.updatedAt, attempts: 0,
  };
  const sessions = rows.sessions.map(row => ({
    key: `session:${userId}:${row.week}:${row.workout_id}`, kind: 'session' as const,
    payload: row as unknown as Record<string, unknown>, updatedAt: row.updated_at, attempts: 0,
  }));
  const sets = rows.sets.map(row => ({
    key: `set:${row.session_id}:${row.exercise_id}:${row.set_number}`, kind: 'set' as const,
    payload: row as unknown as Record<string, unknown>, updatedAt: row.updated_at, attempts: 0,
  }));
  return [cycle, ...sessions, ...sets];
}

export function useTrainingSync({
  userId, training, setTraining,
}: { userId: string; training: RoburState; setTraining: Dispatch<SetStateAction<RoburState>> }) {
  const repository = useMemo(() => supabase ? createTrainingRepository(supabase) : null, []);
  const [status, setStatus] = useState<SyncStatus>(navigator.onLine ? 'saved' : 'offline');
  const stateRef = useRef(training);
  const flushingRef = useRef(false);
  const retryRef = useRef<number | null>(null);
  stateRef.current = training;

  const replaceState = useCallback((next: RoburState) => {
    stateRef.current = next;
    saveTrainingState(next);
    setTraining(next);
  }, [setTraining]);

  const flush = useCallback(async () => {
    if (flushingRef.current) return;
    if (!repository || !navigator.onLine) { setStatus('offline'); return; }
    flushingRef.current = true;
    try {
      while (stateRef.current.pending.length) {
        setStatus('saving');
        const operation = stateRef.current.pending[0];
        try {
          await repository.pushOperation(operation);
          replaceState({ ...stateRef.current, pending: acknowledge(stateRef.current.pending, operation.key) });
        } catch {
          const pending = markAttempt(stateRef.current.pending, operation.key);
          replaceState({ ...stateRef.current, pending });
          setStatus('offline');
          if (retryRef.current) window.clearTimeout(retryRef.current);
          retryRef.current = window.setTimeout(() => void flush(), nextRetryDelay(pending[0]?.attempts ?? 0));
          return;
        }
      }
      setStatus('saved');
    } finally { flushingRef.current = false; }
  }, [replaceState, repository]);

  useEffect(() => {
    let cancelled = false;
    let local = loadTrainingState();
    if (local.migrationOwner && local.migrationOwner !== userId) local = createInitialState();
    local = { ...local, migrationOwner: userId };
    replaceState(local);
    if (!repository || !navigator.onLine) { setStatus('offline'); return () => { cancelled = true; }; }
    void repository.pullTraining(userId).then(snapshot => {
      if (cancelled) return;
      const merged = rowsToState(snapshot, stateRef.current);
      replaceState({ ...merged, migrationOwner: userId });
      setStatus(merged.pending.length ? 'saving' : 'saved');
      void flush();
    }).catch(() => { if (!cancelled) setStatus('offline'); });
    return () => { cancelled = true; };
  }, [flush, replaceState, repository, userId]);

  useEffect(() => {
    if (training.pending.length) void flush();
  }, [flush, training.pending.length]);

  useEffect(() => {
    const online = () => void flush();
    const offline = () => setStatus('offline');
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      if (retryRef.current) window.clearTimeout(retryRef.current);
    };
  }, [flush]);

  const enqueueStateChange = useCallback((updater: (previous: RoburState) => RoburState) => {
    const changed = updater(stateRef.current);
    let pending = changed.pending;
    for (const operation of operationsFor(userId, changed)) pending = enqueue(pending, operation);
    replaceState({ ...changed, pending });
  }, [replaceState, userId]);

  return { status, enqueueStateChange, retry: flush };
}
