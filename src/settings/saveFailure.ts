import { Alert } from 'react-native';

import type { Strings } from '../i18n/strings.ts';

let showing = false;

/** 設定や人物の印を保存できなかったことを知らせる。続けて失敗しても、出ている間は重ねない。 */
export function reportUnsaved(s: Strings): void {
  if (showing) return;
  showing = true;
  Alert.alert(s.saveFailed, s.unsavedBody, [{ text: s.close, onPress: () => { showing = false; } }]);
}
