import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Button } from './Button.tsx';
import { Message } from './Message.tsx';

/** 記念日を表示できない理由。読み込めなかっただけのときは、削除されたとは書かずに、読み込み直せるようにする。 */
export function AnniversaryMissing() {
  const { anniversaries, retry } = useAnniversaries();
  const { s } = useSettings().i18n;
  return anniversaries.status === 'error'
    ? <Message title={s.anniversariesErrorTitle}><Button title={s.retry} onPress={retry} /></Message>
    : <Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} />;
}
