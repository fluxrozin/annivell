import { useEffect, useRef, useState } from 'react';

import type { Progress } from '../../backup/files.ts';

type Busy = Readonly<{ task: 'create' | 'open'; done: number; total: number }>;

export type BackupTask = Readonly<{
  /** 動いている処理。作るのと開くのは、どちらか1つずつ */
  busy: Busy | undefined;
  /** 「3 / 10」。数がわかるまでは空文字 */
  progress: string;
  run: <T>(task: Busy['task'], action: (onProgress: Progress) => Promise<T>) => Promise<T>;
  /** 画面を閉じていないか。処理を待った後に確かめる */
  isShown: () => boolean;
}>;

/** バックアップを作る処理と開く処理の、進み具合。 */
export function useBackupTask(): BackupTask {
  const [busy, setBusy] = useState<Busy>();
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => { shown.current = false; };
  }, []);
  const run = async <T>(task: Busy['task'], action: (onProgress: Progress) => Promise<T>): Promise<T> => {
    setBusy({ task, done: 0, total: 0 });
    try {
      return await action((done, total) => { if (shown.current) setBusy({ task, done, total }); });
    } finally {
      if (shown.current) setBusy(undefined);
    }
  };
  const progress = busy && busy.total > 0 ? `${busy.done} / ${busy.total}` : '';
  return { busy, progress, run, isShown: () => shown.current };
}
