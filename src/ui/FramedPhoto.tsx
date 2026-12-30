import { Image, StyleSheet, View } from 'react-native';

import { placePhoto, type PhotoFraming } from '../domain/photo/framing.ts';

type Props = Readonly<{
  uri: string;
  /** null なら、写真の中央を枠いっぱいに見せる */
  framing: PhotoFraming | null;
  width: number;
  height: number;
  borderRadius?: number;
  onLoad?: (() => void) | undefined;
  onError?: (() => void) | undefined;
}>;

/** 調整した位置・大きさ・向きで写真を見せる枠。 */
export function FramedPhoto({ uri, framing, width, height, borderRadius = 0, onLoad, onError }: Props) {
  const placed = framing && placePhoto(framing, { width, height });
  return (
    <View style={[styles.frame, { width, height, borderRadius }]}>
      <Image
        accessible={false}
        source={{ uri }}
        resizeMode={placed ? 'stretch' : 'cover'}
        style={placed ? {
          position: 'absolute', width: placed.width, height: placed.height,
          left: (width - placed.width) / 2, top: (height - placed.height) / 2,
          transform: [{ translateX: placed.translateX }, { translateY: placed.translateY }, { rotate: `${placed.rotation}deg` }],
        } : StyleSheet.absoluteFill}
        onLoad={() => onLoad?.()}
        onError={() => onError?.()}
      />
    </View>
  );
}

const styles = StyleSheet.create({ frame: { overflow: 'hidden' } });
