import type { Directory } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Anniversary, AnniversaryContent } from '../domain/anniversaries/index.ts';
import { adoptPhotos, deleteUnusedPhotos } from './photos.ts';
import { createRepository, type AnniversaryRepository, type Loaded } from './repository.ts';

type State = Readonly<{ status: 'error' }> | (Readonly<{ status: 'ready'; repository: AnniversaryRepository }> & Loaded);

type Value = Readonly<{
  anniversaries: State;
  retry: () => void;
  /** 保存・削除できなければ false。一覧は元のまま残る。 */
  save: (content: AnniversaryContent, id?: string) => boolean;
  /** まとめて書き換える。1件でも保存できなければ、すべて元のまま */
  saveAll: (events: readonly Anniversary[]) => boolean;
  remove: (ids: string | readonly string[]) => boolean;
  /** まとめて書き込む。photos は、バックアップから取り出した写真のあるフォルダー */
  restore: (events: readonly Anniversary[], photos: Directory | undefined, replaceAll: boolean) => boolean;
}>;

const AnniversariesContext = createContext<Value | undefined>(undefined);

function open(): State {
  try {
    const db = openDatabaseSync('annivell.db');
    const repository = createRepository({
      exec: (sql) => db.execSync(sql),
      run: (sql, params) => void db.runSync(sql, params),
      all: (sql) => db.getAllSync<Record<string, unknown>>(sql),
    });
    const state = { status: 'ready', repository, ...repository.load() } as const;
    deleteUnusedPhotos(repository.photos());
    return state;
  } catch {
    return { status: 'error' };
  }
}

/** 記念日と写真は、この iPhone の中だけに保存する。 */
export function AnniversariesProvider({ children }: { children: ReactNode }) {
  const [anniversaries, setAnniversaries] = useState(open);

  const change = useCallback((action: (repository: AnniversaryRepository) => void): boolean => {
    if (anniversaries.status !== 'ready') return false;
    const { repository } = anniversaries;
    try {
      action(repository);
      setAnniversaries({ status: 'ready', repository, ...repository.load() });
      deleteUnusedPhotos(repository.photos());
      return true;
    } catch {
      return false;
    }
  }, [anniversaries]);

  const value = useMemo((): Value => ({
    anniversaries,
    retry: () => setAnniversaries(open()),
    save: (content, id) => change((repository) => repository.save(content, id)),
    saveAll: (events) => change((repository) => repository.restore(events, false)),
    remove: (ids) => change((repository) => repository.remove(ids)),
    restore: (events, photos, replaceAll) => change((repository) => {
      if (photos) adoptPhotos(photos, events.map((e) => e.photo));
      repository.restore(events, replaceAll);
    }),
  }), [anniversaries, change]);
  return <AnniversariesContext value={value}>{children}</AnniversariesContext>;
}

export function useAnniversaries(): Value {
  const value = useContext(AnniversariesContext);
  if (!value) throw new Error('AnniversariesProvider is missing');
  return value;
}
