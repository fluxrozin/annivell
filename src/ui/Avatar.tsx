import { Image, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useContactPhoto } from '../contacts/photos.ts';
import { displayName, isLocalPerson, type NamedContact } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useTheme } from './theme.ts';

export function Avatar({ person, size, showPhoto }: { person: NamedContact; size: number; showPhoto: boolean }) {
  const theme = useTheme();
  const { preferNickname } = useSettings().settings;
  const { contacts } = useContacts();
  const photo = useContactPhoto(person.id, showPhoto && !isLocalPerson(person.id), contacts);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (photo !== undefined) return <Image accessible={false} source={{ uri: photo }} style={shape} />;
  const initial = Array.from(displayName(person, preferNickname) ?? '')[0] ?? '?';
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
