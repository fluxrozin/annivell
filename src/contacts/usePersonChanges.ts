import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { MARK_KINDS, unluckyKindOf } from '../domain/people/index.ts';
import { useMarkedPeople } from './MarkedPeopleProvider.tsx';

/** 人物の付け替えと削除。お気に入りなどの印は記念日と保存場所が違うので、記念日の側を保存できてから移す。 */
export function usePersonChanges() {
  const { relinkPerson, removePerson } = useAnniversaries();
  const { marks, setMark, setPersonUnlucky, selfId, setSelfId } = useMarkedPeople();

  const moveMarks = (from: string, to: string | undefined) => {
    for (const kind of MARK_KINDS) {
      // 厄年の印はどちらか片方だけなので、下で移す。
      if (kind === 'unluckyMen' || kind === 'unluckyWomen' || !marks[kind].has(from)) continue;
      if (to !== undefined) setMark(kind, to, true);
      setMark(kind, from, false);
    }
    const unlucky = unluckyKindOf(marks, from);
    if (unlucky) {
      if (to !== undefined) setPersonUnlucky(to, unlucky);
      setPersonUnlucky(from, undefined);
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
