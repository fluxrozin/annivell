import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BACKGROUND_NAMES, BACKGROUNDS, type BackgroundName } from '../domain/photo/background.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { gradient } from './AnniversaryBackdrop.tsx';
import { useTheme } from './theme.ts';

/** 写真がないときの背景色を、丸い見本から選ぶ。 */
export function BackgroundPicker({ value, onChange }: { value: BackgroundName; onChange: (value: BackgroundName) => void }) {
  const theme = useTheme();
  const { s } = useSettings().i18n;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={s.backgroundColor} style={styles.colors}>
      {BACKGROUND_NAMES.map((name) => {
        const selected = name === value;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={s.colors[name]}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(name)}
            style={[styles.ring, { borderColor: selected ? theme.accent : 'transparent' }]}
          >
            <View style={[styles.color, gradient(BACKGROUNDS[name])]}>
              {selected && <Text allowFontScaling={false} style={styles.check}>✓</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  colors: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, padding: 12 },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, padding: 3 },
  color: { flex: 1, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  check: { color: '#ffffff', textShadowColor: 'rgba(0, 0, 0, 0.5)', textShadowRadius: 3, fontSize: 18, fontWeight: '700' },
});
