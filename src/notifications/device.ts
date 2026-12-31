import {
  cancelScheduledNotificationAsync, getAllScheduledNotificationsAsync, SchedulableTriggerInputTypes, scheduleNotificationAsync,
} from 'expo-notifications';

import { createSync } from './sync.ts';

/** 端末の予約を入れ替える。画面とバックグラウンドの補充が重ならないよう、アプリで1つだけにする。 */
export const syncNotifications = createSync({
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
