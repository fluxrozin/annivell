import type { MarkedPeople } from './format.ts';

/** バックアップの印のうち、ids の人に付いているもの。「自分」は、今の指定を変えないよう含めない。 */
export function marksOf(people: MarkedPeople, ids: readonly string[]): Omit<MarkedPeople, 'self'> {
  const wanted = new Set(ids);
  const only = (marked: readonly string[]) => marked.filter((id) => wanted.has(id));
  return {
    favorite: only(people.favorite), hidden: only(people.hidden), muted: only(people.muted),
    growth: only(people.growth), unluckyMen: only(people.unluckyMen), unluckyWomen: only(people.unluckyWomen),
  };
}
