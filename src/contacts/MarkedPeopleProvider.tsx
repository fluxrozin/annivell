import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import type { UnluckyKind } from '../domain/insights/index.ts';
import { forEachMark, MARK_KINDS, UNLUCKY_MARKS, type MarkedPeople, type MarkKind, type Person } from '../domain/people/index.ts';
import { usePeople } from './PeopleProvider.tsx';
import { useStoredPeople, type StoredPeople } from './storedPeople.ts';

type Value = Readonly<{
  marks: Readonly<Record<MarkKind, ReadonlySet<string>>>;
  /** 読めていない印。hidden や muted を読めていない間は、通知やウィジェットに人物を出してはならない */
  unreadMarks: Readonly<Record<MarkKind, boolean>>;
  /** 印を付けるか外す。保存できなければ false を返す。厄年の印は setPersonUnlucky で付ける */
  setMark: (kind: MarkKind, ids: string | readonly string[], on: boolean) => boolean;
  /** 厄年を男性と女性のどちらの年齢で数えるかを選ぶ。undefined なら出さない */
  setPersonUnlucky: (ids: string | readonly string[], kind: UnluckyKind | undefined) => void;
  /** 自分として選んだ人の ID。空文字なら選んでいない */
  selfId: string;
  setSelfId: (id: string) => void;
  /** バックアップの内容に入れ替える。保存できなければ例外を投げる */
  replaceMarkedPeople: (people: MarkedPeople) => void;
}>;

const NOBODY_ID = '';
const MarkedPeopleContext = createContext<Value | undefined>(undefined);

/** 人に付けた印。連絡先は書き換えず、この iPhone の中だけに保存する。 */
export function MarkedPeopleProvider({ children }: { children: ReactNode }) {
  const stored: Readonly<Record<MarkKind, StoredPeople>> = {
    favorite: useStoredPeople('favorite'),
    hidden: useStoredPeople('hidden'),
    muted: useStoredPeople('muted'),
    growth: useStoredPeople('growth'),
    unluckyMen: useStoredPeople('unluckyMen'),
    unluckyWomen: useStoredPeople('unluckyWomen'),
  };
  const self = useStoredPeople('self'); // 1人まで
  const selfId = [...self.people][0] ?? NOBODY_ID;

  // 依存は種類の数だけ並ぶので、数も順番も変わらない。stored をそのまま依存にすると、毎回作り直しになる。
  /* oxlint-disable react/exhaustive-deps, react/use-memo */
  const marks = useMemo(() => forEachMark((kind) => stored[kind].people), MARK_KINDS.map((kind) => stored[kind].people));
  const unreadMarks = useMemo(() => forEachMark((kind) => stored[kind].unread), MARK_KINDS.map((kind) => stored[kind].unread));
  const setMark = useCallback<Value['setMark']>((kind, ids, on) => stored[kind].mark(ids, on), MARK_KINDS.map((kind) => stored[kind].mark));
  const replaceMarks = useCallback((people: MarkedPeople) => {
    for (const kind of MARK_KINDS) stored[kind].replace(people[kind]);
  }, MARK_KINDS.map((kind) => stored[kind].replace));
  /* oxlint-enable react/exhaustive-deps, react/use-memo */

  const setPersonUnlucky = useCallback<Value['setPersonUnlucky']>((ids, kind) => {
    setMark(UNLUCKY_MARKS.men, ids, kind === 'men');
    setMark(UNLUCKY_MARKS.women, ids, kind === 'women');
  }, [setMark]);
  const { mark: markSelf, replace: replaceSelf } = self;
  const setSelfId = useCallback((id: string) => {
    if (selfId !== NOBODY_ID) markSelf(selfId, false);
    if (id !== NOBODY_ID) markSelf(id, true);
  }, [selfId, markSelf]);
  const replaceMarkedPeople = useCallback((people: MarkedPeople) => {
    replaceMarks(people);
    replaceSelf(people.self === NOBODY_ID ? [] : [people.self]);
  }, [replaceMarks, replaceSelf]);

  const value = useMemo(
    () => ({ marks, unreadMarks, setMark, setPersonUnlucky, selfId, setSelfId, replaceMarkedPeople }),
    [marks, unreadMarks, setMark, setPersonUnlucky, selfId, setSelfId, replaceMarkedPeople],
  );
  return <MarkedPeopleContext value={value}>{children}</MarkedPeopleContext>;
}

export function useMarkedPeople(): Value {
  const value = useContext(MarkedPeopleContext);
  if (!value) throw new Error('MarkedPeopleProvider is missing');
  return value;
}

/** 誕生日のある人を、一覧に出す人と非表示の人に分ける。 */
export function useListedPeople(): Readonly<{ listed: readonly Person[]; hidden: readonly Person[] }> {
  const { people } = usePeople();
  const { hidden } = useMarkedPeople().marks;
  return useMemo(() => ({
    listed: people.filter((p) => !hidden.has(p.id)),
    hidden: people.filter((p) => hidden.has(p.id)),
  }), [people, hidden]);
}
