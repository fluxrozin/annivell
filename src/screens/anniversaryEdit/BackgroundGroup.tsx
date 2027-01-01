import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { photoUri } from '../../anniversaries/photos.ts';
import { usePhotoPicker } from '../../anniversaries/usePhotoPicker.ts';
import type { Anniversary, Draft } from '../../domain/anniversaries/index.ts';
import type { BackgroundName } from '../../domain/photo/background.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { AnniversaryBackdrop } from '../../ui/AnniversaryBackdrop.tsx';
import { BackgroundPicker } from '../../ui/BackgroundPicker.tsx';
import { Group, LinkRow } from '../../ui/Rows.tsx';

/** 背景の見本の高さ。形は画面に合わせる。 */
const PREVIEW_HEIGHT = 240;

/** 位置を調整している写真 */
export type Adjusting = Pick<Draft, 'photo' | 'photoFraming'>;

/** 背景の写真か色。event は見本にする記念日で、日付などを読めなければ undefined。 */
export function BackgroundGroup({ draft, event, background, change, onAdjust }: Readonly<{
  draft: Draft;
  event: Anniversary | undefined;
  /** 写真がないときの色 */
  background: BackgroundName;
  change: (part: Partial<Draft>) => void;
  /** 写真の位置を調整する画面を開く */
  onAdjust: (adjusting: Adjusting) => void;
}>) {
  const { s } = useSettings().i18n;
  const window = useWindowDimensions();
  const photo = photoUri(draft.photo, 'full');
  const onPickPhoto = usePhotoPicker((picked) => onAdjust({ photo: picked, photoFraming: null }));
  return (
    <Group title={s.background}>
      {event && (
        <View accessible accessibilityRole="image" accessibilityLabel={photo === undefined ? s.colors[background] : s.photo} style={styles.preview}>
          <View style={styles.previewFrame}>
            <AnniversaryBackdrop event={{ ...event, background }} width={PREVIEW_HEIGHT * (window.width / window.height)} height={PREVIEW_HEIGHT} />
          </View>
        </View>
      )}
      {photo === undefined && <BackgroundPicker value={background} onChange={(name) => change({ background: name })} />}
      {photo !== undefined && <LinkRow label={s.adjustPhoto} onPress={() => onAdjust({ photo: draft.photo, photoFraming: draft.photoFraming })} />}
      <LinkRow label={photo === undefined ? s.choosePhoto : s.changePhoto} onPress={() => void onPickPhoto()} />
      {photo !== undefined && <LinkRow destructive label={s.removePhoto} onPress={() => change({ photo: '', photoFraming: null })} />}
    </Group>
  );
}

const styles = StyleSheet.create({ preview: { alignItems: 'center', paddingTop: 12, paddingBottom: 4 }, previewFrame: { borderRadius: 12, overflow: 'hidden' } });
