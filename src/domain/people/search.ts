import { searchBy } from '../search.ts';
import type { Person } from './person.ts';

export function searchPeople(people: readonly Person[], query: string): readonly Person[] {
  return searchBy(people, query, (p) => [p.name, p.organization, p.phoneticName, p.nickname]);
}
