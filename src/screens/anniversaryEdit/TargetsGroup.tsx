import { useContacts } from '../../contacts/ContactsProvider.tsx';
import { parseExactDays, type Anniversary, type Draft, type DraftError } from '../../domain/anniversaries/index.ts';
import { diffDays, nextOccurrences } from '../../domain/date/index.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { occurrencesText } from '../../ui/anniversaryText.ts';
import { daysUntilText, joinNames } from '../../ui/format.ts';
import { Group, InputRow, SwitchRow, ValueRow } from '../../ui/Rows.tsx';

/** 周年と日数の節目。event は次の節目を計算する記念日で、日付などを読めなければ undefined。 */
export function TargetsGroup({ draft, errors, event, change }: Readonly<{
  draft: Draft;
  errors: readonly DraftError[];
  event: Anniversary | undefined;
  change: (part: Partial<Draft>) => void;
}>) {
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  const exactDays = parseExactDays(draft.exactDays).filter((d) => d !== undefined);
  const targets = event ? nextOccurrences(event, today, leapDayPolicy).filter((o) => o.kind !== 'eventDate') : [];
  const next = targets[0];
  const nextName = event && next
    && occurrencesText(targets.filter((o) => diffDays(o.date, next.date) === 0), event, s);
  return (
    <Group title={s.targets}>
      <SwitchRow label={s.yearly} value={draft.yearly} onChange={(yearly) => change({ yearly })} />
      <SwitchRow label={s.monthly} value={draft.monthly} onChange={(monthly) => change({ monthly })} />
      <InputRow
        label={s.dayInterval} name={`${s.dayInterval}, ${s.dayIntervalUnit}`} unit={s.dayIntervalUnit} placeholder={s.dayIntervalNone} keyboardType="number-pad"
        value={draft.dayInterval} onChangeText={(dayInterval) => change({ dayInterval })}
        error={errors.includes('dayInterval') ? s.invalidDays : undefined}
      />
      <InputRow
        label={s.exactDays} name={s.exactDays} placeholder={s.exactDaysExample} keyboardType="numbers-and-punctuation"
        value={draft.exactDays} onChangeText={(exactDays) => change({ exactDays })}
        // カンマは桁区切りにも区切りにもなるので、どう読み取ったかを見せる。
        note={exactDays.length > 1 || (exactDays.length === 1 && /[,，]/.test(draft.exactDays)) ? joinNames(exactDays.map(s.days)) : undefined}
        error={errors.includes('exactDays') ? s.invalidDays : undefined}
      />
      {next && nextName !== undefined &&
        <ValueRow label={s.nextTarget} value={nextName} note={`${i18n.fullDate(next.date)} · ${daysUntilText(next.daysUntil, s)}`} />}
    </Group>
  );
}
