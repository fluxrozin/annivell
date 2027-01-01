import { Alert } from 'react-native';

import type { Strings } from '../i18n/strings.ts';

/** outOfSight は、消すもののうち、検索や絞り込みで今は見えていない数。 */
export function confirmDeleteAnniversary(s: Strings, onDelete: () => void, onCancel?: () => void, count = 1, outOfSight = 0): void {
  Alert.alert(count === 1 ? s.deleteTitle : s.deleteManyTitle(count), [outOfSight > 0 && s.includesOutOfSight(outOfSight), s.deleteBody].filter(Boolean).join('\n'), [
    { text: s.cancel, style: 'cancel', onPress: onCancel },
    { text: s.delete, style: 'destructive', onPress: onDelete },
  ]);
}
