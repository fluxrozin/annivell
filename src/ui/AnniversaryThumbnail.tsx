import { StyleSheet, Text, View } from 'react-native';

import { photoUri } from '../anniversaries/photos.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { FramedPhoto } from './FramedPhoto.tsx';
import { useTheme } from './theme.ts';

/** 一覧の左端の写真。写真がなければ題名の1文字目を出し、行の左端をそろえる。 */
export function AnniversaryThumbnail({ event, size }: { event: Anniversary; size: number }) {
  const theme = useTheme();
  const uri = photoUri(event.photo, 'thumbnail');
  const shape = { width: size, height: size, borderRadius: size / 5 };
  if (uri !== undefined) return <FramedPhoto uri={uri} framing={event.photoFraming} {...shape} />;
  return (
    <View accessibilityElementsHidden style={[shape, styles.placeholder, { backgroundColor: theme.avatar }]}>
      <Text allowFontScaling={false} style={{ color: theme.text, fontSize: size * 0.42, fontWeight: '600' }}>
        {Array.from(event.title)[0]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ placeholder: { alignItems: 'center', justifyContent: 'center' } });
