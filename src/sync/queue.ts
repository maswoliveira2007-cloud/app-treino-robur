import type { SyncOperation } from './types.ts';

export function enqueue(queue: SyncOperation[], next: SyncOperation): SyncOperation[] {
  const existing = queue.find(item => item.key === next.key);
  if (existing && existing.updatedAt > next.updatedAt) return queue;
  return [...queue.filter(item => item.key !== next.key), next];
}

export function acknowledge(queue: SyncOperation[], key: string): SyncOperation[] {
  return queue.filter(item => item.key !== key);
}

export function markAttempt(queue: SyncOperation[], key: string): SyncOperation[] {
  return queue.map(item => item.key === key ? { ...item, attempts: item.attempts + 1 } : item);
}
