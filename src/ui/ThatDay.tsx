import { useMemo } from 'react';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useLinkedPeople } from '../contacts/useLinkedPeople.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { diffDays, moonOf, moonSymbol, seasonOf } from '../domain/date/index.ts';
import { ageOn, birthdaysSince, lunarReturn, sameThisYear } from '../domain/insights/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { daysUntilText, joinNames, personName } from './format.ts';
import { Group, ValueRow } from './Rows.tsx';

/** 記念日の当日の、関連付けた人の年齢、月、季節と、それが今年や先の日に重なるか。 */
export function ThatDay({ event }: { event: Anniversary }) {
  const { today } = useContacts();
  const { settings: { leapDayPolicy, preferNickname, showMoon, showSeason }, i18n } = useSettings();
  const { s } = i18n;
  const { date, memorial } = event;
  const people = useLinkedPeople(event.personIds);
  const moon = useMemo(() => (showMoon ? moonOf(date) : undefined), [date, showMoon]);
  const again = useMemo(() => (showMoon ? lunarReturn(date, today) : undefined), [date, today, showMoon]);
  const same = useMemo(() => sameThisYear(date, today, leapDayPolicy), [date, today, leapDayPolicy]);
  const season = i18n.japaneseCustoms && showSeason ? seasonOf(date) : undefined;
  const alike = same && [same.weekday && s.sameWeekday(i18n.weekday(date)), same.moon && showMoon && s.sameMoon].filter((text) => text !== false);

  return (
    <Group title={s.thatDay}>
      {people.map(({ id, person }) => {
        if (typeof person === 'string' || !person.birth) return null;
        const age = ageOn(person.birth, date, leapDayPolicy);
        // 命日の後の誕生日は数えない。
        const since = memorial || age === 'unborn' ? undefined : birthdaysSince(person.birth, date, today, leapDayPolicy);
        if (age === undefined && !since) return null;
        return (
          <ValueRow
            key={id} label={personName(person, preferNickname, s)}
            value={age === undefined ? s.ageUnknown : age === 'unborn' ? s.beforeBirth : s.ageThen(age)}
            note={since && s.nthBirthday(since.count, since.daysUntil)}
          />
        );
      })}
      {season && <ValueRow label={s.season} value={season.term} note={season.phase} />}
      {moon && <ValueRow label={s.moon} value={s.moonPhases[moon.phase]} symbol={moonSymbol(moon.phase)} note={s.moonAge(moon.age)} />}
      {same && alike && alike.length > 0 && <ValueRow label={s.thisYearSameDay} value={joinNames(alike)} note={i18n.fullDate(same.date)} />}
      {again && <ValueRow label={s.lunarReturn} value={daysUntilText(diffDays(today, again), s)} note={i18n.fullDate(again)} />}
    </Group>
  );
}
