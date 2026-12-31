import type { TimelineItem } from '../domain/insights/index.ts';
import type { Strings } from '../i18n/strings.ts';
import { occurrencesText } from './anniversaryText.ts';

/** 時系列の1行の題名 */
export function timelineTitle(item: TimelineItem, s: Strings): string {
  switch (item.kind) {
    case 'born': return s.born;
    case 'birthday': return s.nextBirthday;
    case 'days': return s.daysFromBirth(item.days);
    case 'longevity': return item.name;
    case 'growth': {
      const { kind, age } = item.milestone;
      return kind === 'shichigosan' && age !== undefined ? s.growthAge(s.growthNames[kind], age) : s.growthNames[kind];
    }
    case 'eventStart': return item.event.title;
    case 'eventEnd': return s.eventEnded(item.event.title);
    case 'eventTarget': return [item.event.title, occurrencesText(item.occurrences, item.event, s)].filter(Boolean).join(' · ');
  }
}
