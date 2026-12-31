import { useCallback, useMemo, useState } from 'react';

import { allSelected, toggled, toggledAll } from './selection.ts';
import { closeOpenRow } from './SwipeRow.tsx';

export type Selection = Readonly<{
  /** 一覧が選択の状態か */
  active: boolean;
  selected: ReadonlySet<string>;
  allSelected: boolean;
  start: () => void;
  finish: () => void;
  toggle: (id: string) => void;
  toggleAll: () => void;
}>;

const NOTHING: ReadonlySet<string> = new Set();

/** 一覧の複数選択。existing は選べるものすべて、visible は検索や絞り込みの後に見えているもの。 */
export function useSelection(existing: readonly string[], visible: readonly string[]): Selection {
  const [chosen, setChosen] = useState<ReadonlySet<string>>();
  // 選んだ後で削除されたり、非表示になったりしたものは数えない。
  const selected = useMemo(() => (chosen ? new Set(existing.filter((id) => chosen.has(id))) : NOTHING), [chosen, existing]);
  const start = useCallback(() => {
    closeOpenRow();
    setChosen(NOTHING);
  }, []);
  const finish = useCallback(() => setChosen(undefined), []);
  const toggle = useCallback((id: string) => setChosen((current) => current && toggled(current, id)), []);
  const toggleAll = useCallback(() => setChosen((current) => current && toggledAll(current, visible)), [visible]);
  return { active: chosen !== undefined, selected, allSelected: allSelected(selected, visible), start, finish, toggle, toggleAll };
}
