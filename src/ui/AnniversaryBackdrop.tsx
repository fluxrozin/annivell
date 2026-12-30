import { View } from 'react-native';

import { photoUri } from '../anniversaries/photos.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { BACKGROUNDS, defaultBackground, type Background } from '../domain/photo/background.ts';
import { FramedPhoto } from './FramedPhoto.tsx';

type Props = Readonly<{
  event: Anniversary;
  width: number;
  height: number;
  onReady?: (() => void) | undefined;
  onError?: (() => void) | undefined;
}>;

export const hasPhoto = (event: Anniversary): boolean => photoUri(event.photo, 'full') !== undefined;

/** 右上から左下へ。文字を載せる左下を、いちばん濃くする。 */
export const gradient = ({ top, bottom }: Background) =>
  ({ backgroundColor: bottom, backgroundImage: `linear-gradient(205deg, ${top}, ${bottom} 85%)` });

/** 記念日の背景。写真があれば写真、なければ選んだ色。 */
export function AnniversaryBackdrop({ event, width, height, onReady, onError }: Props) {
  const uri = photoUri(event.photo, 'full');
  if (uri !== undefined) {
    return <FramedPhoto uri={uri} framing={event.photoFraming} width={width} height={height} onLoad={onReady} onError={onError} />;
  }
  return <View onLayout={() => onReady?.()} style={[{ width, height }, gradient(BACKGROUNDS[event.background ?? defaultBackground(event.id)])]} />;
}
