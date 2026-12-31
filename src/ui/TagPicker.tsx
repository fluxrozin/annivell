import { useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';

import { addTags, matchingTags, parseTags, takeTags } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group } from './Rows.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

type Props = Readonly<{
  /** ほかの記念日も含めて、使っているタグ */
  known: readonly string[];
  tags: readonly string[];
  /** 入力途中の新しいタグ */
  newTag: string;
  onChange: (part: Readonly<{ tags?: readonly string[]; newTag?: string }>) => void;
}>;

/** カンマで区切るとバッジになる入力欄。空のときに削除キーを押すと、最後のバッジを消す。下に、使っているタグの候補を出す。 */
export function TagPicker({ known, tags, newTag, onChange }: Props) {
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const input = useRef<TextInputInstance>(null);
  const suggestions = matchingTags(known, tags, newTag);
  const onType = (text: string) => {
    const { taken, rest } = takeTags(text, known);
    onChange(taken.length === 0 ? { newTag: text } : { tags: addTags(tags, taken), newTag: rest });
  };
  const commit = () => {
    if (newTag !== '') onChange({ tags: addTags(tags, parseTags(newTag, known)), newTag: '' });
  };
  const chip = [styles.chip, { paddingVertical: space(6) }];

  return (
    <Group title={s.tags} footer={s.tagsNote}>
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={[styles.chips, { paddingVertical: space(10) }]}>
        {tags.map((tag) => (
          <Pressable
            key={tag}
            accessibilityRole="button"
            accessibilityLabel={s.removeTag(tag)}
            hitSlop={4}
            onPress={() => onChange({ tags: tags.filter((t) => t !== tag) })}
            style={({ pressed }) => [chip, { backgroundColor: theme.accent }, pressed && styles.pressed]}
          >
            <Text style={[styles.text, { color: theme.accentText }]}>{tag} ×</Text>
          </Pressable>
        ))}
        <TextInput
          ref={input}
          accessibilityLabel={s.newTag}
          placeholder={tags.length === 0 ? s.newTag : undefined}
          placeholderTextColor={theme.placeholder}
          selectionColor={theme.accent}
          value={newTag}
          onChangeText={onType}
          onKeyPress={({ nativeEvent }) => {
            if (nativeEvent.key === 'Backspace' && newTag === '' && tags.length > 0) onChange({ tags: tags.slice(0, -1) });
          }}
          onSubmitEditing={commit}
          onBlur={commit}
          submitBehavior={newTag.trim() === '' ? 'blurAndSubmit' : 'submit'}
          returnKeyType="done"
          autoCapitalize="none"
          style={[styles.input, { color: theme.text }]}
        />
      </Pressable>
      {suggestions.length > 0 && (
        <View style={[styles.chips, { paddingVertical: space(10) }]}>
          {suggestions.map((tag) => (
            <Pressable
              key={tag}
              accessibilityRole="button"
              accessibilityLabel={s.addTag(tag)}
              hitSlop={4}
              onPress={() => onChange({ tags: addTags(tags, [tag]), newTag: '' })}
              style={({ pressed }) => [chip, { backgroundColor: theme.separator }, pressed && styles.pressed]}
            >
              <Text style={[styles.text, { color: theme.text }]}>{tag}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </Group>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  chip: { minHeight: 36, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18 },
  pressed: { opacity: 0.6 },
  text: { fontSize: 16 },
  // バッジの右に続け、幅が足りなければ次の行へ回す。
  input: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minHeight: 36, padding: 0, fontSize: 17 },
});
