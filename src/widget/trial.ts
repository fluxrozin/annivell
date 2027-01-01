import { requireOptionalNativeModule } from 'expo';
import { Alert } from 'react-native';

/** 段階7の試し。起動した時刻だけを共有の場所に書き、結果を出す。前のビルドには部品がないので、その場合は何もしない。 */
export function writeTrial(): void {
  const store = requireOptionalNativeModule<{ writeTrial?: (value: string) => string }>('SharedStore');
  const result = store?.writeTrial?.(new Date().toLocaleTimeString('ja-JP'));
  if (result !== undefined) setTimeout(() => Alert.alert('試作 3 (アプリ側)', result), 3000);
}
