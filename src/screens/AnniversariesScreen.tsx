import { Stack } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { Message } from '../ui/Message.tsx';

/** 記念日の登録と一覧は M2 で実装する。 */
export function AnniversariesScreen() {
  const { i18n: { s, label } } = useSettings();
  return (
    <>
      <Message title={s.anniversariesSoonTitle} body={s.anniversariesSoonBody} />
      <Stack.Screen options={{ title: label('anniversaries') }} />
    </>
  );
}
