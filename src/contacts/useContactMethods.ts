import { Contact, ContactField } from 'expo-contacts';
import { useEffect, useState } from 'react';

import { isLocalPerson } from '../domain/people/index.ts';
import { useContacts } from './ContactsProvider.tsx';
import { mailActions, phoneActions, toMethods, type ContactMethod } from './methods.ts';

type Methods = Readonly<{ phones: readonly ContactMethod[]; emails: readonly ContactMethod[] }>;
const NONE: Methods = { phones: [], emails: [] };

/** 電話とメールは、人物の画面を開いたときに、その人の分だけを読む。保存はしない。 */
export function useContactMethods(id: string, wanted: boolean): Methods {
  const enabled = wanted && !isLocalPerson(id);
  // 連絡先を読み直したとき（編集した後など）は、こちらも読み直す。
  const { contacts } = useContacts();
  const [loaded, setLoaded] = useState<Methods & { id: string }>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    void new Contact(id).getDetails([ContactField.PHONES, ContactField.EMAILS]).then(
      ({ phones, emails }) => ({
        phones: toMethods((phones ?? []).map((p) => ({ ...p, value: p.number })), phoneActions),
        emails: toMethods((emails ?? []).map((e) => ({ ...e, value: e.address })), mailActions),
      }),
      () => NONE,
    ).then((methods) => {
      if (current) setLoaded({ id, ...methods });
    });
    return () => {
      current = false;
    };
  }, [id, enabled, contacts]);
  return enabled && loaded?.id === id ? loaded : NONE;
}

/** iOS の連絡先の画面を開く。アプリからは連絡先を書き換えない。変更は読み直しで反映される。 */
export const openContact = (id: string, closeLabel: string): Promise<unknown> =>
  new Contact(id).editWithForm({ allowsEditing: true, cancelButtonTitle: closeLabel });
