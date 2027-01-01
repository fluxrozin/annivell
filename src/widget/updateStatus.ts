import { useSyncExternalStore } from 'react';

/** ウィジェットの内容を入れ替えられたか。attempt を増やすと、もう一度行う。 */
type Status = Readonly<{ failed: boolean; attempt: number }>;

let status: Status = { failed: false, attempt: 0 };
const listeners = new Set<() => void>();

function change(next: Partial<Status>): void {
  status = { ...status, ...next };
  for (const listener of listeners) listener();
}

export function reportWidgetUpdate(failed: boolean): void {
  if (failed !== status.failed) change({ failed });
}

export const retryWidgetUpdate = (): void => change({ attempt: status.attempt + 1 });

export const useWidgetUpdateStatus = (): Status => useSyncExternalStore(
  (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  () => status,
);
