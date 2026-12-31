import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { movePreparedKey } from '../domain/notifications/index.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { useMarkedPeople } from './MarkedPeopleProvider.tsx';

/** 人物の付け替えと削除。お気に入りなどの印は記念日と保存場所が違うので、記念日の側を保存できてから移す。 */
export function usePersonChanges() {
  const { relinkPerson, removePerson } = useAnniversaries();
  const { favoritePeople, setPersonFavorite, hiddenPeople, setPersonHidden, selfId, setSelfId, growthPeople, setPersonGrowth, unluckyPeople, setPersonUnlucky } = useMarkedPeople();
  const { mutedPeople, setPersonMuted, preparedMilestones, setMilestonePrepared } = useNotifications();

  const moveMarks = (from: string, to: string | undefined) => {
    const marks = [[favoritePeople, setPersonFavorite], [hiddenPeople, setPersonHidden], [mutedPeople, setPersonMuted], [growthPeople, setPersonGrowth]] as const;
    for (const [marked, mark] of marks) {
      if (!marked.has(from)) continue;
      if (to !== undefined) mark(to, true);
      mark(from, false);
    }
    const unlucky = (['men', 'women'] as const).find((kind) => unluckyPeople[kind].has(from));
    if (unlucky) {
      if (to !== undefined) setPersonUnlucky(to, unlucky);
      setPersonUnlucky(from, undefined);
    }
    const moved = [...preparedMilestones].flatMap((key) => {
      const next = movePreparedKey(key, from, to ?? '');
      return next === undefined ? [] : [{ key, next }];
    });
    if (moved.length > 0) {
      if (to !== undefined) setMilestonePrepared(moved.map(({ next }) => next), true);
      setMilestonePrepared(moved.map(({ key }) => key), false);
    }
    if (selfId === from) setSelfId(to ?? '');
  };

  return {
    /** from の記念日、記録、印をすべて to に移す。保存できなければ false で、何も変えない */
    relink: (from: string, to: string): boolean => {
      if (from === to) return true;
      if (!relinkPerson(from, to)) return false;
      moveMarks(from, to);
      return true;
    },
    /** アプリで追加した人を消す */
    remove: (id: string): boolean => {
      if (!removePerson(id)) return false;
      moveMarks(id, undefined);
      return true;
    },
  };
}
