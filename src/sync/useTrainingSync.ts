import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { supabase } from '../config/supabase.ts';
import { createInitialState, loadTrainingState, saveTrainingState, type RoburState } from '../storage.ts';
import { hydrateTrainingState, stateToOperations } from './hydration.ts';
import { acknowledge, enqueue, markAttempt } from './queue.ts';
import { createTrainingRepository } from './repository.ts';
import { nextRetryDelay, type SyncStatus } from './sync-model.ts';

export function useTrainingSync({
  userId, training, setTraining,
}: { userId: string; training: RoburState; setTraining: Dispatch<SetStateAction<RoburState>> }) {
  const repository = useMemo(() => supabase ? createTrainingRepository(supabase) : null, []);
  const [status, setStatus] = useState<SyncStatus>(navigator.onLine ? 'saved' : 'offline');
  const stateRef = useRef(training);
  const flushingRef = useRef(false);
  const reconcilingRef = useRef(false);
  const initiallyReconciledRef = useRef(false);
  const reconcileRef = useRef<() => Promise<void>>(async () => undefined);
  const pullAttemptsRef = useRef(0);
  const retryRef = useRef<number | null>(null);
  stateRef.current = training;

  const replaceState = useCallback((next: RoburState) => {
    stateRef.current = next;
    saveTrainingState(next, userId);
    setTraining(next);
  }, [setTraining, userId]);

  const flush = useCallback(async () => {
    if (flushingRef.current) return;
    if (!initiallyReconciledRef.current || reconcilingRef.current) return;
    if (!repository || !navigator.onLine) { setStatus('offline'); return; }
    flushingRef.current = true;
    try {
      while (stateRef.current.pending.length) {
        setStatus('saving');
        const operation = stateRef.current.pending[0];
        try {
          await repository.pushOperation(operation);
          replaceState({ ...stateRef.current, pending: acknowledge(stateRef.current.pending, operation) });
        } catch {
          const pending = markAttempt(stateRef.current.pending, operation.key);
          replaceState({ ...stateRef.current, pending });
          setStatus('offline');
          if (retryRef.current) window.clearTimeout(retryRef.current);
          retryRef.current = window.setTimeout(
            () => void reconcileRef.current(),
            nextRetryDelay(pending[0]?.attempts ?? 0),
          );
          return;
        }
      }
      setStatus('saved');
    } finally { flushingRef.current = false; }
  }, [replaceState, repository]);

  const reconcile = useCallback(async () => {
    if (reconcilingRef.current) return;
    if (!repository || !navigator.onLine) { setStatus('offline'); return; }
    reconcilingRef.current = true;
    try {
      setStatus('saving');
      const snapshot = await repository.pullTraining(userId);
      const merged = hydrateTrainingState(userId, snapshot, stateRef.current);
      replaceState(merged);
      pullAttemptsRef.current = 0;
      initiallyReconciledRef.current = true;
      reconcilingRef.current = false;
      await flush();
    } catch {
      pullAttemptsRef.current += 1;
      setStatus('offline');
      if (retryRef.current) window.clearTimeout(retryRef.current);
      retryRef.current = window.setTimeout(
        () => void reconcileRef.current(),
        nextRetryDelay(pullAttemptsRef.current),
      );
    } finally {
      reconcilingRef.current = false;
    }
  }, [flush, replaceState, repository, userId]);
  reconcileRef.current = reconcile;

  useEffect(() => {
    let local = loadTrainingState(userId);
    if (local.migrationOwner && local.migrationOwner !== userId) local = createInitialState();
    replaceState(local);
    void reconcile();
  }, [reconcile, replaceState, userId]);

  useEffect(() => {
    if (training.pending.length) void flush();
  }, [flush, training.pending.length]);

  useEffect(() => {
    const online = () => void reconcile();
    const offline = () => setStatus('offline');
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      if (retryRef.current) window.clearTimeout(retryRef.current);
    };
  }, [reconcile]);

  const enqueueStateChange = useCallback((updater: (previous: RoburState) => RoburState) => {
    const changed = updater(stateRef.current);
    let pending = changed.pending;
    for (const operation of stateToOperations(userId, changed)) pending = enqueue(pending, operation);
    replaceState({ ...changed, pending });
  }, [replaceState, userId]);

  return { status, enqueueStateChange, retry: reconcile };
}
