import { useContacts } from '../../contacts/ContactsProvider.tsx';
import type { Anniversary, Draft } from '../../domain/anniversaries/index.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { labeledHeadline, periodText } from '../../ui/anniversaryText.ts';
import { Group, InputRow, SwitchRow, ValueRow } from '../../ui/Rows.tsx';

/** 日数の数え方と見せ方。event は見本にする記念日で、日付などを読めなければ undefined。 */
export function DisplayGroup({ draft, event, change }: Readonly<{ draft: Draft; event: Anniversary | undefined; change: (part: Partial<Draft>) => void }>) {
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  return (
    <Group title={s.displayFormat}>
      <SwitchRow
        label={s.includeStart} value={draft.countStartMode === 'oneBased'}
        onChange={(on) => change({ countStartMode: on ? 'oneBased' : 'zeroBased' })}
      />
      <InputRow label={s.countLabel} name={s.countLabel} placeholder={s.countLabelExample} value={draft.countLabel} onChangeText={(countLabel) => change({ countLabel })} returnKeyType="done" />
      <SwitchRow label={s.showYears} value={draft.years} onChange={(years) => change({ years })} />
      <SwitchRow label={s.showMonths} value={draft.months} onChange={(months) => change({ months })} />
      <SwitchRow label={s.showWeeks} value={draft.weeks} onChange={(weeks) => change({ weeks })} />
      {event && <ValueRow label={s.preview} value={labeledHeadline(event, today, leapDayPolicy, s)} note={periodText(event, today, i18n)} />}
    </Group>
  );
}
