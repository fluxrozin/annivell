import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

type Undo = Readonly<{ message: string; onUndo: () => void }>;

const UndoContext = createContext<((message: string, onUndo: () => void) => void) | undefined>(undefined);

/** 操作の直後に、取り消せる知らせを画面の下へ出す関数を返す。 */
export function useUndo(): (message: string, onUndo: () => void) => void {
  const show = useContext(UndoContext);
  if (!show) throw new Error('UndoProvider is missing');
  return show;
}

const SHOWN_MS = 6000;
/** VoiceOver では、読み上げを聞いてからボタンへ移る時間が要る */
const SHOWN_WITH_READER_MS = 20_000;
/** タブバーに重ならない高さ */
const ABOVE_TAB_BAR = 64;

export function UndoProvider({ children }: { children: ReactNode }) {
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const { bottom } = useSafeAreaInsets();
  const [undo, setUndo] = useState<Undo>();
  const show = useCallback((message: string, onUndo: () => void) => setUndo({ message, onUndo }), []);

  useEffect(() => {
    if (!undo) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const start = (reader: boolean) => {
      if (done) return;
      if (reader) AccessibilityInfo.announceForAccessibility(`${undo.message}, ${s.undo}`);
      timer = setTimeout(() => setUndo(undefined), reader ? SHOWN_WITH_READER_MS : SHOWN_MS);
    };
    AccessibilityInfo.isScreenReaderEnabled().then(start, () => start(false));
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [undo, s]);

  return (
    <UndoContext value={show}>
      {children}
      {undo && (
        <View pointerEvents="box-none" style={[styles.place, { bottom: bottom + ABOVE_TAB_BAR }]}>
          <View style={[styles.bar, { paddingVertical: space(4), backgroundColor: theme.text }]}>
            <Text style={[styles.message, { color: theme.background }]}>{undo.message}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                undo.onUndo();
                setUndo(undefined);
              }}
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            >
              <Text style={[styles.label, { color: theme.background }]}>{s.undo}</Text>
            </Pressable>
          </View>
        </View>
      )}
    </UndoContext>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 16, right: 16 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, paddingLeft: 16, paddingRight: 4 },
  message: { flexShrink: 1, fontSize: 15 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  pressed: { opacity: 0.5 },
  label: { fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
});
