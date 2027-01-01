import { useEffect } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { updateWidgets } from './device.ts';
import { widgetContent } from './widgetData.ts';

/** 連絡先・記念日・設定が変わるたびに、ウィジェットとショートカットの内容を作り直す。 */
export function WidgetUpdater() {
  const { contacts, today } = useContacts();
  const { listed } = useListedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings, i18n } = useSettings();
  useEffect(() => {
    const content = widgetContent({
      settings, i18n, contactsStatus: contacts.status, people: listed,
      events: anniversaries.status === 'ready' ? anniversaries.events : undefined, now: new Date(),
    });
    if (content) updateWidgets(content).catch(() => {}); // 次に開いたときにやり直す
    // today は、日付が変わったときに計算し直すために見る。
  }, [settings, i18n, contacts, listed, anniversaries, today]);
  return null;
}
