import type { Person } from '../domain/people/index.ts';
import type { Strings } from '../i18n/strings.ts';

export function personName(person: Person, s: Strings): string {
  return person.name ?? person.organization ?? s.noName;
}

export function daysUntilText(days: number, s: Strings): string {
  return days === 0 ? s.today : days === 1 ? s.tomorrow : s.inDays(days);
}
