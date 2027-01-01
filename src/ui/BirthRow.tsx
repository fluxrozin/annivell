import { Picker } from '@react-native-picker/picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { birthChoices, fitBirth } from '../domain/people/index.ts';
import { currentAge, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { birthText } from './format.ts';
import { ValueRow } from './Rows.tsx';
import { useTheme } from './theme.ts';

/** 年のホイールの「----」。生年不明を表す */
const NONE = 0;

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
  const age = value ? currentAge(value, today, leapDayPolicy) : undefined;
  const toggle = () => {
    // 「連絡先」アプリと同じく、まだ選んでいなければ、年なしの今日から始める。
    if (!open && !value) onChange({ month: today.month, day: today.day });
    setOpen(!open);
  };
  return (
    <>
      <ValueRow
        label={s.birthday}
        value={value ? birthText(value, i18n) : s.notSet}
        note={!value ? undefined : age === undefined ? s.birthYearUnknown : s.ageValue(age)}
        onPress={toggle}
      />
      {open && value && <Wheels value={value} today={today} onChange={(birth) => onChange(fitBirth(birth, today))} />}
    </>
  );
}

function Wheels({ value, today, onChange }: Readonly<{ value: BirthDate; today: CivilDate; onChange: (birth: BirthDate) => void }>) {
  const { i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { years, months, days } = birthChoices(value, today);
  const wheel = (label: string, selected: number | undefined, items: readonly (readonly [number, string])[], pick: (picked: number) => BirthDate) => (
    <Picker
      key={label}
      accessibilityLabel={label}
      style={styles.wheel}
      itemStyle={[styles.item, { color: theme.text }]}
      selectedValue={selected ?? NONE}
      onValueChange={(picked) => onChange(pick(Number(picked)))}
    >
      {items.map(([key, text]) => <Picker.Item key={key} value={key} label={text} color={theme.text} />)}
    </Picker>
  );
  const { year: _, ...monthDay } = value;
  const year = wheel(
    s.yearField, value.year, [...years.map((y) => [y, i18n.year(y)] as const), [NONE, '----']],
    (picked) => (picked === NONE ? monthDay : { ...value, year: picked }),
  );
  const month = wheel(s.monthField, value.month, months.map((m) => [m, s.monthName(m)] as const), (picked) => ({ ...value, month: picked }));
  const day = wheel(s.dayField, value.day, days.map((d) => [d, s.dayName(d)] as const), (picked) => ({ ...value, day: picked }));
  return <View style={styles.wheels}>{i18n.japaneseCustoms ? [year, month, day] : [month, day, year]}</View>;
}

const styles = StyleSheet.create({
  wheels: { flexDirection: 'row', paddingHorizontal: 8 },
  wheel: { flex: 1 },
  item: { fontSize: 20 },
});
