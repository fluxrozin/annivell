import DateTimePicker from '@react-native-community/datetimepicker';

import { civilDate, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { ControlRow } from './Rows.tsx';
import { useTheme } from './theme.ts';

// 標準の日付選択は古い日付をユリウス暦で扱うため、グレゴリオ暦だけの範囲に絞る。
const MIN_DATE = civilDate(1600, 1, 1);
const MAX_DATE = civilDate(2999, 12, 31);

/** 夏時間の切り替えで日付がずれないよう、正午にする。 */
function toLocalNoon({ year, month, day }: CivilDate): Date {
  return new Date(year, month - 1, day, 12);
}

/** 日付を選ぶ行。 */
export function DateRow({ label, value, min = MIN_DATE, max = MAX_DATE, onChange }: Readonly<{
  label: string; value: CivilDate; min?: CivilDate; max?: CivilDate; onChange: (date: CivilDate) => void;
}>) {
  const { i18n } = useSettings();
  const theme = useTheme();
  return (
    <ControlRow label={label}>
      <DateTimePicker
        accessibilityLabel={label}
        mode="date"
        display="compact"
        locale={i18n.locale}
        accentColor={theme.accent}
        minimumDate={toLocalNoon(min)}
        maximumDate={toLocalNoon(max)}
        value={toLocalNoon(value)}
        onValueChange={(_, date) => onChange(civilDate(date.getFullYear(), date.getMonth() + 1, date.getDate()))}
      />
    </ControlRow>
  );
}
