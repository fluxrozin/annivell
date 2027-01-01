import { openDatabaseSync } from 'expo-sqlite';

import { createRepository, type AnniversaryRepository } from './repository.ts';

/** 記念日などの保存場所を開く。開けなければ例外を投げる。 */
export function openRepository(): AnniversaryRepository {
  const db = openDatabaseSync('hitokoyomi.db');
  return createRepository({
    exec: (sql) => db.execSync(sql),
    run: (sql, params) => void db.runSync(sql, params),
    all: (sql) => db.getAllSync<Record<string, unknown>>(sql),
  });
}
