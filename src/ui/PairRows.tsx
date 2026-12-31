import { useContacts } from '../contacts/ContactsProvider.tsx';
import type { BirthDate, CivilDate } from '../domain/date/index.ts';
import { ageGap, gradeGap, pairMilestones } from '../domain/insights/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { daysUntilText } from './format.ts';
import { ValueRow } from './Rows.tsx';

type Member = Readonly<{ name: string; birth: BirthDate }>;

/** 2人の年と学年の差、これから来る節目の行。差は、2人目が年上か年下かで書く。 */
export function PairRows({ first, second }: { first: Member; second: Member }) {
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const gap = ageGap(first.birth, second.birth, leapDayPolicy);
  const span = gap && (s.joinUnits([gap.years > 0 && s.years(gap.years), gap.months > 0 && s.months(gap.months)].filter((part) => part !== false)) || s.under1Month);
  const grades = japaneseCustoms ? gradeGap(first.birth, second.birth) : undefined;
  const { ageSum, daySum, double, middle } = pairMilestones(first.birth, second.birth, today, leapDayPolicy);
  const [older, younger] = gap?.older ? [second, first] : [first, second];
  const row = (label: string, target: Readonly<{ date: CivilDate; daysUntil: number }> | undefined) =>
    target && (
      <ValueRow
        label={label} value={target.daysUntil < 0 ? i18n.fullDate(target.date) : daysUntilText(target.daysUntil, s)}
        note={target.daysUntil < 0 ? undefined : i18n.fullDate(target.date)} highlighted={target.daysUntil >= 0 && target.daysUntil <= SOON_DAYS}
      />
    );
  return (
    <>
      {gap && span !== undefined &&
        <ValueRow label={s.ageGap} value={gap.older === undefined ? s.sameBirthDate : gap.older ? s.ageGapOlder(span) : s.ageGapYounger(span)} />}
      {grades !== undefined &&
        <ValueRow label={s.gradeGap} value={grades === 0 ? s.sameGrade : grades > 0 ? s.gradesAbove(grades) : s.gradesBelow(-grades)} />}
      {gap?.older !== undefined && <ValueRow label={s.whenBorn(younger.name)} value={s.wasAged(older.name, gap.ageThen)} />}
      {ageSum && row(s.pairAgeSum(ageSum.amount), ageSum)}
      {daySum && row(s.pairDaySum(daySum.amount), daySum)}
      {row(s.pairDouble, double)}
      {row(s.pairMiddle, middle)}
    </>
  );
}
