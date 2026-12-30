import { Image, StyleSheet, Text, View } from 'react-native';

import { useContactPhoto } from '../contacts/photos.ts';
import type { Person } from '../domain/people/index.ts';
import { useTheme } from './theme.ts';

export function Avatar({ person, size, showPhoto }: { person: Person; size: number; showPhoto: boolean }) {
  const theme = useTheme();
  const photo = useContactPhoto(person.id, showPhoto);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (photo !== undefined) return <Image accessible={false} source={{ uri: photo }} style={shape} />;
  const initial = Array.from(person.name ?? person.organization ?? '')[0] ?? '?';
  return (
    <View
      accessibilityElementsHidden
      style={[shape, styles.placeholder, { backgroundColor: theme.avatar }]}
    >
      <Text allowFontScaling={false} style={{ color: theme.text, fontSize: size * 0.42, fontWeight: '600' }}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({ placeholder: { alignItems: 'center', justifyContent: 'center' } });
