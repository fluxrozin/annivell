import type { Directory } from 'expo-file-system';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { NOBODY_MARKED } from '../domain/people/index.ts';
import { parseSettings } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import type { Backup } from './format.ts';

/** done: すべて入れ替えた、failed: 記念日を書けず何も変えていない、partial: 記念日だけを入れ替えた */
export type ReplaceResult = 'done' | 'failed' | 'partial';
type Content = Omit<Backup, 'createdAt' | 'selection'>;

export const EMPTY_CONTENT: Content = {
  anniversaries: [], localPeople: [], records: [], settings: parseSettings(null), people: NOBODY_MARKED,
};

/** アプリ内のデータを、すべて入れ替える関数を返す。photos は、新しい写真のあるフォルダー。 */
export function useReplaceData(): (content: Content, photos?: Directory) => ReplaceResult {
  const { restore } = useAnniversaries();
  const { replaceMarkedPeople } = useMarkedPeople();
  const { replace: replaceSettings } = useSettings();
  return ({ anniversaries, localPeople, records, settings, people }, photos) => {
    if (!restore({ events: anniversaries, people: localPeople, records }, photos, true)) return 'failed';
    // 設定は記念日と保存場所が違い、まとめて元に戻せない。記念日を入れ替えてから書き、失敗したら知らせる。
    try {
      replaceMarkedPeople(people);
      replaceSettings(settings);
      return 'done';
    } catch {
      return 'partial';
    }
  };
}
