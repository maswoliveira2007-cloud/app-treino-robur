import type { SyncOperation } from './types.ts';

export function enqueue(queue: SyncOperation[], next: SyncOperation): SyncOperation[] {
  const existing = queue.find(item => item.key === next.key);
  if (existing && existing.updatedAt > next.updatedAt) return queue;
  return [...queue.filter(item => item.key !== next.key), next];
}

function samePayload(first: Record<string, unknown>, second: Record<string, unknown>): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

export function acknowledge(queue: SyncOperation[], sent: SyncOperation): SyncOperation[] {
  return queue.filter(item => !(
    item.key === sent.key
    && item.kind === sent.kind
    && item.updatedAt === sent.updatedAt
    && samePayload(item.payload, sent.payload)
  ));
}

export function markAttempt(queue: SyncOperation[], key: string): SyncOperation[] {
  return queue.map(item => item.key === key ? { ...item, attempts: item.attempts + 1 } : item);
}
