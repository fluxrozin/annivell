import { setStringAsync } from 'expo-clipboard';
import { Alert, Linking } from 'react-native';

import type { ContactMethod } from '../contacts/methods.ts';
import type { Strings } from '../i18n/strings.ts';
import type { MenuItem } from './ActionMenu.tsx';

/** 電話番号やメールアドレスを押したときに、選べること。 */
export function contactMenuItems({ value, actions }: ContactMethod, s: Strings): MenuItem[] {
  return [
    ...actions.map(({ kind, url }) => ({
      label: s.contactActions[kind], onSelect: () => void Linking.openURL(url).catch(() => Alert.alert(s.openFailed)),
    })),
    { label: s.copy, onSelect: () => void setStringAsync(value) },
  ];
}
