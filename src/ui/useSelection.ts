import { useCallback, useMemo, useState } from 'react';

import { allSelected, countOutOfSight, toggled, toggledAll } from './selection.ts';
import { closeOpenRow } from './SwipeRow.tsx';

export type Selection = Readonly<{
  /** 一覧が選択の状態か */
  active: boolean;
  selected: ReadonlySet<string>;
  /** 選んだうち、検索や絞り込みで今は見えていない数 */
  outOfSight: number;
  allSelected: boolean;
  start: () => void;
  finish: () => void;
  toggle: (id: string) => void;
  toggleAll: () => void;
}>;

const NOTHING: ReadonlySet<string> = new Set();

/** 一覧の複数選択。existing は選べるものすべて、visible は検索や絞り込みの後に見えているもの。available は、一覧を出せているか。 */
export function useSelection(existing: readonly string[], visible: readonly string[], available: boolean): Selection {
  const [chosen, setChosen] = useState<ReadonlySet<string>>();
  // 途中で連絡先などを読めなくなると「完了」のボタンも消えるので、選択を終える。
  if (!available && chosen) setChosen(undefined);
  // 選んだ後で削除されたり、非表示になったりしたものは数えない。
  const selected = useMemo(() => (chosen ? new Set(existing.filter((id) => chosen.has(id))) : NOTHING), [chosen, existing]);
  const outOfSight = useMemo(() => countOutOfSight(selected, visible), [selected, visible]);
  const start = useCallback(() => {
    closeOpenRow();
    setChosen(NOTHING);
  }, []);
  const finish = useCallback(() => setChosen(undefined), []);
  const toggle = useCallback((id: string) => setChosen((current) => current && toggled(current, id)), []);
  const toggleAll = useCallback(() => setChosen((current) => current && toggledAll(current, visible)), [visible]);
  return { active: chosen !== undefined, selected, outOfSight, allSelected: allSelected(selected, visible), start, finish, toggle, toggleAll };
}
