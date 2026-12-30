import { useRef } from 'react';
import { Alert } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { pickPhoto } from './photos.ts';

/** 選択画面が閉じるのを待つ時間 */
const CLOSING_MS = 500;

/** 写真の選択を開く関数を返す。選ばれたらファイル名を渡し、取り消しなら何もしない。 */
export function usePhotoPicker(onPicked: (photo: string) => void): () => Promise<void> {
  const { s } = useSettings().i18n;
  const picking = useRef(false);
  return async () => {
    if (picking.current) return;
    picking.current = true;
    try {
      const picked = await pickPhoto();
      if (picked === undefined) return;
      // 選択画面が閉じきる前に次の画面を開くと、iOS が表示しないことがある。
      await new Promise((resolve) => setTimeout(resolve, CLOSING_MS));
      onPicked(picked);
    } catch {
      Alert.alert(s.photoFailed);
    } finally {
      picking.current = false;
    }
  };
}
