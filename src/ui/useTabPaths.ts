import { useSegments } from 'expo-router';

/**
 * 今のタブの中で、人物と記念日の画面を開くための経路。
 * どちらの画面も4つのタブに置き、別のタブへ移らずに行き来して、元の画面へ戻れるようにする。
 */
export function useTabPaths() {
  const tab: string | undefined = useSegments()[0];
  const base = tab === 'anniversaries' || tab === 'birthdates' || tab === 'settings' ? `/${tab}` : '';
  const anniversary = tab === 'anniversaries' ? base : `${base}/anniversary`;
  return {
    person: `${base}/person/[id]`,
    anniversary: `${anniversary}/[id]`,
    details: `${anniversary}/details`,
    edit: `${anniversary}/edit`,
    share: `${anniversary}/share`,
    /** 1年ごとの記録の編集 */
    record: `${anniversary}/record`,
    photos: `${anniversary}/photos`,
    personShare: `${base}/person/share`,
    print: `${base}/person/print`,
    timeline: `${base}/person/timeline`,
    personEdit: `${base}/person/edit`,
    /** 記念日の一覧があるタブか */
    hasAnniversaryList: tab === 'anniversaries',
  } as const;
}
