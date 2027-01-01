import { useEffect } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople, useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { updateWidgets } from './device.ts';
import { reportWidgetUpdate, useWidgetUpdateStatus } from './updateStatus.ts';
import { widgetContent } from './widgetData.ts';

/** 連絡先・記念日・設定が変わるたびに、ウィジェットとショートカットの内容を作り直す。 */
export function WidgetUpdater() {
  const { contacts, today } = useContacts();
  const { listed } = useListedPeople();
  const { hidden: hiddenUnread } = useMarkedPeople().unreadMarks;
  const { attempt } = useWidgetUpdateStatus();
  const { anniversaries } = useAnniversaries();
  const { settings, unread: settingsUnread, i18n } = useSettings();
  useEffect(() => {
    // 読めていなければ既定値（渡さない）になっているので、今の内容を消さない。
    if (settingsUnread) return;
    const content = widgetContent({
      settings, i18n, people: listed,
      // 非表示の人を読めなければ、その人まで出さないよう、連絡先を読めないときと同じに扱う。
      contactsStatus: hiddenUnread ? 'error' : contacts.status,
      events: anniversaries.status === 'ready' ? anniversaries.events : undefined, now: new Date(),
    });
    if (content) updateWidgets(content).then(() => reportWidgetUpdate(false), () => reportWidgetUpdate(true)); // 次に開いたときにもやり直す
    // today は、日付が変わったときに計算し直すために見る。
  }, [settings, settingsUnread, i18n, contacts, listed, hiddenUnread, anniversaries, today, attempt]);
  return null;
}
