export type SyncStatus = 'saving' | 'saved' | 'offline';

export function nextRetryDelay(attempts: number): number {
  return Math.min(30_000, 1_000 * 2 ** Math.max(0, attempts));
}

export function syncLabel(status: SyncStatus): string {
  return status === 'saving' ? 'Salvando' : status === 'saved' ? 'Salvo' : 'Salvo neste aparelho';
}
