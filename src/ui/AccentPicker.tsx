import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { ACCENTS } from '../domain/accent.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { themeOf } from './palette.ts';

/** アプリのテーマカラーを、丸い見本から選ぶ。見本は、今の外観で実際に使う色で出す。 */
export function AccentPicker() {
  const { settings, update, i18n: { s } } = useSettings();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={s.accentColor} style={styles.colors}>
      {ACCENTS.map((name) => {
        const selected = name === settings.accentColor;
        const { accent, accentText } = themeOf(name, scheme);
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={s.accents[name]}
            accessibilityState={{ checked: selected }}
            onPress={() => update({ accentColor: name })}
            style={[styles.ring, { borderColor: selected ? accent : 'transparent' }]}
          >
            <View style={[styles.color, { backgroundColor: accent }]}>
              {selected && <Text allowFontScaling={false} style={[styles.check, { color: accentText }]}>✓</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  colors: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', gap: 8, padding: 12 },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, padding: 3 },
  color: { flex: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  check: { fontSize: 18, fontWeight: '700' },
});
