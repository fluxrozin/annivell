import { Alert } from 'react-native';

import type { Strings } from '../i18n/strings.ts';

export function confirmDeleteAnniversary(s: Strings, onDelete: () => void, onCancel?: () => void, count = 1): void {
  Alert.alert(count === 1 ? s.deleteTitle : s.deleteManyTitle(count), s.deleteBody, [
    { text: s.cancel, style: 'cancel', onPress: onCancel },
    { text: s.delete, style: 'destructive', onPress: onDelete },
  ]);
}
