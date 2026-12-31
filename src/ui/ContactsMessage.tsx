import { Linking } from 'react-native';

import { useContacts, type ContactsState } from '../contacts/ContactsProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Button } from './Button.tsx';
import { Message } from './Message.tsx';

type Props = Readonly<{
  status: Exclude<ContactsState['status'], 'ready'>;
  /** 許可を求めるときの見出しと、許可がないときの説明 */
  permissionTitle: string;
  deniedBody: string;
}>;

/** 連絡先を表示できない間、理由と、できることを出す。 */
export function ContactsMessage({ status, permissionTitle, deniedBody }: Props) {
  const { reload, requestAccess } = useContacts();
  const { s } = useSettings().i18n;
  switch (status) {
    case 'loading':
      return <Message title={s.loading} />;
    case 'undetermined':
      return (
        <Message title={permissionTitle} body={s.permissionBody}>
          <Button title={s.allowContacts} onPress={() => void requestAccess()} />
        </Message>
      );
    case 'denied':
      return (
        <Message title={s.deniedTitle} body={deniedBody}>
          <Button title={s.openSettings} onPress={() => void Linking.openSettings()} />
        </Message>
      );
    case 'error':
      return (
        <Message title={s.errorTitle}>
          <Button title={s.retry} onPress={() => void reload()} />
        </Message>
      );
  }
}
