import {
  addNotificationResponseReceivedListener, clearLastNotificationResponse, getLastNotificationResponse, getPermissionsAsync, requestPermissionsAsync,
  setNotificationHandler, type NotificationResponse,
} from 'expo-notifications';
import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useStoredPeople } from '../contacts/storedPeople.ts';
import { anyNotice, usesWidgets } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import type { PlannedNotification } from './content.ts';
import { syncNotifications } from './device.ts';
import { plannedNotifications } from './planned.ts';
import { setBackgroundRefill } from './refill.ts';

// アプリを開いているときも、同じように知らせる。
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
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
  setPersonMuted: (ids: string | readonly string[], muted: boolean) => void;
  /** バックアップの内容に入れ替える。保存できなければ例外を投げる */
  replaceMutedPeople: (ids: readonly string[]) => void;
  /** 準備済みの大きな節目の key */
  preparedMilestones: ReadonlySet<string>;
  setMilestonePrepared: (keys: string | readonly string[], prepared: boolean) => void;
  replacePreparedMilestones: (keys: readonly string[]) => void;
}>;

const NotificationsContext = createContext<Value | undefined>(undefined);

/** 連絡先・記念日・設定が変わるたびに、端末の予約を計算し直す。通知は端末内だけで完結する。 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { contacts, today } = useContacts();
  const { listed } = useListedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings, i18n } = useSettings();
  const [permission, setPermission] = useState<Permission>('unknown');
  const [mutedPeople, setPersonMuted, replaceMutedPeople] = useStoredPeople('mutedPeople');
  const [preparedMilestones, setMilestonePrepared, replacePreparedMilestones] = useStoredPeople('preparedMilestones');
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

  const planned = useMemo((): readonly PlannedNotification[] | undefined => {
    if (permission === 'unknown') return undefined;
    if (permission !== 'granted') return [];
    return plannedNotifications({
      settings, i18n, contactsStatus: contacts.status, people: listed,
      events: anniversaries.status === 'ready' ? anniversaries.events : undefined, mutedPeople, prepared: preparedMilestones, now: new Date(),
    });
    // today は、日付が変わったときに計算し直すために見る。
  }, [permission, settings, i18n, contacts, listed, anniversaries, mutedPeople, preparedMilestones, today]);

  const refills = (permission === 'granted' && anyNotice(settings)) || usesWidgets(settings);
  useEffect(() => {
    if (permission !== 'unknown') void setBackgroundRefill(refills);
  }, [permission, refills]);

  useEffect(() => {
    if (!planned) return;
    syncNotifications(planned).then(() => setFailed(false), () => setFailed(true));
  }, [planned]);

  const value = useMemo(
    () => ({
      permission, requestPermission, planned, failed, mutedPeople, setPersonMuted, replaceMutedPeople,
      preparedMilestones, setMilestonePrepared, replacePreparedMilestones,
    }),
    [permission, requestPermission, planned, failed, mutedPeople, setPersonMuted, replaceMutedPeople,
      preparedMilestones, setMilestonePrepared, replacePreparedMilestones],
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
