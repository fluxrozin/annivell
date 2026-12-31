import type { Directory } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Anniversary, AnniversaryContent, RecordOwner, YearRecord } from '../domain/anniversaries/index.ts';
import type { LocalPersonContent } from '../domain/people/index.ts';
import { adoptPhotos, deleteUnusedPhotos } from './photos.ts';
import { createRepository, type AnniversaryRepository, type Loaded, type Stored } from './repository.ts';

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
  restore: (content: Stored, photos: Directory | undefined, replaceAll: boolean) => boolean;
  /** 連絡先にない人を保存する */
  savePerson: (content: LocalPersonContent, id?: string) => boolean;
  removePerson: (id: string) => boolean;
  relinkPerson: (from: string, to: string) => boolean;
  saveRecord: (record: YearRecord, previousYear?: number) => boolean;
  removeRecord: (owner: RecordOwner, year: number) => boolean;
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

/** 記念日、写真、記録、連絡先にない人は、この iPhone の中だけに保存する。 */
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
    saveAll: (events) => change((repository) => repository.restore({ events, people: [], records: [] }, false)),
    remove: (ids) => change((repository) => repository.remove(ids)),
    restore: (content, photos, replaceAll) => change((repository) => {
      if (photos) adoptPhotos(photos, [...content.events, ...content.records].map(({ photo }) => photo));
      repository.restore(content, replaceAll);
    }),
    savePerson: (content, id) => change((repository) => repository.savePerson(content, id)),
    removePerson: (id) => change((repository) => repository.removePerson(id)),
    relinkPerson: (from, to) => change((repository) => repository.relinkPerson(from, to)),
    saveRecord: (record, previousYear) => change((repository) => repository.saveRecord(record, previousYear)),
    removeRecord: (owner, year) => change((repository) => repository.removeRecord(owner, year)),
  }), [anniversaries, change]);
  return <AnniversariesContext value={value}>{children}</AnniversariesContext>;
}

export function useAnniversaries(): Value {
  const value = useContext(AnniversariesContext);
  if (!value) throw new Error('AnniversariesProvider is missing');
  return value;
}
