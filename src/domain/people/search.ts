import { searchBy } from '../search.ts';
import type { NamedContact } from './person.ts';

export function searchPeople<T extends NamedContact>(people: readonly T[], query: string): readonly T[] {
  return searchBy(people, query, (p) => [p.name, p.organization, p.phoneticName, p.nickname]);
}
