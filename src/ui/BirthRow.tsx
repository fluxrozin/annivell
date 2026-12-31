import { Picker } from '@react-native-picker/picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { birthChoices, fitBirth } from '../domain/people/index.ts';
import { currentAge, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { ValueRow } from './Rows.tsx';
import { useTheme } from './theme.ts';

const NO_YEAR = 0;
const FIRST_BIRTH: BirthDate = { month: 1, day: 1 };

/** 誕生日を選ぶ行。押すと、「連絡先」アプリと同じく年を「----」にできるホイールが下に開く。標準の日付選択では年を省けない。 */
export function BirthRow({ value, today, onChange }: Readonly<{
  /** null ならまだ選んでいない */
  value: BirthDate | null;
  today: CivilDate;
  onChange: (birth: BirthDate) => void;
}>) {
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  const [open, setOpen] = useState(false);
  const { year } = value ?? {};
  const age = value ? currentAge(value, today, leapDayPolicy) : undefined;
  return (
    <>
      <ValueRow
        label={s.birthday}
        value={!value ? s.notSet : year === undefined ? i18n.monthDay(value) : i18n.fullDate({ ...value, year })}
        note={!value ? undefined : age === undefined ? s.birthYearUnknown : s.ageValue(age)}
        onPress={() => {
          if (!value) onChange(FIRST_BIRTH);
          setOpen(!open);
        }}
      />
      {open && value && <Wheels value={value} today={today} onChange={onChange} />}
    </>
  );
}

function Wheels({ value, today, onChange }: Readonly<{ value: BirthDate; today: CivilDate; onChange: (birth: BirthDate) => void }>) {
  const { i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { years, months, days } = birthChoices(value, today);
  const wheel = (label: string, selected: number, items: readonly (readonly [number, string])[], pick: (picked: number) => BirthDate) => (
    <Picker
      key={label}
      accessibilityLabel={label}
      style={styles.wheel}
      itemStyle={[styles.item, { color: theme.text }]}
      selectedValue={selected}
      onValueChange={(picked) => onChange(fitBirth(pick(Number(picked)), today))}
    >
      {items.map(([key, text]) => <Picker.Item key={key} value={key} label={text} color={theme.text} />)}
    </Picker>
  );
  const year = wheel(
    s.yearField, value.year ?? NO_YEAR, [...years.map((y) => [y, i18n.year(y)] as const), [NO_YEAR, '----']],
    (picked) => ({ ...(picked === NO_YEAR ? {} : { year: picked }), month: value.month, day: value.day }),
  );
  const month = wheel(s.monthField, value.month, months.map((m) => [m, s.monthName(m)]), (picked) => ({ ...value, month: picked }));
  const day = wheel(s.dayField, value.day, days.map((d) => [d, s.dayName(d)]), (picked) => ({ ...value, day: picked }));
  return <View style={styles.wheels}>{i18n.japaneseCustoms ? [year, month, day] : [month, day, year]}</View>;
}

const styles = StyleSheet.create({
  wheels: { flexDirection: 'row', paddingHorizontal: 8 },
  wheel: { flex: 1 },
  item: { fontSize: 20 },
});
