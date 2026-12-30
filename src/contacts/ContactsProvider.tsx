import {
  addContactsChangeListener, Contact, ContactField, getPermissionsAsync, requestPermissionsAsync,
} from 'expo-contacts';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { compareDates, localToday, type CivilDate } from '../domain/date/index.ts';
import type { Person } from '../domain/people/index.ts';
import { clearPhotoCache } from './photos.ts';
import { toPeople } from './toPeople.ts';

const FIELDS = [
  ContactField.FULL_NAME, ContactField.COMPANY, ContactField.PHONETIC_FAMILY_NAME, ContactField.PHONETIC_GIVEN_NAME,
  ContactField.NICKNAME, ContactField.BIRTHDAY, ContactField.NON_GREGORIAN_BIRTHDAY,
] as const;

export type ContactsState =
  | Readonly<{ status: 'loading' | 'undetermined' | 'denied' | 'error' }>
  | Readonly<{ status: 'ready'; limited: boolean; people: readonly Person[]; unsupportedCount: number }>;

type Value = Readonly<{
  contacts: ContactsState;
  today: CivilDate;
  reload: () => Promise<void>;
  requestAccess: () => Promise<void>;
}>;

const ContactsContext = createContext<Value | undefined>(undefined);

/** 連絡先は保存せず、起動・復帰・変更のたびに読み直す。今日の日付も同じ時点で更新する。 */
export function ContactsProvider({ children }: { children: ReactNode }) {
  const [contacts, setContacts] = useState<ContactsState>({ status: 'loading' });
  const [today, setToday] = useState(localToday);
  const latestLoad = useRef(0);

  const reload = useCallback(async () => {
    const load = ++latestLoad.current;
    let next: ContactsState;
    try {
      const permission = await getPermissionsAsync();
      if (permission.granted) {
        const loaded = toPeople(await Contact.getAllDetails(FIELDS));
        next = { status: 'ready', limited: permission.accessPrivileges === 'limited', ...loaded };
      } else {
        next = { status: permission.canAskAgain ? 'undetermined' : 'denied' };
      }
    } catch {
      next = { status: 'error' };
    }
    // 後から始まった読み込みがあれば、古い結果で上書きしない。
    if (load !== latestLoad.current) return;
    clearPhotoCache();
    setContacts(next);
  }, []);

  const requestAccess = useCallback(async () => {
    try {
      await requestPermissionsAsync();
    } catch {
      // 結果は次の読み込みで判定する
    }
    await reload();
  }, [reload]);

  useEffect(() => {
    // 同じ日なら同じ値を保ち、一覧の再計算を避ける。
    const refreshToday = () => setToday((current) => {
      const now = localToday();
      return compareDates(current, now) === 0 ? current : now;
    });
    void reload();
    const contactsSubscription = addContactsChangeListener(() => void reload());
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshToday();
      void reload();
    });
    // 表示したまま日付やタイムゾーンが変わった場合に備える。
    const timer = setInterval(refreshToday, 30_000);
    return () => {
      contactsSubscription.remove();
      appStateSubscription.remove();
      clearInterval(timer);
    };
  }, [reload]);

  const value = useMemo(() => ({ contacts, today, reload, requestAccess }), [contacts, today, reload, requestAccess]);
  return <ContactsContext value={value}>{children}</ContactsContext>;
}

export function useContacts(): Value {
  const value = useContext(ContactsContext);
  if (!value) throw new Error('ContactsProvider is missing');
  return value;
}
