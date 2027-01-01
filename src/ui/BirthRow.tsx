import { Picker } from '@react-native-picker/picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { birthChoices, fitPartialBirth, isChosenBirth, type PartialBirth } from '../domain/people/index.ts';
import { currentAge, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { birthText } from './format.ts';
import { ValueRow } from './Rows.tsx';
import { useTheme } from './theme.ts';

/** ホイールの「----」。年では生年不明、月と日ではまだ選んでいないことを表す */
const NONE = 0;
const NOTHING: PartialBirth = {};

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
  /** 月と日がそろうまでの選びかけ。開いただけの日付を保存できないよう、そろってから渡す */
  const [choosing, setChoosing] = useState(NOTHING);
  const age = value ? currentAge(value, today, leapDayPolicy) : undefined;
  const pick = (picked: PartialBirth) => {
    const birth = fitPartialBirth(picked, today);
    if (isChosenBirth(birth)) onChange(birth);
    else setChoosing(birth);
  };
  return (
    <>
      <ValueRow
        label={s.birthday}
        value={value ? birthText(value, i18n) : s.notSet}
        note={!value ? undefined : age === undefined ? s.birthYearUnknown : s.ageValue(age)}
        onPress={() => setOpen(!open)}
      />
      {open && <Wheels value={value ?? choosing} today={today} onChange={pick} />}
    </>
  );
}

function Wheels({ value, today, onChange }: Readonly<{ value: PartialBirth; today: CivilDate; onChange: (birth: PartialBirth) => void }>) {
  const { i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { years, months, days } = birthChoices({ ...value, month: value.month ?? 1, day: value.day ?? 1 }, today);
  const wheel = (label: string, selected: number | undefined, items: readonly (readonly [number, string])[], pick: (picked: number) => PartialBirth) => (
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
  const none = [NONE, '----'] as const;
  const { year: _, ...monthDay } = value;
  const year = wheel(
    s.yearField, value.year, [...years.map((y) => [y, i18n.year(y)] as const), none],
    (picked) => (picked === NONE ? monthDay : { ...value, year: picked }),
  );
  // 一度選んだ月と日は、選んでいない状態へは戻せない。
  const part = (label: string, key: 'month' | 'day', choices: readonly number[], text: (choice: number) => string) => wheel(
    label, value[key], [...choices.map((c) => [c, text(c)] as const), ...(value[key] === undefined ? [none] : [])],
    (picked) => (picked === NONE ? value : { ...value, [key]: picked }),
  );
  const month = part(s.monthField, 'month', months, s.monthName);
  const day = part(s.dayField, 'day', days, s.dayName);
  return <View style={styles.wheels}>{i18n.japaneseCustoms ? [year, month, day] : [month, day, year]}</View>;
}

const styles = StyleSheet.create({
  wheels: { flexDirection: 'row', paddingHorizontal: 8 },
  wheel: { flex: 1 },
  item: { fontSize: 20 },
});
