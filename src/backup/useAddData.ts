import type { Directory } from 'expo-file-system';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import type { Stored } from '../anniversaries/repository.ts';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import type { MarkedPeople } from './format.ts';
import { marksOf } from './marks.ts';

/** バックアップから content だけを足す関数を返す。足す人の印も戻す。足せなければ false。 */
export function useAddData(): (content: Stored, marked: MarkedPeople, photos: Directory) => boolean {
  const { restore } = useAnniversaries();
  const { setPersonFavorite, setPersonHidden, setPersonGrowth, setPersonUnlucky } = useMarkedPeople();
  const { setPersonMuted } = useNotifications();
  return (content, marked, photos) => {
    const { favorite, hidden, muted, growth, unluckyMen, unluckyWomen } = marksOf(marked, content.people.map(({ id }) => id));
    // 非表示や通知オフの人が通知やウィジェットに出ないよう、人を足す前に付ける。付けられなければ足さない。
    // この後で足せなくても、いない人の印は何にも影響せず、やり直すときにそのまま使える。
    const kept = (hidden.length === 0 || setPersonHidden(hidden, true)) && (muted.length === 0 || setPersonMuted(muted, true));
    if (!kept || !restore(content, photos, false)) return false;
    if (favorite.length > 0) setPersonFavorite(favorite, true);
    if (growth.length > 0) setPersonGrowth(growth, true);
    if (unluckyMen.length > 0) setPersonUnlucky(unluckyMen, 'men');
    if (unluckyWomen.length > 0) setPersonUnlucky(unluckyWomen, 'women');
    return true;
  };
}
