import { Picker } from '@react-native-picker/picker';
import { useState } from 'react';

import { ValueRow } from './Rows.tsx';
import { useTheme } from './theme.ts';

/** 年を選ぶ行。押すと、下のホイールを閉じたり開いたりする。 */
export function YearRow({ label, value, years, labelOf, initiallyOpen, onChange }: Readonly<{
  label: string;
  value: number;
  years: readonly number[];
  labelOf: (year: number) => string;
  initiallyOpen: boolean;
  onChange: (year: number) => void;
}>) {
  const theme = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <>
      <ValueRow label={label} value={labelOf(value)} onPress={() => setOpen(!open)} />
      {open && (
        <Picker accessibilityLabel={label} itemStyle={{ fontSize: 20, color: theme.text }} selectedValue={value} onValueChange={(year) => onChange(Number(year))}>
          {years.map((year) => <Picker.Item key={year} value={year} label={labelOf(year)} color={theme.text} />)}
        </Picker>
      )}
    </>
  );
}
