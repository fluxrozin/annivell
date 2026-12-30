import { setStringAsync } from 'expo-clipboard';
import { ActionSheetIOS, Alert, Linking } from 'react-native';

import type { ContactMethod } from '../contacts/methods.ts';
import type { Strings } from '../i18n/strings.ts';

/** 電話番号やメールアドレスを押したときに、何をするかを選んでもらう。 */
export function showContactMenu({ value, actions }: ContactMethod, s: Strings): void {
  const options = [...actions.map(({ kind }) => s.contactActions[kind]), s.copy, s.cancel];
  ActionSheetIOS.showActionSheetWithOptions({ title: value, options, cancelButtonIndex: options.length - 1 }, (index) => {
    const action = actions[index];
    if (action) Linking.openURL(action.url).catch(() => Alert.alert(s.openFailed));
    else if (index === actions.length) void setStringAsync(value);
  });
}
