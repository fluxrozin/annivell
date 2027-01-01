import { useContacts } from '../../contacts/ContactsProvider.tsx';
import { useMarkedPeople } from '../../contacts/MarkedPeopleProvider.tsx';
import { compareDates, type CivilDate } from '../../domain/date/index.ts';
import { growthMilestones, unluckyYear } from '../../domain/insights/index.ts';
import { unluckyKindOf } from '../../domain/people/index.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { Group, NavigationRow, SwitchRow, ValueRow } from '../../ui/Rows.tsx';
import { useUnluckyMenu } from '../../ui/useUnluckyMenu.ts';

/** 日本の成長の節目と厄年。どちらも、選んだ人にだけ出す。 */
export function GrowthGroup({ id, born }: { id: string; born: CivilDate }) {
  const { today } = useContacts();
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const { marks, setMark } = useMarkedPeople();
  const chooseUnlucky = useUnluckyMenu();
  const growing = marks.growth.has(id);
  const growth = growthMilestones(born, settings.leapDayPolicy).filter(({ date }) => compareDates(date, today) >= 0);
  const unlucky = unluckyKindOf(marks, id);
  const unluckyNext = unlucky && unluckyYear(born, today, unlucky);
  return (
    <Group title={s.growth} footer={growing || unlucky ? s.growthNote : undefined}>
      {/* すべて過ぎた人では、オンにしても何も出ない。 */}
      {(growth.length > 0 || growing) && <SwitchRow label={s.showGrowth} value={growing} onChange={(on) => setMark('growth', id, on)} />}
      {growing && growth.map(({ kind, age, date }) => (
        <ValueRow
          key={`${kind}-${age}`} label={age === undefined ? s.growthNames[kind] : s.growthAge(s.growthNames[kind], age)}
          value={kind === 'elementary' || kind === 'juniorHigh' ? i18n.yearMonth(date) : i18n.fullDate(date)}
        />
      ))}
      <NavigationRow label={s.unlucky} value={unlucky ? s.unluckyKinds[unlucky] : s.unluckyNone} onPress={() => chooseUnlucky([id])} />
      {unluckyNext && <ValueRow label={s.unlucky} value={s.unluckyMain(unluckyNext.year, unluckyNext.age)} note={s.unluckyAround(unluckyNext.year)} />}
    </Group>
  );
}
