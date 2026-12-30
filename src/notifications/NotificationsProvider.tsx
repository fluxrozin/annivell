import {
  addNotificationResponseReceivedListener, cancelScheduledNotificationAsync, clearLastNotificationResponse,
  getAllScheduledNotificationsAsync, getLastNotificationResponse, getPermissionsAsync, requestPermissionsAsync,
  SchedulableTriggerInputTypes, scheduleNotificationAsync, setNotificationHandler, type NotificationResponse,
} from 'expo-notifications';
import { useRouter } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { addDays, localToday } from '../domain/date/index.ts';
import { planNotices } from '../domain/notifications/index.ts';
import { leadDaysOf } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { toNotification, type PlannedNotification } from './content.ts';
import { parseMutedPeople } from './mutedPeople.ts';
import { createSync } from './sync.ts';

const MUTED_KEY = 'mutedPeople';

// アプリを開いているときも、同じように知らせる。
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

const sync = createSync({
  scheduled: async () => (await getAllScheduledNotificationsAsync())
    .map(({ identifier, content }) => ({ id: identifier, key: String(content.data?.['key']) })),
  schedule: async ({ id, date, hour, minute, title, body, path }, key) => {
    await scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: 'default', data: { key, path } },
      // タイムゾーンを指定せず、移動先でもその土地の時刻で届くようにする。
      trigger: { type: SchedulableTriggerInputTypes.CALENDAR, ...date, hour, minute, second: 0, repeats: false },
    });
  },
  cancel: cancelScheduledNotificationAsync,
});

type Permission = 'unknown' | 'undetermined' | 'granted' | 'denied';

type Value = Readonly<{
  permission: Permission;
  /** まだ聞いていなければ、許可を求める */
  requestPermission: () => Promise<void>;
  /** 予約した通知。準備ができていなければ undefined */
  planned: readonly PlannedNotification[] | undefined;
  failed: boolean;
  mutedPeople: ReadonlySet<string>;
  setPersonMuted: (id: string, muted: boolean) => void;
}>;

const NotificationsContext = createContext<Value | undefined>(undefined);

function loadMutedPeople(): ReadonlySet<string> {
  try {
    return parseMutedPeople(Storage.getItemSync(MUTED_KEY));
  } catch {
    return new Set();
  }
}

/** 連絡先・記念日・設定が変わるたびに、端末の予約を計算し直す。通知は端末内だけで完結する。 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { contacts, today } = useContacts();
  const { anniversaries } = useAnniversaries();
  const { settings, i18n: { s } } = useSettings();
  const [permission, setPermission] = useState<Permission>('unknown');
  const [mutedPeople, setMutedPeople] = useState(loadMutedPeople);
  const [failed, setFailed] = useState(false);

  const refreshPermission = useCallback(async () => {
    try {
      const { granted, canAskAgain } = await getPermissionsAsync();
      setPermission(granted ? 'granted' : canAskAgain ? 'undetermined' : 'denied');
    } catch {
      setPermission('unknown');
    }
  }, []);

  const requestPermission = useCallback(async () => {
    try {
      await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    } catch {
      // 結果は次の確認で判定する
    }
    await refreshPermission();
  }, [refreshPermission]);

  useEffect(() => {
    void refreshPermission();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshPermission(); // 設定アプリで変えて戻った場合
    });
    return () => subscription.remove();
  }, [refreshPermission]);

  const {
    notifyBirthdays, birthdayLeadDays, notifyAnniversaries, anniversaryLeadDays, notifyMinutes, leapDayPolicy, preferNickname,
  } = settings;

  const planned = useMemo((): readonly PlannedNotification[] | undefined => {
    if (permission === 'unknown') return undefined;
    if (permission !== 'granted') return [];
    // 読み込み中や読み込みの失敗では、すでにある予約を消さない。
    if (notifyBirthdays && (contacts.status === 'loading' || contacts.status === 'error')) return undefined;
    if (notifyAnniversaries && anniversaries.status === 'error') return undefined;
    const now = new Date();
    const passed = now.getHours() * 60 + now.getMinutes() >= notifyMinutes;
    return planNotices({
      people: notifyBirthdays && contacts.status === 'ready' ? contacts.people.filter((p) => !mutedPeople.has(p.id)) : [],
      birthdayLeadDays: leadDaysOf(birthdayLeadDays),
      anniversaries: notifyAnniversaries && anniversaries.status === 'ready' ? anniversaries.events.filter((e) => e.notify) : [],
      anniversaryLeadDays: leadDaysOf(anniversaryLeadDays),
      from: passed ? addDays(localToday(), 1) : localToday(),
      leapDayPolicy,
    }).map((notice) => toNotification(notice, notifyMinutes, preferNickname, s));
    // today は、日付が変わったときに計算し直すために見る。
  }, [
    permission, contacts, anniversaries, mutedPeople, today, s,
    notifyBirthdays, birthdayLeadDays, notifyAnniversaries, anniversaryLeadDays, notifyMinutes, leapDayPolicy, preferNickname,
  ]);

  useEffect(() => {
    if (!planned) return;
    sync(planned).then(() => setFailed(false), () => setFailed(true));
  }, [planned]);

  const setPersonMuted = useCallback((id: string, muted: boolean) => {
    setMutedPeople((current) => {
      const next = new Set(current);
      if (muted) next.add(id);
      else next.delete(id);
      Storage.setItemAsync(MUTED_KEY, JSON.stringify([...next])).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ permission, requestPermission, planned, failed, mutedPeople, setPersonMuted }),
    [permission, requestPermission, planned, failed, mutedPeople, setPersonMuted],
  );
  return <NotificationsContext value={value}>{children}</NotificationsContext>;
}

export function useNotifications(): Value {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error('NotificationsProvider is missing');
  return value;
}

/** 通知をタップしたら、対応する画面を開く。通知でアプリが起動した場合も含む。 */
export function useOpenFromNotification(): void {
  const router = useRouter();
  useEffect(() => {
    const open = ({ notification }: NotificationResponse) => {
      const path = notification.request.content.data?.['path'];
      clearLastNotificationResponse();
      // 詳細から戻ると一覧になるよう、一覧の上に重ねて開く。
      if (typeof path === 'string') router.navigate(path, { withAnchor: true });
    };
    const last = getLastNotificationResponse();
    if (last) open(last);
    const subscription = addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);
}
